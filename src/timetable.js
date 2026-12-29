'use strict';
/* Lift timetables that set themselves, and the figures that explain them. A slot is one of the eight in r.sch: four
   periods on weekdays, then the same four at weekends.
   r.auto: 1 when the timetable sets itself, every midnight.
   r.tally: today by period, [minutes waited, boardings, going up, most cars busy]; null for one only partly measured.
   r.seen[slot]: the last full measure since the lift changed, [average wait, boardings, % going up, most cars busy].
   r.was[slot]: the average wait before that change.
   r.least[slot]: the fewest cars Automatic may run, once it has learned that fewer are too slow. */
const RIDERS = 20, // boardings before a period says anything about direction
  CALM = 5, // average minutes over a period that Automatic accepts with cars parked; staff lifts get twice that
  SLOTS = [0, 1, 2, 3, 4, 5, 6, 7],
  slotAt = (h, weekend) => period(h) + (weekend ? 4 : 0),
  runAt = (r, i) => clamp(r.sch?.[i][1] ?? 8, 1, r.cars.length),
  entry = (r) => clamp(0, r.lo, r.hi),
  canAuto = () => !scene(); // scenarios stay by hand, as their medals were set that way

/* ---------- measuring ---------- */
/* a period that has begun without being measured does not count today; the night begins again at 21:00 */
const freshTally = (p) => (p === period() || (p < 3 && PERIODS[p][1] <= hour()) ? null : [0, 0, 0, 0]);
const tallyNow = (r) => (r.tally ||= [0, 1, 2, 3].map(freshTally))[period()];
function closeTally(r, weekend) {
  r.tally?.forEach((t, p) => {
    if (!t) return;
    const [m, n, up, busy] = t;
    (r.seen ||= Array(8).fill(null))[p + (weekend ? 4 : 0)] = n
      ? [Math.round(m / n), n, Math.round((up / n) * 100), busy]
      : [0, 0, 50, busy];
  });
  r.tally = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
}
/* the lift changed: keep the old waits to compare with, and measure these slots again */
function remeasure(r, slots, midnight = false) {
  for (const i of slots) {
    const s = r.seen?.[i];
    if (s) {
      (r.was ||= Array(8).fill(null))[i] = s[1] < 5 ? null : s[0];
      r.seen[i] = null;
    }
    if (!midnight && r.tally && i > 3 === wkend()) r.tally[i % 4] = freshTally(i % 4);
  }
}

