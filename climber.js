// The climber: her 3D model, and how she moves.
//
// There are no recorded animations. The chest, hips and feet are weights on springs.
// Hands and feet hold on to real spots on the tree, and the elbows, knees and body
// follow from that. Clothes are in clothes.js, so new ones never touch this file.

const SIZE = 1.25;
const ARM = 31 * SIZE;   // length of each half of an arm, stretched as far as it goes
const ARM_RELAXED = 0.71;   // how much of that it is when the arm hangs. It gets longer only when it has to reach further.
const GIRL_ARM = 0.62;   // the same for the girl: her arms are shorter
const GIRL_SHOULDER = 0.885;   // and her shoulders are closer together
const isGirl = () => !!(model && model.shape && model.shape.who === "girl");
const armRelaxed = () => (isGirl() ? GIRL_ARM : ARM_RELAXED);
const LEG = 33 * SIZE;   // length of each half of a leg
const BONES = ["chest", "hips", "armLeft", "foreLeft", "armRight", "foreRight", "thighLeft", "shinLeft", "thighRight", "shinRight"];
const SIDES = ["Left", "Right"];
const AROUND_LEG = 24, LEG_SLICE = 2 * SIZE;   // how finely the clothes on the legs are measured, see thickness()

// A copy of a material that keeps its changes to the shader, for a climber with colours of their own
function ownCopy(material) {
  const m = material.clone();
  m.onBeforeCompile = material.onBeforeCompile;
  m.customProgramCacheKey = material.customProgramCacheKey;
  return m;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- The 3D model ----------

// Every climber on the screen has a model of their own. "model" is the one being moved or drawn: see asClimber below.
function makeModel() {
  const root = new THREE.Group();
  const bones = {}, starts = {
    chest: V(), hips: V(0, -36, 0),
    armLeft: V(-15.5, 4), foreLeft: V(-46.5, 4), armRight: V(15.5, 4), foreRight: V(46.5, 4),
    thighLeft: V(-8, -42), shinLeft: V(-9.6, -75), thighRight: V(8, -42), shinRight: V(9.6, -75),
  };
  for (const name of BONES) {
    bones[name] = new THREE.Bone();
    starts[name].multiplyScalar(SIZE);
    root.add(bones[name]);
  }
  // The head, hands and feet are placed as groups, and move the skin like bones do.
  // Each forearm has two more bones, so that it twists along its length when the hand turns.
  const head = new THREE.Group(), hands = [new THREE.Group(), new THREE.Group()], shoes = [new THREE.Group(), new THREE.Group()];
  root.add(head, ...hands, ...shoes);
  const handRest = [-1, 1].map((s) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, s), V(s, 0, 0), V(0, 1, 0))));
  bones.head = head;
  starts.head = V(0, NECK * SIZE);
  SIDES.forEach((name, i) => {
    const s = i ? 1 : -1;
    bones["hand" + name] = hands[i];
    bones["foot" + name] = shoes[i];
    starts["hand" + name] = V(s * 77.5, 4).multiplyScalar(SIZE);
    starts["foot" + name] = V(s * 10.5, -108).multiplyScalar(SIZE);
    for (const part of ["twist", "turn"]) {
      root.add(bones[part + name] = new THREE.Bone());
      starts[part + name] = starts["fore" + name];
    }
    root.add(bones["elbow" + name] = new THREE.Bone());   // halfway between the two parts of the arm, see roundElbows() in bodies.js
    starts["elbow" + name] = starts["fore" + name];
  });
  const restOf = (n) => new THREE.Matrix4().compose(starts[n], n.startsWith("hand") ? handRest[n === "handLeft" ? 0 : 1] : new THREE.Quaternion(), V(1, 1, 1));
  const skeleton = new THREE.Skeleton([...LIMBS, ...ELBOWS].map((n) => bones[n]), [...LIMBS, ...ELBOWS].map((n) => restOf(n).invert()));
  // Shares the turn of each hand out along the forearm
  const _way = V(), _turn = new THREE.Quaternion(), _part = new THREE.Quaternion();
  function twistForearms() {
    SIDES.forEach((name, i) => {
      const fore = bones["fore" + name];
      _way.set(i ? 1 : -1, 0, 0).applyQuaternion(fore.quaternion);
      _turn.copy(fore.quaternion).multiply(handRest[i]).invert().premultiply(hands[i].quaternion);
      let angle = 2 * Math.atan2(_turn.x * _way.x + _turn.y * _way.y + _turn.z * _way.z, _turn.w);
      if (angle > Math.PI) angle -= Math.PI * 2;
      if (angle < -Math.PI) angle += Math.PI * 2;
      [["twist", 0.35], ["turn", 0.75]].forEach(([part, share]) => {
        bones[part + name].position.copy(fore.position);
        bones[part + name].scale.copy(fore.scale);
        bones[part + name].quaternion.copy(_part.setFromAxisAngle(_way, angle * share)).multiply(fore.quaternion);
      });
      bones["elbow" + name].position.copy(fore.position);
      bones["elbow" + name].scale.copy(fore.scale);
      bones["elbow" + name].quaternion.copy(bones["arm" + name].quaternion).slerp(fore.quaternion, 0.5);
    });
  }

  // Arms that hang down, point to the side or point up each have their own shape. A bent arm on the way is shaped like a lifted one.
  // An arm that does not have to reach far is short, and then its muscles would look too big when it is lifted: see SLIM_ARMS in bodies.js.
  const _up = V();
  function liftArms() {
    SIDES.forEach((name, i) => {
      const arm = bones["arm" + name], short = shape.slim ? smooth((1 - arm.scale.x) / 0.29) : 0;
      _way.set(i ? 1 : -1, 0, 0);
      const up = _up.copy(_way).applyQuaternion(arm.quaternion).dot(UP.clone().applyQuaternion(bones.chest.quaternion));
      const bent = 1 - _up.dot(_way.applyQuaternion(bones["fore" + name].quaternion));   // 0 is straight, 1 is a right angle
      const lifted = Math.max(smooth((up + 0.75) / 0.65), 0.75 * smooth((bent - 0.25) / 0.6)), high = smooth((up - 0.15) / 0.6);
      const slim = short * smooth((up + 0.75) / 0.8);
      for (const part of ["arm", "elbow", "fore", "twist", "turn"]) bones[part + name].scale.y = bones[part + name].scale.z = slim ? mix(1, shape.slim[part] || shape.slim.fore, slim) : 1;
      if (!shape.lifted) return;
      const much = shape.slim ? mix(1, shape.slim.swell, short) : 1;
      for (const m of [skin, worn.top, ...(worn.top ? worn.top.children : [])]) {
        const how = m && m.morphTargetInfluences;
        if (how && how.length) { how[i] = lifted * (1 - high) * much; how[i + 2] = high * much; }
      }
    });
  }

  function bend(shape, material) {
    const m = new THREE.SkinnedMesh(shape, material);
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  }
  // Fur along the edge of a hood. Every tuft moves with the cloth it grows on. See furOn() in hats.js
  // It grows on the finished garment, wherever that is close to the middle of the edge, so that no part of it sinks into the cloth.
  // Close is measured before the cloth was draped, like the pattern that is painted on it.
  function furTrim({ parts, reach, count, colours }, garment) {
    const under = garment.clone().scale(1 / SIZE, 1 / SIZE, 1 / SIZE), { array: at } = under.attributes.rest, { array: index } = under.index, near = [];
    const close = Uint8Array.from({ length: at.length / 3 }, (_, i) => parts.some((p) => partDistance({ ...p, ra: reach, rb: reach }, at[i * 3], at[i * 3 + 1], at[i * 3 + 2]) < 0));
    for (let i = 0; i < index.length; i += 3) if (close[index[i]] && close[index[i + 1]] && close[index[i + 2]]) near.push(index[i], index[i + 1], index[i + 2]);
    under.setIndex(near);
    const g = furOn(under, count, colours).scale(SIZE, SIZE, SIZE), { corners } = g.userData;
    const same = ({ array, itemSize: n }) => new THREE.BufferAttribute(array.constructor.from({ length: corners.length * n }, (_, i) => array[corners[Math.floor(i / n)] * n + (i % n)]), n);
    for (const name of ["skinIndex", "skinWeight"]) g.setAttribute(name, same(garment.attributes[name]));
    if (garment.morphAttributes.position) { g.morphAttributes.position = garment.morphAttributes.position.map(same); g.morphTargetsRelative = true; }
    const m = bend(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    m.castShadow = false;
    return m;
  }
  // A copy of a top with its arms hanging down, for its picture in the shop
  function armsDown({ geometry, material, children }) {
    const m = new THREE.SkinnedMesh(geometry, material), posed = {};
    for (const n of [...LIMBS, ...ELBOWS]) {
      const side = n.endsWith("Left") ? "Left" : "Right", upper = /^(fore|hand|twist|turn|elbow)/.test(n) && "arm" + side;
      posed[n] = new THREE.Bone();
      posed[n].position.copy(starts[n]);
      if (upper) posed[n].position.sub(starts[upper]);
      if (n.startsWith("hand")) posed[n].quaternion.copy(handRest[side === "Left" ? 0 : 1]);
      (upper ? posed[upper] : m).add(posed[n]);
      if (n.startsWith("arm")) { posed[n].rotation.z = n === "armLeft" ? 1.2 : -1.2; posed[n].scale.x = ARM_RELAXED; }
    }
    m.bind(new THREE.Skeleton([...LIMBS, ...ELBOWS].map((n) => posed[n]), skeleton.boneInverses), new THREE.Matrix4());
    m.updateMatrixWorld(true);
    m.computeBoundingBox();
    for (const { geometry, material } of children) {
      const fur = new THREE.SkinnedMesh(geometry, material);
      fur.bind(m.skeleton, new THREE.Matrix4());
      m.add(fur);
    }
    return m;
  }
  function solid(parent, shape, material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
    const m = new THREE.Mesh(shape, material);
    m.position.set(x, y, z).multiplyScalar(SIZE);
    m.scale.set(sx, sy, sz).multiplyScalar(SIZE);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const paint = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
  const painted = (roughness) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness });
  const hair = paint(HAIR_COLOURS[2], 0.55);

  // The body has a different shape for each build. Parts under clothes are left out.
  let shape, skinColour = SKINS[2], hem = 0;   // hem: where the top ends, and hides what is under it
  const skins = {}, lipColour = { value: new THREE.Color("#000000") }, freckles = { value: 0 }, freckleMap = { value: NO_FRECKLES }, softNose = { value: 0 };   // black: the lips of the picture
  const underTheTop = (m) => { m.onBeforeRender = () => { underTop.value = hem; }; return m; };
  const skin = bend(undefined, undefined);
  const noScalp = new THREE.BufferAttribute(new Float32Array(bodyParts.from.length), 1), scalps = {};
  const showScalp = () => skin.geometry.setAttribute("bald", style.id === "bald" ? scalps[shape.key] = scalps[shape.key] || new THREE.BufferAttribute(scalpOf(shape), 1) : noScalp);
  // own: what only a character has (see characters.js), like a face or the colour of the eyes
  function setBuild(who, build, own = CLIMBER_FACES[who]) {
    shape = bodyShape(who, build, own.face);
    // Two climbers can have the same body, but not the same clothes or skin colour
    if (!skins[shape.key]) {
      const g = new THREE.BufferGeometry();
      for (const name in shape.geometry.attributes) g.setAttribute(name, name === "position" || name === "normal" ? shape.geometry.attributes[name].clone() : shape.geometry.attributes[name]);   // the hands move, see shapeHands
      Object.assign(g, { morphAttributes: shape.geometry.morphAttributes, morphTargetsRelative: shape.geometry.morphTargetsRelative });
      const m = ownCopy(skinMaterial(who, build)), compile = m.onBeforeCompile;
      m.onBeforeCompile = (shader) => { Object.assign(shader.uniforms, { lipColour, freckles, freckleMap, softNose }); compile(shader); };
      if (own.paint) PAINTED[own.face](m, own.paint);
      skins[shape.key] = [g, m];
    }
    [skin.geometry, skin.material] = skins[shape.key];
    showScalp();
    skin.morphTargetInfluences = undefined;
    skin.updateMorphTargets();
    skin.material.color.set(skinColour).multiplyScalar(1.42);   // the pictures of the skin are a little dark, to leave room for light spots
    const { hat, eyes } = measureHead(shape);
    for (const [group, fit] of [[hatPlace, hat], [eyesPlace, eyes]]) { group.scale.set(...fit.scale); group.position.set(...fit.move).multiplyScalar(SIZE); }
    eyeballs.geometry = headThing("eyes", shape);
    lashes.geometry = own.lashes ? longLashes(shape, own.lashes, own.lashesSide) : headThing("lashes", shape);
    const kind = who === "boy" || own.thickBrows ? "thickBrows" : "brows", special = ownBrows(own.face);
    brows.geometry = special ? special.geometry : own.browsStraight ? straightBrows(kind, shape, own.browsStraight) : headThing(kind, shape);
    brows.material.map = special ? special.map : pictureOf(kind);
    eyeColour.value.set(own.eyes || "#000000");
    lipColour.value.set(own.lips || "#000000");
    lipsTo = own.lipsTo;
    freckles.value = own.freckles || 0;
    freckleMap.value = own.freckles ? frecklePicture() : NO_FRECKLES;
    softNose.value = own.softNose || 0;
    browColour = own.brows;
    const high = own.browsHigh || 1;   // bigger eyebrows grow from their middle
    brows.scale.set(SIZE, SIZE * high, SIZE);
    brows.material.opacity = own.browsFull || 1;   // more than 1 makes the thin hairs darker
    brows.material.alphaTest = own.browsFull ? 0.2 : 0;   // without the faint edge that this gives
    brows.material.needsUpdate = true;
    const browsAt = mix(HEAD_FROM[1], own.browsAt || BROWS, shape.headSize) - shape.headDown;
    const up = own.browsUp || 0;   // higher on the forehead, and a little forward so that they stay on top of the skin
    brows.position.set(0, (browsAt * (1 - high) + up) * SIZE, -0.75 * up * SIZE);
  }
  // Hands are half closed to hold on, hang loosely when they hold nothing, and open to clap and wave.
  // "now" has the left and the right hand, each as [how relaxed, how open], from 0 to 1.
  function shapeHands(now) {
    const g = skin.geometry, key = now.map((h) => h.map((v) => v.toFixed(2))).join();
    if (g.userData.hands === key) return;
    g.userData.hands = key;
    const { list, side, relaxed, open } = shape.handShapes();
    for (const name of ["position", "normal"]) {
      const was = shape.geometry.attributes[name].array, to = g.attributes[name].array, a = relaxed[name], b = open[name];
      for (let j = 0; j < list.length; j++) {
        const [r, o] = now[side[j]], at = list[j] * 3;
        for (let k = 0; k < 3; k++) to[at + k] = was[at + k] + a[j * 3 + k] * r + b[j * 3 + k] * o;
      }
      g.attributes[name].needsUpdate = true;
    }
  }
  // His underwear, which shows above trousers that sag
  function wearUnder() {
    if (worn.under) worn.under.visible = false;
    worn.under = null;
    if (!worn.pants || worn.pants.userData.waist !== "sag") return;
    const key = "under" + shape.key;
    if (!made[key]) {
      const cut = fitUnderwear(shape), garment = makeShape(cut.parts, { ...cut, scale: SIZE });
      openEnds(garment);
      drape(garment, shape, { held: () => 0 });   // it is tight
      made[key] = underTheTop(bend(garment, waistMaterial(trimMaterial(clothMaterial(underwear(), "stretch")))));
      made[key].userData.covers = coveredSpots(shape, garment, cut.trim);
    }
    worn.under = made[key];
    worn.under.visible = true;
  }
  function hideCovered() {
    wearUnder();
    hem = worn.top && worn.top.userData.short ? 0 : ((worn.top ? worn.top.userData.hem : -34) + 0.7) * SIZE;
    const { from, index } = bodyParts, covers = [worn.top, worn.pants, worn.under].map((m) => m && m.userData.covers).filter(Boolean);
    // The top of the head is left out under a hat
    const { scale, move } = measureHead(shape).hat, { at } = shape;
    const inHat = (i) => {
      const [, y, z] = [0, 1, 2].map((k) => (at[i * 3 + k] - move[k]) / scale[k]);
      return y > (hat === "cap" ? 41 : hat === "frog" ? 38 : hatEdge(z) + (style.round && z > 5 ? -1 : 0.8));   // a round style also covers the skin right under the edge
    };
    // The foot is left out in a shoe, but not the ankle, which shows in the opening
    const inShoe = (i) => shoeLevel && onFoot[i] > 0.35 && (at[i * 3 + 1] < -108.5 || at[i * 3 + 2] < -2.4);
    const inSock = (i) => socked && onHand[i] < 0.5 && at[i * 3 + 1] < SOCK.top - 0.8;
    const hidden = (i) => (coversHair(hat) && onHead[i] > 0.9 && inHat(i)) || covers.some((c) => c[i]) || inShoe(i) || inSock(i);
    const shown = [];
    for (let i = 0; i < index.length; i += 3) {
      if (!hidden(from[index[i]]) || !hidden(from[index[i + 1]]) || !hidden(from[index[i + 2]])) shown.push(index[i], index[i + 1], index[i + 2]);
    }
    skin.geometry.setIndex(shown);
  }

  // The face. It turns around the top of the neck.
  const face = new THREE.Group(), hatPlace = new THREE.Group(), eyesPlace = new THREE.Group();
  face.position.y = -NECK * SIZE;
  head.add(face);
  face.add(hatPlace, eyesPlace);
  const soft = (name, more) => new THREE.MeshStandardMaterial({ map: pictureOf(name), side: THREE.DoubleSide, roughness: 0.6, ...more });
  const eyeballs = solid(face, undefined, soft("eyes", { roughness: 0.15, alphaTest: 0.5, side: THREE.FrontSide }));
  // The eyes in the picture are brown. Another colour goes over the brown part.
  const eyeColour = { value: new THREE.Color("#000000") };
  eyeballs.material.customProgramCacheKey = () => "eyes";
  eyeballs.material.onBeforeCompile = (shader) => {
    shader.uniforms.eyeColour = eyeColour;
    shader.fragmentShader = ("uniform vec3 eyeColour;\n" + shader.fragmentShader).replace("#include <map_fragment>", `#include <map_fragment>
      float brown = smoothstep(0.35, 0.6, 1.0 - diffuseColor.b / max(diffuseColor.r, 0.001)) * step(0.001, eyeColour.r + eyeColour.g + eyeColour.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, eyeColour * min(diffuseColor.r * 5.0, 1.6), brown);`);
  };
  const BROWS = 26;
  let browColour, lipsTo;
  const brows = solid(face, undefined, soft("brows", { transparent: true, depthWrite: false }));
  const lashes = solid(face, undefined, soft("lashes", { transparent: true, depthWrite: false, color: "#2a2020" }));
  for (const m of [eyeballs, brows, lashes]) m.castShadow = m.receiveShadow = false;

  // Hair. Under a hat it is pressed flat.
  let style = HAIRS[0], hat = "none", glasses = "none";   // which kinds are on
  const hairMaterials = {}, rainbow = { value: 0 };
  // Styles made of strands (see strands.js) bend with the head, the back and the links of two tails
  const sway = new THREE.Group(), tails = [-1, 1].map((side) => ({
    side, lie: side, room: 2.6, root: V(),
    links: Array.from({ length: TAIL_LINKS }, () => {
      const link = new THREE.Group();
      root.add(link);
      return { link, at: V(), was: V(), ready: false };
    }),
  }));
  root.add(sway);
  const hairBones = [face, bones.chest, sway, ...tails.flatMap((t) => t.links.map((l) => l.link))];
  const strandHair = new THREE.SkinnedMesh();
  strandHair.frustumCulled = false;
  strandHair.castShadow = strandHair.receiveShadow = true;
  root.add(strandHair);
  let fitted = [];   // what the hair was made for
  // Comes last, when she has everything on. Making the shape takes a while, so that is only done when it has to change.
  function fitHair() {
    // Without thick hair to cover it, the head would come through the edge of a hat: that is a little wider then. The cap has room enough
    const { scale } = measureHead(shape).hat, wide = coversHair(hat) && hat !== "cap" && (style.dull || style.id === "bald") ? 1.055 : 1;
    hatPlace.scale.set(scale[0] * wide, scale[1], scale[2] * wide);
    strandHair.visible = style.id !== "bald";
    if (!strandHair.visible) return;
    const name = style.id, sculpted = isSculpted(name), light = sculpted ? 1.35 : 2.2, fit = measureHead(shape).hat;
    const press = coversHair(hat) && underHat(hat, style.knot, style.round);
    const squeeze = press && ((q, tail) => {
      if (tail && style.id === "bun") return ["frog", "bucket", "fur"].includes(hat);   // no room for a bun under these
      if (tail && (style.knot || style.tails === "high")) return false;   // tied high, these come out of the hat
      const p = q.map((v, k) => (v - fit.move[k]) / fit.scale[k]), out = Math.max(0, press(...p) + (hat !== "cap" ? 0.3 : 0));
      const middle = [0, 33.2, 1.2], far = Math.hypot(...p.map((v, k) => v - middle[k]));
      p.forEach((v, k) => { p[k] = middle[k] + (v - middle[k]) * (1 - out / far); q[k] = p[k] * fit.scale[k] + fit.move[k]; });
      if (hat === "frog" && sculpted && tail === false) return p[1] > mix(16.5, 25, smooth((p[2] + 5) / 4));   // no locks in the opening for the face
      return p[1] > brimAt(hat, p[2]) + (hat === "cap" ? 7.6 : style.round || style.dull ? 2.2 : 1);   // out of sight. The cap is open at the back
    });
    const kind = (sculpted ? "locks" : "strands") + (style.dull ? "Dull" : "");
    const material = hairMaterials[kind] = hairMaterials[kind] || addRainbow(ownCopy(sculpted ? (style.dull ? dullMaterial : sculptedMaterial) : strandMaterial(Boolean(style.dull))), rainbow);
    material.color.copy(hair.color).multiplyScalar(light);
    strandHair.material = material;
    const { bulk = 0, back = null } = worn.top ? worn.top.userData : {}, now = [name, shape, hat, bulk, back];
    if (now.every((v, i) => v === fitted[i])) return;
    fitted = now;
    const toHead = (p) => p.map((v, k) => v * fit.scale[k] + fit.move[k]), through = hat === "cap" && name === "ponytail" && {
      root: toHead(TAIL_IN_CAP),
      press(q) { const p = q.map((v, k) => (v - fit.move[k]) / fit.scale[k]); throughCap(p); toHead(p).forEach((v, k) => { q[k] = v; }); },
    };
    const g = (sculpted ? sculptedShape : strandShape)(name, shape, squeeze, bulk, back, through), roots = through ? [through.root] : strandParts(name).roots;
    const still = new THREE.Matrix4(), rest = [still, still, still];
    tails.forEach((t, i) => {
      const r = roots[i] || [0, 14, 6];
      t.root.set(r[0], r[1] - NECK, r[2]);
      t.links.forEach((l) => { l.ready = false; });
      t.links.forEach((l, k) => rest.push(new THREE.Matrix4().makeTranslation(-r[0] * SIZE, -r[1] * SIZE + k * LINK, -r[2] * SIZE)));
    });
    if (strandHair.geometry) strandHair.geometry.dispose();
    if (strandHair.skeleton) strandHair.skeleton.dispose();
    strandHair.geometry = g;
    strandHair.bind(new THREE.Skeleton(hairBones, rest), still);
  }
  // Puts the flower behind the ear, on top of the hair
  const FLOWER_WAY = V(-0.96, 0.24, -0.12).normalize(), FLOWER_FACE = V(-0.74, 0.12, -0.66).normalize(), FLOWER_FROM = V(0, 32, 1);
  function placeFlower() {
    const { flower } = (worn.hat && worn.hat.userData) || {};
    if (!flower || !shape) return;
    const { scale, move } = measureHead(shape).hat, { position } = strandHair.geometry.attributes, spot = V(), skinFar = headReach(shape)(...FLOWER_WAY.toArray());
    const far = [];
    for (let i = 0; strandHair.visible && i < position.count; i++) {
      spot.fromBufferAttribute(position, i).divideScalar(SIZE);
      spot.set(...spot.toArray().map((v, k) => (v - move[k]) / scale[k])).sub(FLOWER_FROM);
      const along = spot.dot(FLOWER_WAY);
      if (along > 0 && spot.lengthSq() - along * along < 9) far.push(along);
    }
    far.sort((a, b) => b - a);
    flower.position.copy(FLOWER_FROM).addScaledVector(FLOWER_WAY, Math.max(skinFar, far[Math.floor(far.length * 0.01)] || 0) + 1.9);
    flower.quaternion.setFromUnitVectors(V(0, 0, -1), FLOWER_FACE);
    flower.rotateZ(0.35);
  }
  // Earrings and necklaces, which only characters have (see JEWELS in characters.js). They are made for the body and the top.
  let jewels = [];
  function wearJewels(names = []) {
    for (const m of jewels) { m.removeFromParent(); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    jewels = names.map((name) => {
      const { on, make } = JEWELS[name], m = make(shape, worn.top && worn.top.geometry);
      m.scale.setScalar(SIZE);
      (on === "head" ? face : bones.chest).add(m);
      return m;
    });
  }
  // Lays goggles that are pushed up on top of the hair, or on a hat
  let settled = [];
  function settleGoggles() {
    const { settle } = (worn.eyes && worn.eyes.userData) || {}, now = [worn.eyes, worn.hat, shape, strandHair.visible && strandHair.geometry];
    if (!settle || now.every((v, i) => v === settled[i])) return;
    settled = now;
    const { scale, move } = measureHead(shape).hat, spots = [], spot = V(), toHat = new THREE.Matrix4();
    if (strandHair.visible) {
      const { position } = strandHair.geometry.attributes;
      for (let i = 0; i < position.count; i++) spots.push(...spot.fromBufferAttribute(position, i).divideScalar(SIZE).toArray().map((v, k) => (v - move[k]) / scale[k]));
    }
    if (coversHair(hat)) {
      hatPlace.updateWorldMatrix(true, true);
      worn.hat.traverse((m) => {
        if (!m.geometry) return;
        toHat.copy(hatPlace.matrixWorld).invert().multiply(m.matrixWorld);
        const { position } = m.geometry.attributes;
        for (let i = 0; i < position.count; i++) spots.push(...spot.fromBufferAttribute(position, i).applyMatrix4(toHat).divideScalar(SIZE).toArray());
      });
    }
    settle(spots, shape);
  }
  function setLook(look) {
    skinColour = look.skin;
    skin.material.color.set(skinColour).multiplyScalar(1.42);
    if (lipsTo) lipColour.value.set(skinColour).lerp(new THREE.Color(lipsTo[0]), lipsTo[1]);
    rainbow.value = look.colour === "rainbow" ? 1 : 0;
    hair.color.set(rainbow.value ? "#ffffff" : look.colour);
    if (browColour) brows.material.color.set(browColour);
    else brows.material.color.set(rainbow.value ? HAIR_COLOURS[1] : look.colour).multiplyScalar(0.8);
    style = HAIRS.find((h) => h.id === look.hair) || HAIRS[0];
    showScalp();
    tails.forEach((t) => {
      t.lie = style.tails === "two" || style.tails === "high" ? t.side : 0;
      t.high = style.tails === "high";
      t.room = style.room || 2.6;
    });
  }

  shoes.forEach((g) => {
    g.add(new THREE.Mesh(undefined, painted(0.6)));
    g.children[0].scale.setScalar(SIZE);
    g.children[0].castShadow = g.children[0].receiveShadow = true;
  });

  const worn = {};
  // Puts clothes on. Shapes are remembered, so changing back is quick.
  const made = {};
  let shirtless = false;
  function make(id) {
    const item = clothesById(id), { slot } = item;
    const waist = waistFor(shape.who, item, shirtless);
    const fitted = slot === "top" || slot === "pants", key = fitted || item.fit ? id + shape.key + (slot === "pants" ? waist : "") : id;
    if (!made[key]) {
      const g = GARMENTS[item.make]({ ...item, waist }, shape);
      let m;
      if (!g) {
        m = new THREE.Group();
        m.userData.short = true;   // no shirt: nothing hides the top of the trousers
      }
      else if (g.object) {
        m = g.object;
        m.scale.setScalar(SIZE);
        if (g.flower) m.userData.flower = g.flower;
        if (g.settle) m.userData.settle = g.settle;
        hatPlace.add(m);
      } else if (fitted) {
        if (g.close && slot === "top" && shape.build === 3) { const { ripple = () => 0 } = g; g.ripple = (x, y, z) => ripple(x, y, z) + 0.45 * abs(x, y, z); }
        g.waist = waist;
        const figure = bodyUnder(shape, g, slot), cut = fitTo(figure, g, slot), garment = makeShape(g.parts, { step: 1.2, ...cut, scale: SIZE });
        if (cut.trim) openEnds(garment);
        drape(garment, figure, cut.hang);
        if (g.softShoulders) softenShoulders(garment, shape);
        if (slot === "top" && cut.trim && !g.parts.some((p) => p.fixed)) layOnShoulders(garment, shape);
        if (slot === "top") liftSleeves(garment, shape);
        if (cut.leg) garment.setAttribute("leg", new THREE.BufferAttribute(cut.leg(garment.attributes.rest.array), 2));
        if (cut.lining) { const { array } = garment.attributes.rest; garment.setAttribute("edge", new THREE.BufferAttribute(Float32Array.from({ length: array.length / 3 }, (_, i) => cut.lining(...array.subarray(i * 3, i * 3 + 3))), 1)); }
        const cloth = clothMaterial(g.material, item.fabric || g.fabric || "jersey"), ended = cut.trim ? trimMaterial(cloth) : cloth;
        m = slot === "pants" ? underTheTop(bend(garment, waistMaterial(ended))) : bend(garment, ended);
        Object.assign(m.userData, { waist, covers: coveredSpots(figure, garment, cut.trim), bulk: g.bulk || 0, back: g.bulk ? clothBack(garment.attributes.rest.array) : null, collar: Boolean(g.collar), short: Boolean(g.short), hem: Math.max(...g.parts.filter((p) => p.cut && !p.fixed && !p.b[0]).map((p) => p.b[1]), -60), longSleeves: Boolean(g.longSleeves) });
        if (g.fur) m.add(furTrim(g.fur, garment));
      } else m = solid(slot === "hat" ? hatPlace : eyesPlace, makeShape(g.parts, { step: 0.7, ...g }), g.material || painted(0.85));
      m.visible = false;
      made[key] = m;
    }
    return made[key];
  }
  function wear(slot, id) {
    const item = clothesById(id);
    if (!item || item.slot !== slot) return;
    if (slot === "top") shirtless = item.make === "none";
    const m = make(id);
    if (worn[slot]) worn[slot].visible = false;
    worn[slot] = m;
    worn[slot].visible = true;
    if (slot === "hat") hat = item.make;
    if (slot === "eyes") glasses = item.make;
    if (hat === "cap") tipCap(worn.hat, glasses);
  }
  // How far the clothes and the legs stick out around the middle of the hips, thighs and shins, for a height and a direction.
  // Hands use this to stay outside the cloth: see besideLegs().
  const LEG_PARTS = ["hips", "thighLeft", "thighRight", "shinLeft", "shinRight"];
  const thick = {};
  function thickness() {
    const list = [worn.pants, worn.top].filter((m) => m && m.geometry), key = [shape.key, boots && boots.id, ...list.map((m) => m.uuid)].join();
    if (thick.key === key) return thick.parts;
    const parts = LEG_PARTS.map((name) => ({ name, start: starts[name], rows: [] }));
    for (const { attributes: { position: p, skinIndex, skinWeight } } of [shape.geometry, ...list.map((m) => m.geometry)]) for (let i = 0; i < p.count; i++) {
      for (let k = 0; k < 4; k++) {
        if (skinWeight.getComponent(i, k) < 0.35) continue;
        const part = parts[LEG_PARTS.indexOf(LIMBS[skinIndex.getComponent(i, k)])];
        if (!part) continue;
        const x = p.getX(i) - part.start.x, y = p.getY(i) - part.start.y, z = p.getZ(i), far = Math.hypot(x, z);
        const j = Math.round(y / LEG_SLICE) + 40, row = part.rows[j] || (part.rows[j] = new Float32Array(AROUND_LEG)), a = Math.round((Math.atan2(z, x) / (Math.PI * 2) + 1) * AROUND_LEG) % AROUND_LEG;
        row[a] = Math.max(row[a], far);
      }
    }
    // Each spot takes the widest of the spots around it, so that no fold is missed
    for (const part of parts) {
      const { rows } = part;
      part.rows = Array.from({ length: rows.length + 1 }, (_, j) => {
        const near = [rows[j - 1], rows[j], rows[j + 1]].filter(Boolean);
        return near.length && Float32Array.from({ length: AROUND_LEG }, (_, a) => Math.max(...near.flatMap((row) => [-1, 0, 1].map((k) => row[(a + k + AROUND_LEG) % AROUND_LEG]))));
      });
    }
    // The spots of each hand that stick out most, seen from the wrist
    const { skinIndex, skinWeight } = shape.geometry.attributes, p = shape.geometry.attributes.position.clone(), ways = [], loose = shape.handShapes();
    loose.list.forEach((i, j) => { for (let k = 0; k < 3; k++) p.array[i * 3 + k] += loose.relaxed.position[j * 3 + k]; });
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) ways.push(V(x, y, z));
    parts.hands = SIDES.map((name) => {
      const bone = LIMBS.indexOf("hand" + name), back = restOf("hand" + name).invert(), spots = [];
      for (let i = 0; i < p.count; i++) if (skinIndex.getX(i) === bone && skinWeight.getX(i) > 0.8) spots.push(V().fromBufferAttribute(p, i).applyMatrix4(back));
      const furthest = (way) => spots.reduce((best, spot) => (spot.dot(way) > best.dot(way) ? spot : best));
      const ends = [...new Set(ways.map(furthest))], middle = ends.reduce((sum, spot) => sum.add(spot), V()).divideScalar(ends.length);
      return [middle, ...ends, ...ends.map((spot) => spot.clone().lerp(middle, 0.5))];
    });
    return Object.assign(thick, { key, parts }).parts;
  }
  const shoesMade = {};
  let shoeLevel = 0, boots = null;
  // The right shoe of a pair, or the left one, which is its mirror image
  function makeShoe(level, left = false) {
    if (OWN_SHOES[level]) return OWN_SHOES[level]()[left ? 0 : 1];
    if (!shoesMade[level]) {
      const s = shoeShape(level);
      shoesMade[level] = { geometry: makeShape(s.parts, s), material: s.material };
    }
    const right = shoesMade[level];
    if (!left) return right;
    if (!right.mirror) {
      right.mirror = right.geometry.clone().scale(-1, 1, 1);
      right.mirror.index.array.reverse();   // so that its outside stays outside
    }
    return { geometry: right.mirror, material: right.material };
  }
  // Snow boots go over the shoes: see boots.js. The lower part is on the foot, and the shaft on the shin
  const bootPairs = {};
  function setBoots(id) {
    const item = clothesById(id);
    if (boots) for (const b of boots.pair) b.low.visible = b.upper.visible = false;
    boots = null;
    if (item && item.make === "boots") {
      const pair = bootPairs[id] = bootPairs[id] || SIDES.map((name, i) => {
        const boot = makeBoot(item, !i);
        boot.upper.position.copy(starts["foot" + name]).sub(starts["shin" + name]);
        boot.upper.quaternion.setFromUnitVectors(DOWN, restShin[i]);
        shoes[i].add(boot.low);
        bones["shin" + name].add(boot.upper);
        return boot;
      });
      const wide = [1.24, 1.12, 1, 1.06][shape.build];   // thicker legs need a wider shaft
      for (const b of pair) { b.low.visible = b.upper.visible = true; b.upper.scale.set(wide, 1, wide); }
      boots = { id, pair, wide, spikes: BOOT_KINDS[item.kind].spikes * SIZE };
    }
    const covered = worn.pants && worn.pants.geometry && hangOverBoots(worn.pants.geometry, starts, boots, boots ? boots.wide : 1);
    if (boots) for (const b of boots.pair) b.upper.visible = !covered;
  }
  function setShoes(level, bootsId) {
    setBoots(bootsId);
    if (boots) level = 0;
    shoeLevel = boots ? 1 : level;   // the bare foot is left out inside
    shoes.forEach((g, i) => {
      g.children[0].visible = level > 0;   // or barefoot
      if (!level) return;
      const { geometry, material, laces = [], laceMaterial } = makeShoe(level, !i), shoe = g.children[0];
      if (shoe.geometry === geometry) return;
      Object.assign(shoe, { geometry, material });
      shoe.clear();
      if (laces.length) shoe.add(...laces.map((lace) => new THREE.Mesh(lace, laceMaterial)));
    });
  }
  // Football socks, which only some characters have. Snow boots go on without them
  const socks = {};
  let socked = false;
  function wearSocks(on) {
    socked = !!on && !boots;
    if (socked && !socks[shape.key]) socks[shape.key] = [-1, 1].map((side) => bend(sockShape(shape, side), sockMaterial(side < 0)));
    for (const key in socks) for (const m of socks[key]) m.visible = socked && key === String(shape.key);
  }
  return { get shape() { return shape; }, make, worn, armsDown, setBuild, shapeHands, hideCovered, twistForearms, liftArms, setLook, fitHair, placeFlower, settleGoggles, wearJewels, get spikes() { return boots ? boots.spikes : 0; }, root, bones, starts, head, hands, shoes, tails, sway, wear, thickness, setShoes, wearSocks, makeShoe };
}
let model = makeModel();
rig.add(model.root);

