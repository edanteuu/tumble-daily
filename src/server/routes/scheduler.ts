import { Hono } from 'hono';
import { redis } from '@devvit/web/server';
import { utcDateString } from '../../shared/daily';
import { createDailyPost } from '../core/post';

export const scheduler = new Hono();

// Runs daily at 00:05 UTC (see devvit.json). Creates today's game post
// exactly once, even if the scheduler fires more than once.
scheduler.post('/daily-post', async (c) => {
  const today = utcDateString(new Date());
  const guardKey = `daily-post:${today}`;
  const existing = await redis.get(guardKey);
  if (existing) {
    return c.json({ status: 'already-posted', postId: existing });
  }
  const post = await createDailyPost(today);
  await redis.set(guardKey, post.id);
  return c.json({ status: 'posted', postId: post.id });
});
