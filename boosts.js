// Boosts: what is inside the chests. She opens a chest with E, and the boost in it starts by itself.
// SETTINGS says how long boosts last and how strong they are.

const whileClimbing = () => !["platform", "mantle", "stepdown", "chute"].includes(game.mode);   // no time is lost while she rests, or hangs from her parachute

// How far a boost is upgraded: every two upgrades are one level. In a race everyone has the same boosts, without upgrades.
const boostLevel = (id) => (race.on ? 0 : Math.floor(save.boostUpgrades[id] / SETTINGS.upgradesPerBoostLevel));

// "levels" has a number for every level, and "says" puts one in words for the shop
const BOOSTS = [
  {
    id: "chalk", name: "Chalk", about: "Full strength at once, and you can stay on holds for longer. The time only runs while you climb.", text: "Chalk! Full strength and a stronger grip",
    levels: SETTINGS.chalkSeconds, now: "Lasts", says: (n) => `${n} seconds`,
    runs: whileClimbing,
    icon: '<path d="M6 12h20l-2.2 14.5a3 3 0 0 1-3 2.5h-9.6a3 3 0 0 1-3-2.5z" fill="#4f8fd9"/><path d="M5.5 12.500C5 7 9 8 10 5.500c1-2.5 5-2.5 6-.5 1.5-2 5-1.5 5.5 1C22 8.5 27 7 26.5 12.500z" fill="#fff"/><path d="M5 11h22v3.600H5z" fill="#2f66ab"/>',
    start() { game.strength = maxStrength(); },
  },
  {
    id: "magnet", name: "Magnet", about: "Coins close to you fly to you. The time only runs while you climb.", text: "Magnet! Coins fly to you",
    levels: SETTINGS.magnetSeconds, now: "Lasts", says: (n) => `${n} seconds`,
    runs: whileClimbing,
    icon: '<path d="M5 6v11a11 11 0 0 0 22 0V6h-7v11a4 4 0 0 1-8 0V6z" fill="#e2412f"/><path d="M5 4h7v6H5zM20 4h7v6h-7z" fill="#e9edf2"/>',
    start() {},
  },
  // Takes the place of the chest instead of going to her
  {
    id: "trampoline", name: "Trampoline", get text() { return hint("A trampoline! Jump with Space", "A trampoline! Tap the round button"); },
    get about() { return hint("Takes the place of the chest. Press Space on it to jump far up.", "Takes the place of the chest. Stand on it and tap the round button to jump far up."); },
    levels: SETTINGS.trampolineMetres, now: "Throws you", says: (n) => `${n} metres`,
    inPlace: true,
    icon: '<path d="M7 17l-2 11M25 17l2 11M16 19v10" stroke="#dfe6ee" stroke-width="2.600" stroke-linecap="round"/><ellipse cx="16" cy="16" rx="14" ry="5.500" fill="#2f86e0"/><ellipse cx="16" cy="15.500" rx="10.500" ry="3.500" fill="#33302f"/><path d="M16 11V3M12.500 6L16 2.500 19.500 6" fill="none" stroke="#ffc93c" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  // A backpack on her back: see parachute.js. The ones with a price have to be bought first
  {
    id: "parachute", name: "Parachute", price: SETTINGS.parachutePrice, text: "A parachute! It opens if you fall",
    about: "A backpack for your climber. If you fall while it is on, the parachute opens and you land on the platform below. The time only runs while you climb. When it is over, the backpack vanishes.",
    levels: SETTINGS.parachuteSeconds, now: "Stays on for", says: (n) => `${n} seconds`,
    runs: whileClimbing,
    icon: '<path d="M4 14a12 11 0 0 1 24 0z" fill="#e2412f"/><path d="M11 14c0-6 2.500-11 5-11s5 5 5 11z" fill="#fff4dc"/><path d="M4.500 14.500L14 25M27.500 14.500L18 25M11 14.500l4 9M21 14.500l-4 9" stroke="#dfe6ee" stroke-width="1.300" fill="none"/><rect x="11.500" y="22" width="9" height="8" rx="2.500" fill="#ffc93c"/>',
    start() {},
    end: () => losePack(),
  },
  // A glowing star: see double-coins.js
  {
    id: "double", name: "Double coins", price: SETTINGS.doublePrice, about: "Every coin you get counts for two. The time only runs while you climb.", text: "Double coins! Every coin counts for two",
    levels: SETTINGS.doubleSeconds, now: "Lasts", says: (n) => `${n} seconds`,
    runs: whileClimbing,
    icon: '<circle cx="16" cy="16.500" r="15.500" fill="#ffd75e" opacity=".28"/><path d="M14.5 3.1Q16.0 1.0 17.5 3.1L20.8 7.8Q21.8 9.1 23.3 9.5L28.8 11.3Q31.2 12.1 29.7 14.1L26.3 18.8Q25.3 20.0 25.3 21.6L25.4 27.4Q25.4 29.9 23.0 29.1L17.5 27.3Q16.0 26.8 14.5 27.3L9.0 29.1Q6.6 29.9 6.6 27.4L6.7 21.6Q6.7 20.0 5.7 18.8L2.3 14.1Q0.8 12.1 3.2 11.3L8.7 9.5Q10.2 9.1 11.2 7.8z" fill="#ffc41f" stroke="#ffe99a" stroke-width="1"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10.500 13.800l4.600 7M15.100 13.800l-4.600 7M17.600 15.600c0-2.600 4.300-2.500 4.300.2 0 1.900-4.300 3-4.300 5h4.500" stroke="#7a3a00" stroke-width="3.600"/><path d="M10.500 13.800l4.600 7M15.100 13.800l-4.600 7M17.600 15.600c0-2.600 4.300-2.500 4.300.2 0 1.900-4.300 3-4.300 5h4.500" stroke="#fff" stroke-width="1.800"/></g>',
    start() {},
  },
];
// These are only in the chests of a race, never in the shop. "keep": she keeps it until she uses it, so it has no time
const RACE_BOOSTS = [
  { id: "lasso", name: "Lasso", get text() { return hint("A lasso! Press F to catch the player above you", "A lasso! Tap its button to catch the player above you"); }, keep: true, start: () => lasso.get() },
  { id: "banana", name: "Banana peel", get text() { return hint("A banana peel! Press G to leave it on a hold", "A banana peel! Tap its button to leave it on a hold"); }, keep: true, start: () => banana.get() },
];
const boostById = (id) => [...BOOSTS, ...RACE_BOOSTS].find((b) => b.id === id);
// The seconds it lasts, or the metres it throws you. In a race every trampoline throws as high as a fully upgraded one
const boostPower = (id) => {
  const { levels } = boostById(id);
  return race.on && id === "trampoline" ? levels[levels.length - 1] : levels[boostLevel(id)];
};

const ownsBoost = (b) => !b.price || save.boostsBought.includes(b.id);

// The equipped boosts are the ones that can be in a chest. There are always three. An older save can have
// fewer: then the first ones she has fill it up.
function tidyBoosts() {
  const owned = BOOSTS.filter(ownsBoost).map((b) => b.id);
  save.boosts = [...new Set([...save.boosts.filter((id) => owned.includes(id)), ...owned])].slice(0, SETTINGS.boostSlots);
}
tidyBoosts();

// Another boost can only take the place of one that is equipped. This is the one that waits for a place in the shop
let swapIn = null;
function chooseSwap(id) {
  swapIn = id;
  sound.tick();
  drawShop();
  if (id) $("goods").scrollTop = 0;
}
function swapBoost(out) {
  save.boosts = save.boosts.map((id) => (id === out ? swapIn : id));
  storeSave();
  chooseSwap(null);
}

// Right after buying a boost she can choose its place
function buyBoost(id) {
  if (!pay(boostById(id).price)) return;
  save.boostsBought.push(id);
  storeSave();
  chooseSwap(id);
}

function upgradeBoost(id) {
  const cost = SETTINGS.boostPrices[save.boostUpgrades[id]];
  if (cost === undefined || !pay(cost)) return;
  save.boostUpgrades[id]++;
  storeSave();
  drawShop();
}

let boosts = {};   // the ones that are on: id -> seconds left
const boosted = (id) => boosts[id] > 0;

function clearBoosts() {
  boosts = {};
  game.opening = null;   // { chest, t } while she opens a chest
  game.bounce = null;    // { chest, t, to, step } while she jumps off a trampoline
  clearParachute();
  lasso.reset();
  banana.reset();
}

function startBoost(id) {
  const b = boostById(id);
  if (!b.keep) boosts[id] = boostPower(id);
  b.start();
  say(b.text);
  sound.boost();
  puff(body.chest.p, 14, { size: 18, speed: 120 });
}

// ---------- Opening a chest ----------

const allChests = () => [...tree.platforms, ...tree.juts].flatMap(chestsOn);
const chestHere = () => {
  const { deck, under, a, rad } = game.at;
  if (game.over || game.aim || game.opening || game.bounce || lasso.holds()) return null;
  // On top of a thick branch or a rock she has one hand free for it
  if (game.mode === "hold" && under) return standsOnJut() ? chestsOn(under).find((c) => !c.open) || null : null;
  if (game.mode !== "platform") return null;
  return chestsOn(deck).find((c) => (c.trampoline ? Math.abs(turnBetween(c.a, a)) * rad < 40 : !c.open && Math.abs(turnBetween(c.a, a)) * R < 46)) || null;
};

function openChest() {
  const chest = chestHere();
  if (chest && !chest.trampoline) game.opening = { chest, t: 0 };
}

// She first walks to the middle of the chest. Says which way: -1, 0 or 1.
function towardsChest() {
  if (game.mode === "hold") return 0;
  const across = turnBetween(game.at.a, game.opening.chest.a) * game.at.rad;
  return game.opening.t === 0 && Math.abs(across) > 12 ? Math.sign(across) : 0;
}

// How far she is bent down to the chest, from 0 to 1
const bentDown = () => (game.opening && game.mode === "platform" ? smooth(game.opening.t / 0.3) * (1 - smooth((game.opening.t - 0.7) / 0.35)) : 0);

// Seconds until the lid is open, until she has the boost, and until a chest turns into a trampoline
const LID_TIME = 0.4, ITEM_TIME = 1.4, POOF_TIME = 0.95;

function updateBoosts(dt) {
  const { opening } = game;
  if (opening) {
    if (game.over || (game.mode !== "platform" && !(game.mode === "hold" && game.at.under && chestsOn(game.at.under).includes(opening.chest)))) game.opening = null;
    else if (opening.t > 0 || (!towardsChest() && Math.abs(game.walk.speed) < 30)) opening.t += dt;
    const { chest } = opening;
    if (opening.t > 0.32 && !chest.open) {
      const some = save.boosts.filter((id) => (!chest.loose || !boostById(id).inPlace) && !(onCap() && ["magnet", "double"].includes(id)));   // no trampoline on a branch, and nothing for coins where there are none
      Object.assign(chest, { open: true, t: 0, boost: race.on ? raceBoost(chest) : some[Math.floor(Math.random() * some.length)] });
      sound.chest();
    }
    if (opening.t > 1.05) game.opening = null;
  }
  for (const chest of allChests()) {
    if (!chest.open) continue;
    chest.t += dt;
    if (chest.t > (boostById(chest.boost).inPlace ? POOF_TIME : ITEM_TIME) && !chest.given) {
      chest.given = true;
      if (boostById(chest.boost).inPlace) appear(chest);
      else if (!game.over) startBoost(chest.boost);
    }
  }
  updateBounce(dt);
  lasso.update(dt);
  banana.update(dt);
  for (const id in boosts) {
    if (boosts[id] <= 0 || game.over || !boostById(id).runs()) continue;
    boosts[id] -= dt;
    if (boosts[id] > 0) continue;
    sound.boostEnd();
    boostById(id).end?.();
  }
  pullCoins(dt);
  // Chalk dust falls from the hand that holds on
  if (boosted("chalk") && game.mode === "hold" && Math.random() < dt * 9) puff(body.hands[game.hand].p, 1, { size: 9, speed: 26, fall: 40 });
  if (boosted("double") && !game.over && Math.random() < dt * 7) puff(body.chest.p, 1, { colour: "#ffe27a", size: 9, speed: 110, long: 0.9, opacity: 0.9, fall: -20 });
}

// The magnet. Coins go around the trunk, not through it, and faster and faster. Once one is on its way it
// always arrives, also when the magnet has just run out.
function pullCoins(dt) {
  if (game.over || game.mode === "swept") return;
  const me = placeOf(body.chest.p, 0), on = boosted("magnet");
  for (const c of tree.coins) {
    if (c.taken || !(on || c.pulled)) continue;
    const across = turnBetween(c.a, me.a), up = me.h - c.h, out = me.rad + 14 - c.rad, far = Math.hypot(across * R, up, out);
    if (!c.pulled && far > SETTINGS.magnetMetres * PX) continue;
    c.pulled = (c.pulled || 0) + dt;
    const step = (90 + 1500 * c.pulled * c.pulled) * dt;
    if (step >= far || far < 26) { takeCoin(c); continue; }
    c.a += across * (step / far);
    c.h += up * (step / far);
    c.rad += out * (step / far);
  }
}

// ---------- The trampoline ----------

const TRAMPOLINE = { wide: 23, high: 13 };   // from the middle to the edge, and how high the mat is
const STEP_TIME = 0.75, SINK_TIME = 0.24;    // seconds to step on, and to sink into the mat

// The chest is gone in a puff of smoke, and there is a trampoline in its place
function appear(chest) {
  const { at } = game, near = at.deck && chestsOn(at.deck).includes(chest), was = near ? walkRad(at.deck, at.a) : 0;
  chest.trampoline = { a: chest.a, rad: chest.rad + 6, since: chest.t };
  if (near) at.aside = (at.aside || 0) + was - walkRad(at.deck, at.a);   // the path moved, but she did not
  const s = flat({ a: chest.a, rad: chest.rad, h: chest.h + 20 }), middle = new THREE.Vector3(s.x, s.h, s.z);
  puff(middle, 26, { colour: "#f4f1ea", size: 46, speed: 120, long: 1.1, opacity: 0.9, fall: -30 });
  puff(middle, 10, { colour: "#ffe08a", size: 12, speed: 210, long: 0.9 });
  sound.poof();
  say(boostById("trampoline").text);
}

// Is there a platform between this trampoline and a hold? She cannot go through the planks.
const planksBetween = (chest, p) => [...tree.platforms, ...tree.juts].some((d) => d.h > chest.h + 1 && d.h < p.h && (coveredBy(d, chest.a, 0.1) || coveredBy(d, p.a, 0.1)));

// Where it throws her: a hold about as high up as it can throw, and nearly straight above
function throwTo(chest, wide = 1) {
  const want = chest.h + boostPower("trampoline") * PX;
  let best = null, least = Infinity;
  for (const p of tree.points) {
    if ((p.kind !== "small" && p.kind !== "big") || p.goat || Math.abs(p.h - want) > 130 * wide || p.h < chest.h + 240) continue;
    const across = Math.abs(turnBetween(p.a, chest.a)) * R;
    if (across > 150 * Math.min(wide, 2) || planksBetween(chest, p)) continue;
    const cost = Math.abs(p.h - want) + across * 0.8 + (reachable(p).some((q) => q.h > p.h + 12 && !q.goat && !isDyno(p, q)) ? 0 : 90);
    if (cost < least) { least = cost; best = p; }
  }
  return best || (wide < 8 ? throwTo(chest, wide * 2) : null);   // nothing there: look farther
}

// How high the mat is under a foot. Beside the trampoline that is 0.
function matUnder(deck, foot) {
  const on = chestsOn(deck).some(({ trampoline: mat }) => {
    if (!mat) return false;
    const across = turnBetween(mat.a, foot.a);
    return Math.hypot(Math.sin(across) * foot.rad, Math.cos(across) * foot.rad - mat.rad) < TRAMPOLINE.wide + 5;
  });
  return on ? TRAMPOLINE.high - (game.bounce ? 9 * readyToJump() : 0) : 0;
}

function stepOn(chest) {
  const to = throwTo(chest);
  if (!to) { sound.no(); return; }
  game.target = null;
  const { a, rad } = game.at, mat = chest.trampoline, end = Math.max(mat.rad, R + 36);
  // She is quicker when she is already on it
  const far = Math.hypot(turnBetween(a, mat.a) * rad, end - rad);
  game.bounce = { chest, t: 0, to, a, rad, end, step: far < 5 ? 0.12 : STEP_TIME };
}

// How far she is down in her knees on the mat, from 0 to 1
const readyToJump = () => smooth((game.bounce.t - game.bounce.step) / SINK_TIME);

function updateBounce(dt) {
  const { at, bounce, walk } = game;
  if (!bounce) return;
  if (game.mode !== "platform" || game.over) { game.bounce = walk.slide = null; return; }
  bounce.t += dt;
  // She stands still in the walking code while this moves her to the middle of the mat, and down with it
  const mat = bounce.chest.trampoline, on = smooth(bounce.t / Math.max(0.1, bounce.step - 0.17));
  walk.slide = { a: bounce.a + turnBetween(bounce.a, mat.a) * on, rad: mix(bounce.rad, bounce.end, on) };
  if (bounce.t < bounce.step + SINK_TIME) return;

  // Up! The rest of it is a dyno that always arrives
  const { to } = bounce, start = body.chest.p.clone(), end = hangPoint(to, 74), distance = start.distanceTo(end);
  mat.left = view.time;
  game.bounce = walk.slide = null;
  const hand = flat(to).x > start.x ? 1 : 0;
  game.move = {
    to, from: at, t: 0, hand, caught: true, spot: gripPoint(to), dyno: true, trampoline: true, handFrom: body.hands[hand].p.clone(),
    distance, seconds: 0.5 + distance * 0.0012, gravity: 1100, start, end,
  };
  game.mode = "dyno";
  game.moves++;
  cam.shake = 5;
  sound.boing();
  puff(body.feet[0].p, 8, { size: 16, speed: 130 });
}

// ---------- Shapes ----------

const boostShapes = {
  // A round bag full of chalk
  chalk() {
    const g = new THREE.Group();
    const lathe = (points, material) => {
      const m = new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 28), material);
      m.castShadow = true;
      g.add(m);
    };
    const cloth = new THREE.MeshStandardMaterial({ color: "#3f7fcb", roughness: 0.9, side: THREE.DoubleSide });
    const trim = new THREE.MeshStandardMaterial({ color: "#28589a", roughness: 0.9 }), chalk = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.25 });
    lathe([[0, -11], [6.5, -11], [8.8, -9], [9.6, -3], [9.3, 4], [9.8, 8]], cloth);
    lathe([[9.3, 6], [10.8, 6.5], [10.8, 9], [9.3, 9.5]], trim);
    lathe([[9.5, 8], [8, 10.5], [5, 12.5], [0, 13.5]], chalk);
    return g;
  },
  // A red horseshoe with silver ends
  magnet() {
    const g = new THREE.Group();
    const red = new THREE.MeshStandardMaterial({ color: "#e2412f", roughness: 0.35, metalness: 0.1 }), silver = new THREE.MeshStandardMaterial({ color: "#eef2f6", roughness: 0.25, metalness: 0.4 });
    const add = (shape, material) => { const m = new THREE.Mesh(shape, material); m.castShadow = true; g.add(m); };
    add(new THREE.TorusGeometry(7.6, 3.4, 14, 30, Math.PI).rotateZ(Math.PI).translate(0, -2, 0), red);
    for (const x of [-7.6, 7.6]) {
      add(new THREE.CylinderGeometry(3.4, 3.4, 6, 20).translate(x, 1, 0), red);
      add(new THREE.CylinderGeometry(3.5, 3.5, 5.5, 20).translate(x, 6.7, 0), silver);
    }
    return g;
  },
};

