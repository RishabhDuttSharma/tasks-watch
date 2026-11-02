import React, { useState, useRef } from 'react';
import {
  Sun,
  Download,
  Upload,
  Search,
  DownloadCloud,
  ChevronRight,
  Loader2,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { formatStopwatch, computeTaskTimeSpent } from '../utils/time';
import { exportWorkspaceZip, importWorkspaceZip } from '../utils/workspaceZip';
import appIcon from '../assets/images/inner_arrow_icon_1793550574120.jpg';

interface TitleBarProps {
  onOpenDataModal?: (mode: 'export' | 'import') => void;
}

export const TitleBar: React.FC<TitleBarProps> = () => {
  const {
    containers,
    tasks,
    activeTaskId,
    selectedId,
    getBreadcrumbs,
    setSelectedId,
    now,
    searchQuery,
    setSearchQuery,
    importWorkspaceData,
  } = useWorkspace();

  const { isInstallable, install, isInstalled } = usePWAInstall();
  const [showThemeToast, setShowThemeToast] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showNotification = (text: string, isError = false) => {
    setToastMessage({ text, isError });
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Direct 1-click Export to ZIP (No JSON, no dialogs)
  const handleDirectExportZip = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const zipBlob = await exportWorkspaceZip(containers, tasks, activeTaskId);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `through_workspace_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showNotification('Workspace ZIP exported successfully!');
    } catch (err: unknown) {
      showNotification(
        err instanceof Error ? err.message : 'Failed to export workspace ZIP',
        true
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Direct 1-click Import from ZIP (Native file picker, zero unnecessary dialogs)
  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const res = await importWorkspaceZip(file);
      if (res.success && res.data) {
        importWorkspaceData(res.data);
        showNotification('Workspace & media restored from ZIP!');
      } else {
        showNotification(res.error || 'Failed to extract ZIP archive', true);
      }
    } catch (err: unknown) {
      showNotification(
        err instanceof Error ? err.message : 'Error restoring from ZIP archive',
        true
      );
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleThemeClick = () => {
    setShowThemeToast(true);
    setTimeout(() => {
      setShowThemeToast(false);
    }, 3200);
  };

  const crumbs = selectedId ? getBreadcrumbs(selectedId) : [];
  const activeTask = activeTaskId ? tasks[activeTaskId] : null;
  const activeSeconds = activeTask ? computeTaskTimeSpent(activeTask, now) : 0;

  return (
    <header className="relative h-13 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 select-none shrink-0 text-xs">
      {/* Zone 1: Brand */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2">
          <img
            src={appIcon || '/app_icon.jpg'}
            alt="Through App Icon"
            className="w-7 h-7 rounded-lg object-cover shadow-sm border border-slate-700/60"
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = '/app_icon.jpg';
            }}
          />
          <span className="font-bold text-slate-100 tracking-tight text-sm">Through</span>
        </div>
      </div>

      {/* Zone 2: Breadcrumbs Trail & Active Running Timer Pill */}
      <div className="hidden md:flex items-center gap-3 max-w-xl truncate px-2">
        {/* Breadcrumb nav */}
        <nav className="flex items-center gap-1.5 text-slate-400 truncate">
          {crumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.id}>
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />}
              <button
                onClick={() => setSelectedId(crumb.id)}
                className={`truncate hover:text-slate-200 transition-colors cursor-pointer ${
                  idx === crumbs.length - 1 ? 'text-slate-100 font-medium' : 'text-slate-400'
                }`}
                title={crumb.title}
              >
                {crumb.title}
              </button>
            </React.Fragment>
          ))}
        </nav>

        {/* Global Active Running Stopwatch Indicator */}
        {activeTask && (
          <button
            onClick={() => setSelectedId(activeTask.id)}
            className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-400 hover:bg-blue-500/25 transition shrink-0 cursor-pointer"
            title={`Active: ${activeTask.title} — click to view`}
          >
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span className="font-mono tabular-nums font-semibold tracking-wider text-xs">
              {formatStopwatch(activeSeconds)}
            </span>
            <span className="max-w-[120px] truncate text-[11px] text-blue-300">
              {activeTask.title}
            </span>
          </button>
        )}
      </div>

      {/* Zone 3: Actions, Search & System Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Quick Search Input */}
        <div className="relative hidden lg:block w-44">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter actions..."
            className="w-full bg-slate-950/80 border border-slate-800 rounded-md pl-8 pr-2 py-1 text-xs text-slate-200 placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500 transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 text-[10px] cursor-pointer"
            >
              ×
            </button>
          )}
        </div>

        {/* PWA Install Button (desktop / standalone) */}
        {isInstallable && !isInstalled && (
          <button
            onClick={install}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs shadow-xs transition cursor-pointer"
            title="Install Through as desktop app"
          >
            <DownloadCloud className="w-3.5 h-3.5" />
            <span>Install App</span>
          </button>
        )}

        {/* Hidden Native File Input for Direct ZIP Import */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".zip,application/zip"
          onChange={handleFileSelected}
          className="hidden"
        />

        {/* Direct ZIP Export (Zero Dialogs) */}
        <button
          onClick={handleDirectExportZip}
          disabled={isExporting}
          className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition cursor-pointer disabled:opacity-50"
          title="Direct Export Workspace (.zip)"
        >
          {isExporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Direct ZIP Import (Native File Picker, Zero Dialogs) */}
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isImporting}
          className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition cursor-pointer disabled:opacity-50"
          title="Direct Import Workspace (.zip)"
        >
          {isImporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Theme Toggle */}
        <div className="relative">
          <button
            onClick={handleThemeClick}
            className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition cursor-pointer"
            title="Theme Toggle"
          >
            <Sun className="w-3.5 h-3.5" />
          </button>

          {showThemeToast && (
            <div className="absolute right-0 top-full mt-2 w-64 p-2.5 bg-slate-950 border border-slate-700/80 rounded-xl shadow-xl z-50 text-[11px] text-slate-200 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="flex items-center gap-1.5 font-semibold text-amber-400 mb-0.5">
                <Sun className="w-3.5 h-3.5" />
                <span>Light Mode Coming Soon</span>
              </div>
              <p className="text-slate-400 text-[10px] leading-tight">
                Through is currently optimized for deep dark-mode focus.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Instant Notification Toast for Direct Export / Import */}
      {toastMessage && (
        <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 px-4 py-2 bg-slate-950 border border-slate-700/90 rounded-xl shadow-2xl z-50 text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-150">
          {toastMessage.isError ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className={toastMessage.isError ? 'text-red-300 font-medium' : 'text-slate-200 font-medium'}>
            {toastMessage.text}
          </span>
        </div>
      )}
    </header>
  );
};
