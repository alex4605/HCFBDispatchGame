// 訓練中心保養廠（楠林消防學校旁，與訓練中心同一廳舍辦公）
// 局本部災害搶救科照舊負責規劃、採購與改裝設計；實際的維修、保養、大修與改裝施工都送到保養廠做。
// 保養廠同時只能施工 DEPOT_BAYS 輛，其餘依送廠先後排隊，排隊中的車報停計時不動（只讀寫車輛欄位 u.dq，不用亂數）
'use strict';
const DEPOT_BAYS = 3;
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
    if (depotNeeds(u)) {
      if (u.dq === undefined) u.dq = S.t;
      list.push(u);
    } else if (u.dq !== undefined) delete u.dq;
  }
  list.sort((a, b) => a.dq - b.dq || a.id - b.id);
  DEPOT_ON = new Set(list.slice(0, DEPOT_BAYS).map((u) => u.id));
  DEPOT_Q = list.slice(DEPOT_BAYS).map((u) => u.id);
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
  return { on, q, bays: DEPOT_BAYS };
}
/** 改裝完成後送保養廠施工（待命中的車才送；出勤中的車回隊後由玩家再按） */
function depotRefit(u) {
  if (!u || u.st !== 'idle') return false;
  u.st = 'oos';
  u.oosT = DEPOT_REFIT_S;
  u.oosReason = '改裝施工';
  return true;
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
