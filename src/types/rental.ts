export interface RoomTenant {
  id: string;
  roomNo: string;
  name: string;
  defaultDue: number;
}

export interface MonthEntry {
  roomId: string;
  roomNo: string;
  name: string;
  baseDue: number;
  amountPaid: string;
  datePaid: string;
  orNo: string;
  remarks: string;
}

export interface MonthLedger {
  monthKey: string; // Format: "YYYY-MM", e.g. "2026-01"
  entries: Record<string, MonthEntry>;
  roomOrder: string[];
}

export interface RentalAppState {
  version: number;
  rooms: RoomTenant[];
  months: Record<string, MonthLedger>;
  selectedYear: number;
  selectedMonth: number; // 1 - 12
}

export type PaymentStatus = 'Paid' | 'Partial' | 'Unpaid' | 'No Due';

export interface ComputedMonthRow {
  roomId: string;
  roomNo: string;
  name: string;
  baseDue: number;
  prevBalance: number;
  amountDue: number;
  amountPaidRaw: string;
  amountPaidNum: number;
  balance: number;
  status: PaymentStatus;
  datePaid: string;
  orNo: string;
  remarks: string;
}

export interface DuplicateOrMatch {
  monthKey: string;
  roomId: string;
  roomNo: string;
  name: string;
  orNo: string;
}

export type ActiveTab = 'monthly' | 'history' | 'yearly' | 'rooms';
export type PaymentFilter = 'all' | 'unpaid_only' | 'paid_only';
