# Neon City: notes for Claude

A cyberpunk idle game in plain HTML/CSS/JS. There are no dependencies and no build step. It runs from `index.html` or `npm start`.

## Conventions

- **The simulation and the drawing stay separate.** `game.js` holds the rules and never touches the page. `ui.js`, `cityview.js` and `interior.js` only *read* state; they change it only by calling action functions in `game.js`. The future "walk around the city" layer will be just another renderer.
- **Content lives in data files.** All numbers and names go in `js/data.js`, and the city layout goes in `js/map.js` (from step 3), never in the logic. The owner is new to game design and edits these files directly, so keep them readable and commented.
- **Classic `<script>` tags, not ES modules**, so double-clicking `index.html` works. Top-level `const`s are *not* on `window`; only `window.game` is exposed.
- **Everything saved lives in `state`.** Derived values (rates, prices) are calculated, never stored. View-only things (the selected building, the camera) live in `ui`/`cityView`, not in `state`.
- **The owner draws their own art.** Keep the hooks in place: `assets/logo.png`, the per-level `art: [...]` lists, `assets/city/`, `assets/interiors/`, and (from step 3) the map background and per-plot art in `map.js`.
- **Dev mode:** open with `?dev` (e.g. `index.html?dev`) to show the x1/x10/x100 speed toggle, for testing and recording. It must never appear for normal players.
- **Checking work:** test the logic headlessly with Node and `vm`, and look at the page with headless Edge screenshots. Delete any temporary preview files afterwards.
- **Commits:** one commit per build step. End messages with the Co-Authored-By line. The git account `Suicune13-bot` is the owner's. Push to `origin main` only when asked.

---

## Plan: Economy rework v2 ("build the city from the ground up")

**Status:** step 1 done. Step 2 in progress.

**Decisions made:**
- Keep tapping as the early loop. Wipe v1 saves, with no legacy bonus.
- **One of everything:** every core building type has its own dedicated plot from the start, shown as a **derelict ruin** until you restore it. Each zone also has a few **spare lots**, which you buy, for duplicates.
- **A designed city map in zones**, not a straight row of lots. The layout lives in its own data file.
- **Drill-in visuals:** tapping a building zooms the District View to it. Its **detail page** shows the interior (a placeholder until step 6).
- **Managers** unlock per business at **level 5** and run it automatically, alongside the worker system.

### Goals
1. **Start from nothing:** a food cart in a city of ruins.
2. **A connected city, not a list:** buildings feed each other through supply chains.
3. **Several resources** create interesting bottlenecks.
4. **Being logged in matters, but being away is never punished.** Timers are short early and long only late. The player can speed things up actively. Offline earnings taper gently.
5. **Every building feels like a place:** zoom in to it, open it up, and see inside, busier as it grows.

### Resources

| Resource | Kind | Behaviour |
|---|---|---|
| **₡ Credits** | stockpile | Earned by selling to customers. Spent on restoring buildings, upgrades, lots and managers. |
| **⚡ Power** | capacity | Generators supply power and buildings draw it. If demand is higher than supply, *every* building slows down by the same proportion (a brownout). Power is never stockpiled. |
| **👥 Workers** | capacity | Apartments house workers. Each building has staff slots, and the **staffing ratio sets its speed**: an understaffed building runs slower. Small starter buildings (the Food Cart) need no staff. Workers can also be assigned to **build crews**. |
| **📦 Supplies** | stockpiles | Ingredients, Booze, Scrap and Parts. Producers fill storage and consumers draw from it. Storage has a cap, which warehouses raise. |
| **★ Reputation / 🔥 Heat** | meters | Legit venues raise Reputation, which multiplies customer income. Shady venues and polluting power raise Heat. High Heat triggers raids. Heat slowly falls back down, and Security reduces it. |

### Managers vs workers (two separate jobs)
- **A manager decides *whether* a business runs by itself.** Every business has one manager slot. It unlocks at **level 5**, and you hire into it with credits. A managed business never needs tapping, including while you're away.
- **Workers decide *how fast* it runs** (from step 4), via the efficiency rule below.
- **Special staff:** unique managers earned from active quests, each with a perk. The first is **Vex**, the Chrome Bar's manager, from the quest "Rescue Vex".

