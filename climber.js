// The climber: her 3D model, and how she moves.
//
// There are no recorded animations. The chest, hips and feet are weights on springs.
// Hands and feet hold on to real spots on the tree, and the elbows, knees and body
// follow from that. Clothes are in clothes.js, so new ones never touch this file.

const SIZE = 1.25;
const ARM = 31 * SIZE;   // length of each half of an arm
const LEG = 33 * SIZE;   // length of each half of a leg
const BONES = ["chest", "hips", "armLeft", "foreLeft", "armRight", "foreRight", "thighLeft", "shinLeft", "thighRight", "shinRight"];
const SIDES = ["Left", "Right"];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- The 3D model ----------

const model = (() => {
  const root = new THREE.Group();
  const bones = {}, starts = {
    chest: V(), hips: V(0, -36, 0),
    armLeft: V(-15.5, 4), foreLeft: V(-46.5, 4), armRight: V(15.5, 4), foreRight: V(46.5, 4),
    thighLeft: V(-8, -42), shinLeft: V(-9.6, -75), thighRight: V(8, -42), shinRight: V(9.6, -75),
  };
  for (const name of BONES) {
    bones[name] = new THREE.Bone();
    starts[name].multiplyScalar(SIZE);
    root.add(bones[name]);
  }
  const skeleton = new THREE.Skeleton(BONES.map((n) => bones[n]), BONES.map((n) => new THREE.Matrix4().makeTranslation(starts[n]).invert()));

  function bend(shape, material) {
    const m = new THREE.SkinnedMesh(shape, material);
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  }
  function solid(parent, shape, material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
    const m = new THREE.Mesh(shape, material);
    m.position.set(x, y, z).multiplyScalar(SIZE);
    m.scale.set(sx, sy, sz).multiplyScalar(SIZE);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const paint = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
  const painted = (roughness) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness });
  const ball = new THREE.SphereGeometry(1, 22, 16);
  const skin = paint(SKINS[2], 0.62), faceSkin = painted(0.6), lips = paint(SKINS[2], 0.5);
  const hair = paint(HAIR_COLOURS[2], 0.55), hairDark = paint(HAIR_COLOURS[2], 0.6), strands = painted(0.55);

  const flesh = (def) => makeShape(def.parts, { ...def, step: 1.2, scale: SIZE, bones: BONES });
  const middle = bend(flesh(MIDDLE), skin);

  // The rest of the body is made again for every level of strength
  let boy = false, muscle = 0;
  const builds = {};
  const [body, shoulders, legs] = [0, 1, 2].map(() => bend(undefined, skin));
  function setBuild(who, strength) {
    boy = who === "boy";
    muscle = strength / SETTINGS.upgradePrices.length;
    const key = strength + who;
    builds[key] = builds[key] || [flesh(BODY(muscle)), flesh(SHOULDERS(muscle, boy)), flesh(LEGS(muscle))];
    [body, shoulders, legs].forEach((m, i) => { m.geometry = builds[key][i]; });
  }

  // Head. It turns around the top of the neck.
  const head = new THREE.Group();
  root.add(head);
  const face = new THREE.Group();
  face.position.y = -20 * SIZE;
  head.add(face);
  const one = (def) => makeShape(def.parts, def);
  function makeHead(boy) {
    const g = new THREE.Group();
    face.add(g);
    solid(g, one(HEAD(boy)), faceSkin).receiveShadow = false;
    const smile = solid(g, new THREE.TorusGeometry(3.6, boy ? 0.4 : 0.5, 8, 18, 1.15), lips, 0, 26.7, -9.9, 0.9, 0.9, 0.8);
    smile.rotation.set(0.12, 0, -Math.PI / 2 - 0.575);
    const lash = new THREE.TorusGeometry(2.25, boy ? 0.24 : 0.4, 8, 18, 2.5);
    for (const s of [-1, 1]) {
      solid(g, ball, paint("#ffffff", 0.25), s * 4, 29.7, -8.35, 2.15, 1.75, 1.5);
      solid(g, ball, paint(LOOK.eyes, 0.2), s * 3.85, 29.7, -9.3, 1.3, 1.4, 0.75);
      solid(g, ball, paint("#130c08", 0.1), s * 3.82, 29.7, -9.75, 0.7, 0.8, 0.45);
      solid(g, ball, new THREE.MeshBasicMaterial({ color: "#ffffff" }), s * 3.82 - 0.5, 30.4, -10.05, 0.32);
      const l = solid(g, lash, paint("#2a1710", 0.6), s * 4, 29.4, -9.1, 1, 0.92, 1);
      l.rotation.set(0.12, s * -0.2, 0.32);
      const brow = solid(g, new THREE.CapsuleGeometry(boy ? 0.72 : 0.5, 3.4, 4, 10), hairDark, s * 4.3, boy ? 33 : 33.4, -9.3);
      brow.rotation.set(0, s * -0.25, Math.PI / 2 + s * 0.12);
    }
    return g;
  }
  const heads = {};
  function setWho(who) {
    heads[who] = heads[who] || makeHead(who === "boy");
    for (const k in heads) heads[k].visible = k === who;
  }

  // Hair. Each style is made twice: with and without a hat on top.
  const hairs = {};
  let style = HAIRS[0];
  function fitHair() {
    const hat = Boolean(worn.hat && worn.hat.geometry), key = style.id + hat;
    hairs[key] = hairs[key] || solid(face, one({ step: 0.62, ...style, limit: hat ? underHat : undefined }), strands);
    for (const k in hairs) hairs[k].visible = k === key;
  }
  function setLook(look) {
    skin.color.set(look.skin);
    faceSkin.color.copy(skin.color);
    lips.color.copy(skin.color).lerp(new THREE.Color("#a33f48"), 0.5);
    hair.color.set(look.colour);
    strands.color.copy(hair.color);
    hairDark.color.copy(hair.color).multiplyScalar(0.55);
    style = HAIRS.find((h) => h.id === look.hair) || HAIRS[0];
    fitHair();
    braids.forEach((b, i) => {
      const pony = style.tails === "ponytail";
      b.root.set(...(pony ? [0, 7, 14.6] : [b.side * 8, -1.5, 11.4]));
      b.links.forEach(({ link }) => {
        link.visible = pony ? i === 0 : style.tails === "braids";
        link.children[0].visible = !pony;
        link.children[1].visible = pony;
      });
    });
  }

  // Two braids, or a ponytail that uses the first of the two. Each link of a braid is a pair of plaits. See updateBraids().
  const braids = [-1, 1].map((side) => ({
    side, root: V(),
    links: Array.from({ length: 11 }, (_, i) => {
      const link = new THREE.Group(), plait = new THREE.Group(), tail = new THREE.Group(), size = 4.1 - i * 0.13;
      link.add(plait, tail);
      if (i < 9) {
        for (const k of [-1, 1]) {
          const p = solid(plait, ball, (i + (k > 0)) % 2 ? hair : hairDark, k * size * 0.42, 0, 0, size * 0.72, size * 1.12, size * 0.8);
          p.rotation.z = k * 0.62;
        }
      } else if (i === 9) solid(plait, ball, paint(LOOK.hairTies, 0.5), 0, 1.2, 0, 2.7, 1.8, 2.7);
      else solid(plait, ball, hair, 0, 0.6, 0, 2.5, 5, 2.2);
      const thick = i ? 4.9 * Math.pow(Math.sin(Math.PI * (0.24 + i * 0.068)), 0.8) + 0.4 : 0;
      if (i) solid(tail, ball, hair, 0, 0, 0, thick, 6.4, thick * 0.8);
      else solid(tail, ball, paint(LOOK.hairTies, 0.5), 0, 0, 0, 3, 3, 1.8);
      root.add(link);
      return { link, at: V(), was: V(), ready: false };
    }),
  }));

  const hands = [-1, 1].map((s) => {
    const g = new THREE.Group(), shape = handShape(s);
    solid(g, makeShape(shape.parts, shape), skin);
    root.add(g);
    return g;
  });
  const shoes = [0, 1].map(() => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(undefined, painted(0.6)));
    g.children[0].scale.setScalar(SIZE);
    g.children[0].castShadow = g.children[0].receiveShadow = true;
    root.add(g);
    return g;
  });

  const worn = {};
  // Puts clothes on. Shapes are remembered, so changing back is quick.
  const made = {};
  function make(id) {
    const item = clothesById(id), { slot } = item;
    const key = slot === "top" ? [id, boy, muscle].join() : id;
    if (!made[key]) {
      let g = GARMENTS[item.make](item), m;
      if (slot === "top") g = fitTop(g, boy, muscle);
      if (!g) m = new THREE.Group();
      else if (slot === "hat" || slot === "eyes") {
        m = solid(face, makeShape(g.parts, { step: 0.7, ...g }), g.material || painted(0.85));
      } else {
        m = bend(makeShape(g.parts, { step: 1.25, ...g, scale: SIZE, bones: BONES }), g.material || painted(0.88));
        Object.assign(m.userData, { sleeveless: Boolean(g.sleeveless), short: Boolean(g.short), bareLegs: Boolean(g.bareLegs) });
      }
      m.visible = false;
      made[key] = m;
    }
    return made[key];
  }
  function wear(slot, id) {
    const item = clothesById(id);
    if (!item || item.slot !== slot) return;
    const m = make(id);
    if (worn[slot]) worn[slot].visible = false;
    worn[slot] = m;
    worn[slot].visible = true;
    if (slot === "hat") fitHair();
    if (slot === "pants") legs.visible = worn.pants.userData.bareLegs;
    if (slot === "top") {
      shoulders.visible = worn.top.userData.sleeveless;
      middle.visible = worn.top.userData.short;
    }
  }
  const shoesMade = {};
  function makeShoe(level, side) {
    const key = level || (side ? "right" : "left");
    if (!shoesMade[key]) {
      const s = level ? shoeShape(level) : footShape(side ? 1 : -1);
      shoesMade[key] = { geometry: makeShape(s.parts, s), material: s.material || skin };
    }
    return shoesMade[key];
  }
  function setShoes(level) {
    shoes.forEach((g, i) => Object.assign(g.children[0], makeShoe(level, i)));
  }
  return { make, setWho, setBuild, setLook, root, bones, starts, head, hands, shoes, braids, wear, setShoes, makeShoe };
})();
rig.add(model.root);

