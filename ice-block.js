// What happens when all the warmth is gone on the snowy mountain: ice grows around her, she falls off inside
// the block (from a ledge it topples over the edge), and it breaks into pieces on the ground. With a parachute it breaks as soon as that opens.

const iceBlock = (() => {
  const GROW = 0.75, WAIT = 0.4;   // seconds until the block is whole, and before it falls
  const THICK = 13;                // how much ice there is around her
  let block = null, material = null, shards = null, t = 0, stiff = false, low = 0;
  const offset = V(), local = V(), middle = V(), corner = V(), least = V(), most = V(), q = new THREE.Quaternion(), start = new THREE.Quaternion();
  const tip = { on: false, angle: 0, speed: 0, slide: 0, pivot: V(), out: V(), axis: V() }, OVER = 1.3;   // toppling over the edge of a ledge, and how far it leans when it comes loose
  const x = V(), y = V(), z = V(), basis = new THREE.Matrix4(), sticks = [], pieces = [];

  function make() {
    material = new THREE.MeshStandardMaterial({ color: "#d3f0ff", map: getSpikeParts().ice.map, transparent: true, depthWrite: false, roughness: 0.06, emissive: "#3aa5d8", emissiveIntensity: 0.22, flatShading: true });
    material.customProgramCacheKey = () => "block";
    material.onBeforeCompile = (shader) => {
      // Clear in the middle, so she can be seen, and white where it is seen from the side
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        float edge = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 1.6);
        float crack = smoothstep(0.82, 1.0, dot(diffuseColor.rgb, vec3(0.333)));
        diffuseColor.a *= clamp(0.4 + edge * 0.6 + crack * 0.25, 0.0, 0.95);
        #include <opaque_fragment>`);
    };
    block = new THREE.Mesh(new THREE.BufferGeometry(), material);
    block.castShadow = true;
    block.renderOrder = 3;
    shards = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: "#a9e2fa", roughness: 0.1, emissive: "#3aa5d8", emissiveIntensity: 0.25, flatShading: true }), 34);
    shards.castShadow = true;
    shards.frustumCulled = false;
    rig.add(block, shards);
    block.visible = shards.visible = false;
  }

  // A rough block of this size. Its corners are cut off, and no side is quite flat
  function cut(wide, high, deep) {
    const g = new THREE.BoxGeometry(wide, high, deep, 4, 6, 3), p = g.attributes.position, half = [wide / 2, high / 2, deep / 2];
    for (let i = 0; i < p.count; i++) {
      corner.fromBufferAttribute(p, i);
      const at = [corner.x, corner.y, corner.z], ends = at.filter((v, k) => Math.abs(v) > half[k] - 0.1).length;
      const inward = ends === 3 ? 0.8 : ends === 2 ? 0.9 : 1, n = 1 + wobble(corner.x * 0.05, corner.y * 0.05, corner.z * 0.05) * 0.045;
      p.setXYZ(i, corner.x * inward * n, corner.y * (ends > 1 ? 0.95 : 1) * n, corner.z * inward * n);
    }
    return g;
  }

  function begin() {
    if (!block) make();
    // As big as she is now, with her arms and legs
    drawClimberModel();
    const { bones, hands, shoes, head } = model;
    least.setScalar(Infinity);
    most.setScalar(-Infinity);
    const around = (p, r) => { least.min(corner.copy(p).addScalar(-r)); most.max(corner.copy(p).addScalar(r)); };
    for (const s of SIDES) for (const b of ["arm", "fore", "thigh", "shin"]) around(bones[b + s].position, 9);
    hands.forEach((h) => around(h.position, 9));
    shoes.forEach((s) => around(s.position, 8));
    around(head.position, 16);
    least.addScalar(-THICK);
    most.addScalar(THICK);
    block.geometry.dispose();
    block.geometry = cut(most.x - least.x, most.y - least.y, most.z - least.z);
    offset.addVectors(least, most).multiplyScalar(0.5).sub(body.chest.p);
    low = (least.y - most.y) / 2;
    t = 0;
    stiff = false;
    api.on = block.visible = true;
    Object.assign(game, { aim: null, target: null });
    game.walk.speed = game.walk.dir = 0;
    say("You froze!");
  }

  // Which way her body is turned in the fall
  function turned(out) {
    const J = ragdoll.joints;
    x.subVectors(J.shoulderRight.p, J.shoulderLeft.p).add(J.hipRight.p).sub(J.hipLeft.p).normalize();
    y.addVectors(J.shoulderLeft.p, J.shoulderRight.p).sub(J.hipLeft.p).sub(J.hipRight.p).normalize();
    z.crossVectors(x, y).normalize();
    middle.set(0, 0, 0);
    for (const k of ["shoulderLeft", "shoulderRight", "hipLeft", "hipRight"]) middle.addScaledVector(J[k].p, 0.25);
    return out.setFromRotationMatrix(basis.makeBasis(x, y.crossVectors(z, x), z));
  }

  // In the ice nothing of her moves: every joint keeps its distance to all the others
  function stiffen() {
    stiff = true;
    sticks.length = 0;
    allJoints.forEach((a, i) => allJoints.slice(i + 1).forEach((b) => { const long = a.p.distanceTo(b.p); sticks.push({ a, b, least: long, most: long }); }));
    for (const j of allJoints) j.wide += THICK;
    turned(start).invert();
    local.copy(body.chest.p).add(offset).sub(middle).applyQuaternion(start);
  }

  // On a ledge the block tips forward over her toes, away from the mountain, and slides to the edge on the way
  function startTipping(deck) {
    const foot = flat({ a: 0, rad: 0, h: deck.h }), c = body.chest.p;
    tip.out.set(c.x - foot.x, 0, c.z - foot.z);
    const far = tip.out.length();
    tip.out.divideScalar(far);
    tip.axis.set(0, 1, 0).cross(tip.out);
    const front = far + (offset.z + (most.z - least.z) / 2) * 0.45;   // not quite at the front, or the whole block would rise first and seem to float
    tip.pivot.set(foot.x, deck.h, foot.z).addScaledVector(tip.out, front);
    Object.assign(tip, { on: true, angle: 0.06, speed: 0.55, slide: Math.max(0, ledgeEdge(deck, Math.atan2(tip.out.x, tip.out.z) + view.cam) + 14 - front) });
    api.from = deck;   // this ledge is not in its way any more
  }
  // One step of it, instead of a step of the ragdoll. In the end the ragdoll goes on at the same speed
  function topple(dt) {
    if (!tip.on) return false;
    const part = () => (tip.angle / OVER) ** 2, before = part();
    tip.speed += 9.6 * Math.sin(tip.angle) * dt;
    const turn = tip.speed * dt;
    tip.angle += turn;
    const slid = (part() - before) * tip.slide;
    for (const j of allJoints) {
      j.was.copy(j.p);
      j.p.sub(tip.pivot).applyAxisAngle(tip.axis, turn).add(tip.pivot).addScaledVector(tip.out, slid);
    }
    tip.pivot.addScaledVector(tip.out, slid);
    if (tip.angle >= OVER) tip.on = false;
    return true;
  }

  function stop() {
    tip.on = false;
    api.from = null;
    if (stiff) for (const j of allJoints) j.wide -= THICK;
    stiff = api.on = false;
    sticks.length = 0;
    if (block) block.visible = false;
  }

  // The block breaks: pieces fly off and stay on the ground for a while
  function shatter() {
    const { x: wide, y: high, z: deep } = corner.subVectors(most, least), at = block.position, ground = ragdoll.on && ragdoll.landed ? ragdoll.floor || 0 : -Infinity;
    pieces.length = 0;
    for (let i = 0; i < shards.count; i++) {
      const p = V((Math.random() - 0.5) * wide, (Math.random() - 0.5) * high, (Math.random() - 0.5) * deep).applyQuaternion(block.quaternion);
      const size = 5 + Math.random() * Math.random() * 20;
      pieces.push({ v: p.clone().multiplyScalar(2.2).add(V(0, 130 + Math.random() * 190, 0)), p: p.add(at), size, turn: V(Math.random() * 6, Math.random() * 6, Math.random() * 6), spin: Math.random() * 12 - 6, low: ground + size * 0.45, long: 3.4 + Math.random() });
    }
    shards.visible = true;
    puff(at, 14, { colour: "#eaf8ff", size: 26, speed: 170, fall: 260 });
    cam.shake = Math.max(cam.shake, 9);
    stop();
  }

  const o = new THREE.Object3D();
  function updatePieces(dt) {
    if (!shards || !shards.visible) return;
    let left = 0;
    pieces.forEach((s, i) => {
      s.long -= dt;
      s.v.y -= 1150 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < s.low) { s.p.y = s.low; s.v.set(s.v.x * 0.55, Math.abs(s.v.y) > 60 ? -s.v.y * 0.28 : 0, s.v.z * 0.55); s.spin *= 0.5; }
      s.turn.x += s.spin * dt;
      s.turn.z += s.spin * 0.7 * dt;
      if (s.long > 0) left++;
      o.position.copy(s.p);
      o.rotation.set(s.turn.x, s.turn.y, s.turn.z);
      o.scale.set(1, 0.7, 0.85).multiplyScalar(s.size * smooth(s.long / 0.7));
      o.updateMatrix();
      shards.setMatrixAt(i, o.matrix);
    });
    shards.instanceMatrix.needsUpdate = true;
    if (!left) shards.visible = false;
  }

  // Every frame, after she has moved
  function update(dt) {
    updatePieces(dt);
    if (!api.on) return;
    if (!stiff) {
      if (game.mode !== "hold" && game.mode !== "platform") { shatter(); return; }   // the dragon was faster
      const before = t;
      t += dt;
      const grown = smooth(t / GROW), { x: ox, y: oy, z: oz } = offset, c = body.chest.p;
      block.scale.set(mix(0.86, 1, grown), Math.max(0.02, grown), mix(0.86, 1, grown));
      block.position.set(c.x + ox, c.y + oy + low * (1 - grown), c.z + oz);   // it grows up from her feet
      block.quaternion.identity();
      if (Math.floor(before * 9) !== Math.floor(t * 9) && t < GROW) puff(corner.set(c.x + ox, c.y + oy + low * (1 - grown * 2), c.z + oz + 30), 3, { colour: "#f2fbff", size: 18, speed: 70, opacity: 0.55 });
      if (t < GROW + WAIT) return;
      const deck = game.mode === "platform" && game.at.deck;
      fall("You froze!");
      if (!ragdoll.on || game.mode !== "fall") { shatter(); return; }
      stiffen();
      if (deck) startTipping(deck);
    }
    if (ragdoll.landed || !ragdoll.on) { shatter(); return; }
    turned(q).multiply(start);
    block.quaternion.copy(q);
    block.position.copy(local).applyQuaternion(turned(q)).add(middle);
  }
  function clear() {
    stop();
    if (shards) shards.visible = false;
  }
  const api = { on: false, from: null, sticks, tip, begin, update, clear, topple };
  return api;
})();
