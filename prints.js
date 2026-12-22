// Pictures that are printed on tops. Each one is drawn on a canvas. See "print" in clothes.js.

// A strip of mountains, pine trees and a misty shore. Its two ends fit together, because it goes all the way around the top.
function drawMountains(g, w, h) {
  const rnd = makeRandom(77), turn = Math.PI * 2;
  // Soft noise that repeats after the whole width
  const table = Float32Array.from({ length: 65536 }, () => rnd());
  const noise = (x, y, cells) => {
    const i = Math.floor(x * cells), j = Math.floor(y * cells), u = smooth(x * cells - i), v = smooth(y * cells - j);
    const at = (a, b) => table[(((a % cells) + cells) % cells) + 256 * (((b % 256) + 256) % 256)];
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  // Sharp ridges, high where the noise crosses its middle
  const ridged = (x, y) => [6, 13, 27, 55, 110].reduce((sum, cells, k) => sum + (1 - Math.abs(noise(x + k * 0.13, y + k * 1.7, cells) * 2 - 1)) * 0.5 ** (k + 1), 0);
  const shore = h * 0.86;
  // The skyline: one big top a little right of the middle, and lower ones around it
  const tops = [[0.53, 0.86, 0.17], [0.43, 0.76, 0.15], [0.62, 0.72, 0.14], [0.31, 0.56, 0.13], [0.74, 0.54, 0.14], [0.14, 0.44, 0.14], [0.9, 0.46, 0.14]];
  const skyline = (x) => {
    let high = 0.24;
    for (const [at, tall, wide] of tops) { const d = Math.abs(((x - at + 1.5) % 1) - 0.5); high = Math.max(high, tall * Math.max(0, 1 - (d / wide) * 0.62)); }
    return shore - shore * 0.97 * (high + (ridged(x, 0.37) - 0.5) * 0.34);
  };
  const picture = g.createImageData(w, h), { data } = picture;
  for (let px = 0; px < w; px++) {
    const x = px / w, top = skyline(x);
    for (let py = Math.max(0, Math.floor(top)); py < shore; py++) {
      const y = py / w, down = (py - top) / (shore - top), i = (px + py * w) * 4, slant = x + y * 0.55;
      const high = ridged(slant, y * 1.5), lit = clamp((high - ridged(slant - 0.0035, y * 1.5 - 0.002)) * 9 + 0.5, 0, 1);
      const snow = smooth((high * 0.9 + lit * 0.3 - 0.66 - down * 0.4 - (noise(x, y, 40) - 0.5) * 0.3 - (noise(slant, y * 0.6, 18) - 0.5) * 0.3) / 0.06 + 0.5);
      const rock = [mix(48, 126, lit), mix(92, 160, lit), mix(118, 180, lit)], ice = [mix(176, 246, lit), mix(203, 247, lit), mix(220, 243, lit)], mist = smooth((down - 0.45) / 0.6) * 0.45;
      for (let k = 0; k < 3; k++) data[i + k] = mix(mix(rock[k], ice[k], snow), [150, 184, 178][k], mist);
      data[i + 3] = 255 * clamp(py - top, 0, 1);
    }
  }
  g.putImageData(picture, 0, 0);

  // Pine trees in three rows, the closest ones darkest
  const pine = (x, y, tall, colour) => {
    g.fillStyle = colour;
    g.fillRect(x - tall * 0.012, y - tall * 0.95, tall * 0.024, tall * 0.95);
    for (let t = 0; t < 1; t += 0.055) {
      const wide = tall * (0.03 + 0.2 * t) * (0.75 + rnd() * 0.5), up = y - tall * (1 - t * 0.93);
      g.beginPath(); g.moveTo(x, up - tall * 0.05); g.lineTo(x + wide, up + tall * 0.055); g.lineTo(x, up + tall * 0.035); g.lineTo(x - wide * (0.7 + rnd() * 0.5), up + tall * 0.06); g.fill();
    }
  };
  for (const [count, tall, base, light] of [[260, 0.1, 0.84, 36], [210, 0.13, 0.865, 28], [120, 0.16, 0.89, 20]]) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * w, size = h * tall * (0.5 + rnd() ** 2 * 1.1), y = h * (base + rnd() * 0.02), colour = `hsl(${98 + rnd() * 40},${18 + rnd() * 14}%,${light + rnd() * 9}%)`;
      for (const at of [x, x < 80 ? x + w : x > w - 80 ? x - w : null]) if (at !== null) pine(at, y, size, colour);
    }
  }
  // Grass along the water, and below it everything fades into the cloth
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * w, y = h * (0.865 + rnd() * 0.05);
    g.strokeStyle = `hsla(${70 + rnd() * 30},${34 + rnd() * 18}%,${30 + rnd() * 26}%,.7)`;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 26 - 13, y - rnd() * 7); g.stroke();
  }
  const fade = g.createLinearGradient(0, h * 0.885, 0, h * 0.99);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.4, "rgba(0,0,0,.72)");
  fade.addColorStop(1, "#000");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = fade;
  g.fillRect(0, h * 0.885, w, h);
  g.globalCompositeOperation = "source-over";
}

