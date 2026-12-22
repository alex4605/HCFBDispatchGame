// 戰術指揮：精神急症場景的任務指令（可否下令、下令、任務執行、場外處置）與戰術 AI；狀態與推演在 tac-psych.js
'use strict';
function tacPsychCan(B, q, k, f, c) {
  const P = B.psych;
  if (!P) return null;
  // 若已昇階 RTF 且尚未壓制完成，defer 'rtf' 給 sc6，其餘 CIT 處置暫時鎖定
  if (P.phase === 'rtf' && B.rtf && !B.rtf.cleared) {
    if (k === 'rtf') return null;
    if (k === 'deesc' || k === 'assess' || k === 'guide' || k === 'restrain')
      return P.rtfTarget === 'perp'
        ? '施暴方正暴力攻擊，警方壓制上銬中；請退避安全區待警方控制施暴方後再入室保護受害方'
        : '患者已暴力失控，警方正壓制上銬中；請退避安全區待警方控場交接後再行強制約束';
    return null;
  }
  if (P.phase === 'injured' && (k === 'deesc' || k === 'assess' || k === 'guide' || k === 'restrain')) {
    if (q.ty !== 'ems') return '當事人已自傷出血，需由救護編組（91／95）攜帶急救器材執行「身體評估」止血急救';
    if (k !== 'assess') return '當事人已自傷出血，請改以「身體評估」立即止血急救並擔架後送';
    if (f !== undefined && (f !== P.pat.f || c !== P.pat.c))
      return '請點選當事人所在位置（' + tacNm(B, P.pat.f, P.pat.c) + '）';
    return P.bleedCtl ? '已完成止血，正擔架後送' : '';
  }
  if (k === 'deesc' || k === 'assess' || k === 'guide' || k === 'restrain') {
    if (q.task === 'station') return '駐守' + tacStnDef(q.stn).n + '，請先撤除站點';
    if (k === 'assess' && q.ty !== 'ems') return '身體評估需使用血氧機、血糖機等救護器材，僅限救護編組（91／95）執行';
    if (k === 'restrain' && q.ty !== 'ems') return '保護性強制約束需使用約束器材與擔架，僅限救護編組（91／95）執行';
    if ((k === 'deesc' || k === 'guide') && !tacPsychHumanSq(q))
      return '此指令需由人員編組執行（雲梯、機器人、救生艇除外）';
    if (P.transported) return P.declined ? '本案已完成現場處置結案' : '當事人已安全上救護車送醫';
    if (k === 'guide') {
      if (f === undefined) return '';
      if (TAC.guideTgt) {
        const obj = tacPsychGuideTarget(B, TAC.guideTgt);
        if (!obj) return '找不到指定的引導對象';
        if (TAC.guideTgt.kind === 'pat') {
          if (P.doorLocked) return '房門仍處於反鎖狀態，無法引導當事人移動；請先隔門「言語降階」勸導開門或派消防組破門';
          if (f < 0) {
            if (P.escalated && P.rtfTarget !== 'perp') return '患者曾暴力失控且已由警方上銬，須改執行「強制約束」送醫';
            if (P.handedOver) return '患者已由警方上銬交接，須改執行「強制約束」送醫';
            if (!P.assessed) return '請先由救護組完成「身體評估」（醫療鑑別＋風險要件），再安排送醫';
            if (P.dvMode && !tacPsychPerpSafe(B, P))
              return '施暴方尚未隔離！請先由警方牽制或隔離施暴方，再護送受害方離開';
            if (P.emo > 45) return '當事人情緒溫度仍偏高（' + Math.round(P.emo) + '），請先以「言語降階」降至 45 以下';
            if (P.cog < 45 || P.legalMet)
              return (
                '當事人認知功能不足（' +
                Math.round(P.cog) +
                '）或符強制就醫要件，無法自願配合，請改由救護組執行「強制約束」送醫'
              );
          }
        }
      }
      return '';
    }
    const onPat = f === undefined || (f === P.pat.f && c === P.pat.c);
    const onLockAdj = f !== undefined && P.doorLocked && f === P.pat.f && P.lockAdj && P.lockAdj.includes(c);
    if (k === 'deesc') {
      if (P.handedOver) return '患者已由警方上銬交接，請由救護組直接執行「強制約束」送醫';
      if (!onPat && !onLockAdj)
        return P.doorLocked
          ? '請點選反鎖房間（' + tacNm(B, P.pat.f, P.pat.c) + '）或門外相鄰空間執行隔門勸導'
          : '請點選當事人所在位置（' + tacNm(B, P.pat.f, P.pat.c) + '）';
      return '';
    }
    if (!onPat) return '請點選當事人所在位置（' + tacNm(B, P.pat.f, P.pat.c) + '）';
    if (P.doorLocked)
      return '房門反鎖中！請先在門外執行「言語降階」隔門勸導自行開門，或派救助（71）／幫浦（11）組「破門」進入';
    if (k === 'assess') {
      if (P.assessed) return '已完成身體評估與送醫要件判定';
      if (P.dvMode && !tacPsychPerpSafe(B, P)) {
        const perp = tacPsychPerp(P);
        if (perp && tacPsychSameOrAdj(B, perp, P.pat) === 2)
          return '施暴方仍在受害者同室且未隔離！請先以右欄「👮 牽制」或「引導移動」隔離施暴方再進房評估';
      }
      if (!P.handedOver && !P.unresponsive && P.emo > 58)
        return (
          '當事人情緒溫度過高（' + Math.round(P.emo) + '），拒絕近身接觸；請先隔離干擾源並執行「言語降階」至 58 以下'
        );
      return '';
    }
    if (k === 'restrain') {
      if (P.restrained) return '已完成強制約束，正搬運上車中';
      if (P.handedOver) return '';
      if (!P.assessed) return '請先完成「身體評估」確認醫療鑑別與強制就醫要件，再評估是否需強制約束';
      if (P.dvMode)
        return '家暴受害方意識清楚且非強制精神就醫對象，請以「引導移動」陪伴就醫或於右欄簽具拒送並完成 113 通報';
      if (P.cog >= 45 && !P.legalMet)
        return (
          '當事人認知功能充足（' +
          Math.round(P.cog) +
          '）且無須強制約束，請先降階後以「引導移動」陪伴自願上救護車' +
          (P.canDeclineNow ? '，或於右欄執行【' + P.prof.declineLbl + '】' : '')
        );
      return '';
    }
  }
  return null;
}

