// One-time migration: move phone/address/GPS (lat, lng) off public property docs into
// properties/{id}/private/contact, and copy old ₹50 per-contact payments into
// unlocks/{uid}_{propertyId} so earlier buyers keep access.
//
// Usage (needs a service-account JSON from Firebase console → Project settings → Service accounts):
//   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json node scripts/migrate-contacts.mjs          # dry run
//   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json node scripts/migrate-contacts.mjs --apply
import admin from 'firebase-admin';

const APPLY = process.argv.includes('--apply');
admin.initializeApp({ credential: admin.credential.applicationDefault() });
const db = admin.firestore();
const { FieldValue } = admin.firestore;

let moved = 0;
let unlocks = 0;

const props = await db.collection('properties').get();
for (const d of props.docs) {
  const { phone, address, lenderName, lat, lng } = d.data();
  if (phone === undefined && address === undefined && lat === undefined && lng === undefined) continue;
  console.log(`property ${d.id}: move contact (${phone ?? '-'})`);
  moved++;
  if (!APPLY) continue;
  const batch = db.batch();
  batch.set(d.ref.collection('private').doc('contact'), {
    ...(phone !== undefined ? { phone } : {}),
    ...(address !== undefined ? { address } : {}),
    ...(lat !== undefined && lng !== undefined ? { lat, lng } : {}),
    ...(lenderName ? { ownerName: lenderName } : {}),
  }, { merge: true });
  batch.update(d.ref, {
    phone: FieldValue.delete(), address: FieldValue.delete(),
    lat: FieldValue.delete(), lng: FieldValue.delete(),
  });
  await batch.commit();
}

const pays = await db.collection('payments').where('status', '==', 'completed').get();
for (const p of pays.docs) {
  const { userId, propertyId } = p.data();
  if (!userId || !propertyId) continue;
  const ref = db.collection('unlocks').doc(`${userId}_${propertyId}`);
  unlocks++;
  console.log(`unlock ${ref.id} (from payment ${p.id})`);
  if (APPLY) {
    await ref.set({ userId, propertyId, passId: `legacy:${p.id}`, unlockedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
}

console.log(`\n${APPLY ? 'Done' : 'Dry run'}: ${moved} contacts moved, ${unlocks} unlocks written.`);
if (!APPLY) console.log('Run again with --apply to write changes.');
