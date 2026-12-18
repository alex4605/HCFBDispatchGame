// @ts-check
// 預立醫囑科技樹資料：分層、必要車載器材、各醫囑節點（純資料，邏輯見 ems-proto.js）

// ═══════════════════════════════════════════════════════════════
// 預立醫囑科技樹（Prehospital Standing Orders Tech Tree）
// ═══════════════════════════════════════════════════════════════

export const EMS_PROTO_TIERS = [
  '基礎認證核心學門',
  '東亞主流預立醫囑',
  '歐美主流預立醫囑',
  '進階床邊診斷系統',
  '戰術與重症系統',
  '到院前醫師與外科介入',
  '國際頂尖救護系統',
  '前瞻與次世代救護',
];

/**
 * 預立醫囑所需之救護車載硬體對照表（能力須車上配備對應器材方可於實戰發揮效力）
 */
/** 車載器材配置中的單一器材（`u.cfg.items` 元素） */
export interface EmsCfgItem {
  slot: string;
  tier: string;
}

export interface EmsEquipReq {
  label: string;
  short: string;
  check: (u: any) => boolean;
}

export const EMS_EQUIP_REQS: Record<string, EmsEquipReq> = {
  portable_monitor: {
    label: '複合式攜行生理監視器（取代傳統獨立 AED）',
    short: '複合監視器',
    check: (u) => {
      if (u && u.vstats && u.vstats.hasPortableMonitor) return true;
      return !!(
        u &&
        u.cfg &&
        Array.isArray(u.cfg.items) &&
        u.cfg.items.some((it: EmsCfgItem) => it.slot === 'monitor' && it.tier === 'portable')
      );
    },
  },
  ultrasound: {
    label: '攜帶式／平板超音波（POCUS）',
    short: '超音波',
    check: (u) => {
      if (u && u.vstats && u.vstats.ultrasoundOn) return true;
      return !!(
        u &&
        u.cfg &&
        Array.isArray(u.cfg.items) &&
        u.cfg.items.some((it: EmsCfgItem) => it.slot === 'ultrasound' && it.tier !== 'none')
      );
    },
  },
  cpap_or_vent: {
    label: 'CPAP / HFNC 氧療系統（或多模式攜帶型呼吸機）',
    short: 'CPAP/HFNC',
    check: (u) => {
      if (u && u.vstats && (u.vstats.cpapOn || u.vstats.ventTier === 'multi')) return true;
      return !!(
        u &&
        u.cfg &&
        Array.isArray(u.cfg.items) &&
        u.cfg.items.some(
          (it: EmsCfgItem) => (it.slot === 'cpap' && it.tier !== 'none') || (it.slot === 'vent' && it.tier === 'multi'),
        )
      );
    },
  },
  vent: {
    label: '攜帶型呼吸機（CMV 或多模式）',
    short: '攜帶呼吸機',
    check: (u) => {
      if (u && u.vstats && u.vstats.ventOn) return true;
      return !!(
        u &&
        u.cfg &&
        Array.isArray(u.cfg.items) &&
        u.cfg.items.some((it: EmsCfgItem) => it.slot === 'vent' && it.tier !== 'none')
      );
    },
  },
  trauma_tac: {
    label: '戰術創傷包（含胸腔減壓針／減壓套件）',
    short: '戰術創傷包',
    check: (u) => {
      if (u && u.vstats && u.vstats.traumaTac) return true;
      return !!(
        u &&
        u.cfg &&
        Array.isArray(u.cfg.items) &&
        u.cfg.items.some((it: EmsCfgItem) => it.slot === 'trauma' && it.tier === 'tactical')
      );
    },
  },
  ctrlbox: {
    label: '車載電子密碼管制藥品櫃',
    short: '管制藥品櫃',
    check: (u) => {
      if (u && u.vstats && u.vstats.ctrlBoxOn) return true;
      return !!(
        u &&
        u.cfg &&
        Array.isArray(u.cfg.items) &&
        u.cfg.items.some((it: EmsCfgItem) => it.slot === 'ctrlbox' && it.tier !== 'none')
      );
    },
  },
  cooler: {
    label: '2–8°C 醫療級車載保冷箱',
    short: '車載保冷箱',
    check: (u) => {
      if (u && u.vstats && (u.vstats.coolerOn || u.vstats.bloodOn)) return true;
      return !!(
        u &&
        u.cfg &&
        Array.isArray(u.cfg.items) &&
        u.cfg.items.some((it: EmsCfgItem) => (it.slot === 'cooler' || it.slot === 'bloodwarmer') && it.tier !== 'none')
      );
    },
  },
  fluidwarmer: {
    label: '可攜式輸液加溫器（39°C）',
    short: '輸液加溫器',
    check: (u) => {
      if (u && u.vstats && (u.vstats.fluidWarmerOn || u.vstats.bloodOn)) return true;
      return !!(
        u &&
        u.cfg &&
        Array.isArray(u.cfg.items) &&
        u.cfg.items.some(
          (it: EmsCfgItem) => (it.slot === 'fluidwarmer' || it.slot === 'bloodwarmer') && it.tier !== 'none',
        )
      );
    },
  },
  blood_transfusion: {
    label: '車載保冷箱＋輸液加溫器（或全血輸血箱）',
    short: '保冷箱＋加溫器',
    check: (u) => {
      if (!u) return false;
      if (u.vstats && (u.vstats.bloodOn || (u.vstats.coolerOn && u.vstats.fluidWarmerOn))) return true;
      if (u.cfg && Array.isArray(u.cfg.items)) {
        const hasBw = u.cfg.items.some((it: EmsCfgItem) => it.slot === 'bloodwarmer' && it.tier !== 'none');
        if (hasBw) return true;
        const hasClr = u.cfg.items.some((it: EmsCfgItem) => it.slot === 'cooler' && it.tier !== 'none');
        const hasFw = u.cfg.items.some((it: EmsCfgItem) => it.slot === 'fluidwarmer' && it.tier !== 'none');
        return hasClr && hasFw;
      }
      return false;
    },
  },
};

export interface EmsProtoNode {
  id: string;
  name: string;
  dose: string;
  indication: string;
  contra: string;
  branch: string;
  col: number;
  row: number;
  prereqs: string[];
  /** 價格：s 每分隊佈點藥材、sys 系統建置（一次）、tr 每分隊教育訓練（萬元） */
  px: { s: number; sys: number; tr: number; inf?: string };
  defaultUnlocked?: boolean;
  reqEquip?: string;
  /** 須醫師到場（Doctor Car 或特搜醫療組）才能執行 */
  md?: number;
  /** 須行動中風救護車到場才能執行 */
  msu?: number;
  /** 須開辦之證照課程（開放門檻，效果依現場持證比例 0.5～1 倍） */
  cert?: string;
  /** 加成證照（效果依現場持證比例最多 +25%） */
  certB?: string;
  effectLabel: string;
  desc: string;
  bonus: {
    spd?: number;
    rosc?: number;
    qual?: number;
    trauma?: number;
    resp?: number;
    cardiac?: number;
    stroke?: number;
    neuro?: number;
  };
}

