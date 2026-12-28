// Playing on a phone or a tablet: the arrows, the big button, and picking a hold by tapping it.
// They do the same as the keys, so all the rules stay in game.js. With a keyboard none of this shows.

const touch = {
  pressed: false,   // is there a finger on the big button?
  // Phones and tablets have it from the start. On a laptop with a touch screen it comes with
  // the first touch, and goes away when a key is pressed.
  on: window.matchMedia("(pointer: coarse)").matches,
  use(on) {
    touch.on = on;
    document.documentElement.classList.toggle("touch", on);
  },
};
touch.use(touch.on);

// Some hints name a key. On a touch screen they say something else.
const hint = (withKeys, withTouch) => (touch.on ? withTouch : withKeys);

window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && !touch.on) { touch.use(true); resize(); } }, true);
window.addEventListener("keydown", () => { if (touch.on && window.matchMedia("(pointer: fine)").matches) { touch.use(false); resize(); } });
window.addEventListener("touchend", () => sound.start());   // iPhones only allow sound when the finger comes up
window.addEventListener("contextmenu", (e) => { if (touch.on) e.preventDefault(); });   // no menu after a long press
// Safari on iPhones can take quick taps for a double tap, or two thumbs for a pinch, and zoom in. It ignores the limit in index.html,
// so while she climbs the game keeps those touches for itself. A page that is zoomed in already is left alone, so that it can go back.
// Only for what works on pointerdown: this stops clicks.
{
  const keep = (e) => { if (e.cancelable && document.body.classList.contains("on-play") && !(window.visualViewport && visualViewport.scale > 1.02)) e.preventDefault(); };
  for (const id of ["pad", "grab", "open-chest", "game"]) $(id).addEventListener("touchend", keep, { passive: false });
  document.addEventListener("gesturestart", keep, { passive: false });
}

// ---------- The arrows ----------
// Left and right are there to walk on a platform, up and down to climb a ladder or a crack, and down to step down onto a platform. Everywhere else you tap the holds.
// A thumb can slide from one arrow to the next without coming up.
touch.onLadder = () => game.mode !== "platform" && (game.at.kind === "rung" && (!game.move || game.move.to.kind === "rung") || onCrack()) && Boolean(game.at.up || game.at.down);
touch.overFloor = () => Boolean(floorToStandOn()) && canMove();   // down is there to step down onto a platform
touch.arrows = () => game.mode === "platform" || touch.onLadder() || touch.overFloor();
{
  const pad = $("pad");
  let finger = null, key = null;
  const press = (next) => {
    if (next === key) return;
    if (key) held.delete(key);
    key = next;
    for (const b of pad.children) b.classList.toggle("down", b.dataset.key === key);
    if (!key) return;
    held.add(key);
    pickTarget(true);
  };
  const follow = (e) => {
    const box = pad.getBoundingClientRect(), x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    const ladder = touch.onLadder() || touch.overFloor(), along = ladder ? y : x;
    if (Math.abs(along) < 12) return;   // the middle is no direction
    press(ladder ? (y > 0 ? "KeyS" : "KeyW") : x > 0 ? "KeyD" : "KeyA");
  };
  pad.addEventListener("pointerdown", (e) => {
    if (finger !== null) return;
    finger = e.pointerId;
    pad.setPointerCapture(finger);
    follow(e);
  });
  pad.addEventListener("pointermove", (e) => { if (e.pointerId === finger) follow(e); });
  touch.letGo = () => { finger = null; press(null); };
  for (const type of ["pointerup", "pointercancel"]) pad.addEventListener(type, (e) => { if (e.pointerId === finger) touch.letGo(); });
}

