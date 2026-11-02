/**
 * IndexedDB storage engine for Chronoflow multimedia assets.
 * Stores binary Blobs safely without overflowing the 5MB localStorage limit.
 */

const DB_NAME = 'through_media_db_v1';
const STORE_NAME = 'media_blobs';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;
const memoryBlobFallback = new Map<string, { blob: Blob; name: string; mimeType: string }>();

function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

export interface StoredMediaRecord {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  size: number;
  createdAt: string;
}

/**
 * Stores a binary Blob into IndexedDB.
 */
export async function saveMediaBlob(
  id: string,
  blob: Blob,
  name: string,
  mimeType: string
): Promise<string> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      const record: StoredMediaRecord = {
        id,
        name,
        mimeType,
        blob,
        size: blob.size,
        createdAt: new Date().toISOString(),
      };

      const req = store.put(record);
      req.onsuccess = () => resolve(id);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    // Fallback to memory map if IndexedDB is restricted
    console.warn('IndexedDB unavailable, using memory fallback:', err);
    memoryBlobFallback.set(id, { blob, name, mimeType });
    return id;
  }
}

/**
 * Retrieves a binary Blob from IndexedDB.
 */
export async function getMediaBlob(id: string): Promise<Blob | null> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);

      req.onsuccess = () => {
        const record = req.result as StoredMediaRecord | undefined;
        if (record && record.blob) {
          resolve(record.blob);
        } else {
          resolve(memoryBlobFallback.get(id)?.blob || null);
        }
      };
      req.onerror = () => resolve(memoryBlobFallback.get(id)?.blob || null);
    });
  } catch {
    return memoryBlobFallback.get(id)?.blob || null;
  }
}

/**
 * Creates an object URL for a stored media asset.
 */
export async function getMediaObjectURL(id: string): Promise<string | null> {
  const blob = await getMediaBlob(id);
  if (!blob) return null;
  return URL.createObjectURL(blob);
}

/**
 * Deletes a media asset from IndexedDB.
 */
export async function deleteMediaBlob(id: string): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    memoryBlobFallback.delete(id);
  }
}

/**
 * Retrieves all stored media records (for ZIP export).
 */
export async function getAllMediaEntries(): Promise<
  Array<{ id: string; blob: Blob; name: string; mimeType: string }>
> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        const records = (req.result || []) as StoredMediaRecord[];
        const list = records.map((r) => ({
          id: r.id,
          blob: r.blob,
          name: r.name,
          mimeType: r.mimeType,
        }));
        resolve(list);
      };

      req.onerror = () => {
        const list: Array<{ id: string; blob: Blob; name: string; mimeType: string }> = [];
        memoryBlobFallback.forEach((val, id) => {
          list.push({ id, ...val });
        });
        resolve(list);
      };
    });
  } catch {
    const list: Array<{ id: string; blob: Blob; name: string; mimeType: string }> = [];
    memoryBlobFallback.forEach((val, id) => {
      list.push({ id, ...val });
    });
    return list;
  }
}

/**
 * Client-side WebP image compression via HTML5 Canvas.
 * Resizes large images (max 1600px width/height) and encodes as modern WebP at ~82% quality.
 * Shrinks 5MB photos down to ~150-250KB with zero visible loss.
 */
export async function compressImageToWebP(
  file: File | Blob,
  maxDimension = 1600,
  quality = 0.82
): Promise<{ blob: Blob; width: number; height: number; name: string }> {
  return new Promise((resolve, reject) => {
    // If not an image, return raw
    if (!file.type.startsWith('image/')) {
      resolve({
        blob: file,
        width: 0,
        height: 0,
        name: (file as File).name || 'attachment',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          resolve({
            blob: file,
            width: img.width,
            height: img.height,
            name: (file as File).name || 'image.webp',
          });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Convert to WebP format
        canvas.toBlob(
          (compressedBlob) => {
            if (compressedBlob) {
              const baseName = ((file as File).name || 'image').replace(/\.[^/.]+$/, '');
              resolve({
                blob: compressedBlob,
                width,
                height,
                name: `${baseName}.webp`,
              });
            } else {
              resolve({
                blob: file,
                width,
                height,
                name: (file as File).name || 'image',
              });
            }
          },
          'image/webp',
          quality
        );
      };
      img.onerror = () => reject(new Error('Failed to load image for compression'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
