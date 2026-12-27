// What the game remembers between visits, kept in this browser:
// coins, best climb, upgrades, boosts, and clothes. save-code.js can carry it to another browser, and online.js keeps a copy in
// the player's account.

// Chalk and shoes are counted in small steps, and strength in tiers. A big level is a new build, a new pair of shoes, or a chalk level.
const STEPS = SETTINGS.stepsPerLevel, TIERS = SETTINGS.tiersPerBuild;
const pricesFor = (upgrade) => (upgrade === "strength" ? SETTINGS.strengthPrices   // one for every tier or step
  : SETTINGS.stepPrices[upgrade].flatMap((price) => Array(STEPS).fill(price)));
const bigLevel = (upgrade) => Math.floor(save.upgrades[upgrade] / (upgrade === "strength" ? TIERS : STEPS));
// The pair of climbing shoes she wears: 0 is barefoot. The first upgrade gets the first pair, and every big level after that a better one.
const shoePair = () => (save.upgrades.shoes ? Math.max(1, bigLevel("shoes")) : 0);

const whole = (v, most) => Math.max(0, Math.min(most, Math.floor(v) || 0));

let afterSave = () => {};   // online.js uses this to save to the account too
const SAVE_KEY = "girth-boss-2";
const newSave = () => ({
  who: null,   // "girl" or "boy", once chosen
  character: null,   // or the character she climbs as instead, see characters.js
  winter: { top: null, pants: null, eyes: null, boots: null },   // the warm clothes a character has on over her own
  look: { skin: 2, colour: 2, hair: { girl: "braids", boy: "buzz" } },   // see SKINS, HAIR_COLOURS and HAIRS in clothes.js
  coins: 0, runs: 0,
  diamonds: 0,   // from winning a week on the leaderboard, and very rarely from a climb, see diamonds.js. Some clothes cost diamonds: the ones with "gems" in clothes.js and chalk-bag.js
  won: [],     // the characters that jumped out of the chest on a summit, see summit.js
  listed: false,  // has this player pressed "Add me" for the leaderboard? See leaderboard.js
  sent: {},       // and the best climb on each board that was sent there: see "score" in leaderboard.js
  week: { end: 0, sent: {} },   // the same for this week only, and when that is over
  gifts: [],   // the names of the presents that were given, see "gift" in settings.js, and the weeks whose result was shown
  sounds: { effects: true, background: true },   // the two switches under the cog
  bests: { tree: 0, cliff: 0, sea: 0, snow: 0, cap: 0, gymEasy: 0, gym: 0, gymHard: 0 },   // the best climb on each map, in metres
  map: "tree", maps: ["tree"],      // the map to climb, which is the giant tree again every time the game opens, and the maps that were bought
  build: null,   // the chosen build (see BUILDS), or null for the strongest one that is open
  upgrades: { chalk: 0, shoes: 0, strength: 0 }, steps: STEPS, tiers: TIERS,   // how many each upgrade has, the steps in a big level, and the strength tiers in a build
  gymLevel: "easy",     // how hard the wall in the gym is, see gym-levels.js
  gymTutorial: false,   // has the tutorial in the gym been done or skipped?
  boosts: ["chalk", "magnet", "trampoline"],   // the ones that can be in the chests, see boosts.js
  boostUpgrades: { chalk: 0, magnet: 0, trampoline: 0, parachute: 0, double: 0 },   // how many of the six upgrades each boost has
  boostsBought: [],   // the boosts that are for sale and were bought
  owned: ["pants-jeans", "top-tank", "hat-none", "eyes-none", "boots-none"],
  wearing: { pants: "pants-jeans", top: "top-tank", hat: "hat-none", eyes: "eyes-none", boots: "boots-none", bag: "bag-none" },
});
const save = newSave();

// Strength used to have 15 small steps, 5 for each build. Every open build stays open, and the coins for steps
// that do not fill a tier come back.
function tiersFromSteps(steps) {
  const tiers = Math.floor((steps / 5) * TIERS), sum = (prices) => prices.reduce((a, b) => a + b, 0);
  const paid = sum([5, 30, 90].flatMap((price) => Array(5).fill(price)).slice(0, steps));
  save.coins += Math.max(0, paid - sum([10, 15, 60, 90, 200, 250].slice(0, tiers)));   // what the tiers cost back then
  return tiers;
}

