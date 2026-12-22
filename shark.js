// The great white shark of the sea cliff. When she falls in the water, its fin comes closer, it dives,
// and then it comes up from below with its mouth wide open. Everything here is seen from the camera's
// side, like the climber. The shark looks towards +z, and its measurements are for SHARK_SIZE 1.

const SHARK_SIZE = 1.3;

// ---------- The body ----------

// The body is made of rings from the tail to the head: how far back, half as wide, the top, and the bottom
const SHARK_RINGS = [[-300, 4.5, 9, -3], [-272, 8, 12, -7], [-235, 15, 20, -16], [-180, 30, 34, -31], [-110, 47, 50, -48], [-60, 53, 53, -52], [-20, 52, 50, -50]];
function sharkRing(z) {
  let i = 0;
  while (i < SHARK_RINGS.length - 2 && z > SHARK_RINGS[i + 1][0]) i++;
  const a = SHARK_RINGS[i], b = SHARK_RINGS[i + 1], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3].map((k) => mix(a[k], b[k], t));
}
const CORNER = 0.6;                          // the corners of the mouth, on the way around from the top (0) to the bottom (1)
const HINGE = { y: -12, z: 4 };              // the jaws turn around this line
const SHARK_ROWS = { body: 44, snout: 30, lip: 12, mouth: 18 }, SHARK_AROUND = 112;
const sharkRows = SHARK_ROWS.body + SHARK_ROWS.snout + SHARK_ROWS.lip + SHARK_ROWS.mouth;

const curve3 = (a, b, c, t) => a.map((_, k) => (1 - t) * (1 - t) * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k]);
// Turns a spot of a jaw around the hinge. Above 0 is up.
const jawTurn = ([x, y, z], turn) => {
  const c = Math.cos(turn), s = Math.sin(turn), dy = y - HINGE.y, dz = z - HINGE.z;
  return [x, HINGE.y + dy * c + dz * s, HINGE.z + dz * c - dy * s];
};

// The lines from the head to the lip, and on into the mouth. t goes around from 0 (top) to 1 (bottom), s is the side.
function jawLines(t, s, open) {
  const upper = t < CORNER, lift = open * 0.5, drop = -open * 0.98;
  const [w, top, low] = sharkRing(-20), a = t * Math.PI, start = [s * w * Math.sin(a), Math.cos(a) * (a < Math.PI / 2 ? top : -low), -20];
  let nose, lip, turn;
  if (upper) {
    const q = (t / CORNER) * (Math.PI / 2), k = smooth(t / CORNER);
    nose = [s * 47 * Math.pow(Math.sin(q), 1.1), mix(15, -13, k), 7 + 120 * Math.cos(q)];
    lip = [s * 43 * Math.sin(q), mix(-7, -13, k), 5 + 80 * Math.cos(q)];
    turn = lift;
  } else {
    const q = ((t - CORNER) / (1 - CORNER)) * (Math.PI / 2);
    nose = [s * 47 * Math.cos(q), -13 - 13 * Math.sin(q), 7 + 74 * Math.sin(q)];
    lip = [s * 43 * Math.cos(q), -13, 5 + 69 * Math.sin(q)];
    turn = drop;
  }
  const out = [Math.sin(a) * s * 9, Math.cos(a) * 11, 6];
  const cheek = jawTurn(start.map((v, k) => mix(v, nose[k], 0.55) + out[k]), turn * 0.45);
  const rim = [mix(nose[0], lip[0], 0.3), (upper ? Math.min : Math.max)(nose[1], lip[1]) - (upper ? 1 : -1), mix(nose[2], lip[2], 0.35)];
  const throat = [s * 23 * Math.sin(a), -8 + 21 * Math.cos(a), -88];
  const hollow = [lip[0] * 1.02, lip[1] + (upper ? 13 : -13) * Math.abs(Math.cos(a)), lip[2] - 30];
  return { start, cheek, nose: jawTurn(nose, turn), rim: jawTurn(rim, turn), lip: jawTurn(lip, turn), hollow: jawTurn(hollow, turn * 0.8), throat, turn, upper };
}

