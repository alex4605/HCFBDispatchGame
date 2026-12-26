// 戰術指揮：特殊構造場景——隧道火警、船舶火警、貨櫃場火警、建物倒塌、破門救援、異味破門、電梯受困
'use strict';
Object.assign(TACK, {
  tunnel: { f: [1, 1], lay: 'yard', yard: 'tunnel', k: [3, 3], b: 0, out: 1, sc: 'tunnel' },
  ship: { f: [3, 4], lay: 'corridor', k: [2, 3], b: 1, bfN: 1, ofB: 0, cv: 'single', sc: 'ship' },
  cargo: { f: [1, 1], lay: 'yard', yard: 'cargo', k: [3, 3], b: 0, out: 1, sc: 'cargo' },
  collapse: { f: [2, 4], lay: 'corridor', k: [2, 3], b: 0, nofire: 1, sc: 'collapse' },
  forced: { f: [3, 7], lay: 'corridor', k: [3, 3], b: 0, unit: 1, nofire: 1, sc: 'forced' },
  odor: { f: [3, 7], lay: 'corridor', k: [3, 3], b: 0, unit: 1, nofire: 1, sc: 'odor' },
  lift: { f: [5, 9], lay: 'corridor', k: [3, 3], b: 0, unit: 1, nofire: 1, sc: 'lift', cv: 'center' },
});
Object.assign(TAC_CVW, { forced: TAC_RES, odor: TAC_RES });
Object.assign(TAC_RK, {
  court: { n: '天井', fk: 0, sr: 0.1 },
  bus: { n: '遊覽車', fk: 1.3, sr: 1.2 },
  cfs: { n: '集散倉庫', fk: 1.5, sr: 1.4 },
  cont: { n: '貨櫃', fk: 1.3, sr: 0.8 },
  xp: { n: '避難連絡通道', fk: 0.1, sr: 0.5 },
  engine: { n: '機艙', fk: 1.4, sr: 1.3 },
  lift: { n: '電梯車廂', fk: 0.2, sr: 0.6 },
});
Object.assign(TAC_YFU, { bus: 1.2, cfs: 1.5, cont: 1.3, xp: 0 });
const TAC_SCY = { road: 1, pit: 1, tunnel: 1, cargo: 1 };
Object.assign(TAC_TASK, { shore: '架設支撐' });
// 版面：隧道（上方避難坑道、兩處避難連絡通道、主隧道兩車道）、貨櫃場（車道與貨櫃排）
function tacStructLay(T, K, L, add, room, cuts, R) {
  const { lanes } = tacLayKit(L, add, room, cuts);
  const pk = (a) => a[Math.floor(R() * a.length)];
  if (T.yard === 'tunnel') {
    L.GW = 6.4 + K * 0.3;
    L.GH = 3; // 隧道：上方避難坑道或對向隧道、2～3 處連絡通道、起火車輛（貨車、遊覽車或小客車）
    const twin = R() < 0.5,
      veh = /遊覽車|巴士|客運/.test(T.txt || '') ? 'bus' : pk(['truck', 'truck', 'bus', 'car']);
    L.var = veh + (twin ? '2' : '');
    L.varN =
      (twin ? '雙孔隧道' : '設有避難坑道') + '・' + { truck: '貨車', bus: '遊覽車', car: '小客車' }[veh] + '起火';
    lanes(0, L.GW, 0, 0.6, { safe: 1, twin: twin ? 1 : 0 });
    for (const fx of R() < 0.5 ? [0.27, 0.73] : [0.18, 0.5, 0.82]) {
      const x = L.GW * fx - 0.4;
      room(x, 0.6, 0.8, 0.4, 'xp').xp = 1;
    }
    const x0 = L.GW * (0.4 + R() * 0.12),
      y1 = 1,
      y2 = 2,
      cw = 1.1;
    lanes(0, x0 - cw - 0.9, y1, y2, { tube: 1 });
    room(x0 - cw - 0.9, y1, cw, y2 - y1, 'car').tube = 1;
    lanes(x0 - 0.9, x0, y1, y2, { tube: 1 });
    let xe = x0;
    if (veh === 'truck') {
      for (const p of /** @type {Array<[string,number]>} */ ([
        ['cab', 0.55],
        ['cargo', 1.4],
      ])) {
        const n = room(xe, y1, p[1], y2 - y1, p[0]);
        n.vid = 1;
        n.tube = 1;
        xe += p[1];
      }
    } else if (veh === 'bus') {
      room(xe, y1, 1.6, y2 - y1, 'bus').tube = 1;
      xe += 1.6;
    } else {
      room(xe, y1, cw, y2 - y1, 'car').tube = 1;
      xe += cw;
    }
    lanes(xe, xe + 0.8, y1, y2, { tube: 1 });
    room(xe + 0.8, y1, cw, y2 - y1, 'car').tube = 1;
    lanes(xe + 0.8 + cw, L.GW, y1, y2, { tube: 1 });
    const xc = x0 + R() * 0.6;
    lanes(0, xc, y2, L.GH, { tube: 1 });
    room(xc, y2, cw, L.GH - y2, 'car').tube = 1;
    lanes(xc + cw, L.GW, y2, L.GH, { tube: 1 });
    return true;
  }
  if (T.yard === 'cargo') {
    L.GW = 4.2 + K * 0.4; // 貨櫃場：兩排或三排貨櫃，有時一側是 CFS 集散倉庫
    const n3 = R() < 0.45,
      cfs = R() < 0.4;
    L.var = (n3 ? '3' : '2') + (cfs ? 'c' : '');
    L.varN = (n3 ? '三排' : '兩排') + '貨櫃' + (cfs ? '・旁有集散倉庫' : '');
    const rows = n3
      ? [
          [0, 0.45, 0],
          [0.45, 1.05, 1],
          [1.05, 1.5, 0],
          [1.5, 2.1, 1],
          [2.1, 2.55, 0],
          [2.55, 3.15, cfs ? 2 : 1],
          [3.15, 3.6, 0],
        ]
      : [
          [0, 0.5, 0],
          [0.5, 1.3, 1],
          [1.3, 1.8, 0],
          [1.8, 2.55, cfs ? 2 : 1],
          [2.55, 3, 0],
        ];
    L.GH = rows[rows.length - 1][1];
    for (const [a, b, c] of rows) {
      if (!c) {
        lanes(0, L.GW, a, b);
        continue;
      }
      if (c === 2) {
        const xs = cuts(0, L.GW, 1.3, 1.9);
        for (let i = 0; i < xs.length - 1; i++) room(xs[i], a, xs[i + 1] - xs[i], b - a, 'cfs').walled = 1;
        continue;
      }
      const xs = cuts(0, L.GW, 0.55, 0.75);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], a, xs[i + 1] - xs[i], b - a, 'cont').walled = 1;
    }
    return true;
  }
  return false;
}
// 初始化：回傳 true 表示已處理
function tacStructInit(inc, B, T, put) {
  const sc = T.sc,
    t = tacTxt(inc),
    R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court),
    cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  const sides = (m) => tacIndusSides(B, m);
  const unitOf = (n) => (n.u !== undefined ? N.filter((m) => m.u === n.u) : [n]);
  const lockUnit = (f, n) => {
    const en = n.u !== undefined ? N.find((m) => m.u === n.u && m.uent) : n;
    if (en)
      for (const o of en.nb)
        if (N[o].ty !== 'room') {
          B.lk.add(tacDK(B, f, en.c, o));
          B.cd.add(tacDK(B, f, en.c, o));
        }
  };
  const only = (cs) => {
    for (const x of B.cells)
      if (x.ty === 'room' && !cs.some((p) => p[0] === x.f && p[1] === x.c)) {
        x.sl = 2;
        x.srch = 1;
      }
  };
  if (sc === 'tunnel') {
    const up = R() < 0.5 ? 'w' : 'e';
    B.arr = up;
    sides({
      e: { road: 4, big: true, nm: up === 'e' ? '隧道口（上游）' : '隧道口（下游）' },
      w: { road: 4, big: true, nm: up === 'w' ? '隧道口（上游）' : '隧道口（下游）' },
      n: { road: 0, big: false, nm: '山體' },
      s: { road: 0, big: false, nm: '山體' },
    });
    B.arr = up;
    if (B.hyd) B.hyd.side = up;
    for (const n of N) {
      const x = cel(0, n.c);
      if (n.tube || n.xp) x.v = 0;
      if (n.ty === 'hall') {
        x.v = 0;
        n.portal = n.gx < 0.05 ? 'w' : n.gx + n.gw > B.L.GW - 0.05 ? 'e' : null;
        if (n.portal) x.v = 1;
      }
      if (n.xp) x.v = 0;
    }
    // 逃生通道是防火區劃：兩端是自動關閉的防火門（人員通過後自動關回，水帶通過時會被卡住）
    for (const n of rooms)
      if (n.xp)
        for (const o of n.nb) {
          const key = tacDK(B, 0, n.c, o);
          B.cd.add(key);
          B.fd.set(key, { t: 'auto', f: 0, s: n.c, o });
        }
    const veh = rooms.filter((n) => n.kind === 'cab' || n.kind === 'bus' || (n.kind === 'car' && !n.xp));
    const o =
      rooms.find((n) => n.kind === 'cab') ||
      rooms.find((n) => n.kind === 'bus') ||
      pk(rooms.filter((n) => n.kind === 'car'));
    const x = cel(0, o.c);
    x.h = 0.55;
    x.s = 0.8;
    B.of = 0;
    B.oc = o.c;
    const dn = veh.filter((n) => n !== o && n.vid !== o.vid && (up === 'w' ? n.gx > N[o.c].gx : n.gx < N[o.c].gx));
    for (const n of dn) if (R() < 0.7) put(0, n.c, 1, 0.85, 0);
    const xp = rooms.filter((n) => n.xp);
    if (xp.length && (R() < 0.5 || !dn.length || o.kind === 'bus'))
      put(0, pk(xp).c, o.kind === 'bus' ? tacRint(4, 8) : tacRint(2, 5), 1, 1);
    B.sc.brief =
      '隧道火警：主隧道' +
      tacNm(B, 0, o.c) +
      '起火，煙在隧道內蓄積。上游（' +
      TAC_SDN[up] +
      '側）是攻擊路線；下游車內可能還有人，也有人躲在避難連絡通道。可由上方避難坑道經連絡通道接近；射流風機會把煙推往下游。';
    return true;
  }
  if (sc === 'cargo') {
    sides({
      n: { road: 2, big: true, nm: '場內道路' },
      s: { road: 2, big: true, nm: '場內道路' },
      e: { road: 2, big: true, nm: '場內道路' },
      w: { road: 2, big: true, nm: '場內道路' },
    });
    const cs = rooms.filter((n) => n.kind === 'cont');
    for (const n of cs)
      for (const o of n.nb) {
        B.cd.add(tacDK(B, 0, n.c, o));
        B.lk.add(tacDK(B, 0, n.c, o));
      }
    const o = pk(cs),
      x = cel(0, o.c);
    x.h = 0.3;
    x.s = 0.92;
    x.o2 = 12.5;
    B.of = 0;
    B.oc = o.c;
    const nb = cs.filter((n) => n !== o).sort((a, b) => tacGd(B, o.c, a.c) - tacGd(B, o.c, b.c));
    if (R() < 0.5 && nb.length) {
      const d = nb[tacRint(0, Math.min(2, nb.length - 1))];
      B.dg = { c: d.c, chem: pk(TAC_CHEM.filter((c) => !c.h2s)) };
    }
    B.sc.brief =
      '貨櫃場火警：' +
      tacNm(B, 0, o.c) +
      '櫃內悶燒（門封著、缺氧），開櫃門會爆燃：門控慢慢開、開門前先射水。火會經櫃壁燒到相鄰貨櫃' +
      (B.dg ? '；附近有危險品貨櫃，受熱會洩漏' : '') +
      '。';
    return true;
  }
  if (sc === 'ship') {
    B.L.varN = /漁船/.test(t) ? '漁船' : /貨船|貨輪/.test(t) ? '貨輪' : '';
    const m = {};
    for (const sd of TAC_SIDES)
      m[sd] = sd === B.arr ? { road: 2, big: true, nm: '碼頭' } : { road: 0, big: false, nm: '海面' };
    sides(m);
    B.ramp = null;
    for (const x of B.cells)
      if (x.f < B.bf && x.ty === 'room') {
        x.k = 'engine';
        x.fk = TAC_RK.engine.fk;
      }
    const cab = rooms.filter((n) => !n.small);
    if (/下面|艙間|還有人/.test(t) || R() < 0.4)
      for (let i = 0, n = tacRint(1, 2); i < n; i++) put(B.bf, pk(cab).c, 1, 0.9, 0);
    B.sc.brief =
      '船舶火警：機艙（B1）起火，船體是鋼板：熱會經甲板往上層傳，艙間沒有對外窗、煙排不出去，只能從碼頭側舷梯上船。機艙有 CO₂ 全區放射系統：機艙人員撤出後可放射窒息滅火。';
    return true;
  }
  if (sc === 'collapse') {
    const f = B.bf,
      rb = rooms
        .slice()
        .sort(() => R() - 0.5)
        .slice(0, tacRint(3, 4));
    B.rub = rb.map((n) => n.c);
    for (const n of rb) {
      const x = cel(f, n.c);
      x.rub = 1;
      x.fu = Math.min(x.fu, 0.4);
      x.s = 0.25;
    }
    if (B.F - B.bf > 1)
      for (const n of rb.slice(0, 2)) {
        const x = cel(f + 1, n.c);
        x.rub = 1;
      }
    const vicN = T.secCol ? 2 : /聲音|阿伯|有人/.test(t) ? tacRint(1, 3) : tacRint(0, 2);
    for (let i = 0; i < vicN; i++) {
      const c = rb[i % rb.length].c;
      put(f, c, 1, T.secCol ? 0.78 + R() * 0.14 : 0.7 + R() * 0.2, T.secCol ? i === 0 : R() < 0.6);
    }
    only(B.cells.filter((x) => x.rub).map((x) => [x.f, x.c]));
    B.dmg = 0.55;
    B.of = f;
    B.oc = rb[0].c;
    B.sc.brief =
      (T.secCol === 'front'
        ? '【前棟倒塌區】建物主體崩塌，'
        : T.secCol === 'rear'
          ? '【後棟倒塌區】相鄰後棟樓板擠壓坍塌，'
          : '建物倒塌：') +
      tacFlr(B, f) +
      '有 ' +
      rb.length +
      ' 處瓦礫，結構不穩、可能二次崩塌。先由救助組或特搜「架設支撐」再搜救，瓦礫中搜索很慢。';
    return true;
  }
  if (sc === 'forced' || sc === 'odor') {
    const f = B.of,
      us = rooms.filter((n) => n.uent),
      en = pk(us.length ? us : rooms),
      un = unitOf(en);
    lockUnit(f, en);
    const bd = un.find((n) => n.kind === 'bed') || en;
    only(un.map((n) => [f, n.c]));
    if (sc === 'forced') put(f, bd.c, 1, 0.6 + R() * 0.15, 0);
    else B.chk = { f, c: bd.c };
    B.sc.brief =
      sc === 'forced'
        ? '破門救援：' +
          tacNm(B, f, en.c) +
          '獨居住戶聯絡不上，戶門反鎖，研判人倒在屋內。破門（或門控開鎖）進入搜索、救出送醫；也可由雲梯從窗戶進入。'
        : '異味破門：' +
          tacNm(B, f, en.c) +
          '傳出異味、多日無人應門，戶門反鎖。破門進入確認住戶狀況；若已明顯死亡，現場保留交警方。';
    return true;
  }
  if (sc === 'lift') {
    const f = Math.min(B.F - 1, B.bf + tacRint(2, B.F - B.bf - 2)),
      cs = rooms.filter((n) => n.small && n.nb.some((o) => N[o].ty === 'hall')),
      car = N.find((n) => n.ev) || pk(cs.length ? cs : rooms.filter((n) => n.nb.some((o) => N[o].ty === 'hall')));
    B.lift = { f, c: car.c };
    for (let ff = 0; ff < B.F; ff++) {
      const x = cel(ff, car.c);
      x.k = 'lift';
      x.fk = TAC_RK.lift.fk;
      x.fu = 0;
    }
    for (const o of car.nb)
      if (N[o].ty === 'hall') {
        B.lk.add(tacDK(B, f, car.c, o));
        B.cd.add(tacDK(B, f, car.c, o));
      }
    const mc = rooms.find((n) => n.small && n !== car) || rooms.find((n) => n !== car);
    const mx = cel(B.F - 1, mc.c);
    mx.k = 'mech';
    B.chem = {
      n: '電梯動力電源',
      lv: 0,
      util: 1,
      nochem: 1,
      srcN: '電梯機房（斷電）',
      plug: '已切斷電梯主電源、鎖定機械煞車，可以開門救援。',
    };
    B.chemK = 1;
    B.leak = { f: B.F - 1, c: mc.c, on: 1 };
    for (let i = 0, n = tacRint(1, 3); i < n; i++) put(f, car.c, 1, 0.92, 1);
    only([[f, car.c]]);
    B.of = f;
    B.oc = car.c;
    B.sc.brief =
      '電梯受困：車廂停在' +
      tacFlr(B, f) +
      '附近，裡面有人。先到頂樓' +
      tacNm(B, B.F - 1, mc.c) +
      '切斷電梯電源、鎖定煞車（「電梯斷電」），再用電梯鑰匙開門救出；沒斷電就開門可能被夾或墜落。';
    return true;
  }
  return false;
}