function dressClimber(wearing = save.wearing) {
  const who = save.who || "girl", { look } = save;
  model.setWho(who);
  model.setBuild(who, save.upgrades.strength);
  model.setLook({ skin: SKINS[look.skin], colour: HAIR_COLOURS[look.colour], hair: look.hair[who] });
  for (const slot in wearing) model.wear(slot, wearing[slot]);
  model.setShoes(save.upgrades.shoes);
}

// ---------- How she moves ----------

// Places are seen from the camera's side: x is left or right, y is height, z is towards the camera
const weight = () => ({ p: V(), v: V() });
const body = {
  chest: weight(), hips: weight(),
  hands: [weight(), weight()], feet: [weight(), weight()],
  tilt: 0, turn: 0,
};
const allWeights = [body.chest, body.hips, ...body.hands, ...body.feet];
allWeights.slice(-2).forEach((f) => { f.step = null; });

const _t = V(), _u = V(), _w = V();

// Pulls a weight towards a place like a spring. More "stiff" is quicker, more "damp" is less bouncy.
function spring(w, target, stiff, damp, dt) {
  w.v.addScaledVector(_t.subVectors(target, w.p), stiff * dt);
  w.v.multiplyScalar(Math.exp(-damp * dt));
  w.p.addScaledVector(w.v, dt);
}
// Moves a hand or foot to a place without any bounce
function glide(w, target, speed, dt) {
  const k = 1 - Math.exp(-speed * dt);
  _t.subVectors(target, w.p).multiplyScalar(k);
  w.p.add(_t);
  if (dt > 0) w.v.copy(_t).divideScalar(dt);
}

