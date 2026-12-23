// Hats that are made of several pieces, and the flower. The beanies and the cap are in clothes.js.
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

// ---------- The fur hat ----------

const furNoise = (x, y, z) => Math.sin(x * 0.55 + Math.sin(y * 0.7 + 1) * 1.6) * Math.sin(y * 0.62 + z * 0.33 + Math.sin(x * 0.4) * 1.3) * 0.6 + Math.sin(z * 0.71 + y * 0.9) * 0.4;
// Thousands of thin hairs that stand on a shape and hang down a little
function furOn(shape, count) {
  const rnd = makeRandom(9), { position: p, normal: n } = shape.attributes, { array: index } = shape.index, total = [], a = V(), b = V(), c = V();
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(p, index[i]); b.fromBufferAttribute(p, index[i + 1]).sub(a); c.fromBufferAttribute(p, index[i + 2]).sub(a);
    total.push((sum += b.cross(c).length()));
  }
  const pos = [], normals = [], tones = [], list = [], way = V(), side = V(), up = V(), spot = V(), tone = new THREE.Color();
  const DARK = new THREE.Color("#2b1a10"), TAN = new THREE.Color("#c79a63"), PALE = new THREE.Color("#e6c694"), BROWN = new THREE.Color("#7a4e2b");
  for (let i = 0; i < count; i++) {
    const at = rnd() * sum;
    let lo = 0, hi = total.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (total[m] < at) lo = m + 1; else hi = m; }
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const [i0, i1, i2] = [0, 1, 2].map((k) => index[lo * 3 + k]);
    a.fromBufferAttribute(p, i0).multiplyScalar(1 - u - v).addScaledVector(b.fromBufferAttribute(p, i1), u).addScaledVector(b.fromBufferAttribute(p, i2), v);
    up.fromBufferAttribute(n, i0).multiplyScalar(1 - u - v).addScaledVector(b.fromBufferAttribute(n, i1), u).addScaledVector(b.fromBufferAttribute(n, i2), v).normalize();
    // Hairs lie in tufts: close ones lean the same way
    const tuft = furNoise(a.x * 2.1, a.y * 2.1, a.z * 2.1), long = 2.1 + rnd() * 1.7, patch = furNoise(a.x + 5, a.y * 1.5, a.z);
    way.set(tuft * 0.7 + rnd() * 0.5 - 0.25, -0.75 + rnd() * 0.3, furNoise(a.z * 2, a.x * 2, a.y * 2) * 0.7);
    way.addScaledVector(up, -way.dot(up) + 0.62 + rnd() * 0.3).normalize();
    side.crossVectors(way, up).normalize();
    const wide = 0.13 + rnd() * 0.12, first = pos.length / 3;
    const middle = tone.copy(BROWN).lerp(TAN, clamp(0.62 + patch * 0.7 + rnd() * 0.3 - 0.15, 0, 1)).clone(), tip = patch < -0.22 ? DARK.clone().lerp(BROWN, rnd() * 0.4) : TAN.clone().lerp(PALE, rnd());
    [[0, 1, DARK.clone().lerp(BROWN, 0.45)], [0.5, 0.9, middle], [1, 0.12, tip]].forEach(([t, w, colour]) => {
      spot.copy(a).addScaledVector(way, long * t).addScaledVector(up, -t * t * long * 0.22);
      spot.y -= t * t * long * 0.12;
      for (const s of [-1, 1]) {
        pos.push(spot.x + side.x * wide * w * s, spot.y + side.y * wide * w * s, spot.z + side.z * wide * w * s);
        normals.push(up.x + side.x * s * 0.35, up.y + side.y * s * 0.35, up.z + side.z * s * 0.35);
        tones.push(colour.r, colour.g, colour.b);
      }
    });
    for (const k of [0, 2]) list.push(first + k, first + k + 1, first + k + 2, first + k + 1, first + k + 3, first + k + 2);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, array] of [["position", pos], ["normal", normals], ["color", tones]]) g.setAttribute(name, new THREE.Float32BufferAttribute(array, 3));
  g.setIndex(list);
  return g;
}

