// ============================================================
//  DISTRICT VIEW — the little live scene on the right.
//  A <canvas> drawn every frame from `state`. Lots sit on a
//  two-row street: front row (lots 1–6) and back row (7–12).
//
//  This is the seed of the "walk around your city" layer:
//  it only READS state, exactly like ui.js does.
// ============================================================

const LOTS_PER_ROW = 6;

const cityView = {
  init(canvas, captionEl, state) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.caption = captionEl;
    this.state = state;
    this.t = 0;
    this.flash = {};      // lotId -> seconds of "just built" glow remaining
    this.drones = [];
    this.walkers = [];
    this.rain = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.6 }));
    this.images = {};

    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();

    events.on('built', ({ lot }) => (this.flash[lot.id] = 1.5));

    // Preload any custom art listed in data.js
    for (const [type, def] of Object.entries(BUILDINGS)) {
      (def.art || []).forEach((src, i) => {
        const img = new Image();
        img.src = src;
        this.images[`${type}-${i + 1}`] = img;
      });
    }
  },

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.W = r.width;
    this.H = r.height;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },

  /** Where lot #i sits on screen. Back row is smaller and higher, for depth. */
  slot(i) {
    const { W, H } = this;
    const pw = (W - 16) / LOTS_PER_ROW;
    const back = i >= LOTS_PER_ROW;
    const col = i % LOTS_PER_ROW;
    return back
      ? { x: 8 + col * pw + pw * 0.5, base: H * 0.62, scale: 0.72, pw }
      : { x: 8 + col * pw + pw * 0.5, base: H * 0.84, scale: 1, pw };
  },

  // ---------------------------------------------------------- frame
  draw(dt) {
    const { ctx, W, H, state: s } = this;
    if (!W) return;
    this.t += dt;

    const d = DISTRICT_BY_ID[s.activeDistrict];
    const lots = s.lots[d.id];
    const front = H * 0.84, back = H * 0.62;

    ctx.clearRect(0, 0, W, H);
    this.drawSky(d.id, back);

    if (d.comingSoon) {
      this.drawGround(d.id, front);
      if (d.id === 'outback') {
        // teaser: one lonely turbine on the horizon
        this.drawTurbine(W * 0.68, back + 4, H * 0.32, this.t * 0.8, 0.55);
      }
      this.overlay('COMING SOON', d.tagline);
      this.caption.textContent = `${d.name} · coming soon`;
      return;
    }

    // back row, then a haze, then the front street and front row
    this.drawBackStreet(back);
    lots.forEach((lot, i) => { if (i >= LOTS_PER_ROW) this.drawLot(lot, this.slot(i), i); });
    if (lots.length < d.lots.max && lots.length >= LOTS_PER_ROW) this.drawForSale(this.slot(lots.length));

    const haze = ctx.createLinearGradient(0, back - 30, 0, front);
    haze.addColorStop(0, 'rgba(14, 18, 40, 0)');
    haze.addColorStop(1, 'rgba(14, 18, 40, 0.35)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, back - 30, W, front - back + 30);

    this.drawGround(d.id, front);
    lots.forEach((lot, i) => { if (i < LOTS_PER_ROW) this.drawLot(lot, this.slot(i), i); });
    if (lots.length < d.lots.max && lots.length < LOTS_PER_ROW) this.drawForSale(this.slot(lots.length));

    const built = lots.filter((l) => l.building).length;
    this.updateLife(dt, built, front, d.id);

    for (const id in this.flash) this.flash[id] = Math.max(0, this.flash[id] - dt);

    const text = `${d.name} · ${plural(built, 'building')} · ${lots.length}/${d.lots.max} lots`;
    if (this.caption.textContent !== text) this.caption.textContent = text;
  },

  overlay(title, sub) {
    const { ctx, W, H } = this;
    ctx.fillStyle = 'rgba(10, 12, 24, 0.3)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8edff';
    ctx.font = '800 15px Orbitron, sans-serif';
    ctx.fillText(title, W / 2, H * 0.16);
    ctx.fillStyle = '#c3cbe6';
    ctx.font = '600 13px Rajdhani, sans-serif';
    wrapText(ctx, sub, W / 2, H * 0.16 + 22, W * 0.8, 16);
  },

  // ---------------------------------------------------------- backgrounds
  drawSky(districtId, horizon) {
    const { ctx, W, H } = this;

    if (districtId === 'outback') {
      fillGradient(ctx, 0, 0, W, horizon, ['#1c1433', '#4a2440', '#8a4a4a']);
      const sx = W * 0.32, sy = horizon - 6, r = W * 0.16;
      const g = ctx.createLinearGradient(0, sy - r, 0, sy + r);
      g.addColorStop(0, '#ffd27a'); g.addColorStop(1, '#ff6fcf');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6a3646';
      for (let i = 0; i < 5; i++) ctx.fillRect(sx - r, sy - r * 0.1 + i * (r * 0.22), r * 2, 2 + i);
      ctx.fillStyle = '#3a1f30';
      wave(ctx, W, horizon + 2, 12, 0.02, 0);
      ctx.fillStyle = '#2a1726';
      ctx.fillRect(0, horizon, W, H - horizon);
      return;
    }

    if (districtId === 'space') {
      fillGradient(ctx, 0, 0, W, H, ['#04050d', '#0d0f26', '#1b1540']);
      for (let i = 0; i < 70; i++) {
        const x = hash(i * 3.1) * W, y = hash(i * 7.7) * H * 0.7;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(this.t * (0.5 + hash(i)) + i));
        ctx.fillStyle = `rgba(230, 235, 255, ${tw * 0.8})`;
        ctx.fillRect(x, y, 1, 1);
      }
      const px = W * 0.78, py = H * 0.25, pr = W * 0.12;
      const pg = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, 2, px, py, pr);
      pg.addColorStop(0, '#b9a8ff'); pg.addColorStop(1, '#3a2a7a');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      return;
    }

    // city
    fillGradient(ctx, 0, 0, W, horizon, ['#0b1030', '#1d1945', '#3a1d4f']);
    const glow = ctx.createRadialGradient(W * 0.7, horizon, 5, W * 0.7, horizon, W * 0.7);
    glow.addColorStop(0, 'rgba(255, 111, 207, 0.28)'); glow.addColorStop(1, 'rgba(255, 111, 207, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, horizon);
    // distant skyline (not yours, the rest of the city)
    for (let i = 0, x = 0; x < W; i++) {
      const w = 10 + hash(i * 2.3) * 16, h = 20 + hash(i * 5.1) * horizon * 0.35;
      ctx.fillStyle = 'rgba(22, 24, 58, 0.75)';
      ctx.fillRect(x, horizon - h, w, h);
      ctx.fillStyle = 'rgba(82, 224, 240, 0.1)';
      for (let j = 0; j < 4; j++) if (hash(i * 11 + j) > 0.6) ctx.fillRect(x + 3, horizon - h + 6 + j * 10, 2, 3);
      x += w + 2;
    }
  },

  drawBackStreet(back) {
    const { ctx, W, H } = this;
    ctx.fillStyle = '#121633';
    ctx.fillRect(0, back, W, H * 0.84 - back);
    ctx.fillStyle = 'rgba(82, 224, 240, 0.35)';
    ctx.fillRect(0, back, W, 1);
  },

  drawGround(districtId, ground) {
    const { ctx, W, H } = this;
    const colors = { city: '#0b0f1f', outback: '#24131e', space: '#141832' };
    const neon = { city: '#52e0f0', outback: '#ffc76b', space: '#a99bff' };
    ctx.fillStyle = colors[districtId];
    ctx.fillRect(0, ground, W, H - ground);
    ctx.save();
    ctx.shadowColor = neon[districtId];
    ctx.shadowBlur = 10;
    ctx.fillStyle = neon[districtId];
    ctx.fillRect(0, ground, W, 1.5);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = (-this.t * 20) % 24; x < W; x += 24) ctx.fillRect(x, ground + (H - ground) * 0.6, 12, 1.5);
  },

  // ---------------------------------------------------------- lots
  /** Draw one lot. Everything inside uses local coords: x=0 is the lot centre, y=0 is the ground. */
  drawLot(lot, slot, index) {
    const { ctx } = this;
    const pw = slot.pw;
    this.maxH = (slot.base - 26) / slot.scale;   // tallest a building can be on this row
    const seed = index * 97 + 13;

    ctx.save();
    ctx.translate(slot.x, slot.base);
    ctx.scale(slot.scale, slot.scale);

    if (lot.building) {
      const def = BUILDINGS[lot.building];
      const look = def.look || {};
      const color = look.color || '#52e0f0';
      const lvl = Math.min(lot.level, 6);
      const artLevel = def.art ? Math.min(lvl, def.art.length) : 0;
      const img = artLevel && this.images[`${lot.building}-${artLevel}`];
      if (img && img.complete && img.naturalWidth) {
        const w = pw * 0.95, h = w * (img.naturalHeight / img.naturalWidth);
        ctx.drawImage(img, -w / 2, -h, w, h);
      } else if (look.kind === 'cart') {
        this.drawCart(pw, lvl, color, seed, lot);
      } else if (look.kind === 'stall') {
        this.drawStalls(0, pw, 0, lvl, color, seed);
      } else if (look.kind === 'dome') {
        this.drawDome(0, pw, 0, lvl, color);
      } else {
        this.drawTower(0, pw, 0, lvl, color, look, seed);
      }

      const f = this.flash[lot.id];
      if (f > 0) {
        const a = f / 1.5;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 20;
        ctx.font = '800 9px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('OPEN!', 0, -50 - (1 - a) * 14);
        ctx.restore();
      }
    } else if (lot.construction) {
      this.drawScaffold(pw, lot, seed);
    } else {
      // empty lot: dashed outline
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(154, 166, 200, 0.4)';
      ctx.strokeRect(-pw * 0.38, -12, pw * 0.76, 12);
      ctx.restore();
      ctx.fillStyle = 'rgba(154, 166, 200, 0.55)';
      ctx.font = '600 8px Rajdhani, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EMPTY', 0, -3);
    }
    ctx.restore();
  },

  drawForSale(slot) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(slot.x, slot.base);
    ctx.scale(slot.scale, slot.scale);
    ctx.fillStyle = 'rgba(200, 210, 240, 0.35)';
    ctx.fillRect(-0.5, -18, 1, 18);
    ctx.fillStyle = 'rgba(255, 199, 107, 0.25)';
    ctx.strokeStyle = 'rgba(255, 199, 107, 0.6)';
    ctx.fillRect(-14, -26, 28, 10);
    ctx.strokeRect(-14 + 0.5, -26 + 0.5, 27, 9);
    ctx.fillStyle = '#ffc76b';
    ctx.font = '700 7px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FOR SALE', 0, -18.5);
    ctx.restore();
  },

  // ---------------------------------------------------------- construction
  drawScaffold(pw, lot, seed) {
    const { ctx, t } = this;
    const c = lot.construction;
    const def = BUILDINGS[c.building];
    const color = def.look?.color || '#ffc76b';
    const p = Math.min(1, c.done / c.total);
    const active = isBeingBuilt(this.state, lot);

    // how big the finished thing will be
    const look = def.look || {};
    const w = pw * 0.7;
    const h = look.kind === 'cart' || look.kind === 'stall' ? 30 : this.maxH * (look.height || 0.5) * 0.45;

    // ghost of the building rising from the ground
    ctx.fillStyle = rgba(color, 0.14);
    ctx.fillRect(-w / 2, -h * p, w, h * p);
    ctx.strokeStyle = rgba(color, 0.55);
    ctx.setLineDash([2, 2]);
    ctx.strokeRect(-w / 2 + 0.5, -h + 0.5, w - 1, h - 1);
    ctx.setLineDash([]);

    // scaffold poles + planks up to the current height
    ctx.strokeStyle = 'rgba(255, 199, 107, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const x of [-w / 2 - 2, 0, w / 2 + 2]) { ctx.moveTo(x, 0); ctx.lineTo(x, -h * p - 4); }
    for (let y = 6; y < h * p + 4; y += 7) { ctx.moveTo(-w / 2 - 3, -y); ctx.lineTo(w / 2 + 3, -y); }
    ctx.stroke();

    // crane (only while a crew is working on it)
    const top = -h - 14;
    ctx.strokeStyle = 'rgba(255, 199, 107, 0.9)';
    ctx.beginPath();
    ctx.moveTo(w / 2 + 6, 0); ctx.lineTo(w / 2 + 6, top);
    const swing = active ? Math.sin(t * 0.8 + seed) * 0.35 : 0;
    const jx = Math.cos(Math.PI + swing) * w * 0.8, jy = Math.sin(swing) * 3;
    ctx.moveTo(w / 2 + 6, top); ctx.lineTo(w / 2 + 6 + jx, top + jy);
    ctx.stroke();
    // hook
    const hookY = top + jy + 6 + (active ? (Math.sin(t * 1.3 + seed) + 1) * 6 : 4);
    ctx.strokeStyle = 'rgba(200, 210, 240, 0.5)';
    ctx.beginPath(); ctx.moveTo(w / 2 + 6 + jx, top + jy); ctx.lineTo(w / 2 + 6 + jx, hookY); ctx.stroke();
    ctx.fillStyle = '#ffc76b';
    ctx.fillRect(w / 2 + 6 + jx - 2, hookY, 4, 3);
    // blinking light on top of the crane
    if (Math.sin(t * 4 + seed) > 0) glowRect(ctx, w / 2 + 4.5, top - 3, 3, 3, '#ff5a6e', 1);

    if (active) {
      // welding sparks at the work line
      for (let i = 0; i < 3; i++) {
        if (hash(seed + i * 7 + Math.floor(t * 12)) < 0.5) continue;
        const sx = (hash(seed + i + Math.floor(t * 3)) - 0.5) * w, sy = -h * p;
        glowRect(ctx, sx, sy - 1, 1.5, 1.5, '#fff3c4', 1);
      }
    } else {
      // waiting for a crew: traffic cone
      ctx.fillStyle = '#ff9a4a';
      ctx.beginPath(); ctx.moveTo(-w / 2 - 8, 0); ctx.lineTo(-w / 2 - 5, -8); ctx.lineTo(-w / 2 - 2, 0); ctx.fill();
    }
  },

  // ---------------------------------------------------------- buildings
  drawCart(pw, lvl, color, seed, lot) {
    const { ctx, t } = this;
    const w = Math.min(pw * 0.62, 30);
    // umbrella pole + striped umbrella
    ctx.fillStyle = 'rgba(200,210,240,0.5)';
    ctx.fillRect(-0.5, -30, 1, 20);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#e8edff' : color;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.arc(0, -26, w * 0.6, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
      ctx.fill();
    }
    // cart body
    ctx.fillStyle = '#20284d';
    ctx.fillRect(-w / 2, -14, w, 9);
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = 6;
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, -14, w, 1.5);
    ctx.restore();
    // wheels
    ctx.fillStyle = '#9aa6c8';
    ctx.beginPath(); ctx.arc(-w / 3, -3, 3, 0, Math.PI * 2); ctx.arc(w / 3, -3, 3, 0, Math.PI * 2); ctx.fill();
    // steam — more when it's busy cooking
    const busy = lot.running ? 3 : 1;
    for (let p = 0; p < busy; p++) {
      const ph = (t * 0.7 + p * 0.33) % 1;
      ctx.fillStyle = `rgba(230,235,255,${0.3 * (1 - ph)})`;
      ctx.beginPath();
      ctx.arc(-w * 0.15 + Math.sin(ph * 6 + p) * 2, -16 - ph * 14, 1.5 + ph * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // hanging lantern
    glowRect(ctx, w * 0.35, -24, 2.5, 3, '#ff6fcf', 0.7 + 0.3 * Math.sin(t * 2 + seed));
  },

  drawTower(cx, pw, ground, lvl, color, look, seed) {
    const { ctx, t } = this;
    const maxH = this.maxH;
    const h = maxH * (look.height || 0.6) * (0.45 + 0.55 * (lvl - 1) / 5);
    const w = pw * (0.6 + 0.035 * lvl);
    const bx = cx - w / 2, by = ground - h;

    const g = ctx.createLinearGradient(bx, 0, bx + w, 0);
    g.addColorStop(0, '#1d2446'); g.addColorStop(1, '#121731');
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, w, h);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.strokeStyle = rgba(color, 0.75);
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
    ctx.restore();

    const cols = Math.max(2, Math.floor((w - 6) / 7));
    const rows = Math.max(1, Math.floor((h - 16) / 9));
    const lit = 0.2 + lvl * 0.11;
    const offX = bx + (w - cols * 7 + 3) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = hash(seed + r * 31 + c * 7);
        let on = k < lit;
        if (hash(seed + r * 13 + c * 3 + Math.floor(t * 0.7 + k * 10)) < 0.02) on = !on;
        if (!on) continue;
        ctx.fillStyle = rgba(color, 0.3 + 0.55 * hash(k * 9));
        ctx.fillRect(offX + c * 7, by + 6 + r * 9, 4, 5);
      }
    }

    ctx.fillStyle = rgba(color, 0.75);
    ctx.fillRect(cx - 3, ground - 9, 6, 9);

    if (look.shutters) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 4; i++) ctx.fillRect(bx + 3, ground - 14 + i * 3, w * 0.3, 1);
    }
    if (lvl >= 2) {
      const flick = hash(seed + Math.floor(t * 3)) < 0.05 ? 0.3 : 1;
      glowRect(ctx, bx + w - 1, by + 8, 4, Math.min(h * 0.5, 40), color, flick);
    }
    if (look.marquee) {
      const n = Math.floor(w / 5);
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = (i + Math.floor(t * 8)) % 3 === 0 ? '#fff3c4' : rgba(color, 0.4);
        ctx.fillRect(bx + 2 + i * 5, by - 3, 2, 2);
      }
    }
    if (lvl >= 3) {
      ctx.strokeStyle = 'rgba(200, 210, 240, 0.6)';
      ctx.beginPath(); ctx.moveTo(cx + w * 0.2, by); ctx.lineTo(cx + w * 0.2, by - 14); ctx.stroke();
      if (Math.sin(t * 4 + seed) > 0.2) glowRect(ctx, cx + w * 0.2 - 1.5, by - 16, 3, 3, '#ff5a6e', 1);
    }
    if (lvl >= 4) {
      const bw = w * 0.7, bh = 9;
      const bg = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
      bg.addColorStop(0, color); bg.addColorStop(1, '#ff6fcf');
      ctx.save();
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 2 + seed);
      ctx.shadowColor = color; ctx.shadowBlur = 12;
      ctx.fillStyle = bg;
      ctx.fillRect(cx - bw / 2 - w * 0.1, by - bh - 4, bw, bh);
      ctx.restore();
    }
    if (lvl >= 5) {
      const a = Math.sin(t * 0.6 + seed) * 0.5 - Math.PI / 2;
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, by);
      ctx.lineTo(cx + Math.cos(a - 0.08) * 200, by + Math.sin(a - 0.08) * 200);
      ctx.lineTo(cx + Math.cos(a + 0.08) * 200, by + Math.sin(a + 0.08) * 200);
      ctx.fill();
      ctx.restore();
    }
    if (lvl >= 6) {
      ctx.save();
      ctx.strokeStyle = rgba(color, 0.5 + 0.4 * Math.sin(t * 3));
      ctx.shadowColor = color; ctx.shadowBlur = 10;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, by + h * 0.25, w * 0.75, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  },

  drawStalls(cx, pw, ground, lvl, color, seed) {
    const { ctx, t } = this;
    if (lvl >= 5) this.drawTower(cx, pw, ground, lvl - 3, color, { height: 0.35 }, seed);
    const count = Math.min(lvl, 4);
    const total = pw * 0.9;
    const sw = total / count - 2;
    for (let i = 0; i < count; i++) {
      const x = cx - total / 2 + i * (sw + 2);
      ctx.fillStyle = '#20284d';
      ctx.fillRect(x, ground - 10, sw, 10);
      ctx.fillStyle = rgba(color, 0.8);
      ctx.fillRect(x, ground - 10, sw, 1.5);
      ctx.fillStyle = 'rgba(200,210,240,0.4)';
      ctx.fillRect(x + 1, ground - 22, 1, 12);
      ctx.fillRect(x + sw - 2, ground - 22, 1, 12);
      for (let s = 0; s < sw; s += 4) {
        ctx.fillStyle = (s / 4) % 2 ? '#e8edff' : color;
        ctx.fillRect(x + s, ground - 25, Math.min(4, sw - s), 4);
      }
      for (let p = 0; p < 2; p++) {
        const ph = (t * 0.6 + p * 0.5 + i * 0.3) % 1;
        ctx.fillStyle = `rgba(230,235,255,${0.25 * (1 - ph)})`;
        ctx.beginPath();
        ctx.arc(x + sw / 2 + Math.sin(ph * 6 + i) * 2, ground - 12 - ph * 16, 1.5 + ph * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (lvl >= 3) {
      for (let i = 0; i < 8; i++) {
        const lx = cx - total / 2 + (i + 0.5) * (total / 8);
        const ly = ground - 32 + Math.sin((i / 7) * Math.PI) * 4;
        glowRect(ctx, lx - 1.5, ly, 3, 3, i % 2 ? '#ff6fcf' : color, 0.6 + 0.4 * Math.sin(t * 2 + i));
      }
    }
    if (lvl >= 4) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.shadowColor = color; ctx.shadowBlur = 8;
      ctx.font = '800 8px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = hash(seed + Math.floor(t * 4)) < 0.06 ? 0.3 : 1;
      ctx.fillText('NOODLES', cx, ground - 40);
      ctx.restore();
    }
  },

  drawDome(cx, pw, ground, lvl, color) {
    const { ctx, t } = this;
    const r = Math.min(pw * 0.46, pw * 0.18 + lvl * pw * 0.05);
    if (lvl >= 3) {
      ctx.fillStyle = '#1a2142';
      ctx.fillRect(cx + r * 0.7, ground - r * 1.3, 6, r * 1.3);
      ctx.strokeStyle = rgba(color, 0.5);
      ctx.strokeRect(cx + r * 0.7 + 0.5, ground - r * 1.3 + 0.5, 5, r * 1.3);
    }
    const g = ctx.createRadialGradient(cx - r * 0.3, ground - r * 0.7, 2, cx, ground, r);
    g.addColorStop(0, rgba(color, 0.35)); g.addColorStop(1, '#141a36');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, ground, r, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = rgba(color, 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, ground, r, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = rgba(color, 0.25);
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.ellipse(cx, ground, r * (i / 4), r, 0, Math.PI, 0); ctx.stroke();
    }
    const ph = (t * 0.4) % 1;
    ctx.fillStyle = rgba(color, 0.25 * (1 - ph));
    const y = ground - ph * r, half = Math.sqrt(Math.max(0, r * r - (ground - y) ** 2));
    ctx.fillRect(cx - half, y, half * 2, 1.5);
    if (lvl >= 4) glowRect(ctx, cx - 1.5, ground - r - 8, 3, 3, color, 0.5 + 0.5 * Math.sin(t * 3));
  },

  /** Wind turbine (the Outback teaser now; the Mega Wind Farm in step 6). */
  drawTurbine(x, base, h, angle, alpha) {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#e8edff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base - h); ctx.stroke();
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = angle + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(x, base - h);
      ctx.lineTo(x + Math.cos(a) * h * 0.45, base - h + Math.sin(a) * h * 0.45);
      ctx.stroke();
    }
    glowRect(ctx, x - 1.5, base - h - 1.5, 3, 3, '#ff5a6e', Math.sin(this.t * 3) > 0 ? 1 : 0.3);
    ctx.restore();
  },

  // ---------------------------------------------------------- ambient life
  updateLife(dt, built, ground, districtId) {
    const { ctx, W, H } = this;

    const wantDrones = Math.min(6, built);
    if (this.drones.length < wantDrones && Math.random() < dt * 0.8) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.drones.push({
        x: dir > 0 ? -10 : W + 10, y: 10 + Math.random() * H * 0.3,
        vx: dir * (18 + Math.random() * 30), c: ['#52e0f0', '#ff6fcf', '#ffc76b'][Math.floor(Math.random() * 3)],
      });
    }
    this.drones = this.drones.filter((d) => d.x > -20 && d.x < W + 20);
    for (const d of this.drones) {
      d.x += d.vx * dt;
      ctx.fillStyle = 'rgba(200, 210, 240, 0.8)';
      ctx.fillRect(d.x - 4, d.y, 8, 2);
      ctx.fillStyle = rgba(d.c, 0.25);
      ctx.fillRect(d.vx > 0 ? d.x - 16 : d.x + 4, d.y + 0.5, 12, 1);
      if (Math.sin(this.t * 10 + d.y) > 0) glowRect(ctx, d.x - 1, d.y + 2, 2, 2, d.c, 1);
    }

    // pedestrians: a couple always, more as you build
    const wantWalkers = Math.min(24, 2 + built * 3);
    while (this.walkers.length < wantWalkers) {
      this.walkers.push({
        x: Math.random() * W, lane: Math.random(), vx: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 10),
        c: ['#52e0f0', '#ff6fcf', '#ffc76b', '#a99bff', '#e8edff'][Math.floor(Math.random() * 5)],
      });
    }
    this.walkers.length = wantWalkers;
    for (const w of this.walkers) {
      w.x += w.vx * dt;
      if (w.x < -4) w.x = W + 4;
      if (w.x > W + 4) w.x = -4;
      const y = ground + 4 + w.lane * (H - ground - 14);
      const step = Math.floor(this.t * 6 + w.x) % 2;
      ctx.fillStyle = w.c;
      ctx.fillRect(w.x, y, 2, 2);
      ctx.fillStyle = 'rgba(200, 210, 240, 0.7)';
      ctx.fillRect(w.x - 0.5, y + 2, 3, 3);
      ctx.fillRect(w.x - 0.5 + step, y + 5, 1, 2);
      ctx.fillRect(w.x + 1.5 - step, y + 5, 1, 2);
    }

    if (districtId === 'city') {
      ctx.strokeStyle = 'rgba(160, 200, 255, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const r of this.rain) {
        r.y += dt * r.s * 0.9;
        r.x -= dt * 0.08;
        if (r.y > 1) { r.y = 0; r.x = Math.random() * 1.1; }
        if (r.x < 0) r.x += 1.1;
        const x = r.x * W, y = r.y * H;
        ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 7);
      }
      ctx.stroke();
    }
  },
};

// ---------------------------------------------------------- drawing helpers

/** Deterministic pseudo-random 0..1 from a number (same input -> same output every frame). */
function hash(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function fillGradient(ctx, x, y, w, h, stops) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

function glowRect(ctx, x, y, w, h, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function wave(ctx, W, ground, amp, freq, phase) {
  ctx.beginPath();
  ctx.moveTo(0, ground);
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, ground - amp - Math.sin(x * freq + phase) * amp * 0.6);
  ctx.lineTo(W, ground);
  ctx.fill();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineH;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}
