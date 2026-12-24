'use strict';
/* Emergencies: fires that spread, pipes that flood the floors below, and power cuts that stop half the lifts.
   Guards run to the spot by lift or stairs, so the tower's own lifts decide how bad it gets.
   S.alarm = { k, t0, spots: [{ id, f, dmg, work, sent, on, no }], wet: [ids], brig, came, lost, first, fee }
   spots need hands: `work` is minutes of labor left, `sent` who is coming or there, `on` who has arrived. */
const GUARD = '#3a4fa0',
  FIREMAN = '#d62f1f',
  GUARDS = 3, // in each security room
  CREW = 2, // hands per spot
  LIMIT = 600; // minutes until the city steps in whatever happens
const ALARMS = {
  fire: { n: 'Fire', w: 5, help: 'the fire brigade', who: 'Four firefighters' },
  leak: { n: 'Burst pipe', w: 3, help: 'the emergency plumbers', who: 'Four plumbers' },
  cut: { n: 'Power cut', w: 2, help: 'the electricity company', who: 'Four engineers' },
};
const burns = (r) => !!(D[r.t].n0 || D[r.t].vis || r.t === 'laundry') && r.t !== 'obs',
  soaks = (r) => !!(D[r.t].n0 || D[r.t].vis),
  spanMin = (m) => {
    m = Math.round(m / 5) * 5;
    return m < 60 ? `${Math.max(5, m)} minutes` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  },
  helpFee = () => [0, 20, 30, 50, 80, 120][S.star] * 1000,
  storey = (f) => (f === 0 ? 'street level' : f < 0 ? 'basement ' + -f : 'floor ' + f),
  alarmGap = () => {
    const [a, b] = scene()?.alarms || rules().calm;
    return a + ((R() * (b - a + 1)) | 0);
  };
const openSpots = () => (S.alarm ? S.alarm.spots.filter((s) => s.work > 0 && live2(s)) : []),
  live2 = (s) => items.has(s.id);
const newSpot = (r, work) => ({ id: r.id, f: r.f, dmg: 0, work, sent: 0, on: 0, no: 0 });

/* ---------- starting ---------- */
function alarmHour() {
  const h = hour();
  if (S.alarm || S.star < 2 || pop() < 60 || dayN() < S.nextAlarm || h < 8 || h > 20 || tour) return;
  if (!$('ask').hidden || R() > 0.3) return;
  const only = scene()?.only,
    l = [];
  for (const k in ALARMS) if (!only || only.includes(k)) for (let i = 0; i < ALARMS[k].w; i++) l.push(k);
  if (!startAlarm(pick(l))) startAlarm('fire');
}
function startAlarm(k, r = null) {
  if (S.alarm) return false;
  const A = { k, t0: S.T, spots: [], wet: [], brig: 0, came: 0, lost: 0, first: 0, fee: 0 };
  if (k === 'cut') {
    /* the lifts on one side of the tower stop; at least one that reaches the street keeps going */
    const l = lifts().sort((a, b) => a.x - b.x),
      sides = [l.slice(0, l.length >> 1), l.slice((l.length + 1) >> 1)],
      fine = (half) => l.some((v) => v.t !== 'service' && v.lo <= 0 && !half.includes(v));
    if (R() < 0.5) sides.reverse();
    const half = l.length > 2 && sides.find(fine);
    if (!half) return false;
    for (const v of half) powerOff(v);
    dirty = true;
    const at = [...items.values()].filter((o) => burns(o) && o.f > 0);
    for (let i = 0; i < 12 && !r && at.length; i++) {
      const o = pick(at);
      if (reach(o)) r = o;
    }
    if (!r) {
      for (const v of half) v.out = 0;
      dirty = true;
      return false;
    }
    A.spots.push(newSpot(r, 50));
  } else {
    if (!r) {
      const l = [...items.values()].filter((o) =>
        k === 'fire' ? burns(o) && (o.n || D[o.t].vis || o.t === 'laundry') : soaks(o) && o.f > 1,
      );
      if (!l.length) return false;
      r = pick(l.flatMap((o) => (k === 'fire' && D[o.t].food ? [o, o, o, o] : [o]))); // kitchens catch fire most
    }
    A.spots.push(newSpot(r, k === 'fire' ? 30 : 50));
    if (k === 'fire') {
      ignite(r);
      for (let i = 1; i < (scene()?.seats?.() || 1); i++) {
        const o = pick([...items.values()].filter((o) => burns(o) && !o.hot));
        if (!o) break;
        ignite(o);
        A.spots.push(newSpot(o, 30));
      }
    } else {
      A.wet.push(r.id);
      r.wet = 1;
    }
  }
  S.alarm = A;
  sound('alarm');
  muster();
  announceAlarm(r);
  return true;
}
function powerOff(v) {
  v.out = 1;
  v.q = {}; // people waiting notice and look for another way
}
function ignite(r) {
  r.hot = 1;
  r.mood = Math.max(0, r.mood - 20);
}
function announceAlarm(r) {
  const A = S.alarm,
    o = ALARMS[A.k],
    posts = list('guard').filter(reach).length,
    room = D[r.t].n.toLowerCase(),
    what = {
      fire: `Smoke is pouring from the ${room} on ${storey(r.f)}. Fire spreads to rooms beside, above and below it, and a room that burns out is gone.`,
      leak: `A pipe has burst in the ${room} on ${storey(r.f)}. Water runs down floor by floor until someone shuts it off, and every wet room costs you repairs.`,
      cut: `A switchboard has failed by the ${room} on ${storey(r.f)}. ${lifts().filter((v) => v.out).length} lifts have stopped, with people inside, until someone gets there.`,
    }[A.k];
  card(
    `${o.n} on ${storey(r.f)}`,
    `${what} ${posts ? `Your guards are on their way.` : 'You have no security room that can reach it, so nobody is coming.'}`,
    [
      [
        `Call ${o.help}, ${money(helpFee())}`,
        `${o.who} reach the street in about 45 minutes.`,
        () => {
          callHelp();
          lookAt(r);
        },
      ],
      [
        posts ? 'Leave it to the guards' : 'Wait and see',
        'You can still call from the goals card.',
        () => lookAt(r),
      ],
    ],
  );
}
/* go and watch, at normal speed */
function lookAt(r) {
  askSp = 1;
  if (live(r)) goTo([r]);
}
function callHelp() {
  const A = S.alarm;
  if (!A || A.brig) return;
  A.fee = helpFee();
  book('Repairs', -A.fee);
  A.brig = S.T + 45;
}

