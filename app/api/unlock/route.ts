import { db, admin } from '@/lib/firebase-admin';
import { requireUser, errorResponse, HttpError } from '@/lib/server/auth';
import { findUsablePass, serializePass } from '@/lib/server/pass';
import { isFreeMode, parseSettings } from '@/lib/app-settings';

/** Start of today in India (IST, UTC+5:30), as epoch ms. */
function startOfTodayIST(now = Date.now()) {
  const IST = 5.5 * 60 * 60 * 1000;
  return Math.floor((now + IST) / 86400000) * 86400000 - IST;
}

export const dynamic = 'force-dynamic';

/**
 * POST /api/unlock { propertyId }
 * Uses one contact from the tenant's active pass and returns the owner's phone + address.
 * Re-opening an already unlocked property is free.
 * Free mode (admin switch in settings/app): no pass needed, limited to freeDailyLimit new contacts per day.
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
      const [existing, property, contact, settingsSnap] = await Promise.all([
        tx.get(unlockRef), tx.get(propertyRef), tx.get(contactRef),
        tx.get(db.collection('settings').doc('app')),
      ]);
      if (!property.exists) throw new HttpError(404, 'Property not found');
      if (!existing.exists && property.data()?.available === false) {
        throw new HttpError(410, 'This property is no longer available');
      }
      if (!contact.exists) throw new HttpError(404, 'Owner has not added contact details yet');

      const c = contact.data()!;
      const out = { phone: c.phone as string, address: c.address as string, ownerName: (c.ownerName ?? property.data()?.lenderName ?? '') as string };

      if (existing.exists) return { contact: out, pass: null, alreadyUnlocked: true };

      const settings = parseSettings(settingsSnap.data());
      if (isFreeMode(settings)) {
        const mine = await tx.get(db.collection('unlocks').where('userId', '==', uid));
        const since = startOfTodayIST();
        const usedToday = mine.docs.filter((d) => {
          const u = d.data();
          return u.passId === 'free' && u.unlockedAt?.toMillis?.() >= since;
        }).length;
        if (usedToday >= settings.freeDailyLimit) throw new HttpError(429, 'FREE_LIMIT');
        tx.set(unlockRef, {
          userId: uid,
          propertyId,
          passId: 'free',
          unlockedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return {
          contact: out,
          pass: null,
          free: { usedToday: usedToday + 1, dailyLimit: settings.freeDailyLimit },
          alreadyUnlocked: false,
        };
      }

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
