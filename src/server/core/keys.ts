export const K = {
  post: (postId: string) => `post:${postId}`,
  dayPost: (day: number) => `day:${day}:post`,
  lb: (day: number) => `day:${day}:lb`,
  res: (day: number) => `day:${day}:res`,
  dist: (day: number) => `day:${day}:dist`,
  user: (name: string) => `user:${name}`,
  avatar: (name: string) => `ava:${name}`,
};

/** moves * 1e10 + unix seconds: fewer moves win, and earlier wins break ties. */
export const SCORE_SCALE = 1e10;
