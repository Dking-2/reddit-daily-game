import type { ErrorResponse } from '../shared/api';

export class ApiError extends Error {}

const parse = async <T>(res: Response): Promise<T> => {
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      body &&
      typeof body === 'object' &&
      'message' in body &&
      typeof body.message === 'string'
        ? body.message
        : `Request failed (${res.status})`;
    throw new ApiError(msg);
  }
  return body as T;
};

export const getJson = async <T>(url: string): Promise<T> =>
  parse<T>(await fetch(url));

export const postJson = async <T>(
  url: string,
  payload: unknown = {}
): Promise<T> =>
  parse<T>(
    await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
  );

export type { ErrorResponse };
