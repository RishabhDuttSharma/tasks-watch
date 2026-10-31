import React from 'react';
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  Plus,
  Trash2,
  Play,
  Pause,
  CheckCircle2,
  Circle,
  FileText,
} from 'lucide-react';
import { ContainerEntity, TaskEntity } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import { computeTaskTimeSpent, formatDuration } from '../utils/time';
import { ROOT_CONTAINER_ID } from '../utils/sampleData';

interface ContainerNodeProps {
  container: ContainerEntity;
  depth: number;
  onOpenNewModal: (type: 'container' | 'task', parentId: string) => void;
}

export const ContainerNode: React.FC<ContainerNodeProps> = ({
  container,
  depth,
  onOpenNewModal,
}) => {
  const {
    containers,
    tasks,
    selectedId,
    setSelectedId,
    collapsedContainerIds,
    toggleContainerCollapse,
    getContainerMetrics,
    setDeleteConfirm,
    searchQuery,
    now,
  } = useWorkspace();

  const isRoot = container.id === ROOT_CONTAINER_ID;
  const isSelected = selectedId === container.id;
  const isCollapsed = collapsedContainerIds.has(container.id);

  const metrics = getContainerMetrics(container.id);

  // Child containers and direct tasks
  const childContainers = Object.values(containers).filter((c) => c.parentId === container.id);
  const directTasks = Object.values(tasks).filter((t) => t.parentId === container.id);

  // Filter tasks if search is active
  const filteredTasks = searchQuery
    ? directTasks.filter(
        (t) =>
          t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : directTasks;

  // Has child elements
  const hasChildren = childContainers.length > 0 || directTasks.length > 0;

  // Status Indicator Visuals
  const indicatorColor = {
    'In Progress': 'text-blue-400 bg-blue-500/10 border-blue-500/30',
    'Completed': 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    'Paused': 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    'Ready': 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30',
    'Draft': 'text-slate-400 bg-slate-500/10 border-slate-500/20',
  }[metrics.indicator];

  return (
    <div className="select-none text-xs">
      {/* Node row */}
      <div
        onClick={() => setSelectedId(container.id)}
        className={`group flex items-center justify-between py-1.5 px-2 rounded-md cursor-pointer transition-colors ${
          isSelected
            ? 'bg-blue-600/20 text-blue-200 border border-blue-500/30'
            : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
        }`}
        style={{ paddingLeft: `${Math.max(8, depth * 14 + 8)}px` }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {/* Chevron expand/collapse */}
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleContainerCollapse(container.id);
              }}
              className="p-0.5 text-slate-500 hover:text-slate-300 transition-colors rounded"
            >
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <span className="w-3.5 h-3.5 inline-block" />
          )}

          {/* Folder Icon */}
          {isCollapsed ? (
            <Folder className="w-4 h-4 text-blue-400 shrink-0" />
          ) : (
            <FolderOpen className="w-4 h-4 text-blue-400 shrink-0" />
          )}

          {/* Title */}
          <span className="truncate font-medium tracking-tight">
            {container.title}
          </span>
        </div>

        {/* Right side badges & inline action buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Indicator dot or pill */}
          {metrics.totalTasks > 0 && (
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-sm border tabular-nums font-mono ${indicatorColor}`}
              title={`${metrics.indicator}: ${metrics.statusBreakdown}`}
            >
              {metrics.indicator === 'In Progress' && (
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-400 mr-1 animate-pulse" />
              )}
              {metrics.completedTasks}/{metrics.totalTasks}
            </span>
          )}

          {/* Inline Hover Action Buttons */}
          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenNewModal('task', container.id);
              }}
              className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-blue-300"
              title="Add task in this folder"
            >
              <Plus className="w-3 h-3" />
            </button>

            {!isRoot && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleteConfirm({ entity: container, type: 'container' });
                }}
                className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                title="Delete folder and children"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Child Nodes */}
      {!isCollapsed && (
        <div className="relative">
          {/* Subtle guide line */}
          <div
            className="absolute left-0 top-0 bottom-0 border-l border-slate-800/80 pointer-events-none"
            style={{ left: `${depth * 14 + 14}px` }}
          />

          {/* Child Containers */}
          {childContainers.map((child) => (
            <ContainerNode
              key={child.id}
              container={child}
              depth={depth + 1}
              onOpenNewModal={onOpenNewModal}
            />
          ))}

          {/* Direct Tasks */}
          {filteredTasks.map((task) => (
            <TaskNode key={task.id} task={task} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
};

interface TaskNodeProps {
  task: TaskEntity;
  depth: number;
}

export const TaskNode: React.FC<TaskNodeProps> = ({ task, depth }) => {
  const {
    selectedId,
    setSelectedId,
    setTaskState,
    setDeleteConfirm,
    now,
  } = useWorkspace();

  const isSelected = selectedId === task.id;
  const timeSpent = computeTaskTimeSpent(task, now);

  const stateIcon = {
    'In Progress': (
      <span className="relative flex items-center justify-center w-3.5 h-3.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
        <Play className="w-3 h-3 text-blue-400 fill-blue-400 relative" />
      </span>
    ),
    'Completed': <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
    'Paused': <Pause className="w-3.5 h-3.5 text-amber-400" />,
    'Ready': <Circle className="w-3.5 h-3.5 text-indigo-400 stroke-2" />,
    'Draft': <FileText className="w-3.5 h-3.5 text-slate-500" />,
  }[task.state];

  return (
    <div
      onClick={() => setSelectedId(task.id)}
      className={`group flex items-center justify-between py-1 px-2 rounded-md cursor-pointer transition-colors ${
        isSelected
          ? 'bg-blue-600/25 text-blue-100 border border-blue-500/40'
          : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
      }`}
      style={{ paddingLeft: `${depth * 14 + 18}px` }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (task.state === 'In Progress') {
              setTaskState(task.id, 'Paused');
            } else if (task.state === 'Completed') {
              setTaskState(task.id, 'Ready');
            } else {
              setTaskState(task.id, 'In Progress');
            }
          }}
          className="shrink-0 hover:scale-110 transition-transform"
          title={`State: ${task.state} (Click to toggle work)`}
        >
          {stateIcon}
        </button>

        <span
          className={`truncate text-xs ${
            task.state === 'Completed' ? 'line-through text-slate-500' : 'text-slate-200'
          }`}
        >
          {task.title}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {/* Time Spent / Allocated tag */}
        <span className="text-[10px] text-slate-400 font-mono tabular-nums">
          {formatDuration(timeSpent, false)}
          {task.allocatedMinutes > 0 && ` / ${task.allocatedMinutes}m`}
        </span>

        {/* Delete action on hover */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setDeleteConfirm({ entity: task, type: 'task' });
          }}
          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/20 text-slate-500 hover:text-red-400 transition"
          title="Delete task"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
