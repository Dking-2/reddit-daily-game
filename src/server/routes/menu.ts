import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { dayNumberFor } from '../../shared/puzzle';
import { createDailyPost } from '../core/post';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const subreddit = context.subredditName;
    if (!subreddit) throw new Error('no subreddit in context');
    const day = dayNumberFor(Date.now());
    const { id, created } = await createDailyPost(day, subreddit);
    return c.json<UiResponse>(
      {
        showToast: created
          ? `Created Wisp #${day}`
          : `Wisp #${day} already has a post`,
        navigateTo: `https://reddit.com/r/${subreddit}/comments/${id.replace('t3_', '')}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});
