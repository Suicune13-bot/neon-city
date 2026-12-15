# Neon City

A cyberpunk idle game. You build up a city's businesses (noodle stands, bars, apartment complexes, casinos, a back-alley weapons dealer), earn **credits**, hire managers to automate everything, and expand out to the Outback and up into orbit. Close the tab, come back later, and your managers will have kept earning.

The long-term plan is a second layer where you can **walk around inside the city you've built**. That's the unique selling point. Right now it's a "Coming soon" card in the sidebar.

---

## Play it (30 seconds)

**Option A: just open it.** Double-click `index.html`. That's it.

**Option B: run the local server** (better once you start editing, because it never caches old files):

```bash
npm start
```

That opens http://localhost:5173 in your browser. Press `Ctrl+C` in the terminal to stop it. There's nothing to `npm install`, because the project has zero dependencies.

### How to play

On your first visit a **guided tour** points out each part of the screen with arrows. You can replay it any time with the **Guide** button.

1. **Buy** a Synth-Noodle Stand.
2. **Tap its icon** (or its progress bar) to run one cycle. When the bar fills, you get paid.
3. Keep buying. More units means more credits per cycle.
4. **Hire a manager** (₡100 for the noodle stand) and that business runs on its own forever, including while the game is closed (up to 8 hours of offline earnings).
5. Businesses **level up** at **10 / 25 / 50 / 100…** owned (the pink `Lv` badge). Each level makes its building in the **District View** (the live scene on the right) bigger and brighter. From 25 onwards, each level also **doubles its speed**.
6. Save up **₡250K** to unlock **The Outback**, then **₡50M** for the **Orbital Ring**.

Use `x1 / x10 / x100 / MAX` in the top right to buy in bulk. The game autosaves every 5 seconds to your browser's local storage.

> **Cheat for testing:** press `F12` to open the browser console and type `game.state.credits = 1e9`.

---

## Project layout

```
neon-city/
├── index.html        ← page structure (header, tabs, panels)
├── css/style.css     ← all the visuals: colours, glow, layout
├── js/
│   ├── format.js     ← number formatting (1.23M, 4.5B…) and the ₡ symbol
│   ├── data.js       ← ★ THE GAME'S CONTENT: districts, businesses, prices ★
│   ├── state.js      ← what gets saved / loaded
│   ├── game.js       ← the rules: buying, ticking, managers, offline earnings
│   ├── ui.js         ← draws the state onto the page
│   ├── cityview.js   ← the animated District View (a <canvas> scene)
│   ├── tutorial.js   ← the first-time guided tour with arrows
│   └── main.js       ← boots the game and runs the loop
├── assets/           ← your art goes here (logo, icons)
└── server.js         ← tiny optional dev server for `npm start`
```

There's no framework and no build step: plain HTML, CSS and JavaScript. Edit a file, refresh the browser, and you see the change.

---

## Game design 101, for someone who already knows rendering

You already know the most important structure, because a game is a render loop with a simulation bolted on.

### 1. The loop: update, then render

```js
function frame(now) {
  const dt = (now - lastTime) / 1000;  // seconds since last frame
  tick(state, dt);                      // simulate: advance the world by dt
  ui.update();                          // render: draw the world as it is now
  requestAnimationFrame(frame);
}
```

This is in [js/main.js](js/main.js). The key rule is to **keep simulation and rendering separate**. [game.js](js/game.js) never touches the page, and [ui.js](js/ui.js) never changes game rules. When you later build the "walk around the city" layer, it'll be a *second renderer* reading the same `state`. That's why the split matters now.

### 2. Delta time

Everything progresses by `dt` (real seconds), not "per frame". That means the game runs the same at 30fps or 144fps. It also means that if the tab was hidden for 10 minutes, the next `dt` is 600 and the economy catches up in one step. Offline earnings use the same idea, applied to time between sessions.

### 3. State is the save file

Everything in `state` ([state.js](js/state.js)) is saved as JSON. If a value isn't in `state`, it's gone on refresh. Derived values (income per second, next price) are *calculated* from state, never stored.

### 4. The idle economy (why the numbers are what they are)

An idle game works because of tension between two curves:

| | Grows… | Example |
|---|---|---|
| **Income** | linearly with how many you own | 10 stands = 10× the cash |
| **Cost** | exponentially (`baseCost × growth^owned`) | each stand costs 7% more than the last |

Because cost outruns income, every business eventually gets "expensive", and the player moves on to the next tier. **Milestones** (speed x2 at 25, 50, 100…) and **new districts** give the player reasons to keep going. That cycle (*earn, buy, hit a wall, find the next thing*) is the **core loop**. Most idle-game design is tuning those walls so they arrive at satisfying moments.

