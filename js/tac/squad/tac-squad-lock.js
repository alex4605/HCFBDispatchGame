// 小組移動遇到上鎖的門：隔門勸導、待機、敲門、會同警方、破壞門鎖
'use strict';

/**
 * 前方的門：lockE 上鎖的建物入口、lockD／lockDk 上鎖的室內門與門代號、farCel 門後空間、hotHandle 門把發燙要自動門控
 * @typedef {{ ns: number[], roe: any, lockE: any, lockD: boolean, lockDk: any, farCel: any, hotHandle: boolean }} MoveDoor
 */
/** @returns {MoveDoor} */
function tacMoveDoor(B, q, ns) {
  const roe = tacRoe(B);
  const lockE = q.f < 0 && ns[0] >= 0 && q.ent && q.ent.lock ? q.ent : null;
  const lockDk = q.f >= 0 && ns[0] === q.f ? tacDK(B, q.f, q.c, ns[1]) : null;
  const lockD = !!(lockDk && B.lk.has(lockDk));
  const farCel = ns[0] >= 0 ? tacCel(B, ns[0], ns[1]) : null;
  const hotHandle = !!(
    roe.hotAutoDctrl &&
    farCel &&
    q.task !== 'exit' &&
    q.ty !== 'robot' &&
    q.sk !== 'vol' &&
    (farCel.h >= 0.2 || (farCel.gh || 0) >= 0.3)
  );
  return { ns, roe, lockE, lockD, lockDk, farCel, hotHandle };
}
/**
 * 門上鎖時的處理；回傳 true 停在門外、false 留在原地改做任務、null 門已由屋內打開可以前進
 * @param {any} inc @param {any} B @param {any} q @param {MoveDoor} M @param {number} dt @returns {boolean | null}
 */
