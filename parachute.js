// The parachute boost: a backpack she wears for a while. If she falls, the parachute in it opens and takes her
// down to the platform below, where she can go on. If she does not fall in time, the backpack slips off.
// How long it stays on and what it costs is in SETTINGS.

const CHUTE = { wide: 80, tall: 46, gores: 12, up: 152, out: 185 };   // half its width, its height, its panels, how far it is above her chest, and how far from the bark she glides
const SLIP_TIME = 1.6;        // the backpack comes loose this many seconds before it slips off
const LAND_TIME = 0.6;        // seconds to stand up after she lands

// ---------- Shapes ----------

// A box with very round corners
function cushion(w, h, d, x = 0, y = 0, z = 0) {
  const g = new THREE.SphereGeometry(1, 36, 26), p = g.attributes.position, round = (v) => Math.sign(v) * Math.sqrt(Math.abs(v));
  for (let i = 0; i < p.count; i++) p.setXYZ(i, round(p.getX(i)) * w / 2 + x, round(p.getY(i)) * h / 2 + y, round(p.getZ(i)) * d / 2 + z);
  g.computeVertexNormals();
  return g;
}

const PACK = { wide: 25, tall: 35, deep: 12, middle: -8 };
const packMaterials = {
  cloth: new THREE.MeshStandardMaterial({ color: "#d8432c", roughness: 0.85 }), dark: new THREE.MeshStandardMaterial({ color: "#2b2d36", roughness: 0.8 }),
  bright: new THREE.MeshStandardMaterial({ color: "#ffc93c", roughness: 0.5 }),
};
// The backpack. It is as large as on her back, its outside points to z
function makePack() {
  const g = new THREE.Group(), { wide, tall, deep } = PACK, { cloth, dark, bright } = packMaterials;
  const add = (shape, material) => { const m = new THREE.Mesh(shape, material); m.castShadow = m.receiveShadow = true; g.add(m); };
  add(cushion(wide, tall, deep), cloth);
  add(cushion(wide * 0.98, 11, deep * 1.08, 0, tall / 2 - 5.5, 0.4), dark);             // the flap at the top
  add(cushion(wide * 0.74, 14, 5, 0, -tall / 2 + 9.5, deep / 2 - 0.4), cloth);          // a pocket
  add(cushion(wide * 0.76, 2, 2.4, 0, -tall / 2 + 16.4, deep / 2 + 1), dark);
  for (const s of [-1, 1]) add(cushion(2.2, tall * 0.62, 1.6, s * wide * 0.3, 1.5, deep / 2 + 0.1), dark);
  add(makeTube([V(-4, tall / 2 - 1), V(-3.4, tall / 2 + 3), V(3.4, tall / 2 + 3), V(4, tall / 2 - 1)], 0.8, 0.8, 14, 8), dark);
  add(new THREE.TorusGeometry(2.3, 0.75, 10, 22).translate(wide * 0.3, 2, deep / 2 + 1.7), bright);   // the ring to pull
  return g;
}
boostShapes.parachute = () => { const g = makePack(); g.scale.setScalar(0.72); return g; };

// The canopy: striped panels that bulge between the lines, with its rim at height 0
function makeCanopy() {
  const { wide, tall, gores } = CHUTE, at = [], colour = [], index = [], ACROSS = 6, DOWN_IT = 10;
  const colours = [new THREE.Color("#e2412f"), new THREE.Color("#fff4dc")];
  for (let k = 0; k < gores; k++) {
    const first = at.length / 3, c = colours[k % 2];
    for (let j = 0; j <= DOWN_IT; j++) for (let i = 0; i <= ACROSS; i++) {
      const u = i / ACROSS, v = 0.04 + 0.96 * (j / DOWN_IT), a = ((k + u) / gores) * Math.PI * 2, bulge = Math.sin(u * Math.PI);
      const r = wide * Math.sin(v * 1.75) * (1 + 0.05 * bulge * v), y = tall * (Math.cos(v * 1.75) + 0.18) / 1.18 + 5 * bulge * v * v;
      at.push(Math.sin(a) * r, y, Math.cos(a) * r);
      colour.push(c.r, c.g, c.b);
    }
    const row = ACROSS + 1;
    for (let j = 0; j < DOWN_IT; j++) for (let i = 0; i < ACROSS; i++) {
      const q = first + j * row + i;
      index.push(q, q + row, q + 1, q + 1, q + row, q + row + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, transparent: true }));
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}

