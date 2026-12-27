// 分隊頁面的子頁面切換，與「出車・車輛」子頁面：火警編組（一格一格排車種與輛數）、救護車保留人力、配屬車輛
// 「巡視・編制」子頁面在 stn-view.js 與 stn-act.js；編組的規則在 js/sim/hr-station-duty.js
'use strict';

/** 目前的分隊子頁面：visit 巡視・編制、cars 出車・車輛 @type {'visit' | 'cars'} */
let stnPage = 'visit';
/** 正在改車種的那一格（-1 為沒有）；換分隊或換子頁面時收起來 */
let stnStepOpen = -1,
  stnStepOpenSi = -1;

/** 子頁面切換 @param {number} n 配屬車輛數 */
function stnPageSegHTML(n) {
  const b = (/** @type {string} */ k, /** @type {string} */ l) =>
    '<button data-stnpage="' + k + '"' + (stnPage === k ? ' class="on"' : '') + '>' + l + '</button>';
  return '<div class="ems-seg">' + b('visit', '巡視・編制') + b('cars', '出車・車輛（' + n + '）') + '</div>';
}

/** 「出車・車輛」子頁面 @param {number} si @param {Unit[]} us */
function stnCarsHTML(si, us) {
  return (hrPortSi(si) ? '' : stnCfgHTML(si)) + stnUnitsHTML(us);
}

/** 火警編組的操作（data-stnv） */
const STN_STEP_ACTS = new Set(['up', 'dn', 'inc', 'dec', 'del', 'add', 'alt', 'open', 'amb', 'reset']);

/** 一格的車種文字 @param {string[]} c */
const stnStepTxt = (c) => c.map((k) => LB[k] || k).join(' 或 ');

/** @param {string} act @param {number} si @param {string} [arg] @param {string} [code] */
function stnStepAct(act, si, arg, code) {
  if (act === 'open') {
    const same = stnStepOpenSi === si && stnStepOpen === Number(arg);
    stnStepOpen = same ? -1 : Number(arg);
    stnStepOpenSi = si;
    return true;
  }
  if (!stnCfgSet(si, act, arg, code)) return false;
  if (act !== 'alt' && act !== 'inc' && act !== 'dec') stnStepOpen = -1;
  const cfg = stnCfgGet(si);
  msg =
    stnName(si) +
    (act === 'amb'
      ? cfg.amb
        ? '：救護車固定保留一組人'
        : '：救護車照火警編組的順序留人'
      : act === 'reset'
        ? '：火警編組恢復預設'
        : '：火警編組改為 ' + (cfg.steps.map((s) => stnStepTxt(s.c) + '×' + s.n).join(' → ') || '不指定'));
  return true;
}