export const EMS_PROTO_TREE: EmsProtoNode[] = [
  // ═══ Col 0: Root ═══
  {
    id: 'acls_recert',
    name: '高級心臟救命術再認證',
    dose: 'ACLS 每 2 年定期複訓與筆試術科考核',
    indication: '到院前高級救命術（ALS）法定核心資格；涵蓋心律判讀、高品質 CPR、氣道處置與急救給藥。',
    contra: '認證逾期者不得執行預立醫囑給藥與手動電氣治療，須改依線上醫療指導或 BLS 規範處置。',
    branch: '核心認證',
    col: 0,
    row: 4,
    prereqs: [],
    px: { s: 0, sys: 0, tr: 0 },
    defaultUnlocked: true,
    effectLabel: '現行基準已核定',
    desc: '維持全市 EMT-P 與線上醫療指導團隊之 ACLS 標準化流程再認證，為所有預立醫囑、基礎診斷學、手動電氣治療與進階藥理之制度基石。',
    bonus: {},
  },

  // ═══ Col 1: Pre-unlocked baseline protocols + foundational gateways ═══
  {
    id: 'epi_ohca',
    name: 'Epinephrine (IVP)',
    dose: '1 mg #1 IV/IO q3–5min（稀釋 1:10,000）',
    indication:
      '到院前心肺功能停止（OHCA）：不可電擊心律（Asystole／PEA）應儘早給藥；可電擊心律（VF／pVT）於第 2 次去顫後給藥。',
    contra: 'OHCA 無絕對禁忌；須確認 IV／IO 暢通並於推注後以 20 mL 生理食鹽水沖管及抬高肢體，避免外滲。',
    branch: '現行預立',
    col: 0,
    row: 0,
    prereqs: [],
    px: { s: 0, sys: 0, tr: 0 },
    defaultUnlocked: true,
    effectLabel: '現行預立已上線 · OHCA 標準升壓',
    desc: '現行已核定之預立醫療流程：OHCA 確立靜脈或骨針管路後每 3–5 分鐘給予 Epinephrine 1 mg IVP，藉由 α 受體收縮周邊血管提升冠狀動脈灌流壓。',
    bonus: {},
  },
  {
    id: 'amio_arr',
    name: 'Amiodarone',
    dose: '300 mg（150 mg #2）IV/IO → 次劑 150 mg',
    indication: '經至少 3 次去顫電擊仍持續或反覆發作之頑強性心室顫動（VF）或無脈性心室頻脈（pVT）。',
    contra: '有脈搏之多型性心室頻脈（Torsades de Pointes）或明顯 QT 延長禁用；ROSC 後須留意低血壓與心搏過緩。',
    branch: '現行預立',
    col: 0,
    row: 1.1,
    prereqs: [],
    px: { s: 0, sys: 0, tr: 0 },
    defaultUnlocked: true,
    effectLabel: '現行預立已上線 · 開啟 Atropine / Adenosine',
    desc: '現行已核定之預立醫療流程：針對多次去顫後仍持續之頑強性 VF／pVT，首劑靜脈推注 Amiodarone 150 mg #2（300 mg），並作為進階抗心律不整藥物之銜接基石。',
    bonus: {},
  },
  {
    id: 'manual_defib',
    name: '手動電擊',
    dose: '雙相波 120–200 J 人工心律判讀與預充電',
    indication:
      '心電圖監測確認為可電擊心律（VF／pVT）之 OHCA，於壓胸末段預先充電並即時判讀去顫，縮短電擊前後中斷（< 5 秒）。',
    contra:
      'Asystole／PEA 嚴禁電擊；釋放能量前須口頭確認全員與氧氣管路均遠離病患，且救護車須配備複合式攜行生理監視器方可實施。',
    branch: '電氣治療',
    col: 1,
    row: 2.2,
    prereqs: ['acls_recert'],
    cert: 'acls',
    px: { s: 0, sys: 5, tr: 1.2 },
    reqEquip: 'portable_monitor',
    effectLabel: 'OHCA ROSC +5% · 救護處置 +4%（需複合監視器）',
    desc: '授權資深 EMT-P 搭配車載複合式生理監視器於壓胸充電時同步判讀心電圖並實施手動去顫，取代 AED 冗長語音分析，大幅提升 CCF 壓胸分率。',
    bonus: { rosc: 0.05, spd: 0.04, cardiac: 0.05 },
  },
  {
    id: 'basic_diag',
    name: '基礎診斷學',
    dose: '到院前理學檢查・病史鑑別・影像與心電整合',
    indication:
      '建立 EMT-P 系統性鑑別診斷思維（胸痛、休克、呼吸困難與創傷隱性出血），為 12 導程心肌梗塞判讀與 POCUS 超音波之共同前置。',
    contra: '現場診斷切忌過度延遲轉送（Stay & Play）；危急個案應以「邊評估、邊處置、邊後送」為核心原則。',
    branch: '診斷學門',
    col: 0,
    row: 6.6,
    prereqs: [],
    px: { s: 0, sys: 30, tr: 1.5 },
    effectLabel: '救護處置 +3% · 開啟心肌梗塞判讀與 POCUS 路線',
    desc: '強化救護技術員對急重症臨床表徵與危險徵象之判讀能力，將單純「照表操課」升級為以臨床證據為導向的到院前醫療評估。',
    bonus: { spd: 0.03, qual: 2 },
  },
  {
    id: 'basic_pharm',
    name: '基礎藥理學',
    dose: '非管制核心藥物授權・給藥五對標準作業',
    indication: '建立全市 EMT-P 基礎給藥安全、過敏史與禁忌症檢核（SAMPLE）、IV／IO 建立及給藥前後生命徵象回報規範。',
    contra: '任一禁忌症成立或無法確認過敏與劑量時不得憑預立醫囑給藥，應立即連線急診醫療指導醫師裁示。',
    branch: '藥理體系',
    col: 0,
    row: 10.5,
    prereqs: [],
    px: { s: 0, sys: 30, tr: 1.5 },
    effectLabel: '救護處置 +3% · 解鎖基礎給藥與管制藥制度',
    desc: '建立全市 EMT-P 基礎藥理考核、給藥五對標準作業與線上醫指回報機制，全面開啟第一線預立給藥科技線。',
    bonus: { spd: 0.03, qual: 2 },
  },

  // ═══ Col 2: Arrhythmia Meds, Electrical Upgrades, STEMI / POCUS, Basic Meds & Controlled Governance ═══
  {
    id: 'atropine_iv',
    name: 'Atropine IVP',
    dose: '緩脈 1 mg IV q3–5min（上限 3 mg）· 有機磷 2 mg 起',
    indication:
      '症狀性竇性緩脈或第一度／Mobitz I 房室阻滯（TCP 前第一線用藥）；以及有機磷農藥／神經毒劑中毒之膽鹼激性危象（分泌物氾濫、縮瞳、喘鳴）。',
    contra:
      '心臟移植病患及高階房室阻滯（Mobitz II／三度 AV Block）通常無效，切勿因給藥延誤 TCP；有機磷解毒以「肺部囉音乾燥」為滴定終點。',
    branch: '心律給藥',
    col: 1,
    row: 0,
    prereqs: ['amio_arr'],
    cert: 'acls',
    px: { s: 0.05, sys: 0, tr: 0.5 },
    effectLabel: '緩脈與中毒處置 +5% · 評鑑 +2',
    desc: '承接抗心律不整藥理訓練，兼具抗副交感提升房室結傳導與有機磷中毒救命解毒雙重定位，面對鄉間農藥中毒與危急緩脈個案不可或缺。',
    bonus: { cardiac: 0.04, neuro: 0.04, qual: 2 },
  },
  {
    id: 'adenosine_iv',
    name: 'Adenosine IVP',
    dose: '6 mg → 12 mg 快速 IVP（緊接 20 mL NS 沖管）',
    indication:
      '血行動力穩定之規則窄 QRS 陣發性室上性頻脈（PSVT，HR > 150 bpm），經改良式 Valsalva 迷走神經刺激法無效者。',
    contra:
      '不規則寬 QRS 頻脈（如 WPW 併心房顫動，禁用以免誘發 VF）、二／三度 AV Block 或嚴重氣喘禁用；須走近端大靜脈三通管並全程列印心電圖。',
    branch: '心律給藥',
    col: 1,
    row: 1.1,
    prereqs: ['amio_arr'],
    cert: 'acls',
    px: { s: 0.15, sys: 0, tr: 0.6 },
    effectLabel: '心律不整處置 +6% · 救護評鑑 +2',
    desc: '半衰期僅數秒之房室結瞬間阻斷劑，給藥前須先向清醒病患說明將有數秒短暫胸悶與臉潮紅感，並備妥去顫器待命。',
    bonus: { cardiac: 0.06, qual: 2 },
  },
  {
    id: 'sync_cardio',
    name: '同步電擊',
    dose: '窄規則 50–100 J · 寬規則 100 J · AF 120–200 J',
    indication:
      '血行動力不穩定之頻脈（HR 通常 ≥ 150 bpm），合併低血壓（SBP < 90）、急性意識改變、休克徵象、缺血性胸痛或急性心衰竭。',
    contra:
      '不適用於竇性頻脈或無脈搏心律（無脈搏應立即非同步去顫）；每次電擊前必確認螢幕出現 R 波同步標記（Sync Marker）。',
    branch: '電氣治療',
    col: 2,
    row: 0.5,
    prereqs: ['manual_defib'],
    cert: 'acls',
    px: { s: 0, sys: 5, tr: 1.0 },
    reqEquip: 'portable_monitor',
    effectLabel: '危急心律處置 +8% · 救護評鑑 +3（需複合監視器）',
    desc: '針對意識改變或低血壓之不穩定頻脈病患，於 R 波同步釋放電擊復律，避免落入 T 波易損期（R-on-T）並防止惡化為心室顫動。',
    bonus: { cardiac: 0.08, qual: 3 },
  },
  {
    id: 'tcp',
    name: '經皮心律調節器 (TCP)',
    dose: '起搏速率 60–80 bpm · 電流由 30 mA 調升至捕獲',
    indication:
      '對 Atropine 無效或屬 Mobitz II／第三度完全房室阻滯（高階 AV Block）之症狀性嚴重緩脈（HR < 50 bpm 伴低血壓、意識改變或休克）。',
    contra:
      '必須同時確認「電氣捕獲（寬 QRS）」與「機械捕獲（觸診股／頸動脈脈搏相符）」；意識清醒者須注意疼痛並評估鎮靜止痛。',
    branch: '電氣治療',
    col: 2,
    row: 1.6,
    prereqs: ['manual_defib'],
    cert: 'acls',
    px: { s: 0.4, sys: 0, tr: 1.0 },
    reqEquip: 'portable_monitor',
    effectLabel: 'OHCA ROSC +2% · 心血管處置 +7%（需複合監視器）',
    desc: '以體外多功能貼片提供經皮電刺激維持有效心輸出量，穩定危急緩脈與 ROSC 後極度心搏過緩病患，亦為 ECPR 流程之循環監測前置。',
    bonus: { rosc: 0.02, cardiac: 0.07, qual: 2 },
  },
  {
    id: 'stemi_read',
    name: '12 導程判讀複訓 (12-Lead)',
    dose: '12 導程即時上傳・STEMI 與等價型快速辨識',
    indication:
      '疑似急性冠心症（ACS）胸痛、冒冷汗、上腹痛或無痛性心肌缺血個案，於接觸病患 10 分鐘內完成 12 導程心電圖判讀並啟動重度醫院心導管室（D2B）。',
    contra:
      '未開設複訓時 EMT-P 可能判錯 STEMI 類型（下壁未加做 V4R、aVR 左主幹或後壁當成一般缺血、Wellens 當成胸痛已緩解）；現場只有 EMT-2 時改上傳醫療指導醫師群組判讀。',
    branch: '診斷學門',
    col: 1,
    row: 3.3,
    prereqs: ['basic_diag'],
    px: { s: 0, sys: 60, tr: 1.0 },
    effectLabel: '心肌梗塞處置 +6% · 解鎖 Aspirin / NTG / Prasugrel',
    desc: 'EMT-P 定期複訓 12 導程判讀：ST 段上升分型、Sgarbossa 準則、後壁與右心室梗塞、Wellens，現場判讀正確才能避開差分禁忌並提早通報心導管團隊。',
    bonus: { cardiac: 0.06, qual: 3 },
  },
  {
    id: 'pocus_cert',
    name: 'POCUS 超音波認證',
    dose: '到院前重點式床邊超音波（探頭操作與切面辨識）',
    indication:
      '認證 EMT-P 使用車載攜帶式／平板超音波辨識心包填塞、腹腔積液、氣胸滑動徵與下腔靜脈容積，縮短院內急診處置決策時間。',
    contra: '超音波檢查不得中斷高品質 CPR（僅限換手檢查脈搏之 10 秒內掃描心臟切面）；需救護車配備超音波儀器方可執行。',
    branch: '診斷學門',
    col: 2,
    row: 4.4,
    prereqs: ['basic_diag'],
    cert: 'pocus1',
    px: { s: 0, sys: 20, tr: 0.5 },
    reqEquip: 'ultrasound',
    effectLabel: '危急評估 +4% · 解鎖 eFAST 創傷超音波（需超音波）',
    desc: '完成標準化到院前超音波影像訓練與案例審核，將「聽診器外的第二雙眼睛」帶上救護車，開啟 eFAST、BLUE 與 RUSH 協議。',
    bonus: { spd: 0.04, qual: 3 },
  },
  {
    id: 'epi_im',
    name: 'Epinephrine 1 mg IM',
    dose: '成人 0.3–0.5 mg · 兒童 0.01 mg/kg 大腿外側 IM',
    indication:
      '嚴重過敏反應／過敏性休克（蜂螫、藥物或食物引發急性喘鳴、喉頭水腫、廣泛蕁麻疹合併低血壓或呼吸困難），必要時 5–15 分鐘重複。',
    contra:
      '過敏性休克無絕對禁忌，但嚴禁誤將高濃度 1:1,000（1 mg/mL）直接靜脈推注，以免引發致命心律不整與急性高血壓腦出血。',
    branch: '基礎給藥',
    col: 1,
    row: 6.6,
    prereqs: ['basic_pharm'],
    px: { s: 0.05, sys: 0, tr: 0.3 },
    effectLabel: '呼吸與休克處置 +5% · 解鎖 Dexamethasone',
    desc: '針對過敏性休克於大腿前外側股外側肌即時注射腎上腺素，黃金數分鐘內逆轉上呼吸道水腫、支氣管痙攣與血管擴張性休克。',
    bonus: { resp: 0.05, qual: 2 },
  },
  {
    id: 'combivent',
    name: 'Combivent Neb',
    dose: 'Ipratropium 0.5 mg + Salbutamol 2.5 mg 氧氣霧化',
    indication: '氣喘急性發作、COPD 急性惡化或過敏反應伴支氣管痙攣（雙側哮鳴音 Wheezing、呼氣延長、使用呼吸輔助肌）。',
    contra:
      '單純心因性肺水腫應優先 NTG 與 CPAP；霧化全程監測心搏過速與 SpO₂，並警覺「靜默肺（Silent Chest）」之瀕危插管前兆。',
    branch: '基礎給藥',
    col: 1,
    row: 7.7,
    prereqs: ['basic_pharm'],
    px: { s: 0.1, sys: 0, tr: 0.3 },
    effectLabel: '呼吸急症處置 +7% · 解鎖 CPAP / BiPAP',
    desc: '以 6–8 L/min 氧氣驅動複方抗膽鹼＋乙型交感支氣管擴張劑霧化吸入，快速緩解急性喘鳴與缺氧，並銜接正壓通氣治療路線。',
    bonus: { resp: 0.07, spd: 0.02 },
  },
  {
    id: 'd50w_gluc',
    name: 'D50W / D10W 葡萄糖靜注',
    dose: 'D50W 20–40 mL 或 D10W 100–250 mL IV 滴定',
    indication:
      '指尖血糖檢測確認低血糖（< 60–70 mg/dL）合併意識模糊、嗜睡、抽搐、行為異常或類中風單側無力，且無法安全口服糖水者。',
    contra:
      '推注前必確認靜脈留置針回血通暢（D50W 高張外滲易致組織壞死，臨床優先稀釋或改用 D10W 滴注）；10 分鐘後複測血糖與意識。',
    branch: '基礎給藥',
    col: 1,
    row: 8.8,
    prereqs: ['basic_pharm'],
    certB: 'amls',
    px: { s: 0.05, sys: 0, tr: 0.3 },
    effectLabel: '意識與急症處置 +5% · 處置 +2%',
    desc: '快速矯正危及腦神經之嚴重低血糖，常於到院前數分鐘內使病患完全恢復意識並排除假性腦中風（Stroke Mimic），避免誤啟中風溶栓流程。',
    bonus: { neuro: 0.05, spd: 0.02, qual: 2 },
  },
  {
    id: 'txa',
    name: 'Tranexamic Acid (TXA)',
    dose: '1 g IV/IO 稀釋 100 mL 慢滴 10 分鐘',
    indication:
      '受傷 3 小時內之重大鈍傷／穿刺傷伴失血性休克徵象（SBP < 90、HR > 110 或休克指數 SI ≥ 1.0）、明顯大出血或嚴重產後大出血（PPH）。',
    contra: '受傷超過 3 小時後給藥反增出血死亡風險故禁止啟用；推注過快易誘發低血壓，且不可與血品或含鈣溶液同管路混合。',
    branch: '基礎給藥',
    col: 1,
    row: 11,
    prereqs: ['basic_pharm'],
    certB: 'phtls',
    px: { s: 0.2, sys: 0, tr: 0.4 },
    effectLabel: '創傷處置 +8% · 進階藥理與全血輸血前置',
    desc: '早期給予抗纖維蛋白溶解劑抑制血塊崩解，顯著降低嚴重外傷大出血死亡率，為到院前輸血系統必備基石。',
    bonus: { trauma: 0.08, qual: 2 },
  },
  {
    id: 'naloxone',
    name: 'Naloxone IN',
    dose: '4 mg 鼻內噴霧（或 0.4 mg IV 滴定）',
    indication:
      '疑似鴉片類藥物過量（海洛因、Fentanyl、美沙冬等）引發意識昏迷、呼吸抑制（RR < 10 次/分或 SpO₂ 下降）合併針尖狀瞳孔。',
    contra:
      '給藥目標為「恢復有效自發呼吸（RR ≥ 10）」而非完全喚醒；過度拮抗可能誘發急性戒斷劇烈躁動、嘔吐嗆咳或暴力，給藥前應優先 BVM 給氧。',
    branch: '基礎給藥',
    col: 1,
    row: 9.9,
    prereqs: ['basic_pharm'],
    certB: 'amls',
    px: { s: 0.4, sys: 0, tr: 0.3 },
    effectLabel: '中毒與意識急症處置 +6%',
    desc: '免針具鼻腔噴霧快速拮抗鴉片類受體，於無需建立靜脈管路下迅速恢復病患自發呼吸並降低現場針扎感染風險。',
    bonus: { neuro: 0.06, spd: 0.02 },
  },
  {
    id: 'acetaminophen',
    name: 'Acetaminophen 1 g IVP',
    dose: '1 g IV 靜脈輸注 15 分鐘（兒童 15 mg/kg）',
    indication:
      '血行動力穩定之中度急性疼痛（四肢骨折、燒燙傷、腎絞痛）或高燒引發顯著不適，作為非鴉片類多模式止痛核心選擇。',
    contra:
      '重度活動性肝衰竭、已知藥物過敏或近 4 小時內已服用過量乙醯胺酚成藥者禁用；注意 24 小時最大劑量上限（成人 4 g）。',
    branch: '基礎給藥',
    col: 1,
    row: 12.1,
    prereqs: ['basic_pharm'],
    px: { s: 0.2, sys: 0, tr: 0.3 },
    effectLabel: '救護品質評分 +3 · 處置 +2%',
    desc: '非成癮性靜脈止痛與退燒處置，在無管制藥門檻下提升骨折、外傷與高燒病患之就醫舒適度與醫療評鑑表現。',
    bonus: { spd: 0.02, qual: 3 },
  },
  {
    id: 'metoclopramide',
    name: 'Metoclopramide IM',
    dose: '10 mg IM 或慢速 IV 推注 ≥ 2 分鐘',
    indication:
      '急性劇烈噁心嘔吐、前庭眩暈、偏頭痛或創傷止痛併發嘔吐，降低脊椎固定／擔架後送途中嗆咳與吸入性肺炎風險。',
    contra: '疑似機械性腸阻塞、消化道穿孔、嗜鉻細胞瘤或曾對本藥發生錐體外症候群（EPS／急性肌張力不全）者禁用。',
    branch: '基礎給藥',
    col: 1,
    row: 13.2,
    prereqs: ['basic_pharm'],
    px: { s: 0.02, sys: 0, tr: 0.2 },
    effectLabel: '救護品質評分 +2 · 處置 +2%',
    desc: '迅速緩解急性眩暈、腸胃炎或止痛藥引發之劇烈嘔吐，減少車內嘔吐嗆咳與氣道阻塞風險。',
    bonus: { spd: 0.02, qual: 2 },
  },
  {
    id: 'ctrl_drug',
    name: '管制藥品管理制度',
    dose: '雙人核對・電子上鎖藥櫃・空安瓿繳銷',
    indication:
      '依管制藥品管理條例建置各分隊第 3／4 級管制藥品隨車配賦、電子領用稽核、雙人交班清點與醫療指導醫師簽核機制。',
    contra: '未落實雙人盤點、殘餘藥液銷毀見證或空安瓿繳回將構成重大內控缺失，且救護車須加裝管制藥品櫃方可隨車上線。',
    branch: '管制藥品',
    col: 1,
    row: 15.4,
    prereqs: ['basic_pharm'],
    px: { s: 0, sys: 80, tr: 0.8 },
    effectLabel: '解鎖 Midazolam / Tramadol / Ketamine 與到院前醫師',
    desc: '建置各分隊電子密碼藥櫃、交班雙人清點與空安瓿繳回稽核制度，正式取得管制藥品隨車配賦許可。',
    bonus: { qual: 3 },
  },

  // ═══ Col 3: ACS Meds, eFAST, Dexamethasone, CPAP/BiPAP, Advanced Pharmacology, Controlled Meds ═══
  {
    id: 'aspirin_po',
    name: 'Aspirin 300 mg PO',
    dose: '100 mg × 3 顆嚼碎吞服（非腸溶劑型優先）',
    indication:
      '經 12 導程評估疑似急性冠心症（ACS／STEMI）之典型或非典型缺血性胸痛（胸悶壓迫感、冒冷汗、輻射至左臂或下巴），且病患意識清醒可安全吞嚥。',
    contra:
      '已知水楊酸／NSAIDs 過敏、活動性消化道出血、疑似主動脈剝離（撕裂感背痛／雙臂血壓差）或剛發生嚴重出血創傷者禁用。',
    branch: '心肌梗塞處置',
    col: 1,
    row: 4.4,
    prereqs: ['basic_diag'],
    px: { s: 0.01, sys: 0, tr: 0.2 },
    effectLabel: '心肌梗塞處置 +5% · 救護評鑑 +2',
    desc: '到院前嚼服阿斯匹靈可於數分鐘內經頰黏膜與胃部吸收、迅速抑制血小板凝集，為實證醫學降低心肌梗塞死亡率最具效益之核心預立醫囑。',
    bonus: { cardiac: 0.05, qual: 2 },
  },
  {
    id: 'ntg_sl',
    name: 'Nitroglycerin SL',
    dose: '0.6 mg 舌下含片 q5min（最多 3 劑）',
    indication:
      '疑似急性冠心症缺血性胸痛（SBP ≥ 100 mmHg）及急性心因性肺水腫伴高血壓危象，藉擴張靜脈迅速降低心臟前負荷。',
    contra:
      '低血壓（SBP < 90 mmHg）、24 小時內用 Sildenafil／Vardenafil 或 48 小時內用 Tadalafil 禁用；右心室梗塞非絕對禁忌，血行動力學穩定時可謹慎給予並備妥輸液，合併低血壓則不可給。',
    branch: '心肌梗塞處置',
    col: 1,
    row: 5.5,
    prereqs: ['basic_diag'],
    px: { s: 0.05, sys: 0, tr: 0.3 },
    effectLabel: '心胸危急處置 +7% · 救護評鑑 +2',
    desc: '給藥前加做右側導程評估右心室梗塞並複測血壓，舌下給予硝酸甘油可有效緩解心肌缺血胸痛並協同 CPAP 減輕肺水腫；現場只有 EMT-2 時，經醫療指導醫師群組判讀後依流程協助給予。',
    bonus: { cardiac: 0.07, qual: 2 },
  },
  {
    id: 'prasugrel',
    name: 'Prasugrel 60 mg PO',
    dose: '60 mg 單次口服負荷劑量（P2Y12 雙抗血小板）',
    indication:
      '12 導程確認 STEMI 並已完成心導管室（PCI）啟動之病患，經線上醫療指導醫師確認後提前給予第二種抗血小板負荷劑量，縮短血管再通血栓負荷。',
    contra:
      '既往缺血性中風或 TIA 病史絕對禁用；年齡 ≥ 75 歲、體重 < 60 kg、活動性出血或疑似主動脈剝離（需緊急開胸手術）禁用。',
    branch: '心肌梗塞處置',
    col: 2,
    row: 3.3,
    prereqs: ['stemi_read'],
    px: { s: 0.3, sys: 0, tr: 0.3 },
    effectLabel: 'STEMI 專科處置 +8% · 救護評鑑 +3',
    desc: '與 Aspirin 構成到院前雙抗血小板（DAPT）黃金負荷，讓 STEMI 病患抵達導管室即具抗凝效果，顯著提升冠狀動脈血流暢通率。',
    bonus: { cardiac: 0.08, qual: 3 },
  },
  {
    id: 'efast',
    name: 'eFAST 創傷超音波',
    dose: '胸腹四象限＋雙側肺滑動徵 90 秒快速掃描',
    indication:
      '重大鈍傷／穿刺傷伴休克或低血壓：迅速偵測腹腔內出血（Morison 囊、脾腎窩、骨盆）、心包填塞、血胸及張力性氣胸（無肺滑動／Barcode sign）。',
    contra: 'eFAST 陰性無法完全排除後腹腔或早期微量出血，須依休克指數連續追蹤；不可為取像而延誤大出血轉送手術室。',
    branch: '超音波協議',
    col: 3,
    row: 3.3,
    prereqs: ['pocus_cert'],
    cert: 'pocus2',
    px: { s: 0, sys: 8, tr: 1.0 },
    reqEquip: 'ultrasound',
    effectLabel: '創傷處置 +8% · 開啟 BLUE / RUSH 與胸腔減壓（需超音波）',
    desc: '到院前創傷評估核心影像協議，讓現場人員提早發現致命胸腹腔內出血與氣胸，直接啟動創傷小組手術室待命並銜接胸腔減壓處置。',
    bonus: { trauma: 0.08, qual: 3 },
  },
  {
    id: 'dexamethasone',
    name: 'Dexamethasone IV/IM',
    dose: '成人 8–10 mg IV/IM · 兒童哮吼 0.6 mg/kg',
    indication:
      '嚴重過敏反應給予 Epinephrine IM 後之輔助抗發炎（預防雙相性過敏反彈）、中重度氣喘／COPD 急性發作及小兒哮吼（Croup）上氣道水腫。',
    contra:
      '不可取代 Epinephrine 作為過敏性休克第一線搶救藥物（類固醇起效需 2–4 小時）；靜脈推注過快偶發會陰部短暫灼熱感，宜緩推。',
    branch: '基礎給藥',
    col: 2,
    row: 6.6,
    prereqs: ['epi_im'],
    px: { s: 0.03, sys: 0, tr: 0.2 },
    effectLabel: '過敏與氣道水腫處置 +5% · 救護評鑑 +2',
    desc: '長效強效皮質類固醇，銜接 Epinephrine IM 壓制延遲性氣道水腫與支氣管發炎反應，大幅降低過敏與哮喘病患急診住院率。',
    bonus: { resp: 0.05, qual: 2 },
  },
  {
    id: 'cpap_bipap',
    name: 'CPAP / BiPAP 正壓呼吸',
    dose: 'PEEP 5–10 cmH₂O（BiPAP 加 IPAP 10–14）',
    indication:
      '急性心因性肺水腫（濕囉音、粉紅泡沫痰）、COPD 急性惡化（高碳酸血症呼吸疲乏）或重度氣喘伴呼吸窘迫（SpO₂ < 92%、RR > 25），且意識清醒可配合者。',
    contra:
      '意識不清無法保護氣道、疑似氣胸、嚴重低血壓（SBP < 90 mmHg）、臉部重創或持續嘔吐者禁用；須救護車裝配 CPAP/HFNC 或多模式呼吸機。',
    branch: '呼吸處置',
    col: 2,
    row: 7.7,
    prereqs: ['combivent'],
    certB: 'amls',
    px: { s: 0.8, sys: 0, tr: 0.6 },
    reqEquip: 'cpap_or_vent',
    effectLabel: '呼吸與肺水腫處置 +7% · 解鎖 HFNC（需 CPAP/呼吸機）',
    desc: '於霧化支氣管擴張後銜接非侵襲性正壓通氣面罩系統，減少肺泡塌陷與心臟前負荷，顯著降低心肺衰竭病患之緊急插管率。',
    bonus: { resp: 0.07, cardiac: 0.03, qual: 2 },
  },
  {
    id: 'adv_pharm',
    name: '進階藥理學',
    dose: '高警訊藥物微量滴定・輸液幫浦・多系統整合',
    indication:
      '培訓資深 EMT-P 掌握血管活性藥物滴定、電解質穩定、精神激動鎮靜與多系統危急用藥整合，為冷鏈、重症與到院前醫師之核心樞紐。',
    contra: '高警訊藥物強制執行雙人覆誦核對（Closed-loop Check）與統一稀釋濃度標籤，避免計算錯誤或管路誤接。',
    branch: '藥理體系',
    col: 1,
    row: 14.3,
    prereqs: ['basic_pharm'],
    px: { s: 0, sys: 40, tr: 1.5 },
    effectLabel: '全救護處置 +5% · 解鎖 Haloperidol / MgSO₄ / Ca-Glu / 冷鏈',
    desc: '涵蓋心血行動力學、藥物交互作用與輸液幫浦精準劑量計算，開啟進階藥理、冷鏈管理、Ketamine 與重症治療體系。',
    bonus: { spd: 0.05, qual: 3 },
  },
  {
    id: 'midazolam',
    name: 'Midazolam',
    dose: '癲癇 10 mg IM / 5 mg IN · 鎮靜 2.5–5 mg',
    indication:
      '持續超過 5 分鐘或反覆發作未清醒之癲癇重積狀態（Status Epilepticus），以及具自傷傷人風險之重度激動譫妄保護性鎮靜。',
    contra: '給藥後須嚴防呼吸抑制與低血壓，全程強制監測波形 EtCO₂ 與血氧；救護車須配備電子管制藥品櫃方可上線發揮效力。',
    branch: '管制藥品',
    col: 2,
    row: 14.3,
    prereqs: ['ctrl_drug'],
    certB: 'amls',
    px: { s: 0.05, sys: 0, tr: 0.5 },
    reqEquip: 'ctrlbox',
    effectLabel: '神經與抽搐急症處置 +8% · 評鑑 +2（需管制藥櫃）',
    desc: '第一線肌肉或鼻內給予短效苯二氮平類藥物，迅速中止持續抽搐避免缺氧性腦傷，亦提升高風險躁動現場安全。',
    bonus: { neuro: 0.08, qual: 2 },
  },
  {
    id: 'tramadol',
    name: 'Tramadol',
    dose: '50–100 mg IV 慢滴或 IM 肌肉注射',
    indication: '血行動力穩定之中重度骨折、燒燙傷、受困脫困或長距離後送之急性創傷止痛，減輕劇痛誘發之交感神經亢進。',
    contra:
      '癲癇病史、併用 MAOI／SSRI 高血清素症候群風險、嚴重呼吸抑制或 12 歲以下兒童禁用；須車載管制藥品櫃始得配賦使用。',
    branch: '管制藥品',
    col: 2,
    row: 15.4,
    prereqs: ['ctrl_drug'],
    px: { s: 0.03, sys: 0, tr: 0.3 },
    reqEquip: 'ctrlbox',
    effectLabel: '創傷處置 +5% · 救護品質評分 +3（需管制藥櫃）',
    desc: '中樞性止痛處置，對重大骨折脫困與長距離後送病患顯著降低疼痛休克並提升服務評鑑分數。',
    bonus: { trauma: 0.05, qual: 3 },
  },

  // ═══ Col 4: BLUE/RUSH, Chest Decompression, HFNC, Prehospital MD, Haloperidol/MgSO4/CaGlu, Cold Chain, Ketamine ═══
  {
    id: 'blue_pocus',
    name: 'BLUE 肺部超音波協議',
    dose: '雙側 6 點肺區掃描（A/B-lines・肺滑動・實質化）',
    indication:
      '急性呼吸困難床邊 3 分鐘快速鑑別：區分心因性肺水腫（雙側瀰漫 B-lines）、COPD／氣喘（A-profile）、氣胸（無滑動＋Lung point）與肺炎實質化。',
    contra: '重度皮下氣腫或胸壁厚重敷料會遮蔽超音波成像，判讀結果須與臨床聽診、血壓及 SpO₂ 綜合評估。',
    branch: '超音波協議',
    col: 3,
    row: 4.4,
    prereqs: ['pocus_cert'],
    cert: 'pocus2',
    px: { s: 0, sys: 5, tr: 0.8 },
    reqEquip: 'ultrasound',
    effectLabel: '呼吸急症鑑別 +7% · 評鑑 +3（需超音波）',
    desc: '以標準化 Bedside Lung Ultrasound in Emergency 流程精準區分肺水腫與氣喘，避免錯給利尿劑或過度輸液，大幅提升呼吸急症處置精準度。',
    bonus: { resp: 0.07, qual: 3 },
  },
  {
    id: 'rush_pocus',
    name: 'RUSH 休克超音波協議',
    dose: 'HI-MAP 掃描：Pump（心）・Tank（容積）・Pipes（大血管）',
    indication:
      '不明原因低血壓與休克之到院前鑑別（心因性、低血容性、阻塞性肺栓塞／心包填塞、分佈性敗血休克），指導精準輸液或及早升壓。',
    contra: '不可因詳細量測延誤明顯大出血之緊急止血與轉送，每次床邊掃描應控制在 2 分鐘內完成。',
    branch: '超音波協議',
    col: 3,
    row: 5.5,
    prereqs: ['pocus_cert'],
    cert: 'pocus2',
    px: { s: 0, sys: 5, tr: 0.8 },
    reqEquip: 'ultrasound',
    effectLabel: '心血管與休克處置 +8% · 評鑑 +3（需超音波）',
    desc: '系統化評估心臟收縮力、下腔靜脈塌陷度與主動脈瘤／剝離徵象，徹底改變傳統對休克病患盲目灌水的困境。',
    bonus: { cardiac: 0.08, spd: 0.03, qual: 3 },
  },
  {
    id: 'needle_decomp',
    name: '刺針胸腔減壓',
    dose: '14G 8 cm 減壓針・第 4/5 肋間腋前線（或第 2 肋間鎖骨中線）',
    indication:
      '胸部外傷或自發性氣胸惡化為張力性氣胸：單側呼吸音消失、頸靜脈怒張、氣管偏移合併低血壓／阻塞性休克，或由 eFAST 確認無肺滑動徵之瀕死個案。',
    contra:
      '單純穩定氣胸不應盲目穿刺；進針必緊貼肋骨上緣避開肋間神經血管束，減壓後須持續監測是否再次堵塞或需進階引流。',
    branch: '創傷介入',
    col: 4,
    row: 2.2,
    prereqs: ['basic_diag'],
    certB: 'phtls',
    px: { s: 0.3, sys: 0, tr: 0.6 },
    reqEquip: 'trauma_tac',
    effectLabel: '重大創傷處置 +8% · OHCA ROSC +2%（需戰術創傷包）',
    desc: '以長針胸腔穿刺即時釋放高壓胸膜腔積氣，解除縱膈腔壓迫與靜脈回流阻斷，為創傷性休克與創傷 OHCA 關鍵救命技術。',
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
    branch: '創傷介入',
    col: 5,
    row: 4.4,
    prereqs: ['prehosp_md', 'efast'],
    md: 1,
    certB: 'phtls',
    px: { s: 0.2, sys: 0, tr: 1.5 },
    reqEquip: 'trauma_tac',
    effectLabel: '創傷與創傷 OHCA +10% · ROSC +3%（需戰術創傷包）',
    desc: '接軌戰術與歐美高級創傷救護標準，以手指鈍性剝離確認進入胸膜腔徹底排除氣血胸壓迫，克服刺針扭折與穿刺深度不足之盲點。',
    bonus: { trauma: 0.1, rosc: 0.03, qual: 4 },
  },
  {
    id: 'hfnc',
    name: 'HFNC 經鼻高流量氧療',
    dose: '加熱加濕高流量 30–60 L/min · 精準 FiO₂ 0.3–1.0',
    indication:
      '中重度低血氧呼吸衰竭（肺炎、濃煙吸入、間質肺病、不能耐受密閉 CPAP 面罩之幽閉恐懼或焦慮病患），以及 RSI 插管前高流量預給氧（Apneic Oxygenation）。',
    contra:
      '無法保護氣道、明顯高碳酸血症意識昏迷或嚴重顱底骨折伴鼻漏者禁用；高流量氧氣耗氧快，長途後送須嚴密監控車載氧氣鋼瓶存量。',
    branch: '呼吸處置',
    col: 4,
    row: 7.7,
    prereqs: ['cpap_bipap'],
    px: { s: 1.5, sys: 0, tr: 0.6 },
    reqEquip: 'cpap_or_vent',
    effectLabel: '呼吸急症處置 +9% · 評鑑 +3（需 CPAP/HFNC）',
    desc: '承接 CPAP 路線升級加熱加濕經鼻高流量系統，沖洗上呼吸道解剖死腔並產生溫和 PEEP，兼具病患高度舒適性與優異血氧拉升效能。',
    bonus: { resp: 0.09, qual: 3 },
  },
  {
    id: 'prehosp_md',
    name: '到院前醫師制度',
    dose: '快速反應醫護車・線上專科雙向視訊授權',
    indication:
      '極危急個案（頑強性 OHCA、重創受困現場截肢／胸腔減壓、大量傷患醫療指揮）由急診專科醫師親赴現場或即時視訊介入。',
    contra: '醫師車組須於安全冷／暖區運作並配戴防護裝備，嚴禁未具火場裝備人員逕入高溫濃煙或未穩定坍塌熱區。',
    branch: '重症體系',
    col: 4,
    row: 9.9,
    prereqs: ['adv_pharm', 'ctrl_drug'],
    px: { s: 0, sys: 960, tr: 0 },
    effectLabel: 'OHCA ROSC +5% · 評鑑 +5 · 解鎖重症藥理與 ECPR',
    desc: '與重度急救責任醫院合作建立到院前急診專科醫師出勤與即時視訊授權機制，突破傳統技術員處置天花板。',
    bonus: { rosc: 0.05, spd: 0.05, qual: 5 },
  },
  {
    id: 'haloperidol',
    name: 'Haloperidol IM/IV',
    dose: '5 mg IM（高齡減半 2.5 mg）· 可協同 Midazolam',
    indication:
      '急性精神病發作、幻覺妄想或重度激動譫妄伴自傷傷人風險，於口頭降溫無效時實施安全化學約束，保障病患與警消救護人員安全。',
    contra:
      '帕金森氏症、已知 QT 延長（QTc > 500 ms）、抗膽鹼毒症或疑似酒／鎮靜劑戒斷者慎用；給藥前先排除低血糖與缺氧等器質性躁動。',
    branch: '進階給藥',
    col: 2,
    row: 12.1,
    prereqs: ['adv_pharm'],
    px: { s: 0.03, sys: 0, tr: 0.3 },
    effectLabel: '精神與躁動急症處置 +7% · 評鑑 +2',
    desc: '納入進階藥理之第一線抗精神病鎮靜處置，呼吸抑制風險遠低於單純高劑量鎮靜劑，讓急性精神與譫妄後送更安全平順。',
    bonus: { neuro: 0.07, qual: 2 },
  },
  {
    id: 'magnesium_sulfate',
    name: 'Magnesium Sulfate IV',
    dose: 'Torsades / 氣喘 2 g IV 滴 10 分 · 子癇症 4 g 負荷',
    indication:
      '多型性心室頻脈（Torsades de Pointes）、傳統霧化無效之瀕危重度氣喘發作（平滑肌舒張），以及孕產婦子癇症（Eclampsia）抽搐中止與預防。',
    contra:
      '高血鎂、重度腎衰竭或重症肌無力禁用；輸注過快易引起潮紅、低血壓與深腱反射消失／呼吸抑制，須備妥 Calcium Gluconate 作為拮抗解毒劑。',
    branch: '進階給藥',
    col: 2,
    row: 9.9,
    prereqs: ['adv_pharm'],
    px: { s: 0.05, sys: 0, tr: 0.3 },
    effectLabel: '頑強氣喘／心律／子癇症 +7% · 評鑑 +2',
    desc: '橫跨心臟電生理、難治氣喘與產科子癇急症之全能靜脈離子製劑，與隔壁 Calcium Gluconate 互為臨床必備雙璧。',
    bonus: { resp: 0.05, cardiac: 0.05, neuro: 0.04, qual: 2 },
  },
  {
    id: 'calcium_gluconate',
    name: 'Calcium Gluconate 10%',
    dose: '10% 1–3 g（10–30 mL）IV 緩推 2–3 分鐘',
    indication:
      '疑似高血鉀危象（洗腎未透、心電圖高尖 T 波或寬 QRS）、建物倒塌壓砸症候群（Crush）脫困釋壓前心肌保護、鈣通道阻斷劑過量及硫酸鎂中毒拮抗。',
    contra:
      '嚴禁與碳酸氫鈉同管路混合（會產生沉澱堵塞）；毛地黃（Digoxin）中毒慎用；給藥全程連續監測心電圖 QRS 寬度是否收窄，為 RI+D50W 前置。',
    branch: '進階給藥',
    col: 2,
    row: 11,
    prereqs: ['adv_pharm'],
    px: { s: 0.05, sys: 0, tr: 0.3 },
    effectLabel: '壓砸／高血鉀心肌穩定 +6% · ROSC +2% · RI+D50W 前置',
    desc: '於數分鐘內穩定心肌細胞膜電位，防範壓砸傷患脫困「微笑死亡」與高血鉀致命心律不整，並銜接重症降血鉀 RI+D50W 療法。',
    bonus: { trauma: 0.05, cardiac: 0.05, rosc: 0.02, qual: 2 },
  },
  {
    id: 'cold_chain',
    name: '冷鏈管理',
    dose: '2–8°C 醫療級溫控保冷箱・雲端自動告警',
    indication:
      '提供全血製劑（LTOWB）、神經肌肉阻斷劑（Rocuronium）、溶栓藥物（Alteplase）與胰島素（RI）全程低溫品管，並與血庫建立逾期輪替機制。',
    contra: '車載保冷箱脫離 2–8°C 區間逾容許時限即自動告警標記報廢，嚴禁將溫控失效之血液或生物製劑輸入病患體內。',
    branch: '冷鏈輸血',
    col: 3,
    row: 12.6,
    prereqs: ['adv_pharm'],
    px: { s: 2, sys: 60, tr: 0.3 },
    reqEquip: 'cooler',
    effectLabel: '解鎖 LTOWB 全血、Rocuronium 與 Alteplase（需保冷箱）',
    desc: '於主力救護車配賦 2–8°C 醫療級恆溫保冷箱與雲端溫度紀錄儀，確保全血與溫敏生物製劑在港都酷暑下維持效價。',
    bonus: { qual: 3 },
  },
  {
    id: 'ketamine',
    name: 'Ketamine',
    dose: '止痛 0.2–0.3 mg/kg IV · 誘導／DSI 1–2 mg/kg',
    indication:
      '重大創傷劇痛（低血壓亦安全）、難治性氣喘輔助支氣管擴張、重度激動危及安全（IM 4 mg/kg）及延遲／快速順序插管誘導（DSI／RSI）。',
    contra: '靜脈推注過快易引發喉頭痙攣或短暫呼吸暫停（止痛劑量應稀釋慢滴 10 分鐘）；須車載管制藥品櫃始得配賦使用。',
    branch: '管制藥品',
    col: 2,
    row: 17.6,
    prereqs: ['ctrl_drug', 'adv_pharm'],
    px: { s: 0.1, sys: 0, tr: 0.8 },
    reqEquip: 'ctrlbox',
    effectLabel: '創傷處置 +8% · 氣道 +4% · RSI 前置（需管制藥櫃）',
    desc: '兼具強效止痛與維持呼吸驅動及血壓優勢之解離性麻醉劑，為低血壓創傷病患與延遲順序插管（DSI）首選。',
    bonus: { trauma: 0.08, resp: 0.04, qual: 3 },
  },
];
