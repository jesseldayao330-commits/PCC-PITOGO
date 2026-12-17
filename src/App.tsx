import {useEffect, useMemo, useState} from 'react';
import {Plus} from 'lucide-react';
import {BackupRestoreModal} from './components/BackupRestoreModal';
import {ConfirmDialog} from './components/ConfirmDialog';
import {MonthlyLedgerView} from './components/MonthlyLedgerView';
import {PaymentHistoryView} from './components/PaymentHistoryView';
import {PrintReportModal} from './components/PrintReportModal';
import {ReceiptModal} from './components/ReceiptModal';
import {RoomFormModal} from './components/RoomFormModal';
import {RoomsManagerView} from './components/RoomsManagerView';
import {YearlySummaryView} from './components/YearlySummaryView';
import {START_YEAR} from './data/initialRooms';
import {
  ActiveTab,
  ComputedMonthRow,
  DuplicateOrMatch,
  MonthEntry,
  RentalAppState,
  RoomTenant,
} from './types/rental';
import {exportMonthlyToExcel} from './utils/excelExport';
import {
  computeAllMonths,
  createDefaultState,
  createMonthLedgerFromRooms,
  findDuplicateOr,
  loadState,
  makeMonthKey,
  naturalRoomCompare,
  saveState,
} from './utils/ledger';

