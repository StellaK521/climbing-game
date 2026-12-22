// Races: a fall takes you back to the last platform, and there is a finish line around the tree.
// For now you can only try it on your own, by adding ?race to the address of the game.

const race = { on: new URLSearchParams(location.search).has("race"), time: 0, won: false, tape: null, rise: null };

// ---------- Falling back to the last platform ----------

// Where she lands: the last platform she got to, on a spot between the gaps and away from a chest
function landingPlace() {
  const c = body.chest.p, m = flat({ a: 0, rad: 0, h: c.y }), a = view.cam + Math.atan2(c.x - m.x, c.z - m.z);
  const deck = tree.platforms.reduce((best, d) => (d.h < c.y - 40 && d.h <= game.highest + 1 && (!best || d.h > best.h) ? d : best), null);
  if (!deck) {
    const ground = tree.points.find((p) => p.ground), side = clamp(turnBetween(0, a), -0.25, 0.25);
    return { ...ground, a: side, camA: side };
  }
  let side = a;
  if (!deck.ledge) {
    for (let off = 0; off < Math.PI; off += 0.05) {
      const free = [a + off, a - off].find((s) => gapNear(deck, s) > 0.42 && (!deck.chest || Math.abs(turnBetween(deck.chest.a, s)) > 0.5));
      if (free !== undefined) { side = free; break; }
    }
  } else side = clamp((deck.lo + deck.hi) / 2 + turnBetween((deck.lo + deck.hi) / 2, a), deck.lo + 60 / R, deck.hi - 60 / R);
  return { kind: "platform", a: side, camA: side, h: deck.h, rad: walkRad(deck, side), r: 24, deck };
}

// Called instead of the end of the game
function raceFall(reason) {
  game.at = landingPlace();
  game.at.deck.time = 0;   // the dragon starts counting again
  Object.assign(game, { landed: false, landTime: 0, prev: null });
  Object.assign(ragdoll, { floor: game.at.h, slide: false, deck: null });
  race.rise = null;
  say(reason);
}

// While she falls, the wind carries her to where she lands. All joints move by the same amount, so she still tumbles freely.
const _wind = new THREE.Vector3();
function raceWind(dt) {
  const c = body.chest.p, { at } = game, s = flat({ ...at, rad: R + 60 });
  // Around the trunk and not through it
  const m = flat({ a: 0, rad: 0, h: c.y }), side = view.cam + Math.atan2(c.x - m.x, c.z - m.z), turn = turnBetween(side, at.a);
  if (Math.abs(turn) > 0.6) Object.assign(s, flat({ a: side + Math.sign(turn) * 0.6, rad: R + 80, h: at.h }));
  const drop = Math.max(0, c.y - at.h), speed = Math.max(0, -body.chest.v.y);
  const left = Math.max(0.22, (Math.sqrt(speed * speed + 2300 * drop) - speed) / 1150);   // seconds until she lands
  _wind.set(s.x - c.x, 0, s.z - c.z).multiplyScalar(ragdoll.landed ? 1.5 : 1.6 / left).clampLength(0, ragdoll.landed ? 50 : 420);
  for (const j of allJoints) {
    const vx = (j.p.x - j.was.x) / RAG_STEP, vz = (j.p.z - j.was.z) / RAG_STEP, k = 1 - Math.exp(-(ragdoll.landed ? 1 : 5) * dt);
    j.was.x -= (_wind.x - vx * 0.6) * k * RAG_STEP;
    j.was.z -= (_wind.z - vz * 0.6) * k * RAG_STEP;
  }
}

// ---------- Getting up ----------

