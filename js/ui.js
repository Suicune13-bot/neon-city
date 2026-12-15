// ============================================================
//  UI — builds the DOM, then `update()` refreshes numbers and
//  bars every frame. Never changes game rules directly; it
//  only calls the action functions in game.js.
// ============================================================

const $ = (sel, root = document) => root.querySelector(sel);

const ui = {
  cards: [],      // { lotId, key, el, refs } for the visible lot cards
  buildLotId: null,

  init(state) {
    this.state = state;
    this.renderTabs();
    this.renderDistrict();
    this.bindStatic();

    events.on('built', ({ def }) => this.toast(`${def.icon} ${def.name} is open for business!`, 'cyan'));
    events.on('lot', () => this.toast('New lot purchased. Time to build.', 'amber'));
  },

  // ---------- Static controls ----------
  bindStatic() {
    const s = this.state;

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

    $('#guide-btn').addEventListener('click', () => tutorial.start());

    $('#modal-close').addEventListener('click', () => {
      $('#modal').hidden = true;
      if (this.onModalClose) this.onModalClose();
      this.onModalClose = null;
    });

    // Build menu
    $('#build-close').addEventListener('click', () => this.closeBuildMenu());
    $('#build-menu').addEventListener('click', (e) => {
      if (e.target.id === 'build-menu') return this.closeBuildMenu(); // clicked the dark backdrop
      const opt = e.target.closest('.build-option');
      if (!opt || opt.disabled) return;
      if (startConstruction(s, this.buildLotId, opt.dataset.type)) this.closeBuildMenu();
    });

    // Dev speed toggle (only visible with ?dev)
    if (devSettings.enabled) {
      const box = $('#dev-speed');
      box.hidden = false;
      box.innerHTML = '<span>DEV</span>' + DEV_SPEEDS.map((v) => `<button data-speed="${v}">x${v}</button>`).join('');
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b) devSettings.speed = Number(b.dataset.speed);
      });
    }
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

  // ---------- Main panel: the lots of the active district ----------
  renderDistrict() {
    const s = this.state;
    const d = DISTRICT_BY_ID[s.activeDistrict];
    document.body.dataset.accent = d.accent;
    $('#district-name').textContent = d.name;
    $('#district-tagline').textContent = d.tagline;

    const grid = $('#lot-grid');
    grid.innerHTML = '';
    this.cards = [];
    this.buyCard = null;

    if (d.comingSoon) {
      $('#district-meta').textContent = '';
      grid.innerHTML = `
        <div class="coming-soon">
          <div class="lock-icon">⛓</div>
          <h3>${d.name} is coming soon</h3>
          <p>${d.tagline}</p>
        </div>`;
      return;
    }

    for (const lot of s.lots[d.id]) {
      const card = this.makeCard(lot);
      grid.appendChild(card.el);
      this.cards.push(card);
    }

    const buy = document.createElement('button');
    buy.className = 'lot lot-buy';
    buy.innerHTML = `<span class="lot-buy-plus">+</span><span>Buy lot</span><b class="lot-buy-cost"></b><small class="lot-buy-count"></small>`;
    buy.addEventListener('click', () => {
      if (buyLot(s, d.id)) this.renderDistrict();
    });
    grid.appendChild(buy);
    this.buyCard = { el: buy, cost: $('.lot-buy-cost', buy), count: $('.lot-buy-count', buy) };
  },

  /** A card's "key" changes when the lot changes kind (empty -> construction -> building). */
  cardKey(lot) {
    if (lot.building) return 'b:' + lot.building;
    if (lot.construction) return 'c:' + lot.construction.building;
    return 'e';
  },

  makeCard(lot) {
    const s = this.state;
    const el = document.createElement('div');
    const key = this.cardKey(lot);
    const refs = {};

    if (lot.building) {
      const def = BUILDINGS[lot.building];
      el.className = 'lot built';
      el.innerHTML = `
        <div class="lot-top">
          <span class="lot-icon">${def.icon}</span>
          <div class="lot-title">
            <div class="lot-name">${def.name} <span class="biz-level"></span></div>
            <div class="lot-sub">${def.blurb}</div>
          </div>
        </div>
        <div class="lot-rev"></div>
        <div class="bar"><div class="fill"></div><span class="bar-text"></span></div>`;
      el.addEventListener('click', () => runLot(s, lot.id));
      Object.assign(refs, { level: $('.biz-level', el), rev: $('.lot-rev', el), fill: $('.fill', el), barText: $('.bar-text', el) });
    } else if (lot.construction) {
      const def = BUILDINGS[lot.construction.building];
      el.className = 'lot construction';
      el.innerHTML = `
        <div class="lot-top">
          <span class="lot-icon">${def.icon}</span>
          <div class="lot-title">
            <div class="lot-name">Building: ${def.name}</div>
            <div class="lot-sub construction-status"></div>
          </div>
        </div>
        <div class="bar build-bar"><div class="fill"></div><span class="bar-text"></span></div>`;
      el.addEventListener('click', (e) => {
        const saved = tapConstruction(s, lot.id);
        if (saved > 0) this.floatText(el, e, `−${formatTime(saved)}`);
      });
      Object.assign(refs, { status: $('.construction-status', el), fill: $('.fill', el), barText: $('.bar-text', el) });
    } else {
      el.className = 'lot empty';
      el.innerHTML = `
        <div class="lot-empty-label">Empty lot</div>
        <button class="build-btn">+ Build</button>`;
      $('.build-btn', el).addEventListener('click', () => this.openBuildMenu(lot.id));
    }

    el.dataset.lot = lot.id;
    return { lotId: lot.id, key, el, refs };
  },

  // ---------- Build menu ----------
  openBuildMenu(lotId) {
    this.buildLotId = lotId;
    const list = $('#build-list');
    list.innerHTML = '';
    for (const [type, def] of Object.entries(BUILDINGS)) {
      const btn = document.createElement('button');
      btn.className = 'build-option' + (def.available ? '' : ' soon');
      btn.dataset.type = type;
      btn.innerHTML = `
        <span class="build-icon">${def.icon}</span>
        <span class="build-info">
          <span class="build-name">${def.name}</span>
          <span class="build-blurb">${def.blurb}</span>
        </span>
        <span class="build-price">${def.available ? '' : 'Coming soon'}</span>`;
      list.appendChild(btn);
    }
    $('#build-menu').hidden = false;
    this.updateBuildMenu();
  },

  closeBuildMenu() {
    $('#build-menu').hidden = true;
    this.buildLotId = null;
  },

  updateBuildMenu() {
    if (this.buildLotId === null) return;
    for (const btn of $('#build-list').children) {
      const type = btn.dataset.type;
      const def = BUILDINGS[type];
      if (!def.available) { btn.disabled = true; continue; }
      const cost = buildCost(this.state, type);
      btn.disabled = this.state.credits < cost;
      btn.querySelector('.build-price').innerHTML = `<b>${formatCredits(cost)}</b><small>⏱ ${formatTime(def.buildSeconds)}</small>`;
    }
  },

  // ---------- Per-frame refresh ----------
  update() {
    const s = this.state;
    const d = DISTRICT_BY_ID[s.activeDistrict];

    $('#credits').textContent = formatCredits(s.credits);
    const cps = incomePerSecond(s);
    $('#cps').textContent = cps > 0 ? `+${formatCredits(cps)} / sec` : 'Tap your businesses to earn';

    if (devSettings.enabled) {
      for (const b of $('#dev-speed').querySelectorAll('button')) b.classList.toggle('active', Number(b.dataset.speed) === devSettings.speed);
    }

    // Tabs
    for (const tab of $('#district-tabs').children) {
      const td = DISTRICT_BY_ID[tab.dataset.id];
      tab.classList.toggle('active', s.activeDistrict === td.id);
      tab.classList.toggle('locked', !!td.comingSoon);
      tab.querySelector('.tab-sub').textContent = td.comingSoon
        ? '🔒 Coming soon'
        : `${plural(builtCount(s, td.id), 'building')} · ${plural(s.lots[td.id].length, 'lot')}`;
    }

    if (d.comingSoon) return this.updateStats();

    // Header line: lots + crew status
    const jobs = constructionJobs(s);
    const crewLine = jobs.length
      ? `🏗 Crew busy: ${BUILDINGS[jobs[0].construction.building].name}${jobs.length > crewCount(s) ? ` (+${jobs.length - crewCount(s)} queued)` : ''}`
      : '🏗 Crew idle';
    $('#district-meta').textContent = `${s.lots[d.id].length} / ${d.lots.max} lots · ${crewLine}`;

    // Lot cards: rebuild any card whose lot changed kind
    const lots = s.lots[d.id];
    if (lots.length !== this.cards.length) return this.renderDistrict();
    this.cards.forEach((card, i) => {
      const lot = lots[i];
      const key = this.cardKey(lot);
      if (key !== card.key) {
        const fresh = this.makeCard(lot);
        card.el.replaceWith(fresh.el);
        fresh.el.classList.add('just-changed');
        this.cards[i] = card = fresh;
      }
      this.updateCard(card, lot);
    });

    // Buy-lot card
    if (this.buyCard) {
      const canBuy = canBuyLot(s, d.id);
      this.buyCard.el.hidden = !canBuy;
      if (canBuy) {
        const cost = lotCost(s, d.id);
        this.buyCard.cost.textContent = formatCredits(cost);
        this.buyCard.count.textContent = `${lots.length} / ${d.lots.max}`;
        this.buyCard.el.disabled = s.credits < cost;
      }
    }

    this.updateBuildMenu();
    this.updateStats();
  },

  updateCard(card, lot) {
    const r = card.refs;
    const s = this.state;

    if (lot.building) {
      const ct = cycleTime(lot);
      card.el.classList.toggle('idle', !lot.running && !isAutomated(lot));
      r.level.textContent = `Lv ${lot.level}`;
      r.rev.textContent = `${formatCredits(revenuePerCycle(lot))} per sale`;
      r.fill.style.width = lot.progress * 100 + '%';
      r.barText.textContent = lot.running || isAutomated(lot)
        ? formatTime(Math.max(0, (1 - lot.progress) * ct))
        : 'Tap to sell';
    } else if (lot.construction) {
      const c = lot.construction;
      const active = isBeingBuilt(s, lot);
      card.el.classList.toggle('waiting', !active);
      r.fill.style.width = (c.done / c.total) * 100 + '%';
      r.barText.textContent = `${formatTime(Math.max(0, c.total - c.done))} left`;
      r.status.textContent = active
        ? 'Tap to speed up construction'
        : `Waiting for a build crew (#${queuePosition(s, lot)} in line)`;
    }
  },

  updateStats() {
    const s = this.state;
    const lots = allLots(s);
    $('#stat-lifetime').textContent = formatCredits(s.lifetimeCredits);
    $('#stat-buildings').textContent = lots.filter((l) => l.building).length;
    $('#stat-lots').textContent = lots.length;
    $('#stat-building-now').textContent = constructionJobs(s).length;
  },

  // ---------- Feedback ----------
  floatText(el, e, text) {
    const f = document.createElement('span');
    f.className = 'float-text';
    f.textContent = text;
    const r = el.getBoundingClientRect();
    f.style.left = e.clientX - r.left + 'px';
    f.style.top = e.clientY - r.top + 'px';
    el.appendChild(f);
    setTimeout(() => f.remove(), 800);
  },

  toast(message, color = 'cyan') {
    const el = document.createElement('div');
    el.className = `toast accent-${color}`;
    el.textContent = message;
    const stack = $('#toasts');
    stack.appendChild(el);
    while (stack.children.length > 4) stack.firstElementChild.remove(); // keep it tidy
    setTimeout(() => el.classList.add('out'), 3200);
    setTimeout(() => el.remove(), 3700);
  },

  showWelcomeBack({ seconds, earned, built }, onClose) {
    this.onModalClose = onClose;
    const parts = [`You were away for <b>${formatTime(seconds)}</b>.`];
    if (built.length) parts.push(`Your crew finished building: <b>${built.join(', ')}</b>.`);
    if (earned > 0) parts.push(`Your businesses earned <b class="money">${formatCredits(earned)}</b>.`);
    $('#modal-body').innerHTML = parts.join('<br>');
    $('#modal').hidden = false;
  },
};
