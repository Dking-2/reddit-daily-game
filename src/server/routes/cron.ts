import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import { context } from '@devvit/web/server';
import { dayNumberFor } from '../../shared/puzzle';
import { closeDay, createDailyPost } from '../core/post';

export const cron = new Hono();

/** Runs shortly after the daily rollover: post the new garden, close yesterday's thread. */
cron.post('/daily-post', async (c) => {
  try {
    const subreddit = context.subredditName;
    if (!subreddit) throw new Error('no subreddit in context');
    const day = dayNumberFor(Date.now());
    const { created } = await createDailyPost(day, subreddit);
    if (created && day > 1) await closeDay(day - 1);
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (error) {
    console.error(`daily-post failed: ${error}`);
    return c.json<TaskResponse>({ status: 'error' }, 500);
  }
});
