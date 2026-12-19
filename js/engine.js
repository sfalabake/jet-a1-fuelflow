import { computeTotals } from './state.js';

function nextTxId(state) {
  return `TX-${String(state.transactions.length + 1).padStart(4, '0')}`;
}

function logAudit(state, role, actor, action, details) {
  state.auditLog.unshift({
    timestamp: new Date().toISOString(),
    role,
    actor,
    action,
    details,
  });
}

export function executeTransfer(state, { vendorId, bowserId, quantity, person, reference }, session) {
  const qty = Number(quantity);
  const vendor = state.vendors.find((v) => v.id === vendorId);
  const bowser = state.bowsers.find((b) => b.id === bowserId);
  if (!vendor || !bowser) return { error: 'Invalid vendor or bowser selected.' };
  if (!Number.isFinite(qty) || qty <= 0) return { error: 'Quantity must be greater than 0 L.' };
  if (qty > vendor.balance) {
    return { error: `Insufficient stock at ${vendor.name}. Available: ${vendor.balance.toLocaleString()} L.` };
  }
  const spaceLeft = bowser.capacity - bowser.balance;
  if (qty > spaceLeft) {
    return { error: `${bowser.name} cannot hold ${qty.toLocaleString()} L. Remaining capacity: ${spaceLeft.toLocaleString()} L.` };
  }

  const vendorBefore = vendor.balance;
  const bowserBefore = bowser.balance;
  vendor.balance -= qty;
  bowser.balance += qty;

  const tx = {
    id: nextTxId(state),
    timestamp: new Date().toISOString(),
    type: 'transfer',
    from: vendor.name,
    to: bowser.name,
    quantity: qty,
    person: person.trim(),
    reference: (reference || '').trim() || 'INTERNAL-COLLECTION',
    notes: `${vendor.name}: ${vendorBefore.toLocaleString()}L → ${vendor.balance.toLocaleString()}L | ${bowser.name}: ${bowserBefore.toLocaleString()}L → ${bowser.balance.toLocaleString()}L`,
  };
  state.transactions.unshift(tx);
  logAudit(state, session.role, person.trim(), 'TRANSFER', `${qty.toLocaleString()} L from ${vendor.name} to ${bowser.name}`);

  return {
    ok: true,
    tx,
    animation: {
      kind: 'transfer',
      vendorId,
      bowserId,
      quantity: qty,
      vendorBefore,
      vendorAfter: vendor.balance,
      vendorScale: vendor.visualScale,
      bowserBefore,
      bowserAfter: bowser.balance,
      bowserCap: bowser.capacity,
      label: `FLOWING: ${qty.toLocaleString()} L • ${vendor.name.toUpperCase()} → ${bowser.name.toUpperCase()}`,
    },
  };
}

export function executeAllocation(state, { vendorId, quantity, offset, reference, person }, session) {
  const qty = Number(quantity);
  const offsetQty = Math.max(0, Number(offset) || 0);
  const vendor = state.vendors.find((v) => v.id === vendorId);
  if (!vendor) return { error: 'Invalid vendor.' };
  if (!Number.isFinite(qty) || qty <= 0) return { error: 'Allocation quantity must be greater than 0 L.' };
  if (offsetQty > qty) return { error: 'Initial draw offset cannot exceed allocation quantity.' };

  const netCredit = qty - offsetQty;
  const before = vendor.balance;
  vendor.balance += netCredit;
  vendor.lastAllocation = qty;
  // Auto-scale dynamically upwards — no fixed cap!
  vendor.visualScale = Math.max(vendor.visualScale || 0, vendor.balance);

  const tx = {
    id: nextTxId(state),
    timestamp: new Date().toISOString(),
    type: 'allocation',
    from: 'HQ Allocation',
    to: vendor.name,
    quantity: netCredit,
    person: person.trim(),
    reference: (reference || '').trim() || 'VENDOR-ALLOC',
    notes: offsetQty > 0 ? `Gross ${qty.toLocaleString()} L less ${offsetQty.toLocaleString()} L initial draw.` : 'New allocation credited (auto-scaled).',
  };
  state.transactions.unshift(tx);
  logAudit(state, session.role, person.trim(), 'ALLOCATION', `Credited ${netCredit.toLocaleString()} L to ${vendor.name} (no fixed cap).`);

  return {
    ok: true,
    tx,
    animation: {
      kind: 'vendor',
      vendorId,
      vendorBefore: before,
      vendorAfter: vendor.balance,
      vendorScale: vendor.visualScale,
      label: `CREDITED: +${netCredit.toLocaleString()} L → ${vendor.name.toUpperCase()}`,
    },
  };
}

