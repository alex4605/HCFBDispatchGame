// 400：案件到場單位的立繪
'use strict';
const { check, createAppSandbox } = require('./harness');
const r = createAppSandbox({ seed: 8 }).run(`(() => {
  const o = { bad: [] };
  const inc = (x) => Object.assign({ pol: 2, k: 'fire', pm: {} }, x), rtf = (t) => ({ rtf: { pol: [{ tier: t }], threats: [], maxPol: 2, mode: 'x' } });
  const cit = (role) => ({ psych: { health: { role } } });
  const cards = {
    eod: portraitEodHTML(inc({}), null), eodOk: portraitEodHTML(inc({}), { eod: { found: 1, pol: 2, disarm: 1, disarmed: 1 } }),
    epa: portraitEpaHTML(inc({ epa: 3 }), null), pio: portraitPioneerHTML(inc({ pio: 2 })), pioAed: portraitPioneerHTML(inc({ pio: 2, pioAed: 1 })),
    wit: portraitForcedWitnessHTML(inc({ k: 'forced' }), null), witWait: portraitForcedWitnessHTML(inc({ k: 'forced', pol: 1, polT: 9 }), null),
    infantry: portraitMilHTML(inc({}), null, {}), reserve: portraitMilHTML(inc({}), null, { mode: 'reserve' }),
    guard: portraitMilHTML(inc({ id: 4 }), null, { mode: 'guard' }), guardRes: portraitMilHTML(inc({ id: 6 }), null, { mode: 'guard' }),
    maskRes: portraitMilHTML(inc({}), null, { mode: 'reserve', mask: true }), mask: portraitMilHTML(inc({}), null, { mask: true }),
  };
  for (const t of ['patrol', 'swat', 'npasog', 'marine']) cards[t] = portraitRtfHTML(inc({}), rtf(t));
  for (const t of ['nurse', 'school', 'suicide', 'dv']) cards[t] = portraitCitHTML(inc({}), cit(t));
  TCERT_CAST.forEach((c, i) => (cards['tcert' + i] = pkArt('t' + i, tcertSpec(i))));
  // 每一張都畫得完整、彼此不同，狀態改變時圖也跟著變
  const art = Object.entries(cards).map(([k, h]) => { if (/undefined|NaN/.test(h) || !h.includes('pkFc')) o.bad.push(k); return h.replace(/^.*?<svg/s, '<svg').replace(/<\\/svg>.*$/s, ''); });
  o.diff = new Set(art).size === art.length;
  // T-CERT：多數戴安全帽，少數只穿反光背心；同一個里每次都是同一位
  o.hat = TCERT_CAST.filter((c) => c.hat === 'hard').length > TCERT_CAST.length / 2 && TCERT_CAST.some((c) => !c.hat && c.over);
  o.same = tcertCastIdx({ tcertN: '光華里' }) === tcertCastIdx({ tcertN: '光華里', id: 9 });
  // 韌性演練對抗：到場的步兵班與後備步兵班各一張，警察的照舊；沒有警察時不出現警察立繪
  const pol = (...t) => ({ rtf: { pol: t.map((k, i) => ({ tier: k, n: 5 + i, hmmwv: 'open' })), threats: [], maxPol: 4, mode: 'x' } });
  const nm = (...t) => [...new Set([...portraitRtfHTML(inc({ drill: 1 }), pol(...t)).matchAll(/轄區快打警力|陸軍步兵班|後備步兵班(?! *強)|國軍戒護/g)].map((m) => m[0]))];
  o.drill = [nm('patrol', 'infantry'), nm('reserve', 'infantry'), nm('patrol', 'patrol')];
  // 警戒哨立繪只在畫面上真的有國軍路口時出現
  const rd = (id, n) => drillGuardOn({ id, drill: 1, pol: 2, tac: { sd: Object.fromEntries(TAC_SIDES.slice(0, n).map((s) => [s, { road: 1 }])) } });
  o.guard = [rd(4, 1), rd(5, 1), rd(5, 2), rd(4, 0), drillGuardOn({ id: 5, drill: 1, pol: 2 })].join();
  // 圖上的字不超出圖框
  o.fit = emsFitFont('BARIATRIC · 230 KG', 7, 72) < 7 && emsFitFont('ANT STEMI', 7, 72) === 7;
  return o;
})()`);
check('400. 到場單位立繪：每張完整且不重複，T-CERT 多數戴安全帽', !r.bad.length && r.diff && r.hat && r.same, r);
check(
  '401. 韌性演練對抗：步兵班與後備步兵班各有立繪，救護卡長字縮小',
  r.drill[0].includes('陸軍步兵班') &&
    !r.drill[0].includes('後備步兵班') &&
    r.drill[1].includes('國軍戒護') &&
    r.drill[1].includes('後備步兵班') &&
    !r.drill[1].includes('轄區快打警力') &&
    r.drill[2].length === 1 &&
    r.guard === 'true,false,true,false,true' &&
    r.fit,
  r,
);
