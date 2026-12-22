// The climber and the eagle: how they move and how they look.
//
// There are no recorded animations. Every frame, elbows and knees are worked out
// from where the hands and feet are. To change the climber's look, edit OUTFIT
// and makeClimberModel(). The movement above it can stay as it is.

const ARM = 31;   // length of each half of an arm
const LEG = 33;   // length of each half of a leg

const OUTFIT = {
  shirt: "#fbfaf6",
  pants: "#947a80", pantsDark: "#77616a", cord: "#4d4a4c",
  shoes: "#e8743b", shoeRubber: "#24211f", shoeStrap: "#f5e9d3",
  skin: "#d9a17c", lips: "#b8685c",
  hair: "#5f3b22", hairDark: "#4a2c18", hairTies: "#e8743b",
};

// Places are seen from the camera's side: x is left or right, h is height, z is towards the camera
const spot = () => ({ x: 0, h: 0, z: 0 });
const climber = {
  ...spot(), vx: 0, vh: 0,            // the chest
  hands: [spot(), spot()], feet: [spot(), spot()],
  spin: 0, nextHand: 1,
};

// How far the bark is towards the camera at this x
const barkZ = (x) => Math.sqrt(Math.max(0, R * R - Math.min(R, Math.abs(x)) ** 2));

function resetClimber(at) {
  const s = flat(at);
  Object.assign(climber, { x: s.x, h: at.h + 100, z: s.z, vx: 0, vh: 0, spin: 0, nextHand: 1 });
  climber.hands.forEach((p, i) => Object.assign(p, { x: s.x + (i ? 26 : -26), h: at.h + 58, z: s.z + 4 }));
  climber.feet.forEach((p, i) => Object.assign(p, { x: s.x + (i ? 11 : -11), h: at.h + 5, z: s.z, step: null }));
}

// When the camera turns around the tree, everything attached moves with it
function shiftClimber(dx, dz) {
  for (const p of [climber, ...climber.hands, ...climber.feet]) {
    p.x += dx;
    p.z += dz;
  }
}

function pull(p, x, h, z, speed, dt) {
  const k = 1 - Math.exp(-speed * dt);
  p.x += (x - p.x) * k;
  p.h += (h - p.h) * k;
  p.z += (z - p.z) * k;
}

function spring(x, h, z, stiffness, damping, dt) {
  climber.vx += ((x - climber.x) * stiffness - climber.vx * damping) * dt;
  climber.vh += ((h - climber.h) * stiffness - climber.vh * damping) * dt;
  climber.x += climber.vx * dt;
  climber.h += climber.vh * dt;
  climber.z += (z - climber.z) * (1 - Math.exp(-9 * dt));
}

function dangleFeet(dt) {
  climber.feet.forEach((f, i) => {
    f.step = null;
    pull(f, climber.x + (i ? 11 : -11) - climber.vx * 0.09 + Math.sin(view.time * 3 + i * 2) * 4,
      climber.h - 101 - (i ? 0 : 7), climber.z + 4 + Math.sin(view.time * 2 + i) * 5, 11, dt);
  });
}

function stepFeet(dt) {
  // Feet stay put on the bark until the body has moved on, then step up one at a time
  climber.feet.forEach((f, i) => {
    const x = climber.x + (i ? 24 : -24), h = climber.h - (i === climber.nextHand ? 72 : 91);
    const other = climber.feet[1 - i];
    if (!f.step && Math.hypot(f.x - x, f.h - h) > 26 && !(other.step && other.step.t < 0.5)) {
      f.step = { t: 0, x0: f.x, h0: f.h, z0: f.z };
    }
    if (f.step) {
      const s = f.step;
      s.t = Math.min(1, s.t + dt * 6);
      f.x = mix(s.x0, x, s.t);
      f.h = mix(s.h0, h, s.t);
      f.z = mix(s.z0, barkZ(x) + 9, s.t) + Math.sin(s.t * 3.14) * 12;
      if (s.t >= 1) f.step = null;
    } else {
      f.z += (barkZ(f.x) + 9 - f.z) * (1 - Math.exp(-14 * dt));
    }
  });
}

