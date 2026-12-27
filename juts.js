// Things that jut out, with nothing to grab above them: a thick branch on the tree, a rock on the cliffs, a block of ice
// on the mountain. There are only a few of them. She hangs from the edge and mantles over it, by herself, or on a phone
// with a swipe up: she pulls her chest up to it, turns her hands over and pushes, puts a foot up beside her hand, and
// stands on top with a hand on the next hold. game.mode is "press" while she does this. Getting onto a platform is in
// mantle.js.
//
// Each of them is a "jut". tree.points has two places for it: the edge, which is of the kind "jut", and "over", the
// hold above it that she ends up at when she stands on top. She goes from one to the other by herself.

const JUT = {
  over: 170,       // how far the hold is above it
  overPick: 196,   // and on the mountain, where she holds an ice pick below it
  stand: 126,      // how high her chest is when she stands on top
  thick: 40,       // how far down it goes, more or less. Nothing else is planned there
  room: 150,       // and nothing up to here above it, because that is where she stands up
};
const hasJuts = () => !onGym();
const holdOver = () => (onSnow() ? JUT.overPick : JUT.over);
const jutHalf = () => (onRock() ? 60 : 50);   // half as wide as the part that she can hang from

// ---------- Planning ----------

// A small chest on top, on the left (-1) or the right (1)
const chestOnJut = (jut, side) => ({ a: jut.a + (side * 37) / R, rad: jut.out - 16, h: jut.h - 1, size: 0.7, loose: true });

// The edge of a jut and the hold above it. "addHold" is the one of the tree or the cliff.
function planJut(a, h, addHold, points) {
  const rock = Math.max(...[-20, 0, 20].map((x) => trunkRadius(a + x / R, h - 6))), half = jutHalf();
  // It is a "ledge" too, so everything that looks out for ledges in the way knows what to do with it
  const jut = { ledge: true, a, h, half, lo: a - half / R, hi: a + half / R, out: rock + 41, seed: Math.floor(Math.abs(Math.sin(h * 12.9 + a * 78.2)) * 1e6) };
  const lip = { kind: "jut", a, h: h - 2, rad: jut.out, camA: a, r: 21, jut };
  points.push(lip);
  lip.over = addHold("big", a, h + holdOver());
  lip.over.under = jut;
  jut.lip = lip;
  return jut;
}

// Is this spot too close to one of them for something else?
const nearJut = (juts, a, h, space = 28) => juts.some((j) => h > j.h - JUT.thick - 6 && h < j.h + JUT.room && Math.abs(turnBetween(j.a, a)) * R < j.half + Math.max(18, space - 10));

// Is there nothing in the way of a new one? "taken" says if a spot is not free
const jutFits = (a, h, taken) => [-1, 0, 1].every((s) => [-44, 0, 60, 120, holdOver() + 30].every((up) => !taken(a + (s * (jutHalf() + 12)) / R, h + up)));

// From what height the route gets one of these, on its way between two platforms. Often it gets none.
function jutHeight(rnd, from, next) {
  return hasJuts() && rnd() < SETTINGS.jutsOnTheWay ? from + 190 + rnd() * 0.5 * (next - from) : Infinity;
}

// The next step of the route is one of these, if there is room for it above "cur". Gives back the jut or null.
function jutAbove(cur, { rnd, room, addHold, points, taken }) {
  if (!hasJuts() || (cur.kind !== "small" && cur.kind !== "big") || room < holdOver() + 130) return null;
  const a = cur.a + mix(-14, 14, rnd()) / R, far = (h) => moveDistance(cur, { a, h, rad: R, camA: a }) > SETTINGS.reachDistance - 8;
  let h = cur.h + mix(58, 66, rnd());
  while (far(h) && h > cur.h + 48) h -= 3;
  return !far(h) && jutFits(a, h, taken) ? planJut(a, h, addHold, points) : null;
}

