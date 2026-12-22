// The sea cliff: a tower of rock in the middle of the sea, climbed on every side. The places on it are
// planned by planCliff() in cliff.js, without goats. This file has the shape and the colours of the rock,
// the sea with its waves, and everything around it. The shark is in shark.js.

const SEA = -30;   // how high the water is. She starts on a flat rock at 0

// ---------- The shape of the rock ----------

// A number from 0 to 1 for each pair of whole numbers, always the same one
function chance(i, j) {
  let n = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const COLUMNS = 58;   // pillars side by side, all the way around
// Some parts are layers of rock that stick out over each other, and others are tall pillars. From 0 to 1.
const pillars = (a, h) => smooth(around(a, 9, h / 620 + 13) * 2.6 + 0.5);

function seaRadius(a, h) {
  const big = around(a, 15, h / 340 + 7) * 16, mostly = pillars(a, h);
  // Layers: each has its own thickness, and they lean a little
  const lean = h + around(a, 8, h / 900 + 30) * 80 + around(a, 40, h / 110) * 7, l = lean / 38, n = Math.floor(l), edge = l - n;
  const ledge = (k) => (chance(k, 5) - 0.5) * 24 + around(a, 34, k * 3.7) * 11;
  const layers = mix(ledge(n), ledge(n + 1), smooth((edge - 0.8) * 5)) - Math.exp(-Math.pow((edge - 0.88) * 11, 2)) * 7;
  // Pillars: broken off at different heights, with deep cracks between them
  const c = (a / (Math.PI * 2)) * COLUMNS + around(a, 19, h / 420 + 60) * 0.45, i = Math.floor(c), side = Math.abs(c - i - 0.5) * 2;
  const own = ((i % COLUMNS) + COLUMNS) % COLUMNS, tall = 210 + chance(own, 1) * 190, up = h / tall + chance(own, 2) * 7, level = Math.floor(up);
  const step = mix(chance(own, level * 7 + 3), chance(own, level * 7 + 10), smooth((up - level - 0.965) * 28)) * 36 - 18;
  const pillar = step + 4 - Math.pow(side, 6) * 22;
  return R - 7 + big + mix(layers, pillar, mostly) + around(a, 90, h / 30) * 2.6;
}

// ---------- The rock ----------

let seaParts = null;
function getSeaParts() {
  if (seaParts) return seaParts;
  // The picture: thin layers, crossed by cracks that go up. The second picture says which way each bit faces.
  const size = 512, high = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, bend = bumps(u * 4, v * 4, 4) * 0.035 + bumps(u * 16, v * 16, 16) * 0.008;
      const l = (v + bend) * 15, k = Math.floor(l), f = l - k, own = chance(((k % 15) + 15) % 15, 77);
      const up = (n, s) => Math.exp(-Math.abs(bumps(u * n + s, v * 2 + s, n) + bumps(u * n * 4, v * 8, n * 4) * 0.16) * 26);
      high[y * size + x] = (own - 0.5) * 0.5 - Math.exp(-f * 7) * 0.5 * smooth(own * 1.6 - 0.5 + bumps(u * 6, k * 3.3, 6, true) * 0.9) +
        bumps(u * 12, v * 12, 12) * 0.32 + bumps(u * 24, v * 72, 24) * 0.2 + bumps(u * 120, v * 120, 120) * 0.09 - up(8, 0) * 0.5 - up(16, 0) * 0.22;
    }
  }
  const at = (x, y) => high[((y + size) % size) * size + ((x + size) % size)];
  const paint = (colourOf) => makeTexture(makeCanvas(size, size, (g) => {
    const image = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = colourOf(x, y); image.data.set([c[0], c[1], c[2], 255], (y * size + x) * 4); }
    g.putImageData(image, 0, 0);
  }), true);
  const picture = paint((x, y) => {
    const l = clamp(0.74 + at(x, y) * 0.36, 0.2, 1.05), warm = bumps((x / size) * 5, (y / size) * 5, 5) * 0.5 + 0.5;
    return [mix(178, 204, warm) * l, mix(176, 190, warm) * l, mix(172, 160, warm) * l];
  });
  const facing = paint((x, y) => {
    const n = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * 3.2, (at(x, y + 1) - at(x, y - 1)) * 3.2, 1).normalize();
    return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128];
  });
  facing.colorSpace = THREE.NoColorSpace;
  const rock = new THREE.MeshStandardMaterial({ map: picture, normalMap: facing, normalScale: new THREE.Vector2(1.15, 1.15), roughness: 0.93, vertexColors: true });
  rock.onBeforeCompile = seeThrough;
  catchShadow(rock);
  seaParts = { ...getCliffParts(), rock };   // the holds are the same ones as on the goat cliff
  return seaParts;
}