// When the camera turns or rises, everything attached to the tree moves with it
function shiftClimber(dx, dz) {
  shiftRagdoll(dx, 0, dz);
  for (const w of allWeights) {
    w.p.x += dx;
    w.p.z += dz;
  }
  for (const f of body.feet) if (f.step) { f.step.from.x += dx; f.step.from.z += dz; }
  if (game.move) {
    for (const k of ["start", "end", "spot", "handFrom"]) if (game.move[k]) { game.move[k].x += dx; game.move[k].z += dz; }
  }
}

function placeClimber(at) {
  const s = flat(at);
  allWeights.forEach((w) => w.v.set(0, 0, 0));
  body.chest.p.set(s.x, at.h + STAND, s.z);
  body.hips.p.set(s.x, at.h + STAND - 45, s.z);
  body.hands.forEach((w, i) => w.p.set(s.x + (i ? 34 : -34), at.h + 88, s.z));
  body.feet.forEach((w, i) => { w.p.set(s.x + (i ? 15 : -15), at.h + 8, s.z); w.step = null; });
  body.tilt = body.turn = 0;
  model.braids.forEach((b) => b.links.forEach((l) => { l.ready = false; }));
}

// Where a hand goes on a hold
function gripPoint(p, out = V()) {
  const s = flat(p);
  if (p.kind === "platform") return out.set(s.x, s.h + 4, s.z);
  if (p.kind === "branch") return out.set(s.x, s.h + 11, s.z + 2);
  if (p.kind === "rung") return out.set(s.x, s.h + 5, barkZ(s.x, s.h) + 24);
  return out.set(s.x, s.h + (p.kind === "big" ? 7 : 4), barkZ(s.x, s.h) + (p.kind === "big" ? 17 : 13));
}
// Where the chest hangs under a hold
function hangPoint(p, drop = 66, out = V()) {
  const s = flat(p), y = s.h - drop;
  return out.set(s.x, y, p.kind === "branch" ? s.z + 3 : barkZ(s.x, y) + 31);
}
// Where the chest must be so that this hand can touch a spot
function chestFor(spot, hand, from, out = V()) {
  _u.subVectors(from, spot).setZ(0).normalize();
  out.copy(spot).addScaledVector(_u, ARM * 1.78);
  out.x -= (hand ? 15 : -15) * SIZE * 0.8;
  out.y -= 4 * SIZE;
  out.z = barkZ(out.x, out.y) + 27;
  return out;
}