// Each pose, seen from herself: [to the right, up, forward]. "back" says where her back points and "face" which way
// she is turned from the trunk, as a part of a quarter turn. Elbows and knees bend towards the points given for them.
// First one hand and knees, then one foot, then she stands up and turns to the trunk.
const RISING = [
  { t: 0.75, face: 1, hips: [0, 44, -20], back: [0, 0.3, 0.95], look: [0, 1, -0.45], hands: [[-17, 5, 27], [17, 5, 27]], elbows: [[-24, 28, 14], [24, 28, 14]], feet: [[-9, 7, -51], [9, 7, -51]], knees: [[-9, 4, -14], [9, 4, -14]] },
  { t: 1.3, face: 0.9, hips: [0, 46, -10], back: [0, 0.85, 0.53], look: [0, 1, 0.25], hands: [[-19, 30, 20], [12, 46, 25]], elbows: [[-30, 60, 0], [32, 60, 6]], feet: [[-9, 7, -44], [10, 6, 16]], knees: [[-9, 4, -2], [10, 50, 40]] },
  { t: 1.72, face: 0.45, hips: [0, 58, -6], back: [0, 0.93, 0.36], look: [0, 1, 0.1], hands: [[-14, 47, 20], [14, 48, 22]], elbows: [[-32, 66, -4], [32, 66, -4]], feet: [[-10, 6, -8], [10, 6, 8]], knees: [[-12, 40, 40], [12, 40, 40]] },
  { t: 2.15, face: 0, hips: [0, 70, 0], back: [0, 1, 0.02], look: [0, 1, 0], hands: [[-25, 57, 2], [25, 57, 2]], elbows: [[-34, 80, -20], [34, 80, -20]], feet: [[-13, 6, 0], [13, 6, 0]], knees: [[-13, 40, 40], [13, 40, 40]] },
];
const RISE_PARTS = ["hips", "handLeft", "handRight", "elbowLeft", "elbowRight", "footLeft", "footRight", "kneeLeft", "kneeRight"];

// Everything is measured from where she will stand: x is right, y is up and z is out from the trunk
function riseFrame() {
  const { at } = game, s = flat(at), turn = at.a - view.cam;
  return new THREE.Matrix4().makeRotationY(turn).setPosition(s.x, at.h, s.z);
}
const riseTurn = (up, right) => {
  const z = new THREE.Vector3().crossVectors(right, up).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, z).normalize(), up.clone().normalize(), z));
};

function startRising() {
  const J = ragdoll.joints, { at } = game, middle = (a, b) => a.clone().add(b).multiplyScalar(0.5);
  // She stands up where she lies, but not beside a gap
  const h = middle(J.hipLeft.p, J.hipRight.p), m = flat({ a: 0, rad: 0, h: at.h }), a = view.cam + Math.atan2(h.x - m.x, h.z - m.z);
  if (at.deck.ground ? Math.abs(turnBetween(0, a)) < 60 / R : at.deck.ledge ? a > at.deck.lo + 40 / R && a < at.deck.hi - 40 / R : gapNear(at.deck, a) > 0.36 && chestNear(at.deck, a) > 0.4) {
    at.a = at.camA = a;
    at.rad = walkRad(at.deck, a);
  }
  const back = riseFrame().invert(), P = {};
  for (const name in J) P[name] = J[name].p.clone().applyMatrix4(back);
  const hips = middle(P.hipLeft, P.hipRight), chest = middle(P.shoulderLeft, P.shoulderRight), up = chest.clone().sub(hips);
  const turn = riseTurn(up, P.shoulderRight.clone().sub(P.shoulderLeft));
  const first = { t: 0, turn, hips, look: P.head.clone().sub(chest).normalize().applyQuaternion(turn.clone().invert()) };
  for (const part of RISE_PARTS) if (part !== "hips") first[part] = P[part];
  // On hands and knees along the platform, the way her head already points
  const way = up.x < 0 ? 1 : -1, UPWARDS = new THREE.Vector3(0, 1, 0);
  const own = (p, yaw) => new THREE.Vector3(p[0], p[1], -p[2]).applyAxisAngle(UPWARDS, yaw);
  const keys = [first, ...RISING.map((k) => {
    const yaw = way * k.face * Math.PI / 2, key = { t: k.t, turn: riseTurn(own(k.back, yaw), own([1, 0, 0], yaw)), look: new THREE.Vector3(k.look[0], k.look[1], -k.look[2]).normalize() };
    const put = (p) => { const v = own(p, yaw).multiplyScalar(SIZE); v.z += 14 * k.face; return v; };
    key.hips = put(k.hips);
    SIDES.forEach((s, i) => { key["hand" + s] = put(k.hands[i]); key["elbow" + s] = put(k.elbows[i]); key["foot" + s] = put(k.feet[i]); key["knee" + s] = put(k.knees[i]); });
    return key;
  })];
  race.rise = { t: 0, keys };
  game.mode = "getup";
  toastTimer = 0;
}

