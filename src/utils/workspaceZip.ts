import JSZip from 'jszip';
import { WorkspaceExportData } from '../types';
import { getAllMediaEntries, saveMediaBlob } from './mediaStorage';

/**
 * Packs all workspace data and IndexedDB binary assets into a single .zip bundle.
 */
export async function exportWorkspaceZip(
  containers: WorkspaceExportData['containers'],
  tasks: WorkspaceExportData['tasks'],
  activeTaskId: string | null
): Promise<Blob> {
  const zip = new JSZip();

  // 1. Prepare clean JSON metadata (omits transient blob: URLs)
  const cleanAttachments = (list?: any[]) =>
    list ? list.map(({ url: _omitted, ...rest }) => rest) : undefined;

  const cleanContainers: WorkspaceExportData['containers'] = {};
  for (const [id, c] of Object.entries(containers)) {
    cleanContainers[id] = {
      ...c,
      attachments: cleanAttachments(c.attachments),
    };
  }

  const cleanTasks: WorkspaceExportData['tasks'] = {};
  for (const [id, t] of Object.entries(tasks)) {
    cleanTasks[id] = {
      ...t,
      attachments: cleanAttachments(t.attachments),
      notes: (t.notes || []).map((n) => ({
        ...n,
        attachments: cleanAttachments(n.attachments),
      })),
    };
  }

  const payload: WorkspaceExportData = {
    version: 2,
    exportedAt: new Date().toISOString(),
    containers: cleanContainers,
    tasks: cleanTasks,
    activeTaskId,
  };

  zip.file('workspace.json', JSON.stringify(payload, null, 2));

  // 2. Fetch and embed all binary multimedia files
  const mediaEntries = await getAllMediaEntries();
  const assetsFolder = zip.folder('assets');

  if (assetsFolder) {
    for (const item of mediaEntries) {
      assetsFolder.file(item.id, item.blob);
    }
  }

  // 3. Compress to zip blob
  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

/**
 * Extracts and restores workspace data and assets from a .zip bundle.
 */
export async function importWorkspaceZip(
  zipFile: File
): Promise<{ success: boolean; data?: WorkspaceExportData; error?: string }> {
  try {
    const zip = await JSZip.loadAsync(zipFile);

    // 1. Locate workspace.json
    const jsonFile = zip.file('workspace.json');
    if (!jsonFile) {
      return {
        success: false,
        error: 'Invalid archive: "workspace.json" was not found in the ZIP bundle.',
      };
    }

    const jsonText = await jsonFile.async('text');
    const parsedData = JSON.parse(jsonText) as WorkspaceExportData;

    if (!parsedData || !parsedData.containers || !parsedData.tasks) {
      return {
        success: false,
        error: 'Invalid workspace schema inside ZIP bundle.',
      };
    }

    // 2. Extract and restore media assets into IndexedDB
    const assetsFolder = zip.folder('assets');
    if (assetsFolder) {
      const assetFilePromises: Promise<void>[] = [];

      assetsFolder.forEach((relativePath, file) => {
        if (!file.dir) {
          assetFilePromises.push(
            (async () => {
              const blob = await file.async('blob');
              const mediaId = relativePath.replace(/^assets\//, '');
              const mimeType = blob.type || 'image/webp';
              await saveMediaBlob(mediaId, blob, mediaId, mimeType);
            })()
          );
        }
      });

      await Promise.all(assetFilePromises);
    }

    return { success: true, data: parsedData };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to read ZIP archive';
    return { success: false, error: msg };
  }
}
