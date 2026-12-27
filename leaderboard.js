// The leaderboard: the ten best climbs of everyone on every map except the gym, and your own place. The scores are in Supabase, and
// everything that is checked there is at the end of supabase/setup.sql.
// On El Capitan, which has a top, the fastest times to the top come first, and then the highest climbs of everyone else.
// Only players who type a name and press "Add me" are on it. After that their best climbs go there by themselves.
// On the board they can click their own name to change it.
//
// The start of each climb is noted there, with the time. The answer is a ticket, and it goes back with the metres. An account is only made
// when someone presses "Add me".

const leaderboard = (() => {
  const works = online.on && !SETTINGS.startMetres;
  const BOARDS = MAPS.filter((m) => m.id !== "gym");   // a fall in the gym ends on a platform, so a high climb there says nothing
  const FRESH = 20000;   // milliseconds until a board is asked for again
  const CROWN = '<svg class="crown" viewBox="0 0 26 20" role="img" aria-label="Highest of all"><path d="M3 17 1.5 5.5 8 10l5-8 5 8 6.5-4.5L23 17z"/></svg>';

  const refused = (e) => e.code === "P0001";   // it got there, and the words are for the player. Otherwise there is no connection

  // ---------- Climbs ----------

  let now = null;        // the climb that is going on: { board, ticket }
  const waiting = {};    // the best climb on each board that is not on the leaderboard yet: { metres, seconds, ticket }. Only a climb to the top has seconds
  const seen = {};       // the last answer about each board, and when it came

  function start() {
    send();
    now = null;
    if (!works || race.on || onGym()) return;
    const board = map.id;
    now = { board, ticket: online.rpc("climb_start", { board }, { guest: false }).catch(() => null) };   // null: no internet
  }
  // How good a climb is, as one number, the same as in the database: every time to the top is better than any climb without one
  const score = ({ metres, seconds }) => (seconds ? 1000000 - seconds : metres);
  const result = ({ metres, seconds }) => (seconds ? raceClock(seconds) : metres + "m");
  // How high this climb got up to now, and in how many seconds if that is the top
  function note(board, metres, seconds) {
    const climb = { metres, seconds, ticket: now?.ticket };
    if (now?.board !== board || score(climb) <= Math.max(save.sent[board] || 0, waiting[board] ? score(waiting[board]) : 0)) return;
    waiting[board] = climb;
  }

  const nameBox = $("party-name");   // the same name as in a race
  function setName(name) {
    nameBox.value = name;
    nameBox.oninput();   // remembers it: see party.js
  }
  // Sends one climb. Fails with words for the player
  async function sendOne(board) {
    const climb = waiting[board], ticket = await climb.ticket;
    try {
      if (!ticket) throw Object.assign(new Error("The leaderboard could not be reached when this climb started."), { code: "P0001" });
      const answer = await online.rpc("climb_add", { ticket, metres: climb.metres, name: nameBox.value, ...(climb.seconds && { seconds: climb.seconds }) });
      if (waiting[board] === climb) delete waiting[board];
      save.sent[board] = score(answer.you);
      seen[board] = { ...answer, at: Date.now() };
      storeSave();
      return answer;
    } catch (e) {
      if (refused(e) && !/name/.test(e.message)) delete waiting[board];   // it will never work
      throw refused(e) ? e : new Error("The leaderboard cannot be reached right now.");
    }
  }
  // Everything that waits, for a player who is on the leaderboard already
  async function send() {
    if (save.listed && works) await Promise.allSettled(Object.keys(waiting).map(sendOne));
  }
  // "Add me"
  async function add(board) {
    const answer = await sendOne(board);
    save.listed = true;
    storeSave();
    send();
    return answer;
  }
  // Changes the name of a player who is on this board already. A name goes along with a climb, so this sends a climb of one metre:
  // the database takes the new name, and keeps the best climb.
  async function rename(board, name) {
    try {
      const ticket = await online.rpc("climb_start", { board }, { guest: false });
      const answer = await online.rpc("climb_add", { ticket, metres: 1, name }, { guest: false });
      for (const id in seen) delete seen[id];   // the old name is on those
      seen[board] = { ...answer, at: Date.now() };
      setName(answer.you.name);
    } catch (e) {
      throw refused(e) ? e : new Error("The leaderboard cannot be reached right now.");
    }
  }

  // ---------- After a climb ----------

  const overBox = $("over-board"), overWords = overBox.querySelector("p"), overForm = overBox.querySelector("form");
  const placeWords = ({ place }) => `You are number ${place} on the leaderboard!`;
  async function after() {
    const board = now?.board, climb = waiting[board];
    overBox.hidden = true;
    if (race.on || !climb) return;
    const still = () => now?.board === board && game.over;
    const show = (words, form) => { if (!still()) return; overWords.textContent = words; overForm.hidden = !form; overBox.hidden = false; };
    if (save.listed) {
      try { show(placeWords((await sendOne(board)).you), false); } catch (e) { show(e.message, /name/.test(e.message)); }
    } else if (await climb.ticket) {
      overForm.querySelector("input").value = nameBox.value;
      show("Put this climb on the leaderboard?", true);
    }
  }

  // A name box with a button, here and on the board itself. "work" gets the name
  function wire(form, work, tell, done) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const input = form.querySelector("input"), button = form.querySelector("button");
      const name = cleanName(input.value);
      if (!input.value.trim()) { input.focus(); tell("Type a name first."); return; }
      input.value = name;
      document.activeElement.blur();
      button.disabled = true;
      try {
        const answer = await work(name);
        sound.buy();
        done(answer);
      } catch (e) {
        sound.no();
        tell(e.message);
      }
      button.disabled = false;
    };
  }
  const addAs = (board) => (name) => { setName(name); return add(board()); };
  wire(overForm, addAs(() => now.board), (words) => { overWords.textContent = words; }, ({ you }) => { overWords.textContent = placeWords(you); overForm.hidden = true; });

  // ---------- The board ----------

  const box = $("board"), list = box.querySelector("ol"), youBox = $("board-you");
  const PENCIL = '<svg class="pencil" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17l1-4.5L13.5 3 17 6.5 7.5 16z"/></svg>';
  let page = 0, renaming = false;
  const isOpen = () => box.classList.contains("show");

  // "mine" makes the name a button that changes it
  function row(kind, place, { name, metres, seconds }, mine) {
    const line = document.createElement(kind === "you" ? "div" : "li"), spot = document.createElement("b"), who = document.createElement(mine ? "button" : "span"), high = document.createElement("em"), coin = document.createElement("i");
    line.className = "climb " + kind;
    spot.textContent = place;
    who.textContent = name;
    if (mine) {
      who.className = "flat my-name";
      who.title = "Change your name";
      who.setAttribute("aria-label", name + ", change your name");
      who.insertAdjacentHTML("beforeend", PENCIL);
      who.onclick = () => { sound.tick(); drawRename(BOARDS[page].id, name); };
    }
    high.textContent = result({ metres, seconds });
    coin.className = "coin";
    line.append(spot, who, high, coin);
    if (place === 1) who.insertAdjacentHTML("afterend", CROWN);
    return line;
  }
  const words = (text) => Object.assign(document.createElement("p"), { textContent: text });

  // Your own row becomes a name box
  function drawForm(name, work, done) {
    const form = overForm.cloneNode(true), tell = words("");
    form.hidden = false;
    form.querySelector("input").value = name;
    tell.setAttribute("role", "status");
    wire(form, work, (text) => { tell.textContent = text; }, done);
    youBox.replaceChildren(form, tell);
    return form;
  }
  function drawRename(board, name) {
    renaming = true;
    const form = drawForm(name, (typed) => rename(board, typed), show), input = form.querySelector("input");
    form.querySelector("button").textContent = "Save";
    input.focus();
    input.select();
  }
  function drawYou(board, you) {
    renaming = false;
    if (you) { youBox.replaceChildren(row("you", you.place, you, true)); return; }
    const climb = waiting[board];
    if (!climb || (save.listed && nameBox.value)) { youBox.replaceChildren(words(climb ? "" : "Climb here to get on the list.")); return; }
    const form = drawForm(nameBox.value, addAs(() => board), () => { overBox.hidden = true; show(); }), high = document.createElement("em");
    high.textContent = result(climb);
    form.prepend(high);
  }

  async function show() {
    const { id, name } = BOARDS[page];
    box.querySelector("h2").textContent = name;
    let answer = seen[id];
    if (!answer || Date.now() - answer.at > FRESH) {
      list.replaceChildren(words("Loading…"));
      youBox.replaceChildren();
      try {
        answer = seen[id] = { ...await online.rpc("leaderboard", { board: id }, { guest: false }), at: Date.now() };
      } catch (e) {
        if (BOARDS[page].id === id) list.replaceChildren(words("The leaderboard cannot be reached right now. Try again later."));
        return;
      }
      if (BOARDS[page].id !== id) return;   // turned to another map in the meantime
    }
    list.replaceChildren(...answer.top.map((p, i) => row(i < 3 ? "medal-" + (i + 1) : p.you ? "you" : "", i + 1, p, p.you)));
    if (!answer.top.length) list.append(words("Nobody is on this list yet. Be the first!"));
    list.scrollTop = 0;
    drawYou(id, answer.you);
  }
  function turn(by) {
    sound.tick();
    page = (page + by + BOARDS.length) % BOARDS.length;
    show();
  }
  function open() {
    page = Math.max(0, BOARDS.findIndex((b) => b.id === map.id));
    box.classList.add("show");
    send().then(() => { if (isOpen()) show(); });
  }
  const close = () => box.classList.remove("show");

  for (const b of document.querySelectorAll("[data-board]")) {
    b.hidden = !works;
    b.onclick = () => { b.blur(); sound.tick(); open(); };
  }
  $("board-before").onclick = (e) => { e.currentTarget.blur(); turn(-1); };
  $("board-next").onclick = (e) => { e.currentTarget.blur(); turn(1); };
  $("board-close").onclick = (e) => { e.currentTarget.blur(); sound.tick(); close(); };
  box.onclick = (e) => { if (e.target === box) close(); };
  // While it is open, or a name is being typed, keys are not for the game
  for (const type of ["keydown", "keyup"]) document.addEventListener(type, (e) => {
    const typing = e.target.closest?.(".add-me");
    if (!isOpen() && !typing) return;
    e.stopPropagation();
    if (type !== "keydown" || !isOpen()) return;
    if (e.code === "Escape") { if (renaming) show(); else close(); }
    else if (!typing && e.code === "ArrowLeft") turn(-1);
    else if (!typing && e.code === "ArrowRight") turn(1);
  }, true);
  // Fetches the pictures once the game is ready, so that the board is not empty when it opens
  if (works) window.addEventListener("load", () => setTimeout(() => {
    for (const name of ["board", "board-row-1", "board-row-2", "board-row-3", "board-row", "board-row-you"]) new Image().src = `buttons/${name}.webp`;
  }, 3000));

  return { start, note, send, after };
})();
