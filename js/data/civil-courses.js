// 民力運用科的資料表：義消板塊、專長分科、訓練、聯誼與專案
'use strict';
/** @type {Record<'urban'|'rural', { k:'urban'|'rural', n:string, short:string, ic:string, desc:string, leakThr:number, relCostMul:number, baseVolpBonus:number, profMul:number, capMul:number, capAdd:number, capMin:number, capMax:number }>} */
const CIV_SEC_META = {
  urban: {
    k: 'urban',
    n: '都市大隊板塊',
    short: '都市',
    ic: '🏙️',
    desc: '正職分隊密集、初期入室協勤比例較低，但青壯年上限高且利於鳳凰救護與資通發展；資訊通報極快須防外洩。',
    leakThr: 76,
    relCostMul: 1.0,
    baseVolpBonus: 0,
    profMul: 0.45,
    capMul: 0.85,
    capAdd: 0,
    capMin: 15,
    capMax: 72,
  },
  rural: {
    k: 'rural',
    n: '鄉間大隊板塊',
    short: '鄉間',
    ic: '🌾',
    desc: '偏鄉分隊長期人力吃緊、與在地義消併肩入室默契深，「義消+」實戰占比顯著偏高，但面臨青壯年老化接班斷層。',
    leakThr: 80,
    relCostMul: 1.35,
    baseVolpBonus: 16,
    profMul: 0.68,
    capMul: 1.15,
    capAdd: 8,
    capMin: 20,
    capMax: 78,
  },
};

const CIV_SPEC_MAX = { ems: 3, resc: 2, log: 2 };
const CIV_CRISIS_TOPIC_CD = 6;

const CIV_SPEC_META = {
  ems: {
    k: 'ems',
    n: '鳳凰救護義消',
    tag: '鳳凰',
    col: '#2d6fa3',
    desc: '隨 91／95 救護車第三人協勤（約 20–30% 起步、滿訓上限 60%，兼顧正職與下班協勤）：該趟升級 3 人 ALS 編組並採就地快速搬運（Scoop & Run）',
  },
  resc: {
    k: 'resc',
    n: '山域／水域搜救義消',
    tag: '搜義',
    col: '#c27a24',
    desc: '支援山林野火開防火線、水域岸際與倒塌破拆救助',
  },
  log: {
    k: 'log',
    n: '資通／後勤支援義消',
    tag: '資通',
    col: '#4a7684',
    desc: '進駐指揮站不佔小組卡：+1 ICS 幕僚名額（上限 +2）、復原區回體加速與無線電中繼',
  },
};

const CIV_TRAIN = [
  {
    k: 'basic',
    n: '常年基礎複訓',
    cost: 45,
    cd: 3,
    gain: '專業 +4 · 關係 +2',
    risk: '無負面衝擊，穩健維持基層基本功',
  },
  {
    k: 'volp_cert',
    n: '火場入室「義消+」認證班',
    cost: 120,
    cd: 5,
    gain: '專業 +8 · 義消+轉化基準 +6%',
    risk: '操課嚴格：關係 -4（鄉間 -6）；青壯年不足時效益遞減',
  },
  {
    k: 'hell_drill',
    n: '嚴格複合魔鬼演訓',
    cost: 210,
    cd: 7,
    gain: '專業 +13 · 義消+轉化基準 +4%',
    risk: '高壓淘汰：關係 -9（鄉間 -12），低關係易觸發幹部反彈',
  },
  {
    k: 'spec_ems',
    n: '鳳凰救護志工專訓',
    cost: 140,
    cd: 6,
    spec: 'ems',
    gain: '累積鳳凰專訓進度 +20～38%（滿 100% 升級，每次微幅提升協勤率）· 專業 +4 · 青壯年 +2%',
    risk: '資訊 +2（招募與救護社群活躍度提升）',
  },
  {
    k: 'spec_resc',
    n: '山域／水域搜救專訓',
    cost: 170,
    cd: 6,
    spec: 'resc',
    gain: '累積搜救專訓進度 +24～40%（滿 100% 升級）· 專業 +5（鄉間 +7）',
    risk: '體能要求高：關係 -4（青壯年 < 30% 時進度與成效打折）',
  },
  {
    k: 'spec_log',
    n: '資通與後勤站點專訓',
    cost: 130,
    cd: 5,
    spec: 'log',
    gain: '累積資通後勤進度 +24～40%（滿 100% 升級）· 資訊 +5 · 專業 +3',
    risk: '推升群組通報密度，須留意資訊外洩紅線',
  },
  {
    k: 'mask_pkg',
    n: '義消個人面罩／肺力閥專款配發',
    cost: 480,
    cd: 0,
    once: true,
    minProf: 55,
    gain: '該板塊義消+ 轉化 +10% · 入室耐力與氣量強化 · 關係 +6',
    risk: '需該板塊專業度 ≥ 55；總隊關係度 ≥ 65 獲宮廟／企業贊助折抵 35%',
  },
];

