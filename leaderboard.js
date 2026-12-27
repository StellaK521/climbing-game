// The leaderboard: the ten best climbs of everyone on every map except the gym, and your own place. The scores are in Supabase, and
// everything that is checked there is at the end of supabase/setup.sql.
// On El Capitan, which has a top, the fastest times to the top come first, and then the highest climbs of everyone else.
// Only players who type a name and press "Add me" are on it. After that their best climbs go there by themselves.
// On the board they can click their own name to change it.
//
// The first board is the one of this week, for all maps together. Every map gives points for the place of a player's best climb of the week.
// It starts again every week, and then the first ones win the prizes in settings.js. They are given here, once for each week.
//
// The start of each climb is noted there, with the time. The answer is a ticket, and it goes back with the metres. An account is only made
// when someone presses "Add me".

const leaderboard = (() => {
  const works = online.on && !SETTINGS.startMetres;
  const WEEK = { id: "week" };
  const BOARDS = [WEEK, ...MAPS.filter((m) => m.id !== "gym")];   // a fall in the gym ends on a platform, so a high climb there says nothing
  const FRESH = 20000;   // milliseconds until a board is asked for again
  const CROWN = '<svg class="crown" viewBox="0 0 26 20" role="img" aria-label="Highest of all"><path d="M3 17 1.5 5.5 8 10l5-8 5 8 6.5-4.5L23 17z"/></svg>';

  const refused = (e) => e.code === "P0001";   // it got there, and the words are for the player. Otherwise there is no connection

  // ---------- Climbs ----------

  let now = null;        // the climb that is going on: { board, ticket }
  const waiting = {};    // the best climb on each board that is not on the leaderboard yet, or not on the one of this week: { metres, seconds, ticket }. Only a climb to the top has seconds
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
  const sentThisWeek = (board) => (Date.now() < save.week.end && save.week.sent[board]) || 0;
  // How high this climb got up to now, and in how many seconds if that is the top
  function note(board, metres, seconds) {
    const climb = { metres, seconds, ticket: now?.ticket };
    if (now?.board !== board || score(climb) <= Math.max(sentThisWeek(board), waiting[board] ? score(waiting[board]) : 0)) return;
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
      noteWeek(answer.week);
      if (answer.week) save.week.sent[board] = Math.max(save.week.sent[board] || 0, score(climb));
      seen[board] = { ...answer, at: Date.now() };
      storeSave();
      return answer;
    } catch (e) {
      if (refused(e) && !/name/.test(e.message)) delete waiting[board];   // it will never work
      throw refused(e) ? e : new Error("The leaderboard cannot be reached right now.");
    }
  }
  // Keeps the board of this week. When it is another week than before, nothing was sent in it yet
  function noteWeek(week) {
    if (!week) return;
    const end = Date.now() + week.left * 1000;
    if (Math.abs(end - save.week.end) > 3600000) save.week = { end, sent: {} };
    seen.week = { ...week, end, at: Date.now() };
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

  // ---------- The prizes of the week ----------

  const ordinal = (n) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || "th");
  let news = "";   // what was won, until it is told
  // Gives the prizes of the weeks that are over, each one once
  async function prizes() {
    if (!save.listed || !works) return;
    let results;
    try {
      results = await online.rpc("week_results", {}, { guest: false });
      await online.sync();   // another device may have given them already
    } catch (e) { return; }   // the next time
    const won = results.map((r) => ({ ...r, gift: "week-" + r.week, prize: SETTINGS.weekPrizes[r.place - 1] })).filter((r) => r.prize && !save.gifts.includes(r.gift));
    if (!won.length) return;
    const sum = (kind) => won.reduce((all, r) => all + (r.prize[kind] || 0), 0), coins = sum("coins"), diamonds = sum("diamonds");
    save.coins += coins;
    save.diamonds += diamonds;
    save.gifts.push(...won.map((r) => r.gift));
    storeSave();
    $("purse").lastElementChild.textContent = save.coins - coinBurst.onTheWay();
    drawDiamonds();
    const all = [diamonds && `${diamonds} diamonds`, coins && `${coins} coins`].filter(Boolean).join(" and ");
    news = won.length > 1 ? `Your leaderboard prizes: ${all}!`
      : `You were ${ordinal(won[0].place)} on the weekly leaderboard! You win ${all}!`;
    if (!isOpen()) tellPrize();
  }
  // Under the coins, so it waits until the board is closed
  function tellPrize() {
    if (news) tellGift(news);
    news = "";
  }

  // ---------- After a climb ----------

  const overBox = $("over-board"), overWords = overBox.querySelector("p"), overForm = overBox.querySelector("form");
  const placeWords = ({ you, week }) => `You are number ${you.place} on the leaderboard${week?.you ? `, and number ${week.you.place} this week` : ""}!`;
  async function after() {
    const board = now?.board, climb = waiting[board];
    overBox.hidden = true;
    if (race.on || !climb) return;
    const still = () => now?.board === board && game.over;
    const show = (words, form) => { if (!still()) return; overWords.textContent = words; overForm.hidden = !form; overBox.hidden = false; };
    if (save.listed) {
      const best = score(climb) > (save.sent[board] || 0);   // or only the best of this week
      try {
        const answer = await sendOne(board);
        if (best) show(placeWords(answer), false);
        else if (answer.week?.you) show(`You are number ${answer.week.you.place} this week!`, false);
      } catch (e) { if (best) show(e.message, /name/.test(e.message)); }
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
  wire(overForm, addAs(() => now.board), (words) => { overWords.textContent = words; }, (answer) => { overWords.textContent = placeWords(answer); overForm.hidden = true; });

  // ---------- The board ----------

  const box = $("board"), list = box.querySelector("ol"), youBox = $("board-you");
  const PENCIL = '<svg class="pencil" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17l1-4.5L13.5 3 17 6.5 7.5 16z"/></svg>';
  const ask = $("board-ask");
  const HOURGLASS = '<svg class="hourglass" viewBox="0 0 16 20" aria-hidden="true"><path d="M2 1.5h12M2 18.5h12M3.5 2c0 5 3.5 5.5 3.5 8S3.5 13 3.5 18M12.5 2c0 5-3.5 5.5-3.5 8s3.5 3 3.5 8"/><path class="sand" d="M8 11.5 11 17.5H5zM5.5 5.5h5L8 9z"/></svg>';
  const DIAMOND = '<svg class="gem" viewBox="0 0 40 32" role="img" aria-label="Diamonds"><path fill="#4fc3f7" d="M9 2h22l8 9-19 20L1 11z"/><path fill="#b9ecff" d="M9 2h22l-5 9H14z"/><path fill="#81d8ff" d="M9 2l5 9H1zM14 11h12l-6 20z"/><path fill="#2a9fe0" d="M31 2l8 9H26zM26 11h13L20 31z"/><path class="line" d="M9 2h22l8 9-19 20L1 11z"/></svg>';
  const PILE = '<svg class="gem" viewBox="0 0 40 32" role="img" aria-label="Coins">' + [[12, 27], [12, 22], [28, 27], [28, 22], [28, 17], [19, 12], [19, 7]].map(([x, y]) => `<path fill="#c47f0c" d="M${x - 10} ${y - 3}v3a10 4 0 0 0 20 0v-3z"/><ellipse fill="#ffd24a" cx="${x}" cy="${y - 3}" rx="10" ry="4"/><ellipse fill="#ffeb9c" cx="${x}" cy="${y - 3}" rx="5.5" ry="2"/>`).join("") + "</svg>";
  let page = 0, renaming = false, asking = false;
  const isOpen = () => box.classList.contains("show");

  // "mine" makes the name a button that changes it
  function row(kind, place, { name, metres, seconds, points }, mine) {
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
    if (points) drawPoints(line, place, points);
    if (place === 1) who.insertAdjacentHTML("afterend", CROWN);
    return line;
  }
  // On the board of the week: the points beside the name, and at the end what this place wins
  function drawPoints(line, place, points) {
    const [, who, high, coin] = line.children, small = document.createElement("small"), prize = SETTINGS.weekPrizes[place - 1];
    small.textContent = points + (points === 1 ? " point" : " points");
    who.after(small);
    coin.remove();
    high.textContent = prize ? "x " + (prize.diamonds || prize.coins) : "";
    if (!prize) return;
    if (prize.diamonds || prize.coins >= 50) high.insertAdjacentHTML("afterbegin", prize.diamonds ? DIAMOND : PILE);
    else high.prepend(coin);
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
    if (you) { youBox.replaceChildren(row("you", you.place, you, board !== "week")); return; }
    if (board === "week") {
      const [any] = Object.keys(waiting);   // a climb that can be added. The others go along
      if (any && !save.listed) drawForm(nameBox.value, addAs(() => any), () => { overBox.hidden = true; show(); });
      else youBox.replaceChildren(words("Climb 20m on any map to join in."));
      return;
    }
    const climb = waiting[board];
    if (!climb || (save.listed && nameBox.value)) { youBox.replaceChildren(words(climb ? "" : "Climb here to get on the list.")); return; }
    const form = drawForm(nameBox.value, addAs(() => board), () => { overBox.hidden = true; show(); }), high = document.createElement("em");
    high.textContent = result(climb);
    form.prepend(high);
  }

  // How long this week still takes, on the sign. When it is over, the new week is fetched
  const title = box.querySelector("h2");
  function drawClock() {
    if (!isOpen() || BOARDS[page] !== WEEK) return;
    const left = Math.ceil(((seen.week ? seen.week.end : save.week.end) - Date.now()) / 60000);   // minutes
    if (seen.week && left <= 0) { delete seen.week; show(); prizes(); return; }
    title.innerHTML = left > 0 ? `${HOURGLASS}Resets in: <span>${left >= 1440 ? Math.floor(left / 1440) + "d " : ""}${left >= 60 ? Math.floor(left / 60) % 24 + "h " : ""}${left % 60}m</span>` : "This week";
  }
  setInterval(drawClock, 5000);
  function drawRules() {
    list.replaceChildren(...[
      "The best climbers of this week, on all maps together.",
      "On each map, your best climb of the week gets points for its place: 10, 8, 6, 5, 4, 3 and 2 for the first seven, and 1 for everyone else. Climbs under 20m do not count.",
      `When the time is up, the first ${SETTINGS.weekPrizes.length} win the prizes and everyone starts again at zero.`,
    ].map((text) => Object.assign(words(text), { className: "rule" })));
    list.scrollTop = 0;
  }

  async function show() {
    const { id, name } = BOARDS[page], weekly = id === "week";
    box.classList.toggle("weekly", weekly);
    title.ariaLive = weekly ? "off" : "polite";   // or it reads the time out every minute
    title.textContent = name || "This week";
    drawClock();
    ask.setAttribute("aria-expanded", asking);
    if (weekly && asking) { drawRules(); return; }
    let answer = seen[id];
    if (!answer || Date.now() - answer.at > FRESH) {
      list.replaceChildren(words("Loading…"));
      youBox.replaceChildren();
      try {
        if (weekly) {
          noteWeek(await online.rpc("week_board", {}, { guest: false }));
          answer = seen.week;
          if (!asking) drawClock();
        } else answer = seen[id] = { ...await online.rpc("leaderboard", { board: id }, { guest: false }), at: Date.now() };
      } catch (e) {
        if (BOARDS[page].id === id) list.replaceChildren(words("The leaderboard cannot be reached right now. Try again later."));
        return;
      }
      if (BOARDS[page].id !== id || (weekly && asking)) return;   // turned to another map in the meantime
    }
    list.replaceChildren(...answer.top.map((p, i) => row(i < 3 ? "medal-" + (i + 1) : p.you ? "you" : "", i + 1, p, p.you && !weekly)));
    if (!answer.top.length) list.append(words(weekly ? "Nobody has climbed this week yet. Be the first!" : "Nobody is on this list yet. Be the first!"));
    list.scrollTop = 0;
    drawYou(id, answer.you);
  }
  function turn(by) {
    sound.tick();
    asking = false;
    page = (page + by + BOARDS.length) % BOARDS.length;
    show();
  }
  // After a climb it opens at that map, and else at this week
  function open(at) {
    page = Math.max(0, BOARDS.findIndex((b) => b.id === at));
    asking = false;
    box.classList.add("show");
    prizes();
    send().then(() => { if (isOpen()) show(); });
  }
  const close = () => { box.classList.remove("show"); tellPrize(); };

  for (const b of document.querySelectorAll("[data-board]")) {
    b.hidden = !works;
    b.onclick = () => { b.blur(); sound.tick(); open(b.closest("#over") ? map.id : "week"); };
  }
  $("board-before").onclick = (e) => { e.currentTarget.blur(); turn(-1); };
  $("board-next").onclick = (e) => { e.currentTarget.blur(); turn(1); };
  ask.onclick = () => { ask.blur(); sound.tick(); asking = !asking; show(); };
  $("board-close").onclick = (e) => { e.currentTarget.blur(); sound.tick(); close(); };
  box.onclick = (e) => { if (e.target === box) close(); };
  // While it is open, or a name is being typed, keys are not for the game
  for (const type of ["keydown", "keyup"]) document.addEventListener(type, (e) => {
    const typing = e.target.closest?.(".add-me");
    if (!isOpen() && !typing) return;
    e.stopPropagation();
    if (type !== "keydown" || !isOpen()) return;
    if (e.code === "Escape") { if (renaming) show(); else if (asking) ask.onclick(); else close(); }
    else if (!typing && e.code === "ArrowLeft") turn(-1);
    else if (!typing && e.code === "ArrowRight") turn(1);
  }, true);
  // Fetches the pictures once the game is ready, so that the board is not empty when it opens
  if (works) window.addEventListener("load", () => setTimeout(() => {
    prizes();
    for (const name of ["board", "board-row-1", "board-row-2", "board-row-3", "board-row", "board-row-you"]) new Image().src = `buttons/${name}.webp`;
  }, 3000));

  return { start, note, send, after };
})();
