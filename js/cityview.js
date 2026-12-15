// ============================================================
//  DISTRICT VIEW — the little live scene on the right.
//  A <canvas> drawn every frame from `state`. Each business is
//  a building that grows at each LEVEL breakpoint (see data.js).
//
//  This is the seed of the "walk around your city" layer:
//  it only READS state, exactly like ui.js does.
// ============================================================

const cityView = {
  init(canvas, captionEl, state) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.caption = captionEl;
    this.state = state;
    this.t = 0;
    this.flash = {};      // businessId -> seconds of "level up" glow remaining
    this.drones = [];
    this.walkers = [];
    this.rain = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.6 }));
    this.images = {};

    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();

    events.on('levelup', ({ def }) => (this.flash[def.id] = 1.5));

    // Preload any custom art the player has listed in data.js
    for (const def of BUSINESSES) {
      (def.art || []).forEach((src, i) => {
        const img = new Image();
        img.src = src;
        this.images[`${def.id}-${i + 1}`] = img;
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

  // ---------------------------------------------------------- frame
  draw(dt) {
    const { ctx, W, H, state: s } = this;
    if (!W) return;
    this.t += dt;

    const d = DISTRICTS.find((x) => x.id === s.activeDistrict);
    const defs = BUSINESSES.filter((b) => b.district === d.id);
    const ground = H * 0.8;

    ctx.clearRect(0, 0, W, H);
    this.drawSky(d.id, ground);

    const margin = 8;
    const pw = (W - margin * 2) / defs.length;
    let totalLevel = 0;
    defs.forEach((def, i) => {
      const biz = s.businesses[def.id];
      const lvl = levelOf(biz.owned);
      totalLevel += lvl;
      this.drawPlot(def, biz, Math.min(lvl, 6), margin + i * pw, pw, ground, i);
    });

    this.drawGround(d.id, ground);
    this.updateLife(dt, totalLevel, ground, d.id);

    if (!s.unlocked[d.id]) {
      ctx.fillStyle = 'rgba(10, 12, 24, 0.65)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e8edff';
      ctx.font = '700 18px Rajdhani, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOCKED', W / 2, H / 2 - 4);
      ctx.fillStyle = '#9aa6c8';
      ctx.font = '600 14px Rajdhani, sans-serif';
      ctx.fillText(`Unlock for ${formatCredits(d.unlockCost)}`, W / 2, H / 2 + 16);
    }

    for (const id in this.flash) this.flash[id] = Math.max(0, this.flash[id] - dt);

    const text = `${d.name} · District level ${totalLevel}`;
    if (this.caption.textContent !== text) this.caption.textContent = text;
  },

  // ---------------------------------------------------------- backgrounds
  drawSky(districtId, ground) {
    const { ctx, W, t } = this;

    if (districtId === 'outback') {
      fillGradient(ctx, 0, 0, W, ground, ['#1c1433', '#4a2440', '#8a4a4a']);
      // synthwave sun
      const sx = W * 0.32, sy = ground - 10, r = W * 0.17;
      const g = ctx.createLinearGradient(0, sy - r, 0, sy + r);
      g.addColorStop(0, '#ffd27a'); g.addColorStop(1, '#ff6fcf');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6a3646';
      for (let i = 0; i < 5; i++) ctx.fillRect(sx - r, sy - r * 0.1 + i * (r * 0.22), r * 2, 2 + i);
      // dunes
      ctx.fillStyle = '#3a1f30';
      wave(ctx, W, ground, 18, 0.02, 0);
      ctx.fillStyle = '#2a1726';
      wave(ctx, W, ground, 10, 0.035, 2);
      return;
    }

    if (districtId === 'space') {
      fillGradient(ctx, 0, 0, W, ground, ['#04050d', '#0d0f26', '#1b1540']);
      for (let i = 0; i < 70; i++) {
        const x = hash(i * 3.1) * W, y = hash(i * 7.7) * ground * 0.95;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.5 + hash(i)) + i));
        ctx.fillStyle = `rgba(230, 235, 255, ${tw * 0.8})`;
        ctx.fillRect(x, y, hash(i * 1.3) > 0.85 ? 2 : 1, hash(i * 1.3) > 0.85 ? 2 : 1);
      }
      // planet
      const px = W * 0.82, py = ground * 0.28, pr = W * 0.12;
      const pg = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, 2, px, py, pr);
      pg.addColorStop(0, '#b9a8ff'); pg.addColorStop(1, '#3a2a7a');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(169, 155, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.35, -0.3, 0, Math.PI * 2); ctx.stroke();
      return;
    }

    // city
    fillGradient(ctx, 0, 0, W, ground, ['#0b1030', '#1d1945', '#3a1d4f']);
    const glow = ctx.createRadialGradient(W * 0.7, ground, 5, W * 0.7, ground, W * 0.7);
    glow.addColorStop(0, 'rgba(255, 111, 207, 0.28)'); glow.addColorStop(1, 'rgba(255, 111, 207, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, ground);
    // distant skyline
    for (let i = 0, x = 0; x < W; i++) {
      const w = 10 + hash(i * 2.3) * 16, h = 20 + hash(i * 5.1) * ground * 0.3;
      ctx.fillStyle = 'rgba(22, 24, 58, 0.75)';
      ctx.fillRect(x, ground - h, w, h);
      ctx.fillStyle = 'rgba(82, 224, 240, 0.1)';
      for (let j = 0; j < 4; j++) if (hash(i * 11 + j) > 0.6) ctx.fillRect(x + 3, ground - h + 6 + j * 10, 2, 3);
      x += w + 2;
    }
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
    // lane markings
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = (-this.t * 20) % 24; x < W; x += 24) ctx.fillRect(x, ground + (H - ground) * 0.6, 12, 1.5);
  },

  // ---------------------------------------------------------- buildings
  drawPlot(def, biz, lvl, x, pw, ground, index) {
    const { ctx } = this;
    const look = def.look || {};
    const color = look.color || '#52e0f0';
    const cx = x + pw / 2;
    const seed = index * 97 + 13;

    if (lvl === 0) {
      // empty lot
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(154, 166, 200, 0.35)';
      ctx.strokeRect(cx - pw * 0.32, ground - 16, pw * 0.64, 16);
      ctx.restore();
      ctx.fillStyle = 'rgba(154, 166, 200, 0.5)';
      ctx.font = '600 9px Rajdhani, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOT', cx, ground - 5);
      return;
    }

    // Custom art from data.js wins over procedural drawing
    const artLevel = def.art ? Math.min(lvl, def.art.length) : 0;
    const img = artLevel && this.images[`${def.id}-${artLevel}`];
    if (img && img.complete && img.naturalWidth) {
      const w = pw * 0.95, h = w * (img.naturalHeight / img.naturalWidth);
      ctx.drawImage(img, cx - w / 2, ground - h, w, h);
    } else if (look.kind === 'stall') {
      this.drawStalls(cx, pw, ground, lvl, color, seed);
    } else if (look.kind === 'dome') {
      this.drawDome(cx, pw, ground, lvl, color);
    } else {
      this.drawTower(cx, pw, ground, lvl, color, look, seed);
    }

    if (biz.manager) this.drawManager(cx - pw * 0.28, ground, color);

    // level-up flash
    const f = this.flash[def.id];
    if (f > 0) {
      const a = f / 1.5;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 20;
      ctx.font = '800 10px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LEVEL UP', cx, ground * 0.18 + a * 12);
      ctx.globalAlpha = a * 0.25;
      ctx.fillRect(x + 2, 0, pw - 4, ground);
      ctx.restore();
    }
  },

  drawTower(cx, pw, ground, lvl, color, look, seed) {
    const { ctx, t } = this;
    const maxH = ground - 28;
    const h = maxH * (look.height || 0.6) * (0.45 + 0.55 * (lvl - 1) / 5);
    const w = pw * (0.6 + 0.035 * lvl);
    const bx = cx - w / 2, by = ground - h;

    // body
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

    // windows: more lights on as the level rises
    const cols = Math.max(2, Math.floor((w - 6) / 7));
    const rows = Math.max(1, Math.floor((h - 16) / 9));
    const lit = 0.2 + lvl * 0.11;
    const offX = bx + (w - cols * 7 + 3) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = hash(seed + r * 31 + c * 7);
        let on = k < lit;
        if (hash(seed + r * 13 + c * 3 + Math.floor(t * 0.7 + k * 10)) < 0.02) on = !on; // flicker
        if (!on) continue;
        ctx.fillStyle = rgba(color, 0.3 + 0.55 * hash(k * 9));
        ctx.fillRect(offX + c * 7, by + 6 + r * 9, 4, 5);
      }
    }

    // door
    ctx.fillStyle = rgba(color, 0.75);
    ctx.fillRect(cx - 3, ground - 9, 6, 9);

    // weapon shop shutters
    if (look.shutters) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 4; i++) ctx.fillRect(bx + 3, ground - 14 + i * 3, w * 0.3, 1);
    }

    // L2+: vertical neon sign
    if (lvl >= 2) {
      const flick = hash(seed + Math.floor(t * 3)) < 0.05 ? 0.3 : 1;
      glowRect(ctx, bx + w - 1, by + 8, 4, Math.min(h * 0.5, 40), color, flick);
    }
    // casino-style chasing lights along the roof
    if (look.marquee && lvl >= 1) {
      const n = Math.floor(w / 5);
      for (let i = 0; i < n; i++) {
        const on = (i + Math.floor(t * 8)) % 3 === 0;
        ctx.fillStyle = on ? '#fff3c4' : rgba(color, 0.4);
        ctx.fillRect(bx + 2 + i * 5, by - 3, 2, 2);
      }
    }
    // L3+: antenna with blinking light
    if (lvl >= 3) {
      ctx.strokeStyle = 'rgba(200, 210, 240, 0.6)';
      ctx.beginPath(); ctx.moveTo(cx + w * 0.2, by); ctx.lineTo(cx + w * 0.2, by - 14); ctx.stroke();
      if (Math.sin(t * 4 + seed) > 0.2) glowRect(ctx, cx + w * 0.2 - 1.5, by - 16, 3, 3, '#ff5a6e', 1);
    }
    // L4+: rooftop billboard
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
    // L5+: sweeping searchlight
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
    // L6+: hologram ring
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
    // L5+: a proper food-court building behind the stalls
    if (lvl >= 5) this.drawTower(cx, pw, ground, lvl - 3, color, { height: 0.35 }, seed);

    const count = Math.min(lvl, 4);
    const total = pw * 0.9;
    const sw = total / count - 2;
    for (let i = 0; i < count; i++) {
      const x = cx - total / 2 + i * (sw + 2);
      // counter
      ctx.fillStyle = '#20284d';
      ctx.fillRect(x, ground - 10, sw, 10);
      ctx.fillStyle = rgba(color, 0.8);
      ctx.fillRect(x, ground - 10, sw, 1.5);
      // posts
      ctx.fillStyle = 'rgba(200,210,240,0.4)';
      ctx.fillRect(x + 1, ground - 22, 1, 12);
      ctx.fillRect(x + sw - 2, ground - 22, 1, 12);
      // striped awning
      for (let s = 0; s < sw; s += 4) {
        ctx.fillStyle = (s / 4) % 2 ? '#e8edff' : color;
        ctx.fillRect(x + s, ground - 25, Math.min(4, sw - s), 4);
      }
      // steam
      for (let p = 0; p < 2; p++) {
        const ph = (t * 0.6 + p * 0.5 + i * 0.3) % 1;
        ctx.fillStyle = `rgba(230,235,255,${0.25 * (1 - ph)})`;
        ctx.beginPath();
        ctx.arc(x + sw / 2 + Math.sin(ph * 6 + i) * 2, ground - 12 - ph * 16, 1.5 + ph * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // L3+: string of lanterns
    if (lvl >= 3) {
      for (let i = 0; i < 8; i++) {
        const lx = cx - total / 2 + (i + 0.5) * (total / 8);
        const ly = ground - 32 + Math.sin((i / 7) * Math.PI) * 4;
        glowRect(ctx, lx - 1.5, ly, 3, 3, i % 2 ? '#ff6fcf' : color, 0.6 + 0.4 * Math.sin(t * 2 + i));
      }
    }
    // L4+: neon "NOODLES" sign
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
    // tanks / pylons at higher levels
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
    // ribs
    ctx.strokeStyle = rgba(color, 0.25);
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.ellipse(cx, ground, r * (i / 4), r, 0, Math.PI, 0); ctx.stroke();
    }
    // light band scanning up
    const ph = (t * 0.4) % 1;
    ctx.fillStyle = rgba(color, 0.25 * (1 - ph));
    const y = ground - ph * r, half = Math.sqrt(Math.max(0, r * r - (ground - y) ** 2));
    ctx.fillRect(cx - half, y, half * 2, 1.5);
    if (lvl >= 4) glowRect(ctx, cx - 1.5, ground - r - 8, 3, 3, color, 0.5 + 0.5 * Math.sin(t * 3));
  },

  drawManager(x, ground, color) {
    const { ctx, t } = this;
    const bob = Math.sin(t * 3) * 0.6;
    ctx.save();
    ctx.shadowColor = '#7ff0b4';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#7ff0b4';
    ctx.beginPath(); ctx.arc(x, ground - 9 + bob, 1.8, 0, Math.PI * 2); ctx.fill(); // head
    ctx.fillRect(x - 1.5, ground - 7 + bob, 3, 5);                                 // body
    ctx.fillRect(x - 1.5, ground - 2, 1, 2);                                        // legs
    ctx.fillRect(x + 0.5, ground - 2, 1, 2);
    ctx.restore();
  },

  // ---------------------------------------------------------- ambient life
  updateLife(dt, totalLevel, ground, districtId) {
    const { ctx, W, H } = this;

    // Drones / shuttles: more as the district grows
    const wantDrones = Math.min(8, Math.ceil(totalLevel / 3));
    if (this.drones.length < wantDrones && Math.random() < dt * 0.8) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.drones.push({
        x: dir > 0 ? -10 : W + 10, y: 10 + Math.random() * ground * 0.45,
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

    // Pedestrians on the street: more as the district grows
    const wantWalkers = Math.min(28, totalLevel * 2);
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
      ctx.fillRect(w.x, y, 2, 2);                       // head
      ctx.fillStyle = 'rgba(200, 210, 240, 0.7)';
      ctx.fillRect(w.x - 0.5, y + 2, 3, 3);             // body
      ctx.fillRect(w.x - 0.5 + step, y + 5, 1, 2);      // legs
      ctx.fillRect(w.x + 1.5 - step, y + 5, 1, 2);
    }

    // Rain, city only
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
