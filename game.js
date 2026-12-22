// The rules: keys, aiming, strength, the eagle, and the words on the screen.

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// The size of the drawing area for words and rings. H stays the same and W follows the window.
const H = 854;
let W = 480;

const game = {
  mode: "title",   // title, platform, hold, reach, dyno, fall, swept, won
  over: false,
  at: null,        // where the climber is
  prev: null,      // the hold before that
  target: null,    // the hold picked with WASD
  aim: null,       // the aim line, while Space is held
  move: null,      // the move being made
  strength: 100,
  holdLeft: 1,     // part of the time on this hold that is left, 1 to 0
  swing: 0,
  best: 0,
  closeUp: 1,      // 1 = camera close to the climber, 0 = normal
};

const BEST_KEY = "girth-boss-best";
try { game.best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { /* saving is turned off */ }

function newGame(seed = Math.floor(Math.random() * 1e9)) {
  buildTree(seed);
  growTree(SETTINGS.startMetres * PX + 2000);
  let start = tree.points.find((p) => p.ground);
  for (const p of tree.points) {
    if (p.kind === "platform" && !p.top && p.h <= SETTINGS.startMetres * PX) start = p;
  }
  Object.assign(game, {
    mode: "platform", over: false, at: start, prev: null, target: null, aim: null, move: null,
    strength: 100, holdLeft: 1, swing: 0, highest: start.h, startH: start.h, bonus: 0, eagle: null,
    message: "", messageTime: 0, reason: "", overTime: 0, lastDirection: "", newBest: false,
  });
  view.cam = start.camA;
  view.h = start.h + 60;
  resetClimber(start);
}

function say(text) {
  game.message = text;
  game.messageTime = 1.4;
}

const heightMetres = () => Math.floor(game.highest / PX);
const score = () => Math.floor((game.highest - game.startH) / PX) * 10 + game.bonus;

// ---------- Keys ----------

const DIRECTIONS = {
  KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
};
const held = new Set();

window.addEventListener("keydown", (e) => {
  if (e.code in DIRECTIONS || e.code === "Space") e.preventDefault();
  if (e.repeat) return;
  if (e.code in DIRECTIONS) {
    held.add(e.code);
    pickTarget(true);
  } else if (e.code === "Space") {
    pressSpace();
  } else if (e.code === "KeyR" && game.mode !== "title") {
    newGame();
  }
});
window.addEventListener("keyup", (e) => {
  held.delete(e.code);
  if (e.code === "Space") releaseSpace();
});
window.addEventListener("blur", () => {
  held.clear();
  game.aim = null;
});

// Inside another page, keys only arrive after a click. So a click also starts the game.
window.addEventListener("pointerdown", () => {
  window.focus();
  if (game.mode === "title") newGame();
});

const canMove = () => game.mode === "platform" || game.mode === "hold";

// Picks a hold in the direction of the held keys.
// Pressing the same direction again goes to the next hold that way.
function pickTarget(pressed) {
  if (!canMove() || game.aim) return;
  let dx = 0, dy = 0;
  for (const key of held) { dx += DIRECTIONS[key][0]; dy += DIRECTIONS[key][1]; }
  dx = Math.sign(dx);
  dy = Math.sign(dy);
  if (!dx && !dy) return;
  const wanted = Math.atan2(dy, dx);
  const from = flat(moveOrigin(game.at), game.at.camA);
  const options = reachable(game.at).map((p) => {
    const s = flat(p, game.at.camA);
    let turn = Math.abs(Math.atan2(from.h - s.h, s.x - from.x) - wanted);
    if (turn > Math.PI) turn = Math.PI * 2 - turn;
    return { p, turn, cost: Math.hypot(s.x - from.x, s.h - from.h) * (1 + turn * 1.3) };
  }).filter((o) => o.turn < 1.05).sort((a, b) => a.cost - b.cost);
  if (!options.length) return;
  const direction = dx + "," + dy;
  const now = options.findIndex((o) => o.p === game.target);
  const again = pressed && direction === game.lastDirection && now >= 0;
  game.target = options[again ? (now + 1) % options.length : 0].p;
  game.lastDirection = direction;
}

function pressSpace() {
  if (game.mode === "title") { newGame(); return; }
  if (game.over) { if (game.overTime > 0.5) newGame(); return; }
  if (!canMove()) return;
  if (!game.target) { say("Pick a hold with W A S D first"); return; }
  const flip = Math.random() < 0.5 ? -1 : 1;
  game.aim = { t: 0, flip, distance: moveDistance(game.at, game.target), on: false };
  updateAim(0);
}

function releaseSpace() {
  const aim = game.aim;
  if (!aim) return;
  game.aim = null;
  if (!canMove()) return;
  if (aim.t < SETTINGS.aimExtendSeconds) return;   // let go before the line got there: no move

  const dyno = isDyno(game.at, game.target);
  const cost = 1 + (game.at.h / PX / SETTINGS.hardMetres) * SETTINGS.heightCost;
  if (!aim.on && !dyno) {
    game.strength = Math.max(0, game.strength - SETTINGS.missCost);
    say("Missed!");
    return;
  }
  // A dyno that only just misses is still caught, but it costs extra
  const barely = !aim.on && aim.off < game.target.r * 2;
  game.move = {
    to: game.target, from: game.at, t: 0, x0: climber.x, h0: climber.h, z0: climber.z,
    seconds: dyno ? 0.36 + aim.distance * 0.0009 : 0.26,
    caught: aim.on || barely,
  };
  game.strength = Math.max(0, game.strength - (dyno ? SETTINGS.dynoCost : SETTINGS.reachCost) * cost - (barely ? SETTINGS.missCost : 0));
  if (dyno && aim.on) { game.bonus += 50; say("Dyno! +50"); }
  if (barely) say("Just caught it!");
  game.mode = dyno ? "dyno" : "reach";
  game.target = null;
}

// The end of the line loops through the middle of the target in a figure of eight.
function updateAim(dt) {
  const aim = game.aim;
  aim.t += dt;
  const s = flat(moveOrigin(game.at)), e = flat(game.target);
  const d = Math.hypot(e.x - s.x, e.h - s.h) || 1;
  const ux = (e.x - s.x) / d, uh = (e.h - s.h) / d;
  const swing = SETTINGS.aimSwing + aim.distance * SETTINGS.aimSwingPerPixel;
  const speed = SETTINGS.aimSpeed + aim.distance * SETTINGS.aimSpeedPerPixel;
  const grow = clamp(aim.t / SETTINGS.aimExtendSeconds, 0, 1);
  // Starts at the widest point, so the first pass over the target takes a moment
  const turn = Math.PI / 2 + Math.max(0, aim.t - SETTINGS.aimExtendSeconds) * speed;
  const side = Math.sin(turn) * swing * aim.flip, along = Math.sin(turn * 2) * swing * 0.45;
  aim.from = { x: s.x, h: s.h, z: s.z + 14 };
  aim.to = {
    x: mix(s.x, e.x + ux * along - uh * side, grow),
    h: mix(s.h, e.h + uh * along + ux * side, grow),
    z: mix(s.z, e.z, grow) + 14,
  };
  aim.off = Math.hypot(aim.to.x - e.x, aim.to.h - e.h);
  aim.on = grow === 1 && aim.off <= game.target.r;
}

// ---------- Every frame ----------

function land(p) {
  game.prev = game.at;
  game.at = p;
  game.move = null;
  game.holdLeft = 1;
  game.lastDirection = "";
  climber.nextHand = 1 - climber.nextHand;
  game.highest = Math.max(game.highest, p.h);
  if (p.kind === "platform") {
    game.mode = p.top ? "won" : "platform";
    if (p.top) endGame("You reached the top!");
  } else {
    game.mode = "hold";
  }
  pickTarget(false);
}

function fall(reason) {
  game.mode = "fall";
  game.aim = game.target = game.move = null;
  climber.vh = 60;
  climber.spin = 0;
  endGame(reason);
}

function endGame(reason) {
  game.over = true;
  game.overTime = 0;
  game.reason = reason;
  if (heightMetres() > game.best) {
    game.best = heightMetres();
    game.newBest = true;
    try { localStorage.setItem(BEST_KEY, game.best); } catch (e) { /* saving is turned off */ }
  }
}

function updateEagle(dt) {
  const p = game.at;
  if (game.mode === "platform" && !p.ground) {
    p.time += dt;   // kept for each platform, so hopping off and on again does not help
    if (!game.eagle && p.time > SETTINGS.eagleStrike - 1.3) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      game.eagle = { t: 0, dir, prey: p, x: -dir * 900, h: p.h + 420, z: 300 };
    }
  }
  const e = game.eagle;
  if (!e) return;
  e.t += dt / 1.3;
  if (e.t < 1) {
    // Swoop down from the side
    const s = flat(e.prey);
    e.x = mix(-e.dir * 760, s.x, e.t);
    e.h = mix(e.prey.h + 430, e.prey.h + 178, Math.sqrt(e.t)) - Math.sin(e.t * 3.14) * 45;
    e.z = mix(330, s.z + 6, e.t);
  } else {
    if (!e.checked) {
      e.checked = true;
      if (game.mode === "platform" && game.at === e.prey) {
        game.mode = "swept";
        game.aim = game.target = null;
        endGame("The eagle got you!");
      }
    }
    e.x += e.dir * 360 * dt;
    e.h += 190 * dt;
    e.z += 60 * dt;
    if (Math.abs(e.x) > 1300 && game.mode !== "swept") game.eagle = null;
  }
}

