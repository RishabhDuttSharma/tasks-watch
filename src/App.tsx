import React, { useState, useEffect } from 'react';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { DetailPane } from './components/DetailPane';
import { ConflictModal } from './components/Modals/ConflictModal';
import { PauseCascadeModal } from './components/Modals/PauseCascadeModal';
import { DataModal } from './components/Modals/DataModal';

const ChronoFlowContent: React.FC = () => {
  const { selectedId, tasks, setTaskState } = useWorkspace();

  // Data backup / restore modal
  const [dataModalMode, setDataModalMode] = useState<'export' | 'import' | null>(null);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid intercepting inputs or textareas
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      // Spacebar: Play/Pause selected task if active
      if (e.code === 'Space') {
        if (selectedId && tasks[selectedId]) {
          e.preventDefault();
          const task = tasks[selectedId];
          if (!task.isDeleted) {
            if (task.state === 'In Progress') {
              setTaskState(task.id, 'Paused');
            } else if (task.state !== 'Completed') {
              setTaskState(task.id, 'In Progress');
            }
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
      <TitleBar onOpenDataModal={(mode) => setDataModalMode(mode)} />

      {/* 2. Main Split Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Hierarchy Explorer Sidebar */}
        <Sidebar />

        {/* Right Detail Pane */}
        <main className="flex-1 h-full overflow-hidden flex flex-col bg-slate-900/40">
          <DetailPane />
        </main>
      </div>

      {/* Interactive Flow Modals */}
      <ConflictModal />
      <PauseCascadeModal />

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
