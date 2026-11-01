import React from 'react';
import { AlertTriangle, Clock, ArrowRight, Pause, Play } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export const ConflictModal: React.FC = () => {
  const {
    conflictModalData,
    setConflictModalData,
    forceStartTaskAndPauseOther,
    setSelectedId,
  } = useWorkspace();

  if (!conflictModalData) return null;

  const { currentTask, targetTask } = conflictModalData;

  const handleGoToPrevious = () => {
    setSelectedId(currentTask.id);
    setConflictModalData(null);
  };

  const handleContinueAndPausePrevious = () => {
    forceStartTaskAndPauseOther(targetTask.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-100">
              Active Action Conflict
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Only one action can be in progress at a time. Another action is already clocking active seconds.
            </p>
          </div>
        </div>

        {/* Comparison Strip */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-amber-400">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              Currently Active:
            </span>
            <span className="font-semibold text-slate-200 truncate max-w-[200px]">
              {currentTask.title}
            </span>
          </div>

          <div className="border-t border-slate-800/80 pt-2 flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-blue-400">
              <Play className="w-3 h-3" />
              You want to start:
            </span>
            <span className="font-semibold text-slate-200 truncate max-w-[200px]">
              {targetTask.title}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2 pt-2">
          {/* Option A: Pause previous & continue */}
          <button
            onClick={handleContinueAndPausePrevious}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition shadow-md shadow-blue-600/30"
          >
            <Pause className="w-4 h-4" />
            <span>Pause "{currentTask.title.slice(0, 20)}..." &amp; Start This Action</span>
          </button>

          {/* Option B: Go to previous action */}
          <button
            onClick={handleGoToPrevious}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700 transition"
          >
            <ArrowRight className="w-4 h-4" />
            <span>Go to Active Action</span>
          </button>

          {/* Cancel */}
          <button
            onClick={() => setConflictModalData(null)}
            className="w-full py-2 text-xs text-slate-400 hover:text-slate-200 transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
