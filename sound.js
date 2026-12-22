// All sounds are made by code, so there are no sound files.
// Browsers only allow sound after a click or key press, so nothing starts before that.

const sound = (() => {
  let ctx = null, out = null, boom = null, noise = null, wind = null, forest = null, music = null, nextBird = 0, nextNote = 0;

  function start() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try { ctx = new Audio(); } catch (e) { ctx = null; return; }
    out = ctx.createGain();
    out.gain.value = save.muted ? 0 : 0.8;
    const soft = ctx.createDynamicsCompressor();
    out.connect(soft).connect(ctx.destination);
    // Big thumps have their own way out: pushed until they buzz a little, which small speakers can play too,
    // and not made softer by the compressor
    boom = ctx.createGain();
    boom.gain.value = save.muted ? 0 : 0.5;
    const push = ctx.createWaveShaper(), low = ctx.createBiquadFilter();
    push.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3.2));
    push.oversample = "2x";
    low.type = "lowpass";
    low.frequency.value = 1500;
    boom.input = ctx.createGain();
    boom.input.connect(push).connect(low).connect(boom).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const loop = (type, freq, q) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise;
      s.loop = true;
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      g.gain.value = 0;
      s.connect(f).connect(g).connect(out);
      s.start();
      return { f, g };
    };
    wind = loop("bandpass", 380, 0.7);
    forest = loop("highpass", 5200, 0.3);
    music = ctx.createGain();
    music.gain.value = 0.16;
    const echo = ctx.createDelay(1), back = ctx.createGain();
    echo.delayTime.value = 0.42;
    back.gain.value = 0.38;
    music.connect(out);
    music.connect(echo).connect(back).connect(echo);
    back.connect(out);
  }

  // A burst of filtered noise: hands, feet, air
  function hiss(type, freq, to, long, loud, q = 1, wait = 0, into = out) {
    if (!ctx) return;
    const t = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.02, long / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    s.connect(f).connect(g).connect(into || out);
    s.start(t, Math.random());
    s.stop(t + long + 0.05);
  }
  function tone(shape, freq, to, long, loud, wait = 0, into = out) {
    if (!ctx) return;
    const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = shape;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.015, long / 5));
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(into || out);
    o.start(t);
    o.stop(t + long + 0.05);
  }

  const TUNE = [220, 277.2, 329.6, 415.3, 440, 554.4, 659.3];
  // Runs every frame: wind gets louder higher up, birds sing in the forest, soft notes play
  function update(metres) {
    if (!ctx) return;
    const t = ctx.currentTime, space = clamp((metres - 330) / 90, 0, 1);
    const gust = 0.6 + 0.4 * Math.sin(view.time * 0.5) * Math.sin(view.time * 0.23);
    wind.g.gain.setTargetAtTime((0.02 + 0.07 * clamp(metres / 200, 0, 1)) * gust * (1 - space * 0.85), t, 0.25);
    wind.f.frequency.setTargetAtTime(300 + Math.min(metres, 300) * 0.5 + gust * 100, t, 0.3);
    forest.g.gain.setTargetAtTime(0.012 * clamp(1 - metres / 90, 0, 1), t, 0.5);
    if (view.time > nextBird && metres < 110) {
      nextBird = view.time + 1.8 + Math.random() * 5;
      const f = 2300 + Math.random() * 1700;
      for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) tone("sine", f * (1 + Math.random() * 0.2), f * (0.8 + Math.random() * 0.5), 0.09, 0.025, i * 0.13);
    }
    if (view.time > nextNote) {
      nextNote = view.time + 1.4 + Math.random() * 2.2;
      const f = TUNE[Math.floor(Math.random() * TUNE.length)] * (space > 0.5 ? 0.75 : 1);
      tone("sine", f, f * 0.999, 3.2, 0.3, 0, music);
      if (Math.random() < 0.4) tone("triangle", f * 1.5, f * 1.498, 2.6, 0.1, 0.35, music);
    }
  }

  return {
    start, update,
    mute(on) { if (out) { out.gain.value = on ? 0 : 0.8; boom.gain.value = on ? 0 : 0.5; } },
    grab() { hiss("lowpass", 1500, 300, 0.12, 0.6); tone("sine", 170, 80, 0.12, 0.45); },
    bigGrab() { hiss("lowpass", 1800, 200, 0.24, 0.9); tone("sine", 130, 50, 0.26, 0.8); },
    step() { hiss("bandpass", 900, 500, 0.07, 0.13); },
    jump() { hiss("bandpass", 400, 1500, 0.4, 0.5, 0.8); },
    miss() { tone("triangle", 330, 110, 0.35, 0.3); },
    green() { tone("sine", 880, 885, 0.06, 0.05); },
    tick() { tone("triangle", 540, 520, 0.04, 0.09); },
    coin(n = 0) { tone("sine", 1046 * (1 + n * 0.06), 1050 * (1 + n * 0.06), 0.09, 0.2); tone("sine", 1568 * (1 + n * 0.06), 1570 * (1 + n * 0.06), 0.28, 0.2, 0.07); },
    // A bite, and then power that shoots up
    eat() {
      hiss("bandpass", 1900, 900, 0.08, 0.6);
      hiss("bandpass", 1500, 800, 0.08, 0.5, 1, 0.1);
      tone("sawtooth", 110, 520, 0.5, 0.2, 0.16);
      tone("triangle", 220, 1046, 0.5, 0.42, 0.16);
      hiss("bandpass", 350, 5200, 0.52, 0.55, 1.4, 0.16);
      [1046, 1318, 1568, 2093].forEach((f, i) => tone("triangle", f, f * 1.005, 0.42 - i * 0.04, 0.2, 0.6 + i * 0.045));
    },
    buy() { [523, 659, 784, 1046].forEach((f, i) => tone("triangle", f, f, 0.22, 0.2, i * 0.07)); },
    chest() {
      hiss("bandpass", 420, 900, 0.3, 0.5, 6);
      tone("triangle", 120, 190, 0.26, 0.3);
      [784, 988, 1175, 1568].forEach((f, i) => tone("sine", f, f, 0.3, 0.13, 0.25 + i * 0.07));
    },
    boost() { hiss("highpass", 2600, 5200, 0.35, 0.3); [523, 784, 1046].forEach((f, i) => tone("triangle", f, f * 1.03, 0.24, 0.2, i * 0.06)); },
    boostEnd() { tone("triangle", 520, 300, 0.25, 0.14); },
    no() { tone("square", 160, 120, 0.16, 0.08); },
    dragon() { tone("sawtooth", 150, 62, 0.75, 0.3); tone("sawtooth", 97, 45, 0.85, 0.32, 0.03); hiss("bandpass", 1100, 260, 0.8, 0.7, 0.8); },
    goat(loud = 1) {
      const f = 370 + Math.random() * 90;
      for (let i = 0; i < 7; i++) tone("sawtooth", f * (i % 2 ? 0.9 : 1.04) * (1 - i * 0.02), f * (i % 2 ? 1 : 0.92) * (1 - i * 0.02), 0.085, 0.13 * loud * (1 - i * 0.09), i * 0.068);
    },
    // Hitting the ground: one big thump with a slap at the start, and a low rumble after it
    thud(hard = 1) {
      if (!ctx) return;
      const to = boom.input;
      tone("sine", 190, 48, 0.3 + 0.35 * hard, 1.15 * hard, 0, to);
      tone("triangle", 330, 92, 0.16 + 0.12 * hard, 0.7 * hard, 0, to);
      hiss("lowpass", 1500, 140, 0.1 + 0.1 * hard, 0.9 * hard, 0.7, 0, to);
      hiss("lowpass", 240, 70, 0.3 + 0.45 * hard, 0.45 * hard, 0.8, 0.04, to);
    },
    heart() { tone("sine", 66, 44, 0.14, 0.8); tone("sine", 60, 40, 0.16, 0.6, 0.18); },
    over() { [392, 330, 262].forEach((f, i) => tone("triangle", f, f * 0.98, 0.42, 0.16, 0.25 + i * 0.17)); },
    best() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone("triangle", f, f, 0.36, 0.17, 0.3 + i * 0.1)); },
  };
})();
