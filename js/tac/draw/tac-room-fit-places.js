// 室內陳設：走廊與各種特定場所（影廳、航廈、保養廠、騎樓、船艙）擺什麼；接在 tac-room-fit-work.js 之後
'use strict';

/** 走廊屬於哪一種建物 @param {any} B @param {number} f */
function fnHallOf(B, f) {
  /** @type {Record<string, number>} */
  const c = {};
  for (const n of B.L.N) {
    const g = n.ty === 'room' && FN_FLOOR_KIND[f < B.F ? tacK(B, f, n.c) : n.kind];
    if (g) c[g] = (c[g] || 0) + 1;
  }
  const has = (/** @type {string} */ k) => (c[k] || 0) > 0;
  if (B.ship) return 'hallship';
  if (has('care')) return 'hallcare';
  if (has('school')) return 'hallschool';
  if (has('plant') || has('market')) return 'hallplant';
  if (has('home')) return 'hallhome';
  return 'hallwork';
}
/** 沿牆的消防栓箱與滅火器 @param {FnRoom} R */
function fitHydrant(R) {
  R.wall('hose', 0.8, 0.24, { off: 0.02 });
  R.wall('ext', 0.26, 0.26, { rd: 1, off: 0.02 });
}

Object.assign(FN_FIT, {
  hallhome(R) {
    fitHydrant(R);
    // 住戶門口的鞋櫃、盆栽、腳踏車、雨傘桶
    const n = Math.min(5, Math.round((R.W * R.H) / 14));
    for (let i = 0; i < n; i++) {
      const at = [R.rnd(), R.rnd(), R.rnd()],
        k = R.rnd();
      if (k < 0.45) R.wall('shoe', 0.9, 0.32, { at, off: 0.02 });
      else if (k < 0.7) R.wall('plant', 0.42, 0.42, { at, rd: 1 });
      else if (k < 0.85) R.wall('bikeside', 1.5, 0.42, { at, off: 0.02 });
      else R.wall('carton', 0.42, 0.4, { at, off: 0.02 });
    }
  },
  hallcare(R) {
    fitHydrant(R);
    const n = Math.min(5, Math.round((R.W * R.H) / 16));
    for (let i = 0; i < n; i++) {
      const at = [R.rnd(), R.rnd(), R.rnd()],
        k = R.rnd();
      if (k < 0.4) R.wall('seats', 1.6, 0.45, { at, off: 0.02 });
      else if (k < 0.6) R.wall('cart', 0.65, 0.42, { at, off: 0.02 });
      else if (k < 0.8) R.wall('wchair', 0.6, 0.8, { at, off: 0.02 });
      else R.wall('plant', 0.45, 0.45, { at, rd: 1 });
    }
  },
  hallschool(R) {
    fitHydrant(R);
    for (let i = 0; i < 3; i++) R.wall('lockers', 1.8, 0.36, { at: [R.rnd(), R.rnd()], off: 0.02 });
    R.wall('board', 1.6, 0.1, { col: '#a8794a', off: 0 }); // 公佈欄
    R.wall('basin', 1.8, 0.45, { n: 4, off: 0.02 }); // 洗手台
    R.wall('plant', 0.45, 0.45, { rd: 1 });
  },
  hallwork(R) {
    fitHydrant(R);
    const n = Math.min(4, Math.round((R.W * R.H) / 18));
    for (let i = 0; i < n; i++) {
      const at = [R.rnd(), R.rnd(), R.rnd()],
        k = R.rnd();
      if (k < 0.5) R.wall('plant', 0.5, 0.5, { at, rd: 1 });
      else if (k < 0.75) R.wall('seats', 1.4, 0.45, { at, off: 0.02, col: '#6f6a60' });
      else R.wall('bin', 0.5, 0.3, { at, off: 0.02 });
    }
  },
  hallplant(R) {
    fitHydrant(R);
    R.wall('panel', 0.9, 0.28, { off: 0.02 });
    R.wall('trolley', 1.1, 0.65, { off: 0.02 });
    if (R.rnd() < 0.6) R.wall('carton', 0.55, 0.5);
    R.wall('bin', 0.5, 0.3, { off: 0.02 });
  },
  hallship(R) {
    R.wall('hose', 0.8, 0.24, { off: 0.02 });
    R.wall('ext', 0.26, 0.26, { rd: 1, off: 0.02 });
    R.wall('pipe', Math.max(R.W, R.H) * 0.7, 0.14, { s: R.W >= R.H ? 'n' : 'w', off: 0.02, col: '#8f9a9e' });
  },
  cinehall(R) {
    // 影廳：大銀幕、一排排紅色座椅、中間走道
    R.wall('screen', R.W * 0.72, 0.2, { s: 'n', at: [0.5], off: 0.03, fix: 1 });
    R.grid('cineseat', 0.58, 0.6, { gx: 0.06, gy: 0.34, mx: 0.5, my: 0.35, head: 1.2 });
  },
  arcade(R) {
    fitHydrant(R);
    R.wall('plant', 0.5, 0.5, { at: [0, 1], rd: 1 });
    R.wall('carton', 0.5, 0.45);
  },
  liftbay(R) {
    for (let i = 0; i < 2; i++) R.wall('toolbox', 0.9, 0.5);
    R.wall('bench', 2, 0.7);
    for (let i = 0; i < 4; i++) R.wall('tires', 0.66, 0.66, { rd: 1, at: [0, 1, 0.1, 0.9] });
    for (let i = 0; i < 2; i++) R.wall('drum', 0.58, 0.58, { rd: 1, at: [0, 1] });
    R.wall('shelf', 1.8, 0.42, { cols: ['#c9a02e', '#a8452f', '#2f4f6a', '#3f4449'], st: 0.13 });
  },
  dutyfr(R) {
    // 免稅店：玻璃櫃與酒架
    const c = ['#a8702f', '#d9c48a', '#5a3a6f', '#c9564a', '#e6e0d2'];
    for (let i = 0; i < 4; i++) R.wall('shelf', 2, 0.45, { cols: c, st: 0.1 });
    R.wall('front', 1.8, 0.7, { off: 0.5, n: 2, col: '#33363d', edge: '#c9b06a' });
  },
  checkin(R) {
    R.wall('plant', 0.6, 0.6, { at: [0, 1], rd: 1 });
    R.wall('plant', 0.6, 0.6, { at: [0, 1], rd: 1 });
    R.wall('bin', 0.5, 0.3);
  },
  gatelg(R) {
    for (let i = 0; i < 3; i++) R.wall('plant', 0.55, 0.55, { at: [0, 1], rd: 1 });
    R.wall('bin', 0.5, 0.3);
  },
  arrive(R) {
    FN_FIT.gatelg(R);
  },
  bagclm(R) {
    FN_FIT.gatelg(R);
  },
  viplg(R) {
    FN_FIT.gatelg(R);
  },
  // 船艙
  engine(R) {
    // 機艙：主機、發電機、幫浦與管路
    const hz = R.W >= R.H,
      L = Math.max(R.W, R.H);
    R.mid('diesel', 0.5, 0.52, Math.min(5, L * 0.66), Math.min(1.9, Math.min(R.W, R.H) * 0.46), { rot: hz ? 0 : 1 });
    R.wall('pipe', L * 0.85, 0.18, { s: hz ? 'n' : 'w', off: 0.02, at: [0.5], col: '#c9a33a', fix: 1 });
    R.wall('pipe', L * 0.85, 0.18, { s: hz ? 's' : 'e', off: 0.02, at: [0.5], col: '#5f8f6a', fix: 1 });
    R.wall('panel', 1.1, 0.35);
    R.wall('pump', 1.1, 0.5);
    R.wall('drum', 0.56, 0.56, { rd: 1 });
  },
  steer(R) {
    R.mid('pump', 0.5, 0.5, 2, 1);
    R.mid('pump', 0.5, 0.78, 1.6, 0.8);
    R.wall('panel', 1, 0.35);
    R.wall('pipe', Math.max(R.W, R.H) * 0.8, 0.18, {
      s: R.W >= R.H ? 'n' : 'w',
      off: 0.02,
      at: [0.5],
      col: '#8f9a9e',
      fix: 1,
    });
    for (let i = 0; i < 2; i++) R.wall('rope', 0.8, 0.8, { rd: 1 });
  },
  hold(R) {
    R.grid('pallet', 1.2, 1.1, { gx: 0.16, gy: 0.3, mx: 0.4, my: 0.5 }, () => (R.rnd() < 0.86 ? {} : null));
  },
  fhold(R) {
    R.grid('fishbox', 0.9, 0.65, { gx: 0.14, gy: 0.3, mx: 0.35, my: 0.4 }, () => (R.rnd() < 0.85 ? {} : null));
  },
  gear(R) {
    for (let i = 0; i < 3; i++) R.wall('net', 1.2, 0.9);
    for (let i = 0; i < 2; i++) R.wall('rope', 0.8, 0.8, { rd: 1 });
    R.wall('shelf', 1.6, 0.42, { cols: ['#e07a3a', '#e6e0d2', '#3f6f9a', '#d9a63a'] });
    R.wall('fishbox', 0.9, 0.65);
  },
  cabin(R) {
    const n = Math.min(4, Math.max(1, Math.floor((R.W * R.H) / 6)));
    for (let i = 0; i < n; i++) R.wall('bunk', 0.85, 1.95, { at: [0, 1, 0.5], off: 0.02 });
    R.wall('lockers', 0.9, 0.42);
    R.wall('desk', 1, 0.5, { room: 0.4 });
    R.wall('basin', 0.5, 0.4);
  },
  bridge(R) {
    // 駕駛台：前方整排儀表、舵輪、海圖桌
    const s = R.W >= R.H ? 'n' : 'w';
    R.wall('helm', Math.max(R.W, R.H) * 0.7, 0.75, { s, at: [0.5], off: 0.35 });
    R.wall('desk', 1.5, 0.75, { room: 0.4 });
    R.wall('sofa', 1.4, 0.75);
    R.wall('file', 1, 0.42);
  },
});
for (const [g, ks] of Object.entries({ steel: 'engine steer hold fhold gear cabin bridge deck', walk: 'arcade' }))
  for (const k of ks.split(' ')) FN_FLOOR_KIND[k] = g;
