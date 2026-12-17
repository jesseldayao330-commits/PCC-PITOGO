import {Pencil, Plus, Trash2} from 'lucide-react';
import {RoomTenant} from '../types/rental';
import {formatCurrency} from '../utils/ledger';

interface RoomsManagerViewProps {
  rooms: RoomTenant[];
  onAddRoom: () => void;
  onEditRoom: (room: RoomTenant) => void;
  onDeleteRoom: (room: RoomTenant) => void;
}

export function RoomsManagerView({
  rooms,
  onAddRoom,
  onEditRoom,
  onDeleteRoom,
}: RoomsManagerViewProps) {
  const totalBaseRent = rooms.reduce((sum, r) => sum + r.defaultDue, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Rooms &amp; Tenants Master List
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'} configured
            <span aria-hidden="true"> · </span>
            Standard monthly collectible: {formatCurrency(totalBaseRent)}
          </p>
        </div>

        <button
          type="button"
          onClick={onAddRoom}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Room / Tenant
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 whitespace-nowrap">#</th>
                <th className="px-4 py-3 whitespace-nowrap">Room #</th>
                <th className="px-4 py-3 whitespace-nowrap">Tenant Name</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  Monthly Amount Due
                </th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rooms.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    No rooms configured yet. Click &ldquo;Add Room / Tenant&rdquo; to begin.
                  </td>
                </tr>
              ) : (
                rooms.map((room, index) => (
                  <tr key={room.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono text-xs text-slate-400 tabular-nums">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {room.roomNo}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {room.name || <span className="font-normal italic text-slate-400">Vacant</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(room.defaultDue)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditRoom(room)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRoom(room)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:border-red-200 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
