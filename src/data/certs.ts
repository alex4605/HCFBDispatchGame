// 消防人員證照目錄（教育訓練科技樹）：七張初任證照於消防學校畢業時即具備；其餘須開辦課程、送訓取得
// 持證以「分隊持證比例」計：各分隊持證人數 ÷ 可受訓母數（一般為現員，進階救護證照以 EMT-P 為母數）

import { CERTS_EMS_CMD } from './certs-ems-cmd';
export interface CertDef {
  id: string;
  /** 中文簡稱（科技樹節點與各頁內文一律使用） */
  n: string;
  /** 英文縮寫或標準代號（以灰色小標籤附在名稱旁，不單獨使用） */
  ab?: string;
  /** 全名 */
  full: string;
  /** 分科：fire 火災搶救、resc 救助、water 水域、haz 化災、ems 緊急救護、cmd 指揮與專業 */
  cat: string;
  /** 科技樹欄位（由左而右進階） */
  col: number;
  /** 前置證照（受訓者須先持有） */
  pre: string[];
  /** 初任即具備 */
  init?: boolean;
  /** 初任即有此比例人員持有（其餘可再送訓補足） */
  base?: number;
  /** 開局各分隊零星持證比例（未設定時依階層預設） */
  sp?: number;
  /** 特搜分隊的開局零星持證比例 */
  spU?: number;
  /** 受訓母數：staff 現員、tp EMT-P */
  pool?: 'staff' | 'tp';
  /** 開辦課程費（萬元，一次） */
  open?: number;
  /** 每名送訓費（萬元） */
  cost?: number;
  /** 受訓天數（離開勤務；特考類為招考到職天數） */
  days?: number;
  /** 另行特考招募（不抽調現有人力，不佔消防學校名額） */
  rec?: boolean;
  /** EMT-P 養成內含（EMT-P 人員自動持有） */
  inP?: boolean;
  /** 特搜分隊全員持有；一般分隊經特搜擴編轉調取得 */
  usar?: boolean;
  /** 每日開班名額 */
  seats?: number;
  /** 複訓週期（天）；未維持複訓時持證逐日失效 */
  renew?: number;
  /** 每名持證人員專業加給（萬元／日） */
  pay?: number;
  /** 戰略作業速度加成：k 案類代碼正規式、f 案類旗標、c 案類分類、m 主訴差分代碼正規式；w 為全員持證時的加成 */
  fx?: Array<{ k?: string; f?: string; c?: string; m?: string; w: number }>;
  /** 戰術小組作業加成：小組類型 → 全員持證時的加成 */
  tac?: Record<string, number>;
  /** 警消合辦的課堂課程，在警察局局本部開班 */
  pol?: boolean;
  /** 說明 */
  d: string;
  /** 效果摘要 */
  eff?: string;
}

