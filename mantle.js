// Mantling: how she climbs onto a platform. It happens by itself when her hand gets to the edge. She turns to the
// planks or the ledge beside the gap, pulls her chest up to the edge, turns her hands over and pushes until her arms
// are straight, puts a foot up, and stands. game.mode is "mantle" while she does this.
//
// Everything here is measured from the edge: x is to her right, y is up, and z is behind her, away from the platform.

// How she moves, from hanging to standing. Each row: the time, how high her chest is above the edge, how far it is
// behind it, and how far she leans over it. In the last row she stands: see mantlePose().
const MANTLE = [
  [0, -71, 21, 0.06], [0.2, -14, 25, 0.12], [0.32, 14, 22, 0.35], [0.5, 57, 9, 0.62], [0.6, 62, 5, 0.66], [0.76, 84, -8, 0.46], [1, STAND, 0, 0.02],
];
const FOOT_UP = 0.48, FOOT_DOWN = 0.64;   // when the first foot goes up to the edge, and when it is there
const _edge = V(), _stand = V(), _far = V();

// She hangs from the edge until she goes up. With keys that is right away, and so it is on a touch screen, except for
// the first mantle of every climb: that one waits for a swipe up, see waitsForSwipe() in juts.js
function startMantle() {
  const { move } = game;
  if (!move || !move.waits || game.over || waitsForSwipe(move.to)) return;
  move.waits = false;
  if (touch.swiped === move.to) game.mantled = true;   // the way up a ladder ends with a mantle too, but nobody has to swipe there
  touch.swiped = null;
}

// Where the edge is that she climbs over: the end of a ledge, or the first whole plank beside a gap
function edgeAngle(p) {
  if (p.deck.ledge) return p.side > 0 ? p.deck.lo : p.deck.hi;
  const count = Math.round((Math.PI * 2) / PLANK_ANGLE), step = (Math.PI * 2) / count, { gaps } = p.deck;
  for (let k = 0; k < 6; k++) {   // the planks are counted from the first gap, see makePlatform() in models.js
    const n = turnBetween(gaps[0], p.hole) / step, middle = gaps[0] + (p.side > 0 ? Math.floor(n) + 0.5 + k : Math.ceil(n) - 0.5 - k) * step;
    if (gapNear(p.deck, middle) >= GAP) return middle - (p.side * step) / 2;
  }
  return p.hole + p.side * GAP;
}

// Which way she faces: along the platform, but still a little towards the tree or the cliff
const mantleTurn = () => { const { to } = game.move; return edgeAngle(to) - view.cam - to.side * 1.35; };

// From "measured from the edge" to what the camera sees, and back
function edgeSpot(to, out) {
  const s = flat({ a: edgeAngle(to), h: to.h, rad: mix(R + 36, to.rad, 0.5) });
  return out.set(s.x, to.h, s.z);
}
const fromEdge = (v, turn) => v.applyAxisAngle(UP, turn).add(_edge);
const toEdge = (v, turn) => v.sub(_edge).applyAxisAngle(UP, -turn);

// Between two rows of the table, without a stop at each of them
function mantleRow(t, n) {
  const last = MANTLE.length - 1, k = Math.max(0, Math.min(last - 1, MANTLE.findIndex((_, i) => i < last && t <= MANTLE[i + 1][0])));
  const row = (i, m) => (m === 2 && i === last ? _stand.z : MANTLE[i][m]);
  const slope = (i) => (i <= 0 || i >= last ? 0 : (row(i + 1, n) - row(i - 1, n)) / (row(i + 1, 0) - row(i - 1, 0)));
  const long = row(k + 1, 0) - row(k, 0), u = (t - row(k, 0)) / long, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * row(k, n) + (u3 - 2 * u2 + u) * long * slope(k) + (3 * u2 - 2 * u3) * row(k + 1, n) + (u3 - u2) * long * slope(k + 1);
}

