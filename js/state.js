// ============================================================
//  STATE — everything that gets saved. If it's not in here,
//  it's forgotten when you close the tab.
// ============================================================

const SAVE_KEY = 'neon-city-save-v1';

function newState() {
  const state = {
    credits: STARTING_CREDITS,
    lifetimeCredits: 0,
    unlocked: { city: true },
    activeDistrict: 'city',
    buyAmount: 1,          // 1 | 10 | 100 | 'max'
    tutorialDone: false,
    lastSaved: Date.now(),
    businesses: {},
  };
  for (const def of BUSINESSES) {
    state.businesses[def.id] = {
      owned: 0,
      progress: 0,         // 0..1 through the current cycle
      running: false,      // a manual cycle is in progress
      manager: false,      // runs automatically forever
    };
  }
  return state;
}

/** Load from localStorage, merged over a fresh state so new businesses added to data.js just appear. */
function loadState() {
  const fresh = newState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw);
    const { businesses, unlocked, ...rest } = saved;
    Object.assign(fresh, rest);
    Object.assign(fresh.unlocked, unlocked);
    for (const id in businesses) {
      if (fresh.businesses[id]) Object.assign(fresh.businesses[id], businesses[id]);
    }
  } catch (err) {
    console.warn('Save was unreadable, starting fresh.', err);
  }
  return fresh;
}

function saveState(state) {
  state.lastSaved = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function wipeSave() {
  localStorage.removeItem(SAVE_KEY);
}
