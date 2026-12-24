// Clusters of sharp ice crystals on the snowy mountain: flat against the rock, and on the ground farther away.
// They are only for looks, and must never go through the climber. So there are none on the ground where she falls and is
// dragged away, and none on the ledges. planSpikes() keeps the holds away from the ones on the rock, and iceFront() her body.

// ---------- Two shapes ----------

let spikeParts = null;
function getSpikeParts() {
  if (spikeParts) return spikeParts;
  // Pale ice with bright cracks that branch like lightning
  const picture = makeTexture(makeCanvas(256, 512, (g) => {
    const rnd = makeRandom(91);
    g.fillStyle = "#cfe3ea";
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(60,150,185,.10)" : "rgba(255,255,255,.12)";
      g.beginPath();
      g.ellipse(rnd() * 256, rnd() * 512, 6 + rnd() * 26, 20 + rnd() * 60, rnd() - 0.5, 0, 6.3);
      g.fill();
    }
    const crack = (x, y, way, long, wide) => {
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(x, y);
      const forks = [];
      for (let i = 0; i < long; i++) {
        way += (rnd() - 0.5) * 1.5;
        g.lineTo(x += Math.sin(way) * 17, y += Math.cos(way) * 17);
        if (wide > 1.5 && rnd() < 0.4) forks.push([x, y, way + (rnd() < 0.5 ? -1 : 1), 3, wide * 0.55]);
      }
      g.stroke();
      forks.forEach((f) => crack(...f));
    };
    g.strokeStyle = "#ffffff";
    g.shadowColor = "#ffffff";
    g.shadowBlur = 7;
    for (let i = 0; i < 15; i++) crack(rnd() * 256, rnd() * 512, rnd() * 6.3, 7, 2 + rnd() * 2);
  }), true);
  const ice = new THREE.MeshStandardMaterial({ map: picture, vertexColors: true, roughness: 0.14, emissive: "#2aa0c8", emissiveIntensity: 0.16 });
  ice.customProgramCacheKey = () => "spikes";
  ice.onBeforeCompile = seeThrough;
  catchShadow(ice);

  // Flat sides without shared corners, so that the light shows every edge. "spikes" are [x, z, height, thickness, lean to x, lean to z]
  function cluster(spikes, stones, [deep, middle, tip, foot]) {
    const pos = [], uv = [], tone = [], rnd = makeRandom(spikes.length), c = new THREE.Color();
    const corner = (p, u, v, colour, light) => { pos.push(...p); uv.push(u, v); c.set(colour).multiplyScalar(light); tone.push(c.r, c.g, c.b); };
    spikes.forEach(([x, z, high, thick, leanX, leanZ], n) => {
      const SIDES_OF = 6, turn = n * 1.3, wide = Array.from({ length: SIDES_OF }, () => 0.82 + rnd() * 0.36);
      const spot = (i, t, r) => { const a = turn + (i / SIDES_OF) * Math.PI * 2, w = wide[i % SIDES_OF] * r * thick; return [x + leanX * high * t + Math.sin(a) * w, high * t - 0.02, z + leanZ * high * t + Math.cos(a) * w]; };
      const end = [x + leanX * high * 1.04, high, z + leanZ * high * 1.04];
      for (let i = 0; i < SIDES_OF; i++) {
        const u = n * 0.31 + i * 0.17, v = n * 0.23, w = u + thick * 2.2, light = 0.86 + rnd() * 0.24, k = high * 1.5;
        const [p, q, r, s] = [spot(i, 0, 0.8), spot(i + 1, 0, 0.8), spot(i, 0.42, 1), spot(i + 1, 0.42, 1)];
        corner(p, u, v, deep, light); corner(q, w, v, deep, light); corner(r, u, v + k * 0.42, middle, light);
        corner(r, u, v + k * 0.42, middle, light); corner(q, w, v, deep, light); corner(s, w, v + k * 0.42, middle, light);
        corner(r, u, v + k * 0.42, middle, light); corner(s, w, v + k * 0.42, middle, light); corner(end, (u + w) / 2, v + k, tip, 1);
      }
    });
    // Lumps of ice at the bottom
    const lump = new THREE.IcosahedronGeometry(1, 1).attributes.position, p = new THREE.Vector3();
    stones.forEach(([x, z, r], n) => {
      for (let i = 0; i < lump.count; i++) {
        p.fromBufferAttribute(lump, i);
        const rough = 1 + wobble(p.x * 2 + n * 3, p.y * 2, p.z * 2) * 0.22;
        corner([x + p.x * r * 1.25 * rough, Math.max(-0.05, p.y * r * 0.62 * rough), z + p.z * r * rough], p.x * 0.3 + n * 0.2, p.y * 0.3 + p.z * 0.2, p.y > 0.45 ? middle : foot, 0.95);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
    g.computeVertexNormals();
    return g;
  }
  // Tall, bright blue spikes that point away from each other. Everything is 1 high
  const bright = cluster([
    [-0.1, 0, 1, 0.1, 0.03, -0.03], [0.05, 0.08, 0.86, 0.105, 0.2, 0.05], [-0.26, 0.03, 0.7, 0.085, -0.07, 0.03], [0.14, -0.13, 0.76, 0.07, -0.12, -0.2],
    [0.36, 0.02, 0.62, 0.07, -0.13, 0.04], [-0.38, 0.05, 0.47, 0.06, -0.14, 0.08], [0.46, 0.08, 0.42, 0.065, 0.13, 0.08], [0.3, -0.12, 0.42, 0.05, 0.4, -0.1],
    [-0.02, 0.22, 0.3, 0.065, -0.02, 0.2], [0.13, 0.2, 0.3, 0.06, 0.4, 0.22], [-0.42, 0.13, 0.27, 0.045, -0.3, 0.2], [0.55, -0.02, 0.32, 0.04, 0.25, 0],
  ], [[-0.3, 0.1, 0.17], [-0.05, 0.16, 0.2], [0.22, 0.12, 0.19], [0.44, 0.06, 0.16], [0.08, -0.14, 0.2]], ["#2d9dbd", "#6fdcf2", "#d6fbff", "#3fa9b4"]);
  // Many thin, pale blades close together, the tallest in the middle
  const rnd = makeRandom(8), blades = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, out = Math.sqrt(i / 24), x = Math.sin(a) * out * 0.44, z = Math.cos(a) * out * 0.24;
    blades.push([x, z, (1 - out * 0.66) * (0.78 + rnd() * 0.3), 0.05 + rnd() * 0.035, x * 0.55 + (rnd() - 0.5) * 0.12, z * 0.7 + (rnd() - 0.5) * 0.12]);
  }
  const pale = cluster(blades, [[-0.34, 0.06, 0.18], [0, 0.16, 0.22], [0.34, 0.04, 0.2], [0.02, -0.14, 0.2]], ["#5f9db8", "#a5d2e4", "#f2fcff", "#7fb4c8"]);
  return (spikeParts = { ice, shapes: [bright, pale] });
}

// ---------- Where they are ----------

// The ones that grow out of the rock. "taken" says if something is in the way at a spot
function planSpikes(rnd, from, to, taken) {
  const spikes = [];
  for (let tries = 0; tries < 500 && spikes.length < 7; tries++) {
    const a = rnd() * Math.PI * 2, h = from + 120 + rnd() * (to - from - 240);
    if (taken(a, h) || spikes.some((s) => barkDistance(s, a, h) < 380)) continue;
    const size = 74 + rnd() * 34, look = Math.floor(rnd() * 2), turn = rnd() * 0.5 - 0.25;
    // Where the rock is smooth: elsewhere the tips would stick out into the air
    const rock = [0.1, 0.35, 0.6, 0.85].flatMap((up) => [-0.3, 0, 0.3].map((x) => cliffRadius(a + (x * size) / R, h + up * size))), rad = rock.reduce((sum, r) => sum + r, 0) / rock.length;
    if (rad - Math.min(...rock) > 9 || Math.max(...rock) - rad > 8) continue;
    spikes.push({ a, h, rad: rad - 2, size, look, turn });
  }
  return spikes;
}
const SPIKE_FLAT = 0.4;   // the ones on the rock are flat and lie against it, so that they do not go through her legs
// She hangs below her holds, so there are none above a cluster either
const inSpikes = (spikes, a, h) => spikes.some((s) => Math.abs(turnBetween(s.a, a)) * R < 92 && h > s.h - 50 && h < s.h + 250);

const _spike = new THREE.Object3D();
function spikeAt(position, a, lean, turn, size, flat = 1) {
  _spike.position.copy(position);
  _spike.rotation.set(lean, a, turn, "YXZ");
  _spike.scale.set(size, size, size * flat);
  _spike.updateMatrix();
  return _spike.matrix.clone();
}
// How far out the front of the ice is here, or 0 where nothing sticks out of the rock. Hands, feet and a falling body stay in front of it: see barkOut() in tree.js
function iceFront(a, h) {
  let front = icicleFront(a, h);   // see ice-sheets.js
  for (const section of tree.sections) {
    if (h < section.from - 100 || h > section.to + 160) continue;
    for (const s of section.spikes || []) {
      const x = Math.abs(turnBetween(s.a, a)) * R, up = h - s.h;
      if (up < -50 || up > s.size + 50 || x > s.size * 0.75 + 30) continue;
      const near = smooth((s.size * 0.75 + 30 - x) / 24) * smooth((up + 50) / 40) * smooth((s.size + 50 - up) / 40);
      front = Math.max(front, mix(R - 60, s.rad + s.size * 0.3 * SPIKE_FLAT, near));
    }
  }
  return front;
}
function drawSpikes(lots, group, each) {
  const { ice, shapes } = getSpikeParts();
  for (const { look, list, side } of lots.values()) {
    const m = new THREE.InstancedMesh(shapes[look], ice, list.length);
    list.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    m.castShadow = m.receiveShadow = true;
    if (each) each(m, side);
    group.add(m);
  }
}

// All of them on one section
function addSpikes(section, group, sides) {
  const lots = new Map(), put = (look, a, matrix) => {
    const id = `${look},${sideOf(a)}`;
    if (!lots.has(id)) lots.set(id, { look, list: [], side: (sideOf(a) + 0.5) * SIDE });
    lots.get(id).list.push(matrix);
  };
  for (const s of section.spikes) put(s.look, s.a, spikeAt(place(s.a, s.rad, s.h), s.a, 0, s.turn, s.size, SPIKE_FLAT));
  drawSpikes(lots, group, (m, side) => { m.userData.side = side; sides.push(m); });
}

// Big ones on the ground, farther out than she can fall or be dragged by the leopard
function addGroundSpikes(land) {
  const rnd = makeRandom(63), lots = new Map([0, 1].map((look) => [look, { look, list: [] }]));
  const put = (look, a, d, size) => {
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    lots.get(look).list.push(spikeAt(new THREE.Vector3(x, snowHeight(x, z) - size * 0.03, z), a + rnd() * 0.8 - 0.4, 0, 0, size));
  };
  for (let i = 0; i < 40; i++) put(i % 2, i * 2.39996, R + LANDING + 480 + rnd() * 900, 180 + rnd() * 260);
  drawSpikes(lots, land, (m) => { m.frustumCulled = false; });
}
