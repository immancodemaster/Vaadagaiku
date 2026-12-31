'use client';

import { deleteDoc, doc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/** Save or unsave a listing for this tenant, and keep the listing's save counter in step. */
export async function setListingSaved(uid: string, propertyId: string, save: boolean) {
  const ref = doc(db, 'saves', `${uid}_${propertyId}`);
  if (save) await setDoc(ref, { userId: uid, propertyId, createdAt: serverTimestamp() });
  else await deleteDoc(ref);
  // The counter is only for show; the save itself has already worked.
  await updateDoc(doc(db, 'properties', propertyId), { savesCount: increment(save ? 1 : -1) }).catch(() => {});
}
