// Hair made of a few smooth locks (see sculptedShape), or of strands. A style made of strands is a few hundred curves
// in hair-data.js, and every curve becomes a flat ribbon with a picture of strands on it, or a round strand of a braid. This is how the hair cards of
// MPFB2 (https://github.com/makehumancommunity/mpfb2) work too. Every spot follows the skin, so the hair fits any head.

const isStrands = (name) => name in HAIR_DATA.styles;

// What moves the hair: the head, the back, a slow swing on the back, and two tails of links (see updateHair in climber.js)
const TAIL_LINKS = 11;
const HAIR_BONES = { face: 0, chest: 1, sway: 2, tails: [3, 3 + TAIL_LINKS] };

const strandParts = (() => {
  const parts = {};
  return (name) => {
    const d = HAIR_DATA.styles[name];
    if (d.solid && !parts[name]) {
      parts[name] = {
        at: unpack(Int16Array, d.at), shade: unpack(Uint8Array, d.shade), tail: unpack(Uint8Array, d.tail), index: unpack(Uint16Array, d.index), roots: d.roots,
        cap: { at: unpack(Uint16Array, d.cap.at), index: unpack(Uint16Array, d.cap.index), shade: d.cap.shade },
      };
    }
    return (parts[name] = parts[name] || {
      at: unpack(Uint16Array, d.at), off: unpack(Int16Array, d.off), out: unpack(Int8Array, d.out), wide: unpack(Uint8Array, d.wide), shade: unpack(Uint8Array, d.shade),
      count: unpack(Uint8Array, d.count), kind: unpack(Uint8Array, d.kind), roots: d.roots,
      cap: { at: unpack(Uint16Array, d.cap.at), alpha: unpack(Uint8Array, d.cap.alpha), index: unpack(Uint16Array, d.cap.index), shade: d.cap.shade },
    });
  };
})();

// Along a tail, each spot follows the two closest links
function onTail(y, root, tail) {
  const down = clamp((root[1] - y) * SIZE / LINK, 0, TAIL_LINKS - 1.001), link = Math.floor(down), to = HAIR_BONES.tails[tail] + link;
  if (!down) return [HAIR_BONES.face, HAIR_BONES.face, 0];
  return down < 0.4 ? [HAIR_BONES.face, to, down / 0.4 * 0.5] : [to, to + 1, down - link];
}

// Loose long hair moves with the head at the top, then with the back, and swings a little at the ends
function onBack(y) {
  const down = smooth((20 - y) / 9);
  return down < 1 ? [HAIR_BONES.face, HAIR_BONES.chest, down] : [HAIR_BONES.chest, HAIR_BONES.sway, smooth((11 - y) / 12)];
}
// Under a jacket, long hair goes into the collar
function intoCollar(q) {
  if (q[1] >= 26) return;
  const far = Math.hypot(q[0], q[2] - 0.5), most = mix(far, 5 + q[1] * 0.13, smooth((26 - q[1]) / 6));
  if (far > most) { q[0] *= most / far; q[2] = 0.5 + (q[2] - 0.5) * (most / far); }
}

