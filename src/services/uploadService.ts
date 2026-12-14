// src/services/uploadService.ts
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '../lib/firebase';
import { randomId } from '../lib/pollUtils';

export const MAX_UPLOAD_MB = 10;

/**
 * Resize and re-encode an image in the browser before upload.
 * Output is JPEG so it also renders inside the generated social share images
 * (the share-image renderer cannot decode WebP/AVIF).
 */
export async function compressImage(file: File, maxSide = 1600, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`Images must be smaller than ${MAX_UPLOAD_MB} MB.`);

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This image format is not supported. Try JPG or PNG.');
  });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process the image.');
  ctx.fillStyle = '#ffffff'; // flatten transparency (JPEG has no alpha)
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the image.'))), 'image/jpeg', quality),
  );
}

/** Compress and upload an image to Firebase Storage under polls/{uid}/, reporting progress 0–100. */
export async function uploadPollImage(
  file: File,
  uid: string,
  onProgress?: (pct: number) => void,
  maxSide?: number,
): Promise<string> {
  const blob = await compressImage(file, maxSide);
  const path = `polls/${uid}/${Date.now()}-${randomId()}.jpg`;
  const task = uploadBytesResumable(ref(storage, path), blob, {
    contentType: 'image/jpeg',
    cacheControl: 'public, max-age=31536000, immutable',
  });
  await new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      (s) => onProgress?.(Math.round((s.bytesTransferred / s.totalBytes) * 100)),
      (err) => {
        const code = (err as { code?: string }).code || '';
        if (code.includes('unauthorized')) reject(new Error('Upload not allowed. Are you signed in?'));
        else if (code.includes('unknown') || code.includes('bucket'))
          reject(new Error('Image storage is not set up yet (Firebase Storage needs to be enabled).'));
        else reject(new Error(err.message));
      },
      () => resolve(),
    );
  });
  return getDownloadURL(task.snapshot.ref);
}
