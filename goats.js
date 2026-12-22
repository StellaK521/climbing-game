// Mountain goats. Each one stands on its own flat rock. Grab a rock with a goat on it, and it knocks you off.

let goatParts = null;
function getGoatParts() {
  if (goatParts) return goatParts;
  const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: "#2b2523", roughness: 0.45 }), eye = new THREE.MeshStandardMaterial({ color: "#f0b63a", roughness: 0.25 });
  const LIGHT = new THREE.Color("#fffaf0"), SHADE = new THREE.Color("#d9c9b2");
  // Soft, uneven fur
  const tufts = (x, y, z) => (bumps(x * 0.33 + z * 0.21, y * 0.13 + z * 0.1) * 0.65 + bumps(x * 0.8 - z * 0.5, y * 0.3 + 7) * 0.35);
  const paint = (x, y, z, up) => LIGHT.clone().lerp(SHADE, clamp(0.35 - up * 0.5 - tufts(x, y, z) * 0.6, 0, 1));
  const make = (parts, more) => makeShape(parts, { step: 1.2, blend: 4, ripple: tufts, paint, ...more });
  // It looks towards +x and its feet are at height 0
  const body = make([
    { a: [-15, 38, 0], b: [12, 40, 0], ra: 13.5, rb: 14.5, squash: [1, 1.08, 0.86] },
    { a: [10, 50, 0], ra: 10.5, squash: [1, 1, 0.8] },                                     // a hump over the shoulders
    { a: [14, 44, 0], b: [23, 56, 0], ra: 9.5, rb: 7 },
    { a: [10, 27, 0], b: [4, 24, 0], ra: 7 },                                              // long fur under the chest
  ]);
  const tail = make([{ a: [0, 0, 0], b: [-7, -4, 0], ra: 4, rb: 2.4 }], { blend: 1 });
  // One leg, measured from the hip. The goat has four of them, so that it can walk and kick.
  const leg = make([{ a: [0, 0, 0], b: [1, -14, 0], ra: 7, rb: 4.8 }, { a: [1, -14, 0], b: [0, -27, 0], ra: 4.2, rb: 2.9 }], { blend: 2 });
  const hoof = makeShape([{ a: [0, -27.6, 0], b: [1.4, -29.4, 0], ra: 3, rb: 3.2 }], { step: 0.9, blend: 0.5 });
  // The head turns around the neck, which is at 0
  const head = make([
    { a: [0, 1, 0], ra: 7, squash: [1, 1, 0.86] }, { a: [2, 0, 0], b: [14, -7, 0], ra: 6, rb: 4.1, squash: [1, 1, 0.82] },
    { a: [10, -11, 0], b: [8, -20, 0], ra: 3.4, rb: 0.9 },                                 // the beard
    ...both((s) => [{ a: [-1, 4, s * 6], b: [-5, 5, s * 12], ra: 2.2, rb: 1.2 }]),
  ], { blend: 2, step: 0.9 });
  const horns = makeShape([
    ...both((s) => [{ a: [1, 6, s * 3], b: [-2, 15, s * 4], ra: 2.3, rb: 1.7 }, { a: [-2, 15, s * 4], b: [-8, 22, s * 5.4], ra: 1.7, rb: 0.6 }]),
    { a: [17, -7.4, 0], ra: 2.3, squash: [0.8, 0.8, 1.2] },                                // and the nose
  ], { step: 0.7, blend: 0.8 });
  goatParts = { fur, dark, eye, body, tail, leg, hoof, head, horns, ball: new THREE.SphereGeometry(1, 12, 8) };
  return goatParts;
}

const GOAT_SIZE = 1.12;

