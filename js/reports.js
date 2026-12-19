import { computeTotals } from './state.js';
import { computeReconciliation } from './engine.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatStamp(iso) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function buildSummaryReport(state, fromDate, toDate) {
  const totals = computeTotals(state);
  const recon = computeReconciliation(state);
  const filtered = state.transactions.filter((tx) => {
    const day = tx.timestamp.slice(0, 10);
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  });

  const periodTransfers = filtered.filter((t) => t.type === 'transfer').reduce((s, t) => s + t.quantity, 0);
  const periodIssues = filtered.filter((t) => t.type === 'issue').reduce((s, t) => s + t.quantity, 0);
  const periodAllocs = filtered.filter((t) => t.type === 'allocation').reduce((s, t) => s + t.quantity, 0);

  const lines = [
    '*JET-A1 FUELFLOW INVENTORY REPORT*',
    `Generated: ${formatStamp(new Date().toISOString())}`,
    `Period: ${fromDate || 'Start'} to ${toDate || 'Today'}`,
    '',
    '*CURRENT VENDOR BALANCES (No Fixed Cap)*',
    ...state.vendors.map((v) => `• ${v.name}: ${v.balance.toLocaleString('en-US')} L`),
    '',
    '*CURRENT BOWSER BALANCES*',
    ...state.bowsers.map((b) => `• ${b.name}: ${b.balance.toLocaleString('en-US')} L / ${b.capacity.toLocaleString('en-US')} L (Dead Stock: ${b.deadStock.toLocaleString('en-US')} L)`),
    '',
    `*TOTAL JET-A1 STOCK:* ${totals.totalStock.toLocaleString('en-US')} L`,
    `*RE-ORDER LEVEL:* ${totals.reorderLevel.toLocaleString('en-US')} L (${totals.reorderAlert ? 'ALERT — SEND SIGNAL TO HQ' : 'HEALTHY'})`,
    totals.deadStockAlerts.length > 0
      ? `*DEAD STOCK ALERT:* ${totals.deadStockAlerts.map((b) => `${b.name} (${b.balance.toLocaleString()} L)`).join(', ')}`
      : '*BOWSER STATUS:* Above dead stock limits',
    '',
    '*PERIOD MOVEMENT*',
    `• Allocations Credited: ${periodAllocs.toLocaleString('en-US')} L`,
    `• Bowser Collections: ${periodTransfers.toLocaleString('en-US')} L`,
    `• Aircraft Issues: ${periodIssues.toLocaleString('en-US')} L`,
    `• Reconciliation Variance: ${recon.variance.toLocaleString('en-US')} L (${recon.variance === 0 ? 'BALANCED' : 'CHECK'})`,
  ];
  return lines.join('\n');
}

export function downloadCsv(transactions) {
  const header = ['ID', 'Timestamp', 'Type', 'From', 'To', 'Quantity_L', 'Personnel', 'Reference', 'Notes'];
  const rows = transactions.map((t) => [
    t.id, t.timestamp, t.type, t.from, t.to, t.quantity, t.person, t.reference, t.notes,
  ].map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','));
  const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fuelflow-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fuelflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}