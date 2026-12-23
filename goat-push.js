// Knock the goat off its rock before it knocks you off.
// When you grab a goat's rock, an arrow slides along a line. Press space while it points at the red part.
// This file adds to goats.js and game.js, so it has to come after them.

const GOAT_PUSH = {
  red: 0.08,       // how much of the line is red (0.08 = 8%)
  seconds: 0.68,   // for the arrow to get from one end to the other
  passes: 3,       // the goat pushes when the arrow has crossed this many times
  start: 0.45,     // seconds before the arrow starts to move
  coins: 5,        // what you get for a goat
};
let duel = null;          // { goat, t, red, result, left }
const flyingGoats = [];

// Where the arrow is, from 0 to 1
function duelArrow() {
  const passes = Math.max(0, duel.t - GOAT_PUSH.start) / GOAT_PUSH.seconds, t = passes % 2;
  return t < 1 ? t : 2 - t;
}

function stopArrow() {
  if (duel.result || duel.t < GOAT_PUSH.start) return;
  duel.stopped = duelArrow();
  duel.result = Math.abs(duel.stopped - duel.red) <= GOAT_PUSH.red / 2 ? "won" : "lost";
  duel.shown = 0;
  if (duel.result === "won") knockOff(duel.goat);
  else sound.no();
}

function knockOff(g) {
  const { rock } = g, s = flat(rock);
  tree.goats = tree.goats.filter((other) => other !== g);
  rock.goat = false;   // from now on it is a hold like any other
  rock.perch = true;
  flyingGoats.push({ g, t: 0, side: Math.sign(s.x - body.chest.p.x) || g.dir });
  for (let i = 0; i < GOAT_PUSH.coins; i++) takeCoin({ a: rock.a + ((i - 2) * 22) / R, h: rock.h + 60 + (i % 2) * 18, rad: R + 60 }, i);
  sound.goat(1.2);
  sound.bigGrab();
  puff(new THREE.Vector3(s.x, s.h + 40, s.z + 40), 16, { size: 20, speed: 170 });
  body.chest.v.y += 130;
  cam.shake = 8;
  game.speed = 0.15;   // the world stops for a blink
  game.holdLeft = 1;
  say(`Goat knocked off! +${GOAT_PUSH.coins} coins`);
}

{
  const before = { updateGoats, pressSpace, pickTarget, drawTargets, drawGoats, drawHud, gripPoint, newGame };

  newGame = (seed) => { duel = null; flyingGoats.length = 0; before.newGame(seed); };
  updateGoats = (dt) => {
    const goat = game.mode === "hold" && tree.goats.find((g) => g.rock === game.at);
    if (goat && !duel) duel = { goat, t: 0, red: 0.36 + Math.random() * 0.28, result: null, left: game.holdLeft };
    if (duel) {
      duel.t += dt;
      if (duel.result) duel.shown += dt;
      else if (!goat) duel = null;
      else if (duel.t > GOAT_PUSH.start + GOAT_PUSH.seconds * GOAT_PUSH.passes) Object.assign(duel, { result: "slow", stopped: duelArrow(), shown: 0 });
      if (duel && !duel.result) {
        duel.goat.push = Math.min(duel.goat.push, 0.3);   // it puts its head down and waits
        game.holdLeft = duel.left;
        game.target = game.aim = null;
      }
      if (duel && duel.shown > 0.9) { duel = null; }
      if (duel && duel.result === "won" && !game.target) suggestTarget();
    }
    before.updateGoats(dt);
    for (const f of flyingGoats) f.t += dt;
    while (flyingGoats.length && flyingGoats[0].t > 4) flyingGoats.shift().g.root.visible = false;
  };
  pressSpace = () => { if (duel && duel.result !== "won" && !game.over) stopArrow(); else before.pressSpace(); };
  pickTarget = (pressed) => { if (!duel || duel.result === "won") before.pickTarget(pressed); };
  drawTargets = () => { if (!duel || duel.result === "won") before.drawTargets(); };
  // The hand still holds the front of the flat rock when the goat is gone
  gripPoint = (p, ...more) => before.gripPoint(p.perch ? { ...p, goat: true } : p, ...more);

  drawGoats = () => {
    before.drawGoats();
    for (const { g, t, side } of flyingGoats) {
      const { root, rock } = g;
      root.position.copy(place(rock.a + (side * t * 210) / R, R + 40 + t * 330, rock.h + 2 + 260 * t - 620 * t * t));
      root.rotation.set(t * 5, rock.a + (g.dir > 0 ? -1.2 : Math.PI + 1.2), -side * t * 4, "YXZ");
    }
  };
  drawHud = () => { before.drawHud(); if (duel && !game.over) drawDuel(); };
}

