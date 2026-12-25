'use strict';
/* Canvas drawing. Reads the state in sim.js and never changes the economy. */

const cv = $('cv'),
  front = cv.getContext('2d', { alpha: false }),
  back = document.createElement('canvas').getContext('2d'); // the painted scene: street, floors, rooms, shafts
const base = document.createElement('canvas').getContext('2d', { alpha: false }); // sky and scene combined, ready to copy
let g = front; // whichever canvas is being drawn on
let vw = 0,
  vh = 0,
  dpr = 1;
const spr = new Map();
const TINT = {
    office: '#2f6fc9',
    apt: '#1f8f5f',
    studio: '#7cc59b',
    family: '#0f5c43',
    cowork: '#79b4ea',
    hq: '#143f82',
    gym: '#ff7a59',
    hotel: '#9b63dd',
    suite: '#6a35b0',
    pent: '#c23fb8',
    cafe: '#f5a92f',
    rest: '#d9481f',
    shop: '#f77fa6',
    cinema: '#8f1d3a',
    garden: '#a5dc4a',
    obs: '#48d3e6',
    laundry: '#d8c49a',
    waste: '#7a5a30',
    guard: '#3a4fa0',
    metro: '#f2e04a',
    stairs: '#dfe7ea',
    escalator: '#b9cdd6',
    lift: '#5f7280',
    service: '#46552c',
    express: '#1b2a4a',
  },
  PALE = new Set(['cafe', 'shop', 'garden', 'obs', 'laundry', 'metro', 'stairs', 'escalator', 'studio', 'cowork', 'gym']),
  TAG = {
    apt: 'Apartment',
    studio: 'Studio',
    cowork: 'Co-working',
    hotel: 'Hotel',
    lift: 'Lift',
    service: 'Service',
    express: 'Express',
  };
