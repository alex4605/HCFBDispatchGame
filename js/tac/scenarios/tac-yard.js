// 戰術指揮：室外場景（資源回收場、加油站）——場區格局、風向、飛火、油料外洩、場區繪製
// 室外沿用建物的節點模型：堆置區、加油島等是「空間」（room），場內車道是「走廊」（hall）；只有一層、沒有樓梯
'use strict';
const TAC_YFU = {
  tent: 1.6,
  forest: 1.3,
  home: 1.5,
  grass: 0.5,
  reed: 0.65,
  shrub: 1,
  shack: 1.5,
  cars: 1,
  plastic: 2.4,
  paper: 2.2,
  metal: 0.5,
  ewaste: 1.6,
  drum: 1.4,
  cylz: 0.6,
  yoff: 1,
  island: 1.2,
  tank: 1.5,
  mart: 1,
  wash: 0.3,
};
const TAC_WINDN = { n: '北', e: '東', s: '南', w: '西', ne: '東北', nw: '西北', se: '東南', sw: '西南' };
// 風向（風從哪裡吹來）與吹往的單位向量
function tacWind() {
  const ks = Object.keys(TAC_WINDN),
    k = ks[Math.floor(rng() * ks.length)];
  const v = {
    n: [0, 1],
    s: [0, -1],
    e: [-1, 0],
    w: [1, 0],
    ne: [-0.71, 0.71],
    nw: [0.71, 0.71],
    se: [-0.71, -0.71],
    sw: [0.71, -0.71],
  }[k] || [0, 1];
  const spd = Math.round(1 + rng() * 6);
  return { k, d: v, v: spd / 7, ms: spd, nm: TAC_WINDN[k] + '風 ' + spd + ' m/s' };
}
// 順風延燒加快、逆風變慢
function tacWF(B, a, b) {
  const W = B.wind;
  if (!W) return 1;
  const x = B.L.N[a],
    y = B.L.N[b];
  let dx = y.gx + y.gw / 2 - x.gx - x.gw / 2,
    dy = y.gy + y.gh / 2 - x.gy - x.gh / 2;
  const l = Math.hypot(dx, dy) || 1;
  return Math.max(0.3, 1 + (1.3 * W.v * (dx * W.d[0] + dy * W.d[1])) / l);
}
// 場區格局：在 tacLayout 內呼叫，用它的 add／room／cuts 產生節點
function tacYardLay(T, K, L, add, room, cuts, R) {
  if (TAC_SCY[T.yard]) return tacScLay(T, K, L, add, room, cuts, R);
  const lane = (gx, gy, gw, gh) => add({ ty: 'hall', gx, gy, gw, gh, lane: 1 });
  const wall = (n) => {
    n.walled = 1;
    return n;
  };
  if (T.yard === 'waste') {
    // 資源回收場：中央車道兩側一區區堆置區，一角有辦公室
    L.GH = 3;
    L.GW = 3.8 + K * 0.4;
    const y0 = 1.05 + R() * 0.4,
      y1 = y0 + 0.5;
    const hs = cuts(0, L.GW, 0.9, 1.4);
    for (let i = 0; i < hs.length - 1; i++) lane(hs[i], y0, hs[i + 1] - hs[i], y1 - y0);
    L.var = T.wvar || (R() < 0.35 ? 'dump' : 'yard');
    L.varN = { yard: '資源回收場', dump: '廢棄物堆置場' }[L.var];
    if (L.var === 'dump') {
      // 廢棄物堆置場：大面積混合廢棄物堆（塑膠、紙類、廢家電），入口旁一間鐵皮管理室與一台抓斗貨車
      const pool = ['plastic', 'plastic', 'paper', 'ewaste'];
      let off = 0,
        trk = 0;
      for (const [ya, yb] of [
        [0, y0],
        [y1, L.GH],
      ]) {
        const xs = cuts(0, L.GW, 1, 1.6);
        for (let i = 0; i < xs.length - 1; i++) {
          let k = pool[Math.floor(R() * pool.length)];
          if (!off && ya > 0 && i === 0) {
            k = 'yoff';
            off = 1;
          } else if (!trk && ya > 0 && i === xs.length - 2) {
            k = 'cargo';
            trk = 1;
          }
          const n = room(xs[i], ya, xs[i + 1] - xs[i], yb - ya, k);
          if (k === 'yoff') wall(n);
        }
      }
      return;
    }
    const pool = ['plastic', 'plastic', 'paper', 'paper', 'metal', 'ewaste'];
    let drum = 0,
      cyl = 0,
      off = 0;
    for (const [ya, yb] of [
      [0, y0],
      [y1, L.GH],
    ]) {
      const xs = cuts(0, L.GW, 0.75, 1.25);
      for (let i = 0; i < xs.length - 1; i++) {
        let k = pool[Math.floor(R() * pool.length)];
        if (!off && ya === 0 && i === 0) {
          k = 'yoff';
          off = 1;
        } else if (!drum && R() < 0.35) {
          k = 'drum';
          drum = 1;
        } else if (!cyl && R() < 0.3) {
          k = 'cylz';
          cyl = 1;
        }
        const n = room(xs[i], ya, xs[i + 1] - xs[i], yb - ya, k);
        if (k === 'yoff') wall(n);
      }
    }
    if (!drum) {
      const n = L.N.filter((n) => n.ty === 'room' && n.kind !== 'yoff').pop();
      n.kind = 'drum';
    }
  } else if (T.yard === 'wui') {
    // 建物防護：林地邊緣（山火來的方向）→ 雜草灌木的防禦空間 → 民宅聚落 → 道路
    L.GH = 3;
    L.GW = 4 + K * 0.3;
    const yf = 0.85 + R() * 0.2,
      yh = yf + 0.65 + R() * 0.2,
      yr = L.GH - 0.45;
    for (const [ya, yb, kf] of /** @type {Array<[number,number,string]>} */ ([
      [0, yf, 'forest'],
      [yf, yh, 'gs'],
    ])) {
      const xs = cuts(0, L.GW, 0.75, 1.2);
      for (let i = 0; i < xs.length - 1; i++)
        room(xs[i], ya, xs[i + 1] - xs[i], yb - ya, kf === 'forest' ? 'forest' : R() < 0.6 ? 'grass' : 'shrub');
    }
    {
      const xs = cuts(0, L.GW, 0.8, 1.2);
      let sh = 0;
      for (let i = 0; i < xs.length - 1; i++) {
        const k = !sh && R() < 0.3 ? ((sh = 1), 'shack') : R() < 0.15 ? 'cars' : 'home';
        const n = room(xs[i], yh, xs[i + 1] - xs[i], yr - yh, k);
        if (k !== 'cars') wall(n);
      }
    }
    const hs = cuts(0, L.GW, 1, 1.6);
    for (let i = 0; i < hs.length - 1; i++) lane(hs[i], yr, hs[i + 1] - hs[i], L.GH - yr);
  } else if (T.yard === 'grass') {
    // 雜草火：空地（草地、灌木，邊上有鐵皮屋與停放的汽車）或河堤（臨河芒草坡、堤頂道路、另一側草坡）
    L.GH = 3;
    L.GW = 3.8 + K * 0.45;
    if (T.river) {
      const y0 = 1.05 + R() * 0.25,
        y1 = y0 + 0.42;
      for (const [ya, yb, riv] of [
        [0, y0, 1],
        [y1, L.GH, 0],
      ]) {
        const xs = cuts(0, L.GW, 0.7, 1.1);
        for (let i = 0; i < xs.length - 1; i++) {
          const n = room(xs[i], ya, xs[i + 1] - xs[i], yb - ya, riv || R() < 0.5 ? 'reed' : 'grass');
          n.riv = riv;
        }
      }
      const hs = cuts(0, L.GW, 1, 1.6);
      for (let i = 0; i < hs.length - 1; i++) {
        const n = lane(hs[i], y0, hs[i + 1] - hs[i], y1 - y0);
        n.levee = 1;
      }
    } else {
      const ys = cuts(0, L.GH, 0.8, 1.1);
      let sh = 0,
        car = 0;
      for (let j = 0; j < ys.length - 1; j++) {
        const xs = cuts(0, L.GW, 0.75, 1.15);
        for (let i = 0; i < xs.length - 1; i++) {
          let k = R() < 0.75 ? (T.camp && R() < 0.5 ? 'tent' : 'grass') : 'shrub';
          if (!sh && j === ys.length - 2 && i === xs.length - 2) {
            k = 'shack';
            sh = 1;
          } else if (!car && j === ys.length - 2 && i === 0) {
            k = 'cars';
            car = 1;
          }
          const n = room(xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j], k);
          if (k === 'shack') wall(n);
        }
      }
    }
  } else {
    // 加油站：後排便利商店與地下油槽區，中段遮雨棚下一排加油島，前段車道臨街
    const svc = (L.var = T.gvar || (R() < 0.3 ? 'svc' : 'city')) === 'svc';
    L.varN = svc ? '國道服務區加油站' : '市區加油站';
    // 服務區：場地較寬，後排有小客車停車場，前段多一座大型車（柴油）加油島
    L.GH = 3;
    L.GW = (svc ? 4.6 : 3.6) + K * 0.35;
    const yb = 0.95 + R() * 0.2,
      yi0 = yb + 0.4,
      yi1 = yi0 + 0.75;
    const mw = 1.3 + R() * 0.4;
    wall(room(0, 0, mw, yb, 'mart'));
    const tw = 0.9 + R() * 0.3;
    room(mw, 0, tw, yb, 'tank');
    if (L.GW - mw - tw > 0.6) room(mw + tw, 0, L.GW - mw - tw, yb, svc ? 'cars' : 'wash');
    lane(0, yb, L.GW, yi0 - yb);
    const ni = 2 + Math.floor(R() * 2) + (svc ? 1 : 0),
      iws = [...Array(ni)].map((_, i) => (svc && i === ni - 1 ? 0.85 : 0.5)),
      gap = (L.GW - iws.reduce((a, b) => a + b, 0)) / (ni + 1);
    let x = 0;
    for (let i = 0; i < ni; i++) {
      const iw = iws[i];
      lane(x, yi0, gap, yi1 - yi0);
      x += gap;
      const n = room(x, yi0, iw, yi1 - yi0, 'island');
      n.isl = 1;
      if (iw > 0.6) n.big = 1;
      x += iw;
    }
    lane(x, yi0, L.GW - x, yi1 - yi0);
    const hs = cuts(0, L.GW, 1, 1.6);
    for (let i = 0; i < hs.length - 1; i++) lane(hs[i], yi1, hs[i + 1] - hs[i], L.GH - yi1);
    L.canopy = [0, yi0 - 0.15, L.GW, yi1 - yi0 + 0.3];
  }
}
// 場區初始化（tacInit 內）：燃料量、露天開口、風向、化學品與洩漏
function tacYardInit(inc, B, T) {
  B.out = 1;
  B.wind = T.wui && inc.wf ? Object.assign({}, inc.wf.wind) : tacWind();
  if (T.wild) {
    B.wild = 1;
    if (B.wind.v < 0.35) {
      B.wind.v = 0.45;
      B.wind.ms = 3;
      B.wind.nm = B.wind.nm.replace(/\d+ m/, '3 m');
    }
  }
  for (const x of B.cells) {
    const n = B.L.N[x.c];
    if (n.ty === 'hall') {
      x.fu = 0;
      x.v = 1;
      continue;
    }
    x.fu = TAC_YFU[n.kind] || 1;
    if (!n.walled) x.v = 1;
    if (n.kind === 'ewaste') x.li = 1;
    if (n.kind === 'plastic' || n.kind === 'paper') x.deep = 1;
    // 草地：燃料少、燒得快，不需搜索
    if (T.wild) {
      if (n.kind === 'grass' || n.kind === 'reed' || n.kind === 'shrub') x.gr = 1;
      if (n.kind !== 'home') {
        x.srch = 1;
        x.sl = 2;
      }
    }
  }
  if (T.wild) return;
  // 資源回收場、加油站的露天堆置區一眼就看得到，不需逐區搜索（有牆的辦公室、便利商店照常搜索）
  if (T.yard === 'waste' || T.yard === 'gas')
    for (const x of B.cells) {
      const n = B.L.N[x.c];
      if (n.ty === 'room' && !n.walled) {
        x.srch = 1;
        x.sl = 2;
      }
    }
  const t = tacTxt(inc);
  if (T.yard === 'waste') {
    // 化學桶區：約一半機率有廢液外洩；鋼瓶區有瓦斯鋼瓶
    const d = B.L.N.find((n) => n.kind === 'drum');
    if (d && rng() < 0.55) {
      B.chem = TAC_WASTE[Math.floor(rng() * TAC_WASTE.length)];
      B.leak = { f: 0, c: d.c, on: 1 };
    }
    const cy = B.L.N.find((n) => n.kind === 'cylz');
    if (cy || /鋼瓶/.test(t)) {
      B.gas = (cy || B.L.N.find((n) => n.kind === 'plastic') || d).c;
      B.gasF = 0;
    }
    // 悶燒好幾個小時：數區深層悶燒
    if (/悶燒/.test(t))
      for (const x of B.cells)
        if (x.deep && rng() < 0.5) {
          x.h = Math.max(x.h, 0.2);
          x.s = 0.6;
        }
  } else if (T.yard === 'gas') {
    const isl = B.L.N.filter((n) => n.isl),
      tk = B.L.N.find((n) => n.kind === 'tank');
    B.chem = TAC_FUEL;
    for (const x of B.cells) if (B.L.N[x.c].isl || B.L.N[x.c].kind === 'tank') x.fuel = 1;
    // 依報案：已按緊急遮斷（不再外洩）、加油島車輛起火（外洩中）、油罐車卸油起火（油槽區外洩）
    if (/卸油/.test(t) && tk) B.leak = { f: 0, c: tk.c, on: 1 };
    else if (!/遮斷/.test(t) && isl.length) B.leak = { f: 0, c: B.oc, on: 1 };
    B.chemK = 1;
  }
}
// 每幀：飛火（順風跳過車道）、油池沿車道擴大
function tacYardStep(inc, B, dt) {
  if (!B.out) return;
  B.ymT = (B.ymT || 0) - dt;
  if (B.ymT > 0) return;
  B.ymT = 1;
  const W = B.wind;
  for (const x of B.cells) {
    if (x.h < 0.6 || x.ty !== 'room') continue;
    const a = B.L.N[x.c];
    for (const y of B.cells) {
      if (y === x || y.ty !== 'room' || y.fu <= 0 || y.h > 0.05) continue;
      const d = tacGd(B, x.c, y.c);
      if (d > 1.8) continue;
      const b = B.L.N[y.c];
      let dx = b.gx + b.gw / 2 - a.gx - a.gw / 2,
        dy = b.gy + b.gh / 2 - a.gy - a.gh / 2;
      const l = Math.hypot(dx, dy) || 1;
      const al = (dx * W.d[0] + dy * W.d[1]) / l;
      if (al < 0.3) continue;
      if (rng() < 0.004 * (x.h - 0.5) * W.v * al * (TAC_RK[b.kind] || { fk: 1 }).fk * 8 * (b.walled ? 0.04 : 1)) {
        y.h = 0.12;
        radio(inc, '安全官', '飛火順' + W.nm.slice(0, W.nm.indexOf('風') + 1) + '引燃' + tacNm(B, 0, y.c) + '！');
        tacEvt(inc, B, 'warn', '飛火引燃' + tacNm(B, 0, y.c));
      }
    }
  }
  // 油料外洩：油池擴散到相鄰車道，可被引燃
  if (B.leak && B.leak.on && B.chem && B.chem.fuel)
    for (const cc of B.L.N[B.leak.c].nb) {
      const y = tacCel(B, 0, cc);
      if (B.L.N[cc].ty === 'hall' && y.fu < 0.4) {
        y.fu = 0.4;
        y.fuel = 1;
        y.pool = 1;
      }
    }
}
// 場區空間名稱：塑膠堆 A、加油島 2、場內車道
function tacYardNm(B, c) {
  const n = B.L.N[c];
  if (n.carNo !== undefined) return n.carNo ? '第 ' + n.carNo + ' 節車廂' + (n.drl ? '（出軌）' : '') : '機車頭';
  if (n.qn) return n.qn;
  if ((n.ty === 'hall' || (n.kind === 'verge' && B.traf && B.traf.rd && B.traf.rd.shd)) && tacRsOn(B))
    return tacRsLaneN(B, n) + (tacCel(B, 0, c).pool ? '（油池）' : '');
  if (n.ty === 'hall')
    return tacCel(B, 0, c).pool ? '車道（油池）' : n.levee ? '堤頂道路' : n.walk ? '騎樓人行道' : '場內車道';
  const rs = tacRsOn(B);
  if (rs && n.kind === 'slope' && !n.vid) return '邊坡';
  if (n.kind === 'grass' && B.T && B.T.yard === 'ramp') return '草坪';
  const same = B.L.N.filter((m) => m.ty === 'room' && m.kind === n.kind && (!rs || n.kind !== 'slope' || m.vid));
  return (
    TAC_RK[n.kind].n +
    (same.length > 1
      ? ' ' + (n.kind === 'island' ? same.indexOf(n) + 1 : String.fromCharCode(65 + same.indexOf(n)))
      : '')
  );
}
/** 格子窄時縮短前面的名稱，保留最後的編號（儲…F） @param {CanvasRenderingContext2D} g @param {string} s @param {number} w */
function tacYardFit(g, s, w) {
  if (g.measureText(s).width <= w) return s;
  const i = s.lastIndexOf(' ');
  if (i < 0) return tacHistFit(g, s, w);
  const no = s.slice(i + 1),
    rest = w - g.measureText(no).width;
  return rest < g.measureText('字…').width ? no : tacHistFit(g, s.slice(0, i), rest) + no;
}
