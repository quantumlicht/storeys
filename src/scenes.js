'use strict';
/* Scenarios: short games with a twist, a goal and medals. They live in a save slot of their own, so the player's
   tower waits untouched. S.scene = { id, done, out }: done once won, out once lost; the player may keep playing.
   lot: first and last cell that can be built on. ban: kinds that cannot be built. fixed: the rating never changes.
   alarms: days between emergencies; only: which kinds; heat: how fast they grow.
   goals: [name, now, needed, text]. All must hold at once; with `last`, they are judged on the final day.
   score: lower is better, and medals are the most it may be for gold, silver and bronze. */
const SCENE_KEY = 'storeys-scene';
const goalNum = (n, a, b, f = (v) => Math.floor(v).toLocaleString('en-US')) => [
  n,
  a,
  b,
  `${f(a)} of ${f(b)}`,
];
const put1 = (t, f, x, o = {}) => {
  for (let g = o.lo ?? f; g <= (o.hi ?? f); g++)
    for (let i = x; i < x + D[t].w; i++) built[row(g)][i] ||= g === 0 ? 2 : 1;
  const r = mk(t, f, x, o);
  if (D[t].n0 && !D[t].stay) r.n = D[t].n0;
  r.born = -1;
  return r;
};
const floorAcross = (f, a, b, v = 1) => {
  for (let x = a; x <= b; x++) built[row(f)][x] = v;
};
const SCENES = [
  {
    id: 'sliver',
    n: 'The sliver',
    d: 'Your lot is only 24 cells wide, squeezed between two neighbours. There is one way to go: up.',
    tip: 'Every shaft hides rooms you could sell better, so make each one count. Rooms can stand behind lifts.',
    days: 45,
    lot: [33, 56],
    medals: [28, 36, 45],
    score: () => dayN() + 1,
    unit: 'days',
    setup() {
      S.cash = 500000;
      floorAcross(0, 33, 56, 2);
    },
    goals: () => [goalNum('People', pop(), 400), goalNum('Approval', appr(), 65, (v) => Math.floor(v) + '%')],
  },
  {
    id: 'brink',
    n: 'On the brink',
    d: 'You have inherited a tower that is $900,000 in debt, half empty, and losing more every day. You cannot build a thing until you are out of the red.',
    tip: 'Someone ran this place very badly. Look at the lift timetables, the prices, and what each business earns.',
    days: 24,
    fixed: 1,
    medals: [6, 10, 24],
    score: () => dayN() + 1,
    unit: 'days',
    setup() {
      S.star = 2;
      S.cash = -900000;
      S.rep = 18;
      S.nextAsk = S.nextDeal = S.nextVip = S.nextAlarm = S.wasteFrom = 1e6;
      floorAcross(0, 15, 74, 2);
      for (let f = 1; f <= 9; f++) floorAcross(f, 15, 74);
      for (let f = 1; f <= 9; f++)
        for (let x = 15; x + 6 <= 75; x += 6) {
          if (f === 5) {
            if (x < 55) put1('cafe', f, x);
            continue;
          }
          const r = put1(f === 4 || f === 6 ? 'apt' : 'office', f, x);
          r.price = 2;
          r.mood = 45;
          if ((x / 3 + f) % 3) r.n = 0; // two in three have already left
        }
      for (const x of [15, 25, 60]) put1('rest', 0, x);
      for (const [x, n] of [
        [30, 5],
        [54, 5],
      ]) {
        const l = put1('lift', 0, x, { lo: 0, hi: 9 });
        setCars(l, n);
        l.sch = PLANS.always().map(() => [1, 1]); // one car running, day and night
      }
      setCars(put1('service', 0, 72, { lo: 0, hi: 9 }), 8);
    },
    goals: () => [
      goalNum('Cash', S.cash, 750000, money),
      goalNum('Approval', appr(), 75, (v) => Math.floor(v) + '%'),
    ],
  },
  {
    id: 'grand',
    n: 'Grand hotel',
    d: 'The city wants a hotel here and nothing else. No offices, no apartments: you live on guests alone.',
    tip: 'Rooms only earn once they are clean, so housekeeping sets your pace. VIPs want a restaurant and a winter garden, a cinema or a shop.',
    days: 40,
    fixed: 1,
    ban: ['office', 'apt'],
    medals: [16, 24, 40],
    score: () => dayN() + 1,
    unit: 'days',
    setup() {
      S.star = 3;
      S.passed = 1;
      S.cash = 1200000;
      S.nextAsk = S.nextDeal = S.nextAlarm = 1e6;
      S.wasteFrom = 8;
      S.nextVip = 6;
      floorAcross(0, 25, 64, 2);
    },
    goals: () => [
      goalNum('Stays in one day', Math.max(S.nights, S.wasNights), 70),
      goalNum('Delighted VIPs', S.vips, 1),
      goalNum('Approval', appr(), 65, (v) => Math.floor(v) + '%'),
    ],
  },
  {
    id: 'heat',
    n: 'Heatwave',
    d: 'Three weeks without rain, a 24-storey tower with tired lifts, and nobody on duty. Fires start every day, in more places at once as it goes on.',
    tip: 'You start with no security room at all. Drills show how fast your guards get to the top.',
    days: 14,
    last: 1,
    fixed: 1,
    alarms: [1, 1],
    only: ['fire'],
    heat: 1.4,
    dry: 1, // no rain or snow
    seats: () => 1 + Math.floor(dayN() / 3), // fires that start together
    medals: [2, 6, 12],
    score: () => S.burnt,
    unit: 'rooms lost',
    most: 12, // more than this and it is over
    setup() {
      S.star = 3;
      S.passed = 1;
      S.cash = 300000;
      S.nextAsk = S.nextDeal = S.nextVip = S.wasteFrom = 1e6;
      S.nextAlarm = 1;
      floorAcross(0, 18, 71, 2);
      for (let f = 1; f <= 24; f++) {
        floorAcross(f, 18, 71);
        for (let x = 18; x + 6 <= 72; x += 6)
          f % 7 === 4 ? x < 60 && put1('cafe', f, x) : put1(f > 14 ? 'apt' : 'office', f, x);
      }
      for (const x of [22, 34, 46, 58])
        setCars(put1('lift', x < 40 ? 0 : 3, x, { lo: x < 40 ? 0 : 3, hi: x < 40 ? 22 : 24 }), 3);
    },
    goals: () => [
      goalNum('Days', Math.min(dayN(), 14), 14),
      ['Rooms lost', S.burnt, 12, `${S.burnt}, at most 12`],
      goalNum('People', pop(), 700),
    ],
  },
];
const NEWER = ['studio', 'cowork', 'family', 'hq', 'gym', 'escalator']; // came after the scenarios, whose medals were set without them
const scene = () => (S?.scene ? SCENES.find((s) => s.id === S.scene.id) : null),
  banned = (t) => !!scene() && (NEWER.includes(t) || !!scene().ban?.includes(t)),
  sceneLeft = () => Math.max(0, scene().days - dayN());
