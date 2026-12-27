// Characters: climbers with a look of their own, in the Climber part of the shop. One with a "prize" has to be won: by climbing
// to that many metres on that map. The others will be unlocked by climbing routes later. They have no upgrades, and of the clothes in the shop only the winter ones. Until then "open" lets everyone play one, with "Locking soon" in the shop. Without it the shop only shows them.
//
// To add one, add a line to CHARACTERS. Their clothes are in KITS: those work like CLOTHES in clothes.js, but are not for sale.
// Do not copy the face, the name, the sponsors or the team clothes of a real person who did not agree to it.
//
// colour is the hair, and shoes is the number of the pair (see SHOE_PICTURES). strength and endurance
// are how good they are: 1 is as good as the girl or boy with every upgrade, and 1.1 is a tenth better. Endurance is chalk and
// shoes together. These fill the bars in the shop, and count for real, see powers() in save.js. Characters are hard to unlock, so
// they should be about as good as that, or a little better. Jay is a kid, so he is less good. power is a super power, see power.js.
// socks in own gives football socks.
// id is in the saved games, so it stays the same when the name changes.
// face changes the shape of the face, see FACES in bodies.js. about is the text behind the question mark in the shop, and boy writes "he" instead of "she" there.

// The same text for the girl and the boy
const ABOUT_CLIMBER = "Just a simple climber who enjoys some casual dynoing.";

const CHARACTERS = [
  {
    id: "nishka", name: "Nish", about: "An up and coming pro climber who is nimble and able to find some small holds to take a quick rest on.",
    open: true, strength: 0.9, endurance: 0.9, power: "rest",
    look: {
      who: "girl", build: 2, skin: "#b0754f", colour: "#110e0f", hair: "lowpony", shoes: 5,
      wearing: { pants: "kit-nishka-pants", top: "kit-nishka-top", hat: "hat-none", eyes: "eyes-none" },
      own: { face: "nishka", eyes: "#3b2116", lips: "#bd5367", brows: "#0b0706", thickBrows: true, browsHigh: 1.22, browsFull: 1.45, browsStraight: 0.95, lashes: 1.32, nod: 0.2, jewels: ["earrings", "necklaces"] },
    },
  },
  {
    id: "jay", name: "Jay", about: "Just a kid who decided to try climbing after football practice.", boy: true,
    // As strong as a fit girl or boy, who have 4 of the 6 steps of strength
    open: true, strength: 4 / 6, endurance: 0.65, power: "remote",
    look: {
      who: "boy", build: 2, skin: "#e59e7b", colour: "#d6b481", hair: "mop", shoes: 6,
      wearing: { pants: "kit-jay-shorts", top: "kit-jay-top", hat: "hat-none", eyes: "eyes-none" },
      own: { face: "jay", eyes: "#66776c", lips: "#d07c78", brows: "#6e4e32", lashes: 0.9, lashesSide: 0.45, freckles: 1, softNose: 1, nod: 0.2, socks: true },
    },
  },
  {
    // His face, clothes, bag and shoes are in alex.js. Endurance 17 / 11 fills the whole bar in the shop, and strength 1 is the ripped climber
    id: "alex", name: "Alex Gurthold", about: "A calm climber who feels at home on the biggest walls in the world, and hardly ever gets tired.", boy: true,
    prize: { map: "cap", metres: 900, how: "Complete El Capitan to unlock Alex Gurthold. Climb all the way to the summit, 900 metres up, and he is yours to keep." },
    strength: 1, endurance: 17 / 11,
    look: {
      who: "boy", build: 3, skin: "#e0a78a", colour: "#2a1b14", hair: "alexchop", shoes: 7,
      wearing: { pants: "kit-alex-black", top: "kit-alex-tee", hat: "hat-none", eyes: "eyes-none", bag: "bag-alex" },
      own: { face: "alex", eyes: "#6b4526", lips: "#bb7f6c", brows: "#2b1a12", browsFull: 1.35, browsHigh: 1.55, browsAt: 22.9, browsUp: 0.38, lashes: 0.3, paint: { stubble: 0.65, lines: 1, warm: 0.6 } },
    },
  },
];