### Key design rules
- **Never deadlock.** Every consumer can fall back to the **street market**, buying its input with credits at a steep markup. A broken chain is slow and expensive, but never stuck.
- **Efficiency = min(power ratio, staffing ratio, input availability).** It scales cycle speed. Each building shows its bottleneck in plain words.
- **Dedicated plots and spare lots:** every core building has its own ruin plot to **restore**, and each zone has a few spare lots for duplicates.
- **Upgrades are the main growth path.** Each building levels up in place, and every upgrade takes real time.
- **Construction, restoration and upgrades share the build crew queue, and the player can speed them up:**
  - **Tap** a site to knock time off (each tap removes max(1 s, 2% of the total)).
  - **Crews:** the queue starts with one crew. Assigning workers to crews (from step 4) speeds builds up, and extra crews let you build in parallel.
  - Construction timers keep running at full speed while offline. A building keeps trading while it's being upgraded.

### The city map (`js/map.js`, from step 3)
- A hand-designed map of the city, seen from a slight angle. Buildings are drawn back to front by depth, with roads between the zones.
- **Zones** (each with a couple of spare lots):
  - **Downtown strip:** the Chrome Bar with the **food stand outside it**, the Holo-Casino nearby, and the Security Office.
  - **Residential side:** Capsule Apartments and a rooftop Hydro-Farm.
  - **Industrial edge:** Scrap Yard, Fab Workshop, Street Generator, Distillery, Warehouse, and later the Power Station.
  - **Backstreets:** Back-Alley Arms.
  - **Outskirts road:** leads off the map to **the Outback**.
- `map.js` holds, as plain editable data: the zones (name, colour, area), the roads, and every plot (position, zone, its dedicated building or `null` for a spare lot). It also has optional art hooks: a full **background image** and per-plot images. The owner can rearrange the city by editing coordinates.

