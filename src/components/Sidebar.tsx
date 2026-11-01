import React from 'react';
import {
  FolderPlus,
  Layers,
  Trash2,
  Eye,
  EyeOff,
  Folder,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ContainerNode } from './TreeNode';

export const Sidebar: React.FC = () => {
  const {
    containers,
    tasks,
    createContainer,
    showDeleted,
    toggleShowDeleted,
  } = useWorkspace();

  // All top-level containers (parentId === null)
  const topLevelContainers = Object.values(containers).filter(
    (c) => c.parentId === null && (showDeleted || !c.isDeleted)
  );

  // Count soft-deleted items
  const deletedContainersCount = Object.values(containers).filter((c) => c.isDeleted).length;
  const deletedTasksCount = Object.values(tasks).filter((t) => t.isDeleted).length;
  const totalDeleted = deletedContainersCount + deletedTasksCount;

  // Total active tasks
  const activeTasks = Object.values(tasks).filter((t) => !t.isDeleted);
  const completedTasks = activeTasks.filter((t) => t.state === 'Completed').length;
  const inProgressTasks = activeTasks.filter((t) => t.state === 'In Progress').length;
  const pausedTasks = activeTasks.filter((t) => t.state === 'Paused').length;
  const completionPercentage =
    activeTasks.length > 0 ? Math.round((completedTasks / activeTasks.length) * 100) : 0;

  return (
    <aside className="w-80 md:w-88 h-full bg-slate-950 border-r border-slate-800/80 flex flex-col shrink-0 overflow-hidden select-none">
      {/* Workspace Header Strip */}
      <div className="p-3 border-b border-slate-800/60 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-400" />
          <span className="font-semibold text-slate-200 text-xs tracking-tight uppercase">
            Explorer
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Show / Hide Deleted Items Toggle */}
          <button
            onClick={toggleShowDeleted}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition ${
              showDeleted
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border-slate-800'
            }`}
            title={showDeleted ? 'Hide soft-deleted items' : 'Show soft-deleted items'}
          >
            {showDeleted ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Trash {totalDeleted > 0 && `(${totalDeleted})`}</span>
          </button>

          {/* Instant Add Top-Level Folder (Zero Dialogs!) */}
          <button
            onClick={() => createContainer(null, 'New Folder')}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium shadow-xs transition"
            title="Create new top-level folder"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Folder</span>
          </button>
        </div>
      </div>

      {/* Explorer Tree View Area */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {topLevelContainers.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs space-y-3">
            <Folder className="w-8 h-8 text-slate-700 mx-auto" />
            <p className="text-slate-400 font-medium">No top-level folders yet</p>
            <p className="text-[11px] text-slate-500">
              Click "+ Folder" above to create your first top-level folder.
            </p>
            <button
              onClick={() => createContainer(null, 'My First Project')}
              className="px-3 py-1.5 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/30 text-xs transition"
            >
              + Create Project Folder
            </button>
          </div>
        ) : (
          topLevelContainers.map((container) => (
            <ContainerNode key={container.id} container={container} depth={0} />
          ))
        )}
      </div>

      {/* Bottom Summary Bar */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-900/60 shrink-0 text-xs">
        <div className="flex items-center justify-between text-slate-400 mb-1.5 text-[11px]">
          <span>Total Completion</span>
          <span className="font-mono tabular-nums font-semibold text-slate-200">
            {completionPercentage}% ({completedTasks}/{activeTasks.length})
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-linear-to-r from-blue-500 to-emerald-400 rounded-full transition-all duration-500"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>

        <div className="flex items-center justify-between mt-2 text-[10px] text-slate-400">
          <span>{Object.values(containers).filter((c) => !c.isDeleted).length} Folders</span>
          <span>·</span>
          <span>{inProgressTasks} Active</span>
          <span>·</span>
          <span>{pausedTasks} Paused</span>
        </div>
      </div>
    </aside>
  );
};