// look: who, build, skin, colour, hair, shoes and wearing (the clothes). A character also has "own", and can have any hair colour.
function dressModel({ who, build, skin, colour, hair, shoes, wearing, own }) {
  model.nod = own && own.nod;   // how far the head is bent down when standing in front of you
  model.setBuild(who, build, own);
  model.setLook({ skin: SKINS[skin] || skin, colour: HAIR_COLOURS[colour] || colour, hair });
  for (const slot of ["top", "pants", "hat", "eyes"]) model.wear(slot, wearing[slot]);   // the top first: trousers sit lower without a shirt
  model.setShoes(shoes, bootsOn() ? wearing.boots : null);
  model.wearSocks(own && own.socks);
  model.hideCovered();
  model.fitHair();
  model.placeFlower();
  model.wearJewels(own && own.jewels && own.jewels.filter((name) => JEWELS[name].on === "head" || !isWarm(clothesById(wearing.top))));   // a necklace goes under a coat
  model.settleGoggles();
}
function dressClimber(wearing = save.wearing) {
  if (playingAs() && !game.shopping && !document.body.classList.contains("on-choose")) { dressCharacter(playingAs()); return; }
  const who = save.who || "girl", { skin, colour, hair } = save.look;
  dressModel({ who, build: currentBuild(), skin, colour, hair: hair[who], shoes: shoePair(), wearing });
  chalkBag.wear(wearing.bag);   // see chalk-bag.js
}

