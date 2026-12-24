// The 3D world around the tree: camera, light, sky, forest, mountains, clouds and space.

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("world"), antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#ffffff", 700, 9000);
scene.add(treeGroup);

// Everything in this group turns around the tree with the camera:
// inside it, x is left or right, y is height and z is towards the camera.
const rig = new THREE.Group();
scene.add(rig);
const camera = new THREE.PerspectiveCamera(50, 1, 12, 15000);
rig.add(camera);

const skyLight = new THREE.HemisphereLight("#ffffff", "#ffffff", 1.6);
scene.add(skyLight);
const sun = new THREE.DirectionalLight("#ffffff", 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -520, right: 520, top: 560, bottom: -560, near: 100, far: 2400 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 1.6;
sun.shadow.radius = 3;
const backLight = new THREE.DirectionalLight("#bfe0ff", 1.1);   // a soft edge of light from behind
rig.add(sun, sun.target, backLight, backLight.target);

// ---------- Sky ----------

// Colours by height in metres: [metres, top of the sky, bottom of the sky, light from the sky]
const TREE_SKY = [
  [0, "#58a7cf", "#e8f0b4", "#eaf5cf"],
  [45, "#3b95de", "#d6ecdf", "#e8f4f6"],
  [170, "#2b7fdc", "#e4f3fb", "#eef6ff"],
  [270, "#2c5cb8", "#ffcfae", "#ffe4d4"],
  [350, "#161c63", "#a566b2", "#c3aaf0"],
  [440, "#04050f", "#1a1440", "#979ae0"],
].map(([m, ...colours]) => [m, ...colours.map((c) => new THREE.Color(c))]);
const CLIFF_SKY = [[0, "#2f86d6", "#d3e9f5", "#e6f1fb"], [60, "#2a7cd6", "#d8ecf8", "#e9f3fc"]]
  .map(([m, ...colours]) => [m, ...colours.map((c) => new THREE.Color(c))]).concat(TREE_SKY.slice(2));   // the same from the clouds up

// Cold and clear, with a pale horizon
const SNOW_SKY = [[0, "#4f93c9", "#dfeaf3", "#dfeaf8"], [60, "#3b86cc", "#dcebf7", "#e6f0fc"]]
  .map(([m, ...colours]) => [m, ...colours.map((c) => new THREE.Color(c))]).concat(TREE_SKY.slice(2));

// Pale and misty over the sea
const SEA_SKY = [[0, "#6f9fc0", "#dfe7ea", "#e4ecf1"], [60, "#4d8fc6", "#dce8ef", "#e8f1f8"]]
  .map(([m, ...colours]) => [m, ...colours.map((c) => new THREE.Color(c))]).concat(TREE_SKY.slice(2));

// Inside the gym there is no sky, but the haze in the hall has a colour
const GYM_SKY = [[0, "#3a2f27", "#a89b89", "#fff0dc"], [1, "#3a2f27", "#a89b89", "#fff0dc"]].map(([m, ...colours]) => [m, ...colours.map((c) => new THREE.Color(c))]);

// On El Capitan it is early in the morning at the bottom, and a clear day at the top
const CAP_SKY = [[0, "#5b8fc4", "#f6d9b8", "#f3e6da"], [200, "#4c93d6", "#eee3d2", "#eef0ee"], [450, "#3583d8", "#d9ebf7", "#e9f3fc"], [900, "#2470d0", "#cfe6f8", "#e9f3fc"]]
  .map(([m, ...colours]) => [m, ...colours.map((c) => new THREE.Color(c))]);

const skyNow = { top: new THREE.Color(), bottom: new THREE.Color(), light: new THREE.Color() };
function setSky(metres) {
  const SKY = onGym() ? GYM_SKY : onCap() ? CAP_SKY : onSnow() ? SNOW_SKY : onSea() ? SEA_SKY : onCliff() ? CLIFF_SKY : TREE_SKY;
  let i = 0;
  while (i < SKY.length - 2 && metres > SKY[i + 1][0]) i++;
  const t = clamp((metres - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1);
  ["top", "bottom", "light"].forEach((k, n) => skyNow[k].lerpColors(SKY[i][n + 1], SKY[i + 1][n + 1], t));
}

const far = new THREE.Group();   // things that stay the same distance from the camera
scene.add(far);
const skyMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: skyNow.top }, bottom: { value: skyNow.bottom }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, day: { value: 1 }, space: { value: 0 } },
  vertexShader: "varying vec3 dir; void main() { dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform float day; uniform float space; varying vec3 dir;
    float bump(vec3 p) { return sin(p.x * 3.1 + sin(p.y * 2.3)) * sin(p.y * 2.7 + sin(p.z * 3.3)) * sin(p.z * 2.9 + sin(p.x * 2.1)); }
    void main() {
      vec3 d = normalize(dir);
      vec3 c = mix(bottom, top, smoothstep(0.0, 0.6, d.y));
      float s = max(dot(d, sunDir), 0.0);
      c += day * vec3(1.0, 0.86, 0.6) * (pow(s, 7.0) * 0.32 + pow(s, 260.0) * 0.9);
      float cloud = smoothstep(0.02, 0.75, bump(d * 1.5) + 0.5 * bump(d * 3.7 + 2.0) + 0.25 * bump(d * 8.0));
      c += space * cloud * mix(vec3(0.16, 0.05, 0.3), vec3(0.03, 0.16, 0.3), 0.5 + 0.5 * sin(d.x * 4.0 + d.y * 3.0));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(13000, 48, 32), skyMaterial);
