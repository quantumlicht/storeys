/* Scripted players for the scenarios. Each returns what happened; `lazy` ones show what doing little gets you. */
function playScene(id, how) {
  enterScene(id);
  shut();
  speed = 0;
  const c = scene(),
    log = [],
    can = (n) => S.cash - n > 10000,
    hush = () => {
      $('ask').hidden = true;
      cards = [];
    };
  const room = (t, f, x) => {
    const p = plan(t, { x0: x + D[t].w / 2, x1: x + D[t].w / 2, cx0: x, cx1: x, f0: f, f1: f })[0];
    if (!p || p.e) return p?.e || 'off the lot';
    if (!can(p.c)) return 'poor';
    commit([p]);
    return 0;
  };
  const shaft = (t, x, a, b) => {
    const p = plan(t, { x0: x + 1, x1: x + 1, cx0: x + 1, cx1: x + 1, f0: a, f1: b })[0];
    if (p.e) return p.e;
    if (!can(p.c)) return 'poor';
    commit([p]);
    return 0;
  };
  const tiles = (t, f, a, b) => {
    for (let x = a; x <= b; x++) {
      const p = plan(t, { x0: x, x1: x, cx0: x, cx1: x, f0: f, f1: f })[0];
      if (p.e) continue;
      if (!can(p.c)) return 'poor';
      commit([p]);
    }
    return 0;
  };
  const q = [],
    A = { room, shaft, tiles, raise: (to) => {
      for (const l of lifts()) if (l.lo <= 0 && l.hi < to && l.hi - l.lo < D[l.t].span - 1) if (shaft(l.t, l.x, l.hi, to) === 'poor') return 'poor';
      return 0;
    } };
  let every = () => {};
  const cars = (n = 6) => {
    for (const l of lifts().sort((a, b) => b.waits - a.waits))
      if (l.waits > n && l.cars.length < 8 && can(D[l.t].car * 2)) buyCars(l, 1);
  };
  if (id === 'sliver') {
    q.push(['tiles', 'lobby', 0, 33, 56], ['shaft', 'lift', 39, 0, 1], ['room', 'cafe', 0, 33]);
    q.push(['shaft', 'lift', 48, 0, 1]);
    for (let f = 1; f <= 40; f++) {
      if (f === 9 || f === 18) q.push(['raise', f], ['tiles', 'slab', f, 33, 56], ...[33, 38, 43, 48].map((x) => ['room', 'cafe', f, x]));
      else if (f === 5) q.push(['raise', f], ['tiles', 'slab', f, 33, 56], ['room', 'guard', f, 33], ...[38, 44, 50].map((x) => ['room', 'office', f, x]));
      else q.push(['raise', f], ...[33, 39, 45, 51].map((x) => ['room', 'office', f, x]));
      if (f === 4) q.push(['shaft', 'lift', 53, 0, 4]);
      if (f === 7) q.push(['shaft', 'lift', 34, 0, 7]);
      if (f === 12) q.push(['tiles', 'slab', -1, 33, 56], ['room', 'waste', -1, 33], ['shaft', 'service', 44, -1, 12]);
    }
    every = () => cars();
  }
  if (id === 'brink' && how !== 'nothing') {
    for (const l of lifts()) l.sch = PLANS.always();
    if (how !== 'lifts') {
      for (const r of items.values()) if (r.price === 2) r.price = 1;
      setCars(list('service')[0], 1);
      for (const r of list('rest').slice(1)) demolish(r.f, r.x);
      for (const r of list('cafe').slice(3)) demolish(r.f, r.x);
    }
  }
  if (id === 'grand') {
    q.push(['shaft', 'lift', 40, 0, 1], ['shaft', 'lift', 50, 0, 1], ['room', 'rest', 0, 25], ['room', 'cafe', 0, 60]);
    for (let f = 1; f <= 14; f++) {
      q.push(['raise', f]);
      if (f % 4 === 1) q.push(['room', 'laundry', f, 25]);
      if (f === 2) q.push(['room', 'garden', f, 25], ['room', 'suite', f, 33], ['room', 'suite', f, 45]);
      if (f === 3) q.push(['room', 'guard', f, 25], ['shaft', 'service', 34, 0, 3]);
      if (f === 5) q.push(['tiles', 'slab', -1, 25, 64], ['room', 'waste', -1, 30], ['shaft', 'service', 34, -1, 0], ['room', 'shop', 0, 34], ['room', 'cinema', 0, 43]);
      for (let x = 25; x + 3 <= 65; x += 3) q.push(['room', 'hotel', f, x]);
    }
    every = () => cars();
  }
  if (id === 'heat' && how !== 'nothing' && how !== 'call') {
    for (const f of how === 'one' ? [10] : [10, 4, 17])
      q.push(['swap', f]);
    A.swap = (f) => {
      const o = items.get(O(f, 42)),
        k = D.guard.c * 1.6;
      if (!can(k)) return 'poor';
      if (o) demolish(f, o.x);
      return room('guard', f, 42) === 'poor' ? 'poor' : 0;
    };
  }
  let i = 0;
  for (let k = 0; k < ((c.days + 3) * 1440) / 0.6; k++) {
    step(0.6);
    hush();
    if (S.ask) answer(false);
    if (S.offer) answerDeal(false);
    if (S.alarm && !S.alarm.brig && how !== 'nothing' && how !== 'one' && how !== 'three' && openSpots().length > (how === 'call' ? 0 : 2)) callHelp();
    if (k % 40 === 0)
      for (let n = 0; n < 5 && i < q.length; n++) {
        const [a, ...v] = q[i],
          r = A[a](...v);
        if (r === 'poor') break;
        if (r && !/Already|in the way/.test(r)) log.push(`${q[i].join(' ')}: ${r}`);
        i++;
      }
    if (k % 2400 === 1500) every();
    if (k % 7200 === 7199)
      log.push(`d${dayN()} ${c.goals().map((g) => g[0] + ' ' + g[3]).join(', ')} | $${Math.round(S.cash / 1000)}k step ${i}/${q.length} wait ${avgWait().toFixed(0)} star ${S.star}`);
    if (S.scene.done || S.scene.out) break;
  }
  hush();
  return [`${id} ${how || ''}: ${S.scene.done ? 'WON' : 'lost'} score ${c.score()} (${c.medals})`, ...log];
}
