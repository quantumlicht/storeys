"""Plays the game with a scripted builder and prints progress and page errors.
Needs: pip install playwright && playwright install chromium
Screenshots go to tests/shots/."""
import pathlib,sys,time
from playwright.sync_api import sync_playwright
SH=pathlib.Path(__file__).parent/'shots';SH.mkdir(exist_ok=True)
BOT='''([WIDE,YES,SVC,TIMED,BLANK])=>{if(BLANK){starter();home()}const OFF=15,asks={};const G=storeys;G.speed=0;const log=[];const P=(t,f,x)=>{x+=OFF;const p={x0:x+ (({office:6,apt:6,cafe:5,hotel:3,suite:6,waste:8,laundry:5,shop:7,rest:9,garden:8,cinema:14,metro:16,obs:16,stairs:3})[t]||1)/2,cx0:x,f0:f,f1:f};p.x1=p.x0;p.cx1=x;const pl=G.plan(t,p);if(pl.some(q=>q.e))return pl[0].e;if(pl[0].c>G.S.cash-15000)return 'poor';G.commit(pl);return 0};
const shaft=(t,x,a,b,raw)=>{if(!raw)x+=OFF;const pl=G.plan(t,{x0:x+1,x1:x+1,cx0:x+1,cx1:x+1,f0:a,f1:b});if(pl[0].e)return pl[0].e;if(pl[0].c>G.S.cash-15000)return 'poor';G.commit(pl);return 0};
let q=[];const add=(...a)=>q.push(a);
const X0=WIDE?-15:0,X1=WIDE?75:60;for(let x=X0;x<X1;x++)add('lobby',0,x);
const floor=(f,rooms)=>{let x=X0;for(const r of rooms){const w={office:6,apt:6,cafe:5,shop:7,rest:9,hotel:3,suite:6,waste:8,laundry:5,garden:8}[r];while((WIDE&&x<0&&x+w>-3)||(WIDE&&x<65&&x+w>62)||(x<32&&x+w>29)||(x<15&&x+w>12)||(x<48&&x+w>45))x++;if(x+w>(SVC?57:X1))break;add(r,f,x);x+=w}};
const AP=Array(14).fill('apt'),OF=Array(14).fill('office');
if(BLANK){q.length=0;for(let x=15;x<45;x++)add('lobby',0,x);add('S','lift',29,0,1);add('office',1,32);add('office',1,38);add('cafe',0,34);add('office',1,16);add('office',1,22);for(let x=X0;x<X1;x++)add('lobby',0,x)}add('slabs',1);floor(1,OF);add('slabs',2);add('ext',2);floor(2,OF);add('car',29);add('S','lift',12,0,3);add('slabs',3);floor(3,OF);add('need',2);if(SVC)add('S','service',57,0,3);add('cafe',0,5);add('cafe',0,18);add('cafe',0,50);add('cafe',0,0);add('cafe',0,40);add('slabs',-1);
let f=4;const mk=(r)=>{add('slabs',f);add('ext',f);floor(f,r);f++};
mk(OF);add('S','lift',45,0,4);if(WIDE){add('S','lift',-3,0,4);add('S','lift',62,0,4)}add('cars');mk(OF);mk(OF);add('cars');mk(['rest','cafe','cafe','cafe','cafe','cafe','rest','office']);mk(OF);add('need',3);add('cars');add('cars');mk(OF);mk(OF);mk(['hotel','hotel','suite','suite','laundry','hotel','hotel','hotel','hotel','hotel','hotel','hotel','hotel']);
add('slabs',-2);add('S','lift',29,0,-2);add('waste',-1,33);add('waste',-1,20);add('metro',-2,32);mk(OF);mk(OF);add('cars');mk(OF);add('need',4);mk(OF);mk(OF);while(f<20)mk(AP);add('cars');add('cars');add('slabs',20);add('S','lift',29,0,20);add('obs',20,32);
let i=0;const t0=G.S.T;let star=1;
for(let k=0;k<200*1440/.6;k++){G.step(.6);if(TIMED&&k%2000===0)for(const l of G.list('lift'))l.sch=PLANS.office();if(G.S.ask){asks[G.S.ask]=(asks[G.S.ask]||0)+1;G.answer(YES&&G.S.cost<G.S.cash*.3)}if(G.S.star===3&&!G.S.passed&&!G.S.visit&&G.S.marks){log.push('inspection failed '+G.S.marks);invite()}if(G.S.star!==star){star=G.S.star;log.push('star '+star+' day '+(G.S.T/1440).toFixed(1)+' pop '+G.pop()+' app '+G.appr())}
 if(k%40===0)for(let n=0;n<4&&i<q.length;n++){const a=q[i];let r=0;if(a[0]==='ext'){for(const l of [...G.list('lift'),...G.list('service')]){const e=shaft(l.t,l.x,l.hi,a[1],1);if(e==='poor')r=e}}else if(a[0]==='S')r=shaft(a[1],a[2],a[3],a[4]);else if(a[0]==='car'){const l=G.list('lift')[0];if(G.S.cash<40000)r='poor';else{G.setCars(l,2);G.book('Building',-25000)}}else if(a[0]==='cars'){if(G.S.cash<90000)r='poor';else for(const l of G.list('lift'))if(l.cars.length<8){G.setCars(l,l.cars.length+1);G.book('Building',-25000)}}else if(a[0]==='need'){if(G.S.star<a[1])r='poor'}else if(a[0]==='slabs'){for(let x=X0;x<X1;x++){const e=P('slab',a[1],x);if(e==='poor')r=e}}else r=P(...a);if(r==='poor')break;if(r&&!/Already|in the way/.test(r))log.push(a.join()+': '+r);i++}
 if(k%24000===0)log.push('d'+(G.S.T/1440).toFixed(0)+' $'+Math.round(G.S.cash)+' pop'+G.pop()+' app'+G.appr()+' raw'+Math.round(G.list('office').reduce((a,r)=>a+r.mood,0)/G.list('office').length)+' hungry'+(G.list('office').reduce((a,r)=>a+(r.hungry||0),0)/G.list('office').length).toFixed(1)+' step'+i+'/'+q.length+' wait'+G.list('lift').map(l=>Math.round(l.waits)+'x'+l.cars.length));
 if(G.S.star===5)break}
log.push('marks '+G.S.marks+' vips '+G.S.vips+' smelly '+smelly+' truck '+G.S.took);log.push('asks '+JSON.stringify(asks)+' milestones '+G.S.done);return log}'''
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':760});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto((pathlib.Path(__file__).resolve().parents[1]/'index.html').as_uri());pg.add_script_tag(path=str(pathlib.Path(__file__).parent/'sample.js'));pg.evaluate('()=>{shut();sampleTower();home()}');pg.wait_for_timeout(9000);pg.screenshot(path=str(SH/'a.png'))
    # real pointer build
    n=pg.evaluate('storeys.items.size');pg.click('[data-t=office]');xy=pg.evaluate('()=>{const c=document.querySelector("#cv").getBoundingClientRect(),m=storeys.cam;return [c.left+c.width/2+(35*12-m.x)*m.z,c.top+c.height/2+(-2.5*36-m.y)*m.z]}')
    pg.mouse.move(*xy);pg.mouse.down();pg.mouse.up();print('mouse build',n,pg.evaluate('storeys.items.size'));pg.keyboard.press('Control+z');print('undo',pg.evaluate('storeys.items.size'));pg.keyboard.press('Escape')
    s=time.time();print('\n'.join(pg.evaluate(BOT,['wide' in sys.argv,'no' not in sys.argv,'service' in sys.argv,'timed' in sys.argv,'blank' in sys.argv])));print('bot s',time.time()-s)
    pg.evaluate("()=>{const d=JSON.parse(JSON.stringify(storeys.dump()));storeys.load(d);while(storeys.S.T%1440<750)storeys.step(.6);document.querySelector('#dlg').hidden=true;storeys.home();storeys.cam.z=.95;storeys.cam.y=-330}");print('loaded pop',pg.evaluate('storeys.pop()'))
    pg.wait_for_timeout(500);pg.screenshot(path=str(SH/'b.png'))
    print('draw ms',pg.evaluate('()=>{const t=performance.now();for(let i=0;i<20;i++)storeys.draw();return (performance.now()-t)/20}'))
    pg.evaluate("()=>{while(storeys.S.T%1440<1180)storeys.step(.6);storeys.cam.z=1.6;storeys.cam.y=-280}");pg.click('[data-k=mood]');pg.click('[data-k=mood]');pg.wait_for_timeout(400);pg.screenshot(path=str(SH/'c.png'))
    pg.set_viewport_size({'width':400,'height':780});pg.evaluate('()=>{sampleTower();storeys.speed=1}');pg.wait_for_timeout(600);pg.evaluate('storeys.home()');pg.wait_for_timeout(3000);pg.screenshot(path=str(SH/'d.png'))
    print('sw',pg.evaluate('document.documentElement.scrollWidth'));print(errs[:5]);b.close()
