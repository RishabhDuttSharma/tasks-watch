import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ContainerEntity,
  ContainerMetrics,
  NoteItem,
  TaskEntity,
  TaskState,
  WorkspaceExportData,
} from '../types';
import { computeTaskDelay, computeTaskTimeSpent } from '../utils/time';
import { createInitialSampleData, ROOT_CONTAINER_ID } from '../utils/sampleData';

const LOCAL_STORAGE_KEY = 'chronoflow_workspace_v1';
const THEME_STORAGE_KEY = 'chronoflow_theme_v1';

interface ConflictModalData {
  currentTask: TaskEntity;
  targetTask: TaskEntity;
}

interface WorkspaceContextType {
  containers: Record<string, ContainerEntity>;
  tasks: Record<string, TaskEntity>;
  activeTaskId: string | null;
  selectedId: string;
  now: number;
  searchQuery: string;
  theme: 'dark' | 'light';
  collapsedContainerIds: Set<string>;

  // Selection & UI controls
  setSelectedId: (id: string) => void;
  setSearchQuery: (query: string) => void;
  toggleTheme: () => void;
  toggleContainerCollapse: (id: string) => void;

  // Task & Container CRUD
  createContainer: (parentId: string | null, title: string, description?: string) => string;
  updateContainer: (id: string, updates: Partial<ContainerEntity>) => void;
  deleteContainer: (id: string) => void;

  createTask: (
    parentId: string,
    title: string,
    allocatedMinutes?: number,
    description?: string,
    scheduledStart?: string,
    scheduledEnd?: string
  ) => string;
  updateTask: (id: string, updates: Partial<TaskEntity>) => void;
  deleteTask: (id: string) => void;

  // State Workflow & Timers
  setTaskState: (taskId: string, targetState: TaskState) => void;
  forceStartTaskAndPauseOther: (targetTaskId: string) => void;

  // Container Cascade Actions
  pauseContainerTasks: (containerId: string) => void;

  // Chronological Notes
  addNote: (taskId: string, content: string) => void;
  updateNote: (taskId: string, noteId: string, content: string) => void;
  deleteNote: (taskId: string, noteId: string) => void;

  // Computations
  getDescendantTasks: (containerId: string) => TaskEntity[];
  getDescendantContainers: (containerId: string) => ContainerEntity[];
  getContainerMetrics: (containerId: string) => ContainerMetrics;
  getBreadcrumbs: (entityId: string) => Array<{ id: string; title: string; isContainer: boolean }>;

  // Modals state & handlers
  conflictModalData: ConflictModalData | null;
  setConflictModalData: (data: ConflictModalData | null) => void;

  pauseContainerConfirm: ContainerEntity | null;
  setPauseContainerConfirm: (container: ContainerEntity | null) => void;

  deleteConfirm: { entity: ContainerEntity | TaskEntity; type: 'container' | 'task' } | null;
  setDeleteConfirm: (data: { entity: ContainerEntity | TaskEntity; type: 'container' | 'task' } | null) => void;

