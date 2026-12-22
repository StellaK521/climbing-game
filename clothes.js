// The climber's clothes, hair and shoes, and what the clothes shop sells.
//
// To add something to the shop, add a line to CLOTHES. "make" says which shape to use,
// and the colours after it are given to that shape. New shapes go in GARMENTS.
//
// Measurements: her chest is at 0, 0, 0. y is up, x is to the side and -z is her front.
// Shoulders are at y 4, hips at y -42, knees at y -75 and ankles at y -108.

const LOOK = {
  skin: "#d8a07c", blush: "#d58a70", lips: "#b9655a", eyes: "#4b3120",
  hair: "#6a4327", hairDark: "#4c2d18", hairTies: "#f0803c",
};

const both = (make) => [-1, 1].flatMap((s) => make(s, s < 0 ? "Left" : "Right"));

const GARMENTS = {
  // A loose T-shirt
  tee: ({ color, trim = color, stripe }) => ({
    parts: [
      { a: [-7.5, 0.5, 0.4], b: [7.5, 0.5, 0.4], ra: 11.6, squash: [1, 1, 0.76], bone: "chest" },
      { a: [-4.5, -15, 0.4], b: [4.5, -15, 0.4], ra: 12.2, squash: [1, 1, 0.8], bone: "chest" },
      { a: [0, -20, 0.6], b: [0, -34, 0.6], ra: 16.4, rb: 17.4, squash: [1, 1, 0.74], bone: "hips", cut: true },
      ...both((s, name) => [{ a: [s * 12, 3.6, 0], b: [s * 33, 2.6, 0], ra: 7.6, rb: 9, squash: [1, 1, 0.94], bone: "arm" + name, cut: true }]),
    ],
    blend: 6,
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
  { id: "pants-mauve", slot: "pants", name: "Mauve cargos", price: 0, make: "cargo", color: "#96797f", dark: "#78606a" },
  { id: "pants-black", slot: "pants", name: "Night cargos", price: 40, make: "cargo", color: "#3a3b45", dark: "#25262e" },
  { id: "pants-sand", slot: "pants", name: "Sand cargos", price: 40, make: "cargo", color: "#c9ac7f", dark: "#a5875b" },
  { id: "pants-sky", slot: "pants", name: "Sky cargos", price: 60, make: "cargo", color: "#6f9fc4", dark: "#4f7da3" },
  { id: "top-white", slot: "top", name: "White tee", price: 0, make: "tee", color: "#fbfaf5", trim: "#ece9e0" },
  { id: "top-berry", slot: "top", name: "Berry tee", price: 30, make: "tee", color: "#a83c5f", trim: "#8b2d4c" },
  { id: "top-forest", slot: "top", name: "Forest tee", price: 30, make: "tee", color: "#3f7a58", trim: "#2f6146" },
  { id: "top-stripe", slot: "top", name: "Sunny stripe tee", price: 50, make: "tee", color: "#fbf3df", trim: "#ef7d3b", stripe: "#ef7d3b" },
  { id: "hat-none", slot: "hat", name: "No hat", price: 0, make: "none" },
  { id: "hat-beanie", slot: "hat", name: "Orange beanie", price: 45, make: "beanie", color: "#e9743a", cuff: "#d5602a" },
  { id: "hat-teal", slot: "hat", name: "Teal beanie", price: 45, make: "beanie", color: "#2c8d8a", cuff: "#f3ead6" },
  { id: "hat-cap", slot: "hat", name: "Climbing cap", price: 65, make: "cap", color: "#3b4f8f", brim: "#f2b63d" },
];
const clothesById = (id) => CLOTHES.find((c) => c.id === id);

// ---------- Her body, for wherever clothes do not cover it ----------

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

const HEAD = {
  parts: [
    { a: [0, 32.4, 1], ra: 10.8, squash: [0.95, 1.02, 1.02] },
    { a: [0, 26.4, -2.8], ra: 7.6, squash: [0.98, 0.95, 0.98] },
    { a: [0, 21.6, -5.6], ra: 3 },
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
    return new THREE.Color(LOOK.skin).lerp(new THREE.Color(LOOK.blush), cheek);
  },
};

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

// Climbing shoes get a new colour with each upgrade
const SHOE_COLOURS = [["#e8743b", "#f6ead4"], ["#2f9fb0", "#f6ead4"], ["#8a55c8", "#ffd45e"], ["#d23c50", "#ffffff"], ["#2b2d38", "#6ff0c8"], ["#f1b51f", "#2b2d38"]];
const shoeShape = (level) => {
  const [main, strap] = SHOE_COLOURS[level];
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
