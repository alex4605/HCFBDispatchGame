// 戰術 AI：現場管理——開設站點、救護整備、通報與增援請求、高樓前進指揮所
'use strict';

/** 沒有救助器材車就無法開設氣瓶充填區：有人開始用備用瓶時請求一輛救助車（只請求一次） @param {any} inc @param {any} B */
function tacAiAirTruck(inc, B) {
  if (
    !inc.train &&
    !B.st.air &&
    !B.req71 &&
    !S.units.some((u) => u.inc === inc.id && u.code === '71' && u.st !== 'back') &&
    (B.airE > 0 || B.sq.some((/** @type {any} */ q) => q.refill === 'none'))
  ) {
    B.req71 = 1;
    tacReinf(inc, B, 'resc');
  }
}

/** 持械攻擊現場被縱火：原本沒有派幫浦車，看到火就請求兩輛，不等集結區發現沒人可用（只請求一次） @param {any} inc @param {any} B */
function tacAiArsonPump(inc, B) {
  const lit = B.rtf && B.rtf.hz && B.rtf.hz.lit;
  if (!lit || inc.train || B.reqFp || !B.cells.some((/** @type {any} */ x) => x.h > 0.2)) return;
  B.reqFp = 1;
  for (
    let n = S.units.filter((u) => u.inc === inc.id && TAC_SQ[u.code] === 'pump' && u.st !== 'back').length;
    n < 2;
    n++
  )
    tacReinf(inc, B, 'pump');
}

/** 站點：指揮站、氣瓶充填區、後勤照護區、聯訪處、集結區 @param {any} A */
function tacAiStations(A) {
  const { inc, B, free, take } = A;
  if (!B.st.icp) tacStnOpen(inc, B, 'icp', 1);
  tacAiArsonPump(inc, B);
  tacAiAirTruck(inc, B);
  // 兩組以上在等空瓶灌好：再叫一輛救助器材車一起灌（只請求一次）
  if (
    !inc.train &&
    B.st.air &&
    !B.req71b &&
    B.sq.filter((q) => q.emp).length >= 2 &&
    !S.units.some((u) => u.inc === inc.id && u.code === '71' && u.st === 'go')
  ) {
    B.req71b = 1;
    tacReinf(inc, B, 'resc');
  }
  if (!B.st.media && B.vtot && B.st.icp) tacStnOpen(inc, B, 'media', 1);
  if (!B.st.stage && B.st.icp) tacStnOpen(inc, B, 'stage', 1);
  if (!B.st.rehab && tacCombatN(B) >= 6 && tacAmbFree(inc, B) >= 2) tacStnOpen(inc, B, 'rehab', 1);
  for (const q of free.slice()) if (q.task === 'station') take(q);
}

/** 要不要先叫一台救護車待命（一案最多三次） @param {any} inc @param {any} B */
function tacAmbStandby(inc, B) {
  return (
    !inc.train &&
    !inc.req &&
    B.ambT <= 0 &&
    (B.ambSb || 0) < 3 &&
    B.resc > 0 &&
    B.cells.some((/** @type {any} */ x) => x.char > 0.05) &&
    (tacNeedS2(B) || B.sq.some((/** @type {any} */ q) => q.carry > 0)) &&
    !tacAmbFree(inc, B) &&
    !S.units.some((u) => u.inc === inc.id && isAmb(u) && u.st === 'go')
  );
}
/** 救護：檢傷官、醫療站、請求救護車 @param {any} A */
function tacAiMedical(A) {
  const { inc, B } = A;
  // 醫療大傷場（傷患 4 名以上）：救護組長一到就先指派檢傷官、開設醫療站，不等傷患堆積
  const mciF = tacEmsKind(inc.k) === 'full' && B.vtot >= 4;
  if (!B.st.triage && (((B.pts.length >= 2 || mciF) && tacAmbFree(inc, B) >= 2) || tacTriWant(inc, B)))
    tacStnOpen(inc, B, 'triage', 1);
  if (!B.st.treat && ((B.pts.some((p) => p.sev === 'red') && B.pts.length >= 2) || (mciF && B.vtot >= 6)))
    tacStnOpen(inc, B, 'treat', 1);
  if (B.pts.length > tacAmbFree(inc, B) && B.ambT <= 0 && !inc.req) tacAmbReq(inc, B, 1);
  // 火場還有人沒找到、能載人的救護車卻都離場了（其餘在顧醫療站、復原區）：先叫一台來待命，找到人才不用再等一趟車程
  else if (tacAmbStandby(inc, B) && tacAmbReq(inc, B, 1)) B.ambSb = (B.ambSb || 0) + 1;
}

