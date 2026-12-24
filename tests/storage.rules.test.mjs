import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';

const rules = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
// storage.rules reads the user's role from Firestore, so this must be the emulator's own project.
const env = await initializeTestEnvironment({
  projectId: 'vaadagaiku-test',
  firestore: { rules: rules('firestore.rules'), host: '127.0.0.1', port: 8080 },
  storage: { rules: rules('storage.rules'), host: '127.0.0.1', port: 9199 },
});

await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  for (const role of ['lender', 'mediator', 'tenant', 'admin']) {
    await setDoc(doc(db, `users/s_${role}`), { name: role, phone: '+919000000000', role });
  }
});

const as = (role) => env.authenticatedContext(`s_${role}`).storage();
const anon = env.unauthenticatedContext().storage();
const put = (st, path, contentType = 'image/jpeg', size = 10) => uploadBytes(ref(st, path), new Uint8Array(size), { contentType });

let pass = 0, fail = 0;
async function t(name, p) {
  try { await p; pass++; console.log('  ok  ', name); }
  catch (e) { fail++; console.log('  FAIL', name, '-', e.message?.split('\n')[0]); }
}

console.log('Listing photos / videos');
await t('owner uploads a photo', assertSucceeds(put(as('lender'), 'properties/s_lender/photos/a.jpg')));
await t('mediator uploads a photo', assertSucceeds(put(as('mediator'), 'properties/s_mediator/photos/a.jpg')));
await t('mediator uploads a video', assertSucceeds(put(as('mediator'), 'properties/s_mediator/a.mp4', 'video/mp4')));
await t('mediator cannot upload into an owner folder', assertFails(put(as('mediator'), 'properties/s_lender/photos/b.jpg')));
await t('mediator cannot upload other file types', assertFails(put(as('mediator'), 'properties/s_mediator/a.html', 'text/html')));
await t('tenant cannot upload', assertFails(put(as('tenant'), 'properties/s_tenant/photos/a.jpg')));
await t('logged-out cannot upload', assertFails(put(anon, 'properties/s_lender/photos/c.jpg')));

console.log('Visit proof');
await t('admin uploads a visit photo', assertSucceeds(put(as('admin'), 'visits/p1/1_0.jpg')));
await t('admin reads a visit photo', assertSucceeds(getBytes(ref(as('admin'), 'visits/p1/1_0.jpg'))));
await t('admin cannot upload a non-image', assertFails(put(as('admin'), 'visits/p1/1_1.pdf', 'application/pdf')));
await t('admin cannot upload a 3 MB photo', assertFails(put(as('admin'), 'visits/p1/1_2.jpg', 'image/jpeg', 3 * 1024 * 1024)));
await t('admin cannot replace a visit photo', assertFails(put(as('admin'), 'visits/p1/1_0.jpg')));
await t('admin cannot delete a visit photo', assertFails(deleteObject(ref(as('admin'), 'visits/p1/1_0.jpg'))));
for (const role of ['lender', 'mediator', 'tenant']) {
  await t(`${role} cannot read a visit photo`, assertFails(getBytes(ref(as(role), 'visits/p1/1_0.jpg'))));
  await t(`${role} cannot upload a visit photo`, assertFails(put(as(role), `visits/p1/x_${role}.jpg`)));
}
await t('logged-out cannot read a visit photo', assertFails(getBytes(ref(anon, 'visits/p1/1_0.jpg'))));

console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);
