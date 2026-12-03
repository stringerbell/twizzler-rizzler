// Vault Codes: your whole save squeezed into a short code you can write down
// and type into any computer. No server needed. The code is scrambled with your
// codename, so you need both to restore.
//
// IMPORTANT: the code stores "which items you own" by their position in CATALOG.
// Only ever add new shop items at the END of a slot's list... or simpler: if you
// change CATALOG at all, bump VERSION so old codes are rejected instead of
// loading the wrong stuff.
import { CATALOG, SLOTS } from './catalog.js';

export const VERSION = 1;
// No I, L, O or U: they look like 1, 1, 0 and V.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CHECK_BITS = 13;

// [field, bits]. Values are clamped to fit.
const BEST_FIELDS = [['quiz', 5], ['clicker', 11], ['maker', 13], ['life', 12]];
const COIN_BITS = 20;
const LEVEL_BITS = 6;
const SLOT_BITS = 4;

const slotItems = (slot) => CATALOG.filter((it) => it.slot === slot);

function hashKey(codename) {
  const name = String(codename || '').trim().toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function keystream(seed) {
  let a = (seed ^ 0x5a17c0de) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) & 1;
  };
}

function checksum(bits, key) {
  let h = key ^ 0x9e3779b9;
  for (const b of bits) h = Math.imul(h ^ b, 16777619) + 0x1b873593;
  return (h >>> 7) & ((1 << CHECK_BITS) - 1);
}

function push(bits, value, n) {
  const v = Math.max(0, Math.min(2 ** n - 1, Math.floor(Number(value) || 0)));
  for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(v / 2 ** i) % 2);
}

function reader(bits) {
  let i = 0;
  return (n) => {
    let v = 0;
    for (let k = 0; k < n; k++) v = v * 2 + (bits[i++] || 0);
    return v;
  };
}

/** state → "XXXX-XXXX-…" */
export function encodeSave(state) {
  const bits = [];
  push(bits, VERSION, 3);
  push(bits, state.coins, COIN_BITS);
  for (const it of CATALOG) bits.push(state.owned.includes(it.id) ? 1 : 0);
  for (const slot of SLOTS) {
    const idx = slotItems(slot).findIndex((it) => it.id === state.equipped[slot]);
    push(bits, idx + 1, SLOT_BITS); // 0 = nothing
  }
  push(bits, state.runLevel, LEVEL_BITS);
  for (const [game, n] of BEST_FIELDS) push(bits, state.best?.[game] ?? 0, n);

  const key = hashKey(state.codename);
  push(bits, checksum(bits, key), CHECK_BITS);
  while (bits.length % 5) bits.push(0);
  const ks = keystream(key);
  let out = '';
  for (let i = 0; i < bits.length; i += 5) {
    let v = 0;
    for (let k = 0; k < 5; k++) v = v * 2 + (bits[i + k] ^ ks());
    out += ALPHABET[v];
  }
  return out.match(/.{1,4}/g).join('-');
}

export function normalizeCode(code) {
  return String(code || '')
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V')
    .replace(/[^0-9A-Z]/g, '');
}

/**
 * Returns { ok: true, save: {codename, coins, owned, equipped, runLevel, best} }
 * or { ok: false, reason: 'empty' | 'bad' }.
 */
export function decodeSave(code, codename) {
  const text = normalizeCode(code);
  if (!text) return { ok: false, reason: 'empty' };
  const key = hashKey(codename);
  const ks = keystream(key);
  const bits = [];
  for (const ch of text) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return { ok: false, reason: 'bad' };
    for (let k = 4; k >= 0; k--) bits.push(((v >> k) & 1) ^ ks());
  }
  const dataLen = 3 + COIN_BITS + CATALOG.length + SLOTS.length * SLOT_BITS + LEVEL_BITS + BEST_FIELDS.reduce((s, [, n]) => s + n, 0);
  if (bits.length !== Math.ceil((dataLen + CHECK_BITS) / 5) * 5) return { ok: false, reason: 'bad' };
  const data = bits.slice(0, dataLen);
  const read = reader(bits);
  if (read(3) !== VERSION) return { ok: false, reason: 'bad' };
  const coins = read(COIN_BITS);
  const owned = CATALOG.filter(() => read(1) === 1).map((it) => it.id);
  const equipped = {};
  for (const slot of SLOTS) {
    const idx = read(SLOT_BITS);
    equipped[slot] = slotItems(slot)[idx - 1]?.id ?? null;
  }
  const runLevel = Math.max(1, read(LEVEL_BITS));
  const best = {};
  for (const [game, n] of BEST_FIELDS) {
    const v = read(n);
    if (v > 0) best[game] = v;
  }
  if (read(CHECK_BITS) !== checksum(data, key)) return { ok: false, reason: 'bad' };
  return { ok: true, save: { codename: String(codename || '').trim(), coins, owned, equipped, runLevel, best } };
}
