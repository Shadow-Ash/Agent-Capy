import { stage } from "./finale.js";
import { logGame, newAttempt } from "./metrics.js";
let level = 1;
import { loadArt, draw, prepareTerrain } from "./render.js";
import { makePrototype, steer, stop, update } from "./prototype.js";
import {
  initPlatform,
  backVisible,
  haptic,
  loadSave,
  saveProgress,
  beep,
} from "./platform.js";
const $ = (s) => document.querySelector(s),
  menu = $("#menu"),
  game = $("#game"),
  canvas = $("canvas"),
  save = loadSave();
let s,
  view,
  frame,
  last,
  carry = 0,
  gesture,
  track,
  notice,
  scene = 0,
  ready = false,
  signature = "",
  started = false,
  attempt = "",
  attemptOpen = false;
const scenes = [
  [
    "story-01-scientist",
    "Deep beneath the city",
    "The mad scientist had finally done it. One flick of a switch and the whole world would obey him.",
  ],
  [
    "story-03-infiltration",
    "At spy headquarters",
    "“Capy, we need someone who can slip past the guards.” Capy put down his snack.",
  ],
  [
    "story-02-capy",
    "The secret entrance",
    "Two minutes. Grab the access card and reach the elevator before the dogs catch you.",
  ],
];
const img = (n, cls = "") =>
  '<img draggable="false" alt="" class="' +
  cls +
  '" src="./art/' +
  n +
  '.webp">';
const btn = (action, label, cls = "cta") =>
  '<button class="' + cls + '" data-do="' + action + '">' + label + "</button>";
