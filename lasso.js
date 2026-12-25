// The lasso, a boost that is only in the chests of a race with friends. She keeps it until she throws it, with F or its
// button. It goes around the waist of the closest player above her. That player cannot move while the rope pulls her up to
// a hold beside them, and then they are free again. How far it reaches is in SETTINGS.
//
// Everyone's own game decides about their own climber. The one who throws says "throw". The game of the one it is meant for
// says "caught" once the loop is there and they are on a hold or a platform (never in the middle of a jump), or "miss" when
// that takes too long: then the thrower keeps the lasso. At the end the thrower says "free". The host passes it all on
// (party.js), so that everyone sees the rope.

const lasso = (() => {
  const WIND = 0.65;    // seconds she swings the loop above her head
  const SPEED = 1500;   // how fast it flies
  const WAIT = 2.6;     // seconds it waits above someone who is in the middle of a move
  const TIGHT = 0.35;   // seconds from the catch until she is pulled
  const LONGEST = 7;    // nobody is tied for more seconds than this, whatever happens to the connection
  const THICK = 2.1, OPEN = 36, TURNS = 40, STEPS = 70;

  const me = { count: 0, pull: null };
  let ropes = {};   // by who threw it: { by, to, step, t, fly, hand }, where step is throw, caught or gone

  const mine = () => { const r = party.racing && ropes[party.me]; return r && r.step !== "gone" ? r : null; };
  const throwing = () => Boolean(mine()) || game.mode === "lasso";
  const tied = () => party.racing && Object.values(ropes).some((r) => r.to === party.me && r.step === "caught");
  const holds = () => throwing() || tied();   // she cannot do anything, and loses no time or strength

  // ---------- Telling the others ----------

  function tell(step, by, to, more) {
    const m = { t: "lasso", step, by, to, ...more };
    if (party.host) tellAll(m);
    else if (party.links.host?.open) party.links.host.send(m);
    happens(m);
  }
  // "from" is who sent it to the host. Nobody can speak for somebody else
  function heard(m, from) {
    const by = personIn(m.by), to = personIn(m.to);
    if (!party.racing || !by?.racing || !to?.racing || by === to) return;
    if (from !== undefined && !(m.step === "caught" ? [m.to] : m.step === "miss" ? [m.by, m.to] : [m.by]).includes(from)) return;
    if (m.step === "caught" && !(Number.isFinite(m.a) && Number.isFinite(m.h))) return;
    if (party.host) for (const id in party.links) if (id !== from && party.links[id].open) party.links[id].send(m);
    happens(m);
  }
  function happens({ step, by, to, hand, a, h }) {
    const r = ropes[by];
    if (step === "throw") {
      const s = whereIs(personIn(by)), e = whereIs(personIn(to));
      ropes[by] = { by, to, step, t: 0, hand: hand ? 1 : 0, fly: WIND + 0.3 + (s && e ? between(s, e) : 0) / SPEED };
      return;
    }
    if (!r || r.to !== to || r.step === "gone") return;
    if (step === "caught" && r.step === "throw") {
      Object.assign(r, { step, t: 0 });
      if (by === party.me) startPull(a, h);
    } else if (step === "miss" || step === "free") {
      const was = tied();
      Object.assign(r, { step: "gone", t: 0 });
      if (step === "miss" && by === party.me) say(`Missed ${personIn(to)?.name || "them"}! Throw it again`);
      if (was && !tied()) release();
    }
  }
  function release() {
    game.holdLeft = 1;
    say("You are free!");
    if (canMove()) suggestTarget();
  }

  // ---------- Who and where ----------

  // Where someone's chest is: an angle, a height, and how far from the middle of the trunk
  function whereIs(p) {
    if (!p) return null;
    if (p.you) return fromMiddle(body.chest.p);
    if (!p.climber || !p.poses?.length) return null;
    return around(p.climber.model.bones.chest.position);
  }
  const around = (v) => ({ a: aroundTree(v), h: v.y, rad: Math.hypot(v.x - axisX(v.y), v.z - axisZ(v.y)) });
  const between = (s, e) => Math.hypot(turnBetween(s.a, e.a) * R, e.h - s.h);

  // The closest player at least a metre above her
  function closest() {
    const here = whereIs({ you: true });
    let best = null;
    for (const p of friendsShown()) {
      const at = p.seconds === null && whereIs(p);
      if (!at || at.h < here.h + PX) continue;
      const far = between(here, at);
      if (!best || far < best.far) best = { p, far };
    }
    return best;
  }
  const inReach = (found) => Boolean(found) && found.far <= SETTINGS.lassoMetres * PX;
  // She needs a hand for it, so not on the end of a branch, on an edge or in a crack
  const handFree = () => game.mode === "platform" ? !game.opening && !game.bounce : !["branch", "jut"].includes(game.at.kind) && !game.at.crack;

  function use() {
    if (!me.count || !party.racing || !canMove() || game.aim) return;
    if (!handFree()) { say("Get to a hold with a free hand first!"); return; }
    const found = closest();
    if (!inReach(found)) { say(found ? `${found.p.name} is too far away for your lasso` : "Nobody above you to catch"); sound.no(); return; }
    game.swing = 0;
    game.walk.aimNext = false;
    tell("throw", party.me, found.p.id, { hand: game.mode === "platform" ? 1 : 1 - leadHand() });
  }

  // The hold she is pulled to: beside the other player, and not above a platform that they are under
  function holdBeside(a, h) {
    const decks = [...tree.platforms, ...tree.juts];
    const from = Math.abs(turnBetween(a, game.at.a)) * R > 20 ? turnBetween(a, game.at.a) : 0;   // rather on the side she comes from, so that she does not fly through them
    let best = null, least = Infinity;
    for (const p of tree.points) {
      if (!["small", "big", "vine"].includes(p.kind) || p.goat || p.crack || pastFinish(p) || banana.peelOn(p) || Math.abs(p.h - h) > 260) continue;
      const side = Math.abs(turnBetween(a, p.a)) * R;
      if (side > 420) continue;
      const cost = Math.abs(side - 85) + Math.abs(p.h - h) * 0.8 + (side < 45 ? 90 : 0) + (p.h < game.at.h + 20 ? 500 : 0) +
        (turnBetween(a, p.a) * from < 0 ? 130 : 0) + (decks.some((d) => (d.h - h) * (d.h - p.h) < 0) ? 400 : 0);
      // It has to lead on from there
      if (cost < least && reachable(p).some((q) => q.h > p.h + 12 && !isDyno(p, q))) { least = cost; best = p; }
    }
    return best;
  }

  // ---------- The way up ----------

  // Part "u" of the way from one place to another: around the trunk, out past platforms and beside branches.
  // "room" is how far it stays away from them.
  function way(from, to, u, room) {
    const far = between(from, to), low = Math.min(from.h, to.h), high = Math.max(from.h, to.h);
    const h = mix(from.h, to.h, smooth((u - 0.08) / 0.82)), ends = Math.min(smooth(u / 0.16), smooth((1 - u) / 0.16));
    let a = from.a + turnBetween(from.a, to.a) * smooth(u), rad = mix(from.rad, to.rad, u) + Math.sin(u * Math.PI) * 34 * Math.min(1, far / 400);
    rad = Math.max(rad, mix(rad, R + 18 + room, ends));
    // A platform that has just been passed lets go little by little, so that nothing jumps
    const passes = (d) => smooth((d - low) / 70) * smooth((high - d) / 40), beside = (d, tall) => 1 - smooth((Math.abs(h - d) - 70) / tall);
    for (const d of tree.platforms) if (d.h > low && d.h < high) rad = Math.max(rad, mix(rad, PLATFORM_RAD + room, beside(d.h, 140) * ends * passes(d.h)));
    for (const d of tree.juts) if (d.h > low && d.h < high && Math.abs(turnBetween(d.a, a)) * R < d.half + 40) rad = Math.max(rad, mix(rad, d.out + room, beside(d.h, 120) * ends * passes(d.h)));
    for (const b of tree.branches) {
      if (b.h < low || b.h > high) continue;
      const off = turnBetween(b.a, a) * R, space = b.thick + room + 8;
      if (Math.abs(off) < space) a += ((Math.sign(off) || 1) * (space - Math.abs(off)) / R) * beside(b.h, 120) * ends * passes(b.h);
    }
    return { a, h, rad };
  }

  function startPull(a, h) {
    me.count--;
    growTree(h + 1200);
    const goal = holdBeside(a, h);
    if (!goal || !["hold", "platform"].includes(game.mode)) { finish(); return; }
    me.pull = { t: -TIGHT, goal, from: null, to: null, seconds: 1 };
    sound.dynoGrab();
    say(`Got ${personIn(mine()?.to)?.name || "them"}!`);
  }
  function updatePull(dt) {
    const { pull } = me;
    pull.t += dt;
    if (pull.t < 0) return;
    if (game.mode !== "lasso") {
      pull.from = fromMiddle(body.chest.p);
      pull.to = fromMiddle(hangPoint(pull.goal, 74));
      pull.seconds = clamp(0.6 + between(pull.from, pull.to) / 850, 0.8, 2.3);
      body.feet.forEach((f) => { f.step = f.place = null; });
      game.mode = "lasso";
      game.target = null;
      cam.shake = 5;
      sound.jump();
      puff(body.feet[0].p, 6, { size: 14, speed: 100 });
    }
    if (pull.t < pull.seconds) return;
    // The last bit is a dyno that has just arrived, so she swings from the hold
    const { goal } = pull, hand = turnBetween(pull.from.a, goal.a) < 0 ? 0 : 1, end = hangPoint(goal, 74);
    game.move = { to: goal, from: game.at, t: 1, hand, caught: true, spot: gripPoint(goal), dyno: true, lasso: true, distance: SETTINGS.reachDistance + 45, seconds: 0.2, gravity: 0, start: end.clone(), end, handFrom: body.hands[hand].p.clone(), off: [true, true] };
    game.mode = "dyno";
    game.moves++;
    game.strength = Math.max(game.strength, maxStrength() * SETTINGS.lassoStrength);
    finish();
  }
  function finish() {
    const r = mine();
    me.pull = null;
    if (r) tell("free", r.by, r.to);
  }

  // Moves her while she is pulled, instead of climbing: see updateClimber()
  const _was = V(), _ahead = V(), _to = V();
  const inView = (p, out) => { const s = flat(p); return out.set(s.x, s.h, s.z); };
  function fly(dt) {
    const { pull } = me, { chest, hips, hands } = body, u = clamp(pull.t / pull.seconds, 0, 1);
    _was.copy(chest.p);
    inView(way(pull.from, pull.to, u, 46), chest.p);
    chest.v.subVectors(chest.p, _was).divideScalar(dt).clampLength(0, 700);
    inView(way(pull.from, pull.to, Math.min(1, u + 0.07), 46), _ahead).sub(chest.p);
    _ahead.y += 60;   // mostly up
    _ahead.normalize();
    hipsFollow(dt, 5, 170, 12);
    const there = smooth((u - 0.8) / 0.2), first = turnBetween(pull.from.a, pull.goal.a) < 0 ? 0 : 1;
    hands.forEach((w, i) => {
      _to.copy(chest.p).addScaledVector(_ahead, i === mineHand() ? 66 : 50);
      _to.x += i ? 4 : -4;
      if (i === first) _to.lerp(gripPoint(pull.goal), there);
      glide(w, _to, 24, dt);
    });
    dangleFeet(dt, true);
    // Her legs trail behind
    body.feet.forEach((f) => { f.p.x -= _ahead.x * 20 * dt * 10; f.p.z = Math.max(f.p.z, barkZ(f.p.x, f.p.y) + 9); });
  }
  const mineHand = () => (mine() ? mine().hand : 1);
  const angle = () => fromMiddle(body.chest.p).a;

  // Her arm while she swings the loop and throws it
  function pose() {
    const r = mine();
    if (!r || game.mode === "lasso") return;
    const s = r.hand ? 1 : -1, w = body.hands[r.hand], { p } = body.chest, round = r.t * 13, wind = r.step === "throw" ? 1 - smooth((r.t - WIND) / 0.12) : 0;
    _to.set(p.x + s * 25 + Math.cos(round) * 7 * wind, p.y + 71 + 6 * (1 - wind), p.z + 12 + Math.sin(round) * 7 * wind);
    w.p.lerp(_to, r.step === "throw" ? smooth(r.t / 0.22) : 1);
  }
  const hand = (side) => Boolean(mine()) && side === mineHand();   // the hand with the rope in it
  // The camera goes up a little, towards the one she throws at
  const lookUp = () => { const r = mine(), e = r && !me.pull && whereIs(personIn(r.to)); return e ? clamp((e.h - body.chest.p.y) * 0.4, 0, 60) : 0; };

  // ---------- Every frame ----------

  const still = () => ["hold", "platform"].includes(game.mode) && !game.over && !game.opening && !game.bounce && !throwing();
  function update(dt) {
    if (me.pull) updatePull(dt);
    if (!party.racing) { ropes = {}; return; }
    const was = tied();
    for (const r of Object.values(ropes)) {
      r.t += dt;
      const gone = !personIn(r.by)?.racing || !personIn(r.to)?.racing;
      if (gone && r.step !== "gone") Object.assign(r, { step: "gone", t: 0 });
      if (r.step === "gone") { if (r.t > 0.5) delete ropes[r.by]; continue; }
      if (r.step === "caught" && r.t > LONGEST) { Object.assign(r, { step: "gone", t: 0 }); continue; }
      if (r.step !== "throw" || r.t < r.fly) continue;
      if (r.to === party.me) {
        if (still()) catchMe(r);
        else if (game.over || r.t > r.fly + WAIT) tell("miss", r.by, r.to);
      } else if (r.by === party.me && r.t > r.fly + WAIT + 1.5) tell("miss", r.by, r.to);   // no answer
    }
    if (was && !tied()) release();
  }
  function catchMe(r) {
    const { at } = game;
    game.aim = null;
    game.walk.aimNext = false;
    cam.shake = 6;
    sound.dynoGrab();
    tell("caught", r.by, r.to, { a: at.a, h: at.kind === "platform" ? at.h + 165 : at.h });
    say(`${personIn(r.by).name} caught you with a lasso!`);
  }

  // ---------- The rope ----------

  const ropePicture = makeTexture(makeCanvas(64, 64, (g) => {
    g.fillStyle = "#e3c083";
    g.fillRect(0, 0, 64, 64);
    g.lineWidth = 7;
    g.strokeStyle = "#8d6430";
    for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(-4, i * 32 - 4); g.lineTo(68, i * 32 + 68); g.stroke(); }
  }));
  ropePicture.wrapS = ropePicture.wrapT = THREE.RepeatWrapping;
  const ropeCloth = new THREE.MeshStandardMaterial({ map: ropePicture, roughness: 0.95 });

  // A round rope through a row of spots, that can have another shape every frame
  const SIDES_OF = 7;
  function makeRope(count) {
    const g = new THREE.BufferGeometry(), index = [], row = SIDES_OF + 1;
    for (let i = 0; i < count - 1; i++) for (let j = 0; j < SIDES_OF; j++) {
      const q = i * row + j;
      index.push(q, q + 1, q + row, q + 1, q + row + 1, q + row);
    }
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * row * size), size));
    g.setIndex(index);
    const m = new THREE.Mesh(g, ropeCloth);
    m.castShadow = true;
    m.frustumCulled = false;
    return m;
  }
  const _on = V(), _s = V(), _n = V();
  function shapeRope(mesh, spots, thick) {
    const { position, normal, uv } = mesh.geometry.attributes, last = spots.length - 1, round = spots[0].distanceTo(spots[last]) < 0.01;
    let long = 0, k = 0;
    spots.forEach((p, i) => {
      if (i) long += p.distanceTo(spots[i - 1]);
      _on.subVectors(spots[i < last ? i + 1 : round ? 1 : last], spots[i ? i - 1 : round ? last - 1 : 0]).normalize();
      // The side stays as it was as far as it can, so that the rope does not twist
      if (!i) _s.set(1, 0.3, 0.2);
      _s.addScaledVector(_on, -_s.dot(_on));
      if (_s.lengthSq() < 1e-6) _s.set(_on.y, -_on.x, 0.01);
      _s.normalize();
      _n.crossVectors(_on, _s);
      for (let j = 0; j <= SIDES_OF; j++, k++) {
        const turn = (j / SIDES_OF) * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn), x = _s.x * c + _n.x * s, y = _s.y * c + _n.y * s, z = _s.z * c + _n.z * s;
        position.setXYZ(k, p.x + x * thick, p.y + y * thick, p.z + z * thick);
        normal.setXYZ(k, x, y, z);
        uv.setXY(k, j / SIDES_OF, long / 11);
      }
    });
    for (const list of [position, normal, uv]) list.needsUpdate = true;
  }

  // The shape of someone's waist, a little outside of their clothes, seen from their chest
  const WAIST = -19;
  function waistOf(model) {
    const distance = skinDistance(model.shape), { top } = model.worn, more = 1.5 + ((top && top.userData.bulk) || 0);
    return Array.from({ length: TURNS + 1 }, (_, i) => {
      const a = ((i % TURNS) / TURNS) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
      let r = 6;
      while (r < 40 && distance(x * r, WAIST, z * r) < more) r += 0.4;
      return V(x * r, WAIST, z * r).multiplyScalar(SIZE);
    });
  }

  const drawn = {};   // the parts of each rope, by who threw it
  const _hand = V(), _middle = V(), _at = V();
  const modelOf = (p) => (p.you ? model : p.climber?.model);
  const inWorld = ({ a, h, rad }, out) => out.set(axisX(h) + Math.sin(a) * rad, h, axisZ(h) + Math.cos(a) * rad);
  function draw() {
    for (const id in drawn) if (!party.racing || !ropes[id]) for (const m of drawn[id].parts) m.visible = false;
    if (!party.racing) return;
    for (const r of Object.values(ropes)) {
      const by = personIn(r.by), to = personIn(r.to), from = by && modelOf(by), other = to && modelOf(to);
      if (!from || !other || !(by.you || by.poses?.length) || !(to.you || to.poses?.length)) continue;
      const d = drawn[r.by] || (drawn[r.by] = { line: makeRope(STEPS + 1), loop: makeRope(TURNS + 1), knot: new THREE.Mesh(new THREE.SphereGeometry(3.6, 12, 9), ropeCloth), spots: Array.from({ length: STEPS + 1 }, () => V()), ring: Array.from({ length: TURNS + 1 }, () => V()) });
      if (!d.parts) { d.parts = [d.line, d.loop, d.knot]; scene.add(...d.parts); }
      if (d.of !== other.shape || d.top !== other.worn.top) Object.assign(d, { of: other.shape, top: other.worn.top, waist: waistOf(other) });
      drawRope(r, d, from.hands[r.hand], other.bones.chest);
    }
  }
  function drawRope(r, d, handAt, chest) {
    const { spots, ring, waist } = d, gone = r.step === "gone", falls = gone ? 420 * r.t * r.t : 0, caught = r.caught = r.step === "caught" || (gone && r.caught);
    handAt.getWorldPosition(_hand);
    chest.updateWorldMatrix(true, false);
    _middle.set(0, WAIST * SIZE, 0).applyMatrix4(chest.matrixWorld);
    const start = around(_hand), end = around(_middle), k = caught ? 1 : clamp((r.t - WIND) / (r.fly - WIND), 0, 1), wound = 1 - smooth(k / 0.12), tight = caught ? (gone ? 1 : smooth(r.t / 0.25)) : 0;
    // The loop goes around above the hand, flies over, and drops down over the other one's head
    const spin = r.t * 13;
    inWorld(way(start, end, k, 14), _at);
    _at.y += 95 * smooth(k / 0.3) * (1 - smooth((k - 0.86) / 0.14)) + 20 * wound;
    _at.x += Math.cos(spin) * 24 * wound;
    _at.z += Math.sin(spin) * 24 * wound;
    if (gone) _at.y -= falls;
    ring.forEach((p, i) => {
      const a = ((i % TURNS) / TURNS) * Math.PI * 2 + (caught ? 0 : spin), wide = OPEN * mix(0.72, 1, smooth(k)) * (1 + 0.06 * Math.sin(a * 3 + r.t * 9) * (1 - tight));
      p.set(_at.x + Math.sin(a) * wide, _at.y + Math.sin(a * 2 + spin * 0.5) * 3 * (1 - tight), _at.z + Math.cos(a) * wide);
      if (tight) p.lerp(_s.copy(waist[i]).applyMatrix4(chest.matrixWorld).setY(_s.y - falls), tight);
    });
    // The rope ends at the side of the loop that is closest to where it comes from
    inWorld(way(start, end, Math.max(0, k - 0.1), 14), _on);
    if (wound > 0.5) _on.copy(_hand);
    let near = 0;
    for (let i = 1; i < TURNS; i++) if (ring[i].distanceToSquared(_on) < ring[near].distanceToSquared(_on)) near = i;
    const knot = ring[near];
    d.knot.position.copy(knot);
    // Loose waves while it flies, and straight once it pulls
    const loose = (1 - tight) * (1 - wound), long = _hand.distanceTo(_middle);
    spots.forEach((p, i) => {
      const u = i / STEPS;
      inWorld(way(start, end, u * k, 14), p);
      const last = inWorld(way(start, end, k, 14), _s).sub(knot).negate();
      p.addScaledVector(last, smooth((u - 0.55) / 0.45));
      const wave = Math.sin(u * Math.PI) * loose * Math.min(26, long * 0.05);
      p.y += Math.sin(u * 19 - r.t * 17) * wave;
      p.x += Math.cos(u * 15 - r.t * 14) * wave * 0.7;
      p.y -= falls * u;
    });
    const thick = THICK * (gone ? 1 - smooth(r.t / 0.5) : 1);
    shapeRope(d.line, spots, thick);
    shapeRope(d.loop, ring, thick);
    d.knot.scale.setScalar(thick / THICK || 0.001);
    for (const m of d.parts) m.visible = true;
  }

  // ---------- The button ----------

  const button = $("lasso");
  button.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); use(); });
  window.addEventListener("keydown", (e) => { if (e.code === "KeyF" && !e.repeat) use(); });
  function drawButton() {
    button.hidden = !party.racing || !(me.count || throwing()) || game.over;
    if (button.hidden) return;
    const found = !throwing() && canMove() ? closest() : null;
    button.classList.toggle("ready", inReach(found) && !game.aim && handFree());
    button.classList.toggle("active", throwing());
    const words = me.count > 1 ? "×" + me.count : "", name = inReach(found) ? found.p.name : "";
    if (button.querySelector("b").textContent !== words) button.querySelector("b").textContent = words;
    if (button.querySelector("em").textContent !== name) button.querySelector("em").textContent = name;
  }

  function get() { me.count++; }
  function reset() {
    Object.assign(me, { count: 0, pull: null });
    ropes = {};
  }

  return { get, use, reset, update, holds, heard, fly, pose, hand, angle, lookUp, draw, drawButton, state: me, ropes: () => ropes };
})();

// A coil of rope, with the loop hanging out
boostShapes.lasso = () => {
  const g = new THREE.Group();
  const add = (shape) => { const m = new THREE.Mesh(shape, ropeMaterial); m.castShadow = true; g.add(m); };
  for (const [r, x, y, z] of [[9.5, 0, 0, -1.8], [9, 0.6, 0.4, 0], [9.6, -0.4, -0.3, 1.8], [8.7, 0.3, 0.2, 3.4]]) add(new THREE.TorusGeometry(r, 1.15, 9, 36).translate(x, y, z));
  for (const y of [8.2, 9.8]) add(new THREE.TorusGeometry(3, 1, 8, 20).scale(0.7, 1, 1.3).rotateY(Math.PI / 2).translate((y - 9) * 1.5, 9.2, 0.8));
  add(makeTube([V(-9, -2, 3.4), V(-11, -8, 4), V(-7, -14, 4), V(-2, -16, 3)], 1.1, 0.9, 20, 8));
  return g;
};
