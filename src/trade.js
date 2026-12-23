'use strict';
/* Shops, food and leisure: queues at the door, what each business makes of its day, and who complains. */

const LINE = 6, // people who will stand outside before newcomers walk on
  PATIENCE = [14, 28]; // minutes

function sit(r, v, ok) {
  const fee = feeOf(v);
  v.in++;
  v.peak = Math.max(v.peak || 0, v.in);
  v.today = (v.today || 0) + 1;
  v.earn = (v.earn || 0) + fee;
  S.served++;
  book('Shops, food and leisure', fee);
  earn(v, fee);
  at(S.T + rnd(28, 60), () => {
    v.in = Math.max(0, v.in - 1);
    /* the next in line takes the seat */
    const e = live(v) && isOpen(v) && v.in < D[v.t].seat ? v.line?.shift() : null;
    if (e) sit(e.r, v, e.ok);
    ok();
  });
}
function lost(r, v) {
  if (live(v)) v.away = (v.away || 0) + 1;
  if (r && D[v.t].food) r.hungry = Math.min(12, (r.hungry || 0) + 2);
}
/* someone arrives at venue v: they sit down, wait outside, or go away; then ok() */
function visit(r, v, ok) {
  if (!live(v) || !isOpen(v)) return at(S.T + 3, ok);
  if (v.in < D[v.t].seat && !v.line?.length) return sit(r, v, ok);
  v.line ||= [];
  if (v.line.length >= LINE) {
    lost(r, v);
    return at(S.T + 3, ok);
  }
  const e = { r, ok, st: 'wait', w0: 0, since: S.T, col: pick(COL), sk: pick(SKIN), ph: 0 };
  v.line.push(e);
  at(S.T + rnd(...PATIENCE), () => {
    const i = v.line.indexOf(e);
    if (i < 0) return; // already seated
    v.line.splice(i, 1);
    lost(r, v);
    ok();
  });
}
/* tenants choose somewhere with a free seat, or failing that a short queue */
function venue(food) {
  const l = [...items.values()].filter(
    (v) =>
      D[v.t].fee &&
      !D[v.t].stay &&
      !!D[v.t].food === food &&
      isOpen(v) &&
      (v.line?.length || 0) < LINE - 2 &&
      reach(v),
  );
  const free = l.filter((v) => v.in < D[v.t].seat);
  return free.length ? pick(free) : l.length ? pick(l) : null;
}

/* ---------- the books of one business: [customers, turned away, takings, fullest] for up to five days ---------- */
function closeDay(r) {
  if (r.born !== dayN() - 1) {
    r.past = [...(r.past || []), [r.today || 0, r.away || 0, Math.round(r.earn || 0), r.peak || 0]].slice(-5);
  }
  r.today = r.away = r.earn = 0;
  r.peak = r.in;
}
const VERDICTS = {
  new: ['Too early to say', 'Check back after a full day.'],
  quiet: ['Quiet', 'It barely covers its costs. Lower the price, or hold off building more of these.'],
  healthy: ['Healthy', 'Good trade with seats to spare.'],
  busy: ['Busy', 'Full at its peak, but nearly everyone gets in.'],
  over: ['Overcrowded', 'It turns people away. Build another, or raise the price to thin the crowd.'],
};
function trade(rooms) {
  const days = rooms.flatMap((r) => r.past || []),
    d = D[rooms[0].t],
    avg = (i) => (days.length ? days.reduce((a, p) => a + p[i], 0) / days.length : 0),
    served = avg(0),
    away = avg(1),
    profit = avg(2) - d.up,
    full = Math.max(0, ...days.map((p) => p[3])) / d.seat;
  const k = !days.length
    ? 'new'
    : away >= 3 && away > (served + away) * 0.07
      ? 'over'
      : served < (d.up / feeOf(rooms[0])) * 2.5
        ? 'quiet'
        : full >= 0.95
          ? 'busy'
          : 'healthy';
  return { k, served, away, profit, name: VERDICTS[k][0], tip: VERDICTS[k][1] };
}
const shops = () => [...items.values()].filter((r) => D[r.t].vis);
const byKind = () => {
  const m = new Map();
  for (const r of shops()) m.set(r.t, [...(m.get(r.t) || []), r]);
  return [...m].map(([t, l]) => ({ t, l, ...trade(l) }));
};
/* one owner speaks up in the evening, at most every third day */
let spoke = -9;
function owners() {
  if (dayN() - spoke < 3) return;
  const l = shops()
      .filter((r) => (r.past?.length || 0) > 1)
      .map((r) => ({ r, ...trade([r]) })),
    bad =
      l.filter((v) => v.k === 'over').sort((a, b) => b.away - a.away)[0] ||
      l.filter((v) => v.k === 'quiet').sort((a, b) => a.profit - b.profit)[0];
  if (!bad) return;
  spoke = dayN();
  const n = D[bad.r.t].n;
  toast(
    bad.k === 'over'
      ? `${n}, ${place(bad.r.f)}: “We turn away about ${Math.round(bad.away)} people a day. Another ${n.toLowerCase()} would help.”`
      : `${n}, ${place(bad.r.f)}: “It has been so quiet. Only ${Math.round(bad.served)} customers a day.”`,
    6000,
    [bad.r],
  );
}
