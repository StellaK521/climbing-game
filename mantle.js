// Mantling: how she climbs onto a platform. It happens by itself when her hand gets to the edge. She turns to the
// planks or the ledge beside the gap, pulls her chest up to the edge, turns her hands over and pushes until her arms
// are straight, leans over her hands to lift her hips, puts a foot up beside her hand, and
// stands. game.mode is "mantle" while she does this.
//
// Everything here is measured from the edge: x is to her right, y is up, and z is behind her, away from the platform.

// How she moves, from hanging to standing. Each row: the time, how high her chest is above the edge, how far it is
// behind it, and how far she leans over it. In the last row she stands: see mantlePose().
const MANTLE = [
  [0, -71, 28, 0.04], [0.1, -58, 30, 0.04], [0.21, -14, 30, 0.08], [0.33, 18, 27, 0.25], [0.48, 60, 14, 0.74], [0.6, 66, -1, 0.96], [0.68, 69, -10, 0.86], [0.8, 92, -12, 0.46], [1, STAND, 0, 0.02],
];
const FOOT_UP = 0.36, FOOT_DOWN = 0.69;   // when the first foot goes up to the edge, and when it is there
// The way of the first foot, and of its knee. The leg folds behind the edge, the knee comes up over it and then opens to
// the side of her arm, and the foot follows it over the edge. There are planks around the outside of a gap, so the leg
// has no room to the side before it is above them. Each row: the time, from 0 to 1, how far it is to the side, how high,
// and how far behind the edge. The foot starts where it was and ends where it will stand: see mantlePose().
const TO_TREE = 17, FROM_ROCK = 6;   // how much closer to the tree she comes up than she stands, to stay clear of those planks, and how much farther from a cliff
const FIRST_FOOT = [[0, 0, 0, 0], [0.39, 4, -42, 46], [0.6, 2, -18, 37], [0.74, 6, 13, 29], [0.86, 25, 18, 3], [1, 0, 8, 0]];
const FIRST_KNEE = [[0, 2, -40, 14], [0.39, 4, -14, 17], [0.56, 4, 18, 24], [0.66, 12, 27, 13], [0.77, 32, 33, 1], [0.86, 36, 40, -9], [1, 31, 46, -30]];
const _edge = V(), _stand = V(), _far = V();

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
const mantleTurn = () => { const { to } = game.move; return edgeAngle(to) - view.cam - to.side * 1.5; };

// From "measured from the edge" to what the camera sees, and back
function edgeSpot(to, out) {
  const s = flat({ a: edgeAngle(to), h: to.h, rad: mix(R + 36, to.rad, 0.5) });
  return out.set(s.x, to.h, s.z);
}
const fromEdge = (v, turn) => v.applyAxisAngle(UP, turn).add(_edge);
const toEdge = (v, turn) => v.sub(_edge).applyAxisAngle(UP, -turn);

// While she reaches for a platform, her chest stays beside it, not under it
function besideEdge(v, to) {
  if (to.kind !== "platform" || to.side === undefined) return v;
  const turn = mantleTurn();
  toEdge(v, turn);
  v.z = Math.max(v.z, MANTLE[0][2]);
  return fromEdge(v, turn);
}

// Column n of a table, at time t: between two rows, without a stop at each of them
function alongRows(rows, t, n) {
  const last = rows.length - 1, k = Math.max(0, Math.min(last - 1, rows.findIndex((_, i) => i < last && t <= rows[i + 1][0])));
  const slope = (i) => (i <= 0 || i >= last ? 0 : (rows[i + 1][n] - rows[i - 1][n]) / (rows[i + 1][0] - rows[i - 1][0]));
  const long = rows[k + 1][0] - rows[k][0], u = (t - rows[k][0]) / long, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * rows[k][n] + (u3 - 2 * u2 + u) * long * slope(k) + (3 * u2 - 2 * u3) * rows[k + 1][n] + (u3 - u2) * long * slope(k + 1);
}

// The foot that goes up first is the one on the outside: there is room for her knee there. 0 is left, 1 is right
const firstFoot = () => (game.move.to.side > 0 ? 1 : 0);
// How much her weight is on the other arm while that foot comes up, and how much it is over the foot after that
const onArm = (t) => smooth((t - 0.36) / 0.16) * (1 - smooth((t - 0.58) / 0.12));
const overFoot = (t) => smooth((t - 0.58) / 0.14) * (1 - smooth((t - 0.8) / 0.18));

