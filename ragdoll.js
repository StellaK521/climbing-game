// How she falls: a ragdoll. Her joints are weights joined by sticks. They fall, bump into
// the trunk and the ground, and drag each other along. What she does herself in a fall is in muscles.js.

const ragdoll = { on: false, joints: null, sticks: [], landed: false, hits: 0, time: 0, spare: 0, floor: null, toes: 0 };   // floor: how high the platform is that she lands on in a race

// Only the player's own climber can be fat. The characters are all trained.
const fallsHeavy = () => !playingAs() && currentBuild() === 0;

{
  // How wide she is at each joint, so that no part of her sinks into the ground
  const wide = { shoulder: 12, hip: 14, elbow: 5.5, hand: 5, knee: 10.5, foot: 6, head: 13 };
  // How easily each joint is moved: her body is heavy, and her hands and feet are light
  const light = { shoulder: 0.6, hip: 0.5, elbow: 1.6, hand: 2.2, knee: 1.1, foot: 1.7, head: 1 };
  ragdoll.joints = {};
  const add = (name, kind) => { ragdoll.joints[name] = { p: new THREE.Vector3(), was: new THREE.Vector3(), wide: wide[kind] * SIZE, light: light[kind], kind }; };
  add("head", "head");
  for (const s of SIDES) for (const kind of ["shoulder", "elbow", "hand", "hip", "knee", "foot"]) add(kind + s, kind);

  const J = ragdoll.joints;
  // A stick keeps two joints at a distance. "least" and "most" let it give, as a share of its length.
  const stick = (a, b, long, least = 1, most = 1, part = "") => ragdoll.sticks.push({ a: J[a], b: J[b], least: long * SIZE * least, most: long * SIZE * most, part, made: [long * SIZE * least, long * SIZE * most] });
  // Arms and shoulders are not as long on everybody: startRagdoll() makes them fit
  const arm = 31 * ARM_RELAXED;
  stick("shoulderLeft", "shoulderRight", 31, 1, 1, "shoulders");
  stick("hipLeft", "hipRight", 16);
  const back = 46;
  for (const s of SIDES) {
    const o = s === "Left" ? "Right" : "Left";
    stick("shoulder" + s, "hip" + s, Math.hypot(back, 7.5), 0.94);
    stick("shoulder" + s, "hip" + o, Math.hypot(back, 23.5), 0.94);
    stick("shoulder" + s, "elbow" + s, arm, 1, 1, "arm");
    stick("elbow" + s, "hand" + s, arm, 1, 1, "arm");
    stick("hip" + s, "knee" + s, 33);
    stick("knee" + s, "foot" + s, 33);
    stick("shoulder" + s, "head", Math.hypot(15.5, 27), 0.9, 1.04);
    stick("hip" + s, "head", Math.hypot(8, 74), 0.82, 1.03);
    // Arms and legs cannot fold flat, and stay out of her body
    stick("shoulder" + s, "hand" + s, 2 * arm, 0.4, 1, "arm");
    stick("hip" + s, "foot" + s, 66, 0.5);
    stick("shoulder" + s, "knee" + s, 60, 0.6, 9);
    stick("hand" + s, "hip" + o, 26, 1, 9);
    stick("elbow" + s, "shoulder" + o, 34, 1, 9);
  }
  stick("kneeLeft", "kneeRight", 19, 1, 2.9);
  stick("footLeft", "footRight", 13, 1, 9);
}

for (const s of SIDES) {
  ragdoll.joints["elbow" + s].end = ragdoll.joints["hand" + s];
  ragdoll.joints["knee" + s].end = ragdoll.joints["foot" + s];
}
{
  const J = ragdoll.joints, pairs = SIDES.flatMap((s) => [["shoulder", "elbow"], ["elbow", "hand"], ["hip", "knee"], ["knee", "foot"], ["shoulder", "hip"]].map(([a, b]) => ({ a: J[a + s], b: J[b + s] })));
  ragdoll.limbs = pairs;   // what is solid between two joints
}
const allJoints = Object.values(ragdoll.joints);

