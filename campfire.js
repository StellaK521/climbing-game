// The igloos on some ledges of the snowy mountain, each with a campfire inside, and the warmth she loses
// while she climbs. In front of an igloo she gets warm again. Without any warmth left she freezes (ice-block.js), and falls.

// How big an igloo is, how close to the middle of it she gets warm, and how far out she walks around it
const IGLOO = { wide: 88, deep: 82, high: 122, door: 41, straight: 40, porch: 17, near: 150, walk: 141, edge: 170 };
const START_FIRE = { a: 172 / 560, rad: 560 + 44, near: 125 };   // the one beside the place where you start

// An igloo in the middle of a ledge, where the rock leaves the most room for it
function planIgloo(deck) {
  const most = (a) => Math.max(...[-40, 0, 40].flatMap((x) => [10, 60].map((y) => trunkRadius(a + x / R, deck.h + y))));
  const best = [0.48, 0.5, 0.52].map((t) => ({ a: mix(deck.lo, deck.hi, t) })).map((p) => ({ ...p, rock: most(p.a) })).sort((p, q) => p.rock - q.rock)[0];
  deck.fire = { a: best.a, rad: R + 34, near: IGLOO.near };
}
// 1 in front of the igloo of a ledge, and 0 away from it
const besideIgloo = (deck, a) => (deck.fire && !deck.ground ? smooth((132 - Math.abs(turnBetween(deck.fire.a, a)) * R) / 52) : 0);
// Is an igloo between her and the rock? Then she has to walk to the side of it before she can climb.
const behindIgloo = (p) => p.kind === "platform" && Boolean(p.deck && p.deck.fire) && !p.deck.ground && Math.abs(turnBetween(p.deck.fire.a, p.a)) * R < 118;
// Would she hang inside an igloo from a hold here? Her feet are 200 below it, and her knees 50 to each side.
function overIgloo({ fire, h: low }, a, h) {
  const feet = clamp((h - low - 200) / IGLOO.high, 0, 1);
  return h > low && h < low + 200 + IGLOO.high && Math.abs(turnBetween(fire.a, a)) * R < IGLOO.wide * Math.sqrt(1 - feet * feet) + 50;
}
// A ledge sticks out further in front of its igloo, so that there is room to walk around it
const ledgeEdge = (deck, a) => mix(PLATFORM_RAD, R + IGLOO.edge, besideIgloo(deck, a));

// ---------- 3D shapes ----------

