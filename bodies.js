// The climbers' bodies: the skin, the face and the hair, and how clothes are fitted to them.
//
// body-data.js has eight bodies: four builds for the girl and four for the boy. They all have the same
// spots in the same order, so one set of pictures and bones works for every build.
// Measurements are the same as in clothes.js.

const LIMBS = BODY_DATA.bones;   // the bones from climber.js, then the head, hands, feet and forearms
const NECK = 15;                 // the head turns around this height

const unpack = (kind, words) => new kind(Uint8Array.from(atob(words), (c) => c.charCodeAt(0)).buffer);
const pictureOf = (() => {
  const loaded = {}, loader = new THREE.TextureLoader();
  return (name) => {
    if (!loaded[name]) {
      loaded[name] = loader.load(BODY_DATA.pictures[name]);
      loaded[name].anisotropy = 8;
      if (!name.endsWith("_relief")) loaded[name].colorSpace = THREE.SRGBColorSpace;
    }
    return loaded[name];
  };
})();

const SPOTS = BODY_DATA.count;
const bodyParts = {
  from: unpack(Uint16Array, BODY_DATA.from), index: unpack(Uint16Array, BODY_DATA.index), uv: unpack(Uint16Array, BODY_DATA.uv),
  bone: unpack(Uint8Array, BODY_DATA.bone), weight: unpack(Uint8Array, BODY_DATA.weight),
};
const mostlyOn = (i, ...names) => {
  let sum = 0;
  for (let k = 0; k < 4; k++) if (names.includes(LIMBS[bodyParts.bone[i * 4 + k]])) sum += bodyParts.weight[i * 4 + k] / 255;
  return sum;
};
// Which spots are on the head, hands and feet. Clothes never go there.
const onHead = Float32Array.from({ length: SPOTS }, (_, i) => mostlyOn(i, "head"));
const onHand = Float32Array.from({ length: SPOTS }, (_, i) => mostlyOn(i, "handLeft", "handRight"));
const onFoot = Float32Array.from({ length: SPOTS }, (_, i) => mostlyOn(i, "footLeft", "footRight"));

// One body: who is "girl" or "boy", and build is a number from 0 (fat) to 3 (ripped)
const bodyShape = (() => {
  const made = {};
  return (who, build) => {
    const key = who + build;
    if (made[key]) return made[key];
    const sex = who === "boy" ? "male" : "female", { from, index, uv, bone, weight } = bodyParts;
    const at = Float32Array.from(unpack(Int16Array, BODY_DATA.at[sex][build]), (v) => v * BODY_DATA.scale);
    const normal = new Float32Array(SPOTS * 3), a = V(), b = V(), c = V();
    for (let i = 0; i < index.length; i += 3) {
      const [p, q, r] = [from[index[i]], from[index[i + 1]], from[index[i + 2]]];
      a.fromArray(at, p * 3);
      b.fromArray(at, q * 3).sub(a);
      c.fromArray(at, r * 3).sub(a);
      b.cross(c);
      for (const s of [p, q, r]) { normal[s * 3] += b.x; normal[s * 3 + 1] += b.y; normal[s * 3 + 2] += b.z; }
    }
    for (let i = 0; i < SPOTS; i++) a.fromArray(normal, i * 3).normalize().toArray(normal, i * 3);

    const shade = unpack(Uint8Array, BODY_DATA.shade[sex][build]), n = from.length;
    const spread = (list, size, kind) => {
      const out = new kind(n * size);
      for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = list[from[i] * size + k];
      return out;
    };
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(spread(at, 3, Float32Array).map((v) => v * SIZE), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(spread(normal, 3, Float32Array), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2, true));
    geometry.setAttribute("shade", new THREE.BufferAttribute(spread(shade, 1, Uint8Array), 1, true));
    geometry.setAttribute("skinIndex", new THREE.BufferAttribute(spread(bone, 4, Uint8Array), 4));
    // The weights of a spot have to add up to exactly 1, or it is pulled out of place high up the tree
    const pull = spread(weight, 4, Float32Array);
    for (let i = 0; i < pull.length; i += 4) {
      const sum = pull[i] + pull[i + 1] + pull[i + 2] + pull[i + 3];
      for (let k = 0; k < 4; k++) pull[i + k] /= sum;
    }
    geometry.setAttribute("skinWeight", new THREE.BufferAttribute(pull, 4));
    return (made[key] = { key, who, build, at, normal, geometry });
  };
})();

