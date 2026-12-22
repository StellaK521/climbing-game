// The climber's clothes, hair and feet, and what the clothes shop sells.
//
// To add something to the shop, add a line to CLOTHES. only: "girl" sells it to the girl alone. "make" says which shape to use,
// and the colours after it are given to that shape. New shapes go in GARMENTS
// (more of them are in more-clothes.js).
//
// Measurements: her chest is at 0, 0, 0. y is up, x is to the side and -z is the front.
// Shoulders are at y 4, hips at y -42, knees at y -75 and ankles at y -108.

const LOOK = {
  eyes: "#4b3120", hairTies: "#f0803c",
};

const both = (make) => [-1, 1].flatMap((s) => make(s, s < 0 ? "Left" : "Right"));

// Trousers made from panels of different colours. A pattern is a bit of shader code that
// colours one spot of the cloth, so the edges stay sharp. It can use:
//   p     the spot (see the measurements above)
//   side  -1 on the inside of the leg, 0 in the middle, 1 on the outside
//   turn  the angle around the leg: 0 at the front, 1.57 on the outside, 3.14 at the back
//   c     the colour, starting as the main colour of the trousers
//   over(c, colour, d)      paints where d is more than 0
//   line(c, colour, d, w)   paints a line where d is 0
//   A, B, C                 the other colours of the trousers
//   edge                    how far the spot is from the neckline or armholes, for clothes that have an edge()
//   seg(q, a, b)            how far the flat spot q is from the line between a and b
const PATTERNS = {
  // Denim: a soft fade on the thighs, stitched seams and pockets
  denim: `
    c *= 0.93 + 0.07 * sin(p.y * 9.0 + p.x * 2.0) * sin(p.x * 11.0);
    c = mix(c, A, 0.55 * exp(-pow(turn * 1.1, 2.0)) * smoothstep(-97.0, -60.0, p.y) * smoothstep(-40.0, -52.0, p.y));
    c = line(c, B, abs(turn) - 1.6, 0.05);
    if (p.z < 0.0) c = line(c, C, length(vec2(abs(p.x) - 17.0, (p.y + 32.0) * 0.8)) - 9.0, 0.35);
    if (p.z > 0.0) c = line(c, C, max(abs(abs(p.x) - 7.6) - 4.4, abs(p.y + 46.0) - 4.6), 0.3);
    c = line(c, C, p.y + 34.8, 0.3);
    c = line(c, B, p.y + 103.4, 0.5);`,
  // A dark stripe down the outside of each leg with white piping, and a drawcord
  sideStripe: `
    float back = mix(1.42, 2.7, smoothstep(-60.0, -46.0, p.y));
    c = over(c, A, min(turn - 0.62, back - turn));
    c = line(c, B, turn - 0.62, 0.075);
    c = over(c, C, p.y + 34.6);
    c = cord(c, A, p);`,
  // Light at the hips and between the legs, dark from the thighs down
  halfAndHalf: `
    float inner = mix(-0.12, -1.25, clamp((-47.0 - p.y) / 25.0, 0.0, 1.0));
    float down = min(side - inner, -48.5 + 4.0 * side - p.y);
    c = over(c, A, down);
    c = line(c, B, down, 0.05);
    c = over(c, C, p.y + 34.6);
    c = cord(c, B, p);`,
  // A dark band from the hips that sweeps across to the inside of the knee, with white piping
  sweep: `
    float low = clamp((-48.0 - p.y) / 27.0, 0.0, 2.0), high = clamp((-54.0 - p.y) / 31.0, 0.0, 2.0);
    float upper = side - mix(0.42, -1.15, low * low * 0.35 + low * 0.65);
    float lower = mix(1.25, -1.15, high * high * 0.25 + high * 0.75) - side;
    c = over(c, A, min(upper, lower));
    c = line(c, B, upper, 0.07);
    c = line(c, B, lower, 0.07);
    c = over(c, C, p.y + 34.6);
    c = cord(c, A, p);`,
  // Pale, with a curved panel and band on the hips, a zip, and dark patches inside the shins
  desert: `
    float curve = mix(-50.0, -69.0, smoothstep(0.1, 2.1, turn));
    float panel = min(turn - 0.3, 2.35 - turn);
    c = over(c, B, min(panel, p.y - curve + 8.0));
    c = over(c, A, min(panel, p.y - curve));
    c = over(c, A, min(-0.45 - side, -82.0 - p.y - 7.0 * side));
    if (p.y < -39.0 && p.y > -53.0) { c = line(c, B, turn - 1.0, 0.13); c = line(c, C, turn - 1.0, 0.035); }
    c = cord(c, B, p);`,
};

Object.assign(PATTERNS, {
  // Soft parachute cloth with darts at the knees, seams and a dark cord
  parachute: `
    c *= 0.97 + 0.05 * sin(p.y * 0.8 + turn * 3.0) * sin(p.y * 0.31 - turn * 2.0);
    c = line(c, A, abs(turn) - 1.5, 0.04);
    if (p.z < 0.0) {
      c = line(c, A, p.y + 71.0 + side * 7.0, 0.3);
      c = line(c, A, p.y + 78.0 + side * 9.0, 0.3);
      c = line(c, A, max(abs(side - 0.42) - 0.42, abs(p.y + 49.0) - 6.5), 0.3);
    }
    c = over(c, C, p.y + 34.6);
    c = cord(c, B, p);`,
  // One wide pale stripe with a blue edge, down one leg only
  oneStripe: `
    if (p.x < 0.0) {
      float sway = 0.95 + 0.16 * sin(p.y * 0.075);
      c = over(c, B, 0.42 - abs(turn - sway));
      c = over(c, A, 0.27 - abs(turn - sway + 0.06));
    }
    c = line(c, C, p.y + 38.0 + abs(p.x) * 0.12, 0.35);`,
});

Object.assign(PATTERNS, {
  // Trail trousers: a webbing belt, slanted zips, darts across the thighs and a patch beside each knee
  trail: `
    c *= 0.985 + 0.03 * sin(p.y * 0.7 + turn * 2.0);
    c = line(c, A, abs(turn) - 1.6, 0.04);
    if (p.z < 0.0) {
      c = over(c, B, min(0.5 - abs(side - 0.75), 7.5 - abs(p.y + 71.0 - side * 5.0)));
      c = line(c, A, max(p.y + 61.0 + side * 9.0, -1.2 - side), 0.3);
      c = line(c, A, max(p.y + 80.0 - side * 6.0, -1.2 - side), 0.3);
      if (p.y < -40.0 && p.y > -53.0) c = line(c, C, side - 0.3 - (-40.0 - p.y) * 0.045, 0.06);
    }
    c = over(c, B, 1.7 - abs(p.y + 37.2));
    c = line(c, A, abs(p.y + 37.2) - 1.7, 0.18);
    if (p.z < 0.0) {
      c = over(c, A, min(2.6 - abs(p.x), 1.9 - abs(p.y + 37.2)));
      c = over(c, B, min(1.3 - abs(p.x + 6.0), 4.2 - abs(p.y + 41.0)));
      c = line(c, A, max(abs(p.x + 6.0) - 1.3, abs(p.y + 41.0) - 4.2), 0.15);
    }`,
  // Plain shorts with a woven zigzag belt that hangs down on one side, and a pocket on the leg
  zigzagBelt: `
    c *= 0.97 + 0.05 * sin(p.y * 0.5 + turn * 3.0) * sin(p.y * 0.23 - turn * 2.0);
    c = line(c, B, abs(turn) - 1.5, 0.035);
    if (p.z < 0.0) c = line(c, B, side - 0.35, 0.03);
    if (p.x < 0.0) c = line(c, B, max(abs(turn - 1.1) - 0.42, abs(p.y + 55.0) - 0.9), 0.25);
    float belt = 1.9 - abs(p.y + 37.2);
    if (p.z < 0.0) belt = max(belt, min(1.4 - abs(p.x - 5.5), 5.0 - abs(p.y + 42.0)));
    c = over(c, A, belt);
    if (belt > 0.35) c = line(c, C, abs(fract(p.x * 0.42) - 0.5) * 2.2 + fract(p.y * 0.55) * 1.8 - 1.4, 0.22);
    if (p.z < 0.0) c = over(c, A * 0.5, min(2.7 - abs(p.x - 0.5), 2.2 - abs(p.y + 37.2)));`,
  // A dark middle, a pale band that curves around it, and a grey panel on the outside with three eyelets
  curves: `
    float bow = 0.5 * smoothstep(-40.0, -50.0, p.y) - 0.4 * smoothstep(-51.0, -63.0, p.y);
    float inner = side - 0.12 - bow;
    if (p.y > -46.0) inner = max(inner, length(vec2(max(abs(p.x) - 5.0, 0.0), (p.y + 46.0) * 1.15)) - 7.6);
    c = over(c, A, inner);
    float panel = min(turn - 0.95 - 0.3 * smoothstep(-46.0, -60.0, p.y), 2.3 - turn);
    c = over(c, B, min(panel, (p.y + 66.5 - 4.5 * pow(abs(turn - 1.62), 2.0) * 4.0) * 0.1));
    for (int i = 0; i < 3; i++) c = over(c, C * 1.7, 0.42 - length(vec2((turn - 1.42 - float(i) * 0.09) * 11.0, p.y + 58.0 + float(i) * 2.4)));
    c = over(c, C, p.y + 37.4);`,
  // Each leg its own colour, tan pockets and inside leg, pale stitches, and a black belt with a pale buckle
  twoColour: `
    c = over(c, A, -p.x);
    vec3 stitch = mix(c, vec3(0.9, 0.86, 0.78), 0.65);
    c = over(c, B, min(-0.72 - side, -49.0 - p.y));
    float pocket = 7.6 - length(vec2(abs(p.x) - 18.6, (p.y + 39.0) * 0.8));
    if (p.z < 1.5) { c = over(c, B, pocket); c = line(c, stitch, pocket + 1.0, 0.13); }
    c = line(c, stitch, p.y + 60.2, 0.13);
    c = line(c, stitch, p.y + 61.4, 0.13);
    c = line(c, stitch, p.y + 66.0, 0.13);
    c = over(c, A, p.y + 34.6);
    c = over(c, C, 1.6 - abs(p.y + 37.0));
    if (p.z < 0.0) c = over(c, vec3(0.86, 0.82, 0.74), min(2.5 - abs(p.x), 2.3 - abs(p.y + 37.0)));`,
});

