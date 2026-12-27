// 3D shapes for the tree: bark, holds, branches, leaves, vines, platforms and coins.
// Every shape here is made by code, so there are no model files to load.

function makeCanvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}

function makeTexture(canvas, repeat) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Branches and leaves between the camera and the climber fade out, so you can always see her.
// spot is where she is on the screen, how big the clear circle is, and how far away she is.
// On a phone held upright the camera is far back, so everything closer to it than closeBy fades out too.
const spot = { value: new THREE.Vector4(0, 0, 0, 0) }, closeBy = { value: 0 };
function seeThrough(shader) {
  Object.assign(shader.uniforms, { spot, closeBy });
  shader.fragmentShader = ("uniform vec4 spot; uniform float closeBy;\n" + shader.fragmentShader).replace("#include <map_fragment>", `
    if (vViewPosition.z < spot.w) {
      float clear = smoothstep(spot.z, spot.z * 0.55, distance(gl_FragCoord.xy, spot.xy));
      clear = max(clear, 1.0 - smoothstep(closeBy * 0.7, closeBy + 0.001, vViewPosition.z));
      if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < clear) discard;
    }
    #include <map_fragment>`);
}

// ---------- Bark ----------

function loadPicture(data, isColour) {
  const t = new THREE.TextureLoader().load(data);
  if (isColour) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const barkMaterial = new THREE.MeshStandardMaterial({
  map: loadPicture(BARK_PICTURES.color, true), normalMap: loadPicture(BARK_PICTURES.bumps, false),
  normalScale: new THREE.Vector2(1.35, 1.35), roughness: 0.92, vertexColors: true,
});
barkMaterial.onBeforeCompile = seeThrough;
catchShadow(barkMaterial);
const BARK_TALL = 420;     // the bark picture repeats after this height
const BARK_AROUND = 2;     // and this many times around the trunk

// A place on the tree as a real 3D position
const place = (a, rad, h) => new THREE.Vector3(axisX(h) + Math.sin(a) * rad, h, axisZ(h) + Math.cos(a) * rad);

function* makeTrunk(from, to) {
  const around = 128, up = Math.max(2, Math.ceil((to - from) / 24));
  const pos = [], uv = [], index = [], normal = [], colour = [];
  const at = (a, h) => place(a, trunkRadius(a, h), h);
  for (let j = 0; j <= up; j++) {
    yield;
    const h = mix(from, to, j / up);
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const p = at(a, h);
      const n = at(a + 0.02, h).sub(at(a - 0.02, h)).cross(at(a, h + 3).sub(at(a, h - 3))).normalize();
      pos.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      uv.push((i / around) * BARK_AROUND, h / BARK_TALL);
      const moss = clamp(1 - h / 230, 0, 1) * (0.5 + 0.5 * Math.sin(a * 6 + h * 0.03));
      const deep = clamp((trunkRadius(a, h) - R + 16) / 22, 0, 1);   // grooves are darker
      const light = mix(0.7, 1.12, deep);
      colour.push(light * mix(1, 0.8, moss), light * mix(1, 1.08, moss), light * mix(1, 0.6, moss));
      if (i < around && j < up) {
        const k = j * (around + 1) + i, l = k + around + 1;
        index.push(k, k + 1, l, k + 1, l + 1, l);
      }
    }
  }
  return meshData(pos, normal, uv, colour, index);
}

function meshData(pos, normal, uv, colour, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (colour) g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  return g;
}

// A bent tube that gets thinner, for branches and vines
function makeTube(points, startWidth, endWidth, steps, sides, flare = 0) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, colour = [];
  const long = curve.getLength();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const width = mix(startWidth, endWidth, Math.pow(t, 0.75)) + flare * Math.exp(-t * 9);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      const w = width * (1 + Math.sin(j * 2.4 + i * 0.35) * 0.07) - 1;
      p.setXYZ(k, p.getX(k) + n.getX(k) * w, p.getY(k) + n.getY(k) * w, p.getZ(k) + n.getZ(k) * w);
      uv.setXY(k, (j / sides) * Math.max(0.12, startWidth / 95), (t * long) / BARK_TALL);
      const light = 0.72 + 0.38 * clamp(n.getY(k) * 0.5 + 0.5, 0, 1);
      colour.push(light, light, light);
    }
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  return g;
}

// ---------- Leaves ----------

function leafPath(g, x, y, size, turn, colour, shine) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.beginPath();
  g.moveTo(0, -size);
  g.bezierCurveTo(size * 0.62, -size * 0.55, size * 0.56, size * 0.45, 0, size);
  g.bezierCurveTo(-size * 0.56, size * 0.45, -size * 0.62, -size * 0.55, 0, -size);
  g.fillStyle = colour;
  g.fill();
  g.strokeStyle = shine;
  g.lineWidth = size * 0.07;
  g.beginPath();
  g.moveTo(0, -size * 0.8);
  g.lineTo(0, size * 0.95);
  for (const s of [-1, 1]) for (const k of [-0.35, 0.05, 0.42]) { g.moveTo(0, size * (k + 0.2)); g.lineTo(s * size * 0.34, size * (k - 0.08)); }
  g.stroke();
  g.restore();
}

