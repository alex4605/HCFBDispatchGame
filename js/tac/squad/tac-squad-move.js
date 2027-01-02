// 小組每幀移動：整裝與接水線、前方危險檢查、門控脈衝與天花板掃射（上鎖的門在 tac-squad-lock.js、進入空間在 tac-squad-enter.js）
'use strict';

/** 停在原地 */
function tacMoveHold(q) {
  q.nf = q.f;
  q.nc = q.c;
  return true;
}
/** 前方不能去：室內撤出、屋外待命 */
function tacMoveAbort(q, inside) {
  q.prev = null;
  q.task = inside ? 'exit' : 'idle';
  q.tf = -1;
  q.tc = 0;
  return tacMoveHold(q);
}
/** 小組移動、開門、破門、門控脈衝與天花板掃射；回傳 true 表示本幀仍在移動／整裝／門控中 */
function tacSquadMove(inc, B, q, inside, dt, eff) {
  if (tacMovePrep(inc, B, q, inside, dt)) return true;
  const ns = tacNext(B, q);
  if (tacMoveStop(inc, B, q, ns, inside, dt, eff)) return true;
  if (!ns) return false;
  q.nf = ns[0];
  q.nc = ns[1];
  const M = tacMoveDoor(B, q, ns);
  if (M.lockE || M.lockD) {
    const r = tacMoveLock(inc, B, q, M, dt);
    if (r !== null) return r;
  }
  q.knk = 0;
  if (tacMoveDctrl(inc, B, q, M, dt)) return true;
  q.frc = 0;
  q.mt += dt;
  if (tacLiftHop(B, q, ns)) tacLiftRide(B, q, ns[0], Math.min(1, q.mt / tacStepTime(B, q, ns)));
  if (q.mt >= tacStepTime(B, q, ns)) tacMoveEnter(inc, B, q, M);
  return true;
}
/** 出發前：停車整裝、接水線、屋外移車或繞到入口那側；回傳 true 表示還沒好 */
function tacMovePrep(inc, B, q, inside, dt) {
  // 停車整裝（畫面外的車另加步行時間）完成前，屋外小組可以先下令，但還不會出發
  if (!inside && !tacReady(q)) {
    q._wasDress = 1;
    q.mt = 0;
    return tacMoveHold(q);
  }
  if (q._wasDress && !q.passSfx) {
    q.passSfx = 1;
    if (
      TAC.open &&
      TAC.id === inc.id &&
      tacNeedSCBA(B) &&
      q.ty !== 'robot' &&
      q.ty !== 'boat' &&
      !q.vol &&
      !q.sdb &&
      !q.tcert
    )
      sfxPasskey();
  }
  // 射水任務手上沒有水線：接手地上的水線、分水器分支、接連結送水管，或回車拿水帶（拿取水帶及瞄子、TIC、接上水線）
  if (!q.hl && !q.down && tacHandLine(B, q) && tacHoseGet(inc, B, q, inside, dt)) return true;
  // 移動：屋外先移車或繞到入口那側，再進出建物
  if (!inside && tacOutStep(inc, B, q, dt)) {
    return tacMoveHold(q);
  }
  return false;
}
/** 前方或原地的狀況讓小組不能前進（高溫、煙熱、等水、接面罩）；回傳 true 表示停下 */
function tacMoveStop(inc, B, q, ns, inside, dt, eff) {
  if (tacPopWait(B, q, ns)) {
    q.mt = 0;
    return true;
  }
  // 引導可行動民眾：前方若突然成為高溫區，禁止帶民眾進入並等待改道／降溫／架梯
  if (ns && ns[0] >= 0 && q.escort && q.carry > 0 && tacEscortHot(B, tacCel(B, ns[0], ns[1]))) {
    q.mt = 0;
    q.nf = q.f;
    q.nc = q.c;
    q.escWait = 1;
    return true;
  }
  // 高溫阻隔原地待援時，隨手關閉通往高溫／濃煙鄰室的房門以保護民眾
  if (!ns && inside && q.escort && q.carry > 0 && q.escWait && !q.line && q.f < B.F) {
    for (const o of tacNb(B, q.f, q.c)) {
      if (tacOpn(B, q.c, o, q.f)) continue;
      const dk = tacDK(B, q.f, q.c, o),
        y = tacCel(B, q.f, o);
      if (y && (y.h > 0.12 || y.s > 0.35) && !B.cd.has(dk) && !tacDGone(B, dk) && tacHasDoor(B, q.f, q.c, o))
        B.cd.add(dk);
    }
  }
  // 一般義消前進檢查：前方空間不乾淨（有煙熱／危害）即停步退回
  if (
    ns &&
    ns[0] >= 0 &&
    q.sk === 'vol' &&
    !q.mt &&
    q.task !== 'exit' &&
    q.task !== 'carry' &&
    !tacVolClean(tacCel(B, ns[0], ns[1]))
  ) {
    radio(
      inc,
      q.cs,
      '前方' +
        tacNm(B, ns[0], ns[1]) +
        '出現煙熱或危害，義消（一般）停止前進' +
        (inside ? '並撤出。' : '，退回屋外待命。'),
    );
    return tacMoveAbort(q, inside);
  }
  // 已經知道有污染區、前面一格消防衣擋不住：不是玩家親自下令的小組停下來退出，不跟著前一組走進去報廢裝備
  if (
    ns &&
    ns[0] >= 0 &&
    !q.pc &&
    !q.mt &&
    !(q.carry > 0) &&
    q.ty !== 'robot' &&
    (q.ppe || 'F') === 'F' &&
    q.task !== 'exit' &&
    q.task !== 'carry' &&
    q.task !== 'attack' &&
    (tacCel(B, ns[0], ns[1]).hz || 0) >= (q.task === 'snatch' ? tacPPEx(q, 'snatch') + 1 : 2) &&
    !(inside && (tacCel(B, q.f, q.c).hz || 0) >= 2) &&
    tacHzKnown(inc, B)
  ) {
    radio(inc, q.cs, '前方' + tacNm(B, ns[0], ns[1]) + '有化學污染，消防衣擋不住，停止前進，等化災組。');
    return tacMoveAbort(q, inside);
  }
  // 救護組沒有呼吸防護：前方出現煙熱或危害就不再前進（撤出與搬運另找乾淨路線）
  if (
    ns &&
    ns[0] >= 0 &&
    q.ty === 'ems' &&
    !B.psych &&
    !q.rtfLock &&
    !q.mt &&
    q.task !== 'exit' &&
    q.task !== 'carry' &&
    !tacSafe(tacCel(B, ns[0], ns[1]))
  ) {
    radio(inc, q.cs, '前方' + tacNm(B, ns[0], ns[1]) + '有煙熱或危害，救護組停止前進' + (inside ? '並撤出。' : '。'));
    return tacMoveAbort(q, inside);
  }
  // 手上有水線但還沒充水（剛接手、等供水）：在原地等水，不貿然撤出
  if (
    ns &&
    ns[0] >= 0 &&
    q.hl &&
    !q.line &&
    tacHandLine(B, q) &&
    !q.mt &&
    !tacCovered(q, eff) &&
    tacHx(B, tacCel(B, ns[0], ns[1])) > tacHotLim(q) &&
    (q.f < 0 || tacHx(B, tacCel(B, q.f, q.c)) <= tacHotLim(q))
  ) {
    return tacMoveHold(q);
  }
  // 前方空間超過耐熱上限、又沒有水線掩護：停止前進（室內撤出、屋外放棄進入）
  if (
    ns &&
    ns[0] >= 0 &&
    q.ty !== 'robot' &&
    !q.mt &&
    q.task !== 'exit' &&
    q.task !== 'carry' &&
    !q.carryGas &&
    q.task !== 'ritgo' &&
    q.task !== 'fwdref' &&
    !tacCovered(q, eff) &&
    tacHx(B, tacCel(B, ns[0], ns[1])) > tacHotLim(q)
  ) {
    const y = tacCel(B, ns[0], ns[1]);
    radio(
      inc,
      q.cs,
      '前方' +
        tacNm(B, ns[0], ns[1]) +
        '煙層溫度約 ' +
        tacTmp(B, y) +
        '°C，' +
        (TAC_WET[q.task] ? '水線還沒出水' : '沒有水線掩護') +
        '，無法前進' +
        (inside ? '，撤出。' : '，屋外待命。'),
    );
    return tacMoveAbort(q, inside);
  }
  // 接上肺力閥：在安全區邊界（燃燒門外、高樓起火層的直下層）停下來戴面罩、接肺力閥（預設 3 秒，輕量化肺力閥縮短）
  const gsM = hqGearStats();
  if (ns && ns[0] >= 0 && !q.mt && tacMaskNeed(B, q, ns)) {
    q.mkT = (q.mkT || 0) + dt;
    q.nf = q.f;
    q.nc = q.c;
    if (q.mkT < (gsM ? gsM.fire.maskTime : 3)) return true;
    q.mkT = 0;
    q.mk = 1;
    q.mkF = q.f;
    if (tacHiR(B) && q.f >= 0 && tacSayGap(B, 'mk' + q.f, 90))
      radio(inc, q.cs, '於' + tacFlr(B, q.f) + '安全區接上肺力閥，進入作業區。');
    return true;
  }
  return false;
}
/**
 * 門控進入：門把發燙、煙層極低且有爆燃或閃燃前兆時（門開著也一樣，只要門還在）先關門控門降溫；
 * 沒有門的開口先帶水線掃射天花板。回傳 true 表示還在作業
 */
