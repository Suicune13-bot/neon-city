// ============================================================
//  STATE — everything that gets saved. If it's not in here,
//  it's forgotten when you close the tab.
// ============================================================

const SAVE_KEY = 'neon-city-save-v2';
const OLD_SAVE_KEYS = ['neon-city-save-v1']; // wiped on load (v1 economy no longer exists)

/** One plot of land. It holds at most one building. */
function newLot(districtId, index) {
  return {
    id: `${districtId}-${index}`,
    building: null,        // BUILDINGS key once built
    level: 0,
    progress: 0,           // 0..1 through the current sale/production cycle
    running: false,        // a tapped cycle is in progress
    construction: null,    // { building, total, done, job } while being built
  };
}

function newState() {
  const state = {
    version: 2,
    credits: STARTING_CREDITS,
    lifetimeCredits: 0,
    activeDistrict: 'city',
    tutorialDone: false,
    lastSaved: Date.now(),
    nextJob: 1,            // increasing ticket number, so the build queue is first-come first-served
    lots: {},              // districtId -> [lot, lot, ...]
  };
  for (const d of DISTRICTS) {
    state.lots[d.id] = d.comingSoon ? [] : Array.from({ length: d.lots.start }, (_, i) => newLot(d.id, i));
    (STARTING_BUILDINGS[d.id] || []).forEach((type, i) => {
      Object.assign(state.lots[d.id][i], { building: type, level: 1 });
    });
  }
  return state;
}

/** Load from localStorage, merged over a fresh state so new fields just appear. */
function loadState() {
  OLD_SAVE_KEYS.forEach((k) => localStorage.removeItem(k));
  const fresh = newState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw);
    const { lots, ...rest } = saved;
    Object.assign(fresh, rest);
    for (const id in lots) if (fresh.lots[id] && lots[id].length) fresh.lots[id] = lots[id];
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
