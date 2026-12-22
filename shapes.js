// Makes smooth, rounded 3D shapes by blending simple ones together, like soft clay.
// The climber's body and clothes are made with this. See clothes.js.
//
// A shape is a list of parts. Each part is one of:
//   { a: [x,y,z], b: [x,y,z], ra, rb }   a rounded tube from a to b
//   { a: [x,y,z], ra }                   a ball
//   { box: [x,y,z], size: [x,y,z] }      a soft box
//   { leg, side, top, a, b, ra }         a trouser leg: leg(y) gives [inside, outside, middle, depth] at a height. See legCut() in bodies.js
// and can also have:
//   squash   [x,y,z] to stretch or flatten it
//   cut      true for a flat end at b, like the end of a sleeve
//   flat     a distance it may not come out of, for straps that lie flat on the skin

// The larger of two numbers, with the corner between them rounded off
function softMax(a, b, round) {
  const near = Math.max(round - Math.abs(a - b), 0) / round;
  return Math.max(a, b) + near * near * round * 0.25;
}

function partDistance(part, x, y, z) {
  if (part.leg) {
    const [inner, outer, middle, deep] = part.leg(y), wide = (outer - inner) / 2;
    const dx = (x * part.side - (inner + outer) / 2) / wide, dz = (z - middle) / deep;
    return Math.max((Math.sqrt(dx * dx + dz * dz) - 1) * Math.min(wide, deep), y - part.top);
  }
  if (part.box) {
    const [cx, cy, cz] = part.box, [sx, sy, sz] = part.size;
    const qx = Math.abs(x - cx) - sx, qy = Math.abs(y - cy) - sy, qz = Math.abs(z - cz) - sz;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 1.2;
  }
  const { a, b = a, ra, rb = ra, squash } = part;
  let px = x - a[0], py = y - a[1], pz = z - a[2];
  let bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], least = 1;
  if (squash) {
    px /= squash[0]; py /= squash[1]; pz /= squash[2];
    bx /= squash[0]; by /= squash[1]; bz /= squash[2];
    least = Math.min(squash[0], squash[1], squash[2]);
  }
  const long = bx * bx + by * by + bz * bz;
  const along = long ? (px * bx + py * by + pz * bz) / long : 0;
  const t = clamp(along, 0, 1);
  const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  let d = (Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t)) * least;
  if (part.cut) d = softMax(d, (along - 1) * Math.sqrt(long), 1.6);
  if (part.flat && d < 2) d = softMax(d, part.flat(x, y, z), 0.7);
  return d;
}

