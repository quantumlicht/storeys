/* A small ready-made tower for the tests; new games start on an empty lot. */
function sampleTower() {
  blank();
  const M = 15; // starts the tower near the middle of the lot
  for (let x = M + 16; x < M + 44; x++) built[row(0)][x] = 2;
  mk('lift', 0, M + 29, { lo: 0, hi: 3 });
  mk('cafe', 0, M + 34);
  for (const [t, f, x] of [
    ['office', 1, 17],
    ['office', 1, 23],
    ['office', 1, 32],
    ['apt', 1, 38],
    ['office', 2, 23],
    ['office', 2, 32],
  ]) {
    const r = mk(t, f, M + x);
    r.n = D[t].n0;
    if (t === 'apt') r.in = 4;
  }
  for (let x = M + 17; x < M + 44; x++) built[row(1)][x] ||= 1;
  graph();
  for (const r of items.values()) sched(r, 0);
  stale = true;
  palette();
  S.last = {};
}
