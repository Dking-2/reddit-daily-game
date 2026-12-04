import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { dayNumberFor } from '../../shared/puzzle';
import { createDailyPost } from '../core/post';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const subreddit = context.subredditName;
    if (!subreddit) throw new Error('no subreddit in context');
    const day = dayNumberFor(Date.now());
    const { id } = await createDailyPost(day, subreddit);
    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Wisp #${day} posted in r/${subreddit} (${id})`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Failed to create post' },
      400
    );
  }
});
