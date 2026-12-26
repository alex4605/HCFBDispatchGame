// 「水源」面板的滅火劑：這一案要不要打泡沫、誰能出泡沫、省多少水（全域預設在作戰規則 ROE，用水算式在 js/sim/water-agent.js）
'use strict';

/** 泡沫策略：[設定值, 按鈕, 說明] @type {[string, string, string][]} */
const FOAM_POL = [
  ['auto', '依火種', '油料、化學火用 B 類泡沫；一般火由 CAFS 車出泡沫省水；鋰電池火與還沒斷電的配電設備不打泡沫'],
  ['always', '全程泡沫', '有泡沫的車不管燒什麼都出泡沫；鋰電池火沒有幫助'],
  ['off', '只用清水', '全部打清水：CAFS 不再省水，油料火幾乎壓不下來'],
];
/** 小組的泡沫種類 @param {any} q */
const wagKind = (q) => (q.cafs && q.code !== '機' ? 'CAFS' : '泡沫');

/** B 類原液：車上剩多少、這一案用掉多少錢。A 類很便宜，只列在結案明細 @param {any} inc @param {(a: string, b: string) => string} row */
function foamUseRow(inc, row) {
  const us = onScene(inc).filter((/** @type {any} */ u) => u.st === 'work' && foamCap(u)),
    F = inc.fo,
    oil = !!(F && F.B > 0);
  if (
    !us.length ||
    !(oil || KIND_SET.foam.has(inc.k) || inc.tac.cells.some((/** @type {any} */ x) => wagLiquid(inc.tac, x)))
  )
    return '';
  return (
    row(
      'B 類原液（油料用）',
      us.map((/** @type {any} */ u) => u.cs + ' 剩 ' + Math.round(foamLeft(u)) + ' L').join('、') +
        (inc.fbD ? '；桶裝 ' + tacRS(Math.max(0, inc.fbD - S.t)) + '後到' : ''),
    ) + (oil ? row('這一案已用', Math.round(F.B) + ' L，約 ' + lgWan(F.b)) : '')
  );
}
/** @param {any} inc @param {any} B */
function wagFoamHTML(inc, B) {
  if (B.done || !incWet(inc)) return '';
  const pol = tacRoe(B).foamPolicy || 'auto',
    can = B.sq.filter(tacCanFoam),
    now = can.filter((/** @type {any} */ q) => q.foam && q.line),
    sv = Math.round((1 - wagSave(inc)) * 100),
    P = FOAM_POL.find((p) => p[0] === pol) || FOAM_POL[0],
    row = (/** @type {string} */ a, /** @type {string} */ b) =>
      '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>';
  return (
    '<div class="tfoam"><div class="hd mt">滅火劑（本案）</div><div class="tfoamb">' +
    FOAM_POL.map(
      ([k, n, d]) =>
        '<button data-tfoam="' +
        k +
        '" class="' +
        (k === pol ? 'on' : '') +
        '" aria-pressed="' +
        (k === pol) +
        '" title="' +
        d +
        '">' +
        n +
        '</button>',
    ).join('') +
    '</div><div class="sub">' +
    P[2] +
    '。</div>' +
    row('每條水線用水', '約 ' + Math.round((LPS * WS_LPM * wagSave(inc)) / 10) * 10 + ' L/min') +
    row(
      '能出泡沫',
      can.length ? can.map((/** @type {any} */ q) => q.cs + ' ' + wagKind(q)).join('、') : '現場沒有泡沫車或 CAFS 車',
    ) +
    (can.length
      ? row('正在打泡沫', now.length ? now.map((/** @type {any} */ q) => q.cs).join('、') : '沒有') +
        foamUseRow(inc, row) +
        row('CAFS 省水', sv > 0 ? '整場用水 −' + sv + '%' : pol === 'off' ? '改打清水，不省水' : '沒有')
      : '') +
    '</div>'
  );
}
/** 改這一案的泡沫策略 @param {any} inc @param {any} B @param {string} v @returns {string} 提示 */
function wagFoamSet(inc, B, v) {
  const P = FOAM_POL.find((p) => p[0] === v),
    cfg = tacRoe(B);
  if (!P || cfg.foamPolicy === v) return '';
  cfg.foamPolicy = v;
  tacSyncFoam(B);
  radio(inc, '指揮官', '滅火劑改為「' + P[1] + '」。');
  return '滅火劑改為「' + P[1] + '」：' + P[2] + '。';
}
