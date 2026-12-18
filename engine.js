import {makeLevel,DIRS,same} from "./levels.js";
export function createGame(id){const level=makeLevel(id);return{level,player:{...level.start},health:3,time:0,remaining:level.seconds,intel:false,status:"playing",enemies:level.enemies.map(e=>({...e})),projectiles:[],gadgets:{cloak:1,bypass:1,decoy:1},cloak:0,bypass:0,decoy:0,invuln:0,moveCooldown:0,events:[]}}
export const hazardOn=(h,t)=>((t+h.phase)%3.4)<1.45;
const emit=(s,type,message)=>s.events.push({type,message});
const solid=(s,x,y)=>s.level.grid[y]?.[x]!==0||(!s.bypass&&s.level.hazards.some(h=>h.type==="door"&&h.x===x&&h.y===y&&hazardOn(h,s.time)));
export function damage(s){if(s.status!=="playing"||s.invuln>0)return;s.health--;s.invuln=1.5;emit(s,"damage","Security hit!");if(s.health<=0){s.status="failed";emit(s,"fail","Agent compromised.")}}
function check(s){if(s.status!=="playing")return;if(!s.intel&&same(s.player,s.level.intelPos)){s.intel=true;emit(s,"intel","Classified intel acquired! Reach the green exit.")}
if(s.enemies.some(e=>same(e,s.player))&&!s.cloak&&!s.decoy)damage(s);
if(!s.bypass){for(const h of s.level.hazards){if(!same(s.player,h))continue;if(h.type==="spill"||(["laser","spike"].includes(h.type)&&hazardOn(h,s.time)))damage(s);if(h.type==="camera"&&hazardOn(h,s.time)&&!s.cloak&&!s.decoy&&!s.invuln){s.remaining=Math.max(0,s.remaining-4);s.invuln=1;emit(s,"alarm","Camera detected you! −4s")}}}
if(!s.bypass&&s.projectiles.some(p=>same(p,s.player)))damage(s);
if(s.status==="playing"&&same(s.player,s.level.exit)){if(s.intel){s.status="complete";emit(s,"complete","Mission complete.")}else if(!s.exitWarn){s.exitWarn=true;emit(s,"notice","Exit locked. Find the intel first.")}}else{s.exitWarn=false}}
export function move(s,dir){if(s.status!=="playing"||s.moveCooldown>0||!DIRS[dir])return false;const [dx,dy]=DIRS[dir],x=s.player.x+dx,y=s.player.y+dy;s.moveCooldown=.115;if(solid(s,x,y))return false;s.player={x,y};emit(s,"step","");check(s);return true}
export function useGadget(s,type){if(s.status!=="playing"||!Object.hasOwn(s.gadgets,type)||!s.gadgets[type])return false;s.gadgets[type]--;s[type]=type==="cloak"?6:type==="bypass"?5:5;emit(s,"gadget",({cloak:"Cloak active: 6s",bypass:"Security bypass: 5s",decoy:"Decoy deployed: 5s"})[type]);return true}
export function update(s,dt){if(s.status!=="playing")return;dt=Math.max(0,Math.min(.1,dt));const last=s.time;s.time+=dt;s.remaining=Math.max(0,s.remaining-dt);for(const k of ["cloak","bypass","decoy","invuln","moveCooldown"])s[k]=Math.max(0,s[k]-dt);if(s.remaining<=0){s.status="failed";emit(s,"fail","Maximum security reached.");return}
for(const e of s.enemies){const step=Math.floor((s.time+e.phase)/e.period);const p=e.route?.length?e.route[step%e.route.length]:(step%2?e.b:e.a);e.x=p.x;e.y=p.y}
for(const h of s.level.hazards){if(h.type==="fire"&&Math.floor((last+h.phase)/2.7)!==Math.floor((s.time+h.phase)/2.7)){const [dx,dy]=h.dir;if(dx||dy)s.projectiles.push({x:h.x,y:h.y,dx,dy,clock:0})}}
for(const p of s.projectiles){p.clock+=dt;if(p.clock>=.13){p.clock-=.13;p.x+=p.dx;p.y+=p.dy}}
s.projectiles=s.projectiles.filter(p=>s.level.grid[p.y]?.[p.x]===0);
if(Math.floor(last/.45)!==Math.floor(s.time/.45)){const belt=s.level.hazards.find(h=>h.type==="conveyor"&&same(h,s.player));if(belt){const [dx,dy]=belt.dir;const x=s.player.x+dx,y=s.player.y+dy;if(!solid(s,x,y)){s.player={x,y}}}}
check(s)}