  // Export / Import / Reset
  exportWorkspace: () => string;
  importWorkspace: (jsonString: string) => { success: boolean; error?: string };
  resetWorkspace: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize state from localStorage or sample data
  const [containers, setContainers] = useState<Record<string, ContainerEntity>>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed: WorkspaceExportData = JSON.parse(saved);
        if (parsed.containers && parsed.containers[ROOT_CONTAINER_ID]) {
          return parsed.containers;
        }
      }
    } catch {
      // Fallback to sample data
    }
    return createInitialSampleData().containers;
  });

  const [tasks, setTasks] = useState<Record<string, TaskEntity>>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed: WorkspaceExportData = JSON.parse(saved);
        if (parsed.tasks) {
          return parsed.tasks;
        }
      }
    } catch {
      // Fallback to sample data
    }
    return createInitialSampleData().tasks;
  });

  const [activeTaskId, setActiveTaskId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed: WorkspaceExportData = JSON.parse(saved);
        return parsed.activeTaskId || null;
      }
    } catch {
      // Fallback
    }
    return createInitialSampleData().activeTaskId;
  });

  const [selectedId, setSelectedId] = useState<string>(ROOT_CONTAINER_ID);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [collapsedContainerIds, setCollapsedContainerIds] = useState<Set<string>>(new Set());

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
  const [deleteConfirm, setDeleteConfirm] = useState<{
    entity: ContainerEntity | TaskEntity;
    type: 'container' | 'task';
  } | null>(null);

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

  // Persist workspace to localStorage
  useEffect(() => {
    try {
      const payload: WorkspaceExportData = {
        version: 1,
        exportedAt: new Date().toISOString(),
        containers,
        tasks,
        activeTaskId,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }, [containers, tasks, activeTaskId]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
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

  // Traversal helpers
  const getDescendantContainers = useCallback(
    (containerId: string): ContainerEntity[] => {
      const results: ContainerEntity[] = [];
      const queue = [containerId];

      while (queue.length > 0) {
        const currentId = queue.shift()!;
        for (const c of Object.values(containers)) {
          if (c.parentId === currentId) {
            results.push(c);
            queue.push(c.id);
          }
        }
      }
      return results;
    },
    [containers]
  );

  const getDescendantTasks = useCallback(
    (containerId: string): TaskEntity[] => {
      const containerIds = new Set([containerId, ...getDescendantContainers(containerId).map((c) => c.id)]);
      return Object.values(tasks).filter((t) => containerIds.has(t.parentId));
    },
    [tasks, getDescendantContainers]
  );

  // Compute metrics for any container
  const getContainerMetrics = useCallback(
    (containerId: string): ContainerMetrics => {
      const descTasks = getDescendantTasks(containerId);
      const childContainers = Object.values(containers).filter((c) => c.parentId === containerId);

      let completedTasks = 0;
      let inProgressTasks = 0;
      let pausedTasks = 0;
      let readyTasks = 0;
      let draftTasks = 0;
      let totalAllocatedMinutes = 0;
      let totalTimeSpentSeconds = 0;
      let totalDelaySeconds = 0;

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
      }

      const totalTasks = descTasks.length;
      const completionPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      // 5-Tier Precedence Indicator:
      // 1. In Progress if any task is running
      // 2. Completed if all tasks completed (and total > 0)
      // 3. Paused if any task is paused and none running
      // 4. Ready if any task is ready and none running/paused
      // 5. Draft if all tasks are draft or empty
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

      // If entity is task
      if (tasks[currentId]) {
        const task = tasks[currentId];
        crumbs.unshift({ id: task.id, title: task.title, isContainer: false });
        currentId = task.parentId;
      }

      // Traverse containers upwards
      while (currentId) {
        const parentContainer: ContainerEntity | undefined = containers[currentId];
        if (!parentContainer) break;
        crumbs.unshift({ id: parentContainer.id, title: parentContainer.title, isContainer: true });
        currentId = parentContainer.parentId;
      }

      return crumbs;
    },
    [containers, tasks]
  );

  // Container CRUD
  const createContainer = useCallback(
    (parentId: string | null, title: string, description: string = ''): string => {
      const id = `folder_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newContainer: ContainerEntity = {
        id,
        parentId: parentId || ROOT_CONTAINER_ID,
        title: title.trim() || 'New Folder',
        description: description.trim(),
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

  const deleteContainer = useCallback(
    (id: string) => {
      if (id === ROOT_CONTAINER_ID) return; // Prevent deleting root

      // Collect all descendants
      const descendantContainers = getDescendantContainers(id);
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

      // If active task was deleted, clear active
      setActiveTaskId((prev) => {
        if (!prev) return null;
        const task = tasks[prev];
        return task && allContainerIds.has(task.parentId) ? null : prev;
      });

      // Re-route selection to root if current selection was deleted
      setSelectedId((prev) => (allContainerIds.has(prev) ? ROOT_CONTAINER_ID : prev));
    },
    [getDescendantContainers, tasks]
  );

  // Task CRUD
  const createTask = useCallback(
    (
      parentId: string,
      title: string,
      allocatedMinutes: number = 30,
      description: string = '',
      scheduledStart?: string,
      scheduledEnd?: string
    ): string => {
      const id = `task_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newTask: TaskEntity = {
        id,
        parentId,
        title: title.trim() || 'Untitled Task',
        description: description.trim(),
        state: 'Ready',
        allocatedMinutes: Math.max(1, allocatedMinutes),
        scheduledStart,
        scheduledEnd,
        intervals: [],
        notes: [],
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

  const deleteTask = useCallback(
    (id: string) => {
      const task = tasks[id];
      if (!task) return;

      const parentId = task.parentId;
      setTasks((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });

      if (activeTaskId === id) {
        setActiveTaskId(null);
      }

      if (selectedId === id) {
        setSelectedId(parentId || ROOT_CONTAINER_ID);
      }
    },
    [tasks, activeTaskId, selectedId]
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
          // Concurrency conflict! Present warning modal to choose action
          setConflictModalData({
            currentTask: tasks[activeTaskId],
            targetTask: task,
          });
          return;
        }

        // No conflict: start interval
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

      // If transitioning away from 'In Progress' (e.g. to Paused or Completed)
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

      // Trigger celebration on Completed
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

  // Bulk Pause all active tasks in a container
  const pauseContainerTasks = useCallback(
    (containerId: string) => {
      const descTasks = getDescendantTasks(containerId);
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
  const addNote = useCallback((taskId: string, content: string) => {
    if (!content.trim()) return;
    const nowIso = new Date().toISOString();
    const newNote: NoteItem = {
      id: `note_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: nowIso,
      updatedAt: nowIso,
      content: content.trim(),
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

  const updateNote = useCallback((taskId: string, noteId: string, content: string) => {
    if (!content.trim()) return;
    const nowIso = new Date().toISOString();

    setTasks((prev) => {
      const current = prev[taskId];
      if (!current) return prev;
      return {
        ...prev,
        [taskId]: {
          ...current,
          notes: current.notes.map((n) =>
            n.id === noteId ? { ...n, content: content.trim(), updatedAt: nowIso } : n
          ),
          updatedAt: nowIso,
        },
      };
    });
  }, []);

  const deleteNote = useCallback((taskId: string, noteId: string) => {
    const nowIso = new Date().toISOString();
    setTasks((prev) => {
      const current = prev[taskId];
      if (!current) return prev;
      return {
        ...prev,
        [taskId]: {
          ...current,
          notes: current.notes.filter((n) => n.id !== noteId),
          updatedAt: nowIso,
        },
      };
    });
  }, []);

  // Export / Import / Reset
  const exportWorkspace = useCallback((): string => {
    const data: WorkspaceExportData = {
      version: 1,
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
      if (!parsed.containers || !parsed.containers[ROOT_CONTAINER_ID]) {
        return { success: false, error: 'Invalid backup file: missing root container.' };
      }
      if (!parsed.tasks) {
        return { success: false, error: 'Invalid backup file: missing tasks dictionary.' };
      }

      setContainers(parsed.containers);
      setTasks(parsed.tasks);
      setActiveTaskId(parsed.activeTaskId || null);
      setSelectedId(ROOT_CONTAINER_ID);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Invalid JSON file format.',
      };
    }
  }, []);

  const resetWorkspace = useCallback(() => {
    const sample = createInitialSampleData();
    setContainers(sample.containers);
    setTasks(sample.tasks);
    setActiveTaskId(sample.activeTaskId);
    setSelectedId(ROOT_CONTAINER_ID);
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
      collapsedContainerIds,
      setSelectedId,
      setSearchQuery,
      toggleTheme,
      toggleContainerCollapse,
      createContainer,
      updateContainer,
      deleteContainer,
      createTask,
      updateTask,
      deleteTask,
      setTaskState,
      forceStartTaskAndPauseOther,
      pauseContainerTasks,
      addNote,
      updateNote,
      deleteNote,
      getDescendantTasks,
      getDescendantContainers,
      getContainerMetrics,
      getBreadcrumbs,
      conflictModalData,
      setConflictModalData,
      pauseContainerConfirm,
      setPauseContainerConfirm,
      deleteConfirm,
      setDeleteConfirm,
      exportWorkspace,
      importWorkspace,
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
      collapsedContainerIds,
      toggleTheme,
      toggleContainerCollapse,
      createContainer,
      updateContainer,
      deleteContainer,
      createTask,
      updateTask,
      deleteTask,
      setTaskState,
      forceStartTaskAndPauseOther,
      pauseContainerTasks,
      addNote,
      updateNote,
      deleteNote,
      getDescendantTasks,
      getDescendantContainers,
      getContainerMetrics,
      getBreadcrumbs,
      conflictModalData,
      pauseContainerConfirm,
      deleteConfirm,
      exportWorkspace,
      importWorkspace,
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
