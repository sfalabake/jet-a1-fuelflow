import { loadState, computeTotals, onSyncMessage } from './state.js';
import {
  renderVendorTankCard,
  renderBowserCard,
  renderManifoldSvg,
  setVendorVisual,
  setBowserVisual,
  animateFlow,
} from './graphics.js';
import { escapeHtml, formatStamp } from './reports.js';

let state = loadState();
const $ = (id) => document.getElementById(id);

function updateClock() {
  const clock = $('tvClock');
  if (clock) {
    clock.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false });
  }
}

function syncFullscreenState() {
  const isFs =
    Boolean(document.fullscreenElement) ||
    window.innerHeight >= window.screen.height - 5;
  document.body.classList.toggle('is-fullscreen', isFs);
  const btn = $('fullscreenBtn');
  if (btn) {
    btn.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
  }
}

function renderTv() {
  const t = computeTotals(state);
  $('tvTotal').textContent = `${t.totalStock.toLocaleString()} L`;
  $('tvVendors').textContent = `${t.vendorTotal.toLocaleString()} L`;
  $('tvBowsers').textContent = `${t.bowserTotal.toLocaleString()} L`;
  $('tvReorder').textContent = `${t.reorderLevel.toLocaleString()} L`;

  const headerTotal = $('tvHeaderTotal');
  if (headerTotal) {
    headerTotal.textContent = `TOTAL STOCK: ${t.totalStock.toLocaleString()} L`;
  }

  const banners = [];
  if (t.reorderAlert) {
    banners.push(
      `<div class="alert-banner alert-yellow">⚠ RE-ORDER LEVEL REACHED (${t.totalStock.toLocaleString()} L ≤ ${t.reorderLevel.toLocaleString()} L) — SEND SIGNAL TO HQ</div>`
    );
  }
  t.deadStockAlerts.forEach((b) => {
    banners.push(
      `<div class="alert-banner alert-red">🚨 DEAD STOCK LIMIT HIT — ${escapeHtml(b.name.toUpperCase())} AT ${b.balance.toLocaleString()} L (LIMIT: ${b.deadStock.toLocaleString()} L)</div>`
    );
  });
  $('tvAlertZone').innerHTML = banners.join('');

  $('tvVendorTanks').innerHTML = state.vendors.map(renderVendorTankCard).join('');
  $('tvManifold').innerHTML = renderManifoldSvg();
  $('tvBowserCards').innerHTML = state.bowsers.map(renderBowserCard).join('');

  const latest = state.transactions[0];
  $('tvTicker').textContent = latest
    ? `[${formatStamp(latest.timestamp)}] ${latest.type.toUpperCase()}: ${latest.quantity.toLocaleString()} L — ${latest.from} → ${latest.to} (${latest.person})`
    : 'Awaiting transactions...';
}

async function playTvAnimation(anim) {
  const badge = $('tvFlowBadge');
  badge.textContent = anim.label;
  badge.classList.remove('hidden');

  if (anim.kind === 'transfer') {
    await animateFlow(document, anim.vendorId, anim.bowserId, 2400, (t) => {
      setVendorVisual(
        document,
        anim.vendorId,
        anim.vendorBefore + (anim.vendorAfter - anim.vendorBefore) * t,
        anim.vendorScale
      );
      setBowserVisual(
        document,
        anim.bowserId,
        anim.bowserBefore + (anim.bowserAfter - anim.bowserBefore) * t,
        anim.bowserCap
      );
    });
  } else if (anim.kind === 'vendor') {
    await animateFlow(document, anim.vendorId, null, 1200, (t) => {
      setVendorVisual(
        document,
        anim.vendorId,
        anim.vendorBefore + (anim.vendorAfter - anim.vendorBefore) * t,
        anim.vendorScale
      );
    });
  } else if (anim.kind === 'bowser') {
    await animateFlow(document, null, anim.bowserId, 1200, (t) => {
      setBowserVisual(
        document,
        anim.bowserId,
        anim.bowserBefore + (anim.bowserAfter - anim.bowserBefore) * t,
        anim.bowserCap
      );
    });
  }

  badge.classList.add('hidden');
}

document.addEventListener('DOMContentLoaded', () => {
  updateClock();
  setInterval(updateClock, 1000);
  renderTv();
  syncFullscreenState();

  $('fullscreenBtn').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  document.addEventListener('fullscreenchange', syncFullscreenState);
  window.addEventListener('resize', syncFullscreenState);

  onSyncMessage(async (packet) => {
    if (packet.type === 'STATE_UPDATE' && packet.state) {
      const anim = packet.animation;
      if (anim) await playTvAnimation(anim);
      state = packet.state;
      renderTv();
    }
  });
});