// The shop: maps, the climber, clothes, upgrades and boosts.

const $ = (id) => document.getElementById(id);
const UPGRADES = [
  { id: "chalk", name: "Chalk", text: "Less fatigue: every move takes less strength. Every 5 upgrades you get a new chalk bag to wear." },
  { id: "shoes", name: "Climbing shoes", text: "More grip: stay on each hold for longer. You start barefoot. The first upgrade gets your first pair, and later ones get better pairs." },
  { id: "strength", name: "Strength", text: "A bigger strength bar and longer dynos. While you are fat, dynos are short. There are six tiers, and every two open a new build, from fat to ripped. The more muscle you have, the more often you need a rest." },
];
// The shelves of the clothes shop
const SHELVES = [["pants", "Pants"], ["top", "Tops"], ["hat", "Hats"], ["eyes", "Glasses"], ["boots", "Snow boots"], ["bag", "Chalk bags"]];
let shelf = "pants";

// Turns her around in the shop, to show the chalk bag on her back
const showBack = (on) => { game.turn = 0; game.spinView = on ? Math.PI : 0; };
let shopTab = "clothes";

// On a phone there is little room, so the camera goes close to what you are choosing: "pants", "shoes" or "bag".
// Among the upgrades that is the one you have scrolled to. The camera itself is in world.js.
let upgradeInView = "chalk";
function closeUp() {
  if (!touch.on) return null;
  if (shopTab === "upgrades" && pickedCharacter()) return null;   // she has none
  if (shopTab === "clothes") return shelf === "boots" ? "shoes" : shelf === "pants" || shelf === "bag" ? shelf : null;
  return shopTab === "upgrades" ? { chalk: "bag", shoes: "shoes" }[upgradeInView] || null : null;
}
function viewUpgrade(id) {
  if (upgradeInView === id) return;
  upgradeInView = id;
  if (touch.on) showBack(id === "chalk" && hasBag());
}
$("goods").addEventListener("scroll", () => {
  if (shopTab !== "upgrades") return;
  const { top, height } = $("goods").getBoundingClientRect(), line = top + height * 0.4;
  const box = [...document.querySelectorAll("#goods [data-upgrade]")].find((b) => b.getBoundingClientRect().bottom > line);
  if (box) viewUpgrade(box.dataset.upgrade);
});
let trying = null;   // something she is trying on but does not own yet
let meeting = null;   // the character in the Climber part of the shop, see characters.js. The one that is picked is save.character

// Boy or girl. The first time it is asked before anything else, and it can be changed in the shop.
function chooseWho(who) {
  save.who = who;
  // Some clothes are only for one of them: go back to the first outfit for those
  const first = { pants: "pants-jeans", top: "top-tank", hat: "hat-none", eyes: "eyes-none" };
  for (const slot in first) if (!canWear(clothesById(save.wearing[slot]), who)) save.wearing[slot] = first[slot];
  if (trying && !canWear(trying, who)) trying = null;
  sound.tick();
  dressSoon();
  for (const b of document.querySelectorAll("[data-who]")) b.classList.toggle("on", b.dataset.who === who);
  drawLook($("first-look"));
}
for (const b of document.querySelectorAll("[data-who]")) b.onclick = () => { b.blur(); chooseWho(b.dataset.who); };

// Skin, hair style and hair colour. They are free, on the first screen and in the shop.
function drawLook(place) {
  const far = [...place.querySelectorAll(".choices")].map((line) => line.scrollLeft);   // on a phone the rows can be moved sideways
  place.replaceChildren();
  const row = (title, options) => {
    const h = document.createElement("h3"), line = document.createElement("div");
    h.textContent = title;
    line.className = "choices";
    for (const { name, colour, on, pick } of options) {
      const b = document.createElement("button");
      b.title = name;
      b.className = (colour ? "dot" : "") + (on ? " on" : "");
      if (colour) b.style.background = colour; else b.textContent = name;
      b.onclick = () => { b.blur(); pick(); sound.tick(); storeSave(); drawLook(place); dressSoon(); };
      line.append(b);
    }
    place.append(h, line);
    line.scrollLeft = far.shift() || 0;
  };
  const { look } = save, who = save.who || "girl";
  row("Skin colour", SKINS.map((colour, i) => ({ name: "Skin colour " + (i + 1), colour, on: look.skin === i, pick: () => { look.skin = i; } })));
  row("Hair style", HAIRS.filter((h) => !h.character).map(({ id, name }) => ({ name, on: look.hair[who] === id, pick: () => { look.hair[who] = id; } })));
  row("Hair colour", HAIR_COLOURS.map((colour, i) => ({ name: HAIR_COLOUR_NAMES[i], colour: colour === "rainbow" ? `conic-gradient(${[...RAINBOW, RAINBOW[0]]})` : colour, on: look.colour === i, pick: () => { look.colour = i; } })));
}

