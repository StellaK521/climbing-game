// The climber's clothes, hair and feet, and what the clothes shop sells.
//
// To add something to the shop, add a line to CLOTHES. only: "girl" sells it to the girl alone. "make" says which shape to use,
// and the colours after it are given to that shape. New shapes go in GARMENTS.
//
// Measurements: her chest is at 0, 0, 0. y is up, x is to the side and -z is the front.
// Shoulders are at y 4, hips at y -42, knees at y -75 and ankles at y -108.

const LOOK = {
  skin: "#d8a07c", blush: "#d58a70", lips: "#b9655a", eyes: "#4b3120",
  hair: "#6a4327", hairDark: "#4c2d18", hairTies: "#f0803c",
};

const both = (make) => [-1, 1].flatMap((s) => make(s, s < 0 ? "Left" : "Right"));

// Trousers made from panels of different colours. A pattern is a bit of shader code that
// colours one spot of the cloth, so the edges stay sharp. It can use:
//   p     the spot (see the measurements above)
//   side  -1 on the inside of the leg, 0 in the middle, 1 on the outside
//   turn  the angle around the leg: 0 at the front, 1.57 on the outside, 3.14 at the back
//   c     the colour, starting as the main colour of the trousers
//   over(c, colour, d)      paints where d is more than 0
//   line(c, colour, d, w)   paints a line where d is 0
//   A, B, C                 the other colours of the trousers
const PATTERNS = {
  // Denim: a soft fade on the thighs, stitched seams and pockets
  denim: `
    c *= 0.93 + 0.07 * sin(p.y * 9.0 + p.x * 2.0) * sin(p.x * 11.0);
    c = mix(c, A, 0.55 * exp(-pow(turn * 1.1, 2.0)) * smoothstep(-97.0, -60.0, p.y) * smoothstep(-40.0, -52.0, p.y));
    c = line(c, B, abs(turn) - 1.6, 0.05);
    if (p.z < 0.0) c = line(c, C, length(vec2(abs(p.x) - 17.0, (p.y + 32.0) * 0.8)) - 9.0, 0.35);
    if (p.z > 0.0) c = line(c, C, max(abs(abs(p.x) - 7.6) - 4.4, abs(p.y + 46.0) - 4.6), 0.3);
    c = line(c, C, p.y + 34.8, 0.3);
    c = line(c, B, p.y + 103.4, 0.5);`,
  // A dark stripe down the outside of each leg with white piping, and a drawcord
  sideStripe: `
    float back = mix(1.42, 2.7, smoothstep(-60.0, -46.0, p.y));
    c = over(c, A, min(turn - 0.62, back - turn));
    c = line(c, B, turn - 0.62, 0.075);
    c = over(c, C, p.y + 34.6);
    c = cord(c, A, p);`,
  // Light at the hips and between the legs, dark from the thighs down
  halfAndHalf: `
    float inner = mix(-0.12, -1.25, clamp((-47.0 - p.y) / 25.0, 0.0, 1.0));
    float down = min(side - inner, -48.5 + 4.0 * side - p.y);
    c = over(c, A, down);
    c = line(c, B, down, 0.05);
    c = over(c, C, p.y + 34.6);
    c = cord(c, B, p);`,
  // A dark band from the hips that sweeps across to the inside of the knee, with white piping
  sweep: `
    float low = clamp((-48.0 - p.y) / 27.0, 0.0, 2.0), high = clamp((-54.0 - p.y) / 31.0, 0.0, 2.0);
    float upper = side - mix(0.42, -1.15, low * low * 0.35 + low * 0.65);
    float lower = mix(1.25, -1.15, high * high * 0.25 + high * 0.75) - side;
    c = over(c, A, min(upper, lower));
    c = line(c, B, upper, 0.07);
    c = line(c, B, lower, 0.07);
    c = over(c, C, p.y + 34.6);
    c = cord(c, A, p);`,
  // Pale, with a curved panel and band on the hips, a zip, and dark patches inside the shins
  desert: `
    float curve = mix(-50.0, -69.0, smoothstep(0.1, 2.1, turn));
    float panel = min(turn - 0.3, 2.35 - turn);
    c = over(c, B, min(panel, p.y - curve + 8.0));
    c = over(c, A, min(panel, p.y - curve));
    c = over(c, A, min(-0.45 - side, -82.0 - p.y - 7.0 * side));
    if (p.y < -39.0 && p.y > -53.0) { c = line(c, B, turn - 1.0, 0.13); c = line(c, C, turn - 1.0, 0.035); }
    c = cord(c, B, p);`,
};