function tacMoveDctrl(inc, B, q, M, dt) {
  const { ns, farCel, hotHandle } = M;
  // 門控進入／門把發燙自動門控／煙層極低且有爆燃或閃燃前兆（即便門是開的，只要門還在仍先關門控門降溫至無風險）
  const cdk = q.f >= 0 && ns[0] === q.f ? tacDK(B, q.f, q.c, ns[1]) : null;
  const hasIntDoor = !!(cdk && tacHasDoor(B, q.f, q.c, ns[1]));
  const closedInt = !!(cdk && B.cd.has(cdk));
  const closedEnt = !!(
    q.f < 0 &&
    ns[0] >= 0 &&
    q.ent &&
    !q.ent.isLad &&
    !q.ent.open &&
    !B.out &&
    !q.ent.free &&
    !q.ent.gate
  );
  const openIntRisk = !!(hasIntDoor && !closedInt && tacDoorRisk(B, farCel));
  const openEntRisk = !!(
    q.f < 0 &&
    ns[0] >= 0 &&
    q.ent &&
    !q.ent.isLad &&
    q.ent.open &&
    !B.out &&
    !q.ent.free &&
    !q.ent.gate &&
    tacDoorRisk(B, farCel)
  );
  const resumingDp = !!(q.dpK && (q.dpK === cdk || (q.ent && q.dpK === 'E' + q.ent.side)));
  const wantDctrl =
    q.task !== 'exit' &&
    q.ty !== 'robot' &&
    q.sk !== 'vol' &&
    !q.sdb &&
    !q.tcert &&
    (tacEntryMode(B, q) === 'dctrl' || hotHandle || openIntRisk || openEntRisk || resumingDp);
  if (wantDctrl) {
    if ((closedInt || closedEnt) && hotHandle && tacEntryMode(B, q) !== 'dctrl' && !openIntRisk && !openEntRisk) {
      const hKey = closedInt ? cdk : 'E' + q.ent.side;
      if (!(B._hotD && B._hotD.has(hKey))) {
        (B._hotD || (B._hotD = new Set())).add(hKey);
        radio(
          inc,
          q.cs,
          '注意！' +
            tacNm(B, ns[0], ns[1]) +
            '門把發燙（門後約 ' +
            tacParam(B, farCel).temp +
            ' °C），自動改採門控入室！',
        );
      }
    }
    if (
      (closedInt || openIntRisk || (resumingDp && q.dpK === cdk)) &&
      tacDPulse(inc, B, q, farCel, cdk, dt, { f: q.f, a: q.c, b: ns[1] })
    )
      return true;
    if (
      (closedEnt || openEntRisk || (resumingDp && q.ent && q.dpK === 'E' + q.ent.side)) &&
      tacDPulse(inc, B, q, farCel, 'E' + q.ent.side, dt, { e: q.ent.side })
    )
      return true;
  }
  if (q.dpK) tacDPClear(q);
  // 沒有門的室內開口（無牆開口、門已燒毀／熔毀／拆除／門板破開）：入室前帶水線先掃射天花板把掉落物掃下來
  if (cdk && !hasIntDoor && farCel && tacCeilSweep(inc, B, q, farCel, cdk, dt, { f: q.f, a: q.c, b: ns[1] }))
    return true;
  return false;
}
