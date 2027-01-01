// 小組每幀更新：室內人員的生命、氣瓶、疲勞與倒地判定
'use strict';

/** 高溫承受力（受熱傷害除以此值）：機場消防隊輕量化近火防護衣 ×1.3；
 * 機器人以原廠高續航模組為基準，換成感測器模組後冷卻較弱（÷1.45） @param {any} q */
function tacHeatTough(q) {
  const v = q.vcfg;
  if (!v) return 1;
  return q.ty === 'robot' ? (v.roboEndure || 1.45) / 1.45 : v.heatRes || 1;
}
/** 水線已經打到火點、火快滅了：動用安全餘裕把它打完再撤，不要每一班都差幾秒、火又燒回來 @param {any} B @param {any} q */
function tacNearOut(B, q) {
  if (q.task !== 'attack' || !q.line || q.tf !== q.f) return false;
  const x = tacCel(B, q.tf, q.tc);
  return !!x && x.h < 0.3 && (q.c === q.tc || tacNb(B, q.f, q.c).includes(q.tc));
}
/** 撤到屋外（保留原任務的記錄，之後可以回去接著做） */
function tacGoOut(q) {
  q.task = 'exit';
  q.tf = -1;
  q.tc = 0;
}
/** 放棄手上的任務，撤到屋外 */
function tacQuitOut(q) {
  q.prev = null;
  tacGoOut(q);
}
/** 救護組與精神急症現場：不耗氣，只看疲勞、傷勢與煙熱；回傳 true 表示倒地 */
function tacVitalsEms(inc, B, q, cl, dt) {
  q.fat = Math.min(1, q.fat + (dt / 450) * (q.task === 'restrain' ? 1.6 : 1));
  if (q.hp < 0.3) {
    tacDown(inc, B, q, '現場受創倒地');
    return true;
  }
  // 煙熱或化學品擴散過來：救護組沒有呼吸防護，立刻撤出（RTF 由警方護衛，另有規則）
  if (q.ty === 'ems' && !B.psych && !q.rtfLock && !q.carry && q.task !== 'exit' && !tacSafe(cl)) {
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '有煙熱或危害擴散過來，救護組沒有呼吸防護，先撤到安全區。');
    tacQuitOut(q);
  }
  return false;
}
/** 面罩：緊急戴上、引導民眾時共用、回到安全區卸下 */
function tacVitalsMask(inc, B, q, cl, dt) {
  // 面罩：在安全區不接肺力閥、不耗氣；煙熱突然進到所在空間時緊急戴上（吸到一點煙）
  if (!q.mk && !tacSafe(cl) && !B.wild && (q.ppe || 'F') !== 'C') {
    q.mk = 1;
    q.mkF = q.f;
    q.mkT = 0;
    q.hp = Math.max(0.3, q.hp - 0.04);
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '煙進來了，緊急戴上面罩、接上肺力閥。');
  }
  // 可行動民眾徒步引導：遇濃煙時配戴共生面罩共用 SCBA（氣瓶消耗加快）；回無煙空間自動卸除
  if (q.escort && q.carry > 0) {
    const nextC = q.mt > 0 && q.nf >= 0 ? tacCel(B, q.nf, q.nc) : null;
    const needBM = tacCanBuddyMask(q) && (tacEscortSmoky(cl) || (nextC && tacEscortSmoky(nextC)));
    if (needBM) {
      q.buddyMask = 1;
      if (!q.mk && !B.wild) {
        q.mk = 1;
        q.mkF = q.f;
        q.mkT = 0;
      }
      if (!q._bmSay) {
        q._bmSay = 1;
        radio(inc, q.cs, '進入濃煙空間，為可行動民眾配戴共生面罩通過（SCBA 耗氣加快）！');
      }
    } else q.buddyMask = 0;
    if (tacEscortHot(B, cl)) q.cvh = Math.max(0.2, (q.cvh === undefined ? 0.8 : q.cvh) - dt * 0.018);
    else if (!q.buddyMask && cl.s > 0.28)
      q.cvh = Math.max(0.2, (q.cvh === undefined ? 0.8 : q.cvh) - dt * (cl.s - 0.25) * 0.008);
  } else q.buddyMask = 0;
  // 撤回安全區：卸下肺力閥，不再耗氣
  if (
    q.mk &&
    !q.buddyMask &&
    q.mkF >= 0 &&
    q.f <= q.mkF &&
    tacSafe(cl) &&
    (q.task === 'exit' ||
      q.task === 'carry' ||
      q.carryGas ||
      q.task === 'fwdref' ||
      q.task === 'idle' ||
      q.task === 'station')
  ) {
    // 下一步還要穿過危險空間（撤出路線繞經煙熱區）就先別卸下，否則卸下又要停下來接肺力閥，原地打轉
    const ns = tacNext(B, q);
    if (!(ns && ns[0] >= 0 && !tacSafe(tacCel(B, ns[0], ns[1])))) q.mk = 0;
  }
}
/** 耗氣與疲勞 */
function tacVitalsAir(inc, B, q, cl, dt, gs) {
  const hv =
    q.task === 'attack' ||
    q.task === 'search' ||
    q.task === 'ritgo' ||
    (q.carry && !q.escort) ||
    (q.escort && q.buddyMask) ||
    q.carryGas;
  // 動態耗氣：基礎×作業負荷（攻擊、搜索、搬運、共生面罩共用氣瓶、破門、爬樓梯）×環境（高溫、濃煙中摸索）×疲勞
  const brk = q.frc > 0 || ((q.task === 'force' || q.task === 'dctrl') && q.wk > 0),
    climb = q.mt > 0 && q.nf !== q.f;
  const carryAirK = q.carry ? (q.escort ? (q.buddyMask ? (q.carry >= 2 ? 2.1 : 1.75) : 1.05) : q.cbed ? 1.45 : 1.3) : 1;
  q.airK =
    (hv ? 1.15 : 1) *
    carryAirK *
    (q.carryGas ? 1.25 : 1) *
    (brk ? 1.35 : 1) *
    (climb ? 1.3 : 1) *
    (1 + Math.max(0, cl.h - 0.15) * 0.5) *
    (cl.s > 0.7 ? 1.08 : 1) *
    (1 + q.fat * 0.3);
  const civAirM = q.civMask ? 1.1 : 1;
  const civFatM = q.civMask ? 0.85 : 1;
  const prevAir = q.air;
  if (q.mk) q.air -= ((dt / TAC_AIR) * q.airK) / (q.vcfg ? q.vcfg.airMult : 1) / (gs ? gs.fire.airMult : 1) / civAirM;
  if (q.mk && prevAir >= 0.25 && q.air < 0.25 && TAC.open && TAC.id === inc.id) sfxLowAir();
  q.fat = Math.min(
    1.2,
    q.fat +
      (dt / 220) *
        (hv ? 1.4 : 1) *
        // 煙散了、不用戴面罩的地方走動搜索，比在熱煙裡省力
        (!hv && !q.mk && cl.s < 0.15 && cl.h < 0.05 ? 0.6 : 1) *
        tacSk(q).fat *
        civFatM *
        (q.vcfg ? q.vcfg.fatMult : 1) *
        (gs ? (q.ty === 'resc' ? gs.rescue.fatMult : gs.fire.fatMult) : 1),
  );
}
/** 依現在位置撤到安全區需要的氣量（含安全餘裕），低於這個值就要撤出換瓶 */
function tacAirLowAt(B, q) {
  const est =
      (Math.abs(q.f - (tacFwdOK(B) && q.f > B.fwd.f ? B.fwd.f : q.mkF >= 0 ? Math.min(q.f, q.mkF) : B.bf)) * 2.6 +
        (tacGd(B, q.c, tacNearStair(B, q.f, q.c)) + 1) * 1.8) *
      1.8 *
      1.15 *
      (1 + q.fat * 0.6) *
      (1 + q.fat * 0.3) *
      Math.max(1.13, (q.airK || 1) / 1.15),
    lowAt = Math.min(0.7, Math.max(0.33, (est * 1.3 + 8) / TAC_AIR)) * (tacNearOut(B, q) ? 0.72 : 1);
  return lowAt;
}
/** 搬運／引導途中氣量見底：把民眾安置在原地（回報位置），撤出換瓶，由後續小組接手 */
function tacAirDropVic(inc, B, q, x) {
  x.vh = x.vic > 0 ? Math.min(x.vh || 1, q.cvh || 0.7) : q.cvh || 0.7;
  tacVicPut(x, q);
  x.vic += q.carry;
  if (q.cbed) x.bedv = (x.bedv || 0) + 1;
  x.srch = 1;
  x.sl = Math.max(x.sl, 1);
  x.rep = 1;
  radio(
    inc,
    q.cs,
    '氣量不足，將' +
      (q.escort ? '民眾 ' : '傷者 ') +
      q.carry +
      ' 名安置在' +
      tacNm(B, q.f, q.c) +
      '，撤出換瓶，請後續小組接手' +
      (q.escort ? '引導撤離！' : '搬運！'),
  );
  tacEvt(inc, B, 'warn', (q.escort ? '民眾暫置 ' : '傷者暫置 ') + tacNm(B, q.f, q.c) + '（' + q.cs + ' 氣量不足）');
  q.carry = 0;
  q.cbed = 0;
  q.escort = 0;
  q.buddyMask = 0;
  q.escWait = 0;
  q._escSay = 0;
  q._bmSay = 0;
  q._escHotW = 0;
  q.low = 1;
  tacQuitOut(q);
}
/** 搬離瓦斯桶途中氣量見底：暫置原地撤出換瓶 */
function tacAirDropGas(inc, B, q) {
  B.gasF = q.f;
  B.gas = q.c;
  B.gasOut = 0;
  q.carryGas = 0;
  q.low = 1;
  tacQuitOut(q);
  radio(inc, q.cs, '氣量不足，將瓦斯桶暫置在' + tacNm(B, q.f, q.c) + '，撤出換瓶，請後續小組接手搬離！');
  tacEvt(inc, B, 'warn', '瓦斯桶暫置 ' + tacNm(B, q.f, q.c) + '（' + q.cs + ' 氣量不足）');
}
/** 空氣瓶低壓：撤出或到前進指揮所換瓶，換瓶後回原任務 */
function tacVitalsLowAir(inc, B, q, cl) {
  const lowAt = tacAirLowAt(B, q);
  if (
    q.mk &&
    q.air < lowAt &&
    q.task !== 'exit' &&
    q.task !== 'carry' &&
    !q.carryGas &&
    q.task !== 'ritgo' &&
    q.task !== 'fwdref'
  ) {
    const fw = tacFwdOK(B) && q.f > B.fwd.f;
    if (!q.low)
      radio(inc, q.cs, '空氣瓶低壓警報，' + (fw ? '到' + tacFlr(B, B.fwd.f) + '前進指揮所換瓶。' : '撤出換瓶。'));
    q.low = 1;
    q.prev = q.task === 'idle' || q.task === 'rit' ? null : { task: q.task, tf: q.tf, tc: q.tc };
    if (fw) {
      q.task = 'fwdref';
      q.tf = B.fwd.f;
      q.tc = 0;
    } else {
      tacGoOut(q);
    }
  }
  // 搬運／引導途中氣量見底：把民眾安置在原地（回報位置），撤出換瓶，由後續小組接手
  else if (q.mk && q.task === 'carry' && q.carry && q.air < lowAt * 0.5) tacAirDropVic(inc, B, q, cl);
  // 搬離瓦斯桶途中氣量見底：暫置原地撤出換瓶
  else if (q.mk && q.carryGas && q.air < lowAt * 0.5) tacAirDropGas(inc, B, q);
  else if (q.mk && q.air < lowAt && !q.low) {
    q.low = 1;
    radio(inc, q.cs, '空氣瓶低壓警報，完成手上任務後撤出。');
  }
}
/** 受熱：高溫傷害、沒有水線掩護或受熱過度就撤退 */
function tacVitalsHeat(inc, B, q, cl, dt, eff, gs) {
  const prot =
    (q.task === 'attack' || q.task === 'guard' || q.task === 'confine' || q.task === 'hydro') &&
    q.line &&
    eff > 0 &&
    q.pf > 0.15 &&
    q.f === q.tf &&
    q.c === q.tc;
  if (cl.h > 0.68)
    q.hp -= (dt * (cl.h - 0.62) * (prot ? 0.015 : 0.07) * (gs ? gs.fire.fireDmgMult : 1)) / tacHeatTough(q);
  // 沒有水線掩護、所在空間超過耐熱上限：自動撤退（搬運與 RIT 救援除外；機器人不受限）
  const keep =
    q.ty === 'robot' ||
    q.task === 'exit' ||
    q.task === 'carry' ||
    q.carryGas ||
    q.task === 'ritgo' ||
    q.task === 'fwdref';
  if (!keep && !tacCovered(q, eff) && tacHx(B, cl) > tacHotLim(q) + 0.05 && !q.mt) {
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '煙層溫度約 ' + tacTmp(B, cl) + '°C，無水線掩護，撤退！');
    tacQuitOut(q);
  }
  // 有水線也頂不住：隊員受熱過度，撤出休息，之後回原任務
  else if (!keep && q.hp < 0.45 && cl.h > 0.68 && !q.mt) {
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '煙層溫度約 ' + tacTmp(B, cl) + '°C，隊員受熱過度，撤出！');
    q.prev =
      TAC_WET[q.task] || q.task === 'search' || q.task === 'search2' ? { task: q.task, tf: q.tf, tc: q.tc } : null;
    tacGoOut(q);
  }
}
// 室內人員維生狀態：面罩、共生面罩、耗氣、疲勞、低壓／過熱自動撤退與倒地判定；回傳 true 表示小組已倒地／結束本幀
function tacSquadVitals(inc, B, q, cl, dt, eff) {
  if (q.ty === 'ems' || B.psych) return tacVitalsEms(inc, B, q, cl, dt);
  tacVitalsMask(inc, B, q, cl, dt);
  const gs = hqGearStats();
  tacVitalsAir(inc, B, q, cl, dt, gs);
  // 一般義消／資通後勤義消所在空間進入煙熱或危害：立即撤出至屋外安全區
  if (tacIsBasicVol(q) && !tacVolClean(cl) && q.task !== 'exit' && q.task !== 'carry') {
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '出現煙熱或危害，' + tacSk(q).n + '立即撤出至屋外安全區！');
    tacQuitOut(q);
  }
  // 體力透支：撤出到屋外休息，恢復後回原任務
  if (q.fat >= 1 && q.task !== 'exit' && q.task !== 'carry' && !q.carryGas && q.task !== 'ritgo') {
    radio(inc, q.cs, '隊員體力透支，撤出休息。');
    q.prev = q.task === 'idle' || q.task === 'rit' ? null : { task: q.task, tf: q.tf, tc: q.tc };
    tacGoOut(q);
  }
  if (q.air <= 0) {
    q.air = 0;
    tacDown(inc, B, q, '空氣瓶耗盡');
    return true;
  }
  tacVitalsLowAir(inc, B, q, cl);
  tacVitalsHeat(inc, B, q, cl, dt, eff, gs);
  if (q.hp < 0.3) {
    tacDown(inc, B, q, '高溫受困');
    return true;
  }
  return false;
}
