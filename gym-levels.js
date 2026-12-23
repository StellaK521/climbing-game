// How hard the wall in the climbing gym is. The player picks a level in the shop, on the start screen, or after a fall.
// planCliff() in cliff.js uses these numbers when it plans the gym. A tutorial is always on the easy wall.

const GYM_LEVELS = {
  // rest: metres between the ledges, at the bottom and at hardMetres. ledges: how many there are side by side
  // long: how long the ledge at the end of the way up is (40 = 1 metre), so that it keeps clear of the ones beside it
  // good: how many holds are big ones (0 to 1), on the way up and around it
  // step: how far the next hold on the way up is (40 = 1 metre). apart: room around the other holds, and where there are fewer of them
  // dynos: how often the way up needs one, compared with the other maps
  easy: { name: "Easy", best: "gymEasy", rest: [14, 24], ledges: 4, long: [210, 300], good: [0.6, 0.5], step: [42, 62], apart: [56, 66], dynos: 0 },
  medium: { name: "Medium", best: "gym", rest: [24, 42], ledges: 3, long: [270, 430], good: [0.26, 0.2], step: [46, 74], apart: [60, 74], dynos: 1 },
  hard: { name: "Hard", best: "gymHard", rest: [32, 50], ledges: 2, long: [270, 430], good: [0.08, 0.05], step: [58, 84], apart: [70, 86], dynos: 1 },
};

const gymLevels = (() => {
  let climbing = "easy";   // the level of the wall that is there now
  const boxes = [...document.querySelectorAll(".levels")];   // on the start screen and after a fall

  // The chosen level is gold
  function mark(box) {
    for (const b of box.querySelectorAll("button")) {
      const on = b.dataset.level === save.gymLevel;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
    }
  }
  function draw() {
    for (const box of boxes) {
      // After the tutorial she goes back to her own map, so there is nothing to pick
      box.hidden = !onGym() || tutorial.visiting();
      mark(box);
    }
  }
  function pick(id) {
    sound.tick();
    if (id === save.gymLevel) return;
    save.gymLevel = id;
    storeSave();
    if (game.mode !== "title") { draw(); return; }   // after a fall, "Climb again" makes the new wall
    newGame();
    game.mode = "title";
    showScreen("title");
  }
  // Puts a button for every level in the box
  function fill(box, picked) {
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "How hard the wall is");
    for (const [id, { name }] of Object.entries(GYM_LEVELS)) {
      const b = document.createElement("button");
      b.dataset.level = id;
      b.textContent = name;
      b.onclick = () => { b.blur(); picked(id); };
      box.append(b);
    }
    mark(box);
  }
  boxes.forEach((box) => fill(box, pick));
  return {
    draw, fill,
    // Called for every new climb, before the wall is planned
    prepare() { climbing = tutorial.on ? "easy" : save.gymLevel; },
    now: () => GYM_LEVELS[climbing],
    // Where the best climb is remembered: every level has its own
    bestId: (level = climbing) => (onGym() ? GYM_LEVELS[level].best : map.id),
  };
})();
