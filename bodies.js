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
      loaded[name] = loader.load(name === "strands" ? HAIR_DATA.picture : BODY_DATA.pictures[name]);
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

// Strong arms fold flat at the elbow. An extra bone that turns half as far as the forearm keeps them round there.
const ELBOWS = ["elbowLeft", "elbowRight"];   // these come after LIMBS in the skeleton
function roundElbows({ attributes: { skinIndex, skinWeight } }) {
  ["Left", "Right"].forEach((side, s) => {
    const upper = LIMBS.indexOf("arm" + side), lower = ["fore", "twist", "turn"].map((n) => LIMBS.indexOf(n + side)), elbow = LIMBS.length + s;
    for (let i = 0; i < skinIndex.count; i++) {
      const pull = [0, 1, 2, 3].map((k) => [skinIndex.array[i * 4 + k], skinWeight.array[i * 4 + k]]).filter((p) => p[1] > 0);
      const sum = (which) => pull.reduce((t, p) => t + (which(p[0]) ? p[1] : 0), 0), a = sum((b) => b === upper), b = sum((b) => lower.includes(b)), both = Math.min(a, b);
      if (both < 0.01) continue;
      for (const p of pull) { if (p[0] === upper) p[1] *= 1 - both / a; else if (lower.includes(p[0])) p[1] *= 1 - both / b; }
      pull.push([elbow, both * 2]);
      const most = pull.sort((p, q) => q[1] - p[1]).slice(0, 4), total = most.reduce((t, p) => t + p[1], 0);
      for (let k = 0; k < 4; k++) { skinIndex.array[i * 4 + k] = most[k] ? most[k][0] : 0; skinWeight.array[i * 4 + k] = most[k] ? most[k][1] / total : 0; }
    }
  });
}

// How the faces in body-data.js are changed, for the girl, the boy and some characters. Each line moves the skin around a spot, on both sides of the face:
// [across, height, depth], how far around it, and how much it moves. Across 0 is the middle, and -z is the front.
const FACES = {
  // The girl and the boy keep their own features. Their eyes are a little more open, as everyone's are
  girl: [
    [[2.95, 22.7, -11.2], 0.9, [0, -0.13, 0]],
    [[2.95, 25.5, -11.6], 0.9, [0, 0.17, 0]],
    [[6.4, 19, -8.2], 3.6, [-0.55, 0, 0.1]],          // slimmer cheeks and jaw, so that the bigger head does not look chubby
    [[5.6, 15.4, -6.5], 3.4, [-0.4, 0.1, 0]],
    [[7.6, 18, -4.5], 2.6, [-0.25, 0, 0]],
  ],
  boy: [
    [[3.2, 22.6, -13], 0.95, [0, -0.16, 0]],
    [[3.2, 25.2, -13.4], 1, [0, 0.32, 0]],
  ],
  nishka: [
    [[0, 25.4, -12.7], 1.6, [0, 0, 0.35]],            // a strong nose, that goes in beside the eyes
    [[0, 22.9, -13.5], 1.3, [0, 0, -0.35]],           // comes out in a straight line below them
    [[0, 21.5, -14.5], 1.6, [0, -0.03, -0.57]],        // and has a broad, round tip with a flat underside
    [[0.5, 20.4, -13.8], 0.9, [0.02, -0.12, -0.24]],
    [[1.4, 20.3, -12.8], 0.9, [0, -0.26, -0.07]],
    [[0.8, 21.2, -14], 1, [0.29, -0.07, 0]],
    [[1.5, 21, -12.8], 1, [0.34, -0.05, -0.05]],       // and wide nostrils
    [[0.8, 17.2, -12.7], 0.9, [0, -0.14, -0.28]],     // full lips
    [[1.4, 17.1, -12.4], 0.9, [0, -0.16, -0.1]],
    [[0.8, 18.5, -13], 0.7, [0, 0.07, -0.2]],
    [[2.95, 22.7, -11.2], 0.9, [0, -0.15, 0]],        // big eyes
    [[2.95, 25.5, -11.6], 0.9, [0, 0.18, 0]],
    [[1.6, 26.8, -12.2], 1.4, [0, 0.9, 0]],           // with straight eyebrows high above them
    [[4, 27.7, -11.2], 1.6, [0, 0.5, 0]],
    [[6.2, 19, -8.4], 3.8, [-0.75, 0, 0.1]],          // slim cheeks
    [[4.6, 18.2, -10.2], 2.2, [-0.1, 0, 0]],
    [[2.5, 18, -11.6], 1.7, [0.21, 0.12, 0]],        // a straight mouth
    [[5.4, 15.2, -6.5], 3.4, [-0.8, 0.3, 0]],         // a soft jaw
    [[7.4, 18, -5.5], 2.4, [-0.55, 0.1, 0]],
    [[4, 14.8, -9.4], 3.4, [-0.85, 0.4, 0.1]],        // and a small, round chin
    [[0, 13.8, -11.2], 1.6, [0, 0.3, 0]],
    [[0, 15.2, -11.6], 1.5, [0, 0, -0.2]],
    [[7.6, 22.4, -5.8], 3.3, [-0.6, 0, 0]],           // and narrower across the cheekbones
    [[2.7, 15.9, -8.4], 1.5, [0.32, -0.13, 0]],       // a clear edge along the jaw, from the chin to the ear
    [[4.1, 16.9, -6], 1.6, [0.52, -0.13, 0]],
    [[5.2, 18, -3.8], 1.7, [0.58, -0.13, 0.13]],
    [[2.2, 13.8, -6.8], 1.7, [-0.58, 0.9, 0]],        // with the skin below it further in and up
    [[3.2, 14.8, -4.6], 1.8, [-0.9, 0.7, 0.13]],
    [[4.4, 15.8, -2.6], 1.8, [-0.9, 0.4, 0.13]],
    [[0, 13.7, -6.8], 1.7, [0, 1.05, 0]],
    [[0, 12.9, -5], 1.2, [0, 0.4, 0.5]],
    [[10.2, 23.8, -1], 2.2, [-0.75, 0, 0]],           // ears that lie close to the head
    [[10, 20.8, -1.5], 2.2, [-0.7, 0, 0]],
  ],
};
// Bigger heads, so that everyone's is about as big as Jay's. They grow from the top of the neck, so the chin stays where it is.
// The girl and the boy have one number for each build. The ripped guy grows more: his head is smaller in body-data.js.
const HEAD_SIZE = { nishka: 1.2, girl: [1.2, 1.2, 1.2, 1.2], boy: [1.13, 1.13, 1.13, 1.35] }, HEAD_FROM = [0, 13, 0];
function growHead(at, size, collar) {
  for (let i = 0; i < at.length; i += 3) {
    // After the spots of the skin come some inside the head and neck, that hold the eyes. Those have no bones
    const share = i < SPOTS * 3 ? onHead[i / 3] * (collar ? smooth((at[i + 1] - 7) / 5) : 1) : smooth((at[i + 1] - 8) / 6);   // collar: stay as slim as before in there
    for (let k = 0; k < 3; k++) at[i + k] += (at[i + k] - HEAD_FROM[k]) * (size - 1) * share;
  }
}
// Shorter necks: the head comes down by this much, and the neck is pressed together under it
const NECK_SHORTER = { nishka: 4, girl: [1.5, 2.5, 4, 1.8], boy: [0, 0, 0, 0] };
const forBuild = (numbers, build) => (Array.isArray(numbers) ? numbers[build] : numbers);
function lowerHead(at, down) {
  for (let i = 0; i < at.length; i += 3) at[i + 1] -= down * Math.max(smooth((at[i + 1] - 3) / 11), i < SPOTS * 3 ? onHead[i / 3] : 0);
}
// The ripped girl's face and neck go most of the way to those of the fit girl: in body-data.js her cheeks are hollow
// under the cheekbones, and the neck has hard edges up to the jaw. Returns how much, for each spot.
const SOFTER = 0.65;
function softerFace(at) {
  const fit = Float32Array.from(unpack(Int16Array, BODY_DATA.at.female[2]), (v) => v * BODY_DATA.scale), share = new Float32Array(SPOTS);
  const lower = 0.5;   // the fit girl's head is this much higher
  for (let i = 0; i < SPOTS; i++) {
    const y = at[i * 3 + 1], much = share[i] = SOFTER * smooth((y - 1) / 6) * smooth((12 - Math.abs(at[i * 3])) / 4);
    for (let k = 0; k < 3; k++) at[i * 3 + k] += (fit[i * 3 + k] - (k === 1 ? lower * smooth(y / 14) : 0) - at[i * 3 + k]) * much;
    // The throat goes in and up under the chin, so that the jaw has a line of its own there
    const [x, h, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]], throat = Math.exp(-((x / 5) ** 2 + ((h - 10.3) / 3.2) ** 2 + ((z + 5) / 3.6) ** 2));
    at[i * 3 + 1] += 0.9 * throat; at[i * 3 + 2] += 1.3 * throat;
  }
  return share;
}
// Some characters need more than that: a function that moves the spots of the whole body, see alex.js
const RESHAPED = {};
// How much the muscles of a lifted arm swell, for characters with thinner arms than the ripped guy. 1 is as much as his
const LIFTED = {};
// How thick the arms of the ripped girl and boy are when they are lifted without reaching far, like for a wave.
// swell: how much the muscles still swell then. 1 is as much as in an arm that reaches for a hold
const SLIM_ARMS = { girl: { arm: 0.84, elbow: 0.88, fore: 0.9 }, boy: { arm: 0.88, elbow: 0.86, fore: 0.89, swell: 0.45 } };
// And marks on the skin, such as stubble: a function that adds them to the material. "paint" in own says how strong they are
const PAINTED = {};
// like: the body that the lines were written for, if that is another build. size: how big this head is next to that one
function shapeFace(at, face, like, size = 1) {
  const spots = like || at;
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [spots[i], spots[i + 1], spots[i + 2]], s = x < 0 ? -1 : 1;
    if (y < (like ? 8 : 11) || Math.abs(x) > 12) continue;
    const share = like ? size * smooth((y - 8) / 4) : 1;   // nothing on the neck
    for (const [[mx, my, mz], wide, move] of FACES[face]) {
      // Both sides pull in the middle, so that nothing jumps there
      for (const side of mx ? [1, -1] : [1]) {
        const w = Math.exp(-((x * s - mx * side) ** 2 + (y - my) ** 2 + (z - mz) ** 2) / (wide * wide)) * share;
        if (w < 0.002) continue;
        at[i] += s * side * move[0] * w; at[i + 1] += move[1] * w; at[i + 2] += move[2] * w;
      }
    }
  }
}

