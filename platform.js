let tg;
export function initPlatform(onBack) {
  tg = window.Telegram?.WebApp;
  if (!tg || !tg.initData) return;
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor("#101c1a");
    tg.setBackgroundColor("#101c1a");
    if (tg.isVersionAtLeast?.("7.7")) tg.disableVerticalSwipes?.();
    const safe = () => {
      const a = tg.safeAreaInset || {},
        b = tg.contentSafeAreaInset || {};
      document.documentElement.style.setProperty(
        "--telegram-top",
        Math.max(0, (a.top || 0) + (b.top || 0)) + "px",
      );
      document.documentElement.style.setProperty(
        "--telegram-bottom",
        Math.max(0, (a.bottom || 0) + (b.bottom || 0)) + "px",
      );
    };
    safe();
    tg.onEvent?.("safeAreaChanged", safe);
    tg.onEvent?.("contentSafeAreaChanged", safe);
    tg.BackButton?.onClick(onBack);
  } catch (error) {
    console.warn("Telegram bridge unavailable", error);
  }
}
export function backVisible(show) {
  try {
    if (!tg?.initData) return;
    show ? tg.BackButton?.show() : tg.BackButton?.hide();
  } catch {}
}
export function haptic(type) {
  try {
    if (!tg?.initData) return;
    type === "step"
      ? tg.HapticFeedback?.selectionChanged()
      : tg.HapticFeedback?.notificationOccurred(
          type === "damage" ? "error" : "success",
        );
  } catch {}
}
const SAVE = "agent-capy-save-v1";
export function loadSave() {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE));
    if (v && Number.isInteger(v.unlocked))
      return {
        unlocked: Math.min(9, Math.max(0, v.unlocked)),
        completed: Array.isArray(v.completed)
          ? [
              ...new Set(
                v.completed.filter(
                  (n) => Number.isInteger(n) && n >= 0 && n < 10,
                ),
              ),
            ]
          : [],
        sound: v.sound !== false,
      };
  } catch {}
  return { unlocked: 0, completed: [], sound: true };
}
export function saveProgress(s) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(s));
  } catch {}
}
let audio;
export function beep(type, enabled) {
  if (!enabled) return;
  const notes = {
    step: [150, 0.025],
    intel: [660, 0.18],
    damage: [90, 0.15],
    complete: [880, 0.24],
    gadget: [440, 0.12],
    fail: [72, 0.3],
  };
  if (!notes[type]) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    const [freq, duration] = notes[type],
      o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime;
    o.type = type === "step" ? "triangle" : "square";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.025, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.connect(g);
    g.connect(audio.destination);
    o.start(t);
    o.stop(t + duration);
  } catch {}
}