skyDome.renderOrder = -10;
far.add(skyDome);

const starMaterials = [1.5, 2.6, 3.8].map((size) => new THREE.PointsMaterial({ color: "#ffffff", size, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
{
  const rnd = makeRandom(4);
  starMaterials.forEach((material, k) => {
    const pos = [];
    while (pos.length < [4200, 1300, 260][k] * 3) {
      const v = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
      if (v.length() < 0.5) pos.push(...v.setLength(12000).toArray());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    far.add(new THREE.Points(g, material));
  });
}

// ---------- Forest and mountains ----------

const forestLand = new THREE.Group();
scene.add(forestLand);

// In an earthquake plants tremble. See quake.js.
const trembling = {
  much: { value: 0 }, time: { value: 0 },
  flat: { value: new THREE.Vector3() },   // plants here lie flat under the climber
};
// Pictures of small plants
function plantPicture(draw) {
  const m = new THREE.MeshLambertMaterial({ map: makeTexture(makeCanvas(256, 256, draw)), alphaTest: 0.4, side: THREE.DoubleSide });
  // Light both sides the same, so no plant has a black side
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;");
    Object.assign(shader.uniforms, { shakeMuch: trembling.much, shakeTime: trembling.time, flatAt: trembling.flat });
    shader.vertexShader = ("uniform float shakeMuch, shakeTime; uniform vec3 flatAt;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        transformed.y *= 1.0 - 0.72 * flatAt.z * smoothstep(105.0, 70.0, distance(root, flatAt.xy));
        transformed.xy += shakeMuch * vec2(sin(shakeTime * 67.0 + root.x), sin(shakeTime * 59.0 + root.y)) * vec2(0.12, 0.09) * step(0.01, abs(transformed.y));
      #endif`);
    seeThrough(shader);
  };
  return m;
}
const grassMaterial = plantPicture((g) => {
  const rnd = makeRandom(8);
  for (let i = 0; i < 46; i++) {
    const x = 26 + rnd() * 204, lean = (x - 128) * 0.45 + rnd() * 50 - 25, tall = 110 + rnd() * 130;
    g.fillStyle = `hsl(${82 + rnd() * 22},${44 + rnd() * 16}%,${26 + rnd() * 26}%)`;
    g.beginPath();
    g.moveTo(x - 5, 256);
    g.quadraticCurveTo(x + lean * 0.2, 256 - tall * 0.6, x + lean, 256 - tall);
    g.quadraticCurveTo(x + lean * 0.35 + 5, 256 - tall * 0.5, x + 6, 256);
    g.fill();
  }
});
const fernMaterial = plantPicture((g) => {
  const rnd = makeRandom(9);
  for (let f = 0; f < 9; f++) {
    const lean = -1.25 + (f / 8) * 2.5, long = 190 - Math.abs(lean) * 28, light = 27 + rnd() * 17;
    for (let i = 0; i < 26; i++) {
      const t = i / 26, bend = lean * (0.35 + t * 0.8);
      const x = 128 + Math.sin(bend) * long * t * 0.75, y = 250 - Math.cos(bend * 0.8) * long * t;
      for (const s of [-1, 1]) leafPath(g, x + s * (1 - t) * 14, y - 3, 17 * (1 - t * 0.78), bend + s * 1.05, `hsl(${100 + rnd() * 14},46%,${light + t * 12}%)`, "rgba(210,240,140,.25)");
    }
  }
});
const flowerMaterial = plantPicture((g) => {
  const rnd = makeRandom(12);
  for (let i = 0; i < 9; i++) {
    const x = 40 + rnd() * 176, y = 50 + rnd() * 110;
    g.strokeStyle = "#4c8135";
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(128 + (x - 128) * 0.4, 256); g.quadraticCurveTo(x, 200, x, y); g.stroke();
    leafPath(g, x + 9, y + 60, 16, 0.9, "#5d9640", "#7db650");
    g.fillStyle = ["#fff6e0", "#ffd05c", "#f59ab5"][i % 3];
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.047) * 12, y + Math.sin(k * 1.047) * 12, 10, 7, k * 1.047, 0, 7); g.fill(); }
    g.fillStyle = "#d98a22";
    g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
  }
});

{
  const rnd = makeRandom(21), o = new THREE.Object3D(), colour = new THREE.Color();
  const put = (mesh, i, x, y, z, sx, sy = sx, sz = sx, turn = rnd() * 6.28, tip = 0) => {
    o.position.set(x, y, z);
    o.rotation.set(tip, turn, 0);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  };

  const floorTexture = makeTexture(makeCanvas(512, 512, (g, size) => {
    g.fillStyle = "#6a8a44";
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 5200; i++) {
      const x = rnd() * size, y = rnd() * size, brown = rnd() < 0.3;
      g.fillStyle = brown ? `hsla(${30 + rnd() * 14},38%,${28 + rnd() * 24}%,.5)` : `hsla(${78 + rnd() * 30},38%,${26 + rnd() * 24}%,.5)`;
      g.beginPath(); g.ellipse(x, y, 2 + rnd() * 7, 1.5 + rnd() * 3, rnd() * 3, 0, 7); g.fill();
    }
  }), true);
  floorTexture.repeat.set(70, 70);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(11000, 64), catchShadow(new THREE.MeshLambertMaterial({ map: floorTexture })));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = "ground";
  forestLand.add(floor);

  // Trees. The space close to the giant tree stays clear, because the camera moves there.
  const TREES = 560, NEAR = 90;
  const trunkShape = new THREE.CylinderGeometry(0.62, 1.05, 1, 10, 5);
  trunkShape.translate(0, 0.5, 0);
  trunkShape.setAttribute("color", new THREE.Float32BufferAttribute(new Array(trunkShape.attributes.position.count * 3).fill(0.8), 3));
  for (let i = 0; i < trunkShape.attributes.uv.count; i++) trunkShape.attributes.uv.setXY(i, trunkShape.attributes.uv.getX(i), trunkShape.attributes.uv.getY(i) * 3);
  const trunks = new THREE.InstancedMesh(trunkShape, barkMaterial, TREES);
  const leaves = [];
  for (let i = 0; i < TREES; i++) {
    const a = i * 2.39996, d = 1180 + Math.pow(i / TREES, 0.78) * 7400 + rnd() * 170, close = i < NEAR;
    const tall = 560 + rnd() * 720, x = Math.sin(a) * d, z = Math.cos(a) * d, wide = 24 + rnd() * 26;
    put(trunks, i, x, -10, z, wide, tall + 40, wide);
    const hue = 0.2 + rnd() * 0.09, bunches = close ? 5 : 3;
    for (let k = 0; k < bunches; k++) {
      const size = (close ? 165 : 215) + rnd() * 90, turn = rnd() * 6.28, out = k ? 110 + rnd() * 90 : 0;
      leafBunch(leaves, new THREE.Vector3(x + Math.sin(turn) * out, tall + (k ? rnd() * 230 - 170 : 110), z + Math.cos(turn) * out), size, close ? 17 : 9, rnd, hue, 0.78);
    }
  }
  forestLand.add(trunks);
  // In two halves, so the half behind the camera is skipped
  for (const s of [-1, 1]) forestLand.add(makeLeaves(leaves.filter((l) => l.p.x * s > 0), false));

  // Bushes, ferns, grass and flowers near the start
  const bushes = [];
  for (let i = 0; i < 90; i++) {
    const a = rnd() * 6.28, d = 980 + rnd() * 1000, size = 40 + rnd() * 62;
    leafBunch(bushes, new THREE.Vector3(Math.sin(a) * d, size * 0.5, Math.cos(a) * d), size, 13, rnd, 0.24 + rnd() * 0.06);
  }
  forestLand.add(makeLeaves(bushes, false));
  const card = new THREE.PlaneGeometry(1, 1);
  card.translate(0, 0.5, 0);
  const up = card.attributes.normal;
  for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0);
  for (const [material, count, size, nearest, spreadOut, tall] of [[grassMaterial, 2600, 44, 300, 1500, 0.7], [fernMaterial, 330, 105, 470, 1200, 0.8], [flowerMaterial, 170, 48, 430, 700, 1]]) {
    const m = new THREE.InstancedMesh(card, material, count);
    for (let i = 0; i < count; i++) {
      const pair = i >> 1, r = makeRandom(pair * 77 + count);
      const a = r() * 6.28, d = nearest + Math.pow(r(), 1.2) * spreadOut, k = size * (0.7 + r() * 0.7);
      put(m, i, Math.sin(a) * d, -2, Math.cos(a) * d, k, k * tall, k, r() * 3 + (i & 1) * 1.57);
      m.setColorAt(i, colour.setHSL(0.2 + r() * 0.05, 0.3, 0.72 + r() * 0.22));
    }
    m.receiveShadow = true;
    forestLand.add(m);
  }

  // Three rows of mountains
  for (const [d, tall, tone, snow, seed] of [[9000, 2300, "#8fb2c9", "#eaf4f6", 1], [8200, 1450, "#86aeb0", null, 5], [7400, 800, "#83ab82", null, 9]]) {
    const pos = [], tones = [], index = [], steps = 260, c = new THREE.Color();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      let h = 0.16;
      for (const n of [5, 11, 23, 47]) h += Math.abs(Math.sin((a * n) / 2 * 2 + seed * n)) * (0.78 / Math.sqrt(n));
      const x = Math.sin(a) * d, z = Math.cos(a) * d, y = Math.max(0.16, h - 0.22) * tall;
      pos.push(x, -50, z, x, y * 0.72, z, x, y, z);
      c.set(tone).toArray(tones, tones.length);
      c.set(tone).toArray(tones, tones.length);
      c.set(snow && y > tall * 0.45 ? snow : tone).toArray(tones, tones.length);
      if (i < steps) for (const k of [0, 1]) { const q = i * 3 + k; index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
    g.setIndex(index);
    forestLand.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
}

// Beams of sunlight between the trees
const beams = new THREE.Group();
scene.add(beams);
const beamMaterial = new THREE.MeshBasicMaterial({
  color: "#fff0b8", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  map: makeTexture(makeCanvas(64, 256, (g) => {
    const across = g.createLinearGradient(0, 0, 64, 0);
    across.addColorStop(0, "rgba(255,255,255,0)");
    across.addColorStop(0.5, "rgba(255,255,255,1)");
    across.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = across;
    g.fillRect(0, 0, 64, 256);
    const down = g.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, "rgba(0,0,0,0)");
    down.addColorStop(0.2, "rgba(0,0,0,1)");
    down.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = down;
    g.fillRect(0, 0, 64, 256);
  })),
});
{
  const rnd = makeRandom(31), shape = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(shape, beamMaterial), a = i * 0.785 + rnd() * 0.3, d = 520 + rnd() * 900;
    m.position.set(Math.sin(a) * d, 480 + rnd() * 160, Math.cos(a) * d);
    m.scale.set(90 + rnd() * 170, 1500, 1);
    beams.add(m);
  }
}

