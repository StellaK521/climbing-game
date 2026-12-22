// Keeps a copy of the progress in an online account, with Supabase. Everyone gets a guest account
// by themselves, and can log in with Google to have the same progress on every device.
// The browser always has its own copy too, so the game works the same without a connection.

const online = (() => {
  const { url, key, google } = SETTINGS.online;
  const NOTE_KEY = "girth-boss-online", LINKING_KEY = "girth-boss-linking";
  let client = null, user = null, busy = false, again = false, timer = 0, changes = 0, words = "";

  // What this browser knows about the online copy: whose it is, which version was here last, and if there is something new to send
  const note = () => ({ user: null, version: 0, changed: true, ...JSON.parse(localStorage.getItem(NOTE_KEY)) });
  const setNote = (now) => localStorage.setItem(NOTE_KEY, JSON.stringify({ ...note(), ...now }));

  // Google does not open inside another page, or from a file on the computer
  const canLogIn = google && window.top === window && location.protocol.startsWith("http");
  const here = { redirectTo: location.origin + location.pathname };

  // ---------- Saving ----------

  // Two copies that both have something new: keep the best of both, so nothing that was earned or bought gets lost.
  // The look comes from the first one.
  function mergeSaves(a, b) {
    const most = (x, y) => Object.fromEntries(Object.keys(x).map((k) => [k, Math.max(x[k], y[k])]));
    const both = (x, y) => [...new Set([...x, ...y])];
    return {
      ...a, coins: Math.max(a.coins, b.coins), runs: Math.max(a.runs, b.runs),
      bests: most(a.bests, b.bests), upgrades: most(a.upgrades, b.upgrades), maps: both(a.maps, b.maps), owned: both(a.owned, b.owned),
    };
  }

  // Only between climbs, and not while she is trying something on
  const canChange = () => game.over || (game.mode === "title" && !trying);

  // Puts the online copy into the game
  function takeSave(data, how) {
    const mine = structuredClone(save), climbed = map.id;
    try { readSave(data); } catch (e) { Object.assign(save, mine); }   // a broken copy: go on with what is here
    if (how !== "replace") Object.assign(save, how === "keep my look" ? mergeSaves(mine, structuredClone(save)) : mergeSaves(structuredClone(save), mine));
    tidyBoosts();
    if (game.over) save.map = climbed;   // she is still lying there. startClimb dresses her
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    sound.mute();
    drawMute();
    $("purse").lastElementChild.textContent = save.coins;
    if (game.over) return;
    const { shopping } = game;
    if (save.map !== climbed) {
      useMap(save.map);
      newGame();
      Object.assign(game, { mode: "title", shopping });
    }
    dressClimber();
    if (shopping) drawShop(); else showScreen("title");
  }

  // Makes the browser and the account the same. Returns false if that has to wait.
  async function match() {
    const { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;
    user = session && session.user;
    if (!user) {
      if (!localStorage.getItem(SAVE_KEY)) return true;   // no climber yet, so nothing to keep
      const guest = await client.auth.signInAnonymously();
      if (guest.error) throw guest.error;
      user = guest.data.user;
    }
    const saves = () => client.from("saves");
    for (let tries = 0; tries < 4; tries++) {
      const { data: row, error } = await saves().select("data, version").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      const { user: owner, version, changed } = note(), same = owner === user.id;
      if (row && !(same && version === row.version)) {
        // Another device was here, or this is another account
        if (!canChange()) return false;
        const replace = same && !changed;
        takeSave(row.data, replace ? "replace" : same ? "keep my look" : "keep the account's look");
        setNote({ user: user.id, version: row.version, changed: !replace });
        if (replace) return true;
      } else if (row && !changed) return true;
      if (!localStorage.getItem(SAVE_KEY)) return true;

      const sent = changes, next = row ? row.version + 1 : 1;
      // The version is checked again here, in case another device saved just now. Then nothing is written, and it starts over
      const done = row
        ? await saves().update({ data: save, version: next }).eq("user_id", user.id).eq("version", row.version).select("version")
        : await saves().insert({ user_id: user.id, data: save, version: next }).select("version");
      if (done.error && done.error.code !== "23505") throw done.error;   // 23505: another device made the row first
      if (!done.error && done.data.length) {
        setNote({ user: user.id, version: next, changed: changes !== sent });
        if (changes === sent) return true;
      }
    }
    return false;
  }

  // One at a time. Without a connection it stays in the browser, and the next save tries again.
  async function sync() {
    clearTimeout(timer);
    if (!client) return false;
    if (busy) { again = true; return false; }
    busy = true;
    let done = false;
    try { done = await match(); } catch (e) { console.info("Not saved online:", e.message); }
    busy = false;
    drawAccount();
    if (again) { again = false; return sync(); }
    return done;
  }

  // ---------- Logging in ----------

  function drawAccount() {
    const place = $("account"), known = user && !user.is_anonymous;
    place.replaceChildren();
    $("played-before").hidden = !client || !canLogIn;
    if (!client || !canLogIn) return;
    const button = (name, click) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => { b.blur(); click(); };
      place.append(b);
    };
    if (known) button("Log out", logOut); else button("Keep my progress with Google", () => logIn(true));
    place.append(words || (known ? "Your progress is saved with Google" : ""));
  }
  function tell(text) { words = text; drawAccount(); }

  // A guest account becomes a Google account, with the same progress. If that Google account already has progress,
  // Supabase says so when the player comes back here, and then they log in to it instead (see start).
  async function logIn(keepGuest) {
    const { data: { session } } = await client.auth.getSession(), link = keepGuest && session && session.user.is_anonymous;
    if (link) sessionStorage.setItem(LINKING_KEY, "yes");
    const { error } = await client.auth[link ? "linkIdentity" : "signInWithOAuth"]({ provider: "google", options: here });
    if (error) tell("Google does not answer. Try again later");
  }

  // The progress stays in the account, and the next player here starts fresh
  async function logOut() {
    if (!await sync()) { tell("Not everything is saved yet. Try again in a moment"); return; }
    afterSave = () => {};
    await client.auth.signOut({ scope: "local" });
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(NOTE_KEY);
    location.reload();
  }

  async function start() {
    // Back from Google: what went wrong is in the address
    const back = new URLSearchParams(location.search + "&" + location.hash.slice(1)), wrong = back.get("error_code") || back.get("error");
    const linking = sessionStorage.getItem(LINKING_KEY);
    sessionStorage.removeItem(LINKING_KEY);
    client = supabase.createClient(url, key, { auth: { flowType: "pkce" } });
    await client.auth.getSession();   // this also finishes logging in
    if (wrong) {
      history.replaceState(null, "", location.pathname);
      if (linking && wrong === "identity_already_exists") { logIn(false); return; }
      words = "Logging in with Google did not work. Try again";
    }
    await sync();
  }

  if (url && key) {
    try {
      localStorage.setItem(NOTE_KEY, JSON.stringify(note()));   // stops here if saving is turned off in this browser
      afterSave = () => {
        changes++;
        setNote({ changed: true });
        clearTimeout(timer);
        timer = setTimeout(sync, 2000);   // a few clicks in the shop become one save
      };
      const script = document.createElement("script");
      script.src = "supabase.js";
      script.onload = start;
      document.head.append(script);
      $("played-before").onclick = (e) => { e.target.blur(); logIn(false); };
      window.addEventListener("online", sync);
      document.addEventListener("visibilitychange", sync);   // before leaving, and to see what another device did
      // Logged out in another tab
      window.addEventListener("storage", (e) => { if (e.key === NOTE_KEY && !e.newValue) location.reload(); });
    } catch (e) { /* saving is turned off */ }
  }
  return { sync, client: () => client };   // the races can use the same account
})();