function mantlePose(dt) {
  const { move } = game, { t, to } = move, { chest, hips, hands, feet } = body, turn = mantleTurn(), picks = icePicks.shown();
  edgeSpot(to, _edge);
  const s = flat(to), side = firstFoot() ? 1 : -1;
  toEdge(_stand.set(s.x, to.h, s.z), turn);
  MANTLE[MANTLE.length - 1][2] = _stand.z;
  const across = side * (8 * overFoot(t) - 8 * onArm(t));

  const aside = -side * (to.deck.ledge ? -FROM_ROCK : TO_TREE) * (1 - smooth((t - 0.56) / 0.2));

  // She starts from wherever she was hanging. She swings out from under the platform first, and then goes up
  _hang.set(_stand.x * smooth((t - 0.66) / 0.34) + across + aside, alongRows(MANTLE, t, 1), alongRows(MANTLE, t, 2));
  if (!move.off) move.off = toEdge(_far.copy(chest.p), turn).clone().sub(_hang).max(_far.set(-Infinity, -Infinity, 0));   // never under the platform
  _hang.addScaledVector(_far.set(move.off.x, 0, move.off.z), 1 - smooth(t / 0.11));
  _hang.y += move.off.y * (1 - smooth(t / 0.28));
  const lean = alongRows(MANTLE, t, 3);
  _w.set(_hang.x - across * 0.6, _hang.y - 44 * Math.cos(lean), _hang.z + 44 * Math.sin(lean));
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

  // Hands: on top of the edge, then a little farther in, one after the other, to push down. The one on the side of the
  // first foot goes on to her knee to make room, and at the end they are at her sides
  hands.forEach((w, i) => {
    const s = i ? 1 : -1, first = i === move.hand, inside = i !== firstFoot(), flatter = smooth((t - (first ? 0.17 : 0.23)) / 0.13);
    const leave = handsLeave(i, t), push = onKnee(i, t);
    _grip.set(aside + s * 16, picks ? 5 - PICK.up : 4, picks ? PICK.out - 9 : 0).lerp(_aim.set(aside * 0.5 + s * 20, picks ? 13 : 4, picks ? -3 : -17), flatter);
    if (!first) { const late = 1 - smooth((t - 0.05) / 0.1); _grip.y += 8 * late; _grip.z += 14 * late; }   // around the edge, not through it
    if (picks && first) _grip.z += 14 * (1 - smooth(t / 0.1));
    if (picks) { _grip.y += Math.sin(flatter * Math.PI) * 13; _grip.z += Math.sin(flatter * Math.PI) * 9; }
    else _grip.y += Math.sin(flatter * Math.PI) * 5;
    w.wantFlat = (picks ? flatter : 1) * (1 - smooth(leave * 2.5));
    fromEdge(_grip, turn);
    if (push > 0) _grip.lerp(_aim.copy(model.bones["shin" + SIDES[i]].position).setY(_aim.y + 14), push);   // on her knee, to push herself up: see mantleHand()
    if (leave > 0) {
      const down = ARM * armRelaxed() * 1.97;
      _grip.lerp(_aim.set(s * 31, 5 - down, -4).applyAxisAngle(UP, turn).add(chest.p), leave);
      _grip.addScaledVector(inside ? _aim.set(s * 18, 12, -20).applyAxisAngle(UP, turn) : _aim.set(s * 25, 0, 0).applyAxisAngle(UP, turn), Math.sin(leave * Math.PI));   // around her leg: in front of the second knee, and beside the first
    }
    glide(w, _grip, mix(first ? 20 : 9, 34, smooth((t - 0.04) / 0.16)), dt);
  });

  // Feet: they hang and swing a little while she pushes, and come up one after the other
  feet.forEach((f, i) => {
    const s = i ? 1 : -1, first = i === firstFoot(), begin = first ? FOOT_UP : 0.68, go = clamp((t - begin) / (first ? FOOT_DOWN - FOOT_UP : 0.17), 0, 1);
    f.step = f.place = null;
    if (go <= 0) {
      f.up = 0;
      f.from = null;
      const kick = smooth((t - 0.1) / 0.2) * (1 - smooth((t - 0.28) / 0.12)) * (first ? 1 : 0.4);
      toEdge(_w.copy(hips.p), turn);
      _w.set(_w.x + s * 8, _w.y - LEG * 1.82 + kick * 24, Math.max(_w.z - 4 - kick * 8, 20));
      spring(f, fromEdge(_w, turn), 110, 12, dt);
      return;
    }
    if (!f.from) f.from = toEdge(f.p.clone(), turn);
    // Up behind the edge, over it, and down on the platform
    const rise = smooth(go / 0.6), inward = smooth((go - 0.38) / 0.62), x = _stand.x + s * FEET_APART;
    if (first) {
      const last = FIRST_FOOT.length - 1;
      FIRST_FOOT[0] = [0, s * f.from.x, f.from.y, f.from.z];
      FIRST_FOOT[last] = [1, s * x, 8, _stand.z - 3];
      f.p.set(s * alongRows(FIRST_FOOT, go, 1), alongRows(FIRST_FOOT, go, 2), alongRows(FIRST_FOOT, go, 3));
    } else f.p.set(mix(f.from.x, x, rise), mix(f.from.y, 8, rise) + Math.sin(smooth(go) * Math.PI) * 10, mix(Math.max(f.from.z, 14), _stand.z + 3, inward));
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

// How far the first leg is turned out: 0 is hanging or standing, 1 is while it comes over the edge
const kneeOut = () => smooth((game.move.t - 0.54) / 0.1) * (1 - smooth((game.move.t - 0.7) / 0.2));
// Which way a knee points, for a leg from "hip" to "foot". The knees go forward, and the first one follows its own way up.
const _knee = V();
function mantleKnee(side, yaw, hip, foot, out) {
  const s = side ? 1 : -1, { t } = game.move, go = clamp((t - FOOT_UP) / (FOOT_DOWN - FOOT_UP), 0, 1);
  out.set(s * 0.2, 0, -1).applyAxisAngle(UP, yaw);
  if (side !== firstFoot()) return out.lerp(_knee.set(s * -0.15, 0, -1).applyAxisAngle(UP, yaw), smooth((t - 0.6) / 0.08) * (1 - smooth((t - 0.86) / 0.12)));   // the second knee stays away from the hand beside it
  if (!go) return out;
  _knee.set(s * alongRows(FIRST_KNEE, go, 1), alongRows(FIRST_KNEE, go, 2), alongRows(FIRST_KNEE, go, 3));
  fromEdge(_knee, mantleTurn()).addScaledVector(hip, -0.5).addScaledVector(foot, -0.5).normalize();
  return out.lerp(_knee, smooth(go / 0.3) * (1 - smooth((t - FOOT_DOWN) / 0.2)));
}
// The toes point down while she hangs. They come up to clear the edge, and the first foot is turned out like its knee
function mantleShoe(f, side, yaw, out) {
  const s = side ? 1 : -1, up = f.up || 0, clear = up < 1 ? smooth((up - 0.5) / 0.4) : 0;
  return out.set(mix(-0.75, 0, up) + 0.22 * clear, yaw - s * (0.22 + (side === firstFoot() ? 0.4 * kneeOut() : 0)), 0, "YXZ");
}
// Her hips lean with her back, and come up on the side of the first leg
function mantleHips(yaw, out) {
  const { t } = game.move, s = firstFoot() ? 1 : -1;
  return out.set(-0.5 * alongRows(MANTLE, t, 3), yaw, s * 0.3 * onArm(t), "YXZ");
}
// When a hand leaves the platform or her knee: the one on the inside goes before her second knee comes up there
const handsLeave = (i, t) => (i === firstFoot() ? smooth((t - 0.82) / 0.18) : smooth((t - 0.66) / 0.18));
// The hand on the side of the first foot goes out to the side, before the knee comes up there, and then lies down on it
const handOut = (i, t) => (i === firstFoot() ? smooth((t - 0.49) / 0.11) : 0);
const onKnee = (i, t) => (i === firstFoot() ? smooth((t - 0.665) / 0.08) : 0);
// Puts that hand on top of her leg, just behind the knee, as thick as the leg is there with what she wears.
// It comes after the legs, so that the hand is never a frame behind. "out" is where the hand would be without this.
let legWide = 0;
const _legAlong = V(), _legTop = V(), _legWay = new THREE.Quaternion();
function mantleHand(i, yaw, out) {
  const { t } = game.move, stays = 1 - handsLeave(i, t), side = handOut(i, t) * stays, on = onKnee(i, t) * stays;
  if (!side) return;
  out.lerp(_aim.set((i ? 1 : -1) * 56, -16, -13).applyAxisAngle(UP, yaw).add(body.chest.p), side);
  if (!on) return;
  const thigh = model.bones["thigh" + SIDES[i]], knee = model.bones["shin" + SIDES[i]].position, { rows } = model.thickness().find((p) => p.name === "thigh" + SIDES[i]);
  _legAlong.subVectors(knee, thigh.position);
  const long = _legAlong.length(), behind = 9;
  _legAlong.divideScalar(long);
  _legTop.copy(UP).addScaledVector(_legAlong, -_legAlong.y).normalize();
  _aim.copy(_legTop).applyQuaternion(_legWay.copy(thigh.quaternion).invert());
  legWide = widthAt(rows, (behind - long) / LEG_SLICE + 40, (Math.atan2(_aim.z, _aim.x) / (Math.PI * 2) + 1) * AROUND_LEG);
  _aim.copy(knee).addScaledVector(_legAlong, -behind).addScaledVector(_legTop, legWide + KNEE_ROOM + (icePicks.shown() ? 12 : 0));
  out.lerp(_aim, on);
  out.y += 3 * Math.sin(on * Math.PI);   // from above
}
const KNEE_ROOM = 2;
// The way of that elbow: back and out, and higher above wide trousers
const kneeElbow = (s, out) => out.set(s * 0.8, 0.05 + 0.9 * clamp((legWide - 15) / 8, 0, 1), 0.9);
// The palm lies on top with the fingers forward, and the elbow is out
const _flatWay = V(), _flatBack = V();
function turnFlat(i, fingers, back, turn) {
  const w = body.hands[i], s = i ? 1 : -1;
  fingers.lerp(_flatWay.set(-s * 0.28, 0.02, -1).normalize().applyAxisAngle(UP, turn), w.flat).normalize();
  back.lerp(_flatBack.set(0, 1, 0.05), w.flat).normalize();
  const on = game.mode === "mantle" && game.move ? onKnee(i, game.move.t) * w.flat : 0;
  if (on) { fingers.lerp(_legAlong, on * 0.8).normalize(); back.lerp(_legTop, on).normalize(); }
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
