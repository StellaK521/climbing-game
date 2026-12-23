// Cracks in the rock of the goat cliff and the Shark cliff. She climbs them like real cracks: flat hands go in with the
// thumb up and are turned until they are stuck, and the feet go in on their side and are twisted. There is nothing to
// grab beside them. One move goes higher than a reach, but costs more strength.
//
// A crack has places to jam a hand, "jams". Each one knows the jam above (over) and below (under) it.

const CRACK = {
  step: 125,        // from one jam to the next. The farthest reach is 97
  low: 36,          // how far the lower hand is under the upper one
  below: 185, above: 28,   // how much of the crack is under the lowest jam, for her feet, and over the highest
  deep: 50,         // how deep it goes into the rock
  bed: 56,          // the wall is made anew this far to both sides of it
};
const hasCracks = () => onCliff() || onSea();
const sameCrack = (p, q) => Boolean(p && q && p.crack && p.crack === q.crack);

// ---------- Planning ----------

// Adds cracks to a section of the cliff: three close to the way up if there is room, and more around the cliff.
// "free" says if there is room at a spot, and "note" keeps other holds away from it.
function planCracks({ rnd, from, to, route, free, note, addHold, points }) {
  const cracks = [], between = (lo, hi) => mix(lo, hi, rnd()), steps = route.filter((p) => p.h > from + 150 && p.h < to - 260);
  for (let tries = 0; tries < 1500 && cracks.length < SETTINGS.cracksPerSection; tries++) {
    const beside = cracks.length < 3 && tries < 900 && steps.length ? steps[Math.floor(rnd() * steps.length)] : null;
    const count = tries % 3 ? 3 : tries < 300 ? 4 : 2, a = beside ? beside.a + ((rnd() < 0.5 ? -1 : 1) * between(66, 200)) / R : rnd() * Math.PI * 2;
    const first = beside ? beside.h + between(-20, 60) : between(from + 230, to - 420), last = first + (count - 1) * CRACK.step;
    if (first < from + 200 || last > to - 75) continue;
    const lean = between(-0.1, 0.1), seed = rnd() * 99;
    const path = (h) => a + ((h - first) * lean + Math.sin(h * 0.019 + seed) * 5 + bumps(h / 26, seed) * 1.8) / R;
    const crack = { path, seed, from: first - CRACK.below, to: last + CRACK.above, jams: [] };
    let clear = !cracks.some((c) => Math.abs(turnBetween(c.path(first), a)) * R < 230);
    for (let h = crack.from - 10; clear && h < crack.to + 20; h += 20) clear = free(path(h), h, 60);
    // A hold beside the lowest jam to get in from, and one over the highest to get out to
    const s = rnd() < 0.5 ? -1 : 1, out = { a: path(last) - (s * 34) / R, h: last + 58 };
    const near = points.find((p) => p.kind !== "platform" && !p.goat && barkDistance(p, path(first), first) < 90 && p.h < first + 10);
    const start = near ? null : { a: path(first) + (s * 63) / R, h: first - 34 };
    if (!clear || !free(out.a, out.h, 42) || (start && !free(start.a, start.h, 42))) continue;
    for (let i = 0; i < count; i++) {
      const h = first + i * CRACK.step, p = { kind: "jam", a: path(h), h, rad: R, camA: path(h), r: 17, extra: true, crack };
      if (i) { p.under = crack.jams[i - 1]; p.under.over = p; }
      crack.jams.push(p);
      points.push(p);
    }
    for (let h = crack.from - 10; h < crack.to + 20; h += 25) note({ a: path(h), h });
    if (start) note(addHold("small", start.a, start.h)).extra = true;
    note(addHold("big", out.a, out.h)).extra = true;
    cracks.push(crack);
  }
  return cracks;
}

// ---------- The rock around it ----------

// The big wall is made of triangles that are far too large for a crack. So it is pushed in here, and makeCrack()
// covers that place with a finer piece of the same rock.
function pushedIn(cracks, a, h) {
  let most = 0;
  for (const c of cracks || []) {
    const beyond = Math.max(c.from - h, h - c.to, 0);
    if (beyond > 40) continue;
    const far = Math.hypot(turnBetween(c.path(clamp(h, c.from, c.to)), a) * R, beyond * 1.6);
    most = Math.max(most, 9 * smooth((CRACK.bed - 2 - far) / 13) + (CRACK.deep + 14) * smooth((27 - far) / 9) * (beyond ? 0 : 1));
  }
  return most;
}

