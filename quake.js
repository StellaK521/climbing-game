// The ground shakes when a fat climber falls on it: the picture rocks, the grass and flowers tremble,
// and the ground tears open in one wide split with walls of earth, while lumps of earth jump up.

const quake = (() => {
  const LONG = 2.3, LUMPS = 60;           // seconds of shaking, and how many lumps of earth
  const OPENS = 0.28, OPENING = 0.95;     // the split starts after this many seconds, and takes this long to open
  const HALF = 290, WIDE = 84, LIP = 8, BANK = 34;   // half its length, its width, how far its edges are pushed up, and how wide that slope is
  const ROOM = 70;                        // from the middle of the split to the climber
  let t = Infinity, strong = 0, rings = 0, open = 0, side = 1, half = HALF;   // side: 1 is in front of the climber, -1 behind
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;   // for people who get sick from moving pictures
  const middle = new THREE.Vector3(), spot = new THREE.Vector3();
  const across = new THREE.Vector3(), along = new THREE.Vector3();   // the directions of the split

  // ---------- The split ----------

  // Both sides follow the same zigzag, as if they once fitted together. x runs along the split, y across it.
  const STEPS = 19, zigzag = [], torn = [[], []];
  {
    const rnd = makeRandom(41);
    for (let i = 0; i <= STEPS; i++) {
      const end = i === 0 || i === STEPS;
      zigzag.push([(i / STEPS) * 2 - 1 + (end ? 0 : (rnd() - 0.5) * 0.05), end ? 0 : (i % 2 ? 1 : -1) * (9 + rnd() * 13)]);
      for (const side of torn) side.push([(rnd() - 0.5) * 0.035, (rnd() - 0.5) * 16]);
    }
  }
  const COUNT = STEPS * 2;
  const edge = Array.from({ length: COUNT }, () => new THREE.Vector2());   // all the way around, the far side first
  const gapAt = (x) => WIDE * open * strong * Math.pow(Math.max(0, 1 - x * x), 0.7);
  function shapeEdge() {
    const long = half * mix(0.35, 1, open);
    for (let i = 0; i < COUNT; i++) {
      const far = i <= STEPS, k = far ? i : COUNT - i, [x, y] = zigzag[k], [dx, dy] = k === 0 || k === STEPS ? [0, 0] : torn[far ? 0 : 1][k];
      edge[i].set((x + dx) * long, (y + dy) * Math.min(1, open * 1.6) + ((far ? -1 : 1) * gapAt(x)) / 2);
    }
  }

  // The hole is drawn on a flat sheet. For each dot it follows the line of sight down to the wall of earth it hits.
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2.1, WIDE * 2.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { edge: { value: edge } },
    vertexShader: `
      varying vec3 at, eye;
      void main() {
        at = position;
        eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec2 edge[${COUNT}];
      varying vec3 at, eye;
      float random(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bumps(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f *= f * (3.0 - 2.0 * f);
        return mix(mix(random(i), random(i + vec2(1, 0)), f.x), mix(random(i + vec2(0, 1)), random(i + 1.0), f.x), f.y);
      }
      void main() {
        vec3 look = at - eye;
        vec2 p = at.xz, d = look.xz;
        bool inside = false;
        float near = 1e9, hit = 1e9, place = 0.0, wall = 0.0;
        vec2 facing = vec2(0.0);
        for (int i = 0; i < ${COUNT}; i++) {
          vec2 a = edge[i], b = edge[i == ${COUNT - 1} ? 0 : i + 1], ab = b - a, ap = p - a;
          near = min(near, length(ap - ab * clamp(dot(ap, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0)));
          if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
          float c = d.x * ab.y - d.y * ab.x;
          if (abs(c) < 1e-5) continue;
          float go = (-ap.x * ab.y + ap.y * ab.x) / c, s = (-ap.x * d.y + ap.y * d.x) / c;
          if (go > 0.0 && go < hit && s >= 0.0 && s <= 1.0) { hit = go; place = s * length(ab); wall = float(i); facing = normalize(vec2(ab.y, -ab.x)); }
        }
        float cover = clamp((inside ? near : -near) / max(fwidth(near), 1e-3) + 0.5, 0.0, 1.0);
        if (cover <= 0.0) discard;
        float deep = min(hit * -look.y, 900.0);
        // Slabs of earth, some lighter and some darker, with cracks and layers
        float slab = place / 11.0 + (bumps(vec2(wall * 7.0, deep * 0.03)) - 0.5) * 1.3;
        float tone = 0.62 + 0.55 * random(vec2(floor(slab), wall)) + 0.6 * dot(facing, normalize(vec2(-0.8, 0.6)));
        tone *= 0.8 + 0.4 * bumps(vec2(place * 0.35 + wall * 9.0, deep * 0.09));
        tone *= 1.0 - 0.35 * smoothstep(0.1, 0.0, abs(fract(slab) - 0.5) - 0.4);
        vec3 earth = mix(vec3(0.33, 0.185, 0.09), vec3(0.20, 0.10, 0.05), smoothstep(15.0, 60.0, deep + 14.0 * bumps(vec2(place * 0.12, wall))));
        earth = mix(vec3(0.085, 0.05, 0.022), earth, smoothstep(3.0, 9.0, deep + 5.0 * bumps(vec2(place * 0.3, wall))));   // dark soil under the grass
        vec3 colour = earth * tone * (1.0 - smoothstep(8.0, 92.0, deep + 26.0 * (random(vec2(floor(slab), wall + 3.0)) - 0.5)));
        gl_FragColor = vec4(colour, cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  hole.renderOrder = -1;

  // The grass around it is pushed up a little. It uses the same picture as the ground, in the same place.
  const RING = COUNT + 1, slope = new THREE.BufferGeometry();
  slope.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RING * 6), 3));
  slope.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(RING * 4), 2));
  slope.setIndex(Array.from({ length: COUNT }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const lip = new THREE.Mesh(slope, new THREE.MeshBasicMaterial());
  lip.receiveShadow = true;
  hole.frustumCulled = lip.frustumCulled = false;
  const split = new THREE.Group();
  split.add(hole, lip);
  split.visible = false;

  function shapeLip() {
    const { position, uv } = slope.attributes, high = LIP * Math.min(1, open * 1.5);
    hole.position.y = high;
    split.updateWorldMatrix(true, false);
    for (let i = 0; i < RING; i++) {
      const k = i % COUNT, e = edge[k], tip = k === 0 ? -1 : k === STEPS ? 1 : 0, side = tip ? 0 : k < STEPS ? -1 : 1;
      for (const out of [0, 1]) {
        const x = e.x + tip * out * BANK * 1.6, z = e.y + side * out * BANK, n = i * 2 + out;
        position.setXYZ(n, x, out ? -0.6 : high, z);
        spot.set(x, 0, z).applyMatrix4(split.matrixWorld);
        uv.setXY(n, spot.x / 22000 + 0.5, 0.5 - spot.z / 22000);   // the ground is a circle of 11000
      }
    }
    position.needsUpdate = uv.needsUpdate = true;
    slope.computeVertexNormals();
  }

  // Would the split run into the lake at the cliff?
  function inWater() {
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      spot.copy(split.position).addScaledVector(along, x * half).addScaledVector(across, x * x < 1 ? WIDE * 0.5 + BANK : 0);
      if (shoreAt(Math.atan2(spot.x, spot.z) + view.cam, Math.hypot(spot.x, spot.z)) > -25) return true;
    }
    return false;
  }
  // Choose the place: in front of the climber, so nobody hides it or lies on top of the hole.
  // If there is no room before the lake, it opens behind the climber.
  function tear() {
    // Try a few directions, then a shorter one, until it stays out of the lake
    for (const [way, turn, long] of [[1, 0.3, 1], [1, 0.12, 1], [1, -0.12, 1], [1, -0.3, 1], [1, 0.12, 0.75], [1, -0.12, 0.75], [1, 0, 0.6], [-1, 0.3, 1]]) {
      side = way;
      half = HALF * long;
      split.rotation.y = turn;
      across.set(Math.sin(turn), 0, Math.cos(turn));
      along.set(Math.cos(turn), 0, -Math.sin(turn));
      let end = -Infinity;
      for (const j of allJoints) end = Math.max(end, j.p.dot(across) * side + j.wide);
      split.position.copy(across).multiplyScalar((end + ROOM) * side).addScaledVector(along, body.chest.p.dot(along) - 45 * long);
      split.position.y = 0;
      if (!onCliff() || !inWater()) break;
    }
    split.visible = true;
    lip.material = ground().material;
    for (const l of flying.slice(LUMPS / 2)) {
      const x = (Math.random() * 2 - 1) * half * 0.8, way = Math.random() < 0.5 ? -1 : 1;
      l.p.copy(split.position).addScaledVector(along, x).addScaledVector(across, way * 12);
      l.v.copy(across).multiplyScalar(way * (50 + Math.random() * 130)).addScaledVector(along, Math.random() * 80 - 40);
      l.v.y = (120 + Math.random() * 230) * strong;
    }
    for (let i = -5; i <= 5; i++) puff(spot.copy(split.position).addScaledVector(along, i * 50).setY(8), 2, { size: 30, speed: 60, long: 1.2, opacity: 0.45, colour: "#b79a6c", fall: 5 });
  }

  // ---------- Lumps of earth ----------

  const lumps = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ color: "#6b4a2c", roughness: 1 }), LUMPS);
  lumps.castShadow = true;
  lumps.frustumCulled = lumps.visible = false;
  const flying = Array.from({ length: LUMPS }, () => ({ p: V(), v: V(), size: 1 }));
  rig.add(split, lumps);
  const o = new THREE.Object3D();

  function overHole(p) {
    if (!split.visible) return false;
    spot.subVectors(p, split.position);
    return Math.abs(spot.dot(across)) < gapAt(spot.dot(along) / half) / 2;
  }

  const ground = () => (onCliff() ? getCliffLand() : forestLand).getObjectByName("ground");
  function start(where, hard) {
    t = rings = open = 0;
    strong = mix(0.75, 1, hard);
    middle.set(where.x, 1.2, where.z);
    split.visible = false;
    lumps.visible = true;
    flying.forEach((l, i) => {
      const a = Math.random() * Math.PI * 2, out = 15 + Math.random() * 85, fast = 40 + Math.random() * 110;
      l.p.set(where.x + Math.cos(a) * out, i < LUMPS / 2 ? 0 : -50, where.z + Math.sin(a) * out);   // the second half waits for the split
      l.v.set(Math.cos(a) * fast, i < LUMPS / 2 ? (150 + Math.random() * 230) * strong : 0, Math.sin(a) * fast);
      l.size = 1.6 + Math.pow(Math.random(), 2) * 7;
    });
  }
  function stop() {
    if (t === Infinity) return;
    t = Infinity;
    open = 0;
    split.visible = lumps.visible = false;
    trembling.much.value = trembling.hole.value.z = trembling.flat.value.z = 0;
    ground().position.set(0, 0, 0);
  }

  // How hard it shakes now, from 1 to 0
  const shaking = () => (t > LONG || calm ? 0 : strong * Math.pow(1 - t / LONG, 1.3));

  function update(dt) {
    if (t === Infinity) return;
    t += dt;
    const much = shaking();
    // The ground and everything that grows on it tremble
    ground().position.set(Math.sin(t * 83) * 3.2 * much, 0, Math.sin(t * 71 + 2) * 3.2 * much);
    trembling.much.value = much;
    rig.localToWorld(spot.copy(body.chest.p));
    trembling.flat.value.set(spot.x, spot.z, smooth(t / 0.25));
    trembling.time.value = t;
    if (t > OPENS && open < 1) {
      if (!split.visible) tear();
      const x = clamp((t - OPENS) / OPENING, 0, 1);
      open = clamp(1 - Math.pow(1 - x, 2.4) + Math.sin(x * 19) * 0.045 * (1 - x), 0.02, 1);   // in jerks
      if (x === 1) open = 1;
      shapeEdge();
      shapeLip();
      spot.copy(split.position);
      rig.localToWorld(spot);
      trembling.hole.value.set(spot.x, spot.z, half * open, WIDE * 0.5 * open * strong + 16);
      trembling.turn.value = split.rotation.y + rig.rotation.y;
    }
    // The dust rolls outwards in five rings
    while (rings < 5 && t > rings * 0.07) {
      const out = 28 + rings * 34;
      for (let i = 0; i < 12; i++) {
        const a = ((i + (rings % 2) / 2) / 12) * Math.PI * 2;
        puff(spot.set(middle.x + Math.cos(a) * out, 6, middle.z + Math.sin(a) * out), 1, { size: 34 - rings * 2, speed: 45, long: 1.3, opacity: 0.5, colour: "#cdb88e", fall: 5 });
      }
      rings++;
    }
    flying.forEach((l, i) => {
      if (l.p.y >= 0) { l.v.y -= 720 * dt; l.p.addScaledVector(l.v, dt); }
      const gone = l.p.y < 0 && overHole(l.p);   // it fell in
      o.position.copy(l.p);
      o.position.y = Math.max(l.size * 0.3, l.p.y);
      o.rotation.set(l.p.y * 0.03 + i, i, l.p.x * 0.02);
      o.scale.setScalar(gone || l.p.y < -30 ? 0.0001 : l.size);
      o.updateMatrix();
      lumps.setMatrixAt(i, o.matrix);
    });
    lumps.instanceMatrix.needsUpdate = true;
  }

  // For each joint on the ground: jolted by the shaking, and kept away from the hole
  function hold(j) {
    if (t === Infinity) return;
    j.was.x += (j.p.x - j.was.x) * 0.07;   // a heavy landing, no long slide
    j.was.z += (j.p.z - j.was.z) * 0.07;
    if (split.visible) {
      const over = (j.p.dot(across) - split.position.dot(across)) * side + j.wide + ROOM - 6;
      if (over > 0) { j.p.addScaledVector(across, -over * side); j.was.addScaledVector(across, -over * side); }
    }
  }

  // Moves the camera, after it has been put in its place
  function rock(cam) {
    const much = shaking();
    if (!much) return;
    cam.position.x += Math.sin(t * 47) * 11 * much;
    cam.position.y += (Math.sin(t * 38 + 1) * 13 + Math.sin(t * 71) * 5) * much;
    cam.rotateZ(Math.sin(t * 29) * 0.035 * much);
  }
  return { start, stop, update, rock, hold, get split() { return split.visible ? open * side : 0; } };
})();
