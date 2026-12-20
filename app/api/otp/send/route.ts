import { db, admin } from '@/lib/firebase-admin';
import { messageCentralEnabled, sendOtp } from '@/lib/server/messageCentral';

export const dynamic = 'force-dynamic';

const HOUR = 60 * 60 * 1000;
const MAX_PER_HOUR = 3;
const MAX_PER_DAY = 6;

/**
 * POST /api/otp/send { phone: "9876543210" }
 * Sends a login OTP through Message Central. When it isn't set up, answers { fallback: true }
 * so the login page uses Firebase phone auth as before.
 */
export async function POST(req: Request) {
  if (!messageCentralEnabled()) return Response.json({ fallback: true });
  try {
    const { phone } = await req.json().catch(() => ({}));
    const digits = String(phone ?? '').replace(/\D/g, '');
    if (!/^[6-9][0-9]{9}$/.test(digits)) {
      return Response.json({ success: false, error: 'INVALID_PHONE' }, { status: 400 });
    }

    // Per-number limits, kept on the server so they can't be skipped (each SMS costs money).
    const ref = db.collection('otpSessions').doc(digits);
    const snap = await ref.get();
    const now = Date.now();
    const sends: number[] = (snap.data()?.sends ?? []).filter((t: number) => now - t < 24 * HOUR);
    if (sends.filter((t) => now - t < HOUR).length >= MAX_PER_HOUR || sends.length >= MAX_PER_DAY) {
      return Response.json({ success: false, error: 'TOO_MANY' }, { status: 429 });
    }

    const result = await sendOtp(digits);
    if ('error' in result) {
      console.error('[otp] send failed', result.code, result.error);
      return Response.json({ success: false, error: 'SEND_FAILED' }, { status: 502 });
    }

    await ref.set({
      verificationId: result.verificationId,
      attempts: 0,
      sends: [...sends, now],
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return Response.json({ success: true });
  } catch (err) {
    console.error('[otp] send error', err);
    return Response.json({ success: false, error: 'SEND_FAILED' }, { status: 500 });
  }
}
