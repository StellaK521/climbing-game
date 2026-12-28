// Only on the test page, right after save.js. The page is a copy of the game that must not reach the real one:
// no accounts, no leaderboards and no feedback mails, and the climber on it has her own coins.
SETTINGS.online.url = SETTINGS.online.key = SETTINGS.feedbackKey = "";
SETTINGS.steer = "stick";
Object.defineProperty(navigator, "serviceWorker", { value: undefined });   // the page cannot have one, and asking for it may throw
if (!save.who) {
  Object.assign(save, { who: "girl", coins: 5000, runs: 1, gymTutorial: true, maps: ["tree", "cliff", "sea", "snow", "cap"] });
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* then she starts again the next time */ }
}
