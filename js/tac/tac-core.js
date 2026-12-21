// 戰術指揮：建物火災的樓層平面模型、火煙動態、小組指令與現場戰術 AI
// 每層平面相同：節點 0 是樓梯間（不燃，上下樓與出入口），中間一排走廊，走廊南北兩側各一排房間；
// 節點之間有門（人、煙、火可通過）或牆（只有火會慢慢延燒）。f=-1 代表建物外
'use strict';
// 可進入戰術指揮的案類：樓層數、格局（house 透天、corridor 走廊式、open 開放賣場／廠房）、每排空間數、樓梯座數
// b：有地下一層（B1）的機率
/** @type {Record<string, any>} */
const TACK = {
  mfire: { f: [2, 4], lay: 'house', k: [1, 1], b: 0 },
  hifire: { f: [7, 10], lay: 'corridor', k: [3, 4], b: 0.6 },
  fact: { f: [1, 2], lay: 'open', k: [3, 3], st: 1, b: 0.3 },
  deptfire: { f: [5, 7], lay: 'open', k: [3, 4], st: 2, b: 0.7, spk: 1 },
  skyscraper: { f: [11, 14], lay: 'corridor', k: [3, 3], b: 0.8, spk: 1 },
  hospfire: { f: [4, 6], lay: 'corridor', k: [4, 4], b: 0.5 },
  // 煮食不慎：公寓或透天的廚房起火；誤報謊報：沒有火，查證報案的樓層
  cook: { f: [3, 7], lay: 'corridor', k: [2, 3], b: 0, cook: 1 },
  hoax: { f: [3, 8], lay: 'corridor', k: [3, 3], b: 0.3, hoax: 1 },
  // 工廠類：倉庫、農地工廠、鐵皮屋、化工廠、傳統市場（開放廠區，可燃物多）
  warehouse: { f: [1, 2], lay: 'open', k: [3, 4], st: 1, b: 0, vic: [0, 1] },
  farmfire: { f: [1, 1], lay: 'open', k: [2, 3], st: 1, b: 0, vic: [0, 1], thin: 1 },
  tinfire: { f: [1, 2], lay: 'open', k: [1, 2], st: 1, b: 0, vic: [0, 1], thin: 1 },
  chemfire: { f: [1, 2], lay: 'open', k: [3, 4], st: 1, b: 0, vic: [0, 2], gas: 0.8 },
  market: { f: [1, 2], lay: 'open', k: [3, 4], st: 1, b: 0.3, vic: [0, 2], gas: 0.7, secs: 'dualbld' },
  // 機構類：養護機構（臥床住民）、外籍移工宿舍（鐵皮隔間、防火門常被拆）
  nursing: { f: [2, 4], lay: 'corridor', k: [3, 4], b: 0, vic: [1, 2], bed: [3, 6], spk: 1, staff: 1 },
  dorm: { f: [2, 4], lay: 'corridor', k: [3, 4], b: 0, vic: [2, 5], thin: 1, poor: 0.7 },
  // 地下室濃煙：地下停車場起火
  smoke: { f: [3, 7], lay: 'corridor', k: [3, 3], b: 1, bas: 1, vic: [0, 2] },
  // 離火未熄：屋主不在、戶門上鎖，廚房悶燒（缺氧，開門可能爆燃）
  cookodor: { f: [3, 7], lay: 'corridor', k: [3, 3], b: 0, cook: 1, away: 1, unit: 1 },
  // 住警器響：多半誤報；依報案內容可能是小火悶燒或獨居長者倒地
  alarm: { f: [3, 7], lay: 'corridor', k: [3, 3], b: 0, hoax: 1, unit: 1 },
  // 停電疑似火警：多數為備用發電機白煙（查證無火），少數為蠟燭／延長線／復電真火警
  smokerep: { f: [2, 4], lay: 'house', k: [1, 1], b: 0, hoax: 1 },
  // 電動車／儲能：鋰電池熱失控，撲滅後容易復燃
  evfire: { f: [4, 7], lay: 'corridor', k: [3, 3], b: 1, bfN: 1, ofB: 0, unit: 1, li: 1, vic: [0, 1] },
  // 冷氣室外機：火在外牆，經窗戶燒進室內並往上層延燒
  acfire: { f: [4, 8], lay: 'corridor', k: [3, 3], b: 0, unit: 1, ext: 1, vic: [0, 1] },
  // 太陽能板屋頂：火在屋頂，往頂樓延燒；電力公司斷電前只能水霧遠距射水
  solarfire: { f: [1, 1], lay: 'open', k: [2, 3], st: 1, b: 0, roofF: 1, vic: [0, 0], kinds: ['rack', 'store'] },
  // 氣爆（建物）：1F 炸毀成瓦礫，瓦斯持續供氣
  gasblast: { f: [4, 7], lay: 'corridor', k: [3, 3], b: 0, unit: 1, blast: 1, only: 1, vic: [2, 4] },
  // 室外場景：資源回收場、加油站（場區平面、風向、飛火、化學桶與油料外洩）
  wastefire: { f: [1, 1], lay: 'yard', yard: 'waste', k: [3, 4], b: 0, out: 1, vic: [0, 1] },
  gasstn: { f: [1, 1], lay: 'yard', yard: 'gas', k: [3, 3], b: 0, out: 1, vic: [0, 1] },
  // 雜草火：空地或河堤草地，燒得快、順風擴大，可撲打、開設防火線
  grassfire: { f: [1, 1], lay: 'yard', yard: 'grass', k: [3, 4], b: 0, out: 1, wild: 1, vic: [0, 0] },
  // 山林火警的建物防護：作戰圖上火線逼近民宅時，就地守住聚落（林地邊緣、防禦空間、民宅、道路）
  forest: { f: [1, 1], lay: 'yard', yard: 'wui', k: [3, 4], b: 0, out: 1, wild: 1, wui: 1, vic: [0, 2] },
  // 精神急症與 CIT 危機處置（含既有 8 類中高度契合案件＋家暴／親密關係衝突＋校園情緒危機）
  psych: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  crisis: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  suicall: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  selfharm: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  overdose: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  hypervent: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  drunk: { f: [1, 1], lay: 'yard', yard: 'road', k: [3, 3], out: 1, nofire: 1, sc: 'psych', vic: [0, 0] },
  polfake: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  polesc: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  dv: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  campus: { f: [2, 3], lay: 'corridor', k: [2, 3], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
};
const TAC_CIT_KINDS = new Set([
  'psych',
  'crisis',
  'suicall',
  'selfharm',
  'overdose',
  'hypervent',
  'drunk',
  'polfake',
  'polesc',
  'dv',
  'campus',
]);
/** @param {string} k */
const tacIsCitKind = (k) => TAC_CIT_KINDS.has(k);
// 依報案內容調整建物：地下室層數、起火樓層與空間、建物型態
/** @type {Record<string, Array<[RegExp, Record<string, any>]>>} */
const TAC_VAR = {
  smoke: [
    [/B2/, { bfN: 2, ofB: 0 }],
    [/B1/, { bfN: 1 }],
    [/電箱/, { ofK: 'mech' }],
  ],
  deptfire: [
    [/地下停車場/, { bfN: 1, ofB: 0 }],
    [/美食街/, { food: 1 }],
  ],
  hospfire: [
    [/地下室配電室/, { bfN: 1, ofB: 0, ofK: 'mech' }],
    [/五樓/, { ofF: 4, f: [5, 6] }],
  ],
  evfire: [
    [
      /工廠/,
      { lay: 'open', k: [2, 3], st: 1, f: [1, 2], b: 0, bfN: 0, ofB: undefined, unit: 0, kinds: ['machine', 'store'] },
    ],
  ],
  solarfire: [[/公寓/, { lay: 'corridor', f: [3, 6], k: [3, 3], st: 0, unit: 1, kinds: null }]],
  alarm: [
    [/燒焦味/, { hoax: 0, cook: 1, away: 1 }],
    [/沒看到煙/, { hoax: 0, nofire: 1, elder: 1 }],
    [/煎魚/, { smk: 1 }],
  ],
  smokerep: [[/騎樓|店家|頂樓|樓下|隔壁/, { f: [3, 5], lay: 'corridor', k: [2, 2], unit: 1 }]],
  gasblast: [
    [/公寓/, { ok: 1 }],
    [
      /街道|路面/,
      { ok: 1, lay: 'yard', yard: 'sink', out: 1, sc: 'sink', f: [1, 1], k: [3, 3], unit: 0, blast: 0, street: 1 },
    ],
  ],
  gasstn: [
    [/服務區|國道|大貨車|聯結車/, { gvar: 'svc' }],
    [/市區|巷口|路口/, { gvar: 'city' }],
  ],
  wastefire: [
    [/堆置場|悶燒/, { wvar: 'dump' }],
    [/回收場|鋼瓶/, { wvar: 'yard' }],
  ],
  chem: [
    [/槽車/, { yard: 'road', sc: 'tanker', k: [3, 3] }],
    [/桶子/, { cvar: 'drum' }],
  ],
  collapse: [
    [/三合院/, { lay: 'house', f: [1, 1] }],
    [/拆房子/, { f: [2, 3] }],
  ],
  height: [[/三樓/, { f: [4, 6], ofF: 2 }]],
  balcony: [[/三樓/, { f: [4, 7], ofF: 2 }]],
  hiway: [[/高架/, { via: 1 }]],
  kayak: [
    [/溪|泛舟|下游/, { wv: 'river' }],
    [/潟湖|湖|水庫/, { wv: 'lake' }],
  ],
  foodpois: [
    [/流水席|辦桌|婚宴/, { varN: '廟口流水席會場', fpN: '廟口流水席' }],
    [/運動會|園遊會|學生/, { varN: '校園運動會場', fpN: '運動會便當' }],
  ],
  grassfire: [[/河堤/, { river: 1 }]],
  // 報案內容決定現場：月台／平交道／軌道旁；輕軌路口；演唱會散場出口／跨年廣場；道路上的大量傷病患改為車禍現場
  train: [
    [/月台/, { mrt: 1, tra: 1 }],
    [/平交道/, { rvar: 'cross' }],
    [/鐵軌旁/, { rvar: 'line' }],
  ],
  transit: [[/路口|機車/, { mrt: 0, lrt: 1, rvar: 'cross' }]],
  crowd: [
    [/演唱會|散場|樓梯口/, { pvar: 'stadium' }],
    [/跨年|晚會/, { pvar: 'crowd' }],
  ],
  lonewolf: [
    [/車站|捷運/, { kinds: ['lobby', 'lobby', 'shop', 'food', 'store'] }],
    [/百貨/, { kinds: ['shop', 'shelf', 'food', 'lobby', 'office'] }],
    [/市集|市場/, { kinds: ['stall', 'stall', 'food', 'store', 'lobby'] }],
  ],
  mci: [
    [/遊覽車/, { yard: 'hwy', sc: 'mvc', mci: 0, nv: [2, 3], bus: 1 }],
    [/對撞|追撞/, { yard: 'hwy', sc: 'mvc', mci: 0, nv: [3, 5], city: 1 }],
  ],
  ship: [
    [/漁船/, { f: [2, 2], k: [2, 2] }],
    [/貨船|貨輪/, { f: [4, 5], k: [3, 4] }],
  ],
  psych: [
    [
      /路口|車道|街頭/,
      { f: [1, 1], lay: 'yard', yard: 'road', k: [3, 3], out: 1, nofire: 1, sc: 'psych', vic: [0, 0] },
    ],
    [/頂樓|欄杆/, { f: [4, 6], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] }],
  ],
  crisis: [[/頂樓|欄杆/, { f: [4, 6], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] }]],
  campus: [
    [/頂樓/, { f: [3, 4], lay: 'corridor', k: [2, 3], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] }],
    [/宿舍/, { f: [2, 3], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] }],
  ],
};
/** @param {Incident} inc */
const tacTxt = (inc) => {
  const sc = inc.pm && inc.pm.sc;
  return Array.isArray(sc) ? sc.slice(0, 2).join(' ') : '';
};
/** @param {Incident} inc */
function tacVar(inc) {
  const T = Object.assign({}, TACK[inc.k]),
    t = tacTxt(inc);
  T.txt = t;
  for (const v of TAC_VAR[inc.k] || []) if (v[0].test(t)) Object.assign(T, v[1]);
  if (inc.k === 'forest' && inc.wf) T.fdir = inc.wf.trainDir || wfFireDir(inc); // 建物防護：林地朝向作戰圖上火的來向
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
  if (inc.tfl) T.f = inc.tfl; // 地標超高層（88 天際大樓、50 層大樓）
  if (inc.pm && inc.pm.secs) T.secs = inc.pm.secs;
  if (inc.train && typeof TRAIN_LV !== 'undefined' && TRAIN_LV[inc.train - 1] && TRAIN_LV[inc.train - 1].secs) {
    T.secs = TRAIN_LV[inc.train - 1].secs;
    T.trainSecs = 1;
  }
  if (typeof tacRtfScale === 'function') tacRtfScale(inc, T); // 高危情境：樓層與空間隨難度複雜化（tac-rtf.js）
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
const TAC_AIR = 110; // 滿瓶可在室內作業的秒數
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
// 入室對話泡泡（臨場感）：同一組至少間隔 12 秒
/** @type {Record<string, string[]>} */
const TAC_SAY = {
  search: [
    '有人嗎？我們是消防隊的！',
    '消防隊！有人聽得到嗎？',
    '出個聲音！我們來救你了！',
    '有沒有人？敲牆壁讓我們知道！',
    '逐間搜索中，床下衣櫃都確認一下！',
    '有人在裡面嗎？聽到請大聲喊！',
  ],
  search2: ['次級搜索複查中，死角全部再確認！', '再翻一次床底跟浴室，確保無人遺漏！', '本區二次清查，確認沒有受困者！'],
  attack: [
    '開水！',
    '水線往前推！',
    '溫度很高，壓低身體！',
    '注意頭上！',
    '火點在前面，射水！',
    '點射壓制煙層，再對火基灌水！',
    '瞄子手穩住，後面跟緊水帶！',
  ],
  found: ['找到人了！', '這裡有人！準備搬運！', '接觸受困者，立即確認意識與呼吸！', '發現民眾一名，馬上帶他撤出！'],
  stair: [
    '上樓，注意腳步。',
    '梯間視野清楚，加快速度。',
    '保持隊形上樓！',
    '樓梯間暢通，往上推進。',
    '穩步上樓，注意轉角！',
  ],
  stairSmoke: [
    '樓梯間有煙，跟緊！',
    '梯間開始蓄煙，壓低重心！',
    '煙往樓梯竄上來了，貼牆走！',
    '梯間能見度變差，保持接觸！',
  ],
  // 各任務的對話泡泡：看畫面就知道這組在做什麼
  vent: [
    '固定窗打不開，破窗！注意玻璃！',
    '窗框受熱卡死了，改破窗排煙！',
    '窗戶打掉了，熱煙往外排！',
    '擊破窗面，注意下方有無人員！',
  ],
  ventOpen: [
    '推開窗戶，熱煙往外排！',
    '開窗建立排煙口，注意風向！',
    '窗戶打開了，視線清楚多了！',
    '能推開就先開窗，不必硬破！',
  ],
  ventClean: [
    '推開窗戶通風，加速氣體散逸！',
    '開窗換氣，注意風向！',
    '窗戶打開了，空氣開始流通！',
    '建立自然通風開口，確認氣體濃度！',
  ],
  npv: ['排風機架好了，開！', '煙往窗外抽，注意線路！', '負壓抽風運轉中，封緊周邊縫隙！'],
  ppv: [
    '送風機就位，開機！',
    '出風口開了沒？確認一下！',
    '正壓送風角度調好，先把門口封住！',
    '確認進風與排煙流道再加壓！',
  ],
  hydro: ['水霧打出去，把煙帶走！', '開花瞄子，對著窗口！', '噴霧距窗口一公尺，拉動氣流排煙！'],
  vvent: ['屋頂開孔！注意腳下！', '電鋸切下去，熱氣出來了！', '注意屋頂承重，切開方形排煙口！'],
  roof: ['屋頂門開了！', '樓梯間的煙往上走了！', '頂樓門已開啟，梯間煙流往上排！'],
  roofClean: ['屋頂出入口已開啟！', '已開啟頂樓門扇，動線暢通！'],
  overhaul: [
    '天花板拉下來看看！',
    '這裡還有餘燼，澆一下！',
    '翻開沙發，底下還在冒煙！',
    '牆裡面摸起來還很燙！',
    '用熱顯像儀再掃一遍熱點！',
    '木作夾層悶燒，全部扒開降溫！',
  ],
  confine: ['守住這裡，別讓火過來！', '牆面打濕，擋住延燒！', '把通道壓住，不讓火勢竄過分隔！'],
  guard: ['防護水線就位，掩護前方小組！', '守住這個開口，有異常馬上回報！'],
  hold: ['水線守著，有狀況回報！', '火熄了，持續觀察！', '警戒中，隨時準備再射水！'],
  force: ['破門器！一、二、三！', '鎖頭很硬，換油壓剪！', '門開了，注意回燃！', '門扇控制住，開門前先看煙流！'],
  forceClean: [
    '破門器就位，一、二、三！',
    '鎖頭很硬，換油壓剪開鎖！',
    '門打開了，確認屋內安全！',
    '門鎖解除，進入查看裡面狀況！',
  ],
  dctrl: ['門慢慢開，先看煙！', '門控住，不要讓空氣灌進去！', '先測門溫，水線備妥再開縫！'],
  carry: [
    '抬穩！往樓梯走！',
    '撐著點，我們帶你出去！',
    '注意頭，低一點！',
    '腳步配合好，一、二、三起！',
    '快到出口了，再堅持一下！',
  ],
  carrygas: ['瓦斯閥關好了，抱起來撤出！', '這桶很重，小心腳步往外搬！', '桶身降溫確認，移往屋外通風處！'],
  exit: ['撤出！跟著水帶走！', '往出口方向，保持接觸！', '沿水帶後撤，清點隊員人數！'],
  exitNoLine: ['撤出至屋外安全區！', '人員集結往出口移動！', '依原動線撤離，確認隊員都在！'],
  gas: [
    '偵測器讀數上來了！',
    'O₂ 偏低，注意！',
    '量測中，大家先別動！',
    '五用氣體偵測器持續監控 LEL 與 CO！',
    '確認氣體濃度變化，保持通風！',
  ],
  ladder: ['梯子架好了，往窗口！', '窗邊有人嗎？我們在外面！', '梯身穩固，扶緊慢慢出來！'],
  master: ['雲梯瞄子對準窗口！', '水柱打進去了！', '高空射水壓制，地面注意掉落物！'],
  sky: ['砲塔對準窗口，開水！', '大流量壓下去！', '高壓砲塔持續壓制高樓火舌！'],
  trans: ['從窗口先打一波！', '打天花板，降溫！', '先別進去，外面先壓！', '外攻降溫先做足，減少入室風險！'],
  cover: ['鄰棟外牆打濕！', '別讓火過去隔壁！', '佈設水幕防護相鄰建物！'],
  relay: ['中繼送水，加壓中！', '水壓上來了沒？', '確認進水與出水壓力穩定！'],
  stand: ['送水口接好了，加壓！', '各樓層出水口可以用了！', '連結送水管雙口加壓中！'],
  rit: ['RIT 待命，裝備檢查！', '隨時準備進去救人！', '快充管與擔架備妥，緊盯無線電！'],
  ritgo: ['RIT 出發！救人！', '跟著 PASS 警報聲找！', '定位到隊員位置，準備接氣拖出！'],
  shore: ['支撐架起來，慢慢頂！', '這裡會塌，先撐住！', '確認支撐基座穩固再推進！'],
  plug: ['止漏中，不要用工具敲！', '閥門關緊了沒？', '防爆工具封堵中，注意上風方向！'],
  ident: ['看一下標示，聯合國編號！', '偵檢中，保持上風處！', '比對物質安全資料表，確認防護等級！'],
  roofres: ['屋頂的民眾，跟我們走！', '一個一個來，扶好欄杆！', '別擠，確認梯間安全再帶下去！'],
  beat: ['吹葉機把火勢壓回去！', '背負水袋壓制火線！', '火線往這邊來了，快撲滅！', '把周圍枯草打濕，截斷延燒！'],
  brk: ['防火線再寬一點！', '雜草清掉！', '開闢阻隔帶，防止山火跳躍！'],
  drain: ['抽水幫浦啟動！水位開始降了！', '排水管架穩，加速抽除積水！', '確認抽水口沒被雜物塞住！'],
  decon: ['除污，手舉起來轉一圈！', '防護衣脫下來放這裡！', '沖洗徹底，避免二次污染！'],
  dcool: ['開門、短射、關門！', '隔壁還在燒，守住這扇門！', '門把很燙，再冷卻一輪！', '不要進去，從門口打！'],
  veis: ['關門！先隔離！', '床下、衣櫃都要翻！', '窗口是我們的出口！', '房門關好了，快搜！'],
  dpulse: ['開門！短點射！', '關門！再一次！', '門後還很熱，再冷卻一輪！', '打煙層，短促一點！', '開——射——關！'],
  csweep: ['沒有門，先掃射天花板！', '先把上方掉落物打下來！', '掃天花板確認頭頂安全再進！'],
  smoke: ['什麼都看不到，沿牆走！', '能見度零，保持接觸！', '手搭肩膀別走散，用熱顯像儀看路！'],
  pitchlad: ['雙節梯架穩，確認仰角！', '梯腳固定，鐵窗剪除開通！', '確保架梯點堅實，準備爬梯入室！'],
  aeriallad: ['雲梯靠抵窗沿，注意穩定！', '剪除鐵窗，高空固定出入口就位！', '籃框就位，窗邊民眾別緊張！'],
  escort: [
    '民眾跟緊我們，往無煙方向下樓！',
    '別慌，扶好扶手跟著我們走！',
    '跟著我走安全路線出去！',
    '小心台階，低頭跟我走！',
  ],
  escortClean: ['別緊張，跟著我們往屋外安全區走！', '慢慢走沒關係，我扶著你出去！', '小心腳步，我們帶你去外面休息！'],
  buddy: ['共生面罩戴穩，跟著我通過濃煙！', '深呼吸別慌，共用氣瓶快出去！', '氣瓶耗很快，加快腳步離開濃煙區！'],
  stab: ['輪擋墊塊就位，先把車體穩固！', '斷電拔鑰匙，確認安全氣囊未爆！', '支撐桿架好，車身不動了再破壞！'],
  extr: ['油壓撐開器就位，撐開門框！', '保護傷患遮擋玻璃，剪斷 B 柱！', '空間清出來了，準備上頸圈長背板！'],
  care: ['確認呼吸脈搏，準備檢傷處置！', '先止血包紮，持續監測血氧！', '別怕，救護人員已經在你旁邊了！'],
  locate: ['聽聲辨位，大聲呼喊確認方位！', '熱顯像儀掃描，尋找受困熱源！'],
  bsrch: ['聲納與水面搜索同步展開！', '注意水流與暗流，擴大搜救半徑！'],
  throw: ['拋繩袋準備，抓住浮繩別放手！', '抓緊救生圈，我們慢慢把你拉回來！'],
  trv: ['架設繩索系統，確認主副確保！', '橫渡架設穩固，注意邊坡碎石！'],
  rtf: ['跟隨警方掩護推進暖區！', '快速檢傷止血，立即打包後送！', '警方控場中，注意周邊動態！'],
  deesc: [
    '慢慢深呼吸，我們是消防救護人員，不是來抓你的。',
    '你現在很安全，慢慢說，我在聽。',
    '我們先坐下來聊一下，不會勉強你。',
    '語氣放緩，保持兩公尺安全距離。',
    '我看到你現在很難受，不急，我們一起想辦法。',
    '沒人會強迫你，先告訴我你最擔心什麼？',
    '聲音放輕，給他一點空間喘口氣。',
  ],
  assess: [
    '量一下血氧和血糖，排除身體不適。',
    '檢查瞳孔與意識定向感，確認強制就醫要件。',
    '評估完畢，確認生命徵象與認知狀態。',
    '我們會同衛生局公衛師一起評估是否需要送醫。',
    '先幫你量個血壓跟血糖，確認身體有沒有不舒服。',
  ],
  guide: [
    '麻煩先移步到旁邊空間，避免刺激現場。',
    '請跟我到這邊來，我們保持一點距離。',
    '慢慢走沒關係，我陪你往外面走。',
    '先到旁邊安靜一點的地方談，好不好？',
    '辛苦了，這邊先交給現場人員一對一溝通。',
  ],
  restrain: [
    '保護性約束準備，注意關節與呼吸道！',
    '固定四肢，保護頭部，不要壓迫胸口！',
    '約束完成，確認末梢循環與呼吸通暢！',
    '這是保護你的安全，不會傷害你，放輕鬆！',
  ],
};
/** @param {Squad} q @param {string} k */
function tacSay(q, k) {
  if (q.sayT && S.t - q.sayT < 12) return;
  const a = TAC_SAY[k];
  if (!a || !a.length) return;
  q.sayT = S.t;
  q.say = { s: a[Math.floor(rng() * a.length)], t: performance.now() };
}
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
  carry: '搬運傷者',
  carrygas: '搬離瓦斯桶',
  pitchlad: '架雙節梯',
  aeriallad: '架雲梯通道',
  vent: '經窗排煙',
  hydro: '水霧排煙',
  roof: '屋頂排煙',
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
  roofres: '屋頂救援',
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
/** @param {TacticalState} B @param {string} k */
const tacTN = (B, k) => (B && B.out && TAC_OUTN[k] ? TAC_OUTN[k][0] : TAC_TASK[k]);
/** 小組目前任務的名稱（帶線搜索是帶著水線的初期搜索） @param {TacticalState} B @param {Squad} q */
const tacQN = (B, q) => (q.task === 'search' && q.hsr ? TAC_TASK.hsearch : tacTN(B, q.task));
/** @type {Record<string, number>} */
const TAC_WET = { dcool: 1, confine: 1, attack: 1, sky: 1, hold: 1, trans: 1, guard: 1, hydro: 1, cover: 1, master: 1 };
// 用水量較大的任務：占用兩條水線的流量
/** @type {Record<string, number>} */
const TAC_WET2 = { sky: 1 };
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
  if (f !== undefined && f < B.bf && B.L.N[a] && B.L.N[a].nbO && B.L.N[a].nbO.includes(b)) return true;
  return false;
};
const tacRint = (a, b) => a + Math.floor(rng() * (b - a + 1));
/** @param {TacticalState} B @param {number} f @param {number} c @returns {Cell} */
const tacCel = (B, f, c) => (f === B.F && B.rfCells ? B.rfCells[c] : B.cells[f * B.W + c]);
/** @param {TacticalState} B @param {number} f */
const tacFlr = (B, f) =>
  f < 0 ? '屋外' : B.out ? '場區' : f >= B.F ? '屋頂' : f < B.bf ? 'B' + (B.bf - f) : f - B.bf + 1 + 'F';
