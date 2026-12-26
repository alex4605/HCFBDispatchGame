// 會變化的病人（資料）：每種病因影響哪些身體狀態、多快見底、什麼處置有用、拖久了變成什麼
// - 病況標籤（EMS_MED_TAGS）與差分代碼（MED.dx）對到病因；標籤太粗或沒有標籤的主訴在 PTM_IMP、PTM_DX 逐一指定
// - 惡化時間為了節奏壓縮過，只保證先後順序（張力性氣胸一定比肺炎急）
'use strict';

/**
 * ax：各身體狀態受影響的比重（air 氣道、gas 換氧、circ 循環、brain 腦、temp 體溫）
 * t：完全沒處置時，比重 1 的狀態由正常到見底的秒數；0 表示不惡化
 * care：[基本處置, 高級處置] 能擋下多少惡化；rx：有用的醫囑與強度
 * to：[變成的病因, 沒壓下來多少秒後]；sig：反映在生命徵象上的方式（1 為照一般情形，負值為反方向）
 * @type {Record<string, { g: string, n: string, ax: Record<string, number>, t: number, care: number[], rx?: Record<string, number>, to?: [string, number], sig?: Record<string, number> }>}
 */
const PTM_CAUSE = {
  // ── 氣道阻塞 ──
  choke: { g: '氣道阻塞', n: '異物梗塞', ax: { air: 1, gas: 0.8 }, t: 150, care: [0.6, 0.2], rx: { needle_cric: 0.8, surgical_cric: 1 } }, // prettier-ignore
  croup: { g: '氣道阻塞', n: '哮吼', ax: { air: 1, gas: 0.3 }, t: 900, care: [0.4, 0.1], rx: { dexamethasone: 0.8 } }, // prettier-ignore
  epiglot: { g: '氣道阻塞', n: '會厭腫脹', ax: { air: 1, gas: 0.5 }, t: 420, care: [0.3, 0.1], rx: { needle_cric: 0.7, surgical_cric: 0.8 } }, // prettier-ignore
  angio: { g: '氣道阻塞', n: '緩激肽型水腫', ax: { air: 1, gas: 0.4 }, t: 480, care: [0.2, 0.2], rx: { needle_cric: 0.7, surgical_cric: 0.8 } }, // prettier-ignore
  trach: { g: '氣道阻塞', n: '氣切管阻塞', ax: { air: 0.7, gas: 1 }, t: 240, care: [0.6, 0.2], rx: { vent_train: 0.4 } }, // prettier-ignore
  // ── 支氣管收縮 ──
  spasm: { g: '支氣管收縮', n: '支氣管收縮', ax: { gas: 1 }, t: 700, care: [0.4, 0.1], rx: { combivent: 1, dexamethasone: 0.3, magnesium_sulfate: 0.4 } }, // prettier-ignore
  organo: { g: '支氣管收縮', n: '有機磷中毒', ax: { gas: 1, circ: 0.6, brain: 0.5 }, t: 320, care: [0.2, 0.2], rx: { atropine_iv: 1, vent_train: 0.3 }, sig: { hr: -1 } }, // prettier-ignore
  // ── 肺部感染 ──
  pneu: { g: '肺部感染', n: '肺炎', ax: { gas: 1 }, t: 1500, care: [0.6, 0.1], rx: { combivent: 0.3, hfnc: 0.6, cpap_bipap: 0.4 }, to: ['sepsis', 700] }, // prettier-ignore
  bronchiol: { g: '肺部感染', n: '細支氣管炎', ax: { gas: 1 }, t: 1100, care: [0.6, 0.1], rx: { hfnc: 0.8 } }, // prettier-ignore
  // ── 肺水腫 ──
  edema: { g: '肺水腫', n: '急性肺水腫', ax: { gas: 1, circ: 0.2 }, t: 420, care: [0.35, 0.1], rx: { cpap_bipap: 1, ntg_sl: 0.6, hfnc: 0.4, nicardipine: 0.4 } }, // prettier-ignore
  // ── 胸腔受壓 ──
  ptx: { g: '胸腔受壓', n: '單純氣胸', ax: { gas: 1 }, t: 600, care: [0.3, 0.1], rx: { needle_decomp: 0.6 }, to: ['tension', 130] }, // prettier-ignore
  tension: { g: '胸腔受壓', n: '張力性氣胸', ax: { gas: 0.9, circ: 1 }, t: 260, care: [0.05, 0.1], rx: { needle_decomp: 1, finger_decomp: 1.4 } }, // prettier-ignore
  flail: { g: '胸腔受壓', n: '連枷胸', ax: { gas: 1 }, t: 800, care: [0.45, 0.2], rx: { fentanyl: 0.4, ketamine: 0.3, tramadol: 0.1 } }, // prettier-ignore
  // ── 呼吸驅動不足 ──
  opioid: { g: '呼吸驅動不足', n: '鴉片類過量', ax: { gas: 1, brain: 0.6 }, t: 300, care: [0.6, 0.1], rx: { naloxone: 1.4 }, sig: { hr: -0.6 } }, // prettier-ignore
  sedate: { g: '呼吸驅動不足', n: '鎮靜藥物過量', ax: { gas: 0.6, brain: 1 }, t: 1000, care: [0.6, 0.15], rx: { vent_train: 0.3 }, sig: { hr: 0.2 } }, // prettier-ignore
  neurotox: { g: '呼吸驅動不足', n: '神經毒素', ax: { gas: 1, air: 0.5 }, t: 800, care: [0.25, 0.2], rx: { vent_train: 0.6, rocuronium: 0.2 } }, // prettier-ignore
  vent: { g: '呼吸驅動不足', n: '呼吸器失效', ax: { gas: 1 }, t: 200, care: [0.8, 0.1], rx: { vent_train: 1 } }, // prettier-ignore
  fatigue: { g: '呼吸驅動不足', n: '呼吸肌衰竭', ax: { gas: 1, brain: 0.3 }, t: 600, care: [0.3, 0.1], rx: { cpap_bipap: 1, hfnc: 0.3 } }, // prettier-ignore
  // ── 吸入中毒：血氧數字看起來正常，人卻在惡化 ──
  co: { g: '吸入中毒', n: '一氧化碳中毒', ax: { gas: 0.7, brain: 1 }, t: 600, care: [0.6, 0.1], rx: { hfnc: 0.8 }, sig: { sp: 0 } }, // prettier-ignore
  h2s: { g: '吸入中毒', n: '硫化氫中毒', ax: { gas: 1, circ: 0.5, brain: 1 }, t: 320, care: [0.4, 0.15], rx: { hfnc: 0.4, hydroxocobalamin: 0.8 }, sig: { sp: 0.5 } }, // prettier-ignore
  paraquat: { g: '吸入中毒', n: '巴拉刈中毒', ax: { gas: 1, circ: 0.3 }, t: 2400, care: [0, 0.05] }, // prettier-ignore
  // ── 出血 ──
  bleed: { g: '出血', n: '外傷出血', ax: { circ: 1 }, t: 450, care: [0.35, 0.15], rx: { txa: 0.4, ltowb: 0.9, reboa: 0.9, calcium_gluconate: 0.1 } }, // prettier-ignore
  bleedIn: { g: '出血', n: '內科出血', ax: { circ: 1 }, t: 600, care: [0.15, 0.15], rx: { ltowb: 0.9 } }, // prettier-ignore
  bleedOb: { g: '出血', n: '產後出血', ax: { circ: 1 }, t: 400, care: [0.3, 0.15], rx: { oxytocin: 1, ltowb: 0.8, txa: 0.4 } }, // prettier-ignore
  bleedAc: { g: '出血', n: '抗凝血劑出血', ax: { circ: 1 }, t: 2600, care: [0.6, 0.1], to: ['tbi', 1500] }, // prettier-ignore
  aortic: { g: '出血', n: '主動脈破裂', ax: { circ: 1 }, t: 420, care: [0.1, 0.2], rx: { nicardipine: 0.7, labetalol: 0.8, ltowb: 0.4 } }, // prettier-ignore
  corrode: { g: '出血', n: '食道腐蝕', ax: { circ: 0.6, air: 1 }, t: 1600, care: [0.05, 0.05], to: ['bleedIn', 900] }, // prettier-ignore
  venom: { g: '出血', n: '出血性蛇毒', ax: { circ: 1 }, t: 1400, care: [0.3, 0.1] }, // prettier-ignore
  // ── 心臟無力 ──
  mi: { g: '心臟無力', n: '冠狀動脈阻塞', ax: { circ: 1 }, t: 750, care: [0.15, 0.25], rx: { aspirin_po: 0.35, prasugrel: 0.25, ntg_sl: 0.25, stemi_read: 0.1 } }, // prettier-ignore
  miAnt: { g: '心臟無力', n: '前壁梗塞', ax: { circ: 1, gas: 0.6 }, t: 620, care: [0.15, 0.25], rx: { aspirin_po: 0.35, prasugrel: 0.25, ntg_sl: 0.35 } }, // prettier-ignore
  miInf: { g: '心臟無力', n: '下壁梗塞', ax: { circ: 1 }, t: 800, care: [0.15, 0.25], rx: { aspirin_po: 0.35, prasugrel: 0.25, ntg_sl: 0.2, atropine_iv: 0.4 }, sig: { hr: -0.6 } }, // prettier-ignore
  miRv: { g: '心臟無力', n: '右心室梗塞', ax: { circ: 1 }, t: 560, care: [0.1, 0.25], rx: { aspirin_po: 0.35, prasugrel: 0.25, atropine_iv: 0.3, push_epi: 0.3 }, sig: { hr: -0.6 } }, // prettier-ignore
  miLm: { g: '心臟無力', n: '左主幹阻塞', ax: { circ: 1, gas: 0.3 }, t: 420, care: [0.1, 0.25], rx: { aspirin_po: 0.3, push_epi: 0.4 } }, // prettier-ignore
  acsPart: { g: '心臟無力', n: '不完全阻塞', ax: { circ: 1 }, t: 1500, care: [0.2, 0.25], rx: { aspirin_po: 0.6, ntg_sl: 0.6 }, to: ['mi', 1200] }, // prettier-ignore
  // ── 心律異常 ──
  svt: { g: '心律異常', n: '上心室頻脈', ax: { circ: 1 }, t: 1500, care: [0.05, 0.2], rx: { adenosine_iv: 1.2, sync_cardio: 0.8 }, sig: { hr: 0.5 } }, // prettier-ignore
  flutter: { g: '心律異常', n: '心房撲動', ax: { circ: 1 }, t: 1700, care: [0.05, 0.2], rx: { sync_cardio: 1 }, sig: { hr: 0.2 } }, // prettier-ignore
  afib: { g: '心律異常', n: '心房顫動', ax: { circ: 1, gas: 0.3 }, t: 1200, care: [0.1, 0.2], rx: { magnesium_sulfate: 0.4, sync_cardio: 0.7 }, sig: { hr: 0.5 } }, // prettier-ignore
  wct: { g: '心律異常', n: '寬 QRS 心搏過速', ax: { circ: 1 }, t: 700, care: [0, 0.2], rx: { sync_cardio: 1.2, magnesium_sulfate: 0.3, amio_arr: 0.4 }, sig: { hr: 0.6 }, to: ['vtBad', 420] }, // prettier-ignore
  vtBad: { g: '心律異常', n: '不穩定心搏過速', ax: { circ: 1, brain: 0.4 }, t: 260, care: [0, 0.15], rx: { sync_cardio: 1.4 }, sig: { hr: 0.4 } }, // prettier-ignore
  preex: { g: '心律異常', n: '旁路傳導', ax: { circ: 1 }, t: 480, care: [0, 0.15], rx: { sync_cardio: 1.3 }, sig: { hr: 0.5 } }, // prettier-ignore
  brady: { g: '心律異常', n: '心搏過緩', ax: { circ: 1 }, t: 1100, care: [0.05, 0.2], rx: { atropine_iv: 1, tcp: 0.8 }, sig: { hr: -1 } }, // prettier-ignore
  avb: { g: '心律異常', n: '傳導阻斷', ax: { circ: 1 }, t: 650, care: [0.05, 0.15], rx: { tcp: 1.2, push_epi: 0.4 }, sig: { hr: -1 } }, // prettier-ignore
  hyperk: { g: '心律異常', n: '高血鉀', ax: { circ: 1, brain: 0.3 }, t: 750, care: [0.05, 0.15], rx: { calcium_gluconate: 1, ri_d50w: 0.7, sodium_bicarb: 0.5 }, sig: { hr: -1 } }, // prettier-ignore
  ccb: { g: '心律異常', n: '鈣離子阻斷劑中毒', ax: { circ: 1, brain: 0.3 }, t: 450, care: [0.05, 0.2], rx: { calcium_gluconate: 1, ri_d50w: 0.8, push_epi: 0.4, tcp: 0.2 }, sig: { hr: -1 } }, // prettier-ignore
  bb: { g: '心律異常', n: '乙型阻斷劑中毒', ax: { circ: 1, brain: 0.3 }, t: 480, care: [0.05, 0.2], rx: { glucagon: 1.2, calcium_gluconate: 0.3, ri_d50w: 0.6, push_epi: 0.4 }, sig: { hr: -1 } }, // prettier-ignore
  electro: { g: '心律異常', n: '電擊後心律不整', ax: { circ: 1 }, t: 1000, care: [0.3, 0.2], rx: { sync_cardio: 0.3, fentanyl: 0.1 } }, // prettier-ignore
  // ── 血管擴張 ──
  ana: { g: '血管擴張', n: '過敏性休克', ax: { circ: 1, air: 0.8, gas: 0.4 }, t: 320, care: [0.15, 0.15], rx: { epi_im: 1.4, dexamethasone: 0.2, push_epi: 0.6 } }, // prettier-ignore
  sepsis: { g: '血管擴張', n: '敗血症', ax: { circ: 1, brain: 0.4 }, t: 850, care: [0.2, 0.2], rx: { ceftriaxone: 0.6, norepi: 0.8, push_epi: 0.3, acetaminophen: 0.1 }, sig: { bt: 0.6 } }, // prettier-ignore
  neuro: { g: '血管擴張', n: '脊髓損傷休克', ax: { circ: 1, gas: 0.4 }, t: 800, care: [0.3, 0.2], rx: { push_epi: 0.8, atropine_iv: 0.3 }, sig: { hr: -0.5 } }, // prettier-ignore
  adrenal: { g: '血管擴張', n: '腎上腺危象', ax: { circ: 1, brain: 0.3 }, t: 800, care: [0.15, 0.1], rx: { dexamethasone: 1.2, push_epi: 0.3 } }, // prettier-ignore
  dehyd: { g: '血管擴張', n: '脫水', ax: { circ: 1 }, t: 1800, care: [0.4, 0.4], rx: { ondansetron: 0.2, metoclopramide: 0.2 } }, // prettier-ignore
  // ── 血流堵住 ──
  pe: { g: '血流堵住', n: '肺栓塞', ax: { circ: 1, gas: 0.8 }, t: 500, care: [0.15, 0.2], rx: { push_epi: 0.4 } }, // prettier-ignore
  clot: { g: '血流堵住', n: '深部靜脈栓塞', ax: { gas: 1 }, t: 0, care: [0, 0], to: ['pe', 1500] }, // prettier-ignore
  bubble: { g: '血流堵住', n: '減壓症', ax: { brain: 1, gas: 0.4 }, t: 1600, care: [0.5, 0.05], rx: {} }, // prettier-ignore
  airEmb: { g: '血流堵住', n: '動脈氣體栓塞', ax: { brain: 1, circ: 0.5 }, t: 480, care: [0.35, 0.05], rx: {} }, // prettier-ignore
  // ── 腦部傷害 ──
  stroke: { g: '腦部傷害', n: '腦血管阻塞', ax: { brain: 1 }, t: 1300, care: [0.05, 0.05], rx: { alteplase: 1 }, sig: { sbp: 0.4 } }, // prettier-ignore
  strokeBig: { g: '腦部傷害', n: '大血管阻塞', ax: { brain: 1 }, t: 800, care: [0.05, 0.05], rx: { alteplase: 0.5 }, sig: { sbp: 0.5 } }, // prettier-ignore
  tbi: { g: '腦部傷害', n: '顱內出血', ax: { brain: 1 }, t: 480, care: [0.15, 0.1], rx: { hts: 0.9, vent_train: 0.2 }, sig: { sbp: 1, hr: -0.8 } }, // prettier-ignore
  tbiSlow: { g: '腦部傷害', n: '緩慢顱內出血', ax: { brain: 1 }, t: 900, care: [0.15, 0.1], rx: { hts: 0.8 }, sig: { sbp: 0.7, hr: -0.5 } }, // prettier-ignore
  mening: { g: '腦部傷害', n: '腦膜炎', ax: { brain: 1, circ: 0.6 }, t: 650, care: [0.15, 0.1], rx: { ceftriaxone: 1.1, push_epi: 0.2 }, sig: { bt: 0.4 } }, // prettier-ignore
  // ── 代謝與抽搐 ──
  sugar: { g: '代謝與抽搐', n: '低血糖', ax: { brain: 1 }, t: 700, care: [0.3, 0.1], rx: { d50w_gluc: 1.6, glucagon: 0.8 } }, // prettier-ignore
  sulfo: { g: '代謝與抽搐', n: '藥物性低血糖', ax: { brain: 1 }, t: 550, care: [0.2, 0.1], rx: { d50w_gluc: 1, glucagon: 0.4 } }, // prettier-ignore
  dka: { g: '代謝與抽搐', n: '酮酸血症', ax: { circ: 0.7, brain: 1 }, t: 1300, care: [0.3, 0.3], rx: { ondansetron: 0.1 } }, // prettier-ignore
  hhs: { g: '代謝與抽搐', n: '高血糖高滲', ax: { circ: 0.6, brain: 1 }, t: 1600, care: [0.3, 0.3] }, // prettier-ignore
  uremia: { g: '代謝與抽搐', n: '尿毒症', ax: { brain: 1, circ: 0.6 }, t: 1100, care: [0.1, 0.1], rx: { calcium_gluconate: 0.6, sodium_bicarb: 0.4 }, sig: { hr: -0.6 } }, // prettier-ignore
  seize: { g: '代謝與抽搐', n: '持續抽搐', ax: { gas: 0.7, brain: 1 }, t: 500, care: [0.35, 0.1], rx: { midazolam: 1.2, vent_train: 0.2 } }, // prettier-ignore
  eclamp: { g: '代謝與抽搐', n: '子癇', ax: { gas: 0.5, brain: 1 }, t: 450, care: [0.3, 0.1], rx: { magnesium_sulfate: 1.2, midazolam: 0.2, labetalol: 0.3 }, sig: { sbp: 0.6 } }, // prettier-ignore
  preecl: { g: '代謝與抽搐', n: '子癲前症', ax: { brain: 1 }, t: 1500, care: [0.2, 0.1], rx: { magnesium_sulfate: 0.8, labetalol: 0.8, nicardipine: 0.6 }, sig: { sbp: 0.6 }, to: ['eclamp', 600] }, // prettier-ignore
  htnCr: { g: '代謝與抽搐', n: '血壓過高', ax: { brain: 1 }, t: 2600, care: [0.3, 0.1], rx: { nicardipine: 0.8, labetalol: 0.8 }, sig: { sbp: 0.5 }, to: ['tbiSlow', 1800] }, // prettier-ignore
  coma: { g: '代謝與抽搐', n: '意識不清待查', ax: { brain: 1, air: 0.4 }, t: 1000, care: [0.45, 0.15], rx: { d50w_gluc: 0.3, vent_train: 0.2 } }, // prettier-ignore
  myoclon: { g: '代謝與抽搐', n: '依托咪酯中毒', ax: { brain: 0.7, gas: 0.5, circ: 0.4 }, t: 1200, care: [0.5, 0.15], rx: { vent_train: 0.2 } }, // prettier-ignore
  alcohol: { g: '代謝與抽搐', n: '酒精中毒', ax: { brain: 1, air: 0.6 }, t: 1800, care: [0.7, 0.1] }, // prettier-ignore
  withdraw: { g: '代謝與抽搐', n: '酒精戒斷', ax: { brain: 1, circ: 0.4 }, t: 1200, care: [0.1, 0.1], rx: { midazolam: 1 }, to: ['seize', 700] }, // prettier-ignore
  // ── 體溫失控 ──
  heat: { g: '體溫失控', n: '熱射病', ax: { temp: 1, brain: 0.8, circ: 0.5 }, t: 450, care: [0.45, 0.1], rx: {}, sig: { bt: 1 } }, // prettier-ignore
  heatEx: { g: '體溫失控', n: '熱衰竭', ax: { temp: 1, circ: 0.6 }, t: 1100, care: [0.7, 0.2], sig: { bt: 1 }, to: ['heat', 500] }, // prettier-ignore
  cold: { g: '體溫失控', n: '失溫', ax: { temp: 1, circ: 0.4, brain: 0.3 }, t: 1300, care: [0.7, 0.1], sig: { bt: -1, hr: -0.6 } }, // prettier-ignore
  stim: { g: '體溫失控', n: '擬交感中毒', ax: { temp: 1, circ: 0.7, brain: 0.4 }, t: 750, care: [0.1, 0.15], rx: { midazolam: 1.1 }, sig: { bt: 1 } }, // prettier-ignore
  thyro: { g: '體溫失控', n: '甲狀腺風暴', ax: { temp: 0.8, circ: 1, brain: 0.5 }, t: 700, care: [0.15, 0.15], rx: { dexamethasone: 0.3, acetaminophen: 0.2, labetalol: 0.4 }, sig: { bt: 1 } }, // prettier-ignore
  burn: { g: '體溫失控', n: '燒燙傷', ax: { circ: 1, temp: 0.4 }, t: 1100, care: [0.4, 0.2], rx: { fentanyl: 0.2, ketamine: 0.2, pfc_care: 0.4 }, sig: { bt: -0.4 } }, // prettier-ignore
  // ── 壓砸：解除重物後血鉀上升 ──
  crush: { g: '出血', n: '壓砸傷', ax: { circ: 1, brain: 0.2 }, t: 500, care: [0.2, 0.15], rx: { calcium_gluconate: 0.4, sodium_bicarb: 0.6, pfc_care: 0.4, ltowb: 0.4 } }, // prettier-ignore
  // ── 穩定：不惡化 ──
  battery: { g: '穩定', n: '尚未腐蝕的異物', ax: { air: 1 }, t: 0, care: [0, 0], to: ['corrode', 300] }, // prettier-ignore
  stable: { g: '穩定', n: '穩定', ax: {}, t: 0, care: [0, 0] },
};

