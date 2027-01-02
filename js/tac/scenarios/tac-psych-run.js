// 精神急症場景的任務執行：言語降階、止血、身體評估與強制約束（引導移動在 tac-psych-guide.js）
'use strict';

/** 救護組配備帶來的處置速度倍率；其他編組為 1 @param {any} q */
function tacPsychSpd(q) {
  const emsG = q.ty === 'ems' && hqGearStats().ems;
  return emsG ? emsG.spdMult : 1;
}

/** 精神急症專屬任務的每幀推進；回傳 true＝已處理 */
function tacPsychTask(inc, B, q, k, cl, dt) {
  const P = B.psych;
  if (!P) return false;

  if (k === 'deesc') return tacPsychTaskDeesc(inc, B, q, dt);
  if (k === 'assess')
    return P.phase === 'injured' ? tacPsychTaskBleed(inc, B, q, dt) : tacPsychTaskAssess(inc, B, q, dt);
  if (k === 'guide') return tacPsychTaskGuide(inc, B, q, dt);
  if (k === 'restrain') return tacPsychTaskRestrain(inc, B, q, dt);
  return false;
}

// 言語降階
function tacPsychTaskDeesc(inc, B, q, dt) {
  const P = B.psych,
    isEms = q.ty === 'ems',
    spdMult = tacPsychSpd(q);

  const need = q.psychNeed || (isEms ? (q.als ? 6.2 : 8.2) : 8.8);
  const roleM = isEms ? (q.als ? 1.2 : 1) : 0.85;
  // 隔門言語勸導（反鎖房門）
  if (P.doorLocked) return tacPsychTaskDoorTalk(inc, B, q, need, roleM * spdMult, dt);
  const hostileNear = P.fams.some(
    (f) =>
      (f.type === 'hostile' || f.type === 'agitate' || (f.type === 'perpetrator' && !P.perpCuffed)) &&
      f.heldBy == null &&
      tacPsychSameOrAdj(B, f, P.pat) === 2,
  );
  const polEscNear = P.pol.some((p) => p.behavior === 'escalate' && tacPsychSameOrAdj(B, p, P.pat) === 2);
  const eff =
    (isEms ? (q.als ? 1.25 : 1) : 0.85) *
    spdMult *
    (hostileNear ? 0.62 : 1) *
    (polEscNear ? 0.58 : 1) *
    (tacPsychAlone(B, q) ? PSY_ALONE : 1) *
    (P.health ? 1.12 : 1) *
    (P.crowd && P.crowd.know ? TAC_CROWD_KNOWN : 1);
  // 同一時間只由一個人跟當事人說話，其他組不會讓情緒降得更快
  dt *= tacTeamF(inc, B, q, 'deesc', 'deesc', eff, dt);
  q.wk = (q.wk || 0) + dt * eff;
  P.emo = Math.max(
    12,
    P.emo - dt * (isEms ? (q.als ? 5.2 : 3.8) : 3.2) * (hostileNear ? 0.55 : 1) * (polEscNear ? 0.5 : 1),
  );
  P.viol = Math.max(
    0,
    P.viol - dt * (isEms ? (q.als ? 3.8 : 2.7) : 2.3) * (hostileNear ? 0.55 : 1) * (polEscNear ? 0.5 : 1),
  );
  if (rng() < dt * 0.35) tacSay(q, 'deesc', B);
  if (q.wk >= need) {
    q.wk = 0;
    P.deescN++;
    const cleanBonus = !hostileNear && !polEscNear ? 1.35 : 1;
    P.emo = Math.max(10, P.emo - (isEms ? (q.als ? 14 : 10) : 8.5) * cleanBonus);
    P.viol = Math.max(0, P.viol - (isEms ? (q.als ? 13 : 9) : 7.5) * cleanBonus);
    q.task = 'idle';
    q.tf = q.f;
    q.tc = q.c;
    radio(
      inc,
      q.cs,
      '完成一輪言語降階！' +
        P.prof.patLbl +
        '情緒溫度降至 ' +
        Math.round(P.emo) +
        '、暴力傾向降至 ' +
        Math.round(P.viol) +
        (hostileNear || polEscNear
          ? '（現場仍有干擾源在同室，建議先隔離）'
          : P.emo <= 48 && !P.assessed
            ? '，可由救護組接續執行「身體評估」。'
            : '。'),
    );
    if (P.emo <= 40) tacEvt(inc, B, 'milestone', '言語降階成功，當事人情緒穩定');
  }
  return true;
}

