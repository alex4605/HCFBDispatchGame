// 精神急症場景的「引導移動」：帶開家屬、調整員警位置、陪同當事人移步或上車（由 tac-psych-run.js 拆出）
'use strict';

function tacPsychTaskGuide(inc, B, q, dt) {
  const P = B.psych,
    isEms = q.ty === 'ems',
    spdMult = tacPsychSpd(q);

  const gt = q.psychTgt;
  if (!gt) {
    q.task = 'idle';
    return true;
  }
  const obj = tacPsychGuideTarget(B, gt);
  if (!obj) {
    q.task = 'idle';
    q.psychTgt = null;
    return true;
  }
  // 別組已經把這位家屬帶開了
  if (gt.kind === 'fam' && obj.isolated && obj.f === gt.destF && obj.c === gt.destC) {
    q.task = 'idle';
    q.psychTgt = null;
    return true;
  }
  const need = q.psychNeed || 2.4;
  q.wk = (q.wk || 0) + dt * (isEms ? (q.als ? 1.15 : 1) * spdMult : 1);
  if (rng() < dt * 0.4) tacSay(q, 'guide', B);
  if (q.wk >= need) {
    q.wk = 0;
    const df = gt.destF,
      dc = gt.destC;
    P.guidedAny = 1;
    if (gt.kind === 'fam') tacPsychGuideFam(inc, B, q, obj, df, dc);
    else if (gt.kind === 'pol') tacPsychGuidePol(inc, B, q, obj, gt, df, dc);
    else if (gt.kind === 'pat') tacPsychGuidePat(inc, B, q, obj, df, dc);
  }
  return true;
}

// 引導家屬或施暴方離開（或靠近）當事人
function tacPsychGuideFam(inc, B, q, obj, df, dc) {
  const P = B.psych;

  // 家暴無警力時直接試圖引導高危施暴方可能觸發激烈反抗
  if (
    obj.type === 'perpetrator' &&
    obj.heldBy == null &&
    (!P.polArrived || !P.pol.length) &&
    P.viol >= 75 &&
    rng() < 0.55
  ) {
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    q.psychTgt = null;
    tacPsychEscalateRTF(inc, B, '無警力戒護下直接勸離高危施暴方遭暴力反抗攻擊');
    return;
  }
  obj.f = df;
  obj.c = dc;
  const away = df < 0 || tacPsychSameOrAdj(B, obj, P.pat) === 0;
  obj.isolated = away ? 1 : 0;
  if (obj.type === 'soothe' && away) {
    P.sootheMoved = 1;
    P.emo = Math.min(100, P.emo + 12);
    P.viol = Math.min(100, P.viol + 8);
    radio(
      inc,
      q.cs,
      '已將安撫型家屬（' +
        obj.nm +
        '）帶離身旁，當事人失去安全感、情緒反升至 ' +
        Math.round(P.emo) +
        '！建議讓安撫者留守身旁。',
    );
  } else if (obj.type === 'perpetrator') {
    if (away) {
      P.emo = Math.max(10, P.emo - 12);
      P.viol = Math.max(10, P.viol - 22);
    }
    radio(
      inc,
      q.cs,
      '已暫時口頭勸離施暴方至' +
        (df < 0 ? '屋外安全區' : tacNm(B, df, dc)) +
        (away ? '，但若無員警牽制仍可能再度衝回，建議點右欄「👮 牽制」！' : '。'),
    );
    if (away) tacEvt(inc, B, 'milestone', '成功拉開施暴方與受害者距離');
  } else {
    P.emo = Math.max(10, P.emo - (away && obj.type !== 'soothe' ? 7 : 0));
    P.viol = Math.max(0, P.viol - (away && obj.type !== 'soothe' ? 6 : 0));
    radio(
      inc,
      q.cs,
      '已順利引導' +
        obj.nm +
        '（' +
        TAC_PSYCH_FAM_META[obj.type].nm +
        '）移至' +
        (df < 0 ? '屋外安全區' : tacNm(B, df, dc)) +
        (away && obj.type !== 'soothe' ? '，干擾源已隔離！' : '。'),
    );
    if (away && obj.type !== 'soothe') tacEvt(inc, B, 'milestone', '成功引導隔離干擾家屬（' + obj.nm + '）');
  }
  q.task = 'idle';
  q.tf = q.f;
  q.tc = q.c;
  q.psychTgt = null;
}

// 協調員警換位置；目的地有干擾者時改為牽制
function tacPsychGuidePol(inc, B, q, obj, gt, df, dc) {
  const P = B.psych;

  obj.f = df;
  obj.c = dc;
  const wasEsc = obj.behavior === 'escalate';
  const holdF =
    (gt.holdFam != null &&
      P.fams.find((x) => x.id === gt.holdFam && x.heldBy == null && !(x.type === 'perpetrator' && P.perpCuffed))) ||
    P.fams.find(
      (x) =>
        (x.type === 'perpetrator' || x.type === 'agitate' || x.type === 'hostile') &&
        !(x.type === 'perpetrator' && P.perpCuffed) &&
        x.heldBy == null &&
        x.f === df &&
        (df < 0 || x.c === dc),
    );
  if (holdF) {
    tacPsychHoldFam(inc, B, q, obj, holdF, wasEsc);
    return;
  }
  if (obj.holdFam != null) {
    const of = P.fams.find((x) => x.id === obj.holdFam);
    if (of) of.heldBy = null;
    obj.holdFam = null;
    obj.behavior = 'watch';
  }
  if (wasEsc && (df < 0 || tacPsychSameOrAdj(B, obj, P.pat) === 0)) {
    obj.behavior = 'watch';
    P.emo = Math.max(10, P.emo - 8);
    P.viol = Math.max(0, P.viol - 9);
    radio(
      inc,
      q.cs,
      '已協調引導 ' +
        obj.cs +
        ' 退至' +
        (df < 0 ? '屋外外圍' : tacNm(B, df, dc)) +
        '警戒，停止言語刺激，由救護人員主導溝通！',
    );
    tacEvt(inc, B, 'milestone', '成功協調引導昇階員警退居外圍警戒');
  } else if (obj.behavior === 'deesc' && df === P.pat.f && dc === P.pat.c) {
    obj.speech = '我就在旁邊陪你，放輕鬆。';
    obj.speechT = 3.5;
    radio(inc, q.cs, '已協調 ' + obj.cs + '（CIT 員警）進駐身旁協助降階，引導移動或送醫時將同步陪同！');
  } else {
    radio(inc, q.cs, '已協調 ' + obj.cs + ' 調整警戒位置至' + (df < 0 ? '屋外門外警戒區' : tacNm(B, df, dc)) + '。');
  }
  q.task = 'idle';
  q.tf = q.f;
  q.tc = q.c;
  q.psychTgt = null;
}

