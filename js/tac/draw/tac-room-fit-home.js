// 室內陳設：住家、旅宿與宮廟各種房間擺什麼（公尺）；同一種房間有好幾種樣子，依房間的編號決定
'use strict';

/** 兩側床頭櫃 @param {FnRoom} R @param {FnItem | null} b @param {number} w */
function fitNight(R, b, w) {
  if (!b) return;
  const y = -b.d / 2 / R.M + 0.22;
  for (const e of R.rnd() < 0.5 ? [1, -1] : [-1, 1]) R.near(b, 'night', e * (w / 2 + 0.27), y, 0.42, 0.4);
}
/** 沙發、茶几、電視櫃一組 @param {FnRoom} R @param {string} sofa */
function fitSofa(R, sofa) {
  const big = Math.max(R.W, R.H),
    w = big > 5 ? 2.3 : 1.9,
    a = R.wall(sofa, w, 0.88, { at: [0.5, 0.3, 0.7, 0, 1], room: 1.6 });
  if (!a) return R.wall(sofa, 1.3, 0.8);
  const sd = R.rnd(),
    deep = (a.rot % 2 ? R.W : R.H) - 1;
  if (sofa === 'sofa') R.near(a, 'rug', 0, 1, w * 0.95, 1.5, { flat: 1 });
  R.near(a, 'coffee', 0, 1.05, 1.15, 0.6, { gap: -0.1 });
  const e = sd < 0.5 ? 1 : -1;
  if (sd < 0.75) R.near(a, sofa, e * (w / 2 + 0.55), 0.95, 1.3, 0.8, { turn: e > 0 ? 1 : 3 });
  // 電視在沙發正對面的牆
  const opp = 'nesw'[(a.rot + 2) % 4];
  if (deep > 2.4)
    R.wall('tv', Math.min(1.9, w), 0.42, {
      s: opp,
      at: [a.rot % 2 ? (a.y - R.y) / R.h : (a.x - R.x) / R.w, 0.5, 0.3, 0.7, 0, 1],
    });
  return a;
}