// ---------- Clouds ----------

const cloudTextures = [1, 2, 3].map((seed) => makeTexture(makeCanvas(512, 256, (g) => {
  const rnd = makeRandom(seed * 77);
  for (let i = 0; i < 110; i++) {
    const t = rnd(), hump = Math.sin(t * Math.PI);
    const r = 18 + hump * 42 * (0.45 + rnd() * 0.55);
    const x = 75 + t * 362, y = 182 - hump * rnd() * 100;
    const low = clamp((y - 88) / 105, 0, 1);
    const tone = `${Math.round(255 - low * 52)},${Math.round(255 - low * 40)},${Math.round(255 - low * 18)}`;
    const puff = g.createRadialGradient(x, y - r * 0.25, 0, x, y, r);
    puff.addColorStop(0, `rgba(${tone},.85)`);
    puff.addColorStop(0.55, `rgba(${tone},.45)`);
    puff.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = puff;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
})));

const clouds = [];
{
  const rnd = makeRandom(99);
  for (let i = 0; i < 160; i++) {
    const near = i < 12;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTextures[i % 3], transparent: true, depthWrite: false, fog: false }));
    const size = near ? 460 + rnd() * 300 : 1100 + rnd() * 2000;
    s.scale.set(size, size * 0.5, 1);
    s.position.y = (near ? 150 + rnd() * 170 : 95 + Math.pow(rnd(), 0.8) * 245) * PX;
    clouds.push({ s, a: rnd() * 6.28, d: near ? 420 + rnd() * 330 : 1500 + rnd() * 5800, near, speed: 0.004 + rnd() * 0.01 });
    scene.add(s);
  }
}