function loadScene(o) {
  const c = SCENES.find((s) => s.id === o?.id);
  return c ? { id: c.id, done: o.done ? 1 : 0, out: o.out ? 1 : 0 } : null;
}

/* ---------- medals ---------- */
const MEDALS = ['Gold', 'Silver', 'Bronze'];
let best = {};
try {
  const o = JSON.parse(localStorage.getItem('storeys-medals'));
  for (const s of SCENES) if (Number.isFinite(o?.[s.id])) best[s.id] = o[s.id];
} catch {}
const medalOf = (c, v) => c.medals.findIndex((m) => v <= m);
const scoreSays = (c, v) =>
  c.unit === 'days' ? `${v} ${v === 1 ? 'day' : 'days'}` : `${v} ${v === 1 ? 'room' : 'rooms'} lost`;

/* ---------- going in and out ---------- */
function enterScene(id) {
  save();
  const c = SCENES.find((s) => s.id === id);
  blank();
  S.lvl = 1; // medals mean the same for everyone
  S.scene = { id, done: 0, out: 0 };
  c.setup();
  S.wx = dayWx = 'clear';
  dirty = stale = true;
  graph();
  for (const r of items.values()) sched(r, 0);
  if (c.id === 'brink') for (const r of homes()) if (r.t === 'apt') r.in = r.n;
  offerUp = false;
  palette();
  save();
  home();
}
function leaveScene() {
  save();
  let ok = false;
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o) {
      load(o);
      ok = true;
    }
  } catch {}
  if (!ok) {
    S.scene = null;
    blank();
    graph();
    palette();
  }
  save();
  home();
}

