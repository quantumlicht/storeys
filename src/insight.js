'use strict';
/* What each lift needs: more cars, a better timetable, another shaft, or nothing at all.
   r.log is today by the hour: [minutes waited, boardings, longest queue, the floor it was on, cars busy, cars running].
   r.past keeps the worst hour of up to five days: [hour, average wait, boardings, queue, floor, weekend, busiest %]. */
const SLOW = 15, // minutes in the worst hour before a lift counts as struggling; staff lifts get twice that
  slowAt = (r) => SLOW * (r.t === 'service' ? 2 : 1);
const lifts = () => [...items.values()].filter((r) => r.cars);
const liftLog = (r) => (r.log ||= Array.from({ length: 24 }, () => [0, 0, 0, r.lo, 0, 0]));
/* the same by storey, passengers only. S.floors[f] = { log: 24 hours of [minutes, boardings, going up, gave up, longest
   queue], past: up to five days of [hour, average wait, boardings, queue, % going up, gave up, weekend] } */
const floorLog = (f) => {
  const o = (S.floors[f] ||= { log: null, past: [] });
  return (o.log ||= Array.from({ length: 24 }, () => [0, 0, 0, 0, 0]));
};
function logFloor(a, up, gaveUp) {
  if (a.staff) return;
  const h = floorLog(a.f)[Math.floor(hour())];
  h[0] += a.w0;
  h[1]++;
  if (up) h[2]++;
  if (gaveUp) h[3]++;
}
function floorDay(f, weekend) {
  const l = S.floors[f].log;
  let at = -1,
    worst = -1;
  l?.forEach(([m, n], h) => {
    if (n >= 5 && m / n > worst) {
      worst = m / n;
      at = h;
    }
  });
  if (at < 0) return null;
  const [, n, up, gone, q] = l[at];
  return [at, Math.round(worst), n, q, Math.round((up / n) * 100), gone, weekend];
}
function logRide(r, wait, up) {
  const h = liftLog(r)[Math.floor(hour())],
    t = tallyNow(r);
  h[0] += wait;
  h[1]++;
  if (!t) return;
  t[0] += wait;
  t[1]++;
  if (up) t[2]++;
}
/* every ten minutes: how long the queues are, and how many cars have work */
function watchLifts() {
  const i = Math.floor(hour()),
    at = {};
  for (const r of lifts()) {
    const h = liftLog(r)[i],
      run = running(r),
      busy = Math.min(run, r.cars.filter((c) => c.load.length || c.tg !== null).length),
      t = tallyNow(r);
    for (const f in r.q) {
      const n = r.q[f].u.length + r.q[f].d.length;
      if (r.t !== 'service') at[f] = (at[f] || 0) + n;
      if (n > h[2]) {
        h[2] = n;
        h[3] = +f;
      }
    }
    h[4] += busy;
    h[5] += run;
    if (t) t[3] = Math.max(t[3], busy);
  }
  for (const f in at)
    if (at[f]) {
      const h = floorLog(f)[i];
      h[4] = Math.max(h[4], at[f]);
    }
}
function digest(r, weekend) {
  if (!r.log) return null;
  let at = -1,
    worst = -1,
    busy = 0,
    any = 0;
  r.log.forEach(([m, n, , , b, c], h) => {
    any += n;
    if (c && n) busy = Math.max(busy, b / c);
    if (n >= 5 && m / n > worst) {
      worst = m / n;
      at = h;
    }
  });
  if (at < 0) return any ? [0, 0, 0, 0, r.lo, weekend, Math.round(busy * 100)] : null;
  const [, n, q, f] = r.log[at];
  return [at, Math.round(worst), n, q, f, weekend, Math.round(busy * 100)];
}
function closeLifts(weekend) {
  for (const r of lifts()) {
    const d = digest(r, weekend);
    if (d) r.past = [...(r.past || []), d].slice(-5);
    r.log = null;
    closeTally(r, weekend);
  }
  for (const f in S.floors) {
    const o = S.floors[f],
      d = floorDay(f, weekend);
    if (d) o.past = [...o.past, d].slice(-5);
    o.log = null;
    if (!o.past.length) delete S.floors[f];
  }
}
/* old figures say nothing about a lift that has just changed. slots: only those parts of its timetable did */
const forget = (r, slots = null) => {
  r.past = [];
  r.log = null;
  remeasure(r, slots || SLOTS);
  if (!slots) relearn(r);
  for (const f in S.floors) if (r.t !== 'service' && stops(r, +f)) delete S.floors[f];
};
const forgetNear = (lo, hi) => {
  for (const r of lifts()) if (r.lo <= hi && r.hi >= lo) forget(r);
};
const flo = (f) => (f === 0 ? 'G' : f < 0 ? 'B' + -f : String(f)),
  side = (r) => (r.x < W / 3 ? 'left' : r.x < (W * 2) / 3 ? 'middle' : 'right'),
  liftName = (r) => `${D[r.t].n}, ${side(r)}, floors ${flo(r.lo)} to ${flo(r.hi)}`;
