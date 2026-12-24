// The end of a map that has a top, which is El Capitan: a big chest waits on the summit. Press Open, and coins fly out of it.
// If this climb won a character (see "prize" in characters.js), they jump out of the chest too, the first time.
//
// The climb is over and saved as soon as she stands on top, so nothing gets lost when somebody leaves before the chest is open.
// The coins are "capTopCoins" in settings.js.

const summit = (() => {
  // Where everyone is: how far to the right of her. And the seconds after pressing Open at which it all happens
  const BOX = 84, FRIEND = 172, BIG = 1.55;
  const LID = 0.35, COINS = 0.5, RAYS = 1.3, JUMP = 2.1, LANDS = 3.2, DONE = 7.2, DONE_ALONE = 3.6;
  const me = { on: false, t: 0, open: 0, who: null, friend: null, group: null, paid: true, lands: false };
  const between = (t, from, to) => smooth(clamp((t - from) / (to - from), 0, 1));
  const spot = (right) => { const s = flat(game.at); return { x: s.x + right, h: game.at.h, z: s.z }; };

  const waiting = () => me.on && !me.open && me.t > 1.1;
  const busy = () => me.on && !(me.open > (me.who ? DONE : DONE_ALONE));   // the score waits until this is over
  const coins = () => SETTINGS.capTopCoins;

  // ---------- The chest and the light ----------

  // Light rays around a spot, that fade out to the edge
  const rays = () => {
    const picture = makeTexture(makeCanvas(512, 512, (g, w) => {
      g.translate(w / 2, w / 2);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, wide = i % 2 ? 0.07 : 0.13, fade = g.createRadialGradient(0, 0, 10, 0, 0, w / 2);
        fade.addColorStop(0, "rgba(255, 226, 130, .9)"); fade.addColorStop(1, "rgba(255, 200, 70, 0)");
        g.fillStyle = fade;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - wide) * w, Math.sin(a - wide) * w); g.lineTo(Math.cos(a + wide) * w, Math.sin(a + wide) * w); g.fill();
      }
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.3);
      glow.addColorStop(0, "rgba(255, 244, 200, .95)"); glow.addColorStop(1, "rgba(255, 214, 100, 0)");
      g.fillStyle = glow;
      g.fillRect(-w / 2, -w / 2, w, w);
    }));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: picture, transparent: true, depthWrite: false, fog: false }));
    m.renderOrder = 1;
    return m;
  };
  function build() {
    const group = new THREE.Group(), box = { a: 0, rad: 0, h: 1 };
    addChest(null, group, box);   // the same chest as on the ledges, but bigger
    group.add(me.rays = rays());
    rig.add(group);
    me.group = group;
    me.box = box.model;
    me.box.root.rotation.y = 0;
  }

  // ---------- What happens ----------

  function arrive(who) {
    if (!me.group) build();
    Object.assign(me, { on: true, t: 0, open: 0, who, friend: null, paid: false, lands: false, gone: false });
    me.group.visible = false;
  }
  function open() {
    if (!waiting() || (me.who && !me.friend)) return;
    me.open = 0.001;
    sound.choose();
  }
  function pay() {
    me.paid = true;
    const s = spot(BOX);
    coinBurst.start(V(s.x, s.h + 95, s.z + 30), 24, coins());
    storeSave();
    sound.dynoGrab();
  }
  // Puts them in the chest, ready to jump out
  function dressFriend() {
    me.friend = takeClimber(me.who.look);
    asClimber(me.friend, () => {
      const s = spot(FRIEND), put = (w, x, y, z) => { w.p.set(s.x + x, s.h + y, s.z + z); w.v.set(0, 0, 0); };
      put(body.chest, 0, STAND - 2, 0);
      put(body.hips, 0, STAND - 47, 3);
      body.hands.forEach((w, i) => put(w, i ? 31 : -31, STAND - 48, 5));
      body.feet.forEach((f, i) => { f.step = f.place = null; put(f, i ? FEET_APART : -FEET_APART, 8, i ? 2 : -2); });
      Object.assign(body, { turn: Math.PI, tilt: 0, clap: null });
      drawAs(0);
      model.root.visible = false;
    });
  }
  // The player climbs as this friend from now on, so there is only one of them left
  function become() {
    if (!me.friend) return;
    const s = spot(FRIEND);
    me.gone = true;
    puff(V(s.x, s.h + 80, s.z + 20), 22, { colour: "#ffe08a", size: 30, speed: 130 });
  }
  function leave() {
    if (!me.on) return;
    if (!me.paid) { save.coins += coins(); storeSave(); }   // she climbs again without opening it
    if (me.friend) { me.friend.model.root.scale.setScalar(1); leaveClimber(me.friend); }
    Object.assign(me, { on: false, friend: null, paid: true });
    me.group.visible = false;
    confetti.bits.forEach((b) => { b.life = 0; });
    updateConfetti(0);
  }

  function update(dt) {
    document.documentElement.classList.toggle("on-top", busy());   // only the coins stay on the screen
    if (!me.on) return;
    me.t += dt;
    updateConfetti(dt);
    if (me.who && !me.friend && me.t > 0.9) dressFriend();
    if (!me.group.visible && me.t > 0.45) {
      const s = spot(BOX);
      me.group.visible = true;
      puff(V(s.x, s.h + 20, s.z + 20), 22, { colour: "#f4f1ea", size: 34, speed: 120, opacity: 0.8 });
      sound.poof();
    }
    if (!me.open) return;
    me.open += dt;
    if (!me.paid && me.open > COINS) pay();
    if (!me.who) return;
    asClimber(me.friend, () => stand(spot(FRIEND), me.open > LANDS + 0.35 ? "wave" : me.open > JUMP ? "up" : "still", dt));
    if (!me.lands && me.open > LANDS) {
      me.lands = true;
      const s = spot(FRIEND);
      puff(V(s.x, s.h + 6, s.z + 10), 20, { size: 26, speed: 130 });
      throwConfetti(V(s.x - 60, s.h + 130, s.z + 30), 150);
      cam.shake = 3;
      sound.splat();
      sound.best();
    }
  }

  // ---------- How they stand ----------

  const _goal = V();
  function stand(s, how, dt) {
    const { chest, hands } = body, t = view.time, beat = (t * 1.05) % 2.4;
    const hop = how === "cheer" && beat < 1.1 ? Math.abs(Math.sin((beat / 1.1) * Math.PI * 2)) * 15 : 0, down = how === "open" ? 12 : 0;
    spring(chest, _goal.set(s.x + down, s.h + STAND - 2 + Math.sin(t * 2.2) * 1.2 + hop - down, s.z + down * 0.5), hop ? 420 : 160, hop ? 34 : 20, dt);
    hipsFollow(dt);
    body.feet.forEach((f, i) => glide(f, _goal.set(s.x + (i ? FEET_APART : -FEET_APART), s.h + 8 + hop, s.z + (i ? 2 : -2)), 30, dt));
    hands.forEach((w, i) => {
      const side = i ? 1 : -1;
      if (how === "cheer" || how === "up") _goal.set(chest.p.x + side * (40 + Math.sin(t * 5 + i) * 3), chest.p.y + 62 + Math.sin(t * 6) * 4, s.z + 6);
      else if (how === "wave" && i) _goal.set(chest.p.x + 47 + Math.sin(t * 8) * 9, chest.p.y + 46, s.z + 16);
      else if (how === "open") _goal.set(s.x + (i ? 58 : 38), s.h + 62, s.z + (i ? 24 : 34));   // on the lid
      else _goal.set(chest.p.x + side * 31, chest.p.y - 46, s.z + 5);
      follow(w, _goal, 11, dt);
    });
  }
  // She stands with her arms up, turns to you, and opens the chest
  const pose = (dt) => stand(spot(0), !me.open ? (me.t < 1 ? "up" : "still") : me.open < LID + 0.25 ? "open" : me.open < 1 ? "still" : "cheer", dt);

  // ---------- Drawing ----------

  // Draws a climber who looks at you, turned by an angle
  const before = drawClimberModel;
  function drawAs(turn) {
    const was = [game.mode, game.spinView];
    Object.assign(game, { mode: "title", spinView: turn });
    before();
    [game.mode, game.spinView] = was;
  }
  const own = model;
  drawClimberModel = () => (me.on && model === own ? drawAs(-Math.PI * (1 - between(me.t, 0.35, 0.95))) : before());

  function drawFriend() {
    const o = me.open, shown = o > JUMP;
    asClimber(me.friend, () => {
      if (!shown || me.gone) { model.root.visible = false; return; }
      drawAs(0);
      const { root } = model, t = clamp((o - JUMP) / (LANDS - JUMP), 0, 1), s = spot(FRIEND), away = BOX - FRIEND;
      // Out of the chest in a high arc, growing and turning around, and a little squeezed on landing
      const size = mix(0.12, 1, smooth(t / 0.55)), turn = (1 - smooth(t)) * Math.PI * 4, press = o > LANDS ? 0.1 * Math.exp(-7 * (o - LANDS)) * Math.cos((o - LANDS) * 20) : 0;
      const c = Math.cos(turn), n = Math.sin(turn);
      root.visible = true;
      root.rotation.set(0, turn, 0);
      root.scale.set(size * (1 + press), size * (1 - press), size * (1 + press));
      // Everything turns and grows around the spot between the feet
      const x = s.x * root.scale.x, z = s.z * root.scale.z;
      root.position.set(s.x + away * (1 - t) - (x * c + z * n), s.h * (1 - root.scale.y) + 28 * (1 - t) + 150 * 4 * t * (1 - t) * 0.8, s.z - (z * c - x * n));
    });
  }
  function draw() {
    if (!me.on) return;
    const s = spot(BOX), o = me.open, grow = clamp((me.t - 0.45) / 0.4, 0, 1), { root, lid } = me.box;
    root.position.set(s.x, s.h, s.z);
    root.scale.setScalar(BIG * Math.max(0.01, grow * (1 + Math.sin(grow * Math.PI) * 0.25)));
    // It shakes now and then while it waits, and again before someone jumps out
    const shake = !o ? Math.max(0, Math.sin(me.t * 2.1) - 0.8) * 0.25 : me.who ? between(o, RAYS, JUMP) * (1 - between(o, JUMP, JUMP + 0.2)) * 0.07 : 0;
    root.rotation.z = Math.sin(me.t * 50) * shake;
    const turn = clamp((o - LID) / 0.4, 0, 1);
    lid.rotation.x = o ? -1.35 * (1 - (1 - turn) ** 3) : 0;
    // The light comes out of the chest, and then goes with the friend
    const light = me.rays, there = between(o, JUMP, LANDS), strong = between(o, LID, LID + 0.5) * (me.who ? 1 : 1 - between(o, 2.2, DONE_ALONE));
    light.visible = strong > 0;
    light.material.opacity = strong * mix(0.8, 0.62, there);
    light.position.set(s.x + there * (FRIEND - BOX), s.h + mix(48, 82, there), s.z - 34);
    light.scale.setScalar(mix(150, me.who ? 430 : 260, between(o, LID, me.who ? LANDS : 1.4)) * (1 + Math.sin(me.t * 5) * 0.03));
    light.rotation.z = me.t * 0.35;
    if (me.friend) drawFriend();
  }

  // In the 2D picture on top: the key to press, and who was won
  function drawWords() {
    if (waiting() && (!me.who || me.friend) && !touch.on) {
      const s = spot(BOX);
      drawPrompt({ x: s.x, y: s.h + 88, z: s.z }, "E", "Open");
    }
    const t = me.open - LANDS - 0.15;
    if (!me.on || !me.who || t < 0 || !busy()) return;
    const big = Math.min(1, t / 0.25), pop = big + 0.2 * Math.sin(big * Math.PI), name = `${me.who.name}!`.toUpperCase();
    ctx.save();
    ctx.globalAlpha = Math.min(1, t / 0.1) * clamp((DONE - me.open) * 4, 0, 1);
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    // As wide as the picture allows
    ctx.font = "900 100px 'Roboto Condensed', sans-serif";
    const size = Math.min(112, (W * 0.88 / ctx.measureText(name).width) * 100) * pop, top = H * 0.77;   // below their feet, so that it hides nobody
    for (const [words, high, y, colour] of [["YOU WON", size * 0.52, top, "#fff6df"], [name, size, top + size * 0.95, "#ffd23c"]]) {
      ctx.font = `900 ${high}px 'Roboto Condensed', sans-serif`;
      ctx.strokeStyle = "#4a2606"; ctx.lineWidth = high * 0.2;
      ctx.strokeText(words, W / 2, y);
      ctx.fillStyle = colour;
      ctx.fillText(words, W / 2, y);
    }
    ctx.restore();
  }

  // Where the camera is: in front of the edge, with all of them in the picture. Beside the score they stand to the right of it
  function view3(eye, look) {
    const s = spot(me.who ? FRIEND / 2 : BOX / 2), wide = clamp((camera.aspect - 0.9) / 0.6, 0, 1), aside = game.scored ? 175 * wide : 0;
    const away = (me.who ? 460 : 390) * Math.max(1, 1.25 / camera.aspect) - 40 * between(me.open, RAYS, LANDS);
    eye.set(s.x - aside, s.h + 112, s.z + away);
    look.set(s.x - aside, s.h + mix(20, me.who && !game.scored ? 74 - 14 * between(me.open, RAYS, LANDS) : 74, wide), s.z);
    return 48;
  }

  return { arrive, open, leave, become, update, pose, draw, drawWords, camera: view3, waiting, busy, get on() { return me.on; }, state: me };
})();

{
  const before = { newGame, openChest, pressSpace };
  newGame = (seed) => { summit.leave(); before.newGame(seed); };
  openChest = () => (summit.on ? summit.open() : before.openChest());
  pressSpace = () => (summit.busy() ? summit.open() : before.pressSpace());
  $("game").addEventListener("pointerdown", () => summit.open());
}
