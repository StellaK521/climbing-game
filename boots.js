// The snow boots, in two kinds. "gurtiva" is a low, soft one with a zip, a mountain on its side and spikes under
// the sole, and the only kind in the shop now. "gurtha" is a higher one with a strap, a dial that pulls the laces tight, and two loops at the top.
// The lower part moves with the foot and the shaft with the shin. They go over the climbing shoes, which keep their grip.

const BOOT_WIDE = 7.4;   // room for the ankle, from the middle of the shin
// "spikes" is how far they come out under the sole. Seen from the side: "along" runs from the heel to the toe, and up from the ankle. "top" is how high the foot part is there.
const BOOT_KINDS = {
  gurtiva: { high: 12, round: 6.5, spikes: 3.1, top: heights([4, 8], [-1.5, 6.8], [-5, 4], [-9.5, 1.3], [-14.5, -1.2], [-18.6, -2.7]) },
  gurtha: { high: 17, round: 6.7, spikes: 0, top: heights([4, 8], [-2.5, 7], [-6, 4.2], [-9.7, 1.7], [-13.8, -0.7], [-18.6, -2.4]) },
};
const BOOT_FROM = -11, BOOT_LONG = 34, BOOT_LOW = -9, BOOT_TALL = 28;   // the part of the side view that is in the picture

// ---------- The picture on the sides ----------

// Both sides are drawn, because the letters have to be readable on each of them. "draw" gets a painter that works
// in the side view, with the toe on the right; on the other side everything but the letters is mirrored.
function bootPicture(draw) {
  const wide = 1024, high = Math.round((wide * BOOT_TALL) / BOOT_LONG), k = wide / BOOT_LONG;
  return makeTexture(makeCanvas(wide, high * 2, (g) => {
    for (const mirrored of [false, true]) {
      g.save();
      g.beginPath();
      g.rect(0, mirrored ? high : 0, wide, high);
      g.clip();
      g.translate(mirrored ? wide : 0, mirrored ? high : 0);
      g.scale(mirrored ? -k : k, -k);
      g.translate(-BOOT_FROM, -BOOT_LOW - BOOT_TALL);
      const area = (colour, points) => {
        g.fillStyle = colour;
        g.beginPath();
        points.forEach(([x, y, cx, cy]) => (cx === undefined ? g.lineTo(x, y) : g.quadraticCurveTo(cx, cy, x, y)));
        g.closePath();
        g.fill();
      };
      const line = (colour, thick, points) => {
        g.strokeStyle = colour;
        g.lineWidth = thick;
        g.lineCap = g.lineJoin = "round";
        g.beginPath();
        points.forEach(([x, y, cx, cy]) => (cx === undefined ? g.lineTo(x, y) : g.quadraticCurveTo(cx, cy, x, y)));
        g.stroke();
      };
      // The middle of the words, how high the letters are, how long the words, how they are turned, and how much they lean
      const words = (text, colour, [x, y, size, long, turn = 0, lean = 0]) => {
        g.save();
        g.translate(x, y);
        g.scale(mirrored ? -1 : 1, 1);
        g.rotate(mirrored ? -turn : turn);
        g.transform(1, 0, lean, 1, 0, 0);
        g.scale(1, -1);
        g.fillStyle = colour;
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        g.font = "900 100px Arial, 'Roboto Condensed', sans-serif";
        const m = g.measureText(text), letter = 72;
        g.scale(long / m.width, size / letter);
        g.fillText(text, 0, letter / 2);
        g.restore();
      };
      // A fine weave, so that the cloth does not look like plastic
      const weave = (colour) => {
        area(colour, [[-20, -20], [40, -20], [40, 40], [-20, 40]]);
        g.lineWidth = 0.07;
        for (let i = -30; i < 60; i += 0.32) for (const s of [-1, 1]) {
          g.strokeStyle = s < 0 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.22)";
          g.beginPath();
          g.moveTo(i, -12);
          g.lineTo(i + s * 32, 22);
          g.stroke();
        }
      };
      draw({ g, area, line, words, weave });
      g.restore();
    }
  }));
}

