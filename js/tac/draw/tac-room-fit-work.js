// 室內陳設：辦公、醫療、學校、商店、市場、倉庫、工廠與機房各種房間擺什麼（公尺）
'use strict';

/** 一張靠背對靠背的座位群：兩排面對面 @param {FnRoom} R */
function fitCubes(R) {
  const col = R.pick(['#5f7f8c', '#6c7f63', '#8a7a62', '#6d6f88']);
  const sm = Math.min(R.W, R.H) < 3.4;
  return R.grid('cube', 1.25, 1.25, { gx: 0.02, gy: sm ? 0.1 : 0.35, mx: 0.75, my: 0.55, head: 0.15, col }, (i, j) => ({
    rot: j % 2 ? 0 : 2,
    col,
  }));
}
/** 靠牆的病床，床與床之間拉簾 @param {FnRoom} R @param {boolean} iv */
function fitBeds(R, iv) {
  const hz = R.W >= R.H,
    L = (hz ? R.W : R.H) - 0.3,
    n = Math.max(1, Math.min(6, Math.floor(L / 1.75)));
  for (const s of (hz ? R.H : R.W) > 5.4 ? (hz ? 'ns' : 'we') : hz ? 'n' : 'w')
    for (let i = 0; i < n; i++) {
      const b = R.wall('hbed', 1, 2.05, { s, at: [(i + 0.35) / n], iv, fix: 1 });
      if (b) {
        R.near(b, 'night', 0.77, -0.75, 0.4, 0.42);
        if (i) R.near(b, 'curtain', -0.78, 0.1, 2, 0.16, { turn: 1, force: 1 });
      }
    }
}
/** 用餐區：一組組桌椅 @param {FnRoom} R @param {boolean} rd */
function fitTables(R, rd) {
  const top = R.pick(['#a9835a', '#b9b1a2', '#8a5c38']),
    ch = R.pick(['#8a4038', '#3f5f72', '#6a5a3c', '#c98b3a']),
    w = rd ? 1.9 : 1.3;
  R.grid('dine', w, rd ? 1.9 : 1.35, { gx: 0.45, gy: 0.4, mx: 0.4, my: 0.4, head: 0.7, rd }, () =>
    R.rnd() < 0.9 ? { top, ch, n: rd ? 7 : 4, dish: R.rnd() < 0.6 ? 3 : 0 } : null,
  );
}

