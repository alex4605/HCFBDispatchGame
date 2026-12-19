// @ts-check
// 戰術指揮：歷史性案件模式介面（頂列分區與站點頁籤、指揮權橫幅、總覽側欄、手拉站點調色盤、路線繪製、集中醫療與按鈕分派）
'use strict';

// ===== 頂列分區、總指揮與已設站點頁籤（歷史性案件統一呈現） =====
function tacHistTabsHTML(inc) {
  const H = tacHistEnsure(inc);
  const Bs = tacHistBoards(inc);
  if (!H || !Bs.length) return '';
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const stgN = tacHistStageUnits(inc).length;
  const medQ = typeof tacHistTotalMedQueue === 'function' ? tacHistTotalMedQueue(inc) : 0;
  const isOv = H.view === 'ov';
  const isStn = H.view === 'stn';
  const lowLogi = H.logi && Math.min(H.logi.air, H.logi.med, H.logi.rehab) <= 25;
  const ovBtn =
    '<button data-thov="1" class="th-ov' +
    (isOv ? ' on' : '') +
    (stgN || lowLogi ? ' has-stg' : '') +
    '" title="切換至歷史性案件總指揮空間總覽：拖放站點至周邊空間、手拉救護路線與調度兵力">' +
    '🏛 總指揮總覽<i>' +
    (stgN
      ? '🅿 集結 ' + stgN + ' 車'
      : lowLogi
        ? '📦 輜重偏低'
        : Bs.length + ' 作業區' + (tacHistLv(H) < 1 ? '・評估中' : '')) +
    '</i></button>';
  const secBtns = Bs.map((B, i) => {
    const left = tacSecLeft(B),
      fire = tacSecFire(B) >= 0.04,
      lk = !!(B.leak && B.leak.on),
      cmd = tacHistCmdOf(inc, B),
      mv = inc.tacS ? tacSecRaw(inc).filter((u) => u.tsec === i && (u.tsecT || 0) > S.t).length : 0,
      pct = B.done ? 100 : Math.round(Math.max(0, Math.min(1, B.p || 0)) * 100);
    const st = [];
    st.push(cmd === 'player' ? '⚔' : '🤖');
    if (fire) st.push('🔥');
    if (lk) st.push('☣');
    if (left > 0) st.push('救' + left);
    st.push(B.sq.length + '組');
    if (mv) st.push('+' + mv);
    const active = !isOv && !isStn && (inc.tacS ? i === inc.tacA : i === 0);
    const barCol = B.mayday ? '#ef4444' : B.done ? '#34d399' : cmd === 'player' ? '#fbbf24' : '#38bdf8';
    return (
      '<button data-tsec="' +
      i +
      '" class="th-sectab' +
      (active ? ' on' : '') +
      (B.done ? ' done' : '') +
      (B.mayday ? ' alert' : '') +
      '" title="' +
      esc(tacHistSecName(inc, B, i)) +
      '（' +
      (cmd === 'player' ? '玩家親自指揮中' : '分區 AI 指揮官代理中') +
      ' · 進度 ' +
      pct +
      '%）">' +
      '<b>' +
      esc(tacHistSecShort(inc, B, i)) +
      '</b><i>' +
      (B.done ? '✓ 完成' : st.join(' ')) +
      (B.mayday ? ' ⚠' : '') +
      '</i><span class="th-tbar"><em style="width:' +
      pct +
      '%;background:' +
      barCol +
      '"></em></span></button>'
    );
  }).join('');

  // 已設置於周邊空間的站點快捷 2D 視圖鈕
  const stnBtns =
    typeof TAC_HIST_STNS !== 'undefined'
      ? TAC_HIST_STNS.filter(
          (st) =>
            ['icp', 'treat', 'treat2', 'rehab', 'stage', 'air', 'family', 'lz'].includes(st.k) &&
            tacHistSpaceOf(inc, st.k),
        )
          .map(
            (st) =>
              '<button data-thstn="' +
              st.k +
              '" class="th-stntab' +
              (isStn && H.stnView === st.k ? ' on' : '') +
              '" title="進入「' +
              st.n +
              '」專屬 2D 俯視圖">' +
              st.ic +
              ' ' +
              st.sh +
              ((st.k === 'treat' || st.k === 'treat2') && medQ ? '<i>' + medQ + '</i>' : '') +
              '</button>',
          )
          .join('')
      : '';

  return (
    '<span class="tsecs th-tsecs">' +
    ovBtn +
    '<span class="th-tsep" aria-hidden="true"></span>' +
    secBtns +
    (stnBtns ? '<span class="th-tsep" aria-hidden="true"></span>' + stnBtns : '') +
    '</span>'
  );
}