/* ---------- the crew ---------- */
/* c: { f, x, l } with l the security room they belong to, or none for outside help */
function dispatch(c) {
  const A = S.alarm,
    s = openSpots()
      .filter((s) => s.sent < CREW && s.no < 4)
      .sort((a, b) => a.sent - b.sent || Math.abs(a.f - c.f) - Math.abs(b.f - c.f))[0];
  if (!s) return goHome(c);
  const r = items.get(s.id);
  s.sent++;
  crewTrip(c, r.f, mid(r), (ok) => {
    if (S.alarm !== A) return void at(S.T + 1, () => dispatch(c));
    if (!ok) {
      s.sent--;
      s.no++; // four failures and nobody else is sent there
      return void at(S.T + 20, () => dispatch(c));
    }
    A.first ||= S.T;
    s.on++;
    at(S.T + 10, () => toil(c, s, A));
  });
}
function crewTrip(c, f, x, done) {
  let a = null; // still null if there is no way there, because then `done` is called at once
  a = trip(
    c.f,
    c.x,
    f,
    x,
    null,
    (ok) => {
      if (ok) {
        c.f = f;
        c.x = x;
      } else if (a) {
        c.f = a.f;
        c.x = a.x;
      }
      done(ok);
    },
    c.l ? GUARD : FIREMAN,
    -1,
  );
}
function toil(c, s, A) {
  if (S.alarm === A && s.work > 0 && live2(s)) {
    s.work -= 10;
    if (s.work > 0) return void at(S.T + 10, () => toil(c, s, A));
    const r = items.get(s.id);
    r.hot = 0;
  }
  s.on--;
  s.sent--;
  dispatch(c);
}
function goHome(c) {
  const back = () => {
    if (c.l) c.l.busy = Math.max(0, (c.l.busy || 0) - 1);
  };
  if (c.l && !live(c.l)) return;
  if (c.l) crewTrip(c, c.l.f, mid(c.l), back);
  else crewTrip(c, 0, c.x < W / 2 ? -9 : W + 9, () => {});
}
function muster() {
  if (!S.alarm) return;
  for (const l of list('guard')) {
    for (let i = l.busy || 0; i < GUARDS; i++) {
      if (!openSpots().some((s) => s.sent < CREW && s.no < 4)) return;
      l.busy = i + 1;
      dispatch({ f: l.f, x: mid(l), l });
    }
  }
}

