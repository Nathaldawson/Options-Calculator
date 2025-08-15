// Lightweight pub/sub store with localStorage persistence
const STORAGE_KEY = 'options_calc_state_v1';

const defaultState = () => ({
  market: {
    symbol: 'NIFTY',
    spot: 22500,
    strike: null,
    targetDateISO: new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10),
  },
  strategy: {
    name: 'Custom',
    lotSize: 50,
    riskFreePct: 6,
    dividendPct: 0,
    globalIvPct: 18,
  },
  expiryISO: '',
  legs: [],
  drafts: [],
  oi: [],
  ui: {
    dteDays: 1,
    theme: 'dark',
    chart: { spanPct: 10 },
  },
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const state = JSON.parse(raw);
    return { ...defaultState(), ...state };
  } catch {
    return defaultState();
  }
}

const listeners = new Set();
let state = loadState();

function notify() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  for (const l of listeners) l(state);
}

export const Store = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  getState() {
    return state;
  },
  setState(partial) {
    state = { ...state, ...partial };
    notify();
  },
  update(path, value) {
    // path like 'strategy.globalIvPct' or ['market','spot']
    const parts = Array.isArray(path) ? path : String(path).split('.');
    let ptr = state;
    for (let i = 0; i < parts.length - 1; i++) {
      const key = parts[i];
      ptr[key] = { ...ptr[key] };
      ptr = ptr[key];
    }
    ptr[parts[parts.length - 1]] = value;
    notify();
  },
  replace(next) {
    state = next;
    notify();
  },
};

// Helpers
export function getDteFraction(expiryISO, targetDateISO) {
  const t0 = new Date(targetDateISO);
  const te = new Date(expiryISO);
  const dt = Math.max(0, te.getTime() - t0.getTime());
  return dt / (365 * 24 * 3600 * 1000);
}

export function nextThursdayISO(from = new Date()) {
  const d = new Date(from);
  const day = d.getDay(); // 0 Sun ... 4 Thu
  const offset = (4 - day + 7) % 7 || 7; // next Thursday (if Thu today, jump to next week)
  d.setDate(d.getDate() + offset);
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}


