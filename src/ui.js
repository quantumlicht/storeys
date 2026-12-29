'use strict';
/* Interface, input and the main loop. */

let tt;
/* goal: rooms the message is about; it then gets a button that goes there */
let toastGoal = null;
function toast(m, ms = 3600, goal = null) {
  const e = $('toast');
  e.textContent = m;
  toastGoal = goal?.length ? goal : null;
  if (toastGoal) {
    const b = document.createElement('button');
    b.textContent = 'Show me';
    e.append(' ', b);
  }
  e.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => $('toast').classList.remove('on'), ms);
}
/* one key per thing you can build */
const KEYS = {
  f: 'lobby',
  j: 'sky',
  b: 'slab',
  t: 'stairs',
  '.': 'escalator', // every letter and number is taken
  l: 'lift',
  o: 'office',
  a: 'apt',
  c: 'cafe',
  h: 'hotel',
  u: 'suite',
  p: 'pent',
  k: 'laundry',
  s: 'shop',
  r: 'rest',
  w: 'waste',
  n: 'garden',
  i: 'cinema',
  v: 'service',
  e: 'express',
  y: 'metro',
  q: 'obs',
  0: 'guard',
  5: 'studio',
  6: 'cowork',
  7: 'family',
  8: 'gym',
  9: 'hq',
  x: 'raze',
};
const keyOf = (t) => (Object.entries(KEYS).find(([, v]) => v === t)?.[0] || '').toUpperCase();
const short = (n) => (n >= 1e6 ? `$${n / 1e6}M` : n >= 1000 ? `$${n / 1000}k` : `$${n}`);
function pickTool(t) {
  if (t !== 'raze' && banned(t)) return toast(`${D[t].n} is not allowed in this scenario.`);
  if (t !== 'raze' && D[t].s > S.star) return toast(`${D[t].n} unlocks at ${D[t].s} stars.`);
  setTool(tool === t ? null : t);
}
let swapOn = false; // the toggle on the build card; holding Shift does the same for as long as it is down
function setSwap(held) {
  swap = swapOn || held;
}
/* the build list, in sections that fold; which ones are open is remembered */
const SECTIONS = [
  ['base', 'Floors and lifts', ['lobby', 'sky', 'slab', 'stairs', 'escalator', 'lift', 'service', 'express', 'metro']],
  ['work', 'Offices and homes', ['office', 'apt', 'studio', 'cowork', 'family', 'hq']],
  ['fun', 'Shops and leisure', ['cafe', 'rest', 'shop', 'gym', 'cinema', 'garden', 'obs']],
  ['hotel', 'Hotel', ['hotel', 'suite', 'pent']],
  ['care', 'Services', ['laundry', 'guard', 'waste']],
];
let unfolded = ['base', 'work', 'fun'];
try {
  const o = JSON.parse(localStorage.getItem('storeys-sections'));
  if (Array.isArray(o)) unfolded = SECTIONS.map((s) => s[0]).filter((k) => o.includes(k));
} catch {}
const narrow = matchMedia('(max-width: 699px)');
function fold(k, open) {
  /* on a phone the list is one sideways row, so only one section is open at a time */
  unfolded = open
    ? [...(narrow.matches ? [] : unfolded.filter((v) => v !== k)), k]
    : unfolded.filter((v) => v !== k);
  try {
    localStorage.setItem('storeys-sections', JSON.stringify(unfolded));
  } catch {}
  palette();
}
function palette() {
  const n = $('build'),
    focus = n.contains(document.activeElement) ? document.activeElement.dataset : null,
    only = narrow.matches ? unfolded.at(-1) : null;
  n.innerHTML = SECTIONS.map(([k, name, all]) => {
    const have = all.filter((t) => D[t].s <= S.star && !banned(t)),
      next = scene()?.fixed ? [] : all.filter((t) => D[t].s === S.star + 1);
    if (!have.length && !next.length) return '';
    const open = only ? only === k : unfolded.includes(k);
    return `<section><button class="fold" data-sec="${k}" aria-expanded="${open}"><span>${name}</span><i>${have.length || ''}</i></button>${
      open
        ? have
            .map(
              (t) =>
                `<button class="item" data-t="${t}" title="${D[t].d}" aria-pressed="${tool === t}"><canvas width="156" height="102"></canvas><span>${D[t].n}</span><small>${short(D[t].c)}</small><kbd>${keyOf(t)}</kbd></button>`,
            )
            .join('') +
          (next.length
            ? `<p>At ${S.star + 1} stars: ${next.map((t) => D[t].n.toLowerCase()).join(', ')}</p>`
            : '')
        : ''
    }</section>`;
  }).join('');
  if (focus)
    n.querySelector(focus.sec ? `[data-sec="${focus.sec}"]` : `[data-t="${focus.t}"]`)?.focus({
      preventScroll: true,
    });
  n.querySelectorAll('.item').forEach((b) => {
    const t = b.dataset.t,
      c = b.firstChild.getContext('2d'),
      d = D[t];
    c.scale(3, 3);
    if (t === 'lobby' || t === 'sky') {
      lobbyWall(c, 0, 0, 60, S.star);
      if (t === 'sky') skyGlass(c, 0, 0, 60, 0);
      for (let x = 0; x < 5; x++) lobbyTile(c, x + 1, x * CW, 0, S.star, true, t === 'sky');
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
      if (isStair(t)) box(c, 0, 0, 60, 40, '#cfdcd8');
      room(c, t, 0, d.w);
    }
  });
}
$('build').onclick = (e) => {
  const b = e.target.closest('button');
  if (b?.dataset.sec) fold(b.dataset.sec, b.getAttribute('aria-expanded') !== 'true');
  else if (b) setTool(tool === b.dataset.t ? null : b.dataset.t);
};
narrow.addEventListener('change', () => palette());
function setTool(t) {
  tool = t;
  ghost = null;
  if (t) {
    sel = 0;
    who = null;
    /* a tool picked by key brings its section into view */
    const home = SECTIONS.find((s) => s[2].includes(t))?.[0];
    if (home && !$('build').querySelector(`[data-t="${t}"]`)) fold(home, true);
    $('build').querySelector(`[data-t="${t}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  $('build')
    .querySelectorAll('.item')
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
function seeThrough() {
  setGfx('clear', !GFX.clear);
  tools();
  toast(GFX.clear ? 'Lifts and stairs are see-through.' : 'Lifts and stairs are solid again.');
}
function tools() {
  $('tools').innerHTML = [
    ['raze', 'Demolish', tool === 'raze'],
    ['undo', 'Undo'],
    ['mood', 'Mood', over === 'mood'],
    ['kind', 'Types', over === 'kind'],
    ['money', 'Income', over === 'money'],
    ['clear', 'See-through', GFX.clear],
    ['out', '−'],
    ['in', '+'],
    ['market', 'Demand'],
    ['report', 'Report'],
    ['menu', 'Menu'],
  ]
    .map(
      ([k, l, p]) =>
        `<button data-k="${k}" ${p === undefined ? '' : `aria-pressed="${p}"`} ${k === 'out' ? 'aria-label="Zoom out"' : k === 'in' ? 'aria-label="Zoom in"' : ''}>${l}</button>`,
    )
    .join('');
}
let keyWas = '',
  shadeBy = 0; // dollars per shade in the income view
function moneyKey() {
  if (!shadeBy)
    return '<p>Income per floor cell appears after the first full day.</p><button data-off>Close</button>';
  return `<p>Income per floor cell, a day</p>${SHADES.map(
    (c, i) =>
      `<div><i style="background:${c}"></i>${i < 4 ? `${money(i * shadeBy)} to ${money((i + 1) * shadeBy)}` : `Over ${money(4 * shadeBy)}`}</div>`,
  ).join(
    '',
  )}<div><i style="background:#5a656b"></i>No income, or too new</div><button data-off>Close</button>`;
}
function showMoney(on = over !== 'money') {
  over = on ? 'money' : 'none';
  tools();
  drawKey();
  $('toast').classList.remove('on');
}
function drawKey() {
  const e = $('key'),
    n = {};
  if (over === 'kind') for (const r of items.values()) n[r.t] = (n[r.t] || 0) + 1;
  if (only1 && !n[only1]) only1 = '';
  if (over === 'money') shadeBy = shadeStep();
  const h =
    over === 'money'
      ? moneyKey()
      : SECTIONS.flatMap((s) => s[2])
          .filter((t) => n[t])
          .map(
            (t) =>
              `<button data-kind="${t}" aria-pressed="${only1 === t}"><i style="background:${TINT[t]}"></i><span>${D[t].n}</span><b>${n[t]}</b></button>`,
          )
          .join('');
  if (h === keyWas) return;
  const f = document.activeElement?.dataset?.kind;
  keyWas = h;
  e.innerHTML = h && (over === 'money' ? h : `<p>Pick one to see where they are.</p>${h}`);
  e.hidden = !h;
  if (f) e.querySelector(`[data-kind="${f}"]`)?.focus({ preventScroll: true });
}
function showKinds() {
  over = over === 'kind' ? 'none' : 'kind';
  only1 = '';
  tools();
  drawKey();
  $('toast').classList.remove('on'); // it would sit on top of the key
}
$('key').onclick = (e) => {
  if (e.target.closest('[data-off]')) return showMoney(false);
  const t = e.target.closest('button')?.dataset.kind;
  if (!t) return;
  only1 = only1 === t ? '' : t;
  drawKey();
};
$('tools').onclick = (e) => {
  const k = e.target.closest('button')?.dataset.k;
  if (k === 'raze') setTool(tool === 'raze' ? null : 'raze');
  if (k === 'undo') doUndo();
  if (k === 'mood') {
    over = over === 'mood' ? 'none' : 'mood';
    tools();
    drawKey();
    if (over === 'mood')
      toast(
        'Rooms show happiness out of 100. Lifts show average wait in game minutes. Stairs show climbs today.',
      );
  }
  if (k === 'kind') showKinds();
  if (k === 'money') showMoney();
  if (k === 'clear') seeThrough();
  if (k === 'in') zoom(1.25);
  if (k === 'out') zoom(0.8);
  if (k === 'menu') menu();
  if (k === 'report') report();
  if (k === 'market') menu('market');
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
  drawKey();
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
  const C = scene(),
    G = nextGoal();
  if (C) {
    set('gh', C.n);
    const o = S.scene,
      l = C.goals().map(([n, a, b, t]) => [n === 'Rooms lost' ? a <= b : a >= b, n, t]);
    l.push([
      false,
      o.done ? 'Finished' : o.out ? 'Time is up' : 'Days left',
      o.done || o.out ? '' : sceneLeft(),
    ]);
    const s = l.map(([o, n, v]) => `<li class="${o ? 'ok' : ''}"><span>${n}</span>${v}</li>`).join('');
    if ($('gl').dataset.s !== s) $('gl').innerHTML = $('gl').dataset.s = s;
  } else if (G) {
    set('gh', S.star < 5 ? `To reach ${S.star + 1} stars` : 'To become a landmark');
    const l = [[p >= G.pop, 'Population', `${p} / ${G.pop}`]];
    if (G.app) l.push([a >= G.app, 'Approval', `${a}% / ${G.app}%`]);
    if (G.mix) l.push([mixed() >= G.mix, 'Kinds of room', `${mixed()} / ${G.mix}`]);
    if (G.visit)
      l.push([
        !!S.passed,
        'Inspection',
        S.passed ? 'Passed' : S.visit ? `Day ${S.visit + 1}` : S.marks ? 'Try again' : 'To come',
      ]);
    if (G.has)
      l.push([
        list(G.has).some(reach),
        D[G.has].n,
        list(G.has).some(reach) ? 'Open' : list(G.has).length ? 'Not connected' : 'Needed',
      ]);
    if (G.vips) l.push([S.vips >= G.vips, 'Delighted VIPs', `${Math.min(S.vips, G.vips)} / ${G.vips}`]);
    if (G.deals) l.push([S.deals >= G.deals, 'Contracts kept', `${Math.min(S.deals, G.deals)} / ${G.deals}`]);
    if (G.miles)
      l.push([S.done.length >= G.miles, 'Milestones', `${Math.min(S.done.length, G.miles)} / ${G.miles}`]);
    if (G.hold) l.push([false, 'Held for', `${S.hold} / ${G.hold} h`]);
    const s = l.map(([o, n, v]) => `<li class="${o ? 'ok' : ''}"><span>${n}</span>${v}</li>`).join('');
    if ($('gl').dataset.s !== s) $('gl').innerHTML = $('gl').dataset.s = s;
  } else {
    set('gh', 'City landmark');
    $('gl').innerHTML = $('gl').dataset.s =
      `<li class="ok"><span>Milestones</span>${S.done.length} / ${MILES.length}</li>`;
  }
  const mk = marketCard();
  $('market').hidden = !mk;
  if ($('market').dataset.s !== mk) $('market').innerHTML = $('market').dataset.s = mk;
  const o = S.deal;
  $('deal').hidden = !o;
  if (o) {
    const left = dealLeft(o),
      h = `<b>${dealOf(o).n}</b><span>${dealSays(o)}, ${left > 1 ? left + ' days left' : 'last day'}</span><div class="prog"><i style="width:${clamp((o.n / dealGoal(o)) * 100, 0, 100)}%"></i></div>`;
    if ($('deal').dataset.s !== h) $('deal').innerHTML = $('deal').dataset.s = h;
  }
  const A = S.alarm;
  $('alarm').hidden = !A;
  if (A) {
    const f = [...new Set(openSpots().map((s) => s.f))].sort((a, b) => a - b),
      h = `<b>${ALARMS[A.k].n}${f.length ? `, ${f.length > 1 ? `floors ${flo(f[0])} to ${flo(f.at(-1))}` : storey(f[0])}` : ''}</b><span>${alarmSays()}</span>${A.brig ? '' : `<button data-help>Call ${ALARMS[A.k].help}, ${money(helpFee())}</button>`}`;
    if ($('alarm').dataset.s !== h) $('alarm').innerHTML = $('alarm').dataset.s = h;
  }
  const M = nextMile();
  set(
    'mile',
    C?.fixed
      ? ''
      : M
        ? `Next milestone: ${M.m.n}. ${M.m.d}${M.m.left ? ' ' + M.m.left() : ''} Pays ${money(prize(M.m))}.`
        : 'Every milestone reached.',
  );
  const [say, goal, name] = advice();
  set('tip', say);
  tipGoal = goal?.length ? [goal, name] : null;
  $('show').hidden = !tipGoal;
  inspect();
}
$('goal').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return $('goal').classList.toggle('open');
  if (b.dataset.help !== undefined) return (callHelp(), ui());
  if (b.id === 'show') return tipGoal && goTo(...tipGoal);
  if (b.id === 'market') return menu('market');
  menu('goals');
};
$('toast').onclick = (e) => {
  if (!e.target.closest('button') || !toastGoal) return;
  $('toast').classList.remove('on');
  goTo(toastGoal);
};
/* ---------- going to the trouble: the camera glides there, the room is selected and flashes, and a
   list of several gets Previous and Next in the inspector ---------- */
let tipGoal = null,
  pins = null, // { l: places, i: where we are, name }
  glide = null,
  ping = null;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function goTo(l, name = '', f = null) {
  l = l.filter((r) => !r.id || live(r));
  if (!l.length) return toast('It is no longer there.');
  shut();
  setTool(null);
  who = null;
  follow = false;
  if (tour) tour.follow = false;
  pins = { l, i: 0, name, f }; // f: the storey to look at when the places are lifts
  visitPin();
}
function visitPin() {
  const r = pins.l[pins.i];
  if (r.id && !live(r)) {
    pins.l.splice(pins.i, 1);
    if (!pins.l.length) return ui();
    pins.i %= pins.l.length;
    return visitPin();
  }
  const f = r.cars ? clamp(pins.f ?? liftCheck(r).floor ?? 0, r.lo, r.hi) : r.f, // a lift is shown where its queue was longest
    z = clamp(cam.z, vw < 600 ? 1.1 : 1.3, 2.4);
  sel = r.id || 0;
  glide = {
    x: (r.x + r.w / 2) * CW,
    y: -(f + 0.5) * FH + (vw < 600 && sel ? (vh * 0.2) / z : 0), // on a phone the card covers the lower half
    z,
    was: '',
  };
  if (calm.matches) [cam.x, cam.y, cam.z, glide] = [glide.x, glide.y, glide.z, null];
  bound();
  ping = { x: r.x, w: r.w, f, t: performance.now() };
  ui();
}
function glideOn(dt) {
  if (!glide) return;
  if (glide.was && glide.was !== camKey()) return void (glide = null); // the player has taken over
  const k = 1 - Math.exp(-dt * 9);
  for (const a of ['x', 'y', 'z']) cam[a] += (glide[a] - cam[a]) * k;
  bound();
  glide.was = camKey();
  if (Math.abs(glide.x - cam.x) + Math.abs(glide.y - cam.y) < 0.5 && Math.abs(glide.z - cam.z) < 0.005)
    glide = null;
}
const pinBar = () =>
  pins && pins.l.length > 1 && pins.l[pins.i]?.id === sel
    ? `<div class="pins"><span>${pins.name ? pins.name + ', ' : ''}${pins.i + 1} of ${pins.l.length}</span><button data-pin="-1" aria-label="Previous">‹</button><button data-pin="1" aria-label="Next">›</button></div>`
    : '';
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
    if (tool === 'escalator') add('Upgrading stairs', money(d.c - D.stairs.c));
    if (d.w) add('Width', d.w + ' cells');
    add('Time per flight', d.mins && d.mins + ' min');
    add(d.stay ? 'Guests' : 'People', d.n0 && (d.stay ? 'Up to ' + d.n0 : d.n0));
    if (d.market && marketOn()) add('Demand', marketSays(d.market).name);
    add('Rent per day', d.rent && money(d.rent * rules().pay));
    add(d.stay ? 'Per night' : 'Per customer', d.fee && money(d.fee * rules().pay));
    add('Open', d.open && `${d.open[0]}:00 to ${d.open[1]}:00`);
    add('Seats', d.seat);
    add('Upkeep per day', d.up && money(d.up));
    add('Covers its costs at', d.vis && Math.ceil(d.up / d.fee / rules().pay) + ' customers');
  }
  const how = raze
    ? ''
    : d.shaft
      ? 'Press on the lowest floor and drag up. To extend a lift, start the drag on its shaft.'
      : d.uniq
        ? 'Click where it should go. You can only have one.'
        : isStair(tool)
          ? 'Click a clear spot on the lower floor.' +
            (tool === 'escalator' ? ' Or click a staircase to upgrade it, and drag up to upgrade a whole stack.' : '')
          : 'Click for one, or drag sideways for a row.' +
            (tool === 'lobby'
              ? ' It can run to both edges of your lot.'
              : tool === 'sky'
                ? ` Floor ${SKYMIN} or higher.`
                : '');
  const tip = {
    apt: 'Keep it 3 cells away from cafés, shops and restaurants, or the noise upsets residents.',
    hotel: 'Needs housekeeping in the tower, and quiet neighbours.',
    studio: 'The one home that can sit beside a café or behind a lift. Residents like something to do nearby.',
    cowork: 'It earns less than offices in a boom, but holds its rent in a slump.',
    family: 'Build a gym first, and keep it 3 cells away from cafés, shops and restaurants.',
    gym: 'It makes no noise, so it can go between homes.',
    hq: 'Twenty people arrive at once, so give it good lifts. Build a restaurant first.',
    suite: 'Attracts VIP guests. Takes a cleaner nearly twice as long as a standard room.',
    pent: 'The biggest names ask for these. One needs 10 clear cells, so plan the floor around it.',
    guard: 'Click a finished one to run a drill: a guard races to the farthest floor and you get the time.',
    waste:
      'Click directly below your lobby, then run a lift down to it. Porters work from 21:00 to 5:30, so keep service lift cars running at night. One room copes with roughly 60 to 80 rooms above.',
    cafe: 'Without one, office staff find no lunch and their happiness drops.',
    lift: 'Lifts can run in front of finished rooms, for a little extra per floor. Homes behind one hear it slightly.',
    stairs:
      'They can go in front of any room. Most useful near the street and around cafés, where people move only a floor or two. Click one later to see how busy it is.',
    escalator:
      'Best between the street and busy lower floors. Trolleys cannot use it, so cleaners and couriers still need a lift.',
    slab: 'Rooms include their own floor. Use this to fill gaps, so people can walk past and the next storey has support.',
    metro: 'Click directly below your lobby, then extend a lift down to it, or nobody can use it.',
    service: 'Worth it once you have several shops, cafés or hotel rooms. Passengers never use it.',
    express:
      'Pair it with standard lifts that share one of its stops, so people can change over. A sky lobby is the best place for that.',
    sky: `Lay at least ${HUB} tiles where your lifts meet. Bare floor can be upgraded. Works best with an express from the street, one set of local lifts below and another starting here.`,
  }[tool];
  const over =
    !raze && tool !== 'slab' && !isWay(tool)
      ? `<div class="row"><button data-k="swap" aria-pressed="${swapOn}">Build over existing rooms</button></div>`
      : '';
  const h = `<header><h2>${d.n}</h2><button class="x" data-k="close" aria-label="Stop building">✕</button></header><p>${d.d}</p><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${how ? `<p><b>To place:</b> ${how}</p>` : ''}${over}${tip ? `<p class="hint">${tip}</p>` : ''}`;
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
    if (liftCheck(r).k === 'duty') bt.unshift(['runall', `Run all ${r.cars.length} cars`]);
  } else if (isStair(r.t)) {
    const { now, last, hr } = climbs(r),
      top = hr.indexOf(Math.max(...hr)),
      on = agents.filter((a) => a.st === 'stair' && a.path[a.i]?.r === r).length;
    rows.push(
      [
        'Links',
        [r.f, r.f + 1].map((f) => (f === 0 ? 'Street' : f < 0 ? 'B' + -f : 'Floor ' + f)).join(' and '),
      ],
      [r.t === 'escalator' ? 'On it now' : 'On the stairs now', on],
      ['Up today', now[0]],
      ['Down today', now[1]],
      ['Busiest hour today', hr[top] ? `${top}:00, ${hr[top]} people` : 'None yet'],
      ['Yesterday', last[0] + last[1] + ' people'],
      ['Time per flight', d.mins + ' min'],
      ['Upkeep', d.up ? money(d.up) + ' a day' : 'None'],
    );
    if (r.t === 'stairs' && !banned('escalator') && S.star >= D.escalator.s)
      bt.push(['esc', `Upgrade to an escalator, ${money(upgrade(r).c)}`, upgrade(r).c > S.cash]);
  } else {
    rows.push(['Floor', r.f === 0 ? 'Street' : r.f]);
    if (d.n0)
      rows.push([
        d.stay ? 'Guests' : 'Occupants',
        r.n
          ? `${r.n} (${Math.min(r.in, r.n)} in)`
          : r.dirty
            ? 'Needs cleaning'
            : r.hold
              ? 'Reserved for a VIP'
              : 'Vacant',
      ]);
    if (d.vis) {
      const t = trade([r]);
      rows.push(
        ['Inside now', `${r.in} of ${d.seat}${r.line?.length ? ` + ${r.line.length} waiting` : ''}`],
        ['Customers today', r.today || 0],
        ['Turned away today', r.away || 0],
      );
      if (t.k !== 'new')
        rows.push(
          ['Usual day', `${Math.round(t.served)} served, ${Math.round(t.away)} lost`],
          ['Usual profit', money(t.profit)],
        );
    }
    if (d.market && marketOn()) rows.push(['Demand', marketSays(d.market).name]);
    if (d.rent)
      rows.push(
        ['Rent per day', money(rentOf(r))],
        ...(tide(r) < 0.995 ? [['Lost to the glut', Math.round((1 - tide(r)) * 100) + '%']] : []),
        ...(r.n && goodwill(r) < 1 ? [['They pay, being unhappy', money(rentOf(r) * goodwill(r))]] : []),
      );
    if (d.fee) rows.push([d.stay ? 'Per night' : 'Per customer', money(feeOf(r))]);
    if (r.inc?.length) rows.push(['Income per cell', money(dense(r)) + ' a day']);
    if (d.up) rows.push(['Upkeep per day', money(d.up)]);
    if (r.t === 'guard') {
      rows.push(['Guards out', `${Math.min(GUARDS, r.busy || 0)} of ${GUARDS}`]);
      bt.push(['drill', 'Run a drill', !!S.alarm || (r.busy || 0) >= GUARDS]);
    }
    if (r.t === 'waste')
      rows.push(
        ['Porters out', `${r.busy || 0} of ${PORTERS}`],
        ['In the bins', `${Math.round(r.held || 0)} of ${BINS}`],
        ['Last collection', r.last ? `${r.last} for ${money(r.last * PAYS)}` : 'None yet'],
      );
    if (JUNK[r.t] && wasteOn())
      rows.push(['Rubbish', `${Math.round(r.junk || 0)}%${(r.junk || 0) >= FULL ? ', smells' : ''}`]);
    if (d.n0 || d.vis) rows.push(['Happiness', Math.round(eff(r)) + ' of 100']);
  }
  const w = d.n0 || d.vis ? why(r) : [];
  if (d.rent && !r.n && !interest(r))
    w.push(
      `Nobody is looking for ${MARKETS[d.market].n.toLowerCase()} at this price. Lower it, advertise, or build something else here.`,
    );
  const h = `${pinBar()}<header><h2>${d.n}</h2><button class="x" data-k="close" aria-label="Close">✕</button></header><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${d.shaft ? liftSays(r) : ''}${d.vis ? ((t) => `<p class="verdict ${t.k}"><b>${t.name}.</b> ${t.tip}</p>`)(trade([r])) : ''}${d.shaft ? `<p class="note">${PERIODS[period()][0]}, ${wkend() ? 'weekend' : 'weekday'}: ${running(r)} of ${r.cars.length} running, idle cars wait ${PARK[slot(r)[0]].toLowerCase()}. ${r.auto ? 'Set automatically.' : canAuto() ? 'Set by hand.' : ''}</p><div class="row">${r.auto || !canAuto() ? '' : '<button data-k="auto">Make it automatic</button>'}<button data-k="sched">Timetable and stops</button></div>` : ''}${w.map((t) => `<p class="warn" style="margin-top:6px;font-size:14px">${t}</p>`).join('')}${d.rent || d.fee ? `<div class="row" role="group" aria-label="Price">${['Low', 'Standard', 'High'].map((t, i) => `<button data-p="${i}" aria-pressed="${r.price === i}">${t}</button>`).join('')}</div>${list(r.t).some((o) => o.price !== r.price) ? '<div class="row"><button data-k="all">Use this price for every ' + d.n.toLowerCase() + '</button></div>' : list(r.t).length > 1 ? `<p class="note">All ${list(r.t).length} use this price, and new ones will too.</p>` : ''}` : ''}${bt.length ? `<div class="row">${bt.map(([k, l, x]) => `<button data-k="${k}" ${x ? 'disabled' : ''}>${l}</button>`).join('')}</div>` : ''}`;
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
  if (b && !r && tool) {
    if (b.dataset.k !== 'swap') return setTool(null);
    swapOn = !swapOn;
    setSwap(false);
    return ui();
  }
  if (b && !r && who) {
    if (b.dataset.k === 'follow') follow = !follow;
    else {
      who = null;
      if (tour) tour.follow = false;
    }
    return ui();
  }
  if (!b || !r) return;
  if (b.dataset.pin) {
    pins.i = (pins.i + +b.dataset.pin + pins.l.length) % pins.l.length;
    return visitPin();
  }
  const k = b.dataset.k;
  if (b.dataset.p) r.price = +b.dataset.p;
  if (k === 'all') {
    for (const o of list(r.t)) o.price = r.price;
    toast(
      `${['Low', 'Standard', 'High'][r.price]} price set for all ${list(r.t).length}: ${D[r.t].n.toLowerCase()}.`,
    );
  }
  if (k === 'close') sel = 0;
  if (k === 'car+') buyCars(r, 1);
  if (k === 'drill') drill(r);
  if (k === 'runall') runAllCars(r);
  if (k === 'auto') {
    setAuto(r, true);
    toast('This lift now sets its own timetable, and adjusts it every midnight.');
  }
  if (k === 'esc') commit([upgrade(r)]);
  if (k === 'car-') {
    setCars(r, r.cars.length - 1);
    forget(r);
  }
  if (k === 'sched') return menu('sched');
  ui();
});
function buyCars(r, n) {
  const c = n * D[r.t].car;
  if (n < 1 || S.cash < c || r.cars.length + n > 8) return false;
  book('Building', -c);
  setCars(r, r.cars.length + n);
  forget(r); // yesterday's waits no longer apply
  sound('steel');
  return true;
}
let wasSp = 1;
const lvlNote = () => {
  const l = rules();
  return `${
    l.mood
      ? `Income is ${Math.round(l.pay * 100)}% of the Relaxed rate, every floor tile costs $${l.run} a day, and unhappy tenants pay less. Milestones pay ${Math.round(l.bonus * 100)}%.`
      : 'Full income, no floor costs, and tenants pay in full however unhappy they are.'
  } Demand swings by up to ${Math.round(l.swing * 100)}%, and too many rooms can cost up to ${Math.round((1 - l.glut) * 100)}% of the rent. VIPs are delighted from ${l.vip} out of 100, and emergencies come every ${l.calm[0]} to ${l.calm[1]} days. You can switch at any time.`;
};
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
  if (mode === 'scenes') {
    e.innerHTML = `<header><h2>Scenarios</h2><button class="x" data-k="close" aria-label="Close">✕</button></header>${sceneList()}`;
    e.hidden = false;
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
  if (mode === 'market') {
    e.innerHTML = `<header><h2>Demand</h2><button class="x" data-k="close" aria-label="Close">✕</button></header>${marketBody()}`;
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
  e.innerHTML = `<header><h2>${mode === 'win' ? (S.landmark ? 'A city landmark' : 'Five stars') : 'Menu'}</h2><button class="x" data-k="close" aria-label="Close">✕</button></header>${mode === 'win' ? `<p>${pop().toLocaleString('en-US')} people live, work and sleep in your tower. It took ${dayN() + 1} days. ${S.landmark ? 'The city has put a golden spire on your roof, and you can keep building for as long as you like.' : 'There is one title left: landmark status. Objectives shows what it takes.'}</p>` : ''}
 <h3>Scenarios</h3><p>${S.scene ? `You are playing <b>${scene().n}</b>. Your own tower is saved.` : 'Four short games with a twist, a goal and medals. Your tower is saved while you play.'}</p><div class="row"><button data-k="scenes">${S.scene ? 'All scenarios' : 'Play a scenario'}</button>${S.scene ? '<button data-k="leave">Back to my tower</button>' : ''}</div>
 <h3 style="margin-top:14px">How it works</h3><p>Pick something to build, then click or drag. Drag across several floors to fill them. With nothing selected, drag to look around and click any room, lift or person for details.</p><p>Waiting for lifts is what upsets people most. Keep homes and hotel rooms three cells away from cafés, shops and restaurants. City taxes take a bigger share of rent as your rating rises, and building costs climb with height. ${rules().mood ? `Tenants below ${HAPPY} happiness pay less than full rent, and a tower with low approval fills slowly. ` : ''}Below ${rules().leave} happiness, they leave after two days.</p><p><b>Happiness</b> is one room’s score out of 100. Lift waits, noise, high prices and missing lunch lower it; a winter garden raises it. <b>Approval</b> is the average across everyone in the tower.</p><p><b>Businesses</b> make money from a few customers a day, so watch the busiest hour. Click one for its verdict. Overcrowded ones turn people away: tenants go hungry and you lose sales. From two stars, residents also want somewhere to go, such as a shop, gym or cinema.</p><p><b>Demand</b> says how many workers, residents and guests are looking for a place. Homes attract firms and firms attract residents, so a mixed tower grows further than one full of offices. Booms and slumps show a week ahead. Build too much and rooms stand empty while rents drop: lower the price, advertise, or build something else.</p><p><b>Lift timetables:</b> click a lift to choose how many cars run, where idle ones wait at each time of day, and which floors it serves. Couriers and cleaners push trolleys that fill passenger lifts unless you build a service lift. From three stars, porters use it at night to empty the bins.</p><p><b>Emergencies</b> start at two stars. A fire spreads to the rooms around it, a burst pipe floods the floors below, and a power cut stops half the lifts. Guards from a security room run to the spot, by lift or stairs, so run a drill to see how long they take. You can also pay for outside help.</p><p>The <b>Report</b> shows your profit, which lifts need more cars, which storeys are bottlenecked, and how much each floor cell earns. <b>Show me</b> next to any message takes you to the spot. <b>Objectives</b> lists what each star needs, the milestones that pay a bonus, and your current contract. Contracts are timed jobs from the city: you can turn one down for free, but missing one you accepted costs money and your name. Every few days someone will ask you to make a decision; the game pauses while you choose.</p><p>Keys: space pauses, 1 to 4 set speed, arrows pan, + and − zoom, G opens objectives, D makes lifts see-through, Z colors rooms by type, M mutes, Ctrl+Z undoes, Esc or right click puts a tool down. On touch, use two fingers to pan and zoom while building.</p>
 ${S.scene ? '' : `<h3>Difficulty</h3><p id="lvl-note">${lvlNote()}</p><div class="row">${LEVELS.map((l, i) => `<button data-lvl="${i}" aria-pressed="${S.lvl === i}">${l.n}</button>`).join('')}</div>`}
 <h3 style="margin-top:14px">Building keys</h3><p>Press a key again to put the tool down. Hold Shift to build over existing rooms: the old room’s 40% refund comes off the price.</p><dl class="keys">${Object.entries(
   KEYS,
 )
   .map(([k, t]) => `<dt>${t === 'raze' ? 'Demolish' : D[t].n}</dt><dd><kbd>${k.toUpperCase()}</kbd></dd>`)
   .join('')}</dl>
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
 <h3>Graphics</h3><p>If the game stutters, try Fast. It draws a softer picture at up to 30 frames a second.</p><div class="row"><button data-gfx="auto" aria-pressed="${GFX.mode === 'auto'}">Automatic</button><button data-gfx="fast" aria-pressed="${GFX.mode === 'fast'}">Fast</button><button data-gfx="clear" aria-pressed="${GFX.clear}">See-through lifts</button><button data-gfx="fps" aria-pressed="${GFX.fps}">Show frame rate</button></div>
 <h3 style="margin-top:14px">Your game</h3><p>It saves in this browser every night. Copy the code below to move it to another device or keep a backup.</p><textarea id="code" aria-label="Save code" spellcheck="false"></textarea><div class="row"><button data-k="copy">Copy save code</button><button data-k="load">Load pasted code</button>${S.scene ? '' : '<button data-k="new">New tower</button>'}</div>`;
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
      return `<div class="slot"><span><b>${n}</b><small>${hm(a)} to ${hm(b)}</small></span><select id="park-${i}" data-id="p${i}" data-park="${i}" aria-label="${n}: where idle cars wait">${PARK.map((t, j) => `<option value="${j}" ${j === park ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="step"><button data-id="m${i}" data-run="${i},-1" aria-label="${n}: fewer cars" ${run < 2 ? 'disabled' : ''}>−</button><output>${run} of ${r.cars.length}</output><button data-id="a${i}" data-run="${i},1" aria-label="${n}: more cars" ${run >= r.cars.length ? 'disabled' : ''}>+</button></span><p class="why">${slotSays(r, i)}</p></div>`;
    };
  const fl = [];
  for (let k = r.hi; k >= r.lo; k--) if (canStop(r, k)) fl.push(k);
  e.innerHTML = `<header><h2>${D[r.t].n} timetable</h2><button class="x" data-k="close" aria-label="Close">✕</button></header>
 <p>${r.auto ? 'This timetable sets itself. Every midnight it looks at who rode and how long they waited, then decides where idle cars wait and how many run. Change anything below to take over.' : 'Set where idle cars wait and how many run. A parked car costs nothing, so fewer at night and at weekends saves upkeep.'}</p>
 <div class="row">${canAuto() ? `<button data-k="plan-auto" data-id="au" aria-pressed="${!!r.auto}">Automatic</button>` : ''}<button data-k="plan-office" data-id="po">Office hours plan</button><button data-k="plan-always" data-id="pa">All cars, all day</button></div>
 <h3>Weekdays, ${money(liftUpkeep(r, false))} a day</h3>${PERIODS.map((p, i) => line(p, i)).join('')}
 <h3>Weekend, ${money(liftUpkeep(r, true))} a day</h3>${PERIODS.map((p, i) => line(p, i + 4)).join('')}
 <h3>Stops</h3><p>Switch floors off to split a tall tower between lifts. Fewer stops means faster trips.</p>
 <div class="floors">${fl.map((k) => `<button data-id="f${k}" data-stop="${k}" aria-pressed="${stops(r, k)}">${k === 0 ? 'G' : k < 0 ? 'B' + -k : k}</button>`).join('')}</div>
 <div class="row"><button data-k="plan-copy" data-id="pc">${r.auto ? 'Make every' : 'Copy timetable to every'} ${D[r.t].n.toLowerCase()}${r.auto ? ' automatic' : ''}</button></div>`;
  e.scrollTop = top;
  if (f) e.querySelector(`[data-id="${f}"]`)?.focus({ preventScroll: true });
}
function byHand(r) {
  if (r.auto) toast('You have taken over this timetable. Choose Automatic to hand it back.');
  setAuto(r, false);
}
$('dlg').addEventListener('change', (e) => {
  const i = e.target.dataset.park,
    r = items.get(sel);
  if (i === undefined || !r?.sch) return;
  r.sch[i][0] = +e.target.value;
  byHand(r);
  forget(r, [+i]);
  drawSched();
});
$('dlg').addEventListener('click', (e) => {
  const b = e.target.closest('button'),
    r = items.get(sel);
  if (!b || !r?.sch) return;
  const { run, stop, k } = b.dataset;
  if (run || k === 'plan-office' || k === 'plan-always') byHand(r);
  if (k === 'plan-office' || k === 'plan-always') forget(r, SLOTS);
  if (run) {
    const [i, by] = run.split(',').map(Number);
    forget(r, [i]);
    r.sch[i][1] = clamp(Math.min(r.sch[i][1], r.cars.length) + by, 1, r.cars.length);
    if (r.sch[i][1] === r.cars.length) r.sch[i][1] = 8; // all of them, including any added later
  } else if (stop !== undefined) {
    forget(r);
    toggleStop(r, +stop);
  } else if (k === 'plan-auto') setAuto(r, !r.auto);
  else if (k === 'plan-office') r.sch = PLANS.office();
  else if (k === 'plan-always') r.sch = PLANS.always();
  else if (k === 'plan-copy') {
    for (const o of list(r.t)) {
      if (o === r) continue;
      if (r.auto) {
        setAuto(o, true);
        continue;
      }
      setAuto(o, false);
      o.sch = r.sch.map((p) => [...p]);
      forget(o, SLOTS);
    }
    toast(r.auto ? `Every ${D[r.t].n.toLowerCase()} now sets its own timetable.` : `Timetable copied to every ${D[r.t].n.toLowerCase()}.`);
  } else return;
  drawSched();
});
function dealBody() {
  const o = S.deal,
    head = '<h3>Contracts</h3>';
  if (S.star < 2)
    return (
      head +
      '<p>From two stars, the city offers timed contracts. They pay well if you keep them and cost you if you do not.</p>'
    );
  const kept = `${S.deals} kept so far.`;
  if (!o)
    return `${head}<p>${kept} ${S.offer ? 'An offer is waiting for you.' : 'The next offer comes in a few days.'}</p>`;
  const d = dealOf(o);
  return `${head}<ul class="miles"><li><b>${d.n}</b><span>${dealSays(o)}</span><small>${d.d(o.goal)} Ends at the close of day ${o.end}. Pays ${money(o.pay)}, or costs ${money(Math.round(o.pay * 0.3))} and some of your name.${d.streak ? ' Only full days count.' : ''}</small><div class="prog"><i style="width:${clamp((o.n / dealGoal(o)) * 100, 0, 100)}%"></i></div></li></ul><p>${kept}</p>`;
}
function goalsBody() {
  const bar = (a, b) => `<div class="prog"><i style="width:${clamp((a / b) * 100, 0, 100)}%"></i></div>`,
    g = gripes(),
    unlock = (n) =>
      Object.values(D)
        .filter((d) => d.s === n)
        .map((d) => d.n.toLowerCase())
        .join(', ');
  const fixed = scene()?.fixed;
  return `${sceneBody()}${S.scene ? '' : `<p>Turn an empty lot into the city’s finest address: <b>five stars</b>. Fill the tower with people, keep them happy, and spend the rent on growing. After that, one title is left: <b>city landmark</b>.</p>`}
 ${
   fixed
     ? ''
     : `${dealBody()} <h3>The road to the top</h3><ol class="road">${[2, 3, 4, 5, 6]
         .map((n) => {
           const done = n < 6 ? S.star >= n : !!S.landmark,
             now = S.star === n - 1;
           return `<li class="${done ? 'done' : now ? 'now' : ''}"><b>${n < 6 ? `${'★'.repeat(n)} ${n} stars` : 'City landmark'}${done ? ', reached' : now ? ', your next goal' : ''}</b>${
             done
               ? ''
               : `<ul>${needs(n)
                   .map(
                     ([k, a, b, t, done5]) =>
                       `<li><span>${a >= b ? '✓ ' : ''}${k}</span><span>${now ? t : k === 'People' ? b.toLocaleString('en-US') : k === 'Approval' ? b + '%' : done5 || 'Built and connected'}</span>${now ? bar(a, b) : ''}</li>`,
                   )
                   .join(
                     '',
                   )}</ul>${now ? `<p><b>How:</b> ${HOW[n]()}</p>` : ''}${unlock(n) ? `<small>Unlocks ${unlock(n)}</small>` : ''}`
           }</li>`;
         })
         .join('')}</ol>`
 }
${S.star === 3 && !S.passed ? ` <h3>Inspection</h3>${S.marks ? `<p>Last time: ${MARKS.map((m, i) => `${m.toLowerCase()} ${S.marks[i]}`).join(', ')}. You need an average of ${PASS}, with nothing below ${FLOOR}.</p>` : ''}${S.visit ? `<p>She comes on day ${S.visit + 1} at 10:00.</p>` : '<div class="row"><button data-k="invite">Invite the inspector for tomorrow</button></div>'}` : ''}
 ${rules().mood && pop() > 30 ? `<h3>Your name in the city</h3><p>${Math.round(S.rep)} out of 100. It follows daytime approval, and bad news travels three times as fast as good. ${fame() < 1 ? `Empty rooms are filling at ${Math.round(fame() * 100)}% of the usual pace, and fewer visitors come.` : 'Empty rooms fill at full pace.'}</p>` : ''}
 <h3>What is holding approval back</h3>${g.length ? `<ul class="miles">${g.map(([k, [n, fix]]) => `<li><b>${k}</b><span>${n.length} ${n.length > 1 ? 'rooms' : 'room'}</span><small>${fix}</small><div class="row"><button data-gripe="${k}">Show me</button>${k === 'Long lift waits' && badLifts().length ? '<button data-gripe="lifts">Show the slow lifts</button>' : ''}</div></li>`).join('')}</ul>` : `<p>Nothing right now. Approval is ${appr()}%.</p>`}
 ${
   fixed
     ? ''
     : `<h3>Milestones, ${S.done.length} of ${MILES.length}</h3><ul class="miles">${MILES.map((m) => {
         const ok = S.done.includes(m.id),
           [a, b] = m.v();
         return `<li class="${ok ? 'ok' : ''}"><b>${ok ? '✓ ' : ''}${m.n}</b><span>${ok ? 'Paid' : money(prize(m))}</span><small>${m.d}${!ok && m.left ? ` <b class="left">${m.left()}</b>` : ''}</small>${ok ? '' : `<div class="prog"><i style="width:${clamp((a / b) * 100, 0, 100)}%"></i></div>`}</li>`;
       }).join('')}</ul>`
 }`;
}
$('dlg').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.gfx;
  if (!v) return;
  if (v === 'clear') {
    setGfx('clear', !GFX.clear);
    tools();
  } else if (v === 'fps') setGfx('fps', !GFX.fps);
  else setGfx('mode', v);
  for (const b of $('dlg').querySelectorAll('[data-gfx]'))
    b.setAttribute(
      'aria-pressed',
      b.dataset.gfx === 'fps' || b.dataset.gfx === 'clear' ? GFX[b.dataset.gfx] : b.dataset.gfx === GFX.mode,
    );
});
const liftSays = (r) => {
  const c = liftCheck(r);
  return `<p class="verdict ${c.k}"><b>${c.name}.</b> ${c.wait >= SLOW ? `People wait ${c.wait} minutes ${c.when || 'at worst'}. ` : ''}${c.tip}</p>`;
};
/* struggling lifts first, each with its remedy; the rest are folded away */
function liftReport() {
  const l = lifts().map((r) => ({ r, ...liftCheck(r) })),
    rank = { cars: 0, duty: 1, shaft: 2, spare: 3, new: 4, good: 5 },
    row = (c) => {
      const n = c.r.cars.length,
        add = c.k === 'cars' ? Math.min(c.add, Math.floor(Math.max(0, S.cash) / D[c.r.t].car)) : 0;
      return `<li><b>${liftName(c.r)}</b><span class="verdict ${c.k}">${c.name}</span><small>${n} ${n > 1 ? 'cars' : 'car'}. ${c.when ? `Worst wait ${c.wait} min ${c.when}. ` : ''}${c.tip}</small><div class="row"><button data-lift="${c.r.id}">Show me</button>${c.k === 'cars' ? `<button data-add="${c.r.id},${add}" ${add ? '' : 'disabled'}>${add ? `Add ${add} ${add > 1 ? 'cars' : 'car'}, ${money(add * D[c.r.t].car)}` : `A car costs ${money(D[c.r.t].car)}`}</button>` : ''}${c.k === 'duty' ? `<button data-runall="${c.r.id}">Run all ${n} cars</button>` : ''}</div></li>`;
    },
    hand = canAuto() ? l.filter((c) => !c.r.auto).length : 0;
  if (!l.length) return '<h3>Lifts</h3><p>You have none yet.</p>';
  l.sort((a, b) => rank[a.k] - rank[b.k] || (b.wait || 0) - (a.wait || 0));
  const bad = l.filter((c) => TROUBLE.includes(c.k)),
    rest = l.filter((c) => !TROUBLE.includes(c.k));
  return `<h3>Lifts</h3><p>${bad.length ? `${l.length > 1 ? `${bad.length} of ${l.length} lifts` : 'Your only lift'} cannot keep up at the busiest hour.` : 'No lift is struggling.'} This looks at the worst hour of the last few days.</p>${hand ? `<p>${hand === 1 ? 'One lift has a timetable' : `${hand} lifts have timetables`} set by hand. Automatic decides where cars wait and how many run, and adjusts every midnight.</p><div class="row"><button data-k="auto-all">Make ${l.length > 1 ? 'every lift' : 'it'} automatic</button></div>` : ''}${bad.length ? `<ul class="miles">${bad.map(row).join('')}</ul>` : ''}${rest.length ? `<details ${bad.length ? '' : 'open'}><summary>${rest.length} other ${rest.length > 1 ? 'lifts' : 'lift'}</summary><ul class="miles">${rest.map(row).join('')}</ul></details>` : ''}`;
}
/* one series per chart, so no legend; the line under the title reads out the bar you point at */
function bars(id, title, vals, name, fmt, tick) {
  const hi = Math.max(0, ...vals.map((v) => v ?? 0)),
    lo = Math.min(0, ...vals.map((v) => v ?? 0)),
    span = hi - lo || 1,
    top = vals.indexOf(hi);
  const say = (i) => `${name(i)}: ${fmt(vals[i])}`;
  return `<h3>${title}</h3><p class="read" id="${id}">${hi > 0 ? 'Highest, ' + say(top) : ''}</p><div class="bars" data-for="${id}">${vals.map((v, i) => `<div tabindex="0" role="img" aria-label="${v === null ? name(i) + ': no trips' : say(i)}"><i class="${v < 0 ? 'neg' : ''}" style="height:${(Math.abs(v || 0) / span) * 100}%;bottom:${((v < 0 ? v - lo : -lo) / span) * 100}%"></i></div>`).join('')}</div><div class="ticks">${vals.map((_, i) => `<span>${tick(i)}</span>`).join('')}</div>`;
}
/* the storeys that cost everyone the most time, each with its cause */
function jamReport() {
  const all = floorChecks().sort((a, b) => a.f - b.f),
    l = jams(),
    name = (f) =>
      (f === 0 ? 'Street level' : f < 0 ? 'Basement ' + -f : 'Floor ' + f) +
      (hubs.has(f) ? ', sky lobby' : '');
  if (!all.length)
    return lifts().length
      ? '<h3>Bottlenecks by storey</h3><p>Come back after a full weekday to see where people queue.</p>'
      : '';
  const lo = all[0].f,
    hi = all.at(-1).f,
    by = new Map(all.map((c) => [c.f, c.wait])),
    fs = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i),
    row = (c) => {
      const why = jamCause(c);
      return `<li><b>${name(c.f)}</b><span class="verdict cars">${c.wait} min wait</span><small>Worst ${c.when}${c.way ? ', ' + c.way : ''}${c.queue > 1 ? `, with up to ${c.queue} people queuing` : ''}.${c.gone ? ` ${c.gone} gave up in that hour.` : ''} ${why.say}</small><div class="row"><button data-jam="${c.f}">Show me</button><button data-jamlifts="${c.f}">${why.lifts.length > 1 ? 'Show its lifts' : 'Show its lift'}</button>${why.parked.length ? `<button data-runall="${why.parked.map((r) => r.id).join()}">Run all their cars</button>` : ''}</div></li>`;
    };
  return `<h3>Bottlenecks by storey</h3><p>${l.length ? `People wait ${SLOW} minutes or more on ${l.length} of ${all.length} storeys at their worst hour. The ones that waste the most time come first.` : 'No storey is bottlenecked.'}</p>${
    fs.length > 2
      ? bars(
          'r4',
          'Lift wait at the worst hour, by storey',
          fs.map((f) => by.get(f) ?? null),
          (i) => name(fs[i]),
          (v) => (v === null ? 'few trips' : v + ' min'),
          (i) => (fs[i] % (fs.length > 40 ? 20 : fs.length > 16 ? 5 : 2) ? '' : flo(fs[i])),
        )
      : ''
  }${l.length ? `<ul class="miles">${l.slice(0, 5).map(row).join('')}</ul>` : ''}${l.length > 5 ? `<details><summary>${l.length - 5} more</summary><ul class="miles">${l.slice(5).map(row).join('')}</ul></details>` : ''}`;
}
function moneyReport() {
  const T = densityByType(),
    all = densityByFloor(),
    F = all.filter((f) => f.known && !f.open);
  if (!T.length)
    return '<h3>Revenue density</h3><p>Come back after a full day to see how much each floor cell earns.</p>';
  const cells = all.reduce((a, f) => a + [...built[row(f.f)]].filter(Boolean).length, 0),
    total = T.reduce((a, t) => a + t.per * t.l.length * D[t.t].w, 0),
    top = T[0].per || 1,
    sorted = [...F].sort((a, b) => b.per - a.per),
    ends =
      F.length > 5
        ? [
            ['Best floors', sorted.slice(0, 3)],
            ['Weakest floors', sorted.slice(-3).reverse()],
          ]
        : [['Floors, best first', sorted]];
  return `<h3>Revenue density</h3><p>The whole tower takes <b>${money(total / cells)}</b> a day for each floor cell, over the last week. Wide rooms need to earn more to be worth their space.</p><ul class="miles">${T.map(
    (t) =>
      `<li><b>${D[t.t].n}${t.l.length > 1 ? `, ${t.l.length} of them` : ''}</b><span>${money(t.per)} a cell</span><small>${t.net < 0 ? `Loses ${money(-t.net)} a cell` : `Keeps ${money(t.net)} a cell`} after its taxes, upkeep and cleaning.${t.back ? ` Pays for itself in ${t.back} ${t.back > 1 ? 'days' : 'day'}.` : ''}</small><div class="prog"><i style="width:${clamp((t.per / top) * 100, 0, 100)}%"></i></div></li>`,
  ).join('')}</ul>${
    F.length > 5
      ? bars(
          'r3',
          'Income per cell, floor by floor',
          all.map((f) => f.per),
          (i) => (all[i].f ? 'Floor ' + flo(all[i].f) : 'Street level'),
          money,
          (i) => (all[i].f % (all.length > 40 ? 20 : all.length > 16 ? 5 : 2) ? '' : flo(all[i].f)),
        )
      : ''
  }${ends.map(([n, l]) => (l.length ? `<h3>${n}</h3><ul class="miles">${l.map((f) => `<li><b>Floor ${f.f}</b><span>${money(f.per)} a cell</span>${f.why && !n.startsWith('Best f') ? `<small>${f.why}</small>` : ''}<div class="row"><button data-floor="${f.f},${f.x},${f.w}">Show me</button></div></li>`).join('')}</ul>` : '')).join('')}<div class="row"><button data-k="density">Color the tower by income</button></div>`;
}
/* one line per kind of business: how many you have, how they do, and what to do about it */
function tradeReport() {
  const l = byKind();
  if (!l.length) return '';
  const rank = { over: 0, quiet: 1, busy: 2, healthy: 3, new: 4 };
  return `<h3>Businesses</h3><p>Average for each one over the last five days.</p><ul class="miles">${l
    .sort((a, b) => rank[a.k] - rank[b.k])
    .map(
      (b) =>
        `<li><b>${D[b.t].n}${b.l.length > 1 ? `, ${b.l.length} of them` : ''}</b><span class="verdict ${b.k}">${b.name}</span><small>${b.k === 'new' ? b.tip : `${Math.round(b.served)} customers a day, ${Math.round(b.away)} turned away, ${money(b.profit)} profit.${b.k === 'over' || b.k === 'quiet' ? ' ' + b.tip : ''}`}</small><div class="row"><button data-biz="${b.t}">Show me</button></div></li>`,
    )
    .join('')}</ul>`;
}
/* how much work the stairs take off the lifts, then each staircase, busiest first */
function stairsReport() {
  const l = [...items.values()]
      .filter((r) => isStair(r.t))
      .map((r) => [r, climbs(r).last[0] + climbs(r).last[1], climbs(r).now[0] + climbs(r).now[1]])
      .sort((a, b) => b[1] + b[2] - a[1] - a[2]),
    all = l.reduce((a, r) => a + r[1], 0),
    rides = S.wl.reduce((a, h) => a + h[1], 0);
  if (!l.length)
    return '<h3>Stairs</h3><p>You have none. A staircase between two busy floors keeps short trips out of the lifts.</p>';
  return `<h3>Stairs</h3><p>${all + rides ? `Yesterday people climbed ${all.toLocaleString('en-US')} ${all === 1 ? 'flight' : 'flights'} and took ${rides.toLocaleString('en-US')} lift rides. Stairs handled ${Math.round((all / (all + rides)) * 100)}% of the total.` : 'Totals appear after a full day.'}</p><dl>${l.map(([r, y, t]) => `<dt>${place(r.f).replace(/^./, (c) => c.toUpperCase())}, cell ${r.x + 1}${r.t === 'escalator' ? ', escalator' : ''}</dt><dd>${t} today, ${y} yesterday</dd>`).join('')}</dl>`;
}
function report() {
  menu('report');
}
function reportBody() {
  const L = Object.entries(S.last),
    d0 = dayN() - S.days.length + 1,
    waits = S.wl.map(([m, n]) => (n ? m / n : null)),
    any = waits.some((v) => v !== null),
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
 ${liftReport()}
 ${jamReport()}
 ${moneyReport()}
 ${tradeReport()}
 ${stairsReport()}
 ${L.length ? `<h3>Yesterday’s books</h3><dl>${L.map(([k, v]) => `<dt>${k}</dt><dd>${money(v)}</dd>`).join('')}</dl>` : ''}
 ${S.star >= 3 ? `<h3>Rubbish</h3><p>${wasteOn() ? `This morning’s truck took ${S.took.toLocaleString('en-US')} units for ${money(S.took * PAYS)}. ${smelly ? smelly + (smelly > 1 ? ' rooms smell' : ' room smells') + ' right now.' : 'No room smells right now.'}` : `Collection starts on day ${S.wasteFrom + 1}.`}</p>` : ''}
 ${on.length ? `<h3>In effect now</h3><dl>${on.map((m) => `<dt>${MODS[m.k]}</dt><dd>${m.m > 1 ? '+' : '−'}${Math.round(Math.abs(m.m - 1) * 100)}% to day ${Math.floor(m.until / 1440)}</dd>`).join('')}</dl>` : ''}`;
}
for (const t of ['pointerover', 'focusin'])
  $('dlg').addEventListener(t, (e) => {
    const b = e.target.closest?.('.bars > div');
    if (b) $(b.parentNode.dataset.for).textContent = b.getAttribute('aria-label');
  });
/* decisions pause the game until answered */
let askSp = 1;
/* a message with one or two buttons; several at once wait their turn */
let cards = [],
  cardFns = null;
function card(title, body, opts) {
  if (!$('ask').hidden) return void cards.push([title, body, opts]);
  if (speed) askSp = speed;
  speed = 0;
  speeds();
  cardFns = opts.map((o) => o[2]);
  $('ask').innerHTML =
    `<h2>${title}</h2><p>${body}</p>${opts.map(([l, d], i) => `<button data-c="${i}"><b>${l}</b><small>${d}</small></button>`).join('')}`;
  $('ask').hidden = false;
  $('ask').focus();
  sound('door');
}
function closeAsk() {
  $('ask').hidden = true;
  speed = askSp;
  speeds();
  const next = cards.shift();
  if (next) card(...next);
  else if (S.ask) openAsk(ASKS.find((q) => q.id === S.ask));
  ui();
}
function openAsk(q) {
  if (!$('ask').hidden) return; // shown when the current message closes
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
  if (b.dataset.c !== undefined) {
    cardFns?.[+b.dataset.c]?.();
    return closeAsk();
  }
  answer(b.dataset.a === '1');
  if (!S.ask) closeAsk();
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
  if (k === 'scenes') return menu('scenes');
  if (b.dataset.scene || k === 'leave') {
    if (S.scene && b.dataset.scene === S.scene.id && !b.dataset.sure && !S.scene.done && !S.scene.out) {
      b.dataset.sure = 1;
      b.textContent = 'Lose this attempt?';
      return;
    }
    shut();
    if (k === 'leave') leaveScene();
    else enterScene(b.dataset.scene);
    speed = 1;
    speeds();
    if (S.scene) menu('goals');
    return ui();
  }
  if (b.dataset.lvl) {
    S.lvl = +b.dataset.lvl;
    for (const o of $('dlg').querySelectorAll('[data-lvl]')) o.setAttribute('aria-pressed', o === b);
    $('lvl-note').textContent = lvlNote();
    save();
    return ui();
  }
  if (b.dataset.ad) {
    const top = $('dlg').scrollTop;
    if (!advertise(b.dataset.ad)) return;
    menu('market');
    $('dlg').scrollTop = top;
    return ui();
  }
  const { lift, add, biz, gripe, floor, jam, jamlifts, runall } = b.dataset;
  if (runall || k === 'auto-all') {
    const top = $('dlg').scrollTop;
    if (runall) for (const id of runall.split(',')) items.has(+id) && runAllCars(items.get(+id));
    else for (const r of lifts()) setAuto(r, true);
    toast(runall ? 'All their cars will run at that time of day.' : 'Every lift now sets its own timetable.');
    menu('report');
    $('dlg').scrollTop = top;
    return ui();
  }
  if (jam) {
    const x = liftsAt(+jam).map((r) => r.x);
    return goTo(x.length ? [{ f: +jam, x: Math.min(...x), w: Math.max(...x) - Math.min(...x) + 3 }] : []);
  }
  if (jamlifts) return goTo(jamCause({ f: +jamlifts }).lifts, 'Stops here', +jamlifts);
  if (k === 'density') return (shut(), showMoney(true));
  if (floor) {
    const [f, x, w] = floor.split(',').map(Number);
    return goTo([{ f, x, w }]);
  }
  if (lift) return goTo([items.get(+lift)].filter(Boolean));
  if (biz)
    return goTo(
      list(biz).sort((a, b) => (b.away || 0) - (a.away || 0) || eff(a) - eff(b)),
      D[biz].n,
    );
  if (gripe === 'lifts')
    return goTo(
      badLifts().map((l) => l.r),
      'Slow lifts',
    );
  if (gripe) return goTo(gripes().find(([k]) => k === gripe)?.[1][0] || [], gripe);
  if (add) {
    const [id, n] = add.split(',').map(Number),
      r = items.get(id),
      top = $('dlg').scrollTop;
    if (!r?.cars || !buyCars(r, n)) return;
    menu('report');
    $('dlg').scrollTop = top;
    return ui();
  }
  if (k === 'invite') {
    invite();
    return menu('goals');
  }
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
  GFX = { mode: 'auto', fps: false, clear: false };
try {
  const o = JSON.parse(localStorage.getItem('storeys-graphics'));
  if (o?.mode === 'fast') GFX.mode = 'fast';
  GFX.fps = o?.fps === true;
  GFX.clear = o?.clear === true;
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
  glide = pins = null;
  who = null;
  cards = [];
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
    /* a lift or stairs first; click the same spot again for the room behind */
    const front = items.get(WAY(c.f, c.cx)),
      room = items.get(O(c.f, c.cx)),
      r = front && front.id !== sel ? front : room || front;
    const b = cv.getBoundingClientRect();
    who = personAt(
      (e.clientX - b.left - vw / 2) / cam.z + cam.x,
      (e.clientY - b.top - vh / 2) / cam.z + cam.y,
    );
    follow = !!who;
    sel = !who && r && r.id !== sel ? r.id : 0;
    ui();
  } else if (tool && drag.m <= 4 && e.button === 2) setTool(null); // right click puts the tool down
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
  } else if (e.ctrlKey || e.metaKey || e.altKey) return;
  else if (k === 'Shift') setSwap(true);
  else if (Object.hasOwn(KEYS, k.toLowerCase())) pickTool(KEYS[k.toLowerCase()]);
  else if (k === 'd' || k === 'D') seeThrough();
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
  else if (k === 'z' || k === 'Z') showKinds();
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

addEventListener('keyup', (e) => e.key === 'Shift' && setSwap(false));
addEventListener('blur', () => setSwap(false));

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
    still = !speed && !glide && !ping && !drag && !ghost && !pinch && !stale && camKey() === camWas;
  if (gap < (open ? 200 : still ? 48 : GFX.mode === 'fast' ? 30 : 14)) return;
  camWas = camKey();
  const dt = Math.min(0.05, gap / 1000 || 0);
  glideOn(dt);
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
  /* a scenario in progress comes first; if it cannot be read, the player's own tower does */
  let ok = false;
  const slots = [KEY];
  try {
    if (localStorage.getItem('storeys-now') === 'scene') slots.unshift(SCENE_KEY);
  } catch {}
  for (const k of slots) {
    if (ok) break;
    let raw = null;
    try {
      raw = localStorage.getItem(k);
      const o = JSON.parse(raw);
      if (o) {
        load(o);
        ok = true;
      }
    } catch {
      try {
        if (raw) localStorage.setItem(k + '-broken', raw); // never lose a tower to a bad read
      } catch {}
    }
  }
  if (!ok) starter();
  speeds();
  tools();
  home();
  setTool(null);
  const ro = new ResizeObserver(size);
  ro.observe(cv);
  if (!ok)
    menu('goals'); // first visit
  else if (S.fresh)
    card(
      'Emergencies are coming',
      `From day ${S.nextAlarm + 1}, fires, burst pipes and power cuts can strike your tower. Fires spread and destroy rooms. Build a security room, and its guards will run to the trouble by lift or stairs.`,
      [['I will get ready', 'You have a few quiet days. The Menu also has scenarios to try.']],
    );
  else if (S.news)
    card(
      'New in your tower',
      `Hotel suites are here, and important guests will ask for them. From day ${S.wasteFrom + 1}, rooms also produce rubbish: build a waste room below the lobby and run a lift down to it. Porters empty the bins at night and a truck pays for the load each morning.`,
      [['Let me see', 'You have three quiet days to prepare.']],
    );
  if (ok && S.early)
    card(
      'The city is changing',
      `From day ${S.grace + 1}, the city only wants so many offices, homes and hotel rooms, with booms and slumps that show a week ahead. There are also five new kinds of room, from studio flats to head offices.`,
      [
        ['Show me demand', 'See where each market is heading.', () => menu('market')],
        ['Carry on', 'You have a week to balance your tower.'],
      ],
    );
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
