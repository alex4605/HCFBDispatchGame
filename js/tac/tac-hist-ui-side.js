// 歷史性案件右側面板：指揮兵力、空間動線、醫療後送與無線電分頁（分頁列與下一步建議在 tac-hist-ui.js）
'use strict';
/** 集結區車輛送往各分區的按鈕 */
const tacHistSendBtns = (inc, Bs, u) =>
  Bs.map(
    (B, i) =>
      '<button data-thsend="' +
      u.id +
      ':' +
      i +
      '"' +
      (B.done ? ' disabled' : '') +
      '>→ ' +
      esc(tacHistSecShort(inc, B)) +
      '</button>',
  ).join('');

/** 總指揮請求支援：與一般戰術畫面同一套按鈕（火警升級、車種、警方與斷電、跨縣市）；來的車依「新車先集結」報到 */
function tacHistReinfHTML(inc) {
  const B = tacHistRefBoard(inc),
    H = tacHistEnsure(inc);
  if (!B || !H) return '';
  return (
    '<div class="th-reinf">' +
    tacReinfHTML(inc, B, tacNoFire(B)) +
    '<div class="sub">' +
    (H.stageHold ? '增援到場後先到待命集結區報到，再指派分區。' : '增援到場後直接編入作業區。') +
    '</div></div>'
  );
}
/** 分頁內容；沒有對到的就是「指揮・兵力」 @type {Record<string, (inc: any, H: any, Bs: any[], staged: any[]) => string>} */
const TAC_HIST_TABS = { site: tacHistTabSite, med: tacHistTabMed, rd: tacHistTabRadio };
function tacHistSideHTML(inc) {
  const H = tacHistEnsure(inc);
  tacHistMapEnsure(inc);
  const Bs = tacHistBoards(inc);
  const staged = tacHistStageUnits(inc);
  const medQ = tacHistTotalMedQueue(inc);
  const totVic = Bs.reduce((a, B) => a + (B.vtot || 0), 0);
  const totResc = Bs.reduce((a, B) => a + (B.resc || 0), 0);
  const totTx = Bs.reduce((a, B) => a + (B.tx || 0), 0);
  const totLost = Bs.reduce((a, B) => a + (B.lost || 0), 0);
  const totSq = Bs.reduce((a, B) => a + B.sq.length, 0);
  const doneSecN = Bs.filter((B) => B.done).length;
  const ovPct = Bs.length
    ? Math.round((Bs.reduce((a, B) => a + (B.done ? 1 : Math.max(0, Math.min(1, B.p || 0))), 0) / Bs.length) * 100)
    : 0;
  const polShort = H.map.spaces.filter((s) => s.stations.length > 0 && s.police < tacHistSpacePolNeed(s)).length;
  const hasIcp = !!tacHistSpaceOf(inc, 'icp');
  const hasMed = !!tacHistSpaceOf(inc, 'treat');
  const routeOk = !!(H.routes.metrics.validIn && (H.routes.metrics.validOut || H.routes.metrics.validOut2));
  const routeClash = !!(H.routes.metrics.overlaps && H.routes.metrics.overlaps.length);
  const siteWarn =
    (H.morgue.exposed > 0 ? 1 : 0) + (polShort ? 1 : 0) + (!H.routes.metrics.validOut && !H.evacSide ? 1 : 0);

  const rChip = (ok, warn, ic, lbl, attr) =>
    '<button ' + attr + ' class="th-rchip ' + (ok ? 'ok' : warn ? 'bad' : 'todo') + '">' + ic + ' ' + lbl + '</button>';

  let h =
    '<div class="msheet-hd mob-only"><b>🏛 歷史性案件總指揮</b><button data-tmpane="side">✕ 關閉</button></div>' +
    (inc.train ? trainGoalsHTML(inc, 1) : '') +
    tacHistNextHTML(inc) +
    '<div class="th-hero">' +
    '<div class="th-hero-top"><b>🏛 全戰區指揮進度</b><span>' +
    doneSecN +
    '/' +
    Bs.length +
    ' 區完成 · <b>' +
    ovPct +
    '%</b></span></div>' +
    '<div class="th-pbar"><i style="width:' +
    ovPct +
    '%;background:' +
    (ovPct >= 100 ? '#34d399' : '#f59e0b') +
    '"></i></div>' +
    '<div class="th-kpi">' +
    '<div><i>投入／集結</i><b>' +
    totSq +
    '組' +
    (staged.length ? ' · <em style="color:var(--amb)">🅿' + staged.length + '</em>' : '') +
    '</b></div>' +
    '<div><i>救出／受困</i><b>' +
    totResc +
    '/' +
    totVic +
    '</b></div>' +
    '<div><i>醫療待送</i><b style="color:' +
    (medQ ? 'var(--amb)' : 'var(--grn)') +
    '">' +
    medQ +
    ' · 送' +
    totTx +
    '</b></div>' +
    (totLost
      ? '<div><i>罹難／暫置</i><b style="color:var(--red)">' +
        totLost +
        (H.morgue.exposed ? ' (露' + H.morgue.exposed + ')' : '') +
        '</b></div>'
      : '<div><i>站點已開</i><b>' + H.map.spaces.reduce((a, s) => a + s.stations.length, 0) + ' 處</b></div>') +
    '</div>' +
    '<div class="th-ready">' +
    rChip(hasIcp, false, '🚩', hasIcp ? '指揮' : '缺指揮', hasIcp ? 'data-thstn="icp"' : 'data-thotab="site"') +
    rChip(hasMed, false, '🩺', hasMed ? '醫療' : '缺醫療', hasMed ? 'data-thstn="treat"' : 'data-thotab="site"') +
    rChip(
      routeOk && !routeClash,
      routeClash,
      '🚑',
      routeClash ? '動線衝突' : routeOk ? '動線' : '待劃線',
      'data-thotab="site"',
    ) +
    rChip(!polShort, polShort > 0, '👮', polShort ? '缺警' + polShort : '警力', 'data-thotab="site"') +
    '</div></div>' +
    tacHistOpsAlertsHTML(inc) +
    '<div class="ttabs">' +
    '<button data-thotab="cmd" class="' +
    (H.ovTab === 'cmd' ? 'on' : '') +
    '">指揮・兵力' +
    (staged.length ? '<i>' + staged.length + '</i>' : '') +
    '</button>' +
    '<button data-thotab="site" class="' +
    (H.ovTab === 'site' ? 'on' : '') +
    '">空間・動線' +
    (siteWarn ? '<i>' + siteWarn + '</i>' : '') +
    '</button>' +
    '<button data-thotab="med" class="' +
    (H.ovTab === 'med' ? 'on' : '') +
    '">醫療後送' +
    (medQ ? '<i>' + medQ + '</i>' : '') +
    '</button>' +
    '<button data-thotab="rd" class="' +
    (H.ovTab === 'rd' ? 'on' : '') +
    '">無線電</button></div><div class="ttabc">';

  h += (TAC_HIST_TABS[H.ovTab] || tacHistTabCmd)(inc, H, Bs, staged);
  h += '</div>';
  return h;
}
