// The snow leopard of the snowy mountain. When she falls in the snow it comes running from outside the picture,
// bites her by the shoulder, and drags her away. It looks towards +z and stands on height 0. Everything here is
// seen from the camera's side, like the climber.

const LEOPARD_SIZE = 1.42;

// ---------- Its bones ----------

// Each bone has a parent and a place where it turns, as [x, height, z]
const LEOPARD_BONES = {
  rear: [null, [0, 47, -14]], chest: ["rear", [0, 48, 2]], neck: ["chest", [0, 52, 32]], head: ["neck", [0, 63, 49]],
  tail1: ["rear", [0, 49, -46]], tail2: ["tail1", [0, 37, -62]], tail3: ["tail2", [0, 25, -80]], tail4: ["tail3", [0, 21, -100]], tail5: ["tail4", [0, 26, -120]],
};
const LEOPARD_LEGS = ["Left", "Right"].flatMap((name, i) => {
  const s = i ? 1 : -1;
  return [
    { name: "front" + name, s, from: "chest", joints: [[s * 8, 45, 28], [s * 9.4, 28, 23.5], [s * 9.4, 9.5, 28.5]], paw: [s * 9.4, 0, 33], thick: [9.5, 6.2, 5, 5.3], bend: 1 },
    { name: "back" + name, s, from: "rear", joints: [[s * 7.5, 45, -35], [s * 10, 27, -25.5], [s * 9.4, 16.5, -43]], paw: [s * 9.4, 0, -34], thick: [13, 7.2, 4.7, 5.2], bend: -1 },
  ];
});
for (const l of LEOPARD_LEGS) l.joints.forEach((p, i) => { LEOPARD_BONES[l.name + i] = [i ? l.name + (i - 1) : l.from, p]; });

// ---------- Its coat ----------

const COAT = { pale: new THREE.Color("#d9d3c7"), warm: new THREE.Color("#c3b8a6"), white: new THREE.Color("#f7f5f0"), dark: new THREE.Color("#2a2624"), pink: new THREE.Color("#c98a86"), lip: new THREE.Color("#2b1f1f"), flesh: new THREE.Color("#a2474a") };

// In the green part of every spot is what the red part is one layer higher
let hairNoise = null;
function getHairNoise() {
  if (hairNoise) return hairNoise;
  const rnd = makeRandom(77), WIDE = 256, one = Array.from({ length: WIDE * WIDE }, () => rnd() * 255), data = new Uint8Array(WIDE * WIDE * 4);
  for (let y = 0; y < WIDE; y++) for (let x = 0; x < WIDE; x++) data.set([one[y * WIDE + x], one[((y + 17) % WIDE) * WIDE + ((x + 37) % WIDE)], 0, 255], (y * WIDE + x) * 4);
  hairNoise = new THREE.DataTexture(data, WIDE, WIDE);
  hairNoise.wrapS = hairNoise.wrapT = THREE.RepeatWrapping;
  hairNoise.magFilter = hairNoise.minFilter = THREE.LinearFilter;
  hairNoise.needsUpdate = true;
  return hairNoise;
}

// Fur: the shape is drawn a few times, each a bit bigger, with only the hairs left. "tall" is how long the hairs are,
// and the spots are drawn around their middles, which every triangle knows. That way their edges are sharp.
function leopardFur(shell, shells) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const high = { value: shell / shells };
  m.onBeforeCompile = (s) => {
    s.uniforms.high = high;
    s.uniforms.hairNoise = { value: getHairNoise() };
    s.vertexShader = `attribute vec3 rest; attribute float tall; attribute vec4 spotA, spotB, spotC;
      uniform float high; varying vec3 vRest; varying vec4 vA, vB, vC; varying float vTall;
      ` + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed += (normal + vec3(0.0, -0.22, -0.3) * high) * high * tall;
        vRest = rest; vA = spotA; vB = spotB; vC = spotC; vTall = tall;`);
    s.fragmentShader = `uniform float high; varying vec3 vRest; varying vec4 vA, vB, vC; varying float vTall;
      uniform sampler2D hairNoise;
      float soft3(vec3 p) {   // soft noise from a small picture. Working it out here would be too much for many computers
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        vec2 two = texture2D(hairNoise, (i.xy + f.xy + vec2(37.0, 17.0) * i.z + 0.5) / 256.0).rg;
        return mix(two.r, two.g, f.z);
      }
      // A spot: a rosette is a broken ring, and a small one is filled. Below 0 in w means filled
      vec2 spotOf(vec4 c, vec3 p) {
        if (c.w == 0.0) return vec2(0.0);
        float big = abs(c.w), d = length(p - c.xyz) / big;
        float rag = (soft3(p * 0.42 + c.xyz) - 0.5) * 0.55;
        if (c.w < 0.0) return vec2(1.0 - smoothstep(0.75, 1.08, d + rag * 0.6), 0.0);
        float ring = 1.0 - smoothstep(0.17, 0.33, abs(d + rag - 0.72));
        ring *= smoothstep(0.24, 0.42, soft3(p * 0.3 + c.xyz * 3.1));
        return vec2(ring, 1.0 - smoothstep(0.5, 0.8, d + rag));
      }
      ` + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float hair = soft3(vec3(vRest.x * 1.5, vRest.y * 0.9, vRest.z * 0.75)) * 0.6 + soft3(vRest * vec3(2.9, 2.3, 1.9) + 9.0) * 0.4;
        if (high > 0.0 && (vTall < 0.12 || hair < 0.24 + high * 0.42)) discard;
        vec3 at = vRest + (hair - 0.5) * 0.9;
        vec2 marks = max(max(spotOf(vA, at), spotOf(vB, at)), spotOf(vC, at));
        diffuseColor.rgb *= 1.0 - marks.y * 0.24;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.019, 0.018), marks.x * 0.93);
        diffuseColor.rgb *= vTall < 0.12 ? 1.0 : mix(0.72, 1.1, high) * mix(0.86, 1.12, hair);`);
  };
  m.customProgramCacheKey = () => "leopard";
  return m;
}

