// The tree: where the holds, branches, platforms and coins are. Nothing is drawn here.
// The 3D shapes are made in models.js. The cliff uses this file too, with its own plan from cliff.js.
//
// Places on the tree use three numbers:
//   a   = angle around the trunk
//   h   = height (40 = 1 metre)
//   rad = distance from the middle of the trunk

const PX = 40;       // units in a metre
const STAND = 143;   // chest height above a platform when standing

// Which side of the tree the camera is on, how high it is, and the time
const view = { cam: 0, h: 0, time: 0 };

// Random numbers that repeat for the same seed
function makeRandom(seed) {
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// The trunk is not straight: this is how far its middle has wandered at each height
function axisX(h) { return map.wander * smooth(h / 900) * (Math.sin(h * 0.0019) * 70 + Math.sin(h * 0.0047 + 1) * 20); }
function axisZ(h) { return onCap() ? cap.lean(h) : map.wander * smooth(h / 900) * (Math.sin(h * 0.0016 + 2) * 60 + Math.sin(h * 0.0041) * 18); }

// How thick the trunk is at each spot: ridges, bulges, and wide roots at the bottom
function trunkRadius(a, h) {
  if (onRock()) return cliffRadius(a, h);
  const bend = Math.sin(h * 0.0075) * 0.9 + Math.sin(h * 0.0031 + 1) * 0.8;
  let r = R - 5 + Math.sin(a * 5 + bend) * 5 + Math.sin(a * 9 - bend * 1.7 + 2) * 3.2 + Math.sin(h * 0.017 + Math.sin(a * 3) * 2) * 2.6;
  if (h < 420) {
    const front = 0.16 + 0.84 * smooth((1 - Math.cos(a)) * 1.5);   // keep the front clear for climbing
    const lobe = Math.pow(0.5 + 0.5 * Math.cos(a * 7 + 3.14 + Math.sin(a * 2) * 0.5), 1.5);
    const low = Math.exp(-Math.max(h, 0) / 62), mid = Math.exp(-Math.max(h, 0) / 170);
    r += (low * (22 + 150 * lobe) + mid * (12 + 26 * lobe)) * front;
  }
  return r;
}

// Where a place on the tree is, as seen from the camera's side:
//   x = left or right, h = height, z = towards the camera
function flat(p, cam = view.cam, ref = view.h) {
  const c = Math.cos(cam), s = Math.sin(cam);
  const dx = axisX(p.h) - axisX(ref), dz = axisZ(p.h) - axisZ(ref);
  return {
    x: p.rad * Math.sin(p.a - cam) + dx * c - dz * s,
    h: p.h,
    z: p.rad * Math.cos(p.a - cam) + dx * s + dz * c,
  };
}

// How far the bark sticks out towards the camera at x and h, seen from the camera's side
function barkZ(x, h) {
  const m = flat({ a: 0, rad: 0, h });
  const across = clamp((x - m.x) / R, -0.98, 0.98);
  const a = Math.asin(across);
  return m.z + barkOut(a + view.cam, h) * Math.cos(a);
}
// The same as trunkRadius(), but in front of the ice that sticks out of the snowy mountain
const barkOut = (a, h) => (onSnow() ? Math.max(trunkRadius(a, h), iceFront(a, h)) : trunkRadius(a, h));

// ---------- Building the tree ----------

let tree = null;

function buildTree(seed) {
  if (tree) tree.sections.forEach(removeSectionModel);
  view.h = 0;
  tree = { points: [], sections: [], coins: [], coinsMade: 0, platforms: [], branches: [], juts: [], goats: [], rnd: makeRandom(seed), last: null, next: null, top: 0, chests: [], snacks: [], seed };
  const ground = { kind: "platform", ground: true, a: 0, h: 0, rad: R + 70, camA: 0, r: 25, deck: { ground: true, h: 0, gaps: [], time: 0 } };
  tree.points.push(ground);
  tree.last = ground;
  tree.next = finish(planNext());
  growTree(2000);
}

// A "function*" does its work in small steps, with a pause at every "yield". Planning a section and making its model takes
// 50 to 250 milliseconds. In one go the game would stand still for that long, in the middle of a climb: see growSoon().
function* planNext() { return onCap() ? cap.plan() : onRock() ? yield* planCliff() : yield* planSection(); }
// All the steps at once
function finish(work) {
  for (;;) { const { done, value } = work.next(); if (done) return value; }
}

// Adds more tree until it is at least this high, and takes away what is far below.
// The game calls this all the time, so the tree never runs out.
function growTree(h) {
  while (tree.top < h && (tree.work || tree.next)) {
    finish(tree.work || addSection());
    tree.work = null;
  }
  // The bottom always stays, because that is where she lands
  // In the gym the platform she falls back to stays too, however far below it is
  const low = Math.min(view.h, onGym() && game.rested ? game.rested.h : Infinity) - (onCap() ? 3000 : 1800);   // the pitches of El Capitan are long
  const gone = tree.sections.filter((s) => s.from > 1400 && s.to < low);
  if (gone.length) {
    gone.forEach(removeSectionModel);
    tree.sections = tree.sections.filter((s) => !gone.includes(s));
    const above = (p) => p.h > low;
    tree.points = tree.points.filter(above);
    tree.coins = tree.coins.filter(above);
    tree.platforms = tree.platforms.filter(above);
    tree.branches = tree.branches.filter(above);
    tree.juts = tree.juts.filter(above);
    tree.goats = tree.goats.filter((g) => above(g.rock));
    tree.snacks = tree.snacks.filter((s) => above(s.at));
  }
}

// Works on the next section for a few milliseconds, if the tree is not this high yet. The game calls it in every frame, long
// before she gets there, so that the picture never stops for it.
const WORK_TIME = 3;
function growSoon(h) {
  if (tree.top >= h || !(tree.work || tree.next)) return;
  tree.work = tree.work || addSection();
  const until = performance.now() + WORK_TIME;
  do {
    if (tree.work.next().done) { tree.work = null; return; }
  } while (performance.now() < until);
}

// The difference between two angles, the short way around
const turnBetween = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// How far apart two places are on the bark
const barkDistance = (p, a, h) => Math.hypot(turnBetween(p.a, a) * R, p.h - h);

// A platform is a deck of planks all the way around the trunk. "gaps" are the angles of the gaps you climb
// up through. In tree.points there is one place for each gap, and all of them share the same deck.
const GAP = 0.19;   // half as wide as a gap
const gapNear = (deck, a) => deck.gaps.reduce((least, g) => Math.min(least, Math.abs(turnBetween(g, a))), 9);
// Is this side of the tree covered by the planks?
// A ledge on the cliff has no gaps: it goes from one angle to another, and you climb up past its ends.
const coveredBy = (deck, a, extra = 0) => (deck.ledge ? Math.abs(turnBetween((deck.lo + deck.hi) / 2, a)) < (deck.hi - deck.lo) / 2 + (extra * 150) / R : gapNear(deck, a) > GAP - extra);
// All the chests on a platform, a ledge or something that juts out: "more" are the ones that Jay's ship made, see remote.js
const chestsOn = (deck) => (deck.more ? (deck.chest ? [deck.chest, ...deck.more] : deck.more) : deck.chest ? [deck.chest] : []);
const chestNear = (deck, a) => chestsOn(deck).reduce((least, c) => (c.trampoline ? least : Math.min(least, (Math.abs(turnBetween(c.a, a)) * R) / 150)), 9);
// How far out you walk: near the trunk, but around the outside of the gaps, of a chest and of an igloo (campfire.js). You walk over a trampoline.
const walkRad = (deck, a) => (deck.ground ? R + 70 : deck.fire ? mix(R + 46, R + IGLOO.walk, besideIgloo(deck, a)) :
  mix(R + (deck.ledge ? 46 : 42), R + 74, smooth((0.46 - Math.min(gapNear(deck, a), chestNear(deck, a))) / 0.27)));

// Some platforms and ledges have a chest at the back, in one of these spots. Chests have their own random
// numbers, so they do not change the rest of the tree.
const CHEST = { wide: 50, deep: 32, high: 21 };
// How far out a chest is: against the bark or the rock
const chestRad = (a, h) => CHEST.deep / 2 + 4 + Math.max(...[-24, 0, 24].flatMap((x) => [4, 20].map((y) => trunkRadius(a + x / R, h + y))));
function planChest(deck, spots) {
  if (race.on) { planRaceChests(deck, spots); return; }
  const luck = makeRandom(deck.seed + 7), last = tree.chests;
  let chest = luck() < SETTINGS.chestChance;
  if (last.length === 3 && last.every((c) => c === last[0])) chest = !last[0];   // at most three the same in a row
  // Not where the bark or the rock sticks out, because you walk past in front of it
  const places = spots.map((a) => ({ a, rad: chestRad(a, deck.h) }))
    .filter((p) => p.rad < R + 30);
  chest = chest && !deck.top && places.length > 0;
  tree.chests = [...last, chest].slice(-3);
  if (chest) deck.chest = places[Math.floor(luck() * places.length)];
}

// In a race every platform has a few, on different sides, and the thick branches have a small one. Everyone opens their own
// chests, so nobody can take a boost away from someone else
function planRaceChests(deck, spots) {
  const luck = makeRandom(deck.seed + 7), places = spots.map((a) => ({ a, rad: chestRad(a, deck.h), order: luck() })).filter((p) => p.rad < R + 30);
  const [first, ...more] = places.sort((p, q) => p.order - q.order).slice(0, SETTINGS.raceChests).map(({ a, rad }) => ({ a, rad }));
  if (first) Object.assign(deck, { chest: first, more });
}
function planBranchChest(jut) {
  const luck = makeRandom(jut.seed + 3);
  if (luck() < SETTINGS.raceBranchChests) jut.more = [chestOnJut(jut, luck() < 0.5 ? -1 : 1)];
}

// The two vines that wind around the whole trunk
const vineAngle = (h) => h * 0.0034 + Math.sin(h * 0.009) * 0.35 + 0.75;
const vinePlace = (h) => vineAngle(h) + Math.sin(h * 0.024) * 0.1;

// Plans one section of tree, from the last platform up to the next one.
// First comes a route that can always be climbed. Then holds, vines and ladders all around it.
function* planSection() {
  const { rnd } = tree;
  const between = (lo, hi) => lo + rnd() * (hi - lo);
  const side = () => (rnd() < 0.5 ? -1 : 1);
  const points = [], branches = [], coins = [], vines = [], ladders = [], platforms = [], juts = [];
  const finish = race.on ? SETTINGS.raceMetres * PX : SETTINGS.finishMetres ? SETTINGS.finishMetres * PX : Infinity;
  const from = tree.last;

  function addHold(kind, a, h) {
    const p = { kind, a, h, rad: R, camA: a, r: kind === "big" ? 20 : 15, look: Math.floor(rnd() * 4), turn: between(-0.4, 0.4) };
    points.push(p);
    return p;
  }

  function addBranch(a, h, grab) {
    branches.push({ a, h, length: grab ? between(190, 240) : between(230, 420), rise: between(30, 110), seed: rnd() * 9, thick: grab ? 20 : between(24, 38), grab });
  }

  // The trunk leans, which can push the next place out of reach. If so, bring it lower.
  function bringCloser(p, before, most) {
    while (moveDistance(before, p) > most - 4 && p.h > before.h + 20) p.h -= 4;
  }

  // Where you stand after climbing up through a gap
  function addGap(deck, gap, s) {
    const p = { kind: "platform", a: gap + s * 0.36, h: deck.h, rad: R + 42, r: 24, side: s, top: deck.top, hole: gap, deck };
    p.camA = p.a;
    deck.gaps.push(gap);
    points.push(p);
    return p;
  }

  const hard = clamp(from.h / PX / SETTINGS.hardMetres, 0, 1);
  const gap = mix(SETTINGS.platformGapStart, SETTINGS.platformGapEnd, hard) * PX;
  // In a race the last stretch goes to the finish line, and above that the tree just goes on
  const line = race.on && from.h < finish && from.h + gap > finish - 8 * PX;
  const next = line ? finish - 20 : race.on ? from.h + gap : Math.min(from.h + gap, finish);
  const bare = [];   // stretches of trunk with no holds, that need a dyno

  // cur is the last place on the route. From a platform you reach from above your head.
  let cur = { a: from.a, h: from.h + 150, camA: from.a, kind: "platform" };
  const jutFrom = jutHeight(rnd, from.h, next);
  while (cur.h < next - 55) {
    // Now and then a thick branch that she has to mantle over: see juts.js
    const jut = !juts.length && cur.h > jutFrom && jutAbove(cur, { rnd, room: next - 55 - cur.h, addHold, points, taken: (a, h) =>
      Math.abs(turnBetween(vinePlace(h), a)) * R < 34 || tree.platforms.some((d) => h > d.h - 24 && h < d.h + 135 && coveredBy(d, a, 0.3)) });
    if (jut) {
      juts.push(jut);
      coins.push({ a: jut.a, h: jut.h + 62, rad: R + 34 });
      cur = jut.lip.over;
      continue;
    }
    const m = cur.h / PX;
    const room = next - 55 - cur.h;
    const roll = rnd();
    const fromTrunk = cur.kind === "small" || cur.kind === "big";
    const dynoChance = m < 12 ? 0 : clamp(0.07 + m / 1800, 0, 0.22);
    const before = cur;

    if (cur.kind === "branch") {
      cur = addHold("small", cur.camA + cur.side * 0.6, cur.h + between(42, 60));
    } else if (fromTrunk && room > 200 && roll < dynoChance) {
      // A side branch, off the trunk: always a dyno
      const s = side();
      const p = { kind: "branch", a: cur.a + s * 0.7, h: cur.h + between(80, 115), rad: R + 62, r: 20, side: s };
      p.camA = p.a - s * 0.7;
      addBranch(p.a, p.h, true);
      points.push(p);
      cur = p;
    } else if (fromTrunk && room > 200 && roll < dynoChance * 2) {
      // A gap with one big hold after it: also a dyno
      cur = addHold("big", cur.a + Math.asin(between(-55, 55) / R), cur.h + between(130, 170));
    } else {
      cur = addHold(rnd() < 0.26 ? "big" : "small", before.a + Math.asin(between(-50, 50) / R), before.h + between(48, 76));
    }
    const start = before.kind === "platform" ? from : before;
    const jump = cur.kind === "branch" || cur.h - before.h > 125;
    bringCloser(cur, start, jump ? SETTINGS.dynoDistance : SETTINGS.reachDistance);
    if (cur.kind === "branch") branches[branches.length - 1].h = cur.h;

    // Coins: one on some holds, a curve of three for a dyno
    if (jump) {
      bare.push({ a: mix(before.a, cur.a, 0.5), h: (before.h + cur.h) / 2 });
      for (const t of [0.35, 0.6, 0.85]) {
        coins.push({ a: mix(before.a, cur.a, t), h: mix(before.h, cur.h, t) - 20 + 90 * t * (1 - t), rad: mix(before.rad || R, cur.rad, t) + 48 });
      }
    } else if (rnd() < 0.34) coins.push({ a: cur.a, h: cur.h + 26, rad: R + 34 });
  }

  // The next platform. You climb up through a gap in the planks, then stand to one side of it.
  const top = !race.on && cur.h + 55 >= finish;
  let platform, roof;   // roof: holds go up to here
  if (line) {
    // The finish line. There is nothing to hold on to just below it, so the only way through is a dyno, to one of the
    // big holds that go all the way around above it.
    const h = cur.h + 75, HOLDS = 15;
    for (let i = 0; i < HOLDS; i++) {
      const p = addHold("big", cur.camA + (i / HOLDS) * Math.PI * 2, h + 50 + (i ? between(-4, 4) : 0));
      p.finish = true;
      if (!i) bringCloser(p, cur, SETTINGS.dynoDistance);
    }
    tree.finish = { h, a: cur.camA };
    roof = h - 58;
    platform = { kind: "platform", a: cur.camA, camA: cur.camA, h: h + 170, rad: R + 42, deck: null };   // only where the next stretch starts
  } else {
  const deck = { h: cur.h + 55, gaps: [], time: 0, top, seed: Math.floor(rnd() * 1e6) };
  platform = addGap(deck, cur.camA, side());
  bringCloser(platform, cur, SETTINGS.reachDistance);
  deck.h = platform.h;
  platforms.push(deck);
  // More gaps around the tree, each with a hold under it, so every side leads up. Coins lie between them.
  const GAPS = 5, apart = (Math.PI * 2) / GAPS;
  for (let i = 1; i < GAPS; i++) {
    const gap = cur.camA + i * apart + between(-0.12, 0.12), way = addGap(deck, gap, side());
    const hold = addHold("small", gap, deck.h - 55);
    hold.extra = true;
    while (moveDistance(hold, way) > SETTINGS.reachDistance - 4 && hold.h < deck.h - 32) hold.h += 4;
  }
  for (let i = 0; i < GAPS; i++) coins.push({ a: cur.camA + (i + 0.5) * apart, h: deck.h + 112, rad: R + 50, near: true });
  // Halfway between two gaps, and away from the vines
  planChest(deck, deck.gaps.map((_, i) => cur.camA + (i + 0.5) * apart)
    .filter((a) => [0, 15, 30].every((up) => Math.abs(turnBetween(vinePlace(deck.h + up) + 0.06, a)) > 0.44)));
  roof = platform.h;
  }

  // Branches just for looks, to the sides and behind
  for (let h = from.h + (from.ground ? 420 : 190); h < platform.h - 110; h += between(170, 320)) {
    const near = points.reduce((best, p) => (Math.abs(p.h - h) < Math.abs(best.h - h) ? p : best));
    const a = near.camA + side() * between(1.45, 2.7);
    const blocked = (line && Math.abs(h - tree.finish.h) < 260) || (!from.ground && h < from.h + 240) ||   // not in the way of someone walking below
      points.some((p) => (p.kind === "branch" && Math.abs(p.h - h) < 130) || barkDistance(p, a, h) < 110) ||
      platforms.some((p) => Math.abs(p.h - h) < 150 && coveredBy(p, a, 0.4));
    if (!blocked) addBranch(a, h, false);
    yield;
  }

  // Is there room on the bark for a hold here?
  const allPlatforms = [...tree.platforms, ...platforms];
  const below = tree.points.filter((p) => p.h > from.h - 260);
  const free = (a, h, space) =>
    !points.some((p) => p.kind !== "platform" && barkDistance(p, a, h) < space) &&
    !below.some((p) => p.kind !== "platform" && barkDistance(p, a, h) < space) &&
    !nearJut(juts, a, h, space) && !nearJut(tree.juts, a, h, space) &&
    !allPlatforms.some((p) => h > p.h - 24 && h < p.h + 135 && coveredBy(p, a, 0.3)) &&
    !branches.some((b) => !b.grab && Math.abs(turnBetween(b.a, a)) * R < 72 && h > b.h - 60 && h < b.h + 125);

  jutsAround({ rnd, from: from.h, to: roof, addHold, points, juts, free: (a, h, space) => free(a, h, space) && Math.abs(turnBetween(vinePlace(h), a)) * R > 34 });

  // Ladders. The lowest rung is the only way on, and only a dyno gets there.
  if (from.h + 300 > 12 * PX && rnd() < SETTINGS.ladderChance) {
    for (let tries = 0; tries < 30 && !ladders.length; tries++) {
      const count = Math.floor(between(7, 12)), a = rnd() * Math.PI * 2, h = from.h + between(220, Math.max(230, roof - from.h - count * 40 - 130));
      let clear = h + count * 40 < roof - 60;
      for (let i = -1; i <= count && clear; i++) clear = free(a, h + i * 40, 62);
      if (!clear) continue;
      const rungs = [];
      for (let i = 0; i < count; i++) {
        const turn = a + (i % 2 ? 1 : -1) * 0.055;
        rungs.push({ kind: "rung", a: turn, h: h + i * 40, rad: R, camA: a, r: 24, extra: true, first: i === 0, hand: i % 2 });
        if (i) { rungs[i - 1].up = rungs[i]; rungs[i].down = rungs[i - 1]; }
      }
      const ladder = { a, from: h, to: h + (count - 1) * 40, rungs };
      rungs.forEach((r) => { r.ladder = ladder; });
      points.push(...rungs);
      ladders.push(ladder);
      for (const s of [-1, 1]) addHold("small", a + s * 0.24, ladder.to + between(38, 58)).extra = true;
      for (let i = 1; i < count; i += 2) coins.push({ a, h: h + i * 40 + 14, rad: R + 40, ladder });
    }
  }
  // Nothing close to a ladder's lowest rung, or it would be too easy to get on
  const nearLadder = (a, h) => ladders.some((l) => Math.hypot(turnBetween(l.a, a) * R, Math.max(l.from - h, 0, h - l.to)) < (h < l.from + 60 ? 112 : 66));

  // Places to grab on the vines: one winds around the trunk, others hang down
  const addVine = (a, h) => points.push({ kind: "vine", a, h, rad: R, camA: a, r: 15, extra: true, turn: rnd() * 6 });
  for (let h = from.h + (from.ground ? 150 : 30); h < roof; h += 52) {
    const a = vinePlace(h);
    if (free(a, h, 40) && !nearLadder(a, h)) addVine(a, h);
    yield;
  }
  for (let tries = 0; tries < 24 && vines.length < 2; tries++) {
    const count = Math.floor(between(4, 8)), a = rnd() * Math.PI * 2, h = from.h + between(170, 700), seed = rnd() * 9;
    const swing = (y) => a + Math.sin(y * 0.021 + seed) * 0.05;
    let clear = h + count * 54 < roof - 40;
    for (let i = -1; i <= count && clear; i++) clear = free(a, h + i * 54, 52) && !nearLadder(a, h + i * 54);
    if (!clear) continue;
    for (let i = 0; i < count; i++) addVine(swing(h + i * 54), h + i * 54);
    vines.push({ swing, from: h - 46, to: h + count * 54 });
  }

  // Holds all the way around the tree
  const seedA = rnd() * 6, seedB = rnd() * 6;
  for (let i = 0; i < 900; i++) {
    if (i % 20 === 0) yield;
    const a = rnd() * Math.PI * 2, h = between(from.h + (from.ground ? 165 : 20), roof + 10);
    const thick = Math.sin(a * 2 + h * 0.004 + seedA) + Math.sin(a * 3 - h * 0.009 + seedB);   // some sides have fewer holds
    if (bare.some((b) => barkDistance(b, a, h) < 62) || nearLadder(a, h) || !free(a, h, thick > 0.9 ? 86 : 62)) continue;
    addHold(rnd() < 0.2 ? "big" : "small", a, h).extra = true;
    if (rnd() < 0.09) coins.push({ a, h: h + 26, rad: R + 34 });
  }

  points.sort((p, q) => p.h - q.h);
  tree.last = platform;
  return { from: from.h, to: platform.h, points, branches, coins, vines, ladders, platforms, juts, finish: line ? tree.finish : null };
}

// Is this hold one of the first above a platform, or one of the last below it?
const nearRest = (p) => p.h < SETTINGS.snackAbovePlatform * PX || tree.platforms.some((d) => !d.small &&
  p.h > d.h - SETTINGS.snackBelowPlatform * PX && p.h < d.h + SETTINGS.snackAbovePlatform * PX && coveredBy(d, p.a, 1));

// Energy bars lie on some of the holds, but not close to a platform. Like chests, they have their own random numbers.
function planSnacks(section) {
  if (onCap()) return cap.snacks(section);
  const luck = makeRandom(Math.floor(section.from * 7) + tree.seed), snacks = [], every = SETTINGS.snackEvery * PX;
  const holds = section.points.filter((p) => (p.kind === "small" || p.kind === "big") && !p.goat && !p.finish && !nearRest(p));
  // On the cliff they go all the way around, so there are more of them
  const rows = Math.round((section.to - section.from) / every), sides = Math.max(1, Math.round(R / 190));
  // As many as fit in the whole section, but all of them in the part between the platforms
  const low = section.from + SETTINGS.snackAbovePlatform * PX, high = section.to - SETTINGS.snackBelowPlatform * PX;
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < sides; k++) {
      const h = mix(low, high, (i + luck()) / rows), a = ((k + luck()) / sides) * Math.PI * 2;
      const at = holds.filter((p) => Math.abs(p.h - h) < 90 && !snacks.some((s) => barkDistance(s.at, p.a, p.h) < 220))
        .sort((p, q) => barkDistance(p, a, h) - barkDistance(q, a, h))[0];
      if (at) snacks.push({ at, eaten: false });
    }
  }
  return snacks;
}

