// 可進入戰術指揮的案類與建物型態差分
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
  // home：公寓其中一戶，其他樓層住著無關的住戶（tac-bystander.js）
  // 精神急症與 CIT 危機處置（含既有 8 類中高度契合案件＋家暴／親密關係衝突＋校園情緒危機）
  psych: { f: [3, 5], home: 1, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  crisis: { f: [3, 5], home: 1, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  suicall: { f: [3, 5], home: 1, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  selfharm: { f: [3, 5], home: 1, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  overdose: { f: [3, 5], home: 1, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  hypervent: { f: [3, 5], home: 1, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  drunk: { f: [1, 1], lay: 'yard', yard: 'road', k: [3, 3], out: 1, nofire: 1, sc: 'psych', vic: [0, 0] },
  polfake: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  polesc: { f: [1, 1], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
  dv: { f: [3, 5], home: 1, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] },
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
      { f: [1, 1], home: 0, lay: 'yard', yard: 'road', k: [3, 3], out: 1, nofire: 1, sc: 'psych', vic: [0, 0] },
    ],
    [/頂樓|欄杆/, { f: [4, 6], home: 0, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] }],
  ],
  crisis: [
    [/頂樓|欄杆/, { f: [4, 6], home: 0, lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] }],
  ],
  // 考試、口試、朝會中喘起來的學生：現場在教室，不是住家；補習班沒有校護
  hypervent: [
    [
      /校護|監考|模擬考|口試|考試|學生|同學/,
      { f: [2, 3], home: 0, school: 1, k: [2, 3], kinds: ['clsrm', 'clsrm', 'infirm', 'office'] },
    ],
    [/補習班/, { cram: 1, k: [2, 2], kinds: ['clsrm', 'clsrm', 'clsrm', 'office'] }],
  ],
  campus: [
    [/頂樓/, { f: [3, 4], lay: 'corridor', k: [2, 3], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] }],
    [/宿舍/, { f: [2, 3], lay: 'corridor', k: [2, 2], b: 0, nofire: 1, sc: 'psych', vic: [0, 0] }],
  ],
};
