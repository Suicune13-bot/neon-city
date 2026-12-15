// ============================================================
//  GAME DATA — this is the file to edit to change the game.
//  No logic lives here, just numbers and names.
// ============================================================

const DISTRICTS = [
  {
    id: 'city',
    name: 'Neon City',
    tagline: 'Street level. Always awake. You start with a cart and a patch of dirt.',
    accent: 'cyan',
    lots: {
      start: 2,          // lots you own at the start
      max: 12,           // most lots this district can hold
      baseCost: 40,      // price of your first extra lot
      costGrowth: 2.2,   // each lot after that costs this much more (x2.2)
    },
  },
  {
    id: 'outback',
    name: 'The Outback',
    tagline: 'Wind, dust and open land. Your power will come from out here.',
    accent: 'amber',
    comingSoon: true,
  },
  {
    id: 'space',
    name: 'Orbital Ring',
    tagline: 'Zero gravity, zero rules. The money up here is astronomical.',
    accent: 'violet',
    comingSoon: true,
  },
];

// Field guide:
//   available     – false = shown in the build menu as "coming soon"
//   cost          – price of the first one you build
//   costGrowth    – every copy you own makes the next one cost this much more
//   buildSeconds  – real time to construct (tap the site to speed it up)
//   cycleSeconds  – how long one sale/production cycle takes
//   revenue       – credits per cycle
//   look          – how it's drawn in the District View:
//                     kind:   'cart' | 'stall' | 'tower' | 'dome'
//                     color:  its neon colour
//                     height: 0..1, how tall a tower gets
//   art           – OPTIONAL: your own drawings, one per level, replacing the drawn
//                   building, e.g. art: ['assets/city/food-cart-1.png']
const BUILDINGS = {
  'food-cart': {
    name: 'Food Cart', icon: '🍜', available: true,
    blurb: 'A wok, a gas ring and a dream.',
    cost: 10, costGrowth: 1.5, buildSeconds: 10,
    cycleSeconds: 2, revenue: 3,
    look: { kind: 'cart', color: '#ffc76b' },
  },

  // ---- Coming in later steps (shown greyed out in the build menu) ----
  'generator': {
    name: 'Street Generator', icon: '⚡', available: false,
    blurb: 'Noisy, smoky, keeps the lights on.',
    look: { kind: 'tower', color: '#ffc76b', height: 0.3 },
  },
  'apartments': {
    name: 'Capsule Apartments', icon: '🏢', available: false,
    blurb: 'Houses workers so your buildings run themselves.',
    look: { kind: 'tower', color: '#52e0f0', height: 1.0 },
  },
  'hydro-farm': {
    name: 'Hydro-Farm', icon: '🌱', available: false,
    blurb: 'Grows ingredients under purple light.',
    look: { kind: 'dome', color: '#7ff0b4' },
  },
  'distillery': {
    name: 'Distillery', icon: '🥃', available: false,
    blurb: 'Turns ingredients into something stronger.',
    look: { kind: 'tower', color: '#ffc76b', height: 0.45 },
  },
  'bar': {
    name: 'Chrome Bar', icon: '🍸', available: false,
    blurb: 'Synthwave on the speakers, synthahol in the glass.',
    look: { kind: 'tower', color: '#ff6fcf', height: 0.55 },
  },
  'arms': {
    name: 'Back-Alley Arms', icon: '🔫', available: false,
    blurb: 'Smartguns, mono-blades, no questions asked.',
    look: { kind: 'tower', color: '#ff7a8a', height: 0.45, shutters: true },
  },
  'casino': {
    name: 'Holo-Casino', icon: '🎰', available: false,
    blurb: 'The house always wins. You are the house.',
    look: { kind: 'tower', color: '#ffc76b', height: 0.8, marquee: true },
  },
};

// What you own on day one. Lot 1 already has a food cart on it.
const STARTING_BUILDINGS = { city: ['food-cart'] };
const STARTING_CREDITS = 0;

const CONSTRUCTION = {
  crews: 1,            // how many things can be built at the same time
  tapSeconds: 1,       // each tap on a construction site removes at least this many seconds…
  tapPercent: 0.02,    // …or this share of the total build time, whichever is bigger
};

// Temporary: construction keeps running while you're away, up to this long.
// (The tapering offline-earnings system arrives in build step 8.)
const MAX_OFFLINE_SECONDS = 24 * 60 * 60;

// Dev-only speed toggle, shown when the page is opened with ?dev
const DEV_SPEEDS = [1, 10, 100];
