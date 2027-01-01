// 軌道、崩塌、高空與大量傷病患場景：開場的人員與狀態
'use strict';

// ===== 初始化 =====
/** 可以放人的房間（不含天井） */
const tacMajorRooms = (B) => B.L.N.filter((n) => n.ty === 'room' && !n.court);
/** 軌道事故：傷患、斷電條件與開場說明 */
function tacRailInit(inc, B, T, put) {
  const rooms = tacMajorRooms(B);
  B.lk.clear();
  B.cd.clear();
  const mrt = B.L.var === 'mrt',
    T4 = B.T || {};
  tacIndusSides(B, {
    s: { road: 2, big: true, nm: mrt ? '車站出入口道路' : '平交道旁道路' },
    n: { road: 0, big: false, nm: mrt ? '車站' : '邊坡' },
    e: { road: 0, big: false, nm: '軌道' },
    w: { road: 0, big: false, nm: '軌道' },
  });
  B.pwScn = 1;
  const multiCar = B.L.var === 'derail' || !!T4.subchem;
  const [tot, pin] = (multiCar ? tacRailManyHurt : tacRailFewHurt)(B, T4, mrt, put);
  B.of = 0;
  B.oc = (B.cells.find((x) => x.vic > 0) || { c: (rooms.find((n) => n.kind === 'loco') || rooms[0]).c }).c;
  B.sc.brief = tacRailBrief(B, T4, mrt, tot, pin);
}
/** 列車出軌或毒化物縱火：每節車廂都有傷患；回傳 [傷患, 夾困] */
function tacRailManyHurt(B, T4, mrt, put) {
  const rooms = tacMajorRooms(B),
    cel = (f, c) => tacCel(B, f, c);
  let pin = 0,
    tot = 0;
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
    put(0, n.c, k, 0.6 + rng() * 0.3, 1);
    tot += k;
    const p =
      B.L.var === 'derail' || n.kind === 'car'
        ? rng() < (sc2 && !n.drl ? 0.25 : 0.55)
          ? Math.min(k, tacRint(1, 2))
          : 0
        : rng() < 0.2
          ? 1
          : 0;
    if (p) {
      x.pin = p;
      pin += p;
    }
  }
  return [tot, pin];
}
/** 非出軌：車廂內乘客安全疏散，不全部變成傷患；只在實際撞擊處配置傷患；回傳 [傷患, 夾困] */
function tacRailFewHurt(B, T4, mrt, put) {
  const N = B.L.N,
    rooms = tacMajorRooms(B),
    cel = (f, c) => tacCel(B, f, c);
  let pin = 0,
    tot = 0;
  for (const n of rooms.filter((n) => /rcar|loco/.test(n.kind))) {
    const x = cel(0, n.c);
    x.sl = 2;
    x.srch = 1;
  }
  if (B.L.var === 'cross') {
    for (const n of rooms.filter((n) => n.kind === 'car')) {
      const x = cel(0, n.c),
        k = T4.lrt ? 1 : tacRint(1, 2);
      put(0, n.c, k, 0.5 + rng() * 0.25, 1);
      tot += k;
      const p = T4.lrt ? 1 : Math.min(k, tacRint(1, 2));
      x.pin = p;
      pin += p;
    }
  } else {
    const rcs = rooms.filter((n) => /rcar|loco/.test(n.kind));
    const adjTk = N.filter((n) => n.trk && !/rcar|loco/.test(n.kind) && rcs.some((r) => r.nb.includes(n.c)));
    const tkPool = adjTk.length ? adjTk : N.filter((n) => n.trk && !/rcar|loco/.test(n.kind));
    const spot = tkPool.length ? pick(tkPool) : rooms[0];
    const x = cel(0, spot.c);
    put(0, spot.c, 1, 0.45 + rng() * 0.18, 1);
    tot = 1;
    if (mrt || rng() < 0.35) {
      x.pin = 1;
      pin = 1;
    }
  }
  return [tot, pin];
}
/** 軌道事故的開場說明 */
function tacRailBrief(B, T4, mrt, tot, pin) {
  const pwTxt =
    (T4.lrt ? '輕軌車輛電源（車載超級電容）' : mrt && !T4.tra ? '第三軌（750 伏特）' : '電車線（2.5 萬伏特）') +
    '還沒斷電前不能進入軌道：先通知斷電（在「概況」），';
  return (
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
    (tot >= 5 ? '指派檢傷官分類後送，大量傷病患要加派救護車。' : '脫困後由救護車後送。')
  );
}
/** 路面坍陷與邊坡崩塌 */
function tacSinkInit(inc, B, T, put) {
  const rooms = tacMajorRooms(B),
    cel = (f, c) => tacCel(B, f, c);
  B.lk.clear();
  const sl = B.L.var === 'slide';
  tacIndusSides(B, {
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
    put(0, n.c, k, 0.55 + rng() * 0.3, 1);
    x.pin = k;
    tot += k;
  }
  if (sl) {
    const h = rooms.find((n) => n.kind === 'home');
    if (h) {
      const x = cel(0, h.c);
      x.rub = 1;
      put(0, h.c, tacRint(1, 2), 0.6, rng() < 0.5 ? 1 : 0);
      x.pin = 1;
      tot++;
    }
  }
  B.of = 0;
  B.oc = (tg[0] || rooms[0]).c;
  if (B.T && B.T.street) {
    tacStreetBlast(inc, B, put, tot);
    return;
  }
  B.sc.brief =
    (sl ? '邊坡崩塌：土石沖上山區道路，車輛與民宅被埋' : '路面坍陷：道路中段塌陷，車輛掉進坑洞') +
    '，約 ' +
    tot +
    ' 名受困。坍陷邊緣與土石隨時可能再崩：進入前先架設支撐，安排安全觀察；支撐後以氣墊頂升、破壞救援' +
    (sl ? '；下雨中還可能二次崩塌' : '；地下管線可能破裂') +
    '。';
}
/** 街道氣爆：地下管線氣爆炸開路面，坑洞冒火，車輛被炸翻掉進坑裡 */
function tacStreetBlast(inc, B, put, tot) {
  const rooms = tacMajorRooms(B),
    cel = (f, c) => tacCel(B, f, c);
  for (const n of rooms.filter((n) => n.kind === 'sink')) {
    const x = cel(0, n.c);
    x.h = Math.max(x.h || 0, 0.35);
    x.s = 0.5;
  }
  // 兩側被震傷、玻璃割傷的人：多半還能說話，等人來帶；連環氣爆（歷史性情境）人數多很多
  const sh = rooms.filter((n) => !/sink|edge|slope/.test(n.kind)),
    hurt = Math.max(tacRint(1, 2), (inc.pm.trap || 0) - tot);
  for (let i = 0; i < hurt && sh.length; i++) put(0, sh[(i * 3) % sh.length].c, 1, 0.6 + rng() * 0.35, 1);
  B.sc.brief =
    '街道氣爆：地下管線氣爆把路面炸開，坑洞還在冒火，車輛被炸翻掉進坑裡，約 ' +
    tot +
    ' 名受困、兩側約 ' +
    hurt +
    ' 名受傷。先通知管線業者關斷閥門、偵測可燃氣體濃度，火勢以水霧壓制保護救援，不要撲滅管線出口的火焰；坑洞邊緣隨時可能再崩，架設支撐後再破壞救援。';
}
/** 高空與陽台外受困 */
function tacLedgeInit(inc, B, T, put) {
  const N = B.L.N,
    rooms = tacMajorRooms(B),
    cel = (f, c) => tacCel(B, f, c);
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
  const o = pick(wr.length ? wr : rooms.filter((n) => n.wins && n.wins.length));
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
}
/** 航空器事故：機翼油火、燃油外洩、機艙內與草坪上的傷患 */
function tacAirInit(inc, B, T, put) {
  const rooms = tacMajorRooms(B),
    cel = (f, c) => tacCel(B, f, c);
  B.lk.clear();
  B.cd.clear();
  const big = B.L.var === 'jet';
  tacIndusSides(B, {
    e: { road: 4, big: true, nm: '滑行道' },
    w: { road: 4, big: true, nm: '滑行道' },
    n: { road: 4, big: true, nm: '跑道' },
    s: { road: 0, big: false, nm: '草坪' },
  });
  tacAirHydrant(inc, B);
  const wg = rooms.filter((n) => n.kind === 'wing'),
    fs = rooms.filter((n) => /fuse|nose/.test(n.kind)),
    gr = rooms.filter((n) => n.kind === 'grass' || n.kind === 'reed');
  const secAir = T.secAir; // 'cabin' 機身搶救區 / 'fuel' 油池與疏散區 / undefined 單區
  let tot = 0,
    pin = 0;
  for (const n of wg) cel(0, n.c).fuel = 1;
  const fire = secAir === 'fuel' ? true : secAir === 'cabin' ? rng() < 0.4 : rng() < (big ? 0.35 : 0.6);
  if (fire) {
    const w = pick(wg),
      x = cel(0, w.c);
    x.h = secAir === 'fuel' ? 0.52 : 0.48;
    x.s = 0.72;
  }
  if (secAir === 'fuel' || (!secAir && rng() < 0.7)) {
    B.chem = Object.assign({}, TAC_FUEL, { n: '航空燃油（Jet A-1）' });
    B.chemK = 1;
    B.leak = { f: 0, c: pick(wg).c, on: 1 };
  }
  if (secAir !== 'fuel') {
    for (const n of fs) {
      const k = n.kind === 'nose' ? tacRint(1, 2) : tacRint(big ? 2 : 1, big ? 4 : 3),
        x = cel(0, n.c);
      put(0, n.c, k, 0.55 + rng() * 0.35, 1);
      tot += k;
      if (rng() < (secAir === 'cabin' ? 0.55 : 0.35)) {
        x.pin = 1;
        pin++;
      }
    }
  }
  if ((big || secAir === 'fuel') && secAir !== 'cabin')
    for (const n of gr) {
      // 油池疏散區：經滑梯自行撤到草坪的乘客多為輕傷可行走，人數較少、狀況較好
      const k = tacRint(secAir === 'fuel' ? 2 : 3, secAir === 'fuel' ? 4 : 7);
      put(0, n.c, k, secAir === 'fuel' ? 0.9 + rng() * 0.08 : 0.82 + rng() * 0.15, 1);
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
  B.sc.brief = tacAirBrief(B, big, secAir, fire, tot, pin);
}
/** 機場水源：有供水計畫就沿用（同一份水源）；機場案件多半沒有，才自己找最近的消防栓 */
function tacAirHydrant(inc, B) {
  const ws = incWet(inc) && inc.hy ? wspSrc(inc) : null,
    hy = ws ? { h: ws.at, d: ws.d || 2 } : nearHyd(inc);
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
}
/** 航空器事故的開場說明 */
function tacAirBrief(B, big, secAir, fire, tot, pin) {
  if (secAir === 'cabin') {
    return (
      '客機迫降・機身搶救區：客機駕駛艙與客艙結構變形，機艙內約 ' +
      tot +
      ' 名受困乘客（' +
      pin +
      ' 處夾困）。請救助與特搜組破拆救援並同步防護機身周圍火煙。'
    );
  }
  if (secAir === 'fuel') {
    return (
      '客機迫降・油池與疏散區：機翼油箱破裂外洩 Jet A-1 航空燃油並起火，草坪區另有約 ' +
      tot +
      ' 名經滑梯撤離之傷患集結。請以機場消防車／泡沫車壓制油火止漏，並指派檢傷官分類後送。'
    );
  }
  return (
    (B.L.var === 'over'
      ? '客機衝出跑道：客機降落時衝出跑道停在芒草地，乘客經滑梯撤到草地（油火會延燒芒草）'
      : big
        ? '客機迫降：客機迫降後衝出跑道，乘客經逃生滑梯撤到草坪'
        : '航空器事故：小型航空器落地失事') +
    '，傷患約 ' +
    tot +
    ' 名' +
    (pin ? '，機艙內還有 ' + pin + ' 名受困' : '') +
    '。' +
    (fire ? '機翼油箱起火，火焰燒向機身：機場消防車與泡沫車以泡沫壓制、保護逃生路線；' : '') +
    (B.leak ? '燃油外洩，禁止火源、泡沫覆蓋；' : '') +
    '進入機艙搜救、破壞救援，大量傷病患指派檢傷官分類後送。'
  );
}
/** 變電箱起火 */
function tacElecInit(inc, B, T, put) {
  const rooms = tacMajorRooms(B),
    cel = (f, c) => tacCel(B, f, c);
  B.lk.clear();
  tacIndusSides(B, {
    e: { road: 2, big: true, nm: '道路' },
    w: { road: 2, big: true, nm: '道路' },
    n: { road: 0, big: false, nm: '騎樓店面' },
    s: { road: 0, big: false, nm: '騎樓店面' },
  });
  for (const n of rooms)
    if (n.kind === 'shopf' || n.kind === 'shack') for (const m of n.nb) B.cd.add(tacDK(B, 0, n.c, m));
  const cs = rooms.filter((n) => /^(car|scoot|bay)$/.test(n.kind)),
    o = pick(cs.length ? cs : rooms);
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
    '冒火、有爆裂聲，旁邊停著車、騎樓店面。斷電前禁止射水（觸電危險）：先用 CO₂ 或乾粉滅火器壓制（「滅火器」），通知電力公司斷電（在「概況」），斷電後才能射水；保護旁邊的車輛與店面。';
}
/** 人潮推擠與大量傷病患 */
function tacCrushInit(inc, B, T, put) {
  const rooms = tacMajorRooms(B),
    cel = (f, c) => tacCel(B, f, c);
  B.lk.clear();
  const mci = B.L.var === 'mci';
  tacIndusSides(B, {
    e: { road: 2, big: true, nm: '道路' },
    w: { road: 2, big: true, nm: '道路' },
    n: { road: 2, big: true, nm: '道路' },
    s: { road: 2, big: true, nm: '道路' },
  });
  let tot = 0;
  for (const n of rooms.filter((n) => /crowd|venue|gate/.test(n.kind))) {
    const x = cel(0, n.c);
    if (n.kind === 'crowd' || n.kind === 'gate') x.crowd = n.kind === 'gate' ? 0.9 : 0.7 + rng() * 0.25;
    const k = tacRint(mci ? 2 : 1, mci ? 5 : 4);
    put(0, n.c, k, mci ? 0.65 + rng() * 0.3 : 0.55 + rng() * 0.4, 1);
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
}
/** 場景代號 → 開場函式 */
const TAC_MAJOR_INIT = {
  rail: tacRailInit,
  sink: tacSinkInit,
  ledge: tacLedgeInit,
  air: tacAirInit,
  elec: tacElecInit,
  crowd: tacCrushInit,
};
/** 開場布置；不是這裡的場景回傳 false */
function tacMajorInit(inc, B, T, put) {
  const init = TAC_MAJOR_INIT[T.sc];
  if (!init) return false;
  init(inc, B, T, put);
  return true;
}
