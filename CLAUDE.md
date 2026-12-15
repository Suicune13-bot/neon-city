# Neon City: notes for Claude

A cyberpunk idle game in plain HTML/CSS/JS. There are no dependencies and no build step. It runs from `index.html` or `npm start`.

## Conventions

- **The simulation and the drawing stay separate.** `game.js` holds the rules and never touches the page. `ui.js`, `cityview.js` and the future interior views only *read* state. The future "walk around the city" layer will be just another renderer.
- **Content lives in `js/data.js`.** All numbers and names go there, never in the logic. The owner is new to game design and edits this file directly, so keep it readable and commented.
- **Classic `<script>` tags, not ES modules**, so double-clicking `index.html` works. Top-level `const`s are *not* on `window`; only `window.game` is exposed.
- **Everything saved lives in `state`.** Derived values (rates, prices) are calculated, never stored.
- **The owner draws their own art.** Keep the hooks in place: `assets/logo.png`, the per-level `art: [...]` lists in data.js, and `assets/city/`.
- **Dev mode:** open with `?dev` (e.g. `index.html?dev`) to show the x1/x10/x100 speed toggle, for testing and recording. It must never appear for normal players.
- **Checking work:** test the logic headlessly with Node and `vm`, and look at the page with headless Edge screenshots. Delete any temporary preview files afterwards.
- **Commits:** one commit per build step. End messages with the Co-Authored-By line. The git account `Suicune13-bot` is the owner's. Push to `origin main` only when asked.

---

## Plan: Economy rework v2 ("build the city from the ground up")

**Status:** step 1 done. Next up: step 2 (upgrades). Decisions made: keep tapping as the early loop, allow several copies of a building type (one building per lot), wipe v1 saves with no legacy bonus.

### Goals
1. **Start from nothing:** a food cart and one empty lot.
2. **A connected city, not a list:** buildings feed each other through supply chains.
3. **Several resources** create interesting bottlenecks.
4. **Being logged in matters, but being away is never punished.** Timers are short early and long only late. The player can speed things up actively. Offline earnings taper gently.
5. **Tapping a building** switches the side panel to its **interior**, which gets busier as the building is upgraded.

### Resources

| Resource | Kind | Behaviour |
|---|---|---|
| **₡ Credits** | stockpile | Earned by selling to customers. Spent on construction, upgrades and lots. |
| **⚡ Power** | capacity | Generators supply power and buildings draw it. If demand is higher than supply, *every* building slows down by the same proportion (a brownout). Power is never stockpiled. |
| **👥 Workers** | capacity | Apartments house workers. Each building needs staff to run, and a fully staffed building runs itself; without staff you tap it. Workers can also be assigned to build crews. **Workers replace v1 managers.** |
| **📦 Supplies** | stockpiles | Ingredients, Booze, Scrap and Parts. Producers fill storage and consumers draw from it. Storage has a cap, which warehouses raise. |
| **★ Reputation / 🔥 Heat** | meters | Legit venues raise Reputation, which multiplies customer income. Shady venues and polluting power raise Heat. High Heat triggers raids. Heat slowly falls back down, and Security reduces it. |

### Key design rules
- **Never deadlock.** Every consumer can fall back to the **street market**, buying its input with credits at a steep markup. A broken chain is slow and expensive, but never stuck.
- **Efficiency = min(power ratio, staffing ratio, input availability).** Each building shows its bottleneck in plain words.
- **Lots are the expansion lever.** You buy land as you grow. Each lot holds one building, and copies of the same type are allowed.
- **Construction and upgrades take real time, and the player can speed them up:**
  - **Tap** a construction site to knock time off (each tap removes max(1 s, 2% of the total)).
  - **Crews:** the build queue starts with one crew. Assigning workers to crews (from step 3) speeds builds up, and extra crews let you build in parallel.
  - Construction timers keep running at full speed while offline.

### Pacing
- **Little hard time-gating.** Early timers last seconds to minutes. Hours appear only in the late game. Days of progression come from the length of the upgrade ladder and the cost curves, *not* from waiting on timers.
- Upgrade times grow about ×1.4 per level.
- **Offline earnings use a soft cap and never drop to zero:**
  - Full rate for the first window (**8 h**), then **½ rate** for the next 8 h, then **¼**, halving every 8 h down to a **5 % floor**.
  - The full-rate window grows to **12 h** with a Warehouse and **16 h** with the **Accountant** upgrade.
  - The welcome-back report shows the breakdown, for example "8 h at full rate, 3 h at half rate".

### Power
- **City:** a small **Street Generator** to start. It's cheap, weak, and burns credits as upkeep.
- **The Outback opens early** (step 6), and its headline building is the **Mega Wind Farm**. It visibly grows from one turbine to a row and then to a whole spinning field, and it sends power to the city over a power line. This is the **main path for upgrading power**.
- **Late game:** a **Power Station** gives a lot of power, but it adds Heat and pollution, which is a tempting trade-off.

### Starting buildings and how they connect

