// 屋外的雲梯車：射水、經窗排煙、窗口搜索與救援（入口 tacSquadOutTask 在 tac-squad-tasks.js）
'use strict';
/** 雲梯作業：先升梯，再依任務做事 */
function tacOutLadder(inc, B, q, k, dt, eff) {
  if (q.ext < 1) {
    q.ext = Math.min(1, q.ext + dt / (k === 'roofres' ? 10 : 7));
    return;
  }
  if (k === 'roofres') {
    tacRoofLadder(inc, B, q, dt);
    return;
  }
  if (k === 'vvent') {
    tacLadVvent(inc, B, q, dt);
    return;
  }
  const lc = tacCel(B, q.lf, q.lc);
  if (k === 'roof') {
    if (B.roof) {
      B.roof = 0;
      radio(inc, q.cs, '雲梯就位，頂樓樓梯間屋頂出入口已關閉。');
    }
    q.task = 'idle';
    return;
  }
  if (k === 'vent') {
    if (!lc.v) {
      tacOpenWin(inc, B, lc, q.cs, 'break');
      radio(inc, q.cs, '雲梯抵達窗口，' + tacNm(B, q.lf, q.lc) + '經窗排煙（外側破窗）開口完成。');
    }
    q.task = 'idle';
    return;
  }
  if (k === 'master') {
    tacLadMaster(inc, B, q, lc, dt, eff);
    return;
  }
  tacLadRescue(inc, B, q, lc, dt);
}
/** 雲梯垂直排煙：在目標正上方的屋頂開孔 */
function tacLadVvent(inc, B, q, dt) {
  if (!tacTeamWk(inc, B, q, 'vvent', 'vvent:' + q.vc, dt, 10, dt)) return;
  const x = tacCel(B, B.F - 1, q.vc);
  x.vv = 1;
  tacEarlyVent(inc, B, x);
  q.task = 'idle';
  radio(inc, q.cs, '雲梯就位，於' + tacNm(B, B.F - 1, q.vc) + '正上方屋頂開孔，垂直排煙建立。');
}
/** 雲梯射水：屋頂光電板、外牆室外機、屋頂火點或窗內的房間 */
function tacLadMaster(inc, B, q, lc, dt, eff) {
  const rfT = B.rf && B.rf.h > 0 && (q.lf === B.F - 1 || q.lf === B.F),
    exT = B.ext && B.ext.h > 0 && q.lf === B.ext.f && q.lc === B.ext.c;
  const wet = q.line && eff > 0 && q.pf > 0;
  if (wet && (rfT || exT)) tacLadExtFire(inc, B, q, dt, eff, rfT, exT);
  if (q.lf === B.F && lc) {
    tacLadRoofFire(inc, B, q, lc, dt, eff, rfT);
    return;
  }
  if (lc.h <= 0 && !rfT && !exT) {
    q.task = 'idle';
    radio(inc, q.cs, tacNm(B, q.lf, q.lc) + '火勢已熄，雲梯停止射水。');
    return;
  }
  if (wet) tacLadRoomFire(inc, B, q, lc, dt, eff);
}
/** 雲梯打屋頂光電板與外牆室外機 */
function tacLadExtFire(inc, B, q, dt, eff, rfT, exT) {
  const lm = q.vcfg ? q.vcfg.ladPow || 1 : 1;
  if (rfT) {
    const pw = inc.pow >= 2;
    if (!pw && !B.rfW) {
      B.rfW = 1;
      radio(inc, '安全官', '屋頂光電板仍帶電，只能以水霧遠距射水，等待電力公司斷電！');
    }
    B.rf.h = Math.max(0, B.rf.h - dt * 0.035 * eff * q.pf * lm * (pw ? 1 : 0.3));
    if (B.rf.h <= 0) radio(inc, q.cs, '屋頂光電板火勢已撲滅。');
  }
  if (exT) {
    B.ext.h = Math.max(0, B.ext.h - dt * 0.08 * eff * q.pf * lm);
    if (B.ext.h <= 0) radio(inc, q.cs, '外牆室外機火勢已撲滅。');
  }
}
/** 雲梯打屋頂上的火點 */
function tacLadRoofFire(inc, B, q, lc, dt, eff, rfT) {
  const l0 = q.vcfg ? q.vcfg.ladPow || 1 : 1;
  if (q.line && eff > 0 && q.pf > 0 && lc.h > 0) {
    const lm = l0 * tacTeamF(inc, B, q, 'master', tacTeamKey('master', q.lf, q.lc), l0 * q.pf, dt, q.lf, q.lc);
    const sm = lc.rfKind === 'solar' && inc.pow < 2 ? 0.3 : 1;
    lc.h = Math.max(0, lc.h - dt * 0.06 * eff * q.pf * lm * sm);
    lc.wet = 1;
    if (lc.h < 0.03) lc.h = 0;
  }
  if (lc.h <= 0 && !rfT) {
    q.task = 'idle';
    radio(inc, q.cs, tacNm(B, q.lf, q.lc) + '火勢已熄，雲梯停止射水。');
  }
}
/** 雲梯從窗口打進房間 */
function tacLadRoomFire(inc, B, q, lc, dt, eff) {
  const l0 = q.vcfg ? q.vcfg.ladPow || 1 : 1,
    lm = l0 * tacTeamF(inc, B, q, 'master', tacTeamKey('master', q.lf, q.lc), l0 * q.pf, dt, q.lf, q.lc);
  const shd = q.vcfg && q.vcfg.ladShield ? 1 : 0;
  lc.h = Math.max(0, lc.h - dt * 0.06 * eff * q.pf * lm);
  lc.wet = 1;
  if (!lc.v) tacSfx(B, 'glassB');
  lc.v = 1;
  if (shd) lc.gh = Math.max(0, (lc.gh || 0) - dt * 0.08);
  if (lc.h < 0.03) {
    lc.h = 0;
    lc.dw = 1;
  }
  // 內外夾攻：同層、射水房間附近的入室小組會被推回的熱煙燙傷（具水簾防護模組可顯著降低熱害）
  const hit = tacPushHit(B, q);
  if (hit.length && !q.warn) {
    q.warn = 1;
    radio(inc, '安全官', '注意，' + tacFlr(B, q.lf) + ' 有入室小組，雲梯射水會把熱煙壓回室內，請協調內外攻擊！');
  }
  if (!hit.length) q.warn = 0;
  for (const x of hit) x.hp -= dt * 0.015 * (shd ? 0.45 : 1);
}
/** 雲梯救援：先由窗口搜索，再逐一救下（含臨窗呼救的可行動民眾） */
function tacLadRescue(inc, B, q, lc, dt) {
  if (lc.srch < 1) {
    lc.srch = Math.min(1, lc.srch + (dt / 9) * tacTeamF(inc, B, q, 'ladder', tacTeamKey('ladder', q.lf, q.lc), 1, dt, q.lf, q.lc)); // prettier-ignore
    if (lc.srch >= 1) {
      tacPrim(B, lc, 0.1);
      radio(
        inc,
        q.cs,
        tacNm(B, q.lf, q.lc) + '窗口初期搜索完成，' + (lc.vic ? '發現受困者 ' + lc.vic + ' 名。' : '未發現受困者。'),
      );
    }
    return;
  }
  if (lc.vic > 0) {
    if (tacTeamWk(inc, B, q, 'ladder', tacTeamKey('ladder', q.lf, q.lc), dt, 6, dt, { f: q.lf, c: q.lc, keep: true })) {
      const isAmb = tacVicAmbulatory(lc);
      lc.vic--;
      tacPatient(inc, B, lc.vh, q.cs + ' 以雲梯', lc.vcz, isAmb ? { walk: 1 } : null);
    }
    return;
  }
  if (
    B.civs &&
    B.civs.some(
      (v) =>
        v.f === q.lf &&
        v.c === q.lc &&
        v.state !== 'rescued' &&
        v.state !== 'dead' &&
        v.state !== 'evac' &&
        (v.atWin || v.revealed),
    )
  ) {
    if (tacTeamWk(inc, B, q, 'ladder', tacTeamKey('ladder', q.lf, q.lc), dt, 6, dt, { f: q.lf, c: q.lc, keep: true })) {
      tacRescueMobAtWin(inc, B, q.lf, q.lc, q.cs + ' 以雲梯');
    }
    return;
  }
  q.task = 'idle';
}
