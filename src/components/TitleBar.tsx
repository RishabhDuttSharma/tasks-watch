import React from 'react';
import {
  Folder,
  CheckCircle2,
  Play,
  Pause,
  Sun,
  Moon,
  Download,
  Upload,
  RotateCcw,
  Search,
  DownloadCloud,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { formatStopwatch, computeTaskTimeSpent } from '../utils/time';

interface TitleBarProps {
  onOpenDataModal: (mode: 'export' | 'import') => void;
  onOpenNewModal: (type: 'container' | 'task', parentId: string) => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({ onOpenDataModal, onOpenNewModal }) => {
  const {
    selectedId,
    getBreadcrumbs,
    setSelectedId,
    activeTaskId,
    tasks,
    now,
    theme,
    toggleTheme,
    resetWorkspace,
    searchQuery,
    setSearchQuery,
  } = useWorkspace();

  const { isInstallable, install, isInstalled } = usePWAInstall();

  const crumbs = getBreadcrumbs(selectedId);
  const activeTask = activeTaskId ? tasks[activeTaskId] : null;
  const activeSeconds = activeTask ? computeTaskTimeSpent(activeTask, now) : 0;

  return (
    <header className="h-13 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 select-none shrink-0 text-xs">
      {/* Zone 1: Window Controls + Brand */}
      <div className="flex items-center gap-4">
        {/* macOS Traffic Lights */}
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#FF5F56] border border-[#E0443E]/50 shadow-xs" />
          <div className="w-3 h-3 rounded-full bg-[#FFBD2E] border border-[#DEA123]/50 shadow-xs" />
          <div className="w-3 h-3 rounded-full bg-[#27C93F] border border-[#1AAB29]/50 shadow-xs" />
        </div>

        {/* Brand Lockup */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
          <Clock className="w-4 h-4 text-blue-500" />
          <span className="font-semibold text-slate-100 tracking-tight text-sm">ChronoFlow</span>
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
                className={`truncate hover:text-slate-200 transition-colors ${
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
            className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-400 hover:bg-blue-500/25 transition shrink-0"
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
            placeholder="Filter tasks..."
            className="w-full bg-slate-950/80 border border-slate-800 rounded-md pl-8 pr-2 py-1 text-xs text-slate-200 placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500 transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 text-[10px]"
            >
              ×
            </button>
          )}
        </div>

        {/* PWA Install Button (desktop / standalone) */}
        {isInstallable && !isInstalled && (
          <button
            onClick={install}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs shadow-xs transition"
            title="Install ChronoFlow as desktop app"
          >
            <DownloadCloud className="w-3.5 h-3.5" />
            <span>Install App</span>
          </button>
        )}

        {/* Backup / Export / Import */}
        <button
          onClick={() => onOpenDataModal('export')}
          className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
          title="Backup Workspace (JSON)"
        >
          <Download className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onOpenDataModal('import')}
          className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
          title="Restore / Import JSON"
        >
          <Upload className="w-3.5 h-3.5" />
        </button>

        {/* Reset Sample Data */}
        <button
          onClick={() => {
            if (window.confirm('Reset workspace to fresh sample data? All changes will be replaced.')) {
              resetWorkspace();
            }
          }}
          className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
          title="Reload Sample Data"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
};
