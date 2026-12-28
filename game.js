// The rules: keys, aiming, walking, strength, coins, and what is on the screen.

const canvas = $("game");
const ctx = canvas.getContext("2d");

// The size of the drawing area for rings and the aim line. H stays the same and W follows the window.
const H = 854;
let W = 480;

const game = {
  // title, platform, hold, reach, mantle (climbing onto a platform) and stepdown (down onto one, see mantle.js), press (mantling over something that juts out, see juts.js), dyno, fall, chute (down with a parachute), swept, won
  mode: "title",
  shopping: false, spinView: 0,
  turn: 0,   // how far she was turned around in the shop, by dragging
  over: false, overTime: 0,
  at: null,        // where the climber is
  prev: null,      // the hold before that
  target: null,    // the hold she will go for next
  aim: null,       // the aim line, while Space is held
  move: null,      // the move being made
  hand: 1,         // the hand holding on: 0 is left, 1 is right
  strength: 100,
  warmth: 100,      // on the snowy mountain, see campfire.js
  tired: 0,         // metres climbed since the last rest
  holdLeft: 1,     // part of the time on this hold that is left, 1 to 0
  swing: 0, speed: 1, earned: 0, diamonds: 0, moves: 0,
};

// Diamonds are beside the coins on the start screen, for who has any, always in the shop, and in a climb once she has found one
function drawDiamonds() {
  $("diamonds").hidden = !save.diamonds && !game.shopping;
  $("diamonds").classList.toggle("found", game.diamonds > 0);
  $("diamonds").lastElementChild.textContent = save.diamonds;
}
function showScreen(name) {
  showSettings(false);
  document.body.className = "ready on-" + name + (onSnow() ? " snowy" : onGym() ? " in-gym" : "") + (race.on ? " in-race" : "");
  $("purse").lastElementChild.textContent = save.coins;
  drawDiamonds();
  drawSign(onSnow() && missingWarm().length ? "Dress warm! Glowing coins ×3" : map.words);
  const most = save.bests[gymLevels.bestId(save.gymLevel)];
  $("best").textContent = most ? `Best climb: ${most}m` : "";
  gymLevels.draw();
  drawFirst();
  tutorial.drawNote(name === "title");
  if (name === "title") leaderboard.tell();
}
// New players without an account: their first climb is the tutorial, and the start screen itself has a button for it
const isNew = () => justStarted() && !online.loggedIn();
function drawFirst() { $("first").hidden = !isNew(); }

// The signs in the shop room and the snack bar still use the old round letters. No button does, so fetch them here
if (document.fonts) document.fonts.load("40px 'Lilita One'").catch(() => {});

// The words on the plank under the name. Longer ones are smaller, so that they always fit
function drawSign(words) {
  const sign = $("sign"), text = sign.querySelector("text");
  sign.setAttribute("aria-label", words);
  text.firstChild.textContent = words;
  text.style.fontSize = Math.min(52, 1500 / words.length) + "px";
}

function newGame(seed = Math.floor(Math.random() * 1e9)) {
  quake.stop();
  shark.stop();
  tutorial.prepare();
  gymLevels.prepare();
  leopard.stop();
  iceBlock.clear();
  buildTree(seed);
  growTree(SETTINGS.startMetres * PX + 2000);
  let start = tree.points.find((p) => p.ground);
  for (const p of tree.points) {
    if (p.kind === "platform" && !p.top && p.side !== undefined && p.h <= SETTINGS.startMetres * PX) start = p;
  }
  start = { ...start };   // she can walk away from where she started
  Object.assign(game, {
    walk: { dir: 0, last: 1, speed: 0, moved: 0, look: 0, aimNext: false },
    mode: "platform", shopping: false, over: false, overTime: 0, at: start, prev: null, target: null, aim: null, move: null,
    hand: 1, strength: maxStrength(), warmth: 100, tired: 0, holdLeft: 1, swing: 0, speed: 1, highest: start.h, startH: start.h, rested: null,
    dragon: null, landed: false, landTime: 0, scored: false, skip: 0, reason: "", lastDirection: "", earned: 0, diamonds: 0, moves: 0, clock: 0, heart: 0, fallTurn: 1,
  });
  clearBoosts();
  superPower.reset();
  remote.reset();
  newRace();
  view.cam = start.camA;
  view.h = start.h + STAND - 20;
  cam.ready = false;
  placeClimber(start);
}

// Back to the start screen, with a new tree behind it
function toTitle() {
  newGame();
  dressClimber();
  game.mode = "title";
  showScreen("title");
}

function startClimb() {
  if (party.on) { party.again(); return; }   // in a party everyone starts together: see party.js
  sound.start();
  if (tutorial.on || (isNew() && !race.on)) { tutorial.again(); return; }   // R starts it over
  tutorial.leave();
  if (onSnow() && missingWarm().length) { askForWarm(); return; }   // see shop.js
  const fromTitle = game.mode === "title";
  if (!fromTitle || game.shopping) { if (game.shopping) closeShop(); newGame(); }
  readyToClimb();
}
function readyToClimb() {
  dressClimber();
  leaderboard.start();
  game.mode = "platform";
  game.shopping = false;
  game.strength = maxStrength();
  view.h = game.at.h + STAND - 20;
  for (const id of ["help", "touch-help"]) $(id).classList.toggle("gone", tutorial.on);
  $("shade").className = "";
  $("cloud").classList.remove("show");
  ragdoll.on = false;
  showScreen("play");
  suggestTarget();
  if (map.threes) say("The big glowing coins are worth 3!");
}

let toastTimer = 0;
function say(words) {
  if (tutorial.on) return;   // its card says enough
  $("toast").textContent = words;
  $("toast").classList.add("show");
  toastTimer = 1.3;
}

const heightMetres = () => Math.floor(game.highest / PX);

// ---------- Keys ----------

const DIRECTIONS = {
  KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
};
const held = new Set();

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") showSettings(false);
  if (e.code in DIRECTIONS || e.code === "Space") e.preventDefault();
  if (e.repeat) return;
  sound.start();
  if (e.code in DIRECTIONS && document.body.classList.contains("on-choose")) {
    chooseWho(save.who === "girl" ? "boy" : "girl");
  } else if (e.code in DIRECTIONS) {
    held.add(e.code);
    pickTarget(true);
  } else if (e.code === "Space") {
    pressSpace();
  } else if (e.code === "KeyE") openChest();
  else if (e.code === "KeyM") toggleMute();
  else if (e.code === "KeyR" && game.mode !== "title") startClimb();
  else if (e.code === "Escape" && game.shopping) closeShop();
  else if (e.code === "Escape" && !$("exit-gym").hidden) gymLevels.exit();
});
window.addEventListener("keyup", (e) => {
  held.delete(e.code);
  if (e.code === "Space") { e.preventDefault(); releaseSpace(); }
});
window.addEventListener("blur", () => { held.clear(); game.aim = null; });
// Inside another page, keys only arrive after a click
window.addEventListener("pointerdown", () => { window.focus(); sound.start(); });
$("play").onclick = $("again").onclick = () => { document.activeElement.blur(); installing.before(startClimb); };   // see install.js