// Finishes the planned section and makes its 3D model.
// The one above it is planned first, to know which holds lead on.
function* addSection() {
  const section = tree.next;
  const last = tree.last;
  tree.platforms.push(...section.platforms);
  tree.branches.push(...section.branches.filter((b) => !b.grab));   // those are only in the way
  tree.juts.push(...section.juts);
  tree.next = last.top ? null : yield* planNext();

  // Take out extra places that lead nowhere, working down from the top
  if (tree.next) { tree.platforms.push(...tree.next.platforms); tree.juts.push(...tree.next.juts); }
  const goesUp = (p, points) => points.some((q) => q.h > p.h + 12 && !q.goat && canReach(p, q, SETTINGS.dynoDistance, 0));   // 0: the way up never needs a dyno to a small hold
  const goesOn = (p, points) => p.over ? points.includes(p.over) : p.up ? points.includes(p.up) :
    p.crack ? points.some((q) => q.h > p.h + 12 && !q.goat && canReach(p, q, SETTINGS.reachDistance, 0)) : goesUp(p, points);   // out of a crack without a dyno
  // The extra places at the top of the next section may still be taken out later, so nothing here can count on them
  let above = tree.next ? tree.next.points.filter((p) => !p.extra || p.h < tree.next.to - 200) : [];
  for (const p of [...above].reverse()) {
    if (p.extra && !goesOn(p, above)) above = above.filter((q) => q !== p);
    yield;
  }
  let all = [...section.points, ...above.filter((p) => p.h < section.to + 420)];
  const canGetOn = (rung) => [...section.points, ...tree.points].some((q) => q.ladder !== rung.ladder && canReach(q, rung, SETTINGS.dynoDistance + SETTINGS.dynoNotFat));
  const leadsOn = (p) => (!p.first || canGetOn(p)) && goesOn(p, all);
  const remove = (gone) => {
    section.points = section.points.filter((p) => !gone(p));
    all = all.filter((p) => !gone(p));
  };
  for (const p of [...section.points].reverse()) {
    yield;
    if (!p.extra || leadsOn(p) || !all.includes(p)) continue;
    if (p.kind === "rung") {
      remove((q) => q.ladder === p.ladder);
      section.ladders = section.ladders.filter((l) => l !== p.ladder);
      section.coins = section.coins.filter((c) => c.ladder !== p.ladder);
    } else if (p.crack) {
      remove((q) => q.crack === p.crack);
      section.cracks = section.cracks.filter((c) => c !== p.crack);
    } else {
      remove((q) => q === p);
      if (p.jut) for (const o of [section, tree]) o.juts = o.juts.filter((j) => j !== p.jut);
    }
    section.coins = section.coins.filter((c) => c.a !== p.a || c.near);
  }

  if (tree.next) {
    tree.platforms = tree.platforms.filter((p) => !tree.next.platforms.includes(p));
    tree.juts = tree.juts.filter((j) => !tree.next.juts.includes(j));
  }
  section.snacks = planSnacks(section);
  yield;
  section.coins = section.coins.filter((c) => c.ladder || !section.snacks.some((s) => barkDistance(s.at, c.a, c.h) < 48));   // not in the same spot

  if (race.on) section.coins = [];   // races are about the boosts, see planRaceChests

  for (const c of section.coins) c.worth = coinWorth(tree.coinsMade++);
  if (!race.on) {
    const gems = planDiamond(section);   // see diamonds.js
    section.coins = [...section.coins.filter((c) => !gems.some((g) => barkDistance(g, c.a, c.h) < 48)), ...gems];
  }
  section.goats = (section.goats || []).filter((g) => section.points.includes(g.rock));
  if (race.on) section.juts.forEach(planBranchChest);
  section.model = yield* (onGym() ? gym.makeModel(section) : onRock() ? makeCliffModel(section) : makeSectionModel(section));
  // Now everything has its model, and from here on it is part of the game
  tree.points.push(...section.points);
  tree.snacks.push(...section.snacks);
  tree.coins.push(...section.coins);
  tree.goats.push(...section.goats);
  tree.top = section.to;
  if (section.finish) addTape(section);   // see race.js
  tree.sections.push(section);
}

