// Hats that are made of several pieces, and the flower. The beanies are in clothes.js.
//
// Measurements are those of the beanies: the middle of the head is at 0, 33.2, 1.2, the head is about 11 wide to each side,
// y is up and -z is the front. bodies.js makes every hat fit every head.

// A grid of spots as one shape. at(u, v) gives a spot, and u and v go from 0 to 1.
// round: the last column is the first one again. colour(u, v) gives [red, green, blue].
function sheetShape(across, down, at, { round = false, colour, flip = false } = {}) {
  const pos = [], uv = [], tones = [], index = [];
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const u = i / across, v = j / down;
    pos.push(...at(u, v));
    uv.push(u, 1 - v);
    if (colour) tones.push(...colour(u, v));
    if (i < across && j < down) {
      const a = j * (across + 1) + i, b = a + across + 1;
      index.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (colour) g.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (round) {
    // No line where the ends meet
    const n = g.attributes.normal, a = V(), b = V();
    for (let j = 0; j <= down; j++) {
      const p = j * (across + 1), q = p + across;
      a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize();
      n.setXYZ(p, a.x, a.y, a.z); n.setXYZ(q, a.x, a.y, a.z);
    }
  }
  return g;
}
const hatPiece = (group, shape, material) => {
  const m = new THREE.Mesh(shape, material);
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  return m;
};
const ropeAlong = (points, wide, steps = 48) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), steps, wide, 7);

// How far the skin of the head is from its middle, in a direction. It is measured in the measurements of hats.
const HOOD_MIDDLE = [0, 29, 1];
function headReach(body) {
  if (body.reach) return body.reach;
  const { scale, move } = measureHead(body).hat, spots = [];
  for (let i = 0; i < SPOTS; i++) {
    if (onHead[i] < 0.35) continue;
    const p = [0, 1, 2].map((k) => (body.at[i * 3 + k] - move[k]) / scale[k] - HOOD_MIDDLE[k]), far = Math.hypot(...p);
    spots.push([p[0] / far, p[1] / far, p[2] / far, far]);
  }
  return (body.reach = (x, y, z, wide = 0.985) => {
    let most = 0;
    for (const [a, b, c, far] of spots) if (a * x + b * y + c * z > wide && far > most) most = far;
    return most || 11;
  });
}

// ---------- Bucket hats ----------

// How far the hat is from the middle of the head where the brim starts. Hair under a hat is pressed to about 10.7
// (see underHat in clothes.js), so the hat lies on it all around, without a gap.
const BUCKET_ROUND = 11.5, BUCKET_ARCH = 1.75;