// The skin takes the chosen colour. Folds are darker and redder.
const skinMaterial = (() => {
  const made = {};
  return (who, build) => {
    const sex = who === "boy" ? "male" : "female", ripped = build === 3, key = sex + ripped;
    if (!made[key]) {
      const m = made[key] = new THREE.MeshStandardMaterial({ map: pictureOf(sex + (ripped ? "_ripped" : "")), roughness: 0.56 });
      if (ripped) m.normalMap = pictureOf(sex + "_relief");   // the six pack and the muscles in the legs
      m.customProgramCacheKey = () => "skin" + ripped;
      m.onBeforeCompile = (shader) => {
        shader.vertexShader = ("attribute float shade; varying float vShade;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = shade;");
        shader.fragmentShader = ("varying float vShade;\n" + shader.fragmentShader).replace("#include <color_fragment>", `
          diffuseColor.rgb *= mix(vec3(0.60, 0.42, 0.37), vec3(1.0), smoothstep(0.1, 0.85, vShade));`);
      };
    }
    return made[key];
  };
})();

// ---------- Things that sit on the head: eyes, eyebrows, eyelashes and hair ----------

// Every spot of these hangs between three spots of the body, so they fit any face
const headThing = (() => {
  const parts = {}, made = {};
  return (name, body, squeeze, key = "") => {
    const id = name + body.key + key;
    if (made[id]) return made[id];
    const d = BODY_DATA.extras[name];
    const p = parts[name] = parts[name] || {
      ref: unpack(Uint16Array, d.ref), w: unpack(Float32Array, d.w), off: unpack(Int16Array, d.off),
      from: unpack(Uint16Array, d.from), uv: unpack(Uint16Array, d.uv), index: unpack(Uint16Array, d.index),
    };
    const spots = new Float32Array(d.n * 3), { at } = body, q = [0, 0, 0];
    for (let i = 0; i < d.n; i++) {
      const u = p.w[i * 2], v = p.w[i * 2 + 1], [a, b, c] = [p.ref[i * 3], p.ref[i * 3 + 1], p.ref[i * 3 + 2]];
      for (let k = 0; k < 3; k++) q[k] = at[a * 3 + k] * u + at[b * 3 + k] * v + at[c * 3 + k] * (1 - u - v) + p.off[i * 3 + k] / 1000;
      if (squeeze) squeeze(q);
      spots.set(q, i * 3);
    }
    const g = new THREE.BufferGeometry(), position = new Float32Array(p.from.length * 3);
    p.from.forEach((s, i) => { for (let k = 0; k < 3; k++) position[i * 3 + k] = spots[s * 3 + k]; });
    g.setAttribute("position", new THREE.BufferAttribute(position, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(p.uv, 2, true));
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    g.computeVertexNormals();
    return (made[id] = g);
  };
})();

// Where the eyes are, and how big the head is. Hats and sunglasses were drawn for a rounder head
// (see HEAD_DRAWN), and are stretched from that one to this one.
const HEAD_DRAWN = { wide: 10.7, top: 43.4, eyes: 29.7, front: -10, back: 12.2, apart: 3.95, lens: -9.9 };
function measureHead(body) {
  if (body.head) return body.head;
  const eyes = headThing("eyes", body).attributes.position, { at } = body;
  let [x, y, count, eyeFront] = [0, 0, 0, 0];
  for (let i = 0; i < eyes.count; i++) {
    if (eyes.getX(i) < 0) continue;
    x += eyes.getX(i); y += eyes.getY(i); count++;
    eyeFront = Math.min(eyeFront, eyes.getZ(i));
  }
  x /= count; y /= count;
  let [wide, top, front, back] = [0, 0, 0, 0];
  for (let i = 0; i < SPOTS; i++) {
    const h = at[i * 3 + 1];
    if (onHead[i] < 0.9 || h < y + 3.5) continue;   // above the eyebrows and ears
    wide = Math.max(wide, Math.abs(at[i * 3]));
    top = Math.max(top, h);
    front = Math.min(front, at[i * 3 + 2]);
    back = Math.max(back, at[i * 3 + 2]);
  }
  const o = HEAD_DRAWN, sx = wide / o.wide, sy = (top - y) / (o.top - o.eyes), sz = (back - front) / (o.back - o.front), s = x / o.apart;
  return (body.head = {
    hat: { scale: [sx * 1.08, sy, sz * 1.08], move: [0, y - o.eyes * sy, front - o.front * sz - (o.front + o.back) * sz * 0.04] },   // a little room all around
    eyes: { scale: [s, s, s], move: [0, y - o.eyes * s, eyeFront - 0.5 - o.lens * s] },
  });
}

// ---------- Fitting clothes ----------

// How far a spot is from the skin: below 0 is inside the body. It is worked out once for a grid of spots.
const GRID = { step: 1.6, lo: [-84, -118, -34], n: [106, 90, 43] };
function skinDistance(body) {
  if (body.distance) return body.distance;
  const { step, lo, n } = GRID, [nx, ny, nz] = n, { at, normal } = body, reach = 4, soft = 2.4;
  const sum = new Float32Array(nx * ny * nz), total = new Float32Array(sum.length);
  for (let i = 0; i < SPOTS; i++) {
    if ((onHead[i] > 0.6 && (at[i * 3 + 1] > 18 || at[i * 3 + 2] < -4)) || onHand[i] > 0.6 || onFoot[i] > 0.6) continue;
    const p = [0, 1, 2].map((k) => at[i * 3 + k]), m = [0, 1, 2].map((k) => normal[i * 3 + k]), c = p.map((v, k) => Math.round((v - lo[k]) / step));
    for (let z = Math.max(0, c[2] - reach); z <= Math.min(nz - 1, c[2] + reach); z++) {
      const dz = lo[2] + z * step - p[2];
      for (let y = Math.max(0, c[1] - reach); y <= Math.min(ny - 1, c[1] + reach); y++) {
        const dy = lo[1] + y * step - p[1];
        for (let x = Math.max(0, c[0] - reach), q = x + nx * (y + ny * z); x <= Math.min(nx - 1, c[0] + reach); x++, q++) {
          const dx = lo[0] + x * step - p[0], w = Math.exp(-(dx * dx + dy * dy + dz * dz) / (soft * soft)) + 1e-12;
          sum[q] += w * (dx * m[0] + dy * m[1] + dz * m[2]);
          total[q] += w;
        }
      }
    }
  }
  // Far from the skin there is nothing to measure: what can be reached from a corner is outside, the rest is inside
  for (let q = 0; q < sum.length; q++) sum[q] = total[q] ? clamp(sum[q] / total[q], -8, 8) : -8;
  const seen = new Uint8Array(sum.length), queue = [0];
  while (queue.length) {
    const q = queue.pop();
    if (q < 0 || q >= sum.length || seen[q] || (total[q] && sum[q] <= 0)) continue;
    seen[q] = 1;
    if (!total[q]) sum[q] = 8;
    queue.push(q - 1, q + 1, q - nx, q + nx, q - nx * ny, q + nx * ny);
  }
  body.distance = (x, y, z) => {
    const fx = (x - lo[0]) / step, fy = (y - lo[1]) / step, fz = (z - lo[2]) / step;
    const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx - 1 || iy >= ny - 1 || iz >= nz - 1) return 8;
    const u = fx - ix, v = fy - iy, w = fz - iz, q = ix + nx * (iy + ny * iz), up = nx, out = nx * ny;
    const row = (r) => sum[r] + (sum[r + 1] - sum[r]) * u;
    return mix(mix(row(q), row(q + up), v), mix(row(q + out), row(q + out + up), v), w);
  };
  return body.distance;
}

