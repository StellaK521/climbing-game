// 3D shapes for the tree: bark, holds, branches, leaves, vines and platforms.
// Every shape here is made by code, so there are no model files to load.

function makeCanvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}

function makeTexture(canvas, repeat) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------- Bark ----------

const BARK_TALL = 660;   // the bark pattern repeats after this height

const barkCanvas = makeCanvas(1024, 1024, (g, size) => {
  const rnd = makeRandom(7);
  g.fillStyle = "#8a5f3f";
  g.fillRect(0, 0, size, size);

  // Each line runs the full height and ends where it began, so the picture repeats
  function line(x0, wobble, colour, width) {
    const waves = [1, 2, 5].map((n) => [n, rnd() * 6.28, rnd()]);
    for (const wrap of [-size, 0, size]) {
      g.beginPath();
      for (let y = 0; y <= size; y += 8) {
        let x = x0 + wrap;
        for (const [n, phase, w] of waves) x += Math.sin((y / size) * 6.2832 * n + phase) * wobble * w / Math.sqrt(n);
        g.lineTo(x, y);
      }
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.stroke();
    }
  }
  const tones = ["rgba(170,120,78,.4)", "rgba(104,66,40,.4)", "rgba(196,146,98,.28)", "rgba(120,96,60,.35)"];
  for (let i = 0; i < 170; i++) line(rnd() * size, 12, tones[i % 4], 4 + rnd() * 12);
  for (let i = 0; i < 90; i++) line(rnd() * size, 15, "rgba(48,27,15,.7)", 1.5 + rnd() * 4);
  for (let i = 0; i < 50; i++) line(rnd() * size, 15, "rgba(226,178,122,.3)", 1 + rnd() * 1.8);
  for (let i = 0; i < 420; i++) {
    const x = rnd() * size, y = rnd() * size;
    g.strokeStyle = "rgba(45,25,14,.5)";
    g.lineWidth = 1 + rnd() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 8, y + rnd() * 10 - 5, x + 10 + rnd() * 14, y + rnd() * 12 - 6);
    g.stroke();
  }
  for (let i = 0; i < 220; i++) {
    g.fillStyle = `rgba(${95 + rnd() * 40},${130 + rnd() * 30},60,.14)`;
    g.beginPath();
    g.ellipse(30 + rnd() * 960, 30 + rnd() * 960, 4 + rnd() * 14, 6 + rnd() * 20, 0, 0, 7);
    g.fill();
  }
});
const barkTexture = makeTexture(barkCanvas, true);
const barkMaterial = new THREE.MeshStandardMaterial({ map: barkTexture, bumpMap: barkTexture, bumpScale: 5, roughness: 0.95 });

// The trunk is not a perfect tube: this is how far it bulges at each spot
function trunkRadius(a, h) {
  const t = (h / BARK_TALL) * Math.PI * 2;
  const bend = Math.sin(t) * 0.9 + Math.sin(t * 2 + 1) * 0.5;
  return R - 3 + Math.sin(a * 7 + bend) * 2.4 + Math.sin(a * 13 - bend * 1.6 + 2) * 2.4 +
    Math.pow(Math.abs(Math.sin(a * 11 + bend * 1.3)), 3) * 3 + Math.sin(t * 3 + a * 2) * 1.6;
}

function makeTrunkPiece() {
  const around = 132, up = 44;
  const pos = [], uv = [], index = [], normal = [];
  const point = (a, h) => new THREE.Vector3(Math.sin(a) * trunkRadius(a, h), h, Math.cos(a) * trunkRadius(a, h));
  for (let j = 0; j <= up; j++) {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2, h = (j / up) * BARK_TALL;
      const p = point(a, h);
      const n = point(a + 0.01, h).sub(point(a - 0.01, h)).cross(point(a, h + 1).sub(point(a, h - 1))).normalize();
      pos.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      uv.push(i / around, j / up);
      if (i < around && j < up) {
        const k = j * (around + 1) + i, l = k + around + 1;
        index.push(k, k + 1, l, k + 1, l + 1, l);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

// A bent tube that gets thinner, for branches, roots and vines
function makeTube(points, startWidth, endWidth, steps, sides) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i <= steps; i++) {
    const width = mix(startWidth, endWidth, Math.pow(i / steps, 0.7));
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      p.setXYZ(k, p.getX(k) + n.getX(k) * (width - 1), p.getY(k) + n.getY(k) * (width - 1), p.getZ(k) + n.getZ(k) * (width - 1));
    }
  }
  return g;
}

