const KEY = "capy-events-queue-v1";
let busy = false,
  timer;
const disabled = () =>
  navigator.doNotTrack === "1" || navigator.globalPrivacyControl;
const getQueue = () => {
  try {
    const q = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(q)
      ? q.filter((x) => x && typeof x === "object" && !Array.isArray(x))
      : [];
  } catch {
    return [];
  }
};
const setQueue = (q) =>
  localStorage.setItem(KEY, JSON.stringify(q.slice(-120)));
let delay = 1500;
async function flush() {
  clearTimeout(timer);
  if (busy || disabled() || !navigator.onLine) return;
  let q = getQueue();
  if (!q.length) return;
  busy = true;
  const batch = q.slice(0, 20),
    ids = new Set(batch.map((x) => x.eventId));
  try {
    const r = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(batch),
      keepalive: true,
    });
    if (r.status === 400) {
      const { invalid } = await r.json();
      if (Array.isArray(invalid) && invalid.length) {
        const rejected = new Set(
          invalid
            .filter((i) => Number.isInteger(i) && i >= 0 && i < batch.length)
            .map((i) => batch[i].eventId),
        );
        if (rejected.size) {
          setQueue(getQueue().filter((x) => !rejected.has(x.eventId)));
          delay = 1500;
          return;
        }
      }
    }
    if (!r.ok) throw Error("Analytics unavailable");
    setQueue(getQueue().filter((x) => !ids.has(x.eventId)));
    delay = 1500;
  } catch {
    delay = Math.min(delay * 2, 60000);
  } finally {
    busy = false;
    if (getQueue().length) timer = setTimeout(flush, delay);
  }
}
export function newAttempt() {
  try {
    return crypto.randomUUID();
  } catch {
    return "";
  }
}
export function logGame(event, details = {}) {
  try {
    if (disabled() || !crypto.randomUUID) return;
    let player = localStorage.getItem("capy-player");
    if (!player) {
      player = crypto.randomUUID();
      localStorage.setItem("capy-player", player);
    }
    const ua = navigator.userAgent;
    const device =
      /iPad|Tablet/.test(ua) ||
      (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua)) ||
      (/Android/.test(ua) && !/Mobile/.test(ua))
        ? "tablet"
        : /Mobi|Android/.test(ua)
          ? "mobile"
          : "desktop";
    const os = /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua) || (device === "tablet" && /Macintosh/.test(ua))
        ? "iOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac/.test(ua)
            ? "Mac"
            : /Linux/.test(ua)
              ? "Linux"
              : "Other";
    const browser = /Edg/.test(ua)
      ? "Edge"
      : /Firefox|FxiOS/.test(ua)
        ? "Firefox"
        : /Chrome|CriOS/.test(ua)
          ? "Chrome"
          : /Safari/.test(ua)
            ? "Safari"
            : "Other";
    setQueue([
      ...getQueue(),
      {
        player,
        event,
        device,
        os,
        browser,
        eventId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        ...details,
      },
    ]);
    void flush();
  } catch {}
}
if (typeof window !== "undefined") {
  if (disabled()) {
    try {
      localStorage.removeItem(KEY);
    } catch {}
  } else {
    window.addEventListener("online", flush);
    void flush();
  }
}
