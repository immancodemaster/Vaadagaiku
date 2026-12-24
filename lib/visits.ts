'use client';

import { collection, doc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import { Visit } from '@/types';

export const MAX_VISIT_PHOTOS = 3;
export const MAX_VISIT_NOTE = 500;
/** Further than this from the listing's own pin: warn the admin (never block). */
export const FAR_METRES = 200;

/** Straight-line distance between two GPS points, in whole metres. */
export function distanceMetres(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.pow(Math.sin(rad(bLat - aLat) / 2), 2)
    + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.pow(Math.sin(rad(bLng - aLng) / 2), 2);
  return Math.round(2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h))));
}

/** "24 Dec" (with the year when it isn't this year). Empty while there is no visit date. */
export function visitDate(at: any, lang: 'en' | 'ta'): string {
  if (!at) return '';
  const d: Date = at instanceof Date ? at : new Date((at.seconds ?? 0) * 1000);
  if (!d.getTime()) return '';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export interface NewVisit {
  propertyId: string;
  adminUid: string;
  lat: number;
  lng: number;
  accuracyM: number;
  /** Only when the listing has its own GPS pin. */
  distanceM?: number;
  note: string;
  photos: File[];
}

/** Saves the evidence (admin-only) and marks the listing verified, together. */
export async function saveVisit(v: NewVisit): Promise<void> {
  const stamp = Date.now();
  // Paths, not download URLs: a download URL opens for anyone who has it.
  const photos = await Promise.all(v.photos.map(async (file, i) => {
    const path = `visits/${v.propertyId}/${stamp}_${i}.jpg`;
    await uploadBytes(ref(storage, path), file, { contentType: 'image/jpeg' });
    return path;
  }));
  const batch = writeBatch(db);
  batch.set(doc(collection(db, 'visits')), {
    propertyId: v.propertyId, adminUid: v.adminUid,
    lat: v.lat, lng: v.lng, accuracyM: Math.round(v.accuracyM),
    ...(v.distanceM !== undefined ? { distanceM: v.distanceM } : {}),
    note: v.note.trim().slice(0, MAX_VISIT_NOTE), photos,
    visitedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'properties', v.propertyId), {
    verified: true, verifiedAt: serverTimestamp(), verifiedBy: v.adminUid, visitedAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Admin only: past visits to a listing, newest first. */
export async function loadVisits(propertyId: string): Promise<Visit[]> {
  const snap = await getDocs(query(collection(db, 'visits'), where('propertyId', '==', propertyId)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Visit))
    .sort((a, b) => (b.visitedAt?.seconds ?? 0) - (a.visitedAt?.seconds ?? 0));
}

export const visitPhotoUrl = (path: string) => getDownloadURL(ref(storage, path));