// ===== 進入作業區分區板時：側欄頂部指揮權狀態橫幅 =====
function tacHistBannerHTML(inc, B) {
  if (!inc || !inc.hist || inc.hist.view === 'ov' || inc.hist.view === 'stn') return '';
  const i = tacHistIdxOf(inc, B),
    cmd = tacHistCmdOf(inc, B),
    stgN = tacHistStageUnits(inc).length,
    medQ = typeof tacHistTotalMedQueue === 'function' ? tacHistTotalMedQueue(inc) : 0;
  const medSp = typeof tacHistSpaceOf === 'function' ? tacHistSpaceOf(inc, 'treat') : null;
  const medBtn = medSp ? '<button data-thstn="treat">🩺 醫療站' + (medQ ? ' (' + medQ + ')' : '') + '</button>' : '';
  if (cmd === 'ai') {
    return (
      '<div class="th-ban ai">' +
      '<div class="th-ban-t"><b>🤖 分區 AI 指揮官代理中</b><span>純作業區：站點由總覽同步套用，傷患轉送醫療站</span></div>' +
      '<div class="th-ban-b">' +
      '<button data-thtake="' +
      i +
      '" class="th-btn-take">⚔ Take Over 接管</button>' +
      medBtn +
      '<button data-thov="1">🏛 總覽' +
      (stgN ? ' (🅿' + stgN + ')' : '') +
      '</button>' +
      '</div></div>'
    );
  }
  return (
    '<div class="th-ban ply">' +
    '<div class="th-ban-t"><b>⚔ 玩家親自指揮中</b><span>純作業區：站點由總覽同步套用，傷患轉送醫療站</span></div>' +
    '<div class="th-ban-b">' +
    '<button data-thai="' +
    i +
    '">🤖 交回分區 AI</button>' +
    medBtn +
    '<button data-thov="1">🏛 總覽' +
    (stgN ? ' (🅿' + stgN + ')' : '') +
    '</button>' +
    '</div></div>'
  );
}

