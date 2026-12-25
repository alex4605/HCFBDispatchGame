// 歷史性案件右側面板各分頁：空間・動線、醫療後送、無線電、指揮・兵力（分頁列在 tac-hist-ui-side.js）
'use strict';

/** 空間・動線 */
function tacHistTabSite(inc, H) {
  let h = '';
  const B0 = tacHistRefBoard(inc);
  const w = B0 ? tacOWind(B0) : { nm: '無風' };
  const up = B0 ? tacUpSide(B0) : null;
  const M = H.map;
  const R = H.routes;

  // 風向與放置提示共用同一格，拿起站點時面板不會往下跳
  if (M.selStn || R.mode) {
    const modeLbl = M.selStn
      ? '📍 放置「' + esc(tacHistStnMeta(M.selStn)?.n || M.selStn) + '」：請放到地圖上亮綠色的場地'
      : '🚦 繪線模式：點兩處道路格自動連接（' +
        (R.mode === 'fireIn' ? '消救進場' : R.mode === 'in' ? '救護進場' : R.mode === 'out2' ? '後送②' : '後送①') +
        '）';
    const cancelAttr = M.selStn ? 'data-thdrag="' + M.selStn + '"' : 'data-thrmode="' + R.mode + '"';
    h +=
      '<div class="th-wbox th-modebar"><span>' +
      modeLbl +
      '</span><button ' +
      cancelAttr +
      ' class="th-mini">取消</button></div>';
  } else
    h +=
      '<div class="th-wbox"><div><b>🧭 風向：' +
      esc(w.nm) +
      '</b>' +
      (up ? '<span>建議上風側：' + TAC_SDN[up] + '側（或選室內空間）</span>' : '') +
      '</div></div>';

  return (
    h +
    tacHistStnPalette(inc, H) +
    tacHistRoutesCard(inc, H) +
    tacHistPolReqCard(inc, H) +
    tacHistSpaceCard(inc, H) +
    tacHistMorgueCard(H)
  );
}
/** 戰區站點調色盤：拖到沙盤空間，或點選站點再點空間 */
function tacHistStnPalette(inc, H) {
  const M = H.map;
  let h = '';
  h += '<div class="hd mt">ICS 關鍵站點配置（拖曳或點選放置）</div><div class="th-palette">';
  const Wp = H.want || {};
  for (const st of TAC_HIST_STNS) {
    const sp = tacHistSpaceOf(inc, st.k);
    const isSel = M.selStn === st.k;
    const rdy = sp ? tacHistRdy(sp, st.k) : 1;
    const wSp = !sp && Wp[st.k] ? M.spaces.find((s) => s.id === Wp[st.k].sp) : null;
    const stTxt = sp
      ? esc(sp.name) + (rdy < 1 ? ' · 搭設 ' + Math.round(rdy * 100) + '%' : '（' + TAC_SDN[sp.side] + '）')
      : wSp
        ? '預定 ' + esc(wSp.name) + ' · 勘查中'
        : '未設置 · 點選';
    h +=
      '<div class="th-drag-item' +
      (sp ? ' placed' : '') +
      (sp && rdy < 1 ? ' building' : '') +
      (isSel ? ' sel' : '') +
      '" data-thdrag="' +
      st.k +
      '" title="' +
      esc(st.desc + '（按住拖曳至地圖周邊空間，或點擊後再選空間）') +
      '">' +
      '<div class="th-di-l"><b>' +
      st.ic +
      ' ' +
      st.sh +
      '</b><span>' +
      stTxt +
      '</span></div><div class="th-di-r">' +
      (sp || wSp
        ? (sp ? '<button data-thstn="' + st.k + '" class="th-mini on" title="進入專屬 2D 俯視圖">2D</button>' : '') +
          '<button data-thrm="' +
          st.k +
          '" class="th-mini" title="' +
          (sp ? '撤除此站點' : '取消預定') +
          '">✕</button>'
        : '<span class="th-grip">⋮⋮</span>') +
      '</div></div>';
  }
  h += '</div>';

  return h;
}
/** 消救進場／救護接駁／雙後送的動線規劃 */
function tacHistRoutesCard(inc, H) {
  const M = H.map;
  const R = H.routes;
  let h = '';
  const evM = tacHistEvacMult(inc);
  const hasMed2 = !!tacHistSpaceOf(inc, 'treat2');
  const evSpdTxt =
    evM < 1
      ? '後送加速 +' + Math.round((1 / evM - 1) * 100) + '%'
      : evM > 1
        ? '⚠ 交錯擁擠減速 ' + Math.round((evM - 1) * 100) + '%'
        : '標準速度';
  const fireM = R.metrics && R.metrics.fireMult ? R.metrics.fireMult : 1;
  const fireTxt = fireM < 1 ? ' · 消救進場 +' + Math.round((1 / fireM - 1) * 100) + '%' : '';
  const postCnt = R.metrics ? R.metrics.trafficPosts || 0 : 0;
  h +=
    '<div class="hd mt">🚦 分層動線規劃（兩點起訖或拖曳成線）</div>' +
    '<div class="th-card">' +
    '<div class="th-pol-row" style="margin-bottom:5px">' +
    '<button data-thambmode="stage" class="' +
    (R.ambMode !== 'direct' ? 'on' : '') +
    '" title="救護車進場先至集結區報到，再分批接駁醫療站載人離場，防門口塞車">🅿 救護經集結接駁</button>' +
    '<button data-thambmode="direct" class="' +
    (R.ambMode === 'direct' ? 'on' : '') +
    '" title="救護車自進場道直駛醫療站裝載，單站車多時須防擁擠">🏥 救護直達醫療站</button></div>' +
    '<div class="th-route-bar">' +
    '<button data-thrmode="fireIn" class="' +
    (R.mode === 'fireIn' ? 'on' : '') +
    '" title="消救車聯外入口 → 待命集結區（琥珀色）">🚒 消救進場</button>' +
    '<button data-thrmode="in" class="' +
    (R.mode === 'in' ? 'on' : '') +
    '" title="救護車進場／集結接駁 → 醫療站（藍色）">🚑 救護進場</button>' +
    '<button data-thrmode="out" class="' +
    (R.mode === 'out' ? 'on' : '') +
    '" title="主醫療站① → 醫院方向出口（翠綠）">🏥 後送①</button>' +
    (hasMed2
      ? '<button data-thrmode="out2" class="' +
        (R.mode === 'out2' ? 'on' : '') +
        '" title="第二醫療站② → 醫院方向出口（青綠，雙封路分流）">🏥 後送②</button>'
      : '') +
    '</div>' +
    '<div class="th-route-bar" style="margin-top:4px">' +
    '<button data-thrauto="1" class="th-btn-take" title="自動補齊所有已設站點的消救／救護／雙後送動線">⚡ 自動補線</button>' +
    '<button data-thtrfa="1" title="將可用交警與義交自動派駐至交錯與主要路口">🚦 自動派交管</button>' +
    '<button data-thrclr="1">清除動線</button></div>' +
    '<div class="sub" style="margin-top:5px;color:' +
    (R.metrics.overlaps.length
      ? 'var(--red)'
      : R.metrics.validIn && (R.metrics.validOut || R.metrics.validOut2)
        ? 'var(--grn)'
        : 'var(--fg2)') +
    '">' +
    esc(R.metrics.status) +
    ' · ' +
    evSpdTxt +
    fireTxt +
    (postCnt ? ' · 交管 ' + postCnt + ' 處' : '') +
    '</div>' +
    '<div class="sub" style="margin-top:3px">醫院方向：' +
    M.hospExits.map((he) => TAC_SDN[he.side] + '側 ' + esc(he.name) + '(' + he.etaMin + '分)').join(' · ') +
    '</div>' +
    '<div class="sub" style="margin-top:2px">提示：未拉線時直接點擊地圖上任一路口即可派駐／切換交警或義交。</div></div>';

  return h;
}
/** 警力隨時間增援，以及申請交通隊、保安大隊、義交 */
function tacHistPolReqCard(inc, H) {
  let h = '';
  const P = tacHistPolSupEnsure(inc);
  const tCaps = tacHistTrafficCaps(inc);
  if (P && tCaps) {
    const capAll = tacHistPoliceCap(inc);
    const usedAll = tacHistPoliceUsed(H);
    const waveTxt =
      P.autoWaves < 4
        ? '下波轄區自動增援：' + Math.ceil(Math.max(1, P.autoT)) + ' 秒（第 ' + (P.autoWaves + 1) + '/4 波）'
        : '轄區自動增援已全數到位（4/4 波）';
    const pendTxt = P.pending.length
      ? '<div class="sub" style="margin-top:4px;color:var(--amb)">⏳ 增援趕赴中：' +
        P.pending.map((it) => esc(it.lbl) + ' ' + Math.ceil(it.eta) + 's').join(' · ') +
        '</div>'
      : '';
    h +=
      '<div class="hd mt">👮 警力增援與特勤交管調度</div>' +
      '<div class="th-card">' +
      '<div class="th-chd"><b>空間警力 ' +
      usedAll +
      '/' +
      capAll +
      '</b><span>' +
      waveTxt +
      '</span></div>' +
      '<div class="sub" style="margin-top:3px">🚦 交通隊待命 ' +
      tCaps.freeTraffic +
      '/' +
      tCaps.trafficCap +
      ' · 🦺 義交待命 ' +
      tCaps.freeYijiao +
      '/' +
      tCaps.yijiaoCap +
      ' · 🛡 保大 ' +
      P.baoCap +
      ' 組</div>' +
      '<div class="th-route-bar" style="margin-top:5px">' +
      '<button data-thpolreq="traffic"' +
      (P.reqTrafficN >= 3 || P.reqTrafficCd > 0 ? ' disabled' : '') +
      ' title="申請交通警察大隊增援 +2 組交警（徹底化解交錯路口塞車）">' +
      (P.reqTrafficCd > 0 ? '🚦 交通隊（' + Math.ceil(P.reqTrafficCd) + ' 秒）' : '🚦 交通隊 ' + P.reqTrafficN + '/3') +
      '</button>' +
      '<button data-thpolreq="bao"' +
      (P.reqBaoN >= 2 || P.reqBaoCd > 0 ? ' disabled' : '') +
      ' title="申請保安警察大隊增援 +2 組（+4 空間封鎖管制力、穩控家屬與秩序）">' +
      (P.reqBaoCd > 0 ? '🛡 保安大隊（' + Math.ceil(P.reqBaoCd) + ' 秒）' : '🛡 保安大隊 ' + P.reqBaoN + '/2') +
      '</button>' +
      '<button data-thpolreq="yijiao"' +
      (P.reqYijiaoN >= 3 || P.reqYijiaoCd > 0 ? ' disabled' : '') +
      ' title="申請義勇交通警察中隊增援 +3 名（快速到場疏導外圍路口）">' +
      (P.reqYijiaoCd > 0 ? '🦺 義交（' + Math.ceil(P.reqYijiaoCd) + ' 秒）' : '🦺 義交 ' + P.reqYijiaoN + '/3') +
      '</button></div>' +
      pendTxt +
      '</div>';
  }

  return h;
}
/** 選定的周邊空間：容量、曝光與警力管制 */
function tacHistSpaceCard(inc, H) {
  const M = H.map;
  let h = '';
  const selSp = M.spaces.find((s) => s.id === M.selSpace) || M.spaces[0];
  if (selSp) {
    const need = tacHistSpacePolNeed(selSp);
    const cap = tacHistPoliceCap(inc);
    const used = tacHistPoliceUsed(H);
    const ctrlPct = Math.round(tacHistSpaceCtrl(selSp) * 100);
    h +=
      '<div class="hd mt">周邊空間參數與警力管制</div>' +
      '<div class="th-spcard">' +
      '<div class="th-chd"><b>' +
      selSp.ic +
      ' ' +
      esc(selSp.name) +
      '</b><span>' +
      TAC_SDN[selSp.side] +
      '側 · ' +
      (selSp.indoor ? '室內抗煙' : '露天') +
      '</span></div>' +
      '<div class="sub">容量 ' +
      selSp.stations.length +
      '/' +
      selSp.size +
      ' · 曝光' +
      TAC_HIST_EXP_N[selSp.exposure] +
      ' · ' +
      selSp.exits +
      ' 出入口 · 效率 ' +
      ctrlPct +
      '%</div>' +
      tacHistSvCardHTML(inc, selSp) +
      '<div class="sub">' +
      esc(selSp.perk) +
      '</div>' +
      '<div class="sub">可設：' +
      selSp.accepts.map((k) => tacHistStnMeta(k)?.sh || k).join('、') +
      '</div>' +
      '<div class="th-polctl"><span>👮 警力警戒 ' +
      selSp.police +
      '/' +
      need +
      '（全區 ' +
      used +
      '/' +
      cap +
      '）</span><div>' +
      '<button data-thpol="' +
      selSp.id +
      ':-1"' +
      (selSp.police <= 0 ? ' disabled' : '') +
      '>－</button>' +
      '<button data-thpol="' +
      selSp.id +
      ':1"' +
      (used >= cap ? ' disabled' : '') +
      '>＋</button></div></div>' +
      (M.selStn
        ? '<button data-thplace="' +
          M.selStn +
          ':' +
          selSp.id +
          '" class="th-btn-take" style="width:100%;margin-top:5px">將「' +
          esc(tacHistStnMeta(M.selStn)?.n || M.selStn) +
          '」設於此空間</button>'
        : '') +
      '</div>';
  }

  return h;
}
/** 遺體暫時放置處 */
function tacHistMorgueCard(H) {
  let h = '';
  const clash = H.morgue.open && H.zones.media === H.zones.morgue;
  // 4) 遺體暫時放置處狀態
  h +=
    '<div class="hd mt">🕯 遺體暫時放置處（Temporary Morgue）</div>' +
    '<div class="th-card' +
    (H.morgue.exposed > 0 ? ' alert' : H.morgue.open ? ' done' : '') +
    '">' +
    '<div class="th-chd"><b>' +
    (H.morgue.open ? '已搭設隱私圍幕（' + TAC_SDN[H.zones.morgue] + '側）' : '尚未開設') +
    '</b><button data-thmorg="1" class="' +
    (H.morgue.open ? '' : 'th-btn-take') +
    '">' +
    (H.morgue.open ? '撤除' : '開設暫置處') +
    '</button></div>' +
    '<div class="th-meta"><span>已安置 ' +
    H.morgue.bodies +
    ' 名</span>' +
    (H.morgue.exposed
      ? '<span style="color:var(--red);font-weight:700">⚠ 待移置 ' + H.morgue.exposed + ' 名</span>'
      : '<span>無暴露遺體</span>') +
    (clash ? '<span style="color:var(--amb)">⚠ 與聯訪同側</span>' : '') +
    '</div></div>';
  return h;
}
/** 醫療後送：門口二次檢傷、紅黃綠區醫療官整理患者卡、後送官併車與順位排程 */
function tacHistTabMed(inc) {
  let h = '';
  const medSp = tacHistSpaceOf(inc, 'treat');
  h +=
    '<div class="th-card">' +
    '<div class="th-chd"><b>🩺 集中醫療站與後送排程</b>' +
    (medSp
      ? '<button data-thstn="treat" class="th-btn-take">進入 2D 視圖</button>'
      : '<span style="color:var(--amb)">尚未於地圖設站</span>') +
    '</div>' +
    '<div class="sub">作業區傷患先經門口二次檢傷，再由紅／黃／綠區醫療官照護，並由後送官規劃順位與同車併載。</div></div>' +
    tacHistMedOfficersHTML(inc);
  return h;
}
/** 無線電 */
function tacHistTabRadio(inc) {
  let h = '';
  h += '<div class="hd mt">全戰區無線電通聯</div><div class="tlog" style="max-height:none">';
  for (const l of inc.log.slice(-35).reverse())
    h += '<div class="' + (l.w === '台' ? 'lt' : l.w === '民' ? 'lm' : 'lf') + '">' + esc(l.s) + '</div>';
  h += '</div>';
  return h;
}
/** 指揮・兵力 */
const tacHistTabCmd = (inc, H, Bs, staged) =>
  tacHistSecCards(inc, H, Bs) +
  tacHistReinfHTML(inc) +
  tacHistStagingCard(inc, H, Bs, staged) +
  tacHistDeployed(inc, H, Bs);
