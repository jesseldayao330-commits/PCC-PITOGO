import {INITIAL_ROOMS, MONTH_NAMES, START_YEAR} from '../data/initialRooms';
import {
  ComputedMonthRow,
  DuplicateOrMatch,
  MonthEntry,
  MonthLedger,
  PaymentStatus,
  RentalAppState,
  RoomTenant,
} from '../types/rental';

export const STORAGE_KEY = 'pitogo_commercial_center_rentals_v1';

export function makeMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const mName = MONTH_NAMES[month - 1] ?? mStr;
  return `${mName} ${year}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function parsePaidAmount(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

export function createMonthLedgerFromRooms(
  monthKey: string,
  rooms: RoomTenant[],
): MonthLedger {
  const entries: Record<string, MonthEntry> = {};
  const roomOrder: string[] = [];

  for (const room of rooms) {
    roomOrder.push(room.id);
    entries[room.id] = {
      roomId: room.id,
      roomNo: room.roomNo,
      name: room.name,
      baseDue: room.defaultDue,
      amountPaid: '',
      datePaid: '',
      orNo: '',
      remarks: '',
    };
  }

  return {monthKey, entries, roomOrder};
}

export const CURRENT_DATA_VERSION = 4;

export function createDefaultState(): RentalAppState {
  const initialKey = makeMonthKey(START_YEAR, 1);
  return {
    version: CURRENT_DATA_VERSION,
    rooms: INITIAL_ROOMS.map((r) => ({...r})),
    months: {
      [initialKey]: createMonthLedgerFromRooms(initialKey, INITIAL_ROOMS),
    },
    selectedYear: START_YEAR,
    selectedMonth: 1,
  };
}

export function loadState(): RentalAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<RentalAppState>;
    return normalizeState(parsed);
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: RentalAppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues silently in UI; backup export remains available
  }
}

export function normalizeState(parsed: Partial<RentalAppState>): RentalAppState {
  const fallback = createDefaultState();
  if (!parsed || !Array.isArray(parsed.rooms) || typeof parsed.months !== 'object' || !parsed.months) {
    return fallback;
  }

  const incomingVersion = typeof parsed.version === 'number' ? parsed.version : 1;

  const rooms: RoomTenant[] = parsed.rooms
    .filter((r): r is RoomTenant => Boolean(r && typeof r.id === 'string' && typeof r.roomNo === 'string'))
    .map((r) => ({
      id: r.id,
      roomNo: String(r.roomNo).trim(),
      name: String(r.name ?? '').trim(),
      defaultDue: Number.isFinite(Number(r.defaultDue)) ? Number(r.defaultDue) : 0,
    }));

  const months: Record<string, MonthLedger> = {};
  for (const [key, ledger] of Object.entries(parsed.months)) {
    if (!/^\d{4}-\d{2}$/.test(key) || !ledger || typeof ledger.entries !== 'object') continue;
    const entries: Record<string, MonthEntry> = {};
    for (const [roomId, e] of Object.entries(ledger.entries)) {
      if (!e || typeof e !== 'object') continue;
      entries[roomId] = {
        roomId,
        roomNo: String(e.roomNo ?? '').trim(),
        name: String(e.name ?? '').trim(),
        baseDue: Number.isFinite(Number(e.baseDue)) ? Number(e.baseDue) : 0,
        amountPaid: e.amountPaid !== undefined && e.amountPaid !== null ? String(e.amountPaid) : '',
        datePaid: e.datePaid !== undefined && e.datePaid !== null ? String(e.datePaid) : '',
        orNo: e.orNo !== undefined && e.orNo !== null ? String(e.orNo) : '',
        remarks: e.remarks !== undefined && e.remarks !== null ? String(e.remarks) : '',
      };
    }
    const roomOrder = Array.isArray(ledger.roomOrder)
      ? ledger.roomOrder.filter((id) => Boolean(entries[id]))
      : Object.keys(entries);
    for (const id of Object.keys(entries)) {
      if (!roomOrder.includes(id)) roomOrder.push(id);
    }
    months[key] = {monthKey: key, entries, roomOrder};
  }

  // Migrate v1 -> v2 (new rooms) and v2 -> v3 (update 2080 rates to 2800)
  if (incomingVersion < 2) {
    const existingRoomNos = new Set(rooms.map((r) => r.roomNo.trim().toLowerCase()));
    const newlyAddedRooms: RoomTenant[] = [];

    for (const initRoom of INITIAL_ROOMS) {
      if (!existingRoomNos.has(initRoom.roomNo.trim().toLowerCase())) {
        const copy = {...initRoom};
        rooms.push(copy);
        newlyAddedRooms.push(copy);
        existingRoomNos.add(copy.roomNo.trim().toLowerCase());
      }
    }

    if (newlyAddedRooms.length > 0) {
      for (const ledger of Object.values(months)) {
        for (const nr of newlyAddedRooms) {
          if (!ledger.entries[nr.id]) {
            ledger.entries[nr.id] = {
              roomId: nr.id,
              roomNo: nr.roomNo,
              name: nr.name,
              baseDue: nr.defaultDue,
              amountPaid: '',
              datePaid: '',
              orNo: '',
              remarks: '',
            };
            ledger.roomOrder.push(nr.id);
          }
        }
      }
    }
  }

  if (incomingVersion < 3) {
    for (const r of rooms) {
      if (r.defaultDue === 2080) {
        r.defaultDue = 2800;
      }
    }
    for (const ledger of Object.values(months)) {
      for (const entry of Object.values(ledger.entries)) {
        if (entry.baseDue === 2080) {
          entry.baseDue = 2800;
        }
      }
    }
  }

  if (incomingVersion < 4) {
    for (const r of rooms) {
      const isF2 = r.roomNo.toUpperCase().includes('-F2-');
      const isOccupied = r.name.trim() !== '' && r.name.trim().toUpperCase() !== 'MEEDO';
      if (isF2 && isOccupied && r.defaultDue === 2800) {
        r.defaultDue = 2080;
      }
    }
    for (const ledger of Object.values(months)) {
      for (const entry of Object.values(ledger.entries)) {
        const isF2 = entry.roomNo.toUpperCase().includes('-F2-');
        const isOccupied =
          entry.name.trim() !== '' && entry.name.trim().toUpperCase() !== 'MEEDO';
        if (isF2 && isOccupied && entry.baseDue === 2800) {
          entry.baseDue = 2080;
        }
      }
    }
  }

  const selectedYear =
    typeof parsed.selectedYear === 'number' && parsed.selectedYear >= START_YEAR
      ? parsed.selectedYear
      : START_YEAR;
  const selectedMonth =
    typeof parsed.selectedMonth === 'number' && parsed.selectedMonth >= 1 && parsed.selectedMonth <= 12
      ? parsed.selectedMonth
      : 1;

  const activeKey = makeMonthKey(selectedYear, selectedMonth);
  if (!months[activeKey]) {
    months[activeKey] = createMonthLedgerFromRooms(activeKey, rooms);
  }

  return {
    version: CURRENT_DATA_VERSION,
    rooms,
    months,
    selectedYear,
    selectedMonth,
  };
}

/**
 * Computes rows for every opened month in chronological order so that
 * any unpaid balance in an earlier opened month automatically carries forward
 * into the Amount Due of subsequent opened months for that room.
 */
export function computeAllMonths(
  months: Record<string, MonthLedger>,
): Record<string, ComputedMonthRow[]> {
  const sortedKeys = Object.keys(months).sort();
  const latestBalanceByRoom: Record<string, number> = {};
  const result: Record<string, ComputedMonthRow[]> = {};

  for (const key of sortedKeys) {
    const ledger = months[key];
    const orderedIds = ledger.roomOrder.length > 0 ? ledger.roomOrder : Object.keys(ledger.entries);
    const rows: ComputedMonthRow[] = [];

    for (const roomId of orderedIds) {
      const entry = ledger.entries[roomId];
      if (!entry) continue;

      const prevBalance = Math.max(0, latestBalanceByRoom[roomId] ?? 0);
      const amountDue = entry.baseDue + prevBalance;
      const amountPaidNum = parsePaidAmount(entry.amountPaid);
      const balance = Math.max(0, amountDue - amountPaidNum);

      let status: PaymentStatus = 'Unpaid';
      if (amountDue === 0 && amountPaidNum === 0) {
        status = 'No Due';
      } else if (amountPaidNum >= amountDue && amountDue > 0) {
        status = 'Paid';
      } else if (amountDue === 0 && amountPaidNum > 0) {
        status = 'Paid';
      } else if (amountPaidNum > 0 && amountPaidNum < amountDue) {
        status = 'Partial';
      } else {
        status = 'Unpaid';
      }

      latestBalanceByRoom[roomId] = balance;

      rows.push({
        roomId: entry.roomId,
        roomNo: entry.roomNo,
        name: entry.name,
        baseDue: entry.baseDue,
        prevBalance,
        amountDue,
        amountPaidRaw: entry.amountPaid,
        amountPaidNum,
        balance,
        status,
        datePaid: entry.datePaid,
        orNo: entry.orNo,
        remarks: entry.remarks,
      });
    }

    result[key] = rows;
  }

  return result;
}

export function findDuplicateOr(
  months: Record<string, MonthLedger>,
  candidateOrNo: string,
  excludeMonthKey: string,
  excludeRoomId: string,
): DuplicateOrMatch | null {
  const normalized = candidateOrNo.trim().toLowerCase();
  if (!normalized) return null;

  for (const [monthKey, ledger] of Object.entries(months)) {
    for (const entry of Object.values(ledger.entries)) {
      if (monthKey === excludeMonthKey && entry.roomId === excludeRoomId) continue;
      if (entry.orNo.trim().toLowerCase() === normalized) {
        return {
          monthKey,
          roomId: entry.roomId,
          roomNo: entry.roomNo,
          name: entry.name,
          orNo: entry.orNo.trim(),
        };
      }
    }
  }

  return null;
}

export function naturalRoomCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, {numeric: true, sensitivity: 'base'});
}