Object.assign(PATTERNS, {
  // Soft parachute cloth with darts at the knees, seams and a dark cord
  parachute: `
    c *= 0.97 + 0.05 * sin(p.y * 0.8 + turn * 3.0) * sin(p.y * 0.31 - turn * 2.0);
    c = line(c, A, abs(turn) - 1.5, 0.04);
    if (p.z < 0.0) {
      c = line(c, A, p.y + 71.0 + side * 7.0, 0.3);
      c = line(c, A, p.y + 78.0 + side * 9.0, 0.3);
      c = line(c, A, max(abs(side - 0.42) - 0.42, abs(p.y + 49.0) - 6.5), 0.3);
    }
    c = over(c, C, p.y + 34.6);
    c = cord(c, B, p);`,
  // One wide pale stripe with a blue edge, down one leg only
  oneStripe: `
    if (p.x < 0.0) {
      float sway = 0.95 + 0.16 * sin(p.y * 0.075);
      c = over(c, B, 0.42 - abs(turn - sway));
      c = over(c, A, 0.27 - abs(turn - sway + 0.06));
    }
    c = line(c, C, p.y + 38.0 + abs(p.x) * 0.12, 0.35);`,
});

const patternMaterial = ({ pattern, color, A, B, C }) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
  const code = PATTERNS[pattern];
  m.customProgramCacheKey = () => pattern;
  m.onBeforeCompile = (shader) => {
    [["A", A], ["B", B], ["C", C]].forEach(([k, v]) => { shader.uniforms["colour" + k] = { value: new THREE.Color(v) }; });
    shader.vertexShader = ("varying vec3 vRest;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>\nvRest = position / ${SIZE.toFixed(3)};`);
    shader.fragmentShader = (`varying vec3 vRest;
      uniform vec3 colourA; uniform vec3 colourB; uniform vec3 colourC;
      vec3 over(vec3 c, vec3 colour, float d) { float w = min(fwidth(d) * 0.75, 1.2) + 0.0001; return mix(c, colour, smoothstep(-w, w, d)); }
      vec3 line(vec3 c, vec3 colour, float d, float w) { return over(c, colour, w - abs(d)); }
      vec3 cord(vec3 c, vec3 colour, vec3 p) {
        if (p.z > 0.0 || p.y < -52.0 + step(0.0, p.x) * 3.0) return c;
        return line(c, colour, abs(p.x) - 2.0 - (-31.0 - p.y) * 0.1 - sin(p.y * 0.55 + step(0.0, p.x) * 2.0) * 0.8, 0.5);
      }
      ` + shader.fragmentShader).replace("#include <color_fragment>", `
      {
        vec3 p = vRest, c = diffuseColor.rgb, A = colourA, B = colourB, C = colourC;
        float middle = mix(8.6, 12.4, clamp((-46.0 - p.y) / 28.0, 0.0, 1.0));
        float side = clamp((abs(p.x) - middle) / 9.8, -1.3, 1.3);
        float turn = atan(abs(p.x) - middle, -p.z);
        ${code}
        diffuseColor.rgb = c;
      }`);
  };
  return m;
};

// The picture on the back of the "Keep climbing" tee: two taped hands reaching for the same hold
function drawKeepClimbing(g, size) {
  const ink = "#33241a", cream = "#fff3d8";
  g.lineJoin = g.lineCap = "round";
  g.translate(size / 2, 0);
  // The hold
  g.fillStyle = "#8f4f24";
  g.strokeStyle = ink;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(-92, 128); g.quadraticCurveTo(-112, 62, -44, 52); g.quadraticCurveTo(6, 24, 52, 54); g.quadraticCurveTo(114, 66, 92, 128); g.quadraticCurveTo(0, 158, -92, 128);
  g.fill(); g.stroke();
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.translate(128, 322);
    g.rotate(-0.2);
    const limb = (x1, y1, x2, y2, wide) => {
      for (const [w, colour] of [[wide + 15, ink], [wide, cream]]) { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    };
    const fingers = [[-36, -76, -44, -168], [-12, -86, -14, -194], [13, -84, 17, -182], [36, -70, 45, -148]];
    limb(6, 86, 2, 6, 58);
    limb(-44, -8, -82, -66, 25);
    for (const f of fingers) limb(...f, 23);
    g.fillStyle = cream;
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.beginPath(); g.roundRect(-54, -92, 110, 118, 34); g.stroke(); g.fill();
    for (const f of fingers) { g.strokeStyle = cream; g.lineWidth = 23; g.beginPath(); g.moveTo(f[0], f[1]); g.lineTo(mix(f[0], f[2], 0.4), mix(f[1], f[3], 0.4)); g.stroke(); }
    g.lineWidth = 58; g.beginPath(); g.moveTo(5, 60); g.lineTo(2, 0); g.stroke();
    g.lineWidth = 25; g.beginPath(); g.moveTo(-34, 6); g.lineTo(-60, -34); g.stroke();
    // Tape
    g.lineCap = "butt";
    fingers.forEach((f, i) => {
      g.strokeStyle = ["#d9482b", "#2f7f86", "#d9482b", "#2f7f86"][i];
      g.lineWidth = 25;
      for (const t of i % 2 ? [0.42, 0.72] : [0.58]) { g.beginPath(); g.moveTo(mix(f[0], f[2], t), mix(f[1], f[3], t)); g.lineTo(mix(f[0], f[2], t + 0.17), mix(f[1], f[3], t + 0.17)); g.stroke(); }
    });
    g.restore();
  }
  g.fillStyle = ink;
  g.textAlign = "center";
  g.font = "900 64px 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
  g.fillText("KEEP CLIMBING", 0, 494, 480);
}
function printMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const picture = makeTexture(makeCanvas(512, 512, drawKeepClimbing));
  m.customProgramCacheKey = () => "print";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.picture = { value: picture };
    shader.vertexShader = ("varying vec3 vRest;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>\nvRest = position / ${SIZE.toFixed(3)};`);
    shader.fragmentShader = ("varying vec3 vRest; uniform sampler2D picture;\n" + shader.fragmentShader).replace("#include <color_fragment>", `#include <color_fragment>
      vec2 spotOnShirt = vec2(vRest.x / 29.0 + 0.5, (vRest.y + 30.0) / 29.0);
      vec4 ink = texture2D(picture, clamp(spotOnShirt, 0.0, 1.0));
      if (vRest.z > 2.0 && abs(spotOnShirt.x - 0.5) < 0.5 && abs(spotOnShirt.y - 0.5) < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb / max(ink.a, 0.001), ink.a);`);
  };
  return m;
}

