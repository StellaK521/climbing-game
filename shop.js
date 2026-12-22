// The clothes shop and the upgrade shop.

const $ = (id) => document.getElementById(id);
const UPGRADES = [
  { id: "chalk", name: "Chalk", text: "Less fatigue: every move takes less strength." },
  { id: "shoes", name: "Climbing shoes", text: "More grip: hang on to each hold for longer. Every level is a new pair." },
  { id: "strength", name: "Strength", text: "A stronger climber: a bigger strength bar." },
];
const SLOTS = [["pants", "Pants"], ["top", "Tops"], ["hat", "Hats"]];

let shopTab = "clothes";
let trying = null;   // something she is trying on but does not own yet

function openShop(tab) {
  shopTab = tab;
  trying = null;
  if (game.mode !== "title") newGame();
  game.mode = "title";
  game.shopping = true;
  cam.orbit = tab === "clothes" ? 0.25 : -0.4;
  showScreen("shop");
  drawShop();
}

function closeShop() {
  trying = null;
  dressClimber();
  game.shopping = false;
  showScreen("title");
}

function pay(price) {
  if (save.coins < price) { sound.no(); return false; }
  save.coins -= price;
  sound.buy();
  return true;
}

function pickClothes(item) {
  if (save.owned.includes(item.id)) {
    save.wearing[item.slot] = item.id;
    trying = null;
    sound.tick();
  } else if (trying === item) {
    // The second click buys it
    if (!pay(item.price)) return;
    save.owned.push(item.id);
    save.wearing[item.slot] = item.id;
    trying = null;
  } else {
    trying = item;
    sound.tick();
  }
  storeSave();
  dressClimber({ ...save.wearing, ...(trying ? { [trying.slot]: trying.id } : {}) });
  drawShop();
}

function buyUpgrade(id) {
  const level = save.upgrades[id];
  if (level >= SETTINGS.upgradePrices.length || !pay(SETTINGS.upgradePrices[level])) return;
  save.upgrades[id]++;
  storeSave();
  dressClimber();
  drawShop();
}

function drawShop() {
  $("purse").lastElementChild.textContent = save.coins;
  for (const t of document.querySelectorAll(".tab")) t.classList.toggle("on", t.dataset.tab === shopTab);
  const goods = $("goods");
  goods.replaceChildren();
  const make = (tag, className, words, parent = goods) => {
    const e = document.createElement(tag);
    e.className = className;
    if (words !== undefined) e.textContent = words;
    parent.append(e);
    return e;
  };
  const price = (parent, words, amount) => {
    const e = make("em", "", words + " ", parent);
    make("i", "coin", undefined, e);
    e.append(" " + amount);
  };

  if (shopTab === "clothes") {
    for (const [slot, title] of SLOTS) {
      make("h3", "", title);
      const row = make("div", "goods");
      for (const item of CLOTHES.filter((c) => c.slot === slot)) {
        const owned = save.owned.includes(item.id), on = !(trying && trying.slot === slot) && save.wearing[slot] === item.id;
        const b = make("button", "item" + (on || trying === item ? " on" : "") + (!owned && save.coins < item.price ? " poor" : ""), undefined, row);
        const swatch = make("div", "swatch", undefined, b), second = item.stripe || item.dark || item.cuff || item.brim || item.trim;
        swatch.style.background = item.color ? `linear-gradient(105deg, ${item.color} 68%, ${second} 68%)` : "rgba(255,246,223,.14)";
        make("span", "", item.name, b);
        if (on) make("em", "", "Wearing", b);
        else if (owned) make("em", "", "Wear", b);
        else if (trying === item) price(b, save.coins < item.price ? "Need" : "Click to buy", item.price);
        else price(b, "Try on", item.price);
        b.onclick = () => pickClothes(item);
      }
    }
  } else {
    for (const u of UPGRADES) {
      const level = save.upgrades[u.id], cost = SETTINGS.upgradePrices[level];
      const box = make("div", "upgrade");
      make("b", "", u.name, box);
      make("p", "", u.text, box);
      const dots = make("div", "dots", undefined, box);
      SETTINGS.upgradePrices.forEach((_, i) => make("i", i < level ? "on" : "", undefined, dots));
      const b = make("button", cost > save.coins ? "poor" : "", cost === undefined ? "Full" : undefined, box);
      if (cost !== undefined) { make("i", "coin", undefined, b); b.append(" " + cost); }
      b.disabled = cost === undefined;
      b.onclick = () => buyUpgrade(u.id);
    }
  }
}

for (const t of document.querySelectorAll(".tab")) t.onclick = () => { trying = null; dressClimber(); shopTab = t.dataset.tab; sound.tick(); drawShop(); };
$("close").onclick = closeShop;
for (const [id, tab] of [["open-clothes", "clothes"], ["over-clothes", "clothes"], ["open-upgrades", "upgrades"], ["over-upgrades", "upgrades"]]) {
  $(id).onclick = () => { sound.start(); openShop(tab); };
}

// Drag to look at her from all sides
let dragging = false;
$("game").addEventListener("pointerdown", () => { dragging = true; });
window.addEventListener("pointerup", () => { dragging = false; });
window.addEventListener("pointermove", (e) => { if (dragging && game.shopping) cam.orbit -= e.movementX * 0.011; });
