// The chalk bag: it hangs on a strap around the climber's hips.
// You get the first one at chalk level 1, and a new one at every chalk level after that.
// Once you have a bag, the clothes shop also sells more designs.
//
// To add a design, add a line to BAGS. With "level" it comes with that chalk level, with "price" it is for sale.
// "draw" paints the cloth: g is the picture, w and h are its size, and the middle of it is what you see from behind.
// "parts" adds shapes to it, such as a cord or the legs of the frog.

const BAGS = [
  { id: "bag-none", name: "No chalk bag", price: 0, make: "none" },
  { id: "bag-1", name: "Turquoise", level: 1, draw: (g, w, h) => plain(g, w, h, "#14aac4", "#0c8ba6") },
  { id: "bag-2", name: "Sunset", level: 2, draw: (g, w, h) => plain(g, w, h, "#ffb13d", "#ee5a6f", "#7d3f98") },
  { id: "bag-3", name: "Snowy peaks", level: 3, draw: drawPeaks },
  { id: "bag-4", name: "Lightning", level: 4, draw: drawLightning },
  { id: "bag-5", name: "Gold", level: 5, shiny: true, draw: drawGold },
  // These seven are made from Stella's pictures
  { id: "bag-blue", name: "Blue", price: 180, rim: "#2a56cf", draw: drawBlue, parts: blueParts },
  { id: "bag-pink", name: "Gurth Bosses pink", price: 240, rim: "#93707a", strap: "#7d7679", draw: drawPink, parts: pinkParts },
  { id: "bag-lime", name: "Lime and grey", price: 240, rim: "#3a3b3e", draw: drawLime, parts: limeParts },
  { id: "bag-brown", name: "Brown and purple", price: 270, rim: "#e0222c", strap: "#c81e28", draw: drawBrown, parts: brownParts },
  { id: "bag-girthteryx", name: "Gurthteryx", price: 300, rim: "#94b0b6", draw: drawGurthteryx, parts: gurthteryxParts },
  { id: "bag-frog", name: "Frog", price: 10, gems: true, shape: "frog", fluffy: true, draw: drawFrog, parts: frogParts },
  { id: "bag-poo", name: "Happy poo", price: 10, gems: true, shape: "poo", fluffy: true, rim: "#7a4a2a", draw: drawPoo, parts: pooParts },
];
CLOTHES.push(...BAGS.map((b) => ({ slot: "bag", make: "bag", ...b })));

// ---------- Patterns ----------

function plain(g, w, h, ...colours) {
  const fade = g.createLinearGradient(0, 0, 0, h);
  colours.forEach((c, i) => fade.addColorStop(i / Math.max(1, colours.length - 1), c));
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
}
function fillShape(g, colour, points) {
  g.fillStyle = colour;
  g.beginPath();
  points.forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  g.fill();
}
function drawPeaks(g, w, h) {
  plain(g, w, h, "#5fb4e8", "#cfeaf8");
  for (const [x, top, wide, colour] of [[0.2, 0.42, 0.17, "#6d86ad"], [0.8, 0.4, 0.18, "#6d86ad"], [0.5, 0.22, 0.2, "#4a6390"], [0, 0.35, 0.17, "#4a6390"], [1, 0.35, 0.17, "#4a6390"]]) {
    const cx = x * w, ty = top * h, half = wide * w, at = (side, down) => [cx + side * half * down, ty + (h - ty) * down];
    fillShape(g, colour, [[cx, ty], at(1, 1), at(-1, 1)]);
    fillShape(g, "#ffffff", [[cx, ty], at(1, 0.3), at(0.45, 0.24), at(0.1, 0.36), at(-0.4, 0.24), at(-1, 0.32)]);
  }
}
function drawLightning(g, w, h) {
  plain(g, w, h, "#27336b", "#161d45");
  const bolt = [[0.1, -1], [-0.55, 0.12], [-0.08, 0.12], [-0.25, 1], [0.55, -0.22], [0.08, -0.22], [0.4, -1]];
  for (let i = 0; i < 6; i++) {
    const x = (i / 6) * w, y = h * (i % 2 ? 0.45 : 0.55), size = h * (i % 2 ? 0.27 : 0.36);
    for (const at of i ? [x] : [0, w]) fillShape(g, "#ffd43d", bolt.map(([a, b]) => [at + a * size * 0.75, y + b * size]));
  }
}
function drawGold(g, w, h) {
  plain(g, w, h, "#ffd966", "#e0a020", "#b97a10");
  for (let i = 0; i < 24; i++) {
    g.fillStyle = i % 2 ? "rgba(255, 246, 200, .28)" : "rgba(120, 70, 0, .12)";
    g.fillRect((i / 24) * w, 0, w / 24, h);
  }
}

