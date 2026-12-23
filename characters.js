// Characters: climbers with a look of their own, in the Climber part of the shop. They are not open yet. Later they will
// be unlocked by climbing routes, so for now the shop only shows them.
//
// To add one, add a line to CHARACTERS. Their clothes are in KITS: those work like CLOTHES in clothes.js, but are not for sale.
// Every character is made up. Do not copy the face, the name, the sponsors or the team clothes of a real person.
//
// build can be between two builds: 2.35 is a third of the way from fit to ripped. colour is the hair, and shoes is the number of
// the pair (see SHOE_PICTURES). face changes the shape of the face, see FACES in bodies.js.

const CHARACTERS = [
  {
    id: "juno", name: "Juno Vale", about: "Competition climber. Calm on the wall, quick on the dynos.",
    look: {
      who: "girl", build: 2.35, skin: 1, colour: "#e6cf9f", hair: "highpony", shoes: 5,
      wearing: { pants: "kit-juno-pants", top: "kit-juno-top", hat: "kit-juno-band", eyes: "eyes-none" },
      own: { face: "juno", eyes: "#5f8f86", brows: "#a5875a", thickBrows: true },
    },
  },
];

// A badge with a carabiner in it, on the left of the chest
function drawBadge(g, w, h) {
  const at = [w * 0.74, h * 0.19], size = w * 0.095;
  g.translate(...at);
  g.lineJoin = g.lineCap = "round";
  const six = (r) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.sin((i * Math.PI) / 3) * r, -Math.cos((i * Math.PI) / 3) * r); g.closePath(); };
  six(size); g.fillStyle = "#f4f3ee"; g.fill();
  six(size * 0.86); g.fillStyle = "#1d2a4d"; g.fill();
  g.rotate(0.35);
  g.strokeStyle = "#f4f3ee";
  g.lineWidth = size * 0.17;
  g.beginPath(); g.roundRect(-size * 0.27, -size * 0.52, size * 0.54, size * 1.04, [size * 0.27, size * 0.27, size * 0.2, size * 0.2]); g.stroke();
  g.strokeStyle = "#d3303a";
  g.beginPath(); g.moveTo(size * 0.27, -size * 0.22); g.lineTo(size * 0.27, size * 0.24); g.stroke();
}

Object.assign(PATTERNS, {
  // Dark sides with a red and a white stripe that sweep up to the back, and dark edges
  kitTop: `
    float ax = abs(p.x);
    float flank = ax - 10.3 - 0.012 * pow(p.y + 16.0, 2.0) * step(-16.0, p.y);
    c = over(c, A, flank);
    float sweep = p.y + 24.5 - (ax - 10.0) * 1.15;
    c = over(c, diffuseColor.rgb, min(flank, 2.1 - abs(sweep - 4.6)));
    c = over(c, B, min(flank, 2.1 - abs(sweep)));
    float strap = p.y - 7.4 + abs(p.z + 1.0) * 0.12;   // the top of the shoulders
    c = over(c, A, strap);
    c = over(c, B, 0.65 - abs(strap + 0.2));
    c = line(c, A * 0.75, flank, 0.1);
    c = over(c, A, 1.15 - edge);
    c = line(c, c * 0.7, edge - 1.25, 0.09);
    c = line(c, c * 0.75, p.y + 33.4, 0.13);`,
  // Leggings: a seam that sweeps across each thigh, and a wide band at the waist
  leggings: `
    float sweep = p.y + 63.0 + side * 9.0;
    if (p.z < 0.0) c = over(c, A, -sweep);
    if (p.z < 0.0) c = line(c, B, sweep, 0.17);
    c = line(c, B, abs(turn) - 1.57, 0.022);
    if (p.z > 0.0) c = line(c, B, p.y + 80.0 - side * 3.0, 0.14);
    c = line(c, B, p.y + 40.5, 0.14);
    c = line(c, B, p.y + 101.6, 0.14);`,
});

Object.assign(GARMENTS, {
  leggings: (item) => ({
    parts: [{ a: [-9, -36, 0], b: [-9, -103, 0], ra: 12 }, { a: [9, -36, 0], b: [9, -103, 0], ra: 12 }],
    close: true, hem: -103, ease: 0.5, fabric: "stretch",
    ripple: (x, y, z) => 0.14 * Math.exp(-(((y + 76) / 6) ** 2)) * smooth(z / 5 + 0.5) * Math.sin(y * 1.4 + x * 0.25),
    material: patternMaterial({ roughness: 0.7, ...item }),
  }),
  kitTop: (item) => ({ ...GARMENTS.tank(item), material: patternMaterial(item) }),
  // A stretchy band around the head. It lies on the hair, so its shape comes later: see bandAround() in hats.js
  headband: (item) => {
    const object = new THREE.Group(), band = hatPiece(object, undefined, new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.85, side: THREE.DoubleSide }));
    return { object, band };
  },
});

const KITS = [
  { id: "kit-juno-top", slot: "top", make: "kitTop", pattern: "kitTop", color: "#c8303a", A: "#26365f", B: "#f4f3ee", print: { draw: drawBadge, size: [1024, 1024], front: true } },
  { id: "kit-juno-pants", slot: "pants", make: "leggings", pattern: "leggings", color: "#1d2130", A: "#171a27", B: "#434a62" },
  { id: "kit-juno-band", slot: "hat", make: "headband", color: "#1b2136" },
];

// Puts a character on the model
function dressCharacter({ look }) {
  dressModel(look);
  chalkBag.wear("bag-none");
}

// The face of a character, for the shop. The pictures in the shop are ready-made: see shopPicturesFile() in shop.js.
function characterPicture({ look }) {
  const c = makeClimber(), stage = new THREE.Scene(), lamp = new THREE.DirectionalLight("#fff4e0", 2.4), size = 256;
  asClimber(c, () => { dressModel(look); model.standStill(); });
  lamp.position.set(-1, 1.2, -1.6);
  stage.add(c.model.root, lamp, new THREE.HemisphereLight("#ffffff", "#b9a58c", 1.7));
  const eye = new THREE.PerspectiveCamera(20, 1, 1, 1000);
  eye.position.set(-52, 30 * SIZE, -118);
  eye.lookAt(0, 25.5 * SIZE, 0);
  return photograph(stage, eye, size);
}
