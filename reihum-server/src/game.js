// Werwolf-Regeln ohne Netzwerk: verändert nur den übergebenen Raum.
export const TASK = 90;
const NAMES = { wolf: "Werwolf", seer: "Seherin", witch: "Hexe", hunter: "Jäger", vil: "Dorfbewohner" };
const SPECIAL = ["seer", "witch", "hunter"];
export const rnd = (n) => {
  const max = Math.floor(2 ** 32 / n) * n, a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= max);
  return a[0] % n;
};
export const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const DUSK = ["Der Wind heult durch die Gassen, und eine Laterne nach der anderen erlischt.", "Nebel zieht vom Wald herauf. Irgendwo knarrt eine Tür.", "Der Mond steht hoch über den Dächern. In der Ferne heult etwas.", "Es ist still im Dorf. Viel zu still."];
const DAWN = ["Die Sonne geht auf. Alle öffnen die Augen.", "Der Hahn kräht. Das Dorf erwacht, alle öffnen die Augen.", "Graues Licht fällt durch die Fenster. Alle öffnen die Augen."];
const WAKE = { seer: "Seherin, wach auf. Wähle auf deinem Handy eine Person, deren wahres Gesicht du sehen möchtest.", wolf: "Werwölfe, wacht auf. Einigt euch auf euren Handys ohne ein Wort auf euer Opfer.", witch: "Hexe, wach auf. Dein Handy zeigt dir, was in dieser Nacht geschehen ist." };
const REST = { seer: "Seherin, schlaf wieder ein.", wolf: "Werwölfe, schlaft wieder ein.", witch: "Hexe, schlaf wieder ein." };

export const newRoom = (code, game = "wolf") => ({ code, game, used: [], phase: "lobby", players: [], host: null, settings: { wolves: 1, roles: [...SPECIAL], minutes: 4, moles: 1, hint: true, cats: [] }, sayId: 0, say: "", until: 0, left: 0, paused: false });
export const byId = (r, id) => r.players.find((p) => p.id === id);
export const alive = (r) => r.players.filter((p) => p.alive);
export const maxWolves = (n) => Math.max(1, Math.floor((n - 1) / 3));
const role = (r, k) => alive(r).find((p) => p.role === k);

// Neue Ansage und Zeit: erst Vorlesezeit, dann die eigentliche Aufgabe.
export const enter = (r, phase, text, seconds) => {
  Object.assign(r, { phase, say: text, paused: false, left: 0 });
  r.sayId++;
  r.duration = seconds === null ? 0 : (text.length * 0.075 + 1.5 + seconds) * 1000;
};

