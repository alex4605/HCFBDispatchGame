// 戰術指揮：小組每幀更新（生命／氣瓶、移動與門控、屋外任務、室內任務與換瓶交接）
'use strict';

// 室內人員維生狀態：面罩、共生面罩、耗氣、疲勞、低壓／過熱自動撤退與倒地判定；回傳 true 表示小組已倒地／結束本幀
function tacSquadVitals(inc, B, q, cl, dt, eff) {
  if (q.ty === 'ems' || B.psych) {
    q.fat = Math.min(1, q.fat + (dt / 450) * (q.task === 'restrain' ? 1.6 : 1));
    if (q.hp < 0.3) {
      tacDown(inc, B, q, '現場受創倒地');
      return true;
    }
    return false;
  }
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
    const needBM =
      typeof tacCanBuddyMask === 'function' &&
      tacCanBuddyMask(q) &&
      (tacEscortSmoky(cl) || (nextC && tacEscortSmoky(nextC)));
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
    if (typeof tacEscortHot === 'function' && tacEscortHot(B, cl))
      q.cvh = Math.max(0.2, (q.cvh === undefined ? 0.8 : q.cvh) - dt * 0.018);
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
  const gs = typeof hqGearStats === 'function' ? hqGearStats() : null;
  const civAirM = q.civMask ? 1.1 : 1;
  const civFatM = q.civMask ? 0.85 : 1;
  const prevAir = q.air;
  if (q.mk) q.air -= ((dt / TAC_AIR) * q.airK) / (q.vcfg ? q.vcfg.airMult : 1) / (gs ? gs.fire.airMult : 1) / civAirM;
  if (
    q.mk &&
    prevAir >= 0.25 &&
    q.air < 0.25 &&
    typeof TAC !== 'undefined' &&
    TAC.open &&
    TAC.id === inc.id &&
    typeof sfxLowAir === 'function'
  )
    sfxLowAir();
  q.fat = Math.min(
    1.2,
    q.fat +
      (dt / 220) *
        (hv ? 1.4 : 1) *
        tacSk(q).fat *
        civFatM *
        (q.vcfg ? q.vcfg.fatMult : 1) *
        (gs ? (q.ty === 'resc' ? gs.rescue.fatMult : gs.fire.fatMult) : 1),
  );
  // 一般義消／資通後勤義消所在空間進入煙熱或危害：立即撤出至屋外安全區
  if (tacIsBasicVol(q) && !tacVolClean(cl) && q.task !== 'exit' && q.task !== 'carry') {
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '出現煙熱或危害，' + tacSk(q).n + '立即撤出至屋外安全區！');
    q.prev = null;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
  }
  // 體力透支：撤出到屋外休息，恢復後回原任務
  if (q.fat >= 1 && q.task !== 'exit' && q.task !== 'carry' && !q.carryGas && q.task !== 'ritgo') {
    radio(inc, q.cs, '隊員體力透支，撤出休息。');
    q.prev = q.task === 'idle' || q.task === 'rit' ? null : { task: q.task, tf: q.tf, tc: q.tc };
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
  }
  if (q.air <= 0) {
    q.air = 0;
    tacDown(inc, B, q, '空氣瓶耗盡');
    return true;
  }
  // 低壓：剩餘氣量不足以從目前位置撤到安全區（含安全餘裕）就撤出換瓶，換瓶後回原任務
  const est =
      (Math.abs(q.f - (tacFwdOK(B) && q.f > B.fwd.f ? B.fwd.f : q.mkF >= 0 ? Math.min(q.f, q.mkF) : B.bf)) * 2.6 +
        (tacGd(B, q.c, tacNearStair(B, q.f, q.c)) + 1) * 1.8) *
      1.8 *
      1.15 *
      (1 + q.fat * 0.6) *
      (1 + q.fat * 0.3) *
      Math.max(1.13, (q.airK || 1) / 1.15),
    lowAt = Math.min(0.7, Math.max(0.33, (est * 1.3 + 8) / TAC_AIR));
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
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
    }
  }
  // 搬運／引導途中氣量見底：把民眾安置在原地（回報位置），撤出換瓶，由後續小組接手
  else if (q.mk && q.task === 'carry' && q.carry && q.air < lowAt * 0.5) {
    const x = cl;
    x.vh = x.vic > 0 ? Math.min(x.vh || 1, q.cvh || 0.7) : q.cvh || 0.7;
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
    q.prev = null;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
  }
  // 搬離瓦斯桶途中氣量見底：暫置原地撤出換瓶
  else if (q.mk && q.carryGas && q.air < lowAt * 0.5) {
    B.gasF = q.f;
    B.gas = q.c;
    B.gasOut = 0;
    q.carryGas = 0;
    q.low = 1;
    q.prev = null;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    radio(inc, q.cs, '氣量不足，將瓦斯桶暫置在' + tacNm(B, q.f, q.c) + '，撤出換瓶，請後續小組接手搬離！');
    tacEvt(inc, B, 'warn', '瓦斯桶暫置 ' + tacNm(B, q.f, q.c) + '（' + q.cs + ' 氣量不足）');
  } else if (q.mk && q.air < lowAt && !q.low) {
    q.low = 1;
    radio(inc, q.cs, '空氣瓶低壓警報，完成手上任務後撤出。');
  }
  const prot =
    (q.task === 'attack' || q.task === 'guard' || q.task === 'confine' || q.task === 'hydro') &&
    q.line &&
    eff > 0 &&
    q.pf > 0.15 &&
    q.f === q.tf &&
    q.c === q.tc;
  if (cl.h > 0.68) q.hp -= dt * (cl.h - 0.62) * (prot ? 0.015 : 0.07) * (gs ? gs.fire.fireDmgMult : 1);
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
    q.prev = null;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
  }
  // 有水線也頂不住：隊員受熱過度，撤出休息，之後回原任務
  else if (!keep && q.hp < 0.45 && cl.h > 0.68 && !q.mt) {
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '煙層溫度約 ' + tacTmp(B, cl) + '°C，隊員受熱過度，撤出！');
    q.prev =
      TAC_WET[q.task] || q.task === 'search' || q.task === 'search2' ? { task: q.task, tf: q.tf, tc: q.tc } : null;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
  }
  if (q.hp < 0.3) {
    tacDown(inc, B, q, '高溫受困');
    return true;
  }
  return false;
}

