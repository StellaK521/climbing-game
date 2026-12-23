// The campfires on the ledges of the snowy mountain, and the warmth she loses while she climbs.
// Next to a fire she gets warm again. Without any warmth left she freezes, and falls.

const FIRE = { wide: 25, near: 105 };                      // how wide a fire is, and how close to it she gets warm
const START_FIRE = { a: 122 / 560, rad: 560 + 58 };        // the one beside the place where you start

// Every ledge gets a fire, in one of these spots: where the rock leaves the most room for it
function planFire(deck, spots) {
  const most = (a) => Math.max(...[-22, 0, 22].flatMap((x) => [4, 24].map((y) => trunkRadius(a + x / R, deck.h + y))));
  const best = spots.map((a) => ({ a, rock: most(a) })).sort((p, q) => p.rock - q.rock)[0];
  deck.fire = { a: best.a, rad: Math.max(R + 14, best.rock + FIRE.wide - 2) };
}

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
function addFire(deck, group) {
  const fire = makeFire();
  fire.position.copy(place(deck.fire.a, deck.fire.rad, deck.h));
  fire.rotation.y = deck.fire.a;
  group.add(fire);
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
  fireLight.position.copy(place(best.a, best.rad + 16, best.h + 34));
  fireLight.intensity = 3600 * flicker;
  if (least < 900 && t > nextSpark) {
    nextSpark = t + 0.07 + Math.random() * 0.16;
    _fire.set(best.s.x, best.h + 34, best.s.z);
    if (Math.random() < 0.72) puff(_fire, 1, { colour: Math.random() < 0.5 ? "#ffb13d" : "#ff7a22", size: 2.6, speed: 46, long: 1.1, opacity: 1, fall: -120 });
    else puff(_fire.setY(best.h + 62), 1, { colour: "#9aa0a8", size: 17, speed: 14, long: 1.7, opacity: 0.16, fall: -60 });
  }
}

// ---------- Warmth ----------

// How far around the fire is, in the same measure as chestNear(): she walks around the outside of it
const fireNear = (deck, a) => (deck.fire ? (Math.abs(turnBetween(deck.fire.a, a)) * R) / 150 : 9);
const besideFire = () => game.mode === "platform" && Boolean(game.at.deck.fire) && Math.abs(turnBetween(game.at.deck.fire.a, game.at.a)) * R < FIRE.near;

function updateWarmth(dt) {
  if (!onSnow() || game.over) return;
  const warm = besideFire(), before = game.warmth;
  if (warm) game.warmth = Math.min(100, before + SETTINGS.warmthPerSecond * dt);
  else if (!game.at.ground || game.mode !== "platform") {
    const seconds = mix(SETTINGS.warmthSeconds, SETTINGS.warmthSecondsHigh, clamp(game.at.h / PX / SETTINGS.hardMetres, 0, 1));
    game.warmth = Math.max(0, before - (100 / seconds) * dt);
  }
  if (before > 30 && game.warmth <= 30) say("You are getting cold! Find a campfire");
  if (game.warmth <= 0 && (game.mode === "hold" || game.mode === "platform")) fall("You froze!");
}
// How much she shivers: not at all until the warmth is almost gone
const shiver = () => (onSnow() && !game.over ? smooth((35 - game.warmth) / 30) * Math.sin(view.time * 62) * 1.3 : 0);

function drawWarmth() {
  if (!onSnow()) return;
  const w = game.warmth / 100, warmthBar = $("warmth").querySelector("i");
  warmthBar.style.width = Math.round(w * 100) + "%";
  warmthBar.style.background = w > 0.5 ? "" : w > 0.25 ? "#a9dcf2" : "#5cb8ff";
  $("warmth").classList.toggle("warming", besideFire() && w < 1);
  $("frost").style.opacity = game.over ? 0 : smooth((0.6 - w) / 0.55).toFixed(2);   // ice grows in from the edges of the screen
}
