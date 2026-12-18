// 戰術指揮：第二優先擴充勤務——鐵路事故、捷運／輕軌事故、路面坍陷、邊坡崩塌、高空受困、幼童受困陽台外、
// 航空器事故、客機迫降、變電箱起火、人潮推擠、大量傷病患。沿用 tac-sc3.js 的車輛穩固／破壞救援與大量傷病患加派救護車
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
function tacSc4Lay(T, K, L, add, room, cuts, R) {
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
      row(0, y1, (i, n) => (i === 1 ? 'home' : 'slope'), 0.8, 1.2);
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
    L.GW = 4.8 + K * 0.4;
    const big = T.big,
      y1 = 0.55,
      y2 = y1 + 0.5,
      y3 = y2 + 0.7,
      y4 = y3 + 0.5,
      y5 = y4 + 0.55;
    L.GH = y5 + 0.6;
    L.var = big ? 'jet' : 'small';
    L.varN = big ? '客機' : '小型航空器';
    const nf = big ? 3 : 1,
      x0 = 0.5 + R() * 0.5,
      wx = x0 + 0.5 + (nf > 1 ? 0.6 : 0.1);
    const ov = big && R() < 0.45;
    if (ov) {
      L.var = 'over';
      L.varN = '客機衝出跑道';
    }
    lanes(0, L.GW, 0, y1);
    seq(y1, y2, wx, [['wing', big ? 1.6 : 1]]);
    seq(y2, y3, x0, [['nose', 0.5]].concat(Array(nf).fill(['fuse', 1])).concat([['tail', 0.6]]));
    seq(y3, y4, wx, [['wing', big ? 1.6 : 1]]);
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
    row(y1, y2, (i, n) => (i === 0 ? 'stage' : T.mci ? 'venue' : 'crowd'), 0.9, 1.3);
    lanes(0, L.GW, y2, y3);
    row(y3, y4, (i, n) => (i === n - 1 ? 'stall' : T.mci ? 'venue' : 'crowd'), 0.9, 1.3);
    lanes(0, L.GW, y4, L.GH);
    return true;
  }
  return false;
}
// ===== 初始化 =====
function tacSc4Init(inc, B, T, put, seed) {
  const sc = T.sc,
    R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court),
    cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  const sides = (m) => tacSc3Sides(B, m);
  if (sc === 'rail') {
    B.lk.clear();
    B.cd.clear();
    const mrt = B.L.var === 'mrt',
      T4 = B.T || {};
    sides({
      s: { road: 2, big: true, nm: mrt ? '車站出入口道路' : '平交道旁道路' },
      n: { road: 0, big: false, nm: mrt ? '車站' : '邊坡' },
      e: { road: 0, big: false, nm: '軌道' },
      w: { road: 0, big: false, nm: '軌道' },
    });
    B.pwScn = 1;
    let pin = 0,
      tot = 0;
    const multiCar = B.L.var === 'derail' || !!T4.subchem;
    if (multiCar) {
      for (const n of rooms.filter((n) => /rcar|loco|car/.test(n.kind))) {
        const x = cel(0, n.c),
          sc2 = T4.secCars,
          k =
            n.kind === 'rcar'
              ? sc2
                ? tacRint(n.drl ? 5 : 4, n.drl ? 7 : 6)
                : tacRint(mrt ? 4 : 3, mrt ? 9 : 7)
              : n.kind === 'car'
                ? tacRint(1, 2)
                : 1;
        put(0, n.c, k, 0.6 + R() * 0.3, 1);
        tot += k;
        const p =
          B.L.var === 'derail' || n.kind === 'car'
            ? R() < (sc2 && !n.drl ? 0.25 : 0.55)
              ? Math.min(k, tacRint(1, 2))
              : 0
            : R() < 0.2
              ? 1
              : 0;
        if (p) {
          x.pin = p;
          pin += p;
        }
      }
    } else {
      // 非出軌／非毒化縱火：車廂內乘客安全疏散，不全部變成傷患；只於實際撞擊處（軌道落軌／軌道旁擦撞／平交道與輕軌路口被撞車輛）配置傷患
      for (const n of rooms.filter((n) => /rcar|loco/.test(n.kind))) {
        const x = cel(0, n.c);
        x.sl = 2;
        x.srch = 1;
      }
      if (B.L.var === 'cross') {
        for (const n of rooms.filter((n) => n.kind === 'car')) {
          const x = cel(0, n.c),
            k = T4.lrt ? 1 : tacRint(1, 2);
          put(0, n.c, k, 0.5 + R() * 0.25, 1);
          tot += k;
          const p = T4.lrt ? 1 : Math.min(k, tacRint(1, 2));
          x.pin = p;
          pin += p;
        }
      } else {
        const rcs = rooms.filter((n) => /rcar|loco/.test(n.kind));
        const adjTk = N.filter((n) => n.trk && !/rcar|loco/.test(n.kind) && rcs.some((r) => r.nb.includes(n.c)));
        const tkPool = adjTk.length ? adjTk : N.filter((n) => n.trk && !/rcar|loco/.test(n.kind));
        const spot = tkPool.length ? pk(tkPool) : rooms[0];
        const x = cel(0, spot.c);
        put(0, spot.c, 1, 0.45 + R() * 0.18, 1);
        tot = 1;
        if (mrt || R() < 0.35) {
          x.pin = 1;
          pin = 1;
        }
      }
    }
    B.of = 0;
    B.oc = (B.cells.find((x) => x.vic > 0) || { c: (rooms.find((n) => n.kind === 'loco') || rooms[0]).c }).c;
    const pwTxt =
      (T4.lrt ? '輕軌車輛電源（車載超級電容）' : mrt && !T4.tra ? '第三軌（750 伏特）' : '電車線（2.5 萬伏特）') +
      '還沒斷電前不能進入軌道：先通知斷電（側欄），';
    B.sc.brief =
      (T4.lrt
        ? '輕軌路口事故'
        : T4.tra && mrt
          ? '國鐵月台事故'
          : mrt
            ? '捷運／輕軌事故'
            : B.L.var === 'cross'
              ? '鐵路平交道事故'
              : B.L.var === 'line'
                ? '列車擦撞事故'
                : '列車出軌') +
      '：' +
      (T4.lrt
        ? '輕軌列車與路口機車／車輛相撞，騎士受困車底（車廂乘客無恙已疏散），'
        : B.L.var === 'cross'
          ? '列車撞上平交道上的汽車（車廂乘客無恙），'
          : B.L.var === 'derail'
            ? '列車出軌，車廂傾斜擋住另一股軌道，'
            : B.L.var === 'line'
              ? '列車緊急煞停，軌道旁有人遭擦撞倒地（車廂乘客無恙），'
              : '月台民眾跌落軌道遭列車撞擊，車廂乘客已由站務員疏散，') +
      '傷患 ' +
      tot +
      ' 名' +
      (pin ? '，其中 ' + pin + ' 名受困夾住' : '') +
      '。' +
      pwTxt +
      (pin ? '再執行車輛穩固、破壞救援；' : '再進入軌道接觸搬運；') +
      (tot >= 5 ? '指派檢傷官分類後送，大量傷病患要加派救護車。' : '脫困後由救護車後送。');
    return true;
  }
  if (sc === 'sink') {
    B.lk.clear();
    const sl = B.L.var === 'slide';
    sides({
      e: { road: 2, big: true, nm: sl ? '山區道路' : '道路' },
      w: { road: 2, big: true, nm: sl ? '山區道路' : '道路' },
      n: { road: 0, big: false, nm: sl ? '邊坡' : '騎樓店面' },
      s: { road: 0, big: false, nm: sl ? '溪谷' : '騎樓店面' },
    });
    let tot = 0;
    for (const n of rooms.filter((n) => /sink|edge|slope/.test(n.kind))) {
      const x = cel(0, n.c);
      x.rub = 1;
      if (n.kind === 'edge') x.edge = 1;
    }
    const tg = rooms.filter((n) => n.kind === 'sink' || (n.kind === 'slope' && n.vid));
    for (const n of tg) {
      const k = tacRint(1, 2),
        x = cel(0, n.c);
      put(0, n.c, k, 0.55 + R() * 0.3, 1);
      x.pin = k;
      tot += k;
    }
    if (sl) {
      const h = rooms.find((n) => n.kind === 'home');
      if (h) {
        const x = cel(0, h.c);
        x.rub = 1;
        put(0, h.c, tacRint(1, 2), 0.6, R() < 0.5 ? 1 : 0);
        x.pin = 1;
        tot++;
      }
    }
    B.of = 0;
    B.oc = (tg[0] || rooms[0]).c;
    if (B.T && B.T.street) {
      // 街道氣爆：地下管線氣爆炸開路面，坑洞冒火，車輛被炸翻掉進坑裡
      for (const n of rooms.filter((n) => n.kind === 'sink')) {
        const x = cel(0, n.c);
        x.h = Math.max(x.h || 0, 0.35);
        x.s = 0.5;
      }
      B.sc.brief =
        '街道氣爆：地下管線氣爆把路面炸開，坑洞還在冒火，車輛被炸翻掉進坑裡，約 ' +
        tot +
        ' 名受困、兩側店面有人受傷。先通知管線業者關斷閥門、偵測可燃氣體濃度，火勢以水霧壓制保護救援，不要撲滅管線出口的火焰；坑洞邊緣隨時可能再崩，架設支撐後再破壞救援。';
      return true;
    }
    B.sc.brief =
      (sl ? '邊坡崩塌：土石沖上山區道路，車輛與民宅被埋' : '路面坍陷：道路中段塌陷，車輛掉進坑洞') +
      '，約 ' +
      tot +
      ' 名受困。坍陷邊緣與土石隨時可能再崩：進入前先架設支撐，安排安全觀察；支撐後以氣墊頂升、破壞救援' +
      (sl ? '；下雨中還可能二次崩塌' : '；地下管線可能破裂') +
      '。';
    return true;
  }
  if (sc === 'ledge') {
    const f =
        T.ofF !== undefined
          ? Math.min(B.F - 1, B.bf + T.ofF)
          : Math.max(B.bf + 2, B.F - 1 - tacRint(0, Math.min(3, B.F - B.bf - 3))),
      kid = !!T.kid;
    const wrBig = rooms.filter(
      (n) => n.wins && n.wins.length && n.wins.some((w) => B.sd[w] && B.sd[w].road && B.sd[w].big) && !n.small,
    );
    const wr = wrBig.length
      ? wrBig
      : rooms.filter((n) => n.wins && n.wins.length && n.wins.some((w) => B.sd[w] && B.sd[w].road) && !n.small);
    const o = pk(wr.length ? wr : rooms.filter((n) => n.wins && n.wins.length));
    if (inc.bigOK && o && o.wins && o.wins.length && !o.wins.some((w) => B.sd[w] && B.sd[w].road && B.sd[w].big)) {
      const s = o.wins.find((w) => B.sd[w] && B.sd[w].road) || o.wins[0];
      B.sd[s] = { road: 2, big: true, nm: B.sd[s] && B.sd[s].road ? B.sd[s].nm : '道路' };
    }
    const x = cel(f, o.c);
    put(f, o.c, 1, kid ? 0.85 : 0.75, 1);
    x.ledge = kid ? 1 : 2;
    if (!kid) x.pin = 1;
    B.ledgeSc = 1;
    B.kid = kid;
    B.of = f;
    B.oc = o.c;
    if (kid && o.u !== undefined) {
      const en = N.find((m) => m.u === o.u && m.uent);
      if (en)
        for (const m of en.nb)
          if (N[m].ty !== 'room') {
            B.lk.add(tacDK(B, f, en.c, m));
            B.cd.add(tacDK(B, f, en.c, m));
          }
    }
    for (const y of B.cells)
      if (y.ty === 'room' && !(y.f === f && y.c === o.c)) {
        y.sl = 2;
        y.srch = 1;
      }
    B.sc.brief = kid
      ? '幼童受困陽台外：' +
        tacNm(B, f, o.c) +
        '有幼童爬出陽台欄杆外，大人不在家、戶門反鎖。隨時可能墜落：立即在窗下架設救生氣墊，破門（門控）進屋把孩子抱回，或雲梯由窗外接近。'
      : '高空受困：' +
        tacNm(B, f, o.c) +
        '窗外' +
        (/招牌/.test(T.txt || '') ? '有修招牌的工人抽筋卡在招牌架上' : '的外牆吊籠故障') +
        '，工人懸在 ' +
        tacFlr(B, f) +
        ' 外牆，體力漸失、可能墜落。先架設救生氣墊，再以雲梯（可達高度內）或救助組由上一層窗口繩索垂降救援。';
    return true;
  }
  if (sc === 'air') {
    B.lk.clear();
    B.cd.clear();
    const big = B.L.var === 'jet';
    sides({
      e: { road: 4, big: true, nm: '滑行道' },
      w: { road: 4, big: true, nm: '滑行道' },
      n: { road: 4, big: true, nm: '跑道' },
      s: { road: 0, big: false, nm: '草坪' },
    });
    // 有供水計畫就沿用（同一份水源）；機場案件多半沒有，才自己找最近的消防栓
    const ws = KIND[inc.k] && KIND[inc.k].w && inc.hy ? wspSrc(inc) : null,
      hy = ws ? { h: ws.at, d: ws.d || 2 } : typeof nearHyd === 'function' ? nearHyd(inc) : null;
    if (hy && hy.h && hy.d <= 8 && (!ws || wspHooks(inc))) {
      let hs = tacDirOf(hy.h[0] - inc.x, hy.h[1] - inc.y);
      if (!B.sd[hs] || !B.sd[hs].road) hs = B.arr;
      B.hyd = {
        side: hs,
        d: Math.max(15, Math.round((hy.d * 35) / 5) * 5),
        draft: 0,
        nm: '機場消防栓',
        cap: TAC_HYDCAP + 1,
      };
    } else B.hyd = null;
    const wg = rooms.filter((n) => n.kind === 'wing'),
      fs = rooms.filter((n) => /fuse|nose/.test(n.kind)),
      gr = rooms.filter((n) => n.kind === 'grass' || n.kind === 'reed');
    const secAir = T.secAir; // 'cabin' 機身搶救區 / 'fuel' 油池與疏散區 / undefined 單區
    let tot = 0,
      pin = 0;
    for (const n of wg) cel(0, n.c).fuel = 1;
    const fire = secAir === 'fuel' ? true : secAir === 'cabin' ? R() < 0.4 : R() < (big ? 0.35 : 0.6);
    if (fire) {
      const w = pk(wg),
        x = cel(0, w.c);
      x.h = secAir === 'fuel' ? 0.52 : 0.48;
      x.s = 0.72;
    }
    if (secAir === 'fuel' || (!secAir && R() < 0.7)) {
      B.chem = Object.assign({}, TAC_FUEL, { n: '航空燃油（Jet A-1）' });
      B.chemK = 1;
      B.leak = { f: 0, c: pk(wg).c, on: 1 };
    }
    if (secAir !== 'fuel') {
      for (const n of fs) {
        const k = n.kind === 'nose' ? tacRint(1, 2) : tacRint(big ? 2 : 1, big ? 4 : 3),
          x = cel(0, n.c);
        put(0, n.c, k, 0.55 + R() * 0.35, 1);
        tot += k;
        if (R() < (secAir === 'cabin' ? 0.55 : 0.35)) {
          x.pin = 1;
          pin++;
        }
      }
    }
    if ((big || secAir === 'fuel') && secAir !== 'cabin')
      for (const n of gr) {
        // 油池疏散區：經滑梯自行撤到草坪的乘客多為輕傷可行走，人數較少、狀況較好
        const k = tacRint(secAir === 'fuel' ? 2 : 3, secAir === 'fuel' ? 4 : 7);
        put(0, n.c, k, secAir === 'fuel' ? 0.9 + R() * 0.08 : 0.82 + R() * 0.15, 1);
        tot += k;
      }
    if (B.L.var === 'over')
      for (const n of rooms)
        if (n.kind === 'reed') {
          const x = cel(0, n.c);
          x.gr = 1;
        }
    B.of = 0;
    B.oc = (fire ? wg[0] : fs[0]).c;
    if (secAir === 'cabin') {
      B.sc.brief =
        '客機迫降・機身搶救區：客機駕駛艙與客艙結構變形，機艙內約 ' +
        tot +
        ' 名受困乘客（' +
        pin +
        ' 處夾困）。請救助與特搜組破拆救援並同步防護機身周圍火煙。';
    } else if (secAir === 'fuel') {
      B.sc.brief =
        '客機迫降・油池與疏散區：機翼油箱破裂外洩 Jet A-1 航空燃油並起火，草坪區另有約 ' +
        tot +
        ' 名經滑梯撤離之傷患集結。請以機場消防車／泡沫車壓制油火止漏，並指派檢傷官分類後送。';
    } else {
      B.sc.brief =
        (B.L.var === 'over'
          ? '客機衝出跑道：客機降落時衝出跑道停在芒草地，乘客經滑梯撤到草地（油火會延燒芒草）'
          : big
            ? '客機迫降：客機迫降後衝出跑道，乘客經逃生滑梯撤到草坪'
            : '航空器事故：小型航空器落地失事') +
        '，傷患約 ' +
        tot +
        ' 名，機艙內還有 ' +
        pin +
        ' 名受困。' +
        (fire ? '機翼油箱起火，火焰燒向機身：機場消防車與泡沫車以泡沫壓制、保護逃生路線；' : '') +
        (B.leak ? '燃油外洩，禁止火源、泡沫覆蓋；' : '') +
        '進入機艙搜救、破壞救援，大量傷病患指派檢傷官分類後送。';
    }
    return true;
  }
  if (sc === 'elec') {
    B.lk.clear();
    sides({
      e: { road: 2, big: true, nm: '道路' },
      w: { road: 2, big: true, nm: '道路' },
      n: { road: 0, big: false, nm: '騎樓店面' },
      s: { road: 0, big: false, nm: '騎樓店面' },
    });
    for (const n of rooms)
      if (n.kind === 'shopf' || n.kind === 'shack') for (const m of n.nb) B.cd.add(tacDK(B, 0, n.c, m));
    const cs = rooms.filter((n) => /^(car|scoot|bay)$/.test(n.kind)),
      o = pk(cs.length ? cs : rooms);
    o.kind = 'ebox';
    o.walled = 0;
    const x = cel(0, o.c);
    x.fu = 0.8;
    x.h = 0.5;
    x.s = 0.6;
    x.k = 'ebox';
    B.ebx = o.c;
    B.pwScn = 1;
    B.of = 0;
    B.oc = o.c;
    B.sc.brief =
      '變電箱起火：路邊' +
      tacNm(B, 0, o.c) +
      '冒火、有爆裂聲，旁邊停著車、騎樓店面。斷電前禁止射水（觸電危險）：先用 CO₂ 或乾粉滅火器壓制（「滅火器」），通知電力公司斷電（側欄），斷電後才能射水；保護旁邊的車輛與店面。';
    return true;
  }
  if (sc === 'crowd') {
    B.lk.clear();
    const mci = B.L.var === 'mci';
    sides({
      e: { road: 2, big: true, nm: '道路' },
      w: { road: 2, big: true, nm: '道路' },
      n: { road: 2, big: true, nm: '道路' },
      s: { road: 2, big: true, nm: '道路' },
    });
    let tot = 0;
    for (const n of rooms.filter((n) => /crowd|venue|gate/.test(n.kind))) {
      const x = cel(0, n.c);
      if (n.kind === 'crowd' || n.kind === 'gate') x.crowd = n.kind === 'gate' ? 0.9 : 0.7 + R() * 0.25;
      const k = tacRint(mci ? 2 : 1, mci ? 5 : 4);
      put(0, n.c, k, mci ? 0.65 + R() * 0.3 : 0.55 + R() * 0.4, 1);
      tot += k;
    }
    B.of = 0;
    B.oc = rooms[0].c;
    B.sc.brief =
      B.L.var === 'stadium'
        ? '體育場散場推擠：比賽結束散場，人潮擠在出口閘門前推擠倒地，約 ' +
          tot +
          ' 名受傷，閘門與看台下方有人被壓在人群底下。先會同警方在閘門「人潮疏導」打開動線，再搜救、檢傷分類後送。'
        : mci
          ? '大量傷病患：活動會場多人同時不適（疑似食物中毒或熱傷害），傷患約 ' +
            tot +
            ' 名散在會場各區。指派檢傷官、醫療站，依紅黃綠分類後送，加派救護車；必要時請求鄰近分隊支援。'
          : '人潮推擠：跨年晚會散場時人潮推擠倒地，約 ' +
            tot +
            ' 名受傷、有人被壓在人群底下。人群太擠進不去：先會同警方「人潮疏導」打開空間，再搜救、檢傷分類後送，大量傷病患要加派救護車。';
    return true;
  }
  return false;
}