/* ---------- every ten minutes ---------- */
const beside = (r, o) =>
  (o.f === r.f && o.x <= r.x + r.w + 1 && o.x + o.w + 1 >= r.x) ||
  (Math.abs(o.f - r.f) === 1 && o.x < r.x + r.w && o.x + o.w > r.x);
function alarmTick() {
  const A = S.alarm;
  if (!A) return;
  const k = rules().fire * (scene()?.heat || 1);
  if (A.brig && !A.came && S.T >= A.brig) {
    A.came = 1;
    for (let i = 0; i < 4; i++) dispatch({ f: 0, x: i % 2 ? W + 9 : -9 });
  }
  if (A.k === 'fire')
    for (const s of openSpots()) {
      const r = items.get(s.id);
      s.dmg += 6 * k * (s.on ? 0.3 : 1);
      if (s.dmg >= 100) {
        burnOut(s, r);
        continue;
      }
      if (R() < 0.1 * k * (s.on ? 0.2 : 1) && A.spots.length < 60) {
        const next = [...items.values()].filter((o) => o !== r && !o.hot && burns(o) && beside(r, o));
        if (next.length) {
          const o = pick(next);
          A.spots = A.spots.filter((v) => v.id !== o.id || v.work > 0);
          A.spots.push(newSpot(o, 30));
          ignite(o);
        }
      }
    }
  if (A.k === 'leak') {
    for (const id of A.wet) {
      const r = items.get(id);
      if (r) r.mood = Math.max(0, r.mood - 1);
    }
    if (openSpots().length && A.wet.length < 30 && R() < 0.14 * k) {
      const wet = A.wet.map((id) => items.get(id)).filter(Boolean),
        next = [...items.values()].filter(
          (o) => !o.wet && soaks(o) && wet.some((r) => r.f - 1 === o.f && o.x < r.x + r.w && o.x + o.w > r.x),
        );
      if (next.length) {
        const o = pick(next);
        o.wet = 1;
        A.wet.push(o.id);
      }
    }
  }
  if (!openSpots().length) return endAlarm(false);
  if (S.T - A.t0 > LIMIT) return endAlarm(true);
  muster();
}
function burnOut(s, r) {
  const A = S.alarm;
  s.work = 0;
  A.lost++;
  S.burnt++;
  r.hot = 0;
  sound('raze');
  toast(`The ${D[r.t].n.toLowerCase()} on ${storey(r.f)} has burned out.`, 5000, [
    { f: r.f, x: r.x, w: r.w },
  ]);
  remove(r);
}
function clearAlarm() {
  for (const r of items.values()) {
    r.hot = r.wet = 0;
    if (r.out) {
      r.out = 0;
      dirty = true;
    }
  }
  S.alarm = null;
}
function endAlarm(forced) {
  const A = S.alarm,
    o = ALARMS[A.k],
    took = S.T - A.t0,
    hurt = A.spots.filter((s) => s.dmg && live2(s)),
    wet = A.wet.map((id) => items.get(id)).filter(Boolean);
  let bill = 0;
  for (const s of hurt) bill += D[items.get(s.id).t].c * (s.dmg / 100) * 0.5;
  for (const r of wet) bill += D[r.t].c * 0.07;
  const city = forced && !A.brig ? helpFee() * 2 : 0;
  bill = Math.round(bill / 100) * 100;
  clearAlarm();
  if (bill + city) book('Repairs', -bill - city);
  S.nextAlarm = dayN() + alarmGap();
  if (A.lost) S.rep = clamp(S.rep - Math.min(12, A.lost * 2), 0, 100);
  else {
    S.saved++;
    S.rep = clamp(S.rep + 2, 0, 100);
  }
  const first = A.first ? A.first - A.t0 : 0,
    n = (c, one, many) => `${c} ${c === 1 ? one : many}`,
    toll = {
      fire: `${A.lost ? `${n(A.lost, 'room', 'rooms')} burned out` : 'No rooms were lost'}${hurt.length ? `, and ${n(hurt.length, 'was', 'were')} damaged` : ''}.`,
      leak: `${n(A.wet.length, 'room', 'rooms')} got wet.`,
      cut: 'The lifts are running again.',
    }[A.k],
    tip = !list('guard').length
      ? 'A security room would have someone there much sooner.'
      : forced || first > 75
        ? 'That is slow. Put a security room nearer the middle of the tower, or give it a faster way up, and use its drill to check.'
        : A.lost || A.wet.length > 5
          ? 'More guards would help: they work two to a room.'
          : '';
  sound(A.lost ? 'nope' : 'star');
  card(
    A.lost ? `${o.n} over, at a price` : `${o.n} dealt with`,
    `It took ${spanMin(took)}${first ? `, and the first help arrived after ${spanMin(first)}` : ''}. ${toll}${bill ? ` Repairs cost ${money(bill)}.` : ''}${city ? ` The city had to step in by itself, and billed you ${money(city)}.` : ''}${tip ? ` ${tip}` : ''}`,
    [
      [
        'Back to work',
        A.lost ? 'Your name in the city has suffered.' : 'The city noticed how well that went.',
      ],
    ],
  );
}
const alarmSays = () => {
  const A = S.alarm,
    l = openSpots(),
    on = l.reduce((a, s) => a + s.on, 0),
    sent = l.reduce((a, s) => a + s.sent, 0);
  return `${
    A.k === 'fire'
      ? `${l.length} burning${A.lost ? `, ${A.lost} lost` : ''}`
      : A.k === 'leak'
        ? `${A.wet.length} wet`
        : `${lifts().filter((r) => r.out).length} lifts stopped`
  }. ${on ? `${on} at work` : sent ? `${sent} on the way` : A.brig && !A.came ? 'Help is coming' : 'Nobody is there'}.`;
};