// Where every spot of the skin is
function sharkSpot(row, lines, t, s) {
  const { body, snout, lip, mouth } = SHARK_ROWS;
  if (row < body) {
    const z = mix(-300, -20, row / body), [w, top, low] = sharkRing(z), a = t * Math.PI;
    return [s * w * Math.sin(a), Math.cos(a) * (a < Math.PI / 2 ? top : -low), z];
  }
  if (row < body + snout) return curve3(lines.start, lines.cheek, lines.nose, (row - body) / snout);
  if (row < body + snout + lip) return curve3(lines.nose, lines.rim, lines.lip, (row - body - snout) / lip);
  if (row === sharkRows - 1) return [0, -8, -90];   // the end of the throat is closed
  return curve3(lines.lip, lines.hollow, lines.throat, (row - body - snout - lip) / (mouth - 1));
}

// Grey on top and white below with a ragged edge, gills, scars, and a red mouth that gets dark inside
function sharkSkin() {
  const wide = 1024, tall = 1024, { body, snout, lip, mouth } = SHARK_ROWS;
  return makeTexture(makeCanvas(wide, tall, (g) => {
    const image = g.createImageData(wide, tall), rows = sharkRows - 1;
    for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
      const u = x / wide, side = u < 0.5 ? u * 2 : 2 - u * 2, row = (1 - y / tall) * rows, i = (y * wide + x) * 4;
      const rough = bumps(u * 26, row * 0.45, 26, true) * 0.5 + bumps(u * 70, row * 1.3, 70, true) * 0.3 + bumps(u * 190, row * 3.4, 190, true) * 0.2;
      const fine = bumps(u * 260, row * 5, 260, true);
      let c;
      if (row < body + snout + lip * 0.78) {
        const head = clamp((row - body) / snout, 0, 1.4), z = row < body ? mix(-300, -20, row / body) : 0;
        const line = row < body ? 0.5 + 0.1 * smooth((-z - 180) / 80) : mix(0.5, 0.3, smooth(head));
        const white = smooth((side - line - rough * 0.085) * 42), shade = 1 + rough * 0.4 + fine * 0.1;
        const grey = [98, 110, 120].map((v) => v * shade * mix(0.82, 1.12, smooth(side * 2)));
        const pale = [226, 222, 214].map((v, k) => v * (1 + rough * 0.09 + fine * 0.04) * (k ? 1 - 0.05 * head : 1));
        c = grey.map((v, k) => mix(v, pale[k], white));
        if (row < body && z > -98 && side > 0.3 && side < 0.63) {
          const slit = (z + 94 + Math.sin(side * 9) * 5) / 13.5, n = Math.round(slit);
          if (n >= 0 && n <= 4) { const deep = Math.exp(-Math.pow((slit - n) * 9, 2)) * smooth((side - 0.3) * 14) * smooth((0.63 - side) * 14); c = c.map((v) => v * (1 - deep * 0.85)); }
        }
        const hole = Math.hypot((side - 0.13) * 30, (row - body - snout * 0.86) * 0.9);   // the nose
        c = c.map((v) => v * mix(0.12, 1, smooth(hole - 0.35)));
      } else if (row < body + snout + lip) {
        const k = smooth((row - body - snout - lip * 0.78) / (lip * 0.22));
        c = [mix(224, 178, k), mix(206, 104, k), mix(198, 98, k)].map((v) => v * (1 + rough * 0.15));
      } else {
        const k = (row - body - snout - lip) / (mouth - 1), rib = 0.75 + 0.35 * Math.sin(u * Math.PI * 2 * 26 + rough * 3);
        const gum = [176, 74, 68], flesh = [104, 22, 22], depth = smooth((k - 0.12) / 0.5);
        c = gum.map((v, n) => mix(mix(v, flesh[n] * rib, smooth(k / 0.2)), 5, depth) * (1 + rough * 0.25));
      }
      image.data.set([c[0], c[1], c[2], 255], i);
    }
    g.putImageData(image, 0, 0);
  }));
}