function tacMoveLock(inc, B, q, M, dt) {
  const { ns, roe, lockE, lockD, lockDk } = M;
  if (lockE) lockE.known = 1;
  else (B.lkK || (B.lkK = new Set())).add(lockDk);
  // CIT 反鎖房門：執行言語降階時停在門外隔門勸導（不直接破門）；救護組無破門器材遇鎖亦停門外提示
  if (lockD && B.psych && B.psych.doorLocked && (q.ty === 'ems' || q.task === 'deesc')) {
    q.frc = 0;
    q.knk = 0;
    q.mt = 0;
    q.nf = q.f;
    q.nc = q.c;
    if (q.task === 'deesc') {
      q.tf = q.f;
      q.tc = q.c;
      return false;
    }
    if (!q._lkWarn || S.t - q._lkWarn > 10) {
      q._lkWarn = S.t;
      radio(
        inc,
        q.cs,
        tacNm(B, q.f, ns[1]) +
          '房門反鎖！救護組無破門器材，請於門外執行「言語降階」隔門勸導開門，或派救助／幫浦組執行「破壞進入」。',
      );
    }
    q.task = 'idle';
    q.tf = q.f;
    q.tc = q.c;
    return true;
  }
  // 遇室內房門上鎖策略（明確下達破壞進入／門控進入、撤出、RIT 救援或機器人時直接破門，不因待機或敲門卡住）
  const lkPol =
    lockD && q.task !== 'force' && q.task !== 'dctrl' && q.task !== 'exit' && q.task !== 'ritgo' && q.ty !== 'robot'
      ? roe.doorLock || 'lock'
      : 'lock';
  if (lkPol === 'hold') {
    radio(inc, q.cs, tacNm(B, q.f, ns[1]) + '房門上鎖，依 ROE 待機回報，請指揮官指示破壞進入或變更門鎖策略。');
    q.frc = 0;
    q.knk = 0;
    q.mt = 0;
    q.task = 'idle';
    q.tf = -1;
    q.tc = 0;
    q.nf = q.f;
    q.nc = q.c;
    return true;
  }
  if (lkPol === 'knock') return tacMoveKnock(inc, B, q, M, dt);
  if (tacMoveWitness(inc, B, q, M, dt)) return true;
  tacMoveBreak(inc, B, q, M, dt, lockD && lkPol === 'panel');
  return true;
}
/** 敲門確認有沒有人應門 @returns {boolean | null} */
function tacMoveKnock(inc, B, q, M, dt) {
  const { ns, lockDk, farCel } = M;
  if (!q.knk) radio(inc, q.cs, tacNm(B, q.f, ns[1]) + '房門上鎖，敲門呼叫確認屋內是否有人應門。');
  q.knk = (q.knk || 0) + dt;
  q.mt = 0;
  q.frc = 0;
  if (q.knk < 2.2) return true;
  q.knk = 0;
  const mobCiv =
    B.civs &&
    B.civs.find(
      (cv) => cv.f === q.f && cv.c === ns[1] && cv.state !== 'dead' && cv.state !== 'rescued' && cv.hp > 0.25,
    );
  const awakeVic =
    farCel && farCel.vic > 0 && !farCel.bedv && (farCel.vh || 1) > 0.55 && farCel.h < 0.2 && farCel.s < 0.6;
  if (mobCiv || awakeVic) {
    B.lk.delete(lockDk);
    B.cd.delete(lockDk);
    if (mobCiv) mobCiv.revealed = 1;
    radio(inc, q.cs, tacNm(B, q.f, ns[1]) + '敲門呼叫有效！屋內民眾由內解鎖開門。');
  } else {
    radio(inc, q.cs, tacNm(B, q.f, ns[1]) + '敲門呼叫無人應門，原地待機回報（可下令破壞進入或調整 ROE）。');
    q.task = 'idle';
    q.tf = -1;
    q.tc = 0;
    q.nf = q.f;
    q.nc = q.c;
    return true;
  }
  return null;
}
/** 住宅戶門要會同警方才破門；回傳 true 表示還在等 */
function tacMoveWitness(inc, B, q, M, dt) {
  const { ns, lockD } = M;
  // 破門救援／異味破門：住宅戶門依規定會同警方到場才破門；受困者生命徵象惡化（緊急避難）或久候逾時才先行破門
  if (lockD && B.sc && (B.sc.k === 'forced' || B.sc.k === 'odor') && !B.witOK && q.ty !== 'robot') {
    if (inc.pol >= POL_ST.here) {
      B.witOK = 1;
      radio(inc, q.cs, '警方已到場會同，' + tacNm(B, q.f, ns[1]) + '戶門開始破壞進入。');
      tacEvt(inc, B, 'milestone', '警方會同破門');
    } else {
      const urgent = B.cells.some((x) => x.vic > 0 && x.vh < 0.45);
      B.witW = (B.witW || 0) + dt;
      if (urgent || B.witW > 90) {
        B.witOK = 1;
        B.noWit = 1;
        radio(
          inc,
          q.cs,
          (urgent ? '屋內受困者生命危急，依緊急避難' : '久候警方未到，') +
            '先行破壞' +
            tacNm(B, q.f, ns[1]) +
            '戶門進入，事後補請警方會同紀錄。',
        );
        tacEvt(inc, B, 'warn', '未會同警方先行破門');
      } else {
        if (inc.pol === POL_ST.none) callPol(inc);
        if (!B._witMsg || S.t - B._witMsg > 25) {
          B._witMsg = S.t;
          radio(
            inc,
            q.cs,
            tacNm(B, q.f, ns[1]) +
              '戶門反鎖，依規定會同警方破門，門外待命持續呼叫（警方' +
              (inc.pol === POL_ST.going ? ' ' + tacRS(inc.polT) + '到場）。' : '轉報中）。'),
          );
        }
        q.frc = 0;
        q.mt = 0;
        q.nf = q.f;
        q.nc = q.c;
        return true;
      }
    }
  }
  return false;
}
/** 破壞門鎖或門板；isPanel 只破門板 */
function tacMoveBreak(inc, B, q, M, dt, isPanel) {
  const { lockE, lockD, lockDk, hotHandle } = M;
  const gsM = hqGearStats();
  const effMode = hotHandle ? 'dctrl' : isPanel ? 'panel' : tacEntryMode(B, q);
  const toolSpd =
    (q.vcfg ? (lockE ? q.vcfg.sawMult : q.vcfg.breakMult) : 1) *
    (q.ty === 'robot' && q.vcfg && q.vcfg.roboFront ? 1.35 : 1) *
    (gsM && q.ty === 'resc' ? gsM.rescue.workMult : 1);
  const need =
    ((q.ty === 'resc' ? 4 : q.ty === 'robot' ? 6 : 9) / (q.usar ? 1.6 : 1) / toolSpd) *
    (effMode === 'dctrl' ? 1.5 : 1) *
    (lockD ? tacDoorHard(B, lockDk) * (isPanel ? tacDoorPanelMult(B, lockDk) : 1) : 1);
  if (!q.frc) tacMoveBreakSay(inc, B, q, M, isPanel);
  q.frN = need; // 進度條用同一個所需時間（鐵門、門控較久）
  q.mt = 0;
  // 幾組卡在同一扇門：一起破，進度記在門上
  const key = lockE ? 'ent:' + lockE.side : 'door:' + lockDk;
  if (tacTeamWk(inc, B, q, 'force', key, dt, need, dt, { fld: 'frc', keep: true })) {
    tacMoveBroken(inc, B, q, M, isPanel, effMode);
  }
}
/** 開始破門時回報（同一扇門只由第一組回報） */
function tacMoveBreakSay(inc, B, q, M, isPanel) {
  const { ns, lockE } = M;
  if (!B.sq.some((y) => y !== q && y.frc > 0 && y.nf === ns[0] && y.nc === ns[1])) {
    const lockNm = lockE
      ? lockE.gate
        ? TAC_SDN[lockE.side] + '側' + (lockE.gateNm || '圍籬閘門') + '上鎖'
        : TAC_SDN[lockE.side] + '側' + (lockE.shop ? '店面' : lockE.ramp ? '車道' : '入口') + '鐵捲門上鎖'
      : tacNm(B, q.f, ns[1]) + '房門上鎖';
    const actMsg = lockE && lockE.gate ? '，剪鎖／破門開通中。' : isPanel ? '，破壞門板搶入中。' : '，破壞門鎖進入中。';
    radio(inc, q.cs, lockNm + actMsg);
    // 鐵捲門以圓盤切割機切開；閘門剪鎖（鐵撬／破壞剪）
    if (lockE) tacSfx(B, lockE.gate ? 'forceD' : 'saw');
  }
}
/** 門鎖破開：開門進入，或保持關閉準備門控 */
function tacMoveBroken(inc, B, q, M, isPanel, effMode) {
  const { ns, lockE, lockDk, farCel } = M;
  q.frc = 0;
  const isOutGate = !!(lockE && (lockE.gate || B.out));
  const holdDctrl =
    !isOutGate &&
    effMode === 'dctrl' &&
    !isPanel &&
    q.ty !== 'robot' &&
    q.sk !== 'vol' &&
    !q.sdb &&
    !q.tcert &&
    farCel &&
    (farCel.h > 0.2 || farCel.s > 0.5 || (farCel.gh || 0) > 0.35);
  if (lockE) {
    lockE.lock = 0;
    if (holdDctrl) {
      radio(inc, q.cs, TAC_SDN[lockE.side] + '側入口解鎖完成，保持關閉準備門控脈衝降溫。');
    } else {
      lockE.open = 1;
      radio(
        inc,
        q.cs,
        TAC_SDN[lockE.side] +
          '側' +
          (lockE.gate
            ? (lockE.gateNm || '圍籬閘門') + '剪鎖破開完成，場區開放進入。'
            : '入口' + (effMode === 'dctrl' ? '破壞完成，門控開門。' : '破壞完成。')),
      );
      if (!isOutGate) tacDoorIn(inc, B, q, farCel, effMode);
    }
  } else {
    B.lk.delete(lockDk);
    tacDoorBrk(B, lockDk, isPanel);
    if (holdDctrl) {
      radio(inc, q.cs, tacNm(B, q.f, ns[1]) + '門鎖破壞完成，保持關門準備門控脈衝降溫。');
    } else {
      B.cd.delete(lockDk);
      radio(
        inc,
        q.cs,
        tacNm(B, q.f, ns[1]) +
          (isPanel ? '門板破開完成，進入。' : effMode === 'dctrl' ? '門鎖破壞完成，門控開門。' : '門鎖破壞完成。'),
      );
      tacDoorIn(inc, B, q, farCel, effMode);
      tacPsychOnDoorBreak(inc, B, lockDk, q);
    }
  }
}