// A smooth line through all the poses
function riseAt(keys, i, u, part, out) {
  const p0 = keys[i][part], p1 = keys[i + 1][part], long = keys[i + 1].t - keys[i].t;
  const slope = (k) => (k === 0 || k === keys.length - 1 ? new THREE.Vector3() : keys[k + 1][part].clone().sub(keys[k - 1][part]).multiplyScalar(0.7 / (keys[k + 1].t - keys[k - 1].t)));
  const u2 = u * u, u3 = u2 * u;
  return out.set(0, 0, 0).addScaledVector(p0, 2 * u3 - 3 * u2 + 1).addScaledVector(slope(i), (u3 - 2 * u2 + u) * long)
    .addScaledVector(p1, 3 * u2 - 2 * u3).addScaledVector(slope(i + 1), (u3 - u2) * long);
}

// Puts an elbow or a knee between its two ends. The end comes closer if it is too far away.
function bendLimb(from, joint, end, long) {
  const line = end.clone().sub(from), far = clamp(line.length(), long * 0.5, long * 1.985);
  line.normalize();
  end.copy(from).addScaledVector(line, far);
  const side = joint.clone().sub(from);
  side.addScaledVector(line, -side.dot(line));
  if (side.lengthSq() < 0.01) side.set(0, 0, 1);
  joint.copy(from).addScaledVector(line, far / 2).addScaledVector(side.normalize(), Math.sqrt(Math.max(0, long * long - far * far / 4)));
}

function updateRising(dt) {
  const { rise } = race, { keys } = rise, J = ragdoll.joints;
  rise.t = Math.min(rise.t + dt, keys[keys.length - 1].t);
  let i = 0;
  while (i < keys.length - 2 && rise.t > keys[i + 1].t) i++;
  const u = clamp((rise.t - keys[i].t) / (keys[i + 1].t - keys[i].t), 0, 1), frame = riseFrame(), P = {};
  for (const part of RISE_PARTS) P[part] = riseAt(keys, i, u, part, new THREE.Vector3());
  const turn = keys[i].turn.clone().slerp(keys[i + 1].turn, mix(u, smooth(u), 0.6)), off = (x, y, z = 0) => new THREE.Vector3(x, y, z).multiplyScalar(SIZE).applyQuaternion(turn);
  // Her hands and feet lift a little on the way to where they go
  if (i === 0) for (const part of ["handLeft", "handRight"]) P[part].y += Math.sin(u * Math.PI) * 9;
  if (i === 1) P.footRight.y += Math.sin(u * Math.PI) * 12;
  if (i === 2) P.footLeft.y += Math.sin(u * Math.PI) * 9;
  SIDES.forEach((s, k) => {
    P["shoulder" + s] = off(k ? 15.5 : -15.5, 46).add(P.hips);
    P["hip" + s] = off(k ? 8 : -8, 0).add(P.hips);
    bendLimb(P["shoulder" + s], P["elbow" + s], P["hand" + s], ARM);
    bendLimb(P["hip" + s], P["knee" + s], P["foot" + s], LEG);
  });
  const look = keys[i].look.clone().lerp(keys[i + 1].look, smooth(u));
  look.x += Math.sin(rise.t * 15) * 0.2 * smooth((rise.t - 0.85) / 0.15) * smooth((1.6 - rise.t) / 0.3);   // she shakes her head
  P.head = look.normalize().multiplyScalar(27 * SIZE).applyQuaternion(turn).add(off(0, 46)).add(P.hips);
  for (const name in J) { J[name].p.copy(P[name].applyMatrix4(frame)); J[name].was.copy(J[name].p); }
  body.chest.p.addVectors(J.shoulderLeft.p, J.shoulderRight.p).multiplyScalar(0.5);
  body.hips.p.addVectors(J.hipLeft.p, J.hipRight.p).multiplyScalar(0.5);
  if (rise.t >= keys[keys.length - 1].t) climbOn();
}

