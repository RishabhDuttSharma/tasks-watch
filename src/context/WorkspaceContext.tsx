import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ContainerEntity,
  ContainerMetrics,
  NoteItem,
  TaskEntity,
  TaskState,
  WorkflowFilter,
  ItemFilter,
  MediaAttachment,
  WorkspaceExportData,
} from '../types';
import { computeTaskDelay, computeTaskTimeSpent, formatContainerDuration } from '../utils/time';
import { createInitialSampleData } from '../utils/sampleData';
import { deleteMediaBlob } from '../utils/mediaStorage';

const LOCAL_STORAGE_KEY = 'chronoflow_workspace_v2';
const THEME_STORAGE_KEY = 'chronoflow_theme_v1';
const SHOW_DELETED_STORAGE_KEY = 'chronoflow_show_deleted_v1';

interface ConflictModalData {
  currentTask: TaskEntity;
  targetTask: TaskEntity;
}

interface WorkspaceContextType {
  containers: Record<string, ContainerEntity>;
  tasks: Record<string, TaskEntity>;
  activeTaskId: string | null;
  selectedId: string | null;
  now: number;
  searchQuery: string;
  theme: 'dark' | 'light';
  showDeleted: boolean;
  collapsedContainerIds: Set<string>;
  workflowFilter: WorkflowFilter;
  selectedWorkflowStates: TaskState[];
  itemFilter: ItemFilter;

  // Selection & UI controls
  setSelectedId: (id: string | null) => void;
  setSearchQuery: (query: string) => void;
  setWorkflowFilter: (filter: WorkflowFilter) => void;
  setSelectedWorkflowStates: React.Dispatch<React.SetStateAction<TaskState[]>>;
  toggleWorkflowState: (state: TaskState) => void;
  clearWorkflowFilters: () => void;
  setItemFilter: (filter: ItemFilter) => void;
  toggleTheme: () => void;
  toggleShowDeleted: () => void;
  toggleContainerCollapse: (id: string) => void;
  expandAllContainers: () => void;
  collapseAllContainers: () => void;

  // Instant Inline Container & Task CRUD
  createContainer: (
    parentId: string | null,
    title?: string,
    description?: string,
    isDraft?: boolean
  ) => string;
  updateContainer: (id: string, updates: Partial<ContainerEntity>) => void;
  cloneContainer: (id: string) => string | null;
  softDeleteContainer: (id: string) => void;
  restoreContainer: (id: string) => void;
  permanentDeleteContainer: (id: string) => void;

  createTask: (
    parentId: string,
    title?: string,
    allocatedMinutes?: number,
    description?: string,
    scheduledStart?: string,
    scheduledEnd?: string
  ) => string;
  updateTask: (id: string, updates: Partial<TaskEntity>) => void;
  cloneTask: (id: string) => string | null;
  softDeleteTask: (id: string) => void;
  restoreTask: (id: string) => void;
  permanentDeleteTask: (id: string) => void;

  // State Workflow & Timers
  setTaskState: (taskId: string, targetState: TaskState) => void;
  forceStartTaskAndPauseOther: (targetTaskId: string) => void;

  // Container Cascade Actions
  pauseContainerTasks: (containerId: string) => void;

  // Chronological Notes
  addNote: (taskId: string, content: string, attachments?: MediaAttachment[]) => void;
  updateNote: (taskId: string, noteId: string, content: string, attachments?: MediaAttachment[]) => void;
  deleteNote: (taskId: string, noteId: string) => void;
  restoreNote: (taskId: string, noteId: string) => void;
  permanentDeleteNote: (taskId: string, noteId: string) => void;

  // Media Attachments
  addAttachmentToTask: (taskId: string, attachment: MediaAttachment) => void;
  removeAttachmentFromTask: (taskId: string, attachmentId: string) => void;
  addAttachmentToContainer: (containerId: string, attachment: MediaAttachment) => void;
  removeAttachmentFromContainer: (containerId: string, attachmentId: string) => void;
  addAttachmentToNote: (taskId: string, noteId: string, attachment: MediaAttachment) => void;
  removeAttachmentFromNote: (taskId: string, noteId: string, attachmentId: string) => void;

  // Computations
  getDescendantTasks: (containerId: string, includeDeleted?: boolean) => TaskEntity[];
  getDescendantContainers: (containerId: string, includeDeleted?: boolean) => ContainerEntity[];
  getContainerMetrics: (containerId: string) => ContainerMetrics;
  getBreadcrumbs: (entityId: string) => Array<{ id: string; title: string; isContainer: boolean }>;

  // Modals state & handlers
  conflictModalData: ConflictModalData | null;
  setConflictModalData: (data: ConflictModalData | null) => void;

  pauseContainerConfirm: ContainerEntity | null;
  setPauseContainerConfirm: (container: ContainerEntity | null) => void;

  // Export / Import / Reset
  exportWorkspace: () => string;
  importWorkspace: (jsonString: string) => { success: boolean; error?: string };
  importWorkspaceData: (data: WorkspaceExportData) => void;
  resetWorkspace: () => void;
}

function sanitizeMediaAttachments(attachments?: MediaAttachment[]): MediaAttachment[] | undefined {
  if (!attachments) return undefined;
  return attachments.map((att) => {
    if (att.url && att.url.startsWith('blob:')) {
      const { url: _omitted, ...clean } = att;
      return clean;
    }
    return att;
  });
}

