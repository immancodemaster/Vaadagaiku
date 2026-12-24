import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, getDoc, setDoc, updateDoc, writeBatch, collection, increment, getDocs, query, where, deleteField, addDoc, serverTimestamp } from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'vaadagaiku-test',
  firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), host: '127.0.0.1', port: 8080 },
});

const ctx = (uid, phone = '+919000000000') => env.authenticatedContext(uid, { phone_number: phone }).firestore();
const anon = env.unauthenticatedContext().firestore();

await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await setDoc(doc(db, 'users/lender1'), { name: 'L', phone: '+919000000001', role: 'lender' });
  await setDoc(doc(db, 'users/tenant1'), { name: 'T', phone: '+919000000002', role: 'tenant' });
  await setDoc(doc(db, 'users/tenant2'), { name: 'T2', phone: '+919000000003', role: 'tenant' });
  await setDoc(doc(db, 'users/admin1'), { name: 'A', phone: '+919000000004', role: 'admin' });
  await setDoc(doc(db, 'properties/p1'), { userId: 'lender1', title: 'House', rent: 5000, location: 'Thanjavur', propertyType: 'residential', views: 0, likesCount: 0, savesCount: 0, verified: false, available: true });
  await setDoc(doc(db, 'properties/p1/private/contact'), { phone: '9000000001', address: 'Main St' });
  await setDoc(doc(db, 'properties/pgps'), { userId: 'lender1', title: 'Old', rent: 5000, location: 'Thanjavur', propertyType: 'residential', verified: false, lat: 10.78, lng: 79.13 });
  await setDoc(doc(db, 'bookings/bk1'), { userId: 'tenant1', venueId: 'v1', userName: 'T' });
  await setDoc(doc(db, 'unlocks/tenant1_p1'), { userId: 'tenant1', propertyId: 'p1' });
  await setDoc(doc(db, 'passes/pass_x'), { userId: 'tenant1', contactsUsed: 0, contactsLimit: 5 });
  await setDoc(doc(db, 'payments/pass_x'), { userId: 'tenant1', status: 'completed' });
});

let pass = 0, fail = 0;
async function t(name, p) {
  try { await p; pass++; console.log('  ok  ', name); }
  catch (e) { fail++; console.log('  FAIL', name, '-', e.message?.split('\n')[0]); }
}

const L = ctx('lender1', '+919000000001'), T1 = ctx('tenant1', '+919000000002'), T2 = ctx('tenant2', '+919000000003'), A = ctx('admin1', '+919000000004');

console.log('Paywall');
await t('anyone can read public listing', assertSucceeds(getDoc(doc(anon, 'properties/p1'))));
await t('logged-out cannot read contact', assertFails(getDoc(doc(anon, 'properties/p1/private/contact'))));
await t('tenant WITHOUT unlock cannot read contact', assertFails(getDoc(doc(T2, 'properties/p1/private/contact'))));
await t('tenant WITH unlock can read contact', assertSucceeds(getDoc(doc(T1, 'properties/p1/private/contact'))));
await t('owner can read own contact', assertSucceeds(getDoc(doc(L, 'properties/p1/private/contact'))));
await t('admin can read contact', assertSucceeds(getDoc(doc(A, 'properties/p1/private/contact'))));
await t('tenant cannot create own unlock', assertFails(setDoc(doc(T2, 'unlocks/tenant2_p1'), { userId: 'tenant2', propertyId: 'p1' })));
await t('tenant cannot create a pass', assertFails(setDoc(doc(T2, 'passes/fake'), { userId: 'tenant2', contactsUsed: 0, contactsLimit: 99 })));
await t('tenant cannot edit own pass', assertFails(updateDoc(doc(T1, 'passes/pass_x'), { contactsUsed: 0, contactsLimit: 999 })));
await t('tenant cannot fake a payment', assertFails(setDoc(doc(T2, 'payments/x'), { userId: 'tenant2', status: 'completed' })));
await t('tenant reads own pass list', assertSucceeds(getDocs(query(collection(T1, 'passes'), where('userId', '==', 'tenant1')))));
await t('tenant cannot read others passes', assertFails(getDoc(doc(T2, 'passes/pass_x'))));
await t('tenant reads own unlocks', assertSucceeds(getDocs(query(collection(T1, 'unlocks'), where('userId', '==', 'tenant1')))));

console.log('Roles');
const N = ctx('new1', '+919000000009');
await t('new user cannot sign up as admin', assertFails(setDoc(doc(N, 'users/new1'), { name: 'x', phone: '+919000000009', role: 'admin' })));
await t('new user cannot use someone else\'s phone', assertFails(setDoc(doc(N, 'users/new1'), { name: 'x', phone: '+919999999999', role: 'tenant' })));
await t('new user signs up as tenant', assertSucceeds(setDoc(doc(N, 'users/new1'), { name: 'x', phone: '+919000000009', role: 'tenant' })));
await t('user cannot change own role', assertFails(updateDoc(doc(T1, 'users/tenant1'), { role: 'admin' })));
await t('user can change own name', assertSucceeds(updateDoc(doc(T1, 'users/tenant1'), { name: 'New' })));