/** 通報警方與電力公司、指派安全官、請求化災車／幫浦車／泡沫車 @param {any} A */
function tacAiRequests(A) {
  const { inc, B, M } = A;
  if (M.stn || M.water) tacIllAuto(inc, B);
  // 現場需要警方警戒／交管／保全或人潮疏導時，自動通報 110 到場
  if (
    !inc.train &&
    inc.pol === POL_ST.none &&
    (B.traf || (B.sc && /^(crowd|odor|forced|eod|haz|rail|mvc|sink)$/.test(B.sc.k)) || polNeedsAuto(inc))
  ) {
    callPol(inc);
  }
  // 屋頂光電板起火：通報電力公司斷電（斷電前雲梯只能水霧遠距射水）
  if ((M.stn || M.water) && B.rf && B.rf.h > 0 && inc.pow === 0) {
    powCall(inc, '現場請求斷電，');
  }
  // 室內漏瓦斯：電器開關、冰箱壓縮機都會冒火花，請電力公司從外面切
  if (M.stn && !inc.train && inc.pow === 0 && tacGasPow(B)) powCall(inc, '室內有可燃氣體，請求從外面斷電，');
  // 指揮站開設後指派安全官（入口設人員管制板）
  if (M.stn && B.st.icp && !B.role.safety && Object.values(B.role).filter(Boolean).length < tacRoleSlots(inc, B))
    tacRoleSet(inc, B, 'safety', 1);
  // A 級化學品但 A 級防護衣不足 2 套，或出現消防衣擋不住的污染區而沒有化災車（含途中）：請求增派化災車
  if (
    !inc.train &&
    M.stn &&
    B.chem &&
    !B.chem.fuel &&
    !B.hzReq &&
    ((B.chem.lv >= 3 && tacPPECap(inc).A < 2) ||
      (B.cells.some((x) => (x.hz || 0) >= 2) && !incHasUnit(inc, (u) => u.code === '51' || u.code === '機')))
  ) {
    B.hzReq = 1;
    tacReinf(inc, B, 'hazmat');
  }
  // 火還在燒、餘燼還沒處理、或還有很多房間沒搜，能入室的小組卻都累了或在等氣瓶：加派幫浦組來輪替（最多 3 組，至少隔 6 分鐘）
  if (
    !inc.train &&
    M.stn &&
    (B.rlfN || 0) < 3 &&
    S.t - (B.rlfT || -1e9) > 36 &&
    (B.cells.some((x) => x.h > 0.3 || x.emb) || B.cells.filter((x) => x.ty === 'room' && x.sl < 1).length >= 10) &&
    tacNoFresh(inc, B)
  ) {
    B.rlfN = (B.rlfN || 0) + 1;
    B.rlfT = S.t;
    radio(inc, '安全官', '入室小組都要休息了，請求加派幫浦組到場輪替。');
    tacReinf(inc, B, 'pump');
  }
  // 幫浦車往返運水（大車進不去、無水庫車）：水箱見底而火勢仍大時，加派幫浦車輪替（最多 3 輛，間隔 90 秒）
  if (
    !inc.train &&
    M.stn &&
    wspSrc(inc).kind === 'shuttle' &&
    (B.shReq || 0) < 3 &&
    S.t - (B.shT || -1e9) > 90 &&
    B.cells.filter((x) => x.h > 0.4).length >= 2
  ) {
    const tp = tankPool(inc);
    if (tp[0] < tp[1] * 0.3) {
      B.shReq = (B.shReq || 0) + 1;
      B.shT = S.t;
      tacReinf(inc, B, 'pump');
    }
  }
  // 附近沒有消防栓也沒有水域：循環送水至少要兩輛水庫車（一輛卸水、一輛往返補水），不等水箱見底才叫
  if (
    !inc.train &&
    M.stn &&
    wspSrc(inc).kind === 'fill' &&
    (B.tkReq || 0) < 2 &&
    tenderUnits(inc).length < 2 &&
    B.cells.some((x) => x.h > 0.4)
  ) {
    B.tkReq = (B.tkReq || 0) + 1;
    tacReinf(inc, B, 'tank');
  }
  // 油料火或油料外洩（油池可能被引燃）：清水只能打散油火，現場（含途中）沒有帶 B 類原液的車時請求泡沫車（一般 CAFS 車只有 A 類，蓋不住油面）
  if (
    !inc.train &&
    M.stn &&
    B.chem &&
    B.chem.fuel &&
    !B.foamReq &&
    (B.cells.some((x) => x.fuel && x.h > 0.1) || (B.leak && B.leak.on && B.sc)) &&
    !incHasUnit(inc, (u) => foamCap(u) > 0)
  ) {
    B.foamReq = 1;
    tacReinf(inc, B, 'foam');
  }
}

/** 高樓：前進指揮所與消防專用升降機 @param {any} A */
function tacAiHighrise(A) {
  const { inc, B, M } = A;
  // 高樓：起火層在 3F 以上，或火在低樓層但上方樓層還要搜索時，開設前進指揮所
  const upS = B.F - B.bf >= 5 && B.cells.some((x) => x.f - B.bf >= 3 && x.ty === 'room' && (x.sl < 2 || x.vic > 0));
  if (M.stn && tacStandNeed(B) && B.F - B.bf >= 5 && (B.of - B.bf >= 3 || B.of < B.bf || upS)) {
    if (!B.st.fwd && B.st.icp && (B.of - B.bf >= 3 || upS)) tacStnOpen(inc, B, 'fwd', 1);
    if (B.elev && !B.elOn && !(B.elT > 0)) {
      B.elT = 10;
      radio(inc, '受理', '消防專用升降機切換消防模式中。');
    }
  }
}