Rules of thumb used in [data.js](js/data.js):
- Each tier costs roughly **10–15× the previous** and pays back its cost in a similar number of cycles.
- Slower businesses pay more per cycle, so they feel weighty.
- Managers cost about **25–100× the business's base price**: an early, very satisfying goal.

### 5. Juice

"Juice" is the feedback that makes actions *feel* good: the glowing progress bar, the pulsing icon when a business is waiting for a tap, the toast popup when you hit a milestone. It doesn't change the numbers, but it changes how fun it is. This is where your rendering background will shine.

---

## Your turn: things to make your own

These tasks are sized so you can do them yourself and learn the codebase as you go.

### 🎨 Draw the logo
Save it as **`assets/logo.png`** (square works best, e.g. 256×256). It replaces the "NC" badge automatically, with no code changes.

### 🎨 Draw the buildings for the District View
Each business is drawn in code for now, and it grows at each level. To swap in your own drawings:
1. Draw one image per level, for example `bar-1.png` (a tiny dive bar) up to `bar-6.png` (a neon tower). You don't need all six: missing later levels reuse the last one you drew. Transparent PNGs work best, with the building standing on the bottom edge.
2. Save them in `assets/city/`.
3. In [js/data.js](js/data.js), add an `art` list to that business:
   ```js
   art: ['assets/city/bar-1.png', 'assets/city/bar-2.png', 'assets/city/bar-3.png'],
   ```
Refresh, and your art replaces the drawn building. Businesses without `art` keep the drawn version, so you can do them one at a time.

### ✍️ Rewrite the tour
The tour's text lives in `TUTORIAL_STEPS` at the top of [js/tutorial.js](js/tutorial.js). Each step has a `title`, some `text`, and a `target`: the part of the page the arrow points at.

### 🎨 Draw business icons
The icons are emoji placeholders right now. To use your own art:
1. Save images to `assets/icons/`, e.g. `assets/icons/food-stand.png`.
2. In [js/ui.js](js/ui.js), find `<span class="glyph">${def.icon}</span>` and change it to
   `<img class="glyph" src="assets/icons/${def.id}.png" alt="">`.
3. In [css/style.css](css/style.css), add `.glyph { width: 56px; height: 56px; }`.

### 🏗️ Add a new business (5 minutes, no logic needed)
Open [js/data.js](js/data.js), copy any block in `BUSINESSES`, and give it a new `id`, `name`, `icon` and numbers. Set `district: 'city'` to put it in the city. Refresh. Done. Ideas: a cyber-clinic, a holo-arcade, a black-market ripperdoc, a drone delivery hub.

### 🏙️ Add a new district
Add an entry to `DISTRICTS` in [data.js](js/data.js), with an `accent` of `cyan`, `amber` or `violet`. Or invent a new colour by adding a `body[data-accent='yourcolour']` rule in the CSS. Then give it some businesses.

### 🎛️ Restyle it
All colours are CSS variables at the top of [style.css](css/style.css) (`--cyan`, `--magenta`, `--bg`…). Change one and everything follows.

### ⚖️ Rebalance it
Play for 10 minutes. Is anything too slow or too fast? Change the numbers in `data.js`. Tuning is real game design work, and it's most of the job in idle games.

---

## Roadmap ideas

Roughly in the order they'd make sense:

- [ ] **Weapons shop**: the Back-Alley Arms vendor already earns credits. When the Explore layer arrives, it becomes a real shop where you buy gear for your character
- [ ] **Upgrades**: one-off purchases like "Neon Signs: Chrome Bar earns x3"
- [ ] **Prestige / "Rebuild the City"**: reset for a permanent multiplier (the classic idle-game long-term hook)
- [ ] **Random events**: "Corp raid! Casinos closed for 60s" / "Festival night: food stands x5"
- [ ] **Sound**: subtle synth blips on purchases
- [ ] **Explore the City (the USP)**: a top-down or isometric view of your city, drawn with `<canvas>`, where the buildings you own actually appear and you can walk between them and do things. This will reuse the same `state`, just drawn differently.
- [ ] **Logo, icons and art pass**

---

## Troubleshooting

- **Something looks broken?** Press `F12` and check the **Console** tab for red errors.
- **Want a fresh start?** Use the **Reset** button (top right).
- **Edits not showing?** Hard-refresh with `Ctrl+F5`, or use `npm start`, which disables caching.
- **Fonts look plain?** The Orbitron and Rajdhani fonts load from Google Fonts. Offline, it falls back to Segoe UI, which is fine.
