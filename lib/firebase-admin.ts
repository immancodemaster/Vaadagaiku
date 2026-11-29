import 'server-only';
import * as admin from 'firebase-admin';

// Lazy init so `next build` doesn't need service-account env vars.
function app(): admin.app.App {
  if (admin.apps.length) return admin.app();
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Firebase Admin env vars missing (FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, project id)');
  }
  return admin.initializeApp({
    credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
  });
}

function lazy<T extends object>(get: () => T): T {
  return new Proxy({} as T, {
    get(_t, prop) {
      const target = get() as any;
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

export const db = lazy(() => app().firestore());
export const auth = lazy(() => app().auth());
export { admin };
