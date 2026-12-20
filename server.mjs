import { appendFile } from "node:fs/promises";
import events from "./api/events.js";
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
const root = resolve(process.argv[2] || "dist");
const port = Number(process.env.PORT || 5173);
const mime = {
  ".mp3": "audio/mpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};
http
  .createServer(async (req, res) => {
    try {
      if (req.url === "/api/events") {
        req.localReport = async (item) => {
          const path = process.env.CAPY_TEST_LOG || "capy-events.log";
          if (item) {
            await appendFile(path, JSON.stringify(item) + "\n");
            return { saved: true };
          }
          const lines = await readFile(path, "utf8").catch((e) => {
            if (e.code === "ENOENT") return "";
            throw e;
          });
          const list = lines
              .trim()
              .split("\n")
              .filter(Boolean)
              .map((line) => JSON.parse(line)),
            totals = {},
            players = {};
          for (const x of list) {
            totals[x.event] = (totals[x.event] || 0) + 1;
            (players[x.event] ??= new Set()).add(x.player);
          }
          return {
            totals,
            unique: Object.fromEntries(
              Object.entries(players).map(([k, v]) => [k, v.size]),
            ),
            recent: list.slice(-200).reverse(),
          };
        };
        return await events(req, res);
      }
      if (!["GET", "HEAD"].includes(req.method)) {
        res.writeHead(405);
        return res.end();
      }
      const pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      let file = resolve(root, "." + pathname);
      if (file !== root && !file.startsWith(root + sep)) {
        res.writeHead(403);
        return res.end();
      }
      if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
      if (!mime[extname(file)]) {
        res.writeHead(404);
        return res.end();
      }
      const data = await readFile(file);
      res.writeHead(200, {
        "Content-Type": mime[extname(file)],
        "Content-Length": data.length,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  })
  .listen(port, "0.0.0.0", () =>
    console.log("Agent Capy running at http://localhost:" + port),
  );
