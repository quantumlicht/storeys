'use strict';
/* Demand: how many people want to work, live or stay in the tower. Each market has a size set by the star rating and by
   the other markets, and moves through booms and slumps that show a week ahead. Too many rooms stand empty and pull
   rents down; nobody is thrown out. Scenarios have no market, because their medals were set without one.
   S.market[k] = { l: levels from -1 to 1 for today and the next seven days, to, left, news }
   S.ads[k] = the day a campaign ends; S.grace = the day demand starts to count */
const AHEAD = 7,
  AD = { boost: 1.2, days: 5, each: 400 }, // each: dollars for every person already looking
  MARKETS = {
    /* base: people looking, by star rating */
    work: { n: 'Offices', who: 'workers', base: [0, 100, 240, 500, 1300, 4000] },
    home: { n: 'Homes', who: 'residents', base: [0, 48, 100, 200, 500, 1500] },
    stay: { n: 'Hotel', who: 'guests', base: [0, 0, 16, 60, 150, 500] },
  };
const marketOn = () => !scene() && dayN() >= S.grace,
  openMarkets = () => Object.keys(MARKETS).filter((k) => MARKETS[k].base[S.star]),
  isWork = (r) => D[r.t].market === 'work',
  isHome = (r) => D[r.t].market === 'home';

/* ---------- booms and slumps ---------- */
function nextLevel(m) {
  const was = m.l.at(-1) ?? 0;
  if (m.left-- <= 0) {
    const to = rnd(-1, 1);
    if (Math.abs(to - was) > 0.5) m.news = to > was ? 1 : -1;
    m.to = to;
    m.left = 5 + ((R() * 6) | 0);
  }
  m.l.push(was + clamp(m.to - was, -0.25, 0.25));
}
/* a new tower gets three ordinary days before anything moves */
function newMarkets() {
  const o = {};
  for (const k in MARKETS) {
    const m = (o[k] = { l: [0, 0, 0], to: 0, left: 0, news: 0 });
    while (m.l.length <= AHEAD) nextLevel(m);
    m.news = 0;
  }
  return o;
}
function turnMarkets() {
  for (const k in MARKETS) {
    S.market[k].l.shift();
    nextLevel(S.market[k]);
  }
}
/* one turn in the market at a time, in the morning */
function marketNews() {
  if (!marketOn()) return;
  const k = openMarkets().find((k) => S.market[k].news);
  if (!k) return;
  const m = S.market[k],
    up = m.news > 0;
  m.news = 0;
  toast(
    `Forecast: demand for ${MARKETS[k].n.toLowerCase()} starts to ${up ? 'rise' : 'fall'} in about a week. ${up ? 'Have rooms ready.' : 'Think twice before you build more.'}`,
    6000,
  );
}

/* ---------- supply and demand, in people ---------- */
/* counted once per game minute; whoever lets a room in between adds it here */
let counted = null,
  countKey = '';
function census() {
  const key = Math.floor(S.T) + '|' + rev;
  if (key === countKey) return counted;
  counted = { work: { let: 0, cap: 0 }, home: { let: 0, cap: 0 }, stay: { let: 0, cap: 0 }, fun: 0, metro: 0 };
  for (const r of items.values()) {
    const d = D[r.t];
    if (d.market) {
      counted[d.market].let += r.n;
      counted[d.market].cap += d.n0;
    } else if (d.vis && r.t !== 'cafe') counted.fun++;
    else if (r.t === 'metro') counted.metro = 1;
  }
  countKey = key;
  return counted;
}
/* day: how far ahead, with the tower as it is now. steady: leave booms, slumps and campaigns out of it */
function wanted(k, day = 0, steady = false) {
  const c = census(),
    base = MARKETS[k].base[S.star] * rules().want,
    pull = {
      work: () => base * (c.metro ? 1.25 : 1) + c.home.let * 0.9, // firms follow people
      home: () => base + c.work.let * 0.35, // people follow jobs
      stay: () => base + c.work.let * 0.06 + c.fun * 3, // business trips, and things to do
    }[k]();
  if (!base) return 0;
  const wave = steady ? 1 : 1 + S.market[k].l[day] * rules().swing,
    ad = !steady && S.ads[k] > dayN() + day ? AD.boost : 1;
  return Math.round(pull * wave * ad * (0.7 + 0.3 * fame()));
}
const unmet = (k) => wanted(k) - census()[k].cap; // people still to build for; below zero there are too many rooms
const KEEN = [1.15, 1, 0.85]; // how many of them would look at a low, standard or high price
/* how fast an empty office or home lets, from 0 to 1 */
function interest(r) {
  if (!marketOn()) return 1;
  const k = D[r.t].market,
    all = wanted(k, 0, D[r.t].steady) * KEEN[r.price],
    left = all - census()[k].let;
  return left < D[r.t].n0 / 2 ? 0 : clamp(left / (all * 0.15), 0.2, 1);
}
/* a glut pulls rents down for everyone in that market */
const tide = (r) =>
  !marketOn() || D[r.t].steady
    ? 1
    : clamp(wanted(D[r.t].market) / Math.max(1, census()[D[r.t].market].cap), rules().glut, 1);
/* hotels book by the night, so too many rooms means fewer guests in each */
const bookings = () => (marketOn() ? clamp(wanted('stay') / Math.max(1, census().stay.cap), 0.2, 1) : 1);

/* ---------- campaigns ---------- */
const adCost = (k) => Math.max(10000, Math.round((wanted(k, 0, true) * AD.each) / 1000) * 1000),
  adLeft = (k) => Math.max(0, (S.ads[k] || 0) - dayN());
