// 戰術指揮：建物火災的樓層平面模型、火煙動態、小組指令與現場戰術 AI
// 每層平面相同：節點 0 是樓梯間（不燃，上下樓與出入口），中間一排走廊，走廊南北兩側各一排房間；
// 節點之間有門（人、煙、火可通過）或牆（只有火會慢慢延燒）。f=-1 代表建物外
'use strict';
/** @param {Incident} inc */
const tacTxt = (inc) => {
  const sc = inc.pm && inc.pm.sc;
  return Array.isArray(sc) ? sc.slice(0, 2).join(' ') : '';
};
/** @param {Incident} inc */
/** 現場的學生要不要穿制服：國小到高中才穿，大學、研究所與補習班穿便服 @param {any} inc @param {any} T @param {string} t */
function tacUniform(inc, T, t) {
  if (!(T.school || inc.k === 'campus' || inc.k === 'schoollab' || inc.k === 'schoolfood' || /校園/.test(T.varN || '')))
    return 0;
  const m = inc.lm ? venueOf(inc) : null;
  return T.cram || /大學|研究|口試|宿舍/.test(t) || (m && m.n.includes('大學')) ? 0 : 1;
}
function tacVar(inc) {
  const T = Object.assign({}, TACK[inc.k]),
    t = tacTxt(inc);
  T.txt = t;
  for (const v of TAC_VAR[inc.k] || []) if (v[0].test(t)) Object.assign(T, v[1]);
  if (inc.k === 'forest' && inc.wf) T.fdir = inc.wf.trainDir || wfFireDir(inc); // 建物防護：林地朝向作戰圖上火的來向
  if (inc.k === 'ship') tacShipVar(inc, T);
  tacOldVar(inc, T);
  if (inc.k === 'smokerep') {
    if (inc.pm && inc.pm.real) {
      T.hoax = 0;
      T.smk = 0;
      T.vic = [0, 1];
    } else {
      T.hoax = 1;
      T.smk = 1;
    }
  }
  tacTermVar(inc, T);
  if (inc.tfl) T.f = inc.tfl; // 地標超高層（88 天際大樓、50 層大樓）
  if (mallIs(inc)) mallTac(T);
  if (inc.pm && inc.pm.tv) Object.assign(T, inc.pm.tv); // 快速戰術的指定情境（quick-tac.js）
  T.uni = tacUniform(inc, T, t);
  if (inc.train && T.home) Object.assign(T, { f: [1, 1], home: 0 }); // 訓練關卡維持單層場地
  if (inc.pm && inc.pm.secs) T.secs = inc.pm.secs;
  if (inc.train && TRAIN_LV[inc.train - 1] && TRAIN_LV[inc.train - 1].secs) {
    T.secs = TRAIN_LV[inc.train - 1].secs;
    T.trainSecs = 1;
  }
  tacRtfScale(inc, T); // 高危情境：樓層與空間隨難度複雜化（tac-rtf.js）
  return T;
}
// 此案件是否適用戰術指揮（氣爆只有建物那種報案才適用）
/** @param {Incident} inc */
const tacHas = (inc) =>
  inc.k === 'forest'
    ? !!(inc.tac || inc.train || (inc.wf && wfWuiTodo(inc.wf).length))
    : !!TACK[inc.k] && (!TACK[inc.k].only || !!tacVar(inc).ok);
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
// 玩家戰術畫面的介面狀態
// 時間尺度：場內動作（移動、氣瓶、火勢）約以 1:10 模擬（1 秒＝現實 10 秒）。
// spd 為戰術畫面開著時的時間倍率：0.2／0.3／0.5／1 分別等於現實時間的 1:2／1:3／1:5／1:10，預設 1:3
const TAC_RT = 10,
  TAC_SPDS = [0.2, 0.3, 0.5, 1];
