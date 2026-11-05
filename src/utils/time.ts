import { TaskEntity, ContainerEntity } from '../types';

/**
 * Calculates the exact total seconds spent on a task based on its intervals.
 * If the task is currently 'In Progress' and has an open interval (no end),
 * it adds (nowMs - interval.start).
 */
export function computeTaskTimeSpent(task: TaskEntity, nowMs: number = Date.now()): number {
  if (!task.intervals || task.intervals.length === 0) {
    return 0;
  }

  let totalMs = 0;
  for (const interval of task.intervals) {
    if (typeof interval.end === 'number') {
      totalMs += Math.max(0, interval.end - interval.start);
    } else if (task.state === 'In Progress' && !task.isDeleted) {
      totalMs += Math.max(0, nowMs - interval.start);
    }
  }

  return Math.floor(totalMs / 1000);
}

/**
 * Computes delay status for a task:
 * - isDelayed: true if time spent exceeds allocated time
 * - delaySeconds: how many seconds overdue
 * - remainingSeconds: how many allocated seconds remain (if not delayed)
 * - progressPercentage: spent / allocated * 100
 */
export function computeTaskDelay(task: TaskEntity, nowMs: number = Date.now()): {
  timeSpentSeconds: number;
  allocatedSeconds: number;
  isDelayed: boolean;
  delaySeconds: number;
  remainingSeconds: number;
  progressPercentage: number;
} {
  const timeSpentSeconds = computeTaskTimeSpent(task, nowMs);
  const allocatedSeconds = Math.max(0, (task.allocatedMinutes || 0) * 60);

  const isDelayed = allocatedSeconds > 0 && timeSpentSeconds > allocatedSeconds;
  const delaySeconds = isDelayed ? timeSpentSeconds - allocatedSeconds : 0;
  const remainingSeconds = Math.max(0, allocatedSeconds - timeSpentSeconds);
  const progressPercentage =
    allocatedSeconds > 0
      ? Math.min(200, (timeSpentSeconds / allocatedSeconds) * 100)
      : timeSpentSeconds > 0
      ? 100
      : 0;

  return {
    timeSpentSeconds,
    allocatedSeconds,
    isDelayed,
    delaySeconds,
    remainingSeconds,
    progressPercentage,
  };
}

/**
 * Formats seconds into digital stopwatch format: "HH:MM:SS" (00:00:00)
 */
export function formatStopwatch(totalSeconds: number): string {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSec / 3600);
  const minutes = Math.floor((safeSec % 3600) / 60);
  const seconds = safeSec % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  return `${hh}:${mm}:${ss}`;
}

/**
 * Formats time at the TASK level with seconds included, without leading zero noise:
 * - 0h 0m 45s -> "45s"
 * - 0h 12m 57s -> "12m 57s"
 * - 1h 3m 5s   -> "1h 3m 5s"
 */
