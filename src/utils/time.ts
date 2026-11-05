import { TaskEntity } from '../types';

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
