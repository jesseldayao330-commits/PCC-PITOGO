import {RentalAppState} from '../types/rental';

/**
 * Generates a self-contained single-file HTML version of the Pitogo Commercial Center
 * Monthly Rentals system with the user's current saved data embedded as the initial snapshot.
 */
export function downloadPortableHtml(state: RentalAppState): void {
  const serializedState = JSON.stringify(state).replace(/</g, '\\u003c');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Pitogo Commercial Center Monthly Rentals (Offline Edition)</title>
<style>
  :root {
    --bg: #f8fafc;
    --surface: #ffffff;
    --border: #e2e8f0;
    --ink: #0f172a;
    --muted: #64748b;
    --accent: #0f766e;
    --accent-hover: #115e59;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--ink); font-size: 14px; }
  header { background: var(--surface); border-bottom: 1px solid var(--border); padding: 14px 24px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  .brand { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
  .nav { display: flex; gap: 8px; flex-wrap: wrap; }
  button, select, input { font: inherit; }
  .btn { padding: 7px 14px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); color: var(--ink); cursor: pointer; font-weight: 500; font-size: 13px; }
  .btn:hover { background: #f1f5f9; }
  .btn-primary { background: var(--accent); color: #fff; border-color: var(--accent); }
  .btn-primary:hover { background: var(--accent-hover); }
  .btn-tab.active { background: #0f172a; color: #fff; border-color: #0f172a; }
  main { max-width: 1360px; margin: 0 auto; padding: 20px 24px 48px; }
  .toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  select, input[type="text"], input[type="number"], input[type="date"] {
    border: 1px solid var(--border); border-radius: 6px; padding: 6px 9px; background: #fff; color: var(--ink); font-size: 13px;
  }
  .kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); background: var(--surface); border: 1px solid var(--border); border-radius: 10px; margin-bottom: 16px; }
  .kpi { padding: 14px 18px; border-right: 1px solid var(--border); }
  .kpi:last-child { border-right: none; }
  .kpi-label { font-size: 12px; color: var(--muted); font-weight: 500; margin-bottom: 4px; }
  .kpi-val { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; min-width: 980px; }
  th { background: #f1f5f9; text-align: left; font-size: 12px; font-weight: 600; color: #475569; padding: 10px 10px; border-bottom: 1px solid var(--border); white-space: nowrap; }
  td { padding: 7px 10px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; font-variant-numeric: tabular-nums; }
  tr:hover td { background: #f8fafc; }
  .num { text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .status-paid { color: #15803d; font-weight: 600; }
  .status-partial { color: #b45309; font-weight: 600; }
  .status-unpaid { color: #b91c1c; font-weight: 600; }
  .cell-input { width: 100%; min-width: 85px; padding: 5px 7px; font-size: 13px; border: 1px solid #cbd5e1; border-radius: 5px; }
  .error-banner { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 10px 14px; border-radius: 8px; margin-bottom: 14px; display: none; justify-content: space-between; align-items: center; }
  .sub-note { font-size: 11px; color: var(--muted); }
  @media print {
    @page { size: landscape; margin: 12mm; }
    .no-print { display: none !important; }
    body { background: #fff; }
    main { padding: 0; }
    .card { border: none; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; font-size: 11px; }
    .cell-input { border: none; padding: 0; }
  }
</style>
</head>
<body>
<header class="no-print">
  <div class="brand">Pitogo Commercial Center Monthly Rentals</div>
  <div class="nav">
    <button class="btn btn-tab active" id="tab-monthly" onclick="switchTab('monthly')">Monthly Ledger</button>
    <button class="btn btn-tab" id="tab-yearly" onclick="switchTab('yearly')">Yearly Summary</button>
    <button class="btn" onclick="openAddRoom()">+ Add Room</button>
    <button class="btn" onclick="backupJson()">Backup JSON</button>
    <label class="btn" style="display:inline-flex;align-items:center;">Restore JSON<input type="file" accept=".json" style="display:none" onchange="restoreJson(event)" /></label>
  </div>
</header>
<main>
  <div id="error-banner" class="error-banner no-print">
    <span id="error-text"></span>
    <button class="btn" onclick="clearError()">Dismiss</button>
  </div>
  <div class="toolbar no-print">
    <div class="controls">
      <select id="sel-year" onchange="changePeriod()"></select>
      <select id="sel-month" onchange="changePeriod()"></select>
      <input type="text" id="search-input" placeholder="Search Name or Room #..." oninput="render()" />
      <select id="filter-status" onchange="render()">
        <option value="all">All Statuses</option>
        <option value="unpaid_only">Not Fully Paid</option>
        <option value="paid_only">Paid Only</option>
      </select>
    </div>
    <div class="controls">
      <button class="btn" onclick="window.print()">Print Report</button>
      <button class="btn btn-primary" onclick="exportCsvExcel()">Export Excel (CSV)</button>
    </div>
  </div>
  <div id="print-title" style="margin-bottom:10px;display:none;">
    <h2 style="margin:0;">PITOGO COMMERCIAL CENTER MONTHLY RENTALS</h2>
    <div id="print-subtitle" style="color:#475569;font-size:13px;"></div>
  </div>
  <div class="kpis" id="kpi-strip">
    <div class="kpi"><div class="kpi-label">Total Due</div><div class="kpi-val" id="kpi-due">₱0.00</div></div>
    <div class="kpi"><div class="kpi-label">Total Paid</div><div class="kpi-val" id="kpi-paid" style="color:#15803d;">₱0.00</div></div>
    <div class="kpi"><div class="kpi-label">Total Balance</div><div class="kpi-val" id="kpi-bal" style="color:#b91c1c;">₱0.00</div></div>
  </div>
  <div class="card">
    <div class="table-wrap" id="table-container"></div>
  </div>
</main>
<script>
const STORAGE_KEY = 'pitogo_commercial_center_rentals_v1';
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const SHORT_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const EMBEDDED_SNAPSHOT = ${serializedState};

let state = loadInitialState();
let activeTab = 'monthly';

function loadInitialState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  localStorage.setItem(STORAGE_KEY, JSON.stringify(EMBEDDED_SNAPSHOT));
  return EMBEDDED_SNAPSHOT;
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function monthKey(y, m) {
  return y + '-' + String(m).padStart(2, '0');
}

function ensureMonth(y, m) {
  const k = monthKey(y, m);
  if (!state.months[k]) {
    const entries = {};
    const roomOrder = [];
    state.rooms.forEach(r => {
      roomOrder.push(r.id);
      entries[r.id] = { roomId: r.id, roomNo: r.roomNo, name: r.name, baseDue: r.defaultDue, amountPaid: '', datePaid: '', orNo: '', remarks: '' };
    });
    state.months[k] = { monthKey: k, entries, roomOrder };
    save();
  }
  return k;
}

function fmt(n) {
  return '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function computeAll() {
  const keys = Object.keys(state.months).sort();
  const prevBal = {};
  const out = {};
  keys.forEach(k => {
    const ledger = state.months[k];
    const order = ledger.roomOrder && ledger.roomOrder.length ? ledger.roomOrder : Object.keys(ledger.entries);
    out[k] = [];
    order.forEach(id => {
      const e = ledger.entries[id];
      if (!e) return;
      const pb = Math.max(0, prevBal[id] || 0);
      const due = Number(e.baseDue || 0) + pb;
      const paid = Math.max(0, Number(String(e.amountPaid || '').replace(/,/g, '')) || 0);
      const bal = Math.max(0, due - paid);
      const status = (due === 0 && paid === 0) ? 'No Due' : ((paid >= due && due > 0) || (due === 0 && paid > 0) ? 'Paid' : (paid > 0 ? 'Partial' : 'Unpaid'));
      prevBal[id] = bal;
      out[k].push({ ...e, prevBalance: pb, amountDue: due, amountPaidNum: paid, balance: bal, status });
    });
  });
  return out;
}

function initSelectors() {
  const sy = document.getElementById('sel-year');
  const sm = document.getElementById('sel-month');
  sy.innerHTML = '';
  for (let y = 2026; y <= 2035; y++) {
    const o = document.createElement('option');
    o.value = y; o.textContent = y;
    if (y === state.selectedYear) o.selected = true;
    sy.appendChild(o);
  }
  sm.innerHTML = '';
  MONTHS.forEach((name, idx) => {
    const o = document.createElement('option');
    o.value = idx + 1; o.textContent = name;
    if (idx + 1 === state.selectedMonth) o.selected = true;
    sm.appendChild(o);
  });
}

function changePeriod() {
  state.selectedYear = Number(document.getElementById('sel-year').value);
  state.selectedMonth = Number(document.getElementById('sel-month').value);
  ensureMonth(state.selectedYear, state.selectedMonth);
  save();
  render();
}

function switchTab(tab) {
  activeTab = tab;
  document.getElementById('tab-monthly').classList.toggle('active', tab === 'monthly');
  document.getElementById('tab-yearly').classList.toggle('active', tab === 'yearly');
  render();
}

function showError(msg) {
  document.getElementById('error-text').textContent = msg;
  document.getElementById('error-banner').style.display = 'flex';
}
function clearError() {
  document.getElementById('error-banner').style.display = 'none';
}

function updateField(roomId, field, value) {
  const k = monthKey(state.selectedYear, state.selectedMonth);
  const entry = state.months[k].entries[roomId];
  if (!entry) return;
  if (field === 'orNo') {
    const norm = value.trim().toLowerCase();
    if (norm) {
      for (const [mk, ledger] of Object.entries(state.months)) {
        for (const other of Object.values(ledger.entries)) {
          if (mk === k && other.roomId === roomId) continue;
          if ((other.orNo || '').trim().toLowerCase() === norm) {
            showError('Duplicate OR # "' + value.trim() + '" rejected — already used by ' + other.roomNo + ' (' + other.name + ') in ' + mk + '.');
            render();
            return;
          }
        }
      }
    }
    clearError();
  }
  entry[field] = value;
  save();
  render();
}

function openAddRoom() {
  const roomNo = prompt('Enter Room # (e.g. B1-F1-14):');
  if (!roomNo || !roomNo.trim()) return;
  const name = prompt('Enter Tenant Name:');
  if (name === null) return;
  const dueStr = prompt('Enter Monthly Amount Due:', '2800');
  const due = Number(dueStr) || 2800;
  const id = 'room-' + Date.now();
  const room = { id, roomNo: roomNo.trim(), name: name.trim(), defaultDue: due };
  state.rooms.push(room);
  const k = ensureMonth(state.selectedYear, state.selectedMonth);
  state.months[k].roomOrder.push(id);
  state.months[k].entries[id] = { roomId: id, roomNo: room.roomNo, name: room.name, baseDue: due, amountPaid: '', datePaid: '', orNo: '', remarks: '' };
  save();
  render();
}

function editRoom(roomId) {
  const r = state.rooms.find(x => x.id === roomId);
  const k = monthKey(state.selectedYear, state.selectedMonth);
  const e = state.months[k].entries[roomId];
  const newRoomNo = prompt('Edit Room #:', e ? e.roomNo : r.roomNo);
  if (newRoomNo === null) return;
  const newName = prompt('Edit Tenant Name:', e ? e.name : r.name);
  if (newName === null) return;
  const newDue = prompt('Edit Monthly Rent:', String(e ? e.baseDue : r.defaultDue));
  if (newDue === null) return;
  const dueNum = Number(newDue) || 0;
  if (r) { r.roomNo = newRoomNo.trim(); r.name = newName.trim(); r.defaultDue = dueNum; }
  if (e) { e.roomNo = newRoomNo.trim(); e.name = newName.trim(); e.baseDue = dueNum; }
  save();
  render();
}

function deleteRoom(roomId) {
  if (!confirm('Delete this room/tenant from the active list?')) return;
  state.rooms = state.rooms.filter(r => r.id !== roomId);
  const k = monthKey(state.selectedYear, state.selectedMonth);
  if (state.months[k]) {
    delete state.months[k].entries[roomId];
    state.months[k].roomOrder = state.months[k].roomOrder.filter(id => id !== roomId);
  }
  save();
  render();
}

function backupJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pitogo-rentals-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
}

function restoreJson(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (parsed && Array.isArray(parsed.rooms) && parsed.months) {
        state = parsed;
        save();
        initSelectors();
        render();
      } else {
        showError('Invalid backup file.');
      }
    } catch { showError('Could not read backup file.'); }
  };
  reader.readAsText(file);
}

function exportCsvExcel() {
  const computed = computeAll();
  const k = monthKey(state.selectedYear, state.selectedMonth);
  const rows = computed[k] || [];
  let csv = '\\uFEFFROOM #,NAME,AMORTIZATION,AMOUNT DUE,AMOUNT PAID,DATE PAID,OR #,BALANCE,REMARKS\\n';
  rows.forEach(r => {
    const autoRemark = r.status === 'Paid' ? 'Paid' : (r.status === 'Partial' ? 'Partially Paid' : (r.status === 'Unpaid' ? 'Unpaid' : ''));
    const vals = [r.roomNo, r.name, r.baseDue > 0 ? r.baseDue : '', r.amountDue, r.amountPaidRaw, r.datePaid, r.orNo, r.balance, autoRemark]
      .map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"');
    csv += vals.join(',') + '\\n';
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Pitogo_Rentals_' + k + '.csv';
  a.click();
}

function render() {
  const k = ensureMonth(state.selectedYear, state.selectedMonth);
  const computed = computeAll();
  const container = document.getElementById('table-container');

  if (activeTab === 'monthly') {
    document.getElementById('kpi-strip').style.display = 'grid';
    const rows = computed[k] || [];
    const q = document.getElementById('search-input').value.trim().toLowerCase();
    const flt = document.getElementById('filter-status').value;
    const filtered = rows.filter(r => {
      const mQ = !q || r.name.toLowerCase().includes(q) || r.roomNo.toLowerCase().includes(q);
      const mF = flt === 'all' ? true : (flt === 'unpaid_only' ? (r.status === 'Unpaid' || r.status === 'Partial') : r.status === 'Paid');
      return mQ && mF;
    });

    const totalDue = rows.reduce((s, r) => s + r.amountDue, 0);
    const totalPaid = rows.reduce((s, r) => s + r.amountPaidNum, 0);
    const totalBal = rows.reduce((s, r) => s + r.balance, 0);
    document.getElementById('kpi-due').textContent = fmt(totalDue);
    document.getElementById('kpi-paid').textContent = fmt(totalPaid);
    document.getElementById('kpi-bal').textContent = fmt(totalBal);

    let html = '<table><thead><tr><th>ROOM #</th><th>NAME</th><th class="num">AMORTIZATION</th><th class="num">AMOUNT DUE</th><th class="num">AMOUNT PAID</th><th>DATE PAID</th><th>OR #</th><th class="num">BALANCE</th><th>REMARKS</th><th class="no-print">Actions</th></tr></thead><tbody>';
    filtered.forEach(r => {
      const autoRemark = r.status === 'Paid' ? 'Paid' : (r.status === 'Partial' ? 'Partially Paid' : (r.status === 'Unpaid' ? 'Unpaid' : '—'));
      const rc = r.status === 'Paid' ? 'status-paid' : (r.status === 'Partial' ? 'status-partial' : (r.status === 'Unpaid' ? 'status-unpaid' : ''));
      html += '<tr>' +
        '<td><strong>' + esc(r.roomNo) + '</strong></td>' +
        '<td>' + (r.name ? esc(r.name) : '<span style="color:#94a3b8;font-style:italic;">Vacant</span>') + '</td>' +
        '<td class="num">' + (r.baseDue > 0 ? fmt(r.baseDue) : '-') + '</td>' +
        '<td class="num">' + (r.amountDue > 0 ? fmt(r.amountDue) : '-') + (r.prevBalance > 0 ? '<div class="sub-note">+' + fmt(r.prevBalance) + ' prev</div>' : '') + '</td>' +
        '<td><input class="cell-input num" type="number" step="0.01" min="0" value="' + esc(r.amountPaidRaw) + '" onchange="updateField(\\'' + r.roomId + '\\',\\'amountPaid\\',this.value)" /></td>' +
        '<td><input class="cell-input" type="date" value="' + esc(r.datePaid) + '" onchange="updateField(\\'' + r.roomId + '\\',\\'datePaid\\',this.value)" /></td>' +
        '<td><input class="cell-input" type="text" value="' + esc(r.orNo) + '" placeholder="OR #" onchange="updateField(\\'' + r.roomId + '\\',\\'orNo\\',this.value)" /></td>' +
        '<td class="num">' + (r.balance > 0 ? fmt(r.balance) : '-') + '</td>' +
        '<td class="' + rc + '">' + autoRemark + '</td>' +
        '<td class="no-print" style="white-space:nowrap;"><button class="btn" onclick="editRoom(\\'' + r.roomId + '\\')">Edit</button> <button class="btn" onclick="deleteRoom(\\'' + r.roomId + '\\')">Delete</button></td>' +
        '</tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
  } else {
    document.getElementById('kpi-strip').style.display = 'none';
    const y = state.selectedYear;
    let html = '<table><thead><tr><th>Room #</th><th>Name</th>' + SHORT_MONTHS.map(m => '<th class="num">' + m + '</th>').join('') + '<th class="num">Total Paid</th></tr></thead><tbody>';
    const colTotals = Array(12).fill(0);
    let grand = 0;
    state.rooms.forEach(room => {
      let rowSum = 0;
      let cells = '';
      for (let m = 1; m <= 12; m++) {
        const mk = monthKey(y, m);
        const rList = computed[mk];
        const found = rList ? rList.find(x => x.roomId === room.id) : null;
        if (found) {
          rowSum += found.amountPaidNum;
          colTotals[m - 1] += found.amountPaidNum;
          cells += '<td class="num">' + fmt(found.amountPaidNum) + '</td>';
        } else {
          cells += '<td class="num" style="color:#94a3b8;">—</td>';
        }
      }
      grand += rowSum;
      html += '<tr><td><strong>' + esc(room.roomNo) + '</strong></td><td>' + esc(room.name) + '</td>' + cells + '<td class="num"><strong>' + fmt(rowSum) + '</strong></td></tr>';
    });
    html += '</tbody><tfoot><tr style="background:#f1f5f9;font-weight:700;"><td colspan="2">MONTHLY TOTAL</td>' + colTotals.map(t => '<td class="num">' + fmt(t) + '</td>').join('') + '<td class="num">' + fmt(grand) + '</td></tr></tfoot></table>';
    container.innerHTML = html;
  }
}

function esc(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

initSelectors();
render();
</script>
</body>
</html>`;

  const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Pitogo_Commercial_Center_Monthly_Rentals.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