console.log('Listings');
await t('tenant cannot create listing', assertFails(setDoc(doc(T1, 'properties/p9'), { userId: 'tenant1', verified: false })));
await t('lender cannot put phone on public doc', assertFails(setDoc(doc(L, 'properties/p8'), { userId: 'lender1', verified: false, phone: '1' })));
const b = writeBatch(L);
b.set(doc(L, 'properties/p2'), { userId: 'lender1', title: 'Shop', rent: 5000, location: 'Thanjavur', propertyType: 'commercial', verified: false, views: 0 });
b.set(doc(L, 'properties/p2/private/contact'), { phone: '9', address: 'x' });
await t('lender creates listing + contact in one batch', assertSucceeds(b.commit()));
await t('lender cannot put GPS on public doc', assertFails(setDoc(doc(L, 'properties/p6'), { userId: 'lender1', verified: false, lat: 10.78, lng: 79.13 })));
await t('lender cannot create with fake views', assertFails(setDoc(doc(L, 'properties/p5'), { userId: 'lender1', verified: false, views: 500 })));
await t('lender cannot add GPS to public doc later', assertFails(updateDoc(doc(L, 'properties/p1'), { lat: 10.78, lng: 79.13 })));
await t('lender cannot inflate own views', assertFails(updateDoc(doc(L, 'properties/p1'), { title: 'x', views: 9999 })));
await t('lender can remove legacy GPS', assertSucceeds(updateDoc(doc(L, 'properties/pgps'), { lat: deleteField(), lng: deleteField() })));
await t('lender can add rent details', assertSucceeds(updateDoc(doc(L, 'properties/p1'), { details: { tenants: 'family', bhk: '2', advance: 20000, water: 'both', eb: 'separate', food: 'any', parking: 'bike' } })));
await t('lender cannot add unknown detail key', assertFails(updateDoc(doc(L, 'properties/p1'), { details: { pets: 'yes' } })));
await t('lender cannot add bad detail value', assertFails(updateDoc(doc(L, 'properties/p1'), { details: { bhk: '9' } })));
await t('lender cannot add text advance', assertFails(updateDoc(doc(L, 'properties/p1'), { details: { advance: 'lots' } })));
await t('lender can clear rent details', assertSucceeds(updateDoc(doc(L, 'properties/p1'), { details: deleteField() })));
const ab = writeBatch(A);
ab.set(doc(A, 'properties/pa'), { userId: 'admin1', title: 'Assisted', rent: 5000, location: 'Thanjavur', propertyType: 'residential', verified: false, views: 0, assisted: true });
ab.set(doc(A, 'properties/pa/private/contact'), { phone: '9', address: 'x', ownerName: 'Paati' });
await t('admin creates assisted listing + contact', assertSucceeds(ab.commit()));
await t('admin cannot create a listing for someone else', assertFails(setDoc(doc(A, 'properties/pb'), { userId: 'lender1', verified: false })));
await t('lender creates a valid listing', assertSucceeds(setDoc(doc(L, 'properties/p7'), { userId: 'lender1', title: 'New', rent: 5000, location: 'Thanjavur', propertyType: 'residential', verified: false, featured: false, available: true, views: 0, likesCount: 0, savesCount: 0 })));
await t('lender cannot add unknown fields', assertFails(setDoc(doc(L, 'properties/p8'), { userId: 'lender1', title: 'New', rent: 5000, location: 'Thanjavur', propertyType: 'residential', verified: false, hack: true })));
await t('lender cannot mark own listing assisted', assertFails(setDoc(doc(L, 'properties/p9'), { userId: 'lender1', title: 'New', rent: 5000, location: 'Thanjavur', propertyType: 'residential', verified: false, assisted: true })));
await t('lender cannot set negative rent', assertFails(updateDoc(doc(L, 'properties/p1'), { rent: -1 })));
await t('lender cannot self-verify', assertFails(updateDoc(doc(L, 'properties/p1'), { verified: true })));
await t('lender cannot self-feature', assertFails(updateDoc(doc(L, 'properties/p1'), { featured: true })));
await t('lender cannot create a featured listing', assertFails(setDoc(doc(L, 'properties/p7'), { userId: 'lender1', verified: false, featured: true })));
await t('admin features a listing', assertSucceeds(updateDoc(doc(A, 'properties/p1'), { featured: true })));
await t('lender edits own title', assertSucceeds(updateDoc(doc(L, 'properties/p1'), { title: 'House 2' })));
await t('lender updates own contact', assertSucceeds(setDoc(doc(L, 'properties/p1/private/contact'), { phone: '8', address: 'y' })));
await t('other user cannot edit contact', assertFails(setDoc(doc(T1, 'properties/p1/private/contact'), { phone: '0', address: 'z' })));
await t('tenant cannot edit title', assertFails(updateDoc(doc(T1, 'properties/p1'), { title: 'hack' })));
await t('tenant increments views', assertSucceeds(updateDoc(doc(T1, 'properties/p1'), { views: increment(1) })));
await t('tenant cannot set views to 1000', assertFails(updateDoc(doc(T1, 'properties/p1'), { views: 1000 })));
await t('admin verifies listing', assertSucceeds(updateDoc(doc(A, 'properties/p1'), { verified: true })));
await t('admin marks deal happy', assertSucceeds(updateDoc(doc(A, 'payments/pass_x'), { happy: true })));