// A fin: it grows up along y from a root that goes back along z
function makeFin({ root, tip, span, sweep, thick, hollow = 0.3, colour }) {
  const SPAN = 14, ROUND = 16, pos = [], tones = [], index = [];
  for (let i = 0; i <= SPAN; i++) {
    const s = i / SPAN, front = -sweep * Math.pow(s, 1.25), long = mix(root, tip, s) * (1 - hollow * Math.sin(s * Math.PI)) * Math.sqrt(1 - Math.pow(s, 9) * 0.96);
    for (let j = 0; j <= ROUND; j++) {
      const a = (j / ROUND) * Math.PI * 2, k = (1 - Math.cos(a)) / 2, x = Math.sin(a) * thick * Math.pow(1 - k, 0.4) * (1 - s * 0.85);
      const rag = k > 0.9 ? Math.sin(s * 37) * Math.sin(s * 91) * 0.5 : 0;
      pos.push(x, s * span, front - long * k + rag);
      tones.push(...colour(s, x, k));
      if (i < SPAN && j < ROUND) { const p = i * (ROUND + 1) + j, q = p + ROUND + 1; index.push(p, p + 1, q, p + 1, q + 1, q); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function makeSharkModel() {
  const root = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ map: sharkSkin(), roughness: 0.42 });
  const wide = SHARK_AROUND + 1, pos = new Float32Array(wide * sharkRows * 3), uv = [], index = [];
  for (let r = 0; r < sharkRows; r++) for (let i = 0; i < wide; i++) {
    uv.push(i / SHARK_AROUND, r / (sharkRows - 1));
    if (r < sharkRows - 1 && i < SHARK_AROUND) { const p = r * wide + i, q = p + wide; index.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const add = (shape, material, parent = root) => {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  add(g, skin);

  const finSkin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide });
  const tone = (l) => [0.062 * l, 0.083 * l, 0.105 * l], pale = [0.72, 0.7, 0.66];
  const grey = (s, x, k) => tone(1.15 - s * 0.45 - k * 0.2 + Math.sin(s * 30 + k * 11) * 0.06);
  const dorsal = makeFin({ root: 70, tip: 15, span: 74, sweep: 52, thick: 6, colour: grey });
  add(dorsal, finSkin).position.set(0, 46, -62);
  for (const s of [-1, 1]) {
    const under = (k, x) => (x * s > 0 ? (k > 0.88 ? tone(0.6) : pale) : null);   // white below, with a dark tip
    const arm = add(makeFin({ root: 54, tip: 12, span: 132, sweep: 66, thick: 7, hollow: 0.2, colour: (k, x, n) => under(k, x) || grey(k, x, n) }), finSkin);
    arm.position.set(s * 38, -26, -52);
    arm.rotation.z = -s * 1.95;
    const small = add(makeFin({ root: 26, tip: 6, span: 28, sweep: 18, thick: 3, colour: () => pale }), finSkin);
    small.position.set(s * 15, -22, -182);
    small.rotation.z = -s * 2.4;
  }
  const tail = new THREE.Group();   // turns around its own root
  tail.position.z = -272;
  root.add(tail);
  add(makeFin({ root: 44, tip: 8, span: 112, sweep: 82, thick: 4.5, hollow: 0.45, colour: grey }), finSkin, tail);
  const low = add(makeFin({ root: 40, tip: 8, span: 78, sweep: 52, thick: 4.5, hollow: 0.45, colour: grey }), finSkin, tail);
  low.position.set(0, 3, 0);
  low.rotation.z = Math.PI;
  add(makeFin({ root: 13, tip: 4, span: 13, sweep: 11, thick: 2, colour: grey }), finSkin, tail).position.set(0, 17, 46);

  // Black eyes with a little shine
  const ball = new THREE.SphereGeometry(4.6, 18, 14), black = new THREE.MeshStandardMaterial({ color: "#050607", roughness: 0.08 });
  const eyes = [-1, 1].map((s) => Object.assign(add(ball, black), { userData: { s } }));

  // Teeth: flat triangles with sharp points, two rows in each jaw
  const tooth = new THREE.ConeGeometry(0.5, 1, 4, 5, false).rotateY(Math.PI / 4).scale(1.42, 1, 0.42).translate(0, 0.5, 0), tp = tooth.attributes.position;
  for (let i = 0; i < tp.count; i++) tp.setZ(i, tp.getZ(i) - tp.getY(i) * tp.getY(i) * 0.14);   // a little bent
  tooth.computeVertexNormals();
  const spots = [];
  for (const [from, to, count, row, size] of [[-0.55, 0.55, 27, 1.1, 14], [-0.5, 0.5, 24, 2.3, 9], [0.645, 1.355, 27, 1.1, 10.5], [0.68, 1.32, 24, 2.2, 7]]) {
    for (let i = 0; i < count; i++) {
      const t = mix(from, to, i / (count - 1)), middle = from < 0 ? 1 - Math.abs(t) / 0.62 : 1 - Math.abs(t - 1) / 0.45;
      spots.push({ t, row, size: size * (0.55 + 0.45 * Math.sqrt(Math.max(0, middle))) * (0.86 + chance(i, row * 10) * 0.28), lean: (chance(i, 31) - 0.5) * 0.3 });
    }
  }
  const teeth = new THREE.InstancedMesh(tooth, new THREE.MeshStandardMaterial({ color: "#f5efdf", roughness: 0.25, flatShading: true }), spots.length);
  teeth.castShadow = true;
  teeth.frustumCulled = false;
  root.add(teeth);

  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), basis = new THREE.Matrix4(), mouth = new THREE.Vector3();
  const bendAt = (z, bend) => bend * Math.pow(clamp((-z - 10) / 290, 0, 1), 2);
  const inMouth = (t, row, open) => {
    const s = t < 0 || t > 1 ? -1 : 1, near = Math.abs(t) > 1 ? 2 - Math.abs(t) : Math.abs(t), l = jawLines(near, s, open);
    return { l, p: curve3(l.lip, l.hollow, l.throat, row / (SHARK_ROWS.mouth - 1)) };
  };
  // open: 0 is a closed mouth and 1 is wide open. bend moves the tail to the side.
  function pose(open, bend) {
    for (let i = 0; i < wide; i++) {
      const u = i / SHARK_AROUND, t = u < 0.5 ? u * 2 : 2 - u * 2, s = u < 0.5 ? 1 : -1, lines = jawLines(t, s, open);
      for (let r = 0; r < sharkRows; r++) {
        const [x, y, z] = sharkSpot(r, lines, t, s), k = (r * wide + i) * 3;
        pos[k] = x + bendAt(z, bend); pos[k + 1] = y; pos[k + 2] = z;
      }
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    // Smooth over the seam at the top
    const n = g.attributes.normal;
    for (let r = 0; r < sharkRows; r++) {
      const p = r * wide, q = p + SHARK_AROUND;
      X.set(0, n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize();
      n.setXYZ(p, X.x, X.y, X.z); n.setXYZ(q, X.x, X.y, X.z);
    }
    tail.position.x = bendAt(-272, bend);
    tail.rotation.y = -bend * 0.008;
    for (const e of eyes) {
      const l = jawLines(0.37, e.userData.s, open), p = curve3(l.start, l.cheek, l.nose, 0.52);
      e.position.set(p[0] - e.userData.s * 1.6, p[1], p[2]);
    }
    spots.forEach((o, i) => {
      const { l, p } = inMouth(o.t, o.row, open), a = inMouth(o.t - 0.01, o.row, open).p, b = inMouth(o.t + 0.01, o.row, open).p;
      X.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const way = l.upper ? -1 : 1;
      Y.set(-Math.sign(p[0]) * Math.min(Math.abs(p[0]) / 43, 1) * 0.22, way * Math.cos(l.turn), -way * Math.sin(l.turn)).addScaledVector(X, o.lean).normalize();
      Z.crossVectors(X, Y).normalize();
      X.crossVectors(Y, Z);
      if (!l.upper) { X.negate(); Z.negate(); }
      basis.makeBasis(X.multiplyScalar(o.size * 0.72), Y.multiplyScalar(o.size), Z.multiplyScalar(o.size * 0.72)).setPosition(p[0] - Y.x * 0.2, p[1] - Y.y * 0.12, p[2] - Y.z * 0.12);
      teeth.setMatrixAt(i, basis);
    });
    teeth.instanceMatrix.needsUpdate = true;
  }
  root.scale.setScalar(SHARK_SIZE);
  return { root, pose, dorsal, finSkin, mouth };
}

// ---------- Splashes ----------

const splash = (() => {
  const DROPS = 300, drops = Array.from({ length: DROPS }, () => ({ p: V(), v: V(), size: 0 }));
  const o = new THREE.Object3D(), rings = seaNow.rings.value.map(() => ({ t: 9, big: 1 }));   // the foam is drawn by the water, see sea.js
  let mesh = null, next = 0, nextRing = 0;
  function make() {
    mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: "#dcecf2", roughness: 0.1, transparent: true, opacity: 0.85, emissive: "#6d8c99", emissiveIntensity: 0.35 }), DROPS);
    mesh.frustumCulled = false;
    rig.add(mesh);
  }
  function start(x, z, big) {
    if (!mesh) make();
    const n = nextRing++ % rings.length;
    rig.localToWorld(o.position.set(x, SEA, z));
    seaNow.rings.value[n].set(o.position.x, o.position.z, 1, 0);
    rings[n] = { t: 0, big };
    for (let i = 0; i < 90 * big; i++) {
      const d = drops[next++ % DROPS], a = Math.random() * 6.283, out = Math.random();
      d.p.set(x + Math.cos(a) * 26 * big, SEA + 4, z + Math.sin(a) * 26 * big);
      d.v.set(Math.cos(a) * (60 + 210 * out) * big, (230 + Math.random() * 330) * Math.sqrt(big), (Math.sin(a) * 0.75 - 0.25) * (60 + 210 * out) * big);
      d.size = (0.7 + Math.pow(Math.random(), 3) * 1.7) * Math.sqrt(big);
    }
    // Spray, in a ring around the middle
    for (let i = 0; i < 9 * big; i++) {
      const a = Math.random() * 6.283, out = 52 * big;
      puff(new THREE.Vector3(x + Math.cos(a) * out, SEA + 10, z + Math.sin(a) * out - (big > 1.9 ? 45 : 0)), 1, { colour: "#e6f1f5", size: 20 * big, speed: 70 * big, long: 0.8, opacity: 0.5, fall: 60 });
    }
  }
  function update(dt) {
    if (!mesh) return;
    drops.forEach((d, i) => {
      d.v.y -= 1000 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.p.y < SEA - 6) d.size = 0;
      o.position.copy(d.p);
      o.scale.set(d.size, d.size * (1 + Math.min(1.6, Math.abs(d.v.y) / 200)), d.size);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    rings.forEach((r, n) => {
      r.t += dt;
      seaNow.rings.value[n].z = (40 + 165 * (1 - Math.exp(-r.t * 1.5))) * r.big;
      seaNow.rings.value[n].w = smooth(r.t * 8) * (1 - smooth(r.t / 3));
    });
  }
  return { start, update };
})();

// ---------- The attack ----------

const shark = { on: false, t: 0, done: false, ate: false, spot: new THREE.Vector3() };
{
  let model3 = null, patrol = null, splashed = 0;
  const TIME = { dive: 1.55, rise: 1.9, bite: 2.5, under: 3.25, done: 4.2 };   // seconds after she hits the water
  const way = new THREE.Vector3(), mouthAt = new THREE.Vector3(), at = new THREE.Vector3(), o = new THREE.Object3D();
  const get = () => {
    if (model3) return model3;
    model3 = makeSharkModel();
    model3.root.visible = false;
    model3.pose(0, 0);
    rig.add(model3.root);
    // Three more of them swim around the cliff all the time. Only their fins can be seen
    patrol = new THREE.InstancedMesh(model3.dorsal, model3.finSkin, 3);
    patrol.frustumCulled = false;
    getSeaLand().add(patrol);
    return model3;
  };

  shark.start = (where) => {
    get();
    Object.assign(shark, { on: true, t: 0, done: false, ate: false });
    shark.spot.set(where.x, SEA, where.z);
    shark.side = Math.random() < 0.5 ? -1 : 1;
    splashed = 0;
  };
  shark.stop = () => {
    Object.assign(shark, { on: false, t: 0, done: false, ate: false });
    model.root.visible = true;
    if (model3) model3.root.visible = false;
    seaNow.blood.value.w = seaNow.shadow.value.w = 0;
  };

  // The camera's side to the real place, for the spots on the water
  const markWater = (uniform, x, z, wide, strong) => {
    at.set(x, SEA, z);
    rig.localToWorld(at);
    uniform.value.set(at.x, at.z, wide, strong);
  };

  shark.update = (dt) => {
    if (onSea() && view.h < 2600) {
      get();
      for (let i = 0; i < 3; i++) {
        const d = R + 330 + i * 170, a = i * 2.1 + (view.time * (75 + i * 14)) / d;
        const down = shark.on ? 60 : Math.max(0, Math.sin(view.time * 0.23 + i * 2) - 0.55) * 170;
        o.position.set(Math.sin(a) * d, SEA - 24 - down, Math.cos(a) * d);
        o.rotation.set(0, a + Math.PI / 2 + Math.sin(view.time * 2.2 + i) * 0.07, 0);
        o.scale.setScalar(SHARK_SIZE);
        o.updateMatrix();
        patrol.setMatrixAt(i, o.matrix);
      }
      patrol.instanceMatrix.needsUpdate = true;
    }
    splash.update(dt);
    if (!shark.on) return;
    const before = shark.t, t = (shark.t += dt), { root, pose } = model3, { spot, side } = shark;
    const passed = (time) => before < time && t >= time;
    root.visible = true;

    if (t < TIME.rise) {
      // The fin comes closer in a curve, and goes down
      const k = t / TIME.dive, far = mix(430, 40, smooth(k * 0.9));
      const x = spot.x + side * far, z = spot.z + 150 * Math.sin(Math.min(k, 1) * 2.4) - 40, deep = smooth((t - TIME.dive * 0.8) / 0.4) * 150;
      way.set(x - root.position.x, 0, z - root.position.z);
      root.rotation.set(0, before ? Math.atan2(way.x, way.z) : -side * 1.4, 0, "YXZ");
      root.position.set(x, SEA - 64 - deep, z);
      pose(0, Math.sin(t * 13) * 26);
      markWater(seaNow.shadow, spot.x, spot.z, mix(60, 190, smooth((t - TIME.dive * 0.8) / 0.5)), smooth((t - TIME.dive * 0.8) / 0.4));
    } else {
      // Up from below, with its mouth around her, and back down
      const up = smooth((t - TIME.rise) / (TIME.bite - TIME.rise)), down = Math.pow(clamp((t - TIME.bite - 0.12) / (TIME.under - TIME.bite), 0, 1.4), 1.7);
      const open = smooth((t - TIME.rise + 0.2) / 0.22) * (1 - smooth((t - TIME.bite + 0.09) / 0.13)), shake = t > TIME.bite ? Math.exp(-(t - TIME.bite) * 3) : 0;
      const pitch = mix(1.12, 0.62, up) - down * 0.25;
      root.rotation.set(-pitch, side * 0.3 + Math.sin(t * 31) * 0.13 * shake, Math.sin(t * 27) * 0.22 * shake, "YXZ");
      way.set(0, 0, 1).applyEuler(root.rotation);
      mouthAt.copy(spot).addScaledVector(way, mix(-430, 62, up) - down * 560);
      mouthAt.y += up * 34 - down * 90;
      // The middle of the mouth is at 40 in front of the hinge
      root.position.copy(mouthAt).addScaledVector(way, -40 * SHARK_SIZE);
      pose(open, Math.sin(t * 15) * 34);
      seaNow.shadow.value.w = 1 - up;
      if (up > 0.2 && before && !splashed) sound.shark();
      if (up > 0.2 && !splashed) { splashed = 1; splash.start(spot.x, spot.z, 2); cam.shake = 9; }
      if (passed(TIME.bite)) {
        shark.ate = true;
        cam.shake = 15;
        $("over").querySelector("h2").textContent = "A shark ate you!";
      }
      if (passed(TIME.bite + 0.36)) splash.start(spot.x, spot.z + 60, 2.3);
      if (t > TIME.under + 0.35) root.visible = false;
      if (t > TIME.bite) markWater(seaNow.blood, spot.x, spot.z + 50, 62 + (t - TIME.bite) * 34, 0.62 * smooth((t - TIME.bite) / 0.5));
      // She goes along in the mouth, and is gone once it closes
      if (up > 0.35) {
        at.copy(mouthAt).addScaledVector(way, -30 * up).sub(body.chest.p).multiplyScalar(shark.ate ? 1 : 0.35);
        shiftRagdoll(at.x, at.y, at.z);
        body.chest.p.add(at);
        body.hips.p.add(at);
      }
      model.root.visible = t < TIME.bite - 0.01;
    }
    if (t > TIME.done) shark.done = true;
  };
}
