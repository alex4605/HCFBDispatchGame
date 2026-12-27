// 高危 RTF 民眾的行動：躲藏、鎖門、反抗、逃跑
'use strict';

/** 就近找一間沒有嫌犯的房間鎖門躲起來；沒有房間可躲回傳 false @param {any} B @param {any} R @param {any[]} activeT @param {any} cv */
function tacRtfCivHole(B, R, activeT, cv) {
  const at = (/** @type {number} */ c) => activeT.some((t) => !t.hide && t.f === cv.f && t.c === c),
    isRm = (/** @type {number} */ c) => B.L.N[c].ty === 'room' && !B.L.N[c].court;
  if (isRm(cv.c) && !at(cv.c)) {
    cv.role = 'hide';
    cv.state = 'hiding';
    return true;
  }
  /** @type {any} */
  let best = null;
  for (const n of B.L.N) {
    if (!isRm(n.c) || at(n.c)) continue;
    const p = tacRtfCivPath(B, R, activeT, cv.f, cv.c, cv.f, n.c);
    if (p.length && !p.some((q) => at(q[1])) && (!best || p.length < best.length)) best = p;
  }
  if (!best) return false;
  cv.role = 'hide';
  cv.f = best[0][0];
  cv.c = best[0][1];
  cv.state = isRm(cv.c) ? 'hiding' : 'active';
  cv.mt = 1.35;
  return true;
}

/** 往外走的路斷了（樓梯被路障擋住或來回都過不去）：找房間鎖門，打 110 說明位置 @param {any} inc @param {any} B @param {any} R @param {any[]} activeT @param {any} cv */
function tacRtfCivShut(inc, B, R, activeT, cv) {
  if (!tacRtfCivHole(B, R, activeT, cv)) return false;
  cv.lock = 1;
  cv.known = 1;
  cv.spot = cv.spot || TAC_RTF_HIDE[cv.id % TAC_RTF_HIDE.length];
  if (!(R.c110 > S.t)) {
    R.c110 = S.t + 20;
    const w = cv.state === 'hiding' ? tacNm(B, cv.f, cv.c) : tacFlr(B, cv.f);
    radio(inc, '110 轉報', '民眾來電：「我們在' + w + '，出不去，已經把門鎖起來了。」不清楚嫌犯在哪裡。');
  }
  return true;
}

/** 走出去，往集合點移動 @param {any} B @param {any} cv */
function tacRtfCivExit(B, cv) {
  cv.state = 'out';
  cv.gp = 0;
  cv.mt = TAC_CT_OUT;
  tacAsmAdd(B, cv.seed * 31 + cv.id, (B.ents[0] || {}).side, cv.pk);
}

/** 威脅排除後：躲著的人等警方清到房間，或聽到廣播才出來，再走到集合點 @param {any} B @param {any} R @param {any} cv @param {any} ex @param {number} dt */
function tacRtfCivClear(B, R, cv, ex, dt) {
  if (cv.state === 'hiding') {
    const here = (/** @type {any} */ o) => o.f === cv.f && o.c === cv.c;
    cv.calmT = (cv.calmT || 0) + dt;
    const swept = R.sweepDone || R.swept.has(cv.f * B.W + cv.c) || B.sq.some((/** @type {any} */ q) => tacIn(q) && here(q)); // prettier-ignore
    if (!tacCtHear(R, cv) && !(swept && !R.pol.some(here)) && cv.calmT < 240) return;
    cv.state = 'active';
    cv.lock = 0;
    cv.mt = 0.4 + tacCtH(cv, 1) * 2;
  }
  cv.role = 'run';
  if ((cv.mt -= dt) > 0) return;
  if (cv.f === ex.f && cv.c === ex.c) {
    tacRtfCivExit(B, cv);
    return;
  }
  const pt = tacPath(B, cv.f, cv.c, ex.f, ex.c);
  cv.mt = 1.3;
  // 路障還沒拆：在原地等
  if (!pt.length) return;
  cv.f = pt[0][0];
  cv.c = pt[0][1];
}

/** 極少數反擊的民眾；回傳 true 表示這一步已處理 @param {any} inc @param {any} B @param {any} R @param {any[]} activeT @param {any} cv @param {any} sameT @param {number} dt */
function tacRtfCivFight(inc, B, R, activeT, cv, sameT, dt) {
  if (sameT && !cv.fought) {
    cv.fought = 1;
    cv.state = 'fighting';
    sameT.stunT = Math.max(sameT.stunT || 0, 2.0);
    sameT.fireT = (sameT.fireT || 1) + 1.4;
    sameT.hp = Math.max(0.12, sameT.hp - 0.08);
    const cp = tacRtfPos(B, cv);
    R.marks.push({ f: cv.f, x: cp[0], y: cp[1], txt: '✊民眾反擊', t: 6, maxT: 6 });
    radio(inc, '現場通報', tacNm(B, cv.f, cv.c) + '有勇敢民眾試圖反擊牽制嫌犯，為周遭爭取逃生時間！');
    tacEvt(inc, B, 'warn', '民眾反擊嫌犯（' + tacNm(B, cv.f, cv.c) + '）');
    tacRtfHurtCiv(inc, B, R, sameT, cv, 'fight');
    return true;
  }
  // 若同層 2 格內有可見／活動威脅且尚未反擊，上前牽制；否則改為逃生
  const nearT = !cv.fought
    ? activeT.find((t) => !t.hide && t.f === cv.f && tacPath(B, cv.f, cv.c, t.f, t.c).length <= 2)
    : null;
  if (!nearT) {
    cv.role = 'run';
    cv.state = 'active';
    return false;
  }
  cv.state = 'fighting';
  cv.mt -= dt;
  if (cv.mt <= 0) {
    const pt = tacPath(B, cv.f, cv.c, nearT.f, nearT.c);
    if (pt.length) {
      cv.f = pt[0][0];
      cv.c = pt[0][1];
      cv.mt = 1.25;
    } else cv.mt = 0.6;
  }
  return true;
}