// Where the hand goes on a hold, and where the chest hangs below it
const gripZ = (p, s) => (p.kind === "branch" ? s.z : s.z + 11);
const chestZ = (p, s) => (p.kind === "branch" ? s.z + 2 : barkZ(s.x) + 40);

// Runs every frame. "game" is the state kept in game.js.
function updateClimber(dt) {
  const { mode, at, prev, move } = game;
  const [left, right] = climber.hands;

  if (mode === "platform" || mode === "won" || mode === "title") {
    const s = flat(at), won = mode === "won";
    spring(s.x, at.h + 100 - (game.aim ? 9 : 0) + Math.sin(view.time * 2.4) * 1.1, s.z, 130, 19, dt);
    climber.feet.forEach((f, i) => pull(f, s.x + (i ? 11 : -11), at.h + 5, s.z, 16, dt));
    const up = won ? 50 : -42, wide = won ? 27 : 26;
    pull(left, climber.x - wide, climber.h + up, s.z + 5, 12, dt);
    pull(right, climber.x + wide, climber.h + up, s.z + 5, 12, dt);
    if (mode === "title") {
      // A wave hello
      pull(right, climber.x + 36 + Math.sin(view.time * 7) * 9, climber.h + 46, s.z + 12, 14, dt);
    }
  } else if (mode === "hold") {
    const s = flat(at);
    let sinkX = 0, sink = 0;
    if (game.aim) {
      // Crouch away from the target before a dyno
      const t = flat(game.target);
      const d = Math.hypot(t.x - s.x, t.h - s.h) || 1;
      const load = isDyno(at, game.target) ? 17 : 5;
      sinkX = (-(t.x - s.x) / d) * load;
      sink = load;
    }
    const tired = game.holdLeft < 0.3 ? Math.sin(view.time * 55) * 1.6 : 0;
    spring(s.x + sinkX + (climber.nextHand ? 7 : -7) + tired, at.h - 47 - sink, chestZ(at, s) + sink * 0.4, 75, 10, dt);
    const lead = climber.hands[1 - climber.nextHand], other = climber.hands[climber.nextHand];
    pull(lead, s.x, at.h + 2, gripZ(at, s), 30, dt);
    // The other hand keeps the old hold if it is near enough, else it joins the first
    const o = prev && prev.kind !== "platform" ? flat(prev) : null;
    const side = climber.nextHand ? 1 : -1;
    if (o && Math.hypot(o.x - climber.x - side * 15, o.h - climber.h, o.z - climber.z) < ARM * 1.95) {
      pull(other, o.x, prev.h + 2, gripZ(prev, o), 18, dt);
    } else {
      pull(other, s.x + side * 13, at.h - 4, gripZ(at, s), 12, dt);
    }
    if (at.kind === "branch" || game.swing > 0) dangleFeet(dt); else stepFeet(dt);
  } else if (mode === "reach" || mode === "dyno") {
    const goal = flat(move.to), t = move.t, onto = move.to.kind === "platform";
    const goalH = onto ? move.to.h + 100 : move.to.h - 47;
    const goalZ = onto ? goal.z : chestZ(move.to, goal);
    const moving = climber.hands[climber.nextHand], other = climber.hands[1 - climber.nextHand];
    const ease = t * t * (3 - 2 * t), jump = 4 * t * (1 - t);
    const dyno = mode === "dyno";
    const px = climber.x, ph = climber.h;
    climber.x = mix(move.x0, goal.x, dyno ? t : ease);
    climber.h = mix(move.h0, goalH, dyno ? 1 - (1 - t) * (1 - t) * 0.6 - (1 - t) * 0.4 : ease) + (dyno ? 30 * jump : 0);
    climber.z = mix(move.z0, goalZ, ease) + (dyno ? 34 : onto ? 30 : 5) * jump;
    if (dt > 0) {
      climber.vx = clamp((climber.x - px) / dt, -260, 260);
      climber.vh = clamp((climber.h - ph) / dt, -260, 260);
    }
    if (dyno) {
      const up = clamp((t - 0.25) / 0.45, 0, 1);
      if (up > 0) {
        pull(moving, mix(climber.x, goal.x, up), mix(climber.h + 50, goal.h, up), mix(climber.z, gripZ(move.to, goal), up), 26, dt);
        pull(other, climber.x + (climber.nextHand ? -20 : 20), climber.h + 42, climber.z - 8, 12, dt);
      }
      dangleFeet(dt);
    } else {
      pull(moving, goal.x, goal.h + 4, onto ? goal.z : gripZ(move.to, goal), 20, dt);
      if (onto) climber.feet.forEach((f, i) => pull(f, climber.x + (i ? 11 : -11), climber.h - 92, climber.z, 10, dt));
      else stepFeet(dt);
    }
  } else if (mode === "fall") {
    climber.vh -= 1300 * dt;
    climber.vx *= 1 - dt;
    climber.x += climber.vx * dt;
    climber.h += climber.vh * dt;
    climber.z += 90 * dt;
    climber.spin += dt * 2.2;
    const wave = Math.sin(view.time * 16) * 14, c = Math.cos(climber.spin), s = Math.sin(climber.spin);
    const flail = (p, x, h) => pull(p, climber.x + x * c - h * s, climber.h + x * s + h * c, climber.z + 14, 24, dt);
    flail(left, -42, 32 + wave);
    flail(right, 42, 32 - wave);
    flail(climber.feet[0], -26, -82 + wave);
    flail(climber.feet[1], 26, -82 - wave);
  } else if (mode === "swept") {
    const e = game.eagle;
    climber.vx = e.dir * 160;
    climber.x = e.x;
    climber.h = e.h - 78;
    climber.z = e.z;
    pull(left, climber.x - 17, e.h - 30, e.z, 25, dt);
    pull(right, climber.x + 17, e.h - 30, e.z, 25, dt);
    dangleFeet(dt);
  }
}

