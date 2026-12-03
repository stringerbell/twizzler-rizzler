// Saves your coins, stuff you bought, and what your twizzler is wearing.
import { itemById } from './catalog.js';

export const STORAGE_KEY = 'twizzler-rizzler-v1';
export const MAX_CODENAME = 20;

export function defaultState() {
  return {
    codename: '',
    coins: 0,
    owned: ['flavor-strawberry'],
    equipped: { color: 'flavor-strawberry', hat: null, eyes: null, neck: null, trail: null },
    runLevel: 1,
    best: {},
    muted: false,
  };
}

function sanitize(raw) {
  const d = defaultState();
  if (!raw || typeof raw !== 'object') return d;
  const s = { ...d };
  if (typeof raw.codename === 'string') s.codename = cleanCodename(raw.codename);
  if (Number.isFinite(raw.coins) && raw.coins >= 0) s.coins = Math.floor(raw.coins);
  if (Array.isArray(raw.owned)) {
    s.owned = [...new Set([...d.owned, ...raw.owned.filter((id) => itemById(id))])];
  }
  if (raw.equipped && typeof raw.equipped === 'object') {
    for (const slot of Object.keys(d.equipped)) {
      const id = raw.equipped[slot];
      const it = itemById(id);
      if (it && it.slot === slot && s.owned.includes(id)) s.equipped[slot] = id;
    }
  }
  if (Number.isInteger(raw.runLevel) && raw.runLevel >= 1) s.runLevel = raw.runLevel;
  if (raw.best && typeof raw.best === 'object') s.best = { ...raw.best };
  s.muted = !!raw.muted;
  return s;
}

export function cleanCodename(name) {
  return String(name ?? '').replace(/\s+/g, ' ').trimStart().slice(0, MAX_CODENAME);
}

export function createStore(storage) {
  let state;
  try {
    state = sanitize(JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    state = defaultState();
  }
  const subs = new Set();

  function commit() {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep playing anyway */
    }
    for (const fn of subs) fn(state);
  }

  return {
    get state() {
      return state;
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    addCoins(n) {
      const add = Math.max(0, Math.floor(Number(n) || 0));
      state.coins += add;
      commit();
      return add;
    },
    owns(id) {
      return state.owned.includes(id);
    },
    buy(id) {
      const it = itemById(id);
      if (!it) return { ok: false, reason: 'unknown' };
      if (state.owned.includes(id)) return { ok: false, reason: 'owned' };
      if (state.coins < it.price) return { ok: false, reason: 'broke', need: it.price - state.coins };
      state.coins -= it.price;
      state.owned.push(id);
      if (it.kind === 'drip') state.equipped[it.slot] = id; // wear it right away
      commit();
      return { ok: true };
    },
    equip(id) {
      const it = itemById(id);
      if (!it || it.kind !== 'drip' || !state.owned.includes(id)) return false;
      state.equipped[it.slot] = id;
      commit();
      return true;
    },
    unequip(slot) {
      if (!(slot in state.equipped)) return false;
      // You can't be a twizzler with no flavor.
      state.equipped[slot] = slot === 'color' ? 'flavor-strawberry' : null;
      commit();
      return true;
    },
    setCodename(name) {
      state.codename = cleanCodename(name);
      commit();
      return state.codename;
    },
    setRunLevel(level) {
      if (Number.isInteger(level) && level > state.runLevel) {
        state.runLevel = level;
        commit();
      }
    },
    setBest(game, score) {
      if (!(score > (state.best[game] ?? -Infinity))) return false;
      state.best[game] = score;
      commit();
      return true;
    },
    setMuted(m) {
      state.muted = !!m;
      commit();
    },
    /** Replace the whole save (used by Vault Codes). Bad data is cleaned up first. */
    restore(save) {
      state = sanitize({ ...save, muted: state.muted });
      commit();
    },
    reset() {
      state = defaultState();
      commit();
    },
  };
}
