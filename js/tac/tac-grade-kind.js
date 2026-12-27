// 結案評等裡各類案件自己的項目：精神急症看溝通降階、RTF 看傷患處置時效、火警的時效看現場規模
'use strict';
/** 有沒有傷患已經不在熱區、而且走得到（樓梯被路障封死的那段時間不算在指揮官頭上） @param {any} B */
const tacGradeRtfOpen = (B) =>
  B.cells.some(
    (x) =>
      x.vic > 0 &&
      (B.rtf.cleared || tacRtfZone(B, x.f, x.c) !== 'hot') &&
      B.sq.some((q) => (q.ty === 'ems' || q.ty === 'resc' || q.ty === 'pump') && tacRtfTeamReach(B, q, x.f, x.c)),
  );
/** 每步：記下第一位與最後一位傷患離開危險區、當事人情緒高張了多久 @param {any} B @param {number} dt */
function tacGradeStep(B, dt) {
  const n = B.resc || 0;
  if (n > (B.tResN || 0)) {
    if (B.tRes1 === undefined) B.tRes1 = S.t - (B.t0 || 0);
    B.tResL = S.t - (B.t0 || 0);
    B.tResN = n;
  }
  // 有傷患不在熱區了：從這時候起才算得到 RTF 的時間
  if (B.rtf && B.tOpen === undefined && Math.floor(S.t) !== Math.floor(S.t - dt) && tacGradeRtfOpen(B))
    B.tOpen = S.t - (B.t0 || 0);
  if (B.rtf && B.rtf.cleared && B.tClr === undefined) B.tClr = S.t - (B.t0 || 0);
  const P = B.psych;
  if (P && P.restE === undefined && B.sq.some((q) => q.task === 'restrain')) P.restE = P.emo;
  if (P && !P.transported && P.polArrived && P.emo > 60) P.hotT = (P.hotT || 0) + dt;
}
/** 火勢控制的滿分時間（秒）：同時燒的地方越多給越久，最多 180 秒 @param {any} B */
const tacCtrlPar = (B) => Math.min(180, 60 + (B.peak || 0) * 12);

/** 精神急症：壓制、自傷扣分；約束是依法必要時不扣，但要先把情緒降下來，情緒拖太久沒降也扣 @param {any} B @param {number} dur @param {string[]} notes */
function tacGradeCit(B, dur, notes) {
  const P = B.psych,
    cut =
      P.resolution === 'restraint'
        ? Math.min(20, Math.max(0, (P.restE || 0) - 35) * 0.8)
        : { rtf_restraint: 35, selfharm: 45 }[P.resolution] || 0,
    hot = Math.min(25, Math.max(0, (P.hotT || 0) - 25) * 0.7),
    slow = Math.min(15, Math.max(0, dur - 80) * 0.35);
  if (P.resolution === 'restraint' && cut >= 5)
    notes.push('約束時情緒還有 ' + Math.round(P.restE) + '：先多做一輪言語降階再約束，比較不會受傷');
  if (cut === 35) notes.push('現場升高到由警方壓制：先帶開刺激他的人，再慢慢談');
  if (hot >= 5) notes.push('當事人情緒高張了 ' + tacRF(P.hotT) + '：先隔開激化的家屬，再做言語降階');
  if (slow >= 5) notes.push('現場停留 ' + tacRF(dur) + '，降階後可以早一點評估、送醫');
  return 100 - cut - hot - slow - (P.escalated && cut !== 35 ? 10 : 0);
}
/** RTF：傷患能接觸之後多久帶出第一位、威脅排除之後多久全部帶完；人多給的時間長 @param {any} B @param {string[]} notes */
function tacGradeRtf(B, notes) {
  if (B.tRes1 === undefined) return null;
  const first = Math.min(35, Math.max(0, B.tRes1 - (B.tOpen || 0) - 25) * 0.6),
    par = (B.tClr || 0) + 15 + 5 * (B.tResN || 0),
    all = Math.min(30, Math.max(0, B.tResL - par) * 0.6);
  if (first >= 5)
    notes.push(
      '暖區可以進去之後 ' +
        tacRF(B.tRes1 - (B.tOpen || 0)) +
        ' 才帶出第一位傷患：暖區一劃好就編 RTF 進去，不必等全棟清完',
    );
  if (all >= 5)
    notes.push('威脅排除之後 ' + tacRF(B.tResL - (B.tClr || 0)) + ' 才帶完傷患：多編一組 RTF，或設傷患集結處分段後送');
  return 100 - first - all;
}
/** 把這類案件自己的項目加進分數 @param {any} B @param {Record<string, number>} sc @param {number} dur @param {string[]} notes */
function tacGradeKind(B, sc, dur, notes) {
  const cl = (v) => Math.max(0, Math.min(100, v));
  tacDefGrade(B, sc, notes);
  if (B.ship) tacShipGrade(B, sc, notes);
  if (B.shore) tacShoreGrade(B, sc, notes);
  if (B.psych && B.psych.resolution) sc.cit = cl(tacGradeCit(B, dur, notes));
  else if (B.rtf) {
    const v = tacGradeRtf(B, notes);
    if (v !== null) sc.rtf = cl(v);
  }
}