const leadHand = () => game.hand;

function dangleFeet(dt, loose, lineX = 0) {
  body.feet.forEach((f, i) => {
    f.step = null;
    const hips = body.hips.p;
    _w.set(hips.x + (i ? 9 : -9) + lineX * LEG * 1.9, hips.y - (LEG * (i ? 1.78 : 1.66) + 6) * Math.sqrt(1 - lineX * lineX * 0.8), hips.z + 5 + Math.sin(view.time * 1.7 + i) * 4);
    spring(f, _w, loose ? 62 : 90, loose ? 3.2 : 7, dt);
    f.p.y = Math.min(f.p.y, hips.y - LEG * (i ? 1.45 : 1.25) * (1 - Math.abs(lineX) * 0.5));   // legs hang, they do not fold up
    f.p.z = Math.max(f.p.z, barkZ(f.p.x, f.p.y) + 9);
  });
}

function climbFeet(dt) {
  // A foot stays on its spot until the hips have moved on, then steps to a new one
  const hips = body.hips.p;
  body.feet.forEach((f, i) => {
    const high = i === leadHand() ? 1 : 0;
    const x = hips.x + (i ? 1 : -1) * (high ? 25 : 21), y = hips.y - (high ? 50 : 68);
    const other = body.feet[1 - i];
    const off = Math.hypot(f.p.x - x, f.p.y - y);
    if (!f.step && off > 30 && (!other.step || other.step.t > 0.7 || off > 75)) f.step = { t: 0, from: f.p.clone() };
    const z = barkZ(x, y) + 9;
    if (f.step) {
      f.step.t = Math.min(1, f.step.t + dt * 5.2);
      const t = smooth(f.step.t);
      f.p.lerpVectors(f.step.from, _w.set(x, y, z), t);
      f.p.z += Math.sin(t * Math.PI) * 17;
      if (f.step.t >= 1) { f.step = null; sound.step(); }
    } else f.p.z += (barkZ(f.p.x, f.p.y) + 9 - f.p.z) * (1 - Math.exp(-14 * dt));
    f.v.set(0, 0, 0);
  });
}

function standFeet(x, y, z, dt, speed = 12) {
  body.feet.forEach((f, i) => { f.step = null; glide(f, _w.set(x + (i ? 15 : -15), y + 8, z + (i ? 2 : -2)), speed, dt); });
}

function hipsFollow(dt, tuck = 0, stiff = 120, damp = 11) {
  const c = body.chest.p;
  const feet = (body.feet[0].p.x + body.feet[1].p.x) / 2;
  spring(body.hips, _w.set(mix(c.x, feet, 0.22), c.y - 44, c.z + 3 + tuck), stiff, damp, dt);
  // The back cannot stretch
  _t.subVectors(body.hips.p, c);
  const long = _t.length();
  if (long > 47 || long < 40) body.hips.p.copy(c).addScaledVector(_t, clamp(long, 40, 47) / long);
}

const _aim = V(), _hang = V(), _grip = V(), _reach = V(), _spot = V();

