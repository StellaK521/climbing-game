// After a race: the first three climbers stand on tree stumps at the bottom of the tree, beside the results.

const podium = { on: false, spot: { x: 0, z: 0 }, group: null, racers: [], shown: false, coming: null };

// When you try a race on your own (?race), these climbers are made up. "behind" is how many seconds after you they finish.
const PRETEND_RACERS = [
  { name: "Player 2", behind: 9, look: { who: "boy", build: 3, skin: 1, colour: 3, hair: "curls", shoes: 1, wearing: { pants: "pants-navy", top: "top-blue", hat: "hat-none", eyes: "eyes-none" } } },
  { name: "Player 3", behind: 41, look: { who: "girl", build: 1, skin: 5, colour: 0, hair: "afro", shoes: 1, wearing: { pants: "shorts-violet", top: "top-sun", hat: "hat-none", eyes: "eyes-none" } } },
  { name: "Player 4", metres: 87, look: { who: "boy", build: 0, skin: 3, colour: 1, hair: "buzz", shoes: 1, wearing: { pants: "pants-storm", top: "top-keep", hat: "hat-beanie", eyes: "eyes-none" } } },
];
const RACER_COLOURS = ["#ffb02e", "#4f8dff", "#9be15d", "#ff6b3d"];
const PLACES = ["1st", "2nd", "3rd", "4th"];

// Where everyone stands, seen from the front. The first is in the middle, and the fourth stands on the grass beside them.
const STUMPS = [
  { x: 0, high: 100, wide: 62, colours: ["#ffe08a", "#e0a01e"] },
  { x: -132, high: 74, wide: 58, colours: ["#f4f6f8", "#a3adb8"] },
  { x: 132, high: 52, wide: 58, colours: ["#f0b98a", "#a8622c"] },
  { x: 262, high: 0 },
];

// ---------- The stumps ----------

function makePodium() {
  const group = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ map: barkMaterial.map, normalMap: barkMaterial.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.92 });
  const rings = new THREE.MeshStandardMaterial({ roughness: 0.85, map: makeTexture(makeCanvas(256, 256, (g, w) => {
    g.fillStyle = "#e2bd85";
    g.fillRect(0, 0, w, w);
    for (let r = w / 2; r > 3; r -= 7) {
      g.strokeStyle = `rgba(140, 88, 42, ${0.28 + 0.2 * Math.sin(r)})`;
      g.lineWidth = 2.2;
      g.beginPath();
      for (let a = 0; a <= 64; a++) { const t = (a / 64) * Math.PI * 2, d = r + Math.sin(t * 3 + 1) * 2 + Math.sin(t * 5) * 1.2; g.lineTo(w / 2 + Math.cos(t) * d, w / 2 + Math.sin(t) * d); }
      g.stroke();
    }
  })) });
  const add = (shape, material, x, y, z) => {
    const m = new THREE.Mesh(shape, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };
  STUMPS.forEach(({ x, high, wide, colours }, i) => {
    if (!high) return;
    // A little wider at the bottom, and not perfectly round
    const deep = 20, side = new THREE.CylinderGeometry(wide, wide, high + deep, 56, 8, true), { position, uv } = side.attributes;
    for (let k = 0; k < position.count; k++) {
      const y = position.getY(k), a = Math.atan2(position.getX(k), position.getZ(k)), low = 0.5 - y / (high + deep);
      const r = wide * (1 + 0.16 * low ** 3) + (Math.sin(a * 5 + i) + Math.sin(a * 11 + i * 2) * 0.6) * (0.6 + 2.4 * low);
      position.setXYZ(k, Math.sin(a) * r, y, Math.cos(a) * r);
      uv.setXY(k, uv.getX(k), (y + i * 90) / 260);
    }
    side.computeVertexNormals();
    add(side, bark, x, (high - deep) / 2, 0);
    add(new THREE.CylinderGeometry(wide + 1.5, wide + 1.5, 5, 56), rings, x, high - 2.4, 0);
    // The number, on a round medal
    const face = makeTexture(makeCanvas(256, 256, (g, w) => {
      const shine = g.createLinearGradient(0, 0, w, w);
      shine.addColorStop(0, colours[0]);
      shine.addColorStop(1, colours[1]);
      g.fillStyle = shine;
      g.fillRect(0, 0, w, w);
      g.strokeStyle = "rgba(70, 40, 10, .45)";
      g.lineWidth = 8;
      g.beginPath(); g.arc(w / 2, w / 2, w * 0.41, 0, 7); g.stroke();
      g.fillStyle = "#3a2317";
      g.font = "150px 'Lilita One', 'Arial Black', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(i + 1, w / 2, w / 2 + 8);
    }));
    const size = 19, metal = { roughness: 0.4, metalness: 0.15 };
    const medal = add(new THREE.CylinderGeometry(size, size, 5, 40), [new THREE.MeshStandardMaterial({ color: colours[1], ...metal }), new THREE.MeshStandardMaterial({ map: face, ...metal })], x, high - 28, wide + 4);
    medal.rotation.set(Math.PI / 2, Math.PI / 2, 0);
  });
  rig.add(group);
  return group;
}

