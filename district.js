/* Authored tactical maps with distinct topography, surfaces, landmarks and control rules. */
(function(root){
 'use strict';
 const {clamp,CHUNK}=root.IronSands;
 const SEED=19787;
 const CANYON_SEED=24813;
 const SNOW_SEED=31415;
 const WOODLAND_SEED=42197;
 const LIMIT=45, ROUND=300;
 const BREACH='district-wall';
 const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const metric=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

 // --- Map 1: 水塔街区 (town, desert afternoon) — 100% preserved for legacy compatibility ---
 const TOWN_PLAZA=Object.freeze({x:0,y:0,radius:238,name:'镇口'});
 const NORTH=-304, INNER_NORTH=-226, SOUTH=244, OUTER_SOUTH=328;
 const TOWN_LANES=[-49,NORTH,INNER_NORTH,SOUTH,51,OUTER_SOUTH];
 const TOWN_POSTS=[[104,-47],[62,-204],[163,-136],[92,151],[112,52],[189,118]];
 const TOWN_INITIAL=[[-490,TOWN_LANES[0]],[-510,TOWN_LANES[1]],[-488,TOWN_LANES[2]],[-510,TOWN_LANES[3]],[-501,TOWN_LANES[4]],[-538,TOWN_LANES[5]]];
 const townSites=[
  {id:'tower',kind:'waterTower',x:-8,y:-420,w:82,h:78,height:144,maxHp:240,variant:1},
  {id:BREACH,kind:'breachWall',x:0,y:SOUTH,w:16,h:150,height:48,maxHp:65,variant:0},
  {id:'south-inner',kind:'ruin',x:0,y:139,w:88,h:68,height:68,maxHp:170,variant:2},
  {id:'south-outer',kind:'shed',x:0,y:369,w:100,h:100,height:48,maxHp:70,variant:0}
 ];
 for(const side of [-1,1]){
  const add=(id,kind,x,y,w,h,height,maxHp,variant)=>townSites.push({id:id+(side<0?'-west':'-east'),kind,x:side*x,y,w,h,height,maxHp,variant});
  add('corner','garage',274,-146,132,84,64,220,1);
  add('market','house',282,139,136,86,76,180,0);
  add('yard','house',140,-420,112,84,64,180,1);
  add('outer','shed',348,-421,112,76,48,65,1);
  add('south-yard','house',254,414,126,88,76,180,2);
  add('south-block','stone',127,372,16,72,30,90,0);
  add('median','stone',174,0,48,22,26,90,1);
  add('plaza-steel','steel',138,-98,40,12,34,260,0);
  add('square-cover','stone',143,95,26,20,32,90,0);
  add('lower-turn','stone',319,203,48,12,28,90,0);
  add('south-entry','house',422,420,88,76,64,180,1);
  add('depot','shed',557,143,110,54,44,65,0);
  add('rear-screen','house',626,-132,110,80,80,180,2);
  add('rocks','rock',462,-448,100,70,58,130,2);
 }
 const townMarkers=[
  {x:0,y:0,name:'镇口',kind:'point'},
  {x:-8,y:-420,name:'水塔院'},
  {x:0,y:SOUTH,name:'断墙巷',kind:'breach'}
 ];

 // --- Map 2: 赤峡油站 (canyon, sunset) — +36u Refinery Mesa, -18u Sunken Gullies, Pipe Arches & Chain-Reaction Oil Tanks ---
 const CANYON_PLAZA=Object.freeze({x:0,y:0,radius:238,name:'油站高地'});
 const CANYON_BREACH_Y=-268;
 const CANYON_LANES=[-28,262,-180,CANYON_BREACH_Y,32,308];
 const CANYON_POSTS=[[212,-12],[208,270],[226,-262],[152,-256],[212,12],[236,294]];
 const CANYON_INITIAL=[[-496,-34],[-476,264],[-468,-178],[-536,-268],[-492,62],[-542,324]];
 const canyonSites=[
  {id:'tower',kind:'waterTower',x:0,y:-454,w:82,h:78,height:144,maxHp:240,variant:1},
  {id:'north-outer',kind:'rock',x:0,y:-378,w:108,h:56,height:68,maxHp:150,variant:2},
  {id:BREACH,kind:'breachWall',x:0,y:CANYON_BREACH_Y,w:16,h:144,height:48,maxHp:65,variant:0},
  {id:'north-inner',kind:'rock',x:0,y:-164,w:88,h:64,height:60,maxHp:145,variant:0},
  {id:'center-depot',kind:'fuelDepot',x:0,y:4,w:80,h:52,height:60,maxHp:105,explosive:true,variant:0},
  {id:'south-silo',kind:'fuelDepot',x:0,y:178,w:84,h:56,height:62,maxHp:105,explosive:true,variant:2},
  {id:'south-mesa',kind:'rock',x:0,y:410,w:124,h:76,height:72,maxHp:160,variant:1}
 ];
 for(const side of [-1,1]){
  const add=(id,kind,x,y,w,h,height,maxHp,variant,extra={})=>canyonSites.push({id:id+(side<0?'-west':'-east'),kind,x:side*x,y,w,h,height,maxHp,variant,...extra});
  // Drive-under overhead refinery pipeline arches spanning the west & east mesa approaches!
  add('pipe-arch','pipeArch',258,0,36,168,112,320,0);
  // Chain-reaction explosive oil tanks flanking center-depot & south-silo (83-85u spacing < 115u chain radius!)
  add('oil-tank','oilTank',68,-44,44,44,66,85,side<0?0:1,{explosive:true});
  add('oil-south','oilTank',66,126,44,44,62,85,side<0?1:0,{explosive:true});
  add('plaza-steel','steel',164,-120,44,12,36,260,0);
  add('depot-steel','steel',170,102,12,44,36,260,1);
  add('canyon-garage','garage',304,-146,108,72,64,220,1);
  add('flank-depot','fuelDepot',356,156,100,64,58,100,1,{explosive:true});
  add('north-rock','rock',188,-408,108,72,68,145,0);
  add('north-bunker','fuelDepot',366,-398,92,64,54,95,2,{explosive:true});
  add('ridge-crag','rock',534,-416,112,72,72,150,2);
  add('south-cover','stone',144,334,44,16,30,95,0);
  add('south-rock','rock',286,428,112,72,68,145,1);
  add('south-shed','shed',460,420,92,64,46,65,0);
  add('rear-fuel','fuelDepot',604,116,96,64,56,100,2,{explosive:true});
  add('rear-house','house',632,-134,104,76,74,180,0);
 }
 const canyonMarkers=[
  {x:0,y:0,name:'油站高地',kind:'point'},
  {x:0,y:-454,name:'储水塔'},
  {x:0,y:CANYON_BREACH_Y,name:'北峡断墙',kind:'breach'}
 ];

 // --- Map 3: 雪岭哨站 (snow, blizzard) — Wide Open Frozen Lake (South) + North-Shifted Radar Fortress & Giant Radome ---
 const SNOW_PLAZA=Object.freeze({x:0,y:-105,radius:230,name:'雪岭中继站'});
 const SNOW_BREACH_Y=-234;
 const SNOW_LANES=[-48,162,-124,SNOW_BREACH_Y,26,284];
 const SNOW_POSTS=[[104,-44],[106,86],[232,-198],[142,-234],[104,18],[164,114]];
 const SNOW_INITIAL=[[-504,-48],[-524,158],[-496,-142],[-538,-236],[-492,54],[-544,296]];
 function inSnowLake(x,y){
  const dx=x/455,dy=(y-235)/195;
  return dx*dx+dy*dy<=1;
 }
 const snowSites=[
  {id:'radome-main',kind:'radome',x:0,y:-356,w:116,h:116,height:148,maxHp:280,variant:0},
  {id:BREACH,kind:'breachWall',x:0,y:SNOW_BREACH_Y,w:16,h:120,height:48,maxHp:65,variant:0},
  {id:'relay-bunker',kind:'bunker',x:0,y:-148,w:84,h:48,height:44,maxHp:230,variant:0},
  {id:'glacier-south-mid',kind:'glacier',x:0,y:468,w:116,h:72,height:104,maxHp:175,variant:1}
 ];
 for(const side of [-1,1]){
  const add=(id,kind,x,y,w,h,height,maxHp,variant)=>snowSites.push({id:id+(side<0?'-west':'-east'),kind,x:side*x,y,w,h,height,maxHp,variant});
  add('bunker-ridge','bunker',222,-302,88,52,44,230,1);
  add('bunker-flank','bunker',348,-102,88,52,44,230,0);
  add('plaza-steel','steel',148,-104,48,12,36,260,0);
  add('lake-steel','steel',184,18,48,12,36,260,1);
  add('north-garage','garage',352,-332,116,72,64,220,1);
  add('glacier-north','glacier',176,-426,96,68,98,165,0);
  add('glacier-outer','glacier',526,-404,108,72,102,170,2);
  add('glacier-cape','glacier',508,224,84,68,92,160,1);
  add('glacier-shore','glacier',248,462,96,68,96,165,0);
  add('south-cabin','shed',452,438,92,64,48,65,0);
  add('rear-bunker','house',622,-136,108,76,76,185,2);
  add('rear-depot','house',608,84,104,72,72,180,0);
 }
 // Secondary alpine weather tower on east ridge flank
 snowSites.push({id:'tower',kind:'waterTower',x:292,y:-444,w:82,h:78,height:144,maxHp:240,variant:1});
 const snowMarkers=[
  {x:0,y:-105,name:'雪岭中继站',kind:'point'},
  {x:0,y:-356,name:'雷达穹顶'},
  {x:0,y:SNOW_BREACH_Y,name:'冰壁暗道',kind:'breach'}
 ];

 // --- Map 4: 林谷要塞 (woodland, morning) — Winding River Gorge, Stone & Timber Bridges, Castle Keep & Windmills ---
 const WOOD_PLAZA=Object.freeze({x:0,y:0,radius:235,name:'林谷石桥'});
 const WOOD_BREACH_X=168, WOOD_BREACH_Y=244;
 const WOOD_LANES=[-24,238,-244,WOOD_BREACH_Y,26,336];
 const WOOD_POSTS=[[104,-26],[104,240],[246,-246],[96,244],[104,26],[352,286]];
 const WOOD_INITIAL=[[-504,-36],[-476,198],[-496,-244],[-524,266],[-488,52],[-536,338]];
 const riverX=y=>42*Math.sin(y/190);
 function onMainBridge(x,y){return Math.abs(x)<=118&&Math.abs(y)<=86;}
 function onNorthBridge(x,y){return Math.abs(x-riverX(-245))<=105&&y>=-290&&y<=-200;}
 function inWoodWater(x,y){return !onMainBridge(x,y)&&!onNorthBridge(x,y)&&Math.abs(x-riverX(y))<=65;}
 const woodlandSites=[
  // Central stone bridge & northern timber bridge low stone parapets (hull-down cover!)
  {id:'bridge-wall-n',kind:'bridgeWall',x:0,y:-94,w:176,h:12,height:18,maxHp:160,variant:0},
  {id:'bridge-wall-s',kind:'bridgeWall',x:0,y:94,w:176,h:12,height:18,maxHp:160,variant:0},
  {id:'nbridge-wall-n',kind:'bridgeWall',x:-40,y:-298,w:144,h:12,height:18,maxHp:140,variant:1},
  {id:'nbridge-wall-s',kind:'bridgeWall',x:-40,y:-192,w:144,h:12,height:18,maxHp:140,variant:1},
  // Towering medieval stone castle bastion & twin European hillside windmills!
  {id:'castle-keep',kind:'castleTower',x:-176,y:-404,w:96,h:96,height:152,maxHp:280,variant:0},
  {id:'windmill-west',kind:'windmill',x:-344,y:406,w:84,h:84,height:140,maxHp:220,variant:0},
  {id:'windmill-east',kind:'windmill',x:344,y:-406,w:84,h:84,height:140,maxHp:220,variant:1},
  // South river-ford stone gatehouse breach wall (dry east bank just past the splashing shallow ford!)
  {id:BREACH,kind:'breachWall',x:WOOD_BREACH_X,y:WOOD_BREACH_Y,w:16,h:128,height:48,maxHp:65,variant:0},
  {id:'gate-north',kind:'stone',x:168,y:162,w:24,h:28,height:34,maxHp:110,variant:0},
  {id:'gate-south',kind:'house',x:196,y:382,w:88,h:72,height:72,maxHp:180,variant:1},
  {id:'west-south-house',kind:'house',x:-186,y:406,w:104,h:72,height:72,maxHp:185,variant:2},
  {id:'east-north-house',kind:'house',x:196,y:-408,w:104,h:72,height:68,maxHp:180,variant:0},
  {id:'east-south-barn',kind:'shed',x:368,y:416,w:92,h:64,height:48,maxHp:65,variant:0},
  {id:'west-north-barn',kind:'shed',x:-368,y:-402,w:92,h:64,height:48,maxHp:65,variant:1}
 ];
 for(const side of [-1,1]){
  const add=(id,kind,x,y,w,h,height,maxHp,variant)=>woodlandSites.push({id:id+(side<0?'-west':'-east'),kind,x:side*x,y,w,h,height,maxHp,variant});
  add('plaza-steel','steel',186,-96,44,12,34,260,0);
  add('square-steel','steel',186,96,44,12,34,260,1);
  add('cottage-mid','house',326,-126,112,76,72,180,side<0?0:1);
  add('village-garage','garage',358,132,120,76,64,220,1);
  add('village-hedge','fence',272,0,12,44,28,35,0);
  add('north-boulder','rock',532,-408,104,72,62,145,2);
  add('south-orchard','fence',474,424,88,16,28,35,0);
  add('rear-cottage','house',624,-134,108,76,76,180,1);
  add('rear-barn','shed',602,126,96,64,48,65,0);
 }
 const woodlandMarkers=[
  {x:0,y:0,name:'林谷石桥',kind:'point'},
  {x:-176,y:-404,name:'古堡箭塔'},
  {x:-344,y:406,name:'西岭风车'},
  {x:344,y:-406,name:'东岭风车'},
  {x:WOOD_BREACH_X,y:WOOD_BREACH_Y,name:'石院缺口',kind:'breach'}
 ];

 const MAPS=Object.freeze({
  town:Object.freeze({seed:SEED,name:'水塔街区',pointName:'镇口',biome:'desert',mood:'desert',tagline:'巷战掩体 · 车库穿行 · 南侧断墙突袭'}),
  canyon:Object.freeze({seed:CANYON_SEED,name:'赤峡油站',pointName:'油站高地',biome:'desert',mood:'sunset',tagline:'36m 抬升油台 · 跨路管道拱门 · 可引爆连环油罐'}),
  snow:Object.freeze({seed:SNOW_SEED,name:'雪岭哨站',pointName:'雪岭中继站',biome:'snow',mood:'blizzard',tagline:'飘雪低能见度 · 打滑冰湖速攻 · 北岭雷达穹顶'}),
  woodland:Object.freeze({seed:WOODLAND_SEED,name:'林谷要塞',pointName:'林谷石桥',biome:'woodland',mood:'morning',tagline:'双桥争夺 · 浅滩涉水减速 · 古堡与风车村庄'})
 });

 const CONFIGS={
  town:{
   id:'town',name:MAPS.town.name,biome:'desert',mood:'desert',tagline:MAPS.town.tagline,plaza:TOWN_PLAZA,markers:townMarkers,sites:townSites,
   lanes:TOWN_LANES,posts:TOWN_POSTS,initial:TOWN_INITIAL,breachX:0,breachY:SOUTH,
   height(x,y,base){
    const edge=Math.max(Math.abs(x)-735,Math.abs(y)-485);
    const t=clamp((edge+12)/200,0,1);
    const floor=29+Math.sin(x*.005)*1.2+Math.cos(y*.009)*1.4;
    return floor+(base-floor)*t*t*(3-2*t);
   },
   roads(x,y,previous){
    if(Math.abs(x)>815||Math.abs(y)>490)return previous;
    const plaza=Math.max(0,Math.hypot(x,y)-160)*.45+17;
    let road=Math.min(plaza,Math.abs(Math.abs(x)-167)+14);
    for(const lane of TOWN_LANES)road=Math.min(road,Math.abs(y-lane));
    return road;
   },
   surface(x,y){return this.roads(x,y,999)<28?'road':'ground';},
   keepClear(x,y){return Math.abs(x)<780&&Math.abs(y)<507;},
   route(district,t,urgent){
    const side=t.team?1:-1,{slot}=t;
    const [px,py]=TOWN_POSTS[slot],tight=urgent?.68:1,post={x:side*px*tight,y:py*tight};
    const lane=TOWN_LANES[slot];
    if(slot===1)return [{x:side*185,y:lane},{x:side*78,y:lane},{x:side*64,y:-239},post];
    if(slot===2)return [{x:side*191,y:lane},{x:side*163,y:-215},post];
    if(slot===3){
     const flanking=district.canFlank(t);
     const entry={x:side*228,y:lane};
     if(flanking){
      const exit=[{x:-side*127,y:193},{x:-side*97,y:148}];
      if(side*t.x<-42&&t.y>107)return exit;
      return [entry,{x:side*79,y:lane},{x:-side*135,y:lane},...exit];
     }
     return [entry,{x:side*128,y:lane},{x:side*111,y:189},post];
    }
    if(slot===5)return [{x:side*216,y:lane},{x:side*194,y:289},{x:side*190,y:208},post];
    return [{x:side*367,y:lane},{x:side*206,y:lane},post];
   }
  },
  canyon:{
   id:'canyon',name:MAPS.canyon.name,biome:'desert',mood:'sunset',tagline:MAPS.canyon.tagline,plaza:CANYON_PLAZA,markers:canyonMarkers,sites:canyonSites,
   lanes:CANYON_LANES,posts:CANYON_POSTS,initial:CANYON_INITIAL,breachX:0,breachY:CANYON_BREACH_Y,
   height(x,y,base){
    const edge=Math.max(Math.abs(x)-745,Math.abs(y)-495);
    const t=clamp((edge+16)/210,0,1);
    // +36u elevated central refinery mesa with smooth curved west/east approach ramps (<0.23 slope)
    const mesaDist=Math.hypot(x*.82,y*1.28);
    const plateau=36*smooth(355,155,mesaDist);
    // -18u deep sunken north & south canyon gullies concealing flanking scouts/IFVs
    const gullySpan=smooth(610,430,Math.abs(x));
    const ng=(y+270)/82,sg=(y-282)/84;
    const northGully=-18*Math.exp(-ng*ng)*gullySpan;
    const southGully=-18*Math.exp(-sg*sg)*gullySpan;
    // Dramatic crimson outer canyon rims
    const northRim=32*smooth(-368,-528,y);
    const southRim=30*smooth(378,530,y);
    const floor=28+plateau+northGully+southGully+northRim+southRim+Math.sin(x*.006+.8)*1.2+Math.cos(y*.008)*1.0;
    return floor+(base-floor)*t*t*(3-2*t);
   },
   roads(x,y,previous){
    if(Math.abs(x)>820||Math.abs(y)>500)return previous;
    const apron=Math.max(0,Math.hypot(x,y)-145)*.50+14;
    const ring=Math.abs(Math.hypot(x*.92,y*1.05)-188)+9;
    const rampHwy=Math.abs(y-Math.sin(x*.0042)*20);
    const northGullyTrack=Math.abs(y-CANYON_BREACH_Y);
    const southGullyTrack=Math.abs(y-274);
    const crossSpur=Math.abs(Math.abs(x)-432)+14;
    return Math.min(apron,ring,rampHwy,northGullyTrack,southGullyTrack,crossSpur);
   },
   surface(x,y){return this.roads(x,y,999)<28?'road':'ground';},
   keepClear(x,y){return Math.abs(x)<790&&Math.abs(y)<512;},
   route(district,t,urgent){
    const side=t.team?1:-1,{slot}=t;
    const [px,py]=CANYON_POSTS[slot],tight=urgent?.68:1,post={x:side*px*tight,y:py*tight};
    if(slot===0)return [{x:side*388,y:-24},{x:side*258,y:-12},post];
    if(slot===1)return [{x:side*418,y:258},{x:side*226,y:258},post];
    if(slot===2)return [{x:side*436,y:-258},{x:side*256,y:-262},post];
    if(slot===3){
     const flanking=district.canFlank(t);
     const entry={x:side*226,y:CANYON_BREACH_Y};
     if(flanking){
      const exit=[{x:-side*134,y:-214},{x:-side*154,y:-12}];
      if(side*t.x<-42&&t.y<-110)return exit;
      return [entry,{x:side*84,y:CANYON_BREACH_Y},{x:-side*126,y:CANYON_BREACH_Y},...exit];
     }
     return [entry,{x:side*148,y:CANYON_BREACH_Y},post];
    }
    if(slot===4)return [{x:side*388,y:24},{x:side*258,y:12},post];
    return [{x:side*418,y:308},{x:side*246,y:284},post];
   }
  },
  snow:{
   id:'snow',name:MAPS.snow.name,biome:'snow',mood:'blizzard',tagline:MAPS.snow.tagline,plaza:SNOW_PLAZA,markers:snowMarkers,sites:snowSites,
   lanes:SNOW_LANES,posts:SNOW_POSTS,initial:SNOW_INITIAL,breachX:0,breachY:SNOW_BREACH_Y,
   height(x,y,base){
    const edge=Math.max(Math.abs(x)-745,Math.abs(y)-495);
    const t=clamp((edge+16)/210,0,1);
    // North half climbs onto elevated snowy radar fortress ridge (+22u); south half drops to flat frozen alpine lake (-14u)
    const lakeR=Math.hypot(x/455,(y-235)/195);
    const lakeBasin=-14*smooth(1.22,.82,lakeR);
    const northFort=22*smooth(15,-235,y)*smooth(630,440,Math.abs(x));
    const northPeak=18*smooth(-355,-520,y);
    const southRim=24*smooth(405,525,y);
    const ripple=(1-smooth(1.10,.88,lakeR))*(Math.sin(x*.005)*1.2+Math.cos(y*.007)*1.1);
    const floor=28+lakeBasin+northFort+northPeak+southRim+ripple;
    return floor+(base-floor)*t*t*(3-2*t);
   },
   roads(x,y,previous){
    if(Math.abs(x)>820||Math.abs(y)>500)return previous;
    if(inSnowLake(x,y))return 999;
    const plaza=Math.max(0,Math.hypot(x,y+105)-150)*.48+15;
    const northRidge=Math.abs(y+68);
    const breachPass=Math.abs(y-SNOW_BREACH_Y);
    const shoreTrack=Math.abs(y-18);
    const crossOut=Math.abs(Math.abs(x)-442)+14;
    return Math.min(plaza,northRidge,breachPass,shoreTrack,crossOut);
   },
   surface(x,y){
    if(inSnowLake(x,y))return 'ice';
    return this.roads(x,y,999)<28?'road':'ground';
   },
   keepClear(x,y){return Math.abs(x)<790&&Math.abs(y)<512;},
   route(district,t,urgent){
    const side=t.team?1:-1,{slot}=t;
    const [px,py]=SNOW_POSTS[slot],tight=urgent?.68:1;
    const post={x:side*px*tight,y:SNOW_PLAZA.y+(py-SNOW_PLAZA.y)*tight};
    if(slot===0)return [{x:side*454,y:-36},{x:side*256,y:-46},post];
    // Slot 1 & Slot 5 surge across the wide-open slippery frozen lake to flank the radar ridge from the south!
    if(slot===1)return [{x:side*332,y:168},{x:side*148,y:156},post];
    if(slot===2)return [{x:side*454,y:-186},{x:side*262,y:-186},post];
    if(slot===3){
     const flanking=district.canFlank(t);
     const entry={x:side*278,y:-214};
     if(flanking){
      const exit=[{x:-side*104,y:-180},{x:-side*104,y:-44}];
      if(side*t.x<-42&&t.y>-196)return exit;
      return [entry,{x:side*114,y:SNOW_BREACH_Y},{x:-side*114,y:SNOW_BREACH_Y},...exit];
     }
     return [entry,{x:side*142,y:SNOW_BREACH_Y},post];
    }
    if(slot===4)return [{x:side*454,y:46},{x:side*272,y:24},post];
    return [{x:side*348,y:262},{x:side*186,y:186},post];
   }
  },
  woodland:{
   id:'woodland',name:MAPS.woodland.name,biome:'woodland',mood:'morning',tagline:MAPS.woodland.tagline,plaza:WOOD_PLAZA,markers:woodlandMarkers,sites:woodlandSites,
   lanes:WOOD_LANES,posts:WOOD_POSTS,initial:WOOD_INITIAL,breachX:WOOD_BREACH_X,breachY:WOOD_BREACH_Y,
   height(x,y,base){
    const edge=Math.max(Math.abs(x)-745,Math.abs(y)-495);
    const t=clamp((edge+16)/210,0,1);
    const northHill=18*smooth(-315,-520,y);
    const southHill=16*smooth(325,520,y);
    const rolls=Math.sin(x*.0045)*3.4+Math.cos(y*.007+.5)*2.8;
    const bank=28+northHill+southHill+rolls;
    // Winding north-south shallow river channel (-11u below banks)
    const rDist=Math.abs(x-riverX(y));
    const riverDip=-11*smooth(112,42,rDist);
    // Smooth bridge decks crossing level above the river!
    const mainB=smooth(142,102,Math.abs(x))*smooth(100,80,Math.abs(y));
    const northB=smooth(128,90,Math.abs(x-riverX(-245)))*smooth(56,38,Math.abs(y+245));
    const bMask=Math.max(mainB,northB);
    const deckH=mainB>=northB?31:30;
    const valley=bank+riverDip;
    const floor=valley+(deckH-valley)*bMask;
    return floor+(base-floor)*t*t*(3-2*t);
   },
   roads(x,y,previous){
    if(Math.abs(x)>820||Math.abs(y)>500)return previous;
    if(inWoodWater(x,y))return 999;
    const mainLane=Math.abs(y-10*Math.sin(x*.0038));
    const northLane=Math.abs(y+245);
    const southFord=Math.abs(y-244);
    const westBank=Math.abs(x+252)+12;
    const eastBank=Math.abs(x-252)+12;
    const outerSpur=Math.abs(Math.abs(x)-442)+14;
    return Math.min(mainLane,northLane,southFord,westBank,eastBank,outerSpur);
   },
   surface(x,y){
    if(onMainBridge(x,y)||onNorthBridge(x,y))return 'bridge';
    if(inWoodWater(x,y))return 'water';
    return this.roads(x,y,999)<28?'road':'ground';
   },
   keepClear(x,y){return Math.abs(x)<790&&Math.abs(y)<512;},
   route(district,t,urgent){
    const side=t.team?1:-1,{slot}=t;
    const [px,py]=WOOD_POSTS[slot],tight=urgent?.68:1,post={x:side*px*tight,y:py*tight};
    if(slot===0)return [{x:side*418,y:-24},{x:side*208,y:-24},post];
    if(slot===1)return [{x:side*418,y:238},{x:side*236,y:214},post];
    if(slot===2)return [{x:side*428,y:-245},{x:side*236,y:-245},post];
    if(slot===3){
     // Scout wades the splashing south river ford and storms through the east-bank stone gatehouse breach!
     const flanking=district.canFlank(t);
     if(flanking){
      if(t.team===0){
       const exit=[{x:240,y:178},{x:124,y:26}];
       if(t.x>WOOD_BREACH_X+42&&t.y<220)return exit;
       return [{x:-164,y:244},{x:40,y:244},{x:240,y:244},...exit];
      }
      const exit=[{x:-164,y:176},{x:-112,y:26}];
      if(t.x<-110&&t.y<220)return exit;
      return [{x:240,y:244},{x:40,y:244},{x:-164,y:244},...exit];
     }
     return t.team===0?[{x:-236,y:244},{x:-108,y:244},{x:36,y:244}]:[{x:282,y:244},{x:240,y:244},{x:240,y:222}];
    }
    if(slot===5)return [{x:side*418,y:324},{x:side*246,y:272},post];
    return [{x:side*418,y:26},{x:side*208,y:26},post];
   }
  }
 };

 function scaleOf(t){
  const TG=root.IronSands.TankGeometry;
  return TG.scaleOf?TG.scaleOf(t):(t.heavy?TG.SCALE:t.scout?.92:t.ifv?.98:1);
 }

 class District {
  constructor(world,mapId='town') {
   this.world=world;
   const id=Object.hasOwn(CONFIGS,mapId)?mapId:'town';
   this.config=CONFIGS[id];
   this.mapId=id;
   this.name=this.config.name;
   this.biome=this.config.biome;
   this.mood=this.config.mood;
   this.tagline=this.config.tagline;
   this.clock=[0,0];this.seconds=[0,0];this.inside=[0,0];
   this.leader=null;this.open=false;this.openedAt=Infinity;this.breachSide=null;this.breaches=0;this.controlSeconds=0;
   this.point=this.config.plaza;this.markers=this.config.markers;this.limit=LIMIT;this.duration=ROUND;
  }
  height(x,y,base) {return this.config.height(x,y,base);}
  roads(x,y,previous) {return this.config.roads(x,y,previous);}
  surface(x,y) {return this.config.surface(x,y);}
  keepClear(x,y) {return this.config.keepClear(x,y);}
  addScenery(cx,cy,obstacles) {
   for(let i=0;i<obstacles.length;i++)if(!obstacles[i].mood)obstacles[i].mood=this.mood;
   for(const site of this.config.sites){
    if(Math.floor(site.x/CHUNK)!==cx||Math.floor(site.y/CHUNK)!==cy)continue;
    const old=this.world.damage.get(site.id);
    obstacles.push({...site,biome:this.biome,mood:this.mood,explosive:!!site.explosive,z:this.world.baseHeight(site.x,site.y)-1.4,hp:old?.hp??site.maxHp,
     broken:old?.broken??false,revision:old?.revision??0,holes:old?.holes?.map(hole=>({...hole}))??[],
     crushable:site.kind==='shed'||site.kind==='fence'});
   }
  }
  spawn(team,slot,initial,isPlayer,heavy=slot>=4,chassis=null) {
   const world=this.world, side=team?1:-1;
   const resolved=chassis||(heavy?'heavy':slot===2?'ifv':slot===3?'scout':'light');
   const isHeavy=resolved==='heavy',isScout=resolved==='scout',isIfv=resolved==='ifv';
   const spec=root.IronSands.CHASSIS?.[resolved];
   const hp=spec?.hp??(isHeavy?180:isIfv?90:isScout?75:100);
   const make=(x,y)=>({x:Math.abs(x)*side,y,z:world.heightAt(Math.abs(x)*side,y),
    angle:team?Math.PI:0,team,heavy:isHeavy,scout:isScout,ifv:isIfv,wheeled:isIfv,chassis:resolved,hp});
   if(initial){
    const [x,y]=this.config.initial[slot];
    return make(x,y);
   }
   const lane=this.config.lanes[slot];
   const offsets=[0,-48,48,-112,112,-180,180];
   for(let attempt=0;attempt<36;attempt++){
    const x=650+Math.floor(attempt/6)*46+world.rng()*66;
    const y=lane+offsets[(attempt+(isPlayer?1:0))%offsets.length]+(world.rng()-.5)*56;
    const t=make(x,y);
    world.addRegion(Math.floor(t.x/CHUNK),Math.floor(t.y/CHUNK));
    if(!isPlayer&&(metric(t,world.player)<300||world.inSpawnView(t)))continue;
    if(world.tanks.some(other=>other.hp>0&&metric(other,t)<(other.team===team?92:440)))continue;
    if(world.recentFights.some(hit=>world.time-hit.time<8&&metric(hit,t)<345))continue;
    if(world.canOccupy(t,t.x,t.y))return t;
   }
   return null;
  }
  openedBy(object,player,team) {
   if(object.id!==BREACH||this.open)return;
   this.open=true;
   this.openedAt=this.world.time;
   this.breachSide=player?0:team??null;
   if(player)this.breaches++;
   this.world.events.push({type:'breachOpen',player,team:this.breachSide});
  }
  canFlank(t) {
   return this.open&&(this.breachSide===null||this.breachSide===t.team||this.world.time-this.openedAt>=6);
  }
  coverBreach(t) {
   const bx=this.config.breachX||0;
   const distance=t.team?t.x-bx:bx-t.x;
   return t.slot===3&&this.canFlank(t)&&distance>35&&distance<252&&Math.abs(t.y-this.config.breachY)<48;
  }
  route(t,urgent=false) {return this.config.route(this,t,urgent);}
  spacePost(t,base,urgent) {
   const world=this.world;
   const isPlayerTank=other=>other===world.player||!!other.isPlayer;
   const crowdedBy=pos=>{
    for(const other of world.tanks){
     if(other===t||other.team!==t.team||other.hp<=0)continue;
     const playerAlly=isPlayerTank(other);
     const minGap=playerAlly?92:78;
     if(metric(other,pos)<minGap&&(playerAlly||metric(other,base)<metric(t,base)+16||other.id<t.id))return other;
    }
    return null;
   };
   const blocked=!world.canOccupy(t,base.x,base.y);
   const blocker=blocked?null:crowdedBy(base);
   if(!blocked&&!blocker){t.spreadPost=null;return base;}
   if(t.spreadPost&&t.spreadPost.until>world.time&&t.spreadPost.bx===base.x&&t.spreadPost.by===base.y&&!crowdedBy(t.spreadPost)&&world.canOccupy(t,t.spreadPost.x,t.spreadPost.y)){
    return t.spreadPost;
   }
   const toPointX=this.point.x-base.x,toPointY=this.point.y-base.y,toLen=Math.hypot(toPointX,toPointY)||1;
   const rx=toPointX/toLen,ry=toPointY/toLen,tx=-ry,ty=rx;
   const pref=t.side||(t.slot%2?1:-1),baseDist=metric(base,this.point);
   const maxUrgent=Math.max(baseDist+18,this.point.radius-20);
   for(const lateral of blocked?[36,62,92,122]:[64,96,128]){
    for(const dir of [pref,-pref]){
     for(const radial of [0,24,-24,44]){
      const x=base.x+tx*dir*lateral+rx*radial,y=base.y+ty*dir*lateral+ry*radial;
      const cand={x,y};
      if(urgent&&metric(cand,this.point)>maxUrgent)continue;
      if(!world.canOccupy(t,x,y))continue;
      if(world.tanks.some(other=>other!==t&&other.team===t.team&&other.hp>0&&metric(other,cand)<(isPlayerTank(other)?88:74)))continue;
      t.spreadPost={x,y,bx:base.x,by:base.y,until:world.time+1.6};
      return t.spreadPost;
     }
    }
   }
   return base;
  }
  destination(t) {
   const flank=t.slot===3&&this.canFlank(t);
   const enemy=1-t.team,urgent=this.leader!==t.team&&(this.seconds[enemy]>this.seconds[t.team]+4||this.seconds[enemy]>=25||this.world.time>200);
   if(!t.route||(t.slot===3&&t.routeFlank!==flank)) {
    t.route=this.route(t,urgent);
    t.routeFlank=flank;t.routeUrgent=urgent;
    t.pathTimer=0;t.path=[];t.pullout=null;t.spreadPost=null;
   } else if(t.routeUrgent!==urgent&&t.route.length) {
    const side=t.team?1:-1,[px,py]=this.config.posts[t.slot],tight=urgent?.68:1;
    if(!(t.slot===3&&flank)){
     t.route[t.route.length-1]={x:this.point.x+(side*px-this.point.x)*tight,y:this.point.y+(py-this.point.y)*tight};
    }
    t.routeUrgent=urgent;t.pathTimer=0;t.spreadPost=null;
   }
   // Honor a traversed corner until the hull has cleared it.
   while(t.route.length>1&&metric(t,t.route[0])<26){t.route.shift();t.pathTimer=0;t.path=[];t.pullout=null;t.spreadPost=null;}
   const goal=t.route[0];
   return t.route.length===1?this.spacePost(t,goal,urgent):goal;
  }
  traffic(t,next) {
   const dx=next.x-t.x,dy=next.y-t.y,distance=Math.hypot(dx,dy);
   if(distance<1)return {x:next.x,y:next.y,speed:1};
   const world=this.world,ux=dx/distance,uy=dy/distance;
   const {HALF_WIDTH,HALF_LENGTH}=root.IronSands.TankGeometry;
   const isPlayerTank=other=>other===world.player||!!other.isPlayer;
   let headway=Infinity, clearance=0, blocker=null, blockerIsPlayer=false, blockerLat=0;
   const heading=Math.atan2(uy,ux);
   const size=scaleOf(t);
   for(const other of world.tanks){
    if(other===t||other.team!==t.team||other.hp<=0)continue;
    const sx=other.x-t.x,sy=other.y-t.y,along=sx*ux+sy*uy;
    if(along<=-10||along>=145)continue;
    const playerAlly=isPlayerTank(other);
    const neighborSize=scaleOf(other),angle=heading-other.angle;
    const across=HALF_LENGTH*Math.abs(Math.sin(angle))+HALF_WIDTH*Math.abs(Math.cos(angle));
    const lat=sy*ux-sx*uy,latBand=HALF_WIDTH*size+across*neighborSize+(playerAlly?16:7);
    if(Math.abs(lat)>latBand)continue;
    // Side-by-side / diagonal merge yield: always yield to player; among AI, only higher-id yields to prevent mutual deadlock
    if(along<=4&&!playerAlly&&other.id>=t.id)continue;
    const length=HALF_LENGTH*Math.abs(Math.cos(angle))+HALF_WIDTH*Math.abs(Math.sin(angle));
    const reqClear=HALF_LENGTH*size+length*neighborSize+8+(playerAlly?22:0);
    const effectiveAlong=Math.max(0,along);
    const margin=effectiveAlong-reqClear;
    const bestMargin=blocker?headway-clearance:Infinity;
    if(margin<bestMargin){
     headway=effectiveAlong;clearance=reqClear;blocker=other;blockerIsPlayer=playerAlly;blockerLat=lat;
    }
   }
   if(t.pullout&&t.pullout.until>world.time&&metric(t,t.pullout)>17){
    if(!world.tanks.some(other=>other!==t&&other.hp>0&&metric(other,t.pullout)<(isPlayerTank(other)?64:52)))return {...t.pullout,speed:.84};
   }
   t.pullout=null;
   if(!Number.isFinite(headway))return {x:next.x,y:next.y,speed:1};
   const blockerSlow=blocker&&Math.hypot(blocker.vx||0,blocker.vy||0)<24;
   const minRange=blockerIsPlayer?20:(blockerSlow?32:64);
   if(t.stuckTime>.35)t.yieldAfter=0;
   const triggerGap=blockerIsPlayer?40:28;
   if(headway<clearance+triggerGap&&distance>minRange&&world.time>=(t.yieldAfter||0)){
    t.yieldAfter=world.time+(blockerIsPlayer?.40:.55);
    const pref=Math.abs(blockerLat)>6?(blockerLat>0?-1:1):(t.side||(t.slot%2?1:-1));
    const baseStep=HALF_WIDTH*size+(blockerIsPlayer?52:42);
    const steps=blockerIsPlayer?[baseStep,baseStep+24,baseStep-12]:[baseStep,baseStep+24];
    const advance=clamp(headway-clearance+15,6,36);
    for(const step of steps){
     for(const side of [pref,-pref]){
      const x=t.x+ux*advance-uy*side*step,y=t.y+uy*advance+ux*side*step;
      if(!world.lineForHull(t,{x,y})||world.tanks.some(other=>other!==t&&other.hp>0&&metric(other,{x,y})<(isPlayerTank(other)?68:59)))continue;
      t.pullout={x,y,until:world.time+(blockerIsPlayer?1.65:1.45)};
      return {x,y,speed:.84};
     }
    }
   }
   return {x:next.x,y:next.y,speed:clamp((headway-clearance)/(blockerIsPlayer?44:39),0,1)};
  }
  checkControl(dt) {
   const here=[0,0],world=this.world,point=this.point;
   for(const t of world.tanks) if(t.hp>0&&metric(t,point)<=point.radius)here[t.team]++;
   this.inside=here;
   const leader=here[0]===here[1]?null:here[0]>here[1]?0:1;
   this.leader=leader;
   if(leader!==null){
    this.clock[leader]+=dt;
    this.seconds[leader]=Math.floor(this.clock[leader]+1e-7);
    if(leader===0&&world.player.hp>0&&metric(world.player,point)<=point.radius)this.controlSeconds+=dt;
    if(this.seconds[leader]>=LIMIT){world.endMatch(leader);return;}
   }
   if(world.time>=ROUND){
    world.endMatch(this.seconds[0]===this.seconds[1]?null:this.seconds[0]>this.seconds[1]?0:1);
   }
  }
 }
 District.SEED=SEED;
 District.MAPS=MAPS;
 root.IronSands.District=District;
})(globalThis);
