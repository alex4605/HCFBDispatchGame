// 災害管理科「後勤整備」：專款、四類庫存、每日撥款與備料天數、最近案件用掉什麼；緊急救護科的醫院補回比例
'use strict';

/** 天數 @param {number} d */
const lgDayTxt = (d) => (d >= 10 ? Math.round(d) : Math.floor(d * 10) / 10) + ' 天份';
/** 一排選項 @param {string} f @param {any[][]} opts [值, 文字, 說明] @param {any} cur */
const lgSeg = (f, opts, cur) =>
  '<div class="ems-seg" style="margin:3px 0 6px">' +
  opts
    .map(
      ([v, n, d]) =>
        '<button data-lgset="' +
        f +
        ':' +
        v +
        '" class="' +
        (v === cur ? 'on' : '') +
        '" aria-pressed="' +
        (v === cur) +
        '"' +
        (d ? ' title="' + d + '"' : '') +
        '>' +
        n +
        '</button>',
    )
    .join('') +
  '</div>';

/** 一種庫存的天數條 @param {string} k */
function lgBarHTML(k) {
  const G = lgEnsure(),
    d = lgDaysOf(k),
    c = d < LG_LOW_D ? 'var(--red)' : d < Math.min(G.days, 10) * 0.6 ? 'var(--amb)' : 'var(--grn)';
  return (
    '<div class="lg-r"><span>' +
    LG_K[k].n +
    '</span><i class="lg-b"><i style="width:' +
    Math.min(100, Math.round((d / Math.max(G.days, d)) * 100)) +
    '%;background:' +
    c +
    '"></i></i><b class="mono" style="color:' +
    c +
    '">' +
    (lgOut(k) ? '用完' : lgDayTxt(d)) +
    '</b><span class="mono sub">' +
    lgWan(lgNeed(k)) +
    '／天</span></div>'
  );
}

/** 後勤整備 */
function lgHTML() {
  const G = lgEnsure(),
    L = G.log.filter((/** @type {any} */ r) => r.day < S.day),
    n = Math.max(1, L.length),
    low = lgLow(),
    avg = (/** @type {(r: any) => number} */ f) =>
      L.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + f(r), 0) / n,
    inSum = (/** @type {any} */ r) =>
      Object.values(r.in).reduce((/** @type {number} */ a, /** @type {any} */ b) => a + b, 0),
    useSum = (/** @type {any} */ r) =>
      Object.values(r.use).reduce((/** @type {number} */ a, /** @type {any} */ b) => a + b, 0);
  let h =
    '<div class="shopg">後勤整備 <span class="sub">（專款只能買耗材）</span></div><div class="sec-box">' +
    '<div class="sec-h"><b>後勤專款</b><span class="mono" style="color:var(--amb);font-size:14px">' +
    lgWan(G.fund) +
    ' <span class="sub">／上限 ' +
    fmtMoney(lgFundCap()) +
    '</span></span></div>' +
    '<div class="sub">議會每天撥 ' +
    lgWan(lgAllot()) +
    '（依分隊規模）' +
    (L.length ? '。近 ' + L.length + ' 天平均進 ' + lgWan(avg(inSum)) + '、用 ' + lgWan(avg(useSum)) : '') +
    '</div>' +
    (low.length
      ? '<div class="note" style="color:var(--amb)">⚠ ' +
        low.map((k) => LG_K[k].n).join('、') +
        '不到 ' +
        LG_LOW_D +
        ' 天份。每天多撥一些，或先提高備料天數；專款用完會由局庫以 ×' +
        LG_EMG +
        ' 的價格緊急採購。</div>'
      : '') +
    Object.keys(LG_K).map(lgBarHTML).join('') +
    '<div class="sub" style="margin-top:6px">每天由局庫撥入</div>' +
    lgSeg(
      'xfer',
      LG_XFER.map((v) => [v, v ? v + ' 萬' : '不撥']),
      G.xfer,
    ) +
    '<div class="sub">庫存備幾天份</div>' +
    lgSeg(
      'days',
      LG_DAYS.map((v) => [v, v + ' 天']),
      G.days,
    ) +
    '<div class="sub">B 類泡沫原液買哪一種</div>' +
    lgSeg(
      'foam',
      ['car', 'arafff', 'afff'].map((k) => [k, LG_FOAM[k].n, LG_FOAM[k].d]),
      G.foam,
    ) +
    '<div class="sub">' +
    LG_FOAM[G.foam].d +
    '。</div>' +
    foldTip(
      'lgRule',
      '用完會怎樣',
      LG_GRP.map((g) => g[0] + '：' + g[2]).join('；') + '。局庫也沒錢採購時才會真的用完，車輛照樣能出勤。',
    ) +
    '</div>';
  if (G.cases.length)
    h +=
      '<div class="sec-log">' +
      moreList(
        'lgCases',
        G.cases.map(
          (/** @type {any} */ c) =>
            '<div class="sec-lr"><span>第 ' +
            c.day +
            ' 日 · <b>' +
            esc(c.n) +
            '</b> <span class="sub">' +
            esc(c.t.join('、')) +
            '</span></span><span class="mono">' +
            lgWan(c.sum) +
            '</span></div>',
        ),
        2,
        '件',
      ) +
      '</div>';
  return h;
}

/** 緊急救護科：醫院補回比例與醫療耗材用量 */
function lgMedHTML() {
  const L = lgEnsure().log,
    s = (/** @type {'pt'|'gross'|'back'} */ k) =>
      L.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + r[k], 0),
    pct = Math.round(lgBackRate() * 100);
  return (
    '<div class="shopg">醫療耗材</div><div class="ems-skill"><div class="sub">各急診默契 <b class="mono">' +
    Math.round(syncVal('er')) +
    '</b>，送醫用掉的耗材由醫院補回 <b class="mono" style="color:var(--grn)">' +
    pct +
    '%</b>；拒送與現場宣告死亡的全部自付。近 ' +
    L.length +
    ' 天 ' +
    s('pt') +
    ' 位病人用掉 ' +
    lgWan(s('gross')) +
    '，醫院補回 ' +
    lgWan(s('back')) +
    '。庫存 ' +
    lgDayTxt(lgDaysOf('med')) +
    '。</div></div>'
  );
}
