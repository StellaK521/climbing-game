// The Gurth boots: snow boots with a soft, puffy upper, a band with letters, laces and a thick pale sole.
// The lower part moves with the foot and the shaft with the shin. They go over the climbing shoes, which keep their grip.

// How high the shaft is above the ankle. Up along it, the band with the letters goes from "band[0]" to "band[1]"
const BOOT_KINDS = { tall: { high: 24, band: [0.52, 0.82] }, low: { high: 11.5, band: [0.5, 0.93] } };
const bootWide = (up) => 7.6 + up * 0.055;   // how far the shaft is from the middle of the shin

const bootShell = heights([7, 3.4], [2, 2.2], [-3, -1.4], [-18, -1.9]);    // how high the smooth part around the foot goes
const bootTop = heights([2, 9], [-3, 5.4], [-7.5, 3], [-13, 1.5], [-18, 0.4]);
const BOOT_SOLE = -4.9;   // the top of the pale sole

// The words are on it three times, so that you can read them from every side
function bootPicture({ color, letters = "#ffffff", stripe = "#ffffff", cord }, { band }) {
  const wide = 1536, high = 512;
  return makeTexture(makeCanvas(wide, high, (g) => {
    const rnd = makeRandom(19);
    g.fillStyle = color;
    g.fillRect(0, 0, wide, high);
    for (let i = 0; i < 90; i++) {   // soft creases
      g.strokeStyle = rnd() < 0.5 ? "rgba(0,0,0,.10)" : "rgba(255,255,255,.10)";
      g.lineWidth = 3 + rnd() * 12;
      const x = rnd() * wide, y = rnd() * high;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 60, y + rnd() * 50 - 25, x + 90 + rnd() * 120, y + rnd() * 60 - 30);
      g.stroke();
    }
    const top = (1 - band[1]) * high, low = (1 - band[0]) * high, edge = (low - top) * 0.15;
    g.fillStyle = color;
    g.fillRect(0, top, wide, low - top);
    g.fillStyle = stripe;
    g.fillRect(0, top, wide, edge);
    g.fillRect(0, low - edge, wide, edge);
    g.fillStyle = letters;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const size = (low - top) * 0.72;
    g.font = `900 ${size}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`;
    for (const at of [0, 1 / 3, 2 / 3, 1]) g.fillText("GURTH BOOT", at * wide, (top + low) / 2 + size * 0.04, wide * 0.29);
    // The cord goes around the shaft a few times
    g.strokeStyle = cord;
    g.lineWidth = 9;
    g.shadowColor = "rgba(0,0,0,.45)";
    g.shadowBlur = 5;
    g.shadowOffsetY = 4;
    for (const [from, to] of [[0.96, 0.8], [0.8, 0.95]]) {
      g.beginPath();
      g.moveTo(0, from * high);
      g.bezierCurveTo(wide * 0.3, (from + 0.02) * high, wide * 0.7, (to - 0.02) * high, wide, to * high);
      g.stroke();
    }
  }));
}

// The colours of the lower part, with a straight line where the pale sole begins
let bootPaintMade = null;
function bootPaint() {
  if (bootPaintMade) return bootPaintMade;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
  m.customProgramCacheKey = () => "boot";
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = ("varying float vUp;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>\nvUp = position.y / ${SIZE.toFixed(4)};`);
    shader.fragmentShader = ("varying float vUp;\n" + shader.fragmentShader).replace("#include <color_fragment>", `#include <color_fragment>
      float blur = max(fwidth(vUp), 0.02);
      diffuseColor.rgb = mix(vec3(0.86, 0.74, 0.46), diffuseColor.rgb, smoothstep(-blur, blur, vUp - ${BOOT_SOLE.toFixed(2)}));
      diffuseColor.rgb = mix(vec3(0.012), diffuseColor.rgb, smoothstep(-blur, blur, vUp + 6.6));`);
  };
  return (bootPaintMade = m);
}

