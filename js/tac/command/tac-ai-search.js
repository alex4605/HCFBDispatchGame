// 戰術 AI：搜救——已知受困者優先、初搜與次級搜索、屋頂避難民眾、雲梯救援與雲梯射水
'use strict';

/** 這間有人在窗邊呼救或已經看到有人等著被帶走（走得動、關門待救的民眾也算） @param {any} B @param {any} x */
const tacWinCall = (B, x) =>
  !!(x.call && x.vic > 0) ||
  (B.civs || []).some(
    (/** @type {any} */ v) => v.f === x.f && v.c === x.c && v.atWin && v.state !== 'rescued' && v.state !== 'dead',
  );

/** 救人優先：已知有受困者（民眾指稱、瓦礫、已發現）而搜救人手不足時，沒分到水線的幫浦組先去救人 @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiRescueFirst(A, q) {
  const { inc, B, entryOK } = A;
  if (q.ty === 'pump' && !q.line && !tacIn(q) && entryOK && !tacOilFirst(A, q)) {
    const kv = B.cells.filter(
      (x) =>
        ((tacPinFree(x) > 0 && (x.srch >= 1 || x.rep || x.rub)) || tacWinCall(B, x)) &&
        x.h < 0.45 &&
        !B.sq.some((y) => y !== q && (y.task === 'search' || y.task === 'search2') && y.tf === x.f && y.tc === x.c),
    );
    const nS = B.sq.filter((y) => y.task === 'search' || y.task === 'carry').length;
    // 已經有一組在救人、火卻還沒有人打：這一組先拉水線打火，火壓住了所有人才有時間出來
    // 人在哪裡還不確定（只有報案人說）、現場也沒有水線時一樣先打火，不要領了搜救又馬上折回來
    if (
      (nS > 0 || !kv.some((x) => x.srch >= 1 || x.rub || tacWinCall(B, x))) &&
      A.burning.some((x) => x.h > 0.3) &&
      !B.sq.some((y) => y !== q && (y.task === 'attack' || y.task === 'sky' || y.task === 'trans'))
    )
      return false;
    const kt =
      kv.length && nS < kv.length + 1 ? kv.slice(0, 4).find((t) => tacOrder(inc, q, 'search', t.f, t.c, 1)) : null;
    if (kt) {
      radio(inc, q.cs, '救人優先，前往' + tacNm(B, kt.f, kt.c) + '搜救。');
      return true;
    }
  }
  return false;
}

/**
 * 走廊、樓梯間等不算房間的地方還有人倒臥（氣量不足放下的，或逃到一半倒下的）：房間都搜過後，搜索小組一路上就會看到
 * @param {any} B
 */
const tacHallVic = (B) =>
  B.cells.some((x) => x.ty === 'room' && x.sl < 1 && x.h < 0.45)
    ? []
    : B.cells.filter((x) => x.ty !== 'room' && tacPinFree(x) > 0 && x.h < 0.45);

/** 還有人沒找到，要做次級搜索：人數對不上，或已對上但仍有漏搜者（例如自行逃生使總數下修），避免卡關 @param {any} B */
function tacNeedS2(B) {
  let found = B.resc + B.lost + B.roofV;
  for (const x of B.cells) found += x.vic;
  for (const y of B.sq) found += y.carry;
  return found < B.vtot || B.cells.some((x) => x.hid > 0);
}
/** 這一組可以做次級搜索的空間：初搜過、溫度與防護許可、沒有別組在搜 @param {any} B @param {any} q */
const tacS2Cells = (B, q) =>
  B.cells.filter(
    (x) =>
      (x.ty === 'room' || (B.L.N[x.c] && B.L.N[x.c].trk) || x.hid > 0) &&
      x.sl === 1 &&
      x.h < 0.45 &&
      !((x.hz || 0) > tacPPEx(q, 'search')) &&
      !B.sq.some((y) => y !== q && y.task === 'search2' && y.tf === x.f && y.tc === x.c),
  );