// Paint on a blue top: brush marks and dots in white, and a dark blue that comes up from the bottom. It is drawn in
// the measurements of clothes.js: 0 across is the middle, and up is up.
const SPLASH = { wide: 32, tall: 48, low: -36 };
function drawSplash(g, w, h) {
  const rnd = makeRandom(5), some = (a, b) => a + rnd() * (b - a), white = "#f1f3f8", navy = "#0e1d56";
  g.setTransform(w / SPLASH.wide, 0, 0, -h / SPLASH.tall, w / 2, h * (1 + SPLASH.low / SPLASH.tall));
  g.lineCap = "butt";
  // Dark blue: a soft shadow at the bottom, with slanted bands through it
  const shade = makeCanvas(128, 128, (s) => {
    const spots = s.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const x = i / 4 - 16, y = j / 4 - 36, slant = y - x * 0.62, band = 0.5 + 0.5 * Math.sin(slant * 0.95 + Math.sin(slant * 0.4) * 1.5);
      spots.data.set([14, 29, 86, 255 * smooth((-9 + x * 0.25 - y) / 17) * smooth((14 - Math.abs(x)) / 5) * mix(0.45, 1, smooth(band))], (j * 128 + i) * 4);
    }
    s.putImageData(spots, 0, 0);
  });
  g.drawImage(shade, -16, -36, 32, 32);
  // Small dark dots that fade out over the chest
  const dot = (x, y, r, colour, alpha = 1) => { g.globalAlpha = alpha; g.fillStyle = colour; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x, y + r); g.lineTo(x + r, y); g.lineTo(x, y - r); g.fill(); };
  const grid = (apart, each) => { for (let j = -30; j < 30; j++) for (let i = -30; i < 30; i++) each((i + (j % 2 ? 0.5 : 0)) * apart, j * apart * 0.5); };
  grid(0.95, (x, y) => { const d = Math.hypot(x - 7.5, (y + 2.5) * 0.8), r = 0.36 * smooth((9.5 - d) / 6); if (r > 0.05) dot(x, y, r, navy, 0.6); });
  // White dots on one shoulder, bigger to the outside
  grid(1.05, (x, y) => { const r = 0.41 * smooth((-x - 1.6 + y * 0.14) / 6) * smooth((y + 10) / 6); if (r > 0.06) dot(x, y, r, white); });
  // A brush mark: many hairs side by side, that start and stop at different places
  const brush = (x, y, toX, toY, wide, dry = 0.3) => {
    const long = Math.hypot(toX - x, toY - y), [ax, ay] = [(toX - x) / long, (toY - y) / long], hairs = Math.round(wide * 11);
    g.strokeStyle = white;
    for (let i = 0; i < hairs; i++) {
      const off = (i / (hairs - 1) - 0.5) * wide, rim = Math.abs(off / wide) * 2;
      let s = some(0, 0.12 + rim * 0.2) * long;
      const end = long * (1 - some(0, 0.1 + rim * 0.3));
      while (s < end) {
        const e = Math.min(end, s + some(0.5, 4)), bow = (v) => off + 0.12 * Math.sin(v * 1.3 + i * 0.4);
        if (rnd() > dry * (0.4 + rim)) {
          g.globalAlpha = 1; g.lineWidth = some(0.08, 0.17);
          g.beginPath(); g.moveTo(x + ax * s - ay * bow(s), y + ay * s + ax * bow(s)); g.lineTo(x + ax * e - ay * bow(e), y + ay * e + ax * bow(e)); g.stroke();
        }
        s = e;
      }
    }
  };
  const splat = (x, y, size, drops) => {
    g.fillStyle = white; g.globalAlpha = 1;
    for (let i = 0; i < drops; i++) { const a = some(0, 6.3), d = size * rnd() ** 0.7, r = some(0.05, 0.42) * (1.15 - d / size); g.beginPath(); g.ellipse(x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 1.2, r * some(0.6, 1), r * some(1, 1.9), some(-0.6, 0.6), 0, 7); g.fill(); }
  };
  // The big mark on the other shoulder, that runs down the ribs
  brush(6.5, 13, 11, -1, 5.4, 0.06);
  brush(7.6, 7, 11.8, -4, 3.6, 0.1);
  brush(7.6, 1.5, 12, -6.5, 2.8, 0.2);
  brush(11.6, 1, 10.2, -10.5, 2.4, 0.3);
  brush(7.4, -6.2, 10.4, -10.6, 0.6, 0.15);
  splat(10.2, -10.5, 2.2, 60);
  brush(11.2, -10, 10.6, -16, 1.7, 0.3);
  splat(10.7, -15.5, 2.3, 80);
  brush(10.2, -18.5, 9.2, -26.5, 2.2, 0.3);
  splat(9.4, -22.5, 2.8, 110);
  splat(8.8, -27, 1.7, 40);
  // Where it starts it breaks up into dots
  grid(1.05, (x, y) => { const d = x - 4.4 - (11 - y) * 0.32; if (y > -4 && x < 11) { if (d > 0.2 && d < 2.6) dot(x, y, 0.36 * smooth((2.8 - d) / 2.4), "#1c49c4"); else if (d <= 0.2 && d > -2.6) dot(x, y, 0.41 * smooth((d + 2.9) / 2.6), white); } });
  // A thin one along the other side
  brush(-12.2, -5.5, -12, -12, 1, 0.12);
  brush(-12.1, -11, -9.8, -19.5, 1.1, 0.15);
  brush(-9.9, -19, -11.6, -23.5, 0.8, 0.3);
  splat(-11.2, -23.5, 1.5, 34);
  splat(-9.9, -19, 1.1, 26);
}

