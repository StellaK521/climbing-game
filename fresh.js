// A service worker: it stands between the game and the internet.
//
// The site lets browsers keep every file for ten minutes without asking for a newer one, so after an update
// a phone could show the old game, or a mix of old and new files. This always asks for the newest.
//
// The site also marks every file as new after each update, even the ones that did not change. So the big files,
// nearly all of the download, have a stamp made from their contents in index.html, like hair-data.js?v=1a2b3c4d.
// Those are kept on the phone until their stamp changes. See stamp.js.

const KEPT = "big-files";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function newest(request) {
  const answer = await fetch(request, { cache: "no-cache" }).catch(() => fetch(request));   // no internet: the kept copy will do
  if (!answer.ok) return answer;
  // Browsers also keep files in memory. This tells them to ask here again before they use those.
  const headers = new Headers(answer.headers);
  headers.set("Cache-Control", "no-cache");
  return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
}

const stampOf = (url) => new URL(url).searchParams.get("v");

async function big(request) {
  const kept = await caches.open(KEPT).then((box) => box.match(request.url)).catch(() => {});   // no room or not allowed: download it
  return kept || newest(request);
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;   // only the game's own files
  e.respondWith(stampOf(request.url) ? big(request) : newest(request));
});

// ---------- Keeping the big files ----------

// A file is only kept when its contents fit its stamp, so an old copy can never be kept as if it were the new one
async function keep(box, url) {
  for (const cache of ["force-cache", "no-cache"]) {   // the browser has nearly always just downloaded it
    const answer = await fetch(url, { cache });
    if (!answer.ok) return;
    const bytes = await answer.arrayBuffer();
    const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const stamp = [...sum.subarray(0, 4)].map((n) => n.toString(16).padStart(2, "0")).join("");
    if (stamp !== stampOf(url)) continue;
    await box.put(url, new Response(bytes, { headers: { "Content-Type": answer.headers.get("Content-Type") } }));
    return;
  }
}

// The game sends the addresses of its big files once it has started: see the end of game.js
self.addEventListener("message", (e) => {
  const urls = e.data && e.data.keep;
  if (!urls || !urls.length) return;
  e.waitUntil((async () => {
    const box = await caches.open(KEPT);
    for (const { url } of await box.keys()) if (!urls.includes(url)) await box.delete(url);   // old versions
    for (const url of urls) if (!(await box.match(url))) await keep(box, url);
  })().catch(() => {}));   // no room on the phone: the game works without
});