// Straight legs. In the data the knees and calves lie outside the line from the hip to the ankle, which looks bow-legged.
// Each row is a height, and how far the leg goes in there. Thighs that touch stay on their own side of the middle.
const LEG_LINE = [[-52, 0], [-74, 0.7], [-84, 1.3], [-90, 1.2], [-107, 0]];
function straightenLegs(at) {
  for (let i = 0; i < at.length; i += 3) {
    const y = at[i + 1], k = LEG_LINE.findIndex((row) => y > row[0]);
    if (k < 1) continue;
    const [[above, a], [below, b]] = [LEG_LINE[k - 1], LEG_LINE[k]];
    at[i] -= Math.sign(at[i]) * mix(a, b, smooth((above - y) / (above - below))) * smooth(Math.abs(at[i]) / 6);
  }
  return at;
}

// The fit guy has the arms and the torso of the ripped guy, but without the lines between the muscles, and his arms are a
// little thinner. In the data his own arms are like tubes, nearly as thick at the elbow as at the shoulder, and his waist is wide.
const FIT = { arms: 0.93, smooth: [14, 40] };   // how thick the arms are, and how much the arms and the torso are smoothed
function fitShape(at) {
  const ripped = Float32Array.from(unpack(Int16Array, BODY_DATA.at.male[3]), (v) => v * BODY_DATA.scale), { from, index } = bodyParts;
  const bones = ["Left", "Right"].flatMap((s) => ["arm" + s, "fore" + s, "twist" + s, "turn" + s]);
  const onArm = Float32Array.from({ length: SPOTS }, (_, i) => smooth((mostlyOn(i, ...bones) - 0.3) / 0.6) * smooth((Math.abs(at[i * 3]) - 16) / 12));
  // How much of the ripped guy each spot gets. The head, hands and legs stay his own
  const share = Float32Array.from({ length: SPOTS }, (_, i) => {
    const x = Math.abs(at[i * 3]), y = at[i * 3 + 1];
    return (1 - smooth((x - 68) / 9)) * (1 - onHand[i]) * (1 - onHead[i]) * smooth((13 - y) / 7) * smooth((y + 58) / 16);
  });
  const near = Array.from({ length: SPOTS }, () => new Set());
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) {
    const p = from[index[i + k]], q = from[index[i + (k + 1) % 3]];
    if (share[p] || share[q]) { near[p].add(q); near[q].add(p); }
  }
  // Every spot moves to the middle of the ones around it, and then nearly as far back, so that the lines go but nothing shrinks
  const skin = [...share.keys()].filter((i) => share[i]);
  for (let step = 0; step < FIT.smooth[1] * 2; step++) {
    const was = ripped.slice(), much = step % 2 ? -0.53 : 0.5, all = step < FIT.smooth[0] * 2;
    for (const i of skin) if (all || onArm[i] < 1) for (let k = 0; k < 3; k++) {
      let sum = 0;
      for (const j of near[i]) sum += was[j * 3 + k];
      ripped[i * 3 + k] += (sum / near[i].size - was[i * 3 + k]) * much * (all ? 1 : 1 - onArm[i]);
    }
  }
  // The middle of the arm, for each step along it
  const middle = Array.from({ length: 90 }, () => [99, -99, 99, -99]);
  for (const i of skin) if (onArm[i]) for (let x = Math.round(Math.abs(ripped[i * 3])) - 2, n = 0; n < 5; n++, x++) {
    const m = middle[clamp(x, 0, 89)], y = ripped[i * 3 + 1], z = ripped[i * 3 + 2];
    m[0] = Math.min(m[0], y); m[1] = Math.max(m[1], y); m[2] = Math.min(m[2], z); m[3] = Math.max(m[3], z);
  }
  for (const i of skin) {
    // His chest sticks out less, and his belly button stays at its own height: the skin around it would be stretched
    const trunk = 1 - onArm[i], own = [0, 0.75 * trunk * smooth((-10 - at[i * 3 + 1]) / 12), 0.5 * trunk * smooth((-2 - at[i * 3 + 2]) / 6)];
    const x = clamp(Math.abs(ripped[i * 3]), 0, 88.9), a = middle[Math.floor(x)], b = middle[Math.floor(x) + 1];
    for (let k = 0; k < 3; k++) {
      const m = k && mix(a[k * 2 - 2] + a[k * 2 - 1], b[k * 2 - 2] + b[k * 2 - 1], x % 1) / 2, to = mix(ripped[i * 3 + k], at[i * 3 + k], own[k]);
      at[i * 3 + k] = mix(at[i * 3 + k], k ? m + (to - m) * mix(1, FIT.arms, onArm[i]) : to, share[i]);
    }
  }
}

// Characters whose whole body has another shape, with the same spots as the eight bodies
const WHOLE_BODIES = { jay: JAY_DATA };

