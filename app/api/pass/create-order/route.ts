import { db, admin } from '@/lib/firebase-admin';
import { requireUser, errorResponse, HttpError } from '@/lib/server/auth';
import { createOrder } from '@/lib/server/cashfree';
import { PASS_CONTACTS, PASS_DAYS, PASS_PRICE_INR } from '@/lib/pass-config';
import { isFreeMode, parseSettings } from '@/lib/app-settings';

export const dynamic = 'force-dynamic';

/** POST /api/pass/create-order — starts a ₹50 Tenant Pass payment for the signed-in tenant. */
export async function POST(req: Request) {
  try {
    const { uid, phone } = await requireUser(req);

    const settingsSnap = await db.collection('settings').doc('app').get();
    if (isFreeMode(parseSettings(settingsSnap.data()))) {
      throw new HttpError(400, 'Contacts are free right now. No pass needed.');
    }

    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists || userSnap.data()?.role !== 'tenant') {
      throw new HttpError(403, 'Only tenants can buy a pass');
    }
    const customerPhone = (phone || userSnap.data()?.phone || '').replace(/^\+91/, '').replace(/\D/g, '');
    if (customerPhone.length !== 10) throw new HttpError(400, 'A valid mobile number is required');

    // Rate limit: at most 5 payment attempts per tenant per hour (filtered in memory: no extra index needed).
    const hourAgo = Date.now() - 60 * 60 * 1000;
    const mine = await db.collection('payments').where('userId', '==', uid).get();
    const recent = mine.docs.filter((d) => (d.data().createdAt?.toMillis?.() ?? 0) > hourAgo).length;
    if (recent >= 5) throw new HttpError(429, 'Too many payment attempts. Try again in an hour.');

    // Price comes from the server, never from the request body.
    const orderId = `pass_${uid.slice(0, 10)}_${Date.now()}`;
    const order = await createOrder({
      orderId,
      amount: PASS_PRICE_INR,
      customerId: uid,
      customerPhone,
      note: `Vaadagaiku Tenant Pass: ${PASS_CONTACTS} owner contacts for ${PASS_DAYS} days`,
    });

    await db.collection('payments').doc(orderId).set({
      userId: uid,
      orderId,
      amount: PASS_PRICE_INR,
      currency: 'INR',
      gateway: 'cashfree',
      product: 'tenant_pass',
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return Response.json({ success: true, orderId, paymentSessionId: order.payment_session_id });
  } catch (err) {
    return errorResponse(err);
  }
}
