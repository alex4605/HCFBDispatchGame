// 預立醫囑節點（一次核定、包含多項用藥或處置）：parts 各有自己的適應症、禁忌、失誤風險與加成
import type { EmsProtoNode } from './ems-tree';

/** 舊存檔的醫囑代號 → 現在所屬的節點（節點內的用藥代號由 parts 自動對應，不必列） */
export const EMS_PROTO_OLD_ID: Record<string, string> = {
  crit_pharm: 'adv_pharm',
  cold_chain: 'ctrl_drug',
  abx_steward: 'abx',
};

export const EMS_PROTO_TREE_COMBO: EmsProtoNode[] = [
  {
    id: 'acls_recert',
    name: '基礎高級救命術 (ACLS)',
    dose: 'ACLS 每 2 年複訓；Epinephrine、Amiodarone、葡萄糖為現行給藥',
    indication: '到院前高級救命術（ALS）的核心資格：心律判讀、高品質 CPR、氣道處置，以及 OHCA 與低血糖的基本用藥。',
    contra: '認證逾期者不得執行預立醫囑給藥與手動電氣治療，須改依線上醫療指導或 BLS 規範處置。',
    branch: '核心認證',
    col: 0,
    row: 4,
    prereqs: [],
    px: { s: 0, sys: 0, tr: 0 },
    defaultUnlocked: true,
    effectLabel: '現行基準已核定 · OHCA 用藥與低血糖處置',
    desc: '全市 EMT-P 的共同基準，也是其他預立醫囑、診斷學與電氣治療的起點。',
    bonus: {},
    parts: [
      {
        id: 'epi_ohca',
        name: 'Epinephrine (IVP)',
        dose: '1 mg #1 IV/IO q3–5min（稀釋 1:10,000）',
        indication:
          '到院前心肺功能停止（OHCA）：不可電擊心律（Asystole／PEA）應儘早給藥；可電擊心律（VF／pVT）於第 2 次去顫後給藥。',
        contra: 'OHCA 無絕對禁忌；須確認 IV／IO 暢通並於推注後以 20 mL 生理食鹽水沖管及抬高肢體，避免外滲。',
        bonus: {},
      },
      {
        id: 'amio_arr',
        name: 'Amiodarone',
        dose: '300 mg（150 mg #2）IV/IO → 次劑 150 mg',
        indication: '經至少 3 次去顫電擊仍持續或反覆發作之頑強性心室顫動（VF）或無脈性心室頻脈（pVT）。',
        contra: '有脈搏之多型性心室頻脈（Torsades de Pointes）或明顯 QT 延長禁用；ROSC 後須留意低血壓與心搏過緩。',
        bonus: {},
      },
      {
        id: 'd50w_gluc',
        name: 'D50W / D10W 葡萄糖靜注',
        dose: 'D50W 20–40 mL 或 D10W 100–250 mL IV 滴定',
        indication:
          '指尖血糖檢測確認低血糖（< 60–70 mg/dL）合併意識模糊、嗜睡、抽搐、行為異常或類中風單側無力，且無法安全口服糖水者。',
        contra:
          '推注前必確認靜脈留置針回血通暢（D50W 高張外滲易致組織壞死，臨床優先稀釋或改用 D10W 滴注）；10 分鐘後複測血糖與意識。',
        certB: 'amls',
        bonus: { neuro: 0.05, qual: 2 },
      },
    ],
  },
  {
    id: 'adv_pharm',
    name: '進階與重症藥理學',
    dose: '高警訊藥物滴定・輸液幫浦・升壓、溶栓與降鉀用藥',
    indication:
      '培訓資深 EMT-P 掌握血管活性藥物滴定、電解質穩定、鎮靜與重症用藥整合，是到院前醫師與重症處置的共同基礎。',
    contra:
      '高警訊藥物須雙人覆誦核對並統一稀釋濃度標籤；給藥時間、滴定速率與前後生命徵象都要登錄，並提前通報急救責任醫院。',
    branch: '藥理體系',
    col: 1,
    row: 13.2,
    prereqs: ['basic_pharm'],
    px: { s: 0, sys: 90, tr: 3.5 },

    effectLabel: '全救護處置 +5% · 解鎖鎮靜、電解質、降壓與重症用藥',
    desc: '從藥物交互作用、幫浦劑量計算到重症用藥指引一次訓練完成。',
    bonus: { spd: 0.05, qual: 7 },
  },
  {
    id: 'ctrl_drug',
    name: '藥品管理制度',
    dose: '管制藥雙人核對與電子藥櫃・2–8°C 冷鏈與自動告警',
    indication:
      '建置第 2 至 4 級管制藥品的隨車配賦、交班清點與空安瓿繳回，以及全血、Rocuronium、胰島素等需冷藏藥品的溫控與輪替。',
    contra:
      '未落實雙人盤點、殘餘藥液銷毀見證或空安瓿繳回屬重大內控缺失；保冷箱溫度超標的血品與藥品一律報廢，不得使用。',
    branch: '管制藥品',
    col: 1,
    row: 14.3,
    prereqs: ['basic_pharm'],
    px: { s: 2, sys: 140, tr: 1.1 },

    effectLabel: '解鎖管制藥、全血、Rocuronium 與到院前醫師',
    desc: '管制藥與冷藏藥品共用一套領用、盤點與稽核流程。管制藥仍須車載藥櫃，冷藏藥品仍須車載保冷箱。',
    bonus: { qual: 6 },
  },
  {
    id: 'antiplatelet',
    name: '抗血小板藥',
    dose: 'Aspirin 300 mg 嚼服；確認 STEMI 後加 Prasugrel 20 mg',
    indication: '急性冠心症胸痛先給 Aspirin；完成 12 導程判讀複訓後，確認 STEMI 的病患再加上 Prasugrel 負荷劑量。',
    contra:
      '疑似主動脈剝離、活動性出血或對水楊酸過敏者禁用；曾中風或 TIA 者不可給 Prasugrel；左主幹病變可能需要緊急開胸，暫緩 Prasugrel。',
    branch: '基礎給藥',
    col: 1,
    row: 4.4,
    prereqs: ['basic_diag'],
    px: { s: 0.31, sys: 0, tr: 0.5 },

    effectLabel: '心肌梗塞處置 +7%；STEMI 再 +8%（需 12 導程判讀複訓）',
    desc: '到院前就開始抑制血小板凝集，縮短血管再通前的缺血時間。',
    bonus: {},
    parts: [
      {
        id: 'aspirin_po',
        name: 'Aspirin 300 mg PO',
        dose: '100 mg × 3 顆嚼碎吞服（非腸溶劑型優先）',
        indication:
          '經 12 導程評估疑似急性冠心症（ACS／STEMI）之典型或非典型缺血性胸痛（胸悶壓迫感、冒冷汗、輻射至左臂或下巴），且病患意識清醒可安全吞嚥。',
        contra:
          '已知水楊酸／NSAIDs 過敏、活動性消化道出血、疑似主動脈剝離（撕裂感背痛／雙臂血壓差）或剛發生嚴重出血創傷者禁用。',
        bonus: { cardiac: 0.07, qual: 2 },
      },
      {
        id: 'prasugrel',
        name: 'Prasugrel 20 mg PO',
        dose: '20 mg 單次口服負荷劑量（台灣與日本核准的亞洲劑量；歐美為 60 mg）',
        indication:
          '12 導程確認 STEMI 並已完成心導管室（PCI）啟動之病患，經線上醫療指導醫師確認後提前給予第二種抗血小板負荷劑量，縮短血管再通血栓負荷。',
        contra:
          '活動性出血、曾中風或 TIA 者禁用；疑似主動脈剝離不可給。75 歲以上一般不建議使用，體重 < 60 kg 出血風險較高，兩者都不是絕對禁忌，由醫療指導醫師決定。',
        need: 'stemi_read',
        bonus: { cardiac: 0.08, qual: 3 },
      },
    ],
  },
  {
    id: 'electrolyte',
    name: '電解質與代謝解毒',
    dose: '葡萄糖酸鈣・碳酸氫鈉・胰島素＋葡萄糖',
    indication: '高血鉀（洗腎未透、心電圖寬 QRS）、壓砸症候群脫困前後，以及鈣離子阻斷劑、乙型阻斷劑中毒。',
    contra:
      '鈣劑與碳酸氫鈉不可走同一條管路；給胰島素前後都要測血糖；毛地黃中毒慎用鈣劑。胰島素須醫師到場並有車載保冷箱。',
    branch: '進階給藥',
    col: 2,
    row: 11,
    prereqs: ['adv_pharm'],
    px: { s: 0.12, sys: 0, tr: 1.1 },

    effectLabel: '高血鉀、壓砸傷與心血管藥物中毒 +4～5% · ROSC +3%；醫師到場時胰島素再 +6%',
    desc: '先以鈣劑穩定心肌，再用碳酸氫鈉與胰島素把血鉀移回細胞內；高劑量胰島素也能改善阻斷劑中毒的心臟收縮。',
    bonus: {},
    parts: [
      {
        id: 'calcium_gluconate',
        name: 'Calcium Gluconate 10%',
        dose: '10% 1–3 g（10–30 mL）IV 緩推 2–3 分鐘',
        indication:
          '疑似高血鉀危象（洗腎未透、心電圖高尖 T 波或寬 QRS）、建物倒塌壓砸症候群（Crush）脫困釋壓前心肌保護、鈣通道阻斷劑過量及硫酸鎂中毒拮抗。',
        contra:
          '嚴禁與碳酸氫鈉同管路混合（會產生沉澱堵塞）；毛地黃（Digoxin）中毒慎用；給藥全程連續監測心電圖 QRS 寬度是否收窄。',
        bonus: { trauma: 0.05, cardiac: 0.05, rosc: 0.02, qual: 2 },
      },
      {
        id: 'sodium_bicarb',
        name: 'Sodium Bicarbonate 8.4%',
        dose: '1 mEq/kg IV 緩推（成人 50 mEq）',
        indication: '高血鉀併心律不整、壓砸症候群脫困前、三環抗憂鬱劑過量併寬 QRS，以鹼化血液讓鉀離子回到細胞內。',
        contra: '不可與 Calcium 同一條管路（會沉澱）；呼吸道未確保時給藥會加重呼吸性酸中毒；一般 OHCA 不常規使用。',
        bonus: { neuro: 0.05, trauma: 0.04, rosc: 0.01, qual: 1 },
      },
      {
        id: 'ri_d50w',
        name: 'RI + D50W 胰島素＋葡萄糖',
        dose: '正規胰島素 RI 10 U IVP + D50W 50 mL（25 g）IV',
        indication:
          '先以 Calcium Gluconate 穩定心肌後，針對嚴重高血鉀（洗腎未透、壓砸症候群脫困、心電圖寬 QRS／正弦波）迅速將血鉀移入細胞內降低致命心律不整風險；高劑量胰島素亦用於鈣離子與乙型阻斷劑中毒。',
        contra:
          '給藥前必測指尖血糖（若原始血糖 > 250 mg/dL 可減量或暫緩 D50W），之後每 15–30 分鐘複測血糖防延遲性低血糖；高警訊藥物，須醫師到場執行；需車載保冷箱儲運。',
        md: 1,
        reqEquip: 'cooler',
        bonus: { trauma: 0.06, cardiac: 0.06, rosc: 0.03, qual: 4 },
      },
    ],
  },
  {
    id: 'shock_lung_us',
    name: '休克與肺部超音波 (RUSH／BLUE)',
    dose: 'RUSH：心臟・容積・大血管；BLUE：雙側肺區掃描',
    indication: '不明原因休克以 RUSH 找原因，急性呼吸困難以 BLUE 區分肺水腫、氣喘、氣胸與肺炎。',
    contra: '不可因掃描延誤止血與後送，每次控制在 2～3 分鐘內；皮下氣腫會遮蔽影像，判讀須配合聽診與血壓。',
    branch: '超音波',
    col: 4,
    row: 3.3,
    prereqs: ['efast'],
    px: { s: 0, sys: 10, tr: 1.6 },
    cert: 'pocus2',
    reqEquip: 'ultrasound',
    effectLabel: '休克處置 +8% · 呼吸急症鑑別 +7%（需超音波）',
    desc: '完成 eFAST 之後的進階協議，讓現場能分辨該輸液、該升壓，還是該利尿。',
    bonus: {},
    parts: [
      {
        id: 'blue_pocus',
        name: 'BLUE 肺部超音波協議',
        dose: '雙側 6 點肺區掃描（A/B-lines・肺滑動・實質化）',
        indication:
          '急性呼吸困難床邊 3 分鐘快速鑑別：區分心因性肺水腫（雙側瀰漫 B-lines）、COPD／氣喘（A-profile）、氣胸（無滑動＋Lung point）與肺炎實質化。',
        contra: '重度皮下氣腫或胸壁厚重敷料會遮蔽超音波成像，判讀結果須與臨床聽診、血壓及 SpO₂ 綜合評估。',
        bonus: { resp: 0.07, qual: 3 },
      },
      {
        id: 'rush_pocus',
        name: 'RUSH 休克超音波協議',
        dose: 'HI-MAP 掃描：Pump（心）・Tank（容積）・Pipes（大血管）',
        indication:
          '不明原因低血壓與休克之到院前鑑別（心因性、低血容性、阻塞性肺栓塞／心包填塞、分佈性敗血休克），指導精準輸液或及早升壓。',
        contra: '不可因詳細量測延誤明顯大出血之緊急止血與轉送，每次床邊掃描應控制在 2 分鐘內完成。',
        bonus: { cardiac: 0.08, spd: 0.03, qual: 3 },
      },
    ],
  },
  {
    id: 'decomp',
    name: '張力性氣胸減壓',
    dose: '14G 刺針減壓；醫師在場時可做手指胸腔減壓',
    indication: '張力性氣胸造成低血壓或阻塞性休克，以及創傷性心跳停止的胸腔減壓。',
    contra: '單純穩定的氣胸不應穿刺；手指減壓僅限昏迷插管或創傷性心跳停止，且須到院前醫師在場執行。',
    branch: '戰術創傷',
    col: 2,
    row: 4.4,
    prereqs: ['basic_diag'],
    px: { s: 0.5, sys: 0, tr: 2.1 },
    certB: 'phtls',
    reqEquip: 'trauma_tac',
    effectLabel: '重大創傷 +8%；醫師到場時再 +10%（需戰術創傷包）',
    desc: 'EMT-P 先以刺針減壓，醫師到場後改用更可靠的手指減壓。',
    bonus: {},
    parts: [
      {
        id: 'needle_decomp',
        name: '刺針胸腔減壓',
        dose: '14G 8 cm 減壓針・第 4/5 肋間腋前線（或第 2 肋間鎖骨中線）',
        indication:
          '胸部外傷或自發性氣胸惡化為張力性氣胸：單側呼吸音消失、頸靜脈怒張、氣管偏移合併低血壓／阻塞性休克，或由 eFAST 確認無肺滑動徵之瀕死個案。',
        contra:
          '單純穩定氣胸不應盲目穿刺；進針必緊貼肋骨上緣避開肋間神經血管束，減壓後須持續監測是否再次堵塞或需進階引流。',
        certB: 'phtls',
        reqEquip: 'trauma_tac',
        bonus: { trauma: 0.08, rosc: 0.02, qual: 3 },
      },
      {
        id: 'finger_decomp',
        name: '手指胸腔減壓',
        dose: '第 4/5 肋間腋前線切開鈍剝進入胸膜腔（Simple Thoracostomy）',
        indication:
          '創傷性心跳停止（Traumatic Arrest）雙側減壓、厚實胸壁致刺針減壓失敗或血氣胸復發之重度張力性氣胸，提供較刺針更可靠之持續洩壓通道。',
        contra:
          '僅限昏迷插管正壓通氣或創傷心跳停止個案實施；清醒自主呼吸病患嚴禁開胸製造開放性氣胸，操作須落實無菌與防銳器割傷。',
        md: 1,
        certB: 'phtls',
        reqEquip: 'trauma_tac',
        bonus: { trauma: 0.1, rosc: 0.03, qual: 4 },
      },
    ],
  },
  {
    id: 'cric',
    name: '環甲膜切開',
    dose: '套管針穿刺給氧；醫師在場時可做外科切開',
    indication: '上呼吸道嚴重阻塞，無法插管也無法給氧（CICO）時的最後一道氣道處置。',
    contra:
      '穿刺只能暫時給氧約 30～45 分鐘；上呼吸道完全阻塞時吐不出氣，噴射給氧會造成氣壓傷；12 歲以下兒童禁用外科切開；外科切開須到院前醫師在場執行。',
    branch: '外科氣道',
    col: 4,
    row: 6.6,
    prereqs: ['intub'],
    px: { s: 0.5, sys: 0, tr: 2.5 },

    effectLabel: '完全氣道阻塞 +8%；醫師到場時再 +12%',
    desc: 'EMT-P 先穿刺爭取時間，醫師到場後建立確定性外科氣道。',
    bonus: {},
    parts: [
      {
        id: 'needle_cric',
        name: '針刺環甲膜切開術',
        dose: '14–16G 套管針經環甲膜穿刺 → 高壓噴射給氧（Jet ventilation）',
        indication:
          '無法插管、無法給氧（CICO）且上呼吸道嚴重阻塞（異物、會厭炎、血管性水腫），為搶時間的暫時氧合；12 歲以下兒童首選的緊急侵入性氣道。',
        contra:
          '噴射給氧要靠上呼吸道仍有縫隙才能吐氣，完全阻塞時會氣壓傷，須改低流量並盡快做外科切開；僅能暫時給氧（約 30–45 分鐘），須盡快換成確定性氣道；喉部骨折或解剖位置無法觸摸時改由醫師執行外科切開。',
        bonus: { resp: 0.08, qual: 2 },
      },
      {
        id: 'surgical_cric',
        name: '外科環甲膜切開術',
        dose: 'Scalpel–Bougie–Tube：橫切環甲膜 → 探條引導 6.0 氣管內管',
        indication:
          '成人無法插管、無法給氧（CICO）時建立確定性外科氣道：顏面重創、上呼吸道燒傷、喉頭水腫、異物無法移除。須到院前醫師在場執行。',
        contra:
          '12 歲以下兒童（環甲膜過小）禁用，改用針刺；喉部骨折、氣管斷裂者應考慮更下方的氣管切開；須醫師執行並記錄。',
        md: 1,
        bonus: { resp: 0.12, qual: 3 },
      },
    ],
  },
  {
    id: 'antihtn',
    name: '降壓藥',
    dose: 'Labetalol 緩推；Nicardipine 以輸液幫浦滴定',
    indication: '高血壓急症、主動脈剝離控制血壓，以及重度子癲前症與子癇的血壓控制。',
    contra: '低血壓與休克禁用；氣喘、心搏過緩、高度房室阻滯不可用 Labetalol；降壓過快會造成腦部灌流不足。',
    branch: '進階給藥',
    col: 4,
    row: 14.3,
    prereqs: ['adv_pharm'],
    px: { s: 0.15, sys: 0, tr: 0.9, inf: 'ivpump' },

    effectLabel: '高血壓急症／主動脈剝離 +5～6% · 子癲前症 +4%',
    desc: '可以推注，也可以用幫浦慢慢調整；降太快和降不下來一樣危險。',
    bonus: {},
    parts: [
      {
        id: 'labetalol',
        name: 'Labetalol IV',
        dose: '10–20 mg IV 緩推 2 分鐘，每 10 分鐘可重複（總量 300 mg）',
        indication: '重度子癲前症與子癇血壓控制、主動脈剝離（同時降心跳與血壓）、高血壓急症。',
        contra: '氣喘、心搏過緩、心衰竭、高度房室阻滯禁用；古柯鹼或安非他命中毒慎用。',
        bonus: { cardiac: 0.05, neuro: 0.04, qual: 2 },
      },
      {
        id: 'nicardipine',
        name: 'Nicardipine IV',
        dose: '5 mg/h 起，每 5–15 分鐘調升 2.5 mg/h（最高 15 mg/h），須 IV Pump',
        indication: '高血壓急症併急性肺水腫、主動脈剝離控制血壓、腦出血或溶栓前血壓須降至 185/110 以下。',
        contra: '低血壓、休克、嚴重主動脈瓣狹窄禁用；降壓過快會造成腦部灌流不足。',
        bonus: { cardiac: 0.06, stroke: 0.03, qual: 2 },
      },
    ],
  },
  {
    id: 'pressor',
    name: '升壓藥',
    dose: 'Push-Dose Epinephrine 推注；Norepinephrine 幫浦滴定',
    indication: 'ROSC 後低血壓、輸液後仍低血壓的敗血性或心因性休克，維持腦與冠狀動脈灌流。',
    contra: '失血性休克應優先止血與輸血；自行稀釋容易算錯濃度，須雙人核對；周邊輸注須定時檢查有無外滲。',
    branch: '進階給藥',
    col: 5,
    row: 2.2,
    prereqs: ['prehosp_md', 'adv_pharm'],
    px: { s: 0.15, sys: 0, tr: 1.1, inf: 'ivpump' },

    effectLabel: '休克與 ROSC 後處置 +6% · ROSC 最多 +6%',
    desc: '幫浦接上前先以推注撐住血壓，再改成持續滴定，避免送醫途中再次心跳停止。',
    bonus: {},
    parts: [
      {
        id: 'push_epi',
        name: 'Push-Dose Epinephrine',
        dose: '1:100,000（10 mcg/mL）每 2–5 分鐘 0.5–2 mL IV',
        indication: 'ROSC 後低血壓、插管前後血壓掉、過敏或敗血性休克，在升壓劑幫浦接上前先撐住血壓。',
        contra: '自行稀釋容易算錯濃度（與 1 mg/mL 混淆會造成致命高血壓或心律不整）；須雙人核對。',
        bonus: { cardiac: 0.06, rosc: 0.02, qual: 2 },
      },
      {
        id: 'norepi',
        name: 'Norepinephrine',
        dose: '0.05–0.3 mcg/kg/min 輸液幫浦微量滴定',
        indication:
          'ROSC 後持續低血壓（SBP < 90 或 MAP < 65 mmHg）、輸液復甦後仍低血壓之敗血性休克或心因性休克，維持腦與冠狀動脈灌流。',
        contra:
          '失血性休克應優先止血與輸血（LTOWB）而非單靠升壓；周邊靜脈輸注須選近端大靜脈（肘窩以上）且每 10 分鐘檢視穿刺點防外滲壞死。',
        bonus: { rosc: 0.04, cardiac: 0.06, spd: 0.03 },
      },
    ],
  },
  {
    id: 'abx',
    name: '到院前抗生素',
    dose: '採血液培養後給首劑 Ceftriaxone 或 Cefazolin',
    indication: '敗血症與細菌性腦膜炎給 Ceftriaxone；開放性骨折給 Cefazolin，並建立敗血症篩檢與抗藥性監測流程。',
    contra: '給藥前先採血液培養，並確認有無頭孢菌素或青黴素嚴重過敏史；Ceftriaxone 不可與含鈣輸液同一管路。',
    branch: '感染管理',
    col: 5,
    row: 7.7,
    prereqs: ['prehosp_md', 'poct'],
    px: { s: 0.15, sys: 40, tr: 1.2 },

    effectLabel: '全救護處置 +2% · 敗血症 +2% · 腦膜炎 +8% · 開放性骨折 +6%',
    desc: '與醫院感染科共同訂定篩檢與給藥流程，把首劑抗生素提前到現場。大型試驗沒有看到敗血症死亡率下降，主要價值在流程與腦膜炎等時間緊迫的個案。',
    bonus: { spd: 0.02, qual: 4 },
    parts: [
      {
        id: 'ceftriaxone',
        name: 'Ceftriaxone',
        dose: '2 g IV/IO（兒童 50–100 mg/kg）',
        indication:
          '疑似敗血性休克、細菌性腦膜炎（含流行性腦脊髓膜炎）且後送時間長者，在血液培養採檢後給予首劑廣效抗生素。',
        contra: '頭孢菌素嚴重過敏史者禁用；新生兒高膽紅素血症禁用；不可與含鈣輸液同一管路給藥。',
        bonus: { resp: 0.08, qual: 3 },
      },
      {
        id: 'cefazolin',
        name: 'Cefazolin',
        dose: '2 g IV/IO（體重 ≥ 120 kg 給 3 g）',
        indication: '開放性骨折與重大軟組織傷口，在受傷後 1 小時內給予預防性抗生素，降低深部感染與骨髓炎。',
        contra: '頭孢菌素或嚴重青黴素過敏史者禁用；第三型開放性骨折與汙染傷口須由醫院追加革蘭氏陰性菌涵蓋。',
        bonus: { trauma: 0.06, qual: 2 },
      },
    ],
  },
  {
    id: 'msu',
    name: '行動中風救護車 (MSU)',
    dose: '車載 CT・遠距神經內科・現場給 Alteplase（rt-PA）',
    indication:
      '疑似急性腦中風時由分流護理師請求（玩家無法主動派遣）；車上電腦斷層排除出血後，於發病 4.5 小時內現場溶栓。',
    contra: '未以電腦斷層排除出血前絕對不可溶栓；全市只有一台，非中風個案不應佔用。',
    branch: '中風照護',
    col: 5,
    row: 6.6,
    prereqs: ['prehosp_md', 'poct'],
    px: { s: 0, sys: 3514, tr: 0.3, inf: 'ivpump' },

    effectLabel: '分流護理師可請求 MSU 到場 · 腦中風處置 +14%',
    desc: '配備頭部電腦斷層與遠距神經內科會診，把溶栓治療帶到現場。',
    bonus: {},
    parts: [
      {
        id: 'alteplase',
        name: 'Alteplase (rt-PA)',
        dose: '0.9 mg/kg（上限 90 mg；10% IVP，90% 滴 60 分）',
        indication:
          '行動中風治療車（MSU）車載頭部 CT 排除顱內出血後，確認急性缺血性腦中風（最後正常時間 LKW ≤ 4.5 小時）具失能風險並經遠距神經內科核准。',
        contra:
          '未做腦部 CT 排除出血絕對禁用；近 3 個月內重大腦傷／中風／顱內手術、活動性內出血、血壓無法控制於 < 185/110 mmHg 或服用抗凝血劑者禁用。',
        msu: 1,
        bonus: { stroke: 0.14, neuro: 0.06, qual: 5 },
      },
    ],
  },
];
