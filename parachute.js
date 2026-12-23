// The parachute boost: a backpack she wears for a while. If she falls, the parachute in it opens and takes her
// down to the platform below, where she can go on. If she does not fall in time, the backpack vanishes in a puff of smoke.
// How long it stays on and what it costs is in SETTINGS.

const CHUTE = { wide: 80, tall: 46, gores: 12, up: 152, out: 185 };   // half its width, its height, its panels, how far it is above her chest, and how far from the bark she glides
const LAND_TIME = 0.6;        // seconds to stand up after she lands

// ---------- Shapes ----------

// The backpack is a flat, quilted pad, like the ones pilots wear. "deep" is how thick it is, and "middle" how high it sits
const PACK = { wide: 26, tall: 41, deep: 7.5, middle: -9.5 };
const packMaterials = {
  cloth: new THREE.MeshStandardMaterial({ color: "#ee5220", roughness: 0.82 }), edge: new THREE.MeshStandardMaterial({ color: "#15172a", roughness: 0.7 }),
  web: new THREE.MeshStandardMaterial({ color: "#1d2340", roughness: 0.75, side: THREE.DoubleSide }), steel: new THREE.MeshStandardMaterial({ color: "#dfe4ea", roughness: 0.28, metalness: 0.45 }),
};
// The dark seams on the outside, from -1 to 1 across and up: a long panel in the middle, and a line from each of its corners to the side
const SEAMS = [
  [[-0.2, 0.42], [0.2, 0.42], [0.27, -0.56], [-0.27, -0.56], [-0.2, 0.42]],
  [[-0.2, 0.42], [-1, 0.76]], [[0.2, 0.42], [1, 0.76]], [[-0.27, -0.56], [-1, -0.8]], [[0.27, -0.56], [1, -0.8]],
].map((line) => line.map(([x, y]) => [(x * PACK.wide) / 2, (y * PACK.tall) / 2]));

const seamDistance = (x, y) => Math.min(...SEAMS.flatMap((line) => line.slice(1).map(([bx, by], i) => {
  const [ax, ay] = line[i], t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
  return Math.hypot(x - mix(ax, bx, t), y - mix(ay, by, t));
})));
// How thick the pad is at a spot: round at its edge, and pulled in at the seams, with soft creases beside them
function padDeep(x, y) {
  const { wide, tall, deep } = PACK, edge = clamp(Math.min(wide / 2 - Math.abs(x), tall / 2 - Math.abs(y)) / 4.5, 0, 1), seam = seamDistance(x, y);
  const crease = Math.sin(x * 0.9 + y * 0.35) * Math.sin(y * 0.8 - x * 0.3) * 0.22 * Math.min(1, seam / 3);
  return (deep - 1.9 * Math.exp(-(seam * seam) / 4) + crease) * Math.sqrt(1 - (1 - edge) ** 2);
}