// ---------- Going there ----------

// The fastest first. Who did not reach the finish comes after that, the highest first.
const inOrder = (racers) => [...racers].sort((a, b) => (a.seconds ?? Infinity) - (b.seconds ?? Infinity) || (b.metres || 0) - (a.metres || 0));

const pretendResults = () => inOrder([{ name: "You", you: true, seconds: race.time }, ...PRETEND_RACERS.map((r) => ({ ...r, seconds: r.metres ? undefined : race.time + r.behind }))]);

// Climbers that nobody uses are kept, because making one takes a moment
const spareClimbers = [];
function takeClimber(look) {
  const c = spareClimbers.pop() || makeClimber();
  asClimber(c, () => dressModel(look));
  return c;
}
function leaveClimber(c) {
  c.model.root.visible = false;
  spareClimbers.push(c);
}

// A cloud covers the screen while everyone goes back to the bottom of the tree. Who has no climber yet is dressed meanwhile, one by one.
function goToPodium(racers) {
  podium.coming = { t: 0, racers };
  game.over = true;
}
function toPodium(dt) {
  const { coming } = podium;
  if (race.won && game.overTime < 2.2) return;
  $("cloud").classList.add("show");
  coming.t += dt;
  if (coming.t < 0.3) return;
  podium.group = podium.group || makePodium();
  const next = coming.racers.find((r) => !r.you && !r.climber);
  if (next) Object.assign(next, { climber: takeClimber(next.look), borrowed: true });
  else openPodium(coming.racers);
}

function openPodium(racers) {
  newGame(tree.seed);   // back at the bottom of the same tree
  podium.group.visible = true;
  podium.on = true;
  Object.assign(game, { over: true });
  lineUp(racers, "podium", STUMPS);
  podium.group.position.set(podium.spot.x, 0, podium.spot.z);
  for (let i = 0; i < 20; i++) racers.forEach((r, place) => asRacer(r, () => cheer(place, 1 / 60)));
  $("cloud").classList.remove("show");
  showScreen("podium");
  throwConfetti(_cheer.set(podium.spot.x, 350, podium.spot.z + 60), 110);
}

