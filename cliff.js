// The cliff: a wide wall of rock with ledges to rest on, and mountain goats on some of the rocks (goats.js).
// planCliff() decides where everything is, and makeCliffModel() makes the 3D shapes.

const CLIFF_SIDE = 1;   // you can climb this far to the left and right of the middle, as an angle

// ---------- The shape of the rock ----------

// Smooth random bumps. The same place always gives the same number, from -1 to 1.
function bumps(x, y, repeat = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  const wrap = (n) => (repeat ? ((n % repeat) + repeat) % repeat : n);
  const at = (p, q) => {
    let n = Math.imul(wrap(p), 374761393) + Math.imul(wrap(q), 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}

// How far the rock comes out at each spot: big blocks, cracks between them, and layers
function cliffRadius(a, h) {
  const x = a * 560, big = bumps(x / 210, h / 300), tilt = h + bumps(x / 330 + 9, h / 500) * 90;
  const crack = 1 - Math.abs(Math.sin(x / 82 + bumps(x / 160, h / 230) * 1.9));
  const layer = tilt / 118 - Math.floor(tilt / 118);
  let r = R - 6 + big * 15 - Math.pow(crack, 7) * 15 + (smooth(layer * 5) - smooth((layer - 0.8) * 5)) * 6 + bumps(x / 44, h / 34) * 5;
  // The sides are rougher, and the foot of the cliff is wider
  r += smooth((Math.abs(a) - 1.05) / 0.4) * (bumps(x / 260 + 5, h / 420) * 90 - 20);
  if (h < 500) r += Math.exp(-Math.max(h, 0) / 90) * (12 + 120 * smooth((Math.abs(a) - 0.3) / 0.6));
  return r;
}

// ---------- Planning ----------

// Plans one section, from the last ledge up to the next one: first a route that can always be climbed,
// then goats beside it, then more holds across the whole wall.
function planCliff() {
  const { rnd } = tree, from = tree.last;
  const between = (lo, hi) => lo + rnd() * (hi - lo);
  const points = [], coins = [], platforms = [], goats = [], bare = [];
  const finish = SETTINGS.finishMetres ? SETTINGS.finishMetres * PX : Infinity;

  function addHold(kind, a, h) {
    const p = { kind, a, h, rad: R, camA: a, r: kind === "big" ? 20 : 15, look: Math.floor(rnd() * 12), turn: between(-0.4, 0.4) };
    points.push(p);
    return p;
  }
  const bringCloser = (p, before, most) => { while (moveDistance(before, p) > most - 4 && p.h > before.h + 20) p.h -= 4; };

  const hard = clamp(from.h / PX / SETTINGS.hardMetres, 0, 1);
  const next = Math.min(from.h + mix(SETTINGS.platformGapStart, SETTINGS.platformGapEnd, hard) * PX, finish);
  const goal = between(-0.75, 0.75) * CLIFF_SIDE;   // the route wanders to this side

  let cur = { a: from.a, h: from.h + 150, camA: from.a, kind: "platform" };
  while (cur.h < next - 55) {
    const before = cur, m = cur.h / PX, room = next - 55 - cur.h;
    const across = between(-50, 50) + clamp((goal - cur.a) * R * 0.3, -24, 24);
    const jump = m > 10 && cur.kind !== "platform" && room > 200 && rnd() < clamp(0.13 + m / 1100, 0, 0.36);
    if (jump) cur = addHold("big", cur.a + across / R, cur.h + between(130, 172));
    else cur = addHold(rnd() < 0.26 ? "big" : "small", cur.a + across / R, cur.h + between(46, 74));
    bringCloser(cur, before.kind === "platform" ? from : before, jump ? SETTINGS.dynoDistance : SETTINGS.reachDistance);
    if (jump) {
      bare.push({ a: (before.a + cur.a) / 2, h: (before.h + cur.h) / 2 });
      for (const t of [0.35, 0.6, 0.85]) coins.push({ a: mix(before.a, cur.a, t), h: mix(before.h, cur.h, t) - 20 + 90 * t * (1 - t), rad: R + 48 });
    } else if (rnd() < 0.34) coins.push({ a: cur.a, h: cur.h + 26, rad: R + 34 });
  }
  const route = [...points];

  // The next ledge. It starts beside the last hold, and there is a way up at both ends.
  const s = Math.abs(cur.a) > 0.45 ? -Math.sign(cur.a) : rnd() < 0.5 ? -1 : 1;
  const near = cur.a + (s * 26) / R, far = near + (s * between(270, 430)) / R;
  const deck = { ledge: true, h: cur.h + 55, lo: Math.min(near, far), hi: Math.max(near, far), gaps: [], time: 0, top: cur.h + 55 >= finish, seed: Math.floor(rnd() * 1e6) };
  const wayUp = (edge, side) => {
    const p = { kind: "platform", a: edge + (side * 30) / R, h: deck.h, rad: R + 46, r: 24, side, top: deck.top, hole: edge - (side * 26) / R, deck };
    p.camA = p.a;
    points.push(p);
    return p;
  };
  const platform = wayUp(near, s);
  bringCloser(platform, cur, SETTINGS.reachDistance);
  deck.h = platform.h;
  const other = wayUp(far, -s), hold = addHold("small", other.hole, deck.h - 55);
  hold.extra = true;
  while (moveDistance(hold, other) > SETTINGS.reachDistance - 4 && hold.h < deck.h - 32) hold.h += 4;
  platforms.push(deck);
  for (const t of [0.3, 0.5, 0.7]) coins.push({ a: mix(deck.lo, deck.hi, t), h: deck.h + 112, rad: R + 50, near: true });
  planChest(deck, [0.36, 0.43, 0.5, 0.57, 0.64].map((t) => mix(deck.lo, deck.hi, t)));

  // Is there room on the rock for a hold here?
  const ledges = [...tree.platforms, ...platforms], below = tree.points.filter((p) => p.h > from.h - 260);
  const free = (a, h, space) =>
    ![...points, ...below].some((p) => p.kind !== "platform" && barkDistance(p, a, h) < (p.goat ? Math.max(space, 92) : space)) &&
    !ledges.some((d) => h > d.h - 60 && h < d.h + 135 && coveredBy(d, a, 0.2)) && !bare.some((b) => barkDistance(b, a, h) < 62);

  // Goats, each on its own flat rock close to the route
  const herd = clamp((deck.h / PX - SETTINGS.goatsFromMetres) / 12, 0, 1) * mix(3, 6, hard);
  const steps = route.filter((p) => p.h > SETTINGS.goatsFromMetres * PX);
  for (let tries = 0; tries < 160 && goats.length < herd && steps.length; tries++) {
    const beside = steps[Math.floor(rnd() * steps.length)];
    const a = beside.a + ((rnd() < 0.5 ? -1 : 1) * between(70, 150)) / R, h = beside.h + between(-20, 60);
    const clear = Math.abs(a) < CLIFF_SIDE && h < deck.h - 90 && free(a, h, 66) && !route.some((p) => Math.abs(p.a - a) * R < 68 && p.h > h - 25 && p.h < h + 150);
    if (!clear || goats.some((g) => barkDistance(g.rock, a, h) < 230)) continue;
    const rock = Object.assign(addHold("big", a, h), { goat: true, extra: true, r: 24, turn: between(-0.12, 0.12) });
    goats.push({ rock });
  }

  // Holds across the whole wall
  const seed = rnd() * 6;
  for (let i = 0; i < 900; i++) {
    const a = between(-CLIFF_SIDE, CLIFF_SIDE), h = between(from.h + (from.ground ? 165 : 20), deck.h + 10);
    const thin = Math.sin(a * 6 + h * 0.004 + seed) + Math.sin(a * 9 - h * 0.009 + seed) > 0.9;   // some parts have fewer holds
    if (!free(a, h, thin ? 86 : 62)) continue;
    addHold(rnd() < 0.2 ? "big" : "small", a, h).extra = true;
    if (rnd() < 0.09) coins.push({ a, h: h + 26, rad: R + 34 });
  }

  points.sort((p, q) => p.h - q.h);
  tree.last = platform;
  return { from: from.h, to: platform.h, points, coins, platforms, goats, branches: [], vines: [], ladders: [] };
}

// ---------- 3D shapes ----------

// Everything only the cliff needs is made the first time it is used
let cliffParts = null;
function getCliffParts() {
  if (cliffParts) return cliffParts;

  // A picture of rock that repeats, and a second one that says which way every bit of it faces
  const size = 512, high = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const crack = (n, k) => Math.exp(-Math.abs(bumps(u * n + k, v * n + k, n) + bumps(u * n * 3, v * n * 3, n * 3) * 0.22) * 24);
      high[y * size + x] = bumps(u * 6, v * 6, 6) * 0.45 + bumps(u * 18, v * 18, 18) * 0.3 + bumps(u * 48, v * 48, 48) * 0.2 + bumps(u * 128, v * 128, 128) * 0.14 -
        crack(3, 0) * 0.5 - crack(7, 0) * 0.28;
    }
  }
  const at = (x, y) => high[((y + size) % size) * size + ((x + size) % size)];
  const paint = (colourOf) => makeTexture(makeCanvas(size, size, (g) => {
    const image = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = colourOf(x, y); image.data.set([c[0], c[1], c[2], 255], (y * size + x) * 4); }
    g.putImageData(image, 0, 0);
  }), true);
  const picture = paint((x, y) => {
    const l = clamp(0.72 + at(x, y) * 0.34, 0.2, 1), warm = bumps((x / size) * 4 + 0.5, (y / size) * 4, 4) * 0.5 + 0.5;
    return [mix(176, 214, warm) * l, mix(182, 200, warm) * l, mix(196, 182, warm) * l];
  });
  const facing = paint((x, y) => {
    const n = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * 3.4, (at(x, y + 1) - at(x, y - 1)) * 3.4, 1).normalize();
    return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128];
  });
  facing.colorSpace = THREE.NoColorSpace;
  const rock = new THREE.MeshStandardMaterial({ map: picture, normalMap: facing, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.95, vertexColors: true });
  rock.onBeforeCompile = seeThrough;

  // Holds: warm, light stone, so they stand out from the wall
  const stone = holdPaint("#e0b184", "#a8683f", 0.8), pale = holdPaint("#ecd3a4", "#b98a55", 0.7);
  const chipped = (x, y, z) => wobble(x * 0.5, y * 0.5, z * 0.5) * 1.1 + Math.abs(wobble(x * 1.1, y * 1.2, z)) * 0.7;
  const make = (parts, more) => makeShape(parts, { step: 1.7, blend: 2.6, ripple: chipped, paint: stone, ...more });
  const small = [
    make([{ box: [0, -1, 2], size: [13, 6, 8] }, { a: [-8, 5, 7], b: [8, 6, 8], ra: 4 }]),                                       // a block with an edge
    make([{ a: [0, 0, 2], ra: 14, squash: [1.1, 0.8, 0.8] }, { a: [-5, 5, 7], ra: 6.5 }], { carve: [{ a: [1, 1, 15], ra: 6, squash: [1.3, 0.8, 1] }] }),   // a pocket
    make([{ a: [-3, -5, -2], b: [3, 7, 13], ra: 10, rb: 5.4 }, { a: [5, -6, 1], ra: 8 }], { paint: pale }),                       // a horn
    make([{ box: [0, 3, 3], size: [15, 3.4, 9] }, { box: [3, -5, 1], size: [10, 4.5, 6] }], { paint: pale }),                     // flat layers
  ];
  const big = [
    make([{ a: [0, 0, 2], ra: 21, squash: [1.1, 0.86, 0.78] }, { box: [-8, 7, 8], size: [9, 6, 8] }, { a: [10, 4, 7], ra: 10 }], { blend: 4 }),
    make([{ box: [0, -2, 4], size: [22, 11, 11] }, { box: [-4, 9, 5], size: [15, 4, 10] }, { a: [14, -8, 3], ra: 10 }], { paint: pale }),
  ];
  // The flat rocks that goats stand on
  const perch = make([{ box: [0, -3, 8], size: [34, 6, 21] }, { box: [4, -13, 2], size: [24, 8, 14] }, { a: [-20, -8, 2], ra: 11 }], { blend: 3, ripple: (x, y, z) => (y > 1 ? 0 : chipped(x, y, z)), paint: holdPaint("#c9a98c", "#7d6a5e", 0.15) });
  cliffParts = { rock, small, big, perch };
  return cliffParts;
}