// ---------- Space ----------

const space = new THREE.Group();
rig.add(space);
const spaceLit = (o) => new THREE.MeshStandardMaterial({ fog: false, roughness: 1, ...o });

const earth = new THREE.Mesh(new THREE.SphereGeometry(6000, 96, 64), spaceLit({
  map: makeTexture(makeCanvas(2048, 1024, (g, w, h) => {
    const rnd = makeRandom(12);
    g.fillStyle = "#1f6cb5";
    g.fillRect(0, 0, w, h);
    for (const [count, colours, size] of [[700, ["#3f8f4d", "#5aa457", "#7fae5c"], 40], [170, ["#c4ae70", "#a9935a"], 26], [1000, ["rgba(255,255,255,.42)", "rgba(255,255,255,.6)"], 22]]) {
      let x = 0, y = 0;
      for (let i = 0; i < count; i++) {
        if (i % 26 === 0) { x = rnd() * w; y = rnd() * h; }
        x += rnd() * 62 - 31; y += rnd() * 34 - 17;
        g.fillStyle = colours[i % colours.length];
        for (const wrap of [-w, 0, w]) { g.beginPath(); g.ellipse(x + wrap, y, size * (0.4 + rnd()), size * (0.25 + rnd() * 0.3), rnd() - 0.5, 0, 7); g.fill(); }
      }
    }
  })), emissive: "#1b3f66", emissiveIntensity: 0.55,
}));
const airGlow = new THREE.Mesh(new THREE.SphereGeometry(6260, 96, 64), new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: "varying vec3 n; varying vec3 v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: "varying vec3 n; varying vec3 v; void main() { float k = clamp(dot(n, v), 0.0, 1.0); gl_FragColor = vec4(0.35, 0.7, 1.0, 1.0) * pow(k * 3.3, 1.6) * 0.9; }",
}));
earth.add(airGlow);
space.add(earth);

const planets = [];
function addPlanet(radius, colours, side, metres, ringColour) {
  // Soft bands of colour around the planet
  const map = makeTexture(makeCanvas(256, 128, (g) => {
    for (let y = 0; y < 128; y++) {
      const t = 0.5 + 0.5 * Math.sin(y * 0.17 + Math.sin(y * 0.41) * 1.3);
      g.fillStyle = "#" + new THREE.Color(colours[0]).lerp(new THREE.Color(colours[1]), t).getHexString();
      g.fillRect(0, y, 256, 1);
    }
  }));
  const p = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), spaceLit({ map, emissive: colours[0], emissiveIntensity: 0.12 }));
  if (ringColour) {
    for (const [inner, outer, opacity] of [[1.32, 1.6, 0.55], [1.66, 2.05, 0.8], [2.1, 2.2, 0.4]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius * inner, radius * outer, 80),
        new THREE.MeshBasicMaterial({ color: ringColour, side: THREE.DoubleSide, transparent: true, opacity, fog: false }));
      ring.rotation.set(1.25, 0.28, 0);
      p.add(ring);
    }
  }
  planets.push({ p, side, metres });
  space.add(p);
}
addPlanet(330, ["#d8d2e6", "#a9a2c0"], 0.36, 412);
addPlanet(430, ["#f2a27d", "#c9655a"], -0.42, 470, "#ffdcae");
addPlanet(260, ["#7be0d0", "#2f9aa6"], 0.5, 560);
addPlanet(540, ["#a78bf0", "#6a4fc4"], -0.5, 660, "#d9caff");