// Puts climbers side by side in front of the tree, facing you
function lineUp(people, mode, spots) {
  podium.racers = people;
  Object.assign(game, { mode, spinView: 0 });
  view.cam = 0;
  view.h = game.at.h + STAND - 20;
  const s = flat({ a: 0, rad: R + 175, h: 0 });
  podium.spot = { x: s.x, z: s.z };
  people.forEach((r, i) => asRacer(r, () => {
    model.root.visible = true;
    if (model.root.parent !== rig) rig.add(model.root);   // back from the race
    model.root.position.set(0, 0, 0);
    model.root.rotation.set(0, 0, 0);
    const { x, high } = spots[i], put = (w, dx, y, dz) => { w.p.set(s.x + x + dx, high + y, s.z + dz); w.v.set(0, 0, 0); };
    put(body.chest, 0, STAND - 2, 0);
    put(body.hips, 0, STAND - 47, 3);
    body.hands.forEach((w, k) => put(w, k ? 31 : -31, STAND - 48, 5));
    body.feet.forEach((f, k) => { f.step = f.place = null; put(f, k ? FEET_APART : -FEET_APART, 8, k ? 2 : -2); });
    body.turn = Math.PI;
    body.clap = null;
    body.tilt = 0;
    model.tails.forEach((t) => t.links.forEach((l) => { l.ready = false; }));
  }));
  cam.ready = false;
}

function closePodium() {
  for (const r of podium.racers) {
    asRacer(r, () => { body.clap = null; });
    if (r.climber) r.climber.model.root.visible = false;
    if (r.borrowed) leaveClimber(r.climber);
  }
  podium.on = podium.shown = false;
  podium.coming = null;
  podium.racers = [];
  if (podium.group) podium.group.visible = false;
  document.documentElement.classList.remove("race-over");
  drawAgain("Climb again ");
}

const asRacer = (r, act) => (r.you ? act() : asClimber(r.climber, act));

// ---------- On the podium ----------

const _cheer = new THREE.Vector3();

// Clapping: the elbows stay beside the ribs. One hand is held up, and the other one does most of the work.
const CLAPS = 3.5;   // in a second
const HELD = { side: -1, fingers: [0.2, 0.62, 0.78], out: 4, up: 0, wrist: 0.1 };
const STRIKING = { side: 1, fingers: [-0.12, 0.93, 0.36], out: 13, up: 3, wrist: 0.35 };
const PALM = { along: 10, deep: 3.2 };   // from the wrist to the middle of the palm, and to the skin there
const _palm = new THREE.Vector3();
function clap(t, chest) {
  const { hands } = body, beats = t * CLAPS + 0.3 * Math.sin(t * 1.3), n = Math.floor(beats), u = Math.max(0, (beats - n) / 0.9 - 0.11);
  // Together for a moment, slowly apart, and faster and faster back. No two claps are just as wide.
  const wide = (k) => 0.82 + 0.18 * Math.sin(k * 2.4);
  const apart = Math.sin(Math.PI * Math.min(1, u) ** 1.35) * wide(n);
  const now = body.clap || (body.clap = [0, 1].map(() => ({ fingers: new THREE.Vector3(), back: new THREE.Vector3() })));
  now.nod = 0.05 * (1 - apart);
  now.look = Math.sin(t * 1.1) > 0.1 ? Math.sign(podium.spot.x - chest.p.x) * 0.5 : 0;   // looks at the winner now and then
  [HELD, STRIKING].forEach(({ side, fingers, out, up, wrist }, i) => {
    const { fingers: f, back } = now[i], open = apart * wrist;
    f.set(...fingers).normalize();
    // The palm turns up and forward a little while the hands are apart
    back.set(side, 0, 0).addScaledVector(f, -side * f.x).normalize();
    f.multiplyScalar(Math.cos(open)).addScaledVector(back, Math.sin(open)).normalize();
    back.addScaledVector(f, -back.dot(f)).normalize();
    _palm.set(chest.p.x + side * out * apart, chest.p.y - 3 + up * apart, chest.p.z + 42);
    hands[i].p.copy(_palm).addScaledVector(f, -PALM.along).addScaledVector(back, PALM.deep);
    hands[i].v.set(0, 0, 0);
  });
}