function updateClimber(dt) {
  if (dt <= 0) return;
  const { mode, at, prev, move, aim } = game;
  const { chest, hips, hands, feet } = body;
  const lead = hands[leadHand()], free = hands[1 - leadHand()], freeSide = leadHand() ? -1 : 1;
  let lean = 0;

  if (mode === "platform" || mode === "title" || mode === "won") {
    const s = flat(at), breathe = Math.sin(view.time * 2.2) * 1.2;
    let up = STAND - 3 + breathe;
    _hang.set(s.x, 0, s.z);
    if (aim) {
      const load = smooth(aim.t / 0.25), dyno = aim.dyno;
      up += dyno ? -26 * load : 7 * load;
      if (!dyno) _hang.z = mix(s.z, barkZ(s.x, at.h + 120) + 32, load * 0.8);
    }
    _hang.y = at.h + up;
    spring(chest, _hang, 90, 12, dt);
    hipsFollow(dt, aim && aim.dyno ? 10 : 0);
    standFeet(s.x, at.h, s.z, dt);
    if (mode === "won") {
      hands.forEach((w, i) => glide(w, _w.set(chest.p.x + (i ? 38 : -38), chest.p.y + 58 + Math.sin(view.time * 8 + i) * 5, s.z), 10, dt));
    } else if (mode === "title" && !game.shopping) {
      glide(hands[0], _w.set(chest.p.x - 31, hips.p.y + 1, s.z + 2), 9, dt);
      const wave = Math.sin(view.time * 0.9) > 0.1;
      if (wave) glide(hands[1], _w.set(chest.p.x + 47 + Math.sin(view.time * 8) * 9, chest.p.y + 46, s.z + 16), 9, dt);
      else glide(hands[1], _w.set(chest.p.x + 31, hips.p.y + 1, s.z + 2), 7, dt);
    } else if (aim && !aim.dyno) {
      const hand = hands[aim.hand];
      aimSpot(_spot);
      glide(hand, _spot, 26, dt);
      glide(hands[1 - aim.hand], _w.set(chest.p.x + (aim.hand ? -34 : 34), chest.p.y - 30, s.z - 14), 10, dt);
    } else {
      const swing = aim ? 26 : 0;
      hands.forEach((w, i) => glide(w, _w.set(chest.p.x + (i ? 29 : -29), chest.p.y - 62 + swing * 0.4, s.z + 6 + swing), 9, dt));
    }
  } else if (mode === "hold") {
    gripPoint(at, _grip);
    hangPoint(at, 66, _hang);
    _hang.x -= freeSide * -9;
    const tired = game.holdLeft < 0.3 ? Math.sin(view.time * 50) * 1.8 * (1 - game.holdLeft / 0.3) : 0;
    _hang.x += tired + Math.sin(view.time * 1.1) * 1.5;
    _hang.y += Math.sin(view.time * 2.1) * 1.1;
    let stiff = 62, damp = 9.5, tuck = 4;
    if (aim) {
      const load = smooth(aim.t / 0.3);
      if (aim.dyno) {
        // Sink away from the target and bounce, ready to jump
        gripPoint(game.target, _aim);
        _u.subVectors(_aim, _grip).setZ(0).normalize();
        const pump = 12 + Math.sin(aim.t * 7) * 6;
        _hang.addScaledVector(_u, -load * pump);
        _hang.z += load * 9;
        tuck = 4 + load * 12;
      } else {
        // Lean and pull up until the free hand can touch the target
        gripPoint(game.target, _aim);
        chestFor(_aim, aim.hand, _grip, _reach);
        _hang.lerp(_reach, load * 0.94);
        stiff = 95;
        damp = 12;
      }
    }
    const swinging = game.swing > 0 || at.kind === "branch";
    let lineX = 0;
    if (swinging) { stiff = 34; damp = 2.6; }
    if (game.swing > 0) {
      // Swing from the hand like a pendulum, a little less each time, and settle as the swing ends
      const s = game.pendulum;
      s.t += dt;
      const angle = s.dir * s.wide * Math.sin(s.t * 5.2) * Math.exp(-s.t * 0.75) * smooth(game.swing / 0.45);
      const drop = _grip.y - _hang.y;
      _hang.x = _grip.x + Math.sin(angle) * drop;
      _hang.y = _grip.y - Math.cos(angle) * drop;
      _hang.z += Math.abs(Math.sin(angle)) * 14 + 6;
      lineX = Math.sin(angle);
      stiff = 170;
      damp = 13;
    }
    spring(chest, _hang, stiff, damp, dt);
    // An arm cannot stretch: the body swings around the hand
    _t.subVectors(chest.p, _grip);
    const far = ARM * 2 + 10;
    if (_t.length() > far) {
      _t.setLength(far);
      chest.p.copy(_grip).add(_t);
      _t.normalize();
      const away = chest.v.dot(_t);
      if (away > 0) chest.v.addScaledVector(_t, -away * 0.8);
    }
    chest.p.z = Math.max(chest.p.z, barkZ(chest.p.x, chest.p.y) + 22);
    if (lineX) {
      // Hips and legs trail behind on the same line, like the end of a rope
      _w.set(chest.p.x + lineX * 50, chest.p.y - 44 * Math.sqrt(1 - lineX * lineX), chest.p.z + 5);
      spring(hips, _w, 150, 9, dt);
      _t.subVectors(hips.p, chest.p);
      hips.p.copy(chest.p).addScaledVector(_t, clamp(_t.length(), 40, 47) / _t.length());
    } else hipsFollow(dt, tuck, swinging ? 70 : 120, swinging ? 4 : 11);
    glide(lead, _grip, 38, dt);
    if (aim && !aim.dyno && hands[aim.hand] === free) {
      aimSpot(_spot);
      glide(free, _spot, 24, dt);
    } else {
      // Keep the old hold while it is close enough, else share this one
      const old = prev && prev.kind !== "platform" && !aim ? gripPoint(prev, _aim) : null;
      if (old && Math.hypot(old.x - chest.p.x - freeSide * 19, old.y - chest.p.y - 5) < ARM * 1.9) glide(free, old, 16, dt);
      else glide(free, _w.copy(_grip).add(_t.set(freeSide * 15, -6, at.kind === "branch" ? 3 : -3)), 13, dt);
    }
    if (swinging) dangleFeet(dt, true, lineX); else climbFeet(dt);
  } else if (mode === "reach") {
    // The hand is already near the target, so this is quick. The body follows after.
    const t = move.t, hand = hands[move.hand], other = hands[1 - move.hand];
    if (move.caught) gripPoint(move.to, move.spot);
    _w.lerpVectors(move.handFrom, move.spot, smooth(t));
    glide(hand, _w, 60, dt);
    if (move.from.kind !== "platform") { gripPoint(move.from, _grip); glide(other, _grip, 30, dt); }
    chestFor(move.spot, move.hand, move.from.kind === "platform" ? chest.p : _grip, _reach);
    spring(chest, _reach, 110, 12, dt);
    hipsFollow(dt, 3);
    if (move.from.kind === "platform") dangleFeet(dt, false); else climbFeet(dt);
  } else if (mode === "mantle") {
    // Up through the gap in the planks, push down, and stand
    const t = move.t, s = flat(move.to), hole = flat({ a: move.to.hole, h: move.to.h, rad: R + 34 });
    const up = smooth(t / 0.62), over = smooth((t - 0.45) / 0.5);
    _hang.set(mix(mix(move.x0, hole.x, up), s.x, over), mix(move.y0, move.to.h + STAND - 6, up) - Math.sin(over * Math.PI) * 12, mix(mix(move.z0, hole.z, up), s.z, over));
    chest.v.subVectors(_hang, chest.p).divideScalar(dt).clampLength(0, 260);
    chest.p.copy(_hang);
    hipsFollow(dt, 6, 200, 14);
    hands.forEach((w, i) => {
      if (t < 0.72) glide(w, _w.set(mix(hole.x, s.x, i === (s.x > hole.x ? 1 : 0) ? 0.75 : 0.1) + (i ? 14 : -14) * 0.6, move.to.h + 5, s.z + (i ? 4 : -4)), 20, dt);
      else glide(w, _w.set(chest.p.x + (i ? 30 : -30), chest.p.y - 55, s.z + 6), 9, dt);
    });
    if (t < 0.42) dangleFeet(dt, false); else standFeet(s.x, move.to.h, s.z, dt, 15);
    lean = Math.sin(over * Math.PI) * 0.25 * Math.sign(s.x - hole.x);
  } else if (mode === "dyno") {
    // A real jump: a straight line plus the rise and fall that gravity gives
    const t = move.t;
    if (move.caught) { hangPoint(move.to, 74, move.end); gripPoint(move.to, move.spot); }
    _w.copy(chest.p);
    chest.p.lerpVectors(move.start, move.end, t);
    chest.p.y += 0.5 * move.gravity * move.seconds * move.seconds * t * (1 - t);
    chest.p.z += Math.sin(t * Math.PI) * 24;
    chest.v.subVectors(chest.p, _w).divideScalar(dt).clampLength(0, 700);
    hipsFollow(dt, 4 + Math.sin(move.t * Math.PI) * 8, 150, 9);
    const hand = hands[move.hand], other = hands[1 - move.hand], up = smooth((move.t - 0.2) / 0.6);
    if (move.t < 0.16) gripPoint(move.from, _grip).y -= 4;
    if (move.t < 0.16 && move.from.kind !== "platform") hands.forEach((w) => glide(w, _grip, 20, dt));
    else {
      _w.set(chest.p.x + (move.hand ? 20 : -20), chest.p.y + 60, chest.p.z - 8).lerp(move.spot, up);
      glide(hand, _w, 26, dt);
      glide(other, _w.set(chest.p.x + (move.hand ? -34 : 34), chest.p.y + 34 + up * 14, chest.p.z - 6), 13, dt);
    }
    if (move.t < 0.18 && move.from.kind !== "platform") body.feet.forEach((f) => { f.step = null; });
    else dangleFeet(dt, true);
  } else if (mode === "fall") {
    updateRagdoll(dt);
    return;
  } else if (mode === "swept") {
    // Hanging from the claws of the eagle or the dragon
    const e = game.dragon || game.eagle, low = game.dragon ? DRAGON_HANG : 40;
    _hang.set(e.x, e.h - low - 68, e.z);
    chest.v.set(e.dir * 220, 60, 0);
    chest.p.lerp(_hang, 1 - Math.exp(-16 * dt));
    hipsFollow(dt, 3, 80, 4);
    hands.forEach((w, i) => glide(w, _w.set(e.x + (i ? 13 : -13), e.h - low, e.z), 30, dt));
    dangleFeet(dt, true);
  }

  const pull = clamp((chest.p.x - hips.p.x) * -0.02, -0.45, 0.45) + lean;
  body.tilt += (pull - body.tilt) * (1 - Math.exp(-12 * dt));
}

