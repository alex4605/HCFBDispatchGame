// 局本部 · 執勤戰情室：生涯 KPI、近期每日進線與反應時間趨勢、分隊出勤負荷排行、歷史結案檔案與 AAR 回看
'use strict';
let statsFilter = 'all';

const STATS_FILT = [
  ['all', '全部'],
  ['tac', '戰術 AAR'],
  ['fire', '火警'],
  ['ems', '救護'],
  ['resc', '救助'],
  ['fail', '逾時'],
];

function hqStatsHTML() {
  const st = statsEnsure();
  if (!st) return '<div class="sub">戰情系統尚未初始化。</div>';
  const T = st.tot;
  const total = T.ok + T.fail;
  const rate = total ? Math.round((T.ok / total) * 100) : 100;
  const avgArr = T.arrN ? Math.round(T.arrSum / T.arrN) : 0;
  const heatOn = mapHeatOn;

  let h =
    '<div class="row" style="justify-content:space-between;align-items:center;gap:6px;padding:0 0 6px">' +
    '<span class="sub">彙整全市出勤反應、分隊負荷與戰術結案報告（隨存檔自動保存）</span>' +
    '<button data-mapheat="1" class="' +
    (heatOn ? 'on' : '') +
    '" title="於全市地圖疊加歷史案件熱區分布與高負荷分隊標記">' +
    (heatOn ? '🔥 關閉地圖熱區' : '🗺 顯示案件熱區') +
    '</button></div>';

  // 一、總覽 KPI 卡
  h +=
    '<div class="kv">' +
    '<div><b>累計結案／處理率</b><span class="mono" style="color:' +
    (rate >= 90 ? 'var(--grn)' : rate >= 75 ? 'var(--amb)' : 'var(--red)') +
    '">' +
    T.ok +
    ' 件（' +
    rate +
    '%）</span></div>' +
    '<div><b>平均首車到場</b><span class="mono" style="color:' +
    (!avgArr ? 'var(--fg3)' : avgArr <= 35 ? 'var(--grn)' : avgArr <= 55 ? 'var(--amb)' : 'var(--red)') +
    '">' +
    (avgArr ? avgArr + ' 秒' : '尚無資料') +
    '</span></div>' +
    '<div><b>逾時件數</b><span class="mono" style="color:' +
    (T.fail ? 'var(--red)' : 'var(--grn)') +
    '">' +
    T.fail +
    ' 件</span></div>' +
    '<div><b>戰術指揮場次</b><span class="mono" style="color:var(--blu)">' +
    T.tac +
    ' 場</span></div>' +
    '</div>';

  // 戰術評等分布與案類結構
  h +=
    '<div class="sec-box" style="margin-top:6px">' +
    '<div class="sec-h"><b>案類組成</b><span class="sub">' +
    '火警 ' +
    T.fire +
    ' · 救護 ' +
    T.ems +
    ' · 救助 ' +
    T.resc +
    ' · 其他 ' +
    T.other +
    '</span></div>' +
    (total
      ? '<div class="st-stack">' +
        (T.fire
          ? '<i style="width:' +
            ((T.fire / total) * 100).toFixed(1) +
            '%;background:#e2564f" title="火警 ' +
            T.fire +
            '"></i>'
          : '') +
        (T.ems
          ? '<i style="width:' +
            ((T.ems / total) * 100).toFixed(1) +
            '%;background:#5dcaa5" title="救護 ' +
            T.ems +
            '"></i>'
          : '') +
        (T.resc
          ? '<i style="width:' +
            ((T.resc / total) * 100).toFixed(1) +
            '%;background:#e9a13b" title="救助 ' +
            T.resc +
            '"></i>'
          : '') +
        (T.other
          ? '<i style="width:' +
            ((T.other / total) * 100).toFixed(1) +
            '%;background:#8d8a81" title="其他 ' +
            T.other +
            '"></i>'
          : '') +
        '</div>'
      : '') +
    '<div class="sec-h" style="margin-top:6px"><b>戰術評等紀錄</b><span class="st-grades">' +
    '<b class="stg s">S ' +
    T.s +
    '</b><b class="stg a">A ' +
    T.a +
    '</b><b class="stg b">B ' +
    T.b +
    '</b><b class="stg c">C ' +
    T.c +
    '</b><b class="stg d">D ' +
    T.d +
    '</b></span></div>' +
    '</div>';

  // 二、近期每日執勤趨勢（最近 10 日）
  const days = st.days.slice(0, 10);
  h += '<div class="shopg">近期每日執勤趨勢 <span class="sub">（火警紅・救護綠・救助橘・其他灰）</span></div>';
  if (!days.length) {
    h += '<div class="sub" style="padding:4px 8px">尚無每日結案資料，完成首件勤務後將自動統計。</div>';
  } else {
    const maxD = Math.max(1, ...days.map((d) => d.ok + d.fail));
    h += '<div class="sec-log">';
    /** @type {string[]} */
    const rows = [];
    for (const d of days) {
      const arrD = d.arrN ? Math.round(d.arrSum / d.arrN) : 0;
      const w = (v) => ((v / maxD) * 100).toFixed(1) + '%';
      rows.push(
        '<div class="st-drow">' +
          '<span class="mono st-day">D' +
          d.day +
          '</span>' +
          '<span class="st-dbar">' +
          (d.fire ? '<i style="width:' + w(d.fire) + ';background:#e2564f"></i>' : '') +
          (d.ems ? '<i style="width:' + w(d.ems) + ';background:#5dcaa5"></i>' : '') +
          (d.resc ? '<i style="width:' + w(d.resc) + ';background:#e9a13b"></i>' : '') +
          (d.other ? '<i style="width:' + w(d.other) + ';background:#8d8a81"></i>' : '') +
          '</span>' +
          '<span class="mono st-dmeta">' +
          d.ok +
          '結' +
          (d.fail ? '/<b style="color:var(--red)">' + d.fail + '逾</b>' : '') +
          (arrD ? ' · ' + arrD + 's' : '') +
          '</span></div>',
      );
    }
    h += moreList('stDays', rows, 5, '日');
    h += '</div>';
  }

  // 三、分隊出勤負荷排行（協助決策增購車輛或新設分隊）
  const stRows = [];
  for (let i = 0; i < S.nst; i++) {
    const r = st.st[i];
    if (!r || !r.disp) continue;
    const totU = S.ix && S.ix.bySt[i] ? S.ix.bySt[i].filter((u) => !u.ma && !u.trainee && !u.gone && !u.hq).length : 0;
    const idleU = S.ix ? S.ix.idle[i] || 0 : 0;
    stRows.push({ i, n: SPOT[i].n, disp: r.disp, ok: r.ok || 0, totU, idleU });
  }
  stRows.sort((a, b) => b.disp - a.disp);
  h +=
    '<div class="shopg">分隊出勤負荷排行 <span class="sub">（點選分隊可於地圖定位，輔助增車與擴編決策）</span></div>';
  if (!stRows.length) {
    h += '<div class="sub" style="padding:4px 8px">尚無分隊出勤累計紀錄。</div>';
  } else {
    const maxS = Math.max(1, stRows[0].disp);
    const avgS = stRows.reduce((a, r) => a + r.disp, 0) / stRows.length;
    h += '<div class="sec-log">';
    /** @type {string[]} */
    const rows = [];
    for (const r of stRows.slice(0, 8)) {
      const busy = r.disp >= Math.max(6, avgS * 1.35);
      rows.push(
        '<div class="sec-lr st-srow">' +
          '<span style="flex:1;min-width:0"><b>' +
          esc(ST_FULL[r.n] || r.n + '分隊') +
          '</b> <span class="sub">待命 ' +
          r.idleU +
          '/' +
          r.totU +
          (busy ? ' · <b style="color:var(--amb)">高負荷，建議增車</b>' : '') +
          '</span><span class="hz-bar" style="width:100%"><i style="width:' +
          Math.round((r.disp / maxS) * 100) +
          '%;background:' +
          (busy ? 'var(--amb)' : 'var(--blu)') +
          '"></i></span></span>' +
          '<span class="hz-act"><span class="mono">' +
          r.disp +
          ' 次</span><button data-stfocus="' +
          r.i +
          '" title="將地圖視角移至此分隊">定位</button></span>' +
          '</div>',
      );
    }
    h += moreList('stRows', rows, 4, '個分隊');
    h += '</div>';
  }

  // 用水最多的火警
  const wat = st.wat || [];
  h += '<div class="shopg">用水最多的火警 <span class="sub">（保留前 ' + WU_TOP + ' 件）</span></div>';
  if (!wat.length) h += '<div class="sub" style="padding:4px 8px">尚無用水紀錄，火警結案後會自動統計。</div>';
  else
    h +=
      '<div class="sec-log">' +
      wat
        .map(
          (/** @type {any} */ x) =>
            '<div class="sec-lr st-hrow"><span style="flex:1;min-width:0"><span class="mono sub">D' +
            x.day +
            '</span> <b>' +
            esc(x.nm) +
            '</b><br><span class="sub">' +
            esc(x.addr) +
            ' · 最高 ' +
            wspLpm(x.pk / WS_LPM) +
            ' L/min · ' +
            esc(x.src) +
            (x.tac ? '' : ' · 沒開現場圖') +
            '</span></span><b class="mono" style="color:var(--blu)">' +
            wuTon(x.L) +
            '</b></div>',
        )
        .join('') +
      '</div>';

  // 四、歷史結案檔案與戰術 AAR 回看
  const filtList = st.hist.filter((x) => {
    if (statsFilter === 'all') return true;
    if (statsFilter === 'tac') return !!x.repObj;
    if (statsFilter === 'fail') return !x.ok;
    return x.ck === statsFilter;
  });
  h +=
    '<div class="shopg">歷史結案檔案 <span class="sub">（保留最近 ' +
    STATS_HIST +
    ' 件；戰術案件可隨時重開完整結案報告）</span></div>' +
    '<div class="rfbar" style="margin-bottom:6px">' +
    STATS_FILT.map(([k, lb]) => {
      const cnt =
        k === 'all'
          ? st.hist.length
          : k === 'tac'
            ? st.hist.filter((x) => !!x.repObj).length
            : k === 'fail'
              ? st.hist.filter((x) => !x.ok).length
              : st.hist.filter((x) => x.ck === k).length;
      return (
        '<button data-stfilt="' +
        k +
        '" class="' +
        (statsFilter === k ? 'on' : '') +
        '">' +
        lb +
        ' <span class="mono" style="opacity:.75">' +
        cnt +
        '</span></button>'
      );
    }).join('') +
    '</div>';

  if (!filtList.length) {
    h += '<div class="sub" style="padding:4px 8px">此篩選條件下尚無結案紀錄。</div>';
  } else {
    h += '<div class="sec-log">';
    /** @type {string[]} */
    const rows = [];
    for (const x of filtList.slice(0, 25)) {
      const col = x.ck === 'fire' ? '#e2564f' : x.ck === 'ems' ? '#5dcaa5' : x.ck === 'resc' ? '#e9a13b' : '#8d8a81';
      rows.push(
        '<div class="sec-lr st-hrow">' +
          '<span style="flex:1;min-width:0">' +
          '<span class="mono sub">D' +
          x.day +
          '</span> ' +
          '<span class="tag" style="background:' +
          col +
          ';color:#111">' +
          esc(x.cls) +
          '</span> ' +
          '<b>' +
          esc(x.nm) +
          '</b>' +
          (x.grade ? ' <b class="stg ' + x.grade.toLowerCase() + '">' + x.grade + ' ' + x.avg + '</b>' : '') +
          '<br><span class="sub">' +
          esc(x.addr) +
          (x.arr ? ' · 首車 ' + x.arr + 's' : '') +
          (x.wl ? ' · 用水 ' + wuTon(x.wl) : '') +
          ' · ' +
          (x.ok
            ? '<span style="color:var(--grn)">結案' + (x.repD > 0 ? ' +' + x.repD : '') + '</span>'
            : '<span style="color:var(--red)">逾時 ' + x.repD + '</span>') +
          '</span></span>' +
          '<span class="hz-act">' +
          (x.repObj
            ? '<button data-strep="' + x.id + '" class="on" title="重開此案的完整戰術結案報告">📋 報告</button>'
            : '') +
          '<button data-stloc="' +
          x.x +
          ',' +
          x.y +
          '" title="在地圖定位此案發生地點">⌖</button>' +
          '</span></div>',
      );
    }
    h += moreList('stHist', rows, 6, '件');
    h += '</div>';
  }
  return h;
}
