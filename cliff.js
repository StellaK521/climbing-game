// The cliff: a giant tower of rock, climbed on every side, with ledges to rest on, and mountain goats on some of the rocks (goats.js).
// planCliff() decides where everything is, and makeCliffModel() makes the 3D shapes.

// ---------- The shape of the rock ----------

// Smooth random bumps. The same place always gives the same number, from -1 to 1.
// With "repeat" they start again after that many steps to the side, and up too unless "tall" is on.
function bumps(x, y, repeat = 0, tall = false) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  const wrap = (n) => (repeat ? ((n % repeat) + repeat) % repeat : n);
  const at = (p, q) => {
    let n = Math.imul(wrap(p), 374761393) + Math.imul(tall ? q : wrap(q), 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}

// Bumps that fit all the way around the cliff: "count" of them side by side
const around = (a, count, y) => bumps((a / (Math.PI * 2)) * count, y, count, true);

// How far the rock comes out at each spot: big blocks, cracks between them, and layers
function cliffRadius(a, h) {
  if (onSea()) return seaRadius(a, h);
  if (onGym()) return gym.radius(a, h);
  if (onSnow()) return snowRadius(a, h);
  if (onCap()) return cap.radius(a, h);
  const big = around(a, 17, h / 300), tilt = h + around(a, 11, h / 500 + 40) * 90;
  const crack = 1 - Math.abs(Math.sin(a * 7 + around(a, 22, h / 230 + 80) * 1.9));
  const layer = tilt / 118 - Math.floor(tilt / 118);
  let r = R - 6 + big * 15 - Math.pow(crack, 7) * 15 + (smooth(layer * 5) - smooth((layer - 0.8) * 5)) * 6 + around(a, 80, h / 34) * 5;
  // The foot of the cliff is wider, but not where you start
  if (h < 500) r += Math.exp(-Math.max(h, 0) / 90) * (12 + 70 * smooth((Math.abs(turnBetween(0, a)) - 0.3) / 0.6));
  return r;
}

// ---------- Planning ----------

// Plans one section, from the last ledge up to the next one: first a route that can always be climbed,
// then more ledges, goats, and holds on every side.
function* planCliff() {
  const { rnd } = tree, from = tree.last;
  const between = (lo, hi) => lo + rnd() * (hi - lo);
  const points = [], coins = [], platforms = [], goats = [], bare = [], juts = [];
  const learning = tutorial.on && from.ground;   // the wall below the first ledge is easier then, and nothing on the way needs a dyno
  const level = learning ? tutorial.WALL : gymLevels.now();   // see tutorial.js and gym-levels.js
  const finish = SETTINGS.finishMetres ? SETTINGS.finishMetres * PX : Infinity;

  function addHold(kind, a, h) {
    const p = { kind, a, h, rad: R, camA: a, r: kind === "big" ? 20 : 15, look: Math.floor(rnd() * 12), turn: between(-0.4, 0.4) };
    points.push(p);
    return p;
  }
  const spare = level ? 14 : 4;   // the walls of the gym go in and out, and that makes some moves longer
  const bringCloser = (p, before, most) => { while (moveDistance(before, p) > most - spare && p.h > before.h + 20) p.h -= 4; };

  const hard = clamp(from.h / PX / SETTINGS.hardMetres, 0, 1);
  const next = Math.min(from.h + mix(...(level ? level.rest : [SETTINGS.platformGapStart, SETTINGS.platformGapEnd]), hard) * PX, finish);
  const goal = from.a + between(-0.75, 0.75);   // the route wanders to this side

  // No holds where she would hang inside an igloo. The way up goes past the side of it.
  const igloosBelow = onSnow() ? tree.platforms.filter((d) => d.fire && d.h > from.h - 500) : [];
  const pastIgloo = (p) => {
    for (const d of igloosBelow) {
      const side = turnBetween(d.fire.a, from.a) < 0 ? -1 : 1;
      while (overIgloo(d, p.a, p.h)) p.camA = p.a += (side * 4) / R;
    }
  };

  let cur = { a: from.a, h: from.h + 150, camA: from.a, kind: "platform" };
  const jutFrom = jutHeight(rnd, from.h, next);
  while (cur.h < next - 55) {
    // Now and then a rock or a block of ice that she has to mantle over: see juts.js
    const jut = !juts.length && cur.h > jutFrom && jutAbove(cur, { rnd, room: next - 55 - cur.h, addHold, points, taken: (a, h) =>
      (onSnow() && onIce(a, h)) || igloosBelow.some((d) => overIgloo(d, a, h)) || tree.platforms.some((d) => h > d.h - 60 && h < d.h + 135 && coveredBy(d, a, 0.2)) });
    if (jut) {
      juts.push(jut);
      coins.push({ a: jut.a, h: jut.h + 62, rad: R + 34 });
      cur = jut.lip.over;
      continue;
    }
    const before = cur, m = cur.h / PX, room = next - 55 - cur.h;
    const across = between(-50, 50) + clamp((goal - cur.a) * R * 0.3, -24, 24);
    const jump = !learning && m > 10 && cur.kind !== "platform" && room > 200 && rnd() < clamp(0.13 + m / 1100, 0, 0.36) * (level ? level.dynos : 1);
    if (jump) cur = addHold("big", cur.a + across / R, cur.h + between(130, 172));
    else cur = addHold(rnd() < (level ? level.good[0] : 0.26) ? "big" : "small", cur.a + across / R, cur.h + between(...(level ? level.step : [46, 74])));
    bringCloser(cur, before.kind === "platform" ? from : before, jump ? SETTINGS.dynoDistance : SETTINGS.reachDistance);
    pastIgloo(cur);
    if (jump) {
      bare.push({ a: (before.a + cur.a) / 2, h: (before.h + cur.h) / 2 });
      for (const t of [0.35, 0.6, 0.85]) coins.push({ a: mix(before.a, cur.a, t), h: mix(before.h, cur.h, t) - 20 + 90 * t * (1 - t), rad: R + 48 });
    } else if (rnd() < 0.34) coins.push({ a: cur.a, h: cur.h + 26, rad: R + 34 });
  }
  const route = [...points];
  yield;

  // A ledge starts beside a hold, and there is a way up at both ends
  const s = rnd() < 0.5 ? -1 : 1, top = cur.h + 55 >= finish;
  const igloos = onSnow() && (from.ground || !from.deck.fire);   // on the mountain every second level has a few of them
  function addLedge(under, long, igloo) {
    const near = under.a + (s * 26) / R, far = near + (s * long) / R;
    const deck = { ledge: true, h: under.h + 55, lo: Math.min(near, far), hi: Math.max(near, far), gaps: [], time: 0, top, seed: Math.floor(rnd() * 1e6) };
    const wayUp = (edge, side) => {
      const p = { kind: "platform", a: edge + (side * 30) / R, h: deck.h, rad: R + 46, r: 24, side, top: deck.top, hole: edge - (side * 26) / R, deck };
      p.camA = p.a;
      points.push(p);
      return p;
    };
    const platform = wayUp(near, s);
    bringCloser(platform, under, SETTINGS.reachDistance);
    deck.h = platform.h;
    const other = wayUp(far, -s), hold = addHold("small", other.hole, deck.h - 55);
    hold.extra = true;
    while (moveDistance(hold, other) > SETTINGS.reachDistance - spare && hold.h < deck.h - 32) hold.h += 4;
    platforms.push(deck);
    if (igloo) planIgloo(deck);   // see campfire.js
    for (const t of [0.3, 0.5, 0.7]) { const a = mix(deck.lo, deck.hi, t); coins.push({ a, h: deck.h + 112, rad: mix(R + 50, R + IGLOO.walk, besideIgloo(deck, a)), near: true }); }
    if (!igloo && !level) planChest(deck, [0.36, 0.43, 0.5, 0.57, 0.64].map((t) => mix(deck.lo, deck.hi, t)));
    return platform;
  }
  // One at the end of the route, and more of them around the cliff, so there is a place to rest on every side
  const platform = addLedge(cur, between(...(level ? level.long : [onSnow() ? 370 : 270, 430])), igloos), { deck } = platform, LEDGES = level ? level.ledges : 7, apart = (Math.PI * 2) / LEDGES;
  for (let i = 1; i < LEDGES; i++) addLedge(addHold("small", cur.a + i * apart + between(-0.08, 0.08), cur.h - (top ? 0 : between(0, 240))), igloos && i % 2 === 0 && i < 6 ? between(370, 400) : between(180, 260), igloos && i % 2 === 0 && i < 6);

  // Is there room on the rock for a hold here?
  const ledges = [...tree.platforms, ...platforms], below = tree.points.filter((p) => p.h > from.h - 500);
  const withIgloo = [...igloosBelow, ...platforms.filter((d) => d.fire)];
  const boxes = new Map(), COLUMNS = Math.floor((R * Math.PI * 2) / 100);   // the holds in every box of about 100 by 100, so only the close ones have to be looked at
  const box = (a, h, i = 0, j = 0) => {
    const column = Math.floor((a / (Math.PI * 2)) * COLUMNS) + i;
    return (Math.floor(h / 100) + j) * COLUMNS + ((column % COLUMNS) + COLUMNS) % COLUMNS;
  };
  const note = (p) => { const k = box(p.a, p.h); boxes.has(k) ? boxes.get(k).push(p) : boxes.set(k, [p]); return p; };
  [...points, ...below].forEach((p) => p.kind !== "platform" && note(p));
  const NEAR = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [i, j]));
  const free = (a, h, space) =>
    !NEAR.some(([i, j]) => (boxes.get(box(a, h, i, j)) || []).some((p) => barkDistance(p, a, h) < (p.goat ? Math.max(space, 92) : space))) &&
    !ledges.some((d) => h > d.h - 60 && h < d.h + 135 && coveredBy(d, a, 0.2)) && !withIgloo.some((d) => overIgloo(d, a, h)) && !nearJut(juts, a, h, space) && !nearJut(tree.juts, a, h, space) && !bare.some((b) => barkDistance(b, a, h) < 62);

  yield;
  jutsAround({ rnd, from: from.h, to: deck.h, addHold, points, juts, note, free: (a, h, space) => free(a, h, space) && !(onSnow() && onIce(a, h)) });

  // Places to grab on the long sheets of ice, like those on the vines of the tree: see ice-sheets.js
  if (onSnow()) alongIce(from.h + (from.ground ? 150 : 30), deck.h, (a, h) => {
    if (free(a, h, 40)) Object.assign(note(addHold("vine", a, h)), { extra: true });
  });

  yield;

  // Goats, each on its own flat rock
  const herd = !onCliff() ? 0 : clamp((deck.h / PX - SETTINGS.goatsFromMetres) / 12, 0, 1) * mix(SETTINGS.goatsLow, SETTINGS.goatsHigh, hard);
  const steps = route.filter((p) => p.h > SETTINGS.goatsFromMetres * PX);
  for (let tries = 0; tries < 400 && goats.length < herd * 4 && steps.length; tries++) {
    // The first ones stand close to the route, and the others anywhere
    const beside = goats.length < herd && tries < 160 && steps[Math.floor(rnd() * steps.length)];
    const a = beside ? beside.a + ((rnd() < 0.5 ? -1 : 1) * between(70, 150)) / R : rnd() * Math.PI * 2;
    const h = beside ? beside.h + between(-20, 60) : between(Math.max(from.h + 160, SETTINGS.goatsFromMetres * PX), deck.h - 90);
    const clear = h < deck.h - 90 && free(a, h, 66) && !route.some((p) => Math.abs(turnBetween(p.a, a)) * R < 68 && p.h > h - 25 && p.h < h + 150);
    if (!clear || goats.some((g) => barkDistance(g.rock, a, h) < 230)) continue;
    const rock = Object.assign(note(addHold("big", a, h)), { goat: true, extra: true, r: 24, turn: between(-0.12, 0.12) });
    goats.push({ rock });
  }

  yield;
  const cracks = hasCracks() ? yield* planCracks({ rnd, from: from.h, to: deck.h, route, free, note, addHold, points }) : [];   // see cracks.js

  yield;

  // A hold above both ends of every ledge
  for (const p of [...below, ...points.filter((q) => q.kind === "platform")]) {
    if (p.kind !== "platform" || p.ground || p.top) continue;
    for (let tries = 0; tries < 80; tries++) {
      const a = p.a + between(-60, 60) / R, h = p.h + between(160, 215);
      if (h < from.h + 20 || h > deck.h || !free(a, h, tries < 25 ? 62 : 42)) continue;   // closer to others if there is no other room
      note(addHold("big", a, h)).extra = true;
      break;
    }
  }

  // Clusters of ice that grow out of the mountain, and the holds that come after this stay away from them: see ice-spikes.js
  const spikes = !onSnow() ? [] : planSpikes(rnd, from.h, deck.h, (a, h) => onIce(a, h) || onIce(a - 60 / R, h) || onIce(a + 60 / R, h) || !free(a, h, 62) || juts.some((j) => Math.abs(turnBetween(j.a, a)) * R < 180 && h > j.h - 200 && h < j.h + 260) ||
    [...points, ...below].some((p) => p.kind !== "platform" && inSpikes([{ a, h }], p.a, p.h)) || ledges.some((d) => h > d.h - 190 && h < d.h + 480 && coveredBy(d, a, 1.6)));

  // Holds all the way around
  const seed = rnd() * 6, [close, wide] = level ? level.apart : [60, 74];
  yield;
  for (let i = 0; i < 7500; i++) {
    if (i % 100 === 0) yield;
    const a = rnd() * Math.PI * 2, h = between(from.h + (from.ground ? 165 : 20), deck.h + 10);
    const thin = Math.sin(a * 6 + h * 0.004 + seed) + Math.sin(a * 9 - h * 0.009 + seed) > 0.9;   // some parts have fewer holds
    if (!free(a, h, thin ? wide : close) || (onSnow() && (onIce(a, h) || inSpikes(spikes, a, h)))) continue;
    note(addHold(rnd() < (level ? level.good[1] : 0.2) ? "big" : "small", a, h)).extra = true;
    if (rnd() < 0.09) coins.push({ a, h: h + 26, rad: R + 34 });
  }

  if (level) {
    coins.length = 0;   // the gym is for practice: no coins, and no chests either
    // Its walls go in and out more, so the holds on them do too
    for (const p of points) if (p.kind !== "platform") p.rad += gym.radius(p.a, p.h) - R;
  }

  points.sort((p, q) => p.h - q.h);
  tree.last = platform;
  return { from: from.h, to: platform.h, points, coins, platforms, goats, cracks, juts, branches: [], vines: [], ladders: [], spikes };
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
  catchShadow(rock);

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