// One body: who is "girl" or "boy", and build is a number from 0 (fat) to 3 (ripped).
// face is the face of a character, or nothing for the girl's and the boy's own.
const bodyShape = (() => {
  const made = {};
  return (who, build, face = "") => {
    const key = who + build + face;
    if (made[key]) return made[key];
    const sex = who === "boy" ? "male" : "female", { from, index, uv, bone, weight } = bodyParts;
    const whole = WHOLE_BODIES[face], at = straightenLegs(Float32Array.from(unpack(Int16Array, whole ? whole.at : BODY_DATA.at[sex][build]), (v) => v * BODY_DATA.scale));
    if (sex === "male" && build === 2 && !whole) fitShape(at);
    const ordinary = RESHAPED[face] && at.slice();
    if (FACES[face]) shapeFace(at, face);
    const own = face || who, before = ordinary || at.slice();   // own: whose face it is
    const softer = !face && who === "girl" && build === 3 && softerFace(at);
    if (!face) shapeFace(at, who, Float32Array.from(unpack(Int16Array, BODY_DATA.at[sex][2]), (v) => v * BODY_DATA.scale), who === "boy" && build === 3 ? 0.83 : 1);
    if (RESHAPED[face]) RESHAPED[face](at);
    const headSize = forBuild(HEAD_SIZE[own], build) || 1;
    if (headSize !== 1) growHead(at, headSize, !face);
    const headDown = forBuild(NECK_SHORTER[own], build) || 0;
    if (headDown) lowerHead(at, headDown);
    const a = V(), b = V(), c = V();
    const normalsOf = (at) => {
      const normal = new Float32Array(SPOTS * 3);
      for (let i = 0; i < index.length; i += 3) {
        const [p, q, r] = [from[index[i]], from[index[i + 1]], from[index[i + 2]]];
        a.fromArray(at, p * 3);
        b.fromArray(at, q * 3).sub(a);
        c.fromArray(at, r * 3).sub(a);
        b.cross(c);
        for (const s of [p, q, r]) { normal[s * 3] += b.x; normal[s * 3 + 1] += b.y; normal[s * 3 + 2] += b.z; }
      }
      for (let i = 0; i < SPOTS; i++) a.fromArray(normal, i * 3).normalize().toArray(normal, i * 3);
      return normal;
    };
    const normal = normalsOf(at);

    const shade = unpack(Uint8Array, whole ? whole.shade : BODY_DATA.shade[sex][build]), n = from.length;
    if (softer) unpack(Uint8Array, BODY_DATA.shade[sex][2]).forEach((v, i) => { shade[i] = mix(shade[i], v, softer[i]); });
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
    const strong = sex === "male" && build >= 2 && !whole;
    if (strong) roundElbows(geometry);
    // The ripped guy's arms have other shapes when they are lifted: to the side (left arm, right arm), and up (left arm, right arm)
    if (build === 3 && BODY_DATA.lifted[sex]) {
      const change = (to, was, size) => [-1, 1].map((side) => new THREE.BufferAttribute(spread(to.map((v, i) => (at[i - (i % 3)] * side > 0 ? (v - was[i]) * size : 0)), 3, Float32Array), 3));
      const shapes = made[key + "lifted"] = BODY_DATA.lifted[sex].map((words) => straightenLegs(Float32Array.from(unpack(Int16Array, words), (v) => v * BODY_DATA.scale)));
      for (const to of shapes) for (let i = 0; i < to.length; i++) to[i] = at[i] + (to[i] - before[i]) * (LIFTED[face] ?? 1);   // the same change for the lifted arms
      geometry.morphAttributes.position = shapes.flatMap((to) => change(to, at, SIZE));
      geometry.morphAttributes.normal = shapes.flatMap((to) => change(normalsOf(to), normal, 1));
      geometry.morphTargetsRelative = true;
    }
    // How the skin moves when the hands relax or open: for each corner in "list", which hand it is on and the way it goes
    let hands;
    const handShapes = () => {
      if (hands) return hands;
      const spots = unpack(Uint16Array, OPEN_HANDS.spots), touched = new Uint8Array(SPOTS);
      for (const s of spots) touched[s] = 1;
      const list = [];
      for (let i = 0; i < n; i++) if (touched[from[i]]) list.push(i);
      const ways = [RELAXED_HANDS, OPEN_HANDS].map((all) => {
        const move = unpack(Int16Array, all[sex]), to = at.slice();
        spots.forEach((s, i) => { for (let k = 0; k < 3; k++) to[s * 3 + k] += move[i * 3 + k] * OPEN_HANDS.scale; });
        const turned = normalsOf(to), pick = (now, was, size) => Float32Array.from({ length: list.length * 3 }, (_, j) => {
          const s = from[list[(j / 3) | 0]] * 3 + (j % 3);
          return (now[s] - was[s]) * size;
        });
        return { position: pick(to, at, SIZE), normal: pick(turned, normal, 1) };
      });
      return (hands = { list, side: list.map((i) => (at[from[i] * 3] > 0 ? 1 : 0)), relaxed: ways[0], open: ways[1] });
    };
    return (made[key] = { key, who, build, strong, headSize, headDown, at, normal, geometry, handShapes, slim: build === 3 && !face && SLIM_ARMS[who], lifted: made[key + "lifted"] });
  };
})();

// The pictures of the skin have short hairs on the scalp. This is where those are, for a climber who is bald: there the
// skin gets the colour of the temple. In the pictures the scalp is left of the face.
function scalpOf({ at }) {
  const { from, uv } = bodyParts;
  return Float32Array.from(from, (spot, i) => {
    const across = uv[i * 2] / 65535, side = Math.abs(1 - uv[i * 2 + 1] / 65535 - 0.514);
    return smooth((onHead[spot] - 0.1) / 0.4) * smooth((at[spot * 3 + 1] - 12) / 6) * (1 - smooth((across - mix(0.79, 0.9, smooth((side - 0.09) / 0.13))) / 0.04));
  });
}

// Freckles over the nose and the cheeks, and a few moles: how much of each colour of the skin stays. They are drawn once, into a
// picture of a part of the skin (from, size). Drawn anew in every frame, the small ones come and go between the pixels, and seem to move.
const FRECKLES = { from: [0.79, 0.3552], size: [0.16, 0.256], pixels: [800, 1280] };
const NO_FRECKLES = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
NO_FRECKLES.needsUpdate = true;
const FRECKLE_SHADER = `
  varying vec2 at01;
  // p is a place in the picture of the skin, that lies on its side: x goes down the face, y to the side
  vec3 frecklesAt(vec2 p) {
    vec3 colour = vec3(1.0);
    // Three layers: tiny, middle and big ones, the bigger the rarer. They lie in loose groups, and each has its own size, shape and colour, from faint tan to brown.
    vec2 from = p - vec2(0.872, 0.4832);
    float groups = 0.75 + 0.5 * sin(p.x * 310.0 + 2.0 * sin(p.y * 170.0)) * sin(p.y * 260.0 + 1.7 * sin(p.x * 210.0));
    for (int i = 0; i < 3; i++) {
      float grid = i == 0 ? 520.0 : i == 1 ? 330.0 : 215.0, wide = i == 0 ? 1.0 : i == 1 ? 1.5 : 1.2;
      vec2 at = p * grid + float(i) * 0.37, cell = floor(at);
      vec4 chance = fract(sin(vec4(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(113.5, 271.9)), dot(cell, vec2(246.1, 124.6))) + float(i)) * 43758.5453);
      float many = groups * exp(-from.x * from.x / (0.0006 * wide) - from.y * from.y / (0.0024 * wide)) * (i == 0 ? 1.2 : i == 1 ? 1.0 : 0.42);
      vec2 off = fract(at) - 0.3 - chance.xy * 0.4;
      float turn = chance.w * 6.283, dark = fract(chance.z * 13.7 + chance.x * 3.1), size = mix(0.12, 0.3, pow(fract(chance.w * 7.9 + chance.y), 1.6));
      off = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * off * vec2(1.0, 1.0 + 0.45 * chance.x);
      float edge = size * (1.0 + 0.07 * sin(2.0 * atan(off.y, off.x) + turn * 5.0) + 0.05 * sin(5.0 * atan(off.y, off.x) + turn * 9.0));   // not quite round
      float spot = 1.0 - smoothstep(edge * mix(0.1, 0.55, dark), edge * 1.15, length(off));   // the faint ones have softer edges
      colour *= mix(vec3(1.0), mix(vec3(0.86, 0.66, 0.5), vec3(0.5, 0.3, 0.2), dark * dark * dark), mix(0.35, 0.95, dark) * spot * step(chance.z, many) * smoothstep(0.026, 0.008, from.x));
    }
    float mole = min(min(length(p - vec2(0.8113, 0.4497)), length(p - vec2(0.862, 0.5215))), length(p - vec2(0.947, 0.4538)));
    colour *= mix(vec3(0.5, 0.36, 0.3), vec3(1.0), smoothstep(0.0006, 0.0011, mole));
    return colour;
  }
  void main() {
    vec2 pixel = 1.0 / vec2(PIXELS), inside = step(pixel * 2.0, at01) * step(at01, 1.0 - pixel * 2.0);
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 16; i++) sum += frecklesAt(vec2(FROM) + vec2(SIZE) * (at01 + pixel * (vec2(i % 4, i / 4) - 1.5) / 4.0));
    gl_FragColor = vec4(mix(vec3(1.0), sum / 16.0, inside.x * inside.y), 1.0);   // plain skin at the rim, and so all around
  }`;