function update(dt) {
  view.time += dt;
  if (game.mode === "title") { updateClimber(dt); return; }
  game.closeUp *= Math.exp(-3.5 * dt);
  game.messageTime -= dt;
  game.swing = Math.max(0, game.swing - dt);
  if (game.over) game.overTime += dt;

  if (game.mode === "hold") {
    const seconds = mix(SETTINGS.holdSecondsWeak, SETTINGS.holdSecondsStrong, game.strength / 100);
    const extra = 1 + Math.max(0, game.at.h / PX - SETTINGS.hardMetres) / 1000;
    game.holdLeft -= (dt / seconds) * extra;
    if (game.holdLeft <= 0) fall("Your grip gave out!");
  } else if (game.mode === "platform") {
    game.strength = Math.min(100, game.strength + SETTINGS.restPerSecond * dt);
  } else if (game.mode === "reach" || game.mode === "dyno") {
    game.move.t = Math.min(1, game.move.t + dt / game.move.seconds);
  }

  growTree(climber.h + 2000);

  // The camera follows the climber up and around the tree
  const focus = game.move ? game.move.to : game.at;
  const before = flat(focus);
  view.cam += (focus.camA - view.cam) * (1 - Math.exp(-5 * dt));
  const after = flat(focus);
  shiftClimber(after.x - before.x, after.z - before.z);
  let goal = climber.h - 40;
  if (game.mode === "fall") goal = Math.max(goal, game.at.h - 260);
  if (game.mode === "swept") goal = game.at.h + 60;
  view.h += (goal - view.h) * (1 - Math.exp(-4.5 * dt));

  updateEagle(dt);
  if (game.aim) updateAim(dt);
  updateClimber(dt);

  if (game.move && game.move.t >= 1) {
    if (game.move.caught) {
      if (game.mode === "dyno") game.swing = 0.55;
      land(game.move.to);
    } else {
      fall("You missed the dyno!");
    }
  }
}

