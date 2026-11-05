import React, { useState, useEffect, useRef } from 'react';
import {
  Folder,
  Plus,
  Play,
  Pause,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  ChevronRight,
  Trash2,
  Check,
  X,
  ArrowRight,
  Circle,
  RotateCcw,
  Copy,
  Calendar,
  TrendingUp,
  Edit2,
} from 'lucide-react';
import { ContainerEntity, TaskEntity, TaskState, MediaAttachment } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import { MediaGallery } from './MediaGallery';
import { processRawMediaFile, saveMediaBlob } from '../utils/mediaStorage';
import {
  formatContainerDuration,
  formatMinutes,
  computeTaskTimeSpent,
  computeTaskDelay,
  calculateGoalETA,
  calculateHierarchicalGoalETA,
  getEffectiveVelocity,
} from '../utils/time';

interface ContainerDetailProps {
  container: ContainerEntity;
}

export const ContainerDetail: React.FC<ContainerDetailProps> = ({ container }) => {
  const {
    containers,
    tasks,
    setSelectedId,
    updateContainer,
    createContainer,
    createTask,
    cloneContainer,
    softDeleteContainer,
    restoreContainer,
    permanentDeleteContainer,
    softDeleteTask,
    restoreTask,
    permanentDeleteTask,
    setPauseContainerConfirm,
    addAttachmentToContainer,
    removeAttachmentFromContainer,
    getContainerMetrics,
    getDescendantContainers,
    setTaskState,
    showDeleted,
    now,
  } = useWorkspace();

  const metrics = getContainerMetrics(container.id);

  // Direct child containers and tasks
  const childContainers = Object.values(containers).filter(
    (c) => c.parentId === container.id && (showDeleted || !c.isDeleted)
  );
  const directTasks = Object.values(tasks).filter(
    (t) => t.parentId === container.id && (showDeleted || !t.isDeleted)
  );

  // Inline editing of container title & description
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [editedTitle, setEditedTitle] = useState(container.title);
  const [editedDesc, setEditedDesc] = useState(container.description);
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Velocity / Daily Target state (hours & minutes committed per day)
  const [isEditingVelocity, setIsEditingVelocity] = useState(false);
  const currentDailyTarget = container.dailyTargetMinutes || 0;
  const [velocityHours, setVelocityHours] = useState(Math.floor(currentDailyTarget / 60));
  const [velocityMinutes, setVelocityMinutes] = useState(currentDailyTarget % 60);
  const [draftVelocityHours, setDraftVelocityHours] = useState(Math.floor(currentDailyTarget / 60));
  const [draftVelocityMins, setDraftVelocityMins] = useState(currentDailyTarget % 60);

  // Inline Quick Add Task state (Zero Dialogs!)
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskHours, setQuickTaskHours] = useState(0);
  const [quickTaskMins, setQuickTaskMins] = useState(30);

  // Inline Quick Add Sub-Folder state (Zero Dialogs!)
  const [quickFolderTitle, setQuickFolderTitle] = useState('');
  const [showAddFolderInput, setShowAddFolderInput] = useState(false);

  // Validation: Goal title must not be empty
  const isTitleValid = editedTitle.trim().length > 0;

  // Reset local state when container changes and auto-focus title for new drafts
  useEffect(() => {
    setIsEditingTitle(false);
    setIsEditingDesc(false);
    setIsEditingVelocity(false);
    setEditedTitle(container.title);
    setEditedDesc(container.description);
    const effective = getEffectiveVelocity(container.id, containers);
    const target = container.dailyTargetMinutes || effective.dailyTargetMinutes || 0;
    setVelocityHours(Math.floor(target / 60));
    setVelocityMinutes(target % 60);
    setDraftVelocityHours(Math.floor(target / 60));
    setDraftVelocityMins(target % 60);
    setQuickTaskTitle('');
    setQuickTaskHours(0);
    setQuickTaskMins(30);
    setQuickFolderTitle('');
    setShowAddFolderInput(false);

    if (container.isDraft && !container.isDeleted) {
      setTimeout(() => {
        titleInputRef.current?.focus();
      }, 50);
    }
  }, [container.id, container.title, container.description, container.dailyTargetMinutes, container.isDraft, container.isDeleted]);

  const handleSaveTitle = () => {
    if (!editedTitle.trim()) {
      setEditedTitle(container.title || 'Untitled Goal');
      setIsEditingTitle(false);
      return;
    }
    updateContainer(container.id, {
      title: editedTitle.trim(),
    });
    setIsEditingTitle(false);
  };

  const handleSaveDesc = () => {
    updateContainer(container.id, {
      description: editedDesc.trim(),
    });
    setIsEditingDesc(false);
  };

  const handleSaveVelocity = () => {
    const totalMin = Math.max(0, velocityHours * 60 + velocityMinutes);
    updateContainer(container.id, {
      dailyTargetMinutes: totalMin > 0 ? totalMin : undefined,
    });
    setIsEditingVelocity(false);
  };

  const handleClearVelocity = () => {
    updateContainer(container.id, {
      dailyTargetMinutes: undefined,
    });
    setVelocityHours(0);
    setVelocityMinutes(0);
    setIsEditingVelocity(false);
  };

  const handleSaveDraftGoal = () => {
    if (!editedTitle.trim()) return;
    const targetMin = draftVelocityHours * 60 + draftVelocityMins;
    updateContainer(container.id, {
      title: editedTitle.trim(),
      description: editedDesc.trim(),
      dailyTargetMinutes: targetMin > 0 ? targetMin : undefined,
      isDraft: false,
    });
  };

  const handlePasteImageToContainer = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          try {
            const { blob, width, height, name, mimeType, size } = await processRawMediaFile(
              file,
              `container_screenshot_${Date.now()}.png`
            );
            const mediaId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
            await saveMediaBlob(mediaId, blob, name, mimeType);
            addAttachmentToContainer(container.id, {
              id: mediaId,
              name,
              mimeType,
              size,
              createdAt: new Date().toISOString(),
              width,
              height,
            });
          } catch (err) {
            console.error('Failed to paste container image:', err);
          }
        }
      }
    }
  };

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    const allocatedTotal = Math.max(1, quickTaskHours * 60 + quickTaskMins);
    // Creates task in 'Draft' state
    createTask(container.id, quickTaskTitle, allocatedTotal);
    setQuickTaskTitle('');
  };

  const handleQuickAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickFolderTitle.trim()) return;
    createContainer(container.id, quickFolderTitle);
    setQuickFolderTitle('');
    setShowAddFolderInput(false);
  };



  const isDelayed = metrics.totalDelaySeconds > 0;

  // Goal Velocity & Projected Completion Date (ETA) with hierarchical inheritance & multi-stream calculation
  const etaInfo = calculateHierarchicalGoalETA(
    container,
    containers,
    tasks,
    now
  );

  return (
    <div className="flex-1 h-full overflow-y-auto p-6 md:p-8 space-y-6">
      {/* =========================================================================
          MODE 1: GOAL CREATION (Draft Goal)
          Title, Description, Velocity Target, and Images with generous spacing
         ========================================================================= */}
      {container.isDraft && !container.isDeleted ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 md:p-7 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                <Folder className="w-4 h-4" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    New Goal
                  </span>
                  <span className="text-[11px] text-slate-500">· Configure &amp; Save</span>
                </div>
                <p className="text-xs text-slate-400">
                  Set goal title and description before adding milestones and actions.
                </p>
              </div>
            </div>

            {/* Direct Discard/Delete Draft Goal (Single-click, no confirmation) */}
            <button
              type="button"
              onClick={() => permanentDeleteContainer(container.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-800 transition text-xs font-medium cursor-pointer"
              title="Discard this draft goal"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>
          </div>

          {/* Form: Distinct sections with clear breathing room */}
          <div className="space-y-5">
            {/* 1. Goal Title */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Goal Title <span className="text-amber-400">*</span>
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
                placeholder="What is the objective or milestone? (required)"
                className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-lg font-bold text-slate-100 focus:outline-hidden transition shadow-inner"
                autoFocus
              />
            </div>

            {/* 2. Description Box */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Description &amp; Objectives (Optional)
              </label>
              <textarea
                value={editedDesc}
                onChange={(e) => setEditedDesc(e.target.value)}
                placeholder="Add context, target outcomes, milestones, or constraints..."
                rows={3}
                className="w-full bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl p-3 text-xs text-slate-200 focus:outline-hidden transition resize-y"
              />
            </div>

            {/* 3. Daily Velocity Target (Optional) */}
            <div className="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Daily Time Target / Velocity (Optional)</span>
                </label>
                <span className="text-[11px] text-slate-500">
                  Daily hours committed to calculate completion date
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5">
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={draftVelocityHours}
                    onChange={(e) => setDraftVelocityHours(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-12 bg-transparent text-xs font-mono font-bold text-slate-100 focus:outline-hidden"
                  />
                  <span className="text-xs text-slate-400">hours</span>
                </div>
                <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    step={5}
                    value={draftVelocityMins}
                    onChange={(e) => setDraftVelocityMins(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                    className="w-12 bg-transparent text-xs font-mono font-bold text-slate-100 focus:outline-hidden"
                  />
                  <span className="text-xs text-slate-400">minutes</span>
                </div>
                <span className="text-xs text-slate-500 font-mono">/ day</span>
              </div>
            </div>

            {/* 4. Attach Images View during Goal Creation */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Goal Attachments &amp; Screenshots (Optional)
              </label>
              <div className="w-full p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <MediaGallery
                  attachments={container.attachments || []}
                  onAddAttachment={(att) => addAttachmentToContainer(container.id, att)}
                  onRemoveAttachment={(attId) => removeAttachmentFromContainer(container.id, attId)}
                  label="Goal Attachments & Resources"
                />
              </div>
            </div>
          </div>

          {/* Form Actions Footer */}
          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!isTitleValid}
                onClick={handleSaveDraftGoal}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-xs transition ${
                  isTitleValid
                    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 cursor-pointer'
                    : 'bg-blue-600/40 text-blue-200/50 cursor-not-allowed shadow-none'
                }`}
                title={isTitleValid ? 'Save goal' : 'Title is required'}
              >
                <Check className="w-4 h-4" />
                <span>Save Goal</span>
              </button>

              <button
                type="button"
                onClick={() => permanentDeleteContainer(container.id)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition cursor-pointer"
              >
                Cancel
              </button>
            </div>

            {!isTitleValid && (
              <span className="text-[11px] text-amber-400/80 font-medium">
                Please enter a title to enable saving.
              </span>
            )}
          </div>
        </div>
      ) : (
        /* =========================================================================
            MODE 2: SAVED / COMPLETED GOAL
            Row 1: Title, Icon, Status on Left | Toolbar on Right
            Row 2: Full-Width Description + Images Container across full width
           ========================================================================= */
        <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-6 shadow-sm space-y-4">
          {/* Row 1: Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800/60">
            {/* Left: Folder Icon + Title + Status Badge */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 shrink-0">
                <Folder className="w-5 h-5" />
              </span>

              {isEditingTitle ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="text"
                    value={editedTitle}
                    onChange={(e) => setEditedTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleSaveTitle();
                      } else if (e.key === 'Escape') {
                        setEditedTitle(container.title);
                        setIsEditingTitle(false);
                      }
                    }}
                    onBlur={handleSaveTitle}
                    className="bg-slate-950 border border-blue-500 rounded-lg px-3 py-1.5 text-lg font-bold text-slate-100 focus:outline-hidden w-full max-w-md"
                    autoFocus
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                  <h1
                    onClick={() => {
                      if (!container.isDeleted) {
                        setIsEditingTitle(true);
                      }
                    }}
                    className={`text-xl md:text-2xl font-bold tracking-tight text-slate-100 cursor-pointer hover:bg-slate-800/40 rounded-lg px-2 -mx-2 py-0.5 transition ${
                      container.isDeleted
                        ? 'line-through text-red-400/70 decoration-red-400/90 cursor-default'
                        : ''
                    }`}
                    title={container.isDeleted ? undefined : 'Click to edit title'}
                  >
                    {container.title || 'Untitled Goal'}
                  </h1>

                  {/* In Trash Indicator if deleted */}
                  {container.isDeleted && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium bg-red-500/15 text-red-400 border-red-500/30">
                      [In Trash]
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Right: Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {container.isDeleted ? (
                <>
                  <button
                    onClick={() => restoreContainer(container.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition text-xs shadow-xs cursor-pointer"
                    title="Restore goal & milestones"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                  <button
                    onClick={() => permanentDeleteContainer(container.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-medium transition text-xs shadow-xs cursor-pointer"
                    title="Permanently remove goal from workspace"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Delete Permanently</span>
                  </button>
                </>
              ) : (
                <>
                  {/* Pause All Running Actions Button */}
                  {metrics.inProgressTasks > 0 && (
                    <button
                      onClick={() => setPauseContainerConfirm(container)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-medium transition cursor-pointer"
                      title="Pause all running actions in this goal"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause All ({metrics.inProgressTasks})</span>
                    </button>
                  )}

                  {/* Clone Goal Button */}
                  <button
                    onClick={() => cloneContainer(container.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-blue-600/20 text-slate-400 hover:text-blue-300 border border-slate-800 transition text-xs font-medium cursor-pointer"
                    title="Clone goal (copies title with CLONE prefix and description)"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Clone</span>
                  </button>

                  {/* Direct Soft Delete Button */}
                  <button
                    onClick={() => softDeleteContainer(container.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-800 transition text-xs font-medium cursor-pointer"
                    title="Delete Goal"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Row 2: Full-width box spanning completely under Clone and Delete */}
          <div className="space-y-2 w-full pt-1">
            {/* Description Container with Click-to-edit */}
            {isEditingDesc ? (
              <div className="space-y-1.5">
                <textarea
                  value={editedDesc}
                  onChange={(e) => setEditedDesc(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setEditedDesc(container.description);
                      setIsEditingDesc(false);
                    }
                  }}
                  onBlur={handleSaveDesc}
                  onPaste={handlePasteImageToContainer}
                  placeholder="Goal description or milestone objectives (paste screenshots with Ctrl+V)..."
                  className="w-full bg-slate-950 border border-blue-500 rounded-lg p-2.5 text-xs text-slate-300 focus:outline-hidden resize-y"
                  rows={2}
                  autoFocus
                />
                <div className="text-[11px] text-slate-500">
                  Click outside to save · Esc to cancel · Paste images directly (Ctrl+V)
                </div>
              </div>
            ) : (
              <div
                onClick={() => {
                  if (!container.isDeleted) {
                    setIsEditingDesc(true);
                  }
                }}
                className="w-full rounded-lg p-3 bg-slate-950/40 border border-slate-800/60 hover:border-slate-700 hover:bg-slate-950/70 transition cursor-pointer"
                title={container.isDeleted ? undefined : 'Click to edit description'}
              >
                {container.description ? (
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {container.description}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 italic">
                    Click to add description or milestone notes...
                  </p>
                )}
              </div>
            )}

            {/* Goal Attachments & Resources Container - similar to Action images and notes */}
            <div className="w-full p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <MediaGallery
                attachments={container.attachments || []}
                onAddAttachment={(att) => addAttachmentToContainer(container.id, att)}
                onRemoveAttachment={(attId) => removeAttachmentFromContainer(container.id, attId)}
                readOnly={container.isDeleted}
                label="Goal Attachments & Resources"
              />
            </div>

            {container.isDeleted && (
              <div className="text-xs text-slate-400 italic pt-1">
                This goal is soft-deleted and present in the trash.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Key Rollup Metrics Grid (3 Consolidated Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Total Actions & Completion */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="h-5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-medium text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="uppercase tracking-wider text-[11px] font-semibold text-slate-400">
                  Total Actions
                </span>
              </div>
            </div>
            <div className="h-8 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-100">
                {metrics.completedTasks}
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                / {metrics.totalTasks} complete ({metrics.completionPercentage}%)
              </span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-linear-to-r from-blue-500 to-emerald-400 rounded-full transition-all duration-500"
                style={{ width: `${metrics.completionPercentage}%` }}
              />
            </div>
          </div>
          <div className="pt-2.5 text-[11px] text-slate-400 flex items-center justify-between">
            <span>
              {metrics.completedTasks === metrics.totalTasks && metrics.totalTasks > 0
                ? 'All actions completed'
                : `${metrics.totalTasks - metrics.completedTasks} actions remaining`}
            </span>
          </div>
        </div>

        {/* Card 2 (Moved to 2nd position): Daily Velocity Target & Completion ETA */}
        <div
          className={`border rounded-xl p-4 flex flex-col justify-between transition ${
            etaInfo.isTargetSet
              ? 'bg-slate-900/80 border-slate-700/80 shadow-xs'
              : 'bg-slate-900/60 border-slate-800/80'
          }`}
        >
          <div className="space-y-2">
            <div className="h-5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-medium text-slate-300">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span className="uppercase tracking-wider text-[11px] font-semibold text-slate-400">
                  {etaInfo.isTargetSet ? 'Target ETA' : 'Set Velocity'}
                </span>
              </div>
              {etaInfo.isTargetSet && !isEditingVelocity && !container.isDeleted && (
                <button
                  type="button"
                  onClick={() => setIsEditingVelocity(true)}
                  className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 transition cursor-pointer"
                  title="Edit daily velocity target"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              )}
            </div>

            {/* Content: Edit View OR Single Date ETA View OR Set Velocity Prompt */}
            {isEditingVelocity ? (
              <div className="space-y-2.5 pt-1">
                {etaInfo.isInherited && (
                  <div className="text-[10px] text-slate-400">
                    Inheriting from <span className="text-slate-300 font-medium">"{etaInfo.sourceContainerTitle || 'Parent'}"</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center justify-between bg-slate-950 border border-slate-700 focus-within:border-blue-500 rounded-lg px-2.5 py-1.5">
                    <input
                      type="number"
                      min={0}
                      max={24}
                      value={velocityHours}
                      onChange={(e) => setVelocityHours(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full bg-transparent text-sm font-mono font-bold text-slate-100 focus:outline-hidden"
                      autoFocus
                    />
                    <span className="text-xs text-slate-400 font-mono ml-1">hrs</span>
                  </div>

                  <div className="flex-1 flex items-center justify-between bg-slate-950 border border-slate-700 focus-within:border-blue-500 rounded-lg px-2.5 py-1.5">
                    <input
                      type="number"
                      min={0}
                      max={59}
                      step={5}
                      value={velocityMinutes}
                      onChange={(e) => setVelocityMinutes(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                      className="w-full bg-transparent text-sm font-mono font-bold text-slate-100 focus:outline-hidden"
                    />
                    <span className="text-xs text-slate-400 font-mono ml-1">mins</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSaveVelocity}
                      className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium transition cursor-pointer flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const cur = container.dailyTargetMinutes || etaInfo.effectiveDailyTargetMinutes || 0;
                        setVelocityHours(Math.floor(cur / 60));
                        setVelocityMinutes(cur % 60);
                        setIsEditingVelocity(false);
                      }}
                      className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-400 text-[11px] transition cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  {container.dailyTargetMinutes ? (
                    <button
                      type="button"
                      onClick={handleClearVelocity}
                      className="text-[11px] text-red-400 hover:underline cursor-pointer"
                      title={etaInfo.isInherited ? 'Revert to parent inherited velocity' : 'Clear velocity target'}
                    >
                      {etaInfo.sourceContainerTitle ? 'Reset to Inherited' : 'Clear'}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : etaInfo.isTargetSet ? (
              <>
                <div className="h-8 flex items-baseline">
                  {/* Display ETA in ONLY 1 way: "06 Nov 2026" */}
                  <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 tracking-tight">
                    {etaInfo.formattedDisplayDate}
                  </div>
                </div>

                {/* Progress bar towards completion */}
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-linear-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                    style={{
                      width: `${etaInfo.isCompleted ? 100 : Math.max(0, Math.min(100, metrics.completionPercentage))}%`,
                    }}
                  />
                </div>
              </>
            ) : (
              <div className="h-8 flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    if (!container.isDeleted) {
                      setIsEditingVelocity(true);
                    }
                  }}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-blue-400 font-medium text-xs group-hover:text-blue-300">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Set Daily Target</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Card Footer: only shown in ETA view (hidden during edit view and when unset) - NO border line */}
          {!isEditingVelocity && etaInfo.isTargetSet && (
            <div className="pt-2.5 text-[11px] text-slate-400 flex items-center justify-between">
              <span>{etaInfo.daysRemainingLabel}</span>
              <span>
                {etaInfo.isInherited ? 'Inherited: ' : 'Set: '}
                {(() => {
                  const target = etaInfo.effectiveDailyTargetMinutes || 0;
                  const h = Math.floor(target / 60);
                  const m = target % 60;
                  if (h > 0 && m === 0) return `${h}h / day`;
                  if (h === 0) return `${m}m / day`;
                  return `${h}h ${m}m / day`;
                })()}
              </span>
            </div>
          )}
        </div>

        {/* Card 3: Schedule Status */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="h-5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-medium text-slate-300">
                <Clock className="w-4 h-4 text-blue-400" />
                <span className="uppercase tracking-wider text-[11px] font-semibold text-slate-400">
                  Schedule STATUS
                </span>
                {metrics.inProgressTasks > 0 && (
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                )}
              </div>
            </div>

            <div className="h-8 flex items-baseline">
              <div className="text-2xl font-bold font-mono text-blue-400 tabular-nums">
                {formatContainerDuration(metrics.totalTimeSpentSeconds)}
              </div>
            </div>

            {/* Dual Progress Bar (Spent vs Overflow Delay) */}
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-blue-500 transition-all duration-500"
                style={{
                  width: `${Math.min(100, metrics.totalAllocatedMinutes > 0 ? (metrics.totalTimeSpentSeconds / (metrics.totalAllocatedMinutes * 60)) * 100 : 0)}%`,
                }}
              />
              {isDelayed && (
                <div
                  className="h-full bg-rose-400/80 transition-all duration-500"
                  style={{ width: `${Math.min(50, (metrics.totalDelaySeconds / (metrics.totalAllocatedMinutes * 60 || 1)) * 100)}%` }}
                />
              )}
            </div>
          </div>

          {/* Footer: Allocated on left, Delay on right (only rendered when there is delay) - NO border line */}
          <div className="pt-2.5 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Allocated: {formatMinutes(metrics.totalAllocatedMinutes)}</span>
            {isDelayed && (
              <span className="text-rose-300 font-medium">
                Delay: +{formatContainerDuration(metrics.totalDelaySeconds)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Sub-Goals Showcase & Inline Quick-Add */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-400" />
            <span>Sub-Goals ({childContainers.length})</span>
          </h2>

          {!showAddFolderInput ? (
            <button
              onClick={() => setShowAddFolderInput(true)}
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Sub-Goal</span>
            </button>
          ) : null}
        </div>

        {/* Inline Quick Add Sub-Goal Row (Zero Dialogs!) */}
        {showAddFolderInput && (
          <form
            onSubmit={handleQuickAddFolder}
            className="flex items-center gap-2 p-3 bg-slate-950 border border-blue-500/50 rounded-xl text-xs"
          >
            <Folder className="w-4 h-4 text-blue-400 shrink-0" />
            <input
              type="text"
              value={quickFolderTitle}
              onChange={(e) => setQuickFolderTitle(e.target.value)}
              placeholder="Sub-goal name... (press Enter to create)"
              className="bg-transparent flex-1 text-slate-100 focus:outline-hidden text-xs"
              autoFocus
            />
            <button
              type="submit"
              disabled={!quickFolderTitle.trim()}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-medium transition"
            >
              Add Sub-Goal
            </button>
            <button
              type="button"
              onClick={() => setShowAddFolderInput(false)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700"
            >
              Cancel
            </button>
          </form>
        )}

        {childContainers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {childContainers.map((child) => {
              const childMetrics = getContainerMetrics(child.id);
              return (
                <div
                  key={child.id}
                  onClick={() => setSelectedId(child.id)}
                  className={`group bg-slate-900/60 hover:bg-slate-800/60 border rounded-xl p-4 cursor-pointer transition-all shadow-xs ${
                    child.isDeleted
                      ? 'border-red-900/40 bg-red-950/20'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Folder
                        className={`w-4 h-4 shrink-0 ${
                          child.isDeleted ? 'text-red-400' : 'text-blue-400'
                        }`}
                      />
                      <span
                        className={`font-semibold text-sm truncate ${
                          child.isDeleted
                            ? 'line-through text-red-400/70 decoration-red-400/90 italic'
                            : 'text-slate-200'
                        }`}
                      >
                        {child.title || (
                          <span className="italic text-slate-500 font-normal">Untitled Goal</span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {child.isDeleted ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            restoreContainer(child.id);
                          }}
                          className="p-1 rounded hover:bg-emerald-500/20 text-emerald-400"
                          title="Restore folder"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 transition-colors" />
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-1 mb-3">
                    {child.description || 'No description provided'}
                  </p>

                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400 pt-2 border-t border-slate-800/80">
                    <span>
                      {childMetrics.completedTasks}/{childMetrics.totalTasks} done
                    </span>
                    <span className="text-blue-400">
                      {formatContainerDuration(childMetrics.totalTimeSpentSeconds)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Actions Table & Inline Quick-Entry Row (Single Place to Create!) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-400" />
            <span>Actions ({directTasks.length})</span>
          </h2>
        </div>

        {/* INLINE QUICK ACTION ADD ROW: No dialogs! Type title and hit Enter (Created in DRAFT) */}
        <form
          onSubmit={handleQuickAddTask}
          className="flex flex-wrap items-center gap-2.5 p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs"
        >
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Plus className="w-4 h-4 text-blue-400 shrink-0" />
            <input
              type="text"
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder="Add action title in Draft... (press Enter)"
              className="bg-transparent flex-1 text-slate-100 placeholder:text-slate-500 focus:outline-hidden text-xs"
            />
          </div>

          {/* Inline Estimate Config: Hours and Mins */}
          <div className="flex items-center gap-2 text-slate-400 font-mono">
            <span>Allocated:</span>
            <input
              type="number"
              min="0"
              max="100"
              value={quickTaskHours || ''}
              onChange={(e) => setQuickTaskHours(Math.max(0, parseInt(e.target.value) || 0))}
              placeholder="0"
              className="w-12 bg-slate-900 border border-slate-800 rounded px-1.5 py-1 text-center text-xs text-slate-200"
              title="Hours"
            />
            <span>h</span>
            <input
              type="number"
              min="0"
              max="59"
              value={quickTaskMins || ''}
              onChange={(e) => setQuickTaskMins(Math.max(0, parseInt(e.target.value) || 0))}
              placeholder="0"
              className="w-12 bg-slate-900 border border-slate-800 rounded px-1.5 py-1 text-center text-xs text-slate-200"
              title="Minutes"
            />
            <span>m</span>
          </div>

          <button
            type="submit"
            disabled={!quickTaskTitle.trim()}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-white font-medium transition"
          >
            Create Action
          </button>
        </form>

        {directTasks.length === 0 ? (
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-8 text-center space-y-2">
            <Clock className="w-8 h-8 text-slate-600 mx-auto" />
            <div className="text-sm font-medium text-slate-300">No actions in this goal yet</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Type in the box above to immediately add your first action in Draft.
            </p>
          </div>
        ) : (
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/80">
            {directTasks.map((task) => {
              const delayInfo = computeTaskDelay(task, now);

              const stateBadgeClass = {
                'In Progress': 'bg-blue-500/15 text-blue-400 border-blue-500/30',
                'Completed': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
                'Paused': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
                'Ready': 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
                'Draft': 'bg-slate-500/15 text-slate-400 border-slate-500/30',
              }[task.state];

              return (
                <div
                  key={task.id}
                  onClick={() => setSelectedId(task.id)}
                  className={`p-3.5 hover:bg-slate-800/40 cursor-pointer transition flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs ${
                    task.isDeleted ? 'bg-red-950/20' : ''
                  }`}
                >
                  {/* Left: Status Icon & Title */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {!task.isDeleted ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (task.state === 'In Progress') {
                            setTaskState(task.id, 'Paused');
                          } else if (task.state === 'Completed') {
                            setTaskState(task.id, 'Ready');
                          } else {
                            setTaskState(task.id, 'In Progress');
                          }
                        }}
                        className="p-1 rounded-md hover:bg-slate-800 transition shrink-0"
                        title="Quick-toggle state"
                      >
                        {task.state === 'In Progress' ? (
                          <Pause className="w-4 h-4 text-blue-400" />
                        ) : task.state === 'Completed' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : task.state === 'Paused' ? (
                          <Play className="w-4 h-4 text-amber-400" />
                        ) : (
                          <Circle className="w-4 h-4 text-indigo-400" />
                        )}
                      </button>
                    ) : (
                      <Trash2 className="w-4 h-4 text-red-400/60 shrink-0" />
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {/* Title: distinct strikethrough styling for soft-deleted vs completed */}
                        <span
                          className={`font-semibold truncate ${
                            task.isDeleted
                              ? 'line-through text-red-400/70 decoration-red-400/90 italic'
                              : task.state === 'Completed'
                              ? 'line-through text-slate-500 decoration-slate-500'
                              : 'text-slate-200'
                          }`}
                        >
                          {task.title || (
                            <span className="italic text-slate-500 font-normal">Untitled Action</span>
                          )}
                        </span>

                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${stateBadgeClass}`}
                        >
                          {task.state}
                        </span>

                        {task.isDeleted && (
                          <span className="text-[10px] text-red-400 font-mono uppercase bg-red-950/60 px-1.5 py-0.5 rounded border border-red-900/50">
                            Deleted
                          </span>
                        )}
                      </div>

                      {task.description && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Time spent (hours & mins on container view), delay tag, and actions */}
                  <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums text-xs">
                    <div className="text-right">
                      <div className="text-slate-200 font-semibold">
                        {formatContainerDuration(delayInfo.timeSpentSeconds)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        est. {formatMinutes(task.allocatedMinutes)}
                      </div>
                    </div>

                    {/* Delay indicator tag */}
                    {delayInfo.isDelayed ? (
                      <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px] font-semibold">
                        +{formatContainerDuration(delayInfo.delaySeconds)}
                      </span>
                    ) : task.state === 'Completed' ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px]">
                        On Time
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px]">
                        {formatContainerDuration(delayInfo.remainingSeconds)} left
                      </span>
                    )}

                    {/* Actions: Soft-delete or Restore/Permanent */}
                    {task.isDeleted ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            restoreTask(task.id);
                          }}
                          className="p-1 rounded hover:bg-emerald-500/20 text-emerald-400 transition"
                          title="Restore task (resets to Ready state)"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            permanentDeleteTask(task.id);
                          }}
                          className="p-1 rounded hover:bg-red-500/20 text-red-400 transition"
                          title="Permanently remove task"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (task.state === 'Draft') {
                            permanentDeleteTask(task.id);
                          } else {
                            softDeleteTask(task.id);
                          }
                        }}
                        className="p-1.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition"
                        title={task.state === 'Draft' ? 'Delete draft permanently' : 'Delete task (soft-delete)'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
