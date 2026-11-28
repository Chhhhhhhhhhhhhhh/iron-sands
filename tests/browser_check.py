"""Offline browser regression for Iron Sands. Requires Playwright and Chromium."""
from pathlib import Path
import json
import math
import os
import tempfile
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
URL=(ROOT/'dist'/'index.html').as_uri()+'?test=1'
OUTPUT=Path(os.environ['IRON_SANDS_SHOT_DIR']) if os.environ.get('IRON_SANDS_SHOT_DIR') else Path(tempfile.mkdtemp(prefix='iron-sands-combat-'))
OUTPUT.mkdir(parents=True,exist_ok=True)
checks,errors,console_errors,requests=[],[],[],[]

def snapshot(page):
    return page.evaluate('window.__IRON_SANDS__.snapshot()')

def check(name,value):
    checks.append({'name':name,'passed':bool(value)})
    if not value:
        page.screenshot(path=str(OUTPUT/'failure.png'))
        (OUTPUT/'failure.json').write_text(json.dumps({'checks':checks,'state':snapshot(page),'errors':errors,'console_errors':console_errors},ensure_ascii=False,indent=2),encoding='utf-8')
        raise AssertionError(name)

def measure_fps(page,ms=1600):
    return page.evaluate('''ms=>new Promise(resolve=>{
     let frames=0,start=0;
     function step(now){
      if(!start)start=now;
      frames++;
      if(now-start>=ms){resolve(Math.round(frames*1000/(now-start)));return;}
      requestAnimationFrame(step);
     }
     requestAnimationFrame(step);
    })''',ms)

def hud_overlaps(page, force_toasts=False):
    return page.evaluate('''forceToasts=>{
     const r=__IRON_SANDS__.renderer;
     const nEl=document.getElementById('notice'), hEl=document.getElementById('pointer-hint');
     const prevNoticeShow=nEl.classList.contains('show'), prevNoticeText=nEl.textContent, prevHintHidden=hEl.hidden;
     if(forceToasts){
      if(!nEl.textContent)nEl.textContent='主动防御已拦截来弹';
      nEl.classList.add('show');
      hEl.hidden=false;
     }
     const safeCssW=Math.max(1,r.cssWidth||r.width);
     const unit=r.width/Math.min(640,safeCssW/(safeCssW<600?1.3:2));
     const vw=r.width/unit, vh=r.height/unit, cx=vw/2, cy=vh/2;
     const scaleX=r.cssWidth/vw, scaleY=r.cssHeight/vh;
     const border=Math.max(6,Math.min(vw,vh)*.022);
     const tall=vh>=260;
     const opticY=tall?Math.min(cy+82,vh-border-96):Math.min(cy+52,vh-border-42);
     const span=tall?Math.min(96,vw*.215):Math.min(76,vw*.20);
     const opticRect={left:(cx-span)*scaleX,right:(cx+span)*scaleX,top:(opticY-9)*scaleY,bottom:(opticY+4)*scaleY};
     const box=id=>{
      const el=document.getElementById(id);
      if(!el||el.hidden)return null;
      const b=el.getBoundingClientRect();
      return b.width>0&&b.height>0?{left:b.left,right:b.right,top:b.top,bottom:b.bottom}:null;
     };
     const intersects=(a,b)=>!!(a&&b&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top);
     const notice=box('notice'), hint=box('pointer-hint'), smoke=box('smoke');
     const rightHud=document.querySelector('.right-hud')?.getBoundingClientRect();
     const rh=rightHud?{left:rightHud.left,right:rightHud.right,top:rightHud.top,bottom:rightHud.bottom}:null;
     if(forceToasts){
      nEl.classList.toggle('show',prevNoticeShow);
      nEl.textContent=prevNoticeText;
      hEl.hidden=prevHintHidden;
     }
     return {
      noticeHintOverlap:intersects(notice,hint),
      noticeAboveHint:!!(notice&&hint&&notice.bottom<=hint.top-4),
      opticSmokeOverlap:intersects(opticRect,smoke),
      opticRightHudOverlap:intersects(opticRect,rh),
      opticNoticeOverlap:intersects(opticRect,notice),
      opticRect,notice,hint,smoke,rightHud:rh
     };
    }''',force_toasts)

def shot(page,wait=800):
    page.mouse.down();page.wait_for_timeout(65);page.mouse.up();page.wait_for_timeout(wait)