Object.assign(FN_FIT, {
  bed(R) {
    const k = R.rnd(),
      S = Math.min(R.W, R.H);
    if (k < 0.2 && S > 2.6) {
      // 小孩房
      R.mid('rug', 0.5, 0.55, 1.7, 1.3, { flat: 1, col: R.pick(['#5f86a0', '#a0788a', '#8a9a5f']) });
      const b = R.wall('kidbed', 1, 1.95, { at: [0, 1] });
      if (R.W * R.H > 14) R.wall('kidbed', 1, 1.95, { at: [0, 1], s: b ? 'nesw'[b.rot] : undefined });
      R.wall('desk', 1.1, 0.55, { room: 0.5 });
      R.wall('toys', 0.7, 0.45);
      R.wall('book', 0.9, 0.3);
      R.wall('robe', 1, 0.55);
      return;
    }
    if (k < 0.4 && R.W * R.H < 32) {
      // 單人房：書桌、書櫃
      const b = R.wall('bed', 1.1, 2, { at: [0, 1] });
      fitNight(R, b, 1.1);
      R.wall('desk', 1.2, 0.58, { room: 0.5 });
      R.wall('robe', 1.2, 0.58);
      R.wall('book', 0.9, 0.32);
      if (R.W * R.H > 16) R.wall('fan', 0.5, 0.5, { rd: 1 });
      return;
    }
    // 雙人房：床靠牆中央、衣櫃、化妝台
    const w = S > 3.2 ? 1.75 : 1.45;
    const b = R.wall('bed', w, 2.05, { at: [0.5, 0.35, 0.65, 0, 1], room: 0.6 });
    fitNight(R, b, w);
    if (b && k < 0.75)
      R.near(b, 'mat', 0, 1.35, w * 0.9, 0.6, { flat: 1, col: R.pick(['#7d6a58', '#5f7078', '#7f7a5c']) });
    R.wall('robe', Math.min(2.2, Math.max(R.W, R.H) * 0.45), 0.6);
    R.wall('vanity', 1, 0.45, { room: 0.5 });
    if (R.W * R.H > 15) R.wall('tv', 1.3, 0.4);
    if (R.W * R.H > 20) R.wall('sofa', 0.95, 0.85, { at: [0, 1] });
    if (R.W * R.H > 24) R.wall('desk', 1.2, 0.58, { room: 0.5 });
    R.wall('plant', 0.5, 0.5, { at: [0, 1], rd: 1 });
  },
  living(R) {
    const k = R.rnd();
    fitSofa(R, k < 0.3 ? 'woodsofa' : 'sofa');
    if (k > 0.55 && k < 0.8) R.wall('altar', 1.4, 0.55, { n: 2 }); // 客廳裡的神桌
    if (R.W * R.H > 20) R.wall('dine', 1.5, 1.35, { n: 4, off: 0.35 });
    if (k > 0.85) R.wall('piano', 1.45, 0.6, { room: 0.5 });
    R.wall('shoe', 1, 0.34);
    R.wall('book', 1.1, 0.32);
    R.wall('plant', 0.62, 0.62, { at: [0, 1], rd: 1 });
    R.wall(k < 0.5 ? 'fan' : 'plant', 0.5, 0.5, { at: [0, 1], rd: 1 });
    if (k < 0.3 && R.W * R.H > 16) R.wall('bike', 0.55, 1.6, { at: [0, 1] });
  },
  kitchen(R) {
    const hz = R.W >= R.H,
      s = hz ? (R.rnd() < 0.7 ? 'n' : 's') : R.rnd() < 0.5 ? 'w' : 'e',
      L = Math.max(R.W, R.H),
      top = R.pick(['#8f979b', '#a59b88', '#6f7a80', '#b3ada0']);
    const a = R.wall('counter', Math.min(3.4, L - 1), 0.62, {
      s: s + (hz ? 'snew' : 'wens'),
      sink: -1,
      stove: 1,
      off: 0.03,
      top,
      at: [0, 1, 0.5],
    });
    if (a)
      R.wall('counter', 1.5, 0.6, {
        s: 'nesw'[(a.rot + (R.rnd() < 0.5 ? 1 : 3)) % 4],
        at: [0, 1, 0.5],
        off: 0.03,
        top,
        pot: 1,
      });
    R.wall('fridge', 0.72, 0.7);
    R.wall('cyl', 0.36, 0.36, { at: [0, 1], rd: 1 });
    const q = Math.min(R.W, R.H),
      rd = R.rnd() < 0.55;
    if (!R.mid('dine', 0.5, 0.6, rd ? 1.9 : 1.6, rd ? 1.9 : 1.4, { rd, n: rd ? 6 : 4, gap: 0.1 }))
      if (q > 2) R.wall('dine', 1.3, 1.2, { n: 4, dish: 2, off: 0.1 });
    R.wall('shelf', 0.9, 0.35, { cols: ['#e6e0d2', '#c98b4a', '#a9443a', '#6f9fb0'], fr: '#8a7a62' });
  },
  bath(R) {
    if (Math.max(R.W, R.H) > 2.9 && R.rnd() < 0.6) R.wall('tub', 1.6, 0.75, { at: [0, 1] });
    else R.wall('shower', 0.95, 0.95, { at: [0, 1], off: 0.02 });
    R.wall('toilet', 0.48, 0.72);
    R.wall('basin', 0.75, 0.5);
    R.wall('washer', 0.62, 0.62);
    R.mid('mat', 0.5, 0.5, 0.7, 0.45, { flat: 1 });
  },
  wc(R) {
    // 一排隔間馬桶，對面是洗手台
    const hz = R.W >= R.H,
      L = (hz ? R.W : R.H) - 0.3,
      n = Math.max(1, Math.min(5, Math.floor(L / 1))),
      s = hz ? 'n' : 'w';
    for (let i = 0; i < n; i++) {
      const at = [n > 1 ? i / (n - 1) : 0];
      R.wall('wcbox', Math.min(1, L / n), 1.25, { s, at, off: 0.02, fix: 1, gap: -0.05 });
    }
    R.wall('basin', Math.min(2.2, L * 0.6), 0.5, {
      s: hz ? 's' : 'e',
      n: Math.max(1, Math.min(3, Math.floor(L * 0.5))),
    });
  },
  store(R) {
    // 儲藏室：層架、紙箱、電扇、腳踏車等雜物
    const c = ['#b08a5a', '#a37c4e', '#d8d2c2', '#6f8fa3', '#8c5a4a'];
    if (R.W * R.H > 42) {
      // 大間的是倉庫：料架、棧板
      const hz = R.W >= R.H;
      for (let i = 0; i < 2; i++)
        R.wall('rack', Math.min(5, (hz ? R.W : R.H) * 0.55), 0.9, { s: hz ? 'nsew' : 'wens' });
      R.grid('pallet', 1.15, 1.05, { gx: 0.8, gy: 0.9, mx: 1.4, my: 1.4 }, () => (R.rnd() < 0.6 ? {} : null));
    }
    R.wall('shelf', Math.min(2.2, R.W * 0.55), 0.45, { cols: c, st: 0.3 });
    R.wall('shelf', 1.6, 0.45, { cols: c, st: 0.3 });
    if (R.rnd() < 0.45) R.wall('bike', 0.55, 1.6);
    if (R.rnd() < 0.5) R.wall('fan', 0.5, 0.5, { rd: 1 });
    if (R.rnd() < 0.3) R.wall('washer', 0.62, 0.62);
    const n = Math.min(9, Math.round((R.W * R.H) / 3.2));
    for (let i = 0; i < n; i++) {
      const s = 0.45 + R.rnd() * 0.45;
      if (R.rnd() < 0.7) R.wall('carton', s, s, { at: [R.rnd(), R.rnd(), R.rnd()] });
      else R.mid('carton', 0.2 + R.rnd() * 0.6, 0.25 + R.rnd() * 0.5, s, s);
    }
  },
  guestrm(R) {
    // 客房：雙床或一大床、長桌、沙發椅、行李架
    const two = R.rnd() < 0.45 && Math.max(R.W, R.H) > 4;
    R.mid('rug', 0.5, 0.5, R.W * 0.9, R.H * 0.9, { flat: 1, col: R.pick(['#5d4a52', '#4d5866', '#66593f']) });
    const w = two ? 1.15 : 1.85,
      b = R.wall('bed', w, 2.05, { at: two ? [0.2, 0.8, 0] : [0.5, 0.35, 0.65, 0, 1], col: '#d9d3c4', room: 0.5 });
    if (b && two) R.wall('bed', w, 2.05, { s: 'nesw'[b.rot], at: [0.8, 0.9, 1, 0.5, 0], col: '#d9d3c4' });
    fitNight(R, b, w);
    R.wall('desk', 1.5, 0.5, { room: 0.4 });
    R.wall('tv', 1.3, 0.4);
    R.wall('sofa', 0.9, 0.8, { at: [0, 1] });
    R.wall('robe', 1.1, 0.58);
  },
  shrine(R) {
    const a = R.wall('altar', Math.min(2.4, Math.max(R.W, R.H) * 0.6), 0.7, { at: [0.5], s: 'nsew', n: 3 });
    R.near(a, 'offer', 0, 0.95, 1.5, 0.7);
    R.near(a, 'kneel', -0.4, 1.9, 0.55, 0.42);
    R.near(a, 'kneel', 0.4, 1.9, 0.55, 0.42);
    R.wall('woodsofa', 1.8, 0.75);
    R.wall('woodsofa', 1.2, 0.7);
    R.wall('shelf', 1.2, 0.4, { cols: ['#e0b04a', '#c9473d', '#d8c48c'], fr: '#6a3a22' });
    R.wall('plant', 0.5, 0.5, { at: [0, 1], rd: 1 });
  },
  mainhall(R) {
    const a = R.wall('altar', Math.min(3.6, Math.max(R.W, R.H) * 0.6), 0.85, { at: [0.5], s: 'nsew', n: 5 });
    R.near(a, 'offer', 0, 1.05, 2.4, 0.8);
    for (const x of [-1, 0, 1]) R.near(a, 'kneel', x * 0.8, 2.15, 0.6, 0.45);
    R.near(a, 'censer', 0, 3.1, 0.8, 0.8, { rd: 1 });
    R.wall('offer', 1.6, 0.6);
    R.wall('shelf', 1.6, 0.4, { cols: ['#e0b04a', '#c9473d'], fr: '#6a3a22', st: 0.08 }); // 光明燈
    R.wall('shelf', 1.6, 0.4, { cols: ['#e0b04a', '#c9473d'], fr: '#6a3a22', st: 0.08 });
    R.wall('front', 1.4, 0.6, { n: 1 });
  },
  sidehall(R) {
    FN_FIT.shrine(R);
  },
  bunk(R) {
    // 宿舍寢室：靠牆上下舖、中間走道、置物櫃
    const n = Math.min(18, Math.floor((R.W * R.H) / 4));
    for (let i = 0; i < n; i++)
      R.wall('bunk', 0.98, 2, {
        s: R.W >= R.H ? 'nsew' : 'wens',
        at: [0, 1, 0.34, 0.67, 0.17, 0.5, 0.84],
        fix: 1,
        room: 0.7,
      });
    R.wall('lockers', 1.1, 0.45);
    R.wall('fan', 0.5, 0.5, { rd: 1 });
    R.wall('rackcloth', 1.2, 0.45);
    R.mid('dine', 0.5, 0.5, 1.2, 1.2, { n: 4, dish: 2, gap: 0.2 });
  },
  ktv(R) {
    // KTV 包廂：沿牆沙發、長桌與酒瓶、大螢幕與點歌機
    R.mid('rug', 0.5, 0.5, R.W * 0.94, R.H * 0.92, { flat: 1, col: R.pick(['#4a2d4f', '#2f3a5c', '#5c2f38']) });
    const col = R.pick(['#8c3448', '#5b3f86', '#2f5f78']),
      W = R.W >= R.H;
    R.wall('tv', 1.9, 0.35, { s: W ? 'en' : 'nw', at: [0.5, 0.3, 0.7] });
    for (let i = 0; i < 3; i++)
      R.wall('sofa', 2.1, 0.8, { s: W ? 's' : 'e', col, at: [0, 0.34, 0.67, 1], off: 0.02, gap: -0.02 });
    for (let i = 0; i < 3; i++)
      R.wall('sofa', 1.9, 0.8, { s: W ? 'we' : 'sn', col, at: [0.5, 0, 1], off: 0.02, gap: -0.02 });
    R.mid('bar', 0.5, 0.52, Math.min(2.8, Math.max(R.W, R.H) * 0.42), 0.9, { rot: W ? 0 : 1, gap: 0 });
    R.wall('vend', 0.6, 0.45);
  },
});
Object.assign(FN_ART, {
  wcbox(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#7f9499', 0);
    P.box(-w * 0.44, -d * 0.46, w * 0.88, d * 0.9, '#aebcbd', 0, 1);
    P.g.translate(0, -d * 0.12);
    FN_ART.toilet(P, Math.min(w * 0.5, 0.46 * P.M), 0.68 * P.M, {});
    P.g.translate(0, d * 0.12);
  },
  // 香爐
  censer(P, w) {
    P.dot(0, 0, w / 2, '#a8813a');
    P.dot(0, 0, w * 0.36, '#cfc6b2');
    for (let i = 0; i < 7; i++) P.dot((P.rnd() - 0.5) * w * 0.4, (P.rnd() - 0.5) * w * 0.4, 1, '#d8452f', 1);
  },
  bar(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#2f2a2c', 0.06);
    const n = P.lo ? 3 : 9;
    for (let i = 0; i < n; i++)
      P.dot(
        (P.rnd() - 0.5) * w * 0.86,
        (P.rnd() - 0.5) * d * 0.7,
        0.05 * P.M,
        P.pick(['#3f8f4a', '#a86f2a', '#e0dccf', '#3f8f4a']),
      );
    P.dot(w * 0.1, 0, 0.14 * P.M, '#d9b35a');
  },
});