// 房門反鎖：隔門勸導自行開門
function tacPsychTaskDoorTalk(inc, B, q, need, eff, dt) {
  const P = B.psych,
    isEms = q.ty === 'ems';

  dt *= tacTeamF(inc, B, q, 'deesc', 'deesc', eff, dt);
  q.wk = (q.wk || 0) + dt * eff;
  if (!P.unresponsive) {
    const perpBad = P.dvMode && !tacPsychPerpSafe(B, P);
    const m = perpBad ? 0.45 : 1;
    P.emo = Math.max(18, P.emo - dt * (isEms ? (q.als ? 4.6 : 3.4) : 2.9) * m);
    P.viol = Math.max(0, P.viol - dt * (isEms ? (q.als ? 3.2 : 2.2) : 1.9) * m);
  }
  if (rng() < dt * 0.35) tacSay(q, 'deesc', B);
  if (q.wk >= need) {
    q.wk = 0;
    P.deescN++;
    q.task = 'idle';
    q.tf = q.f;
    q.tc = q.c;
    if (P.unresponsive) {
      P.triedTalkUnresp = 1;
      radio(
        inc,
        q.cs,
        '⚠ 隔門反覆敲門呼喚皆毫無回應！屋內疑似意識不清或藥物過量昏迷，無法自行開門，請立即派救助（71）或幫浦（11）組執行「破門」進入救治！',
      );
      tacEvt(inc, B, 'warn', '反鎖房門隔門呼喚無回應，急需消防組破門');
      return true;
    }
    const perpBad = P.dvMode && !tacPsychPerpSafe(B, P);
    P.emo = Math.max(15, P.emo - (isEms ? (q.als ? 13 : 9) : 8) * (perpBad ? 0.5 : 1.1));
    P.viol = Math.max(0, P.viol - (isEms ? (q.als ? 11 : 8) : 7) * (perpBad ? 0.5 : 1.1));
    if (perpBad) {
      radio(inc, q.cs, '隔門勸導中，受害方表示外面施暴方尚未隔離仍不敢開門！請先請警方牽制隔離施暴方。');
    } else if (P.emo <= 56 || (P.deescN >= 2 && P.emo <= 65)) {
      tacPsychUnlockDoor(inc, B, P, q);
    } else {
      radio(
        inc,
        q.cs,
        '完成一輪隔門勸導，屋內情緒降至 ' +
          Math.round(P.emo) +
          '，已願意隔門對話！再接續一輪「言語降階」即可勸導自行解鎖開門（或急迫時由消防破門）。',
      );
    }
  }
  return true;
}

// 自傷患者止血急救
function tacPsychTaskBleed(inc, B, q, dt) {
  const P = B.psych,
    spdMult = tacPsychSpd(q);

  q.wk = (q.wk || 0) + dt * (q.als ? 1.25 : 1) * spdMult;
  if (rng() < dt * 0.35) tacSay(q, 'assess', B);
  if (q.wk >= (q.als ? 5 : 6.8)) {
    q.wk = 0;
    P.bleedCtl = 1;
    P.assessed = 1;
    P.pat.state = 'restrained';
    q.psychCarry = 1;
    q.carry = 1;
    q.escort = 0;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    radio(inc, q.cs, '傷口加壓止血包紮完成' + (q.als ? '、已建立靜脈輸液' : '') + '，生命徵象勉強穩定，擔架搬運送醫！');
    tacEvt(inc, B, 'milestone', '自傷患者止血急救完成，擔架後送');
  }
  return true;
}

