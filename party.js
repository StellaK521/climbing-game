// Racing friends. One player makes a party and gets a code, the others join with it.
// The browsers are connected directly with PeerJS. Its server only introduces them to each other, with the code.
// Some networks block that. Then the messages go through a relay of our own, if "partyRelay" in settings.js has its address (relay.js).
//
// The player who made the party is the host: the others only talk to the host, who tells everyone what happens.
// Everyone grows the same tree from the same seed, so only heights and times are sent, and poses to see each other climb (friends.js).

const PARTY_MOST = 4, PARTY_VERSION = 5;   // a new one when older games would race with other rules
const PARTY_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";   // without I and O, which look like 1 and 0
const PARTY_ID = "dyno-dash-";
const PARTY_QUIET = 15;    // seconds without a word before someone counts as gone
const LOBBY_SPOTS = [-50, 57, 164, 271].map((x) => ({ x, high: 0 }));

const party = {
  on: false, host: false, racing: false, busy: false, code: "", me: "",
  peers: [],      // the ways we are connected: with PeerJS, through the relay, or for the host both
  people: [],     // { id, name, look, you, climber, metres, seconds, racing }, the host first
  links: {},      // the host's connections by id, or for the others only "host"
  seed: 0, startAt: 0, endAt: 0, try: 0,
};

// ---------- Checking what others send ----------

