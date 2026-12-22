// The game only plays the sounds from recordings.js. For now those are getting a hold, climbing
// a ladder, hitting the ground, the trampoline, the seagulls, the shark, and the sea in the background.
// The wind while you fall is made here, because it has to follow the fall.
// The other files also say when other sounds could play, such as sound.goat() or sound.coin().
// Those stay silent until there is a sound for them.

const sound = (() => {
  let ctx = null, out = null, wind = null, sea = null;   // out is for the sound effects
  const ready = {};   // the recordings, once the browser has unpacked them

  // Browsers only allow sound after a click or key press, so nothing starts before that
  function start() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try { ctx = new Audio(); } catch (e) { ctx = null; return; }
    out = ctx.createGain();
    out.gain.value = save.sounds.effects ? 1 : 0;
    out.connect(ctx.destination);
    wind = makeWind();
    // Quiet while another tab is open, because the game stands still then
    document.addEventListener("visibilitychange", () => { document.hidden ? ctx.suspend() : ctx.resume(); });
    for (const name in RECORDINGS) {
      const file = Uint8Array.from(atob(RECORDINGS[name]), (c) => c.charCodeAt(0));
      ctx.decodeAudioData(file.buffer, (buffer) => { ready[name] = buffer; if (name === "sea") sea = makeSeaSound(buffer); }, () => {});
    }
  }

  // The sea goes on and on. The recording holds a bit more than one round, so that the jump back cannot be heard.
  function makeSeaSound(buffer) {
    const source = ctx.createBufferSource(), loud = ctx.createGain();
    Object.assign(source, { buffer, loop: true, loopStart: 0.2, loopEnd: 6.05 });
    loud.gain.value = 0;
    source.connect(loud).connect(ctx.destination);
    source.start(0, 0.2);
    return loud;
  }

  // Air rushing past: soft, low noise. No bright hiss in it, because that sounds like a waterfall.
  function makeWind() {
    const long = 5, noise = ctx.createBuffer(1, ctx.sampleRate * long, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource(), loud = ctx.createGain(), dull = ctx.createBiquadFilter();
    source.buffer = noise;
    source.loop = true;
    dull.type = "lowpass";
    dull.frequency.value = 900;
    loud.gain.value = 0;
    // A wide rush, and a narrow howl a bit higher
    const parts = [[1.1, 1], [9, 0.9]].map(([narrow, much]) => {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = "bandpass";
      f.Q.value = narrow;
      g.gain.value = much;
      source.connect(f).connect(g).connect(dull);
      return f;
    });
    dull.connect(loud).connect(out);
    source.start();
    return { rush: parts[0], howl: parts[1], loud };
  }

  // Runs every frame. The wind gets stronger the longer she falls, comes in gusts, and stops when she lands.
  function update() {
    // The sea gets softer the higher she is
    if (sea) sea.gain.setTargetAtTime(onSea() && save.sounds.background ? mix(0.42, 0.1, clamp(view.h / PX / 120, 0, 1)) * clamp((320 - view.h / PX) / 60, 0, 1) : 0, ctx.currentTime, 0.25);
    if (!wind) return;
    const falling = game.mode === "fall" && !ragdoll.landed, t = game.overTime, now = ctx.currentTime;
    const gust = 0.5 + 0.3 * Math.sin(t * 5.3 + 1) + 0.2 * Math.sin(t * 11.9);
    const strong = falling ? smooth(t / 1.6) : 0;
    wind.loud.gain.setTargetAtTime(strong * (0.5 + 0.35 * gust), now, falling ? 0.09 : 0.035);
    if (!falling) return;
    wind.rush.frequency.setTargetAtTime(170 + 260 * strong + 90 * gust, now, 0.1);
    wind.howl.frequency.setTargetAtTime(330 + 260 * strong + 120 * gust, now, 0.12);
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

  // Sounds with several takes play them in turn: grab1, grab2 and so on
  const take = {};
  function next(name, count, loud) {
    take[name] = (take[name] || 0) % count + 1;
    play(name + take[name], loud);
  }

  const sounds = {
    start, update,
    mute() { if (out) out.gain.value = save.sounds.effects ? 1 : 0; update(); },
    grab() { next("grab", 4, 0.75); },
    dynoGrab() { next("grab", 4, 1); },
    rung(loud = 0.65) { next("rung", 3, loud); },
    splat() { play("ground"); },   // once in every fall, see ragdoll.js
    gull() { play("gull", 0.7); },
    gullStop() { if (last.gull) { last.gull.stop(ctx.currentTime + 0.05); delete last.gull; } },
    shark() { play("shark"); },
    poof() { play("poof", 0.6); },
    boing() { play("boing", 0.75); },
  };
  return new Proxy(sounds, { get: (all, name) => all[name] || (() => {}) });
})();
