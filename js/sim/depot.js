// 訓練中心保養廠（楠林消防學校旁，與訓練中心同一廳舍辦公）
// 車輛改裝、維修、保養、大修、汰換與報廢都由保養廠辦理；局本部災害搶救科只管增購車輛與人員裝備。
// 頁面在 js/ui/depot-page.js，保養股長的逐車建議在 js/sim/depot-advice.js。
// 保養廠同時能施工的車數看擴建等級（3／5／7／10 個車位），其餘依送廠先後排隊，排隊中的車報停計時不動
// （只讀寫車輛欄位 u.dq 與 S.depotLv、S.depotBuild，不用亂數）
'use strict';
/** 擴建等級：車位數、工程費（萬）、工期（天）、每日維護（萬） */
const DEPOT_TIERS = [
  { bays: 3, cost: 0, days: 0, upkeep: 0, n: '原有廠房' },
  { bays: 5, cost: 450, days: 1, upkeep: 6, n: '加蓋兩個車位與舉升機' },
  { bays: 7, cost: 800, days: 2, upkeep: 12, n: '擴建第二棟廠房' },
  { bays: 10, cost: 1300, days: 2, upkeep: 20, n: '增設烤漆房與夜間班' },
];
/** 目前車位數 */
function depotBays() {
  return DEPOT_TIERS[Math.min(DEPOT_TIERS.length - 1, (S && S.depotLv) || 0)].bays;
}
/** 擴建工程的每日維護費（economy.js 併入廳舍維護） */
function depotUpkeep() {
  return DEPOT_TIERS[Math.min(DEPOT_TIERS.length - 1, (S && S.depotLv) || 0)].upkeep;
}
/** 發包下一級擴建：扣工程費，工期滿後跨日完工（施工期間車位數不變）；回傳錯誤訊息或空字串 */
function depotExpand() {
  const lv = S.depotLv || 0,
    T = DEPOT_TIERS[lv + 1];
  if (!T) return '保養廠已擴建到最大規模';
  if (S.depotBuild) return '擴建工程施工中';
  if (S.money < T.cost) return '經費不足（需 ' + fmtMoney(T.cost) + '）';
  S.money -= T.cost;
  acctLog('depot', -T.cost);
  S.depotBuild = { lv: lv + 1, done: S.day + T.days };
  return '';
}
/** 跨日：擴建工程完工 */
function depotDaily() {
  const B = S.depotBuild;
  if (!B || S.day < B.done) return;
  S.depotLv = B.lv;
  delete S.depotBuild;
  msg = '🔧 訓練中心保養廠擴建完工：車位增為 ' + depotBays() + ' 個';
}
/** 要進保養廠的報停原因（常訓報停、清消、報廢等留在分隊或不需維修） */
const DEPOT_WHY = {
  故障送修: 1,
  事故大修: 1,
  大修延役: 1,
  新車交車整備: 1,
  例行保養: 1,
  改裝施工: 1,
};
/** 改裝施工天數換算：每次改裝的報停秒數（遊戲秒） */
const DEPOT_REFIT_S = 60;
/** @type {Set<number>} 這一步在保養廠車位施工中的車 */
let DEPOT_ON = new Set();
/** @type {number[]} 排隊等車位的車（依送廠先後） */
let DEPOT_Q = [];

/** 這輛車是不是在保養廠（施工中或排隊） */
function depotNeeds(u) {
  return !!u && u.st === 'oos' && !u.gone && !!DEPOT_WHY[u.oosReason];
}
/** 每步一次（stepUnit 之前）：依送廠時間分配車位 */
function depotTick() {
  const list = [];
  for (const u of S.units) {
    // 出勤中採購的改裝：回到待命就送廠
    if (u.refitCfg && u.st === 'idle' && !u.gone && depotRoom() > 0 && depotCanSpare(u)) {
      vehApplyToUnit(u, u.refitCfg);
      delete u.refitCfg;
      depotRefit(u);
    }
    if (depotNeeds(u)) {
      if (u.dq === undefined) u.dq = S.t;
      list.push(u);
    } else if (u.dq !== undefined) delete u.dq;
  }
  list.sort((a, b) => (a.dq || 0) - (b.dq || 0) || a.id - b.id);
  const n = depotBays();
  DEPOT_ON = new Set(list.slice(0, n).map((u) => u.id));
  DEPOT_Q = list.slice(n).map((u) => u.id);
}
/** 排隊等車位中（報停計時暫停） */
function depotWaiting(u) {
  return depotNeeds(u) && !DEPOT_ON.has(u.id);
}
/** 施工中的車（依車位順序）與排隊的車 */
function depotState() {
  const byId = new Map(S.units.map((u) => [u.id, u]));
  const on = [...DEPOT_ON].map((id) => byId.get(id)).filter((u) => u && depotNeeds(u));
  const q = DEPOT_Q.map((id) => byId.get(id)).filter((u) => u && depotNeeds(u));
  return { on, q, bays: depotBays() };
}
/** 改裝完成後送保養廠施工（待命中的車才送；出勤中的車回隊後由玩家再按） */
function depotRefit(u) {
  if (!u || u.st !== 'idle') return false;
  u.st = 'oos';
  u.oosT = DEPOT_REFIT_S;
  u.oosReason = '改裝施工';
  return true;
}
/** 改裝採購：待命中的車馬上換裝並送保養廠；出勤或報停中、廠內已滿或送走會讓轄區缺車的，先記下待裝設定，由 depotTick 分批送廠（回傳是否已送廠） */
function depotRefitCfg(u, cfg) {
  if (u.st === 'idle' && depotRoom() > 0 && depotCanSpare(u)) {
    delete u.refitCfg;
    vehApplyToUnit(u, cfg);
    return depotRefit(u);
  }
  u.refitCfg = vehCloneCfg(cfg);
  return false;
}
/** 狀態文字：施工中／排第幾 */
function depotTxt(u) {
  if (!depotNeeds(u)) return '';
  if (DEPOT_ON.has(u.id)) return '保養廠施工中：' + u.oosReason;
  const i = DEPOT_Q.indexOf(u.id);
  return '保養廠排隊' + (i >= 0 ? '第 ' + (i + 1) + ' 位' : '') + '：' + u.oosReason;
}
/** 施工進度 0～1（依報停原因估總工時） */
function depotProg(u) {
  const T =
    u.oosReason === '大修延役'
      ? 240
      : u.oosReason === '事故大修'
        ? 300
        : u.oosReason === '改裝施工'
          ? DEPOT_REFIT_S
          : 120;
  return 1 - Math.max(0, u.oosT) / Math.max(u.oosT, T);
}