function tacPsychOrder(inc, B, q, k, f, c, quiet) {
  const P = B.psych;
  if (!P) return null;
  if (k !== 'deesc' && k !== 'assess' && k !== 'guide' && k !== 'restrain') return null;
  if (k === 'guide') {
    const tgt = q._aiGuideTgt || TAC.guideTgt;
    if (!tgt) {
      if (!quiet) msg = '請先點選要引導的對象（當事人／家屬／員警）';
      return false;
    }
    const obj = tacPsychGuideTarget(B, tgt);
    if (!obj) {
      if (!quiet) msg = '找不到指定對象';
      return false;
    }
    if (tgt.kind === 'pat') {
      const why = tacPsychCan(B, q, 'guide', f, c);
      if (why) {
        if (!quiet) tacNo(inc, q, why);
        return false;
      }
    }
    const destF = f < 0 ? -1 : f,
      destC = f < 0 ? 0 : c;
    q.prev = null;
    q.wk = 0;
    q.task = 'guide';
    q.psychTgt = {
      kind: tgt.kind,
      id: tgt.id,
      label: tgt.label,
      destF,
      destC,
      holdFam: tgt.holdFam != null ? tgt.holdFam : null,
    };
    q.psychNeed = tgt.kind === 'pat' ? 3.2 : obj.f < 0 ? 1.6 : 2.4;
    if (obj.f < 0) {
      q.tf = q.f >= 0 ? q.f : -1;
      q.tc = q.f >= 0 ? q.c : 0;
      q.ent = null;
    } else {
      q.tf = obj.f;
      q.tc = obj.c;
      q.ent = q.f < 0 ? tacBestEnt(B, q.side, q.tf, q.tc, false, q) : null;
    }
    q._aiGuideTgt = null;
    if (!quiet)
      radio(
        inc,
        q.cs,
        '收到，' +
          (obj.f < 0 ? '協調門外' : '前往引導') +
          '【' +
          tgt.label +
          '】移動至' +
          (destF < 0 ? '屋外安全區' : tacNm(B, destF, destC)) +
          '。',
      );
    return true;
  }
  q.prev = null;
  q.wk = 0;
  q.task = k;
  if (k === 'deesc' && P.doorLocked && P.lockAdj && P.lockAdj.length) {
    q.tf = P.pat.f;
    q.tc = P.lockAdj.includes(c) ? c : P.lockAdj[0];
  } else {
    q.tf = P.pat.f;
    q.tc = P.pat.c;
  }
  q.ent = q.f < 0 ? tacBestEnt(B, q.side, q.tf, q.tc, false, q) : null;
  if (k === 'deesc')
    q.psychNeed = P.doorLocked
      ? P.unresponsive
        ? 3.2
        : q.ty === 'ems'
          ? q.als
            ? 5.5
            : 7.2
          : 7.8
      : q.ty === 'ems'
        ? q.als
          ? 6.2
          : 8.2
        : 8.8;
  else if (k === 'assess') {
    q.psychNeed = q.als ? 5.2 : 7.6;
    if (P.phase !== 'injured' && !P.doorLocked) tacPsychStartNurseAssess(inc, B, P);
  } else if (k === 'restrain')
    q.psychNeed = (q.als ? 5.2 : 7.8) * (typeof hqGearStats === 'function' && hqGearStats().ems.stabVest ? 0.86 : 1);
  const colNote =
    k === 'assess' && P.health && P.phase !== 'injured' && !P.doorLocked
      ? '（' + P.health.nm + '同步入室會同評估）'
      : '';
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，前往' +
        tacNm(B, q.tf, q.tc) +
        (k === 'deesc' && P.doorLocked
          ? '隔門執行「言語降階」勸導開門'
          : '對' + P.prof.patLbl + '執行「' + TAC_TASK[k] + '」') +
        colNote +
        '。',
    );
  return true;
}

