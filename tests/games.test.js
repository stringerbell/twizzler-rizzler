import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, MAX_RAW, rizzScore, rizzTitle, quizCoins, agePoints } from '../js/games/quizlogic.js';
import { buildLevel, levelSpeed, levelBonus, PATTERNS, MIN_GAP, GROUND_Y, CEIL_Y } from '../js/games/runlogic.js';
import { INGREDIENTS, makeOrder, twistAccuracy, twizzlerPoints, makerCoins } from '../js/games/makerlogic.js';
import { emptyInventory, addItem, takeItem, pushOut, heatAfterHit, lifePayout, STACK_MAX, SLOT_COUNT, MAX_HEAT } from '../js/games/lifelogic.js';
import { mulberry32 } from '../js/games/runlogic.js';

// ---------------------------------------------------------------- quiz
const bestAnswers = () => Object.fromEntries(QUESTIONS.map((q) => [q.id, q.type === 'number' ? 10 : q.options.indexOf(q.options.reduce((a, b) => (b.points > a.points ? b : a)))]));
const worstAnswers = () => Object.fromEntries(QUESTIONS.map((q) => [q.id, q.type === 'number' ? 40 : q.options.indexOf(q.options.reduce((a, b) => (b.points < a.points ? b : a)))]));

test('quiz: exactly 7 questions, including happy/sad and age', () => {
  assert.equal(QUESTIONS.length, 7);
  assert.deepEqual(QUESTIONS[0].options.map((o) => o.label.replace(/[^a-z]/gi, '')), ['Happy', 'Sad']);
  assert.equal(QUESTIONS[1].id, 'age');
});

test('quiz: the best possible points add up to MAX_RAW', () => {
  const max = QUESTIONS.reduce((s, q) => s + (q.type === 'number' ? 2 : Math.max(...q.options.map((o) => o.points))), 0);
  assert.equal(max, MAX_RAW);
});

test('quiz: score always lands between 1 and 30, and both ends are reachable', () => {
  assert.equal(rizzScore(bestAnswers()), 30);
  assert.equal(rizzScore(worstAnswers()), 1);
  assert.equal(rizzScore({}), 1);
  assert.equal(rizzScore(bestAnswers(), 2), 30); // cologne can't push past 30
  assert.equal(rizzScore(worstAnswers(), 2), 3);
  const rand = mulberry32(5);
  for (let i = 0; i < 300; i++) {
    const a = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.type === 'number' ? Math.floor(rand() * 150) - 10 : Math.floor(rand() * q.options.length)]));
    const s = rizzScore(a);
    assert.ok(Number.isInteger(s) && s >= 1 && s <= 30);
  }
});

test('quiz: titles for the two ends of the scale', () => {
  assert.equal(rizzTitle(1), "I don't think you even have a jaw");
  assert.equal(rizzTitle(30), "You're the gigachad level twizzler rizzler");
  for (let s = 1; s <= 30; s++) assert.ok(rizzTitle(s).length > 0);
});

test('quiz: higher score = more coins; weird ages get no points', () => {
  assert.ok(quizCoins(30) > quizCoins(29));
  assert.equal(agePoints('banana'), 0);
  assert.equal(agePoints(0), 0);
  assert.equal(agePoints(999), 0);
  assert.ok(agePoints(9) > 0);
});

// ---------------------------------------------------------------- run
test('run: the same level is always built the same way', () => {
  assert.deepEqual(buildLevel(3), buildLevel(3));
  assert.notDeepEqual(buildLevel(3).order, buildLevel(4).order);
});

test('run: levels get faster and longer, but speed is capped', () => {
  assert.ok(levelSpeed(5) > levelSpeed(1));
  assert.equal(levelSpeed(999), 620);
  assert.ok(buildLevel(6).order.length > buildLevel(1).order.length);
  assert.ok(levelBonus(2) > levelBonus(1));
});

test('run: level 1 only uses beginner patterns', () => {
  for (const name of buildLevel(1).order) assert.equal(PATTERNS[name].min, 1, name);
});

test('run: there is always room to land between patterns, and a runway at the start', () => {
  for (let lvl = 1; lvl <= 25; lvl++) {
    const L = buildLevel(lvl);
    assert.ok(L.obstacles[0].x >= 800, `level ${lvl} runway`);
    // rebuild pattern extents from the order and check gaps
    let prevEnd = -Infinity;
    let i = 0;
    for (const name of L.order) {
      const p = PATTERNS[name].build();
      if (!p.obs.length) continue;
      const start = L.obstacles[i].x - Math.min(...p.obs.map((o) => (o.type === 'saw' ? o.x - o.r : o.x))) ;
      const first = start + Math.min(...p.obs.map((o) => (o.type === 'saw' ? o.x - o.r : o.x)));
      assert.ok(first - prevEnd >= MIN_GAP, `level ${lvl} gap before ${name}: ${first - prevEnd}`);
      prevEnd = start + p.w;
      i += p.obs.length;
    }
    assert.ok(L.length > prevEnd + 200, `level ${lvl} finish line is after the last obstacle`);
    const xs = L.obstacles.map((o) => o.x);
    assert.deepEqual(xs, [...xs].sort((a, b) => a - b), `level ${lvl} obstacles are in order`);
    const cx = L.coins.map((c) => c.x);
    assert.deepEqual(cx, [...cx].sort((a, b) => a - b), `level ${lvl} coins are in order`);
    for (const c of L.coins) assert.ok(c.y > CEIL_Y + 20 && c.y < GROUND_Y, `level ${lvl} coin is reachable`);
  }
});