function mantlePose(dt) {
  const { move } = game, { t, to } = move, { chest, hips, hands, feet } = body, turn = mantleTurn(), picks = icePicks.shown();
  edgeSpot(to, _edge);
  const s = flat(to), side = move.hand ? 1 : -1;
  toEdge(_stand.set(s.x, to.h, s.z), turn);
  const over = smooth((t - 0.46) / 0.2) * (1 - smooth((t - 0.76) / 0.2));   // her weight goes over the foot that is up

  // She starts from wherever she was hanging
  _hang.set(_stand.x * smooth((t - 0.66) / 0.34) - side * 7 * over, mantleRow(t, 1), mantleRow(t, 2));
  if (!move.off) move.off = toEdge(_far.copy(chest.p), turn).clone().sub(_hang);
  if (move.waits) move.off.multiplyScalar(Math.exp(-3 * dt));   // while she waits she comes to hang straight below the edge
  _hang.addScaledVector(move.off, 1 - smooth(t / 0.28));
  const lean = mantleRow(t, 3);
  _w.set(_hang.x + side * 5 * over, _hang.y - 44 * Math.cos(lean), _hang.z + 44 * Math.sin(lean));
  fromEdge(_hang, turn);
  fromEdge(_w, turn);
  _t.copy(chest.p);
  chest.p.lerp(_hang, 1 - Math.exp(-30 * dt));
  chest.v.subVectors(chest.p, _t).divideScalar(dt).clampLength(0, 200);
  _t.copy(hips.p);
  hips.p.lerp(_w, 1 - Math.exp(-mix(9, 26, smooth(t / 0.2)) * dt));
  hips.v.subVectors(hips.p, _t).divideScalar(dt).clampLength(0, 200);
  // The back cannot stretch
  _t.subVectors(hips.p, chest.p);
  const long = _t.length() || 1;
  if (long > 47 || long < 40) hips.p.copy(chest.p).addScaledVector(_t, clamp(long, 40, 47) / long);

  // Hands: on the edge, then turned over one after the other to push down, and at her sides at the end
  hands.forEach((w, i) => {
    const s = i ? 1 : -1, first = i === move.hand, flatter = smooth((t - (first ? 0.17 : 0.23)) / 0.13), leave = smooth((t - (first ? 0.78 : 0.68)) / 0.2);
    _grip.set(s * 17, picks ? 5 - PICK.up : 4, picks ? PICK.out - 9 : -4).lerp(_aim.set(s * 20, picks ? 13 : 4, picks ? -3 : -9), flatter);
    if (picks) { _grip.y += Math.sin(flatter * Math.PI) * 13; _grip.z += Math.sin(flatter * Math.PI) * 9; }
    w.wantFlat = flatter * (1 - smooth(leave * 2.5));
    fromEdge(_grip, turn);
    if (leave > 0) {
      const down = ARM * armRelaxed() * 1.97;
      _grip.lerp(_aim.set(s * 31, 5 - down, -4).applyAxisAngle(UP, turn).add(chest.p), leave);
    }
    glide(w, _grip, mix(first ? 20 : 9, 34, smooth((t - 0.04) / 0.16)), dt);
  });

  // Feet: they hang and swing a little while she pushes, and come up one after the other
  feet.forEach((f, i) => {
    const s = i ? 1 : -1, first = i !== move.hand, begin = first ? FOOT_UP : 0.68, go = clamp((t - begin) / (first ? FOOT_DOWN - FOOT_UP : 0.17), 0, 1);
    f.step = f.place = null;
    if (go <= 0) {
      f.up = 0;
      f.from = null;
      const kick = smooth((t - 0.1) / 0.2) * (1 - smooth((t - 0.38) / 0.12)) * (first ? 1 : 0.4);
      toEdge(_w.copy(hips.p), turn);
      _w.set(_w.x + s * 10, _w.y - LEG * 1.82 + kick * 24, Math.max(_w.z - 4 - kick * 8, 14));
      spring(f, fromEdge(_w, turn), 110, 12, dt);
      return;
    }
    if (!f.from) f.from = toEdge(f.p.clone(), turn);
    // Up behind the edge, over it, and down on the platform
    const rise = smooth(go / 0.6), inward = smooth((go - 0.38) / 0.62), x = _stand.x + s * FEET_APART;
    f.p.set(mix(f.from.x, x + s * 9 * (1 - inward), rise), mix(f.from.y, 8, rise) + Math.sin(smooth(go) * Math.PI) * 10, mix(Math.max(f.from.z, 14), _stand.z + (first ? -3 : 3), inward));
    fromEdge(f.p, turn);
    f.v.set(0, 0, 0);
    if (go >= 1 && f.up < 1) { sound.step(); puff(f.p, 3, { colour: onSnow() ? "#e9f6ff" : "#d9c4a4", size: 9 }); }
    f.up = go >= 1 ? 1 : Math.min(rise, 0.99);
  });
}

// Every frame, after she has moved: a hand turns over little by little
function easeFlat(dt) {
  for (const w of body.hands) {
    const want = game.mode === "mantle" || game.mode === "press" ? w.wantFlat || 0 : 0;
    w.flat = mix(w.flat || 0, want, 1 - Math.exp(-22 * dt));
    if (w.flat < 0.01) w.flat = 0;
  }
}

// ---------- How the knees, hands and feet are turned ----------

