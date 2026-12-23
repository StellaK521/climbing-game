// The tutorial in the climbing gym. It comes with the first climb there, and from the Tutorial button on the start
// screen. From another map the button goes to the gym for one climb, and the next climb is on that map again. A card says what to do, one thing at a time, and the next step comes as soon as it is done.
// Until it is over she cannot fall: a miss is just another try, and time and strength never run out.

const tutorial = (() => {
  const key = (...letters) => letters.map((k) => `<kbd${k === "Space" ? ' class="wide"' : ""}>${k}</kbd>`).join("");
  // Each step: what the card says with keys, and on a touch screen
  const STEPS = [
    { id: "choose", keys: () => `The white ring is on your next hold. Press ${key("W")} to pick another one.`, touch: () => "The white ring is on your next hold. Tap another one with a dotted ring to pick it." },
    { id: "aim", keys: () => `Keep ${key("Space")} pressed and a line swings across the hold. Let go when the ring turns green.`, touch: () => "Keep the round button pressed and a line swings across the hold. Let go when the ring turns green." },
    { id: "again", keys: () => `You're on the wall! Now grab ${left()}. ${key("W", "A", "S", "D")} pick a hold in any direction.`, touch: () => `You're on the wall! Now grab ${left()} the same way.` },
    { id: "time", keys: () => "The ring around your hands is your time on this hold. Grab the next one before it is empty, or you fall.", touch: null },
    { id: "strength", keys: () => "Every move uses strength, and without any you fall. Climb up to the grey ledge to rest.", touch: null },
    { id: "rest", keys: () => `Your strength comes back here. Walk with ${key("A", "D")}. Don't stay too long, or a dragon takes you!`, touch: () => "Your strength comes back here. Walk with the arrows. Don't stay too long, or a dragon takes you!" },
    { id: "dyno", keys: () => "Orange is too far to reach, so you jump: a dyno! The line is faster and it uses more strength. Let go on green.", touch: null },
    { id: "end", keys: () => "You can climb! From now on you fall if you miss, so see how high you get.", touch: null },
  ];
  const LEDGE = 16;      // how high the first ledge is, in metres: lower than usual, so it is soon there
  const END_SECONDS = 7;
  let step = 0, grabbed = 0, walked = 0, rested = 0, oops = "", oopsTime = 0, endTime = 0, shown = "", wanted = false;
  let away = null;   // the map to go back to, while the tutorial has taken her to the gym
  const now = () => STEPS[step].id, left = () => (grabbed ? "one more hold" : "two more holds");

  const me = {
    on: false, LEDGE,
    // Called for every new climb, before the wall is planned
    prepare() {
      if (!wanted) me.leave();
      me.on = onGym() && !race.on && !party.on && (wanted || !save.gymTutorial);
      wanted = false;
      step = grabbed = walked = rested = oopsTime = endTime = 0;
      $("tutor").hidden = true;
    },
    // From the button on the start screen
    again() {
      wanted = true;
      if (!onGym()) {
        away = map.id;
        useMap("gym");
      }
      newGame();
      readyToClimb();
    },
    // Back to the map she came from. The new climb there is up to who calls this
    leave() {
      if (away && onGym()) useMap(away);
      away = null;
    },
    visiting: () => away !== null,
    stop() {
      me.on = false;
      save.gymTutorial = true;
      storeSave();
      game.holdLeft = 1;
    },
    skip() {
      me.stop();
      endTime = 0;
      if (!away) { suggestTarget(); return; }
      newGame();   // on her own map
      dressClimber();
      game.mode = "title";
      showScreen("title");
    },

    // ---------- What the player does ----------

    chose() {
      if (me.on && now() === "choose") go("aim");
    },
    missed(aim) {
      oops = aim.lastOn > 0 ? "Just too late! Let go while it is green." : "Not yet! Wait until the ring is green.";
      oopsTime = 3.5;
      sound.no();
    },
    early() {
      if (!me.on) return;
      oops = hint("Keep Space pressed until the ring is green.", "Keep it pressed until the ring is green.");
      oopsTime = 3.5;
    },
    // A tap on something she cannot pick
    nothing() {
      if (!me.on || now() === "dyno") return;
      oops = "Tap a hold with a dotted ring around it.";
      oopsTime = 3.5;
    },
    // She got to a hold or a ledge
    landed(dyno) {
      if (!me.on) return;
      oopsTime = 0;
      const { at } = game;
      if (now() === "dyno") { if (dyno) finish(); return; }
      if (at.kind === "platform") go("rest");
      else if (step < 2) go("again");
      else if (now() === "again" && ++grabbed === 2) go("time");
      else if (now() === "time") go("strength");
      else if (now() === "rest") go("dyno");
      if (now() === "strength" && !wayToLedge()) go("dyno");
    },
    // The next hold is on the way to the ledge, and in the dyno step it is one that needs a dyno
    suggest() {
      if (!me.on) return;
      if (now() === "strength") game.target = wayToLedge() || game.target;
      if (now() !== "dyno") return;
      // Rather a low one that is not behind the card
      const card = $("tutor").getBoundingClientRect(), k = H / window.innerHeight;
      const free = (p) => { const s = spotOf(p); return s.x > card.right * k + 25 || s.y > card.bottom * k + 70; };
      const far = holdsTowards(0, -1, 1.25).map((o) => o.p).filter((p) => p.kind !== "platform" && isDyno(game.at, p)).sort((p, q) => p.h - q.h);
      if (far.length) game.target = far.find((p) => free(p) && !isSmall(p)) || far.find(free) || far[0];
    },
    // Before the dyno step only the holds that are easy to reach can be picked, unless there are none
    easy(list) {
      if (!me.on || now() === "dyno") return list;
      const near = list.filter((p) => !isDyno(game.at, p));
      return near.length ? near : list;
    },

    // ---------- Every frame ----------

    // The line is slower while she learns
    slower: () => (!me.on ? 1 : now() === "dyno" ? 0.7 : 0.55),
    update(dt) {
      oopsTime -= dt;
      endTime -= dt;
      if (!me.on) return;
      game.strength = Math.max(game.strength, maxStrength() * 0.3);
      game.holdLeft = Math.max(game.holdLeft, now() === "time" ? 0.12 : 0.34);
      if (game.at.deck) game.at.deck.time = 0;   // no dragon yet
      if (now() === "choose" && tutorial.easy(reachable(game.at)).length < 2) go("aim");   // nothing else to pick
      if (now() === "rest" && game.mode === "platform") {
        walked += Math.abs(game.walk.moved) * R;
        rested += dt;
        if ((walked > 70 && !game.walk.dir) || rested > 14) go("dyno");
      }
    },
    draw() {
      const box = $("tutor"), show = (me.on || endTime > 0) && !game.over;
      box.hidden = !show;
      const bar = $("strength"), grab = $("grab");
      bar.classList.toggle("look", me.on && show && (now() === "strength" || now() === "rest"));
      grab.classList.toggle("look", me.on && show && now() === "aim" && !game.aim);
      if (!show) return;
      const { keys, touch: tap } = STEPS[step], text = touch.on && tap ? tap() : keys(), wrong = oopsTime > 0 ? oops : "", all = text + wrong + me.on;
      if (all !== shown) {
        shown = all;
        box.classList.toggle("wrong", Boolean(wrong));
        box.querySelector("p").innerHTML = text;
        box.querySelector("em").textContent = wrong;
        box.querySelector("button").hidden = !me.on;
        [...box.querySelectorAll("i")].forEach((dot, i) => dot.classList.toggle("on", i <= step));
      }
      if (me.on && game.target && !game.aim && canMove() && ["choose", "aim", "dyno"].includes(now())) arrow();
    },
  };

  function go(id) {
    step = STEPS.findIndex((s) => s.id === id);
    oopsTime = 0;
    if (id !== "aim") sound.choose();
    if (id === "dyno") suggestTarget();
  }
  // The first hold of the shortest way to a ledge, without any dynos
  function wayToLedge() {
    const from = new Map([[game.at, null]]), line = [game.at], near = tree.points.filter((p) => Math.abs(p.h - game.at.h) < 1200);
    for (const p of line) {
      for (const q of near) {
        if (from.has(q) || Math.abs(q.h - p.h) > 200 || isDyno(p, q) || !canReach(p, q)) continue;
        from.set(q, p);
        line.push(q);
        if (q.kind !== "platform") continue;
        let first = q;
        while (from.get(first) !== game.at) first = from.get(first);
        return first;
      }
    }
    return null;
  }
  function finish() {
    go("end");
    endTime = END_SECONDS;
    me.stop();
  }
  // An arrow that bounces above the hold
  function arrow() {
    const s = spotOf(game.target), y = s.y - game.target.r * unitSize() - (isDyno(game.at, game.target) ? 46 : 16) - Math.abs(Math.sin(view.time * 4)) * 10;
    ctx.beginPath();
    for (const [dx, dy] of [[0, 0], [-17, -20], [-7, -20], [-7, -42], [7, -42], [7, -20], [17, -20]]) ctx.lineTo(s.x + dx, y + dy);
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#3a2317";
    ctx.stroke();
    ctx.fillStyle = "#ffc93c";
    ctx.fill();
  }

  $("tutor").querySelector("div").innerHTML = STEPS.slice(0, -1).map(() => "<i></i>").join("");
  $("skip-tutorial").onclick = (e) => { e.currentTarget.blur(); me.skip(); };
  $("open-tutorial").onclick = (e) => { e.currentTarget.blur(); me.again(); };
  return me;
})();
