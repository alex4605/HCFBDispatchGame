// 畫布與全域常數：地圖尺寸、時間、字型、道路速度、經濟，以及勤務駐點與 CAFS 車名單
'use strict';
const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('cv'));
/** 事件目標元素（事件委派：讀 dataset、closest 等動態屬性，回傳 any） @param {Event} e @returns {any} */
const evEl = (e) => e.target;
/** 頁面上一定有的元素（寫在 index.html 的）；可能不存在的請自己用 getElementById 判斷 @param {string} id @returns {HTMLElement} */
const domEl = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
/** 取畫布的 2D 畫筆（瀏覽器都支援，不會是 null） @param {HTMLCanvasElement} c */
const cv2d = (c) => /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
let ctx = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d', { alpha: false }));
const ctxMain = ctx;
// N：全圖邊長（格）；CITY：市區範圍（CITY×CITY，左上角在 (OX,OY)），其外為東側旗峰美里、南側林港、北側路田阿荷等鄉間
// 地圖先以原點 (0,0) 生成基礎區域，再整體位移 (SHX,SHY)，在北側補上郊區鄉間、西側補上海面（見 world-north.js）
const N = 250,
  CITY = 130,
  SHX = 5,
  SHY = 63,
  DAY_LEN = 360,
  INF = Infinity,
  TAU = Math.PI * 2,
  MF = CITY / 63,
  Z = (v) => Math.round((v * CITY) / 104);
let OX = 0,
  OY = 0;
// 遊戲內時刻：每 DAY_LEN 秒為一天，開局（S.t=0）為清晨 06:00，與路況時段（清晨→早尖峰→日間→晚尖峰→夜間）、
// 現場晝夜（dayNF）一致。無線電、輿情、報案對話中的「早上／中午／晚上／半夜」都以此為準。
const GAME_DAY_START_MIN = 6 * 60;
/** 遊戲內一天中的分鐘數（0～1439） @param {number} [t] */
function gameMinOfDay(t) {
  const st = typeof t === 'number' ? t : S ? S.t : 0;
  const f = (((st % DAY_LEN) + DAY_LEN) % DAY_LEN) / DAY_LEN;
  return Math.floor(GAME_DAY_START_MIN + f * 1440) % 1440;
}
/** 遊戲內時刻字串 HH:MM */
function gameClock() {
  const m = gameMinOfDay();
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
const FONT = '"Noto Sans TC","PingFang TC",system-ui,sans-serif';
// 0 無路 1 巷弄 2 一般 3 主幹 4 國道 5 山區產業道路 6 橋 7 交流道
const RCOL = ['', '#2b2b27', '#37372f', '#43433a', '#514c43', '#31322a', '#46463c', '#5a5348'];
const MULT = [0, 0.7, 1, 1.35, 2.4, 0.6, 1, 1.2, 1.25];
const BIG = { 21: 1, 31: 1, 61: 1, 57: 1, 履: 1, 機: 1, 95: 1 };
const BOAT = { 艇: 1 };
const LEADC = { 11: 1, 16: 1, 21: 1, 31: 1, 51: 1, 57: 1, 61: 1, 71: 1, 75: 1, 機: 1, 搜: 1 };
const C = {
  red: '#e2564f',
  ems: '#5dcaa5',
  cmd: '#e9a13b',
  spec: '#afa9ec',
  hosp: '#7db3e8',
  hyd: '#7db3e8',
  unk: '#8d8a81',
  lime: '#9ac95d',
};
const LPS = 130,
  INFLOW = 480,
  FILLRATE = 700,
  HOOKT = 12;
const ST = {
  away: ['外縣市支援', '#7f77dd'],
  idle: ['待命', '#5dcaa5'],
  fill: ['補水', '#7db3e8'],
  filling: ['補水', '#7db3e8'],
  tx: ['後送', '#7db3e8'],
  clean: ['整檢', '#9d9a92'],
  go: ['出勤', '#e9a13b'],
  work: ['到達', '#e2564f'],
  hosp: ['送醫', '#7db3e8'],
  give: ['送醫', '#7db3e8'],
  back: ['返隊', '#8d8a81'],
  oos: ['報停', '#e2648a'],
  duty: ['公務', '#afa9ec'],
  dgo: ['公務', '#afa9ec'],
};
// 經濟系統常數（內部數值與價格皆以「萬元」計）
const ECON = {
  startMoney: 1200,
  newStation: 4800,
  stBonus: 75,
  dailyBaseCap: 600,
  dailyBudgetCap: 2500,
  // 每多一個分隊，市府預算上限再加（規模越大人事越重，51 隊全蓋滿時上限約 4350）
  capPerSt: 80,
  ccDispHire: 280,
  ccDispUpkeep: 18,
  ccNurseHire: 260,
  ccNurseUpkeep: 16,
  bldUpkeep: 3, // 每個分隊每日廳舍維護與折舊
  // 經常門：市府固定撥給的人事與業務經費，不受評鑑、議會影響；每多一個分隊只補它的業務費 recurSt，擴編不會自己賺錢
  recur: 960,
  recurSt: 15,
  recurYr: 0.05, // 每個新年度調升（人事晉級與物價）
  // 分隊業務費（油料、水電、服裝與裝備汰換）：每個分隊、每輛車、每名隊員每天各多少
  opsSt: 15,
  opsVeh: 2,
  opsStaff: 0.4,
};
function fmtMoney(wan) {
  const n = Math.round(Number(wan) || 0),
    neg = n < 0,
    a = Math.abs(n);
  if (!a) return '0萬';
  if (a >= 10000) {
    const yi = Math.floor(a / 10000),
      rem = a % 10000;
    return (neg ? '-' : '') + yi + '億' + (rem ? rem.toLocaleString('en-US') + '萬' : '');
  }
  return (neg ? '-' : '') + a.toLocaleString('en-US') + '萬';
}
const RDN = [
  '光華',
  '復興',
  '建國',
  '中山',
  '民族',
  '自強',
  '六順',
  '青年',
  '凱歌',
  '九安',
  '博愛',
  '藝文',
  '明德',
  '武聖',
  '三元',
  '中華',
  '鼎新',
  '水圳',
  '中衡',
  '四季',
  '五常',
  '七星',
];
// ev：[案類, 機率] 駐點期間低機率轉成真實案件（例如煙火灼傷觀眾）
// 演唱會救護站由主辦單位自行設置；消防只派水箱車駐點，監看舞台煙火與特效使用
// show：只在有演唱會的那天由 js/sim/show.js 排進來，不會隨機出現
const DUTY = [
  {
    show: 1,
    n: '演唱會煙火消防駐點',
    c: '11',
    d: 70,
    rep: 2.2,
    sc: 60,
    ev: ['burn', 0.08, '煙火灼傷觀眾（駐點轉案）'],
  },
  { n: '路跑賽事戒護', c: '91', d: 60, rep: 2.0, sc: 55 },
  { n: '大型活動消防安檢', c: '41', d: 55, rep: 2.2, sc: 58 },
  { n: '加油站監督', c: '11', d: 50, rep: 2.0, sc: 52 },
  { n: '廟會遶境戒護', c: '16', d: 60, rep: 1.8, sc: 50 },
  { n: '記者會車輛展示', c: '21', d: 45, rep: 1.8, sc: 48 },
];
// 具 CAFS（壓縮空氣泡沫系統）的新式幫浦車：可打泡沫瞄
const CAFS_CS = ['特一11', '苓和11', '苓和12', '前津11', '左屯11', '鳳岡11', '小澳11', '旗峰11'];