// Half as wide as the opening. It is about as wide as a flat hand is thick, and closes at both ends
function crackWide(c, h) {
  const ends = smooth((h - c.from) / 30) * smooth((c.to - h) / 26);
  return (5.4 + bumps(h / 47, c.seed + 5) * 1.7 + bumps(h / 13, c.seed + 9) * 0.7) * ends;
}

// Which way the wall faces, measured over the same distance as in makeWall()
function wallFacing(a, h, out) {
  const at = (da, dh) => place(a + da, cliffRadius(a + da, h + dh), h + dh);
  return out.subVectors(at(13 / R, 0), at(-13 / R, 0)).cross(at(0, 11).sub(at(0, -11))).normalize();
}

function makeCrack(c) {
  // Across: the edge goes into the wall, then flat rock, a rounded lip, and down into the dark
  const half = [[-CRACK.bed, -7, 0], [-CRACK.bed + 9, 0.5, 0], [-34, 1, 0], [-23, 1, 0], [-17, 1, 0], [-12, 0.7, 0], [-8, 0.5, 0], [-4.5, 0.4, 1], [-1.6, -0.8, 1], [0, -4, 1], [0, -13, 0.94], [0, -28, 0.7], [0, -CRACK.deep, 0.3]];
  const columns = [...half, ...half.map(([x, out, wide]) => [-x, out, -wide]).reverse()].map(([x, out, wide], i, all) => ({ x, out, wide: i < all.length / 2 ? -wide : -wide }));
  const wide = columns.length, from = c.from - 24, to = c.to + 24, up = Math.ceil((to - from) / 7), pos = [], normal = [], uv = [], colour = [], index = [], lip = [];
  const face = new THREE.Vector3(), tint = [], jamAt = (h) => c.jams.reduce((n, p) => Math.max(n, 1.25 - Math.abs(p.h - 4 - h) / 34, 0.9 - Math.abs(p.h - CRACK.low - h) / 22), 0);
  for (let j = 0; j <= up; j++) {
    const h = mix(from, to, j / up), middle = c.path(h), open = crackWide(c, h), end = j === 0 || j === up ? 7 : 0, chalk = smooth(jamAt(h));
    columns.forEach(({ x, out, wide: w }, i) => {
      // Both edges are broken off a little differently
      const rough = w ? bumps(h / 9, c.seed + (x > 0 || i >= wide / 2 ? 30 : 60)) * Math.min(1, open / 4) * 1.6 : 0;
      const across = w * open + x * (w ? Math.min(1, open / 3) : 1) + rough, a = middle + across / R, r = cliffRadius(a, h);
      const depth = w && out < 0 ? out * Math.min(1, open / 3) : out;
      const p = place(a, r + depth - end, h);
      pos.push(p.x, p.y, p.z);
      wallFacing(a, h, face);
      normal.push(face.x, face.y, face.z);
      lip.push(w !== 0 && open > 0.5);
      uv.push((a / (Math.PI * 2) + 0.5) * 11, h / 330);
      tint.length = 0;
      rockTint(a, h, r, tint, face.y);
      const dark = depth < -1 ? mix(0.42, 0.015, smooth(-depth / 13)) : w ? 0.8 : 1;
      // Chalk from all the hands before hers, around the places to jam
      const white = chalk * clamp(0.75 + 0.7 * bumps(across / 6 + 7, h / 11 + c.seed), 0, 1) * smooth((25 - Math.abs(across)) / 16) * (depth < -5 ? 0 : 0.85);
      for (const v of tint) colour.push(mix(v * dark, 2.9, white));
      if (i < wide - 1 && j < up) { const k = j * wide + i, l = k + wide; index.push(k, k + 1, l, k + 1, l + 1, l); }
    });
  }
  // Inside the crack the sides face each other
  const own = new THREE.BufferGeometry();
  own.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  own.setIndex(index);
  own.computeVertexNormals();
  const { array } = own.attributes.normal;
  lip.forEach((inside, i) => { if (inside) for (let k = 0; k < 3; k++) normal[i * 3 + k] = array[i * 3 + k]; });
  own.dispose();
  return meshData(pos, normal, uv, colour, index);
}

