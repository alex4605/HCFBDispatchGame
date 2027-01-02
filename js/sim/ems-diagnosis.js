// 救護差分診斷：主訴 → 病況標籤、差分禁忌、現場判讀（判讀複訓、醫療指導上傳）與到院後停駐
// - 由 ems-proto.js 的 emsCaseTags／emsAppliedOrders／emsEvaluateCase 呼叫；全部零 rng()（誤讀依案號雜湊固定）
// - 新增差分：MED（med-nonurgent.js、med-medical.js、med-special.js）加 dx，這裡補標籤、禁忌與誤讀，立繪在 portraits-ems-dx.js
'use strict';

/** MED 印象診斷 → 病況標籤（OHCA 另依心律／ROSC 狀態加標籤） */
const EMS_MED_TAGS = {
  低血糖症: ['hypogly', 'altered'],
  腸胃炎併脫水: ['gi'],
  發熱待查: ['fever'],
  小兒發熱待查: ['fever'],
  氣喘急性發作: ['asthma'],
  食物過敏: ['allergy'],
  疑似闌尾炎: ['gi', 'pain'],
  疑似輸尿管結石: ['pain'],
  衰弱與脫水: ['gi'],
  酒精中毒: ['alcohol', 'altered'],
  單純外傷: ['minorTrauma'],
  疑似急性心肌梗塞: ['acs', 'stemi'],
  疑似急性冠心症: ['acs'],
  疑似急性腦中風: ['stroke'],
  // STEMI 差分：下壁合併右心室梗塞禁 NTG；左主幹病變（aVR）暫緩 P2Y12（可能緊急繞道手術）；主動脈剝離偽裝成 ACS，禁抗血小板與溶栓
  急性前壁心肌梗塞: ['acs', 'stemi', 'pulmEdema'],
  急性側壁心肌梗塞: ['acs', 'stemi'],
  急性下壁心肌梗塞: ['acs', 'stemi', 'brady'],
  急性下壁合併右心室梗塞: ['acs', 'stemi', 'brady', 'shock', 'rvInf'],
  '疑似左主幹病變（aVR ST 上升）': ['acs', 'stemi', 'shock', 'lmca'],
  急性後壁心肌梗塞: ['acs', 'stemi'],
  疑似主動脈剝離: ['acs', 'pain', 'aortic'],
  // 中風差分：後循環中風 FAST 陰性，靠 BE-FAST；腦幹、小腦中風易惡化
  '疑似急性腦中風（大血管阻塞）': ['stroke'],
  '疑似腦幹（中腦）中風': ['stroke', 'altered'],
  疑似枕葉中風: ['stroke'],
  疑似小腦中風: ['stroke', 'gi'],
  // 不緊急主訴
  門診檢驗異常待追蹤: [],
  非緊急就醫交通需求: [],
  非特異性不適: [],
  上呼吸道感染: ['fever'],
  鼻胃管滑脫: [],
  牙痛: ['pain'],
  手指小撕裂傷: ['minorTrauma'],
  慢性處方用罄: [],
  便秘腹脹: ['gi'],
  成人輕度發燒: ['fever'],
  焦慮失眠: [],
  局部蚊蟲叮咬反應: ['allergy'],
  '小兒發熱（活動力佳）': ['fever'],
  '妊娠宮縮（已服安胎藥）': ['ob'],
  '眩暈待查（周邊或中樞）': ['gi'],
  '首次癲癇發作（已停止）': ['seizure'],
  非典型胸悶: [],
  頭痛待查: ['pain'],
  小兒急性腸胃炎: ['gi'],
  跌倒後腰背挫傷: ['minorTrauma', 'pain'],
  '高血糖（無急性併發症）': [],
  眼部異物: ['minorTrauma'],
  '陣發性心悸（已緩解）': [],
  導尿管阻塞併尿滯留: ['pain'],
  疑似蜂窩性組織炎: ['fever'],
  // 創傷差分
  張力性氣胸: ['traumaMajor', 'chest', 'chestShock', 'shock'],
  骨盆骨折併出血性休克: ['traumaMajor', 'fracture', 'fractureMajor', 'hemorrhage', 'shock'],
  疑似脾臟破裂腹內出血: ['traumaMajor', 'hemorrhage', 'shock'],
  疑似硬腦膜外血腫: ['traumaMajor', 'altered', 'rsi', 'icp'],
  疑似硬腦膜下出血: ['altered', 'icp'],
  '疑似頸椎脊髓損傷（神經性休克）': ['traumaMajor', 'fracture', 'shock'],
  連枷胸: ['traumaMajor', 'chest', 'pain'],
  '頭部撞擊（服用抗凝血劑）': ['minorTrauma'],
  疑似手腕骨折: ['fracture', 'pain'],
  疑似肩關節脫臼: ['pain'],
  // 小兒差分
  '哮吼（中重度）': ['airway', 'croup'],
  疑似急性會厭炎: ['airway', 'fever'],
  細支氣管炎併呼吸窘迫: ['pneumonia'],
  疑似腸套疊: ['gi', 'pain'],
  小兒脫水併休克前期: ['gi', 'shock'],
  疑似小兒糖尿病酮酸血症: ['altered', 'gi'],
  疑似吞入鈕扣電池: [],
  '疑似兒虐（非意外傷害）': ['minorTrauma', 'nat'],
  '熱性痙攣（單純型，已停止）': ['fever', 'seizure'],
  '嬰兒短暫不明事件（BRUE）': [],
  // 內科差分（med-medical.js）：心律不整依處置策略分類，禁忌見 EMS_ORDER_CI
  'Wellens 症候群（左前降支嚴重狹窄）': ['acs', 'wellens'],
  完全房室傳導阻滯: ['brady', 'shock', 'avbHigh'],
  交界性心律併高血鉀: ['brady', 'hyperk'],
  '陣發性上心室頻脈（AVNRT／AVRT）': ['svt'],
  心房顫動合併快速心室反應: ['arrhythmia', 'afib'],
  '心房撲動（2:1 傳導）': ['arrhythmia', 'svt'],
  '新發心房顫動（心跳速率尚可）': ['afib'],
  '寬 QRS 心搏過速（穩定）': ['svt', 'wct'],
  '寬 QRS 心搏過速（不穩定）': ['arrhythmia', 'wct', 'shock'],
  預激症候群合併心房顫動: ['arrhythmia', 'wct', 'preex'],
  心律調節器失效: ['brady', 'shock', 'avbHigh'],
  '過敏性休克（食物誘發）': ['anaphylaxis', 'shock'],
  急性全身性蕁麻疹: ['allergy'],
  'ACEI 相關血管性水腫': ['airway', 'bradykinin'],
  藥物引起之錐體外症候群: ['eps'],
  苯二氮平類藥物過量: ['altered', 'bzd'],
  降血糖藥過量併低血糖: ['hypogly', 'altered'],
  鈣離子阻斷劑過量: ['brady', 'shock', 'ccbOd'],
  乙型阻斷劑過量: ['brady', 'shock', 'bbOd'],
  疑似急性膽囊炎: ['gi', 'pain', 'fever'],
  '右下腹痛待查（闌尾炎／子宮外孕）': ['gi', 'pain'],
  急性尿滯留: ['pain'],
  疑似深部靜脈栓塞: ['pain'],
  疑似肺栓塞: ['shock', 'pe'],
  尿毒症併意識改變: ['hyperk', 'brady', 'altered'],
  急性肺水腫: ['pulmEdema'],
  癲癇重積待評估: ['seizure', 'rsi'],
  上消化道出血併休克前期: ['medBleed', 'shock', 'gi'],
  過敏性休克: ['anaphylaxis', 'shock'],
  急性精神症狀: ['agitation'],
  精神狀態改變: ['agitation'],
  足月待產: ['ob'],
  到院前分娩: ['ob'],
  疑似一氧化碳中毒: ['toxInhal'],
  頭部外傷: ['minorTrauma'],
  四肢外傷: ['minorTrauma'],
  疑似氣胸: ['chest'],
  頸椎揮鞭損傷: ['minorTrauma', 'pain'],
  單純擦挫傷: ['minorTrauma'],
  輕微擦挫傷: ['minorTrauma'],
  蜂螫併過敏反應: ['anaphylaxis'],
  藥物過敏反應: ['anaphylaxis'],
  疑似硫化氫中毒: ['toxInhal', 'altered', 'rsi'],
  血管迷走性暈厥: ['syncope'],
  姿勢性低血壓: ['syncope'],
  暈厥待查: ['syncope'],
  疑似敗血症: ['sepsis', 'fever', 'altered'],
  疑似吸入性肺炎: ['pneumonia'],
  跌倒併橫紋肌溶解待排除: ['minorTrauma', 'pain'],
  意識改變待查: ['altered'],
  四肢擦挫傷併踝扭傷: ['minorTrauma', 'pain'],
  踝關節扭傷: ['minorTrauma', 'pain'],
  疑似股骨骨折: ['fracture', 'fractureMajor', 'pain'],
  疑似髖部骨折: ['fracture', 'pain'],
  完全性呼吸道異物梗塞: ['airway'],
  熱痙攣: ['heat'],
  疑似熱衰竭: ['heat', 'altered'],
  疑似子宮外孕破裂: ['medBleed', 'shock', 'ob'],
  過度換氣症候群: ['hypervent'],
  自傷後傷口處置: ['minorTrauma'],
  輕度失溫: ['hypotherm'],
  鎮靜麻醉藥過量: ['altered'],
  中度失溫: ['hypotherm', 'altered'],
  疑似鴉片類藥物過量: ['opioid', 'altered'],
  動物咬傷: ['minorTrauma'],
  二度燙傷: ['burn', 'pain'],
  電擊傷: ['burn', 'arrhythmia'],
  酒精中毒併輕微外傷: ['alcohol', 'agitation', 'minorTrauma'],
  多重創傷: ['traumaMajor', 'fracture', 'fractureMajor', 'hemorrhage', 'rsi', 'openFx'],
  胸部鈍挫傷併休克前期: ['traumaMajor', 'chest', 'chestShock', 'hemorrhage', 'shock'],
  壓砸傷併出血性休克: ['traumaMajor', 'crush', 'hemorrhage', 'shock', 'hyperk', 'openFx'],
  // 特殊差分（med-special.js）
  '子癇（妊娠高血壓併抽搐）': ['seizure', 'ob', 'eclampsia', 'htn'],
  重度子癲前症: ['ob', 'eclampsia', 'pain', 'htn'],
  產後大出血: ['ob', 'medBleed', 'hemorrhage', 'shock', 'pph'],
  疑似胎盤早期剝離: ['ob', 'medBleed', 'shock', 'pain'],
  有機磷農藥中毒: ['brady', 'opPest', 'rsi', 'altered'],
  巴拉刈中毒: ['paraquat', 'gi', 'pain'],
  出血性毒蛇咬傷: ['snHemo', 'pain'],
  神經性毒蛇咬傷: ['snNeuro', 'airway', 'rsi'],
  熱射病: ['heatstroke', 'altered', 'fever'],
  潛水減壓症: ['dcs', 'pain'],
  '動脈氣體栓塞（潛水）': ['dcs', 'age', 'stroke'],
  '依托咪酯（喪屍煙彈）中毒': ['altered', 'agitation'],
  安非他命中毒: ['agitation', 'sympath'],
  笑氣濫用致神經病變: [],
  疑似腹主動脈瘤破裂: ['shock', 'medBleed', 'aortic', 'pain'],
  高血壓急症併急性肺水腫: ['pulmEdema', 'htn'],
  甲狀腺風暴: ['fever', 'altered', 'svt', 'thyroid'],
  腎上腺危象: ['shock', 'gi', 'adrenal'],
  高血糖高滲狀態: ['stroke', 'altered', 'hhs'],
  酒精戒斷譫妄: ['agitation', 'seizure', 'withdrawal'],
  疑似流行性腦脊髓膜炎: ['fever', 'sepsis', 'altered', 'infx', 'mening'],
  疑似麻疹: ['fever', 'infx'],
  入境疑似麻疹: ['fever', 'infx'],
  入境疑似登革熱: ['fever'],
  入境疑似呼吸道傳染病: ['fever', 'infx'],
  疑似開放性肺結核: ['infx'],
  '居家呼吸器故障（氣切病人）': ['airway', 'rsi'],
  氣切管阻塞: ['airway'],
  洗腎廔管破裂大出血: ['medBleed', 'hemorrhage', 'shock'],
  重量級病患跌倒無法起身: ['minorTrauma', 'pain'],
  // 日常案類（med-daily.js）
  水母螫傷: ['pain'],
  手指截斷傷: ['minorTrauma', 'pain'],
  咽喉魚刺異物: ['pain'],
  急性高山病: ['gi', 'pain'],
  疑似食道異物: ['pain'],
  疑似足部骨折: ['fracture', 'pain'],
  姑婆芋中毒: ['pain'],
  河豚毒素中毒: ['airway', 'rsi'],
  眼部化學灼傷: ['pain'],
  重量級病患呼吸衰竭: ['pulmEdema', 'pneumonia'],
};

