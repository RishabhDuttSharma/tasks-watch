import React from 'react';
import {
  FolderPlus,
  PlusCircle,
  Layers,
  Sparkles,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ContainerNode } from './TreeNode';
import { ROOT_CONTAINER_ID } from '../utils/sampleData';

interface SidebarProps {
  onOpenNewModal: (type: 'container' | 'task', parentId: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenNewModal }) => {
  const {
    containers,
    tasks,
    selectedId,
    setSelectedId,
    getContainerMetrics,
  } = useWorkspace();

  const rootContainer = containers[ROOT_CONTAINER_ID];
  const rootMetrics = rootContainer ? getContainerMetrics(ROOT_CONTAINER_ID) : null;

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

        <div className="flex items-center gap-1">
          <button
            onClick={() => onOpenNewModal('container', selectedId in containers ? selectedId : ROOT_CONTAINER_ID)}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-slate-100 text-[11px] font-medium border border-slate-800 transition"
            title="Create folder inside current container"
          >
            <FolderPlus className="w-3.5 h-3.5 text-blue-400" />
            <span>Folder</span>
          </button>

          <button
            onClick={() => onOpenNewModal('task', selectedId in containers ? selectedId : ROOT_CONTAINER_ID)}
            className="flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium shadow-xs transition"
            title="Create task inside current container"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Task</span>
          </button>
        </div>
      </div>

      {/* Explorer Tree View Area */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {rootContainer ? (
          <ContainerNode
            container={rootContainer}
            depth={0}
            onOpenNewModal={onOpenNewModal}
          />
        ) : (
          <div className="p-4 text-center text-slate-500 text-xs">
            No workspace data found.
          </div>
        )}
      </div>

      {/* Bottom Summary Bar */}
      {rootMetrics && (
        <div className="p-3 border-t border-slate-800/80 bg-slate-900/60 shrink-0 text-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 text-[11px]">
            <span>Total Completion</span>
            <span className="font-mono tabular-nums font-semibold text-slate-200">
              {rootMetrics.completionPercentage}% ({rootMetrics.completedTasks}/{rootMetrics.totalTasks})
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-blue-500 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${rootMetrics.completionPercentage}%` }}
            />
          </div>

          <div className="flex items-center justify-between mt-2 text-[10px] text-slate-400">
            <span>{Object.keys(containers).length} Folders</span>
            <span>·</span>
            <span>{rootMetrics.inProgressTasks} Active</span>
            <span>·</span>
            <span>{rootMetrics.pausedTasks} Paused</span>
          </div>
        </div>
      )}
    </aside>
  );
};
