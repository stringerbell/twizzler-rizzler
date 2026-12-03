import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, STORAGE_KEY, MAX_CODENAME } from '../js/store.js';
import { CATALOG, itemById, SLOTS } from '../js/catalog.js';
import { memberId, certificateName } from '../js/member.js';
import { encodeSave, decodeSave, normalizeCode } from '../js/savecode.js';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => (data[k] = String(v)),
  };
}

test('catalog: unique ids, sane prices, every drip item has a slot', () => {
  assert.equal(new Set(CATALOG.map((i) => i.id)).size, CATALOG.length);
  for (const it of CATALOG) {
    assert.ok(Number.isInteger(it.price) && it.price >= 0, it.id);
    if (it.kind === 'drip') assert.ok(SLOTS.includes(it.slot), it.id);
    else assert.ok(it.game && it.emoji, it.id);
  }
  assert.equal(itemById('nope'), null);
});

test('store: starts with zero coins and a strawberry twizzler', () => {
  const s = createStore(fakeStorage());
  assert.equal(s.state.coins, 0);
  assert.equal(s.state.equipped.color, 'flavor-strawberry');
  assert.ok(s.owns('flavor-strawberry'));
});

test('store: coins only go up by whole positive amounts', () => {
  const s = createStore(fakeStorage());
  s.addCoins(10.9);
  s.addCoins(-50);
  s.addCoins(NaN);
  assert.equal(s.state.coins, 10);
});

test('store: buying costs coins, wears drip right away, and cannot be done twice or when broke', () => {
  const s = createStore(fakeStorage());
  assert.deepEqual(s.buy('hat-cap'), { ok: false, reason: 'broke', need: 100 });
  s.addCoins(250);
  assert.deepEqual(s.buy('hat-cap'), { ok: true });
  assert.equal(s.state.coins, 150);
  assert.equal(s.state.equipped.hat, 'hat-cap');
  assert.equal(s.buy('hat-cap').reason, 'owned');
  assert.equal(s.state.coins, 150);
  assert.equal(s.buy('made-up').reason, 'unknown');
});

test('store: can only wear things you own; flavor can never be empty', () => {
  const s = createStore(fakeStorage());
  assert.equal(s.equip('hat-crown'), false);
  assert.equal(s.state.equipped.hat, null);
  s.addCoins(1000);
  s.buy('flavor-grape');
  s.unequip('color');
  assert.equal(s.state.equipped.color, 'flavor-strawberry');
  assert.equal(s.equip('flavor-grape'), true);
  assert.equal(s.equip('perk-run-shield'), false);
});

test('store: saves and loads, and survives garbage in storage', () => {
  const st = fakeStorage();
  const a = createStore(st);
  a.addCoins(500);
  a.buy('eyes-shades');
  a.setCodename('  Captain Rizz  ');
  a.setBest('clicker', 300);
  a.setBest('clicker', 200);
  const b = createStore(st);
  assert.equal(b.state.coins, 380);
  assert.equal(b.state.equipped.eyes, 'eyes-shades');
  assert.equal(b.state.codename, 'Captain Rizz ');
  assert.equal(b.state.best.clicker, 300);

  assert.equal(createStore(fakeStorage({ [STORAGE_KEY]: '{not json' })).state.coins, 0);
  const hacked = createStore(fakeStorage({ [STORAGE_KEY]: JSON.stringify({ coins: -5, owned: ['fake'], equipped: { hat: 'hat-crown' } }) }));
  assert.equal(hacked.state.coins, 0);
  assert.equal(hacked.state.equipped.hat, null);
  assert.deepEqual(hacked.state.owned, ['flavor-strawberry']);
});

test('store: codename is capped', () => {
  const s = createStore(fakeStorage());
  s.setCodename('x'.repeat(99));
  assert.equal(s.state.codename.length, MAX_CODENAME);
});

test('store: run level only goes up', () => {
  const s = createStore(fakeStorage());
  s.setRunLevel(4);
  s.setRunLevel(2);
  assert.equal(s.state.runLevel, 4);
});

