# The relay

Passes messages between the players of a race. Browsers often cannot connect to each other directly, on phone, school and work networks for example. Everyone can reach this, because it works like a normal website.

It runs on the free plan of Cloudflare Workers. When a day's free use is up, races stop working until the next day, and nothing is charged.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/StellaK521/climbing-game/tree/main/relay)

After that, put its address in `partyRelay` in `settings.js`, starting with `wss://` instead of `https://`.

To try it on your own computer: `npm install`, `npm run dev`, and `partyRelay: "ws://localhost:8787"`.
