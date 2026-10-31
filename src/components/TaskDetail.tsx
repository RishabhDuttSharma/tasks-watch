import React, { useState } from 'react';
import {
  Play,
  Pause,
  CheckCircle2,
  Clock,
  Calendar,
  AlertTriangle,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  FileText,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Circle,
} from 'lucide-react';
import { TaskEntity, TaskState } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatStopwatch,
  formatDuration,
  formatMinutes,
  computeTaskTimeSpent,
  computeTaskDelay,
  formatDateTime,
  formatTimeOnly,
} from '../utils/time';

interface TaskDetailProps {
  task: TaskEntity;
}

export const TaskDetail: React.FC<TaskDetailProps> = ({ task }) => {
  const {
    updateTask,
    setTaskState,
    setDeleteConfirm,
    addNote,
    updateNote,
    deleteNote,
    now,
  } = useWorkspace();

  // Title & description inline editing
  const [isEditingHeader, setIsEditingHeader] = useState(false);
  const [editedTitle, setEditedTitle] = useState(task.title);
  const [editedDesc, setEditedDesc] = useState(task.description);

  // Allocated time inline editing (hours and minutes)
  const [isEditingAllocation, setIsEditingAllocation] = useState(false);
  const initialHours = Math.floor((task.allocatedMinutes || 0) / 60);
  const initialMins = (task.allocatedMinutes || 0) % 60;
  const [allocHours, setAllocHours] = useState(initialHours);
  const [allocMins, setAllocMins] = useState(initialMins);

  // Schedule dates editing
  const [isEditingSchedule, setIsEditingSchedule] = useState(false);
  const [scheduledStart, setScheduledStart] = useState(task.scheduledStart || '');
  const [scheduledEnd, setScheduledEnd] = useState(task.scheduledEnd || '');

  // Notes state
  const [newNoteContent, setNewNoteContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteContent, setEditingNoteContent] = useState('');
  const [notesSortOrder, setNotesSortOrder] = useState<'asc' | 'desc'>('asc'); // chronological

  // Show session logs drawer
  const [showSessionLogs, setShowSessionLogs] = useState(false);

  // Time calculations
  const delayInfo = computeTaskDelay(task, now);
  const isRunning = task.state === 'In Progress';

  const handleSaveHeader = () => {
    updateTask(task.id, {
      title: editedTitle.trim() || task.title,
      description: editedDesc.trim(),
    });
    setIsEditingHeader(false);
  };

  const handleSaveAllocation = () => {
    const totalMinutes = Math.max(1, allocHours * 60 + allocMins);
    updateTask(task.id, { allocatedMinutes: totalMinutes });
    setIsEditingAllocation(false);
  };

  const handleSaveSchedule = () => {
    updateTask(task.id, {
      scheduledStart: scheduledStart || undefined,
      scheduledEnd: scheduledEnd || undefined,
    });
    setIsEditingSchedule(false);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteContent.trim()) return;
    addNote(task.id, newNoteContent);
    setNewNoteContent('');
  };

  const handleSaveNoteEdit = (noteId: string) => {
    if (!editingNoteContent.trim()) return;
    updateNote(task.id, noteId, editingNoteContent);
    setEditingNoteId(null);
    setEditingNoteContent('');
  };

  // Sort notes chronologically
  const sortedNotes = [...(task.notes || [])].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return notesSortOrder === 'asc' ? timeA - timeB : timeB - timeA;
  });

  return (
    <div className="flex-1 h-full overflow-y-auto p-6 md:p-8 space-y-6">
      {/* 1. Header: Full-Width Title & Description (Row 1) + Workflow State (Row 2) */}
      <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-6 shadow-sm space-y-5">
        {/* Row 1: Full-Width Title & Description */}
        <div>
          {isEditingHeader ? (
            <div className="space-y-3">
              <input
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                className="w-full bg-slate-950 border border-blue-500 rounded-lg px-3 py-2 text-xl font-bold text-slate-100 focus:outline-hidden"
                autoFocus
              />
              <textarea
                value={editedDesc}
                onChange={(e) => setEditedDesc(e.target.value)}
                placeholder="Task details and expectations..."
                rows={2}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-300 focus:outline-hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSaveHeader}
                  className="flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
                <button
                  onClick={() => {
                    setEditedTitle(task.title);
                    setEditedDesc(task.description);
                    setIsEditingHeader(false);
                  }}
                  className="px-3 py-1.5 rounded bg-slate-800 text-slate-400 text-xs hover:bg-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-100 leading-snug">
                    {task.title}
                  </h1>
                  <button
                    onClick={() => setIsEditingHeader(true)}
                    className="p-1 rounded text-slate-500 hover:text-slate-300 transition shrink-0"
                    title="Edit task title and description"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {task.description ? (
                  <p className="text-xs text-slate-400 leading-relaxed max-w-4xl">
                    {task.description}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 italic">
                    No description added yet.
                  </p>
                )}
              </div>

              {/* Action button */}
              <button
                onClick={() => setDeleteConfirm({ entity: task, type: 'task' })}
                className="p-2 rounded-lg bg-slate-800/80 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-800 transition shrink-0"
                title="Delete task"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Row 2: Dedicated Workflow State Row */}
        <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 font-medium">Workflow State:</span>
            <div className="flex items-center p-1 bg-slate-950 border border-slate-800 rounded-lg gap-1">
              {(['Draft', 'Ready', 'In Progress', 'Paused', 'Completed'] as TaskState[]).map(
                (st) => {
                  const isActive = task.state === st;
                  const activeColor = {
                    'In Progress': 'bg-blue-600 text-white shadow-xs',
                    'Completed': 'bg-emerald-600 text-white shadow-xs',
                    'Paused': 'bg-amber-600 text-white shadow-xs',
                    'Ready': 'bg-indigo-600 text-white shadow-xs',
                    'Draft': 'bg-slate-700 text-slate-200 shadow-xs',
                  }[st];

                  return (
                    <button
                      key={st}
                      onClick={() => setTaskState(task.id, st)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
                        isActive
                          ? activeColor
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                      }`}
                    >
                      {st}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* Quick Contextual Status Hint */}
          <div className="text-xs text-slate-500">
            {task.state === 'In Progress' && (
              <span className="text-blue-400 font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                Active timer is running
              </span>
            )}
            {task.state === 'Paused' && (
              <span className="text-amber-400/90 font-medium">
                Work paused · Resume anytime to restart timer
              </span>
            )}
            {task.state === 'Ready' && (
              <span className="text-indigo-400/90 font-medium">
                Ready to be worked on
              </span>
            )}
            {task.state === 'Completed' && (
              <span className="text-emerald-400/90 font-medium">
                Task concluded
              </span>
            )}
            {task.state === 'Draft' && (
              <span className="text-slate-500">
                Drafting task details
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. Main Live Stopwatch & Progress Card */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Digital Timer Display */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
              <Clock className="w-4 h-4 text-blue-400" />
              <span>TIME SPENT (LIVE TRACKER)</span>
              {isRunning && (
                <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[10px] animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  Clock Running
                </span>
              )}
            </div>

            {/* Stopwatch Big Monospace Digits */}
            <div className="text-4xl md:text-6xl font-bold font-mono tabular-nums tracking-tight text-slate-100 flex items-center gap-3">
              <span>{formatStopwatch(delayInfo.timeSpentSeconds)}</span>
              {isRunning && (
                <span className="w-3 h-3 rounded-full bg-blue-500 animate-ping inline-block" />
              )}
            </div>

            <div className="text-xs text-slate-400">
              Allocated: <span className="font-mono font-medium text-slate-300">{task.allocatedMinutes}m</span> ({formatMinutes(task.allocatedMinutes)})
            </div>
          </div>

          {/* Large Action Controls (Start / Pause / Complete) */}
          <div className="flex flex-wrap items-center gap-3">
            {isRunning ? (
              <button
                onClick={() => setTaskState(task.id, 'Paused')}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition shadow-lg shadow-amber-500/20"
              >
                <Pause className="w-5 h-5 fill-slate-950" />
                <span>Pause Work</span>
              </button>
            ) : task.state !== 'Completed' ? (
              <button
                onClick={() => setTaskState(task.id, 'In Progress')}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition shadow-lg shadow-blue-600/30"
              >
                <Play className="w-5 h-5 fill-white" />
                <span>{task.intervals.length > 0 ? 'Resume Work' : 'Start Working'}</span>
              </button>
            ) : null}

            {task.state !== 'Completed' ? (
              <button
                onClick={() => setTaskState(task.id, 'Completed')}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/40 font-semibold text-sm transition"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>Mark Completed</span>
              </button>
            ) : (
              <button
                onClick={() => setTaskState(task.id, 'Ready')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Re-open Task</span>
              </button>
            )}
          </div>
        </div>

        {/* Time Progress Bar */}
        <div className="mt-6 pt-6 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="text-slate-400">
              Progress: {Math.round(delayInfo.progressPercentage)}% of estimate
            </span>

            {/* Delay or on-track color badge */}
            {delayInfo.isDelayed ? (
              <span className="font-semibold text-red-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Delayed by +{formatDuration(delayInfo.delaySeconds)}
              </span>
            ) : task.state === 'Completed' ? (
              <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Completed On Time
              </span>
            ) : (
              <span className="text-slate-400">
                {formatDuration(delayInfo.remainingSeconds)} remaining before delay
              </span>
            )}
          </div>

          <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                delayInfo.isDelayed
                  ? 'bg-linear-to-r from-amber-500 to-red-500'
                  : 'bg-linear-to-r from-blue-500 to-emerald-400'
              }`}
              style={{
                width: `${Math.min(100, delayInfo.progressPercentage)}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* 3. Metrics & Time Settings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Allocated / Estimated Time Editor */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-400" />
              <span>Allocated / Estimated Time</span>
            </span>
            {!isEditingAllocation ? (
              <button
                onClick={() => setIsEditingAllocation(true)}
                className="text-xs text-blue-400 hover:text-blue-300 font-medium"
              >
                Change
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleSaveAllocation}
                  className="p-1 rounded bg-blue-600 text-white hover:bg-blue-500"
                  title="Save allocation"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setIsEditingAllocation(false)}
                  className="p-1 rounded bg-slate-800 text-slate-400 hover:bg-slate-700"
                  title="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {isEditingAllocation ? (
            <div className="flex items-center gap-3 pt-1">
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={allocHours}
                  onChange={(e) => setAllocHours(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-16 bg-slate-950 border border-slate-800 rounded-lg p-2 text-center text-sm font-mono font-bold text-slate-100"
                />
                <span className="text-xs text-slate-400">hours</span>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={allocMins}
                  onChange={(e) => setAllocMins(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-16 bg-slate-950 border border-slate-800 rounded-lg p-2 text-center text-sm font-mono font-bold text-slate-100"
                />
                <span className="text-xs text-slate-400">mins</span>
              </div>
            </div>
          ) : (
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-100">
                {formatMinutes(task.allocatedMinutes)}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                ({task.allocatedMinutes} total mins)
              </span>
            </div>
          )}

          <p className="text-[11px] text-slate-400 leading-normal">
            Changes to allocated time automatically propagate up to all parent folders and the root overview.
          </p>
        </div>

        {/* Schedule & Timestamps */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span>Schedule (Optional Start &amp; End)</span>
            </span>
            {!isEditingSchedule ? (
              <button
                onClick={() => setIsEditingSchedule(true)}
                className="text-xs text-blue-400 hover:text-blue-300 font-medium"
              >
                Edit
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleSaveSchedule}
                  className="p-1 rounded bg-blue-600 text-white hover:bg-blue-500"
                  title="Save schedule"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setIsEditingSchedule(false)}
                  className="p-1 rounded bg-slate-800 text-slate-400 hover:bg-slate-700"
                  title="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {isEditingSchedule ? (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 w-16">Start:</span>
                <input
                  type="datetime-local"
                  value={scheduledStart}
                  onChange={(e) => setScheduledStart(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-md px-2 py-1 text-slate-200 text-xs flex-1"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 w-16">End:</span>
                <input
                  type="datetime-local"
                  value={scheduledEnd}
                  onChange={(e) => setScheduledEnd(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-md px-2 py-1 text-slate-200 text-xs flex-1"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Scheduled Start:</span>
                <span className="font-mono text-slate-200">
                  {task.scheduledStart ? formatDateTime(task.scheduledStart) : 'Not set'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Scheduled End:</span>
                <span className="font-mono text-slate-200">
                  {task.scheduledEnd ? formatDateTime(task.scheduledEnd) : 'Not set'}
                </span>
              </div>
            </div>
          )}

          {/* Session Intervals Drawer Button */}
          <div className="pt-2 border-t border-slate-800/80">
            <button
              onClick={() => setShowSessionLogs(!showSessionLogs)}
              className="text-xs text-blue-400 hover:text-blue-300 flex items-center justify-between w-full"
            >
              <span>Work Session Intervals ({task.intervals.length})</span>
              {showSessionLogs ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 4. Session Logs Drawer (Read-only immutable time evidence) */}
      {showSessionLogs && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-800">
            <span className="font-semibold text-slate-300">Recorded Work Intervals</span>
            <span className="italic text-[11px]">Time spent is strictly computed from these active windows</span>
          </div>

          {task.intervals.length === 0 ? (
            <div className="text-xs text-slate-500 py-3 text-center">
              No recorded intervals yet. Click "Start Working" above to begin your first session.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {task.intervals.map((interval, index) => {
                const isCurrentActive = typeof interval.end !== 'number';
                const duration = isCurrentActive
                  ? Math.floor((now - interval.start) / 1000)
                  : Math.floor(((interval.end || interval.start) - interval.start) / 1000);

                return (
                  <div
                    key={index}
                    className="flex items-center justify-between text-xs font-mono tabular-nums p-2 rounded bg-slate-900/60 border border-slate-800/60"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 text-[10px]">#{index + 1}</span>
                      <span className="text-slate-300">{formatTimeOnly(interval.start)}</span>
                      <span className="text-slate-500">&rarr;</span>
                      <span className={isCurrentActive ? 'text-blue-400 font-semibold' : 'text-slate-300'}>
                        {isCurrentActive ? 'Running Now' : formatTimeOnly(interval.end!)}
                      </span>
                    </div>

                    <span className="font-semibold text-slate-200">
                      {formatDuration(duration)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. Chronological Notes Timeline */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-200">
              Chronological Notes ({task.notes?.length || 0})
            </h2>
          </div>

          {/* Chronological order toggle */}
          {task.notes && task.notes.length > 1 && (
            <button
              onClick={() => setNotesSortOrder(notesSortOrder === 'asc' ? 'desc' : 'asc')}
              className="text-xs text-slate-400 hover:text-slate-200 transition"
            >
              Order: {notesSortOrder === 'asc' ? 'Oldest first' : 'Newest first'}
            </button>
          )}
        </div>

        {/* Note Composer */}
        <form onSubmit={handleAddNote} className="space-y-2">
          <textarea
            value={newNoteContent}
            onChange={(e) => setNewNoteContent(e.target.value)}
            placeholder="Log thoughts, updates, blockers, or milestones as you work..."
            rows={2}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 transition resize-y"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!newNoteContent.trim()}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-medium transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Note</span>
            </button>
          </div>
        </form>

        {/* Notes Feed */}
        {sortedNotes.length === 0 ? (
          <div className="text-center py-6 border border-dashed border-slate-800 rounded-lg text-slate-500 text-xs">
            No notes logged yet. Record progress or thoughts above while working.
          </div>
        ) : (
          <div className="space-y-3 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800/80">
            {sortedNotes.map((note) => {
              const isEditing = editingNoteId === note.id;

              return (
                <div key={note.id} className="relative pl-8 text-xs group">
                  {/* Timeline bullet */}
                  <div className="absolute left-2.5 top-2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-blue-500 border-2 border-slate-900" />

                  <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-2 transition group-hover:border-slate-700">
                    <div className="flex items-center justify-between text-slate-400 text-[11px]">
                      <span className="font-mono">
                        {formatDateTime(note.createdAt)}
                        {note.updatedAt !== note.createdAt && ' (edited)'}
                      </span>

                      {/* Edit & Delete Note controls */}
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        {!isEditing && (
                          <button
                            onClick={() => {
                              setEditingNoteId(note.id);
                              setEditingNoteContent(note.content);
                            }}
                            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200"
                            title="Edit note"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (window.confirm('Delete this note?')) {
                              deleteNote(task.id, note.id);
                            }
                          }}
                          className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                          title="Delete note"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          value={editingNoteContent}
                          onChange={(e) => setEditingNoteContent(e.target.value)}
                          rows={2}
                          className="w-full bg-slate-900 border border-blue-500 rounded p-2 text-xs text-slate-200 focus:outline-hidden"
                          autoFocus
                        />
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleSaveNoteEdit(note.id)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                          >
                            <Check className="w-3 h-3" />
                            <span>Save</span>
                          </button>
                          <button
                            onClick={() => setEditingNoteId(null)}
                            className="px-2.5 py-1 rounded bg-slate-800 text-slate-400 text-xs hover:bg-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {note.content}
                      </p>
                    )}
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
