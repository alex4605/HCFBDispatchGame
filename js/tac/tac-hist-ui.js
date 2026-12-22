// @ts-check
// 戰術指揮：歷史性案件模式介面（頂列分區與站點頁籤、指揮權橫幅、總覽側欄、手拉站點調色盤、路線繪製、集中醫療與按鈕分派）
'use strict';

// ===== 頂列分區、總指揮與已設站點頁籤（歷史性案件統一呈現） =====
function tacHistTabsHTML(inc) {
  const H = tacHistEnsure(inc);
  const Bs = tacHistBoards(inc);
  if (!H || !Bs.length) return '';
  tacHistMapEnsure(inc);
  const stgN = tacHistStageUnits(inc).length;
  const medQ = tacHistTotalMedQueue(inc);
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
    medQ = tacHistTotalMedQueue(inc);
  const medSp = tacHistSpaceOf(inc, 'treat');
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
  const E = tacHistEvEnsure(inc);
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
