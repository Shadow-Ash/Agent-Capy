import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, createVerify } from "node:crypto";
import { validateEvent, summarize, toRow, fromRow, COLUMNS } from "./report.js";
import { createSheetsStore, DEFAULT_SPREADSHEET } from "./sheets.js";
import handler from "./api/events.js";
const player = randomUUID(),
  attempt = randomUUID();
const make = (event, more = {}) => ({
  player,
  event,
  device: "mobile",
  os: "Android",
  browser: "Chrome",
  attempt,
  eventId: randomUUID(),
  ...more,
});
test("Validate telemetry and reject invalid data / formula input", () => {
  const raw = make("elevator", { elapsed: 32.5, remaining: 87.5 });
  const item = validateEvent(raw);
  assert.equal(item.level, 1);
  assert.deepEqual(fromRow(toRow(item)), item);
  assert.equal(validateEvent({ ...raw, device: "=IMPORTDATA()" }), null);
  assert.equal(validateEvent({ ...raw, level: 2 }), null);
  assert.equal(validateEvent({ ...raw, elapsed: 151 }), null);
});
test("Report counts devices, individual plays, defeats, timings and both clears; dedup retries", () => {
  const result = validateEvent(make("elevator", { elapsed: 30 }));
  const list = [
    validateEvent(make("start")),
    result,
    result,
    validateEvent(make("lab")),
    validateEvent(make("lab_clear", { elapsed: 45 })),
    validateEvent(make("complete")),
    validateEvent(make("failed2", { reason: "caught" })),
    validateEvent(
      make("start", {
        player: randomUUID(),
        device: "desktop",
        os: "Windows",
        attempt: randomUUID(),
      }),
    ),
  ];
  const r = summarize(list);
  assert.equal(r.eventCount, 7);
  assert.equal(r.uniquePlayers, 2);
  assert.equal(r.totals.elevator, 1);
  assert.equal(r.totals.lab_clear, 1);
  assert.equal(r.totals.complete, 1);
  assert.equal(r.averageClear[1], 30);
  assert.equal(r.averageClear[2], 45);
  assert.equal(r.unfinished, 1);
  assert.equal(r.devices.find((x) => x.key.startsWith("mobile")).defeats, 1);
  assert.equal(r.players.find((x) => x.key === player).plays, 2);
});
test("Sheets storage signs Google JWT, initializes a separate tab and appends RAW events", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  let tabs = [],
    header = [],
    rows = [],
    tokens = 0;
  const request = async (url, opt) => {
    const ok = (data) => new Response(JSON.stringify(data), { status: 200 });
    if (url === "https://oauth2.googleapis.com/token") {
      tokens++;
      const [a, b, signature] = opt.body.get("assertion").split(".");
      assert.ok(
        createVerify("RSA-SHA256")
          .update(a + "." + b)
          .verify(publicKey, signature, "base64url"),
      );
      assert.equal(
        JSON.parse(Buffer.from(b, "base64url")).iss,
        "test@example.com",
      );
      return ok({ access_token: "test-token", expires_in: 3600 });
    }
    assert.ok(url.includes(DEFAULT_SPREADSHEET));
    assert.equal(opt.headers.Authorization, "Bearer test-token");
    if (url.includes("?fields=")) return ok({ sheets: tabs });
    if (url.endsWith(":batchUpdate")) {
      tabs = [{ properties: { title: "Agent Capy Events" } }];
      return ok({});
    }
    if (opt.method === "PUT") {
      header = JSON.parse(opt.body).values[0];
      return ok({});
    }
    if (url.includes("A1%3AL1"))
      return ok({ values: header.length ? [header] : [] });
    if (url.includes(":append")) {
      assert.ok(url.includes("valueInputOption=RAW"));
      rows.push(...JSON.parse(opt.body).values);
      return ok({});
    }
    if (url.includes("A2%3AL")) return ok({ values: rows });
    throw Error("Unexpected " + url);
  };
  const store = createSheetsStore(
    {
      GOOGLE_SHEETS_CREDENTIALS: JSON.stringify({
        client_email: "test@example.com",
        private_key: privateKey,
      }),
    },
    request,
  );
  const item = validateEvent(make("start"));
  await store.append([item]);
  assert.deepEqual(header, COLUMNS);
  assert.deepEqual(await store.read(), [item]);
  assert.equal(tokens, 1);
});
test("API requires admin token and refuses false success without storage", async () => {
  const saved = { ...process.env };
  delete process.env.GOOGLE_SHEETS_CREDENTIALS;
  process.env.CAPY_ADMIN_TOKEN = "test-admin";
  const invoke = async (req) => {
    let status, body;
    await handler(req, {
      setHeader() {},
      writeHead(code) {
        status = code;
      },
      end(text) {
        body = JSON.parse(text);
      },
    });
    return [status, body];
  };
  try {
    assert.equal((await invoke({ method: "GET", headers: {} }))[0], 401);
    assert.equal(
      (
        await invoke({
          method: "GET",
          headers: { authorization: "Bearer test-admin" },
        })
      )[0],
      503,
    );
    assert.equal(
      (
        await invoke({
          method: "POST",
          headers: { "content-type": "application/json" },
          body: make("start"),
        })
      )[0],
      503,
    );
    const [status, data] = await invoke({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: [make("start")],
      localReport: async (items) => ({ count: items.length }),
    });
    assert.equal(status, 200);
    assert.equal(data.count, 1);
  } finally {
    for (const k of ["GOOGLE_SHEETS_CREDENTIALS", "CAPY_ADMIN_TOKEN"]) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});