// 房間用途：可燃物倍率 fk、搜索時間倍率 sr
/** @type {Record<string, { n: string, fk: number, sr: number }>} */
const TAC_RK = {
  bed: { n: '臥室', fk: 1, sr: 1.1 },
  living: { n: '客廳', fk: 1.1, sr: 1 },
  kitchen: { n: '廚房', fk: 1.25, sr: 0.9 },
  bath: { n: '浴室', fk: 0.35, sr: 0.5 },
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
// 走廊式型態的機率（依案類）：端部梯、中央梯廳、單邊外廊、分租隔間套房、回字中庭、十字／T型、L型
const TAC_RES = { end: 0.22, center: 0.2, single: 0.08, studio: 0.2, ring: 0.14, lshape: 0.1, cross: 0.06 };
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
  skyscraper: { center: 0.35, ring: 0.3, cross: 0.15, lshape: 0.12, end: 0.08 },
  hospfire: { cross: 0.4, ring: 0.22, lshape: 0.18, end: 0.12, center: 0.08 },
  nursing: { cross: 0.3, lshape: 0.25, single: 0.22, ring: 0.13, end: 0.1 },
  dorm: { studio: 0.42, single: 0.26, lshape: 0.18, end: 0.14 },
};
// 初期搜索完成：每名受困者有一定機率被漏掉（煙越濃越容易漏），留給次級搜索
/** @param {TacticalState} B @param {Cell} x @param {number} extra */
function tacPrim(B, x, extra) {
  x.sl = Math.max(x.sl, 1);
  x.srch = 1;
  x.ps = Math.max(x.ps || 0, x.s + extra);
  const clear = !x.rub && x.s < 0.15 && (B.out || (B.T && B.T.nofire));
  const hd = x.ty === 'room' ? TAC_HIDE[tacK(B, x.f, x.c)] || 0 : 0;
  let m = 0;
  if (!clear) for (let i = 0; i < x.vic - (x.bedv || 0); i++) if (rng() < 0.08 + 0.25 * x.s + hd + extra) m++;
  x.vic -= m;
  x.hid += m;
}
// 經窗排煙是否需要破壞（開窗為主、破壞為輔）：自外側雲梯／VEIS、固定幕牆窗、卡死或受高溫變形龜裂才改採破窗
/** @param {TacticalState} B @param {Cell | null} x @param {boolean | number} [ext] */
const tacWinBreakNeed = (B, x, ext) => !!(ext || !x || x.wFix || x.wcr || x.h >= 0.55);
// 打開窗戶（開窗或破窗）：缺氧的悶燒火場突然開口，可能發生爆燃（Backdraft）
/** @param {Incident} inc @param {TacticalState} B @param {Cell} x @param {string} cs @param {string} [how] */
function tacOpenWin(inc, B, x, cs, how) {
  if (x.v) return;
  x.v = 1;
  x.vHow = how || 'break';
  tacSfx(B, x.vHow === 'open' ? 'openW' : 'forceW');
  if (tacVL(x)) tacBackdraft(inc, B, x, 1, '開口瞬間');
  else tacEarlyVent(inc, B, x);
}
// 火場單發音效：只在玩家正看著這個戰術畫面時發聲（不用模擬亂數，不影響結果）
/** @type {Record<string, (a?: boolean) => void>} */
const TAC_SFX = {
  glassB: () => sfxGlassBurst(),
  forceW: () => sfxForceWin(),
  openW: () => sfxOpenWin(),
  forceD: (a) => sfxForceDoor(a),
  saw: () => sfxCutSaw(),
  fo: () => sfxFlashover(),
  bd: () => sfxBackdraft(),
  ambOpen: () => sfxAmbDoor(true),
  ambClose: () => sfxAmbDoor(false),
  doorOpen: () => sfxDoorOpen(),
  dpulse: () => sfxDoorPulse(TAC_DP.open),
};
/** @param {TacticalState} B @param {string} k @param {boolean} [a] */
function tacSfx(B, k, a) {
  if (typeof TAC === 'undefined' || !TAC.open || TAC.B !== B || typeof sfxGlassBurst !== 'function') return;
  const fn = TAC_SFX[k];
  if (fn) fn(a);
}
// 通風控制燃燒（悶燒缺氧）：突然進氣會爆燃
/** @param {Cell} x */
const tacVL = (x) => x.o2 < 13.5 && x.h > 0.2 && x.s > 0.6 && !x.wet;
// 爆燃（Backdraft）：dmg 為對附近小組的傷害倍率（門控開門較輕）；extra 小組為開門的小組（站在門口也會受傷）
/** @param {Incident} inc @param {TacticalState} B @param {Cell} x @param {number} dmg @param {string} [how] @param {Squad} [extra] */
function tacBackdraft(inc, B, x, dmg, how, extra) {
  x.h = 1;
  x.fl = 1;
  x.char = Math.max(x.char || 0, 0.72);
  x.soot = Math.max(x.soot || 0, 0.85);
  tacSfx(B, 'bd');
  radio(inc, '安全官', tacNm(B, x.f, x.c) + (how || '') + '發生爆燃（Backdraft）！');
  B.bdN = (B.bdN || 0) + 1;
  tacEvt(inc, B, 'danger', tacNm(B, x.f, x.c) + '爆燃（Backdraft）', 1);
  for (const q of B.sq) {
    const near = q === extra || (tacIn(q) && q.f === x.f && (q.c === x.c || B.L.N[x.c].nb.includes(q.c)));
    if (near && q.ty !== 'robot' && !q.down) {
      const hm = typeof tacHelmetDmgMult === 'function' ? tacHelmetDmgMult(q) : 1;
      q.hp = Math.max(0.15, q.hp - 0.35 * dmg * hm);
      if (q.hp < 0.3) tacDown(inc, B, q, '遭遇爆燃');
    }
  }
}
// 開門進入某空間：破壞進入（門的開關不受控制，大量新鮮空氣湧入）在悶燒缺氧的空間很容易爆燃；
// 門控進入（控制門的開度、慢慢開、先觀察煙況與射水）較慢，但不容易爆燃、受傷也較輕
/** @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {Cell | null} x @param {string} mode */
function tacDoorIn(inc, B, q, x, mode) {
  if (!x || !tacVL(x)) return;
  if (mode === 'dctrl') {
    if (rng() < 0.12) tacBackdraft(inc, B, x, 0.4, '門控開門時', q);
    else if (!x.dcw) {
      x.dcw = 1;
      radio(inc, q.cs, '門控開門，' + tacNm(B, x.f, x.c) + '煙往內吸、門縫冒黑煙，悶燒缺氧！控制開度、先射水降溫。');
    }
  } else if (rng() < (mode === 'panel' ? 0.75 : 0.6)) {
    tacBackdraft(inc, B, x, mode === 'panel' ? 1.15 : 1, mode === 'panel' ? '破開門板瞬間' : '破門瞬間', q);
  }
}
// 過早排煙：火點還沒有水線壓制就開口或送風，給火充足的氧氣，火勢變大、更難撲滅
/** @param {Incident} inc @param {TacticalState} B @param {Cell} x */
function tacEarlyVent(inc, B, x) {
  const covered = B.sq.some(
    (q) =>
      q.line &&
      q.f === x.f &&
      (q.c === x.c || B.L.N[x.c].nb.includes(q.c)) &&
      (q.task === 'attack' || q.task === 'hold'),
  );
  if (x.h < 0.45 || x.wet || covered) return;
  if (!B.viol.earlyV) {
    B.viol.earlyV = 1;
    tacEvt(inc, B, 'warn', '過早排煙：' + tacNm(B, x.f, x.c) + '火點尚無水線就開口');
  }
  radio(inc, '安全官', '注意：' + tacNm(B, x.f, x.c) + '還沒有水線壓制就開口排煙，火勢會因進氣變大！');
}
// 入口或房門的開門方式：指定任務優先，其餘依 ROE（預設破壞進入）
/** @param {TacticalState} B @param {Squad} q */
const tacEntryMode = (B, q) =>
  q.task === 'dctrl'
    ? 'dctrl'
    : q.task === 'force'
      ? 'force'
      : B.roe || (typeof tacRoe === 'function' ? tacRoe(B).entryMode : 'force');
