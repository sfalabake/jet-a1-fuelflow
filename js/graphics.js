const fmt = (n) => Math.round(n).toLocaleString('en-US');

const WAVE_PATH = 'M0,0 Q20,-7 40,0 T80,0 T120,0 T160,0 T200,0 T240,0 T280,0 T320,0 T360,0 L360,220 L0,220 Z';

export function getVendorFillPct(vendor) {
  if (vendor.balance <= 0) return 0;
  const refScale = Math.max(vendor.visualScale || 0, vendor.balance);
  return Math.min(100, (vendor.balance / refScale) * 100);
}

export function renderVendorTankCard(vendor) {
  const pct = getVendorFillPct(vendor);
  const liquidY = pct <= 0 ? 204 : 196 - (pct / 100) * 162;
  const scaleLabel = vendor.visualScale > 0
    ? `Scale: ${fmt(vendor.visualScale)} L (Auto • No cap)`
    : 'Dynamic Scale (No cap)';
  const pillClass = vendor.balance === 0 ? 'warn' : '';
  const pillText = vendor.balance === 0 ? 'Empty' : `${pct.toFixed(0)}% of active batch`;

  return `
    <article class="asset-card" id="card-vendor-${vendor.id}">
      <h3 class="asset-title">${vendor.name} Storage Tank</h3>
      <svg class="tank-svg" viewBox="0 0 180 220" role="img" aria-label="${vendor.name} fuel tank level">
        <defs>
          <clipPath id="clip-vendor-${vendor.id}">
            <rect x="26" y="34" width="128" height="162" rx="10"></rect>
          </clipPath>
          <linearGradient id="grad-vendor-${vendor.id}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fbbf24"></stop>
            <stop offset="100%" stop-color="#d97706"></stop>
          </linearGradient>
        </defs>
        <!-- Tank cap & base -->
        <rect x="74" y="16" width="32" height="18" rx="4" fill="#334155" stroke="#64748b" stroke-width="1.5"></rect>
        <rect x="18" y="196" width="144" height="10" rx="4" fill="#334155"></rect>
        <!-- Tank shell -->
        <rect x="24" y="32" width="132" height="166" rx="12" fill="#091526" stroke="#64748b" stroke-width="2.5"></rect>
        <!-- Liquid inside -->
        <g clip-path="url(#clip-vendor-${vendor.id})">
          <g id="level-vendor-${vendor.id}" transform="translate(0, ${liquidY.toFixed(1)})">
            <path class="wave-back" d="${WAVE_PATH}" fill="#f59e0b" opacity="0.48" transform="translate(-40,-3)"></path>
            <path class="wave-front" d="${WAVE_PATH}" fill="url(#grad-vendor-${vendor.id})"></path>
          </g>
        </g>
        <!-- Gauge ticks -->
        <g stroke="rgba(255,255,255,0.28)" stroke-width="1.5">
          <line x1="28" y1="74" x2="40" y2="74"></line>
          <line x1="28" y1="115" x2="44" y2="115"></line>
          <line x1="28" y1="156" x2="40" y2="156"></line>
        </g>
        <!-- Center % text -->
        <text id="pct-vendor-${vendor.id}" x="90" y="122" text-anchor="middle" fill="#ffffff" font-size="22" font-weight="800" style="text-shadow:0 2px 4px rgba(0,0,0,0.8)">${pct.toFixed(0)}%</text>
        <!-- Bottom nozzle -->
        <rect x="83" y="206" width="14" height="14" fill="#475569"></rect>
      </svg>
      <div id="qty-vendor-${vendor.id}" class="asset-qty">${fmt(vendor.balance)} L</div>
      <div id="meta-vendor-${vendor.id}" class="asset-meta">${scaleLabel}</div>
      <span id="pill-vendor-${vendor.id}" class="asset-pill ${pillClass}">${pillText}</span>
    </article>
  `;
}

