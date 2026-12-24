'use strict';
/* Sound. Everything is synthesised: struck objects are sums of decaying partials, and friction, air and
   crowds are shaped noise. sound(name) plays one effect; ambience() keeps the background in step with the game. */
const VOL = { fx: 0.8, lift: 0.5, amb: 0.6 };
try {
  const v = JSON.parse(localStorage.getItem('storeys-audio'));
  for (const k in VOL) if (Number.isFinite(v?.[k])) VOL[k] = clamp(v[k], 0, 1);
} catch {}
let A = null; // the live rig, made on the first click or key press because browsers require one

/* ---------- raw material ---------- */
function buffer(ctx, secs, fn, channels = 1, rate = ctx.sampleRate) {
  const n = Math.floor(secs * rate),
    b = ctx.createBuffer(channels, n, rate);
  for (let c = 0; c < channels; c++) fn(b.getChannelData(c), rate, c);
  return b;
}
/* blend the end into the start so a loop has no seam */
function seamless(d, rate) {
  const f = Math.floor(rate * 0.4),
    n = d.length;
  for (let i = 0; i < f; i++) {
    const k = i / f;
    d[n - f + i] = d[n - f + i] * Math.sqrt(1 - k) + d[i] * Math.sqrt(k);
  }
  return [f / rate, n / rate];
}
const white = (d) => {
  for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
};
function brown(d) {
  let v = 0;
  for (let i = 0; i < d.length; i++) d[i] = (v = v * 0.996 + (R() * 2 - 1) * 0.06) * 1.6;
}
/* a room of people: pulse trains through two moving resonances each, with pauses between phrases */
let voiceNo = 0;
function murmur(d, rate) {
  {
    const v = voiceNo++;
    const f0 = v % 2 ? rnd(95, 140) : rnd(170, 230);
    let ph = 0,
      env = 0,
      aim = 0,
      left = 0,
      p = f0,
      a1 = 0,
      b1 = 0,
      a2 = 0,
      b2 = 0,
      c1 = 0,
      c2 = 0,
      r = 0.985;
    for (let i = 0; i < d.length; i++) {
      if (left-- <= 0) {
        left = rate * rnd(0.09, 0.26);
        aim = R() < 0.3 ? 0 : rnd(0.4, 1);
        p = f0 * rnd(0.88, 1.18);
        c1 = 2 * r * Math.cos((6.283 * rnd(300, 750)) / rate);
        c2 = 2 * r * Math.cos((6.283 * rnd(900, 2100)) / rate);
      }
      env += (aim - env) * (40 / rate);
      ph += p / rate;
      let x = (R() - 0.5) * 0.12;
      if (ph > 1) {
        ph -= 1;
        x += 1;
      }
      x *= env;
      const y1 = x + c1 * a1 - r * r * b1,
        y2 = x + c2 * a2 - r * r * b2;
      b1 = a1;
      a1 = y1;
      b2 = a2;
      a2 = y2;
      d[i] += (y1 + y2 * 0.35) * 0.02;
    }
  }
}

/* ---------- signal chain: effects and ambience > gentle limiter > speakers ---------- */
function rig(ac) {
  const g = (v, to) => {
    const n = ac.createGain();
    n.gain.value = v;
    if (to) n.connect(to);
    return n;
  };
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -12;
  lim.ratio.value = 6;
  lim.attack.value = 0.002;
  lim.release.value = 0.18;
  lim.connect(ac.destination);
  const fx = g(VOL.fx, lim),
    amb = g(0, lim),
    room = ac.createConvolver(),
    send = g(0.22, room);
  room.buffer = buffer(
    ac,
    0.9,
    (d, r) => {
      for (let i = 0; i < d.length; i++)
        d[i] = (R() * 2 - 1) * Math.exp((-i / r) * 7) * (i < r * 0.008 ? 0 : 1);
    },
    2,
  );
  room.connect(fx);
  return { ac, fx, amb, send, g, noise: buffer(ac, 2, white), loops: null, last: {} };
}

