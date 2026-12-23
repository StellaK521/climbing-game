// Makes the clothes look like cloth: how they hang, their folds, their fabric and their shadows.
//
// 1. bodies.js makes a garment that fits the body. drape() then lets it hang: there is a little more cloth
//    than fits, so it buckles into folds, and it can not go through the body.
// 2. FABRICS says what each cloth looks like from close by: its weave, small creases and shine.
// 3. clothMaterial() adds that to a patternMaterial() from clothes.js, with stitches and seams, and darker folds.
//
// The ways of working are learned from two projects on GitHub: letting sewn cloth settle on a body
// and darkening its folds from github.com/azakhary/humanoit, and trousers that are cut from measurements
// of the body from github.com/maria-korosteleva/GarmentCode. No code or pictures of theirs are used.

// weave: which threads, and how clear they are. creases: small ones. fuzz: soft light at the edges. worn: how uneven the colour is
const FABRICS = {
  denim: { weave: "twill", threads: 1, creases: 0.5, roughness: 0.92, fuzz: 0.1, worn: 1 },
  cotton: { weave: "twill", threads: 0.6, creases: 0.75, roughness: 0.9, fuzz: 0.16, worn: 0.5 },
  nylon: { weave: "plain", threads: 0.3, creases: 1, roughness: 0.62, fuzz: 0.22, worn: 0.25 },
  jersey: { weave: "knit", threads: 0.5, creases: 0.3, roughness: 0.95, fuzz: 0.24, worn: 0.4 },
  stretch: { weave: "knit", threads: 0.4, creases: 0.12, roughness: 0.74, fuzz: 0.2, worn: 0.15 },
};

// ---------- How cloth hangs ----------

// The girl's rib cage is narrow. Pictures and seams on her tops are made narrower with it, so that words still fit.
// This is how much, at heights 5 apart from -30 up: the other way round from RIBS in tools/muscles.py.
const RIB_PLACES = [1, 1.05, 1.14, 1.25, 1.33, 1.3, 1.2, 1.12, 1.03, 1];
function printPlaces(rest) {
  const out = Float32Array.from(rest);
  for (let i = 0; i < out.length; i += 3) {
    const at = clamp((out[i + 1] + 30) / 5, 0, RIB_PLACES.length - 1.001), k = Math.floor(at), wide = Math.abs(out[i]);
    out[i] *= 1 + (mix(RIB_PLACES[k], RIB_PLACES[k + 1], at - k) - 1) * (1 - smooth((wide - 12) / 6));   // not on the sleeves
  }
  return out;
}