const frecklePicture = (() => {
  let made;
  return () => {
    if (made) return made;
    const [wide, high] = FRECKLES.pixels, target = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false }), data = new Uint8Array(wide * high * 4);
    const material = new THREE.ShaderMaterial({
      depthTest: false, vertexShader: "varying vec2 at01; void main() { at01 = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: FRECKLE_SHADER.replace("PIXELS", FRECKLES.pixels.map((v) => v + ".0")).replace("FROM", FRECKLES.from).replace("SIZE", FRECKLES.size),
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), scene = new THREE.Scene(), was = renderer.getRenderTarget();
    sheet.frustumCulled = false;
    scene.add(sheet);
    renderer.setRenderTarget(target);
    renderer.render(scene, new THREE.Camera());
    renderer.readRenderTargetPixels(target, 0, 0, wide, high, data);   // a copy that stays when a phone clears its graphics card
    renderer.setRenderTarget(was);
    for (const thing of [target, material, sheet.geometry]) thing.dispose();
    made = new THREE.DataTexture(data, wide, high);
    Object.assign(made, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
    return made;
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
        shader.vertexShader = ("attribute float shade, bald; varying float vShade, vBald;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = shade; vBald = bald;");
        shader.fragmentShader = ("uniform vec3 lipColour; uniform float freckles, softNose; uniform sampler2D freckleMap; varying float vShade, vBald;\n" + shader.fragmentShader).replace("#include <map_fragment>", `#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * textureLod(map, vec2(0.9, 0.771), 3.0).rgb, vBald);
          // The picture has dark sides painted on the nose, which make it look thin. A character can have a softer one: plain skin there, and paler nostrils
          vec2 onNose = vec2(vMapUv.x, abs(vMapUv.y - 0.4832));
          float plain = smoothstep(0.826, 0.838, onNose.x) * (1.0 - 0.3 * smoothstep(0.873, 0.877, onNose.x)) * (1.0 - smoothstep(0.888, 0.892, onNose.x)) * (1.0 - smoothstep(0.024, 0.03, onNose.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * textureLod(map, vec2(0.87, 0.445), 3.0).rgb, softNose * plain * 0.92);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.98, 0.87, 0.84), softNose * exp(-pow((onNose.x - 0.866) / 0.016, 2.0) - pow(onNose.y / 0.026, 2.0)));   // a little pinker
          // The lips of a character can have their own colour. The picture lies on its side here: x goes down the face, y to the side.
          vec2 fromMouth = vMapUv - vec2(0.9128, 0.4832);
          float side = min(abs(fromMouth.y) / 0.0205, 1.0), lipEdge = fromMouth.x > 0.0 ? 0.0118 * (1.0 - side * side * side) : 0.0205 * (1.0 - pow(side, 1.8)) - 0.002 * exp(-side * side * 40.0);
          float lips = 1.0 - smoothstep(-0.0025, 0.0008, abs(fromMouth.x) - lipEdge);
          diffuseColor.rgb = mix(diffuseColor.rgb, lipColour * mix(vec3(0.88, 0.76, 0.88), vec3(1.0), smoothstep(-0.002, 0.002, fromMouth.x)) * (0.4 + texture2D(map, vMapUv).g), 0.8 * lips * step(0.001, lipColour.r));
          // From further away they melt into the skin, so there they are darker
          vec2 onFace = (vMapUv - vec2(${FRECKLES.from})) / vec2(${FRECKLES.size});
          float perPixel = length(fwidth(onFace) * vec2(${FRECKLES.pixels}));
          diffuseColor.rgb *= pow(texture2D(freckleMap, onFace).rgb, vec3(freckles * (1.0 + 1.3 * smoothstep(1.5, 7.0, perPixel))));`).replace("#include <color_fragment>", `
          diffuseColor.rgb *= mix(vec3(0.60, 0.42, 0.37), vec3(1.0), smoothstep(0.1, 0.85, vShade));`);
      };
    }
    return made[key];
  };
})();

// ---------- Things that sit on the head: eyes, eyebrows, eyelashes and hair ----------

// What else the girl's and the boy's faces have. Characters have their own, see "own" in characters.js.
// lipsTo: the colour that the lips go to from the colour of the skin, and how far
const CLIMBER_FACES = {
  girl: { browsFull: 1.15, lashes: 1.12, lashesSide: 0.9, softNose: 0.4, lipsTo: ["#c44a60", 0.35] },
  boy: { browsFull: 1.2, lashes: 0.9, lashesSide: 0.6, softNose: 0.4, lipsTo: ["#b8565a", 0.22] },
};
// Makes eyelashes longer: what is far from the middle of the eye moves out. The roots stay where they are.
// sides: the same for the upper ones at the outer corners of the eyes
function longLashes(body, times, sides = times) {
  const middle = [0, 0, 0], { array } = headThing("eyes", body).attributes.position;
  for (let i = 0; i < array.length; i += 3) { middle[0] += Math.abs(array[i]); middle[1] += array[i + 1]; middle[2] += array[i + 2]; }
  const [x, y, z] = middle.map((v) => (v * 3) / array.length), from = (q) => [q[0] - Math.sign(q[0]) * x, q[1] - y, q[2] - z];
  const lashes = headThing("lashes", body).attributes.position.array, far = [];
  for (let i = 0; i < lashes.length; i += 3) far.push(Math.hypot(...from(lashes.subarray(i, i + 3))));
  const root = far.sort((a, b) => a - b)[Math.floor(far.length * 0.35)];
  return headThing("lashes", body, (q) => {
    const d = from(q), r = Math.hypot(...d), out = sides !== times && d[1] > -0.1 ? THREE.MathUtils.smoothstep(Math.sign(q[0]) * d[0], root * 0.55, root * 1.05) : 0;
    const more = Math.max(0, r - root * (1 + out * 0.08)) * (times + (sides - times) * out - 1) / r;
    d.forEach((v, k) => { q[k] += v * more; });
  }, "long" + times + "," + sides);
}
// Makes eyebrows straighter: the outer ends go up by this much, and the ends at the nose a little
function straightBrows(kind, body, up) {
  return headThing(kind, body, (q) => {
    const along = (Math.abs(q[0]) / body.headSize - 3) / 2.8, lift = body.headSize * up * along ** 2 * (along < 0 ? 0.3 : 1);
    q[1] += lift;
    if (along > 0) { q[0] += Math.sign(q[0]) * lift * 0.12; q[2] -= lift * 0.22; }   // stays on top of the skin
  }, "straight" + up);
}
// A character with a whole body of their own can have eyebrows of their own too: a patch on the skin for each, with a picture of the hairs
const ownBrows = (() => {
  const made = {};
  return (name) => {
    const d = (WHOLE_BODIES[name] || {}).brows;
    if (!d || made[name]) return made[name];
    const { across, down } = d, uv = [], index = [];
    for (let side = 0; side < 2; side++) for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) {
      uv.push(x / (across - 1), 1 - (y / (down - 1) + side) / 2);
      const i = (side * down + y) * across + x;
      if (x && y) for (const t of [[i, i - 1, i - across], [i - 1, i - across - 1, i - across]]) index.push(...(side ? t : t.reverse()));   // the front of both looks forward
    }
    const geometry = new THREE.BufferGeometry(), map = new THREE.TextureLoader().load(d.picture);
    geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(unpack(Int16Array, d.at), (v) => v * BODY_DATA.scale), 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    // Lit like the forehead, that looks forward and a little to the side
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from(geometry.attributes.position.array, (v, i) => [v * 0.09, 0.1, -0.95][i % 3]), 3));
    geometry.setIndex(index);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return (made[name] = { geometry, map });
  };
})();
// Getting a picture ready takes a moment, and until then the skin is black. So all of them are made ready when the game opens,
// not when a climber is first picked.
Object.keys(BODY_DATA.pictures).forEach(pictureOf);
Object.keys(WHOLE_BODIES).forEach(ownBrows);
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
      for (let k = 0; k < 3; k++) q[k] = at[a * 3 + k] * u + at[b * 3 + k] * v + at[c * 3 + k] * (1 - u - v) + p.off[i * 3 + k] / 1000 * body.headSize;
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

// The same for a jacket, whose cloth does not follow the skin
function clothBack(spots) {
  const back = Array(60).fill(0);
  for (let i = 0; i < spots.length; i += 3) {
    const at = Math.round(18 - spots[i + 1]);
    if (Math.abs(spots[i]) > 11 || at < -1 || at > 60) continue;
    for (let k = Math.max(at - 1, 0); k <= Math.min(at + 1, 59); k++) back[k] = Math.max(back[k], spots[i + 2]);
  }
  return { back };
}

// Cloth moves with the skin closest to it. Trouser legs only follow their own leg.
const LEG_SIDE = { thighLeft: -1, shinLeft: -1, thighRight: 1, shinRight: 1 };
function skinWeights(body) {
  if (body.weigh) return body.weigh;
  const { at } = body, cell = 5, boxes = new Map(), boxOf = (x, y, z) => Math.round(x / cell) + 100 * (Math.round(y / cell) + 100 * Math.round(z / cell));
  for (let i = 0; i < SPOTS; i++) {
    if (onHead[i] > 0.6 || onFoot[i] > 0.6) continue;
    const b = boxOf(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]);
    if (!boxes.has(b)) boxes.set(b, []);
    boxes.get(b).push(i);
  }
  // Which leg a spot is on: below 0 is the left one. Its place does not tell, because thighs that touch go a little past the middle.
  const legOf = Float32Array.from({ length: SPOTS }, (_, i) => {
    let side = 0;
    for (let k = 0; k < 4; k++) side += bodyParts.weight[i * 4 + k] * (LEG_SIDE[LIMBS[bodyParts.bone[i * 4 + k]]] || 0);
    return side;
  });
  // The spots around a place, and how much each of them counts
  body.around = (x, y, z) => {
    const other = smooth((y + 46) / 5);   // how much the other leg counts: nothing below the crotch, or the cloth would stretch from leg to leg
    let found = [];
    for (let r = 1; r < 6 && found.length < 8; r++) {
      found = [];
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
        for (const s of boxes.get(boxOf(x + i * cell, y + j * cell, z + k * cell)) || []) if (other || legOf[s] * x >= 0) found.push(s);
      }
    }
    const far = found.map((s) => (at[s * 3] - x) ** 2 + (at[s * 3 + 1] - y) ** 2 + (at[s * 3 + 2] - z) ** 2), near = Math.min(...far);
    return found.map((s, i) => [s, Math.exp((near - far[i]) / (1.5 + near * 0.45)) * (legOf[s] * x < 0 ? other : 1)]).filter((p) => p[1] > 0.01);
  };
  body.weigh = (x, y, z) => {
    const sums = new Float32Array(LIMBS.length);
    for (const [s, w] of body.around(x, y, z)) for (let k = 0; k < 4; k++) sums[bodyParts.bone[s * 4 + k]] += w * bodyParts.weight[s * 4 + k];
    return [...sums].map((w, bone) => [bone, w]).filter((p) => p[1] > 0).sort((p, q) => q[1] - p[1]).slice(0, 4);
  };
  return body.weigh;
}

