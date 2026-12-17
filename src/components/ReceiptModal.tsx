import {Download, ExternalLink, Printer, X} from 'lucide-react';
import {ComputedMonthRow} from '../types/rental';
import {formatCurrency, formatMonthLabel} from '../utils/ledger';

interface ReceiptModalProps {
  open: boolean;
  monthKey: string;
  row: ComputedMonthRow | null;
  onClose: () => void;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function ReceiptModal({open, monthKey, row, onClose}: ReceiptModalProps) {
  if (!open || !row) return null;

  const isEmbedded = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const periodLabel = formatMonthLabel(monthKey);
  const remarkText =
    row.status === 'Paid'
      ? 'Paid'
      : row.status === 'Partial'
        ? 'Partially Paid'
        : 'Unpaid';
  const receiptDate = row.datePaid || new Date().toISOString().slice(0, 10);

  const handlePrintNow = () => {
    window.print();
  };

  const handleDownloadReceiptHtml = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Payment Receipt - ${escapeHtml(row.roomNo)} (${escapeHtml(periodLabel)})</title>
<style>
  @page { size: portrait; margin: 14mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #fff; }
  .actions { max-width: 540px; margin: 0 auto 14px; }
  .btn { background: #0f766e; color: #fff; border: none; padding: 9px 16px; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 13px; }
  .receipt { max-width: 540px; margin: 0 auto; border: 1px solid #cbd5e1; padding: 24px; border-radius: 8px; }
  .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
  .header h1 { margin: 0; font-size: 16px; letter-spacing: 0.02em; }
  .header p { margin: 4px 0 0; font-size: 12px; color: #475569; font-weight: 600; }
  .meta { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 14px; }
  .box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; margin-bottom: 14px; font-size: 13px; }
  .row { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px dashed #e2e8f0; }
  .row:last-child { border-bottom: none; }
  .label { color: #475569; }
  .val { font-weight: 600; }
  .mono { font-family: "Courier New", monospace; }
  .paid { color: #15803d; }
  .partial { color: #b45309; }
  .unpaid { color: #b91c1c; }
  .sig { margin-top: 28px; display: flex; justify-content: space-between; font-size: 12px; color: #475569; }
  .sig-line { width: 200px; border-top: 1px solid #0f172a; padding-top: 4px; text-align: center; }
  @media print {
    body { padding: 0; }
    .actions { display: none !important; }
    .receipt { border: 1px solid #94a3b8; }
  }
</style>
</head>
<body>
  <div class="actions">
    <button class="btn" onclick="window.print()">Print Receipt (Ctrl+P)</button>
  </div>
  <div class="receipt">
    <div class="header">
      <h1>PITOGO COMMERCIAL CENTER</h1>
      <p>OFFICIAL RENTAL PAYMENT RECEIPT</p>
    </div>
    <div class="meta">
      <div><strong>OR #:</strong> <span class="mono">${escapeHtml(row.orNo || '—')}</span></div>
      <div><strong>Date Paid:</strong> <span class="mono">${escapeHtml(receiptDate)}</span></div>
    </div>
    <div class="box">
      <div class="row"><span class="label">Received From</span><span class="val">${escapeHtml(row.name || 'Tenant')}</span></div>
      <div class="row"><span class="label">Room / Stall #</span><span class="val mono">${escapeHtml(row.roomNo)}</span></div>
      <div class="row"><span class="label">Billing Period</span><span class="val">${escapeHtml(periodLabel)}</span></div>
    </div>
    <div class="box">
      <div class="row"><span class="label">Monthly Rent</span><span class="val mono">${escapeHtml(formatCurrency(row.baseDue))}</span></div>
      ${row.prevBalance > 0 ? `<div class="row"><span class="label">Previous Unpaid Balance</span><span class="val mono">${escapeHtml(formatCurrency(row.prevBalance))}</span></div>` : ''}
      <div class="row"><span class="label">Total Amount Due</span><span class="val mono">${escapeHtml(formatCurrency(row.amountDue))}</span></div>
      <div class="row"><span class="label">Amount Paid</span><span class="val mono paid">${escapeHtml(formatCurrency(row.amountPaidNum))}</span></div>
      <div class="row"><span class="label">Remaining Balance</span><span class="val mono ${row.balance > 0 ? 'unpaid' : ''}">${escapeHtml(formatCurrency(row.balance))}</span></div>
      <div class="row"><span class="label">Remarks</span><span class="val ${row.status === 'Paid' ? 'paid' : row.status === 'Partial' ? 'partial' : 'unpaid'}">${escapeHtml(remarkText)}</span></div>
    </div>
    <div class="sig">
      <div class="sig-line">Tenant Signature</div>
      <div class="sig-line">Authorized Collector</div>
    </div>
  </div>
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
    a.download = `Receipt_${row.roomNo}_${monthKey}${row.orNo ? `_OR-${row.orNo}` : ''}.html`;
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
      aria-label="Payment Receipt"
    >
      {/* Action Bar */}
      <div className="no-print mx-auto mb-4 flex max-w-xl flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-lg">
        <span className="font-display text-sm font-semibold text-slate-900">
          Payment Receipt ({row.roomNo})
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={handleDownloadReceiptHtml}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-teal-700" />
            Download Receipt
          </button>
          {isEmbedded && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
              New Tab
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Printable Receipt Card */}
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-7 shadow-xl print:max-w-lg print:rounded-none print:border-slate-400 print:shadow-none">
        <div className="border-b-2 border-slate-900 pb-3 text-center">
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
            PITOGO COMMERCIAL CENTER
          </h2>
          <p className="mt-0.5 text-xs font-semibold tracking-wide text-slate-600">
            OFFICIAL RENTAL PAYMENT RECEIPT
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-700">
          <div>
            <span className="font-medium text-slate-500">OR #: </span>
            <span className="font-mono font-semibold text-slate-900">
              {row.orNo || '—'}
            </span>
          </div>
          <div>
            <span className="font-medium text-slate-500">Date Paid: </span>
            <span className="font-mono font-semibold text-slate-900">
              {receiptDate}
            </span>
          </div>
        </div>

        <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200 px-4 py-1 text-sm">
          <div className="flex items-center justify-between py-2.5">
            <span className="text-slate-500">Received From</span>
            <span className="font-semibold text-slate-900">
              {row.name || 'Tenant'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-slate-500">Room / Stall #</span>
            <span className="font-mono font-semibold text-slate-900">
              {row.roomNo}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-slate-500">Billing Period</span>
            <span className="font-medium text-slate-900">{periodLabel}</span>
          </div>
        </div>

        <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200 px-4 py-1 text-sm">
          <div className="flex items-center justify-between py-2.5">
            <span className="text-slate-500">Monthly Rent</span>
            <span className="font-mono tabular-nums text-slate-900">
              {formatCurrency(row.baseDue)}
            </span>
          </div>
          {row.prevBalance > 0 && (
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-500">Previous Unpaid Balance</span>
              <span className="font-mono tabular-nums text-amber-700">
                {formatCurrency(row.prevBalance)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between py-2.5">
            <span className="text-slate-500">Total Amount Due</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {formatCurrency(row.amountDue)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="font-medium text-slate-700">Amount Paid</span>
            <span className="font-mono text-base font-bold tabular-nums text-emerald-700">
              {formatCurrency(row.amountPaidNum)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-slate-500">Remaining Balance</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                row.balance > 0 ? 'text-red-700' : 'text-slate-700'
              }`}
            >
              {formatCurrency(row.balance)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-slate-500">Remarks</span>
            <span
              className={`font-semibold ${
                row.status === 'Paid'
                  ? 'text-emerald-700'
                  : row.status === 'Partial'
                    ? 'text-amber-700'
                    : 'text-red-700'
              }`}
            >
              {remarkText}
            </span>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-8 pt-4 text-center text-xs text-slate-500">
          <div>
            <div className="border-t border-slate-800 pt-1.5">Tenant Signature</div>
          </div>
          <div>
            <div className="border-t border-slate-800 pt-1.5">Authorized Collector</div>
          </div>
        </div>
      </div>
    </div>
  );
}
