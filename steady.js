// Keeps the game going when a computer or phone is not strong enough for the 3D picture.
// It remembers when the picture crashed, and then draws everything simpler from the start.

const steady = (() => {
  const LIGHT = "girth-boss-light", STARTS = "girth-boss-starts";   // starts: how many times in a row the game stopped right after it opened
  const read = (key) => { try { return Number(localStorage.getItem(key)) || 0; } catch (e) { return 0; } };
  const write = (key, n) => { try { localStorage.setItem(key, n); } catch (e) { /* saving is turned off */ } };
  const failed = read(STARTS);
  let running = 0;
  // Only a tab that is being looked at counts: one in the background stands still, and that is not a crash
  const count = () => { if (running < 5) write(STARTS, document.hidden ? failed : failed + 1); };
  count();
  document.addEventListener("visibilitychange", count);
  if (failed) write(LIGHT, Math.max(read(LIGHT), failed > 1 ? 2 : 1));   // 1: simpler, 2: it also crashed when simpler
  window.addEventListener("pagehide", () => { if (running < 5) write(STARTS, failed); });   // closed in the normal way

  // A map that stopped the game twice in a row is not opened again by itself
  const skipped = failed > 1 && save.map !== "tree";
  if (skipped) save.map = "tree";

  // The graphics card gave up: start again, simpler. Coins are already saved
  document.getElementById("world").addEventListener("webglcontextlost", () => {
    if (!document.hidden) write(LIGHT, read(LIGHT) ? 2 : 1);   // in the background it is only the computer going to sleep
    const again = Date.now() - read("girth-boss-lost") > 20000;   // but not over and over
    write("girth-boss-lost", Date.now());
    if (again) setTimeout(() => location.reload(), 600);
  });
  return {
    light: read(LIGHT) > 0,
    sharpest: read(LIGHT) > 1 ? 0.7 : 1,   // how sharp the picture may get when the game runs smoothly
    skipped,
    frame(seconds) {
      if (running >= 5) return;
      running += Math.min(seconds, 0.25);
      if (running >= 5) write(STARTS, 0);
    },
  };
})();