export function formatTaskDuration(totalSeconds: number): string {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSec / 3600);
  const minutes = Math.floor((safeSec % 3600) / 60);
  const seconds = safeSec % 60;

  if (hours === 0 && minutes === 0) {
    return `${seconds}s`;
  }
  if (hours === 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${hours}h ${minutes}m ${seconds}s`;
}

/**
 * Formats total minutes into clean duration without leading zeros:
 * - 4 hours 3 mins  -> "4h 3m"
 * - 2 hours 45 mins -> "2h 45m"
 * - 11 hours 9 mins -> "11h 9m"
 * - 10 mins         -> "10m"
 * - 1 hour 0 mins   -> "1h 0m"
 * - 0 mins          -> "0m"
 */
export function formatMinutes(totalMinutes: number): string {
  const safeMin = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(safeMin / 60);
  const minutes = safeMin % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }
  return `${hours}h ${minutes}m`;
}

/**
 * Formats time at the CONTAINER level without seconds (noise reduction):
 * Uses the same zero-noise format as formatMinutes:
 * - 0 hours -> "${minutes}m" (e.g. "35m", "0m")
 * - >0 hours -> "${hours}h ${minutes}m" (e.g. "2h 45m", "1h 0m", "4h 3m")
 */
export function formatContainerDuration(totalSeconds: number): string {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  const totalMinutes = Math.floor(safeSec / 60);
  return formatMinutes(totalMinutes);
}

/**
 * Generic duration formatter for backwards compatibility
 */
export function formatDuration(totalSeconds: number, includeSeconds = true): string {
  if (includeSeconds) {
    return formatTaskDuration(totalSeconds);
  }
  return formatContainerDuration(totalSeconds);
}

/**
 * Formats a timestamp into clean date and time string
 */
export function formatDateTime(isoOrMs: string | number): string {
  const date = typeof isoOrMs === 'string' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Formats a timestamp into relative or compact time string: "12:45:00 PM"
 */
export function formatTimeOnly(isoOrMs: string | number): string {
  const date = typeof isoOrMs === 'string' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Calculates the Estimated Completion Date (ETA) for a goal/folder based on:
 * ETA (date) = (accurate remaining minutes) / (daily hours target)
 *
 * @param totalAllocatedMinutes Sum of all action allocated minutes
 * @param totalTimeSpentSeconds Total seconds recorded across actions
 * @param totalDelaySeconds Total delay seconds accrued
 * @param dailyTargetMinutes Target velocity in minutes per day (optional)
 * @param totalTasks Total number of actions under this goal
 * @param completedTasks Number of completed actions
 * @param accurateRemainingMinutes Exact sum of remaining estimates across incomplete actions (avoids phantom time)
 */
export function calculateGoalETA(
  totalAllocatedMinutes: number,
  totalTimeSpentSeconds: number,
  totalDelaySeconds: number,
  dailyTargetMinutes?: number,
  totalTasks: number = 0,
  completedTasks: number = 0,
  accurateRemainingMinutes?: number
): {
  isTargetSet: boolean;
  daysNeeded: number;
  remainingMinutes: number;
  etaDate: Date | null;
  formattedNumericDate: string; // e.g. "12 11 2026"
  formattedDisplayDate: string; // e.g. "12 Nov 2026"
  isCompleted: boolean;
  daysRemainingLabel: string;   // e.g. "Today", "1 day remaining", "3 days remaining"
  hasNoActions: boolean;
} {
  const isTargetSet = typeof dailyTargetMinutes === 'number' && dailyTargetMinutes > 0;
  const isCompleted = totalTasks > 0 && completedTasks === totalTasks;
  const hasNoActions = totalTasks === 0 || totalAllocatedMinutes === 0;

  // Accurate remaining minutes:
  // If accurateRemainingMinutes is passed from getContainerMetrics, use it.
  // Otherwise fall back to (totalAllocated - spent + delay).
  let remainingMinutes = 0;
  if (!isCompleted) {
    if (typeof accurateRemainingMinutes === 'number') {
      remainingMinutes = Math.max(0, accurateRemainingMinutes);
    } else {
      const spentMinutes = totalTimeSpentSeconds / 60;
      const delayMinutes = totalDelaySeconds / 60;
      remainingMinutes = Math.max(0, totalAllocatedMinutes - spentMinutes + delayMinutes);
    }
  }

  if (isCompleted) {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = String(today.getFullYear());
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthStr = monthNames[today.getMonth()] || mm;

    return {
      isTargetSet,
      daysNeeded: 0,
      remainingMinutes: 0,
      etaDate: today,
      formattedNumericDate: `${dd} ${mm} ${yyyy}`,
      formattedDisplayDate: `${dd} ${monthStr} ${yyyy}`,
      isCompleted: true,
      daysRemainingLabel: 'Goal Completed',
      hasNoActions: false,
    };
  }

  if (!isTargetSet) {
    return {
      isTargetSet: false,
      daysNeeded: 0,
      remainingMinutes,
      etaDate: null,
      formattedNumericDate: '',
      formattedDisplayDate: '',
      isCompleted: false,
      daysRemainingLabel: '',
      hasNoActions,
    };
  }

  if (hasNoActions) {
    return {
      isTargetSet: true,
      daysNeeded: 0,
      remainingMinutes: 0,
      etaDate: null,
      formattedNumericDate: '',
      formattedDisplayDate: '—',
      isCompleted: false,
      daysRemainingLabel: totalTasks === 0 ? 'No actions added' : 'No time allocated',
      hasNoActions: true,
    };
  }

  // Fractional days of work needed based on daily velocity
  const fractionalDaysNeeded = dailyTargetMinutes > 0 ? remainingMinutes / dailyTargetMinutes : 0;

  // Day projection:
  // If remaining work can be finished within 1 day's target (fractionalDaysNeeded <= 1),
  // it completes TODAY (daysToAdd = 0).
  // If it requires > 1 day, Day 1 is today, Day 2 is tomorrow (daysToAdd = 1), etc.
  const daysToAdd = Math.max(0, Math.ceil(fractionalDaysNeeded) - 1);

  const eta = new Date();
  eta.setDate(eta.getDate() + daysToAdd);

  const dd = String(eta.getDate()).padStart(2, '0');
  const mm = String(eta.getMonth() + 1).padStart(2, '0');
  const yyyy = String(eta.getFullYear());
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthStr = monthNames[eta.getMonth()] || mm;

  const daysRemainingLabel =
    daysToAdd === 0
      ? 'Today'
      : daysToAdd === 1
      ? '1 day remaining'
      : `${daysToAdd} days remaining`;

  return {
    isTargetSet: true,
    daysNeeded: daysToAdd,
    remainingMinutes,
    etaDate: eta,
    formattedNumericDate: `${dd} ${mm} ${yyyy}`,
    formattedDisplayDate: `${dd} ${monthStr} ${yyyy}`,
    isCompleted: false,
    daysRemainingLabel,
    hasNoActions: false,
  };
}

/**
 * Resolves effective velocity for a container:
 * Checks container itself first. If not set, walks up parent chain until finding an ancestor with velocity.
 */
export function getEffectiveVelocity(
  containerId: string,
  containers: Record<string, ContainerEntity>
): {
  dailyTargetMinutes: number;
  isInherited: boolean;
  sourceContainerId: string | null;
  sourceContainerTitle?: string;
} {
  const current = containers[containerId];
  if (!current) {
    return { dailyTargetMinutes: 0, isInherited: false, sourceContainerId: null };
  }

  // Directly set on this container
  if (typeof current.dailyTargetMinutes === 'number' && current.dailyTargetMinutes > 0) {
    return {
      dailyTargetMinutes: current.dailyTargetMinutes,
      isInherited: false,
      sourceContainerId: current.id,
      sourceContainerTitle: current.title,
    };
  }

  // Walk up ancestor chain
  let parentId = current.parentId;
  while (parentId && containers[parentId]) {
    const parent = containers[parentId];
    if (typeof parent.dailyTargetMinutes === 'number' && parent.dailyTargetMinutes > 0) {
      return {
        dailyTargetMinutes: parent.dailyTargetMinutes,
        isInherited: true,
        sourceContainerId: parent.id,
        sourceContainerTitle: parent.title,
      };
    }
    parentId = parent.parentId;
  }

  return { dailyTargetMinutes: 0, isInherited: false, sourceContainerId: null };
}

/**
 * Calculates hierarchical ETA for a container taking into account:
 * 1. Velocity inheritance (subgoals without velocity inherit from ancestor)
 * 2. Multi-stream execution (subgoals with custom velocity run on their own stream;
 *    parent completion date is the max of all stream dates)
 */
export function calculateHierarchicalGoalETA(
  container: ContainerEntity,
  containers: Record<string, ContainerEntity>,
  tasks: Record<string, TaskEntity>,
  nowMs: number = Date.now()
): {
  isTargetSet: boolean;
  isInherited: boolean;
  sourceContainerTitle?: string;
  effectiveDailyTargetMinutes: number;
  daysNeeded: number;
  remainingMinutes: number;
  etaDate: Date | null;
  formattedNumericDate: string;
  formattedDisplayDate: string;
  isCompleted: boolean;
  daysRemainingLabel: string;
  hasNoActions: boolean;
} {
  const effVel = getEffectiveVelocity(container.id, containers);

  // Helper to gather all non-deleted descendant containers
  const getDescendantContainerIds = (rootId: string): string[] => {
    const ids: string[] = [rootId];
    const queue = [rootId];
    while (queue.length > 0) {
      const curId = queue.shift()!;
      for (const c of Object.values(containers)) {
        if (c.parentId === curId && !c.isDeleted) {
          ids.push(c.id);
          queue.push(c.id);
        }
      }
    }
    return ids;
  };

  const descendantIds = new Set(getDescendantContainerIds(container.id));
  const descTasks = Object.values(tasks).filter(
    (t) => t.parentId && descendantIds.has(t.parentId) && !t.isDeleted
  );

  const totalTasks = descTasks.length;
  const completedTasks = descTasks.filter((t) => t.state === 'Completed').length;
  const isCompleted = totalTasks > 0 && completedTasks === totalTasks;

  const totalAllocatedMinutes = descTasks.reduce(
    (acc, t) => acc + (t.allocatedMinutes || 0),
    0
  );

  const hasNoActions = totalTasks === 0 || totalAllocatedMinutes === 0;

  if (isCompleted) {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = String(today.getFullYear());
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthStr = monthNames[today.getMonth()] || mm;

    return {
      isTargetSet: effVel.dailyTargetMinutes > 0,
      isInherited: effVel.isInherited,
      sourceContainerTitle: effVel.sourceContainerTitle,
      effectiveDailyTargetMinutes: effVel.dailyTargetMinutes,
      daysNeeded: 0,
      remainingMinutes: 0,
      etaDate: today,
      formattedNumericDate: `${dd} ${mm} ${yyyy}`,
      formattedDisplayDate: `${dd} ${monthStr} ${yyyy}`,
      isCompleted: true,
      daysRemainingLabel: 'Goal Completed',
      hasNoActions: false,
    };
  }

  if (effVel.dailyTargetMinutes <= 0) {
    return {
      isTargetSet: false,
      isInherited: false,
      sourceContainerTitle: undefined,
      effectiveDailyTargetMinutes: 0,
      daysNeeded: 0,
      remainingMinutes: 0,
      etaDate: null,
      formattedNumericDate: '',
      formattedDisplayDate: '',
      isCompleted: false,
      daysRemainingLabel: '',
      hasNoActions,
    };
  }

  if (hasNoActions) {
    return {
      isTargetSet: true,
      isInherited: effVel.isInherited,
      sourceContainerTitle: effVel.sourceContainerTitle,
      effectiveDailyTargetMinutes: effVel.dailyTargetMinutes,
      daysNeeded: 0,
      remainingMinutes: 0,
      etaDate: null,
      formattedNumericDate: '',
      formattedDisplayDate: '—',
      isCompleted: false,
      daysRemainingLabel: totalTasks === 0 ? 'No actions added' : 'No time allocated',
      hasNoActions: true,
    };
  }

  // Partition incomplete tasks into velocity streams:
  // Stream 1: Container's own stream (tasks whose nearest velocity ancestor is container or higher)
  // Stream 2..N: Subgoal streams (tasks under a descendant container that has its own explicit velocity)
  let parentStreamRemainingMinutes = 0;
  const subgoalStreams: Record<string, { velocity: number; remainingMinutes: number }> = {};

  for (const t of descTasks) {
    if (t.state === 'Completed') continue;

    const delayInfo = computeTaskDelay(t, nowMs);
    const remMin = delayInfo.remainingSeconds / 60;
    if (remMin <= 0) continue;

    // Find the velocity source for this task's container
    let curContainerId: string | null = t.parentId;
    let streamOwnerId: string | null = null;
    let streamVelocity = 0;

    while (curContainerId && descendantIds.has(curContainerId)) {
      const targetContainer: ContainerEntity | undefined = containers[curContainerId];
      if (!targetContainer) break;
      if (typeof targetContainer.dailyTargetMinutes === 'number' && targetContainer.dailyTargetMinutes > 0) {
        streamOwnerId = targetContainer.id;
        streamVelocity = targetContainer.dailyTargetMinutes;
        break;
      }
      if (curContainerId === container.id) break;
      curContainerId = targetContainer.parentId;
    }

    if (streamOwnerId && streamOwnerId !== container.id) {
      // Belongs to a subgoal with its own custom velocity
      if (!subgoalStreams[streamOwnerId]) {
        subgoalStreams[streamOwnerId] = { velocity: streamVelocity, remainingMinutes: 0 };
      }
      subgoalStreams[streamOwnerId].remainingMinutes += remMin;
    } else {
      // Inherits this container's velocity
      parentStreamRemainingMinutes += remMin;
    }
  }

  // Total remaining minutes across all streams
  let totalRemainingMinutes = parentStreamRemainingMinutes;
  for (const s of Object.values(subgoalStreams)) {
    totalRemainingMinutes += s.remainingMinutes;
  }

  // Calculate completion date for each stream, taking the latest (critical path)
  let maxDaysToAdd = 0;

  // Stream for container's shared velocity
  if (parentStreamRemainingMinutes > 0) {
    const fracDays = parentStreamRemainingMinutes / effVel.dailyTargetMinutes;
    const daysToAdd = Math.max(0, Math.ceil(fracDays) - 1);
    if (daysToAdd > maxDaysToAdd) maxDaysToAdd = daysToAdd;
  }

  // Subgoal streams with their own velocity
  for (const s of Object.values(subgoalStreams)) {
    if (s.remainingMinutes > 0 && s.velocity > 0) {
      const fracDays = s.remainingMinutes / s.velocity;
      const daysToAdd = Math.max(0, Math.ceil(fracDays) - 1);
      if (daysToAdd > maxDaysToAdd) maxDaysToAdd = daysToAdd;
    }
  }

  const eta = new Date();
  eta.setDate(eta.getDate() + maxDaysToAdd);

  const dd = String(eta.getDate()).padStart(2, '0');
  const mm = String(eta.getMonth() + 1).padStart(2, '0');
  const yyyy = String(eta.getFullYear());
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthStr = monthNames[eta.getMonth()] || mm;

  const daysRemainingLabel =
    maxDaysToAdd === 0
      ? 'Today'
      : maxDaysToAdd === 1
      ? '1 day remaining'
      : `${maxDaysToAdd} days remaining`;

  return {
    isTargetSet: true,
    isInherited: effVel.isInherited,
    sourceContainerTitle: effVel.sourceContainerTitle,
    effectiveDailyTargetMinutes: effVel.dailyTargetMinutes,
    daysNeeded: maxDaysToAdd,
    remainingMinutes: totalRemainingMinutes,
    etaDate: eta,
    formattedNumericDate: `${dd} ${mm} ${yyyy}`,
    formattedDisplayDate: `${dd} ${monthStr} ${yyyy}`,
    isCompleted: false,
    daysRemainingLabel,
    hasNoActions: false,
  };
}