// She stands: from here on it is an ordinary rest on a platform
function climbOn() {
  const J = ragdoll.joints;
  body.chest.p.copy(model.bones.chest.position);
  body.hips.p.copy(model.bones.hips.position);
  SIDES.forEach((s, i) => { body.hands[i].p.copy(J["hand" + s].p); body.feet[i].p.copy(J["foot" + s].p); });
  for (const w of allWeights) w.v.set(0, 0, 0);
  for (const limb in bends) bends[limb].set(0, 0, 0);   // elbows and knees start from how she stands now, not from before the fall
  body.feet.forEach((f) => { f.step = f.place = f.now = null; });
  body.tilt = 0;
  body.turn = game.at.a - view.cam;
  Object.assign(ragdoll, { on: false, floor: null });
  Object.assign(game, { mode: "platform", hand: 1, swing: 0, holdLeft: 1, landed: false, landTime: 0, walk: { dir: 0, last: 1, speed: 0, moved: 0, look: 0, aimNext: false } });
  race.rise = null;
  suggestTarget();
}

// ---------- The finish line ----------

// pegs: how many hold it up, links: pieces between two pegs, out: how far it is from the middle of the bark, give: how far she can push it up before it tears
const TAPE = { pegs: 8, links: 12, tall: 34, out: 46, give: 30 };
const TAPE_STEP = 1 / 240;
const tapeTexture = makeTexture(makeCanvas(1024, 256, (g, w, h) => {
  g.fillStyle = "#fffaf0";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#17120f";
  const box = 32;
  for (let x = 0; x < w / box; x++) for (const y of [0, 1, 6, 7]) if ((x + y) % 2) g.fillRect(x * box, y * box, box, box);
  g.fillStyle = "#d8361f";
  g.font = "bold 116px 'Lilita One', 'Arial Black', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const x of [0.25, 0.75]) g.fillText("FINISH", w * x, h / 2 + 6);
}));
tapeTexture.wrapS = THREE.RepeatWrapping;
const tapeMaterial = new THREE.MeshStandardMaterial({ map: tapeTexture, side: THREE.DoubleSide, roughness: 0.8 });

