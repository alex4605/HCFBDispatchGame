// 小組每幀主流程：空氣、受傷、執行任務；氣瓶補給與屋外任務（移動與門控見 tac-squad-move.js）
'use strict';

/** 破門到一半改做別的事：進度停住 1.5 秒就歸零，否則會一直顯示「破門中」、別組也不會再報破門 */
function tacBreakIdle(q, dt) {
  if (!q.frc) return;
  if (q.frc !== q.frP) q.frI = 0;
  else if ((q.frI = (q.frI || 0) + dt) > 1.5) q.frc = q.frI = 0;
  q.frP = q.frc;
}

// 小組每幀更新：空氣、受傷、移動、任務執行
function tacSquad(inc, B, q, dt, eff) {
  tacBreakIdle(q, dt);
  if (tacHazStep(inc, B, q, dt)) return;
  if (tacShyStep(inc, B, q, dt)) return;
  let icpC = 1,
    cmdRep = 0;
  for (const u of onScene(inc)) {
    if (u.st !== 'work' || !u.vstats) continue;
    if (u.code === '41' || u.code === '指') {
      if (u.vstats.cmdBonus > icpC) icpC = u.vstats.cmdBonus;
      if ((u.vstats.repeater || 0) >= 2 || u.vstats.satcom) cmdRep = 1;
    }
  }
  const hasVolLog = (B.volLog || 0) > 0;
  const repRelay =
    !(q.vcfg && q.vcfg.repeater) && (cmdRep || hasVolLog || B.sq.some((x) => !x.down && x.vcfg && x.vcfg.repeater))
      ? 1.07
      : 1;
  const fireCmd = q.ty !== 'robot' ? hqGearStats().fire.cmdMult : 1;
  const icpW = tacHistIcpMult(inc, B);
  const inside = tacIn(q),
    cl = inside ? tacCel(B, q.f, q.c) : null,
    cmd =
      (B.st.icp ? 1.15 * icpC * icpW : 1) *
      (q.vcfg ? q.vcfg.cmdBonus : 1) *
      repRelay *
      fireCmd *
      tacSk(q).w *
      (q.ck ? q.ck.w : 1) *
      tacVisF(q, cl);
  if (inside && q.ty === 'robot' && q.vcfg && q.vcfg.roboSens && B.chem && !B.chemK && cl && (cl.cz || 0) > 0.03) {
    B.chemK = 1;
    radio(
      inc,
      q.cs,
      '消防機器人高解析感測器偵檢完成：辨識為 ' + B.chem.n + '（' + ['', 'C', 'B', 'A'][B.chem.lv] + '級防護）！',
    );
    tacEvt(inc, B, 'milestone', '機器人偵檢辨識：' + B.chem.n);
  }
  if (q.task === 'station') return;
  if (q.down) {
    q.hp -= dt * 0.0025 * (1 + (cl ? cl.h * 2 : 0));
    if (q.hp <= 0) {
      B.lodd++;
      B.mayday = Math.max(0, B.mayday - 1);
      repLose(12, '隊員殉職', inc);
      S.score -= 200;
      msg = '消防人員殉職：' + q.cs + (inc.train ? '（訓練，不計評鑑）' : '（評鑑 -12）');
      radio(inc, '受理', q.cs + ' 隊員搶救無效，現場全員默哀，請各組確實人員清點。');
      const u = findUnit(q.u);
      if (u) {
        u.inc = null;
        crewDown(u);
        home(u);
        u.oosAfter = 900;
      }
      tacEvt(inc, B, 'danger', '殉職：' + q.cs, 1);
      lodRegister(inc, B, q, 'lodd');
      q.gone = 1;
    }
    return;
  }
  // 搬運／引導途中經過前進指揮所：換瓶後續行
  if (
    inside &&
    q.carry &&
    q.air < 0.6 &&
    tacFwdOK(B) &&
    q.f === B.fwd.f &&
    (B.fwd.stock > 0 || (B.airS || 0) >= (q.n || 1))
  ) {
    if (B.fwd.stock > 0) B.fwd.stock--;
    else tacBankTake(B, q.n || 1);
    tacBankGive(B, q);
    q.air = 1;
    radio(inc, q.cs, (q.escort ? '引導途中' : '搬運途中') + '於前進指揮所換瓶，續行撤出。');
  }
  // 進入瓦斯桶所在房間且能見度尚可時自動發現瓦斯桶
  if (
    cl &&
    inside &&
    B.gas !== undefined &&
    !B.gasK &&
    !B.gasX &&
    !B.gasOut &&
    q.f === B.gasF &&
    q.c === B.gas &&
    cl.s < 0.65
  ) {
    B.gasK = 1;
    radio(inc, q.cs, '在' + tacNm(B, B.gasF, B.gas) + '發現桶裝瓦斯！高溫下有爆炸風險，建議降溫後執行「搬離瓦斯桶」。');
    tacEvt(inc, B, 'warn', '發現桶裝瓦斯（' + tacNm(B, B.gasF, B.gas) + '）');
  }
  if (inside && q.ty !== 'robot' && q.ty !== 'boat' && tacSquadVitals(inc, B, q, cl, dt, eff)) return;
  if (tacEmsMateHold(q)) {
    tacMoveHold(q);
    return;
  }
  if (tacSquadMove(inc, B, q, inside, dt, eff)) return;
  q.mt = 0;
  q.cSwpK = null;
  q.cSwpI = null;
  q.cSwpDone = null;
  if (q.task !== 'dcool' && q.task !== 'dctrl') {
    q.dpDone = null;
    if (q.dpK) tacDPClear(q);
  }
  q.nf = q.f;
  q.nc = q.c;
  const k = q.task;
  if (TAC_SAY[k] && k !== 'search' && k !== 'search2' && k !== 'attack' && rng() < dt * 0.05) {
    const noSmk = tacNoFire(B) || !(cl && cl.s > 0.08);
    const sk = q.carry
      ? q.escort
        ? q.buddyMask
          ? 'buddy'
          : noSmk
            ? 'escortClean'
            : 'escort'
        : 'carry'
      : k === 'vent' && cl && !tacWinBreakNeed(B, cl, 0)
        ? noSmk
          ? 'ventClean'
          : 'ventOpen'
        : k === 'exit' && !q.line
          ? 'exitNoLine'
          : k === 'force' && noSmk && !(cl && cl.h > 0.08)
            ? 'forceClean'
            : k === 'roof' && noSmk
              ? 'roofClean'
              : k;
    tacSay(q, sk, B);
  }
  if (k === 'tri') {
    tacTriTask(inc, B, q, cl, dt);
    return;
  }
  if (!inside) {
    tacSquadOutTask(inc, B, q, k, dt, eff);
    return;
  }
  tacSquadInTask(inc, B, q, k, cl, dt, eff, cmd);
}

