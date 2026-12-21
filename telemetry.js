export const MAX_BATCH = 20;
export const MAX_BODY_BYTES = 16384;
const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const isUuid = (v) => typeof v === "string" && uuid.test(v);
const levelOf = {
  start: 1,
  elevator: 1,
  failed1: 1,
  lab: 2,
  lab_clear: 2,
  failed2: 2,
  complete: 2,
};
const devices = ["mobile", "desktop", "tablet"];
const systems = ["Windows", "iOS", "Android", "Mac", "Linux", "Other"];
const browsers = ["Edge", "Chrome", "Firefox", "Safari", "Other"];
const isSeconds = (v) =>
  v == null ||
  (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 150);
export function validateEvent(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const {
    player,
    eventId,
    attempt,
    event,
    level,
    device,
    os,
    browser,
    elapsed,
    remaining,
    reason,
    occurredAt,
  } = body;
  if (
    ![player, eventId, attempt].every(isUuid) ||
    !devices.includes(device) ||
    !systems.includes(os) ||
    !browsers.includes(browser)
  )
    return null;
  if (
    typeof event !== "string" ||
    (event !== "abandoned" && !Object.hasOwn(levelOf, event))
  )
    return null;
  const actualLevel = level ?? levelOf[event];
  if (
    ![1, 2].includes(actualLevel) ||
    (event !== "abandoned" && levelOf[event] !== actualLevel)
  )
    return null;
  if (!isSeconds(elapsed) || !isSeconds(remaining)) return null;
  if (event === "failed1" || event === "failed2") {
    if (!["caught", "timeout"].includes(reason)) return null;
  } else if (event === "abandoned") {
    if (!["restart", "menu"].includes(reason)) return null;
  } else if (reason != null && reason !== "") return null;
  if (
    occurredAt != null &&
    (typeof occurredAt !== "string" ||
      occurredAt.startsWith("0000-") ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(occurredAt) ||
      !Number.isFinite(Date.parse(occurredAt)) ||
      new Date(occurredAt).toISOString() !== occurredAt)
  )
    return null;
  return {
    event_id: eventId.toLowerCase(),
    player_id: player.toLowerCase(),
    attempt_id: attempt.toLowerCase(),
    event,
    level: actualLevel,
    device,
    os,
    browser,
    elapsed_seconds: elapsed ?? null,
    remaining_seconds: remaining ?? null,
    reason: reason || null,
    occurred_at: occurredAt ?? null,
  };
}
export function createSupabaseWriter(env = process.env, request = fetch) {
  const key = env.SUPABASE_SECRET_KEY?.trim();
  const url = new URL(env.SUPABASE_URL || "invalid");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    !key?.startsWith("sb_secret_")
  )
    throw new Error("Invalid Supabase configuration");
  const endpoint =
    url.origin + "/rest/v1/agent_capy_events?on_conflict=event_id";
  return async (rows) => {
    const response = await request(endpoint, {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates,return=minimal,missing=default",
      },
      body: JSON.stringify(rows),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!response.ok) {
      // Never include response bodies, keys or player data in logs.
      const error = new Error("Supabase write failed");
      error.status = response.status;
      throw error;
    }
  };
}