/** 搜索：救助組（AI 指揮時幫浦組、排煙組與義消+也會搜；化災時化災組／化災應變隊於辨識止漏完成後或有受困者時亦可搜救） @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiSearch(A, q) {
  const { inc, B, M, free, entryOK } = A;
  const hzHold = !!(B.chem && !B.chem.fuel && (!B.chemK || tacLeakOn(B)) && !B.vtot && (q.ty === 'hazmat' || q.epa));
  if (
    M.search &&
    !B.psych && // 精神急症的當事人就在眼前，不用全棟逐間找人
    !hzHold &&
    !tacOilFirst(A, q) &&
    !B.water &&
    !(B.rtf && !B.rtf.cleared) &&
    (entryOK || tacIn(q)) &&
    (q.ty === 'resc' ||
      (M.attack && (q.ty === 'pump' || q.ty === 'vent' || q.sk === 'volp' || (B.chem && (q.ty === 'hazmat' || q.epa)))))
  ) {
    // 屋頂避難民眾：救助組優先，現場沒有救助組時由其他小組上屋頂
    if (
      B.roofV &&
      !B.roofS &&
      !B.sq.some((y) => y.task === 'roofres') &&
      (q.ty === 'resc' || !B.sq.some((y) => y.ty === 'resc' && !y.down && free.includes(y))) &&
      tacOrder(inc, q, 'roofres', B.F - 1, 0, 1)
    )
      return true;
    if (B.roofS && B.roofV > 0 && !B.sq.some((y) => y.task === 'roofres') && tacOrder(inc, q, 'roofres', B.F - 1, 0, 1))
      return true;
    const un = B.cells.filter(
      (x) =>
        ((x.ty === 'room' && x.sl < 1) || tacPinFree(x) > 0 || tacWinCall(B, x)) &&
        x.h < 0.45 &&
        !((x.hz || 0) > tacPPEx(q, 'search')) &&
        !B.sq.some((y) => y !== q && y.task === 'search' && y.tf === x.f && y.tc === x.c),
    );
    // 搜索順序：看得到的人、窗邊呼救 → 受困通報樓層 → 起火層 → 上一層 → 下一層，再往外擴（上方略優先）
    const pri = (x) =>
      (x.vic > 0 && x.srch >= 1 ? -30 : 0) +
      (tacWinCall(B, x) ? -28 : x.rep ? -15 : 0) +
      (x.rub ? -12 : 0) +
      (x.f === B.hint ? -20 : 0) +
      Math.abs(x.f - B.of) -
      (x.f > B.of ? 0.5 : 0) +
      tacGd(B, 0, x.c) * 0.1;
    un.sort((a, b) => pri(a) - pri(b));
    // 人在建物裡、路被路障或高溫擋住就到不了的地方不派
    const canGo = (/** @type {any} */ t) =>
      !tacIn(q) || (q.f === t.f && q.c === t.c) || tacRoute(B, q, t.f, t.c).length > 0;
    if (un.slice(0, 6).some((t) => tacGearOK(inc, B, q, t) && canGo(t) && tacOrder(inc, q, 'search', t.f, t.c, 1)))
      return true;
    // 初搜都做完但人數還對不上：次級搜索（起火層與上方優先）
    if (!un.length && tacNeedS2(B)) {
      const s2 = tacS2Cells(B, q).sort((a, b) => pri(a) - pri(b) - ((a.ps || 0) - (b.ps || 0)) * 6);
      // 次級搜索：初搜時煙最濃的房間最可能漏人，優先複查
      if (s2.slice(0, 6).some((t) => tacGearOK(inc, B, q, t) && tacOrder(inc, q, 'search2', t.f, t.c, 1))) return true;
    }
  }
  return false;
}

