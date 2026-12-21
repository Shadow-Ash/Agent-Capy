import {
  MAX_BATCH,
  MAX_BODY_BYTES,
  validateEvent,
  createSupabaseWriter,
} from "../telemetry.js";
export function createEventsHandler(env = process.env, request = fetch) {
  return async function events(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(data));
    };
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return send(405, { error: "Method not allowed" });
    }
    const site = req.headers["sec-fetch-site"];
    if (site && !["same-origin", "none"].includes(site))
      return send(403, { error: "Forbidden" });
    if (
      String(req.headers["content-type"] || "")
        .split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return send(415, { error: "Expected application/json" });
    if (Number(req.headers["content-length"]) > MAX_BODY_BYTES)
      return send(413, { error: "Request too large" });
    let body;
    try {
      body = req.body;
      if (body === undefined) {
        const chunks = [];
        let size = 0;
        for await (const part of req) {
          const chunk = Buffer.from(part);
          size += chunk.length;
          if (size > MAX_BODY_BYTES)
            return send(413, { error: "Request too large" });
          chunks.push(chunk);
        }
        body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } else {
        if (Buffer.isBuffer(body)) body = body.toString("utf8");
        if (
          Buffer.byteLength(
            typeof body === "string" ? body : JSON.stringify(body),
          ) > MAX_BODY_BYTES
        )
          return send(413, { error: "Request too large" });
        if (typeof body === "string") body = JSON.parse(body);
      }
    } catch {
      return send(400, { error: "Invalid JSON" });
    }
    const batch = Array.isArray(body) ? body : [body];
    if (!batch.length || batch.length > MAX_BATCH)
      return send(400, { error: "Invalid batch" });
    const rows = batch.map(validateEvent);
    const invalid = rows.flatMap((row, index) => (row ? [] : [index]));
    if (invalid.length) return send(400, { error: "Invalid event", invalid });
    try {
      const write = createSupabaseWriter(env, request);
      // Avoid redundant wire data; the database handles duplicates across requests.
      await write([
        ...new Map(rows.map((row) => [row.event_id, row])).values(),
      ]);
      return send(200, { saved: true });
    } catch (error) {
      console.error(
        "Agent Capy telemetry unavailable:",
        Number.isInteger(error.status) ? error.status : error.name,
      );
      return send(503, { error: "Telemetry storage unavailable" });
    }
  };
}
export default createEventsHandler();
