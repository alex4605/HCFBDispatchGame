// 案件發生率與進線頻率
// 1) 案類權重 KIND_W：參照消防局實際勤務組成（救護約占七成以上，其中以車禍、跌倒、急病為大宗；
//    一般火災、疑似火警、住警器與煮食不慎次之；大型災害、重大事故與恐攻極為罕見）。
//    權重為「每千件進線約幾件」的相對值；案類組成不隨遊戲天數改變，
//    只在一天之內依合理時段挪動（case-when.js）。
// 2) 進線頻率：隨玩家成立分隊數（S.nst / NST0）成比例上升；開局 16 分隊（含港務消防隊）為基準 ×1.00，
//    特殊日期間的災害進線另由 sday.js 控制，背景進線維持基準頻率（×1.00）。
'use strict';
const KIND_W = {
  // ── 救護（醫療）
  ems: 120,
  // 報案講不清楚：小朋友報案、惡作劇、謊報病情叫車代步、SWATTING
  kidcall: 6,
  kidunres: 3,
  prank: 5,
  abuse: 5,
  swat: 0.5,
  // 非緊急來電（派遣員協助判斷，仍以派車為主）與民眾報案的酒醉路倒
  rant: 3,
  szawake: 6,
  fakesick: 3,
  misdial: 3,
  drunkdown: 10,
  // 轉報待命（高鐵只在高鐵站進線；機場只在航廈與機坪）
  hsrmed: 2,
  apmed: 0.5,
  inmate: 2,
  // 衍生案類：岸際搜索、出勤車禍傷者只由其他案件衍生
  shore: 0,
  shorecold: 0,
  ucrash: 0,
  schoolfood: 0.6,
  moto: 60,
  homefall: 40,
  ltc: 20,
  bathfall: 20,
  stroke: 25,
  faint: 25,
  clinic: 15,
  gynclinic: 2,
  clinicana: 3,
  stairfall: 15,
  kidfever: 15,
  seizure: 15,
  asthma: 15,
  hypogly: 15,
  hypervent: 12,
  psych: 12,
  bikefall: 12,
  rtc: 10,
  heat: 8,
  overdose: 8,
  sport: 8,
  suicall: 8,
  gyn: 8,
  choke: 6,
  burn: 6,
  doa: 6,
  majortrauma: 6,
  selfharm: 6,
  dv: 6,
  dogbite: 5,
  watch: 4,
  traumaohca: 4,
  crisis: 4,
  birth: 2,
  electro: 2,
  campus: 2,
  ventpwr: 2,
  ringstuck: 2,
  doacrime: 1,
  fireworks: 1,
  foodpois: 1,
  dialysis: 4,
  firewalk: 0.8,
  roadrace: 1.2,
  hotspring: 1,
  gyminj: 1.5,
  busfall: 3,
  daycare: 1.5,
  mealvol: 3,
  mahjong: 2,
  fingercut: 2,
  fishbone: 3,
  altsick: 0.3,
  spokefoot: 1.5,
  banquet: 1.5,
  kidswallow: 2,
  moving: 2,
  beautyinj: 1.2,
  coldsnap: 6,
  fencespike: 1,
  wellfall: 0.3,
  dental: 1.5,
  pilgrim: 1,
  chiroinj: 1.5,
  blooddon: 1.5,
  examsick: 1,
  hairdye: 1.5,
  shutter: 1.5,
  wildfood: 1.5,
  eyechem: 2,
  alcgel: 1.5,
  farmspray: 2,
  // ── 警方轉報與治安
  drunk: 12,
  polrtc: 10,
  polinj: 8,
  polesc: 6,
  brawl: 6,
  polsta: 3,
  polfake: 3,
  armedfight: 1.2,
  tactical: 0.4,
  lonewolf: 0.08,
  terror: 0.01,
  // ── 火災與疑似火警
  smokerep: 10,
  alarm: 10,
  cook: 8,
  cookodor: 6,
  grassfire: 6,
  mfire: 5,
  carfire: 4,
  joss: 2,
  scrapfire: 0.8,
  acfire: 2,
  tinfire: 1.5,
  elec: 1.5,
  wastefire: 0.8,
  garbtruck: 0.8,
  busfire: 0.5,
  rooffire: 1.5,
  ktvfire: 0.2,
  hotelfire: 0.25,
  shopfire: 1.5,
  ductfire: 1.2,
  cramfire: 0.6,
  arcadefire: 1.3,
  jossshop: 0.6,
  cinemafire: 0.3,
  concert: 1.5,
  barnfire: 0.5,
  paraglide: 0.4,
  mixpill: 2,
  coldstore: 0.4,
  playstuck: 1.5,
  mobscoot: 2,
  postcare: 1,
  garagefire: 1,
  officefire: 0.4,
  templefire: 0.8,
  oldhouse: 1.2,
  landfill: 0.4,
  hifire: 0.8,
  fact: 0.8,
  smoke: 0.6,
  evfire: 0.6,
  solarfire: 0.5,
  warehouse: 0.4,
  farmfire: 0.4,
  market: 0.2,
  gasstn: 0.15,
  dorm: 0.15,
  nursing: 0.15,
  chemfire: 0.15,
  bessfire: 0.15,
  hospfire: 0.08,
  deptfire: 0.08,
  majorind: 0.08,
  gasblast: 0.06,
  dustexp: 0.05,
  nh3leak: 0.05,
  skyscraper: 0.04,
  nightmkt: 0.04,
  subchem: 0.01,
  // ── 救助與為民服務
  lift: 12,
  bee: 10,
  snake: 6,
  animal: 6,
  forced: 6,
  gas: 4,
  tree: 4,
  signfall: 1,
  odor: 3,
  stuck: 3,
  co: 3,
  powerline: 2,
  kidcar: 2,
  search: 1.5,
  machine: 1.5,
  escalator: 1,
  parktower: 0.5,
  farmroll: 0.8,
  fall: 1.5,
  height: 1,
  chem: 0.6,
  balcony: 0.6,
  drainfall: 0.5,
  hazmat: 0.4,
  confined: 0.4,
  sewer: 0.3,
  sinkhole: 0.3,
  train: 0.3,
  schoollab: 0.2,
  collapse: 0.1,
  crane: 0.1,
  scaffold: 0.1,
  transit: 0.1,
  mci: 0.1,
  tanker: 0.1,
  buscrash: 0.06,
  poolgas: 0.05,
  crowd: 0.03,
  derail: 0.02,
  // ── 公務與誤報
  hoax: 5,
  insp_fw: 2,
  insp_eq: 2,
  insp_ws: 2,
  // ── 區域型案類（只在對應區域進線，另乘區域加權 KIND_ZB；大型延燒山火改由特殊日「山林大火」觸發，日常保留雜草火警）
  forest: 0,
  mrescue: 1,
  hypothermia: 0.5,
  slide: 0.3,
  tentfire: 0.3,
  drown: 1.5,
  shoremoto: 1,
  shorebody: 0.6,
  flood: 2,
  fishing: 1,
  kayak: 0.5,
  jelly: 0.8,
  swift: 0.4,
  mob: 0.4,
  diveacc: 0.3,
  hiway: 4,
  truckfire: 0.8,
  pileup: 0.2,
  tunnel: 12, // 不吃區域加權；只從國道與山區兩區抽，實測約每 700 件一次
  ship: 0.3,
  cargo: 0.3,
  aircraft: 0.05,
  airlanding: 0.02,
  hotbrake: 0.05,
  fuelspill: 0.04,
  cabinsmoke: 0.03,
  termfire: 0.04,
  feverflight: 0.05,
};
// 區域加權：山區、水域、港區、機場與國道的在地案類在該區比例較高；工業區的工安／化災案件；鄉間的雜草火與鐵皮屋
const KIND_ZB = { forest: 20, water: 20, port: 20, airport: 20, hiway: 8 };
const KIND_ZX = {
  industry: {
    boost: 10,
    ks: [
      'chemfire',
      'fact',
      'majorind',
      'dustexp',
      'nh3leak',
      'warehouse',
      'bessfire',
      'tanker',
      'confined',
      'fall',
      'machine',
      'hazmat',
      'gasblast',
    ],
  },
  rural: {
    boost: 3,
    ks: [
      'grassfire',
      'tinfire',
      'farmfire',
      'landfill',
      'farmspray',
      'farmroll',
      'wellfall',
      'barnfire',
      'templefire',
      'oldhouse',
    ],
  },
};
// 只在某些季節才常見的案類：[季節, 其他季節的倍率]（季節與輿情貼文同一套，依遊戲天數輪替）
/** @type {Record<string, [string[], number]>} */
const KIND_SEA = {
  coldsnap: [['winter'], 0],
  jelly: [['summer', 'autumn'], 0.25],
};
// 案類權重（未列入表中的新案類：依 rare 推估，否則視為一般小型案件）
function kindW(k, z) {
  const d = KIND[k];
  if (!d) return 0;
  let w = KIND_W[k];
  if (w === undefined) w = d.rare ? d.rare * 10 : 3;
  if (d.z === z && KIND_ZB[z]) w *= KIND_ZB[z];
  const X = KIND_ZX[z];
  if (X && X.ks.includes(k)) w *= X.boost;
  const sea = KIND_SEA[k];
  if (sea && !sea[0].includes(opSeasonKey())) w *= sea[1];
  w *= traitKindX(k); // 局長體質：火、水屬性
  w *= hazKindMult(k); // 危險物品管理科：列管場所合規率
  return w;
}
// 從候選池依權重抽一個案類（候選池重複項目不影響權重）
function pickKindW(pool, z) {
  const ks = [...new Set(pool)],
    h = gameMinOfDay() / 60,
    ws = ks.map((k) => kindW(k, z) * kindHourX(k, h)),
    tot = ws.reduce((a, b) => a + b, 0);
  if (!(tot > 0)) return pick(pool); // 這個時段沒有合適的案類
  let r = rng() * tot;
  for (let i = 0; i < ks.length; i++) {
    r -= ws[i];
    if (r <= 0) return ks[i];
  }
  return ks[ks.length - 1];
}
// 進線頻率倍率：隨玩家目前成立的一般分隊數相對於開局 14 隊成比例上升（港務等特殊分隊不計）
// 開局 14 隊 ×1.00（一天 360 秒約 9.5 件）、28 隊 ×2.00（約 19 件）、全 51 隊 ×3.64
// 特殊日期間不適用：背景進線維持基準頻率，由 sday.js 控制災害進線。
const SPAWN_PORT_N = PORT_ROSTER.length;
const SPAWN_BASE_ST = NST0 - SPAWN_PORT_N;
function spawnFreq() {
  if (S.sday && S.sday.cur) return 1;
  const gen = ((S && S.nst) || NST0) - SPAWN_PORT_N;
  return Math.max(SPAWN_BASE_ST, gen) / SPAWN_BASE_ST;
}
// 下一件一般進線的間隔（秒；基準平均約 38 秒，一天 DAY_LEN=360 秒約 9.5 件）
function spawnGap() {
  return (30 + rng() * 16) / spawnFreq();
}