function doneChoosing() {
  storeSave();
  sound.start();
  showScreen("title");
  installing.askNewPlayer(startClimb);   // for a new player that is the tutorial
}
$("chosen").onclick = doneChoosing;

// Small pictures of the clothes. They are ready-made in shop-pictures.js, so that the shop opens at once.
// Something new that is not in there yet gets its picture here, which takes a moment.
const thumbs = {};
// Tops and trousers have another shape for the girl and the boy
const pictureName = (item, who = save.who || "girl") => (item.slot === "top" || item.slot === "pants" ? who + " " : "") + item.id;
const shoePicture = (pair) => ({ id: "shoes-" + pair, shoes: pair });
const thumbSize = 192;
let thumbStage = null;
function makeThumb(item) {
  if (item.slot === "bag") return takePicture(chalkBag.make(item), new THREE.Vector3(-200, 300, 900));
  if (item.slot === "boots") return takePicture(wholeBoot(item), new THREE.Vector3(900, 260, -260));
  if (item.shoes) return takePicture(model.makeShoe(item.shoes), new THREE.Vector3(900, 260, -260));
  return takePicture(model.make(item.id), new THREE.Vector3(-260, item.above ? 420 : 40, item.back ? 900 : -900));   // the front or the back, a little from the side, and hats with "above" from higher up
}
function takePicture(source, from) {
  if (!thumbStage) {
    const stage = new THREE.Scene(), lamp = new THREE.DirectionalLight("#fff4e0", 2.6);
    lamp.position.set(-1, 1.4, 0);
    stage.add(lamp, new THREE.HemisphereLight("#ffffff", "#b9a58c", 2));
    thumbStage = { stage, eye: new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000), target: new THREE.WebGLRenderTarget(thumbSize, thumbSize, { samples: 4 }) };
  }
  const { stage, eye, target } = thumbStage;
  const group = source.isGroup;   // a chalk bag or a hat, which has parts
  if (!source.geometry && !group) return "";
  const long = source.userData && source.userData.longSleeves;
  const m = long ? model.armsDown(source) : group ? source.clone() : new THREE.Mesh(source.geometry, source.material);
  if (group) { m.position.set(0, 0, 0); m.visible = true; }
  const box = group ? new THREE.Box3().setFromObject(m) : m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox);
  const middle = (long ? m.boundingBox : box).getCenter(new THREE.Vector3()), size = (long ? m.boundingBox : box).getSize(new THREE.Vector3()), half = Math.max(from.x > 0 ? size.z : size.x, size.y) * (!group ? 0.54 : from.x > 0 ? 0.62 : 0.58);
  Object.assign(eye, { left: -half, right: half, top: half, bottom: -half });
  eye.updateProjectionMatrix();
  eye.position.copy(middle).add(from);
  eye.lookAt(middle);
  stage.add(m);
  stage.children[0].position.set(from.x > 0 ? 2 : -1, 1.4, from.z > 0 ? 2 : -2);
  const clear = renderer.getClearAlpha();
  renderer.setClearAlpha(0);
  renderer.setRenderTarget(target);
  const waist = underTop.value;
  underTop.value = 0;   // the whole garment
  renderer.clear();
  renderer.render(stage, eye);
  underTop.value = waist;
  const px = new Uint8Array(thumbSize * thumbSize * 4);
  renderer.readRenderTargetPixels(target, 0, 0, thumbSize, thumbSize, px);
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(clear);
  stage.remove(m);
  return makeCanvas(thumbSize, thumbSize, (g) => {
    const image = g.createImageData(thumbSize, thumbSize);
    for (let y = 0; y < thumbSize; y++) {
      for (let x = 0; x < thumbSize; x++) {
        const from = ((thumbSize - 1 - y) * thumbSize + x) * 4, to = (y * thumbSize + x) * 4;
        for (let k = 0; k < 3; k++) image.data[to + k] = 255 * Math.pow(px[from + k] / 255, 1 / 2.2);
        image.data[to + 3] = px[from + 3];
      }
    }
    g.putImageData(image, 0, 0);
  }).toDataURL();
}
function showThumb(item, swatch) {
  if (item.make === "none") return;
  const name = pictureName(item), show = () => { swatch.style.backgroundImage = `url(${SHOP_PICTURES[name] || thumbs[name]})`; };
  if (SHOP_PICTURES[name] || thumbs[name]) { show(); return; }
  setTimeout(() => { thumbs[name] = thumbs[name] || makeThumb(item); show(); }, 60);
}

