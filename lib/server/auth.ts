import 'server-only';
import { auth } from '@/lib/firebase-admin';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Reads `Authorization: Bearer <Firebase ID token>` and returns the verified uid. */
export async function requireUser(req: Request): Promise<{ uid: string; phone?: string }> {
  const header = req.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Not signed in');
  try {
    const decoded = await auth.verifyIdToken(token);
    return { uid: decoded.uid, phone: decoded.phone_number };
  } catch {
    throw new HttpError(401, 'Session expired. Please sign in again.');
  }
}

export function errorResponse(err: unknown) {
  if (err instanceof HttpError) {
    return Response.json({ success: false, error: err.message }, { status: err.status });
  }
  console.error('[api] unexpected error', err);
  return Response.json({ success: false, error: 'Something went wrong. Try again.' }, { status: 500 });
}