// A Hungarian vizsla that sits and looks to the side
function drawVizsla(g, size) {
  const k = size / 1024, coat = "#b05c2c", light = "#d08347", dark = "#7d3b1b", deep = "#4e2210";
  g.scale(k, k);
  g.lineJoin = g.lineCap = "round";
  g.save();
  g.translate(7, -28);
  g.scale(1.45, 1.45);
  const shape = (colour, path) => { const p = new Path2D(path); g.fillStyle = colour; g.fill(p); return p; };
  // Soft light or shade inside a shape
  const inside = (p, spots) => {
    g.save();
    g.clip(p);
    for (const [colour, x, y, rx, ry, tilt = 0] of spots) {
      g.save();
      g.translate(x, y); g.rotate(tilt); g.scale(rx, ry);
      const soft = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      soft.addColorStop(0, colour); soft.addColorStop(1, colour + "00");
      g.fillStyle = soft;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    g.restore();
  };
  const line = (colour, wide, path) => { g.strokeStyle = colour; g.lineWidth = wide; g.stroke(new Path2D(path)); };

  // Tail, and the two legs on the far side
  shape(dark, "M430 640 C480 676 540 684 606 660 C616 656 620 666 610 672 C548 708 470 708 420 684 Z");
  shape(dark, "M236 400 C240 480 236 560 232 628 C230 650 214 660 196 672 C188 680 192 690 206 690 L262 690 C272 640 280 520 290 420 Z");
  // Body: a deep chest, a tucked belly and a long sloping back
  const trunk = shape(coat, "M196 214 C214 252 206 290 200 330 C196 372 214 420 244 452 C262 520 268 560 300 600 L330 690 L462 690 C500 660 506 590 488 520 C466 432 410 356 380 290 C364 252 356 190 340 140 L214 150 Z");
  inside(trunk, [[light, 236, 340, 62, 120, 0.1], [light, 400, 400, 40, 150, -0.5], [dark, 318, 480, 70, 130, 0.1], [dark, 262, 236, 60, 40, 0.4], [deep, 312, 610, 50, 80]]);
  // The front leg
  const leg = shape(coat, "M250 372 C238 380 236 400 238 420 C242 480 258 530 256 610 C256 640 250 654 228 670 C218 680 222 692 238 692 L300 692 C306 676 304 650 304 620 C306 540 326 470 328 410 C326 372 280 356 250 372 Z");
  inside(leg, [[coat, 284, 376, 70, 40], [light, 256, 480, 24, 120], [dark, 312, 520, 26, 150], [dark, 262, 690, 60, 16]]);
  line(dark, 4, "M250 688 L248 674 M270 689 L269 674");
  // The thigh and the back foot
  const thigh = shape(coat, "M486 520 C450 462 372 474 346 540 C330 584 340 628 366 652 C342 658 322 664 314 676 C308 688 316 692 330 692 L466 692 C506 660 508 580 486 520 Z");
  inside(thigh, [[light, 410, 540, 62, 60], [dark, 356, 640, 60, 34, 0.3], [dark, 486, 620, 34, 90]]);
  line(dark, 6, "M352 536 C334 582 342 628 370 654");
  line(dark, 4, "M338 688 L338 676 M358 689 L357 676");

  // Head: a long square muzzle, a small stop and a smooth skull
  const head = shape(coat, "M92 128 C120 116 152 108 178 98 C196 74 226 58 266 58 C314 60 344 90 346 134 C350 176 330 210 290 226 C262 236 226 226 204 212 C176 212 136 212 112 202 C96 196 92 186 90 172 C84 160 80 140 92 128 Z");
  inside(head, [[light, 230, 74, 80, 34, -0.3], [light, 140, 128, 70, 18, -0.25], [dark, 160, 208, 90, 18], [dark, 292, 214, 70, 36], [dark, 204, 118, 20, 22]]);
  line(deep, 4.5, "M104 184 C130 194 160 192 186 180");
  shape("#8f4b38", "M86 126 C100 116 118 120 116 134 C114 148 96 152 87 146 C80 140 80 132 86 126 Z");
  g.fillStyle = "#3c1a12"; g.beginPath(); g.ellipse(97, 138, 7, 4.5, 0.5, 0, 7); g.fill();
  // Eye: amber, with a dark rim
  g.fillStyle = deep; g.beginPath(); g.ellipse(203, 113, 15, 11.5, 0.15, 0, 7); g.fill();
  g.fillStyle = "#d99a3c"; g.beginPath(); g.ellipse(202, 113, 9.5, 8.5, 0, 0, 7); g.fill();
  g.fillStyle = "#1d0d07"; g.beginPath(); g.arc(200, 113, 5, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(198, 110, 2.2, 0, 7); g.fill();
  line(dark, 5, "M190 96 C200 90 212 92 220 98");
  // The long thin ear with a round tip
  const ear = shape("#93481f", "M262 84 C292 72 326 92 340 132 C354 176 348 236 318 262 C300 274 282 262 272 238 C258 200 238 150 246 112 C248 98 252 88 262 84 Z");
  inside(ear, [["#b86733", 288, 130, 26, 60, -0.2], [deep, 322, 220, 34, 70, 0.1], [deep, 256, 170, 14, 80, -0.2]]);
  line(dark, 4, "M262 84 C250 90 244 108 246 126 C250 164 262 206 274 240");
  g.restore();
}

// "Gurthy" with "Murphy" below it
function drawGurthyMurphy(g, size) {
  g.scale(size / 1024, size / 1024);
  g.fillStyle = g.strokeStyle = "#f3efd9";
  g.textAlign = "center";
  g.lineJoin = "round";
  g.lineWidth = 6;
  g.font = "italic 900 270px Georgia, 'Times New Roman', serif";
  for (const [word, y] of [["Gurthy", 440], ["Murphy", 720]]) {
    g.fillText(word, 512, y, 960);
    g.strokeText(word, 512, y, 960);
  }
}
