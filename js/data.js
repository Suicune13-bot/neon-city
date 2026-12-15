// ============================================================
//  GAME DATA — this is the file to edit to change the game.
//  No logic lives here, just numbers and names. Add a new
//  business by copying a block and changing the values.
// ============================================================

const DISTRICTS = [
  {
    id: 'city',
    name: 'Neon City',
    tagline: 'Street level. Always awake. Every stall and bar feeds the grid.',
    unlockCost: 0,
    accent: 'cyan',
  },
  {
    id: 'outback',
    name: 'The Outback',
    tagline: 'Dust, scrap and salvage beyond the city walls.',
    unlockCost: 250_000,
    accent: 'amber',
  },
  {
    id: 'space',
    name: 'Orbital Ring',
    tagline: 'Zero gravity, zero rules. The money up here is astronomical.',
    unlockCost: 50_000_000,
    accent: 'violet',
  },
];

// Field guide:
//   baseCost      – price of the very first one
//   costGrowth    – each purchase multiplies the price by this (1.07 = +7%)
//   cycleSeconds  – how long one production cycle takes
//   baseRevenue   – credits paid per cycle, PER unit owned
//   managerCost   – price to automate it
//   icon          – placeholder glyph; replace with your own art later (see README)
//   look          – how it's drawn in the District View on the right:
//                     kind:   'tower' | 'stall' | 'dome'
//                     color:  its neon colour
//                     height: 0..1, how tall it gets at max level
//   art           – OPTIONAL. Your own drawings, one per level, replacing the
//                   procedural building. e.g.
//                   art: ['assets/city/bar-1.png', 'assets/city/bar-2.png', ...]
//                   (Missing later levels just reuse the last image.)
const BUSINESSES = [
  // ---------------- CITY ----------------
  {
    id: 'food-stand', district: 'city', name: 'Synth-Noodle Stand', icon: '🍜',
    blurb: 'Steam, neon and questionable protein.',
    baseCost: 4, costGrowth: 1.07, cycleSeconds: 0.8, baseRevenue: 1, managerCost: 100,
    look: { kind: 'stall', color: '#ffc76b' },
  },
  {
    id: 'bar', district: 'city', name: 'Chrome Bar', icon: '🍸',
    blurb: 'Synthwave on the speakers, synthahol in the glass.',
    baseCost: 60, costGrowth: 1.15, cycleSeconds: 3, baseRevenue: 40, managerCost: 1_500,
    look: { kind: 'tower', color: '#ff6fcf', height: 0.55 },
  },
  {
    id: 'apartments', district: 'city', name: 'Apartment Complex', icon: '🏢',
    blurb: 'Capsule living. Rent is due every cycle.',
    baseCost: 720, costGrowth: 1.14, cycleSeconds: 6, baseRevenue: 540, managerCost: 15_000,
    look: { kind: 'tower', color: '#52e0f0', height: 1.0 },
  },
  {
    id: 'casino', district: 'city', name: 'Holo-Casino', icon: '🎰',
    blurb: 'The house always wins. You are the house.',
    baseCost: 8_640, costGrowth: 1.13, cycleSeconds: 12, baseRevenue: 4_320, managerCost: 120_000,
    look: { kind: 'tower', color: '#ffc76b', height: 0.75, marquee: true },
  },
  {
    id: 'arms-dealer', district: 'city', name: 'Back-Alley Arms', icon: '🔫',
    blurb: 'Smartguns, mono-blades, no questions asked.',
    baseCost: 103_680, costGrowth: 1.12, cycleSeconds: 24, baseRevenue: 51_840, managerCost: 1_400_000,
    look: { kind: 'tower', color: '#ff7a8a', height: 0.45, shutters: true },
  },

  // ---------------- OUTBACK ----------------
  {
    id: 'scrapyard', district: 'outback', name: 'Scrap Yard', icon: '⚙️',
    blurb: 'One wasteland’s junk is another city’s parts.',
    baseCost: 100_000, costGrowth: 1.12, cycleSeconds: 10, baseRevenue: 30_000, managerCost: 1_000_000,
    look: { kind: 'tower', color: '#ffc76b', height: 0.45 },
  },
  {
    id: 'water', district: 'outback', name: 'Water Refinery', icon: '💧',
    blurb: 'Out here, water is worth more than credits.',
    baseCost: 1_200_000, costGrowth: 1.11, cycleSeconds: 20, baseRevenue: 300_000, managerCost: 10_000_000,
    look: { kind: 'dome', color: '#52e0f0' },
  },
  {
    id: 'racing', district: 'outback', name: 'Dust Racing Circuit', icon: '🏁',
    blurb: 'Hover-bikes, sandstorms and heavy betting.',
    baseCost: 15_000_000, costGrowth: 1.10, cycleSeconds: 40, baseRevenue: 4_000_000, managerCost: 100_000_000,
    look: { kind: 'tower', color: '#ff6fcf', height: 0.7, marquee: true },
  },

  // ---------------- SPACE ----------------
  {
    id: 'dock', district: 'space', name: 'Orbital Dock', icon: '🛰️',
    blurb: 'Docking fees for every ship on the ring.',
    baseCost: 200_000_000, costGrowth: 1.10, cycleSeconds: 30, baseRevenue: 50_000_000, managerCost: 2_000_000_000,
    look: { kind: 'tower', color: '#a99bff', height: 0.6 },
  },
  {
    id: 'zero-g-casino', district: 'space', name: 'Zero-G Casino', icon: '🪐',
    blurb: 'Roulette is harder when the ball floats.',
    baseCost: 3_000_000_000, costGrowth: 1.09, cycleSeconds: 60, baseRevenue: 900_000_000, managerCost: 30_000_000_000,
    look: { kind: 'dome', color: '#ff6fcf' },
  },
  {
    id: 'asteroid-mine', district: 'space', name: 'Asteroid Mine', icon: '☄️',
    blurb: 'Crack a rock, retire a millionaire. Repeat.',
    baseCost: 40_000_000_000, costGrowth: 1.08, cycleSeconds: 120, baseRevenue: 15_000_000_000, managerCost: 400_000_000_000,
    look: { kind: 'tower', color: '#7ff0b4', height: 0.9 },
  },
];

// LEVELS: owning this many of one business raises its level. The building in the
// District View visibly grows at each one (level 1 = first purchase).
const LEVELS = [1, 10, 25, 50, 100, 200, 300, 400, 500];

// Owning this many of a single business doubles its speed (each one stacks).
const MILESTONES = [25, 50, 100, 200, 300, 400, 500];

// How much offline time you get paid for when you come back (seconds).
const MAX_OFFLINE_SECONDS = 8 * 60 * 60; // 8 hours

const STARTING_CREDITS = 5;