const trampolineParts = () => {
  const { wide, high } = TRAMPOLINE, g = new THREE.Group();
  const add = (shape, colour, more) => {
    const m = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.5, ...more }));
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.TorusGeometry(wide, 2.6, 12, 44).rotateX(Math.PI / 2).translate(0, high - 1, 0), "#2f86e0");
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    add(new THREE.CylinderGeometry(1.5, 1.8, high - 1, 10).translate(Math.sin(a) * wide, (high - 1) / 2, Math.cos(a) * wide), "#dfe6ee", { metalness: 0.4, roughness: 0.3 });
  }
  // The mat, in rings so that its middle can go down
  const mat = add(new THREE.RingGeometry(0.01, wide - 1, 40, 8).rotateX(-Math.PI / 2), "#33302f", { side: THREE.DoubleSide, roughness: 0.8 });
  const star = add(new THREE.RingGeometry(6, 9, 36, 2).rotateX(-Math.PI / 2), "#ffc93c", { side: THREE.DoubleSide });
  for (const m of [mat, star]) m.userData.flat = m.geometry.attributes.position.array.slice();
  g.userData.bend = (down) => {
    for (const m of [mat, star]) {
      const p = m.geometry.attributes.position, was = m.userData.flat;
      for (let i = 0; i < p.count; i++) {
        const out = Math.hypot(was[i * 3], was[i * 3 + 2]) / wide;
        p.setY(i, high - 0.5 + (m === star ? 0.5 : 0) - down * (1 - out * out));
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }
  };
  return g;
};

