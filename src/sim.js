'use strict';
/* Simulation: catalogue, state, routing, people, lifts, schedules, economy, building rules, saves. */
const $ = (i) => document.getElementById(i),
  R = Math.random,
  rnd = (a, b) => a + R() * (b - a),
  pick = (a) => a[(R() * a.length) | 0],
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const W = 90, // lot width; saves from narrower lots load with the new space on the right
  LO = -15,
  HI = 100,
  CW = 12,
  FH = 36,
  SLAB = 500,
  LOBBY = 1000;

/* ---------- catalogue: w cells, c cost, s star, up upkeep per day ---------- */
const D = {
  lobby: { n: 'Lobby', c: LOBBY, s: 1, cell: 2, d: 'Street-level floor. Holds up everything above it.' },
  sky: {
    n: 'Sky lobby',
    c: 2500,
    s: 3,
    cell: 2,
    d: 'A lobby up in the tower, where people change lifts. Express lifts stop at it.',
  },
  slab: { n: 'Bare floor', c: SLAB, s: 1, cell: 1, d: 'Connects rooms and supports the next storey.' },
  stairs: {
    n: 'Stairs',
    w: 3,
    c: 8000,
    s: 1,
    mins: 5, // for one flight
    far: 10, // how long a flight feels when choosing a route, where a lift starts at 14
    guard: 7, // the same for guards
    d: 'Link one floor to the next. People will climb a flight or two.',
  },
  escalator: {
    n: 'Escalator',
    w: 3,
    c: 32000,
    s: 2,
    up: 500,
    mins: 2,
    far: 4,
    guard: 3,
    d: 'Faster than stairs, and people will ride three in a row. Build one, or click a staircase to upgrade it.',
  },
  lift: {
    n: 'Lift',
    w: 3,
    c: 40000,
    s: 1,
    shaft: 1,
    span: 22,
    cap: 12,
    v: 0.5,
    car: 25000,
    d: 'Drag up or down to set its reach. Start on an existing shaft to extend it.',
  },
  office: {
    n: 'Office',
    w: 6,
    c: 40000,
    s: 1,
    rent: 7000,
    n0: 8,
    market: 'work',
    fmin: 1,
    d: '8 staff, weekdays 9 to 5. They all arrive at once.',
  },
  apt: {
    n: 'Apartment',
    w: 6,
    c: 50000,
    s: 1,
    rent: 6500,
    n0: 4,
    market: 'home',
    fmin: 1,
    quiet: 1,
    d: '4 residents. Dislikes noisy neighbours.',
  },
  studio: {
    n: 'Studio flat',
    w: 3,
    c: 26000,
    s: 1,
    rent: 2900,
    n0: 2,
    market: 'home',
    fmin: 1,
    d: '2 residents who sleep through anything. Fits narrow gaps and noisy corners.',
  },
  cowork: {
    n: 'Co-working space',
    w: 8,
    c: 60000,
    s: 2,
    rent: 8200,
    n0: 10,
    market: 'work',
    steady: 1,
    fmin: 1,
    d: '10 freelancers. Slumps do not touch its rent, and it still lets when offices stand empty.',
  },
  family: {
    n: 'Family flat',
    w: 9,
    c: 105000,
    s: 2,
    rent: 12500,
    n0: 5,
    market: 'home',
    fmin: 1,
    quiet: 1,
    needs: 'gym',
    d: '5 residents and a high rent. Needs quiet, and expects a gym in the tower.',
  },
  hq: {
    n: 'Head office',
    w: 12,
    c: 190000,
    s: 3,
    rent: 20000,
    n0: 20,
    market: 'work',
    fmin: 10,
    needs: 'rest',
    d: 'Floor 10 or higher. 20 staff and the best rent of all, but it expects a restaurant.',
  },
  cafe: {
    n: 'Café',
    w: 5,
    c: 45000,
    s: 1,
    up: 1500,
    open: [7, 20],
    seat: 14,
    fee: 400,
    vis: 11,
    food: 1,
    loud: 1,
    d: 'Lunch for workers, plus walk-in trade.',
  },
  hotel: {
    n: 'Hotel room',
    w: 3,
    c: 26000,
    s: 2,
    n0: 2,
    market: 'stay',
    fee: 6500,
    fmin: 1,
    quiet: 1,
    stay: 1,
    d: 'Pays per night. Must be cleaned between guests.',
  },
  suite: {
    n: 'Hotel suite',
    w: 6,
    c: 90000,
    s: 3,
    n0: 3,
    market: 'stay',
    fee: 16000,
    fmin: 1,
    quiet: 1,
    stay: 2,
    d: 'Bigger, pricier and fussier. Guests expect a restaurant in the tower.',
  },
  pent: {
    n: 'Sky suite',
    w: 10,
    c: 260000,
    s: 4,
    n0: 4,
    market: 'stay',
    fee: 45000,
    fmin: 15,
    quiet: 1,
    stay: 3,
    d: 'Floor 15 or higher. Guests expect a restaurant, and a winter garden within two floors.',
  },
  laundry: {
    n: 'Housekeeping',
    w: 5,
    c: 60000,
    s: 2,
    up: 2000,
    fmin: LO,
    d: 'Three cleaners, good for about 15 hotel rooms.',
  },
  shop: {
    n: 'Shop',
    w: 7,
    c: 90000,
    s: 2,
    up: 1500,
    open: [9, 20],
    seat: 16,
    fee: 650,
    vis: 20,
    loud: 1,
    d: 'Busiest at weekends.',
  },
  gym: {
    n: 'Gym',
    w: 8,
    c: 110000,
    s: 2,
    up: 1800,
    open: [6, 22],
    seat: 20,
    fee: 450,
    vis: 24,
    d: 'Something to do that does not disturb the neighbours. Families expect one.',
  },
  rest: {
    n: 'Restaurant',
    w: 9,
    c: 120000,
    s: 2,
    up: 3000,
    open: [11, 23],
    seat: 26,
    fee: 700,
    vis: 20,
    food: 1,
    loud: 1,
    d: 'Evening diners from the street and the hotel.',
  },
  guard: {
    n: 'Security room',
    w: 5,
    c: 80000,
    s: 2,
    up: 3500,
    fmin: LO,
    d: 'Three guards who run to fires, burst pipes and power cuts. Put it where they can get anywhere fast.',
  },
  waste: {
    n: 'Waste room',
    w: 8,
    c: 120000,
    s: 3,
    up: 3000,
    fmin: LO,
    fmax: -1,
    d: 'Basement only. Four porters empty bins at night and a truck buys the lot at 6:00.',
  },
  garden: {
    n: 'Winter garden',
    w: 8,
    c: 70000,
    s: 3,
    up: 800,
    fmin: 1,
    d: 'Lifts the mood of rooms within two floors.',
  },
  cinema: {
    n: 'Cinema',
    w: 14,
    c: 320000,
    s: 3,
    up: 6000,
    open: [13, 24],
    seat: 70,
    fee: 600,
    vis: 48,
    loud: 1,
    d: 'Two big crowds a day. Give it lifts.',
  },
  service: {
    n: 'Service lift',
    w: 3,
    c: 60000,
    s: 2,
    shaft: 1,
    span: 60,
    cap: 12,
    v: 0.5,
    car: 30000,
    d: 'For couriers and cleaners only. Keeps their trolleys out of your passenger lifts.',
  },
  express: {
    n: 'Express lift',
    w: 3,
    c: 150000,
    s: 3,
    shaft: 1,
    span: 120,
    cap: 24,
    v: 1.3,
    car: 60000,
    d: 'Fast. Stops at the street, basements and every 10th floor and any sky lobby.',
  },
  metro: {
    n: 'Metro station',
    w: 16,
    c: 900000,
    s: 3,
    up: 4000,
    fmax: -1,
    fmin: LO,
    uniq: 1,
    d: 'Basement only. 40% more visitors.',
  },
  obs: {
    n: 'Observatory',
    w: 16,
    c: 4000000,
    s: 4,
    up: 8000,
    open: [10, 23],
    seat: 90,
    fee: 900,
    vis: 80,
    fmin: 30,
    uniq: 1,
    d: 'Floor 30 or higher, with nothing above. Needed for five stars.',
  },
};
/* hold: hours that every other requirement has to stay met before the star is awarded
   mix: different kinds of tenant room and business open at once */
const STAR = [
  0,
  {},
  { pop: 130, app: 55, mix: 3, hold: 12 },
  { pop: 500, app: 60, mix: 6, hold: 36 },
  { pop: 1000, app: 65, has: 'metro', visit: 1, hold: 48 },
  { pop: 2500, app: 70, has: 'obs', vips: 2, hold: 72 },
];
/* scenarios keep the early goals their medals were set with */
const SCENE_STAR = { 2: { pop: 120 }, 3: { pop: 400, app: 60, hold: 24 } };
const starGoal = (n) => (scene() && SCENE_STAR[n]) || STAR[n];
const TAX = [0, 0, 0.1, 0.2, 0.3, 0.35]; // share of rent, by star rating
/* how hard the city is on you.
   pay: share of catalogue income; mood: unhappy tenants pay less, and a bad name keeps new ones away;
   leave: happiness below which tenants pack up; run: daily cost of every floor tile;
   bonus: share of milestone money; vip: score that delights a VIP, with no mark below `worst`; debt: interest per day when overdrawn;
   fire: how fast emergencies grow; calm: days between them, from and to;
   want: share of the usual demand; swing: how far booms and slumps go; glut: the lowest a glut can push rents */
const LEVELS = [
  {
    n: 'Relaxed',
    pay: 1,
    mood: 0,
    leave: 30,
    run: 0,
    bonus: 1,
    vip: 68,
    worst: 0,
    debt: 0,
    fire: 0.6,
    calm: [12, 17],
    want: 1.3,
    swing: 0.12,
    glut: 0.9,
  },
  {
    n: 'Standard',
    pay: 0.75,
    mood: 1,
    leave: 40,
    run: 50,
    bonus: 0.6,
    vip: 76,
    worst: 65,
    debt: 0.02,
    fire: 1,
    calm: [7, 11],
    want: 1,
    swing: 0.25,
    glut: 0.75,
  },
  {
    n: 'Tough',
    pay: 0.6,
    mood: 1,
    leave: 45,
    run: 90,
    bonus: 0.4,
    vip: 82,
    worst: 70,
    debt: 0.04,
    fire: 1.4,
    calm: [4, 7],
    want: 0.9,
    swing: 0.35,
    glut: 0.65,
  },
];
const HAPPY = 70; // tenants at least this happy pay in full
const rules = () => LEVELS[S.lvl];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/* ---------- state ---------- */
let S,
  built,
  occ,
  way,
  items,
  agents,
  ev,
  nid,
  segs,
  segAt,
  routes,
  undo,
  sel = 0,
  tool = null,
  over = 'none',
  dirty = true,
  cam = { x: 0, y: 0, z: 1.4 },
  speed = 1,
  dayWx = 'clear',
  popup = [];
const row = (f) => f - LO,
  B = (f, x) => (x < 0 || x >= W || f < LO || f > HI ? 0 : built[row(f)][x]),
  WAY = (f, x) => (x < 0 || x >= W || f < LO || f > HI ? 0 : way[row(f)][x]),
  O = (f, x) => (x < 0 || x >= W || f < LO || f > HI ? 0 : occ[row(f)][x]);
