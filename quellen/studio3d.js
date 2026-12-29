// 3D-Regie im Startbereich. Wird mit esbuild zu ../studio3d.js gebaut, siehe LIESMICH.md.
// Die Logik bleibt in replay.js. Hier werden nur Zustand gezeichnet und die
// vorhandenen Bedienelemente unsichtbar über die 3D-Modelle gelegt.
import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry,
  DirectionalLight, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, PointLight, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2,
  Vector3, WebGLRenderer
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const GREEN = 0x20d0a7;
const RED = 0xe0483b;
const AMBER = 0xf2b34f;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FONT = "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

export default function start(desk) {
  const en = document.documentElement.lang === "en";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const api = desk.replay;
  const wall = desk.querySelector(".monitor-wall");
  const panel = desk.querySelector(".replay-desk");
  const wheel = desk.querySelector("[data-wheel]");
  const buttons = ["goal", "play", "take"].map((name) => desk.querySelector(`[data-${name}]`));
  const homes = [wheel, ...buttons].map((element) => ({ element, parent: element.parentNode, next: element.nextSibling }));

  const stage = document.createElement("div");
  stage.className = "studio";
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute("aria-hidden", "true");
  stage.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.5, 60);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const metal = (color, roughness = 0.45, metalness = 0.55) => new MeshStandardMaterial({ color, roughness, metalness });
  const glow = (color, intensity = 1) => new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35 });
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  scene.add(new AmbientLight(0x9fc4ba, 0.35));
  const key = new DirectionalLight(0xfff2dc, 1.5);
  key.position.set(-3, 7, 6);
  scene.add(key);
  const mood = new PointLight(GREEN, 14, 9);
  mood.position.set(0, 2.2, 1.6);
  scene.add(mood);

  // ---------- Monitorwand ----------
  const screens = {};
  const rack = metal(0x141814, 0.6);
  const bezel = metal(0x1d221e, 0.4);
  const place = { live: [-1, 1], replay: [1, 1], program: [-1, 0], preview: [1, 0] };
  const names = { live: "LIVE", replay: "REPLAY A", program: "PGM", preview: "PREVIEW" };
  for (const [name, [side, row]] of Object.entries(place)) {
    const unit = new Group();
    unit.position.set(side * 1.6, 1.98 + row * 1.96, -1.45);
    unit.rotation.set(row ? 0.07 : -0.03, -side * 0.16, 0);
    scene.add(unit);
    add(unit, new RoundedBoxGeometry(3.1, 1.88, 0.2, 4, 0.07), bezel);
    add(unit, new BoxGeometry(2.2, 1.1, 0.24), rack, 0, 0, -0.18);
    const source = api.screens[name].canvas;
    const texture = new CanvasTexture(source);
    texture.colorSpace = SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = 1006;
    add(unit, new PlaneGeometry(2.9, 1.63), new MeshBasicMaterial({ map: texture, color: 0xc4c8c6, toneMapped: false }), 0, 0.05, 0.104);
    const tally = glow(name === "program" ? RED : GREEN, 0.1);
    add(unit, new BoxGeometry(2.9, 0.045, 0.03), tally, 0, -0.85, 0.105);
    const plate = document.createElement("canvas");
    plate.width = 256;
    plate.height = 64;
    const label = new CanvasTexture(plate);
    label.colorSpace = SRGBColorSpace;
    add(unit, new PlaneGeometry(0.92, 0.23), new MeshBasicMaterial({ map: label, toneMapped: false, transparent: true }), -0.97, -0.61, 0.11);
    screens[name] = { texture, tally, plate, label, mode: "" };
  }
  add(scene, new BoxGeometry(0.28, 4.2, 0.28), rack, 0, 2.1, -1.9);

  // Torlampe
  const lampGlass = new MeshStandardMaterial({ color: 0x7c1a12, emissive: RED, emissiveIntensity: 0.05, roughness: 0.2 });
  add(scene, new CylinderGeometry(0.27, 0.3, 0.12, 32), rack, 0, 4.94, -1.5);
  add(scene, new SphereGeometry(0.24, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lampGlass, 0, 4.99, -1.5);
  const lampLight = new PointLight(0xff3a28, 0, 9);
  lampLight.position.set(0, 4.9, -0.7);
  scene.add(lampLight);

  // ---------- Pult ----------
  const board = new Group();
  board.position.set(0, 0.05, 1.55);
  board.rotation.x = 0.46;
  scene.add(board);
  add(board, new RoundedBoxGeometry(6.5, 0.5, 3.6, 5, 0.16), metal(0x1a1f1b, 0.5, 0.65));
  add(board, new RoundedBoxGeometry(6.22, 0.06, 3.32, 3, 0.03), metal(0x101310, 0.75, 0.3), 0, 0.245, 0);

  // Anzeige
  const lcd = document.createElement("canvas");
  lcd.width = 1024;
  lcd.height = 92;
  const lcdMap = new CanvasTexture(lcd);
  lcdMap.colorSpace = SRGBColorSpace;
  add(board, new RoundedBoxGeometry(5.9, 0.08, 0.6, 3, 0.03), bezel, 0, 0.29, -1.26);
  const lcdFace = add(board, new PlaneGeometry(5.74, 0.5), new MeshBasicMaterial({ map: lcdMap, toneMapped: false }), 0, 0.335, -1.26);
  lcdFace.rotation.x = -Math.PI / 2;

  // Jog-Rad
  const WHEEL = { x: -1.88, z: 0.36, r: 1.06 };
  const jog = new Group();
  jog.position.set(WHEEL.x, 0.27, WHEEL.z);
  board.add(jog);
  const ring = add(jog, new TorusGeometry(1.13, 0.035, 12, 64), glow(GREEN, 0.9), 0, 0.03, 0);
  ring.rotation.x = Math.PI / 2;
  const disc = new Group();
  jog.add(disc);
  const profile = [[0, 0.24], [0.68, 0.24], [0.78, 0.29], [0.96, 0.29], [1.04, 0.22], [1.06, 0]].reverse().map(([x, y]) => new Vector2(x, y));
  add(disc, new LatheGeometry(profile, 72), metal(0x8d978f, 0.38, 0.55));
  const rib = new BoxGeometry(0.035, 0.18, 0.05);
  const ribs = metal(0x3c433e, 0.7, 0.2);
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    const bar = add(disc, rib, ribs, Math.cos(a) * 1.05, 0.11, Math.sin(a) * 1.05);
    bar.rotation.y = -a;
  }
  const dimple = add(disc, new SphereGeometry(0.17, 24, 12), metal(0x141714, 0.5, 0.4), 0, 0.27, -0.52);
  dimple.scale.y = 0.35;
  const mark = add(disc, new CircleGeometry(0.055, 24), new MeshBasicMaterial({ color: GREEN, toneMapped: false }), 0, 0.341, -0.52);
  mark.rotation.x = -Math.PI / 2;

  // Tasten
  const caps = buttons.map((button, i) => {
    const color = [GREEN, AMBER, RED][i];
    const cap = new Group();
    cap.position.set(0.6, 0.27, -0.5 + i * 0.86);
    board.add(cap);
    add(board, new RoundedBoxGeometry(2.22, 0.06, 0.8, 3, 0.03), bezel, 0.6, 0.28, -0.5 + i * 0.86);
    const material = new MeshStandardMaterial({ color: new Color(color).multiplyScalar(0.42), emissive: color, emissiveIntensity: 0.22, roughness: 0.28, metalness: 0.05 });
    add(cap, new RoundedBoxGeometry(2.04, 0.34, 0.66, 5, 0.1), material, 0, 0.14, 0);
    const face = document.createElement("canvas");
    face.width = 512;
    face.height = 164;
    const map = new CanvasTexture(face);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const top = add(cap, new PlaneGeometry(1.95, 0.625), new MeshBasicMaterial({ map, transparent: true, toneMapped: false }), 0, 0.315, 0);
    top.rotation.x = -Math.PI / 2;
    return { button, cap, material, face, map, text: "", down: 0, center: new Vector3(0.6, 0.5, -0.5 + i * 0.86) };
  });

  // Slomo-Hebel
  const LEVER = { x: 2.5, back: -0.62, front: 1.34 };
  add(board, new RoundedBoxGeometry(0.94, 0.06, 2.5, 3, 0.03), bezel, LEVER.x, 0.28, 0.36);
  add(board, new BoxGeometry(0.12, 0.03, 2.1), new MeshBasicMaterial({ color: 0x030403 }), LEVER.x, 0.305, 0.36);
  for (let i = 0; i <= 4; i += 1) {
    add(board, new BoxGeometry(i % 2 ? 0.12 : 0.2, 0.012, 0.025), new MeshBasicMaterial({ color: 0xd8d3c7 }), LEVER.x + 0.3, 0.315, LEVER.front - (i / 4) * (LEVER.front - LEVER.back));
  }
  const lever = new Group();
  board.add(lever);
  add(lever, new BoxGeometry(0.09, 0.5, 0.12), metal(0x9aa39d, 0.3, 0.9), 0, 0.5, 0);
  const grip = add(lever, new CylinderGeometry(0.13, 0.13, 0.78, 24), metal(0x202521, 0.55, 0.3), 0, 0.76, 0);
  grip.rotation.z = Math.PI / 2;
  [-0.4, 0.4].forEach((x) => {
    const end = add(lever, new CylinderGeometry(0.132, 0.132, 0.05, 24), glow(AMBER, 0.6), x, 0.76, 0);
    end.rotation.z = Math.PI / 2;
  });

  // Hebel als echtes, auch per Tastatur bedienbares Element
  const slider = document.createElement("div");
  slider.className = "studio-lever";
  slider.tabIndex = 0;
  slider.setAttribute("role", "slider");
  slider.setAttribute("aria-orientation", "vertical");
  slider.setAttribute("aria-label", en ? "Replay speed" : "Geschwindigkeit des Replays");
  slider.setAttribute("aria-valuemin", "10");
  slider.setAttribute("aria-valuemax", "100");
  const setRate = (value) => api.setRate(clamp(Math.round(value * 100) / 100, 0.1, 1));
  let grab = null;
  slider.addEventListener("pointerdown", (event) => {
    slider.setPointerCapture(event.pointerId);
    grab = { y: event.clientY, rate: api.state().rate };
  });
  slider.addEventListener("pointermove", (event) => {
    if (grab) setRate(grab.rate + ((grab.y - event.clientY) / (slider.offsetHeight * 0.74)) * 0.9);
  });
  ["pointerup", "pointercancel"].forEach((type) => slider.addEventListener(type, () => (grab = null)));
  slider.addEventListener("keydown", (event) => {
    const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[event.key];
    if (!step) return;
    event.preventDefault();
    setRate(api.state().rate + step);
  });

  // ---------- Kamera ----------
  const view = { yaw: reduced ? 0 : -0.75, pitch: 0.3, zoom: reduced ? 1 : 1.35 };
  const goal = { yaw: 0, pitch: 0.3 };
  const hover = { x: 0, y: 0 };
  const TARGET = new Vector3(0, 1.9, 0.6);
  let touched = false;
  let drag = null;
  const onMove = (event) => {
    if (event.pointerType !== "mouse" || drag) return;
    hover.x = (event.clientX / window.innerWidth) * 2 - 1;
    hover.y = (event.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  renderer.domElement.addEventListener("pointerdown", (event) => {
    renderer.domElement.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, yaw: goal.yaw, pitch: goal.pitch };
    touched = true;
  });
  renderer.domElement.addEventListener("pointermove", (event) => {
    if (!drag) return;
    goal.yaw = clamp(drag.yaw - (event.clientX - drag.x) * 0.006, -0.85, 0.85);
    if (event.pointerType === "mouse") goal.pitch = clamp(drag.pitch + (event.clientY - drag.y) * 0.004, 0.06, 0.85);
  });
  ["pointerup", "pointercancel"].forEach((type) => renderer.domElement.addEventListener(type, () => (drag = null)));

  let size = "";
  const resize = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || size === `${w}x${h}`) return false;
    size = `${w}x${h}`;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    return true;
  };

  // Abstand, bei dem Wand und Pult aus jedem Winkel ganz im Bild sind
  scene.updateMatrixWorld(true);
  const edge = [-3.25, 3.25].flatMap((x) => [-1.8, 1.8].flatMap((z) => [-0.25, 0.6].map((y) => board.localToWorld(new Vector3(x, y, z)))));
  [-3.2, 3.2].forEach((x) => edge.push(new Vector3(x, 4.9, -1.2), new Vector3(x, 1, -1.1)));
  edge.push(new Vector3(0, 5.25, -1.5));
  edge.forEach((corner) => corner.sub(TARGET));
  const fit = () => {
    const up = Math.tan((camera.fov * Math.PI) / 360) * 0.985;
    const side = up * camera.aspect;
    const [sy, cy, sp, cp] = [Math.sin(view.yaw), Math.cos(view.yaw), Math.sin(view.pitch), Math.cos(view.pitch)];
    return Math.max(...edge.map((c) => {
      const ahead = c.x * sy + c.z * cy;
      return c.y * sp + ahead * cp + Math.max(Math.abs(c.x * cy - c.z * sy) / side, Math.abs(c.y * cp - ahead * sp) / up);
    }));
  };

  // Bedienelemente über die Modelle legen
  const point = new Vector3();
  const cover = (element, corners) => {
    let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
    corners.forEach(([x, y, z]) => {
      board.localToWorld(point.set(x, y, z)).project(camera);
      const px = ((point.x + 1) / 2) * stage.clientWidth;
      const py = ((1 - point.y) / 2) * stage.clientHeight;
      l = Math.min(l, px);
      r = Math.max(r, px);
      t = Math.min(t, py);
      b = Math.max(b, py);
    });
    Object.assign(element.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
  };
  const box = (x, z, w, d, y0 = 0.3, y1 = 0.6) => [-1, 1].flatMap((a) => [-1, 1].flatMap((c) => [y0, y1].map((y) => [x + (a * w) / 2, y, z + (c * d) / 2])));
  const circle = [...Array(12).keys()].map((i) => [WHEEL.x + Math.cos((i / 6) * Math.PI) * WHEEL.r, 0.5, WHEEL.z + Math.sin((i / 6) * Math.PI) * WHEEL.r]);
  const layout = () => {
    cover(wheel, circle);
    caps.forEach((c, i) => cover(c.button, box(0.6, -0.5 + i * 0.86, 2.04, 0.68)));
    cover(slider, box(LEVER.x, 0.36, 0.9, 2.4, 0.3, 0.8));
  };

  // ---------- Zeichnen ----------
  const text = (canvas, map, value, { size: s = 64, color = "#fff", back = null, align = "center" }) => {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (back) {
      c.fillStyle = back;
      c.fillRect(0, 0, canvas.width, canvas.height);
    }
    c.fillStyle = color;
    c.textBaseline = "middle";
    c.textAlign = align;
    let f = s;
    do {
      c.font = `800 ${f}px ${FONT}`;
      f -= 2;
    } while (c.measureText(value).width > canvas.width * 0.92 && f > 20);
    c.fillText(value, align === "left" ? canvas.width * 0.03 : canvas.width / 2, canvas.height / 2 + s * 0.05);
    map.needsUpdate = true;
  };
  let lcdText = "";
  let frame = 0;
  let last = "";
  let previous = performance.now();
  const status = desk.querySelector("[data-air]");
  const offset = desk.querySelector("[data-offset]");

  const render = (now) => {
    frame = requestAnimationFrame(render);
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    const s = api.state();
    const sized = resize();
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 4.2);
    const sway = !touched && !reduced && s.running ? Math.sin(now / 2600) * 0.07 : 0;
    view.yaw += (goal.yaw + sway + hover.x * 0.14 - view.yaw) * ease;
    view.pitch += (goal.pitch + hover.y * 0.05 - view.pitch) * ease;
    view.zoom += (1 - view.zoom) * ease * 0.7;
    if (caps.some((c) => c.down > 0.01)) last = "";
    const state = [view.yaw.toFixed(4), view.pitch.toFixed(4), view.zoom.toFixed(4), s.live, s.head, s.rate, s.onAir, s.playing, buttons.some((b) => b.matches(":active,:hover"))].join();
    if (state === last && !sized) return;
    last = state;

    const d = fit() * view.zoom;
    camera.position.set(Math.sin(view.yaw) * Math.cos(view.pitch) * d, TARGET.y + Math.sin(view.pitch) * d, TARGET.z + Math.cos(view.yaw) * Math.cos(view.pitch) * d);
    camera.lookAt(TARGET);
    camera.updateMatrixWorld();

    disc.rotation.y = -s.head * Math.PI;
    lever.position.set(LEVER.x, 0, LEVER.front - ((s.rate - 0.1) / 0.9) * (LEVER.front - LEVER.back));
    slider.setAttribute("aria-valuenow", String(Math.round(s.rate * 100)));
    caps.forEach((c, i) => {
      const pressed = c.button.matches(":active") ? 1 : 0;
      c.down += (pressed - c.down) * (reduced ? 1 : 0.35);
      c.cap.position.y = 0.27 - c.down * 0.13;
      const lit = (i === 1 && s.playing) || (i === 2 && s.onAir === "replay");
      c.material.emissiveIntensity = 0.2 + (lit ? 0.75 : 0) + (c.button.matches(":hover") ? 0.15 : 0) + c.down * 0.5;
      if (c.text !== c.button.textContent) {
        c.text = c.button.textContent;
        text(c.face, c.map, c.text, { size: 68, color: i === 2 ? "#fff" : "#04140f" });
      }
    });
    for (const [name, m] of Object.entries(screens)) {
      m.texture.needsUpdate = true;
      const mode = name === "program" || name === s.onAir ? "air" : name === "preview" ? "next" : "off";
      if (mode === m.mode) continue;
      m.mode = mode;
      m.tally.color.set(mode === "air" ? RED : GREEN);
      m.tally.emissive.set(mode === "air" ? RED : GREEN);
      m.tally.emissiveIntensity = mode === "off" ? 0.04 : 1.6;
      text(m.plate, m.label, names[name], { size: 38, back: mode === "air" ? "#a93b30" : "rgba(7,8,7,.85)" });
    }
    const flash = s.sinceGoal < 2.4 && s.running ? (Math.sin(s.sinceGoal * 14) + 1) / 2 : 0;
    lampGlass.emissiveIntensity = 0.05 + flash * 3;
    lampLight.intensity = flash * 34;
    const line = `${status.textContent}   ·   ${offset.textContent}`;
    if (line !== lcdText) {
      lcdText = line;
      text(lcd, lcdMap, line, { size: 46, color: s.onAir === "replay" ? "#ff8a7c" : "#7ff0d4", back: "#06120e" });
    }
    layout();
    renderer.render(scene, camera);
  };

  // ---------- Ein- und Ausschalten ----------
  const seen = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting && stage.isConnected) {
      previous = performance.now();
      frame = requestAnimationFrame(render);
    }
  });
  const on = () => {
    Object.values(api.screens).forEach(({ canvas }) => (canvas.fixed = [512, 288]));
    api.update();
    wall.hidden = true;
    panel.hidden = true;
    desk.classList.add("is-3d");
    stage.append(wheel, ...buttons, slider);
    desk.prepend(stage);
    size = "";
    last = "";
    seen.observe(stage);
  };
  const off = () => {
    seen.unobserve(stage);
    cancelAnimationFrame(frame);
    [...homes].reverse().forEach(({ element, parent, next }) => {
      element.removeAttribute("style");
      parent.insertBefore(element, next);
    });
    stage.remove();
    wall.hidden = false;
    panel.hidden = false;
    desk.classList.remove("is-3d");
    Object.values(api.screens).forEach(({ canvas }) => delete canvas.fixed);
    api.update();
  };

  const toggle = document.createElement("button");
  toggle.type = "button";
  const labels = en ? ["Simple view", "3D view"] : ["Einfache Ansicht", "3D-Ansicht"];
  const hint = desk.querySelector(".desk-hint p");
  const plain = hint.textContent;
  const spatial = en
    ? "Drag to rotate the gallery. The jog wheel, keys and lever all work."
    : "Zieh, um die Regie zu drehen. Jog-Rad, Tasten und Hebel funktionieren.";
  let active = false;
  const set = (value) => {
    if (value === active) return;
    active = value;
    (active ? on : off)();
    toggle.textContent = labels[active ? 0 : 1];
    hint.textContent = active ? spatial : plain;
  };
  toggle.addEventListener("click", () => set(!active));
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    set(false);
    toggle.remove();
  });
  desk.querySelector(".desk-hint div").prepend(toggle);
  // Erst zeigen, wenn alles übersetzt ist, damit nichts ruckelt.
  renderer.compile(scene, camera);
  set(true);
}