/* ---------- building blocks; o is where a sound goes ---------- */
function hit(o, t, partials, gain = 1, attack = 0.0015) {
  for (const [f, a, decay] of partials) {
    const s = o.ac.createOscillator(),
      v = o.ac.createGain();
    s.frequency.value = f;
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(a * gain, t + attack);
    v.gain.setTargetAtTime(0, t + attack, decay / 4);
    s.connect(v).connect(o.to);
    s.start(t);
    s.stop(t + decay * 2);
  }
}
/* filtered noise from f to f2, swelling over `a` seconds and dying over the rest */
function hiss(o, t, dur, { type = 'bandpass', f, f2 = f, q = 1, g = 1, a = 0.002 }) {
  const s = o.ac.createBufferSource(),
    b = o.ac.createBiquadFilter(),
    v = o.ac.createGain();
  s.buffer = o.noise;
  s.loop = true;
  b.type = type;
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  b.frequency.exponentialRampToValueAtTime(f2, t + dur);
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(g, t + a);
  v.gain.setTargetAtTime(0, t + a, Math.max(0.003, (dur - a) / 4));
  s.connect(b).connect(v).connect(o.to);
  s.start(t, R() * 1.5);
  s.stop(t + dur * 1.6 + 0.02);
}
const knock = (o, t, g, k = 1) => {
  hiss(o, t, 0.03, { f: 1900 * k, q: 0.7, g: g * 0.9 });
  hit(
    o,
    t,
    [
      [172 * k, 0.8, 0.13],
      [391 * k, 0.45, 0.08],
      [742 * k, 0.25, 0.05],
    ],
    g,
  );
};
const coin = (o, t, g) => {
  const f = rnd(3800, 5600);
  hiss(o, t, 0.012, { f: 7000, g: g * 0.6 });
  hit(
    o,
    t,
    [
      [f, 0.5, 0.16],
      [f * 1.47, 0.35, 0.1],
      [f * 2.09, 0.2, 0.06],
    ],
    g,
  );
};
const thud = (o, t, g) => {
  hit(
    o,
    t,
    [
      [58, 1, 0.24],
      [97, 0.6, 0.14],
    ],
    g,
  );
  hiss(o, t, 0.12, { type: 'lowpass', f: 700, f2: 160, g: g * 0.9 });
};
const clank = (o, t, g, k = 1) => {
  hiss(o, t, 0.02, { f: 3600, g: g * 0.7 });
  hit(
    o,
    t,
    [
      [523 * k, 0.4, 0.3],
      [1187 * k, 0.35, 0.22],
      [1931 * k, 0.25, 0.16],
      [3170 * k, 0.15, 0.1],
    ],
    g * 0.6,
  );
};
const slide = (o, t, dur, g) => {
  hiss(o, t, dur, { f: 520, f2: 950, q: 0.8, g: g * 0.5, a: dur * 0.6 });
  hiss(o, t, dur, { type: 'highpass', f: 4200, g: g * 0.07, a: dur * 0.6 });
};

