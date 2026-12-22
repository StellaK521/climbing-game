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
    { a: [-28, 45, 0], b: [-34, 40, 0], ra: 4, rb: 2.4 },
  ]);
  const legs = make([[13, 6], [13, -6], [-17, 6.5], [-17, -6.5]].flatMap(([x, z]) => [
    { a: [x, 31, z], b: [x + 1, 17, z], ra: 7, rb: 4.8 }, { a: [x + 1, 17, z], b: [x, 4, z * 0.9], ra: 4.2, rb: 2.9 },
  ]), { blend: 2 });
  const hooves = makeShape([[13, 6], [13, -6], [-17, 6.5], [-17, -6.5]].map(([x, z]) => ({ a: [x, 3.4, z * 0.9], b: [x + 1.4, 1.6, z * 0.9], ra: 3, rb: 3.2 })), { step: 0.9, blend: 0.5 });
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
  goatParts = { fur, dark, eye, body, legs, hooves, head, horns, ball: new THREE.SphereGeometry(1, 12, 8) };
  return goatParts;
}

const GOAT_SIZE = 1.12;

function startGoat(g, group) {
  const { fur, dark, eye, body, legs, hooves, head, horns, ball } = getGoatParts(), root = new THREE.Group(), neck = new THREE.Group();
  const part = (parent, shape, material) => {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  part(root, body, fur);
  part(root, legs, fur);
  part(root, hooves, dark);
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
  Object.assign(g, { root, neck, push: 0, hit: false, dir: Math.random() < 0.5 ? -1 : 1, beat: Math.random() * 9, bleat: 3 + Math.random() * 8 });
}

function updateGoats(dt) {
  for (const g of tree.goats) {
    g.beat += dt;
    const near = Math.abs(g.rock.h - view.h) < 420 && Math.cos(g.rock.a - view.cam) > 0.5, caught = game.mode === "hold" && game.at === g.rock;
    if (near && g.beat > g.bleat && !game.over) { g.bleat = g.beat + 7 + Math.random() * 12; sound.goat(0.35); }
    if (caught && !g.push) g.hit = false;
    if (!caught && !g.push) continue;
    g.push += dt;   // seconds since it started: head down, then one hard push
    if (caught && !g.hit && g.push > SETTINGS.goatSeconds) {
      g.hit = true;
      const away = Math.sign(body.chest.p.x - flat(g.rock).x) || g.dir;
      sound.goat();
      sound.bigGrab();
      puff(body.hands[game.hand].p, 12, { size: 17, speed: 120 });
      fall("A goat knocked you off!", null, new THREE.Vector3(away * 170, 90, 230));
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
    const t = g.push / SETTINGS.goatSeconds, ready = smooth(t * 1.6), lunge = Math.sin(clamp((t - 0.7) / 0.7, 0, 1) * Math.PI), over = smooth((g.push - SETTINGS.goatSeconds - 0.3) / 0.4);
    const facing = g.push ? ready * (1 - over) : 0;
    root.position.copy(place(rock.a, cliffRadius(rock.a, rock.h) + 27 + lunge * 15, rock.h + 2));
    // It stands along the wall, turned a little towards you. Before it pushes, it turns to face you.
    root.rotation.set(0, rock.a + (g.dir > 0 ? -0.3 - facing * 0.9 : Math.PI + 0.3 + facing * 0.9), -lunge * 0.22, "YXZ");
    neck.rotation.set(0, Math.sin(g.beat * 0.5) * 0.5 * (1 - facing), Math.sin(g.beat * 0.9) * 0.12 * (1 - facing) - facing * 1.05);
  }
}