/* k: cars, duty, shaft, spare, good or new */
function liftCheck(r) {
  const today = digest(r, wkend() ? 1 : 0),
    days = [...(r.past || []), ...(today ? [today] : [])],
    n = r.cars.length;
  const w = days.sort((a, b) => b[1] - a[1])[0];
  if (w && w[1] >= slowAt(r)) {
    const [h, wait, boards, queue, floor, we] = w,
      slot = slotAt(h, we),
      run = runAt(r, slot),
      when = `around ${h}:00${we ? ' at weekends' : ''}`,
      o = { wait, floor, when };
    if (run < n)
      return {
        ...o,
        k: 'duty',
        slot,
        name: 'Cars parked',
        tip: `Only ${run} of ${n} cars run then. ${r.auto ? 'Automatic will run them all from midnight, or you can now.' : 'Run them all.'}`,
      };
    if (n > 7)
      return {
        ...o,
        k: 'shaft',
        name: 'Needs another shaft',
        tip: 'It has all 8 cars and is still slow. Build another lift nearby, or switch some of its stops off.',
      };
    /* what one car carried in that hour tells how many more would clear the queue */
    const need = Math.max(1, Math.ceil((queue * n) / Math.max(boards, n))),
      add = Math.min(need, 8 - n),
      short = need > add; // a full shaft will not be enough
    return {
      ...o,
      k: 'cars',
      add,
      short,
      name: 'Not enough cars',
      tip: `Add ${add} ${add > 1 ? 'cars' : 'car'}${short ? ', and plan another shaft: even 8 will not clear this queue' : ''}.`,
    };
  }
  const past = (r.past || []).filter((d) => !d[5]);
  if (!w || !past.length)
    return { k: 'new', wait: w?.[1] || 0, name: 'Too early to say', tip: 'Check back after a full weekday.' };
  const busy = Math.max(...days.map((d) => d[6])) / 100;
  if (n > 1 && past.length > 1 && w[1] < 4 && busy * n < n - 1) {
    const keep = Math.max(1, Math.ceil(busy * n));
    if (keep < n)
      return {
        k: 'spare',
        wait: w[1],
        name: 'Cars to spare',
        tip: `${keep} of ${n} ${keep > 1 ? 'cars have' : 'car has'} been enough at the busiest hour.`,
      };
  }
  return { k: 'good', wait: w[1], when: `around ${w[0]}:00`, name: 'Fine', tip: '' };
}
const TROUBLE = ['cars', 'duty', 'shaft'];
const badLifts = () =>
  lifts()
    .map((r) => ({ r, ...liftCheck(r) }))
    .filter((l) => TROUBLE.includes(l.k))
    .sort((a, b) => b.wait - a.wait);