const HIPS = [
  { a: [-4.5, -31, 0], b: [4.5, -31, 0], ra: 11, squash: [1, 0.7, 0.82], bone: "hips" },
  { a: [-6.5, -43, 1.2], b: [6.5, -43, 1.2], ra: 12.6, squash: [1, 1, 0.92], bone: "hips" },
];
const clothFolds = (loose, cuffAt) => (x, y, z) => {
  const around = Math.atan2(z, Math.abs(x) - 12);
  const waist = Math.exp(-(((y + 31) / 4) ** 2)) * Math.sin(Math.atan2(z, x) * 26) * 0.5;
  const cuff = smooth((cuffAt - y) / 6) * Math.sin(around * 13) * 0.5;
  return waist + cuff + loose * smooth((-y - 48) / 14) * (Math.sin(y * 0.36 + Math.sin(around * 2) * 1.7) * 0.5 + Math.sin(y * 0.62 - around * 3 + 1) * 0.3);
};

const GARMENTS = {
  // A tank top: a tee without sleeves, cut out at the neck and arms
  tank: ({ color, trim = color }) => ({
    sleeveless: true,
    parts: [
      { a: [-6, 1, 0.4], b: [6, 1, 0.4], ra: 11.6, squash: [1, 1, 0.8], bone: "chest" },
      { a: [-4.5, -13, 0.4], b: [4.5, -13, 0.4], ra: 11.6, squash: [1, 1, 0.78], bone: "chest" },
      { a: [0, -18, 0.6], b: [0, -35.5, 0.6], ra: 14.6, rb: 16.4, squash: [1, 1, 0.74], bone: "hips", cut: true },
    ],
    carve: [
      { a: [0, 13.5, -5], b: [0, 15, 6], ra: 7.4, squash: [0.95, 1.35, 1] },
      { a: [-19.4, 2.6, -16], b: [-19.4, 2.6, 16], ra: 8, squash: [1, 1.35, 1] },
      { a: [19.4, 2.6, -16], b: [19.4, 2.6, 16], ra: 8, squash: [1, 1.35, 1] },
    ],
    blend: 5, step: 1,
    ripple: (x, y, z) => Math.sin(y * 0.42 + Math.abs(x) * 0.3 + Math.sin(x * 0.21 + z * 0.3) * 1.6) * 0.32 * smooth((-y - 12) / 16),
    paint: (x, y, z) => {
      // The neck and armholes have a sewn edge
      const neck = Math.hypot(x / 0.95, (y - 14) / 1.35) - 7.4, arm = Math.hypot(Math.abs(x) - 19.4, (y - 2.6) / 1.35) - 8;
      return Math.min(neck, arm) < 1.5 || y < -33.6 ? trim : color;
    },
  }),

  // A short top with thin straps that meet at the back
  strappy: ({ color, trim }) => ({
    sleeveless: true, short: true,
    parts: [
      { a: [-6, 0, 0.4], b: [6, 0, 0.4], ra: 11.5, squash: [1, 1, 0.8], bone: "chest" },
      { a: [0, -2, 0.4], b: [0, -15.5, 0.4], ra: 16.4, rb: 15.6, squash: [1, 1, 0.62], bone: "chest", cut: true },
    ],
    carve: [
      { box: [0, 14, 0], size: [30, 11.6, 30] },
      { a: [-19.6, 2, -16], b: [-17, 2, 16], ra: 7.4 }, { a: [19.6, 2, -16], b: [17, 2, 16], ra: 7.4 },
      { a: [0, 5, -20], b: [0, 5, 0], ra: 5.4, squash: [1.2, 1, 1] },
    ],
    more: [
      ...both((s) => [
        { a: [s * 7.4, 0, -8.8], b: [s * 7.4, 6.6, -6.9], ra: 0.95 }, { a: [s * 7.4, 6.6, -6.9], b: [s * 7, 11.1, -1.6], ra: 0.95 },
        { a: [s * 7, 11.1, -1.6], b: [s * 6, 10.4, 4], ra: 0.95 }, { a: [s * 6, 10.4, 4], b: [s * 3, 5.6, 8.2], ra: 0.95 },
        { a: [s * 3, 5.6, 8.2], b: [s * 0.8, 0.4, 9.2], ra: 1 },
      ]),
      { a: [0, 0.8, 9], b: [0, -4, 9], ra: 2, rb: 4, squash: [1, 1, 0.4] },
    ].map((p) => ({ ...p, bone: "chest" })),
    blend: 3, step: 0.8,
    paint: (x, y) => (y < -13.6 ? trim : color),
  }),

  // A short, close-fitting tee
  fitted: ({ color }) => ({
    parts: [
      { a: [-7, 0.4, 0.4], b: [7, 0.4, 0.4], ra: 11.4, squash: [1, 1, 0.77], bone: "chest" },
      { a: [-4.5, -14, 0.4], b: [4.5, -14, 0.4], ra: 11.6, squash: [1, 1, 0.79], bone: "chest" },
      { a: [0, -18, 0.6], b: [0, -33.5, 0.6], ra: 14.8, rb: 16, squash: [1, 1, 0.74], bone: "hips", cut: true },
      ...both((s, name) => [{ a: [s * 12, 3.6, 0], b: [s * 30, 3, 0], ra: 7.2, rb: 7.2, bone: "arm" + name, cut: true }]),
    ],
    blend: 5.5, step: 1.1,
    ripple: (x, y, z) => Math.sin(y * 0.42 + Math.abs(x) * 0.3 + Math.sin(x * 0.21 + z * 0.3) * 1.6) * 0.4 * smooth((-y - 12) / 16),
    paint: () => color,
  }),

  // Close at the hips and wide at the feet
  flare: (item) => ({
    parts: [
      { a: [-4.2, -32, 0.2], b: [4.2, -32, 0.2], ra: 10.8, squash: [1, 0.6, 0.8], bone: "hips" },
      { a: [-6, -42, 1.4], b: [6, -42, 1.4], ra: 11.2, squash: [1, 1, 0.9], bone: "hips" },
      ...both((s, name) => [
        { a: [s * 8.6, -46, 0.6], b: [s * 10.4, -75, 0], ra: 9.4, rb: 7.8, bone: "thigh" + name },
        { a: [s * 10.4, -75, 0], b: [s * 11.4, -107, 0.4], ra: 7.8, rb: 10, bone: "shin" + name, cut: true },
      ]),
    ],
    blend: 2.6, step: 1.1,
    ripple: (x, y, z) => smooth((-y - 60) / 20) * Math.sin(Math.atan2(z, Math.abs(x) - 11) * 4 + y * 0.05) * 0.4,
    material: patternMaterial(item),
  }),

  // Skinny jeans
  skinny: (item) => ({
    parts: [
      { a: [-4.2, -32, 0.2], b: [4.2, -32, 0.2], ra: 10.6, squash: [1, 0.6, 0.8], bone: "hips" },
      { a: [-6, -42, 1.4], b: [6, -42, 1.4], ra: 11, squash: [1, 1, 0.9], bone: "hips" },
      ...both((s, name) => [
        { a: [s * 8.3, -46, 0.6], b: [s * 9.6, -75, 0], ra: 8.9, rb: 6.1, bone: "thigh" + name },
        { a: [s * 9.6, -75, 0], b: [s * 10, -88, 0.9], ra: 6.1, rb: 5.9, bone: "shin" + name },
        { a: [s * 10, -88, 0.9], b: [s * 10.4, -105, 0.3], ra: 5.9, rb: 4.5, bone: "shin" + name, cut: true },
      ]),
    ],
    blend: 2.6, step: 1.05,
    ripple: (x, y, z) => {
      // Small creases behind the knees and at the ankles
      const around = Math.atan2(z, Math.abs(x) - 9.5);
      return (Math.exp(-(((y + 75) / 6) ** 2)) + smooth((-y - 95) / 8)) * Math.sin(y * 1.5 + around) * 0.22;
    },
    material: patternMaterial(item),
  }),

  // Wide, straight track trousers
  track: (item) => ({
    parts: [
      ...HIPS,
      ...both((s, name) => [
        { a: [s * 9.4, -46, 0.6], b: [s * 12.6, -74, 0], ra: 10.8, rb: 10.6, bone: "thigh" + name },
        { a: [s * 12.6, -76, 0], b: [s * 12, -106.5, 0.4], ra: 10.6, rb: 9.6, bone: "shin" + name, cut: true },
      ]),
    ],
    blend: 2.6, step: 1.15,
    ripple: clothFolds(0.85, -130),
    material: patternMaterial(item),
  }),

  // Very full trousers, gathered at the ankles
  balloon: (item) => ({
    parts: [
      ...HIPS,
      ...both((s, name) => [
        { a: [s * 9.9, -46, 0.6], b: [s * 14, -74, 0], ra: 10.8, rb: 11, bone: "thigh" + name },
        { a: [s * 14, -76, 0], b: [s * 14, -95, 0.8], ra: 11, rb: 11.6, bone: "shin" + name },
        { a: [s * 14, -95, 0.8], b: [s * 11.4, -106, 0.6], ra: 11.2, rb: 5.6, bone: "shin" + name },
      ]),
    ],
    blend: 2.6, step: 1.15,
    ripple: clothFolds(1, -98),
    material: patternMaterial(item),
  }),

  // A loose T-shirt
  tee: ({ color, trim = color, stripe, print }) => ({
    parts: [
      { a: [-7.5, 0.5, 0.4], b: [7.5, 0.5, 0.4], ra: 11.6, squash: [1, 1, 0.76], bone: "chest" },
      { a: [-4.5, -15, 0.4], b: [4.5, -15, 0.4], ra: 12.2, squash: [1, 1, 0.8], bone: "chest" },
      { a: [0, -20, 0.6], b: [0, -34, 0.6], ra: 16.4, rb: 17.4, squash: [1, 1, 0.74], bone: "hips", cut: true },
      ...both((s, name) => [{ a: [s * 12, 3.6, 0], b: [s * 33, 2.6, 0], ra: 7.6, rb: 9, squash: [1, 1, 0.94], bone: "arm" + name, cut: true }]),
    ],
    blend: 6,
    material: print && printMaterial(),
    ripple: (x, y, z) => Math.sin(y * 0.42 + Math.abs(x) * 0.3 + Math.sin(x * 0.21 + z * 0.3) * 1.6) * 0.5 * smooth((-y - 12) / 16) +
      Math.sin(x * 0.33 - y * 0.12 + z * 0.4) * 0.35 * smooth((-y - 8) / 20),
    paint: (x, y) => (Math.abs(x) > 30.6 || y < -31.6 ? trim : stripe && y < -6 && y > -14 && Math.abs(x) < 22 ? stripe : color),
  }),

  // Baggy cargo pants, pulled in at the ankles
  cargo: ({ color, dark }) => ({
    parts: [
      { a: [-4.5, -31, 0], b: [4.5, -31, 0], ra: 11, squash: [1, 0.7, 0.82], bone: "hips" },
      { a: [-6.5, -43, 1.2], b: [6.5, -43, 1.2], ra: 12.6, squash: [1, 1, 0.92], bone: "hips" },
      ...both((s, name) => [
        { a: [s * 9.4, -46, 0.6], b: [s * 12.6, -74, 0], ra: 10.6, rb: 10.4, bone: "thigh" + name },
        { a: [s * 12.6, -76, 0], b: [s * 12.8, -97, 0.8], ra: 10.4, rb: 10.8, bone: "shin" + name },
        { a: [s * 12.8, -97, 0.8], b: [s * 11.6, -106.5, 0.6], ra: 10.4, rb: 5.6, bone: "shin" + name },
        { box: [s * 21.4, -64, 0.5], size: [1, 7, 5.6], bone: "thigh" + name },
        { box: [s * 21.9, -57.6, 0.5], size: [1.1, 1.4, 6.2], bone: "thigh" + name },
      ]),
    ],
    blend: 2.6,
    ripple: (x, y, z) => {
      const around = Math.atan2(z, Math.abs(x) - 12);
      const waist = Math.exp(-(((y + 31) / 4) ** 2)) * Math.sin(Math.atan2(z, x) * 26) * 0.55;
      const cuff = smooth((-y - 97) / 7) * Math.sin(around * 13) * 0.6;
      const folds = smooth((-y - 48) / 14) * (Math.sin(y * 0.36 + Math.sin(around * 2) * 1.7) * 0.5 + Math.sin(y * 0.62 - around * 3 + 1) * 0.3);
      return waist + cuff + folds;
    },
    paint: (x, y, z) => (Math.abs(x) > 21.6 && y > -60.4 && y < -54.6 ? dark : y > -28.4 || y < -104 ? dark : color),
  }),

  // Hats sit on the head: its middle is at y 32
  none: () => null,
  beanie: ({ color, cuff }) => ({
    parts: [
      { a: [0, 35.5, 1.6], ra: 13.2, squash: [1, 1.06, 1.02] },
      { a: [0, 48.5, 2.2], ra: 3 },
      { a: [0, 37.4, 1.4], b: [0, 33.8, 1.2], ra: 13.9, squash: [1, 0.24, 1.02] },
    ],
    carve: [{ box: [0, 20, 0], size: [30, 10.6, 30] }],
    blend: 1.4,
    ripple: (x, y, z) => Math.sin(Math.atan2(z - 1.6, x) * 34) * 0.32,
    paint: (x, y) => (y < 39.8 ? cuff : color),
  }),
  cap: ({ color, brim }) => ({
    parts: [
      { a: [0, 34.2, 1.4], ra: 13, squash: [1, 1.02, 1.03] },
      { a: [-5.5, 35.4, -13], b: [5.5, 35.4, -13], ra: 9.4, squash: [1, 0.13, 1.1] },
      { a: [0, 47.6, 1.4], ra: 1.5 },
    ],
    carve: [{ box: [0, 21, 4], size: [30, 11.6, 30] }],
    blend: 1.2,
    paint: (x, y, z) => (z < -12.4 || y > 47.4 ? brim : color),
  }),
};

