// 戰術現場的共用狀態、座標與常數：模擬、戰術、畫面都會用到，所以放在底層（戰術規則仍在 js/tac/）
'use strict';

// 玩家戰術畫面的介面狀態
/** @type {TacticalUIState} */
const TAC = { open: false, id: null, sq: null, ord: null, hits: [], spd: 0.3, autoPause: true, ms: [] };

// 時間尺度：場內動作（移動、氣瓶、火勢）約以 1:10 模擬（1 秒＝現實 10 秒）。
// spd 為戰術畫面開著時的時間倍率：0.2／0.3／0.5／1 分別等於現實時間的 1:2／1:3／1:5／1:10，預設 1:3
const TAC_RT = 10,
  TAC_SPDS = [0.2, 0.3, 0.5, 1];

function tacRS(s) {
  const r0 = s * TAC_RT,
    r = r0 < 10 ? Math.max(1, Math.round(r0)) : Math.round(r0 / 5) * 5;
  return r < 60
    ? r + ' 秒'
    : r % 60 === 0
      ? r / 60 + ' 分鐘'
      : r < 600
        ? Math.round(r / 6) / 10 + ' 分鐘'
        : Math.round(r / 60) + ' 分鐘';
}

// 戰術畫面開著時，其他案件的時限暫停
/** @param {Incident} inc */
const tacFrozen = (inc) => TAC.open && inc.id !== TAC.id;

/** @param {TacticalState} B @param {number} f @param {number} c @returns {Cell} */
const tacCel = (B, f, c) => (f === B.F && B.rfCells ? B.rfCells[c] : B.cells[f * B.W + c]);

// 門的開關：關上的門延燒與煙的流動都大幅降低（人員通過時會打開）
/** @param {TacticalState} B @param {number} f @param {number} a @param {number} b */
const tacDK = (B, f, a, b) => f * B.W * B.W + Math.min(a, b) * B.W + Math.max(a, b);

// 非火災戰術情境（初始無火且尚未起火）：隱藏純火場標記與參數，一旦起火自動恢復火場顯示
/** @param {TacticalState} B */
const tacNoFire = (B) =>
  !!(
    B &&
    B.T &&
    B.T.nofire &&
    !(B.peak > 0) &&
    !B.cells.some((x) => x.h > 0.02) &&
    !(B.ext && B.ext.h > 0) &&
    !(B.rf && B.rf.h > 0)
  );

// 是否需要呼吸器／氣瓶管控（火災、非油品化災、缺氧／毒氣／瓦斯／密閉空間）
/** @param {TacticalState} B */
const tacNeedSCBA = (B) =>
  !tacNoFire(B) || !!(B.chem && !B.chem.fuel) || !!(B.sc && /^(pit|lab|pool|gas|co|chem)$/.test(B.sc.k));

// 用水量較大的任務：占用兩條水線的流量
/** @type {Record<string, number>} */
const TAC_WET_HEAVY = { sky: 1 };

/** 從徵兆到出事至少留給玩家的時間（真實秒） */
const TAC_LEAD = 6;

const tacIn = (q) => q.f >= 0;

const TAC_SIDES = ['n', 'e', 's', 'w'];

const TAC_SDV = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };

const tacDirOf = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'e' : 'w') : dy >= 0 ? 's' : 'n');

// ===== 戰術畫面請求增援 =====
const TAC_REQ = [
  ['pump', '幫浦車', ['11', '機']],
  ['pumpS', '小型幫浦車', ['16']],
  ['ladder', '雲梯車', ['21', '31']],
  ['resc', '救助車', ['71', '搜']],
  ['vent', '排煙車', ['75']],
  ['hazmat', '化災車', ['51', '機']],
  ['foam', '泡沫車', ['機', '57']],
  ['boat', '救生艇', ['艇']],
  ['amb', '救護車', ['91', '95']],
  ['cmd', '指揮車', ['41']],
  ['mcv', '行動指揮車', ['指']],
  ['tank', '水庫車', ['61']],
];

// 化學品：lv 需要的防護等級（1 C、2 B、3 A）；fl 可燃（偵測器量得到 LEL）；h2s 為硫化氫
/** 化學品：n 名稱、lv 危害等級、fl 可燃、h2s、tox 毒性倍率、lelk 等欄位依品項而定 @type {{n:string,lv:number,[k:string]:any}[]} */
const TAC_CHEM = [
  { n: '氨氣', lv: 3 },
  { n: '氯氣', lv: 3 },
  { n: '鹽酸', lv: 2 },
  { n: '甲苯', lv: 2, fl: 1 },
  { n: '硫化氫', lv: 3, h2s: 1 },
  { n: '丙酮', lv: 2, fl: 1 },
];

// 在場的車（不經分區過濾）
const tacSecRaw = (inc) => (S.ix && S.ix.m.get(inc.id)) || [];

/** 有海巡配合的現場：船舶火警或岸邊建築火警的共用狀態（sea 海面在哪一側、quay 陸地側、wt 水載、cg 巡防艇） @param {any} B */
const tacSea = (B) => B.ship || B.shore;

/** 還有看得到的火 @param {any} B */
const tacShipLit = (B) => B.cells.some((x) => x.h >= 0.04);

/** 默契門檻：hi 以上會自己注意船上有沒有人、火往哪一段燒；lo 以下到了就停在原地，要人指定 */
const SEA_TRUST = { hi: 55, lo: 40 };

const SHIP_CG_M = {
  hold: { n: '不射水', d: '只在外海側警戒，準備撈人' },
  cool: { n: '冷卻船殼', d: '水打在船殼外面，減慢鋼板導熱，大多流回海裡' },
  fire: { n: '對火射水', d: '壓外海側的火很快，但煙熱會往碼頭推，水都留在船上' },
};

/** 岸邊建築沒有船殼：冷卻的是外牆與兩側鄰棟 */
const SHORE_CG_M = {
  hold: SHIP_CG_M.hold,
  cool: { n: '冷卻外牆', d: '水打在靠海的外牆與兩側鄰棟，擋住輻射熱' },
  fire: { n: '對火射水', d: '從靠海的窗口打進去，火退得快，但煙熱會往入口這邊推' },
};
