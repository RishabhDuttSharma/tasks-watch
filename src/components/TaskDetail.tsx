import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  FileText,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Sparkles,
  Copy,
} from 'lucide-react';
import { TaskEntity, TaskState, MediaAttachment } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import { MediaGallery } from './MediaGallery';
import { compressImageToWebP, saveMediaBlob } from '../utils/mediaStorage';
import {
  formatStopwatch,
  formatTaskDuration,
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
    cloneTask,
    setTaskState,
    softDeleteTask,
    restoreTask,
    permanentDeleteTask,
    addNote,
    updateNote,
    deleteNote,
    restoreNote,
    permanentDeleteNote,
    addAttachmentToTask,
    removeAttachmentFromTask,
    addAttachmentToNote,
    removeAttachmentFromNote,
    now,
  } = useWorkspace();

  // Title & description inline click-to-edit
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [editedTitle, setEditedTitle] = useState(task.title);
  const [editedDesc, setEditedDesc] = useState(task.description);
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Allocated time editing (hours and minutes)
  const initialHours = Math.floor((task.allocatedMinutes || 0) / 60);
  const initialMins = (task.allocatedMinutes || 0) % 60;
  const [allocHours, setAllocHours] = useState(initialHours);
  const [allocMins, setAllocMins] = useState(initialMins);
  const [isEditingAllocation, setIsEditingAllocation] = useState(false);

  // Notes state
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteAttachments, setNewNoteAttachments] = useState<MediaAttachment[]>([]);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteContent, setEditingNoteContent] = useState('');
  const [editingNoteAttachments, setEditingNoteAttachments] = useState<MediaAttachment[]>([]);
  const [notesSortOrder, setNotesSortOrder] = useState<'asc' | 'desc'>('asc');

  // Clipboard Paste handler for task description
  const handlePasteImageToTask = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          try {
            const { blob, width, height, name } = await compressImageToWebP(file);
            const mediaId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
            await saveMediaBlob(mediaId, blob, name, blob.type || 'image/webp');
            const url = URL.createObjectURL(blob);
            addAttachmentToTask(task.id, {
              id: mediaId,
              name: name || 'Pasted screenshot',
              mimeType: blob.type || 'image/webp',
              size: blob.size,
              createdAt: new Date().toISOString(),
              width,
              height,
              url,
            });
          } catch (err) {
            console.error('Failed to paste image:', err);
          }
        }
      }
    }
  };

  // Clipboard Paste handler for notes
  const handlePasteImageToNote = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          try {
            const { blob, width, height, name } = await compressImageToWebP(file);
            const mediaId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
            await saveMediaBlob(mediaId, blob, name, blob.type || 'image/webp');
            const url = URL.createObjectURL(blob);
            setNewNoteAttachments((prev) => [
              ...prev,
              {
                id: mediaId,
                name: name || 'Pasted screenshot',
                mimeType: blob.type || 'image/webp',
                size: blob.size,
                createdAt: new Date().toISOString(),
                width,
                height,
                url,
              },
            ]);
          } catch (err) {
            console.error('Failed to paste note image:', err);
          }
        }
      }
    }
  };

  // Show session logs drawer
  const [showSessionLogs, setShowSessionLogs] = useState(false);

  // Validation: Action title must not be empty
  const isTitleValid = editedTitle.trim().length > 0;

  // Clean state reset whenever task changes and auto-focus title for drafts
  useEffect(() => {
    setIsEditingTitle(false);
    setIsEditingDesc(false);
    setEditedTitle(task.title);
    setEditedDesc(task.description);
    const h = Math.floor((task.allocatedMinutes || 0) / 60);
    const m = (task.allocatedMinutes || 0) % 60;
    setAllocHours(h);
    setAllocMins(m);
    setIsEditingAllocation(false);
    setNewNoteContent('');
    setEditingNoteId(null);
    setEditingNoteContent('');
    setEditingNoteAttachments([]);

    // Immediately move cursor to title input for newly created draft items
    if (task.state === 'Draft' && !task.isDeleted) {
      setTimeout(() => {
        titleInputRef.current?.focus();
      }, 50);
    }
  }, [
    task.id,
    task.state,
    task.title,
    task.description,
    task.allocatedMinutes,
    task.isDeleted,
  ]);

  // Time calculations
  const delayInfo = computeTaskDelay(task, now);
  const isRunning = task.state === 'In Progress' && !task.isDeleted;

  const handleSaveAllocation = () => {
    const totalMinutes = Math.max(0, allocHours * 60 + allocMins);
    updateTask(task.id, { allocatedMinutes: totalMinutes });
    setIsEditingAllocation(false);
  };

  // Workflow State Transition: Save Draft -> Ready
  const handleSaveAndMarkReady = () => {
    if (!editedTitle.trim()) return;
    const totalMinutes = Math.max(0, allocHours * 60 + allocMins);
    updateTask(task.id, {
      title: editedTitle.trim(),
      description: editedDesc.trim(),
      allocatedMinutes: totalMinutes,
    });
    setIsEditingAllocation(false);
    setTaskState(task.id, 'Ready');
  };

  const handleSaveDraft = () => {
    if (!editedTitle.trim()) return;
    const totalMinutes = Math.max(0, allocHours * 60 + allocMins);
    updateTask(task.id, {
      title: editedTitle.trim(),
      description: editedDesc.trim(),
      allocatedMinutes: totalMinutes,
    });
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteContent.trim() && newNoteAttachments.length === 0) return;
    addNote(task.id, newNoteContent, newNoteAttachments);
    setNewNoteContent('');
    setNewNoteAttachments([]);
  };

  const handleSaveNoteEdit = (noteId: string) => {
    // A note without text and image should not exist
    if (!editingNoteContent.trim() && editingNoteAttachments.length === 0) return;
    updateNote(task.id, noteId, editingNoteContent.trim(), editingNoteAttachments);
    setEditingNoteId(null);
    setEditingNoteContent('');
    setEditingNoteAttachments([]);
  };

  const sortedNotes = [...(task.notes || [])].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return notesSortOrder === 'asc' ? timeA - timeB : timeB - timeA;
  });

  return (
    <div className="flex-1 h-full overflow-y-auto p-6 md:p-8 space-y-6">
      {/* =========================================================================
          MODE 1: DRAFT CREATION / CONFIGURATION CARD
          Allocated time is right near Title & Description, not buried at bottom!
         ========================================================================= */}
      {task.state === 'Draft' && !task.isDeleted ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 md:p-7 shadow-sm space-y-6">
          {/* Top header row: Badge & Toolbar */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                <FileText className="w-4 h-4" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Draft Action
                  </span>
                  <span className="text-[11px] text-slate-500">· Configure &amp; Mark Ready</span>
                </div>
                <p className="text-xs text-slate-400">
                  Set action title, description, and allocated time benchmark.
                </p>
              </div>
            </div>

            {/* Action Toolbar: Draft cannot be cloned; delete is direct single-click */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => permanentDeleteTask(task.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-800 transition text-xs font-medium"
                title="Delete this draft"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>

          {/* Core Data Form */}
          <div className="space-y-4">
            {/* 1. Action Title */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Action Title <span className="text-amber-400">*</span>
                </label>
                {!isTitleValid && (
                  <span className="text-[11px] text-amber-400/90 font-medium flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    Required to save
                  </span>
                )}
              </div>
              <input
                ref={titleInputRef}
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                placeholder="What action needs to be completed? (required)"
                className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-lg font-bold text-slate-100 focus:outline-hidden transition shadow-inner"
                autoFocus
              />
            </div>

            {/* 2. Action Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Description &amp; Acceptance Criteria (Optional)
              </label>
              <textarea
                value={editedDesc}
                onChange={(e) => setEditedDesc(e.target.value)}
                placeholder="Add context, specifications, requirements, or links..."
                rows={2}
                className="w-full bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl p-3 text-xs text-slate-200 focus:outline-hidden transition resize-y"
              />
            </div>

            {/* 3. ALLOCATED TIME: Positioned directly near title & description */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  <span>Allocated Time (Estimated Duration)</span>
                </label>
                <span className="text-[11px] text-slate-400">
                  Sets benchmark for delay detection &amp; progress rollups
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Hours & Minutes Stepper Inputs */}
                <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={allocHours || ''}
                      onChange={(e) => setAllocHours(Math.max(0, parseInt(e.target.value) || 0))}
                      placeholder="0"
                      className="w-14 bg-slate-900 border border-slate-700/80 rounded-lg p-1.5 text-center text-sm font-mono font-bold text-slate-100 focus:outline-hidden focus:border-blue-500"
                    />
                    <span className="text-xs text-slate-400 font-medium">h</span>
                  </div>

                  <span className="text-slate-600">:</span>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={allocMins || ''}
                      onChange={(e) => setAllocMins(Math.max(0, parseInt(e.target.value) || 0))}
                      placeholder="0"
                      className="w-14 bg-slate-900 border border-slate-700/80 rounded-lg p-1.5 text-center text-sm font-mono font-bold text-slate-100 focus:outline-hidden focus:border-blue-500"
                    />
                    <span className="text-xs text-slate-400 font-medium">m</span>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: '15m', h: 0, m: 15 },
                    { label: '30m', h: 0, m: 30 },
                    { label: '45m', h: 0, m: 45 },
                    { label: '1h 0m', h: 1, m: 0 },
                    { label: '2h 0m', h: 2, m: 0 },
                    { label: '4h 0m', h: 4, m: 0 },
                  ].map((preset) => {
                    const isSelected = allocHours === preset.h && allocMins === preset.m;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setAllocHours(preset.h);
                          setAllocMins(preset.m);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-medium transition border ${
                          isSelected
                            ? 'bg-blue-600/30 text-blue-300 border-blue-500/60 shadow-xs'
                            : 'bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Form Actions Footer */}
          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!isTitleValid}
                onClick={handleSaveAndMarkReady}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-xs transition ${
                  isTitleValid
                    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 cursor-pointer'
                    : 'bg-blue-600/40 text-blue-200/50 cursor-not-allowed shadow-none'
                }`}
                title={isTitleValid ? 'Save action and mark ready' : 'Title is required'}
              >
                <Check className="w-4 h-4" />
                <span>Save &amp; Mark Ready</span>
              </button>

              <button
                type="button"
                disabled={!isTitleValid}
                onClick={handleSaveDraft}
                className={`px-4 py-2.5 rounded-xl text-xs font-medium transition ${
                  isTitleValid
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer'
                    : 'bg-slate-800/40 text-slate-500 cursor-not-allowed'
                }`}
                title={isTitleValid ? 'Save draft changes' : 'Title is required'}
              >
                Save Draft
              </button>
            </div>

            <div className="flex items-center gap-3">
              {!isTitleValid && (
                <span className="text-[11px] text-amber-400/80 font-medium">
                  Please enter a title to enable saving.
                </span>
              )}

              <span className="text-[11px] text-slate-400">
                Total estimated duration:{' '}
                <strong className="font-mono text-slate-200">
                  {formatMinutes(allocHours * 60 + allocMins)}
                </strong>
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* =========================================================================
            MODE 2: ACTIVE WORK ITEM (Ready, In Progress, Paused, Completed, Deleted)
           ========================================================================= */
        <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-6 shadow-sm space-y-5">
          {/* Row 1: Stepper on Left and Action Toolbar on Right (single line, no wrapping) */}
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            {/* Workflow Stepper */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs font-medium">
              {/* Step 1: Draft */}
              <span
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 ${
                  task.state === 'Draft'
                    ? 'bg-slate-700 text-slate-100 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <FileText className="w-3 h-3" />
                <span>Draft</span>
              </span>

              <ArrowRight className="w-3 h-3 text-slate-700" />

              {/* Step 2: Ready */}
              <span
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 ${
                  task.state === 'Ready'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : task.state === 'Draft'
                    ? 'text-slate-500'
                    : 'text-indigo-400/80'
                }`}
              >
                <span>Ready</span>
              </span>

              <ArrowRight className="w-3 h-3 text-slate-700" />

              {/* Step 3: In Progress / Paused */}
              <span
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 ${
                  task.state === 'In Progress'
                    ? 'bg-blue-600 text-white shadow-xs animate-pulse'
                    : task.state === 'Paused'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : ['Completed'].includes(task.state)
                    ? 'text-blue-400/70'
                    : 'text-slate-500'
                }`}
              >
                {task.state === 'Paused' ? (
                  <>
                    <Pause className="w-3 h-3" />
                    <span>Paused</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" />
                    <span>In Progress</span>
                  </>
                )}
              </span>

              <ArrowRight className="w-3 h-3 text-slate-700" />

              {/* Step 4: Completed */}
              <span
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 ${
                  task.state === 'Completed'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>Completed</span>
              </span>
            </div>

            {/* Action Toolbar on Right: Clone & Delete */}
            <div className="flex items-center gap-2 shrink-0">
              {task.isDeleted ? (
                <>
                  <button
                    onClick={() => restoreTask(task.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition text-xs shadow-xs cursor-pointer"
                    title="Restore action (→ Ready)"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                  <button
                    onClick={() => permanentDeleteTask(task.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-medium transition text-xs shadow-xs cursor-pointer"
                    title="Permanently remove action from workspace"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Delete Permanently</span>
                  </button>
                </>
              ) : (
                <>
                  {/* Clone Action Button */}
                  <button
                    onClick={() => cloneTask(task.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-blue-600/20 text-slate-400 hover:text-blue-300 border border-slate-800 transition text-xs font-medium shrink-0 cursor-pointer"
                    title="Clone action (copies title with CLONE prefix, description, and allocated time)"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Clone</span>
                  </button>

                  {/* Direct Delete Button */}
                  <button
                    onClick={() => softDeleteTask(task.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-800 transition text-xs font-medium shrink-0 cursor-pointer"
                    title="Delete action"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Row 2: Full-width box containing Title, Description, and Images container */}
          <div className="space-y-4 w-full">
            {/* Click-to-edit Title directly on field (Zero edit icons) */}
            {isEditingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      updateTask(task.id, { title: editedTitle.trim() || task.title });
                      setIsEditingTitle(false);
                    } else if (e.key === 'Escape') {
                      setEditedTitle(task.title);
                      setIsEditingTitle(false);
                    }
                  }}
                  onBlur={() => {
                    updateTask(task.id, { title: editedTitle.trim() || task.title });
                    setIsEditingTitle(false);
                  }}
                  placeholder="Action title..."
                  className="w-full bg-slate-950 border border-blue-500 rounded-lg px-3 py-1.5 text-xl md:text-2xl font-bold text-slate-100 focus:outline-hidden"
                  autoFocus
                />
              </div>
            ) : (
              <h1
                onClick={() => {
                  if (!task.isDeleted) {
                    setIsEditingTitle(true);
                  }
                }}
                className={`text-xl md:text-2xl font-bold tracking-tight leading-snug cursor-pointer hover:text-blue-300 py-0.5 transition ${
                  task.isDeleted
                    ? 'line-through text-red-400/70 decoration-red-400/90 italic cursor-default'
                    : task.state === 'Completed'
                    ? 'line-through text-slate-400 decoration-slate-500'
                    : 'text-slate-100'
                }`}
                title={task.isDeleted ? undefined : 'Click to edit title'}
              >
                {task.title || 'Untitled Action'}
              </h1>
            )}

            {/* Description & Images Container Group (distance reduced by half to 8px) */}
            <div className="space-y-2 w-full">
              {/* Click-to-edit Description */}
              {isEditingDesc ? (
                <div className="space-y-1.5">
                  <textarea
                    value={editedDesc}
                    onChange={(e) => setEditedDesc(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setEditedDesc(task.description);
                        setIsEditingDesc(false);
                      }
                    }}
                    onBlur={() => {
                      updateTask(task.id, { description: editedDesc.trim() });
                      setIsEditingDesc(false);
                    }}
                    onPaste={handlePasteImageToTask}
                    placeholder="Action details, context, and expectations (paste screenshots with Ctrl+V)..."
                    rows={2}
                    className="w-full bg-slate-950 border border-blue-500 rounded-lg p-2.5 text-xs text-slate-300 focus:outline-hidden resize-y"
                    autoFocus
                  />
                  <div className="text-[11px] text-slate-500">
                    Click outside to save · Esc to cancel · Paste images directly (Ctrl+V)
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => {
                    if (!task.isDeleted) {
                      setIsEditingDesc(true);
                    }
                  }}
                  className="w-full rounded-lg p-3 bg-slate-950/40 border border-slate-800/60 hover:border-slate-700 hover:bg-slate-950/70 transition cursor-pointer"
                  title={task.isDeleted ? undefined : 'Click to edit description'}
                >
                  {task.description ? (
                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {task.description}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      Click to add description...
                    </p>
                  )}
                </div>
              )}

              {/* Description Images Container */}
              <div className="w-full p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <MediaGallery
                  attachments={task.attachments || []}
                  onAddAttachment={(att) => addAttachmentToTask(task.id, att)}
                  onRemoveAttachment={(attId) => removeAttachmentFromTask(task.id, attId)}
                  readOnly={task.isDeleted}
                  label="Description Attachments & Screenshots"
                />
              </div>
            </div>

            {/* Status indicator when in trash */}
            {task.isDeleted && (
              <div className="flex items-center gap-2 pt-1 text-xs">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium bg-red-500/15 text-red-400 border-red-500/30">
                  [In Trash]
                </span>
                <span className="text-slate-500">•</span>
                <span className="text-slate-300">
                  This action is deleted and present in the trash.
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          KEY DETAILS & ALLOCATED TIME BANNER (FOR READY / ACTIVE / COMPLETED)
          Allocated Time is displayed right at the top near the title!
         ========================================================================= */}
      {/* =========================================================================
          KEY DETAILS: TIMER (LEFT) & ALLOCATED TIME (RIGHT)
          Side-by-side: Timer is on the left, Allocated Time is on the right!
          Scheduled start & end card is completely removed as requested.
         ========================================================================= */}
      {task.state !== 'Draft' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* =========================================================================
              CARD 1 (LEFT): LIVE TIMER TRACKER & WORK CONTROLS
             ========================================================================= */}
          <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-md flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              {/* Timer Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
                  <Clock className="w-4 h-4 text-blue-400" />
                  <span className="uppercase tracking-wider font-semibold">Time Spent (Live Tracker)</span>
                </div>
                {isRunning ? (
                  <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[11px] font-medium animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-blue-400" />
                    Clock Running
                  </span>
                ) : task.state === 'Paused' ? (
                  <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[11px] font-medium">
                    <Pause className="w-3 h-3" />
                    Work Paused
                  </span>
                ) : task.state === 'Completed' ? (
                  <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[11px] font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    Completed
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500 font-medium">
                    Ready to track
                  </span>
                )}
              </div>

              {/* Stopwatch Big Monospace Digits */}
              <div className="flex items-baseline gap-3">
                <div className="text-4xl md:text-5xl font-bold font-mono tabular-nums tracking-tight text-slate-100">
                  {formatStopwatch(delayInfo.timeSpentSeconds)}
                </div>
                {isRunning && (
                  <span className="w-3 h-3 rounded-full bg-blue-500 animate-ping inline-block" />
                )}
              </div>

              {/* User-Driven Workflow Action Controls */}
              {!task.isDeleted && (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {/* Ready State: Start Working */}
                  {task.state === 'Ready' && (
                    <button
                      type="button"
                      onClick={() => setTaskState(task.id, 'In Progress')}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition shadow-lg shadow-blue-600/30 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>Start Working</span>
                    </button>
                  )}

                  {/* In Progress: Pause Work or Mark Completed */}
                  {task.state === 'In Progress' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setTaskState(task.id, 'Paused')}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition shadow-lg shadow-amber-500/20 cursor-pointer"
                      >
                        <Pause className="w-4 h-4 fill-slate-950" />
                        <span>Pause Work</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskState(task.id, 'Completed')}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/40 font-semibold text-xs transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Completed</span>
                      </button>
                    </>
                  )}

                  {/* Paused: Resume Working or Mark Completed */}
                  {task.state === 'Paused' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setTaskState(task.id, 'In Progress')}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition shadow-lg shadow-blue-600/30 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-white" />
                        <span>Resume Working</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskState(task.id, 'Completed')}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/40 font-semibold text-xs transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Completed</span>
                      </button>
                    </>
                  )}

                  {/* Completed: Re-open Action */}
                  {task.state === 'Completed' && (
                    <button
                      type="button"
                      onClick={() => setTaskState(task.id, 'Ready')}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Re-open Action</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Time Progress Bar & Delay Status */}
            <div className="pt-4 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-400">
                  Progress: {Math.round(delayInfo.progressPercentage)}% of estimate
                </span>

                {delayInfo.isDelayed ? (
                  <span className="font-semibold text-red-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Delayed by +{formatTaskDuration(delayInfo.delaySeconds)}
                  </span>
                ) : task.state === 'Completed' ? (
                  <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Completed On Time
                  </span>
                ) : (
                  <span className="text-slate-400">
                    {formatTaskDuration(delayInfo.remainingSeconds)} remaining
                  </span>
                )}
              </div>

              <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    delayInfo.isDelayed
                      ? 'bg-linear-to-r from-amber-500 to-red-500'
                      : task.state === 'Completed'
                      ? 'bg-emerald-500'
                      : 'bg-linear-to-r from-blue-500 to-emerald-400'
                  }`}
                  style={{
                    width: `${Math.min(100, delayInfo.progressPercentage)}%`,
                  }}
                />
              </div>

              {/* Work session intervals drawer toggle */}
              <div className="pt-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowSessionLogs(!showSessionLogs)}
                  className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 transition cursor-pointer font-medium"
                >
                  <span>Work Session Intervals ({task.intervals.length})</span>
                  {showSessionLogs ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* =========================================================================
              CARD 2 (RIGHT): ALLOCATED TIME (BENCHMARK & ESTIMATION)
             ========================================================================= */}
          <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  <span className="uppercase tracking-wider">Allocated Time</span>
                </span>

                {!isEditingAllocation ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingAllocation(true)}
                    className="text-xs text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
                  >
                    Change
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSaveAllocation}
                      className="p-1 rounded bg-blue-600 text-white hover:bg-blue-500 cursor-pointer"
                      title="Save allocation"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingAllocation(false)}
                      className="p-1 rounded bg-slate-800 text-slate-400 hover:bg-slate-700 cursor-pointer"
                      title="Cancel"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {isEditingAllocation ? (
                <div className="space-y-3 pt-3">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={allocHours || ''}
                        onChange={(e) => setAllocHours(Math.max(0, parseInt(e.target.value) || 0))}
                        placeholder="0"
                        className="w-16 bg-slate-950 border border-slate-700 rounded-lg p-2 text-center text-sm font-mono font-bold text-slate-100"
                      />
                      <span className="text-xs text-slate-400">hours</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        max="59"
                        value={allocMins || ''}
                        onChange={(e) => setAllocMins(Math.max(0, parseInt(e.target.value) || 0))}
                        placeholder="0"
                        className="w-16 bg-slate-950 border border-slate-700 rounded-lg p-2 text-center text-sm font-mono font-bold text-slate-100"
                      />
                      <span className="text-xs text-slate-400">mins</span>
                    </div>
                  </div>

                  {/* Quick Presets */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {[
                      { label: '15m', h: 0, m: 15 },
                      { label: '30m', h: 0, m: 30 },
                      { label: '45m', h: 0, m: 45 },
                      { label: '1h 0m', h: 1, m: 0 },
                      { label: '2h 0m', h: 2, m: 0 },
                      { label: '4h 0m', h: 4, m: 0 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setAllocHours(preset.h);
                          setAllocMins(preset.m);
                        }}
                        className="px-2 py-1 rounded-md text-[11px] font-mono bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 transition cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="pt-3">
                  <div className="text-4xl md:text-5xl font-bold font-mono tabular-nums text-slate-100">
                    {formatMinutes(task.allocatedMinutes)}
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-1">
                    ({task.allocatedMinutes || 0}m total benchmark)
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-800/80">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Sets the baseline duration for delay detection and rolls up across all parent goals.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          4. SESSION LOGS DRAWER (Read-only immutable time evidence)
         ========================================================================= */}
      {showSessionLogs && task.state !== 'Draft' && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-800">
            <span className="font-semibold text-slate-300">Recorded Work Intervals</span>
            <span className="italic text-[11px]">
              Time spent is strictly computed from these active windows
            </span>
          </div>

          {task.intervals.length === 0 ? (
            <div className="text-xs text-slate-500 py-3 text-center">
              No recorded intervals yet. Start working on the task to begin tracking intervals.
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
                      <span
                        className={
                          isCurrentActive ? 'text-blue-400 font-semibold' : 'text-slate-300'
                        }
                      >
                        {isCurrentActive ? 'Running Now' : formatTimeOnly(interval.end!)}
                      </span>
                    </div>

                    <span className="font-semibold text-slate-200">
                      {formatTaskDuration(duration)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          5. CHRONOLOGICAL NOTES TIMELINE
         ========================================================================= */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-200">
              Chronological Notes ({task.notes?.length || 0})
            </h2>
          </div>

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
        <form onSubmit={handleAddNote} className="space-y-3">
          <div className="space-y-1.5">
            <textarea
              value={newNoteContent}
              onChange={(e) => setNewNoteContent(e.target.value)}
              onPaste={handlePasteImageToNote}
              placeholder="Log thoughts, updates, blockers, or paste screenshots directly (Ctrl+V)..."
              rows={2}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 transition resize-y"
            />

            {/* Note attachments area (distance reduced by half to 6px) */}
            <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <MediaGallery
                attachments={newNoteAttachments}
                onAddAttachment={(att) => setNewNoteAttachments((prev) => [...prev, att])}
                onRemoveAttachment={(attId) =>
                  setNewNoteAttachments((prev) => prev.filter((a) => a.id !== attId))
                }
                label="Attached to Note"
              />
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={!newNoteContent.trim() && newNoteAttachments.length === 0}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-medium transition cursor-pointer"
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
              if (note.isDeleted) {
                const displayText = note.content && note.content.trim() ? note.content.trim() : 'deleted note';
                return (
                  <div key={note.id} className="relative pl-8 text-xs group">
                    <div className="absolute left-2.5 top-2.5 -translate-x-1/2 w-2 h-2 rounded-full bg-red-500/50 border-2 border-slate-900" />
                    <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-slate-950/40 border border-slate-800/60 hover:border-slate-700 transition text-[11px]">
                      <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                        <span className="line-through italic truncate text-slate-500">
                          {displayText}
                        </span>
                        <span className="text-[10px] text-red-400/80 border border-red-500/20 bg-red-500/10 px-1.5 py-0.5 rounded font-mono shrink-0">
                          deleted
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => restoreNote(task.id, note.id)}
                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 text-[10px] font-medium transition cursor-pointer"
                          title="Restore note"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => permanentDeleteNote(task.id, note.id)}
                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 text-[10px] font-medium transition cursor-pointer"
                          title="Permanently remove note"
                        >
                          <X className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              const isEditing = editingNoteId === note.id;

              return (
                <div key={note.id} className="relative pl-8 text-xs group">
                  <div className="absolute left-2.5 top-2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-blue-500 border-2 border-slate-900" />

                  <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 space-y-2.5 transition group-hover:border-slate-700">
                    <div className="flex items-center justify-between text-slate-400 text-[11px]">
                      <span className="font-mono">
                        {formatDateTime(note.createdAt)}
                        {note.updatedAt !== note.createdAt && ' (edited)'}
                      </span>

                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        {!isEditing && (
                          <button
                            onClick={() => {
                              setEditingNoteId(note.id);
                              setEditingNoteContent(note.content);
                              setEditingNoteAttachments(note.attachments || []);
                            }}
                            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
                            title="Edit note"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          onClick={() => deleteNote(task.id, note.id)}
                          className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400 cursor-pointer"
                          title="Delete note"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2.5">
                        <div className="space-y-1.5">
                          <textarea
                            value={editingNoteContent}
                            onChange={(e) => setEditingNoteContent(e.target.value)}
                            rows={2}
                            placeholder="Note text..."
                            className="w-full bg-slate-900 border border-blue-500 rounded p-2 text-xs text-slate-200 focus:outline-hidden"
                            autoFocus
                          />

                          {/* Editable attachments during edit mode (distance reduced by half) */}
                          <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                            <MediaGallery
                              attachments={editingNoteAttachments}
                              onAddAttachment={(att) =>
                                setEditingNoteAttachments((prev) => [...prev, att])
                              }
                              onRemoveAttachment={(attId) =>
                                setEditingNoteAttachments((prev) =>
                                  prev.filter((a) => a.id !== attId)
                                )
                              }
                              readOnly={false}
                              allowDelete={true}
                              label="Note Attachments"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleSaveNoteEdit(note.id)}
                              disabled={
                                !editingNoteContent.trim() &&
                                editingNoteAttachments.length === 0
                              }
                              className="flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>Save</span>
                            </button>
                            <button
                              onClick={() => {
                                setEditingNoteId(null);
                                setEditingNoteContent('');
                                setEditingNoteAttachments([]);
                              }}
                              className="px-2.5 py-1 rounded bg-slate-800 text-slate-400 text-xs hover:bg-slate-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>

                          {!editingNoteContent.trim() &&
                            editingNoteAttachments.length === 0 && (
                              <span className="text-[10px] text-amber-400/90 font-medium">
                                Note must have text or an image
                              </span>
                            )}
                        </div>
                      </div>
                    ) : (
                      <>
                        {note.content && (
                          <p className="text-slate-200 whitespace-pre-wrap leading-relaxed">
                            {note.content}
                          </p>
                        )}
                        {note.attachments && note.attachments.length > 0 && (
                          <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80 mt-1.5">
                            <MediaGallery
                              attachments={note.attachments}
                              onAddAttachment={() => {}}
                              onRemoveAttachment={() => {}}
                              readOnly={true}
                              allowDelete={false}
                              label="Note Attachments"
                            />
                          </div>
                        )}
                      </>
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