const BOOT_PICTURES = {
  // The boot is black, unless the item says otherwise: "cloth", "rubber" around the heel, "band" at the top, and "seams"
  gurtiva: ({ accent, letters, cloth = "#101013", rubber = "#26262a", band = "#1a1a1e", seams = "#3c3c42" }) => ({ area, line, words, weave }) => {
    weave(cloth);
    // The rubber around the heel, up to the ankle, and the coloured rubber at the toe
    area(rubber, [[-12, -9], [9, -9], [7.5, -4.6], [2, -2.6, 5, -4.4], [-3.4, 1.4, -1, -0.4], [-7, 4.4, -6, 3.6], [-12, 4.4]]);
    line(seams, 0.14, [[9, -5], [7.5, -4.6], [2, -2.6, 5, -4.4], [-3.4, 1.4, -1, -0.4], [-7, 4.4, -6, 3.6], [-9, 4.4]]);
    area(accent, [[2.6, -6.4], [3.4, -4.4], [8, -3.6, 5, -3.6], [14, -2.3, 11, -3.3], [17, -0.8, 15.6, -1.9], [24, -0.4], [24, -6.4]]);
    line("rgba(0,0,0,.4)", 0.16, [[2.6, -6.4], [3.4, -4.4], [8, -3.6, 5, -3.6], [14, -2.3, 11, -3.3], [17, -0.8, 15.6, -1.9], [24, -0.4]]);
    area(accent, [[-7.4, 1.9], [-4.4, -0.9, -5, 1], [-7.2, -0.3, -6, -0.9]]);
    area("#17171a", [[-12, -9], [24, -9], [24, -6.1], [-12, -6.1]]);   // the sole
    words("LA GURTIVA", letters, [-2.2, -3.2, 1.35, 8.6, -0.4]);
    // The sun, and the mountains in front of it
    const sun = Array.from({ length: 40 }, (_, i) => [2.2 + Math.cos(i * 0.157) * 2.1, 4.1 + Math.sin(i * 0.157) * 2.1]);
    area(letters, sun);
    const ridge = [[-3.2, 2.9], [-2.4, 4], [-2, 3.5], [-1.2, 6.4], [-0.7, 4.5], [0.3, 4.9]], over = [[0.3, 4.9], [1, 4], [1.6, 5], [2.1, 4.4], [2.7, 5.4], [3.2, 3], [3.7, 2.4]];
    const down = [[3.7, 2.4], [4.4, 2.5], [4.8, 1.2], [5.4, 2], [6.2, 0.3], [6.8, 1.3], [7.6, 0], [8.2, 0.9], [9.2, -0.9], [9.8, 0], [10.8, -1.3], [11.4, -0.5], [12.4, -1.6], [14, -1.7]];
    line(letters, 0.42, ridge);
    line(cloth, 0.42, over);
    line(letters, 0.42, down);
    // The band at the top
    area(band, [[-20, 8.6], [40, 8.6], [40, 40], [-20, 40]]);
    line(seams, 0.12, [[-20, 8.6], [40, 8.6]]);
    words("LA GURTIVA", letters, [0, 10.2, 1.7, 10.6]);
  },
  gurtha: ({ accent, letters, stripes = accent }) => ({ g, area, line, words, weave }) => {
    weave("#1b1b1f");
    // The coloured shell: around the ankle, along the side, and down to the sole
    area(accent, [[-12, -9], [-12, 9.6], [-3, 9.6], [-1.5, 6.6], [3, 5.8], [4.4, 3.6], [6.6, 1.4], [10, -0.8], [14.4, -2.9], [13, -5], [8, -7]]);
    // A window in it at the ankle, and the dark side with the word
    area("#1f1f24", [[-5.4, 3.4], [-4.2, 6.2], [-0.6, 5.6], [1.6, 2.4], [-1, 0.6], [-3.6, 0.8]]);
    area("#19191d", [[-9.4, -6], [-3.4, -0.6, -6, -3], [2, 0.3, -1, 0.6], [8, -1.8, 5, -0.2], [13.4, -4.4, 11, -3.2], [12, -9], [-9.4, -9]]);
    line("rgba(0,0,0,.45)", 0.14, [[-9.4, -6], [-3.4, -0.6, -6, -3], [2, 0.3, -1, 0.6], [8, -1.8, 5, -0.2], [13.4, -4.4, 11, -3.2]]);
    // Slanted stripes at the heel
    for (let i = 0; i < 5; i++) area(stripes, [[-7 + i * 1.25, -5.9], [-6.3 + i * 1.25, -5.9], [-8.2 + i * 1.32, -3.1 + i * 0.36], [-8.8 + i * 1.32, -3.4 + i * 0.36]]);
    // The black toe
    area("#121215", [[11, -9], [11.4, -4.4], [14.6, -2.6, 12.6, -3], [16, -1, 15.4, -1.8], [17, 4], [26, 4], [26, -9]]);
    line("#2f2f35", 0.14, [[11, -6], [11.4, -4.4], [14.6, -2.6, 12.6, -3], [16, -1, 15.4, -1.8]]);
    words("GURTHA", letters, [5.9, -3.1, 2.6, 11.6, -0.13, 0.12]);
    area("#0f0f12", [[-12, -9], [26, -9], [26, -5.9], [-12, -5.9]]);   // the sole, with grip
    for (let x = -10; x < 20; x += 1.3) line("#2c2c32", 0.2, [[x, -6.9], [x + 0.6, -6.2]]);
    // The stretchy cuff
    area("#1b1b1f", [[-20, 9.6], [40, 9.6], [40, 11.4], [-20, 11.4]]);
    area("#2b2b30", [[-20, 11.4], [40, 11.4], [40, 40], [-20, 40]]);
    for (let y = 11.6; y < 18; y += 0.36) line("rgba(0,0,0,.28)", 0.1, [[-20, y], [40, y]]);
  },
};

