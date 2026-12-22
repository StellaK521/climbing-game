// What the game remembers between visits, kept in this browser only:
// coins, best climb, upgrades, and clothes.

const SAVE_KEY = "girth-boss-2";
const save = {
  coins: 0, best: 0, runs: 0, muted: false,
  upgrades: { chalk: 0, shoes: 0, strength: 0 },
  owned: ["pants-mauve", "top-white", "hat-none"],
  wearing: { pants: "pants-mauve", top: "top-white", hat: "hat-none" },
};
try {
  const old = JSON.parse(localStorage.getItem(SAVE_KEY)) || {};
  for (const k of ["coins", "best", "runs"]) if (Number.isFinite(old[k])) save[k] = old[k];
  save.muted = Boolean(old.muted);
  for (const k in save.upgrades) save.upgrades[k] = Math.max(0, Math.min(5, Math.floor(old.upgrades?.[k]) || 0));
  if (Array.isArray(old.owned)) save.owned = [...new Set([...save.owned, ...old.owned])];
  Object.assign(save.wearing, old.wearing);
} catch (e) { /* nothing saved yet, or saving is turned off */ }

function storeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* saving is turned off */ }
}

// What the upgrades do
const maxStrength = () => 100 + save.upgrades.strength * SETTINGS.strengthPerLevel;
const moveCost = () => 1 - save.upgrades.chalk * SETTINGS.chalkPerLevel;
const gripTime = () => 1 + save.upgrades.shoes * SETTINGS.shoesPerLevel;
