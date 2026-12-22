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
  // A body that lands on grass and gravel, worked out sample by sample. It is all noise and no notes, because
  // a note makes it sound like a drum: a heavy "whump", a wet slap, and grass and little stones that scatter.
  function makeSplat() {
    const rate = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.floor(rate * 0.8), rate), d = buffer.getChannelData(0), rnd = () => Math.random() * 2 - 1;
    const share = (f) => 1 - Math.exp((-2 * Math.PI * f) / rate);   // how quickly a filter follows
    const second = 0.05 + Math.random() * 0.025;   // the rest of the body lands a moment later
    let low1 = 0, low2 = 0, rumble = 0, slap1 = 0, slap2 = 0, deep = 0, fine = 0, stones = 0, goal = 0, peak = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, t2 = Math.max(0, t - second);
      const body = Math.min(1, t / 0.005) * Math.exp(-t / 0.055) + (t2 ? 0.55 * Math.min(1, t2 / 0.006) * Math.exp(-t2 / 0.07) : 0);
      low1 += (rnd() - low1) * share(210);
      low2 += (low1 - low2) * share(210);
      rumble += (low2 - rumble) * share(45);
      // Wet things sound bright for a moment, and then dull
      const wet = Math.min(1, t / 0.0015) * Math.exp(-t / 0.022) + (t2 ? 0.6 * Math.min(1, t2 / 0.003) * Math.exp(-t2 / 0.035) : 0);
      slap1 += (rnd() - slap1) * share(500 + 2600 * Math.exp(-t / 0.03));
      slap2 += (slap1 - slap2) * share(500 + 2600 * Math.exp(-t / 0.03));
      deep += (slap2 - deep) * share(180);
      // Grass and stones: hiss that comes and goes many times
      if (i % Math.floor(rate / 160) === 0) goal = Math.random() ** 3;
      stones += (goal - stones) * share(110);
      const hiss = rnd();
      fine += (hiss - fine) * share(1400);
      d[i] = (low2 - rumble) * 9 * body + (slap2 - deep) * 2.1 * wet + (hiss - fine) * 0.3 * stones * Math.min(1, t / 0.012) * Math.exp(-t / 0.15);
      peak = Math.max(peak, Math.abs(d[i]));
    }
    for (let i = 0; i < d.length; i++) d[i] = 0.95 * Math.tanh((d[i] / peak) * 1.8);   // rounds off the highest peaks, so that all of it is louder
    return buffer;
  }

  // Voices. A voice is a buzz from the throat that gets its colour from the mouth: a half open "uh" for a
  // grunt, and a wide open "aah" for a scream. The girl has a higher and lighter voice than the boy.
  //   long: seconds, pitch: girl and boy, bend: how the pitch goes from start to end (1 = not at all),
  //   mouth: the three tones that make the vowel, as [height, width, loudness], bright and rough: 0 to 1
  const UH = [[560, 90, 1], [1080, 130, 2.4], [2450, 220, 1.6]], AAH = [[820, 130, 1], [1280, 160, 1.5], [2750, 260, 2.2]];
  const VOICES = {
    grunt: { long: 0.3, pitch: [230, 125], bend: [1.1, 0.93, 0.76], mouth: UH, bright: 0.5, rough: 0.9, loud: 0.42 },
    scream: { long: 0.62, pitch: [470, 265], bend: [0.82, 1.12, 0.66], mouth: AAH, bright: 0.85, rough: 1.6, loud: 0.62 },
  };
  function makeVoice(boy, kind) {
    const { long, pitch: pitches, bend, mouth: vowel, bright, rough } = VOICES[kind];
    const rate = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.floor(rate * (long + 0.12)), rate), d = buffer.getChannelData(0);
    const pitch = pitches[boy ? 1 : 0] * (0.93 + Math.random() * 0.14), size = boy ? 1 : 1.17, rnd = () => Math.random() * 2 - 1;
    const mouth = vowel.map(([f, wide, loud]) => ({ f: f * size * (0.95 + Math.random() * 0.1), wide, loud, a: 0, b: 0 }));
    let turn = 0, shiver = 0, soft = 0, was = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, along = t / long;
      shiver += (rnd() - shiver) * 0.004;
      const at = Math.min(1, along), height = at < 0.25 ? mix(bend[0], bend[1], smooth(at * 4)) : mix(bend[1], bend[2], smooth((at - 0.25) / 0.75));
      turn += (pitch * (height + shiver * rough)) / rate;
      // The throat opens and closes once each turn
      const p = turn % 1, open = p < 0.6 ? Math.sin((Math.PI * p) / 0.6) ** 2 : 0;
      const voice = Math.min(1, t / 0.018) * Math.exp(-(Math.max(0, along - 0.3) ** 2) * 4.5), breath = Math.min(1, t / 0.03) * Math.exp(-t / (long * 0.75));
      soft += (open * voice - soft) * bright;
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
  function speak(kind, wait = 0.03) {
    if (!ctx) return;
    const boy = save.who === "boy", name = kind + (boy ? "-boy" : "-girl"), s = ctx.createBufferSource(), g = ctx.createGain();
    voices[name] = voices[name] || [0, 1, 2, 3].map(() => makeVoice(boy, kind));
    s.buffer = voices[name][Math.floor(Math.random() * 4)];
    s.playbackRate.value = 0.96 + Math.random() * 0.08;
    g.gain.value = VOICES[kind].loud;
    s.connect(g).connect(out);
    s.start(ctx.currentTime + wait);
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
    // A chalky hand on a hold: a soft, dry pat, without a voice. Only big dynos get a grunt.
    grab() { hiss("lowpass", 900, 260, 0.07, 0.24, 0.5); hiss("bandpass", 2300, 1500, 0.06, 0.035, 0.6, 0.012); },
    dynoGrab() { hiss("lowpass", 1800, 200, 0.24, 0.9); speak("grunt"); },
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
    // Hitting the ground, with an "aah!" right after it. A soft landing is quieter and duller than a hard one.
    splat(hard = 1) {
      if (!ctx) return;
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = splats[Math.floor(Math.random() * splats.length)];
      src.playbackRate.value = 0.94 + Math.random() * 0.12;
      f.type = "lowpass";
      f.frequency.value = 900 + 9000 * hard;
      g.gain.value = 0.35 + 0.65 * hard;
      src.connect(f).connect(g).connect(ground);
      src.start();
      speak("scream", 0.06);
    },
    // Brushing past planks or a ledge on the way down
    brush() { hiss("lowpass", 700, 200, 0.12, 0.35); },
    heart() { tone("sine", 66, 44, 0.14, 0.8); tone("sine", 60, 40, 0.16, 0.6, 0.18); },
    over() { [392, 330, 262].forEach((f, i) => tone("triangle", f, f * 0.98, 0.42, 0.16, 0.25 + i * 0.17)); },
    best() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone("triangle", f, f, 0.36, 0.17, 0.3 + i * 0.1)); },
  };
})();