// Now and then one more somewhere around the tree or the cliff, with a hold under it to get there from. A race has more of them, for their chests
function jutsAround({ rnd, from, to, free, addHold, points, juts, note = (p) => p }) {
  if (!hasJuts() || rnd() >= SETTINGS.jutsAround) return;
  let more = race.on ? SETTINGS.raceBranches : 1;
  // In a race the chests on the platform below can be trampolines, so it stays free above those
  const jumps = race.on && tree.last.deck ? chestsOn(tree.last.deck) : [];
  for (let tries = 0; tries < 500; tries++) {
    const a = rnd() * Math.PI * 2, h = mix(from + 240, to - 270, rnd());
    if (h > to - 270 || jumps.some((c) => Math.abs(turnBetween(c.a, a)) * R < jutHalf() + 60) || !free(a, h - 60, 50) || juts.some((j) => Math.abs(j.h - h) < (race.on ? 280 : 330) && Math.abs(turnBetween(j.a, a)) * R < 300) || !jutFits(a, h, (b, y) => !free(b, y, 46))) continue;
    const jut = planJut(a, h, addHold, points);
    jut.lip.extra = jut.lip.over.extra = true;
    note(jut.lip);
    note(jut.lip.over);
    note(addHold("small", a, h - 60)).extra = true;
    juts.push(jut);
    if (!--more) return;
  }
}

// ---------- 3D shapes ----------

// A block of rock that grows out of the wall. Its flat sides are few, so it is quick to draw.
function rockJut(j) {
  const rnd = makeRandom(j.seed), STEPS = 12, wide = j.half + 26, rings = [], middle = V(), rough = (n) => (rnd() * 2 - 1) * n;
  for (let i = 0; i <= STEPS; i++) {
    const u = (i / STEPS) * 2 - 1, a = j.a + (u * wide) / R, wall = cliffRadius(a, j.h - 10) - 12;
    const end = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 5))), out = mix(wall, j.out, end), low = mix(0.45, 1, end), calm = Math.abs(u) < 0.5 ? 0.35 : 1;
    const deep = out - wall, inner = cliffRadius(a, j.h + 8) - 10;
    rings.push([
      [Math.min(inner, out), 3 * (1 - end)], [out - deep * 0.4, rough(1.2) - 6 * (1 - end)], [out - 3, -1 - 9 * (1 - end)], [out + 2 + rough(2.5) * calm, -9 * low - 5 * (1 - end)],
      [out - 2 + rough(5), -22 * low + rough(3)], [out - deep * 0.42 + rough(5), -36 * low + rough(5)], [Math.min(cliffRadius(a, j.h - 60) - 8, out), -62 * low + rough(8)],
    ].map(([rad, y]) => ({ p: place(a, rad, j.h + y), y, u })));
  }
  const pos = [], colour = [], uv = [], normal = [], n = V(), e = V();
  const face = (p, q, r) => {
    n.subVectors(q.p, p.p).cross(e.subVectors(r.p, p.p)).normalize();
    const shade = 0.86 + rnd() * 0.24;
    for (const c of [p, q, r]) {
      pos.push(c.p.x, c.p.y, c.p.z);
      normal.push(n.x, n.y, n.z);
      uv.push((c.p.x + c.p.z) / 200, (c.p.y + c.p.z * 0.6) / 200);
      const chalk = jutChalk(c.y, c.u, n.y) * 0.85, top = n.y > 0.6 ? 1.75 : n.y < -0.3 ? 1.3 : 1.9;   // paler than the wall, so it is easy to see
      colour.push(...[1.12, 0.96, 0.78].map((v) => mix(v * top * shade, 3, chalk)));
    }
  };
  for (let i = 0; i < STEPS; i++) for (let k = 0; k < rings[0].length - 1; k++) {
    const [p, q, r, s] = [rings[i][k], rings[i][k + 1], rings[i + 1][k], rings[i + 1][k + 1]];
    face(p, q, r);
    face(r, q, s);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", pos, 3], ["normal", normal, 3], ["uv", uv, 2], ["color", colour, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return g;
}
// White from all the hands before hers, on the edge where you grab it
const jutChalk = (y, u, up) => smooth((0.42 - Math.abs(u)) / 0.2) * smooth((y + 24) / 14) * (up > -0.3 ? 1 : 0);