// Gives every triangle the three spots that are nearest to it. spots: [x, y, z, size]
function addSpots(shape, spots, tallAt) {
  const g = shape.toNonIndexed(), p = g.attributes.position, n = p.count, near = [0, 1, 2].map(() => new Float32Array(n * 4)), tall = new Float32Array(n);
  const CELL = 12, cells = new Map(), key = (x, y, z) => x + "," + y + "," + z;
  for (const s of spots) {
    const k = key(...s.slice(0, 3).map((v) => Math.floor(v / CELL)));
    cells.has(k) ? cells.get(k).push(s) : cells.set(k, [s]);
  }
  for (let i = 0; i < n; i += 3) {
    const m = [0, 1, 2].map((k) => (p.array[i * 3 + k] + p.array[i * 3 + 3 + k] + p.array[i * 3 + 6 + k]) / 3), c = m.map((v) => Math.floor(v / CELL)), found = [];
    for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) {
      for (const s of cells.get(key(c[0] + x, c[1] + y, c[2] + z)) || []) {
        const d = Math.hypot(s[0] - m[0], s[1] - m[1], s[2] - m[2]) / Math.abs(s[3]);
        if (d < 2.2) found.push([d, s]);
      }
    }
    found.sort((a, b) => a[0] - b[0]);
    for (let v = i; v < i + 3; v++) {
      for (let k = 0; k < 3; k++) if (found[k]) near[k].set(found[k][1], v * 4);
      tall[v] = tallAt(p.getX(v), p.getY(v), p.getZ(v));
    }
  }
  near.forEach((a, k) => g.setAttribute("spot" + "ABC"[k], new THREE.BufferAttribute(a, 4)));
  g.setAttribute("tall", new THREE.BufferAttribute(tall, 1));
  g.setAttribute("rest", p.clone());
  return g;
}

// Spreads spots over a shape. sizeAt says how big one is there, or 0 for none, and gap is the room around it
function spreadSpots(shape, rnd, tries, gap, sizeAt) {
  const p = shape.attributes.position, spots = [];
  for (let i = 0; i < tries; i++) {
    const k = Math.floor(rnd() * p.count), x = p.getX(k), y = p.getY(k), z = p.getZ(k), size = sizeAt(x, y, z) * mix(0.82, 1.18, rnd());
    if (size && !spots.some((s) => Math.hypot(s[0] - x, s[1] - y, s[2] - z) < (Math.abs(size) + Math.abs(s[3])) * gap)) spots.push([x, y, z, size]);
  }
  return spots;
}

