/* Infinite, deterministic battlefield and continuous three-dimensional ballistics. */
(function(root){
 'use strict';
 const TAU=Math.PI*2, CHUNK=384, CELL=48, GRID=192;
 const BIOMES=Object.freeze(['desert','snow','woodland']);
 const AUTHORED_FALLBACK=Object.freeze({
  town:Object.freeze({seed:19787,biome:'desert',mood:'desert'}),
  canyon:Object.freeze({seed:24813,biome:'desert',mood:'sunset'}),
  snow:Object.freeze({seed:31415,biome:'snow',mood:'blizzard'}),
  woodland:Object.freeze({seed:42197,biome:'woodland',mood:'morning'})
 });
 const COMBAT = Object.freeze({
  shellSpeed: 1500, aiShellSpeed: 1180, guidedSpeed: 740, heSpeed: 1120, autoSpeed: 1700,
  lockRange: 1150, lockTime: .9, aiLockTime: 1.3,
  mainReload: 1.65, guidedReload: 3.2, heReload: 2.25,
  heSplashRadius: 94, heSplashDamage: 38,
  autoFireRate: .11, autoScoutFireRate: .10, autoMag: 20, autoScoutMag: 14,
  autoReload: 1.85, autoDamage: 14, autoScoutDamage: 11, autoSpread: .014,
  smokeRadius: 190, smokeDuration: 6, smokeCooldown: 8,
  regenDelay: 8, regenRate: 3, repairDuration: 4, repairRate: 10, repairCooldown: 18,
  defenseDuration: 6, defenseCooldown: 24, interceptRadius: 84,
  spawnFromPlayer: 650, spawnFromEnemy: 480, spawnFromFight: 400
 });
 const WEAPONS = Object.freeze({
  ap:      Object.freeze({ id:'ap',      name:'穿甲主炮', short:'AP 穿甲',   ammo:'ap',   speed:1500, reload:1.65, damage:65, aiDamage:46, aiReload:3.10, caliber:'105 MM' }),
  heavyAp: Object.freeze({ id:'heavyAp', name:'重型穿甲', short:'AP 重炮',   ammo:'ap',   speed:1540, reload:2.00, damage:76, aiDamage:58, aiReload:3.90, caliber:'120 MM' }),
  lightAp: Object.freeze({ id:'lightAp', name:'速射轻炮', short:'AP 轻炮',   ammo:'ap',   speed:1560, reload:1.15, damage:52, aiDamage:40, aiReload:2.55, caliber:'57 MM' }),
  atgm:    Object.freeze({ id:'atgm',    name:'锁定导弹', short:'ATGM 锁定', ammo:'atgm', speed:740,  reload:3.20, damage:60, aiDamage:60, lockTime:.90,  caliber:'ATGM' }),
  tow:     Object.freeze({ id:'tow',     name:'快锁导弹', short:'ATGM 快锁', ammo:'atgm', speed:790,  reload:2.80, damage:64, aiDamage:60, lockTime:.70,  caliber:'ATGM-F' }),
  heavyHe: Object.freeze({ id:'heavyHe', name:'重型高爆', short:'HE 重榴',   ammo:'he',   speed:1120, reload:2.25, damage:62, aiDamage:48, aiReload:4.10, splashRadius:94, splashDamage:38, coverMult:2.4, craterR:52, craterD:18, caliber:'120 MM HE' }),
  auto30:  Object.freeze({ id:'auto30',  name:'30mm 机炮',short:'30MM 机炮', ammo:'auto', speed:1700, fireRate:.11,  mag:20,  reload:1.85, damage:14, aiDamage:7, spread:.014, caliber:'30 MM' }),
  coax20:  Object.freeze({ id:'coax20',  name:'20mm 机炮',short:'20MM 机炮', ammo:'auto', speed:1740, fireRate:.10,  mag:14,  reload:1.60, damage:11, aiDamage:6, spread:.016, caliber:'20 MM' })
 });
 const CHASSIS = Object.freeze({
  light: Object.freeze({
   id: 'light', name: 'M-01 游骑兵', role: '主战坦克', hp: 100, maxHp: 100,
   maxFwd: 135, maxRev: 62, smoke: 4, wheeled: false,
   weapons: Object.freeze(['ap', 'atgm']),
   apDamage: 65, mainReload: 1.65, lockTime: .90,
   turnBase: .95, turnSpeedBonus: .50, accel: 1.70, turretTurn: 2.5, recoilKick: 17,
   aiSpeed: 76, scale: 1
  }),
  heavy: Object.freeze({
   id: 'heavy', name: 'M-02 铁砧', role: '重型坦克', hp: 180, maxHp: 180,
   maxFwd: 100, maxRev: 48, smoke: 3, wheeled: false,
   weapons: Object.freeze(['heavyAp', 'heavyHe']),
   apDamage: 76, heDamage: 62, mainReload: 2.00, lockTime: .90,
   turnBase: .75, turnSpeedBonus: .32, accel: 1.38, turretTurn: 2.35, recoilKick: 14,
   aiSpeed: 52, scale: 1.13
  }),
  ifv: Object.freeze({
   id: 'ifv', name: 'V-04 狼獾', role: '8×8 步战车', hp: 90, maxHp: 90,
   maxFwd: 162, maxRev: 78, smoke: 4, wheeled: true,
   weapons: Object.freeze(['auto30', 'tow']),
   mainReload: 1.85, lockTime: .70,
   turnBase: 1.18, turnSpeedBonus: .62, accel: 2.25, turretTurn: 3.0, recoilKick: 10,
   aiSpeed: 88, scale: .98
  }),
  scout: Object.freeze({
   id: 'scout', name: 'M-03 沙狐', role: '侦察轻坦', hp: 75, maxHp: 75,
   maxFwd: 175, maxRev: 82, smoke: 5, wheeled: false,
   weapons: Object.freeze(['lightAp', 'coax20']),
   apDamage: 52, mainReload: 1.15, lockTime: .65,
   turnBase: 1.30, turnSpeedBonus: .68, accel: 2.45, turretTurn: 3.2, recoilKick: 18,
   aiSpeed: 96, scale: .92
  })
 });
 function isTreeDecor(kind) {
  return kind==='cactus'||kind==='pineSnow'||kind==='pine'||kind==='oak';
 }
 function treeBox(d) {
  if (d.kind==='oak') return {x:d.x,y:d.y,z:d.z,w:16*d.size,h:16*d.size,height:64*d.size};
  if (d.kind==='pine'||d.kind==='pineSnow') return {x:d.x,y:d.y,z:d.z,w:14*d.size,h:14*d.size,height:72*d.size};
  return {x:d.x,y:d.y,z:d.z,w:8*d.size,h:8*d.size,height:55*d.size};
 }
 function tankSpec(t) {
  return CHASSIS[t?.chassis] || (t?.heavy ? CHASSIS.heavy : t?.ifv ? CHASSIS.ifv : t?.scout ? CHASSIS.scout : CHASSIS.light);
 }
 function weaponSpecOf(t, slot = t?.weapon) {
  const list = t?.weapons || tankSpec(t).weapons;
  const idx = (Number(slot) || 1) - 1;
  const id = list[idx] ?? list[0];
  return WEAPONS[id] || WEAPONS.ap;
 }
 function weaponSlotByAmmo(t, ammo) {
  const list = t?.weapons || tankSpec(t).weapons;
  for (let i = 0; i < list.length; i++) if (WEAPONS[list[i]]?.ammo === ammo) return i + 1;
  return 0;
 }
 function rosterName(team, slot, chassis) {
  if (team === 0 && slot === 0) return '你';
  const prefix = team === 0
   ? (chassis === 'heavy' ? '铁砧' : chassis === 'ifv' ? '狼獾' : chassis === 'scout' ? '沙狐' : '游骑')
   : (chassis === 'heavy' ? '赤砧' : chassis === 'ifv' ? '毒獾' : chassis === 'scout' ? '红狐' : '赤狼');
  return `${prefix}-${slot + 1}`;
 }
 function defensePhase(seconds) {
  if (seconds <= 0) return 'off';
  if (seconds <= 2) return 'red';
  return seconds <= 4 ? 'yellow' : 'green';
 }
 function armorZone(t, s, part) {
  if (s.splash || part === 'barrel' || !Number.isFinite(s.dx + s.dy)) return { zone: 'front', mult: 1, ricochet: false };
  const horiz = Math.hypot(s.dx, s.dy);
  if (horiz < .35) return { zone: 'front', mult: 1, ricochet: false };
  const dot = (s.dx * Math.cos(t.angle) + s.dy * Math.sin(t.angle)) / horiz;
  const zone = dot > .62 ? 'rear' : dot >= -.62 ? 'side' : 'front';
  const mult = zone === 'rear' ? 1.35 : zone === 'side' ? 1.15 : 1;
  return { zone, mult, ricochet: false };
 }
 function smokeRadius(life) {
  const spread = Math.min(1, .35 + (COMBAT.smokeDuration - life) / .75);
  const clearing = .35 + .65 * Math.min(1, life / .8);
  return COMBAT.smokeRadius * spread * clearing;
 }
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const angleDelta=(a,b)=>((b-a+Math.PI*3)%TAU+TAU)%TAU-Math.PI;
 const turn=(a,b,s)=>a+clamp(angleDelta(a,b),-s,s);
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const gridKey=(gx,gy)=>(gx+32768)*65536+(gy+32768);
 function random(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
 function hash(x,y){let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296;}
 function noise(x,y){const ix=Math.floor(x),iy=Math.floor(y);let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);return(hash(ix,iy)*(1-u)+hash(ix+1,iy)*u)*(1-v)+(hash(ix,iy+1)*(1-u)+hash(ix+1,iy+1)*u)*v;}
 function roadDistance(x,y){const dy=y-90*Math.sin(x/850)-40*Math.sin(x/1800),dx=x-110*Math.sin(y/1100)-85*Math.sin(y/650);return Math.min(Math.abs(dy-Math.round(dy/1500)*1500),Math.abs(dx-Math.round(dx/1900)*1900));}
 function heightAt(x,y){const broad=noise(x/850+31,y/850+19),dune=noise(x/210-11,y/210+6),mesa=noise(x/470+73,y/470-41);let h=7+broad*43+dune*12+Math.sin(x*.008+y*.003)*3;const ridge=clamp((mesa-.64)/.18,0,1);h+=ridge*ridge*(3-2*ridge)*105*clamp((x*x+y*y-360000)/650000,0,1);return h;}
 function circleRect(x,y,r,o){return Math.hypot(x-clamp(x,o.x-o.w/2,o.x+o.w/2),y-clamp(y,o.y-o.h/2,o.y+o.h/2))<r;}
 const rayAxes=['x','y','z'];
 function rayBox3(origin,dir,box,pad=0) {
  let near=-Infinity,far=Infinity,axis=-1,sign=0;
  for(let i=0;i<3;i++){
   const key=rayAxes[i],center=box[key],p=origin[key],d=dir[key];
   const extent=i===0?box.w*.5:i===1?box.h*.5:box.height;
   const lo=center-(i===2?0:extent)-pad,hi=center+extent+pad;
   if(Math.abs(d)<1e-7){if(p<lo||p>hi)return null;continue;}
   const a=(lo-p)/d,b=(hi-p)/d,inward=d>0?a:b,outward=d>0?b:a;
   if(inward>near){near=inward;axis=i;sign=d>0?-1:1;}
   if(outward<far)far=outward;
   if(near>far||far<0)return null;
  }
  return {t:Math.max(0,near),nx:axis===0?sign:0,ny:axis===1?sign:0,nz:axis===2?sign:0};
 }
 function raySphere(o,d,c,r){const x=o.x-c.x,y=o.y-c.y,z=o.z-c.z,b=x*d.x+y*d.y+z*d.z,a=d.x*d.x+d.y*d.y+d.z*d.z,disc=b*b-a*(x*x+y*y+z*z-r*r);if(disc<0)return null;const t=(-b-Math.sqrt(disc))/a;return t>=0?t:null;}
 function aimElevation(t,target,speed=COMBAT.shellSpeed){const shape=root.IronSands.TankGeometry,scale=shape.scaleOf?shape.scaleOf(t):(t.heavy?shape.SCALE:1),muzzle=shape.muzzleOf?shape.muzzleOf(t):shape.MUZZLE,d=Math.hypot(target.x-t.x,target.y-t.y),dz=target.z-t.z-shape.GUN_Z*scale-shape.bounce(t);let a=Math.atan2(dz,d);for(let i=0;i<3;i++){const time=Math.max(0,d/Math.cos(a)-muzzle*scale)/speed;a=Math.atan2(dz+4*time*time,d);}return a;}
 function tankPush(a,b) {
  const G=root.IronSands.TankGeometry,{HALF_LENGTH,HALF_WIDTH,MAX_SPAN,SCALE}=G;
  const dx=b.x-a.x,dy=b.y-a.y;
  if(Math.abs(dx)>MAX_SPAN||Math.abs(dy)>MAX_SPAN)return null;
  const ca=Math.cos(a.angle),sa=Math.sin(a.angle),cb=Math.cos(b.angle),sb=Math.sin(b.angle);
  const as=G.scaleOf?G.scaleOf(a):(a.heavy?SCALE:1),bs=G.scaleOf?G.scaleOf(b):(b.heavy?SCALE:1);
  let min=Infinity,result=null;
  for(const [x,y] of [[ca,sa],[-sa,ca],[cb,sb],[-sb,cb]]){
   const ar=as*(HALF_LENGTH*Math.abs(ca*x+sa*y)+HALF_WIDTH*Math.abs(-sa*x+ca*y));
   const br=bs*(HALF_LENGTH*Math.abs(cb*x+sb*y)+HALF_WIDTH*Math.abs(-sb*x+cb*y));
   const along=dx*x+dy*y,overlap=ar+br-Math.abs(along);
   if(overlap<=0)return null;
   if(overlap<min){
    min=overlap;const shift=(along>=0?1:-1)*overlap*.51;
    result={x:x*shift,y:y*shift};
   }
  }
  return result;
 }
 class World{
  constructor(seed=2714,mode='campaign'){this.seed=seed;this.reset(mode,true,{seed});}
  reset(mode='campaign',intro=false,options={}){
   const isDistrict=mode==='district'||mode==='canyon'||mode==='snow'||mode==='woodland';
   const districtMap=isDistrict?(mode==='district'?(options.districtMap||'town'):mode):null;
   const District=root.IronSands.District;
   const mapMeta=isDistrict?(District?.MAPS?.[districtMap]||AUTHORED_FALLBACK[districtMap]||AUTHORED_FALLBACK.town):null;
   const mapSeed=isDistrict?(mapMeta.seed??District?.SEED??19787):(options.seed??this.seed);
   this.seed=mapSeed>>>0;this.rng=random(this.seed);this.nextId=1;this.mode=mode;this.districtMap=districtMap;
   this.state=intro?'intro':'playing';this.time=0;this.kills=0;this.deaths=0;this.shots=0;this.hits=0;this.distance=0;
   if(Object.hasOwn(CHASSIS,options.chassis))this.playerChassis=options.chassis;
   else if(options.playerHeavy!==undefined)this.playerChassis=options.playerHeavy?'heavy':'light';
   else if(!Object.hasOwn(CHASSIS,this.playerChassis))this.playerChassis=this.playerHeavy?'heavy':'light';
   this.playerHeavy=this.playerChassis==='heavy';
   this.killLimit=[30,50,100].includes(Number(options.killLimit))?Number(options.killLimit):30;this.teamSize=6;this.teamKills=[0,0];this.winner=null;this.battleAngle=hash(this.seed,73)*TAU;
   this.offsetX=Math.floor(hash(this.seed,9)*30000);this.offsetY=Math.floor(hash(this.seed,17)*30000);this.spawnLevel=16+heightAt(this.offsetX,this.offsetY)*.55;
   this.events=[{type:'reset'}];this.shells=[];this.smokes=[];this.pickups=[];this.respawns=[];this.roster=[];this.allies=[];this.enemies=[];this.chunks=new Map();this.damage=new Map();this.craters=[];this.craterCells=new Map();this.terrainRevision=0;this.obstacles=[];this.decor=[];this.chunkX=Infinity;this.chunkY=Infinity;this.streamTimer=0;
   this.obstacleGrid=new Map();this._gridObstaclesRef=null;this._gridObstaclesLen=-1;
   this.decorGrid=new Map();this._gridDecorRef=null;this._gridDecorLen=-1;this._queryId=0;
   this.recentFights=[];this.practiceRespawnTimer=0;
   this.district=isDistrict?new District(this,districtMap):null;
   if(isDistrict)this.biome=this.district?.biome||mapMeta?.biome||'desert';
   else if(options.biome==='auto')this.biome=BIOMES[Math.floor(hash(this.seed,5)*3)%3];
   else if(BIOMES.includes(options.biome))this.biome=options.biome;
   else this.biome='desert';
   this.mood=this.district?.mood||mapMeta?.mood||(isDistrict&&AUTHORED_FALLBACK[districtMap]?.mood)||this.biome;
   this.practiceFire=false;
   const preview=intro&&this.district;
   const px=preview?(this.district.preview?.x??-416):this.district?-490:0;
   const py=preview?(this.district.preview?.y??-216):0;
   this.player=this.makeTank(px,py,0,this.playerChassis,0);
   this.ensureWorld();
   if(intro){
    if(!this.district)this.enemies.push(this.makeTank(430,60,1),this.makeTank(680,-215,1));
   }
   else if(mode==='practice'){this.spawnPractice();this.events.push({type:'deployment',practice:true});}
   else{this.spawnTeams();this.ensureWorld(true);this.events.push({type:'deployment',teamSize:this.teamSize,limit:this.killLimit});}
  }
  get tanks(){return[this.player,...this.allies,...this.enemies];}
  weaponSpec(t,slot=t?.weapon){return weaponSpecOf(t,slot);}
  indexObstacle(o){
   const hw=o.w*.5+12,hh=o.h*.5+12;
   const x0=Math.floor((o.x-hw)/GRID),x1=Math.floor((o.x+hw)/GRID);
   const y0=Math.floor((o.y-hh)/GRID),y1=Math.floor((o.y+hh)/GRID);
   for(let gy=y0;gy<=y1;gy++)for(let gx=x0;gx<=x1;gx++){
    const k=gridKey(gx,gy);
    let list=this.obstacleGrid.get(k);
    if(!list){list=[];this.obstacleGrid.set(k,list);}
    list.push(o);
   }
  }
  rebuildObstacleGrid(){
   this.obstacleGrid.clear();
   for(let i=0;i<this.obstacles.length;i++)this.indexObstacle(this.obstacles[i]);
   this._gridObstaclesRef=this.obstacles;this._gridObstaclesLen=this.obstacles.length;
  }
  syncObstacleGrid(){
   if(this._gridObstaclesRef!==this.obstacles||this._gridObstaclesLen!==this.obstacles.length)this.rebuildObstacleGrid();
  }
  indexDecor(d){
   const k=gridKey(Math.floor(d.x/CHUNK),Math.floor(d.y/CHUNK));
   let list=this.decorGrid.get(k);
   if(!list){list=[];this.decorGrid.set(k,list);}
   list.push(d);
  }
  rebuildDecorGrid(){
   this.decorGrid.clear();
   for(let i=0;i<this.decor.length;i++)this.indexDecor(this.decor[i]);
   this._gridDecorRef=this.decor;this._gridDecorLen=this.decor.length;
  }
  syncDecorGrid(){
   if(this._gridDecorRef!==this.decor||this._gridDecorLen!==this.decor.length)this.rebuildDecorGrid();
  }
  forEachObstacleIn(minX,minY,maxX,maxY,fn){
   const list=this.obstacles;
   if(list.length<=16){
    for(let i=0;i<list.length;i++)if(fn(list[i]))return true;
    return false;
   }
   this.syncObstacleGrid();
   const x0=Math.floor(minX/GRID),x1=Math.floor(maxX/GRID);
   const y0=Math.floor(minY/GRID),y1=Math.floor(maxY/GRID);
   const qid=++this._queryId;
   for(let gy=y0;gy<=y1;gy++)for(let gx=x0;gx<=x1;gx++){
    const bucket=this.obstacleGrid.get(gridKey(gx,gy));
    if(!bucket)continue;
    for(let i=0;i<bucket.length;i++){
     const o=bucket[i];
     if(o._q===qid)continue;
     o._q=qid;
     if(fn(o))return true;
    }
   }
   return false;
  }
  forEachDecorIn(minX,minY,maxX,maxY,fn){
   const list=this.decor;
   if(list.length<=24){
    for(let i=0;i<list.length;i++)if(fn(list[i]))return true;
    return false;
   }
   this.syncDecorGrid();
   const x0=Math.floor(minX/CHUNK),x1=Math.floor(maxX/CHUNK);
   const y0=Math.floor(minY/CHUNK),y1=Math.floor(maxY/CHUNK);
   for(let gy=y0;gy<=y1;gy++)for(let gx=x0;gx<=x1;gx++){
    const bucket=this.decorGrid.get(gridKey(gx,gy));
    if(!bucket)continue;
    for(let i=0;i<bucket.length;i++)if(fn(bucket[i]))return true;
   }
   return false;
  }
  rayObstacles(origin,dir,maxDist,pad=0){
   const Scenery=root.IronSands.Scenery;
   let closest=maxDist,result=null;
   if(this.obstacles.length<=16){
    for(let i=0;i<this.obstacles.length;i++){
     const o=this.obstacles[i];
     if(o.broken)continue;
     const h=Scenery.ray(origin,dir,o,pad);
     if(h&&h.t<closest){closest=h.t;result={...h,object:o};}
    }
    return result;
   }
   this.syncObstacleGrid();
   const qid=++this._queryId;
   let gx=Math.floor(origin.x/GRID),gy=Math.floor(origin.y/GRID);
   const stepX=dir.x>1e-8?1:dir.x<-1e-8?-1:0,stepY=dir.y>1e-8?1:dir.y<-1e-8?-1:0;
   const invX=stepX?1/Math.abs(dir.x):Infinity,invY=stepY?1/Math.abs(dir.y):Infinity;
   const tDeltaX=GRID*invX,tDeltaY=GRID*invY;
   let tMaxX=stepX>0?((gx+1)*GRID-origin.x)*invX:stepX<0?(origin.x-gx*GRID)*invX:Infinity;
   let tMaxY=stepY>0?((gy+1)*GRID-origin.y)*invY:stepY<0?(origin.y-gy*GRID)*invY:Infinity;
   let tCell=0;
   for(let steps=0;steps<96&&tCell<=closest;steps++){
    const bucket=this.obstacleGrid.get(gridKey(gx,gy));
    if(bucket){
     for(let i=0;i<bucket.length;i++){
      const o=bucket[i];
      if(o.broken||o._q===qid)continue;
      o._q=qid;
      const h=Scenery.ray(origin,dir,o,pad);
      if(h&&h.t<closest){closest=h.t;result={...h,object:o};}
     }
    }
    if(tMaxX<tMaxY){tCell=tMaxX;tMaxX+=tDeltaX;gx+=stepX;}
    else{tCell=tMaxY;tMaxY+=tDeltaY;gy+=stepY;}
   }
   return result;
  }
  roadDistance(x,y){
   const road=roadDistance(x+this.offsetX*.1,y+this.offsetY*.1);
   return this.district?this.district.roads(x,y,road):road;
  }
  surfaceAt(x,y){
   if(this.district?.surface)return this.district.surface(x,y);
   return this.roadDistance(x,y)<28?'road':'ground';
  }
  baseHeight(x,y){const h=16+heightAt(x+this.offsetX,y+this.offsetY)*.55,u=clamp(Math.hypot(x,y)/260,0,1),f=u*u*(3-2*u);const base=this.spawnLevel*(1-f)+h*f;
   return this.district?this.district.height(x,y,base):base;}
  craterShape(x,y){const list=this.craterCells.get(`${Math.floor(x/256)}:${Math.floor(y/256)}`);if(!list)return{delta:0,scorch:0};let delta=0,scorch=0;for(const c of list){const d=Math.hypot(x-c.x,y-c.y)/c.radius;if(d<1){delta-=c.depth*(1-d*d)**2;scorch=Math.max(scorch,(1-d)*.8+.12);}else if(d<1.3){delta+=Math.sin((d-1)/.3*Math.PI)*c.depth*.13;scorch=Math.max(scorch,(1.3-d)*.4);}}return{delta:Math.max(-28,delta),scorch};}
  heightAt(x,y){return this.baseHeight(x,y)+this.craterShape(x,y).delta;}
  makeCrater(x,y,radius=38,depth=13){const c={x,y,radius,depth};this.craters.push(c);for(let ty=Math.floor((y-radius*1.3)/256);ty<=Math.floor((y+radius*1.3)/256);ty++)for(let tx=Math.floor((x-radius*1.3)/256);tx<=Math.floor((x+radius*1.3)/256);tx++){const key=`${tx}:${ty}`;if(!this.craterCells.has(key))this.craterCells.set(key,[]);this.craterCells.get(key).push(c);}this.terrainRevision++;this.events.push({type:'crater',x,y,radius:radius*1.3});
   const span=radius*1.3;
   this.forEachDecorIn(x-span,y-span,x+span,y+span,plant=>{
    if(Math.abs(plant.x-x)<=span&&Math.abs(plant.y-y)<=span)plant.z=this.heightAt(plant.x,plant.y);
   });
   for(const t of this.tanks)if(t.hp>0&&Math.abs(t.x-x)<=span&&Math.abs(t.y-y)<=span)t.z=this.heightAt(t.x,t.y);
  }
  makeTank(x,y,team,heavyOrChassis=false,slot=-1,explicitChassis=null){
   const chassis=Object.hasOwn(CHASSIS,heavyOrChassis)?heavyOrChassis:Object.hasOwn(CHASSIS,explicitChassis)?explicitChassis:(heavyOrChassis?'heavy':'light');
   const spec=CHASSIS[chassis],heavy=chassis==='heavy',ifv=chassis==='ifv',scout=chassis==='scout',wheeled=!!spec.wheeled;
   const isPlayer=team===0&&slot===0,maxHp=spec.hp,smokeCap=isPlayer?spec.smoke:1;
   const weapons=spec.weapons,w1=WEAPONS[weapons[0]];
   const autoSpec=weapons.map(id=>WEAPONS[id]).find(w=>w.ammo==='auto')||null;
   const atgmSpec=weapons.map(id=>WEAPONS[id]).find(w=>w.ammo==='atgm')||null;
   const autoMaxAmmo=autoSpec?autoSpec.mag:0;
   return {id:this.nextId++,slot,isPlayer,x,y,z:this.heightAt(x,y),surface:this.surfaceAt(x,y),terrain:this.heightAt.bind(this),
    team,chassis,heavy,ifv,scout,wheeled,weapons,hp:maxHp,maxHp,radius:spec.scale*23,angle:0,turret:0,turretRate:0,elevation:0,vx:0,vy:0,speed:0,
    cd:isPlayer?0:1.8+this.rng()*2,reloadTotal:isPlayer?w1.reload:(w1.aiReload||w1.reload||3.1),recoil:0,hitFlash:0,windup:0,
    path:[],pathTimer:isPlayer?0:slot>=0?(slot+team*6)*.05:this.rng()*.3,side:this.rng()>.5?1:-1,trackDistance:0,travel:0,trackLeft:0,trackRight:0,trackDamageLeft:0,
    weapon:1,isAuto:w1.ammo==='auto',lockId:0,lockTime:0,lockDuration:isPlayer?(atgmSpec?atgmSpec.lockTime:COMBAT.lockTime):COMBAT.aiLockTime,nextGuided:0,
    autoWeaponId:autoSpec?autoSpec.id:null,autoMaxAmmo,autoAmmo:autoMaxAmmo,autoReloadDuration:autoSpec?autoSpec.reload:COMBAT.autoReload,
    autoCd:0,autoReloadLeft:0,autoPause:0,autoTopUpTimer:0,autoHeat:0,
    autoHitsTaken:0,autoHitsUntil:0,autoBurstLeft:0,autoBurstCd:0,
    pitchKick:0,pitchVel:0,flinchX:0,flinchY:0,flinchVelX:0,flinchVelY:0,
    smoke:smokeCap,maxSmoke:smokeCap,smokeCd:0,
    lastDamageAt:this.time,repairLeft:0,repairCd:0,defenseLeft:0,defenseCd:0,spawnShield:0};
  }
  makeChunk(cx,cy){
   const rng=random((Math.imul(cx,197927)^Math.imul(cy,592651)^this.seed)|0),obstacles=[],decor=[],biome=this.biome||'desert';
   const badSurface=(px,py,margin=0)=>{
    if(!this.district?.surface)return false;
    const isBad=s=>s==='water'||s==='bridge'||s==='ice';
    if(isBad(this.surfaceAt(px,py)))return true;
    if(margin>0){
     const d=margin*.707;
     if(isBad(this.surfaceAt(px+margin,py))||isBad(this.surfaceAt(px-margin,py))||isBad(this.surfaceAt(px,py+margin))||isBad(this.surfaceAt(px,py-margin)))return true;
     if(isBad(this.surfaceAt(px+d,py+d))||isBad(this.surfaceAt(px-d,py+d))||isBad(this.surfaceAt(px+d,py-d))||isBad(this.surfaceAt(px-d,py-d)))return true;
    }
    return false;
   };
   for(let i=0;i<8;i++){
    const x=(cx+.16+rng()*.68)*CHUNK,y=(cy+.16+rng()*.68)*CHUNK;if(this.district?.keepClear(x,y)||Math.hypot(x,y)<145||(this.mode==='practice'&&x>0&&x<480&&Math.abs(y)<75)||badSurface(x,y,28))continue;const n=rng(),kind=n<.24?'house':n<.37?'garage':n<.49?'ruin':n<.61?'shed':n<.72?'stone':n<.84?'rock':n<.91?'mound':n<.95?'fence':'steel';
    const building=['house','garage','ruin','shed'].includes(kind);if(this.roadDistance(x,y)<(building?62:35))continue;
    let w,h,height;if(building){w=kind==='shed'?72:96+Math.floor(rng()*3)*16;h=kind==='shed'?56:80+Math.floor(rng()*3)*16;height=kind==='shed'?44:kind==='garage'?64:64+Math.floor(rng()*3)*16;}else if(kind==='rock'||kind==='mound'){w=56+Math.floor(rng()*3)*16;h=48+Math.floor(rng()*3)*16;height=kind==='mound'?20+Math.floor(rng()*3)*4:28+Math.floor(rng()*3)*12;}else{w=rng()>.5?112:12;h=w===12?112:12;height=kind==='fence'?28:32;}
    if(obstacles.some(o=>Math.abs(o.x-x)<(o.w+w)/2+18&&Math.abs(o.y-y)<(o.h+h)/2+18))continue;
    const id=`${cx}:${cy}:${i}`,saved=this.damage.get(id),maxHp={house:180,garage:220,ruin:130,shed:45,stone:90,rock:130,mound:40,fence:25,steel:260}[kind];
    obstacles.push({id,kind,biome,x,y,z:Math.min(this.baseHeight(x,y),this.baseHeight(x-w/2,y-h/2),this.baseHeight(x+w/2,y-h/2),this.baseHeight(x-w/2,y+h/2),this.baseHeight(x+w/2,y+h/2)),w,h,height,hp:saved?.hp??maxHp,maxHp,broken:saved?.broken??false,holes:saved?.holes?.map(a=>({...a}))||[],revision:saved?.revision||0,crushable:kind==='shed'||kind==='fence',variant:Math.floor(rng()*3)});
   }
   this.district?.addScenery(cx,cy,obstacles);
   for(let i=0;i<obstacles.length;i++)if(!obstacles[i].biome)obstacles[i].biome=biome;
   const surfMargin=biome==='woodland'?22:biome==='snow'?18:0;
   const woodlandBridgeClear=biome==='woodland'&&!!this.district;
   for(let i=0;i<16;i++){
    const x=(cx+rng())*CHUNK,y=(cy+rng())*CHUNK;
    if(Math.hypot(x,y)<(woodlandBridgeClear?155:110)||(this.mode==='practice'&&x>0&&x<450&&Math.abs(y)<45)||(this.district?.keepClear(x,y)?this.roadDistance(x,y)<42:this.roadDistance(x,y)<20)||(surfMargin>0&&badSurface(x,y,surfMargin))||obstacles.some(o=>Math.abs(x-o.x)<o.w/2+10&&Math.abs(y-o.y)<o.h/2+10))continue;
    const id=`d${cx}:${cy}:${i}`;
    let kind,size;
    if(biome==='snow'){
     kind=rng()>.44?'pineSnow':'snowBush';
     size=kind==='pineSnow'?.65+rng()*.70:.45+rng()*.40;
    }else if(biome==='woodland'){
     const r=rng();
     kind=r<.36?'oak':r<.70?'pine':'bush';
     size=kind==='oak'?.65+rng()*.60:kind==='pine'?.65+rng()*.65:.45+rng()*.40;
    }else{
     kind=rng()>.48?'cactus':'grass';
     size=kind==='cactus'?(rng()<.06?1.1+rng()*.35:.28+rng()*.43):.4+rng()*.5;
    }
    decor.push({id,x,y,z:this.heightAt(x,y),kind,size,angle:rng()*TAU,broken:!!this.damage.get(id)?.broken});
   }
   if(biome==='woodland'){
    const groveRng=random((Math.imul(cx,3571)^Math.imul(cy,7919)^this.seed^0x5a17)|0);
    const seeds=decor.filter(d=>d.kind==='oak'||d.kind==='pine');
    const maxGroves=Math.min(4,seeds.length);
    const minX=cx*CHUNK+14,maxX=(cx+1)*CHUNK-14,minY=cy*CHUNK+14,maxY=(cy+1)*CHUNK-14;
    for(let g=0;g<maxGroves;g++){
     const anchor=seeds[g],count=2+Math.floor(groveRng()*2);
     for(let k=0;k<count;k++){
      const ang=groveRng()*TAU,rad=24+groveRng()*34;
      const gx=anchor.x+Math.cos(ang)*rad,gy=anchor.y+Math.sin(ang)*rad;
      if(gx<minX||gx>maxX||gy<minY||gy>maxY)continue;
      if(Math.hypot(gx,gy)<(woodlandBridgeClear?155:120)||(this.mode==='practice'&&gx>0&&gx<450&&Math.abs(gy)<45))continue;
      if(this.district?.keepClear(gx,gy)?this.roadDistance(gx,gy)<44:this.roadDistance(gx,gy)<24)continue;
      if(badSurface(gx,gy,24))continue;
      if(obstacles.some(o=>Math.abs(gx-o.x)<o.w/2+12&&Math.abs(gy-o.y)<o.h/2+12))continue;
      if(decor.some(d=>Math.hypot(gx-d.x,gy-d.y)<16))continue;
      const id=`dg${cx}:${cy}:${g}:${k}`,r=groveRng();
      const kind=r<.38?'oak':r<.72?'pine':'bush';
      const size=kind==='oak'?.68+groveRng()*.58:kind==='pine'?.68+groveRng()*.62:.46+groveRng()*.38;
      decor.push({id,x:gx,y:gy,z:this.heightAt(gx,gy),kind,size,angle:groveRng()*TAU,broken:!!this.damage.get(id)?.broken});
     }
    }
   }
   return{cx,cy,obstacles,decor};
  }
  addRegion(cx,cy,radius=0){
   let added=false;
   for(let y=cy-radius;y<=cy+radius;y++)for(let x=cx-radius;x<=cx+radius;x++){
    const key=`${x}:${y}`;if(this.chunks.has(key))continue;
    const c=this.makeChunk(x,y);this.chunks.set(key,c);added=true;
    for(let i=0;i<c.obstacles.length;i++){const o=c.obstacles[i];this.obstacles.push(o);if(this._gridObstaclesRef===this.obstacles)this.indexObstacle(o);}
    for(let i=0;i<c.decor.length;i++){const d=c.decor[i];this.decor.push(d);if(this._gridDecorRef===this.decor)this.indexDecor(d);}
   }
   if(added){
    if(this._gridObstaclesRef===this.obstacles)this._gridObstaclesLen=this.obstacles.length;
    if(this._gridDecorRef===this.decor)this._gridDecorLen=this.decor.length;
   }
   return added;
  }
  ensureWorld(force=false){
   const cx=Math.floor(this.player.x/CHUNK),cy=Math.floor(this.player.y/CHUNK);this.chunkX=cx;this.chunkY=cy;
   const needed=new Set();
   const region=(x,y,r)=>{for(let yy=y-r;yy<=y+r;yy++)for(let xx=x-r;xx<=x+r;xx++)needed.add(`${xx}:${yy}`);};
   region(cx,cy,4);for(const t of this.tanks)if(t.hp>0)region(Math.floor(t.x/CHUNK),Math.floor(t.y/CHUNK),1);
   let changed=force||this._gridObstaclesRef!==this.obstacles;
   for(const key of needed){
    if(this.chunks.has(key))continue;
    const[x,y]=key.split(':').map(Number);
    if(this.addRegion(x,y))changed=true;
   }
   for(const key of this.chunks.keys()){if(!needed.has(key)){this.chunks.delete(key);changed=true;}}
   if(!changed)return;
   this.obstacles=[];this.decor=[];
   for(const c of this.chunks.values()){this.obstacles.push(...c.obstacles);this.decor.push(...c.decor);}
   this.rebuildObstacleGrid();this.rebuildDecorGrid();
  }
  free(x,y,r=23){
   if(!Number.isFinite(x+y))return false;
   const pad=r+8,Scenery=root.IronSands.Scenery;
   return !this.forEachObstacleIn(x-pad,y-pad,x+pad,y+pad,o=>Scenery.circle(x,y,r,o));
  }
  canOccupy(t,x,y,angle=t.angle){
   const z=this.heightAt(x,y),probe={z,heavy:t.heavy,ifv:t.ifv,scout:t.scout,wheeled:t.wheeled,chassis:t.chassis},Scenery=root.IronSands.Scenery;
   return !this.forEachObstacleIn(x-58,y-58,x+58,y+58,o=>!o.broken&&Scenery.overlap(probe,x,y,angle,o));
  }
  inSpawnView(t){
   if(this.visibilityProbe)return this.visibilityProbe(t,!!this.district);
   const player=this.player,angle=Math.atan2(t.y-player.y,t.x-player.x);
   if(Math.abs(angleDelta(player.turret,angle))>=Math.PI*.46)return false;
   return !this.district||this.clearSight(player,t,false);
  }
  safeSpawn(t, playerSpawn=false) {
   if (!playerSpawn && (dist(t,this.player)<=COMBAT.spawnFromPlayer || this.inSpawnView(t))) return false;
   if (this.tanks.some(other=>other.hp>0 && other!==t && dist(other,t)<(other.team===t.team?100:COMBAT.spawnFromEnemy))) return false;
   if (this.recentFights.some(hit=>this.time-hit.time<10 && dist(hit,t)<COMBAT.spawnFromFight)) return false;
   return this.canOccupy(t,t.x,t.y);
  }
  battleCenter() {
   const fights=this.recentFights.filter(hit=>this.time-hit.time<10);
   if (fights.length) {
    const sum=fights.reduce((point,hit)=>({x:point.x+hit.x,y:point.y+hit.y}),{x:0,y:0});
    return {x:sum.x/fights.length,y:sum.y/fights.length};
   }
   let nearest=Infinity, center={x:this.player.x,y:this.player.y};
   for (const ally of [this.player,...this.allies]) for (const enemy of this.enemies) {
    if (ally.hp<=0 || enemy.hp<=0) continue;
    const distance=dist(ally,enemy);
    if (distance<nearest) {nearest=distance;center={x:(ally.x+enemy.x)/2,y:(ally.y+enemy.y)/2};}
   }
   return center;
  }
  findSpawn(angle,radius){for(let n=0;n<40;n++){const a=angle+(n?(this.rng()-.5)*2:0),r=radius+n*9,x=this.player.x+Math.cos(a)*r,y=this.player.y+Math.sin(a)*r;this.addRegion(Math.floor(x/CHUNK),Math.floor(y/CHUNK),1);if(this.free(x,y,45)&&!this.tanks.some(e=>e.hp>0&&Math.hypot(e.x-x,e.y-y)<100))return{x,y};}return null;}
  spawnPractice(){for(const[a,r]of[[0,390],[.48,620],[-.5,770]]){const p=this.findSpawn(a,r);if(!p)continue;const t=this.makeTank(p.x,p.y,1);t.angle=t.turret=Math.atan2(-t.y,-t.x);this.enemies.push(t);}}
  spawnPosition(team,slot,initial=false,isPlayer=false,heavy=slot>=4,chassis=null) {
   const cls=Object.hasOwn(CHASSIS,chassis)?chassis:(heavy?'heavy':slot===2?'ifv':slot===3?'scout':'light');
   if(this.district)return this.district.spawn(team,slot,initial,isPlayer,cls==='heavy',cls);
   const c=Math.cos(this.battleAngle), s=Math.sin(this.battleAngle);
   const center=initial?null:this.battleCenter();
   const homeBearing=this.battleAngle+(team===0?Math.PI:0);
   for (let i=0;i<55;i++) {
    let x,y,angle;
    if (initial) {
     const along=(team?1:-1)*(540+Math.floor(i/8)*105+(slot%2)*28);
     const across=(slot-2.5)*105+(i?(i%2?1:-1)*(100+Math.floor(i/2)*55):0);
     x=along*c-across*s; y=along*s+across*c;
     angle=this.battleAngle+(team?Math.PI:0);
    } else {
     const bearing=homeBearing+(this.rng()-.5)*(i<20?2.8:TAU);
     const radius=735+this.rng()*290+(i>=38?190:0);
     x=center.x+Math.cos(bearing)*radius; y=center.y+Math.sin(bearing)*radius;
     angle=Math.atan2(center.y-y,center.x-x);
    }
    const candidate={x,y,z:this.heightAt(x,y),angle,team,chassis:cls,heavy:cls==='heavy',ifv:cls==='ifv',scout:cls==='scout',wheeled:cls==='ifv',hp:100};
    if (!initial&&!isPlayer&&(dist(candidate,this.player)<=COMBAT.spawnFromPlayer||this.inSpawnView(candidate))) continue;
    this.addRegion(Math.floor(x/CHUNK),Math.floor(y/CHUNK),1);
    if (!this.free(x,y,44)) continue;
    if (initial) {
     if (this.canOccupy(candidate,x,y) && !this.tanks.some(t=>t.hp>0&&dist(t,candidate)<100)) return candidate;
    } else if (this.safeSpawn(candidate,isPlayer)) return candidate;
   }
   return null;
  }
  slotChassis(team,slot){
   // Symmetric 6v6 Combined Arms: 2 Heavy + 2 MBT (light) + 1 IFV + 1 Scout per team.
   if(team===0){
    if(slot===0)return this.playerChassis;
    if(this.playerChassis==='heavy')return slot===5?'heavy':slot===2?'ifv':slot===3?'scout':'light';
    if(this.playerChassis==='ifv')return slot>=4?'heavy':slot===3?'scout':'light';
    if(this.playerChassis==='scout')return slot>=4?'heavy':slot===2?'ifv':'light';
   }
   return slot>=4?'heavy':slot===2?'ifv':slot===3?'scout':'light';
  }
  spawnTeams(){
   this.allies=[];this.enemies=[];this.player.hp=0;
   for(let team=0;team<2;team++)for(let slot=0;slot<this.teamSize;slot++){
    const chassis=this.slotChassis(team,slot);
    const r={team,slot,chassis,heavy:chassis==='heavy',ifv:chassis==='ifv',scout:chassis==='scout',wheeled:chassis==='ifv',name:rosterName(team,slot,chassis),kills:0,deaths:0,tank:null,timer:0};
    this.roster.push(r);this.respawnSlot(r,true);
   }
  }
  respawnSlot(r,initial=false){
   const p=this.spawnPosition(r.team,r.slot,initial,r.team===0&&r.slot===0,r.heavy,r.chassis);
   if(!p){r.timer=.5;return false;}
   const t=this.makeTank(p.x,p.y,r.team,r.chassis,r.slot);
   t.angle=t.turret=p.angle;t.spawnShield=initial?0:2.5;r.tank=t;r.timer=0;
   if(t.isPlayer){this.player=t;if(!initial)this.events.push({type:'playerRespawn'});}
   else if(t.team===0)this.allies.push(t);
   else this.enemies.push(t);
   this.events.push({type:'spawn',x:t.x,y:t.y,z:t.z,id:t.id,team:t.team,chassis:t.chassis,ifv:t.ifv,wheeled:t.wheeled,initial,player:t.isPlayer});
   return true;
  }
  recordDamage(o){this.damage.set(o.id,{hp:o.hp,broken:o.broken,holes:o.holes?.map(a=>({...a}))||[],revision:o.revision||0});}
  damageObject(o,amount,point=null,crushed=false,player=false,team=null,holeRadius=null){
   if(o.broken)return;
   o.hp-=amount;o.revision=(o.revision||0)+1;
   if(point&&o.kind!=='steel'){o.holes??=[];o.holes.push({x:point.x-o.x,y:point.y-o.y,z:point.z-o.z,r:holeRadius??(o.kind==='mound'?28:23)});}
   if(o.hp<=0){
    o.broken=true;
    this.recordDamage(o);
    this.events.push({type:'break',x:o.x,y:o.y,z:o.z,w:o.w,h:o.h,height:o.height,kind:o.kind,biome:o.biome||this.biome,crushed});
    this.district?.openedBy(o,player,team);
    if(o.kind==='mound')this.makeCrater(o.x,o.y,Math.max(o.w,o.h)*.45,7);
    if(o.explosive||o.kind==='fuelDepot'||o.kind==='oilTank')this.triggerFuelBlast(o,player,team);
    return;
   }
   this.recordDamage(o);
  }
  triggerFuelBlast(o,player=false,team=null){
   const radius=120,bz=o.z+18;
   const blastTeam=(team===0||team===1)?team:(player?0:-1);
   this.makeCrater(o.x,o.y,52,16);
   this.events.push({type:'fuelBlast',x:o.x,y:o.y,z:bz,radius,player:!!player,team:(team===0||team===1)?team:(player?0:null),kind:o.kind});
   this.forEachDecorIn(o.x-radius,o.y-radius,o.x+radius,o.y+radius,d=>{
    if(!d.broken&&Math.hypot(d.x-o.x,d.y-o.y)<radius)this.crushPlant(d);
   });
   for(const t of this.tanks){
    if(t.hp<=0||t.team===blastTeam)continue;
    const d=Math.hypot(t.x-o.x,t.y-o.y,t.z+12-bz);
    if(d<radius){
     this.hitTank(t,{
      x:o.x,y:o.y,z:bz,damage:48*(1-d/radius),
      team:blastTeam,player:!!player,
      owner:player?this.player.id:0,
      attackerSlot:player?0:-1,
      attackerChassis:player?this.player.chassis:'light',
      splash:true,he:true,fuelBlast:true,
      ammo:'he',weapon:1,weaponId:'fuelBlast'
     });
    }
   }
   const neighbors=[];
   this.forEachObstacleIn(o.x-120,o.y-120,o.x+120,o.y+120,other=>{
    if(other===o||other.broken||other.kind==='steel')return;
    const centerDist=Math.hypot(other.x-o.x,other.y-o.y);
    const edgeDist=Math.hypot(Math.max(0,Math.abs(other.x-o.x)-other.w*.5),Math.max(0,Math.abs(other.y-o.y)-other.h*.5));
    if(centerDist<=115||edgeDist<95)neighbors.push(other);
   });
   for(let i=0;i<neighbors.length;i++){
    const other=neighbors[i];
    if(other.broken)continue;
    const pt={x:clamp(o.x,other.x-other.w*.5,other.x+other.w*.5),y:clamp(o.y,other.y-other.h*.5,other.y+other.h*.5),z:clamp(bz,other.z+8,other.z+Math.max(8,(other.height||24)-6))};
    this.damageObject(other,115,pt,false,player,team,28);
   }
  }
  crushPlant(d){if(d.broken)return;d.broken=true;this.damage.set(d.id,{broken:true});this.events.push({type:'crush',x:d.x,y:d.y,z:d.z,angle:d.angle,size:d.size,kind:d.kind,biome:this.biome});}
  crushAt(t,x,y){
   const G=root.IronSands.TankGeometry,{HALF_LENGTH,HALF_WIDTH}=G;
   const c=Math.cos(t.angle),s=Math.sin(t.angle),scale=G.scaleOf(t);
   this.forEachDecorIn(x-64,y-64,x+64,y+64,d=>{
    if(d.broken||Math.abs(d.x-x)>64||Math.abs(d.y-y)>64)return;
    const dx=d.x-x,dy=d.y-y,margin=(isTreeDecor(d.kind)?5:3)*d.size;
    if(Math.abs(dx*c+dy*s)<HALF_LENGTH*scale+margin&&Math.abs(-dx*s+dy*c)<HALF_WIDTH*scale+margin)this.crushPlant(d);
   });
   if(Math.hypot(t.vx,t.vy)>12){
    const Scenery=root.IronSands.Scenery,hits=[];
    this.forEachObstacleIn(x-60,y-60,x+60,y+60,o=>{
     if(o.crushable&&!o.broken&&Scenery.overlap(t,x,y,t.angle,o))hits.push(o);
    });
    for(let i=0;i<hits.length;i++)if(!hits[i].broken)this.damageObject(hits[i],999,null,true,t.isPlayer,t.team);
   }
  }
  rotate(t,amount) {
   if(!amount)return false;
   const G=root.IronSands.TankGeometry;
   const apply=(x,y,angle,da)=>{
    const travel=da*G.HALF_WIDTH*G.scaleOf(t);
    if(x!==t.x||y!==t.y){t.x=x;t.y=y;t.z=this.heightAt(x,y);t.surface=this.surfaceAt(x,y);}
    t.angle=angle;t.trackLeft+=travel;t.trackRight-=travel;
    return true;
   };
   const angle=t.angle+amount;
   if(this.canOccupy(t,t.x,t.y,angle))return apply(t.x,t.y,angle,amount);
   const h=this.heightAt(t.x,t.y),c=Math.cos(t.angle),s=Math.sin(t.angle),px=-s,py=c;
   const dirs=[[px,py],[-px,-py],[-c,-s],[-c*.707+px*.707,-s*.707+py*.707],[-c*.707-px*.707,-s*.707-py*.707]];
   const probe={x:t.x,y:t.y,angle,heavy:t.heavy,ifv:t.ifv,scout:t.scout,chassis:t.chassis};
   const clearOfTanks=(nx,ny,na)=>{
    probe.x=nx;probe.y=ny;probe.angle=na;
    for(const other of this.tanks){
     if(other===t||other.hp<=0||!tankPush(probe,other))continue;
     if(Math.hypot(nx-other.x,ny-other.y)<=Math.hypot(t.x-other.x,t.y-other.y)+.15)return false;
    }
    return true;
   };
   for(const scale of [1,.5]){
    const da=amount*scale,na=t.angle+da;
    for(const distNudge of [1.2,2.2]){
     for(let i=0;i<dirs.length;i++){
      const nx=t.x+dirs[i][0]*distNudge,ny=t.y+dirs[i][1]*distNudge;
      if(this.canOccupy(t,nx,ny,na)&&Math.abs(this.heightAt(nx,ny)-h)<8&&clearOfTanks(nx,ny,na)){
       return apply(nx,ny,na,da);
      }
     }
    }
   }
   return false;
  }
  move(t,dx,dy){
   if(!Number.isFinite(dx+dy))return 0;
   const ox=t.x,oy=t.y,h=this.heightAt(ox,oy),stepLen=Math.hypot(dx,dy);
   if(Math.abs(dx)+Math.abs(dy)>.001)this.crushAt(t,t.x+dx,t.y+dy);
   const canStep=(nx,ny,ang=t.angle)=>this.canOccupy(t,nx,ny,ang)&&Math.abs(this.heightAt(nx,ny)-h)<8;
   let blockedX=false,blockedY=false;
   if(Math.abs(dx)>1e-6){if(canStep(t.x+dx,t.y))t.x+=dx;else blockedX=true;}
   if(Math.abs(dy)>1e-6){if(canStep(t.x,t.y+dy))t.y+=dy;else blockedY=true;}
   if((blockedX||blockedY)&&stepLen>.005&&Math.hypot(t.x-ox,t.y-oy)<stepLen*.35){
    const ux=dx/stepLen,uy=dy/stepLen,px=-uy,py=ux;
    let slid=false;
    for(const [fwd,lat,angShift] of [[.75,.75,.018],[.45,1.25,.026]]){
     let choice=null,both=false;
     for(const side of [1,-1]){
      const nx=ox+(ux*fwd+px*side*lat)*stepLen,ny=oy+(uy*fwd+py*side*lat)*stepLen;
      const na=t.angle+side*angShift*Math.min(1,stepLen/1.5);
      let ok=null;
      if(canStep(nx,ny,na))ok={nx,ny,na};
      else if(canStep(nx,ny,t.angle))ok={nx,ny,na:t.angle};
      if(ok){if(choice)both=true;else choice=ok;}
     }
     if(choice&&!both){t.x=choice.nx;t.y=choice.ny;t.angle=choice.na;slid=true;break;}
    }
    if(!slid){
     let openSide=0;
     for(const probe of [6,12,18]){
      const posOpen=canStep(ox+ux*stepLen+px*probe,oy+uy*stepLen+py*probe);
      const negOpen=canStep(ox+ux*stepLen-px*probe,oy+uy*stepLen-py*probe);
      if(posOpen!==negOpen){openSide=posOpen?1:-1;break;}
     }
     if(openSide){
      const latStep=Math.min(2.4,stepLen*1.05);
      const nx=ox+px*openSide*latStep,ny=oy+py*openSide*latStep;
      const na=t.angle+openSide*.014*Math.min(1,stepLen/1.5);
      if(canStep(nx,ny,na)){t.x=nx;t.y=ny;t.angle=na;slid=true;}
      else if(canStep(nx,ny,t.angle)){t.x=nx;t.y=ny;slid=true;}
     }
    }
    if(slid)t.speed*=.92;
    else{if(blockedX)t.vx*=.1;if(blockedY)t.vy*=.1;t.speed*=.6;}
   }else if(blockedX||blockedY){
    if(blockedX)t.vx*=.15;
    if(blockedY)t.vy*=.15;
    t.speed*=.82;
   }
   t.z=this.heightAt(t.x,t.y);
   t.surface=this.surfaceAt(t.x,t.y);
   const travel=Math.hypot(t.x-ox,t.y-oy),signed=(t.x-ox)*Math.cos(t.angle)+(t.y-oy)*Math.sin(t.angle);
   t.travel+=travel;t.trackLeft+=signed;t.trackRight+=signed;t.trackDistance+=travel;
   if(t.isPlayer)this.distance+=travel;
   const trackStep=t.surface==='water'?4:7;
   if(t.trackDistance>trackStep){this.events.push({type:'track',x:t.x,y:t.y,z:t.z,angle:t.angle,heavy:t.heavy,scout:t.scout,ifv:t.ifv,wheeled:t.wheeled,speed:travel,surface:t.surface});t.trackDistance%=trackStep;}
   return travel;
  }
  ray(origin,dir,range=2200,includeTanks=true,ignore=null){
   let closest=range,result=this.rayObstacles(origin,dir,range,0);
   if(result)closest=result.t;
   if(includeTanks)for(const t of this.tanks){if(t===ignore||t.hp<=0)continue;const h=root.IronSands.TankGeometry.ray(origin,dir,t);if(h&&h.t<closest){closest=h.t;result={...h,tank:t};}}
   for(let d=3;d<closest;d+=Math.max(2,d*.009)){if(origin.z+dir.z*d<=this.heightAt(origin.x+dir.x*d,origin.y+dir.y*d)+.6){closest=d;result={t:d,ground:true};break;}}
   return{x:origin.x+dir.x*closest,y:origin.y+dir.y*closest,z:origin.z+dir.z*closest,distance:closest,hit:result};
  }
  smokeBetween(from,to) {
   for (const cloud of this.smokes) {
    // A flattened cloud covers the ground and turret, and can be seen over from above.
    const radius=cloud.radius, height=18+radius*.34, middle=cloud.z+27;
    const x=(from.x-cloud.x)/radius, y=(from.y-cloud.y)/radius, z=(from.z-middle)/height;
    const dx=(to.x-from.x)/radius, dy=(to.y-from.y)/radius, dz=(to.z-from.z)/height;
    const u=clamp(-(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
    if ((x+u*dx)**2+(y+u*dy)**2+(z+u*dz)**2<1) return true;
   }
   return false;
  }
  clearSight(a,b,smoke=true) {
   const from={x:a.x,y:a.y,z:(a.z??this.heightAt(a.x,a.y))+29};
   const to={x:b.x,y:b.y,z:(b.z??this.heightAt(b.x,b.y))+18};
   const d=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);
   if (d<1) return true;
   if (smoke&&this.smokeBetween(from,to)) return false;
   const dir={x:(to.x-from.x)/d,y:(to.y-from.y)/d,z:(to.z-from.z)/d};
   return this.ray(from,dir,d,false).distance>=d-4;
  }
  selectWeapon(slot,t=this.player) {
   if (this.state!=='playing'||t.hp<=0) return false;
   const list=t.weapons||tankSpec(t).weapons;
   if (!Number.isInteger(slot)||slot<1||slot>list.length) return false;
   if (t.weapon!==slot) {
    t.weapon=slot;t.lockId=0;t.lockTime=0;t.windup=0;
    t.isAuto=weaponSpecOf(t,slot).ammo==='auto';
   }
   return true;
  }
  aimedEnemy(t,aim) {
   if (!aim || aim.hit?.tank?.team===t.team) return null;
   const eye=aim.eye||{x:t.x,y:t.y,z:t.z+29};
   const dx=aim.x-eye.x,dy=aim.y-eye.y,dz=aim.z-eye.z;
   const len=Math.hypot(dx,dy,dz);
   if (len<1) return null;
   let best=null, bestOffset=Infinity;
   for (const other of this.tanks) {
    if (other.team===t.team||other.hp<=0||dist(t,other)>COMBAT.lockRange) continue;
    const x=other.x-eye.x,y=other.y-eye.y,z=other.z+20-eye.z;
    const along=(x*dx+y*dy+z*dz)/len;
    const direct=aim.hit?.tank===other;
    if (along<0||(!direct&&aim.hit&&along>len+55)) continue;
    const miss=Math.hypot(x-dx*along/len,y-dy*along/len,z-dz*along/len);
    const offset=direct?0:miss/(12+along*(aim.scoped?.035:.055));
    if (offset>1||offset>=bestOffset||!this.clearSight(t,other)) continue;
    if (this.smokes.length&&this.smokeBetween(eye,{x:other.x,y:other.y,z:other.z+20})) continue;
    best=other;bestOffset=offset;
   }
   return best;
  }
  advanceLock(t,target,dt) {
   const id=target?.id||0;
   if (t.lockId!==id) {t.lockId=id;t.lockTime=0;}
   if (!id) return;
   const atgmSlot=weaponSlotByAmmo(t,'atgm');
   const needed=t.isPlayer?(atgmSlot?weaponSpecOf(t,atgmSlot).lockTime:COMBAT.lockTime):COMBAT.aiLockTime;
   const ready=t.lockTime>=needed;
   t.lockTime=Math.min(needed,t.lockTime+dt);
   if (t.isPlayer&&!ready&&t.lockTime>=needed) this.events.push({type:'lockReady',player:true});
  }
  threatFor(t) {
   if (t.hp<=0) return '';
   if (this.shells.some(s=>!s.dead&&s.team!==t.team&&s.targetId===t.id)) return 'incoming';
   return this.tanks.some(other=>other.hp>0&&other.team!==t.team&&other.lockId===t.id&&other.lockTime>.15)?'locking':'';
  }
  lineForHull(t,to) {
   const distance=dist(t,to),steps=Math.ceil(distance/18),angle=Math.atan2(to.y-t.y,to.x-t.x);
   for(let i=1;i<=steps;i++){
    const part=i/steps;
    if(!this.canOccupy(t,t.x+(to.x-t.x)*part,t.y+(to.y-t.y)*part,angle))return false;
   }
   return true;
  }
  findPath(from,to) {
   const distance=dist(from,to),radius=from.heavy?50:from.scout?41:from.ifv?44:45;
   const insideGarage=distance<195&&this.forEachObstacleIn(to.x-80,to.y-80,to.x+80,to.y+80,o=>o.kind==='garage'&&!o.broken&&Math.abs(to.x-o.x)<o.w*.5&&Math.abs(to.y-o.y)<o.h*.5);
   const direct=distance<615&&(this.district||insideGarage||!this.free(to.x,to.y,radius));
   if(direct&&this.lineForHull(from,to))return [to];
   const sx=Math.floor(from.x/CELL),sy=Math.floor(from.y/CELL),tx=Math.floor(to.x/CELL),ty=Math.floor(to.y/CELL);
   const minX=Math.min(sx,tx)-5,minY=Math.min(sy,ty)-5;
   const cols=Math.min(45,Math.abs(sx-tx)+11),rows=Math.min(45,Math.abs(sy-ty)+11);
   const gx=clamp(tx-minX,0,cols-1),gy=clamp(ty-minY,0,rows-1);
   const start=(sy-minY)*cols+sx-minX,end=gy*cols+gx;
   if(start<0||start>=cols*rows)return [];
   const costs=new Float32Array(cols*rows).fill(Infinity),parents=new Int16Array(cols*rows).fill(-1),closed=new Uint8Array(cols*rows);
   const open=[start],neighbors=[[1,0],[-1,0],[0,1],[0,-1]];
   const heuristic=id=>Math.abs(id%cols-gx)+Math.abs(Math.floor(id/cols)-gy);
   const center=(x,y)=>({x:(x+minX+.5)*CELL,y:(y+minY+.5)*CELL});
   costs[start]=0;
   let found=start,closest=Infinity;
   for(let count=0;open.length&&count<650;count++){
    let best=0,score=Infinity;
    for(let i=0;i<open.length;i++){
     const id=open[i],f=costs[id]+heuristic(id);
     if(f<score){best=i;score=f;}
    }
    const [id]=open.splice(best,1),x=id%cols,y=Math.floor(id/cols),left=heuristic(id);
    closed[id]=1;
    if(left<closest){closest=left;found=id;}
    if(id===end)break;
    for(const [dx,dy] of neighbors){
     const nx=x+dx,ny=y+dy,index=ny*cols+nx;
     if(nx<0||ny<0||nx>=cols||ny>=rows||closed[index]||costs[id]+1>=costs[index])continue;
     const p=center(nx,ny);
     if(!this.free(p.x,p.y,radius))continue;
     if(!Number.isFinite(costs[index]))open.push(index);
     costs[index]=costs[id]+1;parents[index]=id;
    }
   }
   const path=[];
   for(let id=found;id!==start&&id>=0;id=parents[id])path.push(center(id%cols,Math.floor(id/cols)));
   return path.reverse();
  }
  gunLine(t) {
   const elevation=t.elevation||0, geometry=root.IronSands.TankGeometry;
   const dir={x:Math.cos(t.turret)*Math.cos(elevation),y:Math.sin(t.turret)*Math.cos(elevation),z:Math.sin(elevation)};
   const barrel=geometry.transform(t,'barrel');
   const origin={x:t.x,y:t.y,z:barrel.z};
   const muzzleLen=geometry.muzzleOf?geometry.muzzleOf(t):geometry.MUZZLE;
   const tip=geometry.toWorld({x:muzzleLen,y:0,z:0},barrel);
   const length=Math.hypot(tip.x-origin.x,tip.y-origin.y,tip.z-origin.z);
   const hit=this.rayObstacles(origin,dir,length,.3);
   const muzzle=hit?Math.max(0,hit.t-1):length;
   return {origin,dir,muzzle,blocked:muzzle<length};
  }
  fire(t,weapon=t.weapon) {
   if (t.hp<=0||this.state!=='playing') return false;
   const list=t.weapons||tankSpec(t).weapons;
   if (!Number.isInteger(weapon)||weapon<1||weapon>list.length) return false;
   const wSpec=weaponSpecOf(t,weapon), spec=tankSpec(t), ammo=wSpec.ammo;
   const guided=ammo==='atgm', he=ammo==='he', auto=ammo==='auto';
   if (auto) {
    if ((t.autoCd||0)>0||(t.autoReloadLeft||0)>0||(t.autoAmmo||0)<=0) return false;
   } else if (t.cd>0) return false;
   let target=null;
   if (guided) {
    target=this.tanks.find(other=>other.id===t.lockId&&other.hp>0&&other.team!==t.team);
    const neededLock=t.isPlayer?(wSpec.lockTime??COMBAT.lockTime):COMBAT.aiLockTime;
    if (!target||t.lockTime<neededLock||!this.clearSight(t,target)) return false;
   }
   const elevation=t.elevation||0;
   const {origin,dir,muzzle}=this.gunLine(t);
   let shotDir=dir, shotAngle=t.turret, shotElevation=elevation;
   const rel=t.turret-t.angle, perpX=-Math.sin(t.angle), perpY=Math.cos(t.angle);
   if (auto) {
    t.autoCd=wSpec.fireRate;
    t.autoAmmo=Math.max(0,t.autoAmmo-1);
    t.autoPause=0;t.autoTopUpTimer=0;
    t.autoHeat=Math.min(1,(t.autoHeat||0)+.16);
    if (t.autoAmmo===0) t.autoReloadLeft=wSpec.reload;
    t.recoil=wSpec.id==='auto30'?.44:.34;
    t.pitchVel=(t.pitchVel||0)+(wSpec.id==='auto30'?.24:.16)*Math.cos(rel);
    t.flinchVelX=(t.flinchVelX||0)-perpX*Math.sin(rel)*.14;
    t.flinchVelY=(t.flinchVelY||0)-perpY*Math.sin(rel)*.14;
    if (t.isPlayer) t.speed-=(wSpec.id==='auto30'?2.4:1.6)*Math.cos(rel);
    const spread=(wSpec.spread||COMBAT.autoSpread)*(t.isPlayer?(.55+.85*t.autoHeat):(2.2*(.75+.55*t.autoHeat)));
    shotAngle=t.turret+(this.rng()*2-1)*spread;
    shotElevation=elevation+(this.rng()*2-1)*spread*.65;
    shotDir={x:Math.cos(shotAngle)*Math.cos(shotElevation),y:Math.sin(shotAngle)*Math.cos(shotElevation),z:Math.sin(shotElevation)};
   } else {
    t.reloadTotal=t.isPlayer?wSpec.reload:(wSpec.aiReload??wSpec.reload)+(guided?0:this.rng()*.4);
    t.cd=t.reloadTotal;t.recoil=1.25;
    const kick=guided?.28:he?1.05:wSpec.id==='heavyAp'?.92:wSpec.id==='lightAp'?.68:.85;
    t.pitchVel=(t.pitchVel||0)+kick*Math.cos(rel);
    t.flinchVelX=(t.flinchVelX||0)-perpX*Math.sin(rel)*kick*.55;
    t.flinchVelY=(t.flinchVelY||0)-perpY*Math.sin(rel)*kick*.55;
    if(t.isPlayer)t.speed-=spec.recoilKick*Math.cos(rel);
   }
   const speed=auto||guided||he?wSpec.speed:(t.isPlayer?wSpec.speed:COMBAT.aiShellSpeed);
   const damage=t.isPlayer?wSpec.damage:(wSpec.aiDamage??wSpec.damage);
   const life=(auto?1350:guided?1550:2500)/speed;
   const shell={x:origin.x+dir.x*muzzle,y:origin.y+dir.y*muzzle,z:origin.z+dir.z*muzzle,
    dx:shotDir.x,dy:shotDir.y,dz:shotDir.z,speed,life,team:t.team,owner:t.id,attackerSlot:t.slot,
    player:t.isPlayer,attackerHeavy:t.heavy,attackerScout:t.scout,attackerIfv:t.ifv,attackerChassis:t.chassis,
    damage,bounces:0,bounced:false,dead:false,
    weapon,weaponId:wSpec.id,ammo,guided,he,auto,targetId:target?.id||0};
   if (he) {
    shell.splashRadius=wSpec.splashRadius||COMBAT.heSplashRadius;
    shell.splashDamage=wSpec.splashDamage||COMBAT.heSplashDamage;
    shell.coverMult=wSpec.coverMult||2.2;
    shell.craterR=wSpec.craterR||48;
    shell.craterD=wSpec.craterD||16;
   }
   shell.px=shell.x;shell.py=shell.y;shell.pz=shell.z;
   this.shells.push(shell);
   if (guided) {this.advanceLock(t,null,0);t.nextGuided=this.time+10;}
   if (t.isPlayer) this.shots++;
   this.events.push({type:'shot',x:shell.x,y:shell.y,z:shell.z,angle:shotAngle,elevation:shotElevation,team:t.team,player:t.isPlayer,weapon,weaponId:wSpec.id,ammo,guided,he,auto,heavy:t.heavy,scout:t.scout,ifv:t.ifv,wheeled:t.wheeled,chassis:t.chassis});
   return true;
  }
  guidanceTarget(shell) {
   const target=this.tanks.find(t=>t.id===shell.targetId&&t.hp>0);
   if (!target) return null;
   if (!this.smokes.length) return target;
   const aim={x:target.x,y:target.y,z:target.z+20};
   return this.smokeBetween(shell,aim)?null:target;
  }
  steerGuided(shell,dt) {
   if (!shell.targetId) return;
   const target=this.guidanceTarget(shell);
   if (!target) {shell.targetId=0;return;}
   const x=target.x-shell.x,y=target.y-shell.y,z=target.z+20-shell.z;
   const length=Math.hypot(x,y,z)||1, follow=1-Math.exp(-5*dt);
   let dx=shell.dx+(x/length-shell.dx)*follow;
   let dy=shell.dy+(y/length-shell.dy)*follow;
   let dz=shell.dz+(z/length-shell.dz)*follow;
   const norm=Math.hypot(dx,dy,dz)||1;
   shell.dx=dx/norm;shell.dy=dy/norm;shell.dz=dz/norm;
  }
  useSmoke(t=this.player) {
   if (this.state!=='playing'||t.hp<=0||t.smoke<=0||t.smokeCd>0) return false;
   const incoming=this.threatFor(t);
   if (this.mode!=='practice') t.smoke--;
   t.smokeCd=COMBAT.smokeCooldown;
   const life=COMBAT.smokeDuration;
   this.smokes.push({x:t.x,y:t.y,z:t.z,life,maxLife:life,radius:smokeRadius(life)});
   for (const shooter of this.tanks) {
    if (!shooter.lockId) continue;
    const target=this.tanks.find(other=>other.id===shooter.lockId);
    if (!target||!this.clearSight(shooter,target)) {this.advanceLock(shooter,null,0);shooter.windup=0;}
   }
   for (const shell of this.shells) if (shell.targetId&&!this.guidanceTarget(shell)) shell.targetId=0;
   this.events.push({type:'smoke',x:t.x,y:t.y,z:t.z,player:t.isPlayer,brokeLock:!!incoming&&!this.threatFor(t)});
   return true;
  }
  useRepair(t=this.player) {
   if (this.state!=='playing'||t.hp<=0||(t.hp>=t.maxHp&&!(t.trackDamageLeft>0))||t.repairCd>0) return false;
   const clearedTracks=t.trackDamageLeft>0;
   t.trackDamageLeft=0;
   t.repairLeft=t.hp<t.maxHp?COMBAT.repairDuration:0;
   t.repairCd=COMBAT.repairCooldown;
   this.events.push({type:'repairStart',x:t.x,y:t.y,z:t.z,player:t.isPlayer,clearedTracks});
   return true;
  }
  useDefense(t=this.player) {
   if (this.state!=='playing'||t.hp<=0||t.defenseCd>0) return false;
   t.defenseLeft=COMBAT.defenseDuration;t.defenseCd=COMBAT.defenseCooldown;
   this.events.push({type:'defenseOn',x:t.x,y:t.y,z:t.z,player:t.isPlayer});
   return true;
  }
  tickSystems(t,dt) {
   t.smokeCd=Math.max(0,t.smokeCd-dt);
   t.repairCd=Math.max(0,t.repairCd-dt);
   t.defenseCd=Math.max(0,t.defenseCd-dt);
   t.defenseLeft=Math.max(0,t.defenseLeft-dt);
   t.trackDamageLeft=Math.max(0,(t.trackDamageLeft||0)-dt);
   t.autoCd=Math.max(0,(t.autoCd||0)-dt);
   t.autoHeat=Math.max(0,(t.autoHeat||0)-dt*1.4);
   if (t.autoMaxAmmo>0) {
    if (t.autoReloadLeft>0) {
     t.autoReloadLeft=Math.max(0,t.autoReloadLeft-dt);
     if (t.autoReloadLeft===0) {
      t.autoAmmo=t.autoMaxAmmo;t.autoPause=0;t.autoTopUpTimer=0;
      if (t.isPlayer) this.events.push({type:'autoReloadDone',player:true});
     }
    } else if (t.autoAmmo<t.autoMaxAmmo) {
     t.autoPause=(t.autoPause||0)+dt;
     if (t.autoPause>.75) {
      t.autoTopUpTimer=(t.autoTopUpTimer||0)+dt;
      while (t.autoTopUpTimer>=.28&&t.autoAmmo<t.autoMaxAmmo) {
       t.autoTopUpTimer-=.28;t.autoAmmo++;
      }
      if (t.autoAmmo>=t.autoMaxAmmo) t.autoTopUpTimer=0;
     }
    }
   }
   // Damped harmonic suspension pitch-kick and directional hit-flinch springs
   const k=72, c=11;
   t.pitchVel=(t.pitchVel||0)+(-k*(t.pitchKick||0)-c*(t.pitchVel||0))*dt;
   t.pitchKick=clamp((t.pitchKick||0)+t.pitchVel*dt,-.12,.12);
   if (Math.abs(t.pitchKick)<1e-4&&Math.abs(t.pitchVel)<1e-4){t.pitchKick=0;t.pitchVel=0;}
   t.flinchVelX=(t.flinchVelX||0)+(-k*(t.flinchX||0)-c*(t.flinchVelX||0))*dt;
   t.flinchX=clamp((t.flinchX||0)+t.flinchVelX*dt,-.14,.14);
   if (Math.abs(t.flinchX)<1e-4&&Math.abs(t.flinchVelX)<1e-4){t.flinchX=0;t.flinchVelX=0;}
   t.flinchVelY=(t.flinchVelY||0)+(-k*(t.flinchY||0)-c*(t.flinchVelY||0))*dt;
   t.flinchY=clamp((t.flinchY||0)+t.flinchVelY*dt,-.14,.14);
   if (Math.abs(t.flinchY)<1e-4&&Math.abs(t.flinchVelY)<1e-4){t.flinchY=0;t.flinchVelY=0;}
   if (t.repairLeft>0) {
    const applied=Math.min(t.repairLeft,dt);
    t.hp=Math.min(t.maxHp,t.hp+applied*COMBAT.repairRate);
    t.repairLeft=t.hp>=t.maxHp?0:Math.max(0,t.repairLeft-applied);
   } else if (t.hp<t.maxHp&&this.time-t.lastDamageAt>=COMBAT.regenDelay) {
    t.hp=Math.min(t.maxHp,t.hp+dt*COMBAT.regenRate);
   }
  }
  endMatch(winner) {
   this.winner=winner;
   this.state=winner===null?'draw':winner===0?'victory':'defeat';
   this.events.push({type:'end',winner});
  }
  hitTank(t,s,part=null,hit=null) {
   if (t.hp<=0||t.team===s.team||!(s.damage>0)) return;
   if (t.spawnShield>0) {
    this.events.push({type:'shield',x:s.x??t.x,y:s.y??t.y,z:s.z??t.z+22,team:t.team,player:s.player,victimPlayer:t.isPlayer});
    return;
   }
   if (t.repairLeft>0) {
    t.repairLeft=0;
    this.events.push({type:'repairInterrupted',x:t.x,y:t.y,z:t.z,player:t.isPlayer});
   }
   const armor=armorZone(t,s,part),damage=Math.round(s.damage*armor.mult);
   const auto=!!s.auto, he=!!s.he, guided=!!s.guided;
   const ammo=s.ammo||(guided?'atgm':he?'he':auto?'auto':'ap');
   const weapon=s.weapon||1, weaponId=s.weaponId||(guided?'atgm':he?'heavyHe':auto?'auto30':'ap');
   t.lastDamageAt=this.time;t.hp=Math.max(0,t.hp-damage);t.hitFlash=auto?.10:.17;
   const rawX=Number.isFinite(s.dx)&&Math.hypot(s.dx,s.dy)>.05?s.dx:t.x-(s.x??t.x);
   const rawY=Number.isFinite(s.dy)&&Math.hypot(s.dx,s.dy)>.05?s.dy:t.y-(s.y??t.y);
   const rLen=Math.hypot(rawX,rawY);
   if (rLen>.01) {
    const ix=rawX/rLen, iy=rawY/rLen;
    const imp=(auto?.26:he?1.15:s.splash?.55:.95)*(t.heavy?.72:t.scout?1.2:1);
    t.flinchVelX=(t.flinchVelX||0)+ix*imp;
    t.flinchVelY=(t.flinchVelY||0)+iy*imp;
    const along=ix*Math.cos(t.angle)+iy*Math.sin(t.angle);
    t.pitchVel=(t.pitchVel||0)-along*imp*.55;
   }
   if (this.mode==='campaign') {
    this.recentFights.push({x:t.x,y:t.y,time:this.time});
    if (this.recentFights.length>16) this.recentFights.shift();
   }
   if (s.player&&!s.splash) this.hits++;
   this.events.push({type:'hit',targetId:t.id,x:s.x??t.x,y:s.y??t.y,z:s.z??t.z+19,amount:damage,zone:armor.zone,part,team:t.team,player:s.player,victimPlayer:t.isPlayer,guided,he,auto,ammo,weapon,weaponId,splash:!!s.splash,fuelBlast:!!s.fuelBlast,dx:s.dx??0,dy:s.dy??0,dz:s.dz??0,angle:s.splash?Math.atan2(t.y-(s.y??t.y),t.x-(s.x??t.x)):Number.isFinite(s.dx+s.dy)?Math.atan2(s.dy,s.dx):null});
   if (t.hp>0) {
    if (auto) {
     if (this.time<=(t.autoHitsUntil||0)) t.autoHitsTaken=(t.autoHitsTaken||0)+1;
     else t.autoHitsTaken=1;
     t.autoHitsUntil=this.time+1.6;
     const neededAutoHits=s.player?3:5;
     if (t.autoHitsTaken>=neededAutoHits) {
      t.autoHitsTaken=0;t.autoHitsUntil=0;
      t.trackDamageLeft=Math.max(t.trackDamageLeft||0,2.0);
      this.events.push({type:'trackHit',x:s.x??t.x,y:s.y??t.y,z:t.z+8,team:t.team,player:!!s.player,victimPlayer:t.isPlayer,wheeled:t.wheeled,auto:true});
     }
    } else {
     const trackAp=!he&&!guided&&!s.splash&&part==='body'&&armor.zone!=='rear'&&damage>=40&&(!hit||hit.isTrack||(hit.localZ??99)<=15);
     const trackHe=he&&((s.splash&&damage>18)||(!s.splash&&part==='body'&&(!hit||hit.isTrack||(hit.localZ??99)<=15)));
     if (trackAp||trackHe) {
      t.trackDamageLeft=Math.max(t.trackDamageLeft||0,2.2);
      this.events.push({type:'trackHit',x:s.x??t.x,y:s.y??t.y,z:t.z+8,team:t.team,player:!!s.player,victimPlayer:t.isPlayer,wheeled:t.wheeled});
     }
    }
    return;
   }
   this.advanceLock(t,null,0);t.defenseLeft=0;t.trackDamageLeft=0;
   const cookOff=armor.zone==='rear'||he||this.rng()<.55;
   this.events.push({type:'destroy',x:t.x,y:t.y,z:t.z,angle:t.angle,turret:t.turret,team:t.team,heavy:t.heavy,scout:t.scout,ifv:t.ifv,wheeled:t.wheeled,chassis:t.chassis,player:s.player,attackerTeam:s.team,attackerHeavy:!!s.attackerHeavy,attackerScout:!!s.attackerScout,attackerIfv:!!s.attackerIfv,attackerChassis:s.attackerChassis||'light',zone:armor.zone,guided,he,auto,ammo,weapon,weaponId,fuelBlast:!!s.fuelBlast,cookOff,dx:s.dx??0,dy:s.dy??0,victimPlayer:t.isPlayer});
   this.makeCrater(t.x,t.y,35,9);if(s.player)this.kills++;if(t.isPlayer)this.deaths++;
   const victimRec=this.roster.find(r=>r.tank===t);
   if(victimRec)victimRec.deaths++;
   const attackerRec=this.roster.find(r=>r.tank?.id===s.owner)||(Number.isInteger(s.attackerSlot)&&s.attackerSlot>=0?this.roster.find(r=>r.team===s.team&&r.slot===s.attackerSlot):null)||(s.player?this.roster.find(r=>r.team===0&&r.slot===0):null);
   if(attackerRec&&attackerRec.team!==t.team)attackerRec.kills++;
   if(this.mode==='practice'){
    if(t.team===1)this.respawns.push({timer:3});
    else{this.practiceRespawnTimer=2;this.events.push({type:'playerDown',practice:true});}
    return;
   }
   const scoring=1-t.team;
   this.teamKills[scoring]++;this.events.push({type:'score',team:scoring});
   if(!this.district&&this.teamKills[scoring]>=this.killLimit){this.endMatch(scoring);return;}
   if(victimRec)victimRec.timer=5;if(t.isPlayer)this.events.push({type:'playerDown'});if(s.player&&this.kills%3===0)this.pickups.push({x:t.x,y:t.y,z:this.heightAt(t.x,t.y),life:40});
  }
  blast(s,kind,directTank=null,normal=null){
   const he=!!s.he, auto=!!s.auto, guided=!!s.guided;
   const nx=normal?.nx??0, ny=normal?.ny??0, nz=normal?.nz??1;
   const ammo=s.ammo||(guided?'atgm':he?'he':auto?'auto':'ap');
   const weapon=s.weapon||1, weaponId=s.weaponId||(guided?'atgm':he?'heavyHe':auto?'auto30':'ap');
   if (auto) {
    this.forEachDecorIn(s.x-20,s.y-20,s.x+20,s.y+20,d=>{
     if(!d.broken&&Math.hypot(d.x-s.x,d.y-s.y,d.z-s.z)<20)this.crushPlant(d);
    });
    this.events.push({type:'impact',x:s.x,y:s.y,z:s.z,kind,biome:this.biome,auto:true,he:false,ammo,weapon,weaponId,nx,ny,nz});
    return;
   }
   const ground=this.heightAt(s.x,s.y);
   const plantR=he?88:58,crushR=he?100:65;
   const splashR=s.splashRadius||(he?COMBAT.heSplashRadius:58);
   const splashMax=s.splashDamage||(he?COMBAT.heSplashDamage:20);
   const craterR=s.craterR||(he?52:38), craterD=s.craterD||(he?18:13);
   if(s.z<ground+(he?28:18)&&!directTank)this.makeCrater(s.x,s.y,craterR,craterD);
   this.forEachDecorIn(s.x-plantR,s.y-plantR,s.x+plantR,s.y+plantR,d=>{
    if(!d.broken&&Math.hypot(d.x-s.x,d.y-s.y,d.z-s.z)<plantR)this.crushPlant(d);
   });
   const crushed=[];
   this.forEachObstacleIn(s.x-crushR,s.y-crushR,s.x+crushR,s.y+crushR,o=>{
    if(!o.broken&&o.crushable&&Math.hypot(o.x-s.x,o.y-s.y)<crushR)crushed.push(o);
   });
   for(let i=0;i<crushed.length;i++)if(!crushed[i].broken)this.damageObject(crushed[i],he?140:70,s,false,s.player,s.team);
   for(const t of this.tanks){
    if(t.hp<=0||t.team===s.team||t===directTank)continue;
    const d=Math.hypot(t.x-s.x,t.y-s.y,t.z+12-s.z);
    if(d<splashR)this.hitTank(t,{...s,damage:splashMax*(1-d/splashR),splash:true});
   }
   this.events.push({type:'impact',x:s.x,y:s.y,z:s.z,kind,biome:this.biome,auto:false,he,ammo,weapon,weaponId,nx,ny,nz});
  }
  updateShell(s,dt){
   s.px=s.x;s.py=s.y;s.pz=s.z;s.life-=dt;this.steerGuided(s,dt);if(!s.targetId)s.dz-=8/s.speed*dt;
   let remaining=s.speed*dt;
   const G=root.IronSands.TankGeometry;
   for(let iter=0;iter<3&&remaining>.01&&!s.dead;iter++){
    let near=remaining+.01,collision=null;
    const dir={x:s.dx,y:s.dy,z:s.dz};
    const obsHit=this.rayObstacles(s,dir,near,.3);
    if(obsHit&&obsHit.t<near){near=obsHit.t;collision={...obsHit,o:obsHit.object};}
    for(const t of this.tanks){
     if(t.hp<=0||t.id===s.owner)continue;
     if(t.defenseLeft>0&&t.team!==s.team){
      const scale=G.scaleOf(t);
      const center={x:t.x,y:t.y,z:t.z+22*scale},radius=COMBAT.interceptRadius*scale;
      const inside=Math.hypot(s.x-center.x,s.y-center.y,s.z-center.z)<=radius;
      const intercept=inside?0:raySphere(s,dir,center,radius);
      if(intercept!==null&&intercept<near){near=intercept;collision={interceptor:t};}
     }
     const h=G.ray(s,dir,t);
     if(h&&h.t<near){near=h.t;collision={...h,tank:t};}
    }
    const minX=Math.min(s.x,s.x+s.dx*remaining)-24,maxX=Math.max(s.x,s.x+s.dx*remaining)+24;
    const minY=Math.min(s.y,s.y+s.dy*remaining)-24,maxY=Math.max(s.y,s.y+s.dy*remaining)+24;
    this.forEachDecorIn(minX,minY,maxX,maxY,d=>{
     if(d.broken||!isTreeDecor(d.kind)||Math.abs(d.x-s.x)>remaining+24||Math.abs(d.y-s.y)>remaining+24)return;
     const hit=rayBox3(s,dir,treeBox(d));
     if(hit&&hit.t<near){near=hit.t;collision={plant:d};}
    });
    for(let d=0;d<Math.min(near,remaining);d+=1.5){
     if(s.z+s.dz*d<=this.heightAt(s.x+s.dx*d,s.y+s.dy*d)+.6){near=d;collision={ground:true,nx:0,ny:0,nz:1};break;}
    }
    if(!collision){s.x+=s.dx*remaining;s.y+=s.dy*remaining;s.z+=s.dz*remaining;break;}
    s.x+=s.dx*near;s.y+=s.dy*near;s.z+=s.dz*near;remaining-=near;
    if(collision.interceptor){
     s.dead=true;
     this.events.push({type:'intercept',x:s.x,y:s.y,z:s.z,player:s.player,victimPlayer:collision.interceptor.isPlayer});
    }
    else if(collision.tank){
     const target=collision.tank;
     if(target.team!==s.team){
      this.hitTank(target,s,collision.part,collision);
      if(s.he)this.blast(s,'he',target,collision);
     }else{
      this.events.push({type:'blocked',x:s.x,y:s.y,z:s.z});
     }
     s.dead=true;
    }
    else{
     if(collision.o){
      const objDmg=s.he?Math.round(s.damage*(s.coverMult||2.4)):s.damage;
      const holeR=s.auto?12:s.he?27:null;
      this.damageObject(collision.o,objDmg,s,false,s.player,s.team,holeR);
     }
     if(collision.plant)this.crushPlant(collision.plant);
     this.blast(s,collision.ground?'ground':collision.plant?collision.plant.kind:collision.o.kind,null,collision);
     s.dead=true;
    }
   }
   if(s.life<=0)s.dead=true;
  }
  updateEnemy(e,dt) {
   const drill=this.mode==='practice';
   if(drill&&(!this.practiceFire||e!==this.enemies[0]))return;
   const opponents=this.tanks.filter(t=>t.team!==e.team&&t.hp>0);
   if (!opponents.length) {this.advanceLock(e,null,0);e.windup=0;e.turretRate=0;e.autoBurstLeft=0;return;}
   e.targetTimer=(e.targetTimer||0)-dt;
   e.autoBurstCd=Math.max(0,(e.autoBurstCd||0)-dt);
   let target=opponents.find(t=>t.id===e.targetId);
   if (!target||e.targetTimer<=0) {
    const point=this.district?.point;
    const rank=t=>dist(e,t)+(t.slot===e.slot?0:130)+(t.spawnShield>0?300:0)-(point&&dist(t,point)<=point.radius?160:0);
    target=opponents.reduce((a,b)=>rank(a)<rank(b)?a:b);
    e.targetId=target.id;e.targetTimer=.9;
   }
   const d=dist(e,target);
   const atgmSlot=weaponSlotByAmmo(e,'atgm'), autoSlot=weaponSlotByAmmo(e,'auto'), heSlot=weaponSlotByAmmo(e,'he'), apSlot=weaponSlotByAmmo(e,'ap');
   const guided=atgmSlot>0&&(drill||e.ifv||e.slot===2)&&d>(drill?95:290)&&d<920&&this.time>=e.nextGuided;
   const primarySlot=guided?atgmSlot:(apSlot||autoSlot||1);
   const activeSpec=weaponSpecOf(e,primarySlot);
   const shotSpeed=guided?activeSpec.speed:(activeSpec.ammo==='auto'?activeSpec.speed:COMBAT.aiShellSpeed);
   const lead=guided||drill?0:Math.min(.65,d/shotSpeed)*.55;
   const aimX=target.x+(target.vx||0)*lead,aimY=target.y+(target.vy||0)*lead;
   const angle=Math.atan2(aimY-e.y,aimX-e.x);
   this.selectWeapon(primarySlot,e);
   if(this.district?.coverBreach(e)&&e.smoke>0&&e.smokeCd<=0)this.useSmoke(e);
   const sight=d<(guided?940:900)&&this.clearSight(e,target);
   e.cd=Math.max(0,e.cd-dt);e.pathTimer-=dt;
   const prevTurret=e.turret;
   e.turret=turn(e.turret,angle,dt*1.5);
   e.turretRate=dt>0?angleDelta(prevTurret,e.turret)/dt:0;
   const aligned=Math.abs(angleDelta(e.turret,angle))<.12;
   this.advanceLock(e,guided&&sight&&aligned?target:null,dt);
   e.elevation=aimElevation(e,{x:aimX,y:aimY,z:(lead?this.heightAt(aimX,aimY):target.z)+18},shotSpeed);
   if (e.slot===1&&e.smoke>0&&e.smokeCd<=0&&this.threatFor(e)) this.useSmoke(e);
   if (e.slot===4&&e.defenseCd<=0&&this.threatFor(e)==='incoming') this.useDefense(e);
   if (e.slot===3&&e.hp<e.maxHp*.55&&e.repairCd<=0&&this.time-e.lastDamageAt>1.5) this.useRepair(e);
   // Autocannon burst AI: V-04 IFV fires disciplined 3-4 rd 30mm bursts & M-03 Scout fires occasional 3-rd 20mm bursts at <260u
   if (!drill&&autoSlot>0&&!guided) {
    const autoRange=e.ifv?520:260, minBurst=3;
    const autoSpec=weaponSpecOf(e,autoSlot);
    if (e.autoBurstLeft>0) {
     if (!sight||d>autoRange+45||e.autoReloadLeft>0||e.autoAmmo<=0) {e.autoBurstLeft=0;e.autoBurstCd=e.ifv?1.6:5.5;}
     else if (Math.abs(angleDelta(e.turret,angle))<.16&&e.autoCd<=0) {
      e.elevation=aimElevation(e,{x:aimX,y:aimY,z:(lead?this.heightAt(aimX,aimY):target.z)+18},autoSpec.speed);
      const line=this.ray({x:e.x,y:e.y,z:e.z+29},{x:Math.cos(e.turret)*Math.cos(e.elevation),y:Math.sin(e.turret)*Math.cos(e.elevation),z:Math.sin(e.elevation)},d+40,true,e);
      if (line.hit?.tank?.team===e.team) {e.autoBurstLeft=0;e.autoBurstCd=1.4;}
      else if (this.fire(e,autoSlot)) {e.autoBurstLeft--;if(e.autoBurstLeft<=0)e.autoBurstCd=e.ifv?(1.5+this.rng()*.45):(6.5+this.rng()*3.5);}
     }
    } else if (sight&&aligned&&d<autoRange&&e.autoBurstCd<=0&&e.autoReloadLeft<=0&&e.autoAmmo>=minBurst&&e.windup<=0&&(e.ifv||e.cd>.65)) {
     e.autoBurstLeft=e.ifv?(3+(this.rng()<.5?1:0)):3;
     if (!e.ifv) e.cd=Math.max(e.cd,1.65);
    }
   }
   const isAutoPrimary=activeSpec.ammo==='auto';
   const ready=sight&&aligned&&(!guided||e.lockTime>=COMBAT.aiLockTime);
   if (!isAutoPrimary) {
    if (e.windup>0) {
     if (!ready) e.windup=0;
     else if ((e.windup-=dt)<=0) {
      e.windup=0;
      const line=this.ray({x:e.x,y:e.y,z:e.z+29},{x:Math.cos(e.turret)*Math.cos(e.elevation),y:Math.sin(e.turret)*Math.cos(e.elevation),z:Math.sin(e.elevation)},d+60,true,e);
      if (line.hit?.tank?.team===e.team) e.cd=.6;
      else {e.turret+=(this.rng()-.5)*.012;this.fire(e,primarySlot);}
     }
    } else if (ready&&d<(guided?920:760)&&e.cd<=0) e.windup=guided?.2:.65;
   }
   if (!sight&&d<950&&aligned&&((heSlot||apSlot)?e.cd<=0:e.autoCd<=0&&e.autoAmmo>0&&e.autoReloadLeft<=0)) {
    const origin={x:e.x,y:e.y,z:e.z+29},delta={x:target.x-e.x,y:target.y-e.y,z:target.z+18-origin.z};
    const length=Math.hypot(delta.x,delta.y,delta.z);
    const dir={x:delta.x/length,y:delta.y/length,z:delta.z/length};
    const hit=this.ray(origin,dir,length,false);
    if (hit.hit?.object&&hit.hit.object.kind!=='steel' && hit.hit.object.kind!=='breachWall') {
     const line=this.ray(origin,dir,hit.distance,true,e);
     if (line.hit?.tank?.team!==e.team) {
      const breachSlot=heSlot||apSlot||autoSlot||1;
      const breachSpec=weaponSpecOf(e,breachSlot);
      e.elevation=aimElevation(e,hit,breachSpec.ammo==='he'?breachSpec.speed:breachSpec.ammo==='auto'?breachSpec.speed:COMBAT.aiShellSpeed);
      this.fire(e,breachSlot);
     }
    }
   }
   if(drill)return;
   const post=this.district?.destination(e);
   let dx=0,dy=0,trafficSpeed=1;
   if(e.windup<=0||(post&&(e.route.length>1||dist(e,this.district.point)>this.district.point.radius+36))){
    if(post&&dist(e,post)>22){
     if(e.pathTimer<=0){e.path=this.findPath(e,post);e.pathTimer=1.1+this.rng()*.45;}
     while(e.path.length&&dist(e,e.path[0])<23)e.path.shift();
     const next=this.district.traffic(e,e.path[0]||post);
     dx=next.x-e.x;dy=next.y-e.y;trafficSpeed=next.speed;
    } else if(!post){
     if(d>(e.ifv?310:440)||!sight){
      if(e.pathTimer<=0){
       const lateral=(e.slot-2.5)*70,goal={x:target.x-Math.cos(angle)*280-Math.sin(angle)*lateral,y:target.y-Math.sin(angle)*280+Math.cos(angle)*lateral};
       e.path=this.findPath(e,this.free(goal.x,goal.y,45)?goal:target);e.pathTimer=1.7+this.rng()*.6;
      }
      while(e.path.length&&dist(e,e.path[0])<34)e.path.shift();
      const next=e.path[0]||target;
      dx=next.x-e.x;dy=next.y-e.y;
     }else{
      const bearing=angle+(d<230?Math.PI:Math.PI*.5*e.side);
      dx=Math.cos(bearing);dy=Math.sin(bearing);
     }
    }
   }
   // Friendly AI teammates respect player space near spawn & in narrow lanes instead of ramming/boxing the player
   if(e.team===this.player.team&&this.player.hp>0&&!e.isPlayer){
    const p=this.player,px=p.x-e.x,py=p.y-e.y,pd=Math.hypot(px,py);
    const dLen=Math.hypot(dx,dy);
    if(pd>1&&pd<112&&(dLen>0||pd<74)){
     const ux=px/pd,uy=py/pd,inward=dLen>0?(dx*ux+dy*uy):0;
     if(pd<76||(dLen>0&&inward>dLen*.35)){
      if(inward>0){dx-=ux*inward;dy-=uy*inward;}
      const lx=-uy,ly=ux,sideSign=e.side||(e.slot%2?1:-1);
      const prefOk=this.canOccupy(e,e.x+lx*sideSign*32,e.y+ly*sideSign*32,e.angle);
      const altOk=this.canOccupy(e,e.x-lx*sideSign*32,e.y-ly*sideSign*32,e.angle);
      const dir=prefOk?sideSign:altOk?-sideSign:sideSign;
      const scale=Math.max(48,dLen);
      const pushOut=pd<72?((72-pd)/72)*scale*.85:0;
      dx+=-ux*pushOut+lx*dir*scale*.75;
      dy+=-uy*pushOut+ly*dir*scale*.75;
      if(pd<66)trafficSpeed=Math.min(trafficSpeed,.5);
     }
    }
   }
   e.surface=this.surfaceAt(e.x,e.y);
   const onIce=e.surface==='ice',inWater=e.surface==='water';
   const surfSpeed=onIce?1.08:inWater?.68:1;
   const mobility=e.trackDamageLeft>0?.55:1;
   if((e.unstuckTimer||0)>0){
    e.unstuckTimer=Math.max(0,e.unstuckTimer-dt);
    const side=e.unstuckSide||e.side||1;
    this.rotate(e,side*dt*1.75*mobility);
    const ca=Math.cos(e.angle),sa=Math.sin(e.angle),lx=-sa,ly=ca;
    const ux=(-ca*36+lx*side*28)*mobility,uy=(-sa*36+ly*side*28)*mobility;
    const wgt=Math.min(1,dt*6);
    e.vx+=(ux-e.vx)*wgt;e.vy+=(uy-e.vy)*wgt;
    e.speed=Math.hypot(e.vx,e.vy);
    this.move(e,e.vx*dt,e.vy*dt);
    return;
   }
   const distance=Math.hypot(dx,dy),speed=tankSpec(e).aiSpeed*mobility*surfSpeed;
   let driving=false,rotated=true;
   if(distance>0){
    const desired=Math.atan2(dy,dx);
    const delta=angleDelta(e.angle,desired);
    const rotRate=1.5*mobility*(inWater?.85:1);
    rotated=Math.abs(delta)<.02||this.rotate(e,clamp(delta,-dt*rotRate,dt*rotRate));
    const facing=Math.cos(angleDelta(e.angle,desired));
    if(post){
     const throttle=facing>.67?trafficSpeed*clamp(distance/62,.34,1)*facing:0;
     dx=Math.cos(e.angle)*speed*throttle;dy=Math.sin(e.angle)*speed*throttle;
     driving=throttle>.18||(!rotated&&Math.abs(delta)>.25);
    }else{
     const throttle=speed*(.4+.6*Math.max(.1,facing))/distance;
     dx*=throttle;dy*=throttle;driving=true;
    }
   }
   const weight=Math.min(1,dt*(onIce?1.6:inWater?4.2:3));
   e.vx+=(dx-e.vx)*weight;e.vy+=(dy-e.vy)*weight;
   e.speed=Math.hypot(e.vx,e.vy);
   const moved=this.move(e,e.vx*dt,e.vy*dt);
   e.stuckTime=driving&&moved<dt*4?(e.stuckTime||0)+dt:0;
   if(e.stuckTime>.45){
    const ca=Math.cos(e.angle),sa=Math.sin(e.angle),lx=-sa,ly=ca;
    let escapeSide=0,nearDist=90,nearTank=null;
    for(const other of this.tanks){
     if(other===e||other.hp<=0)continue;
     const od=dist(e,other);
     if(od<nearDist){nearDist=od;nearTank=other;}
    }
    if(nearTank){
     const lat=(nearTank.x-e.x)*lx+(nearTank.y-e.y)*ly;
     escapeSide=lat>=0?-1:1;
    }else{
     const leftOpen=this.canOccupy(e,e.x+lx*24,e.y+ly*24,e.angle);
     const rightOpen=this.canOccupy(e,e.x-lx*24,e.y-ly*24,e.angle);
     escapeSide=leftOpen!==rightOpen?(leftOpen?1:-1):(e.side||1);
    }
    e.unstuckSide=escapeSide;
    e.unstuckTimer=.55;
    e.stuckTime=0;e.pathTimer=0;e.pullout=null;e.side=escapeSide||-e.side;
    this.rotate(e,escapeSide*dt*1.75*mobility);
    this.move(e,(-ca*36+lx*escapeSide*28)*mobility*dt,(-sa*36+ly*escapeSide*28)*mobility*dt);
   }
  }
  step(dt,input={}) {
   if (this.state!=='playing') return;
   dt=clamp(dt,0,.04);this.time+=dt;
   const p=this.player;
   p.cd=Math.max(0,p.cd-dt);
   if (p.hp>0) {
    p.surface=this.surfaceAt(p.x,p.y);
    const onIce=p.surface==='ice',inWater=p.surface==='water';
    const surfSpeed=onIce?1.08:inWater?.68:1;
    const spec=tankSpec(p),wSpec=weaponSpecOf(p),mobility=p.trackDamageLeft>0?.55:1;
    const throttle=clamp(input.throttle||0,-1,1),steer=clamp(input.steer||0,-1,1);
    const maxFwd=spec.maxFwd*mobility*surfSpeed,maxRev=spec.maxRev*mobility*surfSpeed;
    const turnRate=(spec.turnBase+Math.min(1,Math.abs(p.speed)/100)*spec.turnSpeedBonus)*mobility*(inWater?.84:onIce?1.06:1);
    this.rotate(p,steer*dt*turnRate*(p.speed< -3?-1:1));
    const targetSpeed=throttle>0?throttle*maxFwd:throttle*maxRev;
    const accelRate=onIce
     ?(throttle?(throttle*p.speed<-5?spec.accel*.55:spec.accel*.88):.72)
     :inWater?(throttle?Math.max(spec.accel,3.4):4.2)
     :(throttle?spec.accel:2.6);
    p.speed+=(targetSpeed-p.speed)*Math.min(1,dt*accelRate);
    const targetVx=Math.cos(p.angle)*p.speed,targetVy=Math.sin(p.angle)*p.speed;
    if(onIce){
     const grip=Math.min(1,dt*2.4);
     p.vx+=(targetVx-p.vx)*grip;p.vy+=(targetVy-p.vy)*grip;
    }else{
     p.vx=targetVx;p.vy=targetVy;
    }
    this.move(p,p.vx*dt,p.vy*dt);
    if (input.smoke) this.useSmoke();
    const candidate=wSpec.ammo==='atgm'?this.aimedEnemy(p,input.aim):null;
    const aim=candidate?{x:candidate.x,y:candidate.y,z:candidate.z+20}:input.aim;
    let aligned=false;
    if (aim&&Number.isFinite(aim.x+aim.y+aim.z)) {
     const distance=dist(p,aim),prevTurret=p.turret;
     const angle=distance<45&&Number.isFinite(aim.bearing)?aim.bearing:Math.atan2(aim.y-p.y,aim.x-p.x);
     p.turret=turn(p.turret,angle,dt*spec.turretTurn);
     p.turretRate=dt>0?angleDelta(prevTurret,p.turret)/dt:0;
     p.aimError=Math.abs(angleDelta(p.turret,angle));
     aligned=p.aimError<.18;
     p.elevation=clamp(aimElevation(p,aim,wSpec.speed),-.3,.38);
    } else {
     p.turretRate=0;
    }
    this.advanceLock(p,aligned?candidate:null,dt);
    const maxErr=wSpec.ammo==='auto'?.14:.037;
    if(input.fire&&(!aim||p.aimError<maxErr))this.fire(p);
   } else {
    p.turretRate=0;
   }
   this.streamTimer-=dt;if(this.streamTimer<=0||Math.floor(p.x/CHUNK)!==this.chunkX||Math.floor(p.y/CHUNK)!==this.chunkY){this.ensureWorld();this.streamTimer=.6;}
   for(const e of[...this.allies,...this.enemies])if(e.hp>0)this.updateEnemy(e,dt);
   const alive=this.tanks.filter(t=>t.hp>0);for(const t of alive){this.tickSystems(t,dt);t.recoil=Math.max(0,t.recoil-dt*3.1);t.hitFlash=Math.max(0,t.hitFlash-dt);t.spawnShield=Math.max(0,t.spawnShield-dt);}
   for(let i=0;i<alive.length;i++)for(let j=i+1;j<alive.length;j++){
    const a=alive[i],b=alive[j],push=tankPush(a,b);
    if(!push)continue;
    if(a.isPlayer&&b.team===a.team){this.move(b,push.x*1.6,push.y*1.6);this.move(a,-push.x*.4,-push.y*.4);}
    else if(b.isPlayer&&a.team===b.team){this.move(a,-push.x*1.6,-push.y*1.6);this.move(b,push.x*.4,push.y*.4);}
    else{this.move(a,-push.x,-push.y);this.move(b,push.x,push.y);}
   }
   for(const s of this.shells){if(this.state!=='playing')break;this.updateShell(s,dt);}this.shells=this.shells.filter(s=>!s.dead);this.allies=this.allies.filter(e=>e.hp>0);this.enemies=this.enemies.filter(e=>e.hp>0);for(const s of this.smokes){s.life-=dt;s.radius=smokeRadius(Math.max(0,s.life));}this.smokes=this.smokes.filter(s=>s.life>0);
   for(const item of this.pickups){item.life-=dt;if(p.hp>0&&dist(item,p)<35){p.hp=Math.min(p.maxHp,p.hp+35);p.smoke=Math.min(p.maxSmoke||4,p.smoke+1);item.life=0;this.events.push({type:'repair',x:p.x,y:p.y,z:p.z});}}this.pickups=this.pickups.filter(i=>i.life>0);
   if(this.state!=='playing')return;
   if(this.district){this.district.checkControl(dt);if(this.state!=='playing')return;}
   if(this.mode==='practice'){
    if(this.player.hp<=0){
     this.practiceRespawnTimer=Math.max(0,(this.practiceRespawnTimer||0)-dt);
     if(this.practiceRespawnTimer<=0){
      const canHere=this.canOccupy(this.player,this.player.x,this.player.y)&&!this.enemies.some(e=>e.hp>0&&dist(e,this.player)<120);
      const pos=canHere?{x:this.player.x,y:this.player.y}:this.free(0,0,40)?{x:0,y:0}:(this.findSpawn(0,0)||{x:0,y:0});
      const fresh=this.makeTank(pos.x,pos.y,0,this.playerChassis,0);
      fresh.angle=fresh.turret=this.player.angle||0;
      fresh.spawnShield=2.5;
      this.player=fresh;
      this.events.push({type:'practiceRespawn',x:fresh.x,y:fresh.y,z:fresh.z,player:true});
     }
    }
    this.enemies=this.enemies.filter(e=>{if(dist(e,this.player)<1900)return true;this.respawns.push({timer:0});return false;});
    for(const r of this.respawns){r.timer-=dt;if(r.timer>0)continue;r.timer=.8;for(let i=0;i<10;i++){const pos=this.findSpawn(this.player.turret+Math.PI+(this.rng()-.5)*2.4,650+this.rng()*300);if(!pos)continue;const t=this.makeTank(pos.x,pos.y,1);if(!this.safeSpawn(t))continue;t.angle=t.turret=Math.atan2(this.player.y-t.y,this.player.x-t.x);this.enemies.push(t);r.done=true;this.events.push({type:'spawn',x:t.x,y:t.y,z:t.z,id:t.id,initial:false});break;}}
    this.respawns=this.respawns.filter(r=>!r.done);
   }
   else for(const r of this.roster)if(!r.tank||r.tank.hp<=0){r.timer-=dt;if(r.timer<=0)this.respawnSlot(r);}
  }
 }

 root.IronSands={World,COMBAT,WEAPONS,CHASSIS,BIOMES,defensePhase,armorZone,CHUNK,CELL,TAU,clamp,turn,angleDelta,random,hash,noise,heightAt,roadDistance,circleRect,rayBox3,raySphere,aimElevation,tankPush};
})(globalThis);
