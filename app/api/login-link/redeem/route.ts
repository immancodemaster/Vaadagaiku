import { db, auth, admin } from '@/lib/firebase-admin';
import { sha256 } from '@/lib/server/loginLink';

export const dynamic = 'force-dynamic';

/**
 * POST /api/login-link/redeem { token }
 * Uses a one-time login link and returns a Firebase custom token. Called from the page's script
 * (POST), so WhatsApp's link-preview robot, which only GETs the page, can't use up the link.
 */
export async function POST(req: Request) {
  try {
    const { token } = await req.json().catch(() => ({}));
    if (!token || typeof token !== 'string' || token.length > 100) {
      return Response.json({ success: false, error: 'INVALID' }, { status: 400 });
    }
    const ref = db.collection('loginLinks').doc(sha256(token));

    const link = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const d = snap.data();
      if (!d) return { error: 'INVALID' as const };
      if (d.used) return { error: 'USED' as const };
      if (Date.now() > d.expiresAt) return { error: 'EXPIRED' as const };
      tx.update(ref, { used: true, usedAt: admin.firestore.FieldValue.serverTimestamp() });
      return { uid: d.uid as string, next: d.next as string };
    });

    if ('error' in link) {
      console.warn('[login-link] redeem refused', link.error);
      return Response.json({ success: false, error: link.error }, { status: 400 });
    }
    const customToken = await auth.createCustomToken(link.uid);
    return Response.json({ success: true, token: customToken, next: link.next });
  } catch (err) {
    console.error('[login-link] redeem error', err);
    return Response.json({ success: false, error: 'FAILED' }, { status: 500 });
  }
}