/** 躲藏：在房間裡就待著；還沒進房間或嫌犯進來了就換地方 @param {any} B @param {any} R @param {any[]} activeT @param {any} cv @param {any} sameT @param {number} dt */
function tacRtfCivHide(B, R, activeT, cv, sameT, dt) {
  const n = B.L.N[cv.c];
  if (n && n.ty === 'room' && !n.court && !sameT) {
    cv.state = 'hiding';
    return;
  }
  cv.mt -= dt;
  if (cv.mt > 0) return;
  // 嫌犯進來了：換到隔壁；一時沒有路就改成往外跑
  const adj = tacAdj(B, cv.f, cv.c).filter(
      ([nf, nc]) =>
        nf === cv.f &&
        !R.locks.has(tacRtfEdge(cv.f, cv.c, nc)) &&
        !activeT.some((t) => !t.hide && t.f === nf && t.c === nc),
    ),
    rm = adj.find(([, nc]) => B.L.N[nc].ty === 'room' && !B.L.N[nc].court) || adj[0];
  if (!sameT && tacRtfCivHole(B, R, activeT, cv)) return;
  if (sameT) cv.lock = 0;
  if (rm) {
    cv.f = rm[0];
    cv.c = rm[1];
    cv.state = B.L.N[rm[1]].ty === 'room' ? 'hiding' : 'active';
    cv.spot = TAC_RTF_HIDE[cv.id % TAC_RTF_HIDE.length];
    cv.mt = 1.4;
  } else {
    cv.role = 'run';
    cv.state = 'active';
    cv.mt = 0.5;
  }
}

/** 跑離：避開威脅往出口撤出；路斷了或一直來回就改找房間躲 @param {any} inc @param {any} B @param {any} R @param {any[]} activeT @param {any} cv @param {any} ex */
function tacRtfCivRun(inc, B, R, activeT, cv, ex) {
  const move = (/** @type {number} */ f, /** @type {number} */ c, /** @type {number} */ mt) => {
      if (cv.pf === f && cv.pc === c) cv.back = (cv.back || 0) + 1;
      cv.pf = cv.f;
      cv.pc = cv.c;
      cv.f = f;
      cv.c = c;
      cv.mt = mt;
    },
    busy = (/** @type {number} */ f, /** @type {number} */ c) => activeT.some((t) => !t.hide && t.f === f && t.c === c),
    pt = tacRtfCivPath(B, R, activeT, cv.f, cv.c, ex.f, ex.c);
  if ((!pt.length || cv.back >= 2) && !busy(cv.f, cv.c)) {
    cv.back = 0;
    if (tacRtfCivShut(inc, B, R, activeT, cv)) return;
  }
  if (pt.length && !busy(pt[0][0], pt[0][1])) {
    move(pt[0][0], pt[0][1], 1.35);
    return;
  }
  // 去出口的路被嫌犯擋住：往離嫌犯最遠的相鄰空間暫避
  const far = (/** @type {any} */ a) => {
      const p = tacRtfCellPt(B, a[1]);
      return Math.min(
        ...activeT.map((t) => Math.hypot(p[0] - (t.vgx || 0), p[1] - (t.vgy || 0)) + (a[0] !== t.f ? 5 : 0)),
      );
    },
    adj = tacAdj(B, cv.f, cv.c)
      .filter(([nf, nc]) => nf >= 0 && !(nf === cv.f && R.locks.has(tacRtfEdge(cv.f, cv.c, nc))) && !busy(nf, nc))
      .sort((a, b) => far(b) - far(a));
  if (adj.length) move(adj[0][0], adj[0][1], 1.5);
  else cv.mt = 1.2;
}

// RTF 現場可行走民眾行為更新（Run 跑離／Hide 躲藏／Fight 反擊）；與警察接觸在 tac-rtf-contact.js
function tacRtfCivStep(inc, B, R, activeT, ex, dt) {
  if (!R.civs || !R.civs.length) return;
  tacRtfContact(inc, B, R, activeT, ex, dt);
  // AI 指揮時，控場後十五秒由警方自行廣播
  if (R.cleared && !R.bcT && (R.clrT = (R.clrT || 0) + dt) > 15 && !tacHistIsPlayerCmd(inc, B)) tacRtfCast(inc, B);
  for (const cv of R.civs) {
    if (cv.state === 'escaped' || cv.state === 'down') continue;
    if (cv.state === 'out') {
      tacCtOut(inc, R, cv, dt);
      continue;
    }
    if (cv.state === 'contact') continue;
    if (R.cleared) {
      cv.gp = 0;
      tacRtfCivClear(B, R, cv, ex, dt);
      continue;
    }
    // 警察陪著走
    if (cv.gp) {
      if (R.pol.some((/** @type {any} */ p) => p.id === cv.gp)) continue;
      cv.gp = 0;
    }
    // 威脅活動中：同格遇上未躲藏之活動嫌犯
    const sameT = activeT.find((t) => !t.hide && t.f === cv.f && t.c === cv.c);
    if (cv.role === 'fight' && tacRtfCivFight(inc, B, R, activeT, cv, sameT, dt)) continue;
    if (cv.role === 'hide') {
      tacRtfCivHide(B, R, activeT, cv, sameT, dt);
      continue;
    }
    cv.mt -= dt;
    if (cv.mt > 0) continue;
    if (cv.f === ex.f && cv.c === ex.c) tacRtfCivExit(B, cv);
    else tacRtfCivRun(inc, B, R, activeT, cv, ex);
  }
}
