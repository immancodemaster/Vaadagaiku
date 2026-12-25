import { db, admin } from '@/lib/firebase-admin';
import { requireUser, errorResponse, HttpError } from '@/lib/server/auth';
import { uidForPhone, createLoginLink, isIndianMobile } from '@/lib/server/loginLink';

export const dynamic = 'force-dynamic';

const LINK_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days, one use

/**
 * POST /api/login-link/create { propertyId }   (admin only)
 * For an assisted listing: finds or creates the owner's account from the listing's contact phone,
 * moves the listing into that account (so it shows on the owner's /lender page), and returns a
 * one-time login link the admin sends in the owner's WhatsApp chat. No SMS, no WhatsApp API cost.
 */
export async function POST(req: Request) {
  try {
    const { uid: adminUid } = await requireUser(req);
    const me = await db.collection('users').doc(adminUid).get();
    if (me.data()?.role !== 'admin') throw new HttpError(403, 'Admins only');

    const { propertyId } = await req.json().catch(() => ({}));
    if (!propertyId || typeof propertyId !== 'string') throw new HttpError(400, 'Missing propertyId');

    const propRef = db.collection('properties').doc(propertyId);
    const [propSnap, contactSnap] = await Promise.all([
      propRef.get(),
      propRef.collection('private').doc('contact').get(),
    ]);
    if (!propSnap.exists) throw new HttpError(404, 'Listing not found');
    const prop = propSnap.data()!;
    const contact = contactSnap.data() ?? {};

    const digits = String(contact.phone ?? '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!isIndianMobile(digits)) throw new HttpError(400, 'Listing has no valid owner mobile number');
    const ownerName = String(contact.ownerName || prop.lenderName || '').trim() || 'Owner';

    const ownerUid = await uidForPhone(digits);
    if (ownerUid === adminUid) throw new HttpError(400, 'This listing phone is the admin account');

    // Owner profile: create as a lender if new; never change an existing user's role.
    const ownerRef = db.collection('users').doc(ownerUid);
    const ownerSnap = await ownerRef.get();
    if (!ownerSnap.exists) {
      await ownerRef.set({
        name: ownerName,
        phone: `+91${digits}`,
        role: 'lender',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        createdBy: 'admin_whatsapp_link',
      });
    }
    const role = ownerSnap.exists ? ownerSnap.data()?.role : 'lender';

    // Move an admin-posted (assisted) listing into the owner's account.
    let moved = false;
    if (prop.assisted === true && prop.userId !== ownerUid) {
      await propRef.update({
        userId: ownerUid,
        lenderName: ownerName,
        movedFromAdmin: adminUid,
        movedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      moved = true;
    }

    const next = role === 'mediator' ? '/mediator' : role === 'tenant' ? '/tenant' : '/lender';
    const token = await createLoginLink({ uid: ownerUid, phone: digits, next, ttlMs: LINK_TTL, by: adminUid });
    const origin = new URL(req.url).origin;
    return Response.json({
      success: true,
      url: `${origin}/l/${token}`,
      phone: digits,
      name: ownerName,
      role,
      moved,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