const FX = {
  /* carpentry: uneven hammer blows, the nail ringing higher as it goes in, then the piece settles */
  build(o, t) {
    for (let i = 0; i < 4; i++) {
      const u = t + i * 0.135 + rnd(0, 0.024),
        g = 0.42 + i * 0.07;
      knock(o, u, g, rnd(0.94, 1.06));
      hit(
        o,
        u,
        [
          [2650 + i * 210, 0.16, 0.07],
          [4380 + i * 260, 0.09, 0.05],
        ],
        g,
      );
    }
    thud(o, t + 0.64, 0.5);
  },
  /* concrete: gravel drag, then a heavy drop */
  slab(o, t) {
    hiss(o, t, 0.26, { f: 900, f2: 420, q: 0.6, g: 0.4, a: 0.14 });
    for (let i = 0; i < 9; i++)
      hiss(o, t + R() * 0.25, 0.012, { f: rnd(1500, 4200), q: 2, g: rnd(0.1, 0.35) });
    thud(o, t + 0.25, 0.85);
  },
  /* steelwork: ratchet clicks, then a girder clank */
  steel(o, t) {
    for (let i = 0; i < 6; i++) {
      hiss(o, t + i * 0.048, 0.012, { f: 3100, q: 3, g: 0.5 });
      hit(o, t + i * 0.048, [[1480, 0.12, 0.03]]);
    }
    clank(o, t + 0.34, 0.7);
    clank(o, t + 0.47, 0.4, 0.93);
    thud(o, t + 0.34, 0.45);
  },
  /* boom, then rubble that thins out as it settles */
  raze(o, t) {
    thud(o, t, 1);
    hiss(o, t, 1.2, { type: 'lowpass', f: 420, f2: 90, g: 0.8, a: 0.03 });
    hiss(o, t, 1.3, { f: 1500, f2: 500, q: 0.4, g: 0.22, a: 0.06 });
    for (let i = 0; i < 34; i++) {
      const u = t + 0.04 + R() ** 1.8 * 1.15;
      hiss(o, u, rnd(0.01, 0.05), { f: rnd(500, 3200), q: 1.5, g: rnd(0.1, 0.5) * (1.3 - (u - t)) });
      if (i % 6 === 0) knock(o, u, 0.22, rnd(0.6, 1.3));
    }
  },
  /* a soft felt-hammer chime, then doors breathing open */
  lift(o, t) {
    hit(
      o,
      t,
      [
        [523, 0.1, 0.7],
        [1046, 0.018, 0.3],
      ],
      1,
      0.012,
    );
    hit(
      o,
      t + 0.17,
      [
        [392, 0.08, 0.8],
        [784, 0.012, 0.3],
      ],
      1,
      0.012,
    );
    hiss(o, t + 0.2, 0.5, { type: 'lowpass', f: 420, f2: 700, g: 0.07, a: 0.28 });
  },
  /* mechanical till: keys, bell, drawer, loose change */
  till(o, t) {
    for (const d of [0, 0.07]) hiss(o, t + d, 0.02, { f: 2300, q: 1.5, g: 0.5 });
    hit(o, t + 0.13, [
      [2093, 0.3, 0.9],
      [2110, 0.12, 0.8],
      [5630, 0.1, 0.35],
      [8900, 0.04, 0.15],
    ]);
    slide(o, t + 0.17, 0.22, 0.7);
    thud(o, t + 0.38, 0.35);
    for (let i = 0; i < 9; i++) coin(o, t + 0.4 + R() ** 1.4 * 0.42, rnd(0.1, 0.26));
  },
  /* new tenants: key in the lock, latch, door closing */
  door(o, t) {
    for (const d of [0, 0.05, 0.12]) hiss(o, t + d, 0.012, { f: rnd(3600, 5200), q: 4, g: 0.4 });
    hit(o, t + 0.2, [
      [1240, 0.16, 0.04],
      [2310, 0.1, 0.03],
    ]);
    knock(o, t + 0.42, 0.45, 0.62);
    thud(o, t + 0.42, 0.3);
    hiss(o, t + 0.46, 0.015, { f: 2600, q: 2, g: 0.3 });
  },
  /* a drawing sheet pulled off the board */
  undo(o, t) {
    hiss(o, t, 0.24, { f: 1300, f2: 4600, q: 0.7, g: 0.4, a: 0.16 });
    for (let i = 0; i < 7; i++) hiss(o, t + R() * 0.2, 0.01, { type: 'highpass', f: 3500, g: rnd(0.1, 0.3) });
  },
  /* knuckles on a solid door: that will not go there */
  nope(o, t) {
    knock(o, t, 0.4, 0.6);
    knock(o, t + 0.13, 0.32, 0.57);
  },
  click(o, t) {
    hiss(o, t, 0.01, { f: 2900, q: 1, g: 0.9 });
    hit(o, t, [[1150, 0.16, 0.025]]);
    hiss(o, t + 0.035, 0.008, { f: 2100, q: 1, g: 0.45 });
  },
  /* a hand-cranked alarm bell */
  alarm(o, t) {
    for (let i = 0; i < 26; i++)
      hit(
        o,
        t + i * 0.055,
        [
          [i % 2 ? 1180 : 1245, 0.16, 0.16],
          [2890, 0.06, 0.09],
          [4710, 0.03, 0.05],
        ],
        i < 4 ? 0.5 + i * 0.12 : i > 21 ? 0.7 - (i - 21) * 0.1 : 0.9,
      );
  },
  /* tower bells over an applauding crowd */
  star(o, t) {
    [523.25, 659.25, 783.99].forEach((f, i) =>
      hit(o, t + i * 0.24, [
        [f * 0.5, 0.1, 2],
        [f, 0.2, 1.9],
        [f * 1.19, 0.05, 1.1],
        [f * 2, 0.1, 1.2],
        [f * 2.74, 0.05, 0.6],
      ]),
    );
    for (let i = 0; i < 230; i++) {
      const u = R() * 3.2,
        g = Math.min(1, u * 3) * Math.min(1, (3.3 - u) * 0.8);
      hiss(o, t + 0.2 + u, 0.022, { f: rnd(900, 2300), q: 1.2, g: g * rnd(0.05, 0.2) });
    }
  },
};

