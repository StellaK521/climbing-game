// Alex Gurthold, the prize for reaching the top of El Capitan: the shape of his face and body, the marks on his skin, his
// clothes, his chalk bag and his shoes. His line in the list of characters is in characters.js, and his hair in alex-data.js.
// His hair, face and things are made for this game, without real brands.

// ---------- Face and body ----------

FACES.alex = [
  [[7.7, 21, 0.8], 2.1, [3.1, 0.1, -1.3]],       // big ears that stand out
  [[7.3, 19, -0.2], 1.4, [0.35, -0.15, -0.1]],
  [[7.5, 22.6, 0.3], 1.4, [0.4, 0.35, 0]],
  [[0, 19.8, -13], 1.5, [0, 0, -0.12]],               // a long straight nose
  [[0, 18.0, -14.2], 1.0, [0, -0.2, 0.15]],           // with a round tip
  [[0.75, 18.1, -13.6], 0.75, [0.16, -0.06, -0.14]],
  [[1.35, 18.1, -12.6], 0.8, [0.1, 0, 0]],
  [[2.05, 15.6, -11.5], 0.8, [0.24, 0.17, 0.1]],     // a small closed smile
  [[1.1, 15.6, -12.2], 0.7, [0.1, -0.03, 0.06]],
  [[0, 16.2, -12.9], 0.7, [0, -0.16, 0.3]],           // thin lips
  [[0.9, 16.1, -12.5], 0.6, [0, -0.1, 0.15]],
  [[0, 14.8, -12.7], 0.8, [0, 0.22, 0.2]],
  [[1.1, 14.9, -12.3], 0.7, [0, 0.12, 0.1]],
  [[3.6, 17.2, -10.6], 1.3, [0.12, 0.22, -0.46]],     // cheeks a little lifted by the smile
  [[4.7, 18.9, -9.2], 1.5, [0.12, 0, -0.25]],          // high cheekbones
  [[4.9, 15.4, -7.6], 1.9, [-0.85, 0, 0.1]],           // hollow below them
  [[4.6, 13.2, -7.5], 1.8, [-0.85, 0.05, 0]],          // a lean jaw
  [[1.3, 12.3, -11.8], 1.4, [0.05, 0.05, -0.12]],     // a firm chin
  [[1.4, 22.7, -12], 1.1, [0, 0.2, -0.1]],          // open, friendly eyebrows
  [[3.2, 23.0, -11.2], 1.2, [0, 0.16, -0.1]],
  [[4.6, 22.2, -10], 1.0, [0, -0.12, 0]],
  [[2.4, 22.1, -11.6], 0.7, [0, 0.16, 0]],
  [[2.5, 20.8, -11.6], 0.6, [0, 0.06, 0]],
];