// car：活動當天派出的警備車 [輛數, 執行秒數, 工作內容]；輛數依活動規模，招募營、餐會、典禮在分隊多的都市板塊再多一輛
const CIV_ACT = [
  {
    k: 'cadre_meet',
    car: [1, 45, '接送幹部與會議資料'],
    n: '總隊幹部聯繫座談會',
    cost: 40,
    cd: 4,
    gain: '關係 +8 · 舒緩訓練摩擦',
    risk: '資訊 +2（基層通報串連加速）',
  },
  {
    k: 'banquet',
    car: [2, 55, '載運餐會物資、接送義消弟兄'],
    n: '分隊感恩餐會',
    cost: 140,
    cd: 7,
    gain: '關係 +14 · 議會關係 +3 · 5 日捐贈好感加成',
    risk: '若剛發生外洩風波，媒體評價會小幅扣減',
  },
  {
    k: 'youth_rec',
    car: [2, 65, '載運體驗器材與宣導品'],
    n: '青壯年社群招募暨體驗營',
    ruralN: '返鄉青年招募暨協勤體驗營',
    cost: 110,
    cd: 6,
    gain: '青壯年 +5%（鄉間 +6%）· 資訊 +4',
    risk: '世代交替衝擊既得席次：關係 -3（鄉間 -5）',
  },
  {
    k: 'honor_pass',
    car: [2, 55, '接送受獎的資深幹部與貴賓'],
    n: '資深榮譽幹部表揚暨世代傳承典禮',
    cost: 185,
    cd: 8,
    gain: '青壯年 +3% · 關係 +7 · 議會關係 +2',
    risk: '經費較高、冷卻較長，但可溫和推動世代交替不傷和氣',
  },
  {
    k: 'infosec',
    car: [1, 40, '載運講習設備'],
    n: '數位通報資安與保密講習',
    cost: 55,
    cd: 4,
    gain: '清除外洩壓力 · 資訊 -8（退離紅線）· 專業 +3 · 媒體 +2',
    risk: '短期集結速度微幅收斂，換取長期法紀安全',
  },
  {
    k: 'donor_visit',
    car: [1, 45, '載科長與義消幹部前往拜會'],
    n: '地方企業／宮廟拜會勸募',
    cost: 35,
    cd: 6,
    gain: '立即啟動民間捐贈媒合（依關係度與高齡人脈加權）· 關係 +4',
    risk: '該板塊關係度 < 45 時拜會成效大幅降低',
  },
];

const CIV_PROJ = [
  {
    k: 'joint_ex',
    car: [4, 80, '前導、交管與器材運補'],
    n: '全市區域聯防大型綜合演訓',
    cost: 680,
    cd: 10,
    gain: '都市＋鄉間同步：專業 +8 · 關係 +6 · 青壯年 +3% · 議會 +3 · 媒體 +2',
    risk: '高規格跨區實兵聯合演練，適合中後期大幅拉升全市戰力與向心力',
  },
  {
    k: 'base_build',
    n: '民力戰術訓練基地',
    cost: CIV_BASE_COST,
    cd: 0,
    once: true,
    gain: '雙板塊自然老化減半 · 義消+上限 +6% · 動員集結提速 15% · 專長訓練費用 -20%、冷卻少 1 天（完工時 專業 +6 · 關係 +8 · 議會 +4 · 媒體 +4）',
    risk: '設在大型分隊的四樓，全市一處就夠；在這裡核定，或到分隊畫面自己挑地點，是同一座',
  },
];