const CLOTHES = [
  { id: "pants-jeans", slot: "pants", name: "Skinny jeans", price: 0, make: "skinny", pattern: "denim", color: "#3d5f8f", A: "#7c9fc9", B: "#2b466f", C: "#d9a45c" },
  { id: "pants-mauve", slot: "pants", name: "Mauve cargos", price: 30, make: "cargo", color: "#96797f", dark: "#78606a" },
  { id: "pants-storm", slot: "pants", name: "Storm track pants", price: 45, make: "track", pattern: "sideStripe", color: "#77797c", A: "#232428", B: "#f4f4f2", C: "#606266" },
  { id: "pants-moss", slot: "pants", name: "Moss two-tones", price: 45, make: "track", pattern: "halfAndHalf", color: "#a9bd6e", A: "#574d38", B: "#403826", C: "#95a95d" },
  { id: "pants-blue", slot: "pants", name: "Blue track pants", price: 60, make: "track", pattern: "sweep", color: "#1f46ad", A: "#1b1c22", B: "#f4f6fb", C: "#1a3b93" },
  { id: "pants-desert", slot: "pants", name: "Desert parachutes", price: 60, make: "balloon", pattern: "desert", color: "#eadfcd", A: "#94694c", B: "#e8977b", C: "#4a372b" },
  { id: "pants-green", slot: "pants", name: "Sage parachutes", price: 50, make: "balloon", pattern: "parachute", color: "#94a682", A: "#74876a", B: "#4d5a45", C: "#859874" },
  { id: "pants-navy", slot: "pants", name: "Navy flares", price: 50, make: "flare", pattern: "oneStripe", color: "#34476b", A: "#f1ede2", B: "#7fb4e6", C: "#24334f", only: "girl" },
  { id: "top-tank", slot: "top", name: "White tank top", price: 0, make: "tank", color: "#fbfaf6" },
  { id: "top-white", slot: "top", name: "White tee", price: 20, make: "tee", color: "#fbfaf5", trim: "#ece9e0" },
  { id: "top-keep", slot: "top", name: "Keep climbing tee", price: 40, make: "tee", color: "#dd9a3a", trim: "#cd8a2c", back: true, print: true },
  { id: "top-blue", slot: "top", name: "Cobalt tee", price: 30, make: "fitted", color: "#1f62d6" },
  { id: "top-sun", slot: "top", name: "Sunny strap top", price: 35, make: "strappy", color: "#ffb21f", trim: "#f09a10", only: "girl", back: true },
  { id: "top-mustard", slot: "top", name: "Mustard tank", price: 25, make: "tank", color: "#a67f1c", trim: "#8a6614", only: "girl" },
  { id: "hat-none", slot: "hat", name: "No hat", price: 0, make: "none" },
  { id: "hat-beanie", slot: "hat", name: "Orange beanie", price: 45, make: "beanie", color: "#e9743a", cuff: "#d5602a" },
  { id: "hat-teal", slot: "hat", name: "Teal beanie", price: 45, make: "beanie", color: "#2c8d8a", cuff: "#f3ead6" },
  { id: "hat-cap", slot: "hat", name: "Climbing cap", price: 65, make: "cap", color: "#3b4f8f", brim: "#f2b63d" },
];
const canWear = (item, who) => !item.only || item.only === who;
const clothesById = (id) => CLOTHES.find((c) => c.id === id);

