export type TaskState = 'Draft' | 'Ready' | 'In Progress' | 'Paused' | 'Completed';

export type WorkflowFilter = 'All' | TaskState;

export type ItemFilter = 'active' | 'deleted' | 'all';

export type ContainerIndicator = 'Draft' | 'Ready' | 'In Progress' | 'Paused' | 'Completed';

export interface MediaAttachment {
  id: string; // mediaId stored in IndexedDB (e.g. media_xyz123)
  name: string;
  mimeType: string;
  size: number; // in bytes
  createdAt: string; // ISO string
  width?: number;
  height?: number;
  url?: string; // cached object URL in memory
}

export interface NoteItem {
  id: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  content: string;
  attachments?: MediaAttachment[];
  isDeleted?: boolean;
  deletedAt?: string;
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
  attachments?: MediaAttachment[]; // Media attached to task description/body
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
  attachments?: MediaAttachment[]; // Media attached to container/goal
  dailyTargetMinutes?: number; // Optional velocity target: minutes per day committed to this goal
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
  totalRemainingMinutes: number;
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
