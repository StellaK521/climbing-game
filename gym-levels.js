// How hard the wall in the climbing gym is. The player picks a level in the shop or on the start screen.
// planCliff() in cliff.js uses these numbers when it plans the gym. A tutorial is always on the easy wall.

const GYM_LEVELS = {
  // rest: metres between the ledges, at the bottom and at hardMetres. ledges: how many there are side by side
  // long: how long the ledge at the end of the way up is (40 = 1 metre), so that it keeps clear of the ones beside it
  // good: how many holds are big ones (0 to 1), on the way up and around it
  // step: how far the next hold on the way up is (40 = 1 metre). apart: room around the other holds, and where there are fewer of them
  // dynos: how often the way up needs one, compared with the other maps
  // line: how fast the dotted line swings, and time: how long she can stay on a hold, both compared with the other maps
  easy: { name: "Easy", best: "gymEasy", rest: [14, 24], ledges: 4, long: [210, 300], good: [0.6, 0.5], step: [42, 62], apart: [56, 66], dynos: 0, line: 1, time: 1 },
  medium: { name: "Medium", best: "gym", rest: [28, 46], ledges: 3, long: [270, 430], good: [0.18, 0.13], step: [50, 78], apart: [64, 78], dynos: 1, line: 1.3, time: 0.9 },
  hard: { name: "Hard", best: "gymHard", rest: [40, 56], ledges: 2, long: [270, 430], good: [0.03, 0.02], step: [62, 86], apart: [68, 82], dynos: 1, line: 2, time: 0.7 },
};

const gymLevels = (() => {
  let climbing = "easy";   // the level of the wall that is there now
  const startBox = document.querySelector("#title .levels");

  // The chosen level is gold
  function mark(box) {
    for (const b of box.querySelectorAll("button")) {
      const on = b.dataset.level === save.gymLevel;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
    }
  }
  function draw() {
    startBox.hidden = $("exit-gym").hidden = !onGym();
    mark(startBox);
  }
  function pick(id) {
    sound.tick();
    if (id === save.gymLevel) return;
    save.gymLevel = id;
    storeSave();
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
  fill(startBox, pick);

  // A climb in the gym only ends when she leaves, so the best height is saved on the way
  function noteBest() {
    const { best } = GYM_LEVELS[climbing], metres = heightMetres();
    if (metres <= save.bests[best]) return;
    save.bests[best] = metres;
    storeSave();
  }
  function exit() {
    noteBest();
    sound.tick();
    toTitle();
  }
  $("exit-gym").onclick = (e) => { e.currentTarget.blur(); exit(); };
  return {
    draw, fill, noteBest, exit,
    // Called for every new climb, before the wall is planned
    prepare() { climbing = tutorial.on ? "easy" : save.gymLevel; },
    // The numbers of this wall, or null on the other maps
    now: () => (onGym() ? GYM_LEVELS[climbing] : null),
    // Where the best climb is remembered: every level has its own
    bestId: (level = climbing) => (onGym() ? GYM_LEVELS[level].best : map.id),
  };
})();