function advertise(k) {
  const c = adCost(k);
  if (!marketOn() || adLeft(k) || c > S.cash || !openMarkets().includes(k)) return false;
  book('Advertising', -c);
  S.ads[k] = dayN() + AD.days;
  sound('till');
  toast(`Your campaign is running: more ${MARKETS[k].who} are looking for the next ${AD.days} days.`);
  return true;
}

/* ---------- what the player reads ---------- */
/* k: more, even or glut */
function marketSays(k) {
  const n = unmet(k),
    w = wanted(k),
    edge = Math.max(4, w * 0.05);
  return n > edge
    ? { k: 'more', name: `${n.toLocaleString('en-US')} more wanted` }
    : n < -edge
      ? { k: 'glut', name: `${(-n).toLocaleString('en-US')} too many` }
      : { k: 'even', name: 'In balance' };
}
/* where demand is a week from now, set against today, with the same tower */
const outlook = (k) => {
  const c = wanted(k, AHEAD, false) / Math.max(1, wanted(k));
  return c > 1.05 ? 1 : c < 0.95 ? -1 : 0;
};
const ARROW = { 1: ['↗', 'rising'], 0: ['→', 'steady'], '-1': ['↘', 'falling'] };
const marketCard = () =>
  !marketOn()
    ? ''
    : `<b>Demand</b>${openMarkets()
        .map((k) => {
          const s = marketSays(k),
            [a, say] = ARROW[outlook(k)];
          return `<span>${MARKETS[k].n}</span><i class="${s.k}">${s.name.replace(' more', '')}</i><em role="img" aria-label="${say}">${a}</em>`;
        })
        .join('')}`;
const DRIVERS = {
  work: 'Grows with your stars, your residents and a metro station.',
  home: 'Grows with your stars and with the jobs in your tower.',
  stay: 'Grows with your stars, the offices in your tower, and restaurants and leisure.',
};
function marketBody() {
  if (scene()) return '<p>Scenarios have no market: every room finds a tenant in time.</p>';
  if (!marketOn())
    return `<p>From day ${S.grace + 1}, the city only wants so many offices, homes and hotel rooms. Until then, every room finds a tenant in time. Use the days to balance your tower.</p>`;
  const c = census();
  return `<p>Demand is counted in people. Build past it and rooms stand empty while rents drop for everyone in that market. A low price attracts 15% more people, a high one 15% fewer.</p>${openMarkets()
    .map((k) => {
      const m = MARKETS[k],
        s = marketSays(k),
        cost = adCost(k),
        left = adLeft(k),
        days = Array.from({ length: AHEAD + 1 }, (_, i) => wanted(k, i));
      return `${bars(
        'mk-' + k,
        m.n,
        days,
        (i) => (i ? `Day ${dayN() + 1 + i}` : 'Today'),
        (v) => `${v.toLocaleString('en-US')} ${m.who} wanted`,
        (i) => (i ? dayN() + 1 + i : 'Today'),
      )}<dl><dt>Looking for a place</dt><dd>${wanted(k).toLocaleString('en-US')}</dd><dt>You have room for</dt><dd>${c[k].cap.toLocaleString('en-US')}</dd><dt>${k === 'stay' ? 'Staying now' : 'Moved in'}</dt><dd>${c[k].let.toLocaleString('en-US')}</dd></dl><p class="verdict ${{ more: 'healthy', glut: 'over', even: '' }[s.k]}"><b>${s.name}.</b> ${DRIVERS[k]}</p><div class="row"><button data-ad="${k}" ${left || cost > S.cash ? 'disabled' : ''}>${left ? `Campaign running, ${left} ${left > 1 ? 'days' : 'day'} left` : `Advertise for ${AD.days} days, ${money(cost)}`}</button></div>`;
    })
    .join('')}<p class="note">A campaign brings ${Math.round((AD.boost - 1) * 100)}% more people. The forecast assumes your tower stays as it is.</p>`;
}
/* a hint for the goal card, or nothing */
function marketHint() {
  if (!marketOn()) return null;
  for (const k of openMarkets()) {
    const m = MARKETS[k],
      empty = [...items.values()].filter((r) => D[r.t].market === k && D[r.t].rent && !r.n);
    if (marketSays(k).k === 'glut' && empty.length > 2)
      return [
        `You have more ${m.n.toLowerCase()} than the city wants, so rooms stand empty and rents drop. Lower the price, advertise, or build something else over them.`,
        empty,
        'Empty',
      ];
  }
  const k = openMarkets()
    .filter((k) => k !== 'stay' && marketSays(k).k === 'more')
    .sort((a, b) => unmet(b) / wanted(b) - unmet(a) / wanted(a))[0];
  return k && S.cash > 60000
    ? [
        `${unmet(k).toLocaleString('en-US')} more ${MARKETS[k].who} want to move in. ${outlook(k) < 0 ? 'Demand is falling, though, so do not build for all of them.' : `Build ${MARKETS[k].n.toLowerCase()} for them.`}`,
      ]
    : null;
}

/* ---------- saves ---------- */
const dumpMarkets = () =>
  Object.fromEntries(
    Object.entries(S.market).map(([k, m]) => [
      k,
      { l: m.l.map((v) => Math.round(v * 100) / 100), to: Math.round(m.to * 100) / 100, left: m.left, news: m.news },
    ]),
  );
function loadMarkets(o) {
  const all = newMarkets();
  for (const k in all) {
    const m = o?.[k];
    if (!Array.isArray(m?.l) || m.l.length !== AHEAD + 1) continue;
    all[k] = {
      l: m.l.map((v) => num(v, -1, 1, 0)),
      to: num(m.to, -1, 1, 0),
      left: Math.round(num(m.left, 0, 20, 0)),
      news: Math.sign(num(m.news, -1, 1, 0)),
    };
  }
  return all;
}
