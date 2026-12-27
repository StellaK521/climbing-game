// The Install button on phones, under the cog on the start screen: it puts the game on the home screen, with its own icon and in full screen (see app.webmanifest).
//
// Chrome and most other browsers on Android let a button open their install window, once they have sent "beforeinstallprompt".
// Chrome only does that after a tap and about half a minute on the page. Until then, and on iPhones, where no button can
// install anything, it shows the steps instead.
//
// New players on a phone are asked once, right after they chose their climber: installing.askNewPlayer(), called in shop.js. The tutorial starts after "Not now".
// Asking that early means that nobody on an iPhone, where the app starts afresh, leaves coins behind in the browser.
// Who keeps playing in the browser is asked again every few climbs or minutes, when they tap Climb: installing.before(), called in game.js.
const installing = { climbs: 3, minutes: 5 };   // ask again after so many climbs, or so many minutes of play, whichever comes first
{
  const button = $("install"), help = $("install-help"), now = $("install-now"), copy = $("install-link");
  const agent = navigator.userAgent, android = /Android/.test(agent);
  const apple = /iPhone|iPad|iPod/.test(agent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);   // an iPad says it is a Mac
  // Chat and social apps show pages in a small browser of their own, which cannot install anything
  const inOtherApp = /FBAN|FBAV|Instagram|Snapchat|musical_ly|Bytedance|; wv\)/.test(agent) || (/iPhone|iPad|iPod/.test(agent) && !/Safari\//.test(agent));
  const isApp = () => navigator.standalone === true || ["fullscreen", "standalone"].some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches);
  const DONE = "dyno-dash-installed";   // on Android the app and the browser share this, so the button goes away in both
  const remember = (yes) => { try { if (yes) localStorage.setItem(DONE, "1"); else localStorage.removeItem(DONE); } catch (e) { /* then it stays */ } };
  const installed = () => { try { return Boolean(localStorage.getItem(DONE)); } catch (e) { return false; } };

  const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14.5v-12M8 6l4-4 4 4M7.5 10H5v11.5h14V10h-2.5"/></svg>';
  const steps = () => {
    if (inOtherApp) return [`This page is open inside another app. Copy the link and open it in <b>${apple ? "Safari" : "Chrome"}</b>.`, "Tap <b>Install</b> again there."];
    if (apple) return [`Tap ${SHARE} <b>Share</b>. If you don't see it, tap <b>•••</b> next to the address first.`, "Scroll down and tap <b>Add to Home Screen</b>.", "Tap <b>Add</b>. Dyno Dash is now on your home screen."];
    return ["Tap <b>⋮</b>, the menu of your browser.", "Tap <b>Add to Home screen</b> or <b>Install app</b>.", "Tap <b>Install</b>. Dyno Dash is now on your home screen."];
  };

  let ask = null;   // the browser's install window, once it lets us open it
  const draw = () => {
    button.hidden = isApp() || !(ask || ((android || apple) && !installed()));
    const asking = help.classList.contains("asking");
    now.hidden = !ask && !asking;
    help.querySelector("ol").hidden = Boolean(ask) || asking;
    $("install-later").hidden = !asking;
    $("install-close").textContent = asking ? "Not now" : "Close";
  };
  const close = () => { help.classList.remove("show", "asking"); $("install-have").hidden = true; goOn = null; };

  // What was played since the last time they were asked. "never" is for players who say that they have the app: an iPhone does not tell us
  const ASKED = "dyno-dash-install-asked";
  const since = { climbs: 0, seconds: 0, never: false };
  try { Object.assign(since, JSON.parse(localStorage.getItem(ASKED))); } catch (e) { /* counting starts now */ }
  const store = () => { try { localStorage.setItem(ASKED, JSON.stringify(since)); } catch (e) { /* then it counts until the page is closed */ } };
  setInterval(() => { if (!document.hidden) { since.seconds += 10; store(); } }, 10000);

  let goOn = null;   // the climb that waits for the answer
  const question = (again) => {
    draw();
    if (!touch.on || button.hidden || since.never) return false;   // on a computer, in the app itself, or installed already
    since.climbs = since.seconds = 0;
    store();
    $("install-have").hidden = !again;
    copy.hidden = $("install-code").hidden = true;
    help.classList.add("show", "asking");
    draw();
    return true;
  };
  installing.askNewPlayer = (climb) => { if (question(false)) goOn = climb; else climb(); };
  // Starts the climb, or asks first when it is time to. The climb then starts after "Not now"
  installing.before = (climb) => {
    const start = () => { since.climbs++; store(); climb(); };
    const due = since.climbs >= installing.climbs || since.seconds >= installing.minutes * 60;
    if (due && !party.on && question(true)) goOn = start; else start();
  };
  const answer = () => { const next = goOn; close(); if (next) next(); };
  const open = () => {
    help.classList.remove("asking");
    $("install-have").hidden = true;
    goOn = null;
    help.querySelector("ol").innerHTML = steps().map((step) => `<li>${step}</li>`).join("");
    copy.hidden = !inOtherApp;
    copy.textContent = "Copy the link";
    // On an iPhone the app does not see what the browser remembers
    $("install-code").hidden = !apple || inOtherApp || !save.who || !(save.coins || save.runs);
    draw();
    help.classList.add("show");
  };
  const install = async () => {
    const box = ask;
    ask = null;   // it can be opened only once. If they say no, the browser may send another
    try {
      box.prompt();
      if ((await box.userChoice).outcome === "accepted") remember(true);
      close();
    } catch (e) { open(); }
    draw();
  };

  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();   // no bar from the browser itself: the button is there
    ask = e;
    remember(false);   // the browser only asks when the game is not installed (any more)
    draw();
  });
  addEventListener("appinstalled", () => { ask = null; remember(true); close(); draw(); });

  button.onclick = () => { button.blur(); sound.tick(); if (ask) install(); else open(); };
  now.onclick = () => { if (ask) install(); else open(); };
  // A tap beside the question means "not now", so that it never stays in front of the climb
  window.addEventListener("pointerdown", (e) => { if (help.classList.contains("asking") && !help.contains(e.target)) close(); }, true);
  $("install-close").onclick = answer;
  $("install-have").onclick = () => { since.never = true; store(); answer(); };
  $("install-code").querySelector("button").onclick = () => { close(); document.querySelector("#more [data-code]").click(); };
  copy.onclick = async () => {
    const link = document.querySelector('meta[property="og:url"]').content;
    try { await navigator.clipboard.writeText(link); copy.textContent = "Copied!"; } catch (e) { copy.textContent = link; }
  };
  if (isApp()) remember(true);
  draw();
}
