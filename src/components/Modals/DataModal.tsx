import React, { useState } from 'react';
import { Download, Upload, Copy, Check, X, FileJson, AlertCircle } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

interface DataModalProps {
  isOpen: boolean;
  mode: 'export' | 'import';
  onClose: () => void;
}

export const DataModal: React.FC<DataModalProps> = ({ isOpen, mode, onClose }) => {
  const { exportWorkspace, importWorkspace } = useWorkspace();

  const [copied, setCopied] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const exportString = exportWorkspace();

  const handleCopy = () => {
    navigator.clipboard.writeText(exportString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = () => {
    const blob = new Blob([exportString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chronoflow_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setImportJson(text);
      setErrorMessage(null);
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!importJson.trim()) {
      setErrorMessage('Please paste JSON data or choose a file.');
      return;
    }

    const res = importWorkspace(importJson);
    if (res.success) {
      setSuccessMessage('Workspace imported successfully!');
      setTimeout(() => {
        onClose();
        setSuccessMessage(null);
        setImportJson('');
      }, 1200);
    } else {
      setErrorMessage(res.error || 'Failed to import workspace.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 text-xs">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            {mode === 'export' ? (
              <Download className="w-5 h-5 text-blue-400" />
            ) : (
              <Upload className="w-5 h-5 text-blue-400" />
            )}
            <h3 className="text-base font-bold text-slate-100">
              {mode === 'export' ? 'Backup Workspace (Export)' : 'Restore Workspace (Import)'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'export' ? (
          <div className="space-y-4">
            <p className="text-slate-300">
              Save your folders, tasks, time logs, and notes to a JSON file or copy to your clipboard.
            </p>

            <textarea
              readOnly
              value={exportString}
              rows={8}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-[11px] text-slate-300 select-all focus:outline-hidden"
            />

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied to Clipboard' : 'Copy JSON'}</span>
              </button>

              <button
                onClick={handleDownloadFile}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition shadow-md shadow-blue-600/30"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .JSON File</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-slate-300">
              Paste exported ChronoFlow JSON data below or upload a previously exported file.
            </p>

            <div>
              <label className="block text-slate-400 mb-1.5">Upload .json file:</label>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="w-full text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 cursor-pointer"
              />
            </div>

            <textarea
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder="Or paste JSON payload here..."
              rows={6}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-[11px] text-slate-300 focus:outline-hidden focus:border-blue-500"
            />

            {errorMessage && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <Check className="w-4 h-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition"
              >
                Cancel
              </button>
              <button
                onClick={handleImportSubmit}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition shadow-md shadow-blue-600/30"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Workspace</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