Object.assign(PATTERNS, {
  // Rough white brush marks on both sides of the back, and a dark collar and armholes. The front is a picture: drawSplash.
  splashTop: `
    float ax = abs(p.x), around = atan(ax, abs(p.z - 0.6) * 1.2);
    float rough = 2.4 * sin(p.y * 0.37 + side * 2.0 + sign(p.x)) + 1.4 * sin(p.y * 0.93 + p.z * 0.5) + 0.8 * sin(p.y * 2.3 + p.z * 1.7) + 0.5 * sin(p.y * 5.7 - p.z * 3.1) + 0.3 * sin(p.z * 9.0 + p.y * 2.0);
    float marks = (around - mix(1.42, 1.0, smoothstep(-3.0, 4.0, p.z))) * 12.0 + rough * mix(0.4, 1.0, smoothstep(-3.0, 4.0, p.z)) - 0.03 * pow(p.y + 20.0, 2.0) * step(-20.0, p.y);
    c = over(c, A, marks);
    c = over(c, diffuseColor.rgb, min(marks, sin(p.y * 0.8 + p.z * 1.9) + 0.8 * sin(p.z * 3.3 - p.y * 0.7) + 0.6 * sin(p.y * 2.6 + p.z * 5.3) + 0.4 * sin(p.y * 6.1 - p.z * 4.0) - 1.55));   // where the brush missed
    float arm = length(vec2(ax - 19.4, (p.y - 2.6) / 1.35)) - 8.0;
    c = over(c, B, 1.7 - arm);
    c = line(c, B * 0.6, arm - 1.8, 0.1);
    float neck = length(vec2(p.x / 0.95, (p.y - 14.0) / 1.35)) - 7.4;
    if (ax < 9.8) neck = min(neck, edge);   // the sides of the neckline are cut for each body
    c = over(c, mix(B, diffuseColor.rgb, 0.3), 1.7 - neck);
    c = line(c, B * 0.6, neck - 1.8, 0.1);
    c = line(c, c * 0.8, p.y + 33.6, 0.13);`,
  // Two stripes down the outside of each leg
  whiteStripes: `
    float across = (turn - 1.57) * wide;
    c = over(c, A, 0.75 - abs(abs(across) - 1.5));
    c = line(c, B, p.y + 38.4, 0.16);
    c = line(c, B, p.y + 99.4, 0.14);
    if (p.z < 0.0) c = line(c, B, max(abs(p.x) - 0.1, -50.0 - p.y), 0.14);`,
});

Object.assign(GARMENTS, {
  splashTop: (item) => ({ ...GARMENTS.tank(item), material: patternMaterial(item) }),
});

// ---------- Jay's football kit ----------

