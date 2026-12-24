// The coins for a goat or a seagull: they jump out of the spot where it was, with "+5" above them, and then fly
// one by one to the coins in the corner. You have them at once: this only shows it. The coins from the
// chest on top of El Capitan come in the same way, but there are more of them.
// This file adds to game.js, so it has to come after it.

const coinBurst = (() => {
  const POP = 0.4, STAY = 1.05, APART = 0.09, FLY = 0.5;   // seconds: jumping out, when the first one leaves, how long after each other, and the flight
  const flying = [], labels = [], _p = new THREE.Vector3(), _from = new THREE.Vector3(), spare = [];

  // From a spot in the picture (-1 to 1 each way, and how deep) to a spot in the world, and back
  const toPicture = (p, out) => out.copy(p).applyMatrix4(rig.matrixWorld).project(camera);
  const fromPicture = (p, out) => rig.worldToLocal(out.copy(p).unproject(camera));

  const onTheWay = () => flying.reduce((sum, c) => sum + c.worth, 0);   // the coins that are not in the corner yet

  function countUp() {
    const purse = $("purse");
    purse.lastElementChild.textContent = save.coins - onTheWay();
    purse.classList.remove("bump");
    void purse.offsetWidth;   // lets the bump play again
    purse.classList.add("bump");
  }

  // Gives the coins, and lets them jump out of a spot. With "all" they are worth that much together, and there can be many: see summit.js
  function start(spot, count, all) {
    const total = all ?? count * coinTimes();   // see double-coins.js
    save.coins += total;
    game.earned += total;
    // Never outside the picture, or behind the buttons
    toPicture(spot, _p);
    _p.x = clamp(_p.x, -1 + 230 / W, 1 - 230 / W);
    _p.y = clamp(_p.y, -0.35, camera.aspect < 1 ? 0.3 : 1 - 380 / H);
    const middle = fromPicture(_p, new THREE.Vector3());
    for (let i = 0; i < count; i++) {
      const model = spare.pop() || makeCoin(), side = i - (count - 1) / 2;
      rig.add(model);
      model.visible = true;
      // Many of them make a round cloud, that opens like a flower
      const a = i * 2.4, far = 24 + 76 * Math.sqrt(i / count), worth = Math.floor((total * (i + 1)) / count) - Math.floor((total * i) / count);
      const [x, y, leave] = all ? [Math.cos(a) * far, 20 + Math.sin(a) * far * 0.7, STAY + 0.25 + i * 0.04] : [side * 31, 34 - side * side * 9, STAY + i * APART];
      flying.push({ model, worth, i, t: 0, middle, x, y, leave, from: null });
    }
    labels.push({ t: 0, middle, words: `+${total}` });
    puff(middle, 14, { colour: "#ffd75e", size: 13, speed: 170 });
    countUp();
  }

  function remove(c) {
    flying.splice(flying.indexOf(c), 1);
    c.model.visible = false;
    rig.remove(c.model);
    spare.push(c.model);
  }

  function update(dt) {
    for (const c of [...flying]) {
      c.t += dt;
      const { model, middle, i } = c, gone = (c.t - c.leave) / FLY;
      model.rotation.y = c.t * 7 + i * 0.7;
      if (gone < 0) {
        // Out with a jump, a little too far, and back
        const k = Math.min(1, c.t / POP) - 1, out = 1 + 2.7 * k * k * k + 1.7 * k * k;
        model.position.set(middle.x + c.x * out, middle.y + c.y * out + Math.sin(c.t * 5 + i) * 2.5, middle.z);
        model.scale.setScalar(1.35 * clamp(c.t / 0.15, 0.01, 1));
        continue;
      }
      if (gone >= 1) {
        remove(c);
        sound.coin(i);
        countUp();
        continue;
      }
      if (!c.from) c.from = toPicture(model.position, new THREE.Vector3());
      const icon = $("purse").querySelector(".coin").getBoundingClientRect(), box = canvas.getBoundingClientRect(), t = gone * gone * (3 - 2 * gone);
      _p.set(((icon.left + icon.width / 2 - box.left) / box.width) * 2 - 1, 1 - ((icon.top + icon.height / 2 - box.top) / box.height) * 2, c.from.z);
      _from.copy(c.from).lerp(_p, t);
      _from.y += Math.sin(t * Math.PI) * 0.12;
      fromPicture(_from, model.position);
      model.scale.setScalar(mix(1.35, 0.6, t));
    }
    for (const l of labels) l.t += dt;
    while (labels.length && labels[0].t > 1.5) labels.shift();
  }

  function drawLabels() {
    for (const { t, middle, words } of labels) {
      const s = toScreen(_p.copy(middle).setY(middle.y + 74)), big = Math.min(1, t / 0.18), size = (camera.aspect < 1 ? 78 : 62) * (big + 0.25 * Math.sin(big * Math.PI));
      ctx.save();
      ctx.globalAlpha = clamp((1.5 - t) * 3, 0, 1);
      ctx.font = `800 ${size}px 'Roboto Condensed', sans-serif`;
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#4a2606"; ctx.lineWidth = size * 0.2;
      ctx.strokeText(words, s.x, s.y - t * 16);
      ctx.fillStyle = "#ffd23c";
      ctx.fillText(words, s.x, s.y - t * 16);
      ctx.restore();
    }
  }

  function clear() {
    if (flying.length) $("purse").lastElementChild.textContent = save.coins;
    while (flying.length) remove(flying[0]);
    labels.length = 0;
  }
  return { start, update, drawLabels, clear, onTheWay };
})();

{
  const before = { newGame, draw };
  newGame = (seed) => { coinBurst.clear(); before.newGame(seed); };
  draw = (dt = 1 / 60) => { coinBurst.update(dt); before.draw(dt); coinBurst.drawLabels(); };
}
