// 戰術指揮：戰術 AI 的主流程。各職務的判斷分在 tac-ai-site／-safety／-chem／-attack／-search.js
'use strict';

/**
 * 這一輪判斷共用的資料：free 可以下令的小組、take 用掉一組、burning 火點（由急到緩）、spare 還能多出幾條水線、entryOK 可以進入建物
 * @param {any} inc @param {any} B @param {any} M 啟用的模組
 */
function tacAiCtx(inc, B, M) {
  const free = tacFreshFirst(
    inc,
    B,
    B.sq.filter(
      (q) =>
        !q.down &&
        !q.tmv &&
        !q.wd &&
        !q.lv &&
        !q.rtfLock &&
        // 剛撤出來還沒緩過來的小組不馬上再派
        (tacIn(q) || q.hp > 0.6) &&
        (q.task === 'idle' || q.task === 'hold' || q.task === 'emsby') &&
        !q.prev &&
        (q.ty === 'ladder' || q.ty === 'robot' || q.ty === 'boat' || q.air > (tacIn(q) ? 0.45 : 0.6)) &&
        (!M.only || M.only(q)),
    ),
  );
  const take = (q) => {
    const i = free.indexOf(q);
    if (i >= 0) free.splice(i, 1);
  };
  // 已知遇水反應的化學品所在：AI 不射水（改由化災 AI 乾砂覆蓋）
  const wrX = B.chemK && B.chem && tacCP(B.chem).wr;
  const burning = (B.rfCells ? B.cells.concat(B.rfCells) : B.cells)
    .filter(
      (x) =>
        (x.h > 0.05 || (B.ext && B.ext.h > 0 && B.ext.f === x.f && B.ext.c === x.c)) &&
        !(wrX && (x.cz || 0) > 0.12 && !x.cover && !x.neu),
    )
    .sort((a, b) => (a.ty === 'stair' ? 1 : 0) - (b.ty === 'stair' ? 1 : 0) || a.f - b.f || b.h - a.h);
  return { inc, B, M, free, take, burning, spare: 0, entryOK: false };
}

// 分成可個別啟用的模組。AI 指揮時全部啟用；玩家指揮時只啟用已指派職務對應的模組
// M：{safety, water, search, ems, attack, ladder, stn}
function tacAI(inc, B, dt, M) {
  if (B.handed || B.done || (inc && (inc.handed || inc.wrap > 0))) return;
  B.aiT -= dt;
  if (B.aiT > 0) return;
  B.aiT = 1.5;
  // 玩家自己指揮時也要退回，否則建議與 SOP 都找不到事做，案件停住
  for (const x of B.cells) if (x.hid > 0 && x.rub) tacRubbleBack(B, x);
  if (M.attack) tacAiWorn(inc, B);
  const A = tacAiCtx(inc, B, M),
    { free, take } = A;
  // 救護組：不參與一般消防 AI 分派，由救護 AI 處理（醫療處置、安全區搬運）
  if (!B.psych && tacEmsKind(inc.k)) {
    const ef = free.filter((q) => q.ty === 'ems');
    for (const q of ef) take(q);
    if (M.ems) tacEmsAI(inc, B, ef);
  }
  if (M.stn) tacAiStations(A);
  else if (B.sop) {
    // 玩家指揮、SOP 代管後勤時也要叫：沒有幫浦車滅不了火，沒有充填區就沒有人能再進去
    tacAiArsonPump(inc, B);
    tacAiAirTruck(inc, B);
  }
  if (M.ems) tacAiMedical(A);
  tacAiRequests(A);
  tacAiHighrise(A);
  if (M.safety) tacAiEvac(A);
  if ((M.rit || M.safety) && M.search) tacAiRitFree(A);
  if (M.rit && !M.safety) tacAiSopRit(A);
  if (M.safety) tacAiSafety(A);
  A.spare = tacCapAll(inc, B) - B.sq.filter((q) => q.line).length;
  if (M.water) tacAiWater(A);
  if (M.attack && B.wild) tacWildAI(inc, B, free, take, A.spare);
  if (M.attack) tacAiOil(A);
  if (M.attack && B.chem) tacAiChem(A);
  tacScAI(inc, B, free, take, M);
  if (M.stn) tacSysAI(inc, B);
  if (M.water) tacRelayAI(inc, B, free, take);
  if (M.attack || M.safety) tacBvAI(inc, B, free, take);
  if (M.attack) {
    tacAiGas(A);
    tacAiForce(A);
  }
  // 進入建物前先編成 RIT（2 進 2 出）；人手不足時最多等 24 秒（現場 4 分鐘），已知有受困者時立即進入。露天的火不用等
  A.entryOK =
    !!B.out ||
    B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo') ||
    S.t - B.t0 > 24 ||
    B.cells.some((x) => x.vic > 0 && (x.rep || x.rub || x.srch >= 1)) ||
    !M.safety;
  if (M.attack) tacAiStairDoor(A);
  for (const q of free.slice()) tacAiSquad(A, q);
  if (M.search) tacAiCallFirst(A);
  if (M.attack && M.search) tacAiBackToFire(A);
}

/** 還沒有任務的小組：由急到緩找事做，找到第一件就停 @param {any} A @param {any} q */
function tacAiSquad(A, q) {
  const { M, B } = A;
  // 化學品還在漏：化災組留著體力止漏，不去翻殘火
  const plugFirst = (q.ty === 'hazmat' || q.epa) && B.leak && B.leak.on && !B.leak.np && tacCbOn(B);
  if (
    M.attack &&
    ((!plugFirst && tacAiOverhaul(A, q)) ||
      (M.search && tacAiRescueFirst(A, q)) ||
      tacAiVolTrans(A, q) ||
      tacAiAbove(A, q) ||
      tacAiAttack(A, q) ||
      tacAiHydro(A, q) ||
      tacAiDoorCtrl(A, q) ||
      tacAiVent(A, q))
  )
    return;
  if (tacAiSearch(A, q) || tacAiLadder(A, q)) return;
  if (!M.attack || tacAiReel(A, q)) return;
  // 室內沒事做：退回屋外待命（AI 指揮）
  if (tacIn(q) && q.task === 'idle') tacOrder(A.inc, q, 'exit', -1, 0, 1);
}
