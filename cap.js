// El Capitan: one big wall of granite with a top, climbed on the front only. The way up follows Freerider, the route that
// Alex Honnold climbed without a rope in 2017. Its parts come in the same order as on the real wall, and each of them is
// climbed in the way of the real one: slabs, finger cracks, the Monster Offwidth, chimneys, the Boulder Problem and the
// Enduro Corner. This file has the route, the shape and the colours of the wall, and Yosemite Valley around it.
//
// Places on this wall are the same as on the other cliffs (see tree.js). Only here R is so big that the wall looks flat.
// In this file "x" is how far to the side something is: x = 0 is where she starts, and to the right is more.

const CAP = {
  tall: 900 * PX,
  fine: [-1750, 1500],   // the part of the wall around the route, which is made with small triangles
  end: 1.02,             // the angle where the wall ends on both sides: it bends back there
  drop: 7000,            // from high up the valley looks at most this deep
};

// How hard each grade is, from 0 to 1: harder means less time on a hold, and more strength for every move
const GRADES = { "5.6": 0, "5.8": 0.12, "5.9": 0.24, "5.10a": 0.34, "5.10b": 0.38, "5.10c": 0.42, "5.10d": 0.48, "5.11a": 0.55, "5.11b": 0.6, "5.11c": 0.65, "5.11d": 0.7, "5.12b": 0.8, "5.12d": 0.88, "5.13a": 1 };

// ---------- The route ----------

// Every pitch goes up to a height in metres, "to", and ends on a ledge. Its parts, from the bottom to the top:
//   face(metres)     holds one above the other. "lean" is how far they go to the side for each metre up, "kind" is what they are like
//   crack(metres)    a crack, climbed with W. "wide" is 0.7 for fingers, 1 for hands and 2.6 for an offwidth. "corner" puts it in a
//                    corner: with 1 the rock on the right of it stands out, with -1 the rock on the left. "down" is climbed down
//   side(metres)     a traverse. Below 0 is to the left
//   chimney(metres)  a wide gap in the rock, with holds on both of its sides
//   moves([...])     holds with their exact places: [to the side, up, what it is, its name]
//   roof(out)        the rock above here stands out
//   mantle()         a block that juts out, and she mantles over it
//   bigRoof()        the same with a huge roof, and a jump to its edge
//   rest()           holds up to the ledge
const CAP_ROUTE = [
  { name: "Freeblast", grade: "5.10c", to: 42, make(r) { r.face(4); r.crack(8, { wide: 0.8, lean: 0.06 }); r.face(3, { lean: 6 }); r.crack(9, { corner: 1 }); r.face(3); r.crack(5, { wide: 0.75, lean: -0.08 }); r.rest(); } },
  // A bulge about 62 metres up: she goes right on small edges to get around it
  { name: "Freeblast roof", grade: "5.11a", to: 75, ledge: { wide: 170 }, make(r) { r.face(3); r.crack(8, { wide: 0.75, corner: -1 }); r.face(3, { kind: "edge" }); r.roof(26); r.side(4.5, { kind: "edge" }); r.face(5, { kind: "edge" }); r.crack(5, { wide: 0.7 }); r.rest(); } },
  // The crack gets thinner and ends, and then there is only friction
  { name: "First slab", grade: "5.11b", to: 105, ledge: { wide: 130 }, make(r) { r.crack(7, { wide: 0.6 }); r.face(8, { kind: "smear", lean: -5 }); r.side(-2.5, { kind: "smear" }); r.rest({ kind: "smear" }); } },
  // Honnold went to a blocky buttress on the right, and back to the left above it
  { name: "Second slab", grade: "5.11a", to: 140, ledge: { name: "Triangle Ledge", wide: 260, side: -1 }, make(r) { r.face(6, { kind: "smear" }); r.side(5, { kind: "smear" }); r.face(10, { kind: "block" }); r.side(-5, { kind: "smear" }); r.rest({ kind: "smear" }); } },
  { name: "Half Dollar", grade: "5.10b", to: 192, ledge: { wide: 170, side: -1 }, make(r) { r.face(3); r.crack(10, { corner: 1 }); r.face(3); r.crack(6, { corner: 1 }); r.roof(24); r.face(3, { kind: "edge" }); r.chimney(9); r.face(3); r.crack(5); r.rest(); } },
  { name: "Mammoth Terraces", grade: "5.8", to: 240, ledge: { name: "Mammoth Terraces", wide: 560, side: -1, leave: 0.65 }, make(r) { r.face(12, { kind: "jug", lean: 3 }); r.crack(6); r.face(12, { kind: "jug", lean: -4 }); r.crack(6, { wide: 1.3 }); r.rest({ kind: "jug" }); } },
  // His own way around the slab above Heart Ledges: about twenty moves on knobs
  { name: "Heart Ledges", grade: "5.10c", to: 270, ledge: { name: "Heart Ledges", wide: 260, side: 1, leave: 0.4 }, make(r) { r.face(8, { kind: "knob", lean: -8 }); r.side(-3, { kind: "knob" }); r.face(10, { kind: "knob", lean: 7 }); r.rest({ kind: "knob" }); } },
  { name: "Lung Ledge", grade: "5.6", to: 290, ledge: { name: "Lung Ledge", wide: 280, side: -1, leave: 0.6 }, make(r) { r.face(6, { kind: "jug", lean: -10 }); r.crack(5); r.rest({ kind: "jug" }); } },
  // Down a thin crack, across, and up behind the big flake
  { name: "Hollow Flake", grade: "5.11a", to: 335, ledge: { name: "Hollow Flake Ledge", wide: 260 }, make(r) { r.face(9, { lean: -6 }); r.side(-1.4, { kind: "edge" }); r.crack(6, { wide: 0.65, down: true }); r.side(-5, { kind: "edge" }); r.crack(9, { wide: 2.2, corner: -1 }); r.face(1.6, { kind: "jug" }); r.crack(9, { wide: 2.2, corner: -1 }); r.face(3); r.chimney(8); r.rest(); } },
  { name: "The chimney", grade: "5.10a", to: 370, ledge: { wide: 170 }, make(r) { r.chimney(15); r.face(4, { kind: "edge", lean: -9 }); r.crack(6, { wide: 0.8 }); r.rest(); } },
  { name: "Smooth cracks", grade: "5.10a", to: 400, ledge: { wide: 150 }, make(r) { r.face(4, { kind: "jug", lean: 9 }); r.crack(8, { wide: 0.75, corner: 1 }); r.face(2); r.crack(8, { corner: 1 }); r.rest(); } },
  // To the left into a thin crack, that gets wider and wider until it is the Monster: 60 metres without a ledge
  { name: "Monster Offwidth", grade: "5.11a", to: 467, ledge: { name: "The Alcove", wide: 240 }, make(r) { r.side(-4, { kind: "edge" }); r.crack(6, { wide: 0.7 }); r.face(1.6, { kind: "edge" }); for (const wide of [1.6, 2.6, 2.6, 2.6]) { r.crack(9.8, { wide, corner: 1 }); r.face(1.6, { kind: "stone" }); } r.rest(); } },
  { name: "El Cap Spire", grade: "5.9", to: 487, ledge: { name: "El Cap Spire", wide: 280, tower: true }, make(r) { r.crack(4, { wide: 2 }); r.chimney(10); r.rest({ kind: "jug" }); } },
  { name: "The long crack", grade: "5.11a", to: 525, ledge: { name: "Boulder Problem ledge", wide: 260, leave: 0.5 }, make(r) { r.face(3); r.crack(9, { corner: -1 }); r.face(2, { kind: "edge" }); r.crack(9, { wide: 0.85, corner: -1 }); r.face(2, { kind: "edge" }); r.crack(4, { wide: 0.75 }); r.rest(); } },
  // The hardest moves of the whole climb: fingers in a thin crack, tiny edges, a hold for one thumb, a rounded nose for the left and
  // then the right hand, and a jump far to the left, where Honnold kicked his foot across to the other wall
  { name: "Boulder Problem", grade: "5.13a", to: 545, ledge: { wide: 170 }, make(r) {
    r.crack(2.2, { wide: 0.6 });
    r.moves([[-16, 52, "crimp"], [30, 44, "crimp"], [-26, 46, "thumb", "Thumb press"], [-34, 48, "nose", "The nose"], [27, 5, "nose"], [-20, 45, "crimp"], [-126, 44, "lip", "KARATE KICK"]]);
    r.crack(2.6, { wide: 0.7, corner: -1, turn: -1 });
    r.moves([[12, 56, "jug", "Finishing jug"]]);
    r.rest({ kind: "jug" });
  } },
  { name: "The Sewer", grade: "5.10d", to: 585, ledge: { name: "The Block", wide: 300, leave: 0.6 }, wet: true, make(r) { r.face(3); r.crack(9, { corner: 1 }); r.face(2); r.crack(8, { corner: 1, lean: -0.1 }); r.face(2, { kind: "edge" }); r.crack(7, { corner: 1, lean: -0.3 }); r.rest(); } },
  { name: "Sous le Toit", grade: "5.11c", to: 628, leaps: 1, ledge: { name: "Sous le Toit", wide: 210 }, make(r) { r.face(8, { kind: "flake", lean: 5 }); r.bigRoof(); r.face(8, { kind: "flake", lean: -5 }); r.crack(6, { wide: 0.7, corner: -1 }); r.face(4, { kind: "edge" }); r.roof(24); r.face(4, { kind: "crimp" }); r.rest({ kind: "edge" }); } },
  { name: "Enduro Corner", grade: "5.12b", to: 665, ledge: { wide: 116 }, make(r) { for (let i = 0; i < 4; i++) { r.crack(4.6, { wide: 0.65, corner: 1 }); r.face(2.4, { kind: "edge" }); } r.rest({ kind: "edge" }); } },
  // The upper corner, and straight on to the left under a roof. There is no rest before the Round Table
  { name: "Upper Enduro Corner", grade: "5.12d", to: 719, ledge: { name: "Round Table Ledge", wide: 300, side: -1, leave: 0.4 }, make(r) { for (let i = 0; i < 5; i++) { r.crack(4.6, { wide: 0.65, corner: 1 }); r.face(3, { kind: i % 2 ? "crimp" : "edge" }); } r.roof(28); r.side(-7, { kind: "pocket" }); r.rest({ kind: "pocket" }); } },
  { name: "Hand cracks", grade: "5.11d", to: 755, ledge: { wide: 170 }, make(r) { r.face(3); r.crack(9, { corner: -1 }); r.face(2, { kind: "edge" }); r.crack(5, { wide: 1.2, corner: -1 }); r.chimney(6); r.rest({ kind: "edge" }); } },
  { name: "Scott Burke", grade: "5.11b", to: 806, ledge: { name: "The last ledge", wide: 230 }, make(r) { r.face(2); r.crack(8, { wide: 0.65 }); r.face(2, { kind: "edge" }); r.crack(9, { wide: 1 }); r.face(2, { kind: "edge" }); r.crack(9, { wide: 2.4, corner: 1 }); r.face(1.6, { kind: "stone" }); r.crack(6, { wide: 2.6, corner: 1 }); r.rest(); } },
  { name: "Thin hands", grade: "5.10d", to: 833, ledge: { wide: 170 }, make(r) { r.face(2); r.crack(8, { wide: 0.85, corner: 1 }); r.face(2); r.crack(5, { wide: 0.85, corner: 1 }); r.rest(); } },
  { name: "Last hard moves", grade: "5.9", to: 862, ledge: { wide: 200 }, make(r) { r.face(3); r.mantle(); r.chimney(7); r.crack(6, { corner: -1 }); r.rest({ kind: "jug" }); } },
  { name: "To the summit", grade: "5.6", to: 900, ledge: { name: "The summit", wide: 640, top: true }, make(r) { r.face(10, { kind: "jug", lean: 5 }); r.face(10, { kind: "jug", lean: -5 }); r.rest({ kind: "jug" }); } },
];