/* ---------- where a message points: rooms, or a plain spot such as { f, x, w } ---------- */
const lobbySpot = (f = 0) => {
  const l = [...built[row(f)]].flatMap((v, x) => (v ? [x] : []));
  return l.length ? [{ f, x: clamp(((l[0] + l.at(-1)) >> 1) - 5, 0, W - 10), w: 10 }] : [];
};
const byMood = (l) => l.sort((a, b) => eff(a) - eff(b));
const tenants = (test) => byMood(homes().filter((r) => r.n && test(r)));
/* the goal card's hint: [what to say, where to look, a short name for the list] */
function liftHint(l) {
  const r = l[0],
    same = l.filter((o) => o.k === r.k),
    n = same.length,
    where = `near the ${side(r.r)}`;
  return [
    r.k === 'cars'
      ? `${n > 1 ? `${n} lifts do not have enough cars. The worst, ${where}, keeps` : `The lift ${where} does not have enough cars. It keeps`} people waiting ${r.wait} minutes ${r.when}. ${r.tip}`
      : `The lift ${where} keeps people waiting ${r.wait} minutes ${r.when}. ${r.tip}`,
    same.map((o) => o.r),
    { cars: 'Not enough cars', duty: 'Cars parked', shaft: 'Needs another shaft' }[r.k],
  ];
}

/* ---------- revenue density: what a room takes in a day for each floor cell it fills ----------
   r.got adds up today; r.inc keeps up to seven full days, so weekends count in proportion */
const earns = (r) => !!(D[r.t].rent || D[r.t].fee),
  earn = (r, v) => {
    r.got = (r.got || 0) + v;
  };
function closeIncome() {
  for (const r of items.values()) {
    if (!earns(r)) continue;
    if (r.born !== dayN() - 1) r.inc = [...(r.inc || []), Math.round(r.got || 0)].slice(-7); // skip the day it was built
    r.got = 0;
  }
}
const mean7 = (r) => r.inc.reduce((a, v) => a + v, 0) / r.inc.length,
  dense = (r) => (r.inc?.length ? mean7(r) / r.w : null);
/* income less taxes, upkeep and cleaning; lifts and shared floors are not charged to anyone */
const netOf = (r) => mean7(r) * (D[r.t].rent ? 1 - TAX[S.star] : 1) - (D[r.t].up || 0) - rules().run * r.w;
function densityByType() {
  const m = new Map();
  for (const r of items.values()) if (earns(r) && r.inc?.length) m.set(r.t, [...(m.get(r.t) || []), r]);
  return [...m]
    .map(([t, l]) => {
      const cells = l.length * D[t].w,
        net = l.reduce((a, r) => a + netOf(r), 0),
        cost = l.reduce((a, r) => a + priceAt(t, r.f), 0);
      return {
        t,
        l,
        per: l.reduce((a, r) => a + mean7(r), 0) / cells,
        net: net / cells,
        back: net > 0 ? Math.ceil(cost / net) : 0,
      };
    })
    .sort((a, b) => b.per - a.per);
}
/* every built floor from the bottom up, empty cells included, and what holds a weak one back */
function densityByFloor() {
  const by = new Map();
  for (const r of items.values()) if (!isWay(r.t)) by.set(r.f, [...(by.get(r.f) || []), r]);
  const out = [];
  for (let f = LO; f <= HI; f++) {
    const cells = [...built[row(f)]].flatMap((v, x) => (v ? [x] : [])),
      l = by.get(f) || [];
    if (!cells.length) continue;
    const used = l.reduce((a, r) => a + r.w, 0),
      empty = Math.round((1 - Math.min(1, used / cells.length)) * 100),
      vacant = l.filter((r) => D[r.t].rent && !r.n).length,
      idle = l.filter((r) => !earns(r)).length,
      sad = l.filter((r) => r.n && D[r.t].rent && goodwill(r) < 0.9).length;
    out.push({
      f,
      x: cells[0],
      w: cells.at(-1) - cells[0] + 1,
      per: l.reduce((a, r) => a + (r.inc?.length ? mean7(r) : 0), 0) / cells.length,
      known: l.some((r) => r.inc?.length),
      open: f < 1 || hubs.has(f), // lobbies and basements are not there to earn
      why:
        empty > 25
          ? `${empty}% of it is empty floor.`
          : vacant
            ? `${vacant} ${vacant > 1 ? 'rooms are' : 'room is'} vacant.`
            : sad
              ? `${sad} unhappy ${sad > 1 ? 'tenants pay' : 'tenant pays'} less than full rent.`
              : idle
                ? `${idle} ${idle > 1 ? 'rooms are' : 'room is'} there for comfort or upkeep, not income.`
                : '',
    });
  }
  return out;
}
/* five shades of one color; the top one starts where the best tenth of rooms begins */
const SHADES = ['#d3e6f5', '#97c4e6', '#5b9fd6', '#2a6cb0', '#133d70'];
function shadeStep() {
  const l = [...items.values()]
    .map(dense)
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (!l.length) return 0;
  const raw = l[Math.floor((l.length - 1) * 0.9)] / 4,
    p = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  return Math.max(10, Math.ceil(raw / p - 0.001) * p);
}