export const CERTS: CertDef[] = [
  // ═══ 初任證照（消防學校畢業即具備） ═══
  {
    id: 'ff1',
    n: '火搶基礎訓練',
    ab: 'FF1',
    full: '火災搶救基礎訓練（FF1）',
    cat: 'fire',
    col: 0,
    pre: [],
    init: true,
    d: '基礎滅火、水帶佈線、梯子架設、空氣呼吸器與初期搜索。',
  },
  {
    id: 'r1',
    n: '初級急流救援訓',
    ab: 'R1',
    full: '初級急流救援訓練（R1）',
    cat: 'water',
    col: 0,
    pre: [],
    init: true,
    d: '急流游泳、拋繩袋、自救與岸際救援。',
  },
  {
    id: 'life',
    n: '救生員',
    full: '救生員',
    cat: 'water',
    col: 0,
    pre: [],
    init: true,
    d: '游泳救生、岸際拋繩與基礎水域自救。',
  },
  {
    id: 'h470',
    n: '化災基礎班',
    full: '化學災害搶救基礎班',
    cat: 'haz',
    col: 0,
    pre: [],
    init: true,
    d: '化學災害察覺與初期應變：辨識、隔離、管制與個人防護；含核災輻射防護基本概念。',
  },
  {
    id: 'emt1',
    n: '初級救護技術員',
    ab: 'EMT-1',
    full: '初級救護技術員',
    cat: 'ems',
    col: 0,
    pre: [],
    init: true,
    d: '基本生命支持、止血包紮、骨折固定與搬運。',
  },
  {
    id: 'emt2',
    n: '中級救護技術員',
    ab: 'EMT-2',
    full: '中級救護技術員',
    cat: 'ems',
    col: 1,
    pre: ['emt1'],
    init: true,
    d: '靜脈輸液、喉罩呼吸道、血糖量測與部分給藥。',
  },
  {
    id: 'cdl',
    n: '大型車駕照',
    full: '職業大貨車／大客車駕駛執照',
    cat: 'cmd',
    col: 0,
    pre: [],
    init: true,
    d: '駕駛消防車與救護車的法定駕照，是車輛駕駛操作員的前置。',
  },

  // ═══ 火災搶救 ═══
  {
    id: 'ff2',
    n: '火搶進階班',
    ab: 'FF2',
    full: '火災搶救進階班（FF2）',
    cat: 'fire',
    col: 1,
    pre: ['ff1'],
    open: 120,
    cost: 6,
    days: 4,
    seats: 8,
    renew: 0,
    pay: 0,
    fx: [{ c: '火警', w: 0.12 }],
    tac: { pump: 0.1, vent: 0.1, ladder: 0.06 },
    d: '火場指揮協調、進階搜救、通風排煙與火場保存，可帶領小組。',
    eff: '火警作業 +12%，戰術救火小組 +10%',
  },
  {
    id: 'wild',
    n: '森林火災搶救班',
    full: '森林火災搶救訓練班',
    cat: 'fire',
    col: 1,
    pre: ['ff1'],
    open: 90,
    cost: 4,
    days: 3,
    seats: 8,
    renew: 90,
    fx: [
      { f: 'wild', w: 0.15 },
      { k: 'grassfire tentfire', w: 0.08 },
    ],
    d: '野火行為、防火線開設與撤退路線判斷。',
    eff: '山林火警 +15%',
  },
  {
    id: 'arff',
    n: '航空器災害搶救班',
    ab: 'ARFF',
    full: '航空器災害搶救訓練班（ARFF，民航局特考）',
    rec: true,
    cat: 'fire',
    col: 2,
    pre: ['ff2'],
    open: 220,
    cost: 10,
    days: 5,
    seats: 4,
    renew: 120,
    pay: 0.02,
    fx: [{ k: 'airlanding aircraft', w: 0.18 }],
    d: '民航局另行特殊招考的機場消防專責人員：航空器火災、乘客疏散與泡沫覆蓋作業。屬民航體系，不抽調本局分隊人力。',
    eff: '航空器事故 +18%',
  },
  {
    id: 'marine',
    n: '船舶火災搶救班',
    full: '船舶火災搶救訓練班',
    cat: 'fire',
    col: 2,
    pre: ['ff2'],
    open: 140,
    cost: 6,
    days: 4,
    seats: 4,
    fx: [{ k: 'ship cargo', w: 0.16 }],
    d: '船艙火災、密閉艙間進入與港區協同。',
    eff: '船舶與貨櫃火警 +16%',
  },
  {
    id: 'inv',
    n: '火災調查班',
    full: '火災原因調查鑑定訓練班',
    cat: 'fire',
    col: 2,
    pre: ['ff2'],
    open: 150,
    cost: 8,
    days: 5,
    seats: 3,
    pay: 0.02,
    fx: [{ f: 'fire', w: 0.02 }],
    d: '起火原因鑑定與火場證物保全；火災調查科結案更準確。',
    eff: '火警結案 +2%，火調鑑定較快',
  },
  {
    id: 'insp',
    n: '消防安全檢查班',
    full: '消防安全檢查訓練班',
    cat: 'fire',
    col: 1,
    pre: ['ff1'],
    open: 100,
    cost: 4,
    days: 3,
    seats: 6,
    d: '消防安全設備與危險物品場所檢查；預防科與危險物品管理科檢查成效提高。',
    eff: '檢查查獲違規率提高',
  },

  // ═══ 救助 ═══
  {
    id: 'r2',
    n: '進階急流救援訓',
    ab: 'R2',
    full: '進階急流救援訓練（R2）',
    cat: 'water',
    col: 1,
    pre: ['r1'],
    open: 120,
    cost: 8,
    days: 4,
    seats: 6,
    renew: 120,
    fx: [{ k: 'swift flood drown kayak', w: 0.16 }],
    tac: { boat: 0.08 },
    d: '急流橫渡、接觸式救援與水域繩索系統。',
    eff: '溪流與水域救援 +16%，戰術救生艇 +8%',
  },
  {
    id: 'r3',
    n: '急流救援教官班',
    ab: 'R3',
    full: '急流救援教官班（R3）',
    cat: 'water',
    col: 2,
    pre: ['r2'],
    open: 200,
    cost: 14,
    days: 7,
    seats: 4,
    renew: 120,
    pay: 0.02,
    fx: [{ k: 'swift flood drown kayak', w: 0.08 }],
    tac: { boat: 0.08 },
    d: '急流救援師資：水域現場安全管理、訓練與大型水域救援指揮。',
    eff: '溪流與水域救援再 +8%，戰術救生艇再 +8%',
  },
  {
    id: 'rsc',
    n: '救助人員訓練',
    full: '救助人員訓練',
    cat: 'resc',
    col: 0,
    pre: [],
    base: 0.5,
    open: 0,
    cost: 6,
    days: 5,
    seats: 8,
    renew: 150,
    fx: [{ c: '救助', w: 0.1 }],
    tac: { resc: 0.1 },
    d: '救助線起點：救助器材操作、破壞與支撐基本功。分隊人員約一半具備，可再送訓補足；其他救助訓練須先具備本訓練。',
    eff: '救助作業 +10%，戰術救助小組 +10%（初始約半數持有）',
  },
  {
    id: 'coll',
    n: '重型救援訓練',
    full: '重型救援訓練證照',
    cat: 'resc',
    col: 1,
    pre: ['rsc'],
    open: 260,
    cost: 16,
    days: 7,
    seats: 3,
    renew: 150,
    fx: [
      { k: 'collapse scaffold gasblast dustexp nightmkt crane', w: 0.18 },
      { c: '救助', w: 0.08 },
      { f: 'big', w: 0.04 },
    ],
    tac: { resc: 0.1 },
    d: '救助線的進階證照：建物結構評估、支撐、破拆與瓦礫搜救，大型複合救援。',
    eff: '建物倒塌與氣爆 +18%，救助作業 +8%，大型案件 +4%',
  },
  {
    id: 'veh',
    n: '車禍救助基礎班',
    full: '車禍救助基礎班',
    cat: 'resc',
    col: 1,
    pre: ['rsc'],
    open: 90,
    cost: 5,
    days: 3,
    seats: 8,
    fx: [{ k: 'rtc hiway pileup buscrash kidcar train derail', w: 0.1 }],
    d: '車輛穩固、玻璃處理與基本破壞脫困。',
    eff: '車禍救援 +10%',
  },
  {
    id: 'rope',
    n: '繩索救援初級班',
    full: '繩索救援初級班',
    cat: 'resc',
    col: 1,
    pre: ['rsc'],
    open: 160,
    cost: 10,
    days: 5,
    seats: 4,
    renew: 120,
    fx: [{ k: 'height balcony scaffold crane fall fishing slide mrescue', w: 0.12 }],
    d: '繩結、確保、垂降與基本吊掛系統。',
    eff: '高處與邊坡救援 +12%',
  },
  {
    id: 'conf',
    n: '侷限空間救助',
    full: '侷限空間救助訓練',
    cat: 'resc',
    col: 1,
    pre: ['rsc', 'h470'],
    open: 170,
    cost: 10,
    days: 5,
    seats: 4,
    renew: 120,
    fx: [{ k: 'confined poolgas machine', w: 0.18 }],
    d: '缺氧與有毒氣體環境進入、偵測與救援。',
    eff: '侷限空間救援 +18%',
  },
  {
    id: 'rope2',
    n: '繩索救援進階班',
    full: '繩索救援進階班',
    cat: 'resc',
    col: 2,
    pre: ['rope'],
    open: 160,
    cost: 10,
    days: 5,
    seats: 4,
    renew: 120,
    fx: [{ k: 'height balcony scaffold crane fall fishing slide mrescue', w: 0.1 }],
    tac: { resc: 0.04 },
    d: '高低角度救援系統、跨越索與傷患吊掛救援。',
    eff: '高處與邊坡救援再 +10%，戰術救助小組 +4%',
  },
  {
    id: 'mtn2',
    n: '山難搜救教官訓',
    full: '山難搜救教官訓練',
    cat: 'resc',
    col: 2,
    pre: ['mtn'],
    open: 160,
    cost: 10,
    days: 6,
    seats: 2,
    renew: 150,
    pay: 0.02,
    fx: [{ k: 'mrescue hypothermia search slide', w: 0.08 }],
    d: '山難搜救師資：搜索規劃、長時間野外照護與訓練安全。',
    eff: '山域搜救再 +8%',
  },
  {
    id: 'veh2',
    n: '車禍救助進階班',
    full: '車禍救助進階班',
    cat: 'resc',
    col: 2,
    pre: ['veh'],
    open: 120,
    cost: 7,
    days: 4,
    seats: 6,
    renew: 120,
    fx: [{ k: 'rtc hiway pileup buscrash kidcar train derail', w: 0.08 }],
    d: '大型車與新式車體結構、電動車斷電與重型車輛救援。',
    eff: '車禍救援再 +8%',
  },
  {
    id: 'veh3',
    n: '車禍救助教官班',
    full: '車禍救助教官班',
    cat: 'resc',
    col: 3,
    pre: ['veh2'],
    open: 140,
    cost: 8,
    days: 4,
    seats: 2,
    pay: 0.02,
    fx: [{ k: 'rtc hiway pileup buscrash kidcar train derail', w: 0.04 }],
    d: '車禍救助師資：教案、情境演練與現場安全管理。',
    eff: '車禍救援再 +4%',
  },
  {
    id: 'trench',
    n: '立坑溝渠救助',
    full: '立坑溝渠救助訓練',
    cat: 'resc',
    col: 1,
    pre: ['rsc'],
    open: 140,
    cost: 8,
    days: 4,
    seats: 4,
    renew: 120,
    fx: [{ k: 'sinkhole drainfall sewer', w: 0.18 }],
    d: '立坑、溝渠與坍陷坑道的支撐保護與救出。',
    eff: '坍陷、溝渠與下水道救援 +18%',
  },
  {
    id: 'rinst',
    n: '救助師資班',
    full: '救助師資班',
    cat: 'resc',
    col: 2,
    pre: ['coll'],
    open: 180,
    cost: 8,
    days: 5,
    seats: 2,
    pay: 0.02,
    fx: [{ c: '救助', w: 0.04 }],
    d: '救助專責教官，消防學校每日可開班名額增加（最多 +6）。',
    eff: '救助作業 +4%，訓練名額增加',
  },
  {
    id: 'mtn',
    n: '山難搜救訓練',
    full: '山難搜救訓練',
    cat: 'resc',
    col: 1,
    pre: ['rsc'],
    open: 140,
    cost: 8,
    days: 5,
    seats: 4,
    renew: 150,
    fx: [{ k: 'mrescue hypothermia search slide', w: 0.14 }],
    d: '山域導航、長時間照護與失溫處置。',
    eff: '山域搜救 +14%',
  },
  {
    id: 'k9',
    n: '搜救犬領犬員',
    full: '搜救犬領犬員',
    cat: 'resc',
    col: 1,
    pre: ['rsc'],
    open: 240,
    cost: 18,
    days: 8,
    seats: 2,
    renew: 120,
    pay: 0.03,
    fx: [{ k: 'collapse search mrescue slide', w: 0.12 }],
    d: '搜救犬訓練與瓦礫、山域搜索。',
    eff: '搜索類案件 +12%',
  },
  {
    id: 'nap',
    n: '國家搜救認證',
    ab: 'NAP',
    full: '國家搜救隊認證（NAP，比照 INSARAG IEC，特搜專責）',
    usar: true,
    cat: 'resc',
    col: 2,
    pre: ['coll'],
    pay: 0.04,
    fx: [{ k: 'collapse gasblast dustexp derail airlanding terror', w: 0.12 }],
    tac: { resc: 0.08 },
    d: '內政部消防署在地 USAR 隊伍認證：特一、特二全員持有。特搜要擴編只能由一般分隊轉調人員受 NAP 訓練（原分隊編制與現員各減一），擴編越多特搜集結越快。',
    eff: '大型倒塌救援 +12%（特搜分隊），擴編滿額特搜集結快 35%',
  },

  // ═══ 水域 ═══
  {
    id: 'irb',
    n: '急流船艇基礎班',
    ab: 'IRB',
    full: '急流船艇（IRB）基礎班',
    cat: 'water',
    col: 1,
    pre: ['life'],
    sp: 0.03,
    open: 110,
    cost: 6,
    days: 4,
    seats: 6,
    renew: 120,
    fx: [{ k: 'drown mob kayak flood fishing', w: 0.1 }],
    tac: { boat: 0.1 },
    d: '充氣急流船艇（IRB）操駕、碎浪區與溪流進出、落水者救起。',
    eff: '水域救溺 +10%，戰術救生艇 +10%',
  },
  ...CERTS_EMS_CMD,
];

/** 依 id 查證照 */
export const CERT_BY: Record<string, CertDef> = {};
for (const c of CERTS) CERT_BY[c.id] = c;

/** 分科名稱與顏色（科技樹分列） */
export const CERT_CATS = [
  { id: 'fire', n: '火災搶救', col: '#f87171' },
  { id: 'resc', n: '救助', col: '#fbbf24' },
  { id: 'water', n: '水域', col: '#38bdf8' },
  { id: 'haz', n: '化災', col: '#a3e635' },
  { id: 'ems', n: '緊急救護', col: '#5eead4' },
  { id: 'cmd', n: '指揮與專業', col: '#c4b5fd' },
];

/** 送訓目標（全市持證比例） */
export const CERT_TGT = [
  { n: '停辦', r: 0 },
  { n: '基本', r: 0.25 },
  { n: '普及', r: 0.5 },
  { n: '全面', r: 0.85 },
];
