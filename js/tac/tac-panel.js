// 戰術指揮：面板更新（頂列、側欄、小組看板）；側欄內容在 tac-side-tabs.js
'use strict';
/** 側欄：上方概況列固定，下方只產生目前打開的分頁 @param {Incident} inc */
function tacSideHTML(inc) {
  if (inc.hist && inc.hist.view === 'ov') return tacHistSideHTML(inc);
  if (inc.hist && inc.hist.view === 'stn') return tacHistStnSideHTML(inc);
  const B = inc.tac,
    L = tacCapAll(inc, B),
    nf = tacNoFire(B),
    noAcc = !tacAcc(B) && (tacNeedSCBA(B) || B.cells.some((x) => x.rub)),
    hsAll = tacHints(inc, B),
    hs = hsAll && noAcc ? hsAll.filter((x) => !x.startsWith('尚未設置人員管制板')) : hsAll; // 上方已提醒過
  const flow = B.sq.filter((q) => q.line && q.pf > 0).length,
    slots = tacRoleSlots(inc, B),
    ru = Object.values(B.role).filter(Boolean).length,
    showWt = !nf || !!B.chem || flow > 0;
  const TABS = [
    ['ov', '概況', hs && hs.length ? hs.length : ''],
    ...(showWt ? [['wt', '水線', flow + '/' + L]] : []),
    ['ics', 'ICS', Object.keys(B.st).filter((k) => B.st[k]).length + (slots ? ' · ' + ru + '/' + slots : '')],
    ['rd', '無線電', ''],
  ];
  const cur = TABS.some((t) => t[0] === (TAC.tab || 'ov')) ? TAC.tab || 'ov' : 'ov';
  const body =
    cur === 'wt'
      ? tacTabWater(inc, B, L)
      : cur === 'ics'
        ? tacTabIcs(inc, B)
        : cur === 'rd'
          ? tacTabRadio(inc, B, nf)
          : tacTabOverview(inc, B, nf, hs);
  return (
    '<div class="msheet-hd mob-only"><b>📊 現場態勢・ICS・無線電</b><button data-tmpane="side">✕ 關閉</button></div>' +
    tacQuickHTML(inc, B) +
    tacSideHead(inc, B, nf, noAcc) +
    '<div class="ttabs">' +
    TABS.map(
      (t) =>
        '<button data-ttab="' +
        t[0] +
        '"' +
        (cur === t[0] ? ' class="on"' : '') +
        '>' +
        t[1] +
        (t[2] !== '' ? '<i>' + t[2] + '</i>' : '') +
        '</button>',
    ).join('') +
    '</div><div class="ttabc">' +
    body +
    '</div>'
  );
}

function tacUI() {
  const inc = findInc(TAC.id);
  if (!inc || !inc.tac) return;
  const tacEl = $('tac');
  const mp = TAC.mPane || '';
  if (tacEl && tacEl.dataset.mpane !== mp) tacEl.dataset.mpane = mp;
  const a = tacTopHTML(inc),
    w = tacWarnHTML(inc),
    b = tacSideHTML(inc),
    c = tacBotHTML(inc),
    f = mp === 'fleet' ? tacFleetHTML(inc) : '',
    elF = $('tacFleet');
  if (a !== tTopH) {
    tTopH = a;
    morph($('tacTop'), a);
  }
  const elW = $('tacWarn');
  if (w !== tWarnH || (elW && elW.hidden !== !w)) {
    tWarnH = w;
    if (elW) {
      elW.hidden = !w;
      if (w) morph(elW, w);
      else elW.innerHTML = '';
    }
  }
  if (b !== tSideH) {
    tSideH = b;
    morph($('tacSide'), b);
  }
  if (elF && elF.dataset.h !== f) {
    elF.dataset.h = f;
    elF.hidden = !f;
    if (f) morph(elF, f);
  }
  if (c !== tBotH) {
    tBotH = c;
    morph($('tacBot'), c);
  }
}
