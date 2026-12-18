import test from "node:test";
import assert from "node:assert/strict";
import {MISSIONS,makeLevel,pathfind,DIRS,W,H} from "./levels.js";
import {createGame,move,update,useGadget,damage} from "./engine.js";
for(const m of MISSIONS){test("Mission "+(m.id+1)+" has reachable objectives and exit",()=>{const l=makeLevel(m.id);assert.equal(l.grid.length,H);assert.ok(l.grid.every(row=>row.length===W));assert.ok(pathfind(l.grid,l.start,l.intelPos).length>1);assert.ok(pathfind(l.grid,l.intelPos,l.exit).length>1);assert.deepEqual(makeLevel(m.id),l);assert.ok(l.enemies.length>0);assert.ok(l.routeLength/8<m.seconds)});test("Mission "+(m.id+1)+" objective and completion",()=>{const s=createGame(m.id);s.player={...s.level.exit};update(s,0);assert.equal(s.status,"playing");s.player={...s.level.intelPos};update(s,0);assert.equal(s.intel,true);s.player={...s.level.exit};update(s,0);assert.equal(s.status,"complete")})}
test("Walls block movement and valid corridor moves",()=>{const s=createGame(0);assert.equal(move(s,"up"),false);s.moveCooldown=0;const d=Object.keys(DIRS).find(k=>{const [dx,dy]=DIRS[k];return s.level.grid[s.player.y+dy]?.[s.player.x+dx]===0});assert.equal(move(s,d),true)});
test("Gadgets can each be used once and expire",()=>{const s=createGame(9);for(const g of Object.keys(s.gadgets)){assert.equal(useGadget(s,g),true);assert.equal(useGadget(s,g),false)}for(let i=0;i<70;i++)update(s,.1);assert.equal(s.cloak,0);assert.equal(s.bypass,0);assert.equal(s.decoy,0)});
test("Damage grants recovery window and failing stops mission",()=>{const s=createGame(0);damage(s);damage(s);assert.equal(s.health,2);s.invuln=0;damage(s);s.invuln=0;damage(s);assert.equal(s.status,"failed")});
test("Alarm timeout",()=>{const s=createGame(0);s.remaining=.05;update(s,.1);assert.equal(s.status,"failed")});
test("Invalid mission rejected",()=>assert.throws(()=>createGame(10),RangeError));