const rockShape = makeShape([{ a: [0, 0, 0], ra: 0.8 }, { a: [0.5, 0.2, 0.1], ra: 0.5 }, { a: [-0.3, -0.4, 0.3], ra: 0.5 }], {
  step: 0.14, blend: 0.3, ripple: (x, y, z) => wobble(x * 5, y * 5, z * 5) * 0.09,
});
const rocks = new THREE.InstancedMesh(rockShape, new THREE.MeshStandardMaterial({ color: "#8d8399", roughness: 1, fog: false }), 60);
rocks.frustumCulled = false;
scene.add(rocks);

// ---------- Dust: chalk, leaves in the air, sparks from coins ----------

const dustTexture = makeTexture(makeCanvas(64, 64, (g) => {
  const c = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  c.addColorStop(0, "rgba(255,255,255,1)");
  c.addColorStop(0.5, "rgba(255,255,255,.5)");
  c.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = c;
  g.fillRect(0, 0, 64, 64);
}));
const dust = Array.from({ length: 170 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTexture, transparent: true, depthWrite: false }));
  s.visible = false;
  rig.add(s);
  return { s, v: new THREE.Vector3(), life: 0, long: 1, size: 1 };
});
let nextDust = 0;
function puff(p, count, { colour = "#ffffff", size = 13, speed = 60, long = 0.8, opacity = 0.7, fall = 60 } = {}) {
  for (let i = 0; i < count; i++) {
    const d = dust[nextDust++ % dust.length];
    d.s.position.copy(p).add(new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, 6 + Math.random() * 6));
    d.v.set(Math.random() * 2 - 1, Math.random() * 1.4 - 0.3, Math.random()).multiplyScalar(speed * (0.4 + Math.random()));
    Object.assign(d, { life: long * (0.6 + Math.random() * 0.6), long, size: size * (0.6 + Math.random() * 0.8), opacity, fall });
    d.s.material.color.set(colour);
    d.s.visible = true;
  }
}
function updateDust(dt) {
  quake.update(dt);
  for (const d of dust) {
    if (!d.s.visible) continue;
    d.life -= dt;
    if (d.life <= 0) { d.s.visible = false; continue; }
    d.v.multiplyScalar(Math.exp(-2.4 * dt));
    d.v.y -= d.fall * dt;
    d.s.position.addScaledVector(d.v, dt);
    const t = 1 - d.life / d.long;
    d.s.scale.setScalar(d.size * (1 + Math.max(0, t) * 1.6));
    d.s.material.opacity = d.opacity * clamp(d.life / d.long, 0, 1);
  }
}

const motes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.8, 6).scale(0.55, 1.1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 46);
motes.frustumCulled = false;
rig.add(motes);

// ---------- Camera ----------

// "eye" is where the camera is and "look" is what it looks at, from the tree's side
const cam = { eye: new THREE.Vector3(0, 200, 700), look: new THREE.Vector3(0, 150, 0), fov: 50, shake: 0, roll: 0, ready: false };
const _size = new THREE.Vector2(), _eye = new THREE.Vector3(), _look = new THREE.Vector3();

// In the shop on a phone the camera goes close to what you are choosing.
// "upright" is the part that has to fit between the buttons at the top and the shop: from which height to which.
// "side", for a phone on its side, is how far away the camera is, how high, and how high it looks.
const CLOSE_UPS = {
  pants: { upright: [-4, 116], side: [215, 80, 47] },
  shoes: { upright: [-4, 58], side: [140, 65, 16] },
  bag: { upright: [52, 146], side: [160, 105, 88] },
  whole: { upright: [-4, 184] },
};