function bootPaint(item) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62 }), art = { value: bootPicture(BOOT_PICTURES[item.kind](item)) };
  m.customProgramCacheKey = () => "boot";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.art = art;
    shader.vertexShader = ("varying vec3 vAt;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>\nvAt = position / ${SIZE.toFixed(4)};`);
    shader.fragmentShader = ("varying vec3 vAt;\nuniform sampler2D art;\n" + shader.fragmentShader).replace("#include <color_fragment>", `#include <color_fragment>
      vec2 spot = clamp(vec2((-vAt.z - ${BOOT_FROM.toFixed(1)}) / ${BOOT_LONG.toFixed(1)}, (vAt.y - ${BOOT_LOW.toFixed(1)}) / ${BOOT_TALL.toFixed(1)}), 0.004, 0.996);
      vec2 slopeX = dFdx(spot), slopeY = dFdy(spot);
      // The upper half of the picture is for the right side, and the lower half for the left one
      diffuseColor.rgb = vAt.x > 0.0 ? textureGrad(art, vec2(spot.x, 0.5 + spot.y * 0.5), slopeX * vec2(1.0, 0.5), slopeY * vec2(1.0, 0.5)).rgb
        : textureGrad(art, vec2(1.0 - spot.x, spot.y * 0.5), slopeX * vec2(-1.0, 0.5), slopeY * vec2(-1.0, 0.5)).rgb;`);
  };
  return m;
}

// ---------- The shapes ----------

// Flat steel, cut out in the side view
function cutSteel(points, across, thick = 0.45) {
  const s = new THREE.Shape(points.map(([along, up]) => new THREE.Vector2(along, up)));
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1 }).translate(0, 0, across - thick / 2).rotateY(Math.PI / 2).scale(SIZE, SIZE, SIZE);
}
const bootBox = (wide, high, long, x, y, z) => new THREE.BoxGeometry(wide, high, long).translate(x, y, z).scale(SIZE, SIZE, SIZE);

// The spikes under the low boots: claws below the toes, two points in front, and claws below the heel
const CLAWS = {
  back: [[10.2, -6.7], [11.6, -6.7], [11.9, -8], [11.1, -7.9], [10.4, -8.5], [9.6, -8.7], [8.7, -9.9], [9.2, -8.2], [10, -7.7]],
  middle: [[12.6, -6.7], [15.2, -6.7], [15, -7.6], [15.9, -8.4], [16.4, -9.9], [15.2, -9.1], [14.7, -9.5], [14, -8.8], [12.6, -9.4], [11.9, -10.3], [12.4, -8.4]],
  front: [[15.4, -6.7], [19.4, -6.7], [20.9, -7.4], [22.3, -9.7], [21.2, -9], [20.8, -9.3], [20.2, -8.6], [19.7, -8.9], [19.1, -8.1], [17.6, -8], [15.4, -7.6]],
  heel: [[-6.6, -6.7], [-3.4, -6.7], [-3.7, -7.8], [-5, -7.6], [-6.3, -8.6], [-7.4, -10.2], [-7.1, -8.2]],
  arch: [[-3.6, -6.7], [0.2, -6.7], [0.2, -9.4], [-0.5, -7.7], [-3.6, -7.3]],
};
function makeSpikes() {
  const parts = [];
  for (const s of [-1, 1]) {
    for (const [name, wide] of [["back", 4], ["middle", 3.9], ["front", 1.9]]) parts.push(cutSteel(CLAWS[name], 0.3 + s * wide));
    for (const name of ["heel", "arch"]) parts.push(cutSteel(CLAWS[name], 0.4 + s * 2.6));
  }
  for (const [along, wide] of [[11, 8.4], [14, 8.2], [17.4, 4.6], [-5, 5.8], [-0.4, 5.8]]) parts.push(bootBox(wide, 0.5, 1.3, 0.35, -7, -along));
  return parts;
}

