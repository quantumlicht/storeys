'use strict';
/* What each lift needs: more cars, a better timetable, another shaft, or nothing at all.
   r.log is today by the hour: [minutes waited, boardings, longest queue, the floor it was on, cars busy, cars running].
   r.past keeps the worst hour of up to five days: [hour, average wait, boardings, queue, floor, weekend, busiest %]. */
const SLOW = 15, // minutes in the worst hour before a lift counts as struggling; staff lifts get twice that
  slowAt = (r) => SLOW * (r.t === 'service' ? 2 : 1);
const lifts = () => [...items.values()].filter((r) => r.cars);
const liftLog = (r) => (r.log ||= Array.from({ length: 24 }, () => [0, 0, 0, r.lo, 0, 0]));
function logRide(r, wait) {
  const h = liftLog(r)[Math.floor(hour())];
  h[0] += wait;
  h[1]++;
}
/* every ten minutes: how long the queues are, and how many cars have work */
function watchLifts() {
  const i = Math.floor(hour());
  for (const r of lifts()) {
    const h = liftLog(r)[i],
      run = running(r);
    for (const f in r.q) {
      const n = r.q[f].u.length + r.q[f].d.length;
      if (n > h[2]) {
        h[2] = n;
        h[3] = +f;
      }
    }
    h[4] += Math.min(run, r.cars.filter((c) => c.load.length || c.tg !== null).length);
    h[5] += run;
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
  }
}
/* old figures say nothing about a lift that has just changed */
const forget = (r) => {
  r.past = [];
  r.log = null;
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
      run = clamp((r.sch?.[period(h) + (we ? 4 : 0)] || [0, 8])[1], 1, n),
      when = `around ${h}:00${we ? ' at weekends' : ''}`,
      o = { wait, floor, when };
    if (run < n)
      return {
        ...o,
        k: 'duty',
        name: 'Cars parked',
        tip: `Only ${run} of ${n} cars run then. Change its timetable.`,
      };
    if (n > 7)
      return {
        ...o,
        k: 'shaft',
        name: 'Needs another shaft',
        tip: 'It has all 8 cars and is still slow. Build another lift nearby, or switch some of its stops off.',
      };
    /* what one car carried in that hour tells how many more would clear the queue */
    const add = clamp(Math.ceil((queue * n) / Math.max(boards, n)), 1, 8 - n);
    return { ...o, k: 'cars', add, name: 'Not enough cars', tip: `Add ${add} ${add > 1 ? 'cars' : 'car'}.` };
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
