// 戰術小組：室內作業總表，依任務代號交給各檔案的處理函式
'use strict';

/** 到定點：背著人就繼續往外，否則待命 */
function tacInMove(_inc, _B, q) {
  if (q.carry) tacInGoOut(q, 'carry');
  else q.task = 'idle';
}

/** 前進指揮所就位 */
function tacInFwdGo(inc, B, q) {
  q.task = 'station';
  q.stn = 'fwd';
  radio(inc, q.cs, tacFlr(B, q.f) + '前進指揮所設置完成，備用氣瓶 ' + B.fwd.stock * 3 + ' 支。');
  tacEvt(inc, B, 'milestone', '前進指揮所就位（' + tacFlr(B, q.f) + '）');
}

/** 前進指揮所：換瓶（先用帶上來的備用瓶，再用充填區灌好送上來的）、休息 */
function tacInFwdRef(inc, B, q, cl, dt) {
  if (tacSafe(cl)) q.mk = 0;
  if (q.refill === 'none' && B.st.air) q.refill = null;
  if (!q.refill) {
    q.refill = B.fwd.stock > 0 ? 'cyl' : B.st.air && tacBankTake(B, q.n || 1) ? 'air' : 'none';
    if (q.refill === 'cyl') B.fwd.stock--;
    if (q.refill !== 'none') tacBankGive(B, q);
  }
  // 前進指揮所的備用氣瓶用完、又沒有氣瓶充填區：不能在這裡等，撤到屋外換瓶（之後回原任務）
  if (q.refill === 'none' && q.air < 1) {
    q.refill = null;
    tacInGoOut(q, 'exit');
    radio(inc, q.cs, '前進指揮所沒有備用氣瓶了，撤出到屋外換瓶。');
    return;
  }
  const acFwd = tacAirComp(inc);
  if (q.refill !== 'none') q.air = Math.min(1, q.air + dt / (q.refill === 'air' ? acFwd.fwdTime : 7));
  tacRecover(inc, q, dt, TAC_REC.fwd);
  if (q.refill === 'air' && acFwd.fatBonus > 0) q.fat = Math.max(0, q.fat - dt * acFwd.fatBonus * 0.08);
  if (q.air >= 1 && tacRested(q)) {
    q.refill = null;
    q.low = 0;
    let p = q.prev;
    q.prev = null;
    if (p && tacStale(B, p)) p = null;
    if (p) tacResume(inc, B, q, p, '於前進指揮所');
    else {
      const kv = tacKnownVic(B, q);
      if (kv) {
        q.task = 'search';
        q.tf = kv.f;
        q.tc = kv.c;
      } else q.task = 'idle';
    }
  }
}

/** 架設支撐，讓瓦礫下可以進入搜救 */
function tacInShore(inc, B, q, cl, dt) {
  const shM = (q.vcfg ? q.vcfg.shorMult || 1 : 1) * (q.ty === 'resc' ? hqGearStats().rescue.workMult : 1);
  const need = (q.usar ? 14 : 20) / (shM * (cl.clr ? TAC_EXC_RATE : 1));
  if (tacTeamWk(inc, B, q, 'shore', tacTeamKey('shore', q.f, q.c), dt, need, dt)) {
    cl.shore = 1;
    q.task = 'idle';
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '支撐架設完成，可以進入瓦礫搜救。');
    tacEvt(inc, B, 'milestone', '支撐：' + tacNm(B, q.f, q.c));
  }
}

/** 氣體偵測：到點量測約 5 秒 */
function tacInGas(inc, B, q, cl, dt) {
  if (tacTeamWk(inc, B, q, 'gas', tacTeamKey('gas', q.f, q.c), dt, 5, dt)) {
    tacGasMeas(inc, B, q, cl);
    q.task = 'idle';
  }
}

