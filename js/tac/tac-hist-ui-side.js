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
      esc(tacHistSecShort(inc, B, i)) +
      '</button>',
  ).join('');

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

  if (H.ovTab === 'site') {
    const B0 = tacHistRefBoard(inc);
    const w = B0 ? tacOWind(B0) : { nm: '無風' };
    const up = B0 ? tacUpSide(B0) : null;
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
    const ld = tacHistLogiDist(inc);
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
      tacHistMedOfficersHTML(inc);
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
          tacHistSendBtns(inc, Bs, u) +
          '</div></div>';
      }
      h += '</div>';
    } else {
      h +=
        '<div class="sub">目前待命集結區無車輛。新抵達的增援車將自動於此報到，或可自下方作業區調回車輛重新編組。</div>';
    }
    h += tacHistVolPanelHTML(inc);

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
