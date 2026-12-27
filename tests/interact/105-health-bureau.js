// 衛生局：和勝璇、民生醫院同一個街廓；衛生局默契、警方 CIT 熟練度、室內靶場的 RTF／CIT 聯合演練
'use strict';
const { check, createAppSandbox } = require('./harness');

const maps = [1, 2, 3, 7, 19, 42].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    const a = HOSP.find((h) => h.n === '勝璇醫院'), b = HOSP.find((h) => h.n === '民生醫院'), d = LMK.filter((m) => m.k === 'doh');
    const cells = [...a.cells, ...b.cells, ...d.flatMap((m) => m.cells)], xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
    const o = {
      six: d.length === 1 && cells.length === 6 && new Set(cells.map(String)).size === 6,
      block: Math.max(...xs) - Math.min(...xs) === 1 && Math.max(...ys) - Math.min(...ys) === 2,
      free: cells.every(([x, y]) => !RD[K(x, y)] && TR[K(x, y)] === 0 && inFacility(x, y)),
      last: HOSP.indexOf(b) === HOSP.length - 1 && !HOSP.some((h) => h.annex) && LMK.indexOf(d[0]) === LMK.length - 1,
      basic: emocHospMeta(HOSP.indexOf(b), b.n).tier === 'basic' && HPSY.has(a.n) && !HPSY.has(b.n),
      // 停在門口的車認得是哪一家
      near: [a, b].every((h) => hospIdxOf({ x: h.x[0], y: h.x[1] }) === HOSP.indexOf(h) && emsXHospAt(h.x[0], h.x[1]) === HOSP.indexOf(h) && emocNearestHospIdx(h.x[0], h.x[1]) === HOSP.indexOf(h)),
    };
    placeGo('doh');
    o.page = /衛生局聯絡窗口頭像/.test(detailHTML()) && /data-cert="open:cit"/.test(detailHTML()) && /CIT 聯合概論/.test(detailHTML());
    return o;
  })()`),
);
check(
  '361. 勝璇、民生醫院與衛生局同一街廓共 6 格，點得開、車輛不會認錯醫院',
  maps.every((o) => Object.values(o).every(Boolean)),
  maps,
);

const joint = createAppSandbox({ seed: 25 }).run(`(() => {
  const o = {}, Y = syncEnsure();
  S.money = 5000;
  sel = POL_TC_ID;
  const h = detailHTML();
  o.page = /data-rangedrill="rtf"/.test(h) && /data-rangedrill="cit"/.test(h) && !/data-syncdrill/.test(h);
  // RTF 只提升警方；CIT 同時提升衛生局與熟練度；五天計一次
  const p0 = Y.pol.v, d0 = Y.doh.v, c0 = citVal(), m0 = S.money;
  o.rtf = rangeDrill('rtf') && Y.pol.v === p0 + 10 && Y.doh.v === d0 && citVal() === c0 && S.money === m0 - 60;
  o.cit = rangeDrill('cit') && Y.doh.v === d0 + 10 && citVal() === c0 + 18;
  o.cd = !rangeDrill('cit') && /不重複/.test(rangeTrained(7)) && Y.doh.v === d0 + 10;
  S.day += SYNC_DRILL.cd;
  const c1 = citVal(), m1 = S.money;
  o.own = /衛生局默契/.test(rangeTrained(7)) && citVal() === c1 + 18 && S.money === m1 && rangeTrained(3) === '';
  // 課堂結訓
  const d1 = Y.doh.v, c2 = citVal(), C = certEnsure();
  C.pipe.push({ id: 'cit', si: 0, day: S.day });
  certDaily();
  o.cls = Y.doh.v > d1 && citVal() > c2;
  // 久沒辦會退步，但有下限；舊存檔自動補欄位
  const c3 = citVal();
  S.day += CIT_IDLE + 1; syncDaily();
  o.fade = citVal() < c3;
  delete Y.pol.cit; delete Y.pol.dr; delete Y.doh; syncEnsure();
  o.old = S.sync.pol.cit === CIT_START && S.sync.doh.v === SYNC_START;
  // 警方到場：精神急症案件和衛生局累積默契，一般案件不會
  const go = (k) => { const i = spawnK({ k }); i.pol = POL_ST.none; callPol(i); i.polT = 0.01; const v = syncVal('doh'); stepAgencies(i, KIND[k], 0.1, null); return [i, syncVal('doh') - v]; };
  const [i1, g1] = go('psych'), [, g2] = go('brawl');
  o.op = g1 > 0 && g2 === 0 && dohHqHTML().includes('data-sel="' + i1.id + '"');
  return o;
})()`);
check(
  '362. 靶場辦 RTF／CIT、課堂結訓與會同出勤都算進默契與熟練度，警察局沒有直接辦的按鈕',
  Object.values(joint).every(Boolean),
  joint,
);

const beh = createAppSandbox({ seed: 25 }).run(`(() => {
  const count = (cit, k) => {
    syncEnsure().pol.cit = cit;
    const n = { watch: 0, escalate: 0, deesc: 0, health: 0, all: 0 };
    rngSeed(5);
    for (let i = 0; i < 60; i++) {
      const inc = spawnK({ k });
      if (!inc || inc.k !== k) continue;
      inc.pol = POL_ST.here;
      tacInit(inc);
      const B = inc.tac;
      if (B && B.psych) { for (const p of B.psych.polPlan) { n[p.behavior]++; n.all++; } if (B.psych.healthPlan) n.health++; }
      S.inc.splice(S.inc.indexOf(inc), 1);
    }
    return n;
  };
  const lo = count(10, 'psych'), hi = count(95, 'psych');
  syncEnsure().doh.v = 95; const dh = count(95, 'psych'); syncEnsure().doh.v = 35; const dl = count(95, 'psych');
  const sum = (() => { for (let v = 0; v <= 100; v += 10) { syncEnsure().pol.cit = v; const q = citOdds(0.2, 0.28); if (q.esc < 0 || q.esc + q.de > 1) return false; } return true; })();
  syncEnsure().doh.v = 50; const mid = Math.abs(citNurseMult() - 1.22) < 1e-9 && citDohP(0.6) === 0.6;
  return { ok: lo.all > 50 && lo.escalate > hi.escalate * 3 && hi.deesc > lo.deesc * 3 && dh.health > dl.health && sum && mid, lo, hi, dh: dh.health, dl: dl.health, sum, mid };
})()`);
check('363. CIT 熟練度高的員警多半主動降階、幾乎沒練過的容易不小心升階；衛生局默契影響派不派得出人', beh.ok, beh);
