import { db, auth, admin } from '@/lib/firebase-admin';
import { messageCentralEnabled, checkOtp } from '@/lib/server/messageCentral';

export const dynamic = 'force-dynamic';

const MAX_ATTEMPTS = 5;

/**
 * POST /api/otp/verify { phone, code }
 * Checks the OTP with Message Central, then returns a Firebase custom token for the
 * same Firebase user that phone auth used before (looked up by phone number), so existing
 * accounts and their data stay the same.
 */
export async function POST(req: Request) {
  if (!messageCentralEnabled()) return Response.json({ fallback: true });
  try {
    const { phone, code } = await req.json().catch(() => ({}));
    const digits = String(phone ?? '').replace(/\D/g, '');
    const otp = String(code ?? '').replace(/\D/g, '');
    if (!/^[6-9][0-9]{9}$/.test(digits) || otp.length !== 6) {
      return Response.json({ success: false, error: 'WRONG' }, { status: 400 });
    }

    const ref = db.collection('otpSessions').doc(digits);
    const snap = await ref.get();
    const s = snap.data();
    if (!s?.verificationId) {
      console.warn('[otp] verify: no open OTP session');
      return Response.json({ success: false, error: 'EXPIRED' }, { status: 400 });
    }
    if ((s.attempts ?? 0) >= MAX_ATTEMPTS) {
      console.warn('[otp] verify: too many attempts');
      return Response.json({ success: false, error: 'EXPIRED' }, { status: 429 });
    }
    await ref.update({ attempts: admin.firestore.FieldValue.increment(1) });

    const result = await checkOtp(digits, s.verificationId, otp);
    if (result === 'wrong') return Response.json({ success: false, error: 'WRONG' }, { status: 400 });
    if (result === 'expired') return Response.json({ success: false, error: 'EXPIRED' }, { status: 400 });
    if (result !== 'ok') return Response.json({ success: false, error: 'VERIFY_FAILED' }, { status: 502 });

    const e164 = `+91${digits}`;
    let uid: string;
    try {
      uid = (await auth.getUserByPhoneNumber(e164)).uid;
    } catch (e: any) {
      if (e?.code !== 'auth/user-not-found') throw e;
      uid = (await auth.createUser({ phoneNumber: e164 })).uid;
    }
    const token = await auth.createCustomToken(uid);
    await ref.update({ verificationId: admin.firestore.FieldValue.delete(), attempts: 0 });
    return Response.json({ success: true, token });
  } catch (err) {
    console.error('[otp] verify error', err);
    return Response.json({ success: false, error: 'VERIFY_FAILED' }, { status: 500 });
  }
}
