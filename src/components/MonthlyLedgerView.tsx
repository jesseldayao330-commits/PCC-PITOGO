import {useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {MONTH_NAMES, START_YEAR} from '../data/initialRooms';
import {
  ComputedMonthRow,
  DuplicateOrMatch,
  MonthEntry,
  PaymentFilter,
  RoomTenant,
} from '../types/rental';
import {formatCurrency, formatMonthLabel} from '../utils/ledger';

interface MonthlyLedgerViewProps {
  selectedYear: number;
  selectedMonth: number;
  availableYears: number[];
  monthKey: string;
  rows: ComputedMonthRow[];
  rooms: RoomTenant[];
  onChangePeriod: (year: number, month: number) => void;
  onUpdateEntry: (
    monthKey: string,
    roomId: string,
    patch: Partial<Pick<MonthEntry, 'amountPaid' | 'datePaid' | 'orNo' | 'remarks'>>,
  ) => DuplicateOrMatch | null;
  onAddRoom: () => void;
  onEditRoom: (roomId: string) => void;
  onDeleteRoom: (roomId: string) => void;
  onExportExcel: () => void;
  onPrint: () => void;
  onViewReceipt: (row: ComputedMonthRow) => void;
}

export function MonthlyLedgerView({
  selectedYear,
  selectedMonth,
  availableYears,
  monthKey,
  rows,
  onChangePeriod,
  onUpdateEntry,
  onAddRoom,
  onEditRoom,
  onDeleteRoom,
  onExportExcel,
  onPrint,
  onViewReceipt,
}: MonthlyLedgerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<PaymentFilter>('all');
  const [orDrafts, setOrDrafts] = useState<Record<string, string>>({});
  const [orError, setOrError] = useState<string | null>(null);
  const [errorRoomKey, setErrorRoomKey] = useState<string | null>(null);

  const totalDue = rows.reduce((sum, r) => sum + r.amountDue, 0);
  const totalPaid = rows.reduce((sum, r) => sum + r.amountPaidNum, 0);
  const totalBalance = rows.reduce((sum, r) => sum + r.balance, 0);

  const paidCount = rows.filter((r) => r.status === 'Paid').length;
  const partialCount = rows.filter((r) => r.status === 'Partial').length;
  const unpaidCount = rows.filter((r) => r.status === 'Unpaid').length;

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredRows = rows.filter((row) => {
    const matchesSearch =
      !normalizedSearch ||
      row.name.toLowerCase().includes(normalizedSearch) ||
      row.roomNo.toLowerCase().includes(normalizedSearch);
    const matchesFilter =
      filter === 'all'
        ? true
        : filter === 'unpaid_only'
          ? row.status === 'Unpaid' || row.status === 'Partial'
          : row.status === 'Paid';
    return matchesSearch && matchesFilter;
  });

  const handlePrevMonth = () => {
    if (selectedYear === START_YEAR && selectedMonth === 1) return;
    if (selectedMonth === 1) {
      onChangePeriod(selectedYear - 1, 12);
    } else {
      onChangePeriod(selectedYear, selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      onChangePeriod(selectedYear + 1, 1);
    } else {
      onChangePeriod(selectedYear, selectedMonth + 1);
    }
  };

  const handleOrChange = (roomId: string, val: string) => {
    const draftKey = `${monthKey}:${roomId}`;
    setOrDrafts((prev) => ({...prev, [draftKey]: val}));

    const dup = onUpdateEntry(monthKey, roomId, {orNo: val});
    if (dup) {
      setErrorRoomKey(draftKey);
      setOrError(
        `Duplicate OR # "${dup.orNo}" is not allowed — already assigned to ${dup.roomNo} (${dup.name}) in ${formatMonthLabel(dup.monthKey)}.`,
      );
    } else {
      if (errorRoomKey === draftKey) {
        setErrorRoomKey(null);
        setOrError(null);
      }
    }
  };

  const handleOrBlur = (roomId: string, savedOrNo: string) => {
    const draftKey = `${monthKey}:${roomId}`;
    const draftVal = orDrafts[draftKey];
    if (draftVal === undefined) return;

    const dup = onUpdateEntry(monthKey, roomId, {orNo: draftVal});
    if (dup) {
      // Revert invalid duplicate draft back to the saved valid OR #
      setOrDrafts((prev) => {
        const next = {...prev};
        delete next[draftKey];
        return next;
      });
      setErrorRoomKey(draftKey);
      setOrError(
        `Duplicate OR # "${dup.orNo}" was rejected — already assigned to ${dup.roomNo} (${dup.name}) in ${formatMonthLabel(dup.monthKey)}. Reverted to "${savedOrNo || 'blank'}".`,
      );
    } else {
      setOrDrafts((prev) => {
        const next = {...prev};
        delete next[draftKey];
        return next;
      });
    }
  };

  const handleMarkPaidFull = (row: ComputedMonthRow) => {
    const today = new Date().toISOString().slice(0, 10);
    onUpdateEntry(monthKey, row.roomId, {
      amountPaid: String(row.amountDue),
      datePaid: row.datePaid || today,
    });
  };

  const isAtStartMonth = selectedYear === START_YEAR && selectedMonth === 1;

  return (
    <div className="space-y-5">
      {/* Print-Only Header */}
      <div className="hidden print-only border-b border-slate-300 pb-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              PITOGO COMMERCIAL CENTER MONTHLY RENTALS
            </h1>
            <p className="text-sm font-semibold text-slate-700">
              AS OF {formatMonthLabel(monthKey).toUpperCase()}
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            Printed on {new Date().toLocaleDateString('en-PH', {year: 'numeric', month: 'long', day: 'numeric'})}
          </div>
        </div>
      </div>

      {/* Period Selector & Report Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={isAtStartMonth}
              title="Previous month"
              aria-label="Previous month"
              className="px-2.5 py-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="h-5 w-px bg-slate-200" />
            <select
              aria-label="Select Month"
              value={selectedMonth}
              onChange={(e) => onChangePeriod(selectedYear, Number(e.target.value))}
              className="bg-transparent px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
            <div className="h-5 w-px bg-slate-200" />
            <select
              aria-label="Select Year"
              value={selectedYear}
              onChange={(e) => onChangePeriod(Number(e.target.value), selectedMonth)}
              className="bg-transparent px-3 py-2 font-mono text-sm font-medium text-slate-900 focus:outline-none"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
            <div className="h-5 w-px bg-slate-200" />
            <button
              type="button"
              onClick={handleNextMonth}
              title="Next month"
              aria-label="Next month"
              className="px-2.5 py-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <span className="text-xs text-slate-500 whitespace-nowrap">
            {rows.length} {rows.length === 1 ? 'room' : 'rooms'}
            <span aria-hidden="true"> · </span>
            {paidCount} paid
            <span aria-hidden="true"> · </span>
            {partialCount} partial
            <span aria-hidden="true"> · </span>
            {unpaidCount} unpaid
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4 text-slate-500" />
            Print Report
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-700" />
            Export Excel
          </button>
        </div>
      </div>

      {/* KPI Totals Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Total Due</div>
          <div className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            {formatCurrency(totalDue)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {formatMonthLabel(monthKey)} collectibles
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Total Paid</div>
          <div className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-emerald-700">
            {formatCurrency(totalPaid)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {totalDue > 0
              ? `${Math.min(100, Math.round((totalPaid / totalDue) * 100))}% collected`
              : 'No charges due'}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Total Balance</div>
          <div
            className={`mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              totalBalance > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {formatCurrency(totalBalance)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {totalBalance > 0
              ? 'Carries over to next month if unpaid'
              : 'All accounts settled'}
          </div>
        </div>
      </div>

      {/* Duplicate OR Error Banner */}
      {orError && (
        <div
          role="alert"
          className="no-print flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{orError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setOrError(null);
              setErrorRoomKey(null);
            }}
            aria-label="Dismiss error"
            className="rounded p-1 text-red-600 hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Status Filter Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Name or Room #..."
            aria-label="Search by Name or Room #"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unpaid_only')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === 'unpaid_only'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Not Fully Paid ({unpaidCount + partialCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('paid_only')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === 'paid_only'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Paid ({paidCount})
          </button>
        </div>
      </div>

      {/* Ledger Data Table */}
      <div className="print-table-wrap overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-3.5 py-3 whitespace-nowrap">Room #</th>
                <th className="px-3.5 py-3 whitespace-nowrap">Name</th>
                <th className="px-3.5 py-3 text-right whitespace-nowrap">Amortization</th>
                <th className="px-3.5 py-3 text-right whitespace-nowrap">Amount Due</th>
                <th className="px-3.5 py-3 text-right whitespace-nowrap">Amount Paid</th>
                <th className="px-3.5 py-3 whitespace-nowrap">Date Paid</th>
                <th className="px-3.5 py-3 whitespace-nowrap">OR #</th>
                <th className="px-3.5 py-3 text-right whitespace-nowrap">Balance</th>
                <th className="px-3.5 py-3 whitespace-nowrap">Remarks</th>
                <th className="no-print px-3.5 py-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      {rows.length === 0
                        ? 'No rooms or tenants listed yet.'
                        : 'No matching rooms found for your current search or filter.'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {rows.length === 0
                        ? 'Add your first room and tenant to start recording monthly payments.'
                        : 'Try clearing the search box or switching the status filter.'}
                    </p>
                    {rows.length === 0 && (
                      <button
                        type="button"
                        onClick={onAddRoom}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add First Room
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const draftKey = `${monthKey}:${row.roomId}`;
                  const orInputValue =
                    orDrafts[draftKey] !== undefined ? orDrafts[draftKey] : row.orNo;
                  const hasOrError = errorRoomKey === draftKey;

                  return (
                    <tr
                      key={row.roomId}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {row.roomNo}
                      </td>
                      <td className="px-3.5 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                        {row.name || <span className="font-normal italic text-slate-400">Vacant</span>}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-sm tabular-nums text-slate-700 whitespace-nowrap">
                        {row.baseDue > 0 ? formatCurrency(row.baseDue) : <span className="text-slate-300">-</span>}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-sm tabular-nums text-slate-900 whitespace-nowrap">
                        <div>
                          {row.amountDue > 0 ? formatCurrency(row.amountDue) : <span className="text-slate-300">-</span>}
                        </div>
                        {row.prevBalance > 0 && (
                          <div className="text-[11px] font-sans text-amber-700">
                            incl. {formatCurrency(row.prevBalance)} prev bal
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          aria-label={`Amount Paid for ${row.roomNo}`}
                          value={row.amountPaidRaw}
                          placeholder="0.00"
                          onChange={(e) =>
                            onUpdateEntry(monthKey, row.roomId, {
                              amountPaid: e.target.value,
                            })
                          }
                          className="w-28 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-300 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                        />
                      </td>
                      <td className="px-3.5 py-2">
                        <input
                          type="date"
                          aria-label={`Date Paid for ${row.roomNo}`}
                          value={row.datePaid}
                          onChange={(e) =>
                            onUpdateEntry(monthKey, row.roomId, {
                              datePaid: e.target.value,
                            })
                          }
                          className="w-36 rounded-md border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                        />
                      </td>
                      <td className="px-3.5 py-2">
                        <input
                          type="text"
                          aria-label={`OR # for ${row.roomNo}`}
                          value={orInputValue}
                          placeholder="OR #"
                          onChange={(e) => handleOrChange(row.roomId, e.target.value)}
                          onBlur={() => handleOrBlur(row.roomId, row.orNo)}
                          className={`w-28 rounded-md border px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 ${
                            hasOrError
                              ? 'border-red-500 bg-red-50 focus:border-red-600 focus:ring-red-500/20'
                              : 'border-slate-200 bg-white focus:border-teal-600 focus:ring-teal-600/20'
                          }`}
                        />
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-right font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                          row.balance > 0 ? 'text-red-700' : 'text-slate-400'
                        }`}
                      >
                        {row.balance > 0 ? formatCurrency(row.balance) : '-'}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        {row.status === 'Paid' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            Paid
                          </span>
                        )}
                        {row.status === 'Partial' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            Partially Paid
                          </span>
                        )}
                        {row.status === 'Unpaid' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            Unpaid
                          </span>
                        )}
                        {row.status === 'No Due' && (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="no-print px-3.5 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {row.amountPaidNum > 0 && (
                            <button
                              type="button"
                              onClick={() => onViewReceipt(row)}
                              title={`View receipt for ${row.roomNo}`}
                              aria-label={`View receipt for ${row.roomNo}`}
                              className="rounded-md p-1.5 text-teal-700 transition-colors hover:bg-teal-50"
                            >
                              <Receipt className="h-4 w-4" />
                            </button>
                          )}
                          {(row.status === 'Unpaid' || row.status === 'Partial') && (
                            <button
                              type="button"
                              onClick={() => handleMarkPaidFull(row)}
                              title={`Mark ${row.roomNo} fully paid (${formatCurrency(row.amountDue)})`}
                              className="rounded-md p-1.5 text-teal-700 transition-colors hover:bg-teal-50"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditRoom(row.roomId)}
                            title={`Edit ${row.roomNo}`}
                            aria-label={`Edit ${row.roomNo}`}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRoom(row.roomId)}
                            title={`Delete ${row.roomNo}`}
                            aria-label={`Delete ${row.roomNo}`}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                  <td colSpan={2} className="px-3.5 py-3 text-xs font-semibold text-slate-700">
                    {filteredRows.length === rows.length
                      ? `Total (${rows.length} rooms)`
                      : `Filtered Total (${filteredRows.length} of ${rows.length})`}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono text-sm tabular-nums text-slate-700">
                    {formatCurrency(filteredRows.reduce((s, r) => s + r.baseDue, 0))}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono text-sm tabular-nums">
                    {formatCurrency(filteredRows.reduce((s, r) => s + r.amountDue, 0))}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono text-sm tabular-nums text-emerald-700">
                    {formatCurrency(filteredRows.reduce((s, r) => s + r.amountPaidNum, 0))}
                  </td>
                  <td colSpan={2} />
                  <td className="px-3.5 py-3 text-right font-mono text-sm tabular-nums text-red-700">
                    {formatCurrency(filteredRows.reduce((s, r) => s + r.balance, 0))}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