const _overThere = new THREE.Vector3();
function updateCamera(dt) {
  const mode = remote.poseMode(), c = body.chest.p, front = flat({ a: view.cam, rad: R, h: view.h }).z;
  const narrow = clamp(1.05 / camera.aspect, 1, 1.75);   // step back in a narrow window
  let fov = 48, quick = 5;
  if (mode === "title") {
    const s = flat(game.at), wide = clamp((camera.aspect - 0.9) / 0.6, 0, 1);
    if (game.shopping) {
      _eye.set(s.x, 135, s.z + 330);
      _look.set(s.x + 105 * wide, 104, s.z);
      if (!wide) { _eye.multiplyScalar(1.25); _look.y = 40; }
      const close = CLOSE_UPS[closeUp()] || CLOSE_UPS.whole, shopTop = $("shop").offsetTop;
      if (touch.on && shopTop > 0) {
        // The shop is at the bottom: fit her into what is free above it, however tall the screen is
        const [low, high] = close.upright, top = 66, bottom = shopTop - 34, tall = window.innerHeight;
        const sharp = tall / 2 / Math.tan((fov * Math.PI) / 360), away = ((high - low) * sharp * 1.05) / (bottom - top);
        const middle = (low + high) / 2, eyeH = middle + away * 0.12;
        const down = Math.atan(0.12) - Math.atan(((top + bottom) / 2 - tall / 2) / sharp);
        _eye.set(s.x, eyeH, s.z + away);
        _look.set(s.x, eyeH - away * Math.tan(down), s.z);
      } else if (touch.on && wide && close.side) {
        const [away, eyeH, lookH] = close.side, aside = 0.45 * wide * away;
        _eye.set(s.x, eyeH, s.z + away);
        _look.set(s.x + aside, lookH, s.z);
      }
    } else if (!wide && touch.on && document.body.classList.contains("on-title")) {
      // On a phone held upright the camera looks up the tree, and she stands at the left, beside the title and the buttons
      const away = 660, eyeH = 90, aside = 0.36 * 0.89 * away * camera.aspect;   // at 48 degrees the picture is 0.89 times as tall as it is far
      const up = Math.atan(0.42 * 0.89) - Math.atan(eyeH / away);   // her feet are 42% of the picture below its middle
      _eye.set(s.x + aside, eyeH, s.z + away);
      _look.set(s.x + aside, eyeH + away * Math.tan(up), s.z);
    } else if (!wide && (touch.on || document.body.classList.contains("on-choose"))) {
      // On a narrow screen the choices cover the bottom half, so she stands above them
      _eye.set(s.x, 120, s.z + 460);
      _look.set(s.x, 12, s.z);
    } else {
      _eye.set(s.x - 70 * wide, 72, s.z + 340 * mix(1.35, 1, wide));
      _look.set(s.x - 78 * wide, 164, s.z);
      if (touch.on && document.body.classList.contains("on-title")) { _eye.x = s.x - 205; _look.x = s.x - 205; }   // the title is in the middle there, so she stands beside it
    }
  } else if (mode === "podium" || mode === "party") {
    // The results, or the party code, are on the left, or below in a narrow window
    const { x, z } = podium.spot, wide = clamp((camera.aspect - 0.9) / 0.6, 0, 1);
    _eye.set(x - 125 * wide, 185, z + mix(850, 590 * Math.max(1, 1.75 / camera.aspect), wide));
    _look.set(x - 125 * wide, mix(-45, 142, wide), z);
    fov = mix(55, 48, wide);
    quick = 3;
  } else {
    const t = game.target ? flat(game.target) : null;
    const rest = mode === "platform" || mode === "won" || mode === "mantle" || mode === "stepdown" || mode === "getup";
    _eye.set(c.x * 0.45, view.h + (rest ? 92 : 14), front + 560 * narrow);
    _look.set(c.x * 0.45, view.h + (rest ? 40 : 45), front);
    if (onCap() && mode !== "fall") _eye.x -= (rest ? 400 : 230) * clamp((camera.aspect - 0.9) / 0.6, 0, 1);   // a little from the left, to see along the wall into the valley
    if (t && mode !== "fall") { _look.x += (t.x - c.x) * 0.13; _look.y += clamp(t.h - view.h, -80, 200) * 0.1; }
    if (touch.on && camera.aspect < 1 && mode !== "fall" && mode !== "swept") {
      // On a phone held upright the buttons are at the bottom, so she is a bit higher in the picture, unless she looks far up
      const up = tutorial.on ? (camera.aspect > 0.52 ? -45 : 10) : rest   // lower while the card of the tutorial is there
         ? 65 : 52 * (1 - clamp(((t ? t.h : 0) - view.h - 100) / 120, 0, 1));
      _eye.y -= up;
      _look.y -= up;
    }
    if (remote.on()) {
      // Up to the chest with the ship: see remote.js
      const { away } = remote.focus(0, 0);
      _eye.lerp(_overThere.set(0, view.h + 40, front + 600 * narrow), away);
      _look.lerp(_overThere.set(0, view.h + 30, front), away);
      quick = 8;
    }
    if (mode === "dyno") { fov = 54; quick = 7; }
    if (mode === "fall" || mode === "getup") {
      // Follow her down, then watch her lie on the ground. The score goes on the left, so she is on the right.
      const ground = smooth(game.landTime / 1.2), aside = fallsToPlatform() ? 0 : ground * clamp((camera.aspect - 0.9) / 0.6, 0, 1) * 85;
      _eye.set(c.x * mix(0.7, 1, ground), Math.max(130, c.y + mix(200, 210, ground)), c.z + mix(400, 300, ground) * narrow);
      _look.set(c.x - aside, c.y, c.z);
      _eye.x -= aside;
      if (fallsToPlatform()) {
        // Seen from closer to the planks, and back to the usual view as she stands up
        const up = race.rise ? smooth(race.rise.t / 2) : 0;
        _eye.set(c.x * 0.7, c.y + mix(mix(200, 150, ground), 40, up), c.z + mix(mix(430, 380, ground), 470, up) * narrow);
      }
      quick = 7;
      fov = mix(60, 48, ground);
      if (shark.on) {
        // Close to the water, to look into its mouth
        const { spot } = shark;
        _eye.set(spot.x - aside * 0.5, SEA + 128, spot.z + 430 * narrow);
        _look.set(spot.x - aside * 0.5, SEA + 62, spot.z);
        quick = 5;
      }
      if (leopard.on) {
        // It comes from the side, and drags her out of the picture: the camera stays where it is
        const { spot } = leopard;
        _eye.set(spot.x, 96, spot.z + 350 * narrow);
        _look.set(spot.x, 56, spot.z);
        fov = 48;
        quick = 5;
      }
    } else if (mode === "chute") {
      // Step back, to see the whole parachute and what is below
      _eye.set(c.x * 0.6, c.y + 135, front + 730 * narrow);
      _look.set(c.x * 0.8, c.y + 88, front);
      quick = 8;
    } else if (mode === "swept") {
      // Step back, so the whole dragon fits
      _eye.set(c.x * 0.6, view.h + 40, front + 800 * narrow);
      _look.set(c.x * 0.8, view.h + 110, front);
      quick = 3;
    }
    if (game.mode === "hold" && game.holdLeft < 0.35) _eye.z -= (0.35 - game.holdLeft) * 190;
  }
  if (summit.on) { fov = summit.camera(_eye, _look); quick = 3; }
  const k = cam.ready ? 1 - Math.exp(-quick * dt) : 1;
  cam.ready = true;
  cam.eye.lerp(_eye, k);
  cam.look.lerp(_look, k);
  cam.fov += (fov - cam.fov) * k;
  cam.shake *= Math.exp(-7 * dt);
  const roll = mode === "title" ? 0 : clamp(body.chest.v.x * -0.00006, -0.03, 0.03);
  cam.roll += (roll - cam.roll) * k;
  camera.position.copy(cam.eye);
  camera.position.x += Math.sin(view.time * 61) * cam.shake;
  camera.position.y += Math.sin(view.time * 53) * cam.shake;
  if (Math.abs(camera.fov - cam.fov) > 0.01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  _look.copy(cam.look);
  rig.updateMatrixWorld(true);
  camera.lookAt(rig.localToWorld(_look));
  camera.rotateZ(cam.roll);
  quake.rock(camera);
  camera.updateMatrixWorld(true);

  // Keep a clear view of the climber. See seeThrough() in models.js.
  _look.copy(c);
  rig.localToWorld(_look).applyMatrix4(camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
  const away = -_look.z, playing = mode !== "title" && !shark.on && !leopard.on;
  _look.applyMatrix4(camera.projectionMatrix);
  renderer.getDrawingBufferSize(_size);
  spot.value.set((_look.x * 0.5 + 0.5) * _size.x, (_look.y * 0.5 + 0.5) * _size.y, _size.y * 0.3, playing ? away - 75 : -1);
  closeBy.value = touch.on && camera.aspect < 1 ? away * 0.6 : 0;
}
// The camera's place is remembered from the tree's side, so move it when the tree turns
function shiftCamera(dh) {
  cam.eye.y += dh;
  cam.look.y += dh;
}

// ---------- Every frame ----------

const helper = new THREE.Object3D(), _sun = new THREE.Vector3(), moteColour = new THREE.Color();

function updateWorld(dt) {
  const metres = view.h / PX;
  treeGroup.visible = !(game.mode === "title" && game.shopping);   // the tree or the cliff is not in the way when you try things on
  setSky(metres);
  scene.fog.color.copy(skyNow.bottom);
  scene.fog.near = mix(420, 1200, clamp(metres / 60, 0, 1));
  scene.fog.far = mix(5200, 9500, clamp(metres / 60, 0, 1));
  if (onCliff()) { scene.fog.near = 1800; scene.fog.far = 15000; }   // clear mountain air
  if (onSea()) { scene.fog.near = 1500; scene.fog.far = 11000; }
  if (onGym()) { scene.fog.near = 900; scene.fog.far = 7500; }
  if (onSnow()) { scene.fog.near = 1500; scene.fog.far = 14000; }
  if (onCap()) { scene.fog.near = 2600; scene.fog.far = 17000; }
  const down = onGym() || onCap();   // no clouds and no space above these
  const night = down ? 0 : clamp((metres - 310) / 90, 0, 1);

  rig.position.set(axisX(view.h), 0, axisZ(view.h));
  rig.rotation.y = view.cam;
  updateCamera(dt);
  far.position.setFromMatrixPosition(camera.matrixWorld);

  skyLight.color.copy(skyNow.light);
  skyLight.groundColor.set(onGym() ? "#8f7d69" : onSnow() ? "#a9bdd3" : onSea() ? "#5f7f8c" : onCliff() || onCap() ? "#8d8a80" : "#7d7a4a").lerp(moteColour.set("#4a3f86"), night);
  skyLight.intensity = mix(1.75, 1.2, night);
  sun.color.set(onSnow() ? "#fff2df" : onCap() ? "#fff3df" : "#ffe9c0").lerp(moteColour.set("#e9ecff"), night);
  sun.intensity = 3.1;
  sun.position.set(-620, view.h + 860, 760);
  sun.target.position.set(0, view.h + 60, 40);
  if (onRock()) {
    // The shadows follow her across the wall
    sun.target.position.set(0, view.h + 60, R - 40);
    sun.position.set(-560, view.h + 940, R + 760);
  }
  if (onGym()) { sun.color.set("#fff1da"); sun.intensity = 2.5; }
  backLight.position.set(700, view.h + 380, -500);
  backLight.target.position.set(0, view.h, 100);
  skyMaterial.uniforms.day.value = 1 - night;
  skyMaterial.uniforms.space.value = night;
  // The sun you see is in the sky behind the tree
  skyMaterial.uniforms.sunDir.value.set(-0.62, 0.42, -0.72).normalize().applyAxisAngle(_sun.set(0, 1, 0), view.cam);

  starMaterials.forEach((m, i) => { m.opacity = night * (i === 2 ? 0.75 + 0.25 * Math.sin(view.time * 2) : 0.9); });
  forestLand.visible = metres < 320 && !onRock();
  if (onCliff() || cliffLand) getCliffLand().visible = metres < 320 && onCliff();
  if (onSea() || seaLand) getSeaLand().visible = metres < 320 && onSea();
  if (onSnow() || snowLand) getSnowLand().visible = metres < 320 && onSnow() && treeGroup.visible;   // not in the shop
  if (onCap() || capLand) getCapLand().visible = onCap() && treeGroup.visible;   // not in the shop
  if (onCap()) updateCap();
  flakes.visible = onSnow() && metres < 300 && treeGroup.visible;
  if (flakes.visible) updateSnow();
  updateFires();   // see campfire.js
  if (onSea()) updateSea();
  if (onRock()) hideBack();
  const inGym = onGym() && treeGroup.visible;   // not in the shop
  gym.show(inGym);
  if (onGym()) gym.update(cam.eye.distanceTo(body.chest.p));
  far.visible = !inGym;
  waterTime.value = view.time;
  beams.visible = metres < 60 && !onRock();
  if (beams.visible) {
    beamMaterial.opacity = 0.2 * (1 - metres / 60) * (0.85 + 0.15 * Math.sin(view.time * 0.5));
    for (const b of beams.children) b.rotation.set(0, view.cam, -0.42);
  }

  for (const c of clouds) {
    const a = c.a + view.time * c.speed;
    c.s.position.x = Math.sin(a) * c.d;
    c.s.position.z = Math.cos(a) * c.d;
    const apart = Math.abs(c.s.position.y - view.h - 60);
    c.s.visible = apart < 6500 && metres > (c.near ? 100 : 0) && metres < 520 && !down;
    // Close clouds are thin so they never hide the holds
    c.s.material.opacity = c.near ? 0.26 * clamp(1.6 - apart / 420, 0, 1) : 0.95 * (1 - clamp((metres - 420) / 90, 0, 1));
    c.s.material.color.set("#ffffff").lerp(skyNow.bottom, night * 0.62 + 0.08 + clamp((metres - 200) / 200, 0, 0.3));
  }

  space.visible = metres > 325 && !down;
  if (space.visible) {
    // The Earth rises into view as you leave the clouds, then slowly drops away
    const away = 6430 + (1 - clamp((metres - 340) / 110, 0, 1)) * 2300 + Math.max(0, metres - 520) * 9;
    earth.position.set(0, view.h - away, -1700);
    earth.rotation.set(0.4, view.time * 0.008, 0.5);
    earth.visible = metres > 345;
    for (const { p, side, metres: m } of planets) {
      // Planets drift down as you climb and come round again
      const y = ((((m - metres) * 34 + 3000) % 9000) + 9000) % 9000 - 3000;
      p.position.set(side * 7600, view.h + y, -7200);
      p.rotation.set(0.2, view.time * 0.03, 0.25);
      p.visible = metres > 350;
      p.scale.setScalar(clamp((metres - 350) / 50, 0.01, 1));
    }
  }
  rocks.visible = metres > 385 && !down;
  if (rocks.visible) {
    for (let i = 0; i < rocks.count; i++) {
      const a = i * 2.4 + view.time * 0.012, d = 1150 + ((i * 397) % 2400);
      const y = ((((i * 733 - view.h * 0.55) % 4200) + 4200) % 4200) - 2000;
      helper.position.set(Math.sin(a) * d, view.h + y, Math.cos(a) * d);
      helper.rotation.set(i + view.time * 0.12, i * 2 + view.time * 0.09, 0);
      helper.scale.setScalar((9 + ((i * 53) % 50)) * clamp((metres - 385) / 30, 0, 1));
      helper.updateMatrix();
      rocks.setMatrixAt(i, helper.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
  }

  // Leaves drift down in the forest, sparks float in space
  const leafy = metres < 120 && !onRock(), sparks = metres > 330 && !down;
  motes.visible = leafy || sparks;
  if (motes.visible) {
    for (let i = 0; i < motes.count; i++) {
      const fall = leafy ? 26 + (i % 5) * 9 : -6 - (i % 5) * 3;
      const y = ((((i * 137 - view.time * fall - view.h) % 760) + 760) % 760) - 330;
      const x = ((i * 211) % 1500) - 750 + Math.sin(view.time * 0.7 + i) * 34;
      helper.position.set(x, view.h + y, R + 60 + ((i * 89) % 380));
      helper.rotation.set(view.time * (0.8 + (i % 4) * 0.3) + i, view.time * 0.6 + i * 2, i);
      helper.scale.setScalar(leafy ? 5.5 + (i % 4) * 1.4 : 1.8);
      helper.updateMatrix();
      motes.setMatrixAt(i, helper.matrix);
      motes.setColorAt(i, moteColour.set(leafy ? ["#a7c957", "#e9c46a", "#83a94c"][i % 3] : ["#bfe9ff", "#ffe9b0"][i % 2]));
    }
    motes.instanceMatrix.needsUpdate = motes.instanceColor.needsUpdate = true;
  }
  updateDust(dt);
  updateTreeModel();
  shopRoom(game.mode === "title" && game.shopping);   // see shop-room.js
}

// Turns a place seen from the camera's side into a place on the screen
const screenHelper = new THREE.Vector3();
function toScreen({ x, y, z }) {
  screenHelper.set(x, y, z).applyMatrix4(rig.matrixWorld).project(camera);
  return { x: (screenHelper.x + 1) * W / 2, y: (1 - screenHelper.y) * H / 2 };
}