// ---------- Climbing ----------

const _jam = V(), _jamWay = V(), _jamBack = V();

// The place at a height in the crack, on the front of the rock
function crackSpot(c, h, out) {
  const s = flat({ a: c.path(h), rad: R, h });
  return out.set(s.x, h, barkZ(s.x, h));
}
const lowJam = (p) => Math.max(p.h - CRACK.low, p.crack.from + 9);

// Is she hanging in a crack, and staying in it?
const inCrack = () => Boolean(game.at && game.at.crack) && game.swing <= 0 && !game.aim?.dyno &&
  (game.mode === "hold" || (game.mode === "reach" && sameCrack(game.move.from, game.move.to)));

// A foot goes in on its side with the knee out, and is twisted when she stands up on it. Where the crack has ended, the
// foot stands on the wall.
function crackFeet(dt, lift = 0) {
  const c = game.at.crack, hips = body.hips.p, floor = floorUnder(game.at), rising = clamp(body.hips.v.y * 0.17, -30, 24);
  body.feet.forEach((f, i) => {
    const s = i ? 1 : -1, other = body.feet[1 - i];
    let down = f.place ? hips.y - footPoint(f.place, _foot).y : 0;
    const off = f.place && Math.abs(_foot.x - hips.x) > 46, stuck = f.place && f.place.crack === c;
    const wants = !f.place || off || down > 85 || down < 34 || (!stuck && !f.step && hips.y - 74 > c.from + 12);
    const lower = other.place && !other.step ? hips.y - other.p.y : 0;   // the foot that is left behind goes first
    const busy = other.step ? other.step.t < (down > 96 ? 0.35 : 0.7) : lower > 82 && lower > down + 4;
    if (wants && !f.step && !busy) {
      // Over the other foot, and never in the same spot
      let h = hips.y + rising - (i === leadHand() ? 50 : 58) + lift * 8;
      if (body.hips.v.y < -30) h = hips.y + rising - 80;
      if (other.place && other.place.crack === c && Math.abs(other.place.h - h) < 21) h = other.place.h + (body.hips.v.y > -30 && hips.y + rising - other.place.h > 42 ? 21 : -21);
      if (h > c.from + 12 && h < c.to - 14 && h > floor + 10) f.place = { a: c.path(h), h, rad: R, hold: null, side: 0, crack: c };
      else f.place = findFoothold(i, hips.x + s * 20, Math.min(hips.y - 66, c.from + 4), floor, 0);
      f.step = { t: 0, from: f.p.clone() };
    }
    if (!f.place) { spring(f, _w.set(hips.x + s * 14, hips.y - 70, barkZ(hips.x, hips.y - 70) + 18), 60, 9, dt); return; }
    footPoint(f.place, _foot);
    if (f.step) {
      f.step.t = Math.min(1, f.step.t + dt * (game.mode === "reach" || down > 96 ? 7 : 3.8));
      const t = f.step.t, go = smooth(t / 0.72);
      f.p.lerpVectors(f.step.from, _foot, go);
      f.p.x += Math.sin(go * Math.PI) * s * 13;                         // out and around the other foot
      f.p.z += Math.max(Math.sin(go * Math.PI) * 17, f.place.crack ? 9 * (1 - smooth((t - 0.6) / 0.4)) * go : 0);   // out of the crack, up, and in
      if (t >= 1) { f.step = null; sound.step(); }
    } else f.p.copy(_foot);
    f.v.set(0, 0, 0);
    // How far it is twisted: flat on its side as it goes in, then turned as her weight comes on it
    const twist = f.place.crack && !(f.step && f.step.t < 0.8) ? smooth((hips.y - f.p.y - 46) / 34) : 0;
    f.twist = mix(f.twist || 0, twist, 1 - Math.exp(-12 * dt));
  });
}

// Moves a hand to a height in the crack. "way" goes from 0 to 1: out of the crack, past the other hand, and in again
function moveJam(i, c, from, to, way, dt) {
  const w = body.hands[i], s = i ? 1 : -1, t = smooth((way - 0.12) / 0.7), out = Math.sin(clamp(way, 0, 1) * Math.PI);
  crackSpot(c, mix(from, to, t), _jam);
  _jam.x += s * 10 * out;
  _jam.z += 15 * out;
  // Her weight pulls the hand down until it is stuck
  _jam.y += way < 1 ? 3 * smooth(way / 0.6) : 3 * Math.max(0, 1 - (w.set || 0));
  w.set = way < 1 ? 0 : Math.min(1, (w.set || 0) + dt * 9);
  glide(w, _jam, way > 0 && way < 1 ? 60 : 32, dt);
  w.wantJam = way <= 0 || way >= 1 ? 1 : 1 - smooth(out * 1.8);
}