export function renderBowserCard(bowser) {
  const pct = Math.min(100, Math.max(0, (bowser.balance / bowser.capacity) * 100));
  const remaining = Math.max(0, bowser.capacity - bowser.balance);
  const liquidY = pct <= 0 ? 116 : 110 - (pct / 100) * 84;
  const deadPct = Math.min(100, (bowser.deadStock / bowser.capacity) * 100);
  const deadLineY = 110 - Math.max((deadPct / 100) * 84, 5);
  const isDeadAlert = bowser.balance <= bowser.deadStock;
  const pillClass = isDeadAlert ? 'danger' : pct > 90 ? 'warn' : '';
  const pillText = isDeadAlert
    ? `DEAD STOCK ALERT (≤ ${fmt(bowser.deadStock)} L)`
    : `Space Left: ${fmt(remaining)} L`;

  return `
    <article class="asset-card ${isDeadAlert ? 'is-dead-alert' : ''}" id="card-bowser-${bowser.id}">
      <h3 class="asset-title">${bowser.name} (${fmt(bowser.capacity)} L)</h3>
      <svg class="bowser-svg" viewBox="0 0 320 148" role="img" aria-label="${bowser.name} fuel level">
        <defs>
          <clipPath id="clip-bowser-${bowser.id}">
            <rect x="18" y="26" width="212" height="84" rx="26"></rect>
          </clipPath>
          <linearGradient id="grad-bowser-${bowser.id}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${isDeadAlert ? '#f87171' : '#38bdf8'}"></stop>
            <stop offset="100%" stop-color="${isDeadAlert ? '#b91c1c' : '#0284c7'}"></stop>
          </linearGradient>
        </defs>
        <!-- Top inlet hatch -->
        <rect x="114" y="14" width="24" height="12" rx="3" fill="#475569"></rect>
        <!-- Chassis & Cab -->
        <rect x="18" y="110" width="278" height="12" rx="3" fill="#334155"></rect>
        <path d="M236,52 L278,52 L298,78 L298,110 L236,110 Z" fill="#1e293b" stroke="#64748b" stroke-width="2"></path>
        <path d="M258,59 L275,59 L288,77 L258,77 Z" fill="#38bdf8" opacity="0.45"></path>
        <!-- Roof warning beacon -->
        <rect id="beacon-${bowser.id}" class="${isDeadAlert ? 'beacon-alert' : ''}" x="248" y="42" width="12" height="10" rx="3" fill="${isDeadAlert ? '#ef4444' : '#64748b'}"></rect>
        <!-- Tanker barrel -->
        <rect x="16" y="24" width="216" height="88" rx="28" fill="#091526" stroke="#94a3b8" stroke-width="2.5"></rect>
        <g clip-path="url(#clip-bowser-${bowser.id})">
          <!-- Dead stock red band -->
          <rect x="16" y="${deadLineY.toFixed(1)}" width="216" height="120" fill="rgba(239,68,68,0.22)"></rect>
          <!-- Animated fuel liquid -->
          <g id="level-bowser-${bowser.id}" transform="translate(0, ${liquidY.toFixed(1)})">
            <path class="wave-back" d="${WAVE_PATH}" fill="${isDeadAlert ? '#ef4444' : '#7dd3fc'}" opacity="0.45" transform="translate(-35,-3)"></path>
            <path class="wave-front" d="${WAVE_PATH}" fill="url(#grad-bowser-${bowser.id})"></path>
          </g>
          <!-- Dead stock line -->
          <line x1="18" y1="${deadLineY.toFixed(1)}" x2="230" y2="${deadLineY.toFixed(1)}" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"></line>
        </g>
        <!-- Center % label -->
        <text id="pct-bowser-${bowser.id}" x="124" y="76" text-anchor="middle" fill="#ffffff" font-size="22" font-weight="800" style="text-shadow:0 2px 4px rgba(0,0,0,0.8)">${pct.toFixed(0)}%</text>
        <!-- Wheels -->
        <circle cx="54" cy="126" r="14" fill="#0f172a" stroke="#64748b" stroke-width="3"></circle>
        <circle cx="94" cy="126" r="14" fill="#0f172a" stroke="#64748b" stroke-width="3"></circle>
        <circle cx="268" cy="126" r="14" fill="#0f172a" stroke="#64748b" stroke-width="3"></circle>
      </svg>
      <div id="qty-bowser-${bowser.id}" class="asset-qty">${fmt(bowser.balance)} L</div>
      <div id="meta-bowser-${bowser.id}" class="asset-meta">Usable: ${fmt(Math.max(0, bowser.balance - bowser.deadStock))} L &bull; Dead Stock: ${fmt(bowser.deadStock)} L</div>
      <span id="pill-bowser-${bowser.id}" class="asset-pill ${pillClass}">${pillText}</span>
    </article>
  `;
}