// ---------- Putting the model in place ----------

const DOWN = V(0, -1, 0), UP = V(0, 1, 0);
const _a = V(), _b = V(), _dir = V(), _mid = V(), _pole = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const restArm = [V(-1, 0, 0), V(1, 0, 0)];
const restThigh = [V(-1.6, -33, 0).normalize(), V(1.6, -33, 0).normalize()];
const restShin = [V(-0.9, -33, 0).normalize(), V(0.9, -33, 0).normalize()];

// Bends an arm or leg from start to end. "pole" is the way the elbow or knee points.
// "base" is how the chest or hips are turned, so that sleeves and trouser legs turn with them.
const _rest = V();
function poseLimb(upper, lower, restUpper, restLower, start, end, pole, length, base) {
  _dir.subVectors(end, start);
  let d = _dir.length() || 1;
  _dir.divideScalar(d);
  if (d > length * 1.985) {
    d = length * 1.985;
    end.copy(start).addScaledVector(_dir, d);
  }
  _pole.copy(pole).addScaledVector(_dir, -pole.dot(_dir)).normalize();
  _mid.copy(start).addScaledVector(_dir, d / 2).addScaledVector(_pole, Math.sqrt(Math.max(0, length * length - (d * d) / 4)));
  upper.position.copy(start);
  upper.quaternion.setFromUnitVectors(_rest.copy(restUpper).applyQuaternion(base), _dir.subVectors(_mid, start).normalize()).multiply(base);
  lower.position.copy(_mid);
  lower.quaternion.setFromUnitVectors(_rest.copy(restLower).applyQuaternion(base), _dir.subVectors(end, _mid).normalize()).multiply(base);
}

