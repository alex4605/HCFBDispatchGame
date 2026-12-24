// 戰術指揮面板：頂列（案件摘要、時間、警示）的 HTML
'use strict';
// 面板 HTML
/** @param {Incident} inc */
function tacTopHTML(inc) {
  const B = inc.tac,
    others = S.inc.filter((i) => i !== inc),
    wait = others.filter((i) => !onScene(i).length).length;
  let idle = 0;
  for (const u of S.units) if (u.st === 'idle') idle++;
  const hw = !B.hOK && !B.done && B.peak > 0 && B.p >= 0.5 ? tacHandWhy(inc, B) : [];
  const handHtml =
    (B.hOK && !B.done
      ? '<button data-thand="1" class="hand" title="火勢已撲滅、受困者與傷患都已處置：留轄區分隊一輛幫浦車殘火處理，其餘車輛返隊，回到指揮中心">交給轄區分隊善後</button>'
      : hw.length && hw.length <= 2
        ? '<span class="handw" title="達成全部條件後即可交給轄區分隊善後">善後尚差：' + esc(hw.join('、')) + '</span>'
        : '') +
    (inc.drill && !B.done
      ? '<button data-tabdrill="1" style="border-color:rgba(248,113,113,.65);color:#fecaca;margin-left:4px" title="提前終止本項演習並釋放全部參演車輛返隊（將承受評鑑／議會／媒體代價）">⏹ 終止演習</button>'
      : '');
  return (
    '<b class="tt">' +
    (inc.drill ? '🪖 演習指揮' : inc.hist ? '🏛 歷史性案件' : '⚔ 戰術指揮') +
    '</b>' +
    '<span class="tadr" title="' +
    esc((inc.nm || KIND[inc.k].n) + ' · ' + inc.addr) +
    '">' +
    esc(inc.nm || KIND[inc.k].n) +
    ' · ' +
    esc(inc.addr) +
    '</span>' +
    tacSecTabsHTML(inc) +
    '<span class="chip chip-time" title="自進入戰術指揮起經過的現場時間（場內以約 1:10 模擬；說明、無線電與報告的時間都以現場時間表示）。外部世界時刻：第 ' +
    S.day +
    ' 天 ' +
    gameClock() +
    '"><i>現場</i><b>' +
    tacFmt((S.t - (B.ti ?? (B.ti = S.t))) * TAC_RT) +
    '</b></span>' +
    '<span class="chip chip-prog"><i>進度</i><b>' +
    Math.round(Math.min(1, inc.work / inc.dur) * 100) +
    '%</b></span>' +
    '<span class="chip chip-rep"><i>評鑑</i><b>' +
    Math.round(S.rep) +
    '</b></span>' +
    '<span class="strat">戰略 AI 代理中：其他案件 ' +
    others.length +
    ' 件' +
    (wait ? '（待派 ' + wait + '）' : '') +
    ' · 待命 ' +
    idle +
    ' 車</span>' +
    '<span class="sp"></span><span class="tmsg" title="' +
    esc(msg || '') +
    '">' +
    esc(msg || '') +
    '</span>' +
    '<div class="tt-tools">' +
    '<div class="msheet-hd mob-only"><b>⚙ 戰術工具與速度</b><button data-tmpane="tools">✕ 關閉</button></div>' +
    '<div class="sub mob-only tt-mstrat">現場 ' +
    tacFmt((S.t - (B.ti ?? (B.ti = S.t))) * TAC_RT) +
    ' · 評鑑 ' +
    Math.round(S.rep) +
    ' · 其他案件 ' +
    others.length +
    ' 件' +
    (wait ? '（待派 ' + wait + '）' : '') +
    ' · 待命 ' +
    idle +
    ' 車</div>' +
    '<span class="tspd" title="戰術畫面中 1 秒相當於現實幾秒（場內動作以約 1:10 模擬，倍率 0.3 即 1:3）">時間 1:' +
    TAC_SPDS.map(
      (v) =>
        '<button data-tspd="' +
        v +
        '"' +
        (Math.abs(TAC.spd - v) < 0.001 ? ' class="on"' : '') +
        '>' +
        Math.round(v * 10) +
        '</button>',
    ).join('') +
    '</span>' +
    (B ? tacTicBtn(B) : '') +
    '<button data-tsnd="1"' +
    (SIREN.on && SFX.on ? ' class="on"' : '') +
    ' title="快速開關警笛音效（Hi-Lo／Wail／Yelp）">' +
    (SIREN.on && SFX.on ? '🔊' : '🔇') +
    ' 警笛</button>' +
    '<button data-tsfx="1" title="開啟完整音效與音量設定（119 進線、緊急警報、無線電、警笛）">🎛</button>' +
    (B && B.traf && B.traf.rd
      ? '<button data-troad="1"' +
        (TAC.road ? ' class="on"' : '') +
        ' title="道路配置：拖曳車輛停放位置、選封路範本；再按一次回到救援現場">🛣 道路配置</button>'
      : '') +
    '<button data-tap="1"' +
    (TAC.autoPause ? ' class="on"' : '') +
    ' title="MAYDAY、閃燃、爆燃、結構警告等重大事件時自動暫停">事件暫停</button>' +
    '<button data-troeopen="1" class="mob-only" title="開啟獨立 ROE 作戰規則頁面（本案即時微調／全域預設：41自動開站、幕僚優先序、進門關門、遇門鎖策略）">⚙ ROE</button>' +
    '<button data-thelp="1" title="開啟快捷鍵與操作速查表（按 ?）">?</button>' +
    '<button data-texit="1" class="tt-exit-mob mob-only' +
    (inc.hist && inc.hist.exitArmAt && Date.now() < inc.hist.exitArmAt ? ' arm' : '') +
    '">' +
    (inc.hist && inc.hist.exitArmAt && Date.now() < inc.hist.exitArmAt
      ? '⚠ 再點一次確認返回指揮中心'
      : inc.hist
        ? '返回指揮中心（雙擊確認）'
        : '返回指揮中心（交由 AI 指揮）') +
    '</button>' +
    '</div>' +
    (inc.hist && (inc.hist.view === 'ov' || inc.hist.view === 'stn')
      ? ''
      : '<span class="tspd tfl-ctl"><i class="tfl-lbl">樓層 </i>' +
        tacFlr(B, TAC.vf) +
        ' <button data-tfl="1" title="上一層（]）">▲</button><button data-tfl="-1" title="下一層（[）">▼</button></span>') +
    '<button data-tpause="1">' +
    (paused ? '繼續' : '暫停') +
    '</button>' +
    handHtml +
    '<button data-texit="1" class="tt-exit-desk' +
    (inc.hist && inc.hist.exitArmAt && Date.now() < inc.hist.exitArmAt ? ' arm' : '') +
    '" title="' +
    (inc.hist ? '歷史性案件防誤觸：需雙擊確認才會離開戰區回到指揮中心' : '返回指揮中心（交由 AI 指揮）') +
    '">' +
    (inc.hist && inc.hist.exitArmAt && Date.now() < inc.hist.exitArmAt
      ? '⚠ 再點一次確認返回指揮中心'
      : inc.hist
        ? '返回指揮中心<i class="tt-exit-x">（雙擊）</i>'
        : '返回指揮中心<i class="tt-exit-x">（交由 AI 指揮）</i>') +
    '</button>' +
    '<button data-tmpane="tools" class="mob-only tmob-toolbtn' +
    (TAC.mPane === 'tools' ? ' on' : '') +
    '" aria-label="戰術工具">⋯</button>'
  );
}
/** @param {Incident} inc */
function tacWarnHTML(inc) {
  const B = inc.tac,
    al = tacAlerts(inc, B);
  if (!al.length) return '';
  return al
    .map((a) => '<span class="twi ' + a.lv + '">' + (a.lv === 'crit' ? '🚨 ' : '⚠ ') + esc(a.tx) + '</span>')
    .join('');
}