/** 火警編組：一格一種（或可互相替代的幾種）車、幾輛，照順序留人 @param {number} si */
function stnCfgHTML(si) {
  const V = stnStepView(si),
    C = stnCrew(si),
    kinds = [...stnStepKinds(si).keys()],
    sub = stnSubN(si),
    open = stnStepOpenSi === si ? stnStepOpen : -1;
  const b = (/** @type {string} */ act, /** @type {string|number} */ arg, l, title, /** @type {boolean} */ dis) =>
    '<button data-stnv="' +
    act +
    ':' +
    si +
    ':' +
    arg +
    '" title="' +
    title +
    '" aria-label="' +
    title +
    '"' +
    (dis ? ' disabled' : '') +
    '>' +
    l +
    '</button>';
  let h =
    '<div class="hd">火警出車順序</div><div class="sub">當班 <b>' +
    C.on +
    '</b> 人（清醒 ' +
    C.awake +
    '）· 所有車開滿要 ' +
    hrStationSeats(si) +
    ' 人' +
    (sub ? ' · 役男 ' + sub + ' 名（顧值班台，部分跟救護）' : '') +
    '。人手不夠時照這個順序留人：已經出去的車佔掉自己的那一格，後面的車要先替下一格還在隊的車留一組人。全市沒有別台可派時才會動用。</div><ol class="stn-steps">';
  V.rows.forEach((R, i) => {
    const s = R.s;
    h +=
      '<li><div class="stn-step"><b class="mono">' +
      (i + 1) +
      '</b><button class="stn-step-k" data-stnv="open:' +
      si +
      ':' +
      i +
      '" aria-expanded="' +
      (open === i) +
      '" title="改這一格的車種">' +
      esc(stnStepTxt(s.c)) +
      '\u2060' +
      (open === i ? '▴' : '▾') +
      '</button><span class="stn-step-n">' +
      b('dec', i, '−', '減一輛', s.n <= 1) +
      '<b class="mono">×' +
      s.n +
      '</b>' +
      b('inc', i, '+', '加一輛', s.n >= STN_STEP_N) +
      '</span><span class="stn-step-b">' +
      b('up', i, '▲', '往前排', !i) +
      b('dn', i, '▼', '往後排', i === V.rows.length - 1) +
      b('del', i, '✕', '拿掉這一格', false) +
      '</span></div>';
    if (open === i)
      h +=
        '<div class="stn-step-alt"><span class="sub">這一格可以出（選到的任一種都算）</span>' +
        kinds
          .map(
            (k) =>
              '<button data-stnv="alt:' +
              si +
              ':' +
              i +
              ':' +
              k +
              '" aria-pressed="' +
              (s.c.indexOf(k) >= 0) +
              '"' +
              (s.c.indexOf(k) >= 0 ? ' class="on"' : '') +
              '>' +
              esc(LB[k] || k) +
              '</button>',
          )
          .join('') +
        '</div>';
    h +=
      '<div class="sub stn-step-u">' +
      (R.us.length
        ? R.us.map((u) => esc(u.cs) + (stnStepOut(u) ? '（出勤中）' : '')).join('、')
        : '<span class="stn-warn">目前沒有車可出</span>') +
      (R.us.length && R.us.length < s.n ? '<span class="stn-warn">　還少 ' + (s.n - R.us.length) + ' 輛</span>' : '') +
      (R.us.some((u) => !stnStepOut(u)) && !R.ok ? '<span class="stn-warn">　當班人力開不到這一格</span>' : '') +
      '</div></li>';
  });
  h += '</ol>';
  if (V.rows.length < STN_STEP_MAX && kinds.length)
    h +=
      '<div class="stn-cfg stn-add"><span class="sub">加一格</span>' +
      kinds.map((k) => b('add', k, '+ ' + esc(LB[k] || k), '在最後加一格' + esc(LB[k] || k), false)).join('') +
      '</div>';
  if (V.rest.length)
    h +=
      '<div class="sub">沒排進順序：' + V.rest.map((u) => esc(u.cs)).join('、') + '。等上面的車都出去了才輪到。</div>';
  h += '<div class="stn-cfg">';
  if (kinds.indexOf('91') >= 0)
    h +=
      '<button data-stnv="amb:' +
      si +
      '"' +
      (V.amb ? ' class="on"' : '') +
      '>🚑 救護車保留人力：' +
      (V.amb ? '固定保留' : '照順序') +
      '</button>';
  if (V.set) h += '<button data-stnv="reset:' + si + '">恢復預設</button>';
  h += '</div>';
  if (kinds.indexOf('91') >= 0)
    h +=
      '<div class="sub">' +
      (V.amb
        ? '不管排在第幾格，一律先替一台救護車留人。'
        : '救護人員可兼火警，輪到救護車那一格才替它留人；沒排進順序就不留。') +
      '救護車自己出勤時不受順序限制。</div>';
  return h;
}

/** 配屬車輛 @param {Unit[]} us */
function stnUnitsHTML(us) {
  let h = '<div class="hd mt">配屬車輛（' + us.length + '）</div><div class="stn-units">';
  for (const u of us) {
    const cond = fleetCond(u);
    h +=
      '<div class="stn-u ' +
      stnUnitWhere(u) +
      '"><b>' +
      esc(u.cs) +
      '</b><span>' +
      esc((CODE[u.code] && CODE[u.code].n) || u.code) +
      '</span><span class="stn-st">' +
      stnUnitState(u) +
      '</span><span class="mono stn-cond' +
      (cond < 40 ? ' bad' : cond < 60 ? ' mid' : '') +
      '">車況 ' +
      Math.round(cond) +
      '</span>' +
      stnUnitBtns(u) +
      '</div>';
  }
  return h + '</div>';
}
