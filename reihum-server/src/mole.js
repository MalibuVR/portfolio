// Maulwurf-Regeln ohne Netzwerk: verändert nur den übergebenen Raum.
import { TASK, rnd, shuffle, enter, byId, base } from "./game.js";
import { WORDS } from "./words.js";
export const CATS = Object.keys(WORDS);
export const maxMoles = (n) => Math.max(1, Math.min(3, Math.floor((n - 1) / 2)));

export function start(r) {
  const n = r.players.length, s = r.settings;
  if (n < 3) return "Ihr braucht mindestens 3 Leute.";
  const all = s.cats.flatMap((c) => WORDS[c]);
  let pool = all.filter((w) => !r.used.includes(w[0]));
  if (!pool.length) { r.used = r.used.filter((u) => !all.some((w) => w[0] === u)); pool = all; }
  [r.word, r.tip] = pool[rnd(pool.length)];
  r.used.push(r.word);
  const moles = shuffle(r.players).slice(0, Math.min(s.moles, maxMoles(n)));
  r.players.forEach((p) => Object.assign(p, { role: moles.includes(p) ? "mole" : "crew", ready: false, score: p.score || 0 }));
  Object.assign(r, { count: moles.length, first: r.players[rnd(n)].id, act: {}, caught: null });
  enter(r, "roles", "Schaut auf eure Handys. Wer das geheime Wort nicht sieht, ist der Maulwurf.", TASK);
}
export function advance(r) {
  const name = byId(r, r.first)?.name;
  if (r.phase === "roles") return enter(r, "talk", `${name} fängt an. Reihum sagt jeder ein Wort, das zum geheimen Wort passt. Danach diskutiert ihr.`, r.settings.minutes * 60);
  if (r.phase === "talk") { r.players.forEach((p) => (p.ready = false)); return enter(r, "mvote", "Die Zeit ist um. Stimmt jetzt geheim auf euren Handys ab: Wer ist der Maulwurf?", TASK); }
  if (r.phase !== "mvote") return;
  const c = {};
  for (const v of Object.values(r.act)) for (const id of v) c[id] = (c[id] || 0) + 1;
  // Verdächtigt sind die Meistgenannten; bei Gleichstand um den letzten Platz fällt der weg.
  const s = Object.entries(c).sort((a, b) => b[1] - a[1]), limit = s[r.count]?.[1] ?? 0;
  r.votes = c;
  r.caught = s.slice(0, r.count).filter((x) => x[1] > limit).map((x) => x[0]);
  const moles = r.players.filter((p) => p.role === "mole"), free = moles.filter((p) => !r.caught.includes(p.id));
  r.players.forEach((p) => (p.score += p.role === "mole" ? (free.includes(p) ? 2 : 0) : free.length ? 0 : 1));
  const names = moles.map((p) => p.name).join(" und ");
  enter(r, "end", `${!free.length ? "Erwischt!" : free.length < moles.length ? "Nur zum Teil erwischt!" : "Entkommen!"} ${moles.length > 1 ? "Die Maulwürfe waren" : "Der Maulwurf war"} ${names}. Das geheime Wort war ${r.word}.`, null);
}
export function action(r, p, m) {
  if (r.paused) return false;
  if (m.t === "ready" && r.phase === "roles") {
    p.ready = true;
    if (r.players.every((x) => x.ready)) advance(r);
    return true;
  }
  if (r.phase !== "mvote" || p.ready) return false;
  if (m.t === "pick" && m.id !== p.id && byId(r, m.id)) {
    const v = r.act[p.id] || [];
    r.act[p.id] = v.includes(m.id) ? v.filter((x) => x !== m.id) : [...v, m.id].slice(-r.count);
    return true;
  }
  if (m.t === "done" && r.act[p.id]?.length === r.count) {
    p.ready = true;
    if (r.players.every((x) => x.ready)) advance(r);
    return true;
  }
  return false;
}
export function view(r, p, now) {
  const end = r.phase === "end", v = base(r, p, now, (x) => x === p || end);
  Object.assign(v, { count: r.count, first: r.first, votedCount: r.players.filter((x) => x.ready).length });
  v.players.forEach((x) => (x.score = byId(r, x.id).score));
  if (p.role === "crew" || end) v.word = r.word;
  else if (r.settings.hint) v.tip = r.tip;
  if (r.phase === "mvote") { v.targets = r.players.filter((x) => x !== p).map((x) => x.id); v.picks = r.act[p.id] || []; }
  if (end) Object.assign(v, { caught: r.caught, votes: r.votes });
  return v;
}