console.log('Visit proof');
const visit = (over = {}) => ({ propertyId: 'p1', adminUid: 'admin1', lat: 10.78, lng: 79.13, accuracyM: 12, distanceM: 30, note: 'ok', photos: ['visits/p1/1_0.jpg'], visitedAt: serverTimestamp(), ...over });
const vb = writeBatch(A);
vb.set(doc(A, 'visits/v1'), visit());
vb.update(doc(A, 'properties/p1'), { verified: true, visitedAt: serverTimestamp() });
await t('admin saves a visit and verifies in one batch', assertSucceeds(vb.commit()));
await t('admin lists visits of a listing', assertSucceeds(getDocs(query(collection(A, 'visits'), where('propertyId', '==', 'p1')))));
await t('visit without a photo is rejected', assertFails(setDoc(doc(A, 'visits/v2'), visit({ photos: [] }))));
await t('visit with 4 photos is rejected', assertFails(setDoc(doc(A, 'visits/v2'), visit({ photos: ['a', 'b', 'c', 'd'] }))));
await t('visit without GPS is rejected', assertFails(setDoc(doc(A, 'visits/v2'), visit({ lat: null }))));
await t('visit cannot be back-dated', assertFails(setDoc(doc(A, 'visits/v2'), visit({ visitedAt: new Date(0) }))));
await t('visit cannot name another admin', assertFails(setDoc(doc(A, 'visits/v2'), visit({ adminUid: 'admin2' }))));
await t('visit needs a real listing', assertFails(setDoc(doc(A, 'visits/v2'), visit({ propertyId: 'nope' }))));
await t('saved visit cannot be edited', assertFails(updateDoc(doc(A, 'visits/v1'), { note: 'changed' })));
await t('tenant WITH unlock cannot read visit proof', assertFails(getDoc(doc(T1, 'visits/v1'))));
await t('owner cannot read visit proof', assertFails(getDoc(doc(L, 'visits/v1'))));
await t('logged-out cannot read visit proof', assertFails(getDoc(doc(anon, 'visits/v1'))));
await t('owner cannot create a visit', assertFails(setDoc(doc(L, 'visits/v3'), visit({ adminUid: 'lender1' }))));
await t('owner cannot set a visit date', assertFails(updateDoc(doc(L, 'properties/p1'), { visitedAt: new Date(0) })));
await t('owner can still edit a visited listing', assertSucceeds(updateDoc(doc(L, 'properties/p1'), { rent: 5500 })));

console.log('Settings');
await t('anyone can read settings', assertSucceeds(getDoc(doc(anon, 'settings/app'))));
await t('tenant cannot turn off payments', assertFails(setDoc(doc(T1, 'settings/app'), { tenantPassRequired: false })));
await t('admin can change settings', assertSucceeds(setDoc(doc(A, 'settings/app'), { tenantPassRequired: false })));

console.log('Help requests');
await t('logged-out owner can request help', assertSucceeds(addDoc(collection(anon, 'helpRequests'), { name: 'Paati', phone: '+919876543210', area: 'Thanjavur', status: 'new', createdAt: serverTimestamp() })));
await t('bad phone is rejected', assertFails(addDoc(collection(anon, 'helpRequests'), { name: 'x', phone: '12345', status: 'new', createdAt: serverTimestamp() })));
await t('extra fields are rejected', assertFails(addDoc(collection(anon, 'helpRequests'), { name: 'x', phone: '+919876543210', status: 'done', createdAt: serverTimestamp() })));
await t('tenant cannot read help requests', assertFails(getDocs(collection(T1, 'helpRequests'))));
await t('admin reads help requests', assertSucceeds(getDocs(collection(A, 'helpRequests'))));

console.log('Hourly (disabled)');
await t('tenant reads own booking', assertSucceeds(getDoc(doc(T1, 'bookings/bk1'))));
await t('other tenant cannot read booking', assertFails(getDoc(doc(T2, 'bookings/bk1'))));
await t('tenant cannot create a venue', assertFails(setDoc(doc(T1, 'venues/v9'), { ownerId: 'tenant1' })));
await t('tenant cannot create a booking', assertFails(setDoc(doc(T1, 'bookings/b1'), { userId: 'tenant1', venueId: 'v1', amount: 0 })));

console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);