// Lets go of everything. velocity is how she is moving at that moment.
function startRagdoll(velocity) {
  const J = ragdoll.joints, { bones, hands, shoes, head } = model;
  const centre = body.chest.p;
  drawClimberModel();   // so the joints start exactly where she is now
  SIDES.forEach((s, i) => {
    J["shoulder" + s].p.copy(bones["arm" + s].position);
    J["elbow" + s].p.copy(bones["fore" + s].position);
    J["hand" + s].p.copy(hands[i].position);
    J["hip" + s].p.copy(bones["thigh" + s].position);
    J["knee" + s].p.copy(bones["shin" + s].position);
    J["foot" + s].p.copy(shoes[i].position);
  });
  const girl = isGirl();
  for (const s of ragdoll.sticks) {
    if (!s.part) continue;
    const size = !girl ? 1 : s.part === "arm" ? GIRL_ARM / ARM_RELAXED : GIRL_SHOULDER;
    s.least = s.made[0] * size;
    s.most = s.made[1] * size;
  }
  J.head.p.copy(head.position).add(new THREE.Vector3(0, 9 * SIZE, 0).applyQuaternion(head.quaternion));

  // She tips away from the wall, a bit to one side
  const turn = new THREE.Vector3(0.9 + Math.random() * 1.1, Math.random() * 1.6 - 0.8, game.fallTurn * (0.5 + Math.random() * 0.9));
  for (const j of allJoints) {
    const v = turn.clone().cross(j.p.clone().sub(centre)).add(velocity);
    j.was.copy(j.p).addScaledVector(v, -RAG_STEP);
  }
  Object.assign(ragdoll, { slide: false, shove: 0, deck: null, on: true, landed: false, hits: 0, time: 0, spare: 0, floor: null });
  muscles.begin();
}

const RAG_STEP = 1 / 240;
const _move = new THREE.Vector3(), _axis = new THREE.Vector3();

// Out of the rock, without the speed that took her in. From the top she slides outwards, and then falls on
const _bump = new THREE.Vector3();
function bumpLedge(j) {
  _bump.copy(j.p);
  const way = outOfLedges(_bump, j.wide);
  if (!way) return;
  if (way === "top") {
    if (!ragdoll.slide) sound.brush();
    ragdoll.slide = true;
    ragdoll.shove = 0.35;
  }
  _bump.sub(j.p);
  const deep = _bump.length() || 1;
  j.p.add(_bump);
  j.was.add(_bump);
  _bump.divideScalar(deep);
  const into = _move.subVectors(j.p, j.was).dot(_bump);
  if (into < 0) j.was.addScaledVector(_bump, into);
}
// The middle of an arm, a leg or her back can touch an edge too
function bumpLimb(s) {
  _bump.addVectors(s.a.p, s.b.p).multiplyScalar(0.5);
  const wide = Math.min(s.a.wide, s.b.wide) * 0.9, x = _bump.x, y = _bump.y, z = _bump.z;
  if (!outOfLedges(_bump, wide)) return;
  _bump.x -= x; _bump.y -= y; _bump.z -= z;
  for (const j of [s.a, s.b]) { j.p.add(_bump); j.was.addScaledVector(_bump, 0.9); }
}