// The cloth: washed cotton with rows of stitches around the brim. From top to bottom it is the crown, the side and the brim.
function drawBucket(g, w, h, { color, dark, light, band }) {
  const rnd = makeRandom(31), row = (y) => y * h;
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {   // washed out here and there
    const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 80, soft = g.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, (rnd() < 0.5 ? dark : light) + "2c"); soft.addColorStop(1, color + "00");
    g.fillStyle = soft;
    for (const at of [0, w, -w]) if (x + at > -r && x + at < w + r) { g.save(); g.translate(at, 0); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  }
  g.lineWidth = 1;
  for (let x = -h; x < w; x += 5) { g.strokeStyle = (x / 5) % 2 ? dark + "20" : light + "20"; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); }
  const seam = (points, wide = 4) => {
    const path = () => { g.beginPath(); points.forEach(([x, y]) => g.lineTo(x * w, row(y))); g.stroke(); };
    g.strokeStyle = dark + "b0"; g.lineWidth = wide; path();
    g.strokeStyle = light + "a0"; g.lineWidth = 2; g.setLineDash([9, 5]); g.save(); g.translate(0, 7); path(); g.restore(); g.setLineDash([]);
  };
  const around = (y) => [[0, y], [1, y]];
  seam(around(0.262), 6);
  for (const x of [0.25, 0.75]) seam([[x, 0.27], [x + 0.003, 0.6], [x, 1]], 4);
  if (band) {
    g.fillStyle = band;
    g.fillRect(0, row(0.5), w, row(0.085));
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? "#15191f50" : "#8b96a350"; g.fillRect(rnd() * w, row(0.5 + rnd() * 0.083), 3 + rnd() * 12, 2); }
    for (const y of [0.5, 0.585]) { g.fillStyle = light; g.fillRect(0, row(y) - 5, w, 8); g.fillStyle = dark; g.fillRect(0, row(y) + 3, w, 3); }
    // Loops over the band
    for (const x of [0.08, 0.4, 0.6, 0.92]) {
      g.fillStyle = dark; g.fillRect(x * w - 19, row(0.485), 38, row(0.12));
      g.fillStyle = color; g.fillRect(x * w - 16, row(0.482), 32, row(0.12));
      g.strokeStyle = light; g.lineWidth = 2; g.setLineDash([7, 4]); g.strokeRect(x * w - 11, row(0.488), 22, row(0.108)); g.setLineDash([]);
    }
  } else {
    seam(around(0.52), 5);
    seam(Array.from({ length: 41 }, (_, i) => [0.3 + i * 0.01, 0.5 - 0.1 * Math.sin((i / 40) * Math.PI)]), 4);   // a curved panel in front
  }
  seam(around(0.612), 8);
  for (let y = 0.645; y < 0.985; y += 0.034) seam(around(y), 3);
  // Eyelets to let air in
  for (const x of [0.2, 0.3, 0.7, 0.8]) {
    for (const [r, c] of [[13, dark], [10, band ? "#4c4a45" : light], [5, "#15130f"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(x * w, row(0.4), r * 0.8, r, 0, 0, 7); g.fill(); }
  }
}

// ---------- The cap ----------

// The edge of the cap: just above the eyebrows, and almost level from there to the back of the head
const capEdge = (z) => 33.7 - z * 0.02;
// It stands close to the head and is 11.2 high. The back opens above a strap: "wide" to each side (as an angle) and "high".
const CAP_SHAPE = { round: 11.8, high: 11.2, wide: 0.52, open: 6.2, strap: 1.6, visor: 1.12, reach: 9.4 };
// A ponytail comes out through the opening, above the strap. TAIL_IN_CAP is where it is tied then. In the opening it is
// pressed together a little, and below that it hangs outside the strap.
const TAIL_IN_CAP = [0, 37.4, 13.7];
function throughCap(p) {
  const up = p[1] - TAIL_IN_CAP[1];
  p[1] = TAIL_IN_CAP[1] + up * mix(0.7, 1, smooth((p[2] - 13) / 2.5));
  p[2] += 0.9 * smooth((-up - 1) / 2);
}

// Big glasses push the visor up. The cap turns around the strap, by this angle
const CAP_TIPPED = { goggles: 0.2, alien: 0.29 }, CAP_TURNS = [0, 33.7, 12];
function tipCap(cap, glasses) {
  const [, y, z] = CAP_TURNS, a = CAP_TIPPED[glasses] || 0, c = Math.cos(a), s = Math.sin(a);
  cap.rotation.x = a;
  cap.position.set(0, y - y * c + z * s, z - y * s - z * c).multiplyScalar(SIZE);
}

// The panels: one goes from the front over the top to the back, with one on each side, and a strip above the visor.
// CAP_TOP is how far the side seams are from the middle, for a height above the edge. CAP_FRONT is how high the strip is.
const CAP_TOP = (up) => mix(8.8, 6.7, smooth(up / 9)), CAP_FRONT = 5.4;

// Soft fleece: small tufts, light and dark
function drawFleece(g, w, h, color) {
  const rnd = makeRandom(23);
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 55; i++) {
    g.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.075)";
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.5 + rnd() * 3.5, 1.5 + rnd() * 3.5, rnd() * 3, 0, 7); g.fill();
  }
}
// Smooth, tightly woven nylon
function drawNylon(g, w, h, color) {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 4) { g.fillStyle = (x / 4) % 2 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.045)"; g.fillRect(x, 0, 2, h); }
  for (let y = 0; y < h; y += 4) { g.fillStyle = "rgba(0,0,0,.05)"; g.fillRect(0, y, w, 1.5); }
}
// The cloth of the crown. From left to right it goes around the head, with the front in the middle, and from top to bottom
// from the middle of the top to the edge. crownAt(a, t) gives the spot on the cap.
function drawCapCloth(g, w, h, { top, sides, front, letters }, crownAt) {
  const X = (a) => (a / (Math.PI * 2) + 0.5) * w, HALF = Math.PI / 2;
  const search = (lo, hi, low) => { for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (low(m)) lo = m; else hi = m; } return lo; };
  const height = (a, t) => { const p = crownAt(a, t); return p[1] - capEdge(p[2]); }, level = (a, up) => search(0, 1, (t) => height(a, t) > up);
  const past = (a, t) => Math.abs(crownAt(a, t)[0]) > CAP_TOP(height(a, t));   // on a side panel
  const start = search(0, 1, (t) => !past(HALF, t)) + 0.0005, rows = Array.from({ length: 49 }, (_, i) => mix(start, 1, (i / 48) ** 2));
  // The seam of the right side panel, from the visor up over the ear and down to the strap
  const seam = [...rows.map((t) => [search(0, HALF, (a) => !past(a, t)), t]).reverse(), ...rows.map((t) => [search(HALF, Math.PI, (a) => past(a, t)), t])];
  const corner = seam[0][0], strip = Array.from({ length: 41 }, (_, i) => { const a = mix(-HALF, HALF, i / 40); return [a, level(a, CAP_FRONT)]; });
  const line = (points, { down = 0, style = "rgba(0,0,0,.34)", wide = 5, dash = [] } = {}) => {
    g.strokeStyle = style; g.lineWidth = wide; g.setLineDash(dash); g.beginPath();
    for (const [a, t] of points) g.lineTo(X(a), t * h + down);
    g.stroke(); g.setLineDash([]);
  };
  const stitches = { style: "rgba(255,255,255,.3)", wide: 2.5, dash: [9, 5] }, mirror = (points) => points.map(([a, t]) => [-a, t]);

  drawFleece(g, w, h, top);
  for (const x of [-13, 0, 13]) for (const a of [0, Math.PI, -Math.PI]) line([[a + (x / w) * 6.28, 0.12], [a + (x / w) * 6.28, 1]], { wide: x ? 2.5 : 5, style: x ? "rgba(0,0,0,.24)" : undefined });
  // The strip, which the side panels cover at its ends
  const inside = strip.filter(([a, t]) => Math.abs(a) < HALF * 0.9 && !past(a, t));
  g.save();
  g.beginPath();
  for (const [a, t] of [[-corner - 0.1, 1.01], ...inside, [corner + 0.1, 1.01]]) g.lineTo(X(a), t * h);
  g.clip();
  drawNylon(g, w, h, front);
  g.restore();
  line(inside); line(inside, { down: 11, ...stitches });
  // Our own words, small and dark, beside the middle
  if (letters) {
    const at = 0.4, up = 2.35, unit = (level(at, up - 1) - level(at, up + 1)) * h / 2;
    g.save();
    g.translate(X(at), level(at, up) * h);
    g.scale(w / (Math.PI * 2 * CAP_SHAPE.round), unit);
    g.fillStyle = letters; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 1.7px 'Lilita One', 'Arial Black', sans-serif";
    g.fillText("GURTH", 0, -0.8, 4.8);
    g.fillText("BOSSES", 0, 0.85, 4.8);
    g.restore();
  }
  for (const points of [seam, mirror(seam)]) {
    g.save();
    g.beginPath();
    for (const [a, t] of points) g.lineTo(X(a), t * h * (t === 1 ? 1.01 : 1));
    g.clip();
    drawFleece(g, w, h, sides);
    g.restore();
    line(points);
    // Two sewn holes on each side, to let air in
    for (const a of [1.15, 1.6]) for (const [r, c] of [[13, "rgba(0,0,0,.4)"], [10, sides], [5.5, "#1b1c1c"]]) {
      g.fillStyle = c; g.beginPath(); g.ellipse(X(Math.sign(points[0][0]) * a), level(a, 4.7) * h, r, r * 1.15, 0, 0, 7); g.fill();
    }
  }
}
// The visor from above: rows of stitches that follow its edge
function drawVisor(g, w, h, color) {
  drawNylon(g, w, h, color);
  g.strokeStyle = "rgba(0,0,0,.42)"; g.lineWidth = 2.5; g.setLineDash([10, 5]);
  for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(0, h * (1 - i * 0.11)); g.lineTo(w, h * (1 - i * 0.11)); g.stroke(); }
  g.setLineDash([]);
}

// ---------- The fur hat ----------