// ---------- The body, for wherever clothes do not cover it ----------

const BODY = {
  parts: [
    { a: [0, 8, 0.8], b: [0, 21, 0], ra: 5, rb: 4.7, bone: "chest" },
    ...both((s, name) => [
      { a: [s * 24, 4, 0], b: [s * 46, 4, 0], ra: 4.9, rb: 4.2, bone: "arm" + name },
      { a: [s * 47, 4, 0], b: [s * 56, 4, 0], ra: 4.3, rb: 4.4, bone: "fore" + name },
      { a: [s * 56, 4, 0], b: [s * 78, 4, 0], ra: 4.4, rb: 2.8, bone: "fore" + name },
      { a: [s * 10.3, -95, 0.2], b: [s * 10.5, -109, 0.4], ra: 3.8, rb: 3.3, bone: "shin" + name },
    ]),
  ],
  blend: 3,
};

// Shoulders and chest, shown with tops that have no sleeves
const SHOULDERS = {
  parts: [
    { a: [-6.6, 0.4, 0.4], b: [6.6, 0.4, 0.4], ra: 10.6, squash: [1, 1, 0.76], bone: "chest" },
    { a: [0, 5, 0.6], b: [0, 14, 0.4], ra: 6.6, rb: 4.8, bone: "chest" },
    ...both((s, name) => [
      { a: [s * 14.4, 3.2, 0], b: [s * 20, 3.9, 0], ra: 6.2, rb: 5.3, bone: "arm" + name },
      { a: [s * 20, 3.9, 0], b: [s * 32, 4, 0], ra: 5.3, rb: 4.2, bone: "arm" + name },
    ]),
  ],
  blend: 5,
};