function sound() {
  return (
    '<button class="corner round" aria-label="Toggle sound" aria-pressed="' +
    save.sound +
    '" data-do="sound"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="' +
    (save.sound ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "M16 9l6 6m0-6-6 6") +
    '"/></svg></button>'
  );
}
function music(name) {
  if (track?.dataset.name !== name) {
    track?.pause();
    track = null;
    if (name) {
      track = new Audio("./art/" + name + ".mp3");
      track.dataset.name = name;
      track.loop = name.startsWith("music");
      track.volume = 0.42;
    }
  }
  if (!track) return;
  if (save.sound && !document.hidden) track.play().catch(() => {});
  else track.pause();
}
const held = new Map();
function show(name, html) {
  held.clear();
  cancelAnimationFrame(frame);
  gesture = null;
  if (s) stop(s);
  view = name;
  menu.className = name;
  menu.hidden = name === "play";
  game.hidden = !["play", "pause"].includes(name);
  menu.innerHTML = html;
  backVisible(name !== "home");
}
function record(event, reason) {
  if (!s) return;
  logGame(event, {
    attempt: attempt || undefined,
    level: s.level,
    elapsed: Math.min(150, Math.round(s.time * 10) / 10),
    remaining: Math.round(s.remaining * 10) / 10,
    ...(reason ? { reason } : {}),
  });
}
function abandon(reason) {
  if (!attemptOpen) return;
  attemptOpen = false;
  record("abandoned", reason);
}
function home() {
  abandon("menu");
  level = 1;
  show(
    "home",
    img("home-background", "bg") +
      sound() +
      img("game-logo", "logo") +
      img("capy-portrait", "hero") +
      btn("story", save.completed.includes(0) ? "Play again" : "Play") +
      (save.completed.includes(0)
        ? btn("descend", "Continue to Level 2", "secondary")
        : "") +
      '<small class="telemetry-note">Anonymous playtest stats. DNT respected.</small>',
  );
  music("music-menu");
}
function story(i) {
  scene = i;
  const [image, title, body] = scenes[i];
  show(
    "story",
    img(image, "bg") +
      btn("start", "Skip", "skip corner") +
      "<article><small>" +
      title +
      "</small><p>" +
      body +
      "</p>" +
      btn(i === 2 ? "start" : "next", i === 2 ? "Start mission" : "Next") +
      "</article>",
  );
  music("music-menu");
}
function info(t) {
  $("output").textContent = t;
  notice = s.time + 2.4;
}
function resize() {
  if (game.hidden) return;
  const d = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * d);
  canvas.height = Math.round(canvas.clientHeight * d);
  if (s && ready && canvas.height) draw(canvas, s);
}
new ResizeObserver(resize).observe(canvas);
function start() {
  if (!ready) {
    show("loading", "<p>Opening the laboratory…</p>");
    return;
  }
  abandon("restart");
  s = makePrototype(level);
  attempt = newAttempt();
  attemptOpen = true;
  prepareTerrain(level);
  record(level === 1 ? "start" : "lab");
  $("#card").style.visibility = level === 2 ? "hidden" : "visible";

  carry = 0;
  signature = "";
  started = false;
  if (level === 2) info("Find the scientist");
  else info("Swipe to move · Tap to stop");
  resume();
}
function resume() {
  show("play", "");
  music(level === 2 ? "music-forbidden-lab" : "music-gameplay");
  resize();
  hud();
  last = performance.now();
  frame = requestAnimationFrame(loop);
}
function pause() {
  if (view !== "play") return;
  track?.pause();
  show(
    "pause",
    sound() +
      '<div class="panel"><h1>Paused</h1><p>' +
      (level === 2
        ? "Find the scientist."
        : s.intel
          ? "Reach the green elevator."
          : "Find the access card.") +
      "</p>" +
      btn("resume", "Resume") +
      btn("start", "Restart", "link") +
      btn("home", "Main menu", "link") +
      "</div>",
  );
}
function finish() {
  const win = s.status === "complete";
  attemptOpen = false;
  record(
    win
      ? level === 1
        ? "elevator"
        : "lab_clear"
      : level === 1
        ? "failed1"
        : "failed2",
    win ? undefined : s.health ? "timeout" : "caught",
  );
  if (win && level === 2) {
    music(null);
    chapter(5);
    return;
  }
  if (win && !save.completed.includes(0)) {
    save.completed.push(0);
    saveProgress(save);
  }
  music(win ? "sfx-victory" : "sfx-defeat");
  show(
    "result",
    img("home-background", "bg") +
      '<div class="panel">' +
      img(win ? "capy-victory" : "capy-defeat") +
      "<h1>" +
      (win ? "Mission complete!" : s.health ? "Time’s up!" : "Caught!") +
      "</h1><p>" +
      (win
        ? "The keycard unlocks one final stop. Deep below the lab, something is stirring."
        : "Turn a corner to break their line of sight.") +
      "</p>" +
      btn(win ? "descend" : "start", win ? "Take the elevator" : "Try again") +
      btn("home", "Main menu", "link") +
      "</div>",
  );
}
function hud() {
  const n = Math.ceil(s.remaining),
    id = [n, s.health, s.intel].join("/");
  if (signature === id) return;
  signature = id;
  $("#hearts").textContent = "♥".repeat(s.health) + "♡".repeat(3 - s.health);
  $("time").textContent =
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(n % 60).padStart(2, "0");
  $("time").style.color = n <= 20 ? "#ff7464" : "";
  $("#card").classList.toggle("got", s.intel);
  $("#card").alt = s.intel ? "Access card secured" : "Access card missing";
}
function loop(now) {
  if (view !== "play") return;
  if (started) carry += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (carry >= 1 / 60) {
    if (held.size) steer(s, activeDirection());
    update(s, 1 / 60);
    carry -= 1 / 60;
  }
  for (const e of s.events.splice(0)) {
    if (e === "intel") {
      info("Card secured! Find the elevator");
      haptic(e);
    }
    if (e === "locked") info("Find the access card first");
    if (e === "damage") haptic(e);
    beep(e === "alert" ? "gadget" : e, save.sound);
  }
  if (s.time > notice) $("output").textContent = "";
  if (s.status !== "playing") {
    finish();
    return;
  }
  draw(canvas, s);
  hud();
  frame = requestAnimationFrame(loop);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.do === "sound") {
    save.sound = !save.sound;
    saveProgress(save);
    b.outerHTML = sound();
    if (view === "home") music("music-menu");
    return;
  }
  beep("step", save.sound);
  const actions = {
    story: () => story(0),
    next: () => story(scene + 1),
    start,
    descend: () => {
      level = 2;
      chapter(4);
    },
    sabotage: finale,
    ending: ending,
    replay: () => {
      level = 1;
      story(0);
    },
    pause,
    resume,
    home,
    reload: () => location.reload(),
  };
  actions[b.dataset.do]?.();
});
function chapter(n) {
  const [name, title, body, action, label] = {
    4: [
      "deepest-floor",
      "02 / The Forbidden Laboratory",
      "The elevator stops. Something scratches at the glass. Find the scientist before he throws the switch.",
      "start",
      "Enter the lab",
    ],
    5: [
      "final-experiment",
      "The last switch",
      "His hand hovers over the button. Capy has one chance to break the machine.",
      "sabotage",
      "Stop him",
    ],
    6: [
      "trapped",
      "Prototype complete",
      "The scientist escaped to the top floor. Every cage is open. And the only way out is up.",
      "replay",
      "Play again",
    ],
  }[n];
  show(
    "story",
    img("story-0" + n + "-" + name, "bg") +
      btn("home", "Menu", "skip corner") +
      "<article><small>" +
      title +
      "</small><p>" +
      body +
      "</p>" +
      (n === 6 ? "<h2>To be continued...</h2>" : "") +
      btn(action, label) +
      "</article>",
  );
}
function ending() {
  if (view !== "cinema") return;
  music(null);
  record("complete");
  if (!save.completed.includes(1)) save.completed.push(1);
  saveProgress(save);
  chapter(6);
}
function finale() {
  show(
    "cinema",
    '<canvas width="720" height="1160"></canvas><p aria-live="polite"></p>' +
      btn("ending", "Skip", "skip corner"),
  );
  const screen = menu.querySelector("canvas"),
    caption = menu.querySelector("p");
  let time = 0,
    previous = performance.now(),
    cue = 0;
  const sounds = [
    [2.2, "sfx-machine-break"],
    [3.35, "sfx-lab-alarm"],
    [4.7, "sfx-mutant-release"],
  ];
  function animate(now) {
    if (view !== "cinema") return;
    if (!document.hidden) time += Math.min(0.1, (now - previous) / 1000);
    previous = now;
    if (time >= 9) return ending();
    if (cue < sounds.length && time >= sounds[cue][0]) music(sounds[cue++][1]);
    let line = stage(screen, time);
    if (caption.textContent !== line) caption.textContent = line;
    frame = requestAnimationFrame(animate);
  }
  animate(previous);
}
function move(d) {
  if (view !== "play") return;
  started = true;
  steer(s, d);
}
canvas.onpointerdown = (e) => {
  if (e.isPrimary) {
    canvas.setPointerCapture(e.pointerId);
    gesture = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }
};
function swipe(e) {
  if (!gesture || gesture.id !== e.pointerId) return;
  const dx = e.clientX - gesture.x,
    dy = e.clientY - gesture.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 13) return;
  move(
    Math.abs(dx) > Math.abs(dy)
      ? dx > 0
        ? "right"
        : "left"
      : dy > 0
        ? "down"
        : "up",
  );
  Object.assign(gesture, { x: e.clientX, y: e.clientY, moved: true });
}
canvas.onpointermove = swipe;
canvas.onpointerup = (e) => {
  if (gesture?.id !== e.pointerId) return;
  swipe(e);
  if (!gesture.moved) stop(s);
  gesture = null;
};
canvas.onpointercancel = () => {
  gesture = null;
  stop(s);
};
const keys = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};
function back() {
  if (view === "play") pause();
  else if (view === "pause") resume();
  else home();
}