// Makes shop-pictures.js again. After changing how clothes, shoes, bags or bodies look, type saveShopPictures() in the
// console of Chrome and put the downloaded file in place of the old one.
async function shopPicturesFile() {
  const made = {}, { who, build } = save;
  const small = async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return makeCanvas(image.width, image.height, (g) => g.drawImage(image, 0, 0)).toDataURL("image/webp", 0.9);
  };
  for (const id of ["girl", "boy"]) {
    save.who = id;
    dressModel({ who: id, build: 2, skin: 2, colour: 2, hair: "bald", shoes: 0, wearing: newSave().wearing });   // the clothes are shown in the size for fit
    for (const item of CLOTHES) if (item.make !== "none" && canWear(item, id) && !made[pictureName(item)]) made[pictureName(item)] = await small(makeThumb(item));
    for (let i = 0; i < BUILDS.length; i++) made[`${id} build ${i}`] = await small(buildPicture(id, i));
  }
  for (let pair = 1; pair <= SETTINGS.stepPrices.shoes.length; pair++) made["shoes-" + pair] = await small(makeThumb(shoePicture(pair)));
  Object.assign(save, { who, build });
  dressClimber();
  return "// Small pictures for the shop. Made by saveShopPictures() in shop.js: do not edit by hand.\nconst SHOP_PICTURES = {\n" +
    Object.keys(made).map((name) => `  ${JSON.stringify(name)}: "${made[name]}",\n`).join("") + "};\n";
}
async function saveShopPictures() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([await shopPicturesFile()], { type: "text/javascript" }));
  a.download = "shop-pictures.js";
  a.click();
}

// The explanations that are open. Each one is hidden until you tap the question mark beside its name.
const explained = new Set();

// Shows the character that was picked. For her there are only the shelves with winter clothes
function meetPicked() {
  meeting = pickedCharacter();
  if (meeting && !WARM[shelf]) shelf = "pants";
  pickedAgain();
}
function openShop(tab) {
  shopTab = tab;
  swapIn = null;
  explained.clear();
  trying = null;
  if (game.mode !== "title") newGame();
  game.mode = "title";
  game.shopping = true;
  meetPicked();
  showBack(tab === "clothes" && shelf === "bag");
  showScreen("shop");
  drawShop();
}

// The snowy mountain is too cold without a jacket or fleece, snow pants, snow goggles and snow boots
const WARM = { top: { makes: ["jacket", "puffer", "fleece"], one: "a jacket or fleece", name: "jacket or fleece", are: "costs" }, pants: { makes: ["snow"], one: "snow pants", name: "snow pants", are: "cost" }, eyes: { makes: ["goggles"], one: "snow goggles", name: "snow goggles", are: "cost" }, boots: { makes: ["boots"], one: "snow boots", name: "snow boots", are: "cost" } };
const isWarm = (item) => Boolean(WARM[item.slot]) && WARM[item.slot].makes.includes(item.make);
const missingWarm = () => Object.keys(WARM).filter((slot) => { const item = clothesById(clothesOn()[slot]); return !item || !isWarm(item); });
// What she has on from the shop. A character has only winter clothes, and those are apart from the ones of the girl or boy
const clothesOn = () => (pickedCharacter() ? save.winter : save.wearing);
// So Climb first asks for them, one after the other. Once she has both on, the climb starts at once
function askForWarm() {
  if (game.mode !== "title") newGame();
  if (game.shopping) closeShop();
  game.mode = "title";
  sound.no();
  drawWarm();
  showScreen("warm");
}
function drawWarm() {
  $("purse").lastElementChild.textContent = save.coins;
  drawDiamonds();
  const missing = missingWarm(), { one, name, are } = WARM[missing[0]];
  const items = CLOTHES.filter((c) => c.slot === missing[0] && isWarm(c)), had = items.some(ownsItem);
  const [least] = [...items].sort((a, b) => Boolean(a.gems) - Boolean(b.gems) || a.price - b.price), purse = purseFor(least);   // the cheapest for coins, if there is one
  $("warm-title").textContent = `You need ${new Intl.ListFormat("en-GB").format(missing.map((slot) => WARM[slot].one))}!`;
  $("warm-words").textContent = had ? `It is freezing on the snowy mountain. Put on your ${name}${missing[1] ? " first." : " to start the climb."}`
    : !items.every(tooDear) ? `It is freezing on the snowy mountain. ${missing[1] ? `First pick ${one}.` : `Pick ${one} and the climb starts.`}`
    : `It is freezing on the snowy mountain. ${one[0].toUpperCase() + one.slice(1)} ${are} ${least.price} ${purse} and you have ${save[purse]}. ${least.gems ? "Find more high up on the cliffs." : "Collect more on another map."}`;
  $("warm-items").classList.toggle("three", items.length % 3 === 0);
  $("warm").classList.toggle("many", items.length > 3);
  $("warm-items").replaceChildren(...items.map((item) => {
    const b = document.createElement("button"), swatch = document.createElement("div"), label = document.createElement("span"), todo = document.createElement("em"), owned = ownsItem(item);
    b.className = "item" + (!owned && tooDear(item) ? " poor" : "");
    swatch.className = "swatch";
    showThumb(item, swatch);
    label.textContent = item.name;
    todo.textContent = owned ? `Put ${item.slot === "top" ? "it" : "them"} on` : tooDear(item) ? "Need " : "Buy for ";
    if (!owned) todo.append(priceIcon(item), " " + item.price);
    b.append(swatch, label, todo);
    b.onclick = () => wearWarm(item);
    return b;
  }));
}
function wearWarm(item) {
  if (!ownsItem(item)) {
    if (!pay(item.price, purseFor(item))) return;
    save.owned.push(item.id);
  }
  clothesOn()[item.slot] = item.id;
  trying = null;
  storeSave();
  dressClimber();
  if (missingWarm().length) drawWarm();
  else startClimb();
}
$("warm-maps").onclick = () => openShop("maps");
$("warm-close").onclick = () => showScreen("title");

