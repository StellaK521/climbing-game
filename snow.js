// The snowy mountain: ribs of grey rock with snow on everything that faces the sky, blue ice in the gullies,
// and holds of ice. The places on it are planned by planCliff() in cliff.js. This file has the shape and the
// colours of the mountain, the land around it, and the falling snow. The other parts are in campfire.js
// (the igloos, the fires in them and the warmth), ice-sheets.js, ice-spikes.js, ice-block.js, ice-picks.js and leopard.js.

// ---------- The shape of the rock ----------

// Blocks that lean back, so that snow stays on them, and jut out again above. Ribs run up between the gullies.
function snowRadius(a, h) {
  const big = around(a, 13, h / 430 + 3) * 13;
  const rib = 1 - Math.abs(Math.sin(a * 8 + around(a, 16, h / 380 + 20) * 1.6));
  const t = h / 215 + around(a, 14, h / 900 + 70) * 1.7 + around(a, 47, h / 170 + 9) * 0.16, n = Math.floor(t), f = t - n;
  const out = (k) => 26 + around(a, 23, k * 3.3) * 20;   // how far each block juts out
  const block = f < 0.84 ? out(n) * (1 - f / 0.84) : out(n + 1) * smooth((f - 0.84) / 0.16);
  const small = 1 - Math.abs(around(a, 44, h / 260 + 5));   // thin ribs on the wide ones
  let r = R - 53 + big + Math.pow(rib, 1.25) * 34 + Math.pow(small, 2) * 9 + block + around(a, 47, h / 62) * 5 + around(a, 110, h / 24) * 2.2;
  r = r > R + 12 ? R + 12 + (r - R - 12) * 0.35 : r;   // not so far that it is in the way on the ledges
  // The foot of the mountain is wider, but not where you start
  if (h < 700) r += Math.exp(-Math.max(h, 0) / 130) * (8 + 92 * smooth((Math.abs(turnBetween(0, a)) - 0.3) / 0.6));
  // The sheets of ice lie over the ribs and the gullies: see ice-sheets.js
  const ice = iceAt(a, h);
  if (ice) r = mix(r, R - 32 + big + block * 0.6 + SHEET.thick * 0.5 + iceBumps(a, h) + (h < 700 ? Math.exp(-h / 130) * 8 : 0), ice);
  return r;
}

// Three numbers for each spot, that the material below makes a colour of: how light the rock is, how much ice, and how easily snow stays
function snowTint(a, h, radius, out) {
  const deep = clamp((radius - R + 52) / 52, 0, 1);
  const ice = smooth((around(a, 26, h / 520 + 11) - 0.12) * 3.4) * (1 - deep * 0.75);
  out.push(mix(0.42, 1.05, deep), ice, 0.12 + around(a, 20, h / 190 + 33) * 0.2 + clamp(1 - h / 240, 0, 1) * 0.22);
}

// ---------- Rock, snow and ice ----------

