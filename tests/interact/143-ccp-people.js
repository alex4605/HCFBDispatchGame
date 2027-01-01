// 互動回歸測試 544：傷患集結處（tac-draw-ccp.js）——每一位都畫、放得下、最重的在醫療區
'use strict';

const { check, createAppSandbox } = require('./harness');

const ccp = createAppSandbox({ seed: 9 }).run(`(() => {
  const o = {}, g = document.createElement('canvas').getContext('2d'), sev = ['green', 'yellow', 'red'];
  const pts = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, sev: sev[i % 3], hp: 0.5, t: 0, cont: i % 4 ? 0 : 1 }));
  o.sort = tacCcpSort(pts(7)).map((p) => p.sev[0] + p.id).join() === 'r3,r6,y2,y5,g1,g4,g7';
  // 從 1 人到 80 人都放得下，也不會超出墊子
  o.fit = [[80, 24], [38, 11], [300, 90]].every(([w, h]) => [1, 5, 12, 30, 80].every((n) => { const f = tacCcpFit(n, w, h); return f.nc * f.nr >= n && f.nc * f.L * 1.25 <= w + 0.01 && f.nr * f.L * 2.15 <= h + 0.01; }));
  // 設了醫療區，最重的一位移到擔架上；只有輕傷或沒設站就沒有人
  const B = { st: { treat: {} }, pts: pts(6) };
  o.treat = tacTreatPat(B).id === 3 && tacTreatPat({ st: {}, pts: pts(6) }) === null && tacTreatPat({ st: { treat: {} }, pts: [pts(1)[0]] }) === null && tacTreatPat(undefined) === null;
  const lie = civLie, fig = tacCivFig; let nl = 0, nf = 0;
  civLie = (...a) => { nl++; return lie(...a); }; tacCivFig = (...a) => { nf++; return fig(...a); };
  const r0 = RNG_ST, keep = JSON.stringify(B);
  tacCcpPeople(g, B, 80, 24, 1);
  o.all = nl === 3 && nf === 2;
  civLie = lie; tacCivFig = fig;
  o.pure = RNG_ST === r0 && JSON.stringify(B) === keep;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('544. 傷患集結處：每一位都看得到、依輕重排、最重的在醫療區擔架上', ccp.ok, ccp);
