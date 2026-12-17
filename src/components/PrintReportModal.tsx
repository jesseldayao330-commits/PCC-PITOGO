import {Download, ExternalLink, Printer, X} from 'lucide-react';
import {SHORT_MONTH_NAMES} from '../data/initialRooms';
import {ComputedMonthRow, RoomTenant} from '../types/rental';
import {formatCurrency, formatMonthLabel, formatNumber, makeMonthKey} from '../utils/ledger';

interface PrintReportModalProps {
  open: boolean;
  mode: 'monthly' | 'yearly';
  monthKey: string;
  monthRows: ComputedMonthRow[];
  selectedYear: number;
  rooms: RoomTenant[];
  computedMonths: Record<string, ComputedMonthRow[]>;
  onClose: () => void;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getRemarkLabel(status: ComputedMonthRow['status']): string {
  if (status === 'Paid') return 'Paid';
  if (status === 'Partial') return 'Partially Paid';
  if (status === 'Unpaid') return 'Unpaid';
  return '—';
}

export function PrintReportModal({
  open,
  mode,
  monthKey,
  monthRows,
  selectedYear,
  rooms,
  computedMonths,
  onClose,
}: PrintReportModalProps) {
  if (!open) return null;

  const isEmbedded = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const printedDate = new Date().toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Monthly totals
  const totalDue = monthRows.reduce((s, r) => s + r.amountDue, 0);
  const totalPaid = monthRows.reduce((s, r) => s + r.amountPaidNum, 0);
  const totalBalance = monthRows.reduce((s, r) => s + r.balance, 0);

  // Yearly summary calculation
  const yearlyRoomMap = new Map<string, {roomId: string; roomNo: string; name: string}>();
  for (const r of rooms) {
    yearlyRoomMap.set(r.id, {roomId: r.id, roomNo: r.roomNo, name: r.name});
  }
  for (let m = 1; m <= 12; m++) {
    const key = makeMonthKey(selectedYear, m);
    const list = computedMonths[key];
    if (!list) continue;
    for (const item of list) {
      if (!yearlyRoomMap.has(item.roomId)) {
        yearlyRoomMap.set(item.roomId, {
          roomId: item.roomId,
          roomNo: item.roomNo,
          name: item.name,
        });
      }
    }
  }
  const yearlyMonthlyTotals = Array<number>(12).fill(0);
  const yearlyRows = Array.from(yearlyRoomMap.values()).map((room) => {
    const cells: (number | null)[] = [];
    let rowTotal = 0;
    let latestBalance = 0;
    for (let m = 1; m <= 12; m++) {
      const key = makeMonthKey(selectedYear, m);
      const found = computedMonths[key]?.find((x) => x.roomId === room.roomId);
      if (found) {
        cells.push(found.amountPaidNum);
        rowTotal += found.amountPaidNum;
        yearlyMonthlyTotals[m - 1] += found.amountPaidNum;
        latestBalance = found.balance;
      } else {
        cells.push(null);
      }
    }
    return {...room, cells, rowTotal, latestBalance};
  });
  const yearlyGrandTotal = yearlyMonthlyTotals.reduce((s, v) => s + v, 0);
  const yearlyTotalBalance = yearlyRows.reduce((s, r) => s + r.latestBalance, 0);

  const handleBrowserPrint = () => {
    window.print();
  };

  const totalAmortization = monthRows.reduce((s, r) => s + r.baseDue, 0);

  const handleDownloadPrintableReport = () => {
    const title =
      mode === 'monthly'
        ? `AS OF ${formatMonthLabel(monthKey).toUpperCase()}`
        : `Yearly Payment Summary — ${selectedYear} (January to December)`;

    let bodyHtml = '';
    if (mode === 'monthly') {
      const rowsHtml = monthRows
        .map((r) => {
          const rem = getRemarkLabel(r.status);
          const remClass =
            r.status === 'Paid'
              ? 'paid'
              : r.status === 'Partial'
                ? 'partial'
                : r.status === 'Unpaid'
                  ? 'unpaid'
                  : 'muted';
          return `<tr>
            <td class="mono bold">${escapeHtml(r.roomNo)}</td>
            <td>${r.name ? escapeHtml(r.name) : '<span class="muted">Vacant</span>'}</td>
            <td class="num">${r.baseDue > 0 ? escapeHtml(formatNumber(r.baseDue)) : ''}</td>
            <td class="num">${r.amountDue > 0 ? escapeHtml(formatNumber(r.amountDue)) : '-'}</td>
            <td class="num">${r.amountPaidRaw.trim() === '' ? '-' : escapeHtml(formatNumber(r.amountPaidNum))}</td>
            <td class="mono">${escapeHtml(r.datePaid)}</td>
            <td class="mono">${escapeHtml(r.orNo)}</td>
            <td class="num ${r.balance > 0 ? 'unpaid' : ''}">${r.balance > 0 ? escapeHtml(formatNumber(r.balance)) : '-'}</td>
            <td class="${remClass}">${r.status === 'No Due' ? '' : escapeHtml(rem.toUpperCase())}</td>
          </tr>`;
        })
        .join('');

      bodyHtml = `
        <div class="totals">
          <div><span>Total Due:</span> <strong>${escapeHtml(formatCurrency(totalDue))}</strong></div>
          <div><span>Total Paid:</span> <strong class="paid">${escapeHtml(formatCurrency(totalPaid))}</strong></div>
          <div><span>Total Balance:</span> <strong class="unpaid">${escapeHtml(formatCurrency(totalBalance))}</strong></div>
        </div>
        <table>
          <thead>
            <tr>
              <th>ROOM #</th>
              <th>NAME</th>
              <th class="num">AMORTIZATION</th>
              <th class="num">AMOUNT DUE</th>
              <th class="num">AMOUNT PAID</th>
              <th>DATE PAID</th>
              <th>OR #</th>
              <th class="num">BALANCE</th>
              <th>REMARKS</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="2"><strong>TOTAL (${monthRows.length} rooms)</strong></td>
              <td class="num"><strong>${escapeHtml(formatNumber(totalAmortization))}</strong></td>
              <td class="num"><strong>${escapeHtml(formatNumber(totalDue))}</strong></td>
              <td class="num paid"><strong>${escapeHtml(formatNumber(totalPaid))}</strong></td>
              <td colspan="2"></td>
              <td class="num unpaid"><strong>${escapeHtml(formatNumber(totalBalance))}</strong></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      `;
    } else {
      const rowsHtml = yearlyRows
        .map((r) => {
          const monthCells = r.cells
            .map((v) => `<td class="num">${v === null ? '—' : escapeHtml(formatNumber(v))}</td>`)
            .join('');
          return `<tr>
            <td class="mono bold">${escapeHtml(r.roomNo)}</td>
            <td>${r.name ? escapeHtml(r.name) : '<span class="muted">Vacant</span>'}</td>
            ${monthCells}
            <td class="num paid bold">${escapeHtml(formatCurrency(r.rowTotal))}</td>
            <td class="num ${r.latestBalance > 0 ? 'unpaid' : ''} bold">${escapeHtml(formatCurrency(r.latestBalance))}</td>
          </tr>`;
        })
        .join('');

      bodyHtml = `
        <div class="totals">
          <div><span>${selectedYear} Total Collected:</span> <strong class="paid">${escapeHtml(formatCurrency(yearlyGrandTotal))}</strong></div>
          <div><span>Latest Unpaid Balances:</span> <strong class="unpaid">${escapeHtml(formatCurrency(yearlyTotalBalance))}</strong></div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Room #</th>
              <th>Name</th>
              ${SHORT_MONTH_NAMES.map((m) => `<th class="num">${m}</th>`).join('')}
              <th class="num">Total Paid</th>
              <th class="num">Latest Bal</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="2"><strong>MONTHLY TOTALS</strong></td>
              ${yearlyMonthlyTotals.map((t) => `<td class="num"><strong>${escapeHtml(formatNumber(t))}</strong></td>`).join('')}
              <td class="num paid"><strong>${escapeHtml(formatCurrency(yearlyGrandTotal))}</strong></td>
              <td class="num unpaid"><strong>${escapeHtml(formatCurrency(yearlyTotalBalance))}</strong></td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Pitogo Commercial Center - ${escapeHtml(title)}</title>
<style>
  @page { size: landscape; margin: 10mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 20px; font-size: 12px; }
  .actions { margin-bottom: 16px; display: flex; gap: 8px; }
  .print-btn { background: #0f766e; color: #fff; border: none; padding: 9px 16px; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 13px; }
  .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px; }
  h1 { margin: 0; font-size: 18px; }
  .sub { margin-top: 3px; font-size: 13px; color: #334155; }
  .totals { display: flex; gap: 28px; margin-bottom: 12px; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
  th { background: #f1f5f9; font-size: 11px; }
  tfoot td { background: #f8fafc; }
  .num { text-align: right; font-family: "Courier New", monospace; }
  .mono { font-family: "Courier New", monospace; }
  .bold { font-weight: 700; }
  .paid { color: #15803d; font-weight: 600; }
  .partial { color: #b45309; font-weight: 600; }
  .unpaid { color: #b91c1c; font-weight: 600; }
  .muted { color: #94a3b8; font-style: italic; }
  @media print {
    body { padding: 0; }
    .actions { display: none !important; }
  }
</style>
</head>
<body>
  <div class="actions">
    <button class="print-btn" onclick="window.print()">Print Report (Ctrl+P)</button>
  </div>
  <div class="header">
    <div>
      <h1>PITOGO COMMERCIAL CENTER MONTHLY RENTALS</h1>
      <div class="sub">${escapeHtml(title)}</div>
    </div>
    <div>Printed on ${escapeHtml(printedDate)}</div>
  </div>
  ${bodyHtml}
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 200);
    });
  </script>
</body>
</html>`;

    const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      mode === 'monthly'
        ? `Pitogo_Print_Report_${monthKey}.html`
        : `Pitogo_Print_Summary_${selectedYear}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 p-4 print:static print:inset-auto print:overflow-visible print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="Print Report Preview"
    >
      {/* Top Action Bar (hidden when printed) */}
      <div className="no-print mx-auto mb-4 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-lg">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Print Preview
          </h2>
          <p className="text-xs text-slate-600">
            {isEmbedded
              ? 'If the preview frame blocks the Print button, click "Download Printable Report" and open the file in your browser, or open this app in a new tab.'
              : 'Click "Print Now" or press Ctrl+P to print this report.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBrowserPrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4" />
            Print Now
          </button>

          <button
            type="button"
            onClick={handleDownloadPrintableReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-teal-700" />
            Download Printable Report
          </button>

          {isEmbedded && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-4 w-4 text-slate-500" />
              Open in New Tab
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close print preview"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>
      </div>

      {/* Printable Paper Sheet */}
      <div className="mx-auto max-w-6xl rounded-xl bg-white p-6 shadow-xl print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-slate-900 pb-3">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              PITOGO COMMERCIAL CENTER MONTHLY RENTALS
            </h1>
            <p className="text-sm font-semibold text-slate-700">
              {mode === 'monthly'
                ? `AS OF ${formatMonthLabel(monthKey).toUpperCase()}`
                : `Yearly Payment Summary — ${selectedYear} (January to December)`}
            </p>
          </div>
          <div className="text-xs text-slate-600">Printed on {printedDate}</div>
        </div>

        {mode === 'monthly' ? (
          <>
            <div className="my-3 flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-slate-500">Total Due: </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatCurrency(totalDue)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Total Paid: </span>
                <span className="font-mono font-semibold tabular-nums text-emerald-700">
                  {formatCurrency(totalPaid)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Total Balance: </span>
                <span className="font-mono font-semibold tabular-nums text-red-700">
                  {formatCurrency(totalBalance)}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800">
                    <th className="border border-slate-300 px-2.5 py-2">ROOM #</th>
                    <th className="border border-slate-300 px-2.5 py-2">NAME</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right">AMORTIZATION</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right">AMOUNT DUE</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right">AMOUNT PAID</th>
                    <th className="border border-slate-300 px-2.5 py-2">DATE PAID</th>
                    <th className="border border-slate-300 px-2.5 py-2">OR #</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right">BALANCE</th>
                    <th className="border border-slate-300 px-2.5 py-2">REMARKS</th>
                  </tr>
                </thead>
                <tbody>
                  {monthRows.map((r) => (
                    <tr key={r.roomId}>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-semibold">
                        {r.roomNo}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">
                        {r.name || <span className="italic text-slate-400">Vacant</span>}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {r.baseDue > 0 ? formatNumber(r.baseDue) : ''}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {r.amountDue > 0 ? formatNumber(r.amountDue) : '-'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {r.amountPaidRaw.trim() === '' ? '-' : formatNumber(r.amountPaidNum)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                        {r.datePaid}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                        {r.orNo}
                      </td>
                      <td
                        className={`border border-slate-300 px-2.5 py-1.5 text-right font-mono tabular-nums ${
                          r.balance > 0 ? 'font-semibold text-red-700' : ''
                        }`}
                      >
                        {r.balance > 0 ? formatNumber(r.balance) : '-'}
                      </td>
                      <td
                        className={`border border-slate-300 px-2.5 py-1.5 font-semibold ${
                          r.status === 'Paid'
                            ? 'text-emerald-700'
                            : r.status === 'Partial'
                              ? 'text-amber-700'
                              : r.status === 'Unpaid'
                                ? 'text-red-700'
                                : 'text-slate-400 font-normal'
                        }`}
                      >
                        {r.status === 'No Due' ? '' : getRemarkLabel(r.status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-semibold">
                    <td colSpan={2} className="border border-slate-300 px-2.5 py-2">
                      TOTAL ({monthRows.length} rooms)
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-right font-mono tabular-nums">
                      {formatNumber(totalAmortization)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-right font-mono tabular-nums">
                      {formatNumber(totalDue)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-right font-mono tabular-nums text-emerald-700">
                      {formatNumber(totalPaid)}
                    </td>
                    <td colSpan={2} className="border border-slate-300 px-2.5 py-2" />
                    <td className="border border-slate-300 px-2.5 py-2 text-right font-mono tabular-nums text-red-700">
                      {formatNumber(totalBalance)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        ) : (
          <>
            <div className="my-3 flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-slate-500">{selectedYear} Total Collected: </span>
                <span className="font-mono font-semibold tabular-nums text-emerald-700">
                  {formatCurrency(yearlyGrandTotal)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Latest Unpaid Balances: </span>
                <span className="font-mono font-semibold tabular-nums text-red-700">
                  {formatCurrency(yearlyTotalBalance)}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-300 px-2 py-1.5">Room #</th>
                    <th className="border border-slate-300 px-2 py-1.5">Name</th>
                    {SHORT_MONTH_NAMES.map((m) => (
                      <th key={m} className="border border-slate-300 px-1.5 py-1.5 text-right">
                        {m}
                      </th>
                    ))}
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Total Paid</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Latest Bal</th>
                  </tr>
                </thead>
                <tbody>
                  {yearlyRows.map((r) => (
                    <tr key={r.roomId}>
                      <td className="border border-slate-300 px-2 py-1 font-mono font-semibold whitespace-nowrap">
                        {r.roomNo}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">
                        {r.name || <span className="italic text-slate-400">Vacant</span>}
                      </td>
                      {r.cells.map((v, idx) => (
                        <td
                          key={idx}
                          className="border border-slate-300 px-1.5 py-1 text-right font-mono tabular-nums"
                        >
                          {v === null ? '—' : formatNumber(v)}
                        </td>
                      ))}
                      <td className="border border-slate-300 px-2 py-1 text-right font-mono font-semibold tabular-nums text-emerald-700">
                        {formatCurrency(r.rowTotal)}
                      </td>
                      <td
                        className={`border border-slate-300 px-2 py-1 text-right font-mono font-semibold tabular-nums ${
                          r.latestBalance > 0 ? 'text-red-700' : 'text-slate-500'
                        }`}
                      >
                        {formatCurrency(r.latestBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-semibold">
                    <td colSpan={2} className="border border-slate-300 px-2 py-1.5">
                      MONTHLY TOTALS
                    </td>
                    {yearlyMonthlyTotals.map((t, idx) => (
                      <td
                        key={idx}
                        className="border border-slate-300 px-1.5 py-1.5 text-right font-mono tabular-nums"
                      >
                        {formatNumber(t)}
                      </td>
                    ))}
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums text-emerald-700">
                      {formatCurrency(yearlyGrandTotal)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums text-red-700">
                      {formatCurrency(yearlyTotalBalance)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
