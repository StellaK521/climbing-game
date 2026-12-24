// The ground shakes when a fat climber falls on it: the picture rocks, the grass and flowers tremble,
// a ring of dust rolls outwards, and lumps of earth jump up.

const quake = (() => {
  const LONG = 2.3, LUMPS = 34;   // seconds of shaking, and how many lumps of earth
  let t = Infinity, strong = 0, rings = 0;
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;   // for people who get sick from moving pictures
  const middle = new THREE.Vector3(), spot = new THREE.Vector3();

  const lumps = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ color: "#6b4a2c", roughness: 1 }), LUMPS);
  lumps.castShadow = true;
  lumps.frustumCulled = lumps.visible = false;
  const flying = Array.from({ length: LUMPS }, () => ({ p: V(), v: V(), size: 1 }));
  rig.add(lumps);
  const o = new THREE.Object3D();

  const ground = () => (onGym() ? gym.getHall() : onSnow() ? getSnowLand() : onCliff() ? getCliffLand() : onCap() ? getCapLand() : forestLand).getObjectByName("ground");
  function start(where, hard) {
    t = rings = 0;
    strong = mix(0.75, 1, hard);
    middle.set(where.x, 1.2, where.z);
    lumps.visible = true;
    lumps.material.color.set(onSnow() ? "#e6eef8" : "#6b4a2c");   // lumps of snow, or of earth
    for (const l of flying) {
      const a = Math.random() * Math.PI * 2, out = 15 + Math.random() * 85, fast = 40 + Math.random() * 110;
      l.p.set(where.x + Math.cos(a) * out, 0, where.z + Math.sin(a) * out);
      l.v.set(Math.cos(a) * fast, (150 + Math.random() * 230) * strong, Math.sin(a) * fast);
      l.size = 1.6 + Math.random() * 4.2;
    }
  }
  function stop() {
    if (t === Infinity) return;
    t = Infinity;
    lumps.visible = false;
    trembling.much.value = trembling.flat.value.z = 0;
    ground().position.set(0, 0, 0);
  }

  // How hard it shakes now, from 1 to 0
  const shaking = () => (t > LONG || calm ? 0 : strong * Math.pow(1 - t / LONG, 1.3));

  function update(dt) {
    if (t === Infinity) return;
    t += dt;
    const much = shaking();
    // The ground and everything that grows on it tremble
    ground().position.set(Math.sin(t * 83) * 3.2 * much, 0, Math.sin(t * 71 + 2) * 3.2 * much);
    trembling.much.value = much;
    trembling.time.value = t;
    rig.localToWorld(spot.copy(body.chest.p));
    trembling.flat.value.set(spot.x, spot.z, smooth(t / 0.25));
    // The dust rolls outwards in five rings
    while (rings < 5 && t > rings * 0.07) {
      const out = 28 + rings * 34;
      for (let i = 0; i < 12; i++) {
        const a = ((i + (rings % 2) / 2) / 12) * Math.PI * 2;
        puff(spot.set(middle.x + Math.cos(a) * out, 6, middle.z + Math.sin(a) * out), 1, { size: 34 - rings * 2, speed: 45, long: 1.3, opacity: 0.6, colour: onSnow() ? "#f4f9ff" : "#cdb88e", fall: 5 });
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

  // For each joint on the ground: a heavy landing, no long slide
  function hold(j) {
    if (t === Infinity) return;
    j.was.x += (j.p.x - j.was.x) * 0.07;
    j.was.z += (j.p.z - j.was.z) * 0.07;
  }

  // Moves the camera, after it has been put in its place
  function rock(cam) {
    const much = shaking();
    if (!much) return;
    cam.position.x += Math.sin(t * 47) * 11 * much;
    cam.position.y += (Math.sin(t * 38 + 1) * 13 + Math.sin(t * 71) * 5) * much;
    cam.rotateZ(Math.sin(t * 29) * 0.035 * much);
  }
  return { start, stop, update, rock, hold };
})();