function drawTrampoline(chest) {
  const { model, trampoline: mat } = chest;
  if (!model.trampoline) {
    for (const part of model.root.children) part.visible = false;
    model.trampoline = trampolineParts();
    model.trampoline.position.z = mat.rad - chest.rad;
    model.root.add(model.trampoline);
  }
  const t = chest.t - mat.since, free = mat.left === undefined ? 9 : view.time - mat.left;
  // It pops up, and the mat shakes after a jump
  model.trampoline.scale.setScalar(t < 0.5 ? smooth(t / 0.22) * (1 + Math.sin(clamp(t / 0.5, 0, 1) * Math.PI * 2) * 0.12) : 1);
  model.trampoline.userData.bend(game.bounce && game.bounce.chest === chest ? 9 * readyToJump() : 11 * Math.exp(-3.5 * free) * Math.cos(free * 30));
}

// Runs every frame: lids that swing open, and the boosts that come out
function drawChests() {
  for (const chest of allChests()) {
    if (!chest.open || !chest.model) continue;
    const { root, lid } = chest.model, t = chest.t, turn = clamp(t / LID_TIME, 0, 1);
    lid.rotation.x = -1.25 * (1 - Math.pow(1 - turn, 3)) - Math.sin(Math.min(1, t / 0.7) * Math.PI * 2) * 0.09;
    if (chest.trampoline) { drawTrampoline(chest); continue; }
    if (boostById(chest.boost).inPlace) {
      // It shakes harder and harder before it goes
      root.rotation.z = Math.sin(t * 55) * 0.09 * smooth((t - 0.3) / 0.6);
      continue;
    }
    if (t < ITEM_TIME && !chest.model.item) {
      chest.model.item = boostShapes[chest.boost]();
      root.add(chest.model.item);
    }
    const { item } = chest.model;
    if (!item) continue;
    item.visible = t < ITEM_TIME && t > 0.12;
    // Up out of the chest to above her head, where you can see it, a moment in the air, then to her
    const up = smooth((t - 0.12) / 0.6), over = smooth((t - 1.12) / 0.28);
    item.position.set(0, mix(14, 236, up) + Math.sin(t * 7) * 3 * up, mix(0, 30, up));
    if (over > 0) item.position.lerp(root.worldToLocal(rig.localToWorld(_boost.copy(body.chest.p))), over);
    item.scale.setScalar(mix(0.5, 1.7, up) * (1 - over * 0.6));
    item.rotation.y = item.userData.turn ? item.userData.turn(t, camera.getWorldPosition(_boost)) : t * 5;
  }
}
const _boost = new THREE.Vector3();

