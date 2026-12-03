// "Let's make twizzlers" - recipes and scoring. No drawing in here so it can be tested.

export const INGREDIENTS = {
  water: { emoji: '💧', name: 'Water' },
  syrup: { emoji: '🍯', name: 'Corn Syrup' },
  sugar: { emoji: '🍬', name: 'Sugar' },
  flour: { emoji: '🌾', name: 'Flour' },
  salt: { emoji: '🧂', name: 'Pinch of Salt' },
  strawberry: { emoji: '🍓', name: 'Strawberry' },
  cherry: { emoji: '🍒', name: 'Cherry' },
  blueraz: { emoji: '🫐', name: 'Blue Raspberry' },
  watermelon: { emoji: '🍉', name: 'Watermelon' },
  grape: { emoji: '🍇', name: 'Grape' },
  licorice: { emoji: '🖤', name: 'Licorice Root' },
  rainbow: { emoji: '🌈', name: 'Rainbow Dust' },
  rizz: { emoji: '✨', name: 'Pure Rizz' },
};

export const FLAVORS = [
  { id: 'strawberry', name: 'Strawberry Twizzler', color: '#e8172f', dark: '#a90b20', key: 'strawberry' },
  { id: 'cherry', name: 'Cherry Twizzler', color: '#c2103f', dark: '#7d0826', key: 'cherry' },
  { id: 'blueraz', name: 'Blue Raspberry Twizzler', color: '#2f8dff', dark: '#0c56c4', key: 'blueraz' },
  { id: 'watermelon', name: 'Watermelon Twizzler', color: '#35c96a', dark: '#1b8f43', key: 'watermelon' },
  { id: 'grape', name: 'Grape Twizzler', color: '#9b4dff', dark: '#5a1fb5', key: 'grape' },
  { id: 'licorice', name: 'Black Licorice Twizzler', color: '#3a2d40', dark: '#120b16', key: 'licorice' },
  { id: 'rainbow', name: 'Rainbow Rizz Twizzler', color: '#ff5c8a', dark: '#ffc93c', key: 'rainbow' },
];

const BASE = ['water', 'syrup', 'sugar', 'flour', 'salt'];

function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Order number n (0, 1, 2…) → { flavor, steps: [ingredientId…], shelf: [ingredientId…] }
 * Orders get longer the more you make.
 */
export function makeOrder(n, rand = Math.random) {
  const flavor = FLAVORS[Math.floor(rand() * FLAVORS.length)];
  const baseCount = Math.min(BASE.length, 2 + Math.floor(n / 2));
  const steps = shuffle(BASE, rand).slice(0, baseCount);
  steps.push(flavor.key);
  if (n >= 3 && rand() < 0.5) steps.push('rizz');
  const decoys = shuffle(Object.keys(INGREDIENTS).filter((k) => !steps.includes(k)), rand);
  const shelf = shuffle([...steps, ...decoys].slice(0, 8), rand);
  return { flavor, steps, shelf };
}

/** How close the twist marker (0..1) is to the center of the sweet spot. 1 = perfect, 0 = way off. */
export function twistAccuracy(pos, center, halfWidth) {
  const d = Math.abs(pos - center);
  if (d <= halfWidth) return 1;
  return Math.max(0, 1 - (d - halfWidth) / 0.3);
}

export function twistGrade(acc) {
  if (acc >= 1) return 'PERFECT TWIST!';
  if (acc >= 0.6) return 'Nice twist!';
  if (acc >= 0.25) return 'Kinda lumpy…';
  return 'Uh oh. Wonky.';
}

/** Points for one finished twizzler. Better (accuracy, no mistakes) and faster = more. */
export function twizzlerPoints({ accuracy, seconds, mistakes }) {
  const quality = 100 * Math.max(0, Math.min(1, accuracy));
  const speed = Math.max(0, 100 - Math.max(0, seconds) * 8);
  return Math.max(10, Math.round(quality + speed - mistakes * 15));
}

export function makerCoins(points) {
  return Math.round(points / 8);
}
