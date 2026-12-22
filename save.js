// What the game remembers between visits, kept in this browser only:
// coins, best climb, upgrades, boosts, and clothes.

const pricesFor = (upgrade) => (upgrade === "shoes" ? SETTINGS.shoePrices : SETTINGS.upgradePrices);

const whole = (v, most) => Math.max(0, Math.min(most, Math.floor(v) || 0));

const SAVE_KEY = "girth-boss-2";
const save = {
  who: null,   // "girl" or "boy", once chosen
  look: { skin: 2, colour: 2, hair: { girl: "braids", boy: "short" } },   // see SKINS, HAIR_COLOURS and HAIRS in clothes.js
  coins: 0, runs: 0, muted: false,
  bests: { tree: 0, cliff: 0 },   // the best climb on each map, in metres
  map: "tree", maps: ["tree"],      // the map to climb, and the maps that were bought
  build: null,   // the chosen build (see BUILDS), or null for the strongest one that is open
  upgrades: { chalk: 0, shoes: 0, strength: 0 },
  boosts: ["chalk", "magnet", "trampoline"],   // the ones that can be in the chests, see boosts.js
  owned: ["pants-jeans", "top-tank", "hat-none", "eyes-none"],
  wearing: { pants: "pants-jeans", top: "top-tank", hat: "hat-none", eyes: "eyes-none" },
};
try {
  const old = JSON.parse(localStorage.getItem(SAVE_KEY)) || {};
  for (const k of ["coins", "runs"]) if (Number.isFinite(old[k])) save[k] = old[k];
  save.bests.tree = whole(old.bests ? old.bests.tree : old.best, 1e6);
  save.bests.cliff = whole(old.bests?.cliff, 1e6);
  if (Array.isArray(old.maps) && old.maps.includes("cliff")) save.maps.push("cliff");
  if (canClimb(old.map)) save.map = old.map;
  save.muted = Boolean(old.muted);
  if (Array.isArray(old.boosts)) save.boosts = old.boosts;
  if (old.look) {
    save.look.skin = whole(old.look.skin, 5);
    save.look.colour = whole(old.look.colour, 8);
    Object.assign(save.look.hair, old.look.hair);
  }
  for (const k in save.upgrades) save.upgrades[k] = whole(old.upgrades?.[k], pricesFor(k).length);
  if (old.upgrades?.shoes > 4 && pricesFor("shoes").length === 4) save.coins += 280;   // there were five pairs once
  if (Number.isInteger(old.build) && buildOpen(old.build)) save.build = old.build;
  if (old.who === "girl" || old.who === "boy") {
    save.who = old.who;
    if (Array.isArray(old.owned)) save.owned = [...new Set([...save.owned, ...old.owned])];
    Object.assign(save.wearing, old.wearing);
  } else if (Array.isArray(old.owned)) {
    // Saved before there was a boy and a girl: start in the new outfit, keep what was bought,
    // and give back the coins for clothes that are no longer sold
    const start = ["pants-mauve", "top-white"];
    const refund = { "pants-black": 40, "pants-sand": 40, "pants-sky": 60, "top-berry": 30, "top-forest": 30, "top-stripe": 50 };
    for (const id of old.owned) {
      if (refund[id]) save.coins += refund[id];
      else if (!start.includes(id) && !save.owned.includes(id)) save.owned.push(id);
    }
  }
} catch (e) { /* nothing saved yet, or saving is turned off */ }

// Is this map open? While maps are free, climbing one does not count as buying it.
function canClimb(id) {
  return save.maps.includes(id) || (SETTINGS.freeMaps && id === "cliff");
}

// How the climber looks. More strength opens more builds, and the player can pick any that are open.
const BUILDS = ["Fat", "Chubby", "Fit", "Ripped"];
function buildOpen(i) {
  return save.upgrades.strength >= SETTINGS.buildStrength[i];
}
const currentBuild = () => save.build ?? SETTINGS.buildStrength.findLastIndex((_, i) => buildOpen(i));

function storeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* saving is turned off */ }
}

// What the upgrades do
const dynoReach = () => SETTINGS.dynoDistance + save.upgrades.strength * SETTINGS.dynoPerLevel;
const maxStrength = () => 100 + save.upgrades.strength * SETTINGS.strengthPerLevel;
const restSpeed = () => SETTINGS.restPerSecond + save.upgrades.strength * SETTINGS.restPerLevel;
const moveCost = () => 1 - save.upgrades.chalk * SETTINGS.chalkPerLevel;
const gripTime = () => (save.upgrades.shoes ? 1 + (save.upgrades.shoes - 1) * SETTINGS.shoesPerLevel : SETTINGS.barefootGrip);
