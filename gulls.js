// Giant seagulls on the sea cliff. Now and then one flies at her, with a target on it. Click the target
// in time and it falls into the sea, for a few coins. Otherwise it knocks her off.
// The numbers are in settings.js. This file adds to game.js, so it has to come after it.

const GULL_SIZE = 1.15;

// ---------- The bird ----------

// The picture of one wing: the shoulder is on the left, the tip on the right, and the front edge on top
const gullWingPicture = () => makeTexture(makeCanvas(1024, 256, (g, wide, tall) => {
  const rnd = makeRandom(23), row = (from, to, count, colours, round, line) => {
    // A row of feathers that lie over each other
    for (let i = count; i >= 0; i--) {
      const x = (i / count) * wide, w = (wide / count) * 1.5, far = to * tall - rnd() * 6, [r, gr, b] = colours(i / count);
      const shade = g.createLinearGradient(x, 0, x + w, 0);
      shade.addColorStop(0, `rgb(${r * 0.8},${gr * 0.8},${b * 0.8})`);
      shade.addColorStop(0.6, `rgb(${r},${gr},${b})`);
      shade.addColorStop(1, `rgb(${r * 1.12},${gr * 1.12},${b * 1.12})`);
      g.fillStyle = shade;
      g.beginPath();
      g.moveTo(x - w * 0.2, from * tall); g.lineTo(x + w * 0.8, from * tall); g.lineTo(x + w * 0.8, far - round);
      g.quadraticCurveTo(x + w * 0.7, far, x + w * 0.3, far); g.quadraticCurveTo(x - w * 0.15, far, x - w * 0.2, far - round);
      g.fill();
      g.strokeStyle = line; g.lineWidth = 1.6; g.stroke();
    }
  };
  const dark = (s) => { const k = smooth((s - 0.72) / 0.14); return [mix(92, 30, k), mix(97, 32, k), mix(106, 36, k)]; };
  row(0.3, 0.99, 25, dark, 26, "rgba(20,22,28,.55)");
  g.fillStyle = "rgba(255,255,255,.9)";
  for (let i = 21; i < 25; i++) { g.beginPath(); g.ellipse((i / 25 + 0.012) * wide, tall * 0.86, 9, 7, 0, 0, 7); g.fill(); }   // white spots at the tips
  row(0.2, 0.56, 34, (s) => (s > 0.8 ? dark(s) : [214, 218, 222]), 14, "rgba(120,126,136,.5)");
  row(0.1, 0.42, 44, (s) => (s > 0.86 ? dark(s) : [150, 156, 165]), 10, "rgba(90,96,106,.45)");
  row(0, 0.22, 52, () => [240, 242, 244], 7, "rgba(170,176,186,.5)");
}));

