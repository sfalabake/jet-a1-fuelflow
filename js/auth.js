import { DEFAULT_PINS } from './state.js';

const SESSION_KEY = 'jetA1FuelFlow_session_v1';

export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Fallback
  }
  return { role: 'admin', name: 'Supervisor' };
}

export function saveSession(role, name) {
  const session = { role, name: (name || role).trim() };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function verifyRolePin(role, pin) {
  if (role === 'viewer') return true;
  return String(pin).trim() === DEFAULT_PINS[role];
}

export function canRecordOperations(role) {
  return role === 'admin' || role === 'operator';
}

export function isAdmin(role) {
  return role === 'admin';
}