import React, { useState, useEffect } from 'react';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { DetailPane } from './components/DetailPane';
import { ConflictModal } from './components/Modals/ConflictModal';
import { PauseCascadeModal } from './components/Modals/PauseCascadeModal';
import { DeleteConfirmModal } from './components/Modals/DeleteConfirmModal';
import { NewEntityModal } from './components/Modals/NewEntityModal';
import { DataModal } from './components/Modals/DataModal';
import { ROOT_CONTAINER_ID } from './utils/sampleData';

const ChronoFlowContent: React.FC = () => {
  const { selectedId, tasks, setTaskState } = useWorkspace();

  // Modals state
  const [dataModalMode, setDataModalMode] = useState<'export' | 'import' | null>(null);
  const [newModalConfig, setNewModalConfig] = useState<{
    isOpen: boolean;
    type: 'container' | 'task';
    parentId: string;
  }>({
    isOpen: false,
    type: 'task',
    parentId: ROOT_CONTAINER_ID,
  });

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid intercepting input or textarea keystrokes
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      // Spacebar: Play/Pause selected task if a task is selected
      if (e.code === 'Space') {
        if (selectedId && tasks[selectedId]) {
          e.preventDefault();
          const task = tasks[selectedId];
          if (task.state === 'In Progress') {
            setTaskState(task.id, 'Paused');
          } else if (task.state !== 'Completed') {
            setTaskState(task.id, 'In Progress');
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedId, tasks, setTaskState]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 font-sans select-none">
      {/* 1. macOS Titlebar */}
      <TitleBar
        onOpenDataModal={(mode) => setDataModalMode(mode)}
        onOpenNewModal={(type, parentId) =>
          setNewModalConfig({ isOpen: true, type, parentId })
        }
      />

      {/* 2. Main Split Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Hierarchy Explorer Sidebar */}
        <Sidebar
          onOpenNewModal={(type, parentId) =>
            setNewModalConfig({ isOpen: true, type, parentId })
          }
        />

        {/* Right Detail Pane */}
        <main className="flex-1 h-full overflow-hidden flex flex-col bg-slate-900/40">
          <DetailPane
            onOpenNewModal={(type, parentId) =>
              setNewModalConfig({ isOpen: true, type, parentId })
            }
          />
        </main>
      </div>

      {/* Interactive Modals */}
      <ConflictModal />
      <PauseCascadeModal />
      <DeleteConfirmModal />

      <NewEntityModal
        isOpen={newModalConfig.isOpen}
        type={newModalConfig.type}
        defaultParentId={newModalConfig.parentId}
        onClose={() => setNewModalConfig((prev) => ({ ...prev, isOpen: false }))}
      />

      <DataModal
        isOpen={dataModalMode !== null}
        mode={dataModalMode || 'export'}
        onClose={() => setDataModalMode(null)}
      />
    </div>
  );
};

export default function App() {
  return (
    <WorkspaceProvider>
      <ChronoFlowContent />
    </WorkspaceProvider>
  );
}
