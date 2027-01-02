// 戰術小組室內作業：門控與破壞進入
'use strict';

/** 破開指定門的鎖；還沒破開回傳 false。slow＞1 為慢慢破開（門控） */
function tacInBreakLock(inc, B, q, dk, dt, slow) {
  if (!B.lk.has(dk)) return true;
  const rW = q.ty === 'resc' ? hqGearStats().rescue.workMult : 1;
  const need =
    ((q.ty === 'resc' ? 4 : 9) / (q.usar ? 1.6 : 1) / (q.vcfg ? q.vcfg.breakMult : 1) / rW) * slow * tacDoorHard(B, dk);
  // 破到一半的門由下一組接著破
  const ok = tacTeamWk(inc, B, q, 'force', 'door:' + dk, dt, need, dt, { keep: true });
  if (slow > 1) {
    q.frc = q.wk;
    q.frN = need;
  }
  if (!ok) return false;
  B.lk.delete(dk);
  tacDoorBrk(B, dk);
  return true;
}

/** 門控開門：慢慢破開指定的門，控制開度 */
function tacInDctrlOpen(inc, B, q, dt) {
  const dk = tacDK(B, q.f, q.c, q.dto);
  if (!tacInBreakLock(inc, B, q, dk, dt, 1.5)) return;
  const dtoCel = tacCel(B, q.f, q.dto);
  if (
    (B.cd.has(dk) || (tacHasDoor(B, q.f, q.c, q.dto) && tacDoorRisk(B, dtoCel))) &&
    tacDPulse(inc, B, q, dtoCel, dk, dt, { f: q.f, a: q.c, b: q.dto })
  )
    return;
  if (q.dpK) tacDPClear(q);
  q.wk += dt;
  if (q.wk < 1) return;
  q.wk = 0;
  q.dcd = 1;
  q.dpDone = null;
  B.cd.delete(dk);
  radio(inc, q.cs, '門控開門：' + tacNm(B, q.f, q.dto) + '的門控制開度中。');
  tacDoorIn(inc, B, q, tacCel(B, q.f, q.dto), 'dctrl');
}

/** 門控關門：把本處通往火點或濃煙的門關上 */
function tacInDctrlClose(inc, B, q, dt) {
  q.wk += dt;
  if (q.wk < 3) return;
  q.wk = 0;
  q.dcd = 1;
  const nd = B.L.N[q.c];
  let sh = tacNb(B, q.f, q.c).filter((o) => {
    const y = tacCel(B, q.f, o);
    return y.h > 0.05 || y.s > 0.35;
  });
  if (!sh.length) sh = tacNb(B, q.f, q.c).filter((o) => B.L.N[o].ty === 'room');
  if (nd.ty === 'stair') sh = tacNb(B, q.f, q.c).filter((o) => B.L.N[o].ty !== 'stair'); // 在樓梯間：關上該層的防火門
  const nod = sh.filter((o) => tacOpn(B, q.c, o, q.f));
  sh = sh.filter((o) => !nod.includes(o));
  const gone = sh.filter((o) => !tacFDClose(B, tacDK(B, q.f, q.c, o)));
  sh = sh.filter((o) => !gone.includes(o));
  const lost = sh.filter((o) => tacDGone(B, tacDK(B, q.f, q.c, o)));
  sh = sh.filter((o) => !lost.includes(o));
  if (lost.length) radio(inc, q.cs, '通往' + tacNm(B, q.f, lost[0]) + '的門已經燒毀或熔毀，關不起來。');
  if (sh.some((o) => tacDLeak(B.dm && B.dm.get(tacDK(B, q.f, q.c, o)))))
    radio(inc, q.cs, '有的門是百葉、玻璃窗門或已破壞，關上了煙熱還是會穿過。');
  for (const o of sh) B.cd.add(tacDK(B, q.f, q.c, o));
  if (nod.length) radio(inc, q.cs, '通往' + tacNm(B, q.f, nod[0]) + '是沒有門的開口，無法關閉。');
  radio(
    inc,
    q.cs,
    tacNm(B, q.f, q.c) + '關閉 ' + sh.length + ' 扇門，門控中。' + (gone.length ? '防火門已被拆除，無法關閉！' : ''),
  );
}

/** 守在門邊，另一側沒有火煙了就收工 */
function tacInDctrlWatch(B, q) {
  const nd = B.L.N[q.c];
  if (q.dto != null) {
    const y = tacCel(B, q.f, q.dto);
    if (y.h < 0.05 && y.s < 0.25) {
      q.dto = null;
      q.dcd = 0;
      q.task = 'idle';
    }
  } else if (
    nd.ty === 'stair' ||
    !tacNb(B, q.f, q.c).some((o) => {
      const y = tacCel(B, q.f, o);
      return y.h > 0.05 || y.s > 0.25;
    })
  ) {
    q.dcd = 0;
    q.task = 'idle';
  }
}

/** 門控（室內）：有指定門就控制開度開門並守住，否則先關門再守著 */
function tacInDctrl(inc, B, q, _cl, dt) {
  if (q.dto != null && q.dsh) {
    tacInDoorShut(inc, B, q, dt);
    return;
  }
  if (q.dto != null && !q.dcd) {
    tacInDctrlOpen(inc, B, q, dt);
    return;
  }
  if (!q.dcd) tacInDctrlClose(inc, B, q, dt);
  if (q.dcd) tacInDctrlWatch(B, q);
}

/** 破壞進入：指定門則破開那扇門並打開，否則把本室其餘門鎖破開（沿路的鎖在移動時已破開） */
function tacInForce(inc, B, q, _cl, dt) {
  if (q.dto != null) {
    const dk = tacDK(B, q.f, q.c, q.dto),
      lock = B.lk.has(dk);
    if (!tacInBreakLock(inc, B, q, dk, dt, 1)) return;
    B.cd.delete(dk);
    radio(inc, q.cs, (lock ? '破壞進入，' : '') + tacNm(B, q.f, q.dto) + '的門已打開。');
    tacDoorIn(inc, B, q, tacCel(B, q.f, q.dto), 'force');
    tacPsychOnDoorBreak(inc, B, dk, q);
    q.dto = null;
    q.task = 'idle';
    return;
  }
  for (const o of B.L.N[q.c].nb) {
    const k2 = tacDK(B, q.f, q.c, o);
    if (B.lk.delete(k2)) {
      tacDoorBrk(B, k2);
      B.cd.delete(k2);
      tacPsychOnDoorBreak(inc, B, k2, q);
    }
  }
  q.task = 'idle';
  radio(inc, q.cs, tacNm(B, q.f, q.c) + '破壞進入完成。');
}
