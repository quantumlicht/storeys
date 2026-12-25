"""Builds, demolishes, reloads and plays at random to catch freezes, errors and impossible states.
Usage: python3 tests/fuzz.py [seeds] [actions]. A freeze is reported with the action that caused it."""
import os, pathlib, random, signal, sys
from playwright.sync_api import sync_playwright
SEEDS=int(sys.argv[1]) if len(sys.argv)>1 else 4;N=int(sys.argv[2]) if len(sys.argv)>2 else 250
last=['start']
def stuck(*_): print('FROZEN during',last[0],flush=True);os.system('pkill -P %d'%os.getpid());os._exit(1)
signal.signal(signal.SIGALRM,stuck)
HELP="""()=>{shut();speed=0;S.nextAsk=2;S.cash=1e9;S.star=5;
window.put=(t,f,x,f1,x1)=>{const w=D[t].w||1;commit(plan(t,{x0:x+w/2,x1:(x1??x)+w/2,cx0:x,cx1:x1??x,f0:f,f1:f1??f}))};
window.slowest=0;window.play=n=>{for(let i=0;i<n;i++){const t=performance.now();step(.6);slowest=Math.max(slowest,performance.now()-t);$('ask').hidden=true;cards=[];if(S.ask){answer(Math.random()<.5);S.ask=null}}};
window.sane=()=>{const e=[];if(!Number.isFinite(S.cash))e.push('cash');for(const r of items.values()){if(!Number.isFinite(r.mood))e.push('mood '+r.t);if(r.in<0||(D[r.t].n0&&r.in>r.n+1))e.push('occupancy '+r.t+' '+r.in+'/'+r.n);if(r.cars)for(const c of r.cars)if(!Number.isFinite(c.y)||c.y<r.lo-.01||c.y>r.hi+.01)e.push('car outside shaft')}if(agents.some(a=>!Number.isFinite(a.x)))e.push('person nowhere');for(const[g,front]of[[occ,false],[way,true]])for(let f=LO;f<=HI;f++)for(let x=0;x<W;x++){const id=g[f-LO][x];if(!id)continue;const r=items.get(id);if(!r)e.push('ghost cell');else if(isWay(r.t)!==front)e.push('wrong layer '+r.t);else if(!built[f-LO][x])e.push('floating '+r.t)}for(const r of items.values()){const g=layer(r.t);for(let f=r.lo??r.f;f<=(r.hi??r.f);f++)for(let x=r.x;x<r.x+r.w;x++)if(g[f-LO][x]!==r.id)e.push('overlap '+r.t)}for(const r of items.values())if(D[r.t].vis&&((r.line?.length||0)>LINE||r.in>D[r.t].seat))e.push('crowded '+r.t);for(const l of list('waste'))if((l.busy||0)<0||l.busy>PORTERS)e.push('porters '+l.busy);for(const l of list('guard'))if((l.busy||0)<0||l.busy>GUARDS)e.push('guards '+l.busy);if(!S.alarm)for(const r of items.values())if(r.hot||r.wet||r.out)e.push('stuck '+r.t);if(S.alarm&&S.T-S.alarm.t0>LIMIT+20)e.push('endless alarm');if(S.alarm)for(const s of S.alarm.spots)if(s.sent<0||s.on<0||s.on>s.sent)e.push('crew '+s.on+'/'+s.sent);if(agents.length>6000)e.push('crowd '+agents.length);return e}}"""
with sync_playwright() as p:
    bad=0
    for seed in range(SEEDS):
        rnd=random.Random(seed);b=p.chromium.launch();pg=b.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto((pathlib.Path(__file__).resolve().parents[1]/'index.html').as_uri());pg.wait_for_timeout(200);pg.evaluate(HELP)
        kinds=pg.evaluate('Object.keys(D)');rooms=[k for k in kinds if k not in('lobby','slab')]
        for i in range(N):
            f,x=rnd.choice([rnd.randint(-5,8),rnd.randint(-15,100)]),rnd.randint(0,89)
            js=rnd.choices([
                lambda:f"put('lobby',0,{rnd.randint(0,40)},0,{rnd.randint(40,89)})",
                lambda:f"put('slab',{f},{x},{f+rnd.randint(0,3)},{min(89,x+rnd.randint(0,30))})",
                lambda:f"put('{rnd.choice(rooms)}',{f},{x},{f+rnd.randint(0,2)},{min(89,x+rnd.randint(0,30))})",
                lambda:f"put('{rnd.choice(['lift','service','express'])}',{rnd.randint(-3,4)},{x},{rnd.randint(1,20)},{x})",
                lambda:"swap=%s"%rnd.choice(['true','false']),lambda:f"demolish({f},{x})",lambda:"doUndo()",lambda:f"startAlarm('{rnd.choice(['fire','leak','cut'])}');$('ask').hidden=true;cards=[]",lambda:"callHelp()",lambda:"const l=list('guard')[0];if(l)drill(l)",
                lambda:"(()=>{const l=[...items.values()].filter(r=>r.cars);if(!l.length)return;const r=l[%d%%l.length];setCars(r,%d);r.sch=Array.from({length:8},()=>[(Math.random()*4)|0,1+((Math.random()*8)|0)]);toggleStop(r,r.lo+%d%%(r.hi-r.lo+1))})()"%(rnd.randint(0,99),rnd.randint(1,8),rnd.randint(0,40)),
                lambda:"for(const r of items.values())r.price=(Math.random()*3)|0",
                lambda:"load(JSON.parse(JSON.stringify(dump())))",
                lambda:"draw();ui();menu('report');menu('goals');shut()",
                lambda:f"advertise('{rnd.choice(['work','home','stay'])}')",
                lambda:"commit(list('stairs').map(upgrade))",
                lambda:f"play({rnd.choice([50,400,2400])})"],weights=[2,5,16,6,4,5,4,4,1,1,3,1,1,1,1,1,12])[0]()
            last[0]=f'seed {seed} action {i}: {js}';signal.alarm(30)
            try: pg.evaluate('()=>{'+js+'}')
            except Exception as e: errs.append(last[0]+' -> '+str(e).splitlines()[0])
            s=pg.evaluate('sane()')
            if s: errs.append(last[0]+' -> '+', '.join(sorted(set(s))[:3]))
            if len(errs)>4:break
        signal.alarm(0)
        print(f'seed {seed}: {i+1} actions, day',pg.evaluate("dayN()+1"),'rooms',pg.evaluate('items.size'),'people',pg.evaluate('pop()'),'slowest step',pg.evaluate('Math.round(slowest)'),'ms',errs[:4] or 'ok',flush=True);bad+=len(errs);b.close()
    sys.exit(bool(bad))
