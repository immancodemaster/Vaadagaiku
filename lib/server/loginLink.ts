import 'server-only';
import crypto from 'crypto';
import { db, auth, admin } from '@/lib/firebase-admin';

/**
 * WhatsApp login helpers (no SMS cost).
 *  - One-time login links: admin makes one for an owner and sends it in the existing WhatsApp chat.
 *  - "Login with WhatsApp": the user sends a code to our WhatsApp number; the webhook marks it verified.
 * Collections `loginLinks` and `waLogins` are server-only (the catch-all rule denies browser access).
 */

export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export const randomToken = (bytes = 24) => crypto.randomBytes(bytes).toString('base64url');

/** Same Firebase user that OTP login uses for this number, so existing accounts keep their data. */
export async function uidForPhone(digits: string): Promise<string> {
  const e164 = `+91${digits}`;
  try {
    return (await auth.getUserByPhoneNumber(e164)).uid;
  } catch (e: any) {
    if (e?.code !== 'auth/user-not-found') throw e;
    return (await auth.createUser({ phoneNumber: e164 })).uid;
  }
}

const SAFE_NEXT = /^\/((lender|tenant|mediator|admin)(\/[A-Za-z0-9_\-/]*)?(\?[A-Za-z0-9_=&\-]*)?)?$/;

/** Our own page path only (no other sites), e.g. "/tenant?open=abc". */
export const safeNextPath = (v: unknown): string | null =>
  typeof v === 'string' && v.length < 200 && SAFE_NEXT.test(v) ? v : null;

/** Makes a one-time login link token (the token itself is never stored, only its hash). */
export async function createLoginLink(opts: { uid: string; phone: string; next: string; ttlMs: number; by: string }) {
  const token = randomToken();
  await db.collection('loginLinks').doc(sha256(token)).set({
    uid: opts.uid,
    phone: opts.phone,
    next: SAFE_NEXT.test(opts.next) ? opts.next : '/',
    by: opts.by,
    used: false,
    expiresAt: Date.now() + opts.ttlMs,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return token;
}

export const isIndianMobile = (digits: string) => /^[6-9][0-9]{9}$/.test(digits);

/** WhatsApp sends numbers as "919876543210"; returns the 10 digits for an Indian mobile, else null. */
export function indianDigitsFromWaId(waId: string): string | null {
  const d = String(waId ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91') && isIndianMobile(d.slice(2))) return d.slice(2);
  return null;
}

export const WA_LOGIN_TTL = 10 * 60 * 1000; // a "Login with WhatsApp" code works for 10 minutes

/** WhatsApp number (digits with country code) users send their login code to. */
export function waLoginNumber(): string | null {
  const n = (process.env.NEXT_PUBLIC_WA_LOGIN_NUMBER || '').replace(/\D/g, '');
  return n.length >= 11 ? n : null;
}