// An arm cannot stretch: her body comes along when a hand gets too far away
function stayClose(i, dt) {
  const { chest, hands } = body, w = hands[i], far = _t.set(chest.p.x + (i ? 19 : -19) - w.p.x, chest.p.y + 22 - w.p.y, chest.p.z - w.p.z).length(), most = ARM * 1.86;
  if (far < most) return;
  _t.divideScalar(far);
  chest.p.addScaledVector(_t, (most - far) * (1 - Math.exp(-26 * dt)));
  const away = chest.v.dot(_t);
  if (away > 0) chest.v.addScaledVector(_t, -away * 0.8);
}

// Hanging in the crack: straight arms, hips close to the rock, one hand under the other
function crackHang(dt) {
  const { at, prev, aim } = game, c = at.crack, { chest, hands } = body, i = leadHand(), free = hands[1 - i], side = i ? -1 : 1;
  const load = aim ? smooth(aim.t / 0.35) : 0, reachOut = aim && !sameCrack(aim.to || game.target, at);
  crackSpot(c, at.h, _grip);
  const drop = Math.max(38, Math.min(HANG, at.h - floorUnder(at) - 112));
  crackSpot(c, at.h - drop, _hang);
  const tired = game.holdLeft < 0.3 ? Math.sin(view.time * 50) * 1.8 * (1 - game.holdLeft / 0.3) : 0;
  _hang.x += side * 5 + tired + Math.sin(view.time * 1.1) * 2;
  _hang.y += Math.sin(view.time * 2.1) * 1.2;
  _hang.z += 34;
  if (reachOut) {
    gripPoint(game.target, _aim);
    chestFor(_aim, aim.hand, _hang, _reach);
    _hang.lerp(_reach, load);
  } else if (load) {
    // Sinks onto straight arms and leans back, ready to pull and stand up
    _hang.y -= load * (4 + Math.sin(aim.t * 6) * 2);
    _hang.z += load * 7;
  }
  spring(chest, _hang, reachOut ? 95 : 78, 13, dt);
  chest.p.z = Math.max(chest.p.z, barkZ(chest.p.x, chest.p.y) + 24);
  hipsFollow(dt, 3 + load * 5);
  moveJam(i, c, at.h, at.h, 1, dt);
  stayClose(i, dt);
  if (reachOut) { free.wantJam = 0; handToAim(free, dt); }
  else {
    // From the hold beside the crack the other hand comes in too, as soon as it lets go
    const old = !sameCrack(prev, at) && !aim && keepsOld() ? gripPoint(prev, _aim) : null;
    if (old) { free.wantJam = 0; follow(free, old, 13, dt); }
    else {
      crackSpot(c, lowJam(at), _jam);
      const far = _jam.distanceTo(free.p);
      _jam.z += Math.min(14, far * 0.35);
      if (far > 9) follow(free, _jam, 12, dt); else glide(free, _jam, 26, dt);
      free.wantJam = 1 - smooth((far - 7) / 16);
    }
  }
  crackFeet(dt, load);
}