// The shape of a hair style on a body. "press" pushes spots under a hat and tells if the hat hides them.
// "bulk" is how thick the top is: long hair lies on top of it, and is tucked in under a jacket.
function strandShape(name, body, press, bulk) {
  const p = strandParts(name), { at, normal } = body, RING = 7, distance = skinDistance(body);
  const position = [], normals = [], uv = [], colour = [], bone = [], weight = [], index = [], q = [0, 0, 0];
  const put = (x, y, z, nx, ny, nz, u, v, light, alpha, [a, b, share]) => {
    position.push(x * SIZE, y * SIZE, z * SIZE);
    normals.push(nx, ny, nz);
    uv.push(u, v);
    colour.push(light, light, light, alpha);
    bone.push(a, b, 0, 0);
    weight.push(1 - share, share, 0, 0);
  };
  const onFace = [HAIR_BONES.face, HAIR_BONES.face, 0];

  // The scalp between the strands has the colour of the hair
  p.cap.at.forEach((s, i) => {
    const n = [0, 1, 2].map((k) => normal[s * 3 + k]);
    for (let k = 0; k < 3; k++) q[k] = at[s * 3 + k] + n[k] * 0.1;
    if (press) press(q);
    const alpha = p.cap.alpha[i] > 242 ? 1 : (p.cap.alpha[i] / 255) * 0.44;   // soft at the hairline
    put(...q, ...n, 0.02 + 0.08 * Math.abs(((q[0] * 0.35) % 2) - 1), 0.3 + 0.2 * Math.abs(((q[2] * 0.1) % 2) - 1), p.cap.shade, alpha, onFace);
  });
  index.push(...p.cap.index);

  // A "calm" braid shows only a small part of the picture, so it looks smoother
  let s = 0;
  p.count.forEach((count, card) => {
    const kind = p.kind[card], column = kind % 8, tube = Boolean(kind & 8), swing = (kind >> 4) & 3, calm = Boolean(kind & 64), across = tube ? RING : 3, first = position.length / 3;
    const tail = swing === 1 || swing === 2 ? swing - 1 : -1, root = p.roots[tail];
    const line = Array.from({ length: count }, (_, i) => {
      const j = s + i;
      for (let k = 0; k < 3; k++) q[k] = at[p.at[j] * 3 + k] + p.off[j * 3 + k] / 500;
      let hold = onFace;
      if (root) {
        hold = onTail(q[1], root, tail);
      } else if (swing === 3 && q[1] < 20) {
        const down = smooth((20 - q[1]) / 9);
        hold = onBack(q[1]);
        const room = (1.3 + (card % 5) * 0.4 + bulk) * down;
        if (distance(...q) < room) onSkin(distance, q, room).forEach((v, k) => { q[k] = v; });
      }
      if (swing === 3 && bulk) intoCollar(q);
      const hidden = Boolean(press) && !(root && q[1] < root[1] - 3) && press(q, Boolean(root));
      return { spot: V(...q), hold, hidden };
    });
    const way = V(), side = V(), out = V();
    line.forEach(({ spot, hold, hidden }, i) => {
      const j = s + i, w = p.wide[j] / 60, light = p.shade[j] / 200, v = tube ? 0.38 + 0.25 * Math.sin(j * 0.35) : 1 - i / (count - 1);
      way.subVectors(line[Math.min(i + 1, count - 1)].spot, line[Math.max(i - 1, 0)].spot).normalize();
      out.fromArray(p.out, j * 3).normalize();
      side.crossVectors(way, out).normalize();
      for (let m = 0; m < across; m++) {
        const turn = (m / (RING - 1)) * Math.PI * 2, x = tube ? Math.cos(turn) : m - 1, z = tube ? Math.sin(turn) * 0.8 : (m === 1) * 0.28;
        const nx = tube ? x : x * 0.55, nz = tube ? z : 1, u = tube ? (calm ? 0.42 + 0.16 * Math.abs(1 - (2 * m) / (RING - 1)) : 0.12 + 0.76 * Math.abs(1 - (2 * m) / (RING - 1))) : 0.03 + 0.47 * m;
        put(spot.x + (side.x * x + out.x * z) * w, spot.y + (side.y * x + out.y * z) * w, spot.z + (side.z * x + out.z * z) * w,
          side.x * nx + out.x * nz, side.y * nx + out.y * nz, side.z * nx + out.z * nz, (column + u) / 8, v, light * (tube ? 0.75 + 0.25 * z : 1), 1, hold);
        const n = first + i * across + m;
        if (i && m && !(hidden && line[i - 1].hidden) && !(swing === 3 && bulk && spot.y < 14)) index.push(n - across - 1, n - across, n - 1, n - 1, n - across, n);
      }
    });
    s += count;
  });
  const g = new THREE.BufferGeometry();
  for (const [key, list, size] of [["position", position, 3], ["normal", normals, 3], ["uv", uv, 2], ["color", colour, 4], ["skinWeight", weight, 4]]) g.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
  g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(bone, 4));
  g.setIndex(index);
  return g;
}