const fireTime = { value: 0 };
let fireParts = null;
function getFireParts() {
  if (fireParts) return fireParts;
  const rnd = makeRandom(12), BARK = new THREE.Color("#6d4a31"), BURNT = new THREE.Color("#17100d"), GLOW = new THREE.Color("#ff6a14"), CUT = new THREE.Color("#e0b67c");
  const GREY = new THREE.Color("#7b7f86"), DARK = new THREE.Color("#3c3f45"), SNOW = new THREE.Color("#f3f8ff");
  // Stones in a ring: dark, with a warm light on the side of the fire, and a little snow on the outside
  const parts = [], STONES = 10;
  for (let i = 0; i < STONES; i++) {
    const a = (i / STONES) * Math.PI * 2 + rnd() * 0.2, r = 5.4 + rnd() * 2.2, d = 21;
    parts.push({ a: [Math.sin(a) * d, r * 0.45, Math.cos(a) * d], ra: r, squash: [1 + rnd() * 0.25, 0.85, 1 + rnd() * 0.25] });
  }
  const stones = makeShape(parts, {
    step: 1.9, blend: 0.8, ripple: (x, y, z) => Math.abs(wobble(x * 0.6, y * 0.6, z * 0.6)) * 0.9 + wobble(x * 1.7, y * 1.5, z * 1.6) * 0.2,
    paint: (x, y, z, up) => {
      const d = Math.hypot(x, z), c = GREY.clone().lerp(DARK, clamp(0.5 + wobble(x, y, z) * 0.6, 0, 1));
      return c.lerp(BURNT, smooth((21 - d) / 6) * 0.6).lerp(SNOW, smooth((up - 0.55) * 4) * smooth((d - 20) / 4));
    },
  });
  // Logs that lean against each other like a tent, burnt at the bottom, and embers under them
  const logs = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3 + rnd() * 0.3, far = 12.5 + rnd() * 3, over = 3 + rnd() * 2, tall = 36 + rnd() * 9;
    logs.push({ a: [Math.sin(a) * far, 1.5, Math.cos(a) * far], b: [-Math.sin(a + 0.5) * over, tall, -Math.cos(a + 0.5) * over], ra: 2.7 + rnd() * 0.8, rb: 2 + rnd() * 0.5, cut: true });
  }
  const wood = makeShape(logs, {
    step: 1.35, blend: 0.5, ripple: (x, y, z) => Math.sin(Math.atan2(x, z) * 34 + y * 0.4) * 0.22 + wobble(x * 2, y * 0.5, z * 2) * 0.2,
    paint: (x, y, z, up) => {
      const c = BARK.clone().lerp(BURNT, clamp(1.1 - y / 24 + wobble(x, y * 0.6, z) * 0.35, 0, 0.95));
      return y > 33 && up > 0.6 ? CUT : c;
    },
  });
  const coals = makeShape([{ a: [0, 0, 0], ra: 13, squash: [1, 0.36, 1] }], {
    step: 1.8, ripple: (x, y, z) => Math.abs(wobble(x * 1.1, y, z * 1.1)) * 1.6,
    paint: (x, y, z) => BURNT.clone().lerp(GLOW, smooth(0.62 - Math.abs(wobble(x * 1.1, y, z * 1.1)) * 1.3)),
  });

  // The flames: three flat sheets that always face the camera, each with its own rhythm
  const pos = [], uv = [], own = [];
  for (const [x, wide, tall, seed] of [[0, 23, 62, 0.1], [-6, 15, 41, 0.45], [7, 14, 36, 0.8]]) {
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(x + (u - 0.5) * wide * 2, v * tall, (seed - 0.4) * 6); uv.push(u, v); own.push(seed); }
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  sheet.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  sheet.setAttribute("own", new THREE.Float32BufferAttribute(own, 1));
  const flame = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: fireTime },
    vertexShader: `attribute float own; varying vec2 vUv; varying float vOwn;
      void main() {
        vUv = uv;
        vec3 middle = (modelMatrix * vec4(0.0, 3.0, 0.0, 1.0)).xyz, to = cameraPosition - middle;
        vOwn = own + fract(middle.x * 0.013 + middle.y * 0.007);
        to.y = 0.0; to = normalize(to);
        vec3 side = vec3(to.z, 0.0, -to.x);
        gl_Position = projectionMatrix * viewMatrix * vec4(middle + side * position.x + vec3(0.0, position.y, 0.0) + to * (position.z + 3.0), 1.0);
      }`,
    fragmentShader: `uniform float time; varying vec2 vUv; varying float vOwn;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
      void main() {
        float t = time * (1.5 + vOwn * 0.4) + vOwn * 37.0;
        vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
        // Tongues that rise, bend and tear off at the top
        p.x += (noise(vec2(p.x * 1.6 + vOwn * 9.0, p.y * 2.4 - t * 1.7)) - 0.5) * 1.05 * p.y;
        float torn = noise(vec2(p.x * 4.2, p.y * 3.2 - t * 2.6)) * 0.62 + noise(vec2(p.x * 9.0 + 4.0, p.y * 7.0 - t * 4.0)) * 0.38;
        float body = 1.0 - abs(p.x) / (0.62 * pow(max(1.0 - p.y, 0.0), 0.62) + 0.02);
        float heat = body * 1.15 - torn * (0.35 + p.y * 1.25) + 0.12;
        float solid = smoothstep(0.0, 0.16, heat) * smoothstep(0.0, 0.07, vUv.y);
        vec3 colour = mix(vec3(0.95, 0.13, 0.01), vec3(1.0, 0.46, 0.04), smoothstep(0.02, 0.32, heat));
        colour = mix(colour, vec3(1.0, 0.83, 0.32), smoothstep(0.3, 0.62, heat));
        colour = mix(colour, vec3(1.0, 0.97, 0.78), smoothstep(0.62, 0.95, heat));
        if (solid < 0.02) discard;
        gl_FragColor = vec4(colour * 1.15, solid * 0.93);
        #include <colorspace_fragment>
      }`,
  });
  // A soft glow around it all
  const glow = new THREE.SpriteMaterial({ map: dustTexture, color: "#ff8a2c", transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  fireParts = {
    stones, wood, coals, sheet, flame, glow,
    painted: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    hot: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  return fireParts;
}

// The igloo: rows of snow blocks around a smooth dome, and a short arch in front of the door. Every block is
// only a few triangles. z points to the door, and the back disappears into the rock.
let iglooParts = null;
function getIglooParts() {
  if (iglooParts) return iglooParts;
  const { wide, deep, high, door, straight, porch } = IGLOO, rnd = makeRandom(31), HALF = Math.PI / 2;
  const SNOW = new THREE.Color("#eef5fd"), BLUE = new THREE.Color("#b4d0ea"), JOINT = new THREE.Color("#86a9cb"), WARM = new THREE.Color("#ff9a45"), EMBER = new THREE.Color("#8a3a17");
  const collect = () => ({ pos: [], colour: [] });
  const tri = (to, corners, colours) => corners.forEach((p, i) => { to.pos.push(...p); const c = colours[i] || colours; to.colour.push(c.r, c.g, c.b); });
  const quad = (to, p, q, r, s, colour) => { tri(to, [p, q, r], colour); tri(to, [p, r, s], colour); };   // seen from the side where they turn left
  const done = ({ pos, colour }) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
    g.computeVertexNormals();
    return g;
  };
  // A spot on the dome. around is 0 at the door, up goes from 0 to 1, and out is how far it sticks out
  const spot = (around, up, out = 0) => {
    const c = Math.cos(up * HALF), s = Math.sin(up * HALF);
    return [Math.sin(around) * c * (wide + out), s * (high + out), Math.cos(around) * c * (deep + out)];
  };
  const inDoor = ([x, y, z], size) => z > 0 && Math.hypot(x, Math.max(0, y - straight)) < size;
  // One block: a face, and four slanted sides down into the joints. at(u, v, out) gives its corners
  const block = (to, at, tall) => {
    const c = BLUE.clone().lerp(SNOW, 0.45 + rnd() * 0.55), side = c.clone().lerp(JOINT, 0.55), i = 0.055, j = 0.075, out = tall * (0.85 + rnd() * 0.4);
    const low = [at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)], face = [at(i, j, out), at(1 - i, j, out), at(1 - i, 1 - j, out), at(i, 1 - j, out)];
    quad(to, ...face, c);
    for (let k = 0; k < 4; k++) quad(to, low[k], low[(k + 1) % 4], face[(k + 1) % 4], face[k], k === 2 ? SNOW : side);
  };

  const outside = collect(), inside = collect(), ROWS = 7;
  for (let row = 0; row < ROWS; row++) {
    const lo = row / ROWS, hi = (row + 1) / ROWS, many = row === ROWS - 1 ? 5 : Math.round(21 * Math.cos((lo + 0.03) * HALF)), shift = (row % 2) * 0.5 + rnd() * 0.2;
    for (let i = 0; i < many; i++) {
      const at = (u, v, out) => spot(((i + u + shift) / many) * Math.PI * 2, mix(lo, hi, v), out);
      if ([0, 0.25, 0.5, 0.75, 1].some((u) => [0, 0.5, 1].some((v) => inDoor(at(u, v, 0), door + 4))) || at(0.5, 0.5, 0)[2] < -deep * 0.72) continue;
      block(outside, at, 5);
    }
  }
  // The smooth dome under the blocks, and the same one seen from the inside, lit by the fire
  const AROUND = 66, UP = 17;
  for (let j = 0; j < UP; j++) for (let i = 0; i < AROUND; i++) {
    const at = (u, v, out) => spot(((i + u) / AROUND) * Math.PI * 2, (j + v) / UP, out), four = (out) => [at(0, 0, out), at(1, 0, out), at(1, 1, out), at(0, 1, out)];
    if (four(0).some((p) => inDoor(p, door + 1))) continue;
    quad(outside, ...four(0), JOINT);
    const [p, q, r, s] = four(-5), glow = ([x, y, z]) => EMBER.clone().lerp(WARM, clamp(1.25 - Math.hypot(x, y - 34, z + 40) / 95, 0, 1));
    tri(inside, [p, r, q], [p, r, q].map(glow));
    tri(inside, [p, s, r], [p, s, r].map(glow));
  }
  // The arch: straight at the bottom and round at the top
  const back = deep * 0.55, front = deep + porch, PIECES = 9, length = straight * 2 + Math.PI * door;
  const arch = (t, size, z) => {
    const d = t * length;
    if (d < straight) return [size, d, z];
    if (d > length - straight) return [-size, length - d, z];
    const turn = (d - straight) / door;
    return [Math.cos(turn) * size, straight + Math.sin(turn) * size, z];
  };
  for (let i = 0; i < PIECES; i++) {
    const t = (u) => (i + u) / PIECES;
    for (let k = 0; k < 2; k++) block(outside, (u, v, out) => arch(t(u), door + 11 + out, mix(front, back, (k + v) / 2)), 3);
    block(outside, (u, v, out) => arch(t(u), mix(door, door + 11, v), front + out), 3);
    for (let k = 0; k < 3; k++) {
      const p = arch(t(k / 3), door, front), q = arch(t((k + 1) / 3), door, front), r = arch(t((k + 1) / 3), door, back), s = arch(t(k / 3), door, back), cold = BLUE.clone().lerp(WARM, 0.35);
      tri(inside, [p, r, q], [cold, WARM, cold]);
      tri(inside, [p, s, r], [cold, WARM, WARM]);
    }
  }
  const snow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  catchShadow(snow);
  iglooParts = { outside: done(outside), inside: done(inside), snow, lit: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  return iglooParts;
}

function makeIgloo() {
  const { outside, inside, snow, lit } = getIglooParts(), root = new THREE.Group(), shell = new THREE.Mesh(outside, snow), fire = makeFire();
  shell.castShadow = shell.receiveShadow = true;
  fire.position.z = 12;
  root.add(shell, new THREE.Mesh(inside, lit), fire);
  return root;
}
function makeFire() {
  const { stones, wood, coals, sheet, flame, glow, painted, hot } = getFireParts(), root = new THREE.Group();
  for (const [shape, material] of [[stones, painted], [wood, painted], [coals, hot], [sheet, flame]]) {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = material === painted;
    if (material === flame) { m.renderOrder = 2; m.position.y = 3; }
    root.add(m);
  }
  const s = new THREE.Sprite(glow);
  s.position.y = 24;
  s.scale.setScalar(150);
  root.add(s);
  return root;
}
function addIgloo(deck, group) {
  const igloo = makeIgloo();
  igloo.position.copy(place(deck.fire.a, deck.fire.rad, deck.h));
  igloo.rotation.y = deck.fire.a;
  group.add(igloo);
}

// One lamp for all the fires: it is always at the one closest to her
const fireLight = new THREE.PointLight("#ff8b3a", 0, 520, 1.6);
fireLight.visible = false;
scene.add(fireLight);
let nextSpark = 0;
const _fire = new THREE.Vector3();
function updateFires() {
  fireLight.visible = onSnow();   // turning a lamp on or off in a climb would make every material anew
  fireLight.intensity = 0;
  if (!onSnow() || view.h > 320 * PX + 600 || game.shopping) return;
  fireTime.value = view.time;
  const { x, y, z } = body.chest.p;
  let best = null, least = 1e9;
  for (const [fire, h] of [[START_FIRE, 0], ...tree.platforms.filter((d) => d.fire).map((d) => [d.fire, d.h])]) {
    const s = flat({ ...fire, h }), far = Math.hypot(s.x - x, h + 40 - y, s.z - z);
    if (far < least) { least = far; best = { ...fire, h, s }; }
  }
  const t = view.time, flicker = 0.86 + 0.1 * Math.sin(t * 11) * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 23);
  fireLight.position.copy(place(best.a, best.rad + IGLOO.deep + 6, best.h + 40));
  fireLight.intensity = 2100 * flicker;
  if (least < 900 && t > nextSpark) {
    nextSpark = t + 0.07 + Math.random() * 0.16;
    _fire.set(best.s.x, best.h + 34, best.s.z);   // sparks inside, and smoke from the top
    if (Math.random() < 0.6) puff(_fire, 1, { colour: Math.random() < 0.5 ? "#ffb13d" : "#ff7a22", size: 2.6, speed: 46, long: 1.1, opacity: 1, fall: -120 });
    else puff(_fire.setY(best.h + IGLOO.high + 6), 1, { colour: "#9aa0a8", size: 17, speed: 14, long: 1.7, opacity: 0.2, fall: -60 });
  }
}

