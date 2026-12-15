// ============================================================
//  MAIN — boot the game and run the loop.
//  update (simulate) -> render (draw) -> repeat, every frame.
// ============================================================

// Dev mode: open the page with ?dev to get the x1/x10/x100 speed toggle.
const devSettings = {
  enabled: new URLSearchParams(location.search).has('dev'),
  speed: 1,
};

const state = loadState();
const offline = applyOfflineProgress(state);

ui.init(state);
cityView.init(document.getElementById('city-view'), document.getElementById('city-caption'), state);
tutorial.init(state);

// First visit: run the guided tour (after the welcome-back popup, if there is one)
const maybeStartTutorial = () => { if (!state.tutorialDone) tutorial.start(); };
if (offline) ui.showWelcomeBack(offline, maybeStartTutorial);
else maybeStartTutorial();

let lastTime = performance.now();

function frame(now) {
  // dt = real seconds since last frame. If the tab was hidden this can be large;
  // tick() splits it into small fixed steps so nothing gets skipped.
  const realDt = Math.min((now - lastTime) / 1000, MAX_OFFLINE_SECONDS);
  lastTime = now;
  const dt = realDt * devSettings.speed;

  tick(state, dt);
  ui.update();
  cityView.draw(Math.min(dt, 0.1)); // cap so animations don't jump after the tab was hidden
  tutorial.update();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Autosave every 5 seconds, and when the page closes.
setInterval(() => saveState(state), 5000);
window.addEventListener('beforeunload', () => {
  if (!window.__skipSave) saveState(state);
});

// Handy for poking at the game from the browser console (F12):
//   game.state.credits = 1e6
window.game = { state, tick, BUILDINGS, DISTRICTS };