let snowParts = null;
function getSnowParts() {
  if (snowParts) return snowParts;
  // A picture of rock that repeats: cracks and grooves that mostly run up. The second one says which way every bit of it faces.
  const size = 512, high = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Every spot is moved a little first, so that nothing lines up in squares
      const u0 = x / size, v0 = y / size, u = u0 + bumps(u0 * 5, v0 * 5, 5) * 0.045 + bumps(u0 * 23, v0 * 23, 23) * 0.012, v = v0 + bumps(u0 * 5 + 0.5, v0 * 5 + 0.5, 5) * 0.06 + bumps(u0 * 23 + 0.5, v0 * 23, 23) * 0.012;
      const groove = (n, m) => 1 - Math.abs(bumps(u * n, v * m, m));   // n across and m up. n is a number of times m, so that the edges fit
      const crack = (n, m) => Math.exp(-Math.abs(bumps(u * n + 0.3, v * m + 0.7, m)) * 22);
      high[y * size + x] = bumps(u * 4, v * 4, 4) * 0.4 + groove(12, 4) * 0.42 + groove(27, 9) * 0.26 + bumps(u * 62, v * 31, 31) * 0.2 + bumps(u * 84, v * 84, 84) * 0.13 - crack(6, 3) * 0.4 - crack(10, 5) * 0.2 - 0.3;
    }
  }
  const at = (x, y) => high[((y + size) % size) * size + ((x + size) % size)];
  const draw = (colourOf) => makeTexture(makeCanvas(size, size, (g) => {
    const image = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = colourOf(x, y); image.data.set([c[0], c[1], c[2], 255], (y * size + x) * 4); }
    g.putImageData(image, 0, 0);
  }), true);
  const picture = draw((x, y) => {
    const l = clamp(0.68 + at(x, y) * 0.42, 0.14, 1.05), warm = bumps((x / size) * 4 + 0.5, (y / size) * 4, 4) * 0.5 + 0.5;
    return [mix(172, 208, warm) * l, mix(180, 192, warm) * l, mix(196, 172, warm) * l];
  });
  const normalMap = draw((x, y) => {
    const n = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * 3.6, (at(x, y + 1) - at(x, y - 1)) * 3.6, 1).normalize();
    return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128];
  });
  normalMap.colorSpace = THREE.NoColorSpace;
  const rock = new THREE.MeshStandardMaterial({ map: picture, normalMap, normalScale: new THREE.Vector2(1.25, 1.25), roughness: 0.95, vertexColors: true });
  rock.customProgramCacheKey = () => "snow";
  rock.onBeforeCompile = (shader) => {
    seeThrough(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <color_fragment>", `
        float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(vec3(grey) * vec3(0.93, 0.98, 1.08), diffuseColor.rgb, 0.42) * vColor.r * 0.82;`)
      .replace("#include <normal_fragment_maps>", `
        vec3 smoothNormal = normal;
        #include <normal_fragment_maps>
        vec3 skyward = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        // Ice where water ran down and froze
        float frozen = smoothstep(0.35, 0.75, vColor.g + (grey - 0.35) * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.2, 0.47, 0.66), vec3(0.62, 0.85, 0.95), smoothstep(0.15, 0.6, grey)), frozen * 0.85);
        roughnessFactor = mix(roughnessFactor, 0.22, frozen);
        // Snow on everything that faces the sky, also on every small bump of the rock
        float white = dot(smoothNormal, skyward) + dot(normal, skyward) * 0.16 + (grey - 0.36) * 0.55 + vColor.b;
        white = smoothstep(0.2, 0.36, white);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.775, 0.87), white);
        roughnessFactor = mix(roughnessFactor, 0.8, white);
        normal = normalize(mix(normal, smoothNormal, white * 0.72));`);
  };
  catchShadow(rock);

  // Ice, for the holds and the icicles: clear blue, lighter at the edges
  const ice = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, emissive: "#2f86b8", emissiveIntensity: 0.16 });
  ice.customProgramCacheKey = () => "ice";
  ice.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.2);
      outgoingLight += vec3(0.24, 0.46, 0.58) * edge * 0.8;
      #include <opaque_fragment>`);
  };
  catchShadow(ice);
  const LIGHT = new THREE.Color("#a5e2fa"), DEEP = new THREE.Color("#2b8fc9"), WHITE = new THREE.Color("#fbfdff");
  const paint = (x, y, z, up) => {
    const c = LIGHT.clone().lerp(DEEP, clamp(0.55 - z * 0.022 + wobble(x * 0.45, y * 0.7, z * 0.5) * 0.4, 0, 1));
    const vein = Math.exp(-Math.abs(wobble(x * 0.3 + 4, y * 0.25, z * 0.3)) * 16);   // white cracks inside
    return c.lerp(WHITE, clamp(vein * 0.55 + smooth((up - 0.62 + wobble(x, z, y) * 0.12) * 5) * 0.95, 0, 1));
  };
  // Flat sides, like something that broke
  const chipped = (x, y, z) => Math.abs(wobble(x * 0.42, y * 0.42, z * 0.42)) * 2 - 0.8 + wobble(x * 1.2, y * 1.1, z) * 0.25;
  const make = (parts, more) => makeShape(parts, { step: 2.1, blend: 2, ripple: chipped, paint, ...more });
  const small = [
    make([{ box: [0, 0, 3], size: [12, 7, 9] }, { box: [-6, 6, 5], size: [7, 4, 7] }]),
    make([{ a: [0, 3, 3], ra: 13, squash: [1.15, 0.8, 0.85] }, { a: [-7, -2, 6], b: [-8, -17, 5], ra: 4.5, rb: 0.8 }, { a: [3, -3, 8], b: [3, -22, 7], ra: 5, rb: 0.8 }, { a: [10, -1, 5], b: [11, -13, 4], ra: 3.6, rb: 0.7 }]),
    make([{ box: [2, 2, 2], size: [14, 5, 10] }, { box: [-4, -6, 1], size: [9, 5, 7] }, { a: [9, 5, 6], ra: 7 }]),
    make([{ a: [-4, -5, 0], b: [2, 6, 11], ra: 11, rb: 7 }, { box: [7, -1, 2], size: [7, 9, 7] }]),
  ];
  const large = [
    make([{ box: [0, 2, 4], size: [22, 8, 13] }, { box: [-10, 9, 6], size: [10, 5, 9] }, { a: [11, -4, 6], b: [12, -28, 5], ra: 7, rb: 1 }, { a: [-3, -4, 9], b: [-3, -20, 8], ra: 6, rb: 1 }, { a: [-15, -3, 5], b: [-16, -25, 4], ra: 5.5, rb: 0.8 }]),
    make([{ a: [0, 0, 2], ra: 20, squash: [1.15, 0.8, 0.85] }, { box: [9, 7, 7], size: [10, 6, 9] }, { box: [-13, -4, 4], size: [9, 9, 8] }]),
  ];
  // There are hundreds of icicles, so each one is only a few triangles
  const icicle = new THREE.CylinderGeometry(3.8, 0.4, 30, 6, 4, true).translate(0, -15, 0), ip = icicle.attributes.position, tones = [];
  for (let i = 0; i < ip.count; i++) {
    const y = ip.getY(i), wide = 1 + Math.sin(y * 0.7) * 0.12;
    ip.setXYZ(i, ip.getX(i) * wide, y, ip.getZ(i) * wide);
    tones.push(...LIGHT.clone().lerp(WHITE, clamp(1 + y / 14, 0, 0.8)).toArray());
  }
  icicle.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  snowParts = { rock, ice, small, big: large, icicle, holds: ice };
  return snowParts;
}

