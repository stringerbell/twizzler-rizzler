// Life of a Twizzler - rules that don't need 3D (so they can be tested).

export const SLOT_COUNT = 9;
export const STACK_MAX = 5;
export const MAX_HEAT = 5;

export const ITEMS = {
  tomato: { emoji: '🍅', name: 'tomato', color: 0xe8172f },
  pie: { emoji: '🥧', name: 'cream pie', color: 0xfff1d0 },
  balloon: { emoji: '🎈', name: 'water balloon', color: 0x2f8dff },
  chicken: { emoji: '🐔', name: 'rubber chicken', color: 0xffd84a },
  banana: { emoji: '🍌', name: 'banana', color: 0xffe14a },
  fish: { emoji: '🐟', name: 'smelly fish', color: 0x8fb4c9 },
  donut: { emoji: '🍩', name: 'donut', color: 0xff8fc0 },
};

export function emptyInventory() {
  return Array.from({ length: SLOT_COUNT }, () => null);
}

/** Adds one item. Stacks first, then the first empty slot. Returns the slot index, or -1 if full. */
export function addItem(inv, type) {
  let i = inv.findIndex((s) => s && s.type === type && s.count < STACK_MAX);
  if (i >= 0) {
    inv[i].count++;
    return i;
  }
  i = inv.findIndex((s) => !s);
  if (i < 0) return -1;
  inv[i] = { type, count: 1 };
  return i;
}

/** Takes one item out of a slot. Returns its type, or null if the slot is empty. */
export function takeItem(inv, slot) {
  const s = inv[slot];
  if (!s) return null;
  s.count--;
  if (s.count <= 0) inv[slot] = null;
  return s.type;
}

/** Push a circle (x, z, r) out of a list of boxes {minX, maxX, minZ, maxZ}. Returns the new {x, z}. */
export function pushOut(x, z, r, boxes) {
  for (const b of boxes) {
    const cx = Math.max(b.minX, Math.min(x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - cx;
    const dz = z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      x = cx + (dx / d) * r;
      z = cz + (dz / d) * r;
    } else {
      // center is inside the box: leave through the closest wall
      const l = x - b.minX;
      const rr = b.maxX - x;
      const n = z - b.minZ;
      const f = b.maxZ - z;
      const m = Math.min(l, rr, n, f);
      if (m === l) x = b.minX - r;
      else if (m === rr) x = b.maxX + r;
      else if (m === n) z = b.minZ - r;
      else z = b.maxZ + r;
    }
  }
  return { x, z };
}

export function heatAfterHit(heat, hitCop) {
  return Math.min(MAX_HEAT, heat + (hitCop ? 2 : 1));
}

/** Coins you walk away with. Getting arrested costs you half. */
export function lifePayout(loot, arrested) {
  return arrested ? Math.floor(loot / 2) : loot;
}