// 顯示用：模擬秒數換算成現場時間（說明、無線電、側欄、報告一律用現場時間，和頂列「現場」時鐘一致）
// 現場經過時間：未滿 1 小時 mm:ss，滿 1 小時改 h:mm:ss（避免長時間案件出現「130:30」這種分鐘數）
function tacFmt(r) {
  r = Math.max(0, Math.round(r));
  if (r < 3600) return fmt(r);
  const h = Math.floor(r / 3600);
  return h + ':' + fmt(r - h * 3600);
}
const tacRF = (s) => tacFmt(s * TAC_RT); // 時鐘 mm:ss／h:mm:ss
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
// 文字中的「N 秒」「A～B 秒」（模擬秒）改寫成現場時間
const tacRStr = (t) =>
  String(t)
    .replace(/(\d+(?:\.\d+)?)～(\d+(?:\.\d+)?) 秒/g, (m, a, b) => {
      const x = tacRS(+a),
        y = tacRS(+b);
      return (x.split(' ')[1] === y.split(' ')[1] ? x.split(' ')[0] : x) + '～' + y;
    })
    .replace(/(\d+(?:\.\d+)?) 秒/g, (m, a) => tacRS(+a));
// 戰術畫面開著時，其他案件的時限暫停
/** @param {Incident} inc */
const tacFrozen = (inc) => TAC.open && inc.id !== TAC.id;
/** @type {TacticalUIState} */
const TAC = { open: false, id: null, sq: null, ord: null, hits: [], spd: 0.3, autoPause: true, ms: [] };
const TAC_AIR = 165; // 滿瓶可在室內作業的秒數：6.8 L、300 bar 約 2,000 L，中度作業約現場 27 分鐘，攻擊、爬樓梯時更快
/** @type {Record<string, number>} */
const TAC_LADR = { 21: 10, 31: 7 }; // 雲梯可達樓層數（出廠預設）
/** @param {Squad} q */
const tacLadMax = (q) => (q && q.vcfg && q.vcfg.ladMaxF) || TAC_LADR[q && q.code] || 7;
// 車種 → 小組類型；水庫車、指揮車、救護車不編成入室小組
// 人員能力分級：移動與動作時間 t、作業效率 w、疲勞累積 fat
// 菜鳥（僅教學）＜義消＝菜鳥（且不執行高危險任務）＜義消+（接近正職）＜正職＜特搜
const TAC_SKL = {
  rookie: { n: '菜鳥', t: 1.25, w: 0.7, fat: 1.3 },
  vol: { n: '義消', t: 1.25, w: 0.7, fat: 1.3 },
  civv: { n: '志願者', t: 1.4, w: 0.6, fat: 1.4 },
  volp: { n: '義消+', t: 1.08, w: 0.92, fat: 1.12 },
  vol_ems: { n: '鳳凰救護', t: 1.05, w: 0.95, fat: 1.1 },
  vol_resc: { n: '搜救義消', t: 1.06, w: 0.94, fat: 1.08 },
  vol_log: { n: '資通後勤', t: 1.15, w: 0.82, fat: 1.15 },
  reg: { n: '正職', t: 1, w: 1, fat: 1 },
  usar: { n: '特搜', t: 0.88, w: 1.2, fat: 0.85 },
};
const tacIsBasicVol = (q) => !!(q && (q.sk === 'vol' || q.sk === 'vol_log'));
// 熱顯像儀（TIC）：消防車上大多都有；義消與菜鳥沒有，濃煙中幾乎看不見
/** @param {Squad} q */
const tacTIC = (q) => (q && q.vcfg ? q.vcfg.ticLv > 0 : !q.vol && !q.rookie && !q.tcert && q.ty !== 'robot');
// 能見度（濃煙）對作業效率的影響：煙濃到能見度近 0 時，沒有 TIC 的小組效率大減；高解析／個人用 TIC 可進一步提升能見度
// 煙層還高（下緣在一半以上）時，蹲低就看得到地面：濃煙的影響打七折
/** @param {Squad} q @param {Cell | null} x */
const tacVisF = (q, x) => {
  if (!x) return 1;
  const s = x.lay !== undefined && x.lay > 0.5 ? x.s * 0.7 : x.s;
  if (s < 0.6) return 1;
  const lv = q && q.vcfg ? q.vcfg.ticLv : tacTIC(q) ? 1 : 0;
  const pen = lv >= 3 ? 0.03 : lv === 2 ? 0.08 : lv === 1 ? 0.15 : 0.55;
  return 1 - (pen * (s - 0.6)) / 0.4;
};
/** @param {Squad} q */
const tacSk = (q) => TAC_SKL[q.sk || (q.rookie ? 'rookie' : q.usar ? 'usar' : 'reg')];
// 義消（一般）不執行的高危險任務：深入火場、容易發生 MAYDAY（乾淨無煙空間可做初期搜索）
/** @type {Record<string, number>} */
const TAC_VOLNO = {
  attack: 1,
  search2: 1,
  carrygas: 1,
  pitchlad: 1,
  rit: 1,
  ritgo: 1,
  vvent: 1,
  hydro: 1,
  confine: 1,
  sky: 1,
  fwdgo: 1,
  roofres: 1,
  dctrl: 1,
  dcool: 1,
  veis: 1,
  npv: 1,
  vent: 1,
};
/** @type {Record<string, SquadType>} */
const TAC_SQ = {
  機: 'pump',
  43: 'resc',
  99: 'med',
  51: 'hazmat',
  11: 'pump',
  16: 'pump',
  57: 'pump',
  21: 'ladder',
  31: 'ladder',
  71: 'resc',
  搜: 'resc',
  75: 'vent',
  履: 'robot',
  艇: 'boat',
};
/** @type {Record<string, string>} */
const TAC_TYN = {
  crew: '人力組',
  med: '特搜醫療組',
  ems: '救護組',
  hazmat: '化災組',
  epa: '毒化災應變隊',
  pump: '幫浦組',
  ladder: '雲梯組',
  resc: '救助組',
  vent: '排煙組',
  robot: '機器人',
  boat: '救生艇',
};
/** @type {Record<string, string>} */
const TAC_TASK = {
  tri: '檢傷標記',
  relay: '中繼送水',
  drain: '抽水排水',
  sky: '車頂砲塔射水',
  hyd: '佔據水源',
  beat: '撲打',
  brk: '開設防火線',
  gas: '氣體偵測',
  ident: '化物辨識',
  snatch: '快速救援',
  zone: '劃設管制區',
  dike: '圍堵',
  neut: '中和／覆蓋',
  plug: '止漏',
  dress: '換裝',
  decon: '除污',
  fwdref: '前進指揮所換瓶',
  fwdgo: '前往設置前進指揮所',
  idle: '待命',
  move: '移動',
  truck: '移車',
  stand: '送水口加壓',
  hold: '守線',
  attack: '入室攻擊',
  trans: '過渡射水',
  guard: '周界防護',
  cover: '周界防護（鄰棟）',
  confine: '侷限火勢',
  search: '初期搜索',
  search2: '次級搜索',
  hsearch: '帶線搜索',
  reel: '收回水線',
  noz: '水柱⇄水霧',
  duo: '分頭作業',
  carry: '搬運傷者',
  carrygas: '搬離瓦斯桶',
  ask: '詢問民眾',
  pitchlad: '架雙節梯',
  aeriallad: '架雲梯通道',
  vent: '經窗排煙',
  hydro: '水霧排煙',
  roof: '關屋頂出入口',
  ppv: '正壓排煙',
  npv: '負壓排煙',
  vvent: '垂直排煙',
  force: '破壞進入',
  dctrl: '門控進入',
  dcool: '門控冷卻',
  veis: 'VEIS',
  overhaul: '殘火處理',
  ladder: '雲梯救援',
  master: '雲梯射水',
  roofres: '上屋頂',
  emsby: '救護待命',
  rit: 'RIT 待命',
  ritgo: 'RIT 救援',
  deesc: '言語降階',
  assess: '身體評估',
  guide: '引導移動',
  restrain: '強制約束',
  exit: '撤出',
  station: '駐守站點',
};
// 需要水線的任務
// 室外（工廠廠區、資源回收場、鐵皮屋、山林等）不叫「入室」：任務名稱改用戶外說法
/** @type {Record<string, [string, string]>} */
const TAC_OUTN = {
  attack: ['滅火攻擊', '帶水線到火點射水滅火，撲滅後自動往最近火點推進'],
  trans: ['外圍射水', '先在外圍射水壓制，再推進攻擊'],
  search: ['搜索', '快速搜索建物與周邊，找出受困者'],
  search2: ['複搜', '徹底翻找，找出初搜遺漏的受困者'],
  exit: ['撤離', '撤離危險區域'],
};
// 電梯受困沒有東西會漏，「止漏」做的是到機房斷電
/** @type {[string, string]} */
const TAC_LIFTN = [
  '電梯斷電',
  '各組｜點頂樓的電梯機房｜切斷電梯主電源、鎖定機械煞車，之後才能安全開車廂門｜沒斷電就開門可能被夾或墜落',
];
/** @type {[string, string]} */
const TAC_SHIP_COVER = [
  '冷卻船殼',
  '幫浦組、雲梯車｜在屋外就能下｜從碼頭對船殼外面射水，減慢鋼板導熱，水大多流回海裡；要冷卻鄰船請用側欄｜',
];
/** 這個現場換了說法的指令（名稱、說明），沒換就是 undefined @param {TacticalState} B @param {string} k */
const tacAltN = (B, k) =>
  !B
    ? undefined
    : B.ship && k === 'cover'
      ? TAC_SHIP_COVER
      : B.lift && k === 'plug'
        ? TAC_LIFTN
        : B.out
          ? TAC_OUTN[k]
          : undefined;