// Two switches: sound effects, and background noise. M turns both on or off.
function setSounds(effects, background) {
  Object.assign(save.sounds, { effects, background });
  storeSave();
  sound.mute();
  drawMute();
}
const toggleMute = () => { const on = !save.sounds.effects && !save.sounds.background; setSounds(on, on); };
function drawMute() {
  for (const b of $("settings").querySelectorAll("[data-sound]")) b.setAttribute("aria-checked", save.sounds[b.dataset.sound]);
}
function showSettings(open) {
  $("settings").classList.toggle("show", open);
  $("cog").setAttribute("aria-expanded", open);
}
$("cog").onclick = () => { showSettings(!$("settings").classList.contains("show")); document.activeElement.blur(); };
for (const b of $("settings").querySelectorAll("[data-sound]")) {
  b.onclick = () => {
    const now = { ...save.sounds, [b.dataset.sound]: !save.sounds[b.dataset.sound] };
    setSounds(now.effects, now.background);
    b.blur();
  };
}
$("more").addEventListener("click", (e) => { if (e.target.closest("button")) showSettings(false); });   // they open something of their own
window.addEventListener("pointerdown", (e) => { if (!e.target.closest || !e.target.closest("#settings, #cog")) showSettings(false); });

const canMove = () => !game.over && !iceBlock.on && !lasso.holds() && !(race.wait > 0) && (game.mode === "platform" || game.mode === "hold");

// Holds in a direction, best first
function holdsTowards(dx, dy, widest) {
  const wanted = Math.atan2(dy, dx);
  const from = flat(moveOrigin(game.at), game.at.camA, game.at.h);
  return tutorial.easy(reachable(game.at)).map((p) => {
    const s = flat(p, game.at.camA, game.at.h);
    let turn = Math.abs(Math.atan2(from.h - s.h, s.x - from.x) - wanted);
    if (turn > Math.PI) turn = Math.PI * 2 - turn;
    const hard = isSmall(p) && isDyno(game.at, p) ? 1.5 : 1;   // dynos to small holds come after the easier moves
    const far = Math.hypot(s.x - from.x, s.h - from.h) * hard;
    return { p, turn, far, cost: far * (1 + turn * 1.3) };
  }).filter((o) => o.turn < widest).sort((a, b) => a.cost - b.cost);
}

// Picks a hold in the direction of the held keys.
// Pressing the same direction again goes to the next hold that way.
function pickTarget(pressed) {
  if (!canMove() || game.aim) return;
  let dx = 0, dy = 0;
  for (const key of held) { dx += DIRECTIONS[key][0]; dy += DIRECTIONS[key][1]; }
  dx = Math.sign(dx);
  dy = Math.sign(dy);
  if (!dx && !dy) return;
  if (dx && game.at.kind === "platform") return;   // walking: see walk()
  if (dy > 0 && !game.at.down && floorToStandOn()) return;   // she steps down: see mantle.js
  if (game.at.up && dy < 0 || game.at.down && dy > 0) return;   // climbing the ladder or the crack
  // She can get into a crack anywhere: W and S go along it, as far as she can reach
  const along = game.target && game.target.crack && !dx && pressed ? game.target[dy < 0 ? "up" : "down"] : null;
  if (along && canReach(game.at, along)) { game.target = along; sound.choose(); tutorial.chose(); return; }
  // On a platform A and D walk, so W and S also go through the holds to the sides
  const options = holdsTowards(dx, dy, game.at.kind === "platform" ? 2.2 : 1.05)
    .filter((o, i, all) => !o.p.crack || all.findIndex((q) => q.p.crack === o.p.crack) === i);   // each crack only once
  if (!options.length) return;
  const direction = dx + "," + dy;
  const now = options.findIndex((o) => o.p === game.target);
  const again = pressed && direction === game.lastDirection && now >= 0;
  game.target = options[again ? (now + 1) % options.length : 0].p;
  game.lastDirection = direction;
  if (pressed) { sound.choose(); tutorial.chose(); }
}

// After each move, the next hold up is picked for you. W A S D changes it.
function suggestTarget() {
  const { next, crack } = game.at;
  if (next && game.at.kind === "platform" && (isDyno(game.at, next) || !canReach(game.at, next))) {   // she walks along the ledge to it first
    game.target = null;
    if (held.size) pickTarget(false);
    return;
  }
  // Tired, and there is a little ledge right here: rather have a rest
  const near = onCap() && game.at.kind !== "platform" && game.strength < maxStrength() * 0.65 && tree.points.find((p) => p.deck && p.deck.small && canReach(game.at, p));
  if (near) { game.target = near; game.lastDirection = "0,-1"; return; }
  if (next && canReach(game.at, next)) {   // on El Capitan there is one way up
    game.target = next;
    game.lastDirection = "0,-1";
    if (held.size) pickTarget(false);
    return;
  }
  if (crack && crack.down && game.at.down) { game.target = null; return; }   // this crack is climbed down
  if (game.at.up || game.at.over) { game.target = null; return; }   // on a ladder, in a crack or under something that juts out, just keep going
  const all = holdsTowards(0, -1, 1.45).filter((o) => !o.p.goat), holds = all.filter((o) => !o.p.crack);
  const up = holds.length ? holds : all;   // cracks cost more, so she only goes in if you choose one, or if there is no other way
  // On the cliff the way up leads towards the end of the closest ledge, so you find places to rest
  const { at } = game, ends = onRock() ? tree.points.filter((p) => p.kind === "platform" && p.h > at.h + 60 && p.h < at.h + 1000) : [];
  const steps = up.filter((o) => !isDyno(at, o.p)), far = (p, end) => Math.hypot(turnBetween(end.hole, p.a) * R * 1.3, end.h - 55 - p.h);
  const cold = (end) => (onSnow() && game.warmth < 75 && !end.deck.fire ? 900 : 0);   // when she gets cold, rather to an igloo
  const rest = ends.reduce((best, end) => (!best || far(at, end) + cold(end) < far(at, best) + cold(best) ? end : best), null);
  // Rather to something close by that she can mantle over, unless she needs a rest first
  const jut = game.strength > maxStrength() * 0.4 && tree.juts.filter((j) => j.h > at.h + 40 && j.h < at.h + 700 && Math.abs(turnBetween(at.a, j.a)) * R < (j.h - at.h) * 0.8 &&
    !(rest && rest.h < j.h + 60)).sort((p, q) => p.h - q.h)[0];
  const goal = jut ? { hole: jut.a, h: jut.h } : rest;
  if (goal) steps.sort((a, b) => far(a.p, goal) - far(b.p, goal));
  const easy = at.kind !== "platform" && up.find((o) => o.p.kind === "platform") || steps.find((o) => o.p.over) || steps.find((o) => o.p.h > at.h + 12) || steps[0];
  const jump = up.find((o) => !isSmall(o.p)) || up[0];   // with no easy step, rather a big hold or a branch
  game.target = (easy || jump || { p: null }).p;
  game.lastDirection = "0,-1";
  tutorial.suggest();
  if (held.size) pickTarget(false);
}

