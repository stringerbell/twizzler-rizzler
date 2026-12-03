// Twizzler Run - level building. No drawing in here so it can be tested.

export const GROUND_Y = 440; // y of the floor (canvas is 960 x 540)
export const CEIL_Y = 30;
export const PLAYER_H = 64;
export const SPIKE_W = 40;
export const SPIKE_H = 44;
export const MIN_GAP = 170;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const spikes = (x, n) => Array.from({ length: n }, (_, i) => ({ type: 'spike', x: x + i * SPIKE_W, w: SPIKE_W, h: SPIKE_H }));
const block = (x, w, h) => ({ type: 'block', x, w, h });
const coinArc = (x, w, top) =>
  [0.2, 0.5, 0.8].map((f) => ({ x: x + w * f, y: GROUND_Y - top + Math.abs(f - 0.5) * 80 }));
const coinLine = (x, n, y, gap = 50) => Array.from({ length: n }, (_, i) => ({ x: x + i * gap, y }));

// Each pattern: minLevel it can show up at, and a builder that returns { w, obs, coins }.
export const PATTERNS = {
  spike1: { min: 1, build: () => ({ w: 40, obs: spikes(0, 1), coins: coinArc(-20, 80, 150) }) },
  spike2: { min: 1, build: () => ({ w: 80, obs: spikes(0, 2), coins: coinArc(0, 80, 160) }) },
  block: { min: 1, build: () => ({ w: 110, obs: [block(0, 110, 48)], coins: coinLine(30, 2, GROUND_Y - 48 - 40) }) },
  spike3: { min: 2, build: () => ({ w: 120, obs: spikes(0, 3), coins: coinArc(10, 100, 165) }) },
  blockSpikes: { min: 2, build: () => ({ w: 230, obs: [block(0, 150, 48), ...spikes(150, 2)], coins: coinArc(140, 100, 190) }) },
  saw: { min: 2, build: () => ({ w: 56, obs: [{ type: 'saw', x: 28, y: GROUND_Y - 140, r: 28 }], coins: coinLine(-40, 4, GROUND_Y - 30, 45) }) },
  stairs: { min: 3, build: () => ({ w: 240, obs: [block(0, 120, 48), block(120, 120, 96)], coins: coinLine(150, 2, GROUND_Y - 96 - 40) }) },
  field: { min: 3, build: () => ({ w: 280, obs: spikes(0, 7), coins: coinLine(20, 6, GROUND_Y - 230) }) },
  wall: { min: 4, build: () => ({ w: 44, obs: [block(0, 44, 150)], coins: coinLine(-60, 4, GROUND_Y - 220) }) },
  tunnel: {
    min: 4,
    build: () => ({
      w: 520,
      obs: [{ type: 'ceil', x: 0, w: 520, h: 175 }, ...spikes(130, 1), ...spikes(360, 2)],
      coins: coinLine(40, 2, GROUND_Y - 30).concat(coinLine(240, 2, GROUND_Y - 30)),
    }),
  },
  skyCoins: { min: 2, build: () => ({ w: 400, obs: [], coins: coinLine(0, 9, GROUND_Y - 300) }) },
  bigField: { min: 6, build: () => ({ w: 440, obs: spikes(0, 11), coins: coinLine(20, 9, GROUND_Y - 260) }) },
};

export function levelSpeed(level) {
  return Math.min(620, 330 + (level - 1) * 22);
}

export function buildLevel(level) {
  const lvl = Math.max(1, Math.floor(level));
  const rand = mulberry32(lvl * 7919 + 13);
  const speed = levelSpeed(lvl);
  const names = Object.keys(PATTERNS).filter((n) => PATTERNS[n].min <= lvl);
  const count = Math.min(40, 10 + lvl * 2);
  const obstacles = [];
  const coins = [];
  const order = [];
  let x = 900; // a little runway before the first obstacle
  let last = '';
  for (let i = 0; i < count; i++) {
    let name;
    do {
      name = names[Math.floor(rand() * names.length)];
    } while (name === last && names.length > 1);
    last = name;
    order.push(name);
    const p = PATTERNS[name].build();
    for (const ob of p.obs) obstacles.push({ ...ob, x: ob.x + x });
    for (const c of p.coins) coins.push({ x: c.x + x, y: c.y });
    const breathe = Math.max(0.42, 0.62 - lvl * 0.012);
    x += p.w + Math.max(MIN_GAP, speed * (breathe + rand() * 0.4));
  }
  return { level: lvl, speed, length: x + 300, obstacles, coins, order };
}

export function levelBonus(level) {
  return 20 + level * 10;
}
