// Interaktives Replay-Pult im Startbereich und Slomo-Challenge.
// Die Spielszenen sind reine Funktionen der Zeit. Dadurch lässt sich jeder
// Moment beliebig vor- und zurückspulen, ohne etwas aufzuzeichnen.
(() => {
  const en = document.documentElement.lang === "en";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const num = (value, digits) =>
    value.toLocaleString(en ? "en-GB" : "de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const T = en
    ? {
        play: "Play", pause: "Pause", take: "Take to air", back: "Back to live",
        stop: "Pause animation", go: "Resume animation",
        live: "Live on air", replay: "Replay on air", behind: (s) => `${num(s, 2)} s behind live`,
        start: "Start", mark: "Mark now!", next: "Next attack", again: "Play again",
        ready: "Watch the puck", missed: "Missed", exact: "Frame-perfect!",
        late: (n) => `${n} ${n === 1 ? "frame" : "frames"} late`,
        early: (n) => `${n} ${n === 1 ? "frame" : "frames"} early`,
        round: (n) => `Attack ${n} of 3`,
        total: (a) => `Average deviation: ${num(a, 1)} frames.`,
        verdict: [[3, "Ready for air. You could sit at the desk."], [7, "Strong timing. The director is happy."], [15, "Solid. Another shift and it will be spot on."], [Infinity, "Good thing the desk has a jog wheel."]]
      }
    : {
        play: "Abspielen", pause: "Pause", take: "Auf Sendung", back: "Zurück zu Live",
        stop: "Animation anhalten", go: "Animation fortsetzen",
        live: "Live auf Sendung", replay: "Replay auf Sendung", behind: (s) => `${num(s, 2)} s hinter Live`,
        start: "Start", mark: "Jetzt markieren!", next: "Nächster Angriff", again: "Nochmal spielen",
        ready: "Achte auf den Puck", missed: "Verpasst", exact: "Bildgenau!",
        late: (n) => `${n} ${n === 1 ? "Bild" : "Bilder"} zu spät`,
        early: (n) => `${n} ${n === 1 ? "Bild" : "Bilder"} zu früh`,
        round: (n) => `Angriff ${n} von 3`,
        total: (a) => `Durchschnittliche Abweichung: ${num(a, 1)} Bilder.`,
        verdict: [[3, "Sendereif. Du könntest am Pult sitzen."], [7, "Starkes Timing. Die Regie ist zufrieden."], [15, "Solide. Noch eine Schicht, dann sitzt es."], [Infinity, "Gut, dass es am Pult ein Jog-Rad gibt."]]
      };

  // ---------- Spielszenen ----------
  const LENGTH = 10;
  const GOAL_X = 86;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  // Laufwege: [Zeit, x, y]. Puck: Führung durch Spieler oder Flug zu Spieler/Punkt.
  const PLAYS = [
    {
      attack: [
        [[0, 16, 12], [2.2, 50, 11], [4.5, 66, 9], [6, 76, 14], [10, 76, 14]],
        [[0, 12, 42], [2.7, 48, 44], [4.4, 64, 42], [6.4, 74, 18], [10, 76, 18]],
        [[0, 24, 28], [3, 54, 24], [4.8, 74, 19], [6, 78, 11], [10, 79, 11]],
        [[0, 2, 28], [5, 40, 30], [7, 70, 12], [10, 73, 12]]
      ],
      defend: [
        [[0, 40, 18], [2.4, 58, 14], [4.6, 72, 30], [10, 68, 32]],
        [[0, 42, 38], [2.8, 60, 38], [4.6, 73, 38], [10, 72, 42]],
        [[0, 30, 26], [4.8, 62, 28], [10, 60, 28]]
      ],
      puck: [[2.2, 0], [2.7, "to", 1], [4.4, 1], [4.8, "to", 2], [4.95, 2], [5.25, "at", 89, 30.2]]
    },
    {
      attack: [
        [[0, 14, 40], [3.4, 62, 36], [5, 72, 40], [6.4, 76, 44], [10, 76, 44]],
        [[0, 18, 14], [3.4, 60, 18], [4.6, 77, 20], [5.2, 78, 22], [6.6, 74, 41], [10, 74, 41]],
        [[0, 8, 28], [4, 52, 28], [6.8, 72, 45], [10, 72, 45]],
        [[0, 0, 20], [5, 40, 16], [7.4, 68, 41], [10, 70, 41]]
      ],
      defend: [
        [[0, 42, 34], [3.4, 70, 31], [5, 76, 33], [10, 70, 24]],
        [[0, 44, 18], [3.4, 68, 14], [5, 72, 14], [10, 68, 16]],
        [[0, 26, 24], [5, 60, 26], [10, 58, 26]]
      ],
      puck: [[3.5, 0], [3.95, "at", 82, 30], [4.6, "to", 1], [5.15, 1], [5.42, "at", 89, 30.4]]
    },
    {
      attack: [
        [[0, 20, 30], [2.4, 44, 34], [4.6, 66, 32], [5.6, 76, 26], [6.2, 79, 21], [7.6, 78, 10], [10, 78, 10]],
        [[0, 10, 14], [5, 52, 14], [8, 74, 11], [10, 75, 11]],
        [[0, 8, 44], [5, 50, 42], [8.2, 72, 14], [10, 74, 14]],
        [[0, 0, 28], [6, 40, 28], [8.6, 70, 9], [10, 72, 9]]
      ],
      defend: [
        [[0, 34, 36], [2.4, 40, 28], [5.6, 68, 24], [10, 70, 28]],
        [[0, 36, 16], [5.6, 62, 20], [10, 64, 22]],
        [[0, 24, 44], [5.6, 58, 40], [10, 60, 40]]
      ],
      puck: [[6.2, 0], [6.42, "at", 89, 29.8]]
    }
  ];

  const along = (path, t) => {
    let i = 0;
    while (i < path.length - 2 && t > path[i + 1][0]) i += 1;
    const [t0, x0, y0] = path[i];
    const [t1, x1, y1] = path[i + 1];
    const k = clamp((t - t0) / (t1 - t0), 0, 1);
    return [lerp(x0, x1, k), lerp(y0, y1, k)];
  };
  const carried = (play, i, t) => {
    const [x, y] = along(play.attack[i], t);
    return [x + 2.4, y + Math.sin(t * 7) * 0.9];
  };
  const puckAt = (play, t) => {
    let from = 0;
    for (const step of play.puck) {
      if (t <= step[0]) {
        if (typeof step[1] === "number") return carried(play, step[1], t);
        const start = puckAt(play, from);
        const end = step[1] === "to" ? carried(play, step[2], step[0]) : [step[2], step[3]];
        const k = clamp((t - from) / (step[0] - from), 0, 1);
        return [lerp(start[0], end[0], k), lerp(start[1], end[1], k)];
      }
      from = step[0];
    }
    const last = play.puck[play.puck.length - 1];
    return [last[2], last[3]];
  };
  PLAYS.forEach((play) => {
    let t = 0;
    while (puckAt(play, t)[0] < GOAL_X) t += 0.002;
    play.goal = t;
  });
  const split = (time) => {
    const n = Math.floor(time / LENGTH);
    return { play: PLAYS[((n % 3) + 3) % 3], t: time - n * LENGTH, start: n * LENGTH };
  };
  const lastGoal = (time) => {
    const s = split(time);
    return s.t > s.play.goal ? s.start + s.play.goal : s.start - LENGTH + split(s.start - 1).play.goal;
  };

  // ---------- Zeichnen ----------
  const drawScene = (canvas, play, t) => {
    const ctx = canvas.getContext("2d");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const wide = 58;
    const s = w / wide;
    const high = h / s;
    let fx = 0;
    let fy = 0;
    for (let i = -3; i <= 3; i += 1) {
      const p = puckAt(play, clamp(t + i * 0.18, 0, LENGTH));
      fx += p[0] / 7;
      fy += p[1] / 7;
    }
    const cx = clamp(fx + 6, wide / 2 - 6, 100 - wide / 2);
    const cy = high >= 56 ? 28 : clamp(fy, high / 2, 56 - high / 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#121a18";
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(s, 0, 0, s, w / 2 - cx * s, h / 2 - cy * s);

    // Eis mit Bande
    ctx.beginPath();
    ctx.moveTo(-40, 2);
    ctx.lineTo(84, 2);
    ctx.arcTo(98, 2, 98, 16, 14);
    ctx.lineTo(98, 40);
    ctx.arcTo(98, 54, 84, 54, 14);
    ctx.lineTo(-40, 54);
    ctx.closePath();
    ctx.fillStyle = "#dce8e8";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#f2b34f";
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#3f78b5";
    ctx.fillRect(33, 0, 1.4, 56);
    ctx.fillStyle = "#c95347";
    ctx.fillRect(-0.5, 0, 1.2, 56);
    ctx.fillRect(GOAL_X - 0.2, 0, 0.4, 56);
    ctx.strokeStyle = "rgba(201, 83, 71, 0.55)";
    ctx.lineWidth = 0.35;
    [14, 42].forEach((y) => {
      ctx.beginPath();
      ctx.arc(68, y, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#c95347";
      ctx.beginPath();
      ctx.arc(68, y, 0.7, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(GOAL_X, 28, 5.4, Math.PI / 2, -Math.PI / 2);
    ctx.fillStyle = "rgba(80, 150, 200, 0.4)";
    ctx.fill();
    ctx.restore();

    // Tor
    const scored = t >= play.goal;
    if (scored && Math.floor((t - play.goal) * 5) % 2 === 0) {
      const glow = ctx.createRadialGradient(92, 28, 0, 92, 28, 15);
      glow.addColorStop(0, "rgba(230, 60, 45, 0.75)");
      glow.addColorStop(1, "rgba(230, 60, 45, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(76, 12, 24, 32);
    }
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.fillRect(GOAL_X, 24.4, 4.4, 7.2);
    ctx.strokeStyle = "#b92f25";
    ctx.lineWidth = 0.6;
    ctx.strokeRect(GOAL_X, 24.4, 4.4, 7.2);

    // Spieler
    const [px, py] = puckAt(play, t);
    const skater = (x, y, shirt, helmet, r) => {
      const a = Math.atan2(py - y, px - x);
      ctx.fillStyle = "rgba(20, 35, 40, 0.2)";
      ctx.beginPath();
      ctx.ellipse(x + 0.5, y + 0.7, r * 1.1, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#5a4630";
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 3.1, y + Math.sin(a) * 3.1);
      ctx.stroke();
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.8, r * 1.15, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = helmet;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    };
    play.defend.forEach((path, i) => {
      const [x, y] = along(path, t);
      skater(x + Math.sin(t * 1.7 + i) * 0.7, y + Math.cos(t * 2.1 + i) * 0.7, "#b8433a", "#f3e3df", 1.9);
    });
    play.attack.forEach((path) => {
      const [x, y] = along(path, t);
      const hop = t > play.goal + 0.5 ? Math.abs(Math.sin(t * 8 + x)) * 0.6 : 0;
      skater(x, y - hop, "#0d7f68", "#e9fff9", 1.9);
    });
    const look = puckAt(play, clamp(t - 0.22, 0, play.goal - 0.1));
    skater(83, 28 + clamp((look[1] - 28) * 0.22, -2.4, 2.4), "#7d2620", "#f3e3df", 2.2);

    // Puck mit Spur
    for (let i = 5; i >= 0; i -= 1) {
      const p = puckAt(play, Math.max(0, t - i * 0.02));
      ctx.fillStyle = i ? `rgba(10, 14, 14, ${0.24 - i * 0.04})` : "#080b0b";
      ctx.beginPath();
      ctx.arc(p[0], p[1], 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    // Schnitt zwischen zwei Angriffen
    const cut = Math.max(0, 1 - t / 0.25, 1 - (LENGTH - t) / 0.25);
    if (cut > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(7, 8, 7, ${cut})`;
      ctx.fillRect(0, 0, w, h);
    }
  };

  // Zeichnet nur, solange das Element sichtbar ist.
  const whileVisible = (element, frame) => {
    let id = 0;
    let previous = 0;
    const loop = (now) => {
      frame(Math.min(0.1, (now - previous) / 1000), now);
      previous = now;
      id = requestAnimationFrame(loop);
    };
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(id);
      if (entry.isIntersecting) {
        previous = performance.now();
        id = requestAnimationFrame(loop);
      }
    }).observe(element);
  };

  // ---------- Replay-Pult ----------
  const desk = document.querySelector("[data-replay-desk]");
  if (desk && "IntersectionObserver" in window) {
    const $ = (name) => desk.querySelector(`[data-${name}]`);
    const screens = {};
    desk.querySelectorAll("[data-screen]").forEach((monitor) => {
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      monitor.prepend(canvas);
      screens[monitor.dataset.screen] = { monitor, canvas };
    });
    const wheel = $("wheel");
    const speeds = [...desk.querySelectorAll("[data-speed]")];
    const HISTORY = 20;
    let live = 33;
    let head = lastGoal(live) - 1.2;
    let rate = 0.5;
    let playing = false;
    let onAir = "live";
    let autopilot = !reduced;
    let running = !reduced;
    let shown = "";

    const setText = (element, value) => {
      if (element.textContent !== value) element.textContent = value;
    };
    const cue = () => {
      head = lastGoal(live) - 1.2;
    };
    const takeOver = () => {
      autopilot = false;
      desk.classList.add("is-manual");
    };
    const update = () => {
      const other = onAir === "live" ? "replay" : "live";
      const at = { live, replay: head };
      const paint = (name, source) => {
        const s = split(at[source]);
        drawScene(screens[name].canvas, s.play, s.t);
      };
      paint("live", "live");
      paint("replay", "replay");
      paint("program", onAir);
      paint("preview", other);
      screens.live.monitor.classList.toggle("on-air", onAir === "live");
      screens.replay.monitor.classList.toggle("on-air", onAir === "replay");
      wheel.style.setProperty("--turn", `${(head * 180) % 360}deg`);
      setText($("play"), playing ? T.pause : T.play);
      setText($("take"), onAir === "live" ? T.take : T.back);
      setText($("air"), onAir === "live" ? T.live : T.replay);
      setText($("offset"), T.behind(live - head));
      const state = `${rate}`;
      if (state !== shown) {
        shown = state;
        speeds.forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.speed) === rate)));
      }
      wheel.setAttribute("aria-valuenow", String(Math.round((head - live) * 50)));
      wheel.setAttribute("aria-valuetext", T.behind(live - head));
    };
    const jog = (seconds) => {
      takeOver();
      playing = false;
      head = clamp(head + seconds, live - HISTORY, live);
      if (!running) update();
    };

    whileVisible(desk, (dt) => {
      if (!running) return;
      live += dt;
      if (playing) head += dt * rate;
      if (autopilot) {
        const goal = lastGoal(live);
        const since = live - goal;
        if (onAir === "live" && since > 1 && since < 1.4) {
          cue();
          rate = 0.5;
          playing = true;
          onAir = "replay";
        } else if (onAir === "replay" && head > goal + 0.45) {
          onAir = "live";
          playing = false;
        }
      }
      head = clamp(head, live - HISTORY, live);
      update();
    });

    let angle = null;
    const angleOf = (event) => {
      const box = wheel.getBoundingClientRect();
      return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2);
    };
    wheel.addEventListener("pointerdown", (event) => {
      wheel.setPointerCapture(event.pointerId);
      angle = angleOf(event);
      jog(0);
    });
    wheel.addEventListener("pointermove", (event) => {
      if (angle === null) return;
      const now = angleOf(event);
      let delta = now - angle;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      angle = now;
      jog(delta / Math.PI);
    });
    ["pointerup", "pointercancel"].forEach((type) =>
      wheel.addEventListener(type, () => {
        angle = null;
      })
    );
    wheel.addEventListener("keydown", (event) => {
      const step = { ArrowLeft: -0.02, ArrowDown: -0.02, ArrowRight: 0.02, ArrowUp: 0.02, PageDown: -1, PageUp: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      jog(step);
    });

    const setRunning = (value) => {
      running = value;
      setText($("freeze"), running ? T.stop : T.go);
    };
    $("goal").addEventListener("click", () => {
      takeOver();
      setRunning(true);
      cue();
      playing = true;
    });
    $("play").addEventListener("click", () => {
      takeOver();
      setRunning(true);
      playing = !playing;
    });
    $("take").addEventListener("click", () => {
      takeOver();
      setRunning(true);
      onAir = onAir === "live" ? "replay" : "live";
      if (onAir === "replay") playing = true;
    });
    speeds.forEach((button) =>
      button.addEventListener("click", () => {
        takeOver();
        rate = Number(button.dataset.speed);
        if (!running) update();
      })
    );
    $("freeze").addEventListener("click", () => {
      setRunning(!running);
    });
    setRunning(running);
    requestAnimationFrame(update);
    window.addEventListener("resize", () => {
      if (!running) update();
    });
  }

  // ---------- Slomo-Challenge ----------
  const game = document.querySelector("[data-game]");
  if (game && "IntersectionObserver" in window) {
    const canvas = game.querySelector("canvas");
    const button = game.querySelector("[data-game-button]");
    const status = game.querySelector("[data-game-status]");
    const message = game.querySelector("[data-game-message]");
    const slots = [...game.querySelectorAll("[data-game-slot]")];
    const LIMIT = 1.2;
    let phase = "idle";
    let round = 0;
    let order = [0, 1, 2];
    let lead = 0;
    let started = 0;
    let frozen = 3.6;
    let results = [];
    let drawn = "";

    const describe = (n) => (n === null ? T.missed : n === 0 ? T.exact : n > 0 ? T.late(n) : T.early(-n));
    const play = () => PLAYS[order[round]];
    const begin = () => {
      if (phase === "idle" || phase === "done") {
        round = 0;
        results = [];
        order = [0, 1, 2].sort(() => Math.random() - 0.5);
        slots.forEach((slot) => {
          slot.textContent = "–";
        });
      } else {
        round += 1;
      }
      lead = Math.random() * 1.4;
      started = performance.now();
      phase = "running";
      button.textContent = T.mark;
      status.textContent = T.round(round + 1);
      message.textContent = T.ready;
    };
    const finish = (deviation, at) => {
      results.push(deviation);
      frozen = at;
      slots[round].textContent = describe(deviation);
      message.textContent = describe(deviation);
      if (round < 2) {
        phase = "between";
        button.textContent = T.next;
      } else {
        phase = "done";
        const average = results.reduce((sum, n) => sum + (n === null ? 60 : Math.min(60, Math.abs(n))), 0) / 3;
        status.textContent = `${T.total(average)} ${T.verdict.find(([max]) => average <= max)[1]}`;
        button.textContent = T.again;
      }
    };
    const timeAt = (now) => lead + (now - started) / 1000;
    const press = (stamp) => {
      if (phase !== "running") {
        begin();
        return;
      }
      const t = timeAt(stamp);
      if (t < lead + 0.4) return;
      finish(Math.round((t - play().goal) * 50), t);
    };
    // Schon beim Drücken zählen, nicht erst beim Loslassen.
    let pressed = false;
    let keyed = false;
    button.addEventListener("pointerdown", (event) => {
      pressed = event.button === 0 && phase === "running";
      if (!pressed) return;
      press(event.timeStamp);
    });
    button.addEventListener("pointercancel", () => {
      pressed = false;
    });
    button.addEventListener("click", (event) => {
      if (pressed) {
        pressed = false;
        return;
      }
      press(event.timeStamp);
    });
    button.addEventListener("keydown", (event) => {
      if ((event.key === " " || event.key === "Enter") && phase === "running") {
        event.preventDefault();
        if (event.repeat) return;
        keyed = true;
        press(event.timeStamp);
      }
    });
    button.addEventListener("keyup", (event) => {
      if (keyed) event.preventDefault();
      keyed = false;
    });
    canvas.addEventListener("pointerdown", (event) => {
      if (phase === "running") press(event.timeStamp);
    });

    whileVisible(game, (dt, now) => {
      let t = frozen;
      if (phase === "running") {
        t = timeAt(now);
        if (t > play().goal + LIMIT) {
          finish(null, play().goal);
          t = frozen;
        }
      }
      const key = `${phase}${round}${t}${canvas.clientWidth}`;
      if (key === drawn) return;
      drawn = key;
      drawScene(canvas, play(), clamp(t, 0, LENGTH));
    });
    button.textContent = T.start;
  }

  // ---------- Leistung anfragen ----------
  document.querySelectorAll("[data-request]").forEach((link) => {
    link.addEventListener("click", () => {
      const box = document.querySelector(`input[name="Position"][value="${link.dataset.request}"]`);
      if (box) box.checked = true;
    });
  });
})();