// ---------- Aiming ----------

function pressSpace() {
  if (document.body.classList.contains("on-choose")) { doneChoosing(); return; }
  if (game.mode === "party") return;
  if (document.body.classList.contains("on-warm")) return;   // she picks clothes with a click
  if (game.mode === "title") { if (!game.shopping) startClimb(); return; }
  if (game.over) { if (game.overTime > 1.1) startClimb(); return; }
  if (!canMove() || game.opening || game.bounce) return;
  const chest = chestHere();
  if (chest && chest.trampoline) { stepOn(chest); return; }   // beside a trampoline, Space jumps on it
  game.walk.aimNext = game.mode === "platform" && gapNear(game.at.deck, game.at.a) < 0.32;   // beside a gap: aim after the next step
  if (game.walk.speed) suggestTarget();   // from where she is now, not from a few steps back
  if (!game.target && touch.stick()) game.target = touch.anyHold();   // the joystick will say which one
  if (game.walk.aimNext || !game.target) return;
  tutorial.chose();
  game.aim = { t: 0, turn: Math.PI / 2, flip: Math.random() < 0.5 ? -1 : 1, on: false, lastOn: -1, holdsWith: game.hand,
    steer: touch.startSteering(),   // on a phone: your thumb moves the end of the line. With keys: null
  };
  aimAtTarget();
  updateAim(0);
}

// How far the target is, and which hand goes to it. With the joystick the target can change while she aims
function aimAtTarget() {
  const { aim } = game, dyno = isDyno(game.at, game.target);
  const s = flat(game.at), e = flat(game.target), right = e.x > s.x ? 1 : 0;
  game.hand = aim.holdsWith;
  let hand = game.at.kind === "platform" ? right : 1 - game.hand, swapped = false;
  // Her hands take turns. But for a hold to the side she takes the hand on that side, and the other one holds on:
  // otherwise her arm would go across her face, and her body all the way past the hold
  if (!dyno && hand !== right && Math.abs(e.x - s.x) > SETTINGS.sameSideReach && ["small", "big", "vine"].includes(game.at.kind) && !game.at.crack && !game.target.crack && !game.at.under) {
    hand = right;
    game.hand = 1 - right;
    swapped = true;
  }
  if (hand !== aim.hand) aim.handFrom = null;   // this hand starts from where it is now
  Object.assign(aim, { distance: moveDistance(game.at, game.target), dyno, hand, swapped });
}

const STEER_LEAST = 0.3;   // a line that is still this close to her hand does not count: she stays where she is

// How much faster the line is on El Capitan. 0 on the other maps
const capLine = () => (onCap() ? mix(SETTINGS.capLine, SETTINGS.capLineHard, cap.hard(game.at.h)) : 0);

// The end of the line loops through the middle of the target in a figure of eight.
// On a phone it does not go to the target by itself: it loops around the spot where your thumb takes it.
function updateAim(dt) {
  // A fast line would jump over the hold between two frames, so it goes there in small steps
  if (capLine() && dt > 0.005) { for (let n = Math.ceil(dt / 0.005), i = 0; i < n; i++) updateAim(dt / n); return; }
  const aim = game.aim;
  if (aim.steer) touch.point(aim.steer);   // before anything else: it can pick another hold
  const before = aim.t;
  aim.t += dt;
  const s = flat(moveOrigin(game.at)), e = flat(game.target);
  const d = Math.hypot(e.x - s.x, e.h - s.h) || 1;
  const ux = (e.x - s.x) / d, uh = (e.h - s.h) / d;
  const hard = aim.distance * (aim.dyno ? Math.min(1, (SETTINGS.dynoDistance + SETTINGS.dynoNotFat) / dynoReach()) : 1);   // stronger climbers aim long dynos as well as short ones
  const swing = SETTINGS.aimSwing + hard * SETTINGS.aimSwingPerUnit;
  const speed = (SETTINGS.aimSpeed + hard * SETTINGS.aimSpeedPerUnit) * tutorial.slower(aim.on) * (capLine() || gymLevels.now()?.line || 1) * (aim.steer ? SETTINGS.steerSpeed : 1);
  const grow = smooth(aim.t / SETTINGS.aimExtendSeconds);
  // Starts at the widest point, so the first pass over the target takes a moment
  aim.turn += (Math.max(aim.t, SETTINGS.aimExtendSeconds) - Math.max(before, SETTINGS.aimExtendSeconds)) * speed;
  let side = Math.sin(aim.turn) * swing * aim.flip, along = Math.sin(aim.turn * 2) * swing * 0.45;
  if (aim.steer) {
    const { steer } = aim;
    touch.moveSteer(steer, d, ux, uh, dt);
    steer.out = clamp(Math.hypot(steer.x, steer.h) / d, 0, 1);   // how far out the end of the line is. It sways more the farther it gets
    side *= SETTINGS.steerSway * steer.out;
    along *= SETTINGS.steerSway * steer.out;
    aim.x = s.x + steer.x + ux * along - uh * side;
    aim.h = s.h + steer.h + uh * along + ux * side;
    aim.z = mix(s.z + 16, e.z + 18, steer.out);
    if (aim.t > 0.9 && steer.out < STEER_LEAST && !steer.told && !tutorial.on) { steer.told = true; say(aim.steer.stick ? "Push the round button towards a hold" : "Slide your thumb to move the circle"); }
  } else {
    aim.x = mix(s.x, e.x + ux * along - uh * side, grow);
    aim.h = mix(s.h, e.h + uh * along + ux * side, grow);
    aim.z = mix(s.z + 16, e.z + 18, grow);
  }
  aim.on = aim.t >= SETTINGS.aimExtendSeconds && Math.hypot(aim.x - e.x, aim.h - e.h) <= game.target.r;
  if (aim.on) aim.lastOn = aim.t;
}

// Where her free hand is while she aims a reach: it follows the end of the line
function aimSpot(out) {
  const { aim } = game;
  if (usesPick(game.target)) return out.set(aim.x, aim.h + 3 - PICK.up, barkZ(aim.x, aim.h) + 15 + PICK.out);   // the point of her pick follows it
  if (game.target.kind === "jut") return out.set(aim.x, aim.h + 3 - pickLow(game.target), aim.z - 12 + (usesPick(game.target) ? PICK.out : 0));
  return out.set(aim.x, aim.h + 3, game.target.kind === "platform" ? aim.z - 10 : barkZ(aim.x, aim.h) + 15);
}