// Icicles along the outside of a ledge
function hangIcicles(d, copy, rnd) {
  const { icicle, ice } = getSnowParts();
  for (let a = d.lo + 14 / R; a < d.hi - 14 / R; a += (8 + rnd() * 20) / R) copy(icicle, ice, place(a, ledgeEdge(d, a) - 8 - rnd() * 16, d.h - 17), a, 0, 0.45 + Math.pow(rnd(), 2) * 1.05);
}

// ---------- The land around the mountain ----------

const LANDING = 660;   // the snow is flat this far out from the mountain, because she lands there
function snowHeight(x, z) {
  const d = Math.hypot(x, z), away = smooth((d - R - LANDING) / 900);
  const drift = (bumps(x / 520, z / 520) * 0.6 + bumps(x / 210 + 7, z / 210) * 0.25) * 90 * away;
  // Mountains: sharp ridges, with smaller ridges on them
  let high = 0, size = 1, wide = 3300, sharp = 1;
  for (let i = 0; i < 6; i++) {
    const n = 1 - Math.abs(bumps(x / wide + i * 17.3, z / wide - i * 9.1));
    high += n * n * size * sharp;
    sharp = clamp(n * n * 1.35, 0, 1);
    size *= 0.5;
    wide *= 0.47;
  }
  return drift + Math.max(0, high - 0.55) * 2500 * smooth((d - 2100) / 5200) + smooth((d - 1700) / 3000) * 60;
}

