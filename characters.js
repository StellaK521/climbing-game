// Characters: climbers with a look of their own, in the Climber part of the shop. Later they will be unlocked by climbing
// routes. They have no upgrades, and of the clothes in the shop only the winter ones. Until then "open" lets everyone play one, with "Locking soon" in the shop. Without it the shop only shows them.
//
// To add one, add a line to CHARACTERS. Their clothes are in KITS: those work like CLOTHES in clothes.js, but are not for sale.
// Do not copy the face, the name, the sponsors or the team clothes of a real person who did not agree to it.
//
// colour is the hair, and shoes is the number of the pair (see SHOE_PICTURES). strength and endurance
// are how good they are: 1 is as good as the girl or boy with every upgrade, and 1.1 is a tenth better. Endurance is chalk and
// shoes together. These fill the bars in the shop, and count for real, see powers() in save.js. Characters are hard to unlock, so
// they should be about as good as that, or a little better. power is a super power, see power.js.
// id is in the saved games, so it stays the same when the name changes.
// face changes the shape of the face, see FACES in bodies.js. about is the text behind the question mark in the shop.

// The same text for the girl and the boy
const ABOUT_CLIMBER = "Just a simple climber who enjoys some casual dynoing.";

const CHARACTERS = [
  {
    id: "nishka", name: "Nish", about: "An up and coming pro climber who is nimble and able to find some small holds to take a quick rest on.",
    open: true, strength: 0.9, endurance: 0.9, power: "rest",
    look: {
      who: "girl", build: 2, skin: "#b0754f", colour: "#110e0f", hair: "lowpony", shoes: 5,
      wearing: { pants: "kit-nishka-pants", top: "kit-nishka-top", hat: "hat-none", eyes: "eyes-none" },
      own: { face: "nishka", eyes: "#3b2116", lips: "#bd5367", brows: "#0b0706", thickBrows: true, browsHigh: 1.22, browsFull: 1.45, browsStraight: 0.95, lashes: 1.32, jewels: ["earrings", "necklaces"] },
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

const KITS = [
  { id: "kit-nishka-top", slot: "top", make: "splashTop", pattern: "splashTop", color: "#1c49c4", A: "#f1f3f8", B: "#0e1d56", print: { draw: drawSplash, size: [1024, 1536], front: true, clear: 1.85, ...SPLASH } },
  { id: "kit-nishka-pants", slot: "pants", make: "track", cut: "barrel", hem: -101, pattern: "whiteStripes", color: "#17181b", A: "#f2f2ef", B: "#08090a" },
];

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
    make: () => {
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
// The character that was picked in the shop, if she can still be played
const pickedCharacter = () => CHARACTERS.find((c) => c.id === save.character && (c.open || c === CHARACTER_TRIAL)) || null;
// Not in a race: there everyone is equal, and climbs as their own girl or boy
const playingAs = () => (race.on || party.on ? null : pickedCharacter());

// The winter clothes that a character has on: the only ones she can wear besides her own
const winterClothes = () => Object.fromEntries(Object.entries(save.winter).filter(([, id]) => clothesById(id)));
// Puts a character on the model. "tries" is something from the shop that she tries on
function dressCharacter(character, tries) {
  const { look } = character, wearing = { ...look.wearing, ...(character === pickedCharacter() ? winterClothes() : {}) };
  if (tries) wearing[tries.slot] = tries.id;
  dressModel({ ...look, wearing });
  chalkBag.wear("bag-none");
}