function activeDirection() {
  let last;
  for (const d of held.values()) last = d;
  return last;
}
function keyName(e) {
  return /^Key[WASD]$/.test(e.code)
    ? e.code.slice(3).toLowerCase()
    : e.key.length === 1
      ? e.key.toLowerCase()
      : e.key;
}
window.onkeydown = (e) => {
  if (e.key === "Escape") {
    if (!e.repeat) back();
    return;
  }
  const k = keyName(e);
  if (
    view !== "play" ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    !Object.hasOwn(keys, k)
  )
    return;
  e.preventDefault();
  if (held.has(k)) return;
  held.set(k, keys[k]);
  move(keys[k]);
};
window.onkeyup = (e) => {
  const k = keyName(e);
  if (!held.delete(k) || view !== "play") return;
  if (held.size) move(activeDirection());
  else {
    s.hold = false;
    s.dir = 0;
    if (s.player.left) s.queued = 0;
  }
};
window.onblur = pause;
document.onvisibilitychange = () => {
  if (document.hidden) {
    pause();
    track?.pause();
  } else if (view === "home" || (view === "story" && level === 1))
    music("music-menu");
};
home();
loadArt()
  .then(() => {
    ready = true;
    if (view === "loading") start();
  })
  .catch(() =>
    show(
      "error",
      "<p>Couldn’t load the laboratory.</p>" + btn("reload", "Reload"),
    ),
  );
if (location.hash.includes("tgWebApp") || window.Telegram?.WebApp) {
  const script = document.createElement("script");
  script.src = "https://telegram.org/js/telegram-web-app.js";
  script.onload = () => {
    initPlatform(back);
    backVisible(view !== "home");
  };
  document.head.append(script);
}
if ("serviceWorker" in navigator && location.protocol === "https:")
  navigator.serviceWorker.register("./sw.js").catch(() => {});
