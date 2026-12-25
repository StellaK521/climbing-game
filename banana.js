// The banana peel, a boost that is only in the chests of a race with friends. She keeps it until she leaves it on the hold
// she hangs from, with G or its button. Everyone can see it there. The next other player to grab that hold slips off, down
// to the hold below, and the peel is gone. Whoever left it can use the hold as always.
//
// The one who leaves a peel tells everyone where. The one who slips tells everyone too, so that it goes everywhere.
// The host passes it on (party.js).

const banana = (() => {
  const LEAST = 1.2, MOST = 5;   // how many metres she slips down
  const me = { count: 0, left: 0 };
  let peels = [];   // { key, by, at, t, gone }: "at" is the hold, and "gone" the seconds since somebody slipped on it

  // ---------- Telling the others ----------

  function tell(m) {
    m = { t: "peel", ...m };
    if (party.host) tellAll(m);
    else if (party.links.host?.open) party.links.host.send(m);
    happens(m);
  }
  // "from" is who sent it to the host. Nobody can speak for somebody else
  function heard(m, from) {
    if (!party.racing || !personIn(m.who)?.racing || (from !== undefined && m.who !== from) || typeof m.key !== "string") return;
    if (m.step === "leave" && !(Number.isFinite(m.a) && Number.isFinite(m.h) && m.h > 0 && m.h < SETTINGS.raceMetres * PX && m.key.startsWith(m.who + " "))) return;
    if (party.host) for (const id in party.links) if (id !== from && party.links[id].open) party.links[id].send(m);
    happens(m);
  }
  function happens({ step, who, key, a, h }) {
    if (step === "leave") {
      if (peels.some((p) => p.key === key)) return;
      growTree(h + 400);   // it can be above everything that this player has seen
      const at = tree.points.find((p) => canStay(p) && Math.abs(p.h - h) < 0.5 && Math.abs(turnBetween(p.a, a)) < 0.001);
      if (at) peels.push({ key, by: who, at, t: 0, gone: null });
      return;
    }
    const peel = peels.find((p) => p.key === key && p.gone === null);
    if (step !== "slip" || !peel) return;
    peel.gone = 0;
    if (peel.by === party.me && who !== party.me) say(`${personIn(who).name} slipped on your banana peel!`);
  }

  // ---------- Leaving one ----------

  const canStay = (p) => ["small", "big", "vine"].includes(p.kind) && !p.goat && !p.crack && !p.under && !pastFinish(p);
  const peelOn = (hold) => peels.find((p) => p.at === hold && p.gone === null);

  // The hold that somebody slips down to from this one: below it, with no platform or branch in between
  function below(from) {
    let best = null, least = Infinity;
    const decks = [...tree.platforms, ...tree.juts];
    for (const p of tree.points) {
      const down = from.h - p.h, side = Math.abs(turnBetween(from.a, p.a)) * R;
      if (!["small", "big", "vine"].includes(p.kind) || p.goat || p.crack || down < LEAST * PX || down > MOST * PX || side > 110) continue;
      if (decks.some((d) => d.h > p.h - 60 && d.h < from.h && (coveredBy(d, p.a, 0.15) || coveredBy(d, from.a, 0.15)))) continue;
      const cost = Math.abs(down - 100) + side;
      if (cost < least && reachable(p).some((q) => q.h > p.h + 12 && !isDyno(p, q))) { least = cost; best = p; }   // it has to lead on from there
    }
    return best;
  }
  const ready = () => me.count > 0 && party.racing && canMove() && !game.aim && game.mode === "hold" && canStay(game.at) && !peelOn(game.at) && !tree.snacks.some((s) => s.at === game.at);   // an energy bar would stick through it

  function use() {
    if (!me.count || !party.racing || !canMove() || game.aim) return;
    if (!ready() || !below(game.at)) {
      say(game.mode === "platform" ? "Leave it on a hold: climb on first!" : peelOn(game.at) ? "There is a peel here already" : "It does not stay here. Try the next hold!");
      sound.no();
      return;
    }
    me.count--;
    tell({ step: "leave", who: party.me, key: party.me + " " + ++me.left, a: game.at.a, h: game.at.h });
    say("Climb on! The next player here slips");
  }

  // ---------- Slipping ----------

  // Called when she has just grabbed a hold: see land(). Says if she slips
  function slips(hold) {
    const peel = party.racing && peelOn(hold);
    if (!peel || peel.by === party.me) return false;
    tell({ step: "slip", who: party.me, key: peel.key });
    const to = below(hold);
    if (!to) return false;
    // A fall from standing still, that ends at the hold below. It moves like a dyno that always arrives
    const start = body.chest.p.clone(), end = hangPoint(to, 74), down = Math.max(20, start.y - end.y), seconds = clamp(Math.sqrt(down / 260), 0.5, 0.85);
    const hand = 1 - game.hand;
    game.aim = game.target = null;
    game.swing = 0;
    game.move = { to, from: hold, t: 0, hand, caught: true, spot: gripPoint(to), dyno: true, slip: true, distance: SETTINGS.reachDistance + 30, seconds, gravity: (2 * down) / (seconds * seconds), start, end, handFrom: body.hands[hand].p.clone(), off: [true, true] };
    body.feet.forEach((f) => { f.step = f.place = null; });
    game.mode = "dyno";
    game.speed = 0.35;   // a moment to see what happens
    cam.shake = 8;
    say(`You slipped on ${personIn(peel.by)?.name || "somebody"}'s banana peel!`);
    sound.poof();
    return true;
  }

  // ---------- Shapes ----------

  // Four pieces of skin that hang down from the stem, yellow outside and pale inside
  const paint = (more) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...more });
  const skins = [paint({ color: "#ffd21f", side: THREE.FrontSide, emissive: "#6b4a00", emissiveIntensity: 0.35 }), paint({ color: "#fff1bd", side: THREE.BackSide })];
  const stem = paint({ color: "#7a5a20" });
  const skinShape = (() => {
    const at = [], index = [], LONG = 14, WIDE = 6, row = WIDE + 1;
    [0.2, 1.75, 3.4, 4.9].forEach((turn, n) => {
      const first = at.length / 3, reach = [13, 15, 12.5, 14.5][n], lift = [2.5, 0.5, 3, 1][n];
      for (let i = 0; i <= LONG; i++) {
        const t = i / LONG, out = 1.1 + reach * Math.pow(t, 0.85), up = 9 - 13 * smooth(t * 1.15) + lift * t * t * t * 2, half = 1.4 + 4.8 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) * (1 - t * 0.35);
        for (let j = 0; j <= WIDE; j++) {
          const s = (j / WIDE) * 2 - 1, side = s * half, bend = -s * s * half * 0.35;   // hollow inside
          at.push(Math.sin(turn) * out + Math.cos(turn) * side, up + bend, Math.cos(turn) * out - Math.sin(turn) * side);
          if (i < LONG && j < WIDE) { const q = first + i * row + j; index.push(q, q + row, q + 1, q + 1, q + row, q + row + 1); }
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  })();
  const stemShape = new THREE.CylinderGeometry(1, 1.7, 5, 9).translate(0, 10.5, 0);
  function make() {
    const g = new THREE.Group();
    for (const [shape, material] of [[skinShape, skins[0]], [skinShape, skins[1]], [stemShape, stem]]) {
      const m = new THREE.Mesh(shape, material);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }

  // ---------- Every frame ----------

  function update(dt) {
    if (!party.racing) return;
    for (const p of peels) { p.t += dt; if (p.gone !== null) p.gone += dt; }
  }
  const FLIES = 1.1;
  function draw() {
    peels = peels.filter((p) => {
      if (party.racing && !(p.gone > FLIES)) return true;
      if (p.model) scene.remove(p.model);
      return false;
    });
    for (const p of peels) {
      if (!p.model) scene.add(p.model = make());
      const { a, h, kind } = p.at, big = kind === "big", t = p.gone;
      p.model.visible = Math.abs(h - view.h) < 900;
      p.model.position.copy(place(a, trunkRadius(a, h) + (big ? 23 : 18), h + (big ? 13 : 9)));
      p.model.rotation.set(0.45, a, 0, "YXZ");
      const pop = smooth(p.t / 0.18) * (1 + Math.sin(clamp(p.t / 0.4, 0, 1) * Math.PI) * 0.25);
      p.model.scale.setScalar(Math.max(0.01, pop * 1.45 * (t === null ? 1 : 1 - smooth((t - 0.75) / 0.35))));
      if (t === null) continue;
      // It shoots out from under the hand and spins away
      p.model.position.x += Math.sin(a) * 130 * t + Math.cos(a) * 70 * t;
      p.model.position.z += Math.cos(a) * 130 * t - Math.sin(a) * 70 * t;
      p.model.position.y += 190 * t - 330 * t * t;
      p.model.rotation.x += t * 9;
      p.model.rotation.z += t * 7;
    }
  }

  // ---------- The button ----------

  const button = $("banana");
  button.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); use(); });
  window.addEventListener("keydown", (e) => { if (e.code === "KeyG" && !e.repeat) use(); });
  function drawButton() {
    button.hidden = !party.racing || !me.count || game.over;
    if (button.hidden) return;
    button.classList.toggle("ready", ready());
    const words = me.count > 1 ? "×" + me.count : "", count = button.querySelector("b");
    if (count.textContent !== words) count.textContent = words;
  }

  function reset() {
    for (const p of peels) if (p.model) scene.remove(p.model);
    peels = [];
    Object.assign(me, { count: 0, left: 0 });
  }

  return { get() { me.count++; }, use, reset, heard, slips, peelOn, update, draw, drawButton, make, state: me, peels: () => peels };
})();

boostShapes.banana = () => { const g = new THREE.Group(), peel = banana.make(); peel.position.y = -4; g.add(peel); return g; };