// ===== 總指揮總覽：右側分頁指揮面板 HTML =====
// 「下一步」卡：總指揮此刻最該做的一件事（分區求援優先；教學關依過關條件順序，實案依指揮站→集結分派→動線→醫療站）
// 回傳 [{ t 標題, w 說明, b 按鈕屬性, bl 按鈕文字, urg 緊急 }]，第一項為下一步
function tacHistNextSteps(inc) {
  const H = tacHistEnsure(inc);
  if (!H) return [];
  const Bs = tacHistBoards(inc);
  const E = typeof tacHistEvEnsure === 'function' ? tacHistEvEnsure(inc) : null;
  const out = [];
  if (E && E.escSec >= 0 && Bs[E.escSec])
    out.push({
      t: tacHistSecName(inc, Bs[E.escSec], E.escSec) + ' 請求支援',
      w: E.escWhy,
      b: 'data-thtake="' + E.escSec + '"',
      bl: '⚔ 接管' + tacHistSecShort(inc, Bs[E.escSec], E.escSec),
      urg: 1,
    });
  const staged = tacHistStageUnits(inc);
  const routeOk = !!(H.routes.metrics.validIn && (H.routes.metrics.validOut || H.routes.metrics.validOut2));
  const firstAi = Bs.findIndex((B) => !B.done && tacHistCmdOf(inc, B) === 'ai');
  // 事故升級：先以一般多分區事故處置，災情達標時建議宣告歷史性案件
  const W = H.want || {};
  let decl = null;
  if (tacHistLv(H) < 1) {
    const ei = tacHistEscInfo(inc);
    decl = {
      t: ei.rec ? '災情擴大：宣告提升為歷史性案件' : '評估是否宣告歷史性案件',
      w:
        '目前 ' +
        ei.secs +
        ' 個分區、受困 ' +
        ei.vic +
        ' 人、集結待命 ' +
        ei.staged +
        ' 車。宣告後市府應變中心開設，可開設氣瓶區、聯訪處、家屬區、遺體暫置處、降落場並申請保安大隊。',
      b: 'data-thlv="1"',
      bl: '📣 宣告歷史性案件',
      urg: ei.rec ? 1 : 0,
    };
    if (ei.rec) out.push(decl);
  }
  const L = inc.train && typeof TRAIN_LV !== 'undefined' ? TRAIN_LV[inc.train - 1] : null;
  if (L && L.histTrain) {
    for (const g of L.goals) {
      if (g[1](inc, inc.tac)) continue;
      const n = g[0];
      const o = { t: n, w: '', b: '', bl: '' };
      if (/後送路線|動線/.test(n)) {
        o.w = '依風向把醫療後送與待命集結分在不同側，救護車才不會和進場車輛交錯。';
        o.b = 'data-thauto="1"';
        o.bl = '🧭 智慧配置（上風分流）';
      } else if (/集結區|待命車輛/.test(n)) {
        o.w = '待命集結區的增援車要分派到分區才會投入搶救。';
        o.b = staged.length ? 'data-thbal="1"' : '';
        o.bl = '⚡ 平衡分派 ' + staged.length + ' 車';
      } else if (/接管|Take Over/.test(n)) {
        o.w = '分區由 AI 指揮官代理中；接管後進入該區戰術板親自指揮。';
        o.b = 'data-thtake="' + Math.max(0, firstAi) + '"';
        o.bl = '⚔ 接管' + tacHistSecShort(inc, Bs[Math.max(0, firstAi)], Math.max(0, firstAi));
      } else if (/指揮站/.test(n)) o.w = '在已接管分區的戰術板 ICS 分頁開設指揮站，並派救助組在瓦礫區架設支撐。';
      else o.w = '各分區持續搶救，留意傷患後送與分區求援。';
      out.push(o);
    }
    if (decl && !decl.urg) out.push(decl);
    return out;
  }
  if (!tacHistSpaceOf(inc, 'icp') && !W.icp)
    out.push({
      t: '開設指揮站',
      w: '選一處上風、出入方便的周邊空間設置指揮站，統籌各分區（作業效率 +15%）。',
      b: 'data-thdrag="icp"',
      bl: '📍 選擇位置',
    });
  if (decl && !decl.urg) out.push(decl);
  if (staged.length)
    out.push({
      t: '分派集結區 ' + staged.length + ' 輛增援車',
      w: '增援車先在待命集結區報到，分派到分區才會投入。',
      b: 'data-thbal="1"',
      bl: '⚡ 平衡分派',
    });
  const vic = Bs.reduce((a, B) => a + (B.vtot || 0), 0),
    tx = Bs.reduce((a, B) => a + (B.tx || 0) + (B.noTx || 0), 0);
  if (vic > tx && !tacHistSpaceOf(inc, 'treat') && !W.treat)
    out.push({
      t: '開設醫療站',
      w: '傷患集中在醫療站處置後再分批後送，避免各分區各自叫車。',
      b: 'data-thdrag="treat"',
      bl: '📍 選擇位置',
    });
  if (!routeOk)
    out.push({
      t: '規劃進出場與後送動線',
      w: '消救進場、救護接駁與後送道分開，減少路口交錯塞車。',
      b: 'data-thauto="1"',
      bl: '🧭 智慧配置',
    });
  if (!out.length && firstAi >= 0)
    out.push({
      t: '各分區由 AI 指揮官代理中',
      w: '現場已就緒。可在地圖分區卡上巡視或接管，並留意輜重與醫療後送。',
      b: '',
      bl: '',
    });
  return out;
}
// 選定空間的勘查／洽借狀態列
function tacHistSvCardHTML(inc, sp) {
  const sv = tacHistSvOf(sp);
  if (sv === 0) {
    return (
      '<div class="th-svrow">❔ 尚未勘查' +
      (sp.indoor || sp.special ? '（需洽詢管理單位）' : '') +
      '<button data-thsv="' +
      sp.id +
      '" class="th-btn-take">🔍 派員勘查（約 ' +
      tacHistSvDur(sp) +
      ' 秒）</button></div>'
    );
  }
  if (sv === 1) {
    const pct = Math.round(((sp.svT || 0) / (sp.svD || 30)) * 100);
    return (
      '<div class="th-svrow">🔍 勘查' +
      (sp.indoor || sp.special ? '／洽借' : '') +
      '中 ' +
      pct +
      '%<div class="th-pbar"><i style="width:' +
      pct +
      '%;background:#38bdf8"></i></div></div>'
    );
  }
  if (sv === 3) return '<div class="th-svrow bad">✕ ' + esc(TAC_HIST_SV_NO[sp.ty] || '管理單位婉拒借用') + '</div>';
  const bld = sp.stations.filter((k) => tacHistRdy(sp, k) < 1);
  return (
    '<div class="th-svrow ok">✓ 已勘查可用' +
    (bld.length
      ? ' · ' +
        bld.map((k) => (tacHistStnMeta(k)?.sh || k) + ' 搭設 ' + Math.round(tacHistRdy(sp, k) * 100) + '%').join('、')
      : '') +
    '</div>'
  );
}
function tacHistNextHTML(inc) {
  const st = tacHistNextSteps(inc);
  const prog = tacHistPhaseProg(inc);
  if (!st.length && !prog.length) return '';
  const s = st[0] || { t: '等待勘查／搭設完成', w: '', b: '', bl: '' };
  return (
    '<div class="th-next' +
    (s.urg ? ' urg' : '') +
    '"><div class="th-next-hd">' +
    (s.urg ? '⚠ 優先處理' : '👉 下一步') +
    '</div><b>' +
    esc(s.t) +
    '</b>' +
    (s.w ? '<span>' + esc(s.w) + '</span>' : '') +
    (s.b ? '<button ' + s.b + ' class="th-btn-take">' + s.bl + '</button>' : '') +
    (st[1] ? '<em>接著：' + esc(st[1].t) + (st.length > 2 ? '（另 ' + (st.length - 2) + ' 項）' : '') + '</em>' : '') +
    (prog.length ? '<div class="th-prog">' + prog.map((x) => '<i>' + esc(x) + '</i>').join('') + '</div>' : '') +
    '</div>'
  );
}
function tacHistSideHTML(inc) {
  const H = tacHistEnsure(inc);
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const Bs = tacHistBoards(inc);
  const staged = tacHistStageUnits(inc);
  const medQ = typeof tacHistTotalMedQueue === 'function' ? tacHistTotalMedQueue(inc) : H.med ? H.med.queue.length : 0;
  const totVic = Bs.reduce((a, B) => a + (B.vtot || 0), 0);
  const totResc = Bs.reduce((a, B) => a + (B.resc || 0), 0);
  const totTx = Bs.reduce((a, B) => a + (B.tx || 0), 0);
  const totLost = Bs.reduce((a, B) => a + (B.lost || 0), 0);
  const totSq = Bs.reduce((a, B) => a + B.sq.length, 0);
  const doneSecN = Bs.filter((B) => B.done).length;
  const ovPct = Bs.length
    ? Math.round((Bs.reduce((a, B) => a + (B.done ? 1 : Math.max(0, Math.min(1, B.p || 0))), 0) / Bs.length) * 100)
    : 0;
  const minLogi = Math.min(H.logi.air, H.logi.med, H.logi.rehab);
  const polShort = H.map.spaces.filter((s) => s.stations.length > 0 && s.police < tacHistSpacePolNeed(s)).length;
  const hasIcp = !!tacHistSpaceOf(inc, 'icp');
  const hasMed = !!tacHistSpaceOf(inc, 'treat');
  const routeOk = !!(H.routes.metrics.validIn && (H.routes.metrics.validOut || H.routes.metrics.validOut2));
  const routeClash = !!(H.routes.metrics.overlaps && H.routes.metrics.overlaps.length);
  const siteWarn =
    (H.morgue.exposed > 0 ? 1 : 0) +
    (minLogi <= 25 ? 1 : 0) +
    (polShort ? 1 : 0) +
    (!H.routes.metrics.validOut && !H.evacSide ? 1 : 0);

  const rChip = (ok, warn, ic, lbl, attr) =>
    '<button ' + attr + ' class="th-rchip ' + (ok ? 'ok' : warn ? 'bad' : 'todo') + '">' + ic + ' ' + lbl + '</button>';

  let h =
    '<div class="msheet-hd mob-only"><b>🏛 歷史性案件總指揮</b><button data-tmpane="side">✕ 關閉</button></div>' +
    (inc.train && typeof trainGoalsHTML === 'function' ? trainGoalsHTML(inc, 1) : '') +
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
      : '<div><i>輜重最低</i><b style="color:' +
        (minLogi <= 25 ? 'var(--red)' : minLogi <= 50 ? 'var(--amb)' : 'var(--grn)') +
        '">' +
        Math.round(minLogi) +
        '%</b></div>') +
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
    rChip(minLogi > 40, minLogi <= 25, '📦', minLogi <= 25 ? '輜重低' : '輜重', 'data-thotab="site"') +
    '</div></div>' +
    (typeof tacHistOpsAlertsHTML === 'function' ? tacHistOpsAlertsHTML(inc) : '') +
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

  if (H.ovTab === 'site') {
    const B0 = tacHistRefBoard(inc);
    const w = B0 && typeof tacOWind === 'function' ? tacOWind(B0) : { nm: '無風' };
    const up = B0 && typeof tacUpSide === 'function' ? tacUpSide(B0) : null;
    const M = H.map;
    const R = H.routes;
    const clash = H.morgue.open && H.zones.media === H.zones.morgue;

    h +=
      '<div class="th-wbox"><div><b>🧭 風向：' +
      esc(w.nm) +
      '</b>' +
      (up ? '<span>建議上風側：' + TAC_SDN[up] + '側（或選室內空間）</span>' : '') +
      '</div></div>';

    if (M.selStn || R.mode) {
      const modeLbl = M.selStn
        ? '📍 放置模式：請點地圖綠色空間設「' + esc(tacHistStnMeta(M.selStn)?.n || M.selStn) + '」'
        : '🚦 繪線模式：點兩處道路格自動連接（' +
          (R.mode === 'fireIn' ? '消救進場' : R.mode === 'in' ? '救護進場' : R.mode === 'out2' ? '後送②' : '後送①') +
          '）';
      const cancelAttr = M.selStn ? 'data-thdrag="' + M.selStn + '"' : 'data-thrmode="' + R.mode + '"';
      h +=
        '<div class="th-modebar"><span>' +
        modeLbl +
        '</span><button ' +
        cancelAttr +
        ' class="th-mini">取消</button></div>';
    }

    // 1) 可手拉戰區站點調色盤（雙欄精簡卡片，拖放至左側沙盤空間，或點選站點再點空間）
    h += '<div class="hd mt">ICS 關鍵站點配置（拖曳或點選放置）</div><div class="th-palette">';
    const Wp = H.want || {};
    if (tacHistLv(H) < 1)
      h +=
        '<div class="th-lockbar">🔒 目前為一般多分區事故：先開設指揮站、集結區、醫療站、照護區；其餘站點須<button data-thlv="1" class="th-mini">📣 宣告歷史性案件</button>後開設</div>';
    for (const st of TAC_HIST_STNS) {
      const sp = tacHistSpaceOf(inc, st.k);
      const isSel = M.selStn === st.k;
      const lock = tacHistLocked(H, st.k);
      const rdy = sp ? tacHistRdy(sp, st.k) : 1;
      const wSp = !sp && Wp[st.k] ? M.spaces.find((s) => s.id === Wp[st.k].sp) : null;
      const stTxt = sp
        ? esc(sp.name) + (rdy < 1 ? ' · 搭設 ' + Math.round(rdy * 100) + '%' : '（' + TAC_SDN[sp.side] + '）')
        : wSp
          ? '預定 ' + esc(wSp.name) + ' · 勘查中'
          : lock
            ? '🔒 宣告後開設'
            : '未設置 · 點選';
      h +=
        '<div class="th-drag-item' +
        (sp ? ' placed' : '') +
        (lock ? ' lock' : '') +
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

    // 2) 分層消救進場／救護接駁／雙後送動線規劃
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

    // 2.5) 警力隨時間增援＋申請交通隊／保安大隊／義交
    const P = typeof tacHistPolSupEnsure === 'function' ? tacHistPolSupEnsure(inc) : null;
    const tCaps = typeof tacHistTrafficCaps === 'function' ? tacHistTrafficCaps(inc) : null;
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
        (P.reqTrafficCd > 0
          ? '🚦 交通隊（' + Math.ceil(P.reqTrafficCd) + ' 秒）'
          : '🚦 交通隊 ' + P.reqTrafficN + '/3') +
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

    // 3) 選定周邊空間詳細參數與警力管制調整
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

    // 5) 戰區輜重與後勤補給
    const L = H.logi;
    const bar = (ic, lb, val, note) => {
      const col = val <= 20 ? '#ef4444' : val <= 45 ? '#f59e0b' : '#34d399';
      return (
        '<div class="th-lrow"><div class="th-lhd"><span>' +
        ic +
        ' ' +
        lb +
        '</span><b style="color:' +
        col +
        '">' +
        Math.round(val) +
        '%</b></div><div class="th-lbar"><i style="width:' +
        Math.round(val) +
        '%;background:' +
        col +
        '"></i></div><div class="sub">' +
        note +
        '</div></div>'
      );
    };
    const hasAir = Bs.some((B) => B.st && B.st.air);
    const ld = typeof tacHistLogiDist === 'function' ? tacHistLogiDist(inc) : null;
    h +=
      '<div class="hd mt">📦 氣瓶暨輜重搬運存量（距離不可過遠）</div><div class="th-card">' +
      bar(
        '🫧',
        '備用氣瓶（SCBA）',
        L.air,
        hasAir
          ? '輜重區至作業區：距離 ' + (ld ? ld.toCore.d + ' 格（' + ld.toCore.lbl + '）' : '自動灌充')
          : '未設氣瓶暨輜重區時換瓶消耗存量',
      ) +
      bar(
        '🩺',
        '大傷醫療耗材',
        L.med,
        ld && ld.airSp && ld.medSp
          ? '搬運至醫療站：距離 ' + ld.toMed.d + ' 格（' + ld.toMed.lbl + (ld.toMed.far ? ' ⚠ 過遠' : '') + '）'
          : '止血帶／氧氣／輸液（醫療站穩傷消耗）',
      ) +
      bar(
        '🥤',
        '飲水與體力補給',
        L.rehab,
        ld && ld.airSp && ld.rehSp
          ? '搬運至照護區：距離 ' + ld.toRehab.d + ' 格（' + ld.toRehab.lbl + (ld.toRehab.far ? ' ⚠ 過遠' : '') + '）'
          : '後勤照護區人員輪休恢復消耗',
      ) +
      '<button data-thsup="1" class="th-btn-take" style="width:100%;margin-top:4px"' +
      (L.reqT > 0 ? ' disabled' : '') +
      '>' +
      (L.reqT > 0 ? '🚚 補給車前往中（剩 ' + Math.ceil(L.reqT) + ' 秒）' : '🚚 請求後勤輜重補給車（補滿 100%）') +
      '</button></div>';
  } else if (H.ovTab === 'med') {
    // 分頁 3：門口二次檢傷、紅黃綠區醫療官整理患者卡、後送官併車與順位排程
    const medSp = tacHistSpaceOf(inc, 'treat');
    h +=
      '<div class="th-card">' +
      '<div class="th-chd"><b>🩺 集中醫療站與後送排程</b>' +
      (medSp
        ? '<button data-thstn="treat" class="th-btn-take">進入 2D 視圖</button>'
        : '<span style="color:var(--amb)">尚未於地圖設站</span>') +
      '</div>' +
      '<div class="sub">作業區傷患先經門口二次檢傷，再由紅／黃／綠區醫療官照護，並由後送官規劃順位與同車併載。</div></div>' +
      (typeof tacHistMedOfficersHTML === 'function' ? tacHistMedOfficersHTML(inc) : '');
  } else if (H.ovTab === 'rd') {
    h += '<div class="hd mt">全戰區無線電通聯</div><div class="tlog" style="max-height:none">';
    for (const l of inc.log.slice(-35).reverse())
      h += '<div class="' + (l.w === '台' ? 'lt' : l.w === '民' ? 'lm' : 'lf') + '">' + esc(l.s) + '</div>';
    h += '</div>';
  } else {
    // 分頁 1：指揮・兵力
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
        esc(tacHistSecShort(inc, B, i)) +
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

    // Staging Area 待命集結區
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
          Bs.map(
            (B, i) =>
              '<button data-thsend="' +
              u.id +
              ':' +
              i +
              '"' +
              (B.done ? ' disabled' : '') +
              '>→ ' +
              esc(tacHistSecShort(inc, B, i)) +
              '</button>',
          ).join('') +
          '</div></div>';
      }
      h += '</div>';
    } else {
      h +=
        '<div class="sub">目前待命集結區無車輛。新抵達的增援車將自動於此報到，或可自下方作業區調回車輛重新編組。</div>';
    }
    if (typeof tacHistVolPanelHTML === 'function') h += tacHistVolPanelHTML(inc);

    // 各分區已部署單位（精簡摺疊清單，可調回集結區）
    const totDep = Bs.reduce((a, _B, i) => a + tacHistSecUnits(inc, i).length, 0);
    h +=
      '<details class="th-dep-det"' +
      (totDep <= 6 ? ' open' : '') +
      '><summary class="hd mt">🚒 作業區部署車輛（共 ' +
      totDep +
      ' 車 · 點開可調回集結區）</summary><div class="th-dep">';
    for (let i = 0; i < Bs.length; i++) {
      const B = Bs[i],
        us = tacHistSecUnits(inc, i);
      h +=
        '<div class="th-dep-g"><div class="th-dep-h">' +
        esc(tacHistSecShort(inc, B, i)) +
        '（' +
        us.length +
        ' 車）</div>';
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
    h += '</div></details>';
  }
  h += '</div>';
  return h;
}

