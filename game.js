(function(){
 'use strict';
 const $=id=>document.getElementById(id),{World,Renderer,clamp,angleDelta,COMBAT,defensePhase}=IronSands;
 const world=new World(undefined,'district'),renderer=new Renderer($('game'),$('radar'),world),keys=new Set();
 world.visibilityProbe=(tank,allowCover)=>renderer.inSpawnView(tank,allowCover);
 const pointer={fire:false,queued:0,locked:false,touch:matchMedia('(pointer: coarse)').matches,lastX:null,lastY:null},drive={x:0,y:0},aimStick={x:0,y:0,active:false};
 const CHASSIS_INFO={
  light:{badge:'M-01 / 游骑兵',role:'主战坦克',summary:'装甲 100 · 穿甲主炮 + 锁定导弹',armor:56,gun:78,mob:77,tag:'主战',maxFwd:135},
  heavy:{badge:'M-02 / 铁砧',role:'重型坦克',summary:'装甲 180 · 重型穿甲 + 重型高爆',armor:100,gun:100,mob:57,tag:'重坦',maxFwd:100},
  ifv:{badge:'V-04 / 狼獾步战车',role:'8×8 步战车',summary:'装甲 90 · 30mm 机炮(20发) + 快锁导弹',armor:50,gun:84,mob:93,tag:'步战',maxFwd:162},
  scout:{badge:'M-03 / 沙狐',role:'侦察轻坦',summary:'装甲 75 · 速射轻炮 + 20mm 同轴机炮',armor:42,gun:70,mob:100,tag:'轻坦',maxFwd:175}
 };
 const WEAPON_FALLBACK={
  ap:{id:'ap',name:'穿甲主炮',short:'AP 穿甲',ammo:'ap',reload:1.65,damage:65,caliber:'105 MM'},
  heavyAp:{id:'heavyAp',name:'重型穿甲',short:'AP 重炮',ammo:'ap',reload:2.0,damage:76,caliber:'120 MM'},
  lightAp:{id:'lightAp',name:'速射轻炮',short:'AP 轻炮',ammo:'ap',reload:1.15,damage:52,caliber:'57 MM'},
  atgm:{id:'atgm',name:'锁定导弹',short:'ATGM 锁定',ammo:'atgm',reload:3.2,damage:60,lockTime:.9,caliber:'ATGM'},
  tow:{id:'tow',name:'快锁导弹',short:'ATGM 快锁',ammo:'atgm',reload:2.8,damage:64,lockTime:.7,caliber:'ATGM-F'},
  heavyHe:{id:'heavyHe',name:'重型高爆',short:'HE 重榴',ammo:'he',reload:2.25,damage:62,caliber:'120 MM HE'},
  auto30:{id:'auto30',name:'30mm 机炮',short:'30MM 机炮',ammo:'auto',reload:1.85,mag:20,damage:14,caliber:'30 MM'},
  coax20:{id:'coax20',name:'20mm 机炮',short:'20MM 机炮',ammo:'auto',reload:1.6,mag:14,damage:11,caliber:'20 MM'}
 };
 const CLASS_WEAPONS_FALLBACK={
  light:['ap','atgm'],heavy:['heavyAp','heavyHe'],ifv:['auto30','tow'],scout:['lightAp','coax20']
 };
 const AUTHORED_MODES={district:'town',canyon:'canyon',snow:'snow',woodland:'woodland'};
 const BIOME_TAG={desert:'赤漠',snow:'雪原',woodland:'绿林'};
 const BIOME_FULL={auto:'随机地貌',desert:'赤岩荒漠',snow:'雪岭冰原',woodland:'苍翠林谷'};
 const MAP_FALLBACK={
  town:{name:'水塔街区',point:'镇口',breach:'断墙巷',mood:'desert'},
  district:{name:'水塔街区',point:'镇口',breach:'断墙巷',mood:'desert'},
  canyon:{name:'赤峡油站',point:'油站高地',breach:'北峡断墙',mood:'sunset'},
  snow:{name:'雪岭哨站',point:'雪岭中继站',breach:'冰壁暗道',mood:'blizzard'},
  woodland:{name:'林谷要塞',point:'林谷石桥',breach:'石院缺口',mood:'morning'}
 };
 const MAP_BRIEFS={
  district:{mood:'desert',badge:'赤岩边镇',tagline:'巷战掩体 · 车库穿行 · 南侧断墙突袭'},
  canyon:{mood:'sunset',badge:'落日红峡',tagline:'36m 抬升油台 · 跨路管道拱门 · 可引爆连环油罐'},
  snow:{mood:'blizzard',badge:'极地暴雪',tagline:'飘雪低能见度 · 打滑冰湖速攻 · 北岭雷达穹顶'},
  woodland:{mood:'morning',badge:'晨雾河谷',tagline:'双桥争夺 · 浅滩涉水减速 · 古堡与风车村庄'},
  campaign:{mood:'desert',badge:'无限前线',tagline:'随机生成地形 · 动态前线复活 · 三地貌任选'}
 };
 const SURFACE_LABELS={ice:'冰面漂移',water:'河道涉水',bridge:'桥面通行'};
 const RESULT_GRACE_MS=500;
 let mode='district',activeDistrictMap='town',last=performance.now(),accumulator=0,hudTime=0,fpsTime=0,fpsFrames=0,fps=60,noticeUntil=0,reportUntil=0,sensitivity=.00225;
 let modalOpenedAt=0,modalIsResult=false,modalGraceTimer=0,spaceHeld=false,scoreboardOpen=false;
 const feed=[];
 const store={get(k){try{return localStorage.getItem(`iron-sands-v2:${k}`);}catch{return null;}},set(k,v){try{localStorage.setItem(`iron-sands-v2:${k}`,v);}catch{}}};

 function chassisOf(t){return t?.chassis||(t?.heavy?'heavy':t?.ifv?'ifv':t?.scout?'scout':'light');}
 function weaponSpecOf(t,slot=t?.weapon||1){
  if(typeof world.weaponSpec==='function'){
   const spec=world.weaponSpec(t,slot);
   if(spec)return spec;
  }
  const list=t?.weapons||CLASS_WEAPONS_FALLBACK[chassisOf(t)]||CLASS_WEAPONS_FALLBACK.light;
  const id=list[Math.max(0,(slot||1)-1)]||list[0]||'ap';
  return IronSands.WEAPONS?.[id]||WEAPON_FALLBACK[id]||WEAPON_FALLBACK.ap;
 }
 function weaponTooltip(spec){
  if(!spec)return '';
  if(spec.ammo==='auto')return `${spec.name} (${spec.caliber}) · ${spec.mag||16} 发弹链，按住持续连发`;
  if(spec.ammo==='atgm')return `${spec.name} (${spec.caliber}) · 保持瞄准敌车 ${(spec.lockTime||.9).toFixed(2)}s 锁定发射`;
  if(spec.ammo==='he')return `${spec.name} (${spec.caliber}) · 大范围溅射与强力破墙`;
  return `${spec.name} (${spec.caliber}) · 单发 ${spec.damage||65} 伤害，装填 ${(spec.reload||1.65).toFixed(2)}s`;
 }
 function biomeTagOf(){return BIOME_TAG[world.biome||'desert']||'赤漠';}
 function mapNameOf(district){
  if(district)return district.name||MAP_FALLBACK[district.mapId]?.name||'水塔街区';
  return world.mode==='practice'?'自由试炮':`随机荒野 · ${biomeTagOf()}`;
 }
 function pointNameOf(district){return district?.point?.name||MAP_FALLBACK[district?.mapId]?.point||'镇口';}
 function breachNameOf(district){return district?.markers?.find(m=>m.kind==='breach')?.name||MAP_FALLBACK[district?.mapId]?.breach||'断墙巷';}
 function moodOf(){return world.mood||world.district?.mood||MAP_FALLBACK[world.district?.mapId]?.mood||(world.biome==='snow'?'blizzard':world.biome==='woodland'?'morning':'desert');}
 function syncBiomeTheme(){$('field').dataset.biome=world.biome||'desert';$('field').dataset.mood=moodOf();}
 function makeDriveCurve(amount=2.5){
  const n=512,curve=new Float32Array(n),norm=Math.tanh(amount);
  for(let i=0;i<n;i++){const x=(i*2)/(n-1)-1;curve[i]=Math.tanh(x*amount)/norm;}
  return curve;
 }

 class BattlefieldAudio{
  constructor(){
   this.enabled=store.get('audio')!=='off';
   this.context=null;
   this.cues={};
   this.wasReloading=false;
   this.lastTurret=0;
   this.nextLowArmorAt=0;
   this.nextSurfAt=0;
  }
  unlock(){
   if(!this.enabled)return;
   try{
    if(!this.context){
     const C=window.AudioContext||window.webkitAudioContext;
     if(!C)return;
     this.context=new C();
     const c=this.context;
     this.master=c.createGain();this.master.gain.value=.64;
     this.compressor=c.createDynamicsCompressor();
     this.compressor.threshold.value=-8;this.compressor.knee.value=9;this.compressor.ratio.value=4.5;this.compressor.attack.value=.002;this.compressor.release.value=.16;
     this.master.connect(this.compressor);this.compressor.connect(c.destination);

     // Warm soft-saturation bus feeding master -> compressor for weapons & explosions
     this.drive=c.createWaveShaper();
     this.drive.curve=makeDriveCurve(2.5);
     this.drive.oversample='2x';
     this.driveOut=c.createGain();this.driveOut.gain.value=.88;
     this.drive.connect(this.driveOut);this.driveOut.connect(this.master);

     this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
     const data=this.noise.getChannelData(0);
     for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;

     // Multi-layer diesel engine: sawtooth rumble + warm triangle sub-harmonic
     this.motor=c.createOscillator();this.motor.type='sawtooth';this.motor.frequency.value=34;
     this.motorFilter=c.createBiquadFilter();this.motorFilter.type='lowpass';this.motorFilter.frequency.value=125;this.motorFilter.Q.value=1.8;
     this.motorGain=c.createGain();this.motorGain.gain.value=0;
     this.motor.connect(this.motorFilter);this.motorFilter.connect(this.motorGain);this.motorGain.connect(this.master);
     this.motor.start();

     this.motorSub=c.createOscillator();this.motorSub.type='triangle';this.motorSub.frequency.value=19;
     this.motorSubGain=c.createGain();this.motorSubGain.gain.value=0;
     this.motorSub.connect(this.motorSubGain);this.motorSubGain.connect(this.master);
     this.motorSub.start();

     // Subtle turbodiesel whistle for wheeled 8x8 IFV at speed
     this.turboOsc=c.createOscillator();this.turboOsc.type='sine';this.turboOsc.frequency.value=980;
     this.turboGain=c.createGain();this.turboGain.gain.value=0;
     this.turboOsc.connect(this.turboGain);this.turboGain.connect(this.master);
     this.turboOsc.start();

     // Speed-modulated metallic track clatter (tanks) / smooth rubber-tire road hum (wheeled IFV)
     this.trackSource=c.createBufferSource();this.trackSource.buffer=this.noise;this.trackSource.loop=true;
     this.trackFilter=c.createBiquadFilter();this.trackFilter.type='bandpass';this.trackFilter.frequency.value=360;this.trackFilter.Q.value=2.2;
     this.trackAmp=c.createGain();this.trackAmp.gain.value=.65;
     this.trackGain=c.createGain();this.trackGain.gain.value=0;
     this.trackLfo=c.createOscillator();this.trackLfo.type='sine';this.trackLfo.frequency.value=6;
     this.trackLfoGain=c.createGain();this.trackLfoGain.gain.value=.35;
     this.trackLfo.connect(this.trackLfoGain);this.trackLfoGain.connect(this.trackAmp.gain);
     this.trackSource.connect(this.trackFilter);this.trackFilter.connect(this.trackAmp);this.trackAmp.connect(this.trackGain);this.trackGain.connect(this.master);
     this.trackSource.start();this.trackLfo.start();

     // Bandpassed turret hydraulic servo slew hum
     this.turretOsc=c.createOscillator();this.turretOsc.type='sawtooth';this.turretOsc.frequency.value=122;
     this.turretFilter=c.createBiquadFilter();this.turretFilter.type='bandpass';this.turretFilter.frequency.value=420;this.turretFilter.Q.value=4.2;
     this.turretGain=c.createGain();this.turretGain.gain.value=0;
     this.turretOsc.connect(this.turretFilter);this.turretFilter.connect(this.turretGain);this.turretGain.connect(this.master);
     this.turretOsc.start();
    }
    if(this.context.state==='suspended')this.context.resume().catch(()=>{});
   }catch{this.enabled=false;updateSound();}
  }
  toggle(){this.enabled=!this.enabled;store.set('audio',this.enabled?'on':'off');if(this.enabled)this.unlock();if(this.master)this.master.gain.setTargetAtTime(this.enabled?.64:0,this.context.currentTime,.05);updateSound();}
  tone(from,to,time,gain,type='sine',delay=0){if(!this.enabled||this.context?.state!=='running')return;const c=this.context,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(1,from),t);o.frequency.exponentialRampToValueAtTime(Math.max(1,to),t+time);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(gain,t+.003);g.gain.exponentialRampToValueAtTime(.001,t+time);o.connect(g);g.connect(this.output||this.master);o.start(t);o.stop(t+time+.01);o.onended=()=>{o.disconnect();g.disconnect();};}
  noiseBurst(time,gain,cutoff=800,delay=0,highpass=false){if(!this.enabled||this.context?.state!=='running')return;const c=this.context,t=c.currentTime+delay,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.noise;f.type=highpass?'highpass':'lowpass';f.frequency.setValueAtTime(Math.max(40,cutoff),t);if(!highpass)f.frequency.exponentialRampToValueAtTime(90,t+time);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(gain,t+.002);g.gain.exponentialRampToValueAtTime(.001,t+time);s.connect(f);f.connect(g);g.connect(this.output||this.master);s.start(t);s.stop(t+time+.01);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();};}
  bandBurst(time,gain,fromFreq,toFreq,q=1.6,delay=0){if(!this.enabled||this.context?.state!=='running')return;const c=this.context,t=c.currentTime+delay,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.noise;f.type='bandpass';f.Q.setValueAtTime(q,t);f.frequency.setValueAtTime(Math.max(40,fromFreq),t);f.frequency.exponentialRampToValueAtTime(Math.max(40,toFreq),t+time);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(gain,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+time);s.connect(f);f.connect(g);g.connect(this.output||this.master);s.start(t);s.stop(t+time+.01);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();};}
  playBreechReady(){
   this.cues.reloadReady=(this.cues.reloadReady||0)+1;
   if(!this.enabled||this.context?.state!=='running')return;
   this.output=null;
   this.tone(420,165,.045,.15,'square');
   this.tone(1180,760,.035,.10,'triangle',.046);
   this.noiseBurst(.03,.13,2600,.042,true);
  }
  event(e){
   this.cues[e.type]=(this.cues[e.type]||0)+1;
   if(e.type==='reset'){this.wasReloading=false;this.lastTurret=world.player?.turret||0;this.nextLowArmorAt=0;this.nextSurfAt=0;return;}
   if(!this.enabled||this.context?.state!=='running')return;
   if(e.type==='track'){
    if(e.surface!=='water'&&e.surface!=='ice')return;
    const td=Math.hypot((e.x??world.player.x)-world.player.x,(e.y??world.player.y)-world.player.y);
    if(td>85)return;
    const now=performance.now();
    if(now<this.nextSurfAt)return;
    this.output=null;
    if(e.surface==='water'){
     this.nextSurfAt=now+135;
     const j=.9+Math.random()*.2,v=clamp((e.speed||2)/5,.35,1)*.22;
     this.bandBurst(.11,v,1450*j,520*j,1.5,0);
     this.noiseBurst(.075,v*.65,2900*j,.015,true);
    }else if(Math.abs(world.player.speed)>35||(e.speed||0)>1.4){
     this.nextSurfAt=now+175;
     const j=.92+Math.random()*.16,v=clamp(Math.abs(world.player.speed)/140,.25,1)*.13;
     this.bandBurst(.09,v,3600*j,1850*j,2.8,0);
     this.noiseBurst(.05,v*.5,4200*j,.01,true);
    }
    return;
   }
   if(!['shot','hit','shield','destroy','fuelBlast','impact','break','crush','blocked','smoke','repair','lockReady','intercept','end','practiceRespawn','trackHit','autoReloadDone'].includes(e.type))return;
   const d=Math.hypot((e.x??world.player.x)-world.player.x,(e.y??world.player.y)-world.player.y),remote=1/(1+d/360),player=!!e.player;
   const punchy=['shot','hit','destroy','fuelBlast','impact','break','intercept','trackHit'].includes(e.type);
   let pan=null;
   if(this.context.createStereoPanner){
    pan=this.context.createStereoPanner();
    const rawPan=e.victimPlayer?0:Math.sin(Math.atan2((e.y??world.player.y)-world.player.y,(e.x??world.player.x)-world.player.x)-renderer.lookYaw)*.82;
    pan.pan.value=Number.isFinite(rawPan)?clamp(rawPan,-.85,.85):0;
    pan.connect(punchy&&this.drive?this.drive:this.master);this.output=pan;
    setTimeout(()=>pan.disconnect(),e.auto||e.ammo==='auto'?700:(e.guided||e.ammo==='atgm')&&e.player?3600:2600);
   }else{
    this.output=punchy&&this.drive?this.drive:this.master;
   }
   if(e.type==='shot'){
    const wid=e.weaponId||'',ammo=e.ammo||(e.auto?'auto':e.he?'he':e.guided?'atgm':'ap');
    if(ammo==='auto'){
     const j=.96+Math.random()*.08;
     if(wid==='coax20'){
      // 20mm Coaxial Autocannon (M-03): faster crisp bright rattle
      const v=player?.86:remote*.62;
      this.noiseBurst(.026,.82*v,2950*j,0,true);
      this.tone(215*j,74*j,.065,.72*v,'triangle');
      this.tone(820*j,310*j,.025,.30*v,'square',.01);
      this.bandBurst(.038,.52*v,2400*j,960*j,2.2,.003);
      this.noiseBurst(.11,.34*v,1450,.008);
      if(player){this.output=null;this.tone(5100*j,3850*j,.035,.06,'sine',.065);}
     }else{
      // 30mm Bushmaster Autocannon (V-04 IFV): deep ferocious rhythmic THUMP-CLACK
      const v=player?.94:remote*.70;
      this.noiseBurst(.036,.92*v,2150*j,0,true);
      this.tone(142*j,46*j,.095,.88*v,'triangle');
      this.tone(560*j,185*j,.034,.36*v,'square',.012);
      this.bandBurst(.052,.60*v,1750*j,700*j,1.9,.004);
      this.noiseBurst(.16,.46*v,1050,.01);
      if(player){
       this.output=null;
       this.tone(4200*j,3150*j,.042,.075,'sine',.075);
       this.tone(5400*j,4100*j,.032,.05,'triangle',.11);
      }
     }
    }else if(ammo==='he'){
     // 120mm Heavy HE: colossal howitzer thump + prolonged seismic boom
     const v=player?1:remote*.84;
     this.noiseBurst(.045,.88*v,1450,0,true);
     this.tone(118,18,.34,1.05*v,'triangle');
     this.tone(50,15,1.05,.86*v,'sine');
     this.noiseBurst(.64,.96*v,1350,.01);
     this.noiseBurst(1.48,.52*v,250,.06);
     if(player){this.tone(220,78,.065,.24,'square',.135);this.noiseBurst(.065,.28,1250,.14,true);}
    }else if(ammo==='atgm'){
     const v=player?1:remote*.8;
     if(wid==='tow'){
      // Fast-lock ATGM (V-04 IFV): swift high-pressure ignition & brisk guided whoosh
      this.tone(285,96,.10,.52*v,'triangle');
      this.noiseBurst(.07,.74*v,4100,0,true);
      this.bandBurst(.56,.80*v,2350,680,1.5,.022);
      this.noiseBurst(.88,.38*v,1040,.065);
      this.tone(128,48,.34,.32*v,'sawtooth',.018);
     }else{
      // Standard ATGM (M-01): tube launch kick + igniter hiss + rocket whoosh
      this.tone(245,84,.13,.55*v,'triangle');
      this.noiseBurst(.085,.70*v,3600,0,true);
      this.bandBurst(.65,.76*v,2000,600,1.4,.028);
      this.noiseBurst(.98,.38*v,920,.08);
      this.tone(114,42,.38,.34*v,'sawtooth',.02);
     }
    }else if(wid==='heavyAp'){
     // 120mm Heavy AP (M-02): thunderous extra-deep bass boom + heavy breech slam
     const v=player?1:remote*.85;
     this.noiseBurst(.025,1.08*v,2750,0,true);
     this.tone(142,21,.27,1.06*v,'triangle');
     this.tone(58,18,.76,.78*v,'sine');
     this.noiseBurst(.40,.94*v,2150,.01);
     this.noiseBurst(1.22,.44*v,300,.055);
     if(player){this.tone(250,82,.06,.28,'square',.115);this.noiseBurst(.055,.30,1550,.11,true);}
    }else if(wid==='lightAp'){
     // 57mm Fast Light AP (M-03): crisp, sharp, high-velocity whip-crack
     const v=player?.96:remote*.78;
     this.noiseBurst(.018,1.02*v,3450,0,true);
     this.tone(235,54,.15,.88*v,'triangle');
     this.tone(92,32,.40,.52*v,'sine');
     this.noiseBurst(.24,.76*v,2800,.008);
     this.noiseBurst(.75,.28*v,460,.04);
     if(player){this.tone(360,130,.042,.20,'square',.085);this.noiseBurst(.038,.22,2100,.08,true);}
    }else{
     // 105mm Standard AP (M-01): blistering crack + 165->26Hz sub sweep + breech slam
     const v=player?1:remote*.82;
     this.noiseBurst(.022,1.05*v,3000,0,true);
     this.tone(165,26,.22,1.0*v,'triangle');
     this.tone(72,22,.64,.68*v,'sine');
     this.noiseBurst(.34,.88*v,2400,.01);
     this.noiseBurst(1.05,.36*v,340,.05);
     if(player){this.tone(290,96,.052,.25,'square',.105);this.noiseBurst(.048,.28,1750,.10,true);}
    }
   }
   if(e.type==='autoReloadDone'){
    this.output=null;
    this.tone(480,190,.042,.18,'square');
    this.tone(1420,920,.038,.13,'triangle',.045);
    this.noiseBurst(.035,.18,2800,.04,true);
    this.tone(920,1340,.048,.12,'triangle',.095);
   }
   if(e.type==='hit'){
    const isAuto=!!e.auto||e.ammo==='auto';
    if(isAuto){
     if(player){
      this.tone(240,82,.065,.34*Math.max(.25,remote),'triangle');
      this.output=null;
      this.tone(1200,920,.038,.20,'triangle');
      this.tone(1850,1480,.026,.11,'sine',.006);
      this.noiseBurst(.020,.24,3400,0,true);
     }else if(e.victimPlayer){
      this.tone(360,110,.09,.55,'sawtooth');
      this.noiseBurst(.035,.48,2400,0,true);
     }else{
      this.noiseBurst(.025,.28*remote,2400,0,true);
     }
    }else{
     const v=e.victimPlayer?1:Math.max(.24,remote);
     this.noiseBurst(.028,1.0*v,3100,0,true);
     this.tone(e.victimPlayer?210:175,36,.24,1.0*v,'triangle');
     this.tone(860,540,.17,.24*v);
     this.noiseBurst(.30,.70*v,1950,.014);
     this.tone(60,22,.56,.48*v,'sine');
     if(e.zone==='side'||e.zone==='rear'){
      const cv=player?1:v;
      this.tone(1950,1400,.20,(e.zone==='rear'?.30:.20)*cv,'triangle',.01);
      if(e.zone==='rear'){
       this.tone(2680,2050,.17,.18*cv,'sine',.02);
       this.tone(720,420,.18,.24*cv,'sawtooth',.008);
      }
     }
     if(e.he||e.ammo==='he'){
      this.tone(92,18,.55,.68*v,'triangle');
      this.noiseBurst(.52,.78*v,1250,.012);
     }
    }
   }
   if(e.type==='trackHit'){
    const v=(player||e.victimPlayer)?1:Math.max(.22,remote);
    this.tone(520,145,.14,.36*v,'sawtooth');
    this.tone(860,320,.18,.24*v,'square',.012);
    this.noiseBurst(.08,.52*v,2100,0,true);
    this.tone(190,58,.22,.40*v,'triangle',.02);
   }
   if(e.type==='shield'){this.tone(1120,780,.14,.18*remote);this.noiseBurst(.055,.2*remote,2200,0,true);}
   if(e.type==='destroy'){
    const v=Math.max(.26,remote);
    this.noiseBurst(.045,1.0*v,2600,0,true);
    this.tone(125,18,.88,1.0*v,'triangle');
    this.tone(58,16,1.15,.82*v,'sine');
    this.noiseBurst(.48,1.0*v,1950,.008);
    this.noiseBurst(1.45,.56*v,380,.11);
    if(e.cookOff){
     this.noiseBurst(.05,.62*v,2900,.13,true);
     this.tone(185,34,.34,.65*v,'sawtooth',.12);
     this.bandBurst(.42,.52*v,2200,520,1.6,.16);
     this.noiseBurst(.04,.35*v,3400,.28,true);
     this.noiseBurst(.04,.28*v,3200,.39,true);
    }
    if(player){
     this.output=null;
     this.tone(880,920,.075,.17,'triangle',.03);
     this.tone(1320,1380,.14,.19,'sine',.105);
     this.tone(1760,1760,.09,.09,'sine',.115);
    }
   }
   if(e.type==='fuelBlast'){
    // Massive layered refinery fireball detonation
    const v=Math.max(.32,1/(1+d/520));
    this.noiseBurst(.06,1.0*v,2700,0,true);
    this.tone(115,19,.95,.95*v,'triangle');
    this.tone(65,14,1.45,1.05*v,'sine');
    this.tone(420,105,.24,.58*v,'sawtooth',.01);
    this.tone(780,260,.18,.32*v,'square',.025);
    this.noiseBurst(.55,.92*v,1900,.015);
    this.bandBurst(.95,.82*v,1450,320,1.2,.03);
    this.noiseBurst(1.85,.68*v,420,.09);
   }
   if(e.type==='impact'||e.type==='break'){
    if(e.auto||e.ammo==='auto'){
     this.noiseBurst(.022,.38*remote,2600,0,true);
     this.tone(180,62,.08,.28*remote,'triangle');
     if(e.kind==='steel')this.tone(760,340,.10,.18*remote,'triangle');
    }else if(e.he||e.ammo==='he'){
     this.noiseBurst(.035,.78*remote,2400,0,true);
     this.noiseBurst(.96,.90*remote,980);
     this.tone(98,17,.68,.85*remote,'triangle');
     this.tone(48,15,.95,.62*remote,'sine');
    }else{
     this.noiseBurst(.026,.64*remote,2800,0,true);
     this.noiseBurst(.62,.68*remote,1300);
     this.tone(140,28,.32,.56*remote,'triangle');
     if(e.kind==='steel')this.tone(680,290,.16,.28*remote,'triangle');
    }
    if(e.type==='break')this.noiseBurst(.82,.42*remote,2200,.08,true);
   }
   if(e.type==='crush'){this.noiseBurst(.18,.22*remote,1700,0,true);this.tone(96,44,.12,.15*remote,'triangle');}
   if(e.type==='blocked'){this.tone(360,180,.10,.16*remote,'triangle');this.noiseBurst(.03,.24*remote,2200,0,true);}
   if(e.type==='smoke')this.noiseBurst(1.2,.25*remote,1900);
   if(e.type==='repair')this.tone(550,850,.23,.12);
   if(e.type==='lockReady'){this.tone(670,670,.08,.08);this.tone(940,940,.10,.08,'sine',.09);}
   if(e.type==='intercept'){this.noiseBurst(.09,.32*remote,2400,0,true);this.tone(920,440,.16,.20*remote,'triangle');}
   if(e.type==='practiceRespawn'){this.tone(440,660,.18,.12,'triangle');}
   if(e.type==='end'){this.tone(e.winner===null?360:e.winner===0?520:180,e.winner===null?360:e.winner===0?780:100,.4,.18,'triangle');if(e.winner===0)this.tone(780,1040,.5,.15,'triangle',.3);}
   this.output=null;
  }
  update(dt=.016){
   if(!this.context)return;
   const c=this.context,t=c.currentTime,p=world.player;
   const on=this.enabled&&world.state==='playing'&&p.hp>0;
   const ch=chassisOf(p),wheeled=!!p.wheeled||ch==='ifv';
   const maxSpd=CHASSIS_INFO[ch]?.maxFwd||135;
   const pitchMul=wheeled?1.24:ch==='heavy'?.84:ch==='scout'?1.14:1;
   const speed=clamp(Math.abs(p.speed)/maxSpd,0,1.15);
   const baseFreq=(31+speed*(wheeled?42:35))*pitchMul;

   // Engine diesel / wheeled turbodiesel APC tone
   this.motorGain.gain.setTargetAtTime(on?(wheeled?.038+speed*.046:.042+speed*.048):0,t,.1);
   this.motor.frequency.setTargetAtTime(baseFreq,t,.1);
   this.motorFilter.frequency.setTargetAtTime(wheeled?145+speed*235:(112+speed*165)*pitchMul,t,.13);
   if(this.motorSub){
    this.motorSubGain.gain.setTargetAtTime(on?(wheeled?.020+speed*.024:.030+speed*.034):0,t,.1);
    this.motorSub.frequency.setTargetAtTime(baseFreq*.55,t,.1);
   }

   // Subtle turbo whistle on wheeled 8x8 IFV at speed
   if(this.turboGain){
    const turboOn=on&&wheeled&&speed>.14;
    this.turboGain.gain.setTargetAtTime(turboOn?clamp((speed-.14)*.018,0,.017):0,t,.12);
    this.turboOsc.frequency.setTargetAtTime(920+speed*980,t,.1);
   }

   // Steel track clatter (tracked tanks) vs smoother rubber-tire road hum (wheeled IFV)
   if(this.trackGain){
    const moving=on&&speed>.04;
    if(wheeled){
     this.trackGain.gain.setTargetAtTime(moving?clamp(speed*.036,0,.038):0,t,.08);
     this.trackFilter.Q.setTargetAtTime(1.1,t,.1);
     this.trackFilter.frequency.setTargetAtTime(175+speed*165,t,.1);
     this.trackLfoGain.gain.setTargetAtTime(.08,t,.1);
     this.trackLfo.frequency.setTargetAtTime(9+speed*22,t,.08);
    }else{
     this.trackGain.gain.setTargetAtTime(moving?clamp(speed*.052,0,.055):0,t,.08);
     this.trackFilter.Q.setTargetAtTime(2.2,t,.1);
     this.trackFilter.frequency.setTargetAtTime(300+speed*320,t,.1);
     this.trackLfoGain.gain.setTargetAtTime(.35,t,.1);
     this.trackLfo.frequency.setTargetAtTime(4.5+speed*17,t,.08);
    }
   }

   // Turret hydraulic slew hum
   const measuredRate=Number.isFinite(p.turretRate)?Math.abs(p.turretRate):Math.abs(angleDelta(this.lastTurret,p.turret))/Math.max(.01,dt);
   this.lastTurret=p.turret;
   if(this.turretGain){
    const slew=on&&measuredRate>.05?clamp((measuredRate-.05)/2.2,0,1):0;
    this.turretGain.gain.setTargetAtTime(slew*.042,t,.045);
    this.turretOsc.frequency.setTargetAtTime(118+slew*56,t,.05);
    this.turretFilter.frequency.setTargetAtTime(380+slew*320,t,.05);
   }

   // Main cannon breech-lock reload complete click
   if(on){
    if(p.cd>.05)this.wasReloading=true;
    else if(this.wasReloading&&p.cd<=.02){this.wasReloading=false;this.playBreechReady();}
   }else if(world.state!=='paused'){
    this.wasReloading=false;
   }

   // Subtle low-armor warning pulse when < 25% HP
   if(on&&p.maxHp>0&&(p.hp/p.maxHp)<.25){
    const now=performance.now();
    if(now>=this.nextLowArmorAt){
     this.nextLowArmorAt=now+1200;
     this.output=null;
     this.tone(540,515,.07,.052,'sine');
     this.tone(420,395,.09,.042,'sine',.11);
    }
   }else{
    this.nextLowArmorAt=0;
   }
  }
 }
 const audio=new BattlefieldAudio();

 function updateSound(){$('sound').classList.toggle('on',audio.enabled);$('sound').setAttribute('aria-checked',String(audio.enabled));}
 function notice(text,seconds=2.5){$('notice').textContent=text;$('notice').classList.add('show');noticeUntil=performance.now()+seconds*1000;}
 function setScoreboard(open){
  const show=!!open&&world.state==='playing'&&$('modal').hidden;
  scoreboardOpen=show;
  $('scoreboard').hidden=!show;
  if(show)updateScoreboard();
 }
 function clearInput(){
  keys.clear();pointer.fire=false;pointer.queued=0;pointer.lastX=pointer.lastY=null;
  drive.x=drive.y=aimStick.x=aimStick.y=0;aimStick.active=false;
  setScoreboard(false);
  renderer.setADS(false);$('scope-touch').classList.remove('active');$('scope-touch').setAttribute('aria-pressed','false');
  for(const id of['move-stick','aim-stick'])$(id).querySelector('i').style.transform='';
 }
 function releasePointer(){if(document.pointerLockElement)document.exitPointerLock();}
 function lockPointer(){if(pointer.touch||document.pointerLockElement||world.state!=='playing'||world.player.hp<=0)return;try{const promise=$('game').requestPointerLock?.();if(promise?.catch)promise.catch(()=>{updateHUD();});}catch{updateHUD();}}
 function freshSeed(){const data=new Uint32Array(1);crypto.getRandomValues(data);return data[0]===world.seed?(data[0]+1)>>>0:data[0];}

 function clearModalGrace(){
  if(modalGraceTimer){clearTimeout(modalGraceTimer);modalGraceTimer=0;}
  $('modal').classList.remove('grace');
  for(const id of['modal-action','restart','home'])$(id).disabled=false;
 }
 function inResultGrace(){return modalIsResult&&!$('modal').hidden&&(performance.now()-modalOpenedAt)<RESULT_GRACE_MS;}

 function tagClass(tag){
  if(tag==='背甲暴击')return 'tag-crit';
  if(tag==='高爆')return 'tag-he';
  if(tag==='机炮')return 'tag-auto';
  if(tag==='快锁导弹')return 'tag-tow';
  if(tag==='油罐殉爆'||tag==='殉爆')return 'tag-blast';
  return '';
 }
 function renderFeed(){
  const box=$('kill-feed');
  box.innerHTML=feed.map(item=>{
   const tags=Array.isArray(item.tag)?item.tag:item.tag?[item.tag]:[];
   const badges=tags.map(t=>`<b class="kill-tag ${tagClass(t)}">${t}</b>`).join('');
   return `<div class="kill-item ${item.kind}"><span>${item.text}</span>${badges}</div>`;
  }).join('');
 }
 function pushFeed(text,kind='team-0',tag=''){feed.push({text,kind,tag,until:performance.now()+4800});if(feed.length>4)feed.shift();renderFeed();}
 function clearFeed(){if(!feed.length)return;feed.length=0;renderFeed();}

 function selectedBattle(){return document.querySelector('[name="battle-mode"]:checked')?.value||'district';}
 function selectedChassis(){return document.querySelector('[name="chassis-mode"]:checked')?.value||'light';}
 function selectedWildBiome(){return $('wild-biome')?.value||'auto';}
 function resetOptionsFor(nextMode,options={}){
  const chassis=options.chassis??(options.playerHeavy!==undefined?(options.playerHeavy?'heavy':'light'):selectedChassis());
  const isAuthored=Object.prototype.hasOwnProperty.call(AUTHORED_MODES,nextMode);
  const dMap=options.districtMap??(isAuthored?(nextMode==='district'&&options.keepDistrictMap?activeDistrictMap:AUTHORED_MODES[nextMode]):undefined);
  const biome=options.biome??(nextMode==='campaign'?selectedWildBiome():undefined);
  return {chassis,playerHeavy:chassis==='heavy',districtMap:dMap,biome};
 }
 function previewIntro(){
  const battle=selectedBattle(),opts=resetOptionsFor(battle);
  world.reset(battle,true,opts);
  syncBiomeTheme();
  for(const e of world.events.splice(0))handle(e);
 }
 function start(nextMode=mode,options={}){
  const replay=arguments.length===0;
  mode=nextMode;
  clearModalGrace();
  clearInput();clearFeed();
  const resolved=resetOptionsFor(mode,{...options,keepDistrictMap:replay});
  activeDistrictMap=resolved.districtMap||null;
  world.reset(mode,false,{seed:options.seed??freshSeed(),killLimit:Number($('kill-limit').value),...resolved});
  syncBiomeTheme();
  for(const e of world.events.splice(0))handle(e);
  $('intro').hidden=$('intro-shade').hidden=$('intro-controls').hidden=true;
  $('combat-ui').hidden=false;$('modal').hidden=true;$('field').classList.add('playing');
  audio.unlock();$('game').focus({preventScroll:true});lockPointer();updateHUD();
 }
 function showMenu(result=false) {
  clearModalGrace();
  modalIsResult=!!result;
  modalOpenedAt=performance.now();
  const won=world.winner===0,tied=world.winner===null,district=world.district;
  const mapName=mapNameOf(district),pointName=pointNameOf(district),breachName=breachNameOf(district);
  $('modal-tag').textContent=mapName;
  $('modal-title').textContent=result?(tied?'平局':won?'我方获胜':'敌方获胜'):'战斗暂停';
  const breach=district?.breaches?` · 已打通${breachName}`:'';
  $('modal-description').textContent=result
   ?district?`${pointName}占领 ${district.seconds[0]} 比 ${district.seconds[1]} 秒${breach}`:`最终比分 ${world.teamKills[0]} 比 ${world.teamKills[1]}`
   :'';
  $('settings').hidden=result;$('result-stats').hidden=!result;
  if(result){
   const acc=world.shots?Math.round(world.hits/world.shots*100):0;
   const extra=district?`<div><strong>${Math.floor(district.controlSeconds)}<small> s</small></strong><span>参与占领</span></div>`:
    `<div><strong>${formatTime(world.time)}</strong><span>作战时间</span></div>`;
   $('result-stats').innerHTML=`<div><strong>${world.kills}</strong><span>个人击毁</span></div><div><strong>${world.deaths}</strong><span>阵亡次数</span></div><div><strong>${acc}<small>%</small></strong><span>命中率</span></div>${extra}`;
  }
  $('modal-action').innerHTML=`${result?(district?`再战${mapName}`:world.mode==='practice'?'重开试炮':'新地图再战'):'继续战斗'} <span>↗</span>`;
  $('modal').hidden=false;$('touch-controls').hidden=true;$('respawn-wait').hidden=true;setScoreboard(false);
  if(result){
   $('modal').classList.add('grace');
   for(const id of['modal-action','restart','home'])$(id).disabled=true;
   $('modal').querySelector('.menu-card').focus({preventScroll:true});
   modalGraceTimer=setTimeout(()=>{
    modalGraceTimer=0;
    if($('modal').hidden)return;
    $('modal').classList.remove('grace');
    for(const id of['modal-action','restart','home'])$(id).disabled=false;
    if(!spaceHeld){
     const active=document.activeElement;
     if(!active||active===document.body||active===$('game')||active===$('modal').querySelector('.menu-card')){
      $('modal-action').focus({preventScroll:true});
     }
    }
   },RESULT_GRACE_MS);
  }else{
   $('modal-action').focus({preventScroll:true});
  }
 }
 function pauseGame(){if(world.state!=='playing')return;world.state='paused';clearInput();releasePointer();showMenu(false);updateHUD();}
 function resume(){
  if(world.state!=='paused')return;
  clearModalGrace();
  pointer.lastX=pointer.lastY=null;
  if(!matchMedia('(pointer: coarse)').matches)pointer.touch=false;
  world.state='playing';
  $('modal').hidden=true;
  audio.unlock();
  $('game').focus({preventScroll:true});
  lockPointer();
  updateHUD();
 }
 function home(){
  clearModalGrace();world.state='intro';clearInput();clearFeed();releasePointer();
  updateIntroRule();previewIntro();
  $('intro').hidden=$('intro-shade').hidden=$('intro-controls').hidden=false;
  $('combat-ui').hidden=$('modal').hidden=$('touch-controls').hidden=$('respawn-wait').hidden=true;
  $('field-report').classList.remove('show');$('notice').classList.remove('show');$('field').classList.remove('playing');
  $('start').focus({preventScroll:true});
 }
 function scope(value){if(value&&(world.state!=='playing'||world.player.hp<=0))return;renderer.setADS(value);$('scope-touch').classList.toggle('active',value);$('scope-touch').setAttribute('aria-pressed',String(value));}
 function formatTime(t){return`${String(Math.floor(t/60)).padStart(2,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`;}

 function updateScoreboard(){
  const district=world.district,training=world.mode==='practice';
  $('sb-map').textContent=mapNameOf(district);
  $('sb-rule').textContent=training?'靶场演练 · 自由试炮':district?`6 对 6 · ${pointNameOf(district)}占领 ${district.limit} 秒`:`6 对 6 · 先击毁 ${world.killLimit} 辆`;
  const score=district?district.seconds:world.teamKills;
  $('sb-blue').textContent=String(score[0]).padStart(2,'0');
  $('sb-red').textContent=String(score[1]).padStart(2,'0');
  $('sb-clock').textContent=formatTime(world.time);
  const buildTeam=team=>{
   let entries=world.roster.filter(r=>r.team===team);
   if(!entries.length){
    const list=team===0?[world.player,...world.allies]:world.enemies;
    entries=list.map((t,idx)=>({team,slot:t.slot>=0?t.slot:idx,tank:t,chassis:chassisOf(t),heavy:t.heavy,ifv:!!t.ifv,scout:!!t.scout,kills:t.isPlayer?world.kills:0,deaths:t.isPlayer?world.deaths:0,timer:0}));
   }
   return entries.map((r,idx)=>{
    const isPlayer=r.team===0&&r.slot===0||!!r.tank?.isPlayer;
    const ch=r.chassis||(r.tank?chassisOf(r.tank):r.heavy?'heavy':r.ifv?'ifv':r.scout?'scout':'light');
    const info=CHASSIS_INFO[ch]||CHASSIS_INFO.light;
    const alive=!!(r.tank&&r.tank.hp>0);
    const defaultName=isPlayer?'你 · 指挥官':`${team===0?'蓝方':'红方'} ${idx+1}号车`;
    const name=r.name?(isPlayer&&!r.name.includes('你')?`你 · ${r.name}`:r.name):defaultName;
    const status=alive?'作战中':r.timer>.5?`复活中 ${Math.ceil(r.timer)}s`:'复活中';
    const kills=r.kills??(isPlayer?world.kills:0);
    const deaths=r.deaths??(isPlayer?world.deaths:0);
    return `<div class="sb-row${isPlayer?' is-player':''}${alive?'':' is-down'}"><span class="sb-name">${name}</span><span class="sb-class sb-class-${ch}">${info.tag}</span><span class="sb-status">${status}</span><span class="sb-kd">${kills} / ${deaths}</span></div>`;
   }).join('');
  };
  $('sb-blue-rows').innerHTML=buildTeam(0);
  $('sb-red-rows').innerHTML=buildTeam(1);
 }

 function updateLoadout(p,training) {
  const active=world.state==='playing'&&p.hp>0;
  const ch=chassisOf(p),info=CHASSIS_INFO[ch]||CHASSIS_INFO.light;
  $('tank-badge').textContent=info.badge;
  const maxHp=Math.max(1,Math.round(p.maxHp||100));
  const curHp=p.hp<=0?0:Math.min(maxHp,Math.ceil(p.hp));
  const hpPct=curHp/maxHp*100;
  $('hp-text').innerHTML=`${curHp}<small>/${maxHp}</small>`;
  $('hp-fill').style.width=hpPct+'%';
  const resting=world.time-p.lastDamageAt;
  const regenerating=p.hp>0&&p.hp<p.maxHp&&resting>=COMBAT.regenDelay;
  const healing=p.repairLeft>0||regenerating;
  const trackDamaged=(p.trackDamageLeft||0)>0&&p.hp>0&&p.repairLeft<=0;
  $('hp-fill').style.background=healing?'#8de6ac':hpPct<30?'#f09a72':'#dce2b3';
  const armor=$('armor-label');
  armor.dataset.healing=String(healing&&!trackDamaged);
  armor.dataset.damaged=String(trackDamaged);
  if (p.hp<=0) armor.textContent='装甲失效';
  else if (p.repairLeft>0) armor.textContent='自动修理中';
  else if (trackDamaged) armor.textContent=p.wheeled?'轮组受损 · 机动下降':'履带受损 · 机动下降';
  else if (regenerating) armor.textContent='装甲恢复中';
  else if (p.hp<p.maxHp) armor.textContent='恢复倒计时 '+Math.ceil(COMBAT.regenDelay-resting)+' s';
  else armor.textContent='装甲完整';
  for (const slot of [1,2]) {
   const button=$('weapon-'+slot);
   if (!button) continue;
   const wSpec=weaponSpecOf(p,slot);
   button.setAttribute('aria-pressed',String(p.weapon===slot));
   button.disabled=!active;
   button.dataset.ammo=wSpec.ammo;
   button.title=weaponTooltip(wSpec);
   const label=$('weapon-'+slot+'-label');
   if (label) label.textContent=wSpec.name;
  }
  const spec=weaponSpecOf(p);
  $('weapon-panel').dataset.ammo=spec.ammo;
  $('weapon-name').textContent=spec.name;
  let status='准备就绪';
  if (spec.ammo==='auto') {
   const autoMax=p.autoMaxAmmo||spec.mag||16;
   const autoAmmo=p.autoAmmo??autoMax;
   const autoRel=p.autoReloadLeft||0;
   const autoRelTotal=spec.reload||COMBAT.autoReload||1.8;
   const progress=autoRel>0?clamp(1-autoRel/autoRelTotal,0,1):clamp(autoAmmo/Math.max(1,autoMax),0,1);
   $('reload-ring').style.setProperty('--progress',progress*100+'%');
   if (autoRel>.03) status='换弹 '+autoRel.toFixed(1)+' s';
   else if (renderer.gunAim?.blocked) status='炮口受阻';
   else if (renderer.gunAim?.hit?.tank?.team===p.team) status='友军在炮线内';
   else status=`弹链 ${autoAmmo} / ${autoMax}`;
  } else {
   $('reload-ring').style.setProperty('--progress',clamp(1-p.cd/(p.reloadTotal||spec.reload||COMBAT.mainReload),0,1)*100+'%');
   const neededLock=spec.lockTime||p.lockDuration||COMBAT.lockTime;
   if (p.cd>.03) status='装填 '+p.cd.toFixed(1)+' s';
   else if ((p.aimError||0)>.037) status='炮塔转向中';
   else if (renderer.gunAim?.blocked) status='炮口受阻';
   else if (renderer.gunAim?.hit?.tank?.team===p.team) status='友军在炮线内';
   else if (spec.ammo==='atgm') {
    if (p.lockTime>=neededLock) status='已锁定 · 可开火';
    else if (p.lockId) status='锁定中 '+Math.floor(100*p.lockTime/neededLock)+'%';
    else {
     const aim=renderer.aimPoint;
     status=aim&&world.smokes.length&&world.smokeBetween(aim.eye||renderer.camera,aim)?'烟幕干扰':'保持瞄准敌车';
    }
   }
  }
  $('reload-text').textContent=status;
  const cooldown=seconds=>'冷却 '+Math.ceil(seconds)+' s';
  $('smoke-count').textContent=p.smokeCd>0?cooldown(p.smokeCd):training?'∞':p.smoke+' 枚';
  $('smoke').disabled=!active||p.smoke<=0||p.smokeCd>0;
  const repair=$('field-repair'),defense=$('active-defense');
  repair.disabled=!active||(p.hp>=p.maxHp&&!(p.trackDamageLeft>0))||p.repairCd>0;
  repair.dataset.running=String(p.repairLeft>0);
  $('repair-state').textContent=p.repairLeft>0?'修理 '+Math.ceil(p.repairLeft)+' s':p.repairCd>0?cooldown(p.repairCd):(p.hp>=p.maxHp&&!(p.trackDamageLeft>0))?'满装甲':'就绪';
  defense.disabled=!active||p.defenseCd>0;
  defense.dataset.phase=defensePhase(p.defenseLeft);
  $('defense-state').textContent=p.defenseLeft>0?'剩 '+Math.ceil(p.defenseLeft)+' s':p.defenseCd>0?cooldown(p.defenseCd):'就绪';
  const warning=$('lock-warning'), threat=active?world.threatFor(p):'';
  if (warning.dataset.level!==threat) {
   warning.dataset.level=threat;warning.hidden=!threat;
   warning.textContent=threat==='incoming'?'锁定弹来袭 · 烟幕或主动防御':threat?'敌方正在锁定你 · 可施放烟幕':'';
  }
 }
 function updateHUD(){
  const p=world.player,training=world.mode==='practice',district=world.district;
  const mapName=mapNameOf(district),pointName=pointNameOf(district);
  updateLoadout(p,training);
  $('speed').textContent=String(Math.round(Math.abs(p.speed)*.36)).padStart(2,'0');
  $('gear').textContent=p.speed< -3?'R':p.speed>3?'D':'N';
  const surf=p.surface||'ground',surfEl=$('surface-badge'),surfLabel=p.hp>0?SURFACE_LABELS[surf]:'';
  if(surfEl){
   surfEl.hidden=!surfLabel;
   if(surfLabel){surfEl.textContent=surfLabel;surfEl.dataset.surface=surf;}
  }
  $('operation').textContent=mapName;
  $('roam-label').textContent=training?'练习模式':'6 对 6';
  $('enemy-count').textContent=training?`${world.enemies.length} 辆靶车`:`我方 ${world.allies.length+(p.hp>0?1:0)} / 敌方 ${world.enemies.length}`;
  const score=district?district.seconds:world.teamKills;
  $('score-hud').hidden=training;
  $('blue-score').textContent=String(score[0]).padStart(2,'0');$('red-score').textContent=String(score[1]).padStart(2,'0');
  $('score-target').textContent=district?`${pointName}占领 ${district.limit} 秒获胜 · ${formatTime(Math.max(0,Math.ceil(district.duration-world.time)))}`:`先击毁 ${world.killLimit} 辆获胜`;
  const status=$('point-status');
  status.hidden=!district;
  $('combat-ui').dataset.district=String(!!district);
  if(district){
   const [blue,red]=district.inside;
   const control=district.leader===null?(blue?'双方争夺':`前往${pointName}`):district.leader===0?'我方占领':'敌方占领';
   status.textContent=blue||red?`${control}  ${blue} 比 ${red}`:control;
   status.dataset.team=district.leader===null?'neutral':String(district.leader);
  }
  const reply=$('practice-reply');
  reply.hidden=!training||!p.hp||world.state!=='playing';
  reply.setAttribute('aria-pressed',String(world.practiceFire));
  reply.textContent=(pointer.touch?'':'T · ')+(world.practiceFire?'停止还击':'开启还击');
  const down=p.hp<=0&&world.state==='playing';
  $('respawn-wait').hidden=!down;
  if(down){
   if(training){
    const timer=world.practiceRespawnTimer||world.respawns?.find(r=>r.player)?.timer||0;
    $('respawn-title').textContent='靶场重置';
    $('respawn-seconds').textContent=timer>.3?`${Math.ceil(timer)} 秒后重置战车`:'正在重置战车';
    $('respawn-sub').textContent='自由试炮演练 · 满装甲快速重返';
   }else{
    const timer=world.roster.find(r=>r.tank===p)?.timer||0;
    $('respawn-title').textContent='装甲失效';
    $('respawn-seconds').textContent=timer>.6?`${Math.ceil(timer)} 秒后重返战场`:'正在寻找安全复活点';
    $('respawn-sub').textContent='队友仍在作战 · 比分继续累计';
   }
  }
  $('map-seed').textContent=district?mapName:`地图 ${world.seed.toString(16).toUpperCase()} · ${biomeTagOf()}`;
  syncBiomeTheme();
  $('game-clock').textContent=formatTime(world.time);
  $('kills').textContent=`击毁 ${String(world.kills).padStart(2,'0')}`;
  $('distance').textContent=`行进 ${Math.round(world.distance*.1)} m`;
  $('driving-hint').hidden=pointer.touch||world.time>20;
  $('touch-controls').hidden=!pointer.touch||world.state!=='playing';
  $('pointer-hint').hidden=pointer.locked||pointer.touch||world.state!=='playing'||p.hp<=0;
  $('combat-ui').classList.toggle('scoped',renderer.ads>.5);
  $('field').classList.toggle('playing',world.state==='playing');
  $('performance').textContent=`${fps} FPS · 本地运行 · ${world.chunks.size} 个已加载区域`;
  if(scoreboardOpen)updateScoreboard();
  renderer.drawRadar();
 }
 function handle(e){
  renderer.event(e);audio.event(e);
  if(e.type==='reset'){syncBiomeTheme();noticeUntil=reportUntil=0;clearFeed();$('notice').classList.remove('show');$('field-report').classList.remove('show');}
  if(e.type==='deployment'){
   if(world.district)notice(`进入${pointNameOf(world.district)} · 圈内人数占优时得分`,3.4);
   else{
    $('report-tag').textContent=e.practice?'自由试炮':`阵营交锋 · ${biomeTagOf()}`;
    $('report-text').textContent=e.practice?'T 开启靶车还击':`先击毁 ${world.killLimit} 辆获胜`;
    $('field-report').classList.add('show');reportUntil=performance.now()+3400;
   }
  }
  if(e.type==='breachOpen'){
   const name=breachNameOf(world.district);
   notice(e.player?`${name}已打通 · 可穿过去`:`${name}出现新通道`,2.5);
   pushFeed(e.player?`你 轰开了${name}`:e.team===1?`敌方 轰开了${name}`:`我方 轰开了${name}`,e.player?'player-kill':e.team===1?'team-1':'team-0');
  }
  if(e.type==='destroy'&&world.mode!=='practice'){
   const attackerIfv=e.attackerIfv||e.attackerChassis==='ifv';
   const attackerScout=e.attackerScout||e.attackerChassis==='scout';
   const victimIfv=e.ifv||e.chassis==='ifv';
   const victimScout=e.scout||e.chassis==='scout';
   const attacker=e.player?'你':e.attackerTeam===0?(e.attackerHeavy?'我方重坦':attackerIfv?'我方步战车':attackerScout?'我方沙狐':'我方队友'):(e.attackerHeavy?'敌方重坦':attackerIfv?'敌方步战车':attackerScout?'敌方沙狐':'敌方战车');
   const victim=e.victimPlayer?'你':e.team===0?(e.heavy?'我方重坦':victimIfv?'我方步战车':victimScout?'我方沙狐':'我方队友'):(e.heavy?'敌方重坦':victimIfv?'敌方步战车':victimScout?'敌方沙狐':'敌方战车');
   const tags=[];
   if(e.auto||e.ammo==='auto')tags.push('机炮');
   else if(e.he||e.ammo==='he')tags.push('高爆');
   else if(e.weaponId==='tow')tags.push('快锁导弹');
   if(e.zone==='rear')tags.push('背甲暴击');
   pushFeed(`${attacker} 摧毁 ${victim}`,e.player?'player-kill':e.attackerTeam===0?'team-0':'team-1',tags);
  }
  if(e.type==='fuelBlast'){
   const d=Math.hypot((e.x??world.player.x)-world.player.x,(e.y??world.player.y)-world.player.y);
   if(e.player||d<420)notice('油罐发生剧烈殉爆',2.4);
   if(e.player)pushFeed('你 触发 油罐殉爆','player-kill','殉爆');
  }
  if(e.type==='trackHit'){
   if(e.victimPlayer)notice(world.player.wheeled?'轮组受损 · 机动下降（按 R 立即修复）':'履带受损 · 机动下降（按 R 立即修复）',2.2);
   else if(e.player)notice('命中敌方行走机构 · 敌车减速',1.5);
  }
  if(e.type==='repair')notice('维修完成 · 装甲 +35 · 烟幕补给');
  if(e.type==='smoke'&&e.player)notice(e.brokeLock?'敌方已失锁 · 移动避开余弹':'烟幕已展开',2);
  if(e.type==='repairStart'&&e.player)notice('自动修理已启动',1.5);
  if(e.type==='repairInterrupted'&&e.player)notice('受到攻击 · 自动修理中断',2);
  if(e.type==='defenseOn'&&e.player)notice('主动防御已开启 · 持续 6 秒',1.6);
  if(e.type==='intercept'&&e.victimPlayer)notice('主动防御已拦截来弹',1.4);
  if(e.type==='playerDown'){clearInput();$('pointer-hint').hidden=true;const drill=e.practice||world.mode==='practice';notice(drill?'战车损毁 · 即将重置靶场战车':'战车损毁 · 队友仍在作战',drill?2:3);}
  if(e.type==='playerRespawn'){clearInput();notice(world.district?`返回${pointNameOf(world.district)} · 短暂护盾已生效`:'重新出击 · 短暂护盾已生效',2);}
  if(e.type==='practiceRespawn'){clearInput();notice('靶场演练 · 已重置战车',2.4);}
  if(e.type==='end'){clearInput();releasePointer();showMenu(true);}
 }
 function queueShot() {
  const p=world.player,spec=weaponSpecOf(p);
  if(spec.ammo==='auto'){
   if(!(p.autoReloadLeft>0)&&(p.autoCd||0)<.13)pointer.queued=world.time+.24;
  }else if(p.cd<.13){
   pointer.queued=world.time+.67;
  }
 }
 function input(){
  const throttle=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-drive.y;
  const steer=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+drive.x;
  const viewSettled=Math.abs(angleDelta(renderer.camera.yaw,renderer.lookYaw))<.11&&Math.abs(renderer.camera.pitch-renderer.lookPitch)<.13;
  const activeSpec=weaponSpecOf(world.player);
  const firing=pointer.fire||pointer.queued>world.time||keys.has('Space')||(aimStick.active&&activeSpec.ammo!=='atgm');
  return {throttle,steer,aim:renderer.aimPoint||renderer.getAimPoint(),fire:viewSettled&&firing};
 }
 function updateIntroRule(){
  const battle=selectedBattle(),ch=selectedChassis(),info=CHASSIS_INFO[ch]||CHASSIS_INFO.light;
  const brief=MAP_BRIEFS[battle]||MAP_BRIEFS.district;
  const wildB=selectedWildBiome();
  const briefMood=battle==='campaign'?(wildB==='snow'?'blizzard':wildB==='woodland'?'morning':'desert'):brief.mood;
  $('map-brief').dataset.mood=briefMood;
  $('map-mood').textContent=brief.badge;
  $('map-tagline').textContent=brief.tagline;
  $('kill-options').hidden=battle!=='campaign';
  $('chassis-stats').dataset.chassis=ch;
  $('chassis-role').textContent=info.role;
  $('chassis-summary').textContent=info.summary;
  $('stat-armor').style.width=info.armor+'%';
  $('stat-gun').style.width=info.gun+'%';
  $('stat-mob').style.width=info.mob+'%';
  if(battle==='campaign'){
   $('match-rule').textContent=`6 对 6 · 每局生成新荒野地图 · ${BIOME_FULL[wildB]||'随机地貌'}`;
  }else{
   const key=AUTHORED_MODES[battle]||'town';
   const meta=IronSands.District?.MAPS?.[key];
   const pt=meta?.pointName||MAP_FALLBACK[key]?.point||'镇口';
   $('match-rule').textContent=`6 对 6 · 累计占领${pt} 45 秒获胜`;
  }
 }
 function togglePracticeReply(){
  if(world.mode!=='practice'||world.state!=='playing'||world.player.hp<=0)return;
  world.practiceFire=!world.practiceFire;
  if(!world.practiceFire)for(const tank of world.enemies){world.advanceLock(tank,null,0);tank.windup=0;}
  notice(world.practiceFire?'一辆靶车开始还击 · 试用烟幕 Q 或防御 E':'靶车停止还击',2);
  updateHUD();$('game').focus({preventScroll:true});
 }
 function look(dx,dy){const scale=sensitivity*(renderer.adsTarget?.42:1);renderer.lookYaw+=dx*scale;renderer.lookPitch=clamp(renderer.lookPitch-dy*scale*.72,-.6,.3);}
 $('battle-modes').addEventListener('change',()=>{
  updateIntroRule();
  if(world.state==='intro')previewIntro();
 });
 $('chassis-modes').addEventListener('change',()=>{
  updateIntroRule();
  if(world.state==='intro')previewIntro();
 });
 $('wild-biome').addEventListener('change',()=>{
  updateIntroRule();
  if(world.state==='intro')previewIntro();
 });
 $('practice-reply').addEventListener('click',togglePracticeReply);
 $('start').addEventListener('click',()=>start(selectedBattle()));
 $('practice').addEventListener('click',()=>start('practice'));
 $('pause').addEventListener('click',pauseGame);
 $('modal-action').addEventListener('click',()=>{if(inResultGrace())return;world.state==='paused'?resume():start();});
 $('restart').addEventListener('click',()=>{if(inResultGrace())return;start();});
 $('home').addEventListener('click',()=>{if(inResultGrace())return;home();});
 $('sound').addEventListener('click',()=>audio.toggle());
 $('shake').addEventListener('click',()=>{renderer.shakeEnabled=!renderer.shakeEnabled;$('shake').classList.toggle('on',renderer.shakeEnabled);$('shake').setAttribute('aria-checked',String(renderer.shakeEnabled));store.set('shake',renderer.shakeEnabled?'on':'off');});
 $('render-quality').addEventListener('change',e=>{
  renderer.setQuality(e.target.value);
  store.set('render-quality',renderer.quality);
 });
 $('sensitivity').addEventListener('input',e=>{sensitivity=Number(e.target.value)*.00003;store.set('sensitivity',e.target.value);});
 $('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('field').requestFullscreen();}catch{notice('当前浏览器未能进入全屏');}});
 const actions={
  Digit1:()=>world.selectWeapon(1), Digit2:()=>world.selectWeapon(2),
  KeyQ:()=>world.useSmoke(), KeyR:()=>world.useRepair(), KeyE:()=>world.useDefense()
 };
 function activate(code) {
  if(code==='Digit1'||code==='Digit2')pointer.queued=0;
  if (actions[code]()) {updateHUD();$('game').focus({preventScroll:true});}
 }
 for (const [id,code] of Object.entries({'weapon-1':'Digit1','weapon-2':'Digit2',smoke:'KeyQ','field-repair':'KeyR','active-defense':'KeyE'})) {
  $(id).addEventListener('click',()=>activate(code));
 }
 $('scope-touch').addEventListener('click',()=>scope(!renderer.adsTarget));
 const fireButton=$('fire-touch');
 fireButton.addEventListener('pointerdown',e=>{
  if (world.state!=='playing'||world.player.hp<=0) return;
  e.preventDefault();pointer.touch=true;fireButton.setPointerCapture(e.pointerId);
  audio.unlock();pointer.fire=true;queueShot();
 });
 for (const type of ['pointerup','pointercancel','lostpointercapture']) fireButton.addEventListener(type,()=>{pointer.fire=false;});
 document.addEventListener('keydown',e=>{
  if(e.code==='Space')spaceHeld=true;
  if(e.ctrlKey||e.altKey||e.metaKey||['INPUT','SELECT'].includes(e.target.tagName))return;
  if(e.code==='Tab'){
   if(!$('modal').hidden){
    const elements=[...$('modal').querySelectorAll('button:not(:disabled),input,select')].filter(el=>el.offsetParent!==null);
    e.preventDefault();
    if(elements.length){
     const index=elements.indexOf(document.activeElement);
     elements[(index+(e.shiftKey?-1:1)+elements.length)%elements.length].focus();
    }
    return;
   }
   if(world.state==='playing'){
    e.preventDefault();
    if(!scoreboardOpen)setScoreboard(true);
    return;
   }
  }
  if(!$('modal').hidden&&inResultGrace()&&['Space','Enter'].includes(e.code)){e.preventDefault();return;}
  if(e.code==='Escape'){e.preventDefault();if(world.state==='playing')pauseGame();else if(world.state==='paused')resume();return;}
  if(e.target.tagName==='BUTTON'&&['Space','Enter'].includes(e.code))return;
  if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyF','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(e.repeat)return;
  const actionCode=e.code==='Numpad1'?'Digit1':e.code==='Numpad2'?'Digit2':e.code;
  if (actions[actionCode]&&world.state==='playing') {e.preventDefault();activate(actionCode);}
  if(e.code==='Space'&&world.state==='playing')queueShot();
  if(e.code==='KeyT')togglePracticeReply();
  if(e.code==='KeyM')audio.toggle();
  if(e.code==='KeyF'){renderer.lookYaw=world.player.angle;renderer.lookPitch=renderer.adsTarget?-.02:-.145;}
 });
 document.addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='Tab'&&scoreboardOpen)setScoreboard(false);
  if(e.code==='Space'){
   spaceHeld=false;
   if(modalIsResult&&!$('modal').hidden&&!inResultGrace()&&document.activeElement===$('modal').querySelector('.menu-card')){
    $('modal-action').focus({preventScroll:true});
   }
  }
 });
 document.addEventListener('pointerlockchange',()=>{pointer.locked=document.pointerLockElement===$('game');pointer.lastX=pointer.lastY=null;if(!pointer.locked&&world.state==='playing')pauseGame();updateHUD();});
 document.addEventListener('mousemove',e=>{if(world.state!=='playing'||pointer.touch)return;if(pointer.locked)look(e.movementX,e.movementY);else if($('field').contains(e.target)&&!e.target?.closest?.('button,input,select,#modal,#intro')){if(pointer.lastX!==null)look(clamp(e.clientX-pointer.lastX,-70,70),clamp(e.clientY-pointer.lastY,-70,70));pointer.lastX=e.clientX;pointer.lastY=e.clientY;}});
 $('field').addEventListener('mousedown',e=>{
  if(world.state!=='playing')return;
  if(e.target?.closest?.('#modal,#intro'))return;
  if(e.button===2){
   e.preventDefault();pointer.touch=false;audio.unlock();$('game').focus({preventScroll:true});
   scope(true);
   return;
  }
  if(e.target?.closest?.('button,input,select,#touch-controls'))return;
  e.preventDefault();pointer.touch=false;audio.unlock();$('game').focus({preventScroll:true});lockPointer();
  if(e.button===0){pointer.fire=true;queueShot();}
 });
 window.addEventListener('mouseup',e=>{if(e.button===0)pointer.fire=false;if(e.button===2)scope(false);});
 $('field').addEventListener('contextmenu',e=>{if(world.state==='playing')e.preventDefault();});
 $('game').addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){pointer.touch=true;updateHUD();}});window.addEventListener('pointercancel',clearInput);
 function joystick(id,output,aim){const el=$(id),knob=el.querySelector('i');let active=null;const move=e=>{if(e.pointerId!==active)return;const r=el.getBoundingClientRect(),max=r.width*.3,dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,d=Math.hypot(dx,dy),f=d>max?max/d:1;output.x=dx*f/max;output.y=dy*f/max;if(aim)output.active=d>10;knob.style.transform=`translate(${dx*f}px,${dy*f}px)`;};el.addEventListener('pointerdown',e=>{if(active!==null)return;active=e.pointerId;pointer.touch=true;el.setPointerCapture(active);audio.unlock();move(e);});el.addEventListener('pointermove',move);const end=e=>{if(active!==e.pointerId)return;active=null;output.x=output.y=0;if(aim)output.active=false;knob.style.transform='';};for(const type of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,end);}
 joystick('move-stick',drive,false);joystick('aim-stick',aimStick,true);
 window.addEventListener('blur',()=>{spaceHeld=false;if(world.state==='playing')pauseGame();else clearInput();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&world.state==='playing')pauseGame();});
 new ResizeObserver(()=>renderer.resize()).observe($('field'));
 function frame(now){
  const raw=Math.min(.5,(now-last)/1000),dt=Math.min(raw,.06);last=now;
  if(world.state==='playing'){
   if(pointer.touch){const scale=renderer.adsTarget?.45:1;renderer.lookYaw+=aimStick.x*dt*1.4*scale;renderer.lookPitch=clamp(renderer.lookPitch-aimStick.y*dt*.8*scale,-.6,.3);}
   if(renderer.hitStop<=0){accumulator+=dt;let ticks=0;while(accumulator>=1/60&&ticks++<5){const shots=world.shots;world.step(1/60,input());if(world.shots!==shots)pointer.queued=0;accumulator-=1/60;}}
  }else accumulator=0;
  for(const e of world.events.splice(0))handle(e);
  renderer.draw(world.state==='paused'?0:dt);
  audio.update(dt);
  hudTime+=dt;if(hudTime>.12){updateHUD();hudTime=0;}
  if(feed.length&&now>feed[0].until){while(feed.length&&now>feed[0].until)feed.shift();renderFeed();}
  if(now>noticeUntil)$('notice').classList.remove('show');
  if(now>reportUntil)$('field-report').classList.remove('show');
  fpsTime+=raw;fpsFrames++;if(fpsTime>=1){fps=Math.round(fpsFrames/fpsTime);fpsTime=fpsFrames=0;}
  requestAnimationFrame(frame);
 }
 renderer.setQuality(store.get('render-quality'));
 $('render-quality').value=renderer.quality;
 updateSound();if(store.get('shake')==='off')renderer.shakeEnabled=false;$('shake').classList.toggle('on',renderer.shakeEnabled);$('shake').setAttribute('aria-checked',String(renderer.shakeEnabled));
 if(store.get('sensitivity')){$('sensitivity').value=store.get('sensitivity');sensitivity=Number($('sensitivity').value)*.00003;}
 updateIntroRule();syncBiomeTheme();updateHUD();requestAnimationFrame(frame);
 if(new URLSearchParams(location.search).has('test'))window.__IRON_SANDS__={world,renderer,audio,start,home,pause:pauseGame,resume,scope,get modalOpenedAt(){return modalOpenedAt;},lookAt(x,y,z){renderer.lookAtPoint({x,y,z});},snapshot:()=>{const p=world.player,ch=chassisOf(p),spec=weaponSpecOf(p),wList=[...(p.weapons||CLASS_WEAPONS_FALLBACK[ch]||CLASS_WEAPONS_FALLBACK.light)],surf=p.surface||'ground',m=moodOf();return {state:world.state,seed:world.seed,teamKills:[...world.teamKills],killLimit:world.killLimit,winner:world.winner,craters:world.craters.length,allies:world.allies.map(t=>({id:t.id,x:t.x,y:t.y,hp:t.hp,maxHp:t.maxHp,heavy:t.heavy,ifv:!!t.ifv,wheeled:!!t.wheeled,scout:!!t.scout,chassis:chassisOf(t)})),renderSize:[renderer.width,renderer.height],kills:world.kills,hp:p.hp,maxHp:p.maxHp,ifv:!!p.ifv,wheeled:!!p.wheeled,weapons:wList,activeAmmo:spec.ammo,mood:m,surface:surf,player:{x:p.x,y:p.y,z:p.z,hp:p.hp,maxHp:p.maxHp,heavy:p.heavy,ifv:!!p.ifv,wheeled:!!p.wheeled,scout:!!p.scout,chassis:ch,weapon:p.weapon,weapons:wList,activeAmmo:spec.ammo,surface:surf,autoAmmo:p.autoAmmo??0,autoMaxAmmo:p.autoMaxAmmo??0,autoReloadLeft:p.autoReloadLeft??0,trackDamageLeft:p.trackDamageLeft||0,angle:p.angle,smoke:p.smoke,trackLeft:p.trackLeft,trackRight:p.trackRight},enemies:world.enemies.map(t=>({id:t.id,x:t.x,y:t.y,z:t.z,hp:t.hp,maxHp:t.maxHp,slot:t.slot,heavy:t.heavy,ifv:!!t.ifv,wheeled:!!t.wheeled,scout:!!t.scout,chassis:chassisOf(t)})),camera:{...renderer.camera,ads:renderer.ads},time:world.time,shots:world.shots,hits:world.hits,distance:world.distance,chunks:world.chunks.size,terrainTiles:renderer.tiles.size,particles:renderer.particles.length,muzzles:renderer.muzzles.length,fps,locked:pointer.locked,feedCount:feed.length,chassis:ch,weapon:p.weapon,districtMap:world.district?(world.district.mapId||'town'):null,biome:world.biome||'desert'};}};
})();
