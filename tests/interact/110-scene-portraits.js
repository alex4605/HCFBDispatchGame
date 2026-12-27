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
    guard: portraitMilHTML(inc({}), null, { mode: 'guard' }), mask: portraitMilHTML(inc({}), null, { mask: true }),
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
  return o;
})()`);
check('400. 到場單位立繪：每張完整且不重複，T-CERT 多數戴安全帽', !r.bad.length && r.diff && r.hat && r.same, r);
