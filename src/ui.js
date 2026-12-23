'use strict';
/* Interface, input and the main loop. */

let tt;
function toast(m, ms = 3600) {
  $('toast').textContent = m;
  $('toast').classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => $('toast').classList.remove('on'), ms);
}
function palette() {
  const n = $('build');
  n.innerHTML = Object.entries(D)
    .filter(([k, d]) => d.s <= S.star + 1)
    .map(
      ([k, d]) =>
        `<button data-t="${k}" title="${d.d}" ${d.s > S.star ? 'disabled' : ''} aria-pressed="${tool === k}"><canvas width="156" height="102"></canvas><span>${d.n}</span><small>${d.s > S.star ? `At ${d.s} stars` : money(d.c) + (d.cell ? ' each' : '')}</small></button>`,
    )
    .join('');
  n.querySelectorAll('button').forEach((b) => {
    const t = b.dataset.t,
      c = b.firstChild.getContext('2d'),
      d = D[t];
    c.scale(3, 3);
    if (t === 'lobby') {
      box(c, 0, 0, 52, 34, '#f3ead7');
      box(c, 0, 22, 52, 12, '#dcc7a2');
      box(c, 0, 0, 52, 3, '#1f8a8c');
      box(c, 8, 3, 6, 31, '#fff');
      box(c, 38, 3, 6, 31, '#fff');
      plantD(c, 26, 34, 1.2);
    } else if (t === 'slab') {
      box(c, 0, 0, 52, 34, '#c4d2d0');
      box(c, 0, 28, 52, 6, '#3d4a52');
      box(c, 10, 0, 4, 28, '#dbe5e2');
      box(c, 38, 0, 4, 28, '#dbe5e2');
    } else if (d.shaft) {
      box(c, 0, 0, 52, 34, '#2e444e');
      box(c, 14, 5, 24, 26, t === 'lift' ? '#f4f1ea' : t === 'service' ? '#b9c48f' : '#f3a712', 2);
      box(c, 17, 8, 18, 20, '#ffe9a8');
      box(c, 25.4, 8, 1.2, 20, '#0004');
    } else {
      const k = Math.min(34 / 36, 1);
      if (t === 'obs') {
        c.translate(-8, 12);
        c.scale(0.36, 0.62);
      } else c.scale(k, k);
      room(c, t, 0, d.w);
    }
  });
}
$('build').onclick = (e) => {
  const b = e.target.closest('button');
  if (b && !b.disabled) {
    setTool(tool === b.dataset.t ? null : b.dataset.t);
  }
};
function setTool(t) {
  tool = t;
  ghost = null;
  if (t) {
    sel = 0;
    who = null;
  }
  $('build')
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === t));
  cv.style.cursor = t ? 'crosshair' : 'grab';
  tools();
  ui();
}
const SP = [
  [0, '❚❚', 'Pause'],
  [1, '1×', 'Normal speed'],
  [3, '3×', 'Triple speed'],
  [8, '8×', 'Eight times speed'],
];
function speeds() {
  $('speed').innerHTML = SP.map(
    ([v, l, a]) => `<button data-v="${v}" aria-label="${a}" aria-pressed="${speed === v}">${l}</button>`,
  ).join('');
}
$('speed').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) {
    speed = +b.dataset.v;
    speeds();
  }
};
function tools() {
  $('tools').innerHTML = [
    ['raze', 'Demolish', tool === 'raze'],
    ['undo', 'Undo'],
    ['mood', 'Mood', over === 'mood'],
    ['out', '−'],
    ['in', '+'],
    ['report', 'Report'],
    ['menu', 'Menu'],
  ]
    .map(
      ([k, l, p]) =>
        `<button data-k="${k}" ${p === undefined ? '' : `aria-pressed="${p}"`} ${k === 'out' ? 'aria-label="Zoom out"' : k === 'in' ? 'aria-label="Zoom in"' : ''}>${l}</button>`,
    )
    .join('');
}
$('tools').onclick = (e) => {
  const k = e.target.closest('button')?.dataset.k;
  if (k === 'raze') setTool(tool === 'raze' ? null : 'raze');
  if (k === 'undo') doUndo();
  if (k === 'mood') {
    over = over === 'mood' ? 'none' : 'mood';
    tools();
    if (over === 'mood')
      toast(
        'Rooms show happiness out of 100. Lifts show average wait in game minutes. Stairs show climbs today.',
      );
  }
  if (k === 'in') zoom(1.25);
  if (k === 'out') zoom(0.8);
  if (k === 'menu') menu();
  if (k === 'report') report();
};
const set = (i, v) => {
  const e = $(i);
  if (e.textContent !== v) e.textContent = v;
};
function ui() {
  const h = hour(),
    p = pop(),
    a = appr(),
    y = Object.entries(S.last)
      .filter(([k]) => k !== 'Building')
      .reduce((s, [, v]) => s + v, 0);
  set('cash', money(S.cash));
  set('net', S.hist.length ? (y > 0 ? '+' : '') + money(y) : '–');
  set('pop', p.toLocaleString('en-US'));
  set('appr', a + '%');
  set('stars', '★'.repeat(S.star) + '☆'.repeat(5 - S.star));
  $('stars').setAttribute('aria-label', S.star + ' of 5 stars');
  set('day', `${DAYS[dayN() % 7]}, day ${dayN() + 1}`);
  set(
    'clock',
    `${String(Math.floor(h)).padStart(2, 0)}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, 0)}`,
  );
  const G = STAR[S.star + 1];
  if (G) {
    set('gh', `To reach ${S.star + 1} stars`);
    const l = [[p >= G.pop, 'Population', `${p} / ${G.pop}`]];
    if (G.app) l.push([a >= G.app, 'Approval', `${a}% / ${G.app}%`]);
    if (G.has)
      l.push([
        list(G.has).some(reach),
        D[G.has].n,
        list(G.has).some(reach) ? 'Open' : list(G.has).length ? 'Not connected' : 'Needed',
      ]);
    const s = l.map(([o, n, v]) => `<li class="${o ? 'ok' : ''}"><span>${n}</span>${v}</li>`).join('');
    if ($('gl').dataset.s !== s) $('gl').innerHTML = $('gl').dataset.s = s;
  } else {
    set('gh', 'Five-star tower');
    $('gl').innerHTML = `<li class="ok"><span>Milestones</span>${S.done.length} / ${MILES.length}</li>`;
  }
  const M = nextMile();
  set('mile', M ? `Next milestone: ${M.m.n}. ${M.m.d} Pays ${money(M.m.r)}.` : 'Every milestone reached.');
  set('tip', advice());
  inspect();
}
$('goal').onclick = (e) => (e.target.closest('button') ? menu('goals') : $('goal').classList.toggle('open'));
let insKey = '';
/* what the selected tool does, what it costs to run, and how to place it */
function toolCard(e) {
  const raze = tool === 'raze',
    d = raze
      ? { n: 'Demolish', d: 'Click a room to remove it and recover 40% of its price. Undo brings it back.' }
      : D[tool],
    rows = [];
  const add = (k, v) => v && rows.push([k, v]);
  if (!raze) {
    add('Price', money(d.c) + (d.cell ? ' a tile' : ''));
    if (d.shaft) {
      add('Each floor served', money(4000));
      add('Extra car', money(d.car));
      add('People per car', d.cap);
    }
    if (d.w) add('Width', d.w + ' cells');
    add(tool === 'hotel' ? 'Guests' : 'People', d.n0);
    add('Rent per day', d.rent && money(d.rent));
    add(tool === 'hotel' ? 'Per night' : 'Per customer', d.fee && money(d.fee));
    add('Open', d.open && `${d.open[0]}:00 to ${d.open[1]}:00`);
    add('Upkeep per day', d.up && money(d.up));
  }
  const how = raze
    ? ''
    : d.shaft
      ? 'Press on the lowest floor and drag up. To extend a lift, start the drag on its shaft.'
      : d.uniq
        ? 'Click where it should go. You can only have one.'
        : tool === 'stairs'
          ? 'Click a clear spot on the lower floor.'
          : 'Click for one, or drag sideways for a row.' +
            (tool === 'lobby' ? ' It can run to both edges of your lot.' : '');
  const tip = {
    apt: 'Keep it 3 cells away from cafés, shops and restaurants, or the noise upsets residents.',
    hotel: 'Needs housekeeping in the tower, and quiet neighbours.',
    cafe: 'Without one, office staff find no lunch and their happiness drops.',
    stairs:
      'Most useful near the street and around cafés, where people move only a floor or two. Click one later to see how busy it is.',
    slab: 'Rooms include their own floor. Use this to fill gaps, so people can walk past and the next storey has support.',
    metro: 'Click directly below your lobby, then extend a lift down to it, or nobody can use it.',
    service: 'Worth it once you have several shops, cafés or hotel rooms. Passengers never use it.',
    express: 'Pair it with a standard lift that shares a 10th floor, so people can change over.',
  }[tool];
  const h = `<header><h2>${d.n}</h2><button class="x" data-k="close" aria-label="Stop building">✕</button></header><p>${d.d}</p><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${how ? `<p><b>To place:</b> ${how}</p>` : ''}${tip ? `<p class="hint">${tip}</p>` : ''}`;
  e.hidden = false;
  if (h !== insKey) e.innerHTML = insKey = h;
}
function personCard(e) {
  const p = about(who),
    end = who.dead,
    h = `<header><h2>${p.name}</h2><button class="x" data-k="close" aria-label="Close">✕</button></header><p>“${end ? (who.wait > 45 ? 'Got there in the end.' : 'Here we are.') : p.say}”</p><dl><dt>${p.role}</dt><dd></dd><dt>Going to</dt><dd>${p.goal}</dd><dt>Right now</dt><dd>${end ? 'Arrived' : p.now}</dd><dt>Lift delays, this trip</dt><dd>${p.lost} min</dd></dl>${end ? '' : `<div class="row"><button data-k="follow" aria-pressed="${follow}">${follow ? 'Following' : 'Follow'}</button></div>`}`;
  e.hidden = false;
  if (h !== insKey) e.innerHTML = insKey = h;
}
function inspect() {
  const r = items.get(sel),
    e = $('insp');
  if (!r && tool) return toolCard(e);
  if (!r && who) return personCard(e);
  if (!r) {
    e.hidden = true;
    insKey = '';
    return;
  }
  const d = D[r.t],
    rows = [],
    bt = [];
  if (d.shaft) {
    rows.push(
      ['Floors', `${r.lo} to ${r.hi}`],
      ['Cars', r.cars.length + ' of 8'],
      ['Average wait', Math.round(r.waits) + ' min'],
      ['Upkeep today', money(liftUpkeep(r, wkend()))],
      ['Waiting now', Object.values(r.q).reduce((s, q) => s + q.u.length + q.d.length, 0)],
    );
    bt.push(
      ['car+', `Add car, ${money(d.car)}`, r.cars.length > 7 || S.cash < d.car],
      ['car-', 'Remove car', r.cars.length < 2],
    );
  } else if (r.t === 'stairs') {
    const { now, last, hr } = climbs(r),
      top = hr.indexOf(Math.max(...hr)),
      on = agents.filter((a) => a.st === 'stair' && a.path[a.i]?.r === r).length;
    rows.push(
      [
        'Links',
        [r.f, r.f + 1].map((f) => (f === 0 ? 'Street' : f < 0 ? 'B' + -f : 'Floor ' + f)).join(' and '),
      ],
      ['On the stairs now', on],
      ['Up today', now[0]],
      ['Down today', now[1]],
      ['Busiest hour today', hr[top] ? `${top}:00, ${hr[top]} people` : 'None yet'],
      ['Yesterday', last[0] + last[1] + ' people'],
      ['Time per flight', '5 min'],
      ['Upkeep', 'None'],
    );
  } else {
    rows.push(['Floor', r.f === 0 ? 'Street' : r.f]);
    if (d.n0)
      rows.push([
        r.t === 'hotel' ? 'Guests' : 'Occupants',
        r.n ? `${r.n} (${Math.min(r.in, r.n)} in)` : r.dirty ? 'Needs cleaning' : 'Vacant',
      ]);
    if (d.vis) rows.push(['Customers today', r.today || 0], ['Inside now', `${r.in} of ${d.seat}`]);
    if (d.rent) rows.push(['Rent per day', money(d.rent * [0.8, 1, 1.25][r.price])]);
    if (d.fee)
      rows.push([
        r.t === 'hotel' ? 'Per night' : 'Per customer',
        money(d.fee * [0.8, 1, r.t === 'hotel' ? 1.35 : 1.3][r.price]),
      ]);
    if (d.up) rows.push(['Upkeep per day', money(d.up)]);
    if (d.n0 || d.vis) rows.push(['Happiness', Math.round(eff(r)) + ' of 100']);
  }
  const w = d.n0 || d.vis ? why(r) : [],
    h = `<header><h2>${d.n}</h2><button class="x" data-k="close" aria-label="Close">✕</button></header><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${d.shaft ? `<p class="note">${PERIODS[period()][0]}, ${wkend() ? 'weekend' : 'weekday'}: ${running(r)} of ${r.cars.length} running, idle cars wait ${PARK[slot(r)[0]].toLowerCase()}.</p><div class="row"><button data-k="sched">Timetable and stops</button></div>` : ''}${w.map((t) => `<p class="warn" style="margin-top:6px;font-size:14px">${t}</p>`).join('')}${d.rent || d.fee ? `<div class="row" role="group" aria-label="Price">${['Low', 'Standard', 'High'].map((t, i) => `<button data-p="${i}" aria-pressed="${r.price === i}">${t}</button>`).join('')}</div>${d.rent ? '<div class="row"><button data-k="all">Use this price for every ' + d.n.toLowerCase() + '</button></div>' : ''}` : ''}${bt.length ? `<div class="row">${bt.map(([k, l, x]) => `<button data-k="${k}" ${x ? 'disabled' : ''}>${l}</button>`).join('')}</div>` : ''}`;
  e.hidden = false;
  if (h !== insKey) {
    insKey = h;
    const f =
      e.contains(document.activeElement) &&
      (document.activeElement.dataset.k ||
        document.activeElement.dataset.p ||
        document.activeElement.dataset.q);
    e.innerHTML = h;
    if (f) e.querySelector(`[data-k="${f}"],[data-p="${f}"],[data-q="${f}"]`)?.focus();
  }
}
$('insp').addEventListener('click', (e) => {
  const b = e.target.closest('button'),
    r = items.get(sel);
  if (b && !r && tool) return setTool(null);
  if (b && !r && who) {
    if (b.dataset.k === 'follow') follow = !follow;
    else who = null;
    return ui();
  }
  if (!b || !r) return;
  const k = b.dataset.k;
  if (b.dataset.p) r.price = +b.dataset.p;
  if (k === 'all') for (const o of list(r.t)) o.price = r.price;
  if (k === 'close') sel = 0;
  if (k === 'car+' && S.cash >= D[r.t].car) {
    book('Building', -D[r.t].car);
    setCars(r, r.cars.length + 1);
    sound('steel');
  }
  if (k === 'car-') setCars(r, r.cars.length - 1);
  if (k === 'sched') return menu('sched');
  ui();
});
let wasSp = 1;
function menu(mode) {
  const e = $('dlg');
  if (e.hidden) {
    wasSp = speed;
    speed = 0;
    speeds();
  }
  if (mode === 'sched') {
    e.hidden = false;
    drawSched();
    e.scrollTop = 0;
    e.querySelector('button').focus();
    return;
  }
  if (mode === 'goals') {
    e.innerHTML = `<header><h2>Objectives</h2><button class="x" data-k="close" aria-label="Close">✕</button></header>${goalsBody()}<div class="row"><button data-k="close">Back to the tower</button></div>`;
    e.hidden = false;
    e.scrollTop = 0;
    e.querySelector('button').focus();
    return;
  }
  if (mode === 'report') {
    e.innerHTML = `<header><h2>Tower report</h2><button class="x" data-k="close" aria-label="Close">✕</button></header>${reportBody()}`;
    e.hidden = false;
    e.scrollTop = 0;
    e.querySelector('button').focus();
    return;
  }
  e.innerHTML = `<header><h2>${mode === 'win' ? 'Five stars' : 'Menu'}</h2><button class="x" data-k="close" aria-label="Close">✕</button></header>${mode === 'win' ? `<p>${pop().toLocaleString('en-US')} people live, work and sleep in your tower. It took ${dayN() + 1} days. Keep building if you like.</p>` : ''}
 <h3>How it works</h3><p>Pick something to build, then click or drag. Drag across several floors to fill them. With nothing selected, drag to look around and click any room, lift or person for details.</p><p>Waiting for lifts is what upsets people most. Keep homes and hotel rooms three cells away from cafés, shops and restaurants. City taxes take a bigger share of rent as your rating rises, and building costs climb with height. Tenants leave after two bad days.</p><p><b>Happiness</b> is one room’s score out of 100. Lift waits, noise, high prices and missing lunch lower it; a winter garden raises it. <b>Approval</b> is the average across everyone in the tower.</p><p><b>Lift timetables:</b> click a lift to choose how many cars run, where idle ones wait at each time of day, and which floors it serves. Couriers and cleaners push trolleys that fill passenger lifts unless you build a service lift.</p><p>The <b>Report</b> shows your profit, and when lifts are slowest. <b>Objectives</b> lists what each star needs and the milestones that pay a bonus. Every few days someone will ask you to make a decision; the game pauses while you choose.</p><p>Keys: space pauses, 1 to 4 set speed, arrows pan, + and − zoom, G opens objectives, M mutes, Ctrl+Z undoes, Esc cancels. On touch, use two fingers to pan and zoom while building.</p>
 <h3 style="margin-top:14px">Sound</h3>${[
   ['fx', 'Effects'],
   ['lift', 'Lift chimes'],
   ['amb', 'City and weather'],
 ]
   .map(
     ([k, l]) =>
       `<label class="vol">${l}<input type="range" id="vol-${k}" data-vol="${k}" min="0" max="100" value="${Math.round(VOL[k] * 100)}"></label>`,
   )
   .join('')}
 <h3>Graphics</h3><p>If the game stutters, try Fast. It draws a softer picture at up to 30 frames a second.</p><div class="row"><button data-gfx="auto" aria-pressed="${GFX.mode === 'auto'}">Automatic</button><button data-gfx="fast" aria-pressed="${GFX.mode === 'fast'}">Fast</button><button data-gfx="fps" aria-pressed="${GFX.fps}">Show frame rate</button></div>
 <h3 style="margin-top:14px">Your game</h3><p>It saves in this browser every night. Copy the code below to move it to another device or keep a backup.</p><textarea id="code" aria-label="Save code" spellcheck="false"></textarea><div class="row"><button data-k="copy">Copy save code</button><button data-k="load">Load pasted code</button><button data-k="new">New tower</button></div>`;
  $('code').value = btoa(JSON.stringify(dump()));
  e.hidden = false;
  e.querySelector('button').focus();
}
/* timetable editor for the selected lift; the game is paused while it is open */
function drawSched() {
  const r = items.get(sel),
    e = $('dlg');
  if (!r?.cars) return shut();
  r.sch ||= PLANS.always();
  const f = document.activeElement?.dataset?.id,
    top = e.scrollTop,
    hm = (h) => `${h % 24}:00`,
    line = ([n, a, b], i) => {
      const [park, c] = r.sch[i],
        run = Math.min(c, r.cars.length);
      return `<div class="slot"><span><b>${n}</b><small>${hm(a)} to ${hm(b)}</small></span><select id="park-${i}" data-id="p${i}" data-park="${i}" aria-label="${n}: where idle cars wait">${PARK.map((t, j) => `<option value="${j}" ${j === park ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="step"><button data-id="m${i}" data-run="${i},-1" aria-label="${n}: fewer cars" ${run < 2 ? 'disabled' : ''}>−</button><output>${run} of ${r.cars.length}</output><button data-id="a${i}" data-run="${i},1" aria-label="${n}: more cars" ${run >= r.cars.length ? 'disabled' : ''}>+</button></span></div>`;
    };
  const fl = [];
  for (let k = r.hi; k >= r.lo; k--) if (r.t !== 'express' || k <= 0 || k % 10 === 0) fl.push(k);
  e.innerHTML = `<header><h2>${D[r.t].n} timetable</h2><button class="x" data-k="close" aria-label="Close">✕</button></header>
 <p>Set where idle cars wait and how many run. A parked car costs nothing, so fewer at night and at weekends saves upkeep.</p>
 <div class="row"><button data-k="plan-office" data-id="po">Office hours plan</button><button data-k="plan-always" data-id="pa">All cars, all day</button></div>
 <h3>Weekdays, ${money(liftUpkeep(r, false))} a day</h3>${PERIODS.map((p, i) => line(p, i)).join('')}
 <h3>Weekend, ${money(liftUpkeep(r, true))} a day</h3>${PERIODS.map((p, i) => line(p, i + 4)).join('')}
 <h3>Stops</h3><p>Switch floors off to split a tall tower between lifts. Fewer stops means faster trips.</p>
 <div class="floors">${fl.map((k) => `<button data-id="f${k}" data-stop="${k}" aria-pressed="${stops(r, k)}">${k === 0 ? 'G' : k < 0 ? 'B' + -k : k}</button>`).join('')}</div>
 <div class="row"><button data-k="plan-copy" data-id="pc">Copy timetable to every ${D[r.t].n.toLowerCase()}</button></div>`;
  e.scrollTop = top;
  if (f) e.querySelector(`[data-id="${f}"]`)?.focus({ preventScroll: true });
}
$('dlg').addEventListener('change', (e) => {
  const i = e.target.dataset.park,
    r = items.get(sel);
  if (i === undefined || !r?.sch) return;
  r.sch[i][0] = +e.target.value;
  drawSched();
});
$('dlg').addEventListener('click', (e) => {
  const b = e.target.closest('button'),
    r = items.get(sel);
  if (!b || !r?.sch) return;
  const { run, stop, k } = b.dataset;
  if (run) {
    const [i, by] = run.split(',').map(Number);
    r.sch[i][1] = clamp(Math.min(r.sch[i][1], r.cars.length) + by, 1, r.cars.length);
    if (r.sch[i][1] === r.cars.length) r.sch[i][1] = 8; // all of them, including any added later
  } else if (stop !== undefined) toggleStop(r, +stop);
  else if (k === 'plan-office') r.sch = PLANS.office();
  else if (k === 'plan-always') r.sch = PLANS.always();
  else if (k === 'plan-copy') {
    for (const o of list(r.t)) o.sch = r.sch.map((p) => [...p]);
    toast(`Timetable copied to every ${D[r.t].n.toLowerCase()}.`);
  } else return;
  drawSched();
});
function goalsBody() {
  const bar = (a, b) => `<div class="prog"><i style="width:${clamp((a / b) * 100, 0, 100)}%"></i></div>`,
    g = gripes(),
    unlock = (n) =>
      Object.values(D)
        .filter((d) => d.s === n)
        .map((d) => d.n.toLowerCase())
        .join(', ');
  return `<p>Turn a small block into the city’s finest address: <b>five stars</b>. Fill the tower with people, keep them happy, and spend the rent on growing. There is no time limit, and you can keep building afterwards.</p>
 <h3>The road to five stars</h3><ol class="road">${[2, 3, 4, 5]
   .map((n) => {
     const done = S.star >= n,
       now = S.star === n - 1;
     return `<li class="${done ? 'done' : now ? 'now' : ''}"><b>${'★'.repeat(n)} ${n} stars${done ? ', reached' : now ? ', your next goal' : ''}</b>${
       done
         ? ''
         : `<ul>${needs(n)
             .map(
               ([k, a, b, t]) =>
                 `<li><span>${a >= b ? '✓ ' : ''}${k}</span><span>${now ? t : k === 'People' ? b.toLocaleString('en-US') : k === 'Approval' ? b + '%' : 'Built and connected'}</span>${now ? bar(a, b) : ''}</li>`,
             )
             .join(
               '',
             )}</ul>${now ? `<p><b>How:</b> ${HOW[n]()}</p>` : ''}${unlock(n) ? `<small>Unlocks ${unlock(n)}</small>` : ''}`
     }</li>`;
   })
   .join('')}</ol>
 <h3>What is holding approval back</h3>${g.length ? `<ul class="miles">${g.map(([k, [n, fix]]) => `<li><b>${k}</b><span>${n} ${n > 1 ? 'rooms' : 'room'}</span><small>${fix}</small></li>`).join('')}</ul>` : `<p>Nothing right now. Approval is ${appr()}%.</p>`}
 <h3>Milestones, ${S.done.length} of ${MILES.length}</h3><ul class="miles">${MILES.map((m) => {
   const ok = S.done.includes(m.id),
     [a, b] = m.v();
   return `<li class="${ok ? 'ok' : ''}"><b>${ok ? '✓ ' : ''}${m.n}</b><span>${ok ? 'Paid' : money(m.r)}</span><small>${m.d}</small>${ok ? '' : `<div class="prog"><i style="width:${clamp((a / b) * 100, 0, 100)}%"></i></div>`}</li>`;
 }).join('')}</ul>`;
}
$('dlg').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.gfx;
  if (!v) return;
  if (v === 'fps') setGfx('fps', !GFX.fps);
  else setGfx('mode', v);
  for (const b of $('dlg').querySelectorAll('[data-gfx]'))
    b.setAttribute('aria-pressed', b.dataset.gfx === 'fps' ? GFX.fps : b.dataset.gfx === GFX.mode);
});
/* one series per chart, so no legend; the line under the title reads out the bar you point at */
function bars(id, title, vals, name, fmt, tick) {
  const hi = Math.max(0, ...vals.map((v) => v ?? 0)),
    lo = Math.min(0, ...vals.map((v) => v ?? 0)),
    span = hi - lo || 1,
    top = vals.indexOf(hi);
  const say = (i) => `${name(i)}: ${fmt(vals[i])}`;
  return `<h3>${title}</h3><p class="read" id="${id}">${hi > 0 ? 'Highest, ' + say(top) : ''}</p><div class="bars" data-for="${id}">${vals.map((v, i) => `<div tabindex="0" role="img" aria-label="${v === null ? name(i) + ': no trips' : say(i)}"><i class="${v < 0 ? 'neg' : ''}" style="height:${(Math.abs(v || 0) / span) * 100}%;bottom:${((v < 0 ? v - lo : -lo) / span) * 100}%"></i></div>`).join('')}</div><div class="ticks">${vals.map((_, i) => `<span>${tick(i)}</span>`).join('')}</div>`;
}
/* how much work the stairs take off the lifts, then each staircase, busiest first */
function stairsReport() {
  const l = list('stairs')
      .map((r) => [r, climbs(r).last[0] + climbs(r).last[1], climbs(r).now[0] + climbs(r).now[1]])
      .sort((a, b) => b[1] + b[2] - a[1] - a[2]),
    all = l.reduce((a, r) => a + r[1], 0),
    rides = S.wl.reduce((a, h) => a + h[1], 0);
  if (!l.length)
    return '<h3>Stairs</h3><p>You have none. A staircase between two busy floors keeps short trips out of the lifts.</p>';
  return `<h3>Stairs</h3><p>${all + rides ? `Yesterday people climbed ${all.toLocaleString('en-US')} ${all === 1 ? 'flight' : 'flights'} and took ${rides.toLocaleString('en-US')} lift rides. Stairs handled ${Math.round((all / (all + rides)) * 100)}% of the total.` : 'Totals appear after a full day.'}</p><dl>${l.map(([r, y, t]) => `<dt>${place(r.f).replace(/^./, (c) => c.toUpperCase())}, cell ${r.x + 1}</dt><dd>${t} today, ${y} yesterday</dd>`).join('')}</dl>`;
}
function report() {
  menu('report');
}
function reportBody() {
  const L = Object.entries(S.last),
    d0 = dayN() - S.days.length + 1,
    waits = S.wl.map(([m, n]) => (n ? m / n : null)),
    any = waits.some((v) => v !== null),
    lifts = [...items.values()].filter((r) => r.cars).sort((a, b) => b.waits - a.waits),
    on = S.mods.filter((m) => S.T < m.until);
  return `${
    S.days.length
      ? bars(
          'r1',
          'Profit per day, before building',
          S.days.map((d) => d[0]),
          (i) => 'Day ' + (d0 + i),
          money,
          (i) => (S.days.length < 8 || (S.days.length - 1 - i) % 3 === 0 ? d0 + i : ''),
        )
      : '<h3>Profit per day</h3><p>The first day’s accounts close at midnight.</p>'
  }
 ${
   any
     ? bars(
         'r2',
         'Average lift wait by hour, yesterday',
         waits.slice(6, 24),
         (i) => `${i + 6}:00`,
         (v) => (v === null ? 'no trips' : v.toFixed(0) + ' min'),
         (i) => (i % 3 ? '' : i + 6),
       )
     : '<h3>Average lift wait by hour</h3><p>Come back after a full day to see when your lifts struggle.</p>'
 }
 ${stairsReport()}
 <h3>Lifts</h3><dl>${lifts.map((r) => `<dt>${D[r.t].n}, cell ${r.x + 1}, floors ${r.lo} to ${r.hi}</dt><dd>${r.cars.length} ${r.cars.length > 1 ? 'cars' : 'car'}, ${Math.round(r.waits)} min</dd>`).join('')}</dl>
 ${L.length ? `<h3>Yesterday’s books</h3><dl>${L.map(([k, v]) => `<dt>${k}</dt><dd>${money(v)}</dd>`).join('')}</dl>` : ''}
 ${on.length ? `<h3>In effect now</h3><dl>${on.map((m) => `<dt>${MODS[m.k]}</dt><dd>${m.m > 1 ? '+' : '−'}${Math.round(Math.abs(m.m - 1) * 100)}% to day ${Math.floor(m.until / 1440)}</dd>`).join('')}</dl>` : ''}`;
}
for (const t of ['pointerover', 'focusin'])
  $('dlg').addEventListener(t, (e) => {
    const b = e.target.closest?.('.bars > div');
    if (b) $(b.parentNode.dataset.for).textContent = b.getAttribute('aria-label');
  });
/* decisions pause the game until answered */
let askSp = 1;
function openAsk(q) {
  askSp = speed || askSp;
  speed = 0;
  speeds();
  const opt = ([l, d], k, cost) =>
    `<button data-a="${k}"><b>${l}${cost > 0 ? ', ' + money(cost) : cost < 0 ? ', +' + money(-cost) : ''}</b><small>${d}</small></button>`;
  $('ask').innerHTML = `<h2>${q.n}</h2><p>${q.d}</p>${opt(q.a, 1, S.cost)}${opt(q.b, 0, 0)}`;
  $('ask').hidden = false;
  $('ask').focus();
  sound('door');
}
$('ask').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  answer(b.dataset.a === '1');
  if (S.ask) return;
  $('ask').hidden = true;
  speed = askSp;
  speeds();
  ui();
};
const shut = () => {
  if (!$('dlg').hidden) {
    $('dlg').hidden = true;
    speed = wasSp;
    speeds();
    cv.focus();
  }
};
$('dlg').addEventListener('input', (e) => {
  if (e.target.dataset.vol) setVolume(e.target.dataset.vol, e.target.value / 100);
});
$('dlg').addEventListener('change', (e) => {
  if (e.target.dataset.vol === 'fx') sound('build');
});
let quiet = null;
function toggleMute() {
  const was = { ...VOL };
  if (VOL.fx || VOL.amb) quiet = was;
  for (const k in VOL) setVolume(k, was.fx || was.amb ? 0 : (quiet || { fx: 0.8, lift: 0.5, amb: 0.6 })[k]);
  toast(VOL.fx || VOL.amb ? 'Sound on.' : 'Sound off.');
}
addEventListener('click', (e) => {
  if (e.target.closest?.('button')) sound('click');
});
$('dlg').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const k = b.dataset.k;
  if (k === 'close') return shut();
  if (k === 'copy') {
    try {
      await navigator.clipboard.writeText($('code').value);
      toast('Save code copied.');
    } catch {
      $('code').select();
      toast('Press Ctrl+C to copy the selected code.');
    }
  }
  if (k === 'load') {
    const old = dump();
    try {
      load(JSON.parse(atob($('code').value.trim())));
      home();
      shut();
      toast('Tower loaded.');
    } catch {
      load(old);
      toast('That code could not be read.');
    }
    ui();
  }
  if (k === 'new') {
    if (b.dataset.sure) {
      starter();
      home();
      save();
      shut();
      menu('goals');
      ui();
    } else {
      b.dataset.sure = 1;
      b.textContent = 'Erase this tower and start again?';
    }
  }
});

/* ---------- camera and pointer ---------- */
/* graphics choices are remembered; 'auto' starts sharp and steps down only if frames stay slow */
const VERSION = new URL(document.currentScript.src).searchParams.get('v') || 'dev',
  GFX = { mode: 'auto', fps: false };
try {
  const o = JSON.parse(localStorage.getItem('storeys-graphics'));
  if (o?.mode === 'fast') GFX.mode = 'fast';
  GFX.fps = o?.fps === true;
} catch {}
let quality = 1;
function setGfx(k, v) {
  GFX[k] = v;
  try {
    localStorage.setItem('storeys-graphics', JSON.stringify(GFX));
  } catch {}
  quality = 1;
  slow = 16;
  $('fps').hidden = !GFX.fps;
  size();
}
function size() {
  vw = cv.clientWidth;
  vh = cv.clientHeight;
  /* very large windows and slow machines get fewer pixels, never less than one per CSS pixel times quality */
  dpr =
    GFX.mode === 'fast'
      ? 0.75
      : Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(5e6 / (vw * vh || 1)))) * quality;
  cv.width = Math.round(vw * dpr);
  cv.height = Math.round(vh * dpr);
  stale = true;
  bound();
}
function bound() {
  cam.z = clamp(cam.z, 0.35, 3.5);
  cam.x = clamp(cam.x, -100, W * CW + 100);
  cam.y = clamp(cam.y, -(HI + 3) * FH, -LO * FH);
}
function home() {
  who = null;
  $('ask').hidden = true;
  let t = 3;
  for (let f = HI; f > 0; f--)
    if (built[row(f)].some((v) => v)) {
      t = f;
      break;
    }
  cam.z = vw < 600 ? 1.05 : clamp(vw / 560, 1.2, 1.9);
  const lob = built[row(built[row(1)].some((v) => v) ? 1 : 0)].map((v) => (v ? 1 : 0)),
    a = lob.indexOf(1),
    b = lob.lastIndexOf(1);
  cam.x = ((a < 0 ? W : a + b + 1) * CW) / 2;
  cam.y = -Math.min(t, vh / FH / cam.z / 2 - 1.6) * FH - (vw < 600 ? 20 : 0);
  cam.y = Math.min(cam.y, -(vh / 2 - (vw < 600 ? 130 : 70)) / cam.z);
  bound();
}
function zoom(k, x = vw / 2, y = vh / 2) {
  const wxx = (x - vw / 2) / cam.z + cam.x,
    wyy = (y - vh / 2) / cam.z + cam.y;
  cam.z = clamp(cam.z * k, 0.35, 3.5);
  cam.x = wxx - (x - vw / 2) / cam.z;
  cam.y = wyy - (y - vh / 2) / cam.z;
  bound();
}
const cell = (e) => {
  const b = cv.getBoundingClientRect(),
    x = ((e.clientX - b.left - vw / 2) / cam.z + cam.x) / CW,
    y = (e.clientY - b.top - vh / 2) / cam.z + cam.y;
  return { x, cx: clamp(Math.floor(x), 0, W - 1), f: clamp(Math.floor(-y / FH), LO, HI) };
};
const pts = new Map();
let drag = null,
  pinch = null;
cv.onpointerdown = (e) => {
  cv.setPointerCapture(e.pointerId);
  pts.set(e.pointerId, e);
  if (pts.size === 2) {
    const [a, b] = [...pts.values()];
    pinch = {
      d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    };
    drag = null;
    ghost = null;
    return;
  }
  const c = cell(e);
  drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, m: 0, build: tool && e.button === 0 };
  if (drag.build) ghost = { x0: c.x, x1: c.x, cx0: c.cx, cx1: c.cx, f0: c.f, f1: c.f };
};
cv.onpointermove = (e) => {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, e);
  const c = cell(e);
  if (pinch && pts.size === 2) {
    const [a, b] = [...pts.values()],
      r = cv.getBoundingClientRect(),
      d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      x = (a.clientX + b.clientX) / 2,
      y = (a.clientY + b.clientY) / 2;
    cam.x -= (x - pinch.x) / cam.z;
    cam.y -= (y - pinch.y) / cam.z;
    zoom(d / pinch.d, x - r.left, y - r.top);
    pinch = { d, x, y };
    return;
  }
  if (drag && !drag.build) {
    drag.m = Math.max(drag.m, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    if (drag.m > 4) {
      follow = false;
      cam.x = drag.cx - (e.clientX - drag.x) / cam.z;
      cam.y = drag.cy - (e.clientY - drag.y) / cam.z;
      bound();
    }
    return;
  }
  if (tool) {
    if (drag && ghost) {
      ghost.x1 = c.x;
      ghost.cx1 = c.cx;
      ghost.f1 = c.f;
    } else ghost = { x0: c.x, x1: c.x, cx0: c.cx, cx1: c.cx, f0: c.f, f1: c.f };
  }
};
cv.onpointerup = (e) => {
  pts.delete(e.pointerId);
  if (pinch) {
    if (!pts.size) pinch = null;
    return;
  }
  if (!drag) return;
  const c = cell(e);
  if (drag.build && ghost) {
    if (tool === 'raze') demolish(c.f, c.cx);
    else {
      const off = ghost.x1 < 0 || ghost.x1 >= W;
      commit(plan(tool, ghost));
      if (off) toast(`That is the edge of your lot, which is ${W} cells wide. Build up from here.`);
    }
    ghost = null;
  } else if (!drag.build && drag.m <= 4 && e.button === 0) {
    const r = items.get(O(c.f, c.cx));
    const b = cv.getBoundingClientRect();
    who = personAt(
      (e.clientX - b.left - vw / 2) / cam.z + cam.x,
      (e.clientY - b.top - vh / 2) / cam.z + cam.y,
    );
    follow = !!who;
    sel = !who && r && r.id !== sel ? r.id : 0;
    ui();
  }
  drag = null;
};
cv.onpointercancel = (e) => {
  pts.delete(e.pointerId);
  drag = pinch = ghost = null;
};
cv.onpointerleave = () => {
  if (!drag) ghost = null;
};
cv.oncontextmenu = (e) => e.preventDefault();
cv.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const b = cv.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * 0.01), e.clientX - b.left, e.clientY - b.top);
    else {
      cam.x += e.deltaX / cam.z;
      cam.y += e.deltaY / cam.z;
      bound();
    }
  },
  { passive: false },
);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!$('dlg').hidden) shut();
    else if (tool) setTool(null);
    else {
      sel = 0;
      who = null;
      ui();
    }
    return;
  }
  if (/TEXTAREA/.test(e.target.tagName) || !$('dlg').hidden || !$('ask').hidden) return;
  const k = e.key;
  if ((e.ctrlKey || e.metaKey) && k === 'z') {
    e.preventDefault();
    doUndo();
  } else if (e.ctrlKey || e.metaKey) return;
  else if (k === ' ' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    if (speed) {
      wasSp = speed;
      speed = 0;
    } else speed = wasSp || 1;
    speeds();
  } else if ('1234'.includes(k)) {
    speed = SP[k - 1][0];
    speeds();
  } else if (k === 'm' || k === 'M') toggleMute();
  else if (k === 'g' || k === 'G') menu('goals');
  else if (k === '+' || k === '=') zoom(1.25);
  else if (k === '-') zoom(0.8);
  else {
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (m && e.target.closest('nav') === null) {
      cam.x += (m[0] * 40) / cam.z;
      cam.y += (m[1] * 40) / cam.z;
      bound();
    }
  }
});

/* ---------- run ---------- */
let last = 0,
  uiT = 0;
let camWas = '',
  slow = 16,
  beats = [],
  beatT = 0;
const camKey = () => cam.x + ',' + cam.y + ',' + cam.z;
function loop(t) {
  requestAnimationFrame(loop);
  /* at most 60 frames a second; 20 when paused and untouched; 5 behind an open panel */
  const gap = t - last,
    open = !$('dlg').hidden || !$('ask').hidden,
    still = !speed && !drag && !ghost && !pinch && !stale && camKey() === camWas;
  if (gap < (open ? 200 : still ? 48 : GFX.mode === 'fast' ? 30 : 14)) return;
  camWas = camKey();
  const dt = Math.min(0.05, gap / 1000 || 0);
  last = t;
  /* if frames stay slow while playing, draw fewer pixels */
  if (GFX.fps) {
    beats.push(gap);
    if (t - beatT > 1000) {
      const sum = beats.reduce((a, b) => a + b, 0);
      $('fps').textContent =
        `${Math.round((beats.length / sum) * 1000)} fps, slowest ${Math.round(Math.max(...beats))} ms, ${pop().toLocaleString('en-US')} people, ${cv.width} × ${cv.height}, v${VERSION}`;
      beats = [];
      beatT = t;
    }
  }
  if (speed && !open && GFX.mode === 'auto' && gap < 500) {
    slow = slow * 0.97 + gap * 0.03;
    if (slow > 32 && quality > 0.6) {
      quality *= 0.75;
      slow = 16;
      size();
    }
  }
  if (speed) {
    let m = dt * 11 * speed * (hour() < 5.5 || hour() > 23.5 ? 3 : 1);
    while (m > 0) {
      const s = Math.min(0.6, m);
      step(s);
      m -= s;
    }
  }
  if (who) {
    if (who.dead) {
      who.gone = (who.gone || 0) + dt;
      if (who.gone > 3) who = null;
    } else if (follow && !drag) {
      const p = spot(who);
      const dx = p.x * CW - cam.x,
        dy = -p.y * FH - 18 - cam.y;
      if (Math.abs(dx) + Math.abs(dy) > 0.4) {
        cam.x += dx * 0.08;
        cam.y += dy * 0.08;
      }
      bound();
    }
  }
  draw();
  if (t - uiT > 400) {
    ambience(Math.min(1, (t - uiT) / 1000));
    uiT = t;
    ui();
  }
}
function start() {
  $('fps').hidden = !GFX.fps;
  size();
  let ok = false;
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o) {
      load(o);
      ok = true;
    }
  } catch {}
  if (!ok) starter();
  speeds();
  tools();
  home();
  setTool(null);
  const ro = new ResizeObserver(size);
  ro.observe(cv);
  if (!ok) menu('goals'); // first visit
  requestAnimationFrame(loop);
  addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
}
window.storeys = {
  step,
  plan,
  commit,
  check,
  list,
  pop,
  appr,
  mk,
  dump,
  load,
  starter,
  route,
  get S() {
    return S;
  },
  get items() {
    return items;
  },
  get agents() {
    return agents;
  },
  setCars,
  book,
  answer,
  cam,
  set speed(v) {
    speed = v;
  },
  draw,
  ui,
  eff,
  home,
  built: (f, x) => B(f, x),
};
start();