function closeShop() {
  trying = meeting = null;
  game.shopping = false;
  dressClimber();
  showBack(false);
  showScreen("title");
}

// Clothes with "gems" cost diamonds, and everything else costs coins
const purseFor = (item) => (item.gems ? "diamonds" : "coins");
const tooDear = (item) => save[purseFor(item)] < item.price;
function priceIcon(item) {
  if (item.gems) {
    const gem = document.querySelector("#diamonds svg").cloneNode(true);
    gem.setAttribute("class", "gem");
    return gem;
  }
  const coin = document.createElement("i");
  coin.className = "coin";
  return coin;
}
function pay(price, purse = "coins") {
  if (save[purse] < price) { sound.no(); return false; }
  save[purse] -= price;
  sound.buy();
  return true;
}

function pickClothes(item) {
  if (item.slot === "bag" && !hasBag()) { sound.no(); return; }
  if (ownsItem(item)) {
    clothesOn()[item.slot] = pickedCharacter() && save.winter[item.slot] === item.id ? null : item.id;   // a character can take it off again
    trying = null;
    sound.tick();
  } else if (item.level) {
    // It comes with a chalk level, but she can try it on
    trying = trying === item ? null : item;
    sound.tick();
  } else if (trying === item) {
    // The second click buys it
    if (!pay(item.price, purseFor(item))) return;
    save.owned.push(item.id);
    clothesOn()[item.slot] = item.id;
    trying = null;
  } else {
    trying = item;
    sound.tick();
  }
  storeSave();
  drawShop();
  dressSoon();
}

function buyUpgrade(id) {
  const level = save.upgrades[id];
  if (level >= pricesFor(id).length || !pay(pricesFor(id)[level])) return;
  const opened = BUILDS.filter((_, i) => buildOpen(i)).length, chalk = bigLevel("chalk");
  save.upgrades[id]++;
  if (BUILDS.filter((_, i) => buildOpen(i)).length > opened) save.build = null;   // show the new build at once
  if (bigLevel("chalk") > chalk) { save.wearing.bag = "bag-" + bigLevel("chalk"); showBack(true); }   // a new chalk bag. It hangs on her back
  storeSave();
  drawShop();
  dressSoon();
}