// How far the back sticks out at a height, for the braids that lie on it
function backAt(body, y) {
  body.back = body.back || Array.from({ length: 60 }, (_, i) => {
    let z = 26;
    while (z > 4 && skinDistance(body)(4, 18 - i, z) > 0) z -= 0.4;
    return z;
  });
  return body.back[clamp(Math.round(18 - y), 0, 59)];
}

// Cloth moves with the skin closest to it. Trouser legs only follow their own leg.
function skinWeights(body) {
  if (body.weigh) return body.weigh;
  const { at } = body, cell = 5, boxes = new Map(), boxOf = (x, y, z) => Math.round(x / cell) + 100 * (Math.round(y / cell) + 100 * Math.round(z / cell));
  for (let i = 0; i < SPOTS; i++) {
    if (onHead[i] > 0.6 || onFoot[i] > 0.6) continue;
    const b = boxOf(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]);
    if (!boxes.has(b)) boxes.set(b, []);
    boxes.get(b).push(i);
  }
  body.weigh = (x, y, z) => {
    const sums = new Float32Array(LIMBS.length), ownSide = y < -50;
    let found = [];
    for (let r = 1; r < 6 && found.length < 8; r++) {
      found = [];
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
        for (const s of boxes.get(boxOf(x + i * cell, y + j * cell, z + k * cell)) || []) if (!ownSide || at[s * 3] * x >= 0) found.push(s);
      }
    }
    const far = found.map((s) => (at[s * 3] - x) ** 2 + (at[s * 3 + 1] - y) ** 2 + (at[s * 3 + 2] - z) ** 2), near = Math.min(...far);
    found.forEach((s, i) => {
      const w = Math.exp((near - far[i]) / (1.5 + near * 0.45));
      if (w > 0.01) for (let k = 0; k < 4; k++) sums[bodyParts.bone[s * 4 + k]] += w * bodyParts.weight[s * 4 + k];
    });
    return [...sums].map((w, bone) => [bone, w]).filter((p) => p[1] > 0).sort((p, q) => q[1] - p[1]).slice(0, 4);
  };
  return body.weigh;
}

