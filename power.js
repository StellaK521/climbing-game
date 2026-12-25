// The super powers of the characters, and the button for them. Jay's is in remote.js. This one is Nish's: she puts one foot high, reaches the other far out
// to a hold, hangs there on long arms, brushes her hand on her trousers for chalk, and gets part of her strength back.
// The game is in the mode "rest" while she does. The numbers are in settings.js.
//
// The whole move is one path that runs from 0 (climbing) to 1 (resting), and backwards when she climbs on.
// So she always ends with the same hand on the same hold.

const superPower = (() => {
  const MOVING = 1.2;   // seconds to get into the position, and out of it again
  // Where everything goes: [away from the hold in her hand, below it]. Away is to the side of her free hand.
  const CHEST = [34, 86], SHIFTED = [20, 97], HAND = [106, 24], HIGH_FOOT = [16, 160], FAR_FOOT = [96, 180];
  const me = { ready: 0, t: 0, done: 0, state: "", shift: 0, touched: false, from: [], places: [], hand: null, old: null };

  const kind = () => playingAs() && playingAs().power;
  const has = () => Boolean(kind()) && !(kind() === "remote" && onGym());   // no chests in the gym
  const onWall = (p) => !["platform", "branch", "rung", "jut"].includes(p.kind) && !p.goat && !p.crack;
  // Not where something that juts out is in the way of her legs or her free hand (see juts.js)
  const roomAt = (at) => {
    const away = leadHand() ? -1 : 1, inTheWay = (j) => {
      const across = turnBetween(at.a, j.a) * R * away;
      return j.h > at.h - 215 && j.h < at.h + 30 && across > -j.half - 40 && across < j.half + 140;
    };
    return onWall(at) && !tree.juts.some(inTheWay);
  };
  const canUse = () => has() && me.ready >= 1 && (kind() === "remote" ? remote.canUse() : restsHere());
  const restsHere = () => game.mode === "hold" && !game.over && !game.aim && roomAt(game.at);
  const between = (t, from, to) => smooth((t - from) / (to - from));

  // ---------- Starting and stopping ----------

  function use() {
    if (lasso.holds()) return;
    if (game.mode === "rest") { if (me.state === "resting") climbOn(); return; }   // pressed again: climb on
    if (!has() || me.ready < 1 || game.over) return;
    if (kind() === "remote") { if (remote.use()) me.ready = 0; return; }
    if (game.mode === "hold" && !roomAt(game.at)) { say(onWall(game.at) ? "No room to rest here. Climb on a little!" : "Get to a hold on the wall first!"); return; }
    if (!canUse()) return;
    const lead = leadHand(), away = lead ? -1 : 1;
    Object.assign(me, { state: "reaching", shift: 0, touched: false, t: 0, done: 0, ready: 0, lead, away, old: keepsOld() ? game.prev : null });
    // Her feet leave from where they are, and come back to it
    me.from = body.feet.map((f) => f.place || barkPlace(f.p.x, f.p.y));
    me.hand = holdNear(HAND);
    const low = pickLow(game.at);   // under an ice pick she hangs lower
    me.places = [];
    me.places[lead] = holdNear([HIGH_FOOT[0], HIGH_FOOT[1] + low]);
    me.places[1 - lead] = farHold(low);
    body.feet.forEach((f) => { f.step = f.place = null; });
    game.mode = "rest";
    game.swing = 0;
    sound.choose();
  }
  function climbOn() {
    me.state = "back";
    me.t = 0;
  }
  function reset() {
    Object.assign(me, { ready: 0, t: 0, done: 0, state: "" });   // it has to fill up before the first time too
  }

  // A real hold if there is one in the right place. Else a small one grows out of the wall for as long as she needs it
  const spotAt = (across, down) => ({ a: game.at.a + (me.away * across) / R, h: Math.max(game.at.h - down, floorUnder(game.at) + 10), rad: R, kind: "small", grown: true });
  function holdNear([across, down]) {
    const a = game.at.a + (me.away * across) / R, h = game.at.h - down;
    let best = null, least = 13;
    for (const p of tree.points) {
      if (!onWall(p) || p === game.at || Math.abs(p.h - h) > 13) continue;
      const off = Math.hypot(turnBetween(a, p.a) * R, p.h - h);
      if (off < least) { least = off; best = p; }
    }
    return best || spotAt(across, down);
  }
  // As far out as her leg gets when it is almost straight. How far that is depends on how round the wall is.
  function farHold(low) {
    const { cam } = view;
    view.cam = middle();   // measured from where the camera will be: around the edge of the tree it is less exact
    const from = restingPlace(1).clone().add(_side.set(me.away * 14, -45, 5));   // the joint of that leg
    const long = (p) => ankle(me.lead, _to, p).distanceTo(from) / LEG;
    let across = FAR_FOOT[0];
    const down = FAR_FOOT[1] + low;
    while (across < 150 && long(spotAt(across, down)) < 1.97) across += 2;
    let p = holdNear([across, down]);
    if (long(p) > 2.02 || long(p) < 1.88) p = spotAt(across, down);
    view.cam = cam;
    return p;
  }
  const grown = [];
  function showGrown() {
    [me.hand, ...me.places].forEach((p, n) => {
      const start = [0.05, 0.02, 0.2][n === 0 ? 0 : n - 1 === me.lead ? 1 : 2], size = game.mode === "rest" && p.grown ? between(me.done, start, start + 0.25) : 0;
      let m = grown[n];
      if (!size) { if (m) m.visible = false; return; }
      if (!m) {
        m = grown[n] = new THREE.Mesh();
        m.castShadow = m.receiveShadow = true;
        rig.add(m);
      }
      const { small, holds = holdMaterial } = onGym() || !onRock() ? { small: HOLD_SHAPES.small } : onSnow() ? getSnowParts() : onSea() ? getSeaParts() : onCap() ? getCapParts() : getCliffParts();
      const s = flat(p);
      m.geometry = small[0];
      m.material = holds;
      m.visible = true;
      m.position.set(s.x, s.h, barkZ(s.x, s.h) - 1);
      m.rotation.y = p.a - view.cam;
      m.scale.setScalar(size);
    });
  }

  // ---------- Every frame ----------

  function update(dt) {
    if (game.mode !== "rest") {
      if (me.ready < 1 && !game.over && !remote.on()) me.ready = Math.min(1, me.ready + dt / SETTINGS.powerEvery);
      return;
    }
    me.t += dt;
    if (me.state === "reaching") {
      me.done = Math.min(1, me.t / MOVING);
      if (me.done >= 1) { me.state = "resting"; me.t = 0; }
    } else if (me.state === "resting") {
      game.strength = Math.min(maxStrength(), game.strength + maxStrength() * SETTINGS.powerStrength * (Math.min(dt, SETTINGS.powerSeconds - me.t + dt) / SETTINGS.powerSeconds));
      game.tired *= Math.exp((-3 / SETTINGS.tiredRestSeconds) * dt);
      if (me.t >= SETTINGS.powerSeconds) climbOn();
    } else {
      me.done = Math.max(0, 1 - me.t / MOVING);
      if (me.done <= 0) {
        // Back on the hold, as fresh as when she got there
        game.mode = "hold";
        game.holdLeft = 1;
        me.state = "";
        body.feet.forEach((f, i) => { f.place = me.from[i]; });
        sound.choose();
      }
    }
  }

  // Everything below is measured from how far she is on the way, so it works in both directions
  const _from = V(), _to = V(), _mix = V(), _side = V(), _up = V(), _front = V(), _turned = new THREE.Matrix4(), _shoe = new THREE.Quaternion();
  const arrived = [false, false];
  const settled = () => between(me.done, 0.25, 0.95);
  const footOnWay = (i) => (i === me.lead ? between(me.done, 0.04, 0.42) : between(me.done, 0.3, 0.92));   // first the high foot, then the far one
  const handOnWay = () => between(me.done, 0.12, 0.6);
  // Slow and deep. She breathes in a little faster than out
  const breath = () => { const t = view.time * 2.3; return Math.sin(t + Math.sin(t) * 0.35) * settled(); };

  // Where the ankle is: on top of the high hold, and against the side of the far one
  function ankle(i, out, p = me.places[i]) {
    const s = flat(p);
    if (i === me.lead) out.set(s.x, s.h + (p.kind === "big" ? 17 : 12), barkZ(s.x, s.h) + 13);
    else out.set(s.x - me.away * 15, s.h + 3, barkZ(s.x, s.h) + 13);
    return out;
  }

  // Where her chest is when she hangs there. "shift" is how far her weight has gone under the arm that holds
  function restingPlace(shift) {
    const across = mix(CHEST[0], SHIFTED[0], shift), down = mix(CHEST[1], SHIFTED[1], shift);
    const a = game.at.a + (me.away * across) / R, h = game.at.h - down - pickLow(game.at), s = flat({ a, rad: R, h }), foot = flat(me.places[me.lead]);
    return _mix.set(s.x, h, Math.max(barkZ(s.x, h) + 32, barkZ(foot.x, foot.h) + 20));   // never closer to the wall than her high foot
  }

  function pose(dt) {
    const { chest, hips, hands, feet } = body, { away, lead } = me, there = settled(), free = 1 - lead;

    feet.forEach((f, i) => {
      const t = footOnWay(i), lift = Math.sin(t * Math.PI), far = i !== lead;
      footPoint(me.from[i], _from);
      ankle(i, _to);
      f.p.lerpVectors(_from, _to, t);
      f.p.z += lift * (far ? 20 : 13);
      f.p.y += lift * (far ? 4 : 9);
      f.v.set(0, 0, 0);
      if (arrived[i] !== t >= 1) { arrived[i] = t >= 1; sound.step(); }
    });

    // First her weight goes under the holding arm, so that she hangs on her bones and not on her muscles
    const shifted = me.state === "resting" ? between(clock(), 0, LET_GO + 0.1) : 0;
    me.shift += (shifted - me.shift) * (1 - Math.exp(-(shifted ? 14 : 6) * dt));
    hangPoint(game.at, HANG, _from);
    _from.x += away * body.offset;
    _to.copy(restingPlace(me.shift)).add(_side.set(Math.sin(view.time * 1.1) * 0.8, breath() * 2.4, breath() * 1.7));
    _from.lerp(_to, there);
    _from.y += Math.sin(me.done * Math.PI) * 5;   // a small pull before she sinks
    spring(chest, _from, 130, 18, dt);
    _to.set(chest.p.x + away * there * mix(8, -3, me.shift), chest.p.y - 43, chest.p.z + mix(7, 4, there) - breath() * 1.2);
    spring(hips, _to, 170, 18, dt);
    _to.subVectors(hips.p, chest.p);
    hips.p.copy(chest.p).addScaledVector(_to, clamp(_to.length(), 40, 47) / _to.length());

    // One hand stays where it is. The other goes from the hold before, or this one, far out to the side
    gripPoint(game.at, _from);
    glide(hands[lead], _from, 38, dt);
    const t = handOnWay();
    if (me.old) gripPoint(me.old, _from);
    else { _from.x += away * 13; _from.y -= 5; _from.z -= 3; }
    _from.lerp(gripPoint(me.hand, _to), t);
    _from.z += Math.sin(t * Math.PI) * 15;
    looseHand(_from);
    follow(hands[free], _from, looseNow() ? 26 : 16, dt);
    chalkOff();
    body.tilt *= Math.exp(-12 * dt);
  }

  // While she rests she lets go with one hand, brushes it down her thigh for the chalk on her trousers, and flicks her wrist.
  // These are the seconds it all happens at, when she rests for 3 seconds.
  const LET_GO = 0.42, BRUSH = 0.95, FLICK = 1.32, HOLD = 2.1, BACK = 2.65;
  const clock = () => (me.state === "resting" ? (me.t / SETTINGS.powerSeconds) * 3 : -1);
  const looseNow = () => between(clock(), LET_GO, BRUSH - 0.08) * (1 - between(clock(), HOLD, BACK));
  const loose = (i) => (i === me.lead ? 0 : looseNow());
  const brushing = () => between(clock(), LET_GO + 0.15, BRUSH) * (1 - between(clock(), FLICK - 0.04, FLICK + 0.16));
  const stroke = () => clamp((clock() - BRUSH) / (FLICK - BRUSH), 0, 1);   // from the top of her thigh to near the knee
  const flick = () => { const t = clock() - FLICK - 0.1; return t > 0 ? Math.sin(t * 27) * Math.exp(-t * 3.2) : 0; };
  const _thigh = V(), _along = V(), _off = V(), _low = V();
  // The outside of the thigh of the far leg: a spot on it, the way to her knee, and the way out of it
  function findThigh() {
    const name = SIDES[1 - me.lead], hip = model.bones["thigh" + name].position, knee = model.bones["shin" + name].position;
    _along.subVectors(knee, hip).normalize();
    _off.set(me.away * 0.1, 0.45, 0.9);
    _off.addScaledVector(_along, -_off.dot(_along)).normalize();
    _thigh.lerpVectors(hip, knee, mix(0.38, 0.85, stroke()));
  }
  // Moves "out" from the hold out to the side to where the loose hand is now
  function looseHand(out) {
    const now = looseNow();
    if (!now) return;
    findThigh();
    const { p } = body.chest, f = flick(), b = stroke();
    // It comes down, touches in the first half of the stroke, and slides off. A little untidy
    const high = 13 + 20 * Math.pow(Math.abs(b * 2 - 0.9), 2.2);
    _thigh.addScaledVector(_off, high);
    _thigh.y += Math.sin(b * 7) * 1.5;
    _low.set(p.x + me.away * 43, p.y - 47 + f * 5, p.z + 36 + f * 3);   // low beside her, out from the wall
    _low.lerp(_thigh, brushing());
    out.lerp(_low, now);
    // On the way down and up her hand goes around her knee and her side
    out.z += Math.sin(now * Math.PI) * 14;
  }
  // The chalk comes off at the moment her palm touches
  function chalkOff() {
    if (me.touched || clock() < BRUSH + 0.15) return;
    findThigh();
    me.touched = true;
    puff(_low.copy(body.hands[1 - me.lead].p).addScaledVector(_along, 8).addScaledVector(_off, -3), 8, { size: 7.5, speed: 42, fall: 45, long: 0.42, opacity: 0.85 });
    sound.step();
  }
  // Her elbow goes out and back, past her back, never down into her legs
  const elbow = (out) => out.normalize().lerp(_mix.set(me.away * 0.55, 0.25, 1).normalize(), looseNow());
  // How the loose hand is turned: flat on her thigh with the palm turning a little, then loose from the wrist
  function hand(way, back) {
    const now = looseNow(), flat = brushing(), f = flick();
    way.y += f * 1.1 - 0.35 * now * (1 - flat);
    way.z += f * 0.9;
    if (flat) {
      findThigh();
      _low.copy(_along).addScaledVector(_off, -0.25).normalize();
      way.lerp(_low, flat * 0.75);
      _low.copy(_off).applyAxisAngle(_along, me.away * mix(-0.45, 0.55, stroke()));   // to get the fingertips and the thumb too
      back.lerp(_low, flat);
    }
    way.normalize();
  }

  // For the model, see drawClimberModel() in climber.js
  // Her chest is square to the wall where she is, and opens a little to the side of her feet
  const turn = () => settled() * (turnBetween(view.cam, game.at.a + (me.away * CHEST[0]) / R) - me.away * 0.16);
  const heave = () => breath() * 2.6;   // her shoulders go up and down with her breath
  // The camera goes to the middle between her hand and her far foot, so that you see all of her
  const middle = () => game.at.a + (me.state === "back" ? 0 : (me.away * 60) / R);
  // She looks at the holds, down at her hand while she brushes it, and up at the next hold
  function look() {
    const s = settled(), down = between(clock(), LET_GO, BRUSH - 0.1) * (1 - between(clock(), FLICK + 0.3, HOLD)), up = between(clock(), FLICK + 0.3, HOLD);
    const next = game.target ? clamp((body.chest.p.x - flat(game.target).x) * 0.011, -0.6, 0.6) : 0;
    return {
      y: mix(mix(-me.away * mix(0.1, 0.45, s), -me.away * 0.62, down), next, up),
      x: mix(mix(0.12, -0.5, down), 0.5, up),
      roll: me.away * 0.16 * down,
    };
  }
  const freeHolds = () => { const t = handOnWay(); return (t < 0.08 || t > 0.85) && looseNow() < 0.3; };
  // Which way each knee points: the high one up and out beside her, the far one up in a nearly straight leg
  // The high knee points to the wall. Pointing away from it, it would come out in front of her back when the wall bulges
  function knee(i, out) {
    if (i === me.lead) _mix.set(-me.away, 0.45, -0.35); else _mix.set(me.away * 0.1, 0.8, 0.6);
    out.normalize().lerp(_mix.normalize(), footOnWay(i));
  }
  // The high foot stands with the toes to the wall. The far one presses its sole against the hold, toes up
  function shoe(i, out) {
    if (i === me.lead) { _up.set(0, 1, 0.12).normalize(); _front.set(me.away * 0.5, 0, 0.8); }
    else { _up.set(-me.away * 0.9, 0.35, 0.25).normalize(); _front.set(-me.away * 0.1, -0.75, 0.6); }
    _front.addScaledVector(_up, -_front.dot(_up)).normalize();
    _shoe.setFromRotationMatrix(_turned.makeBasis(_side.crossVectors(_up, _front), _up, _front));
    out.slerp(_shoe, footOnWay(i));
  }

  // ---------- The button ----------

  const button = $("power");
  button.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); use(); });
  window.addEventListener("keydown", (e) => { if (e.code === "KeyQ" && !e.repeat) use(); });
  function draw() {
    if (me.hand) showGrown();
    button.hidden = !has();
    if (button.hidden) return;
    const resting = game.mode === "rest" || remote.on(), left = Math.ceil((1 - me.ready) * SETTINGS.powerEvery);
    // Full and gold when she can use it. It empties while she rests, and then fills up again.
    const full = !resting ? me.ready : remote.on() ? remote.left() : me.state === "resting" ? 1 - me.t / SETTINGS.powerSeconds : me.state === "reaching" ? 1 : 0;
    button.style.setProperty("--full", (full * 360).toFixed(1) + "deg");
    button.classList.toggle("ready", canUse());
    button.classList.toggle("active", resting);
    button.classList.toggle("empty", me.ready < 1 && !resting);
    const words = resting || me.ready >= 1 ? "" : String(left), count = button.querySelector("b");
    if (count.textContent !== words) count.textContent = words;
  }

  return { use, reset, update, pose, turn, middle, look, knee, shoe, hand, elbow, heave, loose, freeHolds, draw, has, state: me };
})();
