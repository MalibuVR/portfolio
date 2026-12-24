import { DurableObject } from "cloudflare:workers";
import * as wolf from "./game.js";
import * as mole from "./mole.js";

const { newRoom, byId } = wolf;
const GAMES = { wolf, mole };
const view = (r, p, now) => r.phase !== "lobby" ? GAMES[r.game].view(r, p, now) : { ...wolf.base(r, p, now, () => false), settings: r.settings, cats: mole.CATS, maxWolves: wolf.maxWolves(r.players.length), maxMoles: mole.maxMoles(r.players.length) };
const advance = (r) => GAMES[r.game].advance(r);

const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const KEEP = 3 * 3600e3; // Räume verschwinden drei Stunden nach der letzten Aktion
const EMPTY = 600e3; // oder zehn Minuten, nachdem während des Spiels alle weg sind.
const code = () => { let s = ""; while (s.length < 5) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += ABC[b % 31]; } return s; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("Origin") || "";
    if (!env.ORIGINS.split(",").includes(origin)) return new Response("Nicht erlaubt", { status: 403 });
    const cors = { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { headers: { ...cors, "Access-Control-Allow-Methods": "POST" } });
    if (req.method === "POST" && url.pathname === "/rooms") {
      // Räume eröffnen darf nur, wer den Schlüssel aus der geschützten Seite hat.
      const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((await req.text()).slice(0, 200)));
      if ([...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("") !== env.CREATE_HASH) return new Response("Nicht erlaubt", { status: 403, headers: cors });
      for (let i = 0; i < 5; i++) {
        const c = code();
        if (await env.ROOMS.get(env.ROOMS.idFromName(c)).create(c, url.searchParams.get("game"))) return Response.json({ code: c }, { headers: cors });
      }
      return new Response("Kein Raum frei", { status: 503, headers: cors });
    }
    const m = url.pathname.match(/^\/rooms\/([A-Z2-9]{5})$/);
    if (m && req.headers.get("Upgrade") === "websocket") return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    return new Response("Nicht gefunden", { status: 404, headers: cors });
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { 
      const r = (await ctx.storage.get("room")) ?? null, n = newRoom("");
      this.r = r && { ...n, ...r, settings: { ...n.settings, cats: [...mole.CATS], ...r.settings } };
    });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  async create(c, game) {
    if (this.r) return false;
    this.r = newRoom(c, GAMES[game] ? game : "wolf");
    this.r.settings.cats = [...mole.CATS];
    await this.commit();
    return true;
  }
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (!this.r) { this.send(server, { t: "error", code: "gone", text: "Diesen Raum gibt es nicht oder nicht mehr." }); server.close(4004, "gone"); }
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  sockets(id) { return this.ctx.getWebSockets().filter((w) => w.readyState === 1 && w.deserializeAttachment()?.id === id); }
  async commit(touch = true) {
    const r = this.r, now = Date.now(), speed = Number(this.env.SPEED || 1);
    if (r.duration !== undefined) { r.until = r.duration ? now + r.duration * speed : 0; delete r.duration; }
    if (touch) r.active = now;
    r.expires = r.active + KEEP * speed;
    await this.ctx.storage.put("room", r);
    await this.ctx.storage.setAlarm(r.until && !r.paused ? Math.min(r.until, r.expires) : r.expires);
    for (const ws of this.ctx.getWebSockets()) {
      const p = byId(r, ws.deserializeAttachment()?.id);
      if (p) this.send(ws, view(r, p, now));
    }
  }
  async alarm() {
    const r = this.r, now = Date.now();
    if (!r) return;
    const empty = !this.ctx.getWebSockets().some((w) => w.readyState === 1 && w.deserializeAttachment()?.id) && now > r.active + EMPTY * Number(this.env.SPEED || 1);
    if (now >= r.expires - 5 || (empty && r.phase !== "lobby")) return this.drop();
    if (r.until && !r.paused && now >= r.until - 5) { advance(r); return this.commit(false); }
    await this.ctx.storage.setAlarm(r.until && !r.paused ? Math.min(r.until, r.expires) : r.expires);
  }
  async drop() {
    this.r = null;
    for (const ws of this.ctx.getWebSockets()) ws.close(4004, "gone");
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
  async webSocketMessage(ws, raw) {
    const r = this.r;
    if (!r || typeof raw !== "string" || raw.length > 500) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    const fail = (text, c = "bad") => this.send(ws, { t: "error", code: c, text });
    if (m.t === "join") {
      if (ws.deserializeAttachment()?.id) return;
      let p = typeof m.token === "string" && m.token && r.players.find((x) => x.token === m.token);
      if (!p) {
        const name = String(m.name ?? "").replace(/[\p{C}]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16);
        if (!name) return fail("Bitte gib einen Namen ein.", "name");
        if (r.phase !== "lobby") return fail("Das Spiel läuft schon. Wartet auf die nächste Runde.", "running");
        if (r.players.length >= 16) return fail("Der Raum ist voll.", "full");
        if (r.players.some((x) => x.name.toLowerCase() === name.toLowerCase())) return fail("Diesen Namen gibt es schon.", "name");
        p = { id: crypto.randomUUID().slice(0, 8), token: crypto.randomUUID(), name };
        r.players.push(p);
        r.host ??= p.id;
      }
      p.online = true;
      ws.serializeAttachment({ id: p.id });
      this.send(ws, { t: "welcome", id: p.id, token: p.token });
      return this.commit();
    }
    const p = byId(r, ws.deserializeAttachment()?.id);
    if (!p) return;
    if (m.t === "claim") { if (!byId(r, r.host)?.online) { r.host = p.id; await this.commit(); } return; }
    if (m.t === "leave" && r.phase === "lobby") { this.remove(p.id); return this.commit(); }
    if (r.host === p.id) {
      if (r.phase === "lobby") {
        if (m.t === "kick" && m.id !== p.id && byId(r, m.id)) { this.remove(m.id); return this.commit(); }
        if (m.t === "settings") {
          const s = r.settings;
          if (Number.isInteger(m.wolves)) s.wolves = Math.min(5, Math.max(1, m.wolves));
          if ([2, 4, 6].includes(m.minutes)) s.minutes = m.minutes;
          if (Array.isArray(m.roles)) s.roles = ["seer", "witch", "hunter"].filter((k) => m.roles.includes(k));
          if (Object.hasOwn(GAMES, m.game)) r.game = m.game;
          if (Number.isInteger(m.moles)) s.moles = Math.min(3, Math.max(1, m.moles));
          if (typeof m.hint === "boolean") s.hint = m.hint;
          if (Array.isArray(m.cats)) { const c = mole.CATS.filter((k) => m.cats.includes(k)); if (c.length) s.cats = c; }
          return this.commit();
        }
      }
      if (r.phase === "lobby" || (r.phase === "end" && r.game === "mole")) {
        if (m.t === "start") {
          const off = r.players.filter((x) => !x.online);
          if (off.length) return fail(`Nicht verbunden: ${off.map((x) => x.name).join(", ")}. Entferne sie oder warte kurz.`);
          const e = GAMES[r.game].start(r);
          return e ? fail(e) : this.commit();
        }
      }
      if (r.phase !== "lobby") {
        if (m.t === "pause" && r.until && !r.paused) { r.left = Math.max(1000, r.until - Date.now()); r.paused = true; return this.commit(); }
        if (m.t === "resume" && r.paused) { r.paused = false; r.until = Date.now() + r.left; return this.commit(); }
        if (m.t === "skip" && ["day", "talk"].includes(r.phase) && !r.paused) { advance(r); return this.commit(); }
        if (m.t === "lobby") {
          this.r = Object.assign(newRoom(r.code, r.game), { used: r.used, host: r.host, settings: r.settings, sayId: r.sayId + 1, players: r.players.map(({ id, token, name, online, score }) => ({ id, token, name, online, score })) });
          return this.commit();
        }
      }
    }
    if (r.phase !== "lobby" && GAMES[r.game].action(r, p, m)) return this.commit();
  }
  remove(id) {
    const r = this.r;
    for (const ws of this.sockets(id)) { this.send(ws, { t: "error", code: "left", text: "Du bist nicht mehr im Raum." }); ws.close(4001, "left"); }
    r.players = r.players.filter((x) => x.id !== id);
    if (r.host === id) r.host = (r.players.find((x) => x.online) ?? r.players[0])?.id ?? null;
  }
  async webSocketClose(ws) {
    try { ws.close(); } catch {}
    const p = this.r && byId(this.r, ws.deserializeAttachment()?.id);
    if (!p || this.sockets(p.id).some((w) => w !== ws)) return;
    p.online = false;
    await this.commit();
  }
  webSocketError(ws) { return this.webSocketClose(ws); }
}
