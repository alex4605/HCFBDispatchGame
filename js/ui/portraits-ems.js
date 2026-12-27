// 全 EMS 救護案類專屬臨床 SVG 立繪與分流護理師立繪卡
'use strict';

// 依救護案類與主訴（MED[cc]）歸類為 10 種專屬臨床視覺立繪原型
function emsPortraitCat(inc) {
  if (!inc) return 'metabolic';
  const k = inc.k || '';
  const M = inc.pm && inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
  const txt = ((M && M.n + ' ' + M.f + ' ' + M.imp) || '') + ' ' + (inc.nm || '');

  // 差分代碼優先：心肌梗塞的「梗塞」不可被當成呼吸道異物梗塞
  if (M && M.dx) return emsDxCat(M.dx);
  if (M && M.nu && M.lv === 0) return 'minor';
  if (k === 'gyn' || k === 'gynclinic') return 'gyn';
  if (k === 'burn' || k === 'electro') return 'burn';
  if (
    k === 'co' ||
    k === 'overdose' ||
    k === 'drunk' ||
    k === 'dogbite' ||
    /一氧化碳|硫化氫|中毒|過量|蜂螫|過敏|咬傷|酒/.test(txt)
  )
    return 'toxic';
  if (k === 'choke' || k === 'hypervent' || /異物梗塞|喘|氣喘|肺炎|氣胸|呼吸|換氣|痰/.test(txt)) return 'resp';
  if (k === 'watch' || k === 'polesc' || k === 'polfake' || k === 'polsta') return 'special';
  if (k === 'suicall' || k === 'selfharm' || k === 'psych' || k === 'crisis') return 'psych';
  if (
    k === 'majortrauma' ||
    k === 'moto' ||
    k === 'homefall' ||
    k === 'sport' ||
    k === 'polrtc' ||
    k === 'polinj' ||
    /骨折|創傷|撕裂|擦挫|跌倒|外傷|車禍|出血|扭傷|揮鞭/.test(txt)
  )
    return 'trauma';
  if (/中風|無力|口齒|歪斜|癲癇|抽搐|意識改變/.test(txt)) return 'stroke';
  if (/胸痛|胸悶|冠心|心肌|心悸|剝離|心電圖|低血壓|暈厥/.test(txt)) return 'cardiac';
  if (k === 'kidfever' || k === 'heat' || k === 'faint' || k === 'clinic' || k === 'ltc') return 'metabolic';
  return 'metabolic';
}