// Takes the strength for a move. High up and without a rest it costs more
function payFor(cost, from, to) {
  const high = onCap() ? 1 + cap.hard(from.h) * SETTINGS.capCost : 1 + (from.h / PX / SETTINGS.hardMetres) * SETTINGS.heightCost;
  cost *= moveCost() * high + game.tired * SETTINGS.tiredPerMetre * muscle();
  game.tired += Math.max(0, to.h - from.h) / PX;
  if (!boosted("chalk")) game.strength = Math.max(0, game.strength - cost);
}

function releaseSpace() {
  game.walk.aimNext = false;
  const aim = game.aim;
  if (!aim) return;
  // If the computer stood still just now, the line on the screen did too. Then letting go is right if the line would have
  // been on green at any moment of that pause. Not on a phone: there you move the line yourself, and it stays where you saw it
  const pause = Math.min((performance.now() - lastTime) / 1000, 0.5);
  if (pause > 0.08 && !aim.steer) for (let t = 0; t < pause && !aim.on; t += 0.01) updateAim(0.01);
  game.aim = null;
  if (!canMove()) return;
  if (aim.t < SETTINGS.aimExtendSeconds || aim.steer && aim.steer.out < STEER_LEAST) { tutorial.early(); return; }   // let go before the line got there: no move

  const caught = aim.on || aim.t - aim.lastOn <= SETTINGS.aimForgive / (capLine() ? Math.sqrt(capLine()) : 1) && aim.lastOn > 0;
  if (!caught && tutorial.on) { tutorial.missed(aim); return; }   // she stays where she is and can try again
  const to = game.target, from = game.at;
  payFor(aim.dyno ? SETTINGS.dynoCost : SETTINGS.reachCost, from, caught ? to : from);
  const spot = caught ? gripPoint(to) : new THREE.Vector3(aim.x, aim.h - pickLow(to), barkZ(aim.x, aim.h) + (usesPick(to) ? 25 : 14));
  game.move = { to, from, t: 0, hand: aim.hand, caught, spot, dyno: aim.dyno, handFrom: body.hands[aim.hand].p.clone() };
  if (aim.dyno) {
    Object.assign(game.move, { distance: aim.distance, seconds: dynoSeconds(aim.distance), gravity: DYNO_GRAVITY, start: body.chest.p.clone() });
    game.move.end = caught ? hangPoint(to, 74) : new THREE.Vector3(aim.x, aim.h - 80 - pickLow(to), barkZ(aim.x, aim.h) + 48);
    game.mode = "dyno";
    sound.jump();
  } else {
    game.move.seconds = 0.13;
    game.mode = "reach";
  }
  game.target = null;
  if (++game.moves === 4) for (const id of ["help", "touch-help"]) $(id).classList.add("gone");
}

// ---------- Every frame ----------

// The last sliver of the bar is too small to see, so it counts as empty
const wornOut = () => game.strength < maxStrength() * SETTINGS.emptyBar;

// How long she can stay on a hold. Being tired and being high up both make it shorter.
function secondsToHold() {
  const fresh = mix(SETTINGS.holdSecondsWeak, SETTINGS.holdSecondsStrong, game.strength / 100);
  const high = onCap() ? mix(1, SETTINGS.capHoldLeast, cap.hard(game.at.h)) : 1 / (1 + game.at.h / PX / SETTINGS.timeShrinkMetres);
  return Math.max(SETTINGS.holdSecondsLeast, fresh * high) * gripTime() * (boosted("chalk") ? SETTINGS.chalkGrip : 1) * (gymLevels.now()?.time || 1);
}

// On a ladder or in a crack: hold W or S to go up or down. No aiming needed, but in a crack every hand costs strength.
function climbLadder() {
  const { at } = game;
  if (game.mode !== "hold" || lasso.holds() || !(at.kind === "rung" || at.crack) || game.aim || game.swing > 0.8) return;
  const up = held.has("KeyW") || held.has("ArrowUp"), down = held.has("KeyS") || held.has("ArrowDown");
  const to = up ? at.up : down ? at.down : null;
  if (!to) return;
  const hand = at.crack ? 1 - game.hand : to.hand;   // the hand that is on top afterwards
  if (at.crack) payFor(SETTINGS.crackCost * (onCap() ? SETTINGS.capCrackCost : 1), at, to);
  game.move = { to, from: at, t: 0, hand, caught: true, spot: gripPoint(to), dyno: false, seconds: at.crack ? SETTINGS.crackSpeed : SETTINGS.ladderSpeed, handFrom: body.hands[hand].p.clone() };
  game.hand = 1 - hand;
  game.target = null;
  game.mode = "reach";
}

function takeCoin(c, n = 0) {
  c.taken = true;
  if (c.gem) { takeDiamond(c); return; }   // see diamonds.js
  const worth = c.worth * coinTimes();   // see double-coins.js
  save.coins += worth;
  game.earned += worth;
  if (c.worth > 1) say(`+${worth} coins!`);
  setTimeout(() => sound.coin(n), n * 90);
  const s = flat(c);
  coinLabel({ x: s.x, y: s.h, z: s.z }, worth);
  puff(new THREE.Vector3(s.x, s.h, s.z), 4, { colour: "#ffd75e", size: 9, speed: 90 });
  const purse = $("purse");
  purse.lastElementChild.textContent = save.coins - coinBurst.onTheWay();
  purse.classList.remove("bump");
  void purse.offsetWidth;   // lets the bump play again
  purse.classList.add("bump");
}

// Grabbing a hold with an energy bar on it gives strength back
function eatSnack(p) {
  const s = tree.snacks.find((o) => o.at === p && !o.eaten);
  if (!s) return;
  Object.assign(s, { eaten: true, since: view.time });
  game.strength = Math.min(maxStrength(), game.strength + snackEnergy());
  sound.eat();
  puff(s.home, 7, { colour: "#8fe2ff", size: 10, speed: 90 });
  say("Energy bar!");
  const bar = $("strength");
  bar.classList.remove("boost");
  void bar.offsetWidth;   // lets it play again
  bar.classList.add("boost");
  bar.onanimationend = () => bar.classList.remove("boost");
}

function collectCoins() {
  if (game.over || ["title", "swept", "fall", "getup"].includes(game.mode)) return;
  const hand = body.hands[game.move ? game.move.hand : game.hand].p, chest = body.chest.p;
  const low = onSnow() && game.mode !== "platform" ? PICK.up : 0;   // the point of a pick reaches higher than her hand
  for (const c of tree.coins) {
    if (c.taken || Math.abs(c.h - chest.y) > 160) continue;
    const s = flat(c);
    if (Math.hypot(s.x - hand.x, s.h - hand.y - low) < 34 || Math.hypot(s.x - chest.x, s.h - chest.y) < 52) takeCoin(c);
  }
}

