// 戰術指揮：工業與重大交通場景——化學物質洩漏（化工廠區）、學校實驗室藥劑外洩、國道多車事故（連環車禍、國道事故、遊覽車車禍）、
// 吊車倒塌與大型工安意外、人孔掉落受困。化災部分沿用 CBRNE 核心（cbrne.js），倒塌沿用支撐（tac-struct.js），人孔沿用侷限空間（tac-vehgas.js）
'use strict';
Object.assign(TACK, {
  chem: { f: [1, 1], lay: 'yard', yard: 'plant', k: [3, 4], b: 0, out: 1, nofire: 1, sc: 'chem' },
  schoollab: { f: [3, 4], lay: 'corridor', k: [3, 3], b: 0, nofire: 1, sc: 'lab' },
  pileup: { f: [1, 1], lay: 'yard', yard: 'hwy', k: [3, 4], b: 0, out: 1, nofire: 1, sc: 'mvc', nv: [5, 8] },
  hiway: { f: [1, 1], lay: 'yard', yard: 'hwy', k: [2, 3], b: 0, out: 1, nofire: 1, sc: 'mvc', nv: [2, 3] },
  buscrash: { f: [1, 1], lay: 'yard', yard: 'hwy', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'mvc', nv: [2, 3], bus: 1 },
  crane: { f: [1, 1], lay: 'yard', yard: 'csite', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'crane' },
  majorind: { f: [1, 1], lay: 'yard', yard: 'csite', k: [3, 4], b: 0, out: 1, nofire: 1, sc: 'crane', ind: 1 },
  drainfall: { f: [1, 1], lay: 'yard', yard: 'pit', k: [2, 3], b: 0, out: 1, nofire: 1, sc: 'pit' },
});
Object.assign(TAC_SCY, { plant: 1, hwy: 1, csite: 1 });
TAC_KINDS.schoollab = ['class', 'class', 'lab', 'class'];
Object.assign(TAC_RK, {
  tankc: { n: '儲槽區', fk: 0.6, sr: 0.6 },
  rackp: { n: '管架區', fk: 0.5, sr: 0.6 },
  proc: { n: '製程廠房', fk: 1.1, sr: 1.2 },
  class: { n: '教室', fk: 0.9, sr: 1 },
  lab: { n: '實驗室', fk: 1, sr: 1.1 },
  prep: { n: '藥品室', fk: 1.2, sr: 1 },
  crane: { n: '吊車', fk: 0.6, sr: 1 },
  debris: { n: '倒塌結構', fk: 0.4, sr: 1.6 },
  scaf: { n: '鷹架', fk: 0.3, sr: 1 },
});
Object.assign(TAC_RK, { wharf: { n: '碼頭', fk: 0.1, sr: 0.5 } });
Object.assign(TAC_YFU, { wharf: 0, tankc: 0.3, rackp: 0.2, proc: 1, crane: 0.3, debris: 0.3, scaf: 0.2 });
Object.assign(TAC_TASK, { stab: '車輛穩固', extr: '破壞救援', cvl: '戒護水線' });
EPA_KS.push('majorind');
// ===== 版面 =====
// 場區版面共用工具（tac-indus、tac-major）：lane 一段車道、lanes 依長度切成多段車道、row 一整列空間（walled 為有牆的用途）
function tacLayKit(L, add, room, cuts, walled) {
  const lane = (gx, gy, gw, gh, o) => add(Object.assign({ ty: 'hall', gx, gy, gw, gh, lane: 1 }, o || {}));
  const lanes = (x0, x1, y0, y1, o) => {
    if (x1 - x0 < 0.05) return;
    const hs = cuts(x0, x1, 1, 1.6);
    for (let i = 0; i < hs.length - 1; i++) lane(hs[i], y0, hs[i + 1] - hs[i], y1 - y0, o);
  };
  const row = (y0, y1, mk, a, b) => {
    const xs = cuts(0, L.GW, a || 0.75, b || 1.2);
    for (let i = 0; i < xs.length - 1; i++) {
      const n = room(xs[i], y0, xs[i + 1] - xs[i], y1 - y0, mk(i, xs.length - 1));
      if (walled.test(n.kind)) n.walled = 1;
    }
  };
  return { lane, lanes, row };
}
// 大量傷病患：依待後送人數加派救護車（每 10 秒最多 n 輛；現場加途中最多 max 輛）
function tacMciAmb(inc, B, max, n, minP) {
  B.ambX = (B.ambX || 0) - 1.5;
  if (B.ambX > 0) return;
  B.ambX = 10;
  let left = B.pts.length;
  for (const x of B.cells) left += x.vic;
  if (left < (minP || 1)) return;
  const amb = onScene(inc)
    .concat(S.units.filter((u) => u.inc === inc.id && u.st === 'go'))
    .filter((u) => !u.load)
    .reduce((a, u) => a + (u.code === '95' ? 3 : u.code === '91' ? 1 : 0), 0);
  for (let i = 0; i < n && amb + i < Math.min(max, Math.ceil(left / 2)); i++) tacReinf(inc, B, 'amb');
}
function tacIndusLay(T, K, L, add, room, cuts, R) {
  const { lanes, row } = tacLayKit(L, add, room, cuts, /home|proc|yoff/);
  const sh = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  if (T.yard === 'plant') {
    // 化工廠區：上排廠外民宅、廠內車道、儲槽與管架、車道、裝卸區與辦公室、製程廠房
    L.GW = 3.8 + K * 0.4;
    const y1 = 0.7,
      y2 = y1 + 0.5,
      y3 = y2 + 1.1,
      y4 = y3 + 0.5;
    L.GH = y4 + 1.05;
    L.var = T.cvar || (R() < 0.38 ? 'tank' : R() < 0.6 ? 'drum' : 'wharf');
    L.varN = { tank: '儲槽區外洩', drum: '桶裝倉儲外洩', wharf: '碼頭儲槽區外洩' }[L.var];
    if (L.var === 'wharf') {
      // 臨港化學品儲槽：上排製程廠房與辦公室、儲槽區、碼頭（化學品船卸料）
      row(0, y1, (i, n) => (i === 0 ? 'yoff' : 'proc'), 0.9, 1.3);
      lanes(0, L.GW, y1, y2);
      {
        const pool = sh(['tankc', 'tankc', 'tankc', 'rackp']);
        row(y2, y3, (i) => pool[i % pool.length]);
      }
      lanes(0, L.GW, y3, y4);
      row(y4, L.GH, (i, n) => (i === 1 ? 'dock' : 'wharf'), 1, 1.5);
      return true;
    }
    row(0, y1, () => 'home', 0.8, 1.1);
    lanes(0, L.GW, y1, y2);
    {
      const pool = sh(
        L.var === 'tank' ? ['tankc', 'tankc', 'rackp', 'drum', 'proc'] : ['drum', 'drum', 'rackp', 'tankc', 'proc'],
      );
      row(y2, y3, (i) => pool[i % pool.length]);
    }
    lanes(0, L.GW, y3, y4);
    {
      const pool = sh(['dock', 'yoff', 'proc', 'drum']);
      row(y4, L.GH, (i) => pool[i % pool.length]);
    }
    return true;
  }
  if (T.yard === 'hwy') {
    // 國道：路肩、2～3 車道散落多輛事故車（汽車、聯結車、遊覽車）、邊坡或高架
    L.GW = 4.2 + K * 0.45;
    const rd = T.city ? 'city' : T.bus ? (R() < 0.4 ? 'mtn' : R() < 0.5 ? 'city' : 'hwy') : 'hwy'; // 遊覽車車禍可能在山區道路或市區道路，其餘是國道
    const n3 = rd === 'hwy' && R() < 0.45,
      via = rd === 'hwy' && (T.via || R() < 0.3);
    L.var = rd === 'hwy' ? (n3 ? '3' : '2') + (via ? 'v' : '') : rd;
    L.varN =
      rd === 'mtn'
        ? '山區道路'
        : rd === 'city'
          ? '市區道路'
          : (n3 ? '三車道' : '雙車道') + (via ? '高架路段' : '平面路段');
    const y1 = rd === 'city' ? 0.7 : 0.5,
      rows = [
        [y1, y1 + 0.8],
        [y1 + 0.8, y1 + 1.6],
      ];
    if (n3) rows.push([y1 + 1.6, y1 + 2.4]);
    const yE = rows[rows.length - 1][1];
    L.GH = yE + (via ? 0.5 : 0.7);
    if (rd === 'city') {
      const xs = cuts(0, L.GW, 0.9, 1.3);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], 0, xs[i + 1] - xs[i], y1, 'shopf').walled = 1;
    } else if (rd === 'mtn') {
      const xs = cuts(0, L.GW, 0.9, 1.4);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], 0, xs[i + 1] - xs[i], y1, 'slope');
    } else lanes(0, L.GW, 0, y1, { shd: 1 });
    const nv = Math.round(T.nv[0] + R() * (T.nv[1] - T.nv[0])),
      occ = rows.map(() => []);
    const types = T.bus
      ? ['bus'].concat(
          Array(nv - 1)
            .fill(0)
            .map(() => (R() < 0.8 ? 'car' : 'truck')),
        )
      : Array(nv)
          .fill(0)
          .map(() => (R() < (T.small ? 0.85 : 0.72) ? 'car' : T.small || R() < 0.6 ? 'truck' : 'bus'));
    const LEN = { car: 0.9, truck: 2.05, bus: 1.9 };
    // 事故分布構造：散落多處、連環追撞（同車道前後相接）、多車纏撞（跨車道擠成一團）、前後兩處（二次事故）
    const cw = T.bus ? [0.3, 0.3, 0.4, 0] : nv >= 5 ? [0.15, 0.35, 0.3, 0.2] : [0.25, 0.3, 0.3, nv >= 3 ? 0.15 : 0];
    let cr = R() * cw.reduce((a, b) => a + b, 0),
      ci = 0;
    while (ci < 3 && (cr -= cw[ci]) > 0) ci++;
    L.crash = ['scatter', 'chain', 'cluster', 'two'][ci];
    L.varN += '・' + TAC_CRASH_N[L.crash];
    const free = (r, x, l) =>
      x >= 0.2 && x + l <= L.GW - 0.2 && !occ[r].some((v) => x < v[0] + v[1] + 0.1 && v[0] < x + l + 0.1);
    const put = (ty, r, x) => (free(r, x, LEN[ty]) ? (occ[r].push([x, LEN[ty], ty]), true) : false);
    const any = (ty) => {
      for (let t = 0; t < 30; t++) {
        const r = Math.floor(R() * rows.length);
        if (put(ty, r, 0.25 + R() * (L.GW - LEN[ty] - 0.5))) return;
      }
    };
    if (L.crash === 'chain' || L.crash === 'two') {
      // 追撞：同一車道車頭接車尾（間隔約 0.5～1.2 m），排不下就換到隔壁車道接著排
      const grp = L.crash === 'two' ? [types.slice(0, Math.ceil(nv / 2)), types.slice(Math.ceil(nv / 2))] : [types];
      grp.forEach((gt, gi) => {
        let r = Math.floor(R() * rows.length),
          len = gt.reduce((a, ty) => a + LEN[ty] + 0.15, 0),
          x =
            L.crash === 'two'
              ? gi === 0
                ? 0.25 + R() * 0.3
                : Math.max(0.25, L.GW - 0.25 - Math.min(len, L.GW * 0.45) - R() * 0.3)
              : 0.25 + R() * Math.max(0, L.GW - 0.5 - len);
        for (const ty of gt) {
          if (x + LEN[ty] > L.GW - 0.2) {
            r = (r + 1) % rows.length;
            x = 0.25 + R() * 0.4;
          }
          if (!put(ty, r, x)) any(ty);
          x += LEN[ty] + 0.08 + R() * 0.12;
        }
      });
    } else if (L.crash === 'cluster') {
      // 纏撞：集中在一段約 3 格寬的範圍，各車道交錯
      const xc = L.GW * (0.35 + R() * 0.3);
      for (const ty of types) {
        let ok = false;
        for (let t = 0; t < 20 && !ok; t++)
          ok = put(ty, Math.floor(R() * rows.length), xc - LEN[ty] / 2 + (R() - 0.5) * 2.2);
        if (!ok) any(ty);
      }
    } else for (const ty of types) any(ty);
    rows.forEach((rw, i) => {
      const vs = occ[i].sort((a, b) => a[0] - b[0]);
      let x = 0;
      for (const [x0, l, ty] of vs) {
        lanes(x, x0, rw[0], rw[1]);
        const id = rng();
        if (ty === 'truck') {
          room(x0, rw[0], 0.55, rw[1] - rw[0], 'cab').vid = id;
          room(x0 + 0.55, rw[0], 1.5, rw[1] - rw[0], 'cargo').vid = id;
        } else room(x0, rw[0], l, rw[1] - rw[0], ty).vid = id;
        x = x0 + l;
      }
      lanes(x, L.GW, rw[0], rw[1]);
    });
    if (via) lanes(0, L.GW, yE, L.GH, { shd: 1 });
    else if (rd === 'city') {
      const xs = cuts(0, L.GW, 0.9, 1.3);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], yE, xs[i + 1] - xs[i], L.GH - yE, 'shopf').walled = 1;
    } else {
      const vs = cuts(0, L.GW, 0.9, 1.4),
        bi = rd === 'mtn' && T.bus && R() < 0.5 ? Math.floor((vs.length - 1) / 2) : -1; // 山區：遊覽車可能翻落路旁溪谷
      if (bi >= 0) {
        const b = L.N.find((n) => n.kind === 'bus');
        if (b) {
          b.kind = 'verge';
          b.vid = 0;
        }
      }
      for (let i = 0; i < vs.length - 1; i++) room(vs[i], yE, vs[i + 1] - vs[i], L.GH - yE, i === bi ? 'bus' : 'verge');
    }
    return true;
  }
  if (T.yard === 'csite') {
    // 工地／廠區：上排道路、施工區（吊車、倒塌結構、鷹架）、車道、工區與工務所
    L.GW = 3.8 + K * 0.4;
    const y1 = 0.6,
      y2 = y1 + 1.2,
      y3 = y2 + 0.5;
    L.GH = y3 + 0.9;
    L.var = T.ind || T.mach ? 'struct' : T.fall ? 'crane' : R() < 0.45 ? 'road' : 'crane';
    L.varN = { struct: '廠區', crane: '施工工地', road: '工地旁道路' }[L.var];
    if (L.var === 'road') {
      // 吊臂倒向公共道路：壓到路上的車與騎樓店面
      {
        const xs = cuts(0, L.GW, 0.9, 1.3);
        for (let i = 0; i < xs.length - 1; i++)
          room(xs[i], 0, xs[i + 1] - xs[i], y1, i === 1 ? 'debris' : 'shopf').walled = i !== 1;
      }
      {
        const x0 = 0.5 + R() * 0.8;
        let x;
        const parts = /** @type {Array<[string,number]>} */ ([
          ['car', 0.9],
          ['crane', 1.3],
          ['car', 0.9],
        ]);
        lanes(0, x0, y1, y2);
        x = x0;
        for (const p of parts) {
          room(x, y1, p[1], y2 - y1, p[0]);
          x += p[1];
        }
        lanes(x, L.GW, y1, y2);
      }
      lanes(0, L.GW, y2, y3);
      {
        const pool = sh(['site', 'scaf', 'yoff', 'site']);
        row(y3, L.GH, (i) => pool[i % pool.length]);
      }
      return true;
    }
    lanes(0, L.GW, 0, y1);
    {
      const pool = T.mach
        ? ['proc', 'debris', 'proc', 'store', 'site']
        : sh(T.ind ? ['debris', 'debris', 'proc', 'scaf', 'site'] : ['crane', 'debris', 'debris', 'scaf', 'site']);
      row(y1, y2, (i) => pool[i % pool.length], 0.8, 1.2);
    }
    if (T.mach) L.varN = '工廠';
    else if (T.fall) L.varN = '施工工地';
    lanes(0, L.GW, y2, y3);
    {
      const pool = sh(['site', 'yoff', 'site', 'proc']);
      row(y3, L.GH, (i) => pool[i % pool.length]);
    }
    return true;
  }
  return false;
}
