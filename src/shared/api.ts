import type { DailyConfig } from './daily';

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  config: DailyConfig;
  // The viewer's scored result for today, if they already played.
  myScore: number | null;
  myPercentile: number | null; // 0..100, share of today's players beaten
  streak: number;
  playersToday: number;
};

export type ScoreRequest = {
  score: number;
  standing: number;
};

export type ScoreResponse = {
  type: 'score';
  accepted: boolean;
  score: number;
  percentile: number;
  playersToday: number;
  streak: number;
  bestScore: number;
};