// options: step = detail (smaller is finer), blend = how softly parts join,
// ripple(x,y,z) = folds in cloth, carve = parts to take away, more = parts added after that,
// limit(x,y,z) = a distance the shape may not come out of, paint(x,y,z) = colour,
// edge(x,y,z) = how far a spot is from an opening, like a neckline: below 0 is cut away, and patterns can use it for trim,
// scale = final size,
// around(x,y,z,d) = changes the shape to go around a body, weigh(x,y,z) = which bones move a spot, room = space for that around the parts,
// trim(x,y,z) = where the cloth ends, like at a neckline: below 0 is not drawn. It gives a smoother line than edge (see bodies.js)
function makeShape(parts, { step = 1.5, blend = 4, ripple, carve = [], more = [], limit, edge, paint, scale = 1, around, weigh, trim, room = [0, 0, 0] } = {}) {
  const field = (x, y, z) => {
    let d = 1e9;
    for (const p of parts) {
      const e = partDistance(p, x, y, z);
      if (e >= d + blend) continue;
      if (d >= e + blend) { d = e; continue; }
      const k = 0.5 + 0.5 * (d - e) / blend;
      d = d + (e - d) * k - blend * k * (1 - k);
    }
    if (around) d = around(x, y, z, d);
    if (d < 6 && ripple) d += ripple(x, y, z);
    for (const p of carve) d = softMax(d, -partDistance(p, x, y, z), 0.8);
    if (limit) d = Math.max(d, limit(x, y, z));
    if (edge && !trim) d = softMax(d, -edge(x, y, z), 0.5);
    for (const p of more) d = Math.min(d, partDistance(p, x, y, z));
    return d;
  };

  // The box that holds the whole shape
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of [...parts, ...more]) {
    const ends = p.box ? [p.box] : [p.a, p.b || p.a];
    ends.forEach((e, j) => {
      for (let i = 0; i < 3; i++) {
        const r = p.box ? p.size[i] + 2 : (j ? p.rb ?? p.ra : p.ra) * (p.squash ? p.squash[i] : 1);
        lo[i] = Math.min(lo[i], e[i] - r - step * 2.5 - room[i]);
        hi[i] = Math.max(hi[i], e[i] + r + step * 2.5 + room[i]);
      }
    });
  }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1);
  const [nx, ny, nz] = n, row = nx, sheet = nx * ny;
  const grid = new Float32Array(nx * ny * nz);
  // Clothes have big grids, so look at blocks of 4 x 4 x 4 first. Far from the surface one look is enough for the whole block.
  const block = weigh ? 4 : 1, clear = weigh ? block * step * 1.4 : Infinity;
  for (let k = 0; k < nz; k += block) for (let j = 0; j < ny; j += block) for (let i = 0; i < nx; i += block) {
    const mid = (block - 1) / 2, d = weigh ? field(lo[0] + (i + mid) * step, lo[1] + (j + mid) * step, lo[2] + (k + mid) * step) : 0, far = Math.abs(d) > clear && !(limit && limit(lo[0] + (i + mid) * step, lo[1] + (j - 1) * step, 0) > -clear);
    for (let c = k; c < Math.min(k + block, nz); c++) for (let b = j; b < Math.min(j + block, ny); b++) for (let a = i; a < Math.min(i + block, nx); a++) {
      grid[a + b * row + c * sheet] = far ? d : field(lo[0] + a * step, lo[1] + b * step, lo[2] + c * step);
    }
  }

  // One corner of the skin for every small cube that the surface passes through
  const corner = new Int32Array(grid.length).fill(-1);
  const pos = [];
  const off = [0, 1, row, row + 1, sheet, sheet + 1, sheet + row, sheet + row + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const q = i + j * row + k * sheet;
        let inside = 0;
        for (let c = 0; c < 8; c++) if (grid[q + off[c]] < 0) inside++;
        if (!inside || inside === 8) continue;
        let x = 0, y = 0, z = 0, count = 0;
        for (const [c, d] of edges) {
          const u = grid[q + off[c]], v = grid[q + off[d]];
          if (u < 0 === v < 0) continue;
          const t = u / (u - v);
          x += mix(c & 1, d & 1, t);
          y += mix((c >> 1) & 1, (d >> 1) & 1, t);
          z += mix(c >> 2, d >> 2, t);
          count++;
        }
        corner[q] = pos.length / 3;
        pos.push(lo[0] + (i + x / count) * step, lo[1] + (j + y / count) * step, lo[2] + (k + z / count) * step);
      }
    }
  }
  const index = [];
  const face = (a, b, c, d, turned) => (turned ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c));
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const q = i + j * row + k * sheet, v = grid[q] < 0;
        if (v !== grid[q + 1] < 0) face(corner[q - row - sheet], corner[q - sheet], corner[q - row], corner[q], !v);
        if (v !== grid[q + row] < 0) face(corner[q - 1 - sheet], corner[q - sheet], corner[q - 1], corner[q], v);
        if (v !== grid[q + sheet] < 0) face(corner[q - 1 - row], corner[q - row], corner[q - 1], corner[q], !v);
      }
    }
  }

  const count = pos.length / 3, normal = new Float32Array(pos.length), colour = paint && new Float32Array(pos.length);
  const tone = new THREE.Color(), e = weigh ? 1.1 : step * 0.5;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e);
    const long = Math.hypot(gx, gy, gz) || 1;
    normal.set([gx / long, gy / long, gz / long], i * 3);
    if (paint) tone.set(paint(x, y, z, gy / long)).toArray(colour, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos.map((v) => v * scale), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  if (paint) g.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  if (edge) g.setAttribute("edge", new THREE.Float32BufferAttribute(Array.from({ length: count }, (_, i) => edge(...pos.slice(i * 3, i * 3 + 3))), 1));
  if (trim) g.setAttribute("trim", new THREE.Float32BufferAttribute(Array.from({ length: count }, (_, i) => trim(...pos.slice(i * 3, i * 3 + 3))), 1));
  g.setIndex(index);
  if (weigh) g.userData.field = field;

  if (weigh) {
    const which = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const top = weigh(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), sum = top.reduce((s, t) => s + t[1], 0);
      top.forEach(([bone, w], j) => { which[i * 4 + j] = bone; weight[i * 4 + j] = w / sum; });
    }
    g.setAttribute("skinIndex", new THREE.BufferAttribute(which, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4));
  }
  return g;
}