// ---------- Shapes that are used many times ----------

const place = (a, rad, h) => new THREE.Vector3(Math.sin(a) * rad, h, Math.cos(a) * rad);

// A knob of wood with a dimple in the middle, like a cut-off branch
const knobShape = new THREE.LatheGeometry(
  [[1.35, -9], [1.12, -2], [1, 5], [0.82, 9.5], [0.62, 10.5], [0.42, 8], [0.28, 4.4], [0, 4]].map(([x, y]) => new THREE.Vector2(x * 13, y)), 18);
knobShape.rotateX(Math.PI / 2);
const knobMaterial = new THREE.MeshStandardMaterial({ color: "#d9a066", roughness: 0.75 });
const bigKnobMaterial = new THREE.MeshStandardMaterial({ color: "#eab271", roughness: 0.7 });
const knobCore = new THREE.CircleGeometry(4.6, 14);
const knobCoreMaterial = new THREE.MeshStandardMaterial({ color: "#5a3520", roughness: 1 });

const leafShape = new THREE.BufferGeometry();
leafShape.setAttribute("position", new THREE.Float32BufferAttribute([
  0, -1, 0, 0.5, 0.1, 0.18, 0, 0.1, 0, 0, -1, 0, 0, 0.1, 0, -0.5, 0.1, 0.18,
  0, 1.1, 0, 0, 0.1, 0, 0.5, 0.1, 0.18, 0, 1.1, 0, -0.5, 0.1, 0.18, 0, 0.1, 0], 3));
leafShape.computeVertexNormals();
const leafTime = { value: 0 };
const leafMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
leafMaterial.onBeforeCompile = (shader) => {
  // Leaves flutter a little, each at its own moment
  shader.uniforms.time = leafTime;
  shader.vertexShader = "uniform float time;\n" + shader.vertexShader.replace("#include <begin_vertex>",
    `#include <begin_vertex>
     float moment = instanceMatrix[3].x * 0.05 + instanceMatrix[3].y * 0.031;
     transformed.z += sin(time * 1.7 + moment) * 0.22 * position.y;
     transformed.x += sin(time * 1.1 + moment * 1.7) * 0.12;`);
};
const bushShape = new THREE.IcosahedronGeometry(1, 2);
const bushMaterial = new THREE.MeshLambertMaterial({ color: "#458a38" });
const vineMaterial = new THREE.MeshStandardMaterial({ color: "#6b7a35", roughness: 0.9 });

// One plank is a slice of a ring
const PLANK_ANGLE = 0.125;
const plankShape = (() => {
  const s = new THREE.Shape(), half = PLANK_ANGLE / 2 - 0.004;
  const inner = R - 8, outer = PLATFORM_RAD;
  s.moveTo(-Math.sin(half) * inner, Math.cos(half) * inner);
  s.lineTo(-Math.sin(half) * outer, Math.cos(half) * outer);
  s.lineTo(Math.sin(half) * outer, Math.cos(half) * outer);
  s.lineTo(Math.sin(half) * inner, Math.cos(half) * inner);
  const g = new THREE.ExtrudeGeometry(s, { depth: 7, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 1.2, bevelSegments: 1 });
  g.rotateX(Math.PI / 2);   // now flat, with its top at height 0
  g.translate(0, -1.2, 0);
  return g;
})();
const plankMaterial = new THREE.MeshStandardMaterial({ roughness: 0.85 });
const postShape = new THREE.CylinderGeometry(4.5, 4.5, 1, 8);
const postMaterial = new THREE.MeshStandardMaterial({ color: "#8a5a35", roughness: 0.9 });