const bootsMade = {}, bootShapes = {};
function getBootShapes(name) {
  if (bootShapes[name]) return bootShapes[name];
  const { high, round, top } = BOOT_KINDS[name];
  // Around the foot. Across is x, y is up from the ankle, and z runs from the heel to the toe, like the shoes in clothes.js
  const shape = (x, y, z) => {
    const sole = y < -6 ? 0.35 : 0, side = soleDistance(x, z) - 1.2 - sole + 0.022 * Math.max(y + 1, 0) ** 2 * (z < -2 ? 1 : 0.2);
    return softMax(softMax(roundEdge(side, y - top(z) + 0.05 * (x - 0.4) ** 2, 3.6), -6.9 - y, 0.5), y - 7.5, 1);
  };
  const foot = makeShape([{ shape, a: [0.4, 0, 4], b: [0.4, -1, -15], ra: 10 }, { a: [0.4, 0, 0.3], b: [0.4, 1.2, 0], ra: 6.7 }], { step: 0.5, blend: 0.6, scale: SIZE });
  // The shaft, and its dark inside
  const AROUND = 40, UP_ROWS = Math.round(high * 1.4), rows = [];
  for (let j = 0; j <= UP_ROWS; j++) {
    const y = mix(-1, high, j / UP_ROWS), band = name === "gurtiva" ? (y > 8.6 ? 0.22 : 0) : y > 11.4 ? 0.2 : y > 9.6 ? -0.25 : 0;
    rows.push([y, round + band + 0.06 * Math.max(0, y - 2) + Math.sin(y * 1.3) * 0.08]);
  }
  const edge = rows[UP_ROWS][1], inside = [[high, edge], [high + 0.15, edge - 0.35], [high - 0.4, edge - 0.8], [high - 3, edge - 1], [high - 3.2, 0.1]];
  const turned = (rows) => {
    const pos = [], index = [];
    rows.forEach(([y, r], j) => {
      for (let i = 0; i <= AROUND; i++) {
        const a = (i / AROUND) * Math.PI * 2;
        pos.push(Math.sin(a) * r * SIZE, y * SIZE, (Math.cos(a) * r * 1.06 + 0.3) * SIZE);
        if (i < AROUND && j < rows.length - 1) { const k = j * (AROUND + 1) + i, l = k + AROUND + 1; index.push(k, k + 1, l, k + 1, l + 1, l); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const front = (y) => 0.3 - (round + 0.06 * Math.max(0, y - 2)) * 1.06;   // the front of the shaft
  return (bootShapes[name] = { foot, shaft: turned(rows), lining: turned(inside), front, top });
}

// Everything on a boot besides the cloth: [shape, material], for the foot and for the shaft
function bootDetails(item, { front, top, lining }) {
  const paint = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...more });
  const dark = paint("#141417"), steel = paint("#c9ced4", { roughness: 0.28, metalness: 0.75 });
  if (item.kind === "gurtiva") {
    const black = paint("#1d1d20", { roughness: 0.38, metalness: 0.45 }), zip = [[lining, dark]];
    // A zip down the front, with a small metal puller
    for (let y = 2.2; y < 11.6; y += 0.62) zip.push([bootBox(1.8, 0.66, 0.5, 0, y, front(y) - 0.02), dark], [bootBox(0.8, 0.32, 0.5, 0, y, front(y) - 0.22), steel]);
    zip.push([bootBox(0.9, 1.5, 0.5, 0, 11.3, front(11) - 0.5), steel], [bootBox(0.6, 2, 0.25, 0, 10, front(10) - 0.75), steel]);
    return { low: makeSpikes().map((g) => [g, black]), upper: zip };
  }
  const accent = paint(item.accent), low = [], upper = [[lining, dark]];
  // The laces go from hook to hook over the tongue, up to the dial
  const cord = (points) => makeTube(points.map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(SIZE)), 0.2 * SIZE, 0.2 * SIZE, 12, 5);
  const hooks = [-7.2, -9.4, -11.6, -13.6], over = (x, z) => top(z) - 0.05 * (x - 0.4) ** 2 + 0.25;
  hooks.forEach((z, i) => {
    for (const s of [-1, 1]) {
      const x = 0.4 + s * 3, next = hooks[i + 1];
      low.push([bootBox(1.2, 0.7, 0.9, x, over(x, z), z), dark]);
      if (next) low.push([cord([[x, over(x, z) + 0.2, z], [0.4, over(0.4, (z + next) / 2) + 0.35, (z + next) / 2], [0.8 - x, over(x, next) + 0.2, next]]), dark]);
    }
  });
  const dialAt = (wide, high, up) => new THREE.CylinderGeometry(wide, wide * 1.08, high, 22).translate(0, up, 0).rotateX(-0.75).translate(0.4, 4.6, -6.6).scale(SIZE, SIZE, SIZE);
  const dial = dialAt(1.9, 1.5, 0.6), button = dialAt(1.15, 0.3, 1.45);
  low.push([dial, dark], [button, accent]);
  for (const [x, z] of [[-2, -14.6], [2.6, -14.2], [-2.6, -9.6], [3.4, -9], [-1.8, 3.6], [2.6, 3.6]]) low.push([new THREE.CylinderGeometry(0.42, 0.3, 1, 8).translate(x, -7.3, z).scale(SIZE, SIZE, SIZE), steel]);
  // The strap around the ankle, with a coloured end, and the two loops to pull it on
  const strap = new THREE.CylinderGeometry(7.25, 7.15, 2.7, 40, 1, true).scale(1, 1, 1.07).rotateX(0.16).translate(0, 7.9, 0.2).scale(SIZE, SIZE, SIZE);
  upper.push([strap, paint("#18181b", { side: THREE.DoubleSide, roughness: 0.8 })]);
  for (const s of [-1, 1]) upper.push([new THREE.CylinderGeometry(7.42, 7.32, 1.7, 14, 1, true, Math.PI + s * 0.62 - 0.3, 0.6).scale(1, 1, 1.07).rotateX(0.16).translate(0, 7.9, 0.2).scale(SIZE, SIZE, SIZE), accent]);
  const arch = new THREE.Shape();
  arch.moveTo(-0.75, 0).lineTo(-0.75, 5.4).absarc(0, 5.4, 0.75, Math.PI, 0, true).lineTo(0.75, 0).lineTo(0.4, 0).lineTo(0.4, 5.4).absarc(0, 5.4, 0.4, 0, Math.PI, false).lineTo(-0.4, 0);
  const loop = (z) => new THREE.ExtrudeGeometry(arch, { depth: 1.9, bevelEnabled: false, curveSegments: 8 }).translate(0, 15.4, z - 0.95).scale(SIZE, SIZE, SIZE);
  upper.push([loop(6.6), paint("#26262b", { roughness: 0.8 })], [loop(-6), accent]);
  return { low, upper };
}

function makeBootParts(item) {
  if (bootsMade[item.id]) return bootsMade[item.id];
  const shapes = getBootShapes(item.kind);
  return (bootsMade[item.id] = { ...shapes, ...bootDetails(item, shapes), paint: bootPaint(item) });
}

// One boot in two parts. The left one is the mirror image of the right one
function makeBoot(item, left = false) {
  const made = makeBootParts(item), low = new THREE.Group(), upper = new THREE.Group();
  const mirror = (g) => {
    if (!left) return g;
    if (!g.userData.mirror) {
      const m = g.clone().scale(-1, 1, 1);
      if (!m.index) m.setIndex([...Array(m.attributes.position.count).keys()]);
      m.index.array.reverse();   // so that its outside stays outside
      g.userData.mirror = m;
    }
    return g.userData.mirror;
  };
  low.add(...[[made.foot, made.paint], ...made.low].map(([g, m]) => new THREE.Mesh(mirror(g), m)));
  upper.add(...[[made.shaft, made.paint], ...made.upper].map(([g, m]) => new THREE.Mesh(mirror(g), m)));
  for (const m of [...low.children, ...upper.children]) m.castShadow = m.receiveShadow = true;
  return { low, upper };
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
      const x = p.getX(i) - ax, z = p.getZ(i) - az, r = Math.hypot(x, z) || 1, least = (BOOT_WIDE + 1.3) * SIZE * wide;
      const k = 1 + (Math.max(0, least - r) * 0.94 * smooth((top + 22 - y) / 22)) / r;
      const end = mix(-107, -101.5, smooth((-z / r + 0.35) / 1.1)), down = clamp((hem + FOLD - y) / FOLD, 0, 1);   // higher at the front, over the laces
      p.setXYZ(i, ax + x * k, (y + (end - hem) * down * down) * SIZE, az + z * k);
    }
  }
  p.needsUpdate = true;
  return Boolean(boots && long);
}