LIFTED.alex = 0.38;   // lean arms, so his shoulder and sleeve do not puff up when he lifts them
RESHAPED.alex = (at) => {
  // How far back his outline goes at each height, seen from the side
  const BACK = [[27.5, 0], [26, -0.25], [23.6, -0.25], [22.4, 0.05], [21.4, 0], [20.3, -0.1], [19.9, -0.12], [19.2, 0.15], [18.3, 0.55], [17.8, 0.75], [17.3, 0.9], [16.0, 0.95], [15.2, 0.92], [14.7, 0.75], [14.3, 0.95], [13.9, 1.35], [13.5, 1.3], [13.0, 1.15], [12.6, 0.95], [12.1, 0.5], [9, 0]], TIP = 0.52;
  const CHIN = 1.1;   // how far the chin goes back
  // Lean, not bulky: a narrower chest, waist and hips, and thinner arms and legs. The hands and feet stay as they are.
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2]], ax = Math.abs(x), arm = smooth((ax - 13) / 6) * smooth((y + 14) / 5), leg = smooth((-44 - y) / 8) * smooth((y + 110) / 10);
    const thin = 0.24 * arm * (1 - smooth((ax - 64) / 9)), trunk = (1 - arm) * smooth((10 - y) / 6) * (1 - leg) * smooth((y + 100) / 10);
    at[i + 1] = mix(y, 3.6, thin); at[i + 2] = mix(z, 0, thin + 0.14 * trunk + 0.17 * leg);
    at[i] = x * (1 - 0.165 * trunk) + (Math.sign(x) * 9.5 - x) * 0.17 * leg;
  }
  // A slim face with a sharp jaw: the cheeks go in, the edge of the jaw stands out, and the skin under it goes in to the neck
  const JAW = [[2, 16.6], [-1.5, 15.6], [-3.2, 14.4], [-7, 13.0], [-11.5, 11.7], [-14, 11.6]];
  const jawAt = (z) => { let i = 1; while (i < JAW.length - 1 && z < JAW[i][0]) i++; const [a, b] = [JAW[i - 1], JAW[i]]; return mix(a[1], b[1], clamp((a[0] - z) / (a[0] - b[0]), 0, 1)); };
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2]], ax = Math.abs(x);
    if (y < 7 || y > 22 || ax > 8.5) continue;
    const side = smooth((ax - 1.2) / 2.2), front = smooth((0.5 - z) / 2.5), up = y - jawAt(z), ear = 1 - smooth((ax - 5.9) / 0.5) * smooth((y - 17) / 1) * smooth((z + 3.2) / 0.8);
    let wide = 0;
    wide -= mix(0.08, 0.19, smooth((18.5 - y) / 3.5) * smooth((z + 8.5) / 3)) * ax * smooth((21 - y) / 4) * smooth((up + 5) / 3);                       // slimmer all over
    wide -= 0.36 * Math.exp(-(((up - 2.5) / 1.5) ** 2)) * smooth((-1.5 - z) / 2) * smooth((z + 11) / 2.5);   // hollow cheeks
    wide += mix(0.3, 0.12, smooth((z + 7) / 4)) * Math.exp(-((up / 0.75) ** 2)) * smooth((z + 12) / 3);                      // the edge of the jaw
    wide -= 0.15 * ax * smooth((-0.35 - up) / 1.1) * smooth((up + 6) / 2.5);                   // under it
    at[i] += Math.sign(x) * wide * side * front * ear;
    at[i + 1] += 0.55 * smooth((-0.3 - up) / 1) * smooth((up + 4) / 2) * front * smooth((z + 10.5) / 2);   // and up, so there is an edge from the side too
  }
  // The chin further back: it slopes in below the lips
  for (let i = 0; i < at.length; i += 3) {
    const y = at[i + 1], z = at[i + 2];
    if (y < 7 || y > 16 || z > -5) continue;
    at[i + 2] += CHIN * smooth((15.2 - y) / 2.8) * smooth((-5 - z) / 5) * smooth((y - 8) / 3);
  }
  // The nose: a straight bridge, a round tip that points a little up, and wide round nostrils
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2]], ax = Math.abs(x), near = (a, b, c, r) => Math.exp(-((ax - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / (r * r));
    if (y < 16.8 || y > 22 || z > -11 || ax > 2.4) continue;
    const ridge = Math.exp(-((ax / 0.75) ** 2)) * smooth((-12.2 - z) / 0.5), want = mix(-12.25, -14.55, clamp((21.4 - y) / 2.9, 0, 1));
    const tip = near(0, 18.2, -14, 1.0), under = near(0.92, 17.85, -12.9, 0.42), wing = near(1.45, 18.15, -12.4, 0.62), low = near(1.4, 17.85, -12.4, 0.5), groove = near(1.12, 18.5, -13.35, 0.4), above = near(1.3, 18.95, -12.4, 0.42);
    if (y > 18.5) at[i + 2] += (want - z) * ridge * smooth((y - 18.4) / 0.6);
    at[i + 2] -= 0.42 * tip * (1 - smooth((y - 18.4) / 0.6) * ridge);
    at[i + 1] += 0.36 * tip + 0.2 * under - 0.27 * low;
    at[i] += Math.sign(x) * (0.4 * wing - 0.2 * low + 0.2 * near(0.75, 18.2, -13.9, 0.6) - 0.24 * groove - 0.2 * above);
    at[i + 2] += 0.1 * wing;
  }
  // His outline from the side, and how far back each height goes, from the bridge of the nose to the chin
  for (let i = 0; i < at.length; i += 3) {
    const y = at[i + 1], z = at[i + 2];
    if (y < 9 || y > 27.5 || z > -6.5) continue;
    let k = 1; while (k < BACK.length - 1 && y < BACK[k][0]) k++;
    const [a, b] = [BACK[k - 1], BACK[k]], under = mix(a[1], b[1], clamp((a[0] - y) / (a[0] - b[0]), 0, 1));
    at[i + 2] += mix(under, Math.min(under, TIP), smooth((-12.9 - z) / 0.7) * smooth((y - 17.2) / 0.3)) * smooth((-6.5 - z) / 4);
  }
  // A smaller nose with one straight line from between the eyes to the tip
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2]], ax = Math.abs(x);
    if (y < 16.9 || y > 21.8 || z > -11.3 || ax > 2.3) continue;
    const here = smooth((y - 17) / 0.5) * smooth((21.8 - y) / 0.6), line = mix(-12.3, -13.92, clamp((21.7 - y) / 3.05, 0, 1)) + 0.3 * smooth((18.5 - y) / 0.9);
    const ridge = Math.exp(-((ax / 0.8) ** 2)) * smooth((y - 17.7) / 0.7) * smooth((21.8 - y) / 0.3) * smooth((-11.8 - z) / 0.3);
    const small = z < -11.9 ? -11.9 + (z + 11.9) * 0.84 : z;
    at[i + 2] = mix(mix(z, small, here), line + 0.35 * ax * ax, ridge);
    at[i] = x * (1 - 0.1 * here * smooth((-11.6 - z) / 0.6));
    if (y < 18.6) at[i + 1] = mix(y, 18.6 + (y - 18.6) * 0.95, here * smooth((-12.1 - z) / 0.6)) - 0.24 * here * smooth((-12.4 - z) / 0.9) * smooth((18.6 - y) / 0.5);
  }
  for (let i = 0; i < at.length; i += 3) {
    const y = at[i + 1], k = smooth((y - 3.5) / 5) * smooth((16 - y) / 4) * smooth((11 - Math.abs(at[i])) / 3) * smooth((at[i + 2] + 9) / 3);
    at[i] *= 1 - 0.13 * k; at[i + 2] = mix(at[i + 2], -1 + (at[i + 2] + 1) * 0.93, k);
  }
};
// Marks on the skin that no other climber has: stubble, smile lines and warm cheeks. p is a spot on the head at rest.
// how: how strong the stubble, the lines and the warm colour are
PAINTED.alex = (m, how) => {
  const before = m.onBeforeCompile, uni = { value: new THREE.Vector4(how.stubble, how.lines, how.warm, 0) };
  m.customProgramCacheKey = () => "skin of alex";
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.uniforms.alex = uni;
    s.vertexShader = ("varying vec3 vRest;\n" + s.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>\nvRest = position / ${SIZE.toFixed(4)};`);
    s.fragmentShader = (`uniform vec4 alex; varying vec3 vRest;
      float hsh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float sg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
      ` + s.fragmentShader).replace("#include <alphamap_fragment>", `#include <alphamap_fragment>
      if (vRest.y > 9.0) {
        vec3 p = vRest; float ax = abs(p.x);
        vec2 q = vec2(ax, p.y);
        float front = smoothstep(-2.0, -5.0, p.z);
        // stubble: jaw, chin and above the lip
        float jaw = smoothstep(17.6, 15.4, p.y - max(ax - 2.4, 0.0) * 0.75) * smoothstep(10.2, 12.6, p.y) * smoothstep(-1.0, -4.5, p.z);
        float lip = smoothstep(0.28, 0.5, length((q - vec2(0.0, 15.5)) / vec2(2.9, 0.95)) - 0.62);
        float cheek = 1.0 - smoothstep(1.7, 0.4, length((q - vec2(3.6, 16.8)) / vec2(1.0, 1.0)));
        float grain = 0.72 + 0.56 * hsh(floor(p * 9.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.52, 0.47, 0.47), alex.x * jaw * lip * cheek * grain);
        // shade under the jaw and in the hollow of the cheek
        float jy = p.z > -3.2 ? mix(14.4, 15.9, clamp((p.z + 3.2) / 3.0, 0.0, 1.0)) : p.z > -7.0 ? mix(13.0, 14.4, (p.z + 7.0) / 3.8) : mix(11.7, 13.0, clamp((p.z + 11.5) / 4.5, 0.0, 1.0));
        float under = smoothstep(0.1, -0.9, p.y - jy) * smoothstep(-5.5, -2.0, p.y - jy) * smoothstep(1.5, -1.5, p.z);
        float hollow = exp(-pow((p.y - jy - 2.6 - 0.25 * (p.z + 6.0)) / 1.1, 2.0)) * smoothstep(-1.5, -3.5, p.z) * smoothstep(-10.0, -7.5, p.z) * smoothstep(3.0, 4.0, ax);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.54, 0.50), clamp(0.6 * under + 0.3 * hollow, 0.0, 1.0));
        // very short hair before and behind the ears
        float burn = smoothstep(19.2, 20.6, p.y + 0.3 * hsh(floor(p * 6.0))) * smoothstep(-4.9, -4.1, p.z) * smoothstep(-1.9, -2.5, p.z) * smoothstep(4.2, 4.8, ax) * smoothstep(6.5, 6.1, ax);
        float nape = smoothstep(-2.4, -2.0, p.z) * smoothstep(17.6, 19.0, p.y) * smoothstep(7.0, 6.8, ax);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.02, 0.015), max(burn, nape * 1.25) * (0.6 + 0.35 * hsh(floor(p * 11.0))) * step(0.001, alex.x));
        // lines beside the nose and mouth, and at the corners of the smile
        float up = p.y - 15.7, bow = up > 0.0 ? 0.235 : 0.15, wrap = degrees(atan(ax, -p.z - 4.0)) * 0.12;   // a bow round the side of the mouth, from the nose to beside the chin
        float off = (wrap - (3.2 - bow * up * up)) / sqrt(1.0 + 4.0 * bow * bow * up * up);   // below 0 is on the side of the mouth
        float ends = smoothstep(18.35, 17.8, p.y) * smoothstep(13.1, 14.6, p.y);
        float fold = ends * (0.62 * exp(-pow(off / 0.13, 2.0)) + 0.5 * (off < 0.0 ? exp(-pow(off / 0.4, 2.0)) : exp(-pow(off / 0.14, 2.0))));
        fold += 0.3 * exp(-pow((off - 0.65) / 0.16, 2.0)) * smoothstep(16.8, 15.8, p.y) * smoothstep(13.2, 14.4, p.y);   // a fainter one outside it
        diffuseColor.rgb *= 1.0 + 0.1 * front * ends * alex.y * exp(-pow((off - 0.42) / 0.25, 2.0));   // the cheek catches the light beside it
        float dent = exp(-pow(sg(q, vec2(2.42, 15.55), vec2(2.5, 15.8)) / 0.15, 2.0));
        float bag = exp(-pow((length((q - vec2(2.5, 21.5)) / vec2(1.55, 1.25)) - 1.0) / 0.09, 2.0)) * smoothstep(21.2, 20.7, p.y);
        float crow = exp(-pow(min(sg(q, vec2(4.15, 21.7), vec2(4.75, 22.0)), sg(q, vec2(4.15, 21.3), vec2(4.8, 21.2))) / 0.07, 2.0));
        float brow = (exp(-pow((p.y - 24.4 - 0.12 * cos(ax * 1.2)) / 0.07, 2.0)) + exp(-pow((p.y - 25.6 - 0.12 * cos(ax * 1.1)) / 0.07, 2.0))) * smoothstep(3.6, 2.0, ax);
        float dark = front * (fold * 0.85 + dent * 0.45 + bag * 0.28 + crow * 0.28 + brow * 0.16);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.42, 0.36), clamp(dark * alex.y, 0.0, 1.0));
        // the nostrils, and the soft line round the side of the nose
        float hole = exp(-pow(length(vec2((ax - 0.8 - 0.3 * (p.z + 12.45)) / 0.24, (p.z + 12.45) / 0.34)), 4.0)) * smoothstep(18.6, 18.4, p.y) * smoothstep(17.3, 17.5, p.y);
        float side = exp(-pow((length((vec2(p.z, p.y) - vec2(-12.0, 18.0)) / vec2(0.72, 0.78)) - 1.0) / 0.13, 2.0)) * smoothstep(0.95, 1.15, ax) * smoothstep(1.62, 1.45, ax) * smoothstep(17.9, 18.3, p.y);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.44, 0.38), 0.45 * side);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.16, 0.08, 0.07), 0.9 * hole);
        // warm cheeks, nose and ears
        float warm = front * (0.8 * exp(-pow(length((q - vec2(3.6, 18.6)) / vec2(1.5, 1.2)), 2.0)) + 0.8 * exp(-pow(length((q - vec2(0.0, 18.3)) / vec2(1.1, 1.3)), 2.0))) + 0.8 * smoothstep(6.3, 7.6, ax);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03, 0.80, 0.74), warm * alex.z);
      }`);
  };
};

// ---------- Clothes ----------

CUTS.alexSlim = [[-38, 0.97, 0.9, 0.2], [-46, 1.0, 0.95, 0.5], [-60, 0.97, 0.88, 1.3], [-78, 0.94, 0.8, 2.4], [-92, 0.94, 0.78, 3], [-113, 0.94, 0.78, 3]];
PATTERNS.alexPants = `
    c = line(c, A, abs(turn) - 1.57, 0.03);
    c = line(c, B, p.y + 38.2, 0.22);
    c = line(c, A, p.y + 90.6, 0.16);
    if (p.z < 0.0) { c = line(c, A, max(abs(p.x) - 0.1, -50.0 - p.y), 0.16); c = line(c, A, length(vec2(abs(p.x) - 18.0, (p.y + 33.0) * 0.75)) - 9.0, 0.22); }
    if (p.z > 0.0) c = line(c, A, max(abs(abs(p.x) - 9.0) - 4.6, abs(p.y + 47.0) - 5.0), 0.16);
    c = line(c, A, max(abs(p.y + 74.0 - 0.12 * side * side) - 0.05, abs(side) - 0.9), 0.12);`;
GARMENTS.alexTee = (item) => ({ ...GARMENTS.tee(item), ease: 1.2, edge: (x, y) => Math.hypot(x, (y - 14.8) / 1.13) - 7.1 });
KITS.push(
  { id: "kit-alex-tee", slot: "top", make: "alexTee", color: "#cf1219", trim: "#b30e15" },
  { id: "kit-alex-black", slot: "pants", make: "track", cut: "alexSlim", hem: -92.5, pattern: "alexPants", color: "#1c1c20", A: "#0c0c0e", B: "#111114" },
);
KITS.push({ id: "bag-alex", slot: "bag", make: "bag", name: "Alex", price: 0, rim: "#4b4e57", strap: "#17171a", slim: 0.945, parts: (add) => { loops(add, "#17171a"); toggle(add, 5.5, -3.2, 1.8); },
  draw: (g, w, h) => {
    plain(g, w, h, "#f6d62c", "#eec31a");
    measured(g, w, h);
    fillShape(g, "#1d1d21", [[-18, 8.6], [-9, 8.9], [0, 8.6], [9, 8.9], [18, 8.6], [18, 16], [-18, 16]]);   // black at the bottom
    drawLine(g, "#0e0e10", 0.16, [[-18, 8.6], [-9, 8.9], [0, 8.6], [9, 8.9], [18, 8.6]]);
    fillShape(g, "#fbe981", [[-18, 0], [18, 0], [18, 1.6], [6, 2.5], [-5, 1.7], [-18, 1.6]]);
    drawLine(g, "#c79c12", 0.13, [[-18, 1.6], [-5, 1.7], [6, 2.5], [18, 1.6]]);
  } });

// ---------- Shoes ----------

// They have laces, so they are not made like the other pairs, see shoeShape() in clothes.js. This gives [the left one, the right one]
OWN_SHOES[7] = (() => {
  const LIME = "#b9e01c", LACES = [[-4.2, 1], [-6.0, -1], [-7.8, 1], [-9.5, -1], [-11.9, 0], [-13.0, 0]];
  let made;
  return () => {
    if (made) return made;
    // Higher around the ankle than the other shoes, and stiff and flat below
    const top = heights([-2, 6.4], [-5, 4.0], [-10.6, 0.5], [-15.4, -1.9], [-18, -2.6]), collar = heights([6.4, 3.7], [2, 2.7], [-2, 4.4], [-6, 6.4]);
    const upper = (x, y, z) => {
      const low = flatSole(z), up = y - low, rand = 0.2 * (1 - smooth((up - 0.75) / 0.3));
      const side = soleDistance(x, z) + 0.35 + 0.012 * Math.max(up - 2.5, 0) ** 2 + 0.25 * (1 - smooth(up / 1.6)) - rand;
      return softMax(softMax(roundEdge(side, y - top(z) + 0.05 * (x - 0.4) ** 2, 3), low - y, 0.9), y - collar(z), 0.6);
    };
    const loop = (across) => { const [wide, high, back, tall, deep] = [0.9, 4.5, 5.6, 2.5, 1.0]; return {
      shape: (x, y, z) => {
        const h = (y - high) / tall, b = (z - back - (y - high) * 0.12) / deep, r = Math.hypot(h, b) || 1e-6;
        return softMax(Math.abs(((r - 1) * r) / Math.hypot(h / tall, b / deep)) - 0.3, Math.abs(x - across) - wide, 0.25);
      },
      a: [across, high - tall / 2, back - 0.3], b: [across, high + tall / 2, back + 0.2], ra: 1.6 }; };
    const s = { parts: [{ shape: upper, a: [0.4, 0, 3], b: [0.4, -1, -14], ra: 7 }], carve: [{ shape: (x, y, z) => Math.max(soleDistance(x, z) + 1.15, -1.5 - y, -3.6 - z) }], more: [loop(1.85), loop(-1.35)], step: 0.36 };
    const geometry = makeShape(s.parts, s);

    // The picture from the side, in the measurements of SHOE_PICTURES. The left half is the outside and the right half the inside
    const pictureOfSide = (flip) => makeTexture(makeCanvas(1920, 670, (g) => { for (const inner of [0, 1]) {
      g.save(); g.beginPath(); g.rect(960 * inner, 0, 960, 670); g.clip(); g.translate(960 * inner, 0);
      if (inner) { g.translate(960, 0); g.scale(-1, 1); }
      g.translate(50, 160); g.lineCap = g.lineJoin = "round";
      const { area, stroke } = shoeKit(g), grey = "#a3a8a8", ochre = "#8d8048", rubber = "#29292c", edge = "#151517", r = makeRandom(5);
      area(grey, -60, -160, 920, -160, 920, 510, -60, 510);
      for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.08)"; g.fillRect(r() * 980 - 60, r() * 670 - 160, 3, 3); }   // suede
      const dashes = (...p) => { g.setLineDash([7, 7]); stroke("#e2e4e0", 3, ...p); g.setLineDash([]); };
      if (inner) { area(ochre, 100, -160, 700, -160, 640, 222, 610, 226, 520, 160, 400, 82, 300, 42, 200, 30, 130, 66, 100, 70); dashes(610, 240, 520, 176, 400, 98, 330, 66); }
      else {
        area(ochre, 100, 190, 100, -160, 700, -160, 640, 240, 612, 268, 527, 236, 416, 180, 306, 122, 199, 105, 165, 128, 146, 190);
        dashes(600, 276, 527, 250, 416, 194, 306, 136, 210, 120);
        for (const [x, y] of [[330, 60], [430, 110], [520, 160]]) dashes(x, y, x - 34, y + 100);
        stroke("#4d5050", 4, 262, 124, 280, 150, 262, 170, 276, 196, 268, 224); stroke("#4d5050", 4, 306, 132, 300, 160, 326, 176, 312, 204, 330, 214);   // the outline of a mountain wall
      }
      // Rubber around the toes, along the side and behind the heel
      area(rubber, 270, 260, 291, 240, 338, 212, 416, 214, 527, 236, 590, 252, 650, 240, 720, 216, 790, 190, 920, 160, 920, 510, 200, 510);
      stroke(edge, 5, 270, 260, 291, 240, 338, 212, 416, 214, 527, 236, 590, 252, 650, 240, 720, 216, 760, 200);
      area(rubber, -60, 90, 46, 120, 50, 240, 62, 335, 120, 362, 300, 372, 300, 510, -60, 510);
      stroke(edge, 5, 46, 150, 50, 240, 62, 335, 120, 362, 250, 370);
      for (let i = 0; i < 160; i++) stroke("rgba(255,255,255,.05)", 2, ...((x, y) => [x, y, x + 20 + r() * 40, y - 8 + r() * 12])(r() * 880, 320 + r() * 90));
      // A little window with holes
      area("#7f8383", 326, 276, 362, 262, 464, 296, 470, 322, 440, 338, 392, 326);
      g.fillStyle = "#1b1b1d";
      for (const [x, y] of [[366, 280], [394, 288], [422, 298], [450, 308], [384, 306], [412, 316], [440, 324]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
      // The band over the heel, with the name
      area("#1f1f22", 20, 116, 134, 150, 490, 372, 480, 398, 285, 398, 30, 200);
      stroke("#0d0d0f", 4, 134, 150, 490, 372); stroke("#0d0d0f", 4, 30, 200, 285, 398);
      g.save(); g.translate(238, 270); const back = Boolean(inner) !== flip; if (back) g.scale(-1, 1); g.rotate(back ? -0.59 : 0.59);
      g.fillStyle = LIME; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 46px 'Arial Rounded MT Bold', 'Trebuchet MS', Arial, sans-serif"; g.fillText("LA GURTIVA", 0, 0, 312); g.restore();
      stroke("#0a0a0b", 7, -60, 372, 290, 392, 420, 388, 920, 382);   // where the sole begins
      g.restore();
    } }));
    const picture = pictureOfSide(false);
    // From above: across is x from -6 to 6, down is z from 0 to -18. Where nothing is drawn the side shows.
    const above = makeTexture(makeCanvas(768, 1152, (g) => {
      g.scale(64, 64); g.translate(6, 0); g.lineCap = g.lineJoin = "round";
      const { area, stroke } = shoeKit(g);
      area("#8d8048", -3.3, 0, 3.7, 0, 3.4, 9, 3.0, 11, 2.0, 11.4, -1.6, 11.4, -2.8, 11, -3.1, 9);
      area("#29292c", -6, 13.2, 6, 13.2, 6, 18, -6, 18);
      area("#a3a8a8", 2.4, 10.6, 3.6, 10.4, 3.9, 12.9, 1.8, 14.3, 0.1, 15.9, -1.5, 14.3, -3.9, 12.9, -3.7, 10.4, -2, 10.6);
      stroke("#0f0f11", 0.12, 3.9, 12.9, 1.8, 14.3, 0.1, 15.9, 0.05, 16.6); stroke("#0f0f11", 0.12, 0.1, 15.9, -1.5, 14.3, -3.9, 12.9);
      area("#8d8048", -1.75, 10, 2.15, 10, 1.7, 13.2, 0.3, 13.6, -1.2, 13.2);
      area("#242428", -1.9, 0, 2.3, 0, 2.1, 10.4, 0.2, 10.8, -1.7, 10.4);
      area("#4c4d52", -0.5, 0, 0.9, 0, 0.9, 7.6, -0.5, 7.6);
      for (const s of [-1.95, 2.35]) stroke("#5c532c", 0.12, s, 2, s * 0.93, 10.4);
      area(LIME, -2.6, 11.0, -1.75, 11.0, -1.35, 13.2, -2.0, 13.5, -2.6, 12.9);
    }));
    const loopPicture = makeTexture(makeCanvas(128, 512, (g, w, h) => {
      g.fillStyle = "#2f3034"; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) { g.fillStyle = "rgba(255,255,255,.10)"; g.fillRect(0, y, w, 3); }
      g.fillStyle = LIME; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
      g.translate(w / 2, h * 0.52); g.rotate(Math.PI / 2); g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 74px 'Trebuchet MS', Arial, sans-serif"; g.fillText("GURTIVA", 0, 4, 330);
    }));
    const material = new THREE.MeshStandardMaterial({ roughness: 0.78 });
    material.customProgramCacheKey = () => "alexshoe";
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { sidePic: { value: picture }, topPic: { value: above }, loopPic: { value: loopPicture } });
      s.vertexShader = ("varying vec3 vRest; varying vec3 vFace;\n" + s.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position; vFace = normal;");
      s.fragmentShader = ("varying vec3 vRest; varying vec3 vFace; uniform sampler2D sidePic, topPic, loopPic;\n" + s.fragmentShader).replace("#include <color_fragment>", `
        vec3 p = vRest;
        vec2 on = clamp(vec2((65.0 + (6.8 - p.z) * 34.0) / 960.0, 1.0 - (570.0 - (p.y + 6.8) * 37.0) / 670.0), 0.003, 0.997);
        if (p.x < 0.0) on.x = 2.0 - on.x;
        on.x *= 0.5;
        float blur = log2(max(length(fwidth(p)) * 30.0, 1.0));
        vec3 c = textureLod(sidePic, on, blur).rgb;
        vec4 t = textureLod(topPic, vec2((p.x + 6.0) / 12.0, 1.0 + p.z / 18.0), max(blur - 0.2, 0.0));
        if (p.z < -1.5 && vFace.y > 0.05) c = mix(c, t.rgb / max(t.a, 0.01), smoothstep(0.4, 0.6, t.a));
        if (p.y < -6.25) c = vec3(0.02);
        // The two loops: lime inside, and dark with the name outside
        float band = max(smoothstep(3.0, 3.1, p.y) * step(4.6, p.z), smoothstep(2.0, 2.1, p.y) * step(5.75, p.z)) * step(abs(p.x - (p.x > 0.25 ? 1.85 : -1.35)), 1.05), mid = p.x > 0.25 ? 1.85 : -1.35;
        float insideLoop = step(length(vec2((p.y - 4.5) / 2.5, (p.z - 5.6 - (p.y - 4.5) * 0.12) / 1.0)), 0.99);
        vec3 l = mix(textureLod(loopPic, vec2(clamp((vFace.z < 0.0 ? -1.0 : 1.0) * (p.x - mid) / 1.9 + 0.5, 0.0, 1.0), (p.y - 2.2) / 4.8), blur * 0.6).rgb, vec3(0.48, 0.74, 0.012), insideLoop);
        diffuseColor.rgb = mix(c, l, band);`);
    };
    // Laces: they lie on the shoe, and cross from one side to the other
    const cord = makeTexture(makeCanvas(64, 32, (g) => { g.fillStyle = "#26262a"; g.fillRect(0, 0, 64, 32); g.fillStyle = "#c3cf3a"; for (const [x, y] of [[4, 2], [36, 10], [20, 18], [52, 26]]) g.fillRect(x, y, 13, 4); }), true);
    cord.repeat.set(9, 2);
    const ray = new THREE.Raycaster(), solid = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const onTop = (x, z) => { ray.set(new THREE.Vector3(x, 12, z), new THREE.Vector3(0, -1, 0)); const hit = ray.intersectObject(solid)[0]; return hit ? hit.point.y : top(z); };
    const line = (x1, z1, x2, z2) => {
      const at = Array.from({ length: 13 }, (_, i) => { const t = i / 12, x = mix(x1, x2, t), z = mix(z1, z2, t); return new THREE.Vector3(x, onTop(x, z) + 0.2 - (i === 0 || i === 12 ? 0.35 : 0) + 0.12 * Math.sin(t * Math.PI), z); });
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 30, 0.22, 8);
    };
    const half = (z) => mix(2.75, 2.0, clamp((-z - 3) / 10, 0, 1)), laces = [];
    LACES.forEach(([z, way], i) => {
      const w = half(z);
      if (!way) { laces.push(line(0.25 - w, z, 0.25 + w, z + 0.15)); return; }
      laces.push(line(0.25 - w, z, 0.25 + w, z - 1.05)); laces.push(line(0.25 + w, z, 0.25 - w, z - 1.05));
    });
    // A bow at the top
    const bow = (points) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, z, up]) => new THREE.Vector3(x, onTop(clamp(x, -3, 3.4), z) + up, z))), 40, 0.19, 8);
    laces.push(bow([[0.25, -4.1, 0.6], [1.8, -3.9, 0.9], [3.1, -4.8, 0.7], [2.2, -5.5, 0.6], [0.3, -4.3, 0.6]]), bow([[0.25, -4.1, 0.6], [-1.3, -3.9, 0.9], [-2.6, -4.8, 0.7], [-1.7, -5.5, 0.6], [0.2, -4.3, 0.6]]));
    const laceMaterial = new THREE.MeshStandardMaterial({ map: cord, roughness: 0.9 });
    const mirrored = (g) => { const m = g.clone().scale(-1, 1, 1); m.index.array.reverse(); return m; };
    return (made = [mirrored(geometry), geometry].map((g, i) => ({ geometry: g, material: i ? material : leftOf(material), laces: laces.map((l) => (i ? l : mirrored(l))), laceMaterial })));
    // The left shoe is drawn with x the other way round. Its letters have to be turned back
    function leftOf(m) {
      const n = m.clone();
      n.customProgramCacheKey = () => "alexshoeleft";
      n.onBeforeCompile = (s) => {
        m.onBeforeCompile(s);
        s.vertexShader = s.vertexShader.replace("vRest = position; vFace = normal;", "vRest = position * vec3(-1.0, 1.0, 1.0); vFace = normal * vec3(-1.0, 1.0, 1.0);");
        s.fragmentShader = s.fragmentShader.replace("(vFace.z < 0.0 ? -1.0 : 1.0)", "(vFace.z < 0.0 ? 1.0 : -1.0)").replace("sidePic, on, blur", "sideLeft, on, blur").replace("sidePic,", "sidePic, sideLeft,");
        s.uniforms.sideLeft = { value: pictureOfSide(true) };
      };
      return n;
    }
  };
})();