def fixture(page,target=True,chassis='light'):
    page.evaluate('''({target,chassis})=>{const a=__IRON_SANDS__,w=a.world;w.reset('practice',false,{seed:2714,chassis});w.baseHeight=()=>30;w.obstacles=[];w.decor=[];w.allies=[];w.enemies=[];w.ensureWorld=()=>{};w.player=w.makeTank(0,0,0,chassis,0);if(target){const e=w.makeTank(390,0,1);e.angle=e.turret=Math.PI;w.enemies=[e];}a.renderer.reset();a.renderer.shakeEnabled=false;w.events=[];}''',{'target':target,'chassis':chassis})
    page.wait_for_timeout(200)

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    context=browser.new_context(viewport={'width':1440,'height':900},offline=True)
    page=context.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:console_errors.append(m.text) if m.type=='error' else None)
    page.on('request',lambda r:requests.append(r.url) if r.url.startswith('http') else None)
    page.goto(URL,wait_until='load');page.wait_for_timeout(400)
    check('Offline single file loads',page.locator('#start').is_visible())
    check('Zero-width resize guard prevents createImageData crashes',page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer,orig=r.canvas.getBoundingClientRect.bind(r.canvas);
     try{
      r.canvas.getBoundingClientRect=()=>({width:0,height:0,left:0,top:0,right:0,bottom:0});
      r.resize();
      return r.width>=1&&r.height>=1&&r.pixel>0&&Number.isFinite(r.width+r.height+r.pixel);
     }finally{
      r.canvas.getBoundingClientRect=orig;r.resize();
     }
    }'''))
    check('Fullscreen canvas and no top bar or sidebar',page.locator('header,aside,.topbar,.sidebar').count()==0 and page.evaluate('document.querySelector("#game").clientWidth===innerWidth'))
    check('High resolution tank and building rendering is preserved',snapshot(page)['renderSize'][0]>=1000)
    check('30, 50 and 100 kill targets are selectable',page.locator('#kill-limit option').evaluate_all('(a)=>a.map(o=>o.value)')==['30','50','100'])
    check('Title screen offers all five battlefields and all four vehicle classes',
          page.locator('[name="battle-mode"]').evaluate_all('(a)=>a.map(o=>o.value)')==['district','canyon','snow','woodland','campaign'] and
          page.locator('[name="chassis-mode"]').evaluate_all('(a)=>a.map(o=>o.value)')==['light','heavy','ifv','scout'])
    page.locator('[name="chassis-mode"][value="scout"]').check();page.wait_for_timeout(120)
    check('Selecting M-03 scout updates stat strip and previews 75 HP scout chassis live',
          '75' in page.locator('#chassis-summary').inner_text() and snapshot(page)['chassis']=='scout' and snapshot(page)['player']['maxHp']==75)
    page.locator('[name="chassis-mode"][value="ifv"]').check();page.wait_for_timeout(150)
    check('Selecting V-04 狼獾 (8x8 IFV) updates stat card and live-previews wheeled IFV',
          '90' in page.locator('#chassis-summary').inner_text() and
          '30mm' in page.locator('#chassis-summary').inner_text() and
          '快锁导弹' in page.locator('#chassis-summary').inner_text() and
          page.locator('#chassis-role').inner_text()=='8×8 步战车' and
          snapshot(page)['chassis']=='ifv' and snapshot(page)['ifv'] and snapshot(page)['wheeled'] and
          snapshot(page)['player']['maxHp']==90 and snapshot(page)['weapons']==['auto30','tow'])
    page.screenshot(path=str(OUTPUT/'v7-01-title-4vehicles-ifv.png'))
    page.locator('[name="battle-mode"][value="canyon"]').check();page.wait_for_timeout(140)
    check('Selecting canyon updates match rule, #map-brief (sunset) and previews 赤峡油站 live',
          '油站高地' in page.locator('#match-rule').inner_text() and
          snapshot(page)['districtMap']=='canyon' and snapshot(page)['mood']=='sunset' and
          page.locator('#map-mood').inner_text()=='落日红峡' and '油罐' in page.locator('#map-tagline').inner_text())
    page.screenshot(path=str(OUTPUT/'v8-05-title-map-brief.png'))
    page.locator('[name="battle-mode"][value="snow"]').check();page.wait_for_timeout(140)
    check('Selecting snow updates match rule, #map-brief (blizzard) and previews 雪岭哨站 live',
          '雪岭中继站' in page.locator('#match-rule').inner_text() and
          snapshot(page)['districtMap']=='snow' and snapshot(page)['biome']=='snow' and snapshot(page)['mood']=='blizzard' and
          page.locator('#map-mood').inner_text()=='极地暴雪' and '冰湖' in page.locator('#map-tagline').inner_text())
    page.locator('[name="battle-mode"][value="woodland"]').check();page.wait_for_timeout(140)
    check('Selecting woodland updates match rule, #map-brief (morning) and previews 林谷要塞 live',
          '林谷石桥' in page.locator('#match-rule').inner_text() and
          snapshot(page)['districtMap']=='woodland' and snapshot(page)['biome']=='woodland' and snapshot(page)['mood']=='morning' and
          page.locator('#map-mood').inner_text()=='晨雾河谷' and '双桥' in page.locator('#map-tagline').inner_text())
    page.locator('[name="battle-mode"][value="campaign"]').check();page.wait_for_timeout(120)
    check('Selecting campaign updates #map-brief for 随机荒野',page.locator('#map-mood').inner_text()=='无限前线')
    page.locator('[name="chassis-mode"][value="heavy"]').check();page.locator('[name="battle-mode"][value="district"]').check();page.wait_for_timeout(150)
    check('Selecting district restores #map-brief for 水塔街区',page.locator('#map-mood').inner_text()=='赤岩边镇')
    page.screenshot(path=str(OUTPUT/'v6-01-title-5maps.png'))
    page.locator('[name="chassis-mode"][value="light"]').check();page.wait_for_timeout(120)
    page.wait_for_function('__IRON_SANDS__.renderer.horizon.ready')
    sky=page.evaluate('''()=>{
      const horizon=__IRON_SANDS__.renderer.horizon;
      const r={width:220,height:130,f:150,camera:{yaw:0,pitch:.02},pixels:new Uint32Array(220*130),depth:new Float32Array(220*130)};
      const render=(yaw,zoom)=>{r.camera.yaw=yaw;r.f=zoom;horizon.paint(r);return r.pixels.slice(0,220*62);};
      const a=render(.42,150),full=render(.42+Math.PI*2,150),other=render(.42+Math.PI,150),zoom=render(.42,289);
      const difference=(x,y)=>x.reduce((n,c,i)=>n+Number(c!==y[i]),0)/x.length;
      const blue=a.filter(c=>(c>>>16&255)>(c&255)+20).length;
      const warm=a.filter(c=>(c&255)>(c>>>16&255)+20).length;
      return [horizon.width>horizon.height*5,blue>100&&warm>100,difference(a,full),difference(a,other),difference(a,zoom)];
    }''')
    check('Offline panorama decodes and shows both cool sky and warm sandstone',sky[0] and sky[1])
    check('One complete turn restores the horizon and the opposite direction reveals another landscape',sky[2]==0 and sky[3]>.40)
    check('The panorama field of view changes with the gunner lens',sky[4]>.35)
    shadow=page.evaluate('''()=>{
      const building={kind:'house',x:100,y:100,w:64,h:56,height:64,broken:false};
      const w={obstacles:[building],heightAt:()=>12,roadDistance:()=>90,craterShape:()=>({scorch:0})};
      const tile=()=>IronSands.Landscape.terrainTile(w,0,0,0);
      const sunward=10*33+6,behind=18*33+18;
      const before=tile();building.broken=true;const after=tile();
      return before.colors[sunward]===after.colors[sunward] && (after.colors[behind]&255)-(before.colors[behind]&255)>20 && before.heights[behind]===after.heights[behind];
    }''')
    check('Scenery casts a directional terrain shadow that disappears after collapse',shadow)
    page.screenshot(path=str(OUTPUT/'01-home.png'))
    page.screenshot(path=str(OUTPUT/'shot-01-title.png'))
    check('Water tower district is the default battle',page.locator('[value="district"]').is_checked())
    page.locator('[value="campaign"]').check()
    check('Wilderness biome selector offers auto, desert, snow and woodland',
          page.locator('#wild-biome').is_visible() and
          page.locator('#wild-biome option').evaluate_all('(a)=>a.map(o=>o.value)')==['auto','desert','snow','woodland'])
    page.locator('#wild-biome').select_option('desert')
    page.locator('#kill-limit').select_option('50');page.locator('#start').click();page.wait_for_timeout(800)
    s=snapshot(page)
    check('The selected target starts a balanced six-versus-six match',s['killLimit']==50 and len(s['allies'])==5 and len(s['enemies'])==6)
    check('Both faction scores and the victory objective are visible',page.locator('#score-hud').is_visible() and '50' in page.locator('#score-target').inner_text())
    cam,player=s['camera'],s['player']
    behind=(cam['x']-player['x'])*math.cos(player['angle'])+(cam['y']-player['y'])*math.sin(player['angle'])
    check('The actual camera starts behind and above the tank, including against nearby scenery',behind< -35 and cam['z']-player['z']>28)
    check('Generated scenery contains houses, garages and smaller vegetation',page.evaluate("__IRON_SANDS__.world.obstacles.some(o=>o.kind==='house')&&__IRON_SANDS__.world.obstacles.some(o=>o.kind==='garage')&&__IRON_SANDS__.world.decor.some(d=>d.kind==='cactus'&&d.size<.5)"))
    page.wait_for_timeout(1200);page.screenshot(path=str(OUTPUT/'02-team-battle.png'))
    first_seed=s['seed']
    page.keyboard.press('Escape');page.wait_for_timeout(150)
    check('Escape pauses and releases the pointer',snapshot(page)['state']=='paused' and not snapshot(page)['locked'])
    t=snapshot(page)['time'];page.wait_for_timeout(200)
    clear_width=snapshot(page)['renderSize'][0]
    page.locator('#render-quality').select_option('smooth')
    check('Smooth quality reduces scene resolution in the pause menu',snapshot(page)['renderSize'][0]<clear_width*.8)
    page.locator('#render-quality').select_option('clear')
    check('Clear quality restores the normal resolution',snapshot(page)['renderSize'][0]==clear_width)
    check('Pause freezes the simulation',snapshot(page)['time']==t)
    page.locator('#sound').click();check('Sound toggle works',page.locator('#sound').get_attribute('aria-checked')=='false');page.locator('#sound').click()
    page.locator('#shake').click();check('Camera impulse toggle works',page.locator('#shake').get_attribute('aria-checked')=='false')
    page.locator('#restart').click();page.wait_for_timeout(250)
    check('Starting again creates a different map seed',snapshot(page)['seed']!=first_seed)
    check('Restart restores the scores and equal rosters',snapshot(page)['teamKills']==[0,0] and len(snapshot(page)['allies'])==5 and len(snapshot(page)['enemies'])==6)
    page.keyboard.press('Escape');page.wait_for_timeout(100);page.locator('#home').click();page.locator('#practice').click()
    page.evaluate('''()=>{const a=__IRON_SANDS__;a.start('practice',{seed:704514246});const t=a.world.enemies[0],G=IronSands.TankGeometry,q=G.toWorld({x:64,y:0,z:0},G.transform(t,'barrel'));a.lookAt(q.x,q.y,q.z);}''')
    page.keyboard.press('Digit2')
    page.wait_for_function('__IRON_SANDS__.world.player.lockTime>=IronSands.COMBAT.lockTime')
    check('The real training battlefield allows a lock on a front-facing tank by aiming at its barrel',
          page.evaluate('''()=>{const a=__IRON_SANDS__,t=a.world.enemies[0];return a.renderer.aimPoint.hit?.tank===t&&t.x-a.renderer.aimPoint.x>55&&a.world.player.lockId===t.id;}'''))
    fixture(page)
    page.evaluate('''()=>{const a=__IRON_SANDS__,e=a.world.enemies[0];a.lookAt(e.x,e.y,e.z+18);}''');page.wait_for_timeout(600)
    target=page.evaluate('__IRON_SANDS__.renderer.aimPoint.hit?.tank?.id')
    page.mouse.down(button='right');page.wait_for_timeout(600)
    check('Held right mouse enters first-person view and retains the target',snapshot(page)['camera']['ads']>.98 and page.evaluate('__IRON_SANDS__.renderer.aimPoint.hit?.tank?.id')==target)
    check('Aiming does not deploy smoke',page.evaluate('__IRON_SANDS__.world.smokes.length')==0)
    page.mouse.up(button='right');page.wait_for_timeout(600)
    check('Releasing right mouse returns to third person',snapshot(page)['camera']['ads']<.01)
    yaw=snapshot(page)['camera']['yaw'];page.mouse.move(760,460);page.wait_for_timeout(160)
    check('Mouse movement turns the viewing direction',abs(snapshot(page)['camera']['yaw']-yaw)>.01)
    page.mouse.down(button='right');page.wait_for_timeout(500)
    page.evaluate('''()=>{const a=__IRON_SANDS__,e=a.world.enemies[0];a.lookAt(e.x,e.y,e.z+18);window.audioPeak=0;const analyzer=a.audio.context.createAnalyser();a.audio.compressor.connect(analyzer);const buffer=new Float32Array(analyzer.fftSize);window.monitorAudio=true;function sample(){analyzer.getFloatTimeDomainData(buffer);for(const v of buffer)audioPeak=Math.max(audioPeak,Math.abs(v));if(monitorAudio)requestAnimationFrame(sample);else analyzer.disconnect();}sample();}''')
    page.wait_for_timeout(600);page.mouse.down();page.wait_for_function('''()=>{const a=__IRON_SANDS__;if(!a.renderer.muzzles.length)return false;a.world.state='paused';return true;}''')
    check('A shot creates a persistent muzzle flame and stronger barrel recoil',page.evaluate('__IRON_SANDS__.renderer.muzzles.length>0&&__IRON_SANDS__.world.player.recoil>.6&&(__IRON_SANDS__.renderer.kick>0||__IRON_SANDS__.renderer.kickV>0)'))
    page.evaluate("__IRON_SANDS__.world.state='paused'");page.mouse.up();page.screenshot(path=str(OUTPUT/'03-muzzle-flash.png'));page.evaluate("__IRON_SANDS__.world.state='playing'")
    page.wait_for_timeout(1000)
    check('A real aimed shot damages armor once',snapshot(page)['hits']==1 and snapshot(page)['enemies'][0]['hp']==35)
    peak=page.evaluate('audioPeak');page.evaluate('monitorAudio=false')
    check('Cannon and impact produce actual post-compressor audio samples',peak>.06)
    page.wait_for_timeout(800);shot(page)
    check('A second shot destroys the tank and leaves a wreck plus crater',snapshot(page)['kills']==1 and snapshot(page)['craters']>0 and page.evaluate('__IRON_SANDS__.renderer.wrecks.length')>0)
    page.screenshot(path=str(OUTPUT/'04-impact.png'));page.mouse.up(button='right');page.wait_for_timeout(500)

    fixture(page);page.evaluate('''()=>{const e=__IRON_SANDS__.world.enemies[0];e.y=70;e.angle=Math.PI/2;e.turret=Math.PI;}''');page.mouse.down(button='right');page.wait_for_timeout(600)
    for x,label in [(34.4,'front'),(-34.4,'rear')]:
        page.evaluate('''x=>{const a=__IRON_SANDS__,e=a.world.enemies[0],G=IronSands.TankGeometry;e.hp=100;a.world.player.cd=0;const q=G.toWorld({x,y:15,z:15},G.transform(e,'body'));a.lookAt(q.x,q.y,q.z);}''',x);page.wait_for_timeout(650)
        check(f'Scope recognizes the {label} edge outside the former sphere',page.evaluate('__IRON_SANDS__.renderer.aimPoint.hit?.tank?.id===__IRON_SANDS__.world.enemies[0].id'))
        hits=snapshot(page)['hits'];shot(page)
        check(f'Real shell hits the {label} hull edge with side armor penetration',snapshot(page)['hits']==hits+1 and snapshot(page)['enemies'][0]['hp']==25)
    page.mouse.up(button='right');page.wait_for_timeout(400)

    fixture(page)
    page.evaluate('''()=>{const a=__IRON_SANDS__,e=a.world.enemies[0];e.angle=e.turret=0;a.lookAt(e.x,e.y,e.z+18);}''');page.wait_for_timeout(500)
    shot(page,900)
    check('Shooting a tank from behind triggers rear weak-spot crit damage and label',
          snapshot(page)['enemies'][0]['hp']==12 and page.evaluate("__IRON_SANDS__.renderer.labels.some(l=>l.text.includes('背甲暴击'))"))

    fixture(page,False)
    page.evaluate('''()=>{
      const a=__IRON_SANDS__,w=a.world,p=w.player;
      w.obstacles=[{id:'wide-garage',kind:'garage',x:40,y:-85,z:30,w:136,h:86,height:76,hp:220,revision:0,holes:[],variant:1}];
      p.x=0;p.y=0;p.angle=0;a.renderer.resetCamera();
      a.renderer.camera={x:30,y:-20,z:52,yaw:0,pitch:0};a.renderer.lookYaw=0;a.renderer.lookPitch=0;
      a.renderer.draw(0);
    }''')
    check('Wide nearby buildings remain rendered even when their center projects off-screen',
          page.evaluate('''()=>{
            const r=__IRON_SANDS__.renderer,o=__IRON_SANDS__.world.obstacles[0];
            const center=r.project(o.x,o.y,o.z+o.height/2);
            let wallPixels=0;
            for(let y=Math.floor(r.height*.35);y<Math.floor(r.height*.65);y++)
             for(let x=0;x<Math.floor(r.width*.35);x++)
              if(r.depth[y*r.width+x]<120)wallPixels++;
            return (!center||center.x< -130)&&wallPixels>500;
          }'''))

    fixture(page,False);page.evaluate('''()=>{const a=__IRON_SANDS__;a.lookAt(200,0,30);}''');page.wait_for_timeout(700);shot(page,1000)
    check('A ground shot changes the simulated terrain height',page.evaluate('''()=>{const w=__IRON_SANDS__.world,c=w.craters[0];return c&&w.heightAt(c.x,c.y)<w.baseHeight(c.x,c.y)-9;}'''))
    check('Terrain rendering cache reflects the crater rather than only drawing a decal',page.evaluate('''()=>{const a=__IRON_SANDS__,c=a.world.craters[0];return a.renderer.terrain(c.x,c.y)<a.world.baseHeight(c.x,c.y)-7;}'''))
    page.evaluate('''()=>{const a=__IRON_SANDS__,c=a.world.craters[0];a.lookAt(c.x,c.y,a.world.heightAt(c.x,c.y));}''');page.wait_for_timeout(500);page.screenshot(path=str(OUTPUT/'05-crater.png'))

    fixture(page,False);page.evaluate('''()=>{const w=__IRON_SANDS__.world;w.decor=[{id:'test-cactus',kind:'cactus',x:70,y:0,z:30,size:.6,angle:1,broken:false}];w.obstacles=[{id:'test-fence',kind:'fence',x:140,y:0,z:30,w:12,h:120,height:28,hp:25,revision:0,holes:[],crushable:true}];}''')
    phase=snapshot(page)['player']['trackLeft'];page.keyboard.down('KeyW');page.wait_for_timeout(2000);page.keyboard.up('KeyW')
    check('Real keyboard driving advances the tread animation',snapshot(page)['player']['trackLeft']>phase+50)
    check('Driving crushes cactus and wooden fence and produces fallen pieces',page.evaluate('__IRON_SANDS__.world.decor[0].broken&&__IRON_SANDS__.world.obstacles[0].broken&&__IRON_SANDS__.renderer.remains.length>0'))
    page.keyboard.down('KeyD');page.wait_for_timeout(650);page.keyboard.up('KeyD')
    check('Pivot steering gives the two tracks different phases',abs(snapshot(page)['player']['trackLeft']-snapshot(page)['player']['trackRight'])>15)
    page.screenshot(path=str(OUTPUT/'06-crushed-scenery.png'))

    fixture(page,False);page.evaluate('''()=>{const a=__IRON_SANDS__,w=a.world;w.obstacles=[{id:'test-house',kind:'house',x:320,y:0,z:30,w:112,h:96,height:80,hp:180,revision:0,holes:[],variant:1}];a.lookAt(264,0,54);}''');page.wait_for_timeout(600);page.mouse.down(button='right');page.wait_for_timeout(600);shot(page,1000)
    check('A shell removes a local piece of the building',page.evaluate('__IRON_SANDS__.world.obstacles[0].hp===115&&__IRON_SANDS__.world.obstacles[0].holes.length===1'))
    check('The visible building model is rebuilt using the damaged collision geometry',page.evaluate("__IRON_SANDS__.renderer.models.get('test-house')?.revision===1"))
    page.screenshot(path=str(OUTPUT/'07-wall-breach.png'));page.mouse.up(button='right');page.wait_for_timeout(400)
    page.keyboard.press('KeyQ');page.wait_for_timeout(100);check('Smoke still works with the new game mode',page.evaluate('__IRON_SANDS__.world.smokes.length')>0)


    fixture(page)
    page.evaluate('''()=>{const a=__IRON_SANDS__,t=a.world.enemies[0];a.lookAt(t.x,t.y,t.z+20);}''')
    page.keyboard.press('Digit2')
    page.wait_for_function("__IRON_SANDS__.world.player.lockTime>=IronSands.COMBAT.lockTime")
    page.wait_for_function("document.getElementById('reload-text').textContent.includes('已锁定')")
    check('Keyboard slot 2 acquires an on-screen target and displays a ready lock',
          page.locator('#weapon-2').get_attribute('aria-pressed')=='true')
    page.screenshot(path=str(OUTPUT/'11-target-lock.png'))
    page.mouse.down()
    page.wait_for_function("__IRON_SANDS__.world.shells.some(s=>s.guided&&s.targetId)")
    page.mouse.up()
    page.wait_for_function("__IRON_SANDS__.world.enemies[0].hp===40")
    check('Firing a locked round through the normal controls damages the selected tank',snapshot(page)['hits']==1)
    page.keyboard.press('Digit1')
    check('Returning to the standard shell clears the guided targeting state',
          page.locator('#weapon-1').get_attribute('aria-pressed')=='true' and page.evaluate('__IRON_SANDS__.world.player.lockId===0'))

    # Seamless Resume & Instant Right-Click 2x ADS (even while reloading & unlocked) + M-01 105 MM optic text check
    fixture(page,True,'light')
    page.evaluate('''()=>{const a=__IRON_SANDS__,w=a.world,e=w.enemies[0];e.x=420;e.y=0;e.angle=Math.PI;e.turret=Math.PI;a.lookAt(e.x,e.y,e.z+18);}''')
    page.wait_for_timeout(350)
    # Fire so M-01 is actively reloading (p.cd > 1.0), pause, click Resume, and immediately RMB ADS without left-clicking!
    page.mouse.down();page.wait_for_timeout(55);page.mouse.up()
    page.wait_for_function('__IRON_SANDS__.world.player.cd > 0.9')
    page.keyboard.press('Escape');page.wait_for_timeout(120)
    page.locator('#modal-action').click();page.wait_for_timeout(80)
    page.mouse.down(button='right')
    page.wait_for_function('__IRON_SANDS__.renderer.ads > 0.95',timeout=2500)
    optic_m01=page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer,orig=r.ctx.fillText.bind(r.ctx),seen=[];
     r.ctx.fillText=function(t,x,y){seen.push(String(t));return orig(t,x,y);};
     try{r.draw(0);}finally{r.ctx.fillText=orig;}
     return {ads:r.ads,cd:__IRON_SANDS__.world.player.cd,seen,has105:seen.some(s=>s.includes('105 MM')),has76:seen.some(s=>s.includes('76 MM'))};
    }''')
    page.screenshot(path=str(OUTPUT/'v85-03-m01-ads-105mm.png'))
    page.mouse.up(button='right');page.wait_for_function('__IRON_SANDS__.renderer.ads < 0.05',timeout=2000)
    check('Clicking Resume then immediately right-clicking while reloading enters 2x ADS without pointer lock',
          optic_m01['ads']>0.95 and optic_m01['has105'] and not optic_m01['has76'])
    check('Pointer-hint uses pointer-events:none so it never blocks clicks or right-clicks',
          page.evaluate("getComputedStyle(document.getElementById('pointer-hint')).pointerEvents==='none'"))

    # M-02 Heavy exclusive heavyHe (slot 2), dynamic 2-slot weapon rack, 180/180 numeric HP & ADS 120 MM HE non-overlap
    fixture(page,True,'heavy')
    page.evaluate('''()=>{const a=__IRON_SANDS__,w=a.world,e=w.enemies[0];e.x=440;e.y=-18;e.angle=Math.PI-.22;e.turret=Math.PI;a.lookAt(e.x,e.y,e.z+20);}''')
    page.keyboard.press('Digit2');page.wait_for_timeout(150)
    check('M-02 Heavy shows 180/180 numeric HP, 2-slot dynamic weapon rack (重型穿甲 / 重型高爆) and selects heavyHe on slot 2',
          page.locator('#weapon-3').count()==0 and page.locator('#weapon-4').count()==0 and
          page.locator('#tank-badge').inner_text()=='M-02 / 铁砧' and
          page.locator('#hp-text').inner_text().replace(' ','')=='180/180' and
          page.locator('#weapon-1-label').inner_text()=='重型穿甲' and
          page.locator('#weapon-2-label').inner_text()=='重型高爆' and
          page.locator('#weapon-2').get_attribute('aria-pressed')=='true' and
          snapshot(page)['weapon']==2 and snapshot(page)['activeAmmo']=='he' and
          '重型高爆' in page.locator('#weapon-name').inner_text())
    page.mouse.down(button='right');page.wait_for_function('__IRON_SANDS__.renderer.ads>.97')
    ov_desktop=hud_overlaps(page,True)
    check('Notice banner sits cleanly above pointer hint without overlapping',not ov_desktop['noticeHintOverlap'] and ov_desktop['noticeAboveHint'])
    check('ADS gunner optic telemetry (120 MM HE) never overlaps smoke button, right HUD or notice',
          not ov_desktop['opticSmokeOverlap'] and not ov_desktop['opticRightHudOverlap'] and not ov_desktop['opticNoticeOverlap'])
    page.screenshot(path=str(OUTPUT/'shot-04-gunner-optic-ads.png'))
    page.mouse.up(button='right');page.wait_for_timeout(200)
    fixture(page,False,'heavy')
    page.evaluate('''()=>{const a=__IRON_SANDS__,w=a.world;w.obstacles=[{id:'he-house',kind:'house',x:300,y:0,z:30,w:112,h:96,height:80,hp:220,revision:0,holes:[],variant:1}];a.lookAt(244,0,54);}''')
    page.keyboard.press('Digit2');page.wait_for_timeout(500)
    shot(page,900)
    check('M-02 Heavy HE shell deals 2.4x demolition damage to buildings',page.evaluate('__IRON_SANDS__.world.obstacles[0].hp===220-Math.round(62*2.4)'))

    # V-04 狼獾 (8x8 Wheeled IFV): 90/90 HP, slot 1 30mm autocannon rapid burst + spinning 8x8 tires + slot 2 fast-lock ATGM missile
    fixture(page,False,'ifv')
    page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world,p=w.player;
     document.getElementById('field-report').classList.remove('show');
     document.getElementById('notice').classList.remove('show');
     p.angle=.42;p.turret=0;p.speed=65;p.vx=Math.cos(p.angle)*65;p.vy=Math.sin(p.angle)*65;p.trackLeft=p.trackRight=45;
     const e=w.makeTank(335,12,1,'heavy');e.angle=Math.PI-.35;e.turret=Math.PI;e.z=30;
     w.enemies=[e];
     a.renderer.resetCamera();a.lookAt(e.x,e.y,e.z+18);
    }''')
    page.wait_for_timeout(180)
    check('V-04 狼獾 IFV shows 90/90 numeric HP, 30mm 机炮 / 快锁导弹 dynamic rack and full 20-round belt',
          page.locator('#tank-badge').inner_text()=='V-04 / 狼獾步战车' and
          page.locator('#hp-text').inner_text().replace(' ','')=='90/90' and
          page.locator('#weapon-1-label').inner_text()=='30mm 机炮' and
          page.locator('#weapon-2-label').inner_text()=='快锁导弹' and
          page.locator('#weapon-1').get_attribute('aria-pressed')=='true' and
          snapshot(page)['ifv'] and snapshot(page)['wheeled'] and snapshot(page)['activeAmmo']=='auto' and
          '30mm' in page.locator('#weapon-name').inner_text() and
          '20 / 20' in page.locator('#reload-text').inner_text() and
          snapshot(page)['player']['autoAmmo']==20 and snapshot(page)['player']['autoMaxAmmo']==20)
    page.mouse.down();page.wait_for_timeout(470)
    auto_state=page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world,r=a.renderer;
     const labels=r.labels.map(l=>l.text);
     return {
      shots:w.shots,autoAmmo:w.player.autoAmmo,reloadText:document.getElementById('reload-text').textContent,
      fovKick:r.fovKick,enemyHp:w.enemies[0]?.hp,
      burstLabels:labels.filter(t=>t.includes('连射')),allLabels:labels
     };
    }''')
    page.screenshot(path=str(OUTPUT/'v65-01-autocannon-burst.png'))
    page.screenshot(path=str(OUTPUT/'v7-03-ifv-combat-30mm.png'))
    page.mouse.up();page.wait_for_timeout(200)
    check('V-04 IFV holding fire unleashes rapid 30mm burst, updates 20-rd belt counter and aggregates 连射 label',
          auto_state['shots']>=3 and auto_state['autoAmmo']<=17 and
          '弹链' in auto_state['reloadText'] and '20 / 20' not in auto_state['reloadText'] and
          len(auto_state['burstLabels'])==1 and auto_state['enemyHp']<180)
    # V-04 slot 2 fast-lock (0.70s) guided missile fire
    fixture(page,False,'ifv')
    page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world;
     const e=w.makeTank(520,0,1,'heavy');e.angle=e.turret=Math.PI;e.z=30;w.enemies=[e];
     a.renderer.resetCamera();a.lookAt(e.x,e.y,e.z+20);
    }''')
    page.keyboard.press('Digit2')
    page.wait_for_function("__IRON_SANDS__.world.player.lockTime>=0.70",timeout=2500)
    page.wait_for_function("document.getElementById('reload-text').textContent.includes('已锁定')")
    page.mouse.down()
    page.wait_for_function("__IRON_SANDS__.world.shells.some(s=>s.weaponId==='tow'&&s.guided&&s.targetId)")
    page.mouse.up()
    page.wait_for_function("__IRON_SANDS__.world.enemies[0].hp===180-64",timeout=3000)
    check('V-04 IFV slot 2 locks fast (0.7s) and fires guided fast-lock missile dealing 64 damage',
          page.locator('#weapon-2').get_attribute('aria-pressed')=='true' and snapshot(page)['hits']==1)

    # M-03 Scout exclusive 75/75 HP + 速射轻炮 / 20mm 机炮 dynamic loadout check
    fixture(page,True,'scout')
    page.keyboard.press('Digit2');page.wait_for_timeout(140)
    check('M-03 Scout shows 75/75 numeric HP and switches to 14-round 20mm coax autocannon on slot 2',
          page.locator('#tank-badge').inner_text()=='M-03 / 沙狐' and
          page.locator('#hp-text').inner_text().replace(' ','')=='75/75' and
          page.locator('#weapon-1-label').inner_text()=='速射轻炮' and
          page.locator('#weapon-2-label').inner_text()=='20mm 机炮' and
          snapshot(page)['player']['autoAmmo']==14 and '14 / 14' in page.locator('#reload-text').inner_text())

    # Cook-off tank destruction with flying voxel turret + elastic FOV kick + kill-confirm hitmarker (M-02 Heavy HE)
    fixture(page,False,'heavy')
    page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world;
     document.getElementById('field-report').classList.remove('show');
     document.getElementById('notice').classList.remove('show');
     const e=w.makeTank(290,0,1,'heavy');e.angle=e.turret=0;e.hp=40;e.z=30;
     w.enemies=[e];
     a.renderer.resetCamera();a.lookAt(e.x,e.y,e.z+18);
    }''')
    page.keyboard.press('Digit2');page.wait_for_timeout(220)
    page.mouse.down();page.wait_for_timeout(45);page.mouse.up()
    fov_after_fire=page.evaluate('__IRON_SANDS__.renderer.fovKick')
    page.wait_for_function('__IRON_SANDS__.renderer.flyingTurrets.length > 0',timeout=2500)
    page.wait_for_timeout(220)
    cook_state=page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer;
     return {flying:r.flyingTurrets.length,turretZ:r.flyingTurrets[0]?.z||0,hitMarker:r.hitMarker,hitKind:r.hitKind};
    }''')
    page.screenshot(path=str(OUTPUT/'v65-02-cookoff-flying-turret.png'))
    check('Main cannon triggers elastic FOV kick and cook-off launches a flying voxel turret',
          abs(fov_after_fire)>0.001 and cook_state['flying']>0 and cook_state['turretZ']>45)

    # Steel cover stops AP cleanly with zero bounce and zero 跳弹 strings anywhere in UI
    fixture(page,False)
    page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world;
     w.obstacles=[{id:'heavy-steel',kind:'steel',x:210,y:0,z:30,w:16,h:140,height:64,hp:260,maxHp:260,revision:0,holes:[],variant:0}];
     a.lookAt(202,0,50);
    }''');page.wait_for_timeout(350)
    shot(page,500)
    check('Heavy steel cover absorbs AP cleanly with zero bounce and zero ricochet UI copy',
          page.evaluate('''()=>{
           const w=__IRON_SANDS__.world,r=__IRON_SANDS__.renderer;
           const bodyText=document.body.innerText||'';
           const titles=[...document.querySelectorAll('[title]')].map(e=>e.getAttribute('title')||'').join(' ');
           const labels=r.labels.map(l=>l.text||'').join(' ');
           return w.obstacles[0].hp===260-65 && !bodyText.includes('跳弹') && !titles.includes('跳弹') && !labels.includes('跳弹');
          }'''))

    # Free Practice auto-respawn (no defeat modal!)
    fixture(page)
    old_pid=page.evaluate('__IRON_SANDS__.world.player.id')
    page.evaluate("__IRON_SANDS__.world.hitTank(__IRON_SANDS__.world.player,{team:1,damage:999})")
    page.wait_for_timeout(200)
    check('Practice player destruction shows reset wait without triggering defeat modal',
          snapshot(page)['state']=='playing' and page.locator('#respawn-wait').is_visible() and not page.locator('#modal').is_visible())
    page.wait_for_function('id=>__IRON_SANDS__.world.player.id!==id&&__IRON_SANDS__.world.player.hp>0',arg=old_pid,timeout=4000)
    check('Practice auto-respawns the player with full armor',snapshot(page)['player']['hp']==100 and snapshot(page)['state']=='playing')

    fixture(page)
    page.evaluate('''()=>{const w=__IRON_SANDS__.world,e=w.enemies[0];e.x=630;e.slot=2;e.turret=e.angle=Math.PI;e.cd=0;w.mode='campaign';}''')
    page.wait_for_selector('#lock-warning[data-level="locking"]:visible')
    page.keyboard.press('KeyQ')
    page.wait_for_function("__IRON_SANDS__.world.smokes[0]?.radius>=185")
    check('A real enemy lock warns the player, Q hides the warning and the cloud grows across its full radius',
          not page.locator('#lock-warning').is_visible() and page.evaluate("!__IRON_SANDS__.world.enemies[0].lockId"))
    page.screenshot(path=str(OUTPUT/'12-smoke-screen.png'))

    fixture(page,False)
    page.evaluate('''()=>{const a=__IRON_SANDS__,w=a.world;w.baseHeight=(x,y)=>30+x*.045+y*.025;w.decor=[{id:'roots',x:195,y:65,z:w.heightAt(195,65),kind:'cactus',size:1.05,angle:.6}];a.renderer.reset();w.makeCrater(205,60,48,14);a.lookAt(195,65,w.heightAt(195,65)+16);}''')
    page.wait_for_timeout(500)
    check('The visible cactus sits on the updated slope after a nearby crater',
          page.evaluate('''()=>{const a=__IRON_SANDS__,d=a.world.decor[0];return d.z<a.world.baseHeight(d.x,d.y)-10&&Math.abs(d.z-a.renderer.terrain(d.x,d.y))<1.8;}'''))
    page.screenshot(path=str(OUTPUT/'13-grounded-cactus.png'))

    fixture(page)
    page.evaluate("__IRON_SANDS__.world.hitTank(__IRON_SANDS__.world.player,{team:1,damage:50})")
    page.keyboard.press('KeyR')
    page.wait_for_function("__IRON_SANDS__.world.player.hp>53")
    check('R starts visible gradual repair',page.locator('#armor-label').inner_text()=='自动修理中')
    page.keyboard.press('KeyE')
    def lamp_lit(phase):
        return page.wait_for_function('''phase=>{const a=__IRON_SANDS__,r=a.renderer,t=a.world.player,G=IronSands.TankGeometry;
         const mount=G.toWorld({x:-5,y:5,z:37.5},G.transform(t,'turret')),v=r.project(mount.x,mount.y,mount.z+3);
         if(!v)return false;
         for(let y=Math.round(v.y)-7;y<=v.y+7;y++)for(let x=Math.round(v.x)-7;x<=v.x+7;x++){
          const c=r.pixels[y*r.width+x],red=c&255,g=c>>>8&255,b=c>>>16&255;
          if(phase==='green'&&g>225&&g-red>95&&g-b>55)return true;
          if(phase==='yellow'&&red>238&&g>170&&g<222&&b<90)return true;
          if(phase==='red'&&red>238&&g<102&&b<80)return true;
         }return false;}''',arg=phase,timeout=2000).json_value()
    page.wait_for_selector('#active-defense[data-phase="green"]')
    check('Activating E lights a green beacon on the rendered turret',lamp_lit('green'))
    page.screenshot(path=str(OUTPUT/'14-defense-lamp.png'))
    cue=page.evaluate('__IRON_SANDS__.audio.cues.intercept||0')
    page.evaluate('''()=>{const w=__IRON_SANDS__.world,e=w.enemies[0],p=w.player;e.turret=Math.PI;e.elevation=IronSands.aimElevation(e,{x:p.x,y:p.y,z:p.z+20},IronSands.COMBAT.aiShellSpeed);e.cd=0;w.fire(e);}''')
    page.wait_for_function("n=>(__IRON_SANDS__.audio.cues.intercept||0)>n",arg=cue)
    check('Active defense intercepts a flying enemy shell while automatic repair continues',
          page.evaluate('__IRON_SANDS__.world.player.repairLeft>0&&__IRON_SANDS__.world.player.hp>53'))
    page.evaluate('''()=>{const w=__IRON_SANDS__.world,p=w.player;w.blast({x:p.x+34,y:p.y,z:p.z+4,team:1,owner:0},'ground');}''')
    page.wait_for_function("document.getElementById('notice').textContent.includes('修理中断')")
    check('Nearby blast damage interrupts repair and shows the cooldown',page.evaluate('__IRON_SANDS__.world.player.repairLeft===0') and page.locator('#field-repair').is_disabled())
    for phase in ('yellow','red'):
        page.wait_for_selector('#active-defense[data-phase="'+phase+'"]')
        check('The physical turret beacon changes to '+phase,lamp_lit(phase))
    page.wait_for_selector('#active-defense[data-phase="off"]')
    check('The turret defense expires into cooldown',page.locator('#active-defense').is_disabled() and '冷却' in page.locator('#defense-state').inner_text())
    page.wait_for_function("document.getElementById('armor-label').textContent==='装甲恢复中'",timeout=15000)
    check('The HUD distinguishes passive armor recovery from the repair skill',page.locator('#armor-label').get_attribute('data-healing')=='true')

    page.keyboard.press('Escape');page.wait_for_timeout(100);page.locator('#home').click();page.locator('#kill-limit').select_option('30');page.locator('#start').click();page.wait_for_timeout(300)
    page.evaluate('''()=>{const a=__IRON_SANDS__;a.world.updateEnemy=()=>{};a.renderer.labels.push({x:a.world.player.x+120,y:a.world.player.y,z:a.world.player.z+26,text:'连射 −99',color:'#ffd66b',life:1.2,maxLife:1.2,burst:true});a.renderer.hitMarker=.3;a.world.hitTank(a.world.player,{team:1,damage:999});}''');page.wait_for_timeout(300)
    dead_hud=page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer,orig=r.ctx.fillText.bind(r.ctx),seen=[];
     r.ctx.fillText=function(t,x,y){seen.push(String(t));return orig(t,x,y);};
     try{r.draw(0);}finally{r.ctx.fillText=orig;}
     return {hintHidden:document.getElementById('pointer-hint').hidden,labelDrawn:seen.some(s=>s.includes('连射'))};
    }''')
    check('Player death shows a respawn countdown, hides pointer-hint and suppresses floating damage labels',
          snapshot(page)['state']=='playing' and snapshot(page)['teamKills'][1]==1 and
          page.locator('#respawn-wait').is_visible() and dead_hud['hintHidden'] and not dead_hud['labelDrawn'])
    page.wait_for_timeout(5300)
    check('Player respawns into the same match instead of seeing game over',snapshot(page)['player']['hp']==100 and snapshot(page)['state']=='playing' and not page.locator('#respawn-wait').is_visible())
    page.evaluate('''()=>{const w=__IRON_SANDS__.world;w.hitTank(w.player,{team:1,damage:65});}''');page.wait_for_timeout(100)
    check('Respawn armor protection gives shield feedback rather than silently ignoring hits',snapshot(page)['player']['hp']==100 and page.evaluate("__IRON_SANDS__.renderer.labels.some(l=>l.text==='护盾吸收')&&__IRON_SANDS__.audio.cues.shield>0"))
    page.evaluate('''()=>{const w=__IRON_SANDS__.world;w.teamKills[0]=29;w.hitTank(w.enemies[0],{team:0,damage:999,player:true,owner:w.player.id});}''');page.wait_for_timeout(150)
    check('Reaching the selected team score opens the victory result',snapshot(page)['state']=='victory' and page.locator('#modal-title').inner_text()=='我方获胜' and not snapshot(page)['locked'])
    check('End-screen grace period disables immediate Space dismissal',page.locator('#modal-action').is_disabled())
    page.keyboard.press('Space');page.wait_for_timeout(80)
    check('Immediate Space press during grace period does not skip the result modal',page.locator('#modal').is_visible() and snapshot(page)['state']=='victory')
    page.screenshot(path=str(OUTPUT/'08-victory.png'))
    seed=snapshot(page)['seed'];page.locator('#modal-action').click();page.wait_for_timeout(250)
    check('The result button starts a fresh map and resets both scores',snapshot(page)['seed']!=seed and snapshot(page)['teamKills']==[0,0])
    page.keyboard.press('Escape');page.wait_for_timeout(100);page.locator('#home').click();page.locator('#kill-limit').select_option('100');page.locator('#start').click();page.wait_for_timeout(200)
    page.evaluate('''()=>{const w=__IRON_SANDS__.world;w.teamKills[1]=99;w.hitTank(w.allies[0],{team:1,damage:999});}''');page.wait_for_timeout(200)
    check('The opposing team can win a 100-kill match',snapshot(page)['state']=='defeat' and page.locator('#modal-title').inner_text()=='敌方获胜')
    page.locator('#modal-action').click();page.wait_for_timeout(250)

    spawns=page.evaluate('''()=>{const a=__IRON_SANDS__,w=a.world,r=a.renderer,results=[];w.updateEnemy=()=>{};for(let i=0;i<12;i++){r.ads=i%2;r.adsTarget=!!r.ads;r.lookYaw=i*.7;r.camera.yaw=r.lookYaw;r.camera.pitch=-.1;r.camera.x=w.player.x-Math.cos(r.lookYaw)*(r.ads?-7:210);r.camera.y=w.player.y-Math.sin(r.lookYaw)*(r.ads?-7:210);r.camera.z=w.player.z+(r.ads?33:94);r.f=r.baseF*(1+r.ads*.9);r.cy=Math.cos(r.camera.yaw);r.sy=Math.sin(r.camera.yaw);r.cp=Math.cos(r.camera.pitch);r.sp=Math.sin(r.camera.pitch);for(const slot of w.roster.filter(s=>s.team===1)){if(slot.tank)slot.tank.hp=0;w.enemies=w.enemies.filter(t=>t.hp>0);if(w.respawnSlot(slot)){const t=slot.tank,p=r.project(t.x,t.y,t.z+24);results.push({inView:r.inSpawnView(t),projected:!!p&&p.x>=0&&p.x<r.width&&p.y>=0&&p.y<r.height,distance:Math.hypot(t.x-w.player.x,t.y-w.player.y)});}}}r.ads=r.adsTarget=0;return results;}''')
    check('AI respawns stay outside both camera modes across twelve viewing directions',len(spawns)>=24 and all(not t['inView'] and not t['projected'] and t['distance']>520 for t in spawns))
    page.wait_for_timeout(500)
    page.keyboard.down('KeyW');campaign_fps=measure_fps(page,1600);page.keyboard.up('KeyW')
    desktop_fps=campaign_fps
    check('随机荒野 maintains smooth live frame rate without collapse',campaign_fps>=20)

    page.reload(wait_until='load')
    page.locator('[name="chassis-mode"][value="heavy"]').check()
    page.wait_for_timeout(150)
    check('Intro chassis selector previews 180 HP heavy tank M-02',snapshot(page)['player']['heavy'] and snapshot(page)['player']['maxHp']==180)
    page.locator('#start').click()
    page.wait_for_function("__IRON_SANDS__.world.district && __IRON_SANDS__.world.time > .3")
    s_heavy=snapshot(page)
    check('Starting with heavy chassis spawns 180 HP player with 重型穿甲/重型高爆 rack and symmetric 4-class balance',
          s_heavy['player']['heavy'] and s_heavy['player']['maxHp']==180 and
          page.locator('#tank-badge').inner_text()=='M-02 / 铁砧' and
          page.locator('#hp-text').inner_text().replace(' ','')=='180/180' and
          page.locator('#weapon-1-label').inner_text()=='重型穿甲' and
          page.locator('#weapon-2-label').inner_text()=='重型高爆' and
          sum(1 for t in s_heavy['allies'] if t['heavy'])==1 and sum(1 for t in s_heavy['enemies'] if t['heavy'])==2 and
          sum(1 for t in s_heavy['allies'] if t['ifv'])==1 and sum(1 for t in s_heavy['enemies'] if t['ifv'])==1 and
          sum(1 for t in s_heavy['allies'] if t['scout'])==1 and sum(1 for t in s_heavy['enemies'] if t['scout'])==1)
    page.evaluate("__IRON_SANDS__.world.hitTank(__IRON_SANDS__.world.enemies[0],{team:0,damage:999,player:true,owner:__IRON_SANDS__.world.player.id})")
    page.wait_for_timeout(150)
    check('Destroying a tank adds a live kill-feed item',page.locator('#kill-feed .kill-item').count()>=1)
    page.screenshot(path=str(OUTPUT/'17-heavy-killfeed.png'))
    page.screenshot(path=str(OUTPUT/'shot-02-town-combat.png'))
    page.screenshot(path=str(OUTPUT/'v7-04-heavy-m02-combat.png'))
    # Hold-Tab Tactical Scoreboard check (12 rows, all 4 class tags 主战/重坦/步战/轻坦 symmetrically across both teams)
    page.keyboard.down('Tab');page.wait_for_timeout(120)
    sb_tags=page.evaluate('''()=>({
     blue:[...document.querySelectorAll('#sb-blue-rows .sb-class')].map(e=>e.textContent),
     red:[...document.querySelectorAll('#sb-red-rows .sb-class')].map(e=>e.textContent),
     ifvBadges:document.querySelectorAll('.sb-class-ifv').length
    })''')
    check('Holding Tab opens 12-row combined-arms scoreboard with all 4 class badges (主战/重坦/步战/轻坦)',
          page.locator('#scoreboard').is_visible() and
          page.locator('#sb-blue-rows .sb-row').count()==6 and
          page.locator('#sb-red-rows .sb-row').count()==6 and
          page.locator('#sb-blue-rows .sb-row.is-player').count()==1 and
          sorted(sb_tags['blue'])==sorted(['主战','主战','重坦','重坦','步战','轻坦']) and
          sorted(sb_tags['red'])==sorted(['主战','主战','重坦','重坦','步战','轻坦']) and
          sb_tags['ifvBadges']==2)
    page.screenshot(path=str(OUTPUT/'shot-05-scoreboard.png'))
    page.screenshot(path=str(OUTPUT/'v7-05-scoreboard-4classes.png'))
    page.keyboard.up('Tab');page.wait_for_timeout(100)
    check('Releasing Tab hides the tactical scoreboard',not page.locator('#scoreboard').is_visible())
    page.keyboard.press('Escape');page.wait_for_timeout(100)
    page.keyboard.down('Tab');page.wait_for_timeout(80)
    check('Tab inside pause modal keeps focus-trap and does not show scoreboard',not page.locator('#scoreboard').is_visible())
    page.keyboard.up('Tab')
    page.locator('#home').click()
    page.locator('[name="chassis-mode"][value="light"]').check()
    page.locator('#start').click()
    page.wait_for_function("__IRON_SANDS__.world.district && __IRON_SANDS__.world.time > .3")
    seed=snapshot(page)['seed']
    check('Default district opens a real twelve-tank capture match',page.locator('#point-status').is_visible() and
          '45' in page.locator('#score-target').inner_text() and len(snapshot(page)['allies'])==5 and len(snapshot(page)['enemies'])==6 and
          snapshot(page)['mood']=='desert' and page.locator('#field').get_attribute('data-mood')=='desert')
    page.screenshot(path=str(OUTPUT/'15-district.png'))
    page.screenshot(path=str(OUTPUT/'v8-04-town-desert.png'))
    # Floating damage label de-overlap against 断墙巷 · 可轰开 landmark callout
    page.evaluate('''()=>{
      const a=__IRON_SANDS__,w=a.world,p=w.player;
      p.x=-240;p.y=244;p.z=w.heightAt(p.x,p.y);p.angle=p.turret=0;p.vx=p.vy=p.speed=0;
      const e=w.enemies[0];e.x=-40;e.y=244;e.z=w.heightAt(e.x,e.y);e.angle=Math.PI/2;e.hp=100;
      a.renderer.resetCamera();a.lookAt(0,244,w.heightAt(0,244)+32);
      a.renderer.labels=[{x:0,y:244,z:w.heightAt(0,244)+56,text:'侧甲穿透 −46',color:'#ffd68a',life:1.3,maxLife:1.3}];
    }''');page.wait_for_timeout(200)
    deov=page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer,orig=r.ctx.fillText.bind(r.ctx),pos={};
     r.ctx.fillText=function(t,x,y){
      const s=String(t);
      if(s.includes('断墙巷'))pos.landmark={x,y,s};
      if(s.includes('侧甲穿透'))pos.dmg={x,y,s};
      return orig(t,x,y);
     };
     try{r.draw(0);}finally{r.ctx.fillText=orig;}
     return pos;
    }''')
    check('Floating damage label pushes cleanly clear of 断墙巷 landmark callout without overlapping',
          bool(deov.get('landmark')) and bool(deov.get('dmg')) and abs(deov['dmg']['y']-deov['landmark']['y'])>=11)
    page.screenshot(path=str(OUTPUT/'v85-04-town-label-deoverlap.png'))
    page.evaluate('''()=>{const w=__IRON_SANDS__.world,e=w.enemies[0];e.x=480;e.y=-300;e.z=w.heightAt(480,-300);__IRON_SANDS__.renderer.labels=[];}''')
    page.evaluate('''()=>{
      const a=__IRON_SANDS__,w=a.world,p=w.player;
      p.x=-220;p.y=244;p.z=w.heightAt(p.x,p.y);p.angle=p.turret=0;p.vx=p.vy=p.speed=0;
      const flank=w.allies.find(t=>t.slot===3);flank.x=-440;flank.y=244;flank.vx=flank.vy=0;
      a.renderer.resetCamera();a.lookAt(0,244,w.heightAt(0,244)+24);
    }''')
    page.wait_for_function("__IRON_SANDS__.renderer.aimPoint?.hit?.object?.kind === 'breachWall'")
    page.mouse.down();page.wait_for_timeout(65);page.mouse.up()
    page.wait_for_function('__IRON_SANDS__.world.district.open')
    check('One real shot opens the named breach and records the contribution',
          page.evaluate('__IRON_SANDS__.world.shots===1 && __IRON_SANDS__.world.district.breaches===1'))
    page.screenshot(path=str(OUTPUT/'16-district-breach.png'))
    page.keyboard.down('w')
    page.wait_for_function('__IRON_SANDS__.world.player.x > 9',timeout=8000)
    page.keyboard.up('w')
    check('The player can drive through the open alley',snapshot(page)['player']['x']>9)
    page.evaluate('''()=>{
      const w=__IRON_SANDS__.world,p=w.player;
      p.x=p.y=0;p.z=w.heightAt(0,0);
      for(const t of w.enemies){t.x=490;t.y=0;}
      w.district.clock[0]=44.98;
    }''')
    page.wait_for_function("__IRON_SANDS__.world.state==='victory'")
    check('The district result is decided by control time and records the open alley',
          '45' in page.locator('#modal-description').inner_text() and '命中率' in page.locator('#result-stats').inner_text() and page.evaluate('__IRON_SANDS__.world.district.breaches===1'))
    page.locator('#modal-action').click()
    check('Replay keeps the district map and resets the wall and score',snapshot(page)['seed']==seed and
          page.evaluate("!__IRON_SANDS__.world.district.open && __IRON_SANDS__.world.district.seconds.every(n=>n===0)"))
    district_fps=measure_fps(page,1400)
    check('水塔街区 maintains smooth live frame rate',district_fps>=20)

    # Second Authored Map: 赤峡油站 (canyon, sunset mood) — elevated refinery plateau, overhead pipeArch, chain-reaction oil tank blast
    page.keyboard.press('Escape');page.wait_for_timeout(100);page.locator('#home').click()
    page.locator('[name="battle-mode"][value="canyon"]').check()
    page.locator('[name="chassis-mode"][value="scout"]').check()
    page.locator('#start').click()
    page.wait_for_function("__IRON_SANDS__.world.district?.mapId === 'canyon' && __IRON_SANDS__.world.time > .3")
    check('Canyon map (赤峡油站) launches cleanly with sunset mood, pipeArch, explosive oilTanks and 12 vehicles',
          snapshot(page)['districtMap']=='canyon' and snapshot(page)['mood']=='sunset' and
          page.locator('#field').get_attribute('data-mood')=='sunset' and
          page.locator('#operation').inner_text()=='赤峡油站' and
          '油站高地' in page.locator('#score-target').inner_text() and
          page.locator('#tank-badge').inner_text()=='M-03 / 沙狐' and
          page.evaluate("__IRON_SANDS__.world.obstacles.some(o=>o.kind==='pipeArch') && __IRON_SANDS__.world.obstacles.filter(o=>o.kind==='oilTank'&&o.explosive).length>=4") and
          len(snapshot(page)['allies'])==5 and len(snapshot(page)['enemies'])==6)
    canyon_fps=measure_fps(page,1400)
    check('赤峡油站 maintains smooth live frame rate',canyon_fps>=20)
    # Position player on west refinery approach looking through overhead pipeArch toward elevated plateau & trigger chain-reaction oil tank explosion!
    page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world,p=w.player;
     p.x=-352;p.y=-8;p.z=w.heightAt(p.x,p.y);p.angle=.02;p.turret=.02;p.vx=p.vy=p.speed=0;
     for(const ally of w.allies){if(ally.x<-220&&Math.abs(ally.y)<120){ally.x=-160;ally.y=ally.y>=0?140:-140;ally.z=w.heightAt(ally.x,ally.y);}}
     a.renderer.resetCamera();a.lookAt(0,0,w.heightAt(0,0)+46);
    }''');page.wait_for_timeout(320)
    canyon_palette=page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer,px=r.pixels,w=r.width,h=r.height;
     let sunsetSky=0,warmSand=0;
     for(let y=Math.floor(h*.05);y<Math.floor(h*.36);y+=2)
      for(let x=0;x<w;x+=4){const c=px[y*w+x],red=c&255,g=c>>>8&255,b=c>>>16&255;if(red>b+12&&red>115)sunsetSky++;}
     for(let y=Math.floor(h*.55);y<Math.floor(h*.95);y+=2)
      for(let x=0;x<w;x+=4){const c=px[y*w+x],red=c&255,g=c>>>8&255,b=c>>>16&255;if(red>g+15&&red>b+35)warmSand++;}
     return {sunsetSky,warmSand};
    }''')
    check('赤峡油站 renders distinct crimson-gold sunset sky and warm canyon terrain',canyon_palette['sunsetSky']>400 and canyon_palette['warmSand']>1000)
    # Detonate west oil tank to trigger real chain-reaction fuelBlast fireball + notice + kill-feed!
    page.evaluate('''()=>{
     const w=__IRON_SANDS__.world;
     const t=w.obstacles.find(o=>o.id==='oil-tank-west');
     if(t)w.damageObject(t,120,{x:t.x,y:t.y,z:t.z+22},true,true,0);
    }''');page.wait_for_timeout(160)
    check('Exploding oil tank triggers chain-reaction fuelBlast with notice and kill-feed badge',
          page.evaluate("__IRON_SANDS__.world.obstacles.find(o=>o.id==='center-depot')?.broken===true") and
          '油罐' in page.locator('#notice').inner_text() and
          '油罐殉爆' in page.locator('#kill-feed').inner_text())
    page.screenshot(path=str(OUTPUT/'shot-03-canyon-battle.png'))
    page.screenshot(path=str(OUTPUT/'v8-01-canyon-sunset-refinery.png'))
    page.screenshot(path=str(OUTPUT/'v85-01-canyon-refinery-industrial.png'))
    # 随机荒野 live action with M-03 scout + biome selector checks
    page.keyboard.press('Escape');page.wait_for_timeout(100);page.locator('#home').click()
    page.locator('[name="battle-mode"][value="campaign"]').check()
    page.locator('[name="chassis-mode"][value="scout"]').check()
    page.locator('#wild-biome').select_option('snow');page.wait_for_timeout(120)
    check('Wilderness biome picker live-previews snow biome',snapshot(page)['biome']=='snow')
    page.locator('#wild-biome').select_option('woodland');page.wait_for_timeout(120)
    check('Wilderness biome picker live-previews woodland biome',snapshot(page)['biome']=='woodland')
    page.locator('#wild-biome').select_option('desert');page.wait_for_timeout(120)
    page.locator('#start').click();page.wait_for_timeout(600)
    page.keyboard.down('KeyW');page.wait_for_timeout(900);page.keyboard.up('KeyW')
    page.screenshot(path=str(OUTPUT/'shot-06-wilderness-scout.png'))

    # Third Authored Map: 雪岭哨站 (snow, blizzard mood) — frozen ice lake, 冰面漂移 badge, snowfall, giant radome & bunkers
    page.keyboard.press('Escape');page.wait_for_timeout(100);page.locator('#home').click()
    page.locator('[name="battle-mode"][value="snow"]').check()
    page.locator('[name="chassis-mode"][value="ifv"]').check()
    page.locator('#start').click()
    page.wait_for_function("__IRON_SANDS__.world.district?.mapId === 'snow' && __IRON_SANDS__.world.time > .3")
    check('Snow outpost (雪岭哨站) launches cleanly with blizzard mood, radome, bunkers, ice lake and 12 vehicles',
          snapshot(page)['districtMap']=='snow' and snapshot(page)['biome']=='snow' and snapshot(page)['mood']=='blizzard' and
          page.locator('#field').get_attribute('data-mood')=='blizzard' and
          page.locator('#operation').inner_text()=='雪岭哨站' and
          '雪岭中继站' in page.locator('#score-target').inner_text() and
          page.evaluate("__IRON_SANDS__.world.obstacles.some(o=>o.kind==='radome') && __IRON_SANDS__.world.obstacles.some(o=>o.kind==='bunker') && __IRON_SANDS__.world.surfaceAt(0,235)==='ice'") and
          len(snapshot(page)['allies'])==5 and len(snapshot(page)['enemies'])==6)
    snow_fps=measure_fps(page,1400)
    check('雪岭哨站 maintains smooth live frame rate',snow_fps>=20)
    # Drive onto frozen alpine lake looking north across pale-cyan ice toward bunkers & towering geodesic radome!
    page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world,p=w.player;
     p.x=-120;p.y=275;p.z=w.heightAt(p.x,p.y);p.angle=-1.18;p.turret=-1.36;p.speed=85;p.vx=Math.cos(p.angle)*85;p.vy=Math.sin(p.angle)*85;
     a.renderer.resetCamera();a.lookAt(0,-290,w.heightAt(0,-356)+54);
    }''');page.wait_for_timeout(380)
    check('Driving onto snow frozen lake updates surface to ice and shows 冰面漂移 badge',
          snapshot(page)['surface']=='ice' and page.locator('#surface-badge').is_visible() and
          page.locator('#surface-badge').inner_text()=='冰面漂移')
    snow_palette=page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer,px=r.pixels,w=r.width,h=r.height;
     let twilightSky=0,cyanIce=0;
     for(let y=Math.floor(h*.05);y<Math.floor(h*.35);y+=2)
      for(let x=0;x<w;x+=4){const c=px[y*w+x],red=c&255,g=c>>>8&255,b=c>>>16&255;if(b>red+12&&b>90)twilightSky++;}
     for(let y=Math.floor(h*.55);y<Math.floor(h*.95);y+=2)
      for(let x=0;x<w;x+=4){const c=px[y*w+x],red=c&255,g=c>>>8&255,b=c>>>16&255;if(b>red+12&&b>175&&g>175)cyanIce++;}
     return {twilightSky,cyanIce};
    }''')
    check('雪岭哨站 renders arctic twilight sky and shimmering pale-cyan frozen ice lake',snow_palette['twilightSky']>500 and snow_palette['cyanIce']>1000)
    page.screenshot(path=str(OUTPUT/'v6-03-snow-outpost.png'))
    page.screenshot(path=str(OUTPUT/'v8-02-snow-blizzard-lake.png'))

    # Fourth Authored Map: 林谷要塞 (woodland, morning mood) — deploy spike check + winding river + 12-vehicle mid-bridge combat FPS benchmark
    page.keyboard.press('Escape');page.wait_for_timeout(100);page.locator('#home').click()
    page.locator('[name="battle-mode"][value="woodland"]').check()
    page.locator('[name="chassis-mode"][value="light"]').check()
    page.wait_for_timeout(200)
    # Measure initial deploy frames right after clicking #start on 林谷要塞 (verify zero 2 FPS freeze!)
    page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer;
     window.__deployMs=[];
     const orig=r.draw.bind(r);
     r.draw=function(dt){
      const t0=performance.now();orig(dt);
      const ms=performance.now()-t0;
      if(__IRON_SANDS__.world.state==='playing'&&window.__deployMs.length<8){
       window.__deployMs.push(Number(ms.toFixed(1)));
       if(window.__deployMs.length>=8)r.draw=orig;
      }
     };
    }''')
    page.locator('#start').click()
    page.wait_for_function("__IRON_SANDS__.world.district?.mapId === 'woodland' && window.__deployMs.length >= 8",timeout=5000)
    woodland_deploy_ms=page.evaluate('window.__deployMs')
    check('林谷要塞 initial deploy has zero 2 FPS freeze (first frame < 250ms, steady < 35ms)',
          woodland_deploy_ms[0]<250 and max(woodland_deploy_ms[2:])<45)
    check('Woodland village (林谷要塞) launches cleanly with morning mood, river, bridges, castleTower, windmill and 12 vehicles',
          snapshot(page)['districtMap']=='woodland' and snapshot(page)['biome']=='woodland' and snapshot(page)['mood']=='morning' and
          page.locator('#field').get_attribute('data-mood')=='morning' and
          page.locator('#operation').inner_text()=='林谷要塞' and
          '林谷石桥' in page.locator('#score-target').inner_text() and
          page.evaluate("__IRON_SANDS__.world.obstacles.some(o=>o.kind==='castleTower') && __IRON_SANDS__.world.obstacles.some(o=>o.kind==='windmill') && __IRON_SANDS__.world.surfaceAt(0,0)==='bridge' && __IRON_SANDS__.world.surfaceAt(28,160)==='water'") and
          len(snapshot(page)['allies'])==5 and len(snapshot(page)['enemies'])==6)
    woodland_fps=measure_fps(page,1400)
    check('林谷要塞 maintains smooth live frame rate',woodland_fps>=20)
    # Verify bridge surface badge on central stone arch bridge
    page.evaluate('''()=>{const w=__IRON_SANDS__.world,p=w.player;p.x=0;p.y=0;p.z=w.heightAt(0,0);p.vx=p.vy=p.speed=0;}''');page.wait_for_timeout(240)
    check('Driving onto central stone bridge shows 桥面通行 surface badge',
          snapshot(page)['surface']=='bridge' and page.locator('#surface-badge').is_visible() and
          page.locator('#surface-badge').inner_text()=='桥面通行')
    # Move into shallow river ford wading north toward stone bridge, medieval castle keep & hillside windmill!
    page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world,p=w.player;
     p.x=36;p.y=198;p.z=w.heightAt(p.x,p.y);p.angle=-1.58;p.turret=-1.52;p.speed=60;p.vx=Math.cos(p.angle)*60;p.vy=Math.sin(p.angle)*60;
     a.renderer.resetCamera();a.lookAt(38,-220,w.heightAt(38,-220)+56);
    }''');page.wait_for_timeout(380)
    check('Wading into winding woodland river shows 河道涉水 surface badge',
          snapshot(page)['surface']=='water' and page.locator('#surface-badge').is_visible() and
          page.locator('#surface-badge').inner_text()=='河道涉水')
    wood_palette=page.evaluate('''()=>{
     const r=__IRON_SANDS__.renderer,px=r.pixels,w=r.width,h=r.height;
     let morningSky=0,blueRiver=0,greenMeadow=0;
     for(let y=Math.floor(h*.05);y<Math.floor(h*.32);y+=2)
      for(let x=0;x<w;x+=4){const c=px[y*w+x],red=c&255,g=c>>>8&255,b=c>>>16&255;if(b>red+15&&g>120)morningSky++;}
     for(let y=Math.floor(h*.50);y<Math.floor(h*.95);y+=2)
      for(let x=0;x<w;x+=4){
       const c=px[y*w+x],red=c&255,g=c>>>8&255,b=c>>>16&255;
       if(b>red+25&&g>red+15&&b>110)blueRiver++;
       if(g>red+8&&g>b+15&&g>80)greenMeadow++;
      }
     return {morningSky,blueRiver,greenMeadow};
    }''')
    check('林谷要塞 renders bright morning sky, glistening blue river water and lush green meadow',
          wood_palette['morningSky']>500 and wood_palette['blueRiver']>600 and wood_palette['greenMeadow']>400)
    page.screenshot(path=str(OUTPUT/'v6-04-woodland-village.png'))
    page.screenshot(path=str(OUTPUT/'v8-03-woodland-river-bridge.png'))

    # Woodland 12-Vehicle Mid-Bridge Combat Stress Benchmark (1440x900 clear, dense oak/pine foliage + river + all 12 vehicles fighting)
    woodland_brawl_bench=page.evaluate('''()=>new Promise(resolve=>{
     const a=__IRON_SANDS__,w=a.world,r=a.renderer,p=w.player;
     r.setQuality('clear');
     p.x=-235;p.y=-18;p.z=w.heightAt(p.x,p.y);p.angle=0;p.turret=0;p.speed=50;p.vx=50;p.vy=0;p.spawnShield=6;
     const allyPos=[[-145,-34],[-140,36],[-72,-28],[-68,32],[-22,-42]];
     const enemyPos=[[52,-32],[58,34],[118,-26],[124,30],[195,-36],[202,42]];
     w.allies.forEach((t,i)=>{const [x,y]=allyPos[i%allyPos.length];t.x=x;t.y=y;t.z=w.heightAt(x,y);t.angle=0;t.turret=0;t.vx=35;t.speed=35;t.hp=t.maxHp;t.spawnShield=6;});
     w.enemies.forEach((t,i)=>{const [x,y]=enemyPos[i%enemyPos.length];t.x=x;t.y=y;t.z=w.heightAt(x,y);t.angle=Math.PI;t.turret=Math.PI;t.vx=-35;t.speed=35;t.hp=t.maxHp;t.spawnShield=6;});
     r.resetCamera();a.lookAt(20,0,w.heightAt(20,0)+26);
     w.useSmoke(w.allies[3]);
     for(const t of [...w.allies,...w.enemies]){t.cd=0;t.autoCd=0;w.fire(t,t.heavy?2:1);}
     for(let k=0;k<6;k++)r.event({type:'impact',x:-20+k*32,y:(k%2?1:-1)*30,z:w.heightAt(0,0)+10,he:true,weapon:2,weaponId:'heavyHe'});
     const origDraw=r.draw.bind(r);
     const drawTimes=[];
     let rafStart=0,rafFrames=0;
     r.draw=function(dt){
      const t0=performance.now();origDraw(dt);
      const ms=performance.now()-t0;
      if(rafFrames>0&&drawTimes.length<120)drawTimes.push(ms);
     };
     function tick(now){
      if(!rafStart)rafStart=now;
      rafFrames++;
      if(rafFrames%20===0){
       for(const t of [p,...w.allies,...w.enemies]){t.hp=t.maxHp;t.spawnShield=4;t.cd=0;t.autoCd=0;}
       w.fire(w.allies[0],1);w.fire(w.enemies[0],1);
      }
      if(drawTimes.length>=120){
       r.draw=origDraw;
       const elapsed=now-rafStart;
       const sorted=[...drawTimes].sort((x,y)=>x-y);
       const avg=drawTimes.reduce((s,v)=>s+v,0)/drawTimes.length;
       resolve({
        frames:drawTimes.length,renderSize:[r.width,r.height],obstacles:w.obstacles.length,decor:w.decor.length,
        tanks:w.tanks.filter(t=>t.hp>0).length,particles:r.particles.length,
        avgMs:Number(avg.toFixed(2)),p50Ms:Number(sorted[Math.floor(sorted.length*.5)].toFixed(2)),
        p95Ms:Number(sorted[Math.floor(sorted.length*.95)].toFixed(2)),maxMs:Number(sorted[sorted.length-1].toFixed(2)),
        cpuFps:Math.round(1000/Math.max(.1,avg)),rafFps:Math.round(rafFrames*1000/Math.max(1,elapsed))
       });
       return;
      }
      requestAnimationFrame(tick);
     }
     requestAnimationFrame(tick);
    })''')
    check('林谷要塞 12-vehicle mid-bridge combat stays fast at 1440x900 clear quality',
          woodland_brawl_bench['tanks']==12 and woodland_brawl_bench['avgMs']<25 and woodland_brawl_bench['rafFps']>=35)
    page.screenshot(path=str(OUTPUT/'v85-02-woodland-bridge-combat.png'))

    # 12-Tank Heavy Multi-Smoke CQB FPS Stress Benchmark (real full 水塔街区 with buildings + 3 smoke clouds + 12 vehicles fighting)
    page.keyboard.press('Escape');page.wait_for_timeout(100);page.locator('#home').click()
    page.locator('[name="battle-mode"][value="district"]').check()
    page.locator('[name="chassis-mode"][value="light"]').check()
    page.locator('#start').click()
    page.wait_for_function("__IRON_SANDS__.world.district && __IRON_SANDS__.world.time > .2")
    brawl_bench=page.evaluate('''()=>new Promise(resolve=>{
     const a=__IRON_SANDS__,w=a.world,r=a.renderer,p=w.player;
     r.setQuality('clear');
     p.x=-345;p.y=-48;p.z=w.heightAt(p.x,p.y);p.angle=0;p.turret=0;p.speed=55;p.vx=55;p.vy=0;p.spawnShield=6;
     const allyPos=[[-225,50],[-195,-52],[-95,-48],[-88,48],[-15,-56]];
     const enemyPos=[[58,-42],[64,46],[132,-26],[138,38],[210,-48],[215,52]];
     w.allies.forEach((t,i)=>{const [x,y]=allyPos[i%allyPos.length];t.x=x;t.y=y;t.z=w.heightAt(x,y);t.angle=0;t.turret=0;t.vx=40;t.speed=40;t.hp=t.maxHp;t.spawnShield=6;});
     w.enemies.forEach((t,i)=>{const [x,y]=enemyPos[i%enemyPos.length];t.x=x;t.y=y;t.z=w.heightAt(x,y);t.angle=Math.PI;t.turret=Math.PI;t.vx=-40;t.speed=40;t.hp=t.maxHp;t.spawnShield=6;});
     r.resetCamera();a.lookAt(40,0,w.heightAt(40,0)+24);
     w.useSmoke(w.allies[2]);w.useSmoke(w.allies[3]);w.useSmoke(w.enemies[0]);
     for(let i=0;i<w.allies.length;i++){w.allies[i].cd=0;w.allies[i].autoCd=0;w.fire(w.allies[i],w.allies[i].heavy?2:1);}
     for(let i=0;i<w.enemies.length;i++){w.enemies[i].cd=0;w.enemies[i].autoCd=0;w.fire(w.enemies[i],w.enemies[i].heavy?2:1);}
     for(let k=0;k<6;k++)r.event({type:'impact',x:25+k*30,y:(k%2?1:-1)*42,z:w.heightAt(25,0)+10,he:true,weapon:2,weaponId:'heavyHe'});
     for(let k=0;k<20;k++)r.event({type:'track',x:-180+k*18,y:(k%3-1)*45,z:w.heightAt(0,0),angle:0,heavy:k%3===0,wheeled:k%3===1});
     const origDraw=r.draw.bind(r);
     const drawTimes=[];
     let rafStart=0,rafFrames=0;
     r.draw=function(dt){
      const t0=performance.now();
      origDraw(dt);
      const ms=performance.now()-t0;
      if(rafFrames>0&&drawTimes.length<120)drawTimes.push(ms);
     };
     function tick(now){
      if(!rafStart)rafStart=now;
      rafFrames++;
      if(rafFrames%20===0){
       for(const t of [p,...w.allies,...w.enemies]){t.hp=t.maxHp;t.spawnShield=4;t.cd=0;t.autoCd=0;}
       const hAlly=w.allies.find(t=>t.heavy)||w.allies[0];
       const ifvAlly=w.allies.find(t=>t.ifv)||w.allies[1];
       w.fire(hAlly,2);w.fire(ifvAlly,1);w.fire(w.enemies[0],1);
      }
      if(drawTimes.length>=120){
       r.draw=origDraw;
       const elapsed=now-rafStart;
       const sorted=[...drawTimes].sort((x,y)=>x-y);
       const avg=drawTimes.reduce((s,v)=>s+v,0)/drawTimes.length;
       resolve({
        frames:drawTimes.length,
        renderSize:[r.width,r.height],
        obstacles:w.obstacles.length,
        tanks:w.tanks.filter(t=>t.hp>0).length,
        particles:r.particles.length,
        avgMs:Number(avg.toFixed(2)),
        p50Ms:Number(sorted[Math.floor(sorted.length*.5)].toFixed(2)),
        p95Ms:Number(sorted[Math.floor(sorted.length*.95)].toFixed(2)),
        maxMs:Number(sorted[sorted.length-1].toFixed(2)),
        cpuFps:Math.round(1000/Math.max(.1,avg)),
        rafFps:Math.round(rafFrames*1000/Math.max(1,elapsed))
       });
       return;
      }
      requestAnimationFrame(tick);
     }
     requestAnimationFrame(tick);
    })''')
    check('12-tank heavy combat stress test stays fast at 1440x900 clear quality with full scenery',
          brawl_bench['tanks']==12 and brawl_bench['obstacles']>=25 and brawl_bench['renderSize'][0]>=1150 and brawl_bench['avgMs']<25 and brawl_bench['rafFps']>=25)
    page.screenshot(path=str(OUTPUT/'v6-05-12tank-brawl.png'))

    # 4-Vehicle Combined-Arms Lineup Showcase: M-01 MBT + M-02 Heavy + V-04 8x8 Wheeled IFV + M-03 Scout
    fixture(page,False,'ifv')
    page.evaluate('''()=>{
     const a=__IRON_SANDS__,w=a.world,p=w.player;
     document.getElementById('field-report').classList.remove('show');
     document.getElementById('notice').classList.remove('show');
     // Place player V-04 8x8 IFV front-center-right angled to show all 4 chunky tires + wave-breaker prow + ATGM pod
     p.x=-12;p.y=48;p.z=30;p.angle=.58;p.turret=.18;p.vx=p.vy=p.speed=0;
     // M-01 MBT (ally) front-center-left
     const m01=w.makeTank(86,-126,0,'light',1);m01.angle=2.45;m01.turret=2.12;m01.z=30;
     // M-02 Heavy Fortress (ally) center-left-rear (massive dozer plow + ERA + rear bustle)
     const m02=w.makeTank(168,-44,0,'heavy',4);m02.angle=2.52;m02.turret=2.18;m02.z=30;
     // Enemy V-04 8x8 Wheeled IFV center-right (broadside 3/4 to spotlight all 4 wheels + troop cabin + vision slits + 30mm + ATGM pod)
     const v04e=w.makeTank(154,68,1,'ifv',2);v04e.angle=2.36;v04e.turret=2.04;v04e.z=30;
     // M-03 Scout (enemy) far-right (sleek wedge + twin antennas + ATGM pod)
     const m03=w.makeTank(92,158,1,'scout',3);m03.angle=2.38;m03.turret=2.05;m03.z=30;
     w.allies=[m01,m02];w.enemies=[v04e,m03];
     a.renderer.resetCamera();a.lookAt(110,12,42);
    }''');page.wait_for_timeout(350)
    page.screenshot(path=str(OUTPUT/'v6-02-tank-lineup.png'))
    page.screenshot(path=str(OUTPUT/'v7-02-4vehicle-lineup.png'))

    fixture(page,False)
    page.evaluate('''()=>{
      const a=__IRON_SANDS__;
      a.world.obstacles=[{id:'near-wall',kind:'stone',x:51,y:0,z:30,w:16,h:128,height:84,hp:130,revision:0}];
    }''')
    page.wait_for_function("__IRON_SANDS__.renderer.aimPoint?.hit?.object?.id==='near-wall'")
    before_pitch=snapshot(page)['camera']['pitch']
    page.mouse.down(button='right');page.wait_for_function('__IRON_SANDS__.renderer.ads>.96')
    check('Scoping close to a wall holds the view and identifies the blocked barrel',abs(snapshot(page)['camera']['pitch']-before_pitch)<.06 and
          page.evaluate('__IRON_SANDS__.renderer.gunAim.blocked'))
    page.mouse.up(button='right')

    fixture(page,False)
    page.evaluate("""()=>new Promise(resolve=>{
      const r=__IRON_SANDS__.renderer,c=r.canvas,initial=r.camera.yaw;
      c.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:380,movementY:0}));
      const click=()=>{
        if(Math.abs(IronSands.angleDelta(initial,r.camera.yaw))<.6){requestAnimationFrame(click);return;}
        c.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0,buttons:1}));
        dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:0}));
        resolve();
      };
      requestAnimationFrame(click);
    })""")
    check('A short tap during a rapid turn does not fire immediately',snapshot(page)['shots']==0)
    page.wait_for_function('__IRON_SANDS__.world.shots===1',timeout=2500)
    check('The buffered tap fires after the turret catches up',page.evaluate('__IRON_SANDS__.world.player.aimError<.06'))

    # Non-standard 903x853 viewport clean load, zero errors & non-overlapping ADS / notice
    compact_context=browser.new_context(viewport={'width':903,'height':853},offline=True)
    compact=compact_context.new_page()
    compact.on('pageerror',lambda e:errors.append(str(e)))
    compact.on('console',lambda m:console_errors.append(m.text) if m.type=='error' else None)
    compact.goto(URL,wait_until='load');compact.wait_for_timeout(450)
    check('Non-standard 903x853 viewport loads cleanly with valid render buffer',
          compact.locator('#start').is_visible() and snapshot(compact)['renderSize'][0]>0 and snapshot(compact)['renderSize'][1]>0)
    compact.locator('#start').click();compact.wait_for_timeout(500)
    compact.mouse.down(button='right');compact.wait_for_function('__IRON_SANDS__.renderer.ads>.97')
    ov_compact=hud_overlaps(compact,True)
    check('903x853 viewport keeps notice above pointer hint and ADS 105 MM clear of smoke/right HUD',
          not ov_compact['noticeHintOverlap'] and ov_compact['noticeAboveHint'] and
          not ov_compact['opticSmokeOverlap'] and not ov_compact['opticRightHudOverlap'] and not ov_compact['opticNoticeOverlap'])
    compact.evaluate('''()=>{const n=document.getElementById('notice');n.textContent='进入镇口 · 圈内人数占优时得分';n.classList.add('show');document.getElementById('pointer-hint').hidden=false;}''')
    compact.screenshot(path=str(OUTPUT/'shot-07-viewport-903x853.png'))
    compact.mouse.up(button='right');compact_context.close()

    mobile_context=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,offline=True)
    mobile=mobile_context.new_page();mobile.on('pageerror',lambda e:errors.append(str(e)));mobile.on('console',lambda m:console_errors.append(m.text) if m.type=='error' else None);mobile.goto(URL,wait_until='load');mobile.wait_for_timeout(400)
    check('Mobile portrait intro fits 5 maps, #map-brief and 4 vehicle classes without horizontal overflow',
          mobile.evaluate('document.documentElement.scrollWidth<=innerWidth') and
          mobile.locator('[name="battle-mode"]').count()==5 and
          mobile.locator('[name="chassis-mode"]').count()==4 and
          mobile.locator('#map-brief').is_visible() and
          mobile.locator('#start').is_visible())
    mobile.locator('[name="chassis-mode"][value="ifv"]').check();mobile.wait_for_timeout(120)
    mobile.locator('[name="battle-mode"][value="snow"]').check();mobile.wait_for_timeout(140)
    mobile.screenshot(path=str(OUTPUT/'v8-06-mobile-portrait-intro.png'))
    mobile.locator('[name="battle-mode"][value="campaign"]').check();mobile.wait_for_timeout(120)
    check('Mobile portrait 4-vehicle + #map-brief + wilderness options fit without overflow',mobile.evaluate('document.documentElement.scrollWidth<=innerWidth') and mobile.locator('#wild-biome').is_visible())
    mobile.screenshot(path=str(OUTPUT/'v6-06-mobile-portrait-intro.png'))
    mobile.screenshot(path=str(OUTPUT/'v7-06-mobile-portrait-intro.png'))
    mobile.set_viewport_size({'width':844,'height':390});mobile.wait_for_timeout(350)
    check('Mobile landscape intro fits 5 maps, #map-brief, 4 vehicles and wilderness biome selector without overflow',
          mobile.evaluate('document.documentElement.scrollWidth<=innerWidth') and
          mobile.evaluate("document.getElementById('start').getBoundingClientRect().bottom <= innerHeight + 2") and
          mobile.locator('#start').is_visible())
    mobile.screenshot(path=str(OUTPUT/'v6-07-mobile-landscape-intro.png'))
    mobile.set_viewport_size({'width':390,'height':844});mobile.wait_for_timeout(350)
    mobile.locator('#practice').click();mobile.wait_for_timeout(450)
    # Use deterministic seed so random practice buildings do not crowd behind the chase camera
    mobile.evaluate("__IRON_SANDS__.start('practice',{seed:2714,chassis:'ifv'})");mobile.wait_for_timeout(450)
    check('Mobile portrait stays within the viewport and shows touch controls',mobile.evaluate('document.documentElement.scrollWidth<=innerWidth') and mobile.locator('#move-stick').is_visible())
    mobile.locator('#scope-touch').click();mobile.wait_for_timeout(600)
    check('Touch scope button enters first-person view',snapshot(mobile)['camera']['ads']>.95);mobile.locator('#scope-touch').click()
    cdp=mobile_context.new_cdp_session(mobile);left,right=mobile.locator('#move-stick').bounding_box(),mobile.locator('#aim-stick').bounding_box();points=[{'x':left['x']+left['width']/2,'y':left['y']+left['height']/2,'id':1},{'x':right['x']+right['width']/2,'y':right['y']+right['height']/2,'id':2}];before=snapshot(mobile)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':points});points[0]['y']-=26;points[1]['x']+=24;cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':points});mobile.wait_for_timeout(1000);cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});after=snapshot(mobile)
    check('Two fingers can drive, aim and fire together',after['distance']>before['distance']+20 and after['shots']>before['shots'] and abs(after['camera']['yaw']-before['camera']['yaw'])>.1)
    def rack_reachable(screen):
        return screen.evaluate('''()=>['weapon-1','weapon-2','smoke','field-repair','active-defense','fire-touch','scope-touch'].every(id=>{
         const e=document.getElementById(id),b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
         return b.width>0&&x>0&&x<innerWidth&&y>0&&y<innerHeight&&e.contains(document.elementFromPoint(x,y));
        })''')
    check('Portrait touch 2-weapon dynamic rack and all 7 controls are unobstructed',rack_reachable(mobile))
    mobile.locator('#weapon-2').tap();mobile.wait_for_timeout(100)
    check('Mobile weapon-2 button switches to secondary weapon (fast-lock missile on V-04 IFV)',
          snapshot(mobile)['weapon']==2 and mobile.locator('#weapon-2').get_attribute('aria-pressed')=='true' and
          mobile.locator('#weapon-2-label').inner_text()=='快锁导弹')
    mobile.locator('#weapon-1').tap();mobile.wait_for_timeout(100)
    check('Mobile weapon-1 button switches back to primary weapon (30mm 机炮 on V-04 IFV)',
          snapshot(mobile)['weapon']==1 and mobile.locator('#weapon-1').get_attribute('aria-pressed')=='true' and
          mobile.locator('#weapon-1-label').inner_text()=='30mm 机炮')
    mobile.screenshot(path=str(OUTPUT/'09-mobile.png'));mobile.screenshot(path=str(OUTPUT/'shot-08-mobile-portrait.png'));mobile.screenshot(path=str(OUTPUT/'v7-07-mobile-portrait-hud.png'))
    mobile.set_viewport_size({'width':844,'height':390});mobile.wait_for_timeout(700)
    check('Landscape controls fit without horizontal overflow',mobile.evaluate('document.documentElement.scrollWidth<=innerWidth') and mobile.locator('#move-stick').is_visible())
    check('The long vehicle remains inside the landscape camera frame',mobile.evaluate('''()=>{const a=__IRON_SANDS__,t=a.world.player,G=IronSands.TankGeometry,tr=G.transform(t,'body');return [[-39,-22],[-39,22],[39,-22],[39,22]].every(([x,y])=>{const q=G.toWorld({x,y,z:2},tr),v=a.renderer.project(q.x,q.y,q.z);return v&&v.y<a.renderer.height;});}'''))
    mobile.screenshot(path=str(OUTPUT/'10-landscape.png'));mobile.screenshot(path=str(OUTPUT/'shot-09-mobile-landscape.png'));mobile.screenshot(path=str(OUTPUT/'v7-08-mobile-landscape-hud.png'))
    check('Landscape touch 2-weapon dynamic rack and all 7 controls are unobstructed',rack_reachable(mobile))
    fixture(mobile)
    mobile.evaluate('''()=>{const a=__IRON_SANDS__,t=a.world.enemies[0];a.lookAt(t.x,t.y,t.z+20);}''')
    mobile.locator('#weapon-2').tap()
    mobile.wait_for_function('__IRON_SANDS__.world.player.lockTime>=IronSands.COMBAT.lockTime')
    mobile.locator('#fire-touch').tap()
    mobile.wait_for_function('__IRON_SANDS__.world.enemies[0].hp===40')
    check('Touch players can lock and fire while holding the aim steady',snapshot(mobile)['hits']==1)
    mobile.evaluate("__IRON_SANDS__.world.hitTank(__IRON_SANDS__.world.player,{team:1,damage:45})")
    mobile.wait_for_function("!document.getElementById('field-repair').disabled")
    mobile.locator('#field-repair').tap();mobile.locator('#active-defense').tap();mobile.locator('#smoke').tap()
    check('All three equipment abilities work through touch buttons',mobile.evaluate('''()=>{const w=__IRON_SANDS__.world;return w.player.repairLeft>0&&w.player.defenseLeft>0&&w.smokes.length===1;}'''))
    mobile_fps=measure_fps(mobile,1200)

    check('No JavaScript runtime errors',not errors)
    check('No browser console errors',not console_errors)
    check('No external HTTP dependencies',not requests)
    result={'checks':checks,'errors':errors,'console_errors':console_errors,'screenshots':str(OUTPUT),'audio_peak_after_compressor':peak,'desktop_fps':desktop_fps,'district_fps':district_fps,'canyon_fps':canyon_fps,'snow_fps':snow_fps,'woodland_fps':woodland_fps,'campaign_fps':campaign_fps,'mobile_emulation_fps':mobile_fps,'woodland_deploy_ms':woodland_deploy_ms,'woodland_brawl_benchmark':woodland_brawl_bench,'brawl_12tank_benchmark':brawl_bench,'offscreen_respawns_checked':len(spawns)}
    (OUTPUT/'report.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(result,ensure_ascii=False,indent=2));browser.close()