// The colour laid over the rock picture: dark cracks, yellow patches, green pillars, grass on top of
// every step, and black, wet rock at the water. "up" is how much this spot faces the sky.
function seaTint(a, h, radius, out, up) {
  const deep = clamp((radius - R + 30) / 44, 0, 1), light = mix(0.5, 1.12, deep), mostly = pillars(a, h);
  const ochre = smooth(around(a, 31, h / 170 + 20) * 2 - 0.35) * (1 - mostly * 0.7);
  let r = light * mix(1, 0.8, mostly), g = light * mix(0.97, 0.9, mostly), b = light * mix(0.92, 0.76, mostly);
  r = mix(r, light * 1.16, ochre); g = mix(g, light * 0.9, ochre); b = mix(b, light * 0.52, ochre);
  const grass = smooth((up - 0.42) * 4 + around(a, 70, h / 40) * 0.5) * clamp(1 - (h / PX - 120) / 60, 0, 1) * smooth((h - 90) / 120);
  r = mix(r, 0.42, grass); g = mix(g, 0.68, grass); b = mix(b, 0.2, grass);
  const wet = smooth((95 + around(a, 60, 4) * 26 - h) / 70), weed = smooth((28 + around(a, 47, 9) * 20 - h) / 26);
  r *= mix(1, 0.42, wet); g *= mix(1, 0.45, wet); b *= mix(1, 0.48, wet);
  r = mix(r, 0.16, weed * 0.7); g = mix(g, 0.27, weed * 0.7); b = mix(b, 0.1, weed * 0.7);
  out.push(r, g, b);
}

// ---------- The sea ----------

const seaNow = {
  time: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, fogEnd: { value: 9000 },
  blood: { value: new THREE.Vector4(0, 0, 1, 0) },    // where, how wide, and how strong
  rings: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 0)) },   // foam around splashes
  shadow: { value: new THREE.Vector4(0, 0, 1, 0) },   // the dark shape of the shark under the water
};

const START_ROCK = { deck: { ledge: true, h: 0, lo: -205 / 560, hi: 205 / 560, seed: 7 }, out: 150 };   // where she stands at first
const onStartRock = (a, out) => Math.abs(turnBetween(0, a)) * R < 205 && out < R + START_ROCK.out;