// ---------- Drawing ----------

const FONT = "'Segoe UI', system-ui, sans-serif";

function text(words, x, y, size, colour, align = "center", weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = colour;
  ctx.fillText(words, x, y);
}

function panel(x, y, w, h) {
  ctx.fillStyle = "rgba(18,24,18,.68)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function ring(x, y, r, colour, width, dash) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.lineDashOffset = -view.time * 14;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.setLineDash([]);
}

function drawTargets() {
  if (!canMove()) return;
  for (const p of reachable(game.at)) {
    if (p === game.target) continue;
    const s = toScreen(holdFace(p));
    ring(s.x, s.y, p.r * ZOOM + 6, isDyno(game.at, p) ? "rgba(255,190,80,.75)" : "rgba(255,250,225,.75)", 2, [3, 5]);
  }
  if (!game.target) return;
  const s = toScreen(holdFace(game.target)), dyno = isDyno(game.at, game.target);
  const on = game.aim && game.aim.on;
  const colour = on ? "#57e86b" : dyno ? "#ffb13d" : "#fffbe6";
  if (on) {
    ctx.fillStyle = "rgba(87,232,107,.35)";
    ctx.beginPath(); ctx.arc(s.x, s.y, game.target.r * ZOOM + 5, 0, 7); ctx.fill();
  }
  ring(s.x, s.y, game.target.r * ZOOM + 5, "rgba(20,14,8,.6)", 6);
  ring(s.x, s.y, game.target.r * ZOOM + 5, colour, 3.5);
  if (dyno && !game.aim) {
    panel(s.x - 27, s.y - 50, 54, 20);
    text("DYNO", s.x, s.y - 40, 13, colour);
  }
}