// Sunglasses: the lens is A at the top and B at the bottom, with a soft shine across it
const lensPattern = (inner, outer, low, high, tall) => `
    vec2 from = vec2(${inner}, ${low}), along = vec2(${outer}, ${high}) - from, q = vec2(abs(p.x), p.y) - from;
    float lens = ${tall} - length(q - along * clamp(dot(q, along) / dot(along, along), 0.0, 1.0));
    if (p.z < -3.0) {
      vec3 glass = mix(B, A, smoothstep(27.0, 32.5, p.y));
      glass = mix(glass, C, 0.55 * smoothstep(1.1, 0.0, abs(p.x * 0.8 + (p.y - 29.6) - (p.x < 0.0 ? -3.4 : 4.2))));
      c = over(c, glass, lens);
    }`;
Object.assign(PATTERNS, {
  slimLens: lensPattern("3.6", "7.4", "29.3", "30.3", "1.95"),
  wideLens: lensPattern("3.7", "7.3", "29.5", "29.8", "2.5"),
});

// "scale" is how much bigger the shape was made than the measurements above. Hats and sunglasses are made at 1.
const patternMaterial = ({ pattern, color, A, B, C, scale = SIZE, roughness = 0.86 }) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness });
  const code = PATTERNS[pattern];
  m.customProgramCacheKey = () => pattern;
  m.onBeforeCompile = (shader) => {
    [["A", A], ["B", B], ["C", C]].forEach(([k, v]) => { shader.uniforms["colour" + k] = { value: new THREE.Color(v) }; });
    shader.vertexShader = ("attribute float edge; varying float vEdge; varying vec3 vRest;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>\nvRest = position / ${scale.toFixed(3)}; vEdge = edge;`);
    shader.fragmentShader = (`varying vec3 vRest; varying float vEdge;
      uniform vec3 colourA; uniform vec3 colourB; uniform vec3 colourC;
      vec3 over(vec3 c, vec3 colour, float d) { float w = min(fwidth(d) * 0.75, 1.2) + 0.0001; return mix(c, colour, smoothstep(-w, w, d)); }
      vec3 line(vec3 c, vec3 colour, float d, float w) { return over(c, colour, w - abs(d)); }
      float seg(vec2 q, vec2 a, vec2 b) { vec2 l = b - a; return length(q - a - l * clamp(dot(q - a, l) / dot(l, l), 0.0, 1.0)); }
      vec3 cord(vec3 c, vec3 colour, vec3 p) {
        if (p.z > 0.0 || p.y < -52.0 + step(0.0, p.x) * 3.0) return c;
        return line(c, colour, abs(p.x) - 2.0 - (-31.0 - p.y) * 0.1 - sin(p.y * 0.55 + step(0.0, p.x) * 2.0) * 0.8, 0.5);
      }
      ` + shader.fragmentShader).replace("#include <color_fragment>", `
      {
        vec3 p = vRest, c = diffuseColor.rgb, A = colourA, B = colourB, C = colourC;
        float middle = mix(8.6, 12.4, clamp((-46.0 - p.y) / 28.0, 0.0, 1.0));
        float side = clamp((abs(p.x) - middle) / 9.8, -1.3, 1.3);
        float turn = atan(abs(p.x) - middle, -p.z), edge = vEdge;
        ${code}
        diffuseColor.rgb = c;
      }`);
  };
  return m;
};

// The picture on the back of the "Keep climbing" tee: two taped hands reaching for the same hold
function drawKeepClimbing(g, size) {
  const ink = "#33241a", cream = "#fff3d8";
  g.lineJoin = g.lineCap = "round";
  g.translate(size / 2, 0);
  // The hold
  g.fillStyle = "#8f4f24";
  g.strokeStyle = ink;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(-92, 128); g.quadraticCurveTo(-112, 62, -44, 52); g.quadraticCurveTo(6, 24, 52, 54); g.quadraticCurveTo(114, 66, 92, 128); g.quadraticCurveTo(0, 158, -92, 128);
  g.fill(); g.stroke();
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.translate(128, 322);
    g.rotate(-0.2);
    const limb = (x1, y1, x2, y2, wide) => {
      for (const [w, colour] of [[wide + 15, ink], [wide, cream]]) { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    };
    const fingers = [[-36, -76, -44, -168], [-12, -86, -14, -194], [13, -84, 17, -182], [36, -70, 45, -148]];
    limb(6, 86, 2, 6, 58);
    limb(-44, -8, -82, -66, 25);
    for (const f of fingers) limb(...f, 23);
    g.fillStyle = cream;
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.beginPath(); g.roundRect(-54, -92, 110, 118, 34); g.stroke(); g.fill();
    for (const f of fingers) { g.strokeStyle = cream; g.lineWidth = 23; g.beginPath(); g.moveTo(f[0], f[1]); g.lineTo(mix(f[0], f[2], 0.4), mix(f[1], f[3], 0.4)); g.stroke(); }
    g.lineWidth = 58; g.beginPath(); g.moveTo(5, 60); g.lineTo(2, 0); g.stroke();
    g.lineWidth = 25; g.beginPath(); g.moveTo(-34, 6); g.lineTo(-60, -34); g.stroke();
    // Tape
    g.lineCap = "butt";
    fingers.forEach((f, i) => {
      g.strokeStyle = ["#d9482b", "#2f7f86", "#d9482b", "#2f7f86"][i];
      g.lineWidth = 25;
      for (const t of i % 2 ? [0.42, 0.72] : [0.58]) { g.beginPath(); g.moveTo(mix(f[0], f[2], t), mix(f[1], f[3], t)); g.lineTo(mix(f[0], f[2], t + 0.17), mix(f[1], f[3], t + 0.17)); g.stroke(); }
    });
    g.restore();
  }
  g.fillStyle = ink;
  g.textAlign = "center";
  g.font = "900 64px 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
  g.fillText("KEEP CLIMBING", 0, 494, 480);
}
// Puts a picture on a top, on the back or the front
function printMaterial({ draw, front }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const picture = makeTexture(makeCanvas(512, 512, draw));
  m.customProgramCacheKey = () => "print" + Boolean(front);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.picture = { value: picture };
    shader.vertexShader = ("varying vec3 vRest;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>\nvRest = position / ${SIZE.toFixed(3)};`);
    shader.fragmentShader = ("varying vec3 vRest; uniform sampler2D picture;\n" + shader.fragmentShader).replace("#include <color_fragment>", `#include <color_fragment>
      vec2 spotOnShirt = vec2(vRest.x / ${front ? "-26.0" : "29.0"} + 0.5, (vRest.y + 30.0) / 29.0);
      vec4 ink = texture2D(picture, clamp(spotOnShirt, 0.0, 1.0));
      if (${front ? "vRest.z < -2.0" : "vRest.z > 2.0"} && abs(spotOnShirt.x - 0.5) < 0.5 && abs(spotOnShirt.y - 0.5) < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb / max(ink.a, 0.001), ink.a);`);
  };
  return m;
}

// The words on the front of the "Girth Bosses" tee
function drawGirthBosses(g, size) {
  g.fillStyle = "#1c1b20";
  g.textAlign = "center";
  g.lineJoin = "round";
  g.strokeStyle = g.fillStyle;
  g.lineWidth = 9;
  g.font = "900 128px 'Arial Black', 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
  for (const draw of ["fillText", "strokeText"]) {
    g[draw]("GIRTH", size / 2, 128, 400);
    g[draw]("BOSSES", size / 2, 256, 460);
  }
}

