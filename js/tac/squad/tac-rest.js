// 小組休息與氣瓶補給：屋外恢復體力、休息夠了才再入室、士氣的影響、氣瓶的備用與灌充
// 時間比例：遊戲 1 秒＝現場 10 秒。用完一支瓶（約 27 分鐘）大約累積 0.75 的疲勞
'use strict';

/** 在屋外疲勞到這裡就要先休息，恢復到 ok 以下才能再入室 */
const TAC_REST = { need: 0.5, ok: 0.3, shy: 0.15 };
/** 從完全透支恢復到 0 要幾秒：有後勤照護區約 18 分鐘，沒有時約 33 分鐘，前進指揮所約 27 分鐘 */
const TAC_REC = { rehab: 110, self: 200, fwd: 160 };
/** 灌滿一支用剩的瓶大約要多少公升；瓶子剩不到這個比例，出來才換瓶 */
const TAC_BOTTLE = 1700;
const TAC_SWAP = 0.7;

/** 小組所屬分隊的士氣（全局士氣加分隊事件）；外部支援與義消一律當作普通 @param {any} q */
function tacMorale(q) {
  const u = q.ma || q.vol || q.epa ? null : findUnit(q.u);
  if (!u || u.ma || !(u.si >= 0) || !S.hr || typeof S.hr.morale !== 'number') return 70;
  return Math.max(0, Math.min(100, S.hr.morale + stnMorOff(u.si)));
}
/** 士氣對恢復速度的影響：70 分為 1，100 分 ×1.2，30 分以下 ×0.7 @param {any} q */
function tacRecMul(q) {
  const m = tacMorale(q);
  return m >= 70 ? 1 + (m - 70) / 150 : Math.max(0.7, 1 - (70 - m) * 0.0075);
}
/** 這一組不太想進火場：士氣低於 50 才會有，越低越多（0 分約六成）；同一案不會變來變去 @param {any} inc @param {any} q */
function tacShy(inc, q) {
  if (q.ty === 'ems' || q.ty === 'robot' || typeof q.u !== 'number') return false;
  const m = tacMorale(q);
  return m < 50 && hsh(inc.id * 31 + q.u, 77) < ((50 - m) / 50) * 0.6;
}
/** 需要背氣瓶入室的小組才有休息規則 @param {any} q */
const tacRestKind = (q) => q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat' && q.ty !== 'ems';

/** 屋外：恢復體力、更新「休息中」。待命與休息恢復最快，還在屋外做事時只有四成 @param {any} inc @param {any} q @param {number} dt @param {number} full 從 1 恢復到 0 的秒數 */
function tacRecover(inc, q, dt, full) {
  const resting = q.prev || q.refill || q.task === 'idle' || q.task === 'exit' || q.task === 'fwdref';
  q.fat = Math.max(0, q.fat - (dt / full) * (resting ? 1 : 0.4) * tacRecMul(q));
  if (!tacRestKind(q)) return;
  if (q.fat >= TAC_REST.need) q.rst = 1;
  else if (q.rst && q.fat <= (tacShy(inc, q) ? TAC_REST.shy : TAC_REST.ok)) q.rst = 0;
}
/** 休息夠了，可以再入室 @param {any} q */
const tacRested = (q) => !q.rst;

/** AI 可以派的小組：休息中的先不派；已知有人受困而沒有別組可用時，還撐得住的先上。不想進火場的排最後 @param {any} inc @param {any} B @param {any[]} free */
function tacFreshFirst(inc, B, free) {
  const ok = free.filter((q) => tacIn(q) || tacRested(q));
  if (!ok.some((q) => q.ty === 'pump' || q.ty === 'resc'))
    for (const q of free) if (!ok.includes(q) && q.fat < 0.7 && tacKnownVic(B, q)) ok.push(q);
  // 毒氣還在漏、裡面還有人：穿好防護衣的那一組往往是唯一能止漏的，還撐得住就先上
  if (B.leak && B.leak.on && tacCbOn(B) && B.cells.some((x) => x.vic > 0))
    for (const q of free) if (!ok.includes(q) && q.fat < 0.6 && (q.ppe === 'A' || q.ppe === 'B')) ok.push(q);
  return ok
    .map((q, i) => ({ q, i, s: tacShy(inc, q) ? 1 : 0 }))
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.q);
}
/** 在室內沒任務，氣量或體力已不夠接下一件事：退到屋外換瓶休息，不要留在裡面空等 @param {any} inc @param {any} B */
function tacAiWorn(inc, B) {
  for (const q of B.sq)
    if (
      tacRestKind(q) &&
      tacIn(q) &&
      q.task === 'idle' &&
      !q.pc &&
      !q.down &&
      !q.prev &&
      !q.carry &&
      !q.rtfLock &&
      (q.air <= 0.45 || q.fat >= 0.7)
    )
      tacOrder(inc, q, 'exit', -1, 0, 1);
}
/** 警消幫浦組沒有人可以換手，或三組以上在等氣瓶、只剩一組能上，而且沒有幫浦車在路上 @param {any} inc @param {any} B */
function tacNoFresh(inc, B) {
  const P = B.sq.filter((/** @type {any} */ q) => q.ty === 'pump' && !q.vol && !q.down),
    dry = P.filter((/** @type {any} */ q) => q.refill === 'none' && !tacIn(q)).length,
    ok = P.filter(
      (/** @type {any} */ q) =>
        !q.rst && q.refill !== 'none' && q.fat < 0.4 && q.task !== 'rit' && q.task !== 'station',
    ).length;
  return (
    (P.some((/** @type {any} */ q) => q.rst && !tacIn(q)) || dry > 0) &&
    ok <= (dry >= 3 ? 1 : 0) &&
    !S.units.some((u) => u.inc === inc.id && u.st === 'go' && (u.code === '11' || u.code === '16' || u.code === '12'))
  );
}
/** 士氣低落的小組接到入室命令：慢吞吞整理裝備約 1 分鐘才動身；有人受困時不會拖 @param {any} inc @param {any} B @param {any} q @param {number} dt @returns {boolean} 還在拖 */
function tacShyStep(inc, B, q, dt) {
  if (tacIn(q) || !(q.task === 'attack' || q.task === 'search' || q.task === 'search2' || q.task === 'overhaul')) {
    q.shyT = undefined;
    return false;
  }
  if (q.shyT === undefined) {
    q.shyT = tacShy(inc, q) && !B.cells.some((x) => x.vic > 0 && x.rep) ? 6 : 0;
    if (q.shyT) radio(inc, q.cs, '收到……我們再檢查一次裝備，馬上進去。');
  }
  if (q.shyT <= 0) return false;
  q.shyT -= dt;
  return true;
}