// The goats and the lightning are our own: no badge, name or mark of a real team or brand goes on it.
// A goat that jumps to the left, in a box of 100 by 70
function drawGoat(g, x, y, size) {
  g.save();
  g.translate(x, y);
  g.scale(size / 100, size / 100);
  g.lineCap = g.lineJoin = "round";
  const limb = (wide, ...d) => { g.lineWidth = wide; g.beginPath(); g.moveTo(d[0], d[1]); for (let i = 2; i < d.length; i += 2) g.lineTo(d[i], d[i + 1]); g.stroke(); };
  // Body, neck and head
  g.beginPath();
  g.moveTo(30, 27); g.quadraticCurveTo(52, 22, 74, 27); g.quadraticCurveTo(88, 30, 86, 43); g.quadraticCurveTo(76, 47, 66, 44); g.quadraticCurveTo(50, 51, 36, 47);
  g.quadraticCurveTo(25, 43, 22, 30); g.lineTo(8, 29); g.quadraticCurveTo(3, 26, 8, 22); g.lineTo(20, 13); g.quadraticCurveTo(29, 12, 30, 27);
  g.fill();
  limb(5, 84, 31, 92, 20, 96, 21);                       // tail
  limb(5, 33, 42, 20, 50, 9, 46);                      // front legs
  limb(5, 40, 44, 32, 58, 20, 62);
  limb(6, 78, 41, 86, 52, 80, 64);                     // back legs
  limb(6, 71, 42, 73, 55, 62, 65);
  limb(4, 10, 29, 8, 37);                                // beard
  g.lineWidth = 5;                                       // horns
  for (const d of [0, 6]) { g.beginPath(); g.moveTo(21 + d, 14); g.quadraticCurveTo(27 + d, -1, 43 + d, 5); g.stroke(); }
  g.restore();
}
const KIT_GOLD = "#ecd3a8";
function drawBolt(g, x, y, size) {
  g.fillStyle = KIT_GOLD;
  g.beginPath();
  [[0.62, 0], [0.08, 0.58], [0.44, 0.56], [0.3, 1], [0.92, 0.36], [0.54, 0.39]].forEach(([a, b], i) => g[i ? "lineTo" : "moveTo"](x + (a - 0.5) * size, y + (b - 0.5) * size));
  g.fill();
}
// A shield with three goats
function drawCrest(g, x, y, size) {
  const w = size * 0.4, h = size * 0.5, shield = (k) => { g.beginPath(); g.moveTo(x - w * k, y - h * k); g.lineTo(x + w * k, y - h * k); g.lineTo(x + w * k, y + h * 0.3); g.quadraticCurveTo(x + w * k * 0.96, y + h * 0.78, x, y + h * k); g.quadraticCurveTo(x - w * k * 0.96, y + h * 0.78, x - w * k, y + h * 0.3); g.closePath(); g.fill(); };
  g.fillStyle = "#1a1530"; shield(1);
  g.fillStyle = "#5b4d73"; shield(0.94);
  g.fillStyle = "#2a2342"; shield(0.9);
  g.fillStyle = "#c23a6e";
  for (const [a, b] of [[-0.72, -0.76], [0.72, -0.44], [-0.72, -0.2], [0.72, 0.12], [-0.68, 0.34], [0.42, 0.62], [-0.3, 0.7]]) { g.beginPath(); g.arc(x + a * w, y + b * h, size * 0.017, 0, 7); g.fill(); }
  g.fillStyle = g.strokeStyle = KIT_GOLD;
  for (const [k, big] of [[-0.8, 0.43], [-0.19, 0.43], [0.4, 0.37]]) drawGoat(g, x - size * big / 2, y + k * h, size * big);
}

// The striped panel on the sides of the shirt and the shorts. "at" is -1 at its back edge and 1 at its front edge, "down" is how far down it is, and "panel" is more than 0 inside it.
const SIDE_PANEL = `
    if (panel > -0.5) {
      const vec3 SKY = vec3(0.012, 0.482, 0.828), WINE = vec3(0.259, 0.012, 0.092), SAND = vec3(0.843, 0.659, 0.399), NIGHT = vec3(0.008, 0.007, 0.045), LILAC = vec3(0.259, 0.133, 0.399), OLIVE = vec3(0.170, 0.145, 0.064);
      vec3 art = NIGHT;
      // At the bottom upright stripes, and slanted ones over them
      float low = down - bottom, stripes = 0.0;
      art = over(art, OLIVE, min(low, 0.3 - abs(at + 0.72)));
      art = over(art, SAND, min(low, 0.21 - abs(at + 0.2)));
      art = over(art, LILAC, min(low, 0.17 - abs(at - 0.2)));
      art = over(art, OLIVE, min(low, 0.16 - abs(at - 0.55)));
      art = over(art, SAND, min(low, 0.2 - abs(at - 0.9)));
      float along = down + at * slant, m = mod(along, 9.0);
      vec3 slanted = NIGHT;
      slanted = over(slanted, diffuseColor.rgb * 1.15, 0.45 - abs(m - 7.3));
      slanted = over(slanted, SKY, 0.75 - abs(m - 1.55));
      slanted = over(slanted, WINE, 0.6 - abs(m - 2.9));
      slanted = over(slanted, SAND, 0.65 - abs(m - 4.15));
      art = over(art, slanted, max(-low, min(1.9 - abs(along - bottom - 5.2), 9.0)));
      c = over(c, art, panel);
      c = line(c, c * 0.6, panel, 0.09);
    }`;