// Snow boots that are not sold any more. Who had them gets others, of the same or the nearest colour
const NEW_BOOTS = {
  "boots-red": "boots-gurtiva-pink", "boots-black": "boots-gurtiva-black", "boots-blue": "boots-gurtiva-blue", "boots-gurtiva-green": "boots-gurtiva-black",
  "boots-gurtha-black": "boots-gurtiva-black", "boots-gurtha-white": "boots-gurtiva-grey", "boots-gurtiva-white": "boots-gurtiva-grey", "boots-gurtha-blue": "boots-gurtiva-blue",
  "boots-gurtha-pink": "boots-gurtiva-pink", "boots-gurtha-green": "boots-gurtiva-black",
};

// Fills in what was remembered. It also understands saves from older versions of the game.
function readSave(old) {
  Object.assign(save, newSave());
  for (const k of ["coins", "runs", "diamonds"]) if (Number.isFinite(old[k])) save[k] = old[k];
  if (Array.isArray(old.gifts)) save.gifts = [...new Set(old.gifts)];
  save.bests.tree = whole(old.bests ? old.bests.tree : old.best, 1e6);
  for (const id of ["cliff", "sea", "snow", "cap"]) {
    save.bests[id] = whole(old.bests?.[id], 1e6);
    if (Array.isArray(old.maps) && old.maps.includes(id)) save.maps.push(id);
  }
  for (const id of ["gymEasy", "gym", "gymHard"]) save.bests[id] = whole(old.bests?.[id], 1e6);
  if (["easy", "medium", "hard"].includes(old.gymLevel)) save.gymLevel = old.gymLevel;
  save.gymTutorial = old.gymTutorial === true;
  for (const k in save.sounds) save.sounds[k] = old.sounds ? old.sounds[k] !== false : !old.muted;   // there was one switch for everything before
  if (Array.isArray(old.won)) save.won = [...new Set(old.won)];
  save.listed = old.listed === true;
  for (const id in save.bests) if (old.sent?.[id]) save.sent[id] = whole(old.sent[id], 1e6);
  if (Number.isFinite(old.week?.end)) save.week.end = old.week.end;
  for (const id in save.bests) if (old.week?.sent?.[id]) save.week.sent[id] = whole(old.week.sent[id], 1e6);
  if (Array.isArray(old.boosts)) save.boosts = old.boosts;
  if (Array.isArray(old.boostsBought)) save.boostsBought = [...new Set(old.boostsBought)];
  for (const id in save.boostUpgrades) save.boostUpgrades[id] = whole(old.boostUpgrades?.[id], SETTINGS.boostPrices.length);
  if (old.look) {
    save.look.skin = whole(old.look.skin, 6);
    save.look.colour = whole(old.look.colour, 18);   // the last of HAIR_COLOURS, which come after this file
    Object.assign(save.look.hair, old.look.hair);
    // Styles that are gone became the new one that is most like them
    const now = { long: "waves", curly: "afro", short: "buzz" }, { hair } = save.look;
    for (const who in hair) hair[who] = now[hair[who]] || hair[who];
  }
  for (const k in save.upgrades) {
    let had = whole(old.upgrades?.[k], 1e3);
    if (old.steps) had = (had / old.steps) * STEPS;
    else {
      // Saved when an upgrade was one big level at a time: nothing that was bought gets lost
      if (k === "shoes" && had > 4) save.coins += 280;   // there were five pairs once
      had = (k === "strength" ? [0, 1, 1.6, 2, 2.6, 3][Math.min(had, 5)] : had) * STEPS;   // 1, 3 and 5 opened the builds
    }
    if (k === "strength") had = old.tiers ? (had / old.tiers) * TIERS : tiersFromSteps(whole(had, 15));
    save.upgrades[k] = whole(had, pricesFor(k).length);
  }
  const swap = (id) => NEW_BOOTS[id] || id;
  if (Array.isArray(old.owned)) old.owned = [...new Set(old.owned.map(swap))];
  for (const on of [old.wearing, old.winter]) if (on) on.boots = swap(on.boots);
  if (typeof old.character === "string") save.character = old.character;
  for (const slot in save.winter) save.winter[slot] = old.winter?.[slot] || null;
  if (Number.isInteger(old.build) && buildOpen(old.build)) save.build = old.build;
  if (old.who === "girl" || old.who === "boy") {
    save.who = old.who;
    if (Array.isArray(old.owned)) save.owned = [...new Set([...save.owned, ...old.owned])];
    Object.assign(save.wearing, old.wearing);
    if (!old.wearing?.bag && bigLevel("chalk")) save.wearing.bag = "bag-" + bigLevel("chalk");   // chalk from before there were bags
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
}
try { readSave(JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) { /* nothing saved yet, or saving is turned off */ }

// Gives the coins from settings.js, but only once. Says whether they were new.
function giveGift() {
  if (!SETTINGS.gift) return false;
  const { name, coins } = SETTINGS.gift;
  if (save.gifts.includes(name)) return false;
  save.gifts.push(name);
  save.coins += coins;
  return true;
}
const newGift = giveGift();
if (newGift) storeSave();

// Is this a player who has done nothing yet: no climb, nothing bought, and the tutorial not done or skipped either?
function justStarted() {
  const some = (all) => Object.values(all).some((n) => n > 0);
  return !(save.gymTutorial || some(save.bests) || some(save.upgrades) || some(save.boostUpgrades) || save.boostsBought.length || save.won.length ||
    save.maps.length > 1 || save.owned.length > newSave().owned.length);
}

// Is this map open? While maps are free, climbing one does not count as buying it.
function canClimb(id) {
  return id === "gym" || save.maps.includes(id) || (SETTINGS.freeMaps && ["cliff", "sea", "snow", "cap"].includes(id));
}

// How the climber looks. Every two strength tiers open a build, and the player can pick any that are open.
const BUILDS = ["Fat", "Chubby", "Fit", "Ripped"];
function buildOpen(i) {
  return bigLevel("strength") >= i;
}
const currentBuild = () => save.build ?? BUILDS.findLastIndex((_, i) => buildOpen(i));

function storeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* saving is turned off */ }
  afterSave();
}

