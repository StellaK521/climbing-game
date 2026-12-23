// Connects the players of a race through a relay (the relay folder), when their browsers cannot connect directly.
// It has the same buttons and handles as PeerJS, as far as party.js uses them, so party.js works with either.

class RelayPeer {
  constructor(id) {
    this.key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    this.id = id || this.key.slice(0, 10);
    this.links = {};        // for the host: by id. For the others only "host".
    this.heard = {};
    this.waiting = [];      // messages that must arrive, for when the connection is back
    this.batch = [];
    if (id) this.dial(id);
    else setTimeout(() => this.tell("open"));   // joining starts with connect()
  }
  on(what, act) { this.heard[what] = act; }
  tell(what, about) { if (!this.destroyed) this.heard[what]?.(about); }

  connect(id) {
    const link = this.links.host = new RelayLink(this, "host");
    this.dial(id);
    return link;
  }

  dial(id) {
    const host = this.id === id, code = id.slice(PARTY_ID.length);
    let socket;
    try { socket = this.socket = new WebSocket(`${SETTINGS.partyRelay}/party/${code}?key=${this.key}${host ? "&host" : ""}`); }
    catch (e) { setTimeout(() => this.tell("error", { type: "network" })); return; }   // not a proper address
    socket.onmessage = ({ data }) => { if (socket === this.socket) this.got(data, host); };
    socket.onclose = ({ code: why }) => {
      if (socket !== this.socket || this.destroyed) return;
      if (this.ready && why !== 4010 && why !== 4004) { setTimeout(() => { if (!this.destroyed) this.dial(id); }, Math.min(500 * 2 ** this.tries++, 15000)); return; }   // a hiccup: party.js gives up after a while
      if (this.ready) this.links.host?.ended();
      else this.tell("error", { type: { 4009: "unavailable-id", 4004: "peer-unavailable", 4005: "host-away", 4006: "party-full" }[why] || "network" });
    };
  }

  got(data, host) {
    const kind = data[0], words = data.slice(1);
    if (kind === "=") {
      const first = !this.ready;
      this.ready = true;
      this.tries = 0;
      for (const w of this.waiting.splice(0)) this.socket.send(w);
      if (!first) return;
      if (host) {
        this.tell("open");
        this.beat = setInterval(() => { if (this.socket.readyState === 1) this.socket.send("ping"); }, 25000);   // quiet connections get closed
      } else { this.links.host.open = true; this.links.host.tell("open"); }
    } else if (kind === "+" && !this.links[words]) {
      const link = this.links[words] = new RelayLink(this, words);
      link.open = true;
      this.tell("connection", link);
    } else if (kind === "-") this.links[words]?.ended();
    else if (kind === "m") {
      const cut = host ? words.indexOf("\n") : -1, link = this.links[host ? words.slice(0, cut) : "host"];
      let m;
      try { m = JSON.parse(words.slice(cut + 1)); } catch (e) { return; }
      if (typeof m?.pose === "string") m.pose = Uint8Array.from(atob(m.pose), (c) => c.charCodeAt(0));
      link?.tell("data", m);
    }
  }

  // The same message for several players goes out once
  send(to, m) {
    const last = this.batch[this.batch.length - 1];
    if (last?.m === m) { last.to.push(to); return; }
    this.batch.push({ to: [to], m });
    if (this.batch.length === 1) queueMicrotask(() => this.flush());
  }
  flush() {
    for (const { to, m } of this.batch.splice(0)) {
      const live = m.t === "pose" || m.t === "at" || m.t === "state";   // the next one is on its way, so these may get lost
      const words = JSON.stringify(m.pose ? { ...m, pose: btoa(String.fromCharCode(...new Uint8Array(m.pose.buffer || m.pose))) } : m);
      const line = (live ? "." : "!") + (this.links.host ? "" : to.join() + "\n") + words;
      if (this.ready && this.socket.readyState === 1) this.socket.send(line);
      else if (!live) this.waiting.push(line);
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.flush();
    this.destroyed = true;
    clearInterval(this.beat);
    if (this.socket?.readyState === 1) this.socket.send("end");
    this.socket?.close();
  }
}

// One player at the other end
class RelayLink {
  constructor(relay, peer) { Object.assign(this, { relay, peer, open: false, heardBy: {} }); }
  on(what, act) { this.heardBy[what] = act; }
  tell(what, about) { if (!this.relay.destroyed) this.heardBy[what]?.(about); }
  get dataChannel() { return this.relay.socket; }
  send(m) { this.relay.send(this.peer, m); }
  ended() {
    if (!this.open) return;
    this.open = false;
    if (this.relay.links[this.peer] === this) delete this.relay.links[this.peer];
    this.tell("close");
  }
  close() {
    if (this.open && this.peer !== "host" && this.relay.socket.readyState === 1) { this.relay.flush(); this.relay.socket.send("x" + this.peer); }
    this.ended();
  }
}
