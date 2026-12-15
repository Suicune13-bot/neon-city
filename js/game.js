// ============================================================
//  GAME RULES — pure logic, no DOM. Reads/writes `state`.
//  (Think of this as the simulation; ui.js is the renderer.)
// ============================================================

const DISTRICT_BY_ID = Object.fromEntries(DISTRICTS.map((d) => [d.id, d]));

// ---------- Lookups ----------

function allLots(state) {
  return Object.values(state.lots).flat();
}

function findLot(state, lotId) {
  return allLots(state).find((l) => l.id === lotId);
}

/** How many of a type you own, counting ones still under construction. */
function countOf(state, type) {
  return allLots(state).filter((l) => l.building === type || l.construction?.building === type).length;
}

function builtCount(state, districtId) {
  return state.lots[districtId].filter((l) => l.building).length;
}

// ---------- Prices ----------

function buildCost(state, type) {
  const b = BUILDINGS[type];
  return Math.ceil(b.cost * Math.pow(b.costGrowth, Math.max(0, countOf(state, type) - 1)));
}

function lotCost(state, districtId) {
  const cfg = DISTRICT_BY_ID[districtId].lots;
  const extra = state.lots[districtId].length - cfg.start;
  return Math.ceil(cfg.baseCost * Math.pow(cfg.costGrowth, extra));
}

function canBuyLot(state, districtId) {
  const d = DISTRICT_BY_ID[districtId];
  return !d.comingSoon && state.lots[districtId].length < d.lots.max;
}

// ---------- Building numbers ----------

function cycleTime(lot) {
  return BUILDINGS[lot.building].cycleSeconds;
}

function revenuePerCycle(lot) {
  return BUILDINGS[lot.building].revenue;
}

/** Credits per second from buildings that run themselves. (None yet: workers arrive in step 3.) */
function isAutomated(lot) {
  return false;
}

function incomePerSecond(state) {
  let total = 0;
  for (const lot of allLots(state)) {
    if (lot.building && isAutomated(lot)) total += revenuePerCycle(lot) / cycleTime(lot);
  }
  return total;
}

// ---------- Construction queue ----------

function crewCount(state) {
  return CONSTRUCTION.crews;
}

/** All construction jobs, oldest first. */
function constructionJobs(state) {
  return allLots(state)
    .filter((l) => l.construction)
    .sort((a, b) => a.construction.job - b.construction.job);
}

/** Only the first N jobs (N = crews) are actually being worked on; the rest wait in line. */
function isBeingBuilt(state, lot) {
  return constructionJobs(state).slice(0, crewCount(state)).includes(lot);
}

function queuePosition(state, lot) {
  return constructionJobs(state).indexOf(lot) - crewCount(state) + 1; // 1 = next in line
}

function finishConstruction(state, lot) {
  const type = lot.construction.building;
  lot.building = type;
  lot.level = 1;
  lot.progress = 0;
  lot.running = false;
  lot.construction = null;
  events.emit('built', { lot, def: BUILDINGS[type] });
}

// ---------- Actions (things the player does) ----------
// Each returns something truthy if it worked, so the UI can react.

function earn(state, amount) {
  state.credits += amount;
  state.lifetimeCredits += amount;
}

function buyLot(state, districtId) {
  if (!canBuyLot(state, districtId)) return false;
  const cost = lotCost(state, districtId);
  if (state.credits < cost) return false;
  state.credits -= cost;
  const lots = state.lots[districtId];
  lots.push(newLot(districtId, lots.length));
  events.emit('lot', { districtId });
  return true;
}

function startConstruction(state, lotId, type) {
  const lot = findLot(state, lotId);
  const def = BUILDINGS[type];
  if (!lot || lot.building || lot.construction || !def.available) return false;
  const cost = buildCost(state, type);
  if (state.credits < cost) return false;
  state.credits -= cost;
  lot.construction = { building: type, total: def.buildSeconds, done: 0, job: state.nextJob++ };
  return true;
}

/** Tapping a construction site knocks time off. Returns the seconds saved. */
function tapConstruction(state, lotId) {
  const lot = findLot(state, lotId);
  if (!lot?.construction || !isBeingBuilt(state, lot)) return 0;
  const c = lot.construction;
  const saved = Math.min(c.total - c.done, Math.max(CONSTRUCTION.tapSeconds, c.total * CONSTRUCTION.tapPercent));
  c.done += saved;
  if (c.done >= c.total) finishConstruction(state, lot);
  return saved;
}

/** Tap a finished building to run one sale cycle. */
function runLot(state, lotId) {
  const lot = findLot(state, lotId);
  if (!lot?.building || lot.running || isAutomated(lot)) return false;
  lot.running = true;
  return true;
}

// ---------- The tick: advance the simulation ----------

/** Advance by any amount of time, in fixed steps of at most 1 second. */
function tick(state, dt) {
  while (dt > 0) {
    const step = Math.min(dt, 1);
    simulateStep(state, step);
    dt -= step;
  }
}

function simulateStep(state, dt) {
  // 1. Construction: only the jobs that have a crew make progress
  for (const lot of constructionJobs(state).slice(0, crewCount(state))) {
    lot.construction.done += dt;
    if (lot.construction.done >= lot.construction.total) finishConstruction(state, lot);
  }

  // 2. Production
  for (const lot of allLots(state)) {
    if (!lot.building || !(lot.running || isAutomated(lot))) continue;
    lot.progress += dt / cycleTime(lot);
    if (lot.progress < 1) continue;
    if (isAutomated(lot)) {
      const cycles = Math.floor(lot.progress);
      earn(state, cycles * revenuePerCycle(lot));
      lot.progress -= cycles;
    } else {
      earn(state, revenuePerCycle(lot));
      lot.progress = 0;
      lot.running = false;
    }
  }
}

/** Catch up on time spent away. Construction keeps going; returns a report if anything happened. */
function applyOfflineProgress(state) {
  const away = Math.min((Date.now() - state.lastSaved) / 1000, MAX_OFFLINE_SECONDS);
  if (away < 10) return null;
  const built = [];
  const listener = ({ def }) => built.push(def.name);
  events.on('built', listener);
  const before = state.credits;
  tick(state, away);
  events.off('built', listener);
  const earned = state.credits - before;
  if (!built.length && earned <= 0) return null;
  return { seconds: away, earned, built };
}

// ---------- Tiny event bus so game logic can tell the UI "something happened" ----------

const events = {
  handlers: {},
  on(name, fn) { (this.handlers[name] ||= []).push(fn); },
  off(name, fn) { this.handlers[name] = (this.handlers[name] || []).filter((f) => f !== fn); },
  emit(name, data) { (this.handlers[name] || []).forEach((fn) => fn(data)); },
};