/* ---------- judging, every hour ---------- */
const sceneMet = (c) =>
  c.goals().every(([n, a, b]) => (n === 'Rooms lost' ? a <= b : n === 'Days' ? dayN() >= c.days : a >= b));
function sceneHour() {
  const c = scene();
  if (!c || S.scene.done || S.scene.out) return;
  if (c.most !== undefined && c.score() > c.most) return endScene(c, false);
  if (S.alarm && c.last) return dayN() > c.days + 1 ? endScene(c, false) : undefined; // see the last fire out first
  if (c.last ? dayN() >= c.days : sceneMet(c)) return endScene(c, sceneMet(c));
  if (dayN() >= c.days) endScene(c, false);
}
function endScene(c, won) {
  const v = c.score(),
    m = won ? medalOf(c, v) : -1,
    old = best[c.id];
  S.scene[won ? 'done' : 'out'] = 1;
  if (won && !(old <= v)) {
    best[c.id] = v;
    try {
      localStorage.setItem('storeys-medals', JSON.stringify(best));
    } catch {}
  }
  save();
  sound(won ? 'star' : 'nope');
  const next =
    m > 0
      ? ` ${MEDALS[m - 1]} takes ${c.unit === 'days' ? `${c.medals[m - 1]} days or fewer` : `${c.medals[m - 1]} rooms or fewer`}.`
      : '';
  card(
    won ? `${c.n}: ${MEDALS[m] || 'Done'}` : `${c.n}: not this time`,
    won
      ? `You did it, with ${scoreSays(c, v)}.${old !== undefined ? (old <= v ? ` Your best is still ${scoreSays(c, old)}.` : ` That beats your old best of ${scoreSays(c, old)}.`) : ''}${next}`
      : `${c.most !== undefined && v > c.most ? `You lost more than ${c.most} rooms.` : `Time is up after ${c.days} days.`} ${c
          .goals()
          .filter(([n, a, b]) => (n === 'Rooms lost' ? a > b : a < b))
          .map(([n, , , t]) => `${n}: ${t}.`)
          .join(' ')}`,
    [
      ['Try again', 'Start this scenario over.', () => (enterScene(c.id), menu('goals'))],
      ['Back to my tower', 'It is just as you left it.', () => leaveScene()],
      ['Keep looking around', 'The scenario carries on without a score.'],
    ],
  );
}

/* ---------- what the player reads ---------- */
const medalLine = (c) =>
  c.medals
    .map((m, i) => `${MEDALS[i]} ${c.unit === 'days' ? `${m} days` : m === 0 ? 'none lost' : `${m} lost`}`)
    .join(', ');
function sceneBody() {
  const c = scene();
  if (!c) return '';
  const o = S.scene;
  return `<h3>${c.n}</h3><p>${c.d}</p><p><b>Tip:</b> ${c.tip}</p><ol class="road"><li class="now"><b>${o.done ? 'Done' : o.out ? 'Time is up' : c.last ? `Hold out for ${c.days} days` : `Reach this within ${c.days} days`}</b><ul>${c
    .goals()
    .map(([n, a, b, t]) => {
      const ok = n === 'Rooms lost' ? a <= b : a >= b;
      return `<li><span>${ok ? '✓ ' : ''}${n}</span><span>${t}</span><div class="prog"><i style="width:${clamp((a / b) * 100, 0, 100)}%"></i></div></li>`;
    })
    .join('')}</ul><small>${medalLine(c)}</small></li></ol>`;
}
function sceneList() {
  return `<p>Short games with a twist, played on Standard difficulty. Your own tower is saved and waits for you.</p><ul class="miles">${SCENES.map(
    (c) => {
      const v = best[c.id],
        m = v === undefined ? -1 : medalOf(c, v);
      return `<li><b>${c.n}</b><span>${m < 0 ? 'Not won yet' : `${MEDALS[m]}, ${scoreSays(c, v)}`}</span><small>${c.d} ${medalLine(c)}.</small><div class="row"><button data-scene="${c.id}">${S.scene?.id === c.id ? 'Start over' : 'Play'}</button></div></li>`;
    },
  ).join(
    '',
  )}</ul>${S.scene ? '<div class="row"><button data-k="leave">Back to my tower</button></div>' : ''}`;
}
