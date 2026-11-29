import { db, admin } from '@/lib/firebase-admin';
import { requireUser, errorResponse, HttpError } from '@/lib/server/auth';
import { findUsablePass, serializePass } from '@/lib/server/pass';

export const dynamic = 'force-dynamic';

/**
 * POST /api/unlock { propertyId }
 * Uses one contact from the tenant's active pass and returns the owner's phone + address.
 * Re-opening an already unlocked property is free.
 */
export async function POST(req: Request) {
  try {
    const { uid } = await requireUser(req);
    const { propertyId } = await req.json().catch(() => ({}));
    if (typeof propertyId !== 'string' || !propertyId || propertyId.includes('/')) {
      throw new HttpError(400, 'propertyId is required');
    }

    const propertyRef = db.collection('properties').doc(propertyId);
    const contactRef = propertyRef.collection('private').doc('contact');
    const unlockRef = db.collection('unlocks').doc(`${uid}_${propertyId}`);

    const result = await db.runTransaction(async (tx) => {
      // All reads first (Firestore transaction rule).
      const [existing, property, contact] = await Promise.all([
        tx.get(unlockRef), tx.get(propertyRef), tx.get(contactRef),
      ]);
      if (!property.exists) throw new HttpError(404, 'Property not found');
      if (!contact.exists) throw new HttpError(404, 'Owner has not added contact details yet');

      const c = contact.data()!;
      const out = { phone: c.phone as string, address: c.address as string, ownerName: (c.ownerName ?? property.data()?.lenderName ?? '') as string };

      if (existing.exists) return { contact: out, pass: null, alreadyUnlocked: true };

      const pass = await findUsablePass(tx, uid);
      if (!pass) throw new HttpError(402, 'NO_PASS');

      tx.update(pass.ref, { contactsUsed: admin.firestore.FieldValue.increment(1) });
      tx.set(unlockRef, {
        userId: uid,
        propertyId,
        passId: pass.id,
        unlockedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      const p = pass.data();
      return {
        contact: out,
        pass: serializePass(pass.id, { ...p, contactsUsed: p.contactsUsed + 1 }),
        alreadyUnlocked: false,
      };
    });

    return Response.json({ success: true, ...result });
  } catch (err) {
    return errorResponse(err);
  }
}
