'use strict';
/* Things that happen to the tower: timed effects, decisions, milestones, and the people you can click on. */

/* ---------- timed effects: S.mods = [{ k, m, until, n }] multiply visitors, rent or lift speed ---------- */
const MODS = { vis: 'Visitors', rent: 'Office rent', speed: 'Lift speed' };
const mod = (k) => S.mods.reduce((a, m) => (m.k === k && S.T < m.until ? a * m.m : a), 1);
const lasting = (k, m, days) => S.mods.push({ k, m, until: (dayN() + 1 + days) * 1440 });
const cheer = (n, test = () => true) => {
  for (const r of homes()) if (r.n && test(r)) r.mood = clamp(r.mood + n, 0, 100);
};
const cars = () => [...items.values()].reduce((a, r) => a + (r.cars?.length || 0), 0);
function breakdown(mins) {
  const l = list('lift').filter((r) => r.cars.length);
  if (!l.length) return;
  const r = pick(l);
  r.cars[0].off = mins;
  return r;
}

/* ---------- decisions. Each option says what it does; run(cost) applies it ---------- */
const ASKS = [
  {
    id: 'busker',
    n: 'A busker at the front door',
    d: 'She plays the accordion, loudly and rather well.',
    a: [
      'Let her play',
      'Visitors up 20% for three days. Residents lose 6 happiness.',
      () => 0,
      () => (lasting('vis', 1.2, 3), cheer(-6, isHome)),
    ],
    b: ['Move her on', 'Nothing changes.'],
  },
  {
    id: 'party',
    n: 'Tenants want a party',
    d: 'Paper lanterns, a borrowed grill and one very long table.',
    a: ['Pay for it', 'Everyone gains 6 happiness.', () => 3000 + pop() * 60, () => cheer(6)],
    b: ['Not this year', 'Everyone loses 2 happiness.', () => 0, () => cheer(-2)],
  },
  {
    id: 'market',
    n: 'A market in your lobby',
    d: 'Local stallholders want to set up at street level for two days.',
    a: [
      'Host it',
      'Visitors up 50% for two days. Tenants lose 5 happiness to the bustle.',
      () => 0,
      () => (lasting('vis', 1.5, 2), cheer(-5)),
    ],
    b: ['Not this time', 'Nothing changes.'],
  },
  {
    id: 'service',
    n: 'Lift service is due',
    d: 'The engineer can tune every car tonight.',
    when: () => cars() > 2,
    a: [
      'Book the service',
      'All lifts run 20% faster for a week.',
      () => cars() * 6000,
      () => lasting('speed', 1.2, 7),
    ],
    b: [
      'Put it off',
      'Even odds that a car breaks down today.',
      () => 0,
      () => {
        const r = R() < 0.5 && breakdown(420);
        if (r) toast('A lift car has broken down. It will be back this evening.', 6000, [r]);
      },
    ],
  },
  {
    id: 'rent',
    n: 'Office tenants want a discount',
    d: 'Several firms say the rent is steep and are looking elsewhere.',
    when: () => homes().filter((r) => r.n && isWork(r)).length > 7,
    a: [
      'Agree',
      'Office rent down 15% for five days. Office staff gain 12 happiness.',
      () => 0,
      () => (lasting('rent', 0.85, 5), cheer(12, isWork)),
    ],
    b: ['Refuse', 'Office staff lose 8 happiness.', () => 0, () => cheer(-8, isWork)],
  },
  {
    id: 'mast',
    n: 'A radio mast on the roof',
    d: 'A station will pay for a temporary mast. Installing it is noisy work.',
    when: () => S.star > 1,
    a: [
      'Take the money',
      'You are paid at once. Everyone loses 7 happiness.',
      () => -45000 * S.star,
      () => cheer(-7),
    ],
    b: ['Decline', 'Nothing changes.'],
  },
  {
    id: 'paint',
    n: 'The corridors look tired',
    d: 'A decorating crew has a free week.',
    when: () => appr() < 88,
    a: ['Redecorate', 'Everyone gains 9 happiness.', () => pop() * 160, () => cheer(9)],
    b: ['Leave it', 'Nothing changes.'],
  },
  {
    id: 'critic',
    n: 'A food critic is in town',
    d: 'She only writes about places she is invited to.',
    when: () => list('rest').length > 0,
    a: [
      'Invite her',
      'A good review brings 60% more visitors for four days. A bad one costs you 25% for three. The happier your restaurants, the better the odds.',
      () => 0,
      () => {
        const l = list('rest'),
          good = R() * 100 < l.reduce((a, r) => a + eff(r), 0) / l.length;
        lasting('vis', good ? 1.6 : 0.75, good ? 4 : 3);
        toast(
          good
            ? 'A glowing review. Expect crowds from tomorrow.'
            : 'A poor review. Visitors will be fewer for three days.',
          5000,
        );
      },
    ],
    b: ['Keep quiet', 'Nothing changes.'],
  },
];
function maybeAsk() {
  if (S.ask || dayN() < S.nextAsk || pop() < 40) return;
  const l = ASKS.filter((q) => q.id !== S.asked && (!q.when || q.when()) && q.a[2]() <= Math.max(0, S.cash));
  if (!l.length) return;
  const q = pick(l);
  S.ask = q.id;
  S.asked = q.id;
  S.cost = Math.round(q.a[2]() / 100) * 100; // the price is fixed when the offer is made
  openAsk(q);
}
function answer(yes) {
  const q = ASKS.find((q) => q.id === S.ask);
  if (!q) return;
  if (yes && S.cost > S.cash) return toast('You cannot afford that yet.');
  if (yes && S.cost) book('One-offs', -S.cost);
  (yes ? q.a : q.b)[3]?.();
  S.ask = null;
  S.nextAsk = dayN() + 4 + ((R() * 4) | 0);
}