/**
 * 差分診斷禁忌：病況標籤 → 不可給的醫囑。現場依「判讀結果」（emsDxRead）決定避不避開：
 * 判讀漏掉禁忌就照一般流程給藥（結案時有機會釀成嚴重處置失誤）；判讀多出禁忌則白白暫緩該藥。
 * sbp：只在收縮壓低於此值時才算禁忌（相對禁忌；血行動力學穩定仍可謹慎使用）
 * @type {Record<string, { ids: string[], why: string, sev: number, sbp?: number }>}
 */
const EMS_ORDER_CI = {
  rvInf: {
    ids: ['ntg_sl'],
    why: '右心室梗塞合併低血壓，NTG 降低前負荷會讓血壓崩跌（血行動力學穩定時非絕對禁忌）',
    sev: 4,
    sbp: 90,
  },
  lmca: { ids: ['prasugrel'], why: '左主幹病變可能需緊急繞道手術，暫緩 P2Y12 負荷', sev: 3 },
  aortic: {
    ids: ['aspirin_po', 'prasugrel', 'alteplase'],
    why: '主動脈剝離偽裝成心肌梗塞，抗血小板會加劇出血',
    sev: 4,
  },
  pe: { ids: ['ntg_sl'], why: '肺栓塞右心衰竭依賴前負荷，低血壓時 NTG 會讓血壓崩跌', sev: 3, sbp: 100 },
  avbHigh: { ids: ['atropine_iv'], why: '結下高度房室阻滯或節律器失效，atropine 多無效、延誤經皮節律', sev: 2 },
  afib: { ids: ['adenosine_iv'], why: '心房顫動為不規則心律，adenosine 無效且延誤心跳控制', sev: 2 },
  preex: {
    ids: ['adenosine_iv'],
    why: '預激症候群合併心房顫動，阻斷房室結會讓旁路加速傳導、惡化成心室顫動',
    sev: 4,
  },
  bradykinin: { ids: ['epi_im'], why: 'ACEI 引起之緩激肽型血管性水腫對腎上腺素反應差，應優先確保呼吸道', sev: 2 },
  eps: { ids: ['haloperidol', 'metoclopramide'], why: '錐體外症候群再給多巴胺阻斷劑會加重肌張力不全', sev: 3 },
  paraquat: { ids: ['hfnc', 'cpap_bipap'], why: '巴拉刈中毒高濃度氧會加速肺纖維化，血氧低於 88% 才給氧', sev: 3 },
  heatstroke: { ids: ['acetaminophen'], why: '熱射病非感染性發燒，退燒藥無效且傷肝，應立即積極降溫', sev: 2 },
  age: { ids: ['alteplase'], why: '動脈氣體栓塞類中風，溶栓無效且延誤高壓氧', sev: 4 },
  hhs: { ids: ['alteplase'], why: '高血糖高滲狀態類中風表現，溶栓前須先驗血糖', sev: 4 },
  sympath: {
    ids: ['haloperidol'],
    why: '擬交感毒品中毒鎮靜以苯二氮平類為主，haloperidol 加重高體溫與心律不整',
    sev: 2,
  },
  withdrawal: { ids: ['haloperidol'], why: '酒精戒斷譫妄以苯二氮平類為主，haloperidol 降低癲癇閾值', sev: 2 },
  thyroid: { ids: ['adenosine_iv', 'sync_cardio'], why: '甲狀腺風暴為竇性心搏過速，adenosine 與電擊無效', sev: 2 },
};