// A tape around the whole tree, tied to pegs in the bark. It is a chain of links that goes round and ends where it starts.
function addTape(section) {
  const { h } = section.finish, group = new THREE.Group(), { own } = section.model.userData;
  const count = TAPE.pegs * TAPE.links, turn = section.finish.a + Math.PI / TAPE.pegs, wide = (Math.PI * 2) / count;
  for (let i = 0; i < TAPE.pegs; i++) {
    const a = turn + i * TAPE.links * wide, peg = makeTube([place(a, R - 14, h - 16), place(a, R + 20, h - 5), place(a, R + TAPE.out - 7, h + 2)], 6.5, 4.5, 8, 9);
    const m = new THREE.Mesh(peg, postMaterial);
    m.castShadow = m.receiveShadow = true;
    own.push(peg);
    group.add(m);
  }
  const links = Array.from({ length: count }, (_, k) => {
    const t = (k % TAPE.links) / TAPE.links, p = place(turn + k * wide, R + TAPE.out, h - Math.sin(t * Math.PI) * 5);
    return { p, was: p.clone(), rest: p.clone(), side: new THREE.Vector3(0, 1, 0), tied: k % TAPE.links === 0, free: Math.sin(t * Math.PI) };
  });
  const g = new THREE.BufferGeometry(), uv = [], index = [];
  for (let k = 0; k <= count; k++) uv.push(k / TAPE.links, 1, k / TAPE.links, 0);
  for (let k = 0; k < count; k++) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array((count + 1) * 6), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  own.push(g);
  const cloth = new THREE.Mesh(g, tapeMaterial);
  cloth.castShadow = cloth.receiveShadow = true;
  cloth.frustumCulled = false;
  group.add(cloth);
  section.model.add(group);
  // hit: she touches it. loose: the links that move, from one peg to another. cut: the tape is torn after this link
  race.tape = { h, links, g, long: links[0].p.distanceTo(links[1].p), hit: false, loose: null, cut: -1, spare: 0, time: 0 };
  drawTape();
}

const linkAt = (k) => race.tape.links[((k % race.tape.links.length) + race.tape.links.length) % race.tape.links.length];

const _tapeAlong = new THREE.Vector3(), _tapeSide = new THREE.Vector3(), _tapeTurn = new THREE.Quaternion(), _tapeBefore = new THREE.Vector3();
function drawTape() {
  const { tape } = race, { links, g, loose, cut } = tape, p = g.attributes.position, count = links.length;
  const put = (k, l) => {
    p.setXYZ(k * 2, l.p.x + l.side.x * TAPE.tall / 2, l.p.y + l.side.y * TAPE.tall / 2, l.p.z + l.side.z * TAPE.tall / 2);
    p.setXYZ(k * 2 + 1, l.p.x - l.side.x * TAPE.tall / 2, l.p.y - l.side.y * TAPE.tall / 2, l.p.z - l.side.z * TAPE.tall / 2);
  };
  if (loose) {
    // From each peg to the tear: the tape stands up at the peg, and bends along without sudden turns
    const bend = (from, to) => {
      const step = Math.sign(to - from) || 1;
      _tapeSide.set(0, 1, 0);
      _tapeBefore.subVectors(linkAt(from + step).rest, linkAt(from).rest).normalize();
      for (let k = from; k !== to + step; k += step) {
        const last = k === to;
        _tapeAlong.subVectors(linkAt(last ? k : k + step).p, linkAt(k === from ? k : k - step).p).normalize();
        _tapeSide.applyQuaternion(_tapeTurn.setFromUnitVectors(_tapeBefore, _tapeAlong));
        _tapeBefore.copy(_tapeAlong);
        // The end curls and twists a little in the air
        const far = Math.abs(k - from) / Math.max(1, Math.abs(to - from)), torn = cut < 0 ? 0 : smooth(tape.time / 0.5);
        linkAt(k).side.copy(_tapeSide).applyAxisAngle(_tapeAlong, step * torn * far * far * (0.55 + 0.3 * Math.sin(tape.time * 2.6 - far * 2.5)));
      }
    };
    const middle = cut < 0 ? Math.round((loose[0] + loose[1]) / 2) : cut;
    bend(loose[0], middle);
    bend(loose[1], middle + 1);
  }
  links.forEach((l, k) => put(k, l));
  put(count, links[0]);
  p.needsUpdate = true;
  g.computeVertexNormals();
}

// What pushes against the tape: her head, body and arms
const TAPE_PUSH = [
  [() => model.head, [0, 9, 0], 17], [() => model.bones.chest, [0, -4, 0], 20], [() => model.bones.hips, [0, 0, 0], 20],
  ...[0, 1].flatMap((i) => [[() => model.hands[i], [0, 0, 0], 8], [() => model.bones["fore" + SIDES[i]], [0, 0, 0], 8]]),
].map(([find, at, size]) => ({ find, at: new THREE.Vector3(...at).multiplyScalar(SIZE), size: size * SIZE, p: new THREE.Vector3(), was: null, now: new THREE.Vector3() }));

