// ============================================================
//  UI — builds the DOM once, then `update()` refreshes the
//  numbers and bars every frame. Never changes game rules.
// ============================================================

const $ = (sel, root = document) => root.querySelector(sel);

const ui = {
  rows: [],   // cached DOM refs for the visible business rows

  init(state) {
    this.state = state;
    this.renderTabs();
    this.renderDistrict();
    this.bindStatic();

    events.on('levelup', ({ def, level, speedUp }) => {
      if (level === 1) this.toast(`${def.icon} ${def.name} is open for business!`, 'cyan');
      else this.toast(`${def.icon} ${def.name} reached Level ${level}${speedUp ? ' — speed x2!' : ''}`, 'magenta');
    });
    events.on('manager', ({ def }) => this.toast(`${def.icon} Manager hired for ${def.name}. It runs itself now.`, 'cyan'));
    events.on('district', ({ district }) => this.toast(`District unlocked: ${district.name}`, 'amber'));
  },

  // ---------- Static controls ----------
  bindStatic() {
    const s = this.state;

    $('#buy-toggle').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const v = btn.dataset.amount;
      s.buyAmount = v === 'max' ? 'max' : Number(v);
    });

    $('#save-btn').addEventListener('click', () => {
      saveState(s);
      this.toast('Game saved.', 'cyan');
    });

    $('#reset-btn').addEventListener('click', () => {
      if (!confirm('Wipe your save and start over?')) return;
      wipeSave();
      window.__skipSave = true;
      location.reload();
    });

    $('#modal-close').addEventListener('click', () => {
      $('#modal').hidden = true;
      if (this.onModalClose) this.onModalClose();
      this.onModalClose = null;
    });

    $('#guide-btn').addEventListener('click', () => tutorial.start());
  },

  // ---------- District tabs ----------
  renderTabs() {
    const nav = $('#district-tabs');
    nav.innerHTML = '';
    for (const d of DISTRICTS) {
      const btn = document.createElement('button');
      btn.className = `tab accent-${d.accent}`;
      btn.dataset.id = d.id;
      btn.innerHTML = `<span class="tab-name">${d.name}</span><span class="tab-sub"></span>`;
      btn.addEventListener('click', () => {
        this.state.activeDistrict = d.id;
        this.renderDistrict();
      });
      nav.appendChild(btn);
    }
  },

  // ---------- Main panel for the active district ----------
  renderDistrict() {
    const s = this.state;
    const d = DISTRICTS.find((x) => x.id === s.activeDistrict);
    document.body.dataset.accent = d.accent;
    $('#district-name').textContent = d.name;
    $('#district-tagline').textContent = d.tagline;

    const list = $('#business-list');
    list.innerHTML = '';
    this.rows = [];
    this.lockCard = null;

    if (!s.unlocked[d.id]) {
      list.innerHTML = `
        <div class="locked">
          <div class="lock-icon">⛓</div>
          <h3>${d.name} is locked</h3>
          <p>${d.tagline}</p>
          <button class="unlock-btn">Unlock for <b>${formatCredits(d.unlockCost)}</b></button>
          <div class="bar slim"><div class="fill"></div></div>
        </div>`;
      const card = list.firstElementChild;
      $('.unlock-btn', card).addEventListener('click', () => {
        if (unlockDistrict(s, d.id)) this.renderDistrict();
      });
      this.lockCard = { district: d, btn: $('.unlock-btn', card), fill: $('.fill', card) };
      return;
    }

    for (const def of BUSINESSES.filter((b) => b.district === d.id)) {
      const el = document.createElement('div');
      el.className = 'biz';
      el.innerHTML = `
        <button class="biz-icon" title="Run once">
          <span class="glyph">${def.icon}</span>
          <span class="owned">0</span>
        </button>
        <div class="biz-main">
          <div class="biz-top">
            <span class="biz-name">${def.name} <span class="biz-level"></span></span>
            <span class="biz-rev"></span>
          </div>
          <div class="bar"><div class="fill"></div><span class="bar-text"></span></div>
          <div class="biz-meta">
            <span class="biz-blurb">${def.blurb}</span>
            <span class="biz-milestone"></span>
          </div>
        </div>
        <div class="biz-actions">
          <button class="buy"><span class="buy-qty"></span><b class="buy-cost"></b></button>
          <button class="hire"></button>
        </div>`;

      const run = () => runBusiness(s, def.id);
      $('.biz-icon', el).addEventListener('click', run);
      $('.bar', el).addEventListener('click', run);
      $('.buy', el).addEventListener('click', () => buyBusiness(s, def.id));
      $('.hire', el).addEventListener('click', () => hireManager(s, def.id));

      list.appendChild(el);
      this.rows.push({
        def, el,
        owned: $('.owned', el), level: $('.biz-level', el), rev: $('.biz-rev', el), fill: $('.fill', el),
        barText: $('.bar-text', el), milestone: $('.biz-milestone', el),
        buy: $('.buy', el), buyQty: $('.buy-qty', el), buyCost: $('.buy-cost', el),
        hire: $('.hire', el),
      });
    }
  },

  // ---------- Per-frame refresh ----------
  update() {
    const s = this.state;

    $('#credits').textContent = formatCredits(s.credits);
    $('#cps').textContent = `+${formatCredits(incomePerSecond(s))} / sec`;

    // Buy toggle highlight
    for (const b of $('#buy-toggle').querySelectorAll('button')) {
      b.classList.toggle('active', String(s.buyAmount) === b.dataset.amount);
    }

    // Tabs
    for (const tab of $('#district-tabs').children) {
      const d = DISTRICTS.find((x) => x.id === tab.dataset.id);
      const open = s.unlocked[d.id];
      tab.classList.toggle('active', s.activeDistrict === d.id);
      tab.classList.toggle('locked', !open);
      tab.querySelector('.tab-sub').textContent = open
        ? `${this.districtIncome(d.id)} / sec`
        : `🔒 ${formatCredits(d.unlockCost)}`;
    }

    // Locked district card
    if (this.lockCard) {
      const { district, btn, fill } = this.lockCard;
      btn.disabled = s.credits < district.unlockCost;
      fill.style.width = Math.min(100, (s.credits / district.unlockCost) * 100) + '%';
    }

    // Business rows
    for (const r of this.rows) {
      const biz = s.businesses[r.def.id];
      const ct = cycleTime(r.def, biz);
      const qty = buyQuantity(s, r.def);
      const cost = costFor(r.def, biz.owned, qty);
      const fast = ct < 0.25 && (biz.manager || biz.running);

      r.el.classList.toggle('unowned', biz.owned === 0);
      r.el.classList.toggle('managed', biz.manager);
      r.el.classList.toggle('fast', fast);
      r.el.classList.toggle('idle', biz.owned > 0 && !biz.manager && !biz.running);

      r.owned.textContent = biz.owned;
      r.rev.textContent = biz.owned
        ? `${formatCredits(revenuePerCycle(r.def, biz))} / cycle`
        : `${formatCredits(r.def.baseRevenue)} / cycle each`;

      r.fill.style.width = (fast ? 100 : biz.progress * 100) + '%';
      if (biz.owned === 0) r.barText.textContent = 'Buy one to open';
      else if (biz.manager || biz.running) r.barText.textContent = formatTime(Math.max(0, (1 - biz.progress) * ct));
      else r.barText.textContent = 'Tap to run';

      const lvl = levelOf(biz.owned);
      r.level.textContent = lvl ? `Lv ${lvl}` : '';
      const next = nextLevelAt(biz.owned);
      r.milestone.textContent = next
        ? `${biz.owned}/${next} → Lv ${lvl + 1}${MILESTONES.includes(next) ? ' · speed x2' : ''}`
        : 'Max level';

      r.buyQty.textContent = `Buy x${qty}`;
      r.buyCost.textContent = formatCredits(cost);
      r.buy.disabled = s.credits < cost;

      if (biz.manager) {
        r.hire.textContent = '✓ Managed';
        r.hire.disabled = true;
        r.hire.classList.add('done');
      } else {
        r.hire.textContent = `Hire manager ${formatCredits(r.def.managerCost)}`;
        r.hire.disabled = biz.owned === 0 || s.credits < r.def.managerCost;
        r.hire.classList.remove('done');
      }
    }

    // Stats
    let owned = 0, managers = 0;
    for (const id in s.businesses) {
      owned += s.businesses[id].owned;
      managers += s.businesses[id].manager ? 1 : 0;
    }
    $('#stat-lifetime').textContent = formatCredits(s.lifetimeCredits);
    $('#stat-owned').textContent = owned;
    $('#stat-managers').textContent = managers;
    $('#stat-districts').textContent = Object.keys(s.unlocked).length + ' / ' + DISTRICTS.length;
  },

  districtIncome(districtId) {
    let total = 0;
    for (const def of BUSINESSES) {
      if (def.district !== districtId) continue;
      const biz = this.state.businesses[def.id];
      if (biz.manager && biz.owned) total += revenuePerCycle(def, biz) / cycleTime(def, biz);
    }
    return formatCredits(total);
  },

  // ---------- Feedback ----------
  toast(message, color = 'cyan') {
    const el = document.createElement('div');
    el.className = `toast accent-${color}`;
    el.textContent = message;
    $('#toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 3200);
    setTimeout(() => el.remove(), 3700);
  },

  showWelcomeBack({ seconds, earned }, onClose) {
    this.onModalClose = onClose;
    $('#modal-body').innerHTML =
      `Your managers kept the city running for <b>${formatTime(seconds)}</b> and earned <b class="money">${formatCredits(earned)}</b>.`;
    $('#modal').hidden = false;
  },
};
