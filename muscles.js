// What she does herself while she falls. The ragdoll (ragdoll.js) is only weight and bones; here she pulls her arms
// and legs towards a pose, like muscles do. First she reaches for the hold she lost, then her arms circle and her legs
// kick, and just before the ground she gets her feet under her. Her knees take the first blow, she rolls off, and goes limp.
// The idea of these steps comes from ARSA (https://github.com/thecapibara/ARSA) and Kickback (https://github.com/blugart-dev/kickback).

const muscles = (() => {
  const REACH = 0.3;     // seconds she still reaches for the wall
  const BRACE = 0.42;    // seconds before the ground when she gets ready
  const LIMP = 0.75;     // seconds after landing until nothing is tense any more
  const J = ragdoll.joints, PULL = 230, REST = 21;   // how strongly a joint is pulled to its place, and how much that is held back
  let speed = 1, kick = 1, start = 0, landedAt = 0;
  const lean = new THREE.Vector3();   // where her head points when she lands: never quite up
  const X = V(), Y = V(), F = V(), legY = V(), legF = V(), middle = V(), drift = V(), spin = V(), goal = V(), force = V(), r = V(), v = V(), upper = V(), lower = V(), a = V(), b = V();
  const speedOf = (j, out) => out.subVectors(j.p, j.was).divideScalar(RAG_STEP);
  const push = (j, f, much = 1) => j.p.addScaledVector(f, much * j.light * RAG_STEP * RAG_STEP);

  function begin() {
    speed = 8.5 + Math.random() * 2.5;
    kick = 5.5 + Math.random() * 2;
    start = Math.random() * 6.28;
    landedAt = ragdoll.toes = 0;
    lean.set(0, 0, 0);
  }

  const under = () => (ragdoll.floor !== null ? ragdoll.floor : onSea() ? SEA : 0);
  function chooseLean() {
    const high = J.head.p.y - under();
    // From low down she lands on her feet. From high up she has no control, and lands further over
    const over = high > 900 ? 0.45 + Math.random() * 0.6 : 0.12 + Math.random() * 0.25, side = (Math.random() - 0.5) * 2.4;
    lean.set(Math.sin(side) * Math.sin(over), Math.cos(over), Math.cos(side) * Math.sin(over));
  }

  // Her own directions: X is right, Y is up along her back, F is forward
  function axes() {
    X.subVectors(J.shoulderRight.p, J.shoulderLeft.p).add(J.hipRight.p).sub(J.hipLeft.p).normalize();
    Y.addVectors(J.shoulderLeft.p, J.shoulderRight.p).sub(J.hipLeft.p).sub(J.hipRight.p);
    Y.addScaledVector(X, -Y.dot(X)).normalize();
    F.crossVectors(Y, X).normalize();
  }

  // Seconds until she is on the ground, a platform or the water
  function timeLeft() {
    let low = Infinity, fast = 0;
    for (const j of allJoints) { low = Math.min(low, j.p.y - j.wide); fast += (j.was.y - j.p.y) / RAG_STEP / allJoints.length; }
    const drop = Math.max(0, low - under());
    return (Math.sqrt(Math.max(0, fast) ** 2 + 2300 * drop) - Math.max(0, fast)) / 1150;
  }

  // Pulls a joint to a place, and what it hangs on is pulled back just as much
  function pull(j, from, much) {
    if (much <= 0) return;
    speedOf(j, v).sub(speedOf(from, r));
    force.subVectors(goal, j.p).multiplyScalar(PULL).addScaledVector(v, -REST).multiplyScalar(much / j.light);
    push(j, force);
    push(from, force, -1);
  }
  const way = (out, x, y, f, up, front) => out.set(0, 0, 0).addScaledVector(X, x).addScaledVector(up, y).addScaledVector(front, f).normalize();
  function limb(from, mid, end, long, much) {
    goal.copy(from.p).addScaledVector(upper, long);
    pull(mid, from, much);
    goal.copy(from.p).addScaledVector(upper, long).addScaledVector(lower, long);
    pull(end, from, much);
  }

  function step() {
    if (iceBlock.on || leopard.grip) return;
    if (!lean.lengthSq()) chooseLean();
    if (ragdoll.landed && !landedAt) landedAt = ragdoll.time;
    const t = ragdoll.time, since = landedAt ? t - landedAt : 0;
    axes();
    if (since > LIMP || (landedAt && onSea() && ragdoll.floor === null)) {
      neck(4, 0.15);   // a neck is never quite loose
      ragdoll.toes += (0.4 - ragdoll.toes) * 0.015;
      return;
    }
    const reach = 1 - smooth(t / REACH), ready = landedAt ? 1 : smooth(1 - (timeLeft() - 0.1) / (BRACE - 0.1));
    const roll = smooth(since / 0.16), tense = landedAt ? 1 - smooth((since - 0.12) / (LIMP - 0.12)) : 1;

    // She turns herself so that her legs come first
    if (!landedAt) {
      middle.set(0, 0, 0);
      drift.set(0, 0, 0);
      let mass = 0, wide = 0;
      for (const j of allJoints) { const m = 1 / j.light; mass += m; middle.addScaledVector(j.p, m); drift.addScaledVector(speedOf(j, v), m); }
      middle.divideScalar(mass);
      drift.divideScalar(mass);
      spin.set(0, 0, 0);
      for (const j of allJoints) { const m = 1 / j.light; r.subVectors(j.p, middle); wide += m * r.lengthSq() * 0.7; spin.addScaledVector(a.crossVectors(r, speedOf(j, v).sub(drift)), m); }
      spin.divideScalar(wide);
      force.crossVectors(Y, lean).multiplyScalar(mix(9, 26, ready)).addScaledVector(spin, -mix(2.2, 6, ready));
      for (const j of allJoints) j.p.addScaledVector(a.crossVectors(force, r.subVectors(j.p, middle)), RAG_STEP * RAG_STEP);
    }

    // While she gets ready her legs look for the ground, also when she is tilted
    legY.copy(Y).lerp(UP, 0.75 * ready * (1 - roll));
    legY.addScaledVector(X, -legY.dot(X)).normalize();
    legF.crossVectors(legY, X).normalize();
    const onFace = F.y < -0.25, arm = ARM * armRelaxed();
    SIDES.forEach((s, i) => {
      const side = i ? 1 : -1, turn = start + t * speed + i * 2.6, run = start + t * kick + i * 3.1;
      // Arms: circles, then forward and out, then where she falls to
      way(upper, side * 0.8, 0.3 + 0.5 * Math.sin(turn), 0.15 + 0.55 * Math.cos(turn), Y, F);
      way(lower, side * 0.4, 0.5 + 0.5 * Math.sin(turn - 0.9), 0.35 + 0.5 * Math.cos(turn - 0.9), Y, F);
      upper.lerp(way(a, side * 0.25, 0.85, 0.5, Y, F), reach).lerp(way(a, side * 0.75, -0.1, 0.6, Y, F), ready * (1 - reach));
      lower.lerp(way(a, 0, 0.75, 0.65, Y, F), reach).lerp(way(a, side * 0.25, 0.05, 0.9, Y, F), ready * (1 - reach));
      if (roll) {
        upper.lerp(onFace ? way(a, side * 0.55, 0.1, 0.8, Y, F) : way(a, side * 0.75, -0.5, -0.3, Y, F), roll);
        lower.lerp(onFace ? way(a, side * 0.1, 0.65, 0.7, Y, F) : way(a, side * 0.35, -0.8, 0.15, Y, F), roll);
      }
      limb(J["shoulder" + s], J["elbow" + s], J["hand" + s], arm, tense * 0.8);
      // Legs: kicking, then nearly straight, and folding when they hit the ground
      let thigh = 0.5 + 0.45 * Math.sin(run), knee = 0.85 + 0.5 * Math.sin(run - 1.3);
      thigh = mix(mix(thigh, 0.42 + i * 0.12, ready), 1.05, roll);
      knee = mix(mix(knee, 0.6 + i * 0.1, ready), 1.35, roll);
      way(upper, side * 0.14, -Math.cos(thigh), Math.sin(thigh), legY, legF);
      way(lower, side * 0.05, -Math.cos(thigh - knee), Math.sin(thigh - knee), legY, legF);
      limb(J["hip" + s], J["knee" + s], J["foot" + s], LEG, tense * mix(0.7, 1.5, ready * (1 - roll)));
    });
    // She looks down, and tucks in her chin when she lands
    neck(mix(5, 13, ready), 0.5);
    ragdoll.toes = mix(0.5, 0.05, ready);
  }
  function neck(front, much) {
    for (const s of SIDES) {
      goal.addVectors(J.shoulderLeft.p, J.shoulderRight.p).multiplyScalar(0.5).addScaledVector(Y, 26 * SIZE).addScaledVector(F, front * SIZE);
      pull(J.head, J["shoulder" + s], much);
    }
  }

  // Knees bend one way only. This holds all the time, also when she is limp
  function knees() {
    if (iceBlock.on) return;
    axes();
    for (const s of SIDES) {
      const hip = J["hip" + s], knee = J["knee" + s], foot = J["foot" + s];
      const long = a.subVectors(foot.p, hip.p).length() || 1, sure = b.crossVectors(X, a).length() / long;
      if (sure < 0.2) continue;   // her leg points sideways: no front or back
      b.normalize();   // to the front of her leg
      const wrong = Math.max(-6, r.subVectors(knee.p, hip.p).dot(b)) * Math.min(1, (sure - 0.2) * 2);
      if (wrong >= 0) continue;
      for (const [j, much] of [[knee, -0.5], [hip, 0.15], [foot, 0.35]]) {
        j.p.addScaledVector(b, wrong * much);
        j.was.addScaledVector(b, wrong * much * 0.8);   // it is put right, not thrown there
      }
    }
  }

  return { begin, step, knees };
})();
