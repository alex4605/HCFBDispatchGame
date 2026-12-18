// @ts-check
// 歷史性案件站點 2D 視圖右側面板與底部操作列 HTML（醫療官／後送排程／志工與站點資訊）
'use strict';
// ===== 醫療站右側共用面板：紅／黃／綠區醫療官整理患者卡 ＋ 後送官併車順位排程 =====
function tacHistMedOfficersHTML(inc) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return '';
  const M = H.med;
  const redL = M.queue.filter((p) => p.sev === 'red');
  const yelL = M.queue.filter((p) => p.sev === 'yellow');
  const grnL = M.queue.filter((p) => p.sev === 'green');
  const unregN = M.queue.filter((p) => !p.reg && !(p.cont > 0)).length;
  const ambs = typeof tacHistTransportAmbs === 'function' ? tacHistTransportAmbs(inc) : [];

  let h =
    '<div class="th-spcard">' +
    '<div class="th-chd"><b>🚪 門口二次檢傷官</b><span>檢傷中 ' +
    M.intake.length +
    ' · 已分流 ' +
    M.triOfficer.done +
    '</span></div>' +
    '<div class="sub">覆核升紅 ' +
    M.triOfficer.upgraded +
    ' · 降級 ' +
    M.triOfficer.downgraded +
    ' · 可用運輸 91/95：' +
    ambs.length +
    ' 輛' +
    (H.family && H.family.intrusionRisk > 0.45 ? ' · <span style="color:var(--red)">⚠ 家屬圍堵影響效率</span>' : '') +
    '</div></div>';

  // 四分頁：紅區醫療官 / 黃區醫療官 / 綠區醫療官 / 後送官
  h +=
    '<div class="th-mtabs">' +
    [
      ['red', '🔴 紅區官', redL.length],
      ['yellow', '🟡 黃區官', yelL.length],
      ['green', '🟢 綠區官', grnL.length],
      ['evac', '🚑 後送官', M.queue.length],
    ]
      .map(
        ([tk, tl, cnt]) =>
          '<button data-thmtab="' +
          tk +
          '" class="' +
          (M.medTab === tk ? 'on' : '') +
          '">' +
          tl +
          '<i>' +
          cnt +
          '</i></button>',
      )
      .join('') +
    '</div>';

  if (M.medTab === 'evac') {
    const ordered = M.queue
      .slice()
      .sort((a, b) => (b.pri || 0) - (a.pri || 0) || (a.order || a.id) - (b.order || b.id));
    h +=
      '<div class="th-acts" style="margin:6px 0">' +
      '<button data-thmregall="1" class="th-btn-take"' +
      (unregN ? '' : ' disabled') +
      '>✓ 全部完成登記（' +
      unregN +
      '）</button>' +
      '<button data-tamb="1">🚑 增派救護車</button></div>' +
      '<div class="th-pol-row">' +
      [
        ['auto', '依排程順位'],
        ['red_first', '紅傷快送'],
        ['bus_batch', '95 批次'],
      ]
        .map(
          ([pk, pl]) =>
            '<button data-thmpol="' + pk + '" class="' + (M.policy === pk ? 'on' : '') + '">' + pl + '</button>',
        )
        .join('') +
      '</div>' +
      '<div class="sub" style="margin:4px 0">後送官排程：點「▲/▼」決定先後出發順序，點「併車」配對 2 人同車（限 1重+1輕 或 2輕）' +
      (M.pairSel ? ' · <b style="color:var(--amb)">已選 #' + M.pairSel + '，請選第 2 位配對</b>' : '') +
      '</div>';

    if (!ordered.length) {
      h += '<div class="sub">目前尚無完成二次檢傷之待後送傷患。</div>';
    } else {
      h += '<div class="th-medlist">';
      ordered.slice(0, 14).forEach((p, idx) => {
        const sevC = p.sev === 'red' ? '#f87171' : p.sev === 'yellow' ? '#fbbf24' : '#34d399';
        const isPairPick = M.pairSel === p.id;
        const hospBtns = H.map.hospExits
          .map(
            (he) =>
              '<button data-thmhosp="' +
              p.id +
              ':' +
              he.hospIdx +
              '" class="' +
              (p.hospIdx === he.hospIdx ? 'on' : '') +
              '">' +
              esc(he.name.slice(0, 4)) +
              '</button>',
          )
          .join('');
        const hpPct = Math.max(0, Math.min(100, Math.round(p.hp * 100)));
        const hpCol = hpPct <= 35 ? '#ef4444' : hpPct <= 65 ? '#f59e0b' : '#34d399';
        h +=
          '<div class="th-medrow sev-' +
          p.sev +
          (M.selPid === p.id ? ' sel' : '') +
          (p.pairId ? ' paired' : '') +
          '">' +
          '<div class="th-medtop"><b style="color:' +
          sevC +
          '">' +
          (idx + 1) +
          '. #' +
          p.id +
          ' ' +
          TAC_SEVN[p.sev] +
          (p.pairId ? ' [併P' + p.pairId + ']' : '') +
          '</b><span>' +
          esc(p.fromNm) +
          ' · ' +
          hpPct +
          '%</span></div>' +
          '<div class="th-hpbar"><i style="width:' +
          hpPct +
          '%;background:' +
          hpCol +
          '"></i></div>' +
          '<div class="th-evac-ctl">' +
          '<button data-thmord="' +
          p.id +
          ':-1"' +
          (idx === 0 ? ' disabled' : '') +
          ' title="提前後送順位">▲</button>' +
          '<button data-thmord="' +
          p.id +
          ':1"' +
          (idx === ordered.length - 1 ? ' disabled' : '') +
          ' title="延後後送順位">▼</button>' +
          '<button data-thmpair="' +
          p.id +
          '" class="' +
          (p.pairId || isPairPick ? 'on' : '') +
          '">' +
          (p.pairId ? '拆併 P' + p.pairId : isPairPick ? '選第2人…' : '併車配對') +
          '</button>' +
          '<button data-thmreg="' +
          p.id +
          '" class="' +
          (p.reg ? '' : 'th-btn-take') +
          '">' +
          (p.reg ? (p.pri ? '取消★' : '★優先') : '登記') +
          '</button></div>' +
          '<div class="th-medhosp"><span>醫院</span>' +
          hospBtns +
          '</div></div>';
      });
      h += '</div>';
    }
  } else {
    // 紅區／黃區／綠區醫療官整理患者卡
    const sev = M.medTab;
    const list = sev === 'red' ? redL : sev === 'yellow' ? yelL : grnL;
    const sevTitle =
      sev === 'red'
        ? '🔴 紅區醫療官（危急穩定）'
        : sev === 'yellow'
          ? '🟡 黃區醫療官（重傷監測）'
          : '🟢 綠區醫療官（輕傷照護）';
    h += '<div class="hd mt">' + sevTitle + ' · 共 ' + list.length + ' 名</div>';
    if (!list.length) {
      h += '<div class="sub">本分區目前無傷患，醫療官待命接收門口二次檢傷分流。</div>';
    } else {
      h += '<div class="th-medlist">';
      for (const p of list.slice(0, 12)) {
        const sevC = sev === 'red' ? '#f87171' : sev === 'yellow' ? '#fbbf24' : '#34d399';
        const hpPct = Math.max(0, Math.min(100, Math.round(p.hp * 100)));
        const hpCol = hpPct <= 35 ? '#ef4444' : hpPct <= 65 ? '#f59e0b' : '#34d399';
        h +=
          '<div class="th-medrow sev-' +
          sev +
          (M.selPid === p.id ? ' sel' : '') +
          '">' +
          '<div class="th-medtop"><b style="color:' +
          sevC +
          '">#' +
          p.id +
          ' ' +
          esc(p.fromNm) +
          '</b><span>生命 ' +
          hpPct +
          '% · ' +
          (p.reTriNote || '已檢傷') +
          '</span></div>' +
          '<div class="th-hpbar"><i style="width:' +
          hpPct +
          '%;background:' +
          hpCol +
          '"></i></div>' +
          '<div class="th-evac-ctl">' +
          '<span class="sub" style="flex:1">' +
          (p.cont > 0
            ? '☣ 待除污'
            : p.stabilized
              ? '✓ 已重點穩傷'
              : '處置進度 ' + Math.round((p.treatProg || 0) * 100) + '%') +
          '</span>' +
          '<button data-thmboost="' +
          p.id +
          '" class="' +
          (p.stabilized ? '' : 'th-btn-take') +
          '"' +
          (p.stabilized ? ' disabled' : '') +
          '>💉 重點穩傷</button>' +
          '<button data-thmreg="' +
          p.id +
          '">' +
          (p.reg ? '✓已登記' : '登記後送') +
          '</button></div></div>';
      }
      h += '</div>';
    }
  }
  return h;
}

// ===== 集結區志工調度共用面板（供集結區 2D 視圖與總覽側欄使用） =====
function tacHistVolPanelHTML(inc) {
  const H = tacHistEnsure(inc);
  if (!H || !H.vol) return '';
  const V = H.vol;
  const rows = [
    ['haul', '📦 輜重搬運', '縮短搬運距離懲罰、加速推車補貨'],
    ['med', '🩺 醫療輔助', '加快門口二次檢傷與登記速度'],
    ['rehab', '🥤 照護補水', '提升輪休恢復並節省飲水消耗'],
    ['family', '👪 家屬接待', '自動核對名單安撫家屬、防闖入'],
  ];
  let h =
    '<div class="hd mt">🦺 集結區志工調派（共 ' +
    V.total +
    ' 名 · 待命 ' +
    V.pool +
    ' 名）</div><div class="th-zlist">';
  for (const [rk, rn, rd] of rows) {
    h +=
      '<div class="th-zrow"><div class="th-znm"><b>' +
      rn +
      '（' +
      V.asg[rk] +
      '）</b><span>' +
      rd +
      '</span></div><div class="th-polctl">' +
      '<button data-thvol="' +
      rk +
      ':-1"' +
      (V.asg[rk] <= 0 ? ' disabled' : '') +
      '>－</button><button data-thvol="' +
      rk +
      ':1"' +
      (V.pool <= 0 ? ' disabled' : '') +
      '>＋</button></div></div>';
  }
  h += '</div>';
  return h;
}

// ===== 站點專屬右側操作面板 HTML =====
function tacHistStnSideHTML(inc) {
  const H = tacHistEnsure(inc);
  if (!H) return '';
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const k = H.stnView || 'icp';
  const meta = tacHistStnMeta(k) || { ic: '🏛', n: '站點', desc: '' };
  const sp = tacHistSpaceOf(inc, k);
  const Bs = tacHistBoards(inc);

  let h =
    '<div class="msheet-hd mob-only"><b>' +
    meta.ic +
    ' ' +
    meta.n +
    '</b><button data-tmpane="side">✕ 關閉</button></div>' +
    '<div class="th-stn-title"><div class="th-stn-tl"><b>' +
    meta.ic +
    ' ' +
    meta.n +
    '</b><span>' +
    (sp ? sp.ic + ' ' + esc(sp.name) + ' · ' + TAC_SDN[sp.side] + '側' : '專屬 2D 站點視圖') +
    '</span></div><span class="th-badge ' +
    (sp ? 'done' : 'ai') +
    '">' +
    (sp ? '效率 ' + Math.round(tacHistSpaceCtrl(sp) * 100) + '%' : '2D 視圖') +
    '</span></div>' +
    '<div class="th-stn-hd">' +
    '<button data-thov="1" class="th-btn-take">← 返回總指揮總覽</button>' +
    '<button data-thrm="' +
    k +
    '">撤除此站點</button></div>';

  if (sp) {
    const need = tacHistSpacePolNeed(sp);
    const cap = tacHistPoliceCap(inc);
    const used = tacHistPoliceUsed(H);
    const ctrlPct = Math.round(tacHistSpaceCtrl(sp) * 100);
    h +=
      '<div class="th-spcard"><div class="th-chd"><b>' +
      sp.ic +
      ' ' +
      esc(sp.name) +
      '</b><span>' +
      TAC_SDN[sp.side] +
      '側 · ' +
      (sp.indoor ? '室內抗煙' : '露天') +
      '</span></div>' +
      '<div class="sub">容量 ' +
      sp.stations.length +
      '/' +
      sp.size +
      ' · 曝光' +
      TAC_HIST_EXP_N[sp.exposure] +
      ' · ' +
      sp.exits +
      ' 出入口 · 運作效率 ' +
      ctrlPct +
      '%</div>' +
      '<div class="th-polctl"><span>👮 警戒警力 ' +
      sp.police +
      '/' +
      need +
      '（全區 ' +
      used +
      '/' +
      cap +
      '）</span><div>' +
      '<button data-thpol="' +
      sp.id +
      ':-1"' +
      (sp.police <= 0 ? ' disabled' : '') +
      '>－</button>' +
      '<button data-thpol="' +
      sp.id +
      ':1"' +
      (used >= cap ? ' disabled' : '') +
      '>＋</button></div></div></div>';
  }

  if (k === 'treat' || k === 'treat2') {
    h += tacHistMedOfficersHTML(inc);
  } else if (k === 'icp') {
    const B0 = Bs[0];
    const slots = B0 ? tacRoleSlots(inc, B0) : 0;
    const usedR = B0 ? Object.values(B0.role || {}).filter(Boolean).length : 0;
    h += '<div class="hd mt">全戰區 ICS 幕僚編組（已派 ' + usedR + '/' + slots + '）</div><div class="th-zlist">';
    for (const r of TAC_ROLE) {
      const on = Bs.some((B) => B.role && B.role[r.k]);
      h +=
        '<div class="th-zrow"><div class="th-znm"><b>' +
        esc(r.n) +
        '</b><span>' +
        esc(r.d) +
        '</span></div><button data-thsrole="' +
        r.k +
        '" class="' +
        (on ? 'on' : '') +
        '">' +
        (on ? '✓ 在位' : '指派') +
        '</button></div>';
    }
    h += '</div>';
    h += '<div class="hd mt">各空間警力管制總表</div><div class="th-zlist">';
    for (const s of H.map.spaces) {
      if (!s.stations.length) continue;
      const nd = tacHistSpacePolNeed(s);
      const cap = tacHistPoliceCap(inc);
      const used = tacHistPoliceUsed(H);
      h +=
        '<div class="th-zrow"><div class="th-znm"><b>' +
        s.ic +
        ' ' +
        esc(s.name) +
        '</b><span>警戒 ' +
        s.police +
        '/' +
        nd +
        '（' +
        s.exits +
        '出口）</span></div><div class="th-polctl">' +
        '<button data-thpol="' +
        s.id +
        ':-1"' +
        (s.police <= 0 ? ' disabled' : '') +
        '>－</button><button data-thpol="' +
        s.id +
        ':1"' +
        (used >= cap ? ' disabled' : '') +
        '>＋</button></div></div>';
    }
    h +=
      '</div><button data-thsup="1" class="th-btn-take" style="width:100%;margin-top:8px"' +
      (H.logi.reqT > 0 ? ' disabled' : '') +
      '>' +
      (H.logi.reqT > 0 ? '🚚 補給車途中（' + Math.ceil(H.logi.reqT) + 's）' : '🚚 呼叫後勤輜重補給車') +
      '</button>';
  } else if (k === 'rehab') {
    const fatigued = [];
    for (const B of Bs) for (const q of B.sq) if (!q.down && q.fat >= 0.45) fatigued.push({ q, B });
    h +=
      '<div class="hd mt">輪休降溫與飲水補給</div>' +
      '<div class="sub">飲水補給存量：<b>' +
      Math.round(H.logi.rehab) +
      '%</b>' +
      (sp && sp.ty === 'shop' ? ' · 友善店家空調加成 +15%' : '') +
      '</div>' +
      '<div class="th-acts" style="margin:6px 0">' +
      '<button data-threst="1" class="th-btn-take">🥤 召回高疲勞小組輪休</button>' +
      '<button data-thsup="1"' +
      (H.logi.reqT > 0 ? ' disabled' : '') +
      '>🚚 補充輜重</button></div>' +
      '<div class="hd mt">人員編組輪休狀態（目前 ' +
      (H.rehabLog ? H.rehabLog.length : 0) +
      ' 組出入）</div>';
    if (!fatigued.length) h += '<div class="sub">目前各分區隊員體力狀況良好。</div>';
    else {
      for (const { q } of fatigued.slice(0, 10)) {
        h +=
          '<div class="th-urow"><b>' +
          esc(q.cs) +
          '</b><span>疲勞 ' +
          Math.round(q.fat * 100) +
          '% · ' +
          (tacIn(q) ? '室內作業中' : '照護區休整中') +
          '</span></div>';
      }
    }
  } else if (k === 'stage') {
    const staged = tacHistStageUnits(inc);
    h +=
      '<div class="hd mt">待命集結車輛（' +
      staged.length +
      ' 輛）</div>' +
      '<div class="th-acts" style="margin-bottom:6px">' +
      '<button data-thbal="1" class="th-btn-take"' +
      (staged.length ? '' : ' disabled') +
      '>⚡ 一鍵平衡分派</button>' +
      '<button data-thhold="1">' +
      (H.stageHold ? '新車先集結：開' : '新車先集結：關') +
      '</button></div>';
    if (!staged.length) h += '<div class="sub">目前待命集結區無車輛。</div>';
    for (const u of staged) {
      h +=
        '<div class="th-urow"><div class="th-unm"><b>' +
        tacHistVehIc(u.code) +
        ' ' +
        esc(u.cs) +
        '</b></div><div class="th-ubtns">' +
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
    h += tacHistVolPanelHTML(inc);
  } else if (k === 'media') {
    h +=
      '<div class="hd mt">聯訪新聞發布與突發應變</div>' +
      (typeof tacHistOpsAlertsHTML === 'function' ? tacHistOpsAlertsHTML(inc) : '') +
      '<div class="sub">' +
      (sp && sp.exposure === 'high'
        ? '目前位於高曝光空間，發布說明與處理突發提問可獲得額外媒體信任加成。'
        : '目前空間曝光度為「' +
          (sp ? TAC_HIST_EXP_N[sp.exposure] : '中') +
          '」，可於總覽拖移至高曝光廣場提升溝通成效。') +
      '</div>';
  } else if (k === 'morgue') {
    h +=
      '<div class="hd mt">遺體尊嚴安置管理</div>' +
      '<div class="sub">已妥善安置：<b>' +
      H.morgue.bodies +
      '</b> 名 · 尚未移置：<b>' +
      H.morgue.exposed +
      '</b> 名</div>' +
      '<div class="sub" style="margin-top:4px">' +
      (sp && sp.exposure === 'high'
        ? '⚠ 警告：高曝光空間易遭拍攝，請於總覽將遺體暫置處移至低曝光空間（活動中心／橋下）。'
        : '✓ 隱蔽條件良好，請維持足夠警戒警力防止圍觀闖入。') +
      '</div>';
  } else if (k === 'air') {
    const ld = typeof tacHistLogiDist === 'function' ? tacHistLogiDist(inc) : null;
    const dRow = (nm, info) =>
      '<div class="th-urow"><b>' +
      nm +
      '</b><span style="color:' +
      (info && info.far ? 'var(--red)' : 'var(--grn)') +
      '">' +
      (info ? '距離 ' + info.d + ' 格 · ' + info.lbl + (info.far ? '（⚠ 搬運耗時）' : '') : '尚未配置目標站') +
      '</span></div>';
    h +=
      '<div class="hd mt">氣瓶充填與輜重搬運距離</div>' +
      '<div class="sub">氣瓶 <b>' +
      Math.round(H.logi.air) +
      '%</b> · 醫材 <b>' +
      Math.round(H.logi.med) +
      '%</b> · 飲水 <b>' +
      Math.round(H.logi.rehab) +
      '%</b></div>' +
      (ld
        ? dRow('→ 醫療站（醫材）', ld.medSp ? ld.toMed : null) +
          dRow('→ 照護區（飲水）', ld.rehSp ? ld.toRehab : null) +
          dRow('→ 作業區（氣瓶）', ld.toCore)
        : '') +
      '<div class="sub" style="margin-top:4px">搬運志工支援：' +
      (H.vol ? H.vol.asg.haul : 0) +
      ' 名（可至集結區加派以抵銷搬運距離）</div>' +
      '<button data-thsup="1" class="th-btn-take" style="width:100%;margin-top:6px"' +
      (H.logi.reqT > 0 ? ' disabled' : '') +
      '>' +
      (H.logi.reqT > 0 ? '🚚 補給車途中（' + Math.ceil(H.logi.reqT) + 's）' : '🚚 請求後勤輜重補給車') +
      '</button>';
  } else if (k === 'family') {
    const F = H.family || { waiting: 0, reunited: 0, intrusionRisk: 0, cd: 0 };
    const riskPct = Math.round((F.intrusionRisk || 0) * 100);
    h +=
      '<div class="hd mt">家屬安撫與失聯名單查詢</div>' +
      '<div class="sub">現場等候家屬：<b>' +
      F.waiting +
      '</b> 組 · 已核對安撫：<b>' +
      F.reunited +
      '</b> 組 · 醫療站闖入風險：<b style="color:' +
      (riskPct > 45 ? 'var(--red)' : 'var(--grn)') +
      '">' +
      riskPct +
      '%</b></div>' +
      '<button data-thfam="1" class="th-btn-take" style="width:100%;margin-top:6px"' +
      (F.cd > 0 ? ' disabled' : '') +
      '>' +
      (F.cd > 0 ? '核對名單中（' + Math.ceil(F.cd) + 's）' : '📋 核對失聯名單並安撫家屬（評鑑 +1）') +
      '</button>' +
      '<div class="sub" style="margin-top:6px">家屬接待志工：' +
      (H.vol ? H.vol.asg.family : 0) +
      ' 名（派駐志工可持續自動安撫並壓低闖入風險）</div>';
  } else if (k === 'lz') {
    const heli = H.lz ? H.lz.heli : { st: 'idle', cd: 0, airliftN: 0, supplyN: 0 };
    const polOk = sp && (sp.police || 0) >= tacHistSpacePolNeed(sp);
    const busy = heli.st !== 'idle' || heli.cd > 0;
    h +=
      '<div class="hd mt">降落場空勤支援調度</div>' +
      '<div class="sub">累計空運重症：<b>' +
      heli.airliftN +
      '</b> 人 · 空運補給：<b>' +
      heli.supplyN +
      '</b> 次</div>' +
      '<div class="sub" style="margin:4px 0;color:' +
      (polOk ? 'var(--grn)' : 'var(--red)') +
      '">' +
      (polOk ? '✓ 周邊警力淨空完成，允許直升機起降' : '⚠ 須先於上方調派足夠警力淨空降落場') +
      '</div>' +
      '<div class="th-acts" style="margin-top:6px">' +
      '<button data-thlz="airlift" class="th-btn-take"' +
      (!polOk || busy || !H.med.queue.length ? ' disabled' : '') +
      '>🚁 重症空中後送</button>' +
      '<button data-thlz="supply"' +
      (!polOk || busy ? ' disabled' : '') +
      '>📦 空運緊急補給</button></div>' +
      (heli.st !== 'idle'
        ? '<div class="sub" style="margin-top:4px;color:var(--amb)">直升機執行中：' +
          (heli.st === 'inbound' ? '進場降落中…' : heli.st === 'landed' ? '地面裝卸作業中…' : '爬升離場中…') +
          '</div>'
        : heli.cd > 0
          ? '<div class="sub" style="margin-top:4px">航程冷卻中（剩 ' + Math.ceil(heli.cd) + ' 秒）</div>'
          : '');
  }

  return h;
}

// ===== 站點 2D 視圖底部快速切換列 =====
function tacHistStnBotHTML(inc) {
  const H = tacHistEnsure(inc);
  if (!H || !H.map) return '';
  const cur = H.stnView;
  const curMeta = cur ? tacHistStnMeta(cur) : null;
  const placed = TAC_HIST_STNS.filter((st) => tacHistSpaceOf(inc, st.k));
  return (
    '<div class="th-bot">' +
    '<div class="th-bot-l"><b>' +
    (curMeta ? curMeta.ic + ' ' + curMeta.n : '站點 2D 視圖') +
    '</b><span>切換檢視其他已設站點，或按 Esc 返回總指揮總覽</span></div>' +
    '<div class="th-bot-r">' +
    '<button data-thov="1" class="th-btn-take">← 總指揮總覽</button>' +
    placed
      .map(
        (st) =>
          '<button data-thstn="' +
          st.k +
          '" class="' +
          (cur === st.k ? 'on' : '') +
          '">' +
          st.ic +
          ' ' +
          st.sh +
          '</button>',
      )
      .join('') +
    '</div></div>'
  );
}