/* rooms fill `occ`; lifts and stairs run in front of them on a layer of their own, `way` */
const isStair = (t) => t === 'stairs' || t === 'escalator',
  isWay = (t) => !!D[t].shaft || isStair(t),
  layer = (t) => (isWay(t) ? way : occ);
const list = (t) => [...items.values()].filter((r) => r.t === t),
  hour = () => (S.T % 1440) / 60,
  dayN = () => Math.floor(S.T / 1440),
  wkend = () => dayN() % 7 > 4;
const isOpen = (r) => {
  if (r.hot || r.wet) return false;
  const o = D[r.t].open;
  return !o || (hour() >= o[0] && hour() < o[1]);
};
const money = (n) =>
  (n < 0 ? '−$' : '$') +
  (Math.abs(n) >= 1e9
    ? (Math.abs(n) / 1e9).toFixed(2) + 'B'
    : Math.abs(n) >= 1e6
      ? (Math.abs(n) / 1e6).toFixed(2) + 'M'
      : Math.round(Math.abs(n)).toLocaleString('en-US'));
function book(k, v) {
  if (!Number.isFinite(v)) return; // one bad figure must never spoil the accounts
  S.cash += v;
  S.led[k] = (S.led[k] || 0) + v;
}

/* what a room or business charges today, before happiness */
const rentOf = (r) =>
    D[r.t].rent * rules().pay * [0.8, 1, 1.25][r.price] * (isWork(r) ? mod('rent') : 1) * tide(r),
  feeOf = (r) => D[r.t].fee * rules().pay * [0.8, 1, D[r.t].stay ? 1.35 : 1.3][r.price],
  /* tenants judge the whole day from 8:00 to 20:00, not just how they feel at midnight */
  daily = (r) => (rules().mood && r.felt?.[1] ? r.felt[0] / r.felt[1] : eff(r)),
  goodwill = (r) => (rules().mood ? clamp(daily(r) / HAPPY, 0.4, 1) : 1),
  floorCost = () => rules().run * built.reduce((a, l) => a + l.reduce((n, v) => n + (v ? 1 : 0), 0), 0);
/* the city's opinion follows daytime approval slowly, and bad news travels three times as fast as good. A bad name outlives the tenants who
   gave it to you, and empty rooms let slowly until it recovers; a small new tower gets the benefit of the doubt */
const talk = () => {
    if (pop() > 30) {
      const a = appr();
      S.rep += (a - S.rep) * (a < S.rep ? 0.03 : 0.01);
    }
  },
  fame = () => (rules().mood ? clamp((S.rep - 20) / 40, 0.12, 1) : 1);

const hours = () => Array.from({ length: 24 }, () => [0, 0]); // lift wait by hour: [minutes, boardings]
const logWait = (m) => {
  const w = S.w[Math.floor(hour())];
  w[0] += m;
  w[1]++;
};
function blank() {
  S = {
    T: 6 * 60 + 30,
    cash: 420000,
    lvl: 1,
    rep: 75,
    floors: {},
    deal: null,
    offer: null,
    lastDeal: '',
    nextDeal: 4,
    deals: 0,
    mood: 0, // yesterday's approval from 8:00 to 20:00
    felt: [0, 0],
    wasServed: 0,
    wasNights: 0,
    bestVip: 0,
    landmark: 0,
    alarm: null,
    nextAlarm: 6,
    saved: 0, // emergencies handled without losing a room
    burnt: 0,
    scene: null,
    market: newMarkets(),
    ads: {},
    grace: 0,
    star: 1,
    led: {},
    last: {},
    hist: [],
    won: 0,
    mods: [],
    done: [],
    days: [],
    w: hours(),
    wl: hours(),
    served: 0,
    nights: 0,
    nextAsk: 2,
    wasteFrom: 3,
    took: 0,
    visit: 0,
    passed: 0,
    marks: null,
    nextVip: 5,
    vip: null,
    lastVip: '',
    vips: 0,
    hold: 0,
    deep: 0,
    ask: null,
  };
  built = [];
  occ = [];
  way = [];
  for (let i = LO; i <= HI; i++) {
    built.push(new Uint8Array(W));
    occ.push(new Int32Array(W));
    way.push(new Int32Array(W));
  }
  items = new Map();
  agents = [];
  ev = new Map();
  nid = 1;
  undo = [];
  popup = [];
  tour = null;
  smelly = 0;
  sel = 0;
  dirty = stale = true;
}
function fill(r, v) {
  rev++;
  for (let f = r.lo ?? r.f; f <= (r.hi ?? r.f); f++)
    for (let x = r.x; x < r.x + r.w; x++) {
      layer(r.t)[row(f)][x] = v;
      if (v && !built[row(f)][x]) built[row(f)][x] = f ? 1 : 2;
    }
  if (v && isStair(r.t)) for (let x = r.x; x < r.x + 3; x++) built[row(r.f + 1)][x] ||= 1;
  dirty = stale = true;
}
function mk(t, f, x, o = {}) {
  const d = D[t],
    r = {
      id: nid++,
      t,
      f,
      x,
      w: d.w,
      mood: 75,
      price: 1,
      n: 0,
      in: 0,
      bad: 0,
      born: S.T > 0 ? dayN() : -1,
      ...o,
    };
  if (d.shaft) {
    r.cars = [];
    r.q = {};
    r.waits = 0;
    setCars(r, o.nc || 1);
  }
  items.set(r.id, r);
  fill(r, r.id);
  return r;
}
function setCars(r, n) {
  while (r.cars.length < n)
    r.cars.push({ y: clamp(0, r.lo, r.hi), dir: 1, load: [], door: 0, tg: null, off: 0 });
  while (r.cars.length > n) {
    const c = r.cars.pop();
    c.load.forEach((a) => {
      a.f = Math.round(c.y);
      reroute(a);
    });
  }
}
/* floors with a proper sky lobby: enough open lobby tiles to change lifts in */
const HUB = 8,
  SKYMIN = 5;
let hubs = new Set();
const skyTiles = (f) => {
  let n = 0;
  for (let x = 0; x < W; x++) if (B(f, x) === 2 && !O(f, x)) n++;
  return n;
};
const canStop = (r, f) => r.t !== 'express' || f <= 0 || f % 10 === 0 || hubs.has(f);
const stops = (r, f) => !r.out && f >= r.lo && f <= r.hi && canStop(r, f) && !r.skip?.includes(f);

/* ---------- lift timetables ----------
   r.sch holds eight [parking, cars] pairs: four periods on weekdays, then the same four at weekends.
   parking: 0 mixed, 1 street, 2 spread out, 3 top. cars: how many run, capped at how many there are. */
const PERIODS = [
  ['Morning', 6, 11],
  ['Midday', 11, 15],
  ['Evening', 15, 21],
  ['Night', 21, 30],
];
const PARK = ['Street and spread', 'At street', 'Spread out', 'At the top'];
const PLANS = {
  always: () => Array.from({ length: 8 }, () => [0, 8]),
  office: () => [
    [1, 8],
    [2, 8],
    [3, 8],
    [1, 1],
    [0, 2],
    [2, 2],
    [0, 2],
    [1, 1],
  ],
};
const period = (h = hour()) => PERIODS.findIndex(([, a, b]) => (h >= a && h < b) || h + 24 < b);
const slot = (r) => r.sch?.[period() + (wkend() ? 4 : 0)] || [0, 8];
const running = (r) => clamp(slot(r)[1], 1, r.cars.length);
/* a car costs money only for the hours it runs */
const liftUpkeep = (r, weekend) =>
  Math.round(
    PERIODS.reduce(
      (a, [, from, to], i) =>
        a + (clamp(r.sch?.[i + (weekend ? 4 : 0)][1] ?? 8, 1, r.cars.length) * (to - from)) / 24,
      0,
    ) * { lift: 1500, service: 1200, express: 4000 }[r.t],
  );
/* stairs keep a tally: [up, down] today and yesterday, and climbs in each hour of today */
const climbs = (r) => (r.st ||= { now: [0, 0], last: [0, 0], hr: Array(24).fill(0) });
/* a staircase becomes an escalator, or goes back, and keeps its tally */
function turnInto(r, t) {
  rev++;
  r.t = t;
  dirty = stale = true; // routes change with it
}
/* upgrading costs the difference between the two */
const upgrade = (r) => ({
  t: 'escalator',
  x: r.x,
  f: r.f,
  w: r.w,
  c: priceAt('escalator', r.f) - priceAt('stairs', r.f),
  up: r,
});
function toggleStop(r, f) {
  r.skip ||= [];
  if (r.skip.includes(f)) r.skip = r.skip.filter((v) => v !== f);
  else {
    let n = 0;
    for (let g = r.lo; g <= r.hi; g++) if (stops(r, g)) n++;
    if (n < 3) return toast('A lift needs at least two stops.');
    r.skip.push(f);
    delete r.q[f]; // anyone waiting there finds another way
  }
  dirty = stale = true;
}

/* ---------- walking graph ---------- */
function graph() {
  dirty = false;
  segs = [];
  segAt = [];
  routes = new Map();
  for (let f = LO; f <= HI; f++) {
    const a = new Int16Array(W).fill(-1);
    segAt.push(a);
    let c = null;
    for (let x = 0; x < W; x++) {
      if (f === 0 || B(f, x)) {
        if (!c) {
          c = { i: segs.length, f, tr: [] };
          segs.push(c);
        }
        a[x] = c.i;
      } else c = null;
    }
  }
  hubs = new Set();
  for (let f = SKYMIN; f <= HI; f++) if (skyTiles(f) >= HUB) hubs.add(f);
  /* an express that no longer stops somewhere must not keep a queue there */
  for (const r of items.values())
    if (r.t === 'express') for (const k in r.q) if (!stops(r, +k)) delete r.q[k];
  for (const r of items.values()) {
    if (D[r.t].shaft)
      for (let f = r.lo; f <= r.hi; f++) {
        if (stops(r, f)) segs[segAt[row(f)][r.x]]?.tr.push([r, f]);
      }
    else if (isStair(r.t)) for (const f of [r.f, r.f + 1]) segs[segAt[row(f)][r.x + 1]]?.tr.push([r, f]);
  }
}
const seg = (f, x) => (f === 0 ? segAt[row(0)][0] : (segAt[row(f)]?.[clamp(Math.floor(x), 0, W - 1)] ?? -1));
/* staff: false, true for a trolley, 2 for a guard, who may use everything and does not mind stairs */
function route(f1, x1, f2, x2, staff = false) {
  if (dirty) graph();
  const a = seg(f1, x1),
    b = seg(f2, x2);
  if (a < 0 || b < 0) return null;
  if (a === b) return [];
  const k = (a * 4096 + b) * 3 + +staff;
  if (routes.has(k)) return routes.get(k);
  const n = segs.length,
    ds = new Float64Array(n).fill(1e9),
    pv = new Array(n),
    done = new Uint8Array(n);
  ds[a] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && ds[i] < 1e9 && (u < 0 || ds[i] < ds[u])) u = i;
    if (u < 0 || u === b) break;
    done[u] = 1;
    for (const [r, f] of segs[u].tr) {
      if (r.t === 'service' && !staff) continue;
      const go = (g, c) => {
        const v = segAt[row(g)][r.x + 1];
        if (v >= 0 && ds[u] + c < ds[v]) {
          ds[v] = ds[u] + c;
          pv[v] = [u, { r, from: f, to: g }];
        }
      };
      if (isStair(r.t))
        go(f === r.f ? f + 1 : r.f, staff === 2 ? D[r.t].guard : staff ? 70 : D[r.t].far); // trolleys avoid stairs
      else {
        const q = r.q[f],
          l = q ? q.u.length + q.d.length : 0,
          base = 14 + (l * 1.6) / running(r) + (staff === true && r.t !== 'service' ? 40 : 0);
        for (let g = r.lo; g <= r.hi; g++)
          if (g !== f && stops(r, g)) go(g, base + (Math.abs(g - f) * 0.25) / D[r.t].v); // faster lifts are worth a change
      }
    }
  }
  let p = null;
  if (ds[b] < 1e9) {
    p = [];
    for (let u = b; u !== a; u = pv[u][0]) p.unshift(pv[u][1]);
  }
  routes.set(k, p);
  return p;
}
/* Of the lifts that make the same hop, take the one with the best mix of queue, reputation and walk. */
/* people on their way to a lift count too, or a crowd arriving together would all pick the same one.
   The count fades by itself, so it can never get stuck. */
