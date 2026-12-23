// The long sheets of ice on the snowy mountain: water that froze while it ran down the rock. They are for this
// mountain what the vines are for the tree, and are climbed the same way: planCliff() in cliff.js puts a place
// to grab every bit of the way up. Where the ice hangs is always the same, like the two big vines.

// "lanes" sheets hang side by side around the mountain, and in every lane a new one starts each "every" units up
const SHEET = { lanes: 6, every: 2300, long: 1950, half: 62, step: 52, thick: 15 };
const laneStart = (lane) => 90 - ((lane * 5) % SHEET.lanes) * (SHEET.every / SHEET.lanes);   // how high the first sheet of a lane begins
const laneMiddle = (lane, h) => -0.27 + (lane / SHEET.lanes) * Math.PI * 2 + Math.sin(h * 0.0023 + lane * 1.7) * 0.07 - Math.sin(lane * 1.7 + 0.2) * 0.07 + Math.sin(h * 0.0071 + lane) * 0.018;
const laneAt = (a, h) => { const n = Math.round(((a + 0.27) / (Math.PI * 2)) * SHEET.lanes); return ((n % SHEET.lanes) + SHEET.lanes) % SHEET.lanes; };

// Where h is on the sheet of this lane: how far above its lower end, and how far below its top. Below 0 there is no ice.
function alongSheet(lane, h) {
  const up = h - laneStart(lane), n = Math.floor(up / SHEET.every), low = up - n * SHEET.every;
  return { low, high: SHEET.long - low };
}
// Half the width of the ice here. It gets narrow at both ends, and its edges are not straight.
function sheetHalf(lane, h, side) {
  const { low, high } = alongSheet(lane, h);
  if (low < 0 || high < 0) return 0;
  return (SHEET.half + bumps(h / 74, lane * 5 + side * 2 + 0.5) * 13) * Math.min(1, 0.5 + low / 240) * Math.sqrt(clamp(high / 210, 0, 1));
}
// 1 on the ice, 0 on the bare rock, and in between at the edges
function iceAt(a, h) {
  if (h < 60) return 0;
  const lane = laneAt(a, h), x = turnBetween(laneMiddle(lane, h), a) * R;
  if (Math.abs(x) > SHEET.half + 20) return 0;
  const half = sheetHalf(lane, h, x < 0 ? -1 : 1);
  return half < 4 ? 0 : smooth((half - Math.abs(x)) / 20);
}
const onIce = (a, h) => iceAt(a, h) > 0;

// Folds that run down like a curtain, and a thick edge under every place to grab, where the water dripped and froze
function iceBumps(a, h) {
  const lane = laneAt(a, h), x = turnBetween(laneMiddle(lane, h), a) * R + bumps(h / 130, lane + 0.5) * 9;
  const t = (h + bumps(x / 26, h / 260 + lane) * 15) / SHEET.step, f = t - Math.floor(t);
  return Math.abs(Math.sin(x * 0.115)) * 5.5 + Math.abs(Math.sin(x * 0.27 + lane)) * 2 + (f < 0.2 ? smooth(f / 0.2) : 1 - (f - 0.2) / 0.8) * 5.5;
}

// The places to grab, one above the other. "each" is called with every place between two heights.
function alongIce(from, to, each) {
  for (let lane = 0; lane < SHEET.lanes; lane++) {
    for (let k = Math.ceil(from / SHEET.step); k * SHEET.step < to; k++) {
      const h = k * SHEET.step, { low, high } = alongSheet(lane, h);
      if (low > 24 && high > 50) each(laneMiddle(lane, h) + ((k % 2 ? 1 : -1) * 11) / R, h);
    }
  }
}

// ---------- 3D shapes ----------