function stepRagdoll() {
  const dt = RAG_STEP;
  ragdoll.time += dt;
  if (iceBlock.topple(dt)) return;   // frozen on a ledge: see ice-block.js
  let hardest = 0, where = null;
  const { floor } = ragdoll, planks = floor !== null;
  if (planks) raceWind(dt);
  for (const j of allJoints) {
    _move.subVectors(j.p, j.was);
    if (game.landTime > 1) _move.multiplyScalar(leopard.grip ? 0.985 : 0.96);   // settle down and lie still
    const fast = _move.length(), most = SETTINGS.fallSpeed * dt;
    if (fast > most) _move.multiplyScalar(most / fast);
    j.was.copy(j.p);
    j.p.add(_move);
    j.p.y -= 1150 * dt * dt;
    if (!ragdoll.landed) {
      // Drift out from the tree, clear of the platforms
      const a = flat({ a: 0, rad: 0, h: j.p.y }), x = j.p.x - a.x, z = j.p.z - a.z, out = Math.hypot(x, z) || 1;
      if (ragdoll.slide) { j.p.x += (x / out) * 1900 * dt * dt; j.p.z += (z / out) * 1900 * dt * dt; }
      if (!planks && out < R + (onSea() ? 290 : 180) && (j.p.y > 260 || onSea())) { j.p.x += (x / out) * 420 * dt * dt; j.p.z += (z / out) * 420 * dt * dt; }
    }
  }

  muscles.step();

  for (let round = 0; round < 6; round++) {
    for (const s of iceBlock.on ? iceBlock.sticks : ragdoll.sticks) {
      _move.subVectors(s.b.p, s.a.p);
      const long = _move.length() || 0.001, goal = clamp(long, s.least, s.most);
      if (goal === long) continue;
      _move.multiplyScalar((long - goal) / long / (s.a.light + s.b.light));
      s.a.p.addScaledVector(_move, s.a.light);
      s.b.p.addScaledVector(_move, -s.b.light);
    }
    if (round === 2) muscles.knees();
  }

  if (onCap() && !planks && !ragdoll.landed) {
    for (const s of ragdoll.limbs) bumpLimb(s);
    if (ragdoll.shove > 0 && (ragdoll.shove -= dt) <= 0) ragdoll.slide = false;
  }
  leopard.hold();   // on the snowy mountain: see leopard.js

  const { deck } = ragdoll;
  for (const j of allJoints) {
    // The trunk and its roots
    const a = flat({ a: 0, rad: 0, h: j.p.y }), x = j.p.x - a.x, z = j.p.z - a.z, out = Math.hypot(x, z) || 1;
    const angle = Math.atan2(x, z) + view.cam;
    let bark = out < R + 260 ? barkOut(angle, Math.max(0, j.p.y)) + j.wide : 0;
    // She falls past the icicles under a ledge, not through them
    if (onSnow() && deck && !ragdoll.landed && j.p.y < deck.h - 12 && j.p.y > deck.h - 72 && coveredBy(deck, angle)) {
      const edge = ledgeEdge(deck, angle) - 4 + j.wide;
      if (out < edge && out > edge - 40) bark = Math.max(bark, mix(out, edge, 0.12));
    }
    if (out < bark) {
      j.p.x = a.x + (x / out) * bark;
      j.p.z = a.z + (z / out) * bark;
      j.was.lerp(j.p, 0.02);
    }
    // The wind keeps her above the bank, so she never lands in the lake, and falls beside the sea cliff
    const drift = onRock() && !leopard.grip ? out - R - (onSea() ? 330 : 170) : 0;
    if (drift > 0) {
      const pull = Math.min(drift, 200) * 0.006;
      j.was.x += (j.p.x - j.was.x) * 0.03;
      j.was.z += (j.p.z - j.was.z) * 0.03;
      j.p.x -= (x / out) * pull * 0.35;
      j.p.z -= (z / out) * pull * 0.35;
    }
    // On El Capitan the ledges are solid from every side: she bumps into them and slides off
    if (onCap() && !planks && !ragdoll.landed) bumpLedge(j);
    // Planks are solid too: she lands on them, and slides off the edge
    if (deck && !deck.small && deck !== iceBlock.from && (!deck.ledge || coveredBy(deck, angle)) && out < PLATFORM_RAD + j.wide && j.p.y < deck.h + j.wide && j.was.y > deck.h - 6) {
      if (!ragdoll.slide) { ragdoll.slide = true; sound.brush(); }
      j.p.y = j.was.y = deck.h + j.wide;
    }
    if (onSea() && !planks) {
      if (onStartRock(angle, out) && j.p.y < j.wide && j.p.y > -20) {
        ragdoll.slide = true;   // the rock at the bottom: she slides off into the water
        j.p.y = j.was.y = j.wide;
      } else if (j.p.y < SEA) {
        // The water stops her, and she floats
        const speed = (j.was.y - j.p.y) / dt;
        if (speed > hardest) { hardest = speed; where = j.p; }
        j.was.lerp(j.p, 0.05);
        j.p.y += (1170 + (SEA - j.p.y) * 15) * dt * dt;
      }
      continue;
    }
    // The ground stops her, rubs, and gives back a very small bounce
    const low = (floor || 0) + j.wide;
    // Over the edge of a platform her arms and legs hang down. Her neck holds up her head, and her body stays on the planks.
    // An elbow or a knee can only go down there after the hand or the foot
    const trunk = j.kind === "head" || j.kind === "shoulder" || j.kind === "hip";
    const past = floor && !(j.end && j.end.p.y >= floor) && (trunk ? out > PLATFORM_RAD + 90 : out > PLATFORM_RAD + j.wide || j.was.y < low - 14);
    if (past && out < PLATFORM_RAD + j.wide && j.p.y < low - 2 && j.p.y > low - 90) {
      // An arm that hangs over the edge stays in front of it, and does not swing in under the planks
      j.p.x += (x / out) * Math.min(4, PLATFORM_RAD + j.wide - out);
      j.p.z += (z / out) * Math.min(4, PLATFORM_RAD + j.wide - out);
      j.was.lerp(j.p, 0.5);
    }
    if (j.p.y < low && !past) {
      const speed = (j.was.y - j.p.y) / dt;
      if (speed > hardest) { hardest = speed; where = j.p; }
      j.p.y = low;
      j.was.y = j.p.y - Math.min(speed * 0.16, 150) * dt;
      j.was.x += (j.p.x - j.was.x) * 0.055;
      j.was.z += (j.p.z - j.was.z) * 0.055;
      quake.hold(j);
      if (ragdoll.landed && speed < 60) j.was.lerp(j.p, 0.06);   // come to rest
    }
  }
  if (hardest > 140 && ragdoll.hits < 5 && (!ragdoll.landed || ragdoll.time - ragdoll.lastHit > 0.16)) {
    const hard = clamp(hardest / 900, 0.15, 1);
    if (!ragdoll.landed) {
      sound.splat(hard);   // only once: arms and legs that follow make no sound of their own
      if (onSea() && !planks) { splash.start(where.x, where.z, fallsHeavy() ? 2.2 : 1.3); shark.start(where); }   // see shark.js
      else if (fallsHeavy() && !floor) quake.start(where, hard);   // fat
      if (onSnow() && !planks) leopard.start(where);
    }
    ragdoll.landed = true;
    ragdoll.hits++;
    ragdoll.lastHit = ragdoll.time;
    game.landed = true;
    cam.shake = Math.max(cam.shake, 13 * hard);
    if (!onSea() || planks) puff(where, Math.round((4 + 12 * hard) * (floor ? 0.5 : 1)), { size: (15 + 22 * hard) * (floor ? 0.6 : 1), speed: 60 + 130 * hard, colour: onSnow() && !planks ? "#f4f9ff" : "#cfc49a" });
  }
}

