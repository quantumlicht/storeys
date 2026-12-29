"""Checks building over rooms, layered lifts, shortcuts, waste, the inspector and VIPs."""
import pathlib
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).resolve().parents[1];SH=R/'tests/shots';SH.mkdir(exist_ok=True);bad=[]
def ok(n,v,extra=''):
    print(('pass ' if v else 'FAIL ')+n,extra)
    if not v: bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch();er=[];pg=b.new_page(viewport={'width':1280,'height':800});pg.on('pageerror',lambda e:er.append(str(e)))
    pg.goto((R/'index.html').as_uri());pg.wait_for_timeout(300)
    # a new game: an empty lot that explains itself
    ok('new towers start empty',pg.evaluate("items.size===0&&built.every(r=>r.every(v=>!v))&&S.cash===420000"));pg.evaluate("()=>{shut();speed=0;home();ui()}");pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'empty.png'))
    T=[pg.inner_text('#tip')]
    def at(f,x): return pg.evaluate("([f,x])=>{const c=cv.getBoundingClientRect();return [c.left+wx((x+.5)*CW),c.top+wy(FY(f)+18)]}",[f,x])
    def draw(k,a,z):
        pg.keyboard.press(k);pg.mouse.move(*at(*a));pg.mouse.down();pg.mouse.move(*at(*z),steps=6);pg.mouse.up();pg.keyboard.press('Escape');pg.evaluate('ui()');T.append(pg.inner_text('#tip'))
    draw('f',(0,31),(0,60));draw('l',(0,44),(2,44));draw('o',(1,50),(1,57));draw('o',(1,34),(1,40));draw('c',(0,50),(0,50))
    ok('first steps lead from lobby to lunch',all(w in t for w,t in zip(('Lobby','Lift','Office','Office','Café'),T)),[t[:34] for t in T]);pg.screenshot(path=str(SH/'steps.png'))
    ok('small gaps are bridged',pg.evaluate("list('office').length===4&&list('office').every(reach)"))
    ok('the first tenants arrive',pg.evaluate("()=>{for(let i=0;i<2400;i++)step(.6);return pop()>7&&S.cash>0}"),pg.evaluate('[pop(),Math.round(S.cash)]'))
    ok('a broke empty tower gets a lifeline',pg.evaluate("()=>{blank();dirty=true;S.cash=10;for(let i=0;i<2400;i++)step(.6);return S.cash>=100000}"))
    pg.add_script_tag(path=str(R/'tests/sample.js'))
    pg.evaluate("()=>{sampleTower();shut();speed=0;S.cash=5e6;S.nextAsk=1e6;home()}")
    E=pg.evaluate
    def xy(f,x): return E("([f,x])=>{const c=cv.getBoundingClientRect();return [c.left+wx((x+.5)*CW),c.top+wy(FY(f)+18)]}",[f,x])
    def click(f,x,**k): pg.mouse.move(*xy(f,x));pg.mouse.click(*xy(f,x),**k)
    # keys
    pg.keyboard.press('o');ok('O picks the office',E('tool')=='office');pg.keyboard.press('o');ok('again puts it down',E('tool') is None)
    pg.keyboard.press('q');ok('locked rooms explain',E('tool') is None and 'unlocks at 4' in pg.inner_text('#toast'))
    pg.keyboard.press('a');click(1,34,button='right');ok('right click puts the tool down',E('tool') is None)
    ok('no key is used twice',E("new Set(Object.values(KEYS)).size===Object.keys(KEYS).length&&Object.keys(D).every(t=>keyOf(t))"))
    # the lobby is refitted by itself when a star is earned
    E("()=>{home();cam.z=2.6;cam.x=43*CW;cam.y=-40}");pg.wait_for_timeout(300)
    look=lambda:E("()=>{draw();const c=cv.getContext('2d'),r=dpr;let h=0;const d=c.getImageData(wx(32*CW)*r,wy(-34)*r,240,60).data;for(let i=0;i<d.length;i+=16)h=(h*31+d[i])|0;return h}")
    seen=[look()];E("()=>{while(pop()<STAR[2].pop){const r=mk('apt',30,(list('apt').length*6)%84);r.n=8;r.mood=95}for(let i=0;i<=STAR[2].hold;i++)rate();agents.length=0}");pg.wait_for_timeout(300);seen.append(look());ok('earning a star refits the lobby',E('S.star')==2 and seen[0]!=seen[1],pg.inner_text('#toast')[:60])
    E("()=>{for(const r of list('apt'))if(r.f===30)remove(r);built[row(30)].fill(0);dirty=true;$('toast').classList.remove('on')}")
    for n in range(1,6):
        E("n=>{S.star=n;stale=true;palette();S.wx='clear'}",n);pg.wait_for_timeout(350);pg.screenshot(path=str(SH/f'lobby{n}.png'));seen.append(look())
    ok('five different lobbies',len(set(seen[2:]))==5);E("()=>{S.star=1;stale=true;palette();home()}")
    # sections
    ok('everything has exactly one section',E("()=>{const a=SECTIONS.flatMap(s=>s[2]);return a.length===new Set(a).size&&Object.keys(D).every(t=>a.includes(t))&&a.every(t=>D[t])}"))
    pg.click('[data-sec=fun]');ok('a section folds',pg.locator('[data-t=cafe]').count()==0);pg.keyboard.press('c');ok('a key opens its section',pg.locator('[data-t=cafe][aria-pressed=true]').count()==1);pg.keyboard.press('Escape')
    ok('folding is remembered',E("()=>{fold('work',false);const v=localStorage.getItem('storeys-sections');fold('work',true);return !v.includes('work')}"))
    E("()=>{S.star=5;unfolded=SECTIONS.map(s=>s[0]);palette()}");h=E("$('build').scrollHeight");pg.screenshot(path=str(SH/'list.png'));print('   full list height, all open',h);E("()=>{S.star=1;palette()}")
    # build over
    old=E("({t:items.get(O(1,34)).t,id:O(1,34),n:items.size,cash:S.cash})");pg.keyboard.press('c');click(1,35);ok('blocked without Shift',E('items.size')==old['n'] and 'Shift' in pg.inner_text('#toast'))
    pg.keyboard.down('Shift');pg.mouse.move(*xy(1,34));pg.wait_for_timeout(80);pg.screenshot(path=str(SH/'over.png'));pg.mouse.down();pg.mouse.up();pg.keyboard.up('Shift')
    now=E("({t:items.get(O(1,34)).t,cash:S.cash,swap})");ok('Shift replaces it',now['t']=='cafe' and not now['swap'],f"{old['t']} to {now['t']}, cost {old['cash']-now['cash']:.0f}")
    pg.keyboard.press('Escape');pg.keyboard.press('Control+z');u=E("({t:items.get(O(1,34)).t,cash:S.cash})");ok('one undo restores all',u['t']==old['t'] and abs(u['cash']-old['cash'])<1)
    # one price for all, for every kind of room with a price
    r=E("""()=>{const out=[];for(const t of Object.keys(D).filter(t=>D[t].rent||D[t].fee)){const a=mk(t,30,0),b=mk(t,31,0);a.price=2;sel=a.id;ui();const btn=document.querySelector('#insp [data-k=all]');if(btn)btn.click();if(!btn||b.price!==2||document.querySelector('#insp [data-k=all]'))out.push(t);remove(a);remove(b)}for(const f of[30,31])built[row(f)].fill(0);sel=0;ui();dirty=true;return out}""")
    ok('one price for all works for every priced room',not r,r)
    # lift and stairs in front of rooms
    n=E("[...items.values()].filter(r=>!isWay(r.t)).length");pg.keyboard.press('l');pg.mouse.move(*xy(0,50));pg.mouse.down();pg.mouse.move(*xy(2,50),steps=4);pg.mouse.up();pg.keyboard.press('t');click(1,35);pg.keyboard.press('Escape')
    ok('lift and stairs go in front, rooms stay',E("list('lift').length===2&&list('stairs').length===1&&[...items.values()].filter(r=>!isWay(r.t)).length")==n)
    ok('people use them',E("()=>{let k=0;for(let i=0;i<900;i++){step(.5);if(list('lift')[1].cars.some(c=>c.load.length))k=1}return k===1}"))
    click(2,50);a=E("items.get(sel)?.t");click(2,50);c=E("items.get(sel)?.t");ok('click front, then behind',a=='lift' and c not in('lift',None),f'{a}, {c}');E("sel=0;who=null;ui()")
    ok('save keeps both layers',E("()=>{const k=()=>[...items.values()].map(r=>r.t+r.f+','+r.x).sort().join();const a=k();load(JSON.parse(JSON.stringify(dump())));return a===k()}"))
    pg.keyboard.press('d');pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'clear.png'));ok('see-through is remembered',E("GFX.clear&&localStorage.getItem('storeys-graphics').includes('\"clear\":true')"));pg.keyboard.press('d')
    # escalators: the upgrade, routes, speed, undo, saves, upkeep, refunds and scenarios
    r=E("""()=>{sampleTower();shut();speed=0;S.star=1;S.cash=1e6;undo=[];for(let f=0;f<5;f++)for(let x=20;x<60;x++)built[row(f)][x]||=f?1:2;
      const l=list('lift')[0];l.lo=0;l.hi=3;const s=[0,1,2].map(f=>mk('stairs',f,54));dirty=true;const o=[],via=f=>route(0,54,f,54).map(p=>p.r.t).join();
      const t=r=>{const a={st:'stair',x:54,f:r.f,y:r.f,p:0,i:0,path:[{r,from:r.f,to:r.f+1}],tx:0,v:1};let n=0;while(a.st==='stair'){stepAgent(a,1);n++}return n};
      const btn=()=>document.querySelector('#insp [data-k=esc]'),kinds=()=>[...items.values()].filter(r=>isStair(r.t)).sort((a,b)=>a.f-b.f).map(r=>r.t[0]).join('');
      sel=s[0].id;ui();o.push(!!btn(),via(3),t(s[0]));S.star=2;S.cash=23999;ui();o.push(btn().disabled);S.cash=1e6;ui();btn().click();
      o.push(S.cash,kinds(),document.querySelector('#insp h2').textContent,!!btn());doUndo();o.push(S.cash,kinds());
      const at=(f,g)=>plan('escalator',{x0:55.5,x1:55.5,cx0:55,cx1:55,f0:f,f1:g});commit(at(0,2));o.push(S.cash,kinds(),via(3),t(s[0]),route(0,54,3,54,true).map(p=>p.r.t).join(),at(0,0)[0].e);
      const d=JSON.parse(JSON.stringify(dump()));load(d);o.push(kinds());const old=JSON.parse(JSON.stringify(dump()));old.i.forEach(r=>{if(r.t==='escalator'&&r.f<2){r.t='stairs';r.es=1}else if(r.t==='escalator')r.t='stairs'});load(old);o.push(kinds());
      sel=0;const c=S.cash;demolish(0,55);o.push(S.cash-c);doUndo();o.push(S.cash-c,kinds());return o}""")
    ok('stairs upgrade one by one or as a stack, and escalators route, undo and save',r==[False,'lift',5,True,976000,'ess','Escalator',False,1000000,'sss',928000,'eee','escalator,escalator,escalator',2,'lift','Another lift or staircase is in the way.','eee','ees',12800,0,'ees'],r)
    E("()=>{sampleTower();shut();speed=0;S.star=2;S.cash=1e6;undo=[];palette();home();ui()}");pg.wait_for_timeout(300)
    r=[pg.locator('[data-t=escalator]').count()];pg.keyboard.press('.');r.append(E('tool'));pg.wait_for_timeout(100);click(0,40);r+=E("[list('escalator').length,S.cash]");pg.screenshot(path=str(SH/'escalator.png'));pg.keyboard.press('Escape');pg.keyboard.press('Control+z');r+=E("[list('escalator').length,S.cash]")
    ok('escalators are in the build list, with a key',r==[1,'escalator',1,968000,0,1000000],r)
    ok('building keys leave the other shortcuts alone',E("()=>[...'dgmz1234+-= '].every(k=>!Object.hasOwn(KEYS,k))"));pg.keyboard.press('g');ok('G still opens the objectives',E("!$('dlg').hidden&&$('dlg').textContent.includes('Objectives')&&!tool"));E("shut()")
    r=E("""()=>{const run=t=>{sampleTower();S.cash=1e6;S.star=2;mk(t,0,54);S.led={};midnight();return S.last['Upkeep and wages']};const a=run('stairs')-run('escalator');
      enterScene('sliver');shut();const q=mk('stairs',0,40);S.star=3;S.cash=1e6;sel=q.id;ui();const o=[a,banned('escalator'),!!document.querySelector('#insp [data-k=esc]')];sel=0;leaveScene();shut();return o}""")
    ok('escalators cost upkeep and stay out of scenarios',r==[500,True,False],r)
    E("()=>{sampleTower();shut();speed=0;sel=0;S.cash=5e6;S.nextAsk=1e6;home();ui()}")
    # automatic timetables: directions, learning, limits, taking over, comparing, saving and scenarios
    r=E("""()=>{sampleTower();shut();speed=0;S.cash=1e6;S.T=1440*7+300;const o=[],l=list('lift')[0],P=()=>l.sch.map(s=>s.join('/')).join(' ');setCars(l,5);l.seen=l.was=l.least=null;
      setAuto(l,true);o.push(P());for(const r of list('office'))r.t='apt';setAuto(l,false);l.sch=PLANS.always();setAuto(l,true);o.push(P());
      l.sch=PLANS.always();const S1=(w,n,u,b)=>[w,n,u,b],put=(i,v)=>{l.seen=Array(8).fill(null);l.seen[i]=v};
      put(1,S1(1,60,50,2));retime(l,true);o.push(l.sch[1].join(),l.was[1],l.seen[1]);
      put(1,S1(1,60,50,2));retime(l,true);o.push(l.sch[1].join());
      put(1,S1(9,60,50,3));retime(l,true);o.push(l.sch[1].join(),l.least[1],l.was[1]);
      put(1,S1(1,60,50,1));retime(l,true);o.push(l.sch[1].join());
      put(3,S1(0,0,50,0));retime(l,true);o.push(l.sch[3][1]);
      put(1,S1(1,60,60,2));retime(l,true);o.push(l.sch[1][0]);put(1,S1(1,60,80,2));retime(l,true);o.push(l.sch[1][0]);put(1,S1(1,60,60,2));retime(l,true);o.push(l.sch[1][0]);
      buyCars(l,1);o.push(l.sch.every(s=>s[1]===8),l.least);return o}""")
    ok('Automatic follows the crowd, parks spare cars and learns its limit',r==['1/8 0/8 2/8 0/8 2/8 0/8 1/8 0/8','2/8 0/8 1/8 0/8 2/8 0/8 1/8 0/8','0,3',1,None,'0,3','0,8',4,9,'0,4',1,0,1,1,True,None],r)
    r=E("""()=>{sampleTower();shut();speed=0;S.cash=1e6;S.nextAsk=S.nextVip=1e6;S.T=1440*7-5;const o=[],l=list('lift')[0];setCars(l,3);l.sch=PLANS.always();
      while(dayN()<8)step(.6);o.push(l.seen.slice(0,3).every(s=>s&&s[1]>0),l.seen[0][2]>60,l.seen[4]);const old=l.seen[0][0];
      forget(l,[0]);o.push(l.seen[0],l.was[0]===old,l.seen[2]!==null);while(hour()<8)step(.6);forget(l,[0]);o.push(l.tally[0]);while(dayN()<9)step(.6);o.push(l.seen[0]);while(dayN()<10)step(.6);o.push(l.seen[0]!==null,slotSays(l,0).includes('was '+old+' before'));
      setAuto(l,true);l.least=Array(8).fill(2);const k=()=>{const r=list('lift')[0];return JSON.stringify([r.auto,r.sch,r.seen,r.was,r.least])},a=k();load(JSON.parse(JSON.stringify(dump())));o.push(k()===a);
      const d=JSON.parse(JSON.stringify(dump()));d.i.forEach(r=>{r.sn=[['x',null],5,'<b>'];r.wa='q';r.le=[99,-4,'z']});load(d);const r=list('lift')[0];o.push(r.seen[0].every(Number.isFinite),r.least[0],r.was===undefined);for(let i=0;i<2500;i++)step(.6);
      d.i.forEach(r=>{delete r.au;delete r.sn;delete r.wa;delete r.le});load(d);o.push(list('lift')[0].auto===undefined);return o}""")
    ok('waits are measured whole, compared with before, and saved',r==[True,True,None,None,True,True,None,None,True,True,True,True,8,True,True],r)
    r=E("""()=>{sampleTower();shut();speed=0;S.cash=1e6;S.T=1440*7+600;const o=[];commit(plan('lift',{x0:22,x1:22,cx0:22,cx1:22,f0:0,f1:2}));const n=list('lift')[1],l=list('lift')[0];o.push(n?.auto,l.auto);
      setCars(l,4);l.sch=PLANS.office();l.sch[0][1]=1;l.past=[[8,40,30,20,2,0,100]];sel=l.id;ui();const b=()=>$('insp').querySelector('[data-k=runall]');o.push(b().textContent);menu('report');const q=$('dlg').querySelector('[data-runall]');o.push(!!q);q.click();o.push(l.sch[0][1],l.auto,liftCheck(l).k);
      $('dlg').querySelector('[data-k=auto-all]').click();o.push(l.sch.every(s=>s[1]===8));o.push(l.auto,!!$('dlg').querySelector('[data-k=auto-all]'));shut();
      sel=l.id;menu('sched');o.push($('dlg').querySelectorAll('.why').length,$('dlg').querySelector('[data-k=plan-auto]').getAttribute('aria-pressed'));$('dlg').querySelector('[data-run="0,-1"]').click();o.push(l.auto,runAt(l,0),$('dlg').querySelector('[data-k=plan-auto]').getAttribute('aria-pressed'));
      $('dlg').querySelector('[data-k=plan-auto]').click();$('dlg').querySelector('[data-k=plan-copy]').click();o.push(l.auto,n.auto);return o}""")
    ok('new lifts are automatic, one click runs parked cars, and touching a timetable takes over',r==[1,None,'Run all 4 cars',True,8,None,'new',True,1,False,8,'true',None,3,'false',1,1],r)
    pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'timetable.png'));pg.set_viewport_size({'width':400,'height':780});pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'timetable-phone.png'));pg.set_viewport_size({'width':1280,'height':800})
    r=E("""()=>{shut();enterScene('brink');shut();S.cash=1e7;const l=list('lift')[0],a=JSON.stringify(l.sch);setAuto(l,true);sel=l.id;menu('sched');const o=[l.auto,!!$('dlg').querySelector('[data-k=plan-auto]')];shut();retimeAll();o.push(JSON.stringify(l.sch)===a);sel=0;leaveScene();shut();return o}""")
    ok('scenarios keep their timetables by hand',r==[None,False,True],r)
    E("()=>{sampleTower();shut();speed=0;sel=0;S.cash=5e6;S.nextAsk=1e6;home();ui()}")
    # a queue that is cleared and comes back before the next step must not strand whoever was in it
    r=E("""()=>{const run=undoIt=>{sampleTower();shut();speed=0;sel=0;S.nextAsk=S.nextVip=1e6;agents.length=0;const l=list('lift')[0];let ok=null;l.cars.forEach(c=>c.off=1e6);
        const a=trip(1,l.x+1.5,0,l.x+1.5,null,v=>ok=v)||agents.at(-1);for(let i=0;i<20&&a.st!=='wait';i++)stepAgent(a,.5);const was=a.st;undoIt(l);stepAgent(a,.5);for(let i=0;i<20&&a.st!=='wait';i++)stepAgent(a,.5);
        const q=l.q[1],back=a.st==='wait'&&!!q&&q.d.includes(a);for(let i=0;i<400&&!a.dead;i++)stepAgent(a,.5);return [was,back,a.dead,ok,q?.d.length]};
      const o=[run(l=>{demolish(1,l.x+1);doUndo()}),run(l=>{toggleStop(l,1);toggleStop(l,1)})];agents.length=0;return o}""")
    ok('people rejoin a queue that undo or a stop switch cleared',r==[['wait',True,1,False,0]]*2,r)
    E("()=>{sampleTower();shut();speed=0;sel=0;S.cash=5e6;S.nextAsk=1e6;home();ui()}")
    # waste
    E("""()=>{S.star=3;S.wasteFrom=0;S.nextVip=1e6;S.passed=0;S.marks=null;S.visit=0;palette();for(let i=0;i<9000;i++)step(.6);$('ask').hidden=true;cards=[]}""")
    s=E("[smelly,Math.round(Math.max(...[...items.values()].map(r=>r.junk||0)))]");ok('no waste room means smells',s[0]>0,s)
    E("""()=>{for(const l of list('lift'))for(const e of plan('lift',{x0:l.x+1,x1:l.x+1,cx0:l.x+1,cx1:l.x+1,f0:l.lo,f1:-1}))commit([e]);commit(plan('waste',{x0:44,x1:44,cx0:44,cx1:44,f0:-1,f1:-1}));dirty=true}""")
    ok('waste room is reachable',E("list('waste').length===1&&reach(list('waste')[0])"),pg.inner_text('#toast'))
    E("()=>{for(let i=0;i<7200;i++)step(.6);$('ask').hidden=true;cards=[]}");ok('porters clear it and the truck pays',E("smelly===0&&S.took>0"),E("[smelly,S.took]"))
    # inspection: failing, then inviting her back
    E("()=>{tour=null;S.visit=0;S.marks=null;S.passed=0;$('ask').hidden=true;cards=[];const c=list('cafe').concat(list('rest'));c.forEach(r=>remove(r));dirty=true;invite();const d=S.visit;while(dayN()<=d&&!S.marks)step(.5)}")
    ok('no food fails the inspection',E("S.passed===0&&S.marks[3]<35"),E("S.marks"));pg.wait_for_timeout(100)
    while E("!$('ask').hidden"): pg.click('#ask button')
    E("S.star=3;menu('goals')");pg.click('[data-k=invite]');ok('she can be invited back',E("S.visit===dayN()+1"));E("shut()")
    E("()=>{commit(plan('cafe',{x0:20,x1:20,cx0:20,cx1:20,f0:0,f1:0}));if(!list('cafe').length){for(let x=5;x<31;x++)built[row(0)][x]=2;dirty=true;commit(plan('cafe',{x0:20,x1:20,cx0:20,cx1:20,f0:0,f1:0}))}S.marks=null;const d=S.visit;while(dayN()<=d&&!S.marks)step(.5)}");pg.click('#ask [data-c="1"]');pg.wait_for_timeout(150);pg.screenshot(path=str(SH/'verdict.png'));print('   marks',E("S.marks"),'passed',E("S.passed"))
    # VIP: with everything, then with no clean suite
    E("""()=>{$('ask').hidden=true;cards=[];S.passed=1;S.star=3;S.cash=9e6;const put=(t,f,x)=>commit(plan(t,{x0:x+D[t].w/2,x1:x+D[t].w/2,cx0:x,cx1:x,f0:f,f1:f}));for(let f=1;f<4;f++)for(let x=16;x<59;x++)built[row(f)][x]||=1;dirty=true;swap=true;put('suite',3,30);put('suite',3,36);put('rest',2,33);put('garden',3,48);put('shop',1,32);put('cinema',2,17);put('laundry',3,42);swap=false;S.nextVip=0;S.vip=null}""")
    ok('suites placed and connected',E("list('suite').length===2&&list('suite').every(reach)&&list('rest').every(reach)"))
    E("()=>{while(!S.vip)step(.5)}");pg.wait_for_timeout(100);pg.screenshot(path=str(SH/'vip.png'));E("()=>{$('ask').hidden=true;cards=[];while(!tour&&S.vip)step(.5)}");ok('the VIP arrives',E("!!tour&&tour.kind==='vip'"));E("trail()");pg.wait_for_timeout(100)
    pg.click('#ask button');E("speed=0");E("()=>{for(let i=0;i<30;i++)step(.5);ui()}");pg.wait_for_timeout(700);pg.screenshot(path=str(SH/'follow.png'));print('   card:',pg.inner_text('#insp').replace('\n',' | ')[:170])
    v=E("()=>{const a=S.vips;while(S.vip)step(.5);return [S.vips-a,$('toast').textContent]}");ok('and leaves a verdict',True,v)
    E("()=>{$('ask').hidden=true;cards=[];S.vip={id:'cellist',day:dayN()+1};const d=dayN()+1;while(!(dayN()===d&&hour()>11.5))step(.5);for(const r of list('laundry'))remove(r);for(const r of stays()){r.n=0;r.in=0;r.dirty=1}while(S.vip)step(.5)}");ok('no clean suite costs visitors',E("S.mods.some(m=>m.k==='vis'&&m.m===.85)"),pg.inner_text('#toast'))
    # sky lobby: an express to floor 13, a local lift from there up
    E("""()=>{sampleTower();speed=0;S.star=3;S.cash=5e7;S.nextAsk=1e6;S.passed=1;S.nextVip=1e6;S.wasteFrom=1e6;for(let f=1;f<=18;f++)for(let x=31;x<59;x++)built[row(f)][x]||=1;for(let x=20;x<60;x++)built[row(0)][x]=2;dirty=true;palette();
      window.laySky=(x0,x1,f)=>commit(plan('sky',{x0,x1,cx0:x0,cx1:x1,f0:f,f1:f}));window.layLift=(t,x,a,b)=>commit(plan(t,{x0:x+1,x1:x+1,cx0:x+1,cx1:x+1,f0:a,f1:b}));layLift('express',50,0,18);layLift('lift',55,13,18)}""")
    ok('no stop without a sky lobby',E("!stops(list('express')[0],13)&&stops(list('express')[0],10)"))
    E("laySky(40,50,3)");m=pg.inner_text('#toast');E("()=>{laySky(40,45,13);graph()}");few=E("hubs.has(13)");E("()=>{laySky(40,54,13);graph()}")
    ok('needs floor 5 and enough tiles','floor 5' in m and not few and E("hubs.has(13)&&stops(list('express')[0],13)"))
    ok('tenants change lifts there',E("()=>{const r=mk('office',18,40);dirty=true;const p=route(0,0,18,41);return p&&p.map(s=>s.r.t+' '+s.from+'-'+s.to).join(', ')}")=='express 0-13, lift 13-18',E("route(0,0,18,41).map(s=>s.r.t+' '+s.from+'-'+s.to).join(', ')"))
    ok('and arrive',E("()=>{let n=0;for(let i=0;i<30;i++)trip(0,20,18,42,null,o=>n+=o);for(let i=0;i<600;i++)step(.5);return n}")==30)
    pg.wait_for_timeout(100);E("()=>{for(let i=0;i<25;i++)trip(0,30,18,42,null,()=>{});for(let i=0;i<150;i++)step(.5);sel=0;who=null;$('toast').classList.remove('on');cam.z=1.9;cam.x=48*CW;cam.y=-13.4*FH;ui()}");pg.wait_for_timeout(400);pg.screenshot(path=str(SH/'sky.png'))
    ok('it saves',E("()=>{load(JSON.parse(JSON.stringify(dump())));return hubs.has(13)}"))
    ok('removing it is safe',E("()=>{for(let i=0;i<20;i++)trip(13,41,0,20,null,()=>{});for(let i=0;i<20;i++)step(.5);for(let x=40;x<55;x++)if(B(13,x)===2&&!WAY(13,x))demolish(13,x);for(let i=0;i<900;i++)step(.5);const e=list('express')[0];return !hubs.has(13)&&!stops(e,13)&&B(13,41)===1&&!e.q[13]&&!agents.some(a=>a.w0>140)}"))
    # height, depth, old saves and the star clock
    r=E("""()=>{sampleTower();speed=0;S.star=4;S.cash=1e9;S.nextAsk=S.nextVip=S.wasteFrom=1e6;const col=(a,b)=>{for(let f=a;f<=b;f++)for(let x=40;x<52;x++)built[row(f)][x]||=1};col(1,100);dirty=true;
      const at=(t,f,x)=>plan(t,{x0:x+D[t].w/2,x1:x+D[t].w/2,cx0:x,cx1:x,f0:f,f1:f})[0];const a=at('office',100,40),b=at('office',101,40);commit([a]);return [a.e,b.e,!!O(100,42),check('obs',29,40).e]}""")
    ok('floor 100 is the limit',not r[0] and bool(r[1]) and r[2] and '30' in r[3],r)
    r=E("""()=>{const c0=S.cash;for(let f=-1;f>=-15;f--)commit(plan('slab',{x0:44,x1:49,cx0:44,cx1:49,f0:f,f1:f}));const d=[S.deep,check('slab',-16,44).e,Math.round(S.cash-c0)];const c=S.cash;commit(plan('slab',{x0:43,x1:43,cx0:43,cx1:43,f0:-1,f1:-1}));d.push(S.cash<c);load(JSON.parse(JSON.stringify(dump())));d.push(S.deep,B(-15,45),B(100,45),B(0,45));return d}""")
    ok('basement 15 is the limit, finds pay once, both ends save',r[0]==-15 and bool(r[1]) and r[2]>800000 and r[3] and r[4:]==[-15,1,1,2],r);pg.evaluate("$('toast').classList.remove('on');cam.z=1.1;cam.x=46*CW;cam.y=270;stale=true");pg.wait_for_timeout(300);pg.screenshot(path=str(SH/'deep.png'))
    r=E("""()=>{sampleTower();speed=0;const now=JSON.parse(JSON.stringify(dump()));const rooms=now.i.length,g=now.g;delete now.lo;delete now.S.dp;now.g=g.slice(10,56);now.S.star=4;load(now);return [items.size===rooms,B(0,40),B(-1,40),B(1,40),list('office').every(reach),S.star]}""")
    ok('saves from the old depth line up',r==[True,2,0,1,True,4],r)
    r=E("""()=>{sampleTower();speed=0;S.star=2;S.hold=0;for(let i=0;pop()<STAR[3].pop;i++){const r=mk('apt',30+(i/14|0),(i%14)*6);r.n=8;r.mood=95}const o=[];rate();o.push(S.hold);['studio','cowork','gym'].forEach((t,i)=>mk(t,1+(i>1),[59,62,59][i]));dirty=true;for(let x=16;x<72;x++)for(const f of [1,2])built[row(f)][x]||=1;o.push(mixed());for(let i=0;i<20;i++)rate();o.push(S.hold,S.star);const h=homes();h.forEach(r=>r.mood=5);rate();o.push(S.hold);h.forEach(r=>r.mood=95);for(let i=0;i<STAR[3].hold;i++)rate();o.push(S.star);rate();o.push(S.star);for(const r of list('apt'))if(r.f>=30)remove(r);return o}""")
    ok('three stars take six kinds of room, held without a break',r==[0,6,20,2,0,2,3],r)
    # demand: a cap, prices, gluts, campaigns, the forecast and saves
    r=E("""()=>{sampleTower();speed=0;S.star=1;S.lvl=1;const o=[],flat=()=>{for(const k in S.market)S.market[k]={l:Array(8).fill(0),to:0,left:9,news:0}};flat();
      const w0=wanted('work'),c=census();o.push(c.work.let,c.home.let,w0===Math.round(100+.9*4),wanted('home')===Math.round(48+.35*40));
      const off=[];for(let i=0;i<20;i++){const r=mk('office',30,0+(i%14)*6+(i>13?0:0));off.push(r)}const v=off[0];v.n=0;
      const room=interest(v);for(const r of off.slice(0,8))r.n=8;rev++;const none=interest(off[9]);off[9].price=0;const low=interest(off[9]);off[9].price=2;const high=interest(off[9]);off[9].price=1;
      o.push(room>0,none===0,low>0,high===0,tide(v)===LEVELS[1].glut,Math.round(rentOf(v))===Math.round(7000*.75*.75),marketSays('work').k);
      const cw=mk('cowork',31,0);o.push(tide(cw)===1);remove(cw);for(const r of off)remove(r);built[row(30)].fill(0);built[row(31)].fill(0);dirty=true;return o}""")
    ok('demand caps letting, and a glut lowers rents but not for co-working',r==[40,4,True,True,True,True,True,True,True,True,'glut',True],r)
    r=E("""()=>{const o=[];S.cash=1e6;S.T=1440*5+600;const a=wanted('work'),c=adCost('work');o.push(advertise('work'),1e6-S.cash===c,wanted('work')===Math.round((100+.9*4)*1.2)&&a<wanted('work'),wanted('work',5)===a,advertise('work'),advertise('stay'));
      S.market.home.l=[0,.1,.2,.3,.4,.5,.6,.7];o.push(outlook('home'));const l=[...S.market.home.l];turnMarkets();o.push(S.market.home.l[0]===l[1]&&S.market.home.l.length===8);
      const before=JSON.stringify([dumpMarkets(),S.ads.work,S.grace]);load(JSON.parse(JSON.stringify(dump())));o.push(JSON.stringify([dumpMarkets(),S.ads.work,S.grace])===before);
      const d=JSON.parse(JSON.stringify(dump()));d.S.mt={work:{l:['x',9,null,1,1,1,1,1],to:'<b>',left:-4},home:7};d.S.ad={work:1e9};d.S.gr='q';load(d);o.push(Object.values(S.market).every(m=>m.l.length===8&&m.l.every(v=>v>=-1&&v<=1))&&S.ads.work<=dayN()+AD.days&&Number.isFinite(wanted('work')));
      delete d.S.mt;delete d.S.ad;delete d.S.gr;load(d);o.push(S.early,S.grace-dayN(),marketOn(),interest(list('office')[0]));for(let i=0;i<8*2400;i++)step(.6);$('ask').hidden=true;cards=[];o.push(marketOn());return o}""")
    ok('campaigns, forecasts and saves hold up, and old towers get a week',r==[True,True,True,True,False,False,1,True,True,True,True,7,False,1,True],r)
    r=E("""()=>{sampleTower();speed=0;S.star=3;const o=[],f=mk('family',30,0),h=mk('hq',31,0),s=mk('studio',30,20);f.n=5;f.mood=h.mood=90;h.n=20;const e=[eff(f),eff(h)];o.push(why(f).some(w=>w.includes('gym')),why(h).some(w=>w.includes('restaurant')),check('hq',9,20).e.includes('floor 10'));
      mk('gym',0,16);mk('rest',0,0);for(let x=0;x<60;x++)built[row(0)][x]=2;dirty=true;o.push(eff(f)-e[0],eff(h)-e[1]);const c=mk('cafe',30,23);o.push(noise(s),noise(mk('apt',30,28))>0);for(const r of [...items.values()])if(r.f>=30)remove(r);for(const g of [30,31])built[row(g)].fill(0);dirty=true;return o}""")
    ok('families want a gym, head offices a restaurant, studios do not mind noise',r==[True,True,True,18,18,0,True],r)
    r=E("""()=>{sampleTower();speed=0;S.star=2;S.cash=1e6;ui();const o=[!$('market').hidden,$('market').textContent.includes('Hotel')];$('market').click();o.push($('dlg').querySelectorAll('.bars').length);$('dlg').querySelector('[data-ad=home]').click();o.push(adLeft('home'),$('dlg').querySelector('[data-ad=home]').disabled,$('dlg').textContent.includes('Campaign running, 5 days left'));return o}""")
    ok('the demand panel opens from the goals card and runs a campaign',r==[True,True,3,5,True,True],r);pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'demand.png'));E("shut()")
    E("""()=>{S.star=5;S.lvl=1;for(const r of [...items.values()])if(!r.cars)remove(r);for(let f=0;f<5;f++)for(let x=16;x<75;x++)built[row(f)][x]=f?1:2;put1('gym',0,48);put1('cafe',0,30);put1('studio',1,30);put1('studio',1,33);put1('studio',1,36);put1('studio',1,39);put1('cowork',1,48);put1('cowork',1,56);put1('family',2,30);put1('family',2,48);put1('family',3,48);put1('hq',3,30);put1('hq',4,48);put1('office',4,30);put1('apt',4,36);dirty=true;for(const r of homes())r.in=Math.min(3,r.n);S.T=1440*8+660;home();cam.z=2;cam.x=47*CW;cam.y=-85;ui()}""");pg.wait_for_timeout(400);pg.screenshot(path=str(SH/'rooms.png'))
    # VIP reports, difficulty, reputation, the missing list and the type view
    vip="""(w,room,seen)=>{const v=VIPS[0],r=mk('suite',9,70);r.mood=room;S.star=4;S.wl=hours();$('ask').hidden=true;cards=[];const c=S.cash,n=S.vips;tour={v,suite:r,settled:1,waits:[w],seen:new Set(seen),kind:'vip'};vipVerdict(tour);const o=[$('ask').querySelector('h2').textContent,$('ask').hidden,$('ask').querySelectorAll('.mark').length,S.cash-c,S.vips-n,$('ask').textContent];remove(r);return o}"""
    E("()=>{sampleTower();speed=0;S.lvl=1;S.nextAsk=S.nextVip=1e6}")
    r=[pg.evaluate(f"()=>({vip})({a})") for a in ("0,95,['rest','garden']","70,95,['rest','garden']","12,60,['rest']","90,10,[]")]
    ok('a VIP report pops up for every outcome',['loved it' in r[0][0],'decent' in r[1][0],'decent' in r[2][0],'not be back' in r[3][0]]==[True]*4 and all(not x[1] and x[2]==3 for x in r) and [x[3:5] for x in r]==[[60000,1],[18000,0],[18000,0],[0,0]] and 'longest wait was 70 minutes' in r[1][5] and 'garden' in r[2][5],r)
    pg.evaluate(f"()=>({vip})(12,60,['rest'])");pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'vip.png'))
    r=E("""()=>{$('ask').hidden=true;cards=[];S.vip={id:'cellist',day:dayN()};tour=null;for(const r of stays())r.dirty=1;vipHour(18);const o=[$('ask').textContent.includes('could not stay'),S.vip];$('ask').hidden=true;for(const r of stays())r.dirty=0;return o}""")
    ok('a VIP with no room gets a report too',r==[True,None],r)
    r=E("""()=>{const r=list('office')[0];r.n=8;r.mood=35;r.price=1;r.felt=null;const o=[];for(const l of [0,1,2]){S.lvl=l;o.push(Math.round(rentOf(r)*goodwill(r)),floorCost()>0)}S.lvl=2;S.rep=33;load(JSON.parse(JSON.stringify(dump())));o.push(S.lvl,S.rep);const d=JSON.parse(JSON.stringify(dump()));delete d.S.lv;delete d.S.rp;load(d);o.push(S.lvl,S.rep);S.lvl=2;starter();o.push(S.lvl);sampleTower();speed=0;return o}""")
    ok('unhappy tenants pay less, by difficulty, and it saves',r[0]==7000 and 2000<r[2]<4000 and 1600<r[4]<r[2] and r[1::2][:3]==[False,True,True] and r[6:]==[2,33,1,75,2],r)
    r=E("""()=>{S.star=3;S.lvl=1;menu('goals');const t=[...document.querySelectorAll('.left')].map(e=>e.textContent)[0];menu();document.querySelector('[data-lvl="2"]').click();const o=[t,S.lvl,$('lvl-note').textContent.includes('60%')];S.lvl=1;shut();return o}""")
    ok('the missing rooms are listed',('Still to build:' in r[0] and '(4 stars)' in r[0] and ' office,' not in r[0].replace('head office','')) and r[1:]==[2,True],r)
    pg.evaluate("()=>{home();ui()}");pg.click('[data-k=kind]');n=pg.locator('#key button').count();pg.wait_for_timeout(300);pg.screenshot(path=str(SH/'types.png'));pg.click('[data-kind=office]');pg.wait_for_timeout(300);pg.screenshot(path=str(SH/'types1.png'));a=E('only1');pg.keyboard.press('Escape');pg.click('[data-k=mood]');b2=E("[over,$('key').hidden]");pg.click('[data-k=mood]');pg.evaluate("()=>{document.activeElement.blur()}");pg.keyboard.press('z');c2=E('over');pg.keyboard.press('z')
    ok('type view colors rooms and picks one out',n==4 and a=='office' and b2==['mood',True] and c2=='kind' and E('over')=='none' and E("Object.keys(D).filter(t=>!D[t].cell&&!TINT[t]).length")==0,[n,a,b2,c2])
    # lobby over shops, at the street and up in the tower
    r=E("""()=>{sampleTower();speed=0;S.star=5;S.cash=1e6;S.nextAsk=S.nextVip=S.wasteFrom=1e6;const o=[],c=list('cafe')[0],x=c.x,p=(t,f,a,b)=>plan(t,{x0:a,x1:b,cx0:a,cx1:b,f0:f,f1:f});swap=false;
      o.push(p('lobby',0,x,x+4).every(k=>k.e));commit(p('lobby',0,x,x+4));o.push(list('cafe').length);swap=true;const pl=p('lobby',0,x,x+4),cash=S.cash;o.push(pl.reduce((a,k)=>a+k.c,0));commit(pl);
      o.push(list('cafe').length,S.cash-cash,skyTiles(0)>0&&O(0,x)===0&&B(0,x)===2);doUndo();o.push(list('cafe').length,S.cash-cash);
      for(let f=1;f<=6;f++)for(let i=20;i<40;i++)built[row(f)][i]||=1;const s=mk('shop',6,24);const b=S.cash,q=p('sky',6,20,33);commit(q);o.push(list('shop').length,b-S.cash,skyTiles(6),!!q.find(k=>k.e));commit(p('sky',6,20,33));o.push(b-S.cash);swap=false;return o}""")
    ok('a lobby can replace shops',r==[True,1,-18000,0,18000,True,1,0,0,14*2500-36000,14,False,14*2500-36000],r)
    # revenue density adds up to the books, saves, and shows on the tower
    r=E("""()=>{sampleTower();speed=0;S.star=3;S.lvl=1;S.nextAsk=S.nextVip=S.wasteFrom=1e6;for(let x=28;x<46;x++)built[row(3)][x]||=1;mk('hotel',3,28);mk('shop',3,40);dirty=true;for(const r of items.values())r.born=-1;let n=0;const d=()=>{const t=dayN();while(dayN()===t&&n++<9000)step(.6);$('ask').hidden=true;cards=[];S.ask=null};d();d();
      const s=[...items.values()].reduce((a,r)=>a+(r.inc?.at(-1)||0),0),b=(S.last.Rent||0)+(S.last['Hotel nights']||0)+(S.last['Shops, food and leisure']||0),T=densityByType(),F=densityByFloor(),o=list('office')[0];
      const o2=[Math.abs(s-b)<items.size,s>20000,T.length>2&&T.every((t,i)=>!i||t.per<=T[i-1].per),Math.abs(dense(o)-o.inc.reduce((a,v)=>a+v)/o.inc.length/6)<.01,F.some(f=>/empty/.test(f.why))];const was=JSON.stringify([...items.values()].map(r=>r.inc));load(JSON.parse(JSON.stringify(dump())));o2.push(JSON.stringify([...items.values()].map(r=>r.inc))===was.replaceAll('undefined','null'));return o2}""")
    ok('revenue density matches the books',r==[True]*6,r)
    pg.click('[data-k=report]');pg.wait_for_timeout(150);pg.evaluate("[...document.querySelectorAll('#dlg h3')].find(h=>h.textContent==='Revenue density').scrollIntoView()");pg.screenshot(path=str(SH/'dens.png'));pg.click('[data-floor]');pg.wait_for_timeout(700);a=E("[$('dlg').hidden,!!ping]")
    pg.click('[data-k=report]');pg.click('[data-k=density]');pg.wait_for_timeout(300);pg.screenshot(path=str(SH/'dens2.png'));b2=E("[over,$('key').hidden,shadeBy>0]");pg.click('[data-off]')
    ok('and colors the tower',a[0] and b2==['money',False,True] and E("[over,$('key').hidden]")==['none',True],[a,b2])
    # bottlenecked storeys
    r=E("""()=>{sampleTower();speed=0;S.star=2;S.cash=1e6;S.nextAsk=S.nextVip=S.wasteFrom=1e6;S.T=1440*8+600;const l=list('lift')[0],o=[];l.past=[[8,40,30,45,2,0,100]];
      S.floors={0:{log:null,past:[[8,30,60,40,100,2,0]]},2:{log:null,past:[[17,45,20,12,0,0,0],[17,9,20,2,0,0,0]]},1:{log:null,past:[[12,3,20,1,50,0,0]]}};
      o.push(jams().map(c=>c.f).join(),floorCheck(2).way,/more cars: 2 in all/.test(jamCause(jams()[0]).say),jamCause(jams()[0]).lifts[0]===l);l.past=[[8,2,30,1,2,0,50]];o.push(/Only one lift/.test(jamCause(jams()[0]).say));l.past=[[8,40,30,45,2,0,100]];
      load(JSON.parse(JSON.stringify(dump())));o.push(jams().length);const a={w0:20,f:2};for(let i=0;i<6;i++)logFloor(a,false,i<1);logFloor({w0:99,f:2,staff:1},true);o.push(floorDay(2,0).join());menu('report');return o}""")
    ok('storeys are ranked by time lost, with a cause',r==['0,2','mostly going down',True,True,True,2,'10,20,6,0,0,1,0'],r)
    pg.click('[data-jam="2"]');pg.wait_for_timeout(1200);a=E("[$('dlg').hidden,Math.abs(cam.y+2.5*FH)<2]");pg.click('[data-k=report]');pg.click('[data-jamlifts="2"]');pg.wait_for_timeout(1200);b2=E("[sel===list('lift')[0].id,Math.abs(cam.y+2.5*FH)<2]")
    E("()=>{buyCars(list('lift')[0],1)}");ok('and lead there, until the lifts change',a==[True,True] and b2==[True,True] and E('jams().length')==0,[a,b2])
    # contracts
    quiet="$('ask').hidden=true;cards=[];"
    r=E("""()=>{sampleTower();speed=0;S.star=2;S.lvl=1;S.cash=1e6;S.nextAsk=S.nextVip=S.wasteFrom=1e6;S.nextDeal=0;$('ask').hidden=true;cards=[];const o=[];for(let i=0;i<20;i++)S.days[i%5]=[50000,44,70];S.wasServed=200;S.T=1440*8+720;
      offerDeal();o.push(!!S.offer,!$('ask').hidden);answerDeal(false);$('ask').hidden=true;o.push(S.deal,S.nextDeal);
      const take=(id,goal)=>{S.deal=null;S.offer={id,goal,pay:100000};answerDeal(true)};
      take('feast',50);S.served=30;dealHour();o.push(S.deal.n);S.served=0;dealHour();o.push(S.deal.n);S.served=55;const c=S.cash,rp=S.rep;dealHour();o.push(S.deal,S.cash-c,S.rep-rp,S.deals,$('ask').textContent.includes('Contract kept'));$('ask').hidden=true;cards=[];return o}""")
    ok('contracts are offered, declined, tracked and paid',r==[True,True,None,12,30,30,None,100000,6,1,True],r)
    r=E("""()=>{const o=[],take=(id,goal)=>{S.deal=null;S.offer={id,goal,pay:100000};answerDeal(true)};take('happy',70);const d0=S.deal.start;S.mood=80;dealNight(d0-1);o.push(S.deal.n);dealNight(d0);S.mood=60;dealNight(d0+1);o.push(S.deal.n);S.mood=71;for(const k of [2,3])dealNight(d0+k);o.push(S.deal.n);
      load(JSON.parse(JSON.stringify(dump())));o.push(S.deal.n,S.deal.goal,S.deals);ui();o.push($('deal').textContent.includes('2 of 3 days'));dealNight(d0+4);o.push(S.deal,S.deals);$('ask').hidden=true;cards=[];
      take('climb',40);S.rep=60;const c=S.cash;for(let k=S.deal.start,i=0;S.deal&&i<9;i++)dealNight(k+i);o.push(S.deal,S.cash-c,S.rep,S.deals);$('ask').hidden=true;cards=[];
      take('fresh',4);const f=S.deal.start;smelly=1;dealHour();dealNight(f);o.push(S.deal.n);smelly=0;dealNight(f+1);o.push(S.deal.n);
      const h=JSON.parse(JSON.stringify(dump()));h.S.de={id:'<b>',goal:'x'};h.S.of={id:'grow',goal:null,pay:'q'};load(h);o.push(S.deal,S.offer.goal);S.offer=null;return o}""")
    ok('streaks reset, survive a save, and missing one costs you',r==[0,0,2,2,70,1,True,None,2,None,-30000,50,2,0,1,None,1],r)
    r=E("""()=>{sampleTower();speed=0;const o=[];S.star=5;S.landmark=0;S.hold=0;S.vips=10;S.deals=8;S.done=MILES.slice(0,20).map(m=>m.id);o.push(meets(LANDMARK));const p=LANDMARK.pop,has=LANDMARK.has;LANDMARK.pop=10;LANDMARK.has='';LANDMARK.app=0;for(let i=0;i<169;i++)rate();ui();o.push(S.star,S.landmark,$('dlg').textContent.includes('golden spire'));shut();load(JSON.parse(JSON.stringify(dump())));o.push(S.landmark,nextGoal());LANDMARK.pop=p;LANDMARK.has=has;LANDMARK.app=75;S.landmark=0;menu('goals');o.push($('dlg').textContent.includes('City landmark, your next goal'));shut();
      const bad=MILES.filter(m=>{const v=m.v();return !v.every(Number.isFinite)}).map(m=>m.id);o.push(bad.length,new Set(MILES.map(m=>m.id)).size===MILES.length);return o}""")
    ok('landmark status follows five stars',r==[False,5,1,True,1,None,True,0,True],r)
    E("()=>{sampleTower();speed=0;S.star=2;S.nextAsk=S.nextVip=S.wasteFrom=1e6;S.nextDeal=0;S.offer={id:'feast',goal:260,pay:120000};showOffer()}");pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'deal1.png'));pg.click('#ask button');E("()=>{S.deal.n=90;ui()}");pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'deal2.png'));pg.click('#goals');pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'deal3.png'));pg.click('#dlg [data-k=close]');ok('the card starts a contract',E("S.deal?.id")=='feast');E("()=>{S.deal=null;S.nextDeal=1e6}")
    # emergencies
    calm0="$('ask').hidden=true;cards=[];"
    r=E("""()=>{shut();enterScene('heat');const q=()=>{$('ask').hidden=true;cards=[]};q();S.nextAlarm=1e6;S.cash=1e8;const o=[],off=items.get(O(12,42)),g0=items.get(O(10,42));remove(g0);const g=put1('guard',10,42);dirty=true;while(S.T<1440+600)step(.6);
      const seats=scene().seats;scene().seats=null;startAlarm('fire',off);o.push($('ask').textContent.includes('Call the fire brigade'),off.hot,isOpen(off),g.busy,advice()[0].startsWith('Watch how'));q();ui();o.push($('alarm').hidden,$('alarm').textContent.includes('Fire, floor 12'));
      const c=S.cash;$('alarm').querySelector('button').click();o.push(S.cash-c,!!S.alarm.brig);const n=S.saved;let i=0;while(S.alarm&&i++<2000)step(.6);o.push(S.saved-n,off.hot,$('ask').textContent.includes('Fire dealt with'),S.burnt);q();for(let i=0;i<400;i++)step(.6);o.push(g.busy,S.last!==undefined);scene().seats=seats;return o}""")
    ok('a fire is announced, fought and put out',r==[True,1,False,2,True,False,True,-50000,True,1,0,True,0,0,True],r)
    r=E("""()=>{const q=()=>{$('ask').hidden=true;cards=[]},o=[];S.nextAlarm=1e6;const l0=lifts().length;startAlarm('cut');q();const out=lifts().filter(r=>r.out);o.push(out.length,out.every(r=>!stops(r,r.lo)&&!Object.keys(r.q).length),lifts().some(r=>!r.out&&r.lo<=0));const y=out[0].cars[0].y;for(let i=0;i<20;i++)step(.6);o.push(out[0].cars[0].y===y);
      load(JSON.parse(JSON.stringify(dump())));o.push(S.alarm?.k,lifts().filter(r=>r.out).length,S.scene.id);let i=0;while(S.alarm&&i++<2000)step(.6);q();o.push(!!S.alarm,lifts().filter(r=>r.out).length);
      const r=items.get(O(9,42));startAlarm('leak',r);q();o.push(r.wet);const m=r.mood;const h=JSON.parse(JSON.stringify(dump()));h.S.al={k:'nope',s:'x'};load(h);o.push(S.alarm);h.S.al={k:'fire',s:[[99,3,1,1],['a'],[9,42,50,30]],w:7,t:-5};load(h);o.push(S.alarm.spots.length);S.alarm=null;clearAlarm();return o}""")
    ok('power cuts stop lifts, survive a save, and bad data is dropped',r[0]==2 and r[1:]==[True,True,True,'cut',2,'heat',False,0,1,None,1],r)
    r=E("""()=>{$('ask').hidden=true;cards=[];const g=list('guard')[0];sel=g.id;ui();$('insp').querySelector('[data-k=drill]').click();const b=g.busy;let i=0;while(g.busy&&i++<2000)step(.6);return [b,g.busy,$('toast').textContent.startsWith('Drill:')]}""");ok('a drill times a guard',r==[1,0,True],r)
    r=E("""()=>{$('ask').hidden=true;cards=[];S.nextAlarm=1e6;const o=[],r=put1('apt',30,20),g=list('guard')[0];r.n=4;dirty=true;const before=S.cash;startAlarm('fire',r);const fire=S.alarm;$('ask').hidden=true;cards=[];callHelp();let i=0;while(S.alarm===fire&&i++<2500)step(.6);$('ask').hidden=true;cards=[];for(let i=0;i<200;i++)step(.6);o.push(S.alarm,g.busy,i<2500);if(items.has(r.id))remove(r);return o}""")
    ok('a fire nobody can reach still ends',r==[None,0,True],r)
    # scenarios
    r=E("""()=>{const o=[];localStorage.clear();best={};S.scene=null;sampleTower();speed=0;S.cash=777;S.scene=null;save();menu('scenes');const n=$('dlg').querySelectorAll('[data-scene]').length;$('dlg').querySelector('[data-scene=sliver]').click();o.push(n,S.scene.id,$('dlg').textContent.includes('The sliver'),check('office',1,20).e,localStorage.getItem('storeys-now'));shut();ui();o.push($('gh').textContent);
      S.scene.done=0;const c=scene(),g=c.goals;c.goals=()=>[['People',9,5,'9 of 5']];sceneHour();o.push($('ask').textContent.includes('Gold'),best.sliver);S.T=40*1440;S.scene.done=0;$('ask').hidden=true;cards=[];sceneHour();o.push($('ask').textContent.includes('Your best is still 1 day.'),best.sliver);c.goals=()=>[['People',1,5,'1 of 5']];S.scene.done=0;S.T=45*1440;$('ask').hidden=true;cards=[];sceneHour();o.push(S.scene.out,$('ask').textContent.includes('Time is up'));c.goals=g;
      $('ask').querySelectorAll('button')[1].click();o.push(S.scene,S.cash,items.size>5,localStorage.getItem('storeys-now'));return o}""")
    ok('scenarios award medals and give your tower back',r==[4,'sliver',True,'That is past the edge of your lot.','scene','The sliver',True,1,True,1,1,True,None,777,True,''],r)
    r=E("""()=>{enterScene('sliver');shut();ui();const o=[marketOn(),tide({t:'office'}),starGoal(2).pop,starGoal(3).pop,banned('gym'),$('market').hidden];leaveScene();shut();return o}""");ok('scenarios keep their old rules',r==[False,1,120,400,True,True],r)
    r=E("""()=>{const o=[];enterScene('grand');shut();o.push(banned('office'),!$('build').querySelector('[data-t=office]'),check('apt',1,30).e);const n=S.star;for(let i=0;i<5;i++)rate();o.push(S.star===n);leaveScene();shut();ui();return o}""");ok('a hotel scenario bans offices',r==[True,True,'Apartment is not allowed in this scenario.',True],r)
    for i,(id,f) in enumerate([('heat',12),('sliver',3),('brink',5)]):
        E("""([id,f])=>{enterScene(id);shut();S.nextAlarm=1e6;if(id==='heat'){put1('guard',10,48);while(S.T<1440+540)step(.6);startAlarm('fire',items.get(O(f,42)));$('ask').hidden=true;cards=[];for(let i=0;i<140;i++)step(.6);const w=items.get(O(17,42));w.wet=1}if(id==='sliver')for(let g=1;g<5;g++)for(const x of [33,39,45,51])put1('office',g,x);speed=0;popup=[];home();cam.z=1.15;cam.y=-f*36-60;stale=true;ui()}""".replace("([id,f])=>","()=>{const [id,f]=%s;return (()=>"%([id,f]))+")()}");pg.wait_for_timeout(700);pg.screenshot(path=str(SH/f'scene{i}.png'))
    E("()=>{menu('scenes')}");pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'scene3.png'));E("()=>{shut();leaveScene();S.nextAlarm=1e6}")
    # lift checks and going to the trouble
    r=E("""()=>{sampleTower();speed=0;S.star=2;S.cash=1e6;S.nextAsk=S.nextVip=S.wasteFrom=1e6;S.T=1440*8+600;const l=list('lift')[0],o=[];
      setCars(l,2);const d=(h,w,n,q,b)=>[h,w,n,q,2,0,b];l.log=null;const k=()=>liftCheck(l).k;
      l.past=[];o.push(k());l.past=[d(8,40,30,20,100)];o.push(k(),liftCheck(l).add);l.sch=PLANS.office();l.sch[0][1]=1;o.push(k());l.sch=null;setCars(l,8);o.push(k());
      l.past=[d(8,2,30,2,20),d(8,3,30,2,20)];o.push(k());setCars(l,1);o.push(k());l.past=[d(8,40,30,45,100)];setCars(l,2);load(JSON.parse(JSON.stringify(dump())));o.push(liftCheck(list('lift')[0]).k,list('lift')[0].past[0].join());return o}""")
    ok('lift checks tell cars, timetable, shaft and spare apart',r==['new','cars',2,'duty','shaft','spare','good','cars','8,40,30,45,2,0,100'],r)
    E("()=>{for(const r of items.values()){r.hungry=r.bored=0;r.mood=80}cam.x=0;cam.y=-3000;ui()}");t=pg.inner_text('#tip');pg.wait_for_timeout(900);pg.click('#show');pg.wait_for_timeout(1500);pg.screenshot(path=str(SH/'show.png'))
    r=E("()=>{const l=list('lift')[0];return [sel===l.id,Math.abs(cam.x-(l.x+1.5)*CW)<2,Math.abs(cam.y+2.5*FH)<2]}")
    ok('a hint takes you to the lift and its queue',r==[True]*3 and 'Add 3 cars' in t,[r,t])
    pg.click('[data-k=report]');pg.wait_for_timeout(200);pg.evaluate("document.querySelector('[data-add]').scrollIntoView({block:'center'})");pg.screenshot(path=str(SH/'lifts.png'));c=E('S.cash');pg.click('[data-add]');pg.wait_for_timeout(100)
    r=E("[list('lift')[0].cars.length,S.cash,$('dlg').hidden,document.querySelectorAll('[data-add]').length,liftCheck(list('lift')[0]).k]")
    ok('the report adds the cars it asks for',r==[5,c-75000,False,0,'new'],r)
    pg.click('[data-k=close]');E("()=>{for(const r of list('office')){r.n=8;r.mood=50}menu('goals')}");pg.click('[data-gripe]');a=E("[$('dlg').hidden,sel,pins.l.length]");pg.click('[data-pin="1"]');b2=E('sel');pg.click('[data-pin="-1"]');pg.wait_for_timeout(700)
    ok('a complaint steps through its rooms',a[0] and a[1] and b2 and a[1]!=b2 and E('sel')==a[1] and a[2]>2,[a,b2]);pg.screenshot(path=str(SH/'pins.png'))
    E("()=>{const r=list('cafe')[0];sel=0;toast('A café has news.',6000,[r])}");pg.wait_for_timeout(300);pg.click('#toast button');r=E("[items.get(sel)?.t,$('toast').classList.contains('on')]")
    E("()=>{const r=list('cafe')[0];toast('Gone.',6000,[r]);remove(r)}");pg.click('#toast button');r+=[pg.inner_text('#toast')]
    E("()=>{sampleTower();speed=0;cam.x=0;goTo([list('lift')[0]])}");pg.mouse.move(700,400);pg.mouse.wheel(0,-200);pg.wait_for_timeout(400);r+=[E('glide')]
    ok('messages lead to the room, cope if it is gone, and give way to the player',r==['cafe',False,'It is no longer there.',None],r)
    r=E("()=>{sampleTower();speed=0;const bad=[];for(const st of [1,2,3,4,5]){S.star=st;for(const c of [-5,1e5,1e7]){S.cash=c;const a=advice();if(!Array.isArray(a)||typeof a[0]!=='string'||(a[1]&&!Array.isArray(a[1])))bad.push([st,c])}}return bad}");ok('every hint is well formed',r==[],r)
    # businesses: queue, turn away, verdicts and complaints
    E("()=>{sampleTower();speed=0;S.star=2;S.nextAsk=1e6;S.cash=1e6;cards=[];$('ask').hidden=true;while(hour()<9)step(.5);const c=list('cafe')[0];window.C=c;let back=0;for(let i=0;i<30;i++)visit(null,c,()=>back++);window.done=()=>back;home();cam.z=2;cam.x=(c.x)*CW;cam.y=-60;sel=c.id;ui()}")
    ok('fills up, queues, then turns away',E("C.in===14&&C.line.length===LINE&&C.away>=10"),E("[C.in,C.line.length,C.away]"));pg.wait_for_timeout(400);pg.screenshot(path=str(SH/'queue.png'))
    ok('everyone leaves in the end',E("()=>{for(let i=0;i<400;i++)step(.5);return done()===30}"))
    r=E("()=>{const m=(s,a,p)=>{C.past=[[s,a,s*400,p]];return trade([C]).k};C.past=[];return [trade([C]).k,m(5,0,3),m(40,1,9),m(55,1,14),m(55,9,14)]}");ok('five verdicts',r==['new','quiet','healthy','busy','over'],r)
    ok('hungry tenants when turned away',E("()=>{const o=list('office')[0];o.hungry=0;C.in=14;C.line=Array(LINE).fill({});visit(o,C,()=>{});C.in=0;C.line=[];return o.hungry===2}"))
    ok('bored residents without shops',E("()=>{const a=list('apt')[0];a.in=4;a.bored=0;const e=eff(a);errand(a,false);errand(a,false);return a.bored===4&&eff(a)===e-4&&why(a).some(w=>w.includes('nothing to do'))}"))
    ok('an owner speaks up',E("()=>{C.past=[[50,9,20000,14],[52,8,20800,14]];spoke=-9;owners();return $('toast').textContent}").count('turn away')==1,pg.inner_text('#toast'))
    ok('figures are saved',E("()=>{C.past=[[50,9,20000,14]];const d=JSON.parse(JSON.stringify(dump()));load(d);return JSON.stringify(list('cafe')[0].past)==='[[50,9,20000,14]]'}"))
    E("()=>{const l=list('cafe')[0];l.past=[[55,9,22000,14]];S.star=3;for(const[t,x,p]of[['shop',5,[[4,0,2600,3]]],['rest',14,[[90,1,63000,22]]]]){const r=mk(t,0,x);r.past=p}menu('report');[...document.querySelectorAll('#dlg h3')].find(h=>h.textContent==='Businesses').scrollIntoView()}");pg.wait_for_timeout(150);pg.screenshot(path=str(SH/'trade.png'));E("()=>{shut();speed=0;for(const t of['shop','rest'])for(const r of list(t))remove(r);sel=0}")
    # reloading in the middle of things
    ok('reload during a visit is safe',E("()=>{S.passed=0;S.visit=dayN()+1;const d=S.visit;while(!tour)step(.5);load(JSON.parse(JSON.stringify(dump())));return tour===null&&S.visit===d+1}"))
    ok('a save without the new fields loads',E("()=>{const o=JSON.parse(JSON.stringify(dump()));for(const k of['wf','tk','vd','ps','mk','nv','vp','vc'])delete o.S[k];o.i.forEach(r=>{delete r.j;delete r.hd});load(o);for(let i=0;i<3000;i++)step(.6);return S.news&&Number.isFinite(S.cash)}"))
    ok('hostile values are cleaned',E("()=>{const o=JSON.parse(JSON.stringify(dump()));Object.assign(o.S,{wf:'<b>',mk:['x',null],vp:{id:'<img>',day:'q'},nv:null,vc:-5});o.i[0].j='zz';load(o);step(1);return S.vip===null&&S.marks.every(Number.isFinite)&&S.vips===0}"))
    pg.set_viewport_size({'width':400,'height':780});E("home();$('ask').hidden=true;cards=[];setTool('suite')");pg.wait_for_timeout(200);pg.screenshot(path=str(SH/'phone.png'));pg.keyboard.press('Escape');pg.click('[data-sec=work]');ok('one section at a time on a phone',pg.locator('.fold[aria-expanded=true]').count()==1);pg.wait_for_timeout(150);pg.screenshot(path=str(SH/'phone2.png'));ok('no sideways scroll on a phone',E("document.documentElement.scrollWidth")==400)
    print('page errors',er);b.close()
assert not bad and not er,bad