// ---------- How she moves ----------

// Places are seen from the camera's side: x is left or right, y is height, z is towards the camera
const weight = () => ({ p: V(), v: V() });
const makeBody = () => ({
  chest: weight(), hips: weight(),
  hands: [weight(), weight()], feet: [weight(), weight()],
  tilt: 0, turn: 0, offset: 17, oldHold: null, letGo: true,
});
let body = makeBody();
const allWeights = [body.chest, body.hips, ...body.hands, ...body.feet];
// A foot that is on the tree has a "place", and is in the middle of a "step" while it moves there
body.feet.forEach((f) => { f.step = f.place = null; });

const _t = V(), _u = V(), _w = V();

// Pulls a weight towards a place like a spring. More "stiff" is quicker, more "damp" is less bouncy.
function spring(w, target, stiff, damp, dt) {
  w.v.addScaledVector(_t.subVectors(target, w.p), stiff * dt);
  w.v.multiplyScalar(Math.exp(-damp * dt));
  w.p.addScaledVector(w.v, dt);
}
// Moves a hand or foot to a place without any bounce
function glide(w, target, speed, dt) {
  const k = 1 - Math.exp(-speed * dt);
  _t.subVectors(target, w.p).multiplyScalar(k);
  w.p.add(_t);
  if (dt > 0) w.v.copy(_t).divideScalar(dt);
}
// Moves a hand or foot to a new place, speeding up and slowing down on the way
function follow(w, target, speed, dt) {
  const k = speed * 1.7;
  spring(w, target, k * k, 2 * k, dt);
}