/** 雲梯：窗口救援、上屋頂救人（搜救組長或 AI）；開屋頂出入口排煙與外部射水（AI） @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiLadder(A, q) {
  const { inc, B, M, burning } = A;
  if (q.ty === 'ladder' && (M.search || M.attack)) {
    const reach = tacLadMax(q);
    if (
      B.roofV > 0 &&
      !B.sq.some((y) => y.task === 'roofres' && y.ty === 'ladder') &&
      tacOrder(inc, q, 'roofres', B.F - 1, 0, 1)
    )
      return true;
    // 窗邊呼救的先接；這扇窗雲梯車靠不過去就試下一個
    const vs = B.cells
      .filter(
        (x) =>
          x.ty === 'room' &&
          x.f >= B.bf &&
          x.f - B.bf < reach &&
          ((x.vic > 0 && x.srch >= 1) || tacWinCall(B, x)) &&
          !tacFocusBy(B, x.f, x.c),
      )
      .sort((a, b) => Number(tacWinCall(B, b)) - Number(tacWinCall(B, a)));
    if (vs.slice(0, 4).some((v) => tacOrder(inc, q, 'ladder', v.f, v.c, 1))) return true;
    if (M.attack) {
      const top = tacCel(B, B.F - 1, 0);
      if (!B.roof && top.s > 0.5 && B.F - 1 - B.bf < reach && tacOrder(inc, q, 'roofres', B.F - 1, 0, 1)) return true;
      // 屋頂光電板、外牆室外機：雲梯射水
      if (A.spare > 0 && B.rf && B.rf.h > 0 && !B.sq.some((y) => y.task === 'master' && y.lf === B.F - 1)) {
        const tr = B.L.N.find((n) => n.ty === 'room' && n.wins && !tacCan(B, q, 'master', B.F - 1, n.c));
        if (tr && tacOrder(inc, q, 'master', B.F - 1, tr.c, 1)) {
          A.spare--;
          return true;
        }
      }
      if (
        A.spare > 0 &&
        B.ext &&
        B.ext.h > 0 &&
        !B.sq.some((y) => y.task === 'master' && y.lf === B.ext.f) &&
        tacOrder(inc, q, 'master', B.ext.f, B.ext.c, 1)
      ) {
        A.spare--;
        return true;
      }
      const ex = burning.find(
        (x) => x.ty === 'room' && x.f >= B.bf && x.f - B.bf < reach && !B.sq.some((y) => tacIn(y) && y.f === x.f),
      );
      if (ex && A.spare > 0 && tacOrder(inc, q, 'master', ex.f, ex.c, 1)) {
        A.spare--;
        return true;
      }
    }
  }
  return false;
}

/** 有人在窗邊呼救、還沒有人過去，也沒有空的小組：抽一組正在搜空房間的過去；火都滅了就先放下餘燼 @param {any} A */
function tacAiCallFirst(A) {
  const { inc, B, M } = A;
  if (B.out || B.water || (B.rtf && !B.rtf.cleared)) return;
  const x = B.cells.find((/** @type {any} */ y) => y.h < 0.45 && tacWinCall(B, y) && !tacFocusBy(B, y.f, y.c));
  if (!x) return;
  const ovh = (/** @type {any} */ q) => (q.task === 'overhaul' ? 1 : 0);
  const can = B.sq.filter(
    (/** @type {any} */ q) =>
      (q.task === 'search' || q.task === 'search2' || (ovh(q) && !A.burning.length)) &&
      !q.pc &&
      !q.down &&
      !q.carry &&
      !q.prev &&
      q.air > 0.45 &&
      !tacKnownVic(B, q) &&
      (ovh(q) || !tacWinCall(B, tacCel(B, q.tf, q.tc))) &&
      (!M.only || M.only(q)) &&
      tacGearOK(inc, B, q, x),
  );
  can.sort(
    (/** @type {any} */ a, /** @type {any} */ b) => ovh(a) - ovh(b) || Math.abs(a.f - x.f) - Math.abs(b.f - x.f),
  );
  for (const q of can) {
    const was = ovh(q);
    if (tacOrder(inc, q, 'search', x.f, x.c, 1)) {
      radio(inc, q.cs, (was ? '餘燼先放著，' : '先不搜這間，') + tacNm(B, x.f, x.c) + '有人在窗邊呼救，我們過去。');
      return;
    }
  }
}

/** 火又燒起來、沒有人在打，能打的都在搜索：抽一組水線回去壓制，不要邊搜邊讓火長大 @param {any} A */
function tacAiBackToFire(A) {
  const { inc, B, M, burning, entryOK } = A;
  if (!entryOK || B.out || B.water || A.spare <= 0) return;
  if (B.sq.some((/** @type {any} */ y) => TAC_WET[y.task] && y.task !== 'cover' && y.task !== 'guard')) return;
  const x = burning.find((/** @type {any} */ y) => y.h > 0.05 && y.ty !== 'stair');
  if (!x) return;
  const can = B.sq.filter(
    (/** @type {any} */ q) =>
      q.ty === 'pump' &&
      !q.vol &&
      !q.pc &&
      !q.down &&
      !q.carry &&
      (q.task === 'search' || q.task === 'search2') &&
      q.air > 0.5 &&
      q.fat < 0.8 &&
      !tacKnownVic(B, q) &&
      (!M.only || M.only(q)) &&
      tacGearOK(inc, B, q, x),
  );
  can.sort((/** @type {any} */ a, /** @type {any} */ b) => Math.abs(a.f - x.f) - Math.abs(b.f - x.f));
  for (const q of can)
    if (tacOrder(inc, q, 'attack', x.f, x.c, 1)) {
      radio(
        inc,
        q.cs,
        tacNm(B, x.f, x.c) +
          (x.wet || x.char > 0.3 || x.emb ? '又燒起來' : '的火還在燒') +
          '、沒有水線在打，先暫停搜索去壓制。',
      );
      A.spare--;
      return;
    }
}
