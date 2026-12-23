// A service worker: it stands between the game and the internet.
//
// The site lets browsers keep every file for ten minutes without asking for a newer one, so after an update
// a phone could show the old game, or a mix of old and new files. This always asks. A file that has not changed
// is not sent again, so it costs very little.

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

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method === "GET" && new URL(request.url).origin === self.location.origin) e.respondWith(newest(request));   // only the game's own files
});