// ---------- On her back ----------

// Everything on her back is measured from her chest, like the bodies: y is up and z comes out of her back
const pack = { holder: new THREE.Group(), bag: makePack(), straps: null, fits: "", z: 0, model, loose: null };
pack.holder.visible = false;
pack.holder.add(pack.bag);
pack.holder.scale.setScalar(SIZE);
model.bones.chest.add(pack.holder);

const packOn = () => boosted("parachute") || Boolean(game.chute);

// The pack lies against her back, and its straps go over whatever she wears
function fitPack() {
  const top = model.worn.top, key = model.shape.key + (top && top.uuid);
  if (key === pack.fits) return;
  pack.fits = key;
  const { bulk = 0, back } = top ? top.userData : {}, distance = skinDistance(model.shape), { tall, deep, middle } = PACK;
  let out = 0;
  for (let y = middle - tall * 0.4; y <= middle + tall * 0.4; y += 2) out = Math.max(out, back ? backAt(back, y) : backAt(model.shape, y) + bulk);
  pack.z = out + deep / 2 - 0.6;
  pack.bag.position.set(0, middle, pack.z);
  if (pack.straps) { pack.holder.remove(pack.straps); pack.straps.traverse((m) => m.geometry && m.geometry.dispose()); }
  pack.straps = new THREE.Group();
  const inside = pack.z - deep / 2 + 2;
  for (const s of [-1, 1]) {
    let high = 24;   // where her shoulder is
    while (high > 0 && distance(s * 11, high, 2) > 0) high -= 0.5;
    const over = [[10, high - 2.5, 7], [10.8, high, 2], [11, high - 2.5, -4], [11, high - 8, -9], [12, high - 15, -10], [14.5, -7, -7], [17, -11, 0], [15.5, -15, 7]]
      .map(([x, y, z]) => V(...onSkin(distance, [s * x, y, z], 1.3 + bulk)));
    const m = new THREE.Mesh(makeTube([V(s * 9, middle + tall / 2 - 6, inside), ...over, V(s * 10, middle - tall / 2 + 6, inside)], 1.5, 1.3, 60, 10), packMaterials.dark);
    m.castShadow = m.receiveShadow = true;
    pack.straps.add(m);
  }
  pack.holder.add(pack.straps);
}

// How far the pack comes out at a height, so that braids lie on top of it (see updateHair in climber.js)
function packBack(y) {
  if (!pack.holder.visible || model !== pack.model) return 0;
  const off = Math.abs(y - PACK.middle) / (PACK.tall / 2 + 3);
  return off < 1 ? (pack.z + PACK.deep / 2 + 1) * Math.sqrt(Math.sqrt(1 - off * off * off * off)) : 0;
}

// Too late: it slips off her back and falls away
function dropPack() {
  const c = body.chest.p;
  pack.loose = { ...fromMiddle(c), v: -20, t: 0, model: pack.loose ? pack.loose.model : makePack() };
  const { model: m } = pack.loose;
  m.scale.setScalar(SIZE);
  m.visible = true;
  rig.add(m);
  say("Your backpack slipped off!");
}

