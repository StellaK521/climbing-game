// Gives the big files their stamps in index.html, like hair-data.js?v=1a2b3c4d. Phones keep a big file until its
// stamp changes (see fresh.js), so after changing one of them run this, with Node: node stamp.js
// GitHub runs "node stamp.js check" on every change, and it fails when a stamp was forgotten.

const fs = require("fs"), path = require("path"), crypto = require("crypto");

const BIG = 80000;   // bytes. Files that change with nearly every update are better left out, however big
const LEFT_OUT = ["climber.js"];
const page = path.join(__dirname, "index.html"), old = fs.readFileSync(page, "utf8");

const stamped = old.replace(/(<(?:script|img)\b[^>]*?\bsrc=")([\w./-]+)(?:\?v=\w+)?"/g, (all, start, name) => {
  let bytes = fs.readFileSync(path.join(__dirname, name));
  if (name.endsWith(".js")) bytes = Buffer.from(bytes.toString().replaceAll("\r\n", "\n"));   // Windows may end lines differently than the site
  if (bytes.length < BIG || LEFT_OUT.includes(name)) return `${start}${name}"`;
  return `${start}${name}?v=${crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 8)}"`;
});

if (stamped === old) console.log("All stamps are right.");
else if (process.argv[2] === "check") {
  console.error("A big file changed, but its stamp in index.html did not, so phones would keep the old one. Run: node stamp.js");
  process.exit(1);
} else {
  fs.writeFileSync(page, stamped);
  console.log("New stamps written to index.html.");
}