Object.assign(PATTERNS, {
  // A ribbed collar, seams at the shoulders, bands around the sleeves, and the striped panel under the arms
  kitTop: `
    float ax = abs(p.x), neck = edge;
    c *= 0.985 + 0.03 * sin(p.y * 7.0) * sin((p.x + p.z) * 7.0);
    float at = clamp(-(p.z + 0.9) / 4.6, -1.3, 1.3), down = -8.0 - p.y, bottom = 18.0, slant = 2.6;
    float panel = min(min(4.6 - abs(p.z + 0.9), down), min(19.0 - ax, ax - 6.0));` + SIDE_PANEL + `
    c = over(c, A * (0.95 + 0.05 * sin(atan(p.x, p.z) * 90.0)), 1.7 - neck);
    c = line(c, A * 0.7, neck - 1.8, 0.1);
    if (p.y > -6.0) c = line(c, A * 0.7, ax - 15.6 - (4.0 - p.y) * 0.1, 0.12);
    if (ax < 15.6) c = line(c, B, seg(vec2(ax, p.y), vec2(8.5, 8.4), vec2(15.4, 5.4)), 0.13);
    c = line(c, A * 0.7, ax - 31.4, 0.13);
    c = line(c, A * 0.7, p.y + 35.2, 0.12);`,
  // The same panel down the outside of each leg
  kitShorts: `
    c *= 0.985 + 0.03 * sin(p.y * 7.0) * sin((p.x + p.z) * 7.0);
    float across = (turn - 1.5) * wide, at = clamp(-across / 2.7, -1.3, 1.3), down = -37.0 - p.y, bottom = 27.0, slant = 1.6;
    float panel = min(2.7 - abs(across), down);` + SIDE_PANEL + `
    c = line(c, A * 0.7, p.y + 69.6, 0.13);
    if (p.z < 0.0) c = line(c, A * 0.7, max(abs(p.x) - 0.1, -50.0 - p.y), 0.12);
    c = over(c, A, p.y + 37.0);`,
});

const KITS = [
  { id: "kit-nishka-top", slot: "top", make: "splashTop", pattern: "splashTop", color: "#1c49c4", A: "#f1f3f8", B: "#0e1d56", print: { draw: drawSplash, size: [1024, 1536], front: true, clear: 1.85, ...SPLASH } },
  { id: "kit-nishka-pants", slot: "pants", make: "track", cut: "barrel", hem: -101, pattern: "whiteStripes", color: "#17181b", A: "#f2f2ef", B: "#08090a" },
  { id: "kit-jay-top", slot: "top", make: "panelTee", pattern: "kitTop", color: "#564a6b", A: "#483d5a", B: "#8d7fa6", print: { draw: (g, w, h) => { drawBolt(g, w * 0.2, h * 0.36, h * 0.2); drawCrest(g, w * 0.775, h * 0.46, h * 0.46); }, size: [1200, 900], front: true, low: -12, wide: 20, tall: 15 } },
  { id: "kit-jay-shorts", slot: "pants", make: "shorts", hem: -71, pattern: "kitShorts", color: "#564a6b", A: "#483d5a",
    print: [{ draw: (g, w, h) => drawBolt(g, w / 2, h / 2, w * 0.8), size: [512, 512], leg: -1, turn: 0.45, low: -67.5, wide: 5 }, { draw: (g, w, h) => drawCrest(g, w / 2, h / 2, w * 0.98), size: [512, 512], leg: 1, turn: 0.45, low: -67.5, wide: 6 }] },
];

// ---------- Socks ----------