function heading(r, p, add = 0) {
  const k = p.from + (p.to > p.from ? 'u' : 'd'),
    h = ((r.due ||= {})[k] ||= { n: 0, t: S.T });
  h.n = h.n * Math.exp((h.t - S.T) / 25) + add;
  h.t = S.T;
  return h.n;
}
function bestLift(a, p) {
  if (!D[p.r.t].shaft || !items.has(p.r.id)) return p;
  const s1 = seg(p.from, p.r.x + 1),
    s2 = seg(p.to, p.r.x + 1);
  let best = p.r,
    low = 1e9;
  for (const r of items.values()) {
    const d = D[r.t];
    if (!d.shaft || !stops(r, p.from) || !stops(r, p.to) || (r.t === 'service' && !a.staff)) continue;
    if (seg(p.from, r.x + 1) !== s1 || seg(p.to, r.x + 1) !== s2) continue;
    const q = r.q[p.from],
      n = q ? q[p.to > p.from ? 'u' : 'd'].length : 0;
    const score =
      ((n + heading(r, p)) / (running(r) * d.cap)) * 40 +
      (a.staff === true && r.t !== 'service' ? 60 : 0) +
      r.waits * 0.08 +
      Math.abs(r.x + 1.5 - a.x) * 0.7 +
      Math.abs(p.to - p.from) / d.v / 2;
    if (score < low) {
      low = score;
      best = r;
    }
  }
  heading(best, p, a.sz);
  return { r: best, from: p.from, to: p.to };
}
const reach = (r) => !!route(0, 0, r.f, r.x + 1);

/* ---------- people ---------- */
const COL = ['#e4572e', '#2e86ab', '#f3a712', '#7a4fa3', '#3c9d6b', '#d94f86', '#34506b', '#f4f1ea'],
  SKIN = ['#f1c9a5', '#d9a273', '#a86b43', '#6f4430'];
/* cargo: how many places a trolley takes in a lift; whoever pushes one counts as staff. -1 is someone in a hurry */
function trip(f, x, tf, tx, rate, done, look, cargo = 0) {
  const a = {
    f,
    x,
    y: f,
    tf,
    tx,
    rate,
    done,
    wait: 0,
    st: 'walk',
    i: 0,
    col: look || pick(COL),
    sk: pick(SKIN),
    v: cargo < 0 ? 3 : rnd(0.75, 1.05),
    ph: R() * 9,
    sz: Math.max(1, cargo),
    staff: cargo < 0 ? 2 : cargo > 0,
  };
  a.path = route(f, x, tf, tx, a.staff);
  if (!a.path) {
    if (rate && rate.mood) rate.mood = Math.max(0, rate.mood - 3);
    done(false);
    return null;
  }
  agents.push(a);
  return a;
}
function reroute(a) {
  a.st = 'walk';
  a.car = null;
  a.i = 0;
  a.chosen = -1;
  a.path = route(a.f, a.x, a.tf, a.tx, a.staff);
  if (!a.path) {
    a.dead = 1;
    a.done(false);
  }
}
function finish(a, ok) {
  a.dead = 1;
  const r = a.rate;
  if (r && items.has(r.id)) r.mood = r.mood * 0.9 + 0.1 * clamp(108 - a.wait * 1.15, 0, 100);
  a.done(ok);
}
function stepAgent(a, dt) {
  if (a.st === 'walk') {
    let p = a.path[a.i];
    if (p && !items.has(p.r.id)) return reroute(a);
    if (p && a.chosen !== a.i) {
      if (dirty) graph();
      a.path = a.path.slice();
      p = a.path[a.i] = bestLift(a, p);
      a.chosen = a.i;
    }
    const gx = p ? p.r.x + (isStair(p.r.t) ? (p.to > p.from ? 0.4 : 2.6) : 1.5) : a.tx,
      d = gx - a.x,
      s = a.v * dt;
    if (Math.abs(d) <= s) {
      a.x = gx;
      if (!p) return finish(a, true);
      if (isStair(p.r.t)) {
        a.st = 'stair';
        a.p = 0;
      } else {
        if (!stops(p.r, p.to) || !stops(p.r, p.from)) return reroute(a);
        a.st = 'wait';
        a.w0 = 0;
        const q = (a.q = p.r.q[p.from] ||= { u: [], d: [] });
        const l = p.to > p.from ? q.u : q.d;
        if (a.staff === 2)
          l.unshift(a); // guards go to the front of the queue
        else l.push(a);
      }
    } else {
      a.x += Math.sign(d) * s;
      a.face = Math.sign(d);
    }
  } else if (a.st === 'stair') {
    const p = a.path[a.i];
    if (!items.has(p.r.id)) return reroute(a);
    a.p += dt / D[p.r.t].mins;
    const u = p.to > p.from,
      k = Math.min(1, a.p);
    a.y = p.from + (p.to - p.from) * k;
    a.x = p.r.x + (u ? 0.4 + 2.2 * k : 2.6 - 2.2 * k);
    a.face = u ? 1 : -1;
    if (k >= 1) {
      const c = climbs(p.r);
      c.now[u ? 0 : 1]++;
      c.hr[Math.floor(hour())]++;
      a.f = a.y = p.to;
      a.i++;
      a.st = 'walk';
    }
  } else if (a.st === 'wait') {
    a.wait += a.f > 0 && hubs.has(a.f) ? dt * 0.5 : dt; // waiting in a sky lobby is easier to bear
    a.w0 += dt;
    const p = a.path[a.i];
    /* the queue goes when a stop or the lift does, even if undo brings that back before anyone notices */
    if (!items.has(p.r.id) || !stops(p.r, a.f) || p.r.q[a.f] !== a.q) return reroute(a);
    if (a.w0 > 150) {
      if (!a.staff) logWait(a.w0);
      logRide(p.r, a.w0, p.to > p.from);
      logFloor(a, p.to > p.from, true);
      const l = p.to > p.from ? a.q.u : a.q.d;
      l.splice(l.indexOf(a), 1);
      if (a.rate) a.rate.mood = Math.max(0, a.rate.mood - 5);
      a.dead = 1;
      a.done(false);
    }
  } else if (a.st === 'ride') {
    a.wait += dt * 0.15;
  }
}
/* collective control: sweep one way, then the other */
function stepCar(r, c, dt) {
  if (r.out) return; // no power
  if (c.off > 0) {
    c.off -= dt;
    return;
  }
  if (c.door > 0) {
    c.door -= dt;
    return;
  }
  const live = running(r),
    room = r.cars.indexOf(c) < live ? D[r.t].cap - c.load.reduce((n, a) => n + a.sz, 0) : 0, // a car off duty takes nobody
    fits = (l) => l.length > 0 && l[0].sz <= room;
  let up = 1e9,
    dn = -1e9,
    upT = -1e9,
    dnT = 1e9; /* nearest same-way stop, farthest opposite call */
  for (const a of c.load) {
    const t = a.path[a.i].to;
    if (t >= c.y) up = Math.min(up, t);
    if (t <= c.y) dn = Math.max(dn, t);
  }
  if (room > 0)
    for (const k in r.q) {
      const q = r.q[k],
        f = +k;
      const u = fits(q.u),
        d = fits(q.d);
      if (!u && !d) continue;
      if (!c.load.length) {
        const n = q.u.length + q.d.length;
        let claimed = 0;
        for (const o of r.cars.slice(0, live))
          if (
            o !== c &&
            o.off <= 0 &&
            (o.tg === f || (o.door > 0 && Math.abs(o.y - f) < 0.1)) &&
            Math.abs(o.y - f) <= Math.abs(c.y - f)
          )
            claimed++;
        if (claimed * D[r.t].cap >= n) continue;
      }
      if (u && f >= c.y) up = Math.min(up, f);
      if (d && f <= c.y) dn = Math.max(dn, f);
      if (d && f >= c.y) upT = Math.max(upT, f);
      if (u && f <= c.y) dnT = Math.min(dnT, f);
    }
  const hasUp = up < 1e9 || upT > -1e9,
    hasDn = dn > -1e9 || dnT < 1e9;
  let t = null;
  if (c.dir > 0 && !hasUp && hasDn) c.dir = -1;
  else if (c.dir < 0 && !hasDn && hasUp) c.dir = 1;
  if (c.dir > 0 && hasUp) t = up < 1e9 ? up : upT;
  else if (c.dir < 0 && hasDn) t = dn > -1e9 ? dn : dnT;
  c.tg = t;
  if (t === null) {
    const i = r.cars.indexOf(c),
      h =
        i >= live || slot(r)[0] === 1 || (i % 2 === 0 && slot(r)[0] === 0)
          ? clamp(0, r.lo, r.hi)
          : slot(r)[0] === 3
            ? r.hi
            : Math.round(r.lo + ((r.hi - r.lo) * (i + 1)) / (live + 1)),
      d = h - c.y;
    if (Math.abs(d) > 0.02) c.y += Math.sign(d) * Math.min(Math.abs(d), D[r.t].v * mod('speed') * dt);
    return;
  }
  const d = t - c.y,
    s = D[r.t].v * mod('speed') * dt;
  if (Math.abs(d) > s) {
    c.y += Math.sign(d) * s;
    return;
  }
  c.y = t;
  let n = 0;
  c.load = c.load.filter((a) => {
    if (a.path[a.i].to !== t) return true;
    a.f = a.y = t;
    a.x = r.x + 1.5;
    a.i++;
    a.st = 'walk';
    a.car = null;
    n++;
    return false;
  });
  const q = r.q[t];
  if (q) {
    if (!c.load.length) {
      const ahead = c.dir > 0 ? q.u : q.d;
      if (!ahead.length && (c.dir > 0 ? q.d : q.u).length) c.dir = -c.dir;
    }
    const l = c.dir > 0 ? q.u : q.d;
    let left = room > 0 ? D[r.t].cap - c.load.reduce((n, a) => n + a.sz, 0) : 0;
    while (l.length && l[0].sz <= left) {
      const a = l.shift();
      left -= a.sz;
      a.st = 'ride';
      a.car = c;
      c.load.push(a);
      r.waits = r.waits * 0.96 + a.w0 * 0.04;
      if (!a.staff) logWait(a.w0);
      logRide(r, a.w0, c.dir > 0);
      logFloor(a, c.dir > 0);
      n++;
    }
  }
  if (n && VOL.lift) soundAt('lift', t, r.x, VOL.lift * (r.t === 'service' ? 0.5 : 1));
  c.door = 1.2 + n * 0.1;
}