// The knees go forward, and out beside her as a foot comes up
function mantleKnee(f, s, out) {
  const up = f.up || 0, wide = up * (1 - smooth((game.move.t - 0.74) / 0.2));
  return out.set(s * mix(0.3, 0.7, wide), 0.6 * wide, mix(-1, -0.4, wide));
}
// The palm lies on top with the fingers forward, and the elbow is out
const _flatWay = V(), _flatBack = V();
function turnFlat(i, fingers, back, turn) {
  const w = body.hands[i], s = i ? 1 : -1;
  fingers.lerp(_flatWay.set(-s * 0.28, 0.02, -1).normalize().applyAxisAngle(UP, turn), w.flat).normalize();
  back.lerp(_flatBack.set(0, 1, 0.05), w.flat).normalize();
}

// ---------- Stepping down ----------

// From a hold just above a platform, a ledge or the ground she can step down and stand on it: with S, or by herself
// when her time or her strength runs out there. game.mode is "stepdown" while she does this.
function floorToStandOn() {
  const { at } = game;
  if (game.mode !== "hold" || game.over || game.aim || game.swing > 0.3 || race.won || at.kind === "branch" || at.under || at.over || at.goat) return null;
  const h = floorUnder(at);
  if (!(h > -Infinity)) return null;
  const deck = tree.platforms.find((d) => d.h === h && coveredBy(d, at.a, 0.1));
  if (deck) {
    if (deck.top) return null;
    let a = at.a;
    if (deck.ledge) a = clamp((deck.lo + deck.hi) / 2 + turnBetween((deck.lo + deck.hi) / 2, a), deck.lo + 26 / R, deck.hi - 26 / R);
    else for (const g of deck.gaps) { const off = turnBetween(g, a); if (Math.abs(off) < 0.36) a = g + (off < 0 ? -0.36 : 0.36); }   // beside the gap, not over it
    return { kind: "platform", a, h, rad: walkRad(deck, a), camA: a, r: 24, side: 1, hole: a, deck };
  }
  const ground = tree.points.find((p) => p.ground);
  if (h !== 0 || !ground || tutorial.on || Math.abs(turnBetween(ground.a, at.a)) * R > 68) return null;
  return { ...ground, a: at.a, camA: at.a };
}

function stepDown() {
  const to = floorToStandOn();
  if (!to) return false;
  game.move = { to, from: game.at, t: 0, hand: game.hand, caught: true, dyno: false, seconds: SETTINGS.stepDownSeconds };
  game.target = null;
  game.swing = 0;
  game.mode = "stepdown";
  return true;
}
const wantsDown = () => (held.has("KeyS") || held.has("ArrowDown")) && !game.at.down && canMove() && stepDown();   // on a ladder or in a crack S climbs down

// Says so, the first few times that she hangs above a platform
let stepDownHints = 0;
function hintStepDown() {
  const to = stepDownHints < 3 && floorToStandOn();
  if (!to || to.ground || game.at.down) return;
  stepDownHints++;
  say(hint("Press S to step down onto the platform", "Press the down arrow to step down"));
}

function stepDownPose(dt) {
  const { t, to } = game.move, { chest, hips, hands, feet } = body, s = flat(to), go = smooth((t - 0.1) / 0.8);
  if (!game.move.start) { game.move.start = chest.p.clone(); for (const f of feet) { f.from = null; f.down = false; } }
  _hang.set(s.x, to.h + STAND, s.z);
  _t.copy(chest.p);
  chest.p.lerpVectors(game.move.start, _hang, go);
  chest.v.subVectors(chest.p, _t).divideScalar(dt).clampLength(0, 200);
  hipsFollow(dt, 0, 200, 22);
  feet.forEach((f, i) => {
    // One foot after the other, each in a small curve
    const side = i ? 1 : -1, first = i === (s.x > game.move.start.x ? 1 : 0), u = clamp((t - (first ? 0 : 0.38)) / 0.5, 0, 1), step = smooth(u);
    f.step = f.place = null;
    if (!u) { f.v.set(0, 0, 0); f.from = null; return; }
    if (!f.from) f.from = f.p.clone();
    f.p.lerpVectors(f.from, _w.set(s.x + side * FEET_APART, to.h + 8, s.z + side * 2), step);
    f.p.y += Math.sin(step * Math.PI) * 7;
    f.v.set(0, 0, 0);
    if (u >= 1 && !f.down) sound.step();
    f.down = u >= 1;
  });
  // The hand on the hold lets go last
  hands.forEach((w, i) => {
    if (t < (i === game.hand ? 0.45 : 0.2)) glide(w, gripPoint(game.move.from, _grip).add(_t.set(i === game.hand ? 0 : (i ? 13 : -13), i === game.hand ? 0 : -5, 0)), 30, dt);
    else follow(w, _w.set(chest.p.x + (i ? 31 : -31), chest.p.y + 5 - ARM * armRelaxed() * 1.97, chest.p.z - 4), 9, dt);
  });
}