// slack: how much longer the cloth is than its shape, as [up and down, around]. More makes more folds.
// size: how wide the folds are. most: how far cloth may move. held(x, y, z): 0 where it is sewn tight, 1 where it is free
function drape(g, body, { slack = [0.03, 0.02], size = 6, most = 1.6, held = () => 1, ease = 0.4, turns = 44, weight = 0.02, apart = false, seed = 1 }) {
  const rest = g.attributes.position.array.map((v) => v / SIZE), n = rest.length / 3, p = Float32Array.from(rest), { array: index } = g.index;
  const normal = g.attributes.normal.array, distance = skinDistance(body);
  // Threads between neighbours, and between the far corners of two triangles so the cloth doesn't crumple like paper
  const pairs = new Map(), a = [], b = [], long = [], stiff = [], key = (i, j) => (i < j ? i * n + j : j * n + i);
  const thread = (i, j, k) => {
    const dx = rest[i * 3] - rest[j * 3], dy = rest[i * 3 + 1] - rest[j * 3 + 1], dz = rest[i * 3 + 2] - rest[j * 3 + 2], d = Math.hypot(dx, dy, dz);
    if (d < 1e-4) return;
    const up = (dy / d) ** 2, h = held(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]);
    a.push(i); b.push(j); stiff.push(k);
    long.push(d * (1 + h * (slack[0] * up + slack[1] * (1 - up))));
  };
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) {
    const i = index[t + e], j = index[t + (e + 1) % 3], far = index[t + (e + 2) % 3], id = key(i, j);
    if (pairs.has(id)) { if (pairs.get(id) >= 0) thread(far, pairs.get(id), 0.12); pairs.set(id, -1); } else { pairs.set(id, far); thread(i, j, 0.5); }
  }
  const free = new Float32Array(n), near = new Float32Array(n * 3), count = new Uint8Array(n);
  // Push it a little out of shape first, or it would not know which way to fold
  const s = 6.28 / size;
  for (let i = 0; i < n; i++) {
    const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
    free[i] = held(x, y, z);
    // Long folds that run down and slant, and a few that go across
    const bend = 1.5 * Math.sin(y * s * 0.16 + seed) + 0.7 * Math.sin(y * s * 0.37 + x * s * 0.2);
    const w = Math.sin((x * 0.9 + z * 0.5) * s + y * s * 0.22 + bend) + 0.8 * Math.sin((z * 0.9 - x * 0.5) * s * 0.85 - y * s * 0.3 + bend * 1.3 + 2) + 0.45 * Math.sin(y * s * 0.7 + 1.9 * Math.sin(x * s * 0.35 + seed) + 1.6 * Math.sin(z * s * 0.3));
    for (let k = 0; k < 3; k++) p[i * 3 + k] += normal[i * 3 + k] * w * 0.3 * free[i] * Math.min(2, most);
  }
  for (let turn = 0; turn < turns; turn++) {
    for (let i = 0; i < n; i++) p[i * 3 + 1] -= weight * free[i];
    for (let c = 0; c < a.length; c++) {
      const i = a[c] * 3, j = b[c] * 3, dx = p[i] - p[j], dy = p[i + 1] - p[j + 1], dz = p[i + 2] - p[j + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const m = (stiff[c] * (d - long[c])) / d * 0.5;
      p[i] -= dx * m; p[i + 1] -= dy * m; p[i + 2] -= dz * m;
      p[j] += dx * m; p[j + 1] += dy * m; p[j + 2] += dz * m;
    }
    // Every few turns, make neighbours move together, so the folds are round
    if (turn % 3 === 2) {
      near.fill(0); count.fill(0);
      for (let c = 0; c < a.length; c++) if (stiff[c] > 0.3) {
        const i = a[c], j = b[c];
        for (let k = 0; k < 3; k++) { near[i * 3 + k] += p[j * 3 + k] - rest[j * 3 + k]; near[j * 3 + k] += p[i * 3 + k] - rest[i * 3 + k]; }
        count[i]++; count[j]++;
      }
      for (let i = 0; i < n; i++) if (count[i]) for (let k = 0; k < 3; k++) p[i * 3 + k] = mix(p[i * 3 + k], rest[i * 3 + k] + near[i * 3 + k] / count[i], 0.22);
    }
    for (let i = 0; i < n; i++) {
      const q = i * 3, dx = p[q] - rest[q], dy = p[q + 1] - rest[q + 1], dz = p[q + 2] - rest[q + 2], far = Math.hypot(dx, dy, dz), may = most * free[i];
      if (far > may) { const k = may / far; p[q] = rest[q] + dx * k; p[q + 1] = rest[q + 1] + dy * k; p[q + 2] = rest[q + 2] + dz * k; }
      if (apart && rest[q + 1] < apart && p[q] * Math.sign(rest[q]) < 0.4) p[q] = 0.4 * Math.sign(rest[q]);
      if (turn % 4 === 3) {
        const inside = Math.min(ease, distance(rest[q], rest[q + 1], rest[q + 2])) - distance(p[q], p[q + 1], p[q + 2]);
        if (inside > 0) for (let k = 0; k < 3; k++) p[q + k] += normal[q + k] * inside;
      }
    }
  }

  g.setAttribute("rest", new THREE.BufferAttribute(body.who === "girl" ? printPlaces(rest) : rest, 3));
  g.setAttribute("position", new THREE.BufferAttribute(p.map((v) => v * SIZE), 3));
  g.computeVertexNormals();

  // Shade: 1 in the open, less in folds and where cloth is close to other cloth
  const out = g.attributes.normal.array, { field } = g.userData, dent = new Float32Array(n), soft = new Float32Array(n), shade = new Float32Array(n);
  near.fill(0); count.fill(0);
  for (let c = 0; c < a.length; c++) if (stiff[c] > 0.3) {
    const i = a[c], j = b[c];
    for (let k = 0; k < 3; k++) { near[i * 3 + k] += p[j * 3 + k]; near[j * 3 + k] += p[i * 3 + k]; }
    count[i]++; count[j]++;
  }
  for (let i = 0; i < n; i++) if (count[i]) for (let k = 0; k < 3; k++) dent[i] += (near[i * 3 + k] / count[i] - p[i * 3 + k]) * out[i * 3 + k];
  for (let pass = 0; pass < 2; pass++) {
    soft.set(dent);
    for (let c = 0; c < a.length; c++) if (stiff[c] > 0.3) { soft[a[c]] += dent[b[c]]; soft[b[c]] += dent[a[c]]; }
    for (let i = 0; i < n; i++) dent[i] = soft[i] / (count[i] + 1);
  }
  for (let i = 0; i < n; i++) {
    let closed = 0;
    for (const [d, w] of [[2.5, 0.5], [6, 0.3], [11, 0.16]]) closed += w * clamp((d - field(...[0, 1, 2].map((k) => rest[i * 3 + k] + normal[i * 3 + k] * d))) / d, 0, 1);
    shade[i] = clamp(1 - closed * 0.95, 0.15, 1) * clamp(1 - dent[i] * 3.2, 0.45, 1.16);
    // Between the legs it is dark
    if (apart && rest[i * 3 + 1] < apart + 4) shade[i] *= mix(0.3, 1, smooth((Math.abs(rest[i * 3]) - 0.8) / 3));
  }
  g.setAttribute("shade", new THREE.BufferAttribute(shade, 1));
  return g;
}