// The first jumps with both arms up, the second waves, and the others clap
function cheer(place, dt) {
  const { chest, hands, feet } = body, { x, high } = STUMPS[place], cx = podium.spot.x + x, cz = podium.spot.z, t = view.time + place * 1.7;
  const beat = t % 3.2, hop = place === 0 && beat < 1.1 ? Math.abs(Math.sin((beat / 1.1) * Math.PI * 2)) * 17 : 0;
  const dip = place === 0 && beat < 1.3 ? 5 * (1 - hop / 17) * smooth((1.3 - beat) / 0.2) : 0;   // the knees bend a little between two jumps
  _cheer.set(cx, high + STAND - 2 + Math.sin(t * 2.2) * 1.2 + hop - dip, cz);
  spring(chest, _cheer, 420, 34, dt);
  hipsFollow(dt);
  feet.forEach((f, i) => { _cheer.set(cx + (i ? FEET_APART : -FEET_APART), high + 8 + hop, cz + (i ? 2 : -2)); glide(f, _cheer, 40, dt); });
  const hand = (i, dx, y, dz, speed = 10) => follow(hands[i], _cheer.set(chest.p.x + (i ? dx : -dx), chest.p.y + y, cz + dz), speed, dt);
  if (place === 0) for (const i of [0, 1]) hand(i, 40 + Math.sin(t * 5 + i) * 3, 64 + Math.sin(t * 5) * 4, 4);
  else if (place === 1) {
    hand(0, 31, -45, 2);
    follow(hands[1], wavingHand(t, cz, _cheer), 10, dt);
  } else {
    clap(t, chest);
  }
}

function updatePodium(dt) {
  game.overTime += dt;
  podium.racers.forEach((r, place) => asRacer(r, () => cheer(place, dt)));
  updateConfetti(dt);
  if (podium.shown || game.overTime < 1.4) return;
  podium.shown = game.scored = true;
  showResults();
  showScreen("over");
  sound.best();
}

// The player is drawn with everything else, this draws the others
function drawPodium() {
  for (const r of podium.racers) if (r.climber) asClimber(r.climber, drawClimberModel);
}

// A name above every head
function drawNames() {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 20px 'Roboto Condensed', sans-serif";
  for (const r of podium.racers) asRacer(r, () => {
    const s = toScreen(_cheer.set(0, 48, 0).add(model.head.position)), wide = ctx.measureText(r.name).width + 24;
    ctx.fillStyle = "rgba(38, 22, 14, .8)";
    ctx.beginPath(); ctx.roundRect(s.x - wide / 2, s.y - 15, wide, 30, 15); ctx.fill();
    ctx.fillStyle = r.you ? "#ffc93c" : "#fff6df";
    ctx.fillText(r.name, s.x, s.y + 1);
  });
}

// The big button is the same one as after a normal climb, so closePodium puts it back
function drawAgain(words, waits = false) {
  const button = $("again");
  button.disabled = waits;
  button.firstChild.textContent = words;
  button.lastElementChild.hidden = waits;
}

function showResults() {
  const { racers } = podium, mine = racers.findIndex((r) => r.you), you = racers[mine], [first] = racers, box = $("over");
  const behind = Math.floor(you.seconds) - Math.floor(first.seconds);
  document.documentElement.classList.add("race-over");
  box.querySelector("h2").textContent = mine ? `${first.name} wins!` : "You won the race!";
  box.querySelector(".record").textContent = !mine ? `Your time: ${raceClock(you.seconds)}`
    : you.seconds === undefined ? `You were ${PLACES[mine]}` : `You were ${PLACES[mine]}, ${behind} ${behind === 1 ? "second" : "seconds"} behind`;
  $("results").replaceChildren(...racers.map((r, i) => {
    const line = document.createElement("li"), add = (tag, words) => { const e = document.createElement(tag); e.textContent = words; line.append(e); return e; };
    if (r.you) line.className = "you";
    add("b", PLACES[i]);
    add("i", "").style.background = r.colour || RACER_COLOURS[i];
    add("em", r.name);
    add("span", r.seconds === undefined ? `${r.metres}m` : raceClock(r.seconds));
    return line;
  }));
  const waits = party.on && !party.host;
  drawAgain(waits ? "Waiting for the next race" : "Race again ", waits);
  $("over-leave").hidden = !party.on;
}
