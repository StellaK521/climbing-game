// Makes the copy of the game for CrazyGames: node crazygames/build.js <folder> [--alex]
//
// The game itself stays as it is. The copy is different in these ways:
// - nothing goes to another server: no accounts, leaderboard, races with friends, feedback, share or install button, and no Google Fonts
//   (CrazyGames does not allow other logins, or links to another place where the game can be played)
// - the joke versions of real brands are our own "Gurth Boss", because this copy may earn money
// - no blood in the water, for PEGI 12
// - Alex Gurthold is only in it with --alex
// - crazygames.js talks to CrazyGames
//
// Every change below must fit exactly. When the game changes so that one does not, this stops and says which.

const fs = require("fs"), path = require("path");
const from = path.join(__dirname, ".."), args = process.argv.slice(2), ALEX = args.includes("--alex"), to = args.find((a) => !a.startsWith("--"));
if (!to) throw new Error("Say which folder to make: node crazygames/build.js <folder>");
if (fs.existsSync(to) && fs.readdirSync(to).length) throw new Error(`${to} is not empty`);

const SKIP = ["share.js", "feedback.js", "install.js", ...(ALEX ? [] : ["alex.js", "alex-data.js"])];
const BOSS = "GURTH BOSS";

// [what is there, what comes instead, how many times (1)]
const CHANGES = {
  "index.html": [
    [/\n  <!-- On the home screen of a phone[\s\S]*?(?=\n  <link rel="stylesheet" href="buttons.css">)/, '\n  <link rel="stylesheet" href="fonts/fonts.css">'],
    [/\n  <meta name="(mobile-web-app-capable|apple-mobile-web-app-capable)"[^>]*>/g, "", 2],
    [/\n      <button data-board>Leaderboard<\/button>/, "\n      <button data-board hidden>Leaderboard</button>"],
    [/\n      <button id="open-feedback"[\s\S]*?Install<\/button>/, ""],
    [/\n    <p id="testing">.*<\/p>/, ""],
    ['<button id="open-party" class="bolted">', '<button id="open-party" class="bolted" style="display: none">'],
    [/\n      <!-- Copies the address of the game[\s\S]*?<span id="share-words" role="status"><\/span>/, ""],
    [/\n  <!-- Players write to the makers[\s\S]*?(?=\n  <!-- Racing friends: see party.js -->)/, "\n"],
    ...SKIP.map((name) => [new RegExp(`\\n  <script src="${name.replace(".", "\\.")}(\\?v=\\w+)?"></script>`), ""]),
    ['\n  <script src="game.js"></script>', '\n  <script src="crazygames.js"></script>\n  <script src="game.js"></script>'],
  ],
  "settings.js": [
    [/partyRelay: "[^"]*"/, "partyRelay: null"],
    [/url: "https:[^"]*"/, 'url: ""'],
    [/key: "sb_[^"]*"/, 'key: ""'],
    [/feedbackKey: "[^"]*"/, 'feedbackKey: ""'],
  ],
  "game.js": [
    ["  drawFirst();\n  tutorial.drawNote", "  drawFirst();\n  portal.screen(name);\n  tutorial.drawNote"],
    [/\/\/ New versions of the game show up at once[\s\S]*$/, ""],   // no service worker
  ],
  "sound.js": [
    ["save.sounds.effects ? 1 : 0", "save.sounds.effects && !portal.muted ? 1 : 0", 2],
    ["save.sounds.background ?", "save.sounds.background && !portal.muted ?"],
  ],
  "shark.js": [["      if (t > TIME.bite) markWater(seaNow.blood,", "      if (false) markWater(seaNow.blood,"]],
  "clothes.js": [
    ['"Calvin Gurth"', `"${BOSS}"`],
    ['s.fillText("patagurth"', 's.fillText("gurth boss"'],
    ["Plum patagurth fleece", "Plum fleece"],
    ["Lime patagurth beanie", "Lime beanie"],
    ["Pink patagurth beanie", "Pink beanie"],
    [" La Gurtiva snow boots", " snow boots", 4],
    ["Pink Gurthley goggles", "Pink mirror goggles"],
    ['word: "GURTHLEY"', 'word: "GURTH"'],
    ...(ALEX ? [] : [[/\n  \{ id: "alexchop".*/, ""]]),
  ],
  "boots.js": [['words("LA GURTIVA"', `words("${BOSS}"`, 2], ['words("GURTHA"', 'words("GURTH"']],
  "chalk-bag.js": [['name: "Gurthteryx"', 'name: "Olive and ice"'], ['"GURTHTERYX"', `"${BOSS}"`]],
  "more-clothes.js": [['"CHILL GURTH"', `"${BOSS}"`], ['"GURTHCOSTER"', `"${BOSS}"`]],
  "shop-room.js": [['name: "patagurth"', 'name: "Gurth Cosy"'], ['name: "GURTHTERYX"', 'name: "GURTH PEAK"'], ['name: "GURTHCOSTER"', 'name: "GURTH STREET"']],
  // The energy bar: green and orange, so that it does not look like a real one
  "models.js": [["#1583cf", "#2f7d4a", 2], ["#d8232a", "#e0761f"], ["#12406e", "#1d4a2c"], ['"CHOCOLATE"', '"CRUNCHY"'], ['"CHIP"', '"OATS"']],
  ...(ALEX ? { "alex.js": [['"LA GURTIVA"', `"${BOSS}"`], ['"GURTIVA"', '"GURTH"']] } : { "characters.js": [[/\n  \{\n    \/\/ His face, clothes, bag and shoes are in alex\.js[\s\S]*?\n  \},(?=\n\];)/, ""]] }),
};