// 小組移動、開門、破門、門控脈衝與天花板掃射；回傳 true 表示本幀仍在移動／整裝／門控中
function tacSquadMove(inc, B, q, inside, dt, eff) {
  // 停車整裝（畫面外的車另加步行時間）完成前，屋外小組可以先下令，但還不會出發
  if (!inside && !tacReady(q)) {
    q._wasDress = 1;
    q.nf = q.f;
    q.nc = q.c;
    q.mt = 0;
    return true;
  }
  if (q._wasDress && !q.passSfx) {
    q.passSfx = 1;
    if (
      typeof TAC !== 'undefined' &&
      TAC.open &&
      TAC.id === inc.id &&
      typeof tacNeedSCBA === 'function' &&
      tacNeedSCBA(B) &&
      q.ty !== 'robot' &&
      q.ty !== 'boat' &&
      !q.vol &&
      !q.sdb &&
      !q.tcert &&
      typeof sfxPasskey === 'function'
    )
      sfxPasskey();
  }
  // 射水任務手上沒有水線：接手地上的水線、分水器分支、接連結送水管，或回車拿水帶（拿取水帶及瞄子、TIC、接上水線）
  if (!q.hl && !q.down && tacHandLine(B, q) && tacHoseGet(inc, B, q, inside, dt)) return true;
  // 移動：屋外先移車或繞到入口那側，再進出建物
  if (!inside && tacOutStep(inc, B, q, dt)) {
    q.nf = q.f;
    q.nc = q.c;
    return true;
  }
  const ns = tacNext(B, q);
  // 引導可行動民眾：前方若突然成為高溫區，禁止帶民眾進入並等待改道／降溫／架梯
  if (
    ns &&
    ns[0] >= 0 &&
    q.escort &&
    q.carry > 0 &&
    typeof tacEscortHot === 'function' &&
    tacEscortHot(B, tacCel(B, ns[0], ns[1]))
  ) {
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
    q.prev = null;
    if (inside) {
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
    } else {
      q.task = 'idle';
      q.tf = -1;
      q.tc = 0;
    }
    q.nf = q.f;
    q.nc = q.c;
    return true;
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
    q.nf = q.f;
    q.nc = q.c;
    return true;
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
    q.prev = null;
    if (inside) {
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
    } else {
      q.task = 'idle';
      q.tf = -1;
      q.tc = 0;
    }
    q.nf = q.f;
    q.nc = q.c;
    return true;
  }
  // 接上肺力閥：在安全區邊界（燃燒門外、高樓起火層的直下層）停下來戴面罩、接肺力閥（預設 3 秒，輕量化肺力閥縮短）
  const gsM = typeof hqGearStats === 'function' ? hqGearStats() : null;
  if (ns && ns[0] >= 0 && !q.mt && tacMaskNeed(B, q, ns)) {
    q.mkT = (q.mkT || 0) + dt;
    q.nf = q.f;
    q.nc = q.c;
    if (q.mkT < (gsM ? gsM.fire.maskTime : 3)) return true;
    q.mkT = 0;
    q.mk = 1;
    q.mkF = q.f;
    if (tacHiR(B) && q.f >= 0) radio(inc, q.cs, '於' + tacFlr(B, q.f) + '安全區接上肺力閥，進入作業區。');
    return true;
  }
  if (!ns) return false;
  q.nf = ns[0];
  q.nc = ns[1];
  const roe =
    typeof tacRoe === 'function'
      ? tacRoe(B)
      : { doorPass: 'close', doorLock: 'lock', hotAutoDctrl: true, entryMode: B.roe || 'force' };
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
  if (lockE || lockD) {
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
    if (lkPol === 'knock') {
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
    } else {
      // 破門救援／異味破門：住宅戶門依規定會同警方到場才破門；受困者生命徵象惡化（緊急避難）或久候逾時才先行破門
      if (lockD && B.sc && (B.sc.k === 'forced' || B.sc.k === 'odor') && !B.witOK && q.ty !== 'robot') {
        if (inc.pol >= 2) {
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
            if (inc.pol === 0 && typeof callPol === 'function') callPol(inc);
            if (!B._witMsg || S.t - B._witMsg > 25) {
              B._witMsg = S.t;
              radio(
                inc,
                q.cs,
                tacNm(B, q.f, ns[1]) +
                  '戶門反鎖，依規定會同警方破門，門外待命持續呼叫（警方' +
                  (inc.pol === 1 ? ' ' + tacRS(inc.polT) + '到場）。' : '轉報中）。'),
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
      const isPanel = lockD && lkPol === 'panel';
      const effMode = hotHandle ? 'dctrl' : isPanel ? 'panel' : tacEntryMode(B, q);
      const toolSpd =
        (q.vcfg ? (lockE ? q.vcfg.sawMult : q.vcfg.breakMult) : 1) *
        (q.ty === 'robot' && q.vcfg && q.vcfg.roboFront ? 1.35 : 1) *
        (gsM && q.ty === 'resc' ? gsM.rescue.workMult : 1);
      const need =
        ((q.ty === 'resc' ? 4 : q.ty === 'robot' ? 6 : 9) / (q.usar ? 1.6 : 1) / toolSpd) *
        (effMode === 'dctrl' ? 1.5 : 1) *
        (lockD
          ? tacDoorHard(B, lockDk) *
            (isPanel && typeof tacDoorPanelMult === 'function' ? tacDoorPanelMult(B, lockDk) : 1)
          : 1);
      if (!q.frc && !B.sq.some((y) => y !== q && y.frc > 0 && y.nf === ns[0] && y.nc === ns[1])) {
        const lockNm = lockE
          ? lockE.gate
            ? TAC_SDN[lockE.side] + '側' + (lockE.gateNm || '圍籬閘門') + '上鎖'
            : TAC_SDN[lockE.side] + '側' + (lockE.shop ? '店面' : lockE.ramp ? '車道' : '入口') + '鐵捲門上鎖'
          : tacNm(B, q.f, ns[1]) + '房門上鎖';
        const actMsg =
          lockE && lockE.gate ? '，剪鎖／破門開通中。' : isPanel ? '，破壞門板搶入中。' : '，破壞門鎖進入中。';
        radio(inc, q.cs, lockNm + actMsg);
        // 鐵捲門以圓盤切割機切開；閘門剪鎖（鐵撬／破壞剪）
        if (lockE) tacSfx(B, lockE.gate ? 'forceD' : 'saw');
      }
      q.frc = (q.frc || 0) + dt;
      q.mt = 0;
      if (q.frc >= need) {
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
                (isPanel
                  ? '門板破開完成，進入。'
                  : effMode === 'dctrl'
                    ? '門鎖破壞完成，門控開門。'
                    : '門鎖破壞完成。'),
            );
            tacDoorIn(inc, B, q, farCel, effMode);
            if (typeof tacPsychOnDoorBreak === 'function') tacPsychOnDoorBreak(inc, B, lockDk, q);
          }
        }
      }
      return true;
    }
  }
  q.knk = 0;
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
  q.frc = 0;
  q.mt += dt;
  if (q.mt >= tacStepTime(B, q, ns)) {
    q.mt = 0;
    const pc = q.c,
      pf = q.f,
      dpDoneK = q.dpDone;
    q.dpDone = null;
    q.cSwpDone = null;
    if (q.f >= 0 && ns[0] > q.f && rng() < 0.3) {
      const curC = tacCel(B, q.f, q.c);
      const stSmk = !tacNoFire(B) && ((curC && curC.s > 0.12) || (farCel && farCel.s > 0.12));
      tacSay(q, stSmk ? 'stairSmoke' : 'stair', B);
    }
    if (pf === B.F - 1 && ns[0] === B.F && !B.roof) {
      B.roof = 1;
      radio(inc, q.cs, '開啟頂樓屋頂出入口，登上屋頂分區。');
    }
    if (q.f < 0 && ns[0] >= 0 && q.ent) {
      if (!q.ent.open && !q.ent.isLad) {
        q.ent.open = 1;
        if (!B.out && !q.ent.free && !q.ent.gate)
          tacDoorIn(inc, B, q, farCel, hotHandle || dpDoneK === 'E' + q.ent.side ? 'dctrl' : tacEntryMode(B, q));
      }
      B.eo[q.ent.side] = S.t;
      q.inEnt = q.ent;
      q.inT = S.t;
      tacOnce(
        inc,
        B,
        'entry',
        (B.out ? '首組進場：' : '首組入室：') +
          q.cs +
          '（' +
          TAC_SDN[q.ent.side] +
          '側' +
          (q.ent.isLad ? '架梯窗口' : q.ent.gate ? q.ent.gateNm || '閘門' : q.ent.free ? '開放邊界' : '入口') +
          '）',
      );
      // 已知有受困者時入室救人屬「2 進 2 出」的救人例外，不記缺失
      if (
        !B.sq.some((y) => y.task === 'rit' || y.task === 'ritgo') &&
        !B.viol.noRit &&
        !B.cells.some((x) => x.vic > 0 && (x.rep || x.rub || x.srch >= 1))
      ) {
        B.viol.noRit = 1;
        tacEvt(inc, B, 'warn', '未編成 RIT 即入室（' + q.cs + '）');
      }
      // 初期搶救時間緊迫：指揮車未到、或到場後 2 分鐘內、或安全官正在設置管制板時入室，不記缺失
      if (
        B.played &&
        !tacAcc(B) &&
        !B.viol.noAcc &&
        !B.role.safety &&
        S.t - B.t0 > 120 &&
        onScene(inc).some((u) => (u.code === '41' || u.code === '指') && u.st === 'work')
      ) {
        B.viol.noAcc = 1;
        tacEvt(inc, B, 'warn', '未設人員管制板即入室（' + q.cs + '）');
      }
    }
    const dk = q.f >= 0 && q.f < B.F ? tacDK(B, q.f, pc, ns[1]) : null,
      fdd = dk !== null && ns[0] === q.f && B.fd.get(dk);
    if (fdd) tacFDPass(inc, B, q, dk, fdd);
    else if (dk !== null && ns[0] === q.f && !tacOpn(B, pc, ns[1], q.f)) {
      const wasShut = B.cd.has(dk);
      if (wasShut) {
        B.cd.delete(dk);
        tacSfx(B, 'doorOpen');
        if (q.task !== 'exit') tacDoorIn(inc, B, q, farCel, hotHandle || dpDoneK === dk ? 'dctrl' : tacEntryMode(B, q));
      }
      if (roe.doorPass === 'close' && !tacDGone(B, dk) && !(B.dm && B.dm.get(dk) && B.dm.get(dk).panel)) {
        if (!q.line) {
          B.cd.add(dk);
          if (B.hoseDoor) B.hoseDoor.delete(dk);
          if (wasShut && q.task !== 'exit' && !(B._dcSay && B._dcSay.has(dk))) {
            (B._dcSay || (B._dcSay = new Set())).add(dk);
            radio(inc, q.cs, '進入' + tacNm(B, q.f, ns[1]) + '並隨手關門，維持火煙侷限。');
          }
        } else {
          (B.hoseDoor || (B.hoseDoor = new Set())).add(dk);
          if (wasShut && q.task !== 'exit')
            radio(inc, q.cs, '帶水線進入' + tacNm(B, q.f, ns[1]) + '（水線卡門，門扇無法完全閉合）。');
        }
      } else if (wasShut && q.task !== 'exit')
        radio(inc, q.cs, '打開' + tacNm(B, q.f, ns[1]) + '的門通過並保持開啟，侷限解除。');
    }
    // 無門開口且未先掃射天花板：燒損／高溫空間上方掉落物可能砸傷入室人員
    if (
      dk !== null &&
      ns[0] === pf &&
      !tacHasDoor(B, pf, pc, ns[1]) &&
      farCel &&
      !farCel.cSwp &&
      !tacOpenAir(B, farCel) &&
      q.ty !== 'robot' &&
      q.task !== 'exit'
    ) {
      const risk = (farCel.char || 0) >= 0.2 || farCel.h >= 0.35 || (B.dmg || 0) >= 0.4 || !!farCel.rub;
      if (risk && rng() < 0.28) {
        farCel.cSwp = 1;
        farCel.cSwpT = S.t;
        q.hp = Math.max(0.2, q.hp - 0.12 * (typeof tacHelmetDmgMult === 'function' ? tacHelmetDmgMult(q) : 1));
        radio(
          inc,
          q.cs,
          '注意！' + tacNm(B, farCel.f, farCel.c) + '上方燒損天花板掉落物砸中人員（未先水線掃射天花板）！',
        );
        if (q.hp < 0.3) tacDown(inc, B, q, '遭天花板掉落物砸傷');
      }
    }
    q.f = ns[0];
    q.c = ns[1];
    // 記錄帶水線推進軌跡供「沿水帶撤退」使用
    if (q.f >= 0 && q.line) {
      const tr = q.hoseTrail || (q.hoseTrail = []),
        ix = tr.findIndex((p) => p[0] === q.f && p[1] === q.c);
      if (ix >= 0) tr.length = ix + 1;
      else tr.push([q.f, q.c]);
    }
    if (q.f < 0) {
      q.side = tacExitSide(B, q, pc, pf);
      B.eo[q.side] = S.t;
      q.ent = null;
      q.inEnt = null;
      tacOutside(inc, B, q);
    }
  }
  return true;
}

// 小組每幀更新：空氣、受傷、移動、任務執行
function tacSquad(inc, B, q, dt, eff) {
  if (tacHazStep(inc, B, q, dt)) return;
  let icpC = 1,
    cmdRep = 0;
  for (const u of onScene(inc)) {
    if (u.st !== 'work' || !u.vstats) continue;
    if (u.code === '41' || u.code === '指') {
      if (u.vstats.cmdBonus > icpC) icpC = u.vstats.cmdBonus;
      if (u.vstats.repeater >= 2 || u.vstats.satcom) cmdRep = 1;
    }
  }
  const hasVolLog = (B.volLog || 0) > 0;
  const repRelay =
    !(q.vcfg && q.vcfg.repeater) && (cmdRep || hasVolLog || B.sq.some((x) => !x.down && x.vcfg && x.vcfg.repeater))
      ? 1.07
      : 1;
  const fireCmd = typeof hqGearStats === 'function' && q.ty !== 'robot' ? hqGearStats().fire.cmdMult : 1;
  const icpW = typeof tacHistIcpMult === 'function' ? tacHistIcpMult(inc, B) : 1;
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
      S.rep -= 12;
      S.score -= 200;
      msg = '消防人員殉職：' + q.cs + '（評鑑 -12）';
      radio(inc, '受理', q.cs + ' 隊員搶救無效，現場全員默哀，請各組確實人員清點。');
      const u = S.units.find((x) => x.id === q.u);
      if (u) {
        u.inc = null;
        crewDown(u);
        home(u);
        u.oosAfter = 900;
      }
      tacEvt(inc, B, 'danger', '殉職：' + q.cs, 1);
      if (typeof lodRegister === 'function') lodRegister(inc, B, q, 'lodd');
      q.gone = 1;
      if (S.rep <= 0) {
        S.rep = 0;
        S.over = true;
      }
    }
    return;
  }
  // 搬運／引導途中經過前進指揮所：換瓶後續行
  if (inside && q.carry && q.air < 0.6 && tacFwdOK(B) && q.f === B.fwd.f && (B.fwd.stock > 0 || B.st.air)) {
    if (!B.st.air) B.fwd.stock--;
    q.air = 1;
    radio(inc, q.cs, (q.escort ? '引導途中' : '搬運途中') + '於前進指揮所換瓶，續行撤出。');
  }
  // 進入瓦斯桶所在房間且能見度尚可時自動發現瓦斯桶
  if (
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
  let airTime = 3,
    fwdTime = 4,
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
    const u = S.units.find((x) => x.id === q.u);
    radio(inc, q.cs, '受傷隊員已撤出送醫，本車人力不足，報停返隊。');
    tacEvt(inc, B, 'warn', q.cs + ' 隊員受傷送醫，報停');
    if (typeof lodRegister === 'function') lodRegister(inc, B, q, 'injury');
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
