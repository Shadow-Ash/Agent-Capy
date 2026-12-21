import test from "node:test";
import assert from "node:assert/strict";
import {
  MAP,
  W,
  H,
  START,
  CARD,
  EXIT,
  makePrototype,
  update,
  steer,
  route,
  walk,
  sees,
  dirs,
  stop,
  PLAYER_STEP_SECONDS,
  SPEED_FACTOR,
} from "./prototype.js";
function tick(s, n) {
  for (let i = 0; i < n; i++) update(s, 1 / 60);
}
test("All walkable tiles and patrol points connected", () => {
  assert.equal(MAP.length, H);
  for (const row of MAP) assert.equal(row.length, W);
  for (let i = 0; i < W * H; i++)
    if (walk(i) && i !== START) assert.ok(route(START, i).length);
  for (const g of makePrototype().guards)
    for (const i of g.points) assert.ok(walk(i));
});
test("Walk full mission with active guards", () => {
  const s = makePrototype();
  s.random = () => 0.3;
  for (const target of [CARD, EXIT]) {
    for (const next of route(s.player.i, target)) {
      const dir = Object.keys(dirs).find((k) => dirs[k] === next - s.player.i);
      steer(s, dir, false);
      tick(s, 19);
      assert.equal(
        s.player.i,
        next,
        "Failed at " + next + " health " + s.health,
      );
    }
    assert.equal(s.intel, true);
  }
  assert.equal(s.status, "complete");
  console.log("Hearts remaining", s.health);
});
test("No seeing through walls or behind a guard", () => {
  assert.equal(sees({ i: START, face: 1 }, START + 3), true);
  assert.equal(sees({ i: START, face: 1 }, START + 6), false);
  assert.equal(sees({ i: START + 4, face: 1 }, START), false);
  assert.equal(sees({ i: START + 3, face: 1 }, START + 7), false);
});
test("Guards warn, chase, search then patrol", () => {
  const s = makePrototype(),
    g = s.guards[0];
  s.guards = [g];
  g.face = 1;
  s.player.i = g.i + 2;
  tick(s, 1);
  assert.equal(g.mode, "alert");
  tick(s, 30);
  assert.equal(g.mode, "chase");
  s.player.i = START;
  tick(s, 1);
  assert.equal(g.mode, "search");
  tick(s, 160);
  assert.equal(g.mode, "patrol");
});
test("Locked elevator, timer and contact damage", () => {
  const s = makePrototype();
  s.player.i = EXIT;
  tick(s, 1);
  assert.ok(s.events.includes("locked"));
  assert.equal(s.status, "playing");
  s.player.x = s.guards[0].x;
  s.player.y = s.guards[0].y;
  tick(s, 4);
  assert.equal(s.health, 2);
  s.time = 119.99;
  tick(s, 2);
  assert.equal(s.status, "failed");
});
test("Swipe runs continuously, stop finishes one tile, walls block", () => {
  const s = makePrototype();
  steer(s, "left");
  tick(s, 15);
  assert.equal(s.player.i, START);
  steer(s, "right");
  tick(s, 20);
  stop(s);
  tick(s, 30);
  assert.equal(s.player.i, START + 2);
});

test("Lab has connected corridors and an accessible scientist", () => {
  const s = makePrototype(2);
  try {
    for (let i = 0; i < W * H; i++)
      if (walk(i) && i !== START) assert.ok(route(START, i).length, i);
    assert.equal(s.guards.length, 5);
    s.random = () => 0.3;
    for (const n of route(START, EXIT)) {
      steer(
        s,
        Object.keys(dirs).find((k) => dirs[k] === n - s.player.i),
        false,
      );
      tick(s, 19);
      assert.equal(s.player.i, n);
    }
    assert.equal(s.status, "complete");
  } finally {
    makePrototype();
  }
});

test("Both levels use identical player and normal guard movement speeds", () => {
  for (const level of [1, 2]) {
    const s = makePrototype(level);
    s.random = () => 0.3;
    steer(s, "right", false);
    tick(s, 1);
    assert.equal(s.player.duration, 0.25 / 0.85);
    assert.equal(s.player.duration, PLAYER_STEP_SECONDS);
    assert.equal(SPEED_FACTOR, 0.85);
    assert.ok(
      s.guards.some(
        (g) => g.kind !== "shellhorn" && g.duration === 0.48 / (0.8 * 0.85),
      ),
    );
  }
});