// ---------- On the screen ----------

// The key to press, above a spot
function drawPrompt(spot, key, words) {
  const p = toScreen(spot), y = p.y + Math.sin(view.time * 4) * 3;
  ctx.font = "900 24px 'Roboto Condensed', sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const cap = key === "E" ? 34 : ctx.measureText(key).width + 20, wide = cap + 10 + ctx.measureText(words).width, x = p.x - wide / 2;
  ctx.fillStyle = "rgba(38,22,14,.84)";
  ctx.beginPath(); ctx.roundRect(x - 13, y - 25, wide + 26, 50, 15); ctx.fill();
  ctx.fillStyle = "#fff6df";
  ctx.beginPath(); ctx.roundRect(x, y - 17, cap, 34, 8); ctx.fill();
  ctx.fillText(words, x + cap + 10, y + 1);
  ctx.fillStyle = "#3a2317";
  ctx.textAlign = "center";
  ctx.fillText(key, x + cap / 2, y + 1);
  ctx.textBaseline = "alphabetic";
}
function drawBoosts() {
  drawDoubleCoins();
  lasso.drawButton();
  banana.drawButton();
  const chest = chestHere();
  if (chest && !touch.on) {   // on a touch screen there is a button for it
    const s = flat({ a: chest.a, rad: chest.rad, h: chest.h + 62 });
    drawPrompt({ x: s.x, y: s.h, z: s.z }, ...(chest.trampoline ? ["Space", "Jump"] : ["E", "Open"]));
  }
  if (boosted("magnet") && !game.over) {
    // Rings that close in on her
    const c = body.chest.p, p = toScreen({ x: c.x, y: c.y, z: c.z });
    for (let i = 0; i < 3; i++) {
      const t = (view.time * 0.9 + i / 3) % 1;
      ring(p.x, p.y, mix(210, 40, t), `rgba(255,214,92,${0.6 * Math.sin(t * Math.PI)})`, 4);
    }
  }
  // The boosts that are on, each with a bar that runs out
  for (const b of BOOSTS) {
    const left = boosts[b.id] || 0;
    if (!b.box) {
      if (left <= 0) continue;
      b.box = document.createElement("div");
      b.box.className = "boost";
      b.box.innerHTML = `<svg viewBox="0 0 32 32">${b.icon}</svg><div><span>${b.name}</span><div class="bar"><i></i></div></div>`;
      $("boosts").append(b.box);
    }
    b.box.hidden = left <= 0;
    b.box.classList.toggle("ending", left < 1.5);
    b.box.querySelector("i").style.width = (left / boostPower(b.id)) * 100 + "%";
  }
  $("strength").classList.toggle("chalked", boosted("chalk"));
}
