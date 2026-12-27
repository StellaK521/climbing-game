// The vines on the tree: brown stems that twist around each other, with leaves, curly tendrils
// and knots to grab. Where they grow and where the knots are is planned in tree.js.

// ---------- Stems ----------

const vineBarkTexture = makeTexture(makeCanvas(256, 512, (g, w, h = 512) => {
  const rnd = makeRandom(41);
  g.fillStyle = "#b98d63";
  g.fillRect(0, 0, 256, h);
  // Long strips of bark that run along the stem. Every line ends where it began, so the picture repeats
  for (let i = 0; i < 190; i++) {
    const x = rnd() * 256, sway = 3 + rnd() * 7, turn = rnd() * 6.28, wide = 1 + rnd() * 5, kind = rnd();
    g.strokeStyle = kind < 0.45 ? `rgba(74,42,22,${0.2 + rnd() * 0.4})` : kind < 0.85 ? `rgba(232,192,144,${0.15 + rnd() * 0.3})` : `rgba(126,140,62,${0.15 + rnd() * 0.25})`;
    g.lineWidth = wide;
    for (const side of [-256, 0, 256]) {
      g.beginPath();
      for (let y = 0; y <= h; y += 16) g.lineTo(x + side + Math.sin((y / h) * 6.283 + turn) * sway, y);
      g.stroke();
    }
  }
}), true);
vineBarkTexture.repeat.set(8, 4.2);   // makeTube stretches its pictures for big branches, and stems are thin
const vineStemMaterial = catchShadow(new THREE.MeshStandardMaterial({ map: vineBarkTexture, bumpMap: vineBarkTexture, bumpScale: 2.2, color: "#ffe2bd", vertexColors: true, roughness: 0.9 }));
const youngStemMaterial = catchShadow(new THREE.MeshStandardMaterial({ color: "#8fae45", roughness: 0.7 }));

// The stems of one vine: how thick, how far from the middle, how fast they twist, and where they start
const VINE_STEMS = [
  { thick: 5, off: 5.6, twist: 0.042, start: 0 },
  { thick: 3.9, off: 6.4, twist: 0.042, start: 2.9 },
  { thick: 2.5, off: 9.5, twist: 0.029, start: 4.2 },
  { thick: 1.15, off: 10.5, twist: -0.06, start: 1, young: true },   // a green one that winds around the others
];
const VINE_STEP = 13;

// The bark under a vine, without the small bumps
function vineBed(a, h) {
  let sum = 0;
  for (const da of [-0.05, 0, 0.05]) for (const dh of [-18, 0, 18]) sum += trunkRadius(a + da, h + dh);
  return Math.max(sum / 9, trunkRadius(a, h) - 2);
}

// How much a vine leans to the side at this height
const vineLean = (angle, h) => Math.atan2((angle(h + 4) - angle(h - 4)) * R, 8);

// A place on or beside a vine: "across" from its middle, "out" from the bark
function besideVine(angle, h, across, out) {
  const lean = vineLean(angle, h), a = angle(h) + (across * Math.cos(lean)) / R, y = h - across * Math.sin(lean);
  return place(a, vineBed(angle(h), h) + out, y);
}

// ---------- A knot to grab ----------

// Two turns of thick, pale stem around the vine
const vineKnot = (() => {
  const parts = [{ a: [0, -9, 0], b: [0, 9, 0], ra: 7 }];
  for (const [y, tilt, ra] of [[-5.4, 0.28, 4], [4.6, -0.22, 4.5]]) {
    const at = (i) => { const t = (i / 10) * Math.PI * 2; return [Math.sin(t) * 11, y + Math.sin(t) * 11 * tilt, Math.cos(t) * 7]; };
    for (let i = 0; i < 10; i++) parts.push({ a: at(i), b: at(i + 1), ra });
  }
  return makeShape(parts, {
    step: 1.4, blend: 1.6, paint: holdPaint("#e8bd84", "#87572f", 0.6),
    ripple: (x, y, z) => Math.sin(Math.atan2(x, z) * 2 + y * 2.6) * 0.22,
  });
})();
const vineKnotMaterial = catchShadow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));

// ---------- Leaves ----------

// A leaf hangs down from its stalk, is 1 long, and faces z. "wide" gives half its width, from 0 at the
// top to 1 at the tip. The two halves fold up a little and the tip bends out.
const LEAF_STALK = 0.3;
function makeLeafShape(wide, lobe, rows = 9) {
  const pos = [], uv = [], index = [], across = [-1, -0.5, 0, 0.5, 1];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, w = wide(t);
    across.forEach((s) => {
      const x = s * w, y = -LEAF_STALK - t + lobe * Math.abs(s) * Math.pow(1 - t, 3);   // the top corners reach up beside the stalk
      pos.push(x, y, Math.abs(x) * 0.3 - x * x * 0.35 + Math.sin(t * 2.4) * 0.13 - t * t * 0.16);
      uv.push(0.5 + x * 0.9, 1 - (-LEAF_STALK - y + 0.25) / 1.3);
    });
    if (j < rows) for (let i = 0; i < 4; i++) {
      const k = j * 5 + i, l = k + 5;
      index.push(k, l, k + 1, k + 1, l, l + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const heartLeaf = makeLeafShape((t) => 0.47 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.9 + 0.1), 0.62)), 0.85) * (1 - t * 0.15), 0.22);