// 身體評估
function tacPsychTaskAssess(inc, B, q, dt) {
  const P = B.psych,
    spdMult = tacPsychSpd(q);

  // 別組已經評估完：不重做一次
  if (P.assessed) {
    q.task = 'idle';
    q.wk = 0;
    return true;
  }
  if (P.health && !P.health.coAssess && !P.health.coDone) tacPsychStartNurseAssess(inc, B, P);
  const need = q.psychNeed || (q.als ? 5.2 : 7.6);
  const nurseM =
    P.health && P.health.coAssess ? (P.isTrain7 || P.health.role === 'school' ? CIT_NURSE : citNurseMult()) : 1;
  q.wk = (q.wk || 0) + dt * (q.als ? 1.2 : 1) * spdMult * nurseM * (P.hist ? 1.25 : 1);
  if (P.health && P.health.coAssess) P.emo = Math.max(10, P.emo - dt * 1.2);
  if (rng() < dt * 0.35) tacSay(q, 'assess', B);
  if (q.wk >= need) {
    q.wk = 0;
    P.assessed = 1;
    q.task = 'idle';
    q.tf = q.f;
    q.tc = q.c;
    // 反鎖破門後之昏迷藥物過量：立即呼吸道處置並擔架後送
    if (P.unresponsive) {
      P.pat.state = 'restrained';
      P.restrained = 1;
      P.assessReport = {
        org: q.als ? P.organic.alsTxt : P.organic.blsTxt,
        legal: '【緊急送醫】當事人意識不清併呼吸偏慢，已暢通呼吸道、給氧並收齊現場藥袋，立即擔架搬運緊急送醫！',
        nurse: '',
      };
      q.psychCarry = 1;
      q.carry = 1;
      q.escort = 0;
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
      radio(inc, q.cs, '身體評估完成！' + P.assessReport.org + ' 立即擔架搬運緊急送醫！');
      tacEvt(inc, B, 'milestone', '完成昏迷過量患者評估，緊急擔架後送');
      return true;
    }

    if (P.dvMode) P.reported113 = 1;
    const orgStr = tacPsychOrgTxt(P, q);
    const fixStr = tacPsychOrgFix(P, q);
    P.canDeclineNow = !!(P.prof.canDecline && !P.organic && !P.legalMet && !P.prof.mustTx);

    const legalStr = tacPsychLegalTxt(P, !!fixStr);
    const nurseStr = P.health ? tacPsychNurseTxt(P) : '';
    P.assessReport = { org: orgStr + (fixStr ? ' ' + fixStr : ''), legal: legalStr, nurse: nurseStr };
    radio(
      inc,
      q.cs,
      '身體評估完成' +
        (P.health ? '（' + P.health.nm + '會同）' : '') +
        '！' +
        P.assessReport.org +
        ' ' +
        P.assessReport.legal +
        (nurseStr ? ' ' + nurseStr : ''),
    );
    tacEvt(
      inc,
      B,
      'milestone',
      '完成身體評估' +
        (P.dvMode ? '（含 113 家暴通報）' : P.health ? '（' + P.health.nm + '會同判定）' : '（醫療鑑別＋風險要件）'),
    );
  }
  return true;
}

// 身體評估的醫療鑑別結果
function tacPsychOrgTxt(P, q) {
  return P.organic
    ? q.als
      ? P.organic.alsTxt
      : P.organic.blsTxt
    : P.dvMode
      ? '身體檢查為雙臂輕微瘀青擦傷、意識清晰、生命徵象穩定，已完成清創包紮與 113 家暴責任通報！'
      : P.incKind === 'hypervent'
        ? '血氧 99%、雙側呼吸音清澈、心電圖無缺血變化，排除氣喘與心因性胸痛，確認為單純情緒誘發過度換氣！'
        : P.incKind === 'polfake'
          ? '血氧 99%、心電圖竇性心律正常、無呼吸喘鳴或壓痛異常，排除真性胸痛與心肺急症！'
          : P.incKind === 'drunk'
            ? '血氧 98%、血糖正常、雙側瞳孔等大無頭部外傷痕跡，為單純急性酒醉。'
            : P.incKind === 'campus'
              ? '血氧 99%、呼吸與脈搏趨穩、無明顯自傷裂傷與生理急症，研判為急性校園情緒危機。'
              : '生命徵象、血氧（98%）、指尖血糖（104 mg/dL）均正常，初步排除急性低血糖／缺氧／頭部外傷，研判為急性精神急症。';
}

