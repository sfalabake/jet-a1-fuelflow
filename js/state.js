export const STORAGE_KEY = 'jetA1FuelFlow_state_v1';
export const SYNC_EVENT_KEY = 'jetA1FuelFlow_lastEvent';
export const CHANNEL_NAME = 'jet_a1_fuelflow_live_sync';

export const DEFAULT_PINS = {
  admin: '1234',
  operator: '2222',
};

const channel = typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel(CHANNEL_NAME)
  : null;

function createBaseVendors(lubcon = 0, octavus = 0, airfield = 0) {
  // No fixed capacity cap — visualScale automatically tracks active batch/peak
  return [
    { id: 'lubcon', name: 'Lubcon', balance: lubcon, visualScale: lubcon, lastAllocation: lubcon },
    { id: 'octavus', name: 'Octavus', balance: octavus, visualScale: octavus, lastAllocation: octavus },
    { id: 'airfield', name: 'Airfield', balance: airfield, visualScale: airfield, lastAllocation: airfield },
  ];
}

function createBaseBowsers(mercBal = 0, volvoBal = 0, mercDead = 2000, volvoDead = 1000) {
  return [
    { id: 'mercedes', name: 'Mercedes Bowser', capacity: 33000, balance: mercBal, deadStock: mercDead },
    { id: 'volvo', name: 'Volvo Bowser', capacity: 10000, balance: volvoBal, deadStock: volvoDead },
  ];
}

export function getDemoState() {
  const now = new Date().toISOString();
  return {
    openingStock: 115000,
    settings: { reorderLevel: 100000 },
    vendors: createBaseVendors(100000, 0, 0),
    bowsers: createBaseBowsers(10000, 5000, 2000, 1000),
    transactions: [
      {
        id: 'TX-0001',
        timestamp: now,
        type: 'opening',
        from: 'System Baseline',
        to: 'Lubcon 100kL • Mercedes 10kL • Volvo 5kL',
        quantity: 115000,
        person: 'System Demo',
        reference: 'PROPOSAL-BASELINE',
        notes: 'Demo baseline matching proposal example (100,000L at Lubcon).',
      },
    ],
    auditLog: [
      {
        timestamp: now,
        role: 'system',
        actor: 'FuelFlow Setup',
        action: 'INITIALIZE_DEMO',
        details: 'Loaded proposal baseline: Lubcon 100,000L, Mercedes 10,000L, Volvo 5,000L.',
      },
    ],
  };
}

export function getCleanZeroState(existingSettings = { reorderLevel: 100000 }, mercDead = 2000, volvoDead = 1000) {
  const now = new Date().toISOString();
  return {
    openingStock: 0,
    settings: { reorderLevel: Number(existingSettings.reorderLevel) || 100000 },
    vendors: createBaseVendors(0, 0, 0),
    bowsers: createBaseBowsers(0, 0, mercDead, volvoDead),
    transactions: [
      {
        id: 'TX-0001',
        timestamp: now,
        type: 'opening',
        from: 'Reset',
        to: 'All Tanks & Bowsers Zeroed',
        quantity: 0,
        person: 'Admin',
        reference: 'CLEAN-START',
        notes: 'Balances cleared to 0L. Ready for fresh allocations.',
      },
    ],
    auditLog: [
      {
        timestamp: now,
        role: 'admin',
        actor: 'Admin',
        action: 'RESET_ZERO',
        details: 'All vendor and bowser balances reset to 0L.',
      },
    ],
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Fallback to demo state if storage is unreadable
  }
  const initial = getDemoState();
  saveState(initial);
  return initial;
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function computeTotals(state) {
  const vendorTotal = state.vendors.reduce((sum, v) => sum + v.balance, 0);
  const bowserTotal = state.bowsers.reduce((sum, b) => sum + b.balance, 0);
  const bowserCapTotal = state.bowsers.reduce((sum, b) => sum + b.capacity, 0);
  const totalStock = vendorTotal + bowserTotal;
  const reorderLevel = Number(state.settings.reorderLevel) || 0;
  const reorderAlert = totalStock <= reorderLevel;
  const deadStockAlerts = state.bowsers.filter((b) => b.balance <= b.deadStock);

  return {
    vendorTotal,
    bowserTotal,
    bowserCapTotal,
    totalStock,
    reorderLevel,
    reorderAlert,
    deadStockAlerts,
  };
}

export function broadcastEvent(payload) {
  const packet = { ...payload, eventId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
  if (channel) {
    channel.postMessage(packet);
  }
  localStorage.setItem(SYNC_EVENT_KEY, JSON.stringify(packet));
}

export function onSyncMessage(handler) {
  let lastSeenId = null;
  const dispatch = (packet) => {
    if (!packet || !packet.eventId || packet.eventId === lastSeenId) return;
    lastSeenId = packet.eventId;
    handler(packet);
  };

  if (channel) {
    channel.addEventListener('message', (e) => dispatch(e.data));
  }
  window.addEventListener('storage', (e) => {
    if (e.key === SYNC_EVENT_KEY && e.newValue) {
      try {
        dispatch(JSON.parse(e.newValue));
      } catch {
        // Ignore malformed event
      }
    }
  });
}