import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { makePrototype, route, dirs, START, CARD, EXIT } from "./prototype.js";
const chrome =
    process.env.CHROME_PATH ||
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  profile = await mkdtemp(join(tmpdir(), "capy-browser-"));
const browser = spawn(
  chrome,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--remote-debugging-port=9337",
    "--user-data-dir=" + profile,
    "about:blank",
  ],
  { stdio: "ignore" },
);
const delay = (t) => new Promise((r) => setTimeout(r, t));
let ws;
try {
  let pages;
  for (let i = 0; i < 60; i++) {
    try {
      pages = await fetch("http://127.0.0.1:9337/json/list").then((r) =>
        r.json(),
      );
      break;
    } catch {
      await delay(200);
    }
  }
  assert.ok(pages?.length);
  ws = new WebSocket(pages.find((p) => p.type === "page").webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });
  let id = 0;
  const pending = new Map(),
    errors = [];
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(m.error) : p.resolve(m.result);
    } else if (m.method === "Runtime.exceptionThrown")
      errors.push(m.params.exceptionDetails.text);
  });
  const call = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      pending.set(n, { resolve, reject });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const ev = async (expression) => {
    const r = await call("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails)
      throw Error(JSON.stringify([r.exceptionDetails, errors]));
    return r.result.value;
  };
  const shot = async (n) => {
    let r = await call("Page.captureScreenshot", {
      format: "jpeg",
      quality: 87,
    });
    await writeFile(join(profile, n + ".jpg"), Buffer.from(r.data, "base64"));
  };
  const size = async (width, height) => {
    await call("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await delay(160);
  };
  const click = async (a) => {
    await ev("document.querySelector('[data-do=" + a + "]').click()");
    await delay(160);
  };
  await call("Page.addScriptToEvaluateOnNewDocument", {
    source: "Math.random=()=>.3",
  });
  await call("Runtime.enable");
  await call("Page.enable");
  await size(390, 844);
  await call("Page.navigate", {
    url: "http://localhost:" + (process.env.PORT || 5173),
  });
  await delay(1100);
  await shot("home-review");
  await click("story");

  for (let scene = 0; scene < 3; scene++) {
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [579, 922],
      [844, 390],
      [568, 320],
      [768, 1024],
      [1440, 900],
    ]) {
      await size(w, h);
      assert.ok(
        await ev(
          "(()=>{const m=document.querySelector('#menu'),a=m.querySelector('article').getBoundingClientRect(),b=m.querySelector('.skip').getBoundingClientRect();return ['hidden','clip'].includes(getComputedStyle(m).overflow)&&a.bottom<=innerHeight+1&&a.top>=b.bottom&&document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight})()",
        ),
        "story " + scene + " " + w + "x" + h,
      );
    }
    if (scene < 2) await click("next");
  }
  console.log("21 story layout checks passed");
  await size(390, 844);

  await click("start");
  await delay(250);
  await shot("game-review");
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await size(w, h);
    assert.ok(
      await ev(
        "document.querySelector('canvas').getBoundingClientRect().bottom<=innerHeight && document.querySelector('canvas').clientWidth>200 && document.documentElement.scrollWidth<=innerWidth",
      ),
    );
    console.log(w, h, "ok");
  }
  await size(390, 844);
  await call("Emulation.setTouchEmulationEnabled", { enabled: true });
  for (const [type, x] of [
    ["touchStart", 111],
    ["touchMove", 166],
    ["touchEnd", 166],
  ])
    await call("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y: 335 }],
    });
  await delay(1300);
  assert.notEqual(
    await ev("document.querySelector('time').innerText"),
    "02:00",
  );
  await click("pause");
  await click("resume");
  await click("pause");
  await click("start");

  const keyEvent = (type, key) =>
    ev(
      "window.dispatchEvent(new KeyboardEvent('" +
        type +
        "',{key:'" +
        key +
        "'}))",
    );
  const capyX = () =>
    ev(
      "(()=>{const c=document.querySelector('canvas'),w=c.width,d=c.getContext('2d').getImageData(0,0,w,100).data;let n=0,total=0;for(let i=0;i<d.length;i+=4)if(d[i]>185&&d[i+1]>90&&d[i+1]<190&&d[i+2]<125){n++;total+=(i/4)%w}return total/n})()",
    );
  for (const [right, other] of [
    ["D", "w"],
    ["ArrowRight", "ArrowUp"],
  ]) {
    const before = await capyX();
    await keyEvent("keydown", other);
    await keyEvent("keydown", right);
    await delay(75);
    await keyEvent("keyup", other);
    await delay(1150);
    await keyEvent("keyup", right);
    const after = await capyX();
    console.log(right, before, after);
    assert.ok(after - before > 65);
    await click("pause");
    await click("start");
  }
  let pos = START;
  for (const goal of [CARD, EXIT]) {
    for (const n of route(pos, goal)) {
      const k = Object.keys(dirs).find((d) => dirs[d] === n - pos),
        key = "Arrow" + k[0].toUpperCase() + k.slice(1);
      await ev(
        "for(let type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key:'" +
          key +
          "'}))",
      );
      await delay(380);
      pos = n;
    }
    if (goal === CARD)
      assert.ok(
        await ev("document.querySelector('#card').classList.contains('got')"),
      );
  }
  await delay(350);
  await shot("result-review");
  console.log(await ev("document.body.innerText"), errors);
  assert.ok(await ev("document.body.innerText.includes('Mission complete')"));
  await click("home");
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [768, 1024],
    [1440, 900],
  ]) {
    await size(w, h);
    assert.ok(
      await ev(
        '(()=>{const b=document.querySelector(".secondary"),r=b.getBoundingClientRect(),s=getComputedStyle(b);return r.bottom<=innerHeight&&r.top>=0&&r.height>=35&&parseFloat(s.borderTopWidth)>=2&&r.width>120})()',
      ),
      "secondary button " + w + "x" + h,
    );
  }
  console.log("5 secondary button layout checks passed");
  await size(390, 844);
  await click("descend");
  await click("start");
  const engine = await import("./prototype.js");
  engine.makePrototype(2);
  pos = START;
  for (const n of route(pos, engine.EXIT)) {
    const k = Object.keys(dirs).find((d) => dirs[d] === n - pos),
      key = "Arrow" + k[0].toUpperCase() + k.slice(1);
    await keyEvent("keydown", key);
    await keyEvent("keyup", key);
    await delay(380);
    pos = n;
  }
  await click("sabotage");
  await delay(9700);
  console.log(await ev("document.body.innerText"), errors);
  assert.ok(
    await ev("document.body.textContent.includes('Prototype complete')"),
  );
  assert.deepEqual(errors, []);
} finally {
  ws?.close();
  browser.kill();
  await delay(500);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