function tacAirComp(inc) {
  let airTime = 8,
    fwdTime = 9,
    fatBonus = 0;
  for (const u of onScene(inc)) {
    if (u.code !== '71' || u.st !== 'work' || !u.vstats) continue;
    if (u.vstats.airRefillTime < airTime) airTime = u.vstats.airRefillTime;
    if (u.vstats.fwdAirRefillTime < fwdTime) fwdTime = u.vstats.fwdAirRefillTime;
    if (u.vstats.airFatBonus > fatBonus) fatBonus = u.vstats.airFatBonus;
  }
  return { airTime, fwdTime, fatBonus };
}

function tacOutside(inc, B, q) {
  q.mk = 0;
  q.mkT = 0;
  q.hoseTrail = null;
  q._clnSay = 0;
  q.buddyMask = 0;
  q.escWait = 0;
  q._escSay = 0;
  q._bmSay = 0;
  q._escHotW = 0;
  if (q.carry) {
    const walkOpt = q.escort ? { walk: 1 } : null;
    for (let i = 0; i < q.carry; i++) tacPatient(inc, B, q.cvh === undefined ? 0.7 : q.cvh, q.cs, q.cvc, walkOpt);
    q.cvc = 0;
    q.snG = 0;
    q.carry = 0;
    q.cbed = 0;
    q.escort = 0;
    q.task = 'idle';
    if (!q.low) {
      q.prev = null;
    }
  } else if (q.carryGas) {
    q.carryGas = 0;
    B.gasOut = 2;
    B.gasOutSide = q.side;
    q.task = 'idle';
    if (!q.low) {
      q.prev = null;
    }
    radio(inc, q.cs, '已將桶裝瓦斯安全搬離至屋外空曠處，解除爆炸威脅！');
    tacEvt(inc, B, 'milestone', '安全搬離瓦斯桶（' + q.cs + '）');
  } else if (q.task === 'exit') {
    q.task = q.prev && q.prev.task === 'rit' ? 'rit' : 'idle';
    if (q.task === 'rit') q.prev = null;
  }
  if (
    q.cont &&
    B.st.decon &&
    !q.down &&
    q.ty !== 'robot' &&
    (q.task === 'idle' || q.task === 'rit' || q.task === 'hold')
  ) {
    q.task = 'decon';
    q.wk = 0;
    q.side = tacDcn(B).side;
    radio(inc, q.cs, '撤出建物，前往' + TAC_SDN[q.side] + '側除污站除污。');
  }
  if (q.inj && !q.down) {
    const u = findUnit(q.u);
    radio(inc, q.cs, '受傷隊員已撤出送醫，本車人力不足，報停返隊。');
    tacEvt(inc, B, 'warn', q.cs + ' 隊員受傷送醫，報停');
    lodRegister(inc, B, q, 'injury');
    if (u) {
      u.inc = null;
      crewDown(u);
      home(u);
      u.oosAfter = 180;
    }
    q.gone = 1;
  }
  tacScOutside(inc, B, q);
}
