import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';

export const MAX_PHOTOS = 6;
const PHOTO_MAX_SIDE = 1280;
const PHOTO_QUALITY = 0.75;

// Resize + re-encode a phone photo to a ~150-350 KB JPEG (also strips EXIF/GPS).
export async function compressImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  } catch {
    bitmap = await createImageBitmap(file);
  }
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('photo'))), 'image/jpeg', PHOTO_QUALITY));
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}

export function uploadToStorage(path: string, file: File, onProgress?: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });
    task.on('state_changed',
      (snap) => onProgress?.(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      reject,
      async () => resolve(await getDownloadURL(task.snapshot.ref)));
  });
}

export type PhotoItem = { url?: string; file?: File; preview: string };

// Grabs one frame (about 1 s in) from a video as a JPEG, used as the listing's
// cover picture when the owner adds no photos. Returns null if the browser can't read it.
export function videoFrame(file: File): Promise<File | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    const done = (f: File | null) => { URL.revokeObjectURL(url); resolve(f); };
    const timer = setTimeout(() => done(null), 15000);
    v.onerror = () => { clearTimeout(timer); done(null); };
    v.onloadedmetadata = () => {
      const d = isFinite(v.duration) ? v.duration : 0;
      v.currentTime = d > 0 ? Math.min(1, d / 2) : 0;
    };
    v.onseeked = () => {
      clearTimeout(timer);
      if (!v.videoWidth) return done(null);
      const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(v.videoWidth * scale);
      canvas.height = Math.round(v.videoHeight * scale);
      canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => done(b ? new File([b], 'cover.jpg', { type: 'image/jpeg' }) : null), 'image/jpeg', PHOTO_QUALITY);
    };
    v.src = url;
  });
}

// Uploads new photos (keeps existing URLs) and returns the final URL list in order.
export async function uploadPhotos(uid: string, items: PhotoItem[], onProgress?: (done: number, total: number) => void): Promise<string[]> {
  const stamp = Date.now();
  const total = items.filter((p) => !p.url).length;
  let done = 0;
  if (total) onProgress?.(0, total);
  return Promise.all(items.map(async (p, i) => {
    if (p.url) return p.url;
    const url = await uploadToStorage(`properties/${uid}/photos/${stamp}_${i}.jpg`, p.file!);
    done += 1; onProgress?.(done, total);
    return url;
  }));
}