### Drill-in visuals
- **Tapping a building** (its card or the building itself on the map) **zooms the District View** to it with a smooth camera move and highlights it. Tapping empty space zooms back out.
- **Its detail page** (the "Manage" button, or tapping a selected building again) replaces the lot grid. It shows:
  - the **interior** view (a placeholder until step 6)
  - sell controls and stats
  - the **upgrade** panel (next level's gains, cost and time; tap to speed up)
  - the **manager slot** (locked until level 5)
  - a **level ladder** of upcoming rewards
- From step 6, interiors are real scenes. Staff and customers increase with level and efficiency, a brownout visibly slows them, and `assets/interiors/` holds the art hooks.

### Pacing
- **Little hard time-gating.** Early timers last seconds to minutes. Hours appear only in the late game. Days of progression come from the length of the upgrade ladders and the cost curves, *not* from waiting on timers.
- Upgrade times grow about ×1.4 per level, and upgrade costs about ×1.55.
- Every 10 levels doubles a building's revenue.
- **Offline earnings use a soft cap and never drop to zero:**
  - Full rate for the first window (**8 h**), then **½ rate** for the next 8 h, then **¼**, halving every 8 h down to a **5 % floor**.
  - The full-rate window grows to **12 h** with a Warehouse and **16 h** with the **Accountant** upgrade.
  - The welcome-back report shows the breakdown.

### Power
- **City:** a small **Street Generator** to start. It's cheap, weak, and burns credits as upkeep.
- **The Outback** (step 8) has the **Mega Wind Farm** as its headline building. It visibly grows from one turbine to a row and then to a whole spinning field, and it sends power to the city along the outskirts road. This is the **main path for upgrading power**.
- **Late game:** a **Power Station** gives a lot of power, but it adds Heat and pollution.

### Buildings and how they connect

```
  ⚡ Street Generator (city) ─┐
  ⚡ Mega Wind Farm (Outback) ─┼── power ──► (everything)
  ⚡ Power Station (late, +🔥) ┘
  👥 Apartments ── workers ──► (everything, and build crews)

  Hydro-Farm ──ingredients──► Food Cart ⇒ Noodle Stand ──► ₡  (+★)
       └──────ingredients──► Distillery ──booze──► Chrome Bar ──► ₡  (+★)

  Scrap Yard ──scrap──► Fab Workshop ──parts──► Back-Alley Arms ──► ₡  (+🔥)
                                   └──parts──► restoring big buildings

  Holo-Casino (uses a lot of power) ──► ₡ × Reputation  (+🔥)
  Security Office ──► 🔥 goes down
  Warehouse ──► 📦 storage cap goes up and the offline window grows to 12 h
```

| Building | Zone | Inputs | ⚡ | 👥 | Output | Restore time |
|---|---|---|---|---|---|---|
| Food Cart ⇒ Noodle Stand (Lv 3) | Downtown (outside the bar) | Ingredients (market at first) | 0 | 0 | ₡, +★ | starts working |
| Street Generator | Industrial | ₡ upkeep | — | 1 | +⚡ (small) | 30 s |
| Capsule Apartments | Residential | — | 2 | — | +👥, a little rent | 1 min |
| Hydro-Farm | Residential | — | 3 | 2 | Ingredients | 2 min |
| Wind Turbine *(each one grows the farm)* | Outback | — | — | 1 | +⚡ (large) | 5 min, growing |
| Warehouse | Industrial | — | 1 | 1 | +📦 cap, 12 h offline window | 5 min |
| Distillery | Industrial | Ingredients | 4 | 2 | Booze | 8 min |
| Chrome Bar | Downtown | Booze | 3 | 3 | ₡, +★ | 15 min |
| Scrap Yard | Industrial | — | 1 | 3 | Scrap | 15 min |
| Security Office | Downtown | — | 2 | 3 | −🔥 | 20 min |
| Fab Workshop | Industrial | Scrap | 5 | 2 | Parts | 30 min |
| Back-Alley Arms | Backstreets | Parts | 2 | 2 | ₡, +🔥 | 45 min |
| Power Station | Industrial | ₡ upkeep | — | 4 | +⚡ (huge), +🔥 | 2 h |
| Holo-Casino | Downtown | — | 10 | 6 | ₡ × ★, +🔥 | 3 h |

### Technical approach
- **Fixed-timestep simulation:** `tick()` advances in steps of at most 1 s, processing producers before consumers.
- **Offline catch-up** replays the same simulation, in coarser steps once there are chains. The offline soft cap scales *earnings* only; construction runs at full speed.
- **Saves:** v2 uses the key `neon-city-save-v2`. Step 3 changes lots into map plots, so it bumps the save to v3 and wipes older saves.
- **`npm run sim`** (step 9) is a headless greedy player that runs 72 simulated hours and prints a timeline, for tuning pacing.

### Build order (each step playable, then committed)
1. ✅ **Foundations:** save v2, lots, a construction queue with real timers and tap-to-speed-up, the build menu, the two-row District View, and the dev speed toggle.
2. **Detail page, upgrades and managers:**
   - the business **detail page** (interior placeholder, stats, sell, upgrade panel, manager slot, level ladder)
   - **timed upgrades** through the crew queue (tap to speed up), with the Food Cart becoming the **Noodle Stand at Lv 3**
   - the **manager slot at Lv 5**, which runs the business automatically
   - **drill-in zoom** on the District View: tap a building to zoom to it, tap it again for its page
3. **The city map:**
   - `js/map.js` with zones, roads and plots
   - a **derelict ruin plot for every core building**, where **Restore** replaces "Build"
   - spare lots per zone, and the outskirts road to the Outback
   - the zoom camera carried over to the map
   - save v3
4. **Workers:** Capsule Apartments, staff slots and the staffing ratio, and workers assigned to build crews.
5. **City power:** the Street Generator, the brownout rule, and Power and Workers bars in the top bar.
6. **Interior art:** real interior scenes on the detail page (Noodle Stand first), getting busier with level and efficiency, with `assets/interiors/` hooks.
7. **First supply chain:** the Hydro-Farm, Ingredients, storage caps, the street-market fallback and bottleneck labels.
8. **The Outback opens:** the **Mega Wind Farm** (one turbine, then a row, then a field) and the power line along the outskirts road.
9. **Offline and pacing:** the soft offline cap and welcome-back report, the Warehouse (12 h) and the Accountant upgrade (16 h), `npm run sim`, and a pacing pass.
10. **Booze chain:** restore the Distillery and the Chrome Bar.
11. **Reputation and Heat:** Scrap to Workshop to Parts to Arms, Security, raids, and Parts as a restoration cost.
12. **Late power and luxury:** the Power Station (+🔥 pollution) and the Holo-Casino.
13. **Orbital Ring.**

### Future steps (after 13, order to be decided)
- **The player's home (the "gaff"):** placed on any spare lot. It buffs nearby buildings (plots within range get bonuses), and it's where the Explore layer starts.
- **District stability and decay:** a neglected district builds up unrest, leading to blackouts and gangs moving in, with slowdowns and events to deal with. It **never wipes the player's progress**, and there's always a way back.
- **Short active quests:** tap- and swipe-based, phone-friendly, a minute or two each. They unlock **special staff** (unique managers with perks). The first one is **"Rescue Vex"**, which unlocks Vex as the Chrome Bar's manager.