// ---------- The climber's 3D model ----------

const UP = new THREE.Vector3(0, 1, 0);
const cloth = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });

function addPart(parent, shape, material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(shape, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

const ball = new THREE.SphereGeometry(1, 28, 20);

function makeClimberModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();   // chest, hips and head; -z is her front, facing the tree
  root.add(body);
  const shirt = cloth(OUTFIT.shirt, 0.9), pants = cloth(OUTFIT.pants, 0.85), pantsDark = cloth(OUTFIT.pantsDark, 0.9);
  const skin = cloth(OUTFIT.skin, 0.65), hair = cloth(OUTFIT.hair, 0.6), hairDark = cloth(OUTFIT.hairDark, 0.65);
  const dark = cloth("#2b1c14", 0.4), white = cloth("#ffffff", 0.4), rubber = cloth(OUTFIT.shoeRubber, 0.6);
  shirt.side = THREE.DoubleSide;

  // Spins a smooth outline round to make a shape. Points are [distance from the middle, height].
  const spun = (line, smooth = 40) => new THREE.LatheGeometry(
    new THREE.SplineCurve(line.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(smooth), 36);

  // Loose white T-shirt
  addPart(body, spun([[16.4, -31], [16.8, -29], [16, -20], [15.6, -10], [16.6, 0], [16, 6], [12.5, 10.5], [7, 12.8], [5.6, 13.4]]), shirt, 0, 0, 0, 1, 1, 0.7);
  const neckline = addPart(body, new THREE.TorusGeometry(6.2, 1.1, 10, 30), shirt, 0, 13, 0, 1, 0.8, 1);
  neckline.rotation.x = Math.PI / 2;
  addPart(body, new THREE.CylinderGeometry(4.6, 5.2, 12, 20), skin, 0, 16, 0);

  // Top of the baggy pants: gathered waist, seat, belt loop clip and cord
  addPart(body, spun([[0, -28], [13.6, -28], [14.6, -30], [14.2, -33], [16.4, -38], [18.6, -45], [17.4, -52], [11, -56], [0, -57]]), pants, 0, 0, 0, 1, 1, 0.78);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 6.283;
    addPart(body, ball, pantsDark, Math.sin(a) * 14.7, -31.5, Math.cos(a) * 11.5, 0.7, 2.6, 0.7);
  }
  for (const side of [-1, 1]) {
    const cord = addPart(body, new THREE.CylinderGeometry(0.6, 0.6, 10, 8), cloth(OUTFIT.cord), side * 2, -37, -12.8);
    cord.rotation.z = side * 0.25;
    // Back pockets
    const flap = addPart(body, new THREE.BoxGeometry(8, 1.8, 1.4), pantsDark, side * 7, -41, 13.1);
    flap.rotation.y = side * 0.32;
  }

  // Head and face
  const head = new THREE.Group();
  head.position.y = 31;
  body.add(head);
  addPart(head, ball, skin, 0, 0, -0.6, 9.8, 11.6, 10.2);
  addPart(head, ball, skin, 0, -6.6, -2.6, 6.4, 5.2, 6.6);
  addPart(head, ball, skin, 0, -1.6, -10.9, 1.4, 1.9, 1.7);
  for (const side of [-1, 1]) {
    addPart(head, ball, skin, side * 9.7, -1.4, 0.6, 1.5, 2.7, 2);
    addPart(head, ball, white, side * 3.7, 1, -9.2, 2, 1.45, 1.1);
    addPart(head, ball, dark, side * 3.7, 1, -10, 1.15, 1.3, 0.7);
    const brow = addPart(head, new THREE.CapsuleGeometry(0.42, 3.2, 4, 8), hairDark, side * 3.9, 4, -9.7);
    brow.rotation.z = Math.PI / 2 - side * 0.12;
  }
  const mouth = addPart(head, new THREE.TorusGeometry(2.2, 0.5, 8, 16, Math.PI * 0.7), cloth(OUTFIT.lips), 0, -4.2, -9.2);
  mouth.rotation.z = Math.PI * 1.15;

  // Brown hair, parted down the middle into two braids
  const cap = new THREE.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.62);
  for (const side of [-1, 1]) {
    const half = addPart(head, cap, hair, side * 1.15, 1.6, 1.3, 10, 11.4, 11);
    half.rotation.set(0.42, 0, side * -0.06);
    addPart(head, ball, hair, side * 5.6, -4.8, 6.2, 5, 6, 4.6);   // gathered at the nape
  }
  const part = addPart(head, new THREE.TorusGeometry(11.6, 0.4, 8, 40, 2.2), cloth("#c08e6d"), 0, 1.7, 1.2, 1, 1, 0.96);
  part.rotation.set(0, Math.PI / 2, 0.72, "YXZ");

  // Each braid is a row of bumps that swings. See updateBraids().
  const braids = [-1, 1].map((side) => {
    const links = [];
    for (let i = 0; i < 9; i++) {
      const link = new THREE.Group();
      const size = 4 - i * 0.2;
      if (i < 7) {
        for (const k of [-1, 1]) {
          const bump = addPart(link, ball, k > 0 === (i % 2 === 0) ? hair : hairDark, k * 1.7, k * 0.6, 0, size * 0.78, size * 1.05, size * 0.8);
          bump.rotation.z = k * 0.6;
        }
      } else if (i === 7) addPart(link, ball, cloth(OUTFIT.hairTies), 0, 1, 0, 2.6, 1.7, 2.6);
      else addPart(link, ball, hair, 0, 1.5, 0, 2.5, 4.6, 2.3);
      root.add(link);
      links.push({ link, at: new THREE.Vector3(), was: new THREE.Vector3(), started: false });
    }
    return { side, links };
  });

  // Arms and legs have two pieces each, then a hand or shoe
  function limb(length, end, makeHalf) {
    const halves = [0, 1].map((k) => {
      const g = new THREE.Group();
      makeHalf(g, k);
      root.add(g);
      return g;
    });
    root.add(end);
    return { halves, end, length };
  }

  const arms = [0, 1].map((i) => {
    const inward = i ? -1 : 1;
    const hand = new THREE.Group();
    addPart(hand, ball, skin, 0, 2.5, 0, 3.7, 4.6, 2.3);
    for (let k = 0; k < 4; k++) {
      const finger = addPart(hand, new THREE.CapsuleGeometry(0.95, 4.4 - Math.abs(k - 1.4) * 0.6, 4, 8), skin, -2.7 + k * 1.8, 7.4, -0.9);
      finger.rotation.x = -0.35;
    }
    const thumb = addPart(hand, new THREE.CapsuleGeometry(1.05, 3.4, 4, 8), skin, inward * 4, 3.4, -0.8);
    thumb.rotation.z = inward * -0.6;
    return limb(ARM, hand, (g, k) => {
      if (k === 0) {
        addPart(g, new THREE.CylinderGeometry(3.7, 4.7, ARM, 20), skin, 0, ARM / 2);
        addPart(g, ball, skin, 0, ARM, 0, 3.75);
        // Wide T-shirt sleeve
        addPart(g, spun([[0, -6.5], [5, -5.5], [7.2, -1], [7.8, 6], [8.4, 15.5], [8, 16.5], [7.2, 15.5]], 24), shirt);
      } else {
        addPart(g, spun([[3.6, 0], [4, 7], [3.4, 18], [2.6, ARM]], 16), skin);
      }
    });
  });

  const legs = [0, 1].map((i) => {
    const out = i ? 1 : -1;
    // Climbing shoe: snug, with a pointed, down-turned toe, rubber sole and two straps
    const shoe = new THREE.Group(), upper = cloth(OUTFIT.shoes, 0.6), strap = cloth(OUTFIT.shoeStrap, 0.7);
    addPart(shoe, ball, upper, 0, 1.2, 1.5, 4.5, 5, 6);
    addPart(shoe, ball, upper, 0, -0.4, -5, 4.7, 3.7, 8.4);
    const toe = addPart(shoe, ball, rubber, 0, -1.6, -10, 4.1, 2.9, 5.4);
    toe.rotation.x = -0.2;
    addPart(shoe, ball, rubber, 0, -3, -3.4, 4.9, 1.7, 10.6);
    addPart(shoe, ball, rubber, 0, -0.6, 5, 3.9, 3.6, 3.2);
    for (const z of [-3.4, 0.6]) {
      const band = addPart(shoe, new THREE.TorusGeometry(4.5, 0.95, 8, 24), strap, 0, 0.3, z, 1, 0.95 + z * 0.03, 1.5);
      band.rotation.x = -0.25;
    }
    addPart(shoe, new THREE.CylinderGeometry(3.1, 3.4, 9, 16), skin, 0, 7, 1.6);
    return limb(LEG, shoe, (g, k) => {
      if (k === 0) {
        // Baggy thigh with a cargo pocket on the outside
        addPart(g, spun([[0, -9], [8, -7], [11.4, 0], [12.4, 12], [12.8, 24], [12.6, LEG], [8, LEG + 9], [0, LEG + 11]], 30), pants);
        const pocket = addPart(g, new THREE.BoxGeometry(3.4, 15, 13, 2, 2, 2), pants, 0, 22, 0);
        const flap = addPart(g, new THREE.BoxGeometry(4.4, 5, 14), pantsDark, 0, 15.5, 0);
        g.userData.pocket = [pocket, flap].map((m) => ({ m, out }));
      } else {
        // Full lower leg, pulled in at the ankle
        addPart(g, spun([[0, -10], [9, -7], [12.6, 0], [13, 9], [13.4, 17], [12, 23], [7.4, 27], [5.6, 28.5], [5.4, 30], [4, 30.5]], 34), pants);
        const gather = addPart(g, new THREE.TorusGeometry(5.9, 0.8, 8, 24), pantsDark, 0, 28.3, 0);
        gather.rotation.x = Math.PI / 2;
        // Folds in the cloth
        for (const [y, turn, tilt] of [[4, 0.6, 0.25], [14, 2.4, -0.2], [21, 4.2, 0.22]]) {
          const fold = addPart(g, new THREE.TorusGeometry(12.5, 0.95, 8, 26, 2), pants, 0, y, 0);
          fold.rotation.set(Math.PI / 2 + tilt, 0, turn);
        }
      }
    });
  });
  return { root, body, head, arms, legs, braids };
}

