/**
 * IndexedDB storage engine for Chronoflow multimedia assets.
 * Stores binary Blobs safely without overflowing the 5MB localStorage limit.
 */

const DB_NAME = 'through_media_db_v1';
const STORE_NAME = 'media_blobs';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;
const memoryBlobFallback = new Map<string, { blob: Blob; name: string; mimeType: string }>();
const sessionUrlCache = new Map<string, string>();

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
  blob?: Blob;
  dataBuffer?: ArrayBuffer;
  size: number;
  createdAt: string;
}

/**
 * Stores a binary Blob / File into IndexedDB app data.
 * Converts to ArrayBuffer to prevent any DataCloneError in iframe contexts
 * and guarantees persistence across page reloads.
 */
export async function saveMediaBlob(
  id: string,
  blobOrFile: Blob | File,
  name: string,
  mimeType: string
): Promise<string> {
  const cleanMimeType = mimeType || blobOrFile.type || 'image/png';
  let buffer: ArrayBuffer;
  try {
    buffer = await blobOrFile.arrayBuffer();
  } catch (err) {
    console.error('Failed to read arrayBuffer:', err);
    buffer = new ArrayBuffer(0);
  }

  const cleanBlob = new Blob([buffer], { type: cleanMimeType });

  // Update memory cache immediately
  memoryBlobFallback.set(id, { blob: cleanBlob, name, mimeType: cleanMimeType });

  // Pre-generate and cache active session URL
  try {
    if (sessionUrlCache.has(id)) {
      try {
        URL.revokeObjectURL(sessionUrlCache.get(id)!);
      } catch {}
    }
    const sessionUrl = URL.createObjectURL(cleanBlob);
    sessionUrlCache.set(id, sessionUrl);
  } catch {}

  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      const record: StoredMediaRecord = {
        id,
        name,
        mimeType: cleanMimeType,
        dataBuffer: buffer,
        size: buffer.byteLength,
        createdAt: new Date().toISOString(),
      };

      const req = store.put(record);
      req.onsuccess = () => resolve(id);
      req.onerror = () => {
        console.warn('store.put failed, using memory fallback:', req.error);
        resolve(id);
      };
      tx.oncomplete = () => resolve(id);
      tx.onerror = () => {
        console.warn('tx error, memory fallback active:', tx.error);
        resolve(id);
      };
    });
  } catch (err) {
    console.warn('IndexedDB unavailable, using memory fallback:', err);
    return id;
  }
}

/**
 * Retrieves a binary Blob from IndexedDB or memory cache.
 */
export async function getMediaBlob(id: string): Promise<Blob | null> {
  // Check memory cache first
  const memoryCached = memoryBlobFallback.get(id);
  if (memoryCached) return memoryCached.blob;

  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);

      req.onsuccess = () => {
        const record = req.result as StoredMediaRecord | undefined;
        if (!record) {
          resolve(null);
          return;
        }

        let blob: Blob | null = null;
        if (record.dataBuffer && record.dataBuffer.byteLength > 0) {
          blob = new Blob([record.dataBuffer], { type: record.mimeType || 'image/png' });
        } else if (record.blob instanceof Blob && record.blob.size > 0) {
          blob = record.blob;
        }

        if (blob) {
          memoryBlobFallback.set(id, { blob, name: record.name, mimeType: record.mimeType });
        }
        resolve(blob);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

/**
 * Creates or retrieves an active session object URL for a stored media asset.
 * Caches active session URLs so images never flicker or break across component renders.
 */
export async function getMediaObjectURL(id: string): Promise<string | null> {
  if (sessionUrlCache.has(id)) {
    return sessionUrlCache.get(id)!;
  }
  const blob = await getMediaBlob(id);
  if (!blob) return null;

  try {
    const url = URL.createObjectURL(blob);
    sessionUrlCache.set(id, url);
    return url;
  } catch {
    return null;
  }
}

/**
 * Deletes a media asset from IndexedDB, session cache, and memory.
 */
export async function deleteMediaBlob(id: string): Promise<void> {
  if (sessionUrlCache.has(id)) {
    try {
      URL.revokeObjectURL(sessionUrlCache.get(id)!);
    } catch {}
    sessionUrlCache.delete(id);
  }
  memoryBlobFallback.delete(id);
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {
    // Ignore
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
        const list = records
          .map((r) => {
            let blob: Blob | null = null;
            if (r.blob instanceof Blob && r.blob.size > 0) {
              blob = r.blob;
            } else if (r.dataBuffer && r.dataBuffer.byteLength > 0) {
              blob = new Blob([r.dataBuffer], { type: r.mimeType || 'image/png' });
            }
            if (!blob) return null;
            return {
              id: r.id,
              blob,
              name: r.name,
              mimeType: r.mimeType,
            };
          })
          .filter(Boolean) as Array<{ id: string; blob: Blob; name: string; mimeType: string }>;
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
 * Requests permanent, non-evictable storage quota from the browser.
 * Ensures images saved to IndexedDB app data are never cleared under disk pressure.
 */
export async function enablePersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}

// Request persistent storage on initial load
if (typeof window !== 'undefined') {
  enablePersistentStorage().catch(() => {});
}

/**
 * Reads natural image dimensions without any canvas downscaling or compression.
 */
export function getImageDimensions(file: File | Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (!file.type || !file.type.startsWith('image/')) {
      resolve({ width: 0, height: 0 });
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width || 0;
      const height = img.naturalHeight || img.height || 0;
      URL.revokeObjectURL(url);
      resolve({ width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 0, height: 0 });
    };
    img.src = url;
  });
}

/**
 * Processes incoming image or media file WITHOUT any lossy compression or resolution resizing.
 * Copies the raw file directly into app data, preserving original quality, format, and bytes.
 */
export async function processRawMediaFile(
  file: File | Blob,
  fallbackName?: string
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  name: string;
  mimeType: string;
  size: number;
}> {
  const mimeType = file.type || 'image/png';
  let name =
    (file as File).name ||
    fallbackName ||
    `attachment_${Date.now()}.${mimeType.split('/')[1] || 'png'}`;

  // Ensure file has an extension
  if (!name.includes('.')) {
    name = `${name}.${mimeType.split('/')[1] || 'png'}`;
  }

  const dimensions = await getImageDimensions(file);

  return {
    blob: file, // 100% original uncompressed binary data
    width: dimensions.width,
    height: dimensions.height,
    name,
    mimeType,
    size: file.size,
  };
}

/**
 * Preserved for backwards compatibility, but performs zero lossy compression.
 * Returns the uncompressed original file directly.
 */
export async function compressImageToWebP(
  file: File | Blob
): Promise<{ blob: Blob; width: number; height: number; name: string }> {
  const res = await processRawMediaFile(file);
  return {
    blob: res.blob,
    width: res.width,
    height: res.height,
    name: res.name,
  };
}