// 10 種臨床 SVG 圖示與色票設定
const EMS_PORTRAIT_META = {
  cardiac: {
    lbl: '12-LEAD · ACS',
    foot: '心血管急症・12 導程監測',
    col: '#f87171',
    titleCol: '#fca5a5',
    brd: 'rgba(248,113,113,.55)',
    bg: '#180c0f',
    art:
      '<path d="M48 25 C44.5 21 39 22.8 39.8 27.5 C40.6 31.8 48 37 48 37 C48 37 55.4 31.8 56.2 27.5 C57 22.8 51.5 21 48 25 Z" fill="rgba(248,113,113,.25)" stroke="#f87171" stroke-width="1.4"/>' +
      // ST 段上升波形（STEMI）
      '<path d="M8 52 L22 52 L26 48 L29 52 L32 34 L36 55 L40 43 L48 43 Q54 43 58 52 L70 52 L74 35 L78 55 L82 44 L88 44" stroke="#f87171" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>',
  },
  stroke: {
    lbl: 'CODE STROKE',
    foot: '神經急症・FAST 評估',
    col: '#c084fc',
    titleCol: '#d8b4fe',
    brd: 'rgba(192,132,252,.55)',
    bg: '#150e1f',
    art:
      // 腦部輪廓與左半球警示區
      '<path d="M36 46 C28 46 25 38 28 32 C26 25 34 20 42 23 C46 19 56 20 58 26 C66 26 69 34 65 40 C67 46 60 51 54 49 L48 55 L43 49 C40 50 38 48 36 46 Z" fill="rgba(192,132,252,.16)" stroke="#c084fc" stroke-width="1.4"/>' +
      '<circle cx="56" cy="34" r="5" fill="rgba(248,113,113,.45)" stroke="#fca5a5" stroke-width="1"/>' +
      '<rect x="14" y="54.4" width="68" height="9.6" rx="2" fill="#241636" stroke="rgba(192,132,252,.45)" stroke-width="0.8"/>' +
      '<text x="48" y="61.5" text-anchor="middle" fill="#e9d5ff" font-size="6.3" font-weight="700" font-family="monospace">F · A · S · T</text>',
  },
  resp: {
    lbl: 'AIRWAY · SpO₂',
    foot: '呼吸道與氧合處置',
    col: '#38bdf8',
    titleCol: '#7dd3fc',
    brd: 'rgba(56,189,248,.55)',
    bg: '#091520',
    art:
      // 氣管與雙肺輪廓
      '<path d="M48 21 V35 M48 31 L39 38 M48 31 L57 38" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M43 32 C34 32 27 42 28 53 C29 59 38 60 44 55 Z" fill="rgba(56,189,248,.22)" stroke="#38bdf8" stroke-width="1.3"/>' +
      '<path d="M53 32 C62 32 69 42 68 53 C67 59 58 60 52 55 Z" fill="rgba(56,189,248,.22)" stroke="#38bdf8" stroke-width="1.3"/>' +
      '<text x="77" y="30" text-anchor="middle" fill="#bae6fd" font-size="7" font-weight="700" font-family="monospace">O₂</text>',
  },
  trauma: {
    lbl: 'TRAUMA CARE',
    foot: '創傷止血與固定處置',
    col: '#fb923c',
    titleCol: '#fdba74',
    brd: 'rgba(251,146,60,.55)',
    bg: '#1c1209',
    art:
      // 急救十字與加壓敷料／固定帶
      '<circle cx="48" cy="43" r="18" fill="rgba(251,146,60,.14)" stroke="#fb923c" stroke-width="1.3"/>' +
      '<rect x="44" y="31" width="8" height="24" rx="1.5" fill="#fb923c"/>' +
      '<rect x="36" y="39" width="24" height="8" rx="1.5" fill="#fb923c"/>' +
      '<path d="M22 57 L34 49 M74 57 L62 49" stroke="#fed7aa" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="3 2"/>',
  },
  burn: {
    lbl: 'BURN · ELEC',
    foot: '燒燙傷／電擊傷處置',
    col: '#fbbf24',
    titleCol: '#fde68a',
    brd: 'rgba(251,191,36,.58)',
    bg: '#1b1408',
    art:
      '<path d="M48 22 C43 31 35 37 35 46 C35 54 41 59 48 59 C55 59 61 54 61 46 C61 38 54 32 48 22 Z" fill="rgba(251,191,36,.22)" stroke="#fbbf24" stroke-width="1.4"/>' +
      '<path d="M49 33 L43 44 H48 L45.5 54 L54 42 H49 Z" fill="#fde68a"/>' +
      '<circle cx="24" cy="42" r="2.2" fill="#38bdf8"/><circle cx="72" cy="42" r="2.2" fill="#38bdf8"/><circle cx="24" cy="50" r="1.7" fill="#7dd3fc"/><circle cx="72" cy="50" r="1.7" fill="#7dd3fc"/>',
  },
  metabolic: {
    lbl: 'EMS MEDICAL',
    foot: '內科急症・生命徵象監測',
    col: '#5dcaa5',
    titleCol: '#86efac',
    brd: 'rgba(93,202,165,.55)',
    bg: '#091815',
    art:
      // 聽診器／體溫與穩健竇性心電圖
      '<circle cx="31" cy="36" r="10" fill="rgba(93,202,165,.18)" stroke="#5dcaa5" stroke-width="1.4"/>' +
      '<path d="M31 31 V41 M26 36 H36" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M46 39 L55 39 L58 29 L62 47 L66 39 L74 39 L78 34 L82 39 L88 39" stroke="#5dcaa5" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<rect x="14" y="54" width="68" height="7" rx="2" fill="rgba(93,202,165,.14)"/>',
  },
  toxic: {
    lbl: 'TOXIC · CO',
    foot: '中毒／過敏／暴露處置',
    col: '#e879f9',
    titleCol: '#f0abfc',
    brd: 'rgba(232,121,249,.55)',
    bg: '#190d1d',
    art:
      '<polygon points="48,22 68,56 28,56" fill="rgba(232,121,249,.16)" stroke="#e879f9" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M48 34 V45" stroke="#f5d0fe" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="48" cy="51" r="1.8" fill="#f5d0fe"/>',
  },
  gyn: {
    lbl: 'OB-GYN · CARE',
    foot: '婦科急症・平躺保暖後送',
    col: '#f472b6',
    titleCol: '#fbcfe8',
    brd: 'rgba(244,114,182,.55)',
    bg: '#1d0f18',
    art:
      '<circle cx="48" cy="36" r="12" fill="rgba(244,114,182,.18)" stroke="#f472b6" stroke-width="1.6"/>' +
      '<path d="M48 48 V61 M42 55 H54" stroke="#fbcfe8" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M48 31 V41 M43 36 H53" stroke="#f9a8d4" stroke-width="1.8" stroke-linecap="round"/>',
  },
  psych: {
    lbl: 'CRISIS · SAFE',
    foot: '情緒危機・安撫協同處置',
    col: '#a78bfa',
    titleCol: '#c4b5fd',
    brd: 'rgba(167,139,250,.55)',
    bg: '#131020',
    art:
      '<path d="M48 22 L65 29 V43 C65 53 57 59 48 63 C39 59 31 53 31 43 V29 Z" fill="rgba(167,139,250,.18)" stroke="#a78bfa" stroke-width="1.4"/>' +
      '<path d="M48 35 C45.5 32.5 42 34 42.5 37.5 C43 40.5 48 44 48 44 C48 44 53 40.5 53.5 37.5 C54 34 50.5 32.5 48 35 Z" fill="#c4b5fd"/>',
  },
  minor: {
    lbl: 'TTAS 4–5',
    foot: '非緊急・可衛教自行就醫',
    col: '#94a3b8',
    titleCol: '#cbd5e1',
    brd: 'rgba(148,163,184,.5)',
    bg: '#10151c',
    art:
      // 檢傷板與平穩心電圖
      '<rect x="30" y="22" width="36" height="40" rx="3" fill="rgba(148,163,184,.12)" stroke="#94a3b8" stroke-width="1.3"/>' +
      '<rect x="40" y="19" width="16" height="6" rx="1.5" fill="#475569"/>' +
      '<path d="M36 33 H60 M36 40 H56 M36 47 H58" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M34 55 H44 L46 51 L48 58 L50 55 H62" stroke="#5dcaa5" stroke-width="1.3" fill="none" stroke-linejoin="round"/>',
  },
  peds: {
    lbl: 'PEDS · PALS',
    foot: '小兒急症・體重換算給藥',
    col: '#facc15',
    titleCol: '#fde68a',
    brd: 'rgba(250,204,21,.55)',
    bg: '#1a170a',
    art: emsBodySVG('', true),
  },
  special: {
    lbl: 'SOS · ESCORT',
    foot: '特勤轉報／穿戴定位救護',
    col: '#7db3e8',
    titleCol: '#bfdbfe',
    brd: 'rgba(125,179,232,.55)',
    bg: '#0c1522',
    art:
      '<rect x="33" y="25" width="30" height="34" rx="7" fill="rgba(125,179,232,.18)" stroke="#7db3e8" stroke-width="1.5"/>' +
      '<rect x="41" y="19" width="14" height="6" rx="1.5" fill="#475569"/>' +
      '<rect x="41" y="59" width="14" height="6" rx="1.5" fill="#475569"/>' +
      '<path d="M38 42 L44 42 L47 34 L50 49 L53 42 L58 42" stroke="#93c5fd" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  },
};

/** 圖上的字放不下時縮小：中文字算一格，英數算 0.6 格 @param {string} txt @param {number} max 最大字級 @param {number} w 可用寬度 */
function emsFitFont(txt, max, w) {
  let em = 0;
  for (const c of txt) em += c.charCodeAt(0) > 0x2000 ? 1 : 0.61;
  return Math.min(max, Math.floor((w / em) * 10) / 10);
}

// 全 EMS 救護案件專屬臨床立繪卡（未到場顯示報案評估、到場後顯示即時生命徵象與主懷疑）
function portraitEmsHTML(inc) {
  if (!inc) return '';
  const d = KIND[inc.k];
  const M = inc.pm && inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
  const cat = emsPortraitCat(inc);
  const base = EMS_PORTRAIT_META[cat] || EMS_PORTRAIT_META.metabolic;
  // 差分立繪只在到場評估後顯示（報案時還分不出前壁／下壁、哪個腦區）
  // 現場判讀：EMT-P 未開設判讀複訓、或只有 EMT-2（上傳醫療指導）時，顯示的是現場判讀結果（可能判錯，不透露）
  const rd = inc.rev && M && M.dx ? emsDxRead(inc) : null;
  const sd = inc.rev && M ? emsShownDx(inc) : null;
  const shown = rd ? rd.read : M && M.dx;
  const dxA = inc.rev && shown ? EMS_DX_ART[shown] : null;
  const SRC_FOOT = { tele: '已上傳醫療指導判讀', tp: 'EMT-P 判讀・未開設複訓', emt: 'EMT 現場判讀' };
  const meta = dxA
    ? Object.assign({}, base, {
        lbl: dxA.lbl,
        foot: rd && rd.src ? SRC_FOOT[rd.src] : dxA.foot,
        art: dxA.art(),
      })
    : base;
  // 生命徵象：只有 5G 即時串流或危急個案的無線電回報才看得到
  const seen = vsShown(inc),
    vs = seen && seen.v;
  const isCrit = isEmsCritical(inc);
  const alsOn = onScene(inc).some((u) => (u.st === 'work' || u.st === 'tx') && isAmb(u) && u.tp);
  const fr = inc.dur ? Math.min(1, (inc.work || 0) / inc.dur) : 0;

  const title = inc.rev && M ? sd.imp || M.n : inc.nm || (d ? d.n : '緊急救護');
  const badge = !inc.rev
    ? isCrit
      ? '<span style="color:#fbbf24;font-weight:600">⚠ 研判危急個案（建議配置 ALS 救護車）</span>'
      : '<span style="color:#86efac;font-weight:600">🚑 一般救護進線 · 派遣救護車前往評估</span>'
    : isCrit
      ? '<span style="color:#f87171;font-weight:600">🚨 危急個案 · ' +
        (vs
          ? 'HR ' + vs.hr + ' · BP ' + vs.bp + ' · SpO₂ ' + vs.sp + '%'
          : alsOn
            ? 'ALS 急救處置中'
            : '基本救命處置中，現場無 EMT-P') +
        '</span>'
      : '<span style="color:#86efac;font-weight:600">✓ 一般個案 · ' +
        (vs ? 'HR ' + vs.hr + ' · BP ' + vs.bp + ' · SpO₂ ' + vs.sp + '%' : '現場評估處置中') +
        '</span>';

  const subText =
    inc.rev && M
      ? '主訴：' + M.n + ' · 發現：' + sd.f + (sd.note ? '（' + sd.note + '）' : '') + '。'
      : '依報案線索啟動救護處置流程，到場後評估並選擇送醫醫院。';

  const subCode = vs
    ? 'HR ' + (vs.hr || '—') + ' · Sp ' + (vs.sp || '—') + '%'
    : isCrit
      ? 'ALS PRIORITY'
      : 'BLS STANDBY';

  const sz = 84;
  const svg =
    '<svg viewBox="0 0 96 96" width="' +
    sz +
    '" height="' +
    sz +
    '" style="flex:0 0 auto;border-radius:6px;background:' +
    meta.bg +
    ';border:1px solid ' +
    meta.brd +
    '" aria-label="EMS ' +
    cat +
    ' 臨床立繪">' +
    '<rect width="96" height="96" fill="' +
    meta.bg +
    '"/>' +
    '<path d="M0 24 H96 M0 48 H96 M0 72 H96 M24 0 V96 M48 0 V96 M72 0 V96" stroke="rgba(148,163,184,0.09)" stroke-width="0.7"/>' +
    '<rect x="4" y="4" width="88" height="14" rx="2" fill="rgba(15,23,42,0.9)"/>' +
    '<text x="8" y="13.5" fill="' +
    meta.col +
    '" font-size="' +
    emsFitFont(meta.lbl, 7, 72) +
    '" font-weight="700" font-family="monospace">' +
    meta.lbl +
    '</text>' +
    '<circle cx="85" cy="11" r="2.4" fill="' +
    (isCrit ? '#f87171' : meta.col) +
    '"/>' +
    meta.art +
    '<rect x="6" y="66" width="84" height="13" rx="2.5" fill="rgba(15,23,42,0.88)" stroke="rgba(148,163,184,0.2)" stroke-width="0.7"/>' +
    '<text x="10" y="75" fill="#cbd5e1" font-size="6.1" font-family="monospace">' +
    subCode +
    '</text>' +
    '<text x="86" y="75" text-anchor="end" fill="' +
    meta.col +
    '" font-size="6.2" font-weight="700" font-family="monospace">' +
    (inc.rev ? Math.round(fr * 100) + '%' : '待到場') +
    '</text>' +
    '<rect x="4" y="83" width="88" height="10" rx="2" fill="rgba(15,23,42,0.92)"/>' +
    '<text x="48" y="90.3" text-anchor="middle" fill="' +
    meta.col +
    '" font-size="' +
    emsFitFont(meta.foot, 6.6, 84) +
    '" font-weight="700">' +
    meta.foot +
    '</text>' +
    '</svg>';

  return _portraitWrap(svg, title, meta.titleCol, badge, subText, meta.brd, 'rgba(12,18,24,.82)');
}