// 低血糖與缺氧可現場改善：處置後情緒與認知回穩，回傳處置說明（不適用回傳空字串）
function tacPsychOrgFix(P, q) {
  let fixStr = '';
  if (P.organic && (P.organic.id === 'hypoglycemia' || P.organic.id === 'hypoxia')) {
    P.cog = Math.min(85, P.cog + 38);
    P.cog0 = Math.max(P.cog0, P.cog);
    P.emo = Math.max(10, P.emo - 16);
    P.viol = Math.max(0, P.viol - 18);
    P.legalMet = false;
    P.selfHarm = false;
    P.harmOthers = false;
    P.reversed = 1;
    fixStr =
      P.organic.id === 'hypoglycemia'
        ? (q.als ? '已靜脈推注 50% 葡萄糖，' : '已給予口服葡萄糖凝膠，') +
          '數分鐘後意識轉清、躁動明顯緩解，改為陪同自願就醫。'
        : '持續高流量給氧後血氧回升、躁動緩解，改為陪同自願就醫。';
  }

  return fixStr;
}

// 送醫方式判定
function tacPsychLegalTxt(P, fixed) {
  let legalStr;
  if (fixed) {
    legalStr = '【送醫判定】病因為可逆的器質性急症，已處置改善，情緒穩定後請以「引導移動」陪同自願上救護車。';
  } else if (P.organic) {
    legalStr =
      '【緊急送醫】檢出器質性急症／中重度外傷（' +
      P.organic.nm +
      '），必須送醫不可拒送！' +
      (P.legalMet || P.cog < 45 ? '請執行「強制約束」擔架送醫。' : '請以「引導移動」陪伴上救護車送醫。');
  } else if (P.canDeclineNow) {
    legalStr =
      '【結案選項】排除生理急症且無強制就醫要件！可於情緒穩定後點右欄「✅ ' +
      P.prof.declineLbl +
      '」結案，或以「引導移動」陪同自願送醫。';
  } else if (P.legalMet) {
    legalStr =
      '【強制就醫要件：符合】具' +
      (P.selfHarm && P.harmOthers ? '自傷及傷人之虞' : P.selfHarm ? '自傷之虞' : '傷人之虞') +
      '，且認知功能偏低（' +
      Math.round(P.cog) +
      '），建議執行「強制約束」安全送醫。';
  } else {
    legalStr =
      '【送醫要件：自願就醫】認知功能尚足（' +
      Math.round(P.cog) +
      '），情緒穩定後請以「引導移動」陪伴' +
      P.prof.patLbl +
      '自願步出上救護車！';
  }

  return legalStr;
}

// 衛生局、自殺防治或學校人員的會同判定
function tacPsychNurseTxt(P) {
  let nurseStr;

  const cm = tacPsychCollabMeta(P.health);
  P.health.coAssess = 0;
  P.health.coDone = 1;
  P.health.sayCd = 7;
  if (P.health.role === 'school') {
    if (P.organic || P.legalMet) {
      nurseStr = '【校護／輔導室聯合判定】檢出高風險自傷或生理急症，已緊急通知家長與導師至急診會合，請救護組協助送醫！';
      P.health.speech = '已通知家長前往急診會合，請救護組安全護送就醫！';
    } else {
      nurseStr =
        '【校護／輔導室聯合判定】學生情緒趨緩且無明顯外傷，可依意願送醫評估，或點右欄「交由輔導室與家長接手」安全結案！';
      P.health.speech = '學生平穩多了，可交由輔導室與家長接手照護，或陪同就醫！';
    }
  } else if (P.reversed) {
    nurseStr = '【' + cm.short + '會同判定】確認屬可逆器質性急症非單純精神發作，處置後已改善，協調陪同自願就醫追蹤。';
    P.health.speech = '確認是身體急症不是單純發作，我們陪同自願送醫！';
  } else if (P.legalMet) {
    nurseStr = '【' + cm.short + '會同判定】綜合病史與現場高風險，符合強制護送就醫要件，已通報指定責任醫院急診收治！';
    P.health.speech = '會同判定須強制送醫，已通知責任醫院急診接手！';
  } else {
    nurseStr = '【' + cm.short + '會同判定】個案仍具溝通與病識感，無須強制約束，建議溫和勸導並安排自願就醫！';
    P.health.speech = '會同評估可自願就醫，已聯繫責任醫院，請陪伴步出上車！';
  }
  P.health.speechT = 4.5;
  return nurseStr;
}