function makeLeopardModel() {
  const root = new THREE.Group(), rnd = makeRandom(41), bones = {}, names = Object.keys(LEOPARD_BONES), shells = touch.on || steady.light ? 3 : 5;
  for (const name of names) {
    const [parent, at] = LEOPARD_BONES[name], b = (bones[name] = new THREE.Bone()), from = parent ? LEOPARD_BONES[parent][1] : [0, 0, 0];
    b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    (parent ? bones[parent] : root).add(b);
  }
  const { pale, warm, white, dark, pink, lip, flesh } = COAT, tone = new THREE.Color();

  // The body, the legs and the tail are one shape
  const T = ["tail1", "tail2", "tail3", "tail4", "tail5"].map((n) => LEOPARD_BONES[n][1]).concat([[0, 36, -137]]);
  const legParts = LEOPARD_LEGS.flatMap(({ joints: [a, b, c], paw, thick, s }) => {
    const ball = [paw[0], 5, paw[2]], toe = [0, 1, 2, 3].map((i) => ({ a: [paw[0] + (i - 1.5) * 2.7, 3.6, paw[2] + 3.4 + (i === 1 || i === 2 ? 1.5 : 0)], ra: 2.7, squash: [0.95, 1, 1.25] }));
    return [{ a, b, ra: thick[0], rb: thick[1], squash: [0.8, 1, 1] }, { a: b, b: c, ra: thick[1], rb: thick[2] }, { a: c, b: ball, ra: thick[2], rb: thick[3] }, { a: ball, ra: 6.2, squash: [1.05, 0.75, 1.1] }, ...toe];
  });
  const segments = [
    ["rear", [0, 47, -40], [0, 47, -12], 12], ["chest", [0, 48, 0], [0, 49, 27], 13], ["neck", [0, 52, 34], [0, 61, 47], 10], ["head", [0, 64, 52], [0, 64, 60], 9],
    ...T.slice(0, 5).map((a, i) => ["tail" + (i + 1), a, T[i + 1], 5]),
    ...LEOPARD_LEGS.flatMap((l) => l.joints.map((a, i) => [l.name + i, a, l.joints[i + 1] || [l.paw[0], 4, l.paw[2]], l.thick[i] * 0.75, l.s])),
  ].map(([bone, a, b, wide, side]) => ({ bone: names.indexOf(bone), part: { a, b, ra: wide }, side }));
  const weigh = (x, y, z) => {
    const all = [];
    for (const { bone, part, side } of segments) if (!side || x * side > -1) all.push([bone, 1 / Math.pow(Math.max(0, partDistance(part, x, y, z)) + 1.6, 4)]);
    return all.sort((a, b) => b[1] - a[1]).slice(0, 4);
  };
  const bodyShape3 = makeShape([
    { a: [0, 47, -33], b: [0, 48, 24], ra: 13, rb: 14.6, squash: [0.8, 1, 1] },
    { a: [0, 41, -16], b: [0, 42, 14], ra: 11.5, squash: [0.82, 1, 1] },                 // the belly, with long fur
    { a: [0, 47, 26], b: [0, 60, 46], ra: 13, rb: 10.5, squash: [0.92, 1, 1] },
    { a: [0, 45, 36], b: [0, 53, 48], ra: 9, rb: 8 },                                     // the white ruff under the neck
    ...both((s) => [{ a: [s * 6, 55, 21], ra: 7.5 }, { a: [s * 6, 48, -36], ra: 11 }]),   // shoulder blades and hips
    ...legParts,
    ...T.slice(0, 5).map((a, i) => ({ a, b: T[i + 1], ra: [5.4, 5.6, 6, 6.2, 6][i], rb: [5.6, 6, 6.2, 6, 4.6][i] })),
  ], {
    step: 1.9, blend: 4.5, weigh,
    ripple: (x, y, z) => bumps(x * 0.16 + 5, y * 0.1 + z * 0.07) * 0.8,
    paint: (x, y, z, up) => {
      const tail = smooth((-z - 48) / 8) * (Math.abs(x) < 8 ? 1 : 0), leg = smooth((34 - y) / 8) * (1 - tail);
      const under = Math.max(smooth((-up - 0.1) / 0.5) * smooth((y - 26) / 6), smooth((z - 30) / 9) * smooth((57 - y + (z - 40) * 0.5) / 9) * smooth((8.5 - Math.abs(x)) / 4), leg * smooth((9 - y) / 8) * 0.7);
      tone.copy(pale).lerp(warm, clamp(smooth((y - 44) / 14) * 0.75 + bumps(x * 0.09 + 3, z * 0.09 + y * 0.07) * 0.5, 0, 1)).lerp(white, clamp(under, 0, 1));
      if (tail) tone.lerp(white, clamp(-up, 0, 1) * 0.7).lerp(dark, smooth((-z - 131) / 3) * 0.95);   // the end of the tail is black
      return tone;
    },
  });
  const spots = spreadSpots(bodyShape3, rnd, 6000, 0.98, (x, y, z) => {
    if (z < -50 && Math.abs(x) < 8) return z > -128 ? (y > (z > -80 ? 49 + (z + 46) * 0.62 : 23) ? 4.6 : 0) : 0;   // the tail
    if (Math.abs(x) < 5 && z > 30 && y < 58) return 0;                                                          // the white chest
    if (y < 34) return y > 5 ? -mix(1.15, 2.5, smooth((y - 6) / 26)) : 0;                                         // small filled ones on the legs
    if (Math.abs(x) < 6 && y < 40) return 0;                                                                     // and none under the belly
    return z > 34 ? -2 : Math.abs(x) < 3.2 && y > 57 ? -2.3 : mix(4.9, 6, smooth(-z / 30));
  });
  const fuzz = (x, y, z) => {
    if (z < -48 && Math.abs(x) < 8) return 3.4;
    if (y < 34 && Math.abs(x) > 3) return mix(0.8, 2.2, smooth((y - 4) / 28));
    return 2.3 + 1.6 * smooth((44 - y) / 9) + 1.5 * smooth((z - 32) / 10) * smooth((58 - y) / 10);
  };
  const g = addSpots(bodyShape3, spots, fuzz), furs = Array.from({ length: shells }, (_, i) => leopardFur(i, shells - 1));
  const skeleton = new THREE.Skeleton(names.map((n) => bones[n]), names.map((n) => new THREE.Matrix4().makeTranslation(...LEOPARD_BONES[n][1].map((v) => -v))));
  furs.forEach((fur, i) => {
    const m = new THREE.SkinnedMesh(g, fur);
    m.bind(skeleton, new THREE.Matrix4());
    m.castShadow = i === 0;
    m.receiveShadow = true;
    m.frustumCulled = false;
    root.add(m);
  });

  // The head, measured from where it turns, and the lower jaw
  const { head } = bones, jaw = new THREE.Group(), JAW = [0, -4.5, 5];
  jaw.position.set(...JAW);
  head.add(jaw);
  const furry = (parent, shape, marks, tallAt) => furs.forEach((fur, i) => {
    if (i && i % 2 && touch.on) return;
    const m = new THREE.Mesh(shape.attributes.tall ? shape : (shape = addSpots(shape, marks, tallAt)), fur);
    m.castShadow = i === 0;
    m.receiveShadow = true;
    m.frustumCulled = false;
    parent.add(m);
  });
  const plain = (parent, shape, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(shape, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const EYE = [5.3, 4.9, 13.1], eyeWay = (x, y, z) => Math.hypot((Math.abs(x) - EYE[0]) * 0.8 + (y - EYE[1]) * 0.25, (y - EYE[1]) * 1.15, (z - EYE[2] - 1) * 0.5);
  const inside = (x, y, z) => y < -3.4 && Math.abs(x) < 4.9 && z > 3;
  const skull = makeShape([
    { a: [0, 3.6, 3], ra: 11.6, squash: [1.02, 0.94, 1] }, { a: [0, 0, -4], b: [0, -2, 3], ra: 11 },
    { a: [0, 7.2, 7], b: [0, 3.4, 20.5], ra: 5.8, rb: 3.1, squash: [1.05, 1, 1] },                                        // the bridge of the nose
    { a: [0, 0.5, 10], b: [0, -0.7, 19], ra: 7.4, rb: 5, squash: [1, 0.86, 1] },
    ...both((s) => [
      { a: [s * 7, -0.5, 5], ra: 7, squash: [0.9, 1, 1] }, { a: [s * 3.2, -1.3, 19.2], ra: 4.1, squash: [1, 0.9, 1] },    // cheeks and the pads of the whiskers
      { a: [s * 4.6, 8.4, 11], b: [s * 8, 6.4, 9.6], ra: 2.6, rb: 2 },                                                    // the brow
      { a: [s * 8.4, 12, 0.5], b: [s * 9.8, 15, 0], ra: 4.2, rb: 3, squash: [1, 1, 0.55] },
    ]),
  ], {
    step: 0.95, blend: 2.6,
    carve: [{ a: [0, -7, 6], b: [0, -6.6, 24], ra: 4.4, rb: 3.4, squash: [1.12, 1, 1] },
      ...both((s) => [{ a: [s * EYE[0], EYE[1], EYE[2] + 1.6], ra: 2.5, squash: [1.12, 0.78, 1] }, { a: [s * 8.9, 13, 3.6], b: [s * 9.9, 15, 3], ra: 2.6, rb: 1.6 }])],
    paint: (x, y, z, up) => {
      if (inside(x, y, z) && up < 0.4) return tone.copy(flesh).lerp(lip, smooth((9 - z) / 6));
      const e = eyeWay(x, y, z), side = Math.abs(x);
      const mouth = smooth((3.4 - y - side * 0.12) / 3) * smooth((z - 7) / 6), over = smooth((y - 6.6) / 1.4) * smooth((4 - Math.hypot(side - 6, y - 9)) / 2);
      tone.copy(pale).lerp(warm, smooth((y - 3) / 9) * 0.55).lerp(white, clamp(Math.max(mouth, over * 0.8, smooth((-1 - y) / 4)), 0, 1));
      if (y > 11.5 && side > 5) tone.lerp(z > 1.4 ? white : dark, z > 1.4 ? 0.6 : smooth((y - 14.5) / 2) * 0.9 + 0.1);     // ears: black edges
      tone.lerp(dark, 0.95 * smooth((2.95 - e) / 0.6));                                                                      // dark around the eyes
      tone.lerp(dark, 0.7 * smooth((0.9 - Math.abs(side - 4.2 + (y - 2) * 0.35)) / 0.6) * (y < 4 && y > 0 ? 1 : 0) * smooth((z - 10) / 2));
      tone.lerp(lip, smooth((-3.1 - y) / 0.7) * smooth((z - 7) / 3) * smooth((up + 0.95) / -0.2 + 1));                      // black lips
      return tone;
    },
  });
  const skullSpots = spreadSpots(skull, rnd, 2500, 1.05, (x, y, z) => (eyeWay(x, y, z) < 4.6 || (z > 14.5 && y > -0.5) || y < -3 || (y > 11 && Math.abs(x) > 5) ? 0 : z > 14.5 ? -0.42 : y > 5 ? -1.05 : -1.3));
  furry(head, skull, skullSpots, (x, y, z) => (inside(x, y, z) || eyeWay(x, y, z) < 3.5 ? 0 : y > 10.5 && Math.abs(x) > 5 ? 0.6 : mix(2.6, 0.45, smooth((z - 1) / 11))));
  const chin = makeShape([
    { a: [0, -2.6, 4], b: [0, -2.2, 13.2], ra: 4.2, rb: 3.1, squash: [1.12, 0.72, 1] },
    ...both((s) => [{ a: [s * 6.4, 0.5, 0], b: [s * 3, -2.2, 10], ra: 3, rb: 2.4 }]), { a: [0, -4, 2], b: [0, -3, -6], ra: 5.5, rb: 7 },
  ], {
    step: 0.95, blend: 1.8,
    carve: [{ a: [0, 0.4, 0], b: [0, 0.6, 12.6], ra: 3, rb: 2.3, squash: [1.1, 0.75, 1] }],
    paint: (x, y, z, up) => (up > 0.25 && Math.abs(x) < 4 && z > -1 ? tone.copy(flesh).lerp(lip, smooth((4 - z) / 5)) : tone.copy(white).lerp(lip, smooth((y + 0.9) / 0.6) * smooth((z - 2) / 2))),
  });
  furry(jaw, chin, [], (x, y, z) => (y > -1.6 && z > 1 ? 0 : 1.5));

  const wet = new THREE.MeshStandardMaterial({ color: "#cf6f75", roughness: 0.35 }), ivory = new THREE.MeshStandardMaterial({ color: "#f6eeda", roughness: 0.25 });
  plain(jaw, makeShape([{ a: [0, -0.6, 0], b: [0, 0.3, 9], ra: 2.6, rb: 2.5, squash: [1, 0.45, 1] }, { a: [0, 0.3, 9], b: [0, 0, 12], ra: 2.5, rb: 1.8, squash: [1, 0.45, 1] }], { step: 0.5, blend: 1 }), wet);
  const tooth = new THREE.ConeGeometry(0.5, 1, 9, 5).translate(0, 0.5, 0), tp = tooth.attributes.position;
  for (let i = 0; i < tp.count; i++) { tp.setX(i, tp.getX(i) * Math.sqrt(1 - tp.getY(i) * 0.4)); tp.setZ(i, tp.getZ(i) - tp.getY(i) * tp.getY(i) * 0.35); }
  tooth.computeVertexNormals();
  const teeth = (parent, list, down) => list.forEach(([x, y, z, wide, long]) => {
    const t = plain(parent, tooth, ivory, x, y, z);
    t.scale.set(wide, long, wide);
    if (down) t.rotation.set(Math.PI, Math.PI, 0);
  });
  teeth(head, [...both((s) => [[s * 3.5, -3.2, 20.2, 2.2, 6.2], [s * 4.3, -3.6, 14.6, 2, 2.4], [s * 4.4, -3.6, 11.6, 2.4, 2.8]]), ...[-1.9, -1.1, -0.36, 0.36, 1.1, 1.9].map((x) => [x, -3.3, 22 - Math.abs(x) * 0.3, 0.8, 1.6])], true);
  teeth(jaw, [...both((s) => [[s * 2.6, -0.6, 14.2, 1.9, 5], [s * 3.3, -0.7, 9.6, 1.8, 2.1], [s * 3.6, -0.6, 6.8, 2, 2.4]]), ...[-1.2, -0.4, 0.4, 1.2].map((x) => [x, -0.8, 15.2, 0.7, 1.4])]);
  plain(head, makeShape([{ a: [-1.5, 2.3, 22.9], b: [1.5, 2.3, 22.9], ra: 1.35 }, { a: [0, 1.7, 23.2], b: [0, 0, 22.8], ra: 1.3, rb: 0.5 }], {
    step: 0.35, blend: 0.8, carve: both((s) => [{ a: [s * 1.5, 1.6, 24.3], ra: 0.62 }]), paint: (x, y, z) => tone.copy(pink).lerp(dark, smooth((0.95 - Math.hypot(Math.abs(x) - 1.5, y - 1.6)) / 0.4) * 0.9),
  }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
  // Pale green eyes with a round pupil
  const iris = new THREE.MeshStandardMaterial({ roughness: 0.08, map: makeTexture(makeCanvas(256, 128, (c) => {
    c.fillStyle = "#cfd3b4"; c.fillRect(0, 0, 256, 128);
    const shade = c.createRadialGradient(64, 64, 4, 64, 64, 34);
    shade.addColorStop(0, "#d9dfa8"); shade.addColorStop(0.7, "#a9bd92"); shade.addColorStop(1, "#46563f");
    c.fillStyle = shade; c.beginPath(); c.arc(64, 64, 34, 0, 7); c.fill();
    c.fillStyle = "#070807"; c.beginPath(); c.arc(64, 64, 10.5, 0, 7); c.fill();
  })) });
  const ball = new THREE.SphereGeometry(2.6, 24, 18);   // the pupil looks to +z
  for (const s of [-1, 1]) plain(head, ball, iris, s * EYE[0], EYE[1], EYE[2] - 1.1).rotation.set(0.02, s * 0.2, 0);
  // Whiskers
  const hairs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const row = i % 3, y = -0.4 - row * 1.1, z = 20.6 - Math.floor(i / 3) * 1.7, a = new THREE.Vector3(s * (5.6 + 0.4 * Math.floor(i / 3)), y, z);
    hairs.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, new THREE.Vector3(a.x + s * 7, y + 1 - row * 0.4, z + 0.4), new THREE.Vector3(a.x + s * (13 + rnd() * 3), y - 1.4 - row * 1.8, z - 3.5)), 6, 0.09, 4));
  }
  const whisker = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 });
  for (const h of hairs) plain(head, h, whisker).castShadow = false;

  // ---------- Moving it ----------

  const mouth = new THREE.Object3D();   // where it holds what it bites
  mouth.position.set(0, -5.5, 18);
  head.add(mouth);
  const angle = (y, z) => Math.atan2(z, y), turnY = (y, z, a) => y * Math.cos(a) - z * Math.sin(a), turnZ = (y, z, a) => y * Math.sin(a) + z * Math.cos(a);
  // how: rise and shift of the body, pitch of the rear and the chest (above 0 is head down), neck, head, twist (side to side),
  // jaw (0 to 1), tail (up) with wag, and for each leg where its paw is: [forward, up, tilt]
  function pose({ rise = 0, rear = 0, chest = 0, neck = 0, nod = 0, twist = 0, roll = 0, open = 0, tail = 0, wag = 0, paws }) {
    const at = LEOPARD_BONES.rear[1], cc = LEOPARD_BONES.chest[1];
    bones.rear.position.y = at[1] + rise;
    bones.rear.rotation.x = rear;
    bones.chest.rotation.x = chest - rear;
    bones.neck.rotation.set(neck, twist * 0.5, 0);
    head.rotation.set(nod, twist * 0.5, roll, "YXZ");
    jaw.rotation.x = open * 0.82;
    for (let i = 1; i <= 5; i++) bones["tail" + i].rotation.set(tail * [0.5, 0.3, 0.2, 0.15, 0.1][i - 1] - (i === 1 ? rear : 0), wag * (0.12 + i * 0.05), 0);
    const chestY = at[1] + rise + turnY(cc[1] - at[1], cc[2] - at[2], rear), chestZ = at[2] + turnZ(cc[1] - at[1], cc[2] - at[2], rear);
    LEOPARD_LEGS.forEach((l, i) => {
      const [a, b, c] = l.joints, front = l.from === "chest", pitch = front ? chest : rear, from = front ? cc : at, oy = front ? chestY : at[1] + rise, oz = front ? chestZ : at[2];
      const [ahead, up, tilt = 0] = paws[i];
      const hy = oy + turnY(a[1] - from[1], a[2] - from[2], pitch), hz = oz + turnZ(a[1] - from[1], a[2] - from[2], pitch);
      const fy = c[1] - 5, fz = c[2] - l.paw[2], ty = up + 5 + turnY(fy, fz, tilt), tz = l.paw[2] + ahead + turnZ(fy, fz, tilt);
      const L1 = Math.hypot(b[1] - a[1], b[2] - a[2]), L2 = Math.hypot(c[1] - b[1], c[2] - b[2]), far = clamp(Math.hypot(ty - hy, tz - hz), 7, L1 + L2 - 0.2);
      const way = angle(ty - hy, tz - hz) + l.bend * Math.acos(clamp((L1 * L1 + far * far - L2 * L2) / (2 * L1 * far), -1, 1));
      const ky = hy + Math.cos(way) * L1, kz = hz + Math.sin(way) * L1, high = way - angle(b[1] - a[1], b[2] - a[2]), low = angle(ty - ky, tz - kz) - angle(c[1] - b[1], c[2] - b[2]);
      bones[l.name + 0].rotation.x = high - pitch;
      bones[l.name + 1].rotation.x = low - high;
      bones[l.name + 2].rotation.x = tilt - low;
    });
  }
  root.scale.setScalar(LEOPARD_SIZE);
  return { root, pose, mouth };
}

