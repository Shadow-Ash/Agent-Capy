export const SPEED_FACTOR = 0.85;
export const PLAYER_STEP_SECONDS = 0.25 / SPEED_FACTOR;
const first = [
  "###############",
  "#.....#.......#",
  "#.###.#.#####.#",
  "#...#...#.....#",
  "###.#####.###.#",
  "#...#.....#...#",
  "#.###.###.#.###",
  "#.....#...#...#",
  "#.#####.#####.#",
  "#...#...#.....#",
  "###.#.###.###.#",
  "#...#.....#...#",
  "#.#####.###.#.#",
  "#.....#...#.#.#",
  "#.###.###.#.#.#",
  "#...#.....#.#.#",
  "###.###.###.#.#",
  "#...#...#...#.#",
  "#.###.###.###.#",
  "#.....#...#...#",
  "#.###.#.###.#.#",
  "#...#.......#.#",
  "###############",
];
export let MAP = first,
  W = 15,
  H = 23,
  START = 16,
  CARD = 17 * W + 1,
  EXIT = 21 * W + 13;
export const dirs = { up: -W, down: W, left: -1, right: 1 };
const offsets = Object.values(dirs);
export const walk = (i) => MAP[Math.floor(i / W)]?.[i % W] === ".";
export const x = (i) => i % W,
  y = (i) => Math.floor(i / W);
const buildEdges = () =>
  MAP.join("")
    .split("")
    .map((_, i) => offsets.map((d) => i + d).filter(walk));