/** 搬離瓦斯桶：確認安全溫度後關閉閥門（約 4 秒）並抱出屋外安全區 */
function tacInCarryGas(inc, B, q, cl, dt) {
  if (B.gas === undefined || B.gasX || B.gasOut) {
    q.task = 'idle';
    return;
  }
  if (q.f !== B.gasF || q.c !== B.gas) {
    q.tf = B.gasF;
    q.tc = B.gas;
    return;
  }
  if (cl.h >= 0.25 || (cl.gh || 0) >= 0.3 || (cl.h >= 0.12 && !cl.wet)) {
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '溫度過高（約 ' + tacTmp(B, cl) + '°C），無法直接搬離瓦斯桶，請先射水降溫！');
    q.wk = 0;
    q.task = 'idle';
    return;
  }
  q.wk += dt;
  if (q.wk >= 4) {
    q.wk = 0;
    B.gasOut = 1;
    q.carryGas = 1;
    q.tf = -1;
    q.tc = 0;
    radio(inc, q.cs, '已關閉瓦斯閥並抱起瓦斯桶，正搬離至屋外安全區！');
    tacSay(q, 'carrygas', B);
  }
}

/**
 * 任務代號 → 處理函式；參數一律是 (inc, B, q, cl, dt, eff, cmd, k)，用不到後面的可以不寫
 * @type {Record<string, (inc: any, B: any, q: any, cl: any, dt: number, eff: number, cmd: number, k: string) => void>}
 */
const TAC_IN_TASK = {
  attack: tacInAttack,
  overhaul: tacInOverhaul,
  guard: tacInGuard,
  confine: tacInConfine,
  hold: tacInHold,
  npv: tacInNpv,
  hydro: tacInHydro,
  vvent: tacInVvent,
  vent: tacInVent,
  roof: tacInRoof,
  dctrl: tacInDctrl,
  force: tacInForce,
  search: tacInSearch,
  search2: tacInSearch,
  roofres: tacInRoofRes,
  ritgo: tacInRitGo,
  move: tacInMove,
  fwdgo: tacInFwdGo,
  fwdref: tacInFwdRef,
  shore: tacInShore,
  gas: tacInGas,
  carrygas: tacInCarryGas,
  ask: (inc, B, q, cl, dt) => tacAskWork(inc, B, q, dt),
  reel: (inc, B, q, cl, dt) => tacReelWork(inc, B, q, dt),
  ident: (inc, B, q, cl, dt) => tacIdent(inc, B, q, dt),
  plug: (inc, B, q, cl, dt) => tacPlug(inc, B, q, dt),
  dcool: (inc, B, q, cl, dt) => tacDcoolStep(inc, B, q, dt),
  beat: (inc, B, q, cl, dt, eff, cmd, k) => tacWildTask(inc, B, q, k, cl, dt, cmd),
  brk: (inc, B, q, cl, dt, eff, cmd, k) => tacWildTask(inc, B, q, k, cl, dt, cmd),
  dike: (inc, B, q, cl, dt, eff, cmd, k) => tacCbTask(inc, B, q, k, cl, dt),
  neut: (inc, B, q, cl, dt, eff, cmd, k) => tacCbTask(inc, B, q, k, cl, dt),
  snatch: (inc, B, q, cl, dt, eff, cmd, k) => tacCbTask(inc, B, q, k, cl, dt),
  care: (inc, B, q, cl, dt, eff, cmd, k) => tacRescTask(inc, B, q, k, cl, dt),
  locate: (inc, B, q, cl, dt, eff, cmd, k) => tacRescTask(inc, B, q, k, cl, dt),
};
/** 這些任務不受場景影響；其餘先問場景（車禍、坍塌、水域等）有沒有自己的做法 */
const TAC_IN_ANY = new Set(['reel', 'attack', 'move', 'fwdgo', 'fwdref', 'beat', 'brk']);

/** 室內小組推進目前的任務 */
function tacSquadInTask(inc, B, q, k, cl, dt, eff, cmd) {
  if (tacTeamLate(inc, B, q, k, cl)) return;
  if (!TAC_IN_ANY.has(k) && tacScTask(inc, B, q, k, cl, dt)) return;
  const run = TAC_IN_TASK[k];
  if (run) run(inc, B, q, cl, dt, eff, cmd, k);
}