const bootsMade = {};
function makeBootParts(item) {
  if (bootsMade[item.id]) return bootsMade[item.id];
  const kind = BOOT_KINDS[item.kind], { high } = kind;
  const NYLON = new THREE.Color(item.color), SHELL = new THREE.Color(item.shell), METAL = new THREE.Color("#cfd4da"), CORD = new THREE.Color(item.cord);
  // Around the foot. Across is x, y is up from the ankle, and z runs from the heel to the toe, like the shoes in clothes.js
  const shape = (x, y, z) => {
    const under = y < BOOT_SOLE ? 0.35 : 0, side = soleDistance(x, z) - 1.5 - under + 0.02 * Math.max(y, 0) ** 2 * (z < -2 ? 1 : 0.15);
    const puff = y > bootShell(z) ? 0.25 : 0.5;
    return softMax(softMax(roundEdge(side - puff, y - bootTop(z) + 0.05 * (x - 0.4) ** 2, 3.4), -6.9 - y, 0.5), y - 7.5, 1);
  };
  const eyelets = [[-3, 0.2], [-7.4, -0.5], [-11.4, -0.9]], parts = [{ shape, a: [0.4, 0, 4], b: [0.4, -1, -15], ra: 10 }, { a: [0.4, 0, 0.3], b: [0.4, item.kind === "tall" ? 6 : 0.5, 0], ra: 7.3 }], cords = [];
  // The laces go from side to side over the top of the foot
  const onTop = (x, z) => Math.min(bootTop(z) - 0.05 * (x - 0.4) ** 2, bootTop(z) - 0.2) + 0.15;
  eyelets.forEach(([z, y], i) => {
    const next = eyelets[i + 1];
    if (next) for (const s of [-1, 1]) {
      const at = (t) => { const x = 0.4 + s * mix(4.8, -4.8, t), along = mix(z, next[0], t); return [x, onTop(x, along), along]; };
      for (let k = 0; k < 4; k++) cords.push({ a: at(k / 4), b: at((k + 1) / 4), ra: 0.42 });
    }
  });
  // Small metal rings that the laces go through
  const rings = eyelets.flatMap(([z]) => [-1, 1].map((s) => {
    let x = 0.4;
    while (Math.abs(x) < 9 && shape(x, bootShell(z) + 0.7, z) < 0.1) x += s * 0.1;
    return { a: [x, bootShell(z) + 0.7, z], ra: 0.75 };
  }));
  const foot = makeShape([...parts, ...cords, ...rings], {
    step: 0.5, blend: 0.5, scale: SIZE,
    ripple: (x, y, z) => { const seam = y - bootShell(z); return Math.abs(seam) < 0.6 ? 0.22 * (1 - Math.abs(seam) / 0.6) : seam > 0 ? Math.sin(y * 1.7 + z * 0.8) * 0.12 : 0; },
    paint: (x, y, z) => {
      if (cords.some((c) => { const t = clamp((z - c.a[2]) / (c.b[2] - c.a[2]), 0, 1); return z < -2 && Math.hypot(x - mix(c.a[0], c.b[0], t), y - mix(c.a[1], c.b[1], t)) < 0.62; })) return CORD;
      if (rings.some((r) => Math.hypot(x - r.a[0], y - r.a[1], z - r.a[2]) < 1.05)) return METAL;
      return y < bootShell(z) ? SHELL : NYLON;
    },
  });
  // The shaft: folds in the soft cloth, gathered at the top, and dark inside
  const AROUND = 40, UP_ROWS = Math.round(high * 1.3), pos = [], uv = [], index = [], rows = [];
  for (let j = 0; j <= UP_ROWS; j++) {
    const t = j / UP_ROWS, y = mix(-1, high, t);
    rows.push([y, t, (a) => bootWide(y) + Math.sin(y * 1.15 + Math.sin(a * 2) * 1.2) * 0.22 * (1 - t) + Math.sin(a * 13) * 0.3 * smooth((t - 0.88) / 0.12) - 1.1 * smooth((t - 0.93) / 0.07)]);
  }
  rows.push([high - 0.6, 1, () => bootWide(high) - 2.3], [high - 6, 1, () => bootWide(high) - 2.4]);
  rows.forEach(([y, t, wide], j) => {
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2, r = wide(a);
      pos.push(Math.sin(a) * r * SIZE, y * SIZE, Math.cos(a) * r * SIZE);
      uv.push(i / AROUND, t);
      if (i < AROUND && j < rows.length - 1) { const k = j * (AROUND + 1) + i, l = k + AROUND + 1; index.push(k, k + 1, l, k + 1, l + 1, l); }
    }
  });
  const shaft = new THREE.BufferGeometry();
  shaft.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  shaft.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  shaft.setIndex(index);
  shaft.computeVertexNormals();
  // A bow at the front, with the ends hanging down
  const front = -bootWide(high * 0.6) - 0.5, knot = high * (item.kind === "tall" ? 0.66 : 0.8), bow = [];
  for (const s of [-1, 1]) {
    bow.push([[0, 0, 0], [s * 2.4, 1.6, -1.2], [s * 4.4, 0.4, -1.4], [s * 3.4, -1.7, -1.3], [0, 0, -0.3]]);
    bow.push([[0, 0, 0], [s * 1.2, -1.6, -1.2], [s * 1.5, -4.4, -1], [s * 2.2, -6.8, -0.8]]);
  }
  const bows = bow.map((points) => makeTube(points.map(([x, y, z]) => new THREE.Vector3(x, y + knot, z + front).multiplyScalar(SIZE)), 0.42 * SIZE, 0.42 * SIZE, 14, 5));
  const cloth = new THREE.MeshStandardMaterial({ map: bootPicture(item, kind), roughness: 0.5 });
  return (bootsMade[item.id] = { foot, shaft, bows, high, paint: bootPaint(), cloth, cord: new THREE.MeshStandardMaterial({ color: item.cord, roughness: 0.8 }) });
}