const furNoise = (x, y, z) => Math.sin(x * 0.55 + Math.sin(y * 0.7 + 1) * 1.6) * Math.sin(y * 0.62 + z * 0.33 + Math.sin(x * 0.4) * 1.3) * 0.6 + Math.sin(z * 0.71 + y * 0.9) * 0.4;
// Fur as soft, thick tufts that lie over each other on a shape and hang down a little
function furOn(shape, count, { dark = "#2b1a10", tan = "#c79a63", pale = "#e6c694", brown = "#7a4e2b", longer = 1 } = {}) {
  const rnd = makeRandom(9), { position: p, normal: n } = shape.attributes, { array: index } = shape.index, total = [], a = V(), b = V(), c = V();
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(p, index[i]); b.fromBufferAttribute(p, index[i + 1]).sub(a); c.fromBufferAttribute(p, index[i + 2]).sub(a);
    total.push((sum += b.cross(c).length()));
  }
  // A random spot on the shape, and which way is out there
  const somewhere = () => {
    const at = rnd() * sum, spot = V(), up = V();
    let lo = 0, hi = total.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (total[m] < at) lo = m + 1; else hi = m; }
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    [1 - u - v, u, v].forEach((share, k) => {
      spot.addScaledVector(b.fromBufferAttribute(p, index[lo * 3 + k]), share);
      up.addScaledVector(b.fromBufferAttribute(n, index[lo * 3 + k]), share);
    });
    return { spot, up: up.normalize(), corner: index[lo * 3] };
  };
  const roots = [], corners = [], pos = [], normals = [], tones = [], list = [], way = V(), side = V(), spot = V(), tone = new THREE.Color();
  const DARK = new THREE.Color(dark), TAN = new THREE.Color(tan), PALE = new THREE.Color(pale), BROWN = new THREE.Color(brown);
  // Along a tuft: how far, how wide, and how light
  const ROWS = [[0, 0.8, 0], [0.3, 1, 0.6], [0.65, 0.72, 0.9], [0.87, 0.36, 1], [1, 0.03, 1]];
  for (let i = 0; i < count; i++) {
    // Of a few spots, the one furthest from the other tufts, so that they cover the shape evenly
    let best, most = -1;
    for (let k = 0; k < 3; k++) {
      const one = somewhere(), room = roots.reduce((least, r) => Math.min(least, r.distanceToSquared(one.spot)), 1e9);
      if (room > most) { most = room; best = one; }
    }
    const { spot: root, up, corner } = best;
    roots.push(root);
    corners.push(corner);
    // Tufts close to each other lean the same way
    const long = (3 + rnd() * 1.6) * longer, wide = (0.3 + rnd() * 0.12) * longer, patch = furNoise(root.x + 5, root.y * 1.5, root.z);
    way.set(furNoise(root.x, root.y, root.z) * 0.9 + rnd() * 0.6 - 0.3, -0.65, furNoise(root.z, root.x, root.y) * 0.9 + rnd() * 0.6 - 0.3);
    way.addScaledVector(up, -way.dot(up) + 0.6 + rnd() * 0.3).normalize();
    side.crossVectors(way, up).normalize();
    const high = BROWN.clone().lerp(TAN, clamp(0.6 + patch * 0.85, 0, 1)).lerp(PALE, clamp(patch * 0.6 + rnd() * 0.2, 0, 0.5)), low = BROWN.clone().lerp(DARK, 0.25).lerp(high, 0.3), first = pos.length / 3;
    for (const [t, w, light] of ROWS) {
      tone.copy(low).lerp(high, light);
      for (const s of [-1, 0, 1]) {
        // The middle is higher than the sides, which makes the tuft round
        spot.copy(root).addScaledVector(way, long * t).addScaledVector(up, -t * t * long * 0.32 + (s ? 0 : wide * w * 0.3)).addScaledVector(side, wide * w * s);
        spot.y -= t * t * long * 0.12;
        pos.push(spot.x, spot.y, spot.z);
        normals.push(up.x + side.x * s * 0.3, up.y + side.y * s * 0.3, up.z + side.z * s * 0.3);
        tones.push(tone.r, tone.g, tone.b);
      }
    }
    for (let row = 0; row < ROWS.length - 1; row++) for (const s of [0, 1]) {
      const k = first + row * 3 + s;
      list.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, array] of [["position", pos], ["normal", normals], ["color", tones]]) g.setAttribute(name, new THREE.Float32BufferAttribute(array, 3));
  g.setIndex(list);
  g.userData.corners = corners.flatMap((corner) => Array(ROWS.length * 3).fill(corner));   // for each point, the corner of the shape that its tuft grows on
  return g;
}

// ---------- The hibiscus ----------

// Worn leather: light, because the material gives it its colour
function drawLeather(g, w, h) {
  const rnd = makeRandom(21);
  g.fillStyle = "#cfc6bd"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * w, y = rnd() * h, far = 6 + rnd() * 26, spot = g.createRadialGradient(x, y, 0, x, y, far), c = rnd() < 0.5 ? "255,240,220" : "70,45,30";
    spot.addColorStop(0, `rgba(${c},.2)`); spot.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = spot; g.fillRect(x - far, y - far, far * 2, far * 2);
  }
  g.lineWidth = 0.8;
  for (let i = 0; i < 700; i++) {
    const x = rnd() * w, y = rnd() * h, a = rnd() * 6.28;
    g.strokeStyle = `rgba(50,30,20,${0.1 + rnd() * 0.22})`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke();
  }
}
// Amber glass: darker at the edge, with cloudy light spots
function drawAmber(g, w, h) {
  const rnd = makeRandom(8), base = g.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.52);
  for (const [t, c] of [[0, "#dd8238"], [0.55, "#c9662a"], [0.85, "#9c431b"], [1, "#6d2a10"]]) base.addColorStop(t, c);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const x = w * (0.15 + rnd() * 0.7), y = h * (0.15 + rnd() * 0.7), far = 18 + rnd() * 62, spot = g.createRadialGradient(x, y, 0, x, y, far), c = rnd() < 0.62 ? "247,176,96" : "120,48,18";
    spot.addColorStop(0, `rgba(${c},.26)`); spot.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = spot; g.fillRect(0, 0, w, h);
  }
}