function drawAimLine() {
  const aim = game.aim;
  if (!aim) return;
  const colour = aim.on ? "#57e86b" : "#ffffff";
  const a = toScreen(aim.from), b = toScreen(aim.to);
  const count = Math.max(2, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 13));
  for (let i = 1; i <= count; i++) {
    const t = i / count, last = i === count;
    ctx.fillStyle = colour;
    ctx.strokeStyle = "rgba(20,14,8,.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mix(a.x, b.x, t), mix(a.y, b.y, t), last ? 8 : 3.6, 0, 7);
    ctx.stroke();
    ctx.fill();
  }
}

function drawGripRing() {
  if (game.mode !== "hold") return;
  const s = toScreen(holdFace(game.at)), left = game.holdLeft;
  const colour = left > 0.5 ? "#f4f1df" : left > 0.25 ? "#ffb13d" : "#ff4b3a";
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(20,14,8,.55)";
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(s.x, s.y, 31, 0, 7); ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(s.x, s.y, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(left, 0, 1)); ctx.stroke();
}

function key(label, x, y, w) {
  ctx.strokeStyle = "#e9e4d0";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 11, w, 22, 5); ctx.stroke();
  text(label, x, y + 1, 12, "#fffbe6");
}

function drawHud() {
  // Height and score
  panel(W / 2 - 80, 14, 160, 62);
  text(`${heightMetres()}m`, W / 2, 35, 22, "#fffbe6");
  text(`Score: ${score().toLocaleString("en-US")}`, W / 2, 59, 14, "#ffd98a");

  // Controls and strength
  const x = W / 2 - 240;
  panel(x + 70, H - 104, 340, 92);
  ["W", "A", "S", "D"].forEach((k, i) => key(k, x + 96 + i * 26, H - 84, 22));
  text("choose", x + 194, H - 83, 13, "#fffbe6", "left", 600);
  key("SPACE", x + 283, H - 84, 54);
  text("hold to aim", x + 317, H - 83, 13, "#fffbe6", "left", 600);
  text("Let go when the line turns green", W / 2, H - 58, 13, "#a9efb0", "center", 600);
  text("STRENGTH", x + 92, H - 30, 13, "#fffbe6", "left");
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath(); ctx.roundRect(x + 170, H - 37, 218, 14, 7); ctx.fill();
  const s = game.strength / 100;
  if (s > 0.01) {
    ctx.fillStyle = s > 0.5 ? "#8fd45a" : s > 0.25 ? "#ffb13d" : "#ff4b3a";
    ctx.beginPath(); ctx.roundRect(x + 170, H - 37, Math.max(14, 218 * s), 14, 7); ctx.fill();
  }

  if (game.mode === "platform" && !game.at.ground && game.at.time > SETTINGS.eagleWarning) {
    ctx.fillStyle = Math.sin(view.time * 12) > 0 ? "#e13a28" : "#a82417";
    ctx.beginPath(); ctx.roundRect(W / 2 - 128, 96, 256, 38, 10); ctx.fill();
    text("Eagle coming! Keep climbing!", W / 2, 116, 16, "#fff");
  } else if (game.messageTime > 0 && !game.over) {
    panel(W / 2 - 125, 98, 250, 34);
    text(game.message, W / 2, 116, 16, "#fffbe6");
  }
}