// What each kind of hold is like. r: how big the target is, shape: see getCapParts(), up: how far apart they are
const CAP_HOLDS = {
  edge: { r: 12.5, shape: "edge", up: 60 }, smear: { r: 11.5, shape: "ripple", up: 54 }, crimp: { r: 9.5, shape: "crimp", up: 52 }, thumb: { r: 8.5, shape: "thumb", up: 50 },
  nose: { r: 11, shape: "nose", up: 50 }, lip: { r: 14, shape: "edge", big: true, up: 60 }, knob: { r: 13.5, shape: "knob", up: 58 }, flake: { r: 14, shape: "flake", up: 62 },
  pocket: { r: 12, shape: "pocket", up: 54 }, hold: { r: 15, shape: "edge", up: 62 }, block: { r: 18, shape: "jug", big: true, up: 62 }, stone: { r: 19, shape: "jug", big: true, up: 60 }, jug: { r: 20, shape: "jug", big: true, up: 64 },
};

const cap = (() => {
  let pitches = null, features = null, rows = null;   // rows: the features at every 10 metres, so that only those are looked at
  const ROW = 400;

  // Plans the whole route. It uses its own random numbers, so it is the same every time.
  function build() {
    pitches = [];
    features = [];
    let from = { x: 0, h: 0, deck: null };
    CAP_ROUTE.forEach((pitch, n) => {
      const p = planPitch(pitch, n, from);
      pitches.push(p);
      if (n) pitches[n - 1].platform.next = p.route[0];
      from = p.end;
    });
    for (const p of pitches) littleLedges(p);
    findWay();
    rows = [];
    for (const f of features) for (let k = Math.max(0, Math.floor(f.low / ROW)); k <= Math.floor(f.high / ROW); k++) (rows[k] ||= []).push(f);
    // The holds sit on the rock, wherever it stands out, and so do the blocks she mantles over
    for (const j of pitches.flatMap((p) => p.juts)) j.out = j.lip.rad = Math.max(...[-20, 0, 20].map((x) => radius(j.a + x / R, j.h - 6))) + (j.big ? 92 : 41);
    for (const p of pitches) for (const q of p.points) if (["small", "big"].includes(q.kind)) q.rad = Math.max(R - 80, radius(q.a, q.h) + 6);
  }

  function planPitch(pitch, n, from) {
    const rnd = makeRandom(n * 131 + 7), between = (lo, hi) => mix(lo, hi, rnd()), goal = pitch.to * PX;
    const points = [], cracks = [], juts = [];
    let cur = null, side = rnd() < 0.5 ? -1 : 1, leap = side, leaps = pitch.leaps || (goal - from.h > 45 * PX && GRADES[pitch.grade] < 0.8 ? 3 : 2), x = from.x, h = from.h + 118;

    const put = (kind, px, ph, more = {}) => {
      const like = CAP_HOLDS[kind], p = { kind: like.big ? "big" : "small", a: px / R, h: ph, rad: R, r: like.r, shape: like.shape, look: Math.floor(rnd() * 12), turn: between(-0.3, 0.3), ...more };
      p.camA = p.a;
      points.push(p);
      return p;
    };
    // The next step of the way up
    const step = (p) => {
      if (cur) cur.next = p;
      route.push(p);
      cur = p;
      x = p.a * R;
      h = p.h;
      return p;
    };
    const route = [];
    const r = {
      // On the way up a face there is often a stretch without holds, and only a dyno gets past it
      face(metres, like = {}) {
        const room = metres * PX, start = cur ? 0 : 110;   // not right from a ledge
        if (!n || !leaps || room < start + 78 || rnd() > SETTINGS.capDynos) { this.steps(metres, like); return; }
        const up = room - start < 135 ? room - start : between(104, 130);
        let below = start + (room - start - up) * rnd();
        if (below < 45) below = 0;
        if (room - up - below < 45) below = room - up;
        if (below) this.steps(below / PX, like);
        leap = -leap;
        leaps--;
        step(put(CAP_HOLDS[like.kind || "hold"].r < 12 ? "edge" : like.kind || "hold", x + leap * between(Math.max(50, Math.sqrt(Math.max(0, 132 * 132 - up * up))), Math.sqrt(156 * 156 - up * up)), h + up));
        if (room - up - below > 1) this.face((room - up - below) / PX, like);
      },
      steps(metres, { kind = "hold", lean = 0 } = {}) {
        const top = h + metres * PX, count = Math.max(1, Math.round((top - h) / CAP_HOLDS[kind].up)), up = (top - h) / count, middle = x, low = h;
        for (let i = 1; i <= count; i++) {
          side = -side;
          // Two moves to the same side now and then, so that it is not a ladder
          if (rnd() < 0.22) side = -side;
          const go = i / count, px = middle + ((top - low) / PX) * lean * go + side * between(9, 23);
          step(put(kind, clamp(px, x - 60, x + 60), low + up * i + (i < count ? between(-4, 4) : 0)));
        }
      },
      side(metres, { kind = "hold" } = {}) {
        const count = Math.max(1, Math.round(Math.abs(metres * PX) / 58)), way = (metres * PX) / count, low = h;
        for (let i = 1; i <= count; i++) step(put(kind, x + way, low + (i % 2 ? 9 : -5) + i * 3));
      },
      moves(list) { for (const [dx, dh, kind, says] of list) step(put(kind, x + dx, h + dh, says ? { name: says } : {})); },
      crack(metres, { wide = 1, lean = 0, corner = 0, down = false, turn = 0 } = {}) {
        const count = Math.max(2, Math.round((metres * PX) / CRACK.step)), beside = turn || (corner ? -corner : side), seed = rnd() * 99;
        const first = down ? h - 20 - (count - 1) * CRACK.step : h + 46, last = first + (count - 1) * CRACK.step, start = x - beside * 32 - (down ? (last - first) * lean : 0);
        const middle = (y) => start + (y - first) * lean + (Math.sin(y * 0.019 + seed) - Math.sin(first * 0.019 + seed)) * 5 + bumps(y / 26, seed) * 1.8, path = (y) => middle(y) / R;
        const crack = { path, seed, wide, down, from: first - 54, to: last + CRACK.above, jams: [] };
        for (let i = 0; i < count; i++) {
          const y = first + i * CRACK.step, p = { kind: "jam", a: path(y), camA: path(y), h: y, rad: R, r: 17, crack }, under = crack.jams[i - 1];
          if (under) { p.down = under; under.up = p; }
          crack.jams.push(p);
          points.push(p);
        }
        cracks.push(crack);
        if (corner) features.push({ kind: "corner", path: middle, side: corner, low: crack.from - 130, high: crack.to + 130, deep: 25 });
        const jams = crack.jams, into = down ? jams[count - 1] : jams[0], out = down ? jams[0] : jams[count - 1];
        step(into);
        cur = out;
        route.push(...(down ? [...jams].reverse() : jams).slice(1));
        x = out.a * R;
        h = out.h;
        // Out of the crack, to a hold beside it
        if (down) step(put("edge", x - 46, h - 6)); else step(put(pitch.grade > "5.11" ? "edge" : "hold", x + beside * 34, h + 55));
      },
      chimney(metres) {
        const top = h + metres * PX, count = Math.round((top - h) / 60), up = (top - h) / count, middle = x, low = h;
        features.push({ kind: "chimney", x: middle, low: low - 20, high: top + 50 });
        for (let i = 1; i <= count; i++) step(put("hold", middle + (i % 2 ? 1 : -1) * 21, low + up * i));   // one hand on each side
      },
      roof(out) { features.push({ kind: "roof", x, h: h + 34, out, low: h, high: h + 560 }); },
      // The big roof: a jump to its edge, where she hangs with nothing under her feet. Then a foot goes up, and she gets over it
      bigRoof() { this.mantle(true); },
      mantle(big = false) {
        const jut = planJut((x + (big ? 34 : 0)) / R, h + (big ? 124 : 60), (kind, a, y) => put("jug", a * R, y), points);
        if (big) Object.assign(jut, { big: true }), jut.lip.name = "THE ROOF";
        juts.push(jut);
        cur.next = jut.lip;
        cur = jut.lip.over;
        route.push(cur);
        x = cur.a * R;
        h = cur.h;
      },
      rest(more) { if (goal - 55 - h > 24) this.face((goal - 55 - h) / PX, more); },
    };
    pitch.make(r);

    // The ledge at the end. It starts beside the last hold
    const { wide = 170, side: s = 1, leave = 0.55, top = false, tower = false, name: called = null } = pitch.ledge || {};
    const near = x + s * 26, far = near + s * wide, y = h + 55;
    const deck = { ledge: true, h: y, lo: Math.min(near, far) / R, hi: Math.max(near, far) / R, gaps: [], time: 0, top, name: called, seed: n * 977 + 3 };
    const platform = { kind: "platform", a: (near + s * 30) / R, h: y, rad: R + 46, r: 24, side: s, top, hole: x / R, deck };
    platform.camA = platform.a;
    points.push(platform);
    cur.next = platform;
    if (tower) features.push({ kind: "tower", x: (near + far) / 2, half: wide / 2 + 12, low: y - 1500, high: y });

    return { pitch, n, route, points, cracks, juts, platform, deck, little: [], from: from.h, to: y, end: { x: near + s * wide * leave, h: y, deck } };
  }

  // Little ledges to rest on: blocks of granite right beside the route, about every capRest metres. She gets onto one from a
  // hold, and from there back to the route higher up.
  const LITTLE = 118, STEP = 88;   // how wide they are, and how far a step on or off may be
  function littleLedges(p) {
    const spots = pitches.flatMap((q) => (Math.abs(q.n - p.n) < 2 ? q.points : [])).map((q) => ({ x: q.a * R, h: q.h, q }));
    const jumps = p.route.slice(1).map((b, i) => [p.route[i], b]).filter(([a, b]) => !b.under && Math.hypot((a.a - b.a) * R, a.h - b.h) > 90);
    const every = SETTINGS.capRest * PX, count = Math.round((p.to - p.from) / every) - 1;
    for (let k = 1; k <= count; k++) {
      const goal = mix(p.from, p.to, k / (count + 1));
      let best = null;
      p.route.forEach((hold, i) => {
        if (!["small", "big", "jam"].includes(hold.kind) || hold.crack && hold.crack.down || hold.h < p.from + 260 || hold.h > p.to - 300) return;
        for (const s of [-1, 1]) for (const up of [40, 50, 60]) for (const off of [46, 52, 58, 64]) {
          const x = hold.a * R, near = x + s * off, h = hold.h + up, far = near + s * LITTLE, stand = near + s * 22, from = Math.min(near, far) - 40, to = Math.max(near, far) + 40;
          if (Math.hypot(stand - x, up) > STEP) continue;
          if (spots.some((o) => o.x > from && o.x < to && o.h > h - 75 && o.h < h + 150) || p.juts.some((j) => Math.abs(j.h - h) < 330) || jumps.some(([a, b]) => h > a.h - 150 && h < b.h + 80 && to > Math.min(a.a, b.a) * R - 5 && from < Math.max(a.a, b.a) * R + 5) || p.little.some((d) => Math.abs(d.h - h) < 240)) continue;
          // Back to the route from anywhere on it
          let next = null;
          for (const q of p.route.slice(i + 1)) if ((q.kind !== "jam" || !q.crack.down) && q.kind !== "platform" && q.kind !== "jut" && !q.under && q.h > h + 60 && Math.hypot(q.a * R - (near + s * 26), q.h - h - 150) < STEP) next = q;
          if (!next) continue;
          const cost = Math.abs(h - goal) + (hold.kind === "jam" ? 160 : 0) + off;
          if (!best || cost < best.cost) best = { cost, near, far, h, s, next, stand };
        }
      });
      if (!best || best.cost > every * 0.7) continue;
      const { near, far, h, s, next, stand } = best;
      const deck = { ledge: true, small: true, h, lo: Math.min(near, far) / R, hi: Math.max(near, far) / R, gaps: [], time: 0, seed: Math.floor(h) };
      const place = { kind: "platform", a: stand / R, camA: stand / R, h, rad: R + 46, r: 22, side: s, hole: (near - s * 26) / R, deck, next };
      p.little.push(deck);
      p.points.push(place);
    }
  }

  // ---------- The shape of the wall ----------

  // The wall is broken into plates of all sizes, like real granite. For a spot this finds the plate it is on: "tone" and
  // "out" are numbers of that plate from 0 to 1, and "gap" is how far it is from the plate's edge
  const plate = { tone: 0, out: 0, gap: 0, x: 0, y: 0 };
  function findPlate(u, v, seed) {
    const i = Math.floor(u), j = Math.floor(v);
    let one = 9, two = 9;
    for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) {
      const luck = chance(p + seed, q), dx = p + 0.1 + luck * 0.8 - u, dy = q + 0.1 + ((luck * 97) % 1) * 0.8 - v, far = dx * dx + dy * dy;
      if (far < one) { two = one; one = far; plate.tone = (luck * 31) % 1; plate.out = (luck * 53) % 1; plate.x = dx; plate.y = dy; } else if (far < two) two = far;
    }
    plate.gap = Math.sqrt(two) - Math.sqrt(one);
    return plate;
  }

  // Where the route goes, for every metre: there the rock stays calm, so that she can climb it. Beside it are the big
  // crags and the roofs
  let way = null;
  function findWay() {
    const lo = [], hi = [], last = Math.ceil(CAP.tall / PX) + 6;
    for (let k = 0; k <= last; k++) { lo.push(1e9); hi.push(-1e9); }
    const note = (x, y, above, below) => { for (let k = Math.max(0, Math.floor((y - below) / PX)); k <= Math.min(last, (y + above) / PX); k++) { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); } };
    note(0, 0, 200, 0);
    for (const p of pitches) {
      for (const q of p.points) if (q.kind !== "platform") note(q.a * R, q.h, 110, 190);
      for (const d of [p.deck, ...p.little]) for (const a of [d.lo, d.hi]) note(a * R, d.h, 210, 40);
    }
    for (let k = 1; k <= last; k++) if (lo[k] > 1e8) { lo[k] = lo[k - 1]; hi[k] = hi[k - 1]; }
    const soft = (list, pick) => list.map((_, k) => { let sum = 0; for (let d = -2; d <= 2; d++) sum += pick(...[-1, 0, 1].map((e) => list[clamp(k + d + e, 0, last)])); return sum / 5; });
    way = { lo: soft(lo, Math.min), hi: soft(hi, Math.max), last };
  }
  // 0 on the route, and 1 far enough away from it
  function wild(x, h) {
    if (!way) return 0;
    const v = clamp(h / PX, 0, way.last - 0.01), k = Math.floor(v), t = v - k;
    return smooth((Math.max(mix(way.lo[k], way.lo[k + 1], t) - x, x - mix(way.hi[k], way.hi[k + 1], t)) - 34) / 190);
  }

  // What radius() found out on its way, for the colours: see capTint()
  const seen = { tone: 0, gap: 0, small: 0, crack: 0, wild: 0 };
  function radius(a, h) {
    const x = a * R, far = wild(x, h);
    // Every line is a little crooked
    const wx = x + bumps(x / 170, h / 150) * 46 + bumps(x / 47, h / 41) * 9, wh = h + bumps(x / 140 + 7, h / 170) * 60;
    findPlate((wx + wh * 0.24) / 330, (wh - wx * 0.35) / 560, 11);
    seen.tone = plate.tone; seen.gap = plate.gap; seen.wild = far;
    // Each plate sticks out by its own amount, and is tilted
    let r = R - 9 + bumps(x / 430, h / 560) * mix(9, 30, far) + (plate.out - 0.5) * mix(15, 96, far) + (plate.x * (plate.tone - 0.5) * 1.6 + plate.y * 0.5) * mix(10, 74, far) - Math.exp(-plate.gap * 26) * mix(2.5, 26, far);
    findPlate((wx - wh * 0.3) / 98, (wh + wx * 0.2) / 150, 507);
    seen.small = plate.tone; seen.crack = plate.gap;
    r += ((plate.out - 0.5) * 1.3 + plate.x * (plate.tone - 0.5) + plate.y * 0.5) * mix(7, 25, far) - Math.exp(-plate.gap * 14) * mix(1, 7, far) + bumps(x / 31, h / 37) * mix(1.2, 5, far) + bumps(x / 13, h / 15) * 1.8 * far;
    if (far > 0) {
      // Buttresses, and long roofs that hang over whoever climbs below them
      r += far * Math.max(-20, bumps(x / 520 + 3, h / 900) * 130);
      for (let n = Math.floor(h / 640) - 1; n <= h / 640; n++) {
        const edge = n * 640 + chance(n, 71) * 260 + bumps(wx / 210, n * 3.3) * 150, over = h - edge;
        if (over < -14 || over > 560) continue;
        r += far * smooth(bumps(x / 330 + 20, n * 5.7) * 2.4 + 0.9) * (70 + chance(n, 72) * 90) * smooth((over + 14) / 22) * (1 - smooth((over - 30) / 530));
      }
    }
    for (const f of (rows && rows[Math.floor(clamp(h, 0, CAP.tall) / ROW)]) || []) {
      if (h < f.low || h > f.high) continue;
      if (f.kind === "corner") {
        const off = f.side * (x - f.path(clamp(h, f.low, f.high)));
        if (off > 420 || off < -90) continue;
        const ends = smooth((h - f.low) / 110) * smooth((f.high - h) / 110);
        r += ends * (off > 0 ? f.deep * smooth(off / 20) * (1 - smooth((off - 110) / 300)) : -9 * smooth(-off / 12) * (1 - smooth((-off - 25) / 65)));
      } else if (f.kind === "chimney") {
        const off = Math.abs(x - f.x);
        if (off < 150) r += (off < 62 ? -58 * smooth((62 - off) / 20) : 16 * (1 - smooth((off - 64) / 80))) * smooth((h - f.low) / 70) * smooth((f.high - h) / 70);
      } else if (f.kind === "roof") {
        r += f.out * smooth((h - f.h) / 16) * (1 - smooth((h - f.h - 60) / 440)) * (1 - smooth((Math.abs(x - f.x) - 330) / 160));
      } else if (f.kind === "tower") {
        const off = Math.abs(x - f.x) - f.half;
        r += (off < 0 ? 26 : off < 24 ? -20 * smooth(-Math.abs(off - 12) / 12 + 1) : 0) * smooth((h - f.low) / 300);
      }
    }
    // The Heart, a huge hollow in the wall
    const heart = heartAt(x, h);
    if (heart > 0) r -= 30 * smooth(heart * 3);
    return clamp(r, R - 82 - 40 * far, R + 27 + 210 * far);
  }

  // The Heart: more than 0 inside, and 1 in the middle
  function heartAt(x, h) {
    const u = (x - 560) / 330, v = (h - 11900) / 1150;
    if (Math.abs(u) > 1.3 || Math.abs(v) > 1.3) return 0;
    const top = v - Math.sqrt(Math.abs(u)) * 0.62;
    return 1 - Math.sqrt(u * u + top * top * 1.25);
  }

  // How far the wall leans back as it goes up, in metres and units: slabs at the bottom, straight up in the middle, and
  // hanging over a little at the top. A smooth line goes through these.
  const LEAN = [[-10, 0], [0, 0], [40, -90], [75, -210], [105, -480], [140, -860], [190, -1000], [240, -1130], [290, -1240], [400, -1290], [520, -1300], [628, -1280], [719, -1170], [806, -1190], [862, -1330], [900, -1560], [910, -1625]].map(([m, z]) => [m * PX, z]);
  function lean(h) {
    h = clamp(h, 0, CAP.tall);
    let i = 1;
    while (i < LEAN.length - 3 && h > LEAN[i + 1][0]) i++;
    const slope = (k) => (LEAN[k + 1][1] - LEAN[k - 1][1]) / (LEAN[k + 1][0] - LEAN[k - 1][0]);
    const long = LEAN[i + 1][0] - LEAN[i][0], u = (h - LEAN[i][0]) / long, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * LEAN[i][1] + (u3 - 2 * u2 + u) * long * slope(i) + (3 * u2 - 2 * u3) * LEAN[i + 1][1] + (u3 - u2) * long * slope(i + 1);
  }

  // ---------- Sections ----------

  // One pitch after the other, for tree.js
  function plan() {
    if (tree.last.ground) { build(); tree.pitch = 0; }
    const { pitch, n, route, points, cracks, juts, platform, deck, little, from, to } = pitches[tree.pitch++], { rnd } = tree;
    if (pitch.ledge && pitch.ledge.name && !deck.top) planChest(deck, [0.4, 0.5, 0.6].map((t) => mix(deck.lo, deck.hi, t)));
    const coins = [];
    for (const p of points) {
      if (p.kind === "jam") { if (p.up && p.down && rnd() < 0.16) coins.push({ a: p.a, h: p.h + 20, rad: R + 34 }); }
      else if (p.kind !== "platform" && p.kind !== "jut" && rnd() < 0.3) coins.push({ a: p.a, h: p.h + 26, rad: R + 34 });
    }
    for (const t of [0.3, 0.5, 0.7]) coins.push({ a: mix(deck.lo, deck.hi, t), h: deck.h + 112, rad: R + 50, near: true });
    tree.last = platform;
    points.sort((p, q) => p.h - q.h);
    return { from, to, n, route, points, coins, platforms: [deck, ...little], goats: [], cracks, juts, branches: [], vines: [], ladders: [], spikes: [] };
  }

  // Energy bars are on the way up, every capSnackEvery metres, but not close to a ledge. And there is one wherever a new
  // climber who makes no mistake would soon run out of strength, so that the top can be reached
  function snacks(section) {
    const list = [];
    const high = 1 + GRADES[section.route.length ? pitches[section.n].pitch.grade : "5.6"] * SETTINGS.capCost;
    let left = 100, far = 0, before = null;   // how far she climbed since the last one. Down and to the side count too
    for (const p of section.route) {
      if (before) {
        const long = Math.hypot(turnBetween(before.a, p.a) * R, p.h - before.h);
        far += long;
        if (!p.under) left -= high * (p.crack && p.crack === before.crack ? SETTINGS.crackCost * SETTINGS.capCrackCost : long > SETTINGS.reachDistance ? SETTINGS.dynoCost : SETTINGS.reachCost);
      }
      before = p;
      if (!["small", "big"].includes(p.kind) || p.under || left > 45 && (far < SETTINGS.capSnackEvery * PX || nearRest(p))) continue;
      list.push({ at: p, eaten: false });
      far = 0;
      left = Math.min(100, left + SETTINGS.snackEnergy);
    }
    return list;
  }

  const pitchAt = (h) => (pitches.find((p) => h < p.to - 5) || pitches[pitches.length - 1]).pitch;
  // How hard it is at this height, from 0 to 1
  const hard = (h) => GRADES[pitchAt(h).grade];

  // The words under the height: which pitch this is
  const label = document.getElementById("pitch");
  let shown = "";
  function draw() {
    const on = onCap() && !game.over;
    label.hidden = !on;
    if (!on) return;
    const p = pitchAt(game.at.h + (game.at.kind === "platform" ? 10 : 0)), words = `${p.name} · ${p.grade}`;
    if (words !== shown) label.textContent = shown = words;
  }
  return { plan, snacks, radius, seen, wild, lean, heartAt, hard, pitchAt, draw, get pitches() { return pitches; }, ready: () => rows || build() };
})();

// ---------- The rock ----------

// The parts of the three granite blocks that are the little ledges
const CAP_BLOCKS = [
  [{ box: [0, -17, 16], size: [59, 17, 64] }, { box: [-9, -47, 0], size: [44, 14, 50] }, { box: [16, -70, -14], size: [28, 14, 40] }],
  [{ box: [0, -13, 16], size: [59, 13, 66] }, { box: [12, -40, 6], size: [45, 13, 52] }, { a: [-30, -36, 6], ra: 24 }, { a: [4, -70, -20], ra: 28 }],
  [{ box: [0, -23, 14], size: [59, 23, 66] }, { a: [22, -46, 10], ra: 30, squash: [1.1, 0.9, 1.2] }, { box: [-24, -58, -8], size: [24, 18, 40] }],
];
let capParts = null;
function getCapParts() {
  if (capParts) return capParts;
  // Granite: smooth and pale, with dark and light crystals and a few thin seams. The second picture says which way each bit faces
  const size = 512, high = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, seam = Math.exp(-Math.abs(bumps(u * 3 + 0.4, v * 2, 3) + bumps(u * 14, v * 14, 14) * 0.1) * 60);
    high[y * size + x] = bumps(u * 7, v * 7, 7) * 0.3 + bumps(u * 22, v * 22, 22) * 0.2 + bumps(u * 70, v * 70, 70) * 0.13 + bumps(u * 170, v * 170, 170) * 0.13 - seam * 0.3;
  }
  const at = (x, y) => high[((y + size) % size) * size + ((x + size) % size)];
  const paint = (colourOf) => makeTexture(makeCanvas(size, size, (g) => {
    const image = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = colourOf(x, y); image.data.set([c[0], c[1], c[2], 255], (y * size + x) * 4); }
    g.putImageData(image, 0, 0);
  }), true);
  const picture = paint((x, y) => {
    const grain = chance(x, y), l = 0.9 + at(x, y) * 0.16 + (grain < 0.07 ? -0.26 : grain > 0.93 ? 0.09 : 0);
    return [Math.min(255, 238 * l), Math.min(255, 236 * l), Math.min(255, 230 * l)];
  });
  const facing = paint((x, y) => {
    const n = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * 2.6, (at(x, y + 1) - at(x, y - 1)) * 2.6, 1).normalize();
    return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128];
  });
  facing.colorSpace = THREE.NoColorSpace;
  const rock = new THREE.MeshStandardMaterial({ map: picture, normalMap: facing, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.88, vertexColors: true });
  // A second, much larger picture over the first, so that nobody sees it repeat: thin broken lines, stains, white scars
  // and dots of lichen
  const wide = paint((x, y) => {
    const u = x / size, v = y / size, twist = bumps(u * 9, v * 9, 9) * 0.05 + bumps(u * 31, v * 31, 31) * 0.012;
    const line = (n, k) => Math.exp(-Math.abs(bumps((u + twist) * n + k, (v - twist) * n, n)) * 34) * smooth(bumps(u * 5 + k, v * 5, 5) * 2 + 0.4);
    const broken = Math.max(line(4, 0), line(7, 0) * 0.8, line(15, 0) * 0.5), flat = bumps(u * 40, v * 12, 0) * 0.05 + bumps(u * 90, v * 90, 90) * 0.06;
    const stain = smooth(bumps(u * 6 + twist * 5, v * 3, 6) * 1.7 - 0.2), scar = smooth(bumps(u * 24, v * 24, 24) * 4 - 2.5), dot = smooth(bumps(u * 60, v * 60, 60) * 6 - 4.2) * smooth(bumps(u * 4, v * 4 + 0.5, 4) * 3);
    const l = (0.84 + flat - broken * 0.5) * (1 - stain * 0.2) * (1 + scar * 0.18);
    return [255 * clamp(l * mix(1, 0.93, dot), 0, 1), 255 * clamp(l * mix(0.985, 1, dot) * (1 - stain * 0.03), 0, 1), 255 * clamp(l * mix(0.965, 0.8, dot) * (1 - stain * 0.08), 0, 1)];
  });
  rock.onBeforeCompile = (shader) => {
    shader.uniforms.wide = { value: wide };
    // On the sides and the tops of what sticks out, the picture lies the other way, so that it is not pulled long
    shader.vertexShader = ("varying vec3 vSpot, vWay;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position; vWay = normal;");
    shader.fragmentShader = ("uniform sampler2D wide; varying vec3 vSpot, vWay;\n" + shader.fragmentShader).replace("#include <map_fragment>", `
      vec3 way = pow(abs(normalize(vWay)), vec3(4.0));
      way /= way.x + way.y + way.z;
      #include <map_fragment>
      diffuseColor.rgb = diffuseColor.rgb * way.z + texture2D(map, vSpot.zy / 330.0).rgb * way.x + texture2D(map, vSpot.xz / 330.0).rgb * way.y;`)
      .replace("#include <normal_fragment_maps>", THREE.ShaderChunk.normal_fragment_maps.replace("mapN.xy *= normalScale;", "mapN.xy *= normalScale * way.z;"))
      .replace("#include <color_fragment>", `
      #include <color_fragment>
      diffuseColor.rgb *= texture2D(wide, vMapUv * vec2(0.31, 0.27)).rgb * mix(vec3(1.0), texture2D(wide, vMapUv.yx * 1.13 + 0.37).rgb, 0.6) * 1.5;`);
  };
  // This rock never turns see-through: it is always behind her. See seeThrough() in models.js
  rock.customProgramCacheKey = () => "granite";
  catchShadow(rock);

  // Holds: golden granite with chalk on top, so they stand out from the pale wall
  const gold = new THREE.Color("#c98f52"), brown = new THREE.Color("#7d4f2c"), chalk = new THREE.Color("#fffaf0");
  const colourOf = (x, y, z, up) => gold.clone().lerp(brown, clamp(0.4 + wobble(x * 0.4, y * 0.4, z * 0.4) * 0.6, 0, 1)).lerp(chalk, smooth((up - 0.25) * 2.2) * 0.85);
  const rough = (x, y, z) => wobble(x * 0.5, y * 0.5, z * 0.5) * 0.7;
  const make = (parts, more) => makeShape(parts, { step: 1.6, blend: 2.6, ripple: rough, paint: colourOf, ...more });
  const shapes = {
    edge: [make([{ box: [0, 1, 3], size: [14, 3.6, 7] }, { box: [3, -5, 1], size: [9, 4, 5] }]), make([{ box: [0, 1, 3], size: [15, 4, 6.5] }, { a: [-9, -2, 4], ra: 5 }])],
    crimp: [make([{ box: [0, 1, 2], size: [9, 2, 5] }], { step: 1.1, blend: 1.4 })],                             // about as wide as a pencil
    thumb: [make([{ a: [0, 0, 1], ra: 6, squash: [1, 1.15, 0.9] }, { box: [3, 2, 3], size: [3, 3, 4] }], { step: 1.1, blend: 1.4 })],
    nose: [make([{ a: [0, 6, 0], b: [0, -5, 7], ra: 5, rb: 8 }], { step: 1.4 })],
    knob: [make([{ a: [0, 0, 3], ra: 9.5, squash: [1.1, 0.9, 1] }]), make([{ a: [-3, 1, 3], ra: 8 }, { a: [5, -2, 2], ra: 7 }])],   // crystals that stick out
    ripple: [make([{ a: [0, 0, -2], ra: 13, squash: [1.35, 0.5, 0.62] }]), make([{ a: [-4, 1, -2], ra: 11, squash: [1.3, 0.5, 0.65] }, { a: [8, -2, -2], ra: 8, squash: [1.2, 0.5, 0.7] }])],
    flake: [make([{ a: [-7, -8, 1], b: [6, 5, 4], ra: 7, rb: 9, squash: [1.1, 1, 0.6] }, { box: [2, 7, 4], size: [11, 3, 5] }]), make([{ a: [7, -9, 1], b: [-5, 5, 4], ra: 6, rb: 9, squash: [1.1, 1, 0.6] }, { box: [-1, 7, 4], size: [12, 3, 5] }])],
    pocket: [make([{ a: [0, 0, 1], ra: 13, squash: [1.15, 0.8, 0.7] }], { carve: [{ a: [0, 2, 12], ra: 7, squash: [1.4, 0.7, 1] }] })],
    jug: [make([{ box: [0, -2, 4], size: [21, 9, 11] }, { box: [-4, 6, 6], size: [15, 4, 11] }], { blend: 4 }), make([{ a: [0, 0, 2], ra: 20, squash: [1.15, 0.8, 0.8] }, { box: [4, 7, 8], size: [13, 4, 8] }], { blend: 4 })],
  };
  // Blocks of granite with a flat top. As a little ledge to rest on, and in the wall as crags. Their top is at 0
  const granite = [["#c9b797", "#8f7d68"], ["#c4c0b6", "#8b8882"], ["#cdb088", "#957a5a"]].map((c) => c.map((d) => new THREE.Color(d))), moss = new THREE.Color("#64702f"), light = new THREE.Color("#d8cdb8");
  const chipped = (x, y, z) => (y > -4 ? 0.25 : 1) * (Math.abs(wobble(x * 0.13, y * 0.17, z * 0.13)) * 5 + Math.abs(wobble(x * 0.41 + 2, y * 0.47, z * 0.4)) * 2.2);
  const blocks = CAP_BLOCKS.map((parts, k) => {
    const [warm, dark] = granite[k], c = new THREE.Color();
    const g = makeShape(parts, { step: 4.6, blend: 1.6, ripple: chipped, paint: (x, y, z, up) => {
      c.copy(warm).lerp(dark, clamp(0.35 + bumps(x / 17 + 9, y / 13 + z / 21) * 0.7, 0, 1)).lerp(light, smooth(bumps(x / 9, z / 9 + y / 11) * 3 - 1.2) * 0.5);
      return c.lerp(moss, smooth((bumps(x / 22 + 4, z / 18 + y / 15) - 0.3) * 3) * 0.6).multiplyScalar(up < -0.4 ? 1.5 : 2.3).clone();
    } }), at = g.attributes.position, uv = [];
    for (let i = 0; i < at.count; i++) uv.push((at.getX(i) + at.getZ(i) * 0.8) / 150, (at.getY(i) + at.getZ(i) * 0.5) / 150);
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return g;
  });
  capParts = { rock, shapes, blocks, small: shapes.edge, big: shapes.jug };
  return capParts;
}

// ---------- Solid ledges ----------

// Nothing of the climber goes through a little ledge or the end of a big one. This moves a point that is inside the rock
// out of it, the shortest way, and gives back where it came out: "top", "side", "front" or "under". "room" is how thick
// she is there. v is measured like everything the camera sees.
const LEDGE_BOXES = CAP_BLOCKS.map((parts) => parts.map(({ box, size, a, ra, squash = [1, 1, 1] }) => ({ at: box || a, half: size || squash.map((n) => n * ra) })));
function outOfLedges(v, room, only = null) {
  let way = null;
  if (!onCap()) return way;
  for (const d of tree.platforms) {
    if (!d.ledge || d.top || v.y > d.h + room || v.y < d.h - 100 - room) continue;
    const middle = (d.lo + d.hi) / 2, base = flat({ a: 0, rad: 0, h: d.h }), half = ((d.hi - d.lo) / 2) * R;
    let x = v.x - base.x, z = v.z - base.z, out = Math.hypot(x, z);
    let along = turnBetween(middle, Math.atan2(x, z) + view.cam) * R;
    if (Math.abs(along) > half + room + 8) continue;
    const boxes = d.small ? LEDGE_BOXES[d.seed % 3] : [{ at: [0, -20, 0], half: [half, 20, PLATFORM_RAD - R - 8] }], was = way;
    let moved = false;
    for (let round = 0; round < 2; round++) for (const { at, half: [wide, high, deep] } of boxes) {
      const side = along < at[0] ? -1 : 1, sideways = wide + room - Math.abs(along - at[0]), above = d.h + at[1] + high + room - v.y, below = v.y - (d.h + at[1] - high - room), front = R + 6 + at[2] + deep + room - out;
      if (sideways <= 0 || above <= 0 || below <= 0 || front <= 0) continue;
      const least = only === "side" ? Math.min(sideways, front) : Math.min(sideways, front, above, below);
      moved = true;
      if (least === sideways) { along += side * sideways; way = "side"; }
      else if (least === front) { out += front; way = "front"; }
      else if (least === above) { v.y += above; way = "top"; }
      else { v.y -= below; way = "under"; }
    }
    if (!moved) { way = was; continue; }
    const angle = middle + along / R - view.cam;
    v.x = base.x + Math.sin(angle) * out;
    v.z = base.z + Math.cos(angle) * out;
  }
  return way;
}

// The colour laid over the granite. Every plate has its own: pale grey, blue grey, gold, orange or brown, like on the real
// wall. Over that go black and white streaks where water runs down, dark broken edges, moss and lichen.
// It uses what radius() has just found out about the same spot.
const CAP_TONES = [[0, "#dcd7cc"], [0.16, "#b3b5b7"], [0.3, "#d3cabb"], [0.42, "#d6bd97"], [0.52, "#bf9a70"], [0.62, "#d8d0c2"], [0.76, "#9c9c9c"], [0.87, "#c4ae91"], [1, "#e0dbd0"]].map(([t, c]) => [t, new THREE.Color(c)]);
const _tone = new THREE.Color(), _tone2 = new THREE.Color(), MOSS = new THREE.Color("#596a2b"), LICHEN = new THREE.Color("#a7a05a");
function capTone(t, out) {
  let i = 0;
  while (i < CAP_TONES.length - 2 && t > CAP_TONES[i + 1][0]) i++;
  return out.lerpColors(CAP_TONES[i][1], CAP_TONES[i + 1][1], clamp((t - CAP_TONES[i][0]) / (CAP_TONES[i + 1][0] - CAP_TONES[i][0]), 0, 1));
}
function capTint(a, h, radius, out, shade = 1, shelf = 0) {
  const x = a * R, { tone, gap, small, crack, wild } = cap.seen;
  // Large areas are more golden or more grey, and its plates go along with that
  capTone(clamp(tone * 0.62 + (bumps(x / 700 + 4, h / 1300) * 0.5 + 0.5) * 0.38 + (small - 0.5) * 0.12, 0, 1), _tone);
  const streak = smooth((bumps(x / 34 + bumps(x / 300, h / 900) * 1.4, h / 2600 + 5) + bumps(x / 210 + 3, h / 1700) * 0.7 - 0.35) * 2.4), white = smooth((bumps(x / 23 + 40, h / 900) + bumps(x / 160, h / 700 + 9) * 0.8 - 0.75) * 3);
  const p = onCap() && cap.pitchAt(h), wet = p && p.wet ? smooth(1 - Math.abs(x - capWet(h)) / 120) * 0.6 : 0;
  const edge = Math.max(Math.exp(-gap * 30) * 0.55, Math.exp(-crack * 16) * 0.34);
  _tone.multiplyScalar((0.88 + small * 0.26) * (1 - streak * 0.5) * (1 - edge) * (1 - wet) * (1 - 0.14 * smooth(cap.heartAt(x, h) * 4)));
  _tone.lerp(_tone2.set("#e9e4d8"), white * 0.4);
  // Moss grows in the cracks and on top of what sticks out, most of all low down, and lichen on the grey plates
  const damp = mix(0.75, 0.3, smooth(h / 16000)), patch = bumps(x / 60 + 8, h / 75) * 0.7 + bumps(x / 17, h / 19) * 0.45;
  _tone.lerp(MOSS, clamp(smooth((patch + shelf * 0.9 + Math.exp(-Math.min(gap * 9, crack * 6)) * 0.75 - 1.05 + damp * 0.42) * 2.6) * 0.85, 0, 0.85));
  _tone.lerp(LICHEN, smooth((bumps(x / 12 + 3, h / 12) + bumps(x / 150, h / 130 + 7) - 0.75) * 3) * 0.2 * (0.4 + wild * 0.6));
  out.push(_tone.r * 1.95 * shade, _tone.g * 1.95 * shade, _tone.b * 2 * shade);
}
// Where water runs down on the wet pitch: over the middle of its cracks
function capWet(h) {
  const p = cap.pitches && cap.pitches.find((q) => h < q.to), c = p && p.cracks.reduce((best, d) => (!best || Math.abs((d.from + d.to) / 2 - h) < Math.abs((best.from + best.to) / 2 - h) ? d : best), null);
  return c ? c.path(clamp(h, c.from, c.to)) * R : 1e5;
}

// A piece of the wall. "sink" says how far each spot is pushed in. It is made row by row, and "yield" lets the game go on
// in between: see buildWalls()
function* capRows(from, to, xs, up, sink) {
  const pos = [], normal = [], uv = [], colour = [], index = [], wide = xs.length, spots = [], out = [], notes = [], n = V(), rise = V(), { seen } = cap, PAD = 7;
  for (let j = -1; j <= up + PAD; j++) {
    for (const x of xs) {
      const h = mix(from, to, j / up), r = cap.radius(x / R, h) - capBend(x / R);
      out.push(r);
      notes.push(seen.tone, seen.gap, seen.small, seen.crack, seen.wild);
      if (j <= up + 1) spots.push(place(x / R, r, h));
    }
    yield;
  }
  for (let j = 0; j <= up; j++) {
    for (let i = 0; i < wide; i++) {
      const at = (j + 1) * wide + i, h = mix(from, to, j / up), a = xs[i] / R, own = out[at];
      n.subVectors(spots[at + (i < wide - 1 ? 1 : 0)], spots[at - (i ? 1 : 0)]).cross(rise.subVectors(spots[at + wide], spots[at - wide])).normalize();
      const p = place(a, own - sink(xs[i], h), h);
      pos.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      uv.push((a / (Math.PI * 2) + 0.5) * rockTurns(), h / 330);
      // Darker in the corners and under what hangs over
      const left = out[at - Math.min(i, 3)], right = out[at + Math.min(wide - 1 - i, 3)], over = Math.max(out[at + 2 * wide], out[at + 4 * wide], out[at + PAD * wide]);
      const shade = (1 - 0.42 * smooth(((left + right) / 2 - own) / 34)) * (1 - 0.5 * smooth((over - own - 4) / 75)) * (1 + 0.16 * smooth((own - (left + right) / 2) / 26));
      [seen.tone, seen.gap, seen.small, seen.crack, seen.wild] = notes.slice(at * 5, at * 5 + 5);
      capTint(a, h, own, colour, shade, smooth((n.y - 0.25) * 2));
      if (i < wide - 1 && j < up) { const k = j * wide + i, l = k + wide; index.push(k, k + 1, l, k + 1, l + 1, l); }
    }
    yield;
  }
  return meshData(pos, normal, uv, colour, index);
}
function capSheet(...what) {
  const rows = capRows(...what);
  for (;;) { const { done, value } = rows.next(); if (done) return value; }
}
// On both sides the wall bends back, and that is where it ends
const capBend = (a) => 1500 * Math.pow(smooth((Math.abs(a) - CAP.end) / 0.42), 1.5);

const CAP_COLUMNS = Array.from({ length: 361 }, (_, i) => mix(...CAP.fine, i / 360));
const wallsToMake = [];
// The wall of one pitch. A new pitch is planned long before she gets there, so its wall can be made bit by bit
function makeCapWall(section, group, own) {
  const [low, high] = CAP.fine, from = section.from === 0 ? -60 : section.from, { to, cracks } = section;
  // Its sides go under the big, simple wall
  const rows = capRows(from, to, CAP_COLUMNS, Math.max(2, Math.ceil((to - from) / 9)), (x, h) => pushedIn(cracks, x / R, h) + 190 * smooth(1 - Math.min(x - low, high - x) / 90));
  wallsToMake.push({ rows, from, group, own });
}
// Works on the walls for a few milliseconds in every frame. What she can already see is finished at once
function buildWalls() {
  const until = performance.now() + 3;
  while (wallsToMake.length) {
    const wall = wallsToMake[0], { done, value } = wall.rows.next();
    if (done) {
      wallsToMake.shift();
      if (wall.group.parent) {
        const m = new THREE.Mesh(value, getCapParts().rock);
        m.castShadow = m.receiveShadow = true;
        wall.own.push(value);
        wall.group.add(m);
      } else value.dispose();
    } else if (wall.from > view.h + 900 && performance.now() > until) return;
  }
}

// ---------- What grows and sticks out ----------

let bushShape = null;
// A round little bush of many small leaves
function getBush() {
  if (bushShape) return bushShape;
  const rnd = makeRandom(5), pos = [], normal = [], colour = [], c = new THREE.Color(), n = V(), side = V(), up = V(), p = V();
  for (let i = 0; i < 210; i++) {
    n.set(rnd() * 2 - 1, rnd() * 1.5 - 0.3, rnd() * 1.6 - 0.2).normalize();
    p.copy(n).multiplyScalar(0.22 + rnd() * 0.4).multiply(up.set(1.15, 0.85, 0.9));
    side.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize().multiplyScalar(0.035 + rnd() * 0.025);
    up.copy(n).multiplyScalar(0.1 + rnd() * 0.08);
    c.setHSL(0.17 + rnd() * 0.1, 0.42 + rnd() * 0.15, 0.13 + rnd() * 0.13 + n.y * 0.05);
    for (const [s, u] of [[-1, 0], [1, 0], [0, 1]]) {
      pos.push(p.x + side.x * s + up.x * u, p.y + side.y * s + up.y * u, p.z + side.z * s + up.z * u);
      normal.push(n.x, n.y + 0.4, n.z);
      colour.push(c.r, c.g, c.b);
    }
  }
  bushShape = new THREE.BufferGeometry();
  for (const [name, list] of [["position", pos], ["normal", normal], ["color", colour]]) bushShape.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return bushShape;
}
// Drier than the grass in the valley
const dryGrass = grassMaterial.clone();
dryGrass.color.set("#c9b98c");
dryGrass.onBeforeCompile = grassMaterial.onBeforeCompile;
const bushMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
bushMaterial.onBeforeCompile = seeThrough;

// Bushes, grass and crags for one pitch. "copy" is the one of makeCliffModel()
function growOnWall(section, copy) {
  const rnd = makeRandom(section.n * 57 + 13), { blocks, rock } = getCapParts(), bush = getBush(), tuft = getTuft(), tall = section.to - section.from;
  const spot = () => { const h = section.from + rnd() * tall, middle = section.route.reduce((best, p) => (Math.abs(p.h - h) < Math.abs(best.h - h) ? p : best)).a * R; return [middle + (rnd() * 2 - 1) * 620, h]; };
  const part = (x, h) => `${sideOf(x / R)},${Math.floor(h / 800)}`;
  for (let i = 0; i < tall / 60; i++) {
    const [x, h] = spot(), far = cap.wild(x, h);
    if (far < 0.75) continue;
    const size = 0.45 + rnd() * rnd() * 1.5;
    copy(blocks[i % 3], rock, place(x / R, cap.radius(x / R, h) - 44 * size, h), x / R + (rnd() - 0.5) * 0.9, (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.9), size, part(x, h));
  }
  // Plants need a shelf or a crack to grow on: the best of a few spots
  for (let i = 0; i < tall / 26; i++) {
    let best = null;
    for (let k = 0; k < 5; k++) {
      const [x, h] = spot();
      if (cap.wild(x, h) < 0.25) continue;
      const r = cap.radius(x / R, h), good = Math.exp(-cap.seen.gap * 9) * 30 + cap.radius(x / R, h - 12) - cap.radius(x / R, h + 14);
      if (!best || good > best.good) best = { x, h, r, good };
    }
    if (!best || best.good < 9) continue;
    const { x, h, r } = best, a = x / R;
    if (rnd() < 0.55) copy(bush, bushMaterial, place(a, r + 5, h + 3), a + rnd() * 0.8, (rnd() - 0.5) * 0.5, 26 + rnd() * rnd() * 60, part(x, h));
    else for (let k = 0; k < 4; k++) copy(tuft, dryGrass, place(a + ((k - 1.5) * 9) / R, r + 1, h - 3), a + k, (rnd() - 0.5) * 0.7, 17 + rnd() * 17);
  }
}

// The huge roof of Sous le Toit: its underside comes out of the wall over her head, and ends in the edge she hangs from.
// Right behind the edge is a long crack
function capRoof(j) {
  const ACROSS = 44, wide = 470, pos = [], uv = [], colour = [], index = [], rnd = makeRandom(j.seed), DOWN = 12;
  const rowsOf = (a, u) => {
    const end = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 3))), wall = (y) => cap.radius(a, j.h + y) - 16, calm = smooth((Math.abs(u) - 0.12) / 0.15);
    const out = mix(wall(-60), j.out + calm * (46 + bumps(u * 7, 3) * 26 + bumps(u * 23, 9) * 9), end), rough = (n, y) => (bumps(u * 19, y / 14 + n) * 7 + bumps(u * 41, y / 7 + n) * 3) * calm;
    const back = (t) => mix(out, wall(-46 - 74 * end), t);
    return [[wall(26), 14 * calm + 2], [mix(out, wall(10), 0.6), 6 * calm + rough(1, 0)], [out - 7, 1 + rough(2, 0) * 0.5], [out, -5], [out + 1, -14 - 10 * calm], [out - 6, -24 - 14 * calm + rough(3, 5)],
      [back(0.24), -30 - 18 * calm + rough(4, 9)], [back(0.27), -14], [back(0.31), -34 - 18 * calm + rough(5, 9)], [back(0.5), -44 - 30 * calm + rough(6, 14)], [back(0.75), -58 - 30 * calm + rough(7, 20)], [back(1), -76 - 44 * calm]].slice(0, DOWN);
  };
  for (let i = 0; i <= ACROSS; i++) {
    const u = (i / ACROSS) * 2 - 1, x = j.a * R + u * wide, a = x / R;
    rowsOf(a, u).forEach(([rad, y], k) => {
      const p = place(a, rad, j.h + y);
      pos.push(p.x, p.y, p.z);
      uv.push(x / 330, (y - rad) / 330);
      cap.radius(a, j.h + y);
      cap.seen.gap = cap.seen.crack = 0.5;
      const chalk = k > 1 && k < 6 ? smooth((0.13 - Math.abs(u)) / 0.05) * (0.75 + rnd() * 0.25) : 0, from = colour.length;
      capTint(a, j.h + y, rad, colour, k === 7 ? 0.05 : k > 5 ? mix(0.95, 0.6, (k - 5) / 6) : 1.05);
      for (let c = from; c < from + 3; c++) colour[c] = mix(colour[c], 2.7, chalk);
      if (i < ACROSS && k < DOWN - 1) { const q = i * DOWN + k, s = q + DOWN; index.push(q, q + 1, s, s, q + 1, s + 1); }
    });
  }
  const g = meshData(pos, pos, uv, colour, index);
  g.computeVertexNormals();
  return g;
}

// ---------- Yosemite Valley ----------

let capLand = null, valley = null;
function getCapLand() {
  if (capLand) return capLand;
  cap.ready();
  const { rock } = getCapParts(), rnd = makeRandom(71), o = new THREE.Object3D(), colour = new THREE.Color();
  capLand = new THREE.Group();
  scene.add(capLand);

  // The whole wall, with large triangles. Where the route is, it stays behind the finer pieces
  const xs = Array.from({ length: 121 }, (_, i) => (i / 60 - 1) * 1.44 * R), [low, high] = CAP.fine;
  const whole = new THREE.Mesh(capSheet(-80, CAP.tall, xs, 300, (x) => 190 * smooth(Math.min(x - low, high - x) / 120)), rock);
  whole.receiveShadow = true;
  capLand.add(whole);

  // The top: slabs of granite behind the edge, with a few pines
  const summit = new THREE.Group(), pos = [], tones = [], uv = [], index = [], ACROSS = 60, BACK = [4, 60, 160, 340, 640, 1100, 1700, 2150];
  const topHeight = (a, k) => CAP.tall - 2 + (k ? smooth(BACK[k] / 1500) * 230 + bumps(a * 9, k * 0.7) * 26 * smooth(k / 3) : 0);
  for (let i = 0; i <= ACROSS; i++) {
    const a = (i / ACROSS * 2 - 1) * 1.44;
    BACK.forEach((back, k) => {
      const p = place(a, Math.max(20, cap.radius(a, CAP.tall) - capBend(a) - back), CAP.tall), y = topHeight(a, k), l = 0.9 + bumps(a * 30, k * 2.2) * 0.12;
      pos.push(p.x, y, p.z);
      uv.push(p.x / 330, p.z / 330);
      tones.push(l, l * 0.97, l * 0.9);
      if (i < ACROSS && k < BACK.length - 1) { const q = i * BACK.length + k, s = q + BACK.length; index.push(q, s, q + 1, s, s + 1, q + 1); }
    });
  }
  const plate = meshData(pos, pos, uv, tones, index);
  plate.computeVertexNormals();
  const plateMesh = new THREE.Mesh(plate, rock);
  plateMesh.receiveShadow = true;
  summit.add(plateMesh);
  capLand.add(summit);

  const pine = (() => {
    const at = [], shades = [];
    for (const [r, y, tall, tone] of [[0.05, 0.1, 0.3, "#6a4a35"], [0.23, 0.33, 0.4, "#2f5237"], [0.19, 0.52, 0.36, "#38603f"], [0.14, 0.7, 0.32, "#416d47"], [0.08, 0.88, 0.26, "#4b7a50"]]) {
      const g = new THREE.ConeGeometry(r, tall, 8).toNonIndexed().translate(0, y, 0), c = new THREE.Color(tone);
      at.push(...g.attributes.position.array);
      for (let i = 0; i < g.attributes.position.count; i++) shades.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
    g.computeVertexNormals();
    return g;
  })();
  const pineMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const plant = (group, shape, material, spots, tint) => {
    const m = new THREE.InstancedMesh(shape, material, spots.length);
    spots.forEach(([x, y, z, size, tall = size], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, rnd() * 6, 0);
      o.scale.set(size, tall, size);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, tint());
    });
    m.frustumCulled = false;
    m.receiveShadow = true;
    group.add(m);
  };
  const greens = () => colour.setHSL(0.27 + rnd() * 0.08, 0.16, 0.72 + rnd() * 0.28);
  plant(summit, pine, pineMaterial, Array.from({ length: 70 }, () => {
    const a = rnd() * 1.7 - 0.95, k = 3 + Math.floor(rnd() * 4), p = place(a, cap.radius(a, CAP.tall) - BACK[k], CAP.tall), tall = 190 + rnd() * 240;
    return [p.x, topHeight(a, k) - 12, p.z, tall];
  }), greens);

  // The valley. It sinks as she climbs: see updateCap()
  valley = new THREE.Group();
  capLand.add(valley);
  const WIDE = 13000, river = (x) => 7200 + Math.sin(x / 2100) * 900 + Math.sin(x / 800 + 1) * 260;   // the Merced, as a distance in front of the wall
  const ground = makeTexture(makeCanvas(1024, 1024, (g, size) => {
    const at = (v) => ((v + WIDE) / (WIDE * 2)) * size;
    g.fillStyle = "#4c6a40";
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 15000; i++) {
      g.fillStyle = `hsla(${95 + rnd() * 35},${24 + rnd() * 14}%,${17 + rnd() * 16}%,.6)`;
      g.beginPath(); g.arc(rnd() * size, rnd() * size, 1 + rnd() * 3, 0, 7); g.fill();
    }
    // El Cap Meadow, and more of them along the river
    for (const [x, z, w, d] of [[300, 5400, 1900, 750], [-3600, 6500, 1300, 600], [4700, 5600, 1500, 620], [8600, 6900, 1700, 700]]) {
      g.fillStyle = "#9aa65c";
      g.beginPath(); g.ellipse(at(x), at(z), (w / WIDE) * size / 2, (d / WIDE) * size / 2, 0.1, 0, 7); g.fill();
    }
    for (const [width, tone] of [[13, "#c9bd98"], [8, "#3f7f8d"]]) {
      g.strokeStyle = tone;
      g.lineWidth = width;
      g.beginPath();
      for (let x = -WIDE; x <= WIDE; x += 200) g.lineTo(at(x), at(river(x)));
      g.stroke();
    }
  }));
  const plain = new THREE.Mesh(new THREE.CircleGeometry(WIDE, 72), new THREE.MeshLambertMaterial({ map: ground }));
  plain.rotation.x = -Math.PI / 2;
  plain.position.y = -6;
  valley.add(plain);
  // The ground near the wall is seen from close by
  const near = makeTexture(makeCanvas(512, 512, (g, size) => {
    g.fillStyle = "#7f8f56";
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 5200; i++) {
      const stony = rnd() < 0.3;
      g.fillStyle = stony ? `hsla(${35 + rnd() * 15},14%,${50 + rnd() * 26}%,.6)` : `hsla(${68 + rnd() * 34},32%,${30 + rnd() * 24}%,.5)`;
      g.beginPath(); g.ellipse(rnd() * size, rnd() * size, 2 + rnd() * 6, 1.5 + rnd() * 3, rnd() * 3, 0, 7); g.fill();
    }
  }), true);
  near.repeat.set(26, 26);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 1900, 72), catchShadow(new THREE.MeshLambertMaterial({ map: near })));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = "ground";
  valley.add(floor);

  // Boulders and grass at the foot of the wall, but not where she starts and lands
  const boulder = makeShape([{ a: [0, 0, 0], ra: 20, squash: [1.2, 0.85, 1] }, { box: [9, 4, 5], size: [10, 9, 8] }, { a: [-10, -2, 6], ra: 12 }], { step: 4.4, blend: 3, ripple: (x, y, z) => Math.abs(wobble(x * 0.28, y * 0.28, z * 0.28)) * 3, paint: holdPaint("#cfc8ba", "#8f8a80", 0.3) });
  const foot = (count, wide, most, size, deep = 0) => Array.from({ length: count }, () => {
    let a, d;
    do { a = (rnd() * 2 - 1) * 1.15; d = R + 40 + Math.pow(rnd(), 1.5) * wide; } while (Math.abs(a * R) < 480 && d < R + most);
    const k = size * (0.6 + rnd() * 0.8);
    return [Math.sin(a) * d, deep, Math.cos(a) * d, k];
  });
  plant(valley, boulder, new THREE.MeshLambertMaterial({ vertexColors: true }), foot(150, 420, 700, 1.7), () => colour.setHSL(0.1, 0.1, 0.85 + rnd() * 0.15));
  plant(valley, getTuft(), grassMaterial, foot(1500, 900, 60, 42, -2).filter(([x, , z]) => Math.abs(x) > 90 || z > R + 230), () => colour.setHSL(0.19 + rnd() * 0.05, 0.3, 0.75 + rnd() * 0.2));
  // The forest
  const trees = [];
  for (let i = 0; i < 6000 && trees.length < 900; i++) {
    const x = (rnd() * 2 - 1) * 9500, z = -2500 + Math.pow(rnd(), 1.2) * 12000, d = Math.hypot(x, z), tall = 330 + rnd() * 330;
    if (d < R + 420 || (Math.abs(x) < 1100 && z < R + 1900) || Math.abs(z - river(x)) < 300 || (z > 4500 && bumps(x / 1500, z / 900) > 0.15) || (z < 700 && Math.abs(x) < R + 500)) continue;
    trees.push([x, -8, z, tall]);
  }
  plant(valley, pine, pineMaterial, trees, greens);

  // The walls of the valley on both sides, and Half Dome at its end, to the right
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true }), PALE = new THREE.Color("#b3b4b2"), DARK = new THREE.Color("#7f8890"), WOOD = new THREE.Color("#5f7a5c");
  const ring = [], ringTone = [], ringIndex = [], STEPS = 360, LEVELS = [0, 0.22, 0.3, 0.85, 1, 1.06];
  for (let i = 0; i <= STEPS; i++) {
    const a = (i / STEPS) * Math.PI * 2, tall = 2300 + bumps(Math.sin(a) * 5 + 9, Math.cos(a) * 5) * 900 + bumps(Math.sin(a) * 17, Math.cos(a) * 17 + 4) * 380;
    LEVELS.forEach((l, k) => {
      const d = 9300 + [0, 420, 520, 720, 900, 1900][k] + bumps(Math.sin(a) * 26, Math.cos(a) * 26 + k * 0.5) * 210, steep = k === 2 || k === 3;
      ring.push(Math.sin(a) * d, tall * l - 40, Math.cos(a) * d);
      colour.copy(steep ? PALE : WOOD).lerp(DARK, clamp(0.35 + bumps(a * 60, l * 6) * 0.5, 0, 1) * (steep ? 0.9 : 0.4));
      ringTone.push(colour.r, colour.g, colour.b);
      if (i < STEPS && k < LEVELS.length - 1) { const q = i * LEVELS.length + k, s = q + LEVELS.length; ringIndex.push(q, q + 1, s, s, q + 1, s + 1); }
    });
  }
  const walls = meshData(ring, ring, null, ringTone, ringIndex);
  walls.computeVertexNormals();
  stone.side = THREE.DoubleSide;
  valley.add(new THREE.Mesh(walls, stone));
  const dome = new THREE.SphereGeometry(1, 96, 64), at = dome.attributes.position, tone = [];
  for (let i = 0; i < at.count; i++) {
    let x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    const cut = x < -0.2, low = 1 + 0.75 * smooth((0.45 - y) / 0.9);   // the flat side, where half of it is missing. Below the dome the mountain is wider
    if (cut) x = -0.2 + (x + 0.2) * 0.12 + bumps(z * 7, y * 5) * 0.025;
    else { const rough = 1 + bumps(z * 4 + 3, y * 4) * 0.07; x *= rough; z *= rough; }
    at.setXYZ(i, x * 1500 * low, y * 2000 + 1900, z * 1050 * low);
    colour.copy(PALE).lerp(DARK, clamp((cut ? 0.55 : 0.05) + bumps(z * 16, y * 2.5) * 0.45, 0, 1)).lerp(WOOD, smooth((-0.1 - y) * 3) * 0.8);
    tone.push(colour.r, colour.g, colour.b);
  }
  dome.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
  dome.computeVertexNormals();
  const half = new THREE.Mesh(dome, stone);
  half.position.set(8800, 0, -500);
  half.rotation.y = -0.75;
  valley.add(half);
  return capLand;
}

// The valley sinks as she climbs. More and more slowly, because the camera cannot see as far as it really is
function updateCap() {
  buildWalls();
  valley.position.y = view.h - CAP.drop * (1 - Math.exp(-Math.max(0, view.h) / CAP.drop));
}