export function executeIssue(state, { bowserId, aircraft, quantity, pilot, person }, session) {
  const qty = Number(quantity);
  const bowser = state.bowsers.find((b) => b.id === bowserId);
  if (!bowser) return { error: 'Invalid bowser selected.' };
  if (!Number.isFinite(qty) || qty <= 0) return { error: 'Issue quantity must be greater than 0 L.' };
  if (qty > bowser.balance) {
    return { error: `Insufficient fuel in ${bowser.name}. Available: ${bowser.balance.toLocaleString()} L.` };
  }

  const before = bowser.balance;
  bowser.balance -= qty;

  const tx = {
    id: nextTxId(state),
    timestamp: new Date().toISOString(),
    type: 'issue',
    from: bowser.name,
    to: aircraft.trim(),
    quantity: qty,
    person: `${person.trim()} / Pilot: ${pilot.trim()}`,
    reference: aircraft.trim(),
    notes: bowser.balance <= bowser.deadStock ? 'DEAD STOCK ALERT TRIGGERED.' : 'Aircraft refueling completed.',
  };
  state.transactions.unshift(tx);
  logAudit(state, session.role, person.trim(), 'AIRCRAFT_ISSUE', `Issued ${qty.toLocaleString()} L from ${bowser.name} to ${aircraft.trim()} (${pilot.trim()}).`);

  return {
    ok: true,
    tx,
    animation: {
      kind: 'bowser',
      bowserId,
      bowserBefore: before,
      bowserAfter: bowser.balance,
      bowserCap: bowser.capacity,
      label: `ISSUED: ${qty.toLocaleString()} L • ${bowser.name.toUpperCase()} → ${aircraft.trim().toUpperCase()}`,
    },
  };
}

export function executeLoss(state, { bowserId, quantity, reference, person }, session) {
  const qty = Number(quantity);
  const bowser = state.bowsers.find((b) => b.id === bowserId);
  if (!bowser) return { error: 'Invalid bowser selected.' };
  if (!Number.isFinite(qty) || qty <= 0) return { error: 'Loss quantity must be greater than 0 L.' };
  if (qty > bowser.balance) return { error: `Loss cannot exceed ${bowser.name} balance.` };

  const before = bowser.balance;
  bowser.balance -= qty;

  const tx = {
    id: nextTxId(state),
    timestamp: new Date().toISOString(),
    type: 'loss',
    from: bowser.name,
    to: 'Water Check / Loss',
    quantity: qty,
    person: person.trim(),
    reference: (reference || '').trim() || 'WATER-CHECK',
    notes: 'Verified loss deduction.',
  };
  state.transactions.unshift(tx);
  logAudit(state, session.role, person.trim(), 'LOSS_ADJUSTMENT', `Deducted ${qty.toLocaleString()} L loss from ${bowser.name}.`);

  return {
    ok: true,
    tx,
    animation: {
      kind: 'bowser',
      bowserId,
      bowserBefore: before,
      bowserAfter: bowser.balance,
      bowserCap: bowser.capacity,
      label: `LOSS RECORDED: -${qty.toLocaleString()} L (${bowser.name.toUpperCase()})`,
    },
  };
}

export function computeReconciliation(state) {
  const totals = computeTotals(state);
  let allocations = 0;
  let transfers = 0;
  let issues = 0;
  let losses = 0;

  state.transactions.forEach((tx) => {
    if (tx.type === 'allocation') allocations += tx.quantity;
    if (tx.type === 'transfer') transfers += tx.quantity;
    if (tx.type === 'issue') issues += tx.quantity;
    if (tx.type === 'loss') losses += tx.quantity;
  });

  const expectedClosing = state.openingStock + allocations - issues - losses;
  const variance = totals.totalStock - expectedClosing;

  return {
    openingStock: state.openingStock,
    allocations,
    transfers,
    issues,
    losses,
    expectedClosing,
    actualClosing: totals.totalStock,
    variance,
  };
}

export function updateThresholds(state, { reorderLevel, mercDead, volvoDead }, session) {
  state.settings.reorderLevel = Math.max(0, Number(reorderLevel) || 0);
  const merc = state.bowsers.find((b) => b.id === 'mercedes');
  const volvo = state.bowsers.find((b) => b.id === 'volvo');
  if (merc) merc.deadStock = Math.max(0, Number(mercDead) || 0);
  if (volvo) volvo.deadStock = Math.max(0, Number(volvoDead) || 0);

  logAudit(
    state,
    session.role,
    session.name,
    'SETTINGS_UPDATED',
    `Re-order: ${state.settings.reorderLevel.toLocaleString()}L, Merc Dead: ${merc?.deadStock.toLocaleString()}L, Volvo Dead: ${volvo?.deadStock.toLocaleString()}L.`
  );
}