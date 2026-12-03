// Everything you can buy in the Rizzler Shop.
// kind: 'drip' = avatar accessory (you wear it), 'perk' = game power-up (always on once owned)

export const CATALOG = [
  // ---- Flavors (twizzler color) ----
  { id: 'flavor-strawberry', kind: 'drip', slot: 'color', name: 'Strawberry', price: 0, colors: ['#e8172f', '#a90b20'], desc: 'The classic.' },
  { id: 'flavor-licorice', kind: 'drip', slot: 'color', name: 'Black Licorice', price: 150, colors: ['#3a2d40', '#120b16'], desc: 'Mysterious. Grandpa approved.' },
  { id: 'flavor-blueraz', kind: 'drip', slot: 'color', name: 'Blue Raspberry', price: 150, colors: ['#2f8dff', '#0c56c4'], desc: 'Turns your tongue blue.' },
  { id: 'flavor-watermelon', kind: 'drip', slot: 'color', name: 'Watermelon', price: 200, colors: ['#35c96a', '#ff5c8a'], desc: 'Summer mode.' },
  { id: 'flavor-grape', kind: 'drip', slot: 'color', name: 'Grape', price: 200, colors: ['#9b4dff', '#5a1fb5'], desc: 'Purple drip.' },
  { id: 'flavor-rainbow', kind: 'drip', slot: 'color', name: 'Rainbow', price: 800, colors: ['#ff5c8a', '#ffc93c'], desc: 'Every flavor at once.' },
  { id: 'flavor-gold', kind: 'drip', slot: 'color', name: 'Solid Gold', price: 1500, colors: ['#ffd84a', '#d99400'], desc: 'For gigachads only.' },

  // ---- Hats ----
  { id: 'hat-cap', kind: 'drip', slot: 'hat', name: 'Backwards Cap', price: 100, desc: 'Instant +10 cool.' },
  { id: 'hat-propeller', kind: 'drip', slot: 'hat', name: 'Propeller Beanie', price: 180, desc: 'It actually spins.' },
  { id: 'hat-cowboy', kind: 'drip', slot: 'hat', name: 'Cowboy Hat', price: 250, desc: 'Yeehaw, partner.' },
  { id: 'hat-tophat', kind: 'drip', slot: 'hat', name: 'Top Hat', price: 300, desc: 'Very fancy. Much sir.' },
  { id: 'hat-wizard', kind: 'drip', slot: 'hat', name: 'Wizard Hat', price: 450, desc: 'You shall not snack.' },
  { id: 'hat-crown', kind: 'drip', slot: 'hat', name: 'Royal Crown', price: 1000, desc: 'Ruler of the candy aisle.' },

  // ---- Eyewear ----
  { id: 'eyes-shades', kind: 'drip', slot: 'eyes', name: 'Cool Shades', price: 120, desc: 'Deal with it.' },
  { id: 'eyes-3d', kind: 'drip', slot: 'eyes', name: '3D Glasses', price: 160, desc: 'Everything pops.' },
  { id: 'eyes-monocle', kind: 'drip', slot: 'eyes', name: 'Monocle', price: 280, desc: 'Indubitably.' },
  { id: 'eyes-star', kind: 'drip', slot: 'eyes', name: 'Star Shades', price: 400, desc: 'Superstar status.' },

  // ---- Neck ----
  { id: 'neck-bowtie', kind: 'drip', slot: 'neck', name: 'Bow Tie', price: 90, desc: 'Bow ties are cool.' },
  { id: 'neck-scarf', kind: 'drip', slot: 'neck', name: 'Cozy Scarf', price: 140, desc: 'Warm and stylish.' },
  { id: 'neck-chain', kind: 'drip', slot: 'neck', name: 'Gold Chain', price: 500, desc: 'The R stands for Rizz.' },

  // ---- Trails (show up in Twizzler Run) ----
  { id: 'trail-sparkle', kind: 'drip', slot: 'trail', name: 'Sparkle Trail', price: 200, desc: 'Leave glitter everywhere.' },
  { id: 'trail-fire', kind: 'drip', slot: 'trail', name: 'Fire Trail', price: 350, desc: 'Too hot to handle.' },
  { id: 'trail-rainbow', kind: 'drip', slot: 'trail', name: 'Rainbow Trail', price: 600, desc: 'Taste the speed.' },

  // ---- Game power-ups ----
  { id: 'perk-run-shield', kind: 'perk', game: 'Twizzler Run', emoji: '🫧', name: 'Bubble Shield', price: 300, desc: 'Survive one crash every run.' },
  { id: 'perk-run-magnet', kind: 'perk', game: 'Twizzler Run', emoji: '🧲', name: 'Coin Magnet', price: 250, desc: 'Coins fly to you from far away.' },
  { id: 'perk-run-jet', kind: 'perk', game: 'Twizzler Run', emoji: '🚀', name: 'Jet Sprinkles', price: 200, desc: 'Levitate 50% longer.' },
  { id: 'perk-quiz-cologne', kind: 'perk', game: 'Rizz Quiz', emoji: '🧴', name: 'Rizz Cologne', price: 150, desc: '+2 rizz on every quiz.' },
  { id: 'perk-click-double', kind: 'perk', game: 'Twizzler Clicker', emoji: '✌️', name: 'Double Twist', price: 500, desc: 'Every click counts as 2.' },
  { id: 'perk-click-time', kind: 'perk', game: 'Twizzler Clicker', emoji: '⏰', name: 'Overtime', price: 300, desc: '+10 seconds on the clock.' },
  { id: 'perk-make-turbo', kind: 'perk', game: "Let's Make Twizzlers", emoji: '🌀', name: 'Turbo Twister', price: 250, desc: 'A much bigger perfect-twist zone.' },
  { id: 'perk-make-time', kind: 'perk', game: "Let's Make Twizzlers", emoji: '🏭', name: 'Extra Shift', price: 200, desc: '+15 seconds in the factory.' },
  { id: 'perk-life-sneakers', kind: 'perk', game: 'Life of a Twizzler', emoji: '👟', name: 'Speedy Sneakers', price: 300, desc: 'Sprint way faster.' },
  { id: 'perk-life-disguise', kind: 'perk', game: 'Life of a Twizzler', emoji: '🥸', name: 'Disguise Kit', price: 400, desc: 'Cops forget about you twice as fast.' },
  { id: 'perk-life-lunchbox', kind: 'perk', game: 'Life of a Twizzler', emoji: '🥧', name: 'Lunchbox', price: 150, desc: 'Start with 3 pies and a donut.' },
];

const BY_ID = new Map(CATALOG.map((it) => [it.id, it]));

export function itemById(id) {
  return BY_ID.get(id) || null;
}

export const SLOTS = ['color', 'hat', 'eyes', 'neck', 'trail'];
export const SLOT_NAMES = { color: 'Flavors', hat: 'Hats', eyes: 'Eyewear', neck: 'Neck', trail: 'Trails' };