// Styles that are sculpted from a few smooth locks
const isSculpted = (name) => Boolean(isStrands(name) && HAIR_DATA.styles[name].solid);
// How far a spot of a loose lock is from what it lies on. What would be inside gets thin instead of flat, so the lock stays round on top.
const lieOn = (far, room, thick = 2.5) => (far < room + thick ? room + thick * Math.exp((far - room - thick) / thick) : far);
// Moves long hair back until it lies over the collar and the hood of a jacket. At one height all of it moves the same,
// so the locks keep their shape.
function overCollar(position, first, tail, back) {
  const TOP = 24, ROWS = 50, inside = Array(ROWS).fill(99), spots = [];
  tail.forEach((t, i) => { if (t === 3) spots.push((first + i) * 3); });
  for (const i of spots) {
    const x = position[i] / SIZE, row = Math.round(TOP - position[i + 1] / SIZE), z = position[i + 2] / SIZE;
    if (Math.abs(x) < 6 && z > 2 && row >= 0 && row < ROWS) inside[row] = Math.min(inside[row], z);
  }
  const need = inside.map((z, row) => (z < 99 && row > 4 ? Math.max(0, backAt(back, TOP - row) + 0.4 - z) : 0));
  const around = (list, far, sum) => list.map((_, i) => sum(list.slice(Math.max(0, i - far), i + far + 1)));
  const even = (list) => around(list, 2, (l) => l.reduce((a, b) => a + b) / l.length);
  const moves = even(even(around(need, 2, (l) => Math.max(...l))));
  for (const i of spots) {
    const row = clamp(TOP - position[i + 1] / SIZE, 0, ROWS - 1.01), r = Math.floor(row);
    position[i + 2] += mix(moves[r], moves[r + 1], row - r) * smooth((position[i + 2] / SIZE + 1) / 5) * SIZE;
  }
}
// How a spot moves when the head has another shape than the one the styles were made on. It goes along with the skin
// around it, but not with every small bump, so the hair stays smooth.
function headMover(body, round) {
  const { at, from } = HAIR_DATA.anchors, spots = unpack(Uint16Array, at), old = unpack(Int16Array, from), REACH = 7;
  const moved = Array.from(old, (v, i) => body.at[spots[i / 3 | 0] * 3 + (i % 3)] - v / 500);
  return (q) => {
    let all = 0, x = 0, y = 0, z = 0;
    // High above the head, and all around it for a round style, it goes along with the skin under it
    const high = Math.max(q[1], 19), over = Math.hypot(q[0] / 9, (high - 26) / 9.5, (q[2] + 1) / 11);
    const near = mix(1, 1 / Math.max(over, 1), Math.max(smooth((q[1] - 32) / 3), round ? smooth((over - 1.15) / 0.2) : 0));
    const x0 = q[0] * near, y0 = 26 + (high - 26) * near, z0 = -1 + (q[2] + 1) * near;
    for (let i = 0; i < old.length; i += 3) {
      const far = (x0 - old[i] / 500) ** 2 + (y0 - old[i + 1] / 500) ** 2 + (z0 - old[i + 2] / 500) ** 2;
      if (far > REACH * REACH) continue;
      const w = (1 - far / (REACH * REACH)) ** 3;
      all += w;
      x += moved[i] * w; y += moved[i + 1] * w; z += moved[i + 2] * w;
    }
    all += 0.05;   // so that it fades away from the head, and does not stop at once
    q[0] += x / all; q[1] += y / all; q[2] += z / all;
  };
}
// through: for a ponytail that comes out of a cap, where it is tied ("root") and how each spot of it moves ("press")
function sculptedShape(name, body, press, bulk, back, through) {
  const { at, shade, tail, index, roots, cap } = strandParts(name), { round, tied, share } = HAIR_DATA.styles[name], skin = body.at, move = headMover(body, round), distance = skinDistance(body), q = [0, 0, 0];
  const spots = tied && unpack(Uint16Array, tied), shares = tied && unpack(Uint8Array, share);
  const position = [], colour = [], bone = [], weight = [], hidden = [];
  const put = (light, [a, b, share]) => {
    position.push(...q.map((v) => v * SIZE));
    colour.push(light, light, light);
    bone.push(a, b, 0, 0);
    weight.push(1 - share, share, 0, 0);
  };
  const onFace = [HAIR_BONES.face, HAIR_BONES.face, 0];
  // The scalp under the locks. It stays on the skin under a hat, and is only left out where the hat hides it.
  cap.at.forEach((s) => {
    for (let k = 0; k < 3; k++) q[k] = skin[s * 3 + k] + body.normal[s * 3 + k] * 0.15;
    hidden.push(Boolean(press) && (round || press([...q])));   // a round style covers it all
    put(cap.shade, onFace);
  });
  // A tail keeps its shape, and moves along with the spot where it is tied
  const shifts = roots.map((root) => { const spot = through ? through.root : [...root]; if (!through) move(spot); return spot.map((v, k) => v - root[k]); });
  shade.forEach((light, i) => {
    const root = roots[tail[i] - 1], shift = shifts[tail[i] - 1];
    for (let k = 0; k < 3; k++) q[k] = at[i * 3 + k] / 500 + (shift ? shift[k] : 0);
    if (root && through) through.press(q);
    // Very short hair is tied to the four spots of the skin next to it. All bodies have the same spots.
    // A style with short sides and long hair on top has the short part first.
    const short = tied && i * 4 < spots.length;
    if (short) for (let n = i * 4; n < i * 4 + 4; n++) for (let k = 0; k < 3; k++) q[k] += skin[spots[n] * 3 + k] * shares[n] / 255;
    else if (!root) move(q);
    const hold = tail[i] === 3 ? onBack(q[1]) : root ? onTail(q[1], through ? through.root : root, tail[i] - 1) : onFace;
    // Very short hair is thin enough to keep its place under a hat
    hidden.push(Boolean(press) && !(root && (through || q[1] < root[1] - 3)) && press(short ? [...q] : q, Boolean(root)));
    if (tail[i] === 3 && q[1] < 23) {
      // Loose locks lie on the shoulders, and over the collar and the back of a jacket
      const down = smooth((17 - q[1]) / 6), far = distance(...q), behind = back ? smooth((q[2] + 1) / 5) : 0, on = mix(far, lieOn(far, 0.4 + bulk * (1 - behind)), down);
      if (on - far > 0.01) onSkin(distance, q, on).forEach((v, k) => { q[k] = v; });
    }
    put(light / 200, hold);
  });
  if (back) overCollar(position, cap.at.length, tail, back);
  const faces = [], add = (list, first) => {
    for (let i = 0; i < list.length; i += 3) {
      const [a, b, c] = [list[i] + first, list[i + 1] + first, list[i + 2] + first];
      if (!(hidden[a] && hidden[b] && hidden[c])) faces.push(a, b, c);
    }
  };
  add(cap.index, 0);
  add(index, cap.at.length);
  const g = new THREE.BufferGeometry();
  for (const [key, list, size] of [["position", position, 3], ["color", colour, 3], ["skinWeight", weight, 4]]) g.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
  g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(bone, 4));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
