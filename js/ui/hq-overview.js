// 局本部總覽：科室按鈕、指標、議會與新分隊預覽
'use strict';

/** 會計人事子分頁：acct 會計、hr 人事 */
let hqAhSub = 'acct';

/** 各科辦公室畫面要不要顯示：預設顯示，收起後每一科都收起並記住（只存在這台裝置） */
const HQ_OFFICE_KEY = 'hcfb.hq.office';
let hqOfficeHide = false;
try {
  hqOfficeHide = localStorage.getItem(HQ_OFFICE_KEY) === 'off';
} catch {}
const hqOfficeOn = () => !hqOfficeHide;
function hqOfficeToggle() {
  hqOfficeHide = !hqOfficeHide;
  try {
    localStorage.setItem(HQ_OFFICE_KEY, hqOfficeHide ? 'off' : 'on');
  } catch {}
}
function hqHTML() {
  if (hqTab === 'hr') {
    hqTab = 'acct';
    hqAhSub = 'hr';
  }
  if (hqTab === 'train') hqTab = 'cc';
  const cur = HQ_TABS.find((t) => t[0] === hqTab) || HQ_TABS[0];
  const P = hqPending();
  let body;
  if (stageLocked(hqTab)) body = stageLockHTML(hqTab);
  else if (hqTab === 'cc') body = hqCCHTML();
  else if (hqTab === 'sec') body = hqSecHTML();
  else if (hqTab === 'acct')
    body =
      '<div class="hqtabs" style="grid-template-columns:1fr 1fr;margin-bottom:6px"><button data-hqtab="acct:acct"' +
      (hqAhSub !== 'hr' ? ' class="on"' : '') +
      '>會計</button><button data-hqtab="acct:hr"' +
      (hqAhSub === 'hr' ? ' class="on"' : '') +
      '>人事</button></div>' +
      (hqAhSub === 'hr' ? hqHrHTML() : hqAcctHTML());
  else if (hqTab === 'insp' || hqTab === 'stats') body = hqInspHTML();
  else if (hqTab === 'prev' || hqTab === 'haz' || hqTab === 'fi') body = hqPrevHTML();
  else if (hqTab === 'civil') body = hqCivilFullHTML();
  else if (hqTab === 'ems') body = hqEmsFullHTML();
  else if (hqTab === 'rescue') body = hqRescueHTML();
  else body = hqMgmtHTML();
  const seg = hqSubSegHTML();
  const office =
    hqTab !== 'cc' && hqOfficeOn()
      ? '<div class="ccwrap deptwrap"><canvas id="hqDeptView" width="340" height="220"></canvas></div>'
      : '';
  const quick = [];
  if (P.sec) quick.push('<button class="hqqa" ' + hqDonGo() + '>🎁 捐贈待審 ' + P.sec + '</button>');
  if (P.prev) quick.push('<button class="hqqa" data-hqtab="prev">⚗ 火災預防 ' + P.prev + '</button>');
  if (P.civil) quick.push('<button class="hqqa err" data-hqtab="civil">⚠ 民力危機 ' + P.civil + '</button>');
  if (P.lod) quick.push('<button class="hqqa err" data-hqtab="insp:lod">⚖️ 傷亡調查 ' + P.lod + '</button>');
  if (P.rb) quick.push('<button class="hqqa" data-hqtab="mgmt:new">🏗 重建額度 ' + P.rb + '</button>');
  if (P.sday)
    quick.push(
      '<button class="hqqa sday" data-hqtab="mgmt">🌀 ' +
        (S.sday && S.sday.cur ? '特殊日應變中' : '特殊日預警') +
        '</button>',
    );
  if (councilAsk()) quick.push('<button class="hqqa" data-goplace="council">🗳 議會質詢待回應</button>');
  const inspErr = P.insp - P.lod;
  if (inspErr > 0) quick.push('<button class="hqqa err" data-hqtab="insp:diag">🔎 督察異常 ' + inspErr + '</button>');
  return (
    '<div class="dtop"><div class="row" style="padding:0"><span style="font-size:15px;font-weight:600">🏛️ 港都市政府消防局 · 局本部</span>' +
    '<span class="mono" style="color:var(--amb)">經費 ' +
    fmtMoney(S.money) +
    '</span></div>' +
    (MGMT_TABS.includes(hqTab)
      ? '<div class="mgmtbar">' +
        mgmtRunBtn() +
        '<span class="sub">' +
        (mgmtRun ? '時間照常流逝' : '畫面開啟期間遊戲已暫停') +
        '</span></div>'
      : '') +
    '<div class="sub hq-cur" style="margin-top:2px">' +
    '<b>' +
    cur[1].replace(/（.*/, '') +
    '</b><span class="hq-lk"><button data-stnhq="1" class="trfold">🚒 成德分隊平面圖</button>' +
    (hqTab !== 'cc'
      ? '<button data-hqoffice="1" class="trfold">' + (hqOfficeOn() ? '▴ 收起辦公室' : '▾ 看辦公室') + '</button>'
      : '') +
    '</span></div>' +
    '<div class="hqtabs">' +
    HQ_TABS.map(([k, full, short]) => {
      const cnt =
        k === 'sec'
          ? P.sec
          : k === 'prev'
            ? P.prev
            : k === 'civil'
              ? P.civil
              : k === 'mgmt'
                ? P.mgmt
                : k === 'insp'
                  ? P.insp
                  : 0;
      const bCls = k === 'mgmt' ? 'hqbdg blu' : k === 'insp' || k === 'civil' ? 'hqbdg red' : 'hqbdg';
      const bTxt = k === 'mgmt' ? '!' : String(cnt);
      return (
        '<button class="hqtab' +
        (hqTab === k ? ' on' : '') +
        (cnt && (k !== 'insp' || P.lod) ? ' has-don' : '') +
        '" data-hqtab="' +
        k +
        '" title="' +
        full +
        '">' +
        (stageLocked(k) ? '<span style="opacity:.5">🔒' + short + '</span>' : short) +
        (cnt ? '<span class="' + bCls + '">' + bTxt + '</span>' : '') +
        '</button>'
      );
    }).join('') +
    '</div>' +
    (quick.length ? '<div class="hqqbar"><span class="sub">待辦：</span>' + quick.join('') + '</div>' : '') +
    seg +
    '</div>' +
    // 有子頁面的科室先看內容，俯視圖放最後
    (seg ? body + office : office + body)
  );
}