Object.assign(FN_FLOOR_OF, { steel: ['steel'], walk: ['terra', 'greytile'] });
Object.assign(FN_FLOOR, { steel: { c: '#3f4a4c', p: 'tile', l: 'rgba(0,0,0,.3)', m: 1.8 } });

Object.assign(FN_ART, {
  // 室內消防栓箱
  hose(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#c8332c', 0);
    P.box(-w * 0.4, d * 0.1, w * 0.8, d * 0.3, '#e9e4da', 0, 1);
    P.dot(w * 0.3, -d * 0.15, d * 0.2, '#ff8a70', 1);
  },
  ext(P, w) {
    P.dot(0, 0, w / 2, '#d23a30');
    P.dot(0, 0, w * 0.2, '#22262a', 1);
  },
  bin(P, w, d) {
    P.box(-w / 2, -d / 2, w * 0.48, d, '#4f7f9c', 0.03);
    P.box(w * 0.02, -d / 2, w * 0.48, d, '#5f8f5a', 0.03);
  },
  trolley(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#4f6f8a', 0.04);
    P.line([-w / 2, -d / 2, -w / 2, d / 2], '#c5cbce', 2.5);
    if (P.rnd() < 0.7) fnCarton(P, w * 0.1, 0, d * 0.7);
  },
  // 靠牆橫放的腳踏車
  bikeside(P, w, d) {
    P.g.rotate(Math.PI / 2);
    FN_ART.bike(P, d, w, {});
    P.g.rotate(-Math.PI / 2);
  },
  screen(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#23272c', 0);
    P.box(-w * 0.49, -d * 0.1, w * 0.98, d * 0.5, '#aebfcb', 0, 1);
  },
  cineseat(P, w, d) {
    P.box(-w * 0.42, -d * 0.4, w * 0.84, d * 0.7, '#8c2f38', 0.08);
    P.box(-w * 0.42, d * 0.16, w * 0.84, d * 0.24, '#6a2029', 0.06, 1);
    P.box(-w / 2, -d * 0.2, w * 0.1, d * 0.5, '#2b2326', 0, 1);
  },
  // 船用柴油主機：汽缸蓋一字排開
  diesel(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#4c6b5c', 0.05);
    P.box(-w * 0.46, -d * 0.26, w * 0.8, d * 0.52, '#6b8a78', 0.03);
    const n = Math.max(3, Math.round((w * 0.8) / (0.55 * P.M)));
    for (let i = 0; i < n; i++) {
      const x = -w * 0.46 + ((i + 0.5) * w * 0.8) / n;
      P.dot(x, 0, Math.min(d * 0.18, (w * 0.3) / n), '#aeb8b2');
      P.line([x, -d * 0.26, x, -d * 0.46], '#b0763a', 2);
    }
    P.dot(w * 0.42, 0, d * 0.3, '#5b6469');
    P.dot(w * 0.42, 0, d * 0.13, '#c5cbcd', 1);
  },
  rope(P, w) {
    for (let i = 0; i < 4; i++) P.dot(0, 0, w * (0.5 - i * 0.11), i % 2 ? '#8a744a' : '#b89a62');
    P.dot(0, 0, w * 0.08, '#2b2620', 1);
  },
  net(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#2f6f6a', 0.25);
    for (let i = 1; i < 6; i++)
      P.line([-w / 2 + (w * i) / 6, -d * 0.4, -w / 2 + (w * (6 - i)) / 6, d * 0.4], '#5fa39a', 0.8);
    for (let i = 0; i < 4; i++) P.dot((P.rnd() - 0.5) * w * 0.8, (P.rnd() - 0.5) * d * 0.7, 0.07 * P.M, '#e6893a');
  },
  fishbox(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, P.pick(['#3f7fa8', '#e0dccf', '#3f7fa8']), 0.04);
    P.box(-w * 0.42, -d * 0.38, w * 0.84, d * 0.76, '#b9cdd4', 0.02, 1);
    if (!P.lo)
      for (let i = 0; i < 4; i++)
        P.dot((P.rnd() - 0.5) * w * 0.55, (P.rnd() - 0.5) * d * 0.5, w * 0.13, '#8fa3ad', 1, d * 0.06);
  },
  helm(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#6b767b', 0.06);
    const n = Math.max(3, Math.round(w / (0.7 * P.M)));
    for (let i = 0; i < n; i++) P.box(-w * 0.47 + (i * w * 0.94) / n, -d * 0.3, ((w * 0.94) / n) * 0.8, d * 0.34, i % 2 ? '#1f5f4a' : '#234a6a', 0.02); // prettier-ignore
    P.dot(0, d * 0.34, 0.24 * P.M, '#7a5636');
    P.dot(0, d * 0.34, 0.14 * P.M, '#3a3f44', 1);
  },
});
