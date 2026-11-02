import React, { useState, useEffect, useRef } from 'react';
import {
  Image as ImageIcon,
  Paperclip,
  Trash2,
  X,
  Download,
  Loader2,
  Maximize2,
  FileImage,
} from 'lucide-react';
import { MediaAttachment } from '../types';
import {
  compressImageToWebP,
  saveMediaBlob,
  getMediaObjectURL,
  deleteMediaBlob,
} from '../utils/mediaStorage';

interface MediaGalleryProps {
  attachments?: MediaAttachment[];
  onAddAttachment: (attachment: MediaAttachment) => void;
  onRemoveAttachment: (attachmentId: string) => void;
  readOnly?: boolean;
  allowDelete?: boolean;
  label?: string;
}

export const MediaGallery: React.FC<MediaGalleryProps> = ({
  attachments = [],
  onAddAttachment,
  onRemoveAttachment,
  readOnly = false,
  allowDelete = true,
  label = 'Attachments & Media',
}) => {
  const [objectUrls, setObjectUrls] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<{ id: string; url: string; name: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load object URLs from IndexedDB for each attachment
  useEffect(() => {
    let isMounted = true;
    const activeUrls: string[] = [];

    async function loadUrls() {
      const urls: Record<string, string> = {};
      for (const att of attachments) {
        if (att.url) {
          urls[att.id] = att.url;
        } else {
          try {
            const url = await getMediaObjectURL(att.id);
            if (url && isMounted) {
              urls[att.id] = url;
              activeUrls.push(url);
            }
          } catch {}
        }
      }
      if (isMounted) {
        setObjectUrls(urls);
      }
    }

    loadUrls();

    return () => {
      isMounted = false;
      activeUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [attachments]);

  // Process incoming file (compress to WebP and save to IndexedDB)
  const processAndSaveFile = async (file: File) => {
    setIsProcessing(true);
    try {
      const { blob, width, height, name } = await compressImageToWebP(file);
      const mediaId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      await saveMediaBlob(mediaId, blob, name, blob.type || 'image/webp');

      const url = URL.createObjectURL(blob);
      setObjectUrls((prev) => ({ ...prev, [mediaId]: url }));

      const attachment: MediaAttachment = {
        id: mediaId,
        name,
        mimeType: blob.type || 'image/webp',
        size: blob.size,
        createdAt: new Date().toISOString(),
        width,
        height,
        url,
      };

      onAddAttachment(attachment);
    } catch (err) {
      console.error('Failed to attach media:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    for (let i = 0; i < files.length; i++) {
      await processAndSaveFile(files[i]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDownload = (url: string, name: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
          <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
          <span>
            {label} ({attachments.length})
          </span>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileInputChange}
              accept="image/*"
              multiple
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/80 text-[11px] font-medium transition cursor-pointer disabled:opacity-50"
              title="Attach images from device or paste directly (Ctrl+V)"
            >
              {isProcessing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
              ) : (
                <Paperclip className="w-3.5 h-3.5 text-blue-400" />
              )}
              <span>{isProcessing ? 'Compressing...' : 'Attach Image'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Attachments Grid */}
      {attachments.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {attachments.map((att) => {
            const url = objectUrls[att.id] || att.url;
            return (
              <div
                key={att.id}
                className="group relative bg-slate-950 border border-slate-800 rounded-xl overflow-hidden hover:border-slate-700 transition shadow-xs flex flex-col justify-between"
              >
                {/* Image Thumbnail with Click-to-Zoom */}
                <div
                  onClick={() => url && setPreviewMedia({ id: att.id, url, name: att.name })}
                  className="h-28 w-full bg-slate-900/80 flex items-center justify-center overflow-hidden cursor-pointer relative"
                >
                  {url ? (
                    <img
                      src={url}
                      alt={att.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-600">
                      <FileImage className="w-6 h-6" />
                      <span className="text-[10px]">Loading...</span>
                    </div>
                  )}

                  {/* Zoom Overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <Maximize2 className="w-5 h-5 drop-shadow-md" />
                  </div>
                </div>

                {/* Footer Info & Actions */}
                <div className="p-2 flex items-center justify-between bg-slate-950 text-[10px] text-slate-400 border-t border-slate-800/80">
                  <div className="truncate mr-1 max-w-[90px]">
                    <div className="truncate font-medium text-slate-300" title={att.name}>
                      {att.name}
                    </div>
                    <div className="text-[9px] text-slate-500 font-mono">
                      {formatFileSize(att.size)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {url && (
                      <button
                        type="button"
                        onClick={() => handleDownload(url, att.name)}
                        className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
                        title="Download image"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                    )}
                    {!readOnly && allowDelete && (
                      <button
                        type="button"
                        onClick={() => onRemoveAttachment(att.id)}
                        className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition"
                        title="Remove attachment"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox / Zoom Preview Modal */}
      {previewMedia && (
        <div
          onClick={() => setPreviewMedia(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[90vh] bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 text-xs">
              <span className="font-semibold text-slate-200 truncate">{previewMedia.name}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownload(previewMedia.url, previewMedia.name)}
                  className="flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  onClick={() => setPreviewMedia(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Media Body */}
            <div className="p-4 flex items-center justify-center overflow-auto max-h-[calc(90vh-60px)]">
              <img
                src={previewMedia.url}
                alt={previewMedia.name}
                className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