// 氣瓶：現場只有各組自己背來的瓶子，加上每輛幫浦車一組備用瓶（3 支）。救助器材車不帶瓶子，只把空瓶灌滿。
// B.airE 空瓶、B.airS 灌好的滿瓶

/** 現場救助器材車的空壓機每秒灌好幾支 @param {any} inc */
function tacFillRate(inc) {
  let lpm = 0;
  for (const u of onScene(inc)) if (u.code === '71' && u.st === 'work') lpm += (u.vstats && u.vstats.airFill) || 300;
  return lpm / 6 / TAC_BOTTLE;
}
/** 充填區：把空瓶灌滿 @param {any} inc @param {any} B @param {number} dt */
function tacBankStep(inc, B, dt) {
  if (!B.st || !B.st.air || !(B.airE > 0)) return;
  const n = Math.min(B.airE, tacFillRate(inc) * dt);
  B.airE -= n;
  B.airS = (B.airS || 0) + n;
}
/** 從充填區拿滿瓶，不夠一組用就先不拿 @param {any} B @param {number} n */
function tacBankTake(B, n) {
  if ((B.airS || 0) + 1e-6 < n) return false;
  B.airS = Math.max(0, B.airS - n);
  return true;
}
/** 交出這一組的空瓶（等灌瓶時已經交過就不重複算） @param {any} B @param {any} q */
function tacBankGive(B, q) {
  if (!q.emp) B.airE = (B.airE || 0) + (q.n || 1);
  q.emp = 0;
}
/** 現場還有備用瓶的幫浦車（先用自己的，再借別車的） @param {any} B @param {any} q */
function tacSpareFrom(B, q) {
  return q.cyl > 0 ? q : B.sq.find((/** @type {any} */ y) => y.cyl > 0 && y.ty === 'pump' && !y.vol) || null;
}
/** 前面還有更早把空瓶交出去、還在等的小組：灌好的先給他們，不然人少的組每次都先湊滿、人多的組永遠等不到 @param {any} B @param {any} q */
const tacBankTurn = (B, q) =>
  !B.sq.some(
    (/** @type {any} */ x) =>
      x !== q && x.emp && !x.gone && !x.down && !tacIn(x) && x.refill === 'none' && (!q.emp || x.empT < q.empT),
  );
/** 屋外換瓶：先拿充填區灌好的，再用幫浦車的備用瓶；都沒有就把空瓶交去灌、等灌好 @param {any} inc @param {any} B @param {any} q */
function tacRefillPick(inc, B, q) {
  const n = q.n || 1,
    my = B.st.air && tacBankTurn(B, q),
    sp = my && (B.airS || 0) + 1e-6 >= n ? null : tacSpareFrom(B, q);
  q.refill = my && tacBankTake(B, n) ? 'air' : sp ? 'cyl' : 'none';
  if (q.refill !== 'none') {
    if (sp && q.refill === 'cyl') sp.cyl--;
    tacBankGive(B, q);
    q.noCyl = 0;
    return;
  }
  if (B.st.air && !q.emp) {
    B.airE = (B.airE || 0) + n;
    q.emp = 1;
    q.empT = S.t;
  }
  if (q.noCyl === (B.st.air ? 2 : 1)) return;
  q.noCyl = B.st.air ? 2 : 1;
  if (B.done) return; // 已經收尾，不必再請求補瓶
  radio(
    inc,
    q.cs,
    B.st.air
      ? '備用瓶用完了，空瓶交給充填區，等灌好再換瓶。'
      : '幫浦車的備用氣瓶用完，現場沒有氣瓶充填區，無法換瓶！請派救助器材車（71）。',
  );
}
/** 前進指揮所：從現場幫浦車收集備用瓶帶上去，最多 4 組 @param {any} B */
function tacFwdStock(B) {
  let n = 0;
  for (const q of B.sq)
    if (n < 4 && q.cyl > 0 && q.ty === 'pump' && !q.vol) {
      q.cyl--;
      n++;
    }
  return n;
}
