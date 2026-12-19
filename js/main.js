import {
  loadState, saveState, getDemoState, getCleanZeroState,
  computeTotals, broadcastEvent, onSyncMessage,
} from './state.js';
import { getSession, saveSession, verifyRolePin, canRecordOperations, isAdmin } from './auth.js';
import {
  renderVendorTankCard, renderBowserCard, renderManifoldSvg,
  setVendorVisual, setBowserVisual, animateFlow,
} from './graphics.js';
import {
  executeTransfer, executeAllocation, executeIssue, executeLoss,
  computeReconciliation, updateThresholds,
} from './engine.js';
import { escapeHtml, formatStamp, buildSummaryReport, downloadCsv, downloadJson } from './reports.js';

let state = loadState();
let session = getSession();
const $ = (id) => document.getElementById(id);

function showToast(msg, isError = false) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.toggle('error', isError);
  el.classList.add('show');
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => el.classList.remove('show'), 3600);
}

function renderAlerts() {
  const totals = computeTotals(state);
  const zone = $('alertZone');
  const banners = [];
  if (totals.reorderAlert) {
    banners.push(`<div class="alert-banner alert-yellow">⚠ RE-ORDER LEVEL REACHED (${totals.totalStock.toLocaleString()} L ≤ ${totals.reorderLevel.toLocaleString()} L) — SEND SIGNAL TO HQ</div>`);
  }
  totals.deadStockAlerts.forEach((b) => {
    banners.push(`<div class="alert-banner alert-red">🚨 DEAD STOCK LIMIT HIT — ${escapeHtml(b.name.toUpperCase())} AT ${b.balance.toLocaleString()} L (LIMIT: ${b.deadStock.toLocaleString()} L)</div>`);
  });
  zone.innerHTML = banners.join('');
}

function renderKpis() {
  const t = computeTotals(state);
  $('kpiTotal').textContent = `${t.totalStock.toLocaleString()} L`;
  $('kpiVendors').textContent = `${t.vendorTotal.toLocaleString()} L`;
  $('kpiBowsers').textContent = `${t.bowserTotal.toLocaleString()} L`;
  $('kpiBowserCap').textContent = `Combined Cap: ${t.bowserCapTotal.toLocaleString()} L`;
  $('kpiReorder').textContent = `${t.reorderLevel.toLocaleString()} L`;
  $('kpiStatus').textContent = t.deadStockAlerts.length > 0
    ? 'Status: CRITICAL (Dead Stock)'
    : t.reorderAlert ? 'Status: RE-ORDER ALERT' : 'Status: Healthy';
}

function renderStage() {
  $('vendorTanksRow').innerHTML = state.vendors.map(renderVendorTankCard).join('');
  $('manifoldContainer').innerHTML = renderManifoldSvg();
  $('bowsersRow').innerHTML = state.bowsers.map(renderBowserCard).join('');
}

function populateSelects() {
  const vOpts = state.vendors.map((v) => `<option value="${v.id}">${v.name} (${v.balance.toLocaleString()} L)</option>`).join('');
  const bOpts = state.bowsers.map((b) => `<option value="${b.id}">${b.name} (${b.balance.toLocaleString()} / ${b.capacity.toLocaleString()} L)</option>`).join('');
  ['trVendor', 'alVendor'].forEach((id) => { $(id).innerHTML = vOpts; });
  ['trBowser', 'isBowser', 'lsBowser'].forEach((id) => { $(id).innerHTML = bOpts; });
}

function renderTransactions() {
  const query = $('txSearch').value.trim().toLowerCase();
  const type = $('txFilterType').value;
  const rows = state.transactions.filter((tx) => {
    if (type !== 'all' && tx.type !== type) return false;
    if (!query) return true;
    return [tx.id, tx.from, tx.to, tx.person, tx.reference, tx.notes]
      .some((val) => String(val || '').toLowerCase().includes(query));
  });

  $('txTableBody').innerHTML = rows.length
    ? rows.map((t) => `
      <tr>
        <td>${escapeHtml(t.id)}</td>
        <td>${escapeHtml(formatStamp(t.timestamp))}</td>
        <td>${escapeHtml(t.type.toUpperCase())}</td>
        <td>${escapeHtml(t.from)} → ${escapeHtml(t.to)}</td>
        <td>${Number(t.quantity).toLocaleString()}</td>
        <td>${escapeHtml(t.person)}</td>
        <td>${escapeHtml(t.reference)}</td>
      </tr>`).join('')
    : '<tr><td colspan="7">No matching transactions.</td></tr>';
}

