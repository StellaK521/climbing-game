// How she walks around a platform. There are no recorded animations.
//
// A foot that is on the planks stays exactly where it landed until it is time for the next step.
// It lands on the heel, rolls flat, and pushes off from the toes. The hips, back and arms follow the feet.
//
// The rhythm, the path of the foot in the air and the way the hips and arms move come from
// three-procedural-locomotion by Pablo Mesquida (MIT licence, see walk-LICENSE.txt), rewritten for this game.

const GAIT = {
  metre: 94,          // units in one metre for someone with legs this long
  onGround: 0.61,     // part of each step cycle that a foot is on the ground
  heelUp: 0.22,       // part of the cycle, at the end, in which the heel rises
  settle: 0.09,       // part of the cycle, at the start, in which the foot rolls flat
  pushOff: 0.86,      // how far the heel is up when the foot leaves (radians)
  landing: 0.33,      // how far the toes are up when the heel lands (radians)
  ankle: 8,           // height of the ankle above the planks
  toes: -12, heel: 5, // where the foot rolls, in front of and behind the ankle
};

const gait = { on: false, goal: 0, phase: 0, steps: 0, yaw: 0, turning: 0, deck: null, rad: 0, hipHeight: 0, pelvisYaw: 0, pelvisRoll: 0, chestYaw: 0, chest: V(), amount: 0 };

const _none = V();
const part = (x) => x - Math.floor(x);
const footPhase = (i) => part(gait.phase + (i ? 0.5 : 0));

// A place on the platform beside a point on the path. "yaw" is the way she faces: 0 is towards the trunk.
function besidePath(deck, a, yaw, right, forward, h) {
  const along = right * Math.cos(yaw) - forward * Math.sin(yaw), out = -right * Math.sin(yaw) - forward * Math.cos(yaw);
  const there = a + along / walkRad(deck, a);
  return { a: there, rad: walkRad(deck, there) + out, h, yaw, roll: 0 };
}

// Where the ankle is when the foot rolls over its toes (roll above 0) or its heel (below 0)
function rolled(flatFoot, roll) {
  const pivot = roll > 0 ? GAIT.toes : GAIT.heel, c = Math.cos(roll), s = Math.sin(roll);
  const up = GAIT.ankle * c - pivot * s - GAIT.ankle, back = -GAIT.ankle * s - pivot * c + pivot;
  return {
    a: flatFoot.a + (back * Math.sin(flatFoot.yaw)) / flatFoot.rad, rad: flatFoot.rad + back * Math.cos(flatFoot.yaw),
    h: flatFoot.h + up, yaw: flatFoot.yaw, roll,
  };
}

// The path of a foot through the air: it leaves with some speed, is highest early on, and glides down to land
function alongStep({ from, to, push, lift }, t) {
  const s = smooth(t), leave = t * (1 - t) * (1 - t), turn = smooth((t - 0.15) / 0.85);
  const arc = t < 0.25 ? smooth(t / 0.25) : 1 - smooth((t - 0.25) / 0.75);
  return {
    a: mix(from.a, to.a, s) + push * leave, rad: mix(from.rad, to.rad, s),
    h: mix(from.h, to.h, s) + lift * arc,
    yaw: mix(from.yaw, to.yaw, turn), roll: mix(from.roll, to.roll, turn),
  };
}

// Which way to face to follow the path. It bends out around the gaps.
function alongPath(at, dir) {
  if (!dir) return 0;
  const out = (walkRad(at.deck, at.a + (dir * 13) / at.rad) - walkRad(at.deck, at.a - (dir * 4) / at.rad)) / 17;
  return -dir * (Math.PI / 2 + Math.atan(out) * 0.8);
}

// The other way round from flat(): from what the camera sees to a place on the tree
function placeOf(p, yaw) {
  const m = flat({ a: 0, rad: 0, h: p.y }), x = p.x - m.x, z = p.z - m.z;
  const a = game.at.a + turnBetween(game.at.a, view.cam + Math.atan2(x, z));
  return { a, rad: Math.hypot(x, z), h: p.y, yaw, roll: 0 };
}

