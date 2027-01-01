// 戰術指揮：軌道、崩塌、高空與大量傷病患場景——鐵路事故、捷運／輕軌事故、路面坍陷、邊坡崩塌、高空受困、幼童受困陽台外、
// 航空器事故、客機迫降、變電箱起火、人潮推擠、大量傷病患。沿用 tac-indus.js 的車輛穩固／破壞救援與大量傷病患加派救護車
// 接續檔：tac-major-init.js（開場的人員與狀態）
'use strict';
Object.assign(TACK, {
  train: { f: [1, 1], lay: 'yard', yard: 'rail', k: [3, 4], b: 0, out: 1, nofire: 1, sc: 'rail' },
  transit: { f: [1, 1], lay: 'yard', yard: 'rail', k: [3, 4], b: 0, out: 1, nofire: 1, sc: 'rail', mrt: 1 },
  // 列車出軌：分區指揮（tac-sec.js），每個分區是 4～5 節車廂的一段
  derail: {
    f: [1, 1],
    lay: 'yard',
    yard: 'rail',
    k: [3, 4],
    b: 0,
    out: 1,
    nofire: 1,
    sc: 'rail',
    rvar: 'derail',
    secs: 'rail',
  },
  sinkhole: { f: [1, 1], lay: 'yard', yard: 'sink', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'sink' },
  slide: { f: [1, 1], lay: 'yard', yard: 'sink', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'sink', slide: 1 },
  height: { f: [6, 11], lay: 'corridor', k: [3, 3], b: 0, nofire: 1, sc: 'ledge' },
  balcony: { f: [4, 9], lay: 'corridor', k: [3, 3], b: 0, unit: 1, nofire: 1, sc: 'ledge', kid: 1 },
  aircraft: { f: [1, 1], lay: 'yard', yard: 'apron', k: [3, 3], b: 0, out: 1, sc: 'air' },
  airlanding: { f: [1, 1], lay: 'yard', yard: 'apron', k: [3, 4], b: 0, out: 1, sc: 'air', big: 1, secs: 'air' },
  elec: { f: [1, 1], lay: 'yard', yard: 'road', k: [2, 3], b: 0, out: 1, vic: [0, 0], sc: 'elec' },
  crowd: { f: [1, 1], lay: 'yard', yard: 'plaza', k: [3, 4], b: 0, out: 1, nofire: 1, sc: 'crowd' },
  mci: { f: [1, 1], lay: 'yard', yard: 'plaza', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'crowd', mci: 1 },
});
Object.assign(TAC_CVW, { balcony: TAC_RES });
Object.assign(TAC_SCY, { rail: 1, sink: 1, apron: 1, plaza: 1 });
Object.assign(TAC_RK, {
  rcar: { n: '車廂', fk: 1, sr: 1.2 },
  loco: { n: '車頭', fk: 0.8, sr: 0.8 },
  sink: { n: '坍陷坑', fk: 0, sr: 1.4 },
  edge: { n: '坍陷邊緣', fk: 0, sr: 0.6 },
  slope: { n: '崩塌土石', fk: 0.2, sr: 1.5 },
  nose: { n: '駕駛艙', fk: 1, sr: 0.8 },
  fuse: { n: '客艙', fk: 1.2, sr: 1.3 },
  wing: { n: '機翼油箱', fk: 1.6, sr: 0.4 },
  tail: { n: '機尾', fk: 1, sr: 0.6 },
  crowd: { n: '人群', fk: 0, sr: 1 },
  stage: { n: '舞台', fk: 0.8, sr: 0.8 },
  venue: { n: '活動區', fk: 0, sr: 0.8 },
  ebox: { n: '變電箱', fk: 0.6, sr: 0.3 },
});
Object.assign(TAC_RK, { gate: { n: '出口閘門', fk: 0, sr: 0.8 } });
Object.assign(TAC_YFU, {
  gate: 0,
  rcar: 1,
  loco: 0.8,
  sink: 0,
  edge: 0,
  slope: 0.2,
  nose: 1,
  fuse: 1.2,
  wing: 1.5,
  tail: 1,
  crowd: 0,
  stage: 0.8,
  venue: 0,
  ebox: 0.6,
});
Object.assign(TAC_TASK, { cush: '救生氣墊', rope: '繩索救援', extg: '滅火器', clear: '人潮疏導' });
// ===== 版面 =====
function tacMajorLay(T, K, L, add, room, cuts, R) {
  const { lanes, row } = tacLayKit(L, add, room, cuts, /home|shopf|lobby|fuse|nose|tail/);
  // 一列裡依序放置指定寬度的節點，其餘補成車道
  const seq = (y0, y1, x0, parts, o) => {
    let x = x0;
    lanes(0, x0, y0, y1, o);
    const id = rng();
    for (const p of parts) {
      const n = room(x, y0, p[1], y1 - y0, p[0]);
      n.vid = id;
      if (/fuse|nose|tail/.test(p[0])) n.walled = 1;
      x += p[1];
    }
    lanes(x, L.GW, y0, y1, o);
    return x;
  };
  if (T.yard === 'rail' && T.secCars) {
    // 分區指揮的出軌路段：上方邊坡、主線（未出軌車廂）、旁線（出軌偏離的車廂）、路基便道、邊坡
    const [a, b] = T.secCars,
      n = b - a + 1,
      lead = a === 1,
      dr = T.secDr || [],
      cw = 1.15,
      x0 = 0.3;
    const y1 = 0.55,
      y2 = y1 + 0.7,
      y3 = y2 + 0.7,
      y4 = y3 + 0.55;
    L.GH = y4 + 0.55;
    L.GW = x0 * 2 + (lead ? 0.8 : 0) + cw * n;
    L.var = 'derail';
    L.varN = '出軌路段（第 ' + a + '～' + b + ' 節）';
    row(0, y1, () => 'verge', 0.9, 1.4);
    const id = R();
    let x = x0;
    lanes(0, x0, y1, y2, { trk: 1 });
    lanes(0, x0, y2, y3, { trk: 1 });
    if (lead) {
      const m = room(x, y1, 0.8, y2 - y1, 'loco');
      m.vid = id;
      m.carNo = 0;
      lanes(x, x + 0.8, y2, y3, { trk: 1 });
      x += 0.8;
    }
    for (let j = 0; j < n; j++) {
      const d = !!dr[j],
        m = room(x, d ? y2 : y1, cw, y2 - y1, 'rcar');
      m.vid = id;
      m.carNo = a + j;
      if (d) m.drl = 1;
      lanes(x, x + cw, d ? y1 : y2, d ? y2 : y3, { trk: 1 });
      x += cw;
    }
    lanes(x, L.GW, y1, y2, { trk: 1 });
    lanes(x, L.GW, y2, y3, { trk: 1 });
    lanes(0, L.GW, y3, y4);
    row(y4, L.GH, () => 'verge', 0.9, 1.4);
    return true;
  }
  if (T.yard === 'rail') {
    // 鐵道：上方邊坡（捷運為車站）、列車軌道、另一股軌道、平交道道路（捷運為月台）、邊坡或車站
    L.GW = 4.6 + K * 0.4;
    const mrt = T.mrt;
    L.var = mrt ? 'mrt' : T.rvar || (R() < 0.5 ? 'cross' : 'derail');
    L.varN = T.lrt
      ? '輕軌平面路口'
      : T.tra && mrt
        ? '國鐵車站月台'
        : { mrt: '車站月台', cross: '市區平交道', derail: '郊區出軌路段', line: '郊區軌道' }[L.var];
    const y1 = 0.55,
      y2 = y1 + 0.7,
      y3 = y2 + 0.7,
      y4 = y3 + (mrt ? 0.65 : 0.6);
    L.GH = y4 + 0.55;
    const lrt = T.lrt,
      side = () => (mrt ? 'lobby' : lrt ? 'shopf' : 'verge'); // 輕軌行駛在市區街道：兩側是騎樓店面，列車沒有機車頭
    row(0, y1, side, 0.9, 1.4);
    const nc = mrt ? 2 : lrt ? 2 : 3,
      x0 = 0.3 + R() * 0.4;
    seq(
      y1,
      y2,
      x0,
      (lrt ? [] : [['loco', 0.8]]).concat(
        Array(nc)
          .fill(0)
          .map(() => ['rcar', 1.15]),
      ),
      { trk: 1 },
    );
    if (L.var === 'derail') {
      const xd = x0 + 0.8 + 1.15 * (nc - 1) - 0.3;
      seq(y2, y3, Math.max(0.2, xd), [['rcar', 1.15]], { trk: 1 });
      for (const n of L.N) if (n.kind === 'rcar' && Math.abs(n.gy - y2) < 0.01) n.drl = 1;
    } else lanes(0, L.GW, y2, y3, { trk: 1 });
    if (mrt) lanes(0, L.GW, y3, y4, { plat: 1 });
    else if (L.var === 'cross') {
      const xc = x0 + 0.8 + R() * 1.2;
      seq(y3, y4, xc, [['car', 0.9]]);
    } else lanes(0, L.GW, y3, y4);
    row(y4, L.GH, side, 0.9, 1.4);
    return true;
  }
  if (T.yard === 'sink') {
    // 路面坍陷：道路中段塌出坑洞（車輛掉落），四周是坍陷邊緣；邊坡崩塌：土石沖上道路與邊坡旁的民宅
    L.GW = 4 + K * 0.4;
    const y1 = 0.7,
      y2 = y1 + 0.6,
      y3 = y2 + 0.8,
      y4 = y3 + 0.6;
    L.GH = y4 + 0.7;
    L.var = T.slide ? 'slide' : 'sink';
    L.varN = T.street ? '市區主要道路' : T.slide ? '山區道路' : '市區道路';
    if (T.slide) {
      row(0, y1, (i) => (i === 1 ? 'home' : 'slope'), 0.8, 1.2);
      lanes(0, L.GW, y1, y2);
      const xs = 0.6 + R() * 0.8;
      seq(y2, y3, xs, [
        ['slope', 1],
        ['slope', 1.1],
      ]);
      lanes(0, L.GW, y3, y4);
      row(y4, L.GH, () => 'verge', 0.9, 1.4);
    } else {
      row(0, y1, () => 'shopf', 0.9, 1.3);
      lanes(0, L.GW, y1, y2);
      const xs = 0.8 + R() * 0.8;
      seq(y2, y3, xs, [
        ['edge', 0.5],
        ['sink', 0.8],
        ['edge', 0.5],
      ]);
      lanes(0, L.GW, y3, y4);
      row(y4, L.GH, () => 'shopf', 0.9, 1.3);
    }
    return true;
  }
  if (T.yard === 'apron') {
    // 機場：滑行道、機翼、機身（駕駛艙、客艙、機尾）、機翼、滑行道、旅客集合的草坪
    // 客機機身 4.6 格（一格約 6.5 公尺）、小飛機 2.1 格（一格約 4.5 公尺），和消防車同一個比例
    const big = T.big,
      wh = big ? 1.1 : 0.7,
      y1 = 0.5,
      y2 = y1 + wh,
      y3 = y2 + 0.7,
      y4 = y3 + wh,
      y5 = y4 + 0.5;
    L.GW = big ? 5.4 + K * 0.1 : 4.8 + K * 0.1;
    L.GH = y5 + 0.5;
    L.var = big ? 'jet' : 'small';
    L.varN = big ? '客機' : '小型航空器';
    const nf = big ? 3 : 1,
      x0 = big ? 0.4 + R() * 0.4 : 1 + R() * 0.6,
      wx = x0 + (big ? 1.7 : 0.55);
    const ov = big && R() < 0.45;
    if (ov) {
      L.var = 'over';
      L.varN = '客機衝出跑道';
    }
    lanes(0, L.GW, 0, y1);
    seq(y1, y2, wx, [['wing', big ? 1.5 : 1]]);
    seq(
      y2,
      y3,
      x0,
      [['nose', 0.5]].concat(Array(nf).fill(['fuse', big ? 1.1 : 1])).concat([['tail', big ? 0.8 : 0.6]]),
    );
    seq(y3, y4, wx, [['wing', big ? 1.5 : 1]]);
    if (ov) row(y4, y5, () => 'reed', 0.9, 1.4);
    else lanes(0, L.GW, y4, y5);
    row(y5, L.GH, () => (ov ? 'reed' : 'grass'), 1, 1.5);
    return true;
  }
  if (T.yard === 'plaza') {
    // 活動廣場：道路、舞台與人群區、疏散通道、人群區與攤位、道路
    L.GW = 4.2 + K * 0.4;
    const y1 = 0.6,
      y2 = y1 + 0.9,
      y3 = y2 + 0.45,
      y4 = y3 + 0.85;
    L.GH = y4 + 0.6;
    L.var = T.mci ? 'mci' : T.temple ? 'crowd' : T.pvar || (R() < 0.45 ? 'stadium' : 'crowd');
    L.varN =
      T.varN || (T.temple ? '廟口廣場' : { mci: '活動會場', crowd: '跨年晚會廣場', stadium: '體育場散場出口' }[L.var]);
    if (L.var === 'stadium') {
      // 體育場：看台區、狹窄的出口閘門（瓶頸）、場外廣場、道路
      lanes(0, L.GW, 0, y1);
      row(y1, y2, () => 'crowd', 0.9, 1.3);
      {
        const n = 3,
          gw = 0.45,
          sp = (L.GW - n * gw) / (n + 1);
        let x = 0;
        for (let i = 0; i < n; i++) {
          lanes(x, x + sp, y2, y3);
          room(x + sp, y2, gw, y3 - y2, 'gate');
          x += sp + gw;
        }
        lanes(x, L.GW, y2, y3);
      }
      row(y3, y4, (i, n) => (i === n - 1 ? 'stall' : 'venue'), 0.9, 1.3);
      lanes(0, L.GW, y4, L.GH);
      return true;
    }
    lanes(0, L.GW, 0, y1);
    row(y1, y2, (i) => (i === 0 ? 'stage' : T.mci ? 'venue' : 'crowd'), 0.9, 1.3);
    lanes(0, L.GW, y2, y3);
    row(y3, y4, (i, n) => (i === n - 1 ? 'stall' : T.mci ? 'venue' : 'crowd'), 0.9, 1.3);
    lanes(0, L.GW, y4, L.GH);
    return true;
  }
  return false;
}