/**
 * 現場判讀可能的誤讀：[誤讀成的差分, 機率, 判讀正確需要的醫囑節點（判讀複訓）]。
 * EMT-P 到場且醫療指導科技樹已開設對應判讀複訓即判讀正確；未開設時 EMT-P 可能判讀錯誤。
 * 現場只有 EMT-2 時，STEMI 類 12 導程上傳醫療指導醫師群組，只判斷為「急性心肌梗塞」並依流程協助給予 NTG
 * @type {Record<string, [string, number, string[]]>}
 */
const EMS_DX_MISREAD = {
  stemiRv: ['stemiInf', 0.6, ['stemi_read']], // 沒加做 V4R
  stemiAvr: ['nstemi', 0.55, ['stemi_read']], // 廣泛 ST↓ 當成一般缺血，漏看 aVR
  stemiPost: ['nstemi', 0.5, ['stemi_read']], // V1–V3 ST↓ 當成前壁缺血，沒加做 V7–V9
  stemiInf: ['stemiRv', 0.15, ['stemi_read']],
  stemiAnt: ['stemiLat', 0.2, ['stemi_read']],
  stemiLat: ['stemiAnt', 0.2, ['stemi_read']],
  ad: ['nstemi', 0.5, ['rush_pocus', 'blue_pocus', 'efast']], // 沒量兩臂血壓、沒做超音波
  arWellens: ['tNonsp', 0.5, ['stemi_read']], // 胸痛已緩解，T 波倒置當成非特異變化
  arAvb3: ['brSinus', 0.35, ['basic_diag']], // P 波沒對齊看，當成竇性心搏過緩
  arAfRvr: ['arSvt', 0.3, ['basic_diag']], // 速率快時不規則不明顯，當成 SVT
  arAfl: ['arSvt', 0.3, ['basic_diag']],
  arWctStable: ['svtAb', 0.3, ['basic_diag']], // 當成 SVT 合併差異傳導
  arWctIrr: ['svtAb', 0.45, ['basic_diag']],
  alAna: ['alUrt', 0.25, ['basic_diag']], // 只看到疹子，漏評低血壓
  alAngio: ['alAna', 0.5, ['basic_diag']], // 嘴唇腫當成過敏
  txEps: ['szRead', 0.4, ['basic_diag']], // 眼球上吊當成癲癇
  txBzd: ['opRead', 0.4, ['basic_diag']], // 當成鴉片類過量
  vPe: ['nstemi', 0.4, ['stemi_read', 'rush_pocus', 'blue_pocus']], // 右心勞損當成缺血
  // 特殊差分（med-special.js）
  obEclampsia: ['szRead', 0.4, ['basic_diag']], // 沒問懷孕週數，當成一般癲癇：漏給硫酸鎂
  obAbrupt: ['obLabor', 0.35, ['efast', 'rush_pocus']], // 當成產兆，低估內出血
  txOp: ['opRead', 0.35, ['basic_diag']], // 只看到針點瞳孔，漏看大量分泌物：漏給 atropine
  txPq: ['txUnk', 0.4, ['basic_diag']], // 沒問農藥種類，照一般中毒給高濃度氧
  snHemo: ['snNeuro', 0.3, ['basic_diag']], // 蛇種描述不清，抗毒血清選錯
  snNeuro: ['snHemo', 0.35, ['basic_diag']], // 咬傷處不腫，以為是無毒或出血性
  hsStroke: ['sepRead', 0.3, ['basic_diag']], // 沒量核心體溫，當成敗血症給退燒藥
  dvAge: ['strokeRead', 0.4, ['basic_diag']], // 沒問潛水史，當成一般中風
  drEtom: ['szRead', 0.4, ['basic_diag']], // 肌躍當成癲癇
  drMeth: ['psyRead', 0.4, ['basic_diag']], // 當成精神病發作給 haloperidol
  vAaa: ['renalRead', 0.45, ['rush_pocus', 'efast']], // 腰背痛當成腎結石
  mdThy: ['arSvt', 0.4, ['basic_diag']], // 沒問甲狀腺病史，當成 SVT
  mdAdrenal: ['sepRead', 0.4, ['basic_diag']], // 沒問類固醇使用，當成敗血性休克：漏給類固醇
  mdHhs: ['strokeRead', 0.45, ['basic_diag']], // 沒驗血糖，當成中風
  mdDt: ['psyRead', 0.4, ['basic_diag']], // 沒問飲酒史，當成精神病發作
  ifMening: ['sepRead', 0.35, ['basic_diag']], // 沒注意紫斑，未升級飛沫防護
};
/** 誤讀成的差分代碼 → 該判讀會帶出的病況標籤（不在 MED 中的「非 ST 上升急性冠心症」等） */
const EMS_DX_READ_TAGS = {
  stemiInf: ['acs', 'stemi', 'brady'],
  stemiRv: ['acs', 'stemi', 'brady', 'shock', 'rvInf'],
  stemiAnt: ['acs', 'stemi', 'pulmEdema'],
  stemiLat: ['acs', 'stemi'],
  nstemi: ['acs'],
  teleAmi: ['acs'],
  tNonsp: [],
  brSinus: ['brady'],
  arSvt: ['svt'],
  svtAb: ['svt'],
  alUrt: ['allergy'],
  alAna: ['anaphylaxis', 'shock'],
  szRead: ['seizure', 'agitation'],
  opRead: ['opioid', 'altered'],
  obLabor: ['ob'],
  txUnk: ['toxInhal', 'gi'],
  snHemo: ['snHemo', 'pain'],
  snNeuro: ['snNeuro', 'airway', 'rsi'],
  sepRead: ['sepsis', 'fever', 'altered', 'shock'],
  strokeRead: ['stroke'],
  psyRead: ['agitation'],
  renalRead: ['pain'],
};
/** 誤讀時顯示的中文判讀名稱 */
const EMS_DX_READ_N = {
  stemiInf: '急性下壁心肌梗塞',
  stemiRv: '急性下壁合併右心室梗塞',
  stemiAnt: '急性前壁心肌梗塞',
  stemiLat: '急性側壁心肌梗塞',
  nstemi: '非 ST 上升急性冠心症',
  teleAmi: '急性心肌梗塞（醫療指導醫師群組判讀）',
  tNonsp: '胸痛已緩解（T 波非特異變化）',
  brSinus: '竇性心搏過緩',
  arSvt: '陣發性上心室頻脈',
  svtAb: '上心室頻脈合併差異傳導',
  alUrt: '急性全身性蕁麻疹',
  alAna: '過敏性休克',
  szRead: '癲癇發作',
  opRead: '鴉片類藥物過量',
  obLabor: '足月待產（產兆）',
  txUnk: '不明農藥中毒',
  snHemo: '出血性毒蛇咬傷',
  snNeuro: '神經性毒蛇咬傷',
  sepRead: '疑似敗血症',
  strokeRead: '疑似急性腦中風',
  psyRead: '急性精神症狀',
  renalRead: '疑似輸尿管結石',
};

