import asyncio,sys
from playwright.async_api import async_playwright
want=sys.argv[1:]
JS_LINE=open('line.js').read()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    async def page(w,h,**k):
      c=await b.new_context(viewport={'width':w,'height':h},**k); g=await c.new_page()
      g.on('pageerror',lambda e:print('ERR',str(e)[:600])); g.on('console',lambda m:print('CON',m.text[:900]) if m.type in('error','warning') and 'GPU stall' not in m.text and 'ERR_FAILED' not in m.text else None)
      async def r(route):
        u=route.request.url
        if 'three.min' in u: await route.fulfill(path='three.min.js',content_type='text/javascript')
        elif u.startswith('http://x/'): await route.fulfill(path='site/'+(u[9:].split('#')[0].split('?')[0] or 'index.html'))
        else: await route.abort()
      await c.route('**/*',r); await c.add_init_script("localStorage.setItem('timesnap-unlocks',JSON.stringify(['rifle','smg','burst','shotgun','minigun','sniper','crossbow','bouncer','delay','rocket','launcher','revolver','slow','recall','echo','trigger','era','ghost','grapple','dash']))"); await g.goto('http://x/'); await g.wait_for_function('window.snapTest&&snapTest.sim',timeout=90000); await g.evaluate('snapTest.stop()'); await g.wait_for_timeout(500); return g
    async def snap(g,name,t=0,n=3,dt=.3):
      await g.evaluate("([t,n,dt])=>{for(let i=0;i<n;i++)snapTest.render(dt,t+i*dt)}",[t,n,dt]); await g.screenshot(path=name,timeout=120000)
    adv="(n)=>{for(let i=0;i<n;i++)snapTest.step(1/60)}"
    put="""([x,y,z,yaw,pitch,cam])=>{const T=snapTest,m=T.me;Object.assign(m,{x,y,z,vx:0,vy:0,vz:0,hp:100,alive:true});T.set.cam=cam||'third';T.look(yaw,pitch||0);T.sim.input.yaw=yaw;m.yaw=yaw;m.pitch=pitch||0}"""
    g=await page(1280,760); g.set_default_timeout(120000)
    ev=g.evaluate
    for w in want:
      if w=='title':
        for k in range(3): await ev(adv,150+k*200); await snap(g,f's_title{k}.png',1+k*7,3,.05)
      if w=='menu':
        await g.keyboard.press('Enter'); await ev(adv,30); await snap(g,'s_m0.png',20,14,.1)
        await g.click('#o-mode-team'); await g.click('#go'); await snap(g,'s_m1.png',22,3,.1)
        await g.click('#go'); await g.click('#o-main-minigun'); await snap(g,'s_m2.png',24.0,12,.1)
        await g.click('#tab-robot'); await g.click('#o-suit-\\#3b4fc4'); await g.click('#o-pattern-stripes'); await g.click('#o-accent-\\#e9bd35'); await g.click('#o-topper-star'); await g.click('#o-face-laughing'); await snap(g,'s_m3.png',26,14,.1)
        await g.click('#tab-options'); await snap(g,'s_m4.png',28,8,.1); await g.click('#tab-keys'); await snap(g,'s_m5.png',30,3,.1)
      if w.startswith('zone:'):
        z=w[5:]; await ev("z=>snapTest.go(z)",z); await ev("()=>{document.getElementById('call').style.display='none'}")
        V={'garage':[[-28,0,-22.6,-1.9,.05],[-5,3.3,-8,-1.2,-.05],[-6,6.6,12,1.3,-.05],[-6,0,10,-.6,.12]],'mall':[[4,0,24,.35,.03],[-10,0,-8,1.2,0],[20,3.9,-9,1.3,-.12],[20,0,-20,1.5,.03]],'rust':[[-1.4,0,9,1.35,.12],[-13,0,4,.2,.08],[9,3,-9.6,-1.0,-.12],[20,0,24,.5,.03]],'plaza':[[-13,0,9,-1.0,.03],[12,3,25.6,.45,-.15],[24,1.5,-20,2.3,-.05],[6,0,22,.2,.08]],'city':[[-13,0,9,-1.0,.03],[-60,0,-5,-1.5,.03],[37,3,-29.3,-1.57,0],[0,0,37,0,.05],[-38,3.9,21.6,-1.57,-.05]],'neon':[[-3,0,.5,1.5,.05],[-18,3,-6,-2.2,-.1],[-15.6,0,11,.1,0],[-24,0,0,-1.5,.03]]}[z]
        for i,a in enumerate(V):
          await ev(put,a); await snap(g,f's_{z}{i}.png',2)
        await ev("()=>{document.getElementById('call').style.display=''}")
      if w=='line':
        await ev("()=>{snapTest.set.mode='extract';return snapTest.go('mall')}"); await ev("()=>{document.getElementById('hud').hidden=true}")
        G=['rifle','smg','burst','shotgun','minigun','sniper','crossbow','bouncer','delay','rocket','launcher','pistol','revolver','knife','rifle']
        for k in range(3):
          await ev(JS_LINE,'['+','.join("{gun:'%s',mag:{%s:3}}"%(n,n) for n in G[k*5:k*5+5])+']'); await g.screenshot(path=f's_line{k}.png',timeout=120000)
        await ev(JS_LINE,"[{gun:'rifle',cr:1},{gun:'rifle',run:true,vx:4.3,vz:7.9},{gun:'smg',slideT:.5,cr:1,vx:3.4,vz:6.3},{gun:'shotgun',vx:-4.4,vz:2.4},{gun:'burst',ground:false,y:.7}]"); await g.screenshot(path='s_poses.png')
        await ev(JS_LINE,"[{gun:'rifle',reloadT:1.4},{gun:'rifle',reloadT:1.25},{gun:'rifle',reloadT:1},{gun:'rifle',reloadT:.75},{gun:'rifle',reloadT:.5}]"); await g.screenshot(path='s_reload.png')
        await ev("()=>{document.getElementById('hud').hidden=false;Object.assign(snapTest.me,{alive:true,hp:100})}")
      if w=='close':
        await ev("()=>{snapTest.set.mode='extract';return snapTest.go('mall')}"); await ev("()=>{document.getElementById('hud').hidden=true}"); await g.set_viewport_size({'width':640,'height':560})
        for gn in (sys.argv[2:][want.index('close'):] or ['rifle','smg','burst','shotgun','minigun','sniper','crossbow','bouncer','delay','rocket','launcher','pistol','revolver','knife']):
          await ev("""(gn)=>{const T=snapTest,S=T.sim,[k,rl]=gn.split(':');S.robots.forEach((r,i)=>{if(i!==3)r.alive=false;else Object.assign(r,{x:-14,y:0,z:14,yaw:.35,pitch:0,vx:0,vz:0,cr:0,slideT:0,run:false,ground:true,gun:k,armor:0,spun:.4,cool:0,reloadT:rl?SNAP.GUNS[k].reload*(1-rl):0,ads:false,alive:true,ai:{...r.ai,target:null}})});S.items=[];S.cores=[];S.packs.forEach(q=>q.wait=9);T.me.alive=false;const c=T.cam,lp=c.position.lerp,la=c.lookAt;c.position.lerp=function(){this.set(-15.7,1.55,12.1);return this};c.lookAt=function(){return la.call(this,-14,1.18,13.8)};for(let i=0;i<14;i++)T.render(.05,3+i*.05);c.position.lerp=lp;c.lookAt=la}""",gn); await g.screenshot(path=f"s_c_{gn.replace(':','')}.png")
        await g.set_viewport_size({'width':1280,'height':760}); break
      if w=='fp':
        await ev("()=>{snapTest.set.mode='extract';return snapTest.go('mall')}"); await ev("()=>{document.getElementById('call').style.display='none'}")
        for gn in ['rifle','smg','burst','shotgun','minigun','sniper','crossbow','bouncer','delay','rocket','launcher','pistol','revolver','knife']:
          for ads in (0,1):
            if ads and gn=='knife': continue
            await ev("([gn,ads])=>{const T=snapTest,S=T.sim;S.robots.forEach((r,i)=>{if(i)r.alive=false});T.set.cam='first';Object.assign(T.me,{x:-6,z:9,y:0,vx:0,vz:0,alive:true,gun:gn,cr:0,ads:!!ads,cool:0,reloadT:0});T.look(1.2,.02)}",[gn,ads]); await snap(g,f's_fp{ads}_{gn}.png',4,7,.2)
        await ev("()=>{document.getElementById('call').style.display=''}")
      if w=='scenes':
        hide="()=>{document.getElementById('call').style.display='none'}"
        await ev("()=>{snapTest.set.mode='ffa';snapTest.set.cam='third';snapTest.set.main='rocket';return snapTest.go('neon')}"); await ev(hide)
        await ev("()=>{const S=snapTest.sim;S.robots.forEach((r,i)=>{if(i){r.alive=false;r.deadT=1e9}});const T=snapTest;let b=null;for(const q of SNAP.zone.breaks){if(!['wall','front'].includes(q.kind)||q.y0>.2)continue;const cx=(q.x0+q.x1)/2,cz=(q.z0+q.z1)/2;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=cx+dx*8,z=cz+dz*8;if(SNAP.nodes.some(n=>n.ok&&n.y<.1&&n.open>18&&Math.hypot(n.x-x,n.z-z)<.7)&&Math.abs(SNAP.ray(x,1,z,-dx,0,-dz,10)-7.7)<.6&&SNAP.ray(x+dx*4,1.5,z+dz*4,-dx,0,-dz,11)>10){b=[x,z,Math.atan2(dx,dz)];break}}if(b)break}Object.assign(T.me,{x:b[0],z:b[1],y:0,gun:'rocket',main:'rocket',gear:{id:'era',n:2}});T.look(b[2],.02)}")
        await snap(g,'s_w0.png',1,4,.1); await ev("()=>{snapTest.key.Fire=true;for(let i=0;i<4;i++)snapTest.step(1/60);snapTest.key.Fire=false;for(let i=0;i<18;i++){snapTest.step(1/60);snapTest.render(1/60,i/60)}}"); await g.screenshot(path='s_w1.png'); await ev(adv,90); await snap(g,'s_w2.png',2,3,.05)
        await ev("()=>{dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ'}));for(let i=0;i<14;i++)snapTest.step(1/60)}"); await snap(g,'s_w3.png',3,3,.05)
        for md,z in [('team','mall'),('team','rust')]:
          await ev("([m,z])=>{Object.assign(snapTest.set,{mode:m,main:'rifle',mine:z=='rust'?95:226,theirs:z=='rust'?268:0});return snapTest.go(z)}",[md,z]); await ev(hide)
          await ev("()=>{const T=snapTest;for(let i=0;i<1500;i++){T.me.hp=100;T.me.armor=50;T.step(1/60)}const r=T.sim.robots.filter(q=>q.alive&&q!==T.me&&q.ai.target).sort((a,b)=>Math.hypot(a.x-a.ai.target.x,a.z-a.ai.target.z)-Math.hypot(b.x-b.ai.target.x,b.z-b.ai.target.z))[0]||T.sim.robots[1];const o=r.ai.target||r;T.me.alive=true;const yaw=Math.atan2(-(o.x-r.x),-(o.z-r.z));Object.assign(T.me,{x:r.x+Math.sin(yaw)*3+1.2,z:r.z+Math.cos(yaw)*3,y:r.y});T.look(yaw,-.02);T.me.gun='rifle'}"); await ev("()=>{for(let i=0;i<10;i++){snapTest.me.hp=100;snapTest.step(1/60);snapTest.render(1/60,5+i/60)}}"); await g.screenshot(path=f's_t_{z}.png')
        await ev("()=>{snapTest.set.mode='last';return snapTest.go('garage')}"); await ev(hide); await ev("()=>{const T=snapTest;for(let i=0;i<500;i++){T.me.hp=100;T.step(1/60)}Object.assign(T.me,{x:-28,z:-22.6,y:0,alive:true,pow:{id:'sight',t:12,of:16}});T.look(-1.9,.05)}"); await snap(g,'s_xray.png',9,4,.05)
        await ev("()=>{const T=snapTest;T.me.pow={id:'jet',t:12,of:14};Object.assign(T.me,{x:-6,z:12,y:6.6});T.key.Space=true;for(let i=0;i<50;i++){T.step(1/60);T.render(1/60,i/60)}T.key.Space=false}"); await g.screenshot(path='s_jet.png')
        await ev("()=>{const T=snapTest;T.set.mode='stand';return T.go('rust')}"); await ev(hide); await ev("()=>{const T=snapTest;for(let i=0;i<400;i++){T.me.hp=100;T.step(1/60)}const it=T.sim.items.find(p=>p.power);Object.assign(T.me,{x:it.x+.9,z:it.z+1.2,y:it.y});T.look(.5,-.1);for(let i=0;i<8;i++){T.me.hp=100;T.step(1/60);T.render(1/60,i/60)}}"); await g.screenshot(path='s_stand.png')
      if w=='soak':
        print(await ev("""async()=>{const T=snapTest,o=[];for(const m of ['extract','last','team','ffa','stand','royale'])for(const z of m=='royale'?['city']:['neon','garage','mall','rust','plaza','city']){Object.assign(T.set,{mode:m,main:SNAP.MAINS[(Math.random()*11)|0],cam:Math.random()<.5?'first':'third'});await T.go(z);T.step(1/60);let ends=0,ms=0,mx=0,n=0;for(let i=0;i<4200&&T.mode=='play';i++){const s=T.sim,me=T.me;if(me.alive){const f=s.robots.filter(r=>r.alive&&s.foes(r,me)).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];if(f)T.look(Math.atan2(-(f.x-me.x),-(f.z-me.z)),Math.atan2(f.y-me.y,9));T.key.KeyW=i%300<200;T.key.Fire=i%40<30;T.key.Space=i%170<20;if(i%60==0)s.input.act=true;if(i%400==0)s.input.gear=true;if(m!='stand'&&i<2600)me.hp=100}const a=performance.now();T.step(1/60);const d=performance.now()-a;ms+=d;mx=Math.max(mx,d);n++;if(i%400==0)T.render(1/60,i/60);if(!isFinite(me.x+me.y+me.z))throw 'NaN '+m+z}o.push(m+' '+z+' '+T.mode+' '+(n/60|0)+'s cpu '+(ms/n).toFixed(2)+'ms max '+mx.toFixed(0)+' wrecked '+T.sim.wrecked)}for(const k of ['KeyW','Fire','Space'])T.key[k]=false;return o.join('\\n')}"""))
      if w=='real':
        g2=await page(1280,760); await g2.goto('http://x/'); await g2.wait_for_function("window.snapTest&&!document.getElementById('title').hidden",timeout=90000); await g2.wait_for_timeout(3000)
        await g2.click('#title'); await g2.click('#o-mode-extract'); await g2.click('#go'); await g2.click('#o-zone-neon'); await g2.click('#go'); await g2.click('#o-main-shotgun'); await g2.click('#go')
        await g2.wait_for_function("snapTest.mode=='play'",timeout=90000); await g2.keyboard.down('KeyW'); await g2.wait_for_timeout(5000); await g2.keyboard.up('KeyW'); print('real loop: time',await g2.evaluate('snapTest.sim.time'),'gun',await g2.evaluate('snapTest.me.gun'))
        await g2.evaluate("snapTest.stop()"); await g2.wait_for_timeout(300); await g2.evaluate("()=>{const T=snapTest,m=T.me;T.sim.hurt(m,999,{by:3,t:T.sim.time-20,gun:'rifle',dx:1,dz:0},true);for(let i=0;i<20;i++){T.step(1/60);T.render(1/60,i/60)}}"); await g2.screenshot(path='s_dead.png'); await g2.click('#tomenu'); await snap(g2,'s_res.png',3,6,.1); await g2.click('#back'); await g2.click('#tab-robot'); await snap(g2,'s_rob.png',4,8,.1)
      if w=='js':
        print(await ev(open('t.js').read()))
      if w=='phone':
        m=await page(390,800,has_touch=True,is_mobile=True); await m.evaluate(adv,30); await snap(m,'s_p0.png',1); await m.tap('#title'); await snap(m,'s_p1.png',2,10,.1); await m.tap('#tab-robot'); await snap(m,'s_p2.png',3,10,.1); await m.evaluate("()=>{snapTest.set.zone='mall'}"); await m.tap('#back'); await m.wait_for_function("snapTest.mode=='play'",timeout=90000); await m.evaluate(adv,30); await snap(m,'s_p3.png',2)
    print('info',await ev("()=>{const i=snapTest.gl.info;i.autoReset=false;i.reset();snapTest.render(.016,1);return [i.render.triangles,i.render.calls,i.memory.geometries,i.memory.textures]}"))
    await b.close()
asyncio.run(main())