// Takes something along with her: "by" around the tree, "out" away from it
function carry(w, by, out, h) {
  const m = flat({ a: 0, rad: 0, h }), c = Math.cos(by), s = Math.sin(by);
  const x = w.p.x - m.x, z = w.p.z - m.z, { x: vx, z: vz } = w.v;
  const aside = game.at.a - view.cam;
  w.p.x = m.x + x * c + z * s + Math.sin(aside) * out;
  w.p.z = m.z + z * c - x * s + Math.cos(aside) * out;
  w.v.x = vx * c + vz * s;
  w.v.z = vz * c - vx * s;
}

function startWalking(at) {
  Object.assign(gait, { on: false, deck: at.deck, rad: at.rad, yaw: body.turn - (at.a - view.cam), turning: 0, amount: 0, hipHeight: body.chest.p.y - at.h - 52.5 });
  gait.pelvisYaw = gait.pelvisRoll = gait.chestYaw = 0;
  body.feet.forEach((f) => {
    f.step = f.place = f.swing = null;
    f.now = f.flat = placeOf(f.p, gait.yaw);
    f.yaw = f.now.a - view.cam + gait.yaw;
    f.roll = 0;
    // Still in the air: put it down
    if (f.p.y > at.h + GAIT.ankle + 2) f.swing = { t: 0, from: f.now, to: null, push: 0, lift: 0, free: true };
    f.flat = { ...f.flat, h: at.h + GAIT.ankle };
  });
}

// Right is 1, left is -1. She slows down before she turns around.
const heading = () => (Math.abs(game.walk.speed) > 30 ? Math.sign(game.walk.speed) : game.walk.dir);

const standWidth = 13, stepWidth = 7.5;

function moveFeet(at, dt) {
  const { speed } = game.walk, fast = Math.abs(speed), goal = heading();
  const floor = at.h + GAIT.ankle, metres = fast / GAIT.metre;
  const cycles = Math.max(gait.steps < 1 ? 2.9 : 1.35, 2.15 * Math.sqrt(metres / 1.25), metres / 0.75) / 2;   // a cycle is one step with each foot

  if (goal * gait.goal < 0) for (const f of body.feet) if (f.swing) f.swing = { t: 0, from: f.now, to: null, push: 0, lift: 3, free: true };
  gait.goal = goal;
  if (goal && !gait.on) {
    // The foot on the side she is going to steps first
    gait.on = true;
    gait.steps = 0;   // the first step is a quick one
    gait.phase = GAIT.onGround - (goal > 0 ? 0.5 : 0);
  } else if (!goal && gait.on) {
    gait.on = false;
    for (const f of body.feet) if (f.swing) f.swing = { t: 0, from: f.now, to: null, push: 0, lift: 3, free: true };
  }
  if (gait.on) { gait.phase = part(gait.phase + cycles * dt); gait.steps += cycles * dt * 2; }

  const yaw = alongPath(at, goal);
  body.feet.forEach((f, i) => {
    if (!f.swing) f.flat.h = floor + matUnder(at.deck, f.flat);   // a trampoline goes down under her feet
    const s = i ? 1 : -1, other = body.feet[1 - i], p = footPhase(i), toeOut = -s * (goal ? 0.09 : 0.2);
    const inAir = gait.on && p >= GAIT.onGround;
    const stand = () => besidePath(at.deck, at.a, 0, s * standWidth, 0, floor);

    if (!f.swing) {
      if (inAir) {
        const time = (1 - GAIT.onGround) / cycles;
        f.swing = { t: 0, from: f.now, to: null, push: (speed * 0.45 * time) / at.rad, lift: 5 + 3 * Math.min(1, metres), free: false };
      } else if (!gait.on && !other.swing) {
        // Standing still: step to where she stands, one foot at a time
        const to = stand();
        if (Math.hypot((to.a - f.flat.a) * at.rad, to.rad - f.flat.rad) > 5 || Math.abs(to.yaw + toeOut - f.flat.yaw) > 0.2) {
          f.swing = { t: 0, from: f.now, to: null, push: 0, lift: 9, free: true };
        }
      }
    }

    if (f.swing) {
      const w = f.swing;
      w.t = w.free ? w.t + dt / 0.27 : inAir ? (p - GAIT.onGround) / (1 - GAIT.onGround) : 1;
      if (gait.on) {
        // Aim for where she will be when the foot lands, and a little ahead
        const left = w.free ? Math.max(0, 1 - w.t) * 0.27 : ((1 - Math.min(1, w.t)) * (1 - GAIT.onGround)) / cycles;
        const ahead = 0.4 * fast * (GAIT.onGround / cycles);
        f.flat = besidePath(at.deck, at.a + (speed * left) / at.rad, (-Math.PI / 2) * goal, s * stepWidth, ahead, floor);
        f.flat.yaw = yaw;
      } else f.flat = stand();
      f.flat.yaw += toeOut;
      f.flat.h = floor + matUnder(at.deck, f.flat);
      f.strike = gait.on && !w.free ? GAIT.landing * Math.min(1, metres / 1.2) : 0;
      w.to = rolled(f.flat, -f.strike);
      if (w.t >= 1) { f.swing = null; f.now = w.to; sound.step(); }
      else f.now = alongStep(w, w.t);
    }
    if (!f.swing) {
      let roll = 0;
      if (gait.on && p < GAIT.settle) roll = -(f.strike || 0) * (1 - smooth(p / GAIT.settle));
      else if (gait.on) roll = GAIT.pushOff * Math.min(1, metres / 1.4) * Math.pow(clamp((p - GAIT.onGround + GAIT.heelUp) / GAIT.heelUp, 0, 1), 1.7);
      else if (f.now.roll > 0) roll = f.now.roll * Math.exp(-14 * dt);   // she stopped with a heel up
      f.now = rolled(f.flat, roll);
    }
    const q = flat(f.now);
    f.p.set(q.x, f.now.h, q.z);
    f.v.set(0, 0, 0);
    f.yaw = f.now.a - view.cam + f.now.yaw;
    f.roll = f.now.roll;
  });
}

