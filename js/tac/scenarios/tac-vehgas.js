// 戰術指揮：車輛與氣體場景——車輛火災（汽機車、國道火燒車）、油罐／化槽車翻覆、瓦斯外洩、一氧化碳中毒、
// 侷限空間（下水道硫化氫、侷限空間救援）、游泳池氯氣外洩。沿用建物／場區節點模型、化學品濃度與氣體偵測
// 接續檔：tac-vehgas-init.js（開場的人員、車輛與狀態）
'use strict';
Object.assign(TACK, {
  carfire: { f: [1, 1], lay: 'yard', yard: 'road', k: [2, 3], b: 0, out: 1, vic: [0, 0], sc: 'car' },
  truckfire: { f: [1, 1], lay: 'yard', yard: 'road', k: [3, 3], b: 0, out: 1, vic: [0, 0], sc: 'truck' },
  tanker: { f: [1, 1], lay: 'yard', yard: 'road', k: [3, 3], b: 0, out: 1, vic: [0, 0], sc: 'tanker' },
  gas: { f: [3, 6], lay: 'corridor', k: [3, 3], b: 0, unit: 1, nofire: 1, sc: 'gas' },
  co: { f: [2, 4], lay: 'house', k: [1, 1], b: 0, nofire: 1, sc: 'co' },
  sewer: { f: [1, 1], lay: 'yard', yard: 'pit', k: [2, 3], b: 0, out: 1, nofire: 1, sc: 'pit' },
  confined: { f: [1, 1], lay: 'yard', yard: 'pit', k: [2, 3], b: 0, out: 1, nofire: 1, sc: 'pit' },
  poolgas: {
    f: [1, 1],
    lay: 'open',
    k: [3, 3],
    st: 1,
    b: 0,
    nofire: 1,
    sc: 'pool',
    kinds: ['pool', 'pool', 'pool', 'lobby'],
  },
});
TAC_CVW.gas = TAC_RES;
Object.assign(TAC_RK, {
  car: { n: '汽車', fk: 1.1, sr: 0.6 },
  scoot: { n: '機車列', fk: 0.9, sr: 0.5 },
  shopf: { n: '騎樓店面', fk: 1.2, sr: 1 },
  cab: { n: '車頭', fk: 0.9, sr: 2.2 },
  cargo: { n: '貨斗', fk: 1.5, sr: 1 },
  tankr: { n: '槽體', fk: 0.6, sr: 1 },
  verge: { n: '邊坡', fk: 1.2, sr: 0.5 },
  site: { n: '工區', fk: 0.4, sr: 0.6 },
  hole: { n: '人孔', fk: 0.1, sr: 0.5 },
  pipe: { n: '地下管道', fk: 0.1, sr: 1.6 },
  pool: { n: '泳池區', fk: 0.2, sr: 1.2 },
});
Object.assign(TAC_RK, { bay: { n: '空車格', fk: 0.1, sr: 0.3 }, basin: { n: '污水池', fk: 0.1, sr: 1.8 } });
Object.assign(TAC_YFU, {
  bay: 0,
  basin: 0,
  car: 1,
  scoot: 0.7,
  shopf: 1.2,
  cab: 0.9,
  cargo: 1.4,
  tankr: 0.8,
  verge: 0.5,
  site: 0.3,
  hole: 0,
  pipe: 0,
});
// 現場氣體：lelk 濃度換算 LEL 的倍率；tox 受困者中毒速度倍率；util 一般小組就能止漏（關閉開關）；vap 結案前要通風到濃度降下來
const TAC_SCCHEM = {
  gas: {
    n: '天然氣',
    zone: '可燃氣體',
    ppeN: '消防衣＋空氣呼吸器，禁止火源',
    lv: 1,
    fl: 1,
    lelk: 140,
    vap: 1,
    util: 1,
    tox: 0.4,
    plug: '已關閉瓦斯開關與表前總閥，停止外洩。',
  },
  lpg: {
    n: '桶裝瓦斯（液化石油氣）',
    zone: '可燃氣體',
    ppeN: '消防衣＋空氣呼吸器，禁止火源',
    lv: 1,
    fl: 1,
    lelk: 160,
    vap: 1,
    util: 1,
    tox: 0.4,
    plug: '已關閉桶裝瓦斯開關，鋼瓶移到屋外。',
  },
  co: {
    n: '一氧化碳',
    zone: 'CO 危害區',
    ppeN: '空氣呼吸器（C 級無效）',
    lv: 1,
    co: 1,
    vap: 1,
    util: 1,
    tox: 2,
    noC: 1,
    plug: '已關閉熱水器並關斷瓦斯，一氧化碳來源停止。',
  },
  h2s: {
    n: '硫化氫（缺氧）',
    zone: '缺氧・H₂S',
    ppeN: '空氣呼吸器（C 級無效）',
    lv: 1,
    h2s: 1,
    fl: 1,
    lelk: 25,
    util: 1,
    tox: 1.6,
  },
};
// 可燃氣體環境中可以進行的任務（不產生火花、以救人與排除氣源為主）
const TAC_SCOK = {
  snatch: 1,
  zone: 1,
  dike: 1,
  neut: 1,
  search: 1,
  search2: 1,
  plug: 1,
  gas: 1,
  vent: 1,
  npv: 1,
  hydro: 1,
  dctrl: 1,
  exit: 1,
  rit: 1,
  ident: 1,
};
// 版面：場區節點之間的門牆規則（同一輛車的車頭與貨斗相通；人孔只通道路與地下管道）
function tacScAdj(a, b, door, wall, L) {
  if (a.court || b.court) {
    wall(a, b);
    return true;
  } // 天井、露天作業區：四面是牆
  if ((a.kind === 'scoot' && b.walled && b.kind === 'home') || (b.kind === 'scoot' && a.walled && a.kind === 'home')) {
    door(a, b);
    return true;
  } // 巷弄民宅：大門開在騎樓（停機車處）
  if ((a.xp && b.ty === 'hall') || (b.xp && a.ty === 'hall')) {
    door(a, b);
    return true;
  }
  if (a.vid && a.vid === b.vid && a.kind !== 'tankr' && b.kind !== 'tankr') {
    door(a, b);
    L.op.add(Math.min(a.c, b.c) * 1000 + Math.max(a.c, b.c));
    return true;
  }
  if (a.pipe || b.pipe || a.hole || b.hole) {
    const ab = [a, b];
    if (ab.every((n) => n.pipe || n.hole) || (ab.some((n) => n.hole) && ab.some((n) => n.ty === 'hall'))) door(a, b);
    else wall(a, b);
    return true;
  }
  if (a.water || b.water || a.shore || b.shore || a.farbank || b.farbank) {
    door(a, b);
    L.op.add(Math.min(a.c, b.c) * 1000 + Math.max(a.c, b.c));
    return true;
  }
  return false;
}
function tacVehGasLay(T, K, L, add, room, cuts, R) {
  const { lanes } = tacLayKit(L, add, room, cuts);
  const pk = (a) => a[Math.floor(R() * a.length)];
  if (T.yard === 'pit') {
    // 侷限空間：工區旁人孔／路中人孔／化糞池（污水池），下方只能經人孔進出
    const tx = T.txt || '',
      v = (L.var = /化糞池|污水池|清淤/.test(tx)
        ? 'tank'
        : /水溝|路面|馬路|騎士|人孔旁/.test(tx)
          ? 'road'
          : /施工|作業|工人|師傅/.test(tx)
            ? 'site'
            : /人孔|下水道/.test(tx)
              ? pk(['site', 'road'])
              : pk(['site', 'road', 'tank']));
    L.varN = { site: '工區人孔', road: '路中人孔', tank: '污水池' }[v];
    L.GW = 3.6 + K * 0.35;
    L.GH = 3;
    const y1 = 0.6,
      y2 = 1.35;
    lanes(0, L.GW, 0, y1);
    const xs = cuts(0, L.GW, 0.8, 1.2),
      hi = Math.floor((xs.length - 1) / 2);
    for (let i = 0; i < xs.length - 1; i++) {
      const mid = v === 'road' ? (x0, x1) => lanes(x0, x1, y1, y2) : (x0, x1) => room(x0, y1, x1 - x0, y2 - y1, 'site');
      if (i !== hi) {
        mid(xs[i], xs[i + 1]);
        continue;
      }
      const w = xs[i + 1] - xs[i],
        hx = xs[i] + (w - 0.5) / 2;
      if (hx - xs[i] > 0.05) mid(xs[i], hx);
      room(hx, y1, 0.5, y2 - y1, 'hole').hole = 1;
      if (xs[i + 1] - hx - 0.5 > 0.05) mid(hx + 0.5, xs[i + 1]);
    }
    const ps = v === 'tank' ? cuts(0, L.GW, 1.6, 2.3) : cuts(0, L.GW, 0.9, 1.3);
    for (let i = 0; i < ps.length - 1; i++)
      room(ps[i], y2, ps[i + 1] - ps[i], L.GH - y2, v === 'tank' ? 'basin' : 'pipe').pipe = 1;
    return true;
  }
  L.GW = 3.8 + K * 0.4;
  const veh = (x0, y0, parts) => {
    let x = x0;
    const id = rng();
    for (const p of parts) {
      const n = room(x, y0[0], p[1], y0[1] - y0[0], p[0]);
      n.vid = id;
      x += p[1];
    }
    return x;
  };
  if (T.sc === 'truck') {
    // 國道：路肩、外側車道（火燒車）、內側車道（受阻車輛）、可能有第三車道；平面路段外側是邊坡，高架路段兩側懸空
    const n3 = R() < 0.4,
      via = R() < 0.35;
    L.var = (n3 ? '3' : '2') + (via ? 'v' : '');
    L.varN = (n3 ? '三車道' : '雙車道') + (via ? '高架路段' : '平面路段');
    const y1 = 0.5,
      y2 = y1 + 0.8,
      y3 = y2 + 0.8,
      y4 = n3 ? y3 + 0.8 : y3;
    L.GH = y4 + (via ? 0.5 : 0.7);
    lanes(0, L.GW, 0, y1, { shd: 1 });
    const x0 = L.GW * (0.28 + R() * 0.12);
    lanes(0, x0, y1, y2);
    const xe = veh(
      x0,
      [y1, y2],
      [
        ['cab', 0.55],
        ['cargo', 1.5],
      ],
    );
    lanes(xe, L.GW, y1, y2);
    const xc = Math.max(0.2, x0 - 1.2 - R() * 0.3);
    lanes(0, xc, y2, y3);
    room(xc, y2, 0.9, y3 - y2, 'car');
    lanes(xc + 0.9, L.GW, y2, y3);
    if (n3) {
      const xd = Math.min(L.GW - 1.2, xe + 0.4 + R() * 0.8);
      lanes(0, xd, y3, y4);
      room(xd, y3, 0.9, y4 - y3, 'car');
      lanes(xd + 0.9, L.GW, y3, y4);
    }
    if (via) lanes(0, L.GW, y4, L.GH, { shd: 1 });
    else {
      const vs = cuts(0, L.GW, 0.9, 1.4);
      for (let i = 0; i < vs.length - 1; i++) room(vs[i], y4, vs[i + 1] - vs[i], L.GH - y4, 'verge');
    }
    return true;
  }
  const moto = /機車/.test(T.txt || ''),
    v = (L.var =
      T.sc === 'car'
        ? moto
          ? pk(['street', 'alley'])
          : pk(['street', 'street', 'lot', 'alley'])
        : pk(['street', 'ind']));
  L.varN = { street: '市區道路', lot: '平面停車場', alley: '巷弄', ind: '工業區道路' }[v];
  if (v === 'lot') {
    // 平面停車場：兩排直停車格、中間車道，外側出入車道
    L.GH = 3.2;
    const rows = [
      [0, 0.5, 0],
      [0.5, 1.3, 1],
      [1.3, 1.9, 0],
      [1.9, 2.7, 1],
      [2.7, 3.2, 0],
    ];
    for (const [a, b, c] of rows) {
      if (!c) {
        lanes(0, L.GW, a, b);
        continue;
      }
      const xs = cuts(0, L.GW, 0.42, 0.5);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], a, xs[i + 1] - xs[i], b - a, R() < 0.85 ? 'car' : 'bay');
    }
    return true;
  }
  if (v === 'alley') {
    // 巷弄：兩側透天民宅，騎樓停滿機車，單線窄巷
    L.GH = 3;
    const y1 = 1,
      y2 = y1 + 0.5,
      y3 = y2 + 0.55,
      y4 = y3 + 0.45;
    const homes = (ya, yb) => {
      const xs = cuts(0, L.GW, 0.8, 1.1);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], ya, xs[i + 1] - xs[i], yb - ya, 'home').walled = 1;
    };
    homes(0, y1);
    {
      const xs = cuts(0, L.GW, 0.55, 0.85);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], y1, xs[i + 1] - xs[i], y2 - y1, 'scoot');
    }
    lanes(0, L.GW, y2, y3);
    {
      const xs = cuts(0, L.GW, 0.55, 0.85);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], y3, xs[i + 1] - xs[i], y4 - y3, R() < 0.7 ? 'scoot' : 'car');
    }
    homes(y4, L.GH);
    return true;
  }
  // 市區道路／工業區道路：兩側騎樓店面（或鐵皮廠房）、路邊停車、雙向車道
  // 店面與路邊停車之間有騎樓／人行道（可通行、不在車流中）；槽車翻覆時車道加寬，旁邊留一條可通行的車道
  const sw = 0.3,
    gb = T.sc === 'garb' || T.sc === 'busf',
    tk = T.sc === 'tanker' || gb,
    y0 = 0.7,
    y1 = y0 + sw,
    y2 = y1 + 0.62,
    y3 = y2 + (tk ? 1.25 : 0.8),
    y4 = y3 + 0.62,
    y5 = y4 + sw;
  L.GH = y5 + 0.7;
  const walk = (ya, yb) => lanes(0, L.GW, ya, yb, { shd: 1, walk: 1 });
  const shops = (ya, yb) => {
    const xs = cuts(0, L.GW, v === 'ind' ? 1.2 : 0.9, v === 'ind' ? 1.7 : 1.3);
    for (let i = 0; i < xs.length - 1; i++)
      room(xs[i], ya, xs[i + 1] - xs[i], yb - ya, v === 'ind' ? 'shack' : 'shopf').walled = 1;
  };
  const curb = (ya, yb, mk) => {
    const xs = cuts(0, L.GW, 0.55, 0.85);
    for (let i = 0; i < xs.length - 1; i++) room(xs[i], ya, xs[i + 1] - xs[i], yb - ya, mk());
  };
  shops(0, y0);
  walk(y0, y1);
  curb(y1, y2, () => (v === 'ind' ? (R() < 0.5 ? 'car' : 'bay') : moto || R() < 0.35 ? 'scoot' : 'car'));
  if (tk) {
    const x0 = L.GW * (0.3 + R() * 0.15),
      up = R() < 0.5,
      va = up ? y2 : y2 + 0.45,
      vb = up ? y3 - 0.45 : y3;
    lanes(0, L.GW, up ? vb : y2, up ? y3 : va);
    lanes(0, x0, va, vb);
    const xe = veh(
      x0,
      [va, vb],
      [['cab', 0.55], T.sc === 'busf' ? ['busc', 1.15] : gb ? ['garb', 0.85] : ['tankr', 1.6]],
    );
    lanes(xe, L.GW, va, vb);
  } else lanes(0, L.GW, y2, y3);
  curb(y3, y4, () => (v === 'ind' ? (R() < 0.6 ? 'car' : 'bay') : R() < 0.75 ? 'car' : 'scoot'));
  walk(y4, y5);
  shops(y5, L.GH);
  return true;
}