// ---------- One section of tree ----------

const treeGroup = new THREE.Group();

const vineAngle = (h) => h * 0.0042 + Math.sin(h * 0.011) * 0.35;

function makeSectionModel(section) {
  const group = new THREE.Group();
  const own = [];     // shapes only used here, thrown away later
  const leaves = [];  // [position, size]
  const bushes = [];
  const rnd = makeRandom(Math.floor(section.to));
  const spread = () => rnd() * 2 - 1;

  function add(shape, material, shadow = true) {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = shadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  function leafClump(centre, size) {
    bushes.push([centre, size * 0.66]);
    for (let i = 0; i < 170; i++) {
      const d = new THREE.Vector3(spread(), spread() * 0.8, spread()).normalize().multiplyScalar(size * (0.68 + rnd() * 0.4));
      d.y *= 0.72;
      leaves.push([d.add(centre), 8 + rnd() * 5]);
    }
  }

  for (const p of section.points) {
    if (p.kind === "platform") makePlatform(p, add, group);
    else if (p.kind !== "branch") {
      const size = p.kind === "big" ? 1.5 : 1;
      const knob = add(knobShape, p.kind === "big" ? bigKnobMaterial : knobMaterial);
      knob.position.copy(place(p.a, R + 4, p.h));
      knob.rotation.set(0, p.a, 0);
      knob.rotateZ(p.turn);
      knob.scale.set(size * 1.12, size * 0.92, size * 1.15);
      const core = add(knobCore, knobCoreMaterial, false);
      core.position.copy(place(p.a, R + 4 + 5.6 * size, p.h));
      core.rotation.y = p.a;
      core.scale.setScalar(size);
    }
  }

  for (const b of section.branches) {
    // The curve passes through height b.h where the climber grabs it
    const rise = (rad) => b.rise * (Math.pow((rad - 80) / b.length, 1.5) - Math.pow(80 / b.length, 1.5));
    const points = [];
    for (let i = 0; i <= 6; i++) {
      const rad = 80 + (b.length * i) / 6;
      points.push(place(b.a + Math.sin(i * 1.1 + b.seed) * 0.05 * (i > 3 ? 1.6 : 0.4), rad, b.h - 9 + rise(rad)));
    }
    const shape = makeTube(points, 17, 3.5, 22, 9);
    own.push(shape);
    const uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.2, uv.getX(i) * 0.4);
    add(shape, barkMaterial);
    // A twig, then leaves
    const from = points[4], to = from.clone().add(new THREE.Vector3(spread() * 50, 45 + rnd() * 25, spread() * 50));
    const twig = makeTube([from, from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, -7, 0)), to], 5, 1.5, 8, 6);
    own.push(twig);
    add(twig, barkMaterial);
    leafClump(points[6].clone(), 44 + rnd() * 14);
    leafClump(to.clone(), 32 + rnd() * 10);
    if (rnd() < 0.6) leafClump(points[5].clone().add(new THREE.Vector3(spread() * 26, -24, spread() * 26)), 28);
  }

  // Two vines wind around the trunk
  for (const [offset, width] of [[0, 4.2], [0.28, 2.6]]) {
    const points = [];
    for (let h = section.from - 6; h <= section.to + 14; h += 20) {
      const a = vineAngle(h) + offset + Math.sin(h * 0.03 + offset * 9) * 0.12;
      points.push(place(a, trunkRadius(a, h) + 1.5, h));
    }
    const shape = makeTube(points, width, width, points.length * 2, 6);
    own.push(shape);
    add(shape, vineMaterial);
  }
  for (let h = section.from; h < section.to; h += 13) {
    const a = vineAngle(h) + spread() * 0.3;
    leaves.push([place(a, R + 7 + rnd() * 4, h), 7 + rnd() * 4]);
  }

  const greens = ["#3f8a35", "#57a53f", "#79bd4c", "#9ccf57", "#2f7432"].map((c) => new THREE.Color(c));
  const leafMesh = new THREE.InstancedMesh(leafShape, leafMaterial, leaves.length);
  const o = new THREE.Object3D();
  leaves.forEach(([p, size], i) => {
    o.position.copy(p);
    o.rotation.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
    o.scale.setScalar(size);
    o.updateMatrix();
    leafMesh.setMatrixAt(i, o.matrix);
    leafMesh.setColorAt(i, greens[Math.floor(rnd() * greens.length)]);
  });
  leafMesh.castShadow = leafMesh.receiveShadow = true;
  const bushMesh = new THREE.InstancedMesh(bushShape, bushMaterial, Math.max(1, bushes.length));
  bushMesh.count = bushes.length;
  bushes.forEach(([p, size], i) => {
    o.position.copy(p);
    o.rotation.set(0, 0, 0);
    o.scale.set(size, size * 0.72, size);
    o.updateMatrix();
    bushMesh.setMatrixAt(i, o.matrix);
  });
  group.add(leafMesh, bushMesh);
  group.userData = { own, instanced: [leafMesh, bushMesh] };
  treeGroup.add(group);
  return group;
}

function makePlatform(p, add, group) {
  const count = Math.round((p.half * 2) / PLANK_ANGLE);
  const step = (p.half * 2) / count;
  const planks = new THREE.InstancedMesh(plankShape, plankMaterial, count);
  const o = new THREE.Object3D();
  const colour = new THREE.Color();
  const rnd = makeRandom(p.seed);
  for (let i = 0; i < count; i++) {
    o.position.set(0, p.h + rnd() * 1.2 - 0.6, 0);
    o.rotation.y = p.a - p.half + (i + 0.5) * step;
    const size = 1 + rnd() * 0.035;
    o.scale.set(size, 1, size);
    o.updateMatrix();
    planks.setMatrixAt(i, o.matrix);
    planks.setColorAt(i, colour.set("#d39a5f").offsetHSL(0, 0, rnd() * 0.14 - 0.08));
  }
  planks.castShadow = planks.receiveShadow = true;
  group.add(planks);

  const posts = Math.max(2, Math.round(p.half * 2 / 0.7));
  for (let i = 0; i < posts; i++) {
    const a = p.a - p.half + ((i + 0.5) / posts) * p.half * 2;
    const low = place(a, R - 2, p.h - 66), high = place(a, PLATFORM_RAD - 16, p.h - 9);
    const post = add(postShape, postMaterial);
    post.position.copy(low).lerp(high, 0.5);
    post.scale.y = low.distanceTo(high) + 6;
    post.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), high.sub(low).normalize());
  }

  if (p.top) {
    // The flag on the finish platform
    const pole = add(postShape, new THREE.MeshStandardMaterial({ color: "#f2ecdc" }));
    pole.scale.set(0.5, 130, 0.5);
    pole.position.copy(place(p.a + 0.7, R + 45, p.h + 65));
    const flag = add(new THREE.BoxGeometry(52, 32, 2), new THREE.MeshStandardMaterial({ color: "#f2683c" }));
    flag.position.copy(place(p.a + 0.7, R + 45, p.h + 112)).add(place(p.a + Math.PI / 2, 27, 0));
    flag.rotation.y = p.a;
  }
}

function removeSectionModel(section) {
  treeGroup.remove(section.model);
  section.model.userData.own.forEach((g) => g.dispose());
  section.model.traverse((m) => { if (m.isInstancedMesh) m.dispose(); });
}

// Trunk pieces are moved up as you climb, so a few are enough for an endless tree
const trunkPieces = [];
{
  const shape = makeTrunkPiece();
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(shape, barkMaterial);
    m.castShadow = m.receiveShadow = true;
    trunkPieces.push(m);
    treeGroup.add(m);
  }
}

function updateTreeModel() {
  leafTime.value = view.time;
  const first = Math.floor(view.h / BARK_TALL) - 2;
  trunkPieces.forEach((m, i) => { m.position.y = (first + i) * BARK_TALL; });
}