// The colour laid over the rock picture: dark cracks, rusty streaks, and moss near the ground
function rockTint(a, h, radius, out) {
  const x = a * 560, deep = clamp((radius - R + 24) / 36, 0, 1), light = mix(0.62, 1.1, deep);
  const rust = smooth(bumps(x / 90 + 3, h / 420) * 1.6 - 0.1), moss = clamp(1 - h / 260, 0, 1) * (0.5 + 0.5 * bumps(x / 60, h / 60));
  const cold = smooth((h / PX - 45) / 90) * smooth(bumps(x / 70, h / 50) * 2.2);   // snow in the cracks higher up
  out.push(mix(light * mix(1, 1.06, rust) * mix(1, 0.8, moss), 1.7, cold * 0.75), mix(light * mix(1, 0.84, rust), 1.75, cold * 0.75), mix(light * mix(1, 0.68, rust) * mix(1, 0.65, moss), 1.85, cold * 0.75));
}

function makeWall(from, to) {
  const angles = [];
  for (let a = -2.3; a < 2.3; a += Math.abs(a) < 1.35 ? 0.0185 : 0.045) angles.push(a);
  const wide = angles.length, up = Math.max(2, Math.ceil((to - from) / 11)), pos = [], normal = [], uv = [], colour = [], index = [];
  // Every spot once, with one extra row below and above, so that each spot knows its neighbours
  const spots = [], out = [];
  for (let j = -1; j <= up + 1; j++) {
    const h = mix(from, to, j / up);
    for (const a of angles) { const r = cliffRadius(a, h); out.push(r); spots.push(place(a, r, h)); }
  }
  const across = new THREE.Vector3(), rise = new THREE.Vector3();
  for (let j = 0; j <= up; j++) {
    const h = mix(from, to, j / up);
    for (let i = 0; i < wide; i++) {
      const at = (j + 1) * wide + i, p = spots[at];
      across.subVectors(spots[at + (i < wide - 1 ? 1 : 0)], spots[at - (i ? 1 : 0)]);
      rise.subVectors(spots[at + wide], spots[at - wide]);
      across.cross(rise).normalize();
      pos.push(p.x, p.y, p.z);
      normal.push(across.x, across.y, across.z);
      uv.push((angles[i] * R) / 330, h / 330);
      rockTint(angles[i], h, out[at], colour);
      if (i < wide - 1 && j < up) {
        const k = j * wide + i, l = k + wide;
        index.push(k, k + 1, l, k + 1, l + 1, l);
      }
    }
  }
  return meshData(pos, normal, uv, colour, index);
}

