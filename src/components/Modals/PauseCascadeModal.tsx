import React from 'react';
import { Pause, AlertTriangle } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export const PauseCascadeModal: React.FC = () => {
  const {
    pauseContainerConfirm,
    setPauseContainerConfirm,
    pauseContainerTasks,
    getDescendantTasks,
  } = useWorkspace();

  if (!pauseContainerConfirm) return null;

  const descTasks = getDescendantTasks(pauseContainerConfirm.id);
  const runningTasks = descTasks.filter((t) => t.state === 'In Progress');

  const handleConfirm = () => {
    pauseContainerTasks(pauseContainerConfirm.id);
    setPauseContainerConfirm(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
            <Pause className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-100">
              Pause All Active Actions?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pausing goal <span className="font-semibold text-slate-100 font-mono">"{pauseContainerConfirm.title}"</span> will cause all active running actions ({runningTasks.length}) inside this goal and any sub-goals to move into the <span className="text-amber-400 font-semibold">Paused</span> state.
            </p>
          </div>
        </div>

        {/* Affected running tasks list preview */}
        {runningTasks.length > 0 && (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1.5 text-xs max-h-36 overflow-y-auto">
            <div className="text-[11px] text-slate-400 font-medium">Affected Actions to be paused:</div>
            {runningTasks.map((t) => (
              <div key={t.id} className="text-slate-200 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span className="truncate">{t.title}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={() => setPauseContainerConfirm(null)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition shadow-md shadow-amber-500/20"
          >
            OK, Pause Actions
          </button>
        </div>
      </div>
    </div>
  );
};
