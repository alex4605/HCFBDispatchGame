// 精神急症場景：場外處置與戰術 AI（由 tac-psych-run.js 拆出）
'use strict';
/** 與當事人同室或相鄰、沒有人看著的敵意或激化家屬 @param {any} B @param {any} f 家屬 */
const tacPsychBadFam = (B, f) =>
  (f.type === 'hostile' || f.type === 'agitate') && f.heldBy == null && tacPsychSameOrAdj(B, f, B.psych.pat) > 0;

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
  if (P.resolution === 'voluntary' && !P.sootheMoved) repGain(acc.length ? 1.5 : 1, '精神病人順利送醫', inc);
}

function tacPsychAI(inc, B, free) {
  const P = B.psych;
  if (!P || P.transported || P.phase === 'rtf') return;
  if (
    !P.polArrived &&
    inc.pol === POL_ST.none &&
    (P.prof.polMode === 'dispatch' || (P.prof.polMode === 'optional' && P.viol >= 72))
  )
    callPol(inc);
  // 反鎖昏迷或隔門無回應：由救助／幫浦組破門（無消防車時自動請援）
  if (P.doorLocked && (P.unresponsive || P.triedTalkUnresp)) {
    const fq = free.find((q) => q.ty !== 'ems' && q.ty !== 'ladder' && q.ty !== 'robot' && q.ty !== 'boat' && !q.down);
    if (fq && !B.sq.some((q) => q.task === 'force')) {
      tacOrder(inc, fq, 'force', P.pat.f, P.pat.c, 1);
      return;
    }
    if (!B.sq.some((q) => q.ty !== 'ems' && q.ty !== 'ladder' && !q.down) && !(P.reqForceT > S.t) && !inc.train) {
      P.reqForceT = S.t + 90;
      tacReinf(inc, B, 'resc');
    }
  }
  tacCrowdAI(inc, B);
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
  const badFam = P.fams.find((f) => tacPsychBadFam(B, f));
  if (badFam && !(eq && tacPsychMateFree(B) === eq)) {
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
    if (eq && !B.sq.some((q) => q.task === 'assess')) tacOrder(inc, eq, 'assess', P.pat.f, P.pat.c, 1);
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