function change(name, text) {
  for (const [old, now, times = 1] of CHANGES[name] || []) {
    const found = typeof old === "string" ? text.split(old).length - 1 : [...text.matchAll(new RegExp(old.source, old.flags.replace("g", "") + "g"))].length;
    if (found !== times) throw new Error(`${name}: ${old} is there ${found} times instead of ${times}`);
    text = typeof old === "string" ? text.replaceAll(old, () => now) : text.replace(old, () => now);
  }
  return text;
}

const copy = (source, name) => {
  const target = path.join(to, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (CHANGES[name]) fs.writeFileSync(target, change(name, fs.readFileSync(source, "utf8").replaceAll("\r\n", "\n")));
  else fs.copyFileSync(source, target);
};

copy(path.join(from, "index.html"), "index.html");
const page = fs.readFileSync(path.join(to, "index.html"), "utf8");
const scripts = [...page.matchAll(/<script src="([^"?]+)/g)].map((m) => m[1]).filter((name) => name !== "crazygames.js");
for (const name of scripts) copy(path.join(from, name), name);
for (const name of ["buttons.css", "style.css", "leaderboard.css", "title.webp", "LICENSE.md", "THIRD-PARTY.md", ...fs.readdirSync(from).filter((n) => n.endsWith("-LICENSE.txt") && !/^(peerjs|supabase)/.test(n)),
  ...fs.readdirSync(path.join(from, "buttons")).map((n) => "buttons/" + n)]) copy(path.join(from, name), name);
for (const name of fs.readdirSync(path.join(__dirname, "fonts"))) copy(path.join(__dirname, "fonts", name), "fonts/" + name);
copy(path.join(__dirname, "crazygames.js"), "crazygames.js");
// The small pictures in the shop, made again with the words of this copy: see README.md in this folder
const pictures = path.join(__dirname, "shop-pictures.js");
if (fs.existsSync(pictures)) fs.copyFileSync(pictures, path.join(to, "shop-pictures.js"));
else console.warn("No crazygames/shop-pictures.js yet, so the shop shows the old pictures");

const all = fs.readdirSync(to, { recursive: true }).map((n) => path.join(to, n)).filter((n) => fs.statSync(n).isFile());
console.log(`${all.length} files, ${(all.reduce((sum, n) => sum + fs.statSync(n).size, 0) / 1e6).toFixed(1)} MB in ${to}`);
