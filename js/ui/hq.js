// 局本部各局處選單（點擊地圖上局本部或頂部「局本部」按鈕於右欄開啟）
// 接續檔：hq-gear.js（各裝備線的定義、加成計算與購買）、hq-gear-shop.js（局本部裝備與車輛採購的畫面）
'use strict';
const HQ_ID = -9;
let hqTab = 'cc';
/** @type {number | null} */
/** @type {number | null} */
let hqLastBuy = null;
// 管理畫面暫停：秘書室（捐贈）、購車分頁與改裝車庫開著時，預設停止遊戲時間；玩家可切換為「時間持續」並記住設定
let mgmtRun = false;
try {
  mgmtRun = localStorage.getItem('hcfb.mgmtRun') === '1';
} catch {}
const MGMT_TABS = ['sec', 'acct', 'ems', 'rescue'];
// 局本部管理分頁是否真的在畫面上：手機切到地圖／案件分頁、或戰術畫面蓋住時，選取雖仍是局本部但已看不到，不再暫停
function mgmtHqVisible() {
  if (sel !== HQ_ID || !MGMT_TABS.includes(hqTab)) return false;
  if (TAC.open) return false;
  if (isMob() && mobTab !== 'hq' && mobTab !== 'detail') return false;
  return true;
}
function mgmtOpen() {
  return garageOn || emsTreeOn || mgmtHqVisible();
}
function mgmtHeld() {
  return TITLE.on || (!mgmtRun && mgmtOpen());
}
function mgmtToggle() {
  mgmtRun = !mgmtRun;
  try {
    localStorage.setItem('hcfb.mgmtRun', mgmtRun ? '1' : '0');
  } catch {}
}
function mgmtRunBtn() {
  return (
    '<button class="mgmtrun' +
    (mgmtRun ? ' on' : '') +
    '" data-mgmtrun="1" title="' +
    (mgmtRun
      ? '目前管理畫面開著時遊戲時間照常流逝；點擊改為自動暫停'
      : '目前開啟捐贈／購車／改裝畫面時遊戲自動暫停；點擊改為時間持續進行') +
    '">' +
    (mgmtRun ? '▶ 時間持續進行' : '⏸ 管理時自動暫停') +
    '</button>'
  );
}

const HQ_TABS = [
  ['cc', '救災救護指揮中心', '指揮中心'],
  ['sec', '秘書室（捐贈待辦・局長信箱與日報・施政目標與發言人）', '秘書室'],
  ['acct', '會計人事（公務預算・收支帳務・保險理賠・員額・勤休・士氣・心理支持）', '會計人事'],
  ['rescue', '災害搶救科（車輛採購與改裝・全市人員裝備整備）', '災害搶救'],
  ['ems', '緊急救護科（EMOC・預立醫囑・救護評鑑）', '緊急救護'],
  ['mgmt', '災害管理科（成立新分隊・後勤整備・外部默契）', '災害管理'],
  ['prev', '火災預防科（危險物品管理・火災調查・預防宣導）', '火災預防'],
  ['civil', '民力運用科（雙板塊義消治理・專責分科訓練・危機裁量）', '民力運用'],
  ['insp', '督察室（勤務戰情考評・職安事故調查與撫卹・系統異常診斷）', '督察室'],
];

// 各分隊可採購之「救護車輛」與「救災車輛」清單（取代原 SHOP_REG / SHOP_USAR / SHOP_AP）
const HQ_EMS_REG = [['救護車輛', ['91']]];
const HQ_EMS_USAR = [['特搜醫療', ['99']]];
const HQ_EMS_AP = [['救護車輛', ['95', '91']]];

const HQ_RESC_REG = [
  ['滅火', ['11', '16', '57', '61', '21', '31']],
  ['救助', ['71', '43', '艇', '履']],
  ['指揮與特種', ['41', '75', '51', '機', '警']],
];
const HQ_RESC_USAR = [
  ['滅火', ['11', '16']],
  ['救助', ['搜', '71', '43', '履']],
  ['指揮與特種', ['41', '75']],
];
const HQ_RESC_AP = [
  ['滅火', ['機']],
  ['救助', ['71']],
];

const shopOK = (i) => !!SPOT[i];
function hqVehGroups(i, kind) {
  const n = stnKind(i);
  if (kind === 'ems') return n === 'air' ? HQ_EMS_AP : n === 'usar' ? HQ_EMS_USAR : HQ_EMS_REG;
  return n === 'air' ? HQ_RESC_AP : n === 'usar' ? HQ_RESC_USAR : HQ_RESC_REG;
}
function shopList(i) {
  return hqVehGroups(i, 'rescue').concat(hqVehGroups(i, 'ems'));
}
