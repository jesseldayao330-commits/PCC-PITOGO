import {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import {ComputedMonthRow} from '../types/rental';
import {exportHistoryToExcel} from '../utils/excelExport';
import {formatCurrency, formatMonthLabel} from '../utils/ledger';

export interface PaidHistoryItem {
  monthKey: string;
  monthLabel: string;
  row: ComputedMonthRow;
}

interface PaymentHistoryViewProps {
  computedMonths: Record<string, ComputedMonthRow[]>;
  availableYears: number[];
  onViewReceipt: (monthKey: string, row: ComputedMonthRow) => void;
  onJumpToMonth: (year: number, month: number) => void;
}

export function PaymentHistoryView({
  computedMonths,
  availableYears,
  onViewReceipt,
  onJumpToMonth,
}: PaymentHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [remarkFilter, setRemarkFilter] = useState<'all' | 'Paid' | 'Partially Paid'>('all');

  const allPaidItems = useMemo(() => {
    const items: PaidHistoryItem[] = [];
    for (const [monthKey, rows] of Object.entries(computedMonths)) {
      const monthLabel = formatMonthLabel(monthKey);
      for (const row of rows) {
        if (row.amountPaidNum > 0) {
          items.push({monthKey, monthLabel, row});
        }
      }
    }

    // Sort newest Date Paid first, then newest billing month, then Room #
    return items.sort((a, b) => {
      const dateCmp = (b.row.datePaid || '').localeCompare(a.row.datePaid || '');
      if (dateCmp !== 0) return dateCmp;
      const monthCmp = b.monthKey.localeCompare(a.monthKey);
      if (monthCmp !== 0) return monthCmp;
      return a.row.roomNo.localeCompare(b.row.roomNo, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    });
  }, [computedMonths]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return allPaidItems.filter(({monthKey, row}) => {
      const matchesYear =
        yearFilter === 'all' ? true : monthKey.startsWith(`${yearFilter}-`);
      const remarkLabel = row.status === 'Paid' ? 'Paid' : 'Partially Paid';
      const matchesRemark =
        remarkFilter === 'all' ? true : remarkLabel === remarkFilter;
      const matchesQuery =
        !normalizedQuery ||
        row.name.toLowerCase().includes(normalizedQuery) ||
        row.roomNo.toLowerCase().includes(normalizedQuery) ||
        row.orNo.toLowerCase().includes(normalizedQuery);
      return matchesYear && matchesRemark && matchesQuery;
    });
  }, [allPaidItems, yearFilter, remarkFilter, normalizedQuery]);

  const totalCollected = filteredItems.reduce(
    (sum, item) => sum + item.row.amountPaidNum,
    0,
  );
  const fullPaidCount = filteredItems.filter(
    (item) => item.row.status === 'Paid',
  ).length;
  const partialPaidCount = filteredItems.filter(
    (item) => item.row.status === 'Partial',
  ).length;

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Payment History
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            All paid and partially paid rental records across every month, with official receipts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportHistoryToExcel(filteredItems)}
          disabled={filteredItems.length === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <FileSpreadsheet className="h-4 w-4 text-teal-700" />
          Export History (.xlsx)
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Total Collected</div>
          <div className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-emerald-700">
            {formatCurrency(totalCollected)}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Paid Transactions</div>
          <div className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            {filteredItems.length}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Breakdown</div>
          <div className="mt-2 flex items-center gap-3 text-sm font-medium">
            <span className="text-emerald-700">{fullPaidCount} Paid</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-amber-700">{partialPaidCount} Partially Paid</span>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Name, Room #, or OR #..."
              aria-label="Search payment history"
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

          <select
            aria-label="Filter by Year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
          >
            <option value="all">All Years</option>
            {availableYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setRemarkFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              remarkFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({allPaidItems.length})
          </button>
          <button
            type="button"
            onClick={() => setRemarkFilter('Paid')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              remarkFilter === 'Paid'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Paid
          </button>
          <button
            type="button"
            onClick={() => setRemarkFilter('Partially Paid')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              remarkFilter === 'Partially Paid'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Partially Paid
          </button>
        </div>
      </div>

      {/* History Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 whitespace-nowrap">Billing Period</th>
                <th className="px-4 py-3 whitespace-nowrap">Room #</th>
                <th className="px-4 py-3 whitespace-nowrap">Name</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Amount Due</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Amount Paid</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Balance</th>
                <th className="px-4 py-3 whitespace-nowrap">Date Paid</th>
                <th className="px-4 py-3 whitespace-nowrap">OR #</th>
                <th className="px-4 py-3 whitespace-nowrap">Remarks</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      {allPaidItems.length === 0
                        ? 'No payments recorded yet.'
                        : 'No matching paid records found.'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {allPaidItems.length === 0
                        ? 'Enter an Amount Paid in the Monthly Ledger and it will automatically appear here.'
                        : 'Try clearing your search or changing the year/status filter.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map(({monthKey, monthLabel, row}) => {
                  const [yrStr, moStr] = monthKey.split('-');
                  return (
                    <tr
                      key={`${monthKey}-${row.roomId}`}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onJumpToMonth(Number(yrStr), Number(moStr))}
                          className="text-xs font-medium text-teal-700 hover:underline"
                        >
                          {monthLabel}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {row.roomNo}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                        {row.name || (
                          <span className="font-normal italic text-slate-400">Vacant</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(row.amountDue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                        {formatCurrency(row.amountPaidNum)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          row.balance > 0 ? 'font-medium text-red-700' : 'text-slate-500'
                        }`}
                      >
                        {formatCurrency(row.balance)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {row.datePaid || '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        {row.orNo || '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.status === 'Paid' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            Paid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            Partially Paid
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewReceipt(monthKey, row)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-teal-700 whitespace-nowrap shrink-0"
                        >
                          <Receipt className="h-3.5 w-3.5 text-teal-700" />
                          Receipt
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
