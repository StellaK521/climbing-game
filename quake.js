// The ground shakes when a fat climber falls on it: the picture rocks, the grass cracks open,
// a ring of dust rolls outwards, and lumps of earth jump up.

const quake = (() => {
  const LONG = 1.7, LUMPS = 34;   // seconds of shaking, and how many lumps of earth
  let t = Infinity, strong = 0, rings = 0;
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;   // for people who get sick from moving pictures
  const middle = new THREE.Vector3(), spot = new THREE.Vector3();

  // The cracks: dark lines that run out from the middle and split
  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    map: makeTexture(makeCanvas(1024, 1024, (g) => {
      const rnd = makeRandom(12);
      g.lineCap = "round";
      const line = (x, y, turn, long, wide, deep) => {
        for (let i = 0; i < long && wide > 0.6; i++) {
          turn += (rnd() - 0.5) * 0.9;
          const x2 = x + Math.cos(turn) * 26, y2 = y + Math.sin(turn) * 26;
          for (const [colour, more] of [["rgba(96, 66, 36, .75)", 1.9], ["#1d120a", 1]]) {
            g.strokeStyle = colour;
            g.lineWidth = wide * more;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
          }
          x = x2; y = y2;
          wide *= 0.92;
          if (deep && rnd() < 0.28) line(x, y, turn + (rnd() < 0.5 ? -0.8 : 0.8), long - i, wide * 0.7, deep - 1);
        }
      };
      for (let i = 0; i < 9; i++) line(512, 512, (i / 9) * Math.PI * 2 + rnd() * 0.4, 17, 15, 2);
    })),
  }));
  cracks.visible = false;
  cracks.renderOrder = 1;

  const lumps = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ color: "#6b4a2c", roughness: 1 }), LUMPS);
  lumps.castShadow = true;
  lumps.frustumCulled = lumps.visible = false;
  const flying = Array.from({ length: LUMPS }, () => ({ p: V(), v: V(), size: 1 }));
  rig.add(cracks, lumps);
  const o = new THREE.Object3D();

  function start(where, hard) {
    t = rings = 0;
    strong = mix(0.6, 1, hard);
    middle.set(where.x, 1.2, where.z);
    cracks.position.copy(middle);
    cracks.rotation.y = Math.random() * 6;
    cracks.visible = lumps.visible = true;
    for (const l of flying) {
      const a = Math.random() * Math.PI * 2, out = 15 + Math.random() * 85, fast = 40 + Math.random() * 110;
      l.p.set(where.x + Math.cos(a) * out, 0, where.z + Math.sin(a) * out);
      l.v.set(Math.cos(a) * fast, (150 + Math.random() * 230) * strong, Math.sin(a) * fast);
      l.size = 1.6 + Math.random() * 4.2;
    }
  }
  function stop() {
    t = Infinity;
    cracks.visible = lumps.visible = false;
  }

  function update(dt) {
    if (t === Infinity) return;
    t += dt;
    const open = smooth(t / 0.3);
    cracks.scale.setScalar(mix(60, 330, open) * strong);
    // The dust rolls outwards in five rings
    while (rings < 5 && t > rings * 0.07) {
      const out = 28 + rings * 34;
      for (let i = 0; i < 12; i++) {
        const a = ((i + (rings % 2) / 2) / 12) * Math.PI * 2;
        puff(spot.set(middle.x + Math.cos(a) * out, 6, middle.z + Math.sin(a) * out), 1, { size: 34 - rings * 2, speed: 45, long: 1.3, opacity: 0.6, colour: "#cdb88e", fall: 5 });
      }
      rings++;
    }
    flying.forEach((l, i) => {
      if (l.p.y >= 0) { l.v.y -= 720 * dt; l.p.addScaledVector(l.v, dt); }
      o.position.copy(l.p);
      o.position.y = Math.max(l.size * 0.3, l.p.y);
      o.rotation.set(l.p.y * 0.03 + i, i, l.p.x * 0.02);
      o.scale.setScalar(l.size);
      o.updateMatrix();
      lumps.setMatrixAt(i, o.matrix);
    });
    lumps.instanceMatrix.needsUpdate = true;
  }

  // Moves the camera, after it has been put in its place
  function rock(cam) {
    if (t > LONG || calm) return;
    const much = strong * Math.pow(1 - t / LONG, 1.6);
    cam.position.x += Math.sin(t * 47) * 11 * much;
    cam.position.y += (Math.sin(t * 38 + 1) * 13 + Math.sin(t * 71) * 5) * much;
    cam.rotateZ(Math.sin(t * 29) * 0.035 * much);
  }
  return { start, stop, update, rock };
})();