/** 誤讀時的現場發現描述 */
const EMS_DX_READ_F = {
  stemiInf: '12 導程 II、III、aVF ST 段上升（未加做右側導程）',
  stemiRv: '12 導程 II、III、aVF ST 段上升，疑似右心室受影響',
  stemiAnt: '12 導程 V1–V4 ST 段上升',
  stemiLat: '12 導程 I、aVL、V5–V6 ST 段上升',
  nstemi: '12 導程多導程 ST 段下降，未見明確 ST 上升',
  teleAmi: '12 導程心電圖已上傳醫療指導醫師群組，判斷為急性心肌梗塞，依流程協助給予 NTG',
  tNonsp: '胸痛已緩解，12 導程 T 波變化不具特異性',
  brSinus: '心搏過緩，判讀為竇性',
  arSvt: '規則窄 QRS 心搏過速',
  svtAb: '寬 QRS 心搏過速，判讀為上心室頻脈合併差異傳導',
  alUrt: '全身蕁麻疹',
  alAna: '嘴唇舌頭腫脹，判讀為過敏反應',
  szRead: '眼球上吊、頸部扭轉，判讀為癲癇發作',
  opRead: '嗜睡、呼吸偏慢，判讀為鴉片類過量',
  obLabor: '規律腹痛，判讀為產兆',
  txUnk: '服用不明農藥，嘔吐、口腔不適',
  snHemo: '毒蛇咬傷，判讀為出血性蛇毒',
  snNeuro: '毒蛇咬傷，判讀為神經性蛇毒',
  sepRead: '發燒、意識改變、低血壓，判讀為敗血症',
  strokeRead: '單側無力、言語不清，判讀為急性腦中風',
  psyRead: '躁動、胡言亂語，判讀為精神症狀',
  renalRead: '單側腰背絞痛，判讀為輸尿管結石',
};
/** 判讀來源的說明 */
const EMS_DX_SRC_N = {
  tele: '已上傳醫療指導醫師群組',
  tp: 'EMT-P 現場判讀（尚未開設判讀複訓）',
  emt: 'EMT 現場判讀',
};
/**
 * 目前對外顯示的主懷疑與發現：未經判讀複訓的 EMT-P、只有 EMT-2 時顯示現場判讀（不透露是否判錯）
 * @param {Incident} inc @param {Unit[]} [unitsOpt] @returns {{ imp: string, f: string, mis: boolean, note: string }}
 */