const BEST_UPGRADES = { chalk: SETTINGS.stepPrices.chalk.length * STEPS, shoes: SETTINGS.stepPrices.shoes.length * STEPS, strength: (BUILDS.length - 1) * TIERS };   // all of them bought
// In a race everyone climbs with the same upgrades: the strength of a fit climber and the first pair of shoes
const RACE_UPGRADES = { chalk: 0, shoes: 1, strength: TIERS * 2 };
// Characters have no upgrades: what the player bought does not count for them. How good they are is in characters.js
const powers = () => {
  if (race.on) return RACE_UPGRADES;
  const who = playingAs();
  return who ? { chalk: BEST_UPGRADES.chalk * who.endurance, shoes: BEST_UPGRADES.shoes * who.endurance, strength: BEST_UPGRADES.strength * who.strength } : save.upgrades;
};
// The two bars behind the question mark of each climber in the shop, in percent. Strength is the upgrade of that name, and
// endurance is chalk and shoes together, half each. The girl and boy end at 70 with everything bought, so that there is room
// for characters that are better. A character has no upgrades, so for them there is no most.
const STATS = { least: 15, most: 70 };
function climberStats(who) {
  const bar = (part) => Math.min(100, STATS.least + (STATS.most - STATS.least) * part), up = save.upgrades, best = BEST_UPGRADES;
  if (who) return { strength: bar(who.strength), endurance: bar(who.endurance) };
  return { strength: bar(up.strength / best.strength), endurance: bar((up.chalk / best.chalk + up.shoes / best.shoes) / 2), most: STATS.most };
}
// What the upgrades do
const dynoReach = () => SETTINGS.dynoDistance + powers().strength * SETTINGS.dynoPerTier + (powers().strength >= TIERS ? SETTINGS.dynoNotFat : 0);
const maxStrength = (tiers = powers().strength) => 100 + tiers * SETTINGS.strengthPerTier;
// How much of a strong climber she is: 0 up to chubby, 1 at ripped. Races are fast, so there nobody gets tired on the way up
const muscle = () => (race.on ? 0 : clamp((powers().strength - TIERS) / (TIERS * 2), 0, 1));
const snackEnergy = () => mix(SETTINGS.snackEnergy, SETTINGS.snackEnergyRipped, muscle());
const moveCost = () => 1 - powers().chalk * SETTINGS.chalkPerStep;
const gripTime = (shoes = powers().shoes) => {
  const pairs = shoes / STEPS;   // 1.4 is the first pair, and 2 of the 5 steps to the second
  return pairs < 1 ? SETTINGS.barefootGrip + (1 - SETTINGS.barefootGrip) * pairs : 1 + (pairs - 1) * SETTINGS.shoesPerPair;
};