const splitLeaf = makeLeafShape((t) => 0.54 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.88 + 0.12), 0.72)), 0.6), 0.22, 10);

// Paints a leaf with pale veins. The picture shows the same place as the shape above.
const LEAF_TOP = (0.25 / 1.3) * 512, leafDown = (t) => LEAF_TOP + (t / 1.3) * 512;
function leafPicture(seed, split) {
  return makeTexture(makeCanvas(512, 512, (g) => {
    const rnd = makeRandom(seed);
    const light = g.createLinearGradient(0, 0, 512, 0);
    light.addColorStop(0, split ? "#3f7f2c" : "#5f9a30");
    light.addColorStop(0.5, split ? "#62a03a" : "#86bf45");
    light.addColorStop(1, split ? "#478a2f" : "#6ba636");
    g.fillStyle = light;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(40,90,20,.07)" : "rgba(210,240,130,.07)";
      g.beginPath();
      g.arc(rnd() * 512, rnd() * 512, 4 + rnd() * 16, 0, 6.3);
      g.fill();
    }
    const vein = (s, t, reach, drop, wide, colour) => {
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(256, leafDown(t));
      g.quadraticCurveTo(256 + s * reach * 0.55, leafDown(t + drop * 0.15), 256 + s * reach, leafDown(t + drop));
      g.stroke();
    };
    g.lineCap = "round";
    for (const s of [-1, 1]) for (const [t, reach, drop] of [[0.02, 215, -0.1], [0.05, 240, 0.12], [0.2, 235, 0.2], [0.36, 215, 0.22], [0.52, 180, 0.22], [0.68, 130, 0.2]]) {
      vein(s, t + 0.014, reach, drop, 13, "rgba(44,92,26,.28)");
      vein(s, t, reach, drop, 6.5, "#d3e896");
    }
    g.strokeStyle = "#dcedA6";
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(256, leafDown(0));
    g.lineTo(256, leafDown(0.98));
    g.stroke();
    if (!split) return;
    // Cuts from the edge towards the middle, and a few small holes beside it
    g.globalCompositeOperation = "destination-out";
    for (const s of [-1, 1]) for (const [t, from, open] of [[0.1, 105, 24], [0.26, 80, 28], [0.42, 70, 27], [0.57, 54, 22], [0.71, 38, 16]]) {
      const x = 256 + s * from, y = leafDown(t + 0.06);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(256 + s * (from + 60), y - open * 0.7, 256 + s * 290, y + 40 - open);
      g.lineTo(256 + s * 290, y + 40 + open * 1.3);
      g.quadraticCurveTo(256 + s * (from + 50), y + open * 0.8, x, y);
      g.fill();
    }
    for (const s of [-1, 1]) for (const t of [0.17, 0.33, 0.48]) {
      g.beginPath();
      g.ellipse(256 + s * 42, leafDown(t), 15, 7, s * 0.4, 0, 6.3);
      g.fill();
    }
  }));
}
const heartLeafMaterial = catchShadow(new THREE.MeshStandardMaterial({ map: leafPicture(52), roughness: 0.55, side: THREE.DoubleSide }));
const splitLeafMaterial = catchShadow(new THREE.MeshStandardMaterial({ map: leafPicture(53, true), alphaTest: 0.5, roughness: 0.5, side: THREE.DoubleSide }));
const leafStalk = makeTube([[0, 0, 0], [0, -0.1, 0.07], [0, -0.22, 0.07], [0, -LEAF_STALK - 0.04, 0.01]].map((p) => new THREE.Vector3(...p)), 0.026, 0.02, 4, 5);

// ---------- Tendrils ----------

// Thin green shoots that hang down and end in a curl. makeTube works in whole units, so these are full size.
const TENDRILS = [[34, 7, 1], [52, 9, -1], [24, 6, -1]].map(([long, curl, side], n) => {
  const points = [];
  for (let i = 0; i <= 6; i++) points.push(new THREE.Vector3(Math.sin(i * 0.9 + n) * 2.4 * side - Math.sin(n) * 2.4 * side, (-long * i) / 6, 5 * Math.sin((i / 6) * 2)));
  const end = points[6];
  for (let i = 1; i <= 15; i++) {
    const t = (i / 15) * Math.PI * 3.4, r = curl * (1 - i / 19);
    points.push(new THREE.Vector3(end.x + side * (curl - Math.cos(t) * r), end.y - Math.sin(t) * r, end.z + i * 0.25));
  }
  return makeTube(points, 1.25, 0.6, 46, 5);
});

// ---------- All vines of one part of the tree ----------

