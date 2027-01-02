// 戰術小組屋外作業執行（tacSquadOutTask；射水在 tac-squad-out-water.js、雲梯在 tac-squad-out-ladder.js、室內作業見 tac-squad-in.js）
'use strict';
/** 屋外休整：恢復體力、換氣瓶；回傳 true 表示還在換瓶，這一幀不做別的 */
function tacOutRest(inc, B, q, dt) {
  if (q.hp < 1) q.hp = Math.min(1, q.hp + dt * 0.03);
  const rehabU = B.st.rehab && B.st.rehab.u != null ? findUnit(B.st.rehab.u) : null;
  const logSup = (B.volLog || 0) > 0 ? 1.3 : 1;
  const rhHist = tacHistRehabMult(inc, B);
  const rehabMul = (rehabU && rehabU.vstats ? rehabU.vstats.rehabBonus || 1 : 1) * logSup * rhHist;
  tacRecover(inc, q, dt, B.st.rehab ? TAC_REC.rehab / rehabMul : TAC_REC.self / logSup);
  if ((q.refill || q.air < TAC_SWAP) && q.ty !== 'robot' && q.ty !== 'ladder') {
    // 換瓶約 1 分鐘：先拿充填區灌好的，再用幫浦車備用瓶（一車一組 3 支）；都沒有就等空壓機把空瓶灌好，或等救助器材車到場
    if (q.refill === 'none') q.refill = null;
    if (!q.refill) tacRefillPick(inc, B, q);
    const ac = tacAirComp(inc);
    if (q.refill !== 'none') q.air = Math.min(1, q.air + dt / (q.refill === 'air' ? ac.airTime : 7));
    if (q.refill === 'air' && ac.fatBonus > 0) q.fat = Math.max(0, q.fat - dt * ac.fatBonus * 0.12);
    if (q.air >= 1) q.refill = null;
    return true;
  }
  return false;
}
/** 休息前有任務：休息夠了就回去接著做；回傳 true 表示這一幀用在這裡 */
function tacOutResume(inc, B, q) {
  if (q.prev && tacRested(q) && tacStale(B, q.prev)) {
    q.prev = null;
    q.low = 0;
    q.task = 'idle';
    return true;
  }
  if (q.prev && tacRested(q)) {
    q.low = 0;
    const p = q.prev;
    q.prev = null;
    tacResume(inc, B, q, p, '');
    return true;
  }
  return !!q.prev;
}
/** 正壓排煙：在入口架好送風機 */
function tacOutPpv(inc, B, q) {
  if (!B.ppv) {
    B.ppv = 1;
    B.ppvSide = q.side;
    radio(inc, q.cs, '正壓排煙：送風機於' + TAC_SDN[q.side] + '側入口就位，開始送風。');
    const hot = B.cells.filter((x) => x.ty !== 'stair' && x.h > 0.45).sort((a, b) => b.h - a.h)[0];
    if (hot) tacEarlyVent(inc, B, hot);
  }
}
/** 目標是裡面的門、人卻還在屋外，表示目前沒有路走得進去：回報後待命 @returns {boolean} 已回報 */
function tacOutNoWay(inc, B, q) {
  if (q.dside) return false;
  q.task = 'idle';
  radio(inc, q.cs, '目前沒有路可以走到' + tacNm(B, Math.max(0, q.tf), q.tc) + '，在外面待命。');
  return true;
}
/** 破壞進入：預先破開這一側入口的鐵捲門、鐵門或圍籬閘門 */
function tacOutForce(inc, B, q, dt) {
  if (tacOutNoWay(inc, B, q)) return;
  const e = B.ents.find((x) => x.side === q.dside);
  if (!e || e.free || !e.lock) {
    q.task = 'idle';
    radio(
      inc,
      q.cs,
      e && e.free
        ? TAC_SDN[q.dside] + '側為開放式露天邊界，可直接步入。'
        : TAC_SDN[q.dside] + '側' + tacEntNm(e) + '未上鎖，可直接進入。',
    );
    return;
  }
  if (
    tacTeamWk(inc, B, q, 'force', 'ent:' + e.side, dt, (q.ty === 'resc' ? 4 : 9) / (q.vcfg ? q.vcfg.sawMult : 1), dt)
  ) {
    e.lock = 0;
    if (e.gate) e.open = 1;
    q.task = 'idle';
    radio(
      inc,
      q.cs,
      TAC_SDN[e.side] + '側' + (tacEntNm(e) + (e.gate ? '剪鎖破開完成，可以進入。' : '破壞完成，可以進入。')),
    );
  }
}
/** 門控進入：入口上鎖先破壞，之後守在入口控制開度，入口不會變成進氣路徑 */
function tacOutDctrl(inc, B, q, dt) {
  if (tacOutNoWay(inc, B, q)) return;
  const e = B.ents.find((x) => x.side === q.dside);
  if (!e || e.free || e.gate) {
    q.task = 'idle';
    radio(inc, q.cs, TAC_SDN[q.dside] + '側為露天場區邊界，無需室內門控。');
    return;
  }
  if (e && e.lock) {
    q.frN = (q.ty === 'resc' ? 4 : 9) / (q.vcfg ? q.vcfg.sawMult : 1);
    const ok = tacTeamWk(inc, B, q, 'force', 'ent:' + e.side, dt, q.frN, dt, { keep: true });
    q.frc = q.wk;
    if (ok) {
      e.lock = 0;
      radio(inc, q.cs, TAC_SDN[e.side] + '側' + tacEntNm(e) + '破壞完成，門控中，控制進氣。');
    }
  }
}
/** 送水口加壓：接好之後各樓層出水口才能接線 */
function tacOutStand(inc, B, q, dt) {
  if (!B.sp.on) {
    q.wk += dt;
    if (q.wk >= 8) {
      q.wk = 0;
      B.sp.on = 1;
      B.sp.u = q.u;
      radio(inc, q.cs, '已接妥' + TAC_SDN[B.sp.side] + '側送水口，連結送水管加壓完成，各樓層出水口可接線。');
    }
  }
}
/** 屋外任務對照表：任務代號 → 每幀要做的事 @type {Record<string, (inc: any, B: any, q: any, dt: number, eff: number) => void>} */
const TAC_OUT_WORK = {
  push: tacIllWork,
  ask: tacAskWork,
  emsby: (inc, B, q, dt) => tacEmsReadyWork(inc, q, dt),
  ppv: tacOutPpv,
  force: tacOutForce,
  dctrl: tacOutDctrl,
  sky: tacOutSky,
  trans: tacOutTrans,
  stand: tacOutStand,
};
/** 屋外的雲梯車能做的事 */
const TAC_OUT_LADDER = { ladder: 1, master: 1, vent: 1, roof: 1, roofres: 1, vvent: 1 };
// 屋外小組作業：休整換瓶、正壓排煙、入口破門／門控、砲塔、過渡射水、送水口、架梯／VEIS／氣墊與雲梯任務
function tacSquadOutTask(inc, B, q, k, dt, eff) {
  if (tacOutRest(inc, B, q, dt)) return;
  if (k === 'reel') {
    tacReelWork(inc, B, q, dt);
    return;
  }
  if (tacOutResume(inc, B, q)) return;
  // 人已經在建物外才接到撤出（例如正要進門時該區變成熱區）：不會再經過大門，直接轉為待命，否則會一直掛在「撤出中」、擋住收尾
  if (k === 'exit') {
    q.task = 'idle';
    return;
  }
  if (q.air >= TAC_SWAP) q.low = 0;
  const work = TAC_OUT_WORK[k];
  if (work) {
    work(inc, B, q, dt, eff);
    return;
  }
  if (tacLadStep(inc, B, q, dt)) return;
  if (k === 'veis') {
    tacVeisStep(inc, B, q, dt);
    return;
  }
  if (tacScOutTask(inc, B, q, k, dt)) return;
  if (q.ty === 'ladder' && TAC_OUT_LADDER[k]) tacOutLadder(inc, B, q, k, dt, eff);
}
