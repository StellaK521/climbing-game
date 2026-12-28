// Makes the test page for other ways of aiming on a phone: a whole copy of the game in one folder, with a button to
// change the way (try.js). It is not part of the game, which stays as it is while SETTINGS.steer is false.
//   node try/build.js <folder>

const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), out = path.resolve(process.argv[2] || "");
if (!process.argv[2] || out === root) { console.error("Name an empty folder: node try/build.js <folder>"); process.exit(1); }

const swap = (text, from, to) => { if (!text.includes(from)) throw new Error("index.html no longer has " + from); return text.replace(from, to); };
let page = fs.readFileSync(path.join(root, "index.html"), "utf8");
page = page.replace(/^ *<(meta (property|name)="(og:(?!url)|twitter:)|link rel="manifest"|link rel="(icon|apple)).*\n/gm, "").replace(/^ *<!-- (On the home screen|What chats).*\n/gm, "");
page = page.replace(/\?v=\w+"/g, '"');   // the stamps are for fresh.js, which this page does not have
page = swap(page, ", viewport-fit=cover", "");
page = swap(page, "<title>Dyno Dash</title>", "<title>Dyno Dash controls test</title>");
page = page.replace(/<meta name="claude:search" content="[^"]*">/, '<meta name="claude:search" content="A test copy of a 3D climbing game, for trying other touch controls on a phone. You hold a round button, slide your thumb to move a small circle to the next hold, and let go on green. A button changes between three ways of aiming.">');
page = swap(page, '<link rel="stylesheet" href="leaderboard.css">', '<link rel="stylesheet" href="leaderboard.css">\n  <link rel="stylesheet" href="try.css">');
page = swap(page, '<script src="save.js"></script>', '<script src="save.js"></script>\n  <script src="before.js"></script>');
page = swap(page, "</body>", '  <script src="try.js"></script>\n</body>');

fs.mkdirSync(path.join(out, "buttons"), { recursive: true });
fs.writeFileSync(path.join(out, "index.html"), page);
const files = [...page.matchAll(/(?:src|href)="([\w./-]+\.(?:js|css|webp))"/g)].map((m) => m[1]);
for (const name of fs.readdirSync(path.join(root, "buttons"))) files.push("buttons/" + name);
for (const name of new Set(files)) {
  const own = path.join(__dirname, name);
  fs.copyFileSync(fs.existsSync(own) ? own : path.join(root, name), path.join(out, name));
}
console.log(`${new Set(files).size + 1} files in ${out}`);