// White football socks with ribs, black bars at the back and letters on the outside. The picture goes around the leg from
// the inside, over the front, the outside and the back.
const SOCK = { top: -91.5, low: -110.5, thick: 0.42, around: 72, rows: 40, wide: 1024, tall: 768 };
const sockPicture = (left) => makeCanvas(SOCK.wide, SOCK.tall, (g, w, h) => {
  const black = "#15151a";
  g.fillStyle = "#f4f4f2";
  g.fillRect(0, 0, w, h);
  // The bars get shorter and thinner further down
  g.fillStyle = black;
  for (let i = 0, y = h * 0.4; i < 8; i++) {
    const tall = i < 2 ? 30 : 15 - i, half = w * (0.115 - i * 0.009);
    g.fillRect(w * 0.75 - half, y, half * 2, tall);
    y += tall + 9;
  }
  // A band from the edge, with letters under it that read upwards
  g.fillRect(w * 0.4, 0, w * 0.055, h * 0.17);
  g.save();
  g.translate(w * 0.4275, h * 0.36);
  if (!left) g.scale(-1, 1);
  g.rotate(-Math.PI / 2);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `italic 900 58px "Arial Black", "Arial Rounded MT Bold", sans-serif`;
  g.fillText("GURTH", 0, 3, h * 0.34);
  g.restore();
  // Ribs, and a smooth band around the top
  for (let x = 0; x < w; x += w / 64) {
    const shade = g.createLinearGradient(x, 0, x + w / 64, 0);
    shade.addColorStop(0, "rgba(70, 74, 90, 0.34)"); shade.addColorStop(0.3, "rgba(70, 74, 90, 0)"); shade.addColorStop(0.75, "rgba(70, 74, 90, 0)"); shade.addColorStop(1, "rgba(70, 74, 90, 0.34)");
    g.fillStyle = shade;
    g.fillRect(x, h * 0.05, w / 64, h);
  }
  g.fillStyle = "rgba(70, 74, 90, 0.22)";
  g.fillRect(0, h * 0.05, w, 4);
});
const sockMaterials = [];
const sockMaterial = (left) => sockMaterials[+left] = sockMaterials[+left] || new THREE.MeshStandardMaterial({ map: makeTexture(sockPicture(left)), roughness: 0.95, side: THREE.DoubleSide });
// A sock for one leg of a body: side is -1 for the left leg and 1 for the right one
function sockShape(body, side) {
  const { top, low, thick, around, rows } = SOCK, weigh = skinWeights(body), { at } = body, { from, index: skin } = bodyParts;
  // The outline of the leg at a height: where the triangles of the skin cross it, as lines [x, z, x, z]
  const outline = (y) => {
    const lines = [];
    for (let i = 0; i < skin.length; i += 3) {
      const spots = [0, 1, 2].map((k) => from[skin[i + k]] * 3), cross = [];
      if (spots.some((s) => at[s] * side < 1 || Math.abs(at[s + 1] - y) > 12 || onHand[s / 3] > 0.5)) continue;
      for (let k = 0; k < 3; k++) {
        const p = spots[k], q = spots[(k + 1) % 3];
        if (at[p + 1] > y === at[q + 1] > y) continue;
        const t = (y - at[p + 1]) / (at[q + 1] - at[p + 1]);
        cross.push(mix(at[p], at[q], t), mix(at[p + 2], at[q + 2], t));
      }
      if (cross.length === 4) lines.push(cross);
    }
    return lines;
  };
  // How far it is from a spot inside to the outline
  const reach = (lines, cx, cz, dx, dz) => {
    let far = 0;
    for (const [x1, z1, x2, z2] of lines) {
      const bx = x2 - x1, bz = z2 - z1, d = dx * bz - dz * bx;
      if (Math.abs(d) < 1e-9) continue;
      const r = ((x1 - cx) * bz - (z1 - cz) * bx) / d, t = ((x1 - cx) * dz - (z1 - cz) * dx) / d;
      if (r > far && t > -0.001 && t < 1.001) far = r;
    }
    return far;
  };
  const middle = (y) => {
    const lines = outline(y), across = lines.flatMap((l) => [l[0], l[2]]), deep = lines.flatMap((l) => [l[1], l[3]]);
    return [(Math.min(...across) + Math.max(...across)) / 2, (Math.min(...deep) + Math.max(...deep)) / 2];
  };
  const ankle = middle(-106), calf = middle(top), before = [], position = [], uv = [], bone = [], weight = [], index = [];
  for (let j = 0; j <= rows; j++) {
    // The first row is the inside of the edge, close to the skin
    const y = j ? mix(top, low, (j - 1) / (rows - 1)) : top - 0.5, t = clamp((y - top) / (-106 - top), 0, 1), cx = mix(calf[0], ankle[0], t), cz = mix(calf[1], ankle[1], t);
    const lines = outline(y), crease = 0.16 * Math.sin((y + 104) * 1.9) * smooth((-99 - y) / 3), above = j ? thick + crease + 0.12 * smooth((y - top + 1.1) / 0.5) : -0.15;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2, dx = -side * Math.cos(a), dz = -Math.sin(a);
      // In the boot it does not follow the foot
      const leg = before[i] = y < -104 ? Math.min(reach(lines, cx, cz, dx, dz) || 9, before[i]) : reach(lines, cx, cz, dx, dz), r = leg + above - 0.3 * smooth((-107 - y) / 1.5);
      const p = [cx + dx * r, y, cz + dz * r], pull = weigh(...p), sum = pull.reduce((s, q) => s + q[1], 0);
      position.push(...p.map((v) => v * SIZE));
      uv.push(i / around, 1 - (top - y) / (top - low));
      for (let k = 0; k < 4; k++) { bone.push(pull[k] ? pull[k][0] : 0); weight.push(pull[k] ? pull[k][1] / sum : 0); }
      if (j < rows && i < around) {
        const q = j * (around + 1) + i, down = q + around + 1;
        index.push(...(side > 0 ? [q, q + 1, down, q + 1, down + 1, down] : [q, down, q + 1, q + 1, down, down + 1]));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(bone, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weight, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// ---------- Jewels ----------

const GOLD = new THREE.MeshStandardMaterial({ color: "#e2ad45", metalness: 0.55, roughness: 0.28 });
// The line of a necklace. It lies on the skin, and over the edge of the top. front and back are how high it hangs.
function necklaceLine(body, top, front, back) {
  const AROUND = 72, distance = skinDistance(body), rest = top && top.attributes.rest, spots = [];
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2, share = (1 - Math.exp(-2.2 * (1 - Math.cos(a)))) / (1 - Math.exp(-4.4));
    const from = [Math.sin(a) * 6.2, mix(front, back, share), 0.8 - Math.cos(a) * 6.2], p = onSkin(distance, from, 0), q = onSkin(distance, from, 1.5), out = q.map((v, k) => v - p[k]), long = Math.hypot(...out) || 1;
    spots.push({ p, out: out.map((v) => v / long), room: 0.35 });
  }
  if (rest) for (let j = 0; j < rest.count; j++) {
    if (rest.getY(j) < front - 3) continue;
    for (const s of spots) {
      const d = [rest.getX(j) - s.p[0], rest.getY(j) - s.p[1], rest.getZ(j) - s.p[2]], up = d[0] * s.out[0] + d[1] * s.out[1] + d[2] * s.out[2];
      if (up < 5 && up > -1 && d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - up * up < 2.6) s.room = Math.max(s.room, up + 0.35);
    }
  }
  const at = (i) => spots[(i + AROUND) % AROUND].room;
  const rooms = spots.map((_, i) => Math.max(at(i - 1), at(i), at(i + 1), (at(i - 2) + at(i - 1) + at(i) + at(i + 1) + at(i + 2)) / 5));
  return new THREE.CatmullRomCurve3(spots.map((s, i) => V(...s.p.map((v, k) => v + s.out[k] * rooms[i]))), true);
}
// The same small shape many times along a line. set(i, o) turns and sizes one, and gives its colour.
function strung(line, shape, material, apart, set) {
  const count = Math.floor(line.getLength() / apart), m = new THREE.InstancedMesh(shape, material, count), o = new THREE.Object3D(), colour = new THREE.Color();
  for (let i = 0; i < count; i++) {
    line.getPointAt(i / count, o.position);
    o.scale.setScalar(1);
    o.up.set(0, 1, 0);
    o.lookAt(line.getTangentAt(i / count).add(o.position));
    const c = set(i, o);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (c) m.setColorAt(i, colour.set(c));
  }
  m.frustumCulled = false;
  m.castShadow = true;
  return m;
}
// Only the outline of a star
function starShape(big, small, points) {
  const draw = (s, size) => {
    for (let i = 0; i < points * 2; i++) { const r = (i % 2 ? small : big) * size, a = (i / points) * Math.PI; s[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r); }
    s.closePath();
    return s;
  };
  const s = draw(new THREE.Shape(), 1);
  s.holes.push(draw(new THREE.Path(), 0.55));
  return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false });
}
const BEADS = ["#f2efe6", "#1c3f9c", "#f2efe6", "#b8d13f", "#c3262b", "#7db7dd", "#e87a24", "#d8c9a0", "#17255e", "#e6c22f", "#2f7f4c", "#f2efe6", "#c9a24a"];
const JEWELS = {
  // Through each ear lobe a big hoop, a smaller one through the edge of the ear above it, and a gold ball above them.
  // The holes are where the ears of the girl's head are, so the rings go in at the front and come out behind.
  earrings: {
    on: "head",
    make: ({ headSize, headDown }) => {
      const group = new THREE.Group(), side = new THREE.Vector3(), up = new THREE.Vector3(), front = new THREE.Vector3(), turned = new THREE.Matrix4();
      // "hang" is the way from the hole to the middle of the ring, and "turn" how far its outside is turned to the front
      const hoop = (s, hole, hang, turn, radius, thick) => {
        const m = hatPiece(group, new THREE.TorusGeometry(radius, thick, 10, 36), GOLD);
        up.set(0, -hang[0], -hang[1]).normalize();
        side.set(s * Math.cos(turn), 0, -Math.sin(turn)).addScaledVector(up, Math.sin(turn) * up.z).normalize();
        m.quaternion.setFromRotationMatrix(turned.makeBasis(side, up, front.crossVectors(side, up)));
        m.position.set(s * hole[0], hole[1], hole[2]).addScaledVector(up, -radius);
      };
      for (const s of [-1, 1]) {
        hoop(s, [7.25, 19.98, -2.75], [-1, 0], 0.6, 1.4, 0.19);
        hoop(s, [7.5, 20.85, -2.3], [-0.75, 0.66], 0, 0.62, 0.11);
        hatPiece(group, new THREE.SphereGeometry(0.3, 12, 10), GOLD).position.set(s * 8.1, 21.5, -1.8);
      }
      // They grow and come down with the head
      group.children.forEach((m) => { HEAD_FROM.forEach((v, k) => m.position.setComponent(k, mix(v, m.position.getComponent(k), headSize))); m.position.y -= headDown; m.scale.setScalar(headSize); });
      return group;
    },
  },
  // A gold chain, and under it a string of glass beads in all colours with a star
  necklaces: {
    on: "chest",
    make: (body, top) => {
      const group = new THREE.Group(), rnd = makeRandom(8);
      group.add(strung(necklaceLine(body, top, 3.8, 11.2), new THREE.TorusGeometry(0.17, 0.065, 6, 10), GOLD, 0.26, (i, o) => { o.rotateY(Math.PI / 2); if (i % 2) o.rotateX(Math.PI / 2); o.scale.x = 1.25; }));
      const line = necklaceLine(body, top, 2.4, 12);
      group.add(strung(line, new THREE.SphereGeometry(0.31, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.25 }), 0.47, (i, o) => {
        const size = 0.75 + rnd() * 0.4;
        o.scale.set(size, size, 0.7 + rnd() * 0.25);
        return BEADS[Math.floor(rnd() * BEADS.length)];
      }));
      const star = hatPiece(group, starShape(1.05, 0.42, 4), GOLD), p = line.getPointAt(0.04);
      star.position.set(p.x, p.y - 1.35, p.z - 0.75);
      star.rotation.x = 0.25;
      return group;
    },
  },
};

