'use strict';
/* Waste rounds, the city inspector and VIP guests. Everything that retries does so a fixed number of times. */

const PORTER = '#3f6b45',
  INSPECTOR = '#20262b',
  VIP = '#ffcf3f';

/* ---------- waste: rooms fill up, porters empty them at night, a truck buys what they brought down ---------- */
const JUNK = {
    cafe: 60,
    rest: 80,
    shop: 45,
    cinema: 50,
    obs: 40,
    hotel: 22,
    suite: 30,
    pent: 40,
    office: 18,
    apt: 25,
    studio: 13,
    family: 32,
    cowork: 24,
    hq: 36,
    gym: 30,
  }, // per day
  FULL = 100, // a room this full smells
  WORTH = 30, // porters leave less than this for another night
  CART = 240,
  BINS = 2000, // what one waste room holds until the truck comes
  PORTERS = 4,
  PAYS = 6;
const wasteOn = () => S.star >= 3 && dayN() >= S.wasteFrom;
let smelly = 0;
function sniff() {
  const bad = [...items.values()].filter((r) => (r.junk || 0) >= FULL);
  smelly = bad.length;
  for (const r of items.values()) {
    let n = 0;
    if (bad.length && (D[r.t].n0 || D[r.t].vis))
      for (const o of bad)
        if (o.f === r.f && o.x < r.x + r.w + 8 && o.x + o.w + 8 > r.x) n += o === r ? 14 : 8;
    r.smell = Math.min(n, 30);
  }
}
function fillBins() {
  if (!wasteOn()) return;
  for (const r of items.values()) {
    const j = JUNK[r.t];
    if (j && (!D[r.t].n0 || r.n)) r.junk = Math.min(200, (r.junk || 0) + (j / 24) * rnd(0.6, 1.4));
  }
  sniff();
}
function rounds() {
  const h = hour();
  if (!wasteOn() || (h > 5.4 && h < 21)) return;
  for (const l of list('waste')) {
    l.busy ||= 0;
    l.held ||= 0;
    for (let tries = l.busy; tries < PORTERS && l.held < BINS; tries++) {
      const due = [...items.values()]
        .filter((r) => (r.junk || 0) >= WORTH && !r.claim)
        .sort((a, b) => b.junk - a.junk);
      const first = due.slice(0, 12).find((r) => route(l.f, l.x + 1, r.f, r.x + 1, true));
      if (!first) break;
      /* one floor per round: the fullest room, then its neighbours until the cart is full */
      const stops = [];
      let sum = 0;
      for (const r of due
        .filter((r) => r.f === first.f)
        .sort((a, b) => Math.abs(a.x - first.x) - Math.abs(b.x - first.x))) {
        if (stops.length && sum + r.junk > CART) break;
        sum += r.junk;
        stops.push(r);
        r.claim = 1;
      }
      l.busy++;
      porter(l, l.f, mid(l), stops, 0);
    }
  }
}
function porter(l, f, x, stops, load) {
  const next = stops.shift(),
    to = next && live(next) ? next : null;
  if (next && !to) return void at(S.T + 1, () => porter(l, f, x, stops, load));
  const end = () => {
    for (const r of stops) r.claim = 0;
    if (to) to.claim = 0;
    l.busy = Math.max(0, l.busy - 1);
    l.held = Math.min(BINS, (l.held || 0) + load);
  };
  const goal = to || l;
  if (!live(goal)) return end();
  const tx = mid(goal);
  trip(
    f,
    x,
    goal.f,
    tx,
    null,
    (ok) => {
      if (!ok || !to) return end();
      at(S.T + 4, () => {
        if (live(to)) {
          load += to.junk || 0;
          to.junk = 0;
          to.claim = 0;
          sniff();
        }
        porter(l, goal.f, tx, stops, load);
      });
    },
    PORTER,
    2,
  );
}
function truck() {
  let n = 0;
  for (const l of list('waste')) {
    n += l.held || 0;
    l.last = Math.round(l.held || 0);
    l.held = 0;
  }
  S.took = Math.round(n);
  if (n) book('Recycling', Math.round(n * PAYS));
}