// Her middle, shown with short tops
const MIDDLE = {
  parts: [
    { a: [0, -9, 0.4], b: [0, -20, 0.4], ra: 13.8, rb: 12.2, squash: [1, 1, 0.64], bone: "chest" },
    { a: [0, -20, 0.4], b: [0, -33, 0.6], ra: 12.2, rb: 12.6, squash: [1, 1, 0.66], bone: "hips" },
  ],
  blend: 5,
};

const HEAD = (boy) => ({
  parts: [
    { a: [0, 32.4, 1], ra: 10.8, squash: [0.95, 1.02, 1.02] },
    { a: [0, 26.4, -2.8], ra: 7.6, squash: [0.98, 0.95, 0.98] },
    { a: [0, 21.6, -5.6], ra: 3 },
    ...(boy ? both((s) => [{ a: [s * 3.6, 22.6, -3.4], ra: 3.6 }]) : []),
    { a: [0, 30.4, -9.2], b: [0, 27.6, -10.6], ra: 0.8, rb: 1.15 },
    { a: [0, 20, 1], b: [0, 26, 1], ra: 4.8 },
    ...both((s) => [
      { a: [s * 5.4, 27, -5.4], ra: 3.6 },
      { a: [s * 10.3, 29.4, 1], ra: 2.4, squash: [0.5, 1, 0.7] },
    ]),
  ],
  blend: 3.2,
  step: 0.62,
  paint: (x, y, z) => {
    const cheek = Math.exp(-(((Math.abs(x) - 5.6) / 2.3) ** 2 + ((y - 26.8) / 1.9) ** 2)) * (z < 0 ? 0.65 : 0);
    return new THREE.Color(LOOK.skin).lerp(new THREE.Color(LOOK.blush), cheek * (boy ? 0.5 : 1));
  },
});