let sheetParts = null;
function getSheetParts() {
  if (sheetParts) return sheetParts;
  // Streaks that run down, small bubbles, and white cracks. Every line ends where it began, so the picture repeats
  const picture = makeTexture(makeCanvas(256, 512, (g) => {
    const rnd = makeRandom(77);
    g.fillStyle = "#d3e6f0";
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 150; i++) {
      const x = rnd() * 256, sway = 2 + rnd() * 7, turn = rnd() * 6.28;
      g.strokeStyle = rnd() < 0.55 ? `rgba(70,140,185,${0.08 + rnd() * 0.2})` : `rgba(255,255,255,${0.15 + rnd() * 0.4})`;
      g.lineWidth = 1 + rnd() * rnd() * 14;
      for (const side of [-256, 0, 256]) {
        g.beginPath();
        for (let y = 0; y <= 512; y += 16) g.lineTo(x + side + Math.sin((y / 512) * 6.283 + turn) * sway, y);
        g.stroke();
      }
    }
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.4})`;
      g.beginPath();
      g.arc(4 + rnd() * 248, 4 + rnd() * 504, 0.6 + rnd() * 2, 0, 6.3);
      g.fill();
    }
    for (let i = 0; i < 16; i++) {
      let x = 40 + rnd() * 176, y = 40 + rnd() * 400;
      g.strokeStyle = "rgba(255,255,255,.75)";
      g.lineWidth = 0.8 + rnd() * 1.4;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) g.lineTo(x += rnd() * 36 - 18, y += 6 + rnd() * 14);
      g.stroke();
    }
  }), true);
  const ice = new THREE.MeshStandardMaterial({ map: picture, bumpMap: picture, bumpScale: 1.6, vertexColors: true, roughness: 0.16, emissive: "#2f86b8", emissiveIntensity: 0.12 });
  ice.customProgramCacheKey = () => "sheet";
  ice.onBeforeCompile = (shader) => {
    seeThrough(shader);
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.2);
      outgoingLight += vec3(0.24, 0.46, 0.58) * edge * 0.6;
      #include <opaque_fragment>`);
  };
  catchShadow(ice);
  // A place to grab: a white lump where drops froze on top of each other, with short icicles under it
  const WHITE = new THREE.Color("#ffffff"), PALE = new THREE.Color("#a9dcf3");
  const knob = makeShape([
    { a: [-11, 1, 1], b: [11, 2, 1], ra: 7 }, { a: [0, 4, 4], ra: 8, squash: [1.3, 0.8, 0.9] },
    { a: [-9, -2, 4], b: [-9, -15, 3], ra: 4, rb: 0.8 }, { a: [0, -2, 6], b: [0, -20, 5], ra: 4.6, rb: 0.8 }, { a: [9, -1, 4], b: [9, -13, 3], ra: 3.8, rb: 0.8 },
  ], { step: 2.4, blend: 2, paint: (x, y, z, up) => PALE.clone().lerp(WHITE, clamp(0.35 + y * 0.06 + up * 0.5, 0, 1)) });
  return (sheetParts = { ice, knob });
}

// The colour of the ice: blue between the folds, pale on them, and white where snow stays
const SHEET_DEEP = new THREE.Color("#4aa3d2"), SHEET_LIGHT = new THREE.Color("#c4eafa"), SHEET_SNOW = new THREE.Color("#ffffff");
const sheetColour = (c, lane, x, h, a, snowy) => c.copy(SHEET_DEEP).lerp(SHEET_LIGHT, clamp(iceBumps(a, h) / 13 + bumps(x / 40, h / 90 + lane) * 0.25, 0, 1)).lerp(SHEET_SNOW, clamp(snowy, 0, 1));

