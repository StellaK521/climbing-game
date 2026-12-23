// Seeing your friends climb during a race.
//
// Nobody works out how the others move. Ten times a second everyone sends the pose of their own climber:
// where each part of the body is, and how it is turned. The others show it a moment later and fill in the time between,
// so that it looks smooth, whatever a friend is doing: reaching, walking, jumping or falling.

const POSE_EVERY = 95;     // milliseconds between two poses
const POSE_LATE = 170;     // how much later friends are shown, so that the next pose is already here
const POSE_JUMP = 400;     // further than this between two poses is a jump to another place, not a movement
const BESIDE = 72;         // how far apart climbers stay when they are at the same place

const poseParts = ({ bones, head, hands, shoes }) => [bones.chest, bones.hips, ...SIDES.flatMap((s) => ["arm", "fore", "thigh", "shin"].map((part) => bones[part + s])), ...hands, ...shoes, head];
const POSE_SIZE = poseParts(model).length * 7;   // three numbers for the place of each part, four for how it is turned
const poseFine = () => 30000 / (SETTINGS.raceMetres * PX + 800);   // a pose is sent as whole numbers up to 32767, to keep it small

const friends = { sent: 0 };
const friendsShown = () => (party.on && (party.racing || podium.coming) ? party.people.filter((p) => p.racing && !p.you && p.climber) : []);

// ---------- Sending ----------

const _at = new THREE.Vector3(), _way = new THREE.Quaternion();

// The same for everyone, whichever side of the tree they look at
function myPose() {
  const pose = new Int16Array(POSE_SIZE), fine = poseFine();
  poseParts(model).forEach((part, i) => {
    _at.copy(part.position).applyQuaternion(rig.quaternion).add(rig.position).multiplyScalar(fine);
    _way.copy(rig.quaternion).multiply(part.quaternion);
    pose.set([_at.x, _at.y, _at.z].map((v) => clamp(Math.round(v), -32767, 32767)), i * 7);
    pose.set(_way.toArray().map((v) => Math.round(v * 32767)), i * 7 + 3);
  });
  return pose.buffer;
}
// When a connection is slow, a pose is left out rather than sent late
function sendPose(link, m) {
  if (link.open && !(link.dataChannel?.bufferedAmount > 20000)) link.send(m);
}
function sendMyPose() {
  const now = performance.now();
  if (!party.racing || now - friends.sent < POSE_EVERY) return;
  friends.sent = now;
  const m = { t: "pose", id: party.me, at: now, pose: myPose() };
  for (const id in party.links) sendPose(party.links[id], m);
}

// ---------- Receiving ----------

function startFriends() {
  for (const p of party.people) {
    Object.assign(p, { poses: [], lag: Infinity, aside: null });
    if (p.you || !p.racing) continue;
    p.climber = p.climber || takeClimber(p.look);
    const { root } = p.climber.model;
    scene.add(root);   // not in the rig: friends stay where they are when your view turns
    root.visible = false;
  }
}
function gotPose(person, m) {
  if (!person?.poses || person.you || !Number.isFinite(m.at)) return;
  const bytes = m.pose instanceof ArrayBuffer ? new Uint8Array(m.pose) : m.pose;
  if (!(bytes instanceof Uint8Array) || bytes.length !== POSE_SIZE * 2) return;
  const { poses } = person, last = poses[poses.length - 1];
  if (last && m.at <= last.at) return;
  const raw = new Int16Array(bytes.slice().buffer), parts = [], fine = poseFine();
  for (let i = 0; i < POSE_SIZE; i += 7) {
    const turned = new THREE.Quaternion(raw[i + 3], raw[i + 4], raw[i + 5], raw[i + 6]);
    parts.push({ p: new THREE.Vector3(raw[i], raw[i + 1], raw[i + 2]).divideScalar(fine), q: turned.normalize() });
  }
  poses.push({ at: m.at, parts });
  if (poses.length > 12) poses.shift();
  // Their clock is not ours. The quickest pose so far tells how far apart the two are.
  person.lag = Math.min(person.lag + 1, performance.now() - m.at);
}

// ---------- Drawing ----------