// When the camera turns or rises, the places above are measured from a new side.
// This keeps everything exactly where it was in the world.
function shiftClimber(oldCam, oldH) {
  const c0 = Math.cos(oldCam), s0 = Math.sin(oldCam), c1 = Math.cos(view.cam), s1 = Math.sin(view.cam);
  const dx = axisX(oldH) - axisX(view.h), dz = axisZ(oldH) - axisZ(view.h);
  const turn = (v, mx = 0, mz = 0) => {
    const x = v.x * c0 + v.z * s0 + mx, z = v.z * c0 - v.x * s0 + mz;
    v.x = x * c1 - z * s1;
    v.z = x * s1 + z * c1;
  };
  for (const w of allWeights) { turn(w.p, dx, dz); turn(w.v); }
  if (ragdoll.on) for (const j of allJoints) { turn(j.p, dx, dz); turn(j.was, dx, dz); }
  for (const f of body.feet) if (f.step) turn(f.step.from, dx, dz);
  if (game.move) for (const k of ["start", "end", "spot", "handFrom"]) if (game.move[k]) turn(game.move[k], dx, dz);
  if (game.aim && game.aim.handFrom) turn(game.aim.handFrom, dx, dz);
  for (const b of model.tails) for (const l of b.links) { turn(l.at, dx, dz); turn(l.was, dx, dz); }
}

function placeClimber(at) {
  const s = flat(at);
  allWeights.forEach((w) => w.v.set(0, 0, 0));
  body.chest.p.set(s.x, at.h + STAND, s.z);
  body.hips.p.set(s.x, at.h + STAND - 45, s.z);
  body.hands.forEach((w, i) => w.p.set(s.x + (i ? 34 : -34), at.h + 88, s.z));
  body.feet.forEach((w, i) => { w.p.set(s.x + (i ? 15 : -15), at.h + 8, s.z); w.step = w.place = null; });
  body.tilt = body.turn = 0;
  model.tails.forEach((b) => b.links.forEach((l) => { l.ready = false; }));
}

// Where a hand goes on a hold
function gripPoint(p, out = V()) {
  const s = flat(p);
  if (p.kind === "platform" && p.side !== undefined && p.hole !== p.a) s.x = flat({ ...p, a: edgeAngle(p) + (p.side * 5) / R }).x;   // the near end of the ledge or the planks, not through them to the middle
  if (p.kind === "platform") return out.set(s.x, s.h + 4, s.z);
  if (p.kind === "branch") return out.set(s.x, s.h + 11, s.z + 2);
  if (p.crack) return crackSpot(p.crack, p.h, out);   // see cracks.js
  if (p.kind === "jut") return lipGrip(p.jut, game.move ? game.move.hand : leadHand(), out);   // see juts.js
  if (p.kind === "rung") return out.set(s.x, s.h + 5, barkZ(s.x, s.h) + 24);
  if (p.goat) return out.set(s.x, s.h + 5, barkZ(s.x, s.h) + 27);
  out.set(s.x, s.h + (p.kind === "big" ? 7 : 4), barkZ(s.x, s.h) + (p.kind === "big" ? 17 : 13));
  if (usesPick(p)) { out.y -= PICK.up; out.z += PICK.out - PICK.deep; }   // the handle of an ice pick: see ice-picks.js
  return out;
}
// Where the chest hangs under a hold: low enough for a nearly straight arm
const HANG = 71;
function hangPoint(p, drop = HANG, out = V()) {
  const s = flat(p), y = s.h - drop - pickLow(p);
  return out.set(s.x, y, p.kind === "branch" ? s.z + 3 : p.kind === "jut" ? s.z + 21 : barkZ(s.x, y) + (usesPick(p) ? 37 : 31));
}
// The planks or the ground just under a hold, if there are any
function floorUnder(p) {
  let floor = p.h < 230 ? 0 : -Infinity;
  for (const d of tree.platforms) if (d.h > floor && d.h < p.h && p.h - d.h < 230 && coveredBy(d, p.a, 0.1)) floor = d.h;
  for (const d of tree.juts) if (d.h > floor && d.h < p.h && p.h - d.h < 230 && coveredBy(d, p.a, 0.1)) floor = d.h;
  return floor;
}
// Moves the chest from where it rests only as far as it must for this hand to touch a spot
function chestFor(spot, hand, rest, out = V()) {
  const side = (hand ? 15 : -15) * SIZE;
  out.copy(rest);
  _u.set(rest.x + side - spot.x, rest.y + 22 - spot.y, 0);
  const far = _u.length(), most = ARM * 1.6 * (armRelaxed() / ARM_RELAXED);
  if (far > most) out.addScaledVector(_u, most / far - 1);
  out.z = Math.max(barkZ(out.x, out.y) + 31, rest.z - 24);   // from a branch she cannot get all the way to the bark yet
  return out;
}

const leadHand = () => game.hand;

// On a branch there is nothing to stand on: with "crouch" the knees come up, to kick down in the jump
function dangleFeet(dt, loose, lineX = 0, crouch = 0) {
  body.feet.forEach((f, i) => {
    f.step = f.place = null;
    const hips = body.hips.p;
    _w.set(hips.x + (i ? 9 : -9) + lineX * LEG * 1.9, hips.y - (LEG * ((i ? 1.78 : 1.66) - crouch * 0.85) + 6) * Math.sqrt(1 - lineX * lineX * 0.8), hips.z + 5 + crouch * 14 + Math.sin(view.time * 1.7 + i) * 4);
    spring(f, _w, loose ? 62 + crouch * 90 : 90, loose ? 3.2 + crouch * 9 : 7, dt);
    f.p.y = Math.min(f.p.y, hips.y - LEG * ((i ? 1.45 : 1.25) - crouch * 0.6) * (1 - Math.abs(lineX) * 0.5));   // legs hang, they do not fold up
    f.p.z = Math.max(f.p.z, barkZ(f.p.x, f.p.y) + 9);
  });
}

// A spot on the bark at x and height, remembered as a place on the tree so that it stays put
const barkPlace = (x, h) => ({ a: view.cam + Math.asin(clamp((x - flat({ a: 0, rad: 0, h }).x) / R, -0.9, 0.9)), h, rad: R, hold: null, side: 0 });

// Where a foot is when it stands on a place
function footPoint(place, out) {
  const s = flat(place), hold = place.hold;
  const up = !hold ? 0 : hold.kind === "big" ? 17 : hold.kind === "rung" ? 9 : 11;
  const outward = !hold ? 9 : hold.kind === "rung" ? 19 : 14;
  if (place.ladder) return out.set(s.x + place.side, s.h + 10, barkZ(s.x, s.h) + 32);   // the front of the foot is on the rung, so the ankle is behind it
  if (place.crack) return out.set(s.x, s.h, barkZ(s.x, s.h) + 3);   // the toes are inside
  if (place.top) return out.set(s.x, s.h, s.z);   // on top of something that juts out: see juts.js
  return out.set(s.x + place.side, s.h + up, barkZ(s.x, s.h) + outward);
}

// Finds somewhere to put a foot: a real hold if one is close, else flat on the bark
function findFoothold(i, x, y, floor, crouch) {
  const s = i ? 1 : -1, hips = body.hips.p, other = body.feet[1 - i].place;
  let best = null, least = 36;
  for (const p of tree.points) {
    if (Math.abs(p.h - y) > 50 || p.kind === "platform" || p.kind === "branch" || p.kind === "jut" || p.goat || p.crack || Math.cos(p.a - view.cam) < 0.3) continue;
    const f = flat(p), across = (f.x - hips.x) * s, down = hips.y - f.h;
    if (across < (p.kind === "rung" ? -9 : 2) || across > 40 || down < 60 - crouch * 32 || Math.hypot(across - 9, down) > LEG * 1.95) continue;
    if (other && other.hold === p && p.kind !== "rung") continue;
    const off = Math.hypot(f.x - x, (f.h - y) * 0.8);
    if (off < least) { least = off; best = p; }
  }
  if (best && best.h > floor + 14) return { a: best.a, h: best.h, rad: best.rad, hold: best, side: best.kind === "rung" ? s * 8 : 0 };
  return barkPlace(x, Math.max(y, floor + 8));
}

// On a ladder the feet climb the rungs too. While one hand goes up, the opposite foot steps up two rungs,
// and the other leg pushes her up. Each foot has its own rungs, so it works the same way going down.
const LADDER_HANG = 72;
// She hangs back a little from a ladder, so that there is room for her knees in front of her
const ladderPoint = (ladder, h, out) => {
  hangPoint({ kind: "rung", a: ladder.a, rad: R, h }, LADDER_HANG, out);
  out.z += 21;
  return out;
};
const onLadder = () => game.at.kind === "rung" && (!game.move || game.move.to.ladder === game.at.ladder);
function ladderFeet(dt) {
  const grip = game.move ? game.move.to : game.at, { ladder } = grip, n = ladder.rungs.indexOf(grip), floor = floorUnder(ladder.rungs[0]);
  body.feet.forEach((f, i) => {
    const s = i ? 1 : -1, r = n - (grip.hand === i ? 5 : 4), hold = ladder.rungs[r] || null;
    const h = Math.max(ladder.from + r * 40, floor + 8);   // under the lowest rung her feet are on the bark
    if (!f.place || f.place.ladder !== ladder || f.place.h !== h) {
      f.place = { a: ladder.a, h, rad: R, hold, side: s * 9, ladder };
      f.step = { t: 0, from: f.p.clone() };
    }
    footPoint(f.place, _foot);
    if (f.step) {
      f.step.t = Math.min(1, f.step.t + dt / (SETTINGS.ladderSpeed * 1.1));
      const t = smooth(f.step.t);
      f.p.lerpVectors(f.step.from, _foot, t);
      f.p.z += Math.sin(t * Math.PI) * 20;   // out and around the rung between
      if (f.step.t >= 1) { f.step = null; sound.step(); }
    } else f.p.copy(_foot);
    f.v.set(0, 0, 0);
  });
}

