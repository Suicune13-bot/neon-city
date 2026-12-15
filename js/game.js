// ============================================================
//  GAME RULES — pure logic, no DOM. Reads/writes `state`.
//  (Think of this as the simulation; ui.js is the renderer.)
// ============================================================

const BUSINESS_BY_ID = Object.fromEntries(BUSINESSES.map((b) => [b.id, b]));

// ---------- Derived numbers ----------

function speedMultiplier(owned) {
  let m = 1;
  for (const t of MILESTONES) if (owned >= t) m *= 2;
  return m;
}

function nextMilestone(owned) {
  return MILESTONES.find((t) => t > owned) ?? null;
}

/** 0 = not owned, 1 = first one bought, then +1 at each LEVELS breakpoint. */
function levelOf(owned) {
  let l = 0;
  for (const t of LEVELS) if (owned >= t) l++;
  return l;
}

function nextLevelAt(owned) {
  return LEVELS.find((t) => t > owned) ?? null;
}

function cycleTime(def, biz) {
  return def.cycleSeconds / speedMultiplier(biz.owned);
}

function revenuePerCycle(def, biz) {
  return def.baseRevenue * biz.owned;
}

/** Total cost of buying `n` more, given you already own `owned`. (Geometric series.) */
function costFor(def, owned, n) {
  const g = def.costGrowth;
  return def.baseCost * Math.pow(g, owned) * (Math.pow(g, n) - 1) / (g - 1);
}

/** How many can you afford right now? */
function maxAffordable(def, owned, credits) {
  const g = def.costGrowth;
  const first = def.baseCost * Math.pow(g, owned);
  if (credits < first) return 0;
  return Math.floor(Math.log((credits * (g - 1)) / first + 1) / Math.log(g));
}

/** How many the Buy button will purchase under the current x1/x10/x100/MAX setting. */
function buyQuantity(state, def) {
  const biz = state.businesses[def.id];
  if (state.buyAmount === 'max') return Math.max(1, maxAffordable(def, biz.owned, state.credits));
  return state.buyAmount;
}

/** Credits per second from automated (managed) businesses only. */
function incomePerSecond(state) {
  let total = 0;
  for (const def of BUSINESSES) {
    const biz = state.businesses[def.id];
    if (biz.manager && biz.owned > 0) total += revenuePerCycle(def, biz) / cycleTime(def, biz);
  }
  return total;
}

// ---------- Actions (things the player does) ----------
// Each returns true if it worked, so the UI can react.

function earn(state, amount) {
  state.credits += amount;
  state.lifetimeCredits += amount;
}

function buyBusiness(state, id) {
  const def = BUSINESS_BY_ID[id];
  const biz = state.businesses[id];
  const n = buyQuantity(state, def);
  const cost = costFor(def, biz.owned, n);
  if (state.credits < cost) return false;
  const before = biz.owned;
  state.credits -= cost;
  biz.owned += n;
  const level = levelOf(biz.owned);
  if (level > levelOf(before)) {
    const speedUp = MILESTONES.some((t) => before < t && biz.owned >= t);
    events.emit('levelup', { def, level, speedUp });
  }
  return true;
}

function hireManager(state, id) {
  const def = BUSINESS_BY_ID[id];
  const biz = state.businesses[id];
  if (biz.manager || biz.owned === 0 || state.credits < def.managerCost) return false;
  state.credits -= def.managerCost;
  biz.manager = true;
  events.emit('manager', { def });
  return true;
}

function runBusiness(state, id) {
  const biz = state.businesses[id];
  if (biz.owned === 0 || biz.running || biz.manager) return false;
  biz.running = true;
  return true;
}

function unlockDistrict(state, districtId) {
  const d = DISTRICTS.find((x) => x.id === districtId);
  if (state.unlocked[districtId] || state.credits < d.unlockCost) return false;
  state.credits -= d.unlockCost;
  state.unlocked[districtId] = true;
  events.emit('district', { district: d });
  return true;
}

// ---------- The tick: advance the simulation by dt seconds ----------

function tick(state, dt) {
  for (const def of BUSINESSES) {
    const biz = state.businesses[def.id];
    if (biz.owned === 0 || !(biz.running || biz.manager)) continue;

    biz.progress += dt / cycleTime(def, biz);
    if (biz.progress < 1) continue;

    if (biz.manager) {
      // Pay out every completed cycle (could be many if dt was large, e.g. tab was hidden)
      const cycles = Math.floor(biz.progress);
      earn(state, cycles * revenuePerCycle(def, biz));
      biz.progress -= cycles;
    } else {
      // Manual: one cycle, then stop and wait for the next tap
      earn(state, revenuePerCycle(def, biz));
      biz.progress = 0;
      biz.running = false;
    }
  }
}

/** Pay the player for time spent away (managed businesses only). */
function applyOfflineEarnings(state) {
  const away = Math.min((Date.now() - state.lastSaved) / 1000, MAX_OFFLINE_SECONDS);
  if (away < 10) return null;
  const earned = incomePerSecond(state) * away;
  if (earned <= 0) return null;
  earn(state, earned);
  return { seconds: away, earned };
}

// ---------- Tiny event bus so game logic can tell the UI "something happened" ----------

const events = {
  handlers: {},
  on(name, fn) { (this.handlers[name] ||= []).push(fn); },
  emit(name, data) { (this.handlers[name] || []).forEach((fn) => fn(data)); },
};
