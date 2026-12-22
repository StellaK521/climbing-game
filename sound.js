// The game only plays real recordings, from recordings.js. For now those are hitting the ground, and the trampoline.
// The other files also say when other sounds could play, such as sound.grab() or sound.coin().
// Those stay silent until there is a recording for them.

const sound = (() => {
  let ctx = null, out = null;
  const ready = {};   // the recordings, once the browser has unpacked them

  // Browsers only allow sound after a click or key press, so nothing starts before that
  function start() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try { ctx = new Audio(); } catch (e) { ctx = null; return; }
    out = ctx.createGain();
    out.gain.value = save.muted ? 0 : 1;
    out.connect(ctx.destination);
    for (const name in RECORDINGS) {
      const file = Uint8Array.from(atob(RECORDINGS[name]), (c) => c.charCodeAt(0));
      ctx.decodeAudioData(file.buffer, (buffer) => { ready[name] = buffer; }, () => {});
    }
  }

  const last = {};
  function play(name, loud = 1) {
    if (!ready[name]) return;
    if (last[name]) last[name].stop();   // the same sound never plays on top of itself
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = ready[name];
    g.gain.value = loud;
    s.connect(g).connect(out);
    s.start();
    last[name] = s;
  }

  const sounds = {
    start,
    mute(on) { if (out) out.gain.value = on ? 0 : 1; },
    splat() { play("ground"); },   // once in every fall, see ragdoll.js
    poof() { play("poof", 0.6); },
    boing() { play("boing", 0.75); },
  };
  return new Proxy(sounds, { get: (all, name) => all[name] || (() => {}) });
})();
