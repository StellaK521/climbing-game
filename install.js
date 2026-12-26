// The Install button on phones, under the cog on the start screen: it puts the game on the home screen, with its own icon and in full screen (see app.webmanifest).
//
// Chrome and most other browsers on Android let a button open their install window, once they have sent "beforeinstallprompt".
// Chrome only does that after a tap and about half a minute on the page. Until then, and on iPhones, where no button can
// install anything, it shows the steps instead.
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
    now.hidden = !ask;
    help.querySelector("ol").hidden = Boolean(ask);
  };
  const close = () => help.classList.remove("show");
  const open = () => {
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
  now.onclick = install;
  $("install-close").onclick = close;
  $("install-code").querySelector("button").onclick = () => { close(); document.querySelector("#more [data-code]").click(); };
  copy.onclick = async () => {
    const link = document.querySelector('meta[property="og:url"]').content;
    try { await navigator.clipboard.writeText(link); copy.textContent = "Copied!"; } catch (e) { copy.textContent = link; }
  };
  if (isApp()) remember(true);
  draw();
}