// The four builds under Strength. Fat is open from the start, and every two tiers open the next one.
function pickBuild(build) {
  if (!buildOpen(build)) { sound.no(); return; }
  save.build = build;
  sound.tick();
  storeSave();
  drawShop();
  dressSoon();
}
// A small shadow picture of a build, with the arms down
const buildPictures = {};
function buildPicture(who, build) {
  const { key, at } = bodyShape(who, build);
  if (buildPictures[key]) return buildPictures[key];
  return (buildPictures[key] = makeCanvas(150, 240, (g) => {
    g.translate(75, 90);
    g.scale(1.27, -1.27);
    g.fillStyle = g.strokeStyle = "#fff6df";
    g.lineWidth = 0.4;
    const flat = (s) => {
      const x = at[s * 3], y = at[s * 3 + 1], side = Math.sign(x), wide = Math.abs(x), out = wide - 14 - (1 - ARM_RELAXED) * clamp(wide - 15.5, 0, 62), turn = 1.22 * smooth(out / 8) * (y > -12 ? 1 : 0);
      return [side * (14 + out * Math.cos(turn) + (y - 4) * Math.sin(turn)), 4 - out * Math.sin(turn) + (y - 4) * Math.cos(turn)];
    };
    const { from, index } = bodyParts;
    g.beginPath();
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => flat(from[index[i + k]]));
      if ((b[0] - a[0]) * (c[1] - a[1]) < (b[1] - a[1]) * (c[0] - a[0])) continue;
      g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath();
    }
    g.fill();
    g.stroke();
  }).toDataURL());
}

// Climb this map from now on. The first time, it has to be bought.
function pickMap(m) {
  if (!canClimb(m.id)) {
    if (!pay(m.price)) return;
    save.maps.push(m.id);
  } else if (map === m) return;
  else sound.tick();
  save.map = m.id;
  storeSave();
  useMap(m.id);
  newGame();
  game.mode = "title";
  game.shopping = true;
  drawShop();
  dressSoon();   // the snow boots go on or come off
}

// Snow boots are only for the snowy mountain. On other maps the climbing shoes show, but the shop still lets you try boots on
const bootsOn = () => onSnow() || (game.shopping && shopTab === "clothes" && shelf === "boots");

// Puts what is being tried on back on, after a change of climber
const pickedAgain = () => meeting ? dressCharacter(meeting, trying) : dressClimber({ ...save.wearing, ...(trying ? { [trying.slot]: trying.id } : {}) });
// The same, but first the screen shows what was tapped: something she wears for the first time takes a moment to make
let dressing = 0;
function dressSoon() {
  const now = ++dressing;
  requestAnimationFrame(() => setTimeout(() => { if (now === dressing) pickedAgain(); }));
}

