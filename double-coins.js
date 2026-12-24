// The double coins boost: a glowing star with X2 in it. While it is on, every coin counts for two.
// The coins themselves are given in takeCoin (game.js) and coinBurst (coin-burst.js).

const coinTimes = () => (boosted("double") ? 2 : 1);
const coinLabels = [];   // the "+2" that goes up from each coin: { since, spot, words }

function coinLabel(spot, worth) {
  if (coinTimes() > 1) coinLabels.push({ since: view.time, spot, words: `+${worth}` });
}

// The corner says how much a coin is worth, when that is more than one. On the snowy mountain it always does
function drawDoubleCoins() {
  const on = coinTimes() > 1 && !game.over, purse = $("purse"), words = `Coins ×${coinWorth() * coinTimes()}`, sign = purse.querySelector("em");
  purse.classList.toggle("double", on);
  if (sign.textContent !== words) sign.textContent = words;
  while (coinLabels.length && view.time - coinLabels[0].since > 0.8) coinLabels.shift();
  for (const { since, spot, words: plus } of coinLabels) {
    const t = view.time - since, p = toScreen(spot), size = 30 * Math.min(1, t / 0.1);
    ctx.save();
    ctx.globalAlpha = clamp((0.8 - t) * 4, 0, 1);
    ctx.font = `800 ${size}px 'Roboto Condensed', sans-serif`;
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#4a2606"; ctx.lineWidth = size * 0.22;
    ctx.strokeText(plus, p.x, p.y - 22 - t * 46);
    ctx.fillStyle = "#ffd23c";
    ctx.fillText(plus, p.x, p.y - 22 - t * 46);
    ctx.restore();
  }
}

// ---------- The star ----------

// Five round points. "far" and "near" are how far its points and the corners between them are from the middle
function starOutline(far, near) {
  const s = new THREE.Shape(), at = (i, r) => { const a = (i / 10) * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r]; };
  const between = ([ax, ay], [bx, by], t) => [mix(ax, bx, t), mix(ay, by, t)];
  for (let i = 0; i < 10; i++) {
    const r = (k) => (k % 2 ? near : far), point = at(i, r(i)), soft = i % 2 ? 0.16 : 0.26;
    const from = between(point, at(i - 1, r(i + 1)), soft), to = between(point, at(i + 1, r(i + 1)), soft);
    if (i) s.lineTo(...from); else s.moveTo(...from);
    s.quadraticCurveTo(...point, ...to);
  }
  s.closePath();
  return s;
}

const starParts = (() => {
  let parts = null;
  return () => {
    if (parts) return parts;
    const letters = makeTexture(makeCanvas(256, 256, (g) => {
      g.font = "800 150px 'Roboto Condensed', sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      g.strokeStyle = "#7a3a00"; g.lineWidth = 30;
      g.strokeText("X2", 128, 134);
      g.fillStyle = "#ffffff";
      g.fillText("X2", 128, 134);
    }));
    // Light around it: soft in the middle, with rays
    const light = makeTexture(makeCanvas(256, 256, (g) => {
      const fade = g.createRadialGradient(128, 128, 10, 128, 128, 88);
      fade.addColorStop(0, "rgba(255,255,255,.85)"); fade.addColorStop(0.45, "rgba(255,255,255,.35)"); fade.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = fade;
      g.beginPath(); g.arc(128, 128, 88, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, wide = i % 2 ? 0.05 : 0.09, long = i % 2 ? 104 : 126;
        g.beginPath(); g.moveTo(128, 128);
        g.lineTo(128 + Math.cos(a - wide) * long, 128 + Math.sin(a - wide) * long);
        g.lineTo(128 + Math.cos(a + wide) * long, 128 + Math.sin(a + wide) * long);
        g.fill();
      }
    }));
    const shape = new THREE.ExtrudeGeometry(starOutline(18.5, 11.2), { depth: 3, bevelEnabled: true, bevelSize: 1.6, bevelThickness: 1.8, bevelSegments: 5, curveSegments: 8 }).translate(0, 0, -1.5);
    parts = {
      shape, face: new THREE.PlaneGeometry(22, 22),
      gold: new THREE.MeshStandardMaterial({ color: "#ffc41f", roughness: 0.3, metalness: 0.15, emissive: "#ff9d00", emissiveIntensity: 0.55 }),
      words: new THREE.MeshBasicMaterial({ map: letters, transparent: true, depthWrite: false }),
      glow: new THREE.SpriteMaterial({ map: light, color: "#fff0a8", transparent: true, opacity: 0.95, depthWrite: false }),
    };
    return parts;
  };
})();

boostShapes.double = () => {
  const g = new THREE.Group(), { shape, face, gold, words, glow } = starParts(), star = new THREE.Mesh(shape, gold), light = new THREE.Sprite(glow);
  star.castShadow = true;
  light.scale.setScalar(86);
  light.renderOrder = -1;
  g.add(light, star);
  for (const back of [0, 1]) {
    const m = new THREE.Mesh(face, words);
    m.position.z = back ? -3.5 : 3.5;
    m.rotation.y = back * Math.PI;
    g.add(m);
  }
  // It faces you and swings a little instead of turning around, so that you can read it. "eye" is where the camera is
  g.userData.turn = (t, eye) => {
    glow.rotation = t * 0.8;
    light.scale.setScalar(86 + Math.sin(t * 9) * 7);
    g.parent.worldToLocal(eye).sub(g.position);
    return Math.atan2(eye.x, eye.z) + Math.sin(t * 5) * 0.35;
  };
  return g;
};