/* ---------- milestones: v() gives [progress, goal] ---------- */
const topFloor = () => [...items.values()].reduce((a, r) => (D[r.t].shaft ? a : Math.max(a, r.f)), 0);
const avgWait = () => {
  const n = S.wl.reduce((a, h) => a + h[1], 0);
  return n ? S.wl.reduce((a, h) => a + h[0], 0) / n : 0;
};
const KINDS = () => Object.keys(D).filter((t) => D[t].w),
  missing = () => KINDS().filter((t) => !list(t).length);
const MILES = [
  { id: 'ten', n: 'Business address', d: 'Own 10 offices.', r: 30000, v: () => [list('office').length, 10] },
  { id: 'lunch', n: 'Lunch rush', d: 'Serve 150 customers in one day.', r: 40000, v: () => [S.served, 150] },
  {
    id: 'calm',
    n: 'No queues',
    d: 'With 200 people, keep a weekday’s average lift wait under 8 minutes.',
    r: 60000,
    v: () => [pop() >= 200 && (dayN() - 1) % 7 < 5 && avgWait() > 0 && avgWait() < 8 ? 1 : 0, 1],
  },
  {
    id: 'deep',
    n: 'Three floors down',
    d: 'Dig to basement 3.',
    r: 75000,
    v: () => [Math.max(0, ...[1, 2, 3].filter((f) => built[row(-f)].some((v) => v))), 3],
  },
  { id: 'deeper', n: 'Gold at the bottom', d: 'Dig to basement 15.', r: 300000, v: () => [-S.deep, 15] },
  { id: 'tall', n: 'Above the skyline', d: 'Open a room on floor 15.', r: 100000, v: () => [topFloor(), 15] },
  { id: 'nights', n: 'Full house', d: 'Host 20 hotel stays in one day.', r: 100000, v: () => [S.nights, 20] },
  {
    id: 'loved',
    n: 'Well loved',
    d: 'Reach 85% approval with 400 people.',
    r: 200000,
    v: () => [pop() >= 400 ? appr() : 0, 85],
  },
  {
    id: 'every',
    n: 'One of everything',
    d: 'Have every kind of room, lift and stairs at once.',
    r: 250000,
    v: () => [KINDS().length - missing().length, KINDS().length],
    left: () => {
      const l = missing(),
        now = l.filter((t) => D[t].s <= S.star).map((t) => D[t].n.toLowerCase()),
        later = l.filter((t) => D[t].s > S.star).map((t) => `${D[t].n.toLowerCase()} (${D[t].s} stars)`);
      return [
        now.length && `Still to build: ${now.join(', ')}.`,
        later.length && `Unlocks later: ${later.join(', ')}.`,
      ]
        .filter(Boolean)
        .join(' ');
    },
  },
  {
    id: 'tidy',
    n: 'Spotless',
    d: 'Sell 2,000 units of rubbish to the truck in one morning.',
    r: 150000,
    v: () => [S.took, 2000],
  },
  { id: 'vip', n: 'Guest of honour', d: 'Delight 3 VIP guests.', r: 300000, v: () => [S.vips, 3] },
  {
    id: 'sky',
    n: 'Room at the top',
    d: 'Have 4 sky suites occupied at once.',
    r: 400000,
    v: () => [list('pent').filter((r) => r.n).length, 4],
  },
  { id: 'high', n: 'Thirty floors up', d: 'Open a room on floor 30.', r: 400000, v: () => [topFloor(), 30] },
  {
    id: 'mill',
    n: 'Seven figures',
    d: 'Earn $1,000,000 profit in one day.',
    r: 500000,
    v: () => [Math.max(0, S.days.at(-1)?.[0] || 0), 1e6],
  },
  { id: 'city', n: 'A city in a tower', d: 'Reach 2,000 people.', r: 1000000, v: () => [pop(), 2000] },
  { id: 'peak', n: 'Forty floors up', d: 'Open a room on floor 40.', r: 750000, v: () => [topFloor(), 40] },
  {
    id: 'cloud',
    n: 'Above the clouds',
    d: 'Open a room on floor 70.',
    r: 2000000,
    v: () => [topFloor(), 70],
  },
  { id: 'town', n: 'A vertical town', d: 'Reach 5,000 people.', r: 3000000, v: () => [pop(), 5000] },
  { id: 'hundred', n: 'One hundred', d: 'Open a room on floor 100.', r: 5000000, v: () => [topFloor(), 100] },
  /* the hard ones: running a tower well, not just building it */
  {
    id: 'word',
    n: 'As good as your word',
    d: 'Keep 5 contracts with the city.',
    r: 250000,
    v: () => [S.deals, 5],
  },
  {
    id: 'quiet',
    n: 'Peace and quiet',
    d: 'Have 20 occupied apartments, with no noise in any of them.',
    r: 200000,
    v: () => {
      const l = list('apt').filter((r) => r.n);
      return [l.length < 20 ? l.length : 20 - Math.min(20, l.filter((r) => noise(r)).length), 20];
    },
  },
  {
    id: 'flow',
    n: 'Not a bottleneck in sight',
    d: 'With 1,000 people, have at least 10 busy storeys after a weekday, none with a 15-minute wait at its worst hour.',
    r: 600000,
    v: () => {
      const all = pop() < 1000 ? [] : floorChecks().filter((c) => S.floors[c.f].past.some((d) => !d[6])); // weekends are too easy
      return [all.length < 10 ? 0 : all.filter((c) => c.wait < SLOW).length, Math.max(10, all.length)];
    },
  },
  {
    id: 'rave',
    n: 'Nothing to complain about',
    d: 'Get 95 out of 100 from a VIP.',
    r: 300000,
    v: () => [S.bestVip, 95],
  },
  {
    id: 'packed',
    n: 'Not a room to spare',
    d: 'With 2,000 people, have every office and apartment let.',
    r: 750000,
    v: () => [pop() >= 2000 ? letRooms().filter((r) => r.n).length : 0, Math.max(1, letRooms().length)],
  },
  {
    id: 'feast',
    n: 'The whole city eats here',
    d: 'Serve 5,000 customers in one day.',
    r: 1000000,
    v: () => [S.served, 5000],
  },
  {
    id: 'grand',
    n: 'Grand hotel',
    d: 'Host 100 hotel stays in one day.',
    r: 800000,
    v: () => [S.nights, 100],
  },
  {
    id: 'name',
    n: 'A household name',
    d: 'Reach 85 for your name in the city, with 1,500 people.',
    r: 800000,
    v: () => [pop() >= 1500 ? Math.floor(S.rep) : 0, 85],
  },
  {
    id: 'rich',
    n: 'Money machine',
    d: 'Earn $5,000,000 profit in one day.',
    r: 2500000,
    v: () => [Math.max(0, S.days.at(-1)?.[0] || 0), 5e6],
  },
  { id: 'bond', n: 'The city’s favourite', d: 'Keep 20 contracts.', r: 2000000, v: () => [S.deals, 20] },
  {
    id: 'ready',
    n: 'Ready for anything',
    d: 'Deal with 5 emergencies without losing a room.',
    r: 300000,
    v: () => [S.saved, 5],
  },
  { id: 'metro', n: 'Metropolis', d: 'Reach 8,000 people.', r: 6000000, v: () => [pop(), 8000] },
];
const prize = (m) => Math.round(m.r * rules().bonus);
function milestones() {
  if (scene()?.fixed) return;
  const got = MILES.filter((m) => {
    if (S.done.includes(m.id)) return false;
    const [a, b] = m.v();
    return a >= b;
  });
  if (!got.length) return;
  let sum = 0;
  for (const m of got) {
    S.done.push(m.id);
    sum += prize(m);
  }
  book('One-offs', sum);
  sound('till', 0, 0.8);
  toast(`Milestone: ${got.map((m) => m.n).join(', ')}. ${money(sum)} from the city.`, 6000);
}
/* the unfinished one you are closest to */
function nextMile() {
  let best = null,
    k = -1;
  for (const m of MILES) {
    if (S.done.includes(m.id)) continue;
    const [a, b] = m.v();
    if (a / b > k) {
      k = a / b;
      best = { m, a, b };
    }
  }
  return best;
}

