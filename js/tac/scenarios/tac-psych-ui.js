// 戰術指揮：精神急症場景的側欄面板、提示與場景註冊；狀態與推演在 tac-psych.js，指令與 AI 在 tac-psych-task.js
'use strict';
function tacPsychSideHTML(inc, B) {
  const P = B.psych;
  if (!P) return '';
  const bar = (lbl, val, col, sub) =>
    '<div class="row"><span>' +
    lbl +
    '</span><span><b style="color:' +
    col +
    '">' +
    Math.round(val) +
    '</b> <span class="tbar"><i style="width:' +
    Math.round(Math.max(0, Math.min(100, val))) +
    '%;background:' +
    col +
    '"></i></span>' +
    (sub ? ' <span class="sub">' + sub + '</span>' : '') +
    '</span></div>';
  const emoCol = P.emo >= 75 ? 'var(--red)' : P.emo >= 50 ? 'var(--amb)' : 'var(--grn)';
  const cogCol = P.cog < 45 ? 'var(--red)' : P.cog < 60 ? 'var(--amb)' : 'var(--grn)';
  const violCol = P.viol >= 75 ? 'var(--red)' : P.viol >= 50 ? 'var(--amb)' : 'var(--grn)';
  const stTxt =
    P.resolution === 'jump'
      ? '⚠ 衝動墜樓（轉為傷患後送）'
      : P.resolution === 'decline'
        ? '✅ ' + P.prof.declineLbl
        : P.phase === 'injured'
          ? '⚠ 自傷出血（待止血後送）'
          : P.transported
            ? '已安全送醫'
            : P.phase === 'rtf'
              ? !P.polArrived
                ? '⚠ 暴力失控（警方尚未到場！急撤等待 110）'
                : P.rtfTarget === 'perp'
                  ? '⚠ 施暴方攻擊（警方 RTF 壓制中）'
                  : '⚠ 暴力失控（警方 RTF 壓制中）'
              : P.phase === 'handover'
                ? '警方已上銬交接（待救護強制約束）'
                : P.doorLocked
                  ? P.triedTalkUnresp
                    ? '🔒 房門反鎖・屋內無回應（急需破門）'
                    : '🔒 房門反鎖中（隔門勸導或破門）'
                  : P.emo <= 42
                    ? '情緒趨緩'
                    : '情緒激動';
  const scm = TAC_PSYCH_SCN[P.scn] || TAC_PSYCH_SCN.psychosis;
  const waitHealth = !!(P.healthPlan && tacPsychCollabMeta(P.healthPlan).waitWithPol);
  const waitHNm = waitHealth ? tacPsychCollabMeta(P.healthPlan).nm : '';
  let h = '<div class="hd mt">' + esc(P.prof.title) + '</div><div class="twater">';
  if ((P.health || P.healthPlan || P.dvMode) && typeof portraitCitHTML === 'function')
    h += portraitCitHTML(inc, B, { compact: 1 });
  h +=
    '<div class="row"><span>現場情境</span><b style="color:#c88fd0">' +
    esc(scm.nm) +
    '</b></div><div class="sub" style="margin:-2px 0 3px">' +
    esc(scm.tag) +
    '</div>';
  h +=
    '<div class="row"><span>處置階段</span><b style="color:' +
    (P.phase === 'rtf'
      ? 'var(--red)'
      : P.phase === 'handover' || P.doorLocked
        ? 'var(--amb)'
        : P.transported
          ? 'var(--grn)'
          : '#c88fd0') +
    '">' +
    esc(stTxt) +
    '</b></div>';
  // 反鎖房門提示卡
  if (P.doorLocked && !P.transported && P.phase !== 'rtf') {
    h +=
      '<div class="note" style="margin:5px 0;background:' +
      (P.triedTalkUnresp ? 'rgba(239,68,68,.16)' : 'rgba(245,158,11,.14)') +
      ';border-left:3px solid ' +
      (P.triedTalkUnresp ? '#ef4444' : '#f59e0b') +
      ';color:var(--fg)">' +
      (P.triedTalkUnresp
        ? '<b>🚨 反鎖房門・隔門呼喚無回應！</b><br>屋內疑似意識不清，無法自行開門；請派救助組（71）或幫浦組（11）對房間執行「破門」進入救治！'
        : '<b>🔒 房門反鎖（' +
          esc(tacNm(B, P.pat.f, P.pat.c)) +
          '）</b><br>① 各可行動地面編組點選房間／走廊執行「言語降階」可隔門勸導自行開門（零財損加分）<br>② 急迫或無回應時，改派救助（71）／幫浦（11）組「破門」進入') +
      '</div>';
  }
  // 警方狀態提示卡（依 polMode 區分：none 隱藏 / optional 靜態按鈕 / dispatch 警示）
  if (!P.polArrived && !P.transported && P.prof.polMode !== 'none') {
    const warnStyle = P.prof.polMode === 'dispatch' || P.viol >= 65;
    h +=
      '<div class="note" style="margin:5px 0;background:' +
      (warnStyle ? 'rgba(245,158,11,.14)' : 'rgba(56,189,248,.1)') +
      ';border-left:3px solid ' +
      (warnStyle ? '#f59e0b' : '#38bdf8') +
      ';color:var(--fg)">' +
      (inc.pol === 0
        ? warnStyle
          ? '<b>⚠ 警方' +
            (waitHealth ? '與衛生局' : '') +
            '尚未到場</b><br>' +
            (P.dvMode
              ? '缺乏警力隔離施暴方，強行接觸極易遭遷怒攻擊！'
              : '現場缺乏警力保護，若發生暴力攻擊救護人員受傷機率大幅提高！') +
            '<div style="margin-top:4px"><button data-tpg="callpol:0" class="on" style="padding:2px 8px;font-size:11px">📞 轉報 110（通知警方' +
            (waitHealth ? '與' + esc(waitHNm) + '同步' : '') +
            '到場）</button></div>'
          : '<b>ℹ 現場未通報警方（可選協同）</b><br>本案由現場人員主導處置即可；若情緒惡化或有攻擊風險，可隨時呼叫 110 支援。<div style="margin-top:4px"><button data-tpg="callpol:0" style="padding:2px 8px;font-size:11px">📞 呼叫 110 警方支援</button></div>'
        : '<b>🚔 警方' +
          (waitHealth ? '與' + esc(waitHNm) : '') +
          '趕赴中（約 ' +
          Math.ceil(inc.polT || 0) +
          ' 秒）</b><br>到場前請避免刺激衝突或強行壓制。') +
      '</div>';
  }
  // 家暴專屬狀態列（施暴方安全＋113 通報）
  if (P.dvMode) {
    const perp = tacPsychPerp(P);
    const perpSt = P.perpCuffed
      ? '<b style="color:var(--grn)">🔒 已由警方上銬帶離</b>'
      : perp && perp.heldBy != null
        ? '<b style="color:#a78bfa">👮 警方牽制隔離中</b>'
        : perp && tacPsychPerpSafe(B, P)
          ? '<b style="color:var(--amb)">暫時拉開（未牽制易衝回）</b>'
          : '<b style="color:var(--red)">⚠ 未隔離（威嚇中）</b>';
    h += '<div class="row"><span>施暴方控管</span><span>' + perpSt + '</span></div>';
    h +=
      '<div class="row"><span>113 家暴通報</span><span>' +
      (P.reported113
        ? '<b style="color:var(--grn)">✓ 已完成責任通報</b>'
        : '<span class="sub">完成身體評估後自動通報</span>') +
      '</span></div>';
  }
  h += bar('情緒溫度', P.emo, emoCol, P.unresponsive ? '昏迷' : P.emo <= 42 ? '穩定' : P.emo >= 75 ? '高危' : '激動');
  h += bar('認知功能', P.cog, cogCol, P.unresponsive ? '無意識' : P.cog >= 45 ? '可溝通' : '受損');
  h += bar(P.dvMode ? '施暴風險' : '暴力傾向', P.viol, violCol, P.viol >= 80 ? '逼近爆發' : '');
  {
    const w = tacPsychWpn(P),
      bad = scm.bad || 'attack';
    if (!P.unresponsive && P.prof.polMode !== 'none')
      h += '<div class="row"><span>現場器械</span><b>' + w.ico + ' ' + w.nm + '</b></div>';
    if (!P.transported && !P.dvMode && (bad === 'impulse' || (bad === 'both' && P.selfHarm)) && !P.isTrain7)
      h += bar(
        '衝動風險',
        P.imp || 0,
        (P.imp || 0) >= 60 ? 'var(--red)' : (P.imp || 0) >= 30 ? 'var(--amb)' : 'var(--grn)',
        (P.imp || 0) >= 60 ? '極危險' : '自傷／墜落',
      );
  }
  // 身體評估報告與 AMA／現場交接結案按鈕
  if (P.assessed && P.assessReport) {
    h +=
      '<div class="note" style="margin:6px 0;background:rgba(56,189,248,.12);border-left:3px solid #38bdf8;color:var(--fg)">' +
      '<b>🩺 身體評估報告</b><br>' +
      esc(P.assessReport.org) +
      '<br>' +
      esc(P.assessReport.legal) +
      (P.assessReport.nurse ? '<br><span style="color:#5eead4">' + esc(P.assessReport.nurse) + '</span>' : '') +
      '</div>';
    if (P.canDeclineNow && !P.transported && P.phase === 'active') {
      const readyDec = P.emo <= 50 && (!P.dvMode || tacPsychPerpSafe(B, P));
      h +=
        '<div style="margin:5px 0"><button data-tpg="decline:0" class="' +
        (readyDec ? 'on' : '') +
        '" style="width:100%;padding:5px 8px;font-size:12px;background:' +
        (readyDec ? 'rgba(16,185,129,.22)' : 'rgba(100,116,139,.2)') +
        ';border:1px solid ' +
        (readyDec ? '#10b981' : '#64748b') +
        ';color:' +
        (readyDec ? '#a7f3d0' : 'var(--fg2)') +
        '">✅ ' +
        esc(P.prof.declineLbl) +
        '</button>' +
        (!readyDec
          ? '<div class="sub" style="margin-top:2px">' +
            (P.dvMode && !tacPsychPerpSafe(B, P) ? '須先請警方隔離施暴方' : '須先降階至情緒 50 以下') +
            '才可安全結案</div>'
          : '') +
        '</div>';
    }
  } else if (!P.transported && P.phase !== 'rtf') {
    const colHint = P.health
      ? '；啟動時' + P.health.nm + '將入室會同評估'
      : waitHealth && !P.polArrived
        ? '；警方到場時' + waitHNm + '將同步抵達'
        : '';
    h +=
      '<div class="sub" style="margin:4px 0">尚未完成「身體評估」（' +
      (P.doorLocked ? '須先解鎖或破門進房' : P.unresponsive ? '破門後即可直接評估' : '需先降階至情緒 58 以下') +
      colHint +
      '）。</div>';
  }
  if (P.accompanied && P.accompanied.length) {
    h += '<div class="sub" style="margin:4px 0;color:#6ee7b7">🤝 陪同就醫：' + esc(P.accompanied.join('、')) + '</div>';
  }

  // 現場人員清單與「引導移動」一鍵選取按鈕
  if (!P.transported && P.phase !== 'rtf') {
    const isSel = (k, id) =>
      TAC.ord === 'guide' && TAC.guideTgt && TAC.guideTgt.kind === k && String(TAC.guideTgt.id) === String(id);
    h +=
      '<div class="sub" style="margin:6px 0 3px"><b>現場互動對象</b>（點右側按鈕啟動「引導移動」①選對象 → ②點房間或屋外安全區）</div>';
    h +=
      '<div class="row"><span>🧑 <b>' +
      esc(P.prof.patLbl) +
      '</b>（' +
      esc(tacNm(B, P.pat.f, P.pat.c)) +
      (P.doorLocked ? ' · 🔒反鎖' : '') +
      '）</span>' +
      (P.doorLocked
        ? '<span class="sub">門鎖中</span>'
        : '<button data-tpg="pat:0" class="' +
          (isSel('pat', 0) ? 'on' : '') +
          '" style="padding:2px 6px;font-size:11px">🧭 引導</button>') +
      '</div>';
    for (const f of P.fams) {
      if (f.boarded) continue;
      if (f.type === 'perpetrator' && P.perpCuffed) {
        h +=
          '<div class="row"><span><b style="color:#64748b">🔒</b> ' +
          esc(f.nm) +
          '（已由警方上銬帶離）</span><span class="sub">已排除</span></div>';
        continue;
      }
      const m = TAC_PSYCH_FAM_META[f.type] || TAC_PSYCH_FAM_META.soothe;
      const loc = f.f < 0 ? '屋外安全區' : tacNm(B, f.f, f.c);
      const held = f.heldBy != null && P.pol.find((p) => p.id === f.heldBy);
      const compTag = f.accompanying
        ? ' · <span style="color:#34d399">陪同就醫中</span>'
        : f.type === 'soothe' && f.f === P.pat.f && f.c === P.pat.c
          ? ' · <span style="color:#6ee7b7">可隨行陪同</span>'
          : '';
      const canHold =
        (f.type === 'perpetrator' || f.type === 'agitate' || f.type === 'hostile') && !held && P.pol.length;
      h +=
        '<div class="row"><span><b style="color:' +
        m.col +
        '">●</b> ' +
        esc(f.nm) +
        '（' +
        m.nm +
        (f.type === 'agitate' ? '・說教幫倒忙' : '') +
        ' · ' +
        esc(loc) +
        (held ? ' · <span style="color:#a78bfa">' + esc(held.cs) + ' 牽制中</span>' : '') +
        compTag +
        '）</span><span style="display:flex;gap:3px">' +
        (canHold
          ? '<button data-tpg="hold:' +
            f.id +
            '" style="padding:2px 6px;font-size:11px" title="派一組員警就近牽制隔離">👮 牽制</button>'
          : '') +
        '<button data-tpg="fam:' +
        f.id +
        '" class="' +
        (isSel('fam', f.id) ? 'on' : '') +
        '" style="padding:2px 6px;font-size:11px">🧭 引導</button></span></div>';
    }
    for (const p of P.pol) {
      if (p.boarded) continue;
      const m = TAC_PSYCH_POL_META[p.behavior];
      const loc = p.f < 0 ? '門外警戒' : tacNm(B, p.f, p.c);
      const compTag = p.accompanying
        ? ' · <span style="color:#38bdf8">陪同護送中</span>'
        : p.behavior === 'deesc' && p.f === P.pat.f && p.c === P.pat.c
          ? ' · <span style="color:#7dd3fc">可隨行陪同</span>'
          : '';
      h +=
        '<div class="row"><span><b style="color:' +
        m.col +
        '">★</b> ' +
        esc(p.cs) +
        '（' +
        m.badge +
        ' · ' +
        esc(loc) +
        compTag +
        '）</span>' +
        '<button data-tpg="pol:' +
        p.id +
        '" class="' +
        (isSel('pol', p.id) ? 'on' : '') +
        '" style="padding:2px 6px;font-size:11px">🧭 引導</button></div>';
    }
    if (P.health) {
      const cm = tacPsychCollabMeta(P.health);
      const hl = P.health.f < 0 ? '門外待命' : tacNm(B, P.health.f, P.health.c);
      const hst = P.health.coAssess
        ? '<span style="color:' + cm.col + '">會同評估中</span>'
        : P.health.coDone
          ? '已會同評估'
          : '待命協調（評估時入室）';
      h +=
        '<div class="row"><span><b style="color:' +
        cm.col +
        '">✚</b> ' +
        esc(P.health.nm) +
        '（' +
        esc(hl) +
        '）</span><span class="sub">' +
        hst +
        '</span></div>';
    }
  }
  h += '</div>';
  return h;
}