let snowLand = null;
function getSnowLand() {
  if (snowLand) return snowLand;
  snowLand = new THREE.Group();
  scene.add(snowLand);
  const { rock } = getSnowParts(), rnd = makeRandom(57), o = new THREE.Object3D(), colour = new THREE.Color();

  // Rings that get wider and wider, up to the horizon
  const AROUND = 320, rings = [];
  for (let d = R - 90, wide = 38; d < 12500; d += wide) { rings.push(d); if (d > R + LANDING) wide = Math.min(wide * 1.05, 150); }
  const pos = [], uv = [], tones = [], index = [];
  rings.forEach((d, k) => {
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2, x = Math.sin(a) * d, z = Math.cos(a) * d;
      pos.push(x, snowHeight(x, z), z);
      uv.push(x / 900, z / 900);
      tones.push(0.95, 0, -0.24 - 0.04 * smooth((3200 - d) / 1500));   // farther away only the gentle slopes are white
      if (i < AROUND && k < rings.length - 1) { const p = k * (AROUND + 1) + i, q = p + AROUND + 1; index.push(p, q, p + 1, p + 1, q, q + 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const floor = new THREE.Mesh(g, rock);
  floor.receiveShadow = true;
  floor.name = "ground";
  snowLand.add(floor);

  // Pine trees with snow on every branch
  const pine = (() => {
    const at = [], tone = [], GREEN = new THREE.Color("#2c4a3e"), DARK = new THREE.Color("#1b3029"), WHITE = new THREE.Color("#f4f9ff"), BARK = new THREE.Color("#4b382c");
    const tri = (...corners) => corners.forEach(([x, y, z, c]) => { at.push(x, y, z); tone.push(c.r, c.g, c.b); });
    for (let i = 0; i < 6; i++) {
      const p = (i / 6) * 6.2832, q = ((i + 1) / 6) * 6.2832, r = 0.035;
      tri([Math.sin(p) * r, 0, Math.cos(p) * r, BARK], [Math.sin(q) * r, 0, Math.cos(q) * r, BARK], [0, 0.5, 0, BARK]);
    }
    const LAYERS = 6, POINTS = 8;
    for (let l = 0; l < LAYERS; l++) {
      const t = l / (LAYERS - 1), y = 0.14 + t * 0.7, r = 0.27 * (1 - t * 0.82), turn = l * 0.9;
      for (let i = 0; i < POINTS * 2; i++) {
        // Every branch droops: far out at its tip, and closer in between two branches
        const edge = (k) => { const b = turn + (k / (POINTS * 2)) * 6.2832, far = k % 2 ? 0.6 : 0.88 + 0.24 * chance(k % (POINTS * 2), l); return [Math.sin(b) * r * far, y - (k % 2 ? 0.015 : 0.06), Math.cos(b) * r * far]; };
        const p = edge(i), q = edge(i + 1), top = [0, y + 0.16 * (1 - t * 0.35), 0], half = (s, k) => s.map((v, n) => mix(top[n], v, k) + (n === 1 ? 0.012 : 0));
        tri([...top, WHITE], [...half(p, 0.72), WHITE], [...half(q, 0.72), WHITE]);
        tri([...half(p, 0.72), GREEN], [...p, GREEN], [...q, GREEN]);
        tri([...half(p, 0.72), GREEN], [...q, GREEN], [...half(q, 0.72), GREEN]);
        tri([...q, DARK], [...p, DARK], [0, y + 0.03, 0, DARK]);
      }
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    shape.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
    shape.computeVertexNormals();
    return shape;
  })();
  // In groups by side, so that only the ones in the picture are drawn
  const TREES = 440, GROUPS = 10, woods = Array.from({ length: GROUPS }, () => []), pineMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  for (let i = 0, tries = 0; i < TREES; tries++) {
    // In small woods, on the parts that are not steep
    const a = tries * 2.39996, d = R + 1150 + Math.pow(rnd(), 1.3) * 4300, x = Math.sin(a) * d, z = Math.cos(a) * d, y = snowHeight(x, z);
    if (tries < 9000 && (bumps(x / 900 + 3, z / 900) < 0.02 || Math.abs(snowHeight(x + 60, z) - y) + Math.abs(snowHeight(x, z + 60) - y) > 55)) continue;
    const tall = 260 + rnd() * 330;
    o.position.set(x, y - 8, z);
    o.rotation.set((rnd() - 0.5) * 0.08, rnd() * 6, (rnd() - 0.5) * 0.08);
    o.scale.set(tall, tall, tall);
    o.updateMatrix();
    woods[Math.floor((((a / 6.2832) % 1) * GROUPS))].push([o.matrix.clone(), colour.setHSL(0.55, 0.12, 0.82 + rnd() * 0.18).clone()]);
    i++;
  }
  for (const wood of woods) {
    const pines = new THREE.InstancedMesh(pine, pineMaterial, wood.length);
    wood.forEach(([matrix, tone], i) => { pines.setMatrixAt(i, matrix); pines.setColorAt(i, tone); });
    snowLand.add(pines);
  }

  // Boulders that fell down, with snow on top
  const STONE = new THREE.Color("#767c86"), DARKER = new THREE.Color("#4a4f59"), WHITE = new THREE.Color("#f6faff");
  const boulder = makeShape([{ a: [0, 0, 0], ra: 20, squash: [1.2, 0.8, 1] }, { box: [9, 4, 5], size: [10, 9, 8] }, { a: [-10, -2, 6], ra: 12 }], {
    step: 4.4, blend: 3, ripple: (x, y, z) => Math.abs(wobble(x * 0.28, y * 0.28, z * 0.28)) * 3 + wobble(x, y, z) * 0.4,
    paint: (x, y, z, up) => STONE.clone().lerp(DARKER, clamp(0.5 + wobble(x * 0.5, y * 0.5, z * 0.5) * 0.5, 0, 1)).lerp(WHITE, smooth((up - 0.42) * 4)),
  });
  const STONES = 70, stones = new THREE.InstancedMesh(boulder, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), STONES);
  for (let i = 0; i < STONES; i++) {
    const a = 0.55 + rnd() * 5.2, near = i < 40, d = near ? R + 110 + rnd() * 70 : R + LANDING + 120 + rnd() * 1500, x = Math.sin(a) * d, z = Math.cos(a) * d, size = (near ? 0.5 : 0.9) + Math.pow(rnd(), 2) * (near ? 0.9 : 3);
    o.position.set(x, snowHeight(x, z), z);
    o.rotation.set(0, rnd() * 6, 0);
    o.scale.setScalar(size);
    o.updateMatrix();
    stones.setMatrixAt(i, o.matrix);
  }
  stones.castShadow = stones.receiveShadow = true;
  stones.frustumCulled = false;
  snowLand.add(stones);

  addGroundSpikes(snowLand);   // see ice-spikes.js

  const start = makeIgloo();   // one beside the place where you start
  start.position.copy(place(START_FIRE.a, START_FIRE.rad, 0));
  start.rotation.y = START_FIRE.a - 0.45;
  snowLand.add(start);
  return snowLand;
}

// ---------- Falling snow ----------

// The flakes fill a box around the camera. One that leaves it on one side comes back in on the other.
const flakes = (() => {
  const COUNT = 1500, rnd = makeRandom(3), pos = [], own = [];
  for (let i = 0; i < COUNT; i++) { pos.push(rnd(), rnd(), rnd()); own.push(rnd()); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("own", new THREE.Float32BufferAttribute(own, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, eye: { value: new THREE.Vector3() }, tall: { value: 800 }, strong: { value: 1 } },
    vertexShader: `attribute float own; uniform float time, tall; uniform vec3 eye; varying float vFade;
      void main() {
        vec3 box = vec3(1300.0, 900.0, 1300.0);
        vec3 p = position * box + vec3(24.0 * time + sin(time * (0.5 + own) + own * 40.0) * 26.0, -time * (46.0 + own * 50.0), 14.0 * time + cos(time * 0.7 + own * 60.0) * 20.0);
        p = mod(p - eye, box) - box * 0.5 + eye;
        vec4 at = viewMatrix * vec4(p, 1.0);
        float far = -at.z;
        vFade = smoothstep(60.0, 170.0, far) * smoothstep(650.0, 420.0, far);
        gl_PointSize = clamp((2.2 + own * 2.6) * tall / far, 1.0, 14.0);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `varying float vFade; uniform float strong;
      void main() { gl_FragColor = vec4(1.0, 1.0, 1.0, vFade * strong * 0.85 * smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5))); }`,
  }));
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 3;
  scene.add(m);
  return m;
})();

function updateSnow() {
  const { uniforms } = flakes.material, metres = view.h / PX;
  uniforms.time.value = view.time;
  uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
  uniforms.tall.value = renderer.getDrawingBufferSize(_size).y;
  uniforms.strong.value = clamp((300 - metres) / 60, 0, 1);   // no snow above the clouds
}