```
  ⚡ Street Generator (city) ─┐
  ⚡ Mega Wind Farm (Outback) ─┼── power ──► (everything)
  ⚡ Power Station (late, +🔥) ┘
  👥 Apartments ── workers ──► (everything, and build crews)

  Hydro-Farm ──ingredients──► Food Cart ⇒ Noodle Stand ──► ₡  (+★)
       └──────ingredients──► Distillery ──booze──► Chrome Bar ──► ₡  (+★)

  Scrap Yard ──scrap──► Fab Workshop ──parts──► Back-Alley Arms ──► ₡  (+🔥)
                                   └──parts──► construction of big buildings

  Holo-Casino (uses a lot of power) ──► ₡ × Reputation  (+🔥)
  Security Office ──► 🔥 goes down
  Warehouse ──► 📦 storage cap goes up and the offline window grows to 12 h
```

| Building | Inputs | ⚡ | 👥 | Output | Build time |
|---|---|---|---|---|---|
| Food Cart | Ingredients (from the market at first) | 0 | 0 (you tap it) | ₡ | 10 s |
| Street Generator | ₡ upkeep | — | 1 | +⚡ (small) | 30 s |
| Capsule Apartments | — | 2 | — | +👥, a little rent | 1 min |
| Hydro-Farm | — | 3 | 2 | Ingredients | 2 min |
| Noodle Stand *(the cart upgraded)* | Ingredients | 1 | 2 | ₡, +★ | 3 min upgrade |
| Wind Turbine *(Outback; each one grows the farm)* | — | — | 1 | +⚡ (large) | 5 min, growing |
| Warehouse | — | 1 | 1 | +📦 cap, 12 h offline window | 5 min |
| Distillery | Ingredients | 4 | 2 | Booze | 8 min |
| Chrome Bar | Booze | 3 | 3 | ₡, +★ | 15 min |
| Scrap Yard | — | 1 | 3 | Scrap | 15 min |
| Security Office | — | 2 | 3 | −🔥 | 20 min |
| Fab Workshop | Scrap | 5 | 2 | Parts | 30 min |
| Back-Alley Arms | Parts | 2 | 2 | ₡, +🔥 | 45 min |
| Power Station | ₡ upkeep | — | 4 | +⚡ (huge), +🔥 | 2 h |
| Holo-Casino | — | 10 | 6 | ₡ × ★, +🔥 | 3 h |

### Interior view
- Tapping a building swaps the side canvas from the **District View** to that building's **interior**. A back button returns to the district.
- Each interior is a small canvas scene: counter, staff, customers and props. Its number of staff and customers scales with level and efficiency, so a brownout visibly slows it.
- An overlay shows input stock, output rate and the bottleneck.
- Start with the Food Cart/Noodle Stand. The `art` hooks extend to interiors (`assets/interiors/`).

### Technical approach
- **Fixed-timestep simulation:** `tick()` advances in steps of at most 1 s, processing producers before consumers.
- **Offline catch-up** replays the same simulation, in coarser steps once there are chains. The offline soft cap scales *earnings* only; construction runs at full speed.
- **Save v2** uses the key `neon-city-save-v2`. Old v1 saves are deleted on load.
- **`npm run sim`** (step 8) is a headless greedy player that runs 72 simulated hours and prints a timeline, for tuning pacing.

### Build order (each step playable, then committed)
1. **Foundations:**
   - save v2 and the lot grid (start: a Food Cart plus 1 empty lot; buy more lots)
   - a construction queue with real timers, one crew, and tapping to speed up
   - a build menu, with future buildings shown as "coming soon"
   - the District View redrawn as a two-row street of lots, with scaffolding and cranes
   - the **dev speed toggle** (`?dev`)
2. **Upgrades:** timed level-ups (tap to speed up), with the Food Cart becoming the Noodle Stand. Buildings grow visibly.
3. **Workers:** Capsule Apartments and staffing, so staffed buildings run themselves. Workers can be assigned to build crews.
4. **City power:** the Street Generator, the brownout rule, and Power and Workers bars in the top bar.
5. **First supply chain:** the Hydro-Farm, Ingredients, storage caps, the street-market fallback and bottleneck labels.
6. **The Outback opens:** the **Mega Wind Farm** (one turbine, then a row, then a field) and the power line to the city.
7. **Interior view:** tap a building to see inside it (Food Cart/Noodle Stand first).
8. **Offline and pacing:** the soft offline cap and welcome-back report, the Warehouse (12 h) and the Accountant upgrade (16 h), `npm run sim`, and a pacing pass.
9. **Booze chain:** the Distillery and Chrome Bar, plus the bar's interior.
10. **Reputation and Heat:** Scrap to Workshop to Parts to Arms, Security, raids, and Parts as a construction cost.
11. **Late power and luxury:** the Power Station (+🔥 pollution) and the Holo-Casino.
12. **Orbital Ring.**

### Future steps (after 12, order to be decided)
- **The player's home (the "gaff"):** placed on any lot. It buffs nearby buildings (adjacent lots get bonuses), and it's where the Explore layer starts.
- **District stability and decay:** a neglected district builds up unrest, leading to blackouts and gangs moving in, with slowdowns and events to deal with. It **never wipes the player's progress**, and there's always a way back.
- **Short active quests:** tap- and swipe-based, phone-friendly, a minute or two each. They unlock **special staff** with unique bonuses. The first one is **"Rescue Vex"**, which unlocks Vex as the Chrome Bar's manager.
