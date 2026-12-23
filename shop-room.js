// The climbing shop she stands in while the shop is open: a wall of gear, a clothes rail, a table and lights.
//
// The room turns with the camera, so the wall is always behind her when you drag to turn.
// Clothes, shoes, hats and chalk bags are the small pictures from shop-pictures.js, cut out like cardboard,
// so the shelves show what the game really sells. Everything else is made here.
// x is left or right, y is height, z is towards the camera, and she stands at 0, 0, 0.

const ROOM_BACK = -430;   // how far the wall is behind her

const shopRoom = (() => {
  let room = null;

  // ---------- Helpers ----------

  // Collects shapes that look the same, so that each look is drawn in one go
  function pile() {
    const parts = [], colour = new THREE.Color();
    return {
      add(shape, tone = "#ffffff", x = 0, y = 0, z = 0, turnX = 0, turnY = 0, turnZ = 0) {
        const g = shape.index ? shape.toNonIndexed() : shape.clone(), n = g.attributes.position.count, tones = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) colour.set(typeof tone === "function" ? tone(i, g.attributes.position) : tone).toArray(tones, i * 3);
        g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(turnX, turnY, turnZ)), V(1, 1, 1)));
        parts.push([g.attributes.position.array, g.attributes.normal.array, g.attributes.uv.array, tones]);
      },
      mesh(material, shadow = true) {
        const g = new THREE.BufferGeometry();
        ["position", "normal", "uv", "color"].forEach((name, k) => {
          const all = new Float32Array(parts.reduce((sum, p) => sum + p[k].length, 0));
          let at = 0;
          for (const p of parts) { all.set(p[k], at); at += p[k].length; }
          g.setAttribute(name, new THREE.BufferAttribute(all, k === 2 ? 2 : 3));
        });
        const m = new THREE.Mesh(g, material);
        m.castShadow = shadow;
        m.receiveShadow = true;
        room.add(m);
        return m;
      },
    };
  }
  const block = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  // A box with rounded corners, like foam or a folded shirt
  function cushion(w, h, d, round = 4) {
    const r = Math.min(round, w / 2.1, h / 2.1, d / 2.1), s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1 }).translate(0, 0, -(d - r * 2) / 2);
  }
  const loop = (points, thick, steps, sides = 6, closed = true) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p)), closed), steps, thick, sides, closed);
  const picture = (w, h, draw, repeat) => makeTexture(makeCanvas(w, h, draw), repeat);
  const dots = (g, w, h, count, tones, size) => {
    for (let i = 0; i < count; i++) { g.fillStyle = tones[i % tones.length]; g.fillRect((i * 97.13) % w, (i * 57.77 + i * i * 0.013) % h, size, size); }
  };

  // ---------- Building parts ----------

  function floor() {
    const concrete = picture(1024, 1024, (g, w, h) => {
      g.fillStyle = "#b3a999";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = (i * 389) % w, y = (i * 613) % h, r = 70 + ((i * 53) % 190), light = i % 2;
        for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
          const s = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          s.addColorStop(0, light ? "rgba(214,204,188,.24)" : "rgba(120,110,98,.17)");
          s.addColorStop(1, "rgba(160,150,136,0)");
          g.fillStyle = s;
          g.fillRect(0, 0, w, h);
        }
      }
      dots(g, w, h, 5000, ["rgba(90,80,70,.13)", "rgba(240,232,220,.15)"], 2);
    }, true);
    concrete.repeat.set(5, 5);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), catchShadow(new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.75 })));
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    room.add(m);
  }

  const HIGH = 350;   // the ceiling
  function walls() {
    const white = pile(), wood = pile();
    white.add(block(2600, HIGH, 10), "#f3eee4", 0, HIGH / 2, ROOM_BACK - 9);
    for (const s of [-1, 1]) white.add(block(10, HIGH, 1300), "#ece6da", s * 1000, HIGH / 2, 200);
    white.add(block(2600, 6, 1300), "#e6d3b1", 0, HIGH + 18, ROOM_BACK + 640);
    for (let x = -945; x <= 945; x += 90) wood.add(block(11, 24, 1300), "#c08a4e", x, HIGH + 3, ROOM_BACK + 640);   // the beams
    white.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), false);
    wood.mesh(new THREE.MeshStandardMaterial({ map: grain(), vertexColors: true, roughness: 0.8 }), false);
  }

  const grain = (() => {
    let made;
    return () => made || (made = picture(512, 256, (g, w, h) => {
      g.fillStyle = "#fbf1df";
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        g.strokeStyle = `rgba(150,104,58,${0.05 + 0.11 * Math.abs(Math.sin(y * 0.31) * Math.sin(y * 0.083 + 1))})`;
        g.beginPath();
        for (let x = 0; x <= w; x += 32) g.lineTo(x, y + 3 * Math.sin((x / w) * 6.283 + y * 0.05));
        g.stroke();
      }
    }, true));
  })();

  // A birch board full of holes, white shelves above it and drawers below
  // The brands, each with its own part of the wall: the sign, from where to where, and its clothes on the wall below it.
  // A piece of clothing is: its picture in shop-pictures.js, how far from the middle of this part, how high, and how big.
  const BRANDS = [
    { name: "Gurthy Murphy", from: -268, to: -187, back: "#5f8a2e", ink: "#f6f1dc", size: 80, pieces: [["girl top-murphy", 0, 202, 73], ["boy top-murphy", 0, 124, 73]] },
    { name: "patagurth", from: -185, to: -104, back: "#f08bb6", ink: "#33232d", size: 78, pieces: [["girl top-fleece", 0, 202, 73], ["hat-pato-lime", -19, 149, 35], ["hat-pato-pink", 19, 149, 35], ["boy top-fleece", 0, 103, 73]] },
    { name: "Gurth Bosses", from: -102, to: 104, back: "#23302d", ink: "#ffd23f", size: 118, under: "CLIMBING SHOP", pieces: [["girl top-bosses", -68, 210, 58], ["boy top-bosses", 68, 210, 58], ["bag-pink", -80, 160, 34], ["bag-brown", 80, 160, 34], ["bag-brown", -80, 116, 34], ["bag-pink", 80, 116, 34]] },
    { name: "GURTHTERYX", from: 106, to: 224, back: "#2c3a2a", ink: "#e8f0d8", size: 76, pieces: [["girl top-ridge", -27, 205, 66], ["girl top-bark", 28, 205, 66], ["bag-girthteryx", -36, 157, 32], ["bag-girthteryx", 0, 157, 32], ["bag-girthteryx", 36, 157, 32]] },
    { name: "GURTHCOSTER", from: 226, to: 344, back: "#e2472f", ink: "#ffffff", size: 68, pieces: [["girl pants-camo", -28, 190, 88], ["boy pants-camo", 29, 190, 88]] },
  ];
  const BOARD = { low: 66, high: 246, z: ROOM_BACK + 4 };
  function gearWall() {
    const holes = picture(128, 128, (g, w, h) => {
      g.fillStyle = "#e9cda0";
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(170,120,66,${0.05 + 0.09 * Math.abs(Math.sin(y * 0.7) * Math.sin(y * 0.196))})`; g.fillRect(0, y, w, 1); }
      for (const x of [32, 96]) for (const y of [32, 96]) {
        g.fillStyle = "#fbe6c0"; g.beginPath(); g.arc(x + 1, y + 2, 10.5, 0, 7); g.fill();
        g.fillStyle = "#6d4a28"; g.beginPath(); g.arc(x, y, 9.5, 0, 7); g.fill();
        g.fillStyle = "#8a6238"; g.beginPath(); g.arc(x + 1, y + 3, 6.5, 0, 7); g.fill();
      }
    }, true);
    const wide = 1500, high = BOARD.high - BOARD.low;
    holes.repeat.set(wide / 22, high / 22);
    const board = new THREE.Mesh(block(wide, high, 5), new THREE.MeshStandardMaterial({ map: holes, roughness: 0.7 }));
    board.position.set(100, (BOARD.low + BOARD.high) / 2, ROOM_BACK);
    board.receiveShadow = true;
    room.add(board);

    const wood = pile(), white = pile(), steel = pile();
    for (let i = -6; i < 8; i++) {
      const x = 44 + i * 112;
      wood.add(block(108.5, 47, 4), i % 2 ? "#ecd0a2" : "#e6c795", x, 31, ROOM_BACK + 55);
      steel.add(block(20, 1.6, 2.4), "#75695c", x, 49, ROOM_BACK + 58);
    }
    wood.add(block(1500, 5, 62), "#f0d8ae", 100, 59, ROOM_BACK + 28);
    steel.add(block(1500, 8, 50), "#4c453e", 100, 4, ROOM_BACK + 27);
    white.add(block(1500, 9, 60), "#fbf8f2", 100, BOARD.high + 5, ROOM_BACK + 28);
    for (const x of [-269, -186, -103, 105, 225, 345]) white.add(block(5, high, 22), "#fbf8f2", x, (BOARD.low + BOARD.high) / 2, ROOM_BACK + 11);
    // Shelves for the shoes
    for (const y of SHOE_ROWS) {
      steel.add(block(230, 3, 27), "#5d5a57", 225, y, ROOM_BACK + 16);
      white.add(block(230, 6, 1.2), "#f7f3ea", 225, y - 1.5, ROOM_BACK + 30.4);
      for (let x = 135; x < 330; x += 36) steel.add(block(13, 3.4, 0.6), "#e2527e", x, y - 1.5, ROOM_BACK + 31.4);
    }
    wood.mesh(new THREE.MeshStandardMaterial({ map: grain(), vertexColors: true, roughness: 0.65 }));
    white.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    steel.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 }));
    // A pink light under the shelf, and its glow on the board
    const glow = picture(8, 128, (g, w, h) => {
      const s = g.createLinearGradient(0, 0, 0, h);
      s.addColorStop(0, "rgba(255,60,160,.75)"); s.addColorStop(0.35, "rgba(255,80,170,.25)"); s.addColorStop(1, "rgba(255,90,180,0)");
      g.fillStyle = s; g.fillRect(0, 0, w, h);
    });
    const light = new THREE.Mesh(new THREE.PlaneGeometry(wide, 62), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false }));
    light.position.set(100, BOARD.high - 31, BOARD.z);
    const tube = new THREE.Mesh(block(wide, 2.5, 3), new THREE.MeshBasicMaterial({ color: "#ff7cc4" }));
    tube.position.set(100, BOARD.high - 1, ROOM_BACK + 12);
    room.add(light, tube);
  }
  const SHOE_ROWS = [84, 113];

  // ---------- Gear ----------

  // A rope as it hangs in a shop: long loops, held together by a paper band
  function hangingRope(soft, x, y, z, main, fleck, band) {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2, wide = 6.2 + 1.6 * Math.cos(a), deep = 4.6 * Math.sin(a), tall = 24 + (k % 3) * 1.3, points = [];
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        points.push([Math.sign(c) * Math.abs(c) ** 0.6 * wide * (1 - 0.18 * Math.exp(-((s * tall) ** 2) / 90)), s * tall, deep + 1.2 * c]);
      }
      soft.add(loop(points, 1.35, 44, 5), (i) => (Math.floor(i / 6 + k * 3) % 7 < 2 ? fleck : main), x, y, z + 7);
    }
    soft.add(new THREE.CylinderGeometry(8.6, 8.6, 15, 20, 1, true).scale(1, 1, 0.82), (i, p) => (Math.abs(p.getY(i)) > 7 ? "#ffffff" : "#f6f1e4"), x, y, z + 7);
    soft.add(new THREE.CylinderGeometry(8.75, 8.75, 5, 20, 1, true).scale(1, 1, 0.82), band, x, y - 2, z + 7);
    soft.add(new THREE.CylinderGeometry(0.9, 0.9, 18, 8), "#6b6661", x, y + 24, z + 4, Math.PI / 2);
  }
  // A rope lying in a round heap
  function ropeHeap(soft, x, y, z, main, fleck) {
    for (let k = 0; k < 15; k++) {
      const up = Math.floor(k / 5), r = 9 + (k % 5) * 2.7 - up * 0.6, points = [];
      for (let i = 0; i < 12; i++) { const t = (i / 12) * 6.283; points.push([Math.cos(t) * r * 1.2 + Math.sin(k * 2.4), up * 2.5 + Math.sin(t * 2 + k) * 0.6, Math.sin(t) * r + Math.cos(k * 1.7)]); }
      soft.add(loop(points, 1.4, 40, 5), (i) => (Math.floor(i / 6 + k * 5) % 7 < 2 ? fleck : main), x, y + 1.5, z);
    }
  }
  // A harness: a padded belt, two leg loops, and loops for gear
  function harness(soft, x, y, z, main, trim) {
    const ring = (rx, ry, rz, n = 14) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 6.283; return [Math.cos(t) * rx, Math.sin(t) * ry, Math.sin(t) * rz]; });
    soft.add(loop(ring(15, 4.2, 8), 2.7, 40, 7).scale(1, 1.15, 1), main, x, y, z + 11);
    soft.add(loop(ring(15.3, 4.3, 8.5), 1.1, 40, 5).scale(1, 1.1, 1.1), trim, x, y + 0.4, z + 12);
    for (const s of [-1, 1]) {
      soft.add(loop(ring(7.4, 3.6, 5), 2.1, 28, 6).scale(1, 1.2, 1), main, x + s * 8.6, y - 21, z + 11, 0, 0, s * 0.18);
      soft.add(loop([[s * 3, -3, 5], [s * 3.6, -10, 7], [s * 6, -18, 5]], 0.9, 12, 5, false), trim, x, y, z + 11);
      soft.add(loop([[s * 13, -2, 3], [s * 14.5, -7, 5], [s * 9, -8, 8], [s * 7.5, -3, 8]], 0.6, 16, 5, false), trim, x, y, z + 11);
    }
    soft.add(loop(ring(2.2, 3.6, 0.5, 8), 0.9, 14, 5), "#e8443a", x, y - 6, z + 19);
    soft.add(new THREE.CylinderGeometry(0.9, 0.9, 16, 8), "#6b6661", x, y + 5, z + 3, Math.PI / 2);
  }
  // Two carabiners with a short sling between them
  function quickdraw(soft, hard, x, y, z, sling, metal) {
    const ring = [[0, 5.2, 0], [2.4, 4, 0], [2.7, 0, 0], [1.9, -4.4, 0], [0, -5.2, 0], [-2, -4.2, 0], [-2.3, 0, 0], [-2.2, 4, 0]];
    hard.add(loop(ring, 0.65, 26, 5), metal, x, y, z);
    hard.add(loop(ring, 0.65, 26, 5), metal, x, y - 21, z);
    soft.add(block(2.6, 13, 1.1), sling, x, y - 10.5, z);
  }
  // Crash pads, folded in two and standing on the top shelf
  function crashPad(soft, x, wide, high, front, stripe, side) {
    const y = BOARD.high + 10 + high / 2, z = ROOM_BACK + 26;
    soft.add(cushion(wide, high, 11, 3), side, x, y, z - 7);
    soft.add(cushion(wide, high, 11, 3), front, x, y, z + 5);
    if (stripe) soft.add(block(wide * 0.26, high - 5, 0.8), stripe, x + wide * 0.16, y, z + 10.8);
    for (const s of [-1, 1]) soft.add(block(4, 9, 24), "#2c2a2b", x + s * wide * 0.33, y + high / 2 - 3, z);
  }

  function gear() {
    const soft = pile(), hard = pile(), z = BOARD.z;
    [["#2f7fd6", "#f6f6f6", "#f4c22b"], ["#ec6a4d", "#ffe3b8", "#3a9b7a"], ["#43b05c", "#fff36b", "#e2527e"], ["#8a63c9", "#f3d3ff", "#40b7c9"]].forEach(([main, fleck, band], i) => {
      hangingRope(soft, -398 + i * 25, 206, z, main, fleck, band);
      hangingRope(soft, -398 + i * 25, 134, z, ...[["#f0b429", "#d9542b", "#2f7fd6"], ["#28a3a8", "#e7fbff", "#ef7f3b"], ["#d6457f", "#ffd6e6", "#ffffff"], ["#9bc53d", "#38571a", "#8a63c9"]][i]);
    });
    [["#e2452f", "#20252b"], ["#2a6fb8", "#f3a83b"], ["#2c2f36", "#7fd13b"], ["#7a4fb5", "#e9e3f7"], ["#1f8f7a", "#f6d04d"]].forEach(([main, trim], i) => harness(soft, 372 + i * 42, 226, z, main, trim));
    ["#e2452f", "#f4c22b", "#2f7fd6", "#43b05c", "#d6457f", "#8a63c9", "#ef7f3b"].forEach((sling, i) => quickdraw(soft, hard, -26 + i * 9, 236, z + 5, sling, i % 2 ? "#c9ced4" : "#f0a63a"));
    crashPad(soft, -372, 86, 74, "#1ea7c4", "#e8442f", "#222529");
    crashPad(soft, -466, 74, 62, "#d8e23a", "#2b2e34", "#3a3d42");
    crashPad(soft, 400, 88, 66, "#2b2e34", "#e2527e", "#1ea7c4");
    crashPad(soft, 496, 80, 76, "#ef7f3b", "#fff1d8", "#2b2e34");
    // Folded shirts and boxes on the counter
    ["#d6457f", "#28a3a8", "#f0b429", "#2f5fa8", "#ece7dc"].forEach((tone, i) => soft.add(cushion(34, 5, 26, 2.2), tone, -376 + (i % 2) * 1.5, 64.5 + i * 5, ROOM_BACK + 30));
    ["#43b05c", "#8a63c9", "#e2452f"].forEach((tone, i) => soft.add(cushion(34, 5, 26, 2.2), tone, -330 - (i % 2) * 1.5, 64.5 + i * 5, ROOM_BACK + 30));
    soft.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
    hard.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.55 }));
  }

  // The table at the front right, and the rail on the left
  const TABLE = { x: 330, z: -190, high: 72, wide: 190, deep: 84 };
  const RAIL = { from: V(-424, 0, -330), to: V(-280, 0, -222), high: 172 };
  function furniture() {
    const steel = pile(), white = pile(), soft = pile(), { x, z, high, wide, deep } = TABLE;
    white.add(block(wide, 6, deep), "#faf7f0", x, high - 3, z);
    steel.add(block(wide - 8, high - 6, deep - 10), "#4a4d52", x, (high - 6) / 2, z);
    steel.add(block(wide * 0.8, 5, 46), "#54575d", x - 10, 36, z + deep / 2 + 20);   // a bench to try shoes on
    steel.add(block(wide * 0.8, 34, 5), "#3e4146", x - 10, 17, z + deep / 2 + 38);
    ropeHeap(soft, x - 62, high, z + 8, "#8fd14a", "#eaffd0");
    ropeHeap(soft, x + 66, high, z + 10, "#f07a3c", "#ffe2c4");
    const long = RAIL.to.clone().sub(RAIL.from), turn = Math.atan2(-long.z, long.x), middle = RAIL.from.clone().add(RAIL.to).multiplyScalar(0.5);
    const pole = (px, py, pz, tall, tx = 0, ty = 0, tz = 0, thick = 1.7) => steel.add(new THREE.CylinderGeometry(thick, thick, tall, 10), "#3a3b3f", px, py, pz, tx, ty, tz);
    pole(middle.x, RAIL.high, middle.z, long.length() + 6, 0, turn, Math.PI / 2);
    for (const p of [RAIL.from, RAIL.to]) {
      pole(p.x, RAIL.high / 2 + 3, p.z, RAIL.high - 4);
      steel.add(block(4, 4, 58), "#3a3b3f", p.x, 5, p.z, 0, turn);
      for (const s of [-1, 1]) steel.add(new THREE.SphereGeometry(3.4, 10, 8), "#222326", p.x + Math.sin(turn) * 27 * s, 3.4, p.z + Math.cos(turn) * 27 * s);
    }
    steel.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.3 }));
    white.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    soft.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
  }

  function lights() {
    const dark = pile(), bright = pile();
    for (const z of [ROOM_BACK + 95, ROOM_BACK + 330]) {
      dark.add(block(1500, 3, 4), "#d8d4cc", 0, HIGH - 22, z);
      for (let x = -640; x <= 640; x += 116) {
        dark.add(new THREE.CylinderGeometry(5, 7, 17, 14), "#e9e6df", x, HIGH - 33, z - 3, -0.5);
        bright.add(new THREE.CircleGeometry(6, 16), "#fff6dc", x, HIGH - 41.5, z - 8, Math.PI / 2 + 0.05);
        bright.add(new THREE.CircleGeometry(6.2, 16), "#fff6dc", x, HIGH - 41.8, z + 1.8, Math.PI / 2 - 0.5);
      }
    }
    for (const x of [-190, 110, 410]) bright.add(block(150, 7, 22), "#ffffff", x, HIGH - 26, ROOM_BACK + 210);
    dark.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), false);
    const m = bright.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false);
    m.receiveShadow = false;
    // Round pools of light on the wall, one under every lamp
    const pool = picture(128, 128, (g) => {
      const s = g.createRadialGradient(64, 40, 4, 64, 56, 62);
      s.addColorStop(0, "rgba(255,240,205,.55)"); s.addColorStop(1, "rgba(255,240,205,0)");
      g.fillStyle = s; g.fillRect(0, 0, 128, 128);
    });
    const pools = pile();
    for (let x = -640; x <= 640; x += 116) pools.add(new THREE.PlaneGeometry(170, 230), "#ffffff", x, 232, ROOM_BACK + 7.5);
    const p = pools.mesh(new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), false);
    p.receiveShadow = false;
  }

  // ---------- Signs ----------

  function sign(x, y, z, wide, high, draw, turn = 0) {
    const map = picture(Math.round(wide * 5), Math.round(high * 5), draw);
    const m = new THREE.Mesh(block(wide, high, 2), [0, 1, 2, 3, 4, 5].map((k) => new THREE.MeshStandardMaterial(k === 4 ? { map, roughness: 0.8 } : { color: "#e9e2d4" })));
    m.position.set(x, y, z);
    m.rotation.y = turn;
    m.castShadow = m.receiveShadow = true;
    room.add(m);
    return map;
  }
  const letters = (g, text, x, y, size, colour, space = 0) => {
    g.font = `900 ${size}px "Lilita One", "Arial Black", Arial, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = colour;
    if (space && "letterSpacing" in g) g.letterSpacing = space + "px";
    g.fillText(text, x, y);
    if ("letterSpacing" in g) g.letterSpacing = "0px";
  };
  const peaks = (g, w, h, low, tall, colour) => {
    g.fillStyle = colour; g.beginPath(); g.moveTo(0, h);
    [[0, 0.3], [0.16, 0.72], [0.27, 0.45], [0.46, 1], [0.63, 0.5], [0.76, 0.78], [1, 0.25]].forEach(([x, y]) => g.lineTo(x * w, low - y * tall));
    g.lineTo(w, h); g.fill();
  };
  function signs() {
    for (const { name, from, to, back, ink, size, under } of BRANDS) {
      // They stand on the shelf, each above its own clothes
      sign((from + to) / 2, BOARD.high + (under ? 39 : 32), ROOM_BACK + 40, to - from - 4, under ? 58 : 44, (g, w, h) => {
        g.fillStyle = back;
        g.fillRect(0, 0, w, h);
        if (under) {
          peaks(g, w, h, h, h * 0.62, "#31463f");
          letters(g, name.toUpperCase(), w / 2, h * 0.42, size, ink, 4);
          letters(g, under, w / 2, h * 0.79, 50, "#fff6df", 16);
        } else if (name.includes(" ")) name.split(" ").forEach((word, i) => letters(g, word, w / 2, h * (0.31 + i * 0.4), size, ink, 2));
        else letters(g, name, w / 2, h * 0.53, size, ink);
      });
    }
  }
  // A big photo of one of the maps, like the posters in real shops
  function poster(name, x, y, z, wide, high, turn = 0) {
    const map = sign(x, y, z, wide, high, (g, w, h) => { g.fillStyle = "#7f8f86"; g.fillRect(0, 0, w, h); }, turn), image = new Image(), canvas = map.image;
    image.onload = () => {
      const g = canvas.getContext("2d"), size = Math.max(canvas.width / image.width, canvas.height / image.height);
      g.drawImage(image, (canvas.width - image.width * size) / 2, (canvas.height - image.height * size) / 2, image.width * size, image.height * size);
      map.needsUpdate = true;
    };
    image.src = MAP_PICTURES[name];
  }

  // ---------- What is for sale, cut out ----------

  function goods() {
    // name, x, y (the middle), z, how big, how far it is turned
    const list = [], put = (name, x, y, z, size, turn = 0) => list.push([name, x, y, z, size, turn]);
    for (const { from, to, pieces } of BRANDS) for (const [name, x, y, size] of pieces) put(name, (from + to) / 2 + x, y, BOARD.z + 6 + list.length * 0.05, size);
    SHOE_ROWS.forEach((y, row) => {
      for (let i = 0; i < 6; i++) put("shoes-" + (1 + ((i >> 1) + row * 3) % 4), 130 + i * 37 + (i % 2) * -6, y + 9.5, ROOM_BACK + (i % 2 ? 21 : 15), 33);
    });
    // Clothes without a brand hang further along
    ["hat-sand", "hat-blue", "hat-frog", "hat-fern", "hat-cap", "hat-fur"].forEach((name, i) => put(name, 376 + i * 37, 178, BOARD.z + 6, 33));
    ["girl top-mountain", "girl top-pink", "girl top-greens", "girl top-keep"].forEach((name, i) => put(name, 384 + i * 56, 128, BOARD.z + 6 + i * 0.1, 56));
    ["hat-star", "hat-teal", "hat-beanie", "hat-dragon"].forEach((name, i) => put(name, TABLE.x - 24 + i * 20, TABLE.high + 8.5, TABLE.z + 12 + (i % 2) * 9, 21));
    ["bag-frog", "bag-blue", "bag-poo", "bag-lime", "bag-2"].forEach((name, i) => put(name, TABLE.x - 34 + i * 22, TABLE.high + 13, TABLE.z - 22, 26));
    ["shoes-4", "shoes-2"].forEach((name, i) => put(name, TABLE.x - 58 + i * 34, 44.5, TABLE.z + TABLE.deep / 2 + 22, 32));
    const clothes = ["boy top-blue", "girl top-hoodie", "girl top-sun", "boy top-greens", "girl pants-leopard", "girl pants-snow-plum", "girl pants-mauve", "boy top-mountain", "girl top-lime", "girl pants-snow-sage", "girl pants-snow-teal", "boy top-keep"];
    clothes.forEach((name, i) => {
      const t = (i + 0.7) / clothes.length, size = name.includes("pants") ? 74 : 62;
      put(name, mix(RAIL.from.x, RAIL.to.x, t), RAIL.high - 9 - size / 2, mix(RAIL.from.z, RAIL.to.z, t), size, 0.62);
    });

    const names = [...new Set(list.map((p) => p[0]))].filter((n) => SHOP_PICTURES[n]), side = 8, cell = 192;
    const canvas = makeCanvas(side * cell, Math.ceil(names.length / side) * cell, () => {}), map = makeTexture(canvas), g = canvas.getContext("2d");
    let left = names.length;
    names.forEach((name, i) => {
      const image = new Image();
      image.onload = () => {
        g.drawImage(image, (i % side) * cell + 3, Math.floor(i / side) * cell + 3, cell - 6, cell - 6);
        if (--left === 0) { map.needsUpdate = true; cutouts.visible = true; }
      };
      image.src = SHOP_PICTURES[name];
    });
    const cut = pile(), rows = Math.ceil(names.length / side);
    for (const [name, x, y, z, size, turn] of list) {
      const i = names.indexOf(name);
      if (i < 0) continue;
      const p = new THREE.PlaneGeometry(size, size), uv = p.attributes.uv;
      for (let k = 0; k < 4; k++) uv.setXY(k, ((i % side) + uv.getX(k)) / side, 1 - (Math.floor(i / side) + 1 - uv.getY(k)) / rows);
      cut.add(p, "#ffffff", x, y, z, 0, turn);
    }
    const cutouts = cut.mesh(new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, color: "#f4efe6" }));
    cutouts.visible = false;
  }

  function build() {
    room = new THREE.Group();
    rig.add(room);
    floor();
    walls();
    gearWall();
    gear();
    furniture();
    lights();
    signs();
    poster("cliff", TABLE.x, 33, TABLE.z + TABLE.deep / 2 - 3, 100, 56);
    goods();
  }

  // Every frame, after the camera has moved. "open" is whether the shop is on the screen.
  return function update(open) {
    if (!open) { if (room) room.visible = false; return; }
    if (!room) build();
    room.visible = true;
    const { x, z } = flat(game.at);
    room.position.set(x, game.at.h, z);
    room.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
    // Nothing of the outside is in the shop
    for (const land of [forestLand, cliffLand, seaLand]) if (land) land.visible = false;
    beams.visible = motes.visible = false;
    for (const c of clouds) c.s.visible = false;
    for (const d of dust) d.s.visible = false;   // from a fall just before
    scene.fog.near = 1e5;
    scene.fog.far = 2e5;
    // Warm lamps from the front and above
    skyLight.color.set("#fff8ec");
    skyLight.groundColor.set("#b9a68c");
    skyLight.intensity = 1.9;
    sun.color.set("#fff0d6");
    sun.intensity = 2.3;
    room.updateMatrixWorld(true);
    for (const [light, spot] of [[sun, [-330, 640, 560]], [sun.target, [0, 90, -120]], [backLight, [420, 330, -330]], [backLight.target, [0, 100, 0]]]) {
      light.position.set(...spot).applyAxisAngle(UP, room.rotation.y).add(room.position);
    }
  };
})();
