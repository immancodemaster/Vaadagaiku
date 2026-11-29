'use client';

import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { PropertyContact } from '@/types';

export const contactRef = (propertyId: string) => doc(db, 'properties', propertyId, 'private', 'contact');

/** Readable only by the owner, admins, or a tenant who unlocked the property (see firestore.rules). */
export async function getContact(propertyId: string): Promise<PropertyContact | null> {
  try {
    const snap = await getDoc(contactRef(propertyId));
    return snap.exists() ? (snap.data() as PropertyContact) : null;
  } catch {
    return null; // permission denied → not unlocked
  }
}

export async function saveContact(propertyId: string, contact: PropertyContact) {
  await setDoc(contactRef(propertyId), contact, { merge: true });
}

/** Admin only: copy each listing's private GPS onto it (for the admin map / filters). */
export async function withPrivateLocation<T extends { id: string; lat?: number; lng?: number }>(list: T[]): Promise<T[]> {
  return Promise.all(
    list.map(async (p) => {
      const c = await getContact(p.id);
      return c?.lat && c?.lng ? { ...p, lat: c.lat, lng: c.lng } : p;
    })
  );
}

/** All contacts this tenant has unlocked, keyed by propertyId. */
export async function loadUnlockedContacts(uid: string): Promise<Record<string, PropertyContact>> {
  const snap = await getDocs(query(collection(db, 'unlocks'), where('userId', '==', uid)));
  const map: Record<string, PropertyContact> = {};
  await Promise.all(
    snap.docs.map(async (u) => {
      const propertyId = u.data().propertyId as string;
      const c = await getContact(propertyId);
      if (c) map[propertyId] = c;
    })
  );
  return map;
}
