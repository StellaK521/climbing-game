// The climbing gym: a tower of plywood panels in the middle of a tall hall, climbed on every side. The hall has
// one floor above the other and never ends, so the climb is as tall as on the other maps. Where the holds and the
// ledges go is planned by planCliff() in cliff.js, without goats, and gym-levels.js has how hard it is. This file has the shape of the tower, the holds,
// the padded ledges, and the hall around it.

const GYM = {
  sides: 7,        // panels side by side, all the way around the tower
  tall: 215,       // how tall a panel is
  deep: [-84, 28], // how far the corners of the panels go in and out: the bigger the difference, the steeper the walls
  volumes: 0.42,   // how many of the panels that have room for one get a grey triangle on them (0 to 1)
  storey: 1000,    // from one floor of the hall to the next
  hall: 1750,      // from the middle of the tower to the walls of the hall
};
// The colours of the holds, and how many there are of each
const GYM_COLOURS = [["#0b4fc4", 5], ["#cf1220", 4], ["#f7b500", 4], ["#6a1f86", 3], ["#141416", 3], ["#e9e6df", 3]]
  .flatMap(([colour, count]) => Array(count).fill(new THREE.Color(colour)));

const gym = (() => {
  // ---------- The shape of the tower ----------

  // The panels are flat triangles. Their corners are always in the same places, so nothing has to be remembered.
  const STEP = (Math.PI * 2) / GYM.sides, own = (i) => ((i % GYM.sides) + GYM.sides) % GYM.sides;
  function cornerOf(i, j) {
    const k = own(i), low = Math.max(j, 1), a = (i + j / 2 + (j > 1 ? (chance(k, low * 3 + 1) - 0.5) * 0.34 : 0)) * STEP;
    const h = j < 1 ? -40 : 52 + (j - 1) * GYM.tall + (j > 1 ? (chance(k, low * 3 + 2) - 0.5) * 90 : 0);   // the lowest row is the board under the wall
    // Every other row leans out over the one below it
    const out = clamp((low % 2 ? 0.22 : 0.8) + (chance(k, low * 3) - 0.5) * 0.95, 0, 1);
    return new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(R + mix(...GYM.deep, out)).setY(h);
  }

  function triangle(p, q, r, volume) {
    const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize();
    return { p, q, r, n, d: n.dot(p), volume };
  }
  // One panel, with the sides of the volume on it if there is one
  const panels = new Map();
  function panel(i, j, down) {
    const id = `${own(i)},${j},${down}`;
    if (panels.has(id)) return panels.get(id);
    if (panels.size > 900) panels.clear();
    const list = [down ? triangle(cornerOf(i + 1, j), cornerOf(i + 1, j + 1), cornerOf(i, j + 1)) : triangle(cornerOf(i, j), cornerOf(i + 1, j), cornerOf(i, j + 1))];
    const { p, q, r, n } = list[0], centre = p.clone().add(q).add(r).divideScalar(3);
    const luck = (k) => chance(own(i) * 2 + (down ? 1 : 0), j * 5 + 900 + k);
    if (j > 0 && centre.y > 190 && Math.hypot(centre.x, centre.z) < R - 22 && luck(0) < GYM.volumes) {
      const across = new THREE.Vector3(n.z, 0, -n.x).normalize(), up = n.clone().cross(across), turn = luck(1) * 6.28, size = 52 + luck(2) * 16;
      const corners = [0, 1, 2].map((k) => {
        const t = turn + k * 2.094 + (luck(3 + k) - 0.5) * 0.5;
        return centre.clone().addScaledVector(across, Math.cos(t) * size).addScaledVector(up, Math.sin(t) * size);
      });
      const top = centre.clone().addScaledVector(n, 24).addScaledVector(across, (luck(6) - 0.5) * 22).addScaledVector(up, (luck(7) - 0.5) * 22);
      for (let k = 0; k < 3; k++) list.push(triangle(corners[k], corners[(k + 1) % 3], top, true));
    }
    panels.set(id, list);
    return list;
  }

  // Where a line from the middle of the tower goes through a triangle, or -1
  const _s = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3();
  function through({ p, q, r, n, d }, sin, cos, h) {
    const slope = n.x * sin + n.z * cos;
    if (slope < 0.01) return -1;
    const out = (d - n.y * h) / slope;
    if (out < 0) return -1;
    _s.set(sin * out, h, cos * out);
    for (const [a, b] of [[p, q], [q, r], [r, p]]) if (_e.subVectors(b, a).cross(_f.subVectors(_s, a)).dot(n) < -0.5 * _e.length()) return -1;
    return out;
  }
  const found = { out: 0, n: null, volume: false };
  function spotOn(a, h) {
    const row = h < 52 ? 0 : Math.floor((h - 52) / GYM.tall) + 1, sin = Math.sin(a), cos = Math.cos(a);
    h = Math.max(h, -39);
    for (const j of [row, row - 1, row + 1]) {
      if (j < 0) continue;
      const side = Math.floor(a / STEP - j / 2);
      for (const i of [side, side - 1, side + 1]) for (const down of [false, true]) {
        const list = panel(i, j, down), out = through(list[0], sin, cos, h);
        if (out < 0) continue;
        Object.assign(found, { out, n: list[0].n, volume: false });
        for (let k = 1; k < list.length; k++) {
          const more = through(list[k], sin, cos, h);
          if (more > found.out) Object.assign(found, { out: more, n: list[k].n, volume: true });
        }
        return found;
      }
    }
    return Object.assign(found, { out: R - 20, n: new THREE.Vector3(sin, 0, cos), volume: false });
  }
  const radius = (a, h) => spotOn(a, h).out;

  // ---------- What it is made of ----------

  // Things of the hall between the camera and the climber are not drawn, so beams never hide her
  const near = { value: 0 };
  function fadeNear(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.gymNear = near;
      shader.fragmentShader = ("uniform float gymNear;\n" + shader.fragmentShader).replace("#include <map_fragment>", `
        if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) > smoothstep(gymNear * 0.95, gymNear * 1.2, vViewPosition.z)) discard;
        #include <map_fragment>`);
    };
    return material;
  }

  // Plywood: the wavy lines of the wood, bolt holes, joints between the sheets, and marks of chalk and shoes
  const SHEET = 384;   // how much of the wall one picture covers
  function plywood() {
    const small = 512, big = 1024, wood = makeCanvas(small, small, (g) => {
      const image = g.createImageData(small, small);
      for (let y = 0; y < small; y++) for (let x = 0; x < small; x++) {
        const u = x / small, v = y / small;
        const f = v * 34 + bumps(u * 4, v * 8, 4 * 8) * 2.6 + bumps(u * 12, v * 30, 12 * 30) * 0.5, line = f - Math.floor(f);
        const l = 0.97 - Math.pow(line, 2.5) * 0.085 + bumps(u * 10, v * 170, 170 * 10) * 0.045 + bumps(u * 3 + 0.5, v * 3, 3) * 0.04;
        image.data.set([240 * l, 219 * l * l, 184 * l * l * l, 255], (y * small + x) * 4);
      }
      g.putImageData(image, 0, 0);
    });
    return makeTexture(makeCanvas(big, big, (g) => {
      const rnd = makeRandom(61), k = big / SHEET;
      g.drawImage(wood, 0, 0, big, big);
      const cloud = (x, y, r, colour) => {
        const c = g.createRadialGradient(x, y, 0, x, y, r);
        c.addColorStop(0, colour);
        c.addColorStop(1, colour.replace(/[\d.]+\)$/, "0)"));
        g.fillStyle = c;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      };
      for (let i = 0; i < 26; i++) cloud(130 + rnd() * 764, 130 + rnd() * 764, 50 + rnd() * 80, `rgba(255,253,246,${0.1 + rnd() * 0.2})`);
      for (let i = 0; i < 44; i++) {   // black rubber
        g.strokeStyle = `rgba(52,42,36,${0.05 + rnd() * 0.12})`;
        g.lineWidth = 2 + rnd() * 6;
        g.lineCap = "round";
        const x = 30 + rnd() * 950, y = 40 + rnd() * 900;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 26 - 13, y + 10 + rnd() * 34); g.stroke();
      }
      g.fillStyle = "rgba(70,42,20,.5)";
      for (const x of [0, big / 2]) g.fillRect(x, 0, 2, big);
      g.fillRect(0, 0, big, 2);
      const HOLES = 16;
      for (let i = 0; i < HOLES; i++) for (let j = 0; j < HOLES; j++) {
        const x = (i + 0.5) * (big / HOLES), y = (j + 0.5) * (big / HOLES);
        g.fillStyle = "rgba(255,240,214,.5)";
        g.beginPath(); g.arc(x, y + 1, 1.25 * k, 0, 7); g.fill();
        g.fillStyle = "#4b3524";
        g.beginPath(); g.arc(x, y, 0.95 * k, 0, 7); g.fill();
      }
    }), true);
  }

  // What the shiny things mirror: a dark roof with rows of lights, and pale walls
  const mirrored = () => Object.assign(makeTexture(makeCanvas(256, 128, (g) => {
    const down = g.createLinearGradient(0, 0, 0, 128);
    [[0, "#2c241e"], [0.4, "#5a4c40"], [0.5, "#b9ab98"], [0.62, "#8d8375"], [1, "#55565a"]].forEach(([t, c]) => down.addColorStop(t, c));
    g.fillStyle = down;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 8; i++) { g.fillRect(i * 32 + 4, 26, 20, 5); g.fillRect(i * 32 + 18, 42, 12, 3); }
  })), { mapping: THREE.EquirectangularReflectionMapping });

  let parts = null;
  function getParts() {
    if (parts) return parts;
    const map = plywood(), envMap = mirrored();
    const ply = new THREE.MeshStandardMaterial({ map, roughness: 0.78, vertexColors: true });
    ply.onBeforeCompile = (shader) => {   // a thin dark line where two panels meet
      shader.vertexShader = ("attribute vec3 edges; varying vec3 vEdges;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvEdges = edges;");
      shader.fragmentShader = ("varying vec3 vEdges;\n" + shader.fragmentShader).replace("#include <color_fragment>", `#include <color_fragment>
        float edge = min(vEdges.x, min(vEdges.y, vEdges.z));
        diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.35, 1.5, edge)) * mix(0.86, 1.0, smoothstep(0.0, 26.0, edge));`);
    };
    catchShadow(ply);

    // Glossy holds. "mark" says where there is chalk (x) and how far away the bolt is (y and z)
    const hold = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.27, envMap, envMapIntensity: 0.75 });
    hold.onBeforeCompile = (shader) => {
      shader.vertexShader = ("attribute vec3 mark; varying vec3 vMark;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>
        vMark = mark;
        #ifdef USE_INSTANCING
          vMark.x *= 0.35 + 0.85 * fract(instanceMatrix[3].y * 0.137 + instanceMatrix[3].x * 0.071);
        #endif`);
      shader.fragmentShader = ("varying vec3 vMark; float bolt;\n" + shader.fragmentShader)
        .replace("#include <color_fragment>", `#include <color_fragment>
          bolt = smoothstep(2.1, 1.6, length(vMark.yz));
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.86, 0.85, 0.82), vMark.x), vec3(0.03), bolt);`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, max(vMark.x, bolt));");
    };
    catchShadow(hold);

    const mark = new THREE.Color(), chalky = (bolt, top = 0.8) => (x, y, z, up) =>
      mark.setRGB(clamp((up - 0.3) * 1.5 + wobble(x * 0.5, y * 0.5, z * 0.5) * 0.35, 0, 1) * top, bolt && z > 0 ? x - bolt[0] : 99, bolt ? y - bolt[1] : 99, THREE.LinearSRGBColorSpace).clone();
    const make = (list, bolt, more) => {
      const g = makeShape(list, { step: 2.1, blend: 7, paint: chalky(bolt), ...more });
      g.setAttribute("mark", g.attributes.color);
      g.deleteAttribute("color");
      return g;
    };
    const small = [
      make([{ a: [-12, -3, 3], b: [0, 3, 6], ra: 5.5, rb: 8 }, { a: [0, 3, 6], b: [12, -2, 3], ra: 8, rb: 5 }], [0, 0]),                         // a crescent
      make([{ a: [-3, -9, 2], b: [3, 8, 5], ra: 7, rb: 8.5 }], [0, -3]),                                                                        // an egg
      make([{ a: [0, 0, 2], ra: 14.5, squash: [1.1, 0.86, 0.75] }], null, { carve: [{ a: [0, 3, 13], ra: 7, squash: [1.25, 0.8, 1] }] }),       // a pocket
      make([{ box: [0, 0, 3], size: [11, 5, 7] }, { a: [-8, 5, 7], b: [9, 7, 6], ra: 4.5 }], [2, -2], { blend: 5 }),                             // a block with an edge
    ];
    const large = { step: 2.7, blend: 10 };
    const big = [
      make([{ a: [0, -1, 0], ra: 27, squash: [1.12, 0.92, 0.66] }], [2, -7], large),                                                             // a round sloper
      make([{ a: [-24, -9, 2], b: [-4, 3, 7], ra: 8, rb: 13 }, { a: [-4, 3, 7], b: [23, 4, 3], ra: 13, rb: 8 }], [-3, -2], large),                // a long bean
      make([{ a: [0, 0, 1], ra: 25, squash: [1.05, 0.95, 0.62] }], null, { ...large, carve: [{ a: [0, 1, 24], ra: 15, squash: [1.05, 1, 0.8] }] }),   // a dish
      make([{ a: [-14, 5, 3], ra: 14, squash: [1, 1, 0.85] }, { a: [15, 4, 3], ra: 14, squash: [1, 1.05, 0.85] }, { a: [-12, 0, 3], b: [12, 0, 3], ra: 9 }], [0, 0], large),   // two lobes
      make([{ a: [-3, -19, 1], b: [2, 4, 5], ra: 6, rb: 18, squash: [1.1, 1, 0.75] }], [0, -6], large),                                           // a drop
      make([{ box: [0, -2, 3], size: [23, 9, 7] }, { a: [-20, 7, 8], b: [21, 8, 7], ra: 6.5 }], [-6, -3], large),                                 // a wide edge
    ];

    // Grey paint with grit in it, for the volumes
    const grit = makeTexture(makeCanvas(256, 256, (g) => {
      const rnd = makeRandom(44);
      g.fillStyle = "#a9adb3";
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5000; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,.16)" : "rgba(30,32,38,.16)"; g.fillRect(rnd() * 256, rnd() * 256, 1.6, 1.6); }
    }), true);
    const volume = catchShadow(new THREE.MeshStandardMaterial({ map: grit, color: "#aab0b8", roughness: 0.92 }));

    // The mats: grey vinyl with folds in it
    const size = 512, high = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, fold = (n, m, s) => Math.pow(1 - Math.abs(bumps(u * n + s, v * m + s, n * m)), 9);
      high[y * size + x] = fold(3, 4, 0) * 1.1 + fold(5, 3, 0) * 0.7 + fold(4, 9, 0) * 0.35 + bumps(u * 4, v * 4, 4) * 1.6 -
        3 * Math.exp(-Math.min(u, 1 - u) * 260);   // and a seam between two mats
    }
    const at = (x, y) => high[((y + size) % size) * size + ((x + size) % size)];
    const folds = makeTexture(makeCanvas(size, size, (g) => {
      const image = g.createImageData(size, size), n = new THREE.Vector3();
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        n.set((at(x - 1, y) - at(x + 1, y)) * 2.4, (at(x, y + 1) - at(x, y - 1)) * 2.4, 1).normalize();
        image.data.set([n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128, 255], (y * size + x) * 4);
      }
      g.putImageData(image, 0, 0);
    }), true);
    folds.colorSpace = THREE.NoColorSpace;
    const vinyl = catchShadow(new THREE.MeshStandardMaterial({ color: "#3f4248", normalMap: folds, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.34, envMap, envMapIntensity: 0.7 }));
    parts = { map, ply, hold, volume, vinyl, small, big };
    return parts;
  }

  // ---------- One stretch of the tower ----------

  // The way the grain runs on a flat piece, and where the picture goes
  function flatUv({ p, q, r, n }, size, shift, uv) {
    const across = new THREE.Vector3(n.z, 0, -n.x);
    if (across.lengthSq() < 0.01) across.set(1, 0, 0);
    across.normalize();
    const up = n.clone().cross(across);
    for (const c of [p, q, r]) uv.push(c.dot(across) / size + shift, c.dot(up) / size + shift * 3.7);
  }

  function makePanels(from, to) {
    const lists = { ply: { pos: [], normal: [], uv: [], colour: [], edges: [] }, volume: { pos: [], normal: [], uv: [] } }, tint = new THREE.Color();
    const first = Math.max(0, Math.floor((from - 52) / GYM.tall) - 1), last = Math.ceil((to - 52) / GYM.tall) + 2;
    for (let j = first; j <= last; j++) for (let i = 0; i < GYM.sides; i++) for (const down of [false, true]) {
      const list = panel(i, j, down), low = Math.min(list[0].p.y, list[0].q.y, list[0].r.y);
      if (low < from && from > 0 || low >= to) continue;   // that one belongs to the stretch below or above
      const luck = chance(i * 2 + (down ? 1 : 0), j + 400);
      list.forEach((t) => {
        const o = t.volume ? lists.volume : lists.ply;
        for (const c of [t.p, t.q, t.r]) { o.pos.push(...c); o.normal.push(...t.n); }
        flatUv(t, t.volume ? 130 : SHEET, luck, o.uv);
        if (t.volume) return;
        tint.setHSL(0.09 + luck * 0.02, 0.25, j ? 0.8 + luck * 0.14 : 0.62);
        const twice = t.q.clone().sub(t.p).cross(t.r.clone().sub(t.p)).length();
        [[t.q, t.r], [t.r, t.p], [t.p, t.q]].forEach(([a, b], k) => { o.colour.push(tint.r, tint.g, tint.b); o.edges.push(...[0, 1, 2].map((n) => (n === k ? twice / a.distanceTo(b) : 0))); });
      });
    }
    return lists;
  }

  // A ledge to rest on: a thick mat on a plywood box that slants back to the wall
  function makeLedges(platforms) {
    const mats = { pos: [], normal: [], uv: [] }, wood = { pos: [], normal: [], uv: [], colour: [], edges: [] };
    const face = (o, p, q, r, tint) => {
      const t = triangle(p, q, r);
      for (const c of [p, q, r]) { o.pos.push(...c); o.normal.push(...t.n); if (tint) { o.colour.push(...tint); o.edges.push(99, 99, 99); } }
      flatUv(t, tint ? SHEET : 420, 0.3, o.uv);
    };
    const quad = (o, a, b, c, d, tint) => { face(o, a, b, c, tint); face(o, a, c, d, tint); };
    for (const d of platforms) {
      const count = Math.max(2, Math.round((d.hi - d.lo) / 0.36)), ring = (a, inset) => {
        // The back is inside the wall everywhere, also where the wall goes in
        const back = (...heights) => Math.min(R - 4, ...heights.flatMap((y) => [-0.36, -0.18, 0, 0.18, 0.36].map((x) => radius(a + x, d.h + y)))) - 26;
        const at = (rad, y) => place(a, rad, d.h + y), wall = back(0, -20);
        return { mat: [at(wall, 0), at(PLATFORM_RAD - 5, 0), at(PLATFORM_RAD, -5), at(PLATFORM_RAD, -21), at(PLATFORM_RAD - 7, -22)],
          wood: [at(PLATFORM_RAD - 7, -22), at(PLATFORM_RAD - 7, -38), at(back(-45, -64), -64 + inset * 0.5)] };
      };
      const rings = Array.from({ length: count + 1 }, (_, i) => ring(mix(d.lo, d.hi, i / count), i % count ? 0 : 22));
      for (let i = 0; i < count; i++) {
        const p = rings[i], q = rings[i + 1];
        for (let k = 0; k < 4; k++) quad(mats, p.mat[k], p.mat[k + 1], q.mat[k + 1], q.mat[k]);
        for (let k = 0; k < 2; k++) quad(wood, p.wood[k], p.wood[k + 1], q.wood[k + 1], q.wood[k], k ? [0.62, 0.56, 0.5] : [0.95, 0.92, 0.88]);
      }
      for (const [e, turned] of [[rings[0], false], [rings[count], true]]) {
        const end = (o, a, b, c, tint) => (turned ? face(o, a, c, b, tint) : face(o, a, b, c, tint)), inner = e.mat[0].clone().setY(d.h - 22);
        for (let k = 1; k < 4; k++) end(mats, e.mat[0], e.mat[k + 1], e.mat[k]);
        end(mats, e.mat[0], inner, e.mat[4]);
        end(wood, inner, e.wood[1], e.wood[0], [0.85, 0.8, 0.74]);
        end(wood, inner, e.wood[2], e.wood[1], [0.85, 0.8, 0.74]);
      }
    }
    return { mats, wood };
  }

  function shapeOf({ pos, normal, uv, colour, edges }) {
    const g = new THREE.BufferGeometry(), add = (name, list, n) => list && g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    add("position", pos, 3); add("normal", normal, 3); add("uv", uv, 2); add("color", colour, 3); add("edges", edges, 3);
    return g;
  }

  function makeModel(section) {
    const { ply, hold, volume, vinyl, small, big } = getParts(), group = new THREE.Group(), own = [], sides = [];
    const add = (list, material) => {
      if (!list.pos.length) return;
      const shape = shapeOf(list), m = new THREE.Mesh(shape, material);
      m.castShadow = m.receiveShadow = true;
      own.push(shape);
      group.add(m);
    };
    const panels = makePanels(section.from, section.to), ledges = makeLedges(section.platforms);
    for (const k in ledges.wood) ledges.wood[k].forEach((v) => panels.ply[k].push(v));
    add(panels.ply, ply);
    add(panels.volume, volume);
    add(ledges.mats, vinyl);
    for (const d of section.platforms) if (d.chest) addChest(d, group);

    // Holds with the same shape on the same side are drawn together: see hideBack() in cliff.js
    const copies = new Map(), o = new THREE.Object3D(), x = new THREE.Vector3(), y = new THREE.Vector3(), basis = new THREE.Matrix4(), rnd = makeRandom(Math.floor(section.to));
    for (const p of section.points) {
      if (p.kind === "platform") continue;
      const shapes = p.kind === "big" ? big : small, look = p.look % shapes.length, id = `${p.kind}${look},${sideOf(p.a)},${Math.floor(p.h / 400)}`;
      const { out, n } = spotOn(p.a, p.h);
      if (!copies.has(id)) copies.set(id, { shape: shapes[look], a: p.a, list: [], colours: [] });
      // Flat against the panel it is on
      o.quaternion.setFromRotationMatrix(basis.makeBasis(x.set(n.z, 0, -n.x).normalize(), y.crossVectors(n, x), n));
      o.rotateZ(p.turn * 1.3);
      o.position.copy(place(p.a, out - 1, p.h));
      o.scale.setScalar(p.kind === "big" ? 1.02 + rnd() * 0.24 : 0.95 + rnd() * 0.28);
      o.updateMatrix();
      copies.get(id).list.push(o.matrix.clone());
      copies.get(id).colours.push(GYM_COLOURS[Math.floor(rnd() * GYM_COLOURS.length)]);
    }
    for (const { shape, a, list, colours } of copies.values()) {
      const m = new THREE.InstancedMesh(shape, hold, list.length);
      list.forEach((matrix, i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, colours[i]); });
      m.castShadow = m.receiveShadow = true;
      m.userData.side = (sideOf(a) + 0.5) * SIDE;
      sides.push(m);
      group.add(m);
    }
    addCoinModels(section, group);
    addSnackModels(section, group);
    group.userData = { own, sides };
    treeGroup.add(group);
    return group;
  }

  // ---------- The hall ----------

  const WALLS = 12, TURN = (Math.PI * 2) / WALLS, FLOORS = 6;   // walls around the hall, and how many floors are there at a time
  let hall = null, floors = [], lid = null;

  // Collects boxes and boards that are drawn together
  function pile() {
    const o = { pos: [], normal: [], uv: [], colour: [] }, tint = new THREE.Color();
    return {
      o,
      add(g, matrix, colour) {
        const flat = g.index ? g.toNonIndexed() : g.clone();
        flat.applyMatrix4(matrix);
        tint.set(colour);
        const { position, normal, uv } = flat.attributes;
        for (const v of position.array) o.pos.push(v);
        for (const v of normal.array) o.normal.push(v);
        for (const v of uv.array) o.uv.push(v);
        for (let i = 0; i < position.count; i++) o.colour.push(tint.r, tint.g, tint.b);
      },
      face(p, q, r, colour, size) {
        const t = triangle(p, q, r);
        tint.set(colour);
        for (const c of [p, q, r]) { o.pos.push(...c); o.normal.push(...t.n); o.colour.push(tint.r, tint.g, tint.b); }
        flatUv(t, size, 0, o.uv);
      },
      mesh(material) { return new THREE.Mesh(shapeOf(o), material); },
    };
  }
  const cube = new THREE.BoxGeometry(1, 1, 1), _q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
  // A beam from one place to another
  function beam(to, p, q, tall, wide, colour) {
    const way = q.clone().sub(p), long = way.length(), x = way.divideScalar(long), side = new THREE.Vector3(0, 1, 0).cross(x);
    if (side.lengthSq() < 0.001) side.set(0, 0, 1);
    side.normalize();
    const m = new THREE.Matrix4().makeBasis(x, x.clone().cross(side).negate(), side).scale(new THREE.Vector3(long, tall, wide));
    to.add(cube, m.setPosition(p.clone().add(q).multiplyScalar(0.5)), colour);
  }
  const spotAt = (a, d, y) => new THREE.Vector3(Math.sin(a) * d, y, Math.cos(a) * d);

  // A wall to climb on, at the side of the hall. Its panels lean out into the room and the top is not straight.
  function sideWall(woods, greys, holds, a, seed) {
    const rnd = makeRandom(seed), { hall: d, storey } = GYM, wide = d * Math.tan(TURN / 2) * 2 - 30, COLS = 4;
    const x = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), z = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)), foot = spotAt(a, d, 0);
    const at = (u, y, out) => foot.clone().addScaledVector(x, u).addScaledVector(z, out).setY(y);
    const lean = 90 + rnd() * 120, rows = [[], [], []];
    for (let i = 0; i <= COLS; i++) {
      const u = (0.5 - i / COLS) * wide, move = i % COLS ? (rnd() - 0.5) * 90 : 0;
      rows[0].push(at(u + move, 0, 60 + rnd() * 40));
      rows[1].push(at(u - move, 250 + rnd() * 200, 70 + lean * rnd()));
      rows[2].push(at(u + move * 0.6, storey * (0.56 + rnd() * 0.24), 60 + lean * (0.5 + rnd())));
    }
    for (let j = 0; j < 2; j++) for (let i = 0; i < COLS; i++) {
      const [p, q, r, s] = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]], cut = rnd() < 0.5;
      for (const t of cut ? [[p, q, r], [p, r, s]] : [[p, q, s], [q, r, s]]) {
        const n = triangle(...t).n;
        woods.face(...t, new THREE.Color().setHSL(0.09, 0.25, 0.74 + rnd() * 0.2), SHEET);
        const across = new THREE.Vector3(n.z, 0, -n.x).normalize(), up = n.clone().cross(across);
        const inside = () => { let u = 0.08 + rnd() * 0.84, v = 0.08 + rnd() * 0.84; if (u + v > 0.95) { u = 0.95 - u * 0.95; v = 0.95 - v * 0.95; } return t[0].clone().multiplyScalar(1 - u - v).addScaledVector(t[1], Math.max(u, 0.03)).addScaledVector(t[2], Math.max(v, 0.03)); };
        for (let k = 0; k < 9; k++) {
          const large = rnd() < 0.35, size = large ? 21 + rnd() * 15 : 8 + rnd() * 8;
          const m = new THREE.Matrix4().makeBasis(across, up, n).multiply(new THREE.Matrix4().makeRotationZ(rnd() * 6)).scale(new THREE.Vector3(size * (1 + rnd() * 0.6), size * 0.75, size * 0.55));
          holds.add(large ? ball : pebble, m.setPosition(inside()), GYM_COLOURS[Math.floor(rnd() * GYM_COLOURS.length)]);
        }
        if (rnd() < 0.4) {
          const c = t[0].clone().add(t[1]).add(t[2]).divideScalar(3), turn = rnd() * 6, k3 = [0, 1, 2].map((k) => c.clone().addScaledVector(across, Math.cos(turn + k * 2.09) * 62).addScaledVector(up, Math.sin(turn + k * 2.09) * 62));
          for (let k = 0; k < 3; k++) greys.face(k3[k], k3[(k + 1) % 3], c.clone().addScaledVector(n, 34), "#787d86", 130);
        }
      }
    }
  }
  const ball = new THREE.SphereGeometry(1, 10, 7), pebble = new THREE.SphereGeometry(1, 6, 4);

  // The number of the floor, painted on the wall
  function paintNumber(floor, n) {
    const g = floor.userData.canvas.getContext("2d");
    g.clearRect(0, 0, 256, 256);
    g.font = "210px 'Lilita One', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#c8202c";
    g.fillText(n, 128, 138);
    floor.userData.number.needsUpdate = true;
  }

  function getHall() {
    if (hall) return hall;
    const { map, vinyl } = getParts(), { storey, hall: d } = GYM, rnd = makeRandom(70);
    hall = new THREE.Group();
    scene.add(hall);
    const mat = new THREE.Mesh(new THREE.CircleGeometry(d + 60, 48), vinyl), uv = mat.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8.6, uv.getY(i) * 8.6);
    mat.rotation.x = -Math.PI / 2;
    mat.receiveShadow = true;
    mat.name = "ground";
    hall.add(mat);

    // Everything on one floor. All floors share these shapes
    const dark = pile(), pale = pile(), woods = pile(), greys = pile(), holds = pile(), lights = pile(), glass = pile(), numbers = pile(), soft = pile(), lamps = [];
    const BEAMS = ["#4b3323", "#573c29", "#3f2b1e", "#60432e"], tone = () => BEAMS[Math.floor(rnd() * 4)];
    const half = d * Math.tan(TURN / 2), open = R + 330, low = storey - 190, high = storey - 34, edge = d - 330;
    const KINDS = ["ply", "window", "metal", "ply", "ply", "window", "ply", "ply", "metal", "ply", "window", "ply"];
    KINDS.forEach((kind, k) => {
      const a = k * TURN, turn = new THREE.Matrix4().makeRotationY(a + Math.PI), across = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
      const board = (to, x, y, out, w, h, deep, colour) => to.add(cube, new THREE.Matrix4().copy(turn).setPosition(spotAt(a, d - out, y).addScaledVector(across, -x)).scale(new THREE.Vector3(w, h, deep)), colour);
      // White boards, one over the other
      const BOARDS = 14;
      for (let i = 0; i < BOARDS; i++) board(pale, 0, (i + 0.5) * (storey / BOARDS), 0, half * 2 + 8, storey / BOARDS - 5, 16, ["#d9d4c9", "#e3ded3", "#d2ccc0"][i % 3]);
      board(pale, 0, storey / 2, -8, half * 2 + 10, storey, 8, "#8f887c");
      beam(dark, spotAt(a - TURN / 2, d / Math.cos(TURN / 2) - 22, 0), spotAt(a - TURN / 2, d / Math.cos(TURN / 2) - 22, storey), 44, 44, tone());
      if (kind === "ply") sideWall(woods, greys, holds, a, 300 + k * 17);
      if (kind === "window") {
        for (const x of [-240, 0, 240]) {
          board(glass, x, 520, 12, 180, 440, 6, "#f4fbff");
          for (let i = 0; i <= 4; i++) board(dark, x - 90 + i * 45, 520, 16, 7, 446, 8, "#39424a");
          for (let i = 0; i <= 7; i++) board(dark, x, 300 + i * 62.8, 16, 186, 7, 8, "#39424a");
        }
        board(soft, 0, 60, 90, 420, 120, 130, "#2a2b2f");      // blocks to sit on
        board(soft, 130, 160, 90, 160, 80, 120, "#8e1b25");
      }
      if (kind === "metal") {
        // A big fan in a round frame, and the number of the floor
        const x = -190, centre = spotAt(a, d - 34, 420).addScaledVector(across, -x), at = (g, colour) => dark.add(g, new THREE.Matrix4().copy(turn).setPosition(centre), colour);
        at(new THREE.TorusGeometry(150, 13, 6, 28), "#1d1e21");
        at(new THREE.TorusGeometry(76, 4, 5, 22), "#1d1e21");
        at(new THREE.CircleGeometry(146, 28), "#4c4d50");
        at(new THREE.SphereGeometry(26, 10, 8), "#1d1e21");
        for (let i = 0; i < 6; i++) at(new THREE.BoxGeometry(46, 128, 5).rotateY(0.5).translate(0, 74, 8).rotateZ(i * 1.047), "#a3a5a8");
        numbers.add(new THREE.PlaneGeometry(330, 330), new THREE.Matrix4().copy(turn).setPosition(spotAt(a, d - 16, 440).addScaledVector(across, -210)), "#ffffff");
      }

      // The roof: trusses with crossed slats between two thick beams, from the walls to the opening in the middle
      const t = a + TURN / 2, SLATS = 13, chord = (y, tall) => beam(dark, spotAt(t, open, y), spotAt(t, d + 60, y), tall, 34, tone());
      chord(low, 40);
      chord(high, 34);
      for (let i = 0; i < SLATS; i++) for (const s of [0, 1]) {
        const p = mix(open, d, i / SLATS), q = mix(open, d, Math.min(1, (i + 1.7) / SLATS));
        beam(dark, spotAt(t, p, s ? low : high), spotAt(t, q, s ? high : low), 15, 9 + s * 5, tone());
      }
      for (const [ring, tall] of [[open, 40], [open + 430, 26]]) {
        for (const y of [low, high]) beam(dark, spotAt(t, ring, y), spotAt(t + TURN, ring, y), tall, 30, tone());
        const p = spotAt(t, ring, 0), q = spotAt(t + TURN, ring, 0), N = ring === open ? 4 : 7;
        for (let i = 0; i < N; i++) for (const s of [0, 1]) beam(dark, p.clone().lerp(q, i / N).setY(s ? low : high), p.clone().lerp(q, (i + 1) / N).setY(s ? high : low), 14, 8 + s * 4, tone());
      }
      // The next floor lies on them, along the walls. From below you see its planks
      const inner = [spotAt(t, edge / Math.cos(TURN / 2), storey - 14), spotAt(t + TURN, edge / Math.cos(TURN / 2), storey - 14)], outer = [spotAt(t, d * 1.06, storey - 14), spotAt(t + TURN, d * 1.06, storey - 14)];
      for (let i = 0; i < 6; i++) {
        const [p, q, r, s] = [inner[0].clone().lerp(outer[0], i / 6), inner[1].clone().lerp(outer[1], i / 6), inner[1].clone().lerp(outer[1], (i + 0.96) / 6), inner[0].clone().lerp(outer[0], (i + 0.96) / 6)], c = tone();
        dark.face(p, r, q, c, 200); dark.face(p, s, r, c, 200);
      }
      const lift = (p) => p.clone().setY(storey);
      soft.face(lift(inner[0]), lift(inner[1]), lift(outer[1]), "#484b51", 400);
      soft.face(lift(inner[0]), lift(outer[1]), lift(outer[0]), "#54585f", 400);
      beam(pale, lift(inner[0]).setY(storey - 6), lift(inner[1]).setY(storey - 6), 34, 14, "#cfc8ba");
      for (const y of [46, 92]) beam(dark, lift(inner[0]).setY(storey + y), lift(inner[1]).setY(storey + y), 8, 8, "#1f2023");
      for (let i = 0; i < 4; i++) { const p = inner[0].clone().lerp(inner[1], i / 4); beam(dark, p.clone().setY(storey), p.clone().setY(storey + 92), 8, 8, "#1f2023"); }

      // Strip lights under the roof
      const lamp = (p, q) => {
        beam(lights, p, q, 9, 13, "#fffaf0");
        beam(dark, p.clone().setY(p.y + 9), q.clone().setY(q.y + 9), 10, 24, "#2a2523");
        for (const u of [0.12, 0.5, 0.88]) lamps.push(...p.clone().lerp(q, u).setY(p.y - 4));
      };
      const y = low - 42, s = 0.24 * TURN;
      lamp(spotAt(a - s, open + 250, y), spotAt(a + s, open + 250, y));
      if (k % 2) lamp(spotAt(a, d - 520, y), spotAt(a, d - 250, y));
    });
    const lambert = (more) => fadeNear(new THREE.MeshLambertMaterial({ vertexColors: true, ...more }));
    const bright = (more) => fadeNear(new THREE.MeshBasicMaterial({ vertexColors: true, ...more }));
    const shapes = [
      dark.mesh(lambert({ side: THREE.DoubleSide })), pale.mesh(lambert()), woods.mesh(lambert({ map, side: THREE.DoubleSide })), greys.mesh(lambert()),
      holds.mesh(fadeNear(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: "#8a8a8a" }))), soft.mesh(lambert()), glass.mesh(bright({ fog: false })), lights.mesh(bright({ fog: false })),
    ];
    // MeshBasicMaterial does not know how far away it is by itself
    for (const { material } of shapes) if (material.isMeshBasicMaterial) {
      const before = material.onBeforeCompile;
      material.onBeforeCompile = (shader) => {
        before(shader);
        shader.fragmentShader = "varying vec3 vViewPosition;\n" + shader.fragmentShader;
        shader.vertexShader = ("varying vec3 vViewPosition;\n" + shader.vertexShader).replace("#include <project_vertex>", "#include <project_vertex>\nvViewPosition = -mvPosition.xyz;");
      };
    }
    const glow = new THREE.PointsMaterial({ map: dustTexture, color: "#ffdfae", size: 330, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    glow.onBeforeCompile = (shader) => {
      shader.uniforms.gymNear = near;
      shader.vertexShader = ("uniform float gymNear;\n" + shader.vertexShader).replace("#include <project_vertex>", "#include <project_vertex>\nif (-mvPosition.z < gymNear * 1.1) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);").replace("#include <fog_vertex>", "#include <fog_vertex>\nif (-mvPosition.z < gymNear * 1.1) gl_PointSize = 0.0;");
    };
    const halo = new THREE.BufferGeometry();
    halo.setAttribute("position", new THREE.Float32BufferAttribute(lamps, 3));
    const number = numbers.mesh(null).geometry;
    for (let i = 0; i < FLOORS; i++) {
      const floor = new THREE.Group();
      for (const m of shapes) floor.add(new THREE.Mesh(m.geometry, m.material));
      const canvas = makeCanvas(256, 256, () => {}), texture = makeTexture(canvas);
      floor.add(new THREE.Mesh(number, fadeNear(new THREE.MeshLambertMaterial({ map: texture, transparent: true, depthWrite: false }))));
      floor.add(new THREE.Points(halo, glow));
      floor.userData = { canvas, number: texture, at: null };
      floors.push(floor);
      hall.add(floor);
    }
    // Far above and far below it is dark
    lid = [1, -1].map((s) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(d * 1.1, 24), new THREE.MeshBasicMaterial({ color: "#2b221b", fog: false }));
      m.rotation.x = (s * Math.PI) / 2;
      hall.add(m);
      return m;
    });
    // The numbers again, once the letters of the game are there
    if (document.fonts) document.fonts.load("210px 'Lilita One'").then(() => floors.forEach((f) => f.userData.at !== null && paintNumber(f, f.userData.at + 1)), () => {});
    return hall;
  }

  // Every frame: the floors below move to the top as she climbs
  function update(away) {
    near.value = away;
    getHall();
    const here = Math.floor(view.h / GYM.storey), lowest = Math.max(0, here - 2);
    for (let n = lowest; n < lowest + FLOORS; n++) {
      const floor = floors[n % FLOORS];
      if (floor.userData.at === n) continue;
      floor.userData.at = n;
      floor.position.y = n * GYM.storey;
      floor.rotation.y = n * TURN * 5;
      paintNumber(floor, n + 1);
    }
    hall.getObjectByName("ground").visible = lowest === 0;
    lid[0].position.y = (lowest + FLOORS) * GYM.storey - 20;
    lid[1].position.y = lowest * GYM.storey - 30;
    lid[1].visible = lowest > 0;
  }

  return { radius, spotOn, makeModel, getHall, update, show(on) { if (hall || on) getHall().visible = on; } };
})();