/** 病況標籤 → 病因；沒列的標籤（疼痛、骨折、發燒等）本身不惡化 @type {Record<string, string>} */
const PTM_TAG = {
  hypogly: 'sugar',
  asthma: 'spasm',
  acs: 'acsPart',
  stroke: 'stroke',
  hyperk: 'hyperk',
  pulmEdema: 'edema', // prettier-ignore
  seizure: 'seize',
  medBleed: 'bleedIn',
  anaphylaxis: 'ana',
  toxInhal: 'co',
  opioid: 'opioid',
  sepsis: 'sepsis', // prettier-ignore
  pneumonia: 'pneu',
  chest: 'ptx',
  airway: 'choke',
  croup: 'croup',
  burn: 'burn',
  hemorrhage: 'bleed',
  crush: 'crush', // prettier-ignore
  hypotherm: 'cold',
  heat: 'heatEx',
  heatstroke: 'heat',
  brady: 'brady',
  svt: 'svt',
  arrhythmia: 'afib',
  wct: 'wct', // prettier-ignore
  icp: 'tbiSlow',
  bzd: 'sedate',
  aortic: 'aortic',
  pe: 'pe',
  mening: 'mening',
  alcohol: 'alcohol',
};

/** 差分代碼（含現場判讀結果）→ 病因：標籤分不出來的差分 @type {Record<string, string[]>} */
const PTM_DX = {
  stemiAnt: ['miAnt'],
  stemiLat: ['mi'],
  stemiInf: ['miInf'],
  stemiRv: ['miRv'],
  stemiAvr: ['miLm'],
  stemiPost: ['mi'],
  teleAmi: ['mi'],
  nstemi: ['acsPart'],
  arWellens: ['acsPart'],
  tNonsp: ['stable'],
  ad: ['aortic'], // prettier-ignore
  strokeLvo: ['strokeBig'],
  strokeMid: ['strokeBig'],
  strokeOcc: ['stroke'],
  strokeCbl: ['stroke'],
  strokeRead: ['stroke'],
  dvAge: ['airEmb'],
  mdHhs: ['hhs'], // prettier-ignore
  trTension: ['tension'],
  trPelvis: ['bleed'],
  trAbd: ['bleed'],
  trEdh: ['tbi'],
  trSdh: ['tbiSlow'],
  trSpine: ['neuro'],
  trFlail: ['flail'],
  trHeadMinor: ['bleedAc'],
  trWrist: ['stable'],
  trShoulder: ['stable'], // prettier-ignore
  pCroup: ['croup'],
  pEpi: ['epiglot'],
  pBronch: ['bronchiol'],
  pIntus: ['dehyd'],
  pDehyd: ['dehyd'],
  pDka: ['dka'],
  pBattery: ['battery'],
  pNat: ['tbiSlow'],
  pFebSz: ['stable'],
  pBrue: ['stable'], // prettier-ignore
  arAvb3: ['avb'],
  brSinus: ['brady'],
  arJr: ['hyperk'],
  arSvt: ['svt'],
  svtAb: ['svt'],
  arAfRvr: ['afib'],
  arAfl: ['flutter'],
  arAfib: ['stable'],
  arWctStable: ['wct'],
  arWctUnstable: ['vtBad'],
  arWctIrr: ['preex'],
  arPmFail: ['avb'], // prettier-ignore
  alAna: ['ana'],
  alUrt: ['stable'],
  alAngio: ['angio'],
  txEps: ['stable'],
  szRead: ['seize'],
  txBzd: ['sedate'],
  txSed: ['sedate'],
  opRead: ['opioid'],
  txSu: ['sulfo'],
  txCcb: ['ccb'],
  txBb: ['bb'],
  txOp: ['organo'],
  txPq: ['paraquat'],
  txUnk: ['co'], // prettier-ignore
  vPe: ['pe'],
  vDvt: ['clot'],
  vAaa: ['aortic'],
  renalRead: ['stable'],
  obEclampsia: ['eclamp'],
  obPreE: ['preecl'],
  obPph: ['bleedOb'],
  obAbrupt: ['bleedIn'],
  obLabor: ['stable'], // prettier-ignore
  snHemo: ['venom'],
  snNeuro: ['neurotox'],
  txFugu: ['neurotox'],
  txTaro: ['stable'],
  stJelly: ['stable'],
  trDigit: ['stable'],
  trBone: ['stable'],
  dvAms: ['stable'],
  eyChem: ['stable'], // prettier-ignore
  hsStroke: ['heat'],
  sepRead: ['sepsis'],
  dvDcs: ['bubble'],
  drEtom: ['myoclon'],
  drMeth: ['stim'],
  psyRead: ['stable'],
  drN2o: ['stable'], // prettier-ignore
  mdHtn: ['edema', 'htnCr'],
  mdThy: ['thyro'],
  mdAdrenal: ['adrenal'],
  mdDt: ['withdraw'],
  ifMening: ['mening'],
  ifMeasles: ['stable'],
  ifTb: ['stable'], // prettier-ignore
  hmVent: ['vent'],
  hmTrach: ['trach'],
  hmAvf: ['bleed'],
  bxFall: ['stable'],
  bxResp: ['fatigue'],
  abRuq: ['stable'],
  abRlq: ['stable'],
  guAur: ['stable'], // prettier-ignore
};

