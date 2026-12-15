# Neon City

A cyberpunk idle game where you build a city from the ground up. You start with one food cart, a patch of dirt and zero credits. You buy land, construct buildings (which takes real time, though you can tap to speed it up), and grow a neon city whose buildings feed each other through supply chains.

The long-term plan is a second layer where you can **walk around inside the city you've built**. That's the unique selling point. Right now it's a "Coming soon" card in the sidebar.

> **Work in progress:** the economy is being rebuilt step by step. The full plan and build order are in [CLAUDE.md](CLAUDE.md). The game is currently at **step 1 (foundations)**: food carts, lots and construction.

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

1. **Tap your Food Cart** to sell a bowl of noodles. When the bar fills, you get paid.
2. **Build on empty lots.** Press **+ Build**, then pick a building. Construction takes real time.
3. **Tap a construction site** to speed it up. Being around pays off.
4. You have **one build crew**, so extra builds wait in line.
5. **Buy more lots** as you grow. Each lot holds one building, and the city holds up to 12.
6. Watch your street fill up in the **District View** on the right: empty lots, then scaffolding and cranes, then open businesses.

The game autosaves every 5 seconds to your browser's local storage. Construction keeps going while you're away.

### Dev mode (for testing and recording)

Open the game with `?dev` on the end, for example `http://localhost:5173/?dev`. A red **DEV x1 / x10 / x100** speed toggle appears in the top right. Normal players never see it.

> **Cheat for testing:** press `F12` to open the browser console and type `game.state.credits = 1e6`.

---

## Project layout

```
neon-city/
├── index.html        ← page structure (header, tabs, panels, menus)
├── css/style.css     ← all the visuals: colours, glow, layout
├── js/
│   ├── format.js     ← number formatting (1.23M, 4.5B…) and the ₡ symbol
│   ├── data.js       ← ★ THE GAME'S CONTENT: districts, buildings, prices, timers ★
│   ├── state.js      ← what gets saved / loaded
│   ├── game.js       ← the rules: lots, construction queue, selling, offline progress
│   ├── ui.js         ← draws the state onto the page (lot cards, build menu)
│   ├── cityview.js   ← the animated District View (a <canvas> scene)
│   ├── tutorial.js   ← the first-time guided tour with arrows
│   └── main.js       ← boots the game and runs the loop
├── assets/           ← your art goes here (logo, buildings)
├── CLAUDE.md         ← the design plan and build order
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
  cityView.draw(dt);                    // render again, differently (the canvas)
  requestAnimationFrame(frame);
}
```

This is in [js/main.js](js/main.js). The key rule is to **keep simulation and rendering separate**. [game.js](js/game.js) never touches the page, and the renderers never change game rules. There are already *two* renderers reading the same `state`: the lot cards and the District View canvas. The future "walk around the city" layer will just be a third.

### 2. Fixed steps and delta time

Everything progresses by `dt` (real seconds), not "per frame", so the game runs the same at 30fps or 144fps. `tick()` cuts `dt` into fixed steps of at most 1 second. If you were away for 3 hours, it replays those 3 hours step by step: construction finishes, and the next job in the queue starts, in the right order. That's how offline progress works.

### 3. State is the save file

Everything in `state` ([state.js](js/state.js)) is saved as JSON. If a value isn't in `state`, it's gone on refresh. Derived values (prices, income per second) are *calculated* from state, never stored.

### 4. The economy (where it's heading)

An idle game runs on tension between two curves: **income grows steadily, and costs grow exponentially** (each food cart costs ×1.5 more than the last). Eventually the next copy of something gets too expensive, and you look for the next thing to build. That loop (*earn, build, hit a wall, find the next thing*) is the **core loop**.

The rework adds more kinds of walls, so the decisions get interesting:
- **Time:** construction takes real time, so you choose what your crew builds first.
- **Land:** lots are limited, so you choose what deserves the space.
- **Power, workers and supplies** (coming next): a bar is useless without booze, booze needs a distillery, and everything needs power. Building a city is about clearing bottlenecks.

### 5. Juice

"Juice" is the feedback that makes actions *feel* good: the "−1s" that pops up when you tap a construction site, the swinging crane, the "OPEN!" flash when a building completes. It doesn't change the numbers, but it changes how fun it is. This is where your rendering background will shine.

---

## Your turn: things to make your own

These tasks are sized so you can do them yourself and learn the codebase as you go.

### 🎨 Draw the logo
Save it as **`assets/logo.png`** (square works best, e.g. 256×256). It replaces the "NC" badge automatically, with no code changes.

### 🎨 Draw the buildings for the District View
Each building is drawn in code for now. To swap in your own drawings:
1. Draw one image per level, for example `food-cart-1.png`. Later levels (when upgrades arrive) can have their own images, and missing levels reuse the last one you drew. Transparent PNGs work best, with the building standing on the bottom edge.
2. Save them in `assets/city/`.
3. In [js/data.js](js/data.js), add an `art` list to that building:
   ```js
   art: ['assets/city/food-cart-1.png'],
   ```
Refresh, and your art replaces the drawn building. Buildings without `art` keep the drawn version, so you can do them one at a time.

### ✍️ Rewrite the tour
The tour's text lives in `TUTORIAL_STEPS` at the top of [js/tutorial.js](js/tutorial.js). Each step has a `title`, some `text`, and a `target`: the part of the page the arrow points at.

### ⚖️ Tune the numbers
Everything is in [js/data.js](js/data.js): how much a cart earns, how long it takes to build, how fast prices grow, the cost of land, and how much each tap speeds up construction (`CONSTRUCTION`). Play for 10 minutes with `?dev` and see what feels right. Tuning is real game design work.

### 🎛️ Restyle it
All colours are CSS variables at the top of [style.css](css/style.css) (`--cyan`, `--magenta`, `--bg`…). Change one and everything follows.

---

## Roadmap

The full, ordered plan is in [CLAUDE.md](CLAUDE.md). In short:

- [x] **Step 1: Foundations:** lots, construction, the build queue, the District View street
- [ ] Detail pages, upgrades and managers (the Food Cart becomes a Noodle Stand; tap a building to zoom in)
- [ ] The city map: downtown, residential, industrial, backstreets and outskirts, with a derelict ruin to restore for every building
- [ ] Workers and apartments
- [ ] Power: the Street Generator, then the **Mega Wind Farm** in the Outback
- [ ] Supply chains: Hydro-Farm → ingredients → food; Distillery → booze → Chrome Bar
- [ ] Interior art: see inside every building
- [ ] Tapering offline earnings, the Warehouse, and the Accountant
- [ ] Reputation and Heat: Back-Alley Arms, security, raids
- [ ] Power Station, Holo-Casino, Orbital Ring
- [ ] Later: your home (the "gaff"), district decay, active quests ("Rescue Vex")
- [ ] **Explore the City (the USP):** walk around the city you built

---

## Troubleshooting

- **Something looks broken?** Press `F12` and check the **Console** tab for red errors.
- **Want a fresh start?** Use the **Reset** button (top right).
- **Edits not showing?** Hard-refresh with `Ctrl+F5`, or use `npm start`, which disables caching.
- **Fonts look plain?** The Orbitron and Rajdhani fonts load from Google Fonts. Offline, it falls back to Segoe UI, which is fine.