function land() {
  const { move } = game, p = move.to;
  if (!move.caught) { fall(move.dyno ? "You missed the dyno!" : move.to.crack ? "Your hand slipped out!" : "You missed the hold!", move); return; }
  if (p.kind === "platform" && game.mode !== "mantle" && game.mode !== "stepdown") {
    // A hand is on the edge. Now she mantles up onto it: see mantle.js
    sound.grab();
    Object.assign(move, { t: 0, seconds: SETTINGS.mantleSeconds });
    game.mode = "mantle";
    return;
  }
  game.prev = game.at;
  game.at = p.kind === "platform" ? { ...p } : p;   // on a platform she can walk away from the gap
  game.move = null;
  game.holdLeft = 1;
  game.highest = Math.max(game.highest, p.h);
  if (p.kind === "platform") {
    game.mode = p.top ? "won" : "platform";
    game.hand = 1;
    if (p.top) { summit.arrive(endGame("You reached the top!")); return; }
    startWalking(game.at);
    if (onGym()) gymLevels.noteBest();
    if (p.deck.name) say(p.deck.name + "!");   // the famous ledges of El Capitan
    else if (!game.walked) say(hint("Hold A or D to walk around", "Hold an arrow to walk around"));
  } else {
    game.mode = "hold";
    game.hand = move.hand;
    const g = gripPoint(p);
    if (move.dyno) {
      // The bigger the dyno, the wider and longer she swings from the hold
      const far = clamp((move.distance - SETTINGS.reachDistance) / (dynoReach() - SETTINGS.reachDistance), 0, 1);
      const across = body.chest.v.x, dir = Math.abs(across) > 25 ? Math.sign(across) : move.hand ? 1 : -1;
      game.swing = 1.1 + far * 1.5;
      game.pendulum = { t: 0, dir, wide: mix(0.32, 0.95, far) * SETTINGS.dynoSwing };
      if (!pastFinish(p)) game.speed = 0.12;      // the world stops for a blink as she catches it
      cam.shake = 7;
      say(move.trampoline ? "Boing!" : move.lasso ? "Yee-haw!" : move.slip ? "Phew!" : p.kind === "rung" ? hint("Ladder! Hold W to climb it", "Ladder! Hold the up arrow") : "Dyno!");
      if (p.kind === "rung") sound.rung(1);   // jumping onto a ladder
      else sound.dynoGrab();
      usesPick(p) ? icePicks.strike(p, true) : puff(g, 13, { size: 17, speed: 95 });
      body.chest.v.multiplyScalar(0.75);
    } else if (p.kind === "rung") sound.rung();
    else {
      sound.grab();
      usesPick(p) ? icePicks.strike(p) : puff(g, 4, { size: 11 });
    }
    if (pastFinish(p)) { winRace(); return; }   // see race.js
    if (banana.slips(p)) return;   // see banana.js
    eatSnack(p);
    if (p.crack && !sameCrack(game.prev, p)) say(p.crack.down ? hint("Hold S to climb down", "Hold the down arrow to climb down") : hint("Hold W to climb up", "Hold the up arrow to climb"));
    // No strength left: her hand slips off. An energy bar on the hold saves her
    if (wornOut()) { stepDown() || fall("You ran out of strength!"); return; }
    hintStepDown();   // see mantle.js
  }
  tutorial.landed(move.dyno);
  suggestTarget();
}

function fall(reason, move, speed) {
  game.aim = game.target = game.move = null;
  game.fallTurn = Math.random() < 0.5 ? -1 : 1;
  const c = body.chest;
  if (!move || !move.dyno) c.v.set(-40 * game.fallTurn, move ? 50 : -20, 120);
  else { c.v.z = 90; c.v.y = Math.min(c.v.y, 30); }
  if (openParachute(reason)) return;   // see parachute.js
  for (const w of [body.hips, ...body.hands, ...body.feet]) w.v.copy(c.v);
  if (speed) c.v.copy(speed);
  startRagdoll(c.v);
  game.mode = "fall";
  body.tilt = 0;
  if (move) {
    sound.miss();
    puff(move.spot, 9, { colour: "#e8d9c0", size: 12, fall: 200 });
  }
  cam.shake = 5;
  if (onGym()) gymLevels.noteBest();
  if (fallsToPlatform()) raceFall(reason);   // back to the last platform: see race.js
  else endGame(reason);
}

// From high up, the middle of the fall is skipped behind a cloud, so she lands within a few seconds
function skipLongFall() {
  const from = body.chest.p.y;
  if (!game.skip && game.overTime < 1 && from > 2700) game.skip = 1;
  if (game.skip === 1 && game.overTime > 1.2) {
    $("cloud").classList.add("show");
    game.skip = 2;
  } else if (game.skip === 2 && game.overTime > 1.5) {
    const down = 1500 - from, oldH = view.h;
    shiftRagdoll(0, down, 0);
    for (const w of allWeights) w.p.y += down;
    view.h += down;
    shiftClimber(view.cam, oldH);
    shiftCamera(down);
    model.tails.forEach((b) => b.links.forEach((l) => { l.ready = false; }));
    $("cloud").classList.remove("show");
    game.skip = 3;
  }
}

function endGame(reason) {
  game.over = true;
  game.overTime = 0;
  const metres = heightMetres(), id = gymLevels.bestId(), best = !race.on && metres > save.bests[id];
  if (best) save.bests[id] = metres;
  save.runs++;
  // On the leaderboard of El Capitan the time to the top counts
  const seconds = onCap() && game.mode === "won" ? Math.max(1, Math.round(game.clock)) : undefined;
  if (!race.on) leaderboard.note(id, metres, seconds);
  // The character that is won by getting here. Who was up here before there were prizes gets to see it too
  const prize = (!race.on && CHARACTERS.find((c) => c.prize && c.prize.map === id && metres >= c.prize.metres && !save.won.includes(c.id))) || null;
  if (prize) save.won.push(prize.id);
  storeSave();
  const box = $("over");
  showPrize(prize);
  box.querySelector("h2").textContent = reason;
  box.querySelector(".metres").innerHTML = "<b></b>m";
  box.querySelector(".metres b").textContent = metres;
  box.querySelector(".record").textContent = seconds ? `Your time: ${raceClock(seconds)}` : best ? "New best climb!" : `Best climb: ${save.bests[id]}m`;
  box.querySelector(".earned").textContent = onCap() ? (game.mode === "won" ? `${SETTINGS.capTopCoins} coins for reaching the top!` : `Reach the top to get ${SETTINGS.capTopCoins} coins`) : `${game.earned} ${game.earned === 1 ? "coin" : "coins"}${game.diamonds ? ` and ${game.diamonds} ${game.diamonds === 1 ? "diamond" : "diamonds"}` : ""} picked up`;
  game.newBest = best && metres > 0;
  leaderboard.after();
  return prize;
}