// She touches the tape. It comes off a peg that is right beside her, so there is always some tape on both sides of her
function touchTape() {
  const { tape } = race, { links } = tape, spot = rig.localToWorld(body.chest.p.clone()).setY(tape.h);
  tape.hit = true;
  tape.middle = links.reduce((best, l, k) => (l.p.distanceTo(spot) < links[best].p.distanceTo(spot) ? k : best), 0);
  const beside = 5;
  for (let k = -beside; k <= beside; k++) linkAt(tape.middle + k).tied = false;
  let from = tape.middle, to = tape.middle + 1;
  while (!linkAt(from).tied) from--;
  while (!linkAt(to).tied) to++;
  tape.loose = [from, to];
}

// The tape tears where she pushed it. Nothing else changes, so both ends go on the way they were already moving
function tearTape() {
  const { tape } = race, count = tape.links.length;
  tape.cut = tape.middle;
  const gone = ((tape.cut % count) + count) % count;
  tape.g.setIndex(Array.from(tape.g.index.array).filter((_, i) => Math.floor(i / 6) !== gone));
  tape.time = 0;
  throwConfetti(body.chest.p, 60);
}

function stepTape() {
  const { tape } = race, { loose, cut } = tape, d = TAPE_STEP, torn = cut >= 0;
  for (let k = loose[0] + 1; k < loose[1]; k++) {
    const l = linkAt(k);
    _tapeAlong.subVectors(linkAt(torn && k === cut ? k : k + 1).p, linkAt(torn && k === cut + 1 ? k : k - 1).p).normalize();
    // Air holds back the flat side of the tape much more than its edge
    const flatSide = _tapeBefore.crossVectors(_tapeAlong, l.side).normalize(), v = _tapeSide.subVectors(l.p, l.was);
    const across = v.dot(flatSide);
    v.addScaledVector(flatSide, -across).multiplyScalar(Math.exp(-2.2 * d)).addScaledVector(flatSide, across * Math.exp(-7 * d));
    v.clampLength(0, 330 * d);
    l.was.copy(l.p);
    l.p.add(v);
    if (torn) {
      l.p.y -= 430 * d * d;
      l.p.addScaledVector(flatSide, Math.sin(tape.time * 4.2 - Math.abs(k - cut) * 0.45) * 70 * d * d);   // a light breeze
    } else l.p.addScaledVector(_tapeAlong.subVectors(l.rest, l.p), 60 * d * d);
  }
  for (let round = 0; round < 10; round++) {
    for (let k = loose[0]; k < loose[1]; k++) {
      if (torn && k === cut) continue;
      const a = linkAt(k), b = linkAt(k + 1), long = _tapeAlong.subVectors(b.p, a.p).length() || 0.001;
      // It stretches a little before it tears
      const goal = torn ? tape.long : clamp(long, tape.long, tape.long * 1.12), pull = (long - goal) / long;
      a.p.addScaledVector(_tapeAlong, a.tied ? 0 : pull * (b.tied ? 1 : 0.5));
      b.p.addScaledVector(_tapeAlong, b.tied ? 0 : -pull * (a.tied ? 1 : 0.5));
    }
    // No sharp folds: links that are 2 or 5 apart can't come much closer together. Once torn, the tape is stiffer and straightens itself
    for (const [apart, least, soft] of torn ? [[2, 1.96, 0.3], [5, 4.6, 0.12]] : [[2, 1.9, 0.25]]) {
      for (let k = loose[0]; k + apart <= loose[1]; k++) {
        if (torn && k <= cut && k + apart > cut) continue;
        const a = linkAt(k), b = linkAt(k + apart), long = _tapeAlong.subVectors(b.p, a.p).length() || 0.001;
        if (long >= tape.long * least) continue;
        const push = ((tape.long * least - long) / long) * soft;
        if (!a.tied) a.p.addScaledVector(_tapeAlong, -push);
        if (!b.tied) b.p.addScaledVector(_tapeAlong, push);
      }
    }
  }
  for (let k = loose[0] + 1; k < loose[1]; k++) {
    const l = linkAt(k);
    for (const o of TAPE_PUSH) {
      const far = _tapeAlong.subVectors(l.p, o.p).length() || 0.001;
      // She pushes it softly out of the way: a part of the way in each small step
      if (far >= o.size + 8) continue;
      const push = (o.size + 8 - far) * 0.12;
      if (!torn) l.p.addScaledVector(_tapeAlong, push / far);
      else {
        // A torn end slides over her, away from the tree, and isn't squeezed together sideways
        const m = place(0, 0, l.p.y);
        l.p.addScaledVector(_tapeAlong.set(l.p.x - m.x, 0, l.p.z - m.z).normalize(), push);
      }
    }
    const m = place(0, 0, l.p.y), x = l.p.x - m.x, z = l.p.z - m.z, out = Math.hypot(x, z) || 1, least = trunkRadius(Math.atan2(x, z), l.p.y) + 10;
    if (out < least) {
      // It rubs along the bark
      l.p.x = m.x + (x / out) * least;
      l.p.z = m.z + (z / out) * least;
      l.was.lerp(l.p, 0.03);
    }
  }
}