/* ---------- objectives: how to reach each star, and what is dragging approval down ---------- */
const HOW = {
  2: () =>
    'Lay a lobby, run a lift up from it, and start with offices: they fill quickest, at 8 people each. The city only wants about a dozen at first, so add apartments and studio flats too. Residents bring in more firms, and firms bring in more residents. Add a café for lunch and a second lift car for the morning rush.',
  3: () =>
    'Watch Demand and build what the city is looking for. Slumps show a week ahead, so save up before one and have rooms ready for the next boom. Variety counts too: a gym, a shop, a restaurant, a hotel room or a co-working space. As the tower fills, give each lift 3 or 4 cars and add a second shaft before queues build up.',
  4: () =>
    `Place the metro station directly below your lobby. It is ${D.metro.w} cells wide and brings its own floor. Then extend a lift down to it. Below ground you also need a waste room, or floors start to smell. Then pass the inspection: short lift waits, quiet homes, clean floors and somewhere to eat.`,
  5: () =>
    `The observatory needs floor ${D.obs.fmin} or higher, ${D.obs.w} clear cells and about ${money(priceAt('obs', D.obs.fmin))}. Nothing can stand above it, and a lift must reach it. VIPs come once you have a hotel suite: give them what they ask for. To keep waits short, build a sky lobby halfway up: an express lift brings people to it and local lifts take over.`,
  6: () =>
    'This is about running a tower well for a long time. Take the contracts you can keep, please every VIP, and work through the milestones. At this size, waits decide everything: use Bottlenecks by storey in the Report, and add a second sky lobby around floor 30.',
};
function needs(n) {
  const g = starGoal(n) || LANDMARK,
    l = [['People', pop(), g.pop, `${pop().toLocaleString('en-US')} of ${g.pop.toLocaleString('en-US')}`]];
  if (g.app) l.push(['Approval', appr(), g.app, `${appr()}%, needs ${g.app}%`]);
  if (g.mix)
    l.push(['Kinds of tenant and business', mixed(), g.mix, `${mixed()} of ${g.mix}`, String(g.mix)]);
  if (g.visit)
    l.push([
      'Inspection',
      S.passed ? 1 : 0,
      1,
      S.passed ? 'Passed' : S.visit ? `Due on day ${S.visit + 1}` : S.marks ? 'Not passed yet' : 'To come',
      'Passed',
    ]);
  if (g.vips)
    l.push([
      'Delighted VIPs',
      Math.min(S.vips, g.vips),
      g.vips,
      `${Math.min(S.vips, g.vips)} of ${g.vips}`,
      String(g.vips),
    ]);
  if (g.has) {
    const open = list(g.has).some(reach);
    l.push([
      D[g.has].n,
      open ? 1 : 0,
      1,
      open ? 'Open' : list(g.has).length ? 'Built, not connected' : 'Not built',
    ]);
  }
  if (g.deals)
    l.push([
      'Contracts kept',
      Math.min(S.deals, g.deals),
      g.deals,
      `${S.deals} of ${g.deals}`,
      String(g.deals),
    ]);
  if (g.miles)
    l.push([
      'Milestones',
      Math.min(S.done.length, g.miles),
      g.miles,
      `${S.done.length} of ${g.miles}`,
      String(g.miles),
    ]);
  if (g.hold)
    l.push([
      'All of this, without a break',
      S.hold,
      g.hold,
      `${S.hold} of ${g.hold} hours`,
      `${g.hold} hours`,
    ]);
  return l;
}
/* what bothers tenants: [complaint, [rooms, unhappiest first, and the fix]] */
function gripes() {
  const c = new Map(),
    add = (k, fix) => c.set(k, [[...(c.get(k)?.[0] || []), r], fix]);
  let r;
  for (r of byMood(homes())) {
    if (!r.n) continue;
    if (r.mood < 65) add('Long lift waits', 'Add cars or another shaft, or adjust the timetable.');
    if (noise(r)) add('Noise', 'Keep homes and hotel rooms 3 cells from cafés, shops and restaurants.');
    if ((r.hungry || 0) > 3) add('Nowhere to eat', 'Add a café or restaurant.');
    if ((r.bored || 0) > 3)
      add('Nothing to do', 'Residents want a shop, gym, cinema or observatory within reach.');
    if (r.smell) add('Rubbish', 'Add a waste room, or run service lift cars at night for the porters.');
    if (lacks(r)) add('Missing comforts', 'Family flats expect a gym, and head offices a restaurant.');
    if (r.price === 2) add('High prices', 'Drop them to standard.');
  }
  return [...c].sort((a, b) => b[1][0].length - a[1][0].length);
}

