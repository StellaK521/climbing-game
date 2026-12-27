// The diamonds: very rare, and only high up on the maps with "diamonds" in maps.js. How high and how rare is in settings.js.
// They are in the same list as the coins, with "gem", so you pick them up in the same way and the magnet pulls them too.
// Double coins does not count for them. There are none in races, just like coins.

// Now and then there is one in a new section, above a hold not far from the side the climber is on. All sides of a cliff can be
// climbed, so anywhere else nobody would see it. Like energy bars, they have their own random numbers.
function planDiamond(section) {
  if (!map.diamonds) return [];
  const luck = makeRandom(Math.floor(section.from * 11) + tree.seed + 5), low = Math.max(section.from, SETTINGS.diamondsFromMetres * PX);
  if (luck() >= (section.to - low) / (SETTINGS.diamondEvery * PX)) return [];
  const a = view.cam + ((luck() * 2 - 1) * 4 * PX) / R, h = mix(low, section.to, luck());
  const holds = section.points.filter((p) => (p.kind === "small" || p.kind === "big") && !p.goat && p.h >= low && !section.snacks.some((s) => s.at === p));
  const at = holds.sort((p, q) => barkDistance(p, a, h) - barkDistance(q, a, h))[0];
  return at ? [{ a: at.a, h: at.h + 30, rad: R + 38, gem: true }] : [];
}

const makeDiamond = (() => {
  let parts = null;
  function getParts() {
    // Flat on top, wide a bit below that, and a point at the bottom, with eight sides
    const top = new THREE.CylinderGeometry(9, 15, 6.5, 8, 1).translate(0, 7, 0), bottom = new THREE.CylinderGeometry(15, 0, 17, 8, 1).translate(0, -4.75, 0);
    const glass = (color, emissive) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.6, roughness: 0.12, metalness: 0.1, flatShading: true });
    const glow = getRich().glow.clone();
    glow.color.set("#d6f4ff");
    glow.opacity = 0.75;
    // Lines along the edges, like on its picture beside the coins, so that it stands out from the ice too
    const edges = [top, bottom].map((shape) => new THREE.EdgesGeometry(shape, 10)), line = new THREE.LineBasicMaterial({ color: "#10507c" });
    return { top, bottom, edges, line, light: glass("#b9ecff", "#4fb4e8"), dark: glass("#2fb0f5", "#0f74c4"), glow };
  }
  return () => {
    parts = parts || getParts();
    const g = new THREE.Group(), glow = new THREE.Sprite(parts.glow);
    glow.scale.setScalar(92);
    g.add(new THREE.Mesh(parts.top, parts.light), new THREE.Mesh(parts.bottom, parts.dark), ...parts.edges.map((e) => new THREE.LineSegments(e, parts.line)), glow);
    return g;
  };
})();

function takeDiamond(c) {
  save.diamonds++;
  game.diamonds++;
  storeSave();   // at once, because they are so rare
  say("You found a diamond!");
  sound.diamond();
  const s = flat(c), spot = new THREE.Vector3(s.x, s.h, s.z);
  puff(spot, 16, { colour: "#8fe2ff", size: 13, speed: 170, long: 1.1 });
  puff(spot, 8, { colour: "#ffffff", size: 8, speed: 110 });
  drawDiamonds();
}
