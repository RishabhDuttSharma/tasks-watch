import React from 'react';
import { Trash2, AlertTriangle } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export const DeleteConfirmModal: React.FC = () => {
  const {
    deleteConfirm,
    setDeleteConfirm,
    deleteContainer,
    deleteTask,
    getDescendantContainers,
    getDescendantTasks,
  } = useWorkspace();

  if (!deleteConfirm) return null;

  const { entity, type } = deleteConfirm;

  const isContainer = type === 'container';
  const childFoldersCount = isContainer ? getDescendantContainers(entity.id).length : 0;
  const childTasksCount = isContainer ? getDescendantTasks(entity.id).length : 0;

  const handleConfirm = () => {
    if (isContainer) {
      deleteContainer(entity.id);
    } else {
      deleteTask(entity.id);
    }
    setDeleteConfirm(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-red-500/15 text-red-400 border border-red-500/30 shrink-0">
            <Trash2 className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-100">
              Delete {isContainer ? 'Folder' : 'Task'}?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete <span className="font-semibold text-slate-100 font-mono">"{entity.title}"</span>?
              {isContainer && (childFoldersCount > 0 || childTasksCount > 0) && (
                <span className="block mt-2 text-red-300">
                  This will recursively delete {childFoldersCount} nested sub-folder(s) and {childTasksCount} task(s). This action cannot be undone.
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={() => setDeleteConfirm(null)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition shadow-md shadow-red-600/30"
          >
            Delete Permanently
          </button>
        </div>
      </div>
    </div>
  );
};