function drawShop() {
  $("purse").lastElementChild.textContent = save.coins;
  drawDiamonds();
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
  const price = (parent, words, item) => {
    const e = make("em", "", words + " ", parent);
    e.append(priceIcon(item), " " + item.price);
  };
  // Two bars, see climberStats() in save.js. The outline is how far you can upgrade
  const drawStats = (stats, parent) => {
    const list = make("div", "stats", undefined, parent);
    for (const [id, word] of [["strength", "Strength"], ["endurance", "Endurance"]]) {
      make("b", "", word, list);
      const bar = make("div", "stat", undefined, list), now = Math.round(stats[id]);
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", `${now} out of 100` + (stats.most ? `, up to ${stats.most} with upgrades` : ""));
      if (stats.most) make("i", "most", undefined, bar).style.width = stats.most + "%";
      make("i", "now", undefined, bar).style.width = now + "%";
    }
    if (stats.most) make("small", "", "The outline shows how far you can upgrade.", list);
  };
  // A name with a question mark beside it, which shows and hides the explanation
  const nameAndText = (id, name, text, box, question = "What does " + name + " do?", stats) => {
    const line = make("div", "name", undefined, box), about = make("p", "about", text, box);
    make("b", "", name, line);
    const ask = make("button", "ask", "?", line);
    ask.setAttribute("aria-label", question);
    if (stats) drawStats(stats, box);
    const show = () => { about.hidden = !explained.has(id); if (stats) box.querySelector(".stats").hidden = about.hidden; ask.setAttribute("aria-expanded", !about.hidden); };
    ask.onclick = () => { if (!explained.delete(id)) explained.add(id); sound.tick(); show(); };
    show();
  };

  if (shopTab === "maps") {
    for (const m of MAPS) {
      const owned = canClimb(m.id), level = m.id === "gym" && GYM_LEVELS[save.gymLevel], box = make("div", "map" + (map === m ? " on" : "") + (!owned && save.coins < m.price ? " poor" : ""));
      make("div", "view", undefined, box).style.backgroundImage = `url(${MAP_PICTURES[m.id]})`;
      nameAndText("map-" + m.id, m.name, m.text, box, "What is " + m.name + " like?");
      if (m.threes) { const worth = make("span", "worth", undefined, box.querySelector(".about")); make("i", "coin rich", undefined, worth); worth.append(" The big glowing coins are worth 3!"); }
      const best = save.bests[level ? level.best : m.id];
      if (best) make("p", "", `Best climb${level ? " on " + level.name : ""}: ${best}m`, box);
      // This button reaches over the whole card, all but the question mark and the explanation
      const b = make("button", "pick", undefined, box);
      if (map === m) make("em", "", "You climb this one", b);
      else if (owned) make("em", "", !m.price || save.maps.includes(m.id) ? "Click to climb this one" : "Free for now! Click to climb", b);
      else price(b, save.coins < m.price ? "Need" : "Buy for", m);
      b.setAttribute("aria-label", `${m.name}: ${b.textContent}${owned ? "" : " coins"}`);
      b.onclick = () => pickMap(m);
    }
    return;
  }
  if (shopTab === "boosts") {
    make("h3", "", swapIn ? `Equip ${boostById(swapIn).name}` : "Your three boosts");
    make("p", "note", swapIn ? "Which boost should it replace?" : "Chests on platforms hold one of the three boosts you have equipped.");
    for (const boost of BOOSTS) {
      const on = save.boosts.includes(boost.id);
      const box = make("div", "upgrade equip" + (on ? " on" : ""));
      make("div", "icon", undefined, box).innerHTML = `<svg viewBox="0 0 32 32">${boost.icon}</svg>`;
      nameAndText("boost-" + boost.id, boost.name, boost.about, box);
      if (!ownsBoost(boost)) {
        make("p", "next", `${boost.now} ${boost.says(boost.levels[0])}`, box);
        const get = make("button", boost.price > save.coins ? "poor" : "", "Buy ", box);
        make("i", "coin", undefined, get);
        get.append(" " + boost.price);
        get.setAttribute("aria-label", `Buy ${boost.name} for ${boost.price} coins`);
        get.onclick = () => buyBoost(boost.id);
        continue;
      }
      // There are always three equipped, so one can only be replaced by another
      const waits = swapIn === boost.id, b = make("button", on && swapIn ? "" : on || waits ? "poor" : "", on ? (swapIn ? "Replace" : "Equipped") : waits ? "Cancel" : "Equip", box);
      b.disabled = on && !swapIn;
      b.onclick = () => (on ? swapBoost(boost.id) : chooseSwap(waits ? null : boost.id));
      // Its six upgrades, in pairs: every pair makes the boost better
      const { boostPrices: prices, upgradesPerBoostLevel: pair } = SETTINGS, had = save.boostUpgrades[boost.id], cost = prices[had], level = boostLevel(boost.id);
      const dots = make("div", "dots tiers", undefined, box), left = (level + 1) * pair - had;
      prices.forEach((_, i) => make("i", (i < had ? "on" : "") + (i % pair === pair - 1 ? " last" : ""), undefined, dots));
      const words = make("p", "next", `${boost.now} ${boost.says(boost.levels[level])}`, box);
      make("span", "", cost === undefined ? "You have it all!" : `${left} more ${left === 1 ? "upgrade" : "upgrades"} to ${boost.says(boost.levels[level + 1])}`, words);
      const buy = make("button", "buy" + (cost > save.coins ? " poor" : ""), cost === undefined ? "Full" : undefined, box);
      if (cost !== undefined) { make("i", "coin", undefined, buy); buy.append(" " + cost); buy.setAttribute("aria-label", `Upgrade ${boost.name} for ${cost} coins`); }
      buy.disabled = cost === undefined;
      buy.onclick = () => upgradeBoost(boost.id);
    }
    make("div", "soon", "More boosts coming soon");
    return;
  }
  if (shopTab === "clothes") {
    const names = make("div", "shelves");
    for (const [id, name] of SHELVES.filter(([id]) => !pickedCharacter() || WARM[id])) {
      make("button", id === shelf ? "on" : "", name, names).onclick = () => { if ((id === "bag") !== (shelf === "bag")) showBack(id === "bag"); shelf = id; sound.tick(); drawShop(); goods.scrollTop = 0; dressSoon(); };
    }
  }
  if (shopTab === "climber") {
    const who = make("div", "who");
    for (const [id, word] of [["girl", "Girl"], ["boy", "Boy"]]) {
      const b = make("button", save.who === id && !meeting ? "on" : "", word, who);
      b.dataset.who = id;
      b.onclick = () => { meeting = save.character = null; chooseWho(id); storeSave(); drawShop(); };
    }
    // A tap picks a character that is open or won. The others it only shows
    for (const c of CHARACTERS) {
      const b = make("button", meeting === c ? "on" : "", (hasCharacter(c) ? "" : "🔒 ") + c.name.split(" ")[0], who);
      b.dataset.who = c.id;
      b.onclick = () => { meeting = c; if (hasCharacter(c)) { save.character = c.id; storeSave(); } sound.tick(); drawShop(); dressSoon(); };
    }
    if (meeting) {
      const box = make("div", "character");
      nameAndText("character-" + meeting.id, meeting.name, meeting.about, box, "Who is " + meeting.name + "?", climberStats(meeting));
      // A lightning bolt in a circle, as on the button, beside the name of everyone with a super power
      if (meeting.power) {
        const bolt = make("i", "bolt", undefined, box);
        bolt.setAttribute("role", "img");
        bolt.setAttribute("aria-label", "Has a super power");
        bolt.append(document.querySelector("#power svg").cloneNode(true));
        box.querySelector(".ask").before(bolt);
      }
      const { open, prize, boy } = meeting, he = boy ? "He" : "She", him = boy ? "him" : "her", his = boy ? "his" : "her", mine = hasCharacter(meeting);
      const plays = `${he} has no upgrades, and only winter clothes go over ${his} own. In races you are your own girl or boy.`;
      make("div", "soon", open ? "Locking soon" : !prize ? "Coming soon" : mine ? "Unlocked" : "Locked", box);
      make("p", "", open ? `Everyone can climb as ${him} for now. Later you will unlock ${him} by climbing routes. ${plays}`
        : !prize ? "You will unlock this climber by climbing routes."
        : mine ? `You won ${him} on ${MAPS.find((m) => m.id === prize.map).name}! ${plays}` : prize.how, box);
    } else {
      const name = save.who === "boy" ? "Boy" : "Girl";
      nameAndText("character-" + save.who, name, ABOUT_CLIMBER, make("div", "character"), "Who is the " + name.toLowerCase() + "?", climberStats());
      drawLook(make("div", "look"));
    }
  } else if (shopTab === "clothes") {
    const slot = shelf;
    if (pickedCharacter()) make("p", "note", `${pickedCharacter().name} has ${pickedCharacter().boy ? "his" : "her"} own clothes. Only winter clothes go over them.`);
    if (slot === "bag") make("p", "note", hasBag() ? "Every 5 chalk upgrades get you a new bag, and these designs are for sale too." : `Get your first chalk bag with ${STEPS - save.upgrades.chalk} more chalk upgrades. After that you can buy more designs here.`);
    if (slot === "boots") make("p", "note", "Only for the snowy mountain. On the other maps they come off by themselves.");
    const cold = onSnow() && missingWarm().includes(slot), wanted = (c) => cold && isWarm(c);
    if (cold) make("p", "note need", `It is freezing on the snowy mountain! ${CLOTHES.some((c) => wanted(c) && ownsItem(c)) ? `Put on your ${WARM[slot].name} to climb it.` : `You need ${WARM[slot].one} to climb it.`}`);
    const row = make("div", "goods");
    for (const item of CLOTHES.filter((c) => c.slot === slot && (pickedCharacter() ? isWarm(c) : canWear(c, save.who))).sort((a, b) => wanted(b) - wanted(a))) {   // the warm ones first when she needs them
      const owned = ownsItem(item), locked = item.slot === "bag" && !owned && (item.level || !hasBag()), on = !(trying && trying.slot === slot) && clothesOn()[slot] === item.id;
      const b = make("button", "item" + (on || trying === item ? " on" : "") + (!owned && (locked || (trying === item && tooDear(item))) ? " poor" : ""), undefined, row);
      showThumb(item, make("div", "swatch", undefined, b));
      make("span", "", item.name, b);
      if (wanted(item)) b.classList.add("wanted");
      if (on) make("em", "", pickedCharacter() ? "Take off" : "Wearing", b);
      else if (owned) make("em", "", "Wear", b);
      else if (locked) make("em", "", `Chalk level ${item.level || 1}`, b);
      else {   // the price is on a line of its own
        const e = make("em", "", trying === item ? "Buy" : "Try on", b);
        e.append(document.createElement("br"), trying === item ? "Need " : "", priceIcon(item), " " + item.price);
      }
      b.onclick = () => pickClothes(item);
    }
    // On a narrow phone the row of shelves scrolls sideways: keep the chosen one in view.
    // This measures the page, so it comes last: with the clothes not there yet, the list would jump to the top.
    const names = goods.querySelector(".shelves"), chosen = names.querySelector(".on");
    names.scrollLeft = chosen.offsetLeft - (names.clientWidth - chosen.offsetWidth) / 2;
  } else if (pickedCharacter()) {
    make("p", "note", `${pickedCharacter().name} has no upgrades: ${pickedCharacter().boy ? "he" : "she"} always climbs the same. Pick Girl or Boy under Climber to use yours and buy more.`);
  } else {
    for (const u of UPGRADES) {
      const level = save.upgrades[u.id], prices = pricesFor(u.id), cost = prices[level];
      const box = make("div", "upgrade");
      box.dataset.upgrade = u.id;
      nameAndText("upgrade-" + u.id, u.name, u.text, box);
      if (u.id === "chalk") showThumb(clothesById("bag-" + Math.min(bigLevel("chalk") + 1, prices.length / STEPS)), make("div", "swatch bag", undefined, box));
      // The next pair of shoes, or the best pair once you have it
      if (u.id === "shoes") { const pair = Math.min(shoePair() + 1, prices.length / STEPS); showThumb(shoePicture(pair), make("div", "swatch", undefined, box)); }
      const dots = make("div", "dots", undefined, box);
      // The steps towards the next big level. The first pair of shoes takes one step, and the second comes at the second big level
      const full = cost === undefined, big = u.id === "shoes" ? shoePair() : bigLevel(u.id);
      const from = u.id === "shoes" && big < 2 ? big : big * STEPS, steps = u.id === "shoes" && big < 2 ? (big ? STEPS * 2 - 1 : 1) : STEPS, done = full ? steps : level - from, left = steps - done;
      if (u.id === "strength") {   // all six tiers, in pairs: one pair for each build
        dots.classList.add("tiers");
        prices.forEach((_, i) => make("i", (i < level ? "on" : "") + (i % TIERS === TIERS - 1 ? " last" : ""), undefined, dots));
      } else for (let i = 0; i < steps; i++) make("i", i < done ? "on" : "", undefined, dots);
      const next = { chalk: big ? "the next chalk bag" : "your first chalk bag", shoes: big ? "the next pair" : "your first pair" }[u.id];
      const toBuild = (big + 1) * TIERS - level;
      make("p", "next", full ? "You have it all!" : u.id === "strength" ? `Tier ${level} of ${prices.length}. ${toBuild} more to open ${BUILDS[big + 1].toLowerCase()}` : `${left} more ${left === 1 ? "upgrade" : "upgrades"} to ${next}`, box);
      const b = make("button", cost > save.coins ? "poor" : "", cost === undefined ? "Full" : undefined, box);
      if (cost !== undefined) { make("i", "coin", undefined, b); b.append(" " + cost); }
      b.disabled = cost === undefined;
      b.onclick = () => { viewUpgrade(u.id); buyUpgrade(u.id); };
      if (u.id === "strength") {
        const builds = make("div", "builds", undefined, box);
        BUILDS.forEach((name, i) => {
          const open = buildOpen(i), on = currentBuild() === i, pick = make("button", (on ? "on" : "") + (open ? "" : " locked"), undefined, builds);
          make("i", "", undefined, pick).style.backgroundImage = `url(${SHOP_PICTURES[`${save.who || "girl"} build ${i}`] || buildPicture(save.who || "girl", i)})`;
          make("span", "", name, pick);
          make("em", "", on ? "You" : open ? "Pick" : `Tier ${i * TIERS}`, pick);
          pick.disabled = !open;
          if (!open) pick.title = `Opens at strength tier ${i * TIERS}`;
          pick.onclick = () => pickBuild(i);
        });
      }
    }
  }
}

for (const t of document.querySelectorAll(".tab")) t.onclick = () => { trying = null; shopTab = t.dataset.tab; meetPicked(); swapIn = null; explained.clear(); upgradeInView = "chalk"; $("goods").scrollTop = 0; showBack(shopTab === "clothes" ? shelf === "bag" : closeUp() === "bag" && hasBag()); sound.tick(); drawShop(); };
$("close").onclick = closeShop;
for (const id of ["open-shop", "over-shop"]) $(id).onclick = () => { sound.start(); openShop("maps"); };

// Drag to turn her around and see all sides. The camera and the shop stay where they are
let dragging = false, dragX = 0;
$("game").addEventListener("pointerdown", (e) => { dragging = true; dragX = e.clientX; });
window.addEventListener("pointerup", () => { dragging = false; });
window.addEventListener("pointercancel", () => { dragging = false; });
window.addEventListener("pointermove", (e) => {
  if (dragging && game.shopping) game.turn += (e.clientX - dragX) * 0.011;
  dragX = e.clientX;
});