// From one jam to the next: hand over hand past each other, while the feet walk up and push her
function crackClimb(dt) {
  const { move } = game, { from, to, t } = move, c = to.crack, { chest } = body, lead = move.hand, other = 1 - lead, way = Math.sign(to.h - from.h);
  const h0 = from.h, h1 = to.h, low0 = lowJam(from), low1 = lowJam(to);
  const hops = !move.caught ? [[lead, low0, h0 + way * 40, 0, 0.8]] :
    way > 0 ? [[lead, low0, h0 + 45, 0.02, 0.3], [other, h0, low1, 0.34, 0.62], [lead, h0 + 45, h1, 0.66, 0.96]] :
      [[other, h0, h0 - 76, 0.02, 0.3], [lead, low0, h1, 0.34, 0.62], [other, h0 - 76, low1, 0.66, 0.96]];
  // She pulls up in one go for every hand, a bit slower in between
  const go = move.caught ? clamp(t - (Math.sin(t * Math.PI * 6) / (Math.PI * 6)) * 0.45, 0, 1) : t * 0.2, h = mix(h0, h1, go) - HANG;
  crackSpot(c, h, _hang);
  const pulls = hops.find((o) => t < o[4]), hangs = pulls ? 1 - pulls[0] : lead;
  _hang.x += (hangs ? 1 : -1) * -7 * (move.caught ? 1 : 0.5);   // her weight swings under the hand that holds on
  _hang.y += (way * CRACK.step * 0.055 * Math.min(1, t * 6)) * (1 - smooth((t - 0.85) / 0.15));   // springs lag behind
  _hang.z += 32;
  spring(chest, _hang, 210, 24, dt);
  chest.p.z = Math.max(chest.p.z, barkZ(chest.p.x, chest.p.y) + 24);
  hipsFollow(dt, 5, 170, 16);
  const done = move.done || (move.done = []);
  [0, 1].forEach((i) => {
    let at = i === lead ? low0 : h0, hop = null;
    hops.forEach((o, n) => {
      if (o[0] !== i || t < o[3]) return;
      if (t < o[4]) hop = o;
      else {
        at = o[2];
        if (!done[n] && move.caught) {
          done[n] = true;
          crackSpot(c, at, _jam);
          sound.grab();
          puff(_jam, 4, { size: 11, speed: 45 });
        }
      }
    });
    if (hop) moveJam(i, c, hop[1], hop[2], clamp((t - hop[3]) / (hop[4] - hop[3]), 0.001, 0.999), dt);
    else { moveJam(i, c, at, at, 1, dt); if (i === hangs) stayClose(i, dt); }
  });
  // A missed jam: the hand comes out again
  if (!move.caught && t > 0.75) { body.hands[lead].p.z += 90 * dt; body.hands[lead].wantJam = 0; }
  crackFeet(dt);
}

// Every frame, after she has moved: hands go into the crack and come out of it little by little
function easeJams(dt) {
  const inside = inCrack();
  body.hands.forEach((w, i) => {
    let want = inside ? w.wantJam || 0 : 0;
    // The first hand, on its way in from a hold
    const { move, at } = game;
    if (!inside && move && game.mode === "reach" && move.to.crack && move.caught && i === move.hand) want = smooth((move.t - 0.5) / 0.5);
    if (!inside && at && at.crack && i !== leadHand() && !move && game.mode === "hold") want = 0;
    if (!inside && game.mode === "hold" && at.crack && i === leadHand()) want = 1;
    w.jam = mix(w.jam || 0, want, 1 - Math.exp(-(want > (w.jam || 0) ? 20 : 26) * dt));
    if (w.jam < 0.01) w.jam = 0;
  });
  if (!inside) body.feet.forEach((f) => { if (!f.place || !f.place.crack) f.twist = 0; });
}

// ---------- How the hands and feet are turned ----------

// The whole hand is inside: "at" is the wrist, which goes to the opening
function placeJam(i, at) {
  const w = body.hands[i];
  _jam.copy(w.p);
  _jam.x += i ? 1.2 : -1.2;
  _jam.z -= 2;
  at.lerp(_jam, w.jam);
}
// The fingers point into the rock with the thumb up. As the hand sets, it is turned a little, so that the back of it
// and the palm press against both sides.
function turnJam(i, fingers, back) {
  const w = body.hands[i], s = i ? 1 : -1, load = clamp((w.p.y - body.chest.p.y) / 60, -0.4, 1);
  _jamWay.set(-s * 0.1, 0.22 + load * 0.22, -1).normalize();
  _jamBack.set(s, 0.24 * smooth(w.set || 0), 0.1).normalize();
  fingers.lerp(_jamWay, w.jam).normalize();
  back.lerp(_jamBack, w.jam).normalize();
}
const JAMMED = [0.15, 0.6];   // almost flat fingers: see shapeHands()

// A shoe on its side, toes in the crack. The right foot's sole faces left, and the other way around
function poseCrackFoot(f, s, out) {
  const twist = f.twist || 0, side = f.step ? smooth((f.step.t - 0.1) / 0.45) : 1;
  return out.setFromEuler(_e.set(0.12, -s * 0.16, -s * mix(1.42, 0.95, twist) * side));
}
