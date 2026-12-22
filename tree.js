// The tree: where the holds, branches and platforms are. Nothing is drawn here.
// The 3D shapes are made in models.js.
//
// Places on the tree use three numbers:
//   a   = angle around the trunk
//   h   = height (40 = 1 metre)
//   rad = distance from the middle of the trunk

const PX = 40;       // units in a metre
const R = 105;       // trunk radius
const PLATFORM_RAD = R + 76;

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

// Where a place on the tree is, as seen from the camera's side:
//   x = left or right, h = height, z = towards the camera
function flat(p, cam = view.cam) {
  return { x: p.rad * Math.sin(p.a - cam), h: p.h, z: p.rad * Math.cos(p.a - cam) };
}

// ---------- Building the tree ----------

let tree = null;

function buildTree(seed) {
  if (tree) tree.sections.forEach(removeSectionModel);
  view.h = 0;
  tree = { points: [], sections: [], rnd: makeRandom(seed), last: null };
  const ground = { kind: "platform", ground: true, a: 0, h: 0, rad: R + 42, camA: 0, r: 25, half: Math.PI, time: 0, seed: 0 };
  tree.points.push(ground);
  tree.last = ground;
  growTree(2000);
}

// Adds more tree until it is at least this high, and takes away what is far below.
// The game calls this all the time, so the tree never runs out.
function growTree(h) {
  while (tree.last.h < h && !tree.last.top) addSection();
  while (tree.sections[0].to < view.h - 1800) {
    removeSectionModel(tree.sections.shift());
    tree.points = tree.points.filter((p) => p.h > view.h - 1800);
  }
}

// One section: holds and branches from the last platform up to the next one
function addSection() {
  const { rnd } = tree;
  const branches = [];
  const between = (lo, hi) => lo + rnd() * (hi - lo);
  const points = [];
  const finish = SETTINGS.finishMetres ? SETTINGS.finishMetres * PX : Infinity;
  const from = tree.last;

  function addPlatform(a, h, half) {
    const p = {
      kind: "platform", a, h, rad: R + 42, camA: a, r: 25,
      half, time: 0, seed: Math.floor(rnd() * 1e6),
    };
    points.push(p);
    return p;
  }

  function addHold(kind, a, h) {
    const p = { kind, a, h, rad: R, camA: a, r: kind === "big" ? 21 : 16, turn: between(-0.5, 0.5) };
    points.push(p);
    return p;
  }

  function addBranch(a, h, isHold, side) {
    const b = { a, h, length: between(170, 230), rise: between(35, 90), bend: between(-14, 14), seed: rnd() * 9 };
    branches.push(b);
    if (!isHold) return null;
    const p = { kind: "branch", a, h, rad: 160, camA: a - side * 0.95, r: 21, side };
    points.push(p);
    return p;
  }

  const hard = clamp(from.h / PX / SETTINGS.hardMetres, 0, 1);
  const gap = mix(SETTINGS.platformGapStart, SETTINGS.platformGapEnd, hard) * PX;
  const next = Math.min(from.h + gap, finish);

  // cur is the last place on the route. From a platform you reach from chest height.
  let cur = { a: from.a, h: from.h + 75, camA: from.a, kind: "platform" };
  while (cur.h < next - 85) {
    const m = cur.h / PX;
    const room = next - 85 - cur.h;
    const roll = rnd();
    const fromTrunk = cur.kind === "small" || cur.kind === "big";
    const dynoChance = m < 14 ? 0 : clamp(0.06 + m / 1800, 0, 0.24);

    if (cur.kind === "branch") {
      cur = addHold("small", cur.camA + cur.side * 0.75, cur.h + between(65, 85));
    } else if (fromTrunk && room > 200 && roll < dynoChance) {
      // A side branch, off the trunk: always a dyno
      const side = rnd() < 0.5 ? -1 : 1;
      cur = addBranch(cur.a + side * 0.95, cur.h + between(85, 125), true, side);
    } else if (fromTrunk && room > 200 && roll < dynoChance * 2) {
      // A gap with one big hold after it: also a dyno
      cur = addHold("big", cur.a + Math.asin(between(-50, 50) / R), cur.h + between(140, 175));
    } else {
      const dx = between(-62, 62);
      const last = cur;
      cur = addHold(rnd() < 0.28 ? "big" : "small", last.a + Math.asin(dx / R), last.h + between(52, 88));
      if (rnd() < 0.4) {
        // An extra hold on the other side, for choice
        const other = -Math.sign(dx) * between(35, 70);
        addHold("small", last.a + Math.asin(other / R), last.h + between(20, 70)).extra = true;
      }
    }
  }
  const top = cur.h + 85 >= finish;
  const half = top || rnd() < 0.35 ? Math.PI : between(0.8, 1.5);
  const platform = addPlatform(cur.camA, cur.h + 85, half);
  platform.top = top;

  // Branches just for looks, to the sides and behind
  for (let h = from.h + 200; h < platform.h - 90; h += between(130, 300)) {
    const near = points.reduce((best, p) => (Math.abs(p.h - h) < Math.abs(best.h - h) ? p : best));
    const blocked = points.some((p) => p.kind === "branch" && Math.abs(p.h - h) < 120);
    if (!blocked) addBranch(near.camA + (rnd() < 0.5 ? -1 : 1) * between(1.5, 2.6), h, false);
  }

  // Take out extra holds that lead nowhere, working down from the top
  points.sort((p, q) => p.h - q.h);
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    if (p.extra && !reachable(p, points).some((q) => q.h > p.h + 15)) points.splice(i, 1);
  }
  tree.points.push(...points);
  tree.last = platform;

  const section = { from: from.h, to: platform.h, points, branches };
  section.model = makeSectionModel(section);
  tree.sections.push(section);
}

// Where a move from this place starts: the hands
function moveOrigin(p) {
  return p.kind === "platform" ? { a: p.a, rad: R, h: p.h + 75 } : p;
}

function moveDistance(from, to) {
  const s = flat(moveOrigin(from), from.camA);
  const e = flat(to, from.camA);
  return Math.hypot(e.x - s.x, e.h - s.h);
}

const isDyno = (from, to) => moveDistance(from, to) > SETTINGS.reachDistance;

// Every place that can be reached from here. Dynos only go to big things.
function reachable(from, points = tree.points) {
  return points.filter((p) => {
    if (p === from || Math.abs(p.h - from.h) > 400) return false;
    if (Math.cos(p.a - from.camA) < 0.25) return false;
    const d = moveDistance(from, p);
    if (d <= SETTINGS.reachDistance) return true;
    return p.kind !== "small" && d <= SETTINGS.dynoDistance;
  });
}
