import React from 'react';
import { FolderPlus, Layers } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ContainerDetail } from './ContainerDetail';
import { TaskDetail } from './TaskDetail';

export const DetailPane: React.FC = () => {
  const { selectedId, containers, tasks, createContainer } = useWorkspace();

  if (selectedId && tasks[selectedId]) {
    return <TaskDetail key={tasks[selectedId].id} task={tasks[selectedId]} />;
  }

  if (selectedId && containers[selectedId]) {
    return <ContainerDetail key={containers[selectedId].id} container={containers[selectedId]} />;
  }

  // Fallback to first available container if any exist
  const firstContainer = Object.values(containers).find((c) => !c.isDeleted);
  if (firstContainer) {
    return <ContainerDetail key={firstContainer.id} container={firstContainer} />;
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 text-xs space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center text-blue-400">
        <Layers className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-slate-200">No Goal Selected</h3>
        <p className="text-slate-400 max-w-xs">
          Select a goal from the explorer or create a new one to begin tracking work.
        </p>
      </div>
      <button
        onClick={() => createContainer(null, '')}
        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs shadow-md shadow-blue-600/30 transition"
      >
        <FolderPlus className="w-4 h-4" />
        <span>Create Top-Level Goal</span>
      </button>
    </div>
  );
};
