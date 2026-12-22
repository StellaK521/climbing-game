// More tops and sunglasses: their patterns and shapes. See clothes.js for how these work,
// and for the list of what the shop sells.

Object.assign(PATTERNS, {
  // A zip down the front, and two thin lines that curve down each side
  zipTop: `
    float out1 = abs(p.x) - 10.4 - 0.022 * pow(max(p.y + 24.0, 0.0), 1.75);
    c = line(c, A, out1, 0.34);
    c = line(c, B, out1 - 2.4, 0.34);
    c = over(c, c * 0.72, 1.1 - edge);
    c = line(c, c * 0.6, p.y + 32.6, 0.2);
    if (p.z < 0.0) {
      c = line(c, c * 0.65, abs(p.x) - 1.7, 0.16);
      c = line(c, mix(C * 0.55, C, step(0.5, fract(p.y * 0.9))), p.x, 0.62);
      c = over(c, C * 1.3, min(0.95 - abs(p.x), 1.5 - abs(p.y - 2.2)));
    }`,
  // A V neck with a ribbed edge, a seam where the front wraps over, and a wide and a thin stripe down one side
  wrapTop: `
    c = over(c, A * (0.94 + 0.1 * step(0.5, fract((p.x + p.y) * 0.6))), 1.9 - edge);
    float wrap = p.y + 4.2 - p.x * 0.72;
    if (p.z < 0.0 && p.x < 0.6 && edge > 1.6) c = line(c, A * 0.8, wrap, 0.28);
    if (p.x < 0.0) {
      float down = -wrap - 0.4, at = atan(-p.x, -p.z);
      c = over(c, B, min(0.17 - abs(at - 1.12), down * 0.1));
      c = over(c, C, min(0.045 - abs(at - 1.42), down * 0.1));
    }
    c = line(c, A, p.y + 32.6, 0.25);`,
  // Plain, with a dark edge
  racerPlain: `
    c = over(c, A, mix(1.25, 0.6, smoothstep(9.0, 13.0, abs(p.x))) - edge);
    if (p.z > 3.0) c = over(c, diffuseColor.rgb, 1.5 + 0.1 * (6.0 - p.y) - abs(p.x));
    c = line(c, B, p.y + 32.8, 0.25);`,
  // A pale line inside the edge, and woven side panels with a curved pale line around them
  racerPanels: `
    float panel = abs(p.x) - 10.8 - 0.03 * pow(max(p.y + 21.0, 0.0), 2.0);
    vec3 weave = C * (0.86 + 0.28 * step(0.0, sin(p.y * 4.2) * sin((p.x + p.z) * 3.2 + step(0.0, sin(p.y * 2.1)) * 1.57)));
    c = over(c, weave, panel);
    c = line(c, B, panel, 0.3);
    c = over(c, A, mix(1.35, 0.6, smoothstep(9.0, 13.0, abs(p.x))) - edge);
    if (p.z < 0.0 && abs(p.x) < 8.2) c = line(c, B, edge - 0.95, 0.38);
    if (p.z > 3.0) c = over(c, diffuseColor.rgb, 1.5 + 0.1 * (6.0 - p.y) - abs(p.x));`,
  // Pale panels down the sides and under the sleeves, with pale stitches along every seam
  twoGreens: `
    float ax = abs(p.x);
    c *= 0.97 + 0.05 * step(0.5, fract(p.y * 1.4));
    float body = min(ax - 11.4 - 0.026 * pow(abs(p.y + 19.0), 1.7), -1.0 - p.y);
    float under = min(ax - 14.6, 1.4 + (ax - 15.0) * 0.05 - p.y);
    float pale = max(body, under);
    c = over(c, A, pale);
    c = line(c, B, abs(pale) - 0.45, 0.13);
    float shoulder = seg(vec2(ax, p.y), vec2(6.5, 9.0), vec2(16.0, 2.6));
    c = line(c, B, abs(shoulder) - 0.4, 0.13);
    c = line(c, B, ax - 30.8, 0.15);
    c = line(c, B, p.y + 31.6, 0.15);
    c = over(c, C, 1.6 - edge);
    c = line(c, B, edge - 1.7, 0.14);`,
  // Dark shoulders and side panels, with a pale seam around each of them
  yoke: `
    float ax = abs(p.x);
    float shoulder = min(p.y - 7.6 + (ax - 6.0) * 0.4 - 0.02 * p.z * p.z * step(p.z, 0.0), 23.0 - ax);
    float flank = min(min(1.0 + min((-9.0 - p.y) * 0.14, 2.6) - abs(p.z - 0.8) * (p.z > 0.8 ? 1.6 : 1.0), ax - 7.0), 20.0 - ax);
    float dark = max(shoulder, flank);
    c = over(c, A, dark);
    c = line(c, B, abs(dark) - 0.05, 0.2);
    if (p.y > -7.0) c = line(c, B, ax - 16.0 - (4.0 - p.y) * 0.1, 0.17);
    c = over(c, C, 1.5 - edge);
    c = line(c, B, edge - 1.6, 0.18);
    c = line(c, B, ax - 71.0, 0.2);
    c = line(c, B, p.y + 34.6, 0.2);`,
  // A shell jacket: dark over the chest, the hood and the forearms, with a zip and two slanted pockets
  ridge: `
    float ax = abs(p.x);
    c = over(c, A, p.y + 10.0 - max(ax - 8.5, 0.0) * 1.5);
    c = over(c, A, min(ax - 45.0 - (p.y - 4.0) * 0.45, 10.0));
    if (p.z > 6.5) {
      // The hood: pale at the sides, with a dark edge below
      float hood = 11.2 - length(vec2(p.x, (p.y - 7.0) * 1.05)), side = ax - 4.6;
      c = over(c, diffuseColor.rgb, min(hood, side));
      c = line(c, A * 0.7, max(side, -hood), 0.18);
      c = line(c, A * 0.55, hood, 0.3);
    }
    c = line(c, c * 0.8, max(ax - 17.0 - (4.0 - p.y) * 0.12, -4.0 - p.y), 0.16);
    if (p.z < 0.0) {
      c = line(c, A * 0.8, p.x, 1.1);
      c = line(c, B, p.x, 0.42);
      c = over(c, B, min(0.7 - abs(p.x), 1.5 - abs(p.y - 8.0)));
      float pocket = seg(vec2(ax, p.y), vec2(6.6, -13.0), vec2(9.6, -25.0));
      c = over(c, A * 0.85, 0.75 - pocket);
      c = over(c, B, 0.3 - pocket);
      c = over(c, B, 0.7 - seg(vec2(ax, p.y), vec2(6.7, -13.4), vec2(6.5, -15.8)));
    }
    c = over(c, B, -33.0 - p.y);
    c = over(c, B, ax - 73.4);
    if (ax < 14.0 && p.y > 6.0) c = over(c, B * 0.7, edge);   // inside the collar`,
  // A storm jacket: a wide flap over the zip, seams across the chest and down the front, and a zip on one sleeve
  storm: `
    float ax = abs(p.x);
    c *= 0.97 + 0.06 * sin(p.y * 0.7 + p.x * 0.5) * sin(p.x * 0.6 - p.y * 0.2);
    c = line(c, A, max(ax - 17.0 - (4.0 - p.y) * 0.12, -4.0 - p.y), 0.2);
    if (p.z < 0.0) {
      if (p.y > -4.5) c = line(c, A, max(p.y + 1.5 + ax * 0.12, ax - 17.0), 0.2);
      if (p.y < -2.0) c = line(c, A, ax - 11.0 - 0.01 * pow(p.y + 18.0, 2.0), 0.2);
      c = over(c, B, 2.7 - ax);
      c = line(c, A, ax - 2.7, 0.26);
      for (int i = 0; i < 4; i++) c = over(c, C, 0.55 - length(vec2(p.x, p.y - 9.0 + float(i) * 12.5)));
    } else if (p.y > -2.0) c = line(c, A, max(p.y + 1.0, ax - 17.0), 0.2);
    if (p.x < 0.0 && p.z < 0.0) c = over(c, C, 0.42 - seg(p.xy, vec2(-26.0, 6.0), vec2(-37.0, 5.0)));
    c = line(c, A, p.y + 31.6, 0.22);
    c = over(c, A, ax - 72.6);
    if (ax < 14.0 && p.y > 6.0) c = over(c, B * 0.7, edge);   // inside the collar`,
  // One wide lens, amber at the top and yellow at the bottom, in a frame that is thick along the top
  shield: `
    if (p.z < -6.6) {
      vec3 glass = mix(B, A, smoothstep(27.0, 31.5, p.y));
      glass = mix(glass, vec3(1.0, 0.95, 0.82), 0.6 * smoothstep(1.0, 0.0, abs(p.x * 0.8 + (p.y - 29.6) + 4.2)));
      c = over(c, glass, min(edge - 0.5, 31.1 + abs(p.x) * 0.04 - p.y));
    }
    c = over(c, C, p.z + 4.9);`,
  // Dark lenses with a soft shine in a glossy frame
  wrap: `
    if (p.z < -6.0) {
      vec3 glass = mix(B, A, smoothstep(27.0, 31.5, p.y));
      glass = mix(glass, C, 0.5 * smoothstep(1.0, 0.0, abs(p.x * 0.8 + (p.y - 29.6) - (p.x < 0.0 ? -3.4 : 4.2))));
      c = over(c, glass, edge - 0.85);
    }`,
  // Thin wire around a pink rim around the lens
  wire: `
    c = over(c, A, edge - 0.32);
    vec3 glass = mix(B, B * 0.55, smoothstep(30.0, 27.0, p.y));
    glass = mix(glass, vec3(0.8, 0.92, 0.86), 0.4 * smoothstep(0.8, 0.0, abs(p.x * 0.8 + (p.y - 29.6) - (p.x < 0.0 ? -3.4 : 4.2))));
    c = over(c, glass, edge - 0.85);
    c = over(c, C, p.z + 3.0);`,
});

