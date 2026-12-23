"""Renders each sound effect offline, checks it is audible and unclipped, and exercises live audio."""
import pathlib, struct, wave, math
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).resolve().parents[1];SH=R/'tests/shots';SH.mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=user-gesture-required']);pg=b.new_page(viewport={'width':1100,'height':760});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((R/'index.html').as_uri());pg.add_script_tag(path=str(R/'tests/sample.js'));pg.evaluate('()=>{shut();sampleTower()}');bad=[]
    for n in pg.evaluate('Object.keys(FX)'):
        d=pg.evaluate('n=>renderSound(n).then(a=>Array.from(a))',n);pk=max(map(abs,d))
        end=max(i for i,v in enumerate(d) if abs(v)>pk*.01)/48000
        on=d[:max(1,int(end*48000))];rms=math.sqrt(sum(v*v for v in on)/len(on))
        zc=sum((a<0)!=(c<0) for a,c in zip(on,on[1:]))/2/max(end,.001)
        print(f'{n:6} peak {pk:.2f}  rms {rms:.3f}  length {end:.2f}s  brightness ~{zc:.0f} Hz')
        if not .03<pk<.99:bad.append(n)
        with wave.open(str(SH/f'{n}.wav'),'wb') as w:
            w.setparams((1,2,48000,0,'NONE',''));w.writeframes(b''.join(struct.pack('<h',int(max(-1,min(1,v))*32767)) for v in d))
    print('before a click:',pg.evaluate('A&&A.ac.state'))
    pg.click('[data-v="3"]');pg.wait_for_timeout(1500)
    print('after a click:',pg.evaluate('A.ac.state'),'loops',pg.evaluate('!!A.loops'))
    pg.evaluate("S.wx='rain'");pg.wait_for_timeout(5000)
    print('played',pg.evaluate('Object.keys(A.last)'),'loop levels',pg.evaluate("Object.fromEntries(Object.entries(A.loops).map(([k,v])=>[k,+v.value.toFixed(3)]))"))
    pg.keyboard.press('m');print('muted',pg.evaluate('VOL'));pg.keyboard.press('m');print('restored',pg.evaluate('VOL'))
    pg.click('[data-k=menu]');pg.locator('#vol-amb').scroll_into_view_if_needed();pg.screenshot(path=str(SH/'menu.png'))
    pg.fill('#vol-amb','25');print('slider',pg.evaluate('VOL'))
    print('errors',errs,'bad levels',bad);b.close()
    assert not errs and not bad