let modelTime = 0;
const headTurn = { x: 0, y: 0 };

function drawClimberModel() {
  const { mode } = game, { bones, starts, head, hands, shoes } = model;
  const step = clamp(view.time - modelTime, 0, 0.05);
  modelTime = view.time;
  const climbing = mode === "hold" || mode === "reach" || mode === "dyno" || mode === "swept";
  const facing = mode === "title" ? Math.PI + game.spinView : 0;   // she faces you on the title screen
  body.turn += (facing - body.turn) * (step ? 1 - Math.exp(-9 * step) : 1);
  if (mode === "title") body.turn = facing;
  const yaw = body.turn, turned = Math.cos(yaw) < 0 ? -1 : 1;

  if (mode === "fall" && ragdoll.on) {
    drawRagdoll();
    updateBraids(step);
    return;
  }

  // Chest and hips
  const c = body.chest.p, h = body.hips.p;
  _a.subVectors(c, h).normalize();
  const twist = climbing ? clamp((body.hands[1].p.y - body.hands[0].p.y) * 0.0035, -0.35, 0.35) : 0;
  const chestLean = climbing ? -0.1 : 0;
  bones.chest.position.copy(c);
  bones.chest.quaternion.setFromUnitVectors(UP, _a);
  bones.chest.quaternion.multiply(_q.setFromEuler(_e.set(chestLean, yaw, twist * 0.55)));
  bones.hips.quaternion.copy(bones.chest.quaternion);
  bones.hips.quaternion.setFromEuler(_e.set(climbing ? 0.1 : 0, yaw + twist * 0.6, mode === "hold" && game.swing > 0 ? _e.setFromQuaternion(bones.chest.quaternion).z : body.tilt * -0.4));
  // The hips turn around their own middle, joined to the back
  bones.hips.position.copy(c).add(_b.copy(starts.hips).applyQuaternion(bones.chest.quaternion));

  // Arms
  body.hands.forEach((w, side) => {
    const s = side ? 1 : -1;
    // Seen from the front, her left and right swap places
    const i = turned < 0 ? 1 - side : side, bone = SIDES[i];
    _a.copy(starts["arm" + bone]);
    if (w.p.y > c.y + 20) { _a.y += 5; _a.x *= 0.93; }   // shoulders lift with the arms
    _a.applyQuaternion(bones.chest.quaternion).add(c);
    _b.copy(w.p);
    const high = clamp((w.p.y - c.y) / 60, -1, 1);
    _w.set(s * (0.7 + 0.3 * high), -0.75, climbing ? 0.5 : -0.1 * turned);
    if (!climbing && w.p.y < c.y) _w.set(s * 0.9, 0.1, 0.8 * turned);
    // The wrist is a little below the fingers
    const grip = climbing && mode !== "swept" && w.p.y > c.y - 30;
    if (grip) { _b.y -= 11; _b.z += 6; }
    poseLimb(bones["arm" + bone], bones["fore" + bone], restArm[i], restArm[i], _a, _b, _w, ARM, bones.chest.quaternion);
    const hand = hands[i];
    hand.position.copy(_b);
    _dir.subVectors(_b, bones["fore" + bone].position).normalize();
    if (grip) _dir.multiplyScalar(0.5).add(_t.set(-s * 0.1, 0.8, -0.12)).normalize();
    // Palms face the tree, or her legs when she stands
    _pole.set(0, 0, 1);
    if (!grip && !climbing) _pole.set(s, 0, 0.15 * turned);
    if (mode === "title" && w.p.y > c.y) _pole.set(0, 0, -1);
    _pole.addScaledVector(_dir, -_pole.dot(_dir)).normalize();
    _t.crossVectors(_dir, _pole);
    hand.quaternion.setFromRotationMatrix(_m.makeBasis(_t, _dir, _pole));
  });

  // Legs
  body.feet.forEach((f, side) => {
    const s = side ? 1 : -1, i = turned < 0 ? 1 - side : side, bone = SIDES[i];
    _a.copy(starts["thigh" + bone]).sub(starts.hips).applyQuaternion(bones.hips.quaternion).add(bones.hips.position);
    _b.copy(f.p);
    const onWall = mode === "hold" || mode === "reach";
    if (onWall) _b.z += 6;
    _w.set(s * (onWall ? 1 : 0.28), onWall ? 0.35 : 0, onWall ? 0.35 : -turned);
    poseLimb(bones["thigh" + bone], bones["shin" + bone], restThigh[i], restShin[i], _a, _b, _w, LEG, bones.hips.quaternion);
    const shoe = shoes[i];
    shoe.position.copy(_b);
    _q.setFromUnitVectors(DOWN, _dir.subVectors(_b, bones["shin" + bone].position).normalize());
    if (onWall && !(game.swing > 0) && game.at.kind !== "branch") shoe.rotation.set(0.38, -s * 0.55, 0);
    else if (mode === "platform" || mode === "title" || mode === "won" || mode === "mantle") shoe.rotation.set(0, yaw - s * 0.22 * turned, 0);
    else shoe.quaternion.copy(_q).multiply(_q.setFromEuler(_e.set(-0.55, yaw, 0)));
  });

  // Head: looks at the target, or at you
  const t = game.target && game.mode !== "title" ? flat(game.target) : null;
  let lookY = 0, lookX = climbing ? 0.42 : 0.08;
  if (t) {
    lookY = clamp((c.x - t.x) * 0.011, -0.95, 0.95);
    lookX = clamp((t.h - c.y - 35) * 0.006, -0.45, 0.65);
  }
  if (mode === "title") { lookX = -0.02 + Math.sin(view.time * 0.7) * 0.03; lookY = Math.sin(view.time * 0.5) * 0.12; }
  const k = 1 - Math.exp(-8 * step);
  headTurn.x += (lookX - headTurn.x) * k;
  headTurn.y += (lookY - headTurn.y) * k;
  head.position.set(0, 20 * SIZE, 0).applyQuaternion(bones.chest.quaternion).add(c);
  head.quaternion.copy(bones.chest.quaternion).multiply(_q.setFromEuler(_e.set(headTurn.x, headTurn.y, 0, "YXZ")));
  _e.order = "XYZ";
  head.updateMatrix();
  updateBraids(step);
}

