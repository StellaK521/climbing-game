// All sounds are made by code, so there are no sound files.
// Browsers only allow sound after a click or key press, so nothing starts before that.

const sound = (() => {
  let ctx = null, out = null, ground = null, splats = null, voices = {}, noise = null, wind = null, forest = null, music = null, nextBird = 0, nextNote = 0;

  function start() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try { ctx = new Audio(); } catch (e) { ctx = null; return; }
    out = ctx.createGain();
    out.gain.value = save.muted ? 0 : 0.8;
    const soft = ctx.createDynamicsCompressor();
    out.connect(soft).connect(ctx.destination);
    // The landing has its own way out, so that the compressor does not flatten it
    ground = ctx.createGain();
    ground.gain.value = save.muted ? 0 : 0.8;
    ground.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    splats = [0, 1, 2].map(() => makeSplat());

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
  function hiss(type, freq, to, long, loud, q = 1, wait = 0) {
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
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random());
    s.stop(t + long + 0.05);
  }
  // A body that lands on grass and gravel, worked out sample by sample: a dull thump, a wet splat that
  // comes in a few quick slaps, and lots of little stones and blades of grass that scatter after it
  function makeSplat({ thump = 1, wet = 1, grit = 1 } = {}) {
    const rate = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.floor(rate * 0.75), rate), d = buffer.getChannelData(0), rnd = () => Math.random() * 2 - 1;
    const slaps = [[0, 1, 0.02], [0.028 + Math.random() * 0.012, 0.75, 0.024], [0.07 + Math.random() * 0.02, 0.5, 0.035], [0.125 + Math.random() * 0.03, 0.22, 0.04]];
    let turn = 0, low1 = 0, low2 = 0, band = 0, slow = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, start = Math.min(1, t / 0.002);
      turn += (2 * Math.PI * (58 + 75 * Math.exp(-t / 0.016))) / rate;
      low1 += (rnd() - low1) * 0.055;
      low2 += (low1 - low2) * 0.055;
      let env = 0;
      for (const [at, loud, long] of slaps) if (t > at) env += loud * Math.min(1, (t - at) / 0.0015) * Math.exp(-(t - at) / long);
      // The splat gets duller as it goes, like something wet
      const f = 2 * Math.sin((Math.PI * (380 + 1500 * Math.exp(-t / 0.045))) / rate);
      slow += f * band;
      band += f * (rnd() - slow - 0.75 * band);
      d[i] = start * (thump * (0.5 * Math.sin(turn) * Math.exp(-t / 0.06) + 5 * low2 * Math.exp(-t / 0.075)) + wet * 1.7 * band * env);
    }
    for (let n = 0; n < 70 * grit; n++) {
      const at = Math.floor((0.004 - Math.log(1 - Math.random()) * 0.085) * rate), f = 2 * Math.sin((Math.PI * (900 + Math.random() * 3600)) / rate);
      const long = (0.0015 + Math.random() * 0.005) * rate, loud = 0.5 * Math.random() ** 2 * Math.exp(-at / rate / 0.16);
      let b = 0, l = 0;
      for (let i = 0; i < long * 5 && at + i < d.length; i++) {
        l += f * b;
        b += f * (rnd() - l - 0.5 * b);
        d[at + i] += b * loud * Math.exp(-i / long);
      }
    }
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < d.length; i++) d[i] = 0.95 * Math.tanh((d[i] / peak) * 2);   // rounds off the highest peaks, so that all of it is louder
    return buffer;
  }

  // A short, soft grunt. A voice is a buzz from the throat that gets its colour from the mouth: here a half
  // open "uh", with some breath. The girl has a higher and lighter voice than the boy.
  function makeGrunt(boy, big) {
    const rate = ctx.sampleRate, long = big ? 0.3 : 0.17, buffer = ctx.createBuffer(1, Math.floor(rate * (long + 0.12)), rate), d = buffer.getChannelData(0);
    const pitch = (boy ? 112 : 205) * (0.93 + Math.random() * 0.14) * (big ? 1.12 : 1), size = boy ? 1 : 1.17, rnd = () => Math.random() * 2 - 1;
    const mouth = [[560, 90, 1], [1080, 130, 2.4], [2450, 220, 1.6]].map(([f, wide, loud]) => ({ f: f * size * (0.95 + Math.random() * 0.1), wide, loud, a: 0, b: 0 }));
    let turn = 0, shiver = 0, soft = 0, was = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, along = t / long;
      shiver += (rnd() - shiver) * 0.004;
      turn += (pitch * (1.1 - 0.34 * Math.min(1, along) + shiver * 0.9)) / rate;
      // The throat opens and closes once each turn
      const p = turn % 1, open = p < 0.6 ? Math.sin((Math.PI * p) / 0.6) ** 2 : 0;
      const voice = Math.min(1, t / 0.018) * Math.exp(-(Math.max(0, along - 0.3) ** 2) * 4.5), breath = Math.min(1, t / 0.03) * Math.exp(-t / (long * 0.75));
      soft += (open * voice - soft) * 0.5;
      const from = (soft - was) * 9 + rnd() * (0.05 + open * 0.07) * breath;
      was = soft;
      let out = 0;
      for (const m of mouth) {
        // The mouth closes a little at the end
        const f = m.f * (1 - 0.16 * Math.min(1, along)), k = Math.exp((-Math.PI * m.wide) / rate), y = (1 - k) * from + 2 * k * Math.cos((2 * Math.PI * f) / rate) * m.a - k * k * m.b;
        m.b = m.a;
        m.a = y;
        out += y * m.loud;
      }
      d[i] = out * Math.min(1, (d.length - i) / (rate * 0.03));
    }
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < d.length; i++) d[i] *= 0.9 / peak;
    return buffer;
  }
  function grunt(big) {
    if (!ctx) return;
    const boy = save.who === "boy", name = boy + "-" + big, s = ctx.createBufferSource(), g = ctx.createGain();
    voices[name] = voices[name] || [0, 1, 2, 3].map(() => makeGrunt(boy, big));
    s.buffer = voices[name][Math.floor(Math.random() * 4)];
    s.playbackRate.value = 0.96 + Math.random() * 0.08;
    g.gain.value = big ? 0.42 : 0.24;
    s.connect(g).connect(out);
    s.start(ctx.currentTime + 0.03);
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
    mute(on) { if (out) { out.gain.value = on ? 0 : 0.8; ground.gain.value = on ? 0 : 0.8; } },
    // Her hand on a hold, with a soft grunt
    grab() { hiss("lowpass", 1100, 250, 0.1, 0.4); grunt(false); },
    dynoGrab() { hiss("lowpass", 1800, 200, 0.24, 0.9); grunt(true); },
    bigGrab() { hiss("lowpass", 1800, 200, 0.24, 0.9); tone("sine", 130, 50, 0.26, 0.8); },
    step() { hiss("bandpass", 900, 500, 0.07, 0.13); },
    jump() { hiss("bandpass", 400, 1500, 0.4, 0.5, 0.8); },
    miss() { tone("triangle", 330, 110, 0.35, 0.3); },
    choose() { hiss("bandpass", 700, 500, 0.035, 0.1); },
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
    chest() {
      hiss("bandpass", 420, 900, 0.3, 0.5, 6);
      tone("triangle", 120, 190, 0.26, 0.3);
      [784, 988, 1175, 1568].forEach((f, i) => tone("sine", f, f, 0.3, 0.13, 0.25 + i * 0.07));
    },
    boost() { hiss("highpass", 2600, 5200, 0.35, 0.3); [523, 784, 1046].forEach((f, i) => tone("triangle", f, f * 1.03, 0.24, 0.2, i * 0.06)); },
    boostEnd() { tone("triangle", 520, 300, 0.25, 0.14); },
    buy() { [523, 659, 784, 1046].forEach((f, i) => tone("triangle", f, f, 0.22, 0.2, i * 0.07)); },
    no() { tone("square", 160, 120, 0.16, 0.08); },
    dragon() { tone("sawtooth", 150, 62, 0.75, 0.3); tone("sawtooth", 97, 45, 0.85, 0.32, 0.03); hiss("bandpass", 1100, 260, 0.8, 0.7, 0.8); },
    goat(loud = 1) {
      const f = 370 + Math.random() * 90;
      for (let i = 0; i < 7; i++) tone("sawtooth", f * (i % 2 ? 0.9 : 1.04) * (1 - i * 0.02), f * (i % 2 ? 1 : 0.92) * (1 - i * 0.02), 0.085, 0.13 * loud * (1 - i * 0.09), i * 0.068);
    },
    // Hitting the ground. A soft landing is quieter and duller than a hard one.
    thud(hard = 1) {
      if (!ctx) return;
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = splats[Math.floor(Math.random() * splats.length)];
      src.playbackRate.value = 0.94 + Math.random() * 0.12;
      f.type = "lowpass";
      f.frequency.value = 900 + 9000 * hard;
      g.gain.value = 0.12 + 0.88 * hard;
      src.connect(f).connect(g).connect(ground);
      src.start();
    },
    heart() { tone("sine", 66, 44, 0.14, 0.8); tone("sine", 60, 40, 0.16, 0.6, 0.18); },
    over() { [392, 330, 262].forEach((f, i) => tone("triangle", f, f * 0.98, 0.42, 0.16, 0.25 + i * 0.17)); },
    best() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone("triangle", f, f, 0.36, 0.17, 0.3 + i * 0.1)); },
  };
})();
