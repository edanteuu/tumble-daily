import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import {
  getDailyConfig,
  maxPossibleScore,
  utcDateString,
} from '../../shared/daily';
import type {
  InitResponse,
  ScoreRequest,
  ScoreResponse,
} from '../../shared/api';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

const scoresKey = (date: string) => `scores:${date}`;
const userKey = (username: string) => `user:${username}`;

const yesterdayOf = (date: string): string => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return utcDateString(d);
};

const percentileFor = async (
  date: string,
  username: string
): Promise<{ percentile: number; players: number }> => {
  const players = await redis.zCard(scoresKey(date));
  if (players <= 1) return { percentile: 100, players };
  const rank = await redis.zRank(scoresKey(date), username);
  if (rank === undefined) return { percentile: 0, players };
  // zRank is ascending: rank 0 = lowest score.
  return { percentile: Math.round((rank / (players - 1)) * 100), players };
};

api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required but missing' },
      400
    );
  }
  try {
    const today = utcDateString(new Date());
    const config = getDailyConfig(today);
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';

    const [myScoreRaw, streakRaw] = await Promise.all([
      redis.zScore(scoresKey(today), username),
      redis.hGet(userKey(username), 'streak'),
    ]);
    const myScore = myScoreRaw ?? null;
    const { percentile, players } =
      myScore !== null
        ? await percentileFor(today, username)
        : { percentile: null, players: await redis.zCard(scoresKey(today)) };

    return c.json<InitResponse>({
      type: 'init',
      postId,
      username,
      config,
      myScore,
      myPercentile: percentile,
      streak: streakRaw ? parseInt(streakRaw) : 0,
      playersToday: players,
    });
  } catch (error) {
    console.error('API Init Error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Initialization failed' },
      400
    );
  }
});

api.post('/score', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  const body = await c.req.json<ScoreRequest>();
  const today = utcDateString(new Date());
  const config = getDailyConfig(today);

  // Server-side plausibility: a score can never exceed today's ceiling,
  // and at most five pieces can stand.
  if (
    !Number.isFinite(body.score) ||
    body.score < 0 ||
    body.score > maxPossibleScore(config) ||
    body.standing < 0 ||
    body.standing > config.pieces.length
  ) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Score out of range for today' },
      400
    );
  }

  const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
  const existing = await redis.zScore(scoresKey(today), username);
  const accepted = existing === undefined;
  const bestScore = accepted ? body.score : existing;

  let streak: number;
  if (accepted) {
    await redis.zAdd(scoresKey(today), {
      member: username,
      score: body.score,
    });
    const [lastDate, streakRaw] = await Promise.all([
      redis.hGet(userKey(username), 'lastDate'),
      redis.hGet(userKey(username), 'streak'),
    ]);
    streak =
      lastDate === yesterdayOf(today)
        ? (streakRaw ? parseInt(streakRaw) : 0) + 1
        : 1;
    await redis.hSet(userKey(username), {
      lastDate: today,
      streak: String(streak),
    });
    // A small flair keeps the streak visible around the subreddit.
    try {
      await reddit.setUserFlair({
        subredditName: context.subredditName,
        username,
        text: `Tumble Daily · ${body.score} cm · ${streak}-day streak`,
      });
    } catch (error) {
      console.error('Flair update failed (non-fatal):', error);
    }
  } else {
    const streakRaw = await redis.hGet(userKey(username), 'streak');
    streak = streakRaw ? parseInt(streakRaw) : 0;
  }

  const { percentile, players } = await percentileFor(today, username);
  return c.json<ScoreResponse>({
    type: 'score',
    accepted,
    score: body.score,
    percentile,
    playersToday: players,
    streak,
    bestScore,
  });
});