// ---------------------------------------------------------------- maker
test('maker: every order can be finished from its shelf, with no repeats', () => {
  const rand = mulberry32(42);
  for (let n = 0; n < 40; n++) {
    const o = makeOrder(n, rand);
    assert.ok(o.steps.length >= 3);
    assert.equal(new Set(o.steps).size, o.steps.length);
    assert.equal(o.shelf.length, 8);
    assert.equal(new Set(o.shelf).size, 8);
    for (const s of o.steps) {
      assert.ok(o.shelf.includes(s), `shelf has ${s}`);
      assert.ok(INGREDIENTS[s]);
    }
    assert.ok(o.steps.includes(o.flavor.key));
  }
});

test('maker: later orders are longer', () => {
  const rand = mulberry32(1);
  assert.ok(makeOrder(8, rand).steps.length > makeOrder(0, rand).steps.length);
});

test('maker: twist accuracy is 1 in the zone and fades outside it', () => {
  assert.equal(twistAccuracy(0.5, 0.5, 0.07), 1);
  assert.equal(twistAccuracy(0.56, 0.5, 0.07), 1);
  const near = twistAccuracy(0.62, 0.5, 0.07);
  const far = twistAccuracy(0.8, 0.5, 0.07);
  assert.ok(near < 1 && near > far);
  assert.equal(twistAccuracy(1, 0.3, 0.07), 0);
});

test('maker: better and faster twizzlers score more; mistakes cost points', () => {
  const perfect = twizzlerPoints({ accuracy: 1, seconds: 3, mistakes: 0 });
  assert.ok(perfect > twizzlerPoints({ accuracy: 0.5, seconds: 3, mistakes: 0 }));
  assert.ok(perfect > twizzlerPoints({ accuracy: 1, seconds: 9, mistakes: 0 }));
  assert.ok(perfect > twizzlerPoints({ accuracy: 1, seconds: 3, mistakes: 2 }));
  assert.equal(twizzlerPoints({ accuracy: 0, seconds: 99, mistakes: 20 }), 10);
  assert.ok(makerCoins(800) > makerCoins(400));
});

// ---------------------------------------------------------------- life
test('life: inventory stacks, fills 9 slots, then says full', () => {
  const inv = emptyInventory();
  assert.equal(inv.length, SLOT_COUNT);
  for (let i = 0; i < STACK_MAX; i++) assert.equal(addItem(inv, 'pie'), 0);
  assert.equal(addItem(inv, 'pie'), 1);
  assert.equal(addItem(inv, 'tomato'), 2);
  assert.equal(inv[0].count, STACK_MAX);
  for (let i = 0; i < 200; i++) addItem(inv, 'fish');
  assert.equal(addItem(inv, 'donut'), -1);
});

test('life: throwing uses up the stack and empties the slot', () => {
  const inv = emptyInventory();
  addItem(inv, 'tomato');
  addItem(inv, 'tomato');
  assert.equal(takeItem(inv, 0), 'tomato');
  assert.equal(inv[0].count, 1);
  assert.equal(takeItem(inv, 0), 'tomato');
  assert.equal(inv[0], null);
  assert.equal(takeItem(inv, 0), null);
  assert.equal(takeItem(inv, 5), null);
});

test('life: you cannot walk through buildings', () => {
  const boxes = [{ minX: -5, maxX: 5, minZ: -5, maxZ: 5 }];
  assert.deepEqual(pushOut(20, 20, 0.5, boxes), { x: 20, z: 20 });
  const side = pushOut(5.2, 0, 0.5, boxes);
  assert.ok(Math.abs(side.x - 5.5) < 1e-9 && side.z === 0);
  const inside = pushOut(4.9, 0, 0.5, boxes);
  assert.equal(inside.x, 5.5);
  const corner = pushOut(5.2, 5.2, 0.5, boxes);
  assert.ok(Math.hypot(corner.x - 5, corner.z - 5) >= 0.5 - 1e-9);
});

test('life: heat is capped; getting arrested costs half your loot', () => {
  assert.equal(heatAfterHit(0, false), 1);
  assert.equal(heatAfterHit(0, true), 2);
  assert.equal(heatAfterHit(MAX_HEAT, true), MAX_HEAT);
  assert.equal(lifePayout(101, true), 50);
  assert.equal(lifePayout(101, false), 101);
});