// The character that was just won, on the screen after the climb, with a button to climb as them
function showPrize(who) {
  const box = $("prize"), button = box.querySelector("button");
  box.hidden = !who;
  if (!who) return;
  box.querySelector("b").textContent = `You unlocked ${who.name}!`;
  button.hidden = false;
  button.textContent = `Climb as ${who.name.split(" ")[0]}`;
  button.onclick = () => {
    button.blur();
    save.character = who.id;
    storeSave();
    dressClimber();
    summit.become();
    button.hidden = true;
    box.querySelector("b").textContent = `You are ${who.name} now!`;
    sound.buy();
  };
}

// A and D walk around the tree while she stands on a platform
function walk(dt) {
  const { at } = game;
  game.walk.moved = 0;   // how far around the tree she went in this frame
  if (game.mode !== "platform") { game.walk.dir = game.walk.speed = 0; return; }
  const right = held.has("KeyD") || held.has("ArrowRight"), left = held.has("KeyA") || held.has("ArrowLeft");
  let dir = game.aim || game.bounce || iceBlock.on || lasso.holds() ? 0 : game.opening ? towardsChest() : right - left;
  const overGap = gapNear(at.deck, at.a) < 0.32;
  if (!dir && overGap && !game.aim && !game.opening && !game.bounce && !lasso.holds()) dir = game.walk.last;   // do not stop beside a gap: go on to the other side
  // Roots, or the ends of a ledge, are in the way of going further
  const [least, most] = at.ground ? [-68 / R, 68 / R] : at.deck.ledge ? [at.deck.lo + 26 / R, at.deck.hi - 26 / R] : [-Infinity, Infinity];
  if (dir > 0 ? at.a >= most : at.a <= least) dir = 0;
  game.walk.dir = dir;
  if (dir) { game.walk.last = dir; game.walked = true; }
  // She speeds up and slows down over a step or so
  const change = SETTINGS.walkSpeed * dt * (game.aim ? 9 : dir * game.walk.speed < 0 ? 8 : dir ? 2.8 : 4);
  game.walk.speed += clamp(dir * SETTINGS.walkSpeed - game.walk.speed, -change, change);
  if (game.walk.speed) {
    const before = at.a;
    if (at.aside === undefined) at.aside = at.rad - walkRad(at.deck, before);   // she climbs up a little beside the path
    at.aside *= Math.exp(-5 * dt);
    at.a += (game.walk.speed * dt) / at.rad;
    at.a = clamp(at.a, least, most);
    game.walk.moved = at.a - before;
    at.camA = at.a;
    at.rad = walkRad(at.deck, at.a) + at.aside;
    game.walk.look -= dt;
    if (game.walk.look < 0 && !game.aim) { game.walk.look = 0.12; suggestTarget(); }
  } else if (game.walk.look !== 0 && !game.aim) {
    game.walk.look = 0;
    suggestTarget();
  }
  if (game.walk.slide) {
    // A trampoline moves her: see boosts.js
    const { a, rad } = game.walk.slide;
    game.walk.moved = turnBetween(at.a, a);
    Object.assign(at, { a, camA: a, rad, aside: rad - walkRad(at.deck, a) });
  }
  if (!dir && !game.target && !game.bounce && !at.ground && toastTimer < 0.1) say(at.next ? `The way up is to the ${turnBetween(at.a, at.next.a) < 0 ? "left" : "right"}` : behindIgloo(at) ? "Walk to the side of the igloo to climb" : hint("No holds here: walk with A or D", "No holds here: walk with the arrows"));
  if (game.walk.aimNext && !overGap) pressSpace();
}

function update(realDt) {
  // Time slows for a moment on big catches
  game.speed += (1 - game.speed) * (1 - Math.exp(-9 * realDt));
  const dt = realDt * game.speed;
  view.time += dt;
  toastTimer -= realDt;
  if (toastTimer < 0) $("toast").classList.remove("show");
  if (game.mode === "party") {
    updateLobby(dt);   // see party.js
    return;
  }
  if (game.mode === "podium") {
    updatePodium(dt);   // see podium.js
    sound.update();
    return;
  }
  if (game.mode === "title") {
    updateClimber(dt);
    sound.update();
    return;
  }
  game.swing = Math.max(0, game.swing - dt);
  if (!game.over) game.clock += realDt;   // seconds since the start

  if (game.over) {
    game.overTime += realDt;
    if (game.landed) game.landTime += realDt;
    if (game.mode === "fall") skipLongFall();
    // The score comes up once she lies on the ground, or the shark or the snow leopard is gone
    if (!game.scored && !summit.busy() && (game.mode === "fall" ? (onSea() ? shark.done : leopard.on ? leopard.done : game.landTime > 1.3) || game.overTime > 12 : !race.won && !podium.coming && game.overTime > 1.05)) {
      game.scored = true;
      showScreen("over");
      game.newBest ? sound.best() : sound.over();
    }
  }

  if (game.over && game.mode === "hold");   // she won, and may hang there as long as she likes
  else if (iceBlock.on || lasso.holds());   // nothing runs out any more
  else if (game.mode === "hold" && wornOut()) stepDown() || fall("You ran out of strength!");
  else if (game.mode === "hold") {
    const goes = game.at.over && touch.on && !waitsForSwipe();   // you swiped, so she goes up as soon as she hangs still
    if (!goes && (touch.on || !(game.at.jut && game.at.jut.big))) game.holdLeft -= dt / secondsToHold();   // with keys she gets over the big roof by herself
    if (game.holdLeft < 0.32 && view.time > game.heart) { game.heart = view.time + 0.62; sound.heart(); }
    if (game.holdLeft <= 0) { game.holdLeft = 0; stepDown() || fall("You ran out of time!"); }
  } else if (game.mode === "platform") {
    game.strength = Math.min(maxStrength(), game.strength + SETTINGS.restPerSecond * dt);
    game.tired *= Math.exp((-3 / SETTINGS.tiredRestSeconds) * dt);
  } else if (game.move) {
    game.move.t = Math.min(1, game.move.t + dt / game.move.seconds);
  }

  updateWarmth(dt);
  climbLadder();
  wantsDown();   // see mantle.js
  startPress(dt);   // see juts.js
  updateBoosts(dt);
  superPower.update(dt);
  remote.update(dt);
  walk(dt);
  tutorial.update(dt);
  if (game.mode === "platform") game.rested = game.at.deck;   // where a fall in the gym takes her
  growTree(view.h + 1700);   // at once, if she went up very fast
  growSoon(view.h + 2600);   // little by little, so that it is there long before she can see it

  // The camera follows the climber up and around the tree
  const focus = game.move && game.move.t > (game.move.dyno ? 0.3 : 0) ? game.move.to : game.chute ? { camA: game.chute.a } : game.mode === "rest" ? { camA: superPower.middle() } : game.mode === "lasso" ? { camA: lasso.angle() } : game.at;
  const oldCam = view.cam, oldH = view.h;
  if (!game.over) {
    if (!remote.on()) view.cam += turnBetween(view.cam, focus.camA) * (1 - Math.exp(-4 * dt));
    let goal = body.chest.p.y + (game.mode === "rest" ? 18 : 38);   // a little lower, to see her feet
    if (remote.poseMode() === "platform" || game.mode === "getup") goal = game.at.h + STAND - 10;
    goal += lasso.lookUp();
    if (remote.on()) {
      const to = remote.focus(game.at.camA, goal);
      view.cam += turnBetween(view.cam, to.a) * (1 - Math.exp(-8 * dt));
      goal = to.h;
    }
    view.h += (goal - view.h) * (1 - Math.exp(-(remote.on() ? 11 : 5) * dt));
  } else if (game.mode === "fall") view.h += ((onSea() && ragdoll.landed ? SEA : body.chest.p.y) + 24 - view.h) * (1 - Math.exp(-9 * dt));
  shiftClimber(oldCam, oldH);
  shiftCamera(view.h - oldH);

  updateDragon(dt);
  updateGoats(dt);
  if (game.aim) updateAim(dt);
  if (!iceBlock.on || game.over) updateClimber(dt);   // frozen: she keeps still
  iceBlock.update(dt);
  summit.update(dt);
  shark.update(dt);
  leopard.update(dt);
  collectCoins();
  updateRace(dt);
  if (game.move && game.move.t >= 1) land();
  sound.update(view.h / PX);
}