// How many times the rock picture repeats around the cliff
const rockTurns = () => (onCap() ? 42 : 11);

// The colour laid over the rock picture: dark cracks, rusty streaks, and moss near the ground
function rockTint(a, h, radius, out, up) {
  if (onSea()) { seaTint(a, h, radius, out, up); return; }
  if (onSnow()) { snowTint(a, h, radius, out); return; }
  if (onCap()) { capTint(a, h, radius, out); return; }
  const deep = clamp((radius - R + 24) / 36, 0, 1), light = mix(0.62, 1.1, deep);
  const rust = smooth(around(a, 39, h / 420 + 20) * 1.6 - 0.1), moss = clamp(1 - h / 260, 0, 1) * (0.5 + 0.5 * around(a, 59, h / 60 + 60));
  const cold = smooth((h / PX - 45) / 90) * smooth(around(a, 50, h / 50 + 90) * 2.2);   // snow in the cracks higher up
  out.push(mix(light * mix(1, 1.06, rust) * mix(1, 0.8, moss), 1.7, cold * 0.75), mix(light * mix(1, 0.84, rust), 1.75, cold * 0.75), mix(light * mix(1, 0.68, rust) * mix(1, 0.65, moss), 1.85, cold * 0.75));
}

function* makeWall(from, to, cracks) {
  // The first and the last corner of each row are the same place, where the wall closes
  const fine = onSea() || onSnow(), wide = onSnow() ? 341 : fine ? 401 : 271, angles = Array.from({ length: wide }, (_, i) => (i / (wide - 1) - 0.5) * Math.PI * 2);
  const up = Math.max(2, Math.ceil((to - from) / (fine ? 9 : 11))), pos = [], normal = [], uv = [], colour = [], index = [];
  // Every spot once, with one extra row below and above, so that each spot knows its neighbours
  const spots = [], out = [];
  for (let j = -1; j <= up + 1; j++) {
    yield;
    const h = mix(from, to, j / up);
    // The rock stays behind the sheets of ice
    for (const a of angles) { const r = cliffRadius(a, h) - (onSnow() ? iceAt(a, h) * 7 : 0); out.push(r); spots.push(place(a, r, h)); }
  }
  const across = new THREE.Vector3(), rise = new THREE.Vector3();
  for (let j = 0; j <= up; j++) {
    yield;
    const h = mix(from, to, j / up);
    for (let i = 0; i < wide; i++) {
      const at = (j + 1) * wide + i;
      let p = spots[at];
      across.subVectors(spots[i < wide - 1 ? at + 1 : at - wide + 2], spots[i ? at - 1 : at + wide - 2]);
      rise.subVectors(spots[at + wide], spots[at - wide]);
      across.cross(rise).normalize();
      const inward = pushedIn(cracks, angles[i], h);   // see cracks.js
      if (inward) p = place(angles[i], out[at] - inward, h);
      pos.push(p.x, p.y, p.z);
      normal.push(across.x, across.y, across.z);
      uv.push((i / (wide - 1)) * 11, h / 330);
      rockTint(angles[i], h, out[at], colour, across.y);
      if (i < wide - 1 && j < up) {
        const k = j * wide + i, l = k + wide;
        index.push(k, k + 1, l, k + 1, l + 1, l);
      }
    }
  }
  return meshData(pos, normal, uv, colour, index);
}