/* ---------- schedules ---------- */
const at = (t, fn) => {
  const k = Math.max(Math.floor(t), Math.floor(S.T) + 1);
  (ev.get(k) || ev.set(k, []).get(k)).push(fn);
};
const live = (r) => items.has(r.id),
  mid = (r) => r.x + rnd(0.8, r.w - 0.8);
/* half of all travellers would take the metro, but only as many as its lifts can carry; the rest use the street */
function metroShare(m) {
  let below = 0,
    street = 0;
  for (const r of items.values()) {
    if (!r.cars || r.t === 'service') continue;
    const n = running(r) * D[r.t].cap;
    if (stops(r, 0)) street += n;
    if (stops(r, m.f)) below += n;
  }
  return 0.5 * clamp((below / (street || 1)) * 1.6, 0.08, 1);
}
function door() {
  const m = list('metro')[0];
  if (m && R() < metroShare(m) && reach(m)) return [m.f, mid(m)];
  return [0, R() < 0.5 ? -9 : W + 9];
}
const fromStreet = (r, done) => {
    const [f, x] = door();
    trip(f, x, r.f, mid(r), r, done);
  },
  toStreet = (r, done = () => {}, rate = r) => {
    const [f, x] = door();
    trip(r.f, mid(r), f, x, rate, done);
  };
function errand(r, food) {
  if (!live(r) || r.in < 1) return;
  const v = venue(food);
  if (!v) {
    if (food) r.hungry = Math.min(12, (r.hungry || 0) + 2);
    else if (S.star > 1) r.bored = Math.min(8, (r.bored || 0) + 2);
    return;
  }
  if (food) r.hungry = Math.max(0, (r.hungry || 0) - 3);
  else r.bored = Math.max(0, (r.bored || 0) - 4);
  r.in--;
  trip(r.f, mid(r), v.f, mid(v), r, (ok) => {
    const back = () => {
      if (!live(r)) return;
      const o = live(v) ? v : r;
      trip(o.f, mid(o), r.f, mid(r), r, () => {
        if (live(r) && r.n) r.in++;
      });
    };
    ok ? visit(r, v, back) : back();
  });
}
const leave = (r) => {
    if (live(r) && r.in > 0) {
      r.in--;
      toStreet(r);
    }
  },
  enter = (r) => {
    if (live(r) && r.n)
      fromStreet(r, (ok) => {
        if (ok && live(r) && r.n && r.in < r.n) r.in++;
      });
  };
function sched(r, z) {
  const h = (v) => z + v * 60,
    add = (v, fn) => {
      if (h(v) > S.T) at(h(v), fn);
    },
    d = D[r.t],
    we = Math.floor(z / 1440) % 7 > 4;
  if (isWork(r) && r.n && !we)
    for (let i = 0; i < d.n0; i++) {
      add(rnd(7.3, 9.6), () => enter(r));
      if (R() < 0.55) add(rnd(11.6, 13.6), () => errand(r, true));
      add(rnd(16.8, 18.8), () => leave(r));
      add(19.6 + i * 0.02, () => leave(r));
    }
  if (isHome(r) && r.n) {
    for (let i = 0; i < (we ? 1 : d.n0 - 1); i++) {
      add(rnd(6.8, 9.2), () => leave(r));
      add(rnd(16.2, 19.2), () => enter(r));
    }
    add(rnd(10, 17), () => errand(r, R() < 0.3));
    if (R() < 0.5) add(rnd(18.5, 20.5), () => errand(r, true));
    add(22.5, () => {
      r.in = r.n;
    });
  }
  if (d.stay) {
    if (r.n) {
      for (let i = 0; i < r.n; i++) add(rnd(8, 10.4), () => leave(r));
      add(10.6, () => {
        if (r.n) {
          r.n = 0;
          r.in = 0;
          r.dirty = 1;
        }
      });
    }
    add(rnd(15.5, 20.5), () => {
      if (!live(r) || r.dirty || r.n || r.hold || !reach(r)) return;
      if (
        R() >
        [0.98, 0.88, 0.62][r.price] * (0.55 + eff(r) / 180) * appeal(r) * bookings() * (S.conf ? 1.3 : 1)
      )
        return;
      r.n = Math.min(d.n0, d.stay + (R() < 0.6));
      for (let i = 0; i < r.n; i++) {
        enter(r);
        if (R() < 0.55) add(rnd(19.5, 21.5), () => errand(r, true));
      }
      S.nights++;
      book('Hotel nights', feeOf(r));
      earn(r, feeOf(r));
    });
  }
  /* deliveries: goods for shops and kitchens early, parcels for offices mid-morning */
  if (S.star > 1 && (r.t === 'cafe' || r.t === 'shop' || r.t === 'rest'))
    for (let i = 0; i < (r.t === 'rest' ? 2 : 1); i++) add(rnd(6, 9), () => deliver(r));
  if (S.star > 2 && isWork(r) && r.n && !we && R() < 0.5) add(rnd(9, 12), () => deliver(r));
  if (d.vis) {
    const same = list(r.t).length,
      n = Math.round(
        (d.vis *
          (0.6 + 0.22 * S.star) *
          (list('metro').length ? 1.4 : 1) *
          (we ? 1.3 : 1) *
          (dayWx === 'clear' ? 1 : 0.75) *
          [1.25, 1, 0.68][r.price] *
          mod('vis') *
          (0.5 + 0.5 * fame()) *
          (0.5 + eff(r) / 150)) /
          (1 + 0.1 * (same - 1)),
      );
    for (let i = 0; i < n; i++) {
      let t =
        r.t === 'cinema'
          ? i % 2
            ? rnd(13, 14.4)
            : rnd(18.6, 20)
          : r.t === 'rest'
            ? R() < 0.3
              ? rnd(11.5, 14)
              : rnd(17.5, 21.5)
            : rnd(d.open[0] + 0.3, d.open[1] - 1.5);
      add(t, () => {
        if (live(r))
          fromStreet(r, (ok) => {
            if (ok) visit(null, r, () => live(r) && toStreet(r, () => {}, r));
          });
      });
    }
  }
}
const COURIER = '#c98a2b';
function deliver(r) {
  if (!live(r)) return;
  const x = R() < 0.5 ? -9 : W + 9;
  trip(
    0,
    x,
    r.f,
    mid(r),
    null,
    (ok) => {
      if (!live(r)) return;
      if (!ok) return void (r.mood = Math.max(0, r.mood - 3)); // the delivery never came
      at(S.T + rnd(6, 14), () => live(r) && trip(r.f, mid(r), 0, x, null, () => {}, COURIER, 3));
    },
    COURIER,
    3,
  );
}
function newDay() {
  const z = dayN() * 1440,
    m = Math.floor(dayN() / 7) % 4;
  dayWx = R() < 0.25 ? (m === 3 || m === 0 ? 'snow' : 'rain') : 'clear';
  if (scene()?.dry) dayWx = 'clear';
  S.wx = dayWx;
  turnMarkets();
  S.conf = 0;
  if (dayN() > 4 && R() < 0.12) {
    const e = pick(['conf', 'film', 'lift']);
    if (e === 'conf' && stays().length) {
      S.conf = 1;
      toast('A conference is in town. Expect full hotel rooms tonight.');
    } else if (e === 'film') {
      book('One-offs', 25000);
      toast('A film crew pays $25,000 to shoot in your lobby.');
    } else {
      const l = list('lift').filter((l) => l.cars.length > 1);
      if (l.length) {
        const r = pick(l);
        r.cars[0].off = 200;
        toast('A lift car is out of service for a few hours.', 6000, [r]);
      }
    }
  }
  for (const r of items.values()) {
    if (D[r.t].vis) closeDay(r);
    else r.today = 0;
    if (r.st) r.st = { now: [0, 0], last: r.st.now, hr: Array(24).fill(0) };
    sched(r, z);
  }
  S.served = S.nights = 0;
}
function midnight() {
  closeLifts(Math.floor((S.T - 1) / 1440) % 7 > 4 ? 1 : 0);
  let up = 0,
    rent = 0;
  for (const r of items.values()) {
    const d = D[r.t];
    if (d.shaft) up += liftUpkeep(r, Math.floor((S.T - 1) / 1440) % 7 > 4);
    else up += d.up || 0;
    if (d.rent && r.n) {
      rent += rentOf(r) * goodwill(r);
      earn(r, rentOf(r) * goodwill(r));
      if (daily(r) < rules().leave) {
        if (++r.bad > 1) {
          r.n = 0;
          r.in = 0;
          r.bad = 0;
          toast(`${d.n} on floor ${r.f} moved out. ${why(r)[0] || 'The waits were too long.'}`, 6000, [r]);
        }
      } else r.bad = 0;
    }
  }
  for (const r of items.values()) r.felt = null;
  closeIncome();
  book('Rent', rent);
  if (S.star === 1 && !pop() && S.cash < 100000) {
    book('One-offs', 100000); // nobody should be stuck on an empty lot with no money
    toast('The bank believes in you and advances $100,000. Get some tenants in.', 6000);
  }
  if (rent) sound('till', 0, 0.55);
  book('City taxes', -Math.round(rent * TAX[S.star]));
  book('Upkeep and wages', -up);
  if (rules().run) book('Cleaning and heating', -floorCost());
  if (S.cash < 0 && rules().debt) {
    book('Bank interest', Math.round(S.cash * rules().debt));
    toast(`You are overdrawn, and the bank charges ${rules().debt * 100}% a day.`, 6000);
  }
  S.last = S.led;
  S.hist.push(Object.values(S.led).reduce((a, b) => a + b, 0));
  if (S.hist.length > 30) S.hist.shift();
  S.days.push([
    Math.round(Object.entries(S.led).reduce((a, [k, v]) => (k === 'Building' ? a : a + v), 0)),
    pop(),
    appr(),
  ]);
  if (S.days.length > 14) S.days.shift();
  S.mood = S.felt[1] ? S.felt[0] / S.felt[1] : appr();
  S.felt = [0, 0];
  S.wasServed = S.served;
  S.wasNights = S.nights;
  dealNight(dayN() - 1);
  S.wl = S.w;
  S.w = hours();
  S.mods = S.mods.filter((m) => S.T < m.until);
  S.led = {};
  retimeAll();
  save();
}
function hourly() {
  routes = null;
  dirty = true;
  const h = Math.round(hour()),
    name = fame();
  for (const r of items.values()) if (r.cars) r.waits *= 0.93; // a bad reputation fades
  if (h >= 7 && h <= 20)
    for (const r of items.values())
      if (D[r.t].rent && !r.n && R() < [0.5, 0.34, 0.2][r.price] * name * interest(r) && reach(r)) {
        r.n = D[r.t].n0;
        census()[D[r.t].market].let += r.n;
        r.mood = 78;
        r.hungry = 0;
        r.bad = 0;
        popup.push({ r, t: 0 });
        soundAt('door', r.f, r.x, 0.6);
        if (isHome(r)) for (let i = 0; i < r.n; i++) at(S.T + rnd(1, 60), () => enter(r));
        else if (h < 13 && !wkend())
          for (let i = 0; i < r.n; i++) {
            at(S.T + rnd(1, 60), () => enter(r));
            at(dayN() * 1440 + rnd(16.8, 18.8) * 60, () => leave(r));
          }
      }
  if (h >= 8 && h <= 20) {
    talk();
    S.felt[0] += appr();
    S.felt[1]++;
    for (const r of items.values())
      if (D[r.t].rent && r.n) {
        r.felt ||= [0, 0];
        r.felt[0] += eff(r);
        r.felt[1]++;
      }
  }
  rate();
  milestones();
  if (h === 8) marketNews();
  if (h === 14) maybeAsk();
  guestHour(h);
  dealHour();
  alarmHour();
  sceneHour();
  if (h === 20) owners();
}
function clean() {
  for (const l of list('laundry')) {
    l.busy = l.busy || 0;
    /* a fixed number of tries: a cleaner who cannot set off must never be retried in the same moment */
    for (let tries = l.busy; tries < 3; tries++) {
      const r = stays()
        .filter((r) => r.dirty === 1 && route(l.f, l.x + 1, r.f, r.x + 1, true))
        .sort((a, b) => Math.abs(a.f - l.f) - Math.abs(b.f - l.f))[0];
      if (!r || hour() < 9 || hour() > 19) break;
      r.dirty = 2;
      l.busy++;
      trip(
        l.f,
        mid(l),
        r.f,
        mid(r),
        null,
        (ok) => {
          if (!ok) {
            l.busy--;
            if (live(r)) r.dirty = 1;
            return;
          }
          at(S.T + [0, 18, 30, 45][D[r.t].stay], () => {
            if (live(r)) r.dirty = 0;
            const o = live(r) ? r : l;
            trip(o.f, mid(o), l.f, mid(l), null, () => l.busy--, '#ffffff', 2);
          });
        },
        '#ffffff',
        2,
      );
    }
  }
}