// Where a move from this place starts: the hands
function moveOrigin(p) {
  return p.kind === "platform" ? { a: p.a, rad: R, h: p.h + 150 } : p;
}

function moveDistance(from, to) {
  const s = flat(moveOrigin(from), from.camA, from.h);
  const e = flat(to, from.camA, from.h);
  return Math.hypot(e.x - s.x, e.h - s.h);
}

const isSmall = (p) => p.kind === "small" || p.kind === "vine";
const isDyno = (from, to) => moveDistance(from, to) > SETTINGS.reachDistance || (pastFinish(to) && !pastFinish(from));   // through the finish line of a race is always a dyno

// How long a dyno takes, and the curve of it
const DYNO_GRAVITY = 950, dynoSeconds = (distance) => 0.44 + distance * 0.0011;
const dynoRise = (distance) => 0.5 * DYNO_GRAVITY * dynoSeconds(distance) ** 2;

// Would she hit a platform or a thick branch on this dyno? This follows her body the way it flies (see "dyno" in
// updateClimber() in climber.js), because she hangs well below her hands and jumps in a curve.
const BODY = { wide: 18, up: 45, down: 45 };   // from her chest to her sides, the top of her head and her hips
const DECK_THICK = 38;
function hitsOnTheWay(from, to) {
  const s = flat(moveOrigin(from), from.camA, from.h), e = flat(to, from.camA, from.h);
  const startY = from.kind === "platform" ? from.h + STAND : s.h - pickLow(from) - clamp(s.h - pickLow(from) - floorUnder(from) - 112, 38, HANG);
  const endY = e.h - pickLow(to) - 74, rise = dynoRise(moveDistance(from, to));
  const low = Math.min(startY, endY) - BODY.down, high = Math.max(startY, endY) + rise / 4 + BODY.up;
  const inTheWay = (d) => d.h > low && d.h - DECK_THICK < high && d !== to.jut && d !== from.jut;
  const decks = [...tree.platforms.filter(inTheWay), ...tree.juts.filter(inTheWay)];
  const branches = tree.branches.filter((b) => b.h + b.thick > low && b.h - b.thick < high);
  if (!decks.length && !branches.length) return false;
  const STEPS = 16;
  for (let i = 0; i <= STEPS; i++) {
    const go = i / STEPS, x = mix(s.x, e.x, go), y = mix(startY, endY, go) + rise * go * (1 - go);
    const middle = flat({ a: 0, rad: 0, h: y }, from.camA, from.h), across = clamp(x - middle.x, -R, R), out = Math.sqrt(R * R - across * across) + 40;
    const a = from.camA + Math.atan2(across, out), side = BODY.wide / Math.hypot(across, out);
    for (const d of decks) {
      if (y - BODY.down < d.h && y + BODY.up > d.h - DECK_THICK &&
        (d.ledge ? Math.abs(turnBetween((d.lo + d.hi) / 2, a)) < (d.hi - d.lo) / 2 + side : gapNear(d, a) > GAP - side)) return true;
    }
    if (branches.some((b) => y - BODY.down < b.h + b.thick && y + BODY.up > b.h - b.thick / 2 && Math.abs(turnBetween(b.a, a)) < side + b.thick / 2 / (R + 40))) return true;
  }
  return false;
}