// Puts a spot on the skin, or a little above it
function onSkin(distance, spot, above = 0.3) {
  const p = [...spot];
  for (let i = 0; i < 6; i++) {
    const far = distance(...p) - above, slope = [0, 1, 2].map((k) => distance(...p.map((v, j) => v + (j === k) * 0.8)) - distance(...p.map((v, j) => v - (j === k) * 0.8)));
    const long = Math.hypot(...slope) || 1;
    for (let k = 0; k < 3; k++) p[k] -= (slope[k] / long) * far * 0.8;
  }
  return p;
}

// Makes a garment go around a body. Its own shape says where it is, like how long the sleeves are.
// Close clothes follow the skin. Loose ones keep their shape, and are only pushed out where the body is bigger.
function fitTo(body, garment, slot) {
  const { close, sleeveless, parts, edge } = garment, distance = skinDistance(body), pants = slot === "pants";
  const ease = garment.ease ?? (pants ? 0.9 : close ? 0.6 : 1.3), collar = parts.some((p) => p.fixed), past = 2;
  const wide = parts.filter((p) => !p.fixed).map((p) => (p.box ? { ...p, size: p.size.map((v) => v + 4) } : { ...p, ra: p.ra + 9, rb: (p.rb ?? p.ra) + 9 }));
  const reach = (x, y, z) => wide.reduce((d, p) => Math.min(d, partDistance(p, x, y, z * 0.5)), 1e9);   // a belly may stick out
  // Where the cloth ends. The shape goes on a little past that, so the end is a clean line on the skin.
  const holes = sleeveless ? garment.carve || [] : [];
  const trim = (x, y, z) => {
    let d = (close ? 0 : 0.4) - reach(x, y, z);
    if (pants) return Math.min(d, -27.5 - y);
    if (sleeveless) d = Math.min(d, Math.hypot(Math.abs(x) - 20.2, (y - 2.6) / (y > 2.6 ? 4 : 1.35)) - (y > 2.6 ? 9.8 : 8.4 + 1.4 * smooth((y + 5) / 7.6)));
    if (edge) d = Math.min(d, edge(x, y, z));
    else if (!sleeveless) d = Math.min(d, Math.hypot(x, (y - 14.6) / 1.15) - 7.4);
    return holes.reduce((least, p) => Math.min(least, partDistance(p, x, y, z)), d);
  };
  const trimmed = !collar && (close || !pants);
  const around = (x, y, z, d) => {
    let skin = distance(x, y, z) - ease;
    if (!pants) skin -= 1.9 * smooth((-y - 22) / 7);   // over the trousers
    if (skin < 4) skin = Math.max(skin, trimmed ? -trim(x, y, z) - past : reach(x, y, z));
    skin = Math.max(skin, pants ? y + 27.5 : y - 12.5);
    if (close) return skin;
    const k = clamp(0.5 + (d - skin) / 5, 0, 1);
    d = mix(d, skin, k) - 2.5 * k * (1 - k);
    return trimmed ? Math.max(d, -trim(x, y, z) - past) : d;
  };
  const straps = !garment.more ? [] : garment.more.flatMap((p) => {
    const bits = p.squash ? 1 : 3, at = (t) => onSkin(distance, p.a.map((v, k) => mix(v, p.b[k], t)));
    // Straps lie on the skin
    return Array.from({ length: bits }, (_, i) => ({ ...p, a: at(i / bits), b: at((i + 1) / bits) }));
  });
  return {
    ...garment, around, more: straps, weigh: skinWeights(body), room: [8, 6, 15], step: Math.min(garment.step || 1.2, close && !pants ? 0.85 : 1.2),
    ...(sleeveless && { carve: [] }), ...(trimmed && { trim: (x, y, z) => straps.reduce((d, p) => Math.max(d, 0.5 - partDistance(p, x, y, z)), trim(x, y, z)) }),
    ...(pants && { limit: (x, y) => (y < -46 ? 0.8 - Math.abs(x) : -9) }),   // the legs stay apart
  };
}