// The backpack. It is as large as on her back, with its back at z = 0 and its outside towards z
let padShape = null;
function makePack() {
  const g = new THREE.Group(), { wide, tall } = PACK, { cloth, edge, steel } = packMaterials, ACROSS = 52, UP_IT = 80;
  const add = (shape, material) => { const m = new THREE.Mesh(shape, material); m.castShadow = m.receiveShadow = true; g.add(m); };
  if (!padShape) {
    const at = [], index = [], row = ACROSS + 1;
    for (const back of [0, 1]) for (let j = 0; j <= UP_IT; j++) for (let i = 0; i <= ACROSS; i++) {
      // More points near the edge, where it is round
      const near = (t) => Math.sin(t * Math.PI / 2) * 0.6 + t * 0.4, x = near((i / ACROSS) * 2 - 1) * wide / 2, y = near((j / UP_IT) * 2 - 1) * tall / 2;
      const cx = Math.max(0, Math.abs(x) - wide / 2 + 3), cy = Math.max(0, Math.abs(y) - tall / 2 + 3), pull = Math.max(0, Math.hypot(cx, cy) / 3 - 1) / Math.max(0.01, Math.hypot(cx, cy) / 3);
      at.push(x - Math.sign(x) * cx * pull, y - Math.sign(y) * cy * pull, back ? padDeep(x, y) * -0.12 : padDeep(x, y));
      if (i < ACROSS && j < UP_IT) {
        const q = back * row * (UP_IT + 1) + j * row + i;
        index.push(...(back ? [q, q + row, q + 1, q + 1, q + row, q + row + 1] : [q, q + 1, q + row, q + 1, q + row + 1, q + row]));
      }
    }
    padShape = new THREE.BufferGeometry();
    padShape.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    padShape.setIndex(index);
    padShape.computeVertexNormals();
  }
  add(padShape, cloth);
  // The seams have a dark band sewn over them, and so does the edge
  const w = wide / 2 - 0.1, h = tall / 2 - 0.1, c = 1.4;
  const rim = [[-w, 0], [-w, h - c * 2], [-w + c * 0.6, h - c * 0.6], [-w + c * 2, h], [0, h], [w - c * 2, h], [w - c * 0.6, h - c * 0.6], [w, h - c * 2], [w, 0], [w, c * 2 - h], [w - c * 0.6, c * 0.6 - h], [w - c * 2, -h], [0, -h], [c * 2 - w, -h], [c * 0.6 - w, c * 0.6 - h], [-w, c * 2 - h], [-w, 0]];
  add(makeTube(rim.map(([x, y]) => V(x, y, 0.4)), 0.62, 0.62, 120, 8), edge);
  for (const line of SEAMS) for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    add(makeTube(Array.from({ length: 15 }, (_, k) => { const x = mix(a[0], b[0], k / 14), y = mix(a[1], b[1], k / 14); return V(x, y, padDeep(x, y) + 0.05); }), 0.55, 0.55, 28, 8), edge);
  }
  // The small sleeve with the handle, low on the left
  const handle = (y, k) => V(mix(-wide / 2 + 0.6, -4.4, k), y, padDeep(mix(-wide / 2 + 0.6, -4.4, k), y) + 0.25);
  add(makeTube([0, 0.2, 0.5, 0.8, 1].map((k) => handle(-tall * 0.27, k)), 1.15, 1.15, 20, 10), cloth);
  for (const y of [-1.3, 1.3]) add(makeTube([0, 0.2, 0.5, 0.8, 1].map((k) => handle(-tall * 0.27 + y, k)), 0.35, 0.35, 20, 6), edge);
  add(new THREE.TorusGeometry(2.3, 0.45, 10, 24).scale(0.75, 1, 1).translate(-wide / 2 - 0.5, -tall * 0.25, 1.6), steel);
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

// Everything here is measured from her chest, like the bodies: y is up and z comes out of her back.
// The straps have three parts, because they go with her chest, her hips and her legs.
const pack = { holder: new THREE.Group(), hips: new THREE.Group(), legs: SIDES.map(() => new THREE.Group()), bag: makePack(), straps: [], fits: "", z: 0, model };
const packParts = [pack.holder, pack.hips, ...pack.legs];
pack.holder.add(pack.bag);
model.bones.chest.add(pack.holder);
model.bones.hips.add(pack.hips);
SIDES.forEach((name, i) => model.bones["thigh" + name].add(pack.legs[i]));
for (const part of packParts) { part.visible = false; part.scale.setScalar(SIZE); }

const packOn = () => boosted("parachute") || Boolean(game.chute);

