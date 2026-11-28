/* Software voxel-space terrain + depth-tested voxel splats. Canvas 2D only. */
(function(root){
 'use strict';
 const {clamp,hash,noise,heightAt,roadDistance,Models,angleDelta,TankGeometry,COMBAT,defensePhase}=IronSands;
 const pack=(r,g,b)=>(255<<24)|(Math.max(0,Math.min(255,b))<<16)|(Math.max(0,Math.min(255,g))<<8)|Math.max(0,Math.min(255,r));
 const blend=(a,b,t)=>pack((a&255)*(1-t)+(b&255)*t,(a>>>8&255)*(1-t)+(b>>>8&255)*t,(a>>>16&255)*(1-t)+(b>>>16&255)*t);
 const hexCache=new Map(), debrisPaletteCache=new Map();
 function packColor(c){
  if(typeof c==='number')return c>>>0;
  if(typeof c==='string'){
   let v=hexCache.get(c);
   if(v===undefined){
    const s=c[0]==='#'?c.slice(1):c;
    v=s.length===6?pack(parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16)):pack(186,166,124);
    hexCache.set(c,v);
   }
   return v;
  }
  if(Array.isArray(c)&&c.length>=3)return pack(c[0],c[1],c[2]);
  return pack(186,166,124);
 }
 function debrisPalette(kind,biome,fallback,mood=''){
  const fn=IronSands.Scenery?.debrisColors;
  if(typeof fn!=='function')return fallback;
  const key=`${biome||'desert'}:${mood||''}:${kind||''}`;
  let cols=debrisPaletteCache.get(key);
  if(!cols){
   const raw=fn(kind,biome||'desert',mood||undefined);
   cols=(Array.isArray(raw)&&raw.length)?raw.map(packColor):fallback;
   debrisPaletteCache.set(key,cols);
  }
  return cols;
 }
 const renderScales=Object.freeze({clear:1,balanced:.86,smooth:.72});
 const tileKey=(tx,ty)=>(tx+32768)*65536+(ty+32768);
 const tankScale=t=>TankGeometry.scaleOf?TankGeometry.scaleOf(t):(t.heavy?TankGeometry.SCALE:t.ifv?.98:t.scout?.92:1);
 const MOOD_STYLE=Object.freeze({
  desert:Object.freeze({
   fogR:224,fogG:170,fogB:143,fogCol:pack(224,170,143),
   shadow:pack(68,53,55),plantShadow:pack(78,78,48),track:pack(85,78,57),ring:pack(222,202,153),
   dust:[pack(186,166,124),pack(208,189,145),pack(161,147,113)],
   radarBg0:'#173128bd',radarBg1:'#0d1e19d9',
   radarRoad0:'rgba(232,205,154,.19)',radarRoad1:'rgba(218,192,144,.10)',
   radarHigh:'rgba(218,162,114,.13)',radarLow:'rgba(36,84,78,.14)',
   tintR:1,tintG:1,tintB:1
  }),
  sunset:Object.freeze({
   fogR:226,fogG:136,fogB:104,fogCol:pack(226,136,104),
   shadow:pack(68,40,56),plantShadow:pack(82,46,56),track:pack(86,58,52),ring:pack(242,174,116),
   dust:[pack(198,128,92),pack(224,154,108),pack(158,92,72)],
   radarBg0:'#2a1d22c4',radarBg1:'#170f14de',
   radarRoad0:'rgba(244,186,132,.23)',radarRoad1:'rgba(218,154,108,.12)',
   radarHigh:'rgba(245,148,88,.22)',radarLow:'rgba(68,46,84,.24)',
   tintR:1.06,tintG:.94,tintB:.87
  }),
  blizzard:Object.freeze({
   fogR:186,fogG:204,fogB:220,fogCol:pack(186,204,220),
   shadow:pack(64,86,126),plantShadow:pack(84,108,144),track:pack(112,132,158),ring:pack(220,236,252),
   dust:[pack(226,238,250),pack(242,248,255),pack(184,206,228)],
   radarBg0:'#122638c4',radarBg1:'#091724e0',
   radarRoad0:'rgba(182,216,242,.22)',radarRoad1:'rgba(160,198,226,.12)',
   radarHigh:'rgba(226,238,250,.18)',radarLow:'rgba(56,112,158,.20)',
   tintR:.94,tintG:.99,tintB:1.05
  }),
  snow:Object.freeze({
   fogR:198,fogG:215,fogB:230,fogCol:pack(198,215,230),
   shadow:pack(78,98,132),plantShadow:pack(96,118,150),track:pack(118,136,158),ring:pack(224,236,248),
   dust:[pack(222,233,245),pack(238,246,253),pack(186,204,224)],
   radarBg0:'#142938c2',radarBg1:'#0b1a26de',
   radarRoad0:'rgba(182,216,242,.22)',radarRoad1:'rgba(160,198,226,.12)',
   radarHigh:'rgba(226,238,250,.14)',radarLow:'rgba(56,96,136,.16)',
   tintR:.96,tintG:1.0,tintB:1.04
  }),
  morning:Object.freeze({
   fogR:188,fogG:214,fogB:208,fogCol:pack(188,214,208),
   shadow:pack(42,62,44),plantShadow:pack(48,72,44),track:pack(82,70,48),ring:pack(208,200,156),
   dust:[pack(144,132,98),pack(124,144,88),pack(168,152,114)],
   radarBg0:'#143023bf',radarBg1:'#0b1e16dc',
   radarRoad0:'rgba(218,192,142,.24)',radarRoad1:'rgba(190,166,122,.13)',
   radarHigh:'rgba(164,206,120,.15)',radarLow:'rgba(34,88,72,.17)',
   tintR:1.03,tintG:1.02,tintB:.96
  }),
  woodland:Object.freeze({
   fogR:174,fogG:203,fogB:208,fogCol:pack(174,203,208),
   shadow:pack(42,58,40),plantShadow:pack(46,68,42),track:pack(78,66,46),ring:pack(194,186,148),
   dust:[pack(134,122,92),pack(116,134,84),pack(158,142,108)],
   radarBg0:'#152e21bd',radarBg1:'#0c1d14db',
   radarRoad0:'rgba(210,182,134,.22)',radarRoad1:'rgba(186,160,118,.12)',
   radarHigh:'rgba(154,196,116,.13)',radarLow:'rgba(34,76,56,.15)',
   tintR:1,tintG:1,tintB:1
  })
 });
 const WEATHER_FLAKES=Array.from({length:60},(_,i)=>Object.freeze({
  u:hash(i*17+3,11),v:hash(i*29+7,23),speed:.24+hash(i*13+5,31)*.34,
  drift:(hash(i*37+1,41)-.32)*.26,size:1.3+hash(i*43+9,53)*2.0,
  phase:hash(i*59+2,61)*Math.PI*2,alpha:.44+hash(i*67+4,71)*.46
 }));
 const MAX_PARTICLES=420;
 class Renderer{
  constructor(canvas,radar,world){
   this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});
   this.radar=radar;this.rc=radar.getContext('2d');this.world=world;
   this.lookYaw=0;this.lookPitch=-.145;this.ads=0;this.adsTarget=false;
   this.camera={x:-210,y:0,z:world.player.z+94,yaw:0,pitch:-.145};
   this.time=0;this.frame=0;this.kick=0;this.kickV=0;this.shake=0;
   this.fovKick=0;this.fovKickV=0;this.camJoltX=0;this.camJoltY=0;this.camJoltVX=0;this.camJoltVY=0;
   this.shakeEnabled=!matchMedia('(prefers-reduced-motion: reduce)').matches;
   this.flash=0;this.damageFlash=0;this.hitMarker=0;this.hitMarkerMax=.35;this.hitKind='';this.hitTier='normal';this.hitStop=0;
   this.particles=[];this.muzzles=[];this.remains=[];this.rings=[];this.wrecks=[];this.flyingTurrets=[];
   this.tracks=[];this.labels=[];this.radarPings=[];
   this.tiles=new Map();this.models=new Map();
   this.horizon=new IronSands.Landscape.Horizon();
   this.tanks=[
    Models.tank(false),
    Models.tank(true),
    Models.tank(true,true),
    Models.tank(false,false,true),
    Models.tank(false,true,true),
    Models.tank(false,true,false),
    Models.tank(false,false,false,true),
    Models.tank(false,false,true,true),
    Models.tank(true,false,false,true),
    Models.tank(false,false,false,false,true),
    Models.tank(false,false,true,false,true),
    Models.tank(true,false,false,false,true)
   ];
   this.plants={
    cactus:Models.plant('cactus'),grass:Models.plant('grass'),agave:Models.plant('agave'),
    pineSnow:Models.plant('pineSnow'),snowBush:Models.plant('snowBush'),
    oak:Models.plant('oak'),pine:Models.plant('pine'),bush:Models.plant('bush')
   };
   this.lastTile=null;this.lastTX=NaN;this.lastTY=NaN;
   this.lastBiome=world.biome||'desert';this.lastMood=this.currentMood();
   this.lastSeed=world.seed;this.lastMode=world.mode;this.lastDistrictMap=world.districtMap||null;
   this.hadTerrainDamage=false;
   this.pausedRendered=false;this._lockBox=null;
   this.resize();
  }
  currentMood(){return this.world?.mood||this.world?.district?.mood||this.world?.biome||'desert';}
  biomeStyle(){return MOOD_STYLE[this.currentMood()]||MOOD_STYLE[this.world?.biome||'desert']||MOOD_STYLE.desert;}
  resize(){
   const r=this.canvas.getBoundingClientRect();
   const rawW=Number.isFinite(r.width)&&r.width>0?r.width:(this.canvas.clientWidth||root.innerWidth||1280);
   const rawH=Number.isFinite(r.height)&&r.height>0?r.height:(this.canvas.clientHeight||root.innerHeight||720);
   const cw=Math.max(1,rawW), ch=Math.max(1,rawH);
   this.cssWidth=cw;this.cssHeight=ch;
   const base=cw/(cw<600?1:1.25), scale=renderScales[this.quality]??1;
   this.width=Math.max(1,Math.round(Math.min(1280,base)*scale));
   this.pixel=Math.max(1e-4,cw/this.width);
   const computedH=Math.round(ch/this.pixel);
   this.height=Number.isFinite(computedH)&&computedH>0?computedH:Math.max(1,Math.round(this.width*9/16));
   this.canvas.width=this.width;this.canvas.height=this.height;
   this.ctx.imageSmoothingEnabled=false;
   this.image=this.ctx.createImageData(this.width,this.height);
   this.pixels=new Uint32Array(this.image.data.buffer);
   this.depth=new Float32Array(this.width*this.height);
   this.baseF=this.width/(2*Math.tan(70*Math.PI/360));
   this.f=this.baseF*(1+(this.ads||0)*.9);
   this.smokeCanvas??=document.createElement('canvas');
   const sw=Math.max(1,Math.ceil(this.width/6)), sh=Math.max(1,Math.ceil(this.height/6));
   this.smokeCanvas.width=sw;this.smokeCanvas.height=sh;
   this.smokeContext=this.smokeCanvas.getContext('2d');
   this.smokeImage=this.smokeContext.createImageData(sw,sh);
   this.smokeCoarseCanvas??=document.createElement('canvas');
   const cwS=Math.max(1,Math.ceil(this.width/8)), chS=Math.max(1,Math.ceil(this.height/8));
   this.smokeCoarseCanvas.width=cwS;this.smokeCoarseCanvas.height=chS;
   this.smokeCoarseContext=this.smokeCoarseCanvas.getContext('2d');
   this.smokeCoarseImage=this.smokeCoarseContext.createImageData(cwS,chS);
   this.pausedRendered=false;
  }
  setQuality(quality) {
   const selected=Object.hasOwn(renderScales,quality)?quality:'clear';
   if(selected===this.quality)return;
   this.quality=selected;this.resize();
  }
  reset(){
   const w=this.world, biome=w.biome||'desert', mood=this.currentMood();
   const sameIntactMap=!this.hadTerrainDamage&&(!w.craters||w.craters.length===0)&&
    w.seed===this.lastSeed&&w.mode===this.lastMode&&(w.districtMap||null)===this.lastDistrictMap&&
    biome===this.lastBiome&&mood===this.lastMood;
   this.aimPoint=null;this.lookYaw=w.player.angle;this.lookPitch=-.145;this.ads=0;this.adsTarget=false;
   if(!sameIntactMap){this.tiles.clear();this.models.clear();}
   this.shadowSources=null;this.shadowChunks=null;
   this.lastTX=this.lastTY=NaN;this.lastTile=null;this.ringPoint=null;this.pausedRendered=false;this._lockBox=null;
   this.lastBiome=biome;this.lastMood=mood;this.lastSeed=w.seed;this.lastMode=w.mode;this.lastDistrictMap=w.districtMap||null;
   this.hadTerrainDamage=false;
   this.particles=[];this.muzzles=[];this.remains=[];this.rings=[];this.wrecks=[];this.flyingTurrets=[];this.tracks=[];this.labels=[];this.radarPings=[];
   this.kick=this.kickV=this.shake=this.flash=this.damageFlash=this.hitStop=0;
   this.fovKick=this.fovKickV=this.camJoltX=this.camJoltY=this.camJoltVX=this.camJoltVY=0;
   this.hitMarker=0;this.hitMarkerMax=.35;this.hitKind='';this.hitTier='normal';this.damageCue=0;
   this.resetCamera();
  }
  resetCamera(){
   this.aimPoint=this.gunAim=null;this.damageCue=0;this.pausedRendered=false;
   this.fovKick=this.fovKickV=this.camJoltX=this.camJoltY=this.camJoltVX=this.camJoltVY=0;
   const p=this.world.player;
   this.lookYaw=p.angle;this.lookPitch=-.145;this.ads=0;this.adsTarget=false;
   this.camera={x:p.x-Math.cos(p.angle)*210,y:p.y-Math.sin(p.angle)*210,z:p.z+94,yaw:p.angle,pitch:-.145};
  }
  chaseHeight(pitch){const c=Math.cos(pitch),s=Math.sin(pitch),anchor=this.width<this.height?.075:.20,k=this.height*anchor/this.baseF;return clamp(16-210*(s-k*c)/(c+k*s),35,230);}
  lookAtPoint(target,ads=this.adsTarget){const p=this.world.player,d=Math.hypot(target.x-p.x,target.y-p.y);this.lookYaw=Math.atan2(target.y-p.y,target.x-p.x);let pitch=this.lookPitch;for(let i=0;i<8;i++)pitch=Math.atan2(target.z-p.z-(ads?33:this.chaseHeight(pitch)),d+(ads?-7:210));this.lookPitch=clamp(pitch,-.6,.3);}
  setADS(value) {
   if(this.adsTarget===value)return;
   const target=this.aimPoint||this.getAimPoint(),p=this.world.player;
   const yaw=this.lookYaw,pitch=this.lookPitch;
   const ahead=(target.x-p.x)*Math.cos(yaw)+(target.y-p.y)*Math.sin(yaw);
   this.adsTarget=value;
   // The chase camera can see the top of a close wall. Hold the bearing during the lens change.
   const blend=clamp((ahead-105)/175,0,1);
   if(blend===0)return;
   this.lookAtPoint(target,value);
   this.lookYaw=yaw+angleDelta(yaw,this.lookYaw)*blend;
   this.lookPitch=pitch+(this.lookPitch-pitch)*blend;
  }
  project(x,y,z){const cam=this.camera,dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,lateral=-dx*this.sy+dy*this.cy,forward=dx*this.cy+dy*this.sy,d=forward*this.cp+dz*this.sp;if(d<3)return null;return{x:this.width*.5+lateral*this.f/d,y:this.height*.5-(dz*this.cp-forward*this.sp)*this.f/d,d,scale:this.f/d};}
  sphereVisible(x,y,z,radius,maxDist) {
   const cam=this.camera,dx=x-cam.x,dy=y-cam.y,dz=z-cam.z;
   const lateral=-dx*this.sy+dy*this.cy,forward=dx*this.cy+dy*this.sy;
   const d=forward*this.cp+dz*this.sp;
   if(d+radius<3||d-radius>maxDist)return null;
   const vertical=dz*this.cp-forward*this.sp;
   const halfX=this.width*.5/this.f,halfY=this.height*.5/this.f,reach=Math.max(0,d);
   if(Math.abs(lateral)>halfX*reach+radius*Math.hypot(1,halfX))return null;
   if(Math.abs(vertical)>halfY*reach+radius*Math.hypot(1,halfY))return null;
   return {d,scale:this.f/Math.max(24,d-radius*.5)};
  }
  getAimPoint() {
   const c=this.camera, cp=Math.cos(c.pitch);
   const dir={x:Math.cos(c.yaw)*cp,y:Math.sin(c.yaw)*cp,z:Math.sin(c.pitch)};
   const aim=this.world.ray(c,dir,2300,true,this.world.player);
   aim.eye={x:c.x,y:c.y,z:c.z};aim.scoped=this.ads>.5;aim.bearing=c.yaw;
   return aim;
  }
  tile(tx,ty) {
   const key=tileKey(tx,ty);
   let tile=this.tiles.get(key);
   if (!tile) {tile=IronSands.Landscape.terrainTile(this.world,tx,ty,this.frame);this.tiles.set(key,tile);}
   tile.last=this.frame;
   return tile;
  }
  invalidateTerrain(x1,y1,x2,y2) {
   let deleted=false;
   for(let y=Math.floor(y1/256);y<=Math.floor(y2/256);y++)
    for(let x=Math.floor(x1/256);x<=Math.floor(x2/256);x++)
     if(this.tiles.delete(tileKey(x,y)))deleted=true;
   if(deleted){this.lastTX=this.lastTY=NaN;this.lastTile=null;}
  }
  syncShadows() {
   const w=this.world;
   if(this.shadowSources===w.obstacles)return;
   this.shadowSources=w.obstacles;
   if(!w.chunks)return;
   const chunks=new Set(w.chunks.keys()), old=this.shadowChunks, size=IronSands.CHUNK;
   this.shadowChunks=chunks;
   if(!old)return;
   const cam=this.camera, maxDistSq=1550*1550;
   const chunkReach=1550+size*1.2;
   let deleted=false;
   const invalidate=key=>{
    const sep=key.indexOf(':');
    const x=Number(key.slice(0,sep)), y=Number(key.slice(sep+1));
    const midX=(x+.5)*size-cam.x, midY=(y+.5)*size-cam.y;
    if(Math.abs(midX)>chunkReach||Math.abs(midY)>chunkReach)return;
    const x1=x*size-70, y1=y*size-70, x2=(x+1)*size+165, y2=(y+1)*size+145;
    const tx1=Math.floor(x1/256), tx2=Math.floor(x2/256);
    const ty1=Math.floor(y1/256), ty2=Math.floor(y2/256);
    for(let ty=ty1;ty<=ty2;ty++){
     const dy=(ty+.5)*256-cam.y;
     for(let tx=tx1;tx<=tx2;tx++){
      const dx=(tx+.5)*256-cam.x;
      if(dx*dx+dy*dy>maxDistSq)continue;
      if(this.tiles.delete(tileKey(tx,ty)))deleted=true;
     }
    }
   };
   for(const key of chunks)if(!old.has(key))invalidate(key);
   for(const key of old)if(!chunks.has(key))invalidate(key);
   if(deleted){this.lastTX=this.lastTY=NaN;this.lastTile=null;}
  }
  terrain(x,y) {
   const tx=Math.floor(x*.00390625), ty=Math.floor(y*.00390625);
   let tile=this.lastTile;
   if(tx!==this.lastTX||ty!==this.lastTY){
    tile=this.tile(tx,ty);
    this.lastTile=tile;this.lastTX=tx;this.lastTY=ty;
   }
   const u=(x-tx*256)*.125, v=(y-ty*256)*.125;
   const ix=u>=31?31:u|0, iy=v>=31?31:v|0, i=iy*33+ix, fx=u-ix, fy=v-iy;
   const samples=tile.heights, top=samples[i]+(samples[i+1]-samples[i])*fx;
   const bottom=samples[i+33]+(samples[i+34]-samples[i+33])*fx;
   this.sampleIndex=i;this.sampleX=fx;this.sampleY=fy;
   return top+(bottom-top)*fy;
  }
  sampledColor() {
   const colors=this.lastTile.colors,i=this.sampleIndex,fx=this.sampleX,fy=this.sampleY;
   const a=(1-fx)*(1-fy),b=fx*(1-fy),c=(1-fx)*fy,d=fx*fy;
   const p=colors[i],q=colors[i+1],r=colors[i+33],s=colors[i+34];
   return pack((p&255)*a+(q&255)*b+(r&255)*c+(s&255)*d,
               (p>>>8&255)*a+(q>>>8&255)*b+(r>>>8&255)*c+(s>>>8&255)*d,
               (p>>>16&255)*a+(q>>>16&255)*b+(r>>>16&255)*c+(s>>>16&255)*d);
  }
  sky(){this.horizon.paint(this);}
  ground() {
   const {width:w,height:h,camera:cam,f,pixels,depth:depthBuffer,cy,sy,cp,sp}=this;
   const style=this.biomeStyle(),fogR=style.fogR,fogG=style.fogG,fogB=style.fogB;
   const camX=cam.x,camY=cam.y,camZ=cam.z,halfH=h*.5,invF=1/f;
   const startingHeight=this.terrain(camX,camY);
   let ltx=this.lastTX,lty=this.lastTY,lTile=this.lastTile;
   let lHeights=lTile.heights,lColors=lTile.colors;
   for(let x=0;x<w;x+=2){
    const lateral=(x+.5-w*.5)*invF,sideX=-sy*lateral,sideY=cy*lateral;
    const paired=x+1<w;
    let ceiling=h,z=startingHeight;
    for(let d=6;d<2600&&ceiling>0;d+=2.2+d*.027){
     const baseX=camX+cy*d,baseY=camY+sy*d;
     // Consecutive terrain samples supply a depth estimate. Refine it on steep changes such as crater edges.
     const estimate=d*cp+(z-camZ)*sp;
     let wx=baseX+sideX*estimate,wy=baseY+sideY*estimate;
     let tx=Math.floor(wx*.00390625),ty=Math.floor(wy*.00390625);
     if(tx!==ltx||ty!==lty){lTile=this.tile(tx,ty);ltx=tx;lty=ty;lHeights=lTile.heights;lColors=lTile.colors;}
     let u=(wx-tx*256)*.125,v=(wy-ty*256)*.125;
     let ix=u>=31?31:u|0,iy=v>=31?31:v|0,si=iy*33+ix,fx=u-ix,fy=v-iy;
     let topH=lHeights[si]+(lHeights[si+1]-lHeights[si])*fx;
     z=topH+(lHeights[si+33]+(lHeights[si+34]-lHeights[si+33])*fx-topH)*fy;
     let depth=d*cp+(z-camZ)*sp;
     if(Math.abs((depth-estimate)*lateral)>1.55){
      wx=baseX+sideX*depth;wy=baseY+sideY*depth;
      tx=Math.floor(wx*.00390625);ty=Math.floor(wy*.00390625);
      if(tx!==ltx||ty!==lty){lTile=this.tile(tx,ty);ltx=tx;lty=ty;lHeights=lTile.heights;lColors=lTile.colors;}
      u=(wx-tx*256)*.125;v=(wy-ty*256)*.125;
      ix=u>=31?31:u|0;iy=v>=31?31:v|0;si=iy*33+ix;fx=u-ix;fy=v-iy;
      topH=lHeights[si]+(lHeights[si+1]-lHeights[si])*fx;
      z=topH+(lHeights[si+33]+(lHeights[si+34]-lHeights[si+33])*fx-topH)*fy;
      depth=d*cp+(z-camZ)*sp;
     }
     if(depth<3)continue;
     let row=Math.floor(halfH-((z-camZ)*cp-d*sp)*f/depth);
     if(row<0)row=0;
     if(row>=ceiling)continue;
     let cr,cg,cb;
     if(d<680){
      const a=(1-fx)*(1-fy),b=fx*(1-fy),cc=(1-fx)*fy,dd=fx*fy;
      const p=lColors[si],q=lColors[si+1],rCol=lColors[si+33],sCol=lColors[si+34];
      let hn=(Math.imul((wx*.33333333)|0,374761393)+Math.imul((wy*.33333333)|0,668265263))|0;
      hn=Math.imul(hn^(hn>>>13),1274126177);
      const grain=(((hn^(hn>>>16))>>>0)*2.3283064365386963e-10-.5)*3.2;
      cr=(p&255)*a+(q&255)*b+(rCol&255)*cc+(sCol&255)*dd+grain;
      cg=(p>>>8&255)*a+(q>>>8&255)*b+(rCol>>>8&255)*cc+(sCol>>>8&255)*dd+grain;
      cb=(p>>>16&255)*a+(q>>>16&255)*b+(rCol>>>16&255)*cc+(sCol>>>16&255)*dd+grain;
     } else {
      const p=lColors[si];
      cr=p&255; cg=(p>>>8)&255; cb=(p>>>16)&255;
     }
     if(d>540){
      let fog=(d-540)/2480; if(fog>.76)fog=.76;
      const inv=1-fog;
      cr=cr*inv+fogR*fog; cg=cg*inv+fogG*fog; cb=cb*inv+fogB*fog;
     }
     if(cr<0)cr=0; else if(cr>255)cr=255;
     if(cg<0)cg=0; else if(cg>255)cg=255;
     if(cb<0)cb=0; else if(cb>255)cb=255;
     const color=0xff000000|(cb<<16)|(cg<<8)|(cr|0);
     for(let i=row*w+x,end=ceiling*w+x;i<end;i+=w){
      pixels[i]=color;depthBuffer[i]=depth;
      if(paired){pixels[i+1]=color;depthBuffer[i+1]=depth;}
     }
     ceiling=row;
    }
   }
   this.lastTX=ltx;this.lastTY=lty;this.lastTile=lTile;
  }
  splat(x,y,z,size,color,alpha=1,writeDepth=true,soft=false) {
   const cam=this.camera,dx=x-cam.x,dy=y-cam.y,dz=z-cam.z;
   const forward=dx*this.cy+dy*this.sy,d=forward*this.cp+dz*this.sp;
   if(d<3||d>2550)return;
   const {width:w,height:h,pixels,depth}=this;
   const scale=this.f/d;
   const maxRad=soft&&!writeDepth?36:60;
   let radius=size*scale*.55;
   if(radius<.6)radius=.6; else if(radius>maxRad)radius=maxRad;
   const px=w*.5+(-dx*this.sy+dy*this.cy)*scale;
   if(px+radius<0||px-radius>=w)return;
   const py=h*.5-(dz*this.cp-forward*this.sp)*scale;
   if(py+radius<0||py-radius>=h)return;
   const top=Math.max(0,Math.floor(py-radius)),bottom=Math.min(h-1,Math.ceil(py+radius));
   const wm1=w-1;
   const fog=clamp((d-650)/3100,0,.76),col=fog?blend(color,this.biomeStyle().fogCol,fog):color;
   const bias=size*.7,lim=d-bias;
   const cr=col&255,cg=(col>>>8)&255,cb=(col>>>16)&255;
   if(!soft){
    const left=Math.max(0,Math.floor(px-radius)),right=Math.min(wm1,Math.ceil(px+radius));
    if(alpha>=.99){
     for(let row=top;row<=bottom;row++){
      for(let index=row*w+left,end=row*w+right;index<=end;index++){
       if(depth[index]<lim)continue;
       pixels[index]=col;if(writeDepth)depth[index]=d;
      }
     }
    } else {
     const inv=1-alpha,ar=cr*alpha,ag=cg*alpha,ab=cb*alpha;
     for(let row=top;row<=bottom;row++){
      for(let index=row*w+left,end=row*w+right;index<=end;index++){
       if(depth[index]<lim)continue;
       const dst=pixels[index];
       pixels[index]=0xff000000|((((dst>>>16)&255)*inv+ab)|0)<<16|((((dst>>>8)&255)*inv+ag)|0)<<8|(((dst&255)*inv+ar)|0);
       if(writeDepth&&alpha>.9)depth[index]=d;
      }
     }
    }
    return;
   }
   const radiusSquared=1/(radius*radius);
   // Large diffused smoke/dust puffs step 2x2 pixels to slash soft-splat overdraw 4x in multi-tank battles.
   const coarse=!writeDepth&&radius>9;
   const step=coarse?2:1,hm1=h-1;
   for(let row=top;row<=bottom;row+=step){
    const dyR=row-py,rowStrength=1-dyR*dyR*radiusSquared;
    if(rowStrength<=0)continue;
    const xSpan=Math.sqrt(rowStrength)*radius;
    const left=Math.max(0,Math.ceil(px-xSpan)),right=Math.min(wm1,Math.floor(px+xSpan));
    if(left>right)continue;
    const rowOff=row*w,row2=coarse&&row<hm1?rowOff+w:-1;
    for(let column=left;column<=right;column+=step){
     const index=rowOff+column;
     if(depth[index]<lim)continue;
     const dxC=column-px;
     const opacity=alpha*(rowStrength-dxC*dxC*radiusSquared);
     if(opacity<=0)continue;
     const dst=pixels[index],inv=1-opacity;
     const out=opacity>=.99?col:0xff000000|((((dst>>>16)&255)*inv+cb*opacity)|0)<<16|((((dst>>>8)&255)*inv+cg*opacity)|0)<<8|(((dst&255)*inv+cr*opacity)|0);
     pixels[index]=out;
     if(coarse){
      if(column<wm1&&depth[index+1]>=lim)pixels[index+1]=out;
      if(row2>=0){
       const i2=row2+column;
       if(depth[i2]>=lim)pixels[i2]=out;
       if(column<wm1&&depth[i2+1]>=lim)pixels[i2+1]=out;
      }
     } else if(writeDepth&&opacity>.9){
      depth[index]=d;
     }
    }
   }
  }
  drawModel(model,x,y,z,angle=0,scale=1,options={}) {
   const boundRadius=(model.radius||75)*scale,centerZ=(model.centerZ??15)*scale;
   const ca=Math.cos(angle),sa=Math.sin(angle),pitch=options.pitch||0;
   const cp=Math.cos(pitch),sp=Math.sin(pitch);
   const vis=this.sphereVisible(x-sp*ca*centerZ,y-sp*sa*centerZ,z+cp*centerZ,boundRadius,1600);
   if(!vis)return;
   const {width:w,height:h,pixels,depth:depthBuffer,f,cy,sy,cp:cameraCos,sp:cameraSin,camera}=this;
   const maxCellPixels=model.plant?10.5:model.scenery?7.8:options.player?2.9:6.2;
   while(model.coarse&&model.coarse.step*scale*vis.scale<=maxCellPixels)model=model.coarse;
   const count=model.count;
   if(!count)return;
   const style=this.biomeStyle();
   const sx=options.slopeX||0,syTerrain=options.slopeY||0;
   const dx=x-camera.x,dy=y-camera.y,dz=z-camera.z,step=model.step;
   // Compose model (scale, pitch, yaw, terrain slope) -> camera (lateral, vertical, depth) into 9 scalars + origin.
   const oxX=cp*ca*scale, oyX=cp*sa*scale, ozX=sp*scale+sx*oxX+syTerrain*oyX;
   const oxY=-sa*scale,   oyY=ca*scale,    ozY=sx*oxY+syTerrain*oyY;
   const oxZ=-sp*ca*scale,oyZ=-sp*sa*scale,ozZ=cp*scale+sx*oxZ+syTerrain*oyZ;
   const fwdO=dx*cy+dy*sy,     oLat=dy*cy-dx*sy,     oDep=fwdO*cameraCos+dz*cameraSin,  oVert=dz*cameraCos-fwdO*cameraSin;
   const fwdX=oxX*cy+oyX*sy,   mLatX=oyX*cy-oxX*sy,  mDepX=fwdX*cameraCos+ozX*cameraSin, mVertX=ozX*cameraCos-fwdX*cameraSin;
   const fwdY=oxY*cy+oyY*sy,   mLatY=oyY*cy-oxY*sy,  mDepY=fwdY*cameraCos+ozY*cameraSin, mVertY=ozY*cameraCos-fwdY*cameraSin;
   const fwdZ=oxZ*cy+oyZ*sy,   mLatZ=oyZ*cy-oxZ*sy,  mDepZ=fwdZ*cameraCos+ozZ*cameraSin, mVertZ=ozZ*cameraCos-fwdZ*cameraSin;
   // Transform directional sun vector into model-local space once before the voxel loop.
   const sunLX=-.73*ca-.51*sa, sunLY=.73*sa-.51*ca;
   const size=step*scale*1.12, halfSize=size*.55, bias=size*.7;
   const fog=clamp((Math.max(0,vis.d)-650)/3100,0,.76);
   const invFog=1-fog,fogR=style.fogR*fog,fogG=style.fogG*fog,fogB=style.fogB*fog;
   const flash=Math.min(.8,(options.flash||0)*5),charred=!!options.charred;
   const invFlash=1-flash,flashR=255*flash,flashG=237*flash,flashB=184*flash;
   const midX=w*.5,midY=h*.5,scenery=!!model.scenery;
   const fastCull=vis.d>boundRadius*2.35,nearCull=!fastCull&&(scenery||Math.abs(pitch)<.05),minDepth=scenery&&this.ads<.5?18:3;
   const viewLocalX=dx*ca+dy*sa,viewLocalY=-dx*sa+dy*ca;
   const nearLimit=step*1.5;
   const simpleColor=!charred&&flash===0;
   const {px:vxArr,py:vyArr,pz:vzArr,nx:nxArr,ny:nyArr,nz:nzArr,r:rArr,g:gArr,b:bArr,sun:sunArr}=model;
   const wm1=w-1,hm1=h-1;
   for(let vi=0;vi<count;vi++){
    const vnx=nxArr[vi],vny=nyArr[vi],vnz=nzArr[vi];
    if(fastCull&&vnx*viewLocalX+vny*viewLocalY+vnz*dz>step)continue;
    const vx=vxArr[vi],vy=vyArr[vi],vz=vzArr[vi];
    if(nearCull&&(viewLocalX+vx*scale)*vnx+(viewLocalY+vy*scale)*vny+(dz+vz*scale)*vnz>nearLimit)continue;
    const depth=oDep+vx*mDepX+vy*mDepY+vz*mDepZ;
    if(depth<minDepth)continue;
    const projected=f/depth;
    let radius=halfSize*projected;
    if(radius<.6)radius=.6; else if(radius>60)radius=60;
    const px=midX+(oLat+vx*mLatX+vy*mLatY+vz*mLatZ)*projected;
    if(px+radius<0||px-radius>wm1)continue;
    const py=midY-(oVert+vx*mVertX+vy*mVertY+vz*mVertZ)*projected;
    if(py+radius<0||py-radius>hm1)continue;
    let left=(px-radius)|0; if(left<0)left=0;
    let right=((px+radius)|0)+1; if(right>wm1)right=wm1;
    let top=(py-radius)|0; if(top<0)top=0;
    let bottom=((py+radius)|0)+1; if(bottom>hm1)bottom=hm1;
    const nearest=depth-bias;
    // Fast occlusion reject for small distant voxels before lighting/fill.
    if(radius<=1.3&&depthBuffer[(py|0)*w+(px|0)]<nearest)continue;
    const tintR=style.tintR,tintG=style.tintG,tintB=style.tintB,hasTint=tintR!==1||tintG!==1||tintB!==1;
    let color;
    if(scenery){
     color=sunArr[vi];
     if(hasTint||fog>0){
      let r=(color&255)*tintR, g=((color>>>8)&255)*tintG, b=((color>>>16)&255)*tintB;
      if(r>255)r=255; if(g>255)g=255; if(b>255)b=255;
      if(fog>0){r=r*invFog+fogR; g=g*invFog+fogG; b=b*invFog+fogB;}
      color=0xff000000|((b|0)<<16)|((g|0)<<8)|(r|0);
     }
    } else {
     let key=vnx*sunLX+vny*sunLY+vnz*.56;
     if(key<0)key=0;
     const topL=vnz>0?vnz:0;
     let r=(rArr[vi]*(.67+.49*key+.10*topL)+2)*tintR;
     let g=(gArr[vi]*(.71+.37*key+.09*topL)+2)*tintG;
     let b=(bArr[vi]*(.84+.21*key+.07*topL)+9*(1-key))*tintB;
     if(r>255)r=255; if(g>255)g=255; if(b>255)b=255;
     if(!simpleColor){
      if(charred){r=r*.35+26.65;g=g*.35+28.6;b=b*.35+21.45;}
      if(flash>0){r=r*invFlash+flashR;g=g*invFlash+flashG;b=b*invFlash+flashB;}
     }
     if(fog>0){r=r*invFog+fogR;g=g*invFog+fogG;b=b*invFog+fogB;}
     color=0xff000000|((b|0)<<16)|((g|0)<<8)|(r|0);
    }
    for(let row=top;row<=bottom;row++){
     const first=row*w+left,last=row*w+right;
     for(let i=first;i<=last;i++){
      if(depthBuffer[i]<nearest)continue;
      pixels[i]=color;depthBuffer[i]=depth;
     }
    }
   }
  }
  drawPlantShadow(plant,ground) {
   const s=plant.size,wide=plant.kind==='oak'?1.75:(plant.kind==='pine'||plant.kind==='pineSnow')?1.5:1;
   const p=this.project(plant.x+4*s*wide,plant.y+2*s*wide,ground+.3);
   if (!p||p.d>380) return;
   const rx=Math.min(62,Math.max(1,10*s*wide*p.scale));
   const ry=Math.max(1,rx*clamp((this.camera.z-ground)/p.d,.08,.5));
   const shadow=this.biomeStyle().plantShadow;
   for (let y=Math.max(0,Math.floor(p.y-ry));y<=Math.min(this.height-1,p.y+ry);y++) {
    for (let x=Math.max(0,Math.floor(p.x-rx));x<=Math.min(this.width-1,p.x+rx);x++) {
     const strength=1-((x-p.x)/rx)**2-((y-p.y)/ry)**2, i=y*this.width+x;
     if (strength>0&&Math.abs(this.depth[i]-p.d)<12+p.d*.05)
      this.pixels[i]=blend(this.pixels[i],shadow,strength*.48);
    }
   }
  }
  inSpawnView(t,allowCover=false){
   // District reinforcements may arrive behind opaque cover. Sample the entire silhouette.
   const c=this.camera,dx=t.x-c.x,dy=t.y-c.y,d=Math.hypot(dx,dy),bearing=Math.atan2(dy,dx);
   const half=Math.atan(this.width/(2*this.f)),margin=.30+Math.asin(Math.min(1,110/Math.max(1,d)));
   if(Math.abs(angleDelta(c.yaw,bearing))>=half+margin&&Math.abs(angleDelta(this.lookYaw,bearing))>=half+margin)return false;
   if(!allowCover)return true;
   const sideX=-Math.sin(bearing),sideY=Math.cos(bearing);
   const shoulder=(TankGeometry.HALF_WIDTH+18)*tankScale(t);
   for(const side of [-1,0,1]){
    const tx=t.x+sideX*side*shoulder-c.x,ty=t.y+sideY*side*shoulder-c.y,tz=t.z+(side===0?58:29)-c.z;
    const range=Math.hypot(tx,ty,tz);
    if(range<2||this.world.ray(c,{x:tx/range,y:ty/range,z:tz/range},range,false).distance>=range-44)return true;
   }
   return false;
  }
  tankModelIndex(t){
   const isHeavy=!!t.heavy||t.chassis==='heavy';
   const isIfv=!!t.ifv||t.chassis==='ifv';
   const isScout=!isIfv&&(!!t.scout||t.chassis==='scout');
   const isPlayer=!!(t.isPlayer||t.victimPlayer);
   return t.team?(isHeavy?2:isIfv?11:isScout?8:1):isPlayer?(isHeavy?5:isIfv?9:isScout?6:0):(isHeavy?4:isIfv?10:isScout?7:3);
  }
  activeWeaponSpec(t=this.world.player){
   if(typeof this.world.weaponSpec==='function'){
    const sp=this.world.weaponSpec(t);
    if(sp)return sp;
   }
   const w=t?.weapon||1;
   if(w===2)return {id:'atgm',name:'锁定导弹',short:'ATGM 锁定',ammo:'atgm',caliber:'ATGM',lockTime:t?.lockDuration||COMBAT.lockTime};
   if(w===3)return {id:'heavyHe',name:'重型高爆',short:'HE 重榴',ammo:'he',caliber:'120 MM HE'};
   if(w===4)return {id:'auto30',name:'30mm 机炮',short:'30MM 机炮',ammo:'auto',caliber:'30 MM',mag:COMBAT.autoMag||12,reload:COMBAT.autoReload||1.8};
   return {id:'ap',name:'穿甲主炮',short:'AP 穿甲',ammo:'ap',caliber:'105 MM'};
  }
  drawTank(t,dead=false) {
   if(t===this.world.player&&this.ads>.25)return;
   const scale=tankScale(t);
   const at=this.sphereVisible(t.x,t.y,t.z+24*scale,72*scale,1650);
   if(!at)return;
   const model=this.tanks[this.tankModelIndex(t)], pose=TankGeometry.pose(t);
   if(at.d<620){
    const shadowCol=this.biomeStyle().shadow;
    if(at.d<360){
     const ca=Math.cos(t.angle),sa=Math.sin(t.angle);
     for(const offset of [-18,18]){
      const x=t.x+offset*ca+9,y=t.y+offset*sa+7;
      this.splat(x,y,this.world.heightAt(x,y)+.55,32*pose.scale,shadowCol,.38,false,true);
     }
    } else {
     const x=t.x+9,y=t.y+7;
     this.splat(x,y,this.world.heightAt(x,y)+.55,40*pose.scale,shadowCol,.34,false,true);
    }
   }
   for(const part of dead?['body']:['body','turret','barrel']){
    const {x,y,z,angle,scale:pScale,pitch,slopeX,slopeY}=TankGeometry.transform(t,part,pose);
    this.drawModel(model[part],x,y,z,angle,pScale,{pitch,slopeX,slopeY,flash:t.hitFlash,charred:dead,player:t.isPlayer});
   }
   if(dead)return;
   this.drawTracks(t,pose,at.d);
   if(t.defenseLeft>0)this.drawDefenseLight(t,pose);
   if(t.spawnShield>0)for(let i=0;i<24;i++){
    const a=i*Math.PI/12,r=49*pose.scale,x=t.x+Math.cos(a)*r,y=t.y+Math.sin(a)*r;
    this.splat(x,y,this.world.heightAt(x,y)+2,3,pack(136,235,240),.65,false);
   }
  }
  drawDefenseLight(t,pose) {
   const phase=defensePhase(t.defenseLeft);
   const color=phase==='green'?pack(54,253,126):phase==='yellow'?pack(255,202,49):pack(255,72,47);
   const mount=TankGeometry.toWorld({x:-5,y:5,z:37.5},TankGeometry.transform(t,'turret',pose));
   this.splat(mount.x,mount.y,mount.z,6,pack(48,56,47));
   this.splat(mount.x,mount.y,mount.z+3,12,color,.42,false,true);
   this.splat(mount.x,mount.y,mount.z+3,4.5,color);
   this.splat(mount.x,mount.y,mount.z+4,1.6,blend(color,pack(255,252,219),.6),1,false);
  }
  drawTracks(t,pose,depth) {
   if(depth>400)return;
   const tr=TankGeometry.transform(t,'body',pose),width=TankGeometry.WIDTH;
   const {width:w,height:h,pixels,depth:depthBuffer,f,cy,sy,cp:cameraCos,sp:cameraSin,camera}=this;
   const ca=Math.cos(tr.angle),sa=Math.sin(tr.angle),cp=Math.cos(tr.pitch),sp=Math.sin(tr.pitch);
   const scale=tr.scale,sx=tr.slopeX,syT=tr.slopeY;
   const dx=tr.x-camera.x,dy=tr.y-camera.y,dz=tr.z-camera.z;
   // Precompute body-local (with WIDTH baked into Y) -> camera 3x3 matrix once per tank.
   const oxX=cp*ca*scale, oyX=cp*sa*scale, ozX=sp*scale+sx*oxX+syT*oyX;
   const wyScale=width*scale;
   const oxY=-sa*wyScale, oyY=ca*wyScale, ozY=sx*oxY+syT*oyY;
   const oxZ=-sp*ca*scale,oyZ=-sp*sa*scale,ozZ=cp*scale+sx*oxZ+syT*oyZ;
   const fwdO=dx*cy+dy*sy,     oLat=dy*cy-dx*sy,     oDep=fwdO*cameraCos+dz*cameraSin,  oVert=dz*cameraCos-fwdO*cameraSin;
   const fwdX=oxX*cy+oyX*sy,   mLatX=oyX*cy-oxX*sy,  mDepX=fwdX*cameraCos+ozX*cameraSin, mVertX=ozX*cameraCos-fwdX*cameraSin;
   const fwdY=oxY*cy+oyY*sy,   mLatY=oyY*cy-oxY*sy,  mDepY=fwdY*cameraCos+ozY*cameraSin, mVertY=ozY*cameraCos-fwdY*cameraSin;
   const fwdZ=oxZ*cy+oyZ*sy,   mLatZ=oyZ*cy-oxZ*sy,  mDepZ=fwdZ*cameraCos+ozZ*cameraSin, mVertZ=ozZ*cameraCos-fwdZ*cameraSin;
   const count=depth<240?30:14,tread=pack(117,129,99),hub=pack(171,179,135);
   const midX=w*.5,midY=h*.5,wm1=w-1,hm1=h-1;
   const treadHalf=.825*scale, treadBias=1.05*scale, hubHalf=.66*scale, hubBias=.84*scale;
   const stamp=(lx,ly,lz,halfSize,bias,col)=>{
    const d=oDep+lx*mDepX+ly*mDepY+lz*mDepZ;
    if(d<3)return;
    const pr=f/d;
    const px=midX+(oLat+lx*mLatX+ly*mLatY+lz*mLatZ)*pr;
    const py=midY-(oVert+lx*mVertX+ly*mVertY+lz*mVertZ)*pr;
    let rad=halfSize*pr; if(rad<.6)rad=.6; else if(rad>14)rad=14;
    let l=Math.floor(px-rad); if(l<0)l=0;
    let r=Math.ceil(px+rad); if(r>wm1)r=wm1;
    if(l>r)return;
    let tp=Math.floor(py-rad); if(tp<0)tp=0;
    let bt=Math.ceil(py+rad); if(bt>hm1)bt=hm1;
    if(tp>bt)return;
    const lim=d+bias;
    for(let row=tp;row<=bt;row++){
     const rowOff=row*w;
     for(let colX=l;colX<=r;colX++){
      const idx=rowOff+colX;
      if(d>depthBuffer[idx]+bias)continue;
      pixels[idx]=col;depthBuffer[idx]=d;
     }
    }
   };
   const isWheeled=!!t.wheeled||!!t.ifv||t.chassis==='ifv';
   if(isWheeled){
    // 8x8 Wheeled IFV: animate 8 spinning rubber tire treads + alloy wheel hubs (no caterpillar track loop).
    const wheelXs=TankGeometry.IFV_WHEEL_XS||(TankGeometry.wheelXs?TankGeometry.wheelXs(t):null)||[-29,-10,10,29];
    const lugDark=pack(24,29,32), lugLit=pack(70,80,84), spoke=pack(182,190,158), axle=pack(104,114,98);
    const treadR=6.1, hubZ=6.5, sideY=17.0, halfTire=2.8, hubY=22.3;
    const lugHalf=.92*scale, lugBias=1.25*scale, spkHalf=.72*scale, spkBias=1.0*scale;
    const lugCount=depth<240?6:4;
    for(const side of [-1,1]){
     const phase=(side<0?t.trackLeft:t.trackRight)||0;
     const spin=phase/treadR;
     const yA=side*sideY-halfTire, yB=side*sideY+halfTire, yH=side*hubY;
     for(let wi=0;wi<wheelXs.length;wi++){
      const wx=wheelXs[wi];
      for(let k=0;k<lugCount;k++){
       const a=spin+k*(Math.PI*2/lugCount);
       const lx=wx+Math.cos(a)*treadR, lz=hubZ+Math.sin(a)*treadR;
       const col=(k&1)?lugLit:lugDark;
       stamp(lx,yA,lz,lugHalf,lugBias,col);
       stamp(lx,yB,lz,lugHalf,lugBias,col);
      }
      if(depth<290){
       stamp(wx,yH,hubZ,spkHalf,spkBias,axle);
       const spokes=depth<220?4:2;
       for(let k=0;k<spokes;k++){
        const a=spin+k*(Math.PI*2/spokes);
        stamp(wx+Math.cos(a)*2.4,yH,hubZ+Math.sin(a)*2.4,spkHalf,spkBias,spoke);
       }
      }
     }
    }
    return;
   }
   const isScout=!!t.scout||t.chassis==='scout';
   const sideY=isScout?16:17, halfTread=isScout?2.5:3, zTop=isScout?10:12, hubY=isScout?21.2:22.3;
   const xEnd=isScout?34:37, runLen=xEnd*2, dropH=zTop-2, loop=runLen*2+dropH*2;
   const wheelStep=isScout?13:10, wheelSpan=isScout?26:30, hubZ=isScout?5:6;
   for(const side of [-1,1]){
    const phase=(side<0?t.trackLeft:t.trackRight)||0;
    const yA=side*sideY-halfTread, yB=side*sideY+halfTread, yH=side*hubY;
    for(let i=0;i<count;i++){
     const u=((i*loop/count-phase)%loop+loop)%loop;
     let lx,lz;
     if(u<runLen){lx=-xEnd+u;lz=zTop;}
     else if(u<runLen+dropH){lx=xEnd;lz=zTop-(u-runLen);}
     else if(u<runLen*2+dropH){lx=xEnd-(u-runLen-dropH);lz=2;}
     else{lx=-xEnd;lz=2+(u-runLen*2-dropH);}
     stamp(lx,yA,lz,treadHalf,treadBias,tread);
     stamp(lx,yB,lz,treadHalf,treadBias,tread);
    }
    if(depth<260)for(const spin of [phase*.18,phase*.18+Math.PI]){
     const offset=Math.cos(spin)*2,lz=hubZ+Math.sin(spin)*2;
     for(let lx=-wheelSpan;lx<=wheelSpan;lx+=wheelStep)stamp(lx+offset,yH,lz,hubHalf,hubBias,hub);
    }
   }
  }
  burst(x,y,z,count,colors,opts={}){
   for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2,speed=(opts.speed||60)*(.2+Math.random()),life=(opts.life||1)*(.5+Math.random()*.5);
    this.particles.push({x,y,z,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,vz:(opts.rise||65)*(.3+Math.random()),life,max:life,size:(opts.size||4)*(.5+Math.random()),color:colors[(Math.random()*colors.length)|0],smoke:!!opts.smoke,glow:!!opts.glow,debris:!!opts.debris,camDist:0});
   }
   if(this.particles.length>MAX_PARTICLES)this.particles.splice(0,this.particles.length-MAX_PARTICLES);
  }
  event(e){
   const warm=[pack(255,231,155),pack(255,171,74),pack(228,111,40)];
   const molten=[pack(255,254,232),pack(255,232,146),pack(255,180,74),pack(255,118,42)];
   const dust=this.biomeStyle().dust;
   const metal=[pack(226,193,119),pack(134,134,104),pack(250,219,151)];
   const isHe=!!e.he||e.ammo==='he'||e.weaponId==='heavyHe'||(!e.ammo&&e.weapon===3);
   const isAuto=!!e.auto||e.ammo==='auto'||e.weaponId==='auto30'||e.weaponId==='coax20'||(!e.ammo&&e.weapon===4);
   const isHeavyCal=e.weaponId==='heavyAp'||e.weaponId==='heavyHe'||!!e.heavy||e.chassis==='heavy';
   const isLightCal=e.weaponId==='lightAp'||e.weaponId==='coax20';
   if(e.type==='reset')this.reset();
   if(e.type==='playerRespawn'||e.type==='practiceRespawn')this.resetCamera();
   if(e.type==='crater'){this.hadTerrainDamage=true;this.invalidateTerrain(e.x-e.radius-8,e.y-e.radius-8,e.x+e.radius+8,e.y+e.radius+8);}
   if(e.type==='break'){this.hadTerrainDamage=true;this.invalidateTerrain(e.x-e.w/2-8,e.y-e.h/2-8,e.x+e.w/2+e.height+8,e.y+e.h/2+e.height+8);}
   if(e.type==='intercept') {
    this.burst(e.x,e.y,e.z,20,[pack(121,245,186),pack(250,240,168)],{speed:92,rise:50,size:4,life:.42,glow:true});
    if(e.player||e.victimPlayer)this.labels.push({x:e.x,y:e.y,z:e.z+12,ox:0,text:'主动防御拦截',life:1,maxLife:1,popTime:this.time});
   }
   if(e.type==='shield'){
    this.burst(e.x,e.y,e.z,12,[pack(151,237,245),pack(231,255,241)],{speed:65,rise:40,size:3,life:.3,glow:true});
    if(e.player||e.victimPlayer)this.labels.push({x:e.x,y:e.y,z:e.z+30,ox:0,text:e.victimPlayer?'护盾吸收':'复活护盾',life:1,maxLife:1,popTime:this.time});
   }
   if(e.type==='crush'){
    const isSnowTree=e.kind==='pineSnow'||e.kind==='snowBush';
    const isWoodTree=e.kind==='oak'||e.kind==='pine'||e.kind==='bush';
    const debrisCols=isSnowTree?[pack(234,242,250),pack(46,84,68),pack(96,74,56)]
     :isWoodTree?[pack(78,128,62),pack(114,154,74),pack(108,82,58)]
     :[pack(101,135,61),pack(151,164,83),pack(196,168,103)];
    this.burst(e.x,e.y,e.z+8,12,debrisCols,{speed:40,rise:42,size:3.2,life:1.1,debris:true});
    if(e.kind==='cactus'||e.kind==='pineSnow'||e.kind==='pine'||e.kind==='oak'){
     this.remains.push({...e,life:100});
     if(this.remains.length>90)this.remains.shift();
    }
   }
   if(e.type==='blocked')this.burst(e.x,e.y,e.z,8,metal,{speed:60,rise:20,size:2,life:.2});
   if(e.type==='track'){
    const player=this.world.player,d=Math.hypot(e.x-player.x,e.y-player.y);
    const surf=e.surface||(this.world.surfaceAt?this.world.surfaceAt(e.x,e.y):'ground');
    if(d<380){
     this.tracks.push({x:e.x,y:e.y,z:e.z,angle:e.angle,heavy:e.heavy,scout:e.scout,ifv:e.ifv,wheeled:!!(e.wheeled||e.ifv),surface:surf});
     if(this.tracks.length>320)this.tracks.shift();
    }
    if(d<380&&surf==='water'){
     // Bright white-cyan water splash droplets arcing up from wading vehicle flanks.
     const splashCols=[pack(236,250,255),pack(166,228,246),pack(114,196,222)];
     const sx=-Math.sin(e.angle)*19, sy=Math.cos(e.angle)*19;
     for(const side of [-1,1]){
      this.burst(e.x+sx*side,e.y+sy*side,e.z+4,3,splashCols,{speed:52,rise:62,size:3.2,life:.52,debris:true});
     }
     if(Math.random()>.35)this.burst(e.x-Math.cos(e.angle)*24,e.y-Math.sin(e.angle)*24,e.z+5,2,[pack(224,244,252),pack(190,232,244)],{speed:26,rise:22,size:11,life:.68,smoke:true});
    } else if(d<340&&surf==='ice'){
     if(Math.random()>.42)
      this.burst(e.x-Math.cos(e.angle)*26,e.y-Math.sin(e.angle)*26,e.z+3,2,[pack(238,248,255),pack(198,232,250)],{speed:26,rise:22,size:7,life:.65,smoke:true});
    } else if(d<320&&Math.random()>.48){
     this.burst(e.x-Math.cos(e.angle)*29,e.y-Math.sin(e.angle)*29,e.z+3,2,dust,{speed:18,rise:14,size:10,life:.85,smoke:true});
    }
   }
   if(e.type==='shot'){
    const ca=Math.cos(e.angle),sa=Math.sin(e.angle);
    if(isAuto){
     const is20=e.weaponId==='coax20';
     this.muzzles.push({...e,he:false,auto:true,coax:is20,heavy:false,life:is20?.075:.09,max:is20?.075:.09});
     this.burst(e.x,e.y,e.z,is20?4:6,[pack(255,250,210),pack(255,214,112),pack(255,156,58)],{speed:is20?105:120,rise:26,size:is20?2.0:2.5,life:.11,glow:true});
     this.burst(e.x,e.y,e.z,is20?2:3,dust,{speed:24,rise:18,size:is20?7.5:9.5,life:.55,smoke:true});
     // Eject spinning brass shell casings sideways from turret breech when close to camera.
     if(Math.hypot(e.x-this.camera.x,e.y-this.camera.y)<560){
      const bx=e.x-ca*40,by=e.y-sa*40,bz=e.z+2,rx=sa,ry=-ca;
      const ejectCount=(e.player&&!is20)?2:1;
      for(let i=0;i<ejectCount;i++){
       const sideSp=46+Math.random()*32,backSp=-(8+Math.random()*14);
       this.particles.push({
        x:bx+rx*8,y:by+ry*8,z:bz,
        vx:rx*sideSp+ca*backSp+(Math.random()-.5)*14,
        vy:ry*sideSp+sa*backSp+(Math.random()-.5)*14,
        vz:48+Math.random()*30,
        life:1.15+Math.random()*.45,max:1.5,size:is20?1.45:1.8,
        color:i?pack(235,196,94):pack(245,212,120),
        smoke:false,glow:false,casing:true,spin:Math.random()*6.28,camDist:0
       });
      }
      if(this.particles.length>MAX_PARTICLES)this.particles.splice(0,this.particles.length-MAX_PARTICLES);
     }
     if(e.team!==undefined&&e.team!==this.world.player.team){
      const recent=this.radarPings.find(rp=>rp.life>1.3&&Math.hypot(rp.x-e.x,rp.y-e.y)<45);
      if(recent){recent.x=e.x;recent.y=e.y;recent.life=1.6;recent.max=1.6;}
      else{
       this.radarPings.push({x:e.x,y:e.y,life:1.6,max:1.6,he:false,guided:false,auto:true});
       if(this.radarPings.length>24)this.radarPings.shift();
      }
     }
     if(e.player){
      const ak=(is20?(this.ads>.5?.0048:.0040):(this.ads>.5?.0068:.0055));
      this.fovKick=clamp(this.fovKick-ak*.55,-.03,.03);
      this.fovKickV-=ak*10;
      const jm=is20?15:23;
      this.camJoltVX-=ca*jm;this.camJoltVY-=sa*jm;
      this.kickV+=is20?.46:.72;
      this.shake=Math.max(this.shake,is20?1.35:1.9);
      this.flash=Math.max(this.flash,is20?.025:.038);
     }
    } else {
     const heavyBrake=isHeavyCal;
     const isHeavyHe=e.weaponId==='heavyHe'||(isHe&&heavyBrake);
     this.muzzles.push({...e,he:isHe,auto:false,heavy:heavyBrake,light:isLightCal,life:isHeavyHe?.22:isHe?.2:isLightCal?.13:.16,max:isHeavyHe?.22:isHe?.2:isLightCal?.13:.16});
     this.burst(e.x,e.y,e.z,isHeavyHe?18:isHe?16:isLightCal?9:12,warm,{speed:isHeavyHe?95:isHe?85:70,rise:isHe?38:28,size:isHeavyHe?5.0:isHe?4.5:isLightCal?3.0:3.5,life:isHe?.17:.12,glow:true});
     this.burst(e.x,e.y,e.z,isHeavyHe?16:isHe?14:isLightCal?7:10,dust,{speed:isHeavyHe?46:isHe?40:32,rise:isHe?28:21,size:isHeavyHe?21:isHe?19:isLightCal?13:16,life:1.15,smoke:true});
     // Ground dust kickup directly under muzzle blast & hull skirt + twin side-vent blast sparks.
     const gz=this.world.heightAt(e.x,e.y)+1.5;
     this.burst(e.x,e.y,gz,isHeavyHe?11:isHe?9:isLightCal?5:7,dust,{speed:isHeavyHe?90:isHe?80:66,rise:isHe?24:16,size:isHeavyHe?20:isHe?18:15,life:1.1,smoke:true});
     const hx=e.x-ca*30,hy=e.y-sa*30;
     this.burst(hx,hy,this.world.heightAt(hx,hy)+1.5,heavyBrake?8:isLightCal?3:4,dust,{speed:heavyBrake?60:52,rise:14,size:heavyBrake?16:14,life:.95,smoke:true});
     const ventSp=heavyBrake?128:isLightCal?68:84;
     for(const side of [-1,1]){
      const sx=-sa*side,sy=ca*side;
      for(let i=0;i<(heavyBrake?5:isLightCal?2:3);i++){
       const sp=ventSp*(.45+Math.random()*.65);
       this.particles.push({
        x:e.x+sx*6,y:e.y+sy*6,z:e.z,
        vx:sx*sp+ca*16,vy:sy*sp+sa*16,vz:8+Math.random()*18,
        life:.16+Math.random()*.08,max:.24,size:heavyBrake?5.6:isLightCal?3.2:4.0,
        color:warm[i%warm.length],smoke:false,glow:true,camDist:0
       });
      }
     }
     if(this.particles.length>MAX_PARTICLES)this.particles.splice(0,this.particles.length-MAX_PARTICLES);
     this.rings.push({x:e.x,y:e.y,z:gz,life:.45,max:.45,size:isHeavyHe?118:isHe?104:heavyBrake?96:isLightCal?64:80,color:isHe?pack(242,188,122):undefined});
     if(e.team!==undefined&&e.team!==this.world.player.team){
      this.radarPings.push({x:e.x,y:e.y,life:1.8,max:1.8,he:isHe,guided:!!e.guided});
      if(this.radarPings.length>24)this.radarPings.shift();
     }
     if(e.player){
      const k=(isHeavyHe?.058:isHe?.050:heavyBrake?.048:isLightCal?.028:.038)*(this.ads>.5?1.16:1);
      this.fovKick=clamp(this.fovKick-k*.55,-.085,.085);
      this.fovKickV-=k*14;
      const jm=isHeavyHe?112:isHe?95:heavyBrake?96:isLightCal?56:76;
      this.camJoltVX-=ca*jm;this.camJoltVY-=sa*jm;
      this.kickV+=isHeavyHe?4.1:isHe?3.6:heavyBrake?3.4:isLightCal?2.2:3.0;
      this.shake=Math.max(this.shake,isHeavyHe?9.8:isHe?8.5:heavyBrake?8.0:isLightCal?5.2:7);
      this.flash=isHeavyHe?.17:isHe?.15:isLightCal?.09:.12;
      this.hitStop=isLightCal?.025:.035;
     }
    }
   }
   if(e.type==='hit'){
    const crit=e.zone==='rear',flank=e.zone==='side';
    const hasVec=Number.isFinite(e.dx)&&Number.isFinite(e.dy);
    const hasAng=Number.isFinite(e.angle);
    const rebAng=hasVec?Math.atan2(-e.dy,-e.dx):hasAng?(e.angle+Math.PI):Math.random()*Math.PI*2;
    if(isAuto){
     // Crisp directional white-gold spark jet for 30mm autocannon armor hits.
     const sparkCount=crit?14:flank?11:8;
     for(let i=0;i<sparkCount;i++){
      const a=rebAng+(Math.random()-.5)*1.25,sp=(crit?190:155)*(.4+Math.random()*.85);
      const life=.28*(.55+Math.random()*.6);
      this.particles.push({x:e.x,y:e.y,z:e.z,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,vz:30+Math.random()*65,life,max:life,size:crit?3.1:2.3,color:molten[i%molten.length],smoke:false,glow:true,camDist:0});
     }
     this.burst(e.x,e.y,e.z,3,metal,{speed:85,rise:72,size:2.1,life:.75,debris:true});
     this.burst(e.x,e.y,e.z,2,dust,{speed:20,rise:26,size:10,life:.85,smoke:true});
     if(this.particles.length>MAX_PARTICLES)this.particles.splice(0,this.particles.length-MAX_PARTICLES);
     // Smart autocannon burst damage aggregator: accumulate total damage per targetId.
     const tid=e.targetId||0;
     let agg=null;
     for(let i=this.labels.length-1;i>=0;i--){
      const l=this.labels[i];
      if(!l.burst||l.life<=.2)continue;
      if((tid&&l.targetId===tid)||(!tid&&Math.hypot(l.x-e.x,l.y-e.y)<48)){agg=l;break;}
     }
     if(agg){
      agg.total+=e.amount;agg.hits=(agg.hits||1)+1;
      agg.x=e.x;agg.y=e.y;agg.z=e.z+36;
      agg.text=`连射 −${agg.total}`;
      agg.life=1.25;agg.maxLife=1.25;agg.popTime=this.time;
      if(crit){agg.color='#ffaa52';agg.crit=true;}
      else if(flank&&!agg.crit)agg.color='#ffd27a';
     } else {
      this.labels.push({x:e.x,y:e.y,z:e.z+36,ox:(Math.random()-.5)*10,text:`连射 −${e.amount}`,color:crit?'#ffaa52':flank?'#ffd27a':'#ffe49b',life:1.2,maxLife:1.2,burst:true,targetId:tid,total:e.amount,hits:1,crit,popTime:this.time});
     }
     if(e.player&&!(this.hitTier==='kill'&&this.hitMarker>.45)){
      this.hitTier=crit?'crit':flank?'side':'auto';
      this.hitMarkerMax=crit?.48:flank?.38:.26;
      this.hitMarker=this.hitMarkerMax;
      this.hitKind=crit?'背甲暴击':flank?'侧甲穿透':'机炮命中';
      if(crit)this.hitStop=Math.max(this.hitStop,.045);
      this.shake=Math.max(this.shake,crit?2.4:.9);
     }
     if(e.victimPlayer){
      this.damageFlash=Math.min(1,Math.max(this.damageFlash,.42));
      if(hasAng){this.damageBearing=e.angle+Math.PI;this.damageCue=1.0;this.camJoltVX+=Math.cos(e.angle)*32;this.camJoltVY+=Math.sin(e.angle)*32;}
      this.fovKick=clamp(this.fovKick+.008,-.085,.085);
      this.kickV-=.6;this.shake=Math.max(this.shake,5);
     }
    } else {
     // High-velocity directional jet of blazing white-gold molten sparks + rebounding metallic shrapnel.
     const sparkCount=e.splash?14:crit?28:flank?22:isHe?26:18;
     for(let i=0;i<sparkCount;i++){
      const spread=e.splash?Math.PI*2:(crit?1.5:1.15);
      const a=e.splash?Math.random()*Math.PI*2:rebAng+(Math.random()-.5)*spread;
      const sp=(crit?245:isHe?225:flank?210:185)*(.35+Math.random()*.85);
      const life=(crit?.58:.48)*(.55+Math.random()*.6);
      this.particles.push({x:e.x,y:e.y,z:e.z,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,vz:(crit?52:38)+Math.random()*85,life,max:life,size:(crit?4.4:isHe?4.6:3.5)*(.6+Math.random()*.6),color:molten[i%molten.length],smoke:false,glow:true,camDist:0});
     }
     if(crit||isHe)this.burst(e.x,e.y,e.z,isHe?14:10,warm,{speed:isHe?140:120,rise:90,size:isHe?5.4:4.6,life:.45,glow:true});
     if(!e.splash)this.burst(e.x,e.y,e.z,crit?16:12,metal,{speed:crit?135:110,rise:115,size:3.2,life:1.35,debris:true});
     this.burst(e.x,e.y,e.z,e.splash?5:isHe?12:8,dust,{speed:isHe?36:26,rise:isHe?48:40,size:isHe?22:17,life:1.6,smoke:true});
     if(this.particles.length>MAX_PARTICLES)this.particles.splice(0,this.particles.length-MAX_PARTICLES);
     const text=crit?`背甲暴击 −${e.amount}`:flank?`侧甲穿透 −${e.amount}`:isHe?`高爆 −${e.amount}`:`−${e.amount}`;
     const life=crit?1.5:1.3;
     this.labels.push({x:e.x,y:e.y,z:e.z+36,ox:(Math.random()-.5)*14,text,color:crit?'#ffaa52':flank?'#ffd27a':isHe?'#ffc57d':'#fff1bd',life,maxLife:life,crit,popTime:this.time});
     if(e.player&&!(this.hitTier==='kill'&&this.hitMarker>.45)){
      this.hitTier=crit?'crit':flank?'side':'normal';
      this.hitMarkerMax=crit?.52:flank?.42:.36;
      this.hitMarker=this.hitMarkerMax;
      this.hitKind=crit?'背甲暴击':flank?'侧甲穿透':isHe?'高爆命中':'命中装甲';
      this.hitStop=crit?.065:flank?.052:.045;
      this.shake=Math.max(this.shake,crit?3.8:2.2);
     }
     if(e.victimPlayer){
      this.damageFlash=.95;
      if(hasAng){this.damageBearing=e.angle+Math.PI;this.damageCue=1.25;this.camJoltVX+=Math.cos(e.angle)*115;this.camJoltVY+=Math.sin(e.angle)*115;}
      this.fovKick=clamp(this.fovKick+.022,-.085,.085);this.fovKickV+=.36;
      this.kickV-=2.2;this.shake=14;this.hitStop=.07;
     }
    }
    if(this.labels.length>24)this.labels.shift();
   }
   if(e.type==='trackHit'){
    const tx=e.x??this.world.player.x, ty=e.y??this.world.player.y, tz=(e.z??this.world.player.z)+6;
    this.burst(tx,ty,tz,20,[pack(255,164,58),pack(255,208,104),pack(198,118,54)],{speed:95,rise:52,size:3.2,life:.52,glow:true});
    this.labels.push({x:tx,y:ty,z:tz+42,ox:16,text:'履带受损',color:'#ffae62',life:1.25,maxLife:1.25,popTime:this.time});
    if(e.victimPlayer)this.shake=Math.max(this.shake,5);
   }
   if(e.type==='destroy'){
    const cookOff=!!e.cookOff;
    // Blazing white-hot initial core flash (~0.09s) melting into thick fireball, shockwave, smoke, and embers.
    for(let i=0;i<3;i++){
     this.particles.push({x:e.x+(Math.random()-.5)*8,y:e.y+(Math.random()-.5)*8,z:e.z+18+i*5,vx:(Math.random()-.5)*22,vy:(Math.random()-.5)*22,vz:16+i*8,life:.095,max:.095,size:isHe||cookOff?26:22,color:pack(255,254,236),smoke:false,glow:true,camDist:0});
    }
    this.particles.push({x:e.x,y:e.y,z:e.z+20,vx:0,vy:0,vz:20,life:.16,max:.16,size:isHe||cookOff?22:18,color:pack(255,222,120),smoke:false,glow:true,camDist:0});
    this.burst(e.x,e.y,e.z+16,isHe||cookOff?44:36,warm,{speed:isHe||cookOff?155:132,rise:145,size:isHe||cookOff?14:12,life:.62,glow:true});
    this.burst(e.x,e.y,e.z+12,20,metal,{speed:125,rise:175,size:4.8,life:1.85,debris:true});
    this.burst(e.x,e.y,e.z+22,20,[pack(52,54,46),pack(82,80,64),pack(114,104,80)],{speed:40,rise:52,size:23,life:4.2,smoke:true});
    this.burst(e.x,e.y,e.z+18,14,molten,{speed:95,rise:165,size:2.8,life:1.2,glow:true});
    this.rings.push({x:e.x,y:e.y,z:e.z+1,life:.85,max:.85,size:isHe||cookOff?168:135});
    if(isHe||cookOff)this.rings.push({x:e.x,y:e.y,z:e.z+1.5,life:.5,max:.5,size:112,color:pack(255,174,74)});
    if(cookOff){
     // Ammo-rack vertical flame geyser + flying blown-off voxel turret!
     this.burst(e.x,e.y,e.z+24,14,[pack(255,252,226),pack(255,196,86),pack(255,118,38)],{speed:48,rise:230,size:9,life:.55,glow:true});
     const model=this.tanks[this.tankModelIndex(e)], sc=tankScale(e);
     const baseAng=Number.isFinite(e.dx)&&Number.isFinite(e.dy)?Math.atan2(e.dy,e.dx)+(Math.random()-.5)*1.4:Math.random()*Math.PI*2;
     const hSp=42+Math.random()*46;
     this.flyingTurrets.push({
      model:model.turret,scale:sc,x:e.x,y:e.y,z:e.z+24*sc,
      vx:Math.cos(baseAng)*hSp,vy:Math.sin(baseAng)*hSp,vz:148+Math.random()*62,
      angle:Number.isFinite(e.turret)?e.turret:(Number.isFinite(e.angle)?e.angle:0),pitch:(Math.random()-.5)*.2,
      yawV:(Math.random()>.5?1:-1)*(3.2+Math.random()*4.2),
      pitchV:(Math.random()>.5?1:-1)*(4.0+Math.random()*4.8),
      bounced:false,settled:false,life:45
     });
     if(this.flyingTurrets.length>8)this.flyingTurrets.shift();
    }
    this.wrecks.push({...e,hp:0,terrain:this.world.heightAt.bind(this.world),turret:e.angle,recoil:0,hitFlash:0,travel:0,life:90,burn:15});
    if(this.wrecks.length>18)this.wrecks.shift();
    const d=Math.hypot(e.x-this.world.player.x,e.y-this.world.player.y);
    this.shake=Math.max(this.shake,clamp((isHe||cookOff?14:11)-d/100,2,10));
    if(d<650||(e.player&&cookOff)){
     const shock=clamp((cookOff?.048:.034)*(1-Math.min(d,600)/750),cookOff?.014:.008,.052);
     this.fovKick=clamp(this.fovKick-shock*.55,-.085,.085);
     this.fovKickV-=shock*12;
    }
    if(e.player){
     this.hitTier='kill';this.hitMarkerMax=.8;this.hitMarker=.8;
     this.hitKind='目标摧毁';this.hitStop=.08;
    }
   }
   if(e.type==='impact'||e.type==='break'){
    const matCols=debrisPalette(e.kind,e.biome||this.world.biome,dust,this.currentMood());
    const fuelBlast=e.type==='break'&&e.kind==='fuelDepot';
    if(isAuto&&e.type==='impact'){
     this.burst(e.x,e.y,e.z+2,5,matCols,{speed:72,rise:68,size:3.2,life:.85,debris:true});
     this.burst(e.x,e.y,e.z+2,4,molten,{speed:95,rise:44,size:2.2,life:.22,glow:true});
     this.burst(e.x,e.y,e.z+4,3,dust,{speed:22,rise:20,size:10,life:.8,smoke:true});
    } else if(isHe||fuelBlast){
     this.particles.push({x:e.x,y:e.y,z:e.z+12,vx:0,vy:0,vz:12,life:.09,max:.09,size:fuelBlast?24:19,color:pack(255,254,232),smoke:false,glow:true,camDist:0});
     this.burst(e.x,e.y,e.z+10,fuelBlast?32:26,warm,{speed:130,rise:120,size:9,life:.55,glow:true});
     this.burst(e.x,e.y,e.z+6,e.type==='break'?30:22,matCols,{speed:115,rise:135,size:6.4,life:1.7,debris:true});
     this.burst(e.x,e.y,e.z+14,12,dust,{speed:44,rise:48,size:25,life:2.2,smoke:true});
     this.rings.push({x:e.x,y:e.y,z:e.z+1,life:.76,max:.76,size:e.weaponId==='heavyHe'?156:isHe?138:116});
     this.rings.push({x:e.x,y:e.y,z:e.z+1.5,life:.48,max:.48,size:e.weaponId==='heavyHe'?102:isHe?88:78,color:pack(255,164,68)});
     const d=Math.hypot(e.x-this.world.player.x,e.y-this.world.player.y);
     if(d<420){
      this.shake=Math.max(this.shake,clamp(7.5-d/60,0,7.5));
      const shock=clamp(.03*(1-d/480),0,.03);
      this.fovKick=clamp(this.fovKick-shock*.45,-.085,.085);this.fovKickV-=shock*10;
     }
    } else {
     // Directed colored material voxel debris chunks rebounding off wall/obstacle face when normal is present.
     const count=e.type==='break'?26:14;
     const hasN=Number.isFinite(e.nx)&&Number.isFinite(e.ny)&&Math.hypot(e.nx,e.ny)>.1;
     if(hasN&&e.type==='impact'){
      const nAng=Math.atan2(e.ny,e.nx);
      for(let i=0;i<count;i++){
       const a=nAng+(Math.random()-.5)*1.45,sp=95*(.3+Math.random()*.85),life=1.4*(.55+Math.random()*.5);
       this.particles.push({x:e.x,y:e.y,z:e.z+4,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,vz:55+Math.random()*75,life,max:life,size:3.5+Math.random()*3.2,color:matCols[i%matCols.length],smoke:false,glow:false,debris:true,camDist:0});
      }
      if(this.particles.length>MAX_PARTICLES)this.particles.splice(0,this.particles.length-MAX_PARTICLES);
     } else {
      this.burst(e.x,e.y,e.z+5,count,matCols,{speed:e.type==='break'?95:80,rise:110,size:e.type==='break'?6.2:5.2,life:1.5,debris:true});
     }
     this.burst(e.x,e.y,e.z+12,9,dust,{speed:30,rise:33,size:20,life:1.8,smoke:true});
     this.rings.push({x:e.x,y:e.y,z:e.z+1,life:.5,max:.5,size:55});
    }
   }
   if(e.type==='fuelBlast'){
    // Massive chain-reaction refinery oil-tank detonation!
    const bx=e.x, by=e.y, bz=e.z??this.world.heightAt(e.x,e.y)+14;
    const fireCols=[pack(255,244,186),pack(255,182,72),pack(238,94,34),pack(204,54,24)];
    const oilSmoke=[pack(30,28,26),pack(54,48,42),pack(88,74,60)];
    for(let i=0;i<4;i++){
     this.particles.push({x:bx+(Math.random()-.5)*14,y:by+(Math.random()-.5)*14,z:bz+6+i*7,vx:(Math.random()-.5)*28,vy:(Math.random()-.5)*28,vz:20+i*10,life:.12,max:.12,size:34-i*3,color:pack(255,254,236),smoke:false,glow:true,camDist:0});
    }
    this.burst(bx,by,bz+10,46,fireCols,{speed:175,rise:230,size:16,life:.78,glow:true});
    this.burst(bx,by,bz+22,24,oilSmoke,{speed:54,rise:82,size:28,life:4.8,smoke:true});
    this.burst(bx,by,bz+8,18,molten,{speed:160,rise:190,size:3.8,life:1.25,glow:true});
    this.burst(bx,by,bz+6,16,debrisPalette(e.kind||'oilTank',this.world.biome,metal,this.currentMood()),{speed:140,rise:180,size:5.5,life:1.9,debris:true});
    const gz=this.world.heightAt(bx,by)+1.5;
    this.rings.push({x:bx,y:by,z:gz,life:.92,max:.92,size:150});
    this.rings.push({x:bx,y:by,z:gz+.6,life:.56,max:.56,size:106,color:pack(255,152,52)});
    const d=Math.hypot(bx-this.world.player.x,by-this.world.player.y);
    if(d<850||e.player){
     this.shake=Math.max(this.shake,clamp(16-d/55,2.5,15));
     const shock=clamp(.062*(1-Math.min(d,780)/860),.012,.062);
     this.fovKick=clamp(this.fovKick-shock*.55,-.085,.085);
     this.fovKickV-=shock*13;
     if(d<360)this.flash=Math.max(this.flash,clamp(.20*(1-d/360),0,.20));
    }
    this.labels.push({x:bx,y:by,z:bz+46,ox:0,text:'油罐殉爆',color:'#ff9a52',life:1.65,maxLife:1.65,crit:true,popTime:this.time});
    if(this.labels.length>24)this.labels.shift();
   }
   if(e.type==='smoke')this.burst(e.x,e.y,e.z+15,16,[pack(196,200,174),pack(182,190,166)],{speed:48,rise:26,size:24,life:2.4,smoke:true});
   if(e.type==='repair')this.labels.push({x:e.x,y:e.y,z:e.z+45,ox:0,text:'+35 装甲',color:'#b6ffd0',life:1.5,maxLife:1.5,popTime:this.time});
  }
  update(dt){
   this.frame++;this.time+=dt;
   const sdt=Math.min(dt,.05);
   this.ads+=(Number(this.adsTarget)-this.ads)*Math.min(1,dt*12);
   this.kickV+=(-155*this.kick-21*this.kickV)*sdt;this.kick+=this.kickV*sdt;
   // Elastic FOV punch & directional camera recoil springs (always stepped; visual perturbation respects shakeEnabled).
   this.fovKickV+=(-420*this.fovKick-26*this.fovKickV)*sdt;
   this.fovKick=clamp(this.fovKick+this.fovKickV*sdt,-.09,.09);
   if(Math.abs(this.fovKick)<1e-4&&Math.abs(this.fovKickV)<1e-3){this.fovKick=0;this.fovKickV=0;}
   this.camJoltVX+=(-320*this.camJoltX-24*this.camJoltVX)*sdt;
   this.camJoltVY+=(-320*this.camJoltY-24*this.camJoltVY)*sdt;
   this.camJoltX=clamp(this.camJoltX+this.camJoltVX*sdt,-18,18);
   this.camJoltY=clamp(this.camJoltY+this.camJoltVY*sdt,-18,18);
   if(Math.abs(this.camJoltX)<1e-3&&Math.abs(this.camJoltVX)<1e-2){this.camJoltX=0;this.camJoltVX=0;}
   if(Math.abs(this.camJoltY)<1e-3&&Math.abs(this.camJoltVY)<1e-2){this.camJoltY=0;this.camJoltVY=0;}
   this.shake*=Math.exp(-dt*11);
   this.flash=Math.max(0,this.flash-dt);this.damageFlash=Math.max(0,this.damageFlash-dt);
   this.damageCue=Math.max(0,(this.damageCue||0)-dt);
   this.hitMarker=Math.max(0,this.hitMarker-dt);this.hitStop=Math.max(0,this.hitStop-dt);
   const p=this.world.player,intro=this.world.state==='intro';
   if(intro){this.lookYaw=(this.world.district?-.21:.12)+Math.sin(this.time*.11)*.11;this.lookPitch=-.10;}
   const yaw=this.lookYaw,back=210*(1-this.ads)-7*this.ads,lateral=intro?-68:0;
   const joltScale=this.shakeEnabled&&!intro?(1-this.ads*.55):0;
   let cx=p.x-Math.cos(yaw)*back-Math.sin(yaw)*lateral+this.camJoltX*joltScale;
   let cy=p.y-Math.sin(yaw)*back+Math.cos(yaw)*lateral+this.camJoltY*joltScale;
   let cz=p.z+this.chaseHeight(this.lookPitch)*(1-this.ads)+33*this.ads;
   if(this.ads<.1){
    const head={x:p.x,y:p.y,z:p.z+38},d=Math.hypot(cx-head.x,cy-head.y,cz-head.z);
    const dir={x:(cx-head.x)/d,y:(cy-head.y)/d,z:(cz-head.z)/d},hit=this.world.ray(head,dir,d,false);
    if(hit.hit){const a=Math.max(50,hit.distance-12);cx=head.x+dir.x*a;cy=head.y+dir.y*a;cz=head.z+dir.z*a;}
   }
   cz=Math.max(cz,this.world.heightAt(cx,cy)+14);
   const smooth=Math.min(1,dt*14);
   this.camera.x+=(cx-this.camera.x)*smooth;this.camera.y+=(cy-this.camera.y)*smooth;this.camera.z+=(cz-this.camera.z)*smooth;
   this.camera.yaw+=angleDelta(this.camera.yaw,yaw)*Math.min(1,dt*22);
   this.camera.pitch+=(this.lookPitch-this.camera.pitch)*Math.min(1,dt*20);
   this.camera.pitch+=this.shakeEnabled?this.kick*dt*18:0;
   this.f=this.baseF*(1+this.ads*.9)*(this.shakeEnabled?(1+this.fovKick):1);
   this.cy=Math.cos(this.camera.yaw);this.sy=Math.sin(this.camera.yaw);
   this.cp=Math.cos(this.camera.pitch);this.sp=Math.sin(this.camera.pitch);
   // Diegetic battle wear: damaged tanks smoke from the engine deck; fresh wrecks smolder for 15s; blown-off turrets arc & bounce.
   const smokeCols=[pack(46,48,42),pack(68,66,57),pack(92,86,74)];
   const emberCols=[pack(255,196,82),pack(255,128,44)];
   if(dt>0&&!intro){
    const camX=this.camera.x,camY=this.camera.y,dust=this.biomeStyle().dust;
    for(const t of this.world.tanks){
     if(t.hp<=0||!(t.maxHp>0))continue;
     const ratio=t.hp/t.maxHp;
     if(ratio>=.38)continue;
     if(Math.abs(t.x-camX)>1100||Math.abs(t.y-camY)>1100)continue;
     const rate=ratio<.2?6.2:3.4;
     if(Math.random()<dt*rate){
      const sc=tankScale(t);
      const ex=t.x-Math.cos(t.angle)*23*sc+(Math.random()-.5)*7;
      const ey=t.y-Math.sin(t.angle)*23*sc+(Math.random()-.5)*7;
      this.burst(ex,ey,t.z+22*sc,1,smokeCols,{speed:13,rise:28,size:10.5,life:1.4,smoke:true});
      if(ratio<.22&&Math.random()<.35)this.burst(ex,ey,t.z+21*sc,1,emberCols,{speed:22,rise:44,size:2.4,life:.45,glow:true});
     }
    }
    for(const r of this.wrecks){
     r.life-=dt;
     r.z=this.world.heightAt(r.x,r.y);
     if(r.burn>0){
      r.burn=Math.max(0,r.burn-dt);
      if(Math.abs(r.x-camX)<=1200&&Math.abs(r.y-camY)<=1200){
       const heat=clamp(r.burn/15,.25,1);
       if(Math.random()<dt*(3.8*heat+1.1)){
        this.burst(r.x+(Math.random()-.5)*14,r.y+(Math.random()-.5)*14,r.z+17,1,smokeCols,{speed:15,rise:34,size:14,life:2.0,smoke:true});
       }
       if(Math.random()<dt*(2.8*heat)){
        this.burst(r.x+(Math.random()-.5)*16,r.y+(Math.random()-.5)*16,r.z+15,1,emberCols,{speed:24,rise:56,size:2.6,life:.6,glow:true});
       }
      }
     }
    }
    let ftWrite=0;
    for(let i=0;i<this.flyingTurrets.length;i++){
     const ft=this.flyingTurrets[i];
     ft.life-=dt;
     if(ft.life<=0||Math.hypot(ft.x-p.x,ft.y-p.y)>1800)continue;
     if(!ft.settled){
      ft.x+=ft.vx*dt;ft.y+=ft.vy*dt;ft.z+=ft.vz*dt;ft.vz-=340*dt;
      ft.angle+=ft.yawV*dt;ft.pitch+=ft.pitchV*dt;
      if(Math.abs(ft.x-camX)<=1200&&Math.abs(ft.y-camY)<=1200){
       if(Math.random()<dt*16)this.burst(ft.x,ft.y,ft.z,1,smokeCols,{speed:16,rise:18,size:11,life:1.1,smoke:true});
       if(Math.random()<dt*12)this.burst(ft.x,ft.y,ft.z,1,emberCols,{speed:28,rise:26,size:2.5,life:.45,glow:true});
      }
      const floor=this.world.heightAt(ft.x,ft.y)+7*ft.scale;
      if(ft.z<=floor){
       ft.z=floor;
       if(!ft.bounced){
        ft.bounced=true;
        ft.vz=Math.max(48,Math.abs(ft.vz)*.36);
        ft.vx*=.52;ft.vy*=.52;ft.yawV*=.55;ft.pitchV*=.48;
        this.burst(ft.x,ft.y,floor,8,dust,{speed:55,rise:32,size:15,life:1.2,smoke:true});
        this.burst(ft.x,ft.y,floor,6,emberCols,{speed:70,rise:48,size:2.6,life:.38,glow:true});
       } else {
        ft.settled=true;ft.vx=ft.vy=ft.vz=ft.yawV=ft.pitchV=0;
        ft.pitch=Math.cos(ft.pitch)>=0?clamp(Math.sin(ft.pitch)*.3,-.28,.28):Math.PI+clamp(Math.sin(ft.pitch)*.24,-.22,.22);
        this.burst(ft.x,ft.y,floor,5,dust,{speed:32,rise:18,size:12,life:.95,smoke:true});
       }
      }
     } else {
      ft.z=this.world.heightAt(ft.x,ft.y)+6*ft.scale;
     }
     this.flyingTurrets[ftWrite++]=ft;
    }
    this.flyingTurrets.length=ftWrite;
   } else {
    for(const r of this.wrecks){r.life-=dt;r.z=this.world.heightAt(r.x,r.y);}
   }
   let write=0;
   for(let i=0;i<this.particles.length;i++){
    const pt=this.particles[i];
    pt.life-=dt;
    if(pt.life<=0)continue;
    pt.x+=pt.vx*dt;pt.y+=pt.vy*dt;pt.z+=pt.vz*dt;
    if(pt.smoke){pt.vx*=1-dt*.4;pt.vy*=1-dt*.4;pt.vz*=1-dt*.5;pt.size+=dt*10;}
    else if(pt.casing){
     pt.spin=(pt.spin||0)+dt*26;
     pt.vz-=240*dt;
     const floor=this.world.heightAt(pt.x,pt.y)+.8;
     if(pt.z<floor){pt.z=floor;pt.vz*=-.55;pt.vx*=.72;pt.vy*=.72;}
    } else if(pt.debris){
     pt.vz-=185*dt;
     const floor=this.world.heightAt(pt.x,pt.y)+1;
     if(pt.z<floor){pt.z=floor;pt.vz*=-.34;pt.vx*=.62;pt.vy*=.62;}
    } else {
     pt.vz-=130*dt;
     const floor=this.world.heightAt(pt.x,pt.y)+1;
     if(pt.z<floor){pt.z=floor;pt.vz*=-.25;pt.vx*=.6;pt.vy*=.6;}
    }
    this.particles[write++]=pt;
   }
   this.particles.length=write;
   this.labels.forEach(l=>l.life-=dt);this.labels=this.labels.filter(l=>l.life>0);
   this.rings.forEach(r=>r.life-=dt);this.rings=this.rings.filter(r=>r.life>0);
   this.muzzles.forEach(m=>m.life-=dt);this.muzzles=this.muzzles.filter(m=>m.life>0);
   this.remains.forEach(r=>r.life-=dt);this.remains=this.remains.filter(r=>r.life>0);
   this.radarPings.forEach(rp=>rp.life-=dt);this.radarPings=this.radarPings.filter(rp=>rp.life>0);
   this.wrecks=this.wrecks.filter(r=>r.life>0&&Math.hypot(r.x-p.x,r.y-p.y)<2000);
   if(this.frame%90===0){
    for(const[key,m]of this.models)if(m.last<this.frame-900)this.models.delete(key);
    if(this.models.size>480){
     const sorted=[...this.models].sort((a,b)=>a[1].last-b[1].last);
     for(let i=0;i<sorted.length-420;i++)this.models.delete(sorted[i][0]);
    }
    for(const[key,t]of this.tiles)if(t.last<this.frame-240)this.tiles.delete(key);
    if(this.tiles.size>480){
     const sorted=[...this.tiles].sort((a,b)=>a[1].last-b[1].last);
     for(let i=0;i<sorted.length-440;i++)this.tiles.delete(sorted[i][0]);
    }
    this.lastTX=this.lastTY=NaN;this.lastTile=null;
   }
  }
  draw(dt){
   const w=this.world;
   if(w.state==='paused'){
    if(this.pausedRendered)return;
    this.pausedRendered=true;
   } else {
    this.pausedRendered=false;
   }
   const biome=w.biome||'desert', mood=this.currentMood();
   if(biome!==this.lastBiome||mood!==this.lastMood){
    this.lastBiome=biome;this.lastMood=mood;
    this.tiles.clear();this.lastTX=this.lastTY=NaN;this.lastTile=null;
   }
   this.update(dt);this.syncShadows();this.sky();this.ground();
   const cam=this.camera,style=this.biomeStyle();
   if(w.district&&w.state!=='intro')this.drawControlRing(w.district);
   const trackCol=style.track, iceTrack=pack(232,246,255), waterWake=pack(205,240,248);
   const pxW=w.player.x, pyW=w.player.y;
   for(const t of this.tracks){
    const tdx=t.x-pxW, tdy=t.y-pyW;
    if(tdx*tdx+tdy*tdy>115600)continue;
    const width=TankGeometry.WIDTH*(t.heavy?TankGeometry.SCALE:t.ifv?.98:t.scout?.92:1)*(t.wheeled?16.8:18);
    const dx=Math.sin(t.angle)*width,dy=Math.cos(t.angle)*width;
    const isIce=t.surface==='ice', isWater=t.surface==='water';
    const sz=isWater?7.2:t.wheeled?4.4:6;
    const al=isIce?.34:isWater?.24:t.wheeled?.20:.23;
    const col=isIce?iceTrack:isWater?waterWake:trackCol;
    this.splat(t.x-dx,t.y+dy,t.z+.8,sz,col,al,false,isWater);
    this.splat(t.x+dx,t.y-dy,t.z+.8,sz,col,al,false,isWater);
   }
   let farBuilds=0;
   const farLimit=3;
   const visibleObs=[];
   for(const o of w.obstacles){
    if(Math.abs(o.x-cam.x)>1700||Math.abs(o.y-cam.y)>1700)continue;
    const spanZ=o.broken?12:o.height+56,boundR=Math.hypot(o.w*.5+8,o.h*.5+8,spanZ*.5);
    const vis=this.sphereVisible(o.x,o.y,o.z+spanZ*.5,boundR,1550);
    if(!vis)continue;
    let entry=this.models.get(o.id);
    const rev=o.revision||0, oMood=o.mood||'';
    if(rev>0)this.hadTerrainDamage=true;
    if(!entry||entry.revision!==rev||entry.mood!==oMood){
     const isHero=o.kind==='breachWall'||o.kind==='waterTower'||o.kind==='radome'||o.kind==='pipeArch'||o.kind==='oilTank'||o.kind==='castleTower'||o.kind==='windmill'||o.kind==='bunker';
     const urgent=!!entry||rev>0||vis.d<360||(isHero&&vis.d<750);
     if(!urgent&&farBuilds>=farLimit)continue;
     if(!urgent)farBuilds++;
     entry={revision:rev,mood:oMood,model:Models.obstacle(o),last:this.frame};
     this.models.set(o.id,entry);
    }
    entry.last=this.frame;
    visibleObs.push({o,model:entry.model,d:vis.d});
   }
   // Front-to-back obstacle order populates depthBuffer early so occluded rear buildings reject cleanly.
   visibleObs.sort((a,b)=>a.d-b.d);
   for(let i=0;i<visibleObs.length;i++){const item=visibleObs[i];this.drawModel(item.model,item.o.x,item.o.y,item.o.z);}
   for (const plant of w.decor) {
    const isShrub=plant.kind==='grass'||plant.kind==='snowBush'||plant.kind==='bush';
    if (plant.broken) {
     if (!isShrub&&Math.abs(plant.x-cam.x)<820&&Math.abs(plant.y-cam.y)<820){
      const stumpCol=plant.kind==='cactus'?pack(109,131,65):pack(92,70,50);
      this.splat(plant.x,plant.y,plant.z+1.5,4.2*plant.size,stumpCol);
     }
     continue;
    }
    const maxD=isShrub?320:950;
    if (Math.abs(plant.x-cam.x)>maxD||Math.abs(plant.y-cam.y)>maxD) continue;
    const p=this.project(plant.x,plant.y,plant.z+20);
    if (!p||p.d>(isShrub?310:930)||p.x< -36||p.x>this.width+36) continue;
    const ground=Math.min(plant.z,this.terrain(plant.x,plant.y));
    if (!isShrub&&p.d<380) this.drawPlantShadow(plant,ground);
    const kind=plant.kind==='grass'&&plant.angle>3.2?'agave':plant.kind;
    const model=this.plants[kind]||this.plants.grass;
    this.drawModel(model,plant.x,plant.y,ground,model.scenery?0:plant.angle,plant.size);
   }
   for(const t of this.wrecks)this.drawTank(t,true);
   for(const ft of this.flyingTurrets){
    const gz=this.world.heightAt(ft.x,ft.y), alt=Math.max(0,ft.z-gz);
    if(alt<220){
     const shFade=clamp(1-alt/220,.08,1);
     this.splat(ft.x+alt*.22+5,ft.y+alt*.16+4,gz+.55,22*ft.scale*(.65+.35*shFade),style.shadow,.34*shFade,false,true);
    }
    const pz=(ft.model.centerZ||26)*ft.scale;
    const sp=Math.sin(ft.pitch),cp=Math.cos(ft.pitch),ca=Math.cos(ft.angle),sa=Math.sin(ft.angle);
    this.drawModel(ft.model,ft.x+sp*ca*pz,ft.y+sp*sa*pz,ft.z-cp*pz,ft.angle,ft.scale,{pitch:ft.pitch,charred:true});
   }
   for(const t of w.tanks)if(t.hp>0)this.drawTank(t);
   for(const r of this.remains){
    const remainCol=r.kind==='cactus'?pack(111,135,66):r.kind==='pineSnow'?pack(72,90,82):pack(102,78,54);
    const gz=this.world.heightAt(r.x,r.y)+2,ca=Math.cos(r.angle),sa=Math.sin(r.angle);
    for(let i=0;i<7;i++)this.splat(r.x+ca*i*3.8*r.size,r.y+sa*i*3.8*r.size,gz,4*r.size,remainCol);
   }
   for(const item of w.pickups){const z=item.z+12+Math.sin(this.time*3)*3;for(let i=-2;i<=2;i++){this.splat(item.x+i*3,item.y,z,4,pack(215,233,161));this.splat(item.x,item.y,z+i*3,4,pack(215,233,161));}}
   for (const s of w.shells) {
    if(s.auto){
     // High-speed glowing golden-orange 30mm / 20mm autocannon tracer bolts.
     const is20=s.weaponId==='coax20', length=is20?15:19;
     for(let i=0;i<6;i++){
      const back=i*length/5;
      const color=i===0?pack(255,254,230):pack(255,222-i*18,128-i*20);
      this.splat(s.x-s.dx*back,s.y-s.dy*back,s.z-s.dz*back,i<2?(is20?1.8:2.2):(is20?1.35:1.7),color,1-i*.14,false,i===0);
     }
     continue;
    }
    const isTow=s.weaponId==='tow';
    const length=s.guided?(isTow?26:23):s.he?30:32;
    const size=s.guided?(isTow?3.3:3.1):s.he?3.6:2.4;
    for(let i=0;i<9;i++) {
     const back=i*length/8;
     const color=isTow?pack(198-i*6,252-i*6,225-i*10):s.guided?pack(158-i*7,244-i*5,255-i*4):s.he?pack(255,180-i*12,78-i*8):pack(255,237-i*9,174-i*11);
     this.splat(s.x-s.dx*back,s.y-s.dy*back,s.z-s.dz*back,size,color,1-i*.09,false);
    }
   }
   const defaultRing=style.ring;
   for(const r of this.rings){
    const age=1-r.life/r.max,radius=age*r.size,col=r.color||defaultRing;
    for(let i=0;i<24;i++){const a=i*Math.PI/12;this.splat(r.x+Math.cos(a)*radius,r.y+Math.sin(a)*radius,r.z,6.5+age*9.5,col,(1-age)*.52,false,true);}
   }
   const camX=cam.x,camY=cam.y,pts=this.particles;
   for(let i=0;i<pts.length;i++){const pt=pts[i],dx=pt.x-camX,dy=pt.y-camY;pt.camDist=dx*dx+dy*dy;}
   pts.sort((a,b)=>b.camDist-a.camDist);
   for(let i=0;i<pts.length;i++){
    const pt=pts[i];
    const pCol=pt.casing&&Math.sin(pt.spin||0)>.45?pack(255,244,182):pt.color;
    this.splat(pt.x,pt.y,pt.z,pt.size,pCol,Math.min(1,pt.life/pt.max*(pt.smoke?.32:2)),!pt.smoke&&!pt.glow,pt.smoke||pt.glow);
   }
   for(const m of this.muzzles){
    const f=m.life/m.max;
    const dx=Math.cos(m.angle)*Math.cos(m.elevation),dy=Math.sin(m.angle)*Math.cos(m.elevation),dz=Math.sin(m.elevation);
    if(m.auto){
     const focus=m.player?1-this.ads*.35:1;
     this.splat(m.x,m.y,m.z,11*f*focus,pack(255,196,68),.5*f,false,true);
     for(let i=3;i>=0;i--){const d=i*3*f;this.splat(m.x+dx*d,m.y+dy*d,m.z+dz*d,(2.2+i*1.1)*f*focus,pack(255,220+i*8,108+i*28),Math.min(1,f*2.2),false,true);}
     this.splat(m.x+dx*4,m.y+dy*4,m.z+dz*4,3.8*f*focus,pack(255,254,230),1,false,true);
     continue;
    }
    const focus=(m.player?1-this.ads*.3:1)*(m.he?1.24:m.light?.86:1);
    const ventScale=m.heavy?1.62:m.light?.95:1.15;
    this.splat(m.x,m.y,m.z,24*f*focus,pack(255,145,26),.48*f,false,true);
    // Wider twin side-vent muzzle brake blasts (extra wide on M-02 heavy T-brake).
    if(!m.player||this.ads<.5)for(const side of[-1,1])for(let i=3;i>=1;i--){const lateral=side*i*6.5*ventScale*f*focus;this.splat(m.x+dx*6*f-Math.sin(m.angle)*lateral,m.y+dy*6*f+Math.cos(m.angle)*lateral,m.z+3*f,(15-i*2)*f*focus*(m.heavy?1.15:1),pack(255,235-i*24,170-i*40),Math.min(1,f*2),false,true);}
    for(let i=6;i>=0;i--){const d=i*4*f,size=(3+Math.sin(i/7*Math.PI)*8.5)*f*focus;this.splat(m.x+dx*d,m.y+dy*d,m.z+dz*d,size,pack(255,166+i*9,40+i*19),Math.min(1,f*2),false,true);}
    this.splat(m.x+dx*5,m.y+dy*5,m.z+dz*5,5.5*f*focus,pack(255,255,220),1,false,true);
   }
   const c=this.ctx;c.setTransform(1,0,0,1,0,0);c.putImageData(this.image,0,0);this.aimPoint=this.getAimPoint();
   const multiSmoke=w.smokes.length>=2;
   for (const cloud of w.smokes) this.drawSmokeCloud(cloud,multiSmoke);
   if(dt>0&&this.shakeEnabled&&this.shake>.15){const s=this.shake*(this.ads>.5?.4:1),dx=(Math.random()-.5)*s,dy=(Math.random()-.5)*s;c.drawImage(this.canvas,dx,dy);}
   this.drawWeather(c);
   this.gunAim=w.state==='playing'&&w.player.hp>0?this.getGunAim():null;
   this.drawHUD();
  }
  drawWeather(c){
   const mood=this.currentMood();
   if(mood!=='blizzard'&&mood!=='morning'&&mood!=='sunset')return;
   const w=this.width, h=this.height, t=this.time;
   const yawShift=this.camera.yaw*.36, pitchShift=this.camera.pitch*.42;
   c.save();
   if(mood==='blizzard'){
    // Live drifting/swirling arctic snowflakes + faint diagonal blizzard flurries (<0.1ms/frame).
    for(let i=0;i<WEATHER_FLAKES.length;i++){
     const fl=WEATHER_FLAKES[i];
     const fx=(((fl.u-yawShift*(.65+fl.size*.22)+t*fl.drift+Math.sin(t*1.7+fl.phase)*.018)%1)+1)%1;
     const fy=(((fl.v+pitchShift*.5+t*fl.speed)%1)+1)%1;
     const sz=fl.size*(w/960);
     c.fillStyle=i%3===0?`rgba(208,236,255,${fl.alpha.toFixed(2)})`:`rgba(244,250,255,${fl.alpha.toFixed(2)})`;
     c.fillRect(fx*w,fy*h,sz,sz);
    }
    c.strokeStyle='rgba(220,238,252,.18)';c.lineWidth=1;
    c.beginPath();
    for(let i=0;i<8;i++){
     const fl=WEATHER_FLAKES[i*7];
     const fx=(((fl.u-yawShift+t*(fl.drift*2.4-.28))%1)+1)%1*w;
     const fy=(((fl.v+t*(fl.speed*1.65))%1)+1)%1*h;
     c.moveTo(fx,fy);c.lineTo(fx-14*(w/960),fy+10*(h/600));
    }
    c.stroke();
   } else if(mood==='morning'){
    // Gentle sunlit golden morning pollen / floating leaf motes.
    for(let i=0;i<24;i++){
     const fl=WEATHER_FLAKES[i*2];
     const fx=(((fl.u-yawShift*.5+t*(fl.drift*.35)+Math.sin(t*.9+fl.phase)*.022)%1)+1)%1;
     const fy=(((fl.v+pitchShift*.35-t*(fl.speed*.14)+Math.cos(t*.7+fl.phase)*.016)%1)+1)%1;
     const al=fl.alpha*(.42+.32*Math.sin(t*1.9+fl.phase));
     const sz=(1.4+fl.size*.55)*(w/960);
     c.fillStyle=i%3===0?`rgba(218,238,154,${al.toFixed(2)})`:`rgba(255,244,186,${al.toFixed(2)})`;
     c.fillRect(fx*w,fy*h,sz,sz);
    }
   } else {
    // Subtle warm golden-copper sunset dust motes catching low dusk light.
    for(let i=0;i<18;i++){
     const fl=WEATHER_FLAKES[i*3];
     const fx=(((fl.u-yawShift*.55+t*(fl.drift*.45-.03))%1)+1)%1;
     const fy=(((fl.v+pitchShift*.35+Math.sin(t*.8+fl.phase)*.014)%1)+1)%1;
     const al=fl.alpha*(.32+.22*Math.sin(t*1.6+fl.phase));
     const sz=(1.3+fl.size*.45)*(w/960);
     c.fillStyle=`rgba(255,196,128,${al.toFixed(2)})`;
     c.fillRect(fx*w,fy*h,sz,sz);
    }
   }
   c.restore();
  }
  drawSmokeCloud(cloud,multiSmoke=false) {
   const radius=cloud.radius, height=18+radius*.34, middle=cloud.z+27;
   const cam=this.camera, age=cloud.maxLife-cloud.life, fade=Math.min(1,cloud.life/.7);
   const plane=(cloud.x-cam.x)*this.cy*this.cp+(cloud.y-cam.y)*this.sy*this.cp+(middle-cam.z)*this.sp;
   if (plane+radius<3||plane-radius>1850) return;
   const coarse=multiSmoke||plane>450;
   const canvas=coarse&&this.smokeCoarseCanvas?this.smokeCoarseCanvas:this.smokeCanvas;
   const sctx=coarse&&this.smokeCoarseContext?this.smokeCoarseContext:this.smokeContext;
   const target=coarse&&this.smokeCoarseImage?this.smokeCoarseImage:this.smokeImage;
   const sw=target.width, sh=target.height, data=target.data;
   const stepX=this.width/sw,stepY=this.height/sh;
   let left=0,right=sw,top=0,bottom=sh;
   if (plane>radius+3) {
    const p=this.project(cloud.x,cloud.y,middle), extent=this.f*radius/(plane-radius);
    left=Math.max(0,Math.floor((p.x-extent)/stepX));right=Math.min(sw,Math.ceil((p.x+extent)/stepX));
    top=Math.max(0,Math.floor((p.y-extent)/stepY));bottom=Math.min(sh,Math.ceil((p.y+extent)/stepY));
   }
   if (left>=right||top>=bottom) return;
   data.fill(0);
   const farOctave=plane>520;
   const ox=(cam.x-cloud.x)/radius,oy=(cam.y-cloud.y)/radius,oz=(cam.z-middle)/height;
   const originSq=ox*ox+oy*oy+oz*oz-1;
   for (let y=top;y<bottom;y++) {
    const py=(y+.5)*stepY, up=(this.height*.5-py)/this.f;
    const forward=this.cp-this.sp*up, dz=(this.sp+this.cp*up)/height;
    for (let x=left;x<right;x++) {
     const px=(x+.5)*stepX, side=(px-this.width*.5)/this.f;
     const dx=(forward*this.cy-side*this.sy)/radius,dy=(forward*this.sy+side*this.cy)/radius;
     const a=dx*dx+dy*dy+dz*dz,b=ox*dx+oy*dy+oz*dz,disc=b*b-a*originSq;
     if (disc<=0) continue;
     const root=Math.sqrt(disc), entry=Math.max(0,(-b-root)/a);
     const sceneDepth=this.depth[Math.floor(py)*this.width+Math.floor(px)];
     const span=Math.min(sceneDepth,(-b+root)/a)-entry;
     if (span<=0) continue;
     const sample=entry+span*.38;
     const wx=(ox+dx*sample)*radius,wy=(oy+dy*sample)*radius,wz=(oz+dz*sample)*height;
     const billow=noise(wx/38+age*.15,wy/43+wz/36-age*.18);
     const drift=farOctave?.5:noise(wy/20-age*.24,wz/24+wx/45+8);
     const crest=clamp(wz/height+.15,0,1);
     const fringe=.1+(1-billow)*.25+crest*crest*(.3+(1-drift)*2.7);
     const density=Math.max(0,span/radius*(.45+billow*3.4+drift*.8)-fringe);
     const light=clamp(.20+billow*.64+drift*.20+wz/height*.21,0,1);
     const index=(y*sw+x)*4;
     data[index]=126+83*light;data[index+1]=134+78*light;data[index+2]=127+70*light;
     data[index+3]=252*(1-Math.exp(-density))*fade;
    }
   }
   const spanX=right-left,spanY=bottom-top;
   sctx.putImageData(target,0,0,left,top,spanX,spanY);
   this.ctx.imageSmoothingEnabled=true;
   this.ctx.drawImage(canvas,left,top,spanX,spanY,left*stepX,top*stepY,spanX*stepX,spanY*stepY);
   this.ctx.imageSmoothingEnabled=false;
  }
  getGunAim() {
   const player=this.world.player;
   const {origin,dir,blocked}=this.world.gunLine(player);
   const aim=this.world.ray(origin,dir,2150,true,player);
   return {...aim,blocked};
  }
  drawGunAim(c,unit,vw,vh) {
   const mark=this.gunAim;
   if(!mark)return;
   const at=this.project(mark.x,mark.y,mark.z);
   const cx=vw*.5,cy=vh*.5;
   const turn=Math.abs(this.world.player.aimError||0)>.037;
   const bearing=angleDelta(this.camera.yaw,this.world.player.turret);
   const x=clamp(at?at.x/unit:cx+Math.sign(bearing)*vw,12,vw-12);
   const y=clamp(at?at.y/unit:cy,34,vh-36);
   if(!turn&&!mark.blocked&&Math.hypot(x-cx,y-cy)<5)return;
   c.save();
   c.lineWidth=1.2;c.strokeStyle=mark.blocked?'#ff9e76':'#ffda8d';
   c.shadowColor='#1e2827';c.shadowBlur=3;
   c.beginPath();c.arc(x,y,4.3,0,Math.PI*2);c.stroke();
   c.beginPath();c.moveTo(x-7,y);c.lineTo(x-4.3,y);c.moveTo(x+4.3,y);c.lineTo(x+7,y);c.stroke();
   if(mark.blocked){
    c.strokeStyle='#ffb395';c.beginPath();c.moveTo(x-2.5,y-2.5);c.lineTo(x+2.5,y+2.5);
    c.moveTo(x+2.5,y-2.5);c.lineTo(x-2.5,y+2.5);c.stroke();
   }
   c.restore();
  }
  drawDamageCue(c,cx,cy) {
   if(!(this.damageCue>0))return;
   const a=angleDelta(this.camera.yaw,this.damageBearing)-Math.PI/2;
   const radius=Math.min(65,cy*.53);
   c.save();c.globalAlpha=Math.min(1,this.damageCue*1.7);
   c.strokeStyle='#ff9675';c.shadowColor='#421d1e';c.shadowBlur=5;c.lineCap='round';c.lineWidth=2.4;
   c.beginPath();c.arc(cx,cy,radius,a-.25,a+.25);c.stroke();
   c.restore();
  }
  drawControlRing(district) {
   const point=district.point;
   if(Math.hypot(point.x-this.camera.x,point.y-this.camera.y)>1350+point.radius)return;
   if(this.ringPoint!==point){
    this.ringPoint=point;
    this.ringSamples=[];
    for(let i=0;i<192;i++){
     if(i%8===7)continue;
     const angle=i*Math.PI/96;
     this.ringSamples.push({x:point.x+Math.cos(angle)*point.radius,y:point.y+Math.sin(angle)*point.radius});
    }
   }
   const color=district.leader===0?pack(125,218,222):district.leader===1?pack(249,153,94):pack(245,218,160);
   for(const p of this.ringSamples)this.splat(p.x,p.y,this.terrain(p.x,p.y)+.54,9,color,.66,false,true);
  }
  drawObjective(c,unit,vw,vh,placed=null) {
   const district=this.world.district;
   if(!district)return;
   const point=district.point,player=this.world.player,d=Math.hypot(point.x-player.x,point.y-player.y);
   const at=this.project(point.x,point.y,this.world.heightAt(point.x,point.y)+83);
   const delta=angleDelta(this.camera.yaw,Math.atan2(point.y-player.y,point.x-player.x));
   const visible=at&&at.x/unit>32&&at.x/unit<vw-32&&at.y/unit>94&&at.y/unit<vh-55;
   const x=visible?at.x/unit:at&&at.x/unit>33&&at.x/unit<vw-33?vw*.5:delta>=0?vw-32:32;
   const y=visible?at.y/unit:94;
   const color=district.leader===0?'#9beded':district.leader===1?'#ffb27d':'#f5d08d';
   c.save();c.textAlign='center';c.font='bold 8px "Microsoft YaHei",sans-serif';c.strokeStyle=color;c.lineWidth=1;
   const range=d<=point.radius?'圈内':Math.round(d*.1)+' m';
   const name=point.name||'镇口';
   const label=(visible?'':delta>=0?'› ':'‹ ')+name+'  '+range;
   const width=c.measureText(label).width+12;
   c.fillStyle='#182826df';c.fillRect(x-width*.5,y-14,width,13);c.fillStyle=color;c.fillText(label,x,y-4);
   if(visible){c.beginPath();c.moveTo(x,y+1);c.lineTo(x+3.4,y+4.4);c.lineTo(x,y+7.8);c.lineTo(x-3.4,y+4.4);c.closePath();c.stroke();}
   if(placed)placed.push({x,y:y-6,hw:width*.5+8,hh:14});
   c.restore();
  }
  drawLandmarks(c,unit,vw,vh,placed=null) {
   const district=this.world.district;
   if(!district||this.ads>.46)return;
   const player=this.world.player;
   c.save();c.font='bold 7px "Microsoft YaHei",sans-serif';c.textAlign='center';
   for(const site of district.markers){
    if(site.kind==='point')continue;
    const distance=Math.hypot(site.x-player.x,site.y-player.y);
    if(distance>570)continue;
    const isWall=site.kind==='breach';
    const at=this.project(site.x,site.y,this.world.heightAt(site.x,site.y)+(isWall?59:151));
    if(!at)continue;
    const x=at.x/unit,y=at.y/unit;
    if(x<45||x>vw-45||y<83||y>vh-58||Math.hypot(x-vw/2,y-vh/2)<23)continue;
    const baseName=site.name||'断墙巷';
    const label=isWall?(district.open?baseName+' · 已通行':baseName+' · 可轰开'):baseName;
    const color=isWall?district.open?'#ace9bf':'#f5d08d':'#b9edeb',w=c.measureText(label).width+10;
    c.fillStyle='#1d312ddc';c.fillRect(x-w/2,y-10,w,12);c.fillStyle=color;c.fillText(label,x,y-2);
    if(placed)placed.push({x,y:y-4,hw:w*.5+8,hh:13});
   }
   c.restore();
  }
  drawLockBracket(c,unit) {
   this._lockBox=null;
   const player=this.world.player, spec=this.activeWeaponSpec(player);
   if (player.hp<=0||spec.ammo!=='atgm'||!player.lockId) return;
   const target=this.world.enemies.find(t=>t.id===player.lockId);
   if (!target) return;
   const p=this.project(target.x,target.y,target.z+19);
   if (!p) return;
   const lockNeeded=spec.lockTime||player.lockDuration||player.lockTimeLimit||COMBAT.lockTime;
   const x=p.x/unit,y=p.y/unit, progress=clamp(player.lockTime/lockNeeded,0,1);
   const size=clamp(p.scale*37/unit,12,60)+(1-progress)*7;
   const color=progress>=1?'#a4ffd4':'#ffd392';
   c.save();c.lineWidth=1.1;c.strokeStyle=color;c.shadowColor='#132922';c.shadowBlur=3;
   c.beginPath();
   for(const sx of [-1,1]) for(const sy of [-1,1]) {
    c.moveTo(x+sx*(size-6),y+sy*size*.67);c.lineTo(x+sx*size,y+sy*size*.67);
    c.lineTo(x+sx*size,y+sy*(size*.67-6));
   }
   c.stroke();
   const label=progress>=1?'已锁定':'锁定 '+Math.round(progress*100)+'%';
   const bar=this.project(target.x,target.y,target.z+52);
   const baseline=Math.min(y-size*.67,bar?bar.y/unit:Infinity)-4;
   c.font='8px "Microsoft YaHei",sans-serif';c.textAlign='center';
   const labelWidth=c.measureText(label).width+6;
   c.shadowBlur=0;c.fillStyle='#18322bd9';c.fillRect(x-labelWidth/2,baseline-9,labelWidth,11);
   c.fillStyle=color;c.fillText(label,x,baseline);
   this._lockBox={x,y:baseline,w:labelWidth,target};
   c.restore();
  }
  drawGunnerOptic(c,vw,vh,cx,cy,spec) {
   const a=clamp((this.ads-.3)/.6,0,1);
   c.save();
   c.globalAlpha=a;
   const border=Math.max(6,Math.min(vw,vh)*.022);
   // Subtle optical outer lens vignette without darkening HUD legibility.
   const lensR=Math.max(vw,vh)*.58;
   const vig=c.createRadialGradient(cx,cy,Math.min(vw,vh)*.26,cx,cy,lensR);
   vig.addColorStop(0,'rgba(10,18,15,0)');
   vig.addColorStop(.72,'rgba(10,18,15,.18)');
   vig.addColorStop(1,'rgba(8,14,12,.68)');
   c.fillStyle=vig;c.fillRect(0,0,vw,vh);
   // Bezel bars + crisp chamfered optic aperture frame.
   c.fillStyle='#0d1612';
   c.fillRect(0,0,vw,border);c.fillRect(0,vh-border,vw,border);
   c.fillRect(0,0,border,vh);c.fillRect(vw-border,0,border,vh);
   c.strokeStyle='#2c3528';c.lineWidth=2;
   c.strokeRect(border+2.5,border+2.5,vw-border*2-5,vh-border*2-5);
   // Subtle curved optical lens arcs flanking the gunner reticle.
   const arcR=Math.min(vw*.41,vh*.43);
   c.strokeStyle='rgba(227,229,185,.22)';c.lineWidth=1;
   c.beginPath();c.arc(cx,cy,arcR,-.48,.48);c.stroke();
   c.beginPath();c.arc(cx,cy,arcR,Math.PI-.48,Math.PI+.48);c.stroke();
   // Stadiametric mil reticle & ballistic drop ladder.
   c.strokeStyle='#e3e5b9';c.lineWidth=1;
   c.shadowColor='rgba(12,22,18,.75)';c.shadowBlur=2;
   const hSpan=Math.min(82,vw*.24);
   c.beginPath();
   c.moveTo(cx-hSpan,cy);c.lineTo(cx-12,cy);
   c.moveTo(cx+12,cy);c.lineTo(cx+hSpan,cy);
   c.moveTo(cx,cy-32);c.lineTo(cx,cy-12);
   c.moveTo(cx,cy+12);c.lineTo(cx,cy+68);
   for(let i=1;i<=4;i++){
    const dx=i*16, tick=i%2===0?4.5:2.5;
    if(dx>hSpan-3)break;
    c.moveTo(cx-dx,cy-tick);c.lineTo(cx-dx,cy+tick);
    c.moveTo(cx+dx,cy-tick);c.lineTo(cx+dx,cy+tick);
   }
   for(let i=1;i<=4;i++){
    const dy=i*13, half=i%2===0?6.5:4;
    c.moveTo(cx-half,cy+dy);c.lineTo(cx+half,cy+dy);
   }
   c.stroke();
   // Stadiametric rangefinder funnel curve in the lower-right optic quadrant.
   if(hSpan>=56&&vh>=210){
    c.strokeStyle='rgba(227,229,185,.62)';c.lineWidth=.9;
    c.beginPath();
    c.moveTo(cx+22,cy+50);c.lineTo(cx+62,cy+50);
    c.moveTo(cx+24,cy+22);
    c.quadraticCurveTo(cx+36,cy+37,cx+62,cy+44);
    for(const [rx,ry] of [[28,28],[38,37],[50,41]]){
     c.moveTo(cx+rx,cy+50);c.lineTo(cx+rx,cy+ry);
    }
    c.stroke();
   }
   c.font='6px monospace';c.fillStyle='rgba(232,228,189,.78)';
   c.textAlign='center';
   if(hSpan>=36){c.fillText('8',cx-32,cy-6);c.fillText('8',cx+32,cy-6);}
   if(hSpan>=68){c.fillText('16',cx-64,cy-6);c.fillText('16',cx+64,cy-6);}
   c.textAlign='left';
   c.fillText('4',cx+9,cy+28);c.fillText('8',cx+9,cy+54);
   // Non-overlapping telemetry row positioned well above .right-hud / #smoke & bottom toasts on all viewports.
   const tall=vh>=260;
   const opticY=tall?Math.min(cy+82,vh-border-96):Math.min(cy+52,vh-border-42);
   const span=tall?Math.min(114,vw*.28):Math.min(88,vw*.24);
   const cal=spec?.caliber||'105 MM';
   const calLabel=cal.length>6?`2.0× / ${cal}`:`2.0×   /   ${cal}`;
   c.font='7px monospace';c.fillStyle='#e8e4bd';
   c.textAlign='left';c.fillText('GUNNER OPTIC',cx-span,opticY);
   c.textAlign='right';c.fillText(calLabel,cx+span,opticY);
   // Live dynamic weapon pill badge colored by ammo class (ap / atgm / he / auto).
   const shellText=spec?.short||spec?.name||'AP 穿甲';
   const ammo=spec?.ammo||'ap';
   const shellCol=ammo==='auto'?'#ffd479':ammo==='he'?'#ff9f6e':ammo==='atgm'?'#9ef4e8':'#f3dfa8';
   c.font='bold 7px "Microsoft YaHei",sans-serif';c.textAlign='center';
   const badgeW=c.measureText(shellText).width+10;
   const badgeY=(tall&&span>=94)?opticY:cy-42;
   c.shadowBlur=0;
   c.fillStyle='#12211cd9';c.fillRect(cx-badgeW*.5,badgeY-8.5,badgeW,11);
   c.strokeStyle=shellCol;c.lineWidth=.8;c.strokeRect(cx-badgeW*.5,badgeY-8.5,badgeW,11);
   c.fillStyle=shellCol;c.fillText(shellText,cx,badgeY-.5);
   c.restore();
  }
  drawHUD(){
   const safeCssW=Math.max(1,this.cssWidth||this.width);
   const unit=this.width/Math.min(640,safeCssW/(safeCssW<600?1.3:2));
   const vw=this.width/unit,vh=this.height/unit;
   const projectHUD=(...a)=>{const p=this.project(...a);return p?{x:p.x/unit,y:p.y/unit,d:p.d}:null;};
   const c=this.ctx,w=this.world,cx=vw/2,cy=vh/2;
   if(w.state==='intro')return;
   c.save();c.scale(unit,unit);c.textAlign='center';c.font='7px monospace';c.lineWidth=1;
   // Floating compass replaces all navigation chrome.
   const heading=((this.lookYaw*180/Math.PI)%360+360)%360;
   for(let i=-5;i<=5;i++){
    const degree=Math.round(heading/10)*10+i*10,x=cx+((degree-heading)/10)*19;
    c.globalAlpha=1-Math.abs(x-cx)/120;c.strokeStyle='#eee9ce';
    c.beginPath();c.moveTo(x,14);c.lineTo(x,i%3===0?20:17);c.stroke();
    if(i%3===0){c.fillStyle='#f3edce';c.fillText(String((degree+360)%360).padStart(3,'0'),x,29);}
   }
   c.globalAlpha=1;c.fillStyle='#f3bd70';c.fillRect(cx-1,8,2,5);
   const spec=this.activeWeaponSpec(w.player);
   if(this.ads>.3)this.drawGunnerOptic(c,vw,vh,cx,cy,spec);
   // Crisp reticle readiness feedback: green/amber on enemy tank, orange X when muzzle blocked, reload arc.
   const isAutoWep=spec.ammo==='auto';
   const autoReloading=isAutoWep&&(w.player.autoReloadLeft||0)>0;
   const ready=isAutoWep?(!autoReloading&&(w.player.autoCd||0)<.05):(w.player.cd<.05);
   const aimedTank=this.aimPoint?.hit?.tank;
   const onEnemy=!!aimedTank&&aimedTank.team!==w.player.team&&aimedTank.hp>0;
   const onAlly=!!aimedTank&&aimedTank.team===w.player.team&&aimedTank.hp>0;
   const muzzleBlocked=!!this.gunAim?.blocked;
   const range=this.aimPoint?Math.round(Math.hypot(this.aimPoint.x-w.player.x,this.aimPoint.y-w.player.y)*.1):0;
   const col=muzzleBlocked?'#ff9e76':onEnemy?(ready?'#9bf5ba':'#ffd482'):onAlly?'#88d7dd':(ready?(isAutoWep?'#ffe5a3':'#f1edce'):'#d8ac78');
   const gap=7+w.player.recoil*7;
   c.strokeStyle=col;c.lineWidth=1;
   c.beginPath();
   c.moveTo(cx-gap-5,cy);c.lineTo(cx-gap,cy);c.moveTo(cx+gap,cy);c.lineTo(cx+gap+5,cy);
   c.moveTo(cx,cy-gap-5);c.lineTo(cx,cy-gap);c.moveTo(cx,cy+gap);c.lineTo(cx,cy+gap+5);
   c.stroke();
   if(autoReloading){
    const total=spec.reload||COMBAT.autoReload||1.8;
    const prog=clamp(1-w.player.autoReloadLeft/total,0,1);
    c.strokeStyle='rgba(255,212,121,.84)';c.lineWidth=1.2;
    c.beginPath();c.arc(cx,cy,10.5,-Math.PI*.5,-Math.PI*.5+prog*Math.PI*2);c.stroke();
   } else if(!isAutoWep&&!ready&&w.player.reloadTotal>0){
    const prog=clamp(1-w.player.cd/w.player.reloadTotal,0,1);
    c.strokeStyle='rgba(241,210,138,.78)';c.lineWidth=1.1;
    c.beginPath();c.arc(cx,cy,10.5,-Math.PI*.5,-Math.PI*.5+prog*Math.PI*2);c.stroke();
   }
   if(muzzleBlocked){
    c.strokeStyle='#ff9e76';c.lineWidth=1.2;
    c.beginPath();c.moveTo(cx-2.6,cy-2.6);c.lineTo(cx+2.6,cy+2.6);c.moveTo(cx+2.6,cy-2.6);c.lineTo(cx-2.6,cy+2.6);c.stroke();
   } else {
    c.fillStyle=col;c.fillRect(cx-.5,cy-.5,1.2,1.2);
   }
   c.font='7px monospace';c.fillStyle=col;
   const rangeText=`${String(range).padStart(3,'0')} m`;
   const maxBelt=w.player.autoMaxAmmo||spec.mag||COMBAT.autoMag||12;
   const curBelt=w.player.autoAmmo??maxBelt;
   const beltText=autoReloading?'换弹中':`${curBelt}/${maxBelt}`;
   const calTag=spec.id==='coax20'?'20mm':'30mm';
   if(this.ads>.3){
    c.save();c.textAlign='right';c.shadowColor='rgba(12,22,18,.8)';c.shadowBlur=2;
    c.fillText(rangeText,cx-16,cy+29);
    if(isAutoWep){
     c.font='bold 7px "Microsoft YaHei",monospace';
     c.fillStyle=autoReloading?'#ffb474':'#ffd479';
     c.fillText(autoReloading?`换弹 ${w.player.autoReloadLeft.toFixed(1)}s`:`弹链 ${beltText}`,cx-16,cy+39);
    }
    c.restore();
   } else {
    c.textAlign='center';c.fillText(rangeText,cx,cy+31);
    if(isAutoWep){
     c.save();c.font='bold 7px "Microsoft YaHei",monospace';
     c.shadowColor='rgba(12,22,18,.8)';c.shadowBlur=2;
     c.fillStyle=autoReloading?'#ffb474':'#ffd479';
     c.fillText(autoReloading?`换弹 ${w.player.autoReloadLeft.toFixed(1)}s`:`${calTag} ${beltText}`,cx,cy+41);
     c.restore();
    }
   }
   c.textAlign='center';
   if(w.player.hp>0&&(w.player.trackDamageLeft||0)>0){
    const ty=this.ads>.3?(vh>=260?cy-46:cy-55):(isAutoWep?cy+53:cy+44);
    const tLabel='履带受损 '+w.player.trackDamageLeft.toFixed(1)+'s';
    c.font='bold 7.5px "Microsoft YaHei",sans-serif';
    const tw=c.measureText(tLabel).width+10;
    c.fillStyle='#2a1a14d4';c.fillRect(cx-tw*.5,ty-8.5,tw,11.5);
    c.strokeStyle='#ff9e5caa';c.lineWidth=.8;c.strokeRect(cx-tw*.5,ty-8.5,tw,11.5);
    c.fillStyle='#ffba7a';c.fillText(tLabel,cx,ty);
   }
   const placed=[];
   this.drawObjective(c,unit,vw,vh,placed);
   this.drawLandmarks(c,unit,vw,vh,placed);
   this.drawGunAim(c,unit,vw,vh);
   this.drawDamageCue(c,cx,cy);
   for(const e of w.enemies){
    if(w.smokes.length&&w.smokeBetween(this.camera,{x:e.x,y:e.y,z:e.z+20}))continue;
    const p=projectHUD(e.x,e.y,e.z+52);
    if(!p||p.x<12||p.x>vw-12||p.y<35||p.y>vh-40)continue;
    const ix=clamp(Math.round(p.x*unit),0,this.width-1),iy=clamp(Math.round(p.y*unit),0,this.height-1);
    if(this.depth[iy*this.width+ix]<p.d-25)continue;
    const nearReticle=Math.hypot(p.x-cx,p.y-cy)<70;
    if(nearReticle||e.windup>0){
     c.globalAlpha=.8;c.fillStyle='#182b25b3';c.fillRect(p.x-12,p.y,24,2);
     c.fillStyle=e.windup>0?'#ffd6a0':'#d18b57';c.fillRect(p.x-12,p.y,24*e.hp/e.maxHp,2);
     c.globalAlpha=1;if(e.windup>0){c.fillStyle='#ffcf92';c.fillText('!',p.x,p.y-5);}
    }
   }
   for(const t of w.allies){const q=projectHUD(t.x,t.y,t.z+58);if(!q||q.d>1000)continue;c.fillStyle='#8ce6ed';c.fillRect(q.x-2,q.y-2,4,4);}
   this.drawLockBracket(c,unit);
   const alive=w.player.hp>0;
   let hitKindY=NaN;
   if(alive&&this.hitMarker>0){
    const tier=this.hitTier||'normal';
    const prog=clamp(1-this.hitMarker/Math.max(.01,this.hitMarkerMax||.35),0,1);
    const pop=prog<.18?(prog/.18):Math.max(0,1-(prog-.18)*1.9);
    const alpha=Math.min(1,this.hitMarker*4.5);
    c.save();c.globalAlpha=alpha;c.lineCap='round';
    const isKill=tier==='kill', isCrit=tier==='crit', isSide=tier==='side', isAutoH=tier==='auto';
    const mainCol=isKill?'#ff5a45':isCrit?'#ff9c42':isSide?'#ffbe66':isAutoH?'#ffe6a3':'#f7edbc';
    const inner=isKill?5.2+pop*6.0:isCrit?5.2+pop*5.2:isSide?5.0+pop*4.2:isAutoH?4.2+pop*2.5:4.8+pop*3.5;
    const outer=isKill?14.5+pop*8.5:isCrit?13.0+pop*7.2:isSide?11.8+pop*6.0:isAutoH?8.8+pop*3.5:10.5+pop*5.0;
    c.strokeStyle=mainCol;c.lineWidth=isKill?2.6:isCrit?2.2:isSide?2.0:isAutoH?1.3:1.6;
    c.shadowColor='rgba(12,20,16,.85)';c.shadowBlur=3;
    c.beginPath();
    for(const[x,y]of[[-1,-1],[1,-1],[-1,1],[1,1]]){c.moveTo(cx+x*inner,cy+y*inner);c.lineTo(cx+x*outer,cy+y*outer);}
    c.stroke();
    if(isCrit){
     // Double-chevron inner fiery gold highlight for rear armor crits.
     const cIn=inner-2.2,cOut=inner+3.2;
     c.strokeStyle='#fff0b4';c.lineWidth=1.2;c.beginPath();
     for(const[x,y]of[[-1,-1],[1,-1],[-1,1],[1,1]]){c.moveTo(cx+x*cIn,cy+y*cIn);c.lineTo(cx+x*cOut,cy+y*cOut);}
     c.stroke();
    } else if(isKill){
     // Gold core arms + expanding kill-confirm shock ring.
     c.strokeStyle='#ffd875';c.lineWidth=1.2;c.beginPath();
     for(const[x,y]of[[-1,-1],[1,-1],[-1,1],[1,1]]){c.moveTo(cx+x*(inner-1),cy+y*(inner-1));c.lineTo(cx+x*(outer-2.5),cy+y*(outer-2.5));}
     c.stroke();
     c.globalAlpha=alpha*(1-prog)*.92;
     c.strokeStyle='#ff9a62';c.lineWidth=1.6;
     c.beginPath();c.arc(cx,cy,8+prog*20,0,Math.PI*2);c.stroke();
     c.globalAlpha=alpha;
    }
    if(this.hitKind){
     hitKindY=cy-28-pop*3;
     c.font=isKill||isCrit?'bold 9.5px "Microsoft YaHei",sans-serif':'bold 8.5px "Microsoft YaHei",sans-serif';
     c.shadowBlur=0;c.lineJoin='round';c.lineWidth=2.4;c.strokeStyle='rgba(10,18,15,.88)';
     c.strokeText(this.hitKind,cx,hitKindY);
     c.fillStyle=isKill?'#ffd482':mainCol;
     c.fillText(this.hitKind,cx,hitKindY);
    }
    c.restore();
   }
   const lockBox=this._lockBox;
   if(Number.isFinite(hitKindY))placed.push({x:cx,y:hitKindY,hw:32,hh:12.5});
   if(lockBox)placed.push({x:lockBox.x,y:lockBox.y-4,hw:lockBox.w*.5+12,hh:13});
   if(alive)for(const l of this.labels){
    const age=(l.maxLife||1.3)-l.life;
    const popAge=l.popTime!==undefined?Math.max(0,this.time-l.popTime):age;
    const popScale=popAge<.14?1+(1-popAge/.14)*(l.crit?.42:l.burst?.34:.25):1;
    const nearLocked=lockBox?.target&&Math.hypot(l.x-lockBox.target.x,l.y-lockBox.target.y)<80;
    const worldZ=nearLocked?Math.max(l.z+20,lockBox.target.z+56):l.z;
    const p=projectHUD(l.x,l.y,worldZ+age*16);
    if(!p)continue;
    let lx=p.x+(l.ox||0), ly=p.y;
    if(lockBox&&Math.abs(lx-lockBox.x)<lockBox.w*.5+34&&Math.abs(ly-(lockBox.y-4))<16){
     ly=lockBox.y-16;
     if(Math.abs(lx-lockBox.x)<14)lx+=l.ox>=0?18:-18;
    }
    c.font=l.crit?'bold 10px "Microsoft YaHei",sans-serif':'bold 9px "Microsoft YaHei",sans-serif';
    const lHalf=Math.max(24,c.measureText(l.text).width*.5+6);
    for(let tries=0;tries<10&&placed.some(q=>Math.abs(lx-q.x)<q.hw+lHalf&&Math.abs(ly-q.y)<q.hh);tries++)ly-=13.5;
    placed.push({x:lx,y:ly,hw:lHalf,hh:12.5});
    c.save();
    c.globalAlpha=Math.min(1,l.life*2);
    c.translate(lx,ly);
    if(popScale>1.005)c.scale(popScale,popScale);
    c.lineJoin='round';c.lineWidth=2.6;c.strokeStyle='rgba(10,18,15,.88)';
    c.strokeText(l.text,0,0);
    c.fillStyle=l.color||'#fff1bd';c.fillText(l.text,0,0);
    c.restore();
   }
   if(this.flash>0){c.globalAlpha=this.flash*1.4;c.fillStyle='#ffe7a1';c.fillRect(0,0,vw,vh);c.globalAlpha=1;}
   if(this.damageFlash>0){const g=c.createRadialGradient(cx,cy,vh*.22,cx,cy,vw*.64);g.addColorStop(0,'rgba(176,38,22,0)');g.addColorStop(.68,`rgba(176,38,22,${(this.damageFlash*.28).toFixed(3)})`);g.addColorStop(1,`rgba(178,34,18,${(this.damageFlash*.86).toFixed(3)})`);c.fillStyle=g;c.fillRect(0,0,vw,vh);}
   c.restore();
  }
  drawRadar(){
   const c=this.rc,s=this.radar.width,r=s/2,w=this.world,p=w.player,scale=s/1800,style=this.biomeStyle();
   c.clearRect(0,0,s,s);c.save();
   c.beginPath();c.arc(r,r,r-2,0,Math.PI*2);c.clip();
   const bg=c.createRadialGradient(r,r,r*.1,r,r,r);
   bg.addColorStop(0,style.radarBg0);bg.addColorStop(1,style.radarBg1);
   c.fillStyle=bg;c.fillRect(0,0,s,s);
   // Subtle camera FOV cone in screen-up radar coordinates.
   const halfFov=Math.atan(this.width/(2*Math.max(1,this.f)));
   c.fillStyle='rgba(242,236,198,.08)';
   c.beginPath();c.moveTo(r,r);c.arc(r,r,r-2,-Math.PI*.5-halfFov,-Math.PI*.5+halfFov);c.closePath();c.fill();
   // Subtle range rings.
   c.strokeStyle='#dbe3b422';c.lineWidth=1;
   for(const frac of [.35,.70]){c.beginPath();c.arc(r,r,(r-2)*frac,0,Math.PI*2);c.stroke();}
   c.translate(r,r);c.rotate(-this.lookYaw-Math.PI/2);
   // World-snapped surfaces (frozen lake, winding river, stone/timber bridges), roads & elevation contours.
   const cell=72, cellPx=Math.ceil(cell*scale)+1, spanCells=12;
   const gx0=Math.floor(p.x/cell)*cell, gy0=Math.floor(p.y/cell)*cell;
   const pHeight=w.baseHeight(p.x,p.y);
   const hasSurf=typeof w.surfaceAt==='function';
   for(let oy=-spanCells;oy<=spanCells;oy++){
    const wy=gy0+oy*cell, dy=wy-p.y;
    for(let ox=-spanCells;ox<=spanCells;ox++){
     const wx=gx0+ox*cell, dx=wx-p.x;
     if(dx*dx+dy*dy>900*900)continue;
     const rx=dx*scale, ry=dy*scale;
     const surf=hasSurf?w.surfaceAt(wx,wy):'ground';
     if(surf==='water'){
      c.fillStyle='rgba(56,154,202,.54)';
      c.fillRect(rx-cellPx*.5,ry-cellPx*.5,cellPx,cellPx);
      continue;
     }
     if(surf==='bridge'){
      c.fillStyle='rgba(222,208,176,.64)';
      c.fillRect(rx-cellPx*.5,ry-cellPx*.5,cellPx,cellPx);
      continue;
     }
     if(surf==='ice'){
      c.fillStyle='rgba(154,224,250,.38)';
      c.fillRect(rx-cellPx*.5,ry-cellPx*.5,cellPx,cellPx);
      continue;
     }
     const road=w.roadDistance(wx,wy);
     if(road<36){
      c.fillStyle=road<18?style.radarRoad0:style.radarRoad1;
      c.fillRect(rx-cellPx*.5,ry-cellPx*.5,cellPx,cellPx);
     } else {
      const dh=w.baseHeight(wx,wy)-pHeight;
      if(dh>15){
       c.fillStyle=style.radarHigh;
       c.fillRect(rx-cellPx*.5,ry-cellPx*.5,cellPx,cellPx);
      } else if(dh<-12){
       c.fillStyle=style.radarLow;
       c.fillRect(rx-cellPx*.5,ry-cellPx*.5,cellPx,cellPx);
      }
     }
    }
   }
   // Faint tactical grid.
   c.strokeStyle='#dbe3b41f';c.lineWidth=1;
   for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(-r,i*32);c.lineTo(r,i*32);c.moveTo(i*32,-r);c.lineTo(i*32,r);c.stroke();}
   // Obstacles: steel barriers, explosive oil tanks/fuel depots, hero landmarks & overhead arches.
   for(const o of w.obstacles){
    if(o.broken||Math.abs(o.x-p.x)>960||Math.abs(o.y-p.y)>960)continue;
    const x=(o.x-p.x)*scale,y=(o.y-p.y)*scale;
    const ow=Math.max(2.2,o.w*scale),oh=Math.max(2.2,o.h*scale);
    if(o.kind==='steel'){
     c.fillStyle='#76d2de';
     c.fillRect(x-ow/2,y-oh/2,Math.max(3,ow),Math.max(3,oh));
     c.strokeStyle='#b8f6ff99';c.lineWidth=.8;
     c.strokeRect(x-ow/2,y-oh/2,Math.max(3,ow),Math.max(3,oh));
    } else if(o.kind==='breachWall'){
     c.fillStyle='#f2a866cc';
     c.fillRect(x-ow/2,y-oh/2,Math.max(3,ow),Math.max(3,oh));
    } else if(o.explosive||o.kind==='oilTank'||o.kind==='fuelDepot'){
     c.fillStyle='#ff8a42b8';
     c.fillRect(x-ow/2,y-oh/2,Math.max(3.2,ow),Math.max(3.2,oh));
     c.strokeStyle='#ffd68acc';c.lineWidth=.8;
     c.strokeRect(x-ow/2,y-oh/2,Math.max(3.2,ow),Math.max(3.2,oh));
    } else if(o.kind==='radome'||o.kind==='castleTower'||o.kind==='windmill'||o.kind==='waterTower'){
     c.fillStyle='#ddebe878';
     c.fillRect(x-ow/2,y-oh/2,Math.max(3.2,ow),Math.max(3.2,oh));
    } else if(o.kind==='pipeArch'){
     c.strokeStyle='#a8cad488';c.lineWidth=1;
     c.strokeRect(x-ow/2,y-oh/2,ow,oh);
    } else if(o.kind==='glacier'){
     c.fillStyle='#a0dcf866';
     c.fillRect(x-ow/2,y-oh/2,ow,oh);
    } else {
     c.fillStyle='#e3c99b44';
     c.fillRect(x-ow/2,y-oh/2,ow,oh);
    }
   }
   // District capture point (pulsing ring colored by current leader) and landmarks.
   const district=w.district;
   if(district)for(const marker of district.markers){
    const x=(marker.x-p.x)*scale,y=(marker.y-p.y)*scale;
    if(marker.kind==='point'){
     const ptCol=district.leader===0?'#7fe6ec':district.leader===1?'#ff9c63':'#f5d08d';
     const ptFill=district.leader===0?'rgba(127,230,236,.15)':district.leader===1?'rgba(255,156,99,.15)':'rgba(245,208,141,.11)';
     const rad=district.point.radius*scale;
     c.fillStyle=ptFill;c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.fill();
     c.strokeStyle=ptCol;c.lineWidth=2;c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.stroke();
     const pulse=(this.time*.85)%1;
     c.save();c.globalAlpha=(1-pulse)*.72;c.strokeStyle=ptCol;c.lineWidth=1.5;
     c.beginPath();c.arc(x,y,rad*(.76+pulse*.30),0,Math.PI*2);c.stroke();c.restore();
    } else {
     c.strokeStyle=marker.kind==='breach'?(district.open?'#a0ebbd':'#ec9277'):'#a0dcdb';
     c.lineWidth=2;c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.stroke();
    }
   }
   // Brief glowing orange radar pings where enemies just fired.
   for(const ping of this.radarPings){
    const x=(ping.x-p.x)*scale,y=(ping.y-p.y)*scale;
    if(x*x+y*y>r*r)continue;
    const t=1-ping.life/ping.max, alpha=clamp(ping.life/ping.max,0,1);
    const pr=(ping.he?6:4.5)+t*(ping.he?16:12);
    c.save();
    c.strokeStyle=`rgba(255,148,54,${(alpha*.85).toFixed(2)})`;c.lineWidth=2.2;
    c.beginPath();c.arc(x,y,pr,0,Math.PI*2);c.stroke();
    c.strokeStyle=`rgba(255,222,138,${(alpha*.95).toFixed(2)})`;c.lineWidth=1;
    c.beginPath();c.arc(x,y,pr*.55,0,Math.PI*2);c.stroke();
    c.restore();
   }
   // Friendly vehicles with turret view direction ticks, and visible enemy vehicles.
   for(const e of w.allies){
    if(e.hp<=0)continue;
    const x=(e.x-p.x)*scale,y=(e.y-p.y)*scale,sz=e.heavy?6:e.ifv?5:e.scout?4:4.5;
    c.strokeStyle='#b4f5f8cc';c.lineWidth=1.2;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(e.turret)*9.5,y+Math.sin(e.turret)*9.5);c.stroke();
    c.fillStyle='#83e2e8';c.fillRect(x-sz*.5,y-sz*.5,sz,sz);
    if(e.ifv){c.fillStyle='#b8ffdc';c.fillRect(x-1,y-1,2,2);}
   }
   for(const e of w.enemies){
    if(e.hp<=0)continue;
    if(w.smokes.length&&w.smokeBetween({x:p.x,y:p.y,z:p.z+29},{x:e.x,y:e.y,z:e.z+20}))continue;
    const x=(e.x-p.x)*scale,y=(e.y-p.y)*scale,sz=e.heavy?6:e.ifv?5:4.5;
    c.fillStyle='#ff9862';c.fillRect(x-sz*.5,y-sz*.5,sz,sz);
    if(e.ifv){c.fillStyle='#ffd89b';c.fillRect(x-1.2,y-1.2,2.4,2.4);}
    else if(e.scout){c.fillStyle='#ffe2a8';c.fillRect(x-1,y-1,2,2);}
   }
   // Player marker: hull heading + bright turret sight tick.
   c.strokeStyle='#ffe5a3';c.lineWidth=1.4;
   c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(p.turret)*11,Math.sin(p.turret)*11);c.stroke();
   c.fillStyle='#f0edc5';c.fillRect(-2.5,-2.5,5,5);
   c.rotate(p.angle);c.fillRect(0,-1,8,2);
   c.restore();
   // Outer tactical bezel + top heading notch + cardinal ticks.
   c.strokeStyle='#e2e7bc66';c.lineWidth=1.2;c.beginPath();c.arc(r,r,r-2,0,Math.PI*2);c.stroke();
   c.fillStyle='#f4d199';c.fillRect(r-1,1,2,6);
   c.fillStyle='#dbe3b466';c.fillRect(r-1,s-6,2,4);c.fillRect(2,r-1,4,2);c.fillRect(s-6,r-1,4,2);
  }
 }
 root.IronSands.Renderer=Renderer;
})(globalThis);
