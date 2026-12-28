// The climber's clothes, hair and feet, and what the clothes shop sells.
//
// To add something to the shop, add a line to CLOTHES. only: "girl" sells it to the girl alone, and only: "boy" to the boy. "make" says which shape to use,
// and the colours after it are given to that shape. "fabric" can pick another cloth from FABRICS in cloth.js. New shapes go in GARMENTS
// (more of them are in more-clothes.js).
//
// Measurements: her chest is at 0, 0, 0. y is up, x is to the side and -z is the front.
// Shoulders are at y 4, hips at y -42, knees at y -75 and ankles at y -108.

const LOOK = {
  eyes: "#4b3120",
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
  plain: "",
  // Denim: a soft fade on the thighs, stitched seams and pockets
  denim: `
    c *= 0.93 + 0.07 * sin(p.y * 9.0 + p.x * 2.0) * sin(p.x * 11.0);
    c = mix(c, A, 0.55 * exp(-pow(turn * 1.1, 2.0)) * smoothstep(-97.0, -60.0, p.y) * smoothstep(-40.0, -52.0, p.y));
    c = line(c, B, abs(turn) - 1.6, 0.05);
    if (p.z < 0.0) c = line(c, C, length(vec2(abs(p.x) - 17.0, (p.y + 32.0) * 0.8)) - 9.0, 0.2);
    if (p.z > 0.0) c = line(c, C, max(abs(abs(p.x) - 7.6) - 4.4, abs(p.y + 46.0) - 4.6), 0.18);
    c = line(c, C, p.y + 34.8, 0.18);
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
  // Ribbed edges at the neck and arms, and a sewn hem
  tank: `
    c = over(c, A * 0.985, 1.5 - edge);
    c = line(c, c * 0.8, p.y + 33.6, 0.13);`,
  // A stretchy band at the bottom
  band: `
    c = over(c, A, -13.6 - p.y);`,
  // A ribbed collar, seams at the shoulders, and double stitches at the sleeves and the bottom
  tee: `
    float ax = abs(p.x), neck = edge;
    c = over(c, A * (0.95 + 0.05 * sin(atan(p.x, p.z) * 90.0)), 1.7 - neck);
    if (p.y > -6.0) c = line(c, c * 0.72, ax - 15.6 - (4.0 - p.y) * 0.1, 0.16);
    c = line(c, c * 0.8, abs(p.y + 36.6) - 0.3, 0.1);
    c = line(c, c * 0.8, abs(ax - 33.8) - 0.3, 0.1);`,
  // Work trousers: a pocket with a flap on each leg, a fly, front pockets and darts at the knees
  cargo: `
    c = line(c, A, abs(turn) - 1.57, 0.035);
    if (p.z < 0.0) c = line(c, A, length(vec2(abs(p.x) - 18.0, (p.y + 33.0) * 0.75)) - 9.0, 0.22);
    if (p.z < 0.0) c = line(c, A, max(abs(p.x) - 0.1, -52.0 - p.y), 0.16);
    if (p.z < 0.0) c = line(c, A, p.y + 74.0 - side * 4.0, 0.16);
    float across = (turn - 1.5) * wide, down = p.y + 66.0;
    float bag = min(6.6 - abs(across), 7.4 - abs(down)), flap = min(7.0 - abs(across), 1.9 - abs(down - 6.4 + 0.12 * abs(across)));
    c = over(c, c * 0.94, bag);
    c = line(c, A, max(abs(across) - 0.0, abs(down + 1.0) - 6.0), 0.12);
    c = over(c, mix(c, A, 0.55), flap);
    c = over(c, A * 0.55, 0.55 - length(vec2(across, down - 5.4)));
    c = over(c, A, p.y + 34.6);`,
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
// "print" is a picture on the front or the back of a top, or a list of them: see printCode.
const patternMaterial = ({ pattern, color, A = color, B = color, C = color, scale = SIZE, roughness = 0.86, print, slot, waist }) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness });
  const code = PATTERNS[pattern], cloth = scale !== 1, prints = print ? [print].flat() : [];
  const pictures = prints.map((q) => makeTexture(makeCanvas(...(q.size || [512, 512]), (g, w, h) => q.draw(g, w, h)), Boolean(q.around)));
  m.customProgramCacheKey = () => pattern + (slot === "pants" ? waist : "") + prints.map((q) => ["print", q.front, q.around, q.belt, q.low, q.wide, q.leg, q.turn, q.rim, q.clear, q.tall].join()).join("");
  m.onBeforeCompile = (shader) => {
    [["A", A], ["B", B], ["C", C]].forEach(([k, v]) => { shader.uniforms["colour" + k] = { value: new THREE.Color(v) }; });
    pictures.forEach((value, i) => { shader.uniforms["picture" + i] = { value }; });
    shader.vertexShader = (`attribute float edge; varying float vEdge; varying vec3 vRest;${cloth ? "attribute vec3 rest; attribute vec2 leg; varying vec2 vLeg;" : ""}\n` + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>\nvRest = ${cloth ? "rest" : "position"}; vEdge = edge; ${cloth ? "vLeg = leg;" : ""}`);
    shader.fragmentShader = (`varying vec3 vRest; varying float vEdge;
      uniform vec3 colourA; uniform vec3 colourB; uniform vec3 colourC;
      ${prints.map((q, i) => `uniform sampler2D picture${i};`).join(" ")}
      ${cloth ? "varying vec2 vLeg;" + SEWING : `
      vec3 over(vec3 c, vec3 colour, float d) { float w = min(fwidth(d) * 0.75, 1.2) + 0.0001; return mix(c, colour, smoothstep(-w, w, d)); }
      vec3 line(vec3 c, vec3 colour, float d, float w) { return over(c, colour, w - abs(d)); }`}
      float seg(vec2 q, vec2 a, vec2 b) { vec2 l = b - a; return length(q - a - l * clamp(dot(q - a, l) / dot(l, l), 0.0, 1.0)); }
      vec3 cord(vec3 c, vec3 colour, vec3 p) {
        if (p.z > 0.0 || p.y < -52.0 + step(0.0, p.x) * 3.0) return c;
        return line(c, colour, abs(p.x) - 2.0 - (-31.0 - p.y) * 0.1 - sin(p.y * 0.55 + step(0.0, p.x) * 2.0) * 0.8, 0.5);
      }
      ` + shader.fragmentShader).replace("#include <color_fragment>", `
      {
        vec3 p = vRest, c = diffuseColor.rgb, A = colourA, B = colourB, C = colourC;
        ${cloth ? "float middle = vLeg.x, wide = max(vLeg.y, 0.01);" : "float middle = 0.0, wide = 9.8;"}
        float side = clamp((abs(p.x) - middle) / wide, -1.3, 1.3);
        float turn = atan(abs(p.x) - middle, -p.z), edge = vEdge;
        ${slot === "pants" && waist !== "normal" ? `float lowered = ${(-33.6 - WAIST[waist].y).toFixed(2)} - ${WAIST[waist].back.toFixed(2)} * clamp(p.z, ${WAIST[waist].rise.map((v) => v.toFixed(1)).join()}); p.y += lowered * smoothstep(-66.0, -42.0, p.y);   // the waistband and the pockets move down with the waist` : ""}
        ${code}
        ${prints.map(printCode).join("")}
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
// A strip that goes all the way around the chest, and on across the sleeves as if the arms hang down
const aroundCode = (picture) => `
        {
          float onArm = smoothstep(14.0, 17.0, abs(p.x)) * smoothstep(-9.0, -5.0, p.y);
          vec2 strip = vec2(atan(p.x, -p.z) / -6.28319 + 0.5, (p.y + 19.0) / 21.0);
          vec2 arm = vec2(sign(p.x) * (0.27 - p.z * 0.011) * -1.0 + 0.5, (18.0 - (abs(p.x) - 14.0) * 1.08) / 21.0);
          strip = mix(strip, arm, step(0.5, onArm));
          vec4 ink = textureLod(${picture}, vec2(strip.x, clamp(strip.y, 0.0, 1.0)), log2(max(length(fwidth(vRest)) * 13.0, 1.0)));
          if (strip.y > 0.0 && strip.y < 1.0) c = mix(c, ink.rgb / max(ink.a, 0.001), ink.a * 0.9);
        }`;
// The waistband of his underwear: the picture comes four times around him
const BELT = 3.5;
const beltCode = (picture) => `
        {
          float up = p.y - (${WAIST.sag.y.toFixed(2)} + ${WAIST.sag.back.toFixed(2)} * clamp(p.z, -6.0, 14.0)) - ${(BAND - BELT).toFixed(2)};
          vec4 ink = textureLod(${picture}, vec2(fract(atan(p.x, -p.z) / -1.570796 + 0.5), clamp(up / ${BELT.toFixed(2)}, 0.02, 0.98)), log2(max(length(fwidth(vRest)) * 38.0, 1.0)));
          c = mix(c, ink.rgb, step(0.0, up));
        }`;
function drawUnderwear(g, w, h) {
  g.fillStyle = "#f6f6f4";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#17181b";
  for (const y of [0.05, 0.89]) g.fillRect(0, h * y, w, h * 0.06);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `800 ${Math.round(h * 0.7)}px "Helvetica Neue", Arial, sans-serif`;
  g.fillText("Calvin Gurth", w / 2, h * 0.52, w * 0.9);
}
const underwear = () => patternMaterial({ pattern: "plain", color: "#26272b", print: { belt: true, draw: drawUnderwear, size: [1024, 192] } });
// Puts a picture on a top, on the back or the front. "low" is the height of its bottom and "wide" how wide it is.
// With "rim" it stays that far away from the edge. "clear" does the same, for a picture that goes up to the top of the shoulders.
// With "leg" it goes on one leg of the trousers: 1 is the right one and -1 the left one, and "turn" is the middle of the picture (see PATTERNS).
const legCode = (picture, { leg, turn, low, wide }) => `
        {
          vec2 onLeg = vec2(0.5 - ${leg.toFixed(1)} * (turn - ${turn.toFixed(2)}) * wide / ${wide.toFixed(1)}, (p.y - (${low.toFixed(1)})) / ${wide.toFixed(1)});
          vec4 ink = textureLod(${picture}, clamp(onLeg, 0.0, 1.0), log2(max(length(fwidth(vRest)) * ${(512 / wide).toFixed(1)}, 1.0)));
          if (p.x * ${leg.toFixed(1)} > 0.0 && abs(onLeg.x - 0.5) < 0.5 && abs(onLeg.y - 0.5) < 0.5) c = mix(c, ink.rgb / max(ink.a, 0.001), ink.a * 0.97);
        }`;
const printCode = ({ front, around, belt, leg, turn, rim, clear, low = -30, wide = front ? 26 : 29, tall = front ? wide * 29 / 26 : wide }, i) => leg ? legCode("picture" + i, { leg, turn, low, wide }) : belt ? beltCode("picture" + i) : around ? aroundCode("picture" + i) : `
        {
          vec2 spotOnShirt = vec2(p.x / ${(front ? -wide : wide).toFixed(2)} + 0.5, (p.y - (${low.toFixed(1)})) / ${tall.toFixed(2)});
          vec4 ink = texture2D(picture${i}, clamp(spotOnShirt, 0.0, 1.0));
          if (${rim ? "p.z < -6.0" : clear ? "p.z < 0.4" : front ? "p.z < -2.0" : "p.z > 2.0"} && abs(spotOnShirt.x - 0.5) < 0.5 && abs(spotOnShirt.y - 0.5) < 0.5) c = mix(c, ink.rgb / max(ink.a, 0.001), ink.a * ${rim || clear ? `smoothstep(${(rim || clear).toFixed(2)}, ${((rim || clear) + 0.15).toFixed(2)}, edge)` : "0.96"});
        }`;

// The words on the front of the "Gurth Bosses" tee
function drawGurthBosses(g, size) {
  g.fillStyle = "#1c1b20";
  g.textAlign = "center";
  g.lineJoin = "round";
  g.strokeStyle = g.fillStyle;
  g.lineWidth = 9;
  g.font = "900 128px 'Arial Black', 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
  for (const draw of ["fillText", "strokeText"]) {
    g[draw]("GURTH", size / 2, 128, 400);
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
  // One long word, on the front and on the back
  word: (g, w, h, ink) => {
    const cell = 6, small = makeCanvas(w / cell, h / cell, (s) => {
      s.fillStyle = "#fff";
      s.textAlign = "center";
      s.font = `900 ${Math.round(204 / cell)}px Rockwell, Georgia, 'Times New Roman', serif`;
      for (const [x, y] of [[w / 2, 388], [0, 452], [w, 452]]) s.fillText("patagurth", x / cell, y / cell, 690 / cell);
    }), dots = small.getContext("2d").getImageData(0, 0, small.width, small.height).data;
    g.fillStyle = ink;   // stitch by stitch
    for (let j = 0; j < small.height; j++) for (let i = 0; i < small.width; i++) if (dots[(i + j * small.width) * 4 + 3] > 105) g.fillRect(i * cell, j * cell, cell + 0.5, cell + 0.5);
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
function knitMaterial({ knit, color, ink, cuff = color, band = 3.6 }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const picture = makeTexture(makeCanvas(knit ? 2048 : 4, knit ? 512 : 4, (g) => {
    g.lineCap = g.lineJoin = "round";
    if (knit) KNITS[knit](g, 2048, 512, ink);
  }));
  m.customProgramCacheKey = () => "knit";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.picture = { value: picture };
    shader.uniforms.cuff = { value: new THREE.Color(cuff) };
    shader.uniforms.band = { value: band };
    shader.vertexShader = ("varying vec3 vRest;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = ("varying vec3 vRest; uniform sampler2D picture; uniform vec3 cuff; uniform float band;\n" + shader.fragmentShader).replace("#include <color_fragment>", `
      vec2 onHat = vec2(0.5 - atan(vRest.x, 1.2 - vRest.z) / 6.28319, (vRest.y - 31.2) / 17.0);
      vec4 ink = textureLod(picture, onHat, log2(max(length(fwidth(vRest)) * 28.0, 1.0)));
      float fromEdge = vRest.y - (30.4 - vRest.z * 0.26);
      diffuseColor.rgb = mix(cuff, diffuseColor.rgb, smoothstep(band - 0.1, band + 0.1, fromEdge));
      diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb / max(ink.a, 0.001), ink.a);
      // Fine ribs that run up to the crown, fewer of them near the top
      float around = length(vRest.xz - vec2(0.0, 1.2));
      float ribs = mix(sin(onHat.x * 6.28319 * 24.0), sin(onHat.x * 6.28319 * 72.0), smoothstep(5.0, 6.5, around));
      ribs *= smoothstep(0.6, 3.0, around) * (1.0 - smoothstep(0.25, 0.7, length(fwidth(vRest))));
      diffuseColor.rgb *= 0.95 + 0.09 * ribs;`);
  };
  return m;
}

// A thick beanie with its edge folded up. FOLD is how high the fold is. The crown is sewn together from
// a number of pieces (CROWN_PIECES), and the ribs run straight up in each piece until they meet the next one.
const FOLD = 5.6, CROWN_PIECES = 6;
const hatRound = (x, y, z) => ((Math.abs(x) / 0.99) ** 2.6 + (Math.abs(y - 33.2) / 1.06) ** 2.6 + (Math.abs(z - 1.2) / 1.03) ** 2.6) ** (1 / 2.6);
// The pieces of the crown are a little puffy, with a deep line at each seam
function crown(x, y, z) {
  const far = Math.hypot(x, z - 1.2), piece = (Math.PI * 2) / CROWN_PIECES, turn = Math.atan2(x, 1.2 - z) / piece;
  const toSeam = Math.abs(turn - Math.round(turn - 0.5) - 0.5) * piece * far;
  return hatRound(x, y, z) - 11.6 - 0.65 * smooth((10 - far) / 4) * smooth((y - 36) / 4) * (1 - Math.exp(-((toSeam / 0.8) ** 2)));
}
// The fold: a soft roll that stands out all the way around
function fold(x, y, z) {
  const out = Math.abs(hatRound(x, y, z) - 11.7) - 0.4, up = Math.abs(y - hatEdge(z) - FOLD / 2) - FOLD / 2 + 1;
  return Math.hypot(Math.max(out, 0), Math.max(up, 0)) + Math.min(Math.max(out, up), 0) - 1;
}
function ribbedMaterial({ color }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  m.customProgramCacheKey = () => "ribbed";
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = ("varying vec3 vRest; varying vec3 vSide; varying float vOut;\n" + shader.vertexShader).replace("#include <begin_vertex>", `#include <begin_vertex>
      vRest = position;
      vec3 fromMiddle = vRest - vec3(0.0, 33.2, 1.2);
      vSide = normalMatrix * vec3(-fromMiddle.z, 0.0, fromMiddle.x);
      vOut = dot(normal, normalize(fromMiddle));`);
    shader.fragmentShader = ("varying vec3 vRest; varying vec3 vSide; varying float vOut;\n" + shader.fragmentShader).replace("#include <color_fragment>", `#include <color_fragment>
      float fromEdge = vRest.y - (30.4 - vRest.z * 0.26), far = length(vRest.xz - vec2(0.0, 1.2));
      float onFold = 1.0 - smoothstep(${(FOLD - 0.1).toFixed(2)}, ${(FOLD + 0.1).toFixed(2)}, fromEdge);
      float piece = 6.28319 / ${CROWN_PIECES.toFixed(1)}, turn = atan(vRest.x, 1.2 - vRest.z) / piece;
      float inPiece = (turn - floor(turn) - 0.5) * piece;   // the middle of a piece is 0
      float rib = inPiece * 96.0 * mix(min(far / 9.5, 1.0), 1.0, onFold);
      float seen = 1.0 - smoothstep(0.22, 0.6, length(fwidth(vRest)));   // from far away the ribs are too fine to draw
      diffuseColor.rgb *= 0.9 + 0.16 * seen * cos(rib);
      // Darker in the seams, in the corner above the fold, and inside the hat
      float toSeam = (0.5 * piece - abs(inPiece)) * far;
      diffuseColor.rgb *= 1.0 - 0.4 * exp(-toSeam * toSeam * 5.0) * (1.0 - smoothstep(6.0, 9.0, far)) * (1.0 - onFold);
      diffuseColor.rgb *= 1.0 - 0.45 * (1.0 - onFold) * (1.0 - smoothstep(0.0, 1.3, fromEdge - ${FOLD.toFixed(2)}));
      diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(-0.5, 0.1, vOut));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      normal = normalize(normal + normalize(vSide) * sin(rib) * 0.45 * seen * smoothstep(0.5, 2.5, far));`);
  };
  return m;
}

// How trouser legs are cut: see legCut() in bodies.js. Each row is [height, width, depth, inside], and 1 is as wide or as deep as the hips.
const CUTS = {
  // Curves out to below the knee and comes back in a little, open at the bottom
  barrel: [[-38, 0.98, 0.9, 0.2], [-46, 1.1, 1, 0.4], [-60, 1.24, 1.02, 0.6], [-76, 1.42, 1.04, 0.8], [-91, 1.5, 1.05, 1], [-109, 1.32, 1.04, 1.6], [-113, 1.28, 1.02, 1.8]],
  // Wide and straight
  wide: [[-38, 0.98, 0.9, 0.2], [-46, 1.08, 0.98, 0.4], [-60, 1.18, 0.98, 0.7], [-80, 1.28, 0.98, 1.2], [-109, 1.36, 1.04, 1.8], [-113, 1.36, 1.04, 1.8]],
  // Very full, and gathered at the ankles so the cloth falls over the edge
  balloon: [[-38, 0.98, 0.9, 0.2], [-46, 1.12, 1.02, 0.4], [-60, 1.34, 1.06, 0.6], [-78, 1.52, 1.1, 0.7], [-93, 1.56, 1.14, 0.9], [-101, 1.46, 1.08, 1.8], [-105.5, 1.14, 0.74, 5.4], [-108, 1.02, 0.6, 6.6], [-113, 1.02, 0.6, 6.8]],
  // Work trousers with room for pockets, gathered at the ankles
  cargo: [[-38, 0.98, 0.9, 0.2], [-46, 1.08, 1, 0.4], [-60, 1.24, 1.02, 0.7], [-78, 1.36, 1.04, 1], [-95, 1.4, 1.08, 1.5], [-102, 1.3, 1, 2.8], [-106, 1.06, 0.68, 6], [-113, 1, 0.6, 6.8]],
  // As wide as it gets, all the way down to the shoes
  skate: [[-38, 0.99, 0.92, 0.2], [-46, 1.16, 1.04, 0.3], [-60, 1.42, 1.12, 0.4], [-78, 1.62, 1.2, 0.5], [-95, 1.72, 1.28, 0.6], [-109, 1.74, 1.32, 0.8], [-113, 1.74, 1.32, 0.8]],
  // Snow pants: roomy from the hips down, and pulled in a little at the bottom, over the shoes
  snow: [[-38, 0.99, 0.92, 0.2], [-46, 1.14, 1.04, 0.4], [-60, 1.36, 1.1, 0.5], [-78, 1.52, 1.16, 0.6], [-95, 1.6, 1.22, 0.8], [-104, 1.5, 1.18, 1.4], [-109, 1.36, 1.02, 2.2], [-113, 1.34, 1, 2.4]],
  flare: [[-38, 0.96, 0.86, 0.3], [-46, 1.02, 0.96, 0.6], [-60, 1, 0.92, 1.4], [-76, 1.02, 0.8, 2.4], [-92, 1.2, 0.98, 2.2], [-109, 1.46, 1.24, 1.4], [-113, 1.48, 1.26, 1.4]],
  shorts: [[-38, 0.98, 0.9, 0.2], [-46, 1.12, 1.04, 0.4], [-58, 1.24, 1.08, 0.8], [-72, 1.34, 1.12, 1.2], [-80, 1.36, 1.12, 1.4]],
};
// Cloth that is gathered into a band: at the waist, and at the ankles if there is a second height
const gathers = (deep, ankle) => (x, y, z) => {
  const waist = smooth((y + 48) / 9) * smooth((-33 - y) / 3) * Math.sin(Math.atan2(z, x) * 30 + 1.4 * Math.sin(Math.atan2(z, x) * 7)) * 0.4 * deep;
  const at = ankle ? smooth((ankle + 9 - y) / 6) * Math.sin(Math.atan2(z, Math.abs(x) - 11.4) * 13 + Math.sin(y * 0.4)) * 0.55 : 0;
  return waist + at;
};

const GARMENTS = {
  // A tank top: a tee without sleeves, cut out at the neck and arms
  tank: ({ color, trim = color }) => ({
    sleeveless: true, close: true, fabric: "stretch",
    parts: [
      { a: [-6, 1, 0.4], b: [6, 1, 0.4], ra: 11.6, squash: [1, 1, 0.8] },
      { a: [-4.5, -13, 0.4], b: [4.5, -13, 0.4], ra: 11.6, squash: [1, 1, 0.78] },
      { a: [0, -18, 0.6], b: [0, -35.5, 0.6], ra: 14.6, rb: 16.4, squash: [1, 1, 0.74], cut: true },
    ],
    edge: (x, y) => Math.min(Math.hypot(x / 0.95, (y - 14) / 1.35) - 7.4, Math.hypot(Math.abs(x) - 19.4, (y - 2.6) / 1.35) - 8),
    blend: 5, step: 1,
    material: patternMaterial({ pattern: "tank", color, A: trim }),
  }),

  // A short top with thin straps that meet at the back
  strappy: ({ color, trim }) => ({
    sleeveless: true, short: true, close: true, fabric: "stretch",
    parts: [
      { a: [-6, 0, 0.4], b: [6, 0, 0.4], ra: 11.5, squash: [1, 1, 0.8] },
      { a: [0, -2, 0.4], b: [0, -15.5, 0.4], ra: 16.4, rb: 15.6, squash: [1, 1, 0.62], cut: true },
    ],
    carve: [
      { box: [0, 14, 0], size: [30, 11.6, 30] },
      { a: [-19.6, 2, -16], b: [-17, 2, 16], ra: 7.4 }, { a: [19.6, 2, -16], b: [17, 2, 16], ra: 7.4 },
      { a: [0, 5, -20], b: [0, 5, 0], ra: 5.4, squash: [1.2, 1, 1] },
    ],
    more: [
      ...both((s) => [
        { a: [s * 7.4, 0, -8.8], b: [s * 8.2, 6.6, -6.9], ra: 0.95 }, { a: [s * 8.2, 6.6, -6.9], b: [s * 9, 11.1, -1.6], ra: 0.95 },
        { a: [s * 9, 11.1, -1.6], b: [s * 7.6, 10.4, 4], ra: 0.95 }, { a: [s * 7.6, 10.4, 4], b: [s * 3, 5.6, 8.2], ra: 0.95 },
        { a: [s * 3, 5.6, 8.2], b: [s * 0.8, 0.4, 9.2], ra: 1 },
      ]),
      { a: [0, 0.8, 9], b: [0, -4, 9], ra: 2, rb: 4, squash: [1, 1, 0.4] },
    ].map((p) => ({ ...p })),
    blend: 3, step: 0.7,
    material: patternMaterial({ pattern: "band", color, A: trim }),
  }),

  // A short, close-fitting tee
  fitted: ({ color }) => ({
    close: true, softShoulders: true, ease: 0.8,
    parts: [
      { a: [-7, 0.4, 0.4], b: [7, 0.4, 0.4], ra: 11.4, squash: [1, 1, 0.77] },
      { a: [-4.5, -14, 0.4], b: [4.5, -14, 0.4], ra: 11.6, squash: [1, 1, 0.79] },
      { a: [0, -18, 0.6], b: [0, -34.5, 0.6], ra: 14.8, rb: 16, squash: [1, 1, 0.74], cut: true },
      ...both((s) => [{ a: [s * 12, 3.6, 0], b: [s * 30, 3, 0], ra: 7.2, rb: 7.2, cut: true }]),
    ],
    blend: 5.5, step: 1.1,
    hang: { slack: [0.03, 0.012], size: 6, most: 0.8, ease: 0.6 },
    material: patternMaterial({ pattern: "tee", color, A: color }),
  }),

  // Close at the hips and wide at the feet
  flare: (item) => ({
    parts: [], cut: CUTS.flare, hem: -109.5, crotch: -47, fabric: "cotton",
    hang: { slack: [0.025, 0.015], size: 9, most: 1.2 },
    material: patternMaterial(item),
  }),

  // Skinny jeans
  skinny: (item) => ({
    parts: [{ a: [-9, -36, 0], b: [-9, -106, 0], ra: 12 }, { a: [9, -36, 0], b: [9, -106, 0], ra: 12 }],
    close: true, hem: -106, fabric: "denim",
    // Small creases behind the knees, at the hips and at the ankles
    ripple: (x, y, z) => {
      const around = Math.atan2(z, Math.abs(x) - 9.5), knee = Math.exp(-(((y + 76) / 7) ** 2)) * smooth(z / 5 + 0.5), hip = Math.exp(-(((y + 49) / 5) ** 2)) * smooth(-z / 5);
      return 0.22 * smooth((-y - 92) / 9) * Math.sin(y * 1.45 + around * 1.5 + Math.sin(around * 2)) + 0.26 * knee * Math.sin(y * 1.3 + x * 0.25) + 0.24 * hip * Math.sin((y + Math.abs(x) * 0.55) * 1.35);
    },
    material: patternMaterial(item),
  }),

  // Wide, straight track trousers
  track: (item) => ({
    parts: [], cut: CUTS[item.cut || "wide"], hem: item.hem || -109, crotch: -50, fabric: "nylon",
    ripple: gathers(1), material: patternMaterial(item),
  }),

  // Very full trousers, gathered at the ankles
  balloon: (item) => ({
    parts: [], cut: CUTS.balloon, hem: -107.5, crotch: -51, gathered: true, fabric: "nylon",
    hang: { slack: [0.045, 0.08], size: 10, most: 2.8 },
    ripple: gathers(1, -107.5), material: patternMaterial(item),
  }),

  // Shorts, down to "hem"
  shorts: (item) => ({
    parts: [], cut: CUTS.shorts, hem: item.hem, crotch: -50, fabric: "cotton",
    hang: { slack: [0.03, 0.025], size: 8, most: 1.4 },
    ripple: gathers(0.7), material: patternMaterial(item),
  }),

  // A T-shirt that goes in at the waist (see FITTED in more-clothes.js)
  tee: ({ color, trim = color, print }) => ({
    ...FITTED, softShoulders: true, fabric: "jersey",
    parts: [
      { a: [-7.5, 0.5, 0.4], b: [7.5, 0.5, 0.4], ra: 10.6, squash: [1, 1, 0.76] },
      { a: [-4.5, -15, 0.4], b: [4.5, -15, 0.4], ra: 10.2, squash: [1, 1, 0.76] },
      { a: [0, -20, 0.6], b: [0, -37, 0.6], ra: 13.4, rb: 14.2, squash: [1, 1, 0.74], cut: true },
      ...both((s) => [{ a: [s * 12, 2.6, 0], b: [s * 35, 2.2, 0], ra: 6.2, rb: 7.2, cut: true }]),
    ],
    material: patternMaterial({ pattern: "tee", color, A: trim, print }),
  }),

  // Baggy cargo pants with a pocket on each leg, pulled in at the ankles
  cargo: ({ color, dark, waist }) => ({
    parts: [], cut: CUTS.cargo, hem: -107, crotch: -50, gathered: true, fabric: "cotton",
    hang: { slack: [0.04, 0.07], size: 10, most: 2.2 },
    ripple: gathers(0.7, -107), material: patternMaterial({ pattern: "cargo", color, A: dark, slot: "pants", waist }),
  }),

  // Hats sit on the head: its middle is at y 32
  none: () => null,
  // Thin beanies that sit close to the head, down to the eyebrows and over the ears.
  // With a "cuff" the edge has that colour.
  beanie: (item) => ({
    parts: [{ a: [0, 33.2, 1.2], ra: 11.8, squash: [0.99, 1.09, 1.03] }],
    limit: (x, y, z) => hatEdge(z) - y,
    ripple: (x, y, z) => 0.4 * smooth((hatEdge(z) + (item.band || (item.cuff ? 3.6 : 1.5)) - y) / 0.5)
      // Folds that are sewn into the crown
      + (item.darts ? 0.55 * smooth((y - 38.5) / 4) * Math.exp(-((Math.min(Math.abs(x), Math.abs(z - 1.2)) / 0.5) ** 2)) : 0),
    step: 0.6,
    material: knitMaterial(item),
  }),
  // A thick ribbed beanie with a wide fold, open at the bottom
  foldedBeanie: (item) => ({
    parts: [{ shape: crown, a: [0, 33.2, 1.2], ra: 13.4 }],
    limit: (x, y, z) => hatEdge(z) + 1 - y,
    more: [{ shape: fold, a: [0, 33.2, 1.2], ra: 13.6 }],
    carve: [{ a: [0, 33.2, 1.2], ra: 10.6, squash: [0.99, 1.06, 1.03] }],
    blend: 0.5, step: 0.55,
    material: ribbedMaterial(item),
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
};

// Six bumps on the front of the belly: the six pack of the strongest build shows through a close top
const abs = (x, y, z) => {
  if (z > 0) return 0;
  const inside = smooth((7 - Math.abs(x)) / 2) * smooth((-13 - y) / 2) * smooth((y + 33) / 3);
  const rows = Math.pow(Math.abs(Math.sin(((y + 14) / 5.4) * Math.PI)), 0.6), line = 1 - Math.exp(-((x / 1) ** 2));
  return 0.75 * inside * (0.55 - 1.4 * rows * line);
};

// The snowy mountains that you see in the glass of the goggles
const goggleView = (colours) => ({ draw: (g, w, h) => drawGoggleView(g, w, h, colours), size: [1024, 512], front: true, low: 24.2, wide: 25.6, tall: 12.8, rim: 0.7 });

const CLOTHES = [
  { id: "pants-jeans", slot: "pants", name: "Skinny jeans", price: 0, make: "skinny", pattern: "denim", color: "#3d5f8f", A: "#7c9fc9", B: "#2b466f", C: "#d9a45c" },
  { id: "pants-mauve", slot: "pants", name: "Mauve cargos", price: 180, make: "cargo", color: "#96797f", dark: "#78606a" },
  { id: "pants-storm", slot: "pants", name: "Storm track pants", price: 270, make: "track", pattern: "sideStripe", color: "#77797c", A: "#232428", B: "#f4f4f2", C: "#606266" },
  { id: "pants-moss", slot: "pants", name: "Moss two-tones", price: 270, make: "track", cut: "barrel", pattern: "halfAndHalf", color: "#a9bd6e", A: "#574d38", B: "#403826", C: "#95a95d" },
  { id: "pants-blue", slot: "pants", name: "Blue track pants", price: 360, make: "track", cut: "barrel", pattern: "sweep", color: "#1f46ad", A: "#1b1c22", B: "#f4f6fb", C: "#1a3b93" },
  { id: "pants-desert", slot: "pants", name: "Desert parachutes", price: 360, make: "balloon", pattern: "desert", color: "#eadfcd", A: "#94694c", B: "#e8977b", C: "#4a372b" },
  { id: "pants-green", slot: "pants", name: "Sage parachutes", price: 300, make: "balloon", pattern: "parachute", color: "#94a682", A: "#74876a", B: "#4d5a45", C: "#859874" },
  { id: "pants-navy", slot: "pants", name: "Navy flares", price: 300, make: "flare", pattern: "oneStripe", color: "#34476b", A: "#f1ede2", B: "#7fb4e6", C: "#24334f", only: "girl" },
  { id: "pants-stone", slot: "pants", name: "Stone trail pants", price: 300, make: "track", pattern: "trail", color: "#c9c0b2", A: "#8f877b", B: "#b8afa2", C: "#26262a" },
  { id: "pants-leopard", slot: "pants", name: "Leopard skate pants", price: 16, gems: true, make: "skate", cut: "skate", pattern: "leopard", color: "#935528", A: "#17120f", B: "#4e301b", C: "#0d0a08" },
  { id: "pants-camo", slot: "pants", name: "Camo cargos", price: 10, gems: true, make: "skate", sag: true, cut: "barrel", pattern: "camo", color: "#938676", A: "#5c5a60", B: "#28262a", C: "#1b1a1c", print: { draw: (g, w, h) => drawThighWords(g, w, h), size: [1024, 1024], front: true, low: -72, wide: 44 } },
  { id: "pants-snow-plum", slot: "pants", name: "Plum snow pants", price: 6, gems: true, make: "snow", cut: "skate", pattern: "snowPlum", color: "#7a2459", A: "#4a1236", B: "#eef1f2", C: "#2bb9d8", print: { draw: (g, w, h) => drawFlames(g, w, h), leg: 1, turn: 1.35, low: -109, wide: 34 } },
  { id: "pants-snow-sage", slot: "pants", name: "Sage snow pants", price: 6, gems: true, make: "snow", cut: "balloon", pattern: "snowSage", color: "#a3a688", A: "#6f735a", B: "#3d3f3e", C: "#1f2121", print: { draw: (g, w, h) => drawChillGurth(g, w, h), leg: -1, turn: 1.3, low: -92, wide: 20 } },
  { id: "pants-snow-teal", slot: "pants", name: "Teal snow pants", price: 6, gems: true, make: "snow", cut: "snow", pattern: "snowTeal", color: "#2f8fa3", A: "#1b5f70", B: "#174f5d", C: "#dfe9ea" },
  { id: "shorts-violet", slot: "pants", name: "Violet shorts", price: 210, make: "shorts", hem: -61, pattern: "zigzagBelt", color: "#41429a", A: "#1d1a20", B: "#2f3078", C: "#a58a63" },
  { id: "shorts-plum", slot: "pants", name: "Plum curve shorts", price: 270, make: "shorts", hem: -72, pattern: "curves", color: "#42262b", A: "#7d86ab", B: "#69696d", C: "#4c2329" },
  { id: "shorts-colour", slot: "pants", name: "Two-colour shorts", price: 4, gems: true, make: "shorts", hem: -68, pattern: "twoColour", color: "#b03a24", A: "#8ba9c6", B: "#b79f7d", C: "#1c1c20" },
  { id: "top-tank", slot: "top", name: "White tank top", price: 0, make: "tank", color: "#fbfaf6" },
  { id: "top-none", slot: "top", name: "Shirtless", price: 0, make: "none", only: "boy" },
  { id: "top-white", slot: "top", name: "White tee", price: 120, make: "tee", color: "#fbfaf5", trim: "#ece9e0" },
  { id: "top-keep", slot: "top", name: "Keep climbing tee", price: 240, make: "tee", color: "#dd9a3a", trim: "#cd8a2c", back: true, print: { draw: drawKeepClimbing } },
  { id: "top-blue", slot: "top", name: "Cobalt tee", price: 180, make: "fitted", color: "#1f62d6" },
  { id: "top-sun", slot: "top", name: "Sunny strap top", price: 210, make: "strappy", color: "#ffb21f", trim: "#f09a10", only: "girl", back: true },
  { id: "top-mustard", slot: "top", name: "Mustard tank", price: 150, make: "tank", color: "#a67f1c", trim: "#8a6614", only: "girl" },
  { id: "top-bosses", slot: "top", name: "Gurth Bosses tee", price: 240, make: "tee", color: "#fbfaf5", trim: "#ece9e0", print: { draw: drawGurthBosses, front: true } },
  { id: "top-greens", slot: "top", name: "Two-green tee", price: 210, make: "panelTee", pattern: "twoGreens", color: "#7f8a1c", A: "#bcc277", B: "#d3d79a", C: "#6c7517" },
  { id: "top-mountain", slot: "top", name: "Mountain tee", price: 300, make: "slimTee", color: "#cfcabb", trim: "#c4bfaf", print: { draw: (g, w, h) => drawMountains(g, w, h), size: [2048, 512], around: true } },
  { id: "top-murphy", slot: "top", name: "Gurthy Murphy top", price: 20, gems: true, make: "longTop", back: true, pattern: "yoke", color: "#6c9a37", A: "#3c4048", B: "#dfe6c6", C: "#5f8a2e", print: [{ draw: (g, size) => drawVizsla(g, size), size: [1024, 1024], low: -35, wide: 18 }, { draw: (g, size) => drawGurthyMurphy(g, size), size: [1024, 1024], low: -24, wide: 24, front: true }] },
  // Its id is from the words it had first. It stays, so that everyone who bought the top keeps it.
  { id: "top-chinese", slot: "top", name: "Climbing time top", price: 10, gems: true, make: "extraLongTop", pattern: "washed", color: "#e2625e", A: "#d4524f", B: "#ad3d3d", print: { draw: (g, w) => drawClimbingTime(g, w), size: [1152, 712], front: true, low: -18.25, wide: 27, tall: 16.69 } },
  { id: "top-zip", slot: "top", name: "Forest zip top", price: 240, make: "zipTop", pattern: "zipTop", color: "#3b4238", A: "#f0efe4", B: "#f0b23c", C: "#8d949b", only: "girl" },
  { id: "top-lime", slot: "top", name: "Lime wrap top", price: 6, gems: true, make: "wrapTop", pattern: "wrapTop", color: "#8bab24", A: "#6f8c18", B: "#f1f3ea", C: "#2f5a3a", only: "girl" },
  { id: "top-pink", slot: "top", name: "Pink racer tank", price: 4, gems: true, make: "racer", pattern: "racerPlain", color: "#f3b3ba", A: "#4d1f2a", B: "#e79fa8", C: "#4d1f2a", only: "girl" },
  { id: "top-night", slot: "top", name: "Midnight racer tank", price: 6, gems: true, make: "racer", neck: "V", pattern: "racerPanels", color: "#1c2233", A: "#6fa583", B: "#eef2e4", C: "#2b3349", only: "girl" },
  { id: "top-hoodie", slot: "top", name: "Blue button hoodie", price: 6, gems: true, make: "hoodie", pattern: "henley", color: "#1d50b8", A: "#163f97", B: "#d9dce0", C: "#12347e" },
  { id: "top-fleece", slot: "top", name: "Plum patagurth fleece", price: 8, gems: true, make: "fleece", pattern: "snapFleece", color: "#7c2c55", A: "#432038", B: "#c274b0", C: "#2c141f" },
  { id: "top-ridge", slot: "top", name: "Blue ridge jacket", price: 8, gems: true, make: "jacket", hood: true, pattern: "ridge", color: "#7e97c2", A: "#4d679f", B: "#232833", C: "#a9b9d8" },
  { id: "top-bark", slot: "top", name: "Brown storm jacket", price: 8, gems: true, make: "jacket", pattern: "storm", color: "#483a32", A: "#271e19", B: "#53443a", C: "#15110f" },
  { id: "top-snow-pink", slot: "top", name: "Hot pink snow jacket", price: 8, gems: true, make: "jacket", hood: true, pattern: "snowPink", color: "#e0127f", A: "#a30a5c", B: "#17151a", C: "#f03a98" },
  { id: "top-snow-olive", slot: "top", name: "Olive snow jacket", price: 8, gems: true, make: "jacket", hood: true, pattern: "snowOlive", color: "#4f4e40", A: "#2f2f27", B: "#e79aae", C: "#1a1a18", print: { draw: (g, w, h) => drawSmallGurth(g, w, h), size: [1024, 1024], front: true, low: -28 } },
  { id: "top-snow-camo", slot: "top", name: "Camo snow puffer", price: 10, gems: true, make: "puffer", hood: true, pattern: "snowCamo", color: "#4c5a35", A: "#252b1f", B: "#7d7a52", C: "#5d4430" },
  { id: "hat-none", slot: "hat", name: "No hat", price: 0, make: "none" },
  { id: "hat-beanie", slot: "hat", name: "Orange beanie", price: 270, make: "foldedBeanie", color: "#e9743a", above: true },
  { id: "hat-teal", slot: "hat", name: "Teal beanie", price: 270, make: "foldedBeanie", color: "#2c8d8a", above: true },
  { id: "hat-cap", slot: "hat", name: "Climbing cap", price: 390, make: "cap", top: "#7d9b9a", sides: "#c0bdb4", front: "#77736a", brim: "#1f4644", strap: "#1b1c1d", letters: "#23282a" },
  { id: "hat-dragon", slot: "hat", name: "Dragon beanie", price: 6, gems: true, make: "beanie", knit: "dragon", color: "#8d8f84", ink: "#e2ddd0" },
  { id: "hat-fern", slot: "hat", name: "Fern beanie", price: 6, gems: true, make: "beanie", knit: "fern", color: "#8c1f2e", ink: "#f08c98" },
  { id: "hat-star", slot: "hat", name: "Star beanie", price: 6, gems: true, make: "beanie", knit: "star", color: "#a8323a", ink: "#dcbf9c" },
  { id: "hat-pato-lime", slot: "hat", name: "Lime patagurth beanie", price: 8, gems: true, make: "beanie", knit: "word", color: "#bcc038", ink: "#24292b", cuff: "#24292b", band: 0.9, darts: true },
  { id: "hat-pato-pink", slot: "hat", name: "Pink patagurth beanie", price: 8, gems: true, make: "beanie", knit: "word", color: "#f08bb6", ink: "#33232d", cuff: "#33232d", band: 0.9, darts: true },
  { id: "hat-sand", slot: "hat", name: "Sand bucket hat", price: 360, make: "bucket", fit: true, color: "#bba98c", dark: "#7a6950", light: "#ddceb1", band: "#46505b", cord: "#4b3c2a", brim: [1.2, 0.8, 2.4], wide: 4.8, wave: 0.4 },
  { id: "hat-blue", slot: "hat", name: "Blue bucket hat", price: 360, make: "bucket", fit: true, color: "#2f62c2", dark: "#1b3f8c", light: "#6f9ae6", cord: "#2450a8", brim: [1.2, 4.6, 4.2], wide: 4.3, wave: 0.4, soft: 1 },
  { id: "hat-fur", slot: "hat", name: "Fur hat", price: 12, gems: true, make: "fur" },
  { id: "hat-frog", slot: "hat", name: "Frog hat", price: 10, gems: true, make: "frog", fit: true, color: "#43c421", dark: "#2f9c17" },
  { id: "hat-flower", slot: "hat", name: "Hibiscus flower", price: 6, gems: true, make: "flower" },
  // Snow boots, see boots.js. They are worn over the climbing shoes
  { id: "boots-none", slot: "boots", name: "No boots", price: 0, make: "none" },
  { id: "boots-gurtiva-black", slot: "boots", name: "Black La Gurtiva snow boots", price: 300, make: "boots", kind: "gurtiva", accent: "#3d3e44", letters: "#eceef1" },
  { id: "boots-gurtiva-grey", slot: "boots", name: "Light grey La Gurtiva snow boots", price: 300, make: "boots", kind: "gurtiva", accent: "#7f8288", letters: "#0b0b0d", cloth: "#93969b", rubber: "#7f8288", band: "#888b91", seams: "#1a1a1d" },
  { id: "boots-gurtiva-blue", slot: "boots", name: "Light blue La Gurtiva snow boots", price: 300, make: "boots", kind: "gurtiva", accent: "#8fd0f2", letters: "#a5dbf6" },
  { id: "boots-gurtiva-pink", slot: "boots", name: "Pink La Gurtiva snow boots", price: 300, make: "boots", kind: "gurtiva", accent: "#ff7dbb", letters: "#ff8cc3" },

  { id: "eyes-none", slot: "eyes", name: "No glasses", price: 0, make: "none" },
  { id: "eyes-amber", slot: "eyes", name: "Amber shades", price: 330, make: "shades", tall: 2.75, pattern: "slimLens", color: "#2a1a14", A: "#5a2a10", B: "#d98a35", C: "#ffd9a0" },
  { id: "eyes-silver", slot: "eyes", name: "Silver shades", price: 330, make: "shades", tall: 3.35, pattern: "wideLens", color: "#c3c9d2", A: "#1c2129", B: "#566070", C: "#c4d2e2" },
  { id: "eyes-sunset", slot: "eyes", name: "Sunset shield", price: 6, gems: true, make: "shield", pattern: "shield", color: "#a7adb5", A: "#ef9a2e", B: "#ffd27a", C: "#17181b" },
  { id: "eyes-cola", slot: "eyes", name: "Cola wraps", price: 6, gems: true, make: "wrap", pattern: "wrap", color: "#5f2913", A: "#24130d", B: "#5b3423", C: "#b98a6a" },
  { id: "eyes-alien", slot: "eyes", name: "Alien shades", price: 10, gems: true, make: "alien", pattern: "alien", color: "#3fe02a", A: "#2b2fb0", B: "#4a2a5c", C: "#39607a" },
  { id: "eyes-purple", slot: "eyes", name: "Purple wraps", price: 6, gems: true, make: "oval", pattern: "oval", color: "#3b0f63", A: "#8a3fae", B: "#b06acb", C: "#17131b" },
  { id: "eyes-goggles-pink", slot: "eyes", name: "Pink Gurthley goggles", price: 6, gems: true, make: "goggles", pattern: "goggles", color: "#202327", A: "#e9ecf0", B: "#aab0ba", C: "#d3d7de", print: goggleView({ high: "#9fb0a8", sun: "#f6dfa6", low: "#dc8fc4", snow: "#c873b4", rock: "#6d4a45", word: "GURTHLEY" }) },
  { id: "eyes-goggles-blue", slot: "eyes", name: "Blue mirror goggles", price: 6, gems: true, make: "goggles", pattern: "goggles", color: "#35b6c4", A: "#f3f6f8", B: "#3b2f86", C: "#35b6c4", print: goggleView({ high: "#0a5fc4", sun: "#e6fbff", low: "#2fb4f2", snow: "#1690dd", rock: "#07447f" }) },
  { id: "eyes-goggles-silver", slot: "eyes", name: "Silver mirror goggles", price: 6, gems: true, make: "goggles", pattern: "goggles", color: "#17181a", A: "#2c2e31", B: "#0f1011", C: "#1c1d20", print: goggleView({ high: "#23435f", sun: "#ffffff", low: "#a9bccb", snow: "#c9ced4", rock: "#33475a" }) },
  { id: "eyes-leather", slot: "eyes", name: "Leather head goggles", price: 8, gems: true, make: "headGoggles", color: "#5a3a26", strap: "#3a261a", high: 0.64 },
  { id: "eyes-wire", slot: "eyes", name: "Pink wire shades", price: 6, gems: true, make: "wire", pattern: "wire", color: "#a3a8b0", A: "#eeaab8", B: "#41695c", C: "#d8324f" },
];
const canWear = (item, who) => !item.only || item.only === who;
const clothesById = (id) => CLOTHES.find((c) => c.id === id) || KITS.find((c) => c.id === id);   // KITS are in characters.js

// ---------- Hair and skin ----------
// These can be chosen for free. Hair is painted in light and dark strands, and the hair colour is laid over that.

const SKINS = ["#f4d3ba", "#e8b993", "#d8a07c", "#b67c55", "#8a5838", "#5d3a26", "#3a2117"];
// Saves and friends know a colour by its number, so a new one goes at the end.
const HAIR_COLOURS = ["#241c1b", "#43291b", "#6a4327", "#a8713c", "#dcb469", "#b4502a", "#bfc0c6", "#e0699d", "#3f72c9",
  "#c4161c", "#f0640f", "#f8cf12", "#f4f1ea", "#8fce1c", "#23893c", "#14b3b0", "#7a35c2", "#f0218f", "rainbow"];
const HAIR_COLOUR_NAMES = ["Black", "Dark brown", "Brown", "Light brown", "Blonde", "Ginger", "Silver", "Pink", "Blue",
  "Red", "Orange", "Yellow", "White", "Lime", "Green", "Turquoise", "Purple", "Hot pink", "Rainbow"];
const RAINBOW = ["#f01f26", "#ff7a12", "#ffdb1f", "#2fbf45", "#1f86ff", "#8a35e8"];

// The styles are made of strands (hair-data.js), except "bald", which is no hair at all.
// "tails" are the parts that swing: "one" down the middle of the back, "two" beside each other, or "high" on the sides.
// "room" is how far their middle stays from the back. "knot" is hair that is tied at the back. "round" hair is wide all around the head. "dull" hair does not shine.
const HAIRS = [
  { id: "braids", name: "Braids", tails: "two", room: 3.5 },
  { id: "braid", name: "Single braid", tails: "one", room: 4.3 },
  { id: "ponytail", name: "Ponytail", tails: "one", room: -2, knot: true },
  { id: "pigtails", name: "Pigtails", tails: "high", room: -2 },
  { id: "waves", name: "Long waves" },
  { id: "curtains", name: "Curtains" },
  { id: "curls", name: "Short curly" },
  { id: "cornrows", name: "Cornrows" },
  { id: "afro", name: "Afro", round: true },
  { id: "bun", name: "Bun", knot: true },
  { id: "buzz", name: "Buzz cut", dull: true },
  { id: "bald", name: "Bald" },
  { id: "lowpony", name: "Low ponytail", tails: "one", room: 2.6, character: true },   // only for characters
  { id: "mop", name: "Mop", dull: true, character: true },
  { id: "alexchop", name: "Choppy", character: true },
];
// Under a hat, hair lies flat against the head. Below the edge of the hat it comes out again, little by little.
// A bun or a ponytail ("knot") sticks out at the back, under the edge.
// A "round" style bulges out right under the edge, and keeps some of its bumps.
// The frog hood covers the ears and the back of the head too. The flower covers nothing.
const coversHair = (hat) => hat !== "none" && hat !== "flower";
const brimAt = (hat, z) => (hat === "cap" ? capEdge(z) : hat === "frog" ? mix(37, 19, smooth((z + 9.5) / 6)) : hatEdge(z) - (hat === "bucket" ? 2.4 : 0));
const underHat = (hat, knot, round) => (x, y, z) => {
  const below = (hat === "frog" || (hat === "fur" && Math.abs(z) < 8) ? 21 : brimAt(hat, z) + (hat === "cap" ? -0.2 : 0.4)) - y, back = knot && hat !== "cap" ? smooth((z - 8) / 3) : 0;
  const out = Math.hypot(x, (y - 33.2) / 1.09, z - 1.2) - (hat === "cap" ? 11.4 : 11);
  if (round && below > 0) return (out - 2.6 * Math.sqrt(1 - (1 - Math.min(below / 3.5, 1)) ** 2)) * mix(1, 0.6, smooth(below / 4));
  return out - Math.max(0, below + back * 3) * (1.1 + back * 3);
};

// Climbing shoes. Pair 0 is barefoot, and the first upgrade in the shop gets pair 1 (see shoePair in save.js). To add a better
// pair, add a picture to SHOE_PICTURES and a price to stepPrices in settings.js. The last two are not for sale: Nish and Jay wear them.
//
// Shoes are drawn from the side like a picture, with the toe on the right. The drawing is put on both
// sides of the shoe. The heel is at 15 across, the toe at 850, the sole at 410 down and the ankle at 100.
function shoeKit(g) {
  const area = (colour, ...p) => { g.fillStyle = colour; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  const stroke = (colour, wide, ...p) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  return { area, stroke };
}
// Pairs with a shape and material of their own, by number: they give [left, right], each with laces. See alex.js
const OWN_SHOES = {};
const SHOE_PICTURES = [
  // Blue, white and sand: knitted, with straps that cross and rubber around the toe
  (g, name) => {
    const { area, stroke } = shoeKit(g), blue = "#234f8c", navy = "#1a2c54", sand = "#d9cabb", white = "#f3f1ea", black = "#29292c";
    area("#3f74b8", -60, -160, 920, -160, 920, 510, -60, 510);
    for (let y = -20; y < 290; y += 9) for (let x = (y % 2) * 6; x < 880; x += 13) stroke((x * 7 + y * 13) % 5 < 2 ? "#a9c4e4" : "#2f5f9f", 3, x, y, x + 6, y + 4);
    area(navy, -60, -160, 340, -160, 340, 150, 180, 128, 60, 100, -60, 90);   // the edge you put your foot in
    area(navy, 335, -160, 700, -160, 640, 176, 520, 200, 385, 178, 335, 120);
    area(sand, 372, -160, 640, -160, 596, 160, 515, 174, 402, 156);
    for (let y = -20; y < 170; y += 10) g.setLineDash([3, 6]), stroke("#b9a793", 3, 392, y, 590, y);
    g.setLineDash([]);
    for (const [x1, y1, x2, y2] of SHOE_STRAPS[0]) {
      stroke(navy, 40, x1, y1, x2, y2);
      stroke(blue, 34, x1, y1, x2, y2);
      g.setLineDash([11, 9]);
      stroke(white, 4, x1, y1, x2, y2);
      g.setLineDash([]);
    }
    area(white, 256, 204, 306, 204, 326, 300, 262, 300);
    area(white, 474, 204, 518, 204, 522, 300, 472, 300);
    area(black, -60, 150, 74, 160, 145, 218, 122, 284, 178, 262, 226, 330, 250, 300, 290, 274, 700, 270, 760, 246, 800, 190, 920, 190, 920, 510, -60, 510);   // rubber
    stroke("#46464b", 3, 74, 168, 137, 220, 112, 296, 174, 272, 222, 342, 214, 372);
    name(470, 322, 0, 44, white, 300);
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
  // Nish's: black with a grey heel, a purple strap, and loops in green and purple. "inner" is the side of the other foot
  (g, name, inner) => {
    const { area, stroke } = shoeKit(g), black = "#1b1b1d", rubber = "#262629", line = "#0b0b0c", grey = "#a6a7aa", purple = "#8a5cd0", green = "#2b9482";
    const bolt = (x, y, size, colour) => area(colour, ...[[2, -10], [-6, 2], [-1, 2], [-3, 10], [6, -3], [1, -3]].flatMap(([a, b]) => [x + a * size, y + b * size]));
    area(black, -60, -160, 920, -160, 920, 510, -60, 510);
    // Stitches in the soft part around the ankle
    g.setLineDash([8, 6]);
    stroke("#55555a", 3, 212, 196, 262, 150, 300, 92, 372, 70);
    g.setLineDash([]);
    // Rubber over the toes and along the sole, full of small dots
    area(rubber, 480, 90, 520, 60, 600, -160, 920, -160, 920, 510, 270, 510, 335, 312, 442, 306, 640, 304, 676, 290, 640, 254, 560, 216, 510, 200, 488, 160);
    g.fillStyle = "#3d3d42";
    for (let y = -60; y < 400; y += 11) for (let x = 340 + (y % 2 ? 5 : 0); x < 860; x += 11) {
      if (y > 322 || x > 690 || (x > 540 && y < 204)) g.fillRect(x, y, 5, 5);
    }
    stroke(line, 7, 335, 312, 442, 306, 640, 304, 676, 290, 640, 254, 560, 216, 510, 200, 488, 160, 480, 90, 520, 60);
    for (let i = 0; i < 6; i++) { stroke(line, 7, 566 + i * 32, 92 + i * 17, 590 + i * 32, 134 + i * 15); stroke("#55555b", 3, 571 + i * 32, 90 + i * 17, 595 + i * 32, 132 + i * 15); }
    // The grey heel, held by rubber
    area(grey, 52, 60, 118, 108, 164, 171, 215, 226, 442, 304, 335, 312, 254, 395, 156, 340, 92, 240, 62, 180);
    stroke("#7a7b7e", 3, 176, 192, 220, 236, 436, 308);
    area(rubber, -60, 170, 62, 180, 92, 230, 156, 335, 254, 390, 285, 510, -60, 510);
    stroke(line, 9, 58, 176, 34, 250, 52, 326, 92, 318, 156, 340);
    for (let i = 0; i < 5; i++) stroke("#404045", 4, 10 + i * 6, 350 + i * 13, 90, 340 + i * 13, 220, 372 + i * 10);
    bolt(172, 268, 4.2, green);
    // The black flap under the strap, with a green edge
    stroke(green, 9, 446, 150, 398, 226, 406, 252, 500, 274);
    area("#202023", 462, 100, 506, 104, 516, 200, 560, 226, 508, 268, 414, 246, 404, 226);
    g.setLineDash([7, 6]);
    stroke("#4a4a4f", 3, 464, 114, 416, 224, 422, 238, 504, 258);
    g.setLineDash([]);
    g.fillStyle = green;
    g.beginPath(); g.arc(462, 208, 18, 0, 7); g.fill();
    bolt(462, 208, 1.3, "#f3f1ea");
    // The strap goes over the foot
    area(purple, 392, -60, 520, -60, 462, 92, 372, 250, 350, 256, 284, 234, 278, 218);
    g.setLineDash([9, 6]);
    stroke("#d9c8f5", 3, 398, 0, 290, 218, 294, 226, 350, 246, 364, 240, 452, 88, 478, 30);
    g.setLineDash([]);
    name(371, 134, -1.07, 34, "#f3f1ea", 190);
    // The loops: one of each colour at the heel, and a green one on the tongue
    area(inner ? purple : green, -60, -160, 118, -160, 118, 60, 92, 98, -60, 98);
    stroke(inner ? "#6f46b0" : "#227566", 4, -40, 62, 110, 62);
    area(green, 290, -160, 392, -160, 392, 0, 378, 34, 290, 34);
  },
  // Jay's football boots: red, with a long gold lightning. The laces, the tongue and the studs are in FOOTBALL
  (g) => {
    const { area, stroke } = shoeKit(g), red = "#e2313a", deep = "#c4242e", black = "#17120f";
    area(red, -60, -160, 920, -160, 920, 510, -60, 510);
    // A fine knit, that you only see from close by
    for (let y = -150, row = 0; y < 372; y += 8, row++) for (let x = -56 + (row % 2) * 5; x < 920; x += 10) stroke(row % 3 ? "#e63d44" : "#d82c35", 2, x, y, x + 5, y + 1);
    // Small holes at the heel, and the seam where the heel ends
    g.fillStyle = deep;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5 - (y > 2); x++) { g.beginPath(); g.arc(52 + x * 20 + y * 5, 170 + y * 20, 2.6, 0, 7); g.fill(); }
    stroke(deep, 3, 214, 96, 186, 160, 172, 330);
    // The lightning, gold with a black edge
    const bolt = [770, 262, 530, 222, 560, 254, 212, 200, 604, 298, 574, 266], ring = [...bolt, bolt[0], bolt[1], bolt[2], bolt[3]];
    g.lineJoin = "miter";
    stroke(black, 15, ...ring);
    area(black, ...bolt);
    const gold = g.createLinearGradient(240, 0, 800, 0);
    gold.addColorStop(0, "#a8743f"); gold.addColorStop(0.45, "#e9c08a"); gold.addColorStop(0.7, "#c48f58"); gold.addColorStop(1, "#dcb07a");
    area(gold, ...bolt);
    g.lineJoin = "round";
    // The shiny plate under the boot
    const plate = [-60, 318, 60, 322, 190, 334, 330, 322, 450, 316, 580, 334, 720, 332, 920, 292];
    area("#b91f2a", ...plate, 920, 510, -60, 510);
    stroke("#8f1720", 4, ...plate);
    stroke("#dd5a5f", 3, ...plate.map((v, k) => (k % 2 ? v + 9 : v)));
  },
];
// Loops to pull a shoe on: how far across, how wide, how high and how far back the middle is, and how high and deep it is.
// A shoe has one at the heel, but Nish's have two there, and one on the tongue
const SHOE_LOOPS = { 6: [], 5: [[1.75, 1, 3.8, 6.4, 2.8, 0.85], [-1.25, 1, 3.8, 6.4, 2.8, 0.85], [0.2, 0.9, 4.7, -3.1, 1.8, 0.75]] };
// Football boots: where the studs are under the sole (across, back, size), and the laces, that cross over the tongue
const FOOTBALL = {
  pair: 6,
  // Narrower than a climbing shoe, with a slim round toe
  edge: [
    [0.3, 6.7], [2.3, 6.1], [3.6, 4.2], [3.9, 1.2], [3.8, -2.4], [4.2, -6.4], [4.6, -9.8], [4.3, -12.8], [3.1, -15.5], [1.2, -17.5],
    [-0.9, -18.1], [-2.7, -17.1], [-3.8, -14.8], [-4.1, -12], [-3.7, -9], [-3.1, -5.8], [-3, -2.6], [-3.2, 1], [-3, 4], [-1.7, 6.1],
  ],
  studs: [[-2.4, -14.6, 0.9], [2.6, -14.4, 0.9], [-2.9, -10.6, 1], [3.5, -10.4, 1], [0.4, -12.4, 0.7], [3.2, -6.4, 1], [-2, 1.2, 1.05], [2.7, 1.2, 1.05], [-1.2, 4.6, 0.95], [1.9, 4.6, 0.95]],
  laces: { from: -5.1, apart: 1.3, count: 6, middle: 0.4, wide: 2.35, less: 0.19 },
};
// Each lace crosses to the other side. The last ones, closer to the toe, are shorter
const FOOTBALL_LACES = Array.from({ length: FOOTBALL.laces.count }, (_, i) => {
  const { from, apart, middle, wide, less } = FOOTBALL.laces, w = wide - less * i, z = from - i * apart;
  return [-1, 1].map((s) => [middle - s * w, z, 2 * s * w - s * less, -apart]);
}).flat();
// How far a spot on top of the boot is from the closest lace, seen from above
const laceDistance = (x, z) => Math.min(...FOOTBALL_LACES.map(([ax, az, bx, bz]) => {
  const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
  return Math.hypot(x - ax - bx * t, z - az - bz * t);
}));
const footballCode = () => {
  const { from, apart, count, middle } = FOOTBALL.laces;
  return `
      if (vRest.y < -5.85) diffuseColor.rgb = mix(vec3(0.494, 0.010, 0.019), vec3(0.068, 0.019, 0.022), smoothstep(-6.2, -6.3, vRest.y));   // the studs, with dark tips
      float onTop = vRest.y - 6.5 - 0.66 * vRest.z, over = abs(vRest.x - ${middle.toFixed(2)});
      if (onTop > -3.4 && vRest.z < -3.3 && vRest.z > ${(from - apart * count - 0.7).toFixed(2)}) {
        // The tongue between the two sides, that come closer together at the toe
        float gap = 1.25 + 0.05 * (vRest.z + 4.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.680, 0.021, 0.033), 1.0 - smoothstep(gap - 0.08, gap, over));
        diffuseColor.rgb *= 1.0 - 0.4 * exp(-pow((over - gap) / 0.08, 2.0));
        float lace = 9.0;
        ${FOOTBALL_LACES.map(([ax, az, bx, bz]) => `{ vec2 q = vRest.xz - vec2(${ax.toFixed(3)}, ${az.toFixed(3)}), b = vec2(${bx.toFixed(3)}, ${bz.toFixed(3)}); lace = min(lace, length(q - b * clamp(dot(q, b) / dot(b, b), 0.0, 1.0))); }`).join("\n        ")}
        diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.6, 1.0, smoothstep(0.18, 0.42, lace)), vec3(0.80, 0.036, 0.034), 1.0 - smoothstep(0.17, 0.21, lace));
      }`;
};
// Where a spot on a shoe is in its picture
const onShoePicture = (y, z) => [15 + (6.8 - z) * 34, 410 - (y + 6.8) * 37];
// Straps that lie on top of the shoe, for each pair: lines in its picture
const SHOE_STRAPS = [[[80, 135, 270, 196], [282, 214, 446, 60], [495, 214, 470, 60]], [], [], [], [[425, 20, 322, 214]]];
const SHOE_WIDE = 960, SHOE_TALL = 670;
function shoeMaterial(draw, code = "") {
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
        g.fillText("GURTH BOSS", 0, 0, long);
        g.restore();
      }, s === 1);
      g.restore();
    }
  }));
  m.customProgramCacheKey = () => "shoe" + code;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.picture = { value: picture };
    shader.vertexShader = ("varying vec3 vRest;\n" + shader.vertexShader).replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = ("varying vec3 vRest; uniform sampler2D picture;\n" + shader.fragmentShader).replace("#include <color_fragment>", `
      vec2 onShoe = clamp(vec2((65.0 + (6.8 - vRest.z) * 34.0) / ${SHOE_WIDE}.0, 1.0 - (570.0 - (vRest.y + 6.8) * 37.0) / ${SHOE_TALL}.0), 0.003, 0.997);
      if (vRest.x < 0.0) onShoe.x = 2.0 - onShoe.x;
      onShoe.x *= 0.5;
      float blur = log2(max(length(fwidth(vRest)) * 30.0, 1.0));
      diffuseColor.rgb = vRest.y < -6.25 ? vec3(0.02) : textureLod(picture, onShoe, blur).rgb;${code}`);
  };
  return m;
}
// The shape of the right shoe. The left one is its mirror image. Across is x (the little toe is above 0),
// height is y, and z runs from the heel (above 0) to the toe. The ankle is at 0, 0, 0.
const SHOE_SOLE = [   // the edge of the sole seen from above: wide at the toes, with a blunt end at the big toe
  [0.4, 6.9], [2.9, 6], [4.5, 3.6], [4.9, 0.6], [4.8, -3], [5, -6.6], [5.5, -9.8], [5.2, -12.6], [4, -15.2], [1.7, -17.1],
  [-1, -17.9], [-3.2, -17.3], [-4.5, -15.4], [-4.8, -12.6], [-4.3, -9.4], [-3.7, -6], [-3.6, -2.8], [-3.9, 0.6], [-3.6, 3.6], [-2.1, 6],
];
const edgeLine = (list) => new THREE.CatmullRomCurve3(list.map(([x, z]) => new THREE.Vector3(x, 0, z)), true).getPoints(60);
const soleEdge = edgeLine(SHOE_SOLE), bootEdge = edgeLine(FOOTBALL.edge);
function soleDistance(x, z, edge = soleEdge) {
  let near = 1e9, inside = false;
  for (let i = 1; i < edge.length; i++) {
    const a = edge[i - 1], b = edge[i], bx = b.x - a.x, bz = b.z - a.z;
    const t = clamp(((x - a.x) * bx + (z - a.z) * bz) / (bx * bx + bz * bz), 0, 1);
    near = Math.min(near, (x - a.x - bx * t) ** 2 + (z - a.z - bz * t) ** 2);
    if (a.z > z !== b.z > z && x < a.x + ((z - a.z) / bz) * bx) inside = !inside;
  }
  return inside ? -Math.sqrt(near) : Math.sqrt(near);
}
// A smooth line through heights: [z, height], from the heel to the toe
const heights = (...list) => (z) => {
  let i = 1;
  while (i < list.length - 1 && z < list[i][0]) i++;
  const [z1, h1] = list[i - 1], [z2, h2] = list[i];
  return mix(h1, h2, smooth(clamp((z - z1) / (z2 - z1), 0, 1)));
};
const shoeTop = heights([-2, 4.6], [-6, 2.4], [-10.6, -0.2], [-15.4, -2], [-18, -2.6]);
const shoeCollar = heights([6.4, 2], [1.6, 0.8], [-2.6, 3.4], [-6, 5]);
const flatSole = heights([4, -6.8], [-3, -6.45], [-9.5, -6.8], [-18, -6.6]), archedSole = heights([4, -6.6], [-3, -5.5], [-11, -6.5], [-18, -7]), studSole = heights([4, -5.75], [-2.5, -5], [-9.5, -5.75], [-18, -4.7]);
const bootTop = heights([-1, 10], [-4.4, 4.6], [-7.4, 1.7], [-10.6, -0.3], [-14, -1.7], [-18, -2.5]), bootCollar = heights([6.6, 3.9], [4.8, 3], [1.4, 1.5], [-1.8, 2.2], [-5, 4.5], [-7, 4.7]);
// Two sides of a shape that meet in a round edge
const roundEdge = (a, b, r) => Math.min(Math.max(a + r, b + r), 0) + Math.hypot(Math.max(a + r, 0), Math.max(b + r, 0)) - r;
const shoeShape = (level) => {
  const football = level === FOOTBALL.pair, sole = football ? studSole : level > 2 ? archedSole : flatSole, straps = SHOE_STRAPS[level - 1] || [], wide = level === 5 ? 48 : 12;   // the best pairs are arched
  const upper = (x, y, z) => {
    const low = sole(z), up = y - low, rubber = 0.22 * (1 - smooth((up - 0.75) / 0.3));   // the sole sticks out a little
    const side = soleDistance(x, z) + 0.35 + 0.012 * Math.max(up - 2.5, 0) ** 2 + 0.25 * (1 - smooth(up / 1.6)) - rubber;
    const roof = y - shoeTop(z) + 0.05 * (x - 0.4) ** 2;
    return softMax(softMax(roundEdge(side, roof, 3), low - y, 0.9), y - shoeCollar(z), 0.6);
  };
  // The boot: close around the foot, with a heel that curves in at the top, and a plate that sticks out a little
  const boot = (x, y, z) => {
    const low = sole(z), up = y - low, back = smooth(z / 5) * (0.05 * Math.max(up - 3.2, 0) ** 2 + 0.05 * Math.max(2 - up, 0) ** 2);
    const side = soleDistance(x, z + back, bootEdge) + 0.3 + 0.014 * Math.max(up - 2, 0) ** 2 - 0.2 * (1 - smooth((up - 0.95) / 0.25));
    const roof = y - bootTop(z) + 0.085 * (x - 0.4) ** 2;
    return softMax(softMax(roundEdge(side, roof, 2.6), low - y, 0.7), y - bootCollar(z), 0.45);
  };
  const inside = football ? (x, y, z) => Math.max(softMax(soleDistance(x, z + 0.05 * Math.max(y + 2.5, 0) ** 2 * smooth(z / 5), bootEdge) + 0.95 + 0.014 * Math.max(y + 3.6, 0) ** 2, -4 - z, 1.6), -1.5 - y) : (x, y, z) => Math.max(soleDistance(x, z) + 1.25, -1.5 - y, -3.4 - z);   // room for the foot
  const loop = ([across, wide, high, back, tall, deep]) => ({   // to pull it on, a flat band
    shape: (x, y, z) => {
      const h = (y - high) / tall, b = (z - back - (y - high) * 0.12) / deep, r = Math.hypot(h, b) || 1e-6;
      return softMax(Math.abs(((r - 1) * r) / Math.hypot(h / tall, b / deep)) - 0.36, Math.abs(x - across) - wide, 0.3);
    },
    a: [across, high - tall / 2, back - 0.3], b: [across, high + tall / 2, back + 0.2], ra: 1.6,
  });
  return {
    parts: [{ shape: football ? boot : upper, a: [0.4, -1, 3], b: [0.4, -1.5, -14], ra: 6 }],
    ripple: football ? (x, y, z) => (z < -4.6 && y > 3.1 + 0.66 * z ? -0.24 * (1 - smooth((laceDistance(x, z) - 0.1) / 0.22)) : 0) : straps.length && ((x, y, z) => {
      const [across, down] = onShoePicture(y, z);
      let near = 1e9;
      for (const [x1, y1, x2, y2] of straps) {
        const bx = x2 - x1, by = y2 - y1, t = clamp(((across - x1) * bx + (down - y1) * by) / (bx * bx + by * by), 0, 1);
        near = Math.min(near, Math.hypot(across - x1 - bx * t, down - y1 - by * t));
      }
      return -0.3 * (1 - smooth((near - wide) / 12));
    }),
    carve: [{ shape: inside }],
    more: [...(SHOE_LOOPS[level] || [[0.4, 1.05, 3.8, 6.3, 2.8, 1.3]]).map(loop), ...(football ? FOOTBALL.studs.map(([x, z, size]) => ({ a: [x, sole(z) + 0.3, z], b: [x, -6.1, z], ra: size * 1.25, rb: size * 0.88 })) : [])],
    step: football ? 0.27 : 0.4,
    material: shoeMaterial(SHOE_PICTURES[level - 1], football ? footballCode() : ""),
  };
};