// ---------- Drawing ----------

const spotOf = (p) => {
  const s = flat(p);
  return toScreen({ x: s.x, y: s.h, z: ["platform", "branch", "jut"].includes(p.kind) ? s.z : barkZ(s.x, s.h) + 14 });
};
const unitSize = () => 1.42 * clamp(camera.aspect / 1.05, 0.62, 1);   // how big one unit looks near the climber

function ring(x, y, r, colour, width, dash) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.lineDashOffset = -view.time * 14;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.setLineDash([]);
}

const CRACK_COLOUR = "#7fdcff";
// A line around all of a crack that she can reach from here, because she can get in anywhere along it
function drawCrackLine(jams) {
  const size = unitSize(), low = jams[0], high = jams[jams.length - 1], path = low.crack.path;
  const side = (s, from, to) => {
    for (let i = 0; i <= 12; i++) {
      const h = mix(from, to, i / 12), at = spotOf({ a: path(h), h, rad: R });
      ctx.lineTo(at.x + s * 16 * size, at.y);
    }
  };
  ctx.strokeStyle = CRACK_COLOUR;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.setLineDash([3, 6]);
  ctx.lineDashOffset = -view.time * 14;
  ctx.beginPath();
  side(-1, low.h - 16, high.h + 16);
  side(1, high.h + 16, low.h - 16);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}
function drawTargets() {
  const chest = chestHere();
  if (!canMove() || game.bounce || (chest && chest.trampoline)) return;   // Space is for the trampoline there
  const size = unitSize();
  const cracks = new Map();
  for (const p of tutorial.easy(reachable(game.at))) {
    if (p.crack) { cracks.set(p.crack, [...(cracks.get(p.crack) || []), p]); continue; }
    if (p === game.target || (p.h < game.at.h - 60 && moveDistance(game.at, p) > SETTINGS.smallDynoDistance)) continue;   // far below: no ring
    const s = spotOf(p);
    if (onGym()) ring(s.x, s.y, p.r * size + 4, "rgba(40,20,8,.5)", 5, [3, 6]);   // so they show on the pale wood
    ring(s.x, s.y, p.r * size + 4, p.goat ? "rgba(255,75,48,.95)" : isDyno(game.at, p) ? "rgba(255,170,70,.75)" : "rgba(255,250,225,.65)", 2.5, [3, 6]);
  }
  for (const jams of cracks.values()) drawCrackLine(jams);
  if (!game.target) return;
  const s = spotOf(game.target), dyno = isDyno(game.at, game.target), on = game.aim && game.aim.on;
  const { goat, crack, over } = game.target, colour = goat ? "#ff5a3c" : on ? "#7dff5a" : dyno ? "#ffa53c" : crack ? CRACK_COLOUR : "#fffbe6";
  const r = game.target.r * size + 4 + (game.aim ? 0 : Math.sin(view.time * 6) * 1.6);
  if (on) {
    ctx.fillStyle = "rgba(125,255,90,.38)";
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill();
  }
  ring(s.x, s.y, r, "rgba(40,20,8,.55)", 8);
  ring(s.x, s.y, r, colour, 4.5);
  const called = game.target.name;   // the famous holds of the Boulder Problem
  if ((dyno || goat || over || called) && !game.aim) {
    ctx.font = "900 27px 'Roboto Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#3a2317";
    const word = called || (goat ? "GOAT!" : dyno ? (game.target.kind === "rung" ? "LADDER" : "DYNO") : "MANTLE");
    ctx.strokeText(word, s.x, s.y - r - 11);
    ctx.fillStyle = colour;
    ctx.fillText(word, s.x, s.y - r - 11);
  }
}

function drawAimLine() {
  const aim = game.aim;
  if (!aim) return;
  const from = flat(moveOrigin(game.at));
  const a = toScreen({ x: from.x, y: from.h, z: from.z + 18 }), b = toScreen({ x: aim.x, y: aim.h, z: aim.z });
  const colour = aim.on ? "#7dff5a" : "#ffffff";
  const count = Math.max(2, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 15));
  ctx.strokeStyle = "rgba(40,20,8,.7)";
  ctx.lineWidth = 2.5;
  ctx.fillStyle = colour;
  for (let i = 1; i <= count; i++) {
    const t = i / count, last = i === count;
    ctx.beginPath();
    ctx.arc(mix(a.x, b.x, t), mix(a.y, b.y, t), last ? 10 : 3 + t * 2, 0, 7);
    ctx.stroke();
    ctx.fill();
  }
}

