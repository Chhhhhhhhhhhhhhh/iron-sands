const assert=require('node:assert/strict');
require('./engine.js');require('./district.js');require('./scenery.js');require('./tank-geometry.js');require('./models.js');
const {World,TankGeometry:G,Scenery:S,random,tankPush,aimElevation}=IronSands;
let passed=0;
function test(name,fn){fn();passed++;console.log(`PASS  ${name}`);}
function empty(){const w=new World();w.reset('practice');w.baseHeight=()=>0;w.obstacles=[];w.decor=[];w.allies=[];w.enemies=[];w.events=[];w.ensureWorld=()=>{};w.player=w.makeTank(0,0,0,false,0);return w;}
function run(w,seconds,input={}){for(let i=0;i<Math.ceil(seconds*60);i++){w.step(1/60,input);w.events.length=0;}}
function cover(kind,x,y,w=16,h=128,height=48){return{id:`test-${kind}`,kind,x,y,z:0,w,h,height,hp:kind==='steel'?260:130,maxHp:130,broken:false,holes:[],revision:0,variant:0,crushable:kind==='shed'||kind==='fence'};}
function aim(w,t,z=18){const q={x:t.x,y:t.y,z:t.z+z};w.player.turret=Math.atan2(t.y-w.player.y,t.x-w.player.x);w.player.elevation=aimElevation(w.player,q);return q;}
function attack(w,t,damage=999,team=1-t.team){w.hitTank(t,{damage,team,owner:w.player.id,player:team===0});}

test('Seed reproduces terrain and scenery, while a different seed changes both',()=>{
 const a=new World(11),b=new World(11),c=new World(12);for(const[x,y]of[[0,0],[700,-500],[-900,400],[7000,12000]]){assert.equal(a.heightAt(x,y),b.heightAt(x,y));assert.ok(Number.isFinite(c.heightAt(x,y)));}assert.notEqual(a.heightAt(700,-500),c.heightAt(700,-500));
 const fingerprint=w=>w.obstacles.map(o=>`${o.kind}:${o.x.toFixed(1)}:${o.y.toFixed(1)}`).join();assert.equal(fingerprint(a),fingerprint(b));assert.notEqual(fingerprint(a),fingerprint(c));
});
test('Twelve generated maps deploy equal six-tank rosters with symmetric combined-arms classes',()=>{
 const w=new World();for(let seed=1;seed<=12;seed++){w.reset('campaign',false,{seed});const blue=[w.player,...w.allies],red=w.enemies;assert.equal(blue.length,6);assert.equal(red.length,6);assert.equal(blue.filter(t=>t.heavy).length,2);assert.equal(red.filter(t=>t.heavy).length,2);assert.equal(blue.filter(t=>t.ifv).length,1);assert.equal(red.filter(t=>t.ifv).length,1);assert.equal(blue.filter(t=>t.scout).length,1);assert.equal(red.filter(t=>t.scout).length,1);for(const t of w.tanks)assert.ok(w.canOccupy(t,t.x,t.y));}
});
test('Settlement buildings are common and most cacti are shorter than the tank turret',()=>{
 const w=new World(71);const c=w.decor.filter(d=>d.kind==='cactus');assert.ok(w.obstacles.filter(o=>['house','garage','ruin'].includes(o.kind)).length>30);assert.ok(c.filter(d=>d.size*55<37).length/c.length>.8);assert.ok(c.some(d=>d.size*55>50));
});
test('Painted scenery and collision occupy the same cells, including roof tanks and damage',()=>{
 const occupied=boxes=>{
  const cells=new Set();
  for(const b of boxes)for(let z=b.z;z<b.z+b.d;z+=4)for(let y=b.y;y<b.y+b.h;y+=4)for(let x=b.x;x<b.x+b.w;x+=4)cells.add(x+','+y+','+z);
  return cells;
 };
 let testedRoof=false;
 for(const kind of ['house','garage','ruin','rock','shed'])for(let i=0;i<4;i++){
  const o=cover(kind,120+i*6,64,96,80,64);
  if(i%2)o.holes=[{x:0,y:36,z:30,r:18}];
  const g=S.geometry(o);
  assert.deepEqual(occupied(g.solid),occupied(g.boxes));
  if(g.bounds.height>o.height+40){
   const b=g.solid.find(b=>b.z+b.d===g.bounds.height);
   const hit=S.ray({x:o.x-120,y:o.y+b.y+b.h/2,z:o.z+g.bounds.height-2},{x:1,y:0,z:0},o);
   assert.ok(hit);testedRoof=true;
  }
 }
 assert.ok(testedRoof);
});
test('Tank driving, reversing and steering remain responsive',()=>{const w=empty();run(w,1,{throttle:1});assert.ok(w.player.x>50);run(w,3,{throttle:-1});assert.ok(w.player.x<0);const a=w.player.angle;run(w,1,{steer:1});assert.ok(Math.abs(w.player.angle-a)>.5);});
test('Track phase follows travel, reverses direction and counter-rotates during pivot turns',()=>{
 const w=empty();run(w,1,{throttle:1});assert.ok(w.player.trackLeft>30);assert.ok(Math.abs(w.player.trackLeft-w.player.trackRight)<.01);run(w,2,{throttle:-1});const phase=w.player.trackLeft;run(w,.5,{throttle:-1});assert.ok(w.player.trackLeft<phase);w.player.speed=0;w.player.vx=w.player.vy=0;const l=w.player.trackLeft,r=w.player.trackRight;run(w,.5,{steer:1});assert.ok(w.player.trackLeft>l&&w.player.trackRight<r);const stopped=w.player.trackLeft;run(w,.3);assert.equal(w.player.trackLeft,stopped);
});
test('Hull-side clearance follows the widened tracks at actual wall faces',()=>{
 const w=empty(),wall=cover('stone',0,45,160,12,32),p=w.player;
 w.obstacles=[wall];
 const bounds=S.geometry(wall).bounds,edge=bounds.y-bounds.h*.5;
 const clearance=edge-G.HALF_WIDTH;
 assert.ok(w.canOccupy(p,0,clearance-1));
 assert.equal(w.canOccupy(p,0,clearance+1.5),false);
 p.y=clearance-1;run(w,1,{throttle:1});assert.ok(p.x>40);
});
test('A long hull cannot drive through a solid wall or rotate its nose into it',()=>{
 const w=empty();w.obstacles=[cover('steel',120,0,16,160,64)];run(w,5,{throttle:1});assert.ok(w.player.x<75);assert.ok(w.canOccupy(w.player,w.player.x,w.player.y));w.player.x=85;w.player.angle=Math.PI/2;assert.ok(w.canOccupy(w.player,85,0));assert.equal(w.canOccupy(w.player,85,0,0),false);
});
test('Garage door openings are open to driving and rays, while real walls still block',()=>{
 const w=empty(),o=cover('garage',0,0,128,112,64);w.obstacles=[o];w.player.y=-95;w.player.angle=Math.PI/2;assert.ok(w.canOccupy(w.player,0,-70));assert.ok(w.canOccupy(w.player,0,-25));assert.equal(w.canOccupy(w.player,52,-25),false);
 const hit=S.ray({x:0,y:-120,z:24},{x:0,y:1,z:0},o);assert.ok(hit.t>160);const wall=S.ray({x:52,y:-120,z:24},{x:0,y:1,z:0},o);assert.ok(wall.t<75);
});
test('Rounded rock corners do not inherit the enclosing rectangular hitbox',()=>{
 const o=cover('rock',0,0,96,96,52);assert.equal(S.ray({x:46,y:-100,z:46},{x:0,y:1,z:0},o),null);assert.ok(S.ray({x:0,y:-100,z:20},{x:0,y:1,z:0},o));
});
test('Oriented tank-to-tank contacts catch nose collisions without blocking empty side space',()=>{
 const w=empty(),a=w.player,b=w.makeTank(70,0,1);
 assert.ok(tankPush(a,b));b.x=0;b.y=G.HALF_WIDTH*2+2;assert.equal(tankPush(a,b),null);
 b.y=G.HALF_WIDTH*2-1;assert.ok(tankPush(a,b));
 b.angle=Math.PI/2;b.y=56;assert.ok(tankPush(a,b));
});
test('Driving crushes cacti, records the destruction and emits a visible debris event',()=>{
 const w=empty();w.decor=[{id:'cactus',x:70,y:0,z:0,kind:'cactus',size:.5,angle:0,broken:false}];let crushed=false;for(let i=0;i<100;i++){w.step(1/60,{throttle:1});crushed||=w.events.some(e=>e.type==='crush');w.events=[];}assert.ok(w.decor[0].broken&&w.damage.get('cactus').broken&&crushed);assert.ok(w.player.x>100);
});
test('A moving tank crushes wooden sheds and fences but not masonry',()=>{
 for(const kind of['shed','fence','stone']){const w=empty(),o=cover(kind,100,0,16,120,40);w.obstacles=[o];run(w,3,{throttle:1});assert.equal(o.broken,kind!=='stone');if(kind==='stone')assert.ok(w.player.x<65);else assert.ok(w.player.x>180);}
});
test('Crushing state survives chunk unloading and revisiting',()=>{
 const w=new World();const d=w.decor.find(d=>d.kind==='cactus');w.crushPlant(d);w.player.x=10000;w.ensureWorld();w.player.x=0;w.ensureWorld();assert.ok(w.decor.find(x=>x.id===d.id).broken);
});
test('Cannon recoil is physical, muzzle flash is emitted and reload limits firing',()=>{
 const w=empty();assert.ok(w.fire(w.player));assert.ok(w.player.speed<-10&&w.player.recoil>1);assert.ok(w.events.some(e=>e.type==='shot'&&e.player));assert.equal(w.fire(w.player),false);run(w,.2);assert.ok(w.player.x<0);run(w,1.5);assert.ok(w.fire(w.player));
});
test('Aimed shells damage a tank once and two hits destroy normal armor',()=>{
 const w=empty(),e=w.makeTank(390,0,1);e.angle=e.turret=Math.PI;w.enemies=[e];aim(w,e);w.fire(w.player);run(w,1.7);assert.equal(e.hp,35);assert.equal(w.hits,1);aim(w,e);w.fire(w.player);run(w,1);assert.equal(w.kills,1);assert.equal(e.hp,0);
});
test('Track ends, turret shoulders and barrel edges match rotated, sloped and heavy models',()=>{
 for(const heavy of[false,true])for(const angle of[0,1.3])for(const[part,point]of[['body',{x:37,y:24,z:5}],['body',{x:-37,y:-24,z:5}],['turret',{x:18,y:10,z:26}],['barrel',{x:63,y:3,z:0}]]){
  const w=empty(),t=w.makeTank(420,-70,1,heavy);t.angle=angle;t.turret=angle+.8;t.elevation=.12;t.z=120;t.terrain=(x,y)=>x*.02+y*.01;t.recoil=.4;t.travel=5;t.vx=25;w.enemies=[t];const q=G.toWorld(point,G.transform(t,part)),o={x:q.x,y:q.y,z:q.z+70};assert.equal(w.ray(o,{x:0,y:0,z:-1},85,true,w.player).hit?.tank,t);const shell={...o,dx:0,dy:0,dz:-1,speed:650,life:1,team:0,owner:w.player.id,player:true,damage:65,bounces:1,dead:false};w.updateShell(shell,.12);assert.equal(t.hp,t.maxHp-65);
 }
});
test('Empty space beside or above the tracks remains a miss',()=>{
 const w=empty(),t=w.makeTank(400,0,1),tr=G.transform(t,'body');for(const[y,z]of[[G.HALF_WIDTH+2,5],[G.HALF_WIDTH-1,27],[0,58]]){const a=G.toWorld({x:-100,y,z},tr),b=G.toWorld({x:100,y,z},tr),l=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);assert.equal(G.ray(a,{x:(b.x-a.x)/l,y:(b.y-a.y)/l,z:(b.z-a.z)/l},t),null);}
});
test('Visible masonry breaks locally; a second ray can pass through the actual breach',()=>{
 const w=empty(),o=cover('house',150,0,112,96,80);o.hp=1000;w.obstacles=[o];const origin={x:0,y:0,z:24},dir={x:1,y:0,z:0};const before=S.ray(origin,dir,o);assert.ok(before.t<100);w.damageObject(o,65,{x:94,y:0,z:24});const after=S.ray(origin,dir,o);assert.ok(after.t>190);assert.ok(o.holes.length>0);assert.ok(S.geometry(o).revision>0);
});
test('Mounds and rock formations are destructible and leave rubble rather than invisible blockers',()=>{
 for(const kind of['mound','rock']){const w=empty(),o=cover(kind,180,0,80,72,36);w.obstacles=[o];w.damageObject(o,200,{x:145,y:0,z:10});assert.ok(o.broken);assert.ok(w.canOccupy(w.player,180,0));assert.equal(S.ray({x:0,y:0,z:12},{x:1,y:0,z:0},o),null);assert.ok(S.geometry(o).boxes.length>0);}
});
test('Ground impacts excavate a crater, create a rim and persist after travelling away',()=>{
 const w=empty();w.player.elevation=-.25;w.fire(w.player);run(w,1);assert.ok(w.craters.length>0);const c=w.craters[0];assert.ok(w.heightAt(c.x,c.y)<-10);assert.ok(w.heightAt(c.x+c.radius*1.15,c.y)>0);const depth=w.heightAt(c.x,c.y);w.player.x=10000;w.ensureWorld();w.player.x=0;assert.equal(w.heightAt(c.x,c.y),depth);assert.ok(w.terrainRevision>0);
});
test('Repeated explosions have bounded depth and vehicles conform to the crater floor',()=>{
 const w=empty();for(let i=0;i<25;i++)w.makeCrater(0,0,38,13);assert.equal(w.heightAt(0,0),-28);w.step(1/60);assert.equal(w.player.z,-28);assert.ok(Number.isFinite(w.player.z));
});
test('Destroyed buildings and their local breach records persist across region reloads',()=>{
 const w=new World(),o=w.obstacles.find(o=>o.kind==='house');w.damageObject(o,65,{x:o.x-o.w/2,y:o.y,z:o.z+20});const id=o.id,hp=o.hp;w.player.x=10000;w.ensureWorld();w.player.x=0;w.ensureWorld();const restored=w.obstacles.find(o=>o.id===id);assert.equal(restored.hp,hp);assert.equal(restored.holes.length,1);
});
test('Nearby cover blocks muzzle spawning, and heavy steel cover absorbs AP cleanly with zero bounce',()=>{
 const w=empty(),e=w.makeTank(300,0,1);w.enemies=[e];w.obstacles=[cover('stone',42,0,12,100,80)];aim(w,e);w.fire(w.player);run(w,.8);assert.equal(e.hp,100);assert.ok(w.damage.size>0);
 const r=empty(),steel=cover('steel',180,0,16,160,80);r.obstacles=[steel];r.fire(r.player);assert.equal(r.shells[0].bounces,0);
 let bounced=false,steelImpact=false;
 for(let i=0;i<30;i++){r.step(1/60);bounced||=r.events.some(ev=>ev.type==='bounce'||ev.type==='armorBounce');steelImpact||=r.events.some(ev=>ev.type==='impact'&&ev.kind==='steel');r.events=[];}
 assert.equal(bounced,false);assert.ok(steelImpact);assert.equal(steel.hp,260-65);
});
test('Friendly fire is harmless and a teammate physically blocks a shell',()=>{
 const w=empty(),friend=w.makeTank(180,0,0),enemy=w.makeTank(390,0,1);w.allies=[friend];w.enemies=[enemy];attack(w,friend,65,0);assert.equal(friend.hp,100);aim(w,enemy);w.fire(w.player);run(w,1);assert.equal(friend.hp,100);assert.equal(enemy.hp,100);assert.equal(w.kills,0);
});
test('Smoke blocks line of sight and repairs restore armor plus one smoke charge',()=>{
 const w=empty(),a={x:-70,y:0,z:0},b={x:120,y:0,z:0};assert.ok(w.clearSight(a,b));assert.ok(w.useSmoke());assert.equal(w.clearSight(a,b),false);run(w,6.2);assert.ok(w.clearSight(a,b));w.player.hp=40;w.player.smoke=1;w.pickups=[{x:w.player.x,y:w.player.y,z:0,life:10}];w.step(1/60);assert.equal(w.player.hp,75);assert.equal(w.player.smoke,2);
});
test('Each destroyed opponent scores exactly once for the attacking team',()=>{
 const w=new World();w.reset();const enemy=w.enemies[0],ally=w.allies[0];attack(w,enemy);attack(w,enemy);assert.deepEqual(w.teamKills,[1,0]);attack(w,ally,999,1);assert.deepEqual(w.teamKills,[1,1]);assert.equal(w.kills,1);
});
test('Player death costs a team point but respawns the player into the same match',()=>{
 const w=new World();w.reset();w.updateEnemy=()=>{};const id=w.player.id;attack(w,w.player,999,1);assert.equal(w.state,'playing');assert.equal(w.player.hp,0);assert.equal(w.teamKills[1],1);run(w,5.3);assert.notEqual(w.player.id,id);assert.equal(w.player.hp,100);assert.equal(w.deaths,1);assert.ok(w.player.spawnShield>0);attack(w,w.player,999,1);assert.equal(w.player.hp,100);
});
test('Enemy replacements wait if every available position is visible',()=>{
 const w=new World();w.reset();w.updateEnemy=()=>{};w.visibilityProbe=()=>true;attack(w,w.enemies[0]);run(w,6);assert.equal(w.enemies.length,5);w.visibilityProbe=()=>false;run(w,1);assert.equal(w.enemies.length,6);
});
test('All three kill limits decide both victory and defeat then freeze simulation',()=>{
 for(const limit of[30,50,100])for(const team of[0,1]){const w=new World();w.reset('campaign',false,{killLimit:limit});w.teamKills[team]=limit-1;attack(w,team===0?w.enemies[0]:w.allies[0],999,team);assert.equal(w.winner,team);assert.equal(w.state,team===0?'victory':'defeat');const time=w.time,x=w.player.x;run(w,1,{throttle:1,fire:true});assert.equal(w.time,time);assert.equal(w.player.x,x);}
});
test('A new match resets terrain damage, scores and roster while accepting a new seed',()=>{
 const w=new World();w.reset();w.makeCrater(0,0);attack(w,w.enemies[0]);w.reset('campaign',false,{seed:321,killLimit:50});assert.equal(w.seed,321);assert.equal(w.killLimit,50);assert.equal(w.craters.length,0);assert.equal(w.damage.size,0);assert.deepEqual(w.teamKills,[0,0]);assert.equal(w.allies.length+1,6);assert.equal(w.enemies.length,6);
});
test('Practice replacements obey the same off-screen spawn rule',()=>{
 const w=new World();w.reset('practice');w.visibilityProbe=()=>true;attack(w,w.enemies[0]);run(w,5);assert.equal(w.enemies.length,2);w.visibilityProbe=()=>false;run(w,1);assert.equal(w.enemies.length,3);
});