// ---------- The attack ----------

const leopard = { on: false, t: 0, done: false, grip: null, spot: new THREE.Vector3() };
{
  const TIME = { come: 0.5, bite: 1.75, pull: 2.75, done: 5.3 }, RUN = 760, AIM = -0.16;   // seconds after she lands, and how much it is turned to the camera
  let made = null, trail = null, far = 0, side = 1, bitten = false, beat = 0, steps = 0, shown = false, drawn = 0;
  const reach = new THREE.Vector3(), way = new THREE.Vector3(), at = new THREE.Vector3(), bitePlace = new THREE.Vector3(), mouthAt = new THREE.Vector3(), started = new THREE.Vector3();
  const LYING = { rise: -11, rear: -0.06, chest: 0.5, neck: 0.52, nod: -0.15 };         // low at the front, with its mouth near the snow
  const still = (l, i) => [[8, 0], [-2, 0], [2, 0], [4, 0]][i];

  const get = () => {
    if (made) return made;
    made = makeLeopardModel();
    made.root.visible = false;
    rig.add(made.root);
    // The track she leaves in the snow
    const soft = makeTexture(makeCanvas(64, 64, (g) => {
      const image = g.createImageData(64, 64);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const edge = Math.min(y, 63 - y) / 20 + bumps(x / 9, y / 9) * 0.35;
        image.data.set([255, 255, 255, 255 * smooth(edge) * smooth(Math.min(x, 63 - x) / 5)], (y * 64 + x) * 4);
      }
      g.putImageData(image, 0, 0);
    }));
    trail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ map: soft, color: "#7f9cc4", transparent: true, opacity: 0.42, depthWrite: false }));
    trail.visible = false;
    rig.add(trail);
    return made;
  };

  // Where the paws are. Every paw is on the ground for a part of the beat, and goes forward in the air in the rest
  const stride = (beats, down, long, high, back) => LEOPARD_LEGS.map((l, i) => {
    let p = (beat + beats[i]) % 1;
    if (back) p = 1 - p;
    if (p < down) return [mix(long, -long, p / down), 0, 0];
    const k = (p - down) / (1 - down), hind = l.bend < 0;
    return [mix(-long, long, smooth(k)), Math.sin(k * Math.PI) * high, Math.sin(k * Math.PI) * (hind ? 0.7 : 1.1) * (1 - k * 0.6)];
  });

  leopard.start = (where) => {
    const { root, pose, mouth } = get();
    Object.assign(leopard, { on: true, t: 0, done: false, grip: null });
    leopard.spot.set(where.x, 0, where.z);
    shown = true;
    side = Math.random() < 0.5 ? -1 : 1;
    bitten = false;
    beat = steps = 0;
    way.set(-side * Math.cos(AIM), 0, Math.sin(AIM));
    // How far its mouth is from its feet when it bites
    root.rotation.y = Math.atan2(way.x, way.z);
    root.position.set(0, 0, 0);
    pose({ ...LYING, open: 0.3, paws: LEOPARD_LEGS.map(still) });
    root.updateMatrixWorld(true);
    rig.worldToLocal(mouth.getWorldPosition(reach));
    far = 420 + 300 * Math.max(1, camera.aspect);   // from outside the picture, also on a wide screen
  };
  leopard.stop = () => {
    if (onSnow()) get();   // made before the climb, so that the fall doesn't wait for it
    if (leopard.on) model.root.visible = true;
    Object.assign(leopard, { on: false, t: 0, done: false, grip: null });
    if (made) made.root.visible = trail.visible = false;
  };

  // The shoulder that is nearest to its mouth. In a ragdoll step this joint stays between its teeth
  const J = ragdoll.joints;
  leopard.hold = () => {
    if (!leopard.grip) return;
    leopard.grip.p.lerp(mouthAt, 0.4);
    leopard.grip.was.copy(leopard.grip.p);
  };

  const snow = (x, z, count, size, speed) => puff(at.set(x, 5, z), count, { colour: "#f7fbff", size, speed, long: 0.7, opacity: 0.75, fall: 130 });

  leopard.update = (dt) => {
    // It is drawn once below the ground, so that everything is ready when it is needed
    if (made && !shown) { made.root.visible = drawn < 3; made.root.position.y = -500; shown = drawn++ >= 3; }
    if (!leopard.on) return;
    const { root, pose, mouth } = made, before = leopard.t, t = (leopard.t += dt), wag = Math.sin(t * 5);
    const passed = (time) => before < time && t >= time;
    root.visible = t > TIME.come && !leopard.done;
    if (t < TIME.bite) {
      // Running, and in the last moment it brakes and goes low with its mouth open
      const near = side < 0 ? J.shoulderLeft.p : J.shoulderRight.p;
      if (!before || !bitePlace.lengthSq() || t < TIME.bite) bitePlace.set(near.x - reach.x, 0, near.z - reach.z);
      const left = TIME.bite - t, low = smooth((0.24 - left) / 0.24), away = Math.min(far, left * RUN * mix(1, 0.8, low));
      root.position.copy(bitePlace).addScaledVector(way, -away);
      beat += dt * 3.1;
      const wave = beat * Math.PI * 2, run = stride([0.5, 0, 0.62, 0.12], 0.3, 27, 15), flex = Math.sin(wave + 0.6);
      pose({
        rise: mix(Math.sin(wave - 0.4) * 4 - 3, LYING.rise, low), rear: mix(flex * 0.16, LYING.rear, low), chest: mix(-flex * 0.13, LYING.chest, low),
        neck: mix(0.42 + flex * 0.12, LYING.neck, low), nod: mix(-0.34, LYING.nod, low), open: mix(0.25, 1, smooth((0.5 - left) / 0.3)), tail: mix(-1.05 + flex * 0.25, -0.7, low), wag: wag * 0.4,
        paws: run.map((p, i) => p.map((v, k) => mix(v, still(0, i)[k] || 0, low))),
      });
      if (root.visible && Math.floor(beat * 2) !== steps) { steps = Math.floor(beat * 2); snow(root.position.x, root.position.z, 4, 17, 110); }
      if (t > TIME.come && left < 0.12 && !bitten) snow(root.position.x + way.x * 40, root.position.z + way.z * 40, 2, 20, 120);
    } else {
      const since = t - TIME.bite, tug = Math.max(0, t - TIME.pull);
      // It shakes her, and then walks backwards with little pulls
      const shake = Math.sin(since * 19) * smooth(since / 0.15) * (1 - smooth((since - 0.65) / 0.3));
      const gone = far * 1.12 * Math.pow(clamp(tug / (TIME.done - TIME.pull), 0, 1), 1.45), jerk = Math.sin(tug * 11) * 5 * smooth(tug * 2);
      const old = root.position.distanceTo(bitePlace);
      root.position.copy(bitePlace).addScaledVector(way, -Math.max(0, gone + jerk));
      const moved = Math.max(0, root.position.distanceTo(bitePlace) - old);
      beat += moved / 74;
      const walk = tug ? stride([0, 0.5, 0.5, 0], 0.6, 13, 8, true) : LEOPARD_LEGS.map(still), begin = smooth(tug * 3);
      pose({
        ...LYING, rise: LYING.rise - 2 + Math.sin(beat * Math.PI * 4) * 1.2, rear: LYING.rear - 0.05 * begin, nod: LYING.nod - 0.12 * begin + Math.abs(shake) * -0.08,
        twist: shake * 0.55, roll: shake * 0.35, open: mix(0.95, 0.34, smooth(since / 0.09)), tail: -0.75 + Math.sin(t * 3) * 0.12, wag: wag * 0.7,
        paws: walk.map((p, i) => p.map((v, k) => mix(still(0, i)[k] || 0, v, begin))),
      });
      if (!bitten) {
        bitten = true;
        leopard.grip = side < 0 ? J.shoulderLeft : J.shoulderRight;
        started.copy(body.chest.p);
        cam.shake = 9;
        snow(leopard.grip.p.x, leopard.grip.p.z, 12, 24, 170);
        const words = $("over").querySelector("h2");
        words.textContent = (words.textContent === "You froze!" ? "You froze, and a" : "A") + " snow leopard got you!";
      }
      if (tug) {
        const c = body.hips.p, long = Math.hypot(c.x - started.x, c.z - started.z);
        trail.visible = long > 12;
        trail.position.set(started.x, 0.9, started.z);
        trail.rotation.y = Math.atan2(-(c.z - started.z), c.x - started.x);
        trail.scale.set(Math.max(1, long), 1, 58);
        if (Math.floor(gone / 16) !== steps) { steps = Math.floor(gone / 16); snow(J.kneeLeft.p.x, J.kneeLeft.p.z, 2, 15, 60); snow(body.hips.p.x, body.hips.p.z, 1, 18, 50); }
      }
    }
    // Never inside the mountain: its feet are the widest part
    const foot = flat({ a: 0, rad: 0, h: 0 }), x = root.position.x - foot.x, z = root.position.z - foot.z, out = Math.hypot(x, z), least = trunkRadius(Math.atan2(x, z) + view.cam, 0) + 40;
    if (out < least) root.position.set(foot.x + (x / out) * least, 0, foot.z + (z / out) * least);
    root.updateMatrixWorld(true);
    rig.worldToLocal(mouth.getWorldPosition(mouthAt));
    if (passed(TIME.done)) { leopard.done = true; model.root.visible = false; }
  };
}