let only1 = ''; // the one kind being picked out
const box = (c, x, y, w, h, f, r = 0) => {
    c.fillStyle = f;
    if (r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    } else c.fillRect(x, y, w, h);
  },
  dot = (c, x, y, r, f) => {
    c.fillStyle = f;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
const tri = (c, f, ...p) => {
  c.fillStyle = f;
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.fill();
};
const plantD = (c, x, y, s = 1) => {
  box(c, x - 2.5 * s, y - 5 * s, 5 * s, 5 * s, '#c65f3f', 1);
  for (const [a, b] of [
    [-4, -9],
    [0, -13],
    [4, -9],
  ]) {
    c.strokeStyle = '#2f8f5b';
    c.lineWidth = 2.2 * s;
    c.beginPath();
    c.moveTo(x, y - 5 * s);
    c.quadraticCurveTo(x + a * s * 0.3, y + b * s * 0.8, x + a * s, y + b * s);
    c.stroke();
  }
};
const lampD = (c, x) => {
  box(c, x - 0.5, 3, 1, 4, '#556');
  tri(c, '#ffd166', x - 4, 10, x - 2, 6, x + 2, 6, x + 4, 10);
};
/* ---------- the lobby: one refit per star, from bare plaster to brass and stone ---------- */
const LOBBIES = [
  0,
  { n: 'Plain plaster', wall: '#dfe1da', low: '#c9ccc3', floor: '#b3b6ae', top: '#9aa39f' },
  { n: 'Fresh paint', wall: '#f3ead7', low: '#dcc7a2', floor: '#cdb48a', top: '#1f8a8c' },
  { n: 'Timber and brick', wall: '#e9c9a0', low: '#a9683f', floor: '#7d4a2c', top: '#5a3220' },
  { n: 'Green marble', wall: '#2f6457', low: '#234c43', floor: '#e6ddc6', top: '#c9a24a' },
  { n: 'Ivory and brass', wall: '#f7f0de', low: '#2b3557', floor: '#1d2540', top: '#d8ab45' },
];
function lobbyWall(c, X, y, w, star) {
  const k = LOBBIES[star];
  box(c, X, y, w, FH, k.wall);
  box(c, X, y + 22, w, 11, k.low);
  box(c, X, y, w, 3, k.top);
  if (star > 2) box(c, X, y + 30.5, w, 2.5, k.floor);
  if (star > 3) {
    box(c, X, y + 21.2, w, 0.9, k.top);
    box(c, X, y + 4, w, 0.6, k.top);
  }
}
/* one tile of detail at (X, y); wide pieces are drawn only where the next tile is lobby too */
/* sky lobbies swap the upper wall for a long window */
function skyGlass(c, X, y, w, n) {
  box(c, X, y + 5, w, 15, mix('#bfe6ea', '#2b3566', n));
  c.fillStyle = mix('#e9f7f5', '#46518c', n);
  for (let a = X + 5; a < X + w - 8; a += 36) {
    c.beginPath();
    c.moveTo(a, y + 20);
    c.lineTo(a + 7, y + 5);
    c.lineTo(a + 13, y + 5);
    c.lineTo(a + 6, y + 20);
    c.fill();
  }
  for (let a = X; a < X + w; a += 24) box(c, a, y + 5, 1, 15, '#ffffffb0');
  box(c, X, y + 20, w, 1.2, '#fffdf6');
}
function lobbyTile(c, x, X, y, star, wide, sky = false) {
  c.save();
  c.translate(X, y);
  const k = LOBBIES[star],
    m = x % 20;
  if (star === 3 && x % 2 && !sky)
    for (const [a, b] of [
      [1, 7],
      [6, 11],
      [2, 15],
      [7, 19],
    ])
      box(c, a, b, 4, 1.6, '#d3a878');
  if (star === 4 && !sky) {
    c.strokeStyle = '#6fa394';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(0, 8 + (x % 3) * 4);
    c.quadraticCurveTo(6, 5 + (x % 4) * 4, 12, 11 + (x % 5) * 2);
    c.stroke();
  }
  if (star === 5) {
    c.strokeStyle = '#d8ab4590';
    c.lineWidth = 0.6;
    if (!sky) c.strokeRect(2, 7, 8, 12);
    tri(c, '#d8ab45', 6, 23.5, 9, 26.5, 6, 29.5, 3, 26.5);
  }
  /* pillars */
  if (x % 5 === 2) {
    if (star === 1) box(c, 4, 3, 3.4, 30, '#b9beb6');
    if (star === 2) {
      box(c, 3, 3, 5, 30, '#fffaf0');
      box(c, 7, 3, 1.4, 30, '#cbb58d');
    }
    if (star === 3) {
      box(c, 3, 3, 6, 30, '#7d4a2c');
      box(c, 4.2, 3, 1.4, 30, '#a9683f');
    }
    if (star > 3) {
      const shaft = star === 4 ? '#f1ead8' : '#fffdf6';
      box(c, 3, 5, 6, 27, shaft);
      for (const a of [4.6, 6.8]) box(c, a, 7, 0.6, 22, '#cdbf9c');
      box(c, 1.6, 3, 8.8, 2.6, k.top);
      box(c, 1.6, 30.4, 8.8, 2.6, k.top);
    }
  }
  /* lights */
  if (x % 10 === 0) {
    if (star === 1) {
      box(c, 5.6, 3, 0.8, 5, '#555');
      dot(c, 6, 9, 1.7, '#fff1b8');
    }
    if (star === 2) lampD(c, 6);
    if (star === 3)
      for (const [a, b] of [
        [1, 9],
        [6, 12],
        [11, 9],
      ]) {
        box(c, a - 0.3, 3, 0.6, b - 4, '#3a2417');
        dot(c, a, b, 2, '#ffc56b');
      }
    if (star > 3) {
      box(c, 5.7, 3, 0.7, 4, k.top);
      for (const [r, b] of star === 4
        ? [[6, 8]]
        : [
            [8, 8],
            [5, 11.5],
          ]) {
        box(c, 6 - r, b, r * 2, 1, k.top);
        for (let a = -r; a <= r; a += r / 2) {
          dot(c, 6 + a, b - 0.8, 0.9, star === 5 ? '#ff9d3c' : '#fff3c4');
          tri(c, star === 5 ? '#6fb3cf' : '#e9f6ff', 6 + a - 0.8, b + 1, 6 + a + 0.8, b + 1, 6 + a, b + 3.4);
        }
      }
    }
  }
  /* greenery grows grander too */
  if (x % 10 === 5 && !(star === 5 && m === 15)) {
    if (star === 1) {
      box(c, 3.4, 27.5, 5, 5.5, '#8b9189', 1);
      box(c, 4.4, 25.6, 3, 2, '#e9ebe4');
    } else if (star < 4) plantD(c, 6, 33, star === 3 ? 1.15 : 1);
    else {
      box(c, 2.6, 27, 6.8, 6, k.top, 1);
      box(c, 5.5, 20, 1, 8, '#6d452d');
      dot(c, 6, 18, 4.6, '#2f8f5b');
      dot(c, 4.6, 16.8, 2.2, '#54b274');
    }
  }
  /* somewhere to sit */
  if (m === 3 && wide) {
    if (star === 1)
      for (const a of [2, 11]) {
        box(c, a, 26, 6, 1.2, '#6b7470');
        box(c, a, 20.5, 1.1, 6, '#6b7470');
        box(c, a + 0.4, 27, 0.9, 6, '#4a524e');
        box(c, a + 4.7, 27, 0.9, 6, '#4a524e');
      }
    if (star > 1) {
      const cloth = ['', '', '#1f8a8c', '#c65f3f', '#8b2f3c', '#3b4a86'][star];
      box(c, 1, 22.5, 21, 6, cloth, 2);
      box(c, 0, 25, 3.4, 7, cloth, 1.4);
      box(c, 19.6, 25, 3.4, 7, cloth, 1.4);
      box(c, 2.6, 26.6, 17.6, 4.6, '#ffffff30', 1.2);
      if (star > 3) box(c, 0.6, 31.6, 21.8, 1.2, k.top);
    }
  }
  /* a centrepiece every twenty tiles */
  if (m === 13 && wide && !(sky && star === 4)) {
    if (star === 1) {
      box(c, 1, 10, 20, 8, '#f6f6f0');
      box(c, 3, 12, 11, 1, '#8b9189');
      box(c, 3, 14.6, 15, 1, '#8b9189');
    }
    if (star === 2) {
      box(c, 1, 8, 20, 10, '#fff');
      box(c, 2.4, 9.4, 17.2, 7.2, '#7fd1c7');
      tri(c, '#1f8a8c', 2.4, 16.6, 8, 11, 12, 14.6, 15, 12, 19.6, 16.6);
      dot(c, 16, 11.4, 1.2, '#ffd166');
    }
    if (star === 3) {
      box(c, 0, 21.4, 23, 2.2, '#3a2417');
      box(c, 1, 23.4, 21, 9.6, '#c98f5a');
      for (let a = 3; a < 21; a += 4) box(c, a, 24.6, 0.8, 7.4, '#a9683f');
      box(c, 9, 18.6, 5, 3, '#ffd166', 1);
    }
    if (star === 4) {
      for (const a of [0, 12]) {
        box(c, a, 11, 10, 13, k.top);
        dot(c, a + 5, 11, 5, k.top);
        box(c, a + 1.2, 11, 7.6, 11.8, '#cfe8e4');
        dot(c, a + 5, 11, 3.8, '#cfe8e4');
        tri(c, '#ffffffa0', a + 2, 22, a + 6, 9, a + 8, 9, a + 4, 22);
      }
    }
    if (star === 5) {
      /* a stone fountain */
      box(c, 1, 28.5, 22, 4.5, '#e8dcc0', 1.4);
      box(c, 2.4, 28, 19.2, 1.4, '#7fc4d6');
      box(c, 10.6, 18, 2.8, 10.5, '#e8dcc0');
      box(c, 6, 20.4, 12, 1.8, '#d8ab45', 0.9);
      c.strokeStyle = '#a9dcea';
      c.lineWidth = 0.9;
      for (const d of [-1, 1]) {
        c.beginPath();
        c.moveTo(12, 17.6);
        c.quadraticCurveTo(12 + d * 5, 11, 12 + d * 8, 28);
        c.stroke();
      }
      dot(c, 12, 16.6, 1.6, '#d8ab45');
    }
  }
  c.restore();
}
/* every room is a stage set 36px high: wall, wainscot shadow, props, floor slab */
function room(c, t, v, w) {
  const X = w * CW,
    F = 33;
  const wall = (a, b) => {
    box(c, 0, 0, X, F, a);
    box(c, 0, F - 9, X, 9, b);
  };
  const glass = (x, y, a, h) => {
    box(c, x, y, a, h, '#bfe6ea');
    tri(c, '#dff5f4', x + a * 0.15, y + h, x + a * 0.5, y, x + a * 0.75, y, x + a * 0.4, y + h);
    c.strokeStyle = '#ffffffcc';
    c.lineWidth = 1.2;
    c.strokeRect(x, y, a, h);
  };
  if (t === 'office') {
    const p = [
      ['#f0e6d2', '#dccdb2'],
      ['#d5e6e3', '#b9d3cf'],
      ['#f3d9cc', '#e2bfae'],
    ][v % 3];
    wall(...p);
    glass(5, 6, 19, 13);
    glass(48, 6, 19, 13);
    for (const x of [6, 27, 48]) {
      box(c, x, 23, 16, 2, '#8a5a3c');
      box(c, x + 1, 25, 1.6, 8, '#6d452d');
      box(c, x + 13.4, 25, 1.6, 8, '#6d452d');
      box(c, x + 7, 16, 7, 5, '#263b4a', 1);
      box(c, x + 8, 17, 5, 3, '#7fd1d6');
      box(c, x + 10, 21, 1.4, 2, '#263b4a');
    }
    if (v % 2) {
      box(c, 28, 7, 16, 9, '#fff');
      c.strokeStyle = '#ff7657';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(30, 14);
      c.lineTo(34, 11);
      c.lineTo(38, 12.5);
      c.lineTo(42, 8.5);
      c.stroke();
    } else {
      box(c, 29, 8, 5, 7, '#e4572e');
      box(c, 36, 8, 5, 7, '#2e86ab');
    }
  } else if (t === 'apt') {
    const p = [
      ['#f7c9b8', '#e8ae9b'],
      ['#c9dcc0', '#adc6a2'],
      ['#cfd3ee', '#b1b7dd'],
      ['#f6dfa4', '#e6c983'],
    ][v % 4];
    wall(...p);
    glass(28, 6, 15, 14);
    box(c, 26, 5, 4, 17, '#fff8');
    box(c, 41, 5, 4, 17, '#fff8');
    box(c, 2, 20, 2, 13, '#7a4b32');
    box(c, 3, 26, 21, 6, '#fff', 1.5);
    box(c, 3, 24, 7, 4, '#fdf6ea', 1.5);
    box(c, 11, 25, 13, 7, ['#2e86ab', '#e4572e', '#7a4fa3', '#3c9d6b'][v % 4], 1.5);
    box(c, 46, 21, 22, 6, ['#d94f86', '#f3a712', '#34506b', '#e4572e'][v % 4], 2);
    box(c, 45, 24, 24, 7, ['#b93e6f', '#d08d0a', '#263c52', '#c04420'][v % 4], 2);
    box(c, 50, 8, 12, 8, '#7a4b32');
    box(c, 51, 9, 10, 6, '#ffe9c9');
    lampD(c, 16);
    plantD(c, 38, 33, 0.8);
  } else if (t === 'studio') {
    const p = [
      ['#f3e3c3', '#dcc79d', '#e4572e'],
      ['#cfe3ea', '#aecbd6', '#7a4fa3'],
      ['#e6d5ea', '#ccb4d3', '#3c9d6b'],
      ['#d9e6c8', '#bdd0a5', '#2e86ab'],
    ][v % 4];
    wall(p[0], p[1]);
    glass(20, 5, 12, 11);
    /* a loft bed with a desk below */
    box(c, 3, 13, 15, 4, '#fff', 1.2);
    box(c, 7, 12, 11, 4.4, p[2], 1.2);
    box(c, 2, 17, 17, 1.6, '#7a4b32');
    box(c, 2, 17, 1.4, 16, '#7a4b32');
    box(c, 17.6, 17, 1.4, 16, '#7a4b32');
    box(c, 5, 25, 11, 1.5, '#8a5a3c');
    box(c, 8, 21, 6, 4, '#263b4a', 0.8);
    box(c, 23, 23, 10, 10, '#f4f1ea', 1);
    box(c, 22, 21.6, 12, 1.8, '#8a5a3c');
    dot(c, 28, 20.4, 1.7, p[2]);
  } else if (t === 'family') {
    const p = [
      ['#f6dcc0', '#e2bf98', '#3c9d6b'],
      ['#cfe0ee', '#adc6da', '#e4572e'],
      ['#e9e0b8', '#d1c58f', '#7a4fa3'],
    ][v % 3];
    wall(p[0], p[1]);
    glass(42, 5, 24, 15);
    box(c, 40, 4, 4, 18, '#fff9');
    box(c, 64, 4, 4, 18, '#fff9');
    /* bunk beds, a table for five, a sofa */
    box(c, 3, 9, 1.6, 24, '#8a5a3c');
    box(c, 25, 9, 1.6, 24, '#8a5a3c');
    for (const [y, f] of [
      [13, p[2]],
      [25, '#f3a712'],
    ]) {
      box(c, 4, y, 21, 4.6, '#fff', 1);
      box(c, 10, y - 0.6, 15, 5, f, 1);
    }
    box(c, 32, 24, 28, 2, '#8a5a3c');
    for (const x of [34, 56]) box(c, x, 26, 1.8, 7, '#6d452d');
    for (const x of [38, 45, 52]) box(c, x, 22, 3.6, 2, '#fff', 0.8);
    box(c, 73, 21, 27, 6, p[2], 2);
    box(c, 72, 24.4, 29, 7, p[2], 2);
    box(c, 72, 29, 29, 2.4, '#0002');
    box(c, 76, 7, 9, 7, '#7a4b32');
    box(c, 77, 8, 7, 5, '#ffe9c9');
    box(c, 88, 9, 7, 6, '#7a4b32');
    box(c, 89, 10, 5, 4, '#7fd1d6');
    lampD(c, 66);
    plantD(c, 104, 33, 0.8);
  } else if (t === 'cowork') {
    wall(...[
      ['#e9efe0', '#cad6bb'],
      ['#f5e4cf', '#dfc6a5'],
      ['#dfe7f0', '#c0cddb'],
    ][v % 3]);
    /* bare brick, one long table, a phone booth */
    for (let y = 3; y < 20; y += 4)
      for (let x = 2 + ((y >> 2) % 2) * 4; x < 24; x += 8) box(c, x, y, 7, 3, '#c98567');
    glass(30, 5, 30, 12);
    box(c, 12, 23.4, 54, 2, '#b98350');
    for (const x of [14, 38, 62]) box(c, x, 25, 1.8, 8, '#5a4636');
    for (const [x, f] of [
      [18, '#e4572e'],
      [30, '#2e86ab'],
      [43, '#f3a712'],
      [54, '#3c9d6b'],
    ]) {
      box(c, x, 18.6, 7, 4.8, '#263b4a', 0.8);
      box(c, x + 1, 19.5, 5, 3, '#7fd1d6');
      box(c, x + 1, 28, 5, 1.8, f, 0.8);
      box(c, x + 3, 29, 1, 4, '#444');
    }
    lampD(c, 40);
    box(c, 72, 7, 14, 26, '#34506b', 1.5);
    box(c, 74, 10, 10, 16, '#bfe6ea', 1);
    box(c, 82.6, 20, 1.2, 4, '#ffd166');
    plantD(c, 91, 33, 0.9);
  } else if (t === 'hq') {
    const p = ['#c9a24a', '#ff7657'][v % 2];
    wall('#e4e8ea', '#c3ccd1');
    box(c, 0, 0, X, 3, '#27454f');
    for (const x of [44, 70]) glass(x, 6, 24, 14);
    /* reception with a logo, a boardroom, a corner office */
    box(c, 3, 6, 34, 17, '#27454f', 1);
    tri(c, p, 14, 19, 20, 9, 26, 19);
    dot(c, 20, 16.6, 1.8, '#f4f1ea');
    box(c, 8, 24, 24, 9, '#8a5a3c', 1);
    box(c, 7, 22.6, 26, 2, '#f4f1ea');
    box(c, 46, 24, 46, 2.4, '#6d452d', 1);
    box(c, 67, 26, 4, 7, '#4d2e1f');
    for (const x of [48, 57, 66, 75, 84]) box(c, x, 19.5, 5, 4.5, '#34506b', 1.2);
    box(c, 99, 3, 1.4, 30, '#7b868e');
    glass(104, 6, 34, 13);
    box(c, 108, 23, 26, 2.4, '#4d2e1f');
    box(c, 110, 25, 2, 8, '#3a2216');
    box(c, 130, 25, 2, 8, '#3a2216');
    box(c, 117, 16.6, 9, 6, '#263b4a', 1);
    box(c, 118, 17.6, 7, 4, '#7fd1d6');
    plantD(c, 103, 33, 0.8);
    plantD(c, 139, 33, 0.8);
  } else if (t === 'gym') {
    wall('#dfe3ee', '#b9c0d4');
    box(c, 0, 0, X, 4, '#ff7657');
    /* a mirror, a treadmill, a rack of weights, a bench */
    box(c, 5, 7, 48, 15, '#c8e6ee');
    tri(c, '#e2f4f6', 12, 22, 24, 7, 31, 7, 19, 22);
    for (const x of [7, 30]) {
      box(c, x, 30, 19, 2.6, '#263b4a', 1);
      box(c, x + 15, 18, 1.6, 12, '#5a656b');
      box(c, x + 12, 17, 6, 2, '#ff7657', 0.8);
    }
    for (const y of [12, 19, 26]) {
      box(c, 58, y + 3, 19, 1.4, '#5a656b');
      for (const [x, f] of [
        [59, '#e4572e'],
        [65, '#f3a712'],
        [71, '#2e86ab'],
      ]) {
        box(c, x, y, 1.6, 3.4, f);
        box(c, x + 3.4, y, 1.6, 3.4, f);
        box(c, x, y + 1.2, 5, 1, '#444');
      }
    }
    dot(c, 87, 27.5, 5.5, '#7a4fa3');
    dot(c, 85.4, 25.8, 1.4, '#b79ad0');
  } else if (t === 'cafe') {
    wall('#ffe2b8', '#e9bd86');
    box(c, 0, 0, X, 5, '#c8402b');
    for (let i = 0; i < X; i += 8) {
      box(c, i, 5, 4, 4, '#c8402b', 1);
      box(c, i + 4, 5, 4, 4, '#fff', 1);
    }
    box(c, 3, 20, 18, 13, '#7a4b32');
    box(c, 2, 19, 20, 2, '#4d2e1f');
    box(c, 5, 12, 8, 7, '#c9d3d6', 1);
    dot(c, 9, 15, 1.6, '#444');
    box(c, 15, 15, 4, 4, '#fff', 1);
    for (const x of [31, 48]) {
      box(c, x - 5, 24, 10, 1.6, '#4d2e1f');
      box(c, x - 0.7, 25, 1.4, 8, '#4d2e1f');
      box(c, x - 1.4, 21, 3, 3, '#fff', 1);
    }
    box(c, 28, 11, 24, 7, '#2b3a35', 1);
    box(c, 30, 13, 12, 1, '#fff');
    box(c, 30, 15.4, 17, 1, '#ffd166');
  } else if (t === 'shop') {
    wall('#fbe3ea', '#eab9ca');
    box(c, 0, 0, X, 6, '#5b3a8c');
    for (let i = 2; i < X; i += 9) dot(c, i + 2, 3, 1.1, '#ffd166');
    for (let i = 0; i < 5; i++) {
      const x = 6 + i * 7;
      box(c, x, 12, 1, 3, '#555');
      box(c, x - 2.4, 14, 6, 9, COL[(i + v) % 7], 1.5);
    }
    box(c, 3, 11.5, 38, 1, '#555');
    box(c, 3, 12, 1, 21, '#555');
    box(c, 40, 12, 1, 21, '#555');
    box(c, 49, 24, 16, 9, '#5b3a8c');
    box(c, 48, 22.5, 18, 2, '#3c2463');
    box(c, 46, 9, 9, 11, '#fff');
    box(c, 57, 9, 9, 11, '#fff');
    tri(c, '#d94f86', 48, 18, 50.5, 11, 53, 18);
    tri(c, '#2e86ab', 59, 18, 61.5, 11, 64, 18);
  } else if (t === 'rest') {
    wall('#8b2f3c', '#6e2230');
    for (let x = 16; x < X; x += 26) lampD(c, x);
    glass(X - 32, 8, 24, 13);
    for (let x = 10; x < X - 6; x += 22) {
      box(c, x - 6, 22.5, 14, 3, '#fff', 1);
      tri(c, '#f0e5da', x - 6, 25, x + 8, 25, x + 6, 30, x - 4, 30);
      box(c, x, 25, 2, 8, '#421620');
      box(c, x - 9, 21, 1.6, 12, '#421620');
      box(c, x + 10, 21, 1.6, 12, '#421620');
      box(c, x + 0.4, 18, 1, 4.5, '#ffd166');
    }
  } else if (t === 'hotel') {
    const p = [
      ['#b9dbe0', '#93c0c7'],
      ['#e6cfe6', '#caa9cc'],
    ][v % 2];
    wall(...p);
    glass(20, 6, 12, 13);
    box(c, 3, 17, 2, 16, '#4c3a5e');
    box(c, 4, 26, 28, 6, '#fff', 1.5);
    box(c, 5, 23.5, 7, 4, '#fff', 1.5);
    box(c, 13, 25, 19, 7, v % 2 ? '#7a4fa3' : '#e07a3f', 1.5);
    box(c, 6, 8, 8, 6, '#4c3a5e');
    box(c, 7, 9, 6, 4, '#ffd166');
  } else if (t === 'suite') {
    const p = [
      ['#e8d3b0', '#cdb084', '#7a2f45'],
      ['#c4d6cf', '#9db9af', '#2f4f7a'],
    ][v % 2];
    wall(p[0], p[1]);
    glass(37, 5, 19, 16);
    box(c, 34, 4, 4, 22, p[2]);
    box(c, 55, 4, 4, 22, p[2]);
    box(c, 2, 13, 3, 20, '#4d2e1f', 1);
    box(c, 4, 25, 27, 7, '#fff', 1.5);
    box(c, 5, 22, 7, 4, '#fdf6ea', 1.5);
    box(c, 13, 23.5, 18, 8.5, p[2], 1.5);
    box(c, 10, 6, 13, 8, '#c9a24a');
    box(c, 11.3, 7.3, 10.4, 5.4, '#33566b');
    box(c, 39, 25, 15, 6, '#8a5a3c', 2);
    box(c, 38, 22.5, 4, 9, '#6d452d', 1.5);
    lampD(c, 64);
    box(c, 60, 26, 9, 1.4, '#4d2e1f');
    box(c, 64, 27, 1.2, 6, '#4d2e1f');
    box(c, 62.6, 22.6, 1.4, 3.6, '#ffd166');
  } else if (t === 'pent') {
    wall('#23304a', '#1a2438');
    box(c, 0, 0, X, 3, '#c9a24a');
    glass(40, 5, 24, 20);
    glass(66, 5, 24, 20);
    box(c, 3, 11, 3, 22, '#c9a24a', 1);
    box(c, 5, 25, 30, 7, '#f7f2e6', 1.5);
    box(c, 6, 21.5, 8, 4.5, '#fff', 1.5);
    box(c, 15, 23, 20, 9, '#7a4fa3', 1.5);
    box(c, 44, 27, 24, 5, '#d8c8a8', 2);
    box(c, 43, 23.5, 5, 9, '#c4b18c', 1.5);
    box(c, 72, 27.5, 13, 1.4, '#c9a24a');
    box(c, 78, 28, 1.2, 5, '#c9a24a');
    box(c, 97, 19, 17, 7, '#111', 1);
    box(c, 95, 25, 21, 2, '#111');
    box(c, 97, 27, 1.4, 6, '#111');
    box(c, 112, 27, 1.4, 6, '#111');
    box(c, 97.6, 23.5, 15.6, 1.3, '#fff');
    for (const x of [22, 104]) {
      box(c, x - 0.4, 3, 0.8, 4, '#c9a24a');
      for (const k of [-3, 0, 3]) dot(c, x + k, 8 + (k ? 0 : 1.5), 1.5, '#ffe9a8');
    }
    plantD(c, 91, 33);
  } else if (t === 'waste') {
    wall('#8d9a8e', '#748276');
    box(c, 0, 3, X, 2.4, '#5f6d62');
    for (const [x, a, b] of [
      [5, '#2f7a4a', '#54b274'],
      [22, '#2e6f8f', '#5fa9c7'],
      [39, '#b5793f', '#d6a261'],
    ]) {
      box(c, x, 16, 14, 15, a, 1.5);
      box(c, x - 1, 14, 16, 3, b, 1);
      dot(c, x + 3, 32, 1.4, '#222');
      dot(c, x + 11, 32, 1.4, '#222');
      box(c, x + 4, 21, 6, 5, '#ffffff66', 1);
    }
    box(c, 60, 10, 32, 23, '#4f5b52');
    for (let y = 12; y < 32; y += 4) box(c, 61, y, 30, 1.2, '#69776c');
    box(c, 60, 8, 32, 2.4, '#f3a712');
    for (let x = 62; x < 92; x += 8) box(c, x, 8, 4, 2.4, '#222');
  } else if (t === 'guard') {
    wall('#cfd6e6', '#a9b3cc');
    box(c, 3, 5, 26, 14, '#1c2740', 1);
    for (let i = 0; i < 6; i++)
      box(c, 4.5 + (i % 3) * 8.2, 6.4 + (i > 2 ? 6.2 : 0), 7, 5, i === 4 ? '#ffd166' : '#5fa9c7');
    box(c, 2, 23, 28, 2.4, '#5a4636');
    box(c, 4, 25, 2, 8, '#463628');
    box(c, 26, 25, 2, 8, '#463628');
    box(c, 34, 8, 6, 14, '#d62f1f', 2);
    box(c, 36, 5.6, 2, 3, '#27343d');
    box(c, 44, 6, 13, 27, '#3a4fa0', 1);
    box(c, 50.2, 6, 0.8, 27, '#2b3b7c');
    dot(c, 48.6, 20, 0.9, '#ffd166');
    dot(c, 52.6, 20, 0.9, '#ffd166');
  } else if (t === 'laundry') {
    wall('#d6eef0', '#aed4d8');
    for (let x = 3; x < 44; x += 13) {
      box(c, x, 18, 11, 15, '#fff', 1.5);
      dot(c, x + 5.5, 26.5, 4, '#5e8b95');
      dot(c, x + 5.5, 26.5, 2.8, '#bfe6ea');
      dot(c, x + 8.6, 20.4, 0.9, '#ff7657');
    }
    box(c, 44, 22, 13, 9, '#f3a712', 1);
    box(c, 45, 18, 11, 5, '#fff', 2);
    box(c, 4, 7, 30, 2, '#6b8f96');
    for (let i = 0; i < 4; i++) box(c, 6 + i * 7, 4, 5, 3, '#fff', 1);
  } else if (t === 'garden') {
    box(c, 0, 0, X, F, '#cdeee6');
    for (let x = 0; x <= X; x += 16) {
      box(c, x - 0.6, 0, 1.2, F, '#fff');
    }
    box(c, 0, 11, X, 1, '#fff');
    box(c, 0, 28, X, 5, '#7a4b32');
    for (let i = 0; i < 7; i++) {
      const x = 7 + i * 13.4,
        h = [17, 11, 21, 13, 18, 10, 20][(i + v) % 7];
      box(c, x - 1, 28 - h * 0.6, 2, h * 0.6, '#6d452d');
      dot(c, x, 28 - h * 0.75, 6, '#2f8f5b');
      dot(c, x - 2.5, 27 - h * 0.8, 3.6, '#54b274');
      if (i % 2) dot(c, x + 3, 25 - h * 0.5, 1.4, '#ff7657');
    }
    box(c, 38, 24, 18, 2, '#fff');
    box(c, 40, 26, 1.4, 5, '#fff');
    box(c, 53, 26, 1.4, 5, '#fff');
  } else if (t === 'cinema') {
    wall('#2c2147', '#1f1735');
    tri(c, '#fff6d022', X - 6, 9, 16, 6, 16, 24);
    box(c, 5, 4, 11, 21, '#fff');
    tri(c, '#8fd3dd', 6, 24, 6, 5, 15, 5, 15, 24);
    dot(c, 11, 12, 3, '#ff7657');
    for (let i = 0; i < 14; i++) {
      const x = 34 + i * 8.6;
      box(c, x, 24 - i * 0.55, 6, 10 + i * 0.55, '#c8402b', 2);
    }
    box(c, X - 10, 6, 9, 6, '#777', 1);
    box(c, X, 0, 2, F, '#000');
  } else if (t === 'metro') {
    wall('#e8eef0', '#c7d3d7');
    for (let x = 0; x < X; x += 6) box(c, x, 0, 0.6, 24, '#cfdade');
    box(c, 0, 5, X, 3, '#1f8a8c');
    box(c, 14, 12, X - 28, 17, '#f4f1ea', 5);
    box(c, 14, 21, X - 28, 4, '#ff7657');
    for (let x = 22; x < X - 26; x += 18) box(c, x, 14, 12, 6, '#27454f', 1.5);
    box(c, 0, 29, X, 4, '#4a545c');
    for (let x = 4; x < X; x += 10) box(c, x, 31, 5, 2, '#7b868e');
  } else if (t === 'obs') {
    box(c, 0, 12, X, 21, '#d7e3ea');
    box(c, 0, 24, X, 9, '#afc3cf');
    c.fillStyle = '#4f8fa8';
    c.beginPath();
    c.moveTo(X / 2 - 44, 13);
    c.bezierCurveTo(X / 2 - 40, -24, X / 2 + 40, -24, X / 2 + 44, 13);
    c.fill();
    c.fillStyle = '#86c3d2';
    c.beginPath();
    c.moveTo(X / 2 - 36, 13);
    c.bezierCurveTo(X / 2 - 32, -16, X / 2 - 6, -18, X / 2 + 2, -15);
    c.lineTo(X / 2 - 6, 13);
    c.fill();
    c.save();
    c.translate(X / 2 + 6, 14);
    c.rotate(-0.7);
    box(c, -10, -4, 40, 8, '#f4f1ea', 2);
    box(c, 28, -5, 5, 10, '#ff7657', 1);
    c.restore();
    tri(c, '#263b4a', X / 2 + 2, 14, X / 2 - 6, 33, X / 2 + 14, 33);
    for (const x of [8, 28, X - 46, X - 26]) glass(x, 16, 14, 9);
  } else if (isStair(t)) {
    box(c, 0, 0, X, F, '#dfe8e570'); // rooms behind show through
    if (t === 'escalator') {
      /* an escalator: glass sides, a dark belt with bright steps, and a handrail */
      const slope = (col, wide, y) => {
        c.strokeStyle = col;
        c.lineWidth = wide;
        c.beginPath();
        c.moveTo(3, y);
        c.lineTo(33, y - 37);
        c.stroke();
      };
      slope('#9fd6dfa0', 9, 26);
      slope('#34454e', 6, 34);
      for (let i = 0; i < 9; i++) box(c, 4 + i * 3.2, 30.6 - i * 3.95, 3.4, 1.3, '#ffd166');
      slope('#263b4a', 1.8, 20);
    } else {
      for (let i = 0; i < 9; i++)
        box(c, 4 + i * 3.2, 30 - i * 3.6, X - 8 - i * 3.2 > 4 ? 4.4 : 4, 3.8, '#7b6a5c');
      c.strokeStyle = '#c8402b';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(4, 20);
      c.lineTo(32, -9 + 0);
      c.stroke();
    }
  }
  box(c, 0, F, X, 3, '#3d4a52');
  box(c, 0, F, X, 1, '#6d7d86');
  if (!isStair(t)) {
    box(c, 0, 0, 1.2, F, '#0003');
    box(c, X - 1.2, 0, 1.2, F, '#0002');
  }
}
function sprite(t, v, w) {
  const z = Math.min(4, Math.ceil(cam.z * dpr)),
    k = t + v + '|' + z;
  let s = spr.get(k);
  if (!s) {
    s = document.createElement('canvas');
    const ex = t === 'obs' ? 26 : 0;
    s.width = w * CW * z;
    s.height = (FH + ex) * z;
    const c = s.getContext('2d');
    c.scale(z, z);
    c.translate(0, ex);
    room(c, t, v, w);
    s.ex = ex;
    spr.set(k, s);
  }
  return s;
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  mix = (a, b, k) => {
    const x = hex(a),
      y = hex(b);
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k))})`;
  };
const SKY = [
  [0, '#1b2350', '#4a4683'],
  [5, '#2a3263', '#7d5f95'],
  [6.7, '#6fa9c4', '#ffc9a3'],
  [9, '#6fc3d6', '#d8f0e4'],
  [16, '#6fc3d6', '#e4f1dc'],
  [18.6, '#6a7fb5', '#ff9f7d'],
  [20.3, '#343a70', '#b0638b'],
  [22, '#1b2350', '#4a4683'],
  [24, '#1b2350', '#4a4683'],
];
const sky = (h) => {
  let i = 0;
  while (SKY[i + 1][0] < h) i++;
  const a = SKY[i],
    b = SKY[i + 1],
    k = (h - a[0]) / (b[0] - a[0] || 1);
  return [mix(a[1], b[1], k), mix(a[2], b[2], k)];
};
const dark = (h) => (h < 5 ? 1 : h < 7.5 ? (7.5 - h) / 2.5 : h < 17.5 ? 0 : h < 20.5 ? (h - 17.5) / 3 : 1);
const city = [0, 1].map((l) => {
  const o = [];
  let x = -900;
  while (x < 1700) {
    const w = 30 + (((x * 7919) >>> 3) % 50);
    o.push([x, w, (l ? 60 : 130) + (((x * 104729) >>> 5) % (l ? 120 : 190)), (x >>> 2) % 4]);
    x += w + ((x >>> 1) % 3) * (l ? 14 : 6);
  }
  return o;
});
const flakes = Array.from({ length: 90 }, () => [R(), R(), R()]);
const wx = (x) => (x - cam.x) * cam.z + vw / 2,
  wy = (y) => (y - cam.y) * cam.z + vh / 2,
  FY = (f) => -(f + 1) * FH; /* FY: world y of the top of floor f; street is y=0 */
/* flames, water and dead shafts, drawn over the rooms every frame */
function drawAlarm() {
  const t = performance.now() / 1000;
  for (const r of items.values()) {
    const X = r.x * CW,
      w = r.w * CW,
      y = FY(r.f);
    if (r.hot) {
      const s = S.alarm.spots.find((s) => s.id === r.id && s.work > 0),
        big = 0.55 + (s ? s.dmg : 0) / 180;
      g.globalAlpha = 0.35 + 0.1 * Math.sin(t * 9 + r.x);
      box(g, X, y, w, 33, '#ff7a1a');
      g.globalAlpha = Math.min(0.75, (s ? s.dmg : 0) / 110);
      box(g, X, y, w, 33, '#1a1210');
      g.globalAlpha = 1;
      for (let i = 0; i < r.w * 1.4; i++) {
        const x = X + 4 + ((i * 8.7) % (w - 8)),
          h = (15 + 11 * Math.sin(t * 7 + i * 2.1) + 5 * Math.sin(t * 13 + i)) * big;
        tri(g, '#ff5a1f', x - 6, y + 33, x + 6, y + 33, x + Math.sin(t * 6 + i) * 3, y + 33 - h);
        tri(g, '#ffd166', x - 3, y + 33, x + 3, y + 33, x + Math.sin(t * 8 + i) * 2, y + 33 - h * 0.55);
      }
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.35 + i / 4 + r.x * 0.13) % 1;
        g.globalAlpha = 0.4 * (1 - k);
        dot(g, X + w * (0.2 + 0.2 * i) + Math.sin(t + i) * 5, y + 8 - k * 46, 5 + k * 9, '#3a3f45');
      }
      g.globalAlpha = 1;
    }
    if (r.wet) {
      g.globalAlpha = 0.5;
      box(g, X, y + 25 + Math.sin(t * 2 + r.x) * 0.8, w, 8, '#4aa3d8');
      for (let i = 0; i < r.w; i++) box(g, X + 5 + i * CW, y + ((t * 60 + i * 37) % 26), 1.6, 6, '#8fd0f2');
      g.globalAlpha = 1;
    }
    if (r.out) {
      g.globalAlpha = 0.55;
      box(g, X, FY(r.hi), w, (r.hi - r.lo + 1) * FH, '#0a1014');
      g.globalAlpha = 1;
    }
  }
  if (S.alarm.k === 'cut')
    for (const s of openSpots()) {
      const r = items.get(s.id),
        X = (r.x + r.w / 2) * CW,
        y = FY(r.f) + 10;
      box(g, X - 8, y, 16, 18, '#4a545c', 2);
      if (Math.sin(t * 17) > 0.2) {
        tri(g, '#ffe14a', X - 5, y + 9, X + 2, y - 7, X + 1, y + 8);
        tri(g, '#ffe14a', X + 5, y + 6, X - 2, y + 22, X - 1, y + 7);
      }
    }
}
/* a scenario on a narrow lot has neighbours on both sides */
function drawLot(L, Rr) {
  const lot = scene()?.lot;
  if (!lot) return;
  for (const [a, n, col, dark] of [
    [lot[0] - 15, 11, '#8a7a72', '#5b4f4a'],
    [lot[1] + 1, 8, '#71808a', '#4a565e'],
  ]) {
    const X = a * CW,
      w = 15 * CW;
    if (X > Rr || X + w < L) continue;
    const top = -n * FH - 12;
    box(g, X + 2, top, w - 4, -top, col);
    box(g, X, top - 6, w, 8, dark);
    for (let f = 0; f < n; f++)
      for (let i = 0; i < 6; i++)
        box(g, X + 14 + i * 27, -(f + 1) * FH + 6, 15, 18, (f * 7 + i * 5) % 4 ? '#3d4a55' : '#d9b96a', 1);
  }
}
let ghost = null,
  frame = 0;
function trolley(a, x, y) {
  const parcels = a.sz > 2;
  box(g, x - 3.6, y - 2.6, 7.2, 1.2, '#4a545c');
  dot(g, x - 2.4, y - 0.8, 0.9, '#222');
  dot(g, x + 2.4, y - 0.8, 0.9, '#222');
  if (a.col === PORTER) {
    box(g, x - 3.2, y - 9, 6.4, 6.4, '#2f5a3a', 1);
    box(g, x - 3.7, y - 10, 7.4, 1.6, '#54b274');
    return;
  }
  if (!parcels) return box(g, x - 3, y - 7.6, 6, 5, '#8fc3cf', 1);
  box(g, x - 3.2, y - 7, 4, 4.4, '#b5793f');
  box(g, x + 0.8, y - 6, 2.6, 3.4, '#d6a261');
  box(g, x - 2.4, y - 10, 3.6, 3, '#d6a261');
}
/* Every look and pose sits on one sheet, drawn at exactly the size it appears on screen.
   Copying pixels one for one is far cheaper than resizing hundreds of people each frame. */
const LOOKS = [...COL, '#c98a2b', '#ffffff', '#3f6b45', '#20262b', '#ffcf3f', GUARD, FIREMAN]; // couriers, cleaners, porters, inspector, VIPs, guards, crews
let sheets = [],
  sheet = null;
function useSheet(scale, settled) {
  if (sheet && (sheet.k === scale || !settled)) return;
  sheet = sheets.find((s) => s.k === scale);
  if (sheet) return;
  const w = Math.ceil(14 * scale),
    h = Math.ceil(20 * scale),
    s = document.createElement('canvas');
  s.width = w * 20;
  s.height = h * LOOKS.length;
  const c = s.getContext('2d');
  LOOKS.forEach((col, r) =>
    SKIN.forEach((skin, k) => {
      for (let p = 0; p < 5; p++) {
        /* poses: 0 standing, 1 and 2 walking, 3 fed up, 4 furious */
        c.setTransform(scale, 0, 0, scale, (k * 5 + p) * w + 6 * scale, r * h + 20 * scale);
        box(c, -1.7, -4.5, 1.4, p === 1 ? 3.5 : 4.5, '#27343d');
        box(c, 0.3, -4.5, 1.4, p === 2 ? 3.5 : 4.5, '#27343d');
        box(c, -2.4, -10.2, 4.8, 6.4, col, 1.6);
        dot(c, 0, -12.3, 2.1, p > 2 ? '#f2553d' : skin);
        if (p === 4) {
          dot(c, 3.5, -16.8, 2.6, '#fff');
          box(c, 3, -18.6, 1, 2.3, '#e4372a');
          box(c, 3, -15.8, 1, 0.9, '#e4372a');
        }
      }
    }),
  );
  sheet = { img: s, k: scale, w, h };
  sheets = [sheet, ...sheets].slice(0, 4);
}
function pose(a) {
  if (a.st === 'walk' || (a.st === 'stair' && a.path[a.i]?.r.t !== 'escalator')) return Math.sin(frame * 0.35 + a.ph) > 0 ? 1 : 2;
  return a.st === 'wait' && a.w0 > 35 ? (a.w0 > 70 ? 4 : 3) : 0;
}
/* people in rooms, painted into the scene */
function person(a, x, y) {
  const row = Math.max(0, LOOKS.indexOf(a.col)),
    col = SKIN.indexOf(a.sk) * 5 + pose(a);
  g.drawImage(
    sheet.img,
    col * sheet.w,
    row * sheet.h,
    sheet.w,
    sheet.h,
    x - 6,
    y - 20,
    sheet.w / sheet.k,
    sheet.h / sheet.k,
  );
}
/* people on the move: gathered up, then copied straight to whole screen pixels */
let crowd = [];
function drawCrowd() {
  const k = cam.z * dpr,
    ox = (vw / 2 - cam.x * cam.z) * dpr,
    oy = (vh / 2 - cam.y * cam.z) * dpr,
    { img, w, h } = sheet,
    exact = sheet.k === k,
    dw = exact ? w : (w * k) / sheet.k,
    dh = exact ? h : (h * k) / sheet.k;
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < crowd.length; i += 3) {
    const a = crowd[i];
    a.row ??= Math.max(0, LOOKS.indexOf(a.col));
    a.cel ??= SKIN.indexOf(a.sk) * 5;
    g.drawImage(
      img,
      (a.cel + pose(a)) * w,
      a.row * h,
      w,
      h,
      Math.round(ox + (crowd[i + 1] - 6) * k),
      Math.round(oy + (crowd[i + 2] - 20) * k),
      dw,
      dh,
    );
  }
  crowd = [];
}
/* lit windows are fiddly, so each of the two skylines keeps them on a ready-made strip */
const windows = [0, 1].map((l) => {
  const s = document.createElement('canvas');
  s.width = 2700;
  s.height = 350;
  const c = s.getContext('2d');
  c.translate(900, 350);
  c.fillStyle = '#ffdc96';
  for (const [x, w, H] of city[l])
    for (let i = 0; i < w / 9 - 1; i++)
      for (let j = 0; j < H / 14 - 1; j++)
        if (((x * 31 + i * 17 + j * 53) >>> 1) % 4 === 0) c.fillRect(x + 5 + i * 9, -H + 7 + j * 14, 4, 5.6);
  return s;
});
const cloud = (() => {
  const s = document.createElement('canvas');
  s.width = 240;
  s.height = 120;
  const c = s.getContext('2d');
  c.scale(2, 2);
  for (const [a, b, r] of [
    [0, 0, 20],
    [22, -9, 26],
    [48, -2, 22],
    [70, 4, 14],
  ])
    dot(c, 24 + a, 36 + b, r, '#fff');
  return s;
})();
function backdrop(h, n) {
  const [s0, s1] = sky(h),
    gy = wy(0),
    gr = g.createLinearGradient(0, Math.min(0, gy - 900), 0, Math.max(gy, 60));
  gr.addColorStop(0, s0);
  gr.addColorStop(1, s1);
  g.fillStyle = gr;
  g.fillRect(0, 0, vw, clamp(gy + 2, 0, vh));
  if (gy < vh) box(g, 0, Math.max(0, gy), vw, vh, '#70493a');
  if (n > 0.5) {
    g.fillStyle = '#fff';
    g.globalAlpha = (n - 0.5) * 1.2;
    for (let i = 0; i < 70; i++) g.fillRect((i * 137.5) % vw, (i * 89.3) % Math.max(gy - 150, 1), 1.7, 1.7);
    g.globalAlpha = 1;
  }
  const sp = (h - 6) / 13,
    mp = ((h + 5) % 24) / 11;
  if (sp > 0 && sp < 1 && S.wx === 'clear') {
    const x = vw * sp,
      y = vh * 0.62 - Math.sin(sp * Math.PI) * vh * 0.5;
    dot(g, x, y, 44, '#fff3c455');
    dot(g, x, y, 28, '#fff0b0');
  } else if (mp < 1 && n > 0.4) {
    const x = vw * mp,
      y = vh * 0.55 - Math.sin(mp * Math.PI) * vh * 0.4;
    dot(g, x, y, 20, '#f4f1dc');
    dot(g, x - 6, y - 4, 4, '#d9d5bd');
    dot(g, x + 6, y + 6, 3, '#d9d5bd');
  }
  g.globalAlpha = S.wx === 'clear' ? 0.55 - n * 0.35 : 0.85 - n * 0.4;
  for (let i = 0; i < 5; i++)
    g.drawImage(
      cloud,
      ((i * 310 + S.T * 0.03 * (1 + i * 0.2)) % (vw + 300)) - 174,
      14 + ((i * 47) % 190),
      120,
      60,
    );
  for (const l of [0, 1]) {
    const z = cam.z * (l ? 0.75 : 0.55),
      ox = vw / 2 - cam.x * z * 0.55 - 420 * z * (l ? 0.7 : 0.5);
    g.fillStyle = mix(l ? '#7fb0b5' : '#a9d3d3', l ? '#2b2f5f' : '#3b3d73', n);
    g.globalAlpha = 1;
    for (const [x, w, H, k] of city[l]) {
      const X = ox + x * z,
        Y = gy - H * z;
      if (X > vw || X + w * z < 0) continue;
      g.fillRect(X, Y, w * z + 0.5, H * z + 1);
      if (k === 1) g.fillRect(X + w * z * 0.3, Y - 12 * z, w * z * 0.4, 12 * z);
      if (k === 2) g.fillRect(X + w * z * 0.48, Y - 22 * z, 2, 22 * z);
    }
    if (n > 0.32) {
      g.globalAlpha = (n - 0.3) * (l ? 0.7 : 0.4);
      g.drawImage(windows[l], ox - 900 * z, gy - 350 * z, 2700 * z, 350 * z);
    }
  }
  g.globalAlpha = 1;
}
/* what a room looks like right now, packed into a number so changes are cheap to spot */
function look(r, h, n) {
  const d = D[r.t],
    off = d.n0
      ? !r.n || (isWork(r) ? !r.in : h > 23 || h < 6 || (!r.in && n > 0.3))
      : !isOpen(r);
  return (
    Math.min(r.in | 0, Math.floor((r.w * CW) / 8)) +
    (off ? 32 : 0) +
    (d.n0 && !r.n ? 64 : 0) +
    (r.dirty ? 128 : 0) +
    ((r.junk || 0) >= FULL ? 512 : (r.junk || 0) >= 60 ? 256 : 0) +
    (r.hold ? 1024 : 0)
  );
}
function paintRoom(r, h, n) {
  const y = FY(r.f),
    X = r.x * CW,
    rw = r.w * CW;
  const s = sprite(
    r.t,
    ((r.id * 7 + r.x) % 12) %
      ({
        office: 6,
        apt: 4,
        studio: 4,
        family: 3,
        cowork: 3,
        hq: 2,
        shop: 7,
        hotel: 2,
        suite: 2,
        garden: 7,
      }[r.t] || 1),
    r.w,
  );
  g.drawImage(s, X, y - s.ex, rw, FH + s.ex);
  const d = D[r.t],
    now = look(r, h, n),
    k = now & 31,
    off = now & 32;
  r.seen = now;
  for (let i = 0; i < k; i++) {
    const a = ((r.id * 13 + i * 29) % 97) / 97,
      px = X + 5 + ((i + 0.25 + a * 0.5) * (rw - 10)) / k;
    person({ st: 'in', col: COL[(r.id + i * 3) % 8], sk: SKIN[(r.id + i) % 4], ph: 0 }, px, y + 33);
  }
  if (off)
    box(
      g,
      X,
      y,
      rw,
      33,
      d.n0 && !r.n ? (d.stay ? '#13263a66' : '#dfe8e6c8') : `rgba(16,24,58,${0.18 + n * 0.42})`,
    );
  if (d.n0 && !r.n && !d.stay) {
    box(g, X + rw / 2 - 15, y + 11, 30, 11, '#fff', 2);
    g.fillStyle = '#c8402b';
    g.font = '600 7px Lexend,sans-serif';
    g.textAlign = 'center';
    g.fillText('To let', X + rw / 2, y + 19);
  }
  if (r.dirty) {
    box(g, X + 4, y + 22, 6, 8, '#f3a712', 1);
    box(g, X + 13, y + 8, 1.4, 22, '#7a4b32');
    tri(g, '#f4f1ea', X + 10, y + 32, X + 13.7, y + 25, X + 17, y + 32);
  }
  if (now & 768) {
    /* bin bags by the door, and a green haze once they smell */
    const q = X + rw - 9;
    if (now & 512) box(g, X, y, rw, 33, '#7f9b2e38');
    dot(g, q, y + 29.5, 3.6, '#2b3338');
    box(g, q - 0.8, y + 24.6, 1.6, 2, '#2b3338');
    if (now & 512) {
      dot(g, q - 6, y + 29.8, 3.2, '#3a444a');
      dot(g, q - 3, y + 25, 3, '#22292d');
      for (const [a, b] of [
        [-8, 19],
        [-2, 16],
        [3, 20],
      ])
        dot(g, q + a, y + b, 0.8, '#1a2a10');
    }
  }
  if (r.hold) {
    box(g, X + rw / 2 - 18, y + 11, 36, 11, '#ffcf3f', 2);
    g.fillStyle = '#3a2a00';
    g.font = '600 7px Lexend,sans-serif';
    g.textAlign = 'center';
    g.fillText('Reserved', X + rw / 2, y + 19);
  }
}
const aim = () => {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.translate(vw / 2 + MARGIN, vh / 2 + MARGIN);
  g.scale(shot.z, shot.z);
  g.translate(-shot.x, -shot.y);
};
/* a shaft or a staircase; in see-through mode only its outline and numbers stay solid */
function paintWay(r) {
  if (isStair(r.t)) {
    const s = sprite(r.t, 0, r.w);
    g.globalAlpha = GFX.clear ? 0.5 : 1;
    g.drawImage(s, r.x * CW, FY(r.f), r.w * CW, FH);
    g.globalAlpha = 1;
    return;
  }
  const X = r.x * CW,
    y = FY(r.hi),
    H = (r.hi - r.lo + 1) * FH,
    ex = r.t === 'express',
    sv = r.t === 'service';
  if (GFX.clear) g.globalAlpha = 0.16;
  box(g, X, y, 36, H, ex ? '#3a2a55' : sv ? '#4b4a3a' : '#22343c');
  box(g, X + 3, y, 30, H, ex ? '#4c3a6e' : sv ? '#626150' : '#2e444e');
  box(g, X + 17.4, y, 1.2, H, '#0004');
  g.globalAlpha = 1;
  if (GFX.clear)
    for (const e of [0, 34.8]) box(g, X + e, y, 1.2, H, ex ? '#6b4f9c' : sv ? '#7d7b5c' : '#2e444e');
  for (let f = r.lo; f <= r.hi; f++) {
    const q = FY(f);
    if (!GFX.clear) box(g, X, q + 33, 36, 3, '#3d4a52');
    if (stops(r, f)) {
      if (GFX.clear) box(g, X + 12, q + 2, 12, 9, '#2e444eb0', 2);
      g.fillStyle = '#ffffffb0';
      g.font = '500 6.5px Lexend,sans-serif';
      g.textAlign = 'center';
      g.fillText(f === 0 ? 'G' : f < 0 ? 'B' + -f : f, X + 18, q + 9);
    }
  }
  box(g, X + 4, y - 9, 28, 9, '#8b979c', 1);
  dot(g, X + 18, y - 4.5, 3, '#4a545c');
}
/* a repainted room has to go back behind anything in front of it */
function repaint(r, h, n) {
  paintRoom(r, h, n);
  for (const o of items.values()) {
    if (!isWay(o.t) || o.x >= r.x + r.w || o.x + o.w <= r.x || (o.lo ?? o.f) > r.f || (o.hi ?? o.f) < r.f)
      continue;
    g.save();
    g.beginPath();
    g.rect(r.x * CW, FY(r.f), r.w * CW, FH);
    g.clip();
    paintWay(o);
    g.restore();
  }
}
/* paint the scene for the current camera, with a margin so small moves need no repaint */
const MARGIN = 140;
let shot = { x: 0, y: 0, z: 0, n: 0, wx: '' };
function paintScene(h, n) {
  const snow = S.wx === 'snow',
    c = back.canvas,
    w = Math.round((vw + MARGIN * 2) * dpr),
    hh = Math.round((vh + MARGIN * 2) * dpr);
  if (c.width !== w || c.height !== hh) {
    c.width = w;
    c.height = hh;
  }
  shot = { x: cam.x, y: cam.y, z: cam.z, n, wx: S.wx, tool: !!tool };
  g = back;
  aim();
  const L = cam.x - (vw / 2 + MARGIN) / cam.z - 20,
    Rr = cam.x + (vw / 2 + MARGIN) / cam.z + 20,
    T = cam.y - (vh / 2 + MARGIN) / cam.z,
    Bt = cam.y + (vh / 2 + MARGIN) / cam.z;
  g.clearRect(L, T, Rr - L, Bt - T);
  /* street and soil */
  for (let i = 0; i < 14; i++) {
    const x = i < 7 ? -40 - i * 74 : W * CW + 40 + (i - 7) * 74;
    box(g, x - 1.5, -22, 3, 22, '#6d452d');
    dot(g, x, -32, 14, mix(snow ? '#e8f3f1' : '#3c9d6b', '#1f4a55', n * 0.7));
    dot(g, x - 5, -37, 8, mix(snow ? '#fff' : '#6cc08b', '#2b6068', n * 0.7));
    box(g, x + 34, -30, 1.6, 30, '#34434b');
    box(g, x + 31, -32, 8, 3, n > 0.4 ? '#ffe9a8' : '#cfd8d6', 1);
    if (n > 0.4) {
      tri(g, '#ffe9a81c', x + 35, -30, x + 18, 0, x + 52, 0);
    }
  }
  if (Bt > 0) {
    box(g, L, 0, Rr - L, Bt + 10, '#70493a');
    box(g, L, 0, Rr - L, 7, snow ? '#f1f7f6' : '#8b979c');
    box(g, L, 7, Rr - L, 3, '#5a3a2e');
    /* older, darker ground the deeper you dig */
    box(g, L, 190, Rr - L, Math.max(0, Bt - 180), '#5f3d31');
    box(g, L, 390, Rr - L, Math.max(0, Bt - 380), '#4c3230');
    box(g, L, 560, Rr - L, Math.max(0, Bt - 550), '#3a2a2c');
    for (const pale of [0, 1]) {
      g.fillStyle = pale ? '#87604d' : '#5a3a2e';
      g.beginPath();
      for (let i = 0; i < 170; i++) {
        if ((i % 3 === 0) !== !!pale) continue;
        const x = ((i * 197) % 1600) - 440,
          y = 22 + ((i * 131) % 590);
        g.moveTo(x, y);
        g.arc(x, y, 2 + (i % 4), 0, 7);
      }
      g.fill();
    }
  }
  g.strokeStyle = '#fff8';
  g.setLineDash([4, 5]);
  g.lineWidth = 1;
  for (const x of [0, W * CW]) {
    g.beginPath();
    g.moveTo(x, -60);
    g.lineTo(x, 0);
    g.stroke();
  }
  g.setLineDash([]);
  /* survey signs at both ends of the lot; the boundary runs full height while building */
  for (const [x, s] of [
    [0, -1],
    [W * CW, 1],
  ]) {
    if (tool) {
      box(g, s < 0 ? L : x, T, s < 0 ? x - L : Rr - x, -T, '#0d3a3b55');
      box(g, x - 1, T, 2, -T, '#ff7657');
    }
    const X = x + s * 34;
    box(g, X - 1, -26, 2, 26, '#7a4b32');
    box(g, X - 27, -44, 54, 20, '#fff', 2);
    box(g, X - 27, -44, 54, 3, '#ff7657');
    g.fillStyle = '#10312f';
    g.font = '600 7px Lexend,sans-serif';
    g.textAlign = 'center';
    g.fillText('Edge of', X, -34);
    g.fillText('your lot', X, -27);
  }
  /* bare floors and lobby, drawn as unbroken strips */
  const strips = (test, paint) => {
    for (let x = 0, a = -1; x <= W; x++) {
      const on = x < W && test(x);
      if (on && a < 0) a = x;
      if (!on && a >= 0) {
        paint(a * CW, (x - a) * CW);
        a = -1;
      }
    }
  };
  for (let f = LO; f <= HI; f++) {
    const y = FY(f);
    if (y > Bt || y + FH < T - 30) continue;
    strips(
      (x) => B(f, x) === 2 && !O(f, x),
      (X, w) => {
        lobbyWall(g, X, y, w, S.star);
        if (f > 0) skyGlass(g, X, y, w, n);
      },
    );
    strips(
      (x) => B(f, x) === 1 && !O(f, x),
      (X, w) => {
        box(g, X, y, w, FH, f < 0 ? '#7d8a90' : '#c4d2d0');
        box(g, X, y + 25, w, 8, f < 0 ? '#6b777d' : '#adbfbc');
      },
    );
    for (let x = 0; x < W; x++) {
      const b = B(f, x),
        X = x * CW;
      if (!b || O(f, x)) continue;
      if (b === 1) {
        if (x % 6 === 3) box(g, X + 4, y, 2.4, 33, f < 0 ? '#97a4aa' : '#dbe5e2');
        continue;
      }
      lobbyTile(g, x, X, y, S.star, B(f, x + 1) === 2 && !O(f, x + 1) && !WAY(f, x) && !WAY(f, x + 1), f > 0);
    }
    strips(
      (x) => B(f, x),
      (X, w) => {
        box(g, X, y + 33, w, 3, '#3d4a52');
        box(g, X, y + 33, w, 1, '#6d7d86');
        if (f < 0) return;
        box(g, X - 3, y - 1, 3.6, FH + 1, '#e9efe9');
        box(g, X + w - 0.6, y - 1, 3.6, FH + 1, '#c2cdc8');
      },
    );
    if (f >= 0)
      strips(
        (x) => B(f, x) && !B(f + 1, x) && items.get(O(f, x))?.t !== 'obs',
        (X, w) => {
          box(g, X - 0.2, y - 3, w + 0.4, 3.4, snow ? '#fff' : '#e9efe9');
          box(g, X - 0.2, y - 0.4, w + 0.4, 1.2, '#0003');
        },
      );
  }
  /* rooms */
  for (const r of items.values()) {
    if (isWay(r.t)) continue;
    const y = FY(r.f),
      X = r.x * CW;
    r.seen = -1;
    if (X > Rr || X + r.w * CW < L || y > Bt || y + FH < T - 30) continue;
    paintRoom(r, h, n);
  }
  /* lifts and stairs run in front of the rooms */
  for (const r of items.values()) if (isWay(r.t)) paintWay(r);
  g = front;
}
/* The sky and the painted scene are combined into one finished picture, `base`. A normal frame copies that
   and draws only what moves. Rooms are touched up a few at a time as they change; the scene is repainted
   only for a new view, a building change, or a step in the light. */
let stale = true,
  zoomed = 0,
  lastZ = 0,
  touch = [],
  lookT = 0,
  baseT = 0,
  baseKey = '',
  baseGap = 150;
function compose(h, n) {
  const t0 = performance.now(),
    k = cam.z / shot.z,
    dx = (shot.x - (vw / 2 + MARGIN) / shot.z - cam.x) * cam.z + vw / 2,
    dy = (shot.y - (vh / 2 + MARGIN) / shot.z - cam.y) * cam.z + vh / 2;
  if (base.canvas.width !== cv.width || base.canvas.height !== cv.height) {
    base.canvas.width = cv.width;
    base.canvas.height = cv.height;
  }
  g = base;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  backdrop(h, n);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (k === 1) g.drawImage(back.canvas, Math.round(dx * dpr), Math.round(dy * dpr));
  else g.drawImage(back.canvas, dx * dpr, dy * dpr, back.canvas.width * k, back.canvas.height * k);
  if (n > 0) box(g, 0, 0, cv.width, cv.height, `rgba(18,20,64,${n * 0.13})`);
  g = front;
  baseT = performance.now();
  baseGap = clamp((baseT - t0) * 30, 120, 900); // slower machines refresh the sky less often
}
function draw() {
  const h = hour(),
    n = dark(h),
    light = Math.round(n * 4) / 4,
    snow = S.wx === 'snow',
    now = performance.now();
  frame++;
  if (cam.z !== lastZ) {
    lastZ = cam.z;
    zoomed = now;
  }
  const settled = now - zoomed > 120;
  useSheet(cam.z * dpr, settled);
  const k = cam.z / shot.z,
    left = (shot.x - (vw / 2 + MARGIN) / shot.z - cam.x) * cam.z + vw / 2,
    top = (shot.y - (vh / 2 + MARGIN) / shot.z - cam.y) * cam.z + vh / 2,
    covers = left <= 0 && top <= 0 && left + (vw + MARGIN * 2) * k >= vw && top + (vh + MARGIN * 2) * k >= vh,
    key = cam.x + ',' + cam.y + ',' + cam.z + ',' + cv.width + ',' + cv.height;
  let fresh = false;
  if (
    stale ||
    !covers ||
    shot.n !== light ||
    shot.wx !== S.wx ||
    shot.tool !== !!tool ||
    k > 1.4 ||
    k < 0.7 ||
    (k !== 1 && settled)
  ) {
    paintScene(h, light);
    stale = false;
    touch = [];
    fresh = true;
  } else {
    if (now - lookT > 120 && !touch.length) {
      lookT = now;
      for (const r of items.values()) if (r.seen >= 0 && r.seen !== look(r, h, light)) touch.push(r);
    }
    if (touch.length && key === baseKey && k === 1) {
      /* touch up a few rooms, in the scene and in the finished picture */
      const some = touch.splice(0, 8).filter((r) => items.has(r.id));
      g = back;
      aim();
      for (const r of some) repaint(r, h, light);
      g = base;
      g.setTransform(
        dpr * cam.z,
        0,
        0,
        dpr * cam.z,
        (vw / 2 - cam.x * cam.z) * dpr,
        (vh / 2 - cam.y * cam.z) * dpr,
      );
      for (const r of some) repaint(r, h, light);
      g = front;
    }
  }
  if (fresh || key !== baseKey || (speed && now - baseT > baseGap)) {
    compose(h, n);
    baseKey = key;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(base.canvas, 0, 0);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.save();
  g.translate(vw / 2, vh / 2);
  g.scale(cam.z, cam.z);
  g.translate(-cam.x, -cam.y);
  const L = cam.x - vw / 2 / cam.z - 20,
    Rr = cam.x + vw / 2 / cam.z + 20,
    T = cam.y - vh / 2 / cam.z,
    Bt = cam.y + vh / 2 / cam.z;
  drawLot(L, Rr);
  /* lift cars */
  for (const r of items.values()) {
    if (!D[r.t].shaft) continue;
    const X = r.x * CW,
      y = FY(r.hi),
      ex = r.t === 'express',
      sv = r.t === 'service',
      on = running(r);
    if (X > Rr || X + 36 < L) continue;
    for (const c of r.cars) {
      const rest = r.cars.indexOf(c) >= on && !c.load.length;
      const cy = -(c.y + 1) * FH;
      if (cy > Bt || cy + FH < T) continue;
      if (GFX.clear) g.globalAlpha = 0.45;
      g.strokeStyle = '#0b1418';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(X + 18, y);
      g.lineTo(X + 18, cy + 4);
      g.stroke();
      box(
        g,
        X + 4,
        cy + 4,
        28,
        29,
        r.out || c.off > 0 || rest ? '#6d7b80' : ex ? '#f3a712' : sv ? '#b9c48f' : '#f4f1ea',
        2,
      );
      box(g, X + 6, cy + 7, 24, 23, rest || r.out ? '#3c4a50' : c.door > 0 ? '#ffe9a8' : '#c9d9da');
      g.globalAlpha = 1;
      for (let i = 0; i < Math.min(c.load.length, 8); i++) {
        const a = c.load[i],
          px = X + 8.5 + (i % 5) * 4.6,
          py = cy + 30 - (i > 4 ? 3 : 0);
        if (a.sz > 1) trolley(a, px + 4, py);
        crowd.push(a, px, py);
      }
      if (c.load.reduce((n, a) => n + a.sz, 0) >= D[r.t].cap) box(g, X + 4, cy + 4, 28, 2.4, '#ff5a3c');
    }
  }
  /* people */
  for (const r of items.values())
    if (r.q)
      for (const k in r.q) {
        const q = r.q[k];
        let i = 0;
        for (const l of [q.u, q.d]) {
          const s = l === q.u ? -1 : 1;
          l.forEach((a, j) => {
            a.dx = s < 0 ? r.x - 0.3 - j * 0.42 : r.x + 3.3 + j * 0.42;
            a.x += (clamp(a.dx, -4, W + 4) - a.x) * 0.2;
          });
        }
      }
  /* queues outside busy businesses */
  for (const r of items.values())
    if (r.line?.length && FY(r.f) < Bt && FY(r.f) + FH > T)
      r.line.forEach((e, i) => {
        e.w0 = (S.T - e.since) * 2; // they look fed up sooner than people at a lift
        const x = r.x >= 3 ? r.x - 0.4 - i * 0.45 : r.x + r.w + 0.4 + i * 0.45;
        crowd.push(e, x * CW, FY(r.f) + 33);
      });
  for (const a of agents) {
    if (a.st === 'ride') continue;
    const y = -(a.st === 'stair' ? a.y : a.f) * FH - 3;
    if (y < T || y - 20 > Bt || a.x * CW < L || a.x * CW > Rr) continue;
    const Y = a.f === 0 && (a.x < 0 || a.x > W || !B(0, a.x | 0)) ? 0 : y;
    if (a.sz > 1) trolley(a, a.x * CW + (a.face || 1) * 6.5, Y);
    crowd.push(a, a.x * CW, Y);
    if (a.tour) tri(g, '#ffcf3f', a.x * CW - 3, Y - 21, a.x * CW + 3, Y - 21, a.x * CW, Y - 17);
  }
  g.save();
  drawCrowd();
  g.restore();
  /* the collection truck, for an hour around dawn */
  if (h > 5.6 && h < 6.6 && list('waste').length && wasteOn()) {
    const k = h - 5.6,
      X = -180 + (W * CW + 360) * (k < 0.4 ? k * 1.25 : k < 0.6 ? 0.5 : 0.5 + (k - 0.6) * 1.25);
    box(g, X - 34, -21, 46, 17, '#2f7a4a', 2);
    box(g, X - 34, -21, 46, 4, '#54b274', 2);
    box(g, X + 13, -17, 15, 13, '#f4f1ea', 2);
    box(g, X + 19, -15, 7, 6, '#7fb7c9', 1);
    for (const w of [-24, 0, 20]) {
      dot(g, X + w, -3.5, 4, '#222');
      dot(g, X + w, -3.5, 1.6, '#9aa5a8');
    }
  }
  if (S.alarm) drawAlarm();
  /* a landmark wears a golden spire on its observatory, with a light that sweeps at night */
  const crown = S.landmark ? list('obs')[0] : null;
  if (crown) {
    const X = (crown.x + crown.w / 2) * CW,
      y = FY(crown.f);
    tri(g, '#c98a2b', X - 11, y, X + 11, y, X, y - 104);
    tri(g, '#ffd166', X - 11, y, X, y, X, y - 104);
    for (const [k, w] of [
      [14, 15],
      [38, 11],
      [60, 8],
    ])
      box(g, X - w, y - k, w * 2, 4, '#fff1c2', 2);
    dot(g, X, y - 106, 4.5, '#fff1c2');
    if (h > 18.5 || h < 6) {
      const a = Math.sin(frame * 0.012) * 190;
      g.globalAlpha = 0.2;
      tri(g, '#ffe9a8', X, y - 106, X + a - 24, y - 270, X + a + 24, y - 270);
      dot(g, X, y - 106, 13, '#ffe9a8');
      g.globalAlpha = 1;
    }
  }
  /* crane on the highest point */
  {
    let tf = -1, // on the ground until something is built
      tx = W / 2 - 1;
    for (let f = HI; f >= 0; f--) {
      const i = built[row(f)].findIndex((v) => v);
      if (i >= 0) {
        tf = f;
        tx = i;
        break;
      }
    }
    const X = tx * CW + 16,
      y = FY(tf);
    if (!list('obs').length) {
      g.strokeStyle = '#e0862a';
      g.lineWidth = 1.6;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        g.moveTo(X - 3, y - i * 12);
        g.lineTo(X + 3, y - 12 - i * 12);
        g.moveTo(X + 3, y - i * 12);
        g.lineTo(X - 3, y - 12 - i * 12);
      }
      g.moveTo(X - 3, y);
      g.lineTo(X - 3, y - 54);
      g.moveTo(X + 3, y);
      g.lineTo(X + 3, y - 54);
      g.moveTo(X - 22, y - 50);
      g.lineTo(X + 70, y - 50);
      g.lineTo(X, y - 62);
      g.lineTo(X - 22, y - 50);
      g.stroke();
      box(g, X - 22, y - 50, 10, 8, '#4a545c');
      const hx = X + 44 + Math.sin(S.T * 0.02) * 14;
      g.strokeStyle = '#34434b';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(hx, y - 50);
      g.lineTo(hx, y - 28);
      g.stroke();
      box(g, hx - 5, y - 28, 10, 5, '#c8402b');
    }
  }
  /* mood view */
  if (over === 'mood')
    for (const r of items.values()) {
      if (D[r.t].shaft) {
        box(
          g,
          r.x * CW,
          FY(r.hi),
          36,
          (r.hi - r.lo + 1) * FH,
          r.waits > 38 ? '#e4372a99' : r.waits > 20 ? '#f3a71299' : '#1f9d6b99',
        );
        label(Math.round(r.waits) + 'm', r.x * CW + 18, FY(Math.round((r.lo + r.hi) / 2)) + 20);
        continue;
      }
      if (isStair(r.t)) {
        const c = climbs(r).now;
        box(g, r.x * CW, FY(r.f), 36, 33, '#0d3a3b99');
        label(c[0] + c[1] + '', r.x * CW + 18, FY(r.f) + 20);
        continue;
      }
      if (!(D[r.t].n0 || D[r.t].vis)) continue;
      const e = eff(r);
      box(
        g,
        r.x * CW,
        FY(r.f),
        r.w * CW,
        33,
        D[r.t].n0 && !r.n ? '#88889999' : e < 40 ? '#e4372ab0' : e < 62 ? '#f3a712b0' : '#1f9d6bb0',
      );
      if (!D[r.t].n0 || r.n) label(Math.round(e) + '', (r.x + r.w / 2) * CW, FY(r.f) + 20);
    }
  /* type view: one colour per kind, named when there is room, with a key that can pick out a single kind */
  if (over === 'kind') {
    g.save();
    for (const r of items.values()) {
      const hi = r.hi ?? r.f,
        lo = r.lo ?? r.f,
        w = D[r.t].w * CW;
      if (wy(FY(hi)) > vh || wy(FY(lo) + FH) < 0 || wx(r.x * CW) > vw || wx(r.x * CW + w) < 0) continue;
      const dim = only1 && only1 !== r.t;
      box(g, r.x * CW + 0.5, FY(hi), w - 1, (hi - lo) * FH + 33, dim ? '#0b1f26d0' : TINT[r.t]);
      if (dim || cam.z < 0.8) continue;
      const y = FY(Math.round((lo + hi) / 2)) + 20;
      g.font = '600 7.5px Lexend,sans-serif';
      g.textAlign = 'center';
      g.fillStyle = PALE.has(r.t) ? '#10201f' : '#fff';
      g.fillText(TAG[r.t] || D[r.t].n, r.x * CW + w / 2, y);
    }
    g.restore();
  }
  /* income view: darker means more money from each floor cell */
  if (over === 'money') {
    const by = shadeBy || 1;
    for (const r of items.values()) {
      if (isWay(r.t)) continue;
      const X = r.x * CW,
        w = r.w * CW;
      if (wy(FY(r.f)) > vh || wy(FY(r.f) + FH) < 0 || wx(X) > vw || wx(X + w) < 0) continue;
      const v = dense(r),
        i = v === null ? -1 : Math.min(4, Math.floor(v / by));
      box(g, X + 0.5, FY(r.f), w - 1, 33, i < 0 ? '#5a656bd8' : SHADES[i]);
      if (cam.z < 0.8 || i < 0) continue;
      g.font = '600 8px Lexend,sans-serif';
      g.textAlign = 'center';
      g.fillStyle = i < 3 ? '#0c2233' : '#fff';
      g.fillText(money(v), X + w / 2, FY(r.f) + 20);
    }
  }
  popup = popup.filter((p) => {
    p.t += 0.016;
    const X = (p.r.x + p.r.w / 2) * CW,
      y = FY(p.r.f) - p.t * 16;
    g.globalAlpha = 1 - p.t / 2 > 0 ? 1 - p.t / 2 : 0;
    box(g, X - 20, y - 12, 40, 12, '#ff7657', 3);
    g.fillStyle = '#2b0d06';
    g.font = '600 7.5px Lexend,sans-serif';
    g.textAlign = 'center';
    g.fillText('Moved in', X, y - 3.4);
    g.globalAlpha = 1;
    return p.t < 2;
  });
  if (who && !who.dead) {
    const p = spot(who),
      X = p.x * CW,
      y = -p.y * FH - 24 - Math.sin(frame * 0.1) * 1.5;
    tri(g, '#0d3a3b', X - 6, y - 8, X + 6, y - 8, X, y + 2);
    tri(g, '#fff', X - 4.2, y - 7, X + 4.2, y - 7, X, y);
  }
  /* two rings close in on the place a message was about */
  if (ping) {
    const t = (performance.now() - ping.t) / 1000;
    if (t > 2.4) ping = null;
    else {
      const k = calm.matches ? 0 : 1 - Math.min(1, (t % 1.2) / 0.7),
        m = 4 + k * 34;
      g.globalAlpha = Math.min(1, (2.4 - t) * 2) * (1 - k * 0.7);
      g.strokeStyle = '#ffd166';
      g.lineWidth = 3;
      g.strokeRect(ping.x * CW - m, FY(ping.f) - m, ping.w * CW + m * 2, FH + m * 2);
      g.globalAlpha = 1;
    }
  }
  const sr = items.get(sel);
  if (sr) {
    g.strokeStyle = '#fff';
    g.lineWidth = 2.4;
    const f = sr.hi ?? sr.f;
    g.strokeRect(sr.x * CW, FY(f), sr.w * CW, ((sr.hi ?? sr.f) - (sr.lo ?? sr.f) + 1) * FH);
  }
  if (ghost && tool) {
    if (tool === 'raze') {
      const r = items.get(WAY(ghost.f1, ghost.cx1)) || items.get(O(ghost.f1, ghost.cx1));
      if (r)
        box(g, r.x * CW, FY(r.hi ?? r.f), r.w * CW, ((r.hi ?? r.f) - (r.lo ?? r.f) + 1) * FH, '#e4372a88');
      else box(g, ghost.cx1 * CW, FY(ghost.f1), CW, FH, '#e4372a88');
    } else {
      let c = 0,
        e = '';
      const old = new Set();
      for (const p of plan(tool, ghost)) {
        if (!p.e) for (const o of p.over || []) old.add(o);
        const y = FY(p.hi ?? p.f),
          H = p.hi !== undefined ? (p.hi - p.lo + 1) * FH : FH;
        if (!p.e) {
          c += p.c;
          if (!D[p.t].cell && !D[p.t].shaft) {
            const s = sprite(p.t, 0, p.w);
            g.globalAlpha = 0.75;
            g.drawImage(s, p.x * CW, y - s.ex, p.w * CW, FH + s.ex);
            g.globalAlpha = 1;
          }
        } else e ||= p.e;
        const poor = !p.e && c > S.cash;
        box(
          g,
          p.x * CW,
          y,
          p.w * CW,
          H,
          p.e || poor ? '#e4372a77' : p.over?.length ? '#ffb34780' : '#2ec4a055',
        );
        g.strokeStyle = p.e || poor ? '#e4372a' : '#fff';
        g.lineWidth = 1.4;
        g.strokeRect(p.x * CW, y, p.w * CW, H);
      }
      label(
        ghost.x1 < 0 || ghost.x1 >= W
          ? 'Edge of your lot'
          : (old.size ? `Replaces ${old.size}, ` : '') + (c || old.size ? money(c) : e),
        ghost.x1 * CW,
        FY(ghost.f1) - 8,
      );
    }
  }
  g.restore();
  if (S.wx !== 'clear' && GFX.mode !== 'fast') {
    const t = S.T * 0.004;
    for (const [a, b, c] of flakes) {
      const X = ((a + (snow ? Math.sin(t * 3 + c * 9) * 0.02 : t * 0.2)) % 1) * vw,
        Y =
          ((b + t * (snow ? 0.8 : 4) * (1 + c) + frame * (snow ? 0.0006 : 0.004) * (speed ? 1 : 0)) % 1) * vh;
      if (Y > wy(0)) continue; // no weather underground
      snow ? dot(g, X, Y, 1.2 + c * 1.8, '#ffffffd0') : box(g, X, Y, 1.2, 11, '#e6f4ff88');
    }
  }
}
function label(t, x, y) {
  g.font = '600 9px Lexend,sans-serif';
  g.textAlign = 'center';
  const w = g.measureText(t).width + 8;
  box(g, x - w / 2, y - 9, w, 13, '#0d3a3b', 3);
  g.fillStyle = '#fff';
  g.fillText(t, x, y);
}
