import { db, auth, admin } from '@/lib/firebase-admin';
import { sha256, uidForPhone } from '@/lib/server/loginLink';

export const dynamic = 'force-dynamic';

/**
 * POST /api/wa-login/status { code, secret }
 * The login page polls this. Once the webhook has seen the code on WhatsApp, returns a
 * Firebase custom token for that WhatsApp number (same account as OTP login for that number).
 */
export async function POST(req: Request) {
  try {
    const { code, secret } = await req.json().catch(() => ({}));
    if (!/^\d{6}$/.test(String(code ?? '')) || typeof secret !== 'string' || !secret) {
      return Response.json({ status: 'invalid' }, { status: 400 });
    }
    const ref = db.collection('waLogins').doc(String(code));

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const d = snap.data();
      if (!d || d.secretHash !== sha256(secret)) return { status: 'invalid' as const };
      if (d.status === 'verified') {
        tx.update(ref, { status: 'done', doneAt: admin.firestore.FieldValue.serverTimestamp() });
        return { status: 'verified' as const, phone: d.phone as string };
      }
      if (d.status === 'done') return { status: 'invalid' as const };
      if (Date.now() > d.expiresAt) return { status: 'expired' as const };
      return { status: 'pending' as const };
    });

    if (result.status !== 'verified') return Response.json({ status: result.status });
    const uid = await uidForPhone(result.phone);
    const token = await auth.createCustomToken(uid);
    return Response.json({ status: 'verified', token });
  } catch (err) {
    console.error('[wa-login] status error', err);
    return Response.json({ status: 'error' }, { status: 500 });
  }
}