/* ---------- a guided visit: walks a list of rooms and remembers what it was like ---------- */
let tour = null;
function startTour(t) {
  tour = {
    i: 0,
    f: 0,
    x: R() < 0.5 ? -9 : W + 9,
    waits: [],
    clean: [],
    quiet: [],
    seen: new Set(),
    follow: false,
    ...t,
  };
  leg(tour);
}
function leg(t) {
  if (t !== tour) return;
  if (t.i >= t.stops.length) return t.end(t);
  const s = t.stops[t.i++];
  if (!s || !live(s)) return void at(S.T + 1, () => leg(t));
  let a = null;
  const tx = mid(s);
  a = trip(
    t.f,
    t.x,
    s.f,
    tx,
    null,
    (ok) => {
      if (t !== tour) return;
      t.waits.push(ok && a ? a.wait : 60);
      if (ok) {
        t.f = s.f;
        t.x = tx;
        t.clean.push(
          clamp(
            100 - (s.smell || 0) * 3 - ((s.junk || 0) > 60 ? 20 : 0) - (s.dirty && hour() > 14 ? 30 : 0),
            0,
            100,
          ),
        );
        if (D[s.t].n0) t.quiet.push(clamp(100 - noise(s) * 2.5, 0, 100));
        if (isOpen(s)) t.seen.add(s.t);
        t.arrive?.(s, t);
      }
      at(S.T + 14, () => leg(t));
    },
    t.col,
  );
  if (a) {
    a.tour = t;
    a.nm = t.name;
    if (t.follow) {
      who = a;
      follow = true;
    }
  }
}
const mean = (l, none = 100) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : none);
const liftMark = (t) => mean(t.waits.map((w) => clamp(104 - w * 2, 0, 100)));

/* ---------- the inspector: four marks, needed for the fourth star ---------- */
const PASS = 65,
  FLOOR = 35;
function announce() {
  if (S.star === 3 && !S.passed && !S.visit && !S.marks) {
    S.visit = dayN() + 2;
    card(
      'The city inspector is coming',
      `She arrives on day ${S.visit + 1} at 10:00 and you need her approval for four stars. She will walk through five rooms and mark you on lift waits, noise, cleanliness and food. You need an average of ${PASS}, with nothing below ${FLOOR}. If it goes badly, you can invite her back.`,
      [['Understood', 'Objectives shows when she is due.']],
    );
  }
}
function invite() {
  if (S.visit || S.passed) return;
  S.visit = dayN() + 1;
  toast(`The inspector will come on day ${S.visit + 1} at 10:00.`);
}
function inspection() {
  const homesIn = homes()
      .filter((r) => r.n && !D[r.t].stay)
      .sort((a, b) => b.f - a.f),
    food = [...items.values()].filter((r) => D[r.t].food),
    other = [...items.values()].filter((r) => D[r.t].stay || r.t === 'shop' || r.t === 'cinema');
  const eat = food.filter(reach).sort((a, b) => (b.t === 'rest') - (a.t === 'rest'))[0] || food[0];
  startTour({
    kind: 'inspector',
    name: 'Inspector Thibault',
    col: INSPECTOR,
    stops: [homesIn[0], pick(homesIn), eat, pick(other.length ? other : homesIn), pick(homesIn)].filter(
      Boolean,
    ),
    end: verdict,
  });
  card('The inspector is here', 'She is walking in now and will take a few hours.', [
    ['Follow her', 'The camera goes where she goes.', () => trail()],
    ['Carry on', 'Her report comes when she is done.'],
  ]);
}
function trail() {
  if (!tour) return;
  tour.follow = true;
  const a = agents.find((a) => a.tour === tour && !a.dead);
  if (a) {
    who = a;
    follow = true;
    sel = 0;
  }
}
const MARKS = ['Lifts', 'Quiet', 'Cleanliness', 'Food'];
/* a second button that leads to the trouble, when there is somewhere to go */
const showOpt = (l, name) =>
    l.length
      ? [
          [
            'Show me',
            l.length > 1 ? `${l.length} places to look at.` : 'Go to the spot.',
            () => goTo(l, name),
          ],
        ]
      : [],
  slowLifts = () =>
    badLifts().length
      ? badLifts().map((l) => l.r)
      : lifts()
          .sort((a, b) => b.waits - a.waits)
          .slice(0, 1),
  foul = () =>
    [...items.values()].filter((r) => r.junk > 60 || r.dirty).sort((a, b) => (b.junk || 0) - (a.junk || 0));
function verdict(t) {
  tour = null;
  S.visit = 0;
  const ate = t.seen.has('cafe') || t.seen.has('rest'),
    m = [liftMark(t), mean(t.quiet), mean(t.clean), ate ? (t.seen.has('rest') ? 95 : 75) : 10].map(
      Math.round,
    ),
    avg = Math.round(mean(m)),
    ok = avg >= PASS && Math.min(...m) >= FLOOR;
  S.marks = m;
  if (ok) S.passed = 1;
  const low = m.indexOf(Math.min(...m)),
    fix = [
      'Add lift cars or another shaft, or set idle cars to spread out at midday.',
      'Move cafés, shops and restaurants 3 cells away from homes.',
      'Build another waste room, or run more service lift cars at night.',
      'Make sure a café or restaurant is open and can be reached.',
    ][low];
  card(
    ok ? `Passed, with ${avg} out of 100` : `Not this time: ${avg} out of 100`,
    `${MARKS.map((n, i) => `<span class="mark"><b>${n}</b><span class="prog"><i style="width:${m[i]}%"></i></span>${m[i]}</span>`).join('')}${ok ? 'She has signed the certificate for four stars.' : `Weakest: ${MARKS[low].toLowerCase()}. ${fix} When you are ready, invite her back from Objectives.`}`,
    [
      [
        ok ? 'Wonderful' : 'Back to work',
        ok
          ? 'Now for the other requirements.'
          : `You need an average of ${PASS}, with nothing below ${FLOOR}.`,
      ],
      ...(ok
        ? []
        : showOpt([slowLifts, () => tenants((r) => noise(r)), foul, () => lobbySpot()][low](), MARKS[low])),
    ],
  );
  sound(ok ? 'star' : 'nope');
}

