// 既有分隊擴建的介面：分隊頁面的擴建按鈕與進度、災害管理科的施工清單與可擴建分隊
'use strict';

/** 災害管理科預設列出幾個可擴建的分隊 */
const STN_EXP_ROWS = 8;

/** 擴建後的差異 @param {NonNullable<ReturnType<typeof stnExpPlan>>} P */
const stnExpDiffTxt = (P) =>
  '車位 ' +
  P.cap0 +
  ' → ' +
  P.cap +
  (P.z === 'L' ? '，多一層四樓可設設施' : '') +
  '，每日維護 +' +
  fmtMoney(P.up) +
  '。施工期間照常出勤，車位' +
  (P.z === 'L' ? '與四樓' : '') +
  '完工才啟用。';

/** 施工進度條 @param {{ d0: number, due: number }} o */
const stnExpBar = (o) =>
  '<div class="rb-bar"><i style="width:' + Math.round(newStProg(/** @type {any} */ (o)) * 100) + '%"></i></div>';

/** 分隊頁：擴建按鈕，施工中時是進度 @param {number} si */
function stnExpHTML(si) {
  const e = stnExpWip(si),
    P = stnExpPlan(si);
  if (e)
    return (
      '<div class="ns-wip"><div><b>🏗️ 擴建成' +
      STN_SIZES[e.z].n +
      '分隊</b><span class="sub">第 ' +
      e.due +
      ' 天完工（剩 ' +
      Math.max(0, e.due - S.day) +
      ' 天），完工後車位 ' +
      STN_SIZES[e.z].cap +
      ' 個。施工期間照常出勤</span></div>' +
      stnExpBar(e) +
      '</div>'
    );
  if (!P) return '';
  const why = stnExpWhy(si) || (S.money < P.total ? '經費不足' : ''),
    arm = !why && stnFacArm === si + ':exp';
  return (
    '<div class="ns-facs stn-exp"><button data-stnexp="1"' +
    (arm ? ' class="garm"' : '') +
    (why ? ' disabled' : '') +
    '><b>🏗️ 擴建成' +
    STN_SIZES[P.z].n +
    '分隊</b><span class="mono">' +
    fmtMoney(P.total) +
    '・' +
    P.days +
    ' 天</span><span class="sub">' +
    (why ? '<b>' + why + '。</b>' : '') +
    '造價差額 ' +
    fmtMoney(P.diff) +
    '，施工費 ' +
    fmtMoney(P.fee) +
    '。' +
    stnExpDiffTxt(P) +
    '</span>' +
    (arm ? '<i class="stn-warn">再按一次就動工</i>' : '') +
    '</button></div>'
  );
}

/** 災害管理科：擴建施工中的分隊，以及可以擴建的分隊（車庫越滿越前面），點了開啟分隊頁面 */
function stnExpMgmtHTML() {
  const wip = stnExpWips();
  let h = '<div class="shopg">既有分隊擴建</div>';
  h += wip
    .map((si) => {
      const e = /** @type {{ z: 'M'|'L', d0: number, due: number }} */ (stnExpWip(si));
      return (
        '<div class="ns-wip"><div><b>🏗️ ' +
        stnName(si) +
        '</b><span class="sub">擴建成' +
        STN_SIZES[e.z].n +
        '・第 ' +
        e.due +
        ' 天完工（剩 ' +
        Math.max(0, e.due - S.day) +
        ' 天）</span></div><button data-stngo="' +
        si +
        '">看分隊</button>' +
        stnExpBar(e) +
        '</div>'
      );
    })
    .join('');
  const all = [];
  for (let si = 0; si < S.nst; si++) if (!stnExpWhy(si)) all.push({ si, n: stnParkN(si), cap: stnSlots(si) });
  all.sort((a, b) => a.cap - a.n - (b.cap - b.n) || a.si - b.si);
  if (!all.length) return h + '<div class="sub">目前沒有可以擴建的分隊。</div>';
  const list = UI_FOLD.stnExp ? all : all.slice(0, STN_EXP_ROWS);
  return (
    h +
    '<div class="sub">小型升中型、中型升大型。點分隊看費用與工期，車庫快滿的排前面。</div><div class="ns-list">' +
    list
      .map(
        (o) =>
          '<button data-stngo="' +
          o.si +
          '"><b>' +
          SPOT[o.si].n +
          '</b><span class="sub">' +
          STN_SIZES[stnSize(o.si)].n +
          '・<span' +
          (o.n >= o.cap ? ' class="stn-warn"' : '') +
          '>車位 ' +
          o.n +
          '/' +
          o.cap +
          '</span></span></button>',
      )
      .join('') +
    (all.length > STN_EXP_ROWS
      ? '<button class="more-btn" data-fold="stnExp">' +
        (UI_FOLD.stnExp ? '▴ 收合' : '▾ 其他 ' + (all.length - STN_EXP_ROWS) + ' 個分隊') +
        '</button>'
      : '') +
    '</div>'
  );
}