// ---------- Warmth ----------

const besideFire = () => game.mode === "platform" && Boolean(game.at.deck.fire) && Math.abs(turnBetween(game.at.deck.fire.a, game.at.a)) * R < game.at.deck.fire.near;

function updateWarmth(dt) {
  if (!onSnow() || game.over || iceBlock.on) return;
  const warm = besideFire(), before = game.warmth;
  if (warm) game.warmth = Math.min(100, before + SETTINGS.warmthPerSecond * dt);
  else if (!game.at.ground || game.mode !== "platform") {
    const seconds = mix(SETTINGS.warmthSeconds, SETTINGS.warmthSecondsHigh, clamp(game.at.h / PX / SETTINGS.hardMetres, 0, 1));
    game.warmth = Math.max(0, before - (100 / seconds) * dt);
  }
  if (before > 30 && game.warmth <= 30) say("You are getting cold! Find an igloo");
  if (game.warmth <= 0 && (game.mode === "hold" || game.mode === "platform")) iceBlock.begin();   // see ice-block.js
}
// How much she shivers: not at all until the warmth is almost gone
const shiver = () => (onSnow() && !game.over && !iceBlock.on ? smooth((35 - game.warmth) / 30) * Math.sin(view.time * 62) * 1.3 : 0);

function drawWarmth() {
  if (!onSnow()) return;
  const w = game.warmth / 100, warmthBar = $("warmth").querySelector("i");
  warmthBar.style.width = Math.round(w * 100) + "%";
  warmthBar.style.background = w > 0.5 ? "" : w > 0.25 ? "#a9dcf2" : "#5cb8ff";
  $("warmth").classList.toggle("warming", besideFire() && w < 1);
  $("frost").style.opacity = game.over ? 0 : smooth((0.6 - w) / 0.55).toFixed(2);   // ice grows in from the edges of the screen
}
