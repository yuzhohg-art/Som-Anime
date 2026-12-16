import {
  getDownloadURL,
  ref,
  uploadBytes,
  uploadBytesResumable,
  UploadTask,
} from 'firebase/storage';
import { storage } from './firebase';

export const MAX_MOVIE_UPLOAD_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB

function resizeImageToBlob(file: File, maxWidth = 600): Promise<{ blob: Blob; ext: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas lama helin'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const tryWebp = (quality: number) =>
          new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), 'image/webp', quality));
        const tryJpeg = (quality: number) =>
          new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), 'image/jpeg', quality));

        tryWebp(0.84)
          .then(async (webpBlob) => {
            if (webpBlob && webpBlob.size > 0) {
              resolve({ blob: webpBlob, ext: 'webp' });
              return;
            }
            const jpegBlob = await tryJpeg(0.84);
            if (jpegBlob && jpegBlob.size > 0) {
              resolve({ blob: jpegBlob, ext: 'jpg' });
              return;
            }
            reject(new Error('Sawirka lama beddeli karin'));
          })
          .catch(reject);
      };
      img.onerror = () => reject(new Error('Sawirka lama furi karin'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Faylka lama akhrin karin'));
    reader.readAsDataURL(file);
  });
}

export async function uploadAnimePoster(file: File, animeIdHint: string): Promise<string> {
  const safeId = (animeIdHint || 'temp').replace(/[^a-zA-Z0-9_-]/g, '_');
  const { blob, ext } = await resizeImageToBlob(file, 600);
  const objectRef = ref(storage, `posters/${safeId}/poster_${Date.now()}.${ext}`);
  await uploadBytes(objectRef, blob, {
    contentType: ext === 'webp' ? 'image/webp' : 'image/jpeg',
    cacheControl: 'public, max-age=31536000',
  });
  return getDownloadURL(objectRef);
}

export interface LargeVideoUploadProgress {
  bytesTransferred: number;
  totalBytes: number;
  percent: number;
}

export function startLargeVideoUpload(
  file: File,
  movieIdHint: string,
  callbacks: {
    onProgress: (p: LargeVideoUploadProgress) => void;
    onComplete: (url: string) => void;
    onError: (err: unknown) => void;
  }
): UploadTask {
  const safeId = (movieIdHint || 'movie').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'movie.mp4';
  const objectRef = ref(storage, `videos/${safeId}/${Date.now()}_${safeName}`);

  const task = uploadBytesResumable(objectRef, file, {
    contentType: file.type || 'video/mp4',
    cacheControl: 'public, max-age=31536000',
  });

  task.on(
    'state_changed',
    (snapshot) => {
      const total = snapshot.totalBytes || file.size || 1;
      const pct = Math.min(100, Math.round((snapshot.bytesTransferred / total) * 100));
      callbacks.onProgress({
        bytesTransferred: snapshot.bytesTransferred,
        totalBytes: total,
        percent: pct,
      });
    },
    (error) => {
      callbacks.onError(error);
    },
    async () => {
      try {
        const url = await getDownloadURL(task.snapshot.ref);
        callbacks.onComplete(url);
      } catch (err) {
        callbacks.onError(err);
      }
    }
  );

  return task;
}

export function formatFileSizeLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}
