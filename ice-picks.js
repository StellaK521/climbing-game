// The ice picks for the snowy mountain, one in each hand. She does not touch the holds there:
// the point of a pick goes into the ice, and she hangs from its handle.

// Where the point of a pick is, seen from the middle of the hand: this far up, and this far towards the mountain.
const PICK = { up: 27, out: 17, deep: 6 };   // "deep" is how far the point goes into the ice
const usesPick = (p) => onSnow() && (isSmall(p) || p.kind === "big" || p.kind === "jut");
const pickLow = (p) => (usesPick(p) ? PICK.up : 0);   // how much lower her hand is than the hold

let pickParts = null;
function getPickParts() {
  if (pickParts) return pickParts;
  // y is up along the handle, and -z is towards the ice
  const bend = [[-15, -2.6], [-9, 0.2], [0, 0], [10, 3.6], [20, 4.2], [28, 1.6], [32, -1]];
  const path = new THREE.CatmullRomCurve3(bend.map(([y, z]) => new THREE.Vector3(0, y, z)));
  // A tube along part of the handle. "size" is how thick it is at each spot
  const tube = (from, to, size, steps = 26) => {
    const ROUND = 12, pos = [], index = [], p = new THREE.Vector3(), way = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      const t = mix(from, to, i / steps), end = i === 0 || i === steps ? 0.55 : 1, r = size(t) * end;
      path.getPointAt(t, p);
      path.getTangentAt(t, way);
      for (let j = 0; j <= ROUND; j++) {
        const a = (j / ROUND) * Math.PI * 2, side = Math.cos(a) * r * 0.78, out = Math.sin(a) * r * 1.2;
        pos.push(side, p.y - way.z * out, p.z + way.y * out);
        if (i < steps && j < ROUND) { const k = i * (ROUND + 1) + j, l = k + ROUND + 1; index.push(k, k + 1, l, k + 1, l + 1, l); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  // A flat piece of steel: a drawing of its side, as [towards the ice, up]
  const plate = (points, thick) => {
    const s = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
    return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.35, bevelSegments: 1 }).translate(0, 0, -thick / 2).rotateY(Math.PI / 2);
  };
  // The pick: curved, with teeth on its lower side
  const top = [], low = [], tip = [PICK.out, PICK.up], TEETH = 9;
  const line = (t) => [mix(1, tip[0], t), mix(34.6, tip[1], Math.pow(t, 1.55))];
  for (let i = 0; i <= 12; i++) top.push(line(i / 12));
  for (let i = TEETH * 2; i >= 1; i--) {
    const t = i / (TEETH * 2 + 1), [z, y] = line(t);
    low.push([z, y - mix(4.6, 0.9, t) - (i % 2 ? 0.9 * (1 - t * 0.5) : 0)]);
  }
  pickParts = {
    handle: tube(0.36, 0.97, () => 1.55),
    grip: tube(0.05, 0.42, (t) => 1.95 + 0.22 * Math.sin(t * 190)),
    rest: plate([[1, -10], [4.6, -11.6], [6.4, -9.4], [5.6, -7], [4.4, -8.6], [1.2, -6.6]], 1.6),         // a hook under the little finger
    spike: plate([[-1, -13], [1.8, -13], [3.8, -20], [1, -16.4]], 1),
    blade: plate([...top, ...low], 0.8),
    head: plate([[-3.6, 29.5], [2.2, 28.6], [4.8, 30.4], [3.6, 35], [-2, 36.2], [-5.4, 34]], 2.4),
    hammer: plate([[-4, 31], [-4, 35.2], [-10.6, 35.8], [-12, 32.4], [-10.8, 31.4]], 3),
    steel: new THREE.MeshStandardMaterial({ color: "#aab3bd", roughness: 0.32, metalness: 0.35 }),
    dark: new THREE.MeshStandardMaterial({ color: "#3b4047", roughness: 0.4, metalness: 0.3 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#1d1f22", roughness: 0.85 }),
  };
  return pickParts;
}

function makePick(colour) {
  const { handle, grip, rest, spike, blade, head, hammer, steel, dark, rubber } = getPickParts(), root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.35, side: THREE.DoubleSide });
  for (const [shape, material] of [[handle, paint], [grip, rubber], [rest, rubber], [spike, dark], [blade, dark], [head, steel], [hammer, dark]]) {
    const m = new THREE.Mesh(shape, material);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
  }
  return root;
}

const icePicks = (() => {
  let picks = null, lifted = [0, 0];   // how far each pick is swung back, in radians
  const FINGERS = 9.5;                 // from the wrist to the middle of the fist
  const right = V(1, 0, 0), m = new THREE.Matrix4(), side = V();
  // How a hand holds a pick that is upright: fingers up and forward, back of the hand to the outside
  const hold = (s) => ({ way: V(0, 0.6, -0.8), back: V(s, 0, 0) });

  function make() {
    picks = ["#1f6fd6", "#f0701c"].map((colour, i) => {
      const pick = makePick(colour), { way, back } = hold(i ? 1 : -1);
      pick.position.set(0, FINGERS, -2.2);
      pick.quaternion.setFromRotationMatrix(m.makeBasis(side.crossVectors(way, back), way, back)).invert();
      model.hands[i].add(pick);
      return pick;
    });
  }
  const shown = () => onSnow() && !game.shopping && !["swept", "podium", "party"].includes(game.mode) && !document.body.classList.contains("on-choose");

  // Every frame, before the arms are drawn. A pick goes back while she reaches, and comes down as she gets there
  function update(step) {
    const on = shown();
    if (on && !picks) make();
    if (picks) picks.forEach((p, i) => { p.visible = on && remote.loose(i) < 0.4; });   // a hand with the controller has none
    if (!on) return;
    const { mode, move, aim } = game;
    lifted.forEach((now, i) => {
      let want = 0;
      if (move && move.hand === i && (mode === "reach" || mode === "dyno")) want = 0.95 * (1 - smooth((move.t - 0.55) / 0.4));
      else if (aim && aim.hand === i) want = 0.6 * smooth(aim.t / 0.25);
      if (body.hands[i].flat) want = mix(want, -1.45, body.hands[i].flat);   // it lies on the platform while she pushes: see mantle.js and juts.js
      lifted[i] += (want - now) * (1 - Math.exp(-(want < now ? 42 : 16) * step));
    });
  }

  // Turns a hand on the wall, or on the edge of a platform, where she is turned by "yaw": "at" is the middle of the fist, and becomes the wrist
  function pose(i, at, way, back, yaw = 0) {
    const h = hold(i ? 1 : -1);
    way.copy(h.way).applyAxisAngle(right, lifted[i]).applyAxisAngle(UP, yaw);
    back.copy(h.back).applyAxisAngle(UP, yaw);
    at.addScaledVector(way, -FINGERS);
  }

  // The point hits the ice: chips fly off
  const point = V();
  function strike(p, hard) {
    const s = flat(p);
    point.set(s.x, s.h + 3, p.kind === "jut" ? s.z : barkZ(s.x, s.h) + (p.kind === "big" ? 19 : 15));
    puff(point, hard ? 16 : 8, { colour: "#d9f3ff", size: 4.6, speed: hard ? 190 : 140, long: 0.7, opacity: 1, fall: 420 });
    puff(point, hard ? 5 : 3, { colour: "#f4fbff", size: hard ? 20 : 14, speed: 60, opacity: 0.5 });
  }
  return { update, pose, strike, shown };
})();