const _foot = V();
// "crouch" goes from 0 to 1: the feet step up under her, so that the legs are bent and ready to push
function climbFeet(dt, crouch = 0) {
  // A foot stays exactly where it was put until the hips have moved on, then steps to a new place
  const hips = body.hips.p, floor = floorUnder(game.move ? game.move.to : game.at);
  body.feet.forEach((f, i) => {
    const s = i ? 1 : -1, other = body.feet[1 - i], high = i === leadHand();
    // Look a little ahead, to step to where the hips are going
    const x = hips.x + clamp(body.hips.v.x * 0.1, -14, 14) + s * (high ? 22 : 17);
    const y = hips.y + clamp(body.hips.v.y * 0.1, -12, 16) - mix(high ? 60 : 74, high ? 34 : 44, crouch);
    let stretch = 0;
    if (f.place) {
      footPoint(f.place, _foot);
      const across = (_foot.x - hips.x) * s, down = hips.y - _foot.y;
      stretch = Math.hypot(across - 9, down) / LEG;
      const off = Math.hypot(_foot.x - x, _foot.y - y);
      const bad = stretch > 1.97 || down < 47 - crouch * 25 || across < -10 || across > 56;
      if (!f.step && (bad || off > mix(38, 15, crouch)) && (!other.step || other.step.t > 0.6 || stretch > 2.2)) {
        const next = findFoothold(i, x, y, floor, crouch);
        // A step must be worth it
        if (bad || Math.hypot(footPoint(next, _w).x - _foot.x, _w.y - _foot.y) > 16) {
          f.place = next;
          f.step = { t: 0, from: f.p.clone() };
        }
      }
    } else if (!other.step || other.step.t > 0.5) {
      f.place = findFoothold(i, x, y, floor, crouch);
      f.step = { t: 0, from: f.p.clone() };
    } else {
      // Waiting for the other foot to land
      spring(f, _w.set(x, y, barkZ(x, y) + 20), 60, 9, dt);
      return;
    }
    footPoint(f.place, _foot);
    if (f.step) {
      f.step.t = Math.min(1, f.step.t + dt * (stretch > 2.1 ? 5.5 : 3.8 + crouch * 4));
      const t = smooth(f.step.t), lift = Math.sin(t * Math.PI);
      f.p.lerpVectors(f.step.from, _foot, t);
      f.p.z += lift * 13;
      f.p.y += lift * 5;
      if (f.step.t >= 1) { f.step = null; sound.step(); }
    } else f.p.copy(_foot);
    f.v.set(0, 0, 0);
  });
}

// The legs in a dyno: they push her off until they are straight, trail behind, and come up with bent knees
const _launch = V();
function dynoFeet(dt, move) {
  const { t } = move, hips = body.hips.p;
  _launch.subVectors(move.end, move.start).setZ(0);
  _launch.y += 0.5 * move.gravity * move.seconds * move.seconds;   // the way she takes off
  _launch.normalize();
  move.off = move.off || [false, false];
  body.feet.forEach((f, i) => {
    const s = i ? 1 : -1, high = i === move.hand;
    if (!move.off[i]) {
      if (f.place) glide(f, footPoint(f.place, _foot), 34, dt);
      else f.v.set(0, 0, 0);
      const standing = f.place || move.from.kind === "platform";
      if (standing && t < (high ? 0.36 : 0.42) && f.p.distanceTo(hips) < LEG * 1.94) return;
      move.off[i] = true;
      f.step = f.place = null;
      puff(f.p, 4, { colour: "#d9c4a4" });
    }
    const tuck = smooth((t - 0.42) / 0.25) * (1 - smooth((t - 0.8) / 0.2));
    _w.copy(hips).addScaledVector(_launch, -LEG * 1.88 * (1 - smooth((t - 0.45) / 0.3)));
    _w.y -= LEG * 1.8 * smooth((t - 0.45) / 0.3);
    _w.x += s * mix(8, 15, tuck);
    _w.y += tuck * LEG * (high ? 0.75 : 0.3);
    _w.z += 6 + tuck * 8;
    _w.z = Math.max(_w.z, barkZ(_w.x, _w.y) + 10);
    spring(f, _w, 260, 22, dt);
    f.p.z = Math.max(f.p.z, barkZ(f.p.x, f.p.y) + 9);
  });
}

const FEET_APART = 13;   // how far each foot is from the middle when she stands: almost right under the hip
function standFeet(x, y, z, dt, speed = 12) {
  body.feet.forEach((f, i) => { f.step = f.place = null; follow(f, _w.set(x + (i ? FEET_APART : -FEET_APART), y + 8, z + (i ? 2 : -2)), speed, dt); });
}

// She hangs and climbs beside the ledges on El Capitan, never in them: see outOfLedges() in cap.js
function besideLedges() {
  const { chest, hips, hands, feet } = body;
  for (const [w, room] of [[chest, 25], [hips, 27], [feet[0], 9], [feet[1], 9], [hands[0], 4], [hands[1], 4]]) {
    _t.copy(w.p);
    const way = outOfLedges(w.p, room, w === chest || w === hips ? "side" : null);
    if (!way) continue;
    _t.subVectors(w.p, _t).normalize();
    const into = w.v.dot(_t);
    if (into < 0) w.v.addScaledVector(_t, -into);
  }
}

function hipsFollow(dt, tuck = 0, stiff = 120, damp = 11) {
  const c = body.chest.p;
  const feet = (body.feet[0].p.x + body.feet[1].p.x) / 2;
  spring(body.hips, _w.set(mix(c.x, feet, 0.22), c.y - 44, c.z + 3 + tuck), stiff, damp, dt);
  // The back cannot stretch
  _t.subVectors(body.hips.p, c);
  const long = _t.length();
  if (long > 47 || long < 40) body.hips.p.copy(c).addScaledVector(_t, clamp(long, 40, 47) / long);
}

// The reaching hand goes from where it was towards the end of the aim line, and away from the bark on the way
function handToAim(hand, dt) {
  const { aim } = game, t = smooth(aim.t / SETTINGS.aimExtendSeconds);
  if (!aim.handFrom) aim.handFrom = hand.p.clone();
  aimSpot(_spot);
  if (t < 1) {
    _spot.lerpVectors(aim.handFrom, _spot, t);
    _spot.z += Math.sin(t * Math.PI) * 12;
  }
  glide(hand, _spot, 26, dt);
}

// Does the free hand still hold the one before? Once it lets go, it does not go back.
function keepsOld() {
  const { at, prev, aim } = game, s = leadHand() ? -1 : 1, c = body.chest.p;
  if (body.oldHold !== prev) { body.oldHold = prev; body.letGo = !prev || prev.kind === "platform" || prev.kind === "branch" || prev.kind === "jut" || at.kind === "branch"; }
  if (aim || game.swing > 0) body.letGo = true;
  if (body.letGo) return false;
  const p = flat(prev);
  body.letGo = Math.hypot(p.x - c.x - s * 19, p.h - pickLow(prev) - c.y - 22) > ARM * 1.85 || (p.x - c.x) * s < -10;
  return !body.letGo;
}

// Where a hand is when the arm hangs down
function hangingHand(side, s) {
  const { p } = body.chest;
  return _w.set(p.x + side * (isGirl() ? 26 : 28), p.y + 5 - 76.6 * armRelaxed(), s.z + 5);
}

// Where a hand is when it rests on the hip
const handOnHip = (side, z, out) => out.set(body.chest.p.x + side * (isGirl() ? 27 : 31), body.hips.p.y + (isGirl() ? 8 : 1), z + 2);

// Where the right hand is in a wave. The girl's arms are shorter, so her hand stays closer: otherwise her arm would stretch at each swing
const wavingHand = (t, z, out) => {
  const long = armRelaxed() / ARM_RELAXED, shoulder = isGirl() ? 14 : 15.5;
  return out.set(body.chest.p.x + shoulder + (31.5 + Math.sin(t * 8) * 9) * long, body.chest.p.y + 10 + 36 * long, z + 16);
};

// The hand goes up in a curve in front of her, so that the elbow stays low on the way. "much" goes from 0 (where it rests) to 1
const _wave = V();
function liftToWave(rest, t, z, much) {
  wavingHand(t, z, _wave);
  const curve = Math.sin(much * Math.PI) * armRelaxed() / ARM_RELAXED;
  rest.lerp(_wave, much).x += curve * 4;
  rest.z += curve * 22;
  return rest;
}

const _aim = V(), _hang = V(), _grip = V(), _reach = V(), _spot = V();