function drawPack(dt) {
  const on = packOn(), { holder, loose } = pack;
  holder.visible = on;
  if (on) {
    fitPack();
    // It hangs lower and wobbles before it slips off
    const slip = game.chute ? 0 : smooth(1 - boosts.parachute / SLIP_TIME);
    holder.position.set(Math.sin(view.time * 13) * slip * 2, -9 * slip, 2 * slip).multiplyScalar(SIZE);
    holder.rotation.set(0, 0, Math.sin(view.time * 13) * 0.09 * slip);
  }
  if (loose && loose.model.visible) {
    loose.t += dt;
    loose.v -= 1000 * dt;
    loose.h += loose.v * dt;
    loose.rad += 85 * dt;
    const s = flat(loose);
    loose.model.position.set(s.x, s.h, s.z);
    loose.model.rotation.set(loose.t * 2.6, 0, loose.t * 1.4);
    if (loose.t > 2) loose.model.visible = false;
  }
}

// ---------- The way down ----------

// A spot near her as an angle, a distance from the middle and a height, which stay the same when the view turns
function fromMiddle(p) {
  const m = flat({ a: 0, rad: 0, h: p.y });
  return { a: view.cam + Math.atan2(p.x - m.x, p.z - m.z), rad: Math.hypot(p.x - m.x, p.z - m.z), h: p.y };
}

// Where it takes her: on the tree the platform below, and on a cliff the ledge below that is the closest
function chuteLanding() {
  const c = body.chest.p, ledges = tree.platforms.filter((d) => d.ledge && d.h < c.y - 40);
  if (!ledges.length) return landingPlace();   // see race.js
  const { a } = fromMiddle(c);
  let best = null, least = Infinity;
  for (const deck of ledges) {
    // Not on the ends, and not on a chest or in a campfire
    for (let side = deck.lo + 50 / R; side <= deck.hi - 50 / R; side += 10 / R) {
      const cost = c.y - deck.h + Math.abs(turnBetween(a, side)) * R * 0.8 + (chestNear(deck, side) < 0.45 || (deck.fire && Math.abs(turnBetween(deck.fire.a, side)) * R < 60) ? 400 : 0);
      if (cost < least) { least = cost; best = { deck, side }; }
    }
  }
  const { deck, side } = best;
  return { kind: "platform", a: side, camA: side, h: deck.h, rad: walkRad(deck, side), r: 24, deck };
}

// She fell. Says whether there was a parachute to save her.
function openParachute(reason) {
  if (!boosted("parachute") || race.on || game.over || game.mode === "platform") return false;   // on a platform there is nothing to fall from
  delete boosts.parachute;   // it works once
  canopy.at = null;
  const at = chuteLanding(), from = fromMiddle(body.chest.p), low = from.h - at.h - STAND < 260;
  at.deck.time = 0;   // the dragon starts counting again
  Object.assign(game, { at, prev: null, mode: "chute", swing: 0 });
  game.chute = { ...from, v: clamp(body.chest.v.y, -300, 40), t: 0, wait: low ? 0.08 : 0.42, open: 0, sway: game.fallTurn, side: 0, down: 0 };
  body.tilt = 0;
  body.feet.forEach((f) => { f.step = f.place = null; });
  say(reason);
  return true;
}

