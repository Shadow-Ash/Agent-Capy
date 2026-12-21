import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import {
  validateEvent,
  createSupabaseWriter,
  MAX_BODY_BYTES,
} from "./telemetry.js";
import { createEventsHandler } from "./api/events.js";
const player = randomUUID(),
  attempt = randomUUID();
const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_test_only",
};
const make = (event, extra = {}) => ({
  player,
  event,
  attempt,
  eventId: randomUUID(),
  device: "mobile",
  os: "Android",
  browser: "Chrome",
  ...extra,
});
test("Normalize valid events to database fields and reject invalid values", () => {
  const raw = make("elevator", {
    elapsed: 32.5,
    remaining: 87.5,
    occurredAt: "2026-12-21T12:00:00.000Z",
    received_at: "fake",
  });
  const row = validateEvent(raw);
  assert.equal(row.event_id, raw.eventId);
  assert.equal(row.player_id, player);
  assert.equal(row.attempt_id, attempt);
  assert.equal(row.level, 1);
  assert.equal(row.elapsed_seconds, 32.5);
  assert.equal(row.occurred_at, raw.occurredAt);
  assert.ok(!Object.hasOwn(row, "received_at"));
  for (const extra of [
    { device: "invalid" },
    { eventId: "" },
    { attempt: null },
    { level: 2 },
    { elapsed: 151 },
    { remaining: NaN },
    { event: "constructor" },
    { event: { toString: 5 } },
    { event: "toString" },
    { occurredAt: "2026-02-30T00:00:00.000Z" },
    { reason: "caught" },
  ])
    assert.equal(validateEvent({ ...raw, ...extra }), null);
  assert.equal(validateEvent(make("failed1")), null);
  assert.equal(validateEvent(make("failed2", { reason: "restart" })), null);
  assert.equal(
    validateEvent(make("abandoned", { level: 2, reason: "menu" })).reason,
    "menu",
  );
  assert.equal(validateEvent(make("failed2", { reason: "timeout" })).level, 2);
});
test("Supabase REST request uses secret key server-side and idempotent insert", async () => {
  const row = validateEvent(make("start"));
  let calls = 0;
  const write = createSupabaseWriter(env, async (url, opt) => {
    calls++;
    assert.equal(
      url,
      env.SUPABASE_URL + "/rest/v1/agent_capy_events?on_conflict=event_id",
    );
    assert.equal(opt.method, "POST");
    assert.equal(opt.headers.apikey, env.SUPABASE_SECRET_KEY);
    assert.equal(opt.headers.Authorization, undefined);
    assert.equal(
      opt.headers.Prefer,
      "resolution=ignore-duplicates,return=minimal,missing=default",
    );
    assert.equal(opt.redirect, "error");
    assert.deepEqual(JSON.parse(opt.body), [row]);
    return new Response(null, { status: 201 });
  });
  await write([row]);
  assert.equal(calls, 1);
  assert.throws(() =>
    createSupabaseWriter({
      ...env,
      SUPABASE_SECRET_KEY: "sb_publishable_test",
    }),
  );
  assert.throws(() =>
    createSupabaseWriter({
      ...env,
      SUPABASE_URL: "http://example.supabase.co",
    }),
  );
  assert.throws(() =>
    createSupabaseWriter({
      ...env,
      SUPABASE_URL: "https://example.supabase.co/path",
    }),
  );
  const fail = createSupabaseWriter(
    env,
    async () => new Response("private upstream info", { status: 401 }),
  );
  await assert.rejects(
    fail([row]),
    (e) => e.status === 401 && !e.message.includes("private"),
  );
});
async function withServer(handler, run) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run("http://127.0.0.1:" + server.address().port + "/api/events");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}
test("HTTP ingestion is write-only, validates batches and deduplicates IDs", async () => {
  const rows = [];
  const handler = createEventsHandler(env, async (url, opt) => {
    rows.push(...JSON.parse(opt.body));
    return new Response(null, { status: 201 });
  });
  await withServer(handler, async (url) => {
    const post = (body, headers = {}) =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      });
    const start = make("start"),
      clear = make("elevator", { elapsed: 22, remaining: 98 });
    let res = await fetch(url);
    assert.equal(res.status, 405);
    assert.equal(res.headers.get("allow"), "POST");
    assert.equal(
      (await post(start, { "Sec-Fetch-Site": "cross-site" })).status,
      403,
    );
    assert.equal(
      (await post(start, { "Content-Type": "text/plain" })).status,
      415,
    );
    assert.equal((await post({ bad: "x".repeat(MAX_BODY_BYTES) })).status, 413);
    assert.equal((await post(Array(21).fill(start))).status, 400);
    res = await post([start, { ...clear, device: "invalid" }]);
    assert.equal(res.status, 400);
    assert.deepEqual((await res.json()).invalid, [1]);
    assert.equal(rows.length, 0);
    res = await post([start, start, clear]);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { saved: true });
    assert.equal(rows.length, 2);
    assert.equal(rows[1].event, "elevator");
    assert.equal((await post(start)).status, 200);
    assert.equal(rows[2].event_id, rows[0].event_id);
  });
});
test("Missing configuration or upstream failure never acknowledges a write", async () => {
  for (const [config, request] of [
    [
      {},
      async () => {
        throw Error("Unexpected request");
      },
    ],
    [env, async () => new Response(null, { status: 503 })],
  ]) {
    await withServer(createEventsHandler(config, request), async (url) => {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(make("start")),
      });
      assert.equal(r.status, 503);
      assert.deepEqual(await r.json(), {
        error: "Telemetry storage unavailable",
      });
    });
  }
});