// ---------- The big button (Space) and the button for chests (E) ----------
{
  const grab = $("grab");
  let finger = null, x = 0, y = 0, fromX = 0, fromY = 0, waits = false;   // waits: pressed, but she was not ready to aim yet
  const follow = (e) => { x = e.clientX; y = e.clientY; };
  grab.addEventListener("pointermove", (e) => { if (e.pointerId === finger) follow(e); });

  // While the button is pressed, sliding the thumb moves the end of the line. It starts at her hand, and goes as far on the screen as the thumb does
  touch.startSteering = () => {
    waits = false;
    return touch.pressed && SETTINGS.steer ? { fromX, fromY, x: 0, h: 0, out: 0, perPixel: 0, stick: touch.stick(), pushed: false } : null;
  };
  // d: how far the hold is, (ux, uh): which way
  touch.moveSteer = (steer, d, ux, uh, dt) => {
    if (steer.stick) {   // the line goes to the hold by itself, and back to her hand when the joystick is in the middle again
      const out = steer.pushed ? d : 0, glide = 1 - Math.exp(-13 * dt);
      steer.x += (ux * out - steer.x) * glide;
      steer.h += (uh * out - steer.h) * glide;
      return;
    }
    if (!steer.perPixel) {
      // The button is in a corner. When there is no room for the whole way, it goes faster than the thumb
      const across = (ux > 0 ? window.innerWidth - x : x) / Math.max(0.01, Math.abs(ux)), upright = (uh > 0 ? y : window.innerHeight - y) / Math.max(0.01, Math.abs(uh));
      const room = Math.min(across, upright) - 14, same = d * unitSize() * window.innerHeight / H;
      steer.perPixel = d / clamp(Math.max(same, 60), 34, Math.max(34, room));
    }
    let toX = (x - steer.fromX) * steer.perPixel, toH = (steer.fromY - y) * steer.perPixel;
    const far = Math.hypot(toX, toH), most = d * 1.3;   // her arm is only so long
    if (far > most) { toX *= most / far; toH *= most / far; }
    const quick = 1 - Math.exp(-24 * dt);   // takes the shaking out of the thumb
    steer.x += (toX - steer.x) * quick;
    steer.h += (toH - steer.h) * quick;
  };

  // The round button as a joystick: the hold that is most in the direction of the thumb is the target.
  // If there is another one behind it, pushing past the edge of the button picks that one.
  const LEAST = 14, WIDEST = 0.8, SAME_WAY = 0.14;   // pixels, and angles
  touch.stick = () => touch.pressed && SETTINGS.steer === "stick";
  touch.anyHold = () => (game.at.over ? null : holdsTowards(0, -1, 4)[0]?.p || null);
  touch.point = (steer) => {
    if (!steer.stick) return;
    const dx = x - steer.fromX, dy = y - steer.fromY, push = Math.hypot(dx, dy);
    steer.pushed = push > LEAST;
    if (!steer.pushed) return;
    const all = holdsTowards(dx, dy, WIDEST).filter((o, i, list) => !o.p.crack || list.findIndex((q) => q.p.crack === o.p.crack) === i);   // each crack only once
    if (!all.length) { steer.pushed = false; return; }
    for (const o of all) if (o.p === game.target) o.turn -= 0.08;   // a shaking thumb does not go to and fro between two
    const least = Math.min(...all.map((o) => o.turn)), row = all.filter((o) => o.turn < least + SAME_WAY).sort((a, b) => a.far - b.far);
    const room = Math.min(dx > 0 ? (window.innerWidth - steer.fromX) / (dx / push) : dx < 0 ? steer.fromX / (-dx / push) : Infinity, dy > 0 ? (window.innerHeight - steer.fromY) / (dy / push) : Infinity);
    const edge = clamp(room - 12, 50, 92) + (row[1] && row[1].p === game.target ? -8 : 0);
    const { p } = row[push > edge && row[1] ? 1 : 0];
    if (p === game.target) return;
    game.target = p;
    game.lastDirection = "";
    aimAtTarget();
    sound.choose();
  };
  // Pressed while she was still on her way: she aims as soon as she holds on
  touch.waiting = () => { if (waits && touch.stick() && !game.aim && game.mode === "hold" && canMove() && !duel) pressSpace(); };
  // The light spot on the button goes along with the thumb
  touch.drawThumb = () => {
    const { steer } = game.aim || {}, dx = steer ? x - steer.fromX : 0, dy = steer ? y - steer.fromY : 0, short = Math.min(1, 45 / (Math.hypot(dx, dy) || 1));
    grab.style.setProperty("--thumb", `${Math.round(dx * short)}px ${Math.round(dy * short)}px`);
  };

  grab.addEventListener("pointerdown", (e) => {
    if (finger !== null) return;
    follow(e);
    fromX = x;
    fromY = y;
    waits = !["title", "platform"].includes(game.mode) && !game.over;
    finger = e.pointerId;
    grab.setPointerCapture(finger);
    touch.pressed = true;
    pressSpace();
  });
  const up = (e) => {
    if (e.pointerId !== finger) return;
    finger = null;
    touch.pressed = false;   // the line stays where it was in the last picture, because that is what you saw
    // When the phone takes the finger away, for a call or a swipe, she does not jump
    if (e.type === "pointercancel") { game.aim = null; game.walk.aimNext = false; } else releaseSpace();
  };
  grab.addEventListener("pointerup", up);
  grab.addEventListener("pointercancel", up);
  $("open-chest").addEventListener("pointerdown", () => openChest());
  window.addEventListener("blur", () => { finger = null; touch.pressed = false; touch.letGo(); });
}