function makeSea() {
  // Rings that get wider and wider, from inside the cliff to the horizon
  const AROUND = 288, rings = [];
  for (let d = R - 90, wide = 16; d < 15500; d += wide) { rings.push(d); if (d > R + 1100) wide *= 1.13; }
  const pos = [], deep = [], index = [];
  for (let i = 0; i <= AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2;
    rings.forEach((d, k) => {
      pos.push(Math.sin(a) * d, 0, Math.cos(a) * d);
      const beside = Math.max(0, Math.abs(turnBetween(0, a)) * d - 205);
      deep.push(Math.min(d - seaRadius(a, SEA), Math.hypot(beside, Math.max(0, d - R - START_ROCK.out + 8))));
      if (i < AROUND && k < rings.length - 1) { const p = i * rings.length + k, q = p + rings.length; index.push(p, p + 1, q, q, p + 1, q + 1); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("deep", new THREE.Float32BufferAttribute(deep, 1));
  g.setIndex(index);

  // How high the small waves are, in a picture that repeats: two sizes, both a bit pointed
  const size = 256, waves = new THREE.DataTexture(new Uint8Array(size * size * 4), size, size), sharp = (n) => 1 - Math.abs(n);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, wx = u + bumps(u * 5, v * 5, 5) * 0.05, wy = v + bumps(u * 5 + 0.5, v * 5, 5) * 0.05;
    heights[y * size + x] = sharp(bumps(wx * 7, wy * 12, 7 * 12)) * 0.5 + sharp(bumps(wx * 16, wy * 26, 16 * 26)) * 0.3 + bumps(u * 32, v * 32, 32) * 0.16 + bumps(u * 64, v * 64, 64) * 0.1;
  }
  const h = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    waves.image.data.set([clamp(128 + (h(x + 1, y) - h(x - 1, y)) * 420, 0, 255), clamp(128 + (h(x, y + 1) - h(x, y - 1)) * 420, 0, 255), clamp(h(x, y) * 180, 0, 255), 255], (y * size + x) * 4);
  }
  waves.wrapS = waves.wrapT = THREE.RepeatWrapping;
  waves.magFilter = THREE.LinearFilter;
  waves.minFilter = THREE.LinearMipmapLinearFilter;
  waves.generateMipmaps = true;
  waves.anisotropy = 8;
  waves.needsUpdate = true;

  const water = new THREE.ShaderMaterial({
    uniforms: { ...seaNow, waves: { value: waves }, top: { value: skyNow.top }, bottom: { value: skyNow.bottom } },
    vertexShader: `
      attribute float deep; uniform float time; varying float vDeep, vHigh; varying vec3 vSpot; varying vec2 vSlope;
      // One long wave: which way it goes, how long and how high it is
      void roll(vec2 way, float len, float tall, inout float high, inout vec2 slope) {
        float k = 6.2832 / len, t = dot(way, position.xz) * k - time * sqrt(9.0 * k) * 1.9;
        high += sin(t) * tall; slope += way * cos(t) * tall * k;
      }
      void main() {
        float high = 0.0; vec2 slope = vec2(0.0);
        roll(vec2(0.86, 0.51), 620.0, 15.0, high, slope); roll(vec2(-0.32, 0.95), 410.0, 9.0, high, slope);
        roll(vec2(0.55, -0.83), 265.0, 5.5, high, slope); roll(vec2(-0.93, -0.37), 170.0, 3.0, high, slope);
        float calm = mix(0.22, 1.0, smoothstep(20.0, 520.0, deep)) * (1.0 - smoothstep(5000.0, 9000.0, length(position.xz)));
        high *= calm;
        vDeep = deep; vHigh = high; vSlope = slope * calm;
        vec4 spot = modelMatrix * vec4(position + vec3(0.0, high, 0.0), 1.0);
        vSpot = spot.xyz;
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: `
      uniform sampler2D waves; uniform vec3 top, bottom, sun; uniform float time, fogEnd; uniform vec4 blood, shadow, rings[4];
      varying float vDeep, vHigh; varying vec3 vSpot; varying vec2 vSlope;
      void main() {
        vec3 to = cameraPosition - vSpot; float far = length(to); to /= far;
        vec2 w = vSpot.xz;
        vec3 a = texture2D(waves, w / 760.0 + time * vec2(0.014, 0.009)).xyz, b = texture2D(waves, w.yx / 331.0 - time * vec2(0.021, 0.012)).xyz, c = texture2D(waves, w / 118.0 + time * vec2(-0.05, 0.043)).xyz;
        vec2 small = ((a.xy - 0.5) * 0.75 + (b.xy - 0.5) * 0.62) + (c.xy - 0.5) * 0.5 / (1.0 + far * 0.0012);
        vec3 n = normalize(vec3(-vSlope.x * 1.5 - small.x, 1.0, -vSlope.y * 1.5 - small.y));
        float facing = max(dot(n, to), 0.0), mirror = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
        // Dark blue-green in the valleys, lighter where light shines through the top of a wave
        float light = smoothstep(-16.0, 22.0, vHigh + (a.z + b.z - 0.9) * 22.0);
        vec3 colour = mix(vec3(0.004, 0.022, 0.036), vec3(0.018, 0.115, 0.155), light);
        colour *= 0.75 + 0.6 * max(dot(n, normalize(vec3(sun.x, 0.6, sun.z))), 0.0);
        vec3 back = reflect(-to, n); back.y = abs(back.y);
        vec3 sky = mix(bottom, top, smoothstep(0.0, 0.7, back.y)) * 0.8;
        colour = mix(colour, sky, clamp(mirror, 0.0, 0.62));
        // Sparks of sunlight
        float spark = pow(max(dot(back, normalize(sun + vec3(0.0, -0.12, 0.0))), 0.0), 190.0);
        colour += vec3(0.95, 1.0, 1.0) * smoothstep(0.25, 0.75, spark * (0.4 + c.z * 1.6)) * 1.6;
        // The shark under the water
        float under = smoothstep(1.0, 0.25, length(w - shadow.xy) / shadow.z) * shadow.w;
        colour = mix(colour, vec3(0.002, 0.008, 0.012), under * 0.8);
        // A little blood, that spreads and thins out
        float red = smoothstep(1.0, 0.1, length(w - blood.xy) / blood.z + (a.z + c.z - 0.9) * 0.9) * blood.w;
        colour = mix(colour, vec3(0.2, 0.006, 0.008) * (0.6 + light), red * 0.85);
        // Foam where the waves meet the rock, and on the highest waves
        float lace = b.z * 0.6 + c.z * 0.75, wash = 26.0 + 16.0 * sin(time * 0.9 + w.x * 0.011 + w.y * 0.014) + a.z * 34.0;
        float foam = smoothstep(wash, wash * 0.25, vDeep) * smoothstep(0.42, 0.72, lace + 0.35 * smoothstep(wash * 0.6, 0.0, vDeep));
        foam += smoothstep(15.0, 27.0, vHigh + a.z * 9.0) * smoothstep(0.66, 0.9, lace) * 0.5 / (1.0 + far * 0.0005);
        for (int i = 0; i < 4; i++) {
          float d = length(w - rings[i].xy) / rings[i].z + (a.z - 0.45) * 0.5;
          foam += rings[i].w * smoothstep(1.0, 0.8, d) * smoothstep(0.25, 0.75, d) * smoothstep(0.4, 0.85, lace + 0.3 * smoothstep(0.4, 0.8, d));
        }
        colour = mix(colour, vec3(0.8, 0.88, 0.9), clamp(foam, 0.0, 0.92));
        gl_FragColor = vec4(mix(colour, bottom, smoothstep(1200.0, fogEnd, far)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, water);
  m.position.y = SEA;
  m.frustumCulled = false;
  return m;
}

// ---------- Around the cliff ----------

let seaLand = null, gulls = null;
function getSeaLand() {
  if (seaLand) return seaLand;
  const { rock } = getSeaParts(), rnd = makeRandom(91), o = new THREE.Object3D();
  seaLand = new THREE.Group();
  scene.add(seaLand);
  seaLand.add(makeSea());

  const start = new THREE.Mesh(makeLedge(START_ROCK.deck, R + START_ROCK.out), rock);
  start.castShadow = start.receiveShadow = true;
  seaLand.add(start);

  // Rocks that stand in the sea: a bunch of pillars, each one broken off at its own height, with grass on top
  const pillarRock = catchShadow(new THREE.MeshStandardMaterial({ map: rock.map, normalMap: rock.normalMap, roughness: 0.95, vertexColors: true, flatShading: true }));
  const stack = (x, z, wide, tall) => {
    const pos = [], uv = [], tones = [], count = 9 + Math.floor(rnd() * 5);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, d = Math.sqrt(i / count) * wide, r = wide * (0.34 + rnd() * 0.14), high = tall * (1 - Math.pow(d / wide, 1.6) * 0.75) * (0.8 + rnd() * 0.3);
      const g = new THREE.CylinderGeometry(r * 0.84, r * 1.12, high + 80, 6, 4).toNonIndexed(), p = g.attributes.position, turn = rnd() * 6;
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k) + (high + 80) / 2 - 80, c = Math.cos(turn), s = Math.sin(turn), px = p.getX(k), pz = p.getZ(k);
        const lid = y > high - 1, tilt = lid ? (px + pz) * 0.12 : 0, bend = Math.sin(y * 0.02 + i) * r * 0.05;
        pos.push(x + Math.cos(a) * d + px * c - pz * s + bend, y + tilt, z + Math.sin(a) * d + px * s + pz * c);
        uv.push((Math.atan2(px, pz) * r) / 260, y / 260);
        const wet = smooth((50 - y) / 60), flat = lid && Math.hypot(g.attributes.normal.getX(k), g.attributes.normal.getZ(k)) < 0.1;
        tones.push(...(flat ? [0.42, 0.66, 0.24] : [0.86, 0.9, 0.76].map((t) => t * mix(1, 0.4, wet) * (0.75 + 0.3 * (y / tall)))));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, pillarRock);
    m.castShadow = m.receiveShadow = true;
    seaLand.add(m);
  };
  for (let i = 0; i < 15; i++) {
    const a = i * 2.39996 + 0.9, d = 1900 + (i % 5) * 850 + rnd() * 500;
    stack(Math.sin(a) * d, Math.cos(a) * d, 90 + rnd() * 150, 160 + rnd() * 620);
  }

  // Islands at the horizon
  const far = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698 + rnd() * 0.4, d = 6200 + rnd() * 2200, wide = 900 + rnd() * 1300, tall = 260 + rnd() * 420;
    const g = new THREE.CylinderGeometry(wide * 0.62, wide, tall, 40, 5).toNonIndexed(), p = g.attributes.position, tones = [];
    const shift = rnd() * 50;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k) + tall / 2, z = p.getZ(k), t = Math.atan2(x, z);
      const push = 1 + bumps(Math.sin(t) * 3 + shift, Math.cos(t) * 3) * 0.3 + bumps(Math.sin(t) * 9 + shift, Math.cos(t) * 9 + y * 0.01) * 0.1;
      p.setXYZ(k, x * push, y * (1 + bumps((x + shift) * 0.0016, z * 0.0016) * 0.5 * (y / tall)) - 40, z * push * 0.6);
    }
    g.computeVertexNormals();
    for (let k = 0; k < p.count; k++) tones.push(...(g.attributes.normal.getY(k) > 0.7 ? [0.3, 0.42, 0.2] : [0.45, 0.44, 0.4]));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
    const m = new THREE.Mesh(g, far);
    m.position.set(Math.sin(a) * d, SEA, Math.cos(a) * d);
    m.rotation.y = rnd() * 6;
    seaLand.add(m);
  }

  // Seagulls. Their wings go up and down in the picture itself, so they are all drawn at once
  const wing = new THREE.BufferGeometry(), GREY = [0.62, 0.67, 0.72], WHITE = [1, 1, 1], TIP = [0.1, 0.1, 0.12], pos = [], tones = [];
  const tri = (...corners) => corners.forEach(([x, y, z, c]) => { pos.push(x, y, z); tones.push(...c); });
  for (const s of [-1, 1]) {
    tri([0, 0, 5, GREY], [s * 14, 3, 4, GREY], [0, 0, -4, GREY]);
    tri([s * 14, 3, 4, GREY], [s * 13, 3, -3, GREY], [0, 0, -4, GREY]);
    tri([s * 14, 3, 4, GREY], [s * 30, 0, -5, TIP], [s * 13, 3, -3, GREY]);
    tri([0, -2, 13, WHITE], [s * 2.6, 0.6, 3, WHITE], [0, 0.8, -12, WHITE]);
    tri([0, -2, 13, WHITE], [0, -3.4, 2, WHITE], [s * 2.6, 0.6, 3, WHITE]);
    tri([s * 2.6, 0.6, 3, WHITE], [0, -3.4, 2, WHITE], [0, 0.8, -12, WHITE]);
  }
  wing.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  wing.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  wing.computeVertexNormals();
  const feather = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: "#8fa0ac", emissiveIntensity: 0.35 });
  feather.onBeforeCompile = (shader) => {
    shader.uniforms.time = seaNow.time;
    shader.vertexShader = ("uniform float time;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>
      float own = instanceMatrix[3].y * 0.7, beat = sin(time * 7.0 + own) * smoothstep(-0.2, 0.5, sin(time * 0.7 + own));
      transformed.y += abs(position.x) * (0.18 + 0.42 * beat);`);
  };
  gulls = new THREE.InstancedMesh(wing, feather, 22);
  gulls.frustumCulled = false;
  seaLand.add(gulls);
  gulls.userData.o = o;
  return seaLand;
}

function updateSea() {
  seaNow.time.value = view.time;
  seaNow.sun.value.copy(skyMaterial.uniforms.sunDir.value);
  seaNow.fogEnd.value = 11000;
  // The gulls glide around the cliff at different heights, and there are always some near her
  const { o } = gulls.userData;
  for (let i = 0; i < gulls.count; i++) {
    const way = i % 3 ? 1 : -1, d = R + 900 + ((i * 367) % 1300), a = i * 2.4 + (way * view.time * 95) / d;
    const y = ((((i * 311 - view.h) % 1900) + 1900) % 1900) - 700 + view.h;
    o.position.set(Math.sin(a) * d, Math.max(y, 170 + i * 9) + Math.sin(view.time * 0.6 + i) * 22, Math.cos(a) * d);
    o.rotation.set(0, a + (way * Math.PI) / 2, -way * 0.28, "YXZ");
    o.scale.setScalar(1.5);
    o.updateMatrix();
    gulls.setMatrixAt(i, o.matrix);
  }
  gulls.instanceMatrix.needsUpdate = true;
}