const climberModel = makeClimberModel();
rig.add(climberModel.root);

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3(), _pole = new THREE.Vector3(), _mid = new THREE.Vector3();
const _q = new THREE.Quaternion();

// Bends an arm or leg from start to end. "pole" is the way the elbow or knee points.
function poseLimb(limb, start, end, pole) {
  const { length, halves } = limb;
  _dir.subVectors(end, start);
  let d = _dir.length() || 1;
  _dir.divideScalar(d);
  if (d > length * 1.98) {
    d = length * 1.98;
    end.copy(start).addScaledVector(_dir, d);
  }
  _pole.copy(pole).addScaledVector(_dir, -pole.dot(_dir)).normalize();
  _mid.copy(start).addScaledVector(_dir, d / 2).addScaledVector(_pole, Math.sqrt(length * length - (d * d) / 4));
  halves[0].position.copy(start);
  halves[0].quaternion.setFromUnitVectors(UP, _dir.subVectors(_mid, start).normalize());
  halves[1].position.copy(_mid);
  halves[1].quaternion.setFromUnitVectors(UP, _dir.subVectors(end, _mid).normalize());
  limb.end.position.copy(end);
}

// Braids are chains: each link keeps moving, falls, and stays close to the one above it.
// "step" is how much time passed since the last picture.
const _head = new THREE.Vector3(), _link = new THREE.Vector3();
function updateBraids(step) {
  const { body, head, braids } = climberModel;
  head.updateMatrix();
  for (const { side, links } of braids) {
    _link.set(side * 6.6, -8, 8.2).applyMatrix4(head.matrix).applyMatrix4(body.matrix);
    _head.set(0, -14, 3).applyMatrix4(head.matrix).applyMatrix4(body.matrix);
    links.forEach((l, i) => {
      const jumped = l.at.distanceTo(_link) > 150;
      if (!l.started || jumped) {
        l.at.copy(_link).y -= i * 5.4;
        l.was.copy(l.at);
        l.started = true;
      }
      if (i === 0) {
        l.was.copy(l.at);
        l.at.copy(_link);
      } else {
        const drag = Math.pow(0.02, step);
        _dir.subVectors(l.at, l.was).multiplyScalar(drag).clampLength(0, 12);
        l.was.copy(l.at);
        l.at.add(_dir);
        l.at.y -= 900 * step * step;
        // Lie on the back instead of going through it
        const upright = Math.cos(body.rotation.z) > 0.6;
        const back = (game.mode === "title" ? -1 : 1) * (l.at.z - body.position.z);
        const low = body.position.y - 44;
        if (upright && back < 14.5 && l.at.y > low) l.at.z = body.position.z + (game.mode === "title" ? -14.5 : 14.5);
        const above = links[i - 1].at;
        _dir.subVectors(l.at, above).setLength(5.4);
        l.at.copy(above).add(_dir);
      }
      l.link.position.copy(l.at);
      _dir.subVectors(i ? links[i - 1].at : _head, l.at).normalize();
      if (i) l.link.quaternion.setFromUnitVectors(UP, _dir);
    });
  }
}

