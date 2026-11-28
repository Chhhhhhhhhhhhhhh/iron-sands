/* Small solid voxel models. Exposed cells become depth-tested pixel splats, never triangles. */
(function(root){
 'use strict';
 const {hash}=IronSands;
 const colorCache=new Map();
 function rgb(h){
  if(typeof h!=='string')return h;
  let c=colorCache.get(h);
  if(!c){
   c=[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
   colorCache.set(h,c);
  }
  return c;
 }
 // Each local model fits inside the stride along X and Y. The same key also makes its six neighbors cheap to look up.
 const STRIDE=1024,LAYER=STRIDE*STRIDE;
 const cellKey=(x,y,z)=>x+y*STRIDE+z*LAYER;
 function packSoA(voxels,step) {
  const count=voxels.length;
  const px=new Float32Array(count),py=new Float32Array(count),pz=new Float32Array(count);
  const nx=new Float32Array(count),ny=new Float32Array(count),nz=new Float32Array(count);
  const r=new Uint8Array(count),g=new Uint8Array(count),b=new Uint8Array(count);
  const sun=new Uint32Array(count);
  let minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<count;i++){
   const v=voxels[i];
   if(v.z<minZ)minZ=v.z;
   if(v.z>maxZ)maxZ=v.z;
   px[i]=v.x;py[i]=v.y;pz[i]=v.z;
   nx[i]=v.nx;ny[i]=v.ny;nz[i]=v.nz;
   const vr=v.r<0?0:v.r>255?255:v.r|0;
   const vg=v.g<0?0:v.g>255?255:v.g|0;
   const vb=v.b<0?0:v.b>255?255:v.b|0;
   r[i]=vr;g[i]=vg;b[i]=vb;
   // Pre-baked world-space sunlit color for angle=0 scenery models.
   let key=-v.nx*.73-v.ny*.51+v.nz*.56;
   if(key<0)key=0;
   const top=v.nz>0?v.nz:0;
   let sr=vr*(.67+.49*key+.10*top)+2;
   let sg=vg*(.71+.37*key+.09*top)+2;
   let sb=vb*(.84+.21*key+.07*top)+9*(1-key);
   if(sr>255)sr=255;
   if(sg>255)sg=255;
   if(sb>255)sb=255;
   sun[i]=0xff000000|((sb|0)<<16)|((sg|0)<<8)|(sr|0);
  }
  const centerZ=count?(minZ+maxZ)*.5:0;
  let maxSq=0;
  for(let i=0;i<count;i++){
   const dz=pz[i]-centerZ,sq=px[i]*px[i]+py[i]*py[i]+dz*dz;
   if(sq>maxSq)maxSq=sq;
  }
  return {voxels,step,count,px,py,pz,nx,ny,nz,r,g,b,sun,centerZ,radius:Math.sqrt(maxSq)+step*.9};
 }
 function mip(model) {
  const step=model.step*2,inv=1/step,grid=new Map();
  const {px,py,pz,nx,ny,nz,r,g,b,count}=model;
  for(let i=0;i<count;i++){
   const x=Math.floor(px[i]*inv),y=Math.floor(py[i]*inv),z=Math.floor(pz[i]*inv);
   const key=cellKey(x,y,z);
   let cell=grid.get(key);
   if(!cell){
    cell={x:(x+.5)*step,y:(y+.5)*step,z:(z+.5)*step,r:0,g:0,b:0,nx:0,ny:0,nz:0,n:0};
    grid.set(key,cell);
   }
   cell.r+=r[i];cell.g+=g[i];cell.b+=b[i];
   cell.nx+=nx[i];cell.ny+=ny[i];cell.nz+=nz[i];cell.n++;
  }
  const voxels=[...grid.values()];
  for(let i=0;i<voxels.length;i++){
   const v=voxels[i],invN=1/v.n;
   v.r*=invN;v.g*=invN;v.b*=invN;
   const normal=Math.hypot(v.nx,v.ny,v.nz)||1;
   v.nx/=normal;v.ny/=normal;v.nz/=normal;
  }
  return packSoA(voxels,step);
 }

 class Volume {
  constructor(step=2){this.step=step;this.cells=new Map();}
  box(x,y,z,w,h,d,color) {
   const s=this.step,inv=1/s,c=rgb(color);
   const left=Math.round(x*inv),right=Math.round((x+w)*inv);
   const back=Math.round(y*inv),front=Math.round((y+h)*inv);
   const bottom=Math.round(z*inv),top=Math.round((z+d)*inv);
   const cells=this.cells;
   for(let iz=bottom;iz<top;iz++){
    const kz=iz*LAYER;
    for(let iy=back;iy<front;iy++){
     const kyz=iy*STRIDE+kz;
     for(let ix=left;ix<right;ix++){
      cells.set(ix+kyz,{x:ix,y:iy,z:iz,c});
     }
    }
   }
   return this;
  }
  finish() {
   const voxels=[],s=this.step,grid=this.cells;
   for(const [key,v] of grid){
    const right=grid.has(key+1),left=grid.has(key-1),front=grid.has(key+STRIDE),back=grid.has(key-STRIDE);
    const top=grid.has(key+LAYER),bottom=grid.has(key-LAYER);
    if(right&&left&&front&&back&&top&&bottom)continue;
    const nx=Number(left)-Number(right),ny=Number(back)-Number(front),nz=Number(bottom)-Number(top);
    const normal=Math.hypot(nx,ny,nz)||1,variance=(hash(v.x*7+v.z,v.y*13)-.5)*8;
    voxels.push({x:(v.x+.5)*s,y:(v.y+.5)*s,z:(v.z+.5)*s,r:Math.max(0,v.c[0]+variance),
     g:Math.max(0,v.c[1]+variance),b:Math.max(0,v.c[2]+variance),nx:nx/normal,ny:ny/normal,nz:nz/normal});
   }
   const model=packSoA(voxels,s);
   model.coarse=mip(model);
   model.coarse.coarse=mip(model.coarse);
   // 3rd coarse LOD (step=8) on step=1 tank models accelerates distant 12-tank brawls cleanly.
   if(s===1)model.coarse.coarse.coarse=mip(model.coarse.coarse);
   return model;
  }
 }
 function tank(enemy=false,heavy=false,ally=false,scout=false,ifv=false){
  const colors={
   base:enemy?'#a95e45':'#758354',light:enemy?'#ce8966':'#b2b682',dark:enemy?'#614235':'#3e504a',
   edge:enemy?'#dfb17b':'#c6cc9a',mark:enemy?'#edb673':'#e3d7a8',track:'#2e3737',trackEdge:'#686e52',
   tread:'#74785c',wheel:'#484e3d',hub:'#909575',grille:'#69775e',tail:'#bd7650',lamp:'#f3e5ae',
   stowage:'#8c9168',windowDark:'#293e37',window:'#9bd3c7',antenna:'#36412a',barrel:'#505942',bore:'#202e26',
   // Distinct structural silhouette material accents (M-01 drums, M-02 ERA/plow/muzzle/MG, M-03/V-04 pod/tires/ramp)
   tire:'#23292b',
   tireEdge:'#3b4447',
   rim:'#7b836c',
   ramp:enemy?'#7a4434':ally?'#385e66':'#4e5e46',
   optic:'#8fd8cc',
   fender:enemy?'#8b4e3b':ally?'#416870':'#5d6e4a',
   drum:enemy?'#7a3f30':ally?'#3a6168':'#5a6944',
   era:enemy?'#8b4c39':ally?'#3d6870':'#5c6b47',
   pod:enemy?'#4f3932':ally?'#304b54':'#3c4a3e',
   muzzle:'#343c37',
   plow:'#636f6c',
   mg:'#2c3330',
   bustle:enemy?'#714637':ally?'#3a5a61':'#4c5b48',
   rack:'#475248',
   skirt:enemy?'#93503b':ally?'#466f76':'#66754c',
   hatch:enemy?'#784839':ally?'#3c6066':'#52624a',
   warhead:enemy?'#f09c5a':ally?'#88e6ea':'#f0c46c',
   rocket:'#d9864c',
   visor:'#8fd8cc',
   steel:'#5d6e73',
   exhaust:'#443d38'
  };
  if(ally)Object.assign(colors,{base:'#527b80',light:'#83a9a3',dark:'#31535c',edge:'#d1ddbe',mark:'#9be3dd'});
  if(heavy){
   // Heavy M-02 铁砧 wears darker steel-reinforced accents to amplify its fortress profile.
   if(enemy)Object.assign(colors,{dark:'#53362b',era:'#7c4131',plow:'#6c6862'});
   else if(ally)Object.assign(colors,{dark:'#284750',era:'#365f68',plow:'#5e6f72'});
   else Object.assign(colors,{dark:'#344540',era:'#526142',plow:'#66716a'});
  }
  if(scout){
   // M-03 沙狐 carries lighter recon-desert highlights while keeping clear faction silhouettes.
   if(enemy)Object.assign(colors,{light:'#da976f',edge:'#ecc084',mark:'#ffd28c'});
   else if(ally)Object.assign(colors,{light:'#92bcb4',edge:'#dce8c8',mark:'#b5f4ec'});
   else Object.assign(colors,{base:'#838d58',light:'#c2c58d',edge:'#dddca6',mark:'#f1e3ae'});
  }
  if(ifv){
   // V-04 狼獾 (8x8 Wheeled IFV): modern mechanized armored troop-carrier tones + dark off-road rubber tires.
   if(enemy)Object.assign(colors,{base:'#ad5f44',light:'#d68f68',dark:'#5c3d31',edge:'#e6b982',mark:'#f5c17a',tire:'#262221',hub:'#a39476'});
   else if(ally)Object.assign(colors,{base:'#4d7c84',light:'#86afa9',dark:'#2d5059',edge:'#d3e1c4',mark:'#9ef0e8',tire:'#21292d',hub:'#98ada6'});
   else Object.assign(colors,{base:'#6b8158',light:'#acb888',dark:'#384e46',edge:'#c9d4a2',mark:'#eae1b2',tire:'#23292b',hub:'#969e82'});
  }
  const result={};
  const stripe=rgb(enemy?'#ffd5a0':ally?'#b1ded2':ifv?'#eef0be':scout?'#f5e7b0':'#e3d5aa');
  const panel=rgb(enemy?'#a65943':ally?'#507779':ifv?'#6b8158':scout?'#808a58':'#758258');
  const markRgb=rgb(colors.mark);
  const shapes=IronSands.TankGeometry.shapes;
  const shapeIndex=ifv?3:scout?2:heavy?1:0;
  const shape=shapes[shapeIndex]||shapes[Number(heavy)]||shapes[0];
  for(const [name,boxes] of Object.entries(shape)){
   const volume=new Volume(1);
   for(const b of boxes){
    const col=colors[b.color]||(typeof b.color==='string'&&b.color[0]==='#'?b.color:colors.base);
    volume.box(b.x,b.y,b.z,b.w,b.h,b.d,col);
   }
   if(name==='turret')for(const cell of volume.cells.values()){
    if(cell.c!==markRgb)continue;
    const {x,z}=cell;
    const mark=enemy
     ?Math.abs(x+(ifv?3:scout?6:heavy?1:0)+Math.abs(z-(ifv?30:scout?25.5:heavy?29:28))*1.5)<1.8
     :ifv?(Math.abs(x+6)<=1 || Math.abs(x)<=1 || (ally&&Math.abs(x+3)<=1))
     :scout?(Math.abs(x+10)<=1 || Math.abs(x+5)<=1)
     :heavy?(Math.abs(x+6)<=1 || Math.abs(x+1)<=1 || (ally&&Math.abs(x-3)<=1))
     :Math.abs(x+5)<=1 || (ally&&Math.abs(x-1)<=1);
    cell.c=mark?stripe:panel;
   }
   result[name]=volume.finish();
  }
  return result;
 }
 function obstacle(o){const volume=new Volume(4);for(const b of IronSands.Scenery.geometry(o).boxes)volume.box(b.x,b.y,b.z,b.w,b.h,b.d,b.color);const model=volume.finish();for(let lod=model;lod;lod=lod.coarse)lod.scenery=true;return model;}
 function plant(kind) {
  const v=new Volume(3);
  if (kind==='cactus') {
   v.box(-4,-4,-9,8,8,64,'#507d70').box(-4,-3,0,3,6,53,'#8ba68a')
    .box(-5,-5,-6,10,10,10,'#596952').box(-4,-4,3,8,8,5,'#657c62')
    .box(-17,-3,25,16,6,6,'#577f70').box(-18,-3,30,6,6,13,'#85a584')
    .box(4,-3,32,13,6,6,'#497769').box(12,-3,37,6,6,15,'#7fa082');
  } else if (kind==='agave') {
   for(let i=0;i<7;i++) {
    const a=i*Math.PI*2/7, color=i%2?'#70988a':'#91a887';
    for(let j=0;j<3;j++)v.box(Math.cos(a)*(3+j*3)-1,Math.sin(a)*(3+j*3)-1,j*3,4,4,5,color);
   }
   v.box(-1,-1,0,3,3,17,'#837b56').box(-1,-1,16,3,3,4,'#e4b570');
  } else if (kind==='pineSnow') {
   // Conical dark alpine spruce with thick sunlit white snow-laden boughs & embedded roots.
   v.box(-3,-3,-9,6,6,24,'#4d392c').box(-3,-2,0,3,4,15,'#604a3b');
   const tiers=[[12,18,9,'#234439','#2d5446'],[24,15,9,'#264a3e','#325d4e'],[36,11,9,'#2a5244','#386655'],[48,7,9,'#2e5a4a','#3d6e5c']];
   for(const [z,rad,h,cDark,cMid] of tiers){
    v.box(-rad,-rad+3,z,rad*2,(rad-3)*2,h-3,cDark);
    v.box(-rad+3,-rad,z,(rad-3)*2,rad*2,h-3,cMid);
    // Thick snow cap layered across the upper boughs of each tier
    const sRad=rad-2;
    v.box(-sRad,-sRad+2,z+h-3,sRad*2,(sRad-2)*2,3,'#dce8f2');
    v.box(-sRad+2,-sRad,z+h-3,(sRad-2)*2,sRad*2,3,'#eef5fb');
    if(rad>=11)v.box(-rad+1,-3,z+h-5,rad*2-2,6,3,'#e6f0f8');
   }
   v.box(-4,-4,56,8,8,6,'#315f4f').box(-3,-3,60,6,6,5,'#f1f7fc').box(-2,-2,64,4,4,4,'#ffffff');
  } else if (kind==='snowBush') {
   // Low frosted evergreen scrub dusted with crisp snow tufts.
   v.box(-9,-6,-3,18,12,9,'#2f4c42').box(-6,-9,-3,12,18,9,'#3a5b4f');
   v.box(-6,-5,6,12,10,5,'#47695c');
   v.box(-8,-4,7,7,7,4,'#e4eef6').box(1,-6,8,7,8,4,'#eef5fb').box(-4,1,9,8,6,4,'#d8e5f0');
  } else if (kind==='oak') {
   // Sturdy temperate woodland oak with flared roots and multi-tiered sunlit emerald/olive canopy.
   v.box(-5,-5,-9,10,10,12,'#553c29').box(-4,-4,0,8,8,27,'#644832').box(-4,-3,3,3,6,24,'#7a5a40');
   v.box(-10,-3,21,20,6,5,'#5e432e').box(-3,-10,23,6,20,5,'#5e432e');
   // Shaded lower foliage skirt
   v.box(-17,-14,25,34,28,10,'#375c30').box(-14,-17,25,28,34,10,'#3f6834');
   // Mid-crown leafy lobes
   v.box(-19,-11,32,38,22,12,'#4c7c39').box(-11,-19,32,22,38,12,'#55883e');
   v.box(-14,-14,42,28,28,11,'#629443');
   // Sunlit upper canopy clusters
   v.box(-11,-9,51,22,18,8,'#79a64c').box(-7,-11,53,14,22,7,'#8bb456').box(-6,-6,58,12,12,5,'#9bc062');
  } else if (kind==='pine') {
   // Tall tapered woodland conifer pine with embedded roots.
   v.box(-3,-3,-9,6,6,24,'#583e2c').box(-3,-2,0,3,4,15,'#6e503a');
   const tiers=[[12,17,10,'#274f30','#326138'],[23,14,10,'#2d5935','#3a6c40'],[34,11,10,'#35653b','#447946'],[45,8,10,'#407243','#53884d'],[55,5,8,'#4f834a','#689955']];
   for(const [z,rad,h,cDark,cMid] of tiers){
    v.box(-rad,-rad+3,z,rad*2,(rad-3)*2,h,cDark);
    v.box(-rad+3,-rad,z,(rad-3)*2,rad*2,h,cMid);
   }
   v.box(-3,-3,62,6,6,6,'#6f9f58');
  } else if (kind==='bush') {
   // Dense low meadow shrub with sunlit leaf highlights.
   v.box(-10,-7,-3,20,14,10,'#3b6432').box(-7,-10,-3,14,20,10,'#487639');
   v.box(-8,-6,6,16,12,6,'#5c8c42').box(-5,-4,10,10,8,4,'#78a34e');
   v.box(-7,2,9,4,4,4,'#9bb85b').box(4,-5,9,4,4,4,'#c9c26e');
  } else {
   for (let i=0;i<6;i++) {
    const a=i*Math.PI/3;
    v.box(Math.cos(a)*6,Math.sin(a)*6,0,3,3,4+hash(i,7)*12,i%2?'#898661':'#aba273');
   }
  }
  const model=v.finish();
  const bakedSun=kind==='oak'||kind==='pine'||kind==='pineSnow'||kind==='bush'||kind==='snowBush';
  for(let lod=model;lod;lod=lod.coarse){
   lod.plant=true;
   if(bakedSun)lod.scenery=true;
  }
  return model;
 }
 root.IronSands.Models={tank,obstacle,plant};
})(globalThis);
