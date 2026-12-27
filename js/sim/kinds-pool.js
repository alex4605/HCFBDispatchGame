// 各案類的階段表修正與各區域案件池 POOL
'use strict';

PHX.acfire = PHX.evfire;
PHX.tinfire = PH.fire;
PHX.tentfire = PHX.grassfire;
PHX.schoollab = PH.chem;
PHX.bessfire = PH.fire;
PHX.nh3leak = PH.chem;
PHX.dustexp = PH.col;
PHX.scaffold = PH.rescue;
PHX.nightmkt = PH.fire;
PHX.subchem = PH.chem;
// 階段表修正：保留「車內照護」與「到院交接」以維持後送醫院流程
PHX.snake = PH.animal;
PHX.diveacc = PH.water;
PHX.kayak = PH.water;
PHX.fishing = PH.mount;
PHX.psych = ['接觸評估', '建立溝通', '安全確保', '約束保護', '車內照護', '到院交接'];
PHX.crisis = ['接觸評估', '持續溝通', '現場安全', '人員確保', '車內照護', '到院交接'];
PHX.dv = ['安全隔離', '接觸受害方', '傷勢與通報評估', '處置或拒送', '車內照護', '到院交接'];
PHX.campus = ['校方會合', '溫和降階', '校護聯合評估', '處置交接', '車內照護', '到院交接'];
PHX.birth = ['產婦評估', '協助生產', '新生兒照護', '車內照護', '到院交接'];
PHX.co = ['警戒進入', '偵測濃度', '患者移出', '通風排除', '車內照護', '到院交接'];
PHX.polinj = ['現場安全', '接觸傷患', '傷口處置', '搬運上車', '車內照護', '到院交接'];
PHX.polrtc = ['現場管制', '接觸傷患', '頸椎固定', '搬運上車', '車內照護', '到院交接'];
PHX.polesc = ['與警方確認', '戒護上車', '車內照護', '到院交接'];
const ZN = ['city', 'forest', 'water', 'hiway', 'port', 'airport'],
  POOL = {},
  POOLB = {};