/**
 * 印象診斷 → 病因：標籤太粗，或根本沒有標籤、經人工確認的主訴。
 * 高血壓合併頭暈與鈕扣電池眼前都穩定，但拖久了會出事，不能當成一般穩定個案
 * @type {Record<string, string[]>}
 */
const PTM_IMP = {
  高血壓合併頭暈: ['htnCr'],
  腸胃炎併脫水: ['dehyd'],
  衰弱與脫水: ['dehyd'],
  小兒急性腸胃炎: ['dehyd'],
  '跌倒併橫紋肌溶解待排除': ['uremia'], // prettier-ignore
  疑似急性心肌梗塞: ['mi'],
  疑似急性冠心症: ['acsPart'],
  尿毒症併意識改變: ['uremia'],
  意識改變待查: ['coma'],
  疑似硫化氫中毒: ['h2s'],
  電擊傷: ['electro', 'burn'],
  多重創傷: ['bleed', 'tbiSlow'],
  胸部鈍挫傷併休克前期: ['ptx', 'bleed'],
  壓砸傷併出血性休克: ['crush', 'bleed'],
  疑似股骨骨折: ['bleed'],
  '頭部外傷': ['stable'], // prettier-ignore
  '眩暈待查（周邊或中樞）': ['stable'],
  '首次癲癇發作（已停止）': ['stable'],
  // 沒有標籤、人工確認為不惡化
  抗凝血治療中之鼻出血: ['bleedAc'],
  情緒危機個案: ['stable'],
  症狀與檢查不符: ['stable'],
  非急症戒護送醫: ['stable'],
  管路滑脫需重置: ['stable'],
  門診檢驗異常待追蹤: ['stable'],
  非緊急就醫交通需求: ['stable'],
  非特異性不適: ['stable'],
  鼻胃管滑脫: ['stable'],
  慢性處方用罄: ['stable'],
  焦慮失眠: ['stable'],
  非典型胸悶: ['stable'],
  '高血糖（無急性併發症）': ['stable'],
  '陣發性心悸（已緩解）': ['stable'],
};

/**
 * 給錯的處置造成的傷害：[立即下降的狀態, 下降量, 之後惡化加快的倍率]；沒列的禁忌照嚴重度只加快惡化
 * @type {Record<string, [string, number, number]>}
 */
const PTM_HARM = {
  ntg_sl: ['circ', 0.16, 1.2],
  aspirin_po: ['circ', 0, 1.35],
  prasugrel: ['circ', 0, 1.45],
  alteplase: ['brain', 0.05, 1.6],
  adenosine_iv: ['circ', 0.1, 1.3],
  haloperidol: ['temp', 0.05, 1.25],
  hfnc: ['gas', 0, 2.2],
  cpap_bipap: ['gas', 0, 2.2],
};