function drawTitle() {
    ctx.shadowColor = "rgba(10,25,10,.8)";
  ctx.shadowBlur = 14;
  text("GIRTH BOSS", W / 2, 92, 66, "#fffbe6", "center", 800);
  text("Climb the giant tree, up to space and beyond", W / 2, 146, 19, "#ffe9b8", "center", 700);
  ctx.shadowBlur = 0;
  // Beside the tree if there is room, else at the bottom
  const beside = W > 1130;
  const x = beside ? W / 2 + 375 : W / 2, y = beside ? 330 : H - 290;
  panel(x - 180, y, 360, 212);
  const lines = [
    "Choose a hold with W A S D.",
    "Press the same key again for the next one.",
    "Hold SPACE to aim. Let go on green.",
    "Orange rings are dynos: far, fast, risky.",
    "Your grip runs out, so keep moving.",
    "Rest on platforms, but watch for the eagle!",
  ];
  lines.forEach((l, i) => text(l, x, y + 24 + i * 33, 16, "#fffbe6", "center", 600));
  if (Math.sin(view.time * 4) > -0.5) text("Click or press SPACE to start", W / 2, H - 62, 26, "#8df29b");
  if (game.best) text(`Best climb: ${game.best}m`, W / 2, H - 26, 16, "#ffe2a0", "center", 600);
}

function drawGameOver() {
  const t = clamp((game.overTime - 0.5) * 2.5, 0, 1);
  if (t <= 0) return;
  ctx.globalAlpha = t;
  ctx.fillStyle = "rgba(10,14,20,.5)";
  ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 190, 270, 380, 250);
  text(game.reason, W / 2, 315, 27, game.mode === "won" ? "#8df29b" : "#fffbe6", "center", 800);
  text(`${heightMetres()}m`, W / 2, 374, 52, "#ffbf4d", "center", 800);
  text(`Score: ${score().toLocaleString("en-US")}`, W / 2, 420, 18, "#fffbe6");
  text(game.newBest ? "New best climb!" : `Best climb: ${game.best}m`, W / 2, 448, 16, "#ffe2a0", "center", 600);
  text("Press SPACE to climb again", W / 2, 490, 18, "#8df29b");
  ctx.globalAlpha = 1;
}

// How big things on the tree look: screen size of one unit
const ZOOM = 1.2;

function draw() {
  updateWorld();
  drawClimberModel();
  drawEagleModel();
  renderer.render(scene, camera);

  ctx.clearRect(0, 0, W, H);
  if (game.mode === "title") { drawTitle(); return; }
  drawTargets();
  drawGripRing();
  drawAimLine();
  drawHud();
  if (game.over) drawGameOver();
}

// On slower computers the 3D picture is made less sharp until the game runs smoothly
let detail = 1;
let slowTime = 0;
function checkSpeed(seconds) {
  if (seconds > 0.25) return;   // the tab was in the background
  slowTime = clamp(slowTime + (seconds > 0.03 ? seconds : -seconds), 0, 2);
  if (slowTime < 2 || detail < 0.5) return;
  detail *= 0.75;
  slowTime = 0;
  resize();
}

function resize() {
  const wide = window.innerWidth, tall = window.innerHeight;
  const sharp = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(sharp * detail);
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

newGame();
game.mode = "title";

let lastTime = performance.now();
function loop(now) {
  // Long pauses (another tab was open) count as one short frame
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  checkSpeed((now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