function updateClimber(dt) {
  if (dt <= 0) return;
  const { at, prev, move, aim } = game, mode = remote.poseMode();
  const { chest, hips, hands, feet } = body;
  const lead = hands[leadHand()], free = hands[1 - leadHand()], freeSide = leadHand() ? -1 : 1;

  if (mode !== "platform") gait.deck = null;
  if (mode === "platform") {
    updateWalk(dt);   // see walk.js
    if (aim && !aim.dyno) {
      handToAim(hands[aim.hand], dt);
      follow(hands[1 - aim.hand], _w.set(chest.p.x + (aim.hand ? -34 : 34), chest.p.y - 30, chest.p.z - 14), 10, dt);
    } else if (aim) hands.forEach((w, i) => follow(w, _w.set(chest.p.x + (i ? 29 : -29), chest.p.y - 52, chest.p.z + 32), 9, dt));
  } else if (mode === "won") {
    summit.pose(dt);   // see summit.js
  } else if (mode === "title") {
    const s = flat(at), breathe = Math.sin(view.time * 2.2) * 1.2;
    _hang.set(s.x, at.h + STAND - 2 + breathe, s.z);
    spring(chest, _hang, 90, 12, dt);
    hipsFollow(dt);
    standFeet(s.x, at.h, s.z, dt);
    if (game.shopping || (!isGirl() && Math.sin(view.time * 0.9) <= 0.1)) {
      // Both arms hang down
      hands.forEach((w, i) => follow(w, hangingHand(i ? 1 : -1, s), 9, dt));
    } else {
      if (!isGirl()) follow(hands[0], hangingHand(-1, s), 9, dt);
      else follow(hands[0], handOnHip(-1, s.z, _w), 9, dt);
      follow(hands[1], liftToWave(handOnHip(1, s.z, _w), view.time, s.z, smooth((Math.sin(view.time * 0.9) - 0.1) / 0.4)), 12, dt);
    }
  } else if (inCrack()) {
    mode === "hold" ? crackHang(dt) : crackClimb(dt);   // see cracks.js
  } else if (onLip()) jutHang(dt);   // see juts.js
  else if (mode === "press") pressUp(dt);
  else if (mode === "hold") {
    gripPoint(at, _grip);
    const crouch = aim && aim.dyno ? smooth(aim.t / 0.3) : 0;
    if (crouch) game.swing = Math.max(0, Math.min(0.45, game.swing) - dt);   // no more swinging: get the feet on the tree
    const swingLeft = smooth(game.swing / 0.45);
    // With planks or the ground right below, she keeps her feet on them
    hangPoint(at, Math.max(38, Math.min(HANG, at.h - pickLow(at) - floorUnder(at) - (at.under ? JUT.stand : 112))), _hang);
    // One shoulder is under the hand, or her head is between her arms if both hands share the hold
    body.offset += ((keepsOld() ? 17 : 4) - body.offset) * (1 - Math.exp(-8 * dt));
    if (at.kind === "rung" && !aim) ladderPoint(at.ladder, at.h, _hang);   // in the middle of the ladder
    else _hang.x += freeSide * body.offset * (1 - swingLeft);
    const tired = game.holdLeft < 0.3 ? Math.sin(view.time * 50) * 1.8 * (1 - game.holdLeft / 0.3) : 0;
    _hang.x += tired + shiver() + Math.sin(view.time * 1.1) * 1.5;
    _hang.y += Math.sin(view.time * 2.1) * 1.1;
    let stiff = 70, damp = 13, tuck = onLadder() && !aim ? 11 : 4;
    if (aim) {
      const load = smooth(aim.t / 0.3);
      if (aim.dyno) {
        // Sink away from the target and bounce, ready to jump
        gripPoint(game.target, _aim);
        _u.subVectors(_aim, _grip).setZ(0).normalize();
        const pump = 12 + Math.sin(aim.t * 7) * 4;
        _hang.addScaledVector(_u, -load * pump);
        _hang.z += load * 7;
        tuck = 4 + load * 16;
      } else {
        // Lean and pull up until the free hand can touch the target
        gripPoint(game.target, _aim);
        chestFor(_aim, aim.hand, _hang, _reach);
        _hang.lerp(_reach, load);
        stiff = 95;
        damp = 15;
      }
    }
    const swinging = game.swing > (crouch ? 0.2 : 0) || at.kind === "branch";
    let lineX = 0;
    if (swinging) { stiff = 34; damp = 4; }
    if (game.swing > 0) {
      // Swing from the hand like a pendulum, a little less each time, and settle as the swing ends
      const s = game.pendulum;
      s.t += dt;
      const angle = s.dir * s.wide * Math.sin(s.t * 5.2) * Math.exp(-s.t * 0.75) * swingLeft;
      const drop = _grip.y - _hang.y;
      _hang.x += Math.sin(angle) * drop;
      _hang.y = _grip.y - Math.cos(angle) * drop;
      _hang.z += Math.abs(Math.sin(angle)) * 14 + 6;
      lineX = Math.sin(angle);
      stiff = mix(70, 170, swingLeft);
      damp = 13;
    }
    spring(chest, _hang, stiff, damp, dt);
    // An arm cannot stretch: the body swings around the hand
    _t.set(chest.p.x - freeSide * 19 - _grip.x, chest.p.y + 22 - _grip.y, chest.p.z - _grip.z);
    const far = _t.length(), most = ARM * 1.96;
    if (far > most) {
      _t.divideScalar(far);
      chest.p.addScaledVector(_t, (most - far) * (1 - Math.exp(-24 * dt)));
      const away = chest.v.dot(_t);
      if (away > 0) chest.v.addScaledVector(_t, -away * 0.8);
    }
    chest.p.z = Math.max(chest.p.z, barkZ(chest.p.x, chest.p.y) + 22);
    if (lineX) {
      // Hips and legs trail behind on the same line, like the end of a rope
      _w.set(chest.p.x + lineX * 50, chest.p.y - 44 * Math.sqrt(1 - lineX * lineX), chest.p.z + 5);
      spring(hips, _w, 150, 9, dt);
      _t.subVectors(hips.p, chest.p);
      hips.p.copy(chest.p).addScaledVector(_t, clamp(_t.length(), 40, 47) / _t.length());
    } else hipsFollow(dt, tuck, swinging ? 70 : 120, swinging ? 4 : 11);
    glide(lead, _grip, aim && aim.swapped ? mix(12, 38, smooth(aim.t / 0.35)) : 38, dt);   // not in a flash if it comes from the hold before
    if (aim && !aim.dyno && hands[aim.hand] === free) {
      handToAim(free, dt);
    } else {
      // Keep the old hold while it is close enough, else share this one
      const old = keepsOld() ? gripPoint(prev, _aim) : null;
      if (race.won && game.swing < 0.6) _w.set(chest.p.x + freeSide * 34, chest.p.y + 62 + Math.sin(view.time * 9) * 9, chest.p.z + 14);   // a fist in the air
      else if (old) _w.copy(old);
      else if (game.swing > 0.35) _w.set(chest.p.x + freeSide * 40, chest.p.y - 8 - lineX * freeSide * 14, chest.p.z - 12);   // out to the side for balance
      else _w.copy(_grip).add(_t.set(freeSide * 13, -5, at.kind === "branch" ? 3 : -3));
      if (game.swing <= 0.35) _w.z += Math.min(7, _w.distanceTo(free.p) * 0.2);   // off the bark on the way
      follow(free, _w, 13, dt);
      // The arm folds beside her, it does not go through her shoulder
      _t.set(free.p.x - chest.p.x - freeSide * 19, free.p.y - chest.p.y - 8, 0);
      const near = _t.length();
      if (near < 28 && !old) free.p.addScaledVector(_t.set(freeSide, 0.15, 0), (28 - near) * (1 - Math.exp(-20 * dt)));
    }
    if (swinging) dangleFeet(dt, true, lineX, at.kind === "branch" ? crouch : 0);
    else if (onLadder() && !crouch) ladderFeet(dt);
    else if (standsOnJut() && !crouch) jutFeet(dt);   // see juts.js
    else climbFeet(dt, crouch);
  } else if (mode === "reach") {
    // The hand is already near the target, so this is quick. The body follows after.
    const t = move.t, hand = hands[move.hand], other = hands[1 - move.hand];
    if (move.caught) gripPoint(move.to, move.spot);
    _w.lerpVectors(move.handFrom, move.spot, smooth(t));
    _w.z += Math.sin(t * Math.PI) * Math.min(9, move.handFrom.distanceTo(move.spot) * 0.12);
    if (move.to.kind === "platform" && move.to.side) _w.x -= move.to.side * Math.sin(t * Math.PI) * 14;   // around the edge
    glide(hand, _w, 60, dt);
    if (move.from.kind !== "platform") { gripPoint(move.from, _grip); glide(other, _grip, 30, dt); }
    if (move.from.kind === "platform") _hang.copy(chest.p);
    else hangPoint(move.from, HANG, _hang).x += (move.hand ? 1 : -1) * 17;
    besideEdge(chestFor(move.spot, move.hand, _hang, _reach), move.to);
    if (onLadder()) {
      // Up or down at a steady speed. The target is a little ahead, because the spring lags behind
      const { ladder } = move.to, h = mix(move.from.h, move.to.h, t + 0.25);
      ladderPoint(ladder, h, _reach);
      _reach.x += (move.hand ? -4 : 4) * Math.sin(t * Math.PI);   // her weight goes over the leg that pushes
      spring(chest, _reach, 260, 26, dt);
    } else spring(chest, _reach, 95, 15, dt);
    hipsFollow(dt, onLadder() ? 11 : 3);
    if (move.from.kind === "platform") dangleFeet(dt, false);
    else if (onLadder()) ladderFeet(dt);
    else climbFeet(dt);
  } else if (mode === "mantle") {
    mantlePose(dt);   // see mantle.js
  } else if (mode === "stepdown") {
    stepDownPose(dt);   // see mantle.js
  } else if (mode === "dyno") {
    // A real jump: a straight line plus the rise and fall that gravity gives
    const t = move.t;
    if (move.caught) { hangPoint(move.to, 74, move.end); gripPoint(move.to, move.spot); }
    _w.copy(chest.p);
    // Her legs push first, so she does not start at full speed
    const push = 0.3, go = (t < push ? (t * t) / (2 * push) : t - push / 2) / (1 - push / 2);
    chest.p.lerpVectors(move.start, move.end, go);
    chest.p.y += 0.5 * move.gravity * move.seconds * move.seconds * go * (1 - go);
    chest.p.z += Math.sin(go * Math.PI) * 24;
    chest.v.subVectors(chest.p, _w).divideScalar(dt).clampLength(0, 700);
    hipsFollow(dt, 4 + Math.sin(move.t * Math.PI) * 8, 220, 14);
    const lie = Math.atan2(chest.p.x - hips.p.x, chest.p.y - hips.p.y), c = Math.cos(lie), s = Math.sin(lie);
    const beside = (x, y, z) => _w.set(chest.p.x + x * c + y * s, chest.p.y - x * s + y * c, chest.p.z + z);   // turned with her body
    const hand = hands[move.hand], other = hands[1 - move.hand], up = smooth((move.t - 0.2) / 0.6);
    if (move.t < 0.2) gripPoint(move.from, _grip).y -= 4;
    if (move.t < 0.2 && move.from.kind !== "platform") hands.forEach((w) => follow(w, _grip, 20, dt));
    else {
      beside(move.hand ? 20 : -20, 60, -8).lerp(move.spot, up);
      glide(hand, _w, 26, dt);
      follow(other, beside(move.hand ? -40 : 40, 34 - up * 24, -10), 13, dt);
    }
    dynoFeet(dt, move);
  } else if (mode === "rest") {
    superPower.pose(dt);   // see power.js
    return;
  } else if (mode === "fall") {
    updateRagdoll(dt);
    return;
  } else if (mode === "getup") {
    updateRising(dt);   // see race.js
    return;
  } else if (mode === "chute") {
    updateChute(dt);   // see parachute.js
  } else if (mode === "lasso") {
    lasso.fly(dt);   // see lasso.js
  } else if (mode === "swept") {
    // Hanging from the claws of the dragon
    const e = game.dragon, low = DRAGON_HANG;
    _hang.set(e.x, e.h - low - 68, e.z);
    chest.v.set(e.dir * 220, 60, 0);
    chest.p.lerp(_hang, 1 - Math.exp(-16 * dt));
    hipsFollow(dt, 3, 80, 4);
    hands.forEach((w, i) => glide(w, _w.set(e.x + (i ? 13 : -13), e.h - low, e.z), 30, dt));
    dangleFeet(dt, true);
  }

  if (onCap() && ["hold", "reach", "dyno", "chute", "swept"].includes(mode) || mode === "mantle" && chest.p.y < move.to.h) besideLedges();
  remote.pose();   // the hand with the controller
  lasso.pose();    // and the one that throws a lasso
  easeJams(dt);
  easeFlat(dt);
  const pull = mode === "mantle" ? 0 : clamp((chest.p.x - hips.p.x) * -0.02, -0.45, 0.45);
  body.tilt += (pull - body.tilt) * (1 - Math.exp(-12 * dt));
}

// ---------- Putting the model in place ----------

const DOWN = V(0, -1, 0), UP = V(0, 1, 0);
const _a = V(), _b = V(), _dir = V(), _mid = V(), _pole = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const restArm = [V(-1, 0, 0), V(1, 0, 0)];
const restThigh = [V(-1.6, -33, 0).normalize(), V(1.6, -33, 0).normalize()];
const restShin = [V(-0.9, -33, 0).normalize(), V(0.9, -33, 0).normalize()];

// Bends an arm or leg from start to end. "pole" is the way the elbow or knee points.
// "base" is how the chest or hips are turned, so that sleeves and trouser legs turn with them.
// The bend turns towards the pole over a few frames, so elbows and knees never jump from one side to the other.
const _rest = V(), _old = V();
let bends = {};
// "natural" is how much of its length a limb has when it hangs, see ARM_RELAXED.
function poseLimb(name, upper, lower, restUpper, restLower, start, end, pole, length, base, step, natural = 1) {
  _dir.subVectors(end, start);
  let d = _dir.length() || 1;
  _dir.divideScalar(d);
  if (natural < 1) {
    const long = clamp(d / (length * 1.93), natural, 1);
    length *= long;
    upper.scale.x = lower.scale.x = long;
  } else if (upper.scale.x !== 1) upper.scale.x = lower.scale.x = 1;
  if (d > length * 1.985) {
    d = length * 1.985;
    end.copy(start).addScaledVector(_dir, d);
    if (onCap()) outOfLedges(end, 4);
  }
  _pole.copy(pole).normalize();
  _pole.addScaledVector(_dir, -_pole.dot(_dir));
  const sure = Math.min(1, _pole.length() * 2);   // when the limb points along the pole, either side would do
  _pole.normalize();
  const bend = bends[name] || (bends[name] = V());
  _old.copy(bend).addScaledVector(_dir, -bend.dot(_dir));
  if (step > 0 && _old.lengthSq() > 0.01) {
    _old.normalize();
    const angle = Math.atan2(_rest.crossVectors(_old, _pole).dot(_dir), _old.dot(_pole));
    _pole.copy(_old).applyAxisAngle(_dir, clamp(angle * (1 - Math.exp(-13 * sure * step)), -9 * step, 9 * step));
  }
  bend.copy(_pole);
  _mid.copy(start).addScaledVector(_dir, d / 2).addScaledVector(_pole, Math.sqrt(Math.max(0, length * length - (d * d) / 4)));
  // An elbow or a knee that would be in a ledge turns away from it
  if (onCap() && outOfLedges(_old.copy(_mid), 6)) {
    const wide = Math.sqrt(Math.max(0, length * length - (d * d) / 4)), towards = (p) => {
      p.addScaledVector(_dir, -p.dot(_dir));
      if (p.lengthSq() > 0.01) _mid.copy(start).addScaledVector(_dir, d / 2).addScaledVector(bend.copy(p).normalize(), wide);
    };
    towards(_old.sub(start));
    if (outOfLedges(_old.copy(_mid), 6, "side")) towards(_old.sub(_mid));
  }
  upper.position.copy(start);
  upper.quaternion.setFromUnitVectors(_rest.copy(restUpper).applyQuaternion(base), _dir.subVectors(_mid, start).normalize()).multiply(base);
  lower.position.copy(_mid);
  lower.quaternion.setFromUnitVectors(_rest.copy(restLower).applyQuaternion(base), _dir.subVectors(end, _mid).normalize()).multiply(base);
}

// Turns part of the model towards an angle without a jump
function turnTo(part, angle, step, speed = 16) {
  if (step > 0) part.quaternion.slerp(angle, 1 - Math.exp(-speed * step));
  else part.quaternion.copy(angle);
}
const _want = new THREE.Quaternion();

// Pushes a spot away from an arm that goes from a to b
const _near = V();
function clearOf(at, a, b, space) {
  _near.subVectors(b, a);
  _near.multiplyScalar(clamp(_dir.subVectors(at, a).dot(_near) / _near.lengthSq(), 0, 1)).add(a);
  _dir.subVectors(at, _near);
  const far = _dir.length() || 1;
  if (far < space) at.addScaledVector(_dir, space / far - 1);
}