/* ---------- mood and rating ---------- */
/* noise and greenery only change when something is built, so each room remembers its answer */
let rev = 0;
const remember = (key, fn) => (r) => {
  if (r[key + 'At'] !== rev) {
    r[key + 'At'] = rev;
    r[key] = fn(r);
  }
  return r[key];
};
const noise = remember('hush', (r) => {
  if (!D[r.t].quiet) return 0;
  let n = 0;
  for (const o of items.values()) {
    if (o.cars && o.t !== 'service' && o.lo <= r.f && o.hi >= r.f && o.x < r.x + r.w && o.x + 3 > r.x) n += 6; // a lift in front
    if (D[o.t].loud && Math.abs(o.f - r.f) < 2 && o.x < r.x + r.w + 3 && o.x + o.w + 3 > r.x) n += 14;
  }
  return Math.min(n, 36);
});
const green = remember('leaf', (r) => (list('garden').some((g) => Math.abs(g.f - r.f) < 3) ? 10 : 0));
/* the better homes and offices expect something in the tower */
const lacks = (r) => (D[r.t].needs && !list(D[r.t].needs).some(reach) ? 18 : 0);
function eff(r) {
  return clamp(
    r.mood -
      noise(r) +
      green(r) -
      lacks(r) -
      [-12, 0, 14][r.price] -
      (r.hungry || 0) -
      (r.bored || 0) -
      (r.smell || 0),
    0,
    100,
  );
}
function why(r) {
  const w = [];
  if (!reach(r)) w.push('Nobody can get here. ' + cutOff(r));
  if (r.mood < 55) w.push('People wait too long for lifts.');
  if (noise(r) > 13) w.push('It is noisy: a shop, café or restaurant is too close.');
  else if (noise(r)) w.push('A passenger lift runs past the door, which is a little noisy.');
  if ((r.hungry || 0) > 5) w.push('Nowhere to eat nearby.');
  if ((r.bored || 0) > 3) w.push('There is nothing to do: residents want a shop, a cinema or the like.');
  if (r.hot) w.push('It is on fire.');
  if (r.wet) w.push('Water is coming through the ceiling.');
  if (r.smell) w.push('It smells: rubbish is piling up on this floor.');
  if (lacks(r)) w.push(`They expect a ${D[D[r.t].needs].n.toLowerCase()} in the tower.`);
  if (D[r.t].stay > 1 && !list('rest').some(reach)) w.push('Guests expect a restaurant.');
  if (D[r.t].stay > 2 && !green(r)) w.push('Guests expect a winter garden within two floors.');
  if (r.price === 2) w.push('The price is high.');
  return w;
}
const stays = () => [...items.values()].filter((r) => D[r.t].stay);
/* what the better rooms are measured against */
const appeal = (r) => {
  const k = D[r.t].stay;
  return k < 2 ? 1 : (list('rest').some(reach) ? 1 : 0.5) * (k < 3 || green(r) ? 1 : 0.6);
};
const homes = () => [...items.values()].filter((r) => D[r.t].n0);
const pop = () => homes().reduce((a, r) => a + r.n, 0);
const appr = () => {
  const l = homes().filter((r) => r.n);
  return l.length ? Math.round(l.reduce((a, r) => a + eff(r) * r.n, 0) / l.reduce((a, r) => a + r.n, 0)) : 0;
};
/* kinds of tenant room and business that people can get to */
const mixed = () => KINDS().filter((t) => (D[t].market || D[t].vis) && list(t).some(reach)).length;
const meets = (g) =>
  pop() >= g.pop &&
  appr() >= (g.app || 0) &&
  (!g.mix || mixed() >= g.mix) &&
  (!g.has || list(g.has).some(reach)) &&
  (!g.visit || S.passed) &&
  S.vips >= (g.vips || 0) &&
  S.deals >= (g.deals || 0) &&
  S.done.length >= (g.miles || 0);
function rate() {
  if (scene()?.fixed) return;
  const g = nextGoal(),
    last = S.star === 5;
  if (!g) return;
  if (!meets(g)) {
    if (S.hold > 5)
      toast(
        `The ${last ? 'landmark' : S.star + 1 + '-star'} clock is back to zero: ${pop() < g.pop ? 'the population' : appr() < (g.app || 0) ? 'approval' : 'a requirement'} slipped.`,
      );
    S.hold = 0;
  } else if (++S.hold === 1 && g.hold)
    toast(
      `You meet every requirement for ${last ? 'landmark status' : S.star + 1 + ' stars'}. Keep it up for ${g.hold} hours.`,
      6000,
    );
  if (S.hold > (g.hold || 0)) {
    S.hold = 0;
    if (last) {
      S.landmark = 1;
      stale = true;
      sound('star');
      return menu('win');
    }
    S.star++;
    if (S.star === 2) S.nextAlarm = dayN() + 6;
    stale = true; // the lobby is refitted for every star
    if (S.star === 3) {
      S.wasteFrom = dayN() + 3;
      S.nextVip = dayN() + 4;
    }
    palette();
    sound('star');
    const nu = Object.values(D)
      .filter((d) => d.s === S.star)
      .map((d) => d.n.toLowerCase());
    toast(
      S.star === 5
        ? 'Five stars! Your tower is the finest address in the city, with a lobby to match.'
        : `${S.star} stars! Your lobby has been refitted, and you can now build: ${nu.join(', ')}.`,
      6000,
    );
    if (S.star === 5) menu('win');
  }
}
function advice() {
  if (S.alarm) {
    const l = openSpots();
    return [
      S.alarm.k === 'cut'
        ? 'Power is out. People use the lifts that still run, so expect queues until it is fixed.'
        : S.alarm.brig || list('guard').length
          ? 'Watch how long help takes to arrive: that is how good your lifts are.'
          : 'Nobody is coming to help. Call for it below, and build a security room before the next one.',
      l.map((s) => items.get(s.id)),
      ALARMS[S.alarm.k].n,
    ];
  }
  const it = [...items.values()],
    v = it.filter(
      (r) =>
        (D[r.t].n0 ||
          D[r.t].vis ||
          r.t === 'metro' ||
          r.t === 'laundry' ||
          r.t === 'waste' ||
          r.t === 'guard') &&
        !reach(r),
    ),
    c = v[0];
  if (c)
    return [
      `${D[c.t].n} on floor ${c.f < 0 ? 'B' + -c.f : c.f} cannot be reached. ${cutOff(c)}`,
      v,
      'Cannot be reached',
    ];
  const l = it.filter((r) => D[r.t].shaft).sort((a, b) => b.waits - a.waits)[0];
  const mt = list('metro')[0];
  if (mt && l && l.waits > 12 && metroShare(mt) < 0.3)
    return [
      `Too few lifts reach the metro, so most people squeeze in from the street. Extend more of them down to B${-mt.f}.`,
      [mt],
    ];
  if (S.star >= 3 && !hubs.size && topFloor() >= 16 && l && l.waits > 15)
    return [
      'The tower is tall enough for a sky lobby (J): put one around floor 10 to 15, run an express lift to it, and let shorter lifts take over from there.',
      lobbySpot(Math.min(15, topFloor())),
    ];
  if (
    l &&
    l.waits > 25 &&
    S.star > 1 &&
    !list('service').length &&
    list('cafe').length + list('shop').length + list('rest').length > 2
  )
    return [
      'Delivery trolleys take three places each in your passenger lifts. A service lift would free that space.',
      [l],
    ];
  if (S.star > 1 && S.nextAlarm < 1e5 && pop() >= 60 && !list('guard').length)
    return [
      'Fires, burst pipes and power cuts can happen from now on. Build a security room (0), so guards can deal with them.',
      lobbySpot(),
    ];
  if (S.star >= 3 && !list('waste').length)
    return [
      wasteOn()
        ? 'Rubbish is piling up. Build a waste room below the lobby and run a lift down to it.'
        : `From day ${S.wasteFrom + 1}, rooms produce rubbish. Build a waste room below the lobby and run a lift down to it.`,
      lobbySpot(),
    ];
  if (smelly > 2)
    return [
      `${smelly} rooms smell of rubbish. Porters work from 21:00: give them a service lift with cars running at night, or another waste room.`,
      it.filter((r) => (r.junk || 0) >= FULL).sort((a, b) => b.junk - a.junk),
      'Smells of rubbish',
    ];
  const slow = badLifts();
  if (slow.length && slow[0].wait >= slowAt(slow[0].r) * 2) return liftHint(slow);
  if (S.visit)
    return [
      `The inspector comes on day ${S.visit + 1} at 10:00. She judges lifts, noise, cleanliness and food.`,
    ];
  const vp = vipNow();
  if (vp)
    return [
      `${vp.n} arrives on day ${S.vip.day + 1} at 16:00 and needs a clean ${vp.tier === 3 ? 'sky suite' : 'suite'}.`,
      stays()
        .filter((r) => r.hold || D[r.t].stay >= vp.tier)
        .sort((a, b) => (b.hold || 0) - (a.hold || 0)),
      'Fit for a VIP',
    ];
  if (S.cash < 0)
    return [
      'You are overdrawn. Idle lift cars, empty floors and quiet businesses all cost money: trim them, or make tenants happier so they pay in full.',
    ];
  const sour = it.filter((r) => r.n && D[r.t].rent && goodwill(r) < 0.8);
  if (sour.length > 5)
    return [
      `${sour.length} tenants are unhappy enough to pay less than full rent. Objectives lists what bothers them.`,
      byMood(sour),
      'Paying less',
    ];
  if (fame() < 0.6)
    return [
      'Your tower has a bad name, so empty rooms fill slowly and fewer visitors come. A week or two of good approval mends it.',
    ];
  const dr = it.filter((r) => r.dirty === 1);
  if (dr.length > 3 && hour() > 14)
    return [`${dr.length} hotel rooms are still dirty. Add housekeeping.`, dr, 'Still dirty'];
  const hungry = it.filter((r) => r.hungry > 6).sort((a, b) => b.hungry - a.hungry);
  if (hungry.length)
    return [
      'Workers cannot find lunch: every café and restaurant is full. Build another.',
      hungry,
      'Nowhere to eat',
    ];
  const full = byKind().filter((b) => b.k === 'over')[0];
  if (full)
    return [
      `Your ${D[full.t].n.toLowerCase()} trade is overcrowded: about ${Math.round(full.away)} people a day turned away from each. Build another.`,
      full.l,
      'Overcrowded',
    ];
  const bored = it.filter((r) => r.n && r.bored > 3);
  if (bored.length > 2)
    return ['Residents have nothing to do. A shop or a cinema would help.', bored, 'Nothing to do'];
  const n = it.filter((r) => r.n && D[r.t].rent && eff(r) < rules().leave + 8);
  if (n.length)
    return [`${D[byMood(n)[0].t].n} on floor ${n[0].f} is unhappy. ${why(n[0])[0] || ''}`, n, 'Unhappy'];
  if (S.star === 1) {
    if (!built[row(0)].some((v) => v))
      return ['Start with a lobby: pick Lobby (F) and drag along the street. About 30 tiles is plenty.'];
    if (!list('lift').length && ![...items.values()].some((r) => isStair(r.t)))
      return ['Now a lift: pick Lift (L), press on the lobby and drag up two or three floors.'];
    if (list('office').length < 3)
      return ['Time for tenants: pick Office (O) and drag along floor 1 beside the lift.'];
    if (!list('cafe').length) return ['Staff need lunch: put a Café (C) in the lobby.'];
  }
  if (S.star === 1 && S.cash > 60000) {
    if (list('office').length < 6)
      return [
        `First steps: pick Office, then drag along floor 2 or 3 beside the lift. Each one brings 8 people and ${money(D.office.rent * rules().pay)} a day.`,
      ];
    if (list('lift').every((l) => l.cars.length < 2))
      return [
        'Next: click the lift shaft and add a second car, so the morning rush does not queue.',
        list('lift'),
      ];
    if (!items.size || ![...items.values()].some(isHome))
      return [
        'The city only wants so many offices. Now add apartments or studio flats: residents bring in more firms, and firms bring in more residents.',
      ];
  }
  const mh = marketHint();
  if (mh) return mh;
  if (S.star === 1)
    return ['Demand is met for now. Check Demand for the week ahead, and save up for the next rise.'];
  return ['All running smoothly. Rent is paid at midnight.'];
}

