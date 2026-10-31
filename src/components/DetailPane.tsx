import React from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ContainerDetail } from './ContainerDetail';
import { TaskDetail } from './TaskDetail';
import { ROOT_CONTAINER_ID } from '../utils/sampleData';

interface DetailPaneProps {
  onOpenNewModal: (type: 'container' | 'task', parentId: string) => void;
}

export const DetailPane: React.FC<DetailPaneProps> = ({ onOpenNewModal }) => {
  const { selectedId, containers, tasks } = useWorkspace();

  if (selectedId in tasks) {
    return <TaskDetail task={tasks[selectedId]} />;
  }

  if (selectedId in containers) {
    return (
      <ContainerDetail
        container={containers[selectedId]}
        onOpenNewModal={onOpenNewModal}
      />
    );
  }

  // Fallback to Root
  if (containers[ROOT_CONTAINER_ID]) {
    return (
      <ContainerDetail
        container={containers[ROOT_CONTAINER_ID]}
        onOpenNewModal={onOpenNewModal}
      />
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center text-slate-500 text-xs">
      Select a folder or task to view details.
    </div>
  );
};
