const events = ["start", "elevator", "lab", "failed1", "failed2", "complete"];
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const env = process.env,
    url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL,
    token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  const get = req.method === "GET";
  if (
    get &&
    (!env.CAPY_ADMIN_TOKEN ||
      req.headers.authorization !== "Bearer " + env.CAPY_ADMIN_TOKEN)
  )
    return send(401, {});
  if (!get && req.method !== "POST") return send(405, {});
  const key = "agentcapy:v2:";
  try {
    let item;
    if (!get) {
      if (
        req.headers["sec-fetch-site"] === "cross-site" ||
        !req.headers["content-type"]?.startsWith("application/json")
      )
        return send(403, {});
      let body = req.body;
      if (body === undefined) {
        let raw = "";
        for await (const part of req) {
          raw += part;
          if (raw.length > 512) return send(413, {});
        }
        body = JSON.parse(raw);
      }
      const { player, event, device, os, browser } = body;
      if (
        typeof player !== "string" ||
        !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(player) ||
        !events.includes(event) ||
        !["mobile", "desktop", "tablet"].includes(device) ||
        !["Windows", "iOS", "Android", "Mac", "Other"].includes(os) ||
        !["Edge", "Chrome", "Firefox", "Safari", "Other"].includes(browser)
      )
        return send(400, {});
      item = {
        player,
        event,
        device,
        os,
        browser,
        at: new Date().toISOString(),
      };
    }
    if (!url || !token) {
      if (req.localReport) return send(200, await req.localReport(item));
      if (item) console.info("AgentCapy", JSON.stringify(item));
      return send(get ? 503 : 202, { storage: "logs only" });
    }
    const commands = get
      ? [
          ...events.map((e) => ["SCARD", key + e]),
          ["HGETALL", key + "counts"],
          ["LRANGE", key + "recent", 0, 199],
        ]
      : [
          ["SADD", key + item.event, item.player],
          ["HINCRBY", key + "counts", item.event, 1],
          ["LPUSH", key + "recent", JSON.stringify(item)],
          ["LTRIM", key + "recent", 0, 999],
        ];
    const response = await fetch(url.replace(/\/$/, "") + "/pipeline", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(3500),
    });
    const rows = await response.json();
    if (!response.ok || !Array.isArray(rows) || rows.some((x) => x.error))
      return send(503, {});
    if (!get) return send(204);
    const counts = rows[events.length].result;
    return send(200, {
      unique: Object.fromEntries(events.map((e, i) => [e, rows[i].result])),
      totals: Object.fromEntries(
        events
          .map((e) => [e, Number(counts[counts.indexOf(e) + 1]) || 0])
          .filter(([e]) => counts.includes(e)),
      ),
      recent: rows.at(-1).result.map(JSON.parse),
    });
  } catch {
    return send(400, {});
  }
}
