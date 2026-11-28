/* One description of solid armor, used by both the voxel model and shell queries. */
(function(root){
 'use strict';
 const {heightAt,rayBox3,raySphere,clamp}=root.IronSands;
 const GUN_Z=29,MUZZLE=65,SCOUT_MUZZLE=52,IFV_MUZZLE=54,SCALE=1.13,WIDTH=1.18;
 const HALF_LENGTH=39,HALF_WIDTH=Math.round(22*WIDTH);
 const MAX_SPAN=Math.ceil(2*Math.hypot(HALF_LENGTH,HALF_WIDTH)*SCALE);
 const IFV_WHEEL_XS=Object.freeze([-29,-10,10,29]);
 function parts(variant=false){
  const ifv=variant===3||variant==='ifv', scout=!ifv&&(variant===2||variant==='scout'), heavy=!ifv&&!scout&&!!variant;
  const body=[],turret=[],barrel=[];
  const box=(list,x,y,z,w,h,d,color)=>{
   const span=list===barrel?1:WIDTH;
   const minY=Math.round(y*span),maxY=Math.round((y+h)*span);
   list.push({x,y:minY,z,w,h:maxY-minY,d,color});
  };
  const b=(...a)=>box(body,...a),t=(...a)=>box(turret,...a),g=(...a)=>box(barrel,...a);
  if(ifv){
   // V-04 狼獾 (8x8 Wheeled IFV): 4 pairs of chunky oversized off-road tires (no tracks!),
   // high sloped armored troop-carrier hull with wave-breaker prow, side vision slits, rear ramp door,
   // compact offset turret with 30mm autocannon, right-side twin-tube ATGM box launcher, 360° optronics dome, twin antennas.
   for(const wx of IFV_WHEEL_XS){
    for(const y of[-21,13]){
     b(wx-6,y,2,12,8,9,'tire');b(wx-4,y,0,8,8,13,'tire');
     b(wx-3,y<0?y-1:y+1,4,6,8,5,'wheel');b(wx-2,y<0?y-1:y+1,5,4,8,3,'hub');
     b(wx-2,y<0?-14:9,5,4,5,4,'dark');
    }
   }
   // High-clearance armored troop-carrier hull & sloped cabin
   b(-36,-13,7,62,26,6,'dark');
   b(-36,-15,12,58,30,5,'base');
   b(-35,-14,17,53,28,4,'light');
   b(-33,-12,21,46,24,2,'edge');
   // Wheel-arch mudguard flares above the 4 wheel wells
   b(-36,-20,14,68,5,2,'base');b(-36,15,14,68,5,2,'base');
   b(-35,-20,16,65,3,1,'edge');b(-35,17,16,65,3,1,'edge');
   // Sharp angled front wave-breaker prow (x: 20..38)
   b(20,-14,9,9,28,5,'dark');b(27,-13,11,7,26,4,'base');b(33,-11,13,5,22,3,'edge');
   b(17,-14,15,10,28,3,'light');b(26,-13,15,8,26,2,'edge');b(34,-12,16,3,24,2,'plow');
   for(const y of[-15,12])b(32,y,14,4,3,2,'lamp');
   b(15,-11,18,8,10,3,'dark');b(18,-10,19,5,8,2,'window');
   b(10,4,21,10,9,1,'grille');
   // Side troop vision slits
   for(const vx of[-26,-14]){
    b(vx,-16,16,6,2,3,'windowDark');b(vx+1,-16,17,4,2,1,'window');
    b(vx,14,16,6,2,3,'windowDark');b(vx+1,14,17,4,2,1,'window');
   }
   // Rear hydraulic infantry ramp door, tail lamps & roof stowage rack
   b(-38,-12,8,3,24,13,'dark');b(-39,-10,10,2,20,9,'era');
   b(-39,-11,10,2,2,10,'edge');b(-39,9,10,2,2,10,'edge');
   b(-38,-14,15,2,3,3,'tail');b(-38,11,15,2,3,3,'tail');
   b(-32,-11,22,12,22,2,'stowage');
   b(-33,-12,23,14,2,2,'edge');b(-33,10,23,14,2,2,'edge');
   // Compact offset IFV turret + right-side twin-tube ATGM box launcher + 360° optronics dome + twin antennas
   t(-12,-9,22,25,18,5,'dark');t(-11,-9,27,23,18,5,'base');
   t(-9,-8,32,19,16,3,'light');t(-7,-6,35,14,12,2,'edge');
   t(-10,8,28,14,2,4,'mark');t(-10,-10,28,14,2,4,'mark');
   t(-6,8,28,8,2,3,'dark');
   t(-10,9.5,27,17,5,7,'pod');t(-9,10,34,15,4,1,'edge');
   t(7,10,29,2,2,3,'tail');t(7,12.5,29,2,2,3,'tail');
   t(-11,10,29,2,2,3,'bore');t(-11,12.5,29,2,2,3,'bore');
   t(-4,-5,37,6,6,2,'dark');t(-3,-4,39,5,5,4,'windowDark');
   t(-2,-4,40,4,5,2,'window');t(-3,-3,40,5,3,2,'window');t(-3,-4,43,5,5,1,'edge');
   t(-10,-8,33,1,1,26,'antenna');t(-10,7,33,1,1,24,'antenna');
   // Slender 30mm autocannon barrel with cooling jacket & slotted muzzle tip (length 54)
   g(9,-4,-3,7,8,7,'base');g(15,-3,-3,14,6,6,'muzzle');g(16,-2,3,12,4,1,'edge');
   g(28,-2,-2,20,4,4,'dark');g(29,-1,2,18,2,1,'light');
   g(48,-3,-3,5,6,6,'muzzle');g(53,-2,-2,1,4,4,'bore');
   return{body,turret,barrel};
  }
  if(scout){
   // M-03 沙狐 (Fast Recon Scout): sharp wedge prow, high-clearance lighter treads,
   // rear-shifted low angular turret, side-mounted twin-tube pod, twin whip antennas, short autocannon.
   for(const y of[-20,12]){
    b(-34,y,1,68,8,8,'track');b(-36,y,3,72,8,5,'track');
    b(-33,y,8,66,8,2,'trackEdge');
    for(let x=-26;x<=26;x+=13){b(x-3,y-1,2,6,10,6,'wheel');b(x-1,y-1,4,3,10,2,'hub');}
   }
   b(-33,-13,6,58,26,6,'dark');b(-31,-14,11,51,28,4,'base');
   b(-27,-13,15,41,26,2,'light');b(-35,-18,10,66,4,2,'base');b(-35,14,10,66,4,2,'base');
   b(14,-13,13,9,26,3,'light');b(22,-11,11,8,22,3,'edge');
   b(29,-9,9,7,18,3,'base');b(35,-7,8,4,14,2,'edge');
   b(8,-9,16,8,18,2,'dark');b(11,-8,17,5,16,2,'window');
   for(const y of[-12,9])b(28,y,11,4,3,2,'lamp');
   b(-33,-11,16,18,22,2,'dark');
   for(let x=-31;x<-16;x+=3)b(x,-10,18,1,20,1,'grille');
   b(-35,-11,13,3,22,3,'base');b(-36,-10,8,2,4,3,'tail');b(-36,6,8,2,4,3,'tail');
   for(const y of[-18,15])b(-24,y,12,10,3,4,'stowage');
   t(-17,-9,17,27,18,5,'dark');t(-16,-8,22,25,16,5,'base');
   t(-14,-7,27,20,14,3,'light');t(-12,-5,30,15,10,2,'edge');
   t(-10,-4,32,8,8,2,'dark');t(-9,-3,34,6,6,1,'base');
   t(2,-5,30,6,5,4,'windowDark');t(4,-4,32,4,3,2,'window');
   t(-15,7,24,14,2,4,'mark');t(-15,-9,24,14,2,4,'mark');
   t(-10,8,25,10,2,3,'dark');
   t(-13,9.5,24,18,5,7,'pod');t(-12,10,31,16,4,1,'edge');
   t(5,10,26,2,2,3,'tail');t(5,12.5,26,2,2,3,'tail');
   t(-14,10,26,2,2,3,'bore');t(-14,12.5,26,2,2,3,'bore');
   t(-15,-7,29,1,1,28,'antenna');t(-15,6,29,1,1,25,'antenna');
   g(6,-3,-3,6,6,6,'base');g(10,-2,-2,33,4,4,'dark');
   g(12,-1,2,28,2,1,'light');g(14,-2,-2,12,4,5,'muzzle');
   g(43,-3,-3,2,6,6,'muzzle');g(45,-2,-2,2,4,4,'dark');
   g(47,-3,-3,2,6,6,'muzzle');g(49,-2,-2,2,4,4,'barrel');g(51,-1,-1,1,2,2,'bore');
   return{body,turret,barrel};
  }
  if(heavy){
   // M-02 铁砧 (Heavy Breakthrough Fortress): front dozer/ram wedge plow, bolted full-length side skirts,
   // massive squared-off fortress turret + extended rear ammo bustle + ERA side blocks + top MG pintle,
   // reinforced mantlet + heavy 120mm cannon with wide T-shaped muzzle brake.
   for(const y of[-21,12]){
    b(-37,y,1,74,9,10,'track');b(-39,y,3,78,9,6,'track');
    b(-36,y,10,72,9,2,'trackEdge');
    for(let x=-30;x<=30;x+=10){b(x-3,y-1,3,7,11,6,'wheel');b(x-1,y-1,5,3,11,2,'hub');}
   }
   b(-38,-15,5,73,30,9,'dark');b(-36,-17,12,71,34,7,'base');
   b(-33,-16,19,64,32,3,'light');
   b(-38,-21,8,75,4,10,'base');b(-38,17,8,75,4,10,'base');
   b(-37,-21,18,73,4,2,'edge');b(-37,17,18,73,4,2,'edge');
   for(let x=-32;x<=24;x+=12){b(x,-22,10,9,2,7,'era');b(x,20,10,9,2,7,'era');}
   b(34,-19,5,5,38,11,'plow');b(38,-19,3,3,38,7,'plow');
   b(35,-18,16,3,36,2,'edge');
   for(const y of[-15,11])b(30,y,13,5,4,4,'dark');
   b(-36,-14,22,22,28,2,'dark');
   for(let x=-34;x<-15;x+=3)b(x,-13,24,1,26,1,'grille');
   b(-39,-14,15,4,28,7,'base');b(-40,-13,9,2,6,4,'tail');b(-40,7,9,2,6,4,'tail');
   for(const y of[-15,11])b(31,y,18,4,4,2,'lamp');
   b(17,-10,22,9,20,1,'light');b(19,-5,23,7,10,1,'dark');b(21,-4,24,4,8,1,'window');
   t(-13,-14,20,34,28,5,'dark');t(-12,-14,25,32,28,7,'base');
   t(-11,-13,32,30,26,3,'light');t(-9,-11,35,25,22,2,'edge');
   t(-22,-12,23,12,24,9,'dark');t(-23,-13,25,11,26,5,'stowage');
   t(-23,-13,30,12,2,3,'edge');t(-23,11,30,12,2,3,'edge');t(-24,-13,25,2,26,7,'era');
   for(let x=-9;x<=11;x+=8){t(x,-16,24,6,3,8,'era');t(x,13,24,6,3,8,'era');}
   t(-8,-9,37,8,7,2,'dark');t(-7,2,37,8,7,2,'dark');t(-6,3,39,6,5,1,'base');
   t(1,-7,37,2,2,4,'dark');t(-1,-8,40,7,3,3,'muzzle');t(1,-5,40,3,3,3,'stowage');t(6,-7,41,10,1,1,'muzzle');
   t(11,-6,35,6,6,3,'windowDark');t(13,-5,37,4,4,1,'window');
   t(-10,12,27,16,3,5,'mark');t(-10,-15,27,16,3,5,'mark');
   t(-20,-11,32,1,1,21,'antenna');
   g(13,-7,-6,9,14,12,'era');g(15,-6,-5,9,12,10,'base');
   g(19,-4,-4,38,8,8,'dark');g(21,-2,4,34,4,1,'light');g(31,-5,-5,7,10,10,'base');
   g(56,-7,-5,9,14,10,'muzzle');g(57,-7,-4,3,14,8,'muzzle');g(61,-7,-4,3,14,8,'muzzle');
   g(57,-6,5,7,12,1,'edge');g(64,-3,-3,1,6,6,'bore');
   return{body,turret,barrel};
  }
  // M-01 游骑兵 (Medium MBT): streamlined sloped glacis, centered beveled wedge turret,
  // mid-barrel cylindrical bore evacuator bulge, twin rear external fuel drums, single tall antenna.
  for(const y of[-21,12]){
   b(-37,y,1,74,9,10,'track');b(-39,y,3,78,9,6,'track');
   b(-36,y,10,72,9,2,'trackEdge');
   for(let x=-30;x<=30;x+=10){b(x-3,y-1,3,7,11,6,'wheel');b(x-1,y-1,5,3,11,2,'hub');}
  }
  b(-37,-14,5,74,28,9,'dark');b(-35,-16,12,70,32,5,'base');
  b(-30,-15,17,57,30,3,'light');b(-38,-19,12,73,4,2,'base');b(-38,15,12,73,4,2,'base');
  b(26,-15,17,6,30,2,'light');b(31,-14,15,5,28,2,'edge');b(35,-13,12,4,26,3,'base');
  b(-27,-13,20,14,26,2,'dark');
  for(let x=-25;x<-13;x+=3)b(x,-12,22,1,24,1,'grille');
  for(const dy of[-13,2]){
   b(-36,dy,20,8,11,6,'drum');b(-35,dy,19,6,11,8,'drum');
   b(-36,dy+2,19,8,1,8,'dark');b(-36,dy+8,19,8,1,8,'dark');
  }
  b(-37,-13,17,3,26,3,'base');b(-38,-12,8,2,5,4,'tail');b(-38,7,8,2,5,4,'tail');
  for(const y of[-15,11]){b(31,y,16,4,4,2,'lamp');b(-23,y<0?-19:16,14,10,3,5,'stowage');}
  b(16,-10,20,9,20,1,'light');b(18,-5,21,7,10,1,'dark');b(20,-4,22,4,8,1,'window');
  t(-12,-11,19,25,22,5,'dark');t(10,-9,19,10,18,5,'dark');
  t(-11,-11,24,23,22,5,'base');t(10,-9,24,9,18,5,'base');
  t(-10,-9,29,24,18,3,'light');t(12,-7,29,6,14,3,'light');
  t(-8,-7,32,20,14,2,'edge');t(18,-5,24,4,10,7,'dark');
  t(-4,-5,34,10,9,2,'dark');t(-3,-4,36,8,7,1,'base');
  t(9,-6,32,5,5,3,'windowDark');t(11,-5,34,3,3,1,'window');
  t(-10,9,26,15,2,4,'mark');t(-10,-11,26,15,2,4,'mark');
  t(-11,-10,31,1,1,23,'antenna');
  g(14,-3,-3,45,6,6,'dark');g(17,-2,2,40,4,1,'light');
  g(19,-4,-4,5,8,8,'base');
  g(34,-4,-3,8,8,6,'muzzle');g(35,-3,-4,6,6,8,'muzzle');g(35,-3,3,6,6,1,'light');
  g(58,-4,-4,7,8,8,'barrel');g(64,-3,-3,1,6,6,'bore');
  return{body,turret,barrel};
 }
 const shapes=[parts(0),parts(1),parts(2),parts(3)];
 function shapeIndex(t){return t?.heavy?1:t?.ifv?3:t?.scout?2:0;}
 function scaleOf(t){return t?.heavy?SCALE:t?.scout?.92:t?.ifv?.98:1;}
 function muzzleOf(t){return t?.ifv?IFV_MUZZLE:t?.scout?SCOUT_MUZZLE:MUZZLE;}
 function wheelXs(t){return t?.ifv||t?.wheeled?IFV_WHEEL_XS:null;}
 function bounce(t) {
  return Math.sin((t.travel||0)*.22)*Math.min(1,Math.hypot(t.vx||0,t.vy||0)/80)*.6;
 }
 function pose(t){
  const height=t.terrain||heightAt,scale=scaleOf(t),recoil=t.recoil||0;
  const baseSX=clamp((height(t.x+8,t.y)-height(t.x-8,t.y))/16,-.32,.32);
  const baseSY=clamp((height(t.x,t.y+8)-height(t.x,t.y-8))/16,-.32,.32);
  return {scale,bounce:bounce(t),
   slopeX:clamp(baseSX+clamp(t.flinchX||0,-.12,.12),-.38,.38),
   slopeY:clamp(baseSY+clamp(t.flinchY||0,-.12,.12),-.38,.38),
   pitch:clamp(recoil*Math.sin(recoil*Math.PI)*.07+clamp(t.pitchKick||0,-.10,.10),-.14,.14)};
 }
 function transform(t,part,p=pose(t)){
  const barrel=part==='barrel',angle=part==='body'?t.angle:t.turret,recoil=barrel?(t.recoil||0)*13:0;
  return{x:t.x-Math.cos(angle)*recoil,y:t.y-Math.sin(angle)*recoil,z:t.z+p.bounce+(barrel?GUN_Z*p.scale:0),angle,scale:p.scale,pitch:barrel?(t.elevation||0):p.pitch,slopeX:barrel?0:p.slopeX,slopeY:barrel?0:p.slopeY};
 }
 function toLocal(v,tr,direction=false){const dx=v.x-(direction?0:tr.x),dy=v.y-(direction?0:tr.y),dz=v.z-(direction?0:tr.z)-tr.slopeX*dx-tr.slopeY*dy,ca=Math.cos(tr.angle),sa=Math.sin(tr.angle),cp=Math.cos(tr.pitch),sp=Math.sin(tr.pitch),xx=dx*ca+dy*sa;
  return{x:(xx*cp+dz*sp)/tr.scale,y:(-dx*sa+dy*ca)/tr.scale,z:(dz*cp-xx*sp)/tr.scale};
 }
 function toWorld(v,tr){const cp=Math.cos(tr.pitch),sp=Math.sin(tr.pitch),ca=Math.cos(tr.angle),sa=Math.sin(tr.angle),xx=v.x*cp-v.z*sp,dx=(xx*ca-v.y*sa)*tr.scale,dy=(xx*sa+v.y*ca)*tr.scale;
  return{x:tr.x+dx,y:tr.y+dy,z:tr.z+(v.z*cp+v.x*sp)*tr.scale+tr.slopeX*dx+tr.slopeY*dy};
 }
 function normalToWorld(nx,ny,nz,tr){
  const cp=Math.cos(tr.pitch),sp=Math.sin(tr.pitch),ca=Math.cos(tr.angle),sa=Math.sin(tr.angle);
  const xx=nx*cp-nz*sp;
  let wx=xx*ca-ny*sa,wy=xx*sa+ny*ca,wz=nz*cp+nx*sp;
  wx-=wz*tr.slopeX;wy-=wz*tr.slopeY;
  const len=Math.hypot(wx,wy,wz)||1;
  return{nx:wx/len,ny:wy/len,nz:wz/len};
 }
 function ray(origin,dir,t,pad=.45){
  // Broad phase is only an accelerator; armor boxes decide every actual hit.
  const scale=scaleOf(t),center={x:t.x,y:t.y,z:t.z+24*scale},radius=t.heavy?98:t.ifv?88:t.scout?84:86;
  if(Math.hypot(origin.x-center.x,origin.y-center.y,origin.z-center.z)>radius&&raySphere(origin,dir,center,radius)===null)return null;
  let best=null;const p=pose(t),shape=shapes[shapeIndex(t)];
  for(const part of['body','turret','barrel']){
   const tr=transform(t,part,p),o=toLocal(origin,tr),d=toLocal(dir,tr,true);
   for(const b of shape[part]){
    const hit=rayBox3(o,d,{x:b.x+b.w/2,y:b.y+b.h/2,z:b.z,w:b.w,h:b.h,height:b.d},pad/tr.scale);
    if(hit&&(!best||hit.t<best.t)){
     const wn=normalToWorld(hit.nx,hit.ny,hit.nz,tr);
     const isTrack=b.color==='track'||b.color==='trackEdge'||b.color==='wheel'||b.color==='hub'||b.color==='tire';
     best={t:hit.t,part,nx:wn.nx,ny:wn.ny,nz:wn.nz,localNx:hit.nx,localNy:hit.ny,localNz:hit.nz,
      localX:o.x+d.x*hit.t,localY:o.y+d.y*hit.t,localZ:o.z+d.z*hit.t,isTrack};
    }
   }
  }
  return best;
 }
 root.IronSands.TankGeometry={GUN_Z,MUZZLE,SCOUT_MUZZLE,IFV_MUZZLE,IFV_WHEEL_XS,SCALE,WIDTH,HALF_LENGTH,HALF_WIDTH,MAX_SPAN,shapes,shapeIndex,scaleOf,muzzleOf,wheelXs,bounce,pose,transform,toLocal,toWorld,ray};
})(globalThis);
