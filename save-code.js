// The save code: everything save.js remembers, squeezed into text that a player can copy to another device.

const saveCode = (() => {
  const START = "DD1.";   // so it is easy to recognise, and a later version can work differently

  async function squeeze(bytes, how) {
    const through = new Blob([bytes]).stream().pipeThrough(how);
    return new Uint8Array(await new Response(through).arrayBuffer());
  }
  async function make() {
    const bytes = await squeeze(JSON.stringify(save), new CompressionStream("gzip"));
    return START + btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  }
  // Fails if any part of the code is missing or changed
  async function read(code) {
    const text = code.replace(/\s/g, "");   // messages can break a long code into lines
    if (!text.startsWith(START)) throw new Error("not a save code");
    const bytes = Uint8Array.from(atob(text.slice(START.length).replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(await squeeze(bytes, new DecompressionStream("gzip"))));
    if (!data || !["girl", "boy"].includes(data.who)) throw new Error("no climber in it");
    return data;
  }

  // Leaves out what this version of the game does not have
  function tidy() {
    const first = newSave();
    save.owned = save.owned.filter((id) => clothesById(id));
    for (const slot in first.wearing) {
      const item = clothesById(save.wearing[slot]);
      if (!item || item.slot !== slot || !ownsItem(item) || !canWear(item, save.who)) save.wearing[slot] = first.wearing[slot];
    }
    for (const slot in save.winter) {
      const item = clothesById(save.winter[slot]);
      if (!item || !ownsItem(item)) save.winter[slot] = null;
    }
    for (const who in first.look.hair) if (!HAIRS.some((h) => h.id === save.look.hair[who])) save.look.hair[who] = first.look.hair[who];
    save.coins = whole(save.coins, 1e9);
    save.runs = whole(save.runs, 1e9);
    save.diamonds = whole(save.diamonds, 1e9);
    tidyBoosts();
  }

  // Puts progress from somewhere else in the game. The look comes from there ("their look") or stays ("my look"). Of the rest the
  // best of both is kept, so old progress never takes anything away. "replace" takes all of it as it is there.
  const LOOK = ["who", "character", "winter", "look", "build", "wearing", "boosts", "sounds", "gymLevel"];
  function combine(data, how = "their look") {
    const mine = structuredClone(save);
    try {
      readSave(data);
      save.map = mine.map;
      giveGift();   // progress from before the present
      if (how === "replace") { tidy(); return; }
      if (how === "my look") {   // the same account on two devices
        for (const k of LOOK) save[k] = mine[k];
        save.listed ||= mine.listed;
        save.week = mine.week;
        for (const id in mine.sent) save.sent[id] = Math.max(save.sent[id] || 0, mine.sent[id]);
      }
      const most = (now, had) => { for (const k in now) now[k] = Math.max(now[k], had[k]); };
      most(save.bests, mine.bests);
      save.gymTutorial ||= mine.gymTutorial;
      most(save.upgrades, mine.upgrades);
      most(save.boostUpgrades, mine.boostUpgrades);
      for (const k of ["coins", "runs", "diamonds"]) save[k] = Math.max(save[k], mine[k]);
      for (const k of ["maps", "owned", "boostsBought", "gifts", "won"]) save[k] = [...new Set([...save[k], ...mine[k]])];
      tidy();
    } catch (e) {
      Object.assign(save, mine);
      throw e;
    }
  }

  function use(data) {
    const { listed, sent, week } = structuredClone(save);
    combine(data);
    Object.assign(save, { listed, sent, week });   // the leaderboard goes by account, and a code is not one
    storeSave();
    dressClimber();
    sound.mute();
    drawMute();
    showScreen("title");
  }

  const box = $("code"), mine = $("code-mine").querySelector("textarea"), paste = $("code-paste"), words = $("code-words");
  const isOpen = () => box.classList.contains("show");
  const close = () => box.classList.remove("show");
  async function open() {
    words.textContent = paste.value = mine.value = "";
    const chosen = !document.body.classList.contains("on-choose");
    $("code-mine").hidden = !chosen;   // nothing to copy before there is a climber
    box.classList.add("show");
    if (!chosen) { paste.focus(); return; }
    try { mine.value = await make(); } catch (e) { words.textContent = "This browser cannot make save codes. Try a newer one."; }
  }
  for (const b of document.querySelectorAll("[data-code]")) b.onclick = () => { b.blur(); sound.tick(); open(); };
  $("code-close").onclick = close;
  $("code-copy").onclick = async () => {
    if (!mine.value) return;
    mine.select();
    try {
      await navigator.clipboard.writeText(mine.value);
      words.textContent = "Copied! Paste it in a message or a note to yourself.";
    } catch (e) { words.textContent = "Your code is selected. Press Ctrl+C or Cmd+C to copy it."; }
  };
  $("code-use").onclick = async () => {
    try {
      use(await read(paste.value));
      sound.buy();
      close();
    } catch (e) {
      sound.no();
      words.textContent = "That code does not work. Check that you copied all of it.";
    }
  };
  // While it is open, keys are for typing and not for the game
  for (const type of ["keydown", "keyup"]) document.addEventListener(type, (e) => {
    if (!isOpen()) return;
    e.stopPropagation();
    if (type === "keydown" && e.code === "Escape") close();
  }, true);
  return { make, read, use, combine };
})();
