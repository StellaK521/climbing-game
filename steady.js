// Keeps the game going when a computer or phone is not strong enough for the 3D picture.
// It remembers when the picture crashed, and then draws everything simpler from the start.

const steady = (() => {
  const LIGHT = "girth-boss-light", STARTS = "girth-boss-starts";   // starts: how many times in a row the game stopped right after it opened
  const read = (key) => { try { return Number(localStorage.getItem(key)) || 0; } catch (e) { return 0; } };
  const write = (key, n) => { try { localStorage.setItem(key, n); } catch (e) { /* saving is turned off */ } };
  const failed = read(STARTS);
  let running = 0;
  write(STARTS, failed + 1);
  if (failed) write(LIGHT, 1);
  window.addEventListener("pagehide", () => { if (running < 5) write(STARTS, failed); });   // closed in the normal way

  // A map that stopped the game twice in a row is not opened again by itself
  const skipped = failed > 1 && save.map !== "tree";
  if (skipped) save.map = "tree";

  // The graphics card gave up: start again, simpler. Coins are already saved
  document.getElementById("world").addEventListener("webglcontextlost", () => {
    write(LIGHT, 1);
    const again = Date.now() - read("girth-boss-lost") > 20000;   // but not over and over
    write("girth-boss-lost", Date.now());
    if (again) setTimeout(() => location.reload(), 600);
  });
  return {
    light: read(LIGHT) > 0,
    skipped,
    frame(seconds) {
      if (running >= 5) return;
      running += Math.min(seconds, 0.25);
      if (running >= 5) write(STARTS, 0);
    },
  };
})();