// Braids are chains: each link keeps moving, falls, and stays close to the one above it
const LINK = 5.5 * SIZE;
const _root = V(), _back = V();
function updateBraids(step) {
  const c = body.chest.p, quat = model.bones.chest.quaternion;
  _back.set(0, 0, 1).applyQuaternion(quat);
  for (const { root, links } of model.braids) {
    _root.copy(root).multiplyScalar(SIZE).applyMatrix4(model.head.matrix);
    links.forEach((l, i) => {
      if (!l.ready || l.at.distanceTo(_root) > 260) {
        l.at.copy(_root).addScaledVector(_back, 4);
        l.at.y -= i * LINK;
        l.was.copy(l.at);
        l.ready = true;
      }
      if (i === 0) l.at.copy(_root);
      else if (step > 0) {
        _dir.subVectors(l.at, l.was).multiplyScalar(Math.pow(0.002, step)).clampLength(0, 7);
        l.was.copy(l.at);
        l.at.add(_dir);
        l.at.y -= 3600 * step * step;
      }
      if (i > 0) {
        // Lie on her back instead of going through it
        _t.subVectors(l.at, c);
        const behind = _t.dot(_back), low = _t.y;
        if (behind < 17 && low < 14 && low > -62 && Math.abs(_t.x) < 26) l.at.addScaledVector(_back, 17 - behind);
        const above = links[i - 1].at;
        _dir.subVectors(l.at, above).setLength(LINK);
        l.at.copy(above).add(_dir);
        l.at.y = Math.max(l.at.y, 4);
        l.link.quaternion.setFromUnitVectors(DOWN, _dir.normalize()).multiply(_q.setFromAxisAngle(UP, body.turn));
      } else l.link.quaternion.copy(quat);
      l.link.position.copy(l.at);
    });
  }
}