/* ---------- people ---------- */
const NAMES =
  'Amélie,Mathis,Priya,Olivier,Noor,Tomasz,Camille,Kwame,Léa,Hiro,Marisol,Étienne,Fatou,Lukas,Mei,Rosalie,Omar,Ingrid,Théo,Anjali,Félix,Zainab,Mateo,Simone,Yusuf,Clémence,Dmitri,Alma,Jonas,Nadia'.split(
    ',',
  );
let who = null,
  follow = false;
const spot = (a) => ({ x: a.x, y: a.st === 'ride' && a.car ? a.car.y : a.st === 'stair' ? a.y : a.f });
function personAt(wxx, wyy) {
  let best = null,
    low = 9;
  for (const a of agents) {
    const p = spot(a),
      d = Math.hypot(p.x * CW - wxx, (-p.y * FH - 11 - wyy) * 0.7);
    if (a.st !== 'ride' && d < low) {
      low = d;
      best = a;
    }
  }
  return best;
}
const place = (f) => (f === 0 ? 'street level' : f < 0 ? 'basement ' + -f : 'floor ' + f);
const agentsFloorSmells = (a) =>
  [...items.values()].some((r) => r.f === a.f && (r.junk || 0) >= FULL && Math.abs(r.x - a.x) < 10);