// How wide the cloth is at a height and an angle, between the measured spots
function widthAt(rows, y, angle) {
  const j = Math.floor(y), a = Math.floor(angle), row = rows[j], next = rows[j + 1];
  const wide = (r) => (r ? mix(r[a % AROUND_LEG], r[(a + 1) % AROUND_LEG], angle - a) : 0);
  return row && next ? mix(wide(row), wide(next), y - j) : Math.max(wide(row), wide(next));
}
// Moves a hand out of the trousers, for the way that it is turned now. "i" is 1 for her right hand.
// "ease" is how much of a change it takes at once, so that hands glide over the folds.
const _spotOn = V(), _out = V(), _free = V(), _back = new THREE.Quaternion(), HAND_ROOM = 1.2 * SIZE;
function besideLegs(at, i, holding, ease) {
  const { bones, hands } = model, parts = model.thickness(), side = i ? 1 : -1, spots = parts.hands[i];
  const push = hands[i].userData.push || (hands[i].userData.push = V());
  _free.copy(at);
  if (!holding) for (let turn = 0; turn < 3; turn++) for (const { name, rows } of parts) {
    if (name.endsWith(SIDES[1 - i])) continue;   // the other leg
    const bone = bones[name];
    _back.copy(bone.quaternion).invert();
    let most = 0;
    for (const spot of spots) {
      const p = _spotOn.copy(spot).applyQuaternion(hands[i].quaternion).add(_free).sub(bone.position).applyQuaternion(_back), far = Math.hypot(p.x, p.z);
      // Straight out from the leg, and always to her own side
      if (spot === spots[0]) _out.set(side * Math.max(Math.abs(p.x), far * 0.5, 0.1), 0, p.z).normalize();
      const wide = widthAt(rows, p.y / LEG_SLICE + 40, (Math.atan2(p.z, p.x) / (Math.PI * 2) + 1) * AROUND_LEG);
      if (wide) most = Math.max(most, wide + HAND_ROOM - far);
    }
    if (most > 0) _free.addScaledVector(_out.applyQuaternion(bone.quaternion), most);
  }
  at.add(push.lerp(_free.sub(at), ease));
}

// Whether a hand holds on to something: 0 is her left hand and 1 is her right hand
function holdsOn(side) {
  const { move, aim } = game, mode = remote.poseMode(), lead = side === leadHand();
  if (remote.loose(side) > 0.6) return true;   // the controller
  if (icePicks.shown()) return true;   // an ice pick
  if (mode === "lasso" || lasso.hand(side)) return true;   // the rope
  if (mode === "rest") return lead || superPower.freeHolds();
  if (mode === "hold") {
    if (lead) return true;
    if (aim && !aim.dyno && aim.hand === side) return false;   // reaches for the next hold
    return race.won || keepsOld() || game.swing <= 0.35;       // on the old hold, or both on one. After a race it is a fist in the air
  }
  if (move && mode === "reach") return side === move.hand ? move.t > 0.7 : move.from.kind !== "platform";
  if (move && mode === "dyno") return side === move.hand && move.t > 0.85 ? move.caught : move.t < 0.2 && move.from.kind !== "platform";
  if (move && mode === "mantle") return move.t < (side === move.hand ? 0.2 : 0.24);
  if (move && mode === "stepdown") return move.t < (lead ? 0.45 : 0.2);
  if (move && mode === "press") return side === move.hand ? move.t < 0.2 || move.t > 0.88 : move.t < 0.24;
  return mode === "swept";
}
const HOLDS = [0, 0], LOOSE = [1, 0], OPEN = [0, 1];   // see shapeHands()
// Fingers close fast around a hold and relax slowly. "want" gives the shape for the left hand (0) and the right hand (1) of the model.
function moveFingers(step, want) {
  const now = body.fingers || (body.fingers = [[...LOOSE], [...LOOSE]]);
  now.forEach((hand, i) => {
    const shape = want(i), speed = shape === HOLDS ? 26 : 9;
    shape.forEach((to, k) => {
      hand[k] += (to - hand[k]) * (step ? 1 - Math.exp(-speed * step) : 1);
      if (Math.abs(to - hand[k]) < 0.01) hand[k] = to;
    });
  });
  model.shapeHands(now);
}
function relaxHands(step) {
  const front = Math.cos(body.turn) < 0 && !(remote.poseMode() === "platform" && gait.deck);
  moveFingers(step, (i) => {
    const side = front ? 1 - i : i;   // seen from the front, left and right swap places
    const waves = game.mode === "title" && !game.shopping && !icePicks.shown() && side === 1 && body.hands[1].p.y > body.chest.p.y + 10;
    const falls = game.mode === "fall" && ragdoll.on && !ragdoll.landed;
    return body.clap || waves || falls || (body.hands[side].flat > 0.3 && !icePicks.shown()) ? OPEN : body.hands[side].jam > 0.3 ? JAMMED : holdsOn(side) ? HOLDS : LOOSE;
  });
}

let modelTime = 0;
let headTurn = { x: 0, y: 0, roll: 0, back: 0 };
const _push = V(), _picking = { way: V(), back: V() };

// In the shop she turns around on her spot when you drag. Everywhere else the model stays straight.
let shopTurn = 0;
function turnInShop(step) {
  const { root } = model, on = game.shopping && game.mode === "title";
  shopTurn = on ? shopTurn + (game.turn - shopTurn) * (1 - Math.exp(-14 * step)) : 0;
  const { x, z } = flat(game.at), c = Math.cos(shopTurn), s = Math.sin(shopTurn);
  root.rotation.set(0, shopTurn, 0);
  root.position.set(on ? x - x * c - z * s : 0, on ? model.spikes : 0, on ? z + x * s - z * c : 0);
}

function drawClimberModel() {
  const mode = remote.poseMode(), front = mode === "title" || mode === "podium" || mode === "party", { bones, starts, head, hands, shoes } = model;
  const step = clamp(view.time - modelTime, 0, 0.05);
  modelTime = view.time;
  turnInShop(step);
  icePicks.update(step);
  const climbing = mode === "hold" || mode === "reach" || mode === "dyno" || mode === "swept" || mode === "press" || mode === "rest" || mode === "lasso", mantling = mode === "mantle" && Boolean(game.move);
  const facing = front ? Math.PI + game.spinView : mode === "rest" ? superPower.turn() : mantling ? mantleTurn() : 0;   // she faces you on the title screen and the podium
  body.turn += (facing - body.turn) * (step ? 1 - Math.exp(-9 * step) : 1);
  if (front) body.turn = facing;
  const walking = mode === "platform" && gait.deck;
  if (walking) body.turn = game.at.a - view.cam + gait.yaw;   // see walk.js
  const yaw = body.turn, turned = !walking && !mantling && mode !== "won" && Math.cos(yaw) < 0 ? -1 : 1;

  if ((mode === "fall" || mode === "getup") && ragdoll.on) {
    drawRagdoll();
    relaxHands(step);
    model.twistForearms();
    model.liftArms();
    updateHair(step);
    return;
  }

  // Chest and hips
  const c = body.chest.p, h = body.hips.p;
  _a.subVectors(c, h).normalize();
  const twist = climbing ? clamp((body.hands[1].p.y - body.hands[0].p.y) * 0.0035, -0.35, 0.35) : 0;
  const chestLean = climbing ? -0.1 : mode === "platform" ? -0.28 * bentDown() : 0;
  bones.chest.position.copy(c);
  const ease = front ? 0 : step;
  _want.setFromUnitVectors(UP, _a);
  _want.multiply(_q.setFromEuler(_e.set(chestLean, yaw + (walking ? gait.chestYaw : 0), twist * 0.55)));
  turnTo(bones.chest, _want, ease, 20);
  _want.setFromEuler(_e.set(climbing ? 0.1 : 0, yaw + twist * 0.6, mode === "hold" && game.swing > 0 ? _e.setFromQuaternion(bones.chest.quaternion).z : body.tilt * -0.4));
  if (walking) _want.setFromEuler(_e.set(0, yaw + gait.pelvisYaw, gait.pelvisRoll, "YXZ"));
  if (mantling) _want.setFromEuler(mantleHips(yaw, _e));   // see mantle.js
  _e.order = "XYZ";
  turnTo(bones.hips, _want, ease, walking ? 30 : 16);
  // The hips turn around their own middle, joined to the back
  bones.hips.position.copy(c).add(_b.copy(starts.hips).applyQuaternion(bones.chest.quaternion));

  // Legs. They come before the arms, so that the hands can stay clear of them
  body.feet.forEach((f, side) => {
    const s = side ? 1 : -1, i = turned < 0 ? 1 - side : side, bone = SIDES[i];
    _a.copy(starts["thigh" + bone]).sub(starts.hips).applyQuaternion(bones.hips.quaternion).add(bones.hips.position);
    _b.copy(f.p);
    const pushing = mode === "dyno" && game.move && f.place, onWall = mode === "hold" || mode === "reach" || mode === "rest" || pushing;
    const rungs = onWall && f.place && f.place.ladder;
    if (onWall && !rungs) _b.z += 6;
    _w.set(s * (onWall ? 0.9 : 0.28), onWall ? 0.3 : 0, onWall ? 0.4 : -turned);
    if (front || mode === "won" || mode === "platform" || mode === "stepdown") _w.x = s * 0.1;   // standing: the knees go forward, not out
    if (onWall && f.place && f.place.crack) _w.set(s * mix(1.3, 0.55, f.twist || 0), 0.35, 0.55);   // the knee goes out, and comes in as the foot is twisted
    if (onLip() && !f.place || onWall && f.place && f.place.top) _w.set(s * 0.45, 0, -1);
    if (mode === "press") { const k = f.up || 0, wide = k * (1 - smooth(((game.move ? game.move.t : 1) - 0.8) / 0.18)); _w.set(s * mix(0.4, 0.85, wide), 0.6 * wide, mix(-1, -0.25, wide)); _b.z += 6 * k; }   // knees forward, and out beside her as a foot comes up
    if (mantling) mantleKnee(side, yaw, _a, _b, _w);   // see mantle.js
    if (rungs) _w.set(s * 0.3, 0.3, -1);   // on a ladder the knees go forward, and hardly to the side
    if (walking) _w.set(s * 0.1, 0, -1).applyAxisAngle(UP, yaw);
    if (mode === "rest") superPower.knee(side, _w);
    poseLimb("leg" + bone, bones["thigh" + bone], bones["shin" + bone], restThigh[i], restShin[i], _a, _b, _w, LEG, bones.hips.quaternion, ease);
    const shoe = shoes[i];
    shoe.position.copy(_b);
    _q.setFromUnitVectors(DOWN, _dir.subVectors(_b, bones["shin" + bone].position).normalize());
    if (onWall && f.place && f.place.crack) poseCrackFoot(f, s, _want);
    else if (rungs) _want.setFromEuler(_e.set(0.05, -s * 0.1, 0));
    else if (onWall && !(game.swing > 0) && game.at.kind !== "branch") _want.setFromEuler(_e.set(f.place && f.place.hold ? 0.12 : 0.38, -s * 0.5, 0));
    else if (mode === "press" && f.up > 0.3) _want.setFromEuler(_e.set(0.2, -s * 0.5, 0));
    else if (mantling) _want.setFromEuler(mantleShoe(f, side, yaw, _e));
    else if (walking) _want.setFromEuler(_e.set(-f.roll, f.yaw, 0, "YXZ"));
    else if (mode === "platform" || front || mode === "won" || mode === "stepdown") _want.setFromEuler(_e.set(0, yaw - s * 0.22 * turned, 0));
    else _want.copy(_q).multiply(_q.setFromEuler(_e.set(-0.55, yaw, 0)));
    _e.order = "XYZ";
    if (mode === "rest") superPower.shoe(side, _want);
    turnTo(shoe, _want, ease, walking ? 60 : 14);
  });

  // Arms
  body.hands.forEach((w, side) => {
    const s = side ? 1 : -1;
    // Seen from the front, her left and right swap places
    const i = turned < 0 ? 1 - side : side, bone = SIDES[i];
    _a.copy(starts["arm" + bone]);
    if (isGirl()) _a.x *= GIRL_SHOULDER;
    const raised = smooth((w.p.y - c.y) / 50);   // shoulders lift with the arms
    _a.y += 7 * raised + (mode === "rest" ? superPower.heave() : 0);
    _a.x *= 1 - 0.05 * raised;
    _a.applyQuaternion(bones.chest.quaternion).add(c);
    _b.copy(w.p);
    _w.set(s, -0.7, -0.1 * turned);
    if (climbing) {
      // Elbows point out when the hand is above the shoulder and down when it is in front of her, never out of her back
      _dir.subVectors(_b, _a).normalize();
      const up = smooth(_dir.y * 1.5 - 0.1) * smooth(1.35 + _dir.x * s * 2);
      _w.set(s * mix(0.35, 1, up), mix(-1, -0.45, up), mix(-0.3, 0.05, up));
    }
    // While a hand goes up to wave, the elbow stays beside the ribs, and goes out when the hand is above the shoulder
    if (front) {
      const up = w.p.y - h.y;
      _w.lerp(_t.set(s * 0.3, -0.6, turned), 1 - smooth((w.p.y - c.y + 5) / 45)).lerp(_t.set(s * 0.9, 0.1, 0.8 * turned), 1 - smooth((up - 9) / 9));
    }
    else if (!climbing && w.p.y < c.y) _w.set(s * 0.9, 0.1, 0.8 * turned);
    if (mode === "rest" && superPower.loose(side)) superPower.elbow(_w);
    const clap = body.clap && body.clap[side];
    if (clap) _w.set(s * 0.55, -1, -0.5);   // elbows down, beside the ribs
    if (walking) _w.set(s * 0.75, 0.1, w.p.y < c.y ? 1 : 0.2).applyAxisAngle(UP, yaw);
    // The wrist is a little below the fingers
    if (w.flat) _w.lerp(_t.set(s * 0.8, 0.15, 0.75), w.flat);
    if (mantling) {
      // Elbows back beside her ribs while she pulls, clear of the edge, out and back while she pushes, and behind her when she stands
      const pull = smooth((w.p.y - c.y + 10) / 40);
      _w.set(s * mix(0.8, 0.15, pull), mix(0.12, -0.5, pull), mix(0.75, 1, pull)).lerp(kneeElbow(s, _t), handOut(side, game.move.t)).applyAxisAngle(UP, yaw);   // and out while a hand goes to her knee
    }
    const held = remote.loose(side);   // the hand with the controller, see remote.js
    if (held) remote.elbow(_w);
    const loose = mode === "rest" ? superPower.loose(side) : held;   // shaking a hand out, see power.js
    const grip = (climbing && mode !== "swept" || mantling && !w.flat) && w.p.y > c.y - 30 && loose < 0.5;
    const wrist = mantling ? smooth((w.p.y - c.y + 50) / 40) : climbing && mode !== "swept" ? (1 - loose) * smooth((w.p.y - c.y + 50) / 40) : 0;
    const pick = (climbing || mantling) && icePicks.shown() && held < 0.4;
    if (pick) icePicks.pose(i, _b, _picking.way, _picking.back, mantling ? yaw : 0);
    else {
      const back = mix(6 * wrist, 8, w.flat || 0), turn = mantling ? yaw : 0;
      _b.add(_t.set(Math.sin(turn) * back, mix(-11 * wrist, 3, w.flat || 0), Math.cos(turn) * back));
    }
    if (mantling) mantleHand(i, yaw, _b);   // see mantle.js
    if (w.jam) placeJam(side, _b);   // see cracks.js
    if (!clap) besideLegs(_b, i, grip || w.jam > 0 || w.flat > 0, 1 - Math.exp(-(mantling ? 40 : 14) * step));
    poseLimb("arm" + bone, bones["arm" + bone], bones["fore" + bone], restArm[i], restArm[i], _a, _b, _w, ARM, bones.chest.quaternion, ease, armRelaxed());
    const hand = hands[i];
    hand.position.copy(_b);
    _dir.subVectors(_b, bones["fore" + bone].position).normalize();
    if (grip) _dir.multiplyScalar(0.5).add(_t.set(-s * 0.1, 0.8, -0.12).applyAxisAngle(UP, mantling ? yaw : 0)).normalize();
    // Palms face the tree, or her legs when she stands
    _pole.set(0, 0, 1);
    if (!grip && !climbing) _pole.set(s, 0, 0.15 * turned);
    if (walking || mantling) _pole.applyAxisAngle(UP, yaw);
    if (front && w.p.y > c.y) _pole.set(0, 0, -1);
    if (clap) { _dir.copy(clap.fingers); _pole.copy(clap.back); }
    if (held) remote.hand(_dir, _pole);
    else if (loose) superPower.hand(_dir, _pole);
    if (pick) { _dir.copy(_picking.way); _pole.copy(_picking.back); }
    if (w.jam) turnJam(side, _dir, _pole);
    if (w.flat && !pick) turnFlat(side, _dir, _pole, mantling ? yaw : 0);
    _pole.addScaledVector(_dir, -_pole.dot(_dir)).normalize();
    _t.crossVectors(_dir, _pole);
    turnTo(hand, _want.setFromRotationMatrix(_m.makeBasis(_t, _dir, _pole)), clap ? 0 : ease, pick ? 45 : 20);
  });
  relaxHands(step);

  // Head: looks at the target, or at you
  const t = game.target && !front ? flat(game.target) : null;
  let lookY = 0, lookX = climbing ? 0.42 : 0.08;
  if (t && !(walking && gait.amount > 0.3)) {
    lookY = clamp((c.x - t.x) * 0.011, -0.6, 0.6);
    lookX = clamp((t.h - c.y - 35) * 0.006, -0.45, 0.65);
  }
  if (front) { lookX = -0.02 - (model.nod || 0) + Math.sin(view.time * 0.7) * 0.03; lookY = Math.sin(view.time * 0.5) * 0.12; }
  let tilted = 0;
  if (mode === "rest") ({ x: lookX, y: lookY, roll: tilted } = superPower.look());
  if (remote.on()) { const to = remote.look(); lookX = mix(lookX, to.x, to.on); lookY = mix(lookY, to.y, to.on); }
  if (body.clap) { lookX += body.clap.nod; lookY += body.clap.look; }
  if (model.worn.top && model.worn.top.userData.collar) lookX = Math.max(lookX, -0.12);   // the chin stays above a high collar
  const k = 1 - Math.exp(-8 * step);
  headTurn.x += (lookX - headTurn.x) * k;
  headTurn.y += (lookY - headTurn.y) * k;
  head.position.set(0, NECK * SIZE, 0).applyQuaternion(bones.chest.quaternion).add(c);
  // Her head leans away from an arm that comes close
  _push.set(0, 0, 0);
  if (climbing) {
    _mid.set(0, 9, -3).multiplyScalar(SIZE).applyQuaternion(bones.chest.quaternion).add(head.position);
    SIDES.forEach((name, i) => {
      const elbow = bones["fore" + name].position;
      _old.copy(_mid);
      clearOf(_old, bones["arm" + name].position, elbow, 24);
      clearOf(_old, elbow, hands[i].position, 21);
      _push.add(_old.sub(_mid));
    });
    _push.applyQuaternion(_q.copy(bones.chest.quaternion).invert());
  }
  headTurn.roll += (clamp(_push.x * -0.055 + tilted, -0.38, 0.38) - headTurn.roll) * k;
  headTurn.back += (clamp(_push.length() * 0.045, 0, 0.4) - headTurn.back) * k;
  head.quaternion.copy(bones.chest.quaternion).multiply(_q.setFromEuler(_e.set(headTurn.back, 0, headTurn.roll))).multiply(_q.setFromEuler(_e.set(headTurn.x, headTurn.y, 0, "YXZ")));
  _e.order = "XYZ";
  head.updateMatrix();
  model.twistForearms();
  model.liftArms();
  updateHair(step);
}