// A top changes with the arms in it: see "lifted" in bodyShape()
function liftSleeves(garment, body) {
  if (body.strong) roundElbows(garment);   // sleeves bend like the arms in them
  if (!body.lifted) return;
  skinWeights(body);
  if (!body.strong) roundElbows(garment);
  const { rest, position, normal } = garment.attributes, n = position.count, moves = body.lifted.map(() => new Float32Array(n * 3));
  for (let i = 0; i < n; i++) {
    const x = rest.array[i * 3], y = rest.array[i * 3 + 1], z = rest.array[i * 3 + 2];
    if (y < -30) continue;
    const spots = body.around(x, y, z), sum = spots.reduce((t, p) => t + p[1], 0);
    moves.forEach((move, j) => { for (const [s, w] of spots) for (let k = 0; k < 3; k++) move[i * 3 + k] += ((body.lifted[j][s * 3 + k] - body.at[s * 3 + k]) * w * SIZE) / sum; });
  }
  const g = new THREE.BufferGeometry(), normalsWith = (move) => {
    g.setAttribute("position", new THREE.BufferAttribute(position.array.map((v, i) => v + (move ? move[i] : 0)), 3));
    g.computeVertexNormals();
    return g.attributes.normal.array.slice();
  };
  g.setIndex(garment.index);
  const plain = normalsWith(), sides = (list) => [-1, 1].map((side) => new THREE.BufferAttribute(list.map((v, i) => (position.array[i - (i % 3)] * side > 0 ? v : 0)), 3));
  garment.morphAttributes.position = moves.flatMap(sides);
  garment.morphAttributes.normal = moves.flatMap((move) => sides(normalsWith(move).map((v, i) => v - plain[i])));
  garment.morphTargetsRelative = true;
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

// How wide the hips and legs of a body are, every 2 down from the hips: [inside, outside, front, back]
function legsOf(body) {
  if (body.legs) return body.legs;
  const { at } = body, rows = Array.from({ length: 36 }, () => [99, 0, 99, -99]);
  for (let i = 0; i < SPOTS; i++) {
    const x = Math.abs(at[i * 3]), y = at[i * 3 + 1], z = at[i * 3 + 2];
    if (onHand[i] > 0.5 || onFoot[i] > 0.4 || y > -38) continue;
    for (let r = Math.max(0, Math.round((-40 - y) / 2) - 1); r <= Math.min(35, Math.round((-40 - y) / 2) + 1); r++) {
      const row = rows[r];
      row[0] = Math.min(row[0], x); row[1] = Math.max(row[1], x); row[2] = Math.min(row[2], z); row[3] = Math.max(row[3], z);
    }
  }
  return (body.legs = rows);
}
// Cuts trouser legs for a body. Each row is [height, width, depth, inside]: the width and depth are measured in
// how wide and deep the hips are, so they start snug on every build. Past 1 is how loose they are, and that is the same for every build. Between the rows it is a smooth line.
function legCut(body, rows) {
  const legs = legsOf(body), hips = legs[2], wide = hips[1], deep = (hips[3] - hips[2]) / 2;
  const curve = (y, k) => {
    let i = 0;
    while (i < rows.length - 2 && y < rows[i + 1][0]) i++;
    const [p, a, b, q] = [rows[Math.max(i - 1, 0)], rows[i], rows[i + 1], rows[Math.min(i + 2, rows.length - 1)]], long = b[0] - a[0], t = clamp((y - a[0]) / long, 0, 1);
    const ma = p === a ? (b[k] - a[k]) / long : (b[k] - p[k]) / (b[0] - p[0]), mb = q === b ? (b[k] - a[k]) / long : (q[k] - a[k]) / (q[0] - a[0]);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * ma * long + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * mb * long;
  };
  const made = Array.from({ length: 90 }, (_, i) => {
    const y = -34 - i, leg = legs[clamp(Math.round((-40 - y) / 2), 0, 35)], inside = curve(y, 3);
    // Never tighter than the leg itself
    const outer = Math.max(wide * Math.min(curve(y, 1), 1) + Math.max(curve(y, 1) - 1, 0) * 16, leg[1] + 0.8), half = Math.max(curve(y, 2) * deep, (leg[3] - leg[2]) / 2 + 0.6);
    return [inside, outer, mix((hips[2] + hips[3]) / 2, (leg[2] + leg[3]) / 2, 0.8), half];
  });
  return (y) => {
    const at = clamp(-34 - y, 0, 88.99), i = Math.floor(at), t = at - i, [a, b] = [made[i], made[i + 1]];
    return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)];
  };
}