function drawPetal(g, w, h) {
  const rnd = makeRandom(4), fade = g.createLinearGradient(0, h, 0, 0);
  for (const [t, c] of [[0, "#8c0a22"], [0.1, "#b81335"], [0.24, "#df3f66"], [0.4, "#f07f7c"], [0.55, "#f8b45a"], [0.72, "#fbc83f"], [1, "#fdd350"]]) fade.addColorStop(t, c);
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  // Thin lines that spread from the heart, pink close to it
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w, end = h * (0.08 + rnd() * 0.5), line = g.createLinearGradient(0, h, 0, end);
    line.addColorStop(0, "rgba(120,8,32,.6)"); line.addColorStop(0.5, "rgba(214,60,90,.42)"); line.addColorStop(1, "rgba(226,140,40,0)");
    g.strokeStyle = line;
    g.lineWidth = 1 + rnd() * 3;
    g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + rnd() * 10 - 5, h * 0.5, x + rnd() * 24 - 12, end); g.stroke();
  }
  for (let i = 0; i < 40; i++) { const x = rnd() * w; g.strokeStyle = "rgba(255,240,170,.3)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rnd() * 16 - 8, h * 0.45); g.stroke(); }
}

Object.assign(GARMENTS, {
  // A cotton hat with a flat top and a brim. "brim" says how far it drops in front, at the sides and at the back.
  bucket: (item, body) => {
    const group = new THREE.Group(), [front, sides, back] = item.brim, wide = item.wide;
    // [how far out, height, how much it slants with the edge of a beanie]
    const profile = item.soft
      ? [[0, 0, 45.8, 0.3], [0.13, 4.8, 45.5, 0.3], [0.225, 7.9, 44.4, 0.3], [0.262, 8.9, 43.6, 0.35], [0.32, 10, 41.8, 0.45], [0.45, 11.1, 37.6, 0.75], [0.6, BUCKET_ROUND, 32.8, 1], [0.625, BUCKET_ROUND, 32, 1]]
      : [[0, 0, 45.8, 0.3], [0.13, 5.4, 45.7, 0.3], [0.225, 8.4, 45, 0.3], [0.262, 9.3, 44.2, 0.35], [0.32, 10.2, 42.2, 0.45], [0.45, 11.1, 37.8, 0.75], [0.6, BUCKET_ROUND, 32.8, 1], [0.625, BUCKET_ROUND, 32, 1]];
    const texture = makeTexture(makeCanvas(2048, 1024, (g, w, h) => drawBucket(g, w, h, item)));
    const cloth = new THREE.MeshStandardMaterial({ map: texture, bumpMap: texture, bumpScale: 1.4, roughness: 0.95, side: THREE.DoubleSide });
    const at = (u, v) => {
      const a = (u - 0.5) * Math.PI * 2, x = -Math.sin(a), z = -Math.cos(a);   // the middle of the picture is the front
      // Behind the forehead the edge is a little higher, so that it goes over the tips of the ears and the sides of glasses
      const arch = BUCKET_ARCH * (z < 0 ? mix(0.4, 1, smooth(Math.abs(x) / 0.75)) : 1) * smooth((v - 0.3) / 0.3);
      let r, y, slant;
      if (v <= 0.625) {
        let i = 0;
        while (v > profile[i + 1][0]) i++;
        const [p, q] = [profile[i], profile[i + 1]], t = (v - p[0]) / (q[0] - p[0]);
        [r, y, slant] = [1, 2, 3].map((k) => mix(p[k], q[k], t));
        // Soft cloth never stands quite straight
        const soft = smooth((v - 0.05) / 0.2) * (1 - smooth((v - 0.5) / 0.1));
        r += soft * (0.2 * Math.sin(a * 3 + v * 9 + 1) + 0.15 * Math.sin(a * 5 - v * 14));
        y += (1 - smooth(v / 0.25)) * 0.25 * Math.sin(x * 4 + z * 3 + v * 9);
      } else {
        const t = (v - 0.625) / 0.375, sideways = x * x, drop = mix(z < 0 ? front : back, sides, sideways) + arch;
        r = BUCKET_ROUND + wide * Math.sin(t * 1.35) / Math.sin(1.35);
        y = 32 - drop * (0.1 * t + 0.9 * t ** 2.5) + t * t * (item.wave || 0.5) * (Math.sin(a * 4 + 0.6) + 0.6 * Math.sin(a * 7 + 2));
        slant = mix(1, 0.75, t);
      }
      return [x * r, y + arch - 2.4 * slant - z * r * 0.26 * slant + (1 - slant) * -0.6, 1.2 + z * r * 1.03];
    };
    hatPiece(group, sheetShape(112, 96, at, { round: true }), cloth);
    // The sweatband inside reaches the head all around, also where that is narrower than the hat, like at the temples and the neck
    const inside = new THREE.MeshStandardMaterial({ color: item.dark, roughness: 1, side: THREE.DoubleSide });
    hatPiece(group, sheetShape(72, 5, (u, v) => {
      const p = at(u, 0.625), t = v * 1.25 - 0.25, close = mix(1, 0.68, Math.max(0, t));   // first down to the skin, then inwards
      const level = 29.75 - (p[2] - 1.2) * 0.252;
      return [p[0] * close, t < 0 ? p[1] : level + 0.6 * Math.sqrt(t), 1.2 + (p[2] - 1.2) * close];
    }, { round: true }), inside);
    // The rolled hem of the brim
    const hem = Array.from({ length: 73 }, (_, i) => at(i / 72, 1));
    hatPiece(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hem.slice(0, 72).map((p) => V(...p)), true), 144, 0.24, 6, true), new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.95 }));
    // The cord: from the sides, along the cheeks, and together under the chin
    const reach = headReach(body), cord = new THREE.MeshStandardMaterial({ color: item.cord, roughness: 0.9 }), skin = (x, y, z, room) => {
      const long = Math.hypot(x, y, z), far = reach(x / long, y / long, z / long) + room;
      return [x, y, z].map((v, k) => HOOD_MIDDLE[k] + (v / long) * far);
    };
    const chin = skin(0, -0.86, -0.5, 1.2);
    for (const s of [-1, 1]) hatPiece(group, ropeAlong([[s * (BUCKET_ROUND - 0.6), 31.4, -1.2], skin(s, -0.12, -0.18, 0.7), skin(s * 0.85, -0.5, -0.3, 0.7), skin(s * 0.5, -0.8, -0.42, 0.8), chin], 0.32), cord);
    const toggle = hatPiece(group, new THREE.SphereGeometry(0.85, 14, 10), new THREE.MeshStandardMaterial({ color: "#17181a", roughness: 0.4 }));
    toggle.position.set(...chin);
    toggle.scale.set(1, 1.25, 0.9);
    for (const s of [-1, 1]) hatPiece(group, ropeAlong([chin, [s * 0.7, chin[1] - 1.6, chin[2] - 0.3], [s * 0.45, chin[1] - 3.1, chin[2] - 0.3], [0, chin[1] - 3.5, chin[2] - 0.3]], 0.26, 16), cord);
    return { object: group };
  },

  // A fleece cap with a flat visor, and at the back an opening above a strap
  cap: (item) => {
    const group = new THREE.Group(), { round, high, wide, open, strap, visor, reach } = CAP_SHAPE, HALF = Math.PI / 2, BACK = 2.35;   // BACK: how round the back is; the front is squarer
    // A spot on the crown. a: around the head from the front, t: from the button (0) to the edge (1), out: away from the cloth
    const crownAt = (a, t, out = 0) => {
      const front = (Math.cos(a) + 1) / 2, bend = mix(BACK, 2.8, front ** 0.6), up = Math.cos(t * HALF), r = round * Math.sin(t * HALF) ** (2 / bend) + out;
      const z = -Math.cos(a) * r, low = capEdge(1.2 + z);
      const x = -Math.sin(a) * r, y = low + high * Math.max(0, up) ** (2 / bend);
      // The cloth goes in a little at the seams
      const near = (d) => Math.exp(-((d / 0.8) ** 2)), dip = 0.2 * smooth(t * 3) * Math.max(near(Math.abs(x) - CAP_TOP(y - low)), z < 0 && Math.abs(x) < CAP_TOP(y - low) ? near(y - low - CAP_FRONT) : 0);
      return [x + Math.sin(a) * dip, y, 1.2 + z + Math.cos(a) * dip];
    };
    // How far down the cloth goes there: around the opening it ends in an arch
    const levelAt = (up) => (Math.acos(clamp(up / high, 0, 1) ** (BACK / 2)) / HALF);
    const endAt = (a) => {
      const side = (Math.PI - Math.abs(a)) / wide;
      return side >= 1 ? 1 : levelAt(open * (1 - side ** 2.4) ** (1 / 2.4));
    };
    // Around the head there are more spots at the sides of the arch, where the edge is steep
    const back = Math.PI - wide, turns = [];
    for (let i = 0; i <= 14; i++) turns.push(-Math.PI + wide * Math.sin((i / 14) * HALF));
    for (let i = 1; i <= 144; i++) turns.push(mix(-back, back, i / 144));
    for (let i = 1; i <= 14; i++) turns.push(Math.PI - wide * Math.cos((i / 14) * HALF));
    const ACROSS = turns.length - 1, DOWN = 48;
    const crown = sheetShape(ACROSS, DOWN, (u, v) => { const a = turns[Math.round(u * ACROSS)]; return crownAt(a, v * endAt(a)); }, { round: true });
    const { uv } = crown.attributes;
    for (let i = 0; i < uv.count; i++) { const a = turns[i % (ACROSS + 1)]; uv.setXY(i, a / (Math.PI * 2) + 0.5, 1 - (1 - uv.getY(i)) * endAt(a)); }
    const cloth = (c, draw, w, h) => { const map = makeTexture(makeCanvas(w, h, draw)); return new THREE.MeshStandardMaterial({ color: c, map, bumpMap: map, bumpScale: 1, roughness: 0.92, side: THREE.DoubleSide }); };
    const plain = (c, more) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, ...more });
    const outside = cloth("#ffffff", (g, w, h) => drawCapCloth(g, w, h, item, crownAt), 2048, 1024);
    hatPiece(group, crown, outside);
    // Once more with the right letters, if those had not loaded yet
    if (document.fonts && !document.fonts.check("40px 'Lilita One'")) document.fonts.load("40px 'Lilita One'").then(() => {
      const { image } = outside.map;
      drawCapCloth(image.getContext("2d"), image.width, image.height, item, crownAt);
      outside.map.needsUpdate = true;
    }, () => {});
    // The hem along the edge and around the arch, each part in the colour of its panel
    const ends = turns.map((a) => crownAt(a, endAt(a))), onTop = ends.map((p) => Math.abs(p[0]) < CAP_TOP(0)), first = onTop.indexOf(false), last = onTop.lastIndexOf(false);
    const hem = (points, c) => hatPiece(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p)), false, "centripetal"), points.length * 2, 0.17, 6), plain(c));
    hem(ends.slice(first, last + 1), item.sides);
    hem([...ends.slice(last, -1), ...ends.slice(0, first + 1)], item.top);
    // The strap, with a buckle
    const band = plain(item.strap, { roughness: 0.6, side: THREE.DoubleSide }), WAY = wide + 0.1;
    hatPiece(group, sheetShape(24, 1, (u, v) => { const p = crownAt(Math.PI + mix(-WAY, WAY, u), 1, 0.12); return [p[0], p[1] + mix(strap, 0.1, v), p[2]]; }), band);
    const p = crownAt(Math.PI - 0.24, 1, 0.3), buckle = hatPiece(group, new THREE.BoxGeometry(1.5, strap + 0.5, 0.5), plain(item.strap, { roughness: 0.35 }));
    buckle.position.set(p[0], p[1] + strap / 2, p[2]);
    buckle.rotation.y = -0.24;

    // The visor is flat in the middle and bends down a little to the sides. "side" is the upper (1) or the lower (-1) face
    const corner = crownAt(visor, 1), visorAt = (u, v, side) => {
      const s = u * 2 - 1, from = crownAt(s * visor, 1, -0.25), turn = s * HALF, x = -Math.sign(s) * (Math.abs(Math.sin(turn)) ** 0.8 + 0.09 * Math.sin(Math.abs(turn) * 2)) * Math.abs(corner[0]);
      const far = [x, 0, corner[2] - (reach + corner[2] + round - 1.2) * Math.cos(turn) ** 0.62], to = [mix(from[0], far[0], v), mix(from[2], far[2], v)];
      return [to[0], capEdge(-round) + 0.1 + side * 0.2 - (1.2 * (to[0] / round) ** 2 * smooth(v * 2.5) + v * 0.35) * (1 - s ** 6), to[1]];
    };
    const above = cloth("#ffffff", (g, w, h) => drawVisor(g, w, h, item.brim), 1024, 512);
    for (const side of [1, -1]) hatPiece(group, sheetShape(64, 16, (u, v) => visorAt(u, v, side), { flip: side < 0 }), above);
    hatPiece(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 65 }, (_, i) => V(...visorAt(i / 64, 1, 0)))), 128, 0.25, 8), plain(item.brim));
    return { object: group };
  },

  // A thick fur hat with flaps over the ears
  fur: () => {
    const group = new THREE.Group();
    const base = makeShape([
      { a: [0, 33.8, 1.2], ra: 12.7, squash: [1, 1.02, 1.03] },
      { a: [-5, 38, -9.4], b: [5, 38, -9.4], ra: 4.4, squash: [1, 1, 0.75] },   // the front is folded up
      ...both((s) => [{ a: [s * 12.6, 31, 1.4], b: [s * 12.2, 20.6, 0.4], ra: 6, rb: 4.4, squash: [0.36, 1, 1] }]),
    ], { step: 0.75, blend: 2.2, limit: (x, y, z) => (Math.abs(x) > 10 && Math.abs(z - 1) < 7.5 ? -9 : hatEdge(z) + 0.5 - y) });
    hatPiece(group, base, new THREE.MeshStandardMaterial({ color: "#4a2f1b", roughness: 1 }));
    const fur = hatPiece(group, furOn(base, 2800), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    fur.castShadow = false;
    const leather = new THREE.MeshStandardMaterial({ color: "#2a1a12", roughness: 0.6 });
    for (const s of [-1, 1]) hatPiece(group, new THREE.BoxGeometry(0.4, 3.4, 1.3).translate(s * 12.3, 14.4, 0.4), leather);
    return { object: group };
  },

  // A green hood with a strap under the chin, and two big eyes on top
  frog: (item, body) => {
    const group = new THREE.Group(), reach = headReach(body), M = HOOD_MIDDLE;
    // Directions are measured from the front: "away" is how far from it, and "around" goes up, right, down and left
    const direction = (around, away) => [Math.sin(away) * Math.sin(around), Math.sin(away) * Math.cos(around), -Math.cos(away)];
    const inner = (around) => { const c = Math.cos(around); return c > 0 ? mix(1.03, 0.6, c ** 1.5) : mix(1.03, 1.06, -c); };
    const outer = (around) => {
      // Up and to the sides it goes on to the back of the head, and below it stops at the neck
      const down = -Math.cos(around);
      return down < 0.35 ? Math.PI : mix(Math.PI, inner(around) + 0.3, smooth((down - 0.35) / 0.42));
    };
    const SIDES = 96, DOWN = 44, far = Array.from({ length: DOWN + 1 }, (_, j) => Array.from({ length: SIDES }, (_, i) => {
      const around = (i / SIDES) * Math.PI * 2, d = direction(around, mix(inner(around), outer(around), j / DOWN));
      // Never closer than a round hood, so that hair fits in it
      return Math.max(reach(...d, 0.965) + 0.7, d[1] > -0.35 ? 12.1 + 4.4 * Math.max(0, d[1]) ** 2 : 0);
    }));
    // Smooth cloth
    for (let pass = 0; pass < 5; pass++) for (let j = 1; j < DOWN; j++) far[j] = far[j].map((r, i) => (r * 2 + far[j][(i + 1) % SIDES] + far[j][(i + SIDES - 1) % SIDES] + far[j - 1][i] + far[j + 1][i]) / 6);
    const behind = reach(0, 0, 1, 0.95) + 0.9, back = Math.max(behind, 12.6), at = (u, v) => {
      const i = Math.round(u * SIDES) % SIDES, j = Math.round(v * DOWN), around = (i / SIDES) * Math.PI * 2, end = outer(around), d = direction(around, mix(inner(around), end, v));
      const r = end > 3.1 ? mix(far[j][i], back, smooth((v - 0.75) / 0.25)) : far[j][i];
      return d.map((q, k) => M[k] + q * r);
    };
    const plush = makeTexture(makeCanvas(256, 256, (g, w, h) => {
      const rnd = makeRandom(3);
      g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "0,50,0" : "255,255,255"},.16)`; g.fillRect(rnd() * w, rnd() * h, 1.5, 3.5); }
    }), true);
    plush.repeat.set(6, 3);
    const cloth = new THREE.MeshStandardMaterial({ color: item.color, map: plush, bumpMap: plush, bumpScale: 0.5, roughness: 0.95, side: THREE.DoubleSide });
    hatPiece(group, sheetShape(SIDES, DOWN, at, { round: true }), cloth);
    // The hem around the face and the edge at the neck
    const trim = new THREE.MeshStandardMaterial({ color: item.dark, roughness: 0.95 });
    const ring = (v, wide) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => V(...at(i / 48, v))), true), 144, wide, 7, true);
    hatPiece(group, ring(0, 0.42), trim);
    // A seam over the top
    hatPiece(group, ropeAlong(Array.from({ length: 14 }, (_, j) => { const p = at(0, Math.round((j / 13) * 40) / DOWN); return [p[0], p[1] - 0.02, p[2]]; }), 0.13, 60), trim);
    // The eyes: soft green cushions with a picture on the front
    const picture = makeTexture(makeCanvas(256, 256, (g) => {
      const disc = (c, r) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); };
      disc("#f7f7f2", 128); disc("#0d0d0f", 104);
      g.fillStyle = "#f7f7f2"; g.beginPath(); g.moveTo(104, 26); g.lineTo(156, 26); g.lineTo(134, 98); g.fill();
    }));
    const eye = new THREE.MeshStandardMaterial({ map: picture, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const place = new THREE.Group();
      place.position.set(s * 9.4, 45.6, -0.6);
      place.rotation.set(0.08, s * -0.16, s * -0.28);
      group.add(place);
      hatPiece(place, new THREE.SphereGeometry(5, 32, 20).scale(1, 1, 0.42), cloth);
      hatPiece(place, new THREE.CylinderGeometry(3, 3.9, 4, 18).translate(0, -3.8, 0).scale(1, 1, 0.5), cloth);
      const front = hatPiece(place, new THREE.RingGeometry(0.01, 3.5, 40, 8).rotateY(Math.PI), eye);
      const p = front.geometry.attributes.position;   // it bulges with the cushion
      for (let i = 0; i < p.count; i++) p.setZ(i, -2.1 * Math.sqrt(1 - (p.getX(i) ** 2 + p.getY(i) ** 2) / 25) - 0.12);
      p.needsUpdate = true;
    }
    return { object: group };
  },

  // Old leather goggles, pushed up onto the hair. They count as glasses, so nobody wears both.
  // Everything is drawn on a band around the head: "along" goes to the side from the middle of the front, "up" goes up and
  // "out" goes away from the hair. settle() lays the band on whatever is there: skin, hair or a hat.
  headGoggles: (item, body) => {
    const group = new THREE.Group(), M = [0, 33, 1.2], TURNS = 72, leather = makeTexture(makeCanvas(256, 256, (g, w, h) => drawLeather(g, w, h)), true);
    const frame = new THREE.MeshStandardMaterial({ color: item.color, map: leather, bumpMap: leather, bumpScale: 1.1, roughness: 0.58, side: THREE.DoubleSide });
    const strap = new THREE.MeshStandardMaterial({ color: item.strap, map: leather, bumpMap: leather, bumpScale: 0.9, roughness: 0.75, side: THREE.DoubleSide });
    const view = makeTexture(makeCanvas(512, 320, (g, w, h) => drawAmber(g, w, h)));
    const glass = new THREE.MeshStandardMaterial({ map: view, emissive: "#ffffff", emissiveMap: view, emissiveIntensity: 0.16, roughness: 0.16, metalness: 0.1, side: THREE.DoubleSide });
    const pieces = {}, add = (name, material) => { pieces[name] = hatPiece(group, new THREE.BufferGeometry(), material); };
    ["left", "right", "bridge", "knob"].forEach((name) => add(name, frame));
    add("strap", strap);
    ["glassLeft", "glassRight"].forEach((name) => add(name, glass));

    // How high above the middle of the head the band is: over the forehead in front, just above the ears, low at the back
    const lift = (turn) => mix(-0.24, item.high, ((Math.cos(turn) + 1) / 2) ** 1.25);
    const way = (turn, up) => [Math.sin(turn) * Math.cos(up), Math.sin(up), -Math.cos(turn) * Math.cos(up)];
    const BRIDGE = 1.15, WIDE = 4.75;   // half of the bridge, and half of a glass
    const SMALL = 0.6;   // the glasses are drawn bigger than they are worn
    // The edge of a glass, seen from the front: high beside the nose, and lower and rounder on the outside
    const edge = (t) => {
      const c = Math.cos(t), s = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** 0.86 * WIDE;
      return [BRIDGE + 1.2 + WIDE + x, Math.sign(s) * Math.abs(s) ** 0.86 * mix(2.35, 2.95, (x / WIDE + 1) / 2) - 0.32 * x - 0.45];
    };

    // spots: everything on the head that the goggles lie on, in the measurements of hats
    function settle(spots, body) {
      const reach = headReach(body), far = Array.from({ length: TURNS }, () => []);
      for (let i = 0; i < spots.length; i += 3) {
        const x = spots[i] - M[0], y = spots[i + 1] - M[1], z = spots[i + 2] - M[2], long = Math.hypot(x, y, z), turn = Math.atan2(x, -z);
        const high = (Math.asin(y / long) - lift(turn)) * long, front = Math.abs(turn) < 1.1;
        if (high < (front ? -3.4 : -1.3) || high > (front ? 3.4 : 1.3)) continue;
        far[(Math.round((turn / (Math.PI * 2)) * TURNS) + TURNS) % TURNS].push(long);
      }
      let r = far.map((list, i) => {
        const turn = (i / TURNS) * Math.PI * 2, d = way(turn, lift(turn));
        // The same spot, seen from the middle that headReach() uses
        const skin = [0, 1, 2].map((k) => M[k] + d[k] * 11.5 - HOOD_MIDDLE[k]), size = Math.hypot(...skin), bare = 11.5 + reach(...skin.map((v) => v / size)) - size;
        list.sort((a, b) => a - b);
        const top = list.length > 3 ? list[Math.floor(list.length * 0.93)] : 0;
        return clamp(top, bare + 0.15, bare + mix(2.2, 9, smooth((Math.cos(turn) + 0.35) / 0.6)));   // at the back, long hair hangs over the strap
      });
      const at = (list, i) => list[(i + TURNS) % TURNS];
      r = r.map((v, i) => Math.max(v, at(r, i - 1), at(r, i + 1)));
      for (let pass = 0; pass < 4; pass++) r = r.map((v, i) => (at(r, i - 1) + v * 2 + at(r, i + 1)) / 4);
      // How far around the head a distance along the band is
      const turns = [0], step = 0.25;
      const radius = (turn) => { const t = ((turn / (Math.PI * 2)) * TURNS + TURNS * 4) % TURNS, i = Math.floor(t); return mix(at(r, i), at(r, i + 1), t - i); };
      while (turns[turns.length - 1] < Math.PI) { const t = turns[turns.length - 1]; turns.push(t + step / (radius(t) * Math.cos(lift(t)))); }
      const turnAt = (along) => { const t = Math.min(Math.abs(along) / step, turns.length - 1.001), i = Math.floor(t); return Math.sign(along) * mix(turns[i], turns[i + 1], t - i); };
      const place = (along, up, out) => {
        // The glasses lean forward, so that you see them from the front
        const lean = 0.42 * Math.max(0, up + 3 * SMALL) * (1 - smooth((Math.abs(along) / SMALL - 9) / 5));
        const turn = turnAt(along), far = radius(turn) + out + lean;
        return way(turn, lift(turn) + up / far).map((v, k) => M[k] + v * far);
      };

      const placeSmall = (along, up, out) => place(along * SMALL, up * SMALL, out * SMALL);

      const PROFILE = [[-0.35, 0.75], [-0.15, 1.55], [0.2, 1.95], [0.65, 1.95], [1.05, 1.5], [1.3, 0.7], [1.45, -3.2]];   // from the glass outwards: how wide, how high
      const rim = (side) => sheetShape(56, PROFILE.length - 1, (u, v) => {
        const t = u * Math.PI * 2, [x, y] = edge(t), [x1, y1] = edge(t - 0.02), [x2, y2] = edge(t + 0.02), long = Math.hypot(x2 - x1, y2 - y1) || 1;
        const [wide, out] = PROFILE[Math.round(v * (PROFILE.length - 1))];
        return placeSmall(side * (x + ((y2 - y1) / long) * wide), y - ((x2 - x1) / long) * wide, out);
      }, { round: true, flip: side < 0 });
      const lens = (side) => {
        const g = sheetShape(40, 10, (u, v) => {
          const [x, y] = edge(u * Math.PI * 2), [cx, cy] = [BRIDGE + 1.2 + WIDE, -0.35];
          return placeSmall(side * mix(cx, x, v), mix(cy, y, v), 0.8 + 0.95 * (1 - v * v));   // it bulges out a little
        }, { round: true, flip: side < 0 });
        const { uv } = g.attributes;
        for (let i = 0; i < uv.count; i++) { const [x, y] = edge(uv.getX(i) * Math.PI * 2), v = 1 - uv.getY(i); uv.setXY(i, 0.5 + (side * v * (x - BRIDGE - 1.2 - WIDE)) / 10, 0.5 + (v * (y + 0.35)) / 8); }
        return g;
      };
      const start = (BRIDGE + 1.2 + WIDE * 2 + 0.6) * SMALL, total = turns.length * step;
      const shapes = {
        right: rim(1), left: rim(-1), glassRight: lens(1), glassLeft: lens(-1),
        // Leather between the glasses, with a round knob on it
        bridge: sheetShape(10, 12, (u, v) => {
          const x = (u * 2 - 1) * (BRIDGE + 0.6), a = v * Math.PI;
          return placeSmall(x, 0.55 + Math.cos(a) * (1.05 + 0.25 * (x / BRIDGE) ** 2), Math.sin(a) * 1.7 - 0.3);
        }),
        knob: new THREE.SphereGeometry(0.72 * SMALL, 16, 12).scale(1, 1, 0.8).translate(...placeSmall(0, 0.6, 1.5)),
        // The strap, wide where it is sewn to the frame
        strap: sheetShape(120, 8, (u, v) => {
          const long = start + u * 2 * (total - start), side = long < total ? 1 : -1, along = long < total ? long : 2 * total - long;
          const sewn = 1 - smooth((along - start) / 4), a = v * Math.PI;
          return place(side * along, mix(0, -1.35 * SMALL, sewn) + Math.cos(a) * mix(0.7, 1.5 * SMALL, sewn), Math.sin(a) ** 0.5 * mix(0.45, 0.7, sewn) - 0.1);
        }),
      };
      shapes.strap.attributes.uv.array.forEach((v, i, all) => { all[i] = i % 2 ? v * 0.5 : v * 9; });
      for (const name in pieces) { pieces[name].geometry.dispose(); pieces[name].geometry = shapes[name]; }
    }
    settle([], body);
    return { object: group, settle };
  },

  // A hibiscus behind the ear. climber.js puts it on top of the hair.
  flower: () => {
    const group = new THREE.Group(), all = new THREE.Group();
    const petal = makeTexture(makeCanvas(256, 512, drawPetal));
    const soft = new THREE.MeshStandardMaterial({ map: petal, roughness: 0.62, side: THREE.DoubleSide, emissive: "#ffffff", emissiveMap: petal, emissiveIntensity: 0.1 });
    // It looks out along -z, before it is turned
    for (let i = 0; i < 5; i++) {
      const turn = (i / 5) * Math.PI * 2, lift = i * 0.05;
      const shape = sheetShape(18, 18, (u, v) => {
        const t = 1 - v, s = u * 2 - 1;   // t: from the heart to the tip, s: from one side to the other
        const wide = 3.7 * Math.sin(Math.min(1, t * 1.12) * 1.9) ** 0.85 * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.145) ** 2)) * 0.62 + 0.38 : 1);
        const ruffle = t ** 3 * (0.5 * Math.sin(s * 9 + i * 2) + 0.3 * Math.sin(s * 17 + i));
        const y = 0.35 + t * 6.9 - s * s * t * 0.9 + 0.12 * Math.sin(s * 14 + i) * t;
        const z = -2.1 * Math.sin(t * 2) + 1.7 * t * t * t - 0.5 * s * s * t + ruffle * 0.7 + s * 0.45 * t + lift;
        return [s * wide, y, z];
      });
      const m = hatPiece(all, shape, soft);
      m.rotation.z = turn;
    }
    // The long middle, with yellow dust and five red tips
    const stem = [[0, 0, 0.3], [0.1, 0.3, -2.4], [0.2, 1, -5], [0.2, 1.9, -7.2]], curve = new THREE.CatmullRomCurve3(stem.map((p) => V(...p)));
    hatPiece(all, new THREE.TubeGeometry(curve, 20, 0.27, 8), new THREE.MeshStandardMaterial({ color: "#f0683c", roughness: 0.6 }));
    const rnd = makeRandom(15), dot = new THREE.SphereGeometry(0.24, 8, 6), yellow = new THREE.MeshStandardMaterial({ color: "#ffc02a", roughness: 0.7 }), red = new THREE.MeshStandardMaterial({ color: "#d3121f", roughness: 0.5 });
    const dust = new THREE.InstancedMesh(dot, yellow, 44), o = new THREE.Object3D();
    for (let i = 0; i < 44; i++) {
      const a = rnd() * 6.28, p = curve.getPoint(0.48 + rnd() * 0.42), out = 0.5 + rnd() * 0.45;
      o.position.set(p.x + Math.cos(a) * out, p.y + Math.sin(a) * out, p.z);
      o.scale.setScalar(0.7 + rnd() * 0.6);
      o.updateMatrix();
      dust.setMatrixAt(i, o.matrix);
    }
    all.add(dust);
    const end = curve.getPoint(1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, tip = hatPiece(all, new THREE.SphereGeometry(0.36, 10, 8), red);
      tip.position.set(end.x + Math.cos(a) * 0.72, end.y + Math.sin(a) * 0.72, end.z - 0.5);
    }
    // One green leaf behind it
    const leaf = hatPiece(all, sheetShape(8, 12, (u, v) => { const s = u * 2 - 1; return [s * 1.9 * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.04)) ** 0.8, v * 8.6, 0.9 + Math.abs(s) * 0.5 - v * v * 0.8]; }), new THREE.MeshStandardMaterial({ color: "#2f7d3a", roughness: 0.6, side: THREE.DoubleSide }));
    leaf.rotation.z = 2.5;
    group.add(all);
    return { object: group, flower: all };
  },
});