function putInPose(person) {
  const { poses } = person, time = performance.now() - person.lag - POSE_LATE;
  while (poses.length > 2 && poses[1].at <= time) poses.shift();
  const from = poses[0], to = poses[1] || from, t = to === from ? 0 : clamp((time - from.at) / (to.at - from.at), 0, 1);
  const jump = from.parts[0].p.distanceTo(to.parts[0].p) > POSE_JUMP;
  poseParts(model).forEach((part, i) => {
    const a = from.parts[i], b = to.parts[i];
    if (jump) { part.position.copy((t < 1 ? a : b).p); part.quaternion.copy((t < 1 ? a : b).q); return; }
    part.position.lerpVectors(a.p, b.p, t);
    part.quaternion.slerpQuaternions(a.q, b.q, t);
  });
  const { bones, hands, head } = model;
  SIDES.forEach((s, i) => {
    bones["arm" + s].scale.x = bones["fore" + s].position.distanceTo(bones["arm" + s].position) / ARM;
    bones["fore" + s].scale.x = hands[i].position.distanceTo(bones["fore" + s].position) / ARM;
  });
  body.chest.p.copy(bones.chest.position);
  body.turn = _e.setFromQuaternion(bones.chest.quaternion, "YXZ").y;
  _e.order = "XYZ";
  head.updateMatrix();
}

// Where someone is around the trunk
const aroundTree = ({ x, y, z }) => Math.atan2(x - axisX(y), z - axisZ(y));

// Friends often use the same holds as you. Then they are shown beside you, so that nobody climbs through somebody else.
function keepApart(shown, dt) {
  const placed = [{ a: aroundTree(_at.copy(body.chest.p).applyQuaternion(rig.quaternion).add(rig.position)), h: body.chest.p.y, aside: 0 }];
  shown.forEach((p) => {
    const chest = p.climber.model.bones.chest.position, here = { a: aroundTree(chest), h: chest.y, aside: p.aside || 0 };
    // Where the others are, seen from this friend's own place, and how much room each of them needs
    const others = placed.map((o) => ({ x: turnBetween(here.a, o.a) * R + o.aside, need: BESIDE * (1 - smooth((Math.abs(here.h - o.h) - 160) / 70)) }));
    // Either their own place, or just beside one of the others: the closest one that is free
    const cost = (x) => Math.abs(x) + Math.abs(x - here.aside) * 0.7;
    const goal = [0, ...others.flatMap(({ x, need }) => [x + need, x - need])]
      .filter((x) => others.every((o) => Math.abs(x - o.x) > o.need - 0.01)).reduce((best, x) => (cost(x) < cost(best) ? x : best));
    p.aside = p.aside === null ? goal : p.aside + (goal - p.aside) * (1 - Math.exp(-6 * dt));
    here.aside = p.aside;
    placed.push(here);
    // Turned around the middle of the trunk, so the hands stay on the bark
    const { root } = p.climber.model, x = axisX(chest.y), z = axisZ(chest.y);
    root.rotation.y = p.aside / R;
    root.position.set(-x, 0, -z).applyQuaternion(root.quaternion);
    root.position.x += x;
    root.position.z += z;
  });
}

function drawFriends(dt) {
  sendMyPose();
  const shown = friendsShown().filter((p) => p.poses?.length);
  for (const p of shown) asClimber(p.climber, () => {
    putInPose(p);
    model.root.visible = Math.abs(body.chest.p.y - view.h) < 650;   // too far up or down to be seen
    const step = clamp(view.time - modelTime, 0, 0.05);
    modelTime = view.time;
    if (!model.root.visible) return;
    moveFingers(step, (i) => (model.hands[i].position.y > body.chest.p.y ? HOLDS : LOOSE));   // a raised hand is almost always on a hold
    model.twistForearms();
    model.liftArms();
    updateHair(step);
  });
  keepApart(shown, dt);
}

// Their names, in the colours of the heights at the side
function drawFriendNames() {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 20px 'Roboto Condensed', sans-serif";
  for (const p of friendsShown()) {
    const { root, head } = p.climber.model;
    if (!root.visible || Math.cos(aroundTree(_at.setFromMatrixPosition(head.matrixWorld)) - view.cam) < 0.15) continue;   // behind the trunk
    _at.y += 43;
    _at.project(camera);
    const x = (_at.x + 1) * W / 2, y = (1 - _at.y) * H / 2, wide = ctx.measureText(p.name).width + 36;
    ctx.fillStyle = "rgba(38, 22, 14, .72)";
    ctx.beginPath(); ctx.roundRect(x - wide / 2, y - 14, wide, 28, 14); ctx.fill();
    ctx.fillStyle = RACER_COLOURS[party.people.indexOf(p)];
    ctx.beginPath(); ctx.arc(x - wide / 2 + 15, y, 6, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff6df";
    ctx.fillText(p.name, x + 7, y + 1);
  }
}