// The icicles at the lower end of a sheet, side by side over its whole width: where, how wide and how long
const FRINGE = 9;
const fringeAt = (lane, i, left, right) => mix(-left, right, (i + 0.5 + Math.sin(i * 2.7 + lane) * 0.2) / FRINGE);
function betweenIcicles(lane, x, left, right) {
  let near = 1e9;
  for (let i = 0; i < FRINGE; i++) near = Math.min(near, Math.abs(x - fringeAt(lane, i, left, right)));
  return clamp((near * FRINGE) / (left + right || 1), 0, 1);
}
// They begin inside the ice, come out of it little by little, and have its colours and its streaks, so that you
// can't see where the ice ends and an icicle begins
function makeFringe(lane, from) {
  const AROUND = 10, ROWS = 12, pos = [], uv = [], colour = [], index = [], c = new THREE.Color(), TIP = new THREE.Color("#8fd0ee");
  const left = sheetHalf(lane, from + 0.1, -1), right = sheetHalf(lane, from + 0.1, 1), middle = laneMiddle(lane, from), space = (left + right) / FRINGE;
  for (let i = 0; i < FRINGE; i++) {
    const x0 = fringeAt(lane, i, left, right), wide = space * (0.62 + 0.2 * Math.abs(Math.sin(i * 1.9 + lane * 2.1))), long = 24 + 46 * Math.abs(Math.sin(i * 2.3 + lane * 1.3 + 0.4)), a0 = middle + x0 / R;
    const top = from + 46, first = pos.length / 3, hang = snowRadius(a0, from + 26) - wide * 0.75;   // straight down from here
    for (let j = 0; j <= ROWS; j++) {
      const t = j / ROWS, h = mix(top, from - long, t), below = clamp((from + 14 - h) / (long + 14), 0, 1), up = clamp((h - from - 14) / 32, 0, 1);
      const r = wide * (1 - below) ** 0.8 * (1 + Math.sin(h * 0.55 + i) * 0.07 * (1 - up)) + 0.35;
      // Higher up its middle goes into the ice, and lower down it stays in front of the rock
      const deep = h > from ? mix(hang, snowRadius(a0, h) - wide * 1.15 - 9 * up, smooth(up)) : Math.max(hang, snowRadius(a0, h) + r * 0.15);
      for (let k = 0; k <= AROUND; k++) {
        const turn = (k / AROUND) * Math.PI * 2, x = x0 + Math.sin(turn) * r, a = middle + x / R, p = place(a, deep + Math.cos(turn) * r * 0.8, h);
        pos.push(p.x, p.y, p.z);
        uv.push((x + Math.abs(k / AROUND - 0.5) * 6) / 128 + lane * 0.37, h / 256);
        sheetColour(c, lane, x, Math.max(h, from + 1), a, 0).lerp(TIP, below * 0.75);
        colour.push(c.r, c.g, c.b);
        if (k < AROUND && j < ROWS) { const at = first + j * (AROUND + 1) + k, low = at + AROUND + 1; index.push(at, low, at + 1, at + 1, low, low + 1); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// The ice of one lane between two heights ("lowest" is where the icicles are), or nothing where it has none
function makeSheet(lane, from, to, lowest) {
  const COLUMNS = 16, rows = Math.max(1, Math.ceil((to - from) / 10)), wide = COLUMNS + 1, spots = [], pos = [], normal = [], uv = [], colour = [], index = [];
  const c = new THREE.Color();
  if (lowest) from += 0.1;   // so that it is surely on the ice
  // One extra row below and above, so that every spot knows its neighbours and the parts fit together
  for (let j = -1; j <= rows + 1; j++) {
    const h = mix(from, to, Math.max(j, lowest ? 0 : -1) / rows), left = sheetHalf(lane, h, -1), right = sheetHalf(lane, h, 1), middle = laneMiddle(lane, h);
    for (let i = 0; i < wide; i++) {
      const x = mix(-left, right, i / COLUMNS), a = middle + x / R, end = i === 0 || i === COLUMNS;
      // The lower end is round, and higher between two icicles than above one
      const under = lowest ? clamp(1 - (h - from) / 24, 0, 1) : 0, gap = lowest ? clamp(1 - (h - from) / 40, 0, 1) * 13 * betweenIcicles(lane, x, left, right) : 0;
      spots.push({ p: place(a, snowRadius(a, h) - (end ? 7 : 0) - under * under * 13 - (j < 0 ? 12 : 0), h + gap), x, h, a });
    }
  }
  const across = new THREE.Vector3(), rise = new THREE.Vector3();
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < wide; i++) {
      const at = (j + 1) * wide + i, { p, x, h, a } = spots[at];
      across.subVectors(spots[at + (i < COLUMNS ? 1 : 0)].p, spots[at - (i ? 1 : 0)].p);
      rise.subVectors(spots[at + wide].p, spots[at - wide].p);
      across.cross(rise);
      if (across.lengthSq() < 1e-6) across.set(Math.sin(a), 0, Math.cos(a));   // the very end, where the ice has no width
      across.normalize();
      pos.push(p.x, p.y, p.z);
      normal.push(across.x, across.y, across.z);
      uv.push(x / 128 + lane * 0.37, h / 256);
      // Snow stays on the edges and at the top, but not down where the icicles are
      const { high } = alongSheet(lane, h), rim = i === 0 || i === COLUMNS ? 1 : 0;
      sheetColour(c, lane, x, h, a, rim * 0.8 * (lowest ? smooth((h - from) / 60) : 1) + across.y * 1.6 + smooth((130 - high) / 130) * 0.8);
      colour.push(c.r, c.g, c.b);
      if (i < COLUMNS && j < rows) {
        const k = j * wide + i, l = k + wide;
        index.push(k, k + 1, l, k + 1, l + 1, l);
      }
    }
  }
  return meshData(pos, normal, uv, colour, index);
}

// All the ice of one section. "add" keeps a shape, so that it can be thrown away later, and "sides" is for hideBack()
function addSheets(section, group, own, sides, copy) {
  const parts = getSheetParts();
  for (let lane = 0; lane < SHEET.lanes; lane++) {
    const first = Math.floor((section.from - laneStart(lane)) / SHEET.every);
    for (let n = first; laneStart(lane) + n * SHEET.every < section.to; n++) {
      const low = laneStart(lane) + n * SHEET.every, from = Math.max(low, section.from, 60), to = Math.min(low + SHEET.long, section.to);
      if (to - from < 1) continue;
      const lowest = from === low || from === 60, shape = makeSheet(lane, from, to, lowest), m = new THREE.Mesh(shape, parts.ice);
      m.receiveShadow = true;
      m.userData.side = laneMiddle(lane, (from + to) / 2);
      own.push(shape);
      sides.push(m);
      group.add(m);
      if (lowest) {
        const fringe = makeFringe(lane, from), icicles = new THREE.Mesh(fringe, parts.ice);
        icicles.castShadow = icicles.receiveShadow = true;
        icicles.userData.side = m.userData.side;
        own.push(fringe);
        sides.push(icicles);
        group.add(icicles);
      }
    }
  }
}