// Adding ?nishka to the address of the game starts it as Nish, also when she is not open
const CHARACTER_TRIAL = CHARACTERS.find((c) => new URLSearchParams(location.search).has(c.id));
if (CHARACTER_TRIAL) save.character = CHARACTER_TRIAL.id;
// Can you climb as this character? The best climb on the map tells if a prize was won, so nothing more has to be saved
const hasCharacter = (c) => c.open || Boolean(c.prize && save.bests[c.prize.map] >= c.prize.metres);
// The character that was picked in the shop, if she can still be played
const pickedCharacter = () => CHARACTERS.find((c) => c.id === save.character && (hasCharacter(c) || c === CHARACTER_TRIAL)) || null;
// Not in a race: there everyone is equal, and climbs as their own girl or boy
const playingAs = () => (race.on || party.on ? null : pickedCharacter());

// The winter clothes that a character has on: the only ones she can wear besides her own
const winterClothes = () => Object.fromEntries(Object.entries(save.winter).filter(([, id]) => clothesById(id)));
// Puts a character on the model. "tries" is something from the shop that she tries on
function dressCharacter(character, tries) {
  const { look } = character, wearing = { ...look.wearing, ...(character === pickedCharacter() ? winterClothes() : {}) };
  if (tries) wearing[tries.slot] = tries.id;
  dressModel({ ...look, wearing });
  chalkBag.wear(wearing.bag || "bag-none");
}