/* ---------- simulation clock ---------- */
function step(dt) {
  const a = Math.floor(S.T);
  S.T += dt;
  const b = Math.floor(S.T);
  for (let m = a + 1; m <= b; m++) {
    if (m % 1440 === 0) {
      midnight();
      newDay();
    }
    if (m % 60 === 0) {
      hourly();
    }
    if (m % 10 === 0) {
      clean();
      rounds();
      watchLifts();
      alarmTick();
      dirty = true; // refresh routes so new queues count
    }
    const l = ev.get(m);
    if (l) {
      ev.delete(m);
      for (const f of l) f();
    }
  }
  if (dirty) graph();
  for (const r of items.values()) if (r.cars) for (const c of r.cars) stepCar(r, c, dt);
  for (const p of agents) if (!p.dead) stepAgent(p, dt);
  if (agents.some((p) => p.dead)) agents = agents.filter((p) => !p.dead);
}

/* ---------- building ---------- */
function supported(f, x, w) {
  for (let i = x; i < x + w; i++) {
    if (f > 0) {
      if (!B(f - 1, i)) return false;
      const o = items.get(O(f - 1, i));
      if (o && o.t === 'obs') return false;
    }
    if (f < 0 && !B(f + 1, i)) return false;
  }
  return true;
}
function free(f, x, w, me = 0, on = occ) {
  if (f < LO || f > HI) return false;
  for (let i = x; i < x + w; i++) if (on[row(f)][i] && on[row(f)][i] !== me) return false;
  return true;
}
let swap = false; // building over: a new room replaces whatever rooms are in its way
const salvage = (r) => Math.round(D[r.t].c * 0.4);
const bare = (f, x, w) => {
  let n = 0;
  for (let i = x; i < x + w; i++) if (!B(f, i)) n++;
  return n * (f ? SLAB : LOBBY);
};
/* building high costs more: 4% per floor above the fifth */
const priceAt = (t, f) => Math.round((D[t].c * (1 + 0.04 * Math.max(0, f - 5, -f - 3))) / 100) * 100;
/* missing tiles, three at most on each side, between a new room and the rest of its floor */
function gaps(f, x, w) {
  const out = [];
  if (!f) return out;
  for (const [from, dir] of [
    [x - 1, -1],
    [x + w, 1],
  ]) {
    const hole = [];
    let i = from;
    while (hole.length < 4 && i >= 0 && i < W && !B(f, i) && supported(f, i, 1)) {
      hole.push(i);
      i += dir;
    }
    if (hole.length && hole.length < 4 && B(f, i)) out.push(...hole);
  }
  return out;
}
/* why a room cannot be reached: a hole in the floor, or no lift or stairs at all */
const cutOff = (r) =>
  [...items.values()].some((o) =>
    o.cars ? stops(o, r.f) : isStair(o.t) && (o.f === r.f || o.f + 1 === r.f),
  )
    ? 'There is a gap in the floor: fill it with Bare floor (B).'
    : 'Extend a lift or add stairs.';
