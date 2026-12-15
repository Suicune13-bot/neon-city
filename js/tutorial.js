// ============================================================
//  TUTORIAL — the first-time guided tour with arrows.
//  Edit TUTORIAL_STEPS to change the wording or add steps.
//  `target` is a CSS selector for what the arrow points at
//  (null = a centred message with no arrow).
// ============================================================

const TUTORIAL_STEPS = [
  {
    target: null,
    title: 'Welcome to Neon City',
    text: 'The streets are yours, choom. Build businesses, stack credits, and grow a neon empire. Here’s the 30-second tour.',
  },
  {
    target: '.wallet',
    title: 'This is your money',
    text: 'Credits. Everything costs credits, and everything you own makes more of them. The number underneath is how much you earn every second on autopilot.',
  },
  {
    target: '.biz:first-child .buy',
    title: 'Buy your first business',
    text: 'Start with a noodle stand. Every extra one you own pays out more each cycle, but prices creep up each time.',
  },
  {
    target: '.biz:first-child .biz-icon',
    title: 'Tap to put it to work',
    text: 'Tap a business (or its bar) to run it. When the bar fills, you get paid.',
  },
  {
    target: '.biz:first-child .hire',
    title: 'Hire a manager',
    text: 'Managers run a business for you, forever, even while the game is closed. This is the big one.',
  },
  {
    target: '#city-view-card',
    title: 'Watch your city grow',
    text: 'Every business is a building here. They level up at 10, 25, 50 and 100 owned, getting bigger and brighter as you go.',
  },
  {
    target: '#district-tabs',
    title: 'Expand beyond the city',
    text: 'Get rich enough and you can unlock the Outback, then the Orbital Ring.',
  },
  {
    target: null,
    title: 'Go build your empire',
    text: 'That’s it. You can replay this tour any time with the Guide button up top.',
  },
];

const tutorial = {
  active: false,
  step: 0,

  init(state) {
    this.state = state;
    this.el = document.getElementById('tutorial');
    this.spot = this.el.querySelector('.tut-spot');
    this.arrow = this.el.querySelector('.tut-arrow');
    this.bubble = this.el.querySelector('.tut-bubble');
    this.el.querySelector('.tut-next').addEventListener('click', () => this.next());
    this.el.querySelector('.tut-skip').addEventListener('click', () => this.finish());
  },

  start() {
    // The tour points at City rows, so make sure the City tab is showing
    this.state.activeDistrict = 'city';
    ui.renderDistrict();
    this.active = true;
    this.step = 0;
    this.el.hidden = false;
    this.show();
  },

  next() {
    if (this.step >= TUTORIAL_STEPS.length - 1) return this.finish();
    this.step++;
    this.show();
  },

  finish() {
    this.active = false;
    this.el.hidden = true;
    this.state.tutorialDone = true;
    saveState(this.state);
  },

  show() {
    const s = TUTORIAL_STEPS[this.step];
    this.bubble.querySelector('h3').textContent = s.title;
    this.bubble.querySelector('p').textContent = s.text;
    this.bubble.querySelector('.tut-count').textContent = `${this.step + 1} / ${TUTORIAL_STEPS.length}`;
    this.el.querySelector('.tut-next').textContent = this.step === TUTORIAL_STEPS.length - 1 ? 'Let’s go' : 'Next →';
    this.el.querySelector('.tut-skip').hidden = this.step === TUTORIAL_STEPS.length - 1;

    const target = s.target && document.querySelector(s.target);
    if (target) {
      const r = target.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    // restart the pop-in animation
    this.bubble.classList.remove('pop');
    void this.bubble.offsetWidth;
    this.bubble.classList.add('pop');
  },

  /** Called every frame while active, so the arrow follows its target through scrolls/resizes. */
  update() {
    if (!this.active) return;
    const s = TUTORIAL_STEPS[this.step];
    const target = s.target && document.querySelector(s.target);
    const bw = this.bubble.offsetWidth, bh = this.bubble.offsetHeight;

    if (!target) {
      this.el.classList.add('centered');
      this.spot.hidden = true;
      this.arrow.style.display = 'none';
      this.bubble.style.left = (innerWidth - bw) / 2 + 'px';
      this.bubble.style.top = (innerHeight - bh) / 2 + 'px';
      return;
    }

    this.el.classList.remove('centered');
    this.spot.hidden = false;
    this.arrow.style.display = '';
    const r = target.getBoundingClientRect();
    const pad = 8;
    Object.assign(this.spot.style, {
      left: r.left - pad + 'px', top: r.top - pad + 'px',
      width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px',
    });

    // Put the bubble below the target if there's room, otherwise above it.
    const gap = 64;
    const below = r.bottom + gap + bh < innerHeight;
    const top = below ? r.bottom + gap : r.top - gap - bh;
    const left = Math.max(12, Math.min(innerWidth - bw - 12, r.left + r.width / 2 - bw / 2));
    this.bubble.style.left = left + 'px';
    this.bubble.style.top = Math.max(12, top) + 'px';

    // Arrow sits in the gap, pointing at the target
    this.arrow.classList.toggle('up', below);
    this.arrow.style.left = r.left + r.width / 2 - 16 + 'px';
    this.arrow.style.top = (below ? r.bottom + pad + 4 : r.top - pad - 4 - 44) + 'px';
  },
};