function updateTape(dt) {
  const { tape } = race;
  if (!tape) return;
  const { move } = game, flying = game.mode === "dyno" && move.caught && move.to.finish;
  rig.updateMatrixWorld(true);
  for (const o of TAPE_PUSH) {
    o.find().localToWorld(o.now.copy(o.at));
    if (!o.was) o.was = o.now.clone();
  }
  if (!tape.hit) {
    const top = Math.max(...TAPE_PUSH.slice(0, 1).concat(TAPE_PUSH.slice(3)).map((o) => o.now.y + o.size));
    if (flying && top > tape.h - TAPE.tall / 2) touchTape();
  }
  // A light wind
  tape.links.forEach((l, k) => { if (!tape.loose || !inLoose(k)) { l.was.copy(l.p); l.p.copy(l.rest); l.p.y += Math.sin(view.time * 2.3 + k * 0.6) * 1.6 * l.free; } });
  if (tape.hit) {
    // Time goes slower while she flies through, and then slowly back to normal
    const slow = tape.cut < 0 ? 0.42 : mix(0.42, 1, smooth((tape.time - 0.25) / 0.6));
    if (slow < 1) game.speed = Math.max(slow, game.speed + (slow - game.speed) * 0.25);
    const from = tape.spare;
    tape.spare += dt;
    const steps = Math.floor(tape.spare / TAPE_STEP);
    for (let i = 0; i < steps; i++) {
      const t = dt > 0 ? clamp(((i + 1) * TAPE_STEP - from) / dt, 0, 1) : 1;
      for (const o of TAPE_PUSH) o.p.lerpVectors(o.was, o.now, t);
      stepTape();
      tape.time += TAPE_STEP;
      if (tape.cut < 0 && (linkAt(tape.middle).p.y > tape.h + TAPE.give || body.chest.p.y > tape.h - 8 || !flying)) tearTape();
    }
    tape.spare -= steps * TAPE_STEP;
  }
  for (const o of TAPE_PUSH) o.was.copy(o.now);
  drawTape();
}
function inLoose(k) {
  const { loose, links } = race.tape, n = links.length;
  return ((k - loose[0]) % n + n) % n < loose[1] - loose[0];
}

// ---------- Confetti ----------

