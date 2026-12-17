import {FileSpreadsheet, Printer} from 'lucide-react';
import {SHORT_MONTH_NAMES} from '../data/initialRooms';
import {ComputedMonthRow, RoomTenant} from '../types/rental';
import {YearlyRoomRow, exportYearlyToExcel} from '../utils/excelExport';
import {formatCurrency, formatNumber, makeMonthKey} from '../utils/ledger';

interface YearlySummaryViewProps {
  selectedYear: number;
  availableYears: number[];
  rooms: RoomTenant[];
  computedMonths: Record<string, ComputedMonthRow[]>;
  onChangeYear: (year: number) => void;
  onJumpToMonth: (year: number, month: number) => void;
  onPrint: () => void;
}

export function YearlySummaryView({
  selectedYear,
  availableYears,
  rooms,
  computedMonths,
  onChangeYear,
  onJumpToMonth,
  onPrint,
}: YearlySummaryViewProps) {
  // Include all active rooms plus any room that had entries in this year
  const roomMap = new Map<string, {roomId: string; roomNo: string; name: string}>();
  for (const r of rooms) {
    roomMap.set(r.id, {roomId: r.id, roomNo: r.roomNo, name: r.name});
  }
  for (let m = 1; m <= 12; m++) {
    const key = makeMonthKey(selectedYear, m);
    const list = computedMonths[key];
    if (!list) continue;
    for (const item of list) {
      if (!roomMap.has(item.roomId)) {
        roomMap.set(item.roomId, {
          roomId: item.roomId,
          roomNo: item.roomNo,
          name: item.name,
        });
      }
    }
  }

  const allRoomsForYear = Array.from(roomMap.values());
  const monthlyTotals = Array<number>(12).fill(0);

  const yearlyRows: YearlyRoomRow[] = allRoomsForYear.map((room) => {
    const monthlyPaid: (number | null)[] = [];
    let totalPaid = 0;
    let latestBalance = 0;

    for (let m = 1; m <= 12; m++) {
      const key = makeMonthKey(selectedYear, m);
      const monthRows = computedMonths[key];
      const match = monthRows?.find((r) => r.roomId === room.roomId);
      if (match) {
        monthlyPaid.push(match.amountPaidNum);
        totalPaid += match.amountPaidNum;
        monthlyTotals[m - 1] += match.amountPaidNum;
        latestBalance = match.balance;
      } else {
        monthlyPaid.push(null);
      }
    }

    return {
      roomId: room.roomId,
      roomNo: room.roomNo,
      name: room.name,
      monthlyPaid,
      totalPaid,
      latestBalance,
    };
  });

  const grandTotalPaid = monthlyTotals.reduce((s, v) => s + v, 0);
  const totalLatestBalance = yearlyRows.reduce((s, r) => s + r.latestBalance, 0);

  return (
    <div className="space-y-5">
      {/* Print-Only Header */}
      <div className="hidden print-only border-b border-slate-300 pb-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              PITOGO COMMERCIAL CENTER MONTHLY RENTALS
            </h1>
            <p className="text-sm text-slate-700">
              Yearly Payment Summary — {selectedYear} (January to December)
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            Printed on {new Date().toLocaleDateString('en-PH', {year: 'numeric', month: 'long', day: 'numeric'})}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
            <label htmlFor="yearly-year-select" className="text-xs font-medium text-slate-500">
              Summary Year
            </label>
            <select
              id="yearly-year-select"
              value={selectedYear}
              onChange={(e) => onChangeYear(Number(e.target.value))}
              className="bg-transparent font-mono text-sm font-semibold text-slate-900 focus:outline-none"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-500">
            Click any month column to open that month in the ledger
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4 text-slate-500" />
            Print Summary
          </button>
          <button
            type="button"
            onClick={() =>
              exportYearlyToExcel(
                selectedYear,
                yearlyRows,
                monthlyTotals,
                grandTotalPaid,
                totalLatestBalance,
              )
            }
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-700" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Yearly KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            {selectedYear} Total Collected
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-emerald-700">
            {formatCurrency(grandTotalPaid)}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            Latest Unpaid Balances ({selectedYear})
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              totalLatestBalance > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {formatCurrency(totalLatestBalance)}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Tracked Rooms</div>
          <div className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            {yearlyRows.length}
          </div>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="print-table-wrap overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1160px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-3 py-3 whitespace-nowrap">Room #</th>
                <th className="px-3 py-3 whitespace-nowrap">Name</th>
                {SHORT_MONTH_NAMES.map((mName, idx) => (
                  <th key={mName} className="px-2 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onJumpToMonth(selectedYear, idx + 1)}
                      title={`Open ${mName} ${selectedYear}`}
                      className="font-semibold text-slate-700 underline-offset-2 hover:text-teal-700 hover:underline"
                    >
                      {mName}
                    </button>
                  </th>
                ))}
                <th className="px-3 py-3 text-right whitespace-nowrap text-slate-900">
                  Total Paid
                </th>
                <th className="px-3 py-3 text-right whitespace-nowrap text-slate-900">
                  Latest Bal
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {yearlyRows.map((row) => (
                <tr key={row.roomId} className="transition-colors hover:bg-slate-50/80">
                  <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {row.roomNo}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                    {row.name}
                  </td>
                  {row.monthlyPaid.map((val, mIdx) => (
                    <td
                      key={mIdx}
                      className="px-2 py-2.5 text-right font-mono tabular-nums whitespace-nowrap"
                    >
                      {val === null ? (
                        <button
                          type="button"
                          onClick={() => onJumpToMonth(selectedYear, mIdx + 1)}
                          title={`Open ${SHORT_MONTH_NAMES[mIdx]} ${selectedYear}`}
                          className="text-slate-300 hover:text-teal-700"
                        >
                          —
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onJumpToMonth(selectedYear, mIdx + 1)}
                          className={`hover:underline ${
                            val > 0 ? 'text-slate-900' : 'text-red-600'
                          }`}
                        >
                          {formatNumber(val)}
                        </button>
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                    {formatCurrency(row.totalPaid)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      row.latestBalance > 0 ? 'text-red-700' : 'text-slate-500'
                    }`}
                  >
                    {formatCurrency(row.latestBalance)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <td colSpan={2} className="px-3 py-3 whitespace-nowrap">
                  Monthly Totals ({selectedYear})
                </td>
                {monthlyTotals.map((t, idx) => (
                  <td
                    key={idx}
                    className="px-2 py-3 text-right font-mono tabular-nums whitespace-nowrap"
                  >
                    {t > 0 ? formatNumber(t) : '0.00'}
                  </td>
                ))}
                <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                  {formatCurrency(grandTotalPaid)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-red-700 whitespace-nowrap">
                  {formatCurrency(totalLatestBalance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
