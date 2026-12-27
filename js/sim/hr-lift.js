// 搬運設備普及度：電動擔架、舉升器、爬梯機依全市救護車的配備比例加隊員健康；
// 搬運腰傷看出勤那輛車的配備。沒有配備時不多抽亂數，模擬結果不變
'use strict';

/** 每種配備：全市都裝時加的健康、這輛車少掉的搬運腰傷 @type {Record<string, { hp: number, inj: number }>} */
const HR_LIFT = {
  elec: { hp: 1.5, inj: 0.25 },
  elec_lift: { hp: 3, inj: 0.5 },
  crawler: { hp: 1, inj: 0.1 },
};
/** 會被搬運設備減少的職災原因 */
const LIFT_INJ = '搬運病患下樓時腰部扭傷';

/** 這輛車的搬運設備 @param {any} u */
function hrLiftOf(u) {
  const b = (u && u.cfg && u.cfg.body) || {};
  return [HR_LIFT[b.stretcher], HR_LIFT[b.stairchair]].filter(Boolean);
}
/** 這輛車少掉多少搬運腰傷（0～0.6） @param {any} u */
const hrLiftInj = (u) => hrLiftOf(u).reduce((s, x) => s + x.inj, 0);

/** 全市救護車的配備情形 */
function hrLiftFleet() {
  const r = { n: 0, elec: 0, elec_lift: 0, crawler: 0, hp: 0 };
  for (const u of S.units) {
    const b = u.cfg && u.cfg.body;
    if (!b || !b.stretcher || !fleetCounted(u)) continue;
    r.n++;
    if (b.stretcher in r) r[b.stretcher]++;
    if (b.stairchair === 'crawler') r.crawler++;
  }
  if (r.n) for (const k in HR_LIFT) r.hp += (HR_LIFT[k].hp * r[k]) / r.n;
  return r;
}

/** 人事頁：普及度一行 */
function hrLiftHTML() {
  const r = hrLiftFleet(),
    pct = (/** @type {number} */ v) => ' ' + v + '/' + r.n + ' 輛（' + Math.round((v / (r.n || 1)) * 100) + '%）';
  return (
    '<div class="sub"><b>搬運設備普及度</b>：電動擔架' +
    pct(r.elec + r.elec_lift) +
    '，其中加裝舉升器' +
    pct(r.elec_lift) +
    '；電動履帶爬梯機' +
    pct(r.crawler) +
    '。目前隊員健康 <span class="mono">+' +
    r.hp.toFixed(1) +
    '</span>，依配備比例增加，全市救護車都裝齊為 +' +
    (HR_LIFT.elec_lift.hp + HR_LIFT.crawler.hp) +
    '。有裝的車，搬運腰傷也會減少。到改裝中心加裝。</div>'
  );
}