// Other climbers, such as the ones on the podium. Everything above works on "model" and "body", so those are lent to them for a moment.
function makeClimber() {
  const c = { model: makeModel(), body: makeBody(), bends: {}, headTurn: { x: 0, y: 0, roll: 0, back: 0 }, modelTime: 0 };
  c.model.root.visible = false;
  rig.add(c.model.root);
  return c;
}
function asClimber(c, act) {
  const own = { model, body, bends, headTurn, modelTime };
  ({ model, body, bends, headTurn, modelTime } = c);
  act();
  c.modelTime = modelTime;
  ({ model, body, bends, headTurn, modelTime } = own);
}

// Braids are chains: each link keeps moving, falls, and stays close to the one above it.
// They lie on her back between the shoulder blades, and never touch her arms or each other.
const LINK = 5.5 * SIZE;
const _root = V(), _spine = V(), _tied = V();
const _flip = new THREE.Quaternion();

const hairArms = SIDES.flatMap(() => [{ a: V(), b: V(), thick: 14.5 * SIZE }, { a: V(), b: V(), thick: 9.5 * SIZE }]);

// Lifts a link off an arm, straight out from her back
function liftOff(at, { a, b, thick }, slim = 1) {
  thick *= slim;
  _near.subVectors(b, a);
  _near.multiplyScalar(clamp(_dir.subVectors(at, a).dot(_near) / _near.lengthSq(), 0, 1)).add(a).sub(at);
  const beside = _near.x * _near.x + _near.y * _near.y;
  if (beside < thick * thick) at.z = Math.max(at.z, Math.min(at.z + _near.z + Math.sqrt(thick * thick - beside), 26 * SIZE));
}

function updateHair(step) {
  const { bones, hands, head, tails, sway } = model, { position, quaternion } = bones.chest;
  // Everything here is seen from her back: x across, y up, z out of her back
  _flip.copy(quaternion).invert();
  const toBack = (from, out) => out.subVectors(from, position).applyQuaternion(_flip);
  SIDES.forEach((name, k) => {
    const [upper, lower] = [hairArms[k * 2], hairArms[k * 2 + 1]];
    toBack(bones["arm" + name].position, upper.a);
    toBack(bones["fore" + name].position, upper.b);
    lower.a.copy(upper.b);
    toBack(hands[k].position, lower.b);
  });
  const { bulk, back } = model.worn.top.userData;   // jackets are thicker, and hang straight down
  const layOnBack = (at, { lie, high, room }, i) => {
    toBack(at, _spine);
    const y = _spine.y / SIZE;
    if (high) {
      // From the side of the head, over the shoulder
      _spine.x = lie * clamp(_spine.x * lie, 10.2 * SIZE, 14 * SIZE);
      _spine.z = clamp(_spine.z, -3 * SIZE, 16 * SIZE);
      const spot = [_spine.x / SIZE, y, _spine.z / SIZE], over = room + bulk;
      if (y < 16 && skinDistance(model.shape)(...spot) < over) _spine.fromArray(onSkin(skinDistance(model.shape), spot, over)).multiplyScalar(SIZE);
      for (const arm of hairArms) liftOff(_spine, arm, 0.55);
    } else {
      _spine.x = lie ? lie * clamp(_spine.x * lie, 4.4 * SIZE, mix(7, 10, smooth((8 - y) / 40)) * SIZE) : clamp(_spine.x * 0.985, -5 * SIZE, 5 * SIZE);
      // Out over a collar or a hood little by little: when a link has to go further than it can reach, the braid folds
      const reach = (_tied.z + i * LINK * 0.72) / SIZE - room;
      const under = back ? Math.max(backAt(model.shape, y), Math.min(backAt(back, y) - 0.4, reach)) : backAt(model.shape, y), bag = Math.min(packBack(y), (_tied.z + i * LINK * 0.95) / SIZE - room);   // see parachute.js
      _spine.z = Math.max(_spine.z, (Math.max(under, bag) + room) * SIZE + bentDown() * 9);
      for (const arm of hairArms) liftOff(_spine, arm);
    }
    at.copy(_spine).applyQuaternion(quaternion).add(position);
  };
  for (const t of tails) {
    const { root, links } = t;
    _root.copy(root).multiplyScalar(SIZE).applyMatrix4(head.matrix);
    if (!links[0].ready || links[0].at.distanceTo(_root) > 260) {
      links.forEach((l, i) => {
        l.at.copy(_root);
        l.at.y -= i * LINK;
        l.was.copy(l.at);
        l.ready = true;
      });
    }
    links[0].at.copy(_root);
    toBack(_root, _tied);
    if (step > 0) {
      for (const l of links.slice(1)) {
        _dir.subVectors(l.at, l.was).multiplyScalar(Math.pow(0.0001, step)).clampLength(0, 7);
        l.was.copy(l.at);
        l.at.add(_dir);
        l.at.y -= 3000 * step * step;
      }
    }
    // A few rounds, because keeping the length can push a link back into something
    for (let round = 0; round < 4; round++) {
      links.forEach((l, i) => {
        if (i === 0) return;
        const above = links[i - 1].at;
        _dir.subVectors(l.at, above).setLength(LINK);
        l.at.copy(above).add(_dir);
        layOnBack(l.at, t, i);
      });
    }
    links.forEach((l, i) => {
      l.at.y = Math.max(l.at.y, onSea() && game.mode === "fall" ? SEA : 4);   // the ground, or the water
      l.link.position.copy(l.at);
      if (i === 0) l.link.quaternion.copy(quaternion);
      else l.link.quaternion.setFromUnitVectors(DOWN, _dir.subVectors(l.at, links[i - 1].at).normalize()).multiply(_q.setFromAxisAngle(UP, body.turn));
    });
  }
  // Long loose hair swings a little from side to side, like a tail would
  toBack(tails[0].links[5].at, _spine);
  const swing = clamp(_spine.x / (26 * SIZE), -0.22, 0.22);
  _spine.set(0, 14 * SIZE, 4 * SIZE);
  sway.quaternion.copy(quaternion).multiply(_q.setFromAxisAngle(_dir.set(0, 0, 1), swing));
  sway.position.copy(position).add(_dir.copy(_spine).applyQuaternion(quaternion)).sub(_spine.applyQuaternion(sway.quaternion));
}
