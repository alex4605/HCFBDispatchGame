// 案件與報案內容的合理時段：什麼時候會有這類案件、報案人這句話此刻說不說得通
// 案類只在一天之內挪動時段：權重以全天平均為 1 換算，一天的案件總數與各案類比例都不變
'use strict';

/**
 * 案類的常見時段：[時段外剩多少, 起, 迄]（結束超過 24 表示跨到隔天）；沒列的全天一樣
 * @type {Record<string, [number, number, number]>}
 */
const KIND_HOUR = {
  // 上班、上課、門診、公務
  clinic: [0, 8, 21.5],
  gynclinic: [0, 8, 21.5],
  clinicana: [0, 8, 21.5],
  schoolfood: [0, 11.5, 17],
  dialysis: [0, 7, 22],
  schoollab: [0, 8, 17],
  campus: [0.1, 7, 21],
  poolgas: [0, 7, 21.5],
  insp_fw: [0, 8, 22],
  insp_eq: [0, 8, 21],
  insp_ws: [0, 8, 18],
  // 工地與工廠
  height: [0, 7, 18.5],
  fall: [0.05, 7, 19],
  scaffold: [0.05, 7, 19],
  crane: [0.05, 7, 19],
  sewer: [0.1, 7, 19],
  confined: [0.1, 7, 19],
  electro: [0.1, 7, 20],
  majorind: [0.15, 7, 20],
  machine: [0.3, 7, 22],
  // 戶外活動
  heat: [0, 9.5, 18],
  farmroll: [0, 5.5, 18.5],
  // 路跑多半清晨開跑
  roadrace: [0, 5.5, 11],
  gyminj: [0, 6.5, 23],
  busfall: [0, 6, 23],
  daycare: [0, 8, 18.5],
  mealvol: [0, 10.5, 18],
  mahjong: [0.1, 13, 26],
  ductfire: [0.05, 10, 23.5],
  cramfire: [0, 13, 22],
  arcadefire: [0.6, 20, 29],
  cinemafire: [0, 10.5, 25],
  concert: [0, 17, 23.5],
  paraglide: [0, 9, 17.5],
  playstuck: [0, 8, 20.5],
  mobscoot: [0, 6, 20],
  fencespike: [0.1, 9, 24],
  wellfall: [0.02, 6, 19],
  // 天亮後釣客、晨運的人才會發現
  shoremoto: [0.25, 5, 20],
  shorebody: [0.15, 5, 19],
  beautyinj: [0, 10.5, 21],
  coldsnap: [0.3, 4.5, 9.5],
  garagefire: [0.08, 8, 21],
  banquet: [0, 11.5, 22],
  kidswallow: [0.03, 7.5, 22],
  moving: [0, 8, 19],
  fingercut: [0.02, 8, 19],
  fishbone: [0.05, 11, 22],
  busfire: [0.05, 6, 23],
  spokefoot: [0, 7, 20],
  dental: [0, 9, 21],
  pilgrim: [0.05, 5.5, 22],
  chiroinj: [0, 9.5, 21],
  blooddon: [0, 9, 18],
  examsick: [0, 8, 17],
  hairdye: [0, 10, 21],
  shutter: [0.1, 6.5, 23],
  hotspring: [0, 9, 24],
  firewalk: [0, 9, 23],
  jelly: [0, 8, 18],
  farmspray: [0, 5.5, 18],
  sport: [0, 6.5, 22.5],
  bee: [0, 6, 19],
  kayak: [0, 7, 18.5],
  diveacc: [0, 7, 18.5],
  bikefall: [0.15, 6, 22],
  dogbite: [0.2, 5, 22],
  kidcar: [0.05, 8, 21],
  tentfire: [0.3, 17, 31],
  // 家裡：煮飯、洗澡
  cook: [0.25, 6, 21.5],
  cookodor: [0.25, 6, 22],
  bathfall: [0.4, 6, 24],
  choke: [0.1, 6.5, 22],
  foodpois: [0.1, 11, 24],
  wildfood: [0.1, 11, 24],
  alcgel: [0, 11, 25],
  joss: [0.05, 8, 22],
  fireworks: [0.1, 16, 25],
  // 垃圾車沿線收運的時間
  garbtruck: [0.05, 13, 23],
  // 營業時間與人潮
  deptfire: [0.05, 10.5, 22],
  ktvfire: [0, 13, 29],
  escalator: [0, 7, 23],
  parktower: [0.1, 7, 23.5],
  nightmkt: [0, 17.5, 25],
  crowd: [0, 18, 25],
  // 喝酒、衝突：入夜後多
  drunk: [0.25, 18, 29],
  drunkdown: [0.3, 18, 30],
  brawl: [0.35, 16, 28],
  armedfight: [0.35, 16, 28],
  dv: [0.5, 17, 26],
};

/** 案類此刻的權重倍率，全天平均為 1 @param {string} k @param {number} h 時刻 */
function kindHourX(k, h) {
  const R = KIND_HOUR[k];
  if (!R) return 1;
  const [low, a, b] = R,
    n = b - a;
  return (hourIn(h, a, b) ? 1 : low) / ((n + low * (24 - n)) / 24);
}

/** 此刻的時間與天氣，給 sayFits 用 @returns {{ h: number, rain: boolean, wind: boolean }} */
function sayNow() {
  const wx = sirenWx();
  return { h: gameMinOfDay() / 60, rain: !!wx, wind: !!(wx && wx.wind) };
}

/** 這段報案此刻說得通的所有說法（含 call-variants.js 的其他版本） @param {string} a @param {string} b @returns {string[][]} */
const callWays = (a, b) => {
  const now = sayNow();
  return [[a, b], ...(CALL_VARIANTS[a] || [])].filter((l) => sayFits(SAY_CALL, l, now));
};

/** 此刻說得通的報案內容；全部都說不通時照原樣 @template T @param {T[]} L @returns {T[]} */
const callPool = (L) => {
  const ok = L.filter(
    (/** @type {any} */ x) => (Array.isArray(x) ? callWays(x[0], x[1] || '') : callWays(String(x), '')).length,
  );
  return ok.length ? ok : L;
};

/** 此刻說得通的主訴 @template {{ a?: string, b?: string }} T @param {T[]} L @returns {T[]} */
const medFit = (L) => {
  const ok = L.filter((M) => callWays(M.a || '', M.b || '').length);
  return ok.length ? ok : L;
};

/** 換個說法：病情不變，只換這通電話怎麼講；用案件編號雜湊決定，不用模擬亂數 @param {string} a @param {string} b @param {number} id @returns {string[]} */
function callSay(a, b, id) {
  const L = callWays(a, b);
  return L.length ? L[talkHash('call' + id + a) % L.length] : [a, b];
}

/** 此刻說得通的閒聊 @param {string[][]} L @returns {string[][]} */
const talkPool = (L) => {
  const now = sayNow();
  return L.filter((l) => sayFits(SAY_TALK, l, now));
};