// How far inside a flat outline with rounded corners a spot is. The corners go around it in order, and it may not have dents.
const outline = (corners, round = 1.4) => {
  const cx = corners.reduce((s, c) => s + c[0], 0) / corners.length, cy = corners.reduce((s, c) => s + c[1], 0) / corners.length;
  const sides = corners.map(([x, y], i) => {
    const [x2, y2] = corners[(i + 1) % corners.length], long = Math.hypot(x2 - x, y2 - y);
    const nx = (y - y2) / long, ny = (x2 - x) / long, way = Math.sign((cx - x) * nx + (cy - y) * ny);
    return [nx * way, ny * way, -(x * nx + y * ny) * way];
  });
  return (x, y) => -sides.map(([nx, ny, d]) => -(x * nx + y * ny + d)).reduce((a, b) => softMax(a, b, round));
};
const armhole = (x, y, at, size) => Math.hypot(Math.abs(x) - at, (y - 2.6) / 1.35) - size;

// A close top without sleeves. edge() cuts out the neck and the arms.
const sleevelessTop = (item, edge) => ({
  sleeveless: true, close: true, fabric: "stretch",
  parts: [
    { a: [-6, 1, 0.4], b: [6, 1, 0.4], ra: 11.6, squash: [1, 1, 0.8] },
    { a: [-4.5, -13, 0.4], b: [4.5, -13, 0.4], ra: 11.6, squash: [1, 1, 0.78] },
    { a: [0, -18, 0.6], b: [0, -34.5, 0.6], ra: 14.6, rb: 16.2, squash: [1, 1, 0.74], cut: true },
  ],
  edge, blend: 5, step: 0.95,
  material: patternMaterial(item),
});

