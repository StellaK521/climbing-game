// Boosts: what is inside the chests. She opens a chest with E, and the boost in it starts by itself.
// SETTINGS says how long boosts last and how strong they are.

const whileClimbing = () => game.mode !== "platform" && game.mode !== "mantle";   // no time is lost while she rests

const BOOSTS = [
  {
    id: "chalk", name: "Chalk", text: "Chalk! Full strength and a stronger grip",
    seconds: () => SETTINGS.chalkSeconds,
    runs: whileClimbing,
    icon: '<path d="M6 12h20l-2.2 14.5a3 3 0 0 1-3 2.5h-9.6a3 3 0 0 1-3-2.5z" fill="#4f8fd9"/><path d="M5.5 12.500C5 7 9 8 10 5.500c1-2.5 5-2.5 6-.5 1.5-2 5-1.5 5.5 1C22 8.5 27 7 26.5 12.500z" fill="#fff"/><path d="M5 11h22v3.600H5z" fill="#2f66ab"/>',
    start() { game.strength = maxStrength(); },
  },
  {
    id: "magnet", name: "Magnet", text: "Magnet! Coins fly to you",
    seconds: () => SETTINGS.magnetSeconds,
    runs: whileClimbing,
    icon: '<path d="M5 6v11a11 11 0 0 0 22 0V6h-7v11a4 4 0 0 1-8 0V6z" fill="#e2412f"/><path d="M5 4h7v6H5zM20 4h7v6h-7z" fill="#e9edf2"/>',
    start() {},
  },
];
const boostById = (id) => BOOSTS.find((b) => b.id === id);

let boosts = {};   // the ones that are on: id -> seconds left
const boosted = (id) => boosts[id] > 0;

function clearBoosts() {
  boosts = {};
  game.opening = null;   // { chest, t } while she opens a chest
}

function startBoost(id) {
  const b = boostById(id);
  boosts[id] = b.seconds();
  b.start();
  say(b.text);
  sound.boost();
  puff(body.chest.p, 14, { size: 18, speed: 120 });
}

// ---------- Opening a chest ----------

const chestHere = () => {
  const { deck } = game.at;
  return game.mode === "platform" && !game.over && !game.aim && !game.opening && deck.chest && !deck.chest.open && chestNear(deck, game.at.a) * 150 < 46 ? deck.chest : null;
};

function openChest() {
  const chest = chestHere();
  if (chest) game.opening = { chest, t: 0 };
}

// She first walks to the middle of the chest. Says which way: -1, 0 or 1.
function towardsChest() {
  const across = turnBetween(game.at.a, game.opening.chest.a) * game.at.rad;
  return game.opening.t === 0 && Math.abs(across) > 12 ? Math.sign(across) : 0;
}

// How far she is bent down to the chest, from 0 to 1
const bentDown = () => (game.opening ? smooth(game.opening.t / 0.3) * (1 - smooth((game.opening.t - 0.7) / 0.35)) : 0);

const LID_TIME = 0.4, ITEM_TIME = 1.4;   // seconds until the lid is open, and until she has the boost

function updateBoosts(dt) {
  const { opening } = game;
  if (opening) {
    if (game.mode !== "platform" || game.over) game.opening = null;
    else if (opening.t > 0 || (!towardsChest() && Math.abs(game.walk.speed) < 30)) opening.t += dt;
    const { chest } = opening;
    if (opening.t > 0.32 && !chest.open) {
      Object.assign(chest, { open: true, t: 0, boost: BOOSTS[Math.floor(Math.random() * BOOSTS.length)].id });
      sound.chest();
    }
    if (opening.t > 1.05) game.opening = null;
  }
  for (const { chest } of tree.platforms) {
    if (!chest || !chest.open) continue;
    chest.t += dt;
    if (chest.t > ITEM_TIME && !chest.given) {
      chest.given = true;
      if (!game.over) startBoost(chest.boost);
    }
  }
  for (const id in boosts) {
    if (boosts[id] <= 0 || game.over || !boostById(id).runs()) continue;
    boosts[id] -= dt;
    if (boosts[id] <= 0) sound.boostEnd();
  }
  pullCoins(dt);
  // Chalk dust falls from the hand that holds on
  if (boosted("chalk") && game.mode === "hold" && Math.random() < dt * 9) puff(body.hands[game.hand].p, 1, { size: 9, speed: 26, fall: 40 });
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

// Runs every frame: lids that swing open, and the boosts that come out
function drawChests() {
  for (const { chest } of tree.platforms) {
    if (!chest || !chest.open || !chest.model) continue;
    const { root, lid } = chest.model, t = chest.t, turn = clamp(t / LID_TIME, 0, 1);
    lid.rotation.x = -1.25 * (1 - Math.pow(1 - turn, 3)) - Math.sin(Math.min(1, t / 0.7) * Math.PI * 2) * 0.09;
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
    item.rotation.y = t * 5;
  }
}
const _boost = new THREE.Vector3();

// ---------- On the screen ----------

function drawBoosts() {
  const chest = chestHere();
  if (chest) {
    // The key to press, above the chest
    const s = flat({ a: chest.a, rad: chest.rad, h: game.at.h + 62 }), p = toScreen({ x: s.x, y: s.h, z: s.z }), y = p.y + Math.sin(view.time * 4) * 3;
    ctx.font = "24px 'Lilita One', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const words = "Open", wide = 34 + 10 + ctx.measureText(words).width, x = p.x - wide / 2;
    ctx.fillStyle = "rgba(38,22,14,.84)";
    ctx.beginPath(); ctx.roundRect(x - 13, y - 25, wide + 26, 50, 15); ctx.fill();
    ctx.fillStyle = "#fff6df";
    ctx.beginPath(); ctx.roundRect(x, y - 17, 34, 34, 8); ctx.fill();
    ctx.fillText(words, x + 44, y + 1);
    ctx.fillStyle = "#3a2317";
    ctx.textAlign = "center";
    ctx.fillText("E", x + 17, y + 1);
    ctx.textBaseline = "alphabetic";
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
    b.box.querySelector("i").style.width = (left / b.seconds()) * 100 + "%";
  }
  $("strength").classList.toggle("chalked", boosted("chalk"));
}