// 到場時間 KPI 面板（災害管理科）
function hqKpiHTML() {
  const w = kpiSummary(0, 7);
  const L = S.kpi && S.kpi.last;
  let h =
    '<div class="shopg">到場時間 KPI（首車 ' +
    KPI_T +
    ' 秒內，目標 ' +
    Math.round(KPI_GOAL * 100) +
    '%）</div><div class="kpi-box"><div class="sub" style="margin-bottom:4px">每日達成率影響評鑑；首車超過 ' +
    EMS_ARR_STD[3] +
    ' 秒（危急個案 ' +
    EMS_ARR_CRIT[3] +
    ' 秒）的案件，民眾當下就會不滿，直接扣民意。</div>';
  h +=
    '<div class="kpi-row"><span>近 7 天達成率</span><b style="color:' +
    (w.rate >= KPI_GOAL ? 'var(--grn)' : 'var(--red)') +
    '">' +
    (w.n ? Math.round(w.rate * 100) + '%' : '—') +
    '</b><span class="sub">' +
    w.n +
    ' 件 · 平均首車 ' +
    (w.avg || '—') +
    ' 秒 · 跨區支援 ' +
    Math.round(w.crossRate * 100) +
    '%</span></div>';
  if (L && !L.skip)
    h +=
      '<div class="kpi-row"><span>第 ' +
      L.day +
      ' 天結算</span><b>' +
      L.rate +
      '%</b><span class="sub">評鑑 ' +
      (L.dRep >= 0 ? '+' : '') +
      L.dRep +
      '</span></div>';
  if (w.worst && SPOT[w.worst.si])
    h +=
      '<div class="kpi-row"><span>最需補強</span><b>' +
      SPOT[w.worst.si].n +
      '轄區</b><span class="sub">' +
      w.worst.late +
      ' / ' +
      w.worst.n +
      ' 件逾時，' +
      w.worst.cross +
      ' 件靠跨區支援</span></div>';
  h +=
    '<div class="sub">分隊同時能出的車受人力限制，轄區分隊忙線時只能由鄰近分隊跨區支援，首車明顯變慢。每日依前一天達成率調整評鑑；議會每 7 天依上週達成率出週報（達標表揚、未達標質詢）。</div></div>';
  const ask = councilAsk();
  return (
    h +
    cityLinkHTML(
      'council',
      '議會週報',
      ask ? '<span style="color:var(--red)">有質詢待回應，第 ' + ask.due + ' 天前</span>' : '目前沒有待回應的質詢',
    )
  );
}