// For the patterns below: x goes from -18 to 18 around the bag with 0 in the middle, and y from 0 at the rim to about 12
// at the bottom. That is as wide as it is high, so nothing gets stretched.
function measured(g, w, h) {
  g.translate(w / 2, 0);
  g.scale(w / 36, h / 15.8);
  g.lineCap = g.lineJoin = "round";
}
function drawLine(g, colour, width, points) {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y]) => g.lineTo(x, y));
  g.stroke();
}
function words(g, colour, size, list) {
  g.fillStyle = g.strokeStyle = colour;
  g.textAlign = "center";
  g.lineWidth = 0.12;
  // Letters are drawn big and made smaller, because browsers do not like tiny letters
  for (const [word, x, y, wide] of list) {
    g.save();
    g.translate(x, y);
    g.scale(size / 100, size / 100);
    g.font = "900 100px 'Arial Black', 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
    g.fillText(word, 0, 0, (wide * 100) / size);
    g.restore();
  }
}
function fluff(g, w, h, dark, light) {
  const r = makeRandom(6);
  for (let i = 0; i < 9000; i++) {
    g.strokeStyle = r() < 0.5 ? dark : light;
    g.lineWidth = 2;
    const x = r() * w, y = r() * h, a = r() * 6;
    g.beginPath(); g.arc(x, y, 3 + r() * 4, a, a + 2.5); g.stroke();
  }
}

function drawBlue(g, w, h) {
  plain(g, w, h, "#2c5be0", "#2350cc");
  measured(g, w, h);
  drawLine(g, "#1b3f9f", 0.12, [[-18, 1.5], [18, 1.5]]);
}
function drawPink(g, w, h) {
  plain(g, w, h, "#e0adc4", "#d59bb6");
  measured(g, w, h);
  for (const [x, y, dx, dy, wide] of [[-9, 13, 9, -10, 1.5], [-1, 14, 10, -7, 1.1], [-14, 3, 9, 9, 1.2], [7, 1, 8, 10, 1.4], [3, 2, -7, 9, 0.8], [-17, 12, 6, -9, 1]]) drawLine(g, "rgba(255, 235, 245, .3)", wide, [[x, y], [x + dx, y + dy]]);
  words(g, "#ffffff", 2.35, [["GURTH", 0, 5, 7.4], ["BOSSES", 0, 7.6, 7.8]]);
}
function drawLime(g, w, h) {
  plain(g, w, h, "#e4ef3f", "#dbe637");
  measured(g, w, h);
  // The grey pocket, with a zip
  fillShape(g, "#4b4c50", [[-0.6, 2.6], [18, 4.6], [18, 16], [-0.6, 16]]);
  drawLine(g, "#1b1b1e", 0.55, [[-0.6, 2.6], [9, 3.65]]);
  drawLine(g, "#8b8d92", 0.12, [[-0.4, 2.62], [9, 3.65]]);
  drawLine(g, "#b9c22c", 0.1, [[-0.8, 0], [-0.8, 16]]);
  // A mountain made of lines
  for (let i = 0; i < 9; i++) drawLine(g, "#2f3032", 0.1, [[-8.5 + i * 0.32, 5.4 + i * 0.75], [-7.4 + i * 0.12, 7.6 + i * 0.6], [-6.6, 9 + i * 0.45], [-5.2 - i * 0.12, 12.4], [-4.4 - i * 0.2, 15]]);
}
function drawBrown(g, w, h) {
  plain(g, w, h, "#70411f", "#63371a");
  measured(g, w, h);
  fillShape(g, "#8d2c9b", [[-18, 5.6], [-9, 5.6], [9, 2], [18, 2], [18, 4.4], [9, 4.4], [6, 4.6], [-6, 7.6], [-9, 7.9], [-18, 7.9]]);
  g.fillStyle = "#17171a";
  g.beginPath(); g.roundRect(-3.1, 8.6, 6.2, 2.8, 0.4); g.fill();
  drawLine(g, "#f2efe8", 0.13, [[-2.75, 8.95], [2.75, 8.95], [2.75, 11.05], [-2.75, 11.05], [-2.75, 8.95]]);
  words(g, "#f2efe8", 0.95, [["GURTH", 0, 9.93, 3.6], ["BOSS", 0, 10.85, 3.6]]);
}
function drawGurthteryx(g, w, h) {
  plain(g, w, h, "#9cbac0", "#8eacb3");   // pale blue sides, and an olive front that is narrow in the middle
  measured(g, w, h);
  fillShape(g, "#57503c", [[-5.6, 0], [5.6, 0], [3.9, 7.4], [6.2, 16], [-6.2, 16], [-3.9, 7.4]]);
  words(g, "#ffffff", 1.35, [["GURTHTERYX", 0, 6.6, 7.4]]);
}
function drawPoo(g, w, h) {
  plain(g, w, h, "#8a5632", "#7c4a29");
  fluff(g, w, h, "rgba(60, 30, 12, .3)", "rgba(200, 140, 95, .28)");
  measured(g, w, h);
  g.fillStyle = "#1d120b";
  for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 1.15, 4.75, 0.33, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = "#1d120b";
  g.lineWidth = 0.3;
  g.beginPath(); g.arc(0, 4.85, 1, 0.35, Math.PI - 0.35); g.stroke();
}
function drawFrog(g, w, h) {
  plain(g, w, h, "#6fae35", "#66a530", "#82bb48");
  fluff(g, w, h, "rgba(35, 80, 10, .22)", "rgba(190, 230, 120, .25)");
  measured(g, w, h);
  g.strokeStyle = "#1c2a10";
  g.lineWidth = 0.28;
  g.beginPath(); g.moveTo(-4.6, 5.3); g.quadraticCurveTo(-2, 3.9, 0, 4.1); g.quadraticCurveTo(2, 3.9, 4.6, 5.3); g.stroke();   // a grumpy mouth
  g.fillStyle = "#1c2a10";
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.6, 2.9, 0.22, 0.14, s * 0.5, 0, Math.PI * 2); g.fill(); }
}