function check(t, f, x, gone) {
  const d = D[t],
    w = d.w || 1;
  let c = d.cell ? d.c : priceAt(t, f) + bare(f, x, w);
  const over = [],
    no = (e) => ({ e, c, over });
  const [x0, x1] = scene()?.lot || [0, W - 1];
  if (x < x0 || x + w - 1 > x1) return no('That is past the edge of your lot.');
  if (banned(t)) return no(`${d.n} is not allowed in this scenario.`);
  if (f < LO || f > HI) return no('That is as far as you can build.');
  if (d.cell) {
    if (t === 'lobby' && f) return no('Lobby goes at street level. Higher up, use Sky lobby.');
    if (t === 'sky' && f < SKYMIN) return no(`A sky lobby belongs on floor ${SKYMIN} or higher.`);
    if (t === 'slab' && !f) return no('Use lobby at street level.');
    const o = t !== 'slab' && items.get(O(f, x));
    if (o) {
      if (!swap) return no('Something is in the way. Hold Shift to build over it.');
      over.push(o);
      c = (B(f, x) === 2 ? 0 : d.c) - (gone?.has(o) ? 0 : salvage(o)); // the floor under a shop may be lobby already
    } else if (B(f, x) && !(t === 'sky' && B(f, x) === 1)) return no('Already built.'); // bare floor can be upgraded
  } else {
    if (d.fmin !== undefined && f < d.fmin)
      return no(d.fmin > 1 ? `This needs floor ${d.fmin} or higher.` : 'This belongs above the street.');
    if (d.fmax !== undefined && f > d.fmax) return no('This belongs in the basement.');
    if (d.uniq && list(t).length) return no('You already have one.');
    if (!free(f, x, w, 0, layer(t))) {
      if (isWay(t)) return no('Another lift or staircase is in the way.');
      if (!swap) return no('Something is in the way. Hold Shift to build over it.');
      for (let i = x; i < x + w; i++) {
        const o = items.get(O(f, i));
        if (!o || over.includes(o)) continue;
        if (o.t === t && o.x === x) return no('Already built.');
        over.push(o);
        if (!gone?.has(o)) c -= salvage(o);
      }
    }
    if (t === 'obs')
      for (let i = x; i < x + w; i++) if (B(f + 1, i)) return no('Nothing may stand above it.');
    if (isStair(t)) {
      if (f >= HI) return no('That is as far as you can build.');
      c += bare(f + 1, x, 3);
    }
  }
  if (!supported(f, x, w)) return no(f > 0 ? 'It needs floor underneath.' : 'Dig down from the floor above.');
  if (!d.cell && !isWay(t)) c += gaps(f, x, w).length * SLAB;
  return { c, over };
}
function plan(t, p) {
  const d = D[t],
    out = [];
  if (!p) return out;
  const w = d.w || 1;
  if (d.shaft) {
    const ex = items.get(WAY(p.f0, p.cx0));
    let r = ex && ex.t === t ? ex : null,
      x = r ? r.x : clamp(p.cx0 - 1, 0, W - 3),
      lo,
      hi,
      c = 0,
      e;
    if (r) {
      lo = r.lo;
      hi = r.hi;
      if (p.f1 > hi) hi = p.f1;
      else if (p.f1 < lo) lo = p.f1;
      else if (p.f0 === hi) hi = Math.max(p.f1, lo + 1);
      else if (p.f0 === lo) lo = Math.min(p.f1, hi - 1);
    } else {
      lo = Math.min(p.f0, p.f1);
      hi = Math.max(p.f0, p.f1);
      if (lo === hi) hi++;
      c = d.c;
    }
    lo = Math.max(lo, LO);
    hi = Math.min(hi, HI);
    if (hi - lo > d.span) e = `A ${d.n.toLowerCase()} reaches ${d.span} floors.`;
    if ((lo > 0 && !supported(lo, x, 3)) || (hi < 0 && !supported(hi, x, 3)))
      e = 'The shaft must start from a built floor.';
    for (let f = lo; f <= hi; f++) {
      if (!free(f, x, 3, r ? r.id : 0, way)) e = 'Another lift or staircase is in the way.';
      const u = items.get(O(f - 1, x + 1));
      if (u && u.t === 'obs') e = 'Nothing may stand above it.';
      if (!r || f < r.lo || f > r.hi) c += 4000 + (free(f, x, 3) ? 0 : 3000); // more to cut through a finished room
      c += bare(f, x, 3);
    }
    return [{ t, x, f: lo, lo, hi, w: 3, c, e, r }];
  }
  /* an escalator started on a staircase upgrades it, and every other one the drag passes */
  if (t === 'escalator' && items.get(WAY(p.f0, p.cx0))?.t === 'stairs') {
    for (let f = Math.min(p.f0, p.f1); f <= Math.max(p.f0, p.f1); f++) {
      const r = items.get(WAY(f, p.cx0));
      if (r?.t === 'stairs') out.push(upgrade(r));
    }
    return out;
  }
  const sx = w === 1 ? p.cx0 : clamp(Math.round(p.x0 - w / 2), 0, W - w),
    dir = p.cx1 >= p.cx0 ? 1 : -1,
    nx = w === 1 ? Math.abs(p.cx1 - p.cx0) + 1 : Math.floor(Math.abs(p.x1 - p.x0) / w + 0.35) + 1;
  let fs = [];
  for (let f = Math.min(p.f0, p.f1); f <= Math.max(p.f0, p.f1); f++) fs.push(f);
  if (p.f0 < 0 || p.f1 < 0) fs.reverse();
  if (d.uniq) fs = [p.f0];
  const virt = new Set(),
    gone = new Set();
  for (const f of fs)
    for (let i = 0; i < (d.uniq ? 1 : nx); i++) {
      const x = sx + i * w * dir;
      if (x < 0 || x + w > W) continue;
      const k = check(t, f, x, gone);
      if (k.e && /needs floor|Dig down/.test(k.e)) {
        let ok = true;
        for (let j = x; j < x + w; j++)
          if (!B(f - Math.sign(f), j) && !virt.has((f - Math.sign(f)) * 100 + j)) ok = false;
        if (ok) delete k.e;
      }
      if (!k.e) {
        for (let j = x; j < x + w; j++) virt.add(f * 100 + j);
        for (const o of k.over) gone.add(o);
      }
      out.push({ t, x, f, w, ...k });
    }
  return out;
}
/* the first time the tower reaches a new depth, the diggers find something */
const FINDS = [
  [0, 'Clay, and a very surprised mole.'],
  [8000, 'A biscuit tin of old banknotes.'],
  [0, 'Someone’s cellar wall. No cellar.'],
  [20000, 'A crate of sealed cider. A collector buys the lot.'],
  [15000, 'A brass diving helmet, far from any sea.'],
  [0, 'An underground stream, now politely redirected.'],
  [45000, 'The clock from the station that stood here. The museum pays well.'],
  [0, 'Bedrock. The foreman takes a photo.'],
  [60000, 'A seam of blue crystal, sold to a jeweller.'],
  [120000, 'A fossil as long as a bus. Two universities bid for it.'],
  [0, 'It is warm down here, and quiet.'],
  [90000, 'A vault with no door. Inside: silver spoons.'],
  [0, 'A smooth stone sphere. Nobody will say what it is.'],
  [150000, 'An uncut emerald the size of a fist.'],
  [400000, 'The bottom. A carved gold mask looks back at you.'],
];
function dig() {
  while (S.deep > LO && built[row(S.deep - 1)].some((v) => v)) {
    S.deep--;
    const [pay, what] = FINDS[-S.deep - 1];
    if (pay) book('One-offs', pay);
    toast(`Basement ${-S.deep}: ${what}${pay ? ' ' + money(pay) + '.' : ''}`, 5000, lobbySpot(S.deep));
  }
}
function commit(pl) {
  let n = 0,
    sum = 0,
    err;
  const add = [],
    gone = [],
    ups = [];
  for (const p of pl) {
    let cost = p.c;
    if (p.e) {
      err ||= p.e;
      continue;
    }
    if (p.c > S.cash) {
      err = 'You cannot afford that yet.';
      continue;
    }
    if (p.up) {
      turnInto(p.up, p.t);
      ups.push({ id: p.up.id, c: p.c });
    } else if (p.r) {
      const r = p.r;
      for (let f = r.lo; f <= r.hi; f++) for (let x = r.x; x < r.x + 3; x++) way[row(f)][x] = 0;
      r.lo = p.lo;
      r.hi = p.hi;
      r.f = p.lo;
      fill(r, r.id);
      for (const c of r.cars) {
        if (c.y > r.hi || c.y < r.lo) c.y = clamp(c.y, r.lo, r.hi);
        c.load = c.load.filter((a) => {
          if (stops(r, a.path[a.i].to)) return true;
          a.f = clamp(Math.round(c.y), r.lo, r.hi);
          reroute(a);
          return false;
        });
      }
      for (const k in r.q) if (!stops(r, +k)) delete r.q[k];
    } else if (D[p.t].cell) {
      for (const o of p.over || [])
        if (live(o)) {
          remove(o);
          gone.push(o);
        }
      built[row(p.f)][p.x] = D[p.t].cell;
      dirty = stale = true;
    } else {
      const k = D[p.t].shaft ? p : check(p.t, p.f, p.x);
      if (k.e) {
        err = k.e;
        continue;
      }
      cost = k.c;
      for (const o of k.over || []) {
        remove(o);
        gone.push(o);
      }
      if (!isWay(p.t)) for (const i of gaps(p.f, p.x, p.w)) built[row(p.f)][i] = 1;
      const kin = list(p.t);
      const r = mk(p.t, p.f, p.x, D[p.t].shaft ? { lo: p.lo, hi: p.hi } : {});
      if (kin.length && kin.every((o) => o.price === kin[0].price)) r.price = kin[0].price; // follow the house price
      add.push({ id: r.id, c: D[p.t].shaft ? D[p.t].c : priceAt(p.t, p.f) });
      if (D[p.t].vis || D[p.t].stay) sched(r, dayN() * 1440);
      if (r.cars) setAuto(r, true);
    }
    book('Building', -cost);
    sum += cost;
    n++;
  }
  if (add.length || gone.length || ups.length) undo.push({ add, gone, ups });
  for (const p of pl) if (D[p.t].shaft && !p.e) forgetNear(p.lo, p.hi);
  dig();
  if (n) sound(D[pl[0].t].cell ? 'slab' : isWay(pl[0].t) ? 'steel' : 'build');
  else if (err) {
    sound('nope');
    toast(err);
  }
  if (n && err === 'You cannot afford that yet.') toast('That is as many as you can afford.');
  ui();
}
function remove(r, silent) {
  rev++;
  fill(r, 0);
  items.delete(r.id);
  for (const c of r.cars || [])
    for (const a of c.load) {
      a.f = clamp(Math.round(c.y), r.lo, r.hi);
      reroute(a);
    }
  dirty = stale = true;
  if (sel === r.id) sel = 0;
}
function demolish(f, x) {
  const r = items.get(WAY(f, x)) || items.get(O(f, x)); // what is in front goes first
  if (r) {
    const back = salvage(r);
    remove(r);
    book('Building', back);
    sound('raze');
    undo.push({ del: r, back });
    toast(`${D[r.t].n} demolished. ${money(back)} recovered.`);
  } else if (B(f, x)) {
    const g = f < 0 ? f - 1 : f + 1,
      st = items.get(WAY(f - 1, x));
    if (f > 0 && B(f, x) === 2) {
      built[row(f)][x] = 1; // a sky lobby goes back to bare floor first
      dirty = stale = true;
      return ui();
    }
    if (B(g, x) || (f === 0 && B(-1, x))) return toast('Something rests on this floor.');
    if (st && isStair(st.t)) return toast(`${D[st.t].n} ${st.t === 'stairs' ? 'land' : 'lands'} here.`);
    built[row(f)][x] = 0;
    dirty = stale = true;
  }
  ui();
}
function restore(r) {
  for (let f = r.lo ?? r.f; f <= (r.hi ?? r.f); f++) if (!free(f, r.x, r.w, 0, layer(r.t))) return false;
  if (!supported(r.lo > 0 ? r.lo : r.hi < 0 ? r.hi : (r.lo ?? r.f) && r.f, r.x, r.w)) return false;
  r.in = 0;
  r.busy = r.claim = r.hold = 0;
  if (r.dirty) r.dirty = 1;
  if (r.cars) {
    r.q = {};
    r.cars.forEach((c) => {
      c.load = [];
      c.tg = null;
    });
  }
  items.set(r.id, r);
  fill(r, r.id);
  book('Building', -salvage(r));
  return true;
}
function doUndo() {
  const u = undo.pop();
  if (!u) return toast('Nothing to undo.');
  let missed = 0;
  if (u.add) {
    for (const a of u.add) {
      const r = items.get(a.id);
      if (r) {
        remove(r);
        book('Building', a.c);
      }
    }
    for (const a of u.ups) {
      const r = items.get(a.id);
      if (r) {
        turnInto(r, 'stairs');
        book('Building', a.c);
      }
    }
    for (const r of u.gone || []) if (!restore(r)) missed++;
  } else if (!restore(u.del)) missed++;
  if (missed) toast('Something else is there now.');
  sound('undo');
  ui();
}

/* ---------- save ---------- */
const KEY = 'storeys-save-1';
function dump() {
  return {
    v: 1,
    S: {
      T: Math.floor(S.T),
      cash: Math.round(S.cash),
      lv: S.lvl,
      rp: Math.round(S.rep * 10) / 10,
      fl: Object.entries(S.floors).flatMap(([f, o]) => (o.past.length ? [[+f, o.past]] : [])),
      star: S.star,
      last: S.last,
      led: S.led,
      hist: S.hist,
      won: S.won,
      mods: S.mods,
      done: S.done,
      days: S.days,
      w: S.w.map((h) => h.map(Math.round)),
      wl: S.wl.map((h) => h.map(Math.round)),
      sv: S.served,
      ni: S.nights,
      na: S.nextAsk,
      wf: S.wasteFrom,
      tk: S.took,
      vd: S.visit,
      ps: S.passed,
      mk: S.marks,
      nv: S.nextVip,
      vp: S.vip,
      vc: S.vips,
      de: S.deal,
      of: S.offer,
      ld: S.lastDeal,
      nd: S.nextDeal,
      dk: S.deals,
      md: Math.round(S.mood),
      ws: S.wasServed,
      wn: S.wasNights,
      bv: S.bestVip,
      lm: S.landmark,
      al: dumpAlarm(),
      an: S.nextAlarm,
      as: S.saved,
      ab: S.burnt,
      sc: S.scene,
      hl: S.hold,
      dp: S.deep,
      mt: dumpMarkets(),
      ad: S.ads,
      gr: S.grace,
    },
    lo: LO,
    g: built.map((a) => [...a].join('')),
    i: [...items.values()].map((r) => ({
      t: r.t,
      f: r.f,
      x: r.x,
      m: Math.round(r.mood),
      p: r.price,
      n: r.n,
      d: r.dirty ? 1 : 0,
      lo: r.lo,
      hi: r.hi,
      c: r.cars?.length,
      sc: r.sch,
      sk: r.skip,
      au: r.auto,
      sn: r.seen,
      wa: r.was,
      le: r.least || undefined,
      lg: r.cars && r.past?.length ? r.past : undefined,
      ic: r.inc?.length ? r.inc : undefined,
      gt: r.got ? Math.round(r.got) : undefined,
      st: r.st,
      bz: D[r.t].vis
        ? [r.past || [], [r.today || 0, r.away || 0, Math.round(r.earn || 0), r.peak || 0]]
        : undefined,
      j: r.junk ? Math.round(r.junk) : undefined,
      hd: r.held ? Math.round(r.held) : undefined,
    })),
  };
}
function save() {
  try {
    localStorage.setItem(S.scene ? SCENE_KEY : KEY, JSON.stringify(dump()));
    localStorage.setItem('storeys-now', S.scene ? 'scene' : '');
  } catch {}
}
const num = (v, a, b, d) => (Number.isFinite(+v) && v !== null ? clamp(+v, a, b) : d),
  ledg = (o) => {
    const r = {};
    for (const k of [
      'Rent',
      'Hotel nights',
      'Shops, food and leisure',
      'One-offs',
      'City taxes',
      'Recycling',
      'Upkeep and wages',
      'Cleaning and heating',
      'Repairs',
      'Advertising',
      'Bank interest',
      'Building',
    ])
      if (o && Number.isFinite(o[k])) r[k] = o[k];
    return r;
  };
