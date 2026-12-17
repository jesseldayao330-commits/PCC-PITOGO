import {useRef, useState} from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {RentalAppState} from '../types/rental';
import {normalizeState} from '../utils/ledger';
import {downloadPortableHtml} from '../utils/portableHtml';

interface BackupRestoreModalProps {
  open: boolean;
  state: RentalAppState;
  onRestore: (newState: RentalAppState) => void;
  onResetToDefault: () => void;
  onClose: () => void;
}

export function BackupRestoreModal({
  open,
  state,
  onRestore,
  onResetToDefault,
  onClose,
}: BackupRestoreModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<{type: 'success' | 'error'; text: string} | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const monthCount = Object.keys(state.months).length;

  const handleDownloadBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Pitogo Commercial Center Monthly Rentals',
      ...state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pitogo-rentals-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg({
      type: 'success',
      text: 'Backup JSON file downloaded successfully.',
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.rooms) || typeof parsed.months !== 'object') {
          setStatusMsg({
            type: 'error',
            text: 'Invalid backup file format. Please select a valid Pitogo Rentals JSON backup.',
          });
          return;
        }
        const normalized = normalizeState(parsed);
        onRestore(normalized);
        setStatusMsg({
          type: 'success',
          text: `Restored ${normalized.rooms.length} rooms and ${Object.keys(normalized.months).length} monthly records.`,
        });
      } catch {
        setStatusMsg({
          type: 'error',
          text: 'Could not parse the selected file. Ensure it is a valid JSON backup.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadOfflineHtml = () => {
    downloadPortableHtml(state);
    setStatusMsg({
      type: 'success',
      text: 'Single-file offline HTML copy downloaded with your current data.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3
              id="backup-modal-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Backup, Restore &amp; Offline File
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Data saves automatically in this browser ({state.rooms.length} rooms · {monthCount}{' '}
              {monthCount === 1 ? 'month' : 'months'} recorded).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {statusMsg && (
            <div
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
                statusMsg.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {statusMsg.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Backup & Restore */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <Download className="h-4 w-4" />
              Download Backup (.json)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              Restore Backup (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Portable Single-HTML Download */}
          <div className="border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-slate-900">
                  Portable Single HTML File
                </div>
                <div className="text-xs text-slate-500">
                  Save a standalone .html copy with all current records to run offline anywhere.
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadOfflineHtml}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileCode2 className="h-4 w-4 text-teal-700" />
                Download HTML
              </button>
            </div>
          </div>

          {/* Reset Section */}
          <div className="border-t border-slate-100 pt-4">
            {!confirmReset ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Reset to Starting Data
                  </div>
                  <div className="text-xs text-slate-500">
                    Clears recorded payments and restores the 13 initial rooms for January 2026.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Data
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3.5">
                <p className="text-xs font-medium text-red-900">
                  Are you sure? This will erase all saved monthly payments and restore the 13 default rooms.
                </p>
                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetToDefault();
                      setConfirmReset(false);
                      setStatusMsg({
                        type: 'success',
                        text: 'Restored default Pitogo Commercial Center starting data.',
                      });
                    }}
                    className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Yes, Reset Everything
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
