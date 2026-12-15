// ============================================================
//  MAIN — boot the game and run the loop.
//  update (simulate) -> render (draw) -> repeat, every frame.
// ============================================================

const state = loadState();
const offline = applyOfflineEarnings(state);

ui.init(state);
if (offline) ui.showWelcomeBack(offline);

let lastTime = performance.now();

function frame(now) {
  // dt = real seconds since last frame. If the tab was hidden, this can be large —
  // that's fine, tick() handles multiple completed cycles in one go.
  const dt = Math.min((now - lastTime) / 1000, MAX_OFFLINE_SECONDS);
  lastTime = now;

  tick(state, dt);
  ui.update();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Autosave every 5 seconds, and when the page closes.
setInterval(() => saveState(state), 5000);
window.addEventListener('beforeunload', () => {
  if (!window.__skipSave) saveState(state);
});

// Handy for poking at the game from the browser console (F12):
//   game.state.credits = 1e9
window.game = { state, tick, BUSINESSES, DISTRICTS };