// Can p be reached from here? "far" is the longest dyno: strength upgrades make it longer, but the tree is planned
// so that you never need them. "farSmall" is the longest dyno to a small hold or a vine.
function canReach(from, p, far = dynoReach(), farSmall = SETTINGS.smallDynoDistance) {
  if (p.crack && p.crack === from.crack) return false;   // in a crack she climbs with W and S: see cracks.js
  const highest = from.kind === "platform" ? far + 165 : far + 5;
  if (p === from || (p.deck && p.deck === from.deck) || p.h - from.h > highest || from.h - p.h > far + 5) return false;
  if (Math.cos(p.a - from.camA) < 0.25 || Math.abs(Math.sin(p.a - from.camA)) * R > far + 100) return false;
  if (p.kind === "platform" && p.h < from.h) return false;
  if (p.kind === "rung" && (!p.first || p.ladder === from.ladder)) return false;
  const d = moveDistance(from, p);
  const farthest = p.kind === "platform" ? 0 : isSmall(p) || p.crack ? Math.min(far, farSmall) : far;
  if (d > SETTINGS.reachDistance && (d > farthest || hitsOnTheWay(from, p))) return false;
  // No going through the planks of a platform, or through something that juts out
  const through = (b) => b !== from.deck && b !== p.deck && (b.h - from.h) * (b.h - p.h) < 0 &&
    coveredBy(b, from.camA + turnBetween(from.camA, p.camA) * ((b.h - from.h) / (p.h - from.h)));
  return !tree.platforms.some(through) && !tree.juts.some(through);
}

// Every place that can be reached from here
const reachable = (from, points = tree.points) => (behindIgloo(from) ? [] : points.filter((p) => canReach(from, p)));   // see campfire.js
