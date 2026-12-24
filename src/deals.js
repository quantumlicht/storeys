'use strict';
/* Contracts: one timed job at a time from the city, sized to the tower as it is now. Keeping one pays and lifts
   the tower's name; missing one costs a fee and the name. And the goal beyond five stars.
   S.deal = { id, goal, from, start, end, n, bad }: start and end are day numbers, n is progress, bad spoils a day. */
const LANDMARK = { pop: 5000, app: 75, has: 'obs', vips: 10, deals: 8, miles: 20, hold: 168 };
const nextGoal = () => (S.star < 5 ? starGoal(S.star + 1) : S.landmark ? null : LANDMARK);

const people = (n) => n.toLocaleString('en-US'),
  letRooms = () => homes().filter((r) => D[r.t].rent),
  usual = () =>
    S.days.length ? S.days.slice(-5).reduce((a, d) => a + d[0], 0) / Math.min(5, S.days.length) : 0;
/* offer: () => the goal, or 0 when it would make no sense now
   now: progress that is checked every hour (done as soon as it reaches the goal)
   night: called when a full day closes; true adds one to the streak, false resets it, null leaves it */
const DEALS = [
  {
    id: 'grow',
    n: 'Room for newcomers',
    days: 7,
    k: 1.2,
    d: (g) => `A firm is moving staff to the city. Add ${people(g)} people to your tower.`,
    offer: () => {
      const g = Math.max(48, Math.round((pop() * 0.15) / 8) * 8),
        c = census(),
        open = !marketOn() || wanted('work') - c.work.let + wanted('home') - c.home.let > g;
      return pop() < 100 || !open ? 0 : g;
    },
    from: () => pop(),
    now: (o) => pop() - o.from,
  },
  {
    id: 'calm',
    n: 'Faster lifts',
    days: 9,
    streak: 3,
    k: 1.4,
    d: (g) =>
      `The transport board is watching. Keep the day’s average lift wait under ${g} minutes for 3 weekdays in a row.`,
    offer: () => (avgWait() > 6 ? Math.max(5, Math.round(avgWait() * 0.7)) : 0),
    night: (o, day) => (day % 7 > 4 ? null : dayWait() < o.goal),
  },
  {
    id: 'happy',
    n: 'A happy house',
    days: 8,
    streak: 3,
    k: 1.4,
    d: (g) => `A magazine is ranking addresses. Average ${g}% approval from 8:00 to 20:00, 3 days in a row.`,
    offer: () => (pop() > 100 && S.mood > 30 && S.mood < 84 ? clamp(Math.round(S.mood + 6), 60, 88) : 0),
    night: (o) => S.mood >= o.goal,
  },
  {
    id: 'feast',
    n: 'Feed the festival',
    days: 6,
    k: 1,
    d: (g) => `Crowds are coming. Serve ${people(g)} customers in a single day.`,
    offer: () => (S.wasServed > 60 ? Math.ceil((S.wasServed * 1.3) / 10) * 10 : 0),
    now: () => S.served,
    best: 1,
  },
  {
    id: 'beds',
    n: 'Conference beds',
    days: 6,
    k: 1,
    d: (g) => `Delegates need somewhere to sleep. Host ${g} hotel stays in one day.`,
    offer: () => {
      const n = stays().filter(reach).length,
        g = Math.ceil(S.wasNights * 1.3) + 1;
      return n > 7 && g <= n ? g : 0;
    },
    now: () => S.nights,
    best: 1,
  },
  {
    id: 'fresh',
    n: 'Health inspectors about',
    days: 7,
    streak: 4,
    k: 1,
    d: () => 'Let no room smell of rubbish at any hour, 4 days in a row.',
    offer: () => (wasteOn() && dayN() > S.wasteFrom + 4 ? 4 : 0),
    hour: () => smelly > 0,
    night: (o) => !o.bad,
  },
  {
    id: 'full',
    n: 'No vacancies',
    days: 8,
    streak: 3,
    k: 1.2,
    d: () => 'Have every office and apartment let at midnight, 3 nights in a row.',
    offer: () => (letRooms().length > 19 && !(marketOn() && (unmet('work') < 0 || unmet('home') < 0)) ? 3 : 0),
    night: () => letRooms().length > 19 && letRooms().every((r) => r.n),
  },
  {
    id: 'purse',
    n: 'Investors are looking',
    days: 5,
    k: 1.2,
    d: (g) => `Show them ${money(g)} in profit, before building costs, over the next 5 full days.`,
    offer: () => (usual() > 15000 ? Math.round((usual() * 5 * 1.2) / 5000) * 5000 : 0),
    add: () => S.days.at(-1)?.[0] || 0,
  },
  {
    id: 'climb',
    n: 'Reach higher',
    days: 7,
    k: 1.5,
    d: (g) => `The skyline committee wants a view. Open a room on floor ${g}.`,
    offer: () => (topFloor() >= 5 && topFloor() + 4 <= HI ? topFloor() + 4 : 0),
    now: () => topFloor(),
  },
];
const dealOf = (o) => DEALS.find((d) => d.id === o?.id),
  dealGoal = (o) => dealOf(o).streak || o.goal,
  dealLeft = (o) => Math.max(0, o.end - dayN());