// Leaves out the triangles past the end of the cloth, so that sleeves and legs are open
function openEnds(g) {
  const { trim } = g.attributes, { array } = g.index, kept = [];
  for (let i = 0; i < array.length; i += 3) if ([0, 1, 2].some((k) => trim.getX(array[i + k]) > -0.2)) kept.push(array[i], array[i + 1], array[i + 2]);
  // Forget the spots that are not used any more
  const now = new Int32Array(trim.count).fill(-1), old = [];
  for (let i = 0; i < kept.length; i++) { const v = kept[i]; if (now[v] < 0) { now[v] = old.length; old.push(v); } kept[i] = now[v]; }
  for (const [name, { array: all, itemSize: size, normalized }] of Object.entries(g.attributes)) {
    const few = new all.constructor(old.length * size);
    old.forEach((v, i) => { for (let k = 0; k < size; k++) few[i * size + k] = all[v * size + k]; });
    g.setAttribute(name, new THREE.BufferAttribute(few, size, normalized));
  }
  g.setIndex(kept);
  return g;
}

// ---------- What cloth looks like from close by ----------

// A picture that repeats. Red and green say which way the surface leans, blue how high it is, and alpha is used for the colour.
function reliefPicture(size, height, tint, steep) {
  const high = Float32Array.from({ length: size * size }, (_, i) => height((i % size) / size, Math.floor(i / size) / size)), data = new Uint8Array(size * size * 4);
  const at = (x, y) => high[((x + size) % size) + ((y + size) % size) * size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (x + y * size) * 4;
    data[i] = clamp(128 + (at(x + 1, y) - at(x - 1, y)) * steep, 0, 255);
    data[i + 1] = clamp(128 + (at(x, y + 1) - at(x, y - 1)) * steep, 0, 255);
    data[i + 2] = clamp(at(x, y) * 255, 0, 255);
    data[i + 3] = clamp(tint(x / size, y / size) * 255, 0, 255);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapNearestFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const clothPicture = (() => {
  const made = {}, turn = Math.PI * 2;
  // Soft noise that repeats after "cells"
  const noise = (seed) => {
    const rnd = makeRandom(seed), table = Float32Array.from({ length: 4096 }, () => rnd());
    return (x, y, cells) => {
      x *= cells; y *= cells;
      const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), at = (a, b) => table[(((a % cells) + cells) % cells) * 64 + (((b % cells) + cells) % cells)];
      return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
    };
  };
  const pictures = {
    // Small creases: thin ridges in a few directions, each with one steep and one soft side, that come and go
    creases: () => {
      const n = noise(5), m = noise(11), ways = [[1, 3, 0], [2, 3, 1], [-2, 4, 2], [3, 2, 3], [-1, 5, 4], [4, 5, 5], [-4, 3, 6]];
      const crease = (x, y) => {
        const wx = x + 0.2 * (n(x, y, 3) - 0.5) + 0.05 * (n(x, y, 9) - 0.5), wy = y + 0.2 * (m(x, y, 3) - 0.5) + 0.05 * (m(x, y, 9) - 0.5);
        let sum = 0;
        for (const [a, b, k] of ways) {
          const t = (((wx * a + wy * b + k * 0.37) % 1) + 1) % 1, there = smooth((n(x + k * 0.21, y + k * 0.43, 5) - 0.42) / 0.3);
          sum += there * (t < 0.13 ? smooth(t / 0.13) : (1 - (t - 0.13) / 0.87) ** 2.2);
        }
        return 0.2 + sum * 0.3 + 0.08 * m(x, y, 12);
      };
      return reliefPicture(256, crease, (x, y) => 0.5 * m(x, y, 5) + 0.3 * m(x, y, 17) + 0.2 * m(x, y, 60), 450);
    },
    twill: () => reliefPicture(64, (x, y) => 0.5 + 0.3 * Math.sin(turn * (x * 8 + y * 8)) + 0.2 * Math.sin(turn * y * 16) * Math.sin(turn * x * 8), (x, y) => 0.5 + 0.5 * Math.sin(turn * (x * 8 + y * 8)), 130),
    plain: () => reliefPicture(64, (x, y) => 0.5 + 0.25 * Math.sin(turn * x * 8) * Math.sin(turn * y * 8) + 0.2 * Math.max(Math.cos(turn * x), Math.cos(turn * y)) ** 24, () => 0.5, 130),
    knit: () => reliefPicture(64, (x, y) => { const c = (x * 8) % 1, side = Math.abs(c - 0.5) * 2; return 0.5 + 0.4 * Math.sin(turn * (y * 8 + side * 0.6)) * Math.sin(Math.PI * c) + 0.25 * Math.sin(Math.PI * c); }, () => 0.5, 90),
  };
  return (name) => (made[name] = made[name] || pictures[name]());
})();

// Colour under one light bit of code, used by the patterns in clothes.js. Where two panels meet there is a seam,
// with stitches next to it, and every line is a little sunk into the cloth.
const SEWING = `
  vec3 hash3(vec3 q) { return fract(sin(vec3(dot(q, vec3(127.1, 311.7, 74.7)), dot(q, vec3(269.5, 183.3, 246.1)), dot(q, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }
  // Soft blobs, from 0 to 1
  float blobs(vec3 q) {
    vec3 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
    vec2 o = vec2(0.0, 1.0);
    return mix(mix(mix(hash3(i).x, hash3(i + o.yxx).x, f.x), mix(hash3(i + o.xyx).x, hash3(i + o.yyx).x, f.x), f.y),
               mix(mix(hash3(i + o.xxy).x, hash3(i + o.yxy).x, f.x), mix(hash3(i + o.xyy).x, hash3(i + o.yyy).x, f.x), f.y), f.z);
  }
  // Spots like those of a leopard: how far the nearest middle is, and the one after it
  vec2 spots(vec3 q) {
    vec3 i = floor(q), f = fract(q); vec2 near = vec2(9.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 o = vec3(float(x), float(y), float(z)); float d = length(o + 0.15 + 0.7 * hash3(i + o) - f);
      if (d < near.x) near = vec2(d, near.x); else near.y = min(near.y, d);
    }
    return near;
  }
  float seamDeep = 0.0, thread = 0.0;
  float realDistance(float d) {   // patterns measure in different ways, this makes it the same everywhere
    vec2 a = vec2(dFdx(d), dFdy(d)); vec3 px = dFdx(vRest), py = dFdy(vRest);
    return d / max(length(a) / max(sqrt(0.5 * (dot(px, px) + dot(py, py))) * 1.414, 1e-5), 1e-4);
  }
  float stitches(float d) {
    float along = (vRest.y + vRest.x * 0.7 + vRest.z * 0.7) * 1.15, fine = 1.0 - smoothstep(0.25, 0.7, fwidth(along));
    return smoothstep(0.13, 0.06, abs(d)) * mix(0.55, smoothstep(0.2, 0.32, fract(along)), fine);
  }
  vec3 over(vec3 c, vec3 colour, float d) {
    float w = min(fwidth(d) * 0.75, 1.2) + 0.0001;
    if (any(greaterThan(abs(c - colour), vec3(0.004)))) {
      float r = realDistance(d);
      seamDeep = max(seamDeep, exp(-r * r * 14.0));
      thread = max(thread, stitches(r - 0.75));
    }
    return mix(c, colour, smoothstep(-w, w, d));
  }
  vec3 line(vec3 c, vec3 colour, float d, float w) {
    float a = w - abs(d), s = min(fwidth(a) * 0.75, 1.2) + 0.0001, on = smoothstep(-s, s, a);
    seamDeep = max(seamDeep, on * 0.6);
    return mix(c, colour, on);
  }`;

function clothMaterial(material, name) {
  const f = FABRICS[name], before = material.onBeforeCompile, key = [material.customProgramCacheKey(), "cloth", name].join("-");
  material.roughness = f.roughness;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { creases: { value: clothPicture("creases") }, weave: { value: clothPicture(f.weave) } });
    shader.vertexShader = ("attribute float shade; varying float vShade; varying vec3 vLean;\n" + shader.vertexShader)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = shade; vLean = normal;");
    shader.fragmentShader = (`varying float vShade; varying vec3 vLean; uniform sampler2D creases; uniform sampler2D weave;
      vec3 stepX, stepY;   // how far the cloth moves from one dot of the screen to the next
      // From three sides, so it is never stretched. A side that hardly counts is left out: every look at a picture takes time.
      vec4 onCloth(sampler2D picture, vec3 rest, float size, vec3 side, out vec3 slope) {
        vec3 at = rest / size, dx = stepX / size, dy = stepY / size;
        vec4 sum = vec4(0.0), one;
        slope = vec3(0.0);
        if (side.x > 0.0) { one = textureGrad(picture, at.zy, dx.zy, dy.zy); sum += one * side.x; slope.zy += (one.xy * 2.0 - 1.004) * side.x; }
        if (side.y > 0.0) { one = textureGrad(picture, at.xy, dx.xy, dy.xy); sum += one * side.y; slope.xy += (one.xy * 2.0 - 1.004) * side.y; }
        if (side.z > 0.0) { one = textureGrad(picture, at.xz, dx.xz, dy.xz); sum += one * side.z; slope.xz += (one.xy * 2.0 - 1.004) * side.z; }
        return sum;
      }
      vec3 clothSlope;\n` + shader.fragmentShader)
      .replace("#include <alphamap_fragment>", `#include <alphamap_fragment>
      {
        vec3 side = abs(vLean) / length(vLean), s1, s2 = vec3(0.0);
        side = side * side * side * side;
        side = max(side / (side.x + side.y + side.z) - 0.32, 0.0);
        side = (side / (side.x + side.y + side.z)).xzy;
        stepX = dFdx(vRest); stepY = dFdy(vRest);
        vec4 small = onCloth(creases, vRest, 42.0, side, s1), threads = vec4(0.5);
        float near = 1.0 - smoothstep(0.08, 0.2, max(length(stepX), length(stepY)));   // threads are only drawn from close by
        if (near > 0.0) { 
          vec3 most = step(max(side.yzx, side.zxy), side);
          threads = mix(threads, onCloth(weave, vRest, 3.6, most / max(most.x + most.y + most.z, 1.0), s2), near);
          s2 *= near;
        }
        clothSlope = s1 * ${(f.creases * 0.62).toFixed(3)} + s2 * ${(f.threads * 0.42).toFixed(3)};
        float dye = small.a - 0.5;
        diffuseColor.rgb *= 1.0 + ${(f.worn * 0.34).toFixed(3)} * dye + ${(f.threads * 0.2).toFixed(3)} * (threads.b - 0.5) + ${(f.creases * 0.22).toFixed(3)} * (small.b - 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.66, seamDeep * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62 + 0.12, thread * 0.55);
        // Folds are darker, and their colour is a little deeper
        float dark = 1.0 - clamp(vShade, 0.0, 1.0);
        diffuseColor.rgb *= mix(vec3(1.0), pow(max(diffuseColor.rgb, vec3(0.02)), vec3(0.22)) * 0.42, dark) * max(vShade, 1.0);
      }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      {
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), rx = dFdx(vRest), ry = dFdy(vRest);
        vec2 lean = -vec2(dFdx(seamDeep), dFdy(seamDeep)) * 0.2 * (1.0 - smoothstep(0.2, 0.7, length(fwidth(vRest))));
        lean = (lean + vec2(dot(clothSlope, rx), dot(clothSlope, ry))) * ${SIZE.toFixed(3)};
        vec3 r1 = cross(py, normal), r2 = cross(normal, px);
        float det = dot(px, r1) * faceDirection;
        normal = normalize(abs(det) * normal - sign(det) * (lean.x * r1 + lean.y * r2));
      }`)
      .replace("#include <opaque_fragment>", `
      {
        float edgeOn = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
        outgoingLight += (0.02 + diffuseColor.rgb) * ${f.fuzz.toFixed(3)} * edgeOn * edgeOn * edgeOn * min(vShade, 1.0);
        if (!gl_FrontFacing) outgoingLight *= 0.35;   // the inside of a sleeve or a leg
      }
      #include <opaque_fragment>`);
  };
  return material;
}