/* ---------- bottlenecked storeys: where people queue, when, which way, and why ---------- */
const liftsAt = (f) => lifts().filter((r) => r.t !== 'service' && stops(r, f));
function floorCheck(f) {
  const o = S.floors[f];
  if (!o) return null;
  const now = floorDay(f, wkend() ? 1 : 0),
    w = [...o.past, ...(now ? [now] : [])].sort((a, b) => b[1] - a[1])[0];
  if (!w) return null;
  const [h, wait, boards, queue, up, gone, we] = w;
  return {
    f: +f,
    wait,
    boards,
    queue,
    gone,
    when: `around ${h}:00${we ? ' at weekends' : ''}`,
    way: f <= 0 ? '' : up > 70 ? 'mostly going up' : up < 30 ? 'mostly going down' : 'going both ways',
    lost: wait * Math.max(boards, queue), // everyone's minutes, which is how storeys are ranked
  };
}
const floorChecks = () =>
  Object.keys(S.floors)
    .map((f) => floorCheck(f))
    .filter(Boolean);
const jams = () =>
  floorChecks()
    .filter((c) => c.wait >= SLOW && liftsAt(c.f).length)
    .sort((a, b) => b.lost - a.lost);
/* the lifts to blame come first; k decides which advice is given */
function jamCause(c) {
  const l = liftsAt(c.f).map((r) => ({ r, ...liftCheck(r) })),
    n = l.length,
    of = (k) => l.filter((v) => v.k === k),
    some = (v) =>
      n === 1
        ? 'The only lift that stops here'
        : `${v.length === n ? (n === 2 ? 'Both' : `All ${n}`) : `${v.length} of the ${n}`} lifts that stop here`,
    [cars, duty, full] = ['cars', 'duty', 'shaft'].map(of),
    order = [...cars, ...duty, ...full, ...l.filter((v) => !TROUBLE.includes(v.k))].map((v) => v.r);
  const add = cars.reduce((a, v) => a + v.add, 0);
  const say = cars.length
    ? `${some(cars)} ${cars.length > 1 ? 'need' : 'needs'} more cars: ${add} in all.${cars.some((v) => v.short) ? ' That will not be enough on its own, so plan another shaft too.' : ''}`
    : duty.length
      ? `${some(duty)} ${duty.length > 1 ? 'have' : 'has'} cars parked at that hour. Run them all.`
      : full.length
        ? `${some(full)} ${full.length > 1 ? 'have' : 'has'} all 8 cars and ${full.length > 1 ? 'are' : 'is'} still slow. Add another shaft${hubs.has(c.f) ? ' starting here' : ''}.`
        : n === 1
          ? 'Only one lift stops here. Let another one stop, or add stairs to the next floor.'
          : 'Its lifts cope on other floors, so cars probably arrive full. Set idle cars to spread out, or skip some stops.';
  return { say: (hubs.has(c.f) ? 'People change lifts here. ' : '') + say, lifts: order, parked: duty.map((v) => v.r) };
}
