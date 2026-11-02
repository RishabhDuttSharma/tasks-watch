import React, { useState } from 'react';
import {
  FolderPlus,
  Layers,
  Folder,
  ChevronsDown,
  ChevronsUp,
  Filter,
  X,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ContainerNode } from './TreeNode';
import { containerMatchesFilter } from '../utils/filter';
import { TaskState } from '../types';

export const Sidebar: React.FC = () => {
  const {
    containers,
    tasks,
    createContainer,
    workflowFilter,
    selectedWorkflowStates,
    toggleWorkflowState,
    clearWorkflowFilters,
    itemFilter,
    setItemFilter,
    expandAllContainers,
    collapseAllContainers,
    searchQuery,
  } = useWorkspace();

  // Collapsible filter drawer state (zero vertical space when closed)
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Active filter computation (multi-select OR logic)
  const effectiveWorkflow =
    selectedWorkflowStates.length > 0 ? selectedWorkflowStates : workflowFilter;

  // All top-level containers (parentId === null) that match current filter rules
  const topLevelContainers = Object.values(containers).filter(
    (c) =>
      c.parentId === null &&
      containerMatchesFilter(c, containers, tasks, effectiveWorkflow, itemFilter, searchQuery)
  );

  // Soft-deleted counts
  const deletedContainersCount = Object.values(containers).filter((c) => c.isDeleted).length;
  const deletedTasksCount = Object.values(tasks).filter((t) => t.isDeleted).length;
  const totalDeleted = deletedContainersCount + deletedTasksCount;

  // Active tasks counts by workflow state
  const activeTasks = Object.values(tasks).filter((t) => !t.isDeleted);
  const completedTasks = activeTasks.filter((t) => t.state === 'Completed').length;
  const inProgressTasks = activeTasks.filter((t) => t.state === 'In Progress').length;
  const pausedTasks = activeTasks.filter((t) => t.state === 'Paused').length;
  const readyTasks = activeTasks.filter((t) => t.state === 'Ready').length;
  const draftTasks = activeTasks.filter((t) => t.state === 'Draft').length;

  const completionPercentage =
    activeTasks.length > 0 ? Math.round((completedTasks / activeTasks.length) * 100) : 0;

  // Determine if a non-default filter is currently active
  const isFilterActive =
    selectedWorkflowStates.length > 0 ||
    workflowFilter !== 'All' ||
    itemFilter !== 'active';

  const resetFilters = () => {
    clearWorkflowFilters();
  };

  const workflowPills: Array<{
    label: string;
    value: TaskState | 'All';
    count: number;
    color: string;
    activeClass: string;
    icon?: React.ReactNode;
  }> = [
    {
      label: 'All',
      value: 'All',
      count: activeTasks.length,
      color: 'text-slate-400',
      activeClass: 'bg-blue-600 text-white font-semibold shadow-xs',
    },
    {
      label: 'Running',
      value: 'In Progress',
      count: inProgressTasks,
      color: 'text-blue-400',
      activeClass: 'bg-blue-500/25 text-blue-300 border-blue-500/40 font-semibold',
    },
    {
      label: 'Paused',
      value: 'Paused',
      count: pausedTasks,
      color: 'text-amber-400',
      activeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-semibold',
    },
    {
      label: 'Ready',
      value: 'Ready',
      count: readyTasks,
      color: 'text-indigo-400',
      activeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 font-semibold',
    },
    {
      label: 'Done',
      value: 'Completed',
      count: completedTasks,
      color: 'text-emerald-400',
      activeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-semibold',
    },
    {
      label: 'Draft',
      value: 'Draft',
      count: draftTasks,
      color: 'text-slate-400',
      activeClass: 'bg-slate-700 text-slate-200 border-slate-600 font-semibold',
    },
  ];

  // Active filter summary label for the header badge
  const activeFilterLabel = (() => {
    if (itemFilter === 'deleted') {
      return `Trash (${totalDeleted})`;
    }
    if (selectedWorkflowStates.length === 1) {
      const s = selectedWorkflowStates[0];
      return s === 'In Progress' ? 'Running' : s === 'Completed' ? 'Done' : s;
    }
    if (selectedWorkflowStates.length > 1) {
      return `${selectedWorkflowStates.length} States`;
    }
    if (workflowFilter !== 'All') {
      return workflowFilter === 'In Progress' ? 'Running' : workflowFilter === 'Completed' ? 'Done' : workflowFilter;
    }
    return '';
  })();

  return (
    <aside className="w-80 md:w-88 h-full bg-slate-950 border-r border-slate-800/80 flex flex-col shrink-0 overflow-hidden select-none">
      {/* Workspace Header Strip */}
      <div className="p-2.5 md:p-3 border-b border-slate-800/60 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="font-semibold text-slate-200 text-xs tracking-tight uppercase">
            Explorer
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Expand All / Collapse All Controls */}
          <div className="flex items-center bg-slate-900 rounded p-0.5 border border-slate-800 shadow-xs">
            <button
              onClick={expandAllContainers}
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
              title="Expand All Goals"
            >
              <ChevronsDown className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={collapseAllContainers}
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
              title="Collapse All Goals"
            >
              <ChevronsUp className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Togglable Filter Button (Zero vertical space when collapsed) */}
          <button
            onClick={() => setIsFilterOpen((prev) => !prev)}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition ${
              isFilterActive
                ? 'bg-blue-600/20 text-blue-300 border-blue-500/40 shadow-xs'
                : isFilterOpen
                ? 'bg-slate-800 text-slate-200 border-slate-700'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border-slate-800'
            }`}
            title={isFilterOpen ? 'Hide filter drawer' : 'Filter by workflow or trash'}
          >
            <Filter
              className={`w-3.5 h-3.5 ${
                isFilterActive ? 'text-blue-400 fill-blue-400/20' : ''
              }`}
            />
            {isFilterActive ? (
              <span className="flex items-center gap-1 max-w-[90px] truncate">
                <span className="truncate">{activeFilterLabel}</span>
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    resetFilters();
                  }}
                  className="hover:text-white p-0.5 rounded-full hover:bg-blue-500/30 transition shrink-0"
                  title="Clear all filters"
                >
                  <X className="w-2.5 h-2.5" />
                </span>
              </span>
            ) : (
              <span>Filter</span>
            )}
          </button>

          {/* Instant Add Top-Level Goal */}
          <button
            onClick={() => createContainer(null, '')}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium shadow-xs transition shrink-0"
            title="Create new top-level goal"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Goal</span>
          </button>
        </div>
      </div>

      {/* Togglable Filter Drawer (Multi-select enabled, no redundant labels/icons) */}
      {isFilterOpen && (
        <div className="px-3 pt-2 pb-1 border-b border-slate-800/70 bg-slate-900/60 shrink-0 transition-all">
          {/* Filter Pills with Multi-Select OR Matching - space between items and scrollbar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3 pt-0.5">
            {workflowPills.map((pill) => {
              // 'All' is selected when no individual states are chosen and not in trash
              const isSelected =
                pill.value === 'All'
                  ? selectedWorkflowStates.length === 0 &&
                    workflowFilter === 'All' &&
                    itemFilter === 'active'
                  : selectedWorkflowStates.includes(pill.value as TaskState) ||
                    (selectedWorkflowStates.length === 0 && workflowFilter === pill.value);

              return (
                <button
                  key={pill.value}
                  onClick={() => {
                    if (pill.value === 'All') {
                      clearWorkflowFilters();
                    } else {
                      // Toggle this state in multi-select (OR matching)
                      setItemFilter('active');
                      toggleWorkflowState(pill.value as TaskState);
                    }
                  }}
                  className={`flex items-center px-2.5 py-1 rounded-md text-[10.5px] whitespace-nowrap border transition cursor-pointer ${
                    isSelected
                      ? pill.activeClass
                      : 'bg-slate-900/90 text-slate-400 hover:text-slate-200 border-slate-800/90 hover:bg-slate-850'
                  }`}
                  title={
                    pill.value === 'All'
                      ? 'Show all active workflow states'
                      : `Toggle ${pill.label} state (multi-select OR)`
                  }
                >
                  {pill.icon}
                  <span>{pill.label}</span>
                  <span
                    className={`ml-1 text-[9px] font-mono tabular-nums ${
                      isSelected ? 'opacity-90' : 'text-slate-500'
                    }`}
                  >
                    ({pill.count})
                  </span>
                </button>
              );
            })}

            {/* Soft-Deleted (Trash) Pill */}
            <button
              onClick={() => {
                if (itemFilter === 'deleted') {
                  setItemFilter('active');
                } else {
                  setItemFilter('deleted');
                }
              }}
              className={`flex items-center px-2.5 py-1 rounded-md text-[10.5px] whitespace-nowrap border transition cursor-pointer ${
                itemFilter === 'deleted'
                  ? 'bg-red-500/20 text-red-300 border-red-500/40 font-semibold'
                  : 'bg-slate-900/90 text-slate-400 hover:text-slate-200 border-slate-800/90 hover:bg-slate-850'
              }`}
              title={
                itemFilter === 'deleted'
                  ? 'Viewing Soft-Deleted items (Click to exit Trash)'
                  : 'Filter to Soft-Deleted items'
              }
            >
              <Trash2 className="w-2.5 h-2.5 mr-1 text-red-400" />
              <span>Trash</span>
              <span
                className={`ml-1 text-[9px] font-mono tabular-nums ${
                  itemFilter === 'deleted' ? 'text-red-300' : 'text-slate-500'
                }`}
              >
                ({totalDeleted})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Explorer Tree View Area - Spaced comfortably below the filter scroll bar */}
      <div className="flex-1 overflow-y-auto px-2 pt-3 pb-2 space-y-0.5">
        {topLevelContainers.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs space-y-3">
            <Folder className="w-8 h-8 text-slate-700 mx-auto" />
            {isFilterActive ? (
              <>
                <p className="text-slate-300 font-medium">No items match current filters</p>
                <p className="text-[11px] text-slate-500">
                  {itemFilter === 'deleted'
                    ? 'Trash is empty or no deleted items match.'
                    : `No items found matching the selected states.`}
                </p>
                <button
                  onClick={resetFilters}
                  className="px-3 py-1.5 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/30 text-xs transition cursor-pointer"
                >
                  Show All Items
                </button>
              </>
            ) : (
              <>
                <p className="text-slate-400 font-medium">No top-level goals yet</p>
                <p className="text-[11px] text-slate-500">
                  Click "+ Goal" above to create your first top-level goal.
                </p>
                <button
                  onClick={() => createContainer(null, '')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/30 text-xs transition cursor-pointer"
                >
                  + Create Goal
                </button>
              </>
            )}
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
          <span>{Object.values(containers).filter((c) => !c.isDeleted).length} Goals</span>
          <span>·</span>
          <span>{inProgressTasks} Active</span>
          <span>·</span>
          <span>{pausedTasks} Paused</span>
        </div>
      </div>
    </aside>
  );
};