function makeGull() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const soft = (x, y, z) => bumps(x * 0.5, z * 0.22 + y * 0.3) * 0.3;
  const WHITE = new THREE.Color("#ffffff"), SHADE = new THREE.Color("#c3cad4"), GREY = new THREE.Color("#747b87");
  // It flies towards +z
  const feathers = makeShape([
    { a: [0, 0, -26], b: [0, 1, 16], ra: 8, rb: 15, squash: [1, 0.96, 1] }, { a: [0, 1, 16], b: [0, 9, 38], ra: 14, rb: 9 },
    { a: [0, 9, 38], b: [0, 12, 50], ra: 9, rb: 9.4 }, { a: [0, 1, -30], b: [0, 3, -50], ra: 7.5, rb: 3.4 },
  ], {
    step: 1.7, blend: 7, ripple: soft,
    paint: (x, y, z, up) => { const back = smooth((up - 0.35) * 3) * smooth((22 - z) / 14) * smooth((z + 44) / 10); return WHITE.clone().lerp(SHADE, clamp(0.3 - up * 0.5, 0, 0.8)).lerp(GREY, back * 0.9); },
  });
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const add = (shape, material, parent = body) => {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  add(feathers, plain);
  // An orange beak with a hook and a red spot, and yellow eyes
  const orange = (x, y, z) => (Math.hypot(x * 0.4, y - 5.2, z - 73) < 3 ? "#d8321f" : z > 78 ? "#f2a53a" : "#f0912a");
  add(makeShape([{ a: [0, 11.4, 56], b: [0, 9.6, 77], ra: 4.4, rb: 2.5, squash: [0.75, 1, 1] }, { a: [0, 9.6, 77], b: [0, 5.6, 80], ra: 2.5, rb: 0.9 }], { step: 0.8, blend: 1.4, paint: orange }), plain);
  const jaw = add(makeShape([{ a: [0, 0, 0], b: [0, -0.6, 17], ra: 3, rb: 1.5, squash: [0.8, 0.8, 1] }], { step: 0.8, blend: 1, paint: () => "#e08322" }), plain);
  jaw.position.set(0, 7.4, 57);
  const ball = new THREE.SphereGeometry(1, 14, 10), ring = new THREE.MeshStandardMaterial({ color: "#f4d23c", roughness: 0.3 }), black = new THREE.MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.15 });
  for (const s of [-1, 1]) {
    for (const [size, out, material] of [[2.3, 7.5, ring], [1.5, 8.6, black]]) { const e = add(ball, material); e.scale.setScalar(size); e.position.set(s * out, 14, 54); }
    // Legs, trailing behind, with webbed feet
    const leg = add(makeShape([{ a: [s * 5, -10, -14], b: [s * 6, -14, -34], ra: 2, rb: 1.6 }, { a: [s * 6, -14, -34], b: [s * 6, -15, -47], ra: 2.6, rb: 5.5, squash: [1, 0.3, 1] }], { step: 0.9, blend: 1, paint: () => "#e59a4e" }), plain);
    leg.castShadow = false;
  }
  // The tail is a white fan
  const fan = new THREE.CircleGeometry(30, 14, -Math.PI / 2 - 0.5, 1).rotateX(Math.PI / 2).translate(0, 3, -44);
  add(fan, new THREE.MeshStandardMaterial({ color: "#f4f6f8", roughness: 0.9, side: THREE.DoubleSide }));

  // Wings: each one is a sheet that bends at the shoulder and at the wrist
  const wingSkin = new THREE.MeshStandardMaterial({ map: gullWingPicture(), alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide });
  const ALONG = 30, ACROSS = 6, LONG = 158, WRIST = 0.42;
  const wings = [-1, 1].map((s) => {
    const pos = new Float32Array((ALONG + 1) * (ACROSS + 1) * 3), uv = [], index = [];
    for (let i = 0; i <= ALONG; i++) for (let j = 0; j <= ACROSS; j++) {
      uv.push(i / ALONG, 1 - j / ACROSS);
      if (i < ALONG && j < ACROSS) { const p = i * (ACROSS + 1) + j, q = p + ACROSS + 1; index.push(...(s > 0 ? [p, p + 1, q, p + 1, q + 1, q] : [p, q, p + 1, p + 1, q, q + 1])); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    add(g, wingSkin);
    return { s, g, pos };
  });
  // up: how far the wings are up at the shoulder, and wrist: how much the outer half bends from there
  function pose(up, wrist, back = 0) {
    for (const { s, g, pos } of wings) {
      let x = 6, y = 6;
      for (let i = 0; i <= ALONG; i++) {
        const k = i / ALONG, turn = up + wrist * smooth((k - WRIST + 0.12) / 0.24);
        if (i) { x += (Math.cos(turn) * LONG) / ALONG; y += (Math.sin(turn) * LONG) / ALONG; }
        const out = Math.max(0, (k - WRIST) / (1 - WRIST));
        const front = 16 + 15 * smooth(k / WRIST) - Math.pow(out, 1.35) * (62 + back * 40), wide = mix(47, 41, k / WRIST) * (1 - Math.pow(out, 1.7) * 0.8);
        for (let j = 0; j <= ACROSS; j++) {
          const c = j / ACROSS, n = (i * (ACROSS + 1) + j) * 3;
          pos[n] = s * x; pos[n + 1] = y + Math.sin(Math.min(1, c * 1.5) * Math.PI) * 3.4 * (1 - k * 0.7) - c * c * 3; pos[n + 2] = front - c * wide;
        }
      }
      g.attributes.position.needsUpdate = true;
      g.computeVertexNormals();
    }
  }
  pose(0.2, -0.2);
  root.scale.setScalar(GULL_SIZE);
  root.visible = false;
  rig.add(root);
  return { root, jaw, pose };
}

// ---------- Flying at her ----------

const gull = { on: false, state: "", t: 0, long: 1, next: 0, from: new THREE.Vector3(), p: new THREE.Vector3(), v: new THREE.Vector3(), side: 1, last: null };
{
  let bird = null;
  const goal = new THREE.Vector3(), before3 = new THREE.Vector3(), way = new THREE.Vector3();
  const wait = () => SETTINGS.gullEvery * (0.6 + Math.random() * 0.8);

  function startGull() {
    if (!bird) bird = makeGull();
    const side = Math.random() < 0.5 ? -1 : 1, c = body.chest.p;
    // From far beside the cliff, and a little above her
    const wide = clamp(camera.aspect, 0.6, 1.8);
    Object.assign(gull, { on: true, state: "come", t: 0, side, long: mix(SETTINGS.gullSeconds, SETTINGS.gullSecondsLeast, clamp(view.h / PX / 200, 0, 1)) });
    gull.from.set(c.x + side * 310 * wide, view.h + 210 + Math.random() * 120, c.z - 130);
    gull.p.copy(gull.from);
    sound.gull();
    say(hint("Seagull! Click the target!", "Seagull! Tap the target!"));
  }

  function hitGull() {
    Object.assign(gull, { state: "dead", t: 0 });
    gull.v.set(gull.side * 70, 160, 90);
    gull.next = wait();
    sound.gullStop();
    puff(gull.p, 26, { colour: "#ffffff", size: 17, speed: 190, long: 1.1, fall: 90 });
    cam.shake = 5;
    const at = Math.atan2(gull.p.x, R) + view.cam;
    for (let i = 0; i < SETTINGS.gullCoins; i++) takeCoin({ a: at + ((i - 2) * 24) / R, h: gull.p.y + (i % 2) * 18, rad: R + 60 }, i);
    game.holdLeft = 1;
    say(`Got it! +${SETTINGS.gullCoins} coins`);
  }

  function updateGull(dt) {
    if (!gull.on) {
      if (!onSea() || game.over || game.mode !== "hold" || game.at.kind === "rung" || view.h < SETTINGS.gullsFromMetres * PX || view.h > 320 * PX || game.dragon) return;
      gull.next -= dt;
      if (gull.next <= 0) startGull();
      return;
    }
    gull.t += dt;
    before3.copy(gull.p);
    if (gull.state === "come") {
      const k = gull.t / gull.long, c = body.chest.p;
      if (game.over || game.mode === "swept" || game.mode === "chute") gull.state = "leave";
      else if (game.mode === "platform") { gull.state = "leave"; say("Safe on the ledge!"); }
      else {
        // In a curve, first past the side of the cliff and then straight at her
        goal.set(c.x + gull.side * 16, c.y + 34, c.z + 62);
        const e = Math.pow(k, 1.15), bow = Math.sin(Math.min(k, 1) * Math.PI);
        gull.p.lerpVectors(gull.from, goal, e);
        gull.p.z += bow * 105;
        gull.p.y += Math.sin(gull.t * 4.4) * 13 * (1 - k) + bow * 24;
        if (k >= 1) {
          gull.state = "leave";
          gull.next = wait();
          puff(gull.p, 14, { colour: "#ffffff", size: 14, speed: 150 });
          fall("A seagull knocked you off!", null, new THREE.Vector3(-gull.side * 190, 90, 150));
          cam.shake = 12;
          gull.v.set(-gull.side * 330, 240, 130);
        }
      }
      if (gull.state === "leave") {
        gull.next = wait();
        gull.t = 0;
        if (gull.v.lengthSq() < 1 || !game.over) gull.v.set(-gull.side * 330, 260, 130);
        sound.gullStop();
      }
    } else if (gull.state === "leave") {
      gull.v.y += 150 * dt;
      gull.p.addScaledVector(gull.v, dt);
      if (gull.t > 3) stopGull();
    } else {
      // Dead: it turns over and falls down
      gull.v.y -= 760 * dt;
      gull.v.multiplyScalar(Math.exp(-0.5 * dt));
      gull.p.addScaledVector(gull.v, dt);
      if (gull.p.y < SEA) { splash.start(gull.p.x, gull.p.z, 1); stopGull(); }
      else if (gull.p.y < view.h - 1500) stopGull();
    }
    if (dt && gull.state !== "dead") way.subVectors(gull.p, before3).divideScalar(dt);
  }

  function stopGull() {
    gull.on = false;
    gull.v.set(0, 0, 0);
    sound.gullStop();
    if (bird) bird.root.visible = false;
  }

  function drawGull() {
    if (!bird) return;
    bird.root.visible = gull.on;
    document.body.classList.toggle("shoot", gull.on && gull.state === "come");
    if (!gull.on) return;
    const { root, jaw, pose } = bird, t = gull.t;
    root.position.copy(gull.p);
    if (gull.state === "dead") {
      root.rotation.set(t * 3.1, gull.side * 1.2 + t * 1.7, 2.6 + t * 2.3, "YXZ");
      pose(0.75 + Math.sin(t * 17) * 0.14, 0.35, 0.8);   // the wings are blown up by the air
      jaw.rotation.x = 0.4;
      return;
    }
    // It turns its head to the front at the end, with its wings wide open
    const near = gull.state === "come" ? smooth((t / gull.long - 0.72) / 0.28) : 0;
    const flat2 = Math.hypot(way.x, way.z);
    const yaw = Math.atan2(way.x, way.z), lean = Math.atan2(way.y, flat2 || 1);
    root.rotation.set(-lean * 0.5 - near * 0.7, yaw, clamp(-way.x * 0.0006, -0.4, 0.4), "YXZ");
    const beat = t * (7.5 + near * 5);
    pose(0.12 + Math.sin(beat) * 0.55 + near * 0.25, -0.24 + Math.sin(beat - 1.1) * 0.42);
    jaw.rotation.x = 0.12 + 0.34 * Math.max(0, Math.sin(t * 15.7));
  }

  // The target on the bird: where it is on the screen, and how big. It never leaves the screen, so you can always click it
  const targetOf = () => { const s = toScreen(gull.p), r = 40 + 16 * Math.min(1, gull.t / gull.long); return { x: clamp(s.x, r + 24, W - r - 24), y: clamp(s.y, r + 80, H - r - 24), r }; };
  function drawGullTarget() {
    if (!gull.on || gull.state !== "come") return;
    const { x, y, r } = targetOf(), left = clamp(1 - gull.t / gull.long, 0, 1);
    ctx.save();
    ctx.setLineDash([]);
    for (const [k, colour] of [[1, "rgba(255,255,255,.92)"], [0.8, "rgba(232,42,30,.92)"], [0.56, "rgba(255,255,255,.92)"], [0.32, "rgba(232,42,30,.95)"]]) {
      ctx.fillStyle = colour;
      ctx.globalAlpha = k > 0.5 ? 0.55 : 0.9;
      ctx.beginPath(); ctx.arc(x, y, r * k, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(35,16,8,.55)"; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(x, y, r + 13, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = left > 0.4 ? "#ffd84a" : "#ff4b30"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y, r + 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
    ctx.restore();
  }

  // A click or a tap close to the target is a hit
  window.addEventListener("pointerdown", (e) => {
    if (!gull.on || gull.state !== "come" || game.over) return;
    const box = canvas.getBoundingClientRect(), { x, y, r } = targetOf();
    if (Math.hypot(((e.clientX - box.left) / box.width) * W - x, ((e.clientY - box.top) / box.height) * H - y) > r + 18) return;
    e.preventDefault();
    hitGull();
  });

  const before = { newGame, update, draw, drawTargets };
  newGame = (seed) => { stopGull(); gull.next = wait() * 0.7; before.newGame(seed); };
  update = (dt) => {
    // The time on a hold stands still while a gull is coming, because she needs the mouse then
    const left = game.holdLeft, coming = gull.on && gull.state === "come";
    before.update(dt);
    if (coming && game.mode === "hold") game.holdLeft = Math.max(game.holdLeft, left);
    if (game.mode !== "title") updateGull(dt); else if (gull.on) stopGull();
  };
  draw = (dt) => { drawGull(); before.draw(dt); if (game.mode !== "title") drawGullTarget(); };
}