// 保護性強制約束
function tacPsychTaskRestrain(inc, B, q, dt) {
  const P = B.psych,
    spdMult = tacPsychSpd(q);

  const need = q.psychNeed || 6.5;
  if (q.mate) return true; // 等另一個人回來，兩人一起才動手
  q.wk = (q.wk || 0) + dt * (q.als ? 1.2 : 1) * spdMult;
  if (rng() < dt * 0.4) tacSay(q, 'restrain', B);
  if (!P.handedOver && P.emo > 62 && !q._resChk && q.wk > need * 0.45 && tacPsychResist(inc, B, q)) return true;
  if (q.wk >= need) {
    q.wk = 0;
    q._resChk = 0;
    P.restrained = 1;
    P.pat.state = 'restrained';
    const comp = tacPsychCompanions(B, P),
      compNames = [];
    for (const cf of comp.fams) {
      cf.accompanying = 1;
      cf.speech = '我在你旁邊，到醫院就沒事了！';
      cf.speechT = 4;
      compNames.push(cf.nm + '（安撫家屬）');
    }
    for (const cp of comp.pol) {
      cp.accompanying = 1;
      cp.speech = '我們隨車護送，確保全程安全。';
      cp.speechT = 4;
      compNames.push(cp.cs + '（CIT 員警）');
    }
    q.psychCarry = 1;
    q.carry = 1;
    q.escort = 0;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    radio(
      inc,
      q.cs,
      '保護性強制約束完成（確認呼吸道與末梢循環正常），擔架搬運' +
        P.prof.patLbl +
        '前往救護車送醫' +
        (compNames.length ? '，' + compNames.join('、') + '同步陪同就醫！' : '！'),
    );
    tacEvt(inc, B, 'milestone', '完成保護性強制約束，擔架搬運上車');
  }
  return true;
}

// 情緒未降就約束：可能暴力反抗或弄傷救護員；回傳 true＝約束中斷
function tacPsychResist(inc, B, q) {
  const P = B.psych,
    emsG = hqGearStats().ems;

  q._resChk = 1;
  const noPol = P.prof.polMode !== 'none' && (!P.polArrived || !P.pol.length || inc.pol < POL_ST.here);
  if (P.viol >= (noPol ? 58 : 72) && rng() < (noPol ? 0.72 : 0.55)) {
    q.wk = 0;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    tacPsychEscalateRTF(
      inc,
      B,
      noPol ? '無警力戒護下強行約束引發激烈暴力反抗' : '未充分降階即強行約束引發激烈暴力反抗',
    );
    return true;
  }
  const hHitM = tacHelmetHitMult(q, false);
  const hDmgM = tacHelmetDmgMult(q, false);
  const helmOn = hDmgM < 1,
    vestOn = !!(emsG && emsG.stabVest);
  const hitP = Math.min(0.92, (noPol ? 0.8 : 0.45) * (emsG ? emsG.stabHitMult : 1) * hHitM);
  if (rng() < hitP) {
    const dmg = (noPol ? 0.26 + rng() * 0.18 : 0.18 + rng() * 0.14) * (emsG ? emsG.stabDmgMult : 1) * hDmgM;
    q.hp = Math.max(noPol ? 0.22 : 0.35, q.hp - dmg);
    q.inj = 1;
    const pLbl =
      vestOn && helmOn
        ? '防刺背心與 ABS 救護岩盔吸收衝擊'
        : vestOn
          ? '防刺背心吸收衝擊'
          : helmOn
            ? 'ABS 救護岩盔護住頭部緩衝衝撞'
            : '';
    radio(
      inc,
      q.cs,
      pLbl
        ? '約束過程中患者掙扎衝撞' + (noPol ? '（無警力協同壓制）' : '') + '，' + pLbl + '，救護員穩定完成壓制！'
        : '約束過程中患者劇烈掙扎' + (noPol ? '（現場缺乏警力保護）' : '') + '，未穿防刺背心與岩盔導致救護員負傷！',
    );
    if (q.hp < 0.3) {
      tacDown(inc, B, q, '無警力戒護下強制約束遭患者反抗重傷');
      return true;
    }
  }
  return false;
}
