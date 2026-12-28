// The tutorial in the climbing gym. New players start in it, right after they chose their climber. It also comes with the first climb there, and from the Tutorial button on the start
// screen. From another map the button goes to the gym for one climb, and the next climb is on that map again. A card says what to do, one thing at a time, and the next step comes as soon as it is done.
// Until it is over she cannot fall: a miss is just another try, and time and strength never run out.

const tutorial = (() => {
  const key = (...letters) => letters.map((k) => `<kbd${k === "Space" ? ' class="wide"' : ""}>${k}</kbd>`).join("");
  // Each step: what the card says with keys, and on a touch screen
  const STEPS = [
    { id: "choose", keys: () => `You can't fall here, so take your time. The white ring is your next hold. Press ${key("W")} to pick another one.`, touch: () => `You can't fall here, so take your time. The white ring is your next hold. ${SETTINGS.steer === "stick" ? "Push the round button towards another one to pick that instead." : "Tap one with a dotted ring to pick that instead."}` },
    { id: "aim", keys: () => `Press ${key("Space")} and keep it pressed. A line swings over the hold. When it turns green, let go!`, touch: () => (SETTINGS.steer === "stick" ? "Push the round button towards the hold and keep it there. The line goes to it and swings. When it turns green, let go!" : SETTINGS.steer ? "Press the round button, keep it pressed and slide your thumb to move the little circle to the hold. It sways. When it turns green, let go!" : "Press the round button and keep it pressed. A line swings over the hold. When it turns green, let go!") },
    { id: "again", keys: () => `You did it! Now grab ${left()} the same way. ${key("W", "A", "S", "D")} pick a hold in any direction.`, touch: () => `You did it! Now grab ${left()} the same way.` },
    { id: "time", keys: () => "The ring around your hand is your time on a hold. In a real climb you fall when it is empty. Grab the next hold.", touch: null },
    { id: "strength", keys: () => "Every move uses strength, the bar at the top. Climb up to the grey ledge to rest. The white ring shows the way.", touch: null },
    { id: "rest", keys: () => `Your strength comes back here. Walk with ${key("A", "D")}. Don't stay too long, or a dragon takes you!`, touch: () => "Your strength comes back here. Walk with the arrows. Don't stay too long, or a dragon takes you!" },
    { id: "dyno", keys: () => "Orange is too far to reach, so you jump: a dyno! It works the same way: keep it pressed, and let go on green.", touch: () => `Orange is too far to reach, so you jump: a dyno! It works the same way: ${SETTINGS.steer === "stick" ? "push towards the hold" : SETTINGS.steer ? "slide the circle to the hold" : "keep it pressed"}, and let go on green.` },
    { id: "end", keys: () => "You can climb! Now the line is faster, and a miss takes you back to the last platform. Press Exit when you are done. You can find this tutorial again in the settings.", touch: null },
  ];
  // The wall up to the first ledge, with the same numbers as GYM_LEVELS in gym-levels.js: only big holds, close to each
  // other, and the ledge is soon there. Above it is the easy wall
  const WALL = { rest: [13, 13], ledges: 4, long: [210, 300], good: [1, 1], step: [38, 52], apart: [56, 64], dynos: 0 };
  const END_SECONDS = 10;
  let step = 0, misses = 0, grabbed = 0, walked = 0, rested = 0, oops = "", oopsTime = 0, endTime = 0, shown = "", wanted = false;
  let tell = false;   // on the start screen, say where the tutorial is from now on
  let away = null;   // the map to go back to, while the tutorial has taken her to the gym
  const now = () => STEPS[step].id, left = () => (grabbed ? "one more hold" : "two more holds");

  const me = {
    on: false, WALL,
    // Called for every new climb, before the wall is planned
    prepare() {
      if (!wanted) me.leave();
      me.on = onGym() && !race.on && !party.on && (wanted || !save.gymTutorial);
      wanted = false;
      step = misses = grabbed = walked = rested = oopsTime = endTime = 0;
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
    stop() {
      me.on = false;
      if (!save.gymTutorial) tell = true;
      save.gymTutorial = true;
      storeSave();
      game.holdLeft = 1;
    },
    skip() {
      me.stop();
      endTime = 0;
      if (!away) { suggestTarget(); return; }
      toTitle();   // on her own map
    },

    // The note under the cog, the first time she is back on the start screen. It goes away with the next tap or key
    drawNote(onTitle) {
      $("find-tutorial").hidden = !(tell && onTitle);
      $("cog").classList.toggle("look", tell && onTitle);
    },

    // ---------- What the player does ----------

    chose() {
      if (me.on && now() === "choose") go("aim");
    },
    missed(aim) {
      misses++;
      oops = aim.lastOn > 0 ? "Just too late! Let go as soon as it is green. The line is slower now." : aim.steer && !aim.steer.stick ? "Slide the circle to the hold first, and let go when it is green." : "Too early! Wait until it says LET GO.";
      oopsTime = 3.5;
      sound.no();
    },
    early() {
      if (!me.on) return;
      oops = hint("Too early! Keep Space pressed until it says LET GO.", SETTINGS.steer === "stick" ? "Keep pushing the round button towards the hold until it says LET GO." : SETTINGS.steer ? "Keep it pressed, slide your thumb to move the circle, and let go when it is green." : "Too early! Keep it pressed until it says LET GO.");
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
      oopsTime = misses = 0;
      const { at } = game;
      if (now() === "dyno") { if (dyno) finish(); return; }
      if (at.kind === "platform") go("rest");
      else if (step < 2) go("again");
      else if (now() === "again" && ++grabbed === 2) go("time");
      else if (now() === "time") go("strength");
      else if (now() === "rest") go("dyno");
      if (now() === "strength" && !wayToLedge()) go("dyno");
    },
    // The next hold is always on the way to the ledge, and in the dyno step it is one that needs a dyno
    suggest() {
      if (!me.on) return;
      if (step < STEPS.findIndex((s) => s.id === "rest")) game.target = wayToLedge() || game.target;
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

    // The line is slower while she learns, stays longer where it is green, and gets slower still after every miss
    slower: (green) => (me.on ? 0.45 * (green ? 0.35 : 1) * Math.max(0.5, 0.8 ** misses) : 1),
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
      if (me.on && game.aim && game.target) say(game.aim.on ? "LET GO!" : game.aim.steer?.stick ? (game.aim.steer.pushed ? "KEEP HOLDING" : "PUSH TOWARDS THIS") : game.aim.steer ? "SLIDE THE CIRCLE HERE" : "KEEP HOLDING", game.aim.on ? "#7dff5a" : "#fffbe6");
    },
  };

  function go(id) {
    step = STEPS.findIndex((s) => s.id === id);
    oopsTime = 0;
    if (id !== "aim") sound.choose();
    if (id === "dyno") suggestTarget();
  }
  // The first hold of the shortest way to a ledge, without any dynos. Rather with short moves, because the line swings less then
  const wayToLedge = () => findWay(76) || findWay(SETTINGS.reachDistance);
  function findWay(most) {
    const from = new Map([[game.at, null]]), line = [game.at], near = tree.points.filter((p) => Math.abs(p.h - game.at.h) < 1200);
    for (const p of line) {
      for (const q of near) {
        if (from.has(q) || Math.abs(q.h - p.h) > 200 || moveDistance(p, q) > most || isDyno(p, q) || !canReach(p, q)) continue;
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
  // What to do with the button, in big letters above the hold
  function say(words, colour) {
    const s = spotOf(game.target);
    ctx.font = "900 34px 'Roboto Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 8;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#3a2317";
    const half = ctx.measureText(words).width / 2 + 8, x = clamp(s.x, half, W - half), y = s.y - game.target.r * unitSize() - 22;
    ctx.strokeText(words, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(words, x, y);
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
  const noteSeen = () => {
    if ($("find-tutorial").hidden) return;
    tell = false;
    me.drawNote(false);
  };
  addEventListener("pointerdown", noteSeen);
  addEventListener("keydown", noteSeen);
  $("skip-tutorial").onclick = (e) => { e.currentTarget.blur(); me.skip(); };
  for (const b of document.querySelectorAll("[data-tutorial]")) b.onclick = (e) => { e.currentTarget.blur(); me.again(); };
  return me;
})();
