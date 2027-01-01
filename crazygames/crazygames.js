// Only in the CrazyGames copy of the game: tells CrazyGames when somebody is playing, and listens to its mute button.
// The game works the same when their script cannot be loaded.

// install.js is not in this copy, so the Climb button and a new player go straight on
const installing = { before: (climb) => climb(), askNewPlayer: (climb) => climb() };

const portal = (() => {
  let game = null, playing = false, told = false;
  const me = { muted: false };
  const tell = () => {
    if (!game || playing === told) return;
    told = playing;
    try { playing ? game.gameplayStart() : game.gameplayStop(); } catch (e) { console.info("CrazyGames:", e.message); }
  };
  const settings = (now) => { me.muted = Boolean(now && now.muteAudio); sound.mute(); };

  // Called with every screen that opens, see showScreen in game.js
  me.screen = (name) => { playing = name === "play"; tell(); };

  const script = document.createElement("script");
  script.src = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
  script.onload = async () => {
    try {
      const { SDK } = window.CrazyGames;
      await SDK.init();
      if (SDK.environment === "disabled") return;
      game = SDK.game;
      settings(game.settings);
      game.addSettingsChangeListener(settings);
      tell();
    } catch (e) { console.info("CrazyGames:", e.message); }
  };
  document.head.append(script);
  return me;
})();