// 案類是否需要大型車可達（明確標註 big，或基礎派遣任一組全是大型車）
const kindNeedsBig = (k) => {
  const d = KIND[k];
  if (!d) return false;
  if (d.big) return true;
  return !!(d.base && d.base.some((g) => g.c && g.c.length && g.c.every((c) => BIG[c])));
};
(function () {
  const keys = Object.keys(KIND);
  // 港區、機場管制區沒有農地工廠：通用案類在這兩區排除
  const NOZ = { port: ['farmfire'], airport: ['farmfire'] };
  for (const z of ZN) {
    POOL[z] = [];
    POOLB[z] = [];
    for (let lv = 0; lv <= 3; lv++) {
      const a = [],
        b = [];
      for (const k of keys) {
        const d = KIND[k];
        // 隧道火警從國道與山區進線，地點由 tunSpawn 移到隧道裡
        const at = d.z === z || d.z === 'any' || (d.z === 'tunnel' && (z === 'hiway' || z === 'forest'));
        if (d.lv > lv || !at) continue;
        if (NOZ[z] && NOZ[z].includes(k)) continue;
        a.push(k);
        if (!kindNeedsBig(k)) b.push(k);
      }
      POOL[z][lv] = a;
      POOLB[z][lv] = b;
    }
  }
  // 鄉間：沿用市區案類，但去掉高樓、百貨、捷運等都會型案件，加入雜草火與鐵皮屋
  const NORURAL = [
    'hifire',
    'skyscraper',
    'deptfire',
    'hospfire',
    'transit',
    'subchem',
    'scaffold',
    'nightmkt',
    'crowd',
    'lonewolf',
    'terror',
    'sinkhole',
    'chemfire',
    'majorind',
    'poolgas',
    'polsta',
    'rooffire',
    'ktvfire',
    'hotelfire',
    'officefire',
    'ductfire',
    'cramfire',
    'arcadefire',
    'jossshop',
    'cinemafire',
    'hotbrake',
    'fuelspill',
    'cabinsmoke',
    'termfire',
    'concert',
    'postcare',
    'playstuck',
    'beautyinj',
    'garagefire',
    'banquet',
    'busfire',
    'examsick',
    'dental',
    'busfall',
    'daycare',
    'escalator',
    'parktower',
    'tactical',
    'armedfight',
    'schoollab',
  ];
  // 工業區：化工、工廠、工安、儲槽與管線相關案件
  const IND = [
    'chemfire',
    'fact',
    'majorind',
    'dustexp',
    'nh3leak',
    'warehouse',
    'coldstore',
    'bessfire',
    'tanker',
    'gas',
    'gasblast',
    'landfill',
    'confined',
    'fall',
    'machine',
    'electro',
    'burn',
    'hazmat',
    'fact',
    'chemfire',
    'ems',
    'ems',
  ];
  POOL.industry = [];
  POOLB.industry = [];
  for (let lv = 0; lv <= 3; lv++) {
    const ok = (k) => KIND[k] && KIND[k].lv <= lv;
    POOL.industry[lv] = IND.filter(ok);
    POOLB.industry[lv] = IND.filter((k) => ok(k) && !kindNeedsBig(k));
    if (!POOL.industry[lv].length) POOL.industry[lv] = ['ems'];
    if (!POOLB.industry[lv].length) POOLB.industry[lv] = ['ems'];
  }
  // 機場管制區：僅限航廈大廳、滑行道／停機坪、修護保養廠、貨運站與油庫相關勤務，排除民宅／家暴／農地／山林案類
  const AIRPORT = [
    'aircraft',
    'airlanding',
    'hotbrake',
    'fuelspill',
    'cabinsmoke',
    'termfire',
    'feverflight',
    'truckfire',
    'carfire',
    'tanker',
    'fact',
    'warehouse',
    'machine',
    'fall',
    'elec',
    'electro',
    'burn',
    'chem',
    'lift',
    'crowd',
    'hazmat',
    'alarm',
    'smoke',
    'ems',
    'ems',
    'heat',
    'apmed',
  ];
  POOL.airport = [];
  POOLB.airport = [];
  for (let lv = 0; lv <= 3; lv++) {
    const ok = (k) => KIND[k] && KIND[k].lv <= lv;
    POOL.airport[lv] = AIRPORT.filter(ok);
    POOLB.airport[lv] = AIRPORT.filter((k) => ok(k) && !kindNeedsBig(k));
    if (!POOL.airport[lv].length) POOL.airport[lv] = ['ems'];
    if (!POOLB.airport[lv].length) POOLB.airport[lv] = ['ems'];
  }
  POOL.rural = [];
  POOLB.rural = [];
  for (let lv = 0; lv <= 3; lv++) {
    const f = (k) => NORURAL.indexOf(k) < 0,
      add = [
        'grassfire',
        'grassfire',
        'tinfire',
        'ems',
        'moto',
        'landfill',
        'farmspray',
        'farmroll',
        'wellfall',
        'barnfire',
        'oldhouse',
      ].filter((k) => KIND[k].lv <= lv);
    POOL.rural[lv] = POOL.city[lv].filter(f).concat(add);
    POOLB.rural[lv] = POOLB.city[lv].filter(f).concat(add.filter((k) => !kindNeedsBig(k)));
  }
})();
// 機場子場域對應案類（對應 CROP：10 航廈大廳、11 滑行道／停機坪、12 塔台周邊、19 貨運站、20 修護保養廠、21 油庫）
const AIRPORT_SUB = {
  10: ['ems', 'heat', 'burn', 'lift', 'crowd', 'hazmat', 'alarm', 'smoke', 'apmed', 'termfire', 'feverflight'],
  11: [
    'aircraft',
    'airlanding',
    'hotbrake',
    'fuelspill',
    'cabinsmoke',
    'truckfire',
    'carfire',
    'tanker',
    'ems',
    'heat',
    'apmed',
  ],
  12: ['aircraft', 'airlanding', 'truckfire', 'carfire', 'tanker', 'ems', 'heat'],
  19: ['warehouse', 'truckfire', 'machine', 'fall', 'hazmat', 'ems', 'heat'],
  20: ['fact', 'machine', 'fall', 'elec', 'electro', 'chem', 'ems', 'heat'],
  21: ['tanker', 'chem', 'elec', 'ems'],
};
/** 案類發生在機場時的名稱（報案內容用案類自己的 dlgAp）：原本的名稱是住家、國道或市區的說法 @type {Record<string, string>} */
const AIRPORT_NM = {
  alarm: '航廈火警警報',
  smoke: '航廈地下室濃煙',
  fact: '修護棚廠火警',
  warehouse: '貨運站倉庫火警',
  truckfire: '機場貨車火警',
  carfire: '地勤車輛火警',
  hazmat: '可疑行李查處',
  crowd: '航廈人潮推擠',
};