export function start(r) {
  const n = r.players.length;
  if (n < 5) return "Ihr braucht mindestens 5 Leute.";
  const deck = [...Array(Math.min(r.settings.wolves, maxWolves(n))).fill("wolf"), ...r.settings.roles];
  while (deck.length < n) deck.push("vil");
  const mix = shuffle(deck);
  r.players.forEach((p, i) => Object.assign(p, { role: mix[i], alive: true, ready: false }));
  Object.assign(r, { night: 0, heal: true, poison: true, hunted: false, win: null, dead: [], act: {}, step: null, checked: null });
  enter(r, "roles", "Schaut auf eure Handys und merkt euch eure Rolle. Zeigt sie niemandem.", TASK);
}
function night(r) {
  r.night++;
  Object.assign(r, { act: {}, victim: null, save: false, kill: null, checked: null, step: null });
  r.steps = ["seer", "wolf", "witch"].filter((k) => role(r, k));
  enter(r, "sleep", `Nacht ${r.night}. ${DUSK[(r.night - 1) % DUSK.length]} Alle schließen jetzt die Augen und schlafen ein.`, 5);
}
function nextStep(r) {
  r.step = r.steps.shift() ?? null;
  r.act = {};
  if (r.step) return enter(r, "task", WAKE[r.step], TASK);
  die(r, [...new Set([r.save ? null : r.victim, r.kill].filter(Boolean))], "night");
}
// Meiste Stimmen; bei Gleichstand oder ohne Stimme null.
function tally(votes) {
  const c = {};
  for (const v of Object.values(votes)) c[v] = (c[v] || 0) + 1;
  const s = Object.entries(c).sort((a, b) => b[1] - a[1]);
  return !s.length || (s[1] && s[1][1] === s[0][1]) || s[0][0] === "none" ? null : s[0][0];
}
function endTask(r) {
  if (r.step === "wolf") r.victim = tally(r.act);
  if (r.step === "witch") { if (r.save) r.heal = false; if (r.kill) r.poison = false; }
  r.checked = null;
  enter(r, "rest", REST[r.step], 3);
}
function die(r, ids, when, shot = false) {
  ids.forEach((id) => (byId(r, id).alive = false));
  Object.assign(r, { dead: ids, when, act: {}, step: null });
  const list = ids.map((id) => `${byId(r, id).name} ist tot. Die Rolle war: ${NAMES[byId(r, id).role]}.`).join(" ");
  const intro = shot ? "Ein Schuss fällt." : when === "night" ? DAWN[(r.night - 1) % DAWN.length] : "Das Dorf hat entschieden.";
  const text = `${intro} ${list || (when === "night" ? "Ein Wunder: Niemand ist in dieser Nacht gestorben." : "Heute wird niemand verurteilt.")}`;
  const h = !r.hunted && ids.find((id) => byId(r, id).role === "hunter");
  if (h && alive(r).length) { r.hunted = true; r.hunter = h; return enter(r, "hunter", `${text} Jäger, dein letzter Schuss: Wen nimmst du mit?`, TASK); }
  enter(r, "news", text, 6);
}
function afterNews(r) {
  const a = alive(r), w = a.filter((p) => p.role === "wolf").length;
  r.win = !a.length ? "none" : !w ? "vil" : w >= a.length - w ? "wolf" : null;
  if (r.win) return enter(r, "end", { wolf: "Das Dorf ist gefallen. Die Werwölfe gewinnen!", vil: "Der letzte Werwolf ist besiegt. Das Dorf gewinnt!", none: "Es ist totenstill. Niemand hat überlebt." }[r.win], null);
  if (r.when === "day") return night(r);
  enter(r, "day", `Noch ${a.length} Leute sind am Leben. Wer von euch ist ein Werwolf? Ihr habt ${r.settings.minutes} Minuten Zeit zum Diskutieren.`, r.settings.minutes * 60);
}
// Zeit abgelaufen oder alle fertig: eine Phase weiter.
export function advance(r) {
  switch (r.phase) {
    case "roles": return night(r);
    case "sleep": case "rest": return nextStep(r);
    case "task": return endTask(r);
    case "news": return afterNews(r);
    case "hunter": return r.act[r.hunter] ? die(r, [r.act[r.hunter]], r.when, true) : afterNews(r);
    case "day": r.act = {}; return enter(r, "vote", "Die Zeit der Worte ist vorbei. Stimmt jetzt geheim auf euren Handys ab. Bei Gleichstand stirbt niemand.", TASK);
    case "vote": { const x = tally(r.act); return die(r, x ? [x] : [], "day"); }
  }
}
// Wen darf diese Person gerade antippen?
export function targets(r, p) {
  const a = alive(r);
  if (r.phase === "hunter") return p.id === r.hunter ? a : [];
  if (!p.alive) return [];
  if (r.phase === "vote") return a;
  if (r.phase !== "task" || p.role !== r.step) return [];
  if (r.step === "seer") return r.checked ? [] : a.filter((x) => x !== p);
  if (r.step === "wolf") return a.filter((x) => x.role !== "wolf");
  return r.poison ? a.filter((x) => x.id !== r.victim) : [];
}
// Aktion einer Person. true heißt: Zustand hat sich geändert.
export function action(r, p, m) {
  if (r.paused) return false;
  if (m.t === "ready" && r.phase === "roles") {
    p.ready = true;
    if (r.players.every((x) => x.ready)) advance(r);
    return true;
  }
  const mine = r.phase === "task" && p.alive && p.role === r.step;
  if (m.t === "pick") {
    const ok = targets(r, p).some((x) => x.id === m.id);
    if (r.phase === "vote" && p.alive && (ok || m.id === "none")) {
      r.act[p.id] = m.id;
      if (alive(r).every((x) => r.act[x.id])) advance(r);
      return true;
    }
    if (!ok) return false;
    if (r.phase === "hunter") { r.act[p.id] = m.id; advance(r); return true; }
    if (r.step === "seer") { r.checked = m.id; return true; }
    if (r.step === "witch") { r.kill = r.kill === m.id ? null : m.id; return true; }
    r.act[p.id] = m.id;
    const wolves = alive(r).filter((x) => x.role === "wolf");
    if (wolves.every((x) => r.act[x.id] === m.id)) advance(r);
    return true;
  }
  if (m.t === "save" && mine && r.step === "witch" && r.heal && r.victim) { r.save = !r.save; return true; }
  if (m.t === "done" && mine && r.step !== "wolf") { advance(r); return true; }
  return false;
}
// Gemeinsamer Teil jeder Ansicht; show entscheidet, wessen Rolle sichtbar ist.
export function base(r, p, now, show) {
  return {
    t: "state", code: r.code, game: r.game, phase: r.phase, night: r.night, paused: r.paused, minutes: r.settings.minutes,
    say: { id: r.sayId, text: r.say },
    left: r.paused ? r.left : r.until ? Math.max(0, r.until - now) : 0,
    you: { id: p.id, name: p.name, role: p.role, alive: p.alive, ready: p.ready, host: r.host === p.id },
    players: r.players.map((x) => ({ id: x.id, name: x.name, online: x.online, host: r.host === x.id, alive: x.alive, role: r.phase !== "lobby" && show(x) ? x.role : undefined })),
  };
}
// Nur das, was diese Person wissen darf.
export function view(r, p, now) {
  const v = base(r, p, now, (x) => x === p || !x.alive || r.phase === "end" || (p.role === "wolf" && x.role === "wolf"));
  v.dead = r.dead;
  v.win = r.win;
  v.targets = targets(r, p).map((x) => x.id);
  if (r.phase === "vote") { v.pick = r.act[p.id]; v.voted = Object.keys(r.act).length; }
  if (r.phase === "task" && p.alive && p.role === r.step) {
    v.task = r.step;
    if (r.step === "seer" && r.checked) v.checked = { id: r.checked, wolf: byId(r, r.checked).role === "wolf" };
    if (r.step === "wolf") v.picks = r.act;
    if (r.step === "witch") Object.assign(v, { victim: r.victim, save: r.save, pick: r.kill, heal: r.heal, poison: r.poison });
  }
  return v;
}
