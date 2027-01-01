// 精神急症場景的任務指令：可否下令與下令
'use strict';
function tacPsychCan(B, q, k, f, c) {
  const P = B.psych;
  // 其他案件在「全部指令」也看得到這四個：沒有對象就不能下，不然小組會一直做不完
  if (!P) return /^(deesc|assess|guide|restrain)$/.test(k) ? '這個案件沒有情緒失控的當事人' : null;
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
  } else if (k === 'restrain') q.psychNeed = (q.als ? 5.2 : 7.8) * (hqGearStats().ems.stabVest ? 0.86 : 1);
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