// All of them on one section together, which is quicker to draw
function joinShapes(shapes) {
  const g = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv", "color"]) g.setAttribute(name, new THREE.Float32BufferAttribute(shapes.flatMap((s) => Array.from(s.attributes[name].array)), shapes[0].attributes[name].itemSize));
  return g;
}
// Ice that grew out of the wall like the long sheets did, with snow on top, folds down its front, and icicles that
// are part of it along the lower edge
function iceJut(j) {
  const rnd = makeRandom(j.seed), WIDE = 44, wide = j.half + 24, pos = [], uv = [], colour = [], index = [], c = new THREE.Color();
  const DEEP = new THREE.Color("#4aa3d2"), LIGHT = new THREE.Color("#c4eafa"), SNOW = new THREE.Color("#ffffff");
  const long = Array.from({ length: WIDE + 1 }, (_, i) => (i % 4 === 2 ? 0.35 + rnd() * 0.75 : i % 4 ? 0.12 : 0));   // the icicles
  let rows = 0;
  for (let i = 0; i <= WIDE; i++) {
    const u = (i / WIDE) * 2 - 1, a = j.a + (u * wide) / R, wall = cliffRadius(a, j.h - 10) - 12, inner = cliffRadius(a, j.h + 8) - 10;
    const end = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 4)), 0.6), out = mix(wall, j.out, end), deep = out - wall, fold = (Math.abs(Math.sin(u * 13 + j.seed)) * 3.4 + Math.abs(Math.sin(u * 29)) * 1.3) * end, drip = long[i] * end;
    const round = -11 * (1 - end), soft = bumps(u * 4, j.seed % 97) * 1.6;
    const column = [
      [Math.min(inner, out), 4], [out - deep * 0.55, 2 + soft], [out - 15 * end, 1.5 + soft], [out - 5 * end, 0], [out + fold * 0.4, -5], [out + fold, -12], [out - 3 * end + fold, -20 - drip * 6],
      [out - 8 * end + fold * 0.3, -27 - drip * 32], [out - 13 * end, -26 - drip * 8], [out - deep * 0.55, -36 * end - 6], [Math.min(cliffRadius(a, j.h - 58) - 8, out), -58 * end - 6],
    ];
    rows = column.length;
    column.forEach(([rad, y], k) => {
      const p = place(a, rad, j.h + y + round);
      pos.push(p.x, p.y, p.z);
      uv.push((u * wide) / 128 + (j.seed % 13) * 0.17, (k < 4 ? -rad : y) / 256);
      c.copy(DEEP).lerp(LIGHT, clamp((k > 7 ? 0.05 : 0.3) + fold / 7 + (k === 7 ? 0.4 : 0), 0, 1)).lerp(SNOW, [1, 1, 1, 1, 0.75, 0.12][k] || 0);
      colour.push(c.r, c.g, c.b);
      if (i < WIDE && k < column.length - 1) { const at = i * column.length + k, next = at + column.length; index.push(at, at + 1, next, next, at + 1, next + 1); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

// A branch that comes out of the trunk beside her, bends across in front of it, and grows on to the other side
function addJutBranch(j, add, leaves, rnd) {
  const s = j.seed % 2 ? 1 : -1, START = 35, END = 10;
  const spots = [[-0.62, -66, -36], [-0.46, -20, -13], [-0.24, 0, 0], [0, 0, 0], [0.22, 3, 0], [0.42, 20, 6], [0.62, 54, 26], [0.78, 92, 58]];
  const centre = j.out - 25;
  const points = spots.map(([a, out, up], i) => place(j.a + s * a, centre + out, j.h + up - mix(START, END, Math.pow(i / 7, 0.75))));
  const shape = makeTube(points, START, END, 30, 12, 4), { position, normal, color } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = Math.atan2(position.getX(i) - axisX(j.h), position.getZ(i) - axisZ(j.h)), chalk = 1.5 * smooth((30 - Math.abs(turnBetween(j.a, a)) * R) / 16) * smooth(normal.getY(i) * 1.4 + 0.1);
    color.setXYZ(i, ...[0, 1, 2].map((k) => color.getComponent(i, k) + chalk));
  }
  add(shape, barkMaterial, true);
  const end = points[7], from = points[6], up = from.clone().add(V(0, 62, 0)).add(end.clone().sub(from).multiplyScalar(0.3));
  add(makeTube([from, from.clone().lerp(up, 0.5).add(V(4, -6, 3)), up], 8, 2, 8, 6), barkMaterial, true);
  for (const p of [end, up]) leafBunch(leaves, p.clone().add(V(0, 8, 0)), 36 + rnd() * 10, 20, rnd, 0.24);
}

// ---------- Climbing ----------

// How she moves, from hanging to standing. Each row: the time, how high her chest is above the edge, how far it is in
// front of it, and how far her hips stick out. The last row is where she stands, and is worked out in pressUp().
const PRESS = [
  [0, -71, 21, 0.06], [0.2, -14, 25, 0.12], [0.32, 14, 22, 0.35], [0.5, 57, 9, 0.62], [0.6, 62, 7, 0.66], [0.74, 76, 1, 0.5], [1, 0, 0, 0.06],
];
const PRESS_UP = 0.52, PRESS_DOWN = 0.66;   // when the first foot goes up to the edge. From then on she cannot sink back
const _lip = V(), _top = V();

// Hangs from the edge, with nothing else going on
const onLip = () => game.mode === "hold" && game.at.kind === "jut" && game.swing <= 0 && !game.aim;

// The middle of the edge, as seen from the camera's side
function lipSpot(j, out) {
  const s = flat(j.lip);
  return out.set(s.x, j.h, s.z);
}
// Where a hand holds on to the edge while she hangs. With an ice pick it is lower, and the point is in the top.
function lipGrip(j, i, out) {
  lipSpot(j, out);
  out.x += i ? 17 : -17;
  return usesPick(j.lip) ? out.add(_t.set(0, 5 - PICK.up, PICK.out - 9)) : out.add(_t.set(0, 4, -4));
}
// And where it pushes down on the top
function lipPush(j, i, out) {
  lipSpot(j, out);
  out.x += i ? 20 : -20;
  return out.add(icePicks.shown() ? _t.set(0, 13, -3) : _t.set(0, 4, -9));
}

// Both hands on the edge, and her feet on the wall below it if they can reach
function jutHang(dt) {
  const { chest, hands } = body, { jut, over } = game.at;
  lipSpot(jut, _lip);
  const tired = game.holdLeft < 0.3 ? Math.sin(view.time * 50) * 1.8 * (1 - game.holdLeft / 0.3) : 0;
  hangPoint(game.at, Math.max(38, Math.min(HANG, game.at.h - pickLow(game.at) - floorUnder(game.at) - 112)), _hang);
  _hang.x += tired + shiver() + Math.sin(view.time * 1.1) * 1.5;
  _hang.y += Math.sin(view.time * 2.1) * 1.1;
  spring(chest, _hang, 80, 13, dt);
  hipsFollow(dt, 0);
  hands.forEach((w, i) => {
    lipGrip(jut, i, _grip);
    // The hand that comes from the hold below goes around the edge, not through it
    if (w.p.y < jut.h - 12 && !usesPick(game.at)) _grip.z += Math.min(16, (jut.h - w.p.y) * 0.4);
    i === leadHand() ? glide(w, _grip, 34, dt) : follow(w, _grip, 13, dt);
  });
  if (jut.big) roofFeet(dt); else lipFeet(dt);
}
// Under the big roof there is nothing for her feet. They swing, and then one of them goes up and hooks onto the edge
function roofFeet(dt) {
  const hips = body.hips.p, up = smooth((game.hung - 0.75) / 0.6);
  body.feet.forEach((f, i) => {
    const s = i ? 1 : -1;
    f.place = f.step = null;
    f.up = 0;
    _w.set(hips.x + s * 9, hips.y - LEG * (i ? 1.85 : 1.72), hips.z + Math.sin(view.time * 4.2 + i * 0.7) * 16 * (1 - up * 0.5));
    if (!i) _w.lerp(_foot.set(_lip.x - 44, _lip.y + 4, _lip.z + 4), up);
    spring(f, _w, 90, 11, dt);
  });
}

function lipFeet(dt) {
  const hips = body.hips.p, floor = floorUnder(game.at), spotFor = (i) => barkPlace(hips.x + (i ? 19 : -19), Math.max(hips.y - (i ? 40 : 52), floor + 8));
  const reach = (p, i) => Math.hypot(footPoint(p, _foot).x - hips.x - (i ? 9 : -9), _foot.y - hips.y, _foot.z - hips.z);
  const wall = [0, 1].every((i) => reach(spotFor(i), i) < LEG * 1.9);   // else both of them hang
  body.feet.forEach((f, i) => {
    const s = i ? 1 : -1, other = body.feet[1 - i];
    f.up = 0;
    if (!wall && !f.step) f.place = null;
    else if (!f.place || (!f.step && (reach(f.place, i) > LEG * 1.95 || hips.y - _foot.y < 26))) {
      f.place = other.step ? null : spotFor(i);
      f.step = f.place ? { t: 0, from: f.p.clone() } : null;
    }
    if (!f.place) {   // too far away: it hangs
      spring(f, _w.set(hips.x + s * 10, hips.y - LEG * (i ? 1.8 : 1.68), hips.z + 3 + Math.sin(view.time * 1.7 + i) * 4), 62, 5, dt);
      f.p.z = Math.max(f.p.z, barkZ(f.p.x, f.p.y) + 9);
      return;
    }
    footPoint(f.place, _foot);
    if (f.step) {
      f.step.t = Math.min(1, f.step.t + dt * 3.8);
      const t = smooth(f.step.t);
      f.p.lerpVectors(f.step.from, _foot, t);
      f.p.z += Math.sin(t * Math.PI) * 13;
      if (f.step.t >= 1) { f.step = null; sound.step(); }
    } else f.p.copy(_foot);
    f.v.set(0, 0, 0);
  });
}

function pressUp(dt) {
  const { move } = game, { t } = move, { over, jut } = move.from, { chest, hips, hands, feet } = body;
  lipSpot(jut, _lip);
  hangPoint(over, Math.max(38, Math.min(HANG, over.h - pickLow(over) - jut.h - JUT.stand)), _top);
  _top.x += (move.hand ? -1 : 1) * 4;
  // Between two rows of the table, without a stop at each of them
  const last = PRESS.length - 1, k = Math.min(last - 1, PRESS.findIndex((row, i) => i < last && t <= PRESS[i + 1][0])), part = (t - PRESS[k][0]) / (PRESS[k + 1][0] - PRESS[k][0]);
  const row = (i, n) => { i = clamp(i, 0, last); return i === last ? [1, _top.y - _lip.y, _top.z - _lip.z, PRESS[last][3]][n] : PRESS[i][n] - (n === 1 && i === 0 ? pickLow(move.from) : 0); };
  const at = (n) => {
    const slope = (i) => (i <= 0 || i >= last ? 0 : (row(i + 1, n) - row(i - 1, n)) / (row(i + 1, 0) - row(i - 1, 0)));
    const long = row(k + 1, 0) - row(k, 0), p2 = part * part, p3 = p2 * part;
    return (2 * p3 - 3 * p2 + 1) * row(k, n) + (p3 - 2 * p2 + part) * long * slope(k) + (3 * p2 - 2 * p3) * row(k + 1, n) + (p3 - p2) * long * slope(k + 1);
  };
  const s = move.hand ? 1 : -1, over1 = smooth((t - 0.5) / 0.22) * (1 - smooth((t - 0.76) / 0.2));   // her weight goes over the foot that is up
  _hang.set(mix(_lip.x, _top.x, smooth((t - 0.7) / 0.3)) - s * 7 * over1, _lip.y + at(1), _lip.z + at(2));
  // She starts from wherever she was hanging
  if (!move.start) move.start = chest.p.clone().sub(_hang);
  _hang.addScaledVector(move.start, 1 - smooth(t / 0.24));
  _t.copy(chest.p);
  chest.p.lerp(_hang, 1 - Math.exp(-30 * dt));
  chest.v.subVectors(chest.p, _t).divideScalar(dt).clampLength(0, 200);
  const lean = at(3);
  _w.set(chest.p.x + s * 5 * over1, chest.p.y - 44 * Math.cos(lean), chest.p.z + 44 * Math.sin(lean));
  _t.copy(hips.p);
  hips.p.lerp(_w, 1 - Math.exp(-mix(9, 26, smooth(t / 0.2)) * dt));
  hips.v.subVectors(hips.p, _t).divideScalar(dt).clampLength(0, 200);
  stayLong();

  // Hands: around the edge, then turned over one after the other to push down, and up to the hold at the end
  hands.forEach((w, i) => {
    const first = i === move.hand, turn = smooth((t - (first ? 0.17 : 0.23)) / 0.13), leave = smooth((t - (first ? 0.72 : 0.86)) / 0.2);
    lipGrip(jut, i, _grip).lerp(lipPush(jut, i, _aim), turn);
    if (icePicks.shown()) { _grip.y += Math.sin(turn * Math.PI) * 13; _grip.z += Math.sin(turn * Math.PI) * 9; }
    w.wantFlat = turn * (1 - smooth(leave * 3));
    if (leave > 0) {
      if (first) gripPoint(over, _aim); else gripPoint(over, _aim).add(_t.set(-s * 13, -5, -3));
      _grip.lerp(_aim, leave);
      _grip.z += Math.sin(leave * Math.PI) * 8;
    }
    glide(w, _grip, 34, dt);
  });

  // Feet: they walk up the wall a little, hang while she pushes, and come up one after the other
  feet.forEach((f, i) => {
    const side = i ? 1 : -1, first = i !== move.hand, go = clamp((t - (first ? PRESS_UP : 0.72)) / (first ? PRESS_DOWN - PRESS_UP : 0.16), 0, 1);
    f.step = null;
    if (go <= 0) {
      f.place = null;
      f.up = f.from = 0;
      const kick = smooth((t - 0.12) / 0.2) * (1 - smooth((t - 0.36) / 0.14)) * (first ? 1 : 0.4);
      _w.set(hips.p.x + side * 10, hips.p.y - LEG * 1.82 + kick * 26, Math.max(hips.p.z - 6 - kick * 12, barkZ(hips.p.x, hips.p.y - 70) + 12));
      spring(f, _w, 110, 12, dt);
      f.p.z = Math.max(f.p.z, barkZ(f.p.x, f.p.y) + 9, f.p.y > jut.h - 60 ? _lip.z + 12 : -Infinity);
      return;
    }
    if (!f.from) f.from = f.p.clone();
    // Up in front of the edge, over it, and down on top. It lands where climbFeet() leaves it afterwards.
    const end = standPlace(jut, side * (first ? 22 : 15)), x = flat(end).x, rise = smooth(go / 0.6), inward = smooth((go - 0.42) / 0.58);
    footPoint(end, _foot);
    const z = first ? mix(Math.max(_foot.z, _lip.z - 14), _foot.z, smooth((t - 0.8) / 0.18)) : _foot.z;
    f.p.set(mix(f.from.x, x + side * 9 * (1 - inward), rise), mix(f.from.y, jut.h + 8, rise) + Math.sin(smooth(go) * Math.PI) * 9, mix(Math.max(f.from.z, _lip.z + 14), z, inward));
    f.up = rise;
    f.v.set(0, 0, 0);
    if (go >= 1 && !f.place) { f.place = end; sound.step(); puff(f.p, 3, { colour: onSnow() ? "#e9f6ff" : "#d9c4a4", size: 9 }); }
  });
}
// The back cannot stretch
function stayLong() {
  const { chest, hips } = body;
  _t.subVectors(hips.p, chest.p);
  const long = _t.length() || 1;
  if (long > 47 || long < 40) hips.p.copy(chest.p).addScaledVector(_t, clamp(long, 40, 47) / long);
}

// A place for a foot on top, under the middle of her. "across" is how far to the side
function standPlace(jut, across) {
  const s = flat(jut.lip), x = s.x + across, m = flat({ a: 0, rad: 0, h: jut.h });
  const z = clamp(barkZ(s.x, jut.h + JUT.stand) + 24, barkZ(x, jut.h + 8) + 9, Math.max(barkZ(x, jut.h + 8) + 9, s.z - 14));
  return { a: view.cam + Math.atan2(x - m.x, z - m.z), h: jut.h + 8, rad: Math.hypot(x - m.x, z - m.z), hold: null, side: 0, top: true };
}
// Standing on top, until she has to go up on her toes or jumps: both feet stay beside each other
const standsOnJut = () => Boolean(game.at.under) && body.hips.p.y - game.at.under.h - 8 < LEG * 1.93 && body.hips.p.y > game.at.under.h + 50;
function jutFeet(dt) {
  const { under } = game.at, hips = body.hips.p, x = flat(under.lip).x;
  body.feet.forEach((f, i) => {
    const s = i ? 1 : -1, off = f.place ? !f.place.top || Math.abs(footPoint(f.place, _foot).x - x - s * 15) > 12 || f.place.h !== under.h + 8 : true, other = body.feet[1 - i];
    if (off && !f.step && !other.step) { f.place = standPlace(under, s * 15); f.step = { t: 0, from: f.p.clone() }; }
    if (!f.place) { spring(f, _w.set(hips.x + s * 12, under.h + 12, hips.z), 60, 9, dt); return; }
    footPoint(f.place, _foot);
    if (f.step) {
      f.step.t = Math.min(1, f.step.t + dt * 4.5);
      const t = smooth(f.step.t);
      f.p.lerpVectors(f.step.from, _foot, t);
      f.p.y += Math.sin(t * Math.PI) * 6;
      if (f.step.t >= 1) { f.step = null; sound.step(); }
    } else f.p.copy(_foot);
    f.v.set(0, 0, 0);
  });
}

// ---------- The rules ----------

// With keys it goes by itself: as soon as both hands are on the edge she goes up and over it.
// On a touch screen she hangs there until you swipe up (see touch.js), every time, and her time on the hold runs as always.
const waitsForSwipe = () => touch.on && touch.swiped !== game.at && !held.has("KeyW") && !held.has("ArrowUp");
function startPress(dt) {
  const { at } = game;
  game.hung = at.over && game.mode === "hold" && game.swing <= 0 ? (game.hung || 0) + dt : 0;
  if (at.over && at.jut.big && game.hung < SETTINGS.capRoofSeconds) return;   // she hangs under the big roof for a moment
  if (!at.over || lasso.holds() || game.mode !== "hold" || game.over || game.aim || game.swing > 0 || waitsForSwipe()) return;
  const there = body.hands.every((w, i) => w.p.distanceTo(lipGrip(at.jut, i, _grip)) < 12);
  if (!there && game.holdLeft > 0.88) return;
  game.move = { to: at.over, from: at, t: 0, hand: 1 - game.hand, caught: true, spot: gripPoint(at.over), dyno: false, seconds: SETTINGS.pressSeconds, handFrom: body.hands[1 - game.hand].p.clone() };
  game.target = null;
  game.mode = "press";
  touch.swiped = null;
}

// Says so above the edge when she has waited until her time is almost up, with two arrows that move up. It goes by
// seconds: barefoot or tired, a part of her time would be too short to read the words. Also while she still swings.
function drawSwipe() {
  if (!SETTINGS.swipeSignMaps.includes(map.id) || game.mode !== "hold" || game.at.kind !== "jut" || game.aim || game.over) return;
  if (game.holdLeft * secondsToHold() > SETTINGS.swipeSign || !waitsForSwipe()) return;
  $("touch-help").classList.add("gone");   // on a small phone it would hide the words
  const s = spotOf(game.at), y = s.y - 62;
  ctx.font = "900 27px 'Roboto Condensed', sans-serif";
  ctx.textAlign = "center";
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.strokeStyle = "#3a2317";
  ctx.lineWidth = 6;
  ctx.strokeText("SWIPE UP", s.x, y);
  ctx.fillStyle = "#fffbe6";
  ctx.fillText("SWIPE UP", s.x, y);
  for (const n of [0, 0.5]) {
    const t = (view.time * 0.9 + n) % 1, top = y - 36 - t * 34;
    ctx.globalAlpha = Math.sin(t * Math.PI);
    for (const [colour, width] of [["#3a2317", 11], ["#fffbe6", 5.5]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(s.x - 17, top + 13); ctx.lineTo(s.x, top); ctx.lineTo(s.x + 17, top + 13); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = "butt";
}