export default function App() {
  const [state, setState] = useState<RentalAppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('monthly');

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomTenant | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [roomPendingDelete, setRoomPendingDelete] = useState<RoomTenant | null>(null);
  const [printPreviewMode, setPrintPreviewMode] = useState<'monthly' | 'yearly' | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<{
    monthKey: string;
    row: ComputedMonthRow;
  } | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const activeMonthKey = makeMonthKey(state.selectedYear, state.selectedMonth);

  const computedMonths = useMemo(() => computeAllMonths(state.months), [state.months]);
  const activeRows = computedMonths[activeMonthKey] ?? [];

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (let y = START_YEAR; y <= START_YEAR + 9; y++) {
      years.add(y);
    }
    for (const key of Object.keys(state.months)) {
      const y = Number(key.split('-')[0]);
      if (Number.isFinite(y) && y >= START_YEAR) years.add(y);
    }
    years.add(state.selectedYear);
    return Array.from(years).sort((a, b) => a - b);
  }, [state.months, state.selectedYear]);

  const handleChangePeriod = (year: number, month: number) => {
    const clampedYear = Math.max(START_YEAR, year);
    const key = makeMonthKey(clampedYear, month);

    setState((prev) => {
      const nextMonths = {...prev.months};
      if (!nextMonths[key]) {
        nextMonths[key] = createMonthLedgerFromRooms(key, prev.rooms);
      }
      return {
        ...prev,
        selectedYear: clampedYear,
        selectedMonth: month,
        months: nextMonths,
      };
    });
  };

  const handleUpdateEntry = (
    monthKey: string,
    roomId: string,
    patch: Partial<Pick<MonthEntry, 'amountPaid' | 'datePaid' | 'orNo' | 'remarks'>>,
  ): DuplicateOrMatch | null => {
    if (patch.orNo !== undefined) {
      const dup = findDuplicateOr(state.months, patch.orNo, monthKey, roomId);
      if (dup) {
        return dup;
      }
    }

    setState((prev) => {
      const ledger = prev.months[monthKey];
      if (!ledger || !ledger.entries[roomId]) return prev;

      return {
        ...prev,
        months: {
          ...prev.months,
          [monthKey]: {
            ...ledger,
            entries: {
              ...ledger.entries,
              [roomId]: {
                ...ledger.entries[roomId],
                ...patch,
              },
            },
          },
        },
      };
    });

    return null;
  };

  const openAddRoomModal = () => {
    setEditingRoom(null);
    setRoomModalOpen(true);
  };

  const openEditRoomById = (roomId: string) => {
    const masterRoom = state.rooms.find((r) => r.id === roomId);
    const currentEntry = state.months[activeMonthKey]?.entries[roomId];
    if (masterRoom) {
      setEditingRoom(masterRoom);
      setRoomModalOpen(true);
    } else if (currentEntry) {
      setEditingRoom({
        id: currentEntry.roomId,
        roomNo: currentEntry.roomNo,
        name: currentEntry.name,
        defaultDue: currentEntry.baseDue,
      });
      setRoomModalOpen(true);
    }
  };

  const handleSaveRoom = (data: {
    roomNo: string;
    name: string;
    defaultDue: number;
  }) => {
    if (editingRoom) {
      // Edit existing room & sync active/future months
      setState((prev) => {
        const existsInMaster = prev.rooms.some((r) => r.id === editingRoom.id);
        const updatedRooms = existsInMaster
          ? prev.rooms.map((r) =>
              r.id === editingRoom.id
                ? {
                    ...r,
                    roomNo: data.roomNo,
                    name: data.name,
                    defaultDue: data.defaultDue,
                  }
                : r,
            )
          : [
              ...prev.rooms,
              {
                id: editingRoom.id,
                roomNo: data.roomNo,
                name: data.name,
                defaultDue: data.defaultDue,
              },
            ];

        const updatedMonths = {...prev.months};
        for (const [mKey, ledger] of Object.entries(updatedMonths)) {
          if (mKey >= activeMonthKey && ledger.entries[editingRoom.id]) {
            updatedMonths[mKey] = {
              ...ledger,
              entries: {
                ...ledger.entries,
                [editingRoom.id]: {
                  ...ledger.entries[editingRoom.id],
                  roomNo: data.roomNo,
                  name: data.name,
                  baseDue: data.defaultDue,
                },
              },
            };
          }
        }

        return {
          ...prev,
          rooms: updatedRooms,
          months: updatedMonths,
        };
      });
    } else {
      // Add new room to master list & current/future opened months
      const newId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newRoom: RoomTenant = {
        id: newId,
        roomNo: data.roomNo,
        name: data.name,
        defaultDue: data.defaultDue,
      };

      setState((prev) => {
        const updatedRooms = [...prev.rooms, newRoom].sort((a, b) =>
          naturalRoomCompare(a.roomNo, b.roomNo),
        );

        const updatedMonths = {...prev.months};
        for (const [mKey, ledger] of Object.entries(updatedMonths)) {
          if (mKey >= activeMonthKey) {
            const nextOrder = [...ledger.roomOrder, newId];
            updatedMonths[mKey] = {
              ...ledger,
              roomOrder: nextOrder,
              entries: {
                ...ledger.entries,
                [newId]: {
                  roomId: newId,
                  roomNo: newRoom.roomNo,
                  name: newRoom.name,
                  baseDue: newRoom.defaultDue,
                  amountPaid: '',
                  datePaid: '',
                  orNo: '',
                  remarks: '',
                },
              },
            };
          }
        }

        return {
          ...prev,
          rooms: updatedRooms,
          months: updatedMonths,
        };
      });
    }

    setRoomModalOpen(false);
    setEditingRoom(null);
  };

  const requestDeleteRoomById = (roomId: string) => {
    const masterRoom = state.rooms.find((r) => r.id === roomId);
    const currentEntry = state.months[activeMonthKey]?.entries[roomId];
    if (masterRoom) {
      setRoomPendingDelete(masterRoom);
    } else if (currentEntry) {
      setRoomPendingDelete({
        id: currentEntry.roomId,
        roomNo: currentEntry.roomNo,
        name: currentEntry.name,
        defaultDue: currentEntry.baseDue,
      });
    }
  };

  const confirmDeleteRoom = () => {
    if (!roomPendingDelete) return;
    const targetId = roomPendingDelete.id;

    setState((prev) => {
      const updatedRooms = prev.rooms.filter((r) => r.id !== targetId);
      const updatedMonths = {...prev.months};

      for (const [mKey, ledger] of Object.entries(updatedMonths)) {
        if (mKey >= activeMonthKey && ledger.entries[targetId]) {
          const nextEntries = {...ledger.entries};
          delete nextEntries[targetId];
          updatedMonths[mKey] = {
            ...ledger,
            entries: nextEntries,
            roomOrder: ledger.roomOrder.filter((id) => id !== targetId),
          };
        }
      }

      return {
        ...prev,
        rooms: updatedRooms,
        months: updatedMonths,
      };
    });

    setRoomPendingDelete(null);
  };

  const handleJumpToMonth = (year: number, month: number) => {
    handleChangePeriod(year, month);
    setActiveTab('monthly');
  };

  const handlePrint = (mode: 'monthly' | 'yearly') => {
    setPrintPreviewMode(mode);
    try {
      if (window.self === window.top) {
        setTimeout(() => window.print(), 100);
      }
    } catch {
      // Sandboxed iframe: PrintReportModal provides Download Printable Report & Open in New Tab
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className={printPreviewMode || receiptTarget ? 'no-print' : ''}>
      {/* Three-Zone Top Bar */}
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('monthly')}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg"
          >
            Pitogo Commercial Center
          </button>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
            <button
              type="button"
              onClick={() => setActiveTab('monthly')}
              className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'monthly'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Ledger
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'history'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Payment History
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('yearly')}
              className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'yearly'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Yearly Summary
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rooms')}
              className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'rooms'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Rooms &amp; Tenants
            </button>
            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              className="border-b-2 border-transparent py-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Backup &amp; Restore
            </button>
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={openAddRoomModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Add Room
            </button>
          </div>
        </div>

        {/* Mobile Sub-Navigation */}
        <div className="flex items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          <button
            type="button"
            onClick={() => setActiveTab('monthly')}
            className={`text-xs font-medium whitespace-nowrap shrink-0 ${
              activeTab === 'monthly' ? 'text-teal-700' : 'text-slate-600'
            }`}
          >
            Monthly Ledger
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`text-xs font-medium whitespace-nowrap shrink-0 ${
              activeTab === 'history' ? 'text-teal-700' : 'text-slate-600'
            }`}
          >
            Payment History
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('yearly')}
            className={`text-xs font-medium whitespace-nowrap shrink-0 ${
              activeTab === 'yearly' ? 'text-teal-700' : 'text-slate-600'
            }`}
          >
            Yearly Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`text-xs font-medium whitespace-nowrap shrink-0 ${
              activeTab === 'rooms' ? 'text-teal-700' : 'text-slate-600'
            }`}
          >
            Rooms &amp; Tenants
          </button>
          <button
            type="button"
            onClick={() => setBackupModalOpen(true)}
            className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
          >
            Backup &amp; Restore
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="no-print mb-5">
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Pitogo Commercial Center Monthly Rentals
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeTab === 'monthly' &&
              'Record monthly rent payments, track automatic unpaid balance carry-overs, and export reports.'}
            {activeTab === 'history' &&
              'Browse all paid and partially paid rental records and print official receipts.'}
            {activeTab === 'yearly' &&
              'Review room-by-room rent collections across all twelve months from January to December.'}
            {activeTab === 'rooms' &&
              'Add, edit, or remove rooms and tenants included when new monthly ledgers are opened.'}
          </p>
        </div>

        {activeTab === 'monthly' && (
          <MonthlyLedgerView
            selectedYear={state.selectedYear}
            selectedMonth={state.selectedMonth}
            availableYears={availableYears}
            monthKey={activeMonthKey}
            rows={activeRows}
            rooms={state.rooms}
            onChangePeriod={handleChangePeriod}
            onUpdateEntry={handleUpdateEntry}
            onAddRoom={openAddRoomModal}
            onEditRoom={openEditRoomById}
            onDeleteRoom={requestDeleteRoomById}
            onExportExcel={() => exportMonthlyToExcel(activeMonthKey, activeRows)}
            onPrint={() => handlePrint('monthly')}
            onViewReceipt={(row) =>
              setReceiptTarget({monthKey: activeMonthKey, row})
            }
          />
        )}

        {activeTab === 'history' && (
          <PaymentHistoryView
            computedMonths={computedMonths}
            availableYears={availableYears}
            onViewReceipt={(monthKey, row) => setReceiptTarget({monthKey, row})}
            onJumpToMonth={handleJumpToMonth}
          />
        )}

        {activeTab === 'yearly' && (
          <YearlySummaryView
            selectedYear={state.selectedYear}
            availableYears={availableYears}
            rooms={state.rooms}
            computedMonths={computedMonths}
            onChangeYear={(yr) => handleChangePeriod(yr, state.selectedMonth)}
            onJumpToMonth={handleJumpToMonth}
            onPrint={() => handlePrint('yearly')}
          />
        )}

        {activeTab === 'rooms' && (
          <RoomsManagerView
            rooms={state.rooms}
            onAddRoom={openAddRoomModal}
            onEditRoom={(room) => {
              setEditingRoom(room);
              setRoomModalOpen(true);
            }}
            onDeleteRoom={(room) => setRoomPendingDelete(room)}
          />
        )}
      </main>
      </div>

      {/* Modals */}
      <ReceiptModal
        open={receiptTarget !== null}
        monthKey={receiptTarget?.monthKey ?? activeMonthKey}
        row={receiptTarget?.row ?? null}
        onClose={() => setReceiptTarget(null)}
      />
      <PrintReportModal
        open={printPreviewMode !== null}
        mode={printPreviewMode ?? 'monthly'}
        monthKey={activeMonthKey}
        monthRows={activeRows}
        selectedYear={state.selectedYear}
        rooms={state.rooms}
        computedMonths={computedMonths}
        onClose={() => setPrintPreviewMode(null)}
      />
      <RoomFormModal
        open={roomModalOpen}
        editingRoom={editingRoom}
        existingRooms={state.rooms}
        onSave={handleSaveRoom}
        onClose={() => {
          setRoomModalOpen(false);
          setEditingRoom(null);
        }}
      />

      <BackupRestoreModal
        open={backupModalOpen}
        state={state}
        onRestore={(restored) => setState(restored)}
        onResetToDefault={() => setState(createDefaultState())}
        onClose={() => setBackupModalOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(roomPendingDelete)}
        title="Delete Room / Tenant"
        message={
          roomPendingDelete
            ? `Remove ${roomPendingDelete.roomNo} (${roomPendingDelete.name}) from the active ledger and future months? Past months with prior records will remain in history.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDeleteRoom}
        onCancel={() => setRoomPendingDelete(null)}
      />
    </div>
  );
}