// ---------- The hibiscus ----------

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
    const group = new THREE.Group(), [front, sides, back] = item.brim, wide = item.wide || 6.6;
    // [how far out, height, how much it slants with the edge of a beanie]
    const profile = item.soft
      ? [[0, 0, 46.9, 0.3], [0.13, 5, 46.6, 0.3], [0.225, 8.4, 45.3, 0.3], [0.262, 9.6, 44.4, 0.35], [0.32, 10.9, 42.4, 0.45], [0.45, 12.4, 37.8, 0.75], [0.6, 13.2, 32.8, 1], [0.625, 13.5, 32, 1]]
      : [[0, 0, 46.8, 0.3], [0.13, 6, 46.7, 0.3], [0.225, 9.2, 45.9, 0.3], [0.262, 10.2, 45, 0.35], [0.32, 11, 42.8, 0.45], [0.45, 12.2, 38, 0.75], [0.6, 13.2, 32.8, 1], [0.625, 13.5, 32, 1]];
    const texture = makeTexture(makeCanvas(2048, 1024, (g, w, h) => drawBucket(g, w, h, item)));
    const cloth = new THREE.MeshStandardMaterial({ map: texture, bumpMap: texture, bumpScale: 1.4, roughness: 0.95, side: THREE.DoubleSide });
    const at = (u, v) => {
      const a = (u - 0.5) * Math.PI * 2, x = -Math.sin(a), z = -Math.cos(a);   // the middle of the picture is the front
      let r, y, slant;
      if (v <= 0.625) {
        let i = 0;
        while (v > profile[i + 1][0]) i++;
        const [p, q] = [profile[i], profile[i + 1]], t = (v - p[0]) / (q[0] - p[0]);
        [r, y, slant] = [1, 2, 3].map((k) => mix(p[k], q[k], t));
        // Soft cloth never stands quite straight
        const soft = smooth((v - 0.05) / 0.2) * (1 - smooth((v - 0.5) / 0.1));
        r += soft * (0.3 * Math.sin(a * 3 + v * 9 + 1) + 0.22 * Math.sin(a * 5 - v * 14));
        y += (1 - smooth(v / 0.25)) * 0.25 * Math.sin(x * 4 + z * 3 + v * 9);
      } else {
        const t = (v - 0.625) / 0.375, sideways = x * x, drop = mix(z < 0 ? front : back, sides, sideways);
        r = 13.5 + wide * Math.sin(t * 1.35) / Math.sin(1.35);
        y = 32 - drop * (0.35 * t + 0.65 * t * t) + t * t * (item.wave || 0.5) * (Math.sin(a * 4 + 0.6) + 0.6 * Math.sin(a * 7 + 2));
        slant = mix(1, 0.75, t);
      }
      return [x * r, y - 2.4 * slant - z * r * 0.26 * slant + (1 - slant) * -0.6, 1.2 + z * r * 1.03];
    };
    hatPiece(group, sheetShape(112, 96, at, { round: true }), cloth);
    // The rolled hem of the brim
    const hem = Array.from({ length: 73 }, (_, i) => at(i / 72, 1));
    hatPiece(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hem.slice(0, 72).map((p) => V(...p)), true), 144, 0.24, 6, true), new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.95 }));
    // The cord: from the sides, along the cheeks, and together under the chin
    const reach = headReach(body), cord = new THREE.MeshStandardMaterial({ color: item.cord, roughness: 0.9 }), skin = (x, y, z, room) => {
      const long = Math.hypot(x, y, z), far = reach(x / long, y / long, z / long) + room;
      return [x, y, z].map((v, k) => HOOD_MIDDLE[k] + (v / long) * far);
    };
    const chin = skin(0, -0.86, -0.5, 1.2);
    for (const s of [-1, 1]) hatPiece(group, ropeAlong([[s * 12.4, 31.4, -1.2], skin(s, -0.12, -0.18, 0.7), skin(s * 0.85, -0.5, -0.3, 0.7), skin(s * 0.5, -0.8, -0.42, 0.8), chin], 0.32), cord);
    const toggle = hatPiece(group, new THREE.SphereGeometry(0.85, 14, 10), new THREE.MeshStandardMaterial({ color: "#17181a", roughness: 0.4 }));
    toggle.position.set(...chin);
    toggle.scale.set(1, 1.25, 0.9);
    for (const s of [-1, 1]) hatPiece(group, ropeAlong([chin, [s * 0.7, chin[1] - 1.6, chin[2] - 0.3], [s * 0.45, chin[1] - 3.1, chin[2] - 0.3], [0, chin[1] - 3.5, chin[2] - 0.3]], 0.26, 16), cord);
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
    const fur = hatPiece(group, furOn(base, 11000), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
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

// ---------- The peak cap ----------

// A cap with a long peak, and an opening at the back for a ponytail. Its picture goes all the way around, with the front in the middle.
// It is drawn in the measurements of hats: across from the middle of the front, and up from the edge.
const CAP = { wide: 12.2, top: 46.2, flat: 0.35, high: 11.2, opening: { wide: 4.6, from: 2.4, to: 10.8 } };
const GOAT = "M-3.7 -3.6Q-2.6 -4.9-.4 -4.6Q1 -4.9 2 -5.7L3 -5.3L4.4 -4.1L4.2 -3.5L3.3 -3.6L3 -2.5L2.5 -3.4Q2.2 -2.6 1.6 -2.3L2.7 -1.2L2.3 0H1.5L1.6 -1L.6 -2Q-.8 -1.6-2 -2L-2.6 -1.1L-1.9 0H-2.8L-3.7 -1.1L-3.4 -2.2Q-4 -2.8-3.7 -3.6Z" +
  "M2.9 -5.2Q2.3 -9.1-1.5 -7Q.7 -7.3 1.3 -5ZM-3.5 -3.3L-4.7 -4.6L-3 -4.3Z";
// The sign of Gurth Boss: two mountain goats on their rocks, with the sun between them
function drawGurthBoss(g, { ink, sun }) {
  g.fillStyle = sun;
  g.beginPath(); g.arc(0, -7.5, 2.25, 0, 7); g.fill();
  g.fillStyle = ink;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 4.1, -5.9);
    g.scale(-s * 0.66, 0.66);
    g.rotate(-0.12);
    g.fill(new Path2D(GOAT));
    g.restore();
    g.beginPath(); g.moveTo(s * 7.3, -5.2); g.lineTo(s * 6.6, -5.7); g.lineTo(s * 2.6, -6.2); g.lineTo(s * 1.5, -5.4); g.lineTo(s * 3.4, -5.1); g.fill();
  }
  g.font = "3.9px 'Lilita One', 'Arial Black', sans-serif";
  g.textAlign = "center";
  g.fillText("Gurth Boss", 0, -1.3, 16.5);
}
function drawPeakCap(g, w, h, item) {
  const X = w / (CAP.wide * Math.PI * 2), Y = (h * (1 - CAP.flat)) / CAP.high, { wide, from, to } = CAP.opening;
  g.fillStyle = item.color;
  g.fillRect(0, 0, w, h);
  const stitches = (path) => {
    g.lineWidth = 4; g.strokeStyle = item.dark; path(0);
    g.lineWidth = 2; g.strokeStyle = "#ffffffa0"; g.setLineDash([9, 6]); path(-8); path(8); g.setLineDash([]);
  };
  // Six panels, with an eyelet in each one but the front ones
  for (const u of [1 / 6, 2 / 6, 4 / 6, 5 / 6]) stitches((d) => { g.beginPath(); g.moveTo(u * w + d, 0); g.lineTo(u * w + d, h); g.stroke(); });
  for (const u of [0.25, 0.75]) for (const [r, c] of [[11, item.dark], [5, "#4a2436"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(u * w, h * 0.5, r * 0.7, r, 0, 0, 7); g.fill(); }
  g.strokeStyle = item.dark; g.lineWidth = 2; g.setLineDash([9, 6]); g.strokeRect(-9, h - 1.1 * Y, w + 18, h); g.setLineDash([]);
  g.save();
  g.translate(w / 2, h);
  g.scale(X * 0.92, Y * 0.9);
  drawGurthBoss(g, item);
  g.restore();
  // The opening
  for (const x of [0, w]) { g.save(); g.translate(x, h); g.scale(X, Y); g.beginPath(); g.ellipse(0, -from, wide, to - from, 0, Math.PI, 0); g.closePath(); g.globalCompositeOperation = "destination-out"; g.fill(); g.restore(); }
}
GARMENTS.peakCap = (item) => {
  const object = new THREE.Group(), { wide, top, flat, high, opening } = CAP, cloth = (more) => new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, ...more });
  // a: the direction, 0 is the front. up: how far from the edge, along the side of the cap.
  const spot = (a, v) => {
    const x = -Math.sin(a), z = -Math.cos(a), edge = hatEdge(1.2 + z * wide * 1.03), front = smooth((-z + 0.1) / 0.9), p = mix(2.4, 2.8, front), tall = top - edge, side = high / tall;
    const round = (s) => Math.max(0, 1 - s ** p) ** (1 / p);
    const up = v < flat ? round((v / flat) * round(side)) : side * (1 - (v - flat) / (1 - flat)), r = wide * (v < flat ? (v / flat) * round(side) : round(up));
    return [x * r, edge + tall * up, 1.2 + z * r * 1.03];
  };
  const picture = makeCanvas(2048, 1024, (g, w, h) => drawPeakCap(g, w, h, item)), map = makeTexture(picture);
  // Its letters can still be on their way
  if (document.fonts) document.fonts.load("40px 'Lilita One'").then(() => { drawPeakCap(picture.getContext("2d"), 2048, 1024, item); map.needsUpdate = true; }).catch(() => {});
  hatPiece(object, sheetShape(120, 60, (u, v) => spot((u - 0.5) * Math.PI * 2, v), { round: true }), cloth({ map, alphaTest: 0.5 }));
  const button = hatPiece(object, new THREE.SphereGeometry(1, 16, 10), cloth({ color: item.color }));
  button.position.set(0, top, 1.2);
  button.scale.set(1.1, 0.5, 1.1);
  const hem = cloth({ color: item.dark });
  hatPiece(object, ropeAlong(Array.from({ length: 33 }, (_, i) => {
    const t = (i / 32) * Math.PI, up = opening.from + Math.sin(t) * (opening.to - opening.from);
    return spot(Math.PI + (Math.cos(t) * opening.wide) / wide, 1 - (up / high) * (1 - flat));
  }), 0.3, 64), hem);
  // The peak curves down to both sides
  const REACH = 1.12, peak = (u, v, low = 0) => {
    const s = u * 2 - 1, [x, y, z] = spot(s * REACH, 0.995), long = 9.6 * (1 - Math.abs(s) ** 2.6) ** 0.6;
    return [x * (1 + 0.05 * v), y - low - v * (1.5 + 1.6 * s * s) * (long / 9.6) - 0.5 * v * v, z - v * long];
  };
  const above = makeTexture(makeCanvas(1024, 512, (g, w, h) => {
    g.fillStyle = item.color; g.fillRect(0, 0, w, h);
    g.strokeStyle = item.dark; g.lineWidth = 3; g.setLineDash([12, 7]);
    for (let y = 60; y < h; y += 62) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }));
  // Small flowers on the dark side below
  const below = makeTexture(makeCanvas(1024, 512, (g, w, h) => {
    const rnd = makeRandom(12);
    g.fillStyle = item.under; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const x = rnd() * w, y = rnd() * h, r = 9 + rnd() * 9;
      g.fillStyle = [item.color, "#5f86a8", "#f3e3da"][i % 3];
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * r * 0.7, y + Math.sin(k * 1.257) * r * 0.7, r * 0.5, 0, 7); g.fill(); }
    }
  }));
  hatPiece(object, sheetShape(48, 14, (u, v) => peak(u, v)), cloth({ map: above }));
  hatPiece(object, sheetShape(48, 14, (u, v) => peak(u, v, 0.45)), cloth({ map: below }));
  hatPiece(object, ropeAlong(Array.from({ length: 41 }, (_, i) => peak(i / 40, 1, 0.22)), 0.36, 80), cloth({ color: item.under }));
  return { object };
};
