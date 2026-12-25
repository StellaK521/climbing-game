// Races: a fall takes you back to the last platform, and there is a finish line around the tree.
// Friends race each other in a party (party.js). Adding ?race to the address of the game is for trying a race on your own.

const RACE_ALONE = new URLSearchParams(location.search).has("race");
// In a race and in the training gym a fall takes her back to the last platform. Everywhere else it ends the climb
const fallsToPlatform = () => race.on || onGym();
const race = { on: RACE_ALONE, time: 0, wait: 0, won: false, tape: null, rise: null };

// ---------- Falling back to the last platform ----------

// Where she lands: the last platform she got to, on a spot between the gaps and away from a chest
function landingPlace() {
  const c = body.chest.p, m = flat({ a: 0, rad: 0, h: c.y }), a = view.cam + Math.atan2(c.x - m.x, c.z - m.z);
  // The ledges in the gym are side by side, so there it is the one where she stood last
  const { rested } = game, last = onGym() && rested && !rested.ground && rested.h < c.y - 40 ? rested : null;
  const deck = last || tree.platforms.reduce((best, d) => (d.h < c.y - 40 && d.h <= game.highest + 1 && (!best || d.h > best.h) ? d : best), null);
  if (!deck) {
    const ground = tree.points.find((p) => p.ground), side = clamp(turnBetween(0, a), -0.25, 0.25);
    return { ...ground, a: side, camA: side };
  }
  let side = a;
  if (!deck.ledge) {
    for (let off = 0; off < Math.PI; off += 0.05) {
      const free = [a + off, a - off].find((s) => gapNear(deck, s) > 0.42 && chestsOn(deck).every((c) => Math.abs(turnBetween(c.a, s)) > 0.5));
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
  { t: 2.15, face: 0, hips: [0, 70, 0], back: [0, 1, 0.02], look: [0, 1, 0], hands: [[-22, 73, 3], [22, 73, 3]], elbows: [[-34, 80, -20], [34, 80, -20]], feet: [[-13, 6, 0], [13, 6, 0]], knees: [[-13, 40, 40], [13, 40, 40]] },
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
    P["shoulder" + s] = off((k ? 15.5 : -15.5) * (isGirl() ? GIRL_SHOULDER : 1), 46).add(P.hips);
    P["hip" + s] = off(k ? 8 : -8, 0).add(P.hips);
    bendLimb(P["shoulder" + s], P["elbow" + s], P["hand" + s], clamp(P["shoulder" + s].distanceTo(P["hand" + s]) / 1.93, ARM * armRelaxed(), ARM));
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

// She stands, with all her strength back: from here on it is an ordinary rest on a platform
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
  Object.assign(game, { mode: "platform", strength: maxStrength(), tired: 0, hand: 1, swing: 0, holdLeft: 1, landed: false, landTime: 0, walk: { dir: 0, last: 1, speed: 0, moved: 0, look: 0, aimNext: false } });
  race.rise = null;
  suggestTarget();
}

// ---------- The finish line ----------

// pegs: how many hold it up, links: pieces between two pegs, out: how far it is from the middle of the bark,
// near: how close below it she is when it breaks, fall: seconds until both ends hang down
const TAPE = { pegs: 8, links: 12, tall: 34, out: 46, near: 75, fall: 0.75 };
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
    const a = turn + k * wide, y = h - Math.sin(((k % TAPE.links) / TAPE.links) * Math.PI) * 5;
    return { a, y, p: place(a, R + TAPE.out, y), side: new THREE.Vector3(0, 1, 0) };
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
  // cut: the tape is torn after this link. ends: the pegs that both torn ends hang from
  race.tape = { h, links, g, wide, long: links[0].p.distanceTo(links[1].p), cut: -1, ends: null, time: 0 };
  drawTape();
}

const linkAt = (k) => race.tape.links[((k % race.tape.links.length) + race.tape.links.length) % race.tape.links.length];

function drawTape() {
  const { links, g } = race.tape, p = g.attributes.position;
  for (let k = 0; k <= links.length; k++) {
    const l = linkAt(k), half = TAPE.tall / 2;
    p.setXYZ(k * 2, l.p.x + l.side.x * half, l.p.y + l.side.y * half, l.p.z + l.side.z * half);
    p.setXYZ(k * 2 + 1, l.p.x - l.side.x * half, l.p.y - l.side.y * half, l.p.z - l.side.z * half);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
}

// The tape breaks right above her. Each end then hangs from the next peg that isn't right beside her
function breakTape(spot) {
  const { tape } = race, { links } = tape, count = links.length, beside = 5;
  const cut = links.reduce((best, l, k) => (l.p.distanceTo(spot) < links[best].p.distanceTo(spot) ? k : best), 0);
  let from = cut - beside, to = cut + 1 + beside;
  while (from % TAPE.links) from--;
  while (to % TAPE.links) to++;
  tape.cut = cut;
  tape.ends = [from, to];
  tape.g.setIndex(Array.from(tape.g.index.array).filter((_, i) => Math.floor(i / 6) !== cut % count));
}

// One torn end swings down from its peg, once, and then hangs still
function dropEnd(peg, last) {
  const { tape } = race, step = Math.sign(last - peg), count = Math.abs(last - peg);
  let a = linkAt(peg).a, down = 0;
  for (let i = 1; i <= count; i++) {
    const l = linkAt(peg + i * step), far = i / count;
    // The loose side goes first, and the tape bends softly over the peg
    const turn = smooth((tape.time / TAPE.fall - (1 - far) * 0.25) / 0.75) * smooth(i / 4) * Math.PI / 2;
    a += step * tape.wide * Math.cos(turn);
    down += tape.long * Math.sin(turn);
    const y = l.y - down, rad = Math.max(R + TAPE.out, trunkRadius(a, y) + 10);
    l.p.copy(place(a, rad, y));
    l.side.subVectors(place(a + step * 0.01, rad, y), l.p).normalize().multiplyScalar(Math.sin(turn));
    l.side.y += Math.cos(turn);
  }
}

const _tapeSpot = new THREE.Vector3();
function updateTape(dt) {
  const { tape } = race;
  if (!tape) return;
  if (tape.cut < 0) {
    const { move } = game;
    if (game.mode !== "dyno" || !move.caught || !pastFinish(move.to)) return;
    rig.updateMatrixWorld(true);
    const top = Math.max(...[model.head, ...model.hands].map((o) => o.getWorldPosition(_tapeSpot).y));
    if (top < tape.h - TAPE.tall / 2 - TAPE.near) return;
    breakTape(rig.localToWorld(body.chest.p.clone()).setY(tape.h));
  }
  if (tape.time >= TAPE.fall) return;
  tape.time = Math.min(TAPE.fall, tape.time + dt);
  dropEnd(tape.ends[0], tape.cut);
  dropEnd(tape.ends[1], tape.cut + 1);
  drawTape();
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
  closePodium();   // see podium.js
}

const raceClock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

// Everyone finds the same boost in the same chest. The magnet is only for coins, so it stays out.
// A trampoline does not fit on a branch, and these two need other players: see lasso.js and banana.js
function raceBoost(chest) {
  const some = ["chalk", ...(chest.loose ? [] : ["trampoline"]), ...(party.on ? ["lasso", "banana"] : [])];
  return some[Math.floor(makeRandom(tree.seed + Math.round(chest.h) * 7 + Math.round(chest.a * R))() * some.length)];
}

// Any hold above the line will do, not only the big ones that are there for it
const pastFinish = (p) => Boolean(race.on && tree.finish && p.h > tree.finish.h);

function winRace() {
  race.won = true;
  if (party.on) party.finished();
  throwConfetti(body.chest.p, 90);
  endGame("You won the race!");
  say("Finish!");
}

function updateRace(dt) {
  if (game.mode === "title" || !fallsToPlatform()) return;
  if (race.on) {
    if (party.on) party.clock();
    else if (!race.won && game.moves) race.time += dt;
    updateTape(dt);
    updateConfetti(dt);
    if (podium.coming) toPodium(dt);
    if (race.won) {
      if (!party.on && !podium.coming && game.overTime > 2.2) goToPodium(pretendResults());
      return;
    }
  }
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