/* ---------- playing ---------- */
const GAP = { lift: 2.4, door: 0.6, click: 0.04, till: 3 }; // seconds before the same effect may repeat
function voice(o, name, t, pan = 0, gain = 1) {
  const v = o.g(gain),
    p = o.ac.createStereoPanner();
  p.pan.value = clamp(pan, -0.8, 0.8);
  v.connect(p);
  p.connect(o.fx);
  p.connect(o.send);
  FX[name]({ ac: o.ac, noise: o.noise, to: v }, t);
  setTimeout(() => p.disconnect(), 7000);
}
function sound(name, pan, gain) {
  if (!A || A.ac.state !== 'running' || !VOL.fx || document.hidden) return;
  const t = A.ac.currentTime;
  if (t - (A.last[name] ?? -9) < (GAP[name] || 0.06) * (name === 'lift' ? 1 + speed / 4 : 1)) return;
  A.last[name] = t;
  voice(A, name, t + 0.005, pan, gain);
}
/* a sound at a place in the tower: silent off screen, quieter when zoomed out */
function soundAt(name, f, x, gain = 1) {
  const sx = wx(x * CW),
    sy = wy(FY(f));
  if (sx < 0 || sx > vw || sy < -20 || sy > vh) return;
  sound(name, (sx / vw) * 1.4 - 0.7, gain * clamp(cam.z / 1.8, 0.2, 1));
}