let modelTime = 0;
function drawClimberModel() {
  const { root, body, head, arms, legs } = climberModel;
  root.position.set(0, 0, 0);
  const { mode } = game;
  const climbing = mode === "hold" || mode === "reach" || mode === "dyno";
  const lean = mode === "fall" ? 0 : clamp(climber.vx * -0.0012, -0.35, 0.35);
  body.position.set(climber.x, climber.h, climber.z);
  body.rotation.set(climbing ? -0.12 : 0, mode === "title" ? Math.PI : 0, lean + climber.spin);
  body.updateMatrix();

  // Look at the target, or up the tree
  const t = game.target ? flat(game.target) : null;
  const lookX = t ? clamp((climber.x - t.x) * 0.008, -0.8, 0.8) : 0;
  const lookUp = mode === "title" ? 0 : t ? clamp((t.h - climber.h) * 0.004, -0.5, 0.6) : climbing ? 0.4 : 0.15;
  head.rotation.y += (lookX - head.rotation.y) * 0.15;
  head.rotation.x += (lookUp - head.rotation.x) * 0.15;

  const flip = mode === "title" ? -1 : 1;   // facing the camera swaps left and right
  climber.hands.forEach((p, i) => {
    const side = i ? 1 : -1;
    _a.set(side * 16 * flip, 4, 0).applyMatrix4(body.matrix);
    _b.set(p.x, p.h, p.z);
    poseLimb(arms[i], _a, _b, new THREE.Vector3(side, -0.7, mode === "title" ? -0.2 : 0.35));
    arms[i].end.quaternion.copy(arms[i].halves[1].quaternion);
  });
  climber.feet.forEach((p, i) => {
    const side = i ? 1 : -1;
    _a.set(side * 8 * flip, -40, 0).applyMatrix4(body.matrix);
    _b.set(p.x, p.h, p.z);
    poseLimb(legs[i], _a, _b, climbing ? new THREE.Vector3(side, 0.5, 0.15) : new THREE.Vector3(side * 0.5, 0, -flip));
    legs[i].end.rotation.set(climbing ? 0.35 : 0, (mode === "title" ? Math.PI : 0) - side * (climbing ? 0.5 : 0.2) * flip, climber.spin);
  });

  // Keep the cargo pockets on the outside of the legs
  legs.forEach(({ halves }) => {
    for (const { m, out } of halves[0].userData.pocket) {
      _a.set(out, 0, 0.35).applyQuaternion(_q.copy(halves[0].quaternion).invert()).setY(0).normalize();
      m.position.x = _a.x * 12;
      m.position.z = _a.z * 12;
      m.rotation.y = Math.atan2(-_a.z, _a.x);
    }
  });

  updateBraids(clamp(view.time - modelTime, 0, 0.05));
  modelTime = view.time;
}