// Pictures knitted into beanies. They wrap all the way around the head: the front is in the
// middle of the canvas and the back is at its two ends. About 25 pixels is one measure on the head.
const KNITS = {
  // A dragon in one loose line, on the front and on the back
  dragon: (g, w, h, ink) => {
    g.strokeStyle = ink;
    g.lineWidth = 15;
    for (const x of [0, w / 2, w]) {
      const path = (...d) => { g.beginPath(); g.moveTo(x + d[0], d[1]); for (let i = 2; i < d.length; i += 4) g.quadraticCurveTo(x + d[i], d[i + 1], x + d[i + 2], d[i + 3]); g.stroke(); };
      path(-400, 330, -350, 440, -250, 400, -120, 340, 0, 372, 110, 400, 160, 320, 190, 262, 250, 276);   // tail, back and neck
      path(250, 276, 330, 280, 350, 318, 300, 330, 256, 326);                                              // head
      path(262, 274, 240, 240, 206, 236);                                                                  // horn
      path(-230, 440, -120, 420, -20, 438, 110, 470, 196, 380);                                            // belly
      path(40, 366, 20, 240, -70, 168);                                                                    // wing
      for (const [tx, ty] of [[-250, 230], [-200, 292], [-120, 326]]) path(-70, 168, tx * 0.6 - 30, ty - 60, tx, ty);
      path(-250, 230, -200, 240, -200, 292, -150, 280, -120, 326);
      path(-400, 330, -430, 300, -400, 280);
    }
  },
  // Fern leaves
  fern: (g, w, h, ink) => {
    g.strokeStyle = ink;
    const ferns = [[640, 450, 0.95, 520], [1250, 470, 0.25, 330], [1500, 455, 0.95, 420], [1900, 440, 0.4, 300], [180, 460, 0.6, 430], [500, 250, -1.1, 260]];
    for (const [x, y, turn, long] of [...ferns, ...ferns.map(([x, ...rest]) => [x + (x > w / 2 ? -w : w), ...rest])]) {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.lineWidth = 15;
      const bend = (t) => Math.sin(t * 2.2) * 46;
      g.beginPath();
      for (let t = 0; t <= 1.001; t += 0.05) g.lineTo(bend(t), -t * long);
      g.stroke();
      g.lineWidth = 12;
      for (let d = 60; d < long - 20; d += 42) {
        const t = d / long, leaf = 82 * Math.sin(Math.PI * (0.22 + t * 0.72));
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(bend(t), -d); g.quadraticCurveTo(bend(t) + s * leaf * 0.7, -d - 8, bend(t) + s * leaf, -d - 44); g.stroke(); }
      }
      g.restore();
    }
  },
  // Stars and a border, made of square stitches
  star: (g, w, h, ink) => {
    const cell = 16, stitch = (i, j) => g.fillRect(((i * cell) % w + w) % w, j * cell, cell - 1, cell - 1);
    g.fillStyle = ink;
    for (let i = 0; i < w / cell; i++) { stitch(i, 24); if (i % 4 < 2) stitch(i, 25); if (i % 4 === 2) stitch(i, 23); }
    for (let k = 0; k < 4; k++) {
      const x = 64 + k * 32, y = 15;
      for (let a = -7; a <= 7; a++) {
        for (let b = -7; b <= 7; b++) {
          const p = Math.abs(a), q = Math.abs(b), far = Math.max(p, q), near = Math.min(p, q);
          const point = far <= 6 && near === 0 && far > 1, slant = p === q && p > 1 && p < 6, ring = p + q === 4, tip = far === 6 && near === 1;
          if (point || slant || ring || tip) stitch(x + a, y + b);
        }
      }
    }
  },
};
// The edge of a beanie: above the eyebrows in front, lower at the back
const hatEdge = (z) => 30.4 - z * 0.26;
function knitMaterial({ knit, color, ink, cuff = color }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const picture = makeTexture(makeCanvas(knit ? 2048 : 4, knit ? 512 : 4, (g) => {
    g.lineCap = g.lineJoin = "round";
    if (knit) KNITS[knit](g, 2048, 512, ink);
  }));
  m.customProgramCacheKey = () => "knit";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.picture = { value: picture };
    shader.uniforms.cuff = { value: new THREE.Color(cuff) };
    shader.vertexShader = ("varying vec3 vRest;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = ("varying vec3 vRest; uniform sampler2D picture; uniform vec3 cuff;\n" + shader.fragmentShader).replace("#include <color_fragment>", `
      vec2 onHat = vec2(0.5 - atan(vRest.x, 1.2 - vRest.z) / 6.28319, (vRest.y - 31.2) / 17.0);
      vec4 ink = textureLod(picture, onHat, log2(max(length(fwidth(vRest)) * 28.0, 1.0)));
      float fromEdge = vRest.y - (30.4 - vRest.z * 0.26);
      diffuseColor.rgb = mix(cuff, diffuseColor.rgb, smoothstep(3.5, 3.7, fromEdge));
      diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb / max(ink.a, 0.001), ink.a);
      // Fine ribs that run up to the crown, fewer of them near the top
      float around = length(vRest.xz - vec2(0.0, 1.2));
      float ribs = mix(sin(onHat.x * 6.28319 * 24.0), sin(onHat.x * 6.28319 * 72.0), smoothstep(5.0, 6.5, around));
      ribs *= smoothstep(0.6, 3.0, around) * (1.0 - smoothstep(0.25, 0.7, length(fwidth(vRest))));
      diffuseColor.rgb *= 0.95 + 0.09 * ribs;`);
  };
  return m;
}

const HIPS = [
  { a: [-4.5, -31, 0], b: [4.5, -31, 0], ra: 11, squash: [1, 0.7, 0.82], bone: "hips" },
  { a: [-6.5, -43, 0.8], b: [6.5, -43, 0.8], ra: 12.3, squash: [1, 1, 0.9], bone: "hips" },
];
const clothFolds = (loose, cuffAt) => (x, y, z) => {
  const around = Math.atan2(z, Math.abs(x) - 12);
  const waist = Math.exp(-(((y + 31) / 4) ** 2)) * Math.sin(Math.atan2(z, x) * 26) * 0.5;
  const cuff = smooth((cuffAt - y) / 6) * Math.sin(around * 13) * 0.5;
  return waist + cuff + loose * smooth((-y - 48) / 14) * (Math.sin(y * 0.36 + Math.sin(around * 2) * 1.7) * 0.5 + Math.sin(y * 0.62 - around * 3 + 1) * 0.3);
};

const GARMENTS = {
  // A tank top: a tee without sleeves, cut out at the neck and arms
  tank: ({ color, trim = color }) => ({
    sleeveless: true, close: true,
    parts: [
      { a: [-6, 1, 0.4], b: [6, 1, 0.4], ra: 11.6, squash: [1, 1, 0.8], bone: "chest" },
      { a: [-4.5, -13, 0.4], b: [4.5, -13, 0.4], ra: 11.6, squash: [1, 1, 0.78], bone: "chest" },
      { a: [0, -18, 0.6], b: [0, -35.5, 0.6], ra: 14.6, rb: 16.4, squash: [1, 1, 0.74], bone: "hips", cut: true },
    ],
    carve: [
      { a: [0, 13.5, -5], b: [0, 15, 6], ra: 7.4, squash: [0.95, 1.35, 1] },
      { a: [-19.4, 2.6, -16], b: [-19.4, 2.6, 16], ra: 8, squash: [1, 1.35, 1] },
      { a: [19.4, 2.6, -16], b: [19.4, 2.6, 16], ra: 8, squash: [1, 1.35, 1] },
    ],
    blend: 5, step: 1,
    ripple: (x, y, z) => Math.sin(y * 0.42 + Math.abs(x) * 0.3 + Math.sin(x * 0.21 + z * 0.3) * 1.6) * 0.32 * smooth((-y - 12) / 16),
    paint: (x, y, z) => {
      // The neck and armholes have a sewn edge
      const neck = Math.hypot(x / 0.95, (y - 14) / 1.35) - 7.4, arm = Math.hypot(Math.abs(x) - 19.4, (y - 2.6) / 1.35) - 8;
      return Math.min(neck, arm) < 1.5 || y < -33.6 ? trim : color;
    },
  }),

  // A short top with thin straps that meet at the back
  strappy: ({ color, trim }) => ({
    sleeveless: true, short: true,
    parts: [
      { a: [-6, 0, 0.4], b: [6, 0, 0.4], ra: 11.5, squash: [1, 1, 0.8], bone: "chest" },
      { a: [0, -2, 0.4], b: [0, -15.5, 0.4], ra: 16.4, rb: 15.6, squash: [1, 1, 0.62], bone: "chest", cut: true },
    ],
    carve: [
      { box: [0, 14, 0], size: [30, 11.6, 30] },
      { a: [-19.6, 2, -16], b: [-17, 2, 16], ra: 7.4 }, { a: [19.6, 2, -16], b: [17, 2, 16], ra: 7.4 },
      { a: [0, 5, -20], b: [0, 5, 0], ra: 5.4, squash: [1.2, 1, 1] },
    ],
    more: [
      ...both((s) => [
        { a: [s * 7.4, 0, -8.8], b: [s * 7.4, 6.6, -6.9], ra: 0.95 }, { a: [s * 7.4, 6.6, -6.9], b: [s * 7, 11.1, -1.6], ra: 0.95 },
        { a: [s * 7, 11.1, -1.6], b: [s * 6, 10.4, 4], ra: 0.95 }, { a: [s * 6, 10.4, 4], b: [s * 3, 5.6, 8.2], ra: 0.95 },
        { a: [s * 3, 5.6, 8.2], b: [s * 0.8, 0.4, 9.2], ra: 1 },
      ]),
      { a: [0, 0.8, 9], b: [0, -4, 9], ra: 2, rb: 4, squash: [1, 1, 0.4] },
    ].map((p) => ({ ...p, bone: "chest" })),
    blend: 3, step: 0.8,
    paint: (x, y) => (y < -13.6 ? trim : color),
  }),

  // A short, close-fitting tee
  fitted: ({ color }) => ({
    close: true,
    parts: [
      { a: [-7, 0.4, 0.4], b: [7, 0.4, 0.4], ra: 11.4, squash: [1, 1, 0.77], bone: "chest" },
      { a: [-4.5, -14, 0.4], b: [4.5, -14, 0.4], ra: 11.6, squash: [1, 1, 0.79], bone: "chest" },
      { a: [0, -18, 0.6], b: [0, -33.5, 0.6], ra: 14.8, rb: 16, squash: [1, 1, 0.74], bone: "hips", cut: true },
      ...both((s, name) => [{ a: [s * 12, 3.6, 0], b: [s * 30, 3, 0], ra: 7.2, rb: 7.2, bone: "arm" + name, cut: true }]),
    ],
    blend: 5.5, step: 1.1,
    ripple: (x, y, z) => Math.sin(y * 0.42 + Math.abs(x) * 0.3 + Math.sin(x * 0.21 + z * 0.3) * 1.6) * 0.4 * smooth((-y - 12) / 16),
    paint: () => color,
  }),

  // Close at the hips and wide at the feet
  flare: (item) => ({
    parts: [
      { a: [-4.2, -32, 0.2], b: [4.2, -32, 0.2], ra: 10.8, squash: [1, 0.6, 0.8], bone: "hips" },
      { a: [-6, -42, 1.4], b: [6, -42, 1.4], ra: 11.2, squash: [1, 1, 0.9], bone: "hips" },
      ...both((s, name) => [
        { a: [s * 8.6, -46, 0.6], b: [s * 10.4, -75, 0], ra: 9.4, rb: 7.8, bone: "thigh" + name },
        { a: [s * 10.4, -75, 0], b: [s * 11.4, -107, 0.4], ra: 7.8, rb: 10, bone: "shin" + name, cut: true },
      ]),
    ],
    blend: 2.6, step: 1.1,
    ripple: (x, y, z) => smooth((-y - 60) / 20) * Math.sin(Math.atan2(z, Math.abs(x) - 11) * 4 + y * 0.05) * 0.4,
    material: patternMaterial(item),
  }),

  // Skinny jeans
  skinny: (item) => ({
    parts: [
      { a: [-4.2, -32, 0.2], b: [4.2, -32, 0.2], ra: 10.6, squash: [1, 0.6, 0.8], bone: "hips" },
      { a: [-6, -42, 1.4], b: [6, -42, 1.4], ra: 11, squash: [1, 1, 0.9], bone: "hips" },
      ...both((s, name) => [
        { a: [s * 8.3, -46, 0.6], b: [s * 9.6, -75, 0], ra: 8.9, rb: 6.1, bone: "thigh" + name },
        { a: [s * 9.6, -75, 0], b: [s * 10, -88, 0.9], ra: 6.1, rb: 5.9, bone: "shin" + name },
        { a: [s * 10, -88, 0.9], b: [s * 10.4, -105, 0.3], ra: 5.9, rb: 4.5, bone: "shin" + name, cut: true },
      ]),
    ],
    blend: 2.6, step: 1.05,
    ripple: (x, y, z) => {
      // Small creases behind the knees and at the ankles
      const around = Math.atan2(z, Math.abs(x) - 9.5);
      return (Math.exp(-(((y + 75) / 6) ** 2)) + smooth((-y - 95) / 8)) * Math.sin(y * 1.5 + around) * 0.22;
    },
    material: patternMaterial(item),
  }),

  // Wide, straight track trousers
  track: (item) => ({
    parts: [
      ...HIPS,
      ...both((s, name) => [
        { a: [s * 9.4, -46, 0.6], b: [s * 12.6, -74, 0], ra: 10.8, rb: 10.6, bone: "thigh" + name },
        { a: [s * 12.6, -76, 0], b: [s * 12, -106.5, 0.4], ra: 10.6, rb: 9.6, bone: "shin" + name, cut: true },
      ]),
    ],
    blend: 2.6, step: 1.15,
    ripple: clothFolds(0.85, -130),
    material: patternMaterial(item),
  }),

  // Very full trousers, gathered at the ankles
  balloon: (item) => ({
    parts: [
      ...HIPS,
      ...both((s, name) => [
        { a: [s * 9.9, -46, 0.6], b: [s * 14, -74, 0], ra: 10.8, rb: 11, bone: "thigh" + name },
        { a: [s * 14, -76, 0], b: [s * 14, -95, 0.8], ra: 11, rb: 11.6, bone: "shin" + name },
        { a: [s * 14, -95, 0.8], b: [s * 11.4, -106, 0.6], ra: 11.2, rb: 5.6, bone: "shin" + name },
      ]),
    ],
    blend: 2.6, step: 1.15,
    ripple: clothFolds(1, -98),
    material: patternMaterial(item),
  }),

  // Shorts, down to "hem". The legs are hollow at the bottom, and bare below that.
  shorts: (item) => ({
    bareLegs: true,
    parts: [
      { a: [-4.5, -31, 0], b: [4.5, -31, 0], ra: 10.4, squash: [1, 0.7, 0.8], bone: "hips" },
      { a: [-6, -43, 0.9], b: [6, -43, 0.9], ra: 11.9, squash: [1, 1, 0.9], bone: "hips" },
      ...both((s, name) => [{ a: [s * 10, -49, 0.6], b: [s * 13.4, item.hem, 0.4], ra: 10.6, rb: 11.7, bone: "thigh" + name, cut: true }]),
    ],
    carve: both((s) => [{ a: [s * 13.1, item.hem + 6, 0.4], b: [s * 13.5, item.hem - 6, 0.4], ra: 8.4, rb: 9 }]),
    blend: 2.6, step: 1,
    ripple: clothFolds(0.6, -130),
    material: patternMaterial(item),
  }),

  // A loose T-shirt
  tee: ({ color, trim = color, stripe, print }) => ({
    parts: [
      { a: [-7.5, 0.5, 0.4], b: [7.5, 0.5, 0.4], ra: 11.6, squash: [1, 1, 0.76], bone: "chest" },
      { a: [-4.5, -15, 0.4], b: [4.5, -15, 0.4], ra: 12.2, squash: [1, 1, 0.8], bone: "chest" },
      { a: [0, -20, 0.6], b: [0, -34, 0.6], ra: 16.4, rb: 17.4, squash: [1, 1, 0.74], bone: "hips", cut: true },
      ...both((s, name) => [{ a: [s * 12, 3.6, 0], b: [s * 33, 2.6, 0], ra: 7.6, rb: 9, squash: [1, 1, 0.94], bone: "arm" + name, cut: true }]),
    ],
    blend: 6,
    material: print && printMaterial(print),
    ripple: (x, y, z) => Math.sin(y * 0.42 + Math.abs(x) * 0.3 + Math.sin(x * 0.21 + z * 0.3) * 1.6) * 0.5 * smooth((-y - 12) / 16) +
      Math.sin(x * 0.33 - y * 0.12 + z * 0.4) * 0.35 * smooth((-y - 8) / 20),
    paint: (x, y) => (Math.abs(x) > 30.6 || y < -31.6 ? trim : stripe && y < -6 && y > -14 && Math.abs(x) < 22 ? stripe : color),
  }),

  // Baggy cargo pants, pulled in at the ankles
  cargo: ({ color, dark }) => ({
    parts: [
      { a: [-4.5, -31, 0], b: [4.5, -31, 0], ra: 11, squash: [1, 0.7, 0.82], bone: "hips" },
      { a: [-6.5, -43, 1.2], b: [6.5, -43, 1.2], ra: 12.6, squash: [1, 1, 0.92], bone: "hips" },
      ...both((s, name) => [
        { a: [s * 9.4, -46, 0.6], b: [s * 12.6, -74, 0], ra: 10.6, rb: 10.4, bone: "thigh" + name },
        { a: [s * 12.6, -76, 0], b: [s * 12.8, -97, 0.8], ra: 10.4, rb: 10.8, bone: "shin" + name },
        { a: [s * 12.8, -97, 0.8], b: [s * 11.6, -106.5, 0.6], ra: 10.4, rb: 5.6, bone: "shin" + name },
        { box: [s * 21.4, -64, 0.5], size: [1, 7, 5.6], bone: "thigh" + name },
        { box: [s * 21.9, -57.6, 0.5], size: [1.1, 1.4, 6.2], bone: "thigh" + name },
      ]),
    ],
    blend: 2.6,
    ripple: (x, y, z) => {
      const around = Math.atan2(z, Math.abs(x) - 12);
      const waist = Math.exp(-(((y + 31) / 4) ** 2)) * Math.sin(Math.atan2(z, x) * 26) * 0.55;
      const cuff = smooth((-y - 97) / 7) * Math.sin(around * 13) * 0.6;
      const folds = smooth((-y - 48) / 14) * (Math.sin(y * 0.36 + Math.sin(around * 2) * 1.7) * 0.5 + Math.sin(y * 0.62 - around * 3 + 1) * 0.3);
      return waist + cuff + folds;
    },
    paint: (x, y, z) => (Math.abs(x) > 21.6 && y > -60.4 && y < -54.6 ? dark : y > -28.4 || y < -104 ? dark : color),
  }),

  // Hats sit on the head: its middle is at y 32
  none: () => null,
  // Thin beanies that sit close to the head, down to the eyebrows and over the ears.
  // With a "cuff" the edge is folded up in that colour.
  beanie: (item) => ({
    parts: [{ a: [0, 33.2, 1.2], ra: 11.8, squash: [0.99, 1.09, 1.03] }],
    limit: (x, y, z) => hatEdge(z) - y,
    ripple: (x, y, z) => 0.4 * smooth((hatEdge(z) + (item.cuff ? 3.6 : 1.5) - y) / 0.5),
    step: 0.6,
    material: knitMaterial(item),
  }),

  // Sunglasses that wrap around the face. "tall" is half the height of a lens.
  shades: (item) => ({
    parts: both((s) => [{ a: [s * 3.7, 29.5, -10.3], b: [s * 7.3, 30, -8.1], ra: item.tall, squash: [1, 1, 0.42] }]),
    more: [
      { a: [-1.6, 30.5, -11.1], b: [1.6, 30.5, -11.1], ra: 0.75 },
      ...both((s) => [
        { a: [s * 9.4, 30.6, -7], b: [s * 11.3, 30.8, -3], ra: 1, rb: 0.8 },
        { a: [s * 11.3, 30.8, -3], b: [s * 11.4, 30.6, 0], ra: 0.8, rb: 0.6 },
      ]),
    ],
    blend: 0.6, step: 0.4,
    material: patternMaterial({ ...item, scale: 1, roughness: 0.22 }),
  }),

  cap: ({ color, brim }) => ({
    parts: [
      { a: [0, 34.2, 1.4], ra: 13, squash: [1, 1.02, 1.03] },
      { a: [-5.5, 35.4, -13], b: [5.5, 35.4, -13], ra: 9.4, squash: [1, 0.13, 1.1] },
      { a: [0, 47.6, 1.4], ra: 1.5 },
    ],
    carve: [{ box: [0, 21, 4], size: [30, 11.6, 30] }],
    blend: 1.2,
    paint: (x, y, z) => (z < -12.4 || y > 47.4 ? brim : color),
  }),
};

// Climbers start out chubby. m is how strong they are, from 0 to 1: with more strength the belly goes
// and muscles come. Clothes are cut to fit, so these change the shapes above.

// Six bumps on the front of the belly, from the middle strength levels on
const abs = (m, x, y, z, top = -9) => {
  const strong = smooth((m - 0.35) / 0.5);
  if (!strong || z > 0) return 0;
  const inside = smooth((8.6 - Math.abs(x)) / 2.4) * smooth((top - y) / 3) * smooth((y + 34) / 3);
  const rows = Math.pow(Math.abs(Math.sin(((y + 10.5) / 7.2) * Math.PI)), 0.6), line = 1 - Math.exp(-((x / 1.1) ** 2));
  return strong * inside * (0.55 - 1.5 * rows * line);
};

// The first three parts of a top are the chest, the middle and the bottom. A boy's top falls straight from the chest.
function fitTop(g, boy, m) {
  let [chest, middle, bottom, ...sleeves] = g.parts;
  const soft = 1 - m, wider = (squash, more) => [squash[0], squash[1], squash[2] + more];
  chest = { ...chest, ra: chest.ra + soft * (boy ? 0.5 : 0.9), a: [chest.a[0] - m * 2, ...chest.a.slice(1)], b: [chest.b[0] + m * 2, ...chest.b.slice(1)] };
  if (!bottom) middle = { ...middle, ra: middle.ra + soft * 1.8, rb: middle.rb + soft * 3.4, squash: wider(middle.squash, soft * 0.17) };
  else {
    middle = { ...middle, ra: middle.ra + soft * 2.4 };
    bottom = { ...bottom, a: [0, bottom.a[1], bottom.a[2] - soft * 1.6], b: [0, bottom.b[1], bottom.b[2] - soft], ra: bottom.ra + soft * 4.2 - m * 0.8, rb: bottom.rb + soft * 3, squash: wider(bottom.squash, soft * 0.17) };
    if (boy) {
      chest.squash = [1, 1, chest.squash[2] * 0.9];
      middle = { a: [0, -2, 0.5], b: [0, -15, 0.6 - soft], ra: bottom.ra - 2.2 - soft * 1.4, rb: bottom.ra - 0.9, squash: bottom.squash, bone: "chest" };
    }
  }
  sleeves = sleeves.map((p) => (p.fixed ? p : { ...p, ra: p.ra + m * 1.8 + soft, rb: p.rb + m * 1.5 + soft }));
  // Straps
  const lift = (p) => [p[0], p[1] + 0.7 + m * 0.4 + soft * 0.4, p[2] * (1.05 + m * 0.02 + soft * 0.06)];
  const more = g.more && g.more.map((p) => ({ ...p, a: lift(p.a), b: lift(p.b), ra: p.ra + 0.3 + m * 0.4, rb: p.rb && p.rb + 0.3 + m * 0.4 }));
  const { ripple } = g, thin = g.close ? 0.8 : 0;   // abs show through a close top
  return {
    ...g, more, parts: [chest, middle, bottom, ...sleeves].filter(Boolean), blend: boy ? Math.min(g.blend, 3.4) : g.blend,
    ripple: thin ? (x, y, z) => ripple(x, y, z) * (1 - m * 0.7) + thin * abs(m, x, y, z) : ripple,
  };
}
function fitPants(g, m) {
  const soft = 1 - m;
  const parts = g.parts.map((p) => {
    if (p.bone === "hips") return { ...p, ra: p.ra + soft * 2.6 };
    if (p.box) return { ...p, box: [p.box[0] + Math.sign(p.box[0]) * soft, p.box[1], p.box[2]] };
    const grow = (r, x, more) => Math.min(r + soft * more, Math.max(r, Math.abs(x) - 2));   // but keep the legs apart
    const thigh = p.bone.startsWith("thigh");
    return { ...p, ra: thigh ? p.ra + soft * 1.9 : grow(p.ra, p.a[0], 1.3), rb: grow(p.rb, p.b[0], thigh ? 1.3 : 0.7) };
  });
  return { ...g, parts };
}

const CLOTHES = [
  { id: "pants-jeans", slot: "pants", name: "Skinny jeans", price: 0, make: "skinny", pattern: "denim", color: "#3d5f8f", A: "#7c9fc9", B: "#2b466f", C: "#d9a45c" },
  { id: "pants-mauve", slot: "pants", name: "Mauve cargos", price: 30, make: "cargo", color: "#96797f", dark: "#78606a" },
  { id: "pants-storm", slot: "pants", name: "Storm track pants", price: 45, make: "track", pattern: "sideStripe", color: "#77797c", A: "#232428", B: "#f4f4f2", C: "#606266" },
  { id: "pants-moss", slot: "pants", name: "Moss two-tones", price: 45, make: "track", pattern: "halfAndHalf", color: "#a9bd6e", A: "#574d38", B: "#403826", C: "#95a95d" },
  { id: "pants-blue", slot: "pants", name: "Blue track pants", price: 60, make: "track", pattern: "sweep", color: "#1f46ad", A: "#1b1c22", B: "#f4f6fb", C: "#1a3b93" },
  { id: "pants-desert", slot: "pants", name: "Desert parachutes", price: 60, make: "balloon", pattern: "desert", color: "#eadfcd", A: "#94694c", B: "#e8977b", C: "#4a372b" },
  { id: "pants-green", slot: "pants", name: "Sage parachutes", price: 50, make: "balloon", pattern: "parachute", color: "#94a682", A: "#74876a", B: "#4d5a45", C: "#859874" },
  { id: "pants-navy", slot: "pants", name: "Navy flares", price: 50, make: "flare", pattern: "oneStripe", color: "#34476b", A: "#f1ede2", B: "#7fb4e6", C: "#24334f", only: "girl" },
  { id: "pants-stone", slot: "pants", name: "Stone trail pants", price: 50, make: "track", pattern: "trail", color: "#c9c0b2", A: "#8f877b", B: "#b8afa2", C: "#26262a" },
  { id: "shorts-violet", slot: "pants", name: "Violet shorts", price: 35, make: "shorts", hem: -61, pattern: "zigzagBelt", color: "#41429a", A: "#1d1a20", B: "#2f3078", C: "#a58a63" },
  { id: "shorts-plum", slot: "pants", name: "Plum curve shorts", price: 45, make: "shorts", hem: -72, pattern: "curves", color: "#42262b", A: "#7d86ab", B: "#69696d", C: "#4c2329" },
  { id: "shorts-colour", slot: "pants", name: "Two-colour shorts", price: 45, make: "shorts", hem: -68, pattern: "twoColour", color: "#b03a24", A: "#8ba9c6", B: "#b79f7d", C: "#1c1c20" },
  { id: "top-tank", slot: "top", name: "White tank top", price: 0, make: "tank", color: "#fbfaf6" },
  { id: "top-white", slot: "top", name: "White tee", price: 20, make: "tee", color: "#fbfaf5", trim: "#ece9e0" },
  { id: "top-keep", slot: "top", name: "Keep climbing tee", price: 40, make: "tee", color: "#dd9a3a", trim: "#cd8a2c", back: true, print: { draw: drawKeepClimbing } },
  { id: "top-blue", slot: "top", name: "Cobalt tee", price: 30, make: "fitted", color: "#1f62d6" },
  { id: "top-sun", slot: "top", name: "Sunny strap top", price: 35, make: "strappy", color: "#ffb21f", trim: "#f09a10", only: "girl", back: true },
  { id: "top-mustard", slot: "top", name: "Mustard tank", price: 25, make: "tank", color: "#a67f1c", trim: "#8a6614", only: "girl" },
  { id: "top-bosses", slot: "top", name: "Girth Bosses tee", price: 40, make: "tee", color: "#fbfaf5", trim: "#ece9e0", print: { draw: drawGirthBosses, front: true } },
  { id: "top-greens", slot: "top", name: "Two-green tee", price: 35, make: "panelTee", pattern: "twoGreens", color: "#7f8a1c", A: "#bcc277", B: "#d3d79a", C: "#6c7517" },
  { id: "top-zip", slot: "top", name: "Forest zip top", price: 40, make: "zipTop", pattern: "zipTop", color: "#3b4238", A: "#f0efe4", B: "#f0b23c", C: "#8d949b", only: "girl" },
  { id: "top-lime", slot: "top", name: "Lime wrap top", price: 40, make: "wrapTop", pattern: "wrapTop", color: "#8bab24", A: "#6f8c18", B: "#f1f3ea", C: "#2f5a3a", only: "girl" },
  { id: "top-pink", slot: "top", name: "Pink racer tank", price: 35, make: "racer", pattern: "racerPlain", color: "#f3b3ba", A: "#4d1f2a", B: "#e79fa8", C: "#4d1f2a", only: "girl" },
  { id: "top-night", slot: "top", name: "Midnight racer tank", price: 45, make: "racer", neck: "V", pattern: "racerPanels", color: "#1c2233", A: "#6fa583", B: "#eef2e4", C: "#2b3349", only: "girl" },
  { id: "top-ridge", slot: "top", name: "Blue ridge jacket", price: 75, make: "jacket", hood: true, pattern: "ridge", color: "#7e97c2", A: "#4d679f", B: "#232833", C: "#a9b9d8" },
  { id: "top-bark", slot: "top", name: "Brown storm jacket", price: 75, make: "jacket", pattern: "storm", color: "#483a32", A: "#271e19", B: "#53443a", C: "#15110f" },
  { id: "hat-none", slot: "hat", name: "No hat", price: 0, make: "none" },
  { id: "hat-beanie", slot: "hat", name: "Orange beanie", price: 45, make: "beanie", color: "#e9743a", cuff: "#d5602a" },
  { id: "hat-teal", slot: "hat", name: "Teal beanie", price: 45, make: "beanie", color: "#2c8d8a", cuff: "#f3ead6" },
  { id: "hat-cap", slot: "hat", name: "Climbing cap", price: 65, make: "cap", color: "#3b4f8f", brim: "#f2b63d" },
  { id: "hat-dragon", slot: "hat", name: "Dragon beanie", price: 50, make: "beanie", knit: "dragon", color: "#8d8f84", ink: "#e2ddd0" },
  { id: "hat-fern", slot: "hat", name: "Fern beanie", price: 50, make: "beanie", knit: "fern", color: "#8c1f2e", ink: "#f08c98" },
  { id: "hat-star", slot: "hat", name: "Star beanie", price: 50, make: "beanie", knit: "star", color: "#a8323a", ink: "#dcbf9c" },
  { id: "eyes-none", slot: "eyes", name: "No sunglasses", price: 0, make: "none" },
  { id: "eyes-amber", slot: "eyes", name: "Amber shades", price: 55, make: "shades", tall: 2.75, pattern: "slimLens", color: "#2a1a14", A: "#5a2a10", B: "#d98a35", C: "#ffd9a0" },
  { id: "eyes-silver", slot: "eyes", name: "Silver shades", price: 55, make: "shades", tall: 3.35, pattern: "wideLens", color: "#c3c9d2", A: "#1c2129", B: "#566070", C: "#c4d2e2" },
  { id: "eyes-sunset", slot: "eyes", name: "Sunset shield", price: 65, make: "shield", pattern: "shield", color: "#a7adb5", A: "#ef9a2e", B: "#ffd27a", C: "#17181b" },
  { id: "eyes-cola", slot: "eyes", name: "Cola wraps", price: 60, make: "wrap", pattern: "wrap", color: "#5f2913", A: "#24130d", B: "#5b3423", C: "#b98a6a" },
  { id: "eyes-wire", slot: "eyes", name: "Pink wire shades", price: 65, make: "wire", pattern: "wire", color: "#a3a8b0", A: "#eeaab8", B: "#41695c", C: "#d8324f" },
];
const canWear = (item, who) => !item.only || item.only === who;
const clothesById = (id) => CLOTHES.find((c) => c.id === id);

// ---------- The body, for wherever clothes do not cover it ----------

// m is how strong the climber is, from 0 to 1, and soft is what is left of the chubbiness
// Under long sleeves only the wrists are left of the arms, so that they can't poke through.
const BODY = (m, covered, soft = 1 - m) => ({
  parts: [
    { a: [0, 8, 0.8], b: [0, 21, 0], ra: 5 + m * 1.4 + soft, rb: 4.7 + m * 0.6 + soft * 0.6, bone: "chest" },
    ...both((s, name) => covered ? [{ a: [s * 70, 4, 0], b: [s * 78, 4, 0], ra: 3.2 + m * 0.3 + soft * 0.3, rb: 2.8 + m * 0.3 + soft * 0.3, bone: "fore" + name }] : [
      { a: [s * 24, 4, 0], b: [s * 46, 4, 0], ra: 4.9 + m + soft * 1.9, rb: 4.2 + m * 0.5 + soft * 1.1, bone: "arm" + name },
      { a: [s * 28, 4, 0], b: [s * 37, 4, 0], ra: 4 + m * 3.3, rb: 3.6 + m * 2.8, bone: "arm" + name },
      { a: [s * 47, 4, 0], b: [s * 56, 4, 0], ra: 4.3 + m * 0.8 + soft, rb: 4.4 + m * 1.9 + soft * 1.1, bone: "fore" + name },
      { a: [s * 56, 4, 0], b: [s * 78, 4, 0], ra: 4.4 + m * 1.9 + soft * 1.1, rb: 2.8 + m * 0.3 + soft * 0.3, bone: "fore" + name },
    ]),
    ...both((s, name) => [{ a: [s * 10.3, -95, 0.2], b: [s * 10.5, -109, 0.4], ra: 3.8 + soft * 0.5, rb: 3.3, bone: "shin" + name }]),
  ],
  blend: 3,
});

// Shoulders and chest, shown with tops that have no sleeves
const SHOULDERS = (m, boy, soft = 1 - m) => ({
  parts: [
    { a: [-6.6, 0.4, 0.4], b: [6.6, 0.4, 0.4], ra: 10.6 + soft * 0.4, squash: [1, 1, boy ? 0.69 : 0.76], bone: "chest" },
    { a: [0, 5, 0.6], b: [0, 14, 0.4], ra: 6.6 + m * 0.4 + soft * 0.4, rb: 4.8 + m * 0.7 + soft * 0.8, bone: "chest" },
    ...both((s, name) => [
      { a: [s * (14.4 + m * 2.6), 3.2, 0], b: [s * (20 + m), 3.9, 0], ra: 6.2 + m * 0.9 + soft * 0.5, rb: 5.3 + m * 2.6 + soft * 1.6, bone: "arm" + name },
      { a: [s * (20 + m), 3.9, 0], b: [s * 38, 4, 0], ra: 5.3 + m * 2 + soft * 1.6, rb: 3 + m * 1.6 + soft, bone: "arm" + name },
    ]),
  ],
  blend: 5,
});

// The belly, shown with short tops
const MIDDLE = (m, soft = 1 - m) => ({
  parts: [
    { a: [0, -9, 0.4], b: [0, -20, 0.4 - soft * 1.4], ra: 13.8 + soft * 1.4, rb: 12 + soft * 4.2, squash: [1, 1, 0.64 + soft * 0.14], bone: "chest" },
    { a: [0, -20, 0.4 - soft * 1.4], b: [0, -33, -0.2 - soft], ra: 12 + soft * 4.2, rb: 10.4 + soft * 3.2, squash: [1, 1, 0.66 + soft * 0.16], bone: "hips" },
  ],
  blend: 5,
  ripple: (x, y, z) => abs(m, x, y, z, -15.5) + (z < 0 ? 0.9 * Math.exp(-(x * x + (y + 25) ** 2) / 1.6) : 0),   // and a belly button
});

// Whole legs, shown with shorts
const LEGS = (m, soft = 1 - m) => ({
  parts: both((s, name) => [
    { a: [s * (8.4 + soft * 1.3), -47, 0.6], b: [s * (9.6 + soft * 0.4), -74, 0], ra: 8.2 + m * 0.8 + soft * 1.4, rb: 5.5 + m * 0.8 + soft * 1.3, bone: "thigh" + name },
    { a: [s * 9.6, -75, -0.4], ra: 5.5 + soft, bone: "shin" + name },
    { a: [s * 9.7, -78, 0.2], b: [s * 10, -87, 1.4], ra: 4.9 + m + soft * 1.2, rb: 5.3 + m * 1.7 + soft * 1.2, bone: "shin" + name },
    { a: [s * 10, -87, 1.4], b: [s * 10.4, -107, 0.4], ra: 5.3 + m * 1.7 + soft * 1.2, rb: 3.4 + soft * 0.4, bone: "shin" + name },
  ]),
  blend: 3,
});

const HEAD = (boy, m, soft = 1 - m) => ({
  parts: [
    { a: [0, 32.4, 1], ra: 10.8, squash: [0.95, 1.02, 1.02] },
    { a: [0, 26.4, -2.8], ra: 7.6, squash: [0.98, 0.95, 0.98] },
    { a: [0, 21.6, -5.6], ra: 3 },
    { a: [0, 20.6, -2.6], ra: 3 + soft * 2.4 },   // under the chin
    ...(boy ? both((s) => [{ a: [s * 3.6, 22.6, -3.4], ra: 3.6 }]) : []),
    { a: [0, 30.4, -9.2], b: [0, 27.6, -10.6], ra: 0.8, rb: 1.15 },
    { a: [0, 20, 1], b: [0, 26, 1], ra: 4.8 },
    ...both((s) => [
      { a: [s * (5.4 + soft * 0.9), 27 - soft * 0.8, -5.4 + soft], ra: 3.6 + soft * 1.1 },   // cheeks
      { a: [s * 10.3, 29.4, 1], ra: 2.4, squash: [0.5, 1, 0.7] },
    ]),
  ],
  blend: 3.2,
  step: 0.62,
  paint: (x, y, z) => {
    const cheek = Math.exp(-(((Math.abs(x) - 5.6) / 2.3) ** 2 + ((y - 26.8) / 1.9) ** 2)) * (z < 0 ? 0.65 : 0);
    return new THREE.Color("#ffffff").lerp(new THREE.Color("#f2c4b4"), cheek * (boy ? 0.5 : 1));   // laid over the skin colour
  },
});

// ---------- Hair and skin ----------
// These can be chosen for free. Hair is painted in light and dark strands, and the hair colour is laid over that.

const SKINS = ["#f4d3ba", "#e8b993", "#d8a07c", "#b67c55", "#8a5838", "#5d3a26"];
const HAIR_COLOURS = ["#241c1b", "#43291b", "#6a4327", "#a8713c", "#dcb469", "#b4502a", "#bfc0c6", "#e0699d", "#3f72c9"];
const strand = (dark) => new THREE.Color("#ffffff").lerp(new THREE.Color("#7d6a62"), dark);

// Hair that is parted in the middle and combed to the back
const combed = (more = [], carve = []) => ({
  parts: [
    { a: [0, 33.4, 1.9], ra: 11.9, squash: [0.97, 1.03, 1.04] },
    ...both((s) => [{ a: [s * 9.4, 31, -1.6], b: [s * 9.2, 25.4, 3], ra: 2.5, rb: 2 }]),
    ...more,
  ],
  carve: [{ a: [0, 25, -13], ra: 11.6, squash: [0.86, 1.14, 0.95] }, ...carve],
  blend: 3,
  ripple: (x, y, z) => {
    const part = Math.exp(-((x / 0.75) ** 2)) * 1.15 * smooth((y - 25) / 6);
    return part + Math.sin((Math.atan2(z - 6, y - 22) * 5 + Math.abs(x) * 0.9) * 2.4) * 0.24;
  },
  paint: (x, y, z) => strand((0.5 + 0.5 * Math.sin((Math.atan2(z - 6, y - 22) * 5 + Math.abs(x) * 0.9) * 2.4)) * 0.55 + (Math.abs(x) < 0.6 ? 0.4 : 0)),
});
const curls = (x, y, z) => Math.sin(x * 1.15 + Math.sin(y * 0.8) * 1.2) * Math.sin(y * 1.15 + Math.sin(z * 0.8) * 1.2) * Math.sin(z * 1.15 + Math.sin(x * 0.8) * 1.2);

// "tails" are the parts that swing: two braids, or one ponytail
const HAIRS = [
  { id: "braids", name: "Braids", tails: "braids", ...combed(both((s) => [{ a: [s * 6.6, 26, 8], ra: 5.6 }, { a: [s * 7.2, 21, 9.6], ra: 4.2 }]), [{ box: [0, 14, -6], size: [30, 7, 9] }]) },
  { id: "ponytail", name: "Ponytail", tails: "ponytail", knot: true, ...combed([{ a: [0, 26, 6], ra: 7.4 }, { a: [0, 27, 11], b: [0, 27, 13.4], ra: 4, rb: 2.4 }], [{ box: [0, 10, 0], size: [30, 9, 30] }]) },
  { id: "bun", name: "Bun", knot: true, ...combed([{ a: [0, 26, 6], ra: 7.4 }, { a: [0, 25.5, 14.4], ra: 5, squash: [1.1, 1, 0.9] }], [{ box: [0, 10, 0], size: [30, 9, 30] }]) },
  { id: "long", name: "Long", ...combed([
    { a: [0, 27, 6], b: [0, 9, 12.6], ra: 8, rb: 6, squash: [1.35, 1, 0.62] },
    ...both((s) => [{ a: [s * 9, 27, 4], b: [s * 9.6, 10, 9.6], ra: 3.6, rb: 2.6 }]),
  ]) },
  {
    id: "curly", name: "Curly",
    parts: [
      { a: [0, 35, 3], ra: 13.2, squash: [1, 0.98, 1] },
      ...both((s) => [{ a: [s * 9.6, 29, 3.4], ra: 5.4 }, { a: [s * 7, 24.6, 8], ra: 5 }, { a: [s * 5, 43, -4], ra: 4.4 }]),
    ],
    carve: [{ a: [0, 25.2, -13.4], ra: 11.8, squash: [0.9, 1.12, 0.98] }, { box: [0, 9, 0], size: [30, 9, 30] }],
    blend: 3,
    ripple: (x, y, z) => curls(x, y, z) * 1.5,
    paint: (x, y, z) => strand(clamp(0.35 + curls(x, y, z) * 1.1, 0, 1)),
  },
  {
    // Longer and messy on top
    id: "short", name: "Short",
    parts: [
      { a: [0, 33.6, 2], ra: 11.5, squash: [0.96, 1.02, 1.02] },
      ...[[-6, 42, -4], [-1, 44, -5.4], [4.6, 43, -4.6], [-7.5, 41.5, 3], [0, 45, 2], [7, 42, 3], [-3, 42.6, 8], [4, 42.4, 8]].map(([x, y, z], i) => (
        { a: [x, y - 3, z], b: [x + 2.4 + (i % 2), y + 1.4, z - 3.4], ra: 4.3, rb: 1.5 })),
      ...both((s) => [{ a: [s * 9.7, 32, -1.6], b: [s * 9.7, 27, -0.8], ra: 1.9, rb: 1.1 }]),
    ],
    carve: [{ a: [0, 25.4, -13], ra: 11.6, squash: [0.88, 1.18, 0.95] }, { box: [0, 12, 0], size: [30, 9.5, 30] }],
    blend: 2.2,
    ripple: (x, y, z) => Math.sin(x * 1.5 + z * 0.9 + y * 0.4) * 0.26,
    paint: (x, y, z) => strand((0.5 + 0.5 * Math.sin(x * 1.5 + z * 0.9 + y * 0.4)) * 0.5 + (y < 31 ? 0.35 : 0)),
  },
  {
    id: "buzz", name: "Buzz cut",
    parts: [{ a: [0, 32.6, 1.7], ra: 11.2, squash: [0.96, 1.01, 1.02] }],
    carve: [{ a: [0, 25, -13], ra: 11.6, squash: [0.9, 1.2, 0.95] }, { box: [0, 12, 0], size: [30, 10.4, 30] }],
    ripple: (x, y, z) => Math.sin(x * 4) * Math.sin(y * 4) * Math.sin(z * 4) * 0.12,
    paint: () => strand(0.45),
  },
];
// Under a hat, hair lies flat against the head. Below the edge of the hat it comes out again, little by little.
// A bun or a ponytail ("knot") sticks out at the back, under the edge.
const underHat = (hat, knot) => (x, y, z) => {
  const below = (hat === "cap" ? 32.2 : hatEdge(z)) + 0.4 - y, back = knot ? smooth((z - 8) / 3) : 0;
  return Math.hypot(x, (y - 33.2) / 1.09, z - 1.2) - 11 - Math.max(0, below + back * 3) * (1.1 + back * 3);
};

// Half-closed, ready to grab. The wrist is at 0, fingers point up and the palm faces -z.
const handShape = (s) => ({
  parts: [
    { a: [-1.6, 4.4, 0], b: [1.6, 4.4, 0], ra: 3, squash: [1, 1.25, 0.66] },
    { a: [0, -1, 0], b: [0, 3, 0], ra: 2.7, rb: 2.8 },
    ...[-3.1, -1.05, 1, 3].flatMap((x, i) => {
      const long = [3.4, 4.1, 3.9, 3.1][i];
      return [
        { a: [x, 7.4, 0], b: [x * 1.06, 7.4 + long, -1.1], ra: 1.12, rb: 1.02 },
        { a: [x * 1.06, 7.4 + long, -1.1], b: [x * 1.06, 7.7 + long, -4.2], ra: 1.02, rb: 0.9 },
      ];
    }),
    { a: [-s * 3, 3, -0.6], b: [-s * 5.6, 6.4, -2.4], ra: 1.4, rb: 1.2 },
    { a: [-s * 5.6, 6.4, -2.4], b: [-s * 5.2, 9, -3.8], ra: 1.2, rb: 1 },
  ],
  blend: 0.9,
  step: 0.5,
});

// A bare foot. s is -1 for the left foot and 1 for the right.
const footShape = (s) => ({
  parts: [
    { a: [0, 5, 0.6], b: [0, 0, 1.6], ra: 3.4, rb: 3.7 },
    { a: [0, -2, 2.6], b: [0, -2.4, -6], ra: 3.9, rb: 3.6, squash: [1, 0.9, 1] },
    { a: [-s * 0.6, -3.4, -6], b: [s * 0.8, -4, -8.6], ra: 3.9, rb: 3.4, squash: [1.15, 0.72, 1] },
    ...[[-3.5, 1.75, -13.2], [-1, 1.25, -13], [0.9, 1.15, -12.4], [2.6, 1.05, -11.6], [4.1, 0.95, -10.5]].map(([x, r, z]) => (
      { a: [s * x * 0.9, -4.4, -8.4], b: [s * x, -4.9, z], ra: r, rb: r })),
  ],
  blend: 1.1,
  step: 0.5,
});

// Climbing shoes. Level 0 is barefoot, so level 1 is the first pair. To add a better
// pair, add a picture to SHOE_PICTURES and a price to shoePrices in settings.js.
//
// Shoes are drawn from the side like a picture, with the toe on the right. The drawing is put on both
// sides of the shoe. The heel is at 15 across, the toe at 850, the sole at 410 down and the ankle at 100.
function shoeKit(g) {
  const area = (colour, ...p) => { g.fillStyle = colour; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  const stroke = (colour, wide, ...p) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  return { area, stroke };
}
const SHOE_PICTURES = [
  // Blue, white and sand, with laces
  (g, name) => {
    const { area, stroke } = shoeKit(g), blue = "#234f8c", sand = "#d9cabb", white = "#f3f1ea", black = "#29292c";
    area(sand, -60, -160, 920, -160, 920, 510, -60, 510);
    area(white, 420, 330, 500, 150, 560, 60, 640, 60, 665, 330);
    area(sand, 520, 285, 535, 262, 590, 275, 588, 290);
    area(blue, 215, 215, 385, 90, 400, -160, 500, -160, 520, 190, 440, 290, 310, 305);
    area(sand, 300, 245, 345, 222, 435, 220, 445, 232, 400, 264, 335, 270);
    g.setLineDash([9, 7]);
    stroke("#8fb0d8", 3, 235, 214, 385, 108, 495, 160, 505, 190, 432, 280, 318, 292);
    g.setLineDash([]);
    for (const x of [445, 520, 595]) { stroke(blue, 21, x - 24, 20, x + 26, 172); stroke("#e8eef8", 4, x - 20, 32, x + 22, 160); }
    area(blue, 250, -160, 440, -160, 440, 88, 250, 88);
    stroke(white, 24, 70, 96, 130, 125, 200, 165, 300, 155, 385, 92);
    area(black, -60, 110, 118, 112, 400, 315, 640, 306, 920, 300, 920, 510, -60, 510);
    area(sand, 62, 300, 80, 262, 104, 262, 175, 345, 160, 352, 62, 348);
    area(blue, -60, -160, 230, -160, 230, 78, 150, 118, 70, 100, -60, 100);
    for (const y of [-60, -10, 40]) stroke("#dfe8f4", 7, 40, y, 70, y - 14, 100, y + 6);
    name(228, 235, 0.62, 41, white, 268);
  },
  // Green, grey and white, with a strap
  (g, name) => {
    const { area, stroke } = shoeKit(g), green = "#5d9a5b", grey = "#7d7c80", white = "#ece6e1", black = "#222225";
    area(grey, -60, -160, 920, -160, 920, 510, -60, 510);
    area(green, 215, 415, 285, 255, 620, 262, 520, 415);
    area(black, 500, 70, 560, -160, 920, -160, 920, 300, 700, 250, 610, 225);
    area(white, 455, 195, 470, 90, 512, 80, 520, 200);
    area(white, 300, -160, 385, -160, 400, 40, 300, 100);
    area(white, 60, 60, 110, 80, 170, 150, 300, 235, 238, 340, 150, 270, 95, 312, 55, 160);
    area(black, 430, 510, 545, 275, 720, 258, 920, 262, 920, 510);
    area(black, -60, 130, 82, 150, 105, 215, 92, 300, 150, 268, 215, 340, 290, 385, 330, 510, -60, 510);
    for (let y = 285; y < 420; y += 21) stroke("#3d3d42", 5, 0, y, 100, y + 8, 190, y + 14);
    for (let x = 610; x < 780; x += 34) for (let y = 310; y < 385; y += 26) stroke("#3a3a3f", 5, x, y + 12, x + 12, y, x + 24, y + 12);
    area("#96959a", 262, 235, 282, 175, 400, 30, 470, 62, 470, 80, 350, 250);
    stroke("#5e5d61", 4, 274, 226, 292, 180, 402, 44, 456, 68, 344, 238);
    for (const k of [0, 24, 48]) stroke("#cf3b46", 10, 322 + k, 178 - k * 1.18, 352 + k, 196 - k * 1.18);
    area(green, -60, -160, 230, -160, 230, 60, 175, 130, 110, 80, -60, 70);
    area(green, 385, -160, 440, -160, 420, 20, 385, 30);
    stroke("#4a8049", 5, 40, -30, 200, -30);
    name(196, 222, 0.56, 33, black, 215);
  },
  // Blue and turquoise, with a strap and an orange loop
  (g, name) => {
    const { area, stroke } = shoeKit(g), blue = "#1f80bd", navy = "#17233f", sky = "#4cc3d6", black = "#212124";
    area(blue, -60, -160, 920, -160, 920, 510, -60, 510);
    area(navy, 120, -160, 470, -160, 455, 70, 380, 120, 270, 128, 190, 110);
    area(navy, 270, 235, 470, 175, 560, 160, 510, 330, 390, 320);
    area("#eef2f4", 545, 60, 640, 70, 690, 175, 640, 190, 560, 140);
    stroke("#155f90", 4, 535, 60, 552, 150, 640, 204, 706, 186);
    area(black, 360, 345, 480, 300, 600, 312, 740, 335, 800, 330, 740, 200, 790, 160, 920, 200, 920, 510, 360, 510);
    area(blue, 285, 262, 440, 80, 520, 40, 560, 90, 440, 270, 350, 295);
    stroke("#8fc6e8", 4, 300, 260, 444, 92, 516, 54, 546, 92, 432, 260, 352, 283);
    area(navy, 345, 235, 450, 118, 500, 98, 512, 122, 425, 240, 360, 262);
    area(black, -60, 110, 70, 110, 90, 250, 150, 300, 250, 400, 420, 420, 420, 510, -60, 510);
    area(blue, 72, 180, 100, 180, 160, 312, 95, 300);
    area(sky, 62, 40, 170, 60, 300, 245, 440, 420, 210, 420, 130, 280, 70, 130);
    area("#ee8a1c", -60, -160, 230, -160, 230, 62, 160, 110, 90, 78, -60, 60);
    name(222, 250, 0.86, 44, "#ffffff", 285);
  },
  // Yellow and purple, with a strap
  (g, name) => {
    const { area, stroke } = shoeKit(g), yellow = "#f2cd12", purple = "#8a45a6", black = "#252527", dark = "#161618";
    area(purple, -60, -160, 920, -160, 920, 510, -60, 510);
    area(dark, 130, -160, 330, -160, 330, 92, 210, 112);
    area(dark, 330, 130, 420, 126, 420, 180, 345, 178);
    area(dark, 355, 215, 440, 205, 400, 262, 385, 262);
    area(yellow, 590, 70, 650, 80, 705, 190, 650, 210);
    for (const [x, y] of [[610, 100], [640, 130], [660, 170], [622, 140]]) stroke(purple, 7, x, y, x + 20, y + 10, x + 14, y + 30);
    area(black, 370, 290, 470, 262, 560, 280, 620, 200, 660, 215, 712, 195, 660, 60, 720, -160, 920, -160, 920, 510, 370, 510);
    stroke("#3c3c40", 6, 720, 120, 760, 190, 750, 235, 800, 250);
    stroke("#3c3c40", 6, 760, 190, 830, 200);
    area(dark, 440, 178, 600, 130, 560, 235, 505, 232);
    area(purple, 408, 60, 600, 20, 640, 90, 450, 172, 418, 130);
    stroke("#6d3286", 4, 420, 72, 596, 34, 626, 86, 454, 160, 428, 126);
    area(yellow, 432, 84, 462, 74, 454, 104);
    area(yellow, 470, 72, 520, 84, 474, 116);
    area(yellow, 446, 118, 466, 120, 462, 146);
    area(yellow, 482, 122, 532, 92, 540, 108, 492, 138);
    area(black, -60, 110, 70, 110, 90, 250, 150, 300, 250, 400, 420, 420, 420, 510, -60, 510);
    stroke("#3e3e42", 6, 5, 230, 60, 260, 130, 290);
    stroke("#3e3e42", 6, 60, 260, 40, 340, 90, 390);
    area(yellow, 62, 40, 170, 60, 290, 235, 455, 420, 210, 420, 130, 280, 70, 130);
    area("#d9dadd", -60, -160, 230, -160, 230, 62, 160, 110, 90, 78, -60, 60);
    stroke("#77787c", 6, 30, 20, 200, 20);
    name(222, 250, 0.86, 44, dark, 285);
  },
];
const SHOE_WIDE = 960, SHOE_TALL = 670;
function shoeMaterial(draw) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  const picture = makeTexture(makeCanvas(SHOE_WIDE * 2, SHOE_TALL, (g) => {
    for (const s of [0, 1]) {
      g.save();
      g.beginPath(); g.rect(SHOE_WIDE * s, 0, SHOE_WIDE, SHOE_TALL); g.clip();
      g.translate(SHOE_WIDE * s, 0);
      if (s) { g.translate(SHOE_WIDE, 0); g.scale(-1, 1); }   // the other side is a mirror picture
      g.translate(50, 160);
      g.lineCap = g.lineJoin = "round";
      draw(g, (x, y, turn, size, colour, long) => {
        g.save();
        g.translate(x, y);
        if (s) g.scale(-1, 1);   // but its letters still read the right way
        g.rotate(s ? -turn : turn);
        g.fillStyle = colour;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = `900 ${size}px "Arial Black", "Arial Rounded MT Bold", sans-serif`;
        g.fillText("GIRTH BOSS", 0, 0, long);
        g.restore();
      });
      g.restore();
    }
  }));
  m.customProgramCacheKey = () => "shoe";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.picture = { value: picture };
    shader.vertexShader = ("varying vec3 vRest;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = ("varying vec3 vRest; uniform sampler2D picture;\n" + shader.fragmentShader).replace("#include <color_fragment>", `
      vec2 onShoe = clamp(vec2((65.0 + (6.8 - vRest.z) * 37.0) / ${SHOE_WIDE}.0, 1.0 - (570.0 - (vRest.y + 6.8) * 37.0) / ${SHOE_TALL}.0), 0.003, 0.997);
      if (vRest.x < 0.0) onShoe.x = 2.0 - onShoe.x;
      onShoe.x *= 0.5;
      float blur = log2(max(length(fwidth(vRest)) * 30.0, 1.0));
      diffuseColor.rgb = vRest.y < -6.3 ? vec3(0.02) : textureLod(picture, onShoe, blur).rgb;`);
  };
  return m;
}
const shoeShape = (level) => ({
  parts: [
    { a: [0, 5, 1.4], b: [0, -1.4, 2.4], ra: 4.4, rb: 4.4 },
    { a: [0, -1.6, 2.4], b: [0, level > 2 ? -1.5 : -2.3, -6.6], ra: 4.4, rb: 4.6, squash: [1, 0.96, 1] },   // the best pairs are arched
    { a: [0, level > 2 ? -1.8 : -2.6, -7], b: [0, level > 2 ? -4.9 : -4.4, -13.4], ra: 4.4, rb: 2.4, squash: [1.04, 0.9, 1] },
  ],
  carve: [{ box: [0, 12.4, 2], size: [12, 9.4, 12] }],
  more: [
    { a: [0, 0.6, -3.4], b: [0, 3.2, -3.9], ra: 1.5, squash: [1.7, 1, 0.6] },   // tongue
    ...[[1.6, 6.2, 5, 7.3], [5, 7.3, 6.3, 6.4], [6.3, 6.4, 5.2, 5.2], [5.2, 5.2, 1.4, 5]].map(([y1, z1, y2, z2]) => (
      { a: [0, y1, z1], b: [0, y2, z2], ra: 0.5, squash: [2.4, 1, 1] })),   // the loop to pull it on
  ],
  blend: 2.4,
  step: 0.45,
  material: shoeMaterial(SHOE_PICTURES[level - 1]),
});