function renderReconciliation() {
  const r = computeReconciliation(state);
  $('reconGrid').innerHTML = `
    <div class="recon-item"><span>Opening Baseline</span><strong>${r.openingStock.toLocaleString()} L</strong></div>
    <div class="recon-item"><span>Total Allocations (+)</span><strong>${r.allocations.toLocaleString()} L</strong></div>
    <div class="recon-item"><span>Internal Transfers (↔)</span><strong>${r.transfers.toLocaleString()} L</strong></div>
    <div class="recon-item"><span>Aircraft Issues (−)</span><strong>${r.issues.toLocaleString()} L</strong></div>
    <div class="recon-item"><span>Water Check / Losses (−)</span><strong>${r.losses.toLocaleString()} L</strong></div>
    <div class="recon-item"><span>Variance (${r.variance === 0 ? 'BALANCED' : 'CHECK'})</span><strong>${r.variance.toLocaleString()} L</strong></div>
  `;
  $('reportPreview').textContent = buildSummaryReport(state, $('repFrom').value, $('repTo').value);
}

function renderAudit() {
  $('auditTableBody').innerHTML = state.auditLog.map((a) => `
    <tr>
      <td>${escapeHtml(formatStamp(a.timestamp))}</td>
      <td>${escapeHtml(a.role.toUpperCase())}</td>
      <td>${escapeHtml(a.actor)}</td>
      <td>${escapeHtml(a.action)}</td>
      <td>${escapeHtml(a.details)}</td>
    </tr>`).join('');
}

function applyRoleUi() {
  const badge = $('roleBadge');
  badge.textContent = `Role: ${session.role.toUpperCase()} (${session.name})`;
  badge.className = `role-badge role-${session.role}`;

  const canOp = canRecordOperations(session.role);
  const admin = isAdmin(session.role);

  $('readOnlyNotice').classList.toggle('hidden', canOp);
  $('settingsGuard').classList.toggle('hidden', admin);

  document.querySelectorAll('.op-card').forEach((card) => {
    const restricted = card.dataset.adminOnly === 'true' ? !admin : !canOp;
    card.classList.toggle('is-disabled', restricted);
  });
  document.querySelectorAll('#tab-settings [data-admin-only="true"]').forEach((el) => {
    el.classList.toggle('is-disabled', !admin);
  });

  $('setReorder').value = state.settings.reorderLevel;
  $('setMercDead').value = state.bowsers.find((b) => b.id === 'mercedes')?.deadStock ?? 2000;
  $('setVolvoDead').value = state.bowsers.find((b) => b.id === 'volvo')?.deadStock ?? 1000;
}

function renderAll() {
  renderAlerts();
  renderKpis();
  renderStage();
  populateSelects();
  renderTransactions();
  renderReconciliation();
  renderAudit();
  applyRoleUi();
}

async function runVisualAnimation(anim) {
  const badge = $('flowBadge');
  badge.textContent = anim.label;
  badge.classList.remove('hidden');

  if (anim.kind === 'transfer') {
    await animateFlow(document, anim.vendorId, anim.bowserId, 2200, (t) => {
      setVendorVisual(document, anim.vendorId, anim.vendorBefore + (anim.vendorAfter - anim.vendorBefore) * t, anim.vendorScale);
      setBowserVisual(document, anim.bowserId, anim.bowserBefore + (anim.bowserAfter - anim.bowserBefore) * t, anim.bowserCap);
    });
  } else if (anim.kind === 'vendor') {
    await animateFlow(document, anim.vendorId, null, 1100, (t) => {
      setVendorVisual(document, anim.vendorId, anim.vendorBefore + (anim.vendorAfter - anim.vendorBefore) * t, anim.vendorScale);
    });
  } else if (anim.kind === 'bowser') {
    await animateFlow(document, null, anim.bowserId, 1100, (t) => {
      setBowserVisual(document, anim.bowserId, anim.bowserBefore + (anim.bowserAfter - anim.bowserBefore) * t, anim.bowserCap);
    });
  }
  badge.classList.add('hidden');
}

async function commitAndAnimate(res, successMsg) {
  if (res.error) {
    showToast(res.error, true);
    return;
  }
  saveState(state);
  broadcastEvent({ type: 'STATE_UPDATE', state, animation: res.animation });
  showToast(successMsg);
  await runVisualAnimation(res.animation);
  renderAll();
}