const HAIR = {
  parts: [
    { a: [0, 33.4, 1.9], ra: 11.9, squash: [0.97, 1.03, 1.04] },
    ...both((s) => [
      { a: [s * 6.6, 26, 8], ra: 5.6 },
      { a: [s * 7.2, 21, 9.6], ra: 4.2 },
      { a: [s * 9.4, 31, -1.6], b: [s * 9.2, 25.4, 3], ra: 2.5, rb: 2 },
    ]),
  ],
  carve: [
    { a: [0, 25, -13], ra: 11.6, squash: [0.86, 1.14, 0.95] },
    { box: [0, 14, -6], size: [30, 7, 9] },
  ],
  blend: 3,
  step: 0.62,
  ripple: (x, y, z) => {
    const part = Math.exp(-((x / 0.75) ** 2)) * 1.15 * smooth((y - 25) / 6);
    const strands = Math.sin((Math.atan2(z - 6, y - 22) * 5 + Math.abs(x) * 0.9) * 2.4) * 0.24;
    return part + strands;
  },
  paint: (x, y, z) => {
    const s = 0.5 + 0.5 * Math.sin((Math.atan2(z - 6, y - 22) * 5 + Math.abs(x) * 0.9) * 2.4);
    return new THREE.Color(LOOK.hair).lerp(new THREE.Color(LOOK.hairDark), s * 0.55 + (Math.abs(x) < 0.6 ? 0.4 : 0));
  },
};