Object.assign(FN_FIT, {
  office(R) {
    const k = R.rnd();
    if (k < 0.25 && R.W * R.H < 26) {
      // 主管室：大桌、書櫃、會客沙發
      R.mid('front', 0.5, 0.42, 1.9, 0.9, { n: 1, rot: 0 });
      R.wall('book', 2, 0.38, { s: 'nsew' });
      fitSofa(R, 'sofa');
    } else fitCubes(R);
    R.wall('file', 1.4, 0.45);
    R.wall('copier', 0.75, 0.65);
    R.wall('file', 0.95, 0.45);
    R.wall('water', 0.36, 0.36);
    R.wall('plant', 0.55, 0.55, { at: [0, 1], rd: 1 });
  },
  meet(R) {
    const hz = R.W >= R.H;
    R.wall('board', 1.8, 0.1, { s: hz ? 'we' : 'ns', at: [0.5] });
    R.mid('meet', 0.5, 0.54, Math.min(4.4, Math.max(R.W, R.H) * 0.66), 1.85, { rot: hz ? 0 : 1, gap: 0 });
    R.wall('tv', 1.2, 0.35);
    R.wall('plant', 0.5, 0.5, { at: [0, 1], rd: 1 });
    R.wall('water', 0.36, 0.36);
  },
  pantry(R) {
    R.wall('counter', Math.min(2.6, Math.max(R.W, R.H) - 0.4), 0.58, {
      s: R.W >= R.H ? 'ns' : 'we',
      sink: -1,
      at: [0, 1, 0.5],
    });
    R.wall('fridge', 0.68, 0.66);
    R.wall('vend', 0.85, 0.7);
    R.wall('water', 0.36, 0.36);
    R.mid('dine', 0.5, 0.64, 1.35, 1.35, { rd: 1, n: 3, dish: 2, gap: 0 });
  },
  copyrm(R) {
    R.wall('copier', 0.85, 0.7);
    R.wall('copier', 0.85, 0.7);
    R.wall('shelf', 1.8, 0.45, { cols: ['#e9e4d6', '#d8d2c2', '#8fb0c0'], st: 0.3 });
    R.wall('desk', 1.3, 0.6, { room: 0.5 });
    for (let i = 0; i < 4; i++) R.wall('carton', 0.5, 0.45);
  },
  ward(R) {
    fitBeds(R, true);
    R.wall('basin', 0.6, 0.45);
    R.wall('robe', 0.9, 0.5);
    R.wall('wchair', 0.65, 0.95);
    R.wall('seats', 1, 0.5);
  },
  care(R) {
    fitBeds(R, false);
    R.wall('wchair', 0.65, 0.95);
    R.wall('robe', 1.2, 0.5);
    R.wall('tv', 1, 0.35);
    R.wall('wchair', 0.65, 0.95);
    R.wall('basin', 0.6, 0.45);
  },
  infirm(R) {
    fitBeds(R, false);
    R.wall('desk', 1.3, 0.6, { room: 0.5 });
    R.wall('shelf', 1, 0.4, { cols: ['#e9eef0', '#d9665a', '#8fc4d6'] });
    R.wall('cart', 0.6, 0.45);
  },
  clinic(R) {
    R.wall('exam', 0.75, 1.9, { at: [0, 1] });
    R.wall('desk', 1.4, 0.65, { room: 0.6, col: '#c5b89c' });
    R.wall('cart', 0.65, 0.45);
    R.wall('basin', 0.6, 0.45);
    R.wall('shelf', 1.1, 0.4, { cols: ['#e9eef0', '#d9665a', '#8fc4d6'] });
    R.wall('seats', 1.5, 0.5);
    R.wall('plant', 0.5, 0.5, { at: [0, 1], rd: 1 });
  },
  nurse(R) {
    const hz = R.W >= R.H;
    R.mid('front', 0.5, 0.58, Math.min(4.2, Math.max(R.W, R.H) * 0.7), 0.85, {
      rot: hz ? 0 : 1,
      col: '#9ab0aa',
      edge: '#e4e0d2',
      gap: 0,
    });
    R.wall('shelf', 2, 0.42, { cols: ['#e9eef0', '#d9665a', '#8fc4d6', '#e3c35a'] });
    R.wall('file', 1.4, 0.45);
    R.wall('cart', 0.7, 0.5);
    R.wall('cart', 0.7, 0.5);
    R.wall('wchair', 0.65, 0.95);
    R.wall('basin', 0.6, 0.45);
  },
  act(R) {
    fitTables(R, true);
    R.wall('tv', 1.6, 0.4);
    R.wall('piano', 1.45, 0.6, { room: 0.5 });
    R.wall('book', 1.4, 0.35);
    R.wall('wchair', 0.65, 0.95);
    R.wall('plant', 0.6, 0.6, { at: [0, 1], rd: 1 });
  },
  counsel(R) {
    R.mid('rug', 0.5, 0.55, 2.4, 1.9, { flat: 1, col: '#6f8a7a' });
    fitSofa(R, 'sofa');
    R.wall('desk', 1.3, 0.6, { room: 0.5 });
    R.wall('book', 1.3, 0.35);
    R.wall('plant', 0.6, 0.6, { at: [0, 1], rd: 1 });
    R.wall('plant', 0.5, 0.5, { at: [0, 1], rd: 1 });
  },
  class(R) {
    // 教室：黑板、講桌、一排排課桌椅、後面的置物櫃
    R.wall('board', Math.min(3.6, R.W * 0.6), 0.14, { s: 'n', at: [0.5], col: '#2f6a50', off: 0 });
    R.mid('lecture', 0.5, 0.85 / R.H, 1.1, 0.55, { gap: 0 });
    R.grid('school', 0.62, 0.95, { gx: 0.36, gy: 0.16, mx: 0.5, my: 0.3, head: 1.35, nx: 8, ny: 6 });
    R.wall('lockers', Math.min(3, R.W * 0.5), 0.4, { s: 'sew' });
  },
  clsrm(R) {
    FN_FIT.class(R);
  },
  cramrm(R) {
    FN_FIT.class(R);
  },
  lab(R) {
    R.grid('labt', 2.1, 1.1, { gx: 0.8, gy: 0.8, mx: 0.7, my: 0.6, head: 0.3 });
    R.wall('shelf', 2, 0.45, { cols: ['#6fb0c9', '#d98a4a', '#8fb36a', '#e9eef0', '#a05a8a'] });
    R.wall('counter', 2, 0.6, { sink: 1, pot: 0 });
    R.wall('cyl', 0.34, 0.34, { rd: 1 });
  },
  prep(R) {
    const c = ['#6fb0c9', '#8a5a3a', '#d98a4a', '#8fb36a', '#e9eef0', '#a05a8a'];
    for (let i = 0; i < 4; i++) R.wall('shelf', 1.8, 0.45, { cols: c, st: 0.1 });
    R.wall('fridge', 0.7, 0.66);
    R.mid('labt', 0.5, 0.5, 1.6, 0.9);
  },
  dutyrm(R) {
    R.wall('front', Math.min(2.6, R.W * 0.6), 0.8, { off: 0.5, col: '#5f6f86' });
    R.wall('file', 1.4, 0.45);
    R.wall('lockers', 1.4, 0.45);
    R.mid('dine', 0.5, 0.65, 1.4, 1.35, { n: 2, dish: 0 });
    R.wall('seats', 1.5, 0.5);
    R.wall('water', 0.36, 0.36);
  },
  cellrm(R) {
    R.wall('cot', 0.85, 1.95, { at: [0, 1] });
    R.wall('cot', 0.85, 1.95, { at: [0, 1] });
    R.wall('toilet', 0.45, 0.66);
    R.mid('bars', 0.5, 0.78, R.W * 0.92, 0.12, { flat: 1 });
  },
  guard(R) {
    R.mid('front', 0.5, 0.7, Math.min(2.6, R.W * 0.62), 0.7, { gap: -0.1, n: 2 });
    R.wall('mailbox', Math.min(1.8, R.H * 0.45), 0.32, { s: 'we' });
    R.wall('panel', 0.9, 0.3, { s: 'ne' });
    R.wall('sofa', 1.4, 0.8);
    R.wall('water', 0.36, 0.36);
    R.wall('carton', 0.5, 0.5); // 代收包裹
    R.wall('carton', 0.45, 0.45);
  },
  lobby(R) {
    const hz = R.W >= R.H;
    R.mid('rug', 0.5, 0.56, Math.min(3, R.W * 0.5), Math.min(2, R.H * 0.4), { flat: 1, col: '#7a5a44' });
    R.wall('front', Math.min(3.2, Math.max(R.W, R.H) * 0.4), 0.85, {
      s: hz ? 'nsew' : 'wens',
      at: [0.5, 0.3, 0.7],
      off: 0.55,
    });
    const a = R.wall('sofa', 1.9, 0.85, { room: 1.2 });
    R.near(a, 'coffee', 0, 1, 1, 0.55);
    R.wall('sofa', 1.9, 0.85);
    R.wall('mailbox', 2, 0.35);
    for (let i = 0; i < 4; i++) R.wall('plant', 0.65, 0.65, { at: [0, 1], rd: 1 });
  },
  shelf(R) {
    // 賣場：一排排貨架、靠牆冷藏櫃、收銀台
    const hz = R.W >= R.H,
      cols = R.pick([
        FN_GOODS,
        ['#d9d4c6', '#8fb0c0', '#b0a090', '#c98b8b'],
        FN_CLOTH,
        ['#e0b548', '#c9503f', '#6aa35a', '#d98648'],
      ]);
    R.wall('chiller', Math.min(4, Math.max(R.W, R.H) * 0.6), 0.75, { at: [0.5, 0, 1] });
    if (R.rnd() < 0.5) for (let i = 0; i < 2; i++) R.wall('cashier', 1.5, 0.6, { off: 0.7, s: hz ? 'snew' : 'ewns' });
    R.grid('gondola', Math.max(1.6, Math.min(3.4, Math.max(R.W, R.H) * 0.36)), 0.85, {
      rot: hz ? 1 : 0,
      gx: 1,
      gy: 1,
      mx: 0.9,
      my: 0.9,
      cols,
    });
    R.wall('shelf', 2, 0.42, { cols });
  },
  shop(R) {
    const k = Math.floor(R.rnd() * 5),
      W = Math.max(R.W, R.H);
    if (k === 0) {
      // 早餐店、小吃店：煎台、桌椅
      R.wall('counter', Math.min(3, W * 0.6), 0.75, { stove: 1, sink: -1, off: 0.5, room: 0.6 });
      R.wall('fridge', 0.8, 0.7);
      fitTables(R, false);
    } else if (k === 1) {
      // 服飾店
      for (let i = 0; i < 3; i++) R.wall('rackcl', 1.7, 0.5);
      R.grid('rackcl', 1.6, 0.55, { gx: 0.9, gy: 1, mx: 1, my: 1.1 });
      R.wall('front', 1.5, 0.65, { n: 1, off: 0.5 });
      R.wall('vanity', 0.8, 0.3);
    } else if (k === 2) {
      // 藥局
      R.wall('front', Math.min(2.8, W * 0.5), 0.7, { off: 0.9, col: '#c8d4d0', edge: '#6fae9a', room: 0.8 });
      for (let i = 0; i < 4; i++)
        R.wall('shelf', 1.9, 0.42, { cols: ['#e9eef0', '#6fae9a', '#8fc4d6', '#d9665a'], st: 0.1 });
      R.grid('gondola', 1.5, 0.75, {
        gx: 1,
        gy: 1,
        mx: 1.1,
        my: 1.2,
        cols: ['#e9eef0', '#d98aa0', '#6fae9a', '#e3c35a'],
      });
      R.wall('seats', 1.5, 0.5);
    } else if (k === 3) {
      // 美髮店：鏡台與剪髮椅
      for (let i = 0; i < 5; i++) R.wall('salon', 1.1, 1.1, { s: R.W >= R.H ? 'nsew' : 'wens' });
      R.wall('sofa', 1.7, 0.8);
      R.wall('front', 1.2, 0.6, { n: 1, off: 0.5 });
      R.wall('plant', 0.55, 0.55, { rd: 1 });
    } else {
      // 雜貨、五金
      R.wall('front', 1.5, 0.65, { n: 1, off: 0.5 });
      R.grid('gondola', 1.9, 0.8, { rot: R.W >= R.H ? 1 : 0, gx: 0.95, gy: 0.95, mx: 1, my: 1 });
      for (let i = 0; i < 4; i++) R.wall('shelf', 1.9, 0.42);
      R.wall('chiller', 1.5, 0.7);
    }
  },
  diner(R) {
    const rd = R.rnd() < 0.4;
    R.wall('front', 1.5, 0.65, { n: 1, off: 0.5 });
    R.wall('chiller', 1.4, 0.65);
    fitTables(R, rd);
    R.wall('plant', 0.6, 0.6, { at: [0, 1], rd: 1 });
  },
  food(R) {
    // 美食街：靠牆是攤台，中間是桌椅
    const hz = R.W >= R.H,
      n = Math.max(1, Math.floor((Math.max(R.W, R.H) - 0.5) / 2.3));
    for (let i = 0; i < n; i++) R.wall('kiosk', 2, 1, { s: hz ? 'n' : 'w', at: [n > 1 ? i / (n - 1) : 0.5], off: 0.4 });
    fitTables(R, false);
    R.wall('vend', 0.9, 0.7);
  },
  stall(R) {
    const v = ['vt', 'ft', 'fs', 'mt', 'cl', 'ck'],
      n = Math.floor(R.rnd() * 6);
    R.grid('stall', 1.9, 0.95, { gx: 0.35, gy: 0.95, mx: 0.4, my: 0.45, head: 0.3 }, (i, j) => ({
      v: v[(n + j * 2 + (i >> 1)) % 6],
      rot: j % 2 ? 2 : 0,
    }));
    for (let i = 0; i < 4; i++) R.wall('carton', 0.5, 0.45);
  },
  ware(R) {
    R.grid('pallet', 1.15, 1.05, { gx: 0.2, gy: 0.9, mx: 0.4, my: 0.5 }, () => (R.rnd() < 0.85 ? {} : null));
    R.wall('fork', 1, 1.9, { room: 0 });
  },
  dock(R) {
    R.wall('roller', 2.4, 0.3, { off: 0, at: [0.5, 0.2, 0.8] });
    R.grid('pallet', 1.15, 1.05, { gx: 0.5, gy: 0.7, mx: 0.9, my: 1.2 }, () => (R.rnd() < 0.55 ? {} : null));
    R.wall('fork', 1, 1.9);
    R.wall('front', 1.4, 0.65, { n: 1, off: 0.5 });
    for (let i = 0; i < 3; i++) R.wall('carton', 0.7, 0.6);
  },
  packrm(R) {
    R.mid('conv', 0.5, 0.5, Math.max(R.W, R.H) * 0.7, 0.75, { rot: R.W >= R.H ? 0 : 1 });
    for (let i = 0; i < 3; i++) R.wall('bench', 1.8, 0.7);
    for (let i = 0; i < 5; i++) R.wall('pallet', 1.15, 1.05);
  },
  rack(R) {
    const hz = R.W >= R.H,
      L = hz ? R.H : R.W;
    R.grid('rack', Math.max(2, L - 1.5), 1, { rot: hz ? 1 : 0, gx: 1.5, gy: 1.5, mx: 0.4, my: 0.55 });
    R.wall('fork', 1, 1.9);
  },
  coldrm(R) {
    FN_FIT.rack(R);
  },
  cold(R) {
    FN_FIT.rack(R);
  },
  partsrm(R) {
    const c = ['#3f4449', '#9aa4a8', '#c9473d', '#3f6b9c', '#b08a5a'];
    R.grid('gondola', Math.max(1.6, (R.W >= R.H ? R.H : R.W) - 1.8), 0.8, {
      rot: R.W >= R.H ? 1 : 0,
      gx: 1,
      gy: 1,
      mx: 0.9,
      my: 0.7,
      cols: c,
    });
    for (let i = 0; i < 3; i++) R.wall('tires', 0.7, 0.7, { rd: 1 });
    R.wall('bench', 1.6, 0.65);
  },
  feedrm(R) {
    R.grid('pallet', 1.2, 1.1, { gx: 0.35, gy: 0.7, mx: 0.4, my: 0.5 }, () => ({ v: 'sack' }));
    R.wall('tank', 1.3, 1.3, { rd: 1 });
  },
  jossrm(R) {
    const c = ['#d9a63a', '#c9402f', '#e3c46a', '#b5552f'];
    R.grid('gondola', 1.9, 0.85, { rot: R.W >= R.H ? 1 : 0, gx: 0.95, gy: 0.95, mx: 0.95, my: 1, cols: c });
    for (let i = 0; i < 4; i++) R.wall('shelf', 1.9, 0.42, { cols: c });
    R.wall('front', 1.5, 0.65, { n: 1, off: 0.5 });
  },
  jossst(R) {
    R.grid('pallet', 1.15, 1.05, { gx: 0.25, gy: 0.5, mx: 0.35, my: 0.4 }, () => ({ v: 'joss' }));
  },
  machine(R) {
    // 廠區：一種主要機台排成列，旁邊是工作台、料桶、控制箱；地上有黃色通道線
    const k = R.pick(['cnc', 'press', 'lathe', 'conv', 'cnc']),
      hz = R.W >= R.H;
    R.mid('line', 0.5, 0.97, R.W * 0.94, 0.1, { flat: 1 });
    R.mid('line', 0.5, 0.04, R.W * 0.94, 0.1, { flat: 1 });
    if (k === 'conv') {
      const L = Math.max(R.W, R.H) * 0.78;
      for (const c of (hz ? R.H : R.W) > 5 ? [0.3, 0.68] : [0.5])
        R.mid('conv', hz ? 0.5 : c, hz ? c : 0.5, L, 0.85, { rot: hz ? 0 : 1 });
      for (let i = 0; i < 2; i++) R.wall('cnc', 2, 1.4);
    } else {
      const s = { cnc: [2.3, 1.6], press: [1.6, 1.6], lathe: [2.5, 0.95] }[/** @type {'cnc'} */ (k)];
      R.grid(k, s[0], s[1], { gx: 0.9, gy: 1, mx: 0.9, my: 0.9, nx: 5, ny: 4 });
    }
    R.wall('panel', 1.3, 0.35);
    R.wall('bench', 1.8, 0.7);
    R.wall('toolbox', 0.8, 0.5);
    for (let i = 0; i < 3; i++) R.wall('drum', 0.58, 0.58, { rd: 1, at: [0, 1, 0.12, 0.88] });
    R.wall('pallet', 1.1, 1);
  },
  mech(R) {
    const hz = R.W >= R.H;
    R.wall('panel', Math.min(2.6, Math.max(R.W, R.H) * 0.5), 0.42, { s: hz ? 'nsew' : 'wens' });
    R.wall('pipe', Math.max(R.W, R.H) * 0.9, 0.2, { s: hz ? 's' : 'e', off: 0.02, at: [0.5], fix: 1 });
    if (R.rnd() < 0.6) R.mid('gen', 0.45, 0.52, 2.3, 1.05, { rot: hz ? 0 : 1 });
    for (let i = 0; i < 2; i++) R.wall('pump', 1.25, 0.6);
    R.wall('tank', 1.1, 1.1, { rd: 1 });
  },
  srvroom(R) {
    const hz = R.W >= R.H;
    R.grid('srv', Math.max(1.8, (hz ? R.W : R.H) - 1.6), 0.85, {
      rot: hz ? 0 : 1,
      gx: 0.95,
      gy: 0.95,
      mx: 0.6,
      my: 0.5,
    });
    R.wall('panel', 0.9, 0.35);
    R.wall('desk', 1.1, 0.55);
  },
  oilrm(R) {
    R.grid('pallet', 1.3, 1.25, { gx: 0.9, gy: 1.1, mx: 1.3, my: 1.3 }, () => ({ v: 'drum' }));
    for (let i = 0; i < 8; i++)
      R.wall('drum', 0.6, 0.6, {
        s: R.W >= R.H ? 'nsew' : 'wens',
        at: [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 1],
        rd: 1,
      });
    R.wall('shelf', 1.8, 0.42, { cols: ['#c9a02e', '#a8452f', '#2f4f6a', '#3f4449'], st: 0.13 });
    R.wall('bench', 1.3, 0.6);
  },
  nh3m(R) {
    const hz = R.W >= R.H;
    for (let i = 0; i < 2; i++) R.wall('gen', 2, 1);
    R.wall('tank', 2.1, 1, { col: '#c9b458' });
    R.wall('pipe', Math.max(R.W, R.H) * 0.9, 0.2, { s: hz ? 's' : 'e', off: 0.02, at: [0.5], col: '#c9b458', fix: 1 });
    R.wall('panel', 1.2, 0.4);
  },
  silo(R) {
    for (const x of [0.3, 0.7])
      R.mid('tank', R.W >= R.H ? x : 0.5, R.W >= R.H ? 0.45 : x, 1.5, 1.5, { rd: 1, col: '#8f8a7c' });
    R.wall('pipe', Math.max(R.W, R.H) * 0.85, 0.3, {
      s: R.W >= R.H ? 's' : 'e',
      off: 0.1,
      at: [0.5],
      col: '#8a8f92',
      fix: 1,
    });
    R.wall('panel', 0.9, 0.35);
    R.wall('drum', 0.58, 0.58, { rd: 1, col: '#8a7a5a' });
  },
  snackbar(R) {
    FN_FIT.food(R);
  },
  mess(R) {
    fitTables(R, false);
    R.wall('counter', 2, 0.6, { sink: 1, stove: -1 });
  },
});
Object.assign(FN_ART, {
  labt(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#3a4146', 0.03);
    P.box(-w * 0.46, -d * 0.12, w * 0.92, d * 0.24, '#a9b4b6', 0, 1);
    for (let i = 0; i < 6; i++)
      P.dot(
        (P.rnd() - 0.5) * w * 0.84,
        (P.rnd() - 0.5) * d * 0.7,
        0.06 * P.M,
        P.pick(['#6fb0c9', '#d98a4a', '#8fb36a', '#e9eef0', '#b05a8a']),
      );
  },
  cot(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#7b848a', 0.02);
    P.box(-w * 0.42, -d * 0.45, w * 0.84, d * 0.9, '#5f7468', 0.04);
    P.box(-w * 0.3, -d * 0.42, w * 0.6, d * 0.14, '#cfcabb', 0.05);
  },
  bars(P, w, d) {
    P.line([-w / 2, 0, w / 2, 0], '#aab2b6', 2);
    for (let x = -w / 2; x <= w / 2; x += 0.2 * P.M) P.dot(x, 0, d * 0.35, '#d0d6d8', 1);
  },
  // 剪髮椅加鏡台
  salon(P, w, d) {
    P.box(-w / 2, -d / 2, w, d * 0.3, '#d8cfc0', 0.03);
    P.box(-w * 0.36, -d / 2, w * 0.72, d * 0.08, '#a8cbd8', 0, 1);
    fnRow(P, -w * 0.4, w * 0.4, -d * 0.38, d * 0.14, ['#d98aa0', '#3f4449', '#e3c35a'], 0.08);
    P.dot(0, d * 0.2, d * 0.24, '#33383d');
    P.box(-d * 0.17, d * 0.06, d * 0.34, d * 0.3, '#8c3448', 0.06);
  },
  // 美食街攤台：招牌、煎台與餐點
  kiosk(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#8d9599', 0.02);
    P.box(-w / 2, d * 0.28, w, d * 0.22, P.pick(['#c9473d', '#d09a35', '#3f7fa8', '#4f8f56', '#8a4f8a']), 0.02);
    P.box(-w * 0.42, -d * 0.36, w * 0.36, d * 0.42, '#2b2f33', 0.02);
    P.dot(-w * 0.3, -d * 0.16, d * 0.12, '#8a929a');
    P.dot(-w * 0.15, -d * 0.16, d * 0.12, '#c98b4a');
    fnRow(P, w * 0.02, w * 0.44, -d * 0.3, d * 0.34, ['#b8692f', '#d9a34a', '#6f8f45', '#e8e3d6'], 0.17);
  },
  roller(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#a5adb0', 0);
    for (let i = 0; i < 10; i++)
      P.box(-w / 2 + (w * i) / 10, d * 0.2, w / 10, d * 0.3, i % 2 ? '#22262a' : '#e0b32e', 0, 1);
  },
  tires(P, w) {
    P.dot(0, 0, w / 2, '#1f2225');
    P.dot(0, 0, w * 0.32, '#3a3f43');
    P.dot(0, 0, w * 0.2, '#15171a', 1);
  },
});
