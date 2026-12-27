// How a player did on the leaderboard of the week, shown once when they are back on the start screen after the week is over:
// a medal with their place lands, the prize counts up, and "Collect" lets it fly to the coins. leaderboard.js says when.
// The prize is in the save already by then, so nothing is lost when the game is closed in the middle of it.

const PRIZE_PICTURES = {
  diamonds: '<svg class="gem" viewBox="0 0 40 32" role="img" aria-label="Diamonds"><path fill="#4fc3f7" d="M9 2h22l8 9-19 20L1 11z"/><path fill="#b9ecff" d="M9 2h22l-5 9H14z"/><path fill="#81d8ff" d="M9 2l5 9H1zM14 11h12l-6 20z"/><path fill="#2a9fe0" d="M31 2l8 9H26zM26 11h13L20 31z"/><path class="line" d="M9 2h22l8 9-19 20L1 11z"/></svg>',
  coins: '<svg class="gem" viewBox="0 0 40 32" role="img" aria-label="Coins">' + [[12, 27], [12, 22], [28, 27], [28, 22], [28, 17], [19, 12], [19, 7]].map(([x, y]) => `<path fill="#c47f0c" d="M${x - 10} ${y - 3}v3a10 4 0 0 0 20 0v-3z"/><ellipse fill="#ffd24a" cx="${x}" cy="${y - 3}" rx="10" ry="4"/><ellipse fill="#ffeb9c" cx="${x}" cy="${y - 3}" rx="5.5" ry="2"/>`).join("") + "</svg>",
};

