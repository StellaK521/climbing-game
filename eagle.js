// The eagle that sweeps you off if you rest too long.

const eagleModel = (() => {
  const root = new THREE.Group();
  const mat = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const part = (parent, shape, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(shape, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  // It flies towards +x
  part(root, makeShape([
    { a: [-30, 0, 0], b: [18, 2, 0], ra: 9, rb: 14.5 }, { a: [20, 3, 0], b: [35, 11, 0], ra: 11, rb: 8.6 },
    { a: [36, 12, 0], ra: 9.8, squash: [1.1, 1, 0.94] },
  ], {
    blend: 6, step: 1.4,
    ripple: (x, y, z) => Math.sin(x * 0.8 + Math.atan2(z, y) * 5) * 0.35,
    paint: (x, y, z) => (x + y * 0.3 > 25 + Math.sin(Math.atan2(z, y) * 9) * 1.4 ? "#fbf6ea" : Math.sin(x * 0.9 + Math.atan2(z, y) * 6) > 0.3 ? "#6d472b" : "#54361f"),
  }), painted);
  const yellow = mat("#f5b22e", 0.45);
  part(root, makeShape([{ a: [44, 12, 0], b: [53, 9.6, 0], ra: 4.4, rb: 2.4 }, { a: [53, 9.6, 0], b: [54.5, 4.4, 0], ra: 2.4, rb: 0.7 }], { step: 0.7, blend: 2 }), yellow);
  const ball = new THREE.SphereGeometry(1, 14, 10);
  for (const s of [-1, 1]) {
    part(root, ball, mat("#17100a", 0.2), 42, 15.4, s * 7.2).scale.setScalar(2);
    const brow = part(root, ball, mat("#e9e0cd"), 42, 17.8, s * 6.8);
    brow.scale.set(4.4, 1.1, 1.8);
    brow.rotation.z = -0.3;
    part(root, makeShape([
      { a: [0, -8, s * 8], b: [2, -22, s * 9], ra: 5.4, rb: 2.4 }, { a: [2, -22, s * 9], b: [3, -30, s * 9], ra: 2.2, rb: 2 },
      ...[-1, 0, 1].map((k) => ({ a: [3, -30, s * 9], b: [10 + k * 1.5, -35, s * 9 + k * 6], ra: 1.9, rb: 1 })),
      { a: [3, -30, s * 9], b: [-4, -35, s * 9], ra: 1.9, rb: 1 },
    ], { step: 0.9, blend: 1.6 }), yellow);
  }
  const feather = (long, wide) => {
    const s = new THREE.Shape();
    s.moveTo(-wide / 2, 0);
    s.quadraticCurveTo(-wide * 0.62, long * 0.75, 0, long);
    s.quadraticCurveTo(wide * 0.62, long * 0.75, wide / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false });
    g.rotateX(Math.PI / 2);   // lies flat and points to +z
    return g;
  };
  for (let i = -2; i <= 2; i++) {
    const f = part(root, feather(36, 12), mat("#f6f0e2"), -28, 0, 0);
    f.rotation.y = -Math.PI / 2 + i * 0.2;
  }
  // Each wing has two parts, so it can bend as it flaps
  const wings = [-1, 1].map((s) => {
    const inner = new THREE.Group(), outer = new THREE.Group();
    inner.position.set(8, 7, s * 8);
    outer.position.set(0, 0, s * 58);
    part(inner, makeShape([{ a: [2, 0, 0], b: [4, 0, s * 58], ra: 9, rb: 6.6, squash: [1.7, 0.42, 1] }], { step: 1.4 }), mat("#5e3d25"));
    part(outer, makeShape([{ a: [4, 0, 0], b: [-2, 0, s * 40], ra: 6.6, rb: 4, squash: [1.7, 0.42, 1] }], { step: 1.4 }), mat("#5e3d25"));
    for (let i = 0; i < 7; i++) {
      const f = part(inner, feather(38 - i * 0.6, 12), mat(i % 2 ? "#3f2917" : "#4a301c"), -5, -1, s * (6 + i * 8.4));
      f.rotation.y = -Math.PI / 2 + s * 0.12;
    }
    for (let i = 0; i < 8; i++) {
      const f = part(outer, feather(40 + i * 3.4, 11), mat(i % 2 ? "#33200f" : "#3f2917"), -5 + i * 0.6, -0.6, s * (4 + i * 5.4));
      f.rotation.y = -Math.PI / 2 + s * (0.2 + i * 0.17);
    }
    inner.add(outer);
    root.add(inner);
    return { inner, outer, s };
  });
  rig.add(root);
  root.visible = false;
  return { root, wings };
})();

function drawEagleModel() {
  const e = game.eagle, { root, wings } = eagleModel;
  root.visible = Boolean(e);
  if (!e) return;
  root.position.set(e.x, e.h, e.z);
  root.rotation.set(0, e.dir > 0 ? -0.4 : Math.PI + 0.4, e.t < 1 ? -0.22 : 0.16);
  root.scale.setScalar(1.5);
  const beat = view.time * (e.t < 0.75 ? 5 : 10.5);
  for (const { inner, outer, s } of wings) {
    inner.rotation.x = -s * (0.18 + Math.sin(beat) * 0.55);
    outer.rotation.x = -s * (Math.sin(beat - 0.9) * 0.55 - 0.05);
  }
}
