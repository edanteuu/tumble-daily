import { reddit } from '@devvit/web/server';
import { getDailyConfig } from '../../shared/daily';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const dailyPostTitle = (date: string): string => {
  const [y, m, d] = date.split('-').map((n) => parseInt(n));
  const config = getDailyConfig(date);
  const names = config.pieces.map((p) => p.label).join(', ');
  return `Tumble Daily — ${d} ${MONTHS[m! - 1]} ${y}: stack today's ${names.toLowerCase()}`;
};

export const createDailyPost = async (date: string) => {
  return await reddit.submitCustomPost({
    title: dailyPostTitle(date),
  });
};

export const createPost = async () => {
  const today = new Date().toISOString().slice(0, 10);
  return createDailyPost(today);
};