function updateRagdoll(dt) {
  if (!ragdoll.on) return;
  ragdoll.spare = Math.min(ragdoll.spare + dt, 0.06);
  // The first platform under her, until she has passed it
  const lowest = Math.min(...allJoints.map((j) => j.p.y));
  if (ragdoll.floor === null && (!ragdoll.deck || body.chest.p.y < ragdoll.deck.h - 60)) {
    if (ragdoll.deck) ragdoll.slide = false;
    const middle = flat({ a: 0, rad: 0, h: body.chest.p.y }), side = Math.atan2(body.chest.p.x - middle.x, body.chest.p.z - middle.z) + view.cam;
    ragdoll.deck = tree.platforms.reduce((best, d) => (d.h < body.chest.p.y - 40 && (!d.ledge || coveredBy(d, side, 1)) && d.h > lowest - 900 && (!best || d.h > best.h) ? d : best), null);
  }
  while (ragdoll.spare >= RAG_STEP) { ragdoll.spare -= RAG_STEP; stepRagdoll(); }
  const J = ragdoll.joints;
  // The camera follows her chest
  _move.copy(body.chest.p);
  body.chest.p.addVectors(J.shoulderLeft.p, J.shoulderRight.p).multiplyScalar(0.5);
  body.chest.v.subVectors(body.chest.p, _move).divideScalar(dt);
  body.hips.p.addVectors(J.hipLeft.p, J.hipRight.p).multiplyScalar(0.5);
}