// ---------- Tapping a hold picks it ----------

$("game").addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch" || SETTINGS.steer === "stick" || !canMove() || game.aim || game.opening || game.bounce || (duel && duel.result !== "won")) return;
  const box = canvas.getBoundingClientRect(), x = ((e.clientX - box.left) / box.width) * W, y = ((e.clientY - box.top) / box.height) * H;
  const finger = (26 / box.height) * H;   // a fingertip is less exact than a mouse
  let best = null, least = Infinity;
  for (const p of tutorial.easy(reachable(game.at))) {
    const s = spotOf(p), off = Math.hypot(s.x - x, s.y - y) - p.r * unitSize();
    if (off < finger && off < least) { least = off; best = p; }
  }
  if (!best) { tutorial.nothing(); return; }
  game.target = best;
  game.lastDirection = "";
  sound.choose();
  tutorial.chose();
});

// ---------- Swiping up mantles ----------

// Once she is on her way to the edge of something that juts out, or hangs from it, a swipe up anywhere on the screen
// takes her over it. She always waits for it: see waitsForSwipe() in juts.js. Onto a platform she climbs by herself.
touch.swiped = null;   // the edge that the swipe was for
touch.lip = () => {
  const { move } = game, p = move ? move.caught && move.to : game.at;
  return p && p.over && !game.aim && !game.over && ["hold", "reach", "dyno"].includes(game.mode) ? p : null;
};
{
  const LONG = 40;   // how far the finger has to go up
  const from = new Map();   // for every finger: where the swipe would start
  const start = (e) => from.set(e.pointerId, { x: e.clientX, y: e.clientY });
  window.addEventListener("pointerdown", start, true);
  window.addEventListener("pointermove", (e) => {
    const s = from.get(e.pointerId);
    if (!s) return;
    const lip = touch.on && touch.lip(), up = s.y - e.clientY;
    if (!lip || up < 0) start(e);   // moving while she aims does not count, and neither does the way down before a swipe
    else if (up > LONG && up > Math.abs(e.clientX - s.x)) touch.swiped = lip;
  }, true);
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, (e) => from.delete(e.pointerId), true);
}

// ---------- How the buttons look, every frame ----------

touch.draw = () => {
  if (!touch.on) return;
  touch.waiting();
  const grab = $("grab"), chest = chestHere(), goat = duel && !duel.result, jump = chest && chest.trampoline;
  const pad = $("pad"), away = !touch.arrows();
  if (away && !pad.classList.contains("away")) touch.letGo();   // a thumb still on them no longer counts
  pad.classList.toggle("away", away);
  pad.classList.toggle("ladder", touch.onLadder() || touch.overFloor());
  pad.classList.toggle("only-down", !touch.onLadder() && touch.overFloor());
  grab.classList.toggle("down", touch.pressed);
  touch.drawThumb();
  grab.classList.toggle("green", Boolean(game.aim && game.aim.on));
  grab.classList.toggle("idle", !goat && !jump && !game.aim && !game.target);
  $("open-chest").hidden = !summit.waiting() && (!chest || Boolean(jump));
};