function init() {
  renderAll();

  // Tab switching
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.tab-pane').forEach((p) => {
        p.classList.toggle('active', p.id === `tab-${btn.dataset.tab}`);
      });
    });
  });

  // 1. Vendor -> Bowser Animated Transfer
  $('transferForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const res = executeTransfer(state, {
      vendorId: $('trVendor').value,
      bowserId: $('trBowser').value,
      quantity: $('trQty').value,
      person: $('trPerson').value,
      reference: $('trRef').value,
    }, session);
    if (res.ok) e.target.reset();
    commitAndAnimate(res, 'Fuel transfer completed and synced to TV.');
  });

  // 2. Vendor Allocation (Uncapped)
  $('allocationForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const res = executeAllocation(state, {
      vendorId: $('alVendor').value,
      quantity: $('alQty').value,
      offset: $('alOffset').value,
      reference: $('alRef').value,
      person: $('alPerson').value,
    }, session);
    if (res.ok) e.target.reset();
    commitAndAnimate(res, 'Allocation credited. Tank auto-scaled smoothly.');
  });

  // 3. Aircraft Issue
  $('issueForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const res = executeIssue(state, {
      bowserId: $('isBowser').value,
      aircraft: $('isAircraft').value,
      quantity: $('isQty').value,
      pilot: $('isPilot').value,
      person: $('isPerson').value,
    }, session);
    if (res.ok) e.target.reset();
    commitAndAnimate(res, 'Aircraft fueling recorded.');
  });

  // 4. Water Check / Loss
  $('lossForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const res = executeLoss(state, {
      bowserId: $('lsBowser').value,
      quantity: $('lsQty').value,
      reference: $('lsRef').value,
      person: $('lsPerson').value,
    }, session);
    if (res.ok) e.target.reset();
    commitAndAnimate(res, 'Loss adjustment recorded.');
  });

  // Filters & exports
  $('txSearch').addEventListener('input', renderTransactions);
  $('txFilterType').addEventListener('change', renderTransactions);
  $('exportCsvBtn').addEventListener('click', () => downloadCsv(state.transactions));
  $('exportJsonBtn').addEventListener('click', () => downloadJson(state));
  $('genReportBtn').addEventListener('click', renderReconciliation);
  $('printReportBtn').addEventListener('click', () => window.print());
  $('copyReportBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('reportPreview').textContent);
      showToast('Report copied for WhatsApp.');
    } catch {
      showToast('Clipboard blocked — copy manually from preview.', true);
    }
  });

  // Settings & Data controls
  $('settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    updateThresholds(state, {
      reorderLevel: $('setReorder').value,
      mercDead: $('setMercDead').value,
      volvoDead: $('setVolvoDead').value,
    }, session);
    saveState(state);
    broadcastEvent({ type: 'STATE_UPDATE', state });
    renderAll();
    showToast('Thresholds saved and synced to TV.');
  });

  $('loadDemoBtn').addEventListener('click', () => {
    state = getDemoState();
    saveState(state);
    broadcastEvent({ type: 'STATE_UPDATE', state });
    renderAll();
    showToast('Loaded proposal demo state (100,000L at Lubcon).');
  });

  $('resetZeroBtn').addEventListener('click', () => {
    if (!confirm('Reset all vendor and bowser balances to 0 L?')) return;
    const mercDead = state.bowsers.find((b) => b.id === 'mercedes')?.deadStock ?? 2000;
    const volvoDead = state.bowsers.find((b) => b.id === 'volvo')?.deadStock ?? 1000;
    state = getCleanZeroState(state.settings, mercDead, volvoDead);
    saveState(state);
    broadcastEvent({ type: 'STATE_UPDATE', state });
    renderAll();
    showToast('All balances reset to 0 L.');
  });

  // Role modal
  const modal = $('roleModal');
  $('openRoleBtn').addEventListener('click', () => {
    $('roleSelect').value = session.role;
    $('roleNameInput').value = session.name;
    $('rolePinInput').value = '';
    $('roleError').classList.add('hidden');
    $('pinLabel').classList.toggle('hidden', $('roleSelect').value === 'viewer');
    modal.showModal();
  });
  $('roleSelect').addEventListener('change', (e) => {
    $('pinLabel').classList.toggle('hidden', e.target.value === 'viewer');
  });
  $('cancelRoleBtn').addEventListener('click', () => modal.close());
  $('roleForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const role = $('roleSelect').value;
    const pin = $('rolePinInput').value;
    if (!verifyRolePin(role, pin)) {
      $('roleError').textContent = 'Incorrect PIN for selected role.';
      $('roleError').classList.remove('hidden');
      return;
    }
    session = saveSession(role, $('roleNameInput').value);
    modal.close();
    applyRoleUi();
    showToast(`Switched to ${role.toUpperCase()} mode.`);
  });

  // Live sync listener (if opened in multiple console tabs)
  onSyncMessage((packet) => {
    if (packet.type === 'STATE_UPDATE' && packet.state) {
      state = packet.state;
      renderAll();
    }
  });
}

document.addEventListener('DOMContentLoaded', init);