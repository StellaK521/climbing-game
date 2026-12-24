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
  { name: "Sous le Toit", grade: "5.11c", to: 628, ledge: { name: "Sous le Toit", wide: 210 }, make(r) { r.face(8, { kind: "flake", lean: 5 }); r.mantle(); r.face(8, { kind: "flake", lean: -5 }); r.crack(6, { wide: 0.7, corner: -1 }); r.face(4, { kind: "edge" }); r.roof(24); r.face(4, { kind: "crimp" }); r.rest({ kind: "edge" }); } },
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
    rows = [];
    for (const f of features) for (let k = Math.max(0, Math.floor(f.low / ROW)); k <= Math.floor(f.high / ROW); k++) (rows[k] ||= []).push(f);
    // The holds sit on the rock, wherever it stands out
    for (const p of pitches) for (const q of p.points) if (["small", "big"].includes(q.kind)) q.rad = Math.max(R - 80, radius(q.a, q.h) + 6);
  }

  function planPitch(pitch, n, from) {
    const rnd = makeRandom(n * 131 + 7), between = (lo, hi) => mix(lo, hi, rnd()), goal = pitch.to * PX;
    const points = [], cracks = [], juts = [], ways = [];   // ways: the middle of the route, where no other holds go
    let cur = null, side = rnd() < 0.5 ? -1 : 1, x = from.x, h = from.h + 118;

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
      face(metres, { kind = "hold", lean = 0 } = {}) {
        const top = h + metres * PX, count = Math.max(1, Math.round((top - h) / CAP_HOLDS[kind].up)), up = (top - h) / count, middle = x, low = h;
        for (let i = 1; i <= count; i++) {
          side = -side;
          // Two moves to the same side now and then, so that it is not a ladder
          if (rnd() < 0.22) side = -side;
          const go = i / count, px = middle + ((top - low) / PX) * lean * go + side * between(9, 23);
          const p = step(put(kind, clamp(px, x - 60, x + 60), low + up * i + (i < count ? between(-4, 4) : 0)));
          if (kind !== "crimp" && rnd() < 0.5) ways.push({ x: p.a * R + (rnd() < 0.5 ? -1 : 1) * between(62, 100), h: p.h + between(-26, 26), kind });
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
      mantle() {
        const jut = planJut(x / R, h + 60, (kind, a, y) => put("jug", a * R, y), points);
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

    // A few more holds beside the way, where there is room
    for (const w of ways) {
      const a = w.x / R, clear = w.h > from.h + 165 && w.h < y - 40 && !points.some((p) => p.kind !== "platform" && barkDistance(p, a, w.h) < 58) && !nearJut(juts, a, w.h, 40) &&
        !cracks.some((c) => w.h > c.from - 20 && w.h < c.to + 30 && Math.abs(turnBetween(c.path(w.h), a)) * R < 62) && !(from.deck && w.h < from.deck.h + 150 && coveredBy(from.deck, a, 0.2));
      if (clear) put(w.kind, w.x, w.h, { extra: true });
    }
    return { pitch, n, route, points, cracks, juts, platform, deck, from: from.h, to: y, end: { x: near + s * wide * leave, h: y, deck } };
  }

  // ---------- The shape of the wall ----------

  function radius(a, h) {
    const x = a * R;
    let r = R - 7 + bumps(x / 430, h / 560) * 13 + bumps(x / 120 + 40, h / 190) * 5 + bumps(x / 31, h / 37) * 1.3;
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
    return clamp(r, R - 82, R + 27);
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
    const { pitch, n, route, points, cracks, juts, platform, deck, from, to } = pitches[tree.pitch++], { rnd } = tree;
    if (pitch.ledge && pitch.ledge.name && !deck.top) planChest(deck, [0.4, 0.5, 0.6].map((t) => mix(deck.lo, deck.hi, t)));
    const coins = [];
    for (const p of points) {
      if (p.kind === "jam") { if (p.up && p.down && rnd() < 0.16) coins.push({ a: p.a, h: p.h + 20, rad: R + 34 }); }
      else if (p.kind !== "platform" && p.kind !== "jut" && rnd() < 0.3) coins.push({ a: p.a, h: p.h + 26, rad: R + 34 });
    }
    for (const t of [0.3, 0.5, 0.7]) coins.push({ a: mix(deck.lo, deck.hi, t), h: deck.h + 112, rad: R + 50, near: true });
    tree.last = platform;
    points.sort((p, q) => p.h - q.h);
    return { from, to, n, route, points, coins, platforms: [deck], goats: [], cracks, juts, branches: [], vines: [], ladders: [], spikes: [] };
  }

  // Energy bars are on the way up, about every 11 metres, but not close to a ledge
  function snacks(section) {
    const list = [];
    let far = 0, before = null;   // how far she climbed since the last one. Down and to the side count too
    for (const p of section.route) {
      if (before) far += Math.hypot(turnBetween(before.a, p.a) * R, p.h - before.h);
      before = p;
      if (!["small", "big"].includes(p.kind) || p.under || far < SETTINGS.capSnackEvery * PX || nearRest(p)) continue;
      list.push({ at: p, eaten: false });
      far = 0;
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
  return { plan, snacks, radius, lean, heartAt, hard, pitchAt, draw, get pitches() { return pitches; }, ready: () => rows || build() };
})();

// ---------- The rock ----------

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
  const rock = new THREE.MeshStandardMaterial({ map: picture, normalMap: facing, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.88, vertexColors: true });
  rock.onBeforeCompile = seeThrough;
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
  capParts = { rock, shapes, small: shapes.edge, big: shapes.jug };
  return capParts;
}

// The colour laid over the granite: gold and grey areas, black streaks where water runs down, and the dark rock of the
// "North America" part to the right of the route
function capTint(a, h, radius, out) {
  const x = a * R, deep = clamp((radius - R + 60) / 78, 0, 1), light = mix(0.7, 1.3, Math.sqrt(deep));
  const gold = smooth(bumps(x / 520 + 9, h / 1500) * 1.3 + 0.45), streak = smooth((bumps(x / 34 + bumps(x / 300, h / 900) * 1.4, h / 2600 + 5) + bumps(x / 210 + 3, h / 1700) * 0.7 - 0.5) * 2.6);
  const dark = smooth((bumps(x / 330 + 2, h / 480 + 4) + bumps(x / 90, h / 120) * 0.35 - 0.55 + smooth((x - 480) / 400) * smooth(1 - Math.abs(h - 19500) / 4200) * 0.95) * 4) * 0.42;
  const p = onCap() && cap.pitchAt(h), wet = p && p.wet ? smooth(1 - Math.abs(x - capWet(h)) / 120) * 0.6 : 0;
  const all = light * (1 - streak * 0.42) * (1 - dark) * (1 - wet) * (1 - 0.14 * smooth(cap.heartAt(x, h) * 4));
  out.push(all * mix(0.95, 1.08, gold), all * mix(0.97, 0.98, gold), all * mix(1.02, 0.84, gold));
}
// Where water runs down on the wet pitch: over the middle of its cracks
function capWet(h) {
  const p = cap.pitches && cap.pitches.find((q) => h < q.to), c = p && p.cracks.reduce((best, d) => (!best || Math.abs((d.from + d.to) / 2 - h) < Math.abs((best.from + best.to) / 2 - h) ? d : best), null);
  return c ? c.path(clamp(h, c.from, c.to)) * R : 1e5;
}

// A piece of the wall. "sink" says how far each spot is pushed in
function capSheet(from, to, xs, up, sink) {
  const pos = [], normal = [], uv = [], colour = [], index = [], wide = xs.length, spots = [], out = [], n = V(), rise = V();
  for (let j = -1; j <= up + 1; j++) for (const x of xs) {
    const h = mix(from, to, j / up), r = cap.radius(x / R, h) - capBend(x / R);
    out.push(r);
    spots.push(place(x / R, r, h));
  }
  for (let j = 0; j <= up; j++) for (let i = 0; i < wide; i++) {
    const at = (j + 1) * wide + i, h = mix(from, to, j / up), a = xs[i] / R;
    n.subVectors(spots[at + (i < wide - 1 ? 1 : 0)], spots[at - (i ? 1 : 0)]).cross(rise.subVectors(spots[at + wide], spots[at - wide])).normalize();
    const p = place(a, out[at] - sink(xs[i], h), h);
    pos.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    uv.push((a / (Math.PI * 2) + 0.5) * rockTurns(), h / 330);
    capTint(a, h, out[at], colour);
    if (i < wide - 1 && j < up) { const k = j * wide + i, l = k + wide; index.push(k, k + 1, l, k + 1, l + 1, l); }
  }
  return meshData(pos, normal, uv, colour, index);
}
// On both sides the wall bends back, and that is where it ends
const capBend = (a) => 1500 * Math.pow(smooth((Math.abs(a) - CAP.end) / 0.42), 1.5);

const CAP_COLUMNS = Array.from({ length: 301 }, (_, i) => mix(...CAP.fine, i / 300));
function makeCapWall(from, to, cracks) {
  const [low, high] = CAP.fine;
  // Its sides go under the big, simple wall
  return capSheet(from, to, CAP_COLUMNS, Math.max(2, Math.ceil((to - from) / 11)), (x, h) => pushedIn(cracks, x / R, h) + 75 * smooth(1 - Math.min(x - low, high - x) / 90));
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
  const whole = new THREE.Mesh(capSheet(-80, CAP.tall, xs, 300, (x) => 48 * smooth(Math.min(x - low, high - x) / 120)), rock);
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
  valley.position.y = view.h - CAP.drop * (1 - Math.exp(-Math.max(0, view.h) / CAP.drop));
}