// ===== 總指揮總覽：底部精簡指揮列 HTML =====
function tacHistBotHTML(inc) {
  const H = tacHistEnsure(inc);
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const staged = tacHistStageUnits(inc);
  const medQ = H.med ? H.med.queue.length : 0;
  const medSp = tacHistSpaceOf(inc, 'treat');
  const routeTxt = H.routes && H.routes.metrics ? H.routes.metrics.status : '尚未規劃進出場路線';
  return (
    '<div class="th-bot">' +
    '<div class="th-bot-l"><b>🏛 總指揮模式</b><span>' +
    esc('🅿 集結 ' + staged.length + ' 車 · 🚑 ' + routeTxt + ' · 🩺 待送 ' + medQ + ' 名') +
    '</span></div>' +
    '<div class="th-bot-r">' +
    '<button data-thauto="1" title="一鍵依風向與空間參數完成全戰區站點配置與單向救護動線">🧭 智慧配置</button>' +
    (medSp ? '<button data-thstn="treat">🩺 醫療站 2D' + (medQ ? ' (' + medQ + ')' : '') + '</button>' : '') +
    '</div></div>' +
    tacHistMobDockHTML(inc, staged)
  );
}

// 手機版總覽底部觸控 Dock：下一步一行＋進行中進度＋常用四鍵（指揮面板／智慧配置／分派／工具）
function tacHistMobDockHTML(inc, staged) {
  const st = tacHistNextSteps(inc);
  const prog = tacHistPhaseProg(inc);
  const s = st[0];
  const mp = TAC.mPane || '';
  const urg = !!(s && s.urg);
  return (
    '<div class="tmob-dock th-mdock mob-only">' +
    (s
      ? '<div class="th-mnext' +
        (urg ? ' urg' : '') +
        '"><span><i>' +
        (urg ? '⚠' : '👉') +
        '</i>' +
        esc(s.t) +
        '</span>' +
        (s.b ? '<button ' + s.b + '>' + s.bl + '</button>' : '') +
        '</div>'
      : '') +
    (prog.length ? '<div class="th-mprog">' + esc(prog.slice(0, 2).join(' · ')) + '</div>' : '') +
    '<div class="tmob-bar">' +
    '<button data-tmpane="side" class="' +
    (mp === 'side' ? 'on' : '') +
    (urg ? ' alert' : '') +
    '">📋 指揮面板' +
    (urg ? '<b class="bdg urg">!</b>' : '') +
    '</button>' +
    '<button data-thauto="1">🧭 智慧配置</button>' +
    '<button data-thbal="1"' +
    (staged.length ? '' : ' disabled') +
    '>⚡ 分派' +
    (staged.length ? '<b class="bdg">' + staged.length + '</b>' : '') +
    '</button>' +
    '<button data-tmpane="tools" class="' +
    (mp === 'tools' ? 'on' : '') +
    '">⚙ 工具</button>' +
    '</div></div>'
  );
}

