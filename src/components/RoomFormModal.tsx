import {useEffect, useState} from 'react';
import {X} from 'lucide-react';
import {RoomTenant} from '../types/rental';

interface RoomFormModalProps {
  open: boolean;
  editingRoom: RoomTenant | null;
  existingRooms: RoomTenant[];
  onSave: (data: {roomNo: string; name: string; defaultDue: number}) => void;
  onClose: () => void;
}

export function RoomFormModal({
  open,
  editingRoom,
  existingRooms,
  onSave,
  onClose,
}: RoomFormModalProps) {
  const [roomNo, setRoomNo] = useState('');
  const [name, setName] = useState('');
  const [defaultDue, setDefaultDue] = useState('2800');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (editingRoom) {
        setRoomNo(editingRoom.roomNo);
        setName(editingRoom.name);
        setDefaultDue(String(editingRoom.defaultDue));
      } else {
        setRoomNo('');
        setName('');
        setDefaultDue('2800');
      }
      setError('');
    }
  }, [open, editingRoom]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedRoom = roomNo.trim();
    const trimmedName = name.trim();
    const parsedDue = Number(defaultDue);

    if (!trimmedRoom) {
      setError('Please enter a Room #.');
      return;
    }
    if (!Number.isFinite(parsedDue) || parsedDue < 0) {
      setError('Please enter a valid monthly Amount Due.');
      return;
    }

    const duplicateRoom = existingRooms.find(
      (r) =>
        r.id !== editingRoom?.id &&
        r.roomNo.trim().toLowerCase() === trimmedRoom.toLowerCase(),
    );
    if (duplicateRoom) {
      setError(`Room "${trimmedRoom}" already exists (${duplicateRoom.name}).`);
      return;
    }

    onSave({
      roomNo: trimmedRoom,
      name: trimmedName,
      defaultDue: parsedDue,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <h3
            id="room-modal-title"
            className="font-display text-lg font-semibold text-slate-900"
          >
            {editingRoom ? 'Edit Room / Tenant' : 'Add Room / Tenant'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="room-no-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Room #
            </label>
            <input
              id="room-no-input"
              type="text"
              value={roomNo}
              onChange={(e) => setRoomNo(e.target.value)}
              placeholder="e.g. B1-F1-14"
              autoFocus
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="tenant-name-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Tenant Name
            </label>
            <input
              id="tenant-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Juan D. Dela Cruz"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="monthly-due-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Monthly Amount Due (PHP)
            </label>
            <input
              id="monthly-due-input"
              type="number"
              step="0.01"
              min="0"
              value={defaultDue}
              onChange={(e) => setDefaultDue(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              {editingRoom ? 'Save Changes' : 'Add Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
