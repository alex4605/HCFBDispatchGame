// 互動回歸測試 81：不經過 119 的急診病人、離開急診的去向、軍醫院不接特搜、交接時間
'use strict';

const { check, createAppSandbox } = require('./harness');

const flow81 = createAppSandbox({ seed: 44 }).run(`(() => {
  const o = {}, r0 = RNG_ST, T0 = S.t, u0 = JSON.stringify(S.units);
  const meta = (hi) => emocHospMeta(hi, HOSP[hi].n), at = (n) => HOSP.findIndex((H) => H.n === n);
  const kinds = {}, seen = {};
  let sync = true, uniq = true, same = true, over = 0, sum = 0, cnt = 0;
  for (let k = 0; k < 1500; k++) {
    S.t = T0 + 200 + k * 7;
    HOSP.forEach((H, hi) => {
      const V = hospVisits(hi, meta(hi)), B = hospVisitBeds(hi, meta(hi));
      for (const v of V) { const id = hi + '/' + v.t0; if (!seen[id]) { seen[id] = 1; (kinds[H.n] = kinds[H.n] || {})[v.vis] = (kinds[H.n][v.vis] || 0) + 1; } }
      if (new Set(B.map((x) => x.p.z + '/' + x.p.e)).size !== B.length) uniq = false;
      sum += B.length / hospVisitAvg(meta(hi)); cnt++;
    });
    if (k % 60) continue;
    hospSnap = null;
    const E = emocSnapshot().hospitals;
    if (JSON.stringify(E) !== JSON.stringify(emocSnapshot().hospitals)) same = false;
    // 躺上床的人看板有算到，畫面上也躺在那一床
    HOSP.forEach((H, hi) => {
      const P = hospvPlan(E[hi]), occ = hospOccupy(P.Q, E[hi], hi, []), B = hospVisitBeds(hi, meta(hi));
      if (E[hi].edUsed < B.length || B.some((x) => { const b = occ.get(hospBedAt(x.p, 'ed', P.Q)); return !b || b.id !== hospVisitId(P.st, x.p); })) sync = false;
    });
  }
  Object.assign(o, { sync, uniq, same });
  o.avg = Math.abs(sum / cnt - 1) < 0.12; // 平均不增加壅塞
  // 部隊救護車只去軍醫院，而且很少；每一家都有走進來的與轉院的
  o.mil = HOSP.every((H) => HOSP_MILITARY.has(H.n) ? kinds[H.n].mil > 0 && kinds[H.n].mil < 0.1 * kinds[H.n].walk : !kinds[H.n].mil);
  o.all = HOSP.every((H) => kinds[H.n].walk > 0 && kinds[H.n].xfer > 0 && kinds[H.n].walk > kinds[H.n].xfer * 3);
  // 到院到離開整段路沒有瞬移，也都走得完
  let jump = 0, ward = 0, home = 0, bad = 0;
  const mir = at('國軍左屯總醫院');
  for (const hi of [0, 6, mir]) {
    const P = hospvPlan(hospLoad(hi)); let last = new Map();
    for (let k = 0; k < 4000; k++) {
      S.t = T0 + 300 + k * 0.1;
      const F = hospFlow(P, hi), now = new Map();
      for (const v of F.men) {
        if (!isFinite(v.x + v.y + v.hd)) bad++;
        now.set(v.id + v.k, v);
        const q = last.get(v.id + v.k);
        if (q) jump = Math.max(jump, Math.hypot(v.x - q.x, v.y - q.y));
        if (v.to === 'ward') ward++; else if (v.to === 'home') home++;
      }
      last = now;
    }
  }
  o.jump = jump < 1.3 && bad === 0; o.ways = ward > 0 && home > 0;
  // 119 送來的病人療程結束後才離開；三種去向
  S.t = T0;
  const u = S.units.find((x) => isAmb(x)), how = new Set();
  const put = (hi, d, c) => { u.hpt = [{ d, c, z: 0 }]; hospAdmit(u, hi, 14); return S.hospPt[S.hospPt.length - 1]; };
  const basic = EMOC_HOSP_META.findIndex((m) => m.tier === 'basic');
  const L = [...Array.from({ length: 12 }, () => put(0, '', 0)), put(basic, 'trauma', 1)];
  o.stay = L.every((p) => hospPtGone(p) === null);
  for (const p of L) { S.t = p.pl[p.pl.length - 1][1] + 1; const g = hospPtGone(p); if (hospPtCur(p) || !g) o.stay = false; else how.add(g.how); }
  o.how = [...how].sort().join() === 'home,ward,xfer';
  S.t = T0; S.hospPt = [];
  // 特搜醫療組不找軍醫院，榮總會接；軍醫院沒有 DMAT 與特搜背包，有野戰外科庫房
  o.usar = ['陸軍港都總醫院', '國軍左屯總醫院'].every((n) => at(n) >= 0 && !medPartner(n)) && medPartner('港都榮總') && HOSP.filter((H) => medPartner(H.n)).length > 8;
  const tags = (hi) => { const P = hospvPlan(hospLoad(hi)), s = [], G = { ...hospvPen(document.createElement('canvas').getContext('2d'), 14, 1, P.st), T: (x) => s.push(x) };
    hospOffice(G, P.Q, hi, 1); for (const r of P.rooms) hospvRoom(G, r.n, r.x, r.y, r.w, hospLoad(hi), { ct: 0, or: 0, cath: 0, icu: 0, ph: 0 }, 1, () => {}); return s; };
  const a = tags(mir), b = tags(0), c = tags(at('港都榮總'));
  o.bags = !a.includes('DMAT') && !a.includes('特搜') && a.includes('FRST 庫房') && b.includes('DMAT') && b.includes('特搜') && c.includes('DMAT') && c.includes('特搜') && !b.includes('FRST 庫房');
  for (let i = 0; i < HOSP.length; i++) { selHosp = i; drawHospView(); }
  o.pure = RNG_ST === r0 && JSON.stringify(S.units.filter((x) => x !== u)) === JSON.stringify(JSON.parse(u0).filter((x) => x.id !== u.id));
  o.ok = Object.values(o).every(Boolean);
  Object.assign(o, { jumpMax: +jump.toFixed(2), avgR: +(sum / cnt).toFixed(3), kinds: kinds['國軍左屯總醫院'], how: [...how].join() });
  return o;
})()`);
check(
  '81. 急診自行就醫、民間轉院與部隊救護車占床同步 EMOC；治療後上病房、領藥回家或轉院；軍醫院不接特搜',
  flow81.ok,
  flow81,
);