export function route(a, b) {
  const prev = new Int16Array(W * H).fill(-1),
    q = [a];
  prev[a] = a;
  for (let i = 0; i < q.length; i++) {
    const p = q[i];
    if (p === b) {
      const out = [];
      for (let j = p; j !== a; j = prev[j]) out.push(j);
      return out.reverse();
    }
    for (const n of edges[p])
      if (prev[n] < 0) {
        prev[n] = p;
        q.push(n);
      }
  }
  return [];
}
let edges = buildEdges();
const lab = [
  "###############",
  "#.....#...#...#",
  "#####.#.#.#.#.#",
  "#...#...#...#.#",
  "###.#.#####.#.#",
  "#...#.....#...#",
  "#.#####.#.###.#",
  "#.....#.#.....#",
  "#.###.#.#####.#",
  "#.#...#...#..##",
  "#.#.#####.#.#.#",
  "#...#.....#.#.#",
  "###.#.###.#.#.#",
  "#...#...#...#.#",
  "#.#####.#####.#",
  "#.....#...#...#",
  "#.###.###.#.###",
  "#...#.....#...#",
  "###.#######.#.#",
  "#...#...#...#.#",
  "#.#####.#.###.#",
  "#.#.....#...#.#",
  "#.#.#######.#.#",
  "#...#.....#...#",
  "#.###.###.###.#",
  "#.....#.#.....#",
  "#.#####.#####.#",
  "#.............#",
  "###############",
];
function actor(i) {
  return { i, to: i, x: x(i), y: y(i), left: 0, face: W, elapsed: 0 };
}
const paths = [
  [3, 7, 5, 7, 3, 3],
  [1, 13, 5, 13, 5, 15, 1, 13],
  [9, 19, 11, 17, 11, 21, 7, 21],
];
export function makePrototype(level = 1) {
  MAP = level === 2 ? lab : first;
  H = MAP.length;
  EXIT = level === 2 ? 27 * W + 7 : 21 * W + 13;
  CARD = level === 2 ? -1 : 17 * W + 1;
  edges = buildEdges();
  const guards = (
    level === 2
      ? [
          [9, 5],
          [5, 11],
          [11, 17],
          [3, 23],
          [11, 25],
        ]
      : paths
  ).map((p, j) => {
    let points = [];
    for (let j = 0; j < p.length; j += 2) points.push(p[j] + p[j + 1] * W);
    return {
      ...actor(points[0]),
      kind:
        level === 2 ? ["catwing", "gillcrawler", "shellhorn"][j % 3] : "guard",
      points,
      index: 1,
      mode: "patrol",
      cool: 0,
      wait: 0,
      lastSeen: null,
    };
  });
  return {
    level,
    player: actor(START),
    guards,
    health: 3,
    time: 0,
    remaining: level === 2 ? 150 : 120,
    intel: level === 2,
    status: "playing",
    events: [],
    invulnerable: 0,
    dir: 0,
    queued: 0,
    pending: 0,
  };
}
export function steer(s, d, hold = true) {
  if (!dirs[d]) return;
  s.queued = dirs[d];
  s.pending = 0.36;
  s.hold = hold;
}
export function stop(s) {
  s.dir = s.queued = 0;
  s.pending = 0;
}
function begin(a, to, duration) {
  a.to = to;
  a.face = to - a.i;
  a.duration = a.left = duration;
}
function advance(a, dt) {
  if (!a.left) return;
  a.left = a.left - dt < 1e-8 ? 0 : a.left - dt;
  a.elapsed += dt;
  const k = a.left / a.duration;
  a.x = x(a.to) + (x(a.i) - x(a.to)) * k;
  a.y = y(a.to) + (y(a.i) - y(a.to)) * k;
  if (a.left < 1e-7) {
    a.left = 0;
    a.i = a.to;
  }
}
export function sees(g, p) {
  const dx = x(p) - x(g.i),
    dy = y(p) - y(g.i),
    dist = Math.abs(dx) + Math.abs(dy);
  if (dist <= 1) return true;
  if (dist > 5 || (dx && dy)) return false;
  const d = (p - g.i) / dist;
  if (g.face !== d) return false;
  for (let i = g.i + d; i !== p; i += d) if (!walk(i)) return false;
  return true;
}
function guard(s, g, dt) {
  advance(g, dt);
  g.cool = Math.max(0, g.cool - dt);
  g.wait = Math.max(0, g.wait - dt);
  const visible = !g.cool && !s.invulnerable && sees(g, s.player.i);
  if (visible) {
    g.lastSeen = s.player.i;
    if (g.mode === "patrol" || g.mode === "search") {
      g.mode = "alert";
      g.wait = 0.46;
      s.events.push("alert");
    }
    if (g.mode === "alert" && !g.wait) g.mode = "chase";
  } else if (g.mode === "chase" || g.mode === "alert") {
    g.mode = "search";
    g.wait = 0;
  }
  if (g.left || g.wait) return;
  let target = g.lastSeen;
  if (g.mode === "search" && target === g.i) {
    g.mode = "patrol";
    g.wait = 0.9;
    g.cool = 1.6;
    return;
  }
  if (g.mode === "patrol") {
    const choices = edges[g.i].filter(
      (i) =>
        i !== EXIT &&
        i !== START &&
        i !== CARD &&
        !s.guards.some((o) => o !== g && (o.i === i || o.to === i)),
    );
    const forward = choices.filter((i) => i !== g.previous);
    const options = forward.length ? forward : choices;
    if (!options.length) {
      g.wait = 0.2;
      return;
    }
    target = options[Math.floor((s.random || Math.random)() * options.length)];
  }
  const next = route(g.i, target)[0];
  if (next == null || next === EXIT || next === CARD || next === START) {
    g.mode = "patrol";
    g.cool = 1;
    g.wait = 0.3;
    g.index = (g.index + 1) % g.points.length;
    return;
  }
  g.previous = g.i;
  begin(
    g,
    next,
    ((g.mode === "chase" ? 0.25 : g.mode === "search" ? 0.34 : 0.48) /
      (0.8 * SPEED_FACTOR)) *
      (g.kind === "shellhorn" ? 1.25 : 1),
  );
}
export function update(s, dt) {
  if (s.status !== "playing") return;
  s.time += dt;
  s.remaining = Math.max(0, (s.level === 2 ? 150 : 120) - s.time);
  s.invulnerable = Math.max(0, s.invulnerable - dt);
  if (!s.remaining) {
    s.status = "failed";
    return;
  }
  const p = s.player;
  advance(p, dt);
  if (!p.left) {
    if (p.i === CARD && !s.intel) {
      s.intel = true;
      s.events.push("intel");
    }
    if (p.i === EXIT) {
      if (s.intel) {
        s.status = "complete";
        return;
      }
      if (!s.locked) s.events.push("locked");
      s.locked = true;
    } else s.locked = false;
    if (s.queued && walk(p.i + s.queued)) {
      s.dir = s.queued;
      s.queued = 0;
    }
    if (s.dir && walk(p.i + s.dir)) {
      begin(p, p.i + s.dir, PLAYER_STEP_SECONDS);
      if (!s.hold) s.dir = 0;
    } else s.dir = 0;
  }
  if ((s.pending -= dt) <= 0) s.queued = 0;
  for (const g of s.guards) {
    guard(s, g, dt);
    if (!s.invulnerable && Math.hypot(p.x - g.x, p.y - g.y) < 0.57) {
      s.health--;
      s.invulnerable = 2.4;
      g.cool = 3;
      g.mode = "patrol";
      g.wait = 0.75;
      s.events.push("damage");
      if (!s.health) {
        s.status = "failed";
        return;
      }
    }
  }
}