function tacPsychHints(inc, B, add) {
  const P = B.psych;
  if (!P || P.transported) return;
  if (P.phase === 'injured') {
    add(1, '當事人自傷出血！請派救護組執行「身體評估」止血急救，完成後自動擔架後送。');
    return;
  }
  if ((P.imp || 0) >= 40)
    add(
      1,
      '⚠ 衝動風險 ' +
        Math.round(P.imp) +
        '：當事人隨時可能' +
        (P.pat.f > (B.bf || 0) ? '翻窗墜落' : '自傷') +
        '！立即「言語降階」，同室只留一組救護＋安撫者，昇階員警退開。',
    );
  if (P.phase === 'rtf') {
    add(
      1,
      !P.polArrived
        ? '⚠ 暴力失控但警方尚未到場！救護人員請立即撤離至屋外安全區，等待 110 警力趕抵接手壓制。'
        : P.rtfTarget === 'perp'
          ? '施暴方暴力攻擊，警方正切換 RTF 壓制上銬中；排除施暴方後救護組即可安全入室保護受害方。'
          : '暴力失控已轉為警方主導 RTF 控場模式，請靜待警方壓制上銬後由救護組進場強制約束。',
    );
    return;
  }
  if (!P.polArrived && P.prof.polMode === 'dispatch') {
    const wH = P.healthPlan && tacPsychCollabMeta(P.healthPlan).waitWithPol;
    if (inc.pol === 0)
      add(
        1,
        '⚠ 警方' +
          (wH ? '與衛生局' : '') +
          '尚未到場（缺乏警力保護，遇攻擊受傷機率大增）：可點右側「📞 轉報 110」通知到場。',
      );
    else
      add(
        0,
        '🚔 警方' +
          (wH ? '與' + tacPsychCollabMeta(P.healthPlan).nm : '') +
          '趕赴中（約 ' +
          Math.ceil(inc.polT || 0) +
          ' 秒後抵達）；到場前請避免刺激衝突。',
      );
  }
  if (P.phase === 'handover') {
    add(1, '警方已完成上銬控制並交接，請點選救護組對當事人下達「強制約束」並擔架送醫。');
    return;
  }
  if (P.dvMode && !tacPsychPerpSafe(B, P)) {
    add(
      1,
      P.pol.length
        ? '⚠ 高危施暴方尚未隔離！請點右欄「👮 牽制」由員警依法隔離施暴方，保護受害方並防止暴力昇階。'
        : '⚠ 高危施暴方仍在現場且警方未到！請先點右欄「📞 轉報 110」，避免與施暴方正面衝突。',
    );
  }
  if (P.doorLocked) {
    if (P.triedTalkUnresp)
      add(
        1,
        '🚨 反鎖房門隔門呼喚無回應！請派救助（71）或幫浦（11）組執行「破門」進入救治昏迷患者（無消防車可增派救助車）。',
      );
    else
      add(
        1,
        '🔒 當事人反鎖在' +
          tacNm(B, P.pat.f, P.pat.c) +
          '！可派任一地面編組（救護／消防）執行「言語降階」隔門勸導自行開門（零財損加分），或派救助／幫浦組「破門」。',
      );
    return;
  }
  const badF = P.fams.filter(
    (f) => (f.type === 'hostile' || f.type === 'agitate') && f.heldBy == null && tacPsychSameOrAdj(B, f, P.pat) > 0,
  );
  if (badF.length)
    add(
      1,
      '有 ' +
        badF.length +
        ' 名' +
        badF.map((x) => TAC_PSYCH_FAM_META[x.type].nm).join('／') +
        '持續推高情緒，請用「引導移動」隔離至他室或屋外！',
    );
  const looseA = P.fams.filter((f) => f.type === 'agitate' && f.heldBy == null && tacPsychSameOrAdj(B, f, P.pat) === 0);
  if (looseA.length && P.pol.some((p) => p.holdFam == null))
    add(1, '激化家屬沒人看著會一再靠回身邊：點右欄「👮 牽制」讓員警就近看顧。');
  const badP = P.pol.filter((p) => p.behavior === 'escalate' && tacPsychSameOrAdj(B, p, P.pat) > 0);
  if (badP.length) add(1, '有昇階傾向員警正刺激當事人，請用「引導移動」協調員警退居外圍警戒！');
  if (!P.assessed && !P.unresponsive && P.emo > 58)
    add(1, '情緒溫度偏高（' + Math.round(P.emo) + '），請派現場編組執行「言語降階」後再由救護組進行「身體評估」。');
  else if (!P.assessed)
    add(
      1,
      '情緒已達可接觸範圍，請派救護組（91／95）攜帶器材執行「身體評估」（醫療鑑別' +
        (P.dvMode ? '＋113 通報' : '＋風險要件') +
        '）。',
    );
  else if (P.canDeclineNow && P.emo <= 50)
    add(1, '評估排除生理急症！可點右欄「✅ ' + P.prof.declineLbl + '」安全結案，或以「引導移動」陪同自願就醫。');
  else if (P.cog >= 45 && !P.legalMet && P.emo <= 45)
    add(1, '評估確認可自願配合就醫：請以「引導移動」選取' + P.prof.patLbl + '並點屋外安全區，陪伴自願上救護車！');
  else if (P.cog >= 45 && !P.legalMet)
    add(
      1,
      '請再進行一輪「言語降階」使情緒降至 45 以下，即可引導自願步出送醫' +
        (P.canDeclineNow ? '或簽具拒送結案' : '') +
        '。',
    );
  else add(1, '評估顯示認知受損或符合強制就醫要件，請由救護組執行「強制約束」擔架送醫。');
}

registerTacScenario({
  id: 'psych',
  priority: 65,
  init(inc, B, T) {
    if (T.sc !== 'psych') return false;
    return tacPsychInit(inc, B, T);
  },
  step(inc, B, dt) {
    if (B.psych) tacPsychStep(inc, B, dt);
  },
  can(B, q, k, f, c) {
    if (!B.psych) return null;
    return tacPsychCan(B, q, k, f, c);
  },
  order(inc, B, q, k, f, c, quiet) {
    if (!B.psych) return null;
    return tacPsychOrder(inc, B, q, k, f, c, quiet);
  },
  task(inc, B, q, k, cl, dt) {
    if (!B.psych) return false;
    return tacPsychTask(inc, B, q, k, cl, dt);
  },
  outTask(inc, B, q, k, dt) {
    if (!B.psych || k !== 'guide') return false;
    return tacPsychTask(inc, B, q, k, null, dt);
  },
  outside(inc, B, q) {
    if (B.psych) tacPsychOutside(inc, B, q);
  },
  ai(inc, B, free) {
    if (B.psych) tacPsychAI(inc, B, free);
  },
  readyDone(B) {
    if (!B.psych) return true;
    return !!B.psych.transported && !B.sq.some((q) => q.down);
  },
  prog(B) {
    const P = B.psych;
    if (!P) return null;
    if (P.transported) return 1;
    let p = 0.1;
    if (!P.doorLocked && (P.doorUnlockedByTalk || P.doorBreached)) p += 0.12;
    if (P.guidedAny || (P.dvMode && tacPsychPerpSafe(B, P))) p += 0.18;
    if (P.emo <= 50 || P.handedOver) p += 0.24;
    if (P.assessed || P.handedOver) p += 0.24;
    if (P.restrained || P.pat.state === 'walking') p += 0.16;
    return Math.min(0.95, p);
  },
  done(B) {
    const P = B.psych;
    if (!P) return undefined;
    const acc = P.accompanied && P.accompanied.length ? '（' + P.accompanied.join('、') + '陪同就醫）' : '';
    if (P.resolution === 'decline') return '處置完成（' + P.prof.declineLbl + '）：' + P.prof.declineDesc + '。';
    if (P.resolution === 'jump')
      return '處置失敗：當事人在處置過程中情緒崩潰、衝動墜樓，已轉為重傷患後送（評鑑扣分）。';
    if (P.resolution === 'selfharm') return '處置不理想：當事人衝動自傷出血，經止血急救後擔架送醫（評鑑扣分）。';
    if (P.resolution === 'overdose') return '緊急救援完成：破門救出反鎖意識不清之疑似藥物過量患者，維持呼吸道後送醫。';
    if (P.resolution === 'voluntary')
      return (
        '處置完成：成功降階與評估，' +
        P.prof.patLbl +
        '自願配合登上救護車送醫' +
        (P.reported113 ? '（已完成 113 家暴通報）' : '') +
        acc +
        '（零約束）。'
      );
    if (P.resolution === 'rtf_restraint')
      return '處置完成：暴力昇階由警方壓制上銬交接後，救護組完成保護性約束送醫' + acc + '。';
    return '處置完成：完成醫療鑑別與強制就醫要件評估，保護性約束送醫' + acc + '。';
  },
  civ(inc, B, k) {
    const P = B.psych;
    if (!P) return undefined;
    const loc = tacNm(B, P.pat.f, P.pat.c);
    if (k === 'open') {
      if (P.dvMode)
        return [
          '裡面在' +
            loc +
            '有一對伴侶激烈衝突動手，' +
            (P.doorLocked ? '受害者嚇得反鎖在房間裡面！' : '施暴方還在裡面大吼大叫！'),
          P.polArrived ? '警察已經到了，但對方情緒還是很激動。' : '還沒看到警察來，拜託小心一點！',
        ];
      if (P.incKind === 'campus')
        return [
          '有一位學生在' +
            loc +
            '情緒崩潰，' +
            (P.doorLocked ? '把門反鎖起來不讓大家進去！' : '校護跟輔導老師正在旁邊安撫。'),
          '沒有失火也沒有危險品，主要是怕學生一時想不開。',
        ];
      if (P.prof.polMode === 'none')
        return [
          '有人在' + loc + '突然喘不過氣、手腳發麻，講話很急促！',
          '旁邊人都在旁邊催他深呼吸，但好像越喘越嚴重。',
        ];
      return [
        '裡面在' +
          loc +
          '有一位情緒非常激動的人，' +
          (P.doorLocked
            ? '他把自己反鎖在房內不肯開門！'
            : P.polArrived
              ? '相關人員已經在現場了！'
              : '現場還沒看到警方到場！'),
        '沒有失火也沒有瓦斯味，但裡面氣氛很緊張。',
      ];
    }
    if (k === 'who')
      return (
        P.prof.patLbl +
        '在' +
        loc +
        '，旁邊有 ' +
        P.fams.length +
        ' 位關係人' +
        (P.health ? '與' + P.health.nm : '') +
        (P.pol.length ? '及員警在場。' : '。')
      );
    if (k === 'fire') return '沒有起火也沒冒煙，是情緒與醫療危機需要協助。';
    if (k === 'gas') return '沒有危險物品或瓦斯味。';
    if (k === 'lock')
      return P.doorLocked
        ? '房門從裡面反鎖了！可以先隔門喊話勸導，如果沒反應可能要麻煩消防破門！'
        : '門沒有鎖，救護人員可以直接進去溝通。';
    if (k === 'layout') return '就在 ' + loc + '，旁邊還有其他空間可以把情緒激動的旁人分開。';
    return '';
  },
  hints(inc, B, add) {
    if (B.psych) tacPsychHints(inc, B, add);
  },
  sideHTML(inc, B) {
    return B.psych ? tacPsychSideHTML(inc, B) : '';
  },
  rows(B, x) {
    const P = B.psych;
    if (!P) return [];
    const out = [];
    if (P.pat && P.pat.f === x.f && P.pat.c === x.c) {
      out.push([
        P.prof.patLbl,
        (P.doorLocked ? '🔒反鎖 · ' : '') +
          '情緒 ' +
          Math.round(P.emo) +
          ' · 認知 ' +
          Math.round(P.cog) +
          ' · ' +
          (P.dvMode ? '施暴風險 ' : '暴力 ') +
          Math.round(P.viol),
      ]);
    }
    const fs = P.fams.filter((f) => f.f === x.f && f.c === x.c && !(f.type === 'perpetrator' && P.perpCuffed));
    if (fs.length)
      out.push([
        '現場人員',
        fs.map((f) => f.nm + '（' + (TAC_PSYCH_FAM_META[f.type] || TAC_PSYCH_FAM_META.soothe).nm + '）').join('、'),
      ]);
    const ps = P.pol.filter((p) => p.f === x.f && p.c === x.c);
    if (ps.length)
      out.push(['現場警力', ps.map((p) => p.cs + '（' + TAC_PSYCH_POL_META[p.behavior].badge + '）').join('、')]);
    return out;
  },
  overlay(g, G, B, vf, T) {
    if (B.psych && typeof tacPsychOverlay === 'function') tacPsychOverlay(g, G, B, vf, T);
  },
});