function drawGrip() {
  if (game.mode !== "hold" || game.over) return;
  const s = spotOf(game.at), left = clamp(game.holdLeft, 0, 1);
  ctx.lineCap = "round";
  ring(s.x, s.y, 38, "rgba(40,20,8,.5)", 11);
  if (boosted("chalk")) ring(s.x, s.y, 38, "rgba(255,255,255,.55)", 17);
  ctx.strokeStyle = left > 0.5 ? "#fff6df" : left > 0.3 ? "#ffb13d" : "#ff4b30";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(s.x, s.y, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
  ctx.lineCap = "butt";
}

const strengthBar = document.querySelector("#strength i");
function drawHud() {
  $("height").firstElementChild.textContent = heightMetres();
  const s = game.strength / maxStrength();
  strengthBar.style.width = (s < SETTINGS.emptyBar ? 0 : Math.round(s * 100)) + "%";
  strengthBar.style.background = s > 0.5 ? "" : s > 0.25 ? "#ffb13d" : "#ff4b30";
  const left = SETTINGS.platformSeconds - (game.at.deck ? game.at.deck.time : 0);
  // The sides glow red when the strength is almost gone (also between holds), or when the dragon is coming
  const weak = ["hold", "reach", "dyno", "press"].includes(game.mode) && s < SETTINGS.weakWarning;
  $("danger").classList.toggle("show", !game.over && !iceBlock.on && (weak || game.mode === "platform" && !game.at.ground && left < 6));
  touch.draw();
  cap.draw();
  superPower.draw();
  drawWarmth();
  $("shade").className = game.mode === "hold" && game.holdLeft < 0.3 ? "tired" : "";
}

let oddFrame = false;
function draw(dt = 1 / 60) {
  updateWorld(dt);
  drawClimberModel();
  drawPodium();
  drawFriends(dt);   // see friends.js
  lasso.draw();
  banana.draw();
  drawDragonModel();
  drawGoats();
  drawChests();
  summit.draw();
  remote.draw(dt);
  updateCloseShadows();
  // Shadows are more than half of the drawing, so on a phone or a slow computer they are made anew every other frame
  const easy = (touch.on || steady.light || detail < 0.7) && !game.shopping;   // the shop is quick to draw, and there she is seen from close by
  renderer.shadowMap.autoUpdate = !easy;
  if (easy) renderer.shadowMap.needsUpdate = oddFrame = !oddFrame;
  renderer.render(scene, camera);
  ctx.clearRect(0, 0, W, H);
  if (game.mode === "podium" || game.mode === "party") drawNames();
  if (game.mode === "title" || game.mode === "podium" || game.mode === "party") return;
  drawFriendNames();
  drawTargets();
  drawGrip();
  drawSwipe();   // see juts.js
  drawAimLine();
  drawBoosts();
  summit.drawWords();
  drawHud();
  tutorial.draw();
}

// On slower computers the 3D picture is made less sharp until the game runs smoothly.
// Once it does, the picture is made sharper again step by step, so that a short hitch does not leave it blurry.
let detail = steady.light ? 0.7 : 1;
if (steady.light) sun.shadow.mapSize.set(1024, 1024);
let slowFrame = touch.on ? 0.036 : 0.027;   // phones that save their battery show 30 pictures a second, and that is fine
let slowTime = 0, smoothTime = 0, sinceSharper = Infinity;
let sharperAfter = 6;   // smooth seconds before a sharper picture is tried
let pace = 0, sharpPace = 0;   // seconds a frame takes: now, and when the picture was last at its sharpest
function setDetail(value) {
  detail = value;
  slowTime = smoothTime = 0;
  resize();
}
function checkSpeed(seconds) {
  if (seconds > 1.5 || document.hidden) return;   // the tab was in the background
  const slow = seconds > slowFrame;
  pace += (seconds - pace) * 0.1;
  sinceSharper += seconds;
  slowTime = clamp(slowTime + (slow ? Math.min(seconds, 0.5) : -seconds), 0, 1.5);
  smoothTime = Math.max(0, smoothTime + (slow ? -4 * seconds : seconds));
  if (slowTime >= 1.5 && detail >= 0.45) {
    if (detail >= steady.sharpest) sharpPace = pace;
    // A laptop that saves its battery shows 30 pictures a second however simple they are, so blurry does not help
    if (detail < 0.62 && pace < 0.036 && sharpPace < 0.036) {
      slowFrame = 0.036;
      setDetail(steady.sharpest);
      return;
    }
    if (sinceSharper < 10) sharperAfter = Math.min(sharperAfter * 2, 300);   // too sharp for this computer: wait longer before the next try
    sinceSharper = Infinity;
    setDetail(detail * 0.78);
  } else if (detail < steady.sharpest && smoothTime > sharperAfter) {
    sinceSharper = 0;
    setDetail(Math.min(detail / 0.78, steady.sharpest));
  }
}

function resize() {
  const wide = window.innerWidth, tall = window.innerHeight;
  const sharp = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio((touch.on ? Math.min(sharp, 1.5) : sharp) * detail);   // phone screens are so fine that 1.5 looks sharp
  renderer.setSize(wide, tall, false);
  camera.aspect = wide / tall;
  camera.updateProjectionMatrix();
  W = (H * wide) / tall;
  canvas.width = wide * sharp;
  canvas.height = tall * sharp;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}
window.addEventListener("resize", resize);
resize();

useMap(save.map);
newGame();
game.mode = "title";
drawMute();
if (save.who) {
  dressClimber();
  showScreen("title");
} else {
  dressClimber();
  chooseWho("girl");
  showScreen("choose");
}

// Tells about the present under the coins, the first time the title is on the screen
if (newGift) {
  const note = document.createElement("div");
  note.id = "gift";
  note.textContent = `A gift for you: ${SETTINGS.gift.coins} coins!`;
  note.onanimationend = () => note.remove();
  $("purse").prepend(note);
}

// The graphics card has to get ready for everything it draws for the first time, and on some computers that takes a while. So
// it gets ready for a whole map at once, in the background, before she climbs. That includes things that are not there yet.
let readyFor = "";
function readyGraphics() {
  if (game.shopping || readyFor === map.id || document.readyState === "loading") return;   // the files after this one are needed too
  readyFor = map.id;
  const some = new THREE.Group();
  addChest({ h: 0 }, some, { a: 0, rad: R });
  some.add(makeCoin(3), makeDiamond(), new THREE.Mesh(snackShape, snackMaterial));
  if (onCliff()) startGoat({}, some);
  if (onSea()) gull.ready();
  renderer.compileAsync(scene, camera);
  renderer.compileAsync(some, camera, scene);
}

let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);   // first, so that one mistake in a frame never stops the game
  steady.frame((now - lastTime) / 1000);
  checkSpeed((now - lastTime) / 1000);
  // Long pauses (another tab was open) count as one short frame
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  update(dt);
  draw(dt);
  readyGraphics();
}
requestAnimationFrame(loop);

// New versions of the game show up at once: see fresh.js. A game opened from a folder does not need it.
if (navigator.serviceWorker && location.protocol.startsWith("http")) {
  const worker = navigator.serviceWorker;
  // The big files have a stamp in index.html. The phone keeps those, so that the game opens fast after an update
  const keepBig = () => {
    const keep = [...document.querySelectorAll('[src*="?v="]')].map((e) => e.src);
    if (worker.controller) worker.controller.postMessage({ keep });
  };
  worker.addEventListener("controllerchange", keepBig);   // the first visit, or a new fresh.js
  worker.register("fresh.js").catch(() => {});
  keepBig();
}
