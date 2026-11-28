/* Solid scenery cells are shared by drawing, driving and projectiles. */
(function(root){
 'use strict';
 const {hash,clamp}=root.IronSands,STEP=4;
 const DEBRIS_PALETTES=Object.freeze({
  desert:Object.freeze({
   steel:Object.freeze(['#397282','#76d4e0','#eab446']),
   fuelDepot:Object.freeze(['#c94937','#df973e','#3a3533']),
   oilTank:Object.freeze(['#d44432','#b8bcc0','#f0a338']),
   pipeArch:Object.freeze(['#586c74','#b4bec4','#cf4a36']),
   radome:Object.freeze(['#eef5fc','#df5936','#8d9aa8']),
   bunker:Object.freeze(['#8696a6','#5c6b7a','#dce8f3']),
   glacier:Object.freeze(['#72a8c7','#eef6fc','#4d708c']),
   castleTower:Object.freeze(['#9b988d','#6e6c63','#54703e']),
   windmill:Object.freeze(['#d4c9b0','#543c2b','#e8dec4']),
   bridgeWall:Object.freeze(['#8d8b80','#b8b4a6','#5c7544']),
   house:Object.freeze(['#e4a57a','#a66755','#8b463f']),
   garage:Object.freeze(['#e4c397','#587977','#a66755']),
   ruin:Object.freeze(['#cc8364','#a66755','#8b463f']),
   waterTower:Object.freeze(['#8e574d','#cfaa7e','#746360']),
   breachWall:Object.freeze(['#b97453','#e3ae7d','#825044']),
   stone:Object.freeze(['#ccad76','#b59868','#9c8056']),
   rock:Object.freeze(['#ba765b','#dc9b6c','#a66556']),
   mound:Object.freeze(['#daab77','#cf976b','#b88358']),
   shed:Object.freeze(['#ad8060','#8b5832','#b3ae91']),
   fence:Object.freeze(['#bf8b50','#8b5832','#a37245']),
   cactus:Object.freeze(['#507d70','#8ba68a','#c4a867']),
   ground:Object.freeze(['#d4a774','#b88c5e','#9c7853'])
  }),
  snow:Object.freeze({
   steel:Object.freeze(['#407087','#8be2f0','#f2bc42']),
   fuelDepot:Object.freeze(['#c94937','#d6e4f0','#3a3533']),
   oilTank:Object.freeze(['#d44432','#c4ccd2','#f0a338']),
   pipeArch:Object.freeze(['#536674','#dce8f3','#df5836']),
   radome:Object.freeze(['#f0f6fc','#df5936','#8697a8']),
   bunker:Object.freeze(['#8696a6','#eef5fc','#576675']),
   glacier:Object.freeze(['#72a8c7','#eef6fc','#4d708c']),
   castleTower:Object.freeze(['#9b988d','#dce8f3','#6e6c63']),
   windmill:Object.freeze(['#d4c9b0','#eef5fc','#543c2b']),
   bridgeWall:Object.freeze(['#7f8e9e','#ebf3fa','#5f6f80']),
   house:Object.freeze(['#eef4fa','#8d9aa8','#5c6a79']),
   garage:Object.freeze(['#d5e2ee','#758494','#485766']),
   ruin:Object.freeze(['#aeb9c4','#6d7a89','#dce8f3']),
   waterTower:Object.freeze(['#d8573b','#e6f1fa','#586a7c']),
   breachWall:Object.freeze(['#b9d8ec','#68788a','#eef5fc']),
   stone:Object.freeze(['#7f8e9e','#ebf3fa','#5f6f80']),
   rock:Object.freeze(['#637386','#eef5fb','#4d5c6d']),
   mound:Object.freeze(['#eef5fb','#d4e1ec','#b8cbe0']),
   shed:Object.freeze(['#59473a','#dce8f3','#47382e']),
   fence:Object.freeze(['#68594e','#e4eff8','#4b3f37']),
   pineSnow:Object.freeze(['#eef5fc','#425e52','#5a473a']),
   ground:Object.freeze(['#e6f0f8','#c6d8e8','#8b9fb2'])
  }),
  woodland:Object.freeze({
   steel:Object.freeze(['#3a6c74','#78d6e2','#eab446']),
   fuelDepot:Object.freeze(['#c94937','#5b787a','#3a3533']),
   oilTank:Object.freeze(['#d44432','#9da4aa','#f0a338']),
   pipeArch:Object.freeze(['#53666c','#8f9ba3','#cf4a36']),
   radome:Object.freeze(['#eef5fc','#df5936','#8697a8']),
   bunker:Object.freeze(['#7f847a','#5c7544','#5a5e56']),
   glacier:Object.freeze(['#72a8c7','#eef6fc','#4d708c']),
   castleTower:Object.freeze(['#9b988d','#6e6c63','#54703e']),
   windmill:Object.freeze(['#d4c9b0','#543c2b','#9a483a']),
   bridgeWall:Object.freeze(['#8d8b80','#b8b4a6','#5c7544']),
   house:Object.freeze(['#b46e54','#cfc1a5','#4f3d2e']),
   garage:Object.freeze(['#9a483a','#b46e54','#556168']),
   ruin:Object.freeze(['#b46e54','#86867c','#5b7543']),
   waterTower:Object.freeze(['#9a483a','#b6ac98','#523d2d']),
   breachWall:Object.freeze(['#8c887c','#b0624b','#5b7145']),
   stone:Object.freeze(['#86867c','#607c47','#6b6b62']),
   rock:Object.freeze(['#7e837c','#5c7a43','#5d625d']),
   mound:Object.freeze(['#6e8a4e','#6b5a44','#5e7844']),
   shed:Object.freeze(['#8b6b4c','#55626a','#4d3a2c']),
   fence:Object.freeze(['#755941','#56773f','#4e3a2a']),
   oak:Object.freeze(['#5e8744','#7ca355','#694e38']),
   pine:Object.freeze(['#456942','#5e8251','#5c4635']),
   ground:Object.freeze(['#6e8b4e','#786248','#56703d'])
  })
 });
 const SUNSET_BUILDING_DEBRIS=Object.freeze(['#8a5b4a','#434b52','#d89452']);
 function debrisColors(kind,biome='desert',mood=''){
  if(mood==='sunset'&&(kind==='house'||kind==='garage'||kind==='ruin'||kind==='shed'))return SUNSET_BUILDING_DEBRIS;
  const set=DEBRIS_PALETTES[biome]||DEBRIS_PALETTES.desert;
  return set[kind]||set.ground;
 }
 // Build exact 4-unit voxel grids in flat typed arrays and merge solid collision boxes without sorting.
 function geometry(o){
  const rev=o.revision||0;
  if(o.geometry?.revision===rev)return o.geometry;
  const w=o.w,h=o.h,z=o.height,kind=o.kind,biome=o.biome||'desert',mood=o.mood||'';
  const snow=biome==='snow',wood=biome==='woodland',sunset=!snow&&!wood&&mood==='sunset';
  const prevBase=!o.broken&&o.geometry?._base;
  const reuseBase=prevBase&&prevBase.kind===kind&&prevBase.biome===biome&&prevBase.mood===mood&&prevBase.w===w&&prevBase.h===h&&prevBase.z===z&&prevBase.x===o.x&&prevBase.y===o.y&&prevBase.variant===(o.variant||0);
  let iMin,iMax,jMin,jMax,kMin,kMax,ni,nj,nk,strideK,grid,palette,baseSnapshot=null;
  if(reuseBase){
   ({iMin,iMax,jMin,jMax,kMin,kMax,ni,nj,nk,strideK,palette}=prevBase);
   grid=prevBase.grid.slice();
   baseSnapshot=prevBase;
  }else{
   const halfW=Math.max(w*.5,kind==='waterTower'?36:0);
   const halfH=Math.max(h*.5,kind==='waterTower'?36:0);
   const padX=o.broken?24:8,padY=o.broken?12:12;
   const tallExtra=kind==='house'||kind==='garage'||kind==='ruin';
   const heroExtra=kind==='waterTower'||kind==='fuelDepot'||kind==='oilTank'||kind==='pipeArch'||kind==='radome'||kind==='bunker'||kind==='glacier'||kind==='castleTower'||kind==='windmill'||kind==='bridgeWall';
   const padZ=o.broken?16:tallExtra?60:heroExtra?24:(kind==='shed'&&(snow||wood))?24:8;
   iMin=Math.floor((-halfW-padX)/4);iMax=Math.ceil((halfW+padX+4)/4);
   jMin=Math.floor((-halfH-padY)/4);jMax=Math.ceil((halfH+padY+4)/4);
   kMin=0;kMax=Math.max(4,Math.ceil((Math.max(z,kind==='waterTower'?144:0)+padZ)/4));
   ni=iMax-iMin;nj=jMax-jMin;nk=kMax-kMin;strideK=ni*nj;
   grid=new Uint8Array(strideK*nk);
   palette=[null];
   const colorIds=new Map();
   function cid(color){
    let id=colorIds.get(color);
    if(id===undefined){id=palette.length;palette.push(color);colorIds.set(color,id);}
    return id;
   }
   function setCell(i,j,k,c){
    if(i<iMin||i>=iMax||j<jMin||j>=jMax||k<kMin||k>=kMax)return;
    grid[(k-kMin)*strideK+(j-jMin)*ni+(i-iMin)]=c;
   }
   function box(x,y,zz,bw,bh,bz,color){
    const c=cid(color);
    const i0=Math.max(iMin,Math.round(x/4)),i1=Math.min(iMax,Math.round((x+bw)/4));
    const j0=Math.max(jMin,Math.round(y/4)),j1=Math.min(jMax,Math.round((y+bh)/4));
    const k0=Math.max(kMin,Math.round(zz/4)),k1=Math.min(kMax,Math.round((zz+bz)/4));
    if(i0>=i1||j0>=j1||k0>=k1)return;
    for(let k=k0;k<k1;k++){
     const baseK=(k-kMin)*strideK;
     for(let j=j0;j<j1;j++){
      const baseJ=baseK+(j-jMin)*ni;
      for(let i=i0;i<i1;i++)grid[baseJ+(i-iMin)]=c;
     }
    }
   }
   const profile=Math.floor(hash(Math.round(o.x),Math.round(o.y))*6);
   const variant=o.variant%3||0;
   const palettes=snow
    ?[['#8d9aa8','#485766','#3a5c70'],['#aeb9c4','#3e4e5e','#385669'],['#758494','#4e5d6c','#406073']]
    :wood
    ?[['#cfc1a5','#9a483a','#4c3a2b'],['#b46e54','#556168','#453427'],['#c4b391','#a6503b','#3f5e42']]
    :sunset
    ?[['#8a5b4a','#434b52','#3e3634'],['#7a6258','#3c454d','#393332'],['#665856','#485058','#3b3534']]
    :[['#e4a57a','#8b463f','#37797b'],['#e4c397','#448a88','#3d646e'],['#cc8364','#995144','#426975']];
   const foundation=snow
    ?['#5c6a79','#677584','#505e6d'][variant]
    :wood
    ?['#7c7d72','#747368','#6f7567'][variant]
    :sunset
    ?['#54443f','#4e4644','#474242'][variant]
    :['#a66755','#ab8468','#985e52'][variant];
   const [wall,accent,door]=palettes[variant];
   if(o.broken){
    if(kind==='fuelDepot'||kind==='oilTank'){
     const debris=['#2b2625','#b84635','#d68a3e','#8f989e','#484240'];
     box(-w*.38,-h*.34,0,w*.76,h*.68,4,'#262120');
     for(let i=0;i<32;i++){
      const x=(hash(i,13)-.5)*w*1.04,y=(hash(i,29)-.5)*h*1.04;
      box(x,y,0,8+hash(i,37)*12,8,4+hash(i,47)*8,debris[i%debris.length]);
     }
    }else if(kind==='radome'||kind==='bunker'||kind==='glacier'){
     const debris=debrisColors(kind,biome);
     for(let i=0;i<28;i++){const x=(hash(i,15)-.5)*w,y=(hash(i,27)-.5)*h;box(x,y,0,8+hash(i,39)*12,8,4+hash(i,51)*8,debris[i%3]);}
    }else if(kind==='castleTower'||kind==='windmill'||kind==='bridgeWall'||kind==='pipeArch'){
     const debris=debrisColors(kind,biome);
     for(let i=0;i<28;i++){const x=(hash(i,17)-.5)*w,y=(hash(i,23)-.5)*h;box(x,y,0,8+hash(i,31)*12,8,4+hash(i,41)*8,debris[i%3]);}
    }else{
     const debris=snow
      ?(kind==='steel'||kind==='shed'?['#4d5b68','#6a5a4d','#dce8f2']:['#707e8c','#92a0ae','#dbe7f2'])
      :wood
      ?(kind==='steel'?['#546e72','#737770','#4f3d2e']:['#9e5543','#7d7f76','#5c4635'])
      :sunset
      ?(kind==='steel'?['#434b52','#6b757d','#d89452']:['#8a5b4a','#665856','#434b52'])
      :(kind==='steel'||kind==='shed'?['#687e7a','#8b5e4e','#936c53']:['#a57665','#b18772','#c29171']);
     for(let i=0;i<28;i++){const x=(hash(i,11)-.5)*w,y=(hash(i,22)-.5)*h;box(x,y,0,8+hash(i,33)*12,8,4+hash(i,44)*8,debris[i%3]);}
    }
   }else if(kind==='oilTank'){
    // Giant cylindrical industrial oil storage tank with explosive hazard belts & catwalk
    const rad=Math.min(w,h)*.48,radSq=rad*rad;
    const bodyA=variant%2?'#d6c4a9':'#b8bec2',bodyB=variant%2?'#bda88a':'#9ba4ab';
    const cPlinth=cid('#5d534a'),cPlinthHi=cid('#7a6d60'),cBodyA=cid(bodyA),cBodyB=cid(bodyB);
    const cRib=cid('#6d7780'),cRed=cid('#d44432'),cAmber=cid('#f0a438'),cCream=cid('#efe2bf');
    const cRoof=cid('#8c969e'),cRoofHi=cid('#c4ccd2');
    const kTop=Math.max(10,Math.round(z/4));
    for(let k=0;k<kTop;k++){
     const zz=k*4,baseK=(k-kMin)*strideK;
     const layerR=k>=kTop-2?rad*(k===kTop-1?.76:.90):k<2?rad*1.03:rad;
     const lSq=layerR*layerR;
     for(let j=jMin;j<jMax;j++){
      const cy=(j+.5)*4,baseJ=baseK+(j-jMin)*ni;
      for(let i=iMin;i<iMax;i++){
       const cx=(i+.5)*4,d2=cx*cx+cy*cy;
       if(d2>lSq)continue;
       let col=cBodyA;
       if(k<2){col=k===1?cPlinthHi:cPlinth;}
       else if(k>=kTop-2){col=k===kTop-1?cRoofHi:cRoof;}
       else if(k===5||k===6){col=((i+j+k)&1)?cRed:cRed;}
       else if(k===7){col=((i+j)&1)?cAmber:cCream;}
       else if(k===kTop-4){col=cRed;}
       else if(Math.abs(cx)<3||Math.abs(cy)<3){col=cRib;}
       else if(k%3===0){col=cBodyB;}
       grid[baseJ+(i-iMin)]=col;
      }
     }
    }
    // Side industrial ladder & yellow safety rail + rooftop pressure dome & valve stack
    const lx=-Math.round(rad/4)*4-4;
    box(lx,-6,0,4,12,z-4,'#48525a');
    for(let zz=8;zz<z-8;zz+=12)box(lx,-6,zz,4,12,4,'#e6a93c');
    box(-rad*.55,-4,z,rad*1.1,8,4,'#4e5c64');
    box(-8,-8,z,16,16,8,'#6c7a82');
    box(-4,-4,z+8,8,8,4,'#d94834');
   }else if(kind==='pipeArch'){
    // Towering overhead refinery pipeline gantry: outer legs only, z>=56 clear span for heavy tanks!
    const spanY=h>=w;
    const span=spanY?h:w,thick=spanY?w:h;
    const leg=16,bridgeZ=56,topZ=Math.max(96,z);
    const pbox=(u,v,zz,du,dv,dz,c)=>spanY?box(v,u,zz,dv,du,dz,c):box(u,v,zz,du,dv,dz,c);
    // Two sturdy outer H-beam support legs (leaving full center clear!)
    for(const side of [-1,1]){
     const u0=side<0?-span/2:span/2-leg;
     pbox(u0,-thick/2,0,leg,thick,8,'#786a5c');
     pbox(u0,-thick/2+2,8,leg,thick-4,4,'#262f35');
     pbox(u0,-thick/2+2,12,leg,thick-4,4,'#e8ad3a');
     pbox(u0,-thick/2+2,16,leg,thick-4,topZ-24,'#495a63');
     pbox(u0,-thick/2+2,16,4,thick-4,topZ-24,'#7b929c');
     pbox(u0+leg-4,-thick/2+2,16,4,thick-4,topZ-24,'#7b929c');
     for(let zz=24;zz<topZ-16;zz+=16)pbox(u0,-thick/2,zz,leg,thick,4,'#607680');
    }
    // Overhead steel truss bridge deck & yellow catwalk safety rails (strictly z >= 56!)
    pbox(-span/2,-thick/2,bridgeZ,span,thick,8,'#3a4952');
    pbox(-span/2,-thick/2,bridgeZ+8,span,4,8,'#e6aa3c');
    pbox(-span/2,thick/2-4,bridgeZ+8,span,4,8,'#e6aa3c');
    for(let u=-span/2+16;u<span/2-12;u+=20){
     pbox(u,-thick/2,bridgeZ-4,4,thick,4,'#536770');
     pbox(u,-thick/2,bridgeZ+16,4,thick,4,'#78909a');
    }
    // Twin massive overhead industrial refinery pipelines (silver crude + ochre gas + red clamps)
    pbox(-span/2,-thick/2+4,bridgeZ+12,span,12,16,'#b4bec4');
    pbox(-span/2,-thick/2+6,bridgeZ+24,span,8,4,'#d8e1e6');
    pbox(-span/2,thick/2-14,bridgeZ+16,span,10,12,'#c97b42');
    pbox(-span/2,thick/2-12,bridgeZ+24,span,6,4,'#e5a659');
    for(let u=-span/2+20;u<span/2-16;u+=24){
     pbox(u,-thick/2+2,bridgeZ+10,4,thick-4,20,'#cf4a36');
    }
    // Central expansion loop & high aviation warning beacon
    pbox(-24,-6,bridgeZ+28,48,12,12,'#8d9aa2');
    pbox(-16,-4,bridgeZ+40,32,8,8,'#586c74');
    pbox(-4,-4,bridgeZ+48,8,8,8,'#e85c38');
   }else if(kind==='radome'){
    // Massive white-and-orange geodesic spherical Arctic Radar Dome on snow-banked octagonal plinth
    const baseR=Math.min(w,h)*.46,domeR=Math.min(w,h)*.40,domeCZ=96;
    const cConc=cid('#7e8e9e'),cConcDk=cid('#627282'),cSnow=cid('#eef5fc'),cSnowSh=cid('#d5e3f0');
    const cDeck=cid('#48596a'),cOrange=cid('#df5836'),cDomeA=cid('#f1f7fc'),cDomeB=cid('#d9e6f2'),cSeam=cid('#97aec2');
    // Octagonal concrete plinth (z = 0..48)
    for(let k=0;k<13;k++){
     const zz=k*4,baseK=(k-kMin)*strideK;
     const r=k===12?baseR*1.03:baseR;
     for(let j=jMin;j<jMax;j++){
      const cy=(j+.5)*4,ay=Math.abs(cy),baseJ=baseK+(j-jMin)*ni;
      for(let i=iMin;i<iMax;i++){
       const cx=(i+.5)*4,ax=Math.abs(cx);
       if(ax>r||ay>r||ax+ay>r*1.42)continue;
       let col=cConc;
       if(k===12){col=(ax>r-6||ay>r-6||ax+ay>r*1.42-8)?cOrange:cDeck;}
       else if(k===11){col=cDeck;}
       else if(k<4&&hash(i*3+k,j*5)>.42){col=k<2?cSnow:cSnowSh;}
       else if(k%3===0){col=cConcDk;}
       grid[baseJ+(i-iMin)]=col;
      }
     }
    }
    // Recessed armored entry hatch on south side of plinth
    box(-10,baseR-6,0,20,8,28,'#33404c');box(-14,baseR-6,28,28,8,4,'#48596a');
    // Giant spherical geodesic dome (z = 52..144)
    const dSq=domeR*domeR;
    for(let k=13;k<kMax;k++){
     const cz=(k+.5)*4-domeCZ,cz2=cz*cz;
     if(cz2>dSq)continue;
     const baseK=(k-kMin)*strideK;
     for(let j=jMin;j<jMax;j++){
      const cy=(j+.5)*4,cyz2=cz2+cy*cy;
      if(cyz2>dSq)continue;
      const baseJ=baseK+(j-jMin)*ni;
      for(let i=iMin;i<iMax;i++){
       const cx=(i+.5)*4;
       if(cx*cx+cyz2>dSq)continue;
       const seam=Math.abs(cx+cy+cz)%18<3||Math.abs(cx-cy+cz)%18<3||Math.abs(cz)%16<2;
       let col=seam?cSeam:(((i+j+k)&1)?cDomeA:cDomeB);
       if(Math.abs(cz)<6||(Math.abs(cx)<4&&cz>-12)||(Math.abs(cy)<4&&cz>-12))col=cOrange;
       grid[baseJ+(i-iMin)]=col;
      }
     }
    }
    // Top arctic aviation beacon mast
    box(-4,-4,domeCZ+domeR-2,8,8,10,'#48596a');
    box(-2,-2,domeCZ+domeR+6,4,4,8,'#e85838');
   }else if(kind==='bunker'){
    // Low wide reinforced arctic concrete pillbox with sloped glacis, dark firing embrasures & snow roof
    const concA=snow?'#8595a5':'#88867c',concB=snow?'#687888':'#6c6b62',concDk=snow?'#4e5d6d':'#52524a';
    const capA=snow?'#e4eef7':'#6d7a58',capB=snow?'#f4f9ff':'#5c7442';
    box(-w/2,-h/2,0,w,h,12,concB);
    box(-w/2+4,-h/2+4,12,w-8,h-8,24,concA);
    // Corner buttress ribs
    for(const sx of [-w/2+4,w/2-12])for(const sy of [-h/2+4,h/2-12])box(sx,sy,12,8,8,24,concDk);
    // Snowdrifts / mossy embankments against lower glacis
    for(let x=-w/2;x<w/2;x+=8){
     if(hash(x,19)>.35)box(x,-h/2,0,8,4,8,capA);
     if(hash(x,29)>.35)box(x,h/2-4,0,8,4,8,capA);
    }
    // Dark recessed firing embrasure slits along front, back & side walls
    const slitW=Math.max(24,Math.round(w*.44/4)*4);
    box(-slitW/2,-h/2+4,20,slitW,4,8,'#1d272f');box(-slitW/2-4,-h/2+4,28,slitW+8,4,4,'#41515e');
    box(-slitW/2,h/2-8,20,slitW,4,8,'#1d272f');box(-slitW/2-4,h/2-8,28,slitW+8,4,4,'#41515e');
    box(-w/2+4,-12,20,4,24,8,'#1d272f');box(w/2-8,-12,20,4,24,8,'#1d272f');
    // Heavy blast roof slab + thick snow cap + observation periscope cupola
    box(-w/2,-h/2,36,w,h,4,concDk);
    box(-w/2+4,-h/2+4,40,w-8,h-8,4,capA);
    box(-w/2+12,-h/2+12,44,Math.max(12,w-24),Math.max(12,h-24),4,capB);
    box(-8,-8,44,16,16,8,'#3f4e5c');box(-4,-4,52,8,8,4,snow?'#eef5fc':'#5a6368');
   }else if(kind==='glacier'){
    // Tall jagged icy-blue & snow-capped crystalline glacial spire
    const seam=profile*.55;
    const iceBeds=['#3b5972','#4d7290','#6ba3c4','#8ec4dc','#b8e0f0'].map(cid);
    const cSnowA=cid('#eff7fd'),cSnowB=cid('#d8e8f5');
    const invW=1/(w*.5),invH=1/(h*.5);
    for(let zz=0;zz<z;zz+=4){
     const level=zz/z,taper=1-.74*Math.pow(level,1.08);
     const k=Math.round(zz/4),baseK=(k-kMin)*strideK;
     const shiftX=Math.sin(seam+level*1.6)*.14,shiftY=Math.cos(seam-level*1.2)*.10;
     for(let yy=-h/2;yy<h/2;yy+=4){
      const dy=(yy+2)*invH,j=Math.round(yy/4);
      if(j<jMin||j>=jMax)continue;
      const baseJ=baseK+(j-jMin)*ni;
      for(let xx=-w/2;xx<w/2;xx+=4){
       const dx=(xx+2)*invW;
       const rx=dx+shiftX,ry=dy+shiftY;
       const r1=Math.hypot(rx,ry);
       const r2=Math.hypot((dx-.28)*1.35,(dy+.18)*1.35)+level*.22;
       const rad=Math.min(r1,r2);
       if(rad>1)continue;
       const ang=Math.atan2(ry,rx);
       const facet=1-.18*Math.abs(Math.sin(ang*3+seam))-.10*Math.cos(ang*5-seam);
       const lim=taper*facet;
       if(rad>lim)continue;
       const i=Math.round(xx/4);
       if(i<iMin||i>=iMax)continue;
       let col=iceBeds[Math.min(iceBeds.length-1,Math.floor(level*iceBeds.length+(Math.sin(ang*2+seam)*.4)))];
       if(level>=.70||zz>=z-8||(level>=.42&&rad>lim-.13)){
        col=(level>=.78||zz>=z-4)?cSnowA:cSnowB;
       }
       grid[baseJ+(i-iMin)]=col;
      }
     }
    }
   }else if(kind==='castleTower'){
    // Medieval European stone castle keep with corner buttresses, arrow slits & crenellated battlements
    const sw=Math.min(w-12,72),sh=Math.min(h-12,72);
    const keepTop=Math.max(108,z-36);
    // Battered mossy stone foundation
    box(-sw/2-4,-sh/2-4,0,sw+8,sh+8,20,'#7c7e71');
    box(-sw/2-4,-sh/2-4,0,sw+8,sh+8,8,'#56713f');
    // Main limestone keep shaft + projecting corner stone buttresses
    box(-sw/2,-sh/2,20,sw,sh,keepTop-20,'#9b988d');
    for(let zz=28;zz<keepTop;zz+=16)box(-sw/2,-sh/2,zz,sw,sh,4,'#88857a');
    for(const sx of [-sw/2-4,sw/2-12])for(const sy of [-sh/2-4,sh/2-12]){
     box(sx,sy,12,16,16,keepTop-12,'#7a786e');
     box(sx,sy,12,16,16,8,'#597442');
    }
    // Arched medieval timber gate + recessed arrow-slit windows on all 4 sides
    box(-10,-sh/2-4,0,20,8,32,'#4a3627');box(-14,-sh/2-4,32,28,8,4,'#6d6b62');
    for(const zz of [48,78]){
     box(-4,-sh/2,zz,8,4,16,'#273339');box(-4,sh/2-4,zz,8,4,16,'#273339');
     box(-sw/2,-4,zz,4,8,16,'#273339');box(sw/2-4,-4,zz,4,8,16,'#273339');
    }
    // Overhanging stone machicolations & crenellated medieval battlements (merlons!)
    const bw=sw+12,bh=sh+12;
    box(-bw/2,-bh/2,keepTop,bw,bh,12,'#828076');
    box(-bw/2+4,-bh/2+4,keepTop+8,bw-8,bh-8,4,'#5b5a53');
    for(let u=-bw/2;u<bw/2;u+=12){
     box(u,-bh/2,keepTop+12,8,8,8,'#a8a599');
     box(u,bh/2-8,keepTop+12,8,8,8,'#a8a599');
    }
    for(let v=-bh/2+12;v<bh/2-8;v+=12){
     box(-bw/2,v,keepTop+12,8,8,8,'#a8a599');
     box(bw/2-8,v,keepTop+12,8,8,8,'#a8a599');
    }
    // Inner dark-timber hoarding & slate turret spire + crimson castle banner
    box(-22,-22,keepTop+12,44,44,12,'#4d3b2d');
    box(-18,-18,keepTop+24,36,36,8,'#4e5d68');
    box(-12,-12,keepTop+32,24,24,8,'#637480');
    box(-6,-6,keepTop+40,12,12,8,'#4e5d68');
    box(-2,-2,keepTop+48,4,4,8,'#3a3f44');
    box(2,-2,keepTop+50,12,4,6,'#be4436');
   }else if(kind==='windmill'){
    // Iconic European village windmill: stone plinth, tapered timber/plaster tower, conical cap & giant cross sails
    const cBase=cid('#8c8a7e'),cBaseDk=cid('#727167'),cMoss=cid('#5a7542');
    const cPlaster=cid('#d6cbb2'),cTimber=cid('#523d2d'),cCapA=cid(variant%2?'#525f68':'#9a483a'),cCapB=cid(variant%2?'#687782':'#b25846');
    const kTop=Math.min(kMax-2,Math.round(Math.min(z,128)/4));
    for(let k=0;k<kTop;k++){
     const zz=k*4,baseK=(k-kMin)*strideK;
     let r=24;
     if(zz<36)r=26-zz*.06;
     else if(zz<104)r=24-(zz-36)*.11;
     else r=Math.max(4,20-(zz-104)*.72);
     const r2=r*r;
     for(let j=jMin;j<jMax;j++){
      const cy=(j+.5)*4,baseJ=baseK+(j-jMin)*ni;
      for(let i=iMin;i<iMax;i++){
       const cx=(i+.5)*4;
       if(cx*cx+cy*cy>r2)continue;
       let col=cPlaster;
       if(zz<8){col=((i+j)&1)?cMoss:cBaseDk;}
       else if(zz<36){col=(k%3===0)?cBaseDk:cBase;}
       else if(zz>=104){col=(k&1)?cCapA:cCapB;}
       else if(zz===36||zz===68||zz===100){col=cTimber;}
       grid[baseJ+(i-iMin)]=col;
      }
     }
    }
    // Mill door & small upper windows
    const faceX=variant%2===0?-1:1;
    box(faceX<0?-26:20,-8,0,6,16,24,'#4e3828');
    box(-6,-22,52,12,4,12,'#344850');box(-6,18,52,12,4,12,'#344850');
    // Giant bold X-cross wooden lattice sails mounted proudly on the windward face (z = 60..140, above tank roof!)
    const hubZ=100,hubX=faceX*22;
    box(faceX<0?-28:18,-4,hubZ-4,10,8,8,'#3a4146');
    const cSpar=cid('#543c2b'),cSailA=cid('#ece2c8'),cSailB=cid('#d2c29d');
    const sx=faceX<0?-28:24;
    for(const [dy,dz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){
     for(let s=4;s<=36;s+=4){
      const py=dy*s,pz=hubZ+dz*s;
      box(sx,py-2,pz-2,4,4,4,'#543c2b');
      if(s>=10){
       // Broad lattice sail vane trailing off each diagonal spar
       const vy=py-dz*4,vz=pz+dy*4;
       const vy2=py-dz*8,vz2=pz+dy*8;
       box(sx,vy-2,vz-2,4,4,4,(s%8===0)?'#543c2b':'#ece2c8');
       box(sx,vy2-2,vz2-2,4,4,4,(s%8===0)?'#d2c29d':'#ece2c8');
      }
     }
    }
    // Rear timber tailpole bracing the mill cap
    box(-faceX*20,-2,44,4,4,60,'#543c2b');
   }else if(kind==='bridgeWall'){
    // Low weathered European cobblestone bridge parapet (height ~18 for hull-down shooting!)
    const wallH=Math.max(12,z);
    const bodyA=snow?'#7e8d9d':'#8d8b80',bodyB=snow?'#627282':'#747369',cap=snow?'#ebf3fa':'#b9b5a7',foot=snow?'#dce8f4':'#5b7443';
    box(-w/2,-h/2,0,w,h,wallH,bodyA);
    box(-w/2,-h/2,0,w,h,4,foot);
    box(-w/2,-h/2,wallH-4,w,h,4,cap);
    const vertical=h>w,span=vertical?h:w;
    for(let u=-span/2;u<span/2;u+=24){
     if(vertical)box(-w/2,u,4,w,4,wallH-8,bodyB);else box(u,-h/2,4,4,h,wallH-8,bodyB);
    }
    // Heavier stone bollards at both ends & center
    for(const u of [-span/2,0,span/2-12]){
     if(vertical)box(-w/2-2,u,0,w+4,12,wallH+4,cap);else box(u,-h/2-2,0,12,h+4,wallH+4,cap);
    }
   }else if(kind==='rock'||kind==='mound'){
    const mound=kind==='mound',seam=profile*.48;
    const beds=snow
     ?(mound?['#d4e1ec','#e4eef6','#c2d3e2','#eef5fb']:['#4d5c6d','#637386','#798b9e','#58697c','#8da0b3'])
     :wood
     ?(mound?['#6b5a44','#5e7844','#6e8a4e','#7d9758']:['#6c706b','#7e837c','#5d625d','#8e928a','#757a73'])
     :(mound?['#cf976b','#daab77','#c28c63','#e2b781']:['#a66556','#ba765b','#dc9b6c','#c08062','#e2ae7a']);
    const bedIds=beds.map(cid);
    const snowCapA=snow?cid('#eef5fb'):0,snowCapB=snow?cid('#d7e5f2'):0;
    const mossCapA=wood?cid('#5c7a43'):0,mossCapB=wood?cid('#6f8f4f'):0;
    const invW=1/(w*.5),invH=1/(h*.5),sinSeam=Math.sin(seam);
    for(let zz=0;zz<z;zz+=4){
     const level=zz/z,taper=mound?1-.80*level**1.20:1-.40*level-.12*Math.floor(level*3);
     const k=Math.round(zz/4),offX=level*.08*sinSeam,offY=level*.13;
     const baseK=(k-kMin)*strideK;
     for(let yy=-h/2;yy<h/2;yy+=4){
      const dy=(yy+2)*invH,dyS=dy+offY,j=Math.round(yy/4);
      if(j<jMin||j>=jMax)continue;
      const baseJ=baseK+(j-jMin)*ni;
      for(let xx=-w/2;xx<w/2;xx+=4){
       const dx=(xx+2)*invW,dxS=dx+offX;
       const radiusSq=dxS*dxS+dyS*dyS;
       if(radiusSq>1)continue;
       const radius=Math.sqrt(radiusSq),angle=Math.atan2(dy,dx);
       const edge=1-.08*Math.sin(angle*3+seam)-.06*Math.cos(angle*5-seam);
       const limit=taper*edge;
       if(radius>limit)continue;
       const i=Math.round(xx/4);
       if(i<iMin||i>=iMax)continue;
       let col=bedIds[Math.abs(Math.floor((zz+xx*.11+yy*.06+profile*2)/(mound?9:7)))%bedIds.length];
       if(!mound&&snow&&(level>=.64||zz>=z-8||(level>=.46&&radius>limit-.14))){
        col=(level>=.74||zz>=z-4)?snowCapA:snowCapB;
       }else if(!mound&&wood&&(level>=.62||zz>=z-8)){
        col=((i+j)&1)?mossCapA:mossCapB;
       }else if(mound&&wood&&level>=.35){
        col=((i+j+k)&1)?mossCapA:mossCapB;
       }
       grid[baseJ+(i-iMin)]=col;
      }
     }
    }
   }else if(kind==='waterTower'){
    if(snow){
     for(const x of [-26,18])for(const y of [-24,16])box(x,y,0,8,8,88,'#485868');
     for(const zz of [16,44,68,84]){
      box(-26,-24,zz,52,8,4,'#8396a8');box(-26,16,zz,52,8,4,'#8396a8');
      box(-26,-24,zz,8,48,4,'#8396a8');box(18,-24,zz,8,48,4,'#8396a8');
     }
     box(-30,-28,84,60,56,8,'#6a7b8c');
     box(-30,-28,88,60,56,4,'#dce8f4');
     for(let zz=92;zz<132;zz+=4){
      const color=zz===104||zz===108?'#d8573b':zz===96||zz===124?'#e6f1fa':'#7e91a3';
      box(-32,-24,zz,64,48,4,color);box(-24,-32,zz,48,64,4,color);
     }
     box(-26,-26,132,52,52,4,'#d9e7f3');box(-20,-20,136,40,40,8,'#eef5fc');
     box(-10,-10,144,20,20,8,'#cad9e6');box(-4,-4,152,8,8,4,'#d8573b');
     box(-32,9,0,4,4,84,'#536475');box(-32,-11,0,4,4,84,'#536475');
     for(let zz=8;zz<84;zz+=12)box(-32,-11,zz,4,24,4,'#9eb1c2');
    }else if(wood){
     box(-24,-24,0,48,48,88,'#b6ac98');
     box(-24,-24,0,48,48,12,'#6b7857');
     for(const sx of [-24,16])for(const sy of [-24,16])box(sx,sy,12,8,8,76,'#817d72');
     box(-8,-24,0,16,4,28,'#4e3929');
     for(const zz of [36,60]){box(-4,-24,zz,8,4,12,'#36464c');box(-4,20,zz,8,4,12,'#36464c');box(-24,-4,zz,4,8,12,'#36464c');box(20,-4,zz,4,8,12,'#36464c');}
     box(-28,-28,84,56,56,8,'#523d2d');
     box(-24,-24,92,48,48,28,'#d4c8b0');
     for(const sx of [-24,20])for(const sy of [-24,20])box(sx,sy,92,4,4,28,'#4a3729');
     box(-8,-24,96,16,4,16,'#2b373b');box(-4,-24,100,8,4,8,'#efe6cf');
     box(-8,20,96,16,4,16,'#2b373b');box(-4,20,100,8,4,8,'#efe6cf');
     box(-24,-8,96,4,16,16,'#2b373b');box(-24,-4,100,4,8,8,'#efe6cf');
     box(20,-8,96,4,16,16,'#2b373b');box(20,-4,100,4,8,8,'#efe6cf');
     box(-28,-28,120,56,56,4,'#8f4234');
     box(-22,-22,124,44,44,8,'#a34e3d');
     box(-16,-16,132,32,32,8,'#8f4234');
     box(-10,-10,140,20,20,8,'#a34e3d');
     box(-4,-4,148,8,8,8,'#494e52');
    }else{
     for(const x of [-26,18])for(const y of [-24,16])box(x,y,0,8,8,88,'#746360');
     for(const zz of [16,44,68,84]){
      box(-26,-24,zz,52,8,4,'#a1836f');box(-26,16,zz,52,8,4,'#a1836f');
      box(-26,-24,zz,8,48,4,'#a1836f');box(18,-24,zz,8,48,4,'#a1836f');
     }
     box(-30,-28,84,60,56,8,'#cfaa7e');
     for(let zz=92;zz<132;zz+=4){
      const color=zz===96||zz===120?'#cdb99c':zz===124?'#cf9870':'#8e574d';
      box(-32,-24,zz,64,48,4,color);box(-24,-32,zz,48,64,4,color);
     }
     box(-26,-26,132,52,52,4,'#b1a58e');box(-18,-18,136,36,36,8,'#dcac82');
     box(-32,9,0,4,4,84,'#8b725c');box(-32,-11,0,4,4,84,'#8b725c');
     for(let zz=8;zz<84;zz+=12)box(-32,-11,zz,4,24,4,'#b39b75');
    }
   }else if(kind==='breachWall'){
    if(snow){
     box(-w/2,-h/2,0,w,h,z,'#68788a');
     box(-w/2,-h/2,0,w,h,8,'#495766');
     box(-w/2,-h/2,z-8,w,h,4,'#cfe0ee');
     box(-w/2,-h/2,z-4,w,h,4,'#eef5fc');
     for(let i=0;i<7;i++){
      const y=-h/2+12+i*16,level=12+(i%3)*8;
      box(-w/2,y,level,w,8,4,'#b9d8ec');
      box(-w/2,y+8,level-4,w,4,4,'#4d5d6d');
     }
    }else if(wood){
     box(-w/2,-h/2,0,w,h,z,'#8c887c');
     box(-w/2,-h/2,0,w,h,8,'#5b7145');
     box(-w/2,-h/2,z-4,w,h,4,'#6d6a61');
     for(let i=0;i<7;i++){
      const y=-h/2+12+i*16,level=12+(i%3)*8;
      box(-w/2,y,level,w,8,4,'#b0624b');
      box(-w/2,y+8,level-4,w,4,4,'#53514a');
     }
    }else{
     box(-w/2,-h/2,0,w,h,z,'#b97453');
     box(-w/2,-h/2,0,w,h,8,'#8f594c');
     box(-w/2,-h/2,z-4,w,h,4,'#e3ae7d');
     for(let i=0;i<7;i++){
      const y=-h/2+12+i*16,level=12+(i%3)*8;
      box(-w/2,y,level,w,8,4,'#e8bc91');
      box(-w/2,y+8,level-4,w,4,4,'#825044');
     }
    }
   }else if(kind==='steel'){
    // Heavy armored steel cover: flush solid bounds, riveted plates, cyan-steel top trim, chevron hazard band.
    const i0=Math.round(-w/8),i1=Math.round(w/8);
    const j0=Math.round(-h/8),j1=Math.round(h/8);
    const kTop=Math.max(2,Math.round(z/4));
    const vertical=h>w,uStart=vertical?j0:i0,uLen=Math.max(1,(vertical?j1:i1)-uStart);
    const cBase=cid(snow?'#2a3f4e':'#253e47'),cBolt=cid(snow?'#a8d5e4':'#8ec0cc');
    const cPlate=cid(snow?'#407087':wood?'#3a6c74':'#397282'),cRib=cid(snow?'#7cc0d4':'#6cb2bf');
    const cRivet=cid(snow?'#d8f7ff':'#bdf1f6'),cTrim=cid(snow?'#8be2f0':'#76d4e0');
    const cCap=cid(snow?'#e4f8ff':'#c4f3f7'),cCapDark=cid('#518f9c');
    const cEnd=cid('#5eaec0'),cEndDark=cid('#2a454f'),cWarnA=cid(snow?'#f2bc42':'#eab446'),cWarnB=cid('#233138');
    for(let k=0;k<kTop;k++){
     for(let j=j0;j<j1;j++){
      for(let i=i0;i<i1;i++){
       const u=(vertical?j:i)-uStart,isEnd=u===0||u===uLen-1;
       let col=cPlate;
       if(k===kTop-1){
        col=u%4===1?cCapDark:cCap;
       }else if(k===kTop-2&&kTop>=5){
        col=cTrim;
       }else if(k===0){
        col=u%4===2?cBolt:cBase;
       }else if((k===1||(k===2&&kTop>=7))&&k<kTop-2){
        col=((u+k)&3)<2?cWarnA:cWarnB;
       }else if(isEnd){
        col=k%2===0?cEnd:cEndDark;
       }else if(u%4===0){
        col=cRib;
       }else if((u%4===1||u%4===3)&&(k===3||k===kTop-3)){
        col=cRivet;
       }
       setCell(i,j,k,col);
      }
     }
    }
   }else if(kind==='fuelDepot'){
    const ironA=snow?'#d6e4f0':sunset?(variant%2?'#545e66':'#8e6451'):variant%2?'#5b878a':'#8e6451';
    const ironB=snow?'#eef5fc':sunset?(variant%2?'#707b84':'#b27f63'):variant%2?'#7ba4a4':'#b27f63';
    const bagA=snow?'#b5c2ce':wood?'#8e8c7f':'#cca775',bagB=snow?'#98a7b5':wood?'#6d7a58':'#b28c5c',bagC=snow?'#dce7f2':wood?'#a39f8f':'#d9ba8b';
    const red='#c94937',ochre='#df973e',cream='#ede0ba',teal=sunset?'#5c666e':'#4d8487',steel='#4c5d64',steelHi='#7d959e';
    const padH=4,bagTop=16,canopyZ=Math.max(36,z);
    box(-w/2,-h/2,0,w,h,padH,snow?'#6e7b88':'#7d7061');
    for(let zz=padH;zz<bagTop;zz+=4){
     const shift=((zz/4)&1)*4;
     for(let x=-w/2;x<w/2;x+=8){
      const col=((Math.floor((x+w/2+shift)/8))%3===0)?bagC:((Math.floor((x+w/2+shift)/8))%2?bagA:bagB);
      box(x,h/2-8,zz,Math.min(8,w/2-x),8,4,col);
     }
     if(zz<12){
      for(let y=-h/2+12;y<h/2-8;y+=8){
       const col=((Math.floor((y+h/2+shift)/8))%2)?bagA:bagB;
       box(-w/2,y,zz,8,Math.min(8,h/2-8-y),4,col);
       box(w/2-8,y,zz,8,Math.min(8,h/2-8-y),4,col);
      }
     }
    }
    for(const sx of [-1,1])for(const sy of [-1,1]){
     const px=sx<0?-w/2+4:w/2-12,py=sy<0?-h/2+4:h/2-12;
     box(px,py,0,8,8,4,'#2b3338');
     box(px,py,4,8,8,4,'#e4aa3f');
     box(px,py,8,8,8,4,'#2b3338');
     box(px,py,12,8,8,canopyZ-20,steel);
     box(sx<0?px:px+4,sy<0?py:py+4,12,4,4,canopyZ-20,steelHi);
    }
    box(-w/2,-h/2,canopyZ-8,w,4,4,'#3a4950');box(-w/2,h/2-4,canopyZ-8,w,4,4,'#3a4950');
    box(-w/2,-h/2,canopyZ-8,4,h,4,'#3a4950');box(w/2-4,-h/2,canopyZ-8,4,h,4,'#3a4950');
    box(-w/2,-4,canopyZ-8,w,8,4,'#3a4950');
    box(-w/2-4,-h/2-4,canopyZ-8,w+8,4,4,red);box(-w/2-4,h/2,canopyZ-8,w+8,4,4,red);
    box(-w/2-4,-h/2-4,canopyZ-4,w+8,h+8,4,ironA);
    for(let x=-w/2-4;x<w/2+4;x+=8){
     if(((Math.round((x+w/2)/8))&1)===0)box(x,-h/2-4,canopyZ-4,4,h+8,4,ironB);
    }
    box(-w/2-4,-h/2-4,canopyZ-4,w+8,4,4,cream);box(-w/2-4,h/2,canopyZ-4,w+8,4,4,cream);
    box(-w*.26,-4,canopyZ,12,12,8,'#60797f');box(-w*.26+4,0,canopyZ+8,4,4,4,'#a6bec2');
    box(w*.14,-4,canopyZ,w*.18,4,4,'#53666c');box(w*.28,-4,canopyZ+4,4,4,4,red);
    const drum=(dx,dy,dz,c1,c2=cream)=>{box(dx,dy,dz,8,8,16,c1);box(dx,dy,dz+4,8,8,4,c2);box(dx,dy,dz+12,8,8,4,'#475257');};
    if(variant===0){
     const tw=Math.max(32,Math.round((w*.64)/8)*8);
     box(-tw/2+4,-12,padH,8,24,12,'#384147');box(tw/2-12,-12,padH,8,24,12,'#384147');
     box(-tw/2,-8,12,tw,16,24,red);box(-tw/2,-12,16,tw,24,16,red);
     box(-12,-12,16,24,24,16,ochre);box(-8,-8,12,16,16,24,ochre);
     box(-tw/2+8,-12,20,4,24,8,cream);box(tw/2-12,-12,20,4,24,8,cream);
     box(-4,-4,36,8,8,4,'#9bb4b9');box(-4,-4,40,4,4,Math.max(4,canopyZ-48),'#5f757b');
     drum(-w/2+12,-h/2+8,padH,red);drum(-w/2+24,-h/2+8,padH,ochre);
     drum(w/2-24,-h/2+8,padH,ochre,red);
    }else if(variant===1){
     for(const px of [-w*.24,w*.12]){
      box(px,-8,padH,12,16,28,red);
      box(px,-8,padH+16,12,16,8,cream);
      box(px+4,-8,padH+16,4,4,8,'#2c4148');
      box(px,-8,padH+28,12,16,4,ochre);
     }
     drum(-w/2+12,h/2-20,padH,red);drum(-w/2+24,h/2-20,padH,ochre);
     drum(-w/2+16,h/2-20,padH+16,teal);
     drum(w/2-28,h/2-20,padH,ochre);drum(w/2-16,h/2-20,padH,red);
     drum(w/2-22,h/2-20,padH+16,red);
    }else{
     const siloH=Math.max(24,canopyZ-16);
     for(const sx of [-w*.22,w*.06]){
      box(sx,-10,padH,16,20,siloH,'#d8c8a9');
      box(sx-2,-6,padH,20,12,siloH,'#d8c8a9');
      box(sx,-10,padH+8,16,20,8,red);box(sx-2,-6,padH+8,20,12,8,red);
      box(sx,-10,padH+20,16,20,4,ochre);box(sx-2,-6,padH+20,20,12,4,ochre);
      box(sx,-6,padH+siloH,16,12,4,'#8fa8ad');
     }
     box(-w*.14,-2,padH+siloH-8,w*.28,4,4,'#5c747a');
     drum(-w/2+12,-h/2+10,padH,red);drum(w/2-20,-h/2+10,padH,ochre);
    }
   }else if(kind==='stone'){
    if(snow){
     box(-w/2,-h/2,0,w,h,z,'#7f8e9e');
     for(let zz=8;zz<z-4;zz+=12)box(-w/2,-h/2,zz,w,h,4,'#5f6f80');
     box(-w/2,-h/2,z-4,w,h,4,'#ebf3fa');
    }else if(wood){
     box(-w/2,-h/2,0,w,h,z,'#86867c');
     for(let zz=8;zz<z;zz+=12)box(-w/2,-h/2,zz,w,h,4,'#6b6b62');
     box(-w/2,-h/2,0,w,h,4,'#5c7644');
     const vertical=h>w;
     for(let u=-(vertical?h:w)/2;u<(vertical?h:w)/2;u+=16){
      if(vertical)box(-w/2,u,z-4,w,8,4,'#607c47');else box(u,-h/2,z-4,8,h,4,'#607c47');
     }
    }else{
     box(-w/2,-h/2,0,w,h,z,'#ccad76');for(let zz=8;zz<z;zz+=12)box(-w/2,-h/2,zz,w,h,4,'#b59868');
    }
   }else if(kind==='fence'){
    const vertical=h>w;
    const postCol=snow?'#4b3f37':wood?'#4e3a2a':'#8b5832';
    const railCol=snow?'#68594e':wood?'#755941':'#bf8b50';
    for(let i=-(vertical?h:w)/2;i<(vertical?h:w)/2;i+=20){if(vertical)box(-4,i,0,8,8,z,postCol);else box(i,-4,0,8,8,z,postCol);}
    if(vertical){
     box(-2,-h/2,8,4,h,4,railCol);box(-2,-h/2,20,4,h,4,snow?'#e4eff8':railCol);
     if(wood)for(let i=-h/2+4;i<h/2-4;i+=12)box(-4,i,0,8,8,12,(Math.floor(i/12)&1)?'#56773f':'#6a8c4c');
    }else{
     box(-w/2,-2,8,w,4,4,railCol);box(-w/2,-2,20,w,4,4,snow?'#e4eff8':railCol);
     if(wood)for(let i=-w/2+4;i<w/2-4;i+=12)box(i,-4,0,8,8,12,(Math.floor(i/12)&1)?'#56773f':'#6a8c4c');
    }
   }else if(kind==='shed'){
    if(snow){
     box(-w/2,-h/2,0,4,h,z,'#59473a');box(w/2-4,-h/2,0,4,h,z,'#524034');box(-w/2,h/2-4,0,w,4,z,'#48382d');
     for(let x=-w/2+4;x<w/2;x+=16)box(x,h/2-4,0,4,4,z,'#3b2e26');
     box(-w/2,-h/2,0,12,4,z,'#524034');box(w/2-12,-h/2,0,12,4,z,'#524034');
     box(-w/2,-h/2,0,w,4,4,'#dce8f3');box(-w/2,h/2-4,0,w,4,4,'#dce8f3');
     box(-w/2-4,-h/2-4,z-4,w+8,h+8,4,'#53616e');
     box(-w/2-4,-h/2-4,z,w+8,h+8,4,'#dce8f3');
     box(-w/2,-h/2,z+4,w,h,4,'#eef5fc');
     box(-w/2+8,-h/2+8,z+8,Math.max(8,w-16),Math.max(8,h-16),4,'#f5faff');
    }else if(wood){
     const roofCol=profile%2?'#55626a':'#9a483a',roofHi=profile%2?'#6b7982':'#b05644';
     box(-w/2,-h/2,0,4,h,z,'#8b6b4c');box(w/2-4,-h/2,0,4,h,z,'#846446');box(-w/2,h/2-4,0,w,4,z,'#795c41');
     box(-w/2,-h/2,0,w,h,4,'#7a7b71');
     for(let x=-w/2;x<w/2;x+=16){box(x,h/2-4,0,4,4,z,'#4d3a2c');}
     box(-w/2,-h/2,0,12,4,z,'#4e3b2c');box(w/2-12,-h/2,0,12,4,z,'#4e3b2c');
     box(-w/2-4,-h/2-4,z-4,w+8,h+8,4,roofCol);
     box(-w/2,-h/2+4,z,w,Math.max(8,h-8),4,roofHi);
     box(-w/2,-h/2+12,z+4,w,Math.max(8,h-24),4,roofCol);
     box(-w/2,-4,z+8,w,8,4,'#4a382b');
    }else if(sunset){
     box(-w/2,-h/2,0,4,h,z,'#7a5445');box(w/2-4,-h/2,0,4,h,z,'#6e4d42');box(-w/2,h/2-4,0,w,4,z,'#644a42');
     box(-w/2,-h/2,0,w,h,4,'#4d4543');
     for(let x=-w/2;x<w/2;x+=16)box(x,h/2-4,0,4,4,z,'#434b52');
     box(-w/2,-h/2,0,12,4,z,'#434b52');box(w/2-12,-h/2,0,12,4,z,'#434b52');
     box(-w/2-4,-h/2-4,z-4,w+8,h+8,4,'#434b52');
     box(-w/2-4,-h/2-4,z,w+8,h+8,4,'#59626a');
     for(let x=-w/2;x<w/2;x+=12)box(x,-h/2-4,z,4,h+8,4,'#717b84');
     box(-w/2-4,-h/2-4,z-4,w+8,4,4,'#d89452');
    }else{
     const iron=profile%2?'#699491':'#b47559';
     box(-w/2,-h/2,0,4,h,z,'#ad8060');box(w/2-4,-h/2,0,4,h,z,'#af7958');box(-w/2,h/2-4,0,w,4,z,'#966d58');
     for(let x=-w/2+4;x<w/2;x+=16)box(x,h/2-4,0,4,4,z,'#7e5e50');
     box(-w/2-4,-h/2-4,z-4,w+8,h+8,4,iron);
     for(let x=-w/2;x<w/2;x+=16)box(x,-h/2-4,z,4,h+8,4,'#b3ae91');
     box(-w/2,-h/2,0,12,4,z,'#a87959');box(w/2-12,-h/2,0,12,4,z,'#a87959');
    }
   }else{
    const thickness=8,opening=kind==='garage'?72:28,doorHeight=kind==='garage'?52:36;
    box(-w/2,-h/2,0,thickness,h,z,wall);box(w/2-thickness,-h/2,0,thickness,h,z,wall);
    box(-w/2,h/2-thickness,0,w,thickness,z,wall);
    box(-w/2,-h/2,0,(w-opening)/2,thickness,z,wall);box(opening/2,-h/2,0,(w-opening)/2,thickness,z,wall);box(-opening/2,-h/2,doorHeight,opening,thickness,z-doorHeight,wall);
    const interior=snow?'#5a6774':wood?'#6d6558':sunset?'#433936':'#8b795c';
    box(-w/2+4,-h/2+8,0,4,h-16,z,interior);box(w/2-8,-h/2+8,0,4,h-16,z,interior);box(-w/2+8,h/2-8,0,w-16,4,z,interior);
    const wallId=cid(wall),foundId=cid(foundation),accentId=cid(accent);
    const driftId=snow?cid('#dce8f3'):0,mossId=wood?cid('#5b7543'):0,timberId=wood?cid('#4f3d2e'):0;
    const rivetId=sunset?cid('#5a636b'):0;
    for(let k=kMin;k<kMax;k++){
     const height=k*4,baseK=(k-kMin)*strideK;
     for(let j=jMin;j<jMax;j++){
      const baseJ=baseK+(j-jMin)*ni;
      for(let i=iMin;i<iMax;i++){
       const idx=baseJ+(i-iMin),v=grid[idx];
       if(!v)continue;
       if(height<12){
        if(snow&&height<8&&hash(i+profile*7,j+k)>.45)grid[idx]=driftId;
        else if(wood&&height<8&&hash(i+profile*5,j+k)>.62)grid[idx]=mossId;
        else grid[idx]=foundId;
        continue;
       }
       if(v!==wallId)continue;
       const axis=Math.abs(i*4)>w*.5-10?j:i;
       const cluster=Math.floor((axis+(k%2)*2)/4);
       const wash=hash(cluster+profile*9,Math.floor(k/3)+profile);
       if(wood&&(Math.abs(i*4)>=w*.5-8&&Math.abs(j*4)>=h*.5-8||height===36)){
        grid[idx]=timberId;
       }else if(sunset&&(Math.abs(i*4)>=w*.5-8&&Math.abs(j*4)>=h*.5-8||height===z-8)){
        grid[idx]=((i+j+k)&3)===0?rivetId:accentId;
       }else if(height<24&&wash>.78){
        grid[idx]=wood&&wash>.89?mossId:foundId;
       }else if(height>=z-8&&(sunset||profile%2===0)){
        grid[idx]=accentId;
       }
      }
     }
    }
    if(snow){
     box(-w/2-4,-h/2-4,z,w+8,h+8,4,accent);
     box(-w/2-4,-h/2-4,z+4,w+8,h+8,4,'#d5e2ee');
     box(-w/2,-h/2,z+8,w,h,4,'#eef4fa');
     box(-w/2+8,-h/2+8,z+12,Math.max(12,w-16),Math.max(12,h-16),4,'#f5faff');
    }else if(wood){
     const roofA=accent,roofB=variant===1?'#697780':'#b35845';
     box(-w/2-4,-h/2-4,z,w+8,h+8,4,roofA);
     const steps=Math.min(5,Math.max(2,Math.floor(h/16)));
     for(let s=1;s<=steps;s++){
      const inset=s*6,sh=Math.max(8,h-inset*2);
      box(-w/2-4,-h/2+inset,z+s*4,w+8,sh,4,s%2?roofB:roofA);
      if(sh>8){
       box(-w/2,-h/2+inset+4,z+s*4,4,sh-8,4,wall);
       box(w/2-4,-h/2+inset+4,z+s*4,4,sh-8,4,wall);
      }
     }
     box(-w/2-4,-4,z+(steps+1)*4,w+8,8,4,'#4f3d2e');
    }else if(sunset){
     // Riveted industrial steel fascia, amber hazard corners & corrugated gunmetal roof deck
     box(-w/2-4,-h/2-4,z,w+8,h+8,4,accent);
     box(-w/2-4,-h/2-4,z,12,4,4,'#d89452');box(w/2-8,-h/2-4,z,12,4,4,'#d89452');
     box(-w/2-4,h/2,z,12,4,4,'#d89452');box(w/2-8,h/2,z,12,4,4,'#d89452');
     box(-w/2,-h/2,z+4,w,4,8,accent);box(-w/2,h/2-4,z+4,w,4,8,accent);
     box(-w/2,-h/2,z+4,4,h,8,accent);box(w/2-4,-h/2,z+4,4,h,8,accent);
     box(-w/2+4,-h/2+4,z+4,w-8,h-8,4,'#596066');
     for(let rx=-w/2+8;rx<w/2-4;rx+=12)box(rx,-h/2+4,z+8,4,h-8,4,'#4a5258');
    }else{
     box(-w/2-4,-h/2-4,z,w+8,h+8,4,accent);
     box(-w/2,-h/2,z+4,w,4,8,wall);box(-w/2,h/2-4,z+4,w,4,8,wall);
     box(-w/2,-h/2,z+4,4,h,8,wall);box(w/2-4,-h/2,z+4,4,h,8,wall);
    }
    const lintel=snow?'#3d4d5c':wood?'#4e3a2b':sunset?'#434b52':(kind==='garage'?'#587977':'#8c574b');
    box(-opening/2-4,-h/2-4,doorHeight,opening+8,4,4,lintel);
    if(sunset&&doorHeight+4<z){
     box(-opening/2,-h/2-4,doorHeight+4,opening,4,4,'#d89452');
     for(let u=-opening/2;u<opening/2;u+=12)box(u,-h/2-4,doorHeight+4,4,4,4,'#32383d');
    }
    box(-opening/2-4,-h/2,4,4,4,doorHeight-4,wood?'#4f3d2e':accent);
    box(opening/2,-h/2,4,4,4,doorHeight-4,wood?'#4f3d2e':accent);
    const windowZ=28;
    const glass=snow?'#6da2bf':wood?'#344b54':sunset?'#3e3634':'#394e57';
    const glint=snow?'#cceafb':wood?'#7fa3ad':sunset?'#d89452':'#698985';
    const sill=snow?'#ebf3fa':wood?'#cfc6b2':sunset?'#5c666e':'#e8c398';
    const muntin=snow?'#485766':wood?'#e5dcc6':accent;
    function windowFrame(horizontal,face,offset){
     const part=(u,v,d,length,depth,height,c)=>horizontal?box(offset+u,face+v,d,length,depth,height,c):box(face+v,offset+u,d,depth,length,height,c);
     part(-12,0,windowZ-4,24,4,24,door);
     part(-8,0,windowZ,16,4,16,glass);
     if(sunset){
      part(-8,0,windowZ+4,16,4,4,glint);
      part(-8,0,windowZ+12,16,4,4,glint);
     }else{
      part(-4,0,windowZ+4,12,4,4,glint);
     }
     part(-4,0,windowZ,4,4,16,muntin);
     part(-16,0,windowZ-4,32,4,4,sill);
    }
    for(const side of [-1,1]){
     const face=side<0?-w/2:w/2-4;
     windowFrame(false,face,-h*.23);windowFrame(false,face,h*.23);
    }
    windowFrame(true,h/2-4,-w*.24);windowFrame(true,h/2-4,w*.24);
    if(kind!=='garage'&&w>=92){
     windowFrame(true,-h/2,-w*.32);windowFrame(true,-h/2,w*.32);
    }
    for(let bx=-w/2+12;bx<w/2-4;bx+=20)box(bx,h/2-4,z-8,4,8,4,snow?'#44525f':wood?'#4e3b2c':sunset?'#434b52':'#6c5249');
    if(snow){
     if(kind!=='ruin'){
      box(w*.18,-4,z+12,12,12,16,'#5b6978');
      box(w*.18-4,-8,z+28,20,20,4,'#eef5fc');
      if(profile%2===0){box(-w*.24,0,z+12,8,8,20,'#465868');box(-w*.24-4,-4,z+28,16,16,4,'#d8573b');}
     }
    }else if(wood){
     if(kind!=='ruin'){
      const roofTop=z+(Math.min(5,Math.max(2,Math.floor(h/16)))+1)*4;
      box(w*.18,-6,z+8,12,12,roofTop-z+12,'#9c503e');
      box(w*.18-2,-8,roofTop+12,16,16,4,'#6d6b62');
     }
    }else if(sunset){
     if(kind!=='ruin'){
      // Industrial steel roof exhaust stacks, pipe manifold & gantry header (zero adobe water tanks!)
      const span=Math.max(28,Math.round((w*.56)/4)*4);
      box(-span/2,-6,z+12,span,12,8,'#6c767e');
      box(-span/2,-4,z+20,span,8,4,'#8b959e');
      for(let px=-span/2+4;px<span/2;px+=16)box(px,-8,z+12,4,16,12,'#b54a36');
      // Tall twin exhaust stacks with galvanized caps & amber warning bands
      const sx1=Math.round((w*.22)/4)*4,sx2=Math.round((-w*.24)/4)*4;
      box(sx1-6,h*.14-6,z+8,12,12,8,'#434b52');
      box(sx1-4,h*.14-4,z+16,8,8,20,'#6c767e');
      box(sx1-4,h*.14-4,z+28,8,8,4,'#d89452');
      box(sx1-6,h*.14-6,z+36,12,12,4,'#434b52');
      if(profile%2===0){
       box(sx2-4,-h*.14-4,z+8,8,8,24,'#535d64');
       box(sx2-4,-h*.14-4,z+24,8,8,4,'#d89452');
       box(sx2-6,-h*.14-6,z+32,12,12,4,'#434b52');
      }
      if(kind==='garage'){
       box(-w*.30,-h/2,z+12,w*.60,4,8,'#434b52');
       box(-w*.24,-h/2,z+16,w*.48,4,4,'#d89452');
      }
     }
    }else{
     if(profile%2===1&&kind!=='ruin'){
      const span=Math.min(68,w-24);
      for(let u=-span/2;u<span/2;u+=8){
       const cloth=(Math.floor((u+span/2)/8)%2)?'#e3bb8c':(variant===0?'#ad5949':'#56837c');
       box(u,h/2-4,56,8,8,4,cloth);box(u,h/2,52,8,8,4,cloth);
      }
     }
     if(profile%3===0&&kind!=='ruin'){
      const cx=-w*.20,cy=h*.14,steel='#608582';
      for(const ix of [-12,8])for(const iy of [-12,8])box(cx+ix,cy+iy,z+4,4,4,20,'#735e50');
      box(cx-16,cy-16,z+20,32,32,4,'#9d8067');
      for(let layer=0;layer<6;layer++){
       const c=layer===1||layer===5?'#adb3a0':steel;
       box(cx-12,cy-16,z+24+layer*4,24,32,4,c);
       box(cx-16,cy-12,z+24+layer*4,32,24,4,c);
      }
      box(cx-12,cy-12,z+48,24,24,4,'#b89570');box(cx-8,cy-8,z+52,16,16,4,'#bc9a74');
     }else if(profile%3===1&&kind!=='ruin'){
      box(w*.17,0,z+4,12,12,16,foundation);
      box(w*.17-4,-4,z+20,20,20,4,accent);
     }else if(kind==='garage'){
      box(-w*.26,-h/2,z+8,w*.52,4,8,accent);
      box(-w*.15,-h/2,z+16,w*.30,4,4,wall);
     }
    }
    if(kind==='ruin'){
     const kStart=Math.max(kMin,Math.floor(z*.58/4)),iStart=Math.max(iMin,Math.floor(w*.12/4)),jStart=Math.max(jMin,Math.floor(-h*.1/4));
     for(let k=kStart;k<kMax;k++){
      if(k*4<=z*.58)continue;
      const baseK=(k-kMin)*strideK;
      for(let j=jStart;j<jMax;j++){
       if(j*4<=-h*.1)continue;
       const baseJ=baseK+(j-jMin)*ni;
       for(let i=iStart;i<iMax;i++)if(i*4>w*.12)grid[baseJ+(i-iMin)]=0;
      }
     }
    }
   }
   // Cache intact base grid only on actively perforated obstacles so rapid 30mm autocannon bursts skip re-generating walls.
   if(!o.broken&&o.holes?.length){
    baseSnapshot={kind,biome,mood,w,h,z,x:o.x,y:o.y,variant:o.variant||0,iMin,iMax,jMin,jMax,kMin,kMax,ni,nj,nk,strideK,palette,grid:grid.slice()};
   }
  }
  if(o.holes?.length){
   for(const a of o.holes){
    const r2=a.r*a.r;
    const hi0=Math.max(iMin,Math.floor((a.x-a.r)/4)-1),hi1=Math.min(iMax,Math.ceil((a.x+a.r)/4)+1);
    const hj0=Math.max(jMin,Math.floor((a.y-a.r)/4)-1),hj1=Math.min(jMax,Math.ceil((a.y+a.r)/4)+1);
    const hk0=Math.max(kMin,Math.floor((a.z-a.r)/4)-1),hk1=Math.min(kMax,Math.ceil((a.z+a.r)/4)+1);
    for(let k=hk0;k<hk1;k++){
     const dz=(k+.5)*4-a.z,dz2=dz*dz;
     if(dz2>=r2)continue;
     const baseK=(k-kMin)*strideK;
     for(let j=hj0;j<hj1;j++){
      const dy=(j+.5)*4-a.y,dzy2=dz2+dy*dy;
      if(dzy2>=r2)continue;
      const baseJ=baseK+(j-jMin)*ni;
      for(let i=hi0;i<hi1;i++){
       const dx=(i+.5)*4-a.x;
       if(dx*dx+dzy2<r2)grid[baseJ+(i-iMin)]=0;
      }
     }
    }
   }
  }
  // Extract painted runs and merged solid boxes in a single sorted scan (X -> Y -> Z).
  const boxes=[],solid=[];
  let prevZ=new Map();
  for(let k=kMin;k<kMax;k++){
   const baseK=(k-kMin)*strideK,zz=k*4;
   let prevY=new Map();
   const layerRects=[];
   for(let j=jMin;j<jMax;j++){
    const baseJ=baseK+(j-jMin)*ni,yy=j*4;
    const currY=new Map();
    let i=iMin;
    while(i<iMax){
     if(!grid[baseJ+(i-iMin)]){i++;continue;}
     const solidStart=i;
     while(i<iMax){
      const runColor=grid[baseJ+(i-iMin)];
      if(!runColor)break;
      const cStart=i;
      i++;
      while(i<iMax&&grid[baseJ+(i-iMin)]===runColor)i++;
      boxes.push({x:cStart*4,y:yy,z:zz,w:(i-cStart)*4,h:4,d:4,color:palette[runColor]});
     }
     const sLen=i-solidStart;
     const yKey=(solidStart-iMin)|(sLen<<10);
     const priorY=prevY.get(yKey);
     if(priorY){
      priorY.h+=4;
      currY.set(yKey,priorY);
     }else{
      const rect={x:solidStart*4,y:yy,z:zz,w:sLen*4,h:4,d:4};
      layerRects.push(rect);
      currY.set(yKey,rect);
     }
    }
    prevY=currY;
   }
   const currZ=new Map();
   for(let r=0;r<layerRects.length;r++){
    const rect=layerRects[r];
    const ix=(rect.x>>2)-iMin,iw=rect.w>>2,iy=(rect.y>>2)-jMin,ih=rect.h>>2;
    const zKey=((ix|(iw<<9)|(iy<<18))>>>0)+ih*134217728;
    const priorZ=prevZ.get(zKey);
    if(priorZ){
     priorZ.d+=4;
     currZ.set(zKey,priorZ);
    }else{
     solid.push(rect);
     currZ.set(zKey,rect);
    }
   }
   prevZ=currZ;
  }
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=0;
  const lowCircle=[];
  for(let i=0;i<solid.length;i++){
   const b=solid[i];
   if(b.x<minX)minX=b.x;
   if(b.y<minY)minY=b.y;
   if(b.x+b.w>maxX)maxX=b.x+b.w;
   if(b.y+b.h>maxY)maxY=b.y+b.h;
   if(b.z+b.d>maxZ)maxZ=b.z+b.d;
   if(b.z<38)lowCircle.push(b);
  }
  const has=solid.length>0;
  return o.geometry={
   revision:rev,boxes,solid,lowCircle,_base:baseSnapshot,
   localMinX:has?minX:0,localMaxX:has?maxX:0,localMinY:has?minY:0,localMaxY:has?maxY:0,localMaxZ:has?maxZ:0,
   bounds:has?{x:o.x+(minX+maxX)*.5,y:o.y+(minY+maxY)*.5,z:o.z,w:maxX-minX,h:maxY-minY,height:maxZ}:{x:o.x,y:o.y,z:o.z,w:0,h:0,height:0}
  };
 }
 function worldBox(o,b){return{x:o.x+b.x+b.w/2,y:o.y+b.y+b.h/2,z:o.z+b.z,w:b.w,h:b.h,height:b.d};}
 // Allocation-free local-space slab test against an obstacle's broadphase and solid boxes.
 function ray(origin,dir,o,pad=0,maxT=Infinity){
  if(o.broken)return null;
  const lx=origin.x-o.x,ly=origin.y-o.y,lz=origin.z-o.z;
  const dx=dir.x,dy=dir.y,dz=dir.z;
  const invX=Math.abs(dx)<1e-7?0:1/dx,invY=Math.abs(dy)<1e-7?0:1/dy,invZ=Math.abs(dz)<1e-7?0:1/dz;
  let near=-Infinity,far=Infinity;
  const bw=o.w*.5+8+pad,bh=o.h*.5+8+pad,bzLo=-pad,bzHi=o.height+56+pad;
  if(invX===0){if(lx<-bw||lx>bw)return null;}
  else{const a=(-bw-lx)*invX,b=(bw-lx)*invX;if(dx>0){near=a;far=b;}else{near=b;far=a;}if(near>far||far<0||near>=maxT)return null;}
  if(invY===0){if(ly<-bh||ly>bh)return null;}
  else{const a=(-bh-ly)*invY,b=(bh-ly)*invY,inw=dy>0?a:b,out=dy>0?b:a;if(inw>near)near=inw;if(out<far)far=out;if(near>far||far<0||near>=maxT)return null;}
  if(invZ===0){if(lz<bzLo||lz>bzHi)return null;}
  else{const a=(bzLo-lz)*invZ,b=(bzHi-lz)*invZ,inw=dz>0?a:b,out=dz>0?b:a;if(inw>near)near=inw;if(out<far)far=out;if(near>far||far<0||near>=maxT)return null;}
  const g=geometry(o);
  if(!g.solid.length)return null;
  near=-Infinity;far=Infinity;
  const gx0=g.localMinX-pad,gx1=g.localMaxX+pad,gy0=g.localMinY-pad,gy1=g.localMaxY+pad,gz0=-pad,gz1=g.localMaxZ+pad;
  if(invX===0){if(lx<gx0||lx>gx1)return null;}
  else{const a=(gx0-lx)*invX,b=(gx1-lx)*invX;if(dx>0){near=a;far=b;}else{near=b;far=a;}if(near>far||far<0||near>=maxT)return null;}
  if(invY===0){if(ly<gy0||ly>gy1)return null;}
  else{const a=(gy0-ly)*invY,b=(gy1-ly)*invY,inw=dy>0?a:b,out=dy>0?b:a;if(inw>near)near=inw;if(out<far)far=out;if(near>far||far<0||near>=maxT)return null;}
  if(invZ===0){if(lz<gz0||lz>gz1)return null;}
  else{const a=(gz0-lz)*invZ,b=(gz1-lz)*invZ,inw=dz>0?a:b,out=dz>0?b:a;if(inw>near)near=inw;if(out<far)far=out;if(near>far||far<0||near>=maxT)return null;}
  let bestT=maxT,bestAxis=-1,bestSign=0,hit=false;
  const solid=g.solid;
  for(let i=0;i<solid.length;i++){
   const b=solid[i];
   let bNear=-Infinity,bFar=Infinity,axis=-1,sign=0;
   const x0=b.x-pad,x1=b.x+b.w+pad;
   if(invX===0){if(lx<x0||lx>x1)continue;}
   else{const t0=(x0-lx)*invX,t1=(x1-lx)*invX;if(dx>0){bNear=t0;bFar=t1;axis=0;sign=-1;}else{bNear=t1;bFar=t0;axis=0;sign=1;}if(bNear>bFar||bFar<0||bNear>=bestT)continue;}
   const y0=b.y-pad,y1=b.y+b.h+pad;
   if(invY===0){if(ly<y0||ly>y1)continue;}
   else{const t0=(y0-ly)*invY,t1=(y1-ly)*invY,inw=dy>0?t0:t1,out=dy>0?t1:t0;if(inw>bNear){bNear=inw;axis=1;sign=dy>0?-1:1;}if(out<bFar)bFar=out;if(bNear>bFar||bFar<0||bNear>=bestT)continue;}
   const z0=b.z-pad,z1=b.z+b.d+pad;
   if(invZ===0){if(lz<z0||lz>z1)continue;}
   else{const t0=(z0-lz)*invZ,t1=(z1-lz)*invZ,inw=dz>0?t0:t1,out=dz>0?t1:t0;if(inw>bNear){bNear=inw;axis=2;sign=dz>0?-1:1;}if(out<bFar)bFar=out;if(bNear>bFar||bFar<0||bNear>=bestT)continue;}
   const t=bNear>0?bNear:0;
   if(t<bestT){bestT=t;bestAxis=axis;bestSign=sign;hit=true;}
  }
  return hit?{t:bestT,nx:bestAxis===0?bestSign:0,ny:bestAxis===1?bestSign:0,nz:bestAxis===2?bestSign:0}:null;
 }
 function overlap(t,x,y,angle,o){
  if(o.broken||Math.abs(x-o.x)>o.w*.5+58||Math.abs(y-o.y)>o.h*.5+58)return false;
  const TG=root.IronSands.TankGeometry;
  const scale=TG.scaleOf?TG.scaleOf(t):(t.heavy?TG.SCALE:t.scout?.92:t.ifv?.98:1);
  const hx=TG.HALF_LENGTH*scale,hy=TG.HALF_WIDTH*scale,c=Math.cos(angle),s=Math.sin(angle),ac=Math.abs(c),as=Math.abs(s);
  const ex=hx*ac+hy*as,ey=hx*as+hy*ac;
  const g=geometry(o),bound=g.bounds;
  if(Math.abs(x-bound.x)>ex+bound.w*.5||Math.abs(y-bound.y)>ey+bound.h*.5)return false;
  const lx=x-o.x,ly=y-o.y,zLo=t.z-o.z+2,zHi=t.z-o.z+37*scale,exPad=ex-.12,eyPad=ey-.12,hxPad=hx-.12,hyPad=hy-.12;
  const solid=g.solid;
  for(let i=0;i<solid.length;i++){
   const b=solid[i];
   if(b.z+b.d<zLo||b.z>zHi)continue;
   const hw=b.w*.5,hh=b.h*.5,dx=b.x+hw-lx,dy=b.y+hh-ly;
   if(Math.abs(dx)<exPad+hw&&Math.abs(dy)<eyPad+hh&&Math.abs(dx*c+dy*s)<hxPad+hw*ac+hh*as&&Math.abs(-dx*s+dy*c)<hyPad+hw*as+hh*ac)return true;
  }
  return false;
 }
 function circle(x,y,r,o){
  if(o.broken||Math.abs(x-o.x)>o.w*.5+r+8||Math.abs(y-o.y)>o.h*.5+r+8)return false;
  const g=geometry(o),bound=g.bounds;
  if(Math.abs(x-bound.x)>bound.w*.5+r||Math.abs(y-bound.y)>bound.h*.5+r)return false;
  const lx=x-o.x,ly=y-o.y,r2=r*r,low=g.lowCircle;
  for(let i=0;i<low.length;i++){
   const b=low[i];
   const cx=lx<b.x?b.x:lx>b.x+b.w?b.x+b.w:lx;
   const cy=ly<b.y?b.y:ly>b.y+b.h?b.y+b.h:ly;
   const dx=lx-cx,dy=ly-cy;
   if(dx*dx+dy*dy<r2)return true;
  }
  return false;
 }
 root.IronSands.Scenery={geometry,worldBox,ray,overlap,circle,debrisColors,STEP};
})(globalThis);