test('Cactus roots follow crater terrain immediately and after streaming the area again',()=>{
 const w=new World(71), plant=w.decor.find(d=>d.kind==='cactus');
 const {x,y,id,z}=plant;w.makeCrater(x,y,48,15);
 assert.ok(plant.z<z-14);assert.equal(plant.z,w.heightAt(x,y));
 w.player.x=9000;w.ensureWorld();w.player.x=0;w.ensureWorld();
 assert.equal(w.decor.find(d=>d.id===id).z,w.heightAt(x,y));
 for(let model=IronSands.Models.plant('cactus');model;model=model.coarse)
  assert.ok(model.voxels.some(v=>v.z<0),'roots remain embedded at every detail level');
});
test('Standard rounds reach a distant tank quickly and a thin wall still stops them',()=>{
 const w=empty(),e=w.makeTank(850,0,1);e.angle=e.turret=Math.PI;w.enemies=[e];aim(w,e);
 assert.ok(w.fire(w.player));run(w,.45);assert.equal(e.hp,100);run(w,.15);assert.equal(e.hp,35);
 const coverWorld=empty(),target=coverWorld.makeTank(850,0,1);
 target.angle=target.turret=Math.PI;
 coverWorld.enemies=[target];coverWorld.obstacles=[cover('stone',425,0,12,100,55)];
 aim(coverWorld,target);coverWorld.fire(coverWorld.player);run(coverWorld,.8);
 assert.equal(target.hp,100);assert.ok(coverWorld.obstacles[0].hp<130);
});
test('Repeated replacements for one seat scatter around live fighting, outside nearby enemy positions',()=>{
 const w=empty();w.mode='campaign';w.addRegion=()=>{};w.visibilityProbe=()=>false;
 w.player.x=2450;w.player.y=3100;w.enemies=[w.makeTank(2850,3100,1)];
 w.recentFights=[{x:2650,y:3100,time:w.time}];
 const positions=Array.from({length:20},()=>w.spawnPosition(1,2));
 assert.ok(positions.every(Boolean));
 assert.ok(positions.every(p=>Math.hypot(p.x-2650,p.y-3100)>=734&&Math.hypot(p.x-w.player.x,p.y-w.player.y)>650));
 assert.ok(new Set(positions.map(p=>Math.floor(p.x/120)+','+Math.floor(p.y/120))).size>=7);
 w.recentFights=[{x:4800,y:2900,time:w.time}];const next=w.spawnPosition(1,2);
 assert.ok(Math.hypot(next.x-4800,next.y-2900)<1230);
});
test('Guided shots require a sustained enemy lock and lose acquisition behind cover or when switched',()=>{
 const w=empty(),p=w.player,e=w.makeTank(790,0,1);e.angle=e.turret=Math.PI;w.enemies=[e];const q=aim(w,e);
 w.selectWeapon(2);assert.equal(w.fire(p),false);run(w,.45,{aim:q});
 assert.equal(p.lockId,e.id);assert.equal(w.fire(p),false);
 w.obstacles=[cover('steel',390,0,16,150,90)];run(w,.05,{aim:q});assert.equal(p.lockId,0);
 w.obstacles=[];run(w,1,{aim:q});assert.equal(p.lockTime,IronSands.COMBAT.lockTime);
 w.selectWeapon(1);w.selectWeapon(2);assert.equal(p.lockTime,0);assert.equal(w.fire(p),false);
 run(w,1,{aim:q});assert.ok(w.fire(p));assert.equal(w.shells[0].targetId,e.id);
 e.y=63;run(w,1.3);assert.equal(e.hp,40);assert.equal(w.hits,1);
});
test('A direct reticle hit on a front-facing barrel locks the whole tank at either model scale',()=>{
 for(const heavy of [false,true]){
  const w=empty(),p=w.player,e=w.makeTank(750,0,1,heavy);
  e.angle=e.turret=Math.PI;w.enemies=[e];w.selectWeapon(2);
  const eye={x:-205,y:0,z:G.GUN_Z*(heavy?G.SCALE:1)};
  const reticle=w.ray(eye,{x:1,y:0,z:0},1500,true,p);reticle.eye=eye;
  assert.equal(reticle.hit?.tank,e);assert.ok(e.x-reticle.x>55);
  run(w,1.15,{aim:reticle});assert.equal(p.lockId,e.id);assert.equal(p.lockTime,IronSands.COMBAT.lockTime);
 }
});
test('Smoke breaks acquisition and in-flight tracking; a moving tank can evade the unguided round',()=>{
 const w=empty(),p=w.player,e=w.makeTank(850,0,1);w.enemies=[e];const q=aim(w,e);
 w.selectWeapon(2);run(w,1,{aim:q});assert.equal(w.threatFor(e),'locking');
 assert.ok(w.useSmoke(e));assert.equal(p.lockId,0);assert.equal(w.threatFor(e),'');
 run(w,6.3);run(w,1.1,{aim:q});assert.ok(w.fire(p));const shell=w.shells[0];
 assert.equal(w.threatFor(e),'incoming');run(w,.15);const travelled=shell.x;
 run(w,.7);assert.ok(w.useSmoke(e));assert.equal(shell.targetId,0);
 e.y=100;run(w,.45);assert.ok(shell.x>travelled);assert.equal(e.hp,100);
 run(w,.4);assert.ok(w.smokes[0].radius>=185);
 const cloud=w.smokes[0];
 assert.ok(w.smokeBetween({x:cloud.x-230,y:cloud.y+145,z:28},{x:cloud.x+230,y:cloud.y+145,z:28}));
 assert.equal(w.smokeBetween({x:cloud.x-230,y:cloud.y,z:190},{x:cloud.x+230,y:cloud.y,z:190}),false);
});
test('Passive repair starts after eight clear seconds, restarts on damage and stops at full armor',()=>{
 const w=empty(),p=w.player;attack(w,p,40,1);run(w,7.8);assert.equal(p.hp,60);
 run(w,.7);assert.ok(p.hp>61&&p.hp<62);
 attack(w,p,10,1);const hp=p.hp;run(w,7.8);assert.equal(p.hp,hp);
 w.state='paused';run(w,2);assert.equal(p.hp,hp);w.state='playing';
 run(w,26);assert.equal(p.hp,100);assert.equal(w.useRepair(),false);
});
test('Manual repair heals over time and actual damage interrupts it without refunding cooldown',()=>{
 const w=empty(),p=w.player;attack(w,p,65,1);assert.ok(w.useRepair());run(w,1);
 assert.ok(Math.abs(p.hp-45)<.01);assert.equal(w.useRepair(),false);
 p.spawnShield=.3;attack(w,p,5,1);assert.ok(p.repairLeft>0);p.spawnShield=0;
 attack(w,p,9,1);assert.ok(w.events.some(e=>e.type==='repairInterrupted'));
 const hp=p.hp;run(w,1.5);assert.equal(p.hp,hp);assert.equal(w.useRepair(),false);
 run(w,16);assert.ok(w.useRepair());run(w,4.1);assert.ok(p.hp<=100&&p.hp>hp+35);
});
test('Active defense intercepts both projectile types, ages from green to red, and allows blast damage',()=>{
 const w=empty(),p=w.player,e=w.makeTank(410,0,1);w.enemies=[e];e.turret=Math.PI;
 assert.ok(w.useDefense());assert.equal(IronSands.defensePhase(p.defenseLeft),'green');
 e.cd=0;assert.ok(w.fire(e));const normal=w.shells[0];
 let count=0;for(let i=0;i<40;i++){w.step(1/60);count+=w.events.filter(ev=>ev.type==='intercept').length;w.events=[];}
 assert.ok(normal.dead);assert.equal(count,1);assert.equal(p.hp,100);
 e.cd=0;e.weapon=2;e.lockId=p.id;e.lockTime=IronSands.COMBAT.aiLockTime;assert.ok(w.fire(e));
 const guided=w.shells[0];run(w,.8);assert.ok(guided.dead);assert.equal(p.hp,100);
 run(w,.7);assert.equal(IronSands.defensePhase(p.defenseLeft),'yellow');
 w.blast({x:p.x+42,y:p.y,z:p.z+6,team:1,owner:e.id},'ground');assert.ok(p.hp<100);
 run(w,2);assert.equal(IronSands.defensePhase(p.defenseLeft),'red');
 run(w,2);assert.equal(IronSands.defensePhase(p.defenseLeft),'off');assert.equal(w.useDefense(),false);
 e.cd=0;const before=p.hp;assert.ok(w.fire(e,1));run(w,.6);assert.ok(p.hp<before-30);
});
test('Enemy AI acquires a real lock, warns the player and loses the lock to player smoke',()=>{
 const w=empty(),p=w.player,e=w.makeTank(630,0,1,false,2);
 e.turret=e.angle=Math.PI;e.cd=0;w.enemies=[e];w.mode='campaign';
 let warned=false;for(let i=0;i<150;i++){w.step(1/60);if(w.threatFor(p)==='locking'){warned=true;break;}}
 assert.ok(warned);assert.ok(w.useSmoke());assert.equal(w.threatFor(p),'');
 run(w,1);assert.equal(e.lockId,0);assert.equal(p.hp,100);
});
test('AI targets opponents from either faction and can complete a match without scripted kills',()=>{
 const w=new World(2714);w.reset();
 let shots=0,lastScoreAt=0;
 // Several new rooflines change this seed's lines of sight. Also catch a stalled match between scores.
 const matchBudgetSeconds=8*60;
 for(let i=0;i<matchBudgetSeconds*60&&w.state==='playing';i++){
  w.step(1/60);shots+=w.events.filter(e=>e.type==='shot').length;
  if(w.events.some(e=>e.type==='destroy'))lastScoreAt=w.time;
  w.events=[];
  if(i%180===0){
   for(const t of w.tanks)assert.ok(Number.isFinite(t.x+t.y+t.z+t.hp));
   assert.ok(w.shells.length<50);assert.ok(w.chunks.size<220);
   assert.ok(w.time-lastScoreAt<90,'A running match must continue to produce team scores');
  }
 }
 assert.ok(shots>50);assert.ok(w.teamKills[0]>0&&w.teamKills[1]>0);assert.ok(['victory','defeat'].includes(w.state));assert.ok(w.teamKills.includes(30));assert.ok(w.craters.length>0);
});
test('Aimed ordinary fire waits for the barrel after a rapid turn',()=>{
 const w=empty(),p=w.player,angle=1.12;
 const aimPoint={x:Math.cos(angle)*450,y:Math.sin(angle)*450,z:25};
 run(w,.13,{aim:aimPoint,fire:true});
 assert.equal(w.shots,0);
 run(w,.55,{aim:aimPoint,fire:true});
 assert.equal(w.shots,1);
 assert.ok(Math.abs(IronSands.angleDelta(p.turret,angle))<.037);
});
test('A real, oriented hull path fits through a garage when a conservative circle does not',()=>{
 const w=empty(),o=cover('garage',0,0,112,96,64);
 w.obstacles=[o];w.player.y=-122;w.player.angle=Math.PI*.5;
 const target={x:0,y:-8};
 assert.deepEqual(w.findPath(w.player,target),[target]);
 assert.equal(w.free(0,-48,45),false);
});
test('Authored district deploys twelve clear tanks and resets its layout after a replay',()=>{
 const w=new World(9);w.reset('district');
 const signature=()=>w.obstacles.filter(o=>o.id==='tower'||o.id==='district-wall').map(o=>[o.id,o.x,o.y,o.hp]);
 const before=signature();
 assert.equal(w.tanks.length,12);
 for(const t of w.tanks)assert.ok(w.canOccupy(t,t.x,t.y),'Blocked deployment seat '+t.team+':'+t.slot);
 const wall=w.obstacles.find(o=>o.kind==='breachWall');
 w.damageObject(wall,65,null,false,true);
 assert.ok(w.district.open&&w.district.breaches===1);
 w.reset('district',false,{seed:1900});
 assert.deepEqual(signature(),before);assert.equal(w.seed,IronSands.District.SEED);assert.ok(!w.district.open);
 assert.deepEqual(w.district.seconds,[0,0]);
});
test('District points count only while a side outnumbers the other at the town gate',()=>{
 const w=new World();w.reset('district');
 const player=w.player,enemy=w.enemies[0];
 assert.ok(w.district.point.radius>=235);
 player.x=207;player.y=0;enemy.x=223;enemy.y=16;
 w.district.checkControl(2);assert.deepEqual(w.district.seconds,[0,0]);
 enemy.x=400;
 w.district.checkControl(11);assert.deepEqual(w.district.seconds,[11,0]);
 assert.equal(w.district.controlSeconds,11);
 w.district.checkControl(34);assert.equal(w.state,'victory');assert.equal(w.winner,0);
 w.reset('district');w.time=300;w.district.checkControl(1/60);assert.equal(w.state,'draw');
});
test('A scout takes the opened passage in a live district round',()=>{
 const w=new World();w.reset('district');
 for(let i=0;i<135;i++)w.step(1/60);
 const wall=w.obstacles.find(o=>o.kind==='breachWall');
 const scout=w.allies.find(t=>t.slot===3);
 w.damageObject(wall,65,null,false,true);
 let crossed=false;
 for(let i=0;i<900&&w.state==='playing';i++){
  w.step(1/60);
  crossed ||= scout.x>19&&scout.y>180&&scout.y<307;
  w.events.length=0;
 }
 assert.ok(crossed,'The allied scout must drive through the physical breach');
 assert.ok(w.district.inside.some(Boolean)||w.district.seconds.some(Boolean));
});
test('A waiting district tank steers around an ally on a wide road',()=>{
 const w=new World();w.reset('district');
 const rear=w.allies[0],front=w.player;
 w.allies=[rear];w.enemies=[];
 w.obstacles=[];w.baseHeight=()=>0;
 rear.x=-400;rear.y=0;rear.angle=0;front.x=-320;front.y=0;front.angle=0;
 const guide=w.district.traffic(rear,{x:-150,y:0});
 assert.ok(Math.abs(guide.y)>60&&guide.x>rear.x&&guide.speed>0);
 const blocks=[cover('stone',-390,56,120,16,48),cover('stone',-390,-56,120,16,48)];
 w.obstacles=blocks;rear.pullout=null;rear.yieldAfter=0;
 const yieldRoute=w.district.traffic(rear,{x:-150,y:0});
 assert.equal(yieldRoute.y,0);assert.equal(yieldRoute.speed,0);
});
test('AI resumes movement when a shot windup crosses zero between ticks',()=>{
 const w=empty(),tank=w.makeTank(0,0,1,false,0);
 w.mode='campaign';w.player.x=590;w.enemies=[tank];
 tank.turret=tank.angle=0;tank.cd=0;tank.windup=1/120;
 w.updateEnemy(tank,1/60);
 assert.equal(tank.windup,0);assert.ok(w.shells.length>0);
 assert.ok(tank.x>0);
});
test('Directional armor rewards side flanking and rear weak-spot hits while keeping frontal shots standard',()=>{
 for(const [angle,zone,expectedHp] of [[Math.PI,'front',35],[Math.PI/2,'side',25],[0,'rear',12]]){
  const w=empty(),e=w.makeTank(380,0,1);e.angle=e.turret=angle;w.enemies=[e];aim(w,e);
  w.fire(w.player);let hitEvent=null;
  for(let i=0;i<60;i++){w.step(1/60);hitEvent??=w.events.find(ev=>ev.type==='hit');w.events.length=0;}
  assert.equal(hitEvent?.zone,zone);assert.equal(e.hp,expectedHp);
 }
});
test('Player heavy chassis provides 180 armor, 120mm heavyAp/heavyHe loadout and symmetric team counts',()=>{
 const w=new World();w.reset('district',false,{playerHeavy:true});
 assert.equal(w.player.heavy,true);assert.equal(w.player.maxHp,180);assert.equal(w.player.smoke,3);
 assert.deepEqual([...w.player.weapons],['heavyAp','heavyHe']);
 assert.equal([w.player,...w.allies].filter(t=>t.heavy).length,2);
 assert.equal(w.enemies.filter(t=>t.heavy).length,2);
 assert.equal([w.player,...w.allies].filter(t=>t.ifv).length,1);
 assert.equal(w.enemies.filter(t=>t.ifv).length,1);
 const e=w.makeTank(360,0,1,true);e.angle=e.turret=Math.PI;
 const s=empty();s.reset('practice',false,{playerHeavy:true});s.baseHeight=()=>0;s.obstacles=[];s.decor=[];s.allies=[];s.enemies=[e];s.ensureWorld=()=>{};s.player=s.makeTank(0,0,0,true,0);
 aim(s,e);s.fire(s.player);assert.ok(Math.abs(s.player.reloadTotal-2.0)<.01);run(s,.6);assert.equal(e.hp,180-76);
});
test('District includes symmetrical heavy steel cover barriers and opposing scouts adapt to an open breach',()=>{
 const w=new World();w.reset('district');
 const steels=w.obstacles.filter(o=>o.id.startsWith('plaza-steel')&&o.kind==='steel');
 assert.equal(steels.length,2);assert.equal(steels[0].x,-steels[1].x);
 const wall=w.obstacles.find(o=>o.kind==='breachWall');
 w.damageObject(wall,65,null,false,true);
 const redScout=w.enemies.find(t=>t.slot===3);
 assert.equal(w.district.canFlank(redScout),false);
 w.time+=6.5;
 assert.equal(w.district.canFlank(redScout),true);
 const urgent=w.enemies.find(t=>t.slot===0);
 urgent.route=[{x:104,y:-47}];urgent.routeUrgent=false;w.district.leader=0;w.district.seconds[0]=28;
 const post=w.district.destination(urgent);
 assert.ok(Math.hypot(post.x,post.y)<Math.hypot(104,-47));
});
test('AI does not fire into a friendly tank when blasting obstructing cover',()=>{
 const w=empty(),shooter=w.makeTank(0,0,1,false,0),ally=w.makeTank(120,0,1,false,1);
 shooter.angle=shooter.turret=0;shooter.cd=0;w.player.x=420;w.enemies=[shooter,ally];
 w.obstacles=[cover('house',260,0,80,80,72)];
 w.updateEnemy(shooter,1/60);
 assert.equal(w.shells.length,0);
});
test('Four vehicle classes apply distinct 4-tier HP, exclusive 2-weapon loadouts and symmetric 6v6 combined-arms balance',()=>{
 assert.ok(IronSands.WEAPONS&&IronSands.CHASSIS,'WEAPONS and CHASSIS must be exported on IronSands');
 const specs={
  light:{maxHp:100,smoke:4,wheeled:false,weapons:['ap','atgm'],scale:1,shape:0,muzzle:65,slot1Dmg:65,slot1Reload:1.65},
  heavy:{maxHp:180,smoke:3,wheeled:false,weapons:['heavyAp','heavyHe'],scale:G.SCALE,shape:1,muzzle:65,slot1Dmg:76,slot1Reload:2.0},
  ifv:  {maxHp:90, smoke:4,wheeled:true, weapons:['auto30','tow'],scale:.98,shape:3,muzzle:54,slot1Dmg:14,slot1Reload:.11},
  scout:{maxHp:75, smoke:5,wheeled:false,weapons:['lightAp','coax20'],scale:.92,shape:2,muzzle:52,slot1Dmg:52,slot1Reload:1.15}
 };
 const speeds={},turns={};
 for(const [cls,exp] of Object.entries(specs)){
  const w=new World();
  for(const mode of ['campaign','district','canyon','snow','woodland']){
   w.reset(mode,false,{seed:401,chassis:cls});
   assert.equal(w.player.chassis,cls);
   assert.equal(w.player.heavy,cls==='heavy');
   assert.equal(w.player.ifv,cls==='ifv');
   assert.equal(w.player.scout,cls==='scout');
   assert.equal(w.player.wheeled,exp.wheeled);
   assert.equal(w.player.maxHp,exp.maxHp);
   assert.equal(w.player.hp,exp.maxHp);
   assert.equal(w.player.smoke,exp.smoke);
   assert.deepEqual([...w.player.weapons],exp.weapons);
   assert.equal(w.weaponSpec(w.player,1).id,exp.weapons[0]);
   assert.equal(w.weaponSpec(w.player,2).id,exp.weapons[1]);
   assert.equal(w.selectWeapon(3),false,'Slot 3 must be rejected under 2-weapon exclusive loadouts');
   assert.equal(w.selectWeapon(4),false,'Slot 4 must be rejected under 2-weapon exclusive loadouts');
   assert.equal(G.scaleOf(w.player),exp.scale);
   assert.equal(G.shapeIndex(w.player),exp.shape);
   assert.equal(G.muzzleOf(w.player),exp.muzzle);
   assert.ok(G.shapes[exp.shape].body.length>0&&G.shapes[exp.shape].turret.length>0);
   const blue=[w.player,...w.allies],red=w.enemies;
   assert.equal(blue.length,6);assert.equal(red.length,6);
   assert.equal(blue.filter(t=>t.heavy).length,2);assert.equal(red.filter(t=>t.heavy).length,2);
   assert.equal(blue.filter(t=>t.chassis==='light').length,2);assert.equal(red.filter(t=>t.chassis==='light').length,2);
   assert.equal(blue.filter(t=>t.ifv).length,1);assert.equal(red.filter(t=>t.ifv).length,1);
   assert.equal(blue.filter(t=>t.scout).length,1);assert.equal(red.filter(t=>t.scout).length,1);
   for(const t of w.tanks)assert.ok(w.canOccupy(t,t.x,t.y),`Blocked ${mode} seat ${t.team}:${t.slot} (${cls})`);
   assert.equal(w.roster.length,12);
   assert.ok(w.roster.every(r=>r.name&&r.chassis&&r.kills===0&&r.deaths===0));
  }
  const s=empty();s.player=s.makeTank(0,0,0,cls,0);
  const target=s.makeTank(360,0,1,'heavy');target.angle=target.turret=Math.PI;s.enemies=[target];
  aim(s,target);assert.ok(s.fire(s.player,1));
  if(cls==='ifv')assert.ok(Math.abs(s.player.autoCd-exp.slot1Reload)<.01);
  else assert.ok(Math.abs(s.player.reloadTotal-exp.slot1Reload)<.01);
  run(s,.5);assert.equal(target.hp,180-exp.slot1Dmg);
  const drive=empty();drive.player=drive.makeTank(0,0,0,cls,0);
  run(drive,2.5,{throttle:1});speeds[cls]=drive.player.speed;
  const turnW=empty();turnW.player=turnW.makeTank(0,0,0,cls,0);
  run(turnW,.8,{steer:1});turns[cls]=Math.abs(turnW.player.angle);
 }
 assert.ok(speeds.scout>speeds.ifv&&speeds.ifv>speeds.light+15&&speeds.light>speeds.heavy+20,`Speed hierarchy failed: ${JSON.stringify(speeds)}`);
 assert.ok(turns.scout>turns.ifv&&turns.ifv>turns.light&&turns.light>turns.heavy,`Turn hierarchy failed: ${JSON.stringify(turns)}`);
});
test('M-02 Heavy exclusive heavyHe (slot 2) deals 2.4x cover demolition, 94u wide splash, 52/18 craters and rejects ATGM/autocannon',()=>{
 // M-02 Heavy cannot use ATGM or autocannon; slot 2 is 120mm heavyHe
 const w=empty();w.player=w.makeTank(0,0,0,'heavy',0);
 assert.equal(w.player.autoMaxAmmo,0);assert.equal(w.selectWeapon(3),false);
 const steel=cover('steel',180,0,16,160,80);w.obstacles=[steel];
 assert.ok(w.selectWeapon(2));assert.equal(w.weaponSpec(w.player).id,'heavyHe');assert.ok(w.fire(w.player));
 assert.equal(w.shells[0].speed,IronSands.WEAPONS.heavyHe.speed);
 assert.equal(w.player.reloadTotal,IronSands.WEAPONS.heavyHe.reload);
 assert.ok(w.events.some(e=>e.type==='shot'&&e.he&&e.weaponId==='heavyHe'));
 let bounced=false,impactHe=false;
 for(let i=0;i<30;i++){w.step(1/60);bounced||=w.events.some(e=>e.type==='bounce');impactHe||=w.events.some(e=>e.type==='impact'&&e.he);w.events=[];}
 assert.equal(bounced,false);assert.ok(impactHe);assert.equal(steel.hp,260-Math.round(62*2.4));
 // 2.4x building demolition + r:27 holes
 const b=empty();b.player=b.makeTank(0,0,0,'heavy',0);const house=cover('house',200,0,96,80,72);house.hp=300;b.obstacles=[house];
 b.selectWeapon(2);b.fire(b.player);run(b,.6);assert.equal(house.hp,300-Math.round(62*2.4));assert.ok(house.holes.length===1&&house.holes[0].r>=26);
 // 94u wide splash & 52/18 big crater + bypasses APS via nearby blast
 const c=empty();c.player=c.makeTank(0,0,0,'heavy',0);const e=c.makeTank(250,78,1);c.enemies=[e];
 c.selectWeapon(2);const groundTarget={x:250,y:0,z:0};
 c.player.turret=0;c.player.elevation=aimElevation(c.player,groundTarget,IronSands.WEAPONS.heavyHe.speed);
 assert.ok(c.fire(c.player));
 let hitEv=null;
 for(let i=0;i<60;i++){c.step(1/60);hitEv??=c.events.find(ev=>ev.type==='hit'&&ev.he&&ev.splash);c.events=[];}
 assert.ok(hitEv&&hitEv.weaponId==='heavyHe');assert.ok(e.hp<100);
 assert.ok(c.craters.length>0&&c.craters[0].radius===52&&c.craters[0].depth===18);
 const apsTarget=c.makeTank(0,0,1);c.enemies=[apsTarget];c.useDefense(apsTarget);
 c.blast({x:72,y:0,z:2,team:0,owner:c.player.id,player:true,he:true,weapon:2,weaponId:'heavyHe',splashRadius:94,splashDamage:38,craterR:52,craterD:18},'ground');
 assert.ok(apsTarget.hp<100,'heavyHe wide splash must still damage an APS-protected tank from nearby blast');
});
test('Ricochet is completely removed: angled AP hits on light and heavy armor penetrate cleanly',()=>{
 // Grazing AP shot on angled light tank penetrates with 0 ricochets
 const w=empty(),e=w.makeTank(320,0,1);e.angle=e.turret=Math.PI-0.15;w.enemies=[e];
 const tr=G.transform(e,'body'),aimPt=G.toWorld({x:15,y:19,z:15.5},tr);
 const shell={x:0,y:aimPt.y,z:aimPt.z,px:0,py:aimPt.y,pz:aimPt.z,dx:1,dy:0,dz:0,speed:1500,life:1,team:0,owner:w.player.id,player:true,damage:65,bounces:0,bounced:false,dead:false,weapon:1,guided:false,he:false,auto:false,targetId:0};
 w.shells.push(shell);
 let ricochetEv=false,hitEv=null;
 for(let i=0;i<30;i++){w.step(1/60);ricochetEv||=w.events.some(ev=>ev.type==='armorBounce'||ev.type==='bounce');hitEv??=w.events.find(ev=>ev.type==='hit');w.events=[];}
 assert.equal(ricochetEv,false,'Angled AP shot must never trigger armorBounce');
 assert.ok(hitEv&&e.hp===35,'Angled AP shot must penetrate cleanly');
 // Steep angled hit on heavy front armor also penetrates cleanly
 const steepAngle=Math.PI/2+Math.asin(0.27);
 const hw=empty(),heTank=hw.makeTank(320,0,1,'heavy');heTank.angle=heTank.turret=steepAngle;hw.enemies=[heTank];
 const hPt=G.toWorld({x:36,y:-10,z:14},G.transform(heTank,'body'));
 const hShell={x:0,y:hPt.y,z:hPt.z,px:0,py:hPt.y,pz:hPt.z,dx:1,dy:0,dz:0,speed:1500,life:1,team:0,owner:hw.player.id,player:true,damage:65,bounces:0,bounced:false,dead:false,weapon:1,guided:false,he:false,auto:false,targetId:0};
 hw.shells.push(hShell);
 let heavyBounce=false;
 for(let i=0;i<30;i++){hw.step(1/60);heavyBounce||=hw.events.some(ev=>ev.type==='armorBounce'||ev.type==='bounce');hw.events=[];}
 assert.equal(heavyBounce,false,'Heavy armor must never ricochet');
 assert.ok(heTank.hp<heTank.maxHp,'Angled hit on heavy tank must deal direct damage');
});
test('Track damage applies a 45% mobility penalty and manual repair clears it immediately',()=>{
 // Baseline undamaged forward distance and turn angle
 const ref=empty();run(ref,.9,{throttle:1});const normalDist=ref.player.x;
 const refTurn=empty();run(refTurn,.6,{steer:1});const normalTurn=Math.abs(refTurn.player.angle);
 // AP hit to lower tracks triggers trackHit and debuffs speed & turn
 const w=empty(),p=w.player;
 const tr=G.transform(p,'body'),hitPt=G.toWorld({x:10,y:G.HALF_WIDTH-2,z:6},tr);
 const shell={x:hitPt.x,y:hitPt.y+90,z:hitPt.z,px:hitPt.x,py:hitPt.y+90,pz:hitPt.z,dx:0,dy:-1,dz:0,speed:1500,life:1,team:1,owner:999,player:false,damage:50,bounces:1,bounced:false,dead:false,weapon:1,guided:false,he:false,targetId:0};
 w.shells.push(shell);
 let trackEv=null;
 for(let i=0;i<20;i++){w.step(1/60);trackEv??=w.events.find(ev=>ev.type==='trackHit'&&ev.victimPlayer);w.events=[];}
 assert.ok(trackEv,'Lower hull AP hit must emit trackHit');
 assert.ok(p.trackDamageLeft>1.8);
 run(w,.9,{throttle:1});
 assert.ok(p.x<normalDist*.68,`Expected tracked movement penalty, moved ${p.x} vs ${normalDist}`);
 // Turn penalty check
 const tw=empty();tw.player.trackDamageLeft=2.2;
 run(tw,.6,{steer:1});
 assert.ok(Math.abs(tw.player.angle)<normalTurn*.62);
 // Manual repair immediately clears trackDamageLeft even at full HP
 const rw=empty();rw.player.hp=rw.player.maxHp;rw.player.trackDamageLeft=2.2;
 assert.ok(rw.useRepair());
 assert.equal(rw.player.trackDamageLeft,0);
 assert.ok(rw.events.some(e=>e.type==='repairStart'&&e.clearedTracks));
 // HE splash > 18 also damages tracks
 const hw=empty();hw.blast({x:hw.player.x+16,y:hw.player.y,z:hw.player.z+4,team:1,owner:999,he:true,weapon:3},'ground');
 assert.ok(hw.player.trackDamageLeft>=2.19);
 assert.ok(hw.events.some(e=>e.type==='trackHit'&&e.victimPlayer));
});
test('Free Practice auto-respawns the player after destruction without triggering defeat',()=>{
 const w=new World();w.reset('practice');const oldId=w.player.id;
 attack(w,w.player,999,1);
 assert.equal(w.state,'playing');assert.equal(w.winner,null);
 assert.equal(w.player.hp,0);assert.ok(w.practiceRespawnTimer>1.5);
 let respawned=false;
 for(let i=0;i<150;i++){w.step(1/60);respawned||=w.events.some(e=>e.type==='practiceRespawn');w.events=[];}
 assert.ok(respawned,'Practice must emit practiceRespawn');
 assert.equal(w.state,'playing');assert.notEqual(w.player.id,oldId);
 assert.equal(w.player.hp,w.player.maxHp);assert.ok(w.player.spawnShield>0);
});
test('Second authored map canyon (赤峡油站) deploys cleanly with fuel depots, steel walls, breach and control scoring',()=>{
 assert.equal(IronSands.District.MAPS.canyon.seed,24813);
 assert.equal(IronSands.District.MAPS.canyon.name,'赤峡油站');
 for(const opts of [{mode:'canyon',o:{}},{mode:'district',o:{districtMap:'canyon'}}]){
  const w=new World(9);w.reset(opts.mode,false,opts.o);
  assert.equal(w.seed,IronSands.District.MAPS.canyon.seed);
  assert.equal(w.district.mapId,'canyon');
  assert.equal(w.district.name,'赤峡油站');
  assert.equal(w.district.point.name,'油站高地');
  assert.equal(w.tanks.length,12);
  for(const t of w.tanks)assert.ok(w.canOccupy(t,t.x,t.y),'Blocked canyon seat '+t.team+':'+t.slot);
  // Distinct terrain relief: raised central plateau & canyon rims
  assert.ok(w.baseHeight(0,0)>w.baseHeight(320,0)+6,'Central plateau must be elevated');
  assert.ok(w.baseHeight(0,-500)>w.baseHeight(0,-250)+10,'North canyon rim must rise');
  // Symmetrical steel bunkers & fuelDepots
  const steels=w.obstacles.filter(o=>o.kind==='steel');
  const depots=w.obstacles.filter(o=>o.kind==='fuelDepot');
  assert.ok(steels.length>=4,'Canyon must include flanking steel bunkers');
  assert.ok(depots.length>=5,'Canyon must include fuelDepot structures');
  // FuelDepot collision matches painted boxes
  const g=S.geometry(depots[0]);assert.ok(g.boxes.length>20&&g.solid.length>0);
  // Breach wall opens on one shot and opposing scout adapts after 6s
  const wall=w.obstacles.find(o=>o.kind==='breachWall');
  assert.ok(wall&&wall.id==='district-wall');
  w.damageObject(wall,65,null,false,true);
  assert.ok(w.district.open&&w.district.breaches===1);
  const redScout=w.enemies.find(t=>t.slot===3);
  assert.equal(w.district.canFlank(redScout),false);
  w.time+=6.5;assert.equal(w.district.canFlank(redScout),true);
  // Control scoring reaches victory at 45s
  w.player.x=0;w.player.y=0;
  for(const e of w.enemies){e.x=480;e.y=0;}
  w.district.checkControl(45);
  assert.equal(w.state,'victory');assert.equal(w.winner,0);
 }
});
test('Slope clamping, corner wall-slide forgiveness, turretRate and roster K/D tracking work cleanly',()=>{
 const w=empty();
 w.player.terrain=(x,y)=>x*1.2-y*1.5;
 const p=G.pose(w.player);
 assert.equal(p.slopeX,.32);assert.equal(p.slopeY,-.32);
 // Corner wall-slide forgiveness: grazing a block corner by ~10u slides past smoothly instead of dead-stopping
 const sw=empty();sw.obstacles=[cover('stone',100,40,40,40,48)];
 sw.player.x=30;sw.player.y=4;sw.player.angle=0;
 run(sw,1.5,{throttle:1});
 assert.ok(sw.player.x>85,'Tank grazing a block corner should slide past smoothly');
 // turretRate tracks rotation and returns to 0
 const tw=empty();
 tw.step(1/60,{aim:{x:0,y:400,z:20}});
 assert.ok(Math.abs(tw.player.turretRate)>1);
 tw.player.turret=Math.PI/2;
 tw.step(1/60,{aim:{x:0,y:400,z:20}});
 assert.ok(Math.abs(tw.player.turretRate)<.05);
 // Roster K/D updates on kill/death
 const rw=new World();rw.reset('district');
 const enemy=rw.enemies[0];
 attack(rw,enemy,999,0);
 assert.equal(rw.roster.find(r=>r.team===0&&r.slot===0).kills,1);
 assert.equal(rw.roster.find(r=>r.team===1&&r.slot===enemy.slot).deaths,1);
});
test('随机荒野 6v6 simulation stays fast with spatial grid (average tick well under 25ms)',()=>{
 const w=new World(2714);w.reset('campaign',false,{seed:2714});
 // Warm-up 10 ticks
 for(let i=0;i<10;i++){w.step(1/60,{throttle:1,steer:.15});w.events.length=0;}
 const ticks=600;
 const t0=performance.now();
 let maxTick=0;
 for(let i=0;i<ticks&&w.state==='playing';i++){
  const s=performance.now();
  w.step(1/60,{throttle:1,steer:Math.sin(i*.03)*.4});
  w.events.length=0;
  const dt=performance.now()-s;
  if(dt>maxTick)maxTick=dt;
 }
 const avg=(performance.now()-t0)/ticks;
 assert.ok(avg<15,`随机荒野 average tick too slow: ${avg.toFixed(2)}ms (max ${maxTick.toFixed(2)}ms)`);
});
test('M-01, M-02, M-03 and V-04 (8x8 IFV) have unmistakably distinct structural silhouettes and 12 SoA voxel buffers',()=>{
 const [m01,m02,m03,v04]=G.shapes;
 // M-01 MBT: twin rear fuel drums + mid-barrel bore evacuator + standard 65 muzzle
 const drums=m01.body.filter(b=>b.color==='drum'&&b.x<=-28);
 assert.ok(drums.length>=2,'M-01 must have rear external fuel drums');
 assert.ok(m01.barrel.some(b=>b.color==='muzzle'&&b.x>=30&&b.x<=44),'M-01 must have mid-barrel bore evacuator');
 assert.equal(G.muzzleOf({chassis:'light'}),65);
 // M-02 Heavy Fortress: front dozer plow + ERA blocks + extended rear ammo bustle + top MG + wide T muzzle brake
 assert.ok(m02.body.some(b=>b.color==='plow'&&b.x>=34),'M-02 must have front armored dozer plow');
 assert.ok(m02.body.some(b=>b.color==='era')&&m02.turret.some(b=>b.color==='era'),'M-02 must have hull and turret ERA blocks');
 assert.ok(m02.turret.some(b=>b.x<=-20),'M-02 must have extended rear ammo bustle');
 assert.ok(m02.turret.some(b=>b.z>=39),'M-02 must have top commander MG pintle');
 assert.ok(m02.barrel.some(b=>b.color==='muzzle'&&b.x>=56&&b.y<=-7&&b.y+b.h>=7),'M-02 must have wide T-shaped muzzle brake');
 assert.equal(G.muzzleOf({heavy:true}),65);
 // M-03 Scout: rear-shifted turret + right-side ATGM pod + twin whip antennas + shorter autocannon
 const turretMid=shape=>{let lo=Infinity,hi=-Infinity;for(const b of shape.turret){if(b.color==='antenna')continue;lo=Math.min(lo,b.x);hi=Math.max(hi,b.x+b.w);}return (lo+hi)/2;};
 assert.ok(turretMid(m03)<turretMid(m01)-3,`M-03 turret (${turretMid(m03)}) must be shifted rearward vs M-01 (${turretMid(m01)})`);
 assert.ok(m03.turret.some(b=>b.color==='pod'&&b.y>=10&&b.z>=24),'M-03 must have right-side ATGM rocket pod');
 assert.ok(m03.turret.filter(b=>b.color==='antenna').length>=2,'M-03 must have twin whip antennas');
 assert.equal(G.muzzleOf({scout:true}),52);
 // V-04 狼獾 8x8 Wheeled IFV: 4 pairs of rubber tires, zero tracks, wave-breaker prow, vision slits, ATGM pod, 30mm barrel
 assert.ok(v04&&v04.body.length>0&&v04.turret.length>0&&v04.barrel.length>0,'shapes[3] (V-04 IFV) must exist');
 assert.deepEqual([...G.IFV_WHEEL_XS],[-29,-10,10,29]);
 assert.deepEqual([...G.wheelXs({ifv:true})],[-29,-10,10,29]);
 assert.ok(v04.body.filter(b=>b.color==='tire').length>=8,'V-04 IFV must have 8 rubber tire volumes');
 assert.equal(v04.body.some(b=>b.color==='track'),false,'V-04 IFV must not have caterpillar tracks');
 assert.ok(v04.body.some(b=>b.color==='window'),'V-04 IFV must have armored cabin vision slits');
 assert.ok(v04.turret.some(b=>b.color==='pod'),'V-04 IFV must have twin-tube ATGM box launcher');
 assert.ok(v04.turret.some(b=>b.color==='window'),'V-04 IFV must have top optronics sight dome');
 assert.equal(G.muzzleOf({ifv:true}),54);
 // Models.tank SoA typed arrays + 3rd coarse LOD across all 4 classes
 for(const [enemy,heavy,ally,scout,ifv] of [[false,false,false,false,false],[false,true,false,false,false],[true,false,false,true,false],[false,false,false,false,true],[true,false,false,false,true]]){
  const mdl=IronSands.Models.tank(enemy,heavy,ally,scout,ifv);
  for(const part of ['body','turret','barrel']){
   const m=mdl[part];
   assert.ok(m.count>0&&m.px instanceof Float32Array&&m.sun instanceof Uint32Array);
   assert.ok(m.coarse&&m.coarse.coarse&&m.coarse.coarse.coarse,'Tank models must include 3rd coarse LOD');
  }
 }
});
test('New snow (雪岭哨站) and woodland (林谷要塞) authored maps deploy cleanly with biome scenery, breach and scoring',()=>{
 const occupied=boxes=>{const cells=new Set();for(const b of boxes)for(let z=b.z;z<b.z+b.d;z+=4)for(let y=b.y;y<b.y+b.h;y+=4)for(let x=b.x;x<b.x+b.w;x+=4)cells.add(x+','+y+','+z);return cells;};
 const maps=[
  {id:'snow',seed:31415,name:'雪岭哨站',point:'雪岭中继站',breach:'冰壁暗道',mood:'blizzard',kinds:['house','garage','bunker','glacier','radome','steel','waterTower','breachWall']},
  {id:'woodland',seed:42197,name:'林谷要塞',point:'林谷石桥',breach:'石院缺口',mood:'morning',kinds:['house','garage','rock','steel','castleTower','windmill','bridgeWall','breachWall']}
 ];
 for(const m of maps){
  assert.equal(IronSands.District.MAPS[m.id].seed,m.seed);
  assert.equal(IronSands.District.MAPS[m.id].biome,m.id);
  assert.equal(IronSands.District.MAPS[m.id].mood,m.mood);
  for(const cls of ['light','heavy','ifv','scout']){
   const w=new World();w.reset(m.id,false,{chassis:cls});
   assert.equal(w.seed,m.seed);
   assert.equal(w.biome,m.id);
   assert.equal(w.mood,m.mood);
   assert.equal(w.district.biome,m.id);
   assert.equal(w.district.name,m.name);
   assert.equal(w.district.point.name,m.point);
   assert.equal(w.tanks.length,12);
   for(const t of w.tanks)assert.ok(w.canOccupy(t,t.x,t.y),`Blocked ${m.id} seat ${t.team}:${t.slot} (${cls})`);
  }
  const w=new World();w.reset('district',false,{districtMap:m.id});
  assert.equal(w.biome,m.id);
  assert.ok(w.obstacles.every(o=>o.biome===m.id),'All map obstacles must be tagged with map biome');
  // Verify painted == solid voxel parity on biome architecture & hero landmarks
  for(const kind of m.kinds){
   const sample=w.obstacles.find(o=>o.kind===kind);
   assert.ok(sample,`Expected ${kind} on ${m.id}`);
   const g=S.geometry(sample);
   assert.deepEqual(occupied(g.solid),occupied(g.boxes));
  }
  // Breach wall + opposing scout flank + 45s capture victory
  const wall=w.obstacles.find(o=>o.kind==='breachWall'&&o.id==='district-wall');
  assert.ok(wall);
  w.damageObject(wall,65,null,false,true);
  assert.ok(w.district.open&&w.district.breaches===1);
  const redScout=w.enemies.find(t=>t.slot===3);
  assert.equal(w.district.canFlank(redScout),false);
  w.time+=6.5;assert.equal(w.district.canFlank(redScout),true);
  w.player.x=w.district.point.x;w.player.y=w.district.point.y;for(const e of w.enemies){e.x=520;e.y=0;}
  w.district.checkControl(45);
  assert.equal(w.state,'victory');assert.equal(w.winner,0);
 }
 // Snow north radar ridge rises high above the south sunken frozen lake
 const sw=new World();sw.reset('snow');
 assert.ok(sw.baseHeight(0,-356)>sw.baseHeight(0,235)+25,'Snow north radar ridge must tower over south frozen lake');
 assert.ok(sw.baseHeight(0,500)>sw.baseHeight(0,235)+15,'Snow south shoreline must rise above frozen lake');
});
test('Multi-biome campaign generates biome-appropriate scenery, vegetation models and tree crushing/shattering',()=>{
 // Explicit biomes
 const snowW=new World();snowW.reset('campaign',false,{seed:555,biome:'snow'});
 assert.equal(snowW.biome,'snow');
 assert.ok(snowW.obstacles.every(o=>o.biome==='snow'));
 assert.ok(snowW.decor.some(d=>d.kind==='pineSnow')&&snowW.decor.some(d=>d.kind==='snowBush'));
 assert.equal(snowW.decor.some(d=>d.kind==='cactus'),false);
 const woodW=new World();woodW.reset('campaign',false,{seed:555,biome:'woodland'});
 assert.equal(woodW.biome,'woodland');
 assert.ok(woodW.obstacles.every(o=>o.biome==='woodland'));
 assert.ok(woodW.decor.some(d=>d.kind==='oak')&&woodW.decor.some(d=>d.kind==='pine')&&woodW.decor.some(d=>d.kind==='bush'));
 assert.equal(woodW.decor.some(d=>d.kind==='cactus'),false);
 // Auto biome deterministically selects across all 3 biomes
 const seen=new Set();
 for(let seed=1;seed<=30;seed++){
  const a=new World(),b=new World();
  a.reset('campaign',false,{seed,biome:'auto'});b.reset('campaign',false,{seed,biome:'auto'});
  assert.equal(a.biome,b.biome);seen.add(a.biome);
 }
 assert.deepEqual([...seen].sort(),['desert','snow','woodland']);
 // Plant voxel models exist with embedded roots for tall trees
 for(const kind of ['pineSnow','oak','pine']){
  const m=IronSands.Models.plant(kind);
  assert.ok(m.count>0&&m.voxels.some(v=>v.z<0),`${kind} must have embedded roots`);
 }
 for(const kind of ['snowBush','bush'])assert.ok(IronSands.Models.plant(kind).count>0);
 // Driving crushes snow/woodland trees and shells shatter them with biome metadata
 for(const [biome,kind] of [['snow','pineSnow'],['woodland','oak']]){
  const w=empty();w.biome=biome;
  w.decor=[{id:'tree-1',x:70,y:0,z:0,kind,size:.9,angle:0,broken:false}];
  let crushedEv=null;
  for(let i=0;i<90;i++){w.step(1/60,{throttle:1});crushedEv??=w.events.find(e=>e.type==='crush');w.events=[];}
  assert.ok(w.decor[0].broken&&crushedEv&&crushedEv.biome===biome);
  const sw=empty();sw.biome=biome;
  sw.decor=[{id:'tree-2',x:190,y:0,z:0,kind,size:1,angle:0,broken:false}];
  sw.fire(sw.player);
  let impactEv=null;
  for(let i=0;i<30;i++){sw.step(1/60);impactEv??=sw.events.find(e=>e.type==='impact'&&e.kind===kind);sw.events=[];}
  assert.ok(sw.decor[0].broken&&impactEv&&impactEv.biome===biome);
 }
});
test('V-04 狼獾 (IFV: auto30 + fast-lock ATGM) and M-03 沙狐 (Scout: lightAp + coax20) exclusive loadouts work cleanly',()=>{
 // V-04 狼獾 defaults to slot 1 auto30 (20-rd belt, 0.11s rate, 14 dmg, 1.85s reload, passive top-up)
 const w=empty();w.player=w.makeTank(0,0,0,'ifv',0);const p=w.player;
 assert.equal(p.wheeled,true);assert.equal(p.maxHp,90);
 assert.equal(p.weapon,1);assert.equal(w.weaponSpec(p).id,'auto30');
 assert.equal(p.autoMaxAmmo,20);assert.equal(p.autoAmmo,20);
 assert.ok(w.fire(p));assert.equal(p.autoAmmo,19);assert.ok(Math.abs(p.autoCd-IronSands.WEAPONS.auto30.fireRate)<1e-6);
 // Passive top-up after pause
 run(w,.6);assert.equal(p.autoAmmo,19);
 run(w,.55);assert.equal(p.autoAmmo,20,'Paused IFV 30mm autocannon must passively replenish belt');
 // Full 20-round depletion -> automatic 1.85s reload -> autoReloadDone event
 run(w,2.3,{fire:true});
 assert.equal(p.autoAmmo,0);assert.ok(p.autoReloadLeft>1.4);
 assert.equal(w.fire(p),false,'Cannot fire while reloading belt');
 let reloadDone=false;
 for(let i=0;i<135;i++){w.step(1/60);reloadDone||=w.events.some(ev=>ev.type==='autoReloadDone'&&ev.player);w.events=[];}
 assert.ok(reloadDone&&p.autoAmmo===20&&p.autoReloadLeft===0);
 // Small r=12 cover holes + zero deep ground craters
 const cw=empty();cw.player=cw.makeTank(0,0,0,'ifv',0);const house=cover('house',180,0,96,80,72);house.hp=180;cw.obstacles=[house];
 assert.ok(cw.fire(cw.player));run(cw,.3);
 assert.equal(house.hp,180-IronSands.WEAPONS.auto30.damage);
 assert.ok(house.holes.length===1&&house.holes[0].r===12);
 const gw=empty();gw.player=gw.makeTank(0,0,0,'ifv',0);gw.player.elevation=-.25;assert.ok(gw.fire(gw.player));run(gw,.5);
 assert.equal(gw.craters.length,0,'30mm autocannon must not dig deep terrain craters');
 // 3 rapid autocannon hits within 1.6s apply trackDamageLeft & trackHit
 const tw=empty();tw.player=tw.makeTank(0,0,0,'ifv',0);const target=tw.makeTank(220,0,1,'heavy');target.angle=target.turret=Math.PI;tw.enemies=[target];
 aim(tw,target);
 let trackEv=null;
 for(let i=0;i<50;i++){tw.step(1/60,{fire:true,aim:{x:target.x,y:target.y,z:target.z+18}});trackEv??=tw.events.find(ev=>ev.type==='trackHit'&&ev.auto);tw.events=[];}
 assert.ok(trackEv&&target.trackDamageLeft>1.4,'3 rapid 30mm hits must damage tracks');
 // V-04 slot 2 is fast-lock ATGM missile (0.70s lock, 64 dmg)
 const towW=empty();towW.player=towW.makeTank(0,0,0,'ifv',0);const towTarget=towW.makeTank(720,0,1,'heavy');towTarget.angle=towTarget.turret=Math.PI;towW.enemies=[towTarget];
 const tq=aim(towW,towTarget);assert.ok(towW.selectWeapon(2));assert.equal(towW.weaponSpec(towW.player).id,'tow');
 run(towW,.75,{aim:tq});assert.ok(towW.player.lockTime>=.70,'Fast-lock ATGM must lock within 0.70s');
 assert.ok(towW.fire(towW.player));assert.equal(towW.shells[0].weaponId,'tow');assert.equal(towW.shells[0].targetId,towTarget.id);
 run(towW,1.2);assert.equal(towTarget.hp,180-64);
 // M-03 Scout (75 HP): slot 1 lightAp (52 dmg, 1.15s) + slot 2 coax20 (14-rd belt, 0.10s, 11 dmg)
 const sc=empty();sc.player=sc.makeTank(0,0,0,'scout',0);const scTarget=sc.makeTank(300,0,1,'heavy');scTarget.angle=scTarget.turret=Math.PI;sc.enemies=[scTarget];
 assert.equal(sc.player.maxHp,75);assert.equal(sc.weaponSpec(sc.player,1).id,'lightAp');assert.equal(sc.weaponSpec(sc.player,2).id,'coax20');
 aim(sc,scTarget);assert.ok(sc.fire(sc.player,1));assert.ok(Math.abs(sc.player.reloadTotal-1.15)<.01);
 run(sc,.4);assert.equal(scTarget.hp,180-52);
 assert.ok(sc.selectWeapon(2));assert.equal(sc.player.autoMaxAmmo,14);assert.equal(sc.player.autoAmmo,14);
 assert.ok(sc.fire(sc.player),'Scout coax20 must fire immediately independent of main gun cooldown');
 assert.equal(sc.player.autoAmmo,13);run(sc,.4);assert.equal(scTarget.hp,180-52-11);
 // Scenery.debrisColors returns valid 3-color palettes across biomes
 for(const biome of ['desert','snow','woodland'])for(const kind of ['house','steel','fuelDepot','rock','shed']){
  const cols=S.debrisColors(kind,biome);
  assert.ok(Array.isArray(cols)&&cols.length===3&&cols.every(c=>/^#[0-9a-f]{6}$/i.test(c)));
 }
});
test('Firing pitch-kick, directional hit-flinch springs and cook-off destruction events work cleanly',()=>{
 // Firing main cannon excites pitchKick and damps cleanly back to 0
 const w=empty(),p=w.player;
 assert.ok(w.fire(p,1));
 run(w,.06);
 assert.ok(Math.abs(p.pitchKick)>.015&&Math.abs(G.pose(p).pitch)>.01,'Firing main cannon must rock hull suspension pitch');
 run(w,1.8);
 assert.ok(Math.abs(p.pitchKick)<.002&&Math.abs(p.pitchVel)<.01,'Pitch-kick spring must damp cleanly to rest');
 // Directional hit excites flinchX/flinchY and damps cleanly back to 0
 const fw=empty(),e=fw.makeTank(260,0,1,'heavy');e.angle=e.turret=Math.PI;fw.enemies=[e];
 aim(fw,e);assert.ok(fw.fire(fw.player,1));
 let peakFlinch=0;
 for(let i=0;i<30;i++){fw.step(1/60);peakFlinch=Math.max(peakFlinch,Math.hypot(e.flinchX||0,e.flinchY||0));fw.events=[];}
 assert.ok(peakFlinch>.015,'Shell hit must apply directional target flinch spring');
 run(fw,1.8);
 assert.ok(Math.hypot(e.flinchX||0,e.flinchY||0)<.002,'Target flinch spring must damp back to rest');
 // Rear/HE kills reliably emit cookOff: true with turret yaw & impact direction (including on V-04 IFV!)
 const kw=empty();kw.player=kw.makeTank(0,0,0,'heavy',0);const v=kw.makeTank(260,0,1,'ifv');v.angle=v.turret=0;v.hp=40;kw.enemies=[v];
 kw.selectWeapon(2);aim(kw,v);assert.ok(kw.fire(kw.player));
 let destroyEv=null;
 for(let i=0;i<40;i++){kw.step(1/60);destroyEv??=kw.events.find(ev=>ev.type==='destroy');kw.events=[];}
 assert.ok(destroyEv&&destroyEv.cookOff===true&&destroyEv.ifv===true&&Number.isFinite(destroyEv.turret)&&Number.isFinite(destroyEv.dx));
});
test('V-04 wheeled tire hits trigger mobility debuff and class-aware AI strictly fires its own exclusive loadout',()=>{
 // Tire hit on V-04 wheeled IFV triggers trackHit & mobility penalty
 const w=empty();w.player=w.makeTank(0,0,0,'ifv',0);const p=w.player;
 const tr=G.transform(p,'body'),hitPt=G.toWorld({x:10,y:21,z:6},tr);
 const shell={x:hitPt.x,y:hitPt.y+90,z:hitPt.z,px:hitPt.x,py:hitPt.y+90,pz:hitPt.z,dx:0,dy:-1,dz:0,speed:1500,life:1,team:1,owner:999,player:false,damage:50,bounces:0,bounced:false,dead:false,weapon:1,weaponId:'ap',ammo:'ap',guided:false,he:false,auto:false,targetId:0};
 w.shells.push(shell);
 let trackEv=null;
 for(let i=0;i<20;i++){w.step(1/60);trackEv??=w.events.find(ev=>ev.type==='trackHit'&&ev.victimPlayer);w.events=[];}
 assert.ok(trackEv&&trackEv.wheeled===true&&p.trackDamageLeft>1.8,'Direct hit on V-04 IFV rubber tire must apply mobility penalty');
 // Class-aware AI: IFV AI fires auto30 at close range, Heavy AI uses heavyHe on obstructing cover
 const aw=empty();aw.mode='campaign';
 const ifvAi=aw.makeTank(220,0,1,'ifv',2);ifvAi.angle=ifvAi.turret=Math.PI;ifvAi.cd=0;ifvAi.autoCd=0;
 aw.enemies=[ifvAi];
 let ifvShot=null;
 for(let i=0;i<90;i++){aw.step(1/60);ifvShot??=aw.events.find(ev=>ev.type==='shot'&&ev.team===1);aw.events=[];if(ifvShot)break;}
 assert.ok(ifvShot&&ifvShot.weaponId==='auto30'&&ifvShot.auto,'Close-range V-04 IFV AI must fire its exclusive auto30');
 const hw=empty();hw.mode='campaign';
 const heavyAi=hw.makeTank(380,0,1,'heavy',4);heavyAi.angle=heavyAi.turret=Math.PI;heavyAi.cd=0;
 hw.enemies=[heavyAi];hw.obstacles=[cover('house',190,0,72,72,72)];
 let heavyShot=null;
 for(let i=0;i<90;i++){hw.step(1/60);heavyShot??=hw.events.find(ev=>ev.type==='shot'&&ev.team===1);hw.events=[];if(heavyShot)break;}
 assert.ok(heavyShot&&heavyShot.weaponId==='heavyHe'&&heavyShot.he,'Obstructed M-02 Heavy AI must fire its exclusive heavyHe to breach cover');
});
test('All 8 v8.0 signature hero landmarks pass solid==boxes voxel parity, Models.obstacle and 3-biome debrisColors',()=>{
 const occupied=boxes=>{const cells=new Set();for(const b of boxes)for(let z=b.z;z<b.z+b.d;z+=4)for(let y=b.y;y<b.y+b.h;y+=4)for(let x=b.x;x<b.x+b.w;x+=4)cells.add(x+','+y+','+z);return cells;};
 const defs=[
  ['oilTank',44,44,66],['pipeArch',36,168,112],['radome',116,116,148],['bunker',88,52,44],
  ['glacier',96,68,98],['castleTower',96,96,152],['windmill',84,84,140],['bridgeWall',176,12,18]
 ];
 for(const biome of ['desert','snow','woodland']){
  for(const [kind,w,h,height] of defs){
   const cols=S.debrisColors(kind,biome);
   assert.ok(Array.isArray(cols)&&cols.length===3&&cols.every(c=>/^#[0-9a-f]{6}$/i.test(c)),`Invalid debrisColors for ${kind}/${biome}`);
   for(const state of ['intact','holed','broken']){
    const o={id:`t-${kind}-${biome}-${state}`,kind,biome,x:0,y:0,z:0,w,h,height,hp:state==='broken'?0:120,maxHp:120,broken:state==='broken',holes:state==='holed'?[{x:0,y:0,z:Math.min(20,height/2),r:16}]:[],revision:0,variant:0};
    const g=S.geometry(o);
    assert.deepEqual(occupied(g.solid),occupied(g.boxes),`Voxel mismatch on ${kind}/${biome}/${state}`);
    const m=IronSands.Models.obstacle(o);
    assert.ok(m.count>0&&m.px instanceof Float32Array,`Models.obstacle failed for ${kind}/${biome}/${state}`);
   }
  }
 }
});
test('Canyon (赤峡油站) v8.0 features +36u mesa vs -18u gullies, M-02 drive-under pipeArch, and chain-reaction fuelBlast',()=>{
 const w=new World();w.reset('canyon',false,{chassis:'heavy'});
 assert.equal(w.mood,'sunset');
 assert.ok(w.baseHeight(0,0)>=60&&w.baseHeight(0,-268)<=16&&w.baseHeight(0,268)<=16,'Canyon must have +36u central mesa and -18u north/south gullies');
 const arches=w.obstacles.filter(o=>o.kind==='pipeArch');
 const tanks=w.obstacles.filter(o=>o.kind==='oilTank'&&o.explosive);
 assert.equal(arches.length,2,'Canyon must have 2 drive-under pipeArch gantries');
 assert.ok(tanks.length>=4,'Canyon must have >=4 explosive oilTank landmarks');
 // M-02 Heavy tank drives straight underneath the west pipeArch at x=-258, y=0
 w.allies=[];w.enemies=[];w.updateEnemy=()=>{};
 w.player.x=-330;w.player.y=0;w.player.z=w.heightAt(-330,0);w.player.angle=0;w.player.vx=w.player.vy=w.player.speed=0;
 assert.ok(w.canOccupy(w.player,-258,0),'M-02 Heavy must fit cleanly under pipeArch');
 run(w,2.2,{throttle:1});
 assert.ok(w.player.x>-210,'M-02 Heavy must drive straight through pipeArch underpass');
 // Chain-reaction oilTank -> center-depot -> oilTank cascade + splash damage to nearby tank
 const cw=new World();cw.reset('canyon');cw.updateEnemy=()=>{};
 const westTank=cw.obstacles.find(o=>o.id==='oil-tank-west');
 const centerDepot=cw.obstacles.find(o=>o.id==='center-depot');
 const eastTank=cw.obstacles.find(o=>o.id==='oil-tank-east');
 assert.ok(westTank&&centerDepot&&eastTank);
 const victim=cw.enemies[0];victim.x=0;victim.y=-68;victim.z=cw.heightAt(0,-68);victim.hp=100;victim.spawnShield=0;
 cw.events.length=0;
 cw.damageObject(westTank,120,{x:westTank.x,y:westTank.y,z:westTank.z+20},true,true,0);
 const blasts=cw.events.filter(e=>e.type==='fuelBlast');
 assert.ok(blasts.length>=3,`Expected >=3 chained fuelBlast events, got ${blasts.length}`);
 assert.ok(westTank.broken&&centerDepot.broken&&eastTank.broken,'Chain reaction must destroy west tank, center depot and east tank');
 assert.ok(victim.hp<100,'Chain fuelBlast must deal splash damage to nearby enemy tank');
 assert.ok(cw.craters.some(c=>c.radius===52&&c.depth===16),'fuelBlast must excavate a big (52,16) crater');
});
test('Snow (雪岭哨站) v8.0 features north-shifted capture zone, frozen ice drift physics, radome/bunkers and zero trees on ice',()=>{
 const w=new World();w.reset('snow');
 assert.equal(w.mood,'blizzard');
 assert.ok(w.district.point.y<=-60,`Snow capture point must shift north, got y=${w.district.point.y}`);
 assert.equal(w.surfaceAt(0,235),'ice','South basin must be frozen ice lake');
 assert.ok(w.obstacles.some(o=>o.kind==='radome')&&w.obstacles.filter(o=>o.kind==='bunker').length>=4&&w.obstacles.filter(o=>o.kind==='glacier').length>=6);
 assert.equal(w.obstacles.some(o=>w.surfaceAt(o.x,o.y)==='ice'),false,'Frozen ice lake must have zero obstacles');
 assert.equal(w.decor.some(d=>w.surfaceAt(d.x,d.y)==='ice'),false,'Frozen ice lake must have zero trees/decor');
 // Low-friction ice drift physics: 1.08x speed boost + genuine lateral slip on sharp turn + surface:'ice' track events
 const iceW=new World();iceW.reset('snow');iceW.allies=[];iceW.enemies=[];iceW.updateEnemy=()=>{};
 const p=iceW.player;p.x=-360;p.y=235;p.z=iceW.heightAt(p.x,p.y);p.angle=0;p.vx=p.vy=p.speed=0;
 let iceTrackEv=false;
 for(let i=0;i<240;i++){iceW.step(1/60,{throttle:1});iceTrackEv||=iceW.events.some(e=>e.type==='track'&&e.surface==='ice');iceW.events=[];}
 const iceTopSpeed=Math.hypot(p.vx,p.vy);
 assert.ok(p.surface==='ice'&&iceTrackEv&&iceTopSpeed>142,`Expected boosted ice speed >142, got ${iceTopSpeed.toFixed(1)}`);
 run(iceW,.28,{throttle:1,steer:1});
 const iceLat=Math.abs(-p.vx*Math.sin(p.angle)+p.vy*Math.cos(p.angle));
 // Compare against solid flat ground
 const gW=empty();run(gW,4.0,{throttle:1});const groundTopSpeed=Math.hypot(gW.player.vx,gW.player.vy);
 run(gW,.28,{throttle:1,steer:1});
 const groundLat=Math.abs(-gW.player.vx*Math.sin(gW.player.angle)+gW.player.vy*Math.cos(gW.player.angle));
 assert.ok(iceTopSpeed>groundTopSpeed*1.04,`Ice top speed (${iceTopSpeed.toFixed(1)}) must exceed solid ground (${groundTopSpeed.toFixed(1)})`);
 assert.ok(iceLat>15&&iceLat>groundLat*4,`Ice lateral drift (${iceLat.toFixed(1)}) must greatly exceed solid ground (${groundLat.toFixed(1)})`);
});
test('Woodland (林谷要塞) v8.0 features winding river, stone/timber bridges, 0.68x wading drag, castle/windmills and clean river/bridges',()=>{
 const w=new World();w.reset('woodland');
 assert.equal(w.mood,'morning');
 assert.equal(w.district.point.name,'林谷石桥');
 assert.equal(w.surfaceAt(0,0),'bridge','Central plaza must sit on stone arch bridge');
 assert.equal(w.surfaceAt(-40,-245),'bridge','North flank must have driveable timber bridge');
 assert.equal(w.surfaceAt(28,160),'water','Channel between bridges must be shallow wading water');
 assert.ok(w.obstacles.some(o=>o.kind==='castleTower')&&w.obstacles.filter(o=>o.kind==='windmill').length>=2&&w.obstacles.filter(o=>o.kind==='bridgeWall').length>=4);
 assert.equal(w.decor.some(d=>w.surfaceAt(d.x,d.y)==='water'||w.surfaceAt(d.x,d.y)==='bridge'),false,'No trees or decor may spawn in river water or on bridges');
 // 0.68x water wading drag + water track events
 const ww=new World();ww.reset('woodland');ww.allies=[];ww.enemies=[];ww.updateEnemy=()=>{};
 const p=ww.player;p.x=36;p.y=160;p.z=ww.heightAt(p.x,p.y);p.angle=Math.PI/2;p.vx=p.vy=p.speed=0;
 let waterTrackEv=false;
 for(let i=0;i<140;i++){ww.step(1/60,{throttle:1});waterTrackEv||=ww.events.some(e=>e.type==='track'&&e.surface==='water');ww.events=[];}
 const waterSpeed=Math.hypot(p.vx,p.vy);
 const gW=empty();run(gW,2.4,{throttle:1});const groundSpeed=Math.hypot(gW.player.vx,gW.player.vy);
 assert.ok(waterTrackEv,'Wading in shallow river must emit surface:"water" track events');
 assert.ok(waterSpeed<groundSpeed*.75&&waterSpeed>groundSpeed*.58,`Expected ~0.68x water wading speed, got ${(waterSpeed/groundSpeed).toFixed(2)}x`);
});
test('AI V-04 30mm close-range burst DPS is fair (>=4s TTK vs M-01) while player V-04 keeps full 14 dmg punch',()=>{
 // Player V-04 keeps full 14 dmg/round
 const pw=empty();pw.player=pw.makeTank(0,0,0,'ifv',0);const target=pw.makeTank(220,0,1,'heavy');target.angle=target.turret=Math.PI;pw.enemies=[target];
 aim(pw,target);assert.ok(pw.fire(pw.player,1));run(pw,.3);
 assert.equal(target.hp,180-14,'Player V-04 30mm must keep full 14 dmg per round');
 assert.equal(IronSands.WEAPONS.auto30.aiDamage,7,'AI auto30 per-round damage must be tuned to 7');
 assert.equal(IronSands.WEAPONS.coax20.aiDamage,6,'AI coax20 per-round damage must be tuned to 6');
 // Enemy AI V-04 shooting stationary 100 HP player M-01 at close range (200u) takes >= 4.0s (disciplined bursts, no 2s insta-melt)
 for(const seed of [17,42,99]){
  const w=new World(seed);w.reset('practice',false,{seed});w.baseHeight=()=>0;w.obstacles=[];w.decor=[];w.allies=[];w.ensureWorld=()=>{};w.mode='campaign';
  w.player=w.makeTank(0,0,0,'light',0);w.player.spawnShield=0;
  const aiIfv=w.makeTank(200,0,1,'ifv',2);aiIfv.angle=aiIfv.turret=Math.PI;aiIfv.cd=0;aiIfv.autoCd=0;
  w.enemies=[aiIfv];
  let elapsed=0;
  for(let i=0;i<60*12&&w.player.hp>0;i++){w.step(1/60);w.events=[];elapsed=(i+1)/60;}
  assert.ok(elapsed>=4.0,`Enemy AI V-04 melted 100 HP M-01 too fast on seed ${seed}: ${elapsed.toFixed(2)}s`);
 }
});
test('Player V-04 wheeled IFV steers smoothly from 0 speed and corner micro-nudge prevents rotation lock',()=>{
 const w=empty();w.player=w.makeTank(0,0,0,'ifv',0);
 const a0=w.player.angle;
 run(w,.5,{steer:1});
 assert.ok(Math.abs(w.player.angle-a0)>=.45,`V-04 must skid-steer smoothly at 0 speed (>=0.45 rad in 0.5s), got ${Math.abs(w.player.angle-a0).toFixed(3)}`);
 // Boxed tightly alongside a stone pillar corner: micro-nudge allows rotation instead of locking up
 const cw=empty();cw.player=cw.makeTank(0,0,0,'ifv',0);
 cw.obstacles=[cover('stone',38,Math.ceil(G.HALF_WIDTH*G.scaleOf(cw.player))+13,24,24,48)];
 assert.ok(cw.canOccupy(cw.player,0,0,0),'Test setup must start just clear of pillar');
 assert.equal(cw.canOccupy(cw.player,0,0,.08),false,'Pure in-place turn must clip corner without micro-nudge');
 const ca0=cw.player.angle;
 run(cw,.5,{steer:1});
 assert.ok(Math.abs(cw.player.angle-ca0)>=.25,`Corner micro-nudge must allow stationary V-04 rotation, got ${Math.abs(cw.player.angle-ca0).toFixed(3)}`);
 assert.ok(cw.canOccupy(cw.player,cw.player.x,cw.player.y));
});
test('M-01 游骑兵 main cannon caliber is 105 MM with unchanged ballistic performance',()=>{
 assert.equal(IronSands.WEAPONS.ap.caliber,'105 MM');
 assert.equal(IronSands.WEAPONS.ap.damage,65);
 assert.equal(IronSands.WEAPONS.ap.reload,1.65);
 assert.equal(IronSands.WEAPONS.ap.speed,1500);
});
test('district.traffic() yields with extra clearance and wide bypass around player so teammates do not box player in',()=>{
 // Wide lane behind player: early wide lateral bypass pullout
 const w=new World();w.reset('district');
 const ally=w.allies[0],player=w.player;
 w.allies=[ally];w.enemies=[];w.obstacles=[];w.baseHeight=()=>0;
 ally.x=-420;ally.y=0;ally.angle=0;player.x=-310;player.y=0;player.angle=0;
 const guide=w.district.traffic(ally,{x:-120,y:0});
 assert.ok(Math.abs(guide.y)>65&&guide.speed>0,`Expected wide bypass around player (|y|>65), got y=${guide.y.toFixed(1)}`);
 // Narrow corridor behind player (100u gap > normal 86u, inside new +22u player-priority buffer): stops respectfully
 w.obstacles=[cover('stone',-370,56,180,16,48),cover('stone',-370,-56,180,16,48)];
 ally.x=-410;ally.pullout=null;ally.yieldAfter=0;
 const hold=w.district.traffic(ally,{x:-120,y:0});
 assert.equal(hold.speed,0,'Ally in narrow corridor behind player must hold distance cleanly');
 // Live 180-tick snow rollout with stationary player V-04: teammates do not shove/push player
 const sw=new World();sw.reset('snow',false,{chassis:'ifv'});
 const sx=sw.player.x,sy=sw.player.y;
 run(sw,3.0,{});
 assert.ok(Math.hypot(sw.player.x-sx,sw.player.y-sy)<2,'Allied AI must not push or box stationary player at spawn');
});
test('Canyon (赤峡油站) obstacles carry mood:"sunset" and build industrial refinery architecture with zero turquoise village trim',()=>{
 const w=new World();w.reset('canyon');
 assert.ok(w.obstacles.length>20&&w.obstacles.every(o=>o.mood==='sunset'),'Every canyon obstacle must carry mood:"sunset"');
 const buildings=w.obstacles.filter(o=>['house','garage','ruin','shed','fuelDepot'].includes(o.kind));
 assert.ok(buildings.length>=10);
 const isBrightTeal=hex=>{
  if(typeof hex!=='string'||hex[0]!=='#'||hex.length<7)return false;
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return g>115&&b>115&&g-r>25&&b-r>25;
 };
 const isBrightWhite=hex=>{
  if(typeof hex!=='string'||hex[0]!=='#'||hex.length<7)return false;
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return r>225&&g>225&&b>225;
 };
 for(const o of buildings){
  const g=S.geometry(o);
  for(const box of g.boxes){
   assert.equal(isBrightTeal(box.color),false,`Canyon ${o.id} (${o.kind}) must not contain turquoise village color ${box.color}`);
   if(o.kind==='house'||o.kind==='garage'||o.kind==='ruin')
    assert.equal(isBrightWhite(box.color),false,`Canyon ${o.id} (${o.kind}) must not contain white adobe wall color ${box.color}`);
  }
 }
});
console.log(`\n${passed} simulation checks passed.`);