// A shelf of rock with grass on top
function makeLedge(d) {
  const rnd = makeRandom(d.seed), steps = Math.max(6, Math.round(((d.hi - d.lo) * R) / 16)), rings = [];
  for (let i = 0; i <= steps; i++) {
    const a = mix(d.lo, d.hi, i / steps), end = i === 0 || i === steps ? 1 : 0, rough = () => rnd() * 2 - 1;
    const inner = cliffRadius(a, d.h) - 14, outer = PLATFORM_RAD + rough() * 7 - end * 10;
    rings.push([[inner, 0], [outer - 7, 0], [outer, -6], [outer - 6 + rough() * 5, -20 + rough() * 4], [R + 38 + rough() * 9, -44 + rough() * 9 + end * 10], [R - 26, -92 + rough() * 14 + end * 24]]
      .map(([rad, y]) => place(a, rad, d.h + y)));
  }
  const pos = [], colour = [], uv = [], grass = [0.62, 0.86, 0.42], stone = [1, 0.95, 0.88];
  const corner = (p, tint) => { pos.push(p.x, p.y, p.z); colour.push(...tint); uv.push((p.x + p.z) / 200, (p.y + p.z * 0.6) / 200); };
  const face = (p, q, r, tint) => { corner(p, tint); corner(q, tint); corner(r, tint); };
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < 5; k++) {
      const shade = 0.86 + rnd() * 0.24, tint = (k < 2 ? grass : stone).map((c) => c * shade);
      const [p, q, r, s] = [rings[i][k], rings[i][k + 1], rings[i + 1][k], rings[i + 1][k + 1]];
      face(p, q, r, tint);
      face(r, q, s, tint);
    }
  }
  for (let k = 1; k < 5; k++) { face(rings[0][0], rings[0][k + 1], rings[0][k], stone); face(rings[steps][0], rings[steps][k], rings[steps][k + 1], stone); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function makeCliffModel(section) {
  const group = new THREE.Group(), own = [], { rock, small, big, perch } = getCliffParts(), rnd = makeRandom(Math.floor(section.to));
  const add = (shape) => {
    const m = new THREE.Mesh(shape, rock);
    m.castShadow = m.receiveShadow = true;
    own.push(shape);
    group.add(m);
  };
  add(makeWall(section.from === 0 ? -40 : section.from, section.to));
  for (const d of section.platforms) add(makeLedge(d));
  for (const d of section.platforms) if (d.chest) addChest(d, group);

  // Many copies of one shape are drawn together, which is much faster
  const copies = new Map(), o = new THREE.Object3D();
  const copy = (shape, material, position, a, tilt, size = 1) => {
    if (!copies.has(shape)) copies.set(shape, { material, list: [] });
    o.position.copy(position);
    o.rotation.set(0, a, tilt, "YXZ");
    o.scale.setScalar(size);
    o.updateMatrix();
    copies.get(shape).list.push(o.matrix.clone());
  };
  for (const p of section.points) {
    if (p.kind === "platform") continue;
    const shapes = p.kind === "big" ? big : small;
    copy(p.goat ? perch : shapes[p.look % shapes.length], holdMaterial, place(p.a, cliffRadius(p.a, p.h) - 1, p.h), p.a, p.turn * 0.6);
  }
  // Grass on the ledges and in the cracks
  const tuft = getTuft();
  for (const d of section.platforms) {
    for (let i = 0; i < 26; i++) {
      const a = mix(d.lo, d.hi, rnd());
      copy(tuft, grassMaterial, place(a, R + 8 + (rnd() < 0.5 ? rnd() * 12 : 60 + rnd() * 16), d.h - 1), rnd() * 3, 0, 15 + rnd() * 12);
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = (rnd() * 2 - 1) * 1.3, h = mix(section.from, section.to, rnd());
    if (h / PX > 150 || section.points.some((p) => barkDistance(p, a, h) < 48)) continue;
    for (let k = 0; k < 3; k++) copy(tuft, grassMaterial, place(a + (k - 1) * 0.012, cliffRadius(a, h) - 2, h), a + k, 0, 20 + rnd() * 14);
  }
  for (const [shape, { material, list }] of copies) {
    const m = new THREE.InstancedMesh(shape, material, list.length);
    list.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    m.castShadow = shape !== tuft;
    m.receiveShadow = true;
    group.add(m);
  }
  addCoinModels(section, group);
  for (const g of section.goats) startGoat(g, group);
  group.userData = { own };
  treeGroup.add(group);
  return group;
}

let tuftShape = null;
function getTuft() {
  if (!tuftShape) {
    tuftShape = new THREE.PlaneGeometry(1.6, 1).translate(0, 0.45, 0);
    const n = tuftShape.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.8, 0.6);
  }
  return tuftShape;
}

// ---------- The land around the cliff ----------

let cliffLand = null;
function getCliffLand() {
  if (cliffLand) return cliffLand;
  cliffLand = new THREE.Group();
  scene.add(cliffLand);
  const rnd = makeRandom(33), o = new THREE.Object3D(), colour = new THREE.Color();

  const meadow = makeTexture(makeCanvas(512, 512, (g, size) => {
    g.fillStyle = "#86a055";
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 5200; i++) {
      const stony = rnd() < 0.22;
      g.fillStyle = stony ? `hsla(${35 + rnd() * 20},10%,${48 + rnd() * 26}%,.55)` : `hsla(${72 + rnd() * 30},36%,${34 + rnd() * 24}%,.5)`;
      g.beginPath(); g.ellipse(rnd() * size, rnd() * size, 2 + rnd() * 6, 1.5 + rnd() * 3, rnd() * 3, 0, 7); g.fill();
    }
  }), true);
  meadow.repeat.set(70, 70);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(11000, 64), new THREE.MeshLambertMaterial({ map: meadow }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  cliffLand.add(floor);

  const scatter = (shape, material, count, where, tint) => {
    const m = new THREE.InstancedMesh(shape, material, count);
    for (let i = 0; i < count; i++) {
      where(i);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (tint) m.setColorAt(i, tint(i));
    }
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    cliffLand.add(m);
  };
  // Fallen rocks at the foot of the cliff, away from where you start
  const boulder = makeShape([{ box: [0, 0, 0], size: [0.8, 0.55, 0.65] }, { a: [0.4, 0.3, 0.2], ra: 0.5 }, { a: [-0.5, -0.2, 0.3], ra: 0.5 }], { step: 0.14, blend: 0.2, ripple: (x, y, z) => wobble(x * 4, y * 4, z * 4) * 0.08 });
  scatter(boulder, new THREE.MeshStandardMaterial({ color: "#b3aea6", roughness: 1 }), 130, () => {
    const s = rnd() < 0.5 ? -1 : 1, a = s * (0.62 + rnd() * 1.7), size = 16 + Math.pow(rnd(), 3) * 130;
    o.position.set(Math.sin(a) * (R + 90 + size + rnd() * 460), size * 0.2, Math.cos(a) * (R + 90 + size + rnd() * 460));
    o.rotation.set(rnd() * 3, rnd() * 6, rnd() * 3);
    o.scale.setScalar(size);
  });
  // Pine trees: three cones on a trunk
  const pine = (() => {
    const pos = [], tones = [];
    for (const [r, y, tall, tone] of [[0.07, 0.1, 0.3, "#6b4a33"], [0.34, 0.36, 0.42, "#3f6b45"], [0.27, 0.58, 0.38, "#487a4c"], [0.18, 0.8, 0.36, "#548a56"]]) {
      const g = new THREE.ConeGeometry(r, tall, 9).toNonIndexed().translate(0, y, 0), c = new THREE.Color(tone);
      pos.push(...g.attributes.position.array);
      for (let i = 0; i < g.attributes.position.count; i++) tones.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
    g.computeVertexNormals();
    return g;
  })();
  scatter(pine, new THREE.MeshLambertMaterial({ vertexColors: true }), 620, (i) => {
    const a = i * 2.39996, d = 1700 + Math.pow(i / 620, 0.8) * 5200, tall = 260 + rnd() * 330;
    o.position.set(Math.sin(a) * d, -6, Math.cos(a) * d);
    o.rotation.set(0, rnd() * 6, 0);
    o.scale.set(tall, tall, tall);
  }, () => colour.setHSL(0.3 + rnd() * 0.06, 0.2, 0.7 + rnd() * 0.3));
  // Grass and flowers
  for (const [material, count, size, tall] of [[grassMaterial, 1700, 40, 0.7], [flowerMaterial, 260, 42, 1]]) {
    const m = new THREE.InstancedMesh(getTuft(), material, count);
    for (let i = 0; i < count; i++) {
      const a = (rnd() * 2 - 1) * 1.7, d = R + 40 + Math.pow(rnd(), 1.3) * 1300, k = size * (0.6 + rnd() * 0.7);
      if (Math.abs(a) < 0.2 && d < R + 330) { o.scale.setScalar(0.001); } else o.scale.set(k, k * tall, k);
      o.position.set(Math.sin(a) * d, -2, Math.cos(a) * d);
      o.rotation.set(0, rnd() * 3, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, colour.setHSL(0.19 + rnd() * 0.05, 0.3, 0.75 + rnd() * 0.2));
    }
    m.receiveShadow = true;
    cliffLand.add(m);
  }

  // Snowy mountains all around
  const mountain = new THREE.MeshLambertMaterial({ vertexColors: true });
  const ROCK = new THREE.Color("#7c8ba3"), DARK = new THREE.Color("#5d6f80"), GREEN = new THREE.Color("#6f8f62"), SNOW = new THREE.Color("#ffffff");
  for (let i = 0; i < 34; i++) {
    const a = i * 2.39996 + rnd() * 0.3, d = 4300 + (i / 34) * 5200, tall = 1300 + rnd() * 1500 + i * 45, wide = tall * (0.75 + rnd() * 0.35), shift = rnd() * 90;
    const g = new THREE.ConeGeometry(wide, tall, 26, 12, true), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k) + tall / 2, z = p.getZ(k), t = y / tall, turn = Math.atan2(x, z);
      const ridge = 1 + 0.34 * Math.sin(turn * 3 + shift) * (1 - t) + bumps(Math.sin(turn) * 2.4 + shift, Math.cos(turn) * 2.4 + t * 4) * 0.36;
      p.setXYZ(k, x * ridge, y + bumps(turn === Math.PI ? shift - 3.14 : Math.sin(turn) * 3 + shift, t * 7 + Math.cos(turn) * 3) * tall * 0.05 * (t < 1 ? 1 : 0) - 60, z * ridge);
    }
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    const q = flat.attributes.position, n = flat.attributes.normal, tones = [];
    for (let k = 0; k < q.count; k += 3) {
      const y = (q.getY(k) + q.getY(k + 1) + q.getY(k + 2)) / 3 / tall, slope = n.getY(k);
      const snow = y + slope * 0.25 + rnd() * 0.08 > 0.62;
      if (snow) colour.copy(SNOW); else colour.copy(ROCK).lerp(DARK, rnd() * 0.7).lerp(GREEN, clamp(1 - y * 4, 0, 1) * 0.8);
      for (let c = 0; c < 3; c++) tones.push(colour.r, colour.g, colour.b);
    }
    flat.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
    const m = new THREE.Mesh(flat, mountain);
    m.position.set(Math.sin(a) * d, 0, Math.cos(a) * d);
    cliffLand.add(m);
  }
  return cliffLand;
}