export function renderManifoldSvg() {
  const routes = [
    { v: 'lubcon', b: 'mercedes', d: 'M150,0 L150,48 L225,48 L225,96' },
    { v: 'lubcon', b: 'volvo', d: 'M150,0 L150,48 L675,48 L675,96' },
    { v: 'octavus', b: 'mercedes', d: 'M450,0 L450,48 L225,48 L225,96' },
    { v: 'octavus', b: 'volvo', d: 'M450,0 L450,48 L675,48 L675,96' },
    { v: 'airfield', b: 'mercedes', d: 'M750,0 L750,48 L225,48 L225,96' },
    { v: 'airfield', b: 'volvo', d: 'M750,0 L750,48 L675,48 L675,96' },
  ];

  const staticPaths = [
    'M150,0 L150,48', 'M450,0 L450,48', 'M750,0 L750,48',
    'M150,48 L750,48', 'M225,48 L225,96', 'M675,48 L675,96',
  ];

  return `
    <svg class="manifold-svg" viewBox="0 0 900 96" preserveAspectRatio="none" aria-hidden="true">
      ${staticPaths.map((d) => `<path class="pipe-base" d="${d}"></path><path class="pipe-inner" d="${d}"></path>`).join('')}
      ${routes.map((r) => `<path class="pipe-flow" data-route="${r.v}-${r.b}" d="${r.d}"></path>`).join('')}
    </svg>
  `;
}

export function setVendorVisual(root, vendorId, balance, visualScale) {
  const pct = balance <= 0 ? 0 : Math.min(100, (balance / Math.max(visualScale || 0, balance)) * 100);
  const liquidY = pct <= 0 ? 204 : 196 - (pct / 100) * 162;
  const levelEl = root.querySelector(`#level-vendor-${vendorId}`);
  const pctEl = root.querySelector(`#pct-vendor-${vendorId}`);
  const qtyEl = root.querySelector(`#qty-vendor-${vendorId}`);
  if (levelEl) levelEl.setAttribute('transform', `translate(0, ${liquidY.toFixed(1)})`);
  if (pctEl) pctEl.textContent = `${pct.toFixed(0)}%`;
  if (qtyEl) qtyEl.textContent = `${fmt(balance)} L`;
}

export function setBowserVisual(root, bowserId, balance, capacity) {
  const pct = Math.min(100, Math.max(0, (balance / capacity) * 100));
  const liquidY = pct <= 0 ? 116 : 110 - (pct / 100) * 84;
  const levelEl = root.querySelector(`#level-bowser-${bowserId}`);
  const pctEl = root.querySelector(`#pct-bowser-${bowserId}`);
  const qtyEl = root.querySelector(`#qty-bowser-${bowserId}`);
  if (levelEl) levelEl.setAttribute('transform', `translate(0, ${liquidY.toFixed(1)})`);
  if (pctEl) pctEl.textContent = `${pct.toFixed(0)}%`;
  if (qtyEl) qtyEl.textContent = `${fmt(balance)} L`;
}

export function animateFlow(root, vendorId, bowserId, durationMs = 2200, onFrame) {
  const pipe = root.querySelector(`[data-route="${vendorId}-${bowserId}"]`);
  const vCard = root.querySelector(`#card-vendor-${vendorId}`);
  const bCard = root.querySelector(`#card-bowser-${bowserId}`);

  if (pipe) pipe.classList.add('active');
  if (vCard) vCard.classList.add('is-active');
  if (bCard) bCard.classList.add('is-active');

  const start = performance.now();
  return new Promise((resolve) => {
    function step(now) {
      const rawT = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - rawT, 3);
      if (onFrame) onFrame(eased);
      if (rawT < 1) {
        requestAnimationFrame(step);
      } else {
        if (pipe) pipe.classList.remove('active');
        if (vCard) vCard.classList.remove('is-active');
        if (bCard) bCard.classList.remove('is-active');
        resolve();
      }
    }
    requestAnimationFrame(step);
  });
}