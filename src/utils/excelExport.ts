import * as XLSX from 'xlsx';
import {SHORT_MONTH_NAMES} from '../data/initialRooms';
import {ComputedMonthRow} from '../types/rental';
import {formatMonthLabel} from './ledger';

export interface YearlyRoomRow {
  roomId: string;
  roomNo: string;
  name: string;
  monthlyPaid: (number | null)[]; // length 12; null means month not opened yet
  totalPaid: number;
  latestBalance: number;
}

export function exportMonthlyToExcel(monthKey: string, rows: ComputedMonthRow[]): void {
  const monthLabel = formatMonthLabel(monthKey);
  const totalAmortization = rows.reduce((sum, r) => sum + r.baseDue, 0);
  const totalDue = rows.reduce((sum, r) => sum + r.amountDue, 0);
  const totalPaid = rows.reduce((sum, r) => sum + r.amountPaidNum, 0);
  const totalBalance = rows.reduce((sum, r) => sum + r.balance, 0);

  const sheetData: (string | number)[][] = [
    ['PITOGO COMMERCIAL CENTER MONTHLY RENTALS'],
    [`AS OF ${monthLabel.toUpperCase()}`],
    [],
    ['Total Due', totalDue, 'Total Paid', totalPaid, 'Total Balance', totalBalance],
    [],
    [
      'ROOM #',
      'NAME',
      'AMORTIZATION',
      'AMOUNT DUE',
      'AMOUNT PAID',
      'DATE PAID',
      'OR #',
      'BALANCE',
      'REMARKS',
    ],
    ...rows.map((r) => [
      r.roomNo,
      r.name,
      r.baseDue > 0 ? r.baseDue : '',
      r.amountDue,
      r.amountPaidRaw.trim() === '' ? '' : r.amountPaidNum,
      r.datePaid,
      r.orNo,
      r.balance,
      r.status === 'Paid'
        ? 'Paid'
        : r.status === 'Partial'
          ? 'Partially Paid'
          : r.status === 'Unpaid'
            ? 'Unpaid'
            : '',
    ]),
    [],
    ['TOTAL', '', totalAmortization, totalDue, totalPaid, '', '', totalBalance, ''],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    {wch: 12},
    {wch: 26},
    {wch: 14},
    {wch: 14},
    {wch: 14},
    {wch: 14},
    {wch: 14},
    {wch: 14},
    {wch: 16},
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, monthLabel.slice(0, 31));
  XLSX.writeFile(wb, `Pitogo_Monthly_Rentals_${monthKey}.xlsx`);
}

export function exportYearlyToExcel(
  year: number,
  rows: YearlyRoomRow[],
  monthlyTotals: number[],
  grandTotalPaid: number,
  totalLatestBalance: number,
): void {
  const sheetData: (string | number)[][] = [
    ['PITOGO COMMERCIAL CENTER MONTHLY RENTALS'],
    [`Yearly Payment Summary — ${year}`],
    [],
    ['Room #', 'Name', ...SHORT_MONTH_NAMES, 'Total Paid', 'Latest Balance'],
    ...rows.map((r) => [
      r.roomNo,
      r.name,
      ...r.monthlyPaid.map((val) => (val === null ? '' : val)),
      r.totalPaid,
      r.latestBalance,
    ]),
    [],
    ['MONTHLY TOTAL', '', ...monthlyTotals, grandTotalPaid, totalLatestBalance],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    {wch: 12},
    {wch: 26},
    ...SHORT_MONTH_NAMES.map(() => ({wch: 11})),
    {wch: 14},
    {wch: 15},
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Summary ${year}`);
  XLSX.writeFile(wb, `Pitogo_Yearly_Summary_${year}.xlsx`);
}

export function exportHistoryToExcel(
  items: {monthKey: string; monthLabel: string; row: ComputedMonthRow}[],
): void {
  const totalCollected = items.reduce((s, item) => s + item.row.amountPaidNum, 0);

  const sheetData: (string | number)[][] = [
    ['PITOGO COMMERCIAL CENTER MONTHLY RENTALS'],
    ['Payment History (Paid & Partially Paid Records)'],
    [],
    ['Total Collected', totalCollected, 'Transactions', items.length],
    [],
    [
      'Billing Period',
      'Room #',
      'Name',
      'Amount Due',
      'Amount Paid',
      'Balance',
      'Date Paid',
      'OR #',
      'Remarks',
    ],
    ...items.map(({monthLabel, row}) => [
      monthLabel,
      row.roomNo,
      row.name,
      row.amountDue,
      row.amountPaidNum,
      row.balance,
      row.datePaid,
      row.orNo,
      row.status === 'Paid' ? 'Paid' : 'Partially Paid',
    ]),
    [],
    ['TOTAL', '', '', '', totalCollected, '', '', '', ''],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    {wch: 16},
    {wch: 12},
    {wch: 26},
    {wch: 14},
    {wch: 14},
    {wch: 14},
    {wch: 14},
    {wch: 14},
    {wch: 16},
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Payment History');
  XLSX.writeFile(
    wb,
    `Pitogo_Payment_History_${new Date().toISOString().slice(0, 10)}.xlsx`,
  );
}