// Moves the whole ragdoll: when the view turns, or to skip part of a very long fall
function shiftRagdoll(dx, dy, dz) {
  if (!ragdoll.on) return;
  for (const v of [iceBlock.tip.pivot, ...allJoints.flatMap((j) => [j.p, j.was])]) { v.x += dx; v.y += dy; v.z += dz; }
}

// Puts the 3D model on the joints
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _from = new THREE.Vector3(), _to = new THREE.Vector3(), _basis = new THREE.Matrix4(), _toes = new THREE.Quaternion();
function drawRagdoll() {
  const J = ragdoll.joints, { bones, starts, head, hands, shoes } = model;
  const turnOf = (left, right, out) => {
    _x.subVectors(right.p, left.p).normalize();
    _z.crossVectors(_x, _y).normalize();
    out.setFromRotationMatrix(_basis.makeBasis(_x, _from.crossVectors(_z, _x).normalize(), _z));
  };
  _to.addVectors(J.hipLeft.p, J.hipRight.p).multiplyScalar(0.5);
  _y.addVectors(J.shoulderLeft.p, J.shoulderRight.p).multiplyScalar(0.5).sub(_to).normalize();
  const up = _y.clone();
  turnOf(J.shoulderLeft, J.shoulderRight, bones.chest.quaternion);
  turnOf(J.hipLeft, J.hipRight, bones.hips.quaternion);
  bones.chest.position.addVectors(J.shoulderLeft.p, J.shoulderRight.p).multiplyScalar(0.5).addScaledVector(up, -4 * SIZE);
  bones.hips.position.copy(_to).addScaledVector(up, 6 * SIZE);

  const point = (bone, base, rest, from, to) => {
    bones[bone].position.copy(from.p);
    _from.copy(rest).applyQuaternion(base);
    _to.subVectors(to.p, from.p);
    if (rest === restArm[0] || rest === restArm[1]) bones[bone].scale.x = _to.length() / ARM;
    bones[bone].quaternion.setFromUnitVectors(_from, _to.normalize()).multiply(base);
  };
  if (game.mode === "getup") ragdoll.toes *= 0.9;
  _toes.setFromAxisAngle(_from.set(1, 0, 0), -ragdoll.toes);   // in the air her toes hang down
  SIDES.forEach((s, i) => {
    const chest = bones.chest.quaternion, hips = bones.hips.quaternion;
    point("arm" + s, chest, restArm[i], J["shoulder" + s], J["elbow" + s]);
    point("fore" + s, chest, restArm[i], J["elbow" + s], J["hand" + s]);
    point("thigh" + s, hips, restThigh[i], J["hip" + s], J["knee" + s]);
    point("shin" + s, hips, restShin[i], J["knee" + s], J["foot" + s]);
    hands[i].position.copy(J["hand" + s].p);
    hands[i].quaternion.setFromUnitVectors(UP, _to.subVectors(J["hand" + s].p, J["elbow" + s].p).normalize());
    shoes[i].position.copy(J["foot" + s].p);
    shoes[i].quaternion.copy(bones["shin" + s].quaternion).multiply(_toes);
  });
  head.position.set(0, NECK * SIZE, 0).applyQuaternion(bones.chest.quaternion).add(bones.chest.position);
  _to.subVectors(J.head.p, head.position).normalize();
  head.quaternion.setFromUnitVectors(up, _to).multiply(bones.chest.quaternion);
  head.updateMatrix();
}