/** 各作業區：進度、火勢、待救與接管按鈕 */
function tacHistSecCards(inc, H, Bs) {
  let h = '';
  h += '<div class="hd mt">作業區分區指揮官態勢</div><div class="th-list">';
  for (let i = 0; i < Bs.length; i++) {
    const B = Bs[i],
      cmd = tacHistCmdOf(inc, B),
      left = tacSecLeft(B),
      fireP = B.peak > 0 ? Math.round((tacSecFire(B) / Math.max(0.1, B.peak)) * 100) : 0,
      secPct = B.done ? 100 : Math.round(Math.max(0, Math.min(1, B.p || 0)) * 100),
      lk = !!(B.leak && B.leak.on),
      us = tacHistSecUnits(inc, i),
      rubTot = B.sc && B.sc.k === 'collapse' ? B.cells.filter((x) => x.rub && (x.vic > 0 || x.shore)).length : 0,
      rubUn = B.sc && B.sc.k === 'collapse' ? B.cells.filter((x) => x.rub && !x.shore && x.vic > 0).length : 0,
      barCol = B.mayday ? '#ef4444' : B.done ? '#34d399' : cmd === 'player' ? '#fbbf24' : '#38bdf8';
    h +=
      '<div id="thsc' +
      i +
      '" class="th-card ' +
      (B.done ? 'done' : cmd === 'player' ? 'ply' : 'ai') +
      (B.mayday ? ' alert' : '') +
      (H.selSec === i ? ' sel' : '') +
      '">' +
      '<div class="th-chd"><b>' +
      String.fromCharCode(65 + i) +
      ' 區 · ' +
      esc(tacHistSecShort(inc, B)) +
      '</b><span class="th-badge ' +
      (B.done ? 'done' : cmd) +
      '">' +
      (B.done ? '✓ 已完成' : cmd === 'player' ? '⚔ 親自指揮' : '🤖 AI 指揮官') +
      '</span></div>' +
      '<div class="th-sbar"><div class="th-sbar-tr"><i style="width:' +
      secPct +
      '%;background:' +
      barCol +
      '"></i></div><span>' +
      secPct +
      '%</span></div>' +
      '<div class="sub">' +
      esc(tacHistSecName(inc, B, i)) +
      '</div>' +
      '<div class="th-meta">' +
      (fireP > 0 ? '<span>🔥 火勢 ' + fireP + '%</span>' : '') +
      (lk ? '<span style="color:var(--red)">☣ 洩漏中</span>' : '') +
      (rubUn > 0
        ? '<span style="color:var(--amb)">🧱 未支撐 ' + rubUn + ' 處</span>'
        : rubTot > 0
          ? '<span style="color:var(--grn)">🛡 瓦礫已支撐</span>'
          : '') +
      '<span>👥 待救 ' +
      left +
      '</span><span>🚒 ' +
      us.length +
      ' 車 / ' +
      B.sq.length +
      ' 組</span>' +
      (B.mayday ? '<span style="color:var(--red);font-weight:700">🚨 MAYDAY</span>' : '') +
      '</div>' +
      '<div class="th-acts">' +
      '<button data-tsec="' +
      i +
      '">👁 巡視作業區</button>' +
      (cmd === 'ai'
        ? '<button data-thtake="' + i + '" class="th-btn-take">⚔ Take Over 接管</button>'
        : '<button data-thai="' + i + '">🤖 交回 AI</button>') +
      '</div></div>';
  }
  h += '</div>';

  return h;
}
/** 待命集結區的車與分派按鈕 */
function tacHistStagingCard(inc, H, Bs, staged) {
  let h = '';
  h +=
    '<div class="hd mt th-hdrow"><span>🅿 待命集結區（' +
    TAC_SDN[H.stageSide] +
    '側 · ' +
    staged.length +
    ' 車）</span>' +
    '<button data-thhold="1" class="th-mini' +
    (H.stageHold ? ' on' : '') +
    '" title="開啟時，新抵達現場的增援車輛先停靠待命集結區，由總指揮官指派前往分區">' +
    (H.stageHold ? '新車先集結：開' : '新車先集結：關') +
    '</button></div>';
  if (staged.length) {
    h +=
      '<div class="th-stg-top"><button data-thbal="1" class="th-btn-take" style="width:100%">⚡ 一鍵依專長平衡分派全部（' +
      staged.length +
      ' 輛）</button></div><div class="th-stg-list">';
    for (const u of staged) {
      h +=
        '<div class="th-urow"><div class="th-unm"><b>' +
        tacHistVehIc(u.code) +
        ' ' +
        esc(u.cs) +
        '</b><span>' +
        esc((CODE[u.code] && CODE[u.code].n) || u.code) +
        '</span></div><div class="th-ubtns">' +
        tacHistSendBtns(inc, Bs, u) +
        '</div></div>';
    }
    h += '</div>';
  } else {
    h +=
      '<div class="sub">目前待命集結區無車輛。新抵達的增援車將自動於此報到，或可自下方作業區調回車輛重新編組。</div>';
  }

  return h;
}
/** 各分區已部署的車，可調回集結區 */
function tacHistDeployed(inc, H, Bs) {
  let h = '';
  const totDep = Bs.reduce((a, _B, i) => a + tacHistSecUnits(inc, i).length, 0),
    depOn = H.depOn ?? totDep <= 6;
  h +=
    '<div class="hd mt">🚒 作業區部署車輛（共 ' +
    totDep +
    ' 車）<button class="trfold" data-thdep="1" style="float:right">' +
    (depOn ? '▴ 收合' : '▾ 展開') +
    '</button></div>';
  const depBs = depOn ? Bs : [];
  if (depOn) h += '<div class="th-dep">';
  for (let i = 0; i < depBs.length; i++) {
    const B = Bs[i],
      us = tacHistSecUnits(inc, i);
    h +=
      '<div class="th-dep-g"><div class="th-dep-h">' + esc(tacHistSecShort(inc, B)) + '（' + us.length + ' 車）</div>';
    if (!us.length) {
      h += '<div class="sub">尚無車輛部署</div>';
    } else {
      for (const u of us) {
        const why = tacHistCanRecall(inc, u);
        const mv = (u.tsecT || 0) > S.t;
        h +=
          '<div class="th-urow"><span><b>' +
          tacHistVehIc(u.code) +
          ' ' +
          esc(u.cs) +
          '</b>' +
          (mv ? ' <i class="sub">（轉移中）</i>' : '') +
          '</span><button data-thret="' +
          u.id +
          '"' +
          (why ? ' disabled title="' + esc(why) + '"' : ' title="將此單位撤回待命集結區，供重新分派分區"') +
          '>↩ 調回</button></div>';
      }
    }
    h += '</div>';
  }
  if (depOn) h += '</div>';
  return h;
}