// 手機窄螢幕（與 CSS 斷點 820px 一致）
function tacMob() {
  return isPhone();
}

// 歷史性案件按鈕點擊處理（供 tac-view.js 統一分派）
function tacHistClick(inc, D) {
  if (!inc || !inc.tac) return false;
  if (D.thov) {
    tacHistOpenOverview(inc);
    return true;
  }
  if (D.thotab) {
    const H = tacHistEnsure(inc);
    if (H) H.ovTab = D.thotab;
    return true;
  }
  if (D.thstn) {
    if (typeof tacHistOpenStation === 'function') tacHistOpenStation(inc, D.thstn);
    return true;
  }
  if (D.thlv) {
    tacHistDeclare(inc);
    return true;
  }
  if (D.thsv) {
    tacHistSurvey(inc, D.thsv);
    return true;
  }
  if (D.thdrag) {
    const H = tacHistEnsure(inc);
    if (H && tacHistLocked(H, D.thdrag)) {
      const meta = tacHistStnMeta(D.thdrag);
      msg = '「' + (meta ? meta.n : D.thdrag) + '」須宣告歷史性案件後才能開設';
      return true;
    }
    if (H && H.map) {
      H.map.selStn = H.map.selStn === D.thdrag ? null : D.thdrag;
      if (H.routes) H.routes.mode = null;
      // 手機：選好站點就收起面板，讓玩家直接點地圖空間
      if (H.map.selStn && tacMob()) TAC.mPane = '';
      const meta = tacHistStnMeta(D.thdrag);
      msg = H.map.selStn
        ? '已選取「' + (meta ? meta.n : D.thdrag) + '」，請點選地圖上的綠色可設空間或直接拖曳放置'
        : '已取消站點選取';
    }
    return true;
  }
  if (D.thplace) {
    const [stnKey, spId] = String(D.thplace).split(':');
    if (tacHistPlaceStation(inc, stnKey, spId)) {
      const H = tacHistEnsure(inc);
      if (H && H.map) H.map.selStn = null;
    }
    return true;
  }
  if (D.thrm) {
    tacHistRemoveStation(inc, D.thrm);
    return true;
  }
  if (D.thpol) {
    const [spId, dStr] = String(D.thpol).split(':');
    tacHistAdjPolice(inc, spId, +dStr);
    return true;
  }
  if (D.thambmode) {
    if (typeof tacHistSetAmbMode === 'function') tacHistSetAmbMode(inc, D.thambmode);
    return true;
  }
  if (D.thrauto) {
    const H = tacHistEnsure(inc);
    if (H && H.routes && typeof tacHistRouteAutoOne === 'function') {
      H.routes.mode = null;
      H.routes._anchorMode = null;
      tacHistRouteAutoOne(inc, 'out', true);
      if (tacHistSpaceOf(inc, 'treat2')) tacHistRouteAutoOne(inc, 'out2', true);
      tacHistRouteAutoOne(inc, 'in', true);
      tacHistRouteAutoOne(inc, 'fireIn', true);
      tacHistRouteEval(inc);
      msg = '⚡ 已自動補全消救／救護與醫療站後送動線：' + (H.routes.metrics ? H.routes.metrics.status : '');
      tSideH = tBotH = '';
    }
    return true;
  }
  if (D.thtrfa) {
    if (typeof tacHistAutoPostTraffic === 'function') tacHistAutoPostTraffic(inc);
    return true;
  }
  if (D.thpolreq) {
    if (typeof tacHistReqPolSup === 'function') tacHistReqPolSup(inc, D.thpolreq);
    return true;
  }
  if (D.thrmode) {
    const H = tacHistEnsure(inc);
    if (H && H.routes) {
      H.routes.mode = H.routes.mode === D.thrmode ? null : D.thrmode;
      H.routes._anchorMode = null;
      if (H.map) H.map.selStn = null;
      const modeHints = {
        fireIn: '🚒 請點擊起訖道路格（或按住拖曳）規劃【消救進場道】（聯外入口 → 集結區）',
        in: '🚑 請點擊起訖道路格（或按住拖曳）規劃【救護進場／接駁道】（入口／集結 → 醫療站）',
        out: '🏥 請點擊起訖道路格（或按住拖曳）規劃【主醫療站①出場往醫院道】',
        out2: '🏥 請點擊起訖道路格（或按住拖曳）規劃【第二醫療站②出場往醫院道】',
      };
      msg = modeHints[H.routes.mode] || '已結束路線繪製模式';
    }
    return true;
  }
  if (D.thrclr) {
    const H = tacHistEnsure(inc);
    if (H && H.routes) {
      H.routes.fireIn = [];
      H.routes.inbound = [];
      H.routes.outbound = [];
      H.routes.outbound2 = [];
      H.routes.mode = null;
      H.routes._anchorMode = null;
      tacHistRouteEval(inc);
      msg = '已清除全部消救與救護後送動線';
    }
    return true;
  }
  if (D.thmreg !== undefined) {
    tacHistMedRegister(inc, +D.thmreg);
    return true;
  }
  if (D.thmregall) {
    tacHistMedRegAll(inc);
    return true;
  }
  if (D.thmhosp) {
    const [pid, hi] = String(D.thmhosp).split(':').map(Number);
    tacHistMedSetHosp(inc, pid, hi);
    return true;
  }
  if (D.thmpol) {
    tacHistMedSetPolicy(inc, D.thmpol);
    return true;
  }
  if (D.thmtab) {
    const H = tacHistEnsure(inc);
    if (H && H.med) H.med.medTab = D.thmtab;
    return true;
  }
  if (D.thmboost !== undefined) {
    if (typeof tacHistMedBoostTreat === 'function') tacHistMedBoostTreat(inc, +D.thmboost);
    return true;
  }
  if (D.thmord) {
    const [pid, dir] = String(D.thmord).split(':').map(Number);
    if (typeof tacHistMedMoveOrder === 'function') tacHistMedMoveOrder(inc, pid, dir);
    return true;
  }
  if (D.thmpair !== undefined) {
    if (typeof tacHistMedTogglePair === 'function') tacHistMedTogglePair(inc, +D.thmpair);
    return true;
  }
  if (D.thminc !== undefined && typeof tacHistMediaIncPick === 'function') {
    tacHistMediaIncPick(inc, +D.thminc);
    return true;
  }
  if (D.thfam && typeof tacHistFamilyProcess === 'function') {
    tacHistFamilyProcess(inc);
    return true;
  }
  if (D.thlz && typeof tacHistLzCall === 'function') {
    tacHistLzCall(inc, D.thlz);
    return true;
  }
  if (D.thvol && typeof tacHistVolAssign === 'function') {
    const [role, dStr] = String(D.thvol).split(':');
    tacHistVolAssign(inc, role, +dStr);
    return true;
  }
  if (D.thsrole) {
    if (typeof tacHistToggleRoleAll === 'function') tacHistToggleRoleAll(inc, D.thsrole);
    return true;
  }
  if (D.threst) {
    if (typeof tacHistRecallFatigued === 'function') tacHistRecallFatigued(inc);
    return true;
  }
  if (D.thauto) {
    tacHistAutoUpwind(inc);
    return true;
  }
  if (D.thmorg) {
    tacHistToggleMorgue(inc);
    return true;
  }
  if (D.thsup) {
    tacHistReqSupply(inc);
    return true;
  }
  if (D.thpress !== undefined && typeof tacHistPressPick === 'function') {
    tacHistPressPick(inc, +D.thpress);
    return true;
  }
  if (D.thtake !== undefined) {
    tacHistSetCmd(inc, +D.thtake, 'player');
    return true;
  }
  if (D.thai !== undefined) {
    tacHistSetCmd(inc, +D.thai, 'ai');
    return true;
  }
  if (D.thsend) {
    const [uid, sIdx] = String(D.thsend).split(':').map(Number);
    tacHistSendFromStage(inc, uid, sIdx);
    return true;
  }
  if (D.thret !== undefined) {
    tacHistRecallToStage(inc, +D.thret);
    return true;
  }
  if (D.thbal) {
    tacHistBalanceStage(inc);
    return true;
  }
  if (D.thhold) {
    const H = tacHistEnsure(inc);
    if (H) {
      H.stageHold = H.stageHold ? 0 : 1;
      msg = H.stageHold ? '新到增援車輛將先進入待命集結區' : '新到增援車輛將直接編入分區';
      if (!H.stageHold && tacHistStageUnits(inc).length) tacHistBalanceStage(inc);
    }
    return true;
  }
  return false;
}
