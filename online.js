// Player accounts, with Supabase. A player can log in with Google or with a code sent by email, and then the account keeps a copy of the progress, the same
// on every device. The browser always has its own copy too, so the game works the same without a connection or an account.
//
// Who only wants to be on a leaderboard does not have to log in: they get a guest account, made the first time it is needed.
// When they log in later it becomes their real account. Nothing is sent for a player who does neither.

const online = (() => {
  const { url, key, google, email } = SETTINGS.online, on = Boolean(url && key);
  const ACCOUNT_KEY = "dyno-dash-account", NOTE_KEY = "dyno-dash-online", LINKING_KEY = "dyno-dash-linking";
  let client = null, user = null, busy = false, again = false, timer = 0, changes = 0, trouble = "", leaving = false;

  const canStore = (() => { try { localStorage.setItem(NOTE_KEY + "-test", "1"); localStorage.removeItem(NOTE_KEY + "-test"); return true; } catch (e) { return false; } })();
  // Google does not open inside another page, or from a file on the computer
  const canGoogle = on && google && canStore && window.top === window && location.protocol.startsWith("http");
  const canMail = on && email && canStore, canLogIn = canGoogle || canMail;

  // What this browser knows about the online copy: whose it is, which version was here last, and if there is something new to send
  const note = () => ({ user: null, version: 0, changed: true, ...JSON.parse(localStorage.getItem(NOTE_KEY)) });
  const setNote = (now) => localStorage.setItem(NOTE_KEY, JSON.stringify({ ...note(), ...now }));

  // ---------- Connecting ----------

  // The Supabase library is only fetched when it is needed
  let connecting = null;
  function connect() {
    connecting ||= new Promise((done, fail) => {
      const script = document.createElement("script");
      script.src = "supabase.js";
      script.onload = done;
      script.onerror = () => fail(new Error("no connection"));
      document.head.append(script);
    }).then(async () => {
      client = supabase.createClient(url, key, { auth: { flowType: "pkce", storageKey: ACCOUNT_KEY } });
      await whoIsIt();   // this also finishes logging in
    });
    connecting.catch(() => { connecting = null; });   // try again the next time
    return connecting;
  }
  async function whoIsIt() {
    const { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;
    return user = session && session.user;
  }
  const known = () => user && !user.is_anonymous;

  let guest = null;   // one at a time, or two questions at once would make two guests
  async function beGuest() {
    if (await whoIsIt()) return;
    guest ||= client.auth.signInAnonymously().finally(() => { guest = null; });
    const { data, error } = await guest;
    if (error) throw error;
    user = data.user;
  }

  // Runs a function of the database. With guest: true the player gets an account first, if there is none yet
  async function rpc(name, args = {}, { guest = true } = {}) {
    if (!on) throw new Error("not online");
    await connect();
    if (guest) await beGuest();
    const { data, error } = await client.rpc(name, args);
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
    return data;
  }

  // ---------- Saving ----------

  // Only between climbs, and not while she is trying something on
  const canChange = () => !race.on && (game.over || (game.mode === "title" && !trying && !document.body.classList.contains("on-party")));

  // Puts the online copy into the game
  function takeSave(data, how) {
    try { saveCode.combine(data, how); } catch (e) { return; }   // a broken copy: go on with what is here
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    sound.mute();
    drawMute();
    $("purse").lastElementChild.textContent = save.coins;
    if (game.over) return;   // she is still lying there. startClimb dresses her
    if (game.shopping) { dressClimber(); drawShop(); return; }
    showScreen("title");
    dressClimber();
  }

  // Makes the browser and the account the same. Returns false if that has to wait.
  async function match() {
    await whoIsIt();
    if (!known()) return true;
    const saves = () => client.from("saves");
    for (let tries = 0; tries < 4; tries++) {
      const { data: row, error } = await saves().select("data, version").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      const { user: owner, version, changed } = note(), same = owner === user.id;
      if (row && !(same && version === row.version)) {
        // Another device was here, or this is another account
        if (!canChange()) return false;
        const replace = same && !changed;
        takeSave(row.data, replace ? "replace" : same ? "my look" : "their look");
        setNote({ user: user.id, version: row.version, changed: !replace });
        if (replace) return true;
      } else if (row && !changed) return true;
      if (!localStorage.getItem(SAVE_KEY)) return true;   // no climber yet, so nothing to keep

      const sent = changes, next = row ? row.version + 1 : 1;
      // The version is checked again here, in case another device saved just now. Then nothing is written, and it starts over.
      // What this version of the game does not know (a tab that was open for days) stays in the account.
      const done = row
        ? await saves().update({ data: { ...row.data, ...save }, version: next }).eq("user_id", user.id).eq("version", row.version).select("version")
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
    if (!client || leaving) return false;
    if (busy) { again = true; return false; }
    busy = true;
    let done = false;
    try { done = await match(); } catch (e) { console.info("Not saved online:", e.message); }
    busy = false;
    draw();
    if (again) { again = false; return sync(); }
    return done;
  }

  // ---------- The Account window ----------

  const box = $("account"), words = $("account-words"), log = $("account-log"), mail = $("account-mail"), code = $("account-code");
  let asked = null;   // the address that a code was sent to, and what kind of code it is
  const isOpen = () => box.classList.contains("show");
  const close = () => box.classList.remove("show");
  function draw() {
    // With accounts, the save code is in the Account window, so that there is one button less
    for (const b of document.querySelectorAll("#more [data-code], #choose [data-code]")) b.hidden = canLogIn;
    for (const b of document.querySelectorAll("[data-account]")) b.hidden = !canLogIn;
    $("account-who").textContent = known() ? `You are logged in as ${user.email}. Your progress is saved in your account.`
      : "Log in to keep your coins, clothes, upgrades and best climbs safe, and to play on with them on any device.";
    if (asked && !known()) $("account-who").textContent = `We sent a code to ${asked.email}. Type it here. It can take a minute, and it may be in your spam.`;
    log.textContent = known() ? "Log out" : "Continue with Google";
    log.hidden = !known() && (Boolean(asked) || !canGoogle);
    mail.hidden = !canMail || known() || Boolean(asked);
    mail.querySelector("label").textContent = canGoogle ? "Or use your email address" : "Your email address";
    code.hidden = known() || !asked;
    words.textContent = trouble;
    drawFirst();
  }
  function open() { trouble = ""; draw(); box.classList.add("show"); }
  function tell(text) { trouble = text; draw(); box.classList.add("show"); }

  // A guest account becomes a Google account. If that Google account already plays, Supabase says so
  // when the player comes back here, and then they log in to it instead (see start).
  async function logIn(keepGuest = true) {
    log.disabled = true;
    try {
      await connect();
      const link = keepGuest && user && user.is_anonymous;
      if (link) sessionStorage.setItem(LINKING_KEY, "yes");
      const { error } = await client.auth[link ? "linkIdentity" : "signInWithOAuth"]({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
      if (error) throw error;
    } catch (e) { tell("Google does not answer. Try again later."); }
    log.disabled = false;
  }

  // By email: first the address, then the code that was sent there
  function whatWentWrong(e) {
    if (e.status === 429) return "Too many tries. Wait a minute and try again.";
    if (e.code === "otp_expired") return "That code is not right, or it is too old.";
    if (["validation_failed", "email_address_invalid"].includes(e.code)) return "Check your email address.";
    return "That did not work. Check your connection and try again.";
  }
  async function submit(form, work) {
    const button = form.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    trouble = "";
    try { await connect(); await work(form.querySelector("input").value.trim()); } catch (e) { trouble = whatWentWrong(e); }
    button.disabled = false;
    draw();
  }
  const sendCode = async (address) => {
    let type = "email";
    if (await whoIsIt() && user.is_anonymous) {
      // The guest account gets this address. If the address already plays, they log in to that account instead
      const { error } = await client.auth.updateUser({ email: address });
      if (!error) type = "email_change";
      else if (error.code !== "email_exists") throw error;
    }
    if (type === "email") {
      const { error } = await client.auth.signInWithOtp({ email: address });
      if (error) throw error;
    }
    asked = { email: address, type };
    code.reset();
  };
  const useCode = async (typed) => {
    const { error } = await client.auth.verifyOtp({ ...asked, token: typed.replace(/\s/g, "") });
    if (error) throw error;
    asked = null;
    await whoIsIt();
    sound.buy();
    sync();
  };
  mail.onsubmit = (e) => { e.preventDefault(); submit(mail, sendCode); };
  code.onsubmit = (e) => { e.preventDefault(); submit(code, useCode); };

  // The progress stays in the account, and the next player here starts fresh
  async function logOut() {
    log.disabled = true;
    const saved = await sync();
    log.disabled = false;
    if (!saved || note().changed) { tell("Not everything is saved yet. Check your connection and try again."); return; }
    leaving = true;
    await client.auth.signOut({ scope: "local" });
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(NOTE_KEY);
    location.reload();
  }

  for (const b of document.querySelectorAll("[data-account]")) b.onclick = () => { b.blur(); sound.tick(); open(); };
  $("account-close").onclick = close;
  box.querySelector("[data-code]").addEventListener("click", close);   // save-code.js opens its own window
  log.onclick = () => { log.blur(); sound.tick(); if (known()) logOut(); else logIn(); };
  $("account-other").onclick = () => { sound.tick(); asked = null; trouble = ""; draw(); };
  // While it is open, keys are not for the game
  for (const type of ["keydown", "keyup"]) document.addEventListener(type, (e) => {
    if (!isOpen()) return;
    e.stopPropagation();
    if (type === "keydown" && e.code === "Escape") close();
  }, true);

  async function start() {
    draw();
    // Back from Google: what went wrong is in the address
    const back = new URLSearchParams(location.search + "&" + location.hash.slice(1)), wrong = back.get("error_code") || back.get("error");
    if (!canStore || !(localStorage.getItem(ACCOUNT_KEY) || back.get("code") || wrong)) return;   // nobody to look up
    const linking = sessionStorage.getItem(LINKING_KEY);
    sessionStorage.removeItem(LINKING_KEY);
    try { await connect(); } catch (e) { console.info("No account now:", e.message); return; }
    if (wrong) {
      history.replaceState(null, "", location.pathname);
      if (linking && wrong === "identity_already_exists") { logIn(false); return; }
      if (wrong !== "access_denied") tell("Logging in with Google did not work. Try again.");
    }
    await sync();
  }

  if (on) {
    addEventListener("load", start);   // when all the other files are there
    if (canStore) {
      afterSave = () => {
        if (leaving) return;
        changes++;
        setNote({ changed: true });
        clearTimeout(timer);
        timer = setTimeout(sync, 2000);   // a few clicks in the shop become one save
      };
      const retry = () => { if (client) sync(); else if (localStorage.getItem(ACCOUNT_KEY)) connect().then(sync, () => {}); };
      addEventListener("online", retry);
      document.addEventListener("visibilitychange", retry);   // before leaving, and to see what another device did
      // Logged out in another tab
      addEventListener("storage", (e) => { if (e.key === NOTE_KEY && !e.newValue && !leaving) location.reload(); });
    }
  }
  return { on, rpc, sync, loggedIn: () => Boolean(known()) };
})();
