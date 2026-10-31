import React, { useState } from 'react';
import {
  Folder,
  Plus,
  Play,
  Pause,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  ChevronRight,
  Trash2,
  Edit2,
  Check,
  X,
  Hourglass,
  ArrowRight,
  Circle,
  FileText,
} from 'lucide-react';
import { ContainerEntity, TaskEntity, TaskState } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatDuration,
  formatMinutes,
  computeTaskTimeSpent,
  computeTaskDelay,
} from '../utils/time';
import { ROOT_CONTAINER_ID } from '../utils/sampleData';

interface ContainerDetailProps {
  container: ContainerEntity;
  onOpenNewModal: (type: 'container' | 'task', parentId: string) => void;
}

export const ContainerDetail: React.FC<ContainerDetailProps> = ({
  container,
  onOpenNewModal,
}) => {
  const {
    containers,
    tasks,
    setSelectedId,
    updateContainer,
    setDeleteConfirm,
    setPauseContainerConfirm,
    getContainerMetrics,
    getDescendantContainers,
    setTaskState,
    now,
  } = useWorkspace();

  const isRoot = container.id === ROOT_CONTAINER_ID;
  const metrics = getContainerMetrics(container.id);

  // Direct child containers and tasks
  const childContainers = Object.values(containers).filter((c) => c.parentId === container.id);
  const directTasks = Object.values(tasks).filter((t) => t.parentId === container.id);
  const descendantContainers = getDescendantContainers(container.id);

  // Inline editing of container title & description
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState(container.title);
  const [editedDesc, setEditedDesc] = useState(container.description);

  const handleSaveTitle = () => {
    updateContainer(container.id, {
      title: editedTitle.trim() || container.title,
      description: editedDesc.trim(),
    });
    setIsEditingTitle(false);
  };

  // Status Indicator Visual styling
  const indicatorConfig = {
    'In Progress': {
      label: 'In Progress',
      badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      dot: 'bg-blue-400 animate-pulse',
    },
    'Completed': {
      label: 'Completed',
      badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      dot: 'bg-emerald-400',
    },
    'Paused': {
      label: 'Paused',
      badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      dot: 'bg-amber-400',
    },
    'Ready': {
      label: 'Ready',
      badge: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
      dot: 'bg-indigo-400',
    },
    'Draft': {
      label: 'Draft',
      badge: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
      dot: 'bg-slate-500',
    },
  }[metrics.indicator];

  // Delay status
  const isDelayed = metrics.totalDelaySeconds > 0;

  return (
    <div className="flex-1 h-full overflow-y-auto p-6 md:p-8 space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                <Folder className="w-5 h-5" />
              </span>

              {isEditingTitle ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="text"
                    value={editedTitle}
                    onChange={(e) => setEditedTitle(e.target.value)}
                    className="bg-slate-950 border border-blue-500/50 rounded-lg px-3 py-1.5 text-lg font-bold text-slate-100 focus:outline-hidden w-full max-w-md"
                    autoFocus
                  />
                  <button
                    onClick={handleSaveTitle}
                    className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition"
                    title="Save"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setEditedTitle(container.title);
                      setEditedDesc(container.description);
                      setIsEditingTitle(false);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition"
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-100">
                    {container.title}
                  </h1>
                  {!isRoot && (
                    <button
                      onClick={() => setIsEditingTitle(true)}
                      className="p-1 rounded text-slate-500 hover:text-slate-300 transition"
                      title="Edit folder name"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Description */}
            {isEditingTitle ? (
              <textarea
                value={editedDesc}
                onChange={(e) => setEditedDesc(e.target.value)}
                placeholder="Folder description or milestone objectives..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-300 focus:outline-hidden focus:border-blue-500/50"
                rows={2}
              />
            ) : (
              <p className="text-xs text-slate-400 max-w-2xl">
                {container.description || 'No description added. Click edit to add notes.'}
              </p>
            )}

            {/* Status indicator & typographic breakdown string */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${indicatorConfig.badge}`}
              >
                <span className={`w-2 h-2 rounded-full ${indicatorConfig.dot}`} />
                {indicatorConfig.label}
              </span>

              <span className="text-slate-400">·</span>

              <span className="text-slate-400 text-xs">
                {metrics.statusBreakdown}
              </span>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => onOpenNewModal('container', container.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700/60 transition shadow-xs"
            >
              <Plus className="w-3.5 h-3.5 text-blue-400" />
              <span>New Sub-Folder</span>
            </button>

            <button
              onClick={() => onOpenNewModal('task', container.id)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Task</span>
            </button>

            {/* Pause All Running Tasks Button */}
            {metrics.inProgressTasks > 0 && (
              <button
                onClick={() => setPauseContainerConfirm(container)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-medium transition"
                title="Pause all running tasks in this folder"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause All ({metrics.inProgressTasks})</span>
              </button>
            )}

            {!isRoot && (
              <button
                onClick={() => setDeleteConfirm({ entity: container, type: 'container' })}
                className="p-2 rounded-lg bg-slate-800/80 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-800 transition"
                title="Delete Folder"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Key Rollup Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Tasks & Completion */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-medium">Total Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-100">
              {metrics.completedTasks}
            </span>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              / {metrics.totalTasks} complete ({metrics.completionPercentage}%)
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-blue-500 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${metrics.completionPercentage}%` }}
            />
          </div>
        </div>

        {/* Total Allocated Time */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-medium">Allocated Time</span>
            <Hourglass className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-100">
            {formatMinutes(metrics.totalAllocatedMinutes)}
          </div>
          <div className="text-xs text-slate-400">
            Sum of all estimated task durations
          </div>
        </div>

        {/* Total Time Spent (Live ticking) */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-medium">Time Spent</span>
            <Clock className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-400 flex items-center gap-2">
            {formatDuration(metrics.totalTimeSpentSeconds)}
            {metrics.inProgressTasks > 0 && (
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
            )}
          </div>
          <div className="text-xs text-slate-400">
            Actual recorded time in progress
          </div>
        </div>

        {/* Total Delay Indicator */}
        <div
          className={`border rounded-xl p-4 space-y-2 ${
            isDelayed
              ? 'bg-red-500/10 border-red-500/30 text-red-200'
              : 'bg-slate-900/60 border-slate-800/80 text-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Total Delay</span>
            <AlertTriangle
              className={`w-4 h-4 ${isDelayed ? 'text-red-400' : 'text-slate-500'}`}
            />
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums ${
              isDelayed ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {isDelayed ? `+${formatDuration(metrics.totalDelaySeconds)}` : '0s'}
          </div>
          <div className="text-xs opacity-80">
            {isDelayed ? 'Spent time exceeds allocation' : 'On or ahead of schedule'}
          </div>
        </div>
      </div>

      {/* 3. Sub-Folders Showcase (if any) */}
      {childContainers.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-400" />
              <span>Sub-Folders ({childContainers.length})</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {childContainers.map((child) => {
              const childMetrics = getContainerMetrics(child.id);
              return (
                <div
                  key={child.id}
                  onClick={() => setSelectedId(child.id)}
                  className="group bg-slate-900/60 hover:bg-slate-800/60 border border-slate-800 rounded-xl p-4 cursor-pointer transition-all hover:border-slate-700 shadow-xs"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Folder className="w-4 h-4 text-blue-400 shrink-0" />
                      <span className="font-semibold text-slate-200 text-sm truncate">
                        {child.title}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 transition-colors shrink-0" />
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-1 mb-3">
                    {child.description || 'No description provided'}
                  </p>

                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400 pt-2 border-t border-slate-800/80">
                    <span>
                      {childMetrics.completedTasks}/{childMetrics.totalTasks} done
                    </span>
                    <span className="text-blue-400">
                      {formatDuration(childMetrics.totalTimeSpentSeconds, false)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Tasks Table / List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-400" />
            <span>Tasks ({directTasks.length})</span>
          </h2>

          <button
            onClick={() => onOpenNewModal('task', container.id)}
            className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </div>

        {directTasks.length === 0 ? (
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-8 text-center space-y-3">
            <Clock className="w-8 h-8 text-slate-600 mx-auto" />
            <div className="text-sm font-medium text-slate-300">No tasks in this folder yet</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Create a task to begin tracking work intervals, estimated times, and live chronological notes.
            </p>
            <button
              onClick={() => onOpenNewModal('task', container.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Task</span>
            </button>
          </div>
        ) : (
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/80">
            {directTasks.map((task) => {
              const delayInfo = computeTaskDelay(task, now);

              const stateBadgeClass = {
                'In Progress': 'bg-blue-500/15 text-blue-400 border-blue-500/30',
                'Completed': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
                'Paused': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
                'Ready': 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
                'Draft': 'bg-slate-500/15 text-slate-400 border-slate-500/30',
              }[task.state];

              return (
                <div
                  key={task.id}
                  onClick={() => setSelectedId(task.id)}
                  className="p-3.5 hover:bg-slate-800/40 cursor-pointer transition flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                >
                  {/* Left: Status Icon & Title */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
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
                      className="p-1 rounded-md hover:bg-slate-800 transition shrink-0"
                      title="Quick-toggle state"
                    >
                      {task.state === 'In Progress' ? (
                        <Pause className="w-4 h-4 text-blue-400" />
                      ) : task.state === 'Completed' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : task.state === 'Paused' ? (
                        <Play className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Circle className="w-4 h-4 text-indigo-400" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold text-slate-200 truncate ${
                            task.state === 'Completed' ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {task.title}
                        </span>

                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${stateBadgeClass}`}
                        >
                          {task.state}
                        </span>
                      </div>

                      {task.description && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Timer stats & delay flag */}
                  <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums text-xs">
                    {/* Time Spent */}
                    <div className="text-right">
                      <div className="text-slate-200 font-semibold">
                        {formatDuration(delayInfo.timeSpentSeconds)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        est. {task.allocatedMinutes}m
                      </div>
                    </div>

                    {/* Delay indicator tag */}
                    {delayInfo.isDelayed ? (
                      <span className="px-2 py-0.5 rounded bg-red-500/15 border border-red-500/30 text-red-400 text-[10px] font-semibold">
                        +{formatDuration(delayInfo.delaySeconds)} delayed
                      </span>
                    ) : task.state === 'Completed' ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px]">
                        On Time
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px]">
                        {formatDuration(delayInfo.remainingSeconds)} left
                      </span>
                    )}

                    {/* Actions */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirm({ entity: task, type: 'task' });
                      }}
                      className="p-1.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