/* ---------- background ---------- */
/* built a small piece at a time, because generating it all at once would freeze the game for a moment */
function loops(o) {
  const live = {},
    add = (name, secs, fn, passes, rate, filters) => {
      const b = o.ac.createBuffer(1, Math.floor(secs * rate), rate),
        d = b.getChannelData(0);
      for (let i = 0; i < passes; i++) o.jobs.push(() => fn(d, rate));
      o.jobs.push(() => {
        const s = o.ac.createBufferSource(),
          v = o.g(0, o.amb);
        [s.loopStart, s.loopEnd] = seamless(d, rate);
        s.buffer = b;
        s.loop = true;
        let n = s;
        for (const [type, f, q = 0.7] of filters) {
          const k = o.ac.createBiquadFilter();
          k.type = type;
          k.frequency.value = f;
          k.Q.value = q;
          n = n.connect(k);
        }
        n.connect(v);
        s.start(0, s.loopStart);
        live[name] = v.gain;
      });
    };
  o.jobs = [];
  add('traffic', 7, brown, 1, 8000, [['lowpass', 420]]);
  add('wind', 6, white, 1, 8000, [
    ['bandpass', 480, 0.9],
    ['lowpass', 900],
  ]);
  add('rain', 4, white, 1, 24000, [
    ['highpass', 1400],
    ['lowpass', 8500],
  ]);
  add('people', 6, murmur, 12, 16000, [
    ['highpass', 180],
    ['lowpass', 2600],
  ]);
  return live;
}
const amb = (o = A) => ({ ac: o.ac, noise: o.noise, to: o.amb });
function drop() {
  hiss(amb(), A.ac.currentTime, 0.018, { f: rnd(1800, 5200), q: 5, g: rnd(0.04, 0.14) });
}
function carPass() {
  const t = A.ac.currentTime,
    d = rnd(2.6, 4.2),
    p = A.ac.createStereoPanner(),
    s = R() < 0.5 ? -0.9 : 0.9;
  p.pan.setValueAtTime(s, t);
  p.pan.linearRampToValueAtTime(-s, t + d);
  p.connect(A.amb);
  const o = { ac: A.ac, noise: A.noise, to: p },
    wet = S.wx === 'rain' ? 1.7 : 1;
  hiss(o, t, d, { f: 620, f2: 380, q: 0.6, g: 0.16 * wet, a: d * 0.45 });
  hiss(o, t, d, { type: 'lowpass', f: 150, f2: 105, g: 0.3, a: d * 0.45 });
  setTimeout(() => p.disconnect(), 9000);
}
function bird() {
  const t = A.ac.currentTime,
    f = rnd(2900, 4300),
    n = 2 + ((R() * 4) | 0),
    p = A.ac.createStereoPanner();
  p.pan.value = rnd(-0.8, 0.8);
  p.connect(A.amb);
  for (let i = 0; i < n; i++) {
    const s = A.ac.createOscillator(),
      v = A.ac.createGain(),
      u = t + i * rnd(0.1, 0.15);
    s.frequency.setValueAtTime(f * rnd(0.95, 1.1), u);
    s.frequency.exponentialRampToValueAtTime(f * rnd(1.15, 1.4), u + 0.03);
    s.frequency.exponentialRampToValueAtTime(f * 0.86, u + 0.085);
    v.gain.setValueAtTime(0, u);
    v.gain.linearRampToValueAtTime(0.035, u + 0.015);
    v.gain.linearRampToValueAtTime(0, u + 0.09);
    s.connect(v).connect(p);
    s.start(u);
    s.stop(u + 0.1);
  }
  setTimeout(() => p.disconnect(), 3000);
}
/* called a few times a second: levels follow the hour, the weather, the crowd and where you are looking */
function ambience(secs) {
  if (!A || A.ac.state !== 'running') return;
  const t = A.ac.currentTime,
    set = (p, v, k = 0.5) => p?.setTargetAtTime(v, t, k),
    paused = !speed && $('dlg').hidden;
  set(A.fx.gain, VOL.fx, 0.05);
  set(A.amb.gain, VOL.amb * (paused ? 0.3 : 1), 0.25);
  if (!VOL.amb) return;
  A.loops ||= loops(A);
  A.jobs.shift()?.();
  const h = hour(),
    night = dark(h),
    street = clamp(1 + cam.y / 900, 0.15, 1), // 1 at street level, fading with height
    high = clamp(-cam.y / 1100, 0, 1),
    rain = S.wx === 'rain',
    snow = S.wx === 'snow';
  let near = 0;
  for (const a of agents) {
    const x = wx(a.x * CW),
      y = wy(FY(a.y ?? a.f));
    if (x > 0 && x < vw && y > 0 && y < vh) near++;
  }
  set(A.loops.traffic, 0.34 * street * (1 - night * 0.55) * (snow ? 0.55 : 1));
  set(A.loops.wind, (0.03 + high * 0.2) * (0.7 + 0.3 * Math.sin(t * 0.37) + 0.2 * Math.sin(t * 0.91)), 1);
  set(A.loops.rain, rain ? 0.085 : 0, 1.5);
  set(A.loops.people, Math.min(0.5, Math.sqrt(near) * 0.045) * clamp(cam.z / 1.5, 0.3, 1), 0.8);
  if (paused) return;
  if (R() < secs * 0.16 * street * (1 - night * 0.6)) carPass();
  if (rain) for (let i = 0; i < 4; i++) if (R() < 0.7) setTimeout(drop, R() * secs * 1000);
  if (S.wx === 'clear' && h > 5.5 && h < 19 && R() < secs * (h < 9 ? 0.4 : 0.1)) bird();
}
function setVolume(k, v) {
  VOL[k] = clamp(v, 0, 1);
  try {
    localStorage.setItem('storeys-audio', JSON.stringify(VOL));
  } catch {}
  ambience(0);
}
function wake() {
  try {
    A ||= rig(new AudioContext());
    if (A.ac.state === 'suspended' && !document.hidden) A.ac.resume();
  } catch {}
}
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, wake, true);
document.addEventListener('visibilitychange', () => {
  if (A) document.hidden ? A.ac.suspend() : A.ac.resume();
});
/* renders one effect without speakers, for tests/sounds.py */
async function renderSound(name) {
  const o = rig(new OfflineAudioContext(2, 48000 * 4.5, 48000));
  o.fx.gain.value = 0.8;
  voice(o, name, 0.01);
  return (await o.ac.startRendering()).getChannelData(0);
}