// 議會質詢週報（顯示在市議會面板）
function hqCouncilHTML() {
  const C = councilEnsure();
  const R = C.cur;
  let h = '<div class="shopg">議會週報</div><div class="kpi-box">';
  if (!R) h += '<div class="sub">每 7 天依上週到場時效出一份週報。</div>';
  else {
    const wn = R.worst && SPOT[R.worst.si] ? SPOT[R.worst.si].n + '轄區' : '';
    h +=
      '<div class="kpi-row"><span>第 ' +
      (R.day - CWK_LEN) +
      '～' +
      (R.day - 1) +
      ' 天</span><b style="color:' +
      (R.good ? 'var(--grn)' : 'var(--red)') +
      '">' +
      R.rate +
      '%</b><span class="sub">' +
      R.n +
      ' 件 · ' +
      R.late +
      ' 件逾時' +
      (R.cross ? ' · ' + R.cross + ' 件跨區支援' : '') +
      (R.far ? ' · 遠送陳情 ' + R.far + ' 件' : '') +
      '</span></div>';
    if (R.good) h += '<div class="sub">議員肯定到場時效（議會關係 +2）；本週提案特別預算金額 ×1.25。</div>';
    else if (!R.ans) {
      h +=
        '<div class="sub" style="margin:3px 0">議員質詢' +
        (wn ? '「' + wn + '到場太慢」' : '到場時效') +
        '，請在第 ' +
        R.due +
        ' 天前回應：</div>';
      for (const o of CWK_OPTS) {
        const dis = (o.k === 'st' && (S.nst >= SPOT.length || C.promise)) || (o.k === 'hp' && !cwkHpOk());
        h +=
          '<button class="hqnewst" data-cwk="' +
          o.k +
          '"' +
          (dis ? ' disabled' : '') +
          '><b>' +
          o.n +
          '</b><br><span class="sub">' +
          o.d +
          '</span></button>';
      }
    } else h += '<div class="sub">已回應：' + (CWK_OPTS.find((o) => o.k === R.ans) || { n: R.ans }).n + '</div>';
  }
  if (C.promise)
    h +=
      '<div class="kpi-row"><span>承諾增設分隊</span><b>第 ' +
      C.promise.due +
      ' 天前</b><span class="sub">任何一個新分隊完工成立即兌現，記得留工期</span></div>';
  return h + '</div>';
}

// 成立新分隊前的效益預覽
function hqNewStPreviewHTML(P) {
  if (!P) return '';
  return (
    '<div class="kpi-box kpi-prev"><div class="kpi-row"><span>預估每日淨收支</span><b style="color:' +
    (P.net > 0 ? 'var(--grn)' : 'var(--red)') +
    '">' +
    (P.net >= 0 ? '+' : '') +
    fmtMoney(P.net) +
    '</b><span class="sub">預算 +' +
    fmtMoney(P.budget) +
    '，人事、加班、車輛、業務費與廳舍維護 -' +
    fmtMoney(P.cost) +
    (P.payback ? '，約 ' + P.payback + ' 天回本' : '，無法回本') +
    '</span></div><div class="kpi-row"><span>近 7 天新轄區案件</span><b>' +
    P.cases +
    ' 件</b><span class="sub">' +
    (P.cases
      ? '平均首車 ' + P.avg + ' 秒，' + P.late + ' 件超過 ' + KPI_T + ' 秒、' + P.cross + ' 件靠跨區支援'
      : '近期這一帶沒有案件紀錄') +
    '</span></div><div class="sub">另會使全市進線量增加約 ' +
    Math.round((1 / Math.max(1, S.nst - (typeof SPAWN_PORT_N === 'number' ? SPAWN_PORT_N : 0))) * 100) +
    '%；評鑑提高時預算倍率也會跟著上升。</div></div>'
  );
}