// Long hair moves with the head at the top and with the back lower down, and lies on top of the clothes
// Under a jacket the lower part is tucked in.
function hangingHair(body, geometry, above, tucked) {
  const g = geometry.clone(), p = g.attributes.position, distance = skinDistance(body), which = [], weight = [], head = LIMBS.indexOf("head"), chest = LIMBS.indexOf("chest");
  for (let i = 0; i < p.count; i++) {
    let spot = [p.getX(i), p.getY(i), p.getZ(i)];
    const down = smooth((20 - spot[1]) / 9), room = above * down;
    if (down && distance(...spot) < room) spot = onSkin(distance, spot, room);
    p.setXYZ(i, ...spot.map((v) => v * SIZE));
    which.push(head, chest, 0, 0);
    weight.push(1 - down, down, 0, 0);
  }
  if (tucked) {
    const high = [], { array } = g.index;
    for (let i = 0; i < array.length; i += 3) if (Math.max(...[0, 1, 2].map((k) => p.getY(array[i + k]))) > 9 * SIZE) high.push(array[i], array[i + 1], array[i + 2]);
    g.setIndex(high);
  }
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(which, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weight, 4));
  return g;
}

// Trousers stop under a long top, so they never poke through it
const underTop = { value: 0 };   // the height where they stop
function waistMaterial(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey() + "waist";
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.underTop = underTop;
    shader.vertexShader = ("varying float vUp;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvUp = position.y;");
    shader.fragmentShader = ("uniform float underTop; varying float vUp;\n" + shader.fragmentShader).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vUp > underTop) discard;");
  };
  return material;
}

// Leaves out the cloth past the trim
function trimMaterial(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey() + "trim";
  material.side = THREE.DoubleSide;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = ("attribute float trim; varying float vTrim;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvTrim = trim;");
    shader.fragmentShader = ("varying float vTrim;\n" + shader.fragmentShader).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vTrim < 0.0) discard;");
  };
  return material;
}

// Which spots of the body are under a garment. They are not drawn, so skin can never poke through.
function coveredSpots(body, garment, trim) {
  const deep = trim ? 0.5 : -0.45, inside = garment.userData.field, { at } = body;
  return Uint8Array.from({ length: SPOTS }, (_, i) => {
    const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
    if (onHead[i] > 0.6 || onHand[i] > 0.6 || (trim && trim(x, y, z) < (y > 0 ? 3 : 1))) return 0;
    return inside(x, y, z) < (Math.abs(x) < 3 && y > -70 && y < -40 ? 0.9 : deep) ? 1 : 0;
  });
}
