import { reddit, redis } from '@devvit/web/server';
import { dayLabel, generatePuzzle } from '../../shared/puzzle';
import { K } from './keys';
import { readBoard } from './stats';

const DIFFICULTY_NAMES = ['', 'Gentle', 'Easy', 'Medium', 'Tricky', 'Devious'];

export const promptText = (day: number): string =>
  [
    `**Wisp #${day} results thread** 🏮`,
    '',
    "Finished today's garden? Tap **Comment my result** in the game to reply here — your route is wrapped in spoiler tags.",
    '',
    'Stuck? Hint-trading is welcome, but please hide solutions behind spoilers: `>!like this!<`.',
  ].join('\n');

/** Create (once) the post for a given puzzle day. Idempotent. */
export const createDailyPost = async (
  day: number,
  subredditName: string
): Promise<{ id: string; created: boolean }> => {
  const existing = await redis.get(K.dayPost(day));
  if (existing) return { id: existing, created: false };

  const puzzle = generatePuzzle(day);
  const flavor = DIFFICULTY_NAMES[puzzle.difficulty] ?? 'Medium';
  const post = await reddit.submitCustomPost({
    subredditName,
    title: `Wisp #${day} · ${dayLabel(day)} · ${flavor} — light the way to the shrine`,
    entry: 'default',
    textFallback: {
      text: `Wisp #${day}: slide the wisp, gather every firefly, then stop on the shrine. Open this post in the Reddit app or on reddit.com to play.`,
    },
  });

  let promptId = '';
  try {
    const prompt = await reddit.submitComment({
      id: post.id,
      text: promptText(day),
      runAs: 'APP',
    });
    promptId = prompt.id;
    try {
      await prompt.distinguish(true);
    } catch (e) {
      console.warn(
        'Could not sticky the results thread (app needs mod permissions):',
        e
      );
    }
  } catch (e) {
    console.error('Could not create the results thread comment:', e);
  }

  await redis.hSet(K.post(post.id), { day: String(day), prompt: promptId });
  await redis.set(K.dayPost(day), post.id);
  return { id: post.id, created: true };
};

/** Replace the sticky of a finished day with its final standings. Best effort. */
export const closeDay = async (day: number): Promise<void> => {
  try {
    const postId = await redis.get(K.dayPost(day));
    if (!postId) return;
    const promptId = await redis.hGet(K.post(postId), 'prompt');
    if (!promptId) return;
    const board = await readBoard(day, null, 3);
    if (board.rows.length === 0) return;
    const medals = ['🥇', '🥈', '🥉'];
    const lines = board.rows.map(
      (r) => `${medals[r.rank - 1] ?? '•'} u/${r.name} — ${r.moves} moves`
    );
    const par = generatePuzzle(day).par;
    const text = [
      `**Wisp #${day} is closed.** 🌙  ${board.stats.players} players lit the way (par was ${par}).`,
      '',
      ...lines,
      '',
      'Replies below are the results thread. A new garden is up now.',
    ].join('\n');
    const comment = await reddit.getCommentById(promptId as `t1_${string}`);
    await comment.edit({ text });
  } catch (e) {
    console.warn(`Could not close day ${day}:`, e);
  }
};