const CONFETTI = 220;
const confetti = { mesh: null, bits: Array.from({ length: CONFETTI }, () => ({ p: V(), v: V(), spin: 0, turn: 0, life: 0 })), next: 0 };
{
  confetti.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(6, 9), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETTI);
  confetti.mesh.frustumCulled = false;
  confetti.mesh.visible = false;
  const colours = ["#ffc93c", "#9be15d", "#ff5a6e", "#4db8ff", "#fff6df", "#c77dff"].map((c) => new THREE.Color(c));
  for (let i = 0; i < CONFETTI; i++) confetti.mesh.setColorAt(i, colours[i % colours.length]);
  rig.add(confetti.mesh);
}
function throwConfetti(p, count) {
  for (let i = 0; i < count; i++) {
    const b = confetti.bits[confetti.next++ % CONFETTI], a = Math.random() * 6.283, fast = 90 + Math.random() * 260;
    b.p.copy(p).add(_wind.set(Math.random() * 190 - 95, 20 + Math.random() * 60, 10));
    b.v.set(Math.cos(a) * fast, 120 + Math.random() * 300, Math.sin(a) * fast * 0.5 + 90);
    Object.assign(b, { spin: 4 + Math.random() * 9, turn: Math.random() * 6, life: 3 + Math.random() * 2 });
  }
}
function updateConfetti(dt) {
  confetti.mesh.visible = false;
  confetti.bits.forEach((b, i) => {
    b.life -= dt;
    if (b.life > 0) {
      confetti.mesh.visible = true;
      b.v.multiplyScalar(Math.exp(-2.2 * dt));
      b.v.y -= 190 * dt;
      b.p.addScaledVector(b.v, dt);
      b.p.x += Math.sin(b.turn * 0.7) * 22 * dt;
      b.turn += b.spin * dt;
    }
    helper.position.copy(b.p);
    helper.rotation.set(b.turn, b.turn * 0.6, i);
    helper.scale.setScalar(clamp(b.life * 2, 0.0001, 1));
    helper.updateMatrix();
    confetti.mesh.setMatrixAt(i, helper.matrix);
  });
  confetti.mesh.instanceMatrix.needsUpdate = true;
}

// ---------- Playing ----------

function newRace() {
  Object.assign(race, { time: 0, won: false, rise: null });
  ragdoll.floor = null;
  confetti.bits.forEach((b) => { b.life = 0; });
}

const raceClock = () => `${Math.floor(race.time / 60)}:${String(Math.floor(race.time % 60)).padStart(2, "0")}`;

function winRace() {
  race.won = true;
  throwConfetti(body.chest.p, 90);
  endGame("You won the race!");
  say("Finish!");
  $("over").querySelector(".metres").innerHTML = `<b>${raceClock()}</b>`;   // the time counts, not the height
  $("over").querySelector(".record").textContent = "Your time";
  game.newBest = true;   // for the sound
}

function updateRace(dt) {
  if (!race.on || game.mode === "title") return;
  if (!race.won && game.moves) race.time += dt;
  updateTape(dt);
  updateConfetti(dt);
  if (game.mode !== "fall" || game.over) return;
  if (ragdoll.landed) game.landTime += dt;
  if (game.landTime < SETTINGS.raceLieSeconds) return;
  // On the ground on the far side of the tree she is carried to the front, behind a cloud
  const far = game.at.ground && Math.abs(turnBetween(body.chest.p.x || body.chest.p.z ? view.cam + Math.atan2(body.chest.p.x, body.chest.p.z) : 0, game.at.a)) > 0.7;
  if (far && game.landTime < SETTINGS.raceLieSeconds + 0.35) { $("cloud").classList.add("show"); return; }
  if (far) {
    view.cam = game.at.a;
    placeClimber(game.at);
    cam.ready = false;
    $("cloud").classList.remove("show");
    drawClimberModel();
    startRagdoll(new THREE.Vector3());
    ragdoll.floor = game.at.h;
  }
  startRising();
}