// 員警就近牽制家屬或施暴方
function tacPsychHoldFam(inc, B, q, obj, holdF, wasEsc) {
  const P = B.psych;

  if (obj.holdFam != null) {
    const of = P.fams.find((x) => x.id === obj.holdFam);
    if (of) of.heldBy = null;
  }
  obj.holdFam = holdF.id;
  holdF.heldBy = obj.id;
  obj.behavior = 'hold';
  obj.speech = '';
  obj.speechT = 0;
  obj.sayCd = 2;
  obj.f = holdF.f;
  obj.c = holdF.c;
  obj.ox = (holdF.ox || 0) + 0.2;
  obj.oy = (holdF.oy || 0) + 0.12;
  if (wasEsc) {
    P.emo = Math.max(10, P.emo - 6);
    P.viol = Math.max(0, P.viol - 7);
  }
  if (holdF.type === 'perpetrator') {
    P.emo = Math.max(10, P.emo - 12);
    P.viol = Math.max(8, P.viol - 28);
    radio(
      inc,
      obj.cs,
      '收到！警方已依法牽制隔離施暴方（' + holdF.nm + '），受害當事人安全無虞，救護組可安心進房評估傷勢與通報 113！',
    );
    tacEvt(inc, B, 'milestone', '警方成功牽制隔離家暴施暴方');
  } else {
    P.emo = Math.max(10, P.emo - 4);
    radio(
      inc,
      obj.cs,
      '收到，由本組就近牽制' + holdF.nm + '（' + TAC_PSYCH_FAM_META[holdF.type].nm + '），不讓他再靠近或刺激當事人。',
    );
    tacEvt(inc, B, 'milestone', '員警牽制' + TAC_PSYCH_FAM_META[holdF.type].nm + '（' + holdF.nm + '）');
  }
  q.task = 'idle';
  q.tf = q.f;
  q.tc = q.c;
  q.psychTgt = null;
}

// 陪同當事人換到安靜空間，或自願步出上救護車
function tacPsychGuidePat(inc, B, q, obj, df, dc) {
  const P = B.psych;

  const comp = tacPsychCompanions(B, P);
  const compNames = [];
  if (df < 0) {
    for (const cf of comp.fams) {
      cf.accompanying = 1;
      cf.speech = '我陪你一起去醫院，別怕。';
      cf.speechT = 4;
      cf.sayCd = 5;
      compNames.push(cf.nm + '（安撫家屬）');
    }
    for (const cp of comp.pol) {
      cp.accompanying = 1;
      cp.speech = '我陪你一起走出去上救護車，放心。';
      cp.speechT = 4;
      cp.sayCd = 5;
      compNames.push(cp.cs + '（CIT 員警）');
    }
    if (compNames.length) {
      P.pat.speech = '有你陪我去醫院，我比較安心了…';
      P.pat.speechT = 4;
    }
    P.pat.state = 'walking';
    q.psychCarry = 1;
    q.carry = 1;
    q.escort = 1;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    q.psychTgt = null;
    radio(
      inc,
      q.cs,
      P.prof.patLbl +
        '同意自願配合就醫！正溫和陪伴步出前往救護車送醫' +
        (compNames.length ? '，' + compNames.join('、') + '同步隨行並陪同就醫！' : '。'),
    );
  } else {
    obj.f = df;
    obj.c = dc;
    for (const cf of comp.fams) {
      cf.f = df;
      cf.c = dc;
      cf.isolated = 0;
      cf.speech = '我跟你一起過去，別擔心。';
      cf.speechT = 3.6;
      compNames.push(cf.nm + '（安撫家屬）');
    }
    for (const cp of comp.pol) {
      cp.f = df;
      cp.c = dc;
      cp.speech = '我們一起移步過去，放輕鬆。';
      cp.speechT = 3.6;
      compNames.push(cp.cs + '（CIT 員警）');
    }
    if (compNames.length) {
      P.emo = Math.max(10, P.emo - 3);
      P.pat.speech = '好，你跟我一起過去…';
      P.pat.speechT = 3.2;
    }
    radio(
      inc,
      q.cs,
      '已引導' +
        P.prof.patLbl +
        '移步至' +
        tacNm(B, df, dc) +
        '較安靜空間' +
        (compNames.length ? '，身旁的' + compNames.join('、') + '同步隨行陪伴！' : '。'),
    );
    q.task = 'idle';
    q.tf = q.f;
    q.tc = q.c;
    q.psychTgt = null;
  }
}