/* ---------- VIPs: they want a suite, a couple of things to do, and no fuss ---------- */
const VIPS = [
  {
    id: 'cellist',
    n: 'Ilse Varga',
    d: 'A cellist resting between concerts',
    tier: 2,
    want: ['rest', 'garden'],
    pay: 60000,
  },
  {
    id: 'director',
    n: 'Bruno Castell',
    d: 'A film director scouting for a story',
    tier: 2,
    want: ['cinema', 'rest'],
    pay: 70000,
  },
  {
    id: 'designer',
    n: 'Noor Adeyemi',
    d: 'A furniture designer with sharp eyes',
    tier: 2,
    want: ['shop', 'rest'],
    pay: 60000,
  },
  {
    id: 'mayor',
    n: 'Mayor Pell',
    d: 'The mayor of a rival city, here to compare',
    tier: 3,
    want: ['rest', 'garden'],
    pay: 150000,
  },
  {
    id: 'captain',
    n: 'Odette Lanoue',
    d: 'She made her fortune in shipping and misses the view',
    tier: 3,
    want: ['obs', 'rest'],
    pay: 180000,
  },
];
const vipNow = () => VIPS.find((v) => v.id === S.vip?.id);
const nice = (t) => D[t].n.toLowerCase();
function vipNews() {
  if (S.star < 3 || S.vip || dayN() < S.nextVip) return;
  const top = Math.max(
    0,
    ...stays()
      .filter(reach)
      .map((r) => D[r.t].stay),
  );
  if (top < 2) return;
  const v = pick(VIPS.filter((v) => v.tier <= top && v.id !== S.lastVip));
  if (!v) return;
  S.vip = { id: v.id, day: dayN() + 1 };
  S.lastVip = v.id;
  card(
    `${v.n} is coming tomorrow`,
    `${v.d}. Arrives at 16:00 and wants ${v.tier === 3 ? 'a sky suite' : 'a hotel suite'}, then ${v.want.map((w) => (w === 'garden' ? 'a winter garden' : w === 'obs' ? 'the observatory' : 'a ' + nice(w))).join(' and ')}. A delighted guest pays ${money(v.pay)} and brings 40% more visitors for three days. A poor stay costs you visitors.`,
    [['Get ready', 'A clean suite will be held automatically if you have one.']],
  );
}
function vipHour(h) {
  const v = vipNow();
  if (!v || S.vip.day !== dayN() || tour) return;
  if (h < 12 || h > 18) return;
  let r = stays().find((r) => r.hold);
  r ||= stays()
    .filter((r) => D[r.t].stay >= v.tier && !r.n && !r.dirty && reach(r))
    .sort((a, b) => eff(b) - eff(a))[0];
  if (r) r.hold = 1;
  if (h < 16) return;
  if (!r) {
    if (h < 18) return; // two more hours for the cleaners
    S.vip = null;
    S.nextVip = dayN() + 4;
    lasting('vis', 0.85, 2);
    sound('nope');
    const kind = v.tier === 3 ? 'sky suite' : 'suite';
    return card(
      `${v.n} could not stay`,
      `“I waited two hours in the lobby for a room.” There was no clean, empty ${kind}, so the visit is off. Visitors are down 15% for two days. Next time, have a ${kind} free by 16:00 and enough housekeeping to clean it.`,
      [['Noted', 'Another guest may come in a few days.']],
    );
  }
  const wants = v.want.map(
    (w) =>
      list(w)
        .filter(reach)
        .sort((a, b) => eff(b) - eff(a))[0],
  );
  startTour({
    kind: 'vip',
    name: v.n,
    col: VIP,
    v,
    suite: r,
    stops: [r, ...wants.filter(Boolean), r],
    arrive(s, t) {
      if (s !== r) return void (r.in = 0);
      if (!t.settled) {
        t.settled = 1;
        r.hold = 0;
        r.n = 1;
        S.nights++;
        book('Hotel nights', feeOf(r));
        earn(r, feeOf(r));
      }
      r.in = 1;
    },
    end: vipVerdict,
  });
  card(`${v.n} has arrived`, 'Bags at the door, looking around the lobby.', [
    ['Follow', 'See the stay through their eyes.', () => trail()],
    ['Carry on', 'You will hear how it went.'],
  ]);
}
/* a guest's own words about the best and the worst of the stay */
const SAID = {
  lift: [
    'I never waited for a lift.',
    'The lifts were fine, mostly.',
    'I have grown old waiting for your lifts.',
  ],
  room: ['I slept like a stone.', 'The suite was pleasant enough.', 'The suite was a disappointment.'],
  fun: ['Everything I came for was here.', 'I did not get to see it all.', 'There was nothing here for me.'],
};
const said = (k, n) => SAID[k][n >= 80 ? 0 : n >= 50 ? 1 : 2];
function vipVerdict(t) {
  const { v, suite } = t;
  tour = null;
  S.vip = null;
  S.nextVip = dayN() + 4 + ((R() * 3) | 0);
  if (live(suite)) suite.hold = 0;
  const got = v.want.filter((w) => t.seen.has(w)),
    miss = v.want.filter((w) => !got.includes(w)),
    m = {
      lift: Math.round(liftMark(t) * 0.6 + clamp(110 - avgWait() * 2, 0, 100) * 0.4), // they hear the grumbling too
      room: Math.round(live(suite) && t.settled ? eff(suite) : 0),
      fun: Math.round((got.length / v.want.length) * 100),
    },
    score = Math.round((m.lift + m.room + m.fun) / 3),
    need = rules().vip,
    poor = Math.min(m.lift, m.room, m.fun) < rules().worst,
    how = score >= need && !poor ? 2 : score >= 45 ? 1 : 0,
    pay = [0, Math.round(v.pay * 0.3), v.pay][how],
    order = Object.keys(m).sort((a, b) => m[b] - m[a]),
    low = order[2],
    slow = Math.round(Math.max(0, ...t.waits)),
    fix = {
      lift: `Their longest wait was ${slow} minutes, and yesterday everyone else averaged ${Math.round(avgWait())}. Add lift cars, or another shaft near the suites.`,
      room:
        (live(suite) && why(suite)[0]) ||
        'The suite could be happier: a winter garden within two floors helps.',
      fun: miss
        .map((w) =>
          list(w).some(reach)
            ? `The ${nice(w)} was closed or too far to reach in time.`
            : `There was no ${nice(w)} to visit.`,
        )
        .join(' '),
    }[low];
  S.bestVip = Math.max(S.bestVip, score);
  if (pay) book('One-offs', pay);
  if (how === 2) {
    S.vips++;
    lasting('vis', 1.4, 3);
  } else if (!how) lasting('vis', 0.75, 2);
  sound(how === 2 ? 'star' : how ? 'till' : 'nope');
  const bar = (n, k) =>
    `<span class="mark"><b>${n}</b><span class="prog"><i style="width:${m[k]}%"></i></span>${m[k]}</span>`;
  card(
    [`${v.n} will not be back`, `${v.n} had a decent stay`, `${v.n} loved it`][how],
    `“${said(order[0], m[order[0]])}${m[low] < 80 ? ' ' + said(low, m[low]) : ''}”${bar('Lifts', 'lift')}${bar('Suite', 'room')}${bar('Things to do', 'fun')}<b>${score} out of 100.</b> ${
      [
        'Word gets around: visitors are down 25% for two days.',
        `A tip of ${money(pay)}, but delighting a VIP takes ${need}${rules().worst ? `, with nothing below ${rules().worst}` : ''}.`,
        `${money(pay)} for you, and 40% more visitors for three days.`,
      ][how]
    }${m[low] < 80 ? ` ${fix}` : ''}`,
    [
      [
        how === 2 ? 'Wonderful' : 'Back to work',
        `${S.vips} delighted VIP${S.vips === 1 ? '' : 's'} so far${S.star === 4 ? `; five stars needs ${STAR[5].vips}` : S.star === 5 && !S.landmark ? `; a landmark needs ${LANDMARK.vips}` : ''}.`,
      ],
      ...(m[low] < 80 && low !== 'fun'
        ? showOpt(low === 'lift' ? slowLifts() : live(suite) ? [suite] : [], 'Slow lifts')
        : []),
    ],
  );
}
/* once an hour; a visit that drags on past 23:00 ends with whatever was seen */
function guestHour(h) {
  fillBins();
  if (h === 6) truck();
  announce();
  if (h === 9) vipNews();
  if (S.visit && dayN() > S.visit && !tour) S.visit = dayN() + 1;
  if (h === 10 && S.visit === dayN() && S.visit && !tour) inspection();
  vipHour(h);
  if (h === 23 && tour) tour.end(tour);
}