/* ---------- a drill: how long does a guard need to the farthest busy floor? ---------- */
function drill(l) {
  if (S.alarm || (l.busy || 0) >= GUARDS) return toast('The guards are busy.');
  const r = [...items.values()]
    .filter((o) => burns(o))
    .sort(
      (a, b) => Math.abs(b.f - l.f) - Math.abs(a.f - l.f) || Math.abs(b.x - l.x) - Math.abs(a.x - l.x),
    )[0];
  if (!r) return toast('There is nowhere to run to yet.');
  l.busy = (l.busy || 0) + 1;
  const t = S.T,
    c = { f: l.f, x: mid(l), l };
  toast(`Drill: a guard is running to ${storey(r.f)}.`);
  crewTrip(c, r.f, mid(r), (ok) => {
    const m = S.T - t;
    toast(
      ok
        ? `Drill: ${spanMin(m)} to ${storey(r.f)}. ${m > 75 ? 'Too slow: a fire would spread first.' : m > 40 ? 'Acceptable, but closer is better.' : 'Good.'}`
        : `Drill: nobody could get to ${storey(r.f)}.`,
      7000,
    );
    at(S.T + 1, () => goHome(c));
  });
}

/* ---------- saving: rooms are remembered by where they are ---------- */
const dumpAlarm = () => {
  const A = S.alarm,
    spot = (id) => {
      const r = items.get(id);
      return r && [r.f, r.x];
    };
  return A
    ? {
        k: A.k,
        t: Math.round(A.t0),
        s: A.spots.filter(live2).map((s) => [...spot(s.id), Math.round(s.dmg), s.work]),
        w: A.wet.map(spot).filter(Boolean),
        o: lifts()
          .filter((r) => r.out)
          .map((r) => [r.lo, r.x]),
        b: Math.round(A.brig),
        c: A.came,
        l: A.lost,
        a: Math.round(A.first),
      }
    : null;
};
function loadAlarm(o) {
  if (!o || !Object.hasOwn(ALARMS, o.k)) return;
  const arr = (v) => (Array.isArray(v) ? v : []),
    at2 = (v, g) =>
      items.get(g[row(Math.round(num(arr(v)[0], LO, HI, 0)))][Math.round(num(arr(v)[1], 0, W - 1, 0))]),
    t0 = num(o.t, 0, S.T, S.T),
    A = {
      k: o.k,
      t0,
      spots: [],
      wet: [],
      brig: num(o.b, 0, S.T + 60, 0),
      came: 0,
      lost: Math.round(num(o.l, 0, 999, 0)),
      first: num(o.a, 0, S.T, 0),
      fee: 0,
    };
  for (const v of arr(o.s).slice(0, 60)) {
    const r = at2(v, occ);
    if (!r || !burns(r) || A.spots.some((s) => s.id === r.id)) continue;
    const s = newSpot(r, num(v[3], -10, 60, 30));
    s.dmg = num(v[2], 0, 99, 0);
    A.spots.push(s);
    if (A.k === 'fire' && s.work > 0) r.hot = 1;
  }
  for (const v of arr(o.w).slice(0, 30)) {
    const r = at2(v, occ);
    if (r && !r.wet) {
      r.wet = 1;
      A.wet.push(r.id);
    }
  }
  if (A.k === 'cut')
    for (const v of arr(o.o)) {
      const r = at2(v, way);
      if (r?.cars) powerOff(r);
    }
  S.alarm = A;
  dirty = true;
}
