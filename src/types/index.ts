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
  state: TaskState;
  allocatedMinutes: number; // Total allocated/estimated time in minutes
  scheduledStart?: string;  // Optional ISO string or YYYY-MM-DDTHH:mm
  scheduledEnd?: string;    // Optional ISO string or YYYY-MM-DDTHH:mm
  intervals: TimeInterval[]; // Raw session intervals (time spent is strictly computed from these)
  notes: NoteItem[];         // Chronological notes stream
  createdAt: string;
  updatedAt: string;
}

export interface ContainerEntity {
  id: string;
  parentId: string | null;  // null for the Root Container
  title: string;
  description: string;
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
  statusBreakdown: string; // e.g. "2 completed · 1 running · 1 paused · 2 ready"
}

export interface WorkspaceExportData {
  version: 1;
  exportedAt: string;
  containers: Record<string, ContainerEntity>;
  tasks: Record<string, TaskEntity>;
  activeTaskId: string | null;
}
