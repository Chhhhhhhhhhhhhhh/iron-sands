/* Painted far horizons and cached multi-biome terrain materials for the software renderer. */
(function (root) {
 'use strict';
 const {clamp, hash, noise, TAU} = root.IronSands;
 const rgb = (r,g,b) => 0xff000000 | (clamp(b,0,255)<<16) | (clamp(g,0,255)<<8) | clamp(r,0,255);
 const smooth = x => {const t=clamp(x,0,1); return t*t*(3-2*t);};
 const shadowScratch = new Float32Array(33*33);
 let shadowDirty = true;
 const moodHorizons = new Map();

 // Synthesize seamless 360-degree painterly cylindrical pixel-art horizons per atmospheric mood.
 function buildMoodHorizon(mood) {
  let cached=moodHorizons.get(mood);
  if(cached) return cached;
  const tw=1800, th=300, texels=new Uint32Array(tw*th);
  const horizonY=Math.round(th*.803);
  const isSunset=mood==='sunset';
  const isBlizzard=mood==='blizzard';
  const isSnow=mood==='snow'||isBlizzard;
  const isMorning=mood==='morning'||mood==='woodland';
  const fill=isSunset?rgb(226,136,104):isBlizzard?rgb(186,204,220):isSnow?rgb(202,217,232):isMorning?rgb(188,214,208):rgb(174,203,208);
  const scY=th/400;

  // Precompute 360-degree periodic ridge profiles & slopes per column (guaranteed seamless wrap).
  const farH=new Float32Array(tw), midH=new Float32Array(tw), treeH=new Float32Array(tw);
  const farSlope=new Float32Array(tw), midSlope=new Float32Array(tw);
  for(let x=0;x<tw;x++){
   const a=(x/tw)*TAU, ca=Math.cos(a), sa=Math.sin(a);
   if(isSunset){
    // Dramatic terraced red-rock canyon mesas & towering spires backlit against crimson-gold dusk.
    const rawMesa=noise(ca*3.2+9,sa*3.2-13)*.72+noise(ca*7.5-5,sa*7.5+11)*.28;
    const terraced=Math.floor(clamp(rawMesa,0,1)*6.5)/6.5;
    const spire=Math.pow(Math.max(0,1-Math.abs(Math.sin(a*5+1.1))),5)*54+Math.pow(Math.max(0,1-Math.abs(Math.sin(a*9-.7))),6)*38;
    farH[x]=horizonY-(22+terraced*96+spire)*scY;
    const mRaw=noise(ca*5.0-14,sa*5.0+18)*.75+noise(ca*11+3,sa*11-7)*.25;
    const mShelf=Math.floor(clamp(mRaw,0,1)*5)/5;
    midH[x]=horizonY-(10+mShelf*54+Math.max(0,Math.sin(a*4+.5))*12)*scY;
    treeH[x]=horizonY-(2+noise(ca*18+4,sa*18-6)*11)*scY;
   } else if(isSnow){
    // Dramatic jagged snow-capped alpine peaks using ridged multifractal harmonics.
    const r1=1-Math.abs(Math.sin(a*3+.4));
    const r2=1-Math.abs(Math.sin(a*7-1.1));
    const r3=1-Math.abs(Math.sin(a*13+.8));
    const nFar=noise(ca*4.2+11,sa*4.2+7);
    const peak=Math.pow(r1*.55+r2*.30+r3*.15,1.22)*(isBlizzard?122:112)+nFar*34;
    farH[x]=horizonY-((isBlizzard?30:28)+peak)*scY;
    const m1=noise(ca*5.5+23,sa*5.5-15), m2=noise(ca*11-4,sa*11+19);
    midH[x]=horizonY-(12+m1*54+m2*22+Math.sin(a*4-1.6)*14)*scY;
    const tSpike=Math.max(0,noise(ca*34+3,sa*34-9)-.38)*26+Math.max(0,Math.sin(a*96+m2*7))*4;
    treeH[x]=horizonY-(3+tSpike)*scY;
   } else {
    // Morning / Woodland: layered distant misty-blue valley mountains, rolling sunlit emerald hills & treeline.
    const d1=noise(ca*3.4+17,sa*3.4-9), d2=noise(ca*8.5-7,sa*8.5+13);
    farH[x]=horizonY-(26+d1*70+d2*22+Math.sin(a*3+.7)*12)*scY;
    const h1=noise(ca*4.6-19,sa*4.6+21), h2=noise(ca*10+8,sa*10-14);
    midH[x]=horizonY-(10+h1*44+h2*18+Math.cos(a*5-.4)*9)*scY;
    const canopy=noise(ca*26+5,sa*26+14)*16+Math.max(0,Math.sin(a*78+h2*9))*5;
    treeH[x]=horizonY-(2+canopy)*scY;
   }
  }
  for(let x=0;x<tw;x++){
   const prev=(x-3+tw)%tw, next=(x+3)%tw;
   farSlope[x]=(farH[next]-farH[prev])/6;
   midSlope[x]=(midH[next]-midH[prev])/6;
  }

  // Precompute 2px-stepped trig tables & exclusive layer branch for ~12ms one-time horizon build.
  const cosA=new Float32Array(tw>>1), sinA=new Float32Array(tw>>1), angA=new Float32Array(tw>>1);
  for(let hx=0;hx<(tw>>1);hx++){
   const a=((hx<<1)/tw)*TAU;
   angA[hx]=a; cosA[hx]=Math.cos(a); sinA[hx]=Math.sin(a);
  }
  const sunA=isSunset?2.25:.85;
  const sunY=isSunset?horizonY-54*scY:horizonY-92*scY;
  const invScY=1/scY;
  for(let y=0;y<th;y+=2){
   const dst=y*tw, dst2=dst+tw;
   const qy=y*invScY;
   const skyT=clamp(y/horizonY,0,1);
   // Base time-of-day sky gradient band
   let sr,sg,sb;
   if(isSunset){
    const s1=smooth(skyT*1.35), s2=smooth((skyT-.38)*1.75), s3=smooth((skyT-.72)*3.4);
    sr=48+112*s1+82*s2+14*s3;
    sg=28+32*s1+66*s2+64*s3;
    sb=76+8*s1-22*s2+48*s3;
   } else if(isBlizzard){
    const s1=smooth(skyT*1.25), s2=smooth((skyT-.50)*2.0);
    sr=24+48*s1+114*s2;
    sg=42+62*s1+100*s2;
    sb=70+68*s1+84*s2;
   } else if(isSnow){
    const s1=smooth(skyT*1.15), s2=smooth((skyT-.52)*2.1);
    sr=38+72*s1+88*s2;
    sg=72+78*s1+66*s2;
    sb=126+64*s1+42*s2;
   } else if(mood==='morning'){
    const s1=smooth(skyT*1.2), s2=smooth((skyT-.54)*2.15);
    sr=46+84*s1+104*s2;
    sg=128+64*s1+36*s2;
    sb=210+18*s1-26*s2;
   } else {
    const s1=smooth(skyT*1.12), s2=smooth((skyT-.55)*2.2);
    sr=44+76*s1+66*s2;
    sg=116+62*s1+36*s2;
    sb=186+32*s1-2*s2;
   }
   const rowBand=Math.floor(skyT*28)/28;
   const bandNudge=(rowBand-skyT)*14;
   sr+=bandNudge; sg+=bandNudge*.9; sb+=bandNudge*.65;

   if(y>=horizonY){
    // Ground skirt below horizon line is uniform per scanline — fill row in O(1)!
    const below=smooth((qy-400*.803)/40);
    let r,g,b;
    if(isSunset){r=214+12*below; g=124+12*below; b=94+10*below;}
    else if(isBlizzard){r=178+8*below; g=196+8*below; b=214+6*below;}
    else if(isSnow){r=196+6*below; g=212+5*below; b=228+4*below;}
    else if(mood==='morning'){r=178+10*below; g=206+8*below; b=198+10*below;}
    else{r=166+8*below; g=196+7*below; b=198+10*below;}
    const packed=rgb(r,g,b);
    texels.fill(packed,dst,dst+tw);
    texels.fill(packed,dst2,dst2+tw);
    continue;
   }

   for(let x=0;x<tw;x+=2){
    const qx=x, hx=x>>1, ca=cosA[hx], sa=sinA[hx], a=angA[hx];
    let r=sr, g=sg, b=sb;
    const thVal=treeH[qx];
    if(y>=thVal){
     // Exclusive front treeline / rim rock layer (skips occluded sky/far/mid noise completely).
     const grain=(hash(qx,y)-.5)*8;
     if(isSunset){
      r=134+grain; g=66+grain*.7; b=56+grain*.5;
      const mist=smooth((y-(horizonY-12*scY))/(14*scY))*.52;
      r=r*(1-mist)+226*mist; g=g*(1-mist)+136*mist; b=b*(1-mist)+104*mist;
     } else if(isSnow){
      const snowTip=(y-thVal)<3.2*scY;
      r=snowTip?206:48+grain; g=snowTip?220:72+grain; b=snowTip?234:86+grain;
      const mist=smooth((y-(horizonY-12*scY))/(14*scY))*(isBlizzard?.56:.45);
      const mr=isBlizzard?186:202, mg=isBlizzard?204:217, mb=isBlizzard?220:232;
      r=r*(1-mist)+mr*mist; g=g*(1-mist)+mg*mist; b=b*(1-mist)+mb*mist;
     } else {
      const crown=(y-thVal)<3.5*scY;
      r=(crown?84:50)+grain; g=(crown?126:88)+grain; b=(crown?60:52)+grain;
      const mist=smooth((y-(horizonY-12*scY))/(14*scY))*.46;
      const mr=mood==='morning'?188:174, mg=mood==='morning'?214:203, mb=mood==='morning'?208:208;
      r=r*(1-mist)+mr*mist; g=g*(1-mist)+mg*mist; b=b*(1-mist)+mb*mist;
     }
    } else if(y>=midH[qx]){
     // Exclusive mid rolling hills / canyon foothills / snow ridges.
     const sl=midSlope[qx];
     const tex=noise(ca*14-5,sa*14+qy*.05);
     const grain=(hash(hx+91,y>>1)-.5)*6;
     if(isSunset){
      const lit=sl<-.07?1:sl<.09?.42:.12;
      r=96+86*lit+tex*14+grain;
      g=46+46*lit+tex*8+grain*.7;
      b=52+20*lit+grain*.5;
      const mist=smooth((y-(horizonY-30*scY))/(30*scY))*.52;
      r=r*(1-mist)+226*mist; g=g*(1-mist)+136*mist; b=b*(1-mist)+104*mist;
     } else if(isSnow){
      const lit=sl<-.06?1:sl<.08?.6:.22;
      r=(isBlizzard?122:144)+84*lit+tex*10+grain;
      g=(isBlizzard?146:168)+70*lit+tex*10+grain;
      b=(isBlizzard?176:196)+48*lit+tex*8+grain;
      const mist=smooth((y-(horizonY-28*scY))/(28*scY))*(isBlizzard?.58:.45);
      const mr=isBlizzard?186:202, mg=isBlizzard?204:217, mb=isBlizzard?220:232;
      r=r*(1-mist)+mr*mist; g=g*(1-mist)+mg*mist; b=b*(1-mist)+mb*mist;
     } else {
      const lit=sl<-.05?1:sl<.07?.58:.18;
      const meadow=tex>.54?1:0;
      r=(meadow?(mood==='morning'?102:86):60)+40*lit+grain;
      g=(meadow?(mood==='morning'?144:126):100)+38*lit+grain;
      b=(meadow?66:58)+18*lit+grain;
      const mist=smooth((y-(horizonY-26*scY))/(28*scY))*(mood==='morning'?.44:.36);
      const mr=mood==='morning'?192:168, mg=mood==='morning'?214:198, mb=mood==='morning'?204:196;
      r=r*(1-mist)+mr*mist; g=g*(1-mist)+mg*mist; b=b*(1-mist)+mb*mist;
     }
    } else if(y>=farH[qx]){
     // Exclusive far mountain / canyon mesa silhouette.
     const fh=farH[qx];
     const depth=clamp((y-fh)/(95*scY),0,1);
     const sl=farSlope[qx];
     const tex=noise(ca*18+qy*.04,sa*18-qy*.035);
     const grain=(hash(hx,y>>1)-.5)*7;
     if(isSunset){
      const sunFace=sl<-.09?1:sl<.10?.35:0;
      const rimEdge=(y-fh)<4.5*scY?1:0;
      const strata=Math.sin(qy*.38+tex*2.4)>0?1:0;
      r=68+96*sunFace+rimEdge*58+strata*12+grain;
      g=34+44*sunFace+rimEdge*38+strata*6+grain*.6;
      b=54+14*sunFace+rimEdge*8+grain*.5;
      const mist=smooth((y-(horizonY-56*scY))/(56*scY))*.64;
      r=r*(1-mist)+226*mist; g=g*(1-mist)+136*mist; b=b*(1-mist)+104*mist;
     } else if(isSnow){
      const sunFace=sl<-.12?1:sl<.15?.58:0;
      const rockBand=(depth>.16&&depth<.74&&tex>.60&&Math.abs(sl)>.32)?1:0;
      if(rockBand){
       r=(isBlizzard?44:56)+22*sunFace+grain; g=(isBlizzard?62:74)+26*sunFace+grain; b=(isBlizzard?90:104)+30*sunFace+grain;
      } else {
       const litMix=sunFace>0?(.74+.24*tex):(.18+.22*tex);
       r=(isBlizzard?64:78)+(isBlizzard?146:162)*litMix+grain;
       g=(isBlizzard?92:108)+(isBlizzard?134:138)*litMix+grain;
       b=(isBlizzard?132:152)+(isBlizzard?102:100)*litMix+grain;
      }
      const mist=smooth((y-(horizonY-54*scY))/(54*scY))*(isBlizzard?.72:.58);
      const mr=isBlizzard?186:202, mg=isBlizzard?204:217, mb=isBlizzard?220:232;
      r=r*(1-mist)+mr*mist; g=g*(1-mist)+mg*mist; b=b*(1-mist)+mb*mist;
     } else {
      const sunFace=sl<-.06?1:sl<.08?.55:.15;
      r=(mood==='morning'?86:72)+38*sunFace+tex*14+grain*.7;
      g=(mood==='morning'?128:110)+40*sunFace+tex*16+grain*.7;
      b=(mood==='morning'?144:126)+24*sunFace+tex*10+grain*.7;
      const mist=smooth((y-(horizonY-56*scY))/(56*scY))*(mood==='morning'?.58:.48);
      const mr=mood==='morning'?198:172, mg=mood==='morning'?218:201, mb=mood==='morning'?208:206;
      r=r*(1-mist)+mr*mist; g=g*(1-mist)+mg*mist; b=b*(1-mist)+mb*mist;
     }
    } else {
     // Open sky: sun bloom, aurora ribbons & clouds.
     if(isSunset||mood==='morning'){
      let da=a-sunA; if(da>Math.PI)da-=TAU; else if(da<-Math.PI)da+=TAU;
      const dxS=da*175, dyS=(y-sunY)*invScY;
      const distSq=dxS*dxS+dyS*dyS;
      if(distSq<26000){
       const glow=Math.exp(-distSq/(isSunset?7800:9200));
       if(isSunset){
        r+=glow*92; g+=glow*78; b+=glow*34;
        if(distSq<520){const core=1-distSq/520; r=r*(1-core)+255*core; g=g*(1-core)+238*core; b=b*(1-core)+176*core;}
       } else {
        r+=glow*42; g+=glow*36; b+=glow*14;
        if(distSq<360){const core=(1-distSq/360)*.75; r=r*(1-core)+255*core; g=g*(1-core)+250*core; b=b*(1-core)+220*core;}
       }
      }
     }
     if(isBlizzard&&qy>14&&qy<156){
      const bandY=66+Math.sin(a*3+.6)*24+Math.cos(a*5-1.2)*14;
      const dyA=qy-bandY;
      const curtain=Math.exp(-(dyA*dyA)/520);
      if(curtain>.04){
       const rib=Math.max(0,Math.sin(a*18+noise(ca*4,sa*4)*6)*.55+.45);
       const wisp=curtain*rib*(.45+.55*noise(ca*7+2,sa*7+qy*.025))*.58;
       r=r*(1-wisp)+64*wisp; g=g*(1-wisp)+222*wisp; b=b*(1-wisp)+184*wisp;
      }
     }
     if(qy>30&&qy<320-42){
      const cy=(qy-(isSunset?124:112))/58;
      const cVal=noise(ca*4.4+6+cy*.45,sa*4.4-8+qy*.022)*.68+noise(ca*10.5-3,sa*10.5+11+qy*.045)*.32-cy*cy*.46;
      const thresh=isBlizzard?.44:.50;
      if(cVal>thresh){
       const cAlpha=smooth((cVal-thresh)*5.2)*(1-smooth((qy-226)/48));
       let cr,cg,cb;
       if(isSunset){
        const cBot=noise(ca*4.4+6.2,sa*4.4-8+(qy+6)*.022);
        const rim=cVal>cBot+.012?1:cVal>.62?.48:0;
        cr=96+158*rim; cg=46+146*rim; cb=72+38*rim;
       } else if(isBlizzard){
        const cTop=noise(ca*4.4+6.2,sa*4.4-8+(qy-6)*.022);
        const lit=cVal>cTop+.015?.85:.38;
        cr=106+64*lit; cg=126+64*lit; cb=148+62*lit;
       } else if(mood==='morning'){
        const cTop=noise(ca*4.4+6.2,sa*4.4-8+(qy-6)*.022);
        const lit=cVal>cTop+.012?1:cVal>.60?.78:.44;
        cr=174+80*lit; cg=194+56*lit; cb=208+30*lit;
       } else {
        const cTop=noise(ca*4.4+6.2,sa*4.4-8+(qy-6)*.022);
        const lit=cVal>cTop+.015?1:cVal>.62?.75:.35;
        cr=isSnow?(154+82*lit):(168+78*lit);
        cg=isSnow?(172+70*lit):(190+56*lit);
        cb=isSnow?(198+52*lit):(206+30*lit);
       }
       r=r*(1-cAlpha)+cr*cAlpha; g=g*(1-cAlpha)+cg*cAlpha; b=b*(1-cAlpha)+cb*cAlpha;
      }
     }
    }

    const packed=rgb(r,g,b);
    texels[dst+x]=packed; texels[dst+x+1]=packed;
    texels[dst2+x]=packed; texels[dst2+x+1]=packed;
   }
  }
  cached={texels,width:tw,height:th,fill};
  moodHorizons.set(mood,cached);
  return cached;
 }

 class Horizon {
  constructor() {
   this.ready=false;
   this.lastMood='';
   const image=new Image();
   image.onload=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=image.naturalWidth; canvas.height=image.naturalHeight;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    this.texels=new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer);
    this.width=canvas.width; this.height=canvas.height;
    this.ready=true; this.frame=null;
   };
   image.src=root.IronSands.horizonURL;
  }
  paint(r) {
   const {width:w,height:h,f,camera}=r;
   if (!(w>0 && h>0)) return;
   const mood=r.world?.mood||r.world?.district?.mood||r.world?.biome||'desert';
   const yaw=camera.yaw, pitch=camera.pitch;
   const horizon=h*.5+Math.tan(pitch)*f;
   const rows=clamp(Math.ceil(horizon+f*.065),0,h);
   if (!this.frame || this.viewWidth!==w || this.viewHeight!==h) {
    this.frame=new Uint32Array(w*h); this.columns=new Int32Array(w);
    this.viewWidth=w; this.viewHeight=h; this.lastYaw=NaN; this.lastMood='';
   }
   if (mood!==this.lastMood || !(Math.abs(yaw-this.lastYaw)<.00015 && Math.abs(pitch-this.lastPitch)<.00012 && Math.abs(f-this.lastF)<.08)) {
    this.lastYaw=yaw; this.lastPitch=pitch; this.lastF=f; this.lastMood=mood;
    let pixels=null, tw=0, th=0, fillCol=rgb(225,167,132);
    if(mood!=='desert'){
     const src=buildMoodHorizon(mood);
     pixels=src.texels; tw=src.width; th=src.height; fillCol=src.fill;
    } else if(this.ready){
     pixels=this.texels; tw=this.width; th=this.height;
    }
    this.frame.fill(fillCol,rows*w);
    if (pixels) {
     const cp=Math.cos(pitch), vertical=f*.80/(cp*cp);
     // Ray longitude controls which cliff/peak is visible. Vertical scale follows the lens in both camera modes.
     for (let x=0;x<w;x++) {
      const offset=Math.atan((x+.5-w*.5)*cp/f);
      const phase=.303+(yaw+offset)/TAU;
      this.columns[x]=Math.min(tw-1,Math.floor((phase-Math.floor(phase))*tw));
     }
     // Eight neighboring rays share a vertical step; longitude is still sampled per pixel.
     for (let left=0;left<w;left+=8) {
      const right=Math.min(w,left+8), slope=(left+4-w*.5)*cp/f;
      const step=(th/vertical)/Math.sqrt(1+slope*slope);
      let v=th*.803-horizon*step;
      for (let y=0;y<rows;y++,v+=step) {
       const line=clamp(v|0,0,th-1)*tw, dst=y*w;
       for (let x=left;x<right;x++) this.frame[dst+x]=pixels[line+this.columns[x]];
      }
     }
    } else {
     for(let y=0;y<rows;y++){
      const t=smooth(1-(horizon-y)/(f*.54));
      this.frame.fill(rgb(32+205*t,116+67*t,147-9*t),y*w,(y+1)*w);
     }
    }
   }
   r.pixels.set(this.frame);
   r.depth.fill(Infinity);
  }
 }

 function castShadows(world,left,top) {
  if(shadowDirty){shadowScratch.fill(0);shadowDirty=false;}
  const obstacles=world.obstacles;
  if (!obstacles || !obstacles.length) return shadowScratch;
  const rightEdge=left+256, bottomEdge=top+256;
  const inv082=1/.82, inv058=1/.58, inv12=1/12;
  for(let idx=0,len=obstacles.length;idx<len;idx++) {
   const o=obstacles[idx];
   if(o.broken || o.kind==='fence') continue;
   const oh=o.height;
   if(!(oh>=6)) continue;
   const hw=o.w*.5, hh=o.h*.5;
   if(hw<2 || hh<2) continue;
   const ox=o.x, oy=o.y;
   // Fast AABB early-reject against this tile's shadow footprint.
   if(ox-hw>rightEdge || oy-hh>bottomEdge) continue;
   const cast=oh*1.16;
   if(ox+hw+cast*.82<left || oy+hh+cast*.58<top) continue;
   let minX=Math.floor((ox-hw-left)*.125); if(minX<0) minX=0;
   let maxX=Math.ceil((ox+hw+cast*.82-left)*.125); if(maxX>32) maxX=32;
   let minY=Math.floor((oy-hh-top)*.125); if(minY<0) minY=0;
   let maxY=Math.ceil((oy+hh+cast*.58-top)*.125); if(maxY>32) maxY=32;
   if(minX>maxX || minY>maxY) continue;
   shadowDirty=true;
   const round=o.kind==='rock'||o.kind==='mound'||o.kind==='radome'||o.kind==='oilTank'||o.kind==='windmill';
   let invHw2=0, invHh2=0, invDenom=0, maxT=0;
   if(round) {
    invHw2=1/(hw*hw); invHh2=1/(hh*hh);
    invDenom=1/(.6724*invHw2+.3364*invHh2);
    maxT=cast*.70;
   }
   for(let y=minY;y<=maxY;y++) {
    const dy=top+y*8-oy;
    const sy0=(dy-hh)*inv058, sy1=(dy+hh)*inv058;
    if(sy1<=0 || sy0>=cast) continue;
    const baseStart=sy0>0?sy0:0;
    const baseEnd=sy1<cast?sy1:cast;
    const row=y*33;
    for(let x=minX;x<=maxX;x++) {
     const dx=left+x*8-ox;
     const sx0=(dx-hw)*inv082, sx1=(dx+hw)*inv082;
     const start=sx0>baseStart?sx0:baseStart;
     const end=sx1<baseEnd?sx1:baseEnd;
     if(end<=start) continue;
     const s=(end-start)*inv12;
     let shade=(s>=1?1:s*s*(3-2*s))*.86;
     if(round) {
      let t=(dx*.82*invHw2+dy*.58*invHh2)*invDenom;
      if(t<0) t=0; else if(t>maxT) t=maxT;
      const rx=dx-t*.82, ry=dy-t*.58;
      const rs=(1-rx*rx*invHw2-ry*ry*invHh2)*3.5;
      if(rs<=0) continue;
      if(rs<1) shade*=rs*rs*(3-2*rs);
     }
     const cell=row+x;
     if(shade>shadowScratch[cell]) shadowScratch[cell]=shade;
    }
   }
  }
  return shadowScratch;
 }

 function terrainTile(world,tx,ty,frame) {
  const left=tx*256, top=ty*256, heights=new Float32Array(33*33), colors=new Uint32Array(33*33);
  const shadows=castShadows(world,left,top);
  const biome=world.biome||'desert';
  const mood=world.mood||world.district?.mood||biome;
  const isSnow=biome==='snow', isWoodland=biome==='woodland';
  const isSunset=mood==='sunset', isBlizzard=mood==='blizzard', isMorning=mood==='morning';
  // Fast tile-level AABB reject: only query surfaceAt() on tiles that can overlap frozen lake or river/bridges.
  const hasSurface=typeof world.surfaceAt==='function'&&!!world.district&&(
   (isSnow&&left<=460&&left+256>=-460&&top<=440&&top+256>=35)||
   (isWoodland&&left<=175&&left+256>=-175)
  );
  const craterCells=world.craterCells;
  const checkCrater=!(craterCells instanceof Map) || (
   craterCells.size>0 && (
    craterCells.has(tx+':'+ty) ||
    craterCells.has((tx+1)+':'+ty) ||
    craterCells.has(tx+':'+(ty+1)) ||
    craterCells.has((tx+1)+':'+(ty+1))
   )
  );
  const useBaseHeight=!checkCrater && typeof world.baseHeight==='function' && !Object.hasOwn(world,'heightAt');
  for(let y=0;y<33;y++) {
   const wy=top+y*8, row=y*33;
   if(useBaseHeight) {
    for(let x=0;x<33;x++) heights[row+x]=world.baseHeight(left+x*8,wy);
   } else {
    for(let x=0;x<33;x++) heights[row+x]=world.heightAt(left+x*8,wy);
   }
  }
  const inv235=1/235, inv17=1/17, inv6=1/6;
  const hxBase=tx*32, hyBase=ty*32;
  for(let y=0;y<33;y++) {
   const wy=top+y*8, row=y*33, ny=wy*inv235+12, wyRip=wy*.083, hy=hyBase+y;
   const yHi=y<32?33:0, yLo=y>0?33:0, invDy=(y>0&&y<32)?.0625:.125;
   for(let x=0;x<33;x++) {
    const wx=left+x*8, i=row+x;
    const deposit=noise(wx*inv235+5,ny);
    const grit=(hash(hxBase+x,hy)-.5)*5;
    const gx=(heights[i+(x<32?1:0)]-heights[i-(x>0?1:0)])*(x>0&&x<32?.0625:.125);
    const gy=(heights[i+yHi]-heights[i-yLo])*invDy;
    let relief=(gx*.82+gy*.58)*28;
    if(relief<-19) relief=-19; else if(relief>19) relief=19;
    const scorch=checkCrater?world.craterShape(wx,wy).scorch:0;
    const shadow=shadows[i];
    const surf=hasSurface?world.surfaceAt(wx,wy):'ground';
    let r,g,b;
    if(surf==='ice'){
     // Shimmering translucent pale-cyan frozen alpine lake with diagonal specular sheen & crisp ice cracks.
     const spec=Math.sin(wx*.044+wy*.028+deposit*2.6);
     const glint=spec>.60?(spec-.60)*62:0;
     const crackN=Math.abs(noise(wx*.032+19,wy*.032-7)-.5);
     const crack=crackN<.024?(1-crackN/.024):0;
     const depthTint=(deposit-.5)*18;
     r=(172+depthTint+glint+grit*.35+relief*.55-crack*82)*(1-scorch*.6)-shadow*52;
     g=(212+depthTint*.7+glint*.85+grit*.35+relief*.50-crack*68)*(1-scorch*.6)-shadow*38;
     b=(234+depthTint*.4+glint*.55+grit*.25+relief*.35-crack*42)*(1-scorch*.55)-shadow*18;
    } else if(surf==='water'){
     // Deep glistening blue-emerald river fading to shallow sandy-teal bank edges with sunlit ripples.
     const slopeMag=Math.abs(gx)+Math.abs(gy);
     const bank=clamp((slopeMag-.04)*4.2,0,1);
     const wave=Math.sin(wx*.105+wy*.065+deposit*6)*Math.cos(wy*.085-wx*.04);
     const sparkle=wave>.50?(wave-.50)*76:0;
     r=(46*(1-bank)+94*bank+sparkle+grit*.4+relief*.4)*(1-scorch*.35)-shadow*28;
     g=(118*(1-bank)+152*bank+sparkle*.95+grit*.4+relief*.4)*(1-scorch*.35)-shadow*36;
     b=(152*(1-bank)+142*bank+sparkle*.78+grit*.3+relief*.3)*(1-scorch*.30)-shadow*30;
    } else if(surf==='bridge'){
     // Central stone cobblestone bridge vs northern weathered timber plank bridge.
     const isTimber=wy<-125||wy>125;
     if(isTimber){
      const seam=((wx&7)===0)?-22:((hash(Math.floor(wx*.125),7)-.5)*16);
      const grain=grit*.8+seam+relief*.6;
      r=(142+grain)*(1-scorch*.55)-shadow*46;
      g=(106+grain*.85)*(1-scorch*.55)-shadow*40;
      b=(70+grain*.65)*(1-scorch*.50)-shadow*24;
     } else {
      const rowIdx=Math.floor(wy*.125), shift=(rowIdx&1)*8;
      const mortar=(((wx+shift)&15)===0||(wy&7)===0)?-22:((hash(Math.floor((wx+shift)*.0625),rowIdx)-.5)*18);
      const stone=grit*.75+mortar+relief*.75;
      r=(166+stone)*(1-scorch*.55)-shadow*48;
      g=(158+stone*.95)*(1-scorch*.55)-shadow*46;
      b=(144+stone*.9)*(1-scorch*.52)-shadow*32;
     }
    } else {
     let bt=(deposit-.52)*3.5;
     const brush=bt<=0?0:bt>=1?1:bt*bt*(3-2*bt);
     let ct=(.47-deposit)*3.7;
     const clay=ct<=0?0:ct>=1?1:ct*ct*(3-2*ct);
     const road=world.roadDistance(wx,wy);
     let bed=0, rut=0;
     if(road<38) {
      let rt=(road-21)*inv17;
      bed=rt<=0?1:rt>=1?0:1-rt*rt*(3-2*rt);
      let ut=Math.abs(road-13)*inv6;
      rut=(ut>=1?0:1-ut*ut*(3-2*ut))*bed;
     }
     const ripple=Math.sin(wx*.037+wyRip+deposit*5)*1.9*(1-bed);
     if(isSnow){
      const tone=grit*.65+ripple*1.05+relief*1.1;
      const baseR=isBlizzard?220:226, baseG=isBlizzard?232:235, baseB=isBlizzard?246:245;
      r=(baseR-16*brush+8*clay-bed*46-rut*26+tone)*(1-scorch*.66)-shadow*(isBlizzard?78:72);
      g=(baseG-10*brush+6*clay-bed*35-rut*20+tone)*(1-scorch*.66)-shadow*56;
      b=(baseB-3*brush+3*clay-bed*20-rut*12+tone*.85)*(1-scorch*.62)-shadow*(isBlizzard?24:28);
     } else if(isWoodland){
      const tone=grit*1.1+ripple*.55+relief*.95;
      const lift=isMorning?6:0;
      const grassR=118+lift-24*brush+20*clay+tone;
      const grassG=150+lift*1.3-20*brush+10*clay+tone;
      const grassB=78-12*brush+5*clay+tone*.75;
      const roadR=(isMorning?154:142)-rut*22+tone*.75;
      const roadG=(isMorning?128:118)-rut*19+tone*.70;
      const roadB=(isMorning?92:86)-rut*14+tone*.55;
      const invBed=1-bed;
      r=(grassR*invBed+roadR*bed)*(1-scorch*.56)+scorch*18-shadow*48;
      g=(grassG*invBed+roadG*bed)*(1-scorch*.62)+scorch*14-shadow*52;
      b=(grassB*invBed+roadB*bed)*(1-scorch*.54)+scorch*10-shadow*26;
     } else if(isSunset){
      // Burnt-terracotta sunset canyon ground with dramatic geological cliff strata & warm-violet shadows.
      const tone=grit+ripple+relief*1.18, wear=bed*14+rut*12;
      const slopeMag=Math.hypot(gx,gy);
      const cliff=clamp((slopeMag-.11)*4.5,0,1);
      const strata=Math.sin(heights[i]*.58+deposit*3)*.5+.5;
      const sandR=224-22*brush-10*clay-wear+tone;
      const sandG=136-10*brush-18*clay-wear*.82+tone*.85;
      const sandB=88-4*brush-12*clay-wear*.55+tone*.68;
      const rockR=154+68*strata+relief*.8;
      const rockG=74+54*strata+relief*.6;
      const rockB=58+24*strata+relief*.4;
      const invC=1-cliff;
      r=(sandR*invC+rockR*cliff)*(1-scorch*.52)-shadow*66;
      g=(sandG*invC+rockG*cliff)*(1-scorch*.54)-shadow*56;
      b=(sandB*invC+rockB*cliff)*(1-scorch*.44)-shadow*22;
     } else {
      const tone=grit+ripple+relief, wear=bed*10+rut*12;
      r=(228-22*brush-7*clay-wear+tone)*(1-scorch*.48)-shadow*60;
      g=(176-7*brush-17*clay-wear*.83+tone)*(1-scorch*.50)-shadow*50;
      b=(111-2*brush-13*clay-wear*.54+tone)*(1-scorch*.40)-shadow*17;
     }
    }
    if(r<0) r=0; else if(r>255) r=255;
    if(g<0) g=0; else if(g>255) g=255;
    if(b<0) b=0; else if(b>255) b=255;
    colors[i]=0xff000000|(b<<16)|(g<<8)|(r|0);
   }
  }
  return {heights,colors,last:frame};
 }
 root.IronSands.Landscape={Horizon,terrainTile};
})(globalThis);