// A shelf of rock with grass on top
function makeLedge(d, most = PLATFORM_RAD) {
  const rnd = makeRandom(d.seed), steps = Math.max(6, Math.round(((d.hi - d.lo) * R) / 16)), rings = [];
  for (let i = 0; i <= steps; i++) {
    const a = mix(d.lo, d.hi, i / steps), end = i === 0 || i === steps ? 1 : 0, rough = () => rnd() * 2 - 1;
    const inner = d === START_ROCK.deck ? R - 80 : cliffRadius(a, d.h) - 14, out = most === PLATFORM_RAD ? ledgeEdge(d, a) : most, outer = out + rough() * 7 - end * 10;
    rings.push([[inner, 0], [outer - 7, 0], [outer, -6], [outer - 6 + rough() * 5, -20 + rough() * 4], [out - 54 + rough() * 9, -44 + rough() * 9 + end * 10], [R - 26, -92 + rough() * 14 + end * 24]]
      .map(([rad, y]) => place(a, rad, d.h + y)));
  }
  const pos = [], colour = [], uv = [], grass = d === START_ROCK.deck ? [0.78, 0.76, 0.68] : onSnow() ? [1, 0, 0.3] : onCap() ? [0.98, 0.95, 0.84] : [0.62, 0.86, 0.42], stone = onSnow() ? [0.9, 0, 0] : [1, 0.95, 0.88];   // on the mountain these are the numbers of snowTint()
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
  if (d === START_ROCK.deck) for (let i = 0; i < steps; i++) { face(rings[i][5], rings[i][0], rings[i + 1][5], stone); face(rings[i + 1][5], rings[i][0], rings[i + 1][0], stone); }   // its back, for when the cliff is not there
  for (let k = 1; k < 5; k++) { face(rings[0][0], rings[0][k + 1], rings[0][k], stone); face(rings[steps][0], rings[steps][k], rings[steps][k + 1], stone); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function* makeCliffModel(section) {
  const group = new THREE.Group(), own = [], sides = [], { rock, small, big, perch, holds = holdMaterial } = onSnow() ? getSnowParts() : onSea() ? getSeaParts() : onCap() ? getCapParts() : getCliffParts(), rnd = makeRandom(Math.floor(section.to));
  const add = (shape, material = rock) => {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = true;
    own.push(shape);
    group.add(m);
  };
  if (onCap()) makeCapWall(section, group, own);
  else add(yield* makeWall(section.from === 0 ? (onSea() ? -110 : -40) : section.from, section.to, section.cracks));
  yield;
  for (const c of section.cracks || []) add(yield* makeCrack(c));
  for (const d of section.platforms) if (!d.small) { add(makeLedge(d)); yield; }
  for (const j of section.juts) if (j.big) add(capRoof(j));   // see cap.js
  const juts = section.juts.filter((j) => !j.big);
  if (juts.length) add(joinShapes(juts.map(onSnow() ? iceJut : rockJut)), onSnow() ? getSheetParts().ice : rock);   // see juts.js
  yield;
  for (const d of section.platforms) if (d.chest) addChest(d, group);
  for (const d of section.platforms) if (d.fire) addIgloo(d, group);

  // Many copies of one shape are drawn together, which is much faster. The holds are in groups by
  // side and height, so that the ones around the back or out of the picture are not drawn: see hideBack()
  const copies = new Map(), o = new THREE.Object3D();
  let copied = 0;
  const copy = (shape, material, position, a, tilt, size = 1, part = "") => {
    const id = shape.uuid + part;
    if (!copies.has(id)) copies.set(id, { shape, material, list: [], a: part && a });
    o.position.copy(position);
    o.rotation.set(0, a, tilt, "YXZ");
    o.scale.setScalar(size);
    o.updateMatrix();
    copies.get(id).list.push(o.matrix.clone());
  };
  for (const p of section.points) {
    if (p.kind === "platform" || p.kind === "jut" || p.crack) continue;
    const shapes = p.shape ? getCapParts().shapes[p.shape] : p.kind === "vine" ? [getSheetParts().knob] : p.kind === "big" ? big : small;
    if (++copied % 20 === 0) yield;
    copy(p.goat ? perch : shapes[p.look % shapes.length], holds, place(p.a, cliffRadius(p.a, p.h) - 1, p.h), p.a, p.turn * 0.6, 1, `${sideOf(p.a)},${Math.floor(p.h / 400)}`);
  }
  if (onCap()) {
    growOnWall(section, copy);
    const { blocks } = getCapParts();
    for (const d of section.platforms) if (d.small) { const a = (d.lo + d.hi) / 2; copy(blocks[d.seed % 3], rock, place(a, R + 6, d.h), a, 0, 1, `${sideOf(a)},little`); }
  }
  yield;
  // Grass on the ledges and in the cracks, or icicles under the ledges
  const tuft = getTuft();
  if (onSnow()) {
    for (const d of section.platforms) hangIcicles(d, copy, rnd);
    yield;
    yield* addSheets(section, group, own, sides, copy);
    addSpikes(section, group, sides);
  } else for (const d of section.platforms) {
    for (let i = 0; i < (d.small ? 3 : onCap() ? 7 : 26); i++) {
      const a = mix(d.lo, d.hi, rnd());
      copy(tuft, grassMaterial, place(a, R + 8 + (rnd() < 0.5 ? rnd() * 12 : 60 + rnd() * 16), d.h - 1), rnd() * 3, 0, 15 + rnd() * 12);
    }
  }
  if (!onSnow() && !onCap()) for (let i = 0; i < 60; i++) {
    if (i % 4 === 0) yield;
    const a = rnd() * Math.PI * 2, h = mix(section.from, section.to, rnd());
    if (h / PX > 150 || section.points.some((p) => barkDistance(p, a, h) < 48) || pushedIn(section.cracks, a, h)) continue;
    for (let k = 0; k < 3; k++) copy(tuft, grassMaterial, place(a + (k - 1) * 0.012, cliffRadius(a, h) - 2, h), a + k, 0, 20 + rnd() * 14);
  }
  yield;
  for (const { shape, material, list, a } of copies.values()) {
    const m = new THREE.InstancedMesh(shape, material, list.length);
    list.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    m.castShadow = shape !== tuft;
    m.receiveShadow = true;
    if (a !== "") { m.userData.side = (sideOf(a) + 0.5) * SIDE; sides.push(m); }
    group.add(m);
  }
  yield;
  addCoinModels(section, group);
  addSnackModels(section, group);
  yield;
  for (const g of section.goats) startGoat(g, group);
  group.userData = { own, sides };
  treeGroup.add(group);
  return group;
}

// The holds around the back of the cliff are not drawn
const SIDE = Math.PI / 5, sideOf = (a) => Math.floor(a / SIDE);
function hideBack() {
  const most = Math.acos(R / (R + 1500)) + SIDE / 2 + 0.3;   // the camera is never farther away than that
  for (const { userData } of treeGroup.children) {
    if (userData.sides) for (const m of userData.sides) m.visible = Math.abs(turnBetween(view.cam, m.userData.side)) < most;
  }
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

// ---------- The lake ----------

// The lake lies all the way around the cliff. In between is a bank of grass, because that is where she lands.
const LAKE = { from: 1010, to: 2650 };   // as a distance from the middle of the cliff
const lakeStart = (a) => LAKE.from + around(a, 9, 3) * 70 + around(a, 23, 9) * 26;
const lakeEnd = (a) => LAKE.to + around(a, 7, 5) * 330 + around(a, 19, 7) * 90;
// How far into the water a spot is. Below 0 is dry land.
const shoreAt = (a, d) => Math.min(d - lakeStart(a), lakeEnd(a) - d);

const waterTime = { value: 0 };
function makeLake(land, rnd) {
  const AROUND = 220, OUT = [-46, -22, 0, 12, 40, 110, 260], pos = [], deep = [], index = [];
  for (let i = 0; i <= AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2, from = lakeStart(a), to = lakeEnd(a);
    const row = [...OUT.map((x) => from + x), (from + to) / 2, ...OUT.map((x) => to - x).reverse()];
    row.forEach((d, k) => {
      pos.push(Math.sin(a) * d, 0, Math.cos(a) * d);
      deep.push(Math.min(d - from, to - d));
      if (i < AROUND && k < row.length - 1) {
        const p = i * row.length + k, q = p + row.length;
        index.push(p, p + 1, q, q, p + 1, q + 1);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("deep", new THREE.Float32BufferAttribute(deep, 1));
  g.setIndex(index);
  const water = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.16, transparent: true, depthWrite: false });
  water.onBeforeCompile = (shader) => {
    shader.uniforms.time = waterTime;
    shader.vertexShader = ("attribute float deep; varying float vDeep; varying vec3 vSpot;\n" + shader.vertexShader)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDeep = deep; vSpot = position;");
    shader.fragmentShader = ("varying float vDeep; varying vec3 vSpot; uniform float time; float wet;\n" + shader.fragmentShader)
      .replace("#include <color_fragment>", `
        // Sand at the edge, then turquoise, then deep blue, with a thin line of foam that moves in and out
        float edge = vDeep + sin(vSpot.x * 0.05) * sin(vSpot.z * 0.043) * 9.0;
        wet = smoothstep(-2.0, 2.0, edge);
        vec3 sand = vec3(0.62, 0.5, 0.32) * (0.9 + 0.1 * sin(vSpot.x * 0.9) * sin(vSpot.z * 1.1));
        vec3 blue = mix(vec3(0.16, 0.5, 0.5), vec3(0.03, 0.2, 0.36), smoothstep(10.0, 330.0, edge));
        float tide = edge - 7.0 - 4.0 * sin(time * 0.8 + vSpot.x * 0.012 + vSpot.z * 0.009);
        blue = mix(blue, vec3(0.85, 0.95, 0.95), 0.55 * smoothstep(3.0, 0.0, abs(tide)));
        diffuseColor.rgb = mix(sand, blue, wet);
        diffuseColor.a = mix(smoothstep(-36.0, -14.0, edge), 1.0, wet);`)
      .replace("#include <normal_fragment_maps>", `
        // Small waves, calmer in the distance
        vec2 w = vSpot.xz;
        float calm = wet / (1.0 + vViewPosition.z * vViewPosition.z * 0.0000012);
        vec2 wave = vec2(cos(w.x * 0.045 + w.y * 0.02 + time * 1.1), cos(w.y * 0.05 - w.x * 0.017 + time * 0.9)) * 0.045
          + vec2(cos(w.x * 0.13 - w.y * 0.09 - time * 1.7), cos(w.y * 0.15 + w.x * 0.07 + time * 1.5)) * 0.04
          + vec2(cos(w.x * 0.31 + w.y * 0.21 + time * 2.3), cos(w.y * 0.29 - w.x * 0.25 - time * 2.1)) * 0.03;
        normal = normalize((viewMatrix * vec4(wave.x * calm, 1.0, wave.y * calm, 0.0)).xyz);`)
      .replace("#include <opaque_fragment>", `
        // The sky is mirrored more the flatter you look across the water
        float flatness = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight = mix(outgoingLight, vec3(0.55, 0.74, 0.92), wet * (0.08 + 0.5 * flatness));
        #include <opaque_fragment>`);
  };
  const m = new THREE.Mesh(g, water);
  m.position.y = 2.5;
  m.receiveShadow = true;
  m.renderOrder = 1;
  land.add(m);

  // Water lilies in the shallow parts, and reeds along the edges
  const o = new THREE.Object3D(), leaf = new THREE.CircleGeometry(1, 14, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2);
  const petals = makeShape(Array.from({ length: 7 }, (_, i) => ({ a: [0, 0.1, 0], b: [Math.sin(i * 0.9) * 0.75, 0.42, Math.cos(i * 0.9) * 0.75], ra: 0.13, rb: 0.24, squash: [1, 0.7, 1] })), { step: 0.09, blend: 0.05, paint: (x, y, z) => (Math.hypot(x, z) < 0.2 ? "#ffd35c" : "#ffffff") });
  const LILIES = 420, BLOOMS = 120, REEDS = 700;
  const lilies = new THREE.InstancedMesh(leaf, new THREE.MeshLambertMaterial({ color: "#4f9a4a" }), LILIES);
  const blooms = new THREE.InstancedMesh(petals, new THREE.MeshLambertMaterial({ vertexColors: true }), BLOOMS);
  const reeds = new THREE.InstancedMesh(getTuft(), reedMaterial(), REEDS), colour = new THREE.Color();
  let x = 0, z = 0;
  for (let i = 0; i < LILIES; i++) {
    if (i % 12 === 0) { const a = rnd() * Math.PI * 2, d = rnd() < 0.75 ? lakeStart(a) + 60 + rnd() * 110 : lakeEnd(a) - 70 - rnd() * 90; x = Math.sin(a) * d; z = Math.cos(a) * d; }
    const size = 9 + rnd() * 9;
    o.position.set(x + (rnd() - 0.5) * 120, 3.6 + rnd() * 0.5, z + (rnd() - 0.5) * 120);
    o.rotation.set(0, rnd() * 6, 0);
    o.scale.setScalar(shoreAt(Math.atan2(o.position.x, o.position.z), Math.hypot(o.position.x, o.position.z)) < 16 ? 0.001 : size);
    o.updateMatrix();
    lilies.setMatrixAt(i, o.matrix);
    lilies.setColorAt(i, colour.setHSL(0.27 + rnd() * 0.06, 0.25, 0.7 + rnd() * 0.3));
    if (i < BLOOMS * 3 && i % 3 === 0) {
      o.position.y += 0.8;
      o.scale.multiplyScalar(0.85);
      o.updateMatrix();
      blooms.setMatrixAt(i / 3, o.matrix);
      blooms.setColorAt(i / 3, colour.set(["#ffffff", "#ffc3dc", "#ff9cc4"][Math.floor(rnd() * 3)]));
    }
  }
  let side = 0, middle = 0;
  for (let i = 0; i < REEDS; i++) {
    if (i % 14 === 0) { middle = rnd() * Math.PI * 2; side = rnd() < 0.55 ? 1 : 0; }
    const a = middle + (rnd() - 0.5) * 0.13, d = side ? lakeStart(a) + 4 + rnd() * 26 : lakeEnd(a) - 4 - rnd() * 40, k = (side ? 62 : 110) * (0.7 + rnd() * 0.5);
    o.position.set(Math.sin(a) * d, -2, Math.cos(a) * d);
    o.rotation.set(0, rnd() * 3, 0);
    o.scale.set(k * 0.8, k * 1.25, k * 0.8);
    o.updateMatrix();
    reeds.setMatrixAt(i, o.matrix);
  }
  for (const plants of [lilies, blooms, reeds]) { plants.frustumCulled = false; plants.receiveShadow = true; land.add(plants); }
}

const reedMaterial = () => plantPicture((g) => {
  const rnd = makeRandom(17);
  for (let i = 0; i < 17; i++) {
    const x = 70 + rnd() * 116, lean = (x - 128) * 0.5 + rnd() * 24 - 12, tall = 150 + rnd() * 96;
    g.strokeStyle = `hsl(${78 + rnd() * 24},38%,${30 + rnd() * 18}%)`;
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 256 - tall * 0.6, x + lean, 256 - tall); g.stroke();
    if (i % 3) continue;
    g.strokeStyle = "#6d4526";   // a bulrush
    g.lineWidth = 13;
    g.lineCap = "round";
    g.beginPath(); g.moveTo(x + lean * 0.9, 256 - tall * 0.93); g.lineTo(x + lean, 262 - tall * 1.1 + 22); g.stroke();
    g.lineCap = "butt";
  }
});

// Tall purple and blue spikes, and red poppies
const lakeFlowerMaterial = () => plantPicture((g) => {
  const rnd = makeRandom(5);
  for (let i = 0; i < 5; i++) {
    const x = 36 + i * 46 + rnd() * 10 - 5, top = [70, 22, 104, 38, 84][i], poppy = i % 2 === 0;
    g.strokeStyle = "#4b7f3a";
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(128 + (x - 128) * 0.45, 256); g.quadraticCurveTo(x, 200, x, top + 8); g.stroke();
    for (const s of [-1, 1]) leafPath(g, x + s * 3, 226 - rnd() * 26, 22, s, "#55903f", "#74ad52");
    if (poppy) {
      g.fillStyle = "#ea4a33";
      for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.57) * 9, top + 10 + Math.sin(k * 1.57) * 8, 14, 12, k, 0, 7); g.fill(); }
      g.fillStyle = "#3a1d22";
      g.beginPath(); g.arc(x, top + 10, 6, 0, 7); g.fill();
      continue;
    }
    for (let k = 0; k < 30; k++) {   // small bells in a spike, wider towards the bottom
      const t = k / 30, out = Math.sin(k * 2.4) * (3 + t * 13);
      g.fillStyle = `hsl(${(i === 1 ? 262 : 226) + rnd() * 16},${58 + rnd() * 18}%,${54 + rnd() * 24}%)`;
      g.beginPath(); g.ellipse(x + out, top + t * 104, 4.5 + t * 3, 4 + t * 3, out * 0.05, 0, 7); g.fill();
    }
  }
});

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
  const floor = new THREE.Mesh(new THREE.CircleGeometry(11000, 64), catchShadow(new THREE.MeshLambertMaterial({ map: meadow })));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = "ground";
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
    const a = i * 2.39996, d = LAKE.to + 420 + Math.pow(i / 620, 0.8) * 5000, tall = 260 + rnd() * 330;
    o.position.set(Math.sin(a) * d, -6, Math.cos(a) * d);
    o.rotation.set(0, rnd() * 6, 0);
    o.scale.set(tall, tall, tall);
  }, () => colour.setHSL(0.3 + rnd() * 0.06, 0.2, 0.7 + rnd() * 0.3));
  // Grass and flowers all around, on the bank between the cliff and the lake and on the far side of the water.
  // Each kind grows in patches.
  const plants = (material, count, size, tall, from, wide, patches) => {
    const m = new THREE.InstancedMesh(getTuft(), material, count), spot = [0, 0];
    for (let i = 0; i < count; i++) {
      if (i % patches === 0) { spot[0] = rnd() * Math.PI * 2; spot[1] = from(spot[0]) + rnd() * wide; }
      const d = spot[1] + (rnd() - 0.5) * (patches > 1 ? 130 : 0), a = spot[0] + ((rnd() - 0.5) * (patches > 1 ? 170 : 0)) / d, k = size * (0.6 + rnd() * 0.7);
      const hidden = Math.abs(turnBetween(0, a)) < 0.13 && d < R + 250 || d < R + 30 || shoreAt(a, d) > -14;   // keep where you start, and the water, clear
      o.scale.set(k, k * tall, k).multiplyScalar(hidden ? 0.001 : 1);
      o.position.set(Math.sin(a) * d, -2, Math.cos(a) * d);
      o.rotation.set(0, rnd() * 3, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, colour.setHSL(0.19 + rnd() * 0.05, 0.3, 0.75 + rnd() * 0.2));
    }
    m.receiveShadow = true;
    m.frustumCulled = false;
    cliffLand.add(m);
  };
  const bank = () => R + 40, beyond = (a) => lakeEnd(a) + 30, shore = LAKE.from - R;
  plants(grassMaterial, 2600, 38, 0.7, bank, shore, 1);
  plants(grassMaterial, 1500, 60, 0.7, beyond, 900, 1);
  plants(flowerMaterial, 640, 42, 1, bank, shore, 9);
  plants(lakeFlowerMaterial(), 420, 50, 1.15, bank, shore, 11);
  plants(flowerMaterial, 500, 85, 1, beyond, 500, 10);
  plants(lakeFlowerMaterial(), 420, 95, 1.15, beyond, 500, 10);
  makeLake(cliffLand, rnd);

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