// ---------- Cords, loops, legs and eyes ----------
// "add" puts a shape on the bag: x to the right, y up from the rim (down is minus), z out from her back.

const PART = {
  ball: new THREE.SphereGeometry(1, 20, 14),
  tube: (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), 24, r, 7),
};
// The strap loops that stick up from the rim, on her side of the bag
function loops(add, colour, high = 1.8) {
  for (const s of [-1, 1]) {
    const m = add(new THREE.TorusGeometry(1, 0.22, 8, 20, Math.PI), colour, [s * 2.7, 1.6, -4.3], [1.1, high, 2.6]);
    m.rotation.y = Math.PI / 2 - s * 0.45;
  }
}
function toggle(add, x, y, z) {
  add(PART.ball, "#1a1a1d", [x, y, z], [0.75, 0.95, 0.6]);
}
function blueParts(add) {
  loops(add, "#1b1b1f");
  toggle(add, -0.2, -3.6, 5.5);
  add(PART.tube([[-0.2, -4, 5.6], [0.9, -5.5, 5.5], [2.6, -8, 4.9], [3.3, -10.5, 4.4], [3.4, -12.4, 4.4]], 0.16), "#5f8af5");
  add(PART.ball, "#1a1a1d", [3.4, -12, 4.5], [0.42, 1.1, 0.42]);
}
function pinkParts(add) {
  loops(add, "#8b8487");
  toggle(add, 5.5, -3.4, 1.8);
  add(PART.tube([[5.7, -3.6, 1.8], [6.7, -4.6, 2.2], [6.8, -7, 2.4], [6.4, -9.6, 2.8]], 0.17), "#a49da0");
}
function limeParts(add) {
  loops(add, "#2c2c30", 3.4);
  add(new THREE.BoxGeometry(0.55, 1.7, 0.25), "#17171a", [0.7, -4.6, 5.35]);
}
function brownParts(add) {
  loops(add, "#c81e28");
  toggle(add, 0, -2.4, 5.5);
  add(PART.tube([[-0.2, -2.8, 5.5], [-1.4, -5.4, 5.6], [-1.1, -7.6, 5.6], [0, -8.2, 5.7], [1.1, -7.6, 5.6], [1.4, -5.4, 5.6], [0.2, -2.8, 5.5]], 0.17), "#8fc3dc");
}
function gurthteryxParts(add) {
  loops(add, "#1b1b1f");
  add(PART.tube([[-5.6, 0.4, 2.2], [-6.8, -2.5, 2.8], [-7, -6, 3], [-6.4, -9.8, 3.2]], 0.15), "#1a1a1d");
  add(PART.ball, "#1a1a1d", [-6.7, -7.6, 3.1], [0.45, 0.8, 0.45]);
}
function pooParts(add) {
  for (const s of [-1, 1]) {
    add(PART.tube([[s * 4.9, 0, 1.6], [s * 7, -0.8, 2.6], [s * 7.8, -4, 3], [s * 7.7, -7.6, 3.2]], 0.24), "#8a5a2c");
    add(PART.ball, "#a06b38", [s * 7.7, -7.8, 3.2], [0.5, 0.65, 0.5]);
  }
}
function frogParts(add) {
  const green = "#71b037", light = "#7fbc45";
  loops(add, "#1b1b1f");
  for (const s of [-1, 1]) {
    add(PART.ball, light, [s * 3, -0.2, 5], [1.75, 1.6, 1.5]);   // the bumps with the eyes
    add(PART.ball, "#0d0d0f", [s * 3.3, 0, 6.1], [0.72, 0.78, 0.6], 0.15);
    add(PART.ball, "#ffffff", [s * 3.3 - 0.2, 0.32, 6.62], [0.17, 0.17, 0.1], 0.3);
    const arm = add(PART.ball, green, [s * 7, -5.6, 3.4], [1.5, 2.6, 1.6]);
    arm.rotation.z = s * 0.7;
    const leg = add(PART.ball, green, [s * 5.4, -12, 4.2], [2.9, 1.6, 1.9]);
    leg.rotation.z = -s * 0.35;
    add(PART.ball, light, [s * 7.2, -12.9, 5.2], [1.7, 1.25, 1.5]);
  }
}

