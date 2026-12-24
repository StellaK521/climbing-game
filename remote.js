// Jay's super power: he takes a game controller out of his pocket and taps a button. A spaceship flies in, and its laser
// makes a chest appear on the closest platform, ledge or thick branch above him. The game is in the mode "remote" while he does.
// The camera flies along with the ship, and comes back to him. No time or strength is lost meanwhile.
// The button for it is the one of power.js, which also counts the seconds until he can do it again.

const remote = (() => {
  // The seconds it all happens at
  const POCKET = 0.38, OUT = 0.62, UP = 1.05, TAP = 1.3, COMES = 1.4, AWAY = 1.9, STOWED = 2.35, HOVERS = 3.35, FIRES = 3.6, DONE = 4.8, HOME = 5.8;
  const between = (t, from, to) => smooth((t - from) / (to - from));
  const me = { t: 0, from: "", chest: null, side: 1, free: 1, home: null, last: false };
  let parts = null, pad = null;

  const on = () => game.mode === "remote";
  // What she would do without the controller: hang from a hold, or stand on a platform
  const poseMode = () => (on() ? me.from : game.mode);

  // ---------- Where the chest comes ----------

  // The closest free spot on a platform or a ledge
  function spotOnDeck(deck) {
    const { a } = game.at;
    for (let off = game.at.deck === deck ? 66 : 0; off < Math.min(2.6 * R, 900); off += 8) {
      for (const s of [me.side, -me.side]) {
        const spot = a + (s * off) / R;
        if (!coveredBy(deck, spot, -0.27) || chestsOn(deck).some((c) => Math.abs(turnBetween(c.a, spot)) * R < CHEST.wide + 14)) continue;
        const rad = chestRad(spot, deck.h);
        if (rad < R + 30) return { a: spot, rad, h: deck.h };
      }
    }
    return null;
  }
  // Beside the middle of a thick branch, a rock or a block of ice, where there is still room to stand. The chest is a small one
  function spotOnJut(jut) {
    if (chestsOn(jut).length) return null;
    const s = Math.sign(turnBetween(jut.a, game.at.a)) || me.side;
    return { a: jut.a + (s * 37) / R, rad: jut.out - 16, h: jut.h - 1, size: 0.7 };
  }
  function closest() {
    const { at } = game, here = at.deck || at.under;
    let best = null, least = Infinity;
    for (const place of [...tree.platforms, ...tree.juts]) {
      if (place.top || place.fire || (place !== here && place.h < at.h) || place.h > at.h + 1700) continue;
      const spot = place.lip ? spotOnJut(place) : spotOnDeck(place);
      if (!spot || Math.abs(turnBetween(at.a, spot.a)) > 1.2) continue;   // around the back of the tree nobody would see it
      const far = Math.hypot(turnBetween(at.a, spot.a) * R, place.h - at.h);
      if (far < least) { least = far; best = { place, spot }; }
    }
    return best;
  }

  // ---------- The controller and the ship ----------

  const paint = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...more });
  const glowing = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const mesh = (into, shape, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(shape, material);
    m.position.set(x, y, z);
    into.add(m);
    return m;
  };

  // Its buttons are at the front (z), and its handles point down
  function makePad() {
    const g = new THREE.Group(), black = paint("#23262e"), grey = paint("#4b505c"), body = makeShape([
      { a: [-7, 1, 0], b: [7, 1, 0], ra: 5, rb: 5, squash: [1, 1, 0.55] },
      { a: [-9, 0, 0], b: [-12, -9, -1], ra: 4.6, rb: 2.8, squash: [1, 1, 0.75] }, { a: [9, 0, 0], b: [12, -9, -1], ra: 4.6, rb: 2.8, squash: [1, 1, 0.75] },
    ], { step: 0.7, blend: 1.6 });
    mesh(g, body, black).castShadow = true;
    const round = (r, deep) => new THREE.CylinderGeometry(r, r, deep, 18).rotateX(Math.PI / 2);
    for (const x of [-4, 4]) { mesh(g, round(2.3, 1), grey, x, -1.6, 2.9); mesh(g, round(1.7, 1.4), black, x, -1.6, 3.8); }
    mesh(g, new THREE.BoxGeometry(5, 1.7, 1.4), grey, -8.6, 2.6, 2.7);
    mesh(g, new THREE.BoxGeometry(1.7, 5, 1.4), grey, -8.6, 2.6, 2.7);
    ["#ffc93c", "#e2313a", "#3fc56b", "#3b8cff"].forEach((colour, i) => { const a = (i * Math.PI) / 2; mesh(g, round(1.1, 1.4), paint(colour, { emissive: colour, emissiveIntensity: 0.35 }), 8.6 + Math.sin(a) * 2.3, 2.6 + Math.cos(a) * 2.3, 2.8); });
    g.userData.light = mesh(g, round(1.2, 1.2), new THREE.MeshBasicMaterial({ color: "#37e6ff" }), 0, 3.2, 2.7);
    g.userData.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: getRich().glow.map, color: "#5fefff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.userData.flash.position.set(0, 3.2, 5);
    g.add(g.userData.flash);
    g.visible = false;
    return g;
  }

  // Grey armour plates with dark lines between them, a few of them lighter or darker
  const plates = () => {
    const rnd = makeRandom(11), m = makeTexture(makeCanvas(512, 512, (g) => {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, 512, 512);
      const split = (x, y, w, h, deep) => {
        if (deep && Math.max(w, h) > 60) {
          const t = mix(0.3, 0.7, rnd());
          if (w > h) { split(x, y, w * t, h, deep - 1); split(x + w * t, y, w * (1 - t), h, deep - 1); } else { split(x, y, w, h * t, deep - 1); split(x, y + h * t, w, h * (1 - t), deep - 1); }
          return;
        }
        const grey = Math.round(mix(200, 255, rnd()));
        g.fillStyle = `rgb(${grey}, ${grey}, ${grey})`;
        g.fillRect(x, y, w, h);
        g.strokeStyle = "#75777d";
        g.lineWidth = 2;
        g.strokeRect(x, y, w, h);
        if (rnd() < 0.3) { g.fillStyle = "#4a4c52"; for (let k = 0; k < 4; k++) g.fillRect(x + 7, y + 8 + k * 8, w * 0.45, 3); }   // vents
      };
      split(0, 0, 512, 512, 6);
    }));
    m.wrapS = m.wrapT = THREE.RepeatWrapping;
    return m;
  };
  // A small battleship: two long prongs at the front with the laser between them, dark domes on its back, and wings that
  // sweep back to a fin at each end. Its nose points to z, and it is about 130 long and 160 wide
  function makeShip() {
    const g = new THREE.Group(), map = plates(), armour = (color, more) => new THREE.MeshStandardMaterial({ color, map, metalness: 0.35, roughness: 0.5, ...more });
    const paints = { light: armour("#f1efe9", { metalness: 0.2 }), mid: armour("#a3a6ae"), dark: armour("#4a4e58", { metalness: 0.45 }), dome: paint("#30333a", { metalness: 0.75, roughness: 0.22 }), lamp: new THREE.MeshBasicMaterial({ color: "#9fe4ff" }) };
    const lists = {};
    const add = (name, shape) => { (lists[name] = lists[name] || []).push(shape.index ? shape.toNonIndexed() : shape); };
    // A block between two ends: each is [x, y, z, wide, high]. The top is narrower than the bottom
    const block = (name, [x1, y1, z1, w1, h1], [x2, y2, z2, w2, h2], top = 0.72) => {
      const b = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = b.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = z + 0.5, thin = y > 0 ? top : 1;
        p.setXYZ(i, mix(x1, x2, k) + x * mix(w1, w2, k) * thin, mix(y1, y2, k) + y * mix(h1, h2, k), mix(z1, z2, k));
      }
      b.computeVertexNormals();
      add(name, b);
    };
    const both = (name, from, to, top) => { for (const s of [-1, 1]) block(name, [s * from[0], ...from.slice(1)], [s * to[0], ...to.slice(1)], top); };
    // The middle: a dark hull with lighter decks on top
    block("dark", [0, 0, -52, 30, 14], [0, -1, 14, 30, 18], 0.8);
    block("mid", [0, 9, -56, 14, 9], [0, 11, -16, 20, 12]);
    block("light", [0, 14, -20, 15, 8], [0, 12, 8, 17, 9]);
    block("dark", [0, 10, 4, 15, 10], [0, 5, 27, 11, 8], 0.8);
    block("lamp", [0, 7.5, 24, 7, 1.6], [0, 6.4, 27.8, 6, 1.6], 1);
    both("mid", [6, 19, -34, 3, 4], [6, 17, -8, 3, 4]);
    both("dark", [10, 13, -12, 6, 5], [10, 12, 6, 6, 5]);
    // The laser sits in a dark box under them
    block("dark", [0, -4, 10, 22, 14], [0, -5, 30, 17, 11], 0.9);
    // The shoulders, and the prongs that reach forward
    both("light", [28, 2, -42, 26, 12], [23, 2, 2, 20, 16]);
    both("mid", [30, 9, -36, 15, 6], [24, 10, -6, 12, 7]);
    both("dark", [25, -7, -34, 20, 6], [22, -8, 6, 15, 7], 1.1);
    both("light", [23, 1, 0, 18, 17], [21, -1, 34, 14, 14], 0.66);
    both("light", [21, -1, 35.5, 13.5, 13], [15, -5, 68, 3, 4], 0.6);
    both("mid", [23, 9, 4, 8, 5], [21, 6.500, 30, 6, 4]);
    both("dark", [20, -9, 6, 11, 6], [16.5, -10, 46, 6, 4], 1);
    both("mid", [15, -9, 40, 5, 5], [10, -18, 62, 1.500, 1.500], 1);   // hooks under the tips
    for (let k = 0; k < 4; k++) both("dark", [29.6 - k * 0.7, 0, 8 + k * 6, 1.6, 2.6], [29.2 - k * 0.7, 0, 11 + k * 6, 1.6, 2.6], 1);   // windows
    // Domes on its back
    for (const s of [-1, 1]) {
      add("dome", new THREE.SphereGeometry(11.5, 28, 18).scale(1, 0.86, 1.12).translate(s * 24, 17, -36));
      add("dark", new THREE.CylinderGeometry(9.5, 12, 6, 20).translate(s * 24, 9, -36));
      add("dark", new THREE.CylinderGeometry(5.5, 6.5, 18, 16).rotateX(Math.PI / 2).translate(s * 15, 0, -56));
      add("lamp", new THREE.CircleGeometry(4.6, 20).rotateY(Math.PI).translate(s * 15, 0, -65.2));
    }
    // Wings, thinner and further back to the ends, with a fin that hangs down there
    both("light", [34, 2, -44, 12, 7], [34, 2, -14, 12, 8]);
    for (const s of [-1, 1]) {
      const wing = [[36, -10], [58, -30], [78, -44], [78, -60], [56, -52], [36, -44]].map(([x, z]) => new THREE.Vector2(s * x, z)), panel = [[40, -20], [57, -34], [70, -45], [68, -51], [54, -46], [40, -38]].map(([x, z]) => new THREE.Vector2(s * x, z));
      const flat = (list, thick, up) => new THREE.ExtrudeGeometry(new THREE.Shape(list), { depth: thick, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, up, 0);
      add("light", flat(wing, 3.4, 3));
      add("dark", flat(panel, 5.4, 4));
    }
    both("dark", [44, 3, -50, 5, 5], [38, 3, -16, 5, 5]);
    both("light", [79, -5, -68, 6, 20], [78, -3, -32, 5, 12], 0.8);
    both("mid", [80, 6, -66, 7, 6], [79, 4, -40, 5, 5]);
    both("dark", [79, -15, -62, 4, 8], [78, -12, -42, 3, 3], 1.2);
    for (const name in lists) {
      const shape = new THREE.BufferGeometry(), all = lists[name], join = (what) => all.flatMap((s) => Array.from(s.attributes[what].array)), pos = join("position"), normal = join("normal"), uv = [];
      for (let i = 0; i < pos.length; i += 3) {   // the picture of the plates lies on it from the side that it faces
        const [x, y, z] = [0, 1, 2].map((k) => Math.abs(normal[i + k]));
        uv.push((x > y && x > z ? pos[i + 2] : pos[i]) / 62, (y > x && y > z ? pos[i + 2] : pos[i + 1]) / 62);
      }
      for (const [what, list, size] of [["position", pos, 3], ["normal", normal, 3], ["uv", uv, 2]]) shape.setAttribute(what, new THREE.Float32BufferAttribute(list, size));
      mesh(g, shape, paints[name]).castShadow = name !== "lamp";
    }
    const flames = [-1, 1].map((s) => {
      const flame = mesh(g, new THREE.ConeGeometry(4.6, 26, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -13), glowing("#4fc4ff", 0.8), s * 15, 0, -65);
      mesh(flame, new THREE.ConeGeometry(2.4, 16, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -8), glowing("#ffffff", 0.9));
      return flame;
    });
    // The light of the laser, always a little on
    const eye = new THREE.Sprite(new THREE.SpriteMaterial({ map: getRich().glow.map, color: "#7fd8ff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    eye.position.set(0, -5, 32);
    eye.scale.setScalar(18);
    g.add(eye);
    g.userData = { flames, gun: V(0, -5, 32) };
    return g;
  }

  function make() {
    const sprite = (colour) => new THREE.Sprite(new THREE.SpriteMaterial({ map: getRich().glow.map, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const beam = new THREE.Group(), tube = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    for (const [wide, colour, opacity] of [[2.4, "#ffffff", 1], [5.5, "#6fd6ff", 0.65], [11, "#2f8dff", 0.35]]) mesh(beam, tube, glowing(colour, opacity)).scale.set(wide, wide, 1);
    parts = { ship: makeShip(), beam, spot: sprite("#7feaff"), muzzle: sprite("#bff6ff"), stars: Array.from({ length: 14 }, (_, i) => sprite(i % 3 ? "#8df1ff" : "#ffe27a")) };
    for (const m of [parts.ship, beam, parts.spot, parts.muzzle, ...parts.stars]) { m.visible = false; treeGroup.add(m); }
  }

  // ---------- Starting and stopping ----------

  // Not on a branch, on an edge that juts out, in a crack or on a goat's rock
  const canUse = () => (game.mode === "hold" ? !["branch", "jut", "platform"].includes(game.at.kind) && !game.at.crack && !game.at.goat && !(game.swing > 0.3) : game.mode === "platform" && !game.opening && !game.bounce) && !game.over && !game.aim && !iceBlock.on;

  // Says if it worked
  function use() {
    if (!canUse()) { if (game.mode === "hold" && !game.aim) say("Get to a hold with a free hand first!"); return false; }
    me.free = game.mode === "platform" ? 1 : 1 - leadHand();
    me.side = me.free ? 1 : -1;
    const found = closest();
    if (!found) { say("No place for a chest up here!"); return false; }
    if (!parts) make();
    const { place, spot } = found;
    Object.assign(me, { t: 0, from: game.mode, place, chest: { ...spot, loose: Boolean(place.lip) }, fresh: true, given: false, tapped: false, fired: false, home: { a: view.cam, h: view.h }, path: flight(spot) });
    game.mode = "remote";
    game.swing = 0;
    game.walk.aimNext = false;
    sound.choose();
    return true;
  }
  function reset() {
    if (parts) for (const m of [parts.ship, parts.beam, parts.spot, parts.muzzle, ...parts.stars]) m.visible = false;
    if (pad) pad.visible = false;
    me.t = 0;
  }

  // The way of the ship: in from the side past him, up to the chest, and away. Every row is [seconds, spot]
  function flight(spot) {
    // "across" is straight to the side, seen from the front
    const { at } = game, s = -me.side, by = (p, across, out, up) => place(p.a, R + out, p.h + up).add(V(Math.cos(p.a), 0, -Math.sin(p.a)).multiplyScalar(s * across));
    return [[COMES - 0.3, by(at, 900, 330, 300)], [AWAY + 0.15, by(at, 330, 230, 130)], [HOVERS, by(spot, 46, 150, 174)], [DONE + 0.2, by(spot, 46, 150, 174)], [HOME + 0.5, by(spot, -1000, 420, 420)]];
  }
  // Through all of these spots, standing still where it hovers
  const _p = V(), _q1 = V();
  function onPath(t, out) {
    const { path } = me, i = clamp(path.findIndex(([at]) => at > t) - 1, 0, path.length - 2), last = t >= path[path.length - 1][0] ? path.length - 2 : i;
    const [t1, p] = path[last], [t2, q] = path[last + 1], long = t2 - t1, u = clamp((t - t1) / long, 0, 1);
    const speed = (k, v) => (k === 2 || k === 3 ? v.set(0, 0, 0) : k === 1 ? v.subVectors(path[2][1], path[0][1]).divideScalar(path[2][0] - path[0][0]) : k ? v.subVectors(path[4][1], path[3][1]).multiplyScalar(2 / (path[4][0] - path[3][0])) : v.subVectors(path[1][1], path[0][1]).divideScalar(path[1][0] - path[0][0]));
    speed(last, _p).multiplyScalar(long);
    speed(last + 1, _q1).multiplyScalar(long);
    const u2 = u * u, u3 = u2 * u;
    return out.set(0, 0, 0).addScaledVector(p, 2 * u3 - 3 * u2 + 1).addScaledVector(_p, u3 - 2 * u2 + u).addScaledVector(q, 3 * u2 - 2 * u3).addScaledVector(_q1, u3 - u2);
  }
  // The same way, but as the average of the moments around it: so it never starts, stops or turns with a jolt
  const _one = V(), SOFT = Array.from({ length: 13 }, (_, i) => [(i - 6) * 0.055, 0.5 + 0.5 * Math.cos(((i - 6) / 7) * Math.PI)]), SUM = SOFT.reduce((s, [, w]) => s + w, 0);
  function along(t, out) {
    out.set(0, 0, 0);
    for (const [by, w] of SOFT) out.addScaledVector(onPath(t + by, _one), w / SUM);
    // While it hovers it floats a little, slowly
    const float = between(t, HOVERS - 0.7, HOVERS + 0.5) * (1 - between(t, DONE, DONE + 0.7));
    out.y += Math.sin(t * 3.1) * 3 * float;
    return out;
  }

  // ---------- Every frame ----------

  const inView = (p, up = 0) => { const s = flat({ ...p, h: p.h + up }); return V(s.x, s.h, s.z); };
  function update(dt) {
    if (!me.path) return;
    me.t += dt;
    const { t, chest } = me;
    if (on() && t > TAP && !me.tapped) { me.tapped = true; sound.tick(); }
    if (t > FIRES + 0.35 && !me.given) {
      me.given = true;
      give();
    }
    if (me.given && !me.fired && t < DONE && Math.random() < dt * 26) puff(inView(chest, 14), 1, { colour: Math.random() < 0.5 ? "#8df1ff" : "#ffe27a", size: 9, speed: 90, long: 0.7, opacity: 0.95, fall: -40 });
    if (t > DONE - 0.12 && !me.fired) {
      me.fired = true;
      puff(inView(chest, 18), 22, { colour: "#dff8ff", size: 30, speed: 130, long: 0.55, opacity: 0.85, fall: -20 });
      puff(inView(chest, 18), 14, { colour: "#ffe08a", size: 11, speed: 230, long: 0.6 });
      sound.poof();
    }
    if (on() && t >= HOME) {
      game.mode = me.from;
      const up = Math.round((chest.h - game.at.h) / PX);
      say(up > 2 ? `A chest! ${up} metres up` : "A chest! It is right here");
    }
    if (t > HOME + 0.3) { me.path = null; reset(); }
  }
  // From now on the chest is a real one, that he can open
  function give() {
    const { chest, place } = me, { at } = game, near = at.deck === place, was = near ? walkRad(place, at.a) : 0;
    place.more = [...(place.more || []), chest];
    const section = tree.sections.find((s) => place.h >= s.from && place.h <= s.to);
    addChest(place, section ? section.model : treeGroup, chest);
    chest.model.root.scale.setScalar(0.01);
    if (near) at.aside = (at.aside || 0) + was - walkRad(place, at.a);   // the path goes around it, but he stays where he is
  }

  // Where the camera looks: at him, then up with the ship, and back
  const gone = () => (on() ? between(me.t, AWAY - 0.25, HOVERS - 0.1) * (1 - between(me.t, DONE + 0.3, HOME - 0.2)) : 0);
  const focus = (a, h) => {
    const k = gone();
    return { a: a + clamp(turnBetween(a, me.chest.a), -1.2, 1.2) * k, h: mix(h, me.chest.h + 72, k), away: k };
  };

  // ---------- His arm ----------

  const out = () => between(me.t, 0, POCKET - 0.04) * (1 - between(me.t, STOWED, STOWED + 0.35));   // how far his hand is away from the hold
  const raised = () => between(me.t, OUT, UP) * (1 - between(me.t, AWAY - 0.05, STOWED - 0.1));       // from the pocket to where he holds it up
  const loose = (side) => (on() && side === me.free ? out() : 0);
  const tap = () => { const t = (me.t - TAP + 0.12) / 0.24; return t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0; };
  const _pocket = V(), _show = V(), _around = V(), Y = V(0, 1, 0);
  function pose() {
    if (!on()) return;
    const s = me.side, w = body.hands[me.free], up = raised(), yaw = me.from === "platform" ? body.turn : 0, { chest, hips } = body;
    _pocket.set(s * 24, -9, 5).applyAxisAngle(Y, yaw).add(hips.p);
    _show.set(s * 47, 2 - tap() * 2, 16).applyAxisAngle(Y, yaw).add(chest.p);
    _pocket.lerp(_show, up);
    _around.set(s * 14, 0, 8).applyAxisAngle(Y, yaw).multiplyScalar(Math.sin(up * Math.PI));   // around his hip, not through it
    w.p.lerp(_pocket.add(_around), out());
  }
  const _face = V(), _finger = V();
  const facing = () => { const s = me.side, yaw = me.from === "platform" ? body.turn : 0; return _face.set(-s * 0.3, 0.42, 0.85).normalize().applyAxisAngle(Y, yaw); };   // where the buttons point
  function hand(way, back) {
    const s = me.side, up = raised(), k = out(), yaw = me.from === "platform" ? body.turn : 0;
    _finger.set(s * 0.05, -1, -0.1).lerp(_show.set(-s * 0.75, 0.75, -0.1), up).normalize().applyAxisAngle(Y, yaw);
    way.lerp(_finger, k).normalize();
    _finger.set(s, 0, 0).applyAxisAngle(Y, yaw).lerp(_show.copy(facing()).negate(), up);
    back.lerp(_finger, k);
  }
  const elbow = (w) => w.normalize().lerp(_finger.set(me.side * 0.7, -0.6, 0.5).applyAxisAngle(Y, me.from === "platform" ? body.turn : 0).normalize(), out());
  // He looks at the controller, then up at the ship
  function look() {
    const down = between(me.t, OUT - 0.1, UP) * (1 - between(me.t, COMES, COMES + 0.35)), up = between(me.t, COMES, COMES + 0.35) * (1 - between(me.t, HOME - 0.4, HOME));
    return { on: Math.max(down, up), x: mix(-0.3 * down, 0.5, up), y: mix(-me.side * 0.75 * down, me.side * 0.35, up) };
  }

  // ---------- Drawing ----------

  const _m = new THREE.Matrix4(), _right = V(), _up = V(), _gun = V(), _to = V(), _next = V(), _speed = V(), _force = V(), _turn = new THREE.Quaternion();
  function draw(dt) {
    drawPad();
    if (!me.path || !parts) return;
    const { t, chest } = me, { ship, beam, spot, muzzle, stars } = parts;
    ship.visible = t > COMES;
    if (ship.visible) {
      along(t, ship.position);
      along(t - 0.08, _to);
      along(t + 0.08, _next);
      _speed.subVectors(_next, _to).divideScalar(0.16);
      _force.addVectors(_next, _to).addScaledVector(ship.position, -2).divideScalar(0.0064);
      // Its nose points to where it flies, and the slower it is, the more to the chest. It leans into its curves like a
      // plane, and also a little to you, so that you see its back
      const still = between(t, HOVERS - 0.7, HOVERS) * (1 - between(t, DONE, DONE + 0.7));
      _next.copy(place(chest.a, chest.rad, chest.h + 60)).sub(ship.position).normalize().multiplyScalar(260 * (1 - between(t, DONE - 0.1, DONE + 0.7)) + 1).add(_speed).normalize();
      _up.set(0, 1400, 0).add(_force.clampLength(0, 1300)).addScaledVector(place(chest.a, 1, chest.h).sub(place(chest.a, 0, chest.h)), 1000).normalize();
      _right.crossVectors(_up, _next).normalize();
      _up.crossVectors(_next, _right);
      _turn.setFromRotationMatrix(_m.makeBasis(_right, _up, _next));
      if (me.fresh) ship.quaternion.copy(_turn); else ship.quaternion.slerp(_turn, 1 - Math.exp(-5 * dt));
      me.fresh = false;
      const push = mix(1.7, 0.6, still) * (1 + Math.sin(view.time * 70) * 0.12);
      for (const f of ship.userData.flames) f.scale.set(1, 1, push);
      ship.updateMatrixWorld(true);
    }
    const fire = between(t, FIRES, FIRES + 0.12) * (1 - between(t, DONE - 0.1, DONE)), beat = 1 + Math.sin(view.time * 48) * 0.16;
    for (const m of [beam, spot, muzzle, ...stars]) m.visible = fire > 0.01;
    if (fire > 0.01) {
      _gun.copy(ship.userData.gun).applyMatrix4(ship.matrixWorld);
      _to.copy(place(chest.a, chest.rad, chest.h + 12));
      beam.position.copy(_gun);
      beam.lookAt(_to);
      beam.scale.set(fire * beat, fire * beat, _gun.distanceTo(_to) * Math.min(1, (t - FIRES) / 0.12));
      muzzle.position.copy(_gun);
      muzzle.scale.setScalar(46 * fire * beat);
      spot.position.copy(_to).addScaledVector(_next.subVectors(_gun, _to).normalize(), 22);
      spot.scale.setScalar((90 + 60 * between(t, FIRES + 0.3, DONE)) * fire * beat);
      // Stars go around the beam on their way down
      _right.crossVectors(Y, _next).normalize();
      _up.crossVectors(_next, _right);
      stars.forEach((star, i) => {
        const k = (view.time * 1.3 + i / stars.length) % 1, a = k * 14 + i * 2.4, r = 9 + 20 * k;
        star.position.lerpVectors(_gun, _to, k).addScaledVector(_right, Math.cos(a) * r).addScaledVector(_up, Math.sin(a) * r);
        star.scale.setScalar(15 * Math.sin(k * Math.PI) * fire);
      });
    }
    if (me.given && chest.model) {
      // It grows out of the light, turning, and drops the last bit
      const k = between(t, FIRES + 0.35, DONE - 0.1), over = 1 + Math.sin(clamp((t - DONE + 0.35) / 0.45, 0, 1) * Math.PI) * 0.14, { root } = chest.model;
      root.scale.setScalar(Math.max(0.01, k * over * (chest.size || 1)));
      root.rotation.y = chest.a + (1 - k) * 7;
      root.position.y = chest.h + 22 * k * (1 - between(t, DONE - 0.15, DONE + 0.05));
    }
  }
  function drawPad() {
    const k = on() ? out() : 0, seen = on() && me.t > POCKET + 0.06 && me.t < STOWED + 0.02;
    if (pad) pad.visible = seen;
    if (!seen) return;
    if (!pad) rig.add(pad = makePad());
    pad.visible = true;
    const h = model.hands[me.free], s = me.side, n = facing();
    // It lies in his fingers, with his thumb on the buttons
    _finger.set(0, 1, 0).applyQuaternion(h.quaternion);
    pad.position.copy(h.position).addScaledVector(_finger, 9).addScaledVector(n, 5.5 * raised());
    _right.crossVectors(Y, n).normalize();
    _up.crossVectors(n, _right).addScaledVector(_right, s * 0.12).normalize();
    _right.crossVectors(_up, n);
    pad.quaternion.setFromRotationMatrix(_m.makeBasis(_right, _up, n));
    pad.scale.setScalar(Math.max(0.05, between(me.t, POCKET, OUT) * (1 - between(me.t, STOWED - 0.2, STOWED))));   // it comes out of the pocket
    const lit = Math.exp(-Math.max(0, me.t - TAP) * 3) * (me.t > TAP ? 1 : 0);
    pad.userData.flash.visible = lit > 0.02;
    pad.userData.flash.scale.setScalar(36 * lit);
  }

  // The part of the ring around the button that is still full
  const left = () => (on() ? 1 - me.t / HOME : 0);

  return { on, use, reset, canUse, update, pose, poseMode, loose, hand, elbow, look, focus, draw, left, closest, state: me };
})();