function emsShownDx(inc, unitsOpt) {
  const M = inc && inc.pm && inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
  if (!M) return { imp: '', f: '', mis: false, note: '' };
  const rd = M.dx ? emsDxRead(inc, unitsOpt) : null;
  const note = rd && rd.src ? EMS_DX_SRC_N[rd.src] || '' : '';
  if (rd && rd.read !== rd.dx)
    return { imp: EMS_DX_READ_N[rd.read] || M.imp, f: EMS_DX_READ_F[rd.read] || M.f, mis: true, note };
  return { imp: M.imp, f: agriWound(inc) || M.f, mis: false, note };
}

/** 到場救護車小兒救命術持證比例（PHPLS、PALS 取高者，0～1） */
function emsPedsCov(units) {
  return Math.max(certCaseF('phpls', units, true), certCaseF('pals', units, true)) * 4 - 4;
}

/** 案件固定的 0～1 雜湊（不耗用 rng，存讀檔一致） */
function emsIdHash(id, salt) {
  let h = (Math.imul((id | 0) + 1, 2654435761) ^ Math.imul(salt | 0, 40503)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return (h % 10000) / 10000;
}

/**
 * 現場判讀（零 rng() 呼叫）：
 * dx 真實差分、read 採用的判讀、mis 本案是否屬容易判錯的個案、rev 是否因判讀複訓而判讀正確、
 * src 判讀來源（'' 已複訓、tp 未複訓 EMT-P、tele 上傳醫療指導、emt 僅 EMT）
 * @param {Incident} inc @param {Unit[]} [unitsOpt]
 * @returns {{ dx: string, read: string, mis: boolean, rev: boolean, need: string[], src: string }}
 */
function emsDxRead(inc, unitsOpt) {
  const M = inc && inc.pm && inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
  const dx = (M && M.dx) || '';
  const mr = EMS_DX_MISREAD[dx];
  if (!mr) return { dx, read: dx, mis: false, rev: false, need: [], src: '' };
  const mis = emsIdHash(inc.id, 7) < mr[1];
  const units = Array.isArray(unitsOpt) ? unitsOpt : onScene(inc);
  const medic = emsCaseHasParamedic(units);
  if (medic && mr[2].some((id) => emsProtoHas(id))) return { dx, read: dx, mis, rev: mis, need: mr[2], src: '' };
  // 只有 EMT-2：ST 上升心肌梗塞的 12 導程交給醫療指導醫師群組，不分型
  if (!medic && /^stemi/.test(dx)) return { dx, read: 'teleAmi', mis: false, rev: false, need: mr[2], src: 'tele' };
  return { dx, read: mis ? mr[0] : dx, mis, rev: false, need: mr[2], src: medic ? 'tp' : 'emt' };
}

/** 現場有自家救護車且已開通 5G 遠距救護車：生命徵象即時串流到指揮中心 @param {any} inc */
function vsStream(inc) {
  return !!emsProtoEnsure().unlocked.tele5g && onScene(inc).some((u) => isAmb(u) && (u.st === 'work' || u.st === 'tx'));
}
/**
 * 指揮中心看得到的生命徵象：5G 救護車即時串流；沒有 5G 時只有危急個案以無線電報過的那一組。只供顯示，零 rng() 呼叫
 * @param {any} inc @returns {{ v: any, live: boolean } | null}
 */
function vsShown(inc) {
  const pm = inc && inc.pm;
  if (!pm) return null;
  const v = pm.vs2 || pm.vs1;
  if (v && vsStream(inc)) {
    if (!v.hr) return { v, live: true };
    // 監視器數字每兩秒小幅跳動
    const k = Math.floor(S.t / 2),
      j = (/** @type {number} */ i, /** @type {number} */ d) => Math.round((hsh(k, inc.id * 7 + i) * 2 - 1) * d),
      bp = String(v.bp).split('/');
    return {
      v: Object.assign({}, v, {
        hr: Math.max(1, v.hr + j(1, 2)),
        sp: v.sp ? Math.min(100, v.sp + j(2, 1)) : v.sp,
        bp: Math.max(1, (parseInt(bp[0], 10) || 0) + j(3, 2)) + '/' + Math.max(1, (parseInt(bp[1], 10) || 0) + j(4, 1)),
      }),
      live: true,
    };
  }
  if (pm.vsR) return { v: pm.vsR, live: false };
  // 舊存檔沒有記下報過哪一組：ROSC、送醫前預告，以及有平面圖的危急案件都已經報過
  const M = pm.cc !== undefined ? MED[pm.cc] : null,
    said = pm.ohcaRosc || (inc.fl && inc.fl.hospPre) || (!isEmsCase(inc) && (pm.ohca || pm.als || (M && M.lv >= 1)));
  return v && said ? { v: pm.roscVs || v, live: false } : null;
}

/** 本案收縮壓（優先用現場量測） @param {Incident} inc */
function emsCaseSbp(inc) {
  const pm = (inc && inc.pm) || {};
  const vs = pm.vs2 || pm.vs1;
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  const bp = (vs && vs.bp) || (M && M.bp) || '120/80';
  return parseInt(String(bp), 10) || 120;
}

/**
 * 本案禁忌醫囑（零 rng() 呼叫）：real 真的有此禁忌、seen 判讀有看出（或誤讀出）此禁忌；
 * 相對禁忌（sbp）依現場血壓決定，血壓穩定時不算禁忌
 * @param {Set<string>} tags 真實標籤 @param {Set<string>} readTags 判讀標籤 @param {number} [sbp]
 */
function emsCaseCi(tags, readTags, sbp) {
  /** @type {Record<string, { why: string, sev: number, real: boolean, seen: boolean }>} */
  const ban = {};
  for (const t in EMS_ORDER_CI) {
    const c = EMS_ORDER_CI[t];
    if (c.sbp && (sbp || 120) >= c.sbp) continue;
    const real = tags.has(t),
      seen = readTags.has(t);
    if (!real && !seen) continue;
    for (const id of c.ids) {
      const b = ban[id];
      ban[id] = b
        ? { why: real ? c.why : b.why, sev: Math.max(b.sev, c.sev), real: b.real || real, seen: b.seen || seen }
        : { why: c.why, sev: c.sev, real, seen };
    }
  }
  return ban;
}

/** 差分 → 到院後救護車額外停駐（秒）與原因：傳染病終期消毒、潛水傷害改送高壓氧中心 */
const EMS_DX_DOWN = {
  ifMening: [14, '飛沫傳染，救護車終期消毒'],
  ifMeasles: [16, '空氣傳染，救護車終期消毒'],
  ifTb: [16, '空氣傳染，救護車終期消毒'],
  dvDcs: [8, '改送高壓氧中心'],
  dvAge: [8, '改送高壓氧中心'],
};
/** 本案到院後額外停駐（零 rng()） @param {Incident | null | undefined} inc */
function emsCaseDownWait(inc) {
  const M = inc && inc.pm && inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
  const d = M && M.dx ? EMS_DX_DOWN[M.dx] : null;
  return d ? d[0] : 0;
}