function* makeVines(section, add, group, rnd) {
  const lots = new Map(), o = new THREE.Object3D(), shade = new THREE.Color();
  o.rotation.order = "YXZ";
  const spread = () => rnd() * 2 - 1;
  function put(shape, material, p, turn, size, colour) {
    if (!lots.has(shape)) lots.set(shape, { material, list: [] });
    o.position.copy(p);
    o.rotation.set(turn[0], turn[1], turn[2]);
    o.scale.setScalar(size);
    o.updateMatrix();
    lots.get(shape).list.push([o.matrix.clone(), colour]);
  }
  const holds = section.points.filter((p) => p.kind !== "platform");
  const onHold = (a, h, room) => holds.some((p) => Math.hypot(turnBetween(p.a, a) * R, p.h - h) < room + p.r);

  // A leaf beside the stem. side is -1 or 1, and it hangs more or less down.
  function leaf(angle, h, side, size, split) {
    const lean = vineLean(angle, h), swing = side * (0.55 + rnd() * 0.75) - lean * 0.35;
    const p = besideVine(angle, h, side * 4, 9 + rnd() * 3), a = angle(h);
    const down = size * (LEAF_STALK + 0.5);   // its middle, which must not cover a hold
    if (onHold(a + (side * 4 + Math.sin(swing) * down) / R, h - Math.cos(swing) * down, size * (split ? 0.5 : 0.42))) return;
    const turn = [-0.12 - rnd() * 0.35, a + Math.sin(swing) * 0.25 + spread() * 0.25, swing];
    const dark = rnd() < 0.4;
    shade.setHSL(0.25 + rnd() * 0.05, 0.35, dark ? 0.5 + rnd() * 0.12 : 0.8 + rnd() * 0.15);
    put(split ? splitLeaf : heartLeaf, split ? splitLeafMaterial : heartLeafMaterial, p, turn, size, shade.clone());
    put(leafStalk, youngStemMaterial, p, turn, size);
  }

  const vines = [{ angle: vinePlace, from: section.from - 6, to: section.to + 14 }, ...section.vines.map((v) => ({ angle: v.swing, from: v.from, to: v.to, hangs: true }))];
  for (const v of vines) {
    for (const [n, s] of VINE_STEMS.entries()) {
      yield;
      const points = [], from = v.from + (v.hangs ? n * 13 : 0);
      for (let h = from; ; h += VINE_STEP) {
        const y = Math.min(h, v.to), t = y * s.twist + s.start;
        const inBark = v.hangs ? smooth((y - v.to + 40) / 40) * 16 : 0;   // hanging vines grow out of the bark
        points.push(besideVine(v.angle, y, Math.cos(t) * s.off + (v.hangs ? 0 : Math.sin(y * 0.017 + n * 2) * n * 1.6), 7 + Math.sin(t) * s.off * 0.55 - inBark));
        if (y === v.to) break;
      }
      add(makeTube(points, s.thick, s.thick, Math.round(points.length * 1.4), s.young ? 5 : 8, v.hangs ? -s.thick * 0.75 : 0), s.young ? youngStemMaterial : vineStemMaterial, true);
    }

    let side = 1;
    for (let h = v.from + 8; h < v.to - 12; h += 12 + rnd() * 9) {
      yield;
      leaf(v.angle, h, side, 19 + rnd() * 12);
      if (rnd() < 0.6) leaf(v.angle, h + 5, side, 15 + rnd() * 8);
      side = -side;
    }
    for (let h = v.from + 60 + rnd() * 120; h < v.to - 30; h += 130 + rnd() * 150) leaf(v.angle, h, rnd() < 0.5 ? -1 : 1, 36 + rnd() * 9, true);
    for (let h = v.from + 30 + rnd() * 40; h < v.to - 20; h += 45 + rnd() * 60) {
      const s = rnd() < 0.5 ? -1 : 1, a = v.angle(h);
      if (!onHold(a + (s * 10) / R, h - 28, 12)) put(TENDRILS[Math.floor(rnd() * 3)], youngStemMaterial, besideVine(v.angle, h, s * 7, 9), [0, a, s * (0.1 + rnd() * 0.25)], 0.85 + rnd() * 0.4);
    }
  }

  yield;
  // The knots, straight across the stem they are on
  for (const p of section.points) {
    if (p.kind !== "vine") continue;
    const own = section.vines.find((v) => p.h > v.from && p.h < v.to && Math.abs(turnBetween(v.swing(p.h), p.a)) < 0.01);
    put(vineKnot, vineKnotMaterial, place(p.a, trunkRadius(p.a, p.h) + 5, p.h), [0, p.a, -vineLean(own ? own.swing : vinePlace, p.h) + Math.sin(p.turn) * 0.12], 1);
  }

  yield;
  for (const [shape, { material, list }] of lots) {
    const m = new THREE.InstancedMesh(shape, material, list.length);
    list.forEach(([matrix, colour], i) => { m.setMatrixAt(i, matrix); if (colour) m.setColorAt(i, colour); });
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
}