function load(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.g) || !Array.isArray(o.i)) throw 0;
  blank();
  S.T = num(o.S.T, 0, 1e8, 390);
  S.cash = num(o.S.cash, -1e9, 1e12, 0);
  S.star = Math.round(num(o.S.star, 1, 5, 1));
  S.lvl = Math.round(num(o.S.lv, 0, 2, 1));
  S.rep = num(o.S.rp, 0, 100, 75);
  S.floors = {};
  S.last = ledg(o.S.last);
  S.led = ledg(o.S.led);
  S.hist = (o.S.hist || []).filter(Number.isFinite).slice(-30);
  const arr = (v) => (Array.isArray(v) ? v : []);
  S.mods = arr(o.S.mods)
    .slice(0, 12)
    .filter((m) => m && Object.hasOwn(MODS, m.k))
    .map((m) => ({ k: m.k, m: num(m.m, 0.3, 3, 1), until: num(m.until, 0, 1e8, 0) }));
  for (const v of arr(o.S.fl).slice(0, HI - LO + 1))
    S.floors[Math.round(num(arr(v)[0], LO, HI, 0))] = {
      log: null,
      past: arr(arr(v)[1])
        .slice(-5)
        .map((d) => [23, 1e4, 1e6, 1e6, 100, 1e6, 1].map((top, i) => Math.round(num(arr(d)[i], 0, top, 0)))),
    };
  const deal = (v) =>
    v && DEALS.some((d) => d.id === v.id)
      ? { id: v.id, goal: Math.round(num(v.goal, 1, 1e12, 1)), pay: Math.round(num(v.pay, 0, 1e9, 0)) }
      : null;
  S.offer = deal(o.S.of);
  offerUp = false;
  S.deal = deal(o.S.de);
  if (S.deal)
    Object.assign(S.deal, {
      from: num(o.S.de.from, 0, 1e6, 0),
      start: Math.round(num(o.S.de.start, 0, 1e6, dayN() + 1)),
      end: Math.round(num(o.S.de.end, 0, 1e6, dayN() + 5)),
      n: num(o.S.de.n, -1e12, 1e12, 0),
      bad: o.S.de.bad ? 1 : 0,
    });
  S.lastDeal = String(o.S.ld || '').slice(0, 12);
  S.nextDeal = Math.round(num(o.S.nd, 0, 1e6, dayN() + 2));
  S.deals = Math.round(num(o.S.dk, 0, 1e6, 0));
  S.mood = num(o.S.md, 0, 100, 0);
  S.wasServed = Math.round(num(o.S.ws, 0, 1e7, 0));
  S.wasNights = Math.round(num(o.S.wn, 0, 1e6, 0));
  S.bestVip = Math.round(num(o.S.bv, 0, 100, 0));
  S.landmark = o.S.lm ? 1 : 0;
  S.scene = loadScene(o.S.sc);
  S.market = loadMarkets(o.S.mt);
  for (const k in MARKETS) S.ads[k] = Math.round(num(o.S.ad?.[k], 0, dayN() + AD.days, 0));
  S.early = o.S.gr === undefined && !S.scene; // a tower from before demand gets a week to adjust
  S.grace = S.early ? dayN() + 7 : Math.round(num(o.S.gr, 0, dayN() + 7, 0));
  S.fresh = o.S.an === undefined && S.star > 1; // a tower from before emergencies
  S.nextAlarm = Math.round(num(o.S.an, 0, 1e7, dayN() + 5));
  S.saved = Math.round(num(o.S.as, 0, 1e6, 0));
  S.burnt = Math.round(num(o.S.ab, 0, 1e6, 0));
  S.done = MILES.map((m) => m.id).filter((i) => arr(o.S.done).includes(i));
  S.days = arr(o.S.days)
    .slice(-14)
    .map((d) => [num(d?.[0], -1e9, 1e9, 0), num(d?.[1], 0, 1e5, 0), num(d?.[2], 0, 100, 0)]);
  for (const k of ['w', 'wl'])
    S[k] = hours().map((h, i) => h.map((_, j) => num(arr(o.S[k])[i]?.[j], 0, 1e7, 0)));
  S.served = num(o.S.sv, 0, 1e6, 0);
  S.nights = num(o.S.ni, 0, 1e6, 0);
  S.nextAsk = num(o.S.na, 0, 1e6, dayN() + 1);
  /* saves from before waste and visits get three quiet days; towers past three stars keep their rating */
  S.news = o.S.wf === undefined && S.star >= 3;
  S.wasteFrom = Math.round(num(o.S.wf, 0, 1e6, dayN() + 3));
  S.took = num(o.S.tk, 0, 1e7, 0);
  S.visit = Math.round(num(o.S.vd, 0, 1e6, 0));
  S.passed = S.star > 3 || o.S.ps ? 1 : 0;
  S.marks = Array.isArray(o.S.mk) ? [0, 1, 2, 3].map((i) => Math.round(num(o.S.mk[i], 0, 100, 0))) : null;
  S.nextVip = Math.round(num(o.S.nv, 0, 1e6, dayN() + 3));
  S.vips = Math.round(num(o.S.vc, 0, 1e6, 0));
  if (S.visit && S.visit <= dayN() && hour() >= 10) S.visit = dayN() + 1; // a visit cut short by a reload is repeated
  const v = VIPS.find((v) => v.id === o.S.vp?.id),
    vd = Math.round(num(o.S.vp?.day, 0, 1e6, 0));
  if (v && (vd > dayN() || (vd === dayN() && hour() < 16))) S.vip = { id: v.id, day: vd };
  /* rows are counted from the lowest basement, which was 5 before towers could go deeper */
  const from = Math.round(num(o.lo, LO, 0, -5));
  S.deep = 0;
  o.g.forEach((s, i) => {
    const f = from + i;
    if (f > HI) return;
    for (let x = 0; x < W; x++) {
      built[row(f)][x] = num(s[x], 0, 2, 0);
      if (f < S.deep && built[row(f)][x]) S.deep = f;
    }
  });
  S.deep = Math.min(S.deep, Math.round(num(o.S.dp, LO, 0, 0)));
  S.hold = Math.round(num(o.S.hl, 0, 200, 0));
  const h = hour(),
    we = wkend();
  for (const r of o.i) {
    if (r.t === 'plant') S.cash += 90000; // power was removed from the game: refund old plants
    if (r.t === 'stairs' && r.es) r.t = 'escalator'; // escalators began as a mark on the stairs
    if (!Object.hasOwn(D, r.t) || D[r.t].cell) continue;
    const d = D[r.t],
      f = Math.round(num(r.f, LO, HI, 1)),
      x = Math.round(num(r.x, 0, W - d.w, 0)),
      e = {
        mood: num(r.m, 0, 100, 70),
        price: Math.round(num(r.p, 0, 2, 1)),
        n: Math.round(num(r.n, 0, d.n0 || 0, 0)),
        dirty: r.d ? 1 : 0,
        junk: num(r.j, 0, 200, 0),
        born: -1,
        held: num(r.hd, 0, 2000, 0),
      };
    if (d.shaft) {
      e.lo = Math.round(num(r.lo, LO, HI, 0));
      e.hi = Math.round(num(r.hi, e.lo, HI, e.lo + 1));
      e.nc = Math.round(num(r.c, 1, 8, 1));
      const old = Math.round(num(r.q, 0, 2, 0)); // saves from before timetables had one parking rule
      e.sch = PLANS.always().map((p, i) => [
        Math.round(num(arr(r.sc)[i]?.[0], 0, 3, old)),
        Math.round(num(arr(r.sc)[i]?.[1], 1, 8, 8)),
      ]);
      e.skip = arr(r.sk)
        .filter((f) => Number.isInteger(f) && f >= e.lo && f <= e.hi)
        .slice(0, Math.max(0, e.hi - e.lo - 1));
      loadTimes(r, e);
    }
    if (d.rent || d.fee) {
      e.inc = arr(r.ic)
        .slice(-7)
        .map((v) => Math.round(num(v, 0, 1e7, 0)));
      e.got = num(r.gt, 0, 1e7, 0);
    }
    if (d.shaft)
      e.past = arr(r.lg)
        .slice(-5)
        .map((v) => [
          Math.round(num(arr(v)[0], 0, 23, 0)),
          ...[1, 2, 3].map((i) => Math.round(num(arr(v)[i], 0, 1e6, 0))),
          Math.round(num(arr(v)[4], LO, HI, 0)),
          num(arr(v)[5], 0, 1, 0) ? 1 : 0,
          Math.round(num(arr(v)[6], 0, 100, 0)),
        ]);
    if (isStair(r.t) && r.st) {
      const n = (v, k) => Array.from({ length: k }, (_, i) => Math.round(num(arr(v)[i], 0, 1e6, 0)));
      e.st = { now: n(r.st.now, 2), last: n(r.st.last, 2), hr: n(r.st.hr, 24) };
    }
    if (d.vis) {
      const four = (v) => [0, 1, 2, 3].map((i) => Math.round(num(arr(v)[i], 0, 1e7, 0)));
      e.past = arr(arr(r.bz)[0]).slice(-5).map(four);
      [e.today, e.away, e.earn, e.peak] = four(arr(r.bz)[1]);
    }
    let bad = false;
    for (let g = e.lo ?? f; g <= (e.hi ?? f); g++) if (!free(g, x, d.w, 0, layer(r.t))) bad = true;
    if (bad) continue;
    const q = mk(r.t, f, x, e);
    if (q.n)
      q.in =
        isHome(r)
          ? h < 8 || h > 18 || we
            ? q.n
            : 1
          : d.stay
            ? h < 9 || h > 20
              ? q.n
              : 0
            : h > 9 && h < 17.5 && !we
              ? q.n
              : 0;
  }
  dirty = stale = true;
  loadAlarm(o.S.al);
  graph();
  sniff();
  for (const r of items.values()) sched(r, dayN() * 1440);
  palette();
}
/* a new tower is an empty lot, a budget and a crane */
function starter() {
  const lvl = S?.lvl ?? 1;
  blank();
  S.lvl = lvl; // a new tower keeps the difficulty you chose
  graph();
  palette();
  S.last = {};
}
