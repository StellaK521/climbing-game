// The 3D world around the tree: camera, light, sky, forest, mountains, clouds and space.

const canvas3d = document.getElementById("world");
const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#ffffff", 1300, 9500);
scene.add(treeGroup);

// Everything in this group turns around the tree with the camera:
// inside it, x is left or right, y is height and z is towards the camera.
const rig = new THREE.Group();
scene.add(rig);
const camera = new THREE.PerspectiveCamera(50, 1, 15, 15000);
rig.add(camera);

const skyLight = new THREE.HemisphereLight("#ffffff", "#ffffff", 1.6);
scene.add(skyLight);
const sun = new THREE.DirectionalLight("#ffffff", 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -520, right: 520, top: 620, bottom: -620, near: 100, far: 2200 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 1.2;
rig.add(sun, sun.target);

// ---------- Sky ----------

// Colours by height in metres: [metres, top of the sky, bottom of the sky, light from the sky]
const SKY = [
  [0, "#4f9ed8", "#d9ecb8", "#e6f5d8"],
  [50, "#3f97e0", "#cfeaf2", "#e6f3ff"],
  [170, "#2f82dc", "#e2f2fb", "#eef6ff"],
  [280, "#2a57b4", "#f6cdb4", "#ffe2d6"],
  [360, "#141a5c", "#8a63b4", "#b6a4ee"],
  [440, "#04050f", "#171336", "#8f92d8"],
].map(([m, ...colours]) => [m, ...colours.map((c) => new THREE.Color(c))]);

const skyNow = { top: new THREE.Color(), bottom: new THREE.Color(), light: new THREE.Color() };
function setSky(metres) {
  let i = 0;
  while (i < SKY.length - 2 && metres > SKY[i + 1][0]) i++;
  const t = clamp((metres - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1);
  ["top", "bottom", "light"].forEach((k, n) => skyNow[k].lerpColors(SKY[i][n + 1], SKY[i + 1][n + 1], t));
}

// Things that stay the same distance from the camera
const far = new THREE.Group();
scene.add(far);

const skyDome = new THREE.Mesh(new THREE.SphereGeometry(13000, 32, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: skyNow.top }, bottom: { value: skyNow.bottom } },
  vertexShader: "varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 dir;
    void main() {
      gl_FragColor = vec4(mix(bottom, top, smoothstep(0.0, 0.55, normalize(dir).y)), 1.0);
      #include <colorspace_fragment>
    }`,
}));
skyDome.renderOrder = -10;
far.add(skyDome);

const starMaterial = new THREE.PointsMaterial({ color: "#ffffff", size: 2.4, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
{
  const rnd = makeRandom(4), pos = [];
  for (let i = 0; i < 1800; i++) {
    const v = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
    if (v.length() > 0.5) { i--; continue; }
    v.setLength(12000);
    pos.push(v.x, v.y, v.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  far.add(new THREE.Points(g, starMaterial));
}

// ---------- Forest floor and mountains ----------

const forestLand = new THREE.Group();
scene.add(forestLand);
{
  const rnd = makeRandom(21);
  const o = new THREE.Object3D(), colour = new THREE.Color();
  const put = (mesh, i, x, y, z, sx, sy = sx, sz = sx, turn = rnd() * 6.28) => {
    o.position.set(x, y, z);
    o.rotation.set(0, turn, 0);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  };

  const grassGround = new THREE.Mesh(new THREE.CircleGeometry(11000, 64), new THREE.MeshLambertMaterial({ color: "#5c9440" }));
  grassGround.rotation.x = -Math.PI / 2;
  grassGround.receiveShadow = true;
  forestLand.add(grassGround);

  // Trees. The space close to the giant tree stays clear, because the camera moves there.
  const makeBlob = (smooth) => {
    const blob = new THREE.IcosahedronGeometry(1, smooth);
    const bp = blob.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      const k = 1 + Math.sin(x * 5 + y * 3) * 0.07 + Math.sin(z * 6 - y * 4) * 0.07;
      bp.setXYZ(i, x * k, y * k, z * k);
    }
    return blob;
  };
  const blob = makeBlob(3);
  const TREES = 620, BLOBS = 4, NEAR = 130;   // near trees are rounder
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 1, 1, 7), new THREE.MeshLambertMaterial({ color: "#6d5038" }), TREES);
  const crownMaterial = new THREE.MeshLambertMaterial();
  const nearCrowns = new THREE.InstancedMesh(blob, crownMaterial, NEAR * BLOBS);
  const farCrowns = new THREE.InstancedMesh(makeBlob(1), crownMaterial, (TREES - NEAR) * BLOBS);
  for (let i = 0; i < TREES; i++) {
    const a = i * 2.39996, d = 1420 + Math.pow(i / TREES, 0.8) * 7200 + rnd() * 160;
    const tall = 620 + rnd() * 640, x = Math.sin(a) * d, z = Math.cos(a) * d;
    put(trunks, i, x, tall / 2, z, 26 + rnd() * 20, tall, 26 + rnd() * 20);
    for (let k = 0; k < BLOBS; k++) {
      const size = 190 + rnd() * 130;
      const crowns = i < NEAR ? nearCrowns : farCrowns;
      const n = (i < NEAR ? i : i - NEAR) * BLOBS + k, side = rnd() * 6.28, out = k ? 130 + rnd() * 70 : 0;
      put(crowns, n, x + Math.sin(side) * out, tall + (k ? rnd() * 160 - 130 : 90), z + Math.cos(side) * out, size, size * 0.78, size);
      crowns.setColorAt(n, colour.setHSL(0.26 + rnd() * 0.07, 0.42 + rnd() * 0.12, 0.27 + rnd() * 0.13));
    }
  }
  forestLand.add(trunks, nearCrowns, farCrowns);

  // Grass and bushes near the start
  const blade = new THREE.ConeGeometry(1.5, 1, 4);
  blade.translate(0, 0.5, 0);
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial(), 2600);
  for (let i = 0; i < 2600; i++) {
    const a = rnd() * 6.28, d = 125 + Math.pow(rnd(), 1.4) * 900;
    put(grass, i, Math.sin(a) * d, 0, Math.cos(a) * d, 1, 9 + rnd() * 17, 1);
    grass.setColorAt(i, colour.setHSL(0.26 + rnd() * 0.04, 0.45, 0.27 + rnd() * 0.1));
  }
  const shrubs = new THREE.InstancedMesh(blob, new THREE.MeshLambertMaterial(), 150);
  for (let i = 0; i < 150; i++) {
    const a = rnd() * 6.28, d = 1130 + rnd() * 900, size = 40 + rnd() * 70;
    put(shrubs, i, Math.sin(a) * d, size * 0.3, Math.cos(a) * d, size, size * 0.8, size);
    shrubs.setColorAt(i, colour.setHSL(0.27 + rnd() * 0.06, 0.45, 0.24 + rnd() * 0.12));
  }
  forestLand.add(grass, shrubs);

  // Roots of the giant tree
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571 + 0.28 + rnd() * 0.16, long = 95 + rnd() * 90;
    if (Math.cos(a) > 0.86) continue;   // leave room to stand
    const root = new THREE.Mesh(makeTube([
      place(a, R - 24, 135 + rnd() * 50), place(a, R - 6, 62), place(a + 0.05, R + 26, 17),
      place(a + 0.12, R + long * 0.65, 3), place(a + 0.1, R + long, -10)], 25, 9, 18, 9), barkMaterial);
    root.castShadow = root.receiveShadow = true;
    forestLand.add(root);
  }

  // Two rings of mountains
  for (const [d, tall, tone, seed] of [[8700, 1500, "#7f9fb4", 1], [7600, 900, "#7aa58a", 5]]) {
    const pos = [], index = [], steps = 200;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      let h = 0.55;
      for (const n of [3, 7, 13, 29]) h += Math.abs(Math.sin(a * n / 2 * 2 + seed * n)) * (0.9 / Math.sqrt(n)) - 0.2 / Math.sqrt(n);
      const x = Math.sin(a) * d, z = Math.cos(a) * d;
      pos.push(x, -50, z, x, Math.max(0.25, h) * tall, z);
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    forestLand.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: tone, side: THREE.DoubleSide })));
  }
}

// ---------- Clouds ----------

const cloudTextures = [1, 2, 3].map((seed) => makeTexture(makeCanvas(512, 256, (g) => {
  const rnd = makeRandom(seed * 77);
  for (let i = 0; i < 90; i++) {
    const t = rnd(), hump = Math.sin(t * Math.PI);
    const r = 20 + hump * 42 * (0.5 + rnd() * 0.5);
    const x = 75 + t * 362, y = 180 - hump * rnd() * 95;
    const low = clamp((y - 90) / 110, 0, 1);
    const tone = `${Math.round(255 - low * 38)},${Math.round(255 - low * 28)},${Math.round(255 - low * 12)}`;
    const puff = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
    puff.addColorStop(0, `rgba(${tone},.8)`);
    puff.addColorStop(0.55, `rgba(${tone},.45)`);
    puff.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = puff;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
})));

const clouds = [];
{
  const rnd = makeRandom(99);
  for (let i = 0; i < 150; i++) {
    const near = i < 14;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTextures[i % 3], transparent: true, depthWrite: false, fog: false }));
    const size = near ? 420 + rnd() * 300 : 1100 + rnd() * 1900;
    s.scale.set(size, size * 0.5, 1);
    const metres = near ? 150 + rnd() * 170 : 110 + Math.pow(rnd(), 0.8) * 230;
    s.position.y = metres * PX;
    clouds.push({ s, a: rnd() * 6.28, d: near ? 330 + rnd() * 330 : 1700 + rnd() * 5600, near, speed: 0.004 + rnd() * 0.01 });
    scene.add(s);
  }
}

// ---------- Space ----------

const space = new THREE.Group();
rig.add(space);
const spaceLit = (o) => new THREE.MeshStandardMaterial({ fog: false, roughness: 1, ...o });

const earth = new THREE.Mesh(new THREE.SphereGeometry(6000, 96, 64), spaceLit({
  map: makeTexture(makeCanvas(1024, 512, (g, w, h) => {
    const rnd = makeRandom(12);
    g.fillStyle = "#2a78bd";
    g.fillRect(0, 0, w, h);
    for (const [count, colour, size] of [[230, "#4f9a55", 34], [70, "#b7a566", 20], [330, "rgba(255,255,255,.5)", 17]]) {
      let x = 0, y = 0;
      for (let i = 0; i < count; i++) {
        if (i % 12 === 0) { x = rnd() * w; y = rnd() * h; }
        x += rnd() * 50 - 25; y += rnd() * 26 - 13;
        g.fillStyle = colour;
        for (const wrap of [-w, 0, w]) { g.beginPath(); g.ellipse(x + wrap, y, size * (0.4 + rnd()), size * 0.5, 0, 0, 7); g.fill(); }
      }
    }
  })), emissive: "#1b3f66", emissiveIntensity: 0.6,
}));
const airGlow = new THREE.Mesh(new THREE.SphereGeometry(6260, 96, 64), new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: "varying vec3 n; varying vec3 v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: "varying vec3 n; varying vec3 v; void main() { float k = clamp(dot(n, v), 0.0, 1.0); gl_FragColor = vec4(0.35, 0.7, 1.0, 1.0) * pow(k * 3.3, 1.6) * 0.9; }",
}));
earth.add(airGlow);
space.add(earth);

const planets = [];
function addPlanet(radius, colour, side, metres, ringColour) {
  const p = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 28), spaceLit({ color: colour, emissive: colour, emissiveIntensity: 0.16 }));
  if (ringColour) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 1.35, radius * 2.1, 64),
      new THREE.MeshBasicMaterial({ color: ringColour, side: THREE.DoubleSide, transparent: true, opacity: 0.75, fog: false }));
    ring.rotation.set(1.25, 0.28, 0);
    p.add(ring);
  }
  planets.push({ p, side, metres });
  space.add(p);
}
addPlanet(330, "#d8d2e6", 0.36, 415);
addPlanet(420, "#f0936f", -0.42, 470, "#ffdcae");
addPlanet(260, "#58c7b8", 0.5, 560);
addPlanet(520, "#8d6fe0", -0.5, 660, "#c9b6ff");

const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: "#8d8399", roughness: 1, flatShading: true, fog: false }), 46);
rocks.frustumCulled = false;
scene.add(rocks);

// ---------- Every frame ----------

const helper = new THREE.Object3D();

function updateWorld() {
  const metres = view.h / PX;
  setSky(metres);
  scene.fog.color.copy(skyNow.bottom);
  const night = clamp((metres - 320) / 90, 0, 1);

  rig.rotation.y = view.cam;
  // Close to the climber on the title screen, then back to show the tree
  const close = game.closeUp;
  camera.position.set(0, view.h + mix(175, 62, close), R + mix(740, 400, close));
  camera.lookAt(rig.localToWorld(new THREE.Vector3(0, view.h + mix(88, 62, close), R)));
  rig.updateMatrixWorld(true);
  far.position.setFromMatrixPosition(camera.matrixWorld);

  skyLight.color.copy(skyNow.light);
  skyLight.groundColor.set("#6d7a4c").lerp(new THREE.Color("#4a3f86"), night);
  skyLight.intensity = mix(1.7, 1.25, night);
  sun.color.set("#fff0d2").lerp(new THREE.Color("#e9ecff"), night);
  sun.position.set(-520, view.h + 900, 820);
  sun.target.position.set(0, view.h + 60, 40);

  starMaterial.opacity = night;
  forestLand.visible = metres < 330;

  for (const c of clouds) {
    const a = c.a + view.time * c.speed;
    c.s.position.x = Math.sin(a) * c.d;
    c.s.position.z = Math.cos(a) * c.d;
    const apart = Math.abs(c.s.position.y - view.h - 100);
    c.s.visible = apart < 6500 && metres > (c.near ? 100 : 0);
    // Close clouds fade in and out so they never hide the holds for long
    c.s.material.opacity = c.near ? 0.34 * clamp(1.6 - apart / 420, 0, 1) : 0.95 * (1 - clamp((metres - 420) / 90, 0, 1));
    c.s.material.color.set("#ffffff").lerp(skyNow.bottom, night * 0.65 + 0.06);
  }

  space.visible = metres > 325;
  if (space.visible) {
    // The Earth rises into view as you leave the clouds, then slowly drops away
    const away = 6480 + (1 - clamp((metres - 340) / 110, 0, 1)) * 2300 + Math.max(0, metres - 520) * 9;
    earth.position.set(0, view.h - away, -1500);
    earth.rotation.set(0.4, view.time * 0.008, 0.5);
    earth.visible = metres > 345;
    for (const { p, side, metres: m } of planets) {
      // Planets drift down as you climb and come round again
      const y = ((((m - metres) * 34 + 3000) % 9000) + 9000) % 9000 - 3000;
      p.position.set(side * 7600, view.h + y, -7200);
      p.rotation.y = view.time * 0.03;
      p.visible = metres > 350;
      p.scale.setScalar(clamp((metres - 350) / 50, 0.01, 1));
    }
  }
  rocks.visible = metres > 390;
  if (rocks.visible) {
    for (let i = 0; i < rocks.count; i++) {
      const a = i * 2.4 + view.time * 0.01, d = 1250 + ((i * 397) % 2300);
      const y = ((((i * 733 - view.h * 0.55) % 4200) + 4200) % 4200) - 2000;
      helper.position.set(Math.sin(a) * d, view.h + y, Math.cos(a) * d);
      helper.rotation.set(i + view.time * 0.12, i * 2 + view.time * 0.09, 0);
      helper.scale.setScalar((9 + ((i * 53) % 46)) * clamp((metres - 390) / 30, 0, 1));
      helper.updateMatrix();
      rocks.setMatrixAt(i, helper.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
  }
  updateTreeModel();
}

// Turns a place seen from the camera's side into a place on the screen
const screenHelper = new THREE.Vector3();
// The middle of a hold as you see it: holds stick out from the bark
const holdFace = (p) => flat(p.kind === "platform" || p.kind === "branch" ? p : { ...p, rad: R + 11 });

function toScreen({ x, h, z }) {
  screenHelper.set(x, h, z).applyMatrix4(rig.matrixWorld).project(camera);
  return { x: (screenHelper.x + 1) * W / 2, y: (1 - screenHelper.y) * H / 2 };
}