const weekResult = (() => {
  const box = $("week-result"), button = box.querySelector("button"), part = (name) => box.querySelector("." + name);
  const COUNT = 1500, COUNTING = 900;   // milliseconds until the prize counts up, and how long that takes
  const KINDS = ["diamonds", "coins"];
  let now = null, shownAt = 0;   // what is on the screen

  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ordinal = (n) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || "th");

  // A shield with wings for the first three, in the colours of their rows on the board, and a stone for everyone else
  const METALS = [["#ffe08a", "#e0a52e", "#8a5710"], ["#e6ebf0", "#a3acb5", "#535c66"], ["#eba27a", "#bb6539", "#642d13"]];
  function medal(place) {
    const [light, mid, dark] = METALS[place - 1] || ["#c6bfab", "#938b79", "#4e483c"], top = place <= 3;
    const wing = [0, 1, 2].map((i) => `<path d="M62 ${44 + i * 22}Q${30 + i * 6} ${40 + i * 22} ${6 + i * 11} ${16 + i * 25}Q${10 + i * 11} ${54 + i * 21} 64 ${64 + i * 20}z" fill="${mid}"/>`).join("");
    const shape = top ? "M100 14Q122 30 150 30Q154 98 100 136Q46 98 50 30Q78 30 100 14z" : "M62 22 142 18 152 32 148 118 136 130 60 126 50 112 52 34z";
    return `<svg viewBox="0 0 200 150" aria-hidden="true"><g stroke="#2a160a" stroke-width="4" stroke-linejoin="round">${top ? wing + `<g transform="matrix(-1 0 0 1 200 0)">${wing}</g>` : ""}` +
      `<path d="${shape}" fill="${dark}"/></g><path d="${shape}" fill="${light}" transform="translate(9 6.5) scale(.91)"/><path d="${shape}" fill="${mid}" transform="translate(15 11) scale(.85)"/>` +
      `<text x="100" y="${place > 99 ? 90 : 97}" text-anchor="middle" font-size="${place > 99 ? 42 : 62}">${place}</text></svg>`;
  }

  // Counts from one number to another in an element
  function count(where, from, to, wait, time) {
    const end = calm() ? 0 : time, start = performance.now() + (calm() ? 0 : wait), mine = now;
    const step = () => {
      const t = end ? clamp((performance.now() - start) / end, 0, 1) : 1;
      where.textContent = Math.round(from + (to - from) * t);
      if (t < 1 && (now === mine || !now)) requestAnimationFrame(step);
    };
    step();
  }
  const purse = { coins: $("purse").lastElementChild, diamonds: $("diamonds").lastElementChild };
  const purseIcon = { coins: $("purse").querySelector(".coin"), diamonds: $("diamonds").firstElementChild };

  function show({ place, coins, diamonds, weeks }) {
    const prize = { coins, diamonds }, won = KINDS.filter((kind) => prize[kind]), winner = place <= SETTINGS.weekPrizes.length;
    now = { prize, won };
    shownAt = performance.now();
    box.className = `show ${won.length ? "won" : ""} ${winner ? "winner" : ""}`;
    part("medal").innerHTML = medal(place);
    part("place").textContent = `You finished ${ordinal(place)} overall!`;
    part("won").replaceChildren(...won.map((kind) => {
      const line = document.createElement("span"), number = document.createElement("b");
      line.innerHTML = PRIZE_PICTURES[kind];
      line.append("x ", number);
      count(number, 0, prize[kind], COUNT, COUNTING);
      return line;
    }));
    part("more").textContent = !won.length ? `The first ${SETTINGS.weekPrizes.length} win a prize. A new week has started!` : weeks > 1 ? `Your prizes from ${weeks} weeks` : "";
    button.textContent = won.length ? "Collect" : "OK";
    // Until "Collect", the purse shows what was in it before
    purse.coins.textContent = save.coins - coins;
    purse.diamonds.textContent = save.diamonds - diamonds;
    $("diamonds").hidden = save.diamonds === diamonds;
    const colours = ["#ffc93c", "#8fd14f", "#4fc3f7", "#f2784b", "#fff6df"];
    part("confetti").innerHTML = winner ? Array.from({ length: 60 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${colours[i % 5]};--turn:${Math.round(Math.random() * 900 - 450)}deg;--side:${Math.round(Math.random() * 120 - 60)}px;animation-delay:${(0.5 + Math.random() * 1.6).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.8).toFixed(2)}s"></i>`).join("") : "";
    button.focus({ preventScroll: true });
  }

  // The prize flies to the purse
  function collect() {
    if (!now) return;
    const { prize, won } = now;
    now = null;
    button.blur();
    sound.buy();
    drawDiamonds();
    won.forEach((kind, i) => {
      const from = part("won").children[i].firstElementChild.getBoundingClientRect(), to = purseIcon[kind].getBoundingClientRect();
      count(purse[kind], save[kind] - prize[kind], save[kind], 450, 600);
      if (calm()) return;
      for (let n = 0; n < 8; n++) {
        const bit = document.createElement("div"), x = to.x + to.width / 2 - from.x - from.width / 2, y = to.y + to.height / 2 - from.y - from.height / 2;
        bit.className = "prize-bit";
        bit.innerHTML = kind === "coins" ? '<i class="coin"></i>' : PRIZE_PICTURES[kind];
        bit.style.cssText = `left:${from.x}px;top:${from.y}px;width:${from.width}px;height:${from.height}px`;
        document.body.append(bit);
        const out = `translate(${Math.random() * 140 - 70}px, ${Math.random() * 90 - 45}px)`;
        bit.animate([{ transform: "none" }, { transform: out, offset: 0.3, easing: "ease-in" }, { transform: `translate(${x}px, ${y}px) scale(.6)` }], { duration: 600 + n * 55, easing: "ease-out", fill: "forwards" })
          .onfinish = () => {
            bit.remove();
            $("purse").classList.remove("bump");
            void $("purse").offsetWidth;   // lets the bump play again
            $("purse").classList.add("bump");
          };
      }
    });
    box.className = "";
  }

  button.onclick = collect;
  // While it is open, keys are not for the game
  for (const type of ["keydown", "keyup"]) document.addEventListener(type, (e) => {
    if (!now || e.code === "Tab") return;
    e.stopPropagation();
    e.preventDefault();
    if (type === "keydown" && !e.repeat && ["Space", "Enter", "Escape"].includes(e.code) && performance.now() - shownAt > 800) collect();
  }, true);

  return { show };
})();