// Moves her, instead of the ragdoll of an ordinary fall
const _chute = V(), _risers = [V(), V()];
function updateChute(dt) {
  const { chute, at } = game, { chest, hips, hands } = body, floor = at.h + STAND - 6;
  chute.t += dt;
  const flying = chute.t - chute.wait;
  if (flying < 0) chute.v -= 1150 * dt;
  else if (!chute.open) {
    sound.poof();
    cam.shake = 5;
    say("The parachute opened!");
  }
  if (flying >= 0) chute.open = Math.min(1, Math.max(0.01, flying / 0.5));

  const left = chute.h - floor, turn = turnBetween(chute.a, at.a), across = Math.abs(turn) * chute.rad;
  if (flying >= 0 && !chute.down) {
    // Fast from high up and soft at the end, and slower when she has to go far to the side
    const want = Math.min(clamp(left * 0.62, 100, 330), Math.max(12, left / (across / 400 + 0.05)));
    chute.v += (-want - chute.v) * (1 - Math.exp(-4.5 * dt));
  }
  if (!chute.down) {
    chute.h += chute.v * dt;
    const most = 420 / chute.rad * dt;
    chute.a += clamp(turn * (1 - Math.exp(-Math.max(1.4, (3 * -chute.v) / Math.max(30, left)) * dt)), -most, most);
    chute.rad += (mix(at.rad, R + CHUTE.out, smooth(left / 320)) - chute.rad) * (1 - Math.exp(-(left < 320 ? 7 : 2) * dt));
    if (chute.h <= floor && across < 14) {
      chute.down = 0.001;
      sound.step();
      puff(_w.set(chest.p.x, at.h + 6, chest.p.z), 8, { size: 16, speed: 90 });
    }
    chute.h = Math.max(chute.h, floor);
  } else chute.down += dt;

  // She swings under it, less and less
  chute.side = chute.sway * Math.sin(chute.t * 2.7) * (0.06 + 0.3 * Math.exp(-0.7 * chute.t)) * smooth(left / 200) * chute.open;
  const s = flat(chute.down ? { a: at.a, rad: at.rad, h: floor } : chute), dip = chute.down ? Math.sin(clamp(chute.down / LAND_TIME, 0, 1) * Math.PI) * 24 : 0;
  _chute.copy(chest.p);
  chest.p.set(mix(chest.p.x, s.x + Math.sin(chute.side) * 90, 1 - Math.exp(-22 * dt)), s.h - dip, mix(chest.p.z, s.z, 1 - Math.exp(-22 * dt)));
  chest.v.subVectors(chest.p, _chute).divideScalar(dt).clampLength(0, 500);
  hipsFollow(dt, 5, flying < 0 ? 500 : 170, flying < 0 ? 34 : 13);

  // Her feet hang until they touch the planks
  if (chute.down) standFeet(s.x, at.h, s.z, dt, 16);
  else body.feet.forEach((f, i) => {
    const kick = flying < 0 ? Math.sin(chute.t * 14 + i * Math.PI) * 22 : Math.sin(chute.t * 2.2 + i * 2) * 5;
    follow(f, _w.set(hips.p.x + (i ? 11 : -11) + Math.sin(chute.side) * -30, hips.p.y - LEG * (i ? 1.86 : 1.72), hips.p.z + 6 + kick), 11, dt);
    f.p.y = Math.max(f.p.y, at.h + 8);
  });
  // Her arms wave, then she holds on to the straps, and lets go when she stands
  hands.forEach((w, i) => {
    const o = i ? 1 : -1;
    if (flying < 0) _w.set(chest.p.x + o * 52, chest.p.y + 38 + Math.sin(chute.t * 15 + i * 2) * 22, chest.p.z + 6);
    else if (chute.down < 0.12) _w.set(chest.p.x + o * 25, chest.p.y + 66, chest.p.z + 1);
    else _w.set(chest.p.x + o * 32, chest.p.y - 46, chest.p.z + 6);
    follow(w, _w, chute.down ? 9 : 15, dt);
  });
  if (chute.down > LAND_TIME) {
    game.mode = "platform";
    Object.assign(game, { hand: 1, holdLeft: 1, walk: { dir: 0, last: 1, speed: 0, moved: 0, look: 0, aimNext: false } });
    game.warmth = Math.max(game.warmth, 25);   // on the snowy mountain: enough to walk to the fire
    canopy.gone = { t: chute.down };
    puff(_w.copy(chest.p).setZ(chest.p.z + 22), 9, { size: 17, speed: 50 });   // the empty backpack is gone
    game.chute = null;
    suggestTarget();
  }
}

// ---------- Drawing the parachute ----------

