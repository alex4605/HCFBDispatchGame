// 戰術指揮：車輛與氣體場景——車輛火災（汽機車、國道火燒車）、油罐／化槽車翻覆、瓦斯外洩、一氧化碳中毒、
// 侷限空間（下水道硫化氫、侷限空間救援）、游泳池氯氣外洩。沿用建物／場區節點模型、化學品濃度與氣體偵測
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
  const lane = (gx, gy, gw, gh, o) => add(Object.assign({ ty: 'hall', gx, gy, gw, gh, lane: 1 }, o || {}));
  const lanes = (x0, x1, y0, y1, o) => {
    if (x1 - x0 < 0.05) return;
    const hs = cuts(x0, x1, 1, 1.6);
    for (let i = 0; i < hs.length - 1; i++) lane(hs[i], y0, hs[i + 1] - hs[i], y1 - y0, o);
  };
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
    tk = T.sc === 'tanker',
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
      [
        ['cab', 0.55],
        ['tankr', 1.6],
      ],
    );
    lanes(xe, L.GW, va, vb);
  } else lanes(0, L.GW, y2, y3);
  curb(y3, y4, () => (v === 'ind' ? (R() < 0.6 ? 'car' : 'bay') : R() < 0.75 ? 'car' : 'scoot'));
  walk(y4, y5);
  shops(y5, L.GH);
  return true;
}
// 初始化（sc1 專屬案類）：起火點、氣源、受困者、周邊道路
function tacVehGasInit(inc, B, T, put, seed) {
  const sc = T.sc,
    t = tacTxt(inc),
    R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  const road = () => {
    // 周邊：車道兩端是道路；另兩側是騎樓店面（市區）或護欄、邊坡（國道）；坑道則只有道路那一側
    const hw = sc === 'truck',
      sd = {};
    if (sc === 'pit') {
      const ln = N.filter((n) => n.lane),
        cy = ln.reduce((a, n) => a + n.gy + n.gh / 2, 0) / ln.length,
        ls = cy < B.L.GH / 2 ? 'n' : 's';
      for (const s of TAC_SIDES)
        sd[s] =
          s === ls
            ? { road: 2, big: true, nm: B.sd[ls] && B.sd[ls].road ? B.sd[ls].nm : '道路' }
            : { road: 0, big: false, nm: '工區圍籬' };
    } else
      for (const s of TAC_SIDES)
        sd[s] =
          s === 'e' || s === 'w'
            ? { road: hw ? 4 : 2, big: true, nm: hw ? '國道車道' : B.sd[s] && B.sd[s].road ? B.sd[s].nm : '道路' }
            : hw
              ? { road: 0, big: false, nm: '護欄外' }
              : { road: 0, big: false, nm: '騎樓店面' };
    B.sd = sd;
    B.exp = {};
    B.sp = null;
    B.ents = TAC_SIDES.filter((s) => sd[s].road && B.L.ent[s] !== undefined).map((s) => ({
      side: s,
      c: B.L.ent[s],
      lock: 0,
    }));
    if (!sd[B.arr] || !sd[B.arr].road) B.arr = B.ents[0].side;
    // 變化：高架路段兩側懸空；停車場、巷弄、工業區的兩側；巷弄只有巷口能進大型車
    const V = B.L.var;
    if (hw && /v/.test(V || '')) for (const s of ['n', 's']) sd[s].nm = '高架護欄外';
    if (!hw && sc !== 'pit' && V && V !== 'street')
      for (const s of ['n', 's']) sd[s].nm = { lot: '停車場邊界', alley: '民宅', ind: '廠區' }[V];
    if (V === 'alley') {
      const o = { e: 'w', w: 'e' }[B.arr] || 'w';
      sd[o] = { road: 1, big: false, nm: '巷弄' };
      sd[B.arr] = { road: 2, big: true, nm: '巷口道路' };
    }
    if (hw) B.hyd = null;
    else if (B.hyd && !sd[B.hyd.side].road) B.hyd.side = B.arr;
  };
  if (sc === 'car' || sc === 'truck' || sc === 'tanker') {
    road();
    let o;
    if (sc === 'car') {
      const cs = rooms.filter((n) => n.kind === 'car' || n.kind === 'scoot');
      o = pk(
        /機車/.test(t)
          ? cs
              .filter((n) => n.kind === 'scoot')
              .concat(cs)
              .slice(0, 9)
          : cs,
      );
      const x = cel(0, o.c);
      x.h = 0.4 + R() * 0.2;
      x.s = 0.6;
      if (/電動/.test(t)) x.li = 1;
      // 店面鐵捲門關著：火要燒穿才會進店
      for (const n of rooms)
        if (n.kind === 'shopf' || n.kind === 'home' || n.kind === 'shack')
          for (const m of n.nb) B.cd.add(tacDK(B, 0, n.c, m));
      B.sc.brief =
        '汽機車火警：' +
        tacNm(B, 0, o.c) +
        '起火，' +
        ({
          lot: '停車格裡的車一輛挨著一輛，火會沿車列延燒，車道要留給消防車進出。',
          alley: '巷子窄、只有巷口能停大型車，騎樓停滿機車，火會沿機車列燒進兩側民宅。',
        }[B.L.var] || '兩側騎樓店面與路邊停放車輛有延燒風險；路邊停車是一格格分開的，火會沿車列延燒。');
    } else if (sc === 'truck') {
      const cab = rooms.find((n) => n.kind === 'cab'),
        cg = rooms.find((n) => n.kind === 'cargo');
      o = /車頭/.test(t) || R() < 0.5 ? cab : cg;
      const x = cel(0, o.c);
      x.h = 0.5 + R() * 0.15;
      x.s = 0.7;
      cel(0, cg.c).deep = 1;
      B.traf = { up: R() < 0.5 ? B.arr : { e: 'w', w: 'e' }[B.arr] || 'w' };
      B.sc.cargo = /紙箱/.test(t) ? '紙箱' : pk(['紙箱', '塑膠原料', '輪胎']);
      if (B.sc.cargo !== '紙箱') cel(0, cg.c).fk = 1.4;
      B.sc.brief =
        '國道火燒車：聯結車' +
        (o === cab ? '車頭' : '貨斗') +
        '起火（載運' +
        B.sc.cargo +
        '），內側車道有受阻車輛；國道沒有消防栓，用水靠車上水箱與水庫車。貨物深層悶燒，要殘火處理翻開。';
    } else {
      const cab = rooms.find((n) => n.kind === 'cab'),
        tk = rooms.find((n) => n.kind === 'tankr');
      o = tk;
      const chem = /化學|白煙|菱形|溶劑|刺鼻/.test(t),
        lpg = !chem && (/液化|LPG|瓦斯槽/.test(t) || R() < 0.35);
      if (lpg) {
        B.chem = {
          n: '液化石油氣（LPG）',
          zone: '可燃氣體',
          ppeN: '消防衣＋空氣呼吸器，禁止火源',
          lv: 1,
          fl: 1,
          lelk: 160,
          util: 1,
          plug: '已關閉槽車緊急遮斷閥，LPG 停止外洩。',
        };
        B.chemK = 1;
        const fire = R() < 0.5;
        if (fire) {
          const x = cel(0, tk.c);
          x.h = 0.5;
          x.s = 0.5;
        }
        B.bv = { c: tk.c, f: 0, p: fire ? 0.15 : 0.05, k: 1, n: 'LPG 槽體', r: 2.6, big: 1 };
      } else if (chem) {
        B.chem = Object.assign({}, pk(TAC_CHEM.filter((c) => !c.h2s && tacCP(c).ph !== 's')));
        B.chemK = 0;
      } else {
        B.chem = Object.assign({}, TAC_FUEL);
        B.chemK = 1;
        cel(0, tk.c).fuel = 1;
      }
      B.leak = { f: 0, c: tk.c, on: 1 };
      if (!chem && !lpg && R() < 0.3) {
        const x = cel(0, tk.c);
        x.h = 0.45;
        x.s = 0.6;
      }
      put(0, cab.c, 1, 0.75 + R() * 0.15, 1);
      seed(40);
      B.sc.brief = lpg
        ? 'LPG 槽車翻覆：液化石油氣自閥件外洩' +
          (B.bv.p > 0.2 ? '並已起火，火焰燒烤槽體' : '') +
          '，駕駛受困車頭。槽體受熱會升壓、安全閥起跳，冷卻不足會發生 BLEVE（火球）：至少兩線以上大量射水冷卻槽體，壓力過高就全員撤離。'
        : chem
          ? '化槽車翻覆：槽體破損洩漏不明化學品，駕駛受困車頭。先劃設危害區、化物辨識，著適當防護再救人止漏。'
          : '油罐車翻覆：汽油外洩形成油池，駕駛受困車頭。油池遇火源會引燃：以泡沫覆蓋（泡沫車、CAFS 車對油池防護射水），再關閉緊急遮斷止漏。';
    }
    B.of = 0;
    B.oc = o.c;
    return true;
  }
  if (sc === 'gas') {
    const ks = rooms.filter((n) => n.u !== undefined && n.kind === 'kitchen'),
      o = ks.length ? pk(ks) : pk(rooms),
      f = B.of;
    B.oc = o.c;
    const lpg = /桶裝/.test(t);
    B.chem = Object.assign({}, TAC_SCCHEM[lpg ? 'lpg' : 'gas']);
    B.chemK = 1;
    B.leak = { f, c: o.c, on: 1 };
    // 外洩戶沒人在、戶門上鎖關著
    const en = o.u !== undefined ? N.find((n) => n.u === o.u && n.uent) : o;
    if (en)
      for (const m of en.nb)
        if (N[m].ty !== 'room') {
          B.lk.add(tacDK(B, f, en.c, m));
          B.cd.add(tacDK(B, f, en.c, m));
        }
    // 同層與上一層還沒撤離的住戶
    const oth = rooms.filter((n) => n.u !== o.u && n.kind !== 'bath');
    for (let i = 0, n = tacRint(0, 2); i < n && oth.length; i++) {
      const ff = Math.min(B.F - 1, f + tacRint(0, 1));
      put(ff, pk(oth).c, 1, 0.9, 0);
    }
    seed(150);
    B.sc.brief =
      '瓦斯外洩：' +
      tacNm(B, f, o.c) +
      '（' +
      B.chem.n +
      '）外洩，該戶無人、戶門上鎖。可燃氣體濃度達爆炸範圍時，任何火花都可能引發氣爆：禁止破壞器材與開關電器，改用門控進入，先關斷氣源、開窗通風，並疏散住戶。';
    return true;
  }
  if (sc === 'co') {
    const f = B.of,
      bt = rooms.filter((n) => tacK(B, f, n.c) === 'bath'),
      o = bt.length ? pk(bt) : rooms.find((n) => tacK(B, f, n.c) === 'kitchen') || pk(rooms);
    B.oc = o.c;
    B.chem = Object.assign({}, TAC_SCCHEM.co);
    B.chemK = 1;
    B.leak = { f, c: o.c, on: 1 };
    const bd = [];
    for (let ff = f; ff < Math.min(B.F, f + 2); ff++)
      for (const n of rooms) if (/bed|living/.test(tacK(B, ff, n.c))) bd.push([ff, n.c]);
    for (let i = 0, n = tacRint(2, 3); i < n && bd.length; i++) {
      const p = bd.splice(Math.floor(R() * bd.length), 1)[0];
      put(p[0], p[1], 1, 0.8 + R() * 0.12, 0);
    }
    seed(180);
    B.sc.brief =
      '一氧化碳中毒：' +
      tacNm(B, f, o.c) +
      '熱水器燃燒不完全，屋內一氧化碳濃度高，有人意識不清。全程著空氣呼吸器（C 級濾毒罐擋不住 CO），搜救、關閉熱水器、開窗通風。';
    return true;
  }
  if (sc === 'pit') {
    road();
    const hole = rooms.find((n) => n.hole),
      pipes = rooms.filter((n) => n.pipe).sort((a, b) => tacGd(B, hole.c, b.c) - tacGd(B, hole.c, a.c));
    B.oc = hole.c;
    B.of = 0;
    B.chem = Object.assign({}, TAC_SCCHEM.h2s);
    B.chemK = 1;
    B.leak = { f: 0, c: pipes[0].c, on: 1, np: 1 };
    for (const n of pipes.concat([hole])) {
      const x = cel(0, n.c);
      x.v = 0;
      x.fu = 0;
    }
    const two = /兩個|第二個/.test(t) || R() < 0.3,
      pitN = two ? 2 : 1;
    put(0, pipes[0].c, 1, 0.75, 1);
    if (two) put(0, (pipes[1] || pipes[0]).c, 1, 0.8, 1);
    seed(200, 1);
    for (const x of B.cells) {
      const n = N[x.c];
      if (!n.pipe && !n.hole) x.cz = 0;
    }
    B.sc.brief =
      (inc.k === 'sewer' ? '下水道硫化氫' : '侷限空間救援') +
      '：人孔下方管道有 ' +
      pitN +
      ' 名作業人員倒地，管道內缺氧並有硫化氫。依侷限空間程序：先對人孔氣體偵測、往人孔送風（正壓排煙），再由救助組著空氣呼吸器進入救援；不可貿然下去救人。';
    return true;
  }
  if (sc === 'pool') {
    const sm = rooms.filter((n) => n.small),
      o = sm.length ? pk(sm) : rooms[rooms.length - 1];
    B.oc = o.c;
    B.of = 0;
    for (let f = 0; f < B.F; f++) {
      const x = cel(f, o.c);
      x.k = 'mech';
      x.fk = TAC_RK.mech.fk;
    }
    B.chem = Object.assign(
      {},
      TAC_CHEM.find((c) => c.n === '氯氣'),
      { tox: 1.3, vap: 1 },
    );
    B.chemK = 0;
    B.leak = { f: 0, c: o.c, on: 1 };
    for (const m of o.nb) B.cd.add(tacDK(B, 0, o.c, m)); // 機房門關著：氯氣從門縫慢慢漏到泳池區
    const pr = rooms.filter((n) => n !== o && tacK(B, 0, n.c) === 'pool');
    for (let i = 0, n = tacRint(4, 7); i < n; i++) put(0, pk(pr.length ? pr : rooms).c, 1, 0.75 + R() * 0.2, 0);
    seed(120);
    B.sc.brief =
      '游泳池氯氣外洩：' +
      tacNm(B, 0, o.c) +
      '加氯設備洩漏，泳池區多人咳嗽、倒地。先化物辨識、劃設熱區（氯氣需 A 級），開窗通風降低濃度；救人的小組要著足夠的防護，受污染人員須除污。';
    return true;
  }
  return false;
}
