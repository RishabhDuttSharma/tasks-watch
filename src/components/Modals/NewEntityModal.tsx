import React, { useState } from 'react';
import { Folder, Clock, X, Plus } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

interface NewEntityModalProps {
  isOpen: boolean;
  type: 'container' | 'task';
  defaultParentId: string;
  onClose: () => void;
}

export const NewEntityModal: React.FC<NewEntityModalProps> = ({
  isOpen,
  type,
  defaultParentId,
  onClose,
}) => {
  const { containers, createContainer, createTask } = useWorkspace();

  const [parentId, setParentId] = useState(defaultParentId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [allocHours, setAllocHours] = useState(0);
  const [allocMins, setAllocMins] = useState(30);
  const [scheduledStart, setScheduledStart] = useState('');
  const [scheduledEnd, setScheduledEnd] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (type === 'container') {
      createContainer(parentId, title, description);
    } else {
      const totalMinutes = Math.max(1, allocHours * 60 + allocMins);
      createTask(
        parentId,
        title,
        totalMinutes,
        description,
        scheduledStart || undefined,
        scheduledEnd || undefined
      );
    }

    onClose();
    // Reset fields
    setTitle('');
    setDescription('');
    setAllocHours(0);
    setAllocMins(30);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            {type === 'container' ? (
              <Folder className="w-5 h-5 text-blue-400" />
            ) : (
              <Clock className="w-5 h-5 text-blue-400" />
            )}
            <h3 className="text-base font-bold text-slate-100">
              Create New {type === 'container' ? 'Folder' : 'Task'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Target Parent Container */}
          <div className="space-y-1">
            <label className="text-slate-400 font-medium">Inside Folder:</label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-slate-200 focus:outline-hidden focus:border-blue-500"
            >
              {Object.values(containers).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {/* Title */}
          <div className="space-y-1">
            <label className="text-slate-400 font-medium">
              {type === 'container' ? 'Folder Name' : 'Task Title'} *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'container' ? 'e.g. Q4 Sprint, Backend API, Client Alpha' : 'e.g. Write migration script, Design logo'}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-slate-100 placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
              autoFocus
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-slate-400 font-medium">Description (Optional)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context, deliverables, or objectives..."
              rows={2}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-slate-200 placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* If Task: Allocated / Estimated Time */}
          {type === 'task' && (
            <div className="space-y-3 pt-1 border-t border-slate-800/80">
              <div className="space-y-1">
                <label className="text-slate-400 font-medium">
                  Allocated / Estimated Time:
                </label>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={allocHours}
                      onChange={(e) => setAllocHours(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-16 bg-slate-950 border border-slate-800 rounded-lg p-2 text-center text-sm font-mono font-bold text-slate-100"
                    />
                    <span className="text-slate-400">hours</span>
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
                    <span className="text-slate-400">mins</span>
                  </div>
                </div>
              </div>

              {/* Optional Schedule */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Scheduled Start:</label>
                  <input
                    type="datetime-local"
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-md p-1.5 text-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Scheduled End:</label>
                  <input
                    type="datetime-local"
                    value={scheduledEnd}
                    onChange={(e) => setScheduledEnd(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-md p-1.5 text-slate-200 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-semibold transition shadow-md shadow-blue-600/30"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create {type === 'container' ? 'Folder' : 'Task'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