// Rainbow hair: every lock has its own colour, from one side of the head to the other, and the colours go on down a braid.
// "amount" is a uniform: 1 is a rainbow, and 0 is the one colour of the material.
function addRainbow(material, amount) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey() + "rainbow", colours = RAINBOW.map((c) => new THREE.Color(c));
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { rainbow: amount, rainbowColours: { value: colours } });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHairAt;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvHairAt = position / ${SIZE.toFixed(4)};`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vHairAt;
      uniform float rainbow;
      uniform vec3 rainbowColours[${colours.length}];`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      if (rainbow > 0.5) {
        float along = mod((vHairAt.x / 21.0 + 0.5 + max(0.0, 24.0 - vHairAt.y) / 40.0) * ${colours.length}.0, ${colours.length}.0);
        int one = int(along), two = one == ${colours.length - 1} ? 0 : one + 1;
        diffuseColor.rgb *= mix(rainbowColours[one], rainbowColours[two], smoothstep(0.25, 0.75, fract(along)));
      }`);
  };
  return material;
}
const [sculptedMaterial, dullMaterial] = [0.55, 0.95].map((roughness) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness }));

// The soft edges come from the smoothing of the screen (alphaToCoverage), so that the hair is only drawn once
const strandMaterial = (() => {
  const made = {};
  return (dull) => (made[dull] = made[dull] || new THREE.MeshStandardMaterial({
    map: pictureOf("strands"), side: THREE.DoubleSide, vertexColors: true, roughness: dull ? 0.95 : 0.6, alphaTest: 0.3, alphaToCoverage: true,
  }));
})();
