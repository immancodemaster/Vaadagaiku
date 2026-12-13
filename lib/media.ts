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

// Uploads new photos (keeps existing URLs) and returns the final URL list in order.
export async function uploadPhotos(uid: string, items: PhotoItem[]): Promise<string[]> {
  const stamp = Date.now();
  return Promise.all(items.map((p, i) =>
    p.url ? Promise.resolve(p.url) : uploadToStorage(`properties/${uid}/photos/${stamp}_${i}.jpg`, p.file!)));
}
