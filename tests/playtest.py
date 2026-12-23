"""Plays the game with a scripted builder and prints progress and page errors.
Needs: pip install playwright && playwright install chromium
Screenshots go to tests/shots/. Add "no" to refuse every offer."""
import pathlib,sys,time
from playwright.sync_api import sync_playwright
SH=pathlib.Path(__file__).parent/'shots';SH.mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':760});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto((pathlib.Path(__file__).resolve().parents[1]/'index.html').as_uri());[pg.add_script_tag(path=str(pathlib.Path(__file__).parent/n)) for n in ('sample.js','builder.js')];pg.evaluate('()=>{shut();sampleTower();home()}');pg.wait_for_timeout(9000);pg.screenshot(path=str(SH/'a.png'))
    # real pointer build
    n=pg.evaluate('storeys.items.size');pg.click('[data-t=office]');xy=pg.evaluate('()=>{const c=document.querySelector("#cv").getBoundingClientRect(),m=storeys.cam;return [c.left+c.width/2+(35*12-m.x)*m.z,c.top+c.height/2+(-2.5*36-m.y)*m.z]}')
    pg.mouse.move(*xy);pg.mouse.down();pg.mouse.up();print('mouse build',n,pg.evaluate('storeys.items.size'));pg.keyboard.press('Control+z');print('undo',pg.evaluate('storeys.items.size'));pg.keyboard.press('Escape')
    s=time.time();print('\n'.join(pg.evaluate("yes=>runBuilder({yes})",'no' not in sys.argv)));print('bot s',time.time()-s)
    pg.evaluate("()=>{const d=JSON.parse(JSON.stringify(storeys.dump()));storeys.load(d);while(storeys.S.T%1440<750)storeys.step(.6);document.querySelector('#dlg').hidden=true;storeys.home();storeys.cam.z=.95;storeys.cam.y=-330}");print('loaded pop',pg.evaluate('storeys.pop()'))
    pg.wait_for_timeout(500);pg.screenshot(path=str(SH/'b.png'))
    print('draw ms',pg.evaluate('()=>{const t=performance.now();for(let i=0;i<20;i++)storeys.draw();return (performance.now()-t)/20}'))
    pg.evaluate("()=>{while(storeys.S.T%1440<1180)storeys.step(.6);storeys.cam.z=1.6;storeys.cam.y=-280}");pg.click('[data-k=mood]');pg.click('[data-k=mood]');pg.wait_for_timeout(400);pg.screenshot(path=str(SH/'c.png'))
    pg.set_viewport_size({'width':400,'height':780});pg.evaluate('()=>{sampleTower();storeys.speed=1}');pg.wait_for_timeout(600);pg.evaluate('storeys.home()');pg.wait_for_timeout(3000);pg.screenshot(path=str(SH/'d.png'))
    print('sw',pg.evaluate('document.documentElement.scrollWidth'));print(errs[:5]);b.close()