// Tops that skim the body: they come back in below the chest, with a little room and small folds
const SLIM = { close: true, ease: 1, slope: 0.5, blend: 5.5, step: 0.95, hang: { slack: [0.03, 0.02], size: 7, most: 1, ease: 0.6 } };
const slimParts = (bottom, sleeve) => [
  { a: [-7, 0.4, 0.4], b: [7, 0.4, 0.4], ra: 10.8, squash: [1, 1, 0.77] },
  { a: [-4.5, -14, 0.4], b: [4.5, -14, 0.4], ra: 11.2, squash: [1, 1, 0.79] },
  { a: [0, -18, 0.6], b: [0, bottom, 0.6], ra: 14.6, rb: 15.6, squash: [1, 1, 0.74], cut: true },
  ...both((s) => sleeve.map((p) => ({ ...p, a: [s * p.a, 3.2, 0], b: [s * p.b, 3.6, 0] }))),
];

Object.assign(GARMENTS, {
  zipTop: (item) => sleevelessTop(item, (x, y) => Math.min(Math.hypot(x / 1.15, y - 14.4) - 8.4, armhole(x, y, 20.4, 8))),

  wrapTop: (item) => sleevelessTop(item, (x, y, z) => {
    const front = (-4.2 + Math.abs(x) * 1.7 - y) / 1.97, back = Math.hypot(x, y - 16) - 8;
    return Math.min(mix(front, back, smooth((z + 5) / 6)), armhole(x, y, 20.8, 8));
  }),

  // Thin straps that meet at the back, on a long top
  racer: (item) => {
    const top = sleevelessTop(item, (x, y, z) => {
      const ax = Math.abs(x), outside = 2.2 - (ax - 7.6) * 0.75;
      const front = ax > 7.6 ? outside : item.neck === "V" ? -4 + ax * 0.82 : -3 + 5.2 * (ax / 7.6) ** 3;
      const back = 4.5 - Math.max(ax - 2, 0) * 0.75;
      return Math.min((mix(front, back, smooth((z + 3) / 6)) - y) / 1.2, armhole(x, y, 20, 8));
    });
    top.more = [
      ...both((s) => [
        { a: [s * 7.6, 0.6, -8.7], b: [s * 7.5, 6.6, -6.9], ra: 0.95 }, { a: [s * 7.5, 6.6, -6.9], b: [s * 7, 11.1, -1.6], ra: 0.95 },
        { a: [s * 7, 11.1, -1.6], b: [s * 6, 10.4, 4], ra: 0.95 }, { a: [s * 6, 10.4, 4], b: [s * 2.8, 5.8, 8], ra: 0.95 },
        { a: [s * 2.8, 5.8, 8], b: [s * 2.6, 0, 9], ra: 0.95 },
      ]),
      { a: [0, 5.4, 7.9], b: [0, -5, 9], ra: 2.2, rb: 4, squash: [1, 1, 0.4] },
    ].map((p) => ({ ...p }));
    return { ...top, blend: 4, step: 0.85 };
  },

  // A loose T-shirt made from panels
  panelTee: (item) => ({ ...GARMENTS.tee(item), edge: (x, y) => Math.hypot(x, (y - 15) / 1.1) - 6.9, step: 1.1, material: patternMaterial(item) }),

  // A T-shirt that is neither tight nor wide
  slimTee: ({ color, trim = color, print }) => ({ ...GARMENTS.tee({ color, trim }), ...SLIM, parts: slimParts(-37, [{ a: 12, b: 32, ra: 5.8, rb: 6.2, cut: true }]), material: patternMaterial({ pattern: "tee", color, A: trim, print }) }),
  // The same with long sleeves
  longTop: (item) => ({
    ...SLIM, longSleeves: true, fabric: "jersey",
    edge: (x, y) => Math.hypot(x, (y - 14.6) / 1.12) - 7,
    parts: slimParts(-37, [{ a: 11, b: 45, ra: 4.9, rb: 3.6 }, { a: 45, b: 74, ra: 3.6, rb: 2.6, cut: true }]),
    material: patternMaterial(item),
  }),

  // A smooth jacket that follows the arms, with a straight body and a collar that stands up under the chin.
  // A hood can hang down the back.
  jacket: (item) => ({
    bulk: item.hood ? 4 : 3, longSleeves: true, fabric: "nylon",
    parts: [
      { a: [-6.6, 0, 0.4], b: [6.6, 0, 0.4], ra: 11, squash: [1, 0.9, 0.8] },
      { a: [-4.5, -14, 0.4], b: [4.5, -14, 0.4], ra: 11.4, squash: [1, 1, 0.8] },
      { a: [0, -18, 0.6], b: [0, -36, 0.6], ra: 14.9, rb: 15.6, squash: [1, 1, 0.76], cut: true },
      ...both((s) => [
        { a: [s * 11, 2.6, 0], b: [s * 45, 3.9, 0], ra: 6.9, rb: 5.5 },
        { a: [s * 47, 4, 0], b: [s * 75.5, 4, 0], ra: 5.6, rb: 4, cut: true },
      ]),
      ...(item.hood ? [
        ...both((s) => [{ a: [s * 9.4, 9.4, 1], b: [s * 6, 9.4, 8.6], ra: 1.8, rb: 2.6, fixed: true }]),
        { a: [-5, 9, 9.8], b: [5, 9, 9.8], ra: 2.9, rb: 2.9, fixed: true },
        { a: [0, 6, 10], b: [0, -2, 10], ra: 4.4, rb: 3, squash: [1.9, 1, 0.8], fixed: true },
      ] : []),
    ],
    collar: true, ease: 0.9, slope: 0.16,
    blend: 4, step: 0.95,
    ripple: (x, y, z) => Math.sin(x * 0.3 - y * 0.14 + z * 0.3) * 0.16 * smooth((-y - 6) / 16) * smooth((20 - Math.abs(x)) / 4),
    material: patternMaterial({ roughness: 0.7, ...item }),
  }),

  // Sunglasses with one wide lens over both eyes
  shield: (item) => {
    const frame = outline([[-9.8, 32.4], [0, 32.9], [9.8, 32.4], [10.4, 30.6], [7.6, 27], [4, 26.4], [-4, 26.4], [-7.6, 27], [-10.4, 30.6]]);
    return {
      parts: both((s) => [{ a: [0, 29.7, -11.3], b: [s * 8.4, 30, -7.4], ra: 3.7, squash: [1, 1, 0.26] }]),
      edge: (x, y) => Math.min(frame(x, y), Math.hypot(x, y - 26) - 2.7),   // room for the nose
      more: both((s) => [
        { a: [s * 0, 32, -11.7], b: [s * 9.2, 31.7, -7.6], ra: 0.85, rb: 1.05 },
        { a: [s * 9.2, 31.7, -7.6], b: [s * 11.2, 31.2, -4], ra: 1.05, rb: 0.95 },
        { a: [s * 11.2, 31.2, -4], b: [s * 11.4, 30.8, 0], ra: 0.95, rb: 0.6 },
      ]),
      blend: 0.6, step: 0.36,
      material: patternMaterial({ ...item, scale: 1, roughness: 0.25 }),
    };
  },

  // Sunglasses that sweep back around the face, with wide arms
  wrap: (item) => {
    const lens = outline([[1.2, 30.2], [3.4, 32.2], [10, 33], [11, 31.4], [8.8, 27.4], [5, 26.4], [2, 27.6]], 2);
    return {
      parts: both((s) => [{ a: [s * 3, 29.6, -11], b: [s * 8.6, 30, -7.6], ra: 4.2, squash: [1, 1, 0.24] }]),
      edge: (x, y) => lens(Math.abs(x), y),
      more: [
        { a: [-1.9, 30.3, -11.6], b: [1.9, 30.3, -11.6], ra: 0.8 },
        ...both((s) => [
          { a: [s * 9.7, 31.2, -7], b: [s * 11.5, 31, -3.4], ra: 1.5, rb: 1.6, squash: [0.6, 1, 1] },
          { a: [s * 11.5, 31, -3.4], b: [s * 11.6, 30.6, 1], ra: 1.6, rb: 0.9, squash: [0.6, 1, 1] },
        ]),
      ],
      blend: 0.6, step: 0.36,
      material: patternMaterial({ ...item, scale: 1, roughness: 0.2 }),
    };
  },

  // Sunglasses with thin wire around angular lenses, and arms of two wires
  wire: (item) => {
    const lens = outline([[1.5, 31.5], [9.4, 32.4], [10.1, 31], [9, 28.4], [6.2, 26], [3.6, 26.3], [1.9, 29]]);
    return {
      parts: both((s) => [{ a: [s * 3, 29.4, -11.1], b: [s * 8.2, 29.8, -8], ra: 4, squash: [1, 1, 0.14] }]),
      edge: (x, y) => lens(Math.abs(x), y),
      more: [
        { a: [-1.8, 30.8, -11.5], b: [1.8, 30.8, -11.5], ra: 0.36 },
        ...both((s) => [{ a: [0, 32.5, -11.4], b: [s * 1.6, 32.5, -11.3], ra: 0.34 }, { a: [s * 1.6, 32.5, -11.3], b: [s * 3.6, 31.7, -10.9], ra: 0.34 }]),
        ...both((s) => [[[9.6, 31.8, -7.6], [11.2, 32.4, -5.4], [11.6, 30.6, -3]], [[9.4, 29.4, -7.4], [11.3, 29.2, -5.4], [11.6, 30.8, -3]]]
          .flatMap((w) => [[w[0], w[1]], [w[1], w[2]]]).map(([a, b]) => ({ a: [s * a[0], a[1], a[2]], b: [s * b[0], b[1], b[2]], ra: 0.4 }))),
        ...both((s) => [{ a: [s * 11.6, 30.7, -2.8], b: [s * 11.6, 30, 1.5], ra: 0.75 }]),
      ],
      blend: 0.4, step: 0.32,
      material: patternMaterial({ ...item, scale: 1, roughness: 0.22 }),
    };
  },
});
