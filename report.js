export const EVENT_NAMES = [
  "start",
  "elevator",
  "lab",
  "lab_clear",
  "failed1",
  "failed2",
  "complete",
  "abandoned",
];
export const COLUMNS = [
  "Received UTC",
  "Player ID",
  "Event ID",
  "Attempt ID",
  "Event",
  "Level",
  "Device",
  "OS",
  "Browser",
  "Active seconds",
  "Remaining seconds",
  "Defeat / exit reason",
];
const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const allowed = (v, list) => list.includes(v);
const levelOf = {
  start: 1,
  elevator: 1,
  failed1: 1,
  lab: 2,
  lab_clear: 2,
  failed2: 2,
  complete: 2,
};
export function validateEvent(body, at = new Date().toISOString()) {
  if (!body || typeof body !== "object") return null;
  const {
    player,
    event,
    device,
    os,
    browser,
    eventId,
    attempt,
    level,
    elapsed,
    remaining,
    reason,
  } = body;
  if (
    typeof player !== "string" ||
    !uuid.test(player) ||
    !allowed(event, EVENT_NAMES) ||
    !allowed(device, ["mobile", "desktop", "tablet"]) ||
    !allowed(os, ["Windows", "iOS", "Android", "Mac", "Linux", "Other"]) ||
    !allowed(browser, ["Edge", "Chrome", "Firefox", "Safari", "Other"])
  )
    return null;
  for (const id of [eventId, attempt])
    if (id != null && (typeof id !== "string" || !uuid.test(id))) return null;
  const actualLevel = level ?? levelOf[event];
  if (
    ![1, 2].includes(actualLevel) ||
    (levelOf[event] && actualLevel !== levelOf[event])
  )
    return null;
  for (const t of [elapsed, remaining])
    if (
      t != null &&
      (typeof t !== "number" || !Number.isFinite(t) || t < 0 || t > 150)
    )
      return null;
  if (
    reason != null &&
    !allowed(reason, ["caught", "timeout", "restart", "menu"])
  )
    return null;
  return {
    at,
    player,
    eventId: eventId ?? "",
    attempt: attempt ?? "",
    event,
    level: actualLevel,
    device,
    os,
    browser,
    elapsed: elapsed ?? null,
    remaining: remaining ?? null,
    reason: reason ?? "",
  };
}
export const toRow = (x) => [
  x.at,
  x.player,
  x.eventId,
  x.attempt,
  x.event,
  x.level,
  x.device,
  x.os,
  x.browser,
  x.elapsed ?? "",
  x.remaining ?? "",
  x.reason,
];
export const fromRow = (r) => ({
  at: r[0],
  player: r[1],
  eventId: r[2],
  attempt: r[3],
  event: r[4],
  level: Number(r[5]),
  device: r[6],
  os: r[7],
  browser: r[8],
  elapsed: r[9] === "" || r[9] == null ? null : Number(r[9]),
  remaining: r[10] === "" || r[10] == null ? null : Number(r[10]),
  reason: r[11] || "",
});
export function summarize(list) {
  const ids = new Set(),
    totals = {},
    players = {},
    devices = new Map(),
    people = new Map(),
    timings = { 1: [], 2: [] },
    attempts = new Set(),
    finished = new Set();
  const rows = list
    .filter((x) => {
      if (
        !x ||
        !EVENT_NAMES.includes(x.event) ||
        !x.player ||
        (x.eventId && ids.has(x.eventId))
      )
        return false;
      if (x.eventId) ids.add(x.eventId);
      return true;
    })
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
  function count(bucket, x) {
    bucket.players.add(x.player);
    if (x.event === "start" || x.event === "lab") bucket.plays++;
    if (x.event === "failed1" || x.event === "failed2") bucket.defeats++;
    if (x.event === "elevator") bucket.level1++;
    if (x.event === "lab_clear") bucket.level2++;
    if (x.event === "complete") bucket.completed++;
  }
  const bucket = () => ({
    players: new Set(),
    plays: 0,
    defeats: 0,
    level1: 0,
    level2: 0,
    completed: 0,
  });
  for (const x of rows) {
    totals[x.event] = (totals[x.event] || 0) + 1;
    (players[x.event] ??= new Set()).add(x.player);
    const dk = [x.device, x.os, x.browser].join(" / ");
    if (!devices.has(dk)) devices.set(dk, bucket());
    count(devices.get(dk), x);
    if (!people.has(x.player))
      people.set(x.player, {
        ...bucket(),
        device: x.device,
        os: x.os,
        browser: x.browser,
      });
    const person = people.get(x.player);
    count(person, x);
    Object.assign(person, {
      device: x.device,
      os: x.os,
      browser: x.browser,
      lastSeen: x.at,
    });
    if (x.attempt && ["start", "lab"].includes(x.event))
      attempts.add(x.attempt);
    if (
      x.attempt &&
      ["elevator", "lab_clear", "failed1", "failed2", "abandoned"].includes(
        x.event,
      )
    )
      finished.add(x.attempt);
    if (
      ["elevator", "lab_clear"].includes(x.event) &&
      Number.isFinite(x.elapsed)
    )
      timings[x.level]?.push(x.elapsed);
  }
  const compact = (map) =>
    [...map].map(([key, { players, ...rest }]) => ({
      key,
      unique: players.size,
      ...rest,
    }));
  const avg = (n) =>
    timings[n].length
      ? Math.round(
          (10 * timings[n].reduce((a, b) => a + b, 0)) / timings[n].length,
        ) / 10
      : null;
  return {
    unique: Object.fromEntries(
      Object.entries(players).map(([k, v]) => [k, v.size]),
    ),
    totals,
    uniquePlayers: people.size,
    unfinished: [...attempts].filter((a) => !finished.has(a)).length,
    averageClear: { 1: avg(1), 2: avg(2) },
    devices: compact(devices),
    players: compact(people).sort((a, b) =>
      b.lastSeen.localeCompare(a.lastSeen),
    ),
    recent: rows.slice(-200).reverse(),
    eventCount: rows.length,
  };
}
