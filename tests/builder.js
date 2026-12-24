/* A scripted player that starts from an empty lot and aims for five stars. It pays for everything. */
function runBuilder({ yes = true, days = 200, mix = true } = {}) {
  starter();
  speed = 0;
  const log = [],
    asks = {},
    alarms = {},
    day = () => (S.T / 1440).toFixed(1);
  const can = (c) => c <= S.cash - 15000;
  /* an office or a home, whichever the city wants more; studios go where it is noisy. Waits when neither is wanted */
  const LOUD = [0, 8, 11, 18, 25];
  const wants = (f) => {
    const k = ['work', 'home'].sort((a, b) => unmet(b) / wanted(b) - unmet(a) / wanted(a))[0];
    return unmet(k) < 4 ? null : k === 'work' ? 'office' : LOUD.some((v) => Math.abs(v - f) < 2) ? 'studio' : 'apt';
  };
  const room = (t, f, x) => {
    if (t === 'let' && !(t = mix ? wants(f) : 'office')) return 'poor';
    if (t === 'studio') {
      /* two fill the space of one office, so there has to be money for both */
      if (!can(priceAt(t, f) * 2 + 6 * SLAB)) return 'poor';
      room('second', f, x + 3);
    }
    if (t === 'second') t = 'studio';
    const pl = plan(t, { x0: x + D[t].w / 2, x1: x + D[t].w / 2, cx0: x, cx1: x, f0: f, f1: f });
    if (!pl.length || pl[0].e) return pl[0]?.e || 'off the lot';
    if (!can(pl[0].c)) return 'poor';
    commit(pl);
    return 0;
  };
  const tiles = (t, f, a, b) => {
    for (let x = a; x <= b; x++) {
      const pl = plan(t, { x0: x, x1: x, cx0: x, cx1: x, f0: f, f1: f });
      if (pl[0]?.e) continue;
      if (!can(pl[0].c)) return 'poor';
      commit(pl);
    }
    return 0;
  };
  const shaft = (t, x, a, b) => {
    const pl = plan(t, { x0: x + 1, x1: x + 1, cx0: x + 1, cx1: x + 1, f0: a, f1: b });
    if (pl[0].e) return pl[0].e;
    if (!can(pl[0].c)) return 'poor';
    commit(pl);
    return 0;
  };
  /* bring every lift whose foot is on floor `lo` up to floor `to` */
  const raise = (lo, to) => {
    for (const l of [...list('lift'), ...list('service')])
      if ((lo === 0 ? l.lo <= 0 : l.lo === lo) && l.hi < to && shaft(l.t, l.x, l.hi, to) === 'poor') return 'poor';
    return 0;
  };
  const q = [],
    add = (...a) => q.push(a);
  const fill = (t, f, a = 3, b = 90) => {
    if (f > 3) add('tiles', 'slab', f, 0, 89);
    const w = t === 'let' ? 6 : D[t].w;
    for (let x = a; x + w <= b; x += w) add('room', t, f, x);
  };
  /* one: a small block */
  add('tiles', 'lobby', 0, 15, 45);
  add('shaft', 'lift', 29, 0, 1);
  fill('office', 1, 15, 45);
  add('room', 'cafe', 0, 34);
  for (const f of [2, 3]) {
    add('raise', 0, f);
    fill('let', f, 15, 45);
  }
  add('room', 'cafe', 0, 18);
  /* two: the whole lot, with more lifts */
  add('tiles', 'lobby', 0, 0, 89);
  for (const x of [8, 50, 71]) add('shaft', 'lift', x, 0, 3);
  for (const f of [1, 2, 3]) fill('let', f);
  for (const x of [0, 12, 40]) add('room', 'cafe', 0, x);
  add('room', 'rest', 0, 53);
  add('room', 'shop', 0, 64);
  add('room', 'gym', 0, 77);
  add('raise', 0, 4);
  add('tiles', 'slab', 4, 0, 89);
  add('room', 'guard', 4, 42);
  fill('let', 4);
  for (const f of [5, 6, 7]) {
    add('raise', 0, f);
    fill('let', f);
  }
  add('need', 3);
  /* three: services below, a hotel floor, food, and offices up to 14 */
  add('room', 'metro', -1, 48);
  add('room', 'waste', -1, 40);
  add('room', 'waste', -1, 66);
  add('shaft', 'lift', 50, 0, -1);
  add('shaft', 'service', 43, -1, 7);
  add('raise', 0, 8);
  add('raise', -1, 8);
  add('tiles', 'slab', 8, 0, 89);
  for (const x of [0, 6, 12, 18]) add('room', 'suite', 8, x);
  add('room', 'laundry', 8, 24);
  add('room', 'garden', 8, 29);
  add('room', 'rest', 8, 46);
  add('room', 'rest', 8, 55);
  add('room', 'shop', 8, 64);
  add('room', 'cinema', 8, 71);
  add('tiles', 'slab', 8, 0, 89);
  for (const x of [20, 62, 80]) add('shaft', 'lift', x, 0, 8);
  for (let f = 9; f <= 11; f++) {
    add('raise', 0, f);
    if (f === 10) {
      add('tiles', 'slab', f, 0, 89);
      add('room', 'guard', f, 42);
    }
    fill(f === 11 ? 'cafe' : 'let', f);
  }
  for (let f = 12; f <= 14; f++) {
    add('raise', 0, f);
    fill('let', f);
  }
  /* porters need their own way up and down a tower this size */
  add('tiles', 'slab', -1, 0, 89);
  add('shaft', 'service', 35, -1, 15);
  /* four: a sky lobby, express lifts, and a second set of lifts above it */
  add('raise', 0, 15);
  add('tiles', 'sky', 15, 0, 89);
  for (const x of [26, 56, 86]) add('shaft', 'express', x, 0, 15);
  for (const x of [5, 14, 32, 38, 68, 74]) add('shaft', 'lift', x, 15, 16);
  for (let f = 16; f <= 36; f++) {
    add('raise', 15, f);
    if (f === 22 || f === 30) {
      add('tiles', 'slab', f, 0, 89);
      add('room', 'guard', f, 42);
    }
    if (f === 17) add('need', 4);
    fill(f === 18 || f === 25 ? 'cafe' : 'let', f);
  }
  add('tiles', 'slab', 37, 28, 48);
  add('raise', 15, 37);
  add('room', 'obs', 37, 29);
  const spare = [28, 20, 12, 4, 75].map((x) => [-1, x]).concat([28, 20, 12, 4, 60, 68, 76].map((x) => [-2, x]));
  let i = 0,
    seenA = null,
    star = 1;
  for (let k = 0; k < (days * 1440) / 0.6; k++) {
    step(0.6);
    if (S.ask) {
      asks[S.ask] = (asks[S.ask] || 0) + 1;
      answer(yes && S.cost < S.cash * 0.3);
    }
    if (S.alarm && S.alarm !== seenA) {
      seenA = S.alarm;
      alarms[S.alarm.k] = (alarms[S.alarm.k] || 0) + 1;
    }
    if (S.alarm && !S.alarm.brig && openSpots().length > 3) callHelp();
    if (S.offer) {
      answerDeal(yes);
      $('ask').hidden = true;
    }
    cards = [];
    if (!$('ask').hidden) $('ask').hidden = true;
    if (S.star === 3 && !S.passed && !S.visit && S.marks) {
      log.push('inspection failed ' + S.marks);
      invite();
    }
    if (S.star !== star) {
      star = S.star;
      log.push(`star ${star} day ${day()} people ${pop()} approval ${appr()} rooms ${items.size}`);
    }
    if (k % 40 === 0)
      for (let n = 0; n < 6 && i < q.length; n++) {
        const [a, ...v] = q[i];
        const r =
          a === 'need' ? (S.star < v[0] ? 'poor' : 0) : a === 'raise' ? raise(...v) : a === 'room' ? room(...v) : a === 'tiles' ? tiles(...v) : shaft(...v);
        if (r === 'poor') break;
        if (r && !/Already|in the way/.test(r)) log.push(`${q[i].join(' ')}: ${r}`);
        i++;
      }
    /* follow the hint when floors smell: another waste room, and porters' lifts that reach every floor */
    if (k % 2400 === 600 && smelly > 2 && spare.length) {
      const [f, x] = spare[0];
      if (f === -2) {
        tiles('slab', -2, 0, 89);
        for (const l of list('service')) if (l.lo > -2) shaft('service', l.x, l.lo, -2);
      }
      if (room('waste', f, x) !== 'poor') spare.shift();
    }
    if (k % 2400 === 700) for (const l of list('service')) if (l.hi < topFloor()) shaft('service', l.x, l.hi, topFloor());
    /* lifts already full of cars and still slow: another shaft beside them, one a day */
    if (k % 2400 === 1600) {
      const slow = list('lift')
        .filter((l) => l.waits > 12 && l.cars.length > 7)
        .sort((a, b) => b.waits - a.waits)[0];
      if (slow) for (const x of [47, 53, 23, 65, 77, 11, 17, 59, 83, 0]) if (!shaft('lift', x, slow.lo, slow.hi)) break;
    }
    /* nothing left to let to: a campaign, when there is money for one */
    if (mix && k % 2400 === 1400 && q[i]?.[1] === 'let' && !wants(q[i][2]))
      for (const m of ['work', 'home']) if (S.cash > adCost(m) * 4) advertise(m);
    /* every evening: another car for lifts that keep people waiting */
    if (k % 2400 === 1500)
      for (const l of [...items.values()].filter((r) => r.cars).sort((a, b) => b.waits - a.waits))
        if (l.waits > 5 && l.cars.length < 8 && can(D[l.t].car * 2)) {
          setCars(l, l.cars.length + 1);
          book('Building', -D[l.t].car);
        }
    if (k % 24000 === 0 && k)
      log.push(
        `d${day()} $${Math.round(S.cash / 1000)}k people ${pop()} approval ${appr()} wait ${avgWait().toFixed(1)} step ${i}/${q.length} hold ${S.hold} vips ${S.vips} smelly ${smelly} bins ${list('waste').length} lifts ${list('lift').length} moving ${agents.length}`,
      );
    if (S.star === 5) break;
  }
  log.push('decisions ' + JSON.stringify(asks), 'milestones ' + S.done, `contracts kept ${S.deals}`, `emergencies ${JSON.stringify(alarms)} handled ${S.saved} rooms burnt ${S.burnt}`, `marks ${S.marks}`);
  return log;
}