// ---------- The eagle ----------

const eagleModel = (() => {
  const root = new THREE.Group();
  const brown = cloth("#5b3a22"), dark = cloth("#3f2817"), white = cloth("#fbf7ec"), yellow = cloth("#f4b32f", 0.5);
  // It flies towards +x
  addPart(root, ball, brown, 0, 0, 0, 34, 15, 15);
  addPart(root, ball, white, 33, 9, 0, 12.5, 11, 10.5);
  const beak = addPart(root, new THREE.ConeGeometry(5, 15, 14), yellow, 48, 6, 0);
  beak.rotation.z = -Math.PI / 2 - 0.35;
  for (const side of [-1, 1]) {
    addPart(root, ball, cloth("#1a120b", 0.3), 40, 12.5, side * 7, 1.9);
    const leg = addPart(root, new THREE.CylinderGeometry(2.4, 1.8, 20, 8), yellow, -2, -20, side * 9);
    leg.rotation.z = 0.2;
    for (const k of [-1, 0, 1]) {
      const claw = addPart(root, new THREE.ConeGeometry(1.7, 11, 7), yellow, 3 + k * 5, -32, side * 9 + k * 2);
      claw.rotation.z = Math.PI + k * 0.5;
    }
  }
  const tail = addPart(root, new THREE.CylinderGeometry(5, 21, 34, 5, 1), white, -44, 0, 0, 1, 1, 0.12);
  tail.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  tail.scale.set(1, 1, 0.12);

  // Each wing has two parts, so it can bend as it flaps
  const wings = [-1, 1].map((side) => {
    const inner = new THREE.Group(), outer = new THREE.Group();
    inner.position.set(4, 7, side * 8);
    addPart(inner, ball, brown, 0, 0, side * 34, 23, 3.4, 40);
    outer.position.set(0, 0, side * 66);
    addPart(outer, ball, dark, -2, 0, side * 18, 20, 2.6, 30);
    for (let i = 0; i < 5; i++) {
      const f = addPart(outer, ball, dark, 12 - i * 9, 0, side * (48 - Math.abs(i - 1) * 6), 4.6, 1.2, 24);
      f.rotation.y = side * (0.25 - i * 0.2);
    }
    inner.add(outer);
    root.add(inner);
    return { inner, outer, side };
  });
  rig.add(root);
  return { root, wings };
})();

function drawEagleModel() {
  const e = game.eagle, { root, wings } = eagleModel;
  root.visible = Boolean(e);
  if (!e) return;
  root.position.set(e.x, e.h, e.z);
  root.rotation.set(0, e.dir > 0 ? -0.45 : Math.PI + 0.45, 0);
  root.scale.setScalar(1.25);
  const flap = Math.sin(view.time * 11);
  for (const { inner, outer, side } of wings) {
    inner.rotation.x = -side * (0.25 + flap * 0.55);
    outer.rotation.x = -side * (0.1 + Math.sin(view.time * 11 - 0.9) * 0.5);
  }
}
