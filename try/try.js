// Only on the test page: a button to change how aiming on a phone works, also in the middle of a climb.
{
  const WAYS = [
    { id: "slide", name: "Slide", words: "Hold the round button and slide your thumb to move the little circle to the hold. It sways a little.", steer: true, steerSway: 0.5, steerSpeed: 0.8 },
    { id: "hard", name: "Slide, harder", words: "The same, but the circle sways more and faster.", steer: true, steerSway: 0.95, steerSpeed: 1 },
    { id: "now", name: "As it is now", words: "Hold the round button. The line finds the hold by itself.", steer: false },
  ];
  const KEY = "dyno-dash-try-aim";
  installing.climbs = installing.minutes = Infinity;   // never asks to install this page

  const box = document.createElement("div");
  box.id = "try";
  box.innerHTML = `<button id="try-open" aria-expanded="false"></button><div id="try-list" hidden>${WAYS.map((w) => `<button data-way="${w.id}"><b>${w.name}</b><span>${w.words}</span></button>`).join("")}</div>`;
  document.body.append(box);
  const open = $("try-open"), list = $("try-list");

  const show = (on) => { list.hidden = !on; open.setAttribute("aria-expanded", on); };
  const choose = (id) => {
    const way = WAYS.find((w) => w.id === id) || WAYS[0];
    for (const k of ["steer", "steerSway", "steerSpeed"]) if (k in way) SETTINGS[k] = way[k];
    game.aim = null;   // an aim that has begun belongs to the old way
    open.textContent = `Aiming: ${way.name}`;
    for (const b of list.children) b.setAttribute("aria-pressed", b.dataset.way === way.id);
    $("touch-help").lastElementChild.textContent = way.steer ? "Hold the button, slide to the hold, let go on green" : "Hold the round button, let go on green";
    try { localStorage.setItem(KEY, way.id); } catch (e) { /* then it is the first one again next time */ }
  };
  open.onclick = () => show(list.hidden);
  list.onclick = (e) => { const b = e.target.closest("button"); if (b) { choose(b.dataset.way); show(false); } };
  window.addEventListener("pointerdown", (e) => { if (!box.contains(e.target)) show(false); }, true);

  let last = null;
  try { last = localStorage.getItem(KEY); } catch (e) { /* the first one */ }
  choose(last);
}