// A picture of a clump of leaves, dark behind and bright in front
const clumpTexture = makeTexture(makeCanvas(512, 512, (g, size) => {
  const rnd = makeRandom(18);
  for (let i = 0; i < 230; i++) {
    const t = i / 230, a = rnd() * 6.28, d = Math.pow(rnd(), 0.6) * 205;
    const l = 26 + t * 34 + rnd() * 10;
    leafPath(g, size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d * 0.94, 23 + rnd() * 17, a + 1.57 + rnd() * 1.6 - 0.8,
      `hsl(${84 + rnd() * 22},${46 + rnd() * 14}%,${l}%)`, `hsla(76,60%,${l + 14}%,.55)`);
  }
}));

const leafTime = { value: 0 };

// Leaf cards always face the camera, and are lit as if they were round.
function faceCamera(material, lit) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = leafTime;
    shader.vertexShader = ("attribute vec3 outward;\nuniform float time;\n" + shader.vertexShader)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = outward;")
      .replace("#include <begin_vertex>", "vec3 transformed = vec3(0.0);")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec3 seed = instanceMatrix[3].xyz;
        float big = length(instanceMatrix[0].xyz);
        float turn = seed.x * 0.37 + seed.y * 0.21 + sin(time * 0.9 + seed.x * 0.02 + seed.y * 0.013) * 0.07;
        vec2 corner = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * big;
        corner.x += sin(time * 1.3 + seed.y * 0.03) * big * 0.018;
        mvPosition.xy += corner;
        gl_Position = projectionMatrix * mvPosition;`);
    if (lit) seeThrough(shader);
    else shader.vertexShader = shader.vertexShader.replace("vec3 objectNormal = outward;", "");
  };
  return material;
}
const leafMaterial = faceCamera(new THREE.MeshLambertMaterial({ map: clumpTexture, alphaTest: 0.42, side: THREE.DoubleSide }), true);
const leafShadow = faceCamera(new THREE.MeshDepthMaterial({ map: clumpTexture, alphaTest: 0.42 }), false);
const leafCard = new THREE.PlaneGeometry(1, 1);

// leaves: a list of { p: place, size, out: direction, colour }
function makeLeaves(leaves, shadow) {
  const card = new THREE.BufferGeometry();
  card.setAttribute("position", leafCard.attributes.position);
  card.setAttribute("uv", leafCard.attributes.uv);
  card.setAttribute("normal", leafCard.attributes.normal);
  card.setIndex(leafCard.index);
  const out = new Float32Array(leaves.length * 3);
  const mesh = new THREE.InstancedMesh(card, leafMaterial, Math.max(1, leaves.length));
  const m = new THREE.Matrix4();
  leaves.forEach((l, i) => {
    m.makeScale(l.size, l.size, l.size).setPosition(l.p);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, l.colour);
    l.out.toArray(out, i * 3);
  });
  card.setAttribute("outward", new THREE.InstancedBufferAttribute(out, 3));
  mesh.count = leaves.length;
  mesh.castShadow = shadow;
  mesh.customDepthMaterial = leafShadow;
  return mesh;
}

// Fills a round bunch with leaf cards
function leafBunch(list, centre, size, cards, rnd, hue = 0.25, flat = 0.75) {
  for (let i = 0; i < cards; i++) {
    const y = 1 - (2 * (i + 0.5)) / cards, a = i * 2.39996 + rnd() * 0.6, r = Math.sqrt(1 - y * y);
    const out = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const p = out.clone().multiplyScalar(size * (0.5 + rnd() * 0.34));
    p.y *= flat;
    const light = 0.62 + 0.3 * (y * 0.5 + 0.5) + rnd() * 0.14;
    list.push({ p: p.add(centre), size: size * (0.95 + rnd() * 0.4), out, colour: new THREE.Color().setHSL(hue + rnd() * 0.05 - 0.025, 0.42, light) });
  }
}

// ---------- Holds ----------

const wobble = (x, y, z) => Math.sin(x * 0.8 + y * 0.5) * 0.5 + Math.sin(y * 0.9 - z * 0.7) * 0.5 + Math.sin(x * 1.7 + z * 1.3) * 0.25;
// Wood colours with white chalk where hands have been
function holdPaint(light, dark, chalk) {
  const a = new THREE.Color(light), b = new THREE.Color(dark), white = new THREE.Color("#fffdf6");
  return (x, y, z, up) => {
    const t = clamp(0.5 + wobble(x * 0.7, y * 1.3, z) * 0.5, 0, 1);
    const c = a.clone().lerp(b, t * 0.65);
    return c.lerp(white, clamp((up - 0.25) * 1.3 + wobble(x * 1.5, y, z * 1.4) * 0.35, 0, 1) * chalk);
  };
}

// z points out of the bark and y is up
const HOLD_SHAPES = {
  small: [
    { // a knot in the wood
      parts: [{ a: [0, 0, 2], ra: 13, squash: [1.05, 0.85, 0.72] }, { a: [0, 4, 5], b: [0, 4, 6], ra: 9, squash: [1.25, 0.6, 0.8] }],
      carve: [{ a: [0, -1.5, 13.5], ra: 4.6, squash: [1.2, 0.9, 1] }],
      paint: holdPaint("#b9835a", "#7a4e31", 0.8),
    },
    { // the stub of a broken branch
      parts: [{ a: [0, -1, -5], b: [1.5, 4, 14], ra: 9.5, rb: 7.4, cut: true }, { a: [0, -3, -3], ra: 13, squash: [1, 1, 0.6] }],
      paint: (x, y, z, up) => (z > 12.4 ? (Math.sin(Math.hypot(x - 1.5, y - 4) * 2.6) > 0.2 ? "#e9c793" : "#cfa169") : holdPaint("#a87650", "#6a442c", 0.7)(x, y, z, up)),
    },
    { // shelf mushrooms
      parts: [{ a: [0, 3, 3], ra: 13.5, squash: [1.12, 0.34, 0.95] }, { a: [6, -7, 1], ra: 8.5, squash: [1.1, 0.34, 0.95] }, { a: [-6, -6, 0], ra: 7, squash: [1.1, 0.4, 0.9] }],
      paint: (x, y, z, up) => {
        const rim = Math.hypot(x, z) + Math.sin(x) * 0.3;
        return up < -0.2 ? "#f6e6c6" : new THREE.Color(rim > 11.5 ? "#f7dcae" : Math.sin(rim * 1.5) > 0 ? "#dc8a45" : "#c26c31").lerp(new THREE.Color("#fffdf6"), clamp(up, 0, 1) * 0.32);
      },
    },
    { // a thick flake of bark
      parts: [{ box: [0, 0, 1], size: [13, 6, 5] }, { a: [-8, 4, 5], b: [9, 5.5, 6], ra: 4.4 }],
      paint: holdPaint("#a97b57", "#5f3e29", 0.85),
    },
  ],
  big: [
    { // a round burl
      parts: [{ a: [0, 0, 2], ra: 20, squash: [1.1, 0.9, 0.78] }, { a: [-8, 6, 7], ra: 10 }, { a: [9, 5, 6], ra: 9.4 }, { a: [1, -8, 6], ra: 9 }],
      paint: holdPaint("#cf9561", "#8a5835", 0.85),
    },
    { // a big knot
      parts: [{ a: [0, 0, 2], ra: 21, squash: [1.05, 0.9, 0.72] }, { a: [0, 8, 7], b: [0, 8, 9], ra: 12, squash: [1.35, 0.55, 0.8] }],
      carve: [{ a: [0, -3, 20], ra: 8.5, squash: [1.25, 0.9, 1] }],
      paint: holdPaint("#cb905c", "#80512f", 0.85),
    },
  ],
};
for (const kind in HOLD_SHAPES) {
  HOLD_SHAPES[kind] = HOLD_SHAPES[kind].map((s) => makeShape(s.parts, {
    step: 1.7, blend: 5, ripple: (x, y, z) => wobble(x * 0.6, y * 0.6, z * 0.6) * 0.8 + wobble(x * 1.9, y * 0.5, z * 1.9) * 0.3, ...s,
  }));
}
const holdMaterial = catchShadow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));

// ---------- Platforms ----------

const woodTexture = makeTexture(makeCanvas(256, 256, (g, size) => {
  const rnd = makeRandom(3);
  g.fillStyle = "#c99763";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 150; i++) {
    const x = rnd() * size;
    g.strokeStyle = rnd() < 0.5 ? `rgba(110,66,34,${0.1 + rnd() * 0.28})` : `rgba(238,196,140,${rnd() * 0.3})`;
    g.lineWidth = 0.8 + rnd() * 2.6;
    g.beginPath();
    for (let y = 0; y <= size; y += 16) g.lineTo(x + Math.sin((y / size) * 6.283 + i) * 5, y);
    g.stroke();
  }
}), true);
const PLANK_ANGLE = 0.118;
const makePlank = (inner) => {
  const s = new THREE.Shape(), half = PLANK_ANGLE / 2 - 0.0045, outer = PLATFORM_RAD;
  s.moveTo(-Math.sin(half) * inner, Math.cos(half) * inner);
  s.lineTo(-Math.sin(half) * outer, Math.cos(half) * outer);
  s.lineTo(Math.sin(half) * outer, Math.cos(half) * outer);
  s.lineTo(Math.sin(half) * inner, Math.cos(half) * inner);
  const g = new THREE.ExtrudeGeometry(s, { depth: 8, bevelEnabled: true, bevelSize: 0.9, bevelThickness: 1.4, bevelSegments: 2 });
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 90, uv.getY(i) / 200);
  g.rotateX(Math.PI / 2);   // now flat, with its top at height 0
  g.translate(0, -1.4, 0);
  return g;
};
const plankShape = makePlank(R - 14), shortPlank = makePlank(R + 57);   // short ones go around the outside of the gaps
const plankMaterial = catchShadow(new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.82 }));
const postShape = new THREE.CylinderGeometry(6, 6.6, 1, 10);
const postMaterial = new THREE.MeshStandardMaterial({ map: woodTexture, color: "#a7815f", roughness: 0.9 });
const rungShape = new THREE.CylinderGeometry(3.9, 3.9, 56, 10).rotateZ(Math.PI / 2);
const ropeMaterial = new THREE.MeshStandardMaterial({ color: "#d8c08e", roughness: 1 });
const ropeShape = new THREE.TorusGeometry(7.4, 1.9, 8, 16);

// ---------- Coins ----------

const coinShape = (() => {
  const g = new THREE.CylinderGeometry(9.5, 9.5, 2.6, 28);
  g.rotateX(Math.PI / 2);
  return g;
})();
const coinRim = new THREE.TorusGeometry(9.3, 1.7, 10, 30);
const coinLeaf = makeShape([{ a: [0, -4.4, 0], b: [0, 3.6, 0], ra: 1.2, rb: 3, squash: [1.15, 1, 0.8] }], { step: 0.6, blend: 1 });
const coinMaterial = new THREE.MeshStandardMaterial({ color: "#ffc62e", roughness: 0.28, metalness: 0.35, emissive: "#b06a00", emissiveIntensity: 0.55 });
const coinDark = new THREE.MeshStandardMaterial({ color: "#ffe486", roughness: 0.25, metalness: 0.3, emissive: "#c98500", emissiveIntensity: 0.55 });

// A few coins on the snowy mountain are worth 3: the same coin, bigger, brighter and with a golden glow around it
const RICH = 1.5;   // how much bigger
let richMade = null;
function getRich() {
  if (richMade) return richMade;
  const c = document.createElement("canvas"), g = c.getContext("2d"), light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  c.width = c.height = 128;
  for (const [at, alpha] of [[0, 1], [0.38, 0.95], [0.55, 0.5], [0.75, 0.17], [1, 0]]) light.addColorStop(at, `rgba(255, 255, 255, ${alpha})`);
  g.fillStyle = light;
  g.fillRect(0, 0, 128, 128);
  const gold = coinMaterial.clone(), rim = coinDark.clone();
  gold.emissive.set("#ffa200");
  rim.emissive.set("#ffc53a");
  gold.emissiveIntensity = rim.emissiveIntensity = 0.85;
  return (richMade = { gold, rim, glow: new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: "#ffc21c", transparent: true, depthWrite: false }) });
}

function makeCoin(worth = 1) {
  const g = new THREE.Group(), rich = worth > 1 && getRich(), gold = rich ? rich.gold : coinMaterial, rim = rich ? rich.rim : coinDark;
  g.add(new THREE.Mesh(coinShape, gold), new THREE.Mesh(coinRim, rim), new THREE.Mesh(coinLeaf, rim));
  if (rich) {
    for (const m of g.children) m.scale.setScalar(RICH);
    const glow = new THREE.Sprite(rich.glow);
    glow.scale.setScalar(74);
    g.add(glow);
  }
  return g;
}

// ---------- Energy bars ----------

// A shiny wrapper, thick in the middle and pressed flat at the top and the bottom
const snackShape = (() => {
  const g = new THREE.BoxGeometry(27, 46, 2, 14, 46, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), end = smooth((23 - Math.abs(y) - 3) / 6), side = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) / 13.5, 4)));
    p.setZ(i, Math.sign(p.getZ(i)) * (0.4 + end * side * 5) + (1 - end) * Math.sin(y * 3.1) * 0.35);
    p.setX(i, x * (1 - end * 0.06));
    if (Math.abs(y) > 22.9) p.setY(i, y + Math.sign(y) * (Math.round((x + 13.5) / 1.929) % 2 ? 1.3 : 0));   // the zigzag edge
  }
  g.computeVertexNormals();
  return g;
})();
// The picture on it: a climber under a big rock, with mountains behind
const snackTexture = (() => {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 324; c.height = 552;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const shape = (colour, ...points) => {
    g.fillStyle = colour;
    g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
  };
  const limb = (colour, wide, ...points) => {
    g.strokeStyle = colour; g.lineWidth = wide; g.lineCap = g.lineJoin = "round";
    g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); g.stroke();
  };
  const paint = () => {
    const sky = g.createLinearGradient(0, 40, 0, 340);
    sky.addColorStop(0, "#7cc3ee"); sky.addColorStop(1, "#dcf0fa");
    g.fillStyle = sky; g.fillRect(0, 0, 324, 552);
    // Mountains
    shape("#a9b5b4", [0, 330], [40, 285], [70, 300], [118, 246], [150, 272], [186, 238], [232, 284], [262, 262], [324, 312], [324, 390], [0, 390]);
    shape("#f4f1e4", [118, 246], [150, 272], [158, 300], [136, 288], [124, 312], [106, 290], [92, 300], [84, 284]);
    shape("#f4f1e4", [186, 238], [232, 284], [224, 306], [206, 290], [194, 312], [176, 284], [160, 280], [166, 256]);
    shape("#f4f1e4", [262, 262], [306, 298], [290, 308], [270, 290], [256, 304], [244, 276]);
    shape("#7f918c", [0, 352], [60, 330], [130, 350], [210, 328], [324, 356], [324, 400], [0, 400]);
    // The rock that hangs over
    shape("#8a5f3c", [150, 0], [160, 62], [186, 80], [206, 108], [238, 116], [262, 160], [290, 172], [324, 232], [324, 0]);
    shape("#b98556", [150, 0], [160, 62], [186, 80], [214, 70], [236, 92], [270, 96], [292, 134], [324, 150], [324, 0]);
    limb("#6d4729", 4, [214, 70], [206, 108]); limb("#6d4729", 4, [270, 96], [262, 160]); limb("#8f6340", 4, [230, 0], [244, 48], [236, 92]);
    // The climber hangs from it by one hand
    limb("#c98d66", 11, [184, 84], [186, 112], [194, 136]);
    limb("#c98d66", 11, [200, 140], [222, 148], [232, 122]);
    limb("#41699c", 16, [190, 184], [222, 196], [212, 226]); limb("#41699c", 16, [186, 186], [196, 218], [176, 244]);
    limb("#ffc83d", 11, [211, 232], [222, 236]); limb("#ffc83d", 11, [174, 250], [185, 255]);
    limb("#ffffff", 25, [196, 146], [189, 176]);
    g.fillStyle = "#c98d66"; g.beginPath(); g.arc(205, 122, 12, 0, 7); g.fill();
    g.fillStyle = "#5a3620"; g.beginPath(); g.arc(201, 119, 13, 1.6, 6); g.fill();
    limb("#5a3620", 7, [192, 126], [178, 146], [176, 164]);
    // Blue at the bottom, with the words
    g.fillStyle = "#1583cf"; g.fillRect(0, 384, 324, 168);
    g.fillStyle = "#d8b06a"; g.fillRect(0, 380, 324, 7);
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffffff";
    g.font = "42px 'Lilita One', 'Arial Black', sans-serif";
    g.fillText("CHOCOLATE", 162, 430, 270); g.fillText("CHIP", 162, 474, 270);
    // The red label, read from the bottom up
    g.fillStyle = "#ffffff"; g.fillRect(24, 54, 92, 268);
    g.fillStyle = "#d8232a"; g.fillRect(30, 60, 80, 256);
    g.save();
    g.translate(71, 188); g.rotate(-Math.PI / 2);
    g.fillStyle = "#ffffff"; g.font = "76px 'Lilita One', 'Arial Black', sans-serif";
    g.fillText("GURTH", 0, 3, 236);
    g.restore();
    g.fillStyle = "#12406e"; g.font = "25px 'Lilita One', 'Arial Black', sans-serif";
    g.fillText("ENERGY BAR", 84, 344, 138);
    // The pressed ends
    for (const y of [0, 516]) {
      g.fillStyle = "#1583cf"; g.fillRect(0, y, 324, 36);
      g.fillStyle = "rgba(255,255,255,.28)";
      for (let k = 0; k < 4; k++) g.fillRect(0, y + 5 + k * 8, 324, 2.5);
    }
    t.needsUpdate = true;
  };
  paint();
  if (document.fonts) document.fonts.load("76px 'Lilita One'").then(paint, () => {});   // once more with the right letters
  return t;
})();
const snackMaterial = new THREE.MeshStandardMaterial({ map: snackTexture, roughness: 0.3, metalness: 0.15, emissive: "#ffffff", emissiveMap: snackTexture, emissiveIntensity: 0.22 });

function addSnackModels(section, group) {
  for (const s of section.snacks) {
    const { a, h } = s.at;
    s.model = new THREE.Mesh(snackShape, snackMaterial);
    s.model.castShadow = true;
    s.home = place(a, trunkRadius(a, h + 34) + 19, h + 37);
    s.model.position.copy(s.home);
    group.add(s.model);
  }
}

const _mouth = new THREE.Vector3(), _bite = new THREE.Vector3(0, 40, 4);
function updateSnacks() {
  for (const { model, home, at, eaten, since } of tree.snacks) {
    if (!eaten) {
      const beat = view.time * 2 + at.h;
      model.position.y = home.y + Math.sin(beat) * 2;
      model.rotation.set(0, at.a + Math.sin(beat * 0.7) * 0.35, -0.1 + Math.sin(beat * 0.5) * 0.06, "YXZ");
      continue;
    }
    // To her mouth, smaller with every bite
    const t = (view.time - since) / 0.55;
    model.visible = t < 1;
    if (!model.visible) continue;
    _mouth.copy(body.chest.p).add(_bite);
    model.position.copy(home).lerp(_mouth, smooth(t * 1.6));
    model.scale.setScalar(1 - Math.floor(t * 4) * 0.22);
  }
}

// ---------- One section of tree ----------

const treeGroup = new THREE.Group();

function* makeSectionModel(section) {
  const group = new THREE.Group();
  const own = [];     // shapes only used here, thrown away later
  const leaves = [];
  const rnd = makeRandom(Math.floor(section.to));
  const spread = () => rnd() * 2 - 1;

  function add(shape, material, mine) {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = true;
    if (mine) own.push(shape);
    group.add(m);
    return m;
  }

  const bottom = section.from === 0 ? -40 : section.from;
  add(yield* makeTrunk(bottom, section.to), barkMaterial, true);

  // Many copies of one shape are drawn together, which is much faster
  const copies = new Map(), o = new THREE.Object3D();
  function copy(shape, material, position, a, tilt = 0, size = 1) {
    if (!copies.has(shape)) copies.set(shape, { material, list: [] });
    o.position.copy(position);
    o.rotation.set(0, a, tilt, "YXZ");
    o.scale.setScalar(size);
    o.updateMatrix();
    copies.get(shape).list.push(o.matrix.clone());
  }

  yield;
  for (const deck of section.platforms) makePlatform(deck, add, group);
  yield;
  for (const p of section.points) {
    if (p.kind === "small" || p.kind === "big") {
      const shapes = HOLD_SHAPES[p.kind];
      copy(shapes[p.look % shapes.length], holdMaterial, place(p.a, trunkRadius(p.a, p.h) - 1, p.h), p.a, p.turn * 0.6);
    } else if (p.kind === "branch") {
      const stub = add(HOLD_SHAPES.big[0], holdMaterial);
      stub.position.copy(place(p.a, p.rad, p.h - 1));
      stub.scale.set(0.8, 0.72, 0.8);
    }
  }

  for (const b of section.branches) {
    yield;
    const base = R - 30, hue = 0.23 + rnd() * 0.05;
    const rise = (rad) => b.rise * Math.pow(Math.max(0, rad - base) / b.length, 1.6) + Math.sin(rad * 0.02 + b.seed) * 7;
    const lift = b.grab ? -10 - rise(R + 62) : 0;   // so that it passes under the hand
    const points = [];
    for (let i = 0; i <= 7; i++) {
      const rad = base + (b.length * i) / 7;
      points.push(place(b.a + Math.sin(i * 0.9 + b.seed) * (b.grab ? 0.035 : 0.11) * (i > 1 ? 1 : 0), rad, b.h + lift + rise(rad)));
    }
    add(makeTube(points, b.thick, b.thick * 0.24, 26, 11, b.thick * 0.9), barkMaterial, true);
    // Smaller branches, with a bunch of leaves at each end
    const ends = [[points[7], 1]];
    const count = b.grab ? 1 : 3;
    for (let i = 0; i < count; i++) {
      const from = points[b.grab ? 5 : 3 + i];
      const out = from.clone().sub(points[2]).normalize();
      const to = from.clone().addScaledVector(out, 40 + rnd() * 50).add(new THREE.Vector3(spread() * 80, 55 + rnd() * 60, spread() * 80));
      const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, -14, 0));
      add(makeTube([from, mid, to], b.thick * 0.36, 2.2, 10, 7), barkMaterial, true);
      ends.push([to, 0.85]);
    }
    for (const [p, size] of ends) {
      const r = (b.grab ? 44 : 74) * size * (0.85 + rnd() * 0.35);
      leafBunch(leaves, p.clone().add(new THREE.Vector3(0, r * 0.2, 0)), r, b.grab ? 26 : 34, rnd, hue);
      if (!b.grab) leafBunch(leaves, p.clone().add(new THREE.Vector3(spread() * r, -r * 0.35, spread() * r)), r * 0.62, 18, rnd, hue);
    }
  }

  for (const j of section.juts) {
    yield;
    addJutBranch(j, add, leaves, makeRandom(j.seed));   // see juts.js
    for (const c of chestsOn(j)) addChest(j, group, c);
  }

  yield* makeVines(section, add, group, makeRandom(Math.floor(section.to) + 5));   // in vines.js

  for (const l of section.ladders) {
    yield;
    const rail = (s) => {
      const points = [];
      for (let h = l.from - 26; h <= l.to + 40; h += 22) points.push(place(l.a + s * 0.155, trunkRadius(l.a, h) + 17, h));
      add(makeTube(points, 4.6, 4.6, points.length * 2, 8), postMaterial, true);
    };
    rail(-1);
    rail(1);
    for (const r of l.rungs) copy(rungShape, postMaterial, place(l.a, trunkRadius(l.a, r.h) + 18, r.h), l.a, (rnd() - 0.5) * 0.08);
  }

  for (const [shape, { material, list }] of copies) {
    const m = new THREE.InstancedMesh(shape, material, list.length);
    list.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }

  // Moss and small plants on the bark
  for (let i = 0; i < 9; i++) {
    const h = mix(section.from, section.to, rnd()), a = rnd() * 6.28;
    if (section.points.some((p) => Math.abs(p.h - h) < 60 && Math.cos(p.a - a) > 0.93)) continue;
    const out = new THREE.Vector3(Math.sin(a), 0.5, Math.cos(a));
    for (let k = 0; k < 3; k++) leaves.push({ p: place(a + spread() * 0.08, trunkRadius(a, h) + 4, h + spread() * 14), size: 20 + rnd() * 14, out, colour: new THREE.Color().setHSL(0.22, 0.45, 0.66) });
  }
  yield;
  const leafMesh = makeLeaves(leaves, true);
  group.add(leafMesh);
  yield;

  addCoinModels(section, group);
  addSnackModels(section, group);

  group.userData = { own, leafMesh };
  treeGroup.add(group);
  return group;
}

function addCoinModels(section, group) {
  for (const c of section.coins) {
    c.model = c.gem ? makeDiamond() : makeCoin(c.worth);
    c.model.position.copy(place(c.a, c.rad, c.h));
    c.model.rotation.y = c.a;
    group.add(c.model);
  }
}

// ---------- Chests ----------

// Everything is measured from the middle of the bottom, with the front towards z. The lid is a part of
// its own that turns around the hinge at the back, so that a chest can open.
const chestWood = new THREE.MeshStandardMaterial({ map: woodTexture, color: "#b9743c", roughness: 0.75 });
const chestGold = new THREE.MeshStandardMaterial({ color: "#f0b429", roughness: 0.32, metalness: 0.45, emissive: "#7a4600", emissiveIntensity: 0.4 });
const chestGlow = new THREE.MeshBasicMaterial({ color: "#ffd97a" });   // light from inside, when it is open
const chestDark = new THREE.MeshStandardMaterial({ color: "#3a2415", roughness: 0.9 });

// The rounded top of the lid: half a tube, "more" thicker than the wood
function lidShape(wide, more) {
  const s = new THREE.Shape(), deep = CHEST.deep / 2 + more, high = 13 + more;
  s.moveTo(-deep, 0);
  for (let i = 0; i <= 20; i++) s.lineTo(-Math.cos((i / 20) * Math.PI) * deep, 3 + Math.sin((i / 20) * Math.PI) * high);
  s.lineTo(deep, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -wide / 2);
  g.rotateY(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getY(i) + p.getZ(i)) / 60, p.getX(i) / 90);   // grain from side to side
  return g;
}

// A box with rounded edges. With "wall" it is open, with walls that thick
function chestBox(wide, high, deep, x, y, z, wall = 0) {
  const s = new THREE.Shape(), w = wide / 2 - 0.8, d = deep / 2 - 0.8;
  s.moveTo(-w, -d);
  s.lineTo(w, -d);
  s.lineTo(w, d);
  s.lineTo(-w, d);
  if (wall) s.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, j]) => new THREE.Vector2(i * (w - wall), j * (d - wall)))));
  const g = new THREE.ExtrudeGeometry(s, { depth: high - 1.6, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  g.translate(x, y + 0.8, z);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getY(i) + p.getZ(i)) / 60, p.getX(i) / 90);
  return g;
}

const chestParts = (() => {
  const { wide, deep, high } = CHEST, bands = [-17, 17];
  return {
    body: [
      [chestBox(wide, high, deep, 0, 2, 0, 3), chestWood],
      [new THREE.PlaneGeometry(wide - 6, deep - 6).rotateX(-Math.PI / 2).translate(0, 12, 0), chestGlow],
      [chestBox(wide + 2.4, 3.4, deep + 2.4, 0, 0, 0), chestDark],
      ...bands.flatMap((x) => [-1, 1].map((side) => [chestBox(6, high + 0.4, 2.6, x, 1.8, side * (deep / 2)), chestGold])),
      [chestBox(wide + 1.6, 3, deep + 1.6, 0, high - 1, 0, 4), chestGold],
    ],
    lid: [
      [lidShape(wide, 0), chestWood],
      ...bands.map((x) => [lidShape(5, 1.1).translate(x, 0, 0), chestGold]),
      [chestBox(10, 11, 3, 0, -6, deep / 2 + 1.6), chestGold],
      [new THREE.CylinderGeometry(1.7, 1.7, 1, 14).rotateX(Math.PI / 2).translate(0, 0.6, deep / 2 + 3), chestDark],
      [chestBox(1.6, 4, 1, 0, -4, deep / 2 + 2.9), chestDark],
    ],
  };
})();

function addChest(deck, group, box = deck.chest) {
  const chest = new THREE.Group(), lid = new THREE.Group();
  const part = (into) => ([shape, material]) => {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = true;
    into.add(m);
  };
  chestParts.body.forEach(part(chest));
  chestParts.lid.forEach(part(lid));
  lid.children.forEach((m) => { m.position.z = CHEST.deep / 2; });
  lid.position.set(0, CHEST.high + 2, -CHEST.deep / 2);
  chest.add(lid);
  chest.position.copy(place(box.a, box.rad, box.h = box.h || deck.h));
  chest.rotation.y = box.a;
  chest.scale.setScalar(box.size || 1);
  group.add(chest);
  box.model = { root: chest, lid };   // boosts.js opens it
}

function makePlatform(p, add, group) {
  const count = Math.round((Math.PI * 2) / PLANK_ANGLE), step = (Math.PI * 2) / count;
  const o = new THREE.Object3D(), colour = new THREE.Color(), rnd = makeRandom(p.seed);
  const centre = place(0, 0, p.h), angles = Array.from({ length: count }, (_, i) => p.gaps[0] + (i + 0.5) * step);
  for (const short of [false, true]) {
    const some = angles.filter((a) => gapNear(p, a) < GAP === short);
    const planks = new THREE.InstancedMesh(short ? shortPlank : plankShape, plankMaterial, some.length);
    some.forEach((a, i) => {
      o.position.set(centre.x, p.h + rnd() * 1.6 - 0.8, centre.z);
      o.rotation.set(0, a, 0);
      const size = 1 + rnd() * 0.05;
      o.scale.set(size * (step / PLANK_ANGLE), 1, size);
      o.updateMatrix();
      planks.setMatrixAt(i, o.matrix);
      planks.setColorAt(i, colour.setHSL(0.075 + rnd() * 0.02, 0.25, 0.68 + rnd() * 0.24));
    });
    planks.castShadow = planks.receiveShadow = true;
    group.add(planks);
  }

  // Two posts between each pair of gaps
  const up = new THREE.Vector3(0, 1, 0);
  for (const a of p.gaps.flatMap((g) => [g + 0.36, g + 0.88])) {
    const low = place(a, R - 8, p.h - 86), high = place(a, PLATFORM_RAD - 18, p.h - 10);
    const post = add(postShape, postMaterial);
    const along = high.clone().sub(low);
    post.position.copy(low).lerp(high, 0.5);
    post.scale.y = along.length() + 8;
    post.quaternion.setFromUnitVectors(up, along.normalize());
    for (const t of [0.8, 0.86]) {
      const rope = add(ropeShape, ropeMaterial);
      rope.position.copy(low).lerp(high, t);
      rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), along);
    }
  }

  for (const c of chestsOn(p)) addChest(p, group, c);

  if (p.top) {
    // The flag on the finish platform
    const pole = add(postShape, new THREE.MeshStandardMaterial({ color: "#f2ecdc" }));
    pole.scale.set(0.5, 180, 0.5);
    pole.position.copy(place(p.gaps[0] + 0.7, R + 45, p.h + 90));
    const flag = add(new THREE.BoxGeometry(70, 42, 2), new THREE.MeshStandardMaterial({ color: "#f2683c" }));
    flag.position.copy(place(p.gaps[0] + 0.7, R + 45, p.h + 158));
    flag.rotation.y = p.gaps[0] + 0.7;
    flag.translateX(36);
  }
}

function removeSectionModel(section) {
  treeGroup.remove(section.model);
  if (section.finish) race.tape = null;
  section.model.userData.own.forEach((g) => g.dispose());
  if (section.model.userData.leafMesh) section.model.userData.leafMesh.geometry.dispose();
  section.model.traverse((m) => { if (m.isInstancedMesh) m.dispose(); });
}

function updateTreeModel() {
  leafTime.value = view.time;
  updateSnacks();
  const big = coinTimes() > 1 ? 1.25 + Math.sin(view.time * 6) * 0.06 : 1;   // coins that count for two are larger
  for (const c of tree.coins) {
    if (!c.model) continue;
    if (c.taken) {
      // Fly up and shrink
      c.gone = (c.gone || 0) + 1 / 60;
      c.model.position.y += 3;
      c.model.rotation.y += 0.5;
      c.model.scale.setScalar(Math.max(0.01, 1 + c.gone * 2 - c.gone * 7 * c.gone));
      c.model.visible = c.gone < 0.5;
    } else {
      c.model.rotation.y = c.a + view.time * 2.2 + c.h * 0.02;
      if (c.pulled) c.model.position.copy(place(c.a, c.rad, c.h));
      c.model.position.y = c.h + Math.sin(view.time * 2.4 + c.h) * 2.5;
      c.model.scale.setScalar(c.gem ? 1 : big);
    }
  }
}