/** @param {TacticalState} B @param {string} k */
const tacTN = (B, k) => (tacAltN(B, k) || [TAC_TASK[k]])[0];
/** 小組目前任務的名稱（帶線搜索是帶著水線的初期搜索） @param {TacticalState} B @param {Squad} q */
const tacQN = (B, q) => (q.task === 'search' && q.hsr ? TAC_TASK.hsearch : tacTN(B, q.task));
/** @type {Record<string, number>} */
const TAC_WET = { dcool: 1, confine: 1, attack: 1, sky: 1, hold: 1, trans: 1, guard: 1, hydro: 1, cover: 1, master: 1 };
// 用水量較大的任務：占用兩條水線的流量
/** @type {Record<string, number>} */
const TAC_WET_HEAVY = { sky: 1 };
// 門的開關：關上的門延燒與煙的流動都大幅降低（人員通過時會打開）
/** @param {TacticalState} B @param {number} f @param {number} a @param {number} b */
const tacDK = (B, f, a, b) => f * B.W * B.W + Math.min(a, b) * B.W + Math.max(a, b);
// 門關著且確實隔絕煙熱（具通風口、玻璃窗門、被破壞的門關著也擋不住，見 tac-door.js）
/** @param {TacticalState} B @param {number} f @param {number} a @param {number} b */
const tacShut = (B, f, a, b) => tacSeal(B, f, a, b);
// 相通區塊之間沒有門的開口（含 1F 騎樓店面打通與地下開放停車場）
/** @param {TacticalState} B @param {number} a @param {number} b @param {number} [f] */
const tacOpn = (B, a, b, f) => {
  const k = Math.min(a, b) * 1000 + Math.max(a, b);
  if (B.L.op && B.L.op.has(k)) return true;
  if (f !== undefined && f === B.bf && B.L.op1 && B.L.op1.has(k)) return true;
  if (f !== undefined && f > B.bf && B.L.opF && B.L.opF[f] && B.L.opF[f].has(k)) return true;
  if (f !== undefined && f < B.bf && B.L.N[a] && B.L.N[a].nbO && B.L.N[a].nbO.includes(b)) return true;
  return false;
};
const tacRint = (a, b) => a + Math.floor(rng() * (b - a + 1));
/** @param {TacticalState} B @param {number} f @param {number} c @returns {Cell} */
const tacCel = (B, f, c) => (f === B.F && B.rfCells ? B.rfCells[c] : B.cells[f * B.W + c]);
/** @param {TacticalState} B @param {number} f */
const tacFlr = (B, f) =>
  f < 0
    ? '屋外'
    : B.ship
      ? B.ship.dk[f] || '頂甲板'
      : B.out
        ? '場區'
        : f >= B.F
          ? '屋頂'
          : f < B.bf
            ? 'B' + (B.bf - f)
            : f - B.bf + 1 + 'F';