// How much of her weight is on each foot
function weightOn(i) {
  if (!gait.on) return body.feet[i].swing ? 0 : body.feet[1 - i].swing ? 1 : 0.5;
  const p = footPhase(i), q = footPhase(1 - i), both = GAIT.onGround - 0.5;
  if (p >= GAIT.onGround) return 0;
  if (q >= GAIT.onGround) return 1;
  return p < q ? smooth(p / both) : 1 - smooth(q / both);
}

function updateWalk(dt) {
  const { at, aim } = game, { chest, hips, hands, feet } = body, { speed, moved } = game.walk;
  if (gait.deck !== at.deck || !feet[0].now) startWalking(at);
  for (const w of [chest, hips, ...hands]) carry(w, moved, at.rad - gait.rad, at.h);
  // Most of the air moves along with her hair, so they hang down her back and do not stream behind her
  for (const { links } of model.tails) for (const l of links) for (const p of [l.at, l.was]) carry({ p, v: _none }, moved * 0.75, (at.rad - gait.rad) * 0.75, at.h);
  gait.rad = at.rad;

  // Turn to face the way she goes, then back to the trunk
  const goal = alongPath(at, heading());
  for (let n = 0; n < 3; n++) {
    gait.turning += ((goal - gait.yaw) * 110 - gait.turning * 20) * (dt / 3);
    gait.yaw += gait.turning * (dt / 3);
  }
  moveFeet(at, dt);
  gait.amount += (clamp(Math.abs(speed) / 130, 0, 1) - gait.amount) * (1 - Math.exp(-10 * dt));

  // The hips are as high as the legs that carry her allow, so they rise and fall with every step
  const s = flat(at), yaw = at.a - view.cam + gait.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw), m = gait.amount;
  let height = 0, total = 0, sway = 0, most = LEG * 1.97;
  feet.forEach((f, i) => {
    const w = weightOn(i), side = i ? 10 : -10;
    const away = Math.hypot(f.p.x - s.x - rx * side, f.p.z - s.z - rz * side), up = f.p.y - at.h;
    const reach = LEG * 1.982;
    const h = up + Math.sqrt(Math.max(reach * reach - away * away, 900));
    height += h * w;
    total += w;
    sway += ((f.p.x - s.x) * rx + (f.p.z - s.z) * rz) * w * 0.3;
    if (!f.swing) most = Math.min(most, h);
  });
  height = total ? Math.min(height / total, mix(most, height / total, 0.6)) : most;
  gait.hipHeight += (clamp(height, 50, 90) - gait.hipHeight) * (1 - Math.exp(-40 * dt));

  // Hips turn with the leading leg and dip over the lifted one. The chest turns the other way.
  const wave = Math.cos(footPhase(1) * Math.PI * 2);
  gait.pelvisYaw = 0.11 * m * wave;
  gait.pelvisRoll = 0.06 * m * Math.cos((footPhase(1) - 0.05) * Math.PI * 2 - Math.PI / 2);
  gait.chestYaw = -0.12 * m * wave;

  const lean = 0.055 * m, back = 52.5;
  _hang.set(s.x + rx * sway - Math.sin(yaw) * lean * back, 0, s.z + rz * sway - Math.cos(yaw) * lean * back);
  let up = gait.hipHeight + back + Math.sin(view.time * 2.2) * 1.2 * (1 - m) + 2.5 * m;
  if (aim) {
    const load = smooth(aim.t / 0.25);
    up += aim.dyno ? -44 * load : 7 * load;
    if (!aim.dyno) _hang.z = mix(_hang.z, barkZ(s.x, at.h + 120) + 32, load * 0.8);
  }
  // Down to a chest to open it, with both hands on the lid
  const bent = bentDown();
  if (game.bounce) up -= 34 * readyToJump();
  up -= 47 * bent;
  _hang.x -= Math.sin(yaw) * 12 * bent;
  _hang.z -= Math.cos(yaw) * 12 * bent;
  _hang.y = chest.p.y;
  spring(chest, _hang, 230, 28, dt);
  chest.p.y += (at.h + up - chest.p.y) * (1 - Math.exp(-(aim ? 12 : 40) * dt));
  chest.v.y = 0;
  _w.set(s.x + rx * sway, chest.p.y - 45, s.z + rz * sway + (aim && aim.dyno ? 18 : 0));
  hips.p.lerp(_w, 1 - Math.exp(-24 * dt));
  hips.v.set(0, 0, 0);

  if (aim) return;
  if (bent > 0.05) {
    const box = game.opening.chest, lift = smooth((game.opening.t - 0.32) / 0.3), lid = flat({ a: box.a, rad: box.rad + mix(16, 2, lift), h: at.h + mix(26, 50, lift) });
    hands.forEach((w, i) => follow(w, _w.set(lid.x + rx * (i ? 13 : -13), lid.h, lid.z + rz * (i ? 13 : -13)), 14, dt));
    return;
  }
  // Arms swing like pendulums, each with the leg on the other side. Elbows bend more in front.
  hands.forEach((w, i) => {
    const side = i ? 1 : -1, swing = -Math.cos((footPhase(i) - 0.03) * Math.PI * 2);
    const upper = m * (0.36 * swing - 0.02) - 0.05, lower = upper + 0.26 + m * (0.2 + 0.22 * Math.max(0, swing));
    const long = ARM * armRelaxed(), front = long * (Math.sin(upper) + Math.sin(lower)), down = long * (Math.cos(upper) + Math.cos(lower));
    const right = side * mix(31, 37 - 9 * Math.max(0, swing), m);   // wide enough to pass the shirt
    _w.set(chest.p.x + rx * right - Math.sin(yaw) * front, chest.p.y + 5 - down, chest.p.z + rz * right - Math.cos(yaw) * front);
    follow(w, _w, 15, dt);
  });
}