const canopy = { root: new THREE.Group(), cloth: makeCanopy(), lines: null, at: null, gone: null };
{
  const line = new THREE.CylinderGeometry(0.55, 0.55, 1, 5);
  canopy.lines = new THREE.InstancedMesh(line, new THREE.MeshStandardMaterial({ color: "#f3ead6", roughness: 0.9 }), CHUTE.gores);
  canopy.lines.frustumCulled = false;
  canopy.root.add(canopy.cloth);
  canopy.root.visible = canopy.lines.visible = false;
  rig.add(canopy.root, canopy.lines);
}
const _rim = V(), _line = V(), _spin = new THREE.Quaternion(), _long = V();

function drawCanopy(dt) {
  const { chute } = game, { root, cloth, lines } = canopy;
  if (chute && chute.open) canopy.gone = null;
  const flying = chute && chute.open && !chute.down, falling = chute && chute.down ? chute.down : canopy.gone ? (canopy.gone.t += dt) : 0;
  root.visible = Boolean(flying || (canopy.at && falling && falling < 1.1));
  lines.visible = Boolean(flying);
  if (!root.visible) { canopy.gone = null; return; }
  if (flying) {
    // Up from her shoulders, leaning away from the bark so that it never touches it
    const p = body.chest.p, { a, rad } = fromMiddle(p), away = Math.asin(clamp((R + 34 + CHUTE.wide - rad) / CHUTE.up, 0, 0.75)), out = a - view.cam;
    _line.set(Math.sin(out) * Math.sin(away) - Math.sin(chute.side) * 0.75, Math.cos(away), Math.cos(out) * Math.sin(away)).normalize();
    const pop = chute.open, wide = mix(0.14, 1, smooth(pop / 0.8)) * (1 + Math.sin(pop * Math.PI) * 0.1 + Math.sin(view.time * 5) * 0.012);
    root.position.copy(p).addScaledVector(_line, mix(70, CHUTE.up, smooth(pop * 1.6)));
    root.quaternion.setFromUnitVectors(UP, _line);
    root.scale.set(wide, mix(1.7, 1, smooth(pop / 0.8)), wide);
    cloth.material.opacity = 1;
    canopy.at = { ...fromMiddle(root.position), tip: away, side: Math.sign(chute.sway) };
    root.updateMatrix();
    for (let k = 0; k < CHUTE.gores; k++) {
      const turn = (k / CHUTE.gores) * Math.PI * 2, r = CHUTE.wide * Math.sin(1.75);
      _rim.set(Math.sin(turn) * r, 0, Math.cos(turn) * r).applyMatrix4(root.matrix);
      const side = Math.sin(turn) > 0.001 || k === 0 ? 1 : -1, from = _risers[side > 0 ? 1 : 0].set(side * 14, 20, 6).applyQuaternion(model.bones.chest.quaternion).add(p);
      _long.subVectors(_rim, from);
      const long = _long.length();
      _spin.setFromUnitVectors(UP, _long.divideScalar(long));
      lines.setMatrixAt(k, _m.compose(from.add(_rim).multiplyScalar(0.5), _spin, _long.set(1, long, 1)));
    }
    lines.instanceMatrix.needsUpdate = true;
    return;
  }
  // She stands: it folds up, and the wind takes it away to the side
  const t = falling / 1.1, side = canopy.at.side, s = flat({ ...canopy.at, h: canopy.at.h + 30 * t - 90 * t * t });
  root.position.set(s.x + side * 330 * t * t, s.h, s.z + 40 * t);
  root.quaternion.setFromEuler(_e.set(canopy.at.tip, 0, -side * smooth(t * 1.4) * 1.5));
  root.scale.set(mix(1, 0.7, t), mix(1, 0.35, smooth(t * 1.5)), mix(1, 0.55, t));
  cloth.material.opacity = 1 - smooth((t - 0.45) / 0.55);
}

{
  const before = drawClimberModel;
  let time = 0;
  drawClimberModel = () => {
    before();
    const dt = clamp(view.time - time, 0, 0.05);
    time = view.time;
    drawPack(dt);
    drawCanopy(dt);
  };
}

// A new game starts without any of it
function clearParachute() {
  game.chute = canopy.gone = null;
  if (pack.loose) pack.loose.model.visible = false;
}