// 房間用途：可燃物倍率 fk、搜索時間倍率 sr
/** @type {Record<string, { n: string, fk: number, sr: number }>} */
const TAC_RK = {
  bed: { n: '臥室', fk: 1, sr: 1.1 },
  living: { n: '客廳', fk: 1.1, sr: 1 },
  kitchen: { n: '廚房', fk: 1.25, sr: 0.9 },
  bath: { n: '浴室', fk: 0.35, sr: 0.5 },
  wc: { n: '廁所', fk: 0.3, sr: 0.5 },
  pantry: { n: '茶水間', fk: 0.7, sr: 0.6 },
  meet: { n: '會議室', fk: 0.9, sr: 0.8 },
  store: { n: '儲藏室', fk: 1.45, sr: 1.3 },
  ware: { n: '倉儲區', fk: 1.55, sr: 1.6 },
  dock: { n: '裝卸區', fk: 1.15, sr: 1.1 },
  office: { n: '辦公室', fk: 1, sr: 1.1 },
  ward: { n: '病房', fk: 0.9, sr: 1.1 },
  shelf: { n: '賣場', fk: 1.3, sr: 1.4 },
  machine: { n: '廠區', fk: 1.2, sr: 1.2 },
  park: { n: '停車場', fk: 1.35, sr: 1.3 },
  mech: { n: '機房', fk: 0.8, sr: 0.7 },
  shop: { n: '店面', fk: 1.2, sr: 1 },
  lobby: { n: '大廳', fk: 0.6, sr: 0.8 },
  nurse: { n: '護理站', fk: 0.8, sr: 0.6 },
  food: { n: '美食街', fk: 1.3, sr: 1.1 },
  shrine: { n: '神明廳', fk: 1.15, sr: 0.8 },
  guestrm: { n: '客房', fk: 1.1, sr: 1 },
  motoshop: { n: '機車行', fk: 1.6, sr: 1 },
  mainhall: { n: '正殿', fk: 1.3, sr: 0.9 },
  sidehall: { n: '偏殿', fk: 1.25, sr: 0.8 },
  clinic: { n: '門診', fk: 0.8, sr: 0.9 },
  act: { n: '活動室', fk: 0.9, sr: 0.9 },
  care: { n: '住房', fk: 0.9, sr: 1.2 },
  bunk: { n: '寢室', fk: 1.25, sr: 1.3 },
  stall: { n: '攤位區', fk: 1.4, sr: 1.2 },
  rack: { n: '貨架區', fk: 1.5, sr: 1.4 },
  plastic: { n: '塑膠堆', fk: 1.6, sr: 1.2 },
  paper: { n: '紙類堆', fk: 1.4, sr: 1.2 },
  metal: { n: '金屬堆', fk: 0.3, sr: 1 },
  ewaste: { n: '電子廢料', fk: 1.3, sr: 1.1 },
  drum: { n: '化學桶區', fk: 1.2, sr: 1 },
  cylz: { n: '鋼瓶區', fk: 0.6, sr: 0.8 },
  yoff: { n: '辦公室', fk: 0.9, sr: 0.9 },
  island: { n: '加油島', fk: 1.5, sr: 0.6 },
  tank: { n: '油槽區', fk: 1, sr: 0.6 },
  mart: { n: '便利商店', fk: 1.1, sr: 1 },
  grass: { n: '雜草', fk: 2, sr: 0.5 },
  reed: { n: '芒草', fk: 2.2, sr: 0.5 },
  shrub: { n: '灌木', fk: 1.6, sr: 0.6 },
  shack: { n: '鐵皮屋', fk: 1.3, sr: 1 },
  cars: { n: '停放汽車', fk: 1.2, sr: 0.6 },
  forest: { n: '林地', fk: 1.8, sr: 0.6 },
  home: { n: '民宅', fk: 1.1, sr: 1 },
  wash: { n: '洗車區', fk: 0.3, sr: 0.6 },
  ktv: { n: 'KTV 包廂', fk: 1.35, sr: 1 },
  clsrm: { n: '教室', fk: 0.9, sr: 0.9 },
  counsel: { n: '輔導室', fk: 0.85, sr: 0.8 },
  infirm: { n: '保健室', fk: 0.75, sr: 0.7 },
  dutyrm: { n: '值班／偵訊室', fk: 0.8, sr: 0.7 },
  cellrm: { n: '留置室', fk: 0.5, sr: 0.6 },
  guard: { n: '管理室', fk: 0.9, sr: 0.7 },
};
// 空間用途：同一格局的各樓層可有不同用途（地下停車場、1F 店面或大廳）；屋頂分區回傳 rfKind
/** @param {TacticalState} B @param {number} f @param {number} c */
const tacK = (B, f, c) => {
  if (f === B.F && B.rfCells && B.rfCells[c]) return B.rfCells[c].rfKind;
  const x = B.cells[f * B.W + c];
  return (x && x.k) || B.L.N[c].kind;
};
// 分戶住宅（走廊式公寓）：房間依戶分組，只有玄關所在的客廳開門到走廊
/** @type {Record<string, number>} */
const TAC_UNIT = { hifire: 1, cook: 1, hoax: 1, smoke: 1 };
/** @type {Record<string, string[]>} */
const TAC_KINDS = {
  cook: ['bed', 'living', 'kitchen'],
  hoax: ['bed', 'living', 'office', 'kitchen'],
  hifire: ['bed', 'living', 'bed', 'kitchen'],
  skyscraper: ['office', 'office', 'living'],
  hospfire: ['ward', 'ward', 'ward', 'office'],
  deptfire: ['shelf', 'shelf', 'shelf'],
  fact: ['machine', 'machine', 'store'],
  mfire: ['bed'],
  warehouse: ['rack', 'rack', 'store'],
  farmfire: ['machine', 'store'],
  tinfire: ['store', 'machine'],
  chemfire: ['machine', 'store', 'machine'],
  market: ['stall', 'stall', 'store'],
  nursing: ['care', 'care', 'care', 'living'],
  dorm: ['bunk', 'bunk', 'bunk', 'kitchen'],
  smoke: ['bed', 'living', 'bed', 'kitchen'],
  dv: ['living', 'bed', 'kitchen', 'bath'],
  campus: ['clsrm', 'counsel', 'infirm', 'office'],
  polfake: ['dutyrm', 'office', 'cellrm', 'lobby'],
  polesc: ['dutyrm', 'office', 'cellrm', 'lobby'],
};
// 樓層平面（隨機不規則）：gx/gy/gw/gh 為平面格座標；nb 為門、wl 為共用牆；
// door[side] 為該側入口在平面上的位置、ent[side] 為入口通往的節點；房間貼著外牆的方向就有對外窗（wins）
// 走廊式型態的機率（依案類）：端部梯、中央梯廳、單邊外廊、分租隔間套房、回字中庭、十字／T型、L型，
// 雙拼梯廳 point、一層四戶 quad、核心筒 core、U 型中庭 ushape（沒列到的案類一律端部梯）
const TAC_RES = {
  end: 0.15,
  center: 0.13,
  single: 0.07,
  studio: 0.14,
  ring: 0.09,
  lshape: 0.08,
  cross: 0.04,
  point: 0.14,
  quad: 0.11,
  ushape: 0.05,
};
/** 辦公、商業大樓 */
const TAC_OFW = { core: 0.34, center: 0.18, ring: 0.2, cross: 0.1, lshape: 0.1, end: 0.08 };
/** 學校：單邊外廊與 U 型居多 */
const TAC_SCHW = { single: 0.45, ushape: 0.25, lshape: 0.15, end: 0.15 };
/** 精神急症、家暴等住家現場 */
const TAC_HOMEW = { end: 0.4, center: 0.25, point: 0.35 };
const TAC_CVW = {
  hifire: TAC_RES,
  cook: TAC_RES,
  hoax: TAC_RES,
  alarm: TAC_RES,
  cookodor: TAC_RES,
  smoke: TAC_RES,
  evfire: TAC_RES,
  acfire: TAC_RES,
  solarfire: TAC_RES,
  gasblast: TAC_RES,
  skyscraper: TAC_OFW,
  height: TAC_OFW,
  scaffold: TAC_OFW,
  tactical: { end: 0.4, center: 0.3, lshape: 0.3 },
  hospfire: { cross: 0.28, ring: 0.24, ushape: 0.16, lshape: 0.14, end: 0.1, center: 0.08 },
  nursing: { cross: 0.22, lshape: 0.18, single: 0.18, ring: 0.18, ushape: 0.16, end: 0.08 },
  dorm: { studio: 0.32, single: 0.22, ushape: 0.18, lshape: 0.16, end: 0.12 },
  campus: TAC_SCHW,
  schoollab: TAC_SCHW,
};
// 房號：3F 第 2 間為 302，B1 第 2 間為 B102
const tacRm = (B, f, no) => (f < B.bf ? '0' + no : (f - B.bf + 1) * 100 + no);
const tacGd = (B, a, b) => {
  const x = B.L.N[a],
    y = B.L.N[b];
  return Math.abs(x.gx + x.gw / 2 - y.gx - y.gw / 2) + Math.abs(x.gy + x.gh / 2 - y.gy - y.gh / 2);
};
// 同層最近的符合條件節點（以平面距離計）
function tacNear(B, f, c, ok) {
  let best = null,
    bd = 99;
  for (let i = 1; i < B.W; i++) {
    const x = tacCel(B, f, i);
    if (!ok(x)) continue;
    const d = tacGd(B, c, i);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}
function tacOK(inc) {
  return tacHas(inc) && !!inc.rev && !inc.wrap;
}
// 建立建物模型；若案件已依原本的抽象進度推進，火勢依進度縮小
