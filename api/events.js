import { timingSafeEqual } from "node:crypto";
import { validateEvent, summarize } from "../report.js";
import { createSheetsStore } from "../sheets.js";
let store;
function authorized(req) {
  const token = process.env.CAPY_ADMIN_TOKEN;
  if (!token) return false;
  const expected = Buffer.from("Bearer " + token),
    actual = Buffer.from(req.headers.authorization || "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  const get = req.method === "GET";
  if (get && !authorized(req)) return send(401, { error: "Unauthorized" });
  if (!get && req.method !== "POST")
    return send(405, { error: "Method not allowed" });
  let items;
  if (!get) {
    if (
      req.headers["sec-fetch-site"] === "cross-site" ||
      !req.headers["content-type"]?.startsWith("application/json")
    )
      return send(403, { error: "Forbidden" });
    try {
      let body = req.body;
      if (body === undefined) {
        let raw = "";
        for await (const part of req) {
          raw += part;
          if (raw.length > 16384)
            return send(413, { error: "Request too large" });
        }
        body = JSON.parse(raw);
      }
      if (typeof body === "string") body = JSON.parse(body);
      const batch = Array.isArray(body) ? body : [body];
      if (!batch.length || batch.length > 20)
        return send(400, { error: "Invalid batch" });
      items = batch.map((x) => validateEvent(x));
      if (items.some((x) => !x)) return send(400, { error: "Invalid event" });
    } catch {
      return send(400, { error: "Invalid JSON" });
    }
  }
  try {
    if (process.env.GOOGLE_SHEETS_CREDENTIALS) {
      store ??= createSheetsStore();
      if (get)
        return send(200, {
          storage: "google-sheets",
          ...summarize(await store.read()),
        });
      await store.append(items);
      return send(200, { saved: true });
    }
    if (req.localReport) return send(200, await req.localReport(items));
    return send(503, {
      error:
        "Google Sheets is not configured. Set GOOGLE_SHEETS_CREDENTIALS on the server.",
    });
  } catch (e) {
    console.error("Agent Capy storage:", e.status || e.name);
    return send(503, {
      error:
        "Google Sheets storage is unavailable. Check credentials, API access and spreadsheet sharing.",
    });
  }
}