// Short hair, longer and messy on top
const SHORT_HAIR = {
  parts: [
    { a: [0, 33.6, 2], ra: 11.5, squash: [0.96, 1.02, 1.02] },
    ...[[-6, 42, -4], [-1, 44, -5.4], [4.6, 43, -4.6], [-7.5, 41.5, 3], [0, 45, 2], [7, 42, 3], [-3, 42.6, 8], [4, 42.4, 8]].map(([x, y, z], i) => (
      { a: [x, y - 3, z], b: [x + 2.4 + (i % 2), y + 1.4, z - 3.4], ra: 4.3, rb: 1.5 })),
    ...both((s) => [{ a: [s * 9.7, 32, -1.6], b: [s * 9.7, 27, -0.8], ra: 1.9, rb: 1.1 }]),
  ],
  carve: [
    { a: [0, 25.4, -13], ra: 11.6, squash: [0.88, 1.18, 0.95] },
    { box: [0, 12, 0], size: [30, 9.5, 30] },
  ],
  blend: 2.2,
  step: 0.62,
  ripple: (x, y, z) => Math.sin(x * 1.5 + z * 0.9 + y * 0.4) * 0.26,
  paint: (x, y, z) => {
    const s = 0.5 + 0.5 * Math.sin(x * 1.5 + z * 0.9 + y * 0.4);
    return new THREE.Color(LOOK.hair).lerp(new THREE.Color(LOOK.hairDark), s * 0.5 + (y < 31 ? 0.35 : 0));
  },
};

// Half-closed, ready to grab. The wrist is at 0, fingers point up and the palm faces -z.
const handShape = (s) => ({
  parts: [
    { a: [-1.6, 4.4, 0], b: [1.6, 4.4, 0], ra: 3, squash: [1, 1.25, 0.66] },
    { a: [0, -1, 0], b: [0, 3, 0], ra: 2.7, rb: 2.8 },
    ...[-3.1, -1.05, 1, 3].flatMap((x, i) => {
      const long = [3.4, 4.1, 3.9, 3.1][i];
      return [
        { a: [x, 7.4, 0], b: [x * 1.06, 7.4 + long, -1.1], ra: 1.12, rb: 1.02 },
        { a: [x * 1.06, 7.4 + long, -1.1], b: [x * 1.06, 7.7 + long, -4.2], ra: 1.02, rb: 0.9 },
      ];
    }),
    { a: [-s * 3, 3, -0.6], b: [-s * 5.6, 6.4, -2.4], ra: 1.4, rb: 1.2 },
    { a: [-s * 5.6, 6.4, -2.4], b: [-s * 5.2, 9, -3.8], ra: 1.2, rb: 1 },
  ],
  blend: 0.9,
  step: 0.5,
});

// A bare foot. s is -1 for the left foot and 1 for the right.
const footShape = (s) => ({
  parts: [
    { a: [0, 5, 0.6], b: [0, 0, 1.6], ra: 3.4, rb: 3.7 },
    { a: [0, -2, 2.6], b: [0, -2.4, -6], ra: 3.9, rb: 3.6, squash: [1, 0.9, 1] },
    { a: [-s * 0.6, -3.4, -6], b: [s * 0.8, -4, -8.6], ra: 3.9, rb: 3.4, squash: [1.15, 0.72, 1] },
    ...[[-3.5, 1.75, -13.2], [-1, 1.25, -13], [0.9, 1.15, -12.4], [2.6, 1.05, -11.6], [4.1, 0.95, -10.5]].map(([x, r, z]) => (
      { a: [s * x * 0.9, -4.4, -8.4], b: [s * x, -4.9, z], ra: r, rb: r })),
  ],
  blend: 1.1,
  step: 0.5,
  paint: () => LOOK.skin,
});

// Climbing shoes get a new colour with each upgrade. Level 0 is barefoot, so level 1 is the first pair.
const SHOE_COLOURS = [["#e8743b", "#f6ead4"], ["#2f9fb0", "#f6ead4"], ["#8a55c8", "#ffd45e"], ["#d23c50", "#ffffff"], ["#2b2d38", "#6ff0c8"]];
const shoeShape = (level) => {
  const [main, strap] = SHOE_COLOURS[level - 1];
  return {
    parts: [
      { a: [0, 4, 1.6], b: [0, -1.4, 2.4], ra: 4.5, rb: 4.4 },
      { a: [0, -1.4, 2.4], b: [0, -2.4, -7], ra: 4.4, rb: 4.7, squash: [1, 0.94, 1] },
      { a: [0, -2.6, -7], b: [0.4, -4.4, -13.6], ra: 4.5, rb: 2.5, squash: [1.04, 0.9, 1] },
    ],
    blend: 2.4,
    step: 0.55,
    ripple: (x, y, z) => (y > -4.4 && Math.abs(((z + 6.2) % 4.4 + 4.4) % 4.4 - 2.2) < 1.2 && z > -7 && z < 0.4 ? -0.35 : 0),
    paint: (x, y, z) => {
      if (y < -4.7 || z < -10.4 || (z > 4.6 && y < 1)) return "#25211f";
      if (z > -7 && z < 0.4 && Math.abs(((z + 6.2) % 4.4 + 4.4) % 4.4 - 2.2) < 1.2) return strap;
      return main;
    },
  };
};