// 對外窗戶狀態：無（沒有對外窗或地下室）／已開窗／已破窗或受熱爆裂／部分破損（受高溫龜裂）／完整（可開啟或固定窗）
/** @param {TacticalState} B @param {Cell} x @param {LayoutNode} n */
function tacWinSt(B, x, n) {
  if (!n.win || x.f < B.bf) return ['無', '#9d9a92'];
  if (x.v) return x.vHow === 'open' ? ['已開窗（排煙開口）', '#7cc9a0'] : ['已破窗／破裂（開口）', '#ff8a5a'];
  if (x.wcr) return ['部分破損（受熱龜裂）', '#e9a13b'];
  if (x.wFix) return ['完整（固定窗／需破壞）', '#7db3e8'];
  return ['完整（可開啟）', '#7db3e8'];
}
// 空間參數（換算成實際單位顯示）：溫度 °C、能見度 m、燃燒面積 ㎡、含氧量 %
function tacParam(B, x) {
  const n = B.L.N[x.c],
    area = Math.round(n.gw * n.gh * 25);
  // temp：煙層（天花板附近）溫度，火勢強度的主要指標；tlow：腰部（約 1 公尺，人員蹲低前進的高度）溫度，
  // 煙層越低越接近煙層溫度（閃燃時整個空間都是高溫）；露天沒有煙層，就是火焰附近的溫度
  const temp = Math.round(
      Math.max(25 + x.h ** 1.15 * 870, 25 + (x.gh || 0) * 580, 25 + x.s * 180, 25 + (x.rad || 0) * 230),
    ),
    lay = tacLayV(x);
  const tlow = tacOpenAir(B, x)
    ? temp
    : Math.round(25 + (temp - 25) * (x.fl ? 0.9 : 0.12 + 0.75 * Math.pow(1 - lay, 1.5)));
  const vis = x.s < 0.02 ? 30 : Math.max(0.2, 30 * (1 - x.s) ** 2.6);
  return {
    temp,
    tlow,
    vis: vis >= 10 ? Math.round(vis) : +vis.toFixed(1),
    area,
    burn: x.h > 0.05 && x.fu > 0 ? Math.min(area, Math.round(area * Math.min(1, x.h * 1.25))) : 0,
    o2: +x.o2.toFixed(1),
  };
}
const tacStair = (B, c) => B.L.N[c].ty === 'stair';
// 鄰接：地下停車場打通（nbO）、1F 騎樓店面打通（nb1），其餘依平面門洞（nb）
const tacNb = (B, f, c) => {
  const n = B.L.N[c];
  return f < B.bf && n.nbO ? n.nbO : f === B.bf && n.nb1 ? n.nb1 : n.nb;
};
// 位置名稱：3F-302 室、3F 走廊、3F 樓梯間
function tacNm(B, f, c) {
  if (f < 0) return '屋外';
  if (B.out) return tacYardNm(B, c);
  if (f === B.F && B.rfCells && B.rfCells[c])
    return (
      '屋頂 ' +
      (typeof TAC_RFK !== 'undefined' && TAC_RFK[B.rfCells[c].rfKind] ? TAC_RFK[B.rfCells[c].rfKind].n : '區域')
    );
  const n = B.L.N[c];
  return (
    tacFlr(B, f) +
    (n.ty === 'stair'
      ? ' 樓梯間'
      : n.atr
        ? ' 挑空區'
        : n.ty === 'hall'
          ? ' 走廊'
          : '-' +
            tacRm(B, f, f < B.bf ? n.bi : n.no) +
            (n.u !== undefined || tacK(B, f, c) !== n.kind ? ' ' + TAC_RK[tacK(B, f, c)].n : ' 室'))
  );
}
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
