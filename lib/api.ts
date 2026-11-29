'use client';

import { auth } from '@/lib/firebase';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** POST to our own API with the signed-in user's Firebase ID token. */
export async function authedPost<T = any>(path: string, body: unknown = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new ApiError(401, 'Please sign in again');
  const token = await user.getIdToken();
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || 'Request failed');
  return data as T;
}