/* today's average wait; at midnight this is the day that has just closed */
const dayWait = () => {
  const n = S.w.reduce((a, h) => a + h[1], 0);
  return n ? S.w.reduce((a, h) => a + h[0], 0) / n : 0;
};
const dealWorth = (k) =>
  Math.max(25000, Math.round((clamp(usual(), 20000, 4e6) * k * (0.6 + rules().bonus * 0.4)) / 5000) * 5000);

function offerDeal() {
  if (S.deal || S.offer || S.star < 2 || dayN() < S.nextDeal || !$('ask').hidden) return;
  const l = DEALS.filter((d) => d.id !== S.lastDeal)
    .map((d) => [d, d.offer()])
    .filter(([, g]) => g > 0);
  if (!l.length) return;
  const [d, goal] = pick(l);
  S.offer = { id: d.id, goal, pay: dealWorth(d.k) };
  showOffer();
}
let offerUp = false; // an offer survives a reload, its card does not
function showOffer() {
  const o = S.offer,
    d = dealOf(o),
    fee = Math.round(o.pay * 0.3);
  offerUp = true;
  card(
    `Contract: ${d.n}`,
    `${d.d(o.goal)} You have ${d.days} full days. It pays ${money(o.pay)} and lifts your name in the city. If you miss it, you pay ${money(fee)} and your name suffers.`,
    [
      ['Take it on', 'Progress shows on the goals card.', () => answerDeal(true)],
      ['Not now', 'No harm done. Another will come in a few days.', () => answerDeal(false)],
    ],
  );
}
function answerDeal(yes) {
  const o = S.offer;
  if (!o) return;
  S.offer = null;
  offerUp = false;
  S.lastDeal = o.id;
  if (!yes) return void (S.nextDeal = dayN() + 4);
  const d = dealOf(o);
  S.deal = { ...o, from: d.from?.() || 0, start: dayN() + 1, end: dayN() + 1 + d.days, n: 0, bad: 0 };
}
function endDeal(won) {
  const o = S.deal,
    d = dealOf(o),
    fee = Math.round(o.pay * 0.3);
  S.deal = null;
  S.nextDeal = dayN() + 2 + ((R() * 3) | 0);
  if (won) S.deals++;
  book('One-offs', won ? o.pay : -fee);
  S.rep = clamp(S.rep + (won ? 6 : -10), 0, 100);
  sound(won ? 'star' : 'nope');
  card(
    won ? `Contract kept: ${d.n}` : `Contract missed: ${d.n}`,
    won
      ? `${money(o.pay)} is in the bank, and people are talking about you for the right reasons.`
      : `You got to ${dealSays(o)}. That costs you ${money(fee)}, and your name in the city has suffered.`,
    [
      [
        won ? 'Wonderful' : 'Next time',
        `${S.deals} ${S.deals === 1 ? 'contract' : 'contracts'} kept so far.`,
      ],
    ],
  );
}
const dealSays = (o) => {
  const d = dealOf(o),
    n = Math.max(0, o.n);
  return d.streak
    ? `${n} of ${d.streak} days`
    : d.add
      ? `${money(n)} of ${money(o.goal)}`
      : d.id === 'climb'
        ? `floor ${n} of ${o.goal}`
        : `${people(n)} of ${people(o.goal)}`;
};
/* hourly: progress that can be won on the spot */
function dealHour() {
  if (S.offer && !offerUp && $('ask').hidden) showOffer();
  const o = S.deal,
    d = dealOf(o);
  if (!d) return hour() > 10 && hour() < 18 ? offerDeal() : undefined;
  if (d.hour?.()) o.bad = 1;
  if (d.now) {
    const n = d.now(o);
    o.n = d.best ? Math.max(o.n, n) : n;
    if (o.n >= o.goal) endDeal(true);
  }
}
/* midnight, once the books are closed; `day` is the one that has just ended */
function dealNight(day) {
  const o = S.deal,
    d = dealOf(o);
  if (!d) return;
  if (day >= o.start) {
    if (d.add) o.n += d.add();
    const r = d.night?.(o, day);
    if (r === true) o.n++;
    else if (r === false) o.n = 0;
  }
  o.bad = 0;
  if (o.n >= dealGoal(o)) endDeal(true);
  else if (day + 1 >= o.end) endDeal(false);
}