// A flat strap. "rows" has three spots across it for every step along it, and the way that is out from the body
function strapShape(rows, thick) {
  const at = [], index = [], rings = rows.map(({ spots: [a, b, c], out }) => {
    const up = (p, more) => p.clone().addScaledVector(out, more);
    return [a, up(a, thick), up(b, thick * 1.12), up(c, thick), c];
  });
  for (let side = 0; side < 4; side++) rings.forEach((ring, k) => {
    const q = at.length / 3;
    for (const p of [ring[side], ring[side + 1]]) at.push(p.x, p.y, p.z);
    if (k < rings.length - 1) index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Fits the backpack and its straps to this body, over whatever she wears
function fitPack() {
  const { top, pants } = model.worn, key = [model.shape.key, top && top.uuid, pants && pants.uuid].join();
  if (key === pack.fits) return;
  pack.fits = key;
  for (const m of pack.straps) { m.parent.remove(m); m.geometry.dispose(); }
  pack.straps = [];
  const { cloth, edge, web, steel } = packMaterials, { bulk = 0, back } = top ? top.userData : {}, { tall, middle } = PACK, distance = skinDistance(model.shape);
  const add = (parent, shape, material) => {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    pack.straps.push(m);
    return m;
  };
  // How far her top is from her skin at the front. A few folds may stick out further
  const folds = [], woven = top && top.geometry ? top.geometry.attributes.position.array : [];
  for (let i = 0; i < woven.length; i += 9) {
    const [x, y, z] = [woven[i] / SIZE, woven[i + 1] / SIZE, woven[i + 2] / SIZE];
    if (Math.abs(x) < 15 && y > -20 && y < 4 && z < -3) folds.push(distance(x, y, z));
  }
  folds.sort((a, b) => a - b);
  const over = 0.45 + Math.max(0, folds[Math.floor(folds.length * 0.93)] || 0);
  let far = 0;
  for (let y = middle - tall * 0.42; y <= middle + tall * 0.42; y += 2) far = Math.max(far, back ? backAt(back, y) : backAt(model.shape, y) + bulk);
  pack.z = far - 0.3;
  pack.bag.position.set(0, middle, pack.z);

  // A strap that lies on her: along a line of spots, and each side of it on the skin too
  const outAt = ({ x, y, z }) => V(distance(x + 0.8, y, z) - distance(x - 0.8, y, z), distance(x, y + 0.8, z) - distance(x, y - 0.8, z), distance(x, y, z + 0.8) - distance(x, y, z - 0.8)).normalize();
  const onHer = (p, above) => V(...onSkin(distance, [p.x, p.y, p.z], above));
  const lay = (line, wide, above, free = 0) => {
    const steps = 44, curve = new THREE.CatmullRomCurve3(line), mids = Array.from({ length: steps + 1 }, (_, k) => {
      const p = curve.getPointAt(k / steps), loose = clamp(1 - (k / steps) / (free || 1e-6), 0, 1);   // it comes loose from the pad first
      return onHer(p, above).lerp(p, loose);
    });
    return mids.map((p, k) => {
      const way = mids[Math.min(steps, k + 1)].clone().sub(mids[Math.max(0, k - 1)]).normalize(), out = outAt(p);
      out.addScaledVector(way, -out.dot(way)).normalize();
      const side = V().crossVectors(way, out).multiplyScalar(wide / 2), loose = k / steps < free;
      return { spots: [-1, 0, 1].map((u) => { const q = p.clone().addScaledVector(side, u); return loose || !u ? q : onHer(q, above); }), out, way };
    });
  };
  // A steel buckle around a strap
  const buckle = (parent, { spots, out, way }, wide, high, thick = 0.42) => {
    const m = add(parent, new THREE.TorusGeometry(Math.SQRT1_2, thick / Math.min(wide, high), 8, 4).rotateZ(Math.PI / 4).scale(wide, high, Math.min(wide, high) * 0.9), steel);
    m.position.copy(spots[1]).addScaledVector(out, 1.1);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(way, out), way, out));
  };

  let high = 24;   // where her shoulder is
  while (high > 0 && distance(11, high, 2) > 0) high -= 0.5;
  const front = (x, y) => { let z = -27; while (z < 0 && distance(x, y, z) > over) z += 0.3; return z; };
  const ends = [];
  for (const s of [-1, 1]) {
    // The padded part over her shoulder, with a dark edge
    const pad = lay([V(s * 9.3, middle + tall / 2 - 3, pack.z + 1.6), V(s * 9.8, high - 1, 7.5), V(s * 10.6, high, 2), V(s * 11, high - 2.5, -4), V(s * 11, high - 7.5, -8)], 7.4, over, 0.22);
    add(pack.holder, strapShape(pad, 1.7), cloth);
    const border = [...pad.map((r) => [r, 0]), ...[0, 1, 2].map((k) => [pad[pad.length - 1], k]), ...pad.map((r) => [r, 2]).reverse()].map(([r, k]) => r.spots[k].clone().addScaledVector(r.out, 1.1));
    add(pack.holder, makeTube(border.filter((p, i) => !i || p.distanceTo(border[i - 1]) > 0.05), 0.62, 0.62, 130, 7), edge);
    // Webbing from there down her front to her side
    const down = lay([V(s * 11, high - 5, -7.5), V(s * 11, high - 11, -10), V(s * 11.8, high - 18, -11), V(s * 14, -13, -9), V(s * 16.5, -20, -3), V(s * 17, -26, 1.5)], 3.5, over + 0.1);
    add(pack.holder, strapShape(down, 0.6), web);
    buckle(pack.holder, down[12], 5.2, 4);
    ends.push(down[18].spots[1]);
    // And from her side to the pad
    add(pack.holder, strapShape(lay([V(s * 11, -25, pack.z + 1.5), V(s * 15, -23.5, 8), V(s * 17, -22.5, 1)], 3.3, over, 0.3), 0.6), web);
  }
  // Across her chest. It is tight, so it does not go in between
  const [left, right] = ends, across = Array.from({ length: 25 }, (_, k) => V(0, 0, 0).lerpVectors(left, right, k / 24));
  across.forEach((p) => { p.z = Math.min(p.z, front(p.x, p.y)); });
  const chest = across.map((p, k) => {
    const way = across[Math.min(24, k + 1)].clone().sub(across[Math.max(0, k - 1)]).normalize(), out = V().crossVectors(way, V(0, 1, 0)).normalize();
    if (out.z > 0) out.negate();
    return { spots: [-1.5, 0, 1.5].map((u) => p.clone().setY(p.y - u)), out, way };
  });
  add(pack.holder, strapShape(chest, 0.6), web);
  for (const k of [5, 19]) buckle(pack.holder, chest[k], 4.4, 3.4);
  // The handle that opens it
  const pull = chest[21], ring = add(pack.holder, new THREE.TorusGeometry(2.7, 0.5, 10, 26).scale(0.7, 1.15, 1), steel);
  ring.position.copy(pull.spots[1]).addScaledVector(pull.out, 1.2);
  ring.quaternion.setFromUnitVectors(V(0, 0, 1), pull.out);

  // Down the sides of her hips. These are measured, because trousers are not as tight as tops
  const cloths = [[model.shape.at, 1], ...[top, pants].filter((m) => m && m.geometry).map((m) => [m.geometry.attributes.position.array, SIZE])];
  const sideAt = (s, y) => {
    let x = 0;
    for (const [list, scale] of cloths) for (let i = 0; i < list.length; i += 3) if (Math.abs(list[i + 1] / scale - y) < 1.6 && Math.abs(list[i + 2] / scale - 1.5) < 2.5) x = Math.max(x, (s * list[i]) / scale);
    return x + 0.1;
  };
  const legs = model.thickness();
  [-1, 1].forEach((s, i) => {
    const heights = [-23, -27, -31, -35, -39, -43, -47, -50], wide = heights.map((y) => sideAt(s, y));
    const line = heights.map((y, k) => V(s * Math.max(wide[k], (wide[Math.max(0, k - 1)] + wide[Math.min(7, k + 1)]) / 2), y + 36, 1.5));
    const curve = new THREE.CatmullRomCurve3(line), rows = Array.from({ length: 25 }, (_, k) => ({ spots: [-1.7, 0, 1.7].map((u) => curve.getPoint(k / 24).add(V(0, 0, s * u))), out: V(s, 0, 0), way: V(0, -1, 0) }));
    add(pack.hips, strapShape(rows, 0.6), web);
    // Around the top of her leg, higher on the outside
    const { rows: leg } = legs.find((p) => p.name === "thigh" + SIDES[i]), N = 40, loop = [];
    const farAt = (y, a) => widthAt(leg, (y * SIZE) / LEG_SLICE + 40, (a / (Math.PI * 2) + 1) * AROUND_LEG) / SIZE;
    for (let k = 0; k <= N; k++) {
      const a = ((k / N) * Math.PI * 2) % (Math.PI * 2), y = -11.5 + s * Math.cos(a) * 3.5, out = V(Math.cos(a), 0, Math.sin(a));
      const r = [-0.35, -0.17, 0, 0.17, 0.35].reduce((sum, d) => sum + farAt(y, a + d) / 5, 0) + 0.35;
      loop.push({ spots: [1.7, 0, -1.7].map((u) => out.clone().multiplyScalar(r).setY(y + u)), out, way: V(-Math.sin(a), 0, Math.cos(a)) });
    }
    add(pack.legs[i], strapShape(loop, 0.6), web);
    buckle(pack.legs[i], loop[s > 0 ? 34 : 26], 3.4, 4.6);
  });
}

// How far the pack comes out at a height, so that braids lie on top of it (see updateHair in climber.js)
function packBack(y) {
  if (!pack.holder.visible || model !== pack.model) return 0;
  const off = Math.abs(y - PACK.middle) / (PACK.tall / 2 + 3);
  return off < 1 ? (pack.z + PACK.deep + 0.8) * Math.sqrt(Math.sqrt(1 - off * off * off * off)) : 0;
}

// It is used up, or its time is over: it vanishes in a puff of smoke
function packSmoke() {
  rig.updateMatrixWorld(true);
  const p = rig.worldToLocal(pack.bag.getWorldPosition(_w.set(0, 0, 0)));
  p.z += 6;
  puff(p, 22, { colour: "#f4f1ea", size: 40, speed: 95, long: 1, opacity: 0.9, fall: -30 });
  sound.poof();
}
function losePack() {
  packSmoke();
  say("Your backpack is gone!");
}

function drawPack() {
  const on = packOn();
  for (const part of packParts) part.visible = on;
  if (on) fitPack();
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
    packSmoke();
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
    drawPack();
    drawCanopy(dt);
  };
}

// A new game starts without any of it
function clearParachute() {
  game.chute = canopy.gone = null;
}
