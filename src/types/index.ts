export type TaskState = 'Draft' | 'Ready' | 'In Progress' | 'Paused' | 'Completed';

export type ContainerIndicator = 'Draft' | 'Ready' | 'In Progress' | 'Paused' | 'Completed';

export interface NoteItem {
  id: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  content: string;
}

export interface TimeInterval {
  start: number; // Unix timestamp in ms
  end?: number;  // Unix timestamp in ms; undefined while in-progress
}

export interface TaskEntity {
  id: string;
  parentId: string; // Container ID
  title: string;
  description: string;
  state: TaskState; // Newly created tasks start in 'Draft'
  allocatedMinutes: number; // Total allocated/estimated time in minutes
  scheduledStart?: string;
  scheduledEnd?: string;
  intervals: TimeInterval[]; // Raw session intervals (time spent is strictly computed from these)
  notes: NoteItem[];         // Chronological notes stream
  isDeleted?: boolean;       // Soft-deleted status (strikethrough)
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContainerEntity {
  id: string;
  parentId: string | null;  // null for Top-Level Containers
  title: string;
  description: string;
  isDraft?: boolean;         // Creation / draft state
  isDeleted?: boolean;       // Soft-deleted status (strikethrough)
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContainerMetrics {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pausedTasks: number;
  readyTasks: number;
  draftTasks: number;
  totalAllocatedMinutes: number;
  totalTimeSpentSeconds: number;
  totalDelaySeconds: number;
  completionPercentage: number;
  childContainersCount: number;
  indicator: ContainerIndicator;
  statusBreakdown: string;
}

export interface WorkspaceExportData {
  version: 2;
  exportedAt: string;
  containers: Record<string, ContainerEntity>;
  tasks: Record<string, TaskEntity>;
  activeTaskId: string | null;
}
