// The dragon. It comes for you if you stay on one platform too long.

const DRAGON_HANG = 66;   // how far its claws are below its middle

const dragonModel = (() => {
  const root = new THREE.Group();
  const GREEN = new THREE.Color("#2f8f6b"), DARK = new THREE.Color("#1c5f52"), BELLY = new THREE.Color("#f0cf86");
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  const mat = (color, roughness = 0.6, more) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
  const part = (parent, shape, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(shape, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const scales = (x, y, z) => Math.sin(x * 1.5) * Math.sin(y * 1.5 + z * 1.2) * 0.3;
  const skin = (belly) => (x, y, z, up) => {
    if (up < -0.45 && belly) return Math.sin(x * 1.3) > -0.7 ? BELLY : "#c99b55";
    return GREEN.clone().lerp(DARK, clamp(up * 0.7 + scales(x, y, z), 0, 1));
  };

  // It flies towards +x
  part(root, makeShape([
    { a: [-24, 0, 0], b: [14, 2, 0], ra: 10, rb: 15 },
    { a: [16, 4, 0], b: [38, 20, 0], ra: 11, rb: 6.6 },
    { a: [38, 20, 0], b: [54, 26, 0], ra: 6.6, rb: 6 },
    ...both((s) => [{ a: [-12, -4, s * 9], b: [-4, -14, s * 11], ra: 8, rb: 5 }]),
  ], { blend: 6, step: 1.5, ripple: scales, paint: skin(true) }), painted);

  // The head, with a jaw that opens
  const head = new THREE.Group();
  head.position.set(56, 27, 0);
  root.add(head);
  part(head, makeShape([
    { a: [0, 1, 0], ra: 8.6, squash: [1.15, 0.95, 1] }, { a: [6, 0.6, 0], b: [23, -1, 0], ra: 6.4, rb: 4.6, squash: [1, 0.75, 1.05] },
    ...both((s) => [{ a: [5, 6, s * 5.4], ra: 3 }, { a: [22, 2, s * 2.6], ra: 1.8 }]),
  ], { blend: 3, step: 0.9, ripple: scales, paint: skin(false) }), painted);
  const jaw = new THREE.Group();
  jaw.position.set(3, -4, 0);
  head.add(jaw);
  part(jaw, makeShape([{ a: [0, 0, 0], b: [18, -1, 0], ra: 4.8, rb: 3.2, squash: [1, 0.6, 1.1] }], { step: 0.9, blend: 1, paint: () => BELLY }), painted);
  const ball = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(1, 1, 9), bone = mat("#fff1d2", 0.4);
  for (const s of [-1, 1]) {
    part(head, ball, mat("#ffd23c", 0.2, { emissive: "#c77a00", emissiveIntensity: 0.7 }), 6.5, 5.6, s * 7.2).scale.set(2.7, 2.7, 1.8);
    part(head, ball, mat("#160c06", 0.2), 7.2, 5.6, s * 8.6).scale.set(0.9, 2.2, 0.7);
    part(head, makeShape([{ a: [-3, 6, s * 4.6], b: [-13, 13, s * 8], ra: 2.8, rb: 1.9 }, { a: [-13, 13, s * 8], b: [-20, 23, s * 8.6], ra: 1.9, rb: 0.5 }], { step: 0.7, blend: 1 }), bone);
    for (let i = 0; i < 4; i++) {
      const tooth = part(head, cone, bone, 11 + i * 3.6, -4.6, s * (4.6 - i * 0.35));
      tooth.scale.set(0.9, 3.4, 0.9);
      tooth.rotation.x = Math.PI;
    }
    // Legs with big claws
    part(root, makeShape([
      { a: [-5, -13, s * 11], b: [0, -27, s * 12], ra: 5.4, rb: 3.2 },
      ...[-1, 0, 1].map((k) => ({ a: [0, -27, s * 12], b: [8 - Math.abs(k) * 2, -32, s * 12 + k * 6], ra: 2.8, rb: 1.8 })),
      { a: [0, -27, s * 12], b: [-7, -32, s * 12], ra: 2.6, rb: 1.6 },
    ], { step: 1, blend: 2, paint: skin(false) }), painted);
    for (const [x, z] of [[7, -7], [10, 0], [7, 7], [-8, 0]]) {
      const claw = part(root, cone, bone, x, -35, s * 12 + z);
      claw.scale.set(1.7, 6.5, 1.7);
      claw.rotation.x = Math.PI;
    }
  }

  const spikeColour = mat("#f08a3c", 0.5);
  const spike = (parent, x, y, size, lean) => {
    const m = part(parent, cone, spikeColour, x, y, 0);
    m.scale.set(size * 0.55, size * 1.5, size * 0.2);
    m.rotation.z = lean;
  };
  for (const [x, y, size, lean] of [[-18, 13, 6, 0.5], [-7, 16, 7, 0.4], [5, 18, 7.4, 0.35], [17, 19, 7, 0.75], [27, 24, 6, 0.85], [37, 30, 5.4, 0.7], [46, 33.5, 4.8, 0.5]]) spike(root, x, y, size, lean);

  // The tail is a chain of parts, so it can wave
  const tail = [];
  let parent = root;
  for (let i = 0; i < 6; i++) {
    const joint = new THREE.Group();
    joint.position.set(i ? -17 : -26, 0, 0);
    parent.add(joint);
    const wide = 9.4 - i * 1.45;
    part(joint, makeShape([{ a: [0, 0, 0], b: [-17, 0, 0], ra: wide, rb: wide - 1.45 }], { step: 1.2, blend: 1, ripple: scales, paint: skin(true) }), painted);
    if (i < 5) spike(joint, -8, wide + 1, 5.4 - i * 0.5, 0.5);
    tail.push(joint);
    parent = joint;
  }
  const tip = part(parent, cone, spikeColour, -25, 0, 0);
  tip.scale.set(8, 20, 1.6);
  tip.rotation.set(Math.PI / 2, 0, Math.PI / 2);

  // Wings: skin stretched between long fingers. "out" is away from the body and "back" is towards the tail.
  const skinMaterial = mat("#f08a3c", 0.6, { side: THREE.DoubleSide, emissive: "#7a2f10", emissiveIntensity: 0.35 });
  const boneMaterial = mat("#1f6b58", 0.6);
  const sheet = (s, draw) => {
    const shape = new THREE.Shape();
    draw(shape);
    const g = new THREE.ShapeGeometry(shape, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, -p.getY(i), 0, s * p.getX(i));
    g.computeVertexNormals();
    return g;
  };
  const finger = (parentWing, s, from, to, wide) => part(parentWing, makeShape([{ a: [-from[1], 0, s * from[0]], b: [-to[1], 0, s * to[0]], ra: wide, rb: wide * 0.45 }], { step: 1.1, blend: 1 }), boneMaterial);
  const wings = [-1, 1].map((s) => {
    const inner = new THREE.Group(), outer = new THREE.Group();
    inner.position.set(10, 10, s * 9);
    outer.position.set(14, 0, s * 60);
    part(inner, sheet(s, (g) => { g.moveTo(0, 0); g.lineTo(60, -14); g.lineTo(62, 56); g.quadraticCurveTo(38, 26, 0, 40); }), skinMaterial);
    part(outer, sheet(s, (g) => { g.moveTo(0, 0); g.lineTo(92, 26); g.quadraticCurveTo(62, 34, 58, 62); g.quadraticCurveTo(38, 48, 32, 76); g.quadraticCurveTo(16, 54, 2, 70); }), skinMaterial);
    finger(inner, s, [0, 0], [60, -14], 4.4);
    finger(outer, s, [0, 0], [92, 26], 3.4);
    finger(outer, s, [0, 0], [58, 62], 2.4);
    finger(outer, s, [0, 0], [32, 76], 2.4);
    finger(outer, s, [0, 0], [2, 70], 2.4);
    inner.add(outer);
    root.add(inner);
    return { inner, outer, s };
  });
  rig.add(root);
  root.visible = false;
  return { root, wings, tail, head, jaw };
})();

function drawDragonModel() {
  const d = game.dragon, { root, wings, tail, head, jaw } = dragonModel;
  root.visible = Boolean(d);
  if (!d) return;
  root.position.set(d.x, d.h, d.z);
  // It dives with its nose down, then climbs
  root.rotation.set(0, d.dir > 0 ? -0.45 : Math.PI + 0.45, d.tip);
  root.scale.setScalar(2);
  const beat = view.time * (d.state === "dive" ? 7 : 11);
  for (const { inner, outer, s } of wings) {
    const up = d.state === "dive" ? 0.45 : 0.1;
    inner.rotation.x = -s * (up + Math.sin(beat) * 0.55);
    outer.rotation.x = -s * (Math.sin(beat - 0.9) * 0.6 - 0.1);
  }
  tail.forEach((t, i) => t.rotation.set(0, Math.sin(view.time * 5 - i * 0.7) * 0.16, 0.07 + Math.sin(view.time * 4 - i * 0.6) * 0.09));
  head.rotation.z = d.state === "dive" ? -0.35 : -0.1;
  jaw.rotation.z = d.state === "dive" ? -0.5 : -0.16 - Math.abs(Math.sin(view.time * 6)) * 0.12;
}

// ---------- What it does ----------

// It dives when you have been on a platform too long. Climb on in time and it misses you.
// If it catches you, it carries you off and drops you to the ground.
// Not while she freezes on the snowy mountain, or is about to: then she turns into an ice block and falls off by herself.
const freezing = () => onSnow() && (iceBlock.on || (game.warmth < 5 && !besideFire()));
function updateDragon(dt) {
  if (game.mode === "platform" && !game.at.ground && !lasso.holds()) {
    const { deck } = game.at;
    deck.time += dt;   // kept for each platform, so hopping off and on again does not help
    if (!freezing() && deck.time > SETTINGS.platformSeconds - SETTINGS.dragonWarning && (!game.dragon || game.dragon.state === "leave")) {
      const old = game.dragon, dir = old ? old.dir : Math.random() < 0.5 ? 1 : -1, c = body.chest.p;
      const from = old ? new THREE.Vector3(old.x, old.h, old.z) : new THREE.Vector3(c.x - dir * 900, c.y + 330, c.z + 40);
      game.dragon = { state: "dive", dir, from, prey: deck, x: from.x, h: from.y, z: from.z, vx: 0, vh: 0, tip: -0.45, time: 0 };
      sound.dragon();
    }
  }
  const d = game.dragon;
  if (!d) return;
  d.time += dt;
  if (d.state === "dive") {
    if (game.mode !== "platform" || game.at.deck !== d.prey || freezing() || lasso.holds()) {
      // She got away
      Object.assign(d, { state: "leave", time: 0, vx: d.dir * 760, vh: 60 });
    } else {
      const t = clamp(d.time / SETTINGS.dragonWarning, 0, 1), c = body.chest.p;
      d.x = mix(d.from.x, c.x, t);
      d.h = mix(d.from.y, c.y + DRAGON_HANG + 68, Math.pow(t, 0.75));
      d.z = mix(d.from.z, c.z + 34, t);
      d.tip = mix(-0.5, 0.1, t * t);
      if (t >= 1) {
        Object.assign(d, { state: "carry", time: 0, vx: d.dir * 260, vh: 150 });
        game.mode = "swept";
        game.aim = game.target = null;
        cam.shake = 9;
        sound.bigGrab();
        sound.dragon();
        puff(c, 12, { size: 18, speed: 120 });
      }
    }
  }
  if (d.state === "dive") return;
  d.tip += ((d.state === "carry" ? 0.22 : 0.3) - d.tip) * (1 - Math.exp(-5 * dt));
  if (d.state === "carry") {
    // Away from the tree, slower and slower, and then it lets go
    d.vx *= Math.exp(-1.1 * dt);
    d.z += 95 * dt;
    if (d.time > SETTINGS.dragonCarry) {
      Object.assign(d, { state: "leave", vx: d.dir * 420, vh: 300 });
      fall("The dragon got you!", null, new THREE.Vector3(d.vx * 0.25, 40, 20));
    }
  } else d.vh += 260 * dt;
  d.x += d.vx * dt;
  d.h += d.vh * dt;
  if (Math.abs(d.x) > 2200) game.dragon = null;
}