function tacPsychTask(inc, B, q, k, cl, dt) {
  const P = B.psych;
  if (!P) return false;
  const emsG = typeof hqGearStats === 'function' ? hqGearStats().ems : null;
  const isEms = q.ty === 'ems';
  const spdMult = isEms && emsG ? emsG.spdMult : 1;

  if (k === 'deesc') {
    const need = q.psychNeed || (isEms ? (q.als ? 6.2 : 8.2) : 8.8);
    const roleM = isEms ? (q.als ? 1.2 : 1) : 0.85;
    // 隔門言語勸導（反鎖房門）
    if (P.doorLocked) {
      const eff = roleM * spdMult;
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
      (P.health ? 1.12 : 1);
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

  if (k === 'assess' && P.phase === 'injured') {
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
      radio(
        inc,
        q.cs,
        '傷口加壓止血包紮完成' + (q.als ? '、已建立靜脈輸液' : '') + '，生命徵象勉強穩定，擔架搬運送醫！',
      );
      tacEvt(inc, B, 'milestone', '自傷患者止血急救完成，擔架後送');
    }
    return true;
  }

  if (k === 'assess') {
    if (P.health && !P.health.coAssess && !P.health.coDone) tacPsychStartNurseAssess(inc, B, P);
    const need = q.psychNeed || (q.als ? 5.2 : 7.6);
    const nurseM = P.health && P.health.coAssess ? 1.22 : 1;
    q.wk = (q.wk || 0) + dt * (q.als ? 1.2 : 1) * spdMult * nurseM;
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
          byAls: !!q.als,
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
      let orgStr = P.organic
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

      P.canDeclineNow = !!(P.prof.canDecline && !P.organic && !P.legalMet && !P.prof.mustTx);

      let legalStr;
      if (fixStr) {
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

      let nurseStr = '';
      if (P.health) {
        const cm = tacPsychCollabMeta(P.health);
        P.health.coAssess = 0;
        P.health.coDone = 1;
        P.health.sayCd = 7;
        if (P.health.role === 'school') {
          if (P.organic || P.legalMet) {
            nurseStr =
              '【校護／輔導室聯合判定】檢出高風險自傷或生理急症，已緊急通知家長與導師至急診會合，請救護組協助送醫！';
            P.health.speech = '已通知家長前往急診會合，請救護組安全護送就醫！';
          } else {
            nurseStr =
              '【校護／輔導室聯合判定】學生情緒趨緩且無明顯外傷，可依意願送醫評估，或點右欄「交由輔導室與家長接手」安全結案！';
            P.health.speech = '學生平穩多了，可交由輔導室與家長接手照護，或陪同就醫！';
          }
        } else if (P.reversed) {
          nurseStr =
            '【' + cm.short + '會同判定】確認屬可逆器質性急症非單純精神發作，處置後已改善，協調陪同自願就醫追蹤。';
          P.health.speech = '確認是身體急症不是單純發作，我們陪同自願送醫！';
        } else if (P.legalMet) {
          nurseStr =
            '【' + cm.short + '會同判定】綜合病史與現場高風險，符合強制護送就醫要件，已通報指定責任醫院急診收治！';
          P.health.speech = '會同判定須強制送醫，已通知責任醫院急診接手！';
        } else {
          nurseStr = '【' + cm.short + '會同判定】個案仍具溝通與病識感，無須強制約束，建議溫和勸導並安排自願就醫！';
          P.health.speech = '會同評估可自願就醫，已聯繫責任醫院，請陪伴步出上車！';
        }
        P.health.speechT = 4.5;
      }
      P.assessReport = { org: orgStr + (fixStr ? ' ' + fixStr : ''), legal: legalStr, nurse: nurseStr, byAls: !!q.als };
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

  if (k === 'guide') {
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
    const need = q.psychNeed || 2.4;
    q.wk = (q.wk || 0) + dt * (isEms ? (q.als ? 1.15 : 1) * spdMult : 1);
    if (rng() < dt * 0.4) tacSay(q, 'guide', B);
    if (q.wk >= need) {
      q.wk = 0;
      const df = gt.destF,
        dc = gt.destC;
      P.guidedAny = 1;
      if (gt.kind === 'fam') {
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
          return true;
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
      } else if (gt.kind === 'pol') {
        obj.f = df;
        obj.c = dc;
        obj.guided = 1;
        const wasEsc = obj.behavior === 'escalate';
        const holdF =
          (gt.holdFam != null &&
            P.fams.find(
              (x) => x.id === gt.holdFam && x.heldBy == null && !(x.type === 'perpetrator' && P.perpCuffed),
            )) ||
          P.fams.find(
            (x) =>
              (x.type === 'perpetrator' || x.type === 'agitate' || x.type === 'hostile') &&
              !(x.type === 'perpetrator' && P.perpCuffed) &&
              x.heldBy == null &&
              x.f === df &&
              (df < 0 || x.c === dc),
          );
        if (holdF) {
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
              '收到！警方已依法牽制隔離施暴方（' +
                holdF.nm +
                '），受害當事人安全無虞，救護組可安心進房評估傷勢與通報 113！',
            );
            tacEvt(inc, B, 'milestone', '警方成功牽制隔離家暴施暴方');
          } else {
            P.emo = Math.max(10, P.emo - 4);
            radio(
              inc,
              obj.cs,
              '收到，由本組就近牽制' +
                holdF.nm +
                '（' +
                TAC_PSYCH_FAM_META[holdF.type].nm +
                '），不讓他再靠近或刺激當事人。',
            );
            tacEvt(inc, B, 'milestone', '員警牽制' + TAC_PSYCH_FAM_META[holdF.type].nm + '（' + holdF.nm + '）');
          }
          q.task = 'idle';
          q.tf = q.f;
          q.tc = q.c;
          q.psychTgt = null;
          return true;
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
          radio(
            inc,
            q.cs,
            '已協調 ' + obj.cs + ' 調整警戒位置至' + (df < 0 ? '屋外門外警戒區' : tacNm(B, df, dc)) + '。',
          );
        }
        q.task = 'idle';
        q.tf = q.f;
        q.tc = q.c;
        q.psychTgt = null;
      } else if (gt.kind === 'pat') {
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
    }
    return true;
  }

  if (k === 'restrain') {
    const need = q.psychNeed || 6.5;
    q.wk = (q.wk || 0) + dt * (q.als ? 1.2 : 1) * spdMult;
    if (rng() < dt * 0.4) tacSay(q, 'restrain', B);
    if (!P.handedOver && P.emo > 62 && !q._resChk && q.wk > need * 0.45) {
      q._resChk = 1;
      const noPol = P.prof.polMode !== 'none' && (!P.polArrived || !P.pol.length || inc.pol < 2);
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
      const hHitM = typeof tacHelmetHitMult === 'function' ? tacHelmetHitMult(q, false) : 1;
      const hDmgM = typeof tacHelmetDmgMult === 'function' ? tacHelmetDmgMult(q, false) : 1;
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
        if (q.hp < 0.3 && typeof tacDown === 'function') {
          tacDown(inc, B, q, '無警力戒護下強制約束遭患者反抗重傷');
          return true;
        }
      }
    }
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

  return false;
}

function tacPsychOutside(inc, B, q) {
  const P = B.psych;
  if (!P || !q.psychCarry) return;
  q.psychCarry = 0;
  q.carry = 0;
  q.escort = 0;
  const acc = [];
  for (const f of P.fams)
    if (f.accompanying) {
      f.accompanying = 0;
      f.boarded = 1;
      f.f = -1;
      acc.push(f.nm + '（安撫家屬）');
    }
  for (const p of P.pol)
    if (p.accompanying) {
      p.accompanying = 0;
      p.boarded = 1;
      p.f = -1;
      acc.push(p.cs + '（CIT 員警）');
    }
  P.accompanied = acc;
  P.transported = 1;
  P.pat.state = 'boarded';
  P.pat.f = -1;
  P.pat.carried = 0;
  P.resolution =
    P.phase === 'injured' || P.bleedCtl
      ? 'selfharm'
      : P.unresponsive
        ? 'overdose'
        : P.escalated && P.rtfTarget !== 'perp'
          ? 'rtf_restraint'
          : P.restrained
            ? 'restraint'
            : 'voluntary';
  P.phase = 'done';
  B.resc = 1;
  B.tx = 1;
  const accTxt = acc.length ? '（' + acc.join('、') + '隨車陪同就醫）' : '';
  const desc =
    P.resolution === 'selfharm'
      ? '自傷患者止血後擔架送醫，已通知醫院急診與精神科會診。'
      : P.resolution === 'overdose'
        ? '反鎖破門救出之疑似藥物過量患者已維持呼吸道並緊急送醫！'
        : P.resolution === 'voluntary'
          ? P.prof.patLbl +
            '情緒平穩自願登上救護車送醫' +
            (P.reported113 ? '（已完成 113 家暴通報）' : '') +
            accTxt +
            '（零約束、高評鑑表現）！'
          : P.resolution === 'rtf_restraint'
            ? '警方壓制交接後，救護人員順利完成保護性約束並安全送醫' + accTxt + '！'
            : '經完整醫療鑑別與要件評估，救護人員完成保護性約束並安全擔架送醫' + accTxt + '！';
  radio(inc, q.cs, desc);
  tacEvt(inc, B, 'victim', P.prof.patLbl + '已安全登上救護車送醫' + accTxt);
  if (P.resolution === 'voluntary' && !P.sootheMoved) S.rep = Math.min(100, S.rep + (acc.length ? 1.5 : 1));
}

function tacPsychAI(inc, B, free) {
  const P = B.psych;
  if (!P || P.transported || P.phase === 'rtf') return;
  if (
    !P.polArrived &&
    inc.pol === 0 &&
    (P.prof.polMode === 'dispatch' || (P.prof.polMode === 'optional' && P.viol >= 72)) &&
    typeof callPol === 'function'
  )
    callPol(inc);
  // 反鎖昏迷或隔門無回應：由救助／幫浦組破門（無消防車時自動請援）
  if (P.doorLocked && (P.unresponsive || P.triedTalkUnresp)) {
    const fq = free.find((q) => q.ty !== 'ems' && q.ty !== 'ladder' && q.ty !== 'robot' && q.ty !== 'boat' && !q.down);
    if (fq && !B.sq.some((q) => q.task === 'force')) {
      tacOrder(inc, fq, 'force', P.pat.f, P.pat.c, 1);
      return;
    }
    if (
      !B.sq.some((q) => q.ty !== 'ems' && q.ty !== 'ladder' && !q.down) &&
      !(P.reqForceT > S.t) &&
      !inc.train &&
      typeof tacReinf === 'function'
    ) {
      P.reqForceT = S.t + 90;
      tacReinf(inc, B, 'resc');
    }
  }
  const eq = free.find((q) => q.ty === 'ems' && !q.down);
  const hq = eq || free.find((q) => tacPsychHumanSq(q) && q.task !== 'station');
  if (!hq) return;
  if (P.phase === 'injured') {
    if (eq && !P.bleedCtl && !B.sq.some((q) => q.task === 'assess')) tacOrder(inc, eq, 'assess', P.pat.f, P.pat.c, 1);
    return;
  }
  // 家暴施暴方優先由警方牽制或隔離（所有地面人員皆可協助協調）
  if (P.dvMode && !tacPsychPerpSafe(B, P)) {
    const perp = tacPsychPerp(P);
    const freePol = P.pol.find((p) => p.holdFam == null);
    if (perp && freePol && !B.sq.some((q) => q.task === 'guide' && q.psychTgt && q.psychTgt.kind === 'pol')) {
      hq._aiGuideTgt = { kind: 'pol', id: freePol.id, label: freePol.cs, holdFam: perp.id };
      tacOrder(inc, hq, 'guide', perp.f, perp.f < 0 ? 0 : perp.c, 1);
      return;
    }
    if (perp && perp.heldBy == null && P.polArrived) {
      hq._aiGuideTgt = { kind: 'fam', id: perp.id, label: perp.nm };
      tacOrder(inc, hq, 'guide', -1, 0, 1);
      return;
    }
  }
  // 反鎖房門：先隔門言語勸導
  if (P.doorLocked) {
    if (!P.triedTalkUnresp && !B.sq.some((q) => q.task === 'deesc')) {
      const ac = P.lockAdj && P.lockAdj.length ? P.lockAdj[0] : P.pat.c;
      tacOrder(inc, hq, 'deesc', P.pat.f, ac, 1);
    }
    return;
  }
  // 1. 優先隔離同室的敵意家屬、激化家屬或昇階員警（各編組皆可執行引導）
  const badFam = P.fams.find(
    (f) => (f.type === 'hostile' || f.type === 'agitate') && f.heldBy == null && tacPsychSameOrAdj(B, f, P.pat) > 0,
  );
  if (badFam) {
    hq._aiGuideTgt = {
      kind: 'fam',
      id: badFam.id,
      label: badFam.nm + '（' + TAC_PSYCH_FAM_META[badFam.type].nm + '）',
    };
    tacOrder(inc, hq, 'guide', -1, 0, 1);
    return;
  }
  const looseAgi = P.fams.find((f) => f.type === 'agitate' && f.heldBy == null);
  const freePol =
    P.pol.find((p) => p.holdFam == null && p.behavior === 'escalate') ||
    P.pol.find((p) => p.holdFam == null && p.behavior === 'watch') ||
    P.pol.find((p) => p.holdFam == null);
  if (looseAgi && freePol && !B.sq.some((q) => q.task === 'guide' && q.psychTgt && q.psychTgt.kind === 'pol')) {
    hq._aiGuideTgt = { kind: 'pol', id: freePol.id, label: freePol.cs, holdFam: looseAgi.id };
    tacOrder(inc, hq, 'guide', looseAgi.f, looseAgi.f < 0 ? 0 : looseAgi.c, 1);
    return;
  }
  const badPol = P.pol.find((p) => p.behavior === 'escalate' && tacPsychSameOrAdj(B, p, P.pat) > 0);
  if (badPol) {
    hq._aiGuideTgt = { kind: 'pol', id: badPol.id, label: badPol.cs + '（昇階員警）' };
    tacOrder(inc, hq, 'guide', -1, 0, 1);
    return;
  }
  // 2. 若已由警方上銬交接，直接由救護組強制約束
  if (P.handedOver) {
    if (eq) tacOrder(inc, eq, 'restrain', P.pat.f, P.pat.c, 1);
    return;
  }
  // 3. 情緒偏高先言語降階（各編組皆可協助降階）
  if (!P.unresponsive && P.emo > 45) {
    if (!B.sq.some((q) => q.task === 'deesc')) tacOrder(inc, hq, 'deesc', P.pat.f, P.pat.c, 1);
    return;
  }
  // 4. 未評估先身體評估（僅限救護組）
  if (!P.assessed) {
    if (eq) tacOrder(inc, eq, 'assess', P.pat.f, P.pat.c, 1);
    return;
  }
  // 5. 可現場安全結案（拒送／交警／校方接手）時自動結案
  if (P.canDeclineNow && P.emo <= 50 && (!P.dvMode || tacPsychPerpSafe(B, P))) {
    tacPsychDecline(inc, B);
    return;
  }
  // 6. 依認知與要件分支送醫
  if (P.cog >= 45 && !P.legalMet) {
    hq._aiGuideTgt = { kind: 'pat', id: 0, label: P.prof.patLbl };
    tacOrder(inc, hq, 'guide', -1, 0, 1);
  } else if (eq) {
    tacOrder(inc, eq, 'restrain', P.pat.f, P.pat.c, 1);
  }
}