test('member card: same name always gets the same number', () => {
  assert.equal(memberId('Captain Rizz'), memberId('  captain rizz '));
  assert.notEqual(memberId('Captain Rizz'), memberId('Captain Rizzo'));
  assert.match(memberId('x'), /^TR-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  assert.equal(certificateName('  '), 'Agent ???');
  assert.equal(certificateName(' Bob '), 'Bob');
});

// ---------------------------------------------------------------- vault codes
function richStore() {
  const s = createStore(fakeStorage());
  s.setCodename('Captain Rizz');
  s.addCoins(5000);
  for (const id of ['hat-crown', 'eyes-star', 'neck-chain', 'flavor-rainbow', 'trail-fire', 'perk-run-shield', 'perk-life-sneakers']) s.buy(id);
  s.equip('flavor-strawberry');
  s.setRunLevel(7);
  s.setBest('quiz', 30);
  s.setBest('clicker', 412);
  s.setBest('maker', 1880);
  s.setBest('life', 96);
  return s;
}

test('vault code: round-trips the whole save onto a fresh computer', () => {
  const a = richStore();
  const code = encodeSave(a.state);
  assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-)*[0-9A-HJKMNP-TV-Z]{1,4}$/);
  assert.ok(code.replace(/-/g, '').length <= 32, `code is short enough to type (${code})`);

  const r = decodeSave(code, 'Captain Rizz');
  assert.equal(r.ok, true);
  const b = createStore(fakeStorage());
  b.restore(r.save);
  assert.equal(b.state.coins, a.state.coins);
  assert.deepEqual([...b.state.owned].sort(), [...a.state.owned].sort());
  assert.deepEqual(b.state.equipped, a.state.equipped);
  assert.equal(b.state.runLevel, 7);
  assert.deepEqual(b.state.best, a.state.best);
  assert.equal(b.state.codename, 'Captain Rizz');
});

test('vault code: brand new save round-trips too', () => {
  const a = createStore(fakeStorage());
  const r = decodeSave(encodeSave(a.state), '');
  assert.equal(r.ok, true);
  assert.equal(r.save.coins, 0);
  assert.deepEqual(r.save.owned, ['flavor-strawberry']);
});

test('vault code: forgiving about lowercase, spaces, dashes and look-alike letters', () => {
  const a = richStore();
  const code = encodeSave(a.state);
  const messy = code.toLowerCase().replace(/-/g, '  ').replace(/0/g, 'o').replace(/1/g, 'l');
  assert.equal(decodeSave(messy, 'captain rizz  ').ok, true);
  assert.equal(normalizeCode('ab-cd il o'), 'ABCD110');
});

test('vault code: wrong codename, typos and junk are rejected', () => {
  const a = richStore();
  const code = encodeSave(a.state);
  assert.equal(decodeSave(code, 'Captain Rizzo').ok, false);
  assert.equal(decodeSave('', 'Captain Rizz').reason, 'empty');
  assert.equal(decodeSave('HELLO', 'Captain Rizz').ok, false);
  assert.equal(decodeSave(code + 'A', 'Captain Rizz').ok, false);
  // change any single character → should not load
  const plain = code.replace(/-/g, '');
  let accepted = 0;
  for (let i = 0; i < plain.length; i++) {
    const swapped = plain.slice(0, i) + (plain[i] === 'A' ? 'B' : 'A') + plain.slice(i + 1);
    if (decodeSave(swapped, 'Captain Rizz').ok) accepted++;
  }
  assert.equal(accepted, 0);
});

test('vault code: giant numbers are clamped instead of breaking the code', () => {
  const a = createStore(fakeStorage());
  a.addCoins(99999999);
  a.setBest('clicker', 999999);
  const r = decodeSave(encodeSave(a.state), '');
  assert.equal(r.ok, true);
  assert.equal(r.save.coins, 2 ** 20 - 1);
  assert.equal(r.save.best.clicker, 2047);
});
