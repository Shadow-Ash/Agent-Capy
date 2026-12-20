export function logGame(event) {
  try {
    if (
      navigator.doNotTrack === "1" ||
      navigator.globalPrivacyControl ||
      !crypto.randomUUID
    )
      return;
    let player = localStorage.getItem("capy-player");
    if (!player) {
      player = crypto.randomUUID();
      localStorage.setItem("capy-player", player);
    }
    const ua = navigator.userAgent;
    const device =
      /iPad|Tablet/.test(ua) ||
      (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua))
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
    fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ player, event, device, os, browser }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}