/* ---------- choosing ---------- */
/* % of trips that start at the bottom, judged by who lives and works on the floors this lift serves */
function expectedUp(r, i) {
  if (r.t === 'service') return 50;
  const p = i % 4,
    we = i > 3;
  let up = 1,
    down = 1;
  for (const o of items.values()) {
    const n = D[o.t].n0;
    if (!n || o.f <= entry(r) || !stops(r, o.f)) continue;
    const work = isWork(o);
    if (work && we) continue;
    if (p === 0) work ? (up += n) : (down += n);
    else if (p === 2) work ? (down += n) : (up += n);
    else {
      up += n / 2;
      down += n / 2;
    }
  }
  return (up / (up + down)) * 100;
}
const upShare = (r, i) => (r.seen?.[i]?.[1] >= RIDERS ? r.seen[i][2] : expectedUp(r, i));
/* too slow on average, or at its worst hour of the last few days */
const slowSlot = (r, i) => {
  const s = r.seen?.[i];
  return (
    (s?.[1] >= 5 && s[0] > (CALM * slowAt(r)) / SLOW) ||
    !!r.past?.some((d) => d[1] >= slowAt(r) && slotAt(d[0], d[5]) === i)
  );
};
/* one more car than were ever busy at once */
const enough = (r, i) => Math.max(r.seen[i][3] + 1, r.least?.[i] || 1);
/* [parking, cars]. The margins are wider for what is already set, so it does not flip back and forth */
function suggest(r, i) {
  const up = upShare(r, i),
    [park, cars] = r.sch[i],
    n = r.cars.length,
    to = up > (park === 1 ? 57 : 65) ? 1 : up < (park === 2 ? 43 : 35) ? 2 : 0;
  if (slowSlot(r, i)) return [to, 8];
  const need = r.seen?.[i] ? enough(r, i) : n;
  return [to, need < runAt(r, i) ? need : cars];
}
function retime(r, midnight = false) {
  r.sch ||= PLANS.always();
  const changed = [],
    recount = [];
  for (const i of SLOTS) {
    const [park, cars] = suggest(r, i),
      old = r.sch[i];
    if (park === old[0] && cars === old[1]) continue;
    if (cars !== old[1]) {
      if (slowSlot(r, i) && runAt(r, i) < r.cars.length) (r.least ||= Array(8).fill(1))[i] = runAt(r, i) + 1;
      recount.push(i);
    }
    r.sch[i] = [park, cars];
    changed.push(i);
  }
  if (recount.length) r.past = (r.past || []).filter((d) => !recount.includes(slotAt(d[0], d[5])));
  remeasure(r, changed, midnight);
}
function setAuto(r, on) {
  if (!on) return void delete r.auto;
  if (r.auto || !canAuto()) return;
  r.auto = 1;
  r.sch = (r.sch || PLANS.always()).map(([park, cars], i) => [park, r.seen?.[i] ? cars : 8]); // all cars until it has measured
  retime(r);
}
const retimeAll = () => lifts().forEach((r) => r.auto && retime(r, true));
/* more cars or other stops: what was learned about how many to run no longer holds */
function relearn(r) {
  r.least = null;
  if (r.auto) r.sch = r.sch.map(([park]) => [park, 8]);
}
/* the one-click remedy for cars parked at a busy hour */
function runAllCars(r) {
  const c = liftCheck(r);
  if (c.k !== 'duty') return false;
  (r.least ||= Array(8).fill(1))[c.slot] = runAt(r, c.slot) + 1;
  r.sch[c.slot][1] = 8;
  forget(r, [c.slot]);
  return true;
}

/* ---------- what the player reads, for one slot ---------- */
function slotSays(r, i) {
  const s = r.seen?.[i],
    was = r.was?.[i],
    up = upShare(r, i),
    n = r.cars.length,
    run = runAt(r, i),
    day = i > 3 ? 'weekend day' : 'weekday',
    out = [];
  if (s) {
    if (s[1]) out.push(`Average wait ${s[0]} min${was != null ? `, was ${was} before the last change` : ''}.`);
  } else
    out.push(
      was != null
        ? `Average wait was ${was} min. The new figure comes after a full ${day}.`
        : `Not measured yet: check back after a full ${day}.`,
    );
  if (s && s[1] < RIDERS) out.push(s[1] ? 'Few people ride then.' : 'Nobody rode then.');
  else {
    const [to] = suggest(r, i),
      start = entry(r) ? place(entry(r)) : 'the street';
    out.push(
      to === 1
        ? `Most trips start at ${start} and go up, so cars should wait there.`
        : to === 2
          ? 'Most trips start on the upper floors, so cars should spread out.'
          : up > 65 || up < 35
            ? ''
            : 'People go both ways, so a mix of street and spread works.',
    );
  }
  if (slowSlot(r, i))
    out.push(
      run < n
        ? 'Cars are parked while people queue: run them all.'
        : 'All its cars run and it is still slow: add a car or another lift.',
    );
  else if (s && enough(r, i) < run)
    out.push(
      `${s[3] ? `No more than ${s[3]} ${s[3] === 1 ? 'car was' : 'cars were'} busy at once, so` : 'No car was needed, so'} ${enough(r, i)} would do.`,
    );
  return out.filter(Boolean).join(' ');
}

/* ---------- saves ---------- */
function loadTimes(o, e) {
  const list = (v, fn) => (Array.isArray(v) ? SLOTS.map((i) => (v[i] == null ? null : fn(v[i]))) : undefined);
  if (o.au && canAuto()) e.auto = 1;
  e.seen = list(o.sn, (v) => [1e4, 1e6, 100, 8].map((hi, j) => Math.round(num(v[j], 0, hi, 0))));
  e.was = list(o.wa, (v) => Math.round(num(v, 0, 1e4, 0)));
  e.least = list(o.le, (v) => Math.round(num(v, 1, 8, 1)));
}