const cleanName = (name) => String(name ?? "").replace(/[^\p{L}\p{N} .'!-]/gu, "").trim().slice(0, 12) || "Climber";
const cleanNumber = (n, most) => (Number.isFinite(n) ? clamp(n, 0, most) : 0);
function cleanLook(look) {
  const l = look && typeof look === "object" ? look : {}, who = l.who === "boy" ? "boy" : "girl", wearing = {};
  const first = { pants: "pants-jeans", top: "top-tank", hat: "hat-none", eyes: "eyes-none", boots: "boots-none" };
  for (const slot in first) {
    const id = l.wearing?.[slot], item = clothesById(NEW_BOOTS[id] || id);
    wearing[slot] = item && item.slot === slot && canWear(item, who) ? item.id : first[slot];
  }
  return {
    who, wearing, build: whole(l.build, BUILDS.length - 1), skin: whole(l.skin, SKINS.length - 1), colour: whole(l.colour, HAIR_COLOURS.length - 1),
    hair: HAIRS.some((h) => h.id === l.hair) ? l.hair : "buzz", shoes: whole(l.shoes, SETTINGS.stepPrices.shoes.length),
  };
}
function myLook() {
  const who = save.who || "girl", { skin, colour, hair } = save.look, { pants, top, hat, eyes, boots } = save.wearing;
  return cleanLook({ who, build: currentBuild(), skin, colour, hair: hair[who], shoes: shoePair(), wearing: { pants, top, hat, eyes, boots } });
}
const personIn = (id) => party.people.find((p) => p.id === id);

// ---------- Connecting ----------

const partyWords = (words) => { $("party-words").textContent = words; };

// PeerJS is only loaded by who wants to race
let peerLoading = null;
function loadPeer() {
  peerLoading = peerLoading || new Promise((done, fail) => {
    const s = document.createElement("script");
    s.src = "peerjs.js";
    s.onload = done;
    s.onerror = () => { peerLoading = null; s.remove(); fail(new Error("not loaded")); };
    document.head.append(s);
  });
  return peerLoading;
}
const newPeer = (id) => (SETTINGS.partyServer ? new Peer(id, SETTINGS.partyServer) : new Peer(id));

const PEER_TROUBLE = {
  "peer-unavailable": "There is no party with that code. Check the letters, or ask your friend for a new code.",
  "host-away": "Your friend's game is not open right now. Ask them to go back to it, then join again.",
  "party-full": "This party is full.",
  "browser-incompatible": "This browser cannot race friends. Try a newer one.",
};
const NO_SERVICE = "The party service cannot be reached. Check your internet, or try again in a minute.";
const BLOCKED = "Your computers could not connect. Some school, work and phone networks block this. Try another network.";

// Everything a try starts is forgotten when a newer one begins, or when you go back
function beginTry(words) {
  dropPeer();
  partyWords(words);
  $("party").classList.add("busy");
  return ++party.try;
}
function failTry(words) {
  leaveParty(words);
  sound.no();
}
function dropPeer() {
  party.try++;
  const { peers } = party;
  Object.assign(party, { peers: [], links: {} });
  for (const peer of peers) peer.destroy();
}

// The host can be reached both ways. Everyone who joins tries directly first, and through the relay when that does not work.
async function makeParty(tries = 0) {
  const now = beginTry("Making a party…"), trying = new Set();
  const code = Array.from({ length: 5 }, () => PARTY_LETTERS[Math.floor(Math.random() * PARTY_LETTERS.length)]).join("");
  const listen = (peer) => {
    trying.add(peer);
    party.peers.push(peer);
    peer.on("open", () => {
      if (now !== party.try || party.on) return;
      Object.assign(party, { on: true, host: true, code, me: "host" });
      party.people = [newPerson("host", myName(), myLook())];
      openLobby();
    });
    peer.on("connection", (link) => { if (now === party.try) welcome(link); });
    peer.on("disconnected", () => { setTimeout(() => { if (now === party.try && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });   // so that others can still join
    peer.on("error", (e) => {
      if (now !== party.try || party.on) return;
      trying.delete(peer);
      if (e.type === "unavailable-id" && tries < 5) makeParty(tries + 1);   // someone else has this code
      else if (!trying.size) failTry(PEER_TROUBLE[e.type] || NO_SERVICE);
    });
  };
  trying.add(null);   // PeerJS itself, while it loads
  if (SETTINGS.partyRelay) listen(new RelayPeer(PARTY_ID + code));
  let loaded = true;
  try { await loadPeer(); } catch (e) { loaded = false; }
  if (now !== party.try) return;
  if (loaded) listen(newPeer(PARTY_ID + code));
  trying.delete(null);
  if (!trying.size && !party.on) failTry(NO_SERVICE);
}

const RELAY_AFTER = 4000;   // milliseconds a direct connection gets before the relay is tried as well
async function joinParty(typed) {
  const code = typed.toUpperCase().replace(/[^A-Z]/g, "");
  if (code.length !== 5) { partyWords("A party code has five letters."); sound.no(); return; }
  const now = beginTry("Looking for the party…"), trying = new Set(), troubles = [];
  let relayTried = !SETTINGS.partyRelay;
  // The first way that connects is used, and the other one is dropped
  const knock = (peer) => {
    trying.add(peer);
    party.peers.push(peer);
    let link = null;
    peer.on("open", () => {
      if (now !== party.try || party.links.host || link) return;
      link = peer.connect(PARTY_ID + code, { reliable: true });
      link.on("open", () => {
        if (now !== party.try || party.links.host) return;
        party.links.host = link;
        party.me = peer.id;
        link.heard = performance.now();
        for (const other of trying) if (other !== peer) other.destroy();
        link.send({ t: "hi", version: PARTY_VERSION, name: myName(), look: myLook() });
      });
      link.on("data", (m) => { if (now === party.try && party.links.host === link) { link.heard = performance.now(); fromHost(m, code); } });
      link.on("close", () => {
        if (now !== party.try) return;
        if (party.links.host === link) failTry(party.on ? "The party has ended." : BLOCKED);
        else failed(peer, BLOCKED);
      });
    });
    peer.on("error", (e) => failed(peer, PEER_TROUBLE[e.type] || (e.type === "webrtc" ? BLOCKED : NO_SERVICE)));
  };
  const useRelay = () => {
    if (relayTried || now !== party.try || party.links.host) return;
    relayTried = true;
    knock(new RelayPeer());
  };
  const failed = (peer, words) => {
    if (now !== party.try || party.links.host || !trying.delete(peer)) return;
    troubles.push(words);
    peer?.destroy();
    useRelay();
    // When both ways fail, the one that got furthest says what is wrong
    if (!trying.size) failTry(troubles.find((w) => w === BLOCKED) || troubles.find((w) => w !== NO_SERVICE && w !== PEER_TROUBLE["peer-unavailable"]) || troubles.find((w) => w !== NO_SERVICE) || NO_SERVICE);
  };
  setTimeout(useRelay, RELAY_AFTER);
  setTimeout(() => { if (now === party.try && !party.on) failTry(BLOCKED); }, 18000);
  trying.add(null);   // PeerJS itself, while it loads
  try { await loadPeer(); } catch (e) { failed(null, NO_SERVICE); return; }
  if (now !== party.try || party.links.host) return;
  knock(newPeer());
  trying.delete(null);
}

const newPerson = (id, name, look) => ({ id, name, look, you: id === party.me, climber: null, metres: 0, seconds: null, racing: false });

// ---------- The host ----------

function welcome(link) {
  const id = link.peer, now = party.try;
  link.heard = performance.now();
  link.on("data", (m) => {
    if (now !== party.try || !m || typeof m !== "object") return;
    link.heard = performance.now();
    const person = personIn(id);
    if (m.t === "hi" && !person) {
      const no = m.version !== PARTY_VERSION ? "One of you has an older version of the game. Reload the page and try again."
        : party.people.length >= PARTY_MOST ? "This party is full." : "";
      if (no) { link.send({ t: "no", words: no }); return; }
      party.links[id] = link;
      party.people.push(newPerson(id, cleanName(m.name), cleanLook(m.look)));
      peopleChanged();
    } else if (!person || party.links[id] !== link) return;
    else if (m.t === "at" && party.racing) person.metres = Math.floor(cleanNumber(m.metres, 1e4));
    else if (m.t === "pose") {
      if (!party.racing || !person.racing) return;
      gotPose(person, m);
      const passOn = { t: "pose", id, at: m.at, pose: m.pose };
      for (const other in party.links) if (other !== id && personIn(other)?.racing) sendPose(party.links[other], passOn);
    } else if (m.t === "lasso") lasso.heard(m, id);
    else if (m.t === "peel") banana.heard(m, id);
    else if (m.t === "done" && party.racing && person.racing && person.seconds === null && Number.isFinite(m.seconds)) someoneFinished(person, clamp(m.seconds, 1, 1e5));
  });
  link.on("close", () => { if (now === party.try) someoneLeft(id, link); });
}
function tellAll(m) { for (const id in party.links) if (party.links[id].open) party.links[id].send(m); }
function someoneLeft(id, link) {
  if (party.links[id] !== link) return;
  delete party.links[id];
  link.close();
  const gone = personIn(id);
  party.people = party.people.filter((p) => p !== gone);
  if (gone) say(gone.name + " left");
  peopleChanged([gone]);
  checkOver();
}
function peopleChanged(gone = []) {
  tellAll({ t: "party", people: party.people.map(({ id, name, look }) => ({ id, name, look })) });
  showPeople(gone);
}

function startRace() {
  if (!party.host || party.racing || party.people.length < 2) return;
  const seed = Math.floor(Math.random() * 1e9);
  party.endAt = 0;
  tellAll({ t: "start", seed, racers: party.people.map((p) => p.id) });
  beginRace(seed, party.people.map((p) => p.id));
}
function someoneFinished(person, seconds) {
  person.seconds = seconds;
  person.metres = SETTINGS.raceMetres;
  if (!party.endAt) party.endAt = performance.now() + SETTINGS.raceLastSeconds * 1000;
  sendState();
  checkOver();
}
// It is over when everyone is through the finish line, or when the time for the others is up
function checkOver() {
  if (!party.host || !party.racing) return;
  const racers = party.people.filter((p) => p.racing), timeUp = party.endAt && performance.now() > party.endAt;
  if (!timeUp && racers.some((p) => p.seconds === null) && racers.length > 1) return;
  const results = racers.map(({ id, metres, seconds }) => ({ id, metres, seconds }));
  tellAll({ t: "over", results });
  raceOver(results);
}
function sendState() {
  const left = party.endAt ? Math.max(0, Math.ceil((party.endAt - performance.now()) / 1000)) : null;
  tellAll({ t: "state", racing: party.racing, left, people: party.people.map(({ id, metres, seconds }) => ({ id, metres, seconds })) });
}

// ---------- The others ----------

function fromHost(m, code) {
  if (!m || typeof m !== "object") return;
  if (m.t === "no") { failTry(String(m.words).slice(0, 120)); return; }
  if (m.t === "party" && Array.isArray(m.people)) {
    const first = !party.on, old = party.people;
    Object.assign(party, { on: true, host: false, code });
    party.people = m.people.slice(0, PARTY_MOST).map((p) => {
      const known = old.find((o) => o.id === p?.id);
      return known || newPerson(String(p?.id), cleanName(p?.name), cleanLook(p?.look));
    });
    if (first) openLobby(); else showPeople(old.filter((o) => !party.people.includes(o)));
  } else if (!party.on) return;
  else if (m.t === "start" && Array.isArray(m.racers) && Number.isFinite(m.seed)) {
    if (m.racers.includes(party.me)) beginRace(Math.floor(m.seed), m.racers);
  } else if (m.t === "state" && Array.isArray(m.people)) {
    for (const p of m.people) {
      const person = personIn(p?.id);
      if (person && !person.you) Object.assign(person, { metres: Math.floor(cleanNumber(p.metres, 1e4)), seconds: Number.isFinite(p.seconds) ? p.seconds : null });
    }
    party.endAt = Number.isFinite(m.left) ? performance.now() + m.left * 1000 : 0;
    party.busy = !party.racing && Boolean(m.racing);
    if (game.mode === "party") drawParty();
  } else if (m.t === "pose") { if (party.racing) gotPose(personIn(m.id), m); }
  else if (m.t === "lasso") lasso.heard(m);
  else if (m.t === "peel") banana.heard(m);
  else if (m.t === "over" && Array.isArray(m.results) && party.racing) raceOver(m.results);
}

// A few times a second everyone says how high they are. This goes on in the background too, so nobody seems to be gone.
setInterval(() => {
  if (!party.on) return;
  const now = performance.now(), me = personIn(party.me);
  if (party.racing && me && !race.won) me.metres = heightNow();
  if (party.host) {
    for (const [id, link] of Object.entries(party.links)) if (now - link.heard > PARTY_QUIET * 1000) someoneLeft(id, link);
    sendState();
    checkOver();
  } else {
    const { host } = party.links;
    if (now - host.heard > PARTY_QUIET * 1000) { failTry("The connection to the party was lost."); return; }
    if (host.open) host.send({ t: "at", metres: me ? me.metres : 0 });
  }
  if (party.racing) drawRaceBar();
}, 400);
window.addEventListener("pagehide", () => { for (const peer of party.peers) peer.destroy(); });

// ---------- The party screen ----------

const NAME_KEY = "dyno-dash-name";
const myName = () => cleanName($("party-name").value);
try { $("party-name").value = localStorage.getItem(NAME_KEY) || ""; } catch (e) { /* saving is turned off */ }
$("party-name").oninput = () => {
  if (!party.on && podium.racers[0]) podium.racers[0].name = myName();
  try { localStorage.setItem(NAME_KEY, $("party-name").value); } catch (e) { /* the same */ }
};

$("open-party").onclick = () => { document.activeElement.blur(); sound.tick(); openParty(); };
$("party-make").onclick = () => { document.activeElement.blur(); sound.tick(); makeParty(); };
$("party-join").onsubmit = (e) => { e.preventDefault(); document.activeElement.blur(); joinParty($("party-code").value); };
$("party-start").onclick = () => { document.activeElement.blur(); startRace(); };
$("party-copy").onclick = async () => {
  document.activeElement.blur();
  try { await navigator.clipboard.writeText(party.code); partyWords("Copied! Send it to your friends."); } catch (e) { partyWords("Send these letters to your friends."); }
};
for (const b of [$("party-leave"), $("over-leave"), document.querySelector("#race-bar button")]) {
  b.onclick = () => { document.activeElement.blur(); sound.tick(); party.on ? leaveParty() : closeParty(); };
}
// On this screen keys are for typing and not for the game
for (const type of ["keydown", "keyup"]) document.addEventListener(type, (e) => {
  if (document.body.classList.contains("on-party")) e.stopPropagation();
}, true);

// Races are always on the giant tree
function openParty(words = "") {
  useMap("tree");
  race.on = true;
  race.wait = 0;
  newGame();
  dressClimber();
  lineUp([{ id: "me", name: myName(), you: true }], "party", [{ x: 15, high: 0 }]);
  $("party").classList.remove("busy");
  partyWords(words);
  drawParty();
  showScreen("party");
}
function closeParty() {
  dropPeer();
  race.on = RACE_ALONE;
  race.wait = 0;
  useMap(save.map);
  newGame();
  dressClimber();
  game.mode = "title";
  showScreen("title");
}
function leaveParty(words = "") {
  const { people } = party;
  dropPeer();
  Object.assign(party, { on: false, host: false, racing: false, busy: false, people: [], endAt: 0 });
  $("cloud").classList.remove("show");
  $("count").className = "";
  document.body.classList.remove("party-race");
  openParty(words);
  for (const p of people) if (p.climber) leaveClimber(p.climber);
}

function openLobby() {
  $("party").classList.remove("busy");
  partyWords("");
  sound.tick();
  showPeople();
}
// Someone came or went. The climbers are lined up again, unless there is a race or a podium to look at.
function showPeople(gone = []) {
  if (game.mode === "party") {
    for (const p of party.people) if (!p.you && !p.climber) p.climber = takeClimber(p.look);
    for (const p of podium.racers) if (p.climber) p.climber.model.root.visible = false;
    lineUp(party.people, "party", LOBBY_SPOTS);
    drawParty();
  }
  // On the podium they stay until the next race
  for (const p of gone) {
    if (!p?.climber) continue;
    const racer = [...podium.racers, ...(podium.coming?.racers || [])].find((r) => r.climber === p.climber);
    if (racer) racer.borrowed = true;
    else leaveClimber(p.climber);
    p.climber = null;
  }
}
function drawParty() {
  const { on, host, people } = party;
  $("party").classList.toggle("in", on);
  $("party-leave").textContent = on ? "Leave the party" : "Back";
  if (!on) return;
  $("party-copy").textContent = party.code;
  $("party-people").replaceChildren(...Array.from({ length: PARTY_MOST }, (_, i) => {
    const line = document.createElement("li"), p = people[i], dot = document.createElement("i");
    if (p) dot.style.background = RACER_COLOURS[i];
    line.append(dot, p ? p.name + (p.you ? " (you)" : "") : "Waiting for a friend…");
    line.className = p ? (p.you ? "you" : "") : "empty";
    return line;
  }));
  const start = $("party-start"), few = people.length < 2;
  start.disabled = !host || few;
  start.textContent = host ? "Start the race" : party.busy ? "They are racing. You join the next race" : `Waiting for ${people[0]?.name} to start`;
  start.classList.toggle("wait", !host);
}

function updateLobby(dt) {
  podium.racers.forEach((r, i) => asRacer(r, () => {
    // Hands on the hips, and now and then a wave
    const { chest, hands } = body, spot = party.on ? LOBBY_SPOTS[i] : { x: 15 }, x = podium.spot.x + spot.x, { z } = podium.spot, t = view.time + i * 2.3;
    spring(chest, _cheer.set(x, STAND - 2 + Math.sin(t * 2.2) * 1.2, z), 90, 12, dt);
    hipsFollow(dt);
    standFeet(x, 0, z, dt);
    follow(hands[0], handOnHip(-1, z, _cheer), 9, dt);
    follow(hands[1], liftToWave(handOnHip(1, z, _cheer), t, z, smooth((1.1 - Math.abs((t % 7) - 1.1)) / 0.45)), 12, dt);
  }));
  sound.update();
}

// ---------- The race ----------

function beginRace(seed, racers) {
  for (const p of party.people) Object.assign(p, { racing: racers.includes(p.id), metres: 0, seconds: null });
  newGame(seed);
  readyToClimb();
  startFriends();
  Object.assign(party, { racing: true, busy: false, seed, startAt: performance.now() + 3000, endAt: 0 });
  document.body.classList.add("party-race");
  party.clock();
  drawRaceBar();
}

// The time comes from the clock, so it goes on when someone looks at another tab
party.clock = () => {
  if (!party.racing) return;
  const now = (performance.now() - party.startAt) / 1000, before = race.wait;
  race.wait = Math.max(0, -now);
  if (!race.won) race.time = Math.max(0, now);
  const count = $("count"), words = now < 0 ? String(Math.ceil(-now)) : now < 0.9 ? "Climb!" : "";
  if (count.textContent !== words) {
    count.textContent = words;
    count.className = "";
    void count.offsetWidth;   // so the next number pops up again
    if (words) { count.className = "show"; sound.tick(); }
  }
  if (before > 0 && !race.wait) suggestTarget();
};

// The height of the hold she is on, like the big number on the screen, or how far she has fallen
const heightNow = () => clamp(Math.floor((game.mode === "fall" || game.mode === "getup" ? body.chest.p.y - STAND + 8 : game.at.h) / PX), 0, SETTINGS.raceMetres - 1);

party.finished = () => {
  const me = personIn(party.me);
  if (!party.racing || !me) return;
  if (party.host) someoneFinished(me, race.time);
  else {
    Object.assign(me, { seconds: race.time, metres: SETTINGS.raceMetres });
    party.links.host.send({ t: "done", seconds: race.time });
  }
  drawRaceBar();
};

function raceOver(results) {
  party.racing = false;
  race.wait = 0;
  document.body.classList.remove("party-race");
  $("count").className = "";
  const racers = [];
  for (const r of results) {
    const p = personIn(r?.id);
    if (p && !racers.some((o) => o.id === p.id)) racers.push({ id: p.id, name: p.you ? "You" : p.name, you: p.you, colour: RACER_COLOURS[party.people.indexOf(p)], look: p.look, climber: p.climber, metres: Math.floor(cleanNumber(r.metres, 1e4)), seconds: Number.isFinite(r.seconds) ? r.seconds : undefined });
  }
  for (const p of party.people) if (!p.you && !p.climber && racers.some((r) => r.id === p.id)) { p.climber = takeClimber(p.look); racers.find((r) => r.id === p.id).climber = p.climber; }
  goToPodium(inOrder(racers));
}

// "Race again" after the results
party.again = () => {
  if (party.host && !party.racing && podium.shown) {
    if (party.people.length > 1) startRace();
    else backToLobby();   // everyone else left
  }
};
function backToLobby() {
  newGame();
  dressClimber();
  game.mode = "party";
  showPeople();
  showScreen("party");
}

// How high everyone is, at the side of the screen
function drawRaceBar() {
  const [bar, words] = $("race-bar").children, racers = party.people.filter((p) => p.racing);
  while (bar.children.length < racers.length) bar.append(document.createElement("span"));
  while (bar.children.length > racers.length) bar.lastChild.remove();
  // Names that would be on top of each other are moved apart
  let last = -Infinity;
  const order = racers.map((p) => ({ p, at: (p.metres / SETTINGS.raceMetres) * 100 })).sort((a, b) => a.at - b.at || racers.indexOf(a.p) - racers.indexOf(b.p));
  const over = Math.max(0, ...order.map((o) => { last = o.y = Math.max(o.at, last + 11); return last - 100; }));
  let next = Infinity;
  for (const o of [...order].reverse()) { if (over) o.y = Math.min(o.y, 100, next - 11); next = o.y; }
  order.forEach(({ p, y }, i) => {
    const tag = bar.children[racers.indexOf(p)];
    tag.style.setProperty("--rank", order.length - i);
    tag.style.bottom = y + "%";
    tag.style.setProperty("--dot", RACER_COLOURS[party.people.indexOf(p)]);
    tag.className = p.you ? "you" : "";
    tag.textContent = `${p.you ? "You" : p.name} ${p.seconds === null ? p.metres + "m" : raceClock(p.seconds)}`;
  });
  const left = party.endAt ? Math.max(0, Math.ceil((party.endAt - performance.now()) / 1000)) : 0;
  words.textContent = !party.endAt ? "" : race.won ? `Waiting for the others: ${left}` : `${left} seconds left!`;
}