// One boot in two parts. The left one is the mirror image of the right one
function makeBoot(item, left = false) {
  const { foot, shaft, bows, paint, cloth, cord, high } = makeBootParts(item);
  if (left && !foot.mirror) {
    foot.mirror = foot.clone().scale(-1, 1, 1);
    foot.mirror.index.array.reverse();
  }
  const low = new THREE.Mesh(left ? foot.mirror : foot, paint), upper = new THREE.Group();
  upper.add(new THREE.Mesh(shaft, cloth), ...bows.map((b) => new THREE.Mesh(b, cord)));
  for (const m of [low, ...upper.children]) m.castShadow = m.receiveShadow = true;
  return { low, upper, high };
}
// Both parts together, for the picture in the shop
function wholeBoot(item) {
  const { low, upper } = makeBoot(item), g = new THREE.Group();
  g.add(low, upper);
  return g;
}

// Lets the legs of long trousers hang over the boots, down to the foot. Answers whether they do. The shafts are not drawn then, so
// narrow trousers only get wider at the bottom
function hangOverBoots(geometry, starts, boots, wide = 1) {
  const p = geometry.attributes.position, was = geometry.userData.withoutBoots || (geometry.userData.withoutBoots = p.array.slice());
  p.array.set(was);
  let hem = 0;
  for (let i = 0; i < p.count; i++) hem = Math.min(hem, p.getY(i) / SIZE);
  const long = hem < -100;   // shorts stay as they are
  if (boots && long) {
    const top = -97, knee = starts.shinRight, foot = starts.footRight, FOLD = 26;   // the last bit of the leg gets shorter, so that the hem lies on the foot
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / SIZE;
      if (y > top + 22) continue;
      const s = p.getX(i) < 0 ? -1 : 1, t = clamp((y * SIZE - knee.y) / (foot.y - knee.y), 0, 1.3), ax = s * Math.abs(mix(knee.x, foot.x, t)), az = mix(knee.z, foot.z, t);
      const x = p.getX(i) - ax, z = p.getZ(i) - az, r = Math.hypot(x, z) || 1, least = (bootWide(0) + 1.3) * SIZE * wide;
      const k = 1 + (Math.max(0, least - r) * 0.94 * smooth((top + 22 - y) / 22)) / r;
      const end = mix(-107, -101.5, smooth((-z / r + 0.35) / 1.1)), down = clamp((hem + FOLD - y) / FOLD, 0, 1);   // higher at the front, over the laces
      p.setXYZ(i, ax + x * k, (y + (end - hem) * down * down) * SIZE, az + z * k);
    }
  }
  p.needsUpdate = true;
  return Boolean(boots && long);
}