function sanitizeWorkspaceTasks(tasksRecord: Record<string, TaskEntity>): Record<string, TaskEntity> {
  const result: Record<string, TaskEntity> = {};
  for (const [id, task] of Object.entries(tasksRecord)) {
    result[id] = {
      ...task,
      attachments: sanitizeMediaAttachments(task.attachments),
      notes: (task.notes || []).map((note) => ({
        ...note,
        attachments: sanitizeMediaAttachments(note.attachments),
      })),
    };
  }
  return result;
}

function sanitizeWorkspaceContainers(containersRecord: Record<string, ContainerEntity>): Record<string, ContainerEntity> {
  const result: Record<string, ContainerEntity> = {};
  for (const [id, container] of Object.entries(containersRecord)) {
    result[id] = {
      ...container,
      attachments: sanitizeMediaAttachments(container.attachments),
    };
  }
  return result;
}

const WorkspaceContext = createContext<WorkspaceContextType | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize state from localStorage or sample data
  const [containers, setContainers] = useState<Record<string, ContainerEntity>>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed: WorkspaceExportData = JSON.parse(saved);
        if (parsed.containers && Object.keys(parsed.containers).length > 0) {
          return sanitizeWorkspaceContainers(parsed.containers);
        }
      }
    } catch {}
    return createInitialSampleData().containers;
  });

  const [tasks, setTasks] = useState<Record<string, TaskEntity>>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed: WorkspaceExportData = JSON.parse(saved);
        if (parsed.tasks) {
          return sanitizeWorkspaceTasks(parsed.tasks);
        }
      }
    } catch {}
    return createInitialSampleData().tasks;
  });

  const [activeTaskId, setActiveTaskId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed: WorkspaceExportData = JSON.parse(saved);
        return parsed.activeTaskId || null;
      }
    } catch {}
    return createInitialSampleData().activeTaskId;
  });

  // Selected container or task
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const initialContainers = Object.values(containers).filter((c) => !c.isDeleted);
    return initialContainers.length > 0 ? initialContainers[0].id : null;
  });

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [collapsedContainerIds, setCollapsedContainerIds] = useState<Set<string>>(new Set());

  // Show deleted items toggle
  const [showDeleted, setShowDeleted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SHOW_DELETED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Filter states: workflow status & soft deletion
  const [workflowFilter, setWorkflowFilter] = useState<WorkflowFilter>('All');
  const [selectedWorkflowStates, setSelectedWorkflowStates] = useState<TaskState[]>([]);
  const [itemFilter, setItemFilterState] = useState<ItemFilter>('all');

  const toggleWorkflowState = useCallback((state: TaskState) => {
    setSelectedWorkflowStates((prev) => {
      const next = prev.includes(state) ? prev.filter((s) => s !== state) : [...prev, state];
      if (next.length === 1) {
        setWorkflowFilter(next[0]);
      } else {
        setWorkflowFilter('All');
      }
      return next;
    });
  }, []);

  const clearWorkflowFilters = useCallback(() => {
    setSelectedWorkflowStates([]);
    setWorkflowFilter('All');
    setItemFilterState('all');
    setShowDeleted(true);
  }, []);

  // Theme support
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        return savedTheme;
      }
    } catch {}
    return 'dark';
  });

  // Modal states
  const [conflictModalData, setConflictModalData] = useState<ConflictModalData | null>(null);
  const [pauseContainerConfirm, setPauseContainerConfirm] = useState<ContainerEntity | null>(null);

  // Live second-by-second ticker
  const [now, setNow] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync theme with HTML document
  useEffect(() => {
    try {
      const root = document.documentElement;
      if (theme === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  // Persist showDeleted
  useEffect(() => {
    try {
      localStorage.setItem(SHOW_DELETED_STORAGE_KEY, String(showDeleted));
    } catch {}
  }, [showDeleted]);

  // Persist workspace to localStorage
  useEffect(() => {
    try {
      const payload: WorkspaceExportData = {
        version: 2,
        exportedAt: new Date().toISOString(),
        containers: sanitizeWorkspaceContainers(containers),
        tasks: sanitizeWorkspaceTasks(tasks),
        activeTaskId,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }, [containers, tasks, activeTaskId]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleShowDeleted = useCallback(() => {
    setShowDeleted((prev) => {
      const next = !prev;
      setItemFilterState(next ? 'all' : 'active');
      return next;
    });
  }, []);

  const setItemFilter = useCallback((filter: ItemFilter) => {
    setItemFilterState(filter);
    if (filter === 'deleted' || filter === 'all') {
      setShowDeleted(true);
    } else {
      setShowDeleted(false);
    }
  }, []);

  const toggleContainerCollapse = useCallback((id: string) => {
    setCollapsedContainerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const expandAllContainers = useCallback(() => {
    setCollapsedContainerIds(new Set());
  }, []);

  const collapseAllContainers = useCallback(() => {
    setCollapsedContainerIds(new Set(Object.keys(containers)));
  }, [containers]);

  // Traversal helpers
  const getDescendantContainers = useCallback(
    (containerId: string, includeDeleted = false): ContainerEntity[] => {
      const results: ContainerEntity[] = [];
      const queue = [containerId];

      while (queue.length > 0) {
        const currentId = queue.shift()!;
        for (const c of Object.values(containers)) {
          if (c.parentId === currentId) {
            if (includeDeleted || !c.isDeleted) {
              results.push(c);
              queue.push(c.id);
            }
          }
        }
      }
      return results;
    },
    [containers]
  );

  const getDescendantTasks = useCallback(
    (containerId: string, includeDeleted = false): TaskEntity[] => {
      const containerIds = new Set([
        containerId,
        ...getDescendantContainers(containerId, includeDeleted).map((c) => c.id),
      ]);
      return Object.values(tasks).filter(
        (t) => containerIds.has(t.parentId) && (includeDeleted || !t.isDeleted)
      );
    },
    [tasks, getDescendantContainers]
  );

  // Compute metrics for any container (excluding soft-deleted tasks)
  const getContainerMetrics = useCallback(
    (containerId: string): ContainerMetrics => {
      // Exclude soft-deleted tasks from active metrics
      const descTasks = getDescendantTasks(containerId, false);
      const childContainers = Object.values(containers).filter(
        (c) => c.parentId === containerId && !c.isDeleted
      );

      let completedTasks = 0;
      let inProgressTasks = 0;
      let pausedTasks = 0;
      let readyTasks = 0;
      let draftTasks = 0;
      let totalAllocatedMinutes = 0;
      let totalTimeSpentSeconds = 0;
      let totalDelaySeconds = 0;
      let totalRemainingMinutes = 0;

      for (const t of descTasks) {
        if (t.state === 'Completed') completedTasks++;
        else if (t.state === 'In Progress') inProgressTasks++;
        else if (t.state === 'Paused') pausedTasks++;
        else if (t.state === 'Ready') readyTasks++;
        else if (t.state === 'Draft') draftTasks++;

        totalAllocatedMinutes += t.allocatedMinutes || 0;
        const delayInfo = computeTaskDelay(t, now);
        totalTimeSpentSeconds += delayInfo.timeSpentSeconds;
        totalDelaySeconds += delayInfo.delaySeconds;

        // Accurate remaining time: completed tasks require 0 more minutes;
        // only incomplete tasks contribute remaining allocated time.
        if (t.state !== 'Completed') {
          totalRemainingMinutes += delayInfo.remainingSeconds / 60;
        }
      }

      const totalTasks = descTasks.length;
      const completionPercentage =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      // 5-Tier Precedence Indicator:
      let indicator: ContainerMetrics['indicator'] = 'Draft';
      if (inProgressTasks > 0) {
        indicator = 'In Progress';
      } else if (totalTasks > 0 && completedTasks === totalTasks) {
        indicator = 'Completed';
      } else if (pausedTasks > 0) {
        indicator = 'Paused';
      } else if (readyTasks > 0) {
        indicator = 'Ready';
      } else {
        indicator = 'Draft';
      }

      // Readable status breakdown string
      const breakdownParts: string[] = [];
      if (completedTasks > 0) breakdownParts.push(`${completedTasks} completed`);
      if (inProgressTasks > 0) breakdownParts.push(`${inProgressTasks} running`);
      if (pausedTasks > 0) breakdownParts.push(`${pausedTasks} paused`);
      if (readyTasks > 0) breakdownParts.push(`${readyTasks} ready`);
      if (draftTasks > 0) breakdownParts.push(`${draftTasks} draft`);

      const statusBreakdown =
        breakdownParts.length > 0 ? breakdownParts.join(' · ') : 'No tasks created yet';

      return {
        totalTasks,
        completedTasks,
        inProgressTasks,
        pausedTasks,
        readyTasks,
        draftTasks,
        totalAllocatedMinutes,
        totalTimeSpentSeconds,
        totalDelaySeconds,
        totalRemainingMinutes: Math.round(totalRemainingMinutes * 10) / 10,
        completionPercentage,
        childContainersCount: childContainers.length,
        indicator,
        statusBreakdown,
      };
    },
    [containers, getDescendantTasks, now]
  );

  // Breadcrumbs builder
  const getBreadcrumbs = useCallback(
    (entityId: string): Array<{ id: string; title: string; isContainer: boolean }> => {
      const crumbs: Array<{ id: string; title: string; isContainer: boolean }> = [];
      let currentId: string | null = entityId;

      if (tasks[currentId]) {
        const task = tasks[currentId];
        crumbs.unshift({ id: task.id, title: task.title || 'Untitled Action', isContainer: false });
        currentId = task.parentId;
      }

      while (currentId) {
        const parentContainer: ContainerEntity | undefined = containers[currentId];
        if (!parentContainer) break;
        crumbs.unshift({ id: parentContainer.id, title: parentContainer.title || 'Untitled Goal', isContainer: true });
        currentId = parentContainer.parentId;
      }

      return crumbs;
    },
    [containers, tasks]
  );

  // Instant Inline Container Creation
  const createContainer = useCallback(
    (
      parentId: string | null,
      title?: string,
      description: string = '',
      isDraft?: boolean
    ): string => {
      const id = `folder_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const shouldBeDraft = typeof isDraft === 'boolean' ? isDraft : true;
      const newContainer: ContainerEntity = {
        id,
        parentId: parentId || null,
        title: title?.trim() || '',
        description: description.trim(),
        isDraft: shouldBeDraft,
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setContainers((prev) => ({
        ...prev,
        [id]: newContainer,
      }));
      setSelectedId(id);
      return id;
    },
    []
  );

  const updateContainer = useCallback((id: string, updates: Partial<ContainerEntity>) => {
    setContainers((prev) => {
      if (!prev[id]) return prev;
      return {
        ...prev,
        [id]: {
          ...prev[id],
          ...updates,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  // Clone Goal: Copies Title with CLONE - prefix and Description
  const cloneContainer = useCallback(
    (containerId: string): string | null => {
      const original = containers[containerId];
      if (!original) return null;

      const newId = `folder_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const prefixTitle = original.title.startsWith('CLONE - ')
        ? original.title
        : `CLONE - ${original.title}`;

      const clonedContainer: ContainerEntity = {
        id: newId,
        parentId: original.parentId,
        title: prefixTitle,
        description: original.description || '',
        dailyTargetMinutes: original.dailyTargetMinutes,
        isDraft: false, // Cloned items are ready/saved, not in draft creation mode
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setContainers((prev) => ({
        ...prev,
        [newId]: clonedContainer,
      }));
      setSelectedId(newId);
      return newId;
    },
    [containers]
  );

  // Soft-Delete Container (Cascades to all children)
  const softDeleteContainer = useCallback(
    (id: string) => {
      const timestamp = Date.now();
      const nowIso = new Date(timestamp).toISOString();
      const descendantContainers = getDescendantContainers(id, true);
      const allContainerIds = new Set([id, ...descendantContainers.map((c) => c.id)]);

      // 1. Mark containers deleted
      setContainers((prev) => {
        const next = { ...prev };
        for (const cid of allContainerIds) {
          if (next[cid]) {
            next[cid] = {
              ...next[cid],
              isDeleted: true,
              deletedAt: nowIso,
              updatedAt: nowIso,
            };
          }
        }
        return next;
      });

      // 2. Mark child tasks deleted & stop timers if active
      setTasks((prev) => {
        const next = { ...prev };
        for (const [tid, task] of Object.entries(next)) {
          if (allContainerIds.has(task.parentId)) {
            const intervals = [...task.intervals];
            const lastIdx = intervals.length - 1;
            if (lastIdx >= 0 && typeof intervals[lastIdx].end !== 'number') {
              intervals[lastIdx] = { ...intervals[lastIdx], end: timestamp };
            }
            next[tid] = {
              ...task,
              isDeleted: true,
              deletedAt: nowIso,
              state: task.state === 'In Progress' ? 'Paused' : task.state,
              intervals,
              updatedAt: nowIso,
            };
          }
        }
        return next;
      });

      // If active task was under this container, stop active
      setActiveTaskId((prev) => {
        if (!prev) return null;
        const task = tasks[prev];
        return task && allContainerIds.has(task.parentId) ? null : prev;
      });
    },
    [getDescendantContainers, tasks]
  );

  // Restore Container (Restores container and children, tasks restored to READY)
  const restoreContainer = useCallback(
    (id: string) => {
      const nowIso = new Date().toISOString();
      const descendantContainers = getDescendantContainers(id, true);
      const allContainerIds = new Set([id, ...descendantContainers.map((c) => c.id)]);

      setContainers((prev) => {
        const next = { ...prev };
        for (const cid of allContainerIds) {
          if (next[cid]) {
            next[cid] = {
              ...next[cid],
              isDeleted: false,
              deletedAt: undefined,
              updatedAt: nowIso,
            };
          }
        }
        return next;
      });

      // Restore child tasks into READY state as requested
      setTasks((prev) => {
        const next = { ...prev };
        for (const [tid, task] of Object.entries(next)) {
          if (allContainerIds.has(task.parentId)) {
            next[tid] = {
              ...task,
              isDeleted: false,
              deletedAt: undefined,
              state: 'Ready', // Restores to Ready state
              updatedAt: nowIso,
            };
          }
        }
        return next;
      });
    },
    [getDescendantContainers]
  );

  // Helper to determine focus shift when a container is permanently deleted
  const getNextFocusForContainerDelete = useCallback(
    (containerId: string): string | null => {
      const targetContainer = containers[containerId];
      if (!targetContainer) return null;

      const parentId = targetContainer.parentId;
      // Sibling containers in sequence order (by createdAt)
      const siblingContainers = Object.values(containers)
        .filter((c) => c.parentId === parentId && (showDeleted || !c.isDeleted))
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      const index = siblingContainers.findIndex((c) => c.id === containerId);
      if (index !== -1) {
        if (index + 1 < siblingContainers.length) {
          // Next container in the sequence
          return siblingContainers[index + 1].id;
        } else if (index - 1 >= 0) {
          // Previous container in the sequence
          return siblingContainers[index - 1].id;
        } else if (parentId && containers[parentId]) {
          // If no sibling in the folder, focus shifts to the parent folder itself
          return parentId;
        }
      }

      // Fallback: first available non-deleted container not being deleted
      const descendantContainers = getDescendantContainers(containerId, true);
      const allDeletedIds = new Set([containerId, ...descendantContainers.map((c) => c.id)]);
      const remaining = Object.values(containers).find(
        (c) => !c.isDeleted && !allDeletedIds.has(c.id)
      );
      return remaining ? remaining.id : null;
    },
    [containers, showDeleted, getDescendantContainers]
  );

  // Permanent Delete Container
  const permanentDeleteContainer = useCallback(
    (id: string) => {
      const nextFocus = getNextFocusForContainerDelete(id);
      const descendantContainers = getDescendantContainers(id, true);
      const allContainerIds = new Set([id, ...descendantContainers.map((c) => c.id)]);

      setContainers((prev) => {
        const next = { ...prev };
        for (const cid of allContainerIds) {
          delete next[cid];
        }
        return next;
      });

      setTasks((prev) => {
        const next = { ...prev };
        for (const [tid, task] of Object.entries(next)) {
          if (allContainerIds.has(task.parentId)) {
            delete next[tid];
          }
        }
        return next;
      });

      setActiveTaskId((prev) => {
        if (!prev) return null;
        const task = tasks[prev];
        return task && allContainerIds.has(task.parentId) ? null : prev;
      });

      setSelectedId((prev) => (prev && allContainerIds.has(prev) ? nextFocus : prev));
    },
    [getNextFocusForContainerDelete, getDescendantContainers, tasks]
  );

  // Instant Inline Task Creation: Initial State is DRAFT with 0 initial allocated time
  const createTask = useCallback(
    (
      parentId: string,
      title?: string,
      allocatedMinutes: number = 0,
      description: string = '',
      scheduledStart?: string,
      scheduledEnd?: string
    ): string => {
      const id = `task_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newTask: TaskEntity = {
        id,
        parentId,
        title: title?.trim() || '',
        description: description.trim(),
        state: 'Draft', // Initial state must be DRAFT
        allocatedMinutes: Math.max(0, allocatedMinutes),
        scheduledStart,
        scheduledEnd,
        intervals: [],
        notes: [],
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setTasks((prev) => ({
        ...prev,
        [id]: newTask,
      }));
      setSelectedId(id);
      return id;
    },
    []
  );

  const updateTask = useCallback((id: string, updates: Partial<TaskEntity>) => {
    setTasks((prev) => {
      if (!prev[id]) return prev;
      return {
        ...prev,
        [id]: {
          ...prev[id],
          ...updates,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  // Clone Work Item (Action): Clones Title with CLONE - prefix, Description, and Allocated Time
  const cloneTask = useCallback(
    (taskId: string): string | null => {
      const original = tasks[taskId];
      if (!original) return null;

      const newId = `task_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const prefixTitle = original.title.startsWith('CLONE - ')
        ? original.title
        : `CLONE - ${original.title}`;

      const clonedTask: TaskEntity = {
        id: newId,
        parentId: original.parentId,
        title: prefixTitle,
        description: original.description || '',
        state: 'Draft',
        allocatedMinutes: Math.max(0, original.allocatedMinutes || 0),
        scheduledStart: original.scheduledStart,
        scheduledEnd: original.scheduledEnd,
        intervals: [],
        notes: [],
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setTasks((prev) => ({
        ...prev,
        [newId]: clonedTask,
      }));
      setSelectedId(newId);
      return newId;
    },
    [tasks]
  );

  // Helper to determine focus shift when an action/task is permanently deleted
  const getNextFocusForTaskDelete = useCallback(
    (taskId: string): string | null => {
      const targetTask = tasks[taskId];
      if (!targetTask) return null;

      const parentId = targetTask.parentId;
      // All tasks in the folder in sequence order (by createdAt)
      const siblingTasks = Object.values(tasks)
        .filter((t) => t.parentId === parentId && (showDeleted || !t.isDeleted))
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      const index = siblingTasks.findIndex((t) => t.id === taskId);
      if (index !== -1) {
        if (index + 1 < siblingTasks.length) {
          // 1. Next item in sequence
          return siblingTasks[index + 1].id;
        } else if (index - 1 >= 0) {
          // 2. If no next item then to the previous one
          return siblingTasks[index - 1].id;
        } else {
          // 3. If there is no item in the folder then to the folder itself
          if (containers[parentId]) {
            return parentId;
          }
        }
      }

      if (containers[parentId]) return parentId;
      const firstContainer = Object.values(containers).find((c) => !c.isDeleted);
      return firstContainer ? firstContainer.id : null;
    },
    [tasks, containers, showDeleted]
  );

  // Soft-Delete Task (A Draft task is deleted permanently in one go!)
  const softDeleteTask = useCallback(
    (id: string) => {
      const task = tasks[id];
      if (!task) return;

      const nextFocus = getNextFocusForTaskDelete(id);

      // Rule: A draft is deleted permanently in one go
      if (task.state === 'Draft') {
        setTasks((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        if (activeTaskId === id) {
          setActiveTaskId(null);
        }
        setSelectedId((prev) => (prev === id ? nextFocus : prev));
        return;
      }

      const timestamp = Date.now();
      const nowIso = new Date(timestamp).toISOString();

      setTasks((prev) => {
        const current = prev[id];
        if (!current) return prev;

        const intervals = [...current.intervals];
        const lastIdx = intervals.length - 1;
        if (lastIdx >= 0 && typeof intervals[lastIdx].end !== 'number') {
          intervals[lastIdx] = { ...intervals[lastIdx], end: timestamp };
        }

        return {
          ...prev,
          [id]: {
            ...current,
            isDeleted: true,
            deletedAt: nowIso,
            state: current.state === 'In Progress' ? 'Paused' : current.state,
            intervals,
            updatedAt: nowIso,
          },
        };
      });

      if (activeTaskId === id) {
        setActiveTaskId(null);
      }

      if (!showDeleted) {
        setSelectedId((prev) => (prev === id ? nextFocus : prev));
      }
    },
    [tasks, activeTaskId, getNextFocusForTaskDelete, showDeleted]
  );

  // Restore Task: Restores to READY state
  const restoreTask = useCallback((id: string) => {
    const nowIso = new Date().toISOString();
    setTasks((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: {
          ...current,
          isDeleted: false,
          deletedAt: undefined,
          state: 'Ready', // Restores to READY state
          updatedAt: nowIso,
        },
      };
    });
  }, []);

  // Permanent Delete Task
  const permanentDeleteTask = useCallback(
    (id: string) => {
      const nextFocus = getNextFocusForTaskDelete(id);

      setTasks((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });

      if (activeTaskId === id) {
        setActiveTaskId(null);
      }

      setSelectedId((prev) => (prev === id ? nextFocus : prev));
    },
    [activeTaskId, getNextFocusForTaskDelete]
  );

  // State Workflow & Timers
  const forceStartTaskAndPauseOther = useCallback(
    (targetTaskId: string) => {
      const timestamp = Date.now();

      setTasks((prev) => {
        const next = { ...prev };

        // 1. Pause any currently active running task
        if (activeTaskId && next[activeTaskId] && activeTaskId !== targetTaskId) {
          const prevTask = next[activeTaskId];
          const updatedIntervals = [...prevTask.intervals];
          const lastIndex = updatedIntervals.length - 1;

          if (lastIndex >= 0 && typeof updatedIntervals[lastIndex].end !== 'number') {
            updatedIntervals[lastIndex] = {
              ...updatedIntervals[lastIndex],
              end: timestamp,
            };
          }

          next[activeTaskId] = {
            ...prevTask,
            state: 'Paused',
            intervals: updatedIntervals,
            updatedAt: new Date(timestamp).toISOString(),
          };
        }

        // 2. Start target task
        if (next[targetTaskId]) {
          const target = next[targetTaskId];
          const updatedIntervals = [...target.intervals, { start: timestamp }];

          next[targetTaskId] = {
            ...target,
            state: 'In Progress',
            intervals: updatedIntervals,
            updatedAt: new Date(timestamp).toISOString(),
          };
        }

        return next;
      });

      setActiveTaskId(targetTaskId);
      setConflictModalData(null);
    },
    [activeTaskId]
  );

  const setTaskState = useCallback(
    (taskId: string, targetState: TaskState) => {
      const task = tasks[taskId];
      if (!task) return;
      if (task.state === targetState) return;

      const timestamp = Date.now();

      // If moving to 'In Progress', check concurrency guard
      if (targetState === 'In Progress') {
        if (activeTaskId && activeTaskId !== taskId && tasks[activeTaskId]?.state === 'In Progress') {
          setConflictModalData({
            currentTask: tasks[activeTaskId],
            targetTask: task,
          });
          return;
        }

        setTasks((prev) => {
          const current = prev[taskId];
          if (!current) return prev;
          return {
            ...prev,
            [taskId]: {
              ...current,
              state: 'In Progress',
              intervals: [...current.intervals, { start: timestamp }],
              updatedAt: new Date(timestamp).toISOString(),
            },
          };
        });
        setActiveTaskId(taskId);
        return;
      }

      // If moving away from 'In Progress'
      setTasks((prev) => {
        const current = prev[taskId];
        if (!current) return prev;

        const updatedIntervals = [...current.intervals];
        const lastIndex = updatedIntervals.length - 1;

        if (lastIndex >= 0 && typeof updatedIntervals[lastIndex].end !== 'number') {
          updatedIntervals[lastIndex] = {
            ...updatedIntervals[lastIndex],
            end: timestamp,
          };
        }

        return {
          ...prev,
          [taskId]: {
            ...current,
            state: targetState,
            intervals: updatedIntervals,
            updatedAt: new Date(timestamp).toISOString(),
          },
        };
      });

      if (activeTaskId === taskId) {
        setActiveTaskId(null);
      }

      if (targetState === 'Completed') {
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.7 },
        });
      }
    },
    [tasks, activeTaskId]
  );

  // Bulk Pause
  const pauseContainerTasks = useCallback(
    (containerId: string) => {
      const descTasks = getDescendantTasks(containerId, false);
      const runningTasks = descTasks.filter((t) => t.state === 'In Progress');
      if (runningTasks.length === 0) return;

      const timestamp = Date.now();
      const runningIds = new Set(runningTasks.map((t) => t.id));

      setTasks((prev) => {
        const next = { ...prev };
        for (const tid of runningIds) {
          const task = next[tid];
          if (task) {
            const intervals = [...task.intervals];
            const lastIdx = intervals.length - 1;
            if (lastIdx >= 0 && typeof intervals[lastIdx].end !== 'number') {
              intervals[lastIdx] = {
                ...intervals[lastIdx],
                end: timestamp,
              };
            }
            next[tid] = {
              ...task,
              state: 'Paused',
              intervals,
              updatedAt: new Date(timestamp).toISOString(),
            };
          }
        }
        return next;
      });

      if (activeTaskId && runningIds.has(activeTaskId)) {
        setActiveTaskId(null);
      }
    },
    [getDescendantTasks, activeTaskId]
  );

  // Chronological Notes
  const addNote = useCallback((taskId: string, content: string, attachments?: MediaAttachment[]) => {
    if (!content.trim() && (!attachments || attachments.length === 0)) return;
    const nowIso = new Date().toISOString();
    const newNote: NoteItem = {
      id: `note_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: nowIso,
      updatedAt: nowIso,
      content: content.trim(),
      attachments: attachments || [],
    };

    setTasks((prev) => {
      const current = prev[taskId];
      if (!current) return prev;
      return {
        ...prev,
        [taskId]: {
          ...current,
          notes: [...(current.notes || []), newNote],
          updatedAt: nowIso,
        },
      };
    });
  }, []);

  const updateNote = useCallback(
    (taskId: string, noteId: string, content: string, attachments?: MediaAttachment[]) => {
      const nowIso = new Date().toISOString();
      setTasks((prev) => {
        const current = prev[taskId];
        if (!current) return prev;
        return {
          ...prev,
          [taskId]: {
            ...current,
            notes: current.notes.map((n) =>
              n.id === noteId
                ? {
                    ...n,
                    content: content.trim(),
                    ...(attachments !== undefined ? { attachments } : {}),
                    updatedAt: nowIso,
                  }
                : n
            ),
            updatedAt: nowIso,
          },
        };
      });
    },
    []
  );

  // Soft-delete note (replaces view with single line strikethrough)
  const deleteNote = useCallback((taskId: string, noteId: string) => {
    const nowIso = new Date().toISOString();
    setTasks((prev) => {
      const current = prev[taskId];
      if (!current) return prev;
      return {
        ...prev,
        [taskId]: {
          ...current,
          notes: current.notes.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  isDeleted: true,
                  deletedAt: nowIso,
                  updatedAt: nowIso,
                }
              : n
          ),
          updatedAt: nowIso,
        },
      };
    });
  }, []);

  // Restore soft-deleted note
  const restoreNote = useCallback((taskId: string, noteId: string) => {
    const nowIso = new Date().toISOString();
    setTasks((prev) => {
      const current = prev[taskId];
      if (!current) return prev;
      return {
        ...prev,
        [taskId]: {
          ...current,
          notes: current.notes.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  isDeleted: false,
                  deletedAt: undefined,
                  updatedAt: nowIso,
                }
              : n
          ),
          updatedAt: nowIso,
        },
      };
    });
  }, []);

  // Permanently delete note and clean up its attachments
  const permanentDeleteNote = useCallback((taskId: string, noteId: string) => {
    setTasks((prev) => {
      const current = prev[taskId];
      if (!current) return prev;
      const targetNote = current.notes.find((n) => n.id === noteId);
      if (targetNote && targetNote.attachments) {
        targetNote.attachments.forEach((att) => deleteMediaBlob(att.id).catch(() => {}));
      }
      return {
        ...prev,
        [taskId]: {
          ...current,
          notes: current.notes.filter((n) => n.id !== noteId),
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  // Export / Import / Reset
  const exportWorkspace = useCallback((): string => {
    const data: WorkspaceExportData = {
      version: 2,
      exportedAt: new Date().toISOString(),
      containers,
      tasks,
      activeTaskId,
    };
    return JSON.stringify(data, null, 2);
  }, [containers, tasks, activeTaskId]);

  const importWorkspace = useCallback((jsonString: string): { success: boolean; error?: string } => {
    try {
      const parsed: WorkspaceExportData = JSON.parse(jsonString);
      if (!parsed.containers || typeof parsed.containers !== 'object') {
        return { success: false, error: 'Invalid backup: missing containers.' };
      }
      if (!parsed.tasks || typeof parsed.tasks !== 'object') {
        return { success: false, error: 'Invalid backup: missing tasks.' };
      }

      setContainers(sanitizeWorkspaceContainers(parsed.containers));
      setTasks(sanitizeWorkspaceTasks(parsed.tasks));
      setActiveTaskId(parsed.activeTaskId || null);

      const firstContainer = Object.values(parsed.containers).find((c) => !c.isDeleted);
      setSelectedId(firstContainer ? firstContainer.id : null);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Invalid JSON file format.',
      };
    }
  }, []);

  const addAttachmentToTask = useCallback((taskId: string, attachment: MediaAttachment) => {
    setTasks((prev) => {
      const target = prev[taskId];
      if (!target) return prev;
      return {
        ...prev,
        [taskId]: {
          ...target,
          attachments: [...(target.attachments || []), attachment],
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const removeAttachmentFromTask = useCallback((taskId: string, attachmentId: string) => {
    setTasks((prev) => {
      const target = prev[taskId];
      if (!target) return prev;
      return {
        ...prev,
        [taskId]: {
          ...target,
          attachments: (target.attachments || []).filter((a) => a.id !== attachmentId),
          updatedAt: new Date().toISOString(),
        },
      };
    });
    deleteMediaBlob(attachmentId).catch(() => {});
  }, []);

  const addAttachmentToContainer = useCallback((containerId: string, attachment: MediaAttachment) => {
    setContainers((prev) => {
      const target = prev[containerId];
      if (!target) return prev;
      return {
        ...prev,
        [containerId]: {
          ...target,
          attachments: [...(target.attachments || []), attachment],
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const removeAttachmentFromContainer = useCallback((containerId: string, attachmentId: string) => {
    setContainers((prev) => {
      const target = prev[containerId];
      if (!target) return prev;
      return {
        ...prev,
        [containerId]: {
          ...target,
          attachments: (target.attachments || []).filter((a) => a.id !== attachmentId),
          updatedAt: new Date().toISOString(),
        },
      };
    });
    deleteMediaBlob(attachmentId).catch(() => {});
  }, []);

  const addAttachmentToNote = useCallback((taskId: string, noteId: string, attachment: MediaAttachment) => {
    setTasks((prev) => {
      const target = prev[taskId];
      if (!target) return prev;
      return {
        ...prev,
        [taskId]: {
          ...target,
          notes: (target.notes || []).map((n) =>
            n.id === noteId
              ? { ...n, attachments: [...(n.attachments || []), attachment], updatedAt: new Date().toISOString() }
              : n
          ),
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const removeAttachmentFromNote = useCallback((taskId: string, noteId: string, attachmentId: string) => {
    setTasks((prev) => {
      const target = prev[taskId];
      if (!target) return prev;
      return {
        ...prev,
        [taskId]: {
          ...target,
          notes: (target.notes || []).map((n) =>
            n.id === noteId
              ? { ...n, attachments: (n.attachments || []).filter((a) => a.id !== attachmentId), updatedAt: new Date().toISOString() }
              : n
          ),
          updatedAt: new Date().toISOString(),
        },
      };
    });
    deleteMediaBlob(attachmentId).catch(() => {});
  }, []);

  const importWorkspaceData = useCallback((parsed: WorkspaceExportData) => {
    setContainers(sanitizeWorkspaceContainers(parsed.containers));
    setTasks(sanitizeWorkspaceTasks(parsed.tasks));
    setActiveTaskId(parsed.activeTaskId || null);
    const firstContainer = Object.values(parsed.containers).find((c) => !c.isDeleted);
    setSelectedId(firstContainer ? firstContainer.id : null);
  }, []);

  const resetWorkspace = useCallback(() => {
    const sample = createInitialSampleData();
    setContainers(sample.containers);
    setTasks(sample.tasks);
    setActiveTaskId(sample.activeTaskId);
    const firstC = Object.values(sample.containers)[0];
    setSelectedId(firstC ? firstC.id : null);
  }, []);

  const value = useMemo(
    () => ({
      containers,
      tasks,
      activeTaskId,
      selectedId,
      now,
      searchQuery,
      theme,
      showDeleted,
      collapsedContainerIds,
      workflowFilter,
      selectedWorkflowStates,
      setWorkflowFilter,
      setSelectedWorkflowStates,
      toggleWorkflowState,
      clearWorkflowFilters,
      itemFilter,
      setItemFilter,
      setSelectedId,
      setSearchQuery,
      toggleTheme,
      toggleShowDeleted,
      toggleContainerCollapse,
      expandAllContainers,
      collapseAllContainers,
      createContainer,
      updateContainer,
      cloneContainer,
      softDeleteContainer,
      restoreContainer,
      permanentDeleteContainer,
      createTask,
      updateTask,
      cloneTask,
      softDeleteTask,
      restoreTask,
      permanentDeleteTask,
      setTaskState,
      forceStartTaskAndPauseOther,
      pauseContainerTasks,
      addNote,
      updateNote,
      deleteNote,
      restoreNote,
      permanentDeleteNote,
      addAttachmentToTask,
      removeAttachmentFromTask,
      addAttachmentToContainer,
      removeAttachmentFromContainer,
      addAttachmentToNote,
      removeAttachmentFromNote,
      getDescendantTasks,
      getDescendantContainers,
      getContainerMetrics,
      getBreadcrumbs,
      conflictModalData,
      setConflictModalData,
      pauseContainerConfirm,
      setPauseContainerConfirm,
      exportWorkspace,
      importWorkspace,
      importWorkspaceData,
      resetWorkspace,
    }),
    [
      containers,
      tasks,
      activeTaskId,
      selectedId,
      now,
      searchQuery,
      theme,
      showDeleted,
      collapsedContainerIds,
      workflowFilter,
      selectedWorkflowStates,
      toggleWorkflowState,
      clearWorkflowFilters,
      itemFilter,
      setItemFilter,
      toggleTheme,
      toggleShowDeleted,
      toggleContainerCollapse,
      expandAllContainers,
      collapseAllContainers,
      createContainer,
      updateContainer,
      cloneContainer,
      softDeleteContainer,
      restoreContainer,
      permanentDeleteContainer,
      createTask,
      updateTask,
      cloneTask,
      softDeleteTask,
      restoreTask,
      permanentDeleteTask,
      setTaskState,
      forceStartTaskAndPauseOther,
      pauseContainerTasks,
      addNote,
      updateNote,
      deleteNote,
      restoreNote,
      permanentDeleteNote,
      addAttachmentToTask,
      removeAttachmentFromTask,
      addAttachmentToContainer,
      removeAttachmentFromContainer,
      addAttachmentToNote,
      removeAttachmentFromNote,
      getDescendantTasks,
      getDescendantContainers,
      getContainerMetrics,
      getBreadcrumbs,
      conflictModalData,
      pauseContainerConfirm,
      exportWorkspace,
      importWorkspace,
      importWorkspaceData,
      resetWorkspace,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
}