// How cloth hangs around the chest and belly. It falls straight down from what sticks out, like the chest or the belly,
// and only comes back in slowly: "slope" says how much. Gives how far the cloth is from the middle, for a direction and a height.
const HANG_AROUND = 64, HANG_TOP = 2, HANG_ROWS = 50;
function hangingAround(body, slope, across) {   // across: how much the cloth goes straight across a hollow, 0 to 1
  body.hangs = body.hangs || {};
  if (body.hangs[slope]) return body.hangs[slope];
  const distance = skinDistance(body), rows = [];
  const ways = Array.from({ length: HANG_AROUND }, (_, i) => { const t = (i / HANG_AROUND) * Math.PI * 2; return [Math.sin(t), Math.cos(t)]; });
  for (let j = 0; j < HANG_ROWS; j++) {
    const y = HANG_TOP - j;
    let far = ways.map(([x, z]) => { let r = 3; const end = y > -10 ? 22 : 34; while (r < end && distance(x * r, y, z * r) < 0) r += 0.4; return r; });
    far = far.map((r, i) => {
      let out = r;
      for (let a = 1; a < 12; a++) for (let b = 1; b < 12; b++) {
        const p = (i - a + HANG_AROUND) % HANG_AROUND, q = (i + b) % HANG_AROUND, ta = (a / HANG_AROUND) * Math.PI * 2, tb = (b / HANG_AROUND) * Math.PI * 2;
        out = Math.max(out, (far[p] * far[q] * Math.sin(ta + tb)) / (far[p] * Math.sin(ta) + far[q] * Math.sin(tb)));
      }
      return mix(r, out, across);
    });
    if (j) far = far.map((r, i) => softMax(r, rows[j - 1][i] - slope, 0.8));
    rows.push(far.map((r, i) => (r * 2 + far[(i + 1) % HANG_AROUND] + far[(i + HANG_AROUND - 1) % HANG_AROUND]) / 4));
  }
  return (body.hangs[slope] = (x, y, z) => {
    const a = ((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * HANG_AROUND, i = Math.floor(a) % HANG_AROUND, u = a - Math.floor(a), k = (i + 1) % HANG_AROUND;
    const b = clamp(HANG_TOP - y, 0, HANG_ROWS - 1.001), j = Math.floor(b), v = b - j;
    return mix(mix(rows[j][i], rows[j][k], u), mix(rows[j + 1][i], rows[j + 1][k], u), v);
  });
}

// Makes a garment go around a body. Its own shape says where it is, like how long the sleeves are.
// Trousers are tight around the waist, and hang from the hips. Close tops follow the skin, and loose ones hang from the chest.
// The body a garment is cut for. T-shirts and jackets do not follow the bust: they are cut for a flatter chest,
// and the skin under them is not drawn. BUST is how much of it still shows, 0 to 1.
const BUST = 0.35;
function bodyUnder(body, garment, slot) {
  if (slot !== "top" || garment.sleeveless || body.who !== "girl") return body;
  if (body.flatter) return body.flatter;
  const distance = skinDistance(body), at = Float32Array.from(body.at), normal = Float32Array.from(body.normal);
  // The front of the breastbone at every height. The chest curves back from there to the sides.
  const bone = Array.from({ length: 32 }, (_, i) => { let z = -24; while (z < 0 && distance(0, 6 - i, z) > 0) z += 0.1; return z; });
  const middle = (y) => { const i = clamp(6 - y, 0, 30.999), k = Math.floor(i); return mix(bone[k], bone[k + 1], i - k); };
  for (let i = 0; i < SPOTS; i++) {
    const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], flat = middle(y) + 0.02 * x * x;
    const there = smooth((17 - Math.abs(x)) / 4) * smooth((3 - y) / 5) * smooth((y + 21) / 5);
    if (there <= 0 || z > flat || onHead[i] > 0.6) continue;
    const less = (1 - BUST) * there, nz = normal[i * 3 + 2];
    at[i * 3 + 2] = mix(z, flat, less);
    if (nz > -0.1) continue;
    const across = mix(normal[i * 3] / -nz, 0.04 * x, less), up = mix(normal[i * 3 + 1] / -nz, (middle(y + 1) - middle(y - 1)) / 2, less), long = Math.hypot(across, up, 1);
    [across, up, -1].forEach((v, k) => { normal[i * 3 + k] = v / long; });
  }
  return (body.flatter = { who: body.who, build: body.build, key: body.key, at, normal });
}

function fitTo(body, garment, slot) { return slot === "pants" ? fitPants(body, garment) : fitTop(body, garment); }

// How high trousers come. y is the edge, "back" is how much higher it is at the back, "hips" is where the cloth begins to hang,
// and "strap" is the height of the chalk bag's strap. Bigger numbers are higher. It rises between the depths in "rise".
const WAIST = {
  normal: { y: -27.5, back: 0, rise: [-6, 14], hips: -37, strap: -37 },   // his: the edge is under the top
  hers: { y: -34.3, back: 0.4, rise: [-2, 7], hips: -36.3, strap: -36.8 },   // low in front, and high enough at the back to cover her when she climbs
  low: { y: -35, back: 0.26, rise: [-6, 14], hips: -37, strap: -37.5 },   // his without a shirt
  sag: { y: -39, back: 0.14, rise: [-6, 14], hips: -40.4, strap: -40.6 },   // his with "sag" in the shop list: the underwear shows, see underwear() in clothes.js
};
const waistFor = (who, item, shirtless) => (who !== "boy" ? "hers" : item.sag ? "sag" : shirtless ? "low" : "normal");
const waistOf = (kind) => { const { y, back, rise } = WAIST[kind]; return (z) => y + back * clamp(z, ...rise); };
// The body, but straight across the middle of the back, like cloth that is pulled tight there
const acrossBack = (distance, x, y, z) => (z > 2 && Math.abs(x) < 5.5 ? Math.min(distance(x, y, z), distance(5.5, y, z), distance(-5.5, y, z)) : distance(x, y, z));
function fitPants(body, garment) {
  const { waist } = garment, sag = waist === "sag" ? 2 : 0, waistAt = waistOf(waist), { hips } = WAIST[waist];
  const { cut, close, hem = -108, gathered } = garment, crotch = (garment.crotch ?? -46) - sag, distance = skinDistance(body), ease = garment.ease ?? 0.7;
  const leg = cut && legCut(body, cut), parts = garment.parts;
  const tube = (leg, side) => (x, y, z) => {
    const [inner, outer, middle, deep] = leg(y), wide = (outer - inner) / 2;
    return Math.max((Math.hypot((x * side - (inner + outer) / 2) / wide, (z - middle) / deep) - 1) * Math.min(wide, deep), y + 37);
  };
  if (leg) for (const side of [-1, 1]) parts.push({ shape: tube(leg, side), a: [side * 17, -46, 0], b: [side * 17, hem, 0], ra: 21 });
  const wave = (x, z) => (gathered ? 0 : 0.35 * Math.sin(Math.atan2(z, Math.abs(x) - 12) * 2 + (x > 0 ? 1 : 0)));
  const trim = (x, y, z) => Math.min(y - hem - wave(x, z), waistAt(z) - y);
  const around = (x, y, z, d) => {
    let skin = (sag || waist === "hers" ? mix(distance(x, y, z), acrossBack(distance, x, y, z), smooth((y - waistAt(z) + 7) / 4)) : distance(x, y, z)) - mix(sag ? 0.55 : 0.15, ease, smooth((waistAt(z) - y) / 3));   // tight at the edge, with room for underwear
    if (close) return Math.max(skin, hem - 2.5 - y, y - waistAt(z) - 2);
    // Down the leg the skin only matters where it is bigger than the cut
    const loose = smooth((hips - y) / 6);
    skin = Math.max(skin, hem - 2.5 - y, y - waistAt(z) - 2);
    d = Math.max(d, hem - 2.5 - y);
    const k = clamp(0.5 + (0.5 * (d - skin)) / 3.5, 0, 1);
    return mix(skin, mix(d, skin, k) - 3.5 * k * (1 - k), loose);
  };
  const held = (x, y) => smooth((hips - y) / 12) * (gathered ? smooth((y - hem - 1.5) / 5) : 1);
  return {
    ...garment, parts, around, trim, weigh: skinWeights(body), room: [6, 6, 8], step: close ? 1.05 : 1.2, blend: 2,
    limit: (x, y) => (y < crotch ? 0.7 - Math.abs(x) : -9),   // the legs stay apart
    hang: { ...(close ? { slack: [0.02, 0], size: 4, most: 0.5, ease: 0.25 } : { slack: [0.03, 0.07], size: 10, most: 2.4 }), ...garment.hang, held, apart: crotch },
    // The middle of the leg, and how wide half of it is. Patterns use this to know which side of the leg they are on.
    leg: (rest) => {
      const out = new Float32Array((rest.length / 3) * 2);
      for (let i = 0; i < out.length; i += 2) {
        const y = rest[(i / 2) * 3 + 1], own = clamp((-46 - y) / 28, 0, 1), k = smooth((-42 - y) / 12), row = leg && leg(y);
        out[i] = mix(8.6 + own * (leg ? 3.8 : 2), row ? (row[0] + row[1]) / 2 : 0, row ? k : 0);
        out[i + 1] = mix(9.8, row ? (row[1] - row[0]) / 2 : 0, row ? k : 0);
      }
      return out;
    },
  };
}

// The part of his underwear that shows above his trousers
const BAND = 4.6;   // how far it comes above them
function fitUnderwear(body) {
  const distance = skinDistance(body), top = waistOf("sag");
  return {
    parts: [{ a: [-10, -36, 0], b: [10, -46, 0], ra: 18 }],   // only says where it is
    around: (x, y, z) => Math.max(acrossBack(distance, x, y, z) - 0.12, y - top(z) - BAND - 2, top(z) - 5 - y),
    trim: (x, y, z) => Math.min(top(z) + BAND - y, y - top(z) + 3),
    weigh: skinWeights(body), room: [6, 6, 8], step: 0.9,
  };
}

// The fit girl's neck is short, so her collars are this much lower. Then some of the neck shows under her chin.
const COLLAR_LOWER = { girl2: 2.2 };
// A collar that stands around the neck of a body. In front it ends under the chin, with room to look down, and at the back it is higher.
function neckCollar(body) {
  const { at } = body, lower = COLLAR_LOWER[body.key] || 0, neck = 8.5 - lower * 0.7;   // neck: the height where the neck is measured
  let [chin, front, back, side] = [99, 0, 0, 0];
  const each = (look) => { for (let i = 0; i < SPOTS; i++) look(Math.abs(at[i * 3]), at[i * 3 + 1], at[i * 3 + 2]); };
  each((x, y, z) => {
    if (x < 4 && Math.abs(y - neck) < 1) { front = Math.min(front, z); back = Math.max(back, z); }
    if (x < 9 && Math.abs(y - 13) < 1 && Math.abs(z) < 3) side = Math.max(side, x);
  });
  each((x, y, z) => { if (x < 5 && y > 9 && z < front - 2 && z > front - 5) chin = Math.min(chin, y); });   // the skin right above the front of the collar
  const low = clamp(chin - 0.6, 10, 13) - lower, middle = (front + back) / 2;
  const top = (z) => mix(low, 14.5 - lower, smooth((z - front + 1) / (back - front + 1)));
  // How far a spot is outside an oval around the neck, that opens out a little to the top
  const oval = (room) => (x, y, z) => {
    const more = room + (y - 8) * 0.1, wide = side + more, deep = (back - front) / 2 + more;
    return (Math.hypot(x / wide, (z - middle) / deep) - 1) * Math.min(wide, deep);
  };
  const outside = oval(3.5), inside = oval(1.1), where = { a: [0, 4, middle], b: [0, 16, middle], ra: Math.max(side, (back - front) / 2) + 4 };
  return {
    top, inside,
    wall: { ...where, round: 6, shape: (x, y, z) => softMax(softMax(outside(x, y, z), -inside(x, y, z), 0.8), Math.max(y - top(z), 5 - lower - y), 1) },
    hole: { ...where, shape: (x, y, z) => Math.max(inside(x, y, z), 6 - lower - y) },
  };
}

// Where the neck ends and the shoulders begin at the sides: [how far from the middle, how high]
const NECK_SIDE = { up: 1.3, sleeves: 2.1, least: 6.2, most: 7.6, over: 0.6 };   // how far up the neck a neckline may come, how far with sleeves, how far out it may go, and how much the cloth lies above the skin
function neckSide(body, up) {
  body.neckSide = body.neckSide || {};
  if (body.neckSide[up]) return body.neckSide[up];
  const distance = skinDistance(body), top = (x, z) => { let y = 13; while (y > -6 && distance(x, y, z) > 0) y -= 0.1; return y; };
  const ends = [-1, 0, 1, 2].map((z) => {
    const heights = Array.from({ length: 33 }, (_, k) => top(4 + k * 0.25, z)), low = Math.min(...heights);
    return [4 + heights.findIndex((y) => y < low + up) * 0.25, low + up];
  });
  const [wide, high] = [0, 1].map((k) => ends.reduce((sum, e) => sum + e[k], 0) / ends.length);
  return (body.neckSide[up] = [clamp(wide, NECK_SIDE.least, NECK_SIDE.most), high + NECK_SIDE.over]);
}
// A neckline is drawn from the front, so at the sides it would climb up the neck. This lowers it there, to where the neck ends,
// in a wide curve from its lowest spot at the back.
function besideNeck(body, edge, up) {
  const [wide, high] = neckSide(body, up);
  let low = high - 0.4;
  while (low > 0 && edge(0, low, 8) < 0) low -= 0.1;
  const curve = (x) => low + (high - low) * (x / wide) ** 2.2;
  return (x, y, z) => -softMax(-edge(x, y, z), y - curve(Math.min(Math.abs(x), wide)) - Math.max(Math.abs(x) - wide, 0) * 2, 0.8);
}

function fitTop(body, garment) {
  const neck = garment.collar && neckCollar(body);
  if (neck) garment = { ...garment, carve: [neck.hole] };
  const { close, sleeveless, parts, rests } = garment, distance = skinDistance(body);
  const ease = garment.ease ?? (close ? 0.6 : 1.3), collar = Boolean(neck), past = 2;
  const sloping = body.key === "boy3", lies = sloping ? 0.95 : 0.45;   // his shoulders slope up to the neck, so a top lies a little higher there and ends a little lower
  const bottom = Math.max(...parts.filter((p) => p.cut && !p.fixed && !p.b[0]).map((p) => p.b[1]));
  const wide = parts.filter((p) => !p.fixed).map((p) => (p.cut && !p.b[0] ? { ...p, b: [0, p.b[1] - 14, p.b[2]] } : p)).map((p) => (p.box ? { ...p, size: p.size.map((v) => v + 4) } : { ...p, ra: p.ra + 9, rb: (p.rb ?? p.ra) + 9 }));
  const reach = (x, y, z) => wide.reduce((d, p) => Math.min(d, partDistance(p, x, y, z * 0.5)), 1e9);   // a belly may stick out
  // Where the cloth ends. The shape goes on a little past that, so the end is a clean line on the skin.
  const fixed = parts.filter((p) => p.fixed), cutOut = garment.edge || (!sleeveless && ((x, y) => Math.hypot(x, (y - 14.6) / 1.15) - 7.4));
  const edge = cutOut && !neck && !fixed.length && !garment.more ? besideNeck(body, cutOut, sleeveless ? NECK_SIDE.up : NECK_SIDE.sleeves) : cutOut;
  const holes = sleeveless ? garment.carve || [] : [];
  const trim = (x, y, z) => {
    let d = Math.min((close ? 0 : 0.4) - reach(x, y, z), y - bottom);
    if (sleeveless) d = Math.min(d, Math.hypot(Math.abs(x) - 20.2, (y - 2.6) / (y > 2.6 ? 4 : 1.35)) - (y > 2.6 ? 9.8 : 8.4 + 1.4 * smooth((y + 5) / 7.6)));
    if (edge) d = Math.min(d, edge(x, y, z));
    if (sloping) d = Math.min(d, 11.2 - y);
    return holes.reduce((least, p) => Math.min(least, partDistance(p, x, y, z)), d);
  };
  const trimmed = !collar, hangs = hangingAround(body, garment.slope ?? (close ? 0.75 : 0.07), garment.across ?? (close ? 0.45 : 1));
  const around = (x, y, z, d) => {
    let skin = distance(x, y, z) - (sleeveless ? mix(ease + 0.25 * smooth((y - 3) / 4), lies, smooth((y + 1) / 5) * smooth((Math.abs(x) - 7) / 3)) : ease);   // flat where the shoulders begin
    const low = smooth(((close ? -3 : 2) - y) / 5) * (1 - smooth((Math.abs(x) - 9) / 6) * smooth((y + 10) / 5));   // not on the arms
    if (low > 0) skin = mix(skin, (Math.hypot(x, z) - hangs(x, y, z)) * 0.93 - ease, low);
    skin = Math.min(skin, distance(x, y, z) - (y > 2 ? lies : 0.45));   // never inside the body
    skin -= (close ? 1.1 : 1.9) * smooth((-y - 25) / 8);   // over the trousers
    if (skin < 4) skin = Math.max(skin, trimmed ? -trim(x, y, z) - past : Math.max(reach(x, y, z), bottom - y));
    skin = Math.max(skin, neck ? y - neck.top(z) : y - 12.5);
    if (close) {
      // A hood lies on top of a close sweatshirt
      const hood = fixed.reduce((least, p) => Math.min(least, partDistance(p, x, y, z)), 1e9), k = clamp(0.5 + (hood - skin) / 4, 0, 1);
      return mix(hood, skin, k) - 2 * k * (1 - k);
    }
    const k = clamp(0.5 + (d - skin) / 5, 0, 1);
    d = mix(d, skin, k) - 2.5 * k * (1 - k);
    if (rests) d = mix(d, skin, smooth((y + 9) / 8));   // lies right on the shoulders, and hangs from there
    return trimmed ? Math.max(d, -trim(x, y, z) - past) : d;
  };
  const straps = !garment.more ? [] : garment.more.flatMap((p) => {
    const bits = p.squash ? 1 : 3, at = (t) => {
      const spot = p.a.map((v, k) => mix(v, p.b[k], t));
      if (!p.squash) while (spot[1] > 4 && distance(...spot) > 0.4) spot[1] -= 0.2;   // down onto the shoulder, not sideways onto the neck
      return onSkin(distance, spot);
    };
    // Straps lie flat on the skin. They are made wider than they are, and then cut to a clean line by the trim.
    return Array.from({ length: bits }, (_, i) => ({ ...p, a: at(i / bits), b: at((i + 1) / bits), ...(!p.squash && { width: p.ra * 1.3, ra: p.ra + 1.9, rb: p.ra + 1.9, flat: (x, y, z) => distance(x, y, z) - 0.6 }) }));
  });
  const ended = (x, y, z) => straps.reduce((d, p) => Math.max(d, p.width ? p.width - p.ra - partDistance({ ...p, flat: null }, x, y, z) : 0.5 - partDistance(p, x, y, z)), trim(x, y, z));
  const held = (x, y, z) => (trimmed ? 0.15 + 0.85 * smooth((trim(x, y, z) - 0.5) / 5) : 1) * smooth(((rests ? 3 : 9) - y) / 6) * (collar ? smooth((4 - y) / 4) : 1);
  return {
    ...garment, ...(edge && { edge }), around, more: neck ? [neck.wall] : straps, weigh: skinWeights(body), room: [8, 6, 15], step: Math.min(garment.step || 1.2, close ? 0.95 : 1.2),
    ...(neck && { lining: (x, y, z) => Math.min(0.35 - neck.inside(x, y, z), y - 7) }),   // patterns use this for the inside of the collar
    ...(sleeveless && { carve: [] }), ...(trimmed && { trim: ended }),
    hang: { ...(close ? { slack: [0.025, 0.008], size: 6, most: 0.6, ease: 0.48 } : { slack: [0.03, 0.05], size: 11, most: 1.8, ease: 0.6 }), ...garment.hang, held },
  };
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
    shader.fragmentShader = ("uniform float underTop; varying float vUp;\n" + shader.fragmentShader).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vUp > underTop) discard;")
      .replace("#include <alphamap_fragment>", "#include <alphamap_fragment>\nif (underTop < 0.0) diffuseColor.rgb *= 1.0 - 0.55 * exp(-(underTop - vUp) * 0.3);");   // the shadow of the top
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

// With the arms down, the tops of the arms make corners that look like shoulder pads. This lowers the cloth there, so that it
// slopes down from the neck. It may go a little inside the body, because the skin under it is not drawn.
const SHOULDER = [[8, 0], [10, 1], [12, 2], [14, 2.6], [17, 2.7], [22, 1.9], [28, 0.6], [34, 0]];   // [how far from the middle, how much lower]
function softenShoulders(garment, body) {
  if (body.who !== "girl") return;   // his stay square: Stella likes them better that way
  const { position } = garment.attributes, p = position.array, tops = new Float32Array(40).fill(-99), last = SHOULDER.length - 1;
  for (let i = 0; i < p.length; i += 3) { const k = Math.round(Math.abs(p[i]) / SIZE); if (k < 40) tops[k] = Math.max(tops[k], p[i + 1] / SIZE); }
  for (let i = 0; i < p.length; i += 3) {
    const x = Math.abs(p[i]) / SIZE, k = Math.floor(x);
    if (x <= SHOULDER[0][0] || x >= SHOULDER[last][0]) continue;
    const j = SHOULDER.findIndex((row) => row[0] > x), [x1, d1] = SHOULDER[j - 1], [x2, d2] = SHOULDER[j];
    p[i + 1] -= SIZE * mix(d1, d2, (x - x1) / (x2 - x1)) * smooth((p[i + 1] / SIZE - mix(tops[k], tops[k + 1], x - k) + 8) / 8);   // most at the top, nothing under the arm
  }
  position.needsUpdate = true;
  garment.computeVertexNormals();
}

// The cloth on top of the shoulders is made from a rough measure of the body, that rounds off the corner between the neck and the
// shoulders. Cloth stood up from the skin there. This lays it down on the real skin: the edges close to it, and the rest just above it.
// It moves with that skin too, so that it stays there in every pose.
const LAID = { cell: 3, edge: 0.3, ripped: 0.5, cloth: 0.75 };   // how far above the skin the edges and the rest of the cloth lie. Muscles have sharper corners, that need more room
function layOnShoulders(garment, body) {
  const { at } = body, { from, index, bone, weight } = bodyParts, { cell } = LAID, low = body.build === 3 ? LAID.ripped : LAID.edge, boxes = new Map(), boxOf = (v) => Math.floor(v / cell);
  const near = (x, y) => Math.abs(x) < 24 && y > -7 && y < 18;
  for (let i = 0; i < index.length; i += 3) {
    const t = [0, 1, 2].map((k) => from[index[i + k]]);
    if (!t.some((s) => near(at[s * 3], at[s * 3 + 1]))) continue;
    const [lo, hi] = [Math.min, Math.max].map((most) => [0, 1, 2].map((k) => boxOf(most(...t.map((s) => at[s * 3 + k])))));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const key = [x, y, z].join();
      if (!boxes.has(key)) boxes.set(key, new Set());
      boxes.get(key).add(i);
    }
  }
  const { position, trim, skinIndex, skinWeight } = garment.attributes, p = position.array;
  const spot = V(), on = V(), best = V(), out = V(), way = V(), share = V(), triangle = new THREE.Triangle(), corners = (i) => [0, 1, 2].map((k) => from[index[i + k]]);
  const set = (i) => { const [a, b, c] = corners(i); triangle.a.fromArray(at, a * 3); triangle.b.fromArray(at, b * 3); triangle.c.fromArray(at, c * 3); };
  // Finds the skin closest to "spot": puts it in "best", and the way out of the body there in "out". Gives the triangle it is on, or -1.
  const findSkin = () => {
    let far = 1e9, which = -1;
    const [bx, by, bz] = [boxOf(spot.x), boxOf(spot.y), boxOf(spot.z)], looked = new Set();
    for (let x = bx - 1; x <= bx + 1; x++) for (let y = by - 1; y <= by + 1; y++) for (let z = bz - 1; z <= bz + 1; z++) for (const t of boxes.get([x, y, z].join()) || []) {
      if (looked.has(t)) continue;
      looked.add(t);
      set(t);
      triangle.closestPointToPoint(spot, on);
      const d = on.distanceToSquared(spot);
      if (d < far) { far = d; which = t; best.copy(on); }
    }
    if (which < 0) return -1;
    set(which);
    triangle.getBarycoord(best, share);
    out.set(0, 0, 0);
    corners(which).forEach((s, k) => out.addScaledVector(way.fromArray(body.normal, s * 3), share.getComponent(k)));
    out.normalize();
    return which;
  };
  // How much every bone pulls at every spot
  const bones = LIMBS.length + ELBOWS.length, pull = new Float32Array(position.count * bones);
  for (let i = 0; i < skinIndex.array.length; i++) pull[(i >> 2) * bones + skinIndex.array[i]] += skinWeight.array[i];
  const moved = new Float32Array(p.length), laid = new Map();   // how far each spot moves, and how much it is on top of the shoulders
  for (let i = 0; i < position.count; i++) {
    spot.fromArray(p, i * 3).divideScalar(SIZE);
    const there = smooth((spot.y - 1) / 4) * smooth((19 - Math.abs(spot.x)) / 5), which = there ? findSkin() : -1;
    if (which < 0) continue;
    const mine = corners(which), part = share.toArray();
    const gap = way.copy(spot).sub(best).dot(out), end = there * smooth((3.5 - trim.array[i]) / 3);
    const to = mix(Math.min(gap, LAID.cloth), low, end);
    laid.set(i, there);
    way.copy(best).addScaledVector(out, to).sub(spot).multiplyScalar(there).toArray(moved, i * 3);
    // Follow the skin right under it
    for (let j = 0; j < 4; j++) pull[i * bones + skinIndex.array[i * 4 + j]] *= 1 - there;
    mine.forEach((s, k) => { for (let j = 0; j < 4; j++) pull[i * bones + bone[s * 4 + j]] += (weight[s * 4 + j] / 255) * part[k] * there; });
  }
  // Neighbours move together, so that the edge stays a smooth line
  const { array: corner } = garment.index, count = new Uint16Array(position.count);
  const even = (list, size, turns) => {
    const sum = new Float32Array(list.length);
    for (let turn = 0; turn < turns; turn++) {
      sum.fill(0); count.fill(0);
      for (let c = 0; c < corner.length; c += 3) for (let e = 0; e < 3; e++) {
        const i = corner[c + e], j = corner[c + (e + 1) % 3];
        if (!laid.has(i) && !laid.has(j)) continue;
        for (let k = 0; k < size; k++) { sum[i * size + k] += list[j * size + k]; sum[j * size + k] += list[i * size + k]; }
        count[i]++; count[j]++;
      }
      for (const i of laid.keys()) if (count[i]) for (let k = 0; k < size; k++) list[i * size + k] = mix(list[i * size + k], sum[i * size + k] / count[i], 0.6);
    }
  };
  even(moved, 3, 3);
  even(pull, bones, body.build === 3 ? 6 : 2);
  for (const i of laid.keys()) {
    const most = Array.from(pull.subarray(i * bones, (i + 1) * bones), (w, b) => [b, w]).sort((a, b) => b[1] - a[1]).slice(0, 4), total = most.reduce((sum, b) => sum + b[1], 0);
    most.forEach(([b, w], k) => { skinIndex.array[i * 4 + k] = b; skinWeight.array[i * 4 + k] = w / total; });
  }
  for (const [i, there] of laid) {
    spot.fromArray(p, i * 3).divideScalar(SIZE).add(way.fromArray(moved, i * 3));
    // Never into the skin, where that shows
    if ((body.who === "boy" || trim.array[i] < 2 || Math.abs(spot.x) < 9) && findSkin() >= 0) {
      const gap = way.copy(spot).sub(best).dot(out);
      if (gap < low) spot.addScaledVector(out, (low - gap) * there);
    }
    spot.multiplyScalar(SIZE).toArray(p, i * 3);
  }
  position.needsUpdate = true;
  garment.computeVertexNormals();
}

// Which spots of the body are under a garment. They are not drawn, so skin can never poke through.
function coveredSpots(body, garment, trim) {
  const deep = trim ? 0.5 : -0.45, inside = garment.userData.field, { at } = body;
  return Uint8Array.from({ length: SPOTS }, (_, i) => {
    const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
    if (onHead[i] > 0.6 || onHand[i] > 0.6 || (trim && trim(x, y, z) < (y > 0 ? 0.4 : 1))) return 0;
    return inside(x, y, z) < (Math.abs(x) < 3 && y > -70 && y < -40 ? 0.9 : deep) ? 1 : 0;
  });
}
