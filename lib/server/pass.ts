import 'server-only';
import { db, admin } from '@/lib/firebase-admin';
import { getOrder } from '@/lib/server/cashfree';
import { HttpError } from '@/lib/server/auth';
import { PASS_CONTACTS, PASS_DAYS, PASS_PRICE_INR } from '@/lib/pass-config';

const { FieldValue, Timestamp } = admin.firestore;

/**
 * Checks the order with Cashfree and, if it is paid for the right amount,
 * marks the payment completed and creates the pass. Safe to call many times
 * (from the client confirm call and from the webhook) — runs in a transaction
 * and only activates once.
 */
export async function activatePassIfPaid(orderId: string, expectedUid?: string) {
  const paymentRef = db.collection('payments').doc(orderId);
  const snap = await paymentRef.get();
  if (!snap.exists) throw new HttpError(404, 'Order not found');
  const payment = snap.data()!;
  if (expectedUid && payment.userId !== expectedUid) throw new HttpError(403, 'Not your order');

  if (payment.status === 'completed') {
    return { status: 'completed' as const, pass: await getPass(orderId) };
  }

  const order = await getOrder(orderId);
  if (order.order_status !== 'PAID') {
    return { status: 'pending' as const, orderStatus: order.order_status };
  }
  if (Number(order.order_amount) !== PASS_PRICE_INR || order.order_currency !== 'INR') {
    console.error('[pass] amount mismatch', orderId, order.order_amount, order.order_currency);
    throw new HttpError(400, 'Payment amount mismatch. Contact support.');
  }

  const passRef = db.collection('passes').doc(orderId);
  await db.runTransaction(async (tx) => {
    const fresh = await tx.get(paymentRef);
    if (fresh.data()?.status === 'completed') return;
    const now = Date.now();
    tx.update(paymentRef, { status: 'completed', paidAt: FieldValue.serverTimestamp() });
    tx.set(passRef, {
      userId: payment.userId,
      orderId,
      amount: PASS_PRICE_INR,
      contactsLimit: PASS_CONTACTS,
      contactsUsed: 0,
      startsAt: Timestamp.fromMillis(now),
      expiresAt: Timestamp.fromMillis(now + PASS_DAYS * 24 * 60 * 60 * 1000),
      status: 'active',
    });
  });

  return { status: 'completed' as const, pass: await getPass(orderId) };
}

async function getPass(passId: string) {
  const s = await db.collection('passes').doc(passId).get();
  return s.exists ? serializePass(s.id, s.data()!) : null;
}

export function serializePass(id: string, d: FirebaseFirestore.DocumentData) {
  return {
    id,
    contactsLimit: d.contactsLimit as number,
    contactsUsed: d.contactsUsed as number,
    expiresAt: (d.expiresAt as FirebaseFirestore.Timestamp).toMillis(),
  };
}

/** The user's pass that is still valid and has contacts left (earliest expiry first). */
export async function findUsablePass(tx: FirebaseFirestore.Transaction, uid: string) {
  const snap = await tx.get(db.collection('passes').where('userId', '==', uid));
  const now = Date.now();
  const usable = snap.docs
    .filter((d) => {
      const p = d.data();
      return p.status === 'active' && p.expiresAt.toMillis() > now && p.contactsUsed < p.contactsLimit;
    })
    .sort((a, b) => a.data().expiresAt.toMillis() - b.data().expiresAt.toMillis());
  return usable[0] ?? null;
}