function drawDuel() {
  const wide = Math.min(470, W - 100), x0 = W / 2 - wide / 2, y = H - (!touch.on ? 178 : camera.aspect < 1 ? 455 : 400),   // above the buttons on a phone
    shown = duel.result ? duel.shown : 0, won = duel.result === "won";
  const at = x0 + (duel.result ? duel.stopped : duelArrow()) * wide, ink = "#33200f", cream = "#fff6df";
  ctx.save();
  ctx.globalAlpha = Math.min(1, duel.t * 6, (0.9 - shown) * 5 + 0.01);
  if (duel.result === "lost") ctx.translate(Math.sin(shown * 60) * 7 * Math.max(0, 1 - shown * 4), 0);
  if (touch.on) {
    // Bigger on a phone on its side, where everything is small
    const big = clamp(560 / window.innerHeight, 1, 1.5);
    ctx.translate(W / 2, y); ctx.scale(big, big); ctx.translate(-W / 2, -y);
  }
  ctx.textAlign = "center";
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.fillStyle = "rgba(43,25,13,.86)";
  ctx.beginPath(); ctx.roundRect(x0 - 38, y - 66, wide + 76, 140, 24); ctx.fill();

  ctx.font = "800 25px 'Roboto Condensed', sans-serif";
  ctx.fillStyle = won ? "#8dea62" : duel.result ? "#ff7a5c" : cream;
  ctx.fillText(won ? "Got it!" : duel.result === "lost" ? "Missed!" : duel.result ? "Too slow!" : hint("Press Space on the red to knock the goat off", "Tap the round button on the red"), W / 2, y - 31);

  // The line
  ctx.strokeStyle = ink; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + wide, y); ctx.stroke();
  ctx.strokeStyle = cream; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + wide, y); ctx.stroke();
  // The red part
  const red = GOAT_PUSH.red * wide, left = x0 + duel.red * wide - red / 2;
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.roundRect(left - 4, y - 19, red + 8, 38, 9); ctx.fill();
  ctx.fillStyle = won ? "#8dea62" : "#ff3b25";
  ctx.beginPath(); ctx.roundRect(left, y - 15, red, 30, 6); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.35)";
  ctx.beginPath(); ctx.roundRect(left + 4, y - 11, red - 8, 7, 3.5); ctx.fill();

  // The arrow, pointing up at the line
  const top = y + 22;
  ctx.beginPath();
  ctx.moveTo(at, top); ctx.lineTo(at + 17, top + 23); ctx.lineTo(at + 6, top + 19); ctx.lineTo(at + 5, top + 42);
  ctx.lineTo(at - 5, top + 42); ctx.lineTo(at - 6, top + 19); ctx.lineTo(at - 17, top + 23); ctx.closePath();
  ctx.strokeStyle = ink; ctx.lineWidth = 8; ctx.stroke();
  ctx.fillStyle = won ? "#8dea62" : duel.result ? "#ff7a5c" : "#ffc83d"; ctx.fill();

  // One dot for each time the arrow still crosses
  const over = Math.floor(Math.max(0, duel.t - GOAT_PUSH.start) / GOAT_PUSH.seconds);
  for (let i = 0; i < GOAT_PUSH.passes; i++) {
    ctx.fillStyle = i < GOAT_PUSH.passes - over ? "#ffc83d" : "rgba(255,246,223,.2)";
    ctx.beginPath(); ctx.arc(x0 + wide + 14, y + 28 + i * 15, 4.5, 0, 7); ctx.fill();
  }
  ctx.restore();
}