// ---------- The bag ----------

const chalkBag = (() => {
  // From the middle of the bottom, up the outside, over the rim, and in to the chalk: how wide, how high,
  // and where that is in the picture (0 to 0.7 is the cloth, then the rim, then the inside)
  const RIM = [
    [5.95, -0.9, 0.705], [6.25, -0.2, 0.74], [6.3, 1, 0.79], [6.1, 2.1, 0.84], [5.6, 2.5, 0.87], [5.15, 2.1, 0.9], [4.95, 0.8, 0.93], [4.8, -0.4, 0.945],
    [4.7, -0.5, 0.96], [3.2, 0.1, 0.975], [0, 0.6, 1],
  ];
  const CLOTH = {
    bag: [[0, -15], [2.6, -15.1], [4.2, -14.8], [5.1, -14], [5.5, -12.6], [5.65, -10], [5.7, -7], [5.65, -4], [5.6, -1.6], [5.65, -1]],
    frog: [[0, -14], [3, -14], [5.2, -13.2], [6.7, -11.4], [7.4, -9], [7.5, -6.6], [7.1, -4.2], [6.4, -2.2], [5.9, -1.4], [5.7, -1]],
    poo: [[0, -14], [4, -14.1], [6.8, -13.4], [8, -11.8], [8, -10.2], [7, -8.9], [6.1, -8.5], [6.9, -8], [7.2, -6.8], [6.8, -5.6], [5.7, -4.9], [5.3, -4.6], [5.9, -3.6], [5.8, -2.2], [5.5, -1]],
  };
  const shapes = {};
  function shapeOf(kind) {
    if (shapes[kind]) return shapes[kind];
    const cloth = CLOTH[kind];
    // The picture is laid along the outside, so that it is not stretched where the bag bulges
    let long = 0;
    const way = cloth.map((q, i) => (long += i ? Math.hypot(q[0] - cloth[i - 1][0], q[1] - cloth[i - 1][1]) * (q[1] < -13.5 ? 0.4 : 1) : 0));
    const outline = [...cloth.map(([r, y], i) => [r, y, (way[i] / long) * 0.695]), ...RIM], n = outline.length;
    const shape = new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), 48, Math.PI), p = shape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), low = clamp((-1 - y) / 4, 0, 1) * Math.min(1, Math.hypot(x, z) / 4);
      const fold = 1 + low * (0.035 * Math.sin(a * 5 + y * 0.5) + 0.02 * Math.sin(a * 9 - y * 0.8));   // soft cloth is never quite round
      p.setXYZ(i, x * fold * SIZE, y * SIZE, z * fold * 0.9 * SIZE);
      shape.attributes.uv.setY(i, outline[i % n][2]);
    }
    shape.computeVertexNormals();
    // The first and the last side are the same place, so they get the same light
    const normal = shape.attributes.normal, last = p.count - n;
    for (let j = 0; j < n; j++) {
      const v = V().fromBufferAttribute(normal, j).add(V().fromBufferAttribute(normal, last + j)).normalize();
      normal.setXYZ(j, v.x, v.y, v.z);
      normal.setXYZ(last + j, v.x, v.y, v.z);
    }
    return (shapes[kind] = shape);
  }

  function picture({ draw, fluffy, rim = "#17171a" }) {
    return makeTexture(makeCanvas(1536, 1024, (g, w, h) => {
      const cloth = h * 0.7, top = h - cloth;
      g.save();
      g.translate(0, top);
      g.beginPath();
      g.rect(0, 0, w, cloth);
      g.clip();
      g.save();
      draw(g, w, cloth);
      g.restore();
      // The small diamonds woven into the cloth
      g.lineWidth = 1.5;
      if (!fluffy) for (const [slope, colour] of [[1, "rgba(255, 255, 255, .13)"], [-1, "rgba(0, 0, 0, .1)"]]) {
        g.strokeStyle = colour;
        for (let x = -w; x < w * 2; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + slope * cloth * 0.6, cloth); g.stroke(); }
      }
      g.restore();
      g.fillStyle = "#17171a";
      g.fillRect(0, 0, w, top + 2);
      g.fillStyle = rim;
      g.fillRect(0, h * 0.11, w, top - h * 0.11 + 2);
      // The rim is a little fluffy
      const r = makeRandom(3);
      for (let i = 0; i < 6000; i++) { g.fillStyle = r() < 0.5 ? "rgba(255, 255, 255, .07)" : "rgba(0, 0, 0, .16)"; g.fillRect(r() * w, r() * top, 4, 4); }
      g.fillStyle = "#f7f7f4";   // chalk
      g.fillRect(0, 0, w, h * 0.045);
    }));
  }

  const made = {};
  function make(item) {
    if (made[item.id]) return made[item.id];
    const group = (made[item.id] = new THREE.Group());
    if (item.make === "none") return group;
    const add = (shape, material, scale) => {
      const m = new THREE.Mesh(shape, material);
      m.scale.copy(scale);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      return m;
    };
    add(shapeOf(item.shape || "bag"), new THREE.MeshStandardMaterial({ map: picture(item), roughness: item.shiny ? 0.35 : item.fluffy ? 1 : 0.62, metalness: item.shiny ? 0.35 : 0 }), V(1, 1, 1));
    if (item.parts) item.parts((shape, color, [x, y, z] = [0, 0, 0], scale = [1, 1, 1], roughness = 0.8) => {
      const m = add(shape, new THREE.MeshStandardMaterial({ color, roughness }), V(...scale).multiplyScalar(SIZE));
      m.position.set(x, y, z).multiplyScalar(SIZE);
      return m;
    });
    return group;
  }

  // The strap follows the hips, over whatever she wears
  const SIDES_OF_STRAP = 56;
  const strap = new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ color: "#1b1b1f", roughness: 0.8, side: THREE.DoubleSide }));
  strap.castShadow = strap.receiveShadow = true;
  const holder = new THREE.Group(), swing = new THREE.Group();
  holder.add(strap, swing);
  holder.visible = false;
  model.bones.hips.add(holder);
  holder.position.set(0, 36 * SIZE, 0);

  function fitStrap() {
    const HEIGHT = WAIST[model.worn.pants.userData.waist].strap;
    const far = new Array(SIDES_OF_STRAP).fill(0);
    let back = 0;
    const look = (list, scale) => {
      for (let i = 0; i < list.length; i += 3) {
        const x = list[i] / scale, y = list[i + 1] / scale, z = list[i + 2] / scale;
        if (y > HEIGHT + 2 || y < -53 || Math.abs(x) > 28) continue;
        if (Math.abs(x) < 6) back = Math.max(back, z);
        if (y < HEIGHT - 2) continue;
        const k = Math.round(((Math.atan2(x, z) / Math.PI / 2 + 1) % 1) * SIDES_OF_STRAP) % SIDES_OF_STRAP;
        far[k] = Math.max(far[k], Math.hypot(x, z));
      }
    };
    look(model.shape.at, 1);
    for (const slot of ["top", "pants"]) if (model.worn[slot] && model.worn[slot].geometry) look(model.worn[slot].geometry.attributes.position.array, SIZE);
    const near = (list, pick) => list.map((_, k) => pick([-2, -1, 0, 1, 2].map((d) => list[(k + d + SIDES_OF_STRAP) % SIDES_OF_STRAP])));
    const around = near(near(far, (v) => Math.max(...v)), (v) => v.reduce((a, b) => a + b) / v.length);

    const at = [], index = [];
    const ring = (n, spot, closed) => {
      const first = at.length / 3;
      for (let k = 0; k < n; k++) at.push(...spot(k).flat().map((v) => v * SIZE));
      for (let k = 0; k < (closed ? n : n - 1); k++) for (let c = 0; c < 4; c++) {
        const a = first + k * 4 + c, b = first + k * 4 + (c + 1) % 4, d = first + ((k + 1) % n) * 4;
        index.push(a, b, d + c, b, d + (c + 1) % 4, d + c);
      }
    };
    ring(SIDES_OF_STRAP, (k) => {
      const a = (k / SIDES_OF_STRAP) * Math.PI * 2, r = around[k], x = Math.sin(a), z = Math.cos(a);
      return [[r - 0.4, 0.9], [r + 0.55, 0.9], [r + 0.55, -0.9], [r - 0.4, -0.9]].map(([d, y]) => [x * d, HEIGHT + y, z * d]);
    }, true);
    // Two loops from the strap to the rim of the bag
    const belt = around[0], out = Math.max(back, belt) + 5.7;
    for (const s of [-1, 1]) {
      const from = [s * 7.4, HEIGHT, Math.sqrt(Math.max(1, around[s > 0 ? 2 : SIDES_OF_STRAP - 2] ** 2 - 55)) + 0.3], to = [s * 5.8, HEIGHT + 0.4, out - 1.5];
      ring(2, (k) => { const p = k ? to : from; return [[-0.3, 0.8], [0.3, 0.8], [0.3, -0.8], [-0.3, -0.8]].map(([d, y]) => [p[0] + d, p[1] + y, p[2]]); }, false);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setIndex(index);
    if (strap.geometry) strap.geometry.dispose();
    strap.geometry = g.toNonIndexed();
    strap.geometry.computeVertexNormals();
    g.dispose();
    swing.position.set(0, (HEIGHT + 1.5) * SIZE, (out - 5) * SIZE);
    bagSpot.set(0, -1.5 * SIZE, 5 * SIZE);
  }
  const bagSpot = V();

  let bag = null, fits = "";
  function wear(id) {
    const item = clothesById(id);
    const on = Boolean(item) && item.slot === "bag" && item.make !== "none";
    if (bag) swing.remove(bag);
    bag = null;
    holder.visible = on;
    if (!on) return;
    const key = [model.shape.key, ...["top", "pants"].map((s) => model.worn[s] && model.worn[s].uuid)].join();
    if (key !== fits) { fitStrap(); fits = key; }
    bag = make(item);
    bag.position.copy(bagSpot);
    bag.position.z += { frog: 1.9, poo: 2.3 }[item.shape] * SIZE || 0;   // these are fatter, so they hang further out
    strap.scale.x = item.slim || 1;   // for a character with narrow hips
    strap.material.color.set(item.strap || "#1b1b1f");
    swing.add(bag);
  }

  // The bag swings a little: to the side when she moves sideways, and up when she drops. It never goes into her back.
  const was = V(), side = { a: 0, v: 0 }, out = { a: 0, v: 0 };
  function update(step) {
    const p = model.bones.hips.position;
    if (!step || !holder.visible) { was.copy(p); return; }
    const vx = clamp((p.x - was.x) / step, -400, 400), vy = clamp((p.y - was.y) / step, -500, 500);
    was.copy(p);
    for (const [w, to] of [[side, clamp(-vx * 0.0024, -0.6, 0.6)], [out, clamp(-vy * 0.0018, 0, 0.7)]]) {
      w.v += ((to - w.a) * 90 - w.v * 9) * step;
      w.a += w.v * step;
    }
    if (out.a < 0) { out.a = 0; out.v = Math.max(0, out.v); }
    swing.rotation.set(-out.a, 0, side.a);
  }
  return { make, wear, update };
})();

// Which bags are yours: the ones from your chalk levels, and the ones you bought
const hasBag = () => bigLevel("chalk") > 0;
const ownsItem = (item) => (item.level ? bigLevel("chalk") >= item.level : save.owned.includes(item.id) || !item.price);

{
  const before = drawClimberModel;
  let time = 0;
  drawClimberModel = () => {
    before();
    chalkBag.update(clamp(view.time - time, 0, 0.05));
    time = view.time;
  };
}