function startGoat(g, group) {
  const { fur, dark, eye, body, tail, leg, hoof, head, horns, ball } = getGoatParts(), root = new THREE.Group(), neck = new THREE.Group();
  const part = (parent, shape, material) => {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const trunk = part(root, body, fur), wag = part(root, tail, fur);
  wag.position.set(-28, 45, 0);
  // Front legs first. A front leg walks together with the back leg on the other side.
  const legs = [[13, 5.7, 0], [13, -5.7, 1], [-17, 6, 1], [-17, -6, 0]].map(([x, z, beat]) => {
    const l = new THREE.Group();
    part(l, leg, fur);
    part(l, hoof, dark);
    l.position.set(x, 31, z);
    l.userData = { x, beat };
    root.add(l);
    return l;
  });
  neck.position.set(26, 61, 0);
  root.add(neck);
  part(neck, head, fur);
  part(neck, horns, dark);
  for (const s of [-1, 1]) {
    const e = part(neck, ball, eye), p = part(neck, ball, dark);
    e.position.set(5, 1.6, s * 5);
    e.scale.set(1.5, 1.5, 1);
    p.position.set(5.3, 1.6, s * 5.7);
    p.scale.set(1.1, 0.6, 0.6);
  }
  root.scale.setScalar(GOAT_SIZE);
  group.add(root);
  Object.assign(g, { root, neck, trunk, wag, legs, move: null, next: 1 + Math.random() * 3, along: 0, turn: 0, push: 0, hit: false, dir: Math.random() < 0.5 ? -1 : 1, beat: Math.random() * 9, bleat: 3 + Math.random() * 8 });
}

// Now and then a goat does something: a few steps along its rock, turning around, nibbling, or a little hop
const GOAT_MOVES = { walk: 1.1, turn: 0.9, nibble: 1.9, hop: 0.45, shake: 0.7 };

function goatLife(g, dt) {
  if (g.move) {
    const m = g.move;
    m.t = Math.min(1, m.t + dt / GOAT_MOVES[m.kind]);
    if (m.kind === "walk") g.along = mix(m.from, m.to, smooth(m.t));
    if (m.kind === "turn") g.turn = smooth(m.t);
    if (m.t < 1) return;
    if (m.kind === "turn") { g.dir = -g.dir; g.turn = 0; }
    g.move = null;
    g.next = 0.6 + Math.random() * 2.2;
  } else if (!g.push && (g.next -= dt) < 0) {
    const luck = Math.random(), kind = luck < 0.42 ? "walk" : luck < 0.58 ? "turn" : luck < 0.8 ? "nibble" : luck < 0.9 ? "hop" : "shake";
    g.move = { kind, t: 0, from: g.along, to: g.along > 0 ? -4 - Math.random() * 7 : 4 + Math.random() * 7 };
  }
}

function updateGoats(dt) {
  for (const g of tree.goats) {
    g.beat += dt;
    goatLife(g, dt);
    const near = Math.abs(g.rock.h - view.h) < 420 && Math.cos(g.rock.a - view.cam) > 0.5, caught = game.mode === "hold" && game.at === g.rock;
    if (near && g.beat > g.bleat && !game.over) { g.bleat = g.beat + 7 + Math.random() * 12; sound.goat(0.35); }
    if (caught && !g.push) g.hit = false;
    if (!caught && !g.push) continue;
    g.push += dt;   // seconds since it started: it looks at you, turns its back on you, and kicks
    if (caught && !g.hit && g.push > SETTINGS.goatSeconds) {
      g.hit = true;
      const away = Math.sign(body.chest.p.x - flat(g.rock).x) || g.dir;
      sound.goat();
      sound.bigGrab();
      puff(body.hands[game.hand].p.clone().add(new THREE.Vector3(0, 12, 14)), 14, { size: 19, speed: 150 });
      fall("A goat kicked you off!", null, new THREE.Vector3(away * 170, 90, 230));
      cam.shake = 9;
    }
    if (g.push > SETTINGS.goatSeconds + 0.7) g.push = 0;
  }
}

function drawGoats() {
  for (const g of tree.goats) {
    const { root, neck, rock } = g;
    root.visible = Math.abs(rock.h - view.h) < 1500 && Math.cos(rock.a - view.cam) > -0.1;   // not on the far side
    if (!root.visible) continue;
    const over = smooth((g.push - SETTINGS.goatSeconds - 0.3) / 0.4), back = g.push ? 1 - over : 0;
    const facing = smooth(g.push / 0.25) * back, spin = smooth((g.push - 0.3) / 0.3) * back;
    const since = g.push - SETTINGS.goatSeconds, kick = g.push ? smooth((since + 0.13) / 0.13) * (1 - smooth((since - 0.14) / 0.22)) : 0;
    const m = g.move, still = 1 - facing, doing = (kind) => (m && m.kind === kind ? m.t : 0);
    const steps = doing("walk") * Math.PI * 4 + doing("turn") * Math.PI * 3, hop = Math.sin(doing("hop") * Math.PI);
    const nibble = smooth(Math.min(doing("nibble"), 1 - doing("nibble")) * 6) * still, shake = Math.sin(doing("shake") * 30) * Math.sin(doing("shake") * Math.PI);
    root.position.copy(place(rock.a + g.along / R, cliffRadius(rock.a, rock.h) + 27 + kick * 6, rock.h + 2 + hop * 11 + kick * 7));
    // It stands along the wall, turned a little towards you. Before it kicks, it faces you, and then turns its back on you.
    const angle = 0.3 + facing * 0.9 - spin * 2.1;
    root.rotation.set(shake * 0.07, rock.a + mix(-angle, angle - Math.PI, g.dir > 0 ? g.turn : 1 - g.turn), hop * 0.12 - kick * 0.42, "YXZ");
    const ahead = m && m.kind === "walk" ? Math.sign(m.to - m.from) * g.dir : 0, pace = m ? Math.sin(m.t * Math.PI) : 0;
    for (const l of g.legs) {
      const swing = steps + l.userData.beat * Math.PI, front = l.userData.x > 0;
      l.position.y = 31 + (steps ? Math.max(0, Math.cos(swing)) * 4 * pace : 0);
      l.rotation.z = Math.sin(swing) * 0.2 * ahead * pace + (front ? 0.42 : -0.9) * kick + (front ? 0.5 : -0.4) * hop;
    }
    g.trunk.position.y = Math.abs(Math.sin(steps)) * 1.1 + Math.sin(g.beat * 2.1) * 0.35;   // breathing
    g.wag.rotation.set(0, Math.sin(g.beat * 11) * 0.5 * smooth(Math.sin(g.beat * 0.8) * 3), 0);
    neck.position.y = 61 + g.trunk.position.y - nibble * 9;
    neck.rotation.set(shake * 0.5, (Math.sin(g.beat * 0.7) * 0.55 + Math.sin(g.beat * 1.7) * 0.15) * still * (1 - nibble),
      (Math.sin(g.beat * 1.1) * 0.14 + Math.sin(steps * 2) * 0.09) * still - (facing - spin) * 1.05 - kick * 0.4 - nibble * (0.95 + Math.sin(g.beat * 13) * 0.07));
  }
}
