import crypto from 'crypto';
import { db, admin } from '@/lib/firebase-admin';
import { sha256, randomToken, waLoginNumber, WA_LOGIN_TTL, safeNextPath } from '@/lib/server/loginLink';

export const dynamic = 'force-dynamic';

/**
 * POST /api/wa-login/start
 * Starts "Login with WhatsApp": returns a 6-digit code and a secret for this browser.
 * The user sends the code to our WhatsApp number; the webhook marks it verified with the
 * sender's number (WhatsApp has already verified that number). Costs nothing per login.
 */
export async function POST(req: Request) {
  const number = waLoginNumber();
  if (!number || !process.env.META_APP_SECRET) return Response.json({ enabled: false });
  try {
    const body = await req.json().catch(() => ({}));
    const next = safeNextPath(body?.next); // where the backup WhatsApp link lands (e.g. the listing)
    const secret = randomToken();
    const now = Date.now();
    for (let i = 0; i < 5; i++) {
      const code = String(crypto.randomInt(100000, 1000000));
      const ref = db.collection('waLogins').doc(code);
      const ok = await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const d = snap.data();
        if (d && d.status === 'pending' && now < d.expiresAt) return false; // code in use, pick another
        tx.set(ref, {
          status: 'pending',
          secretHash: sha256(secret),
          expiresAt: now + WA_LOGIN_TTL,
          next: next ?? '/',
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return true;
      });
      if (ok) return Response.json({ enabled: true, code, secret, number, expiresAt: now + WA_LOGIN_TTL });
    }
    return Response.json({ enabled: true, error: 'BUSY' }, { status: 503 });
  } catch (err) {
    console.error('[wa-login] start error', err);
    return Response.json({ enabled: true, error: 'FAILED' }, { status: 500 });
  }
}