function about(a) {
  a.nm ||= pick(NAMES);
  const to = a.tx < 0 || a.tx >= W ? null : items.get(O(a.tf, Math.floor(a.tx))),
    r = a.rate,
    role = a.tour
      ? a.tour.kind === 'vip'
        ? 'VIP guest'
        : 'City inspector'
      : a.staff === 2
        ? a.col === GUARD
          ? 'Security guard'
          : 'Emergency crew'
        : a.staff
          ? a.col === COURIER
            ? 'Courier'
            : a.col === PORTER
              ? 'Porter'
              : 'Cleaner'
          : r && isWork(r)
            ? `Works on ${place(r.f)}`
            : r && isHome(r)
              ? `Lives on ${place(r.f)}`
              : D[r?.t]?.stay
                ? `Hotel guest, ${place(r.f)}`
                : 'Visitor',
    goal = to ? `${D[to.t].n}, ${place(to.f)}` : 'Home, across town',
    now = {
      walk: 'Walking',
      wait: `Waiting for a lift, ${Math.round(a.w0)} min`,
      ride: 'In the lift',
      stair: a.path[a.i]?.r.t === 'escalator' ? 'On the escalator' : 'On the stairs',
    }[a.st];
  let say;
  if (a.tour)
    say =
      a.st === 'wait' && a.w0 > 20
        ? a.tour.kind === 'vip'
          ? 'I do not usually wait.'
          : `Lift, ${Math.round(a.w0)} minutes. Noted.`
        : smelly && agentsFloorSmells(a)
          ? 'What is that smell?'
          : a.st === 'ride'
            ? 'Smooth enough.'
            : a.tour.kind === 'vip'
              ? 'Charming. Let us see the rest.'
              : 'Let us see how you keep the place.';
  else if (a.staff === 2)
    say = !S.alarm
      ? 'All clear. Heading back.'
      : a.st === 'wait'
        ? 'Come on, come on.'
        : 'Out of the way, please!';
  else if (a.st === 'wait')
    say =
      a.w0 > 70
        ? 'I could have walked home by now.'
        : a.w0 > 35
          ? 'Is this lift even working?'
          : a.w0 > 12
            ? 'Any minute now.'
            : 'Good, no queue.';
  else if (a.st === 'ride') say = a.car && a.car.load.length > 9 ? 'Mind your elbows.' : 'Going nicely.';
  else if (a.st === 'stair') say = a.path[a.i]?.r.t === 'escalator' ? 'Stand on the right, please.' : 'Good for the legs.';
  else if (role === 'Porter')
    say = to?.t === 'waste' ? 'Last load, then tea.' : 'You would not believe what people throw out.';
  else if (role === 'Courier') say = to ? 'Mind the trolley, please.' : 'All delivered.';
  else if (a.wait > 45) say = `I lost ${Math.round(a.wait)} minutes to those lifts.`;
  else
    say =
      {
        cafe: 'I need a coffee.',
        rest: 'I could eat a horse.',
        shop: 'Just looking. Probably.',
        gym: 'Leg day. Again.',
        studio: 'Small, but it is mine.',
        family: 'Who left the door open?',
        cowork: 'I hope my usual desk is free.',
        hq: 'Board meeting at ten.',
        cinema: 'I hope I get an aisle seat.',
        obs: 'They say you can see the river from up there.',
        office: 'Plenty on my desk today.',
        apt: 'Shoes off, kettle on.',
        hotel: role === 'Cleaner' ? 'One more room to turn over.' : 'I hope the bed is soft.',
        suite: role === 'Cleaner' ? 'Two bathrooms. Of course.' : 'I asked for a view.',
        pent: role === 'Cleaner' ? 'Mind the good glasses.' : 'I could get used to this.',
        laundry: 'Back for fresh sheets.',
        metro: 'I should make the next train.',
      }[to?.t] || 'That is me done for the day.';
  return { name: a.nm, role, goal, now, lost: Math.round(a.wait), say };
}
