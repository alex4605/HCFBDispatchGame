// 救護差分立繪：12 導程導程分布、心律條、腦區、人形傷處、藥丸，與差分代碼對照表 EMS_DX_ART
// 須在 portraits-ems.js 之前載入（emsPortraitCat、portraitEmsHTML 會用到）
'use strict';

/** 差分代碼 → 立繪分類 @param {string} dx */
function emsDxCat(dx) {
  if (/^stroke/.test(dx)) return 'stroke';
  if (/^tr/.test(dx)) return 'trauma';
  if (/^p/.test(dx)) return 'peds';
  if (/^(al|tx)/.test(dx)) return 'toxic';
  if (/^(ab|gu)/.test(dx)) return 'metabolic';
  if (dx === 'vPe') return 'resp';
  if (/^ob/.test(dx)) return 'gyn';
  if (/^(sn|dr|stJ)/.test(dx)) return 'toxic';
  if (dx === 'eyChem') return 'trauma';
  if (dx === 'mdDt') return 'psych';
  if (dx === 'mdHtn' || dx === 'vAaa') return 'cardiac';
  if (/^(hs|md)/.test(dx)) return 'metabolic';
  if (dx === 'hmAvf' || dx === 'bxFall') return 'trauma';
  if (/^(dv|if|hm|bx)/.test(dx)) return 'resp';
  return 'cardiac';
}

// 12 導程縮圖：3×4 導程格，ST 上升標紅、對側下降標藍（STEMI 差分）
const EMS_LEADS = [
  ['I', 'aVR', 'V1', 'V4'],
  ['II', 'aVL', 'V2', 'V5'],
  ['III', 'aVF', 'V3', 'V6'],
];
/** @param {string[]} up @param {string[]} dn */
function emsLeadGridSVG(up, dn) {
  let h = '';
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      const L = EMS_LEADS[r][c];
      const x = 6 + c * 21.5;
      const y = 21 + r * 14.5;
      const st = up.includes(L) ? 'up' : dn.includes(L) ? 'dn' : '';
      const col = st === 'up' ? '#f87171' : st === 'dn' ? '#60a5fa' : 'rgba(148,163,184,.55)';
      const yb = y + 9;
      // 基線 → QRS → ST 段（上升／下降／平）→ T 波
      const sy = st === 'up' ? yb - 3.2 : st === 'dn' ? yb + 2.4 : yb;
      h +=
        '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="20" height="13" rx="1.2" fill="' +
        (st === 'up' ? 'rgba(248,113,113,.14)' : st === 'dn' ? 'rgba(96,165,250,.12)' : 'rgba(15,23,42,.5)') +
        '"/>' +
        '<text x="' +
        (x + 1.2) +
        '" y="' +
        (y + 4.6) +
        '" fill="' +
        col +
        '" font-size="3.8" font-family="monospace">' +
        L +
        '</text>' +
        '<path d="M' +
        (x + 1) +
        ' ' +
        yb +
        ' H' +
        (x + 6) +
        ' L' +
        (x + 7.5) +
        ' ' +
        (yb - 5.5) +
        ' L' +
        (x + 9) +
        ' ' +
        (yb + 2) +
        ' L' +
        (x + 10) +
        ' ' +
        sy +
        ' H' +
        (x + 13) +
        ' Q' +
        (x + 15) +
        ' ' +
        (sy - 2.5) +
        ' ' +
        (x + 17) +
        ' ' +
        yb +
        ' H' +
        (x + 19) +
        '" stroke="' +
        col +
        '" stroke-width="0.9" fill="none" stroke-linejoin="round"/>';
    }
  return h;
}

/**
 * 心律條：依處置策略分的節律類型（窄／寬、規則／不規則、P 波與 QRS 是否相關、節律器刺激波）
 * @param {string} t svt | afib | afl | wct | wctIrr | avb | jr | brady | pm
 */
function emsRhythmSVG(t) {
  const y = 44;
  let d = 'M8 ' + y;
  let x = 8;
  /** 窄 QRS @param {number} at */
  const qrs = (at, w, amp) =>
    ' L' +
    at +
    ' ' +
    y +
    ' L' +
    (at + w) +
    ' ' +
    (y - amp) +
    ' L' +
    (at + 2 * w) +
    ' ' +
    (y + amp * 0.35) +
    ' L' +
    (at + 3 * w) +
    ' ' +
    y;
  const p = (at) => ' Q' + (at + 1.2) + ' ' + (y - 3) + ' ' + (at + 2.4) + ' ' + y;
  const tw = (at, amp) => ' Q' + (at + 2) + ' ' + (y - amp) + ' ' + (at + 4) + ' ' + y;
  let spikes = '';
  const R = {
    svt: () => {
      for (x = 10; x < 84; x += 6.5) d += qrs(x, 0.8, 13) + tw(x + 2.6, 3);
    },
    afib: () => {
      const gaps = [7, 11, 6, 9, 13, 7, 10, 8];
      let i = 0;
      for (x = 10; x < 84; x += gaps[i++ % gaps.length]) {
        d += qrs(x, 0.8, 13);
        for (let k = x + 3; k < x + gaps[i % gaps.length] - 1; k += 1.6)
          d += ' L' + k.toFixed(1) + ' ' + (y + (k % 3.2 > 1.6 ? 1 : -1));
      }
    },
    afl: () => {
      for (x = 10; x < 84; x += 4)
        d += ' L' + x + ' ' + y + ' L' + (x + 3.4) + ' ' + (y + 3) + ' L' + (x + 4) + ' ' + y;
      for (x = 12; x < 84; x += 8) d += ' M' + x + ' ' + y + qrs(x, 0.8, 13).replace(' L' + x + ' ' + y, '');
    },
    wct: () => {
      for (x = 10; x < 84; x += 8)
        d +=
          ' Q' +
          (x + 2) +
          ' ' +
          (y - 16) +
          ' ' +
          (x + 4) +
          ' ' +
          y +
          ' Q' +
          (x + 6) +
          ' ' +
          (y + 9) +
          ' ' +
          (x + 8) +
          ' ' +
          y;
    },
    wctIrr: () => {
      const g = [5, 7, 4.5, 6, 8, 5, 4.5, 7, 5.5, 6];
      const a = [15, 9, 18, 11, 7, 16, 12, 9, 17, 10];
      let i = 0;
      for (x = 10; x < 82; x += g[i++ % g.length])
        d +=
          ' Q' +
          (x + 1.5) +
          ' ' +
          (y - a[i % a.length]) +
          ' ' +
          (x + 3) +
          ' ' +
          y +
          ' Q' +
          (x + 4) +
          ' ' +
          (y + 5) +
          ' ' +
          (x + g[i % g.length]) +
          ' ' +
          y;
    },
    avb: () => {
      // P 波固定節律、寬 QRS 逸搏各自獨立
      for (x = 10; x < 84; x += 9) d += ' M' + x + ' ' + y + p(x);
      d += ' M8 ' + y;
      for (x = 18; x < 84; x += 24)
        d += ' M' + x + ' ' + y + ' Q' + (x + 2.5) + ' ' + (y - 14) + ' ' + (x + 5) + ' ' + y + tw(x + 7, 4);
    },
    jr: () => {
      for (x = 12; x < 84; x += 18) d += qrs(x, 0.8, 12) + tw(x + 5, 9);
    },
    brady: () => {
      for (x = 10; x < 84; x += 20) d += p(x) + qrs(x + 4, 0.8, 13) + tw(x + 9, 4);
    },
    pm: () => {
      for (x = 14; x < 84; x += 16)
        spikes += '<path d="M' + x + ' ' + (y + 2) + ' V' + (y - 15) + '" stroke="#fde68a" stroke-width="0.9"/>';
      d += ' L88 ' + y;
    },
  };
  (R[t] || R.svt)();
  if (!/L88|M8 44$/.test(d)) d += ' L88 ' + y;
  return (
    '<rect x="6" y="24" width="84" height="36" rx="2" fill="rgba(15,23,42,.55)" stroke="rgba(148,163,184,.25)" stroke-width="0.6"/>' +
    '<path d="M6 34 H90 M6 44 H90 M6 54 H90" stroke="rgba(248,113,113,.12)" stroke-width="0.5"/>' +
    spikes +
    '<path d="' +
    d +
    '" stroke="#4ade80" stroke-width="1.1" fill="none" stroke-linejoin="round"/>'
  );
}

/** 藥物中毒：藥丸與拮抗劑標示 @param {string} col @param {string} txt */
function emsPillSVG(col, txt) {
  return (
    '<rect x="30" y="30" width="36" height="14" rx="7" fill="rgba(15,23,42,.6)" stroke="' +
    col +
    '" stroke-width="1.2"/>' +
    '<path d="M48 30 V44" stroke="' +
    col +
    '" stroke-width="1"/><rect x="30" y="30" width="18" height="14" rx="7" fill="' +
    col +
    '" opacity=".45"/>' +
    '<text x="48" y="56" text-anchor="middle" fill="' +
    col +
    '" font-size="6.5" font-weight="700" font-family="monospace">' +
    txt +
    '</text>'
  );
}

/** 腦部側視圖：標出病灶腦區（大腦中動脈、中腦、枕葉、小腦） @param {string} zone */
function emsBrainSVG(zone) {
  const Z = {
    lvo: '<path d="M40 30 C46 26 56 27 60 33 C56 38 47 40 41 37 Z" fill="rgba(248,113,113,.5)" stroke="#fca5a5" stroke-width="0.8"/>',
    mid: '<ellipse cx="52" cy="45" rx="4" ry="5" fill="rgba(248,113,113,.6)" stroke="#fca5a5" stroke-width="0.8"/>',
    occ: '<path d="M64 30 C69 33 70 40 66 44 C63 42 61 36 64 30 Z" fill="rgba(248,113,113,.55)" stroke="#fca5a5" stroke-width="0.8"/>',
    cbl: '<path d="M54 49 C58 46 66 47 67 52 C64 56 57 56 54 53 Z" fill="rgba(248,113,113,.6)" stroke="#fca5a5" stroke-width="0.8"/>',
  };
  return (
    // 大腦（面向左）、腦幹、小腦輪廓
    '<path d="M30 40 C27 30 35 21 47 21 C60 20 70 28 69 38 C69 44 66 47 62 47 L50 47 C44 48 35 47 30 40 Z" fill="rgba(192,132,252,.14)" stroke="#c084fc" stroke-width="1.2"/>' +
    '<path d="M50 44 L49 58 M54 44 L54 58" stroke="#c084fc" stroke-width="1" stroke-linecap="round"/>' +
    '<path d="M55 49 C59 46.5 66 47.5 67 52 C64 55.5 58 55.5 55 53" fill="rgba(192,132,252,.1)" stroke="#c084fc" stroke-width="0.9"/>' +
    (Z[zone] || '')
  );
}

/**
 * 人形俯視圖：標出致命部位（創傷）或小兒病灶（小兒加 Broselow 體重色帶）
 * @param {string} zone @param {boolean} [child]
 */
function emsBodySVG(zone, child) {
  // 小兒頭身比較大
  const hr = child ? 7.5 : 5.5;
  const hy = child ? 27 : 26;
  const Z = {
    head: '<circle cx="48" cy="' + (child ? 27 : 26) + '" r="' + (hr + 0.5) + '" fill="rgba(248,113,113,.55)"/>',
    neck: '<rect x="45" y="' + (child ? 34 : 31) + '" width="6" height="5" fill="rgba(248,113,113,.7)"/>',
    chestR: '<path d="M40 38 H48 V48 H40 Z" fill="rgba(248,113,113,.6)"/>',
    chestL: '<path d="M48 38 H56 V48 H48 Z" fill="rgba(248,113,113,.6)"/>',
    lungs: '<path d="M40 38 H56 V48 H40 Z" fill="rgba(56,189,248,.5)"/>',
    airway: '<rect x="46" y="' + (child ? 33 : 31) + '" width="4" height="8" fill="rgba(56,189,248,.75)"/>',
    abdL: '<circle cx="53" cy="50" r="3.5" fill="rgba(248,113,113,.6)"/>',
    abd: '<path d="M41 48 H55 V56 H41 Z" fill="rgba(251,191,36,.45)"/>',
    pelvis: '<path d="M40 55 H56 L53 60 H43 Z" fill="rgba(248,113,113,.6)"/>',
    wrist: '<circle cx="31" cy="57" r="2.6" fill="rgba(251,146,60,.75)"/>',
    shoulder: '<circle cx="38" cy="38" r="3" fill="rgba(251,146,60,.75)"/>',
    lips: '<ellipse cx="48" cy="' + (hy + 2.5) + '" rx="3.2" ry="1.8" fill="rgba(248,113,113,.8)"/>',
    skin: [
      [42, 41],
      [52, 44],
      [45, 52],
      [55, 54],
      [36, 46],
      [60, 47],
      [47, 30],
    ]
      .map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.8" fill="none" stroke="#f472b6" stroke-width="1"/>')
      .join(''),
    ruq: '<circle cx="43" cy="49" r="3.2" fill="rgba(251,191,36,.7)"/>',
    rlq: '<circle cx="43" cy="55" r="3" fill="rgba(251,146,60,.75)"/>',
    bladder: '<ellipse cx="48" cy="56" rx="4.5" ry="3" fill="rgba(56,189,248,.6)"/>',
    legL: '<path d="M52 60 L55 64 L53 65 L51 61 Z" fill="rgba(248,113,113,.75)"/>',
    bruise:
      '<circle cx="42" cy="44" r="1.6" fill="#a78bfa"/><circle cx="54" cy="50" r="1.8" fill="#facc15"/><circle cx="37" cy="47" r="1.4" fill="#a78bfa"/><circle cx="57" cy="42" r="1.4" fill="#84cc16"/>',
  };
  // 手腳先畫粗的深色線再疊淺色，看起來是有輪廓的肢體
  const ft = child ? 62 : 63.4,
    limbs = 'M41.6 38 Q34.6 44 31.6 56 M54.4 38 Q61.4 44 64.4 56 M45 57 L44 ' + ft + ' M51 57 L52 ' + ft,
    top = child ? 35.4 : 32.8;
  const body =
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    limbs +
    '" stroke="#a9b6c8" stroke-width="5.4"/><path d="' +
    limbs +
    '" stroke="#46566d" stroke-width="3.6"/></g>' +
    '<rect x="45.4" y="30" width="5.2" height="7" fill="#46566d"/>' +
    '<path d="M44 ' +
    top +
    ' H52 Q57 ' +
    (top + 0.6) +
    ' 57.6 39.6 L55.6 49 L57 59 Q48 61.6 39 59 L40.4 49 L38.4 39.6 Q39 ' +
    (top + 0.6) +
    ' 44 ' +
    top +
    ' Z" fill="#46566d" stroke="#a9b6c8" stroke-width="0.9" stroke-linejoin="round"/>' +
    '<circle cx="48" cy="' +
    hy +
    '" r="' +
    hr +
    '" fill="#5a6c86" stroke="#a9b6c8" stroke-width="0.9"/>' +
    '<path d="M48 ' +
    (hy - hr) +
    ' A' +
    hr +
    ' ' +
    hr +
    ' 0 0 1 48 ' +
    (hy + hr) +
    ' Z M49 ' +
    (top + 0.6) +
    ' H52 Q56.4 ' +
    (top + 1) +
    ' 57 39.6 L55 49 L56.4 58.6 Q53 59.8 49 60 Z" fill="rgba(6,12,22,.22)"/>';
  // Broselow 體重色帶（小兒依身長換算體重給藥）
  const tape = child
    ? ['#ec4899', '#f43f5e', '#a855f7', '#eab308', '#f8fafc', '#3b82f6', '#f97316', '#22c55e']
        .map(
          (c, i) =>
            '<rect x="' +
            (72 + (i % 2) * 7) +
            '" y="' +
            (22 + Math.floor(i / 2) * 9) +
            '" width="6" height="8" rx="1" fill="' +
            c +
            '" opacity=".8"/>',
        )
        .join('')
    : '';
  return body + (Z[zone] || '') + tape;
}

/** 各判讀結果的 12 導程分布：[ST 段上升, ST 段下降]；立繪卡與 5G 車內畫面（amb-cabin）共用 @type {Record<string, [string[], string[]]>} */
const EMS_DX_LEADS = {
  stemiAnt: [
    ['V1', 'V2', 'V3', 'V4'],
    ['III', 'aVF'],
  ],
  stemiLat: [
    ['I', 'aVL', 'V5', 'V6'],
    ['III', 'aVF'],
  ],
  stemiInf: [
    ['II', 'III', 'aVF'],
    ['I', 'aVL'],
  ],
  stemiRv: [
    ['II', 'III', 'aVF', 'V4'],
    ['I', 'aVL'],
  ],
  stemiAvr: [
    ['aVR', 'V1'],
    ['I', 'II', 'III', 'aVF', 'aVL', 'V4', 'V5', 'V6'],
  ],
  teleAmi: [[], []],
  nstemi: [[], ['V4', 'V5', 'V6', 'I', 'II']],
  stemiPost: [[], ['V1', 'V2', 'V3']],
  tNonsp: [[], ['V3']],
  arWellens: [[], ['V2', 'V3']],
  none: [[], []],
};

/** 差分立繪：同一分類下依 dx 換成專屬導程分布／腦區圖（覆蓋 lbl、foot、art） */
const EMS_DX_ART = {
  stemiAnt: {
    lbl: 'ANT STEMI',
    foot: '前壁梗塞・V1–V4 ST↑',
    art: () => emsLeadGridSVG(...EMS_DX_LEADS.stemiAnt),
  },
  stemiLat: {
    lbl: 'LAT STEMI',
    foot: '側壁梗塞・I aVL V5–V6',
    art: () => emsLeadGridSVG(...EMS_DX_LEADS.stemiLat),
  },
  stemiInf: {
    lbl: 'INF STEMI',
    foot: '下壁梗塞・II III aVF',
    art: () => emsLeadGridSVG(...EMS_DX_LEADS.stemiInf),
  },
  stemiRv: {
    lbl: 'INF+RV · V4R',
    foot: '右心室梗塞・低血壓慎用 NTG',
    // 右側導程 V4R 取代 V4 顯示
    art: () => emsLeadGridSVG(...EMS_DX_LEADS.stemiRv).replace('>V4<', '>V4R<'),
  },
  stemiAvr: {
    lbl: 'aVR ST↑ · LMCA',
    foot: '左主幹・廣泛 ST↓',
    art: () => emsLeadGridSVG(...EMS_DX_LEADS.stemiAvr),
  },
  teleAmi: {
    lbl: '12-LEAD → 醫指',
    foot: '醫療指導判讀・急性心肌梗塞',
    art: () => emsLeadGridSVG(...EMS_DX_LEADS.teleAmi),
  },
  nstemi: {
    lbl: 'NSTE-ACS',
    foot: 'ST 段下降・非 ST 上升',
    art: () => emsLeadGridSVG(...EMS_DX_LEADS.nstemi),
  },
  stemiPost: { lbl: 'POST · V7–V9', foot: '後壁梗塞・V1–V3 ST↓', art: () => emsLeadGridSVG(...EMS_DX_LEADS.stemiPost) },
  ad: {
    lbl: 'AORTIC DISSECT',
    foot: '主動脈剝離・禁抗血小板',
    art: () =>
      // 主動脈弓與降主動脈，內膜撕裂假腔
      '<path d="M34 58 V40 C34 26 60 24 62 38 V60" stroke="#f87171" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<path d="M34 58 V40 C34 26 60 24 62 38 V60" stroke="#180c0f" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M57 30 L61 36 L59 44 L63 52" stroke="#fde68a" stroke-width="1.2" fill="none"/>' +
      '<text x="20" y="30" fill="#fca5a5" font-size="5" font-family="monospace">R 178</text>' +
      '<text x="66" y="30" fill="#93c5fd" font-size="5" font-family="monospace">L 138</text>',
  },
  trTension: { lbl: 'TENSION PTX', foot: '張力性氣胸・針刺減壓', art: () => emsBodySVG('chestR') },
  trPelvis: { lbl: 'PELVIC FX', foot: '骨盆骨折・骨盆帶固定', art: () => emsBodySVG('pelvis') },
  trAbd: { lbl: 'SPLEEN · FAST+', foot: '脾臟破裂・腹內出血', art: () => emsBodySVG('abdL') },
  trEdh: { lbl: 'EDH · LUCID', foot: '硬腦膜外血腫・清醒期後惡化', art: () => emsBodySVG('head') },
  trSdh: { lbl: 'SDH · ANTICOAG', foot: '硬腦膜下出血・抗凝血', art: () => emsBodySVG('head') },
  trSpine: { lbl: 'C-SPINE · NEURO', foot: '脊髓損傷・神經性休克', art: () => emsBodySVG('neck') },
  trFlail: { lbl: 'FLAIL CHEST', foot: '連枷胸・矛盾呼吸', art: () => emsBodySVG('chestL') },
  trHeadMinor: { lbl: 'HEAD · ANTICOAG', foot: '頭部撞擊・延遲出血風險', art: () => emsBodySVG('head') },
  trWrist: { lbl: 'WRIST FX', foot: '手腕骨折・副木固定', art: () => emsBodySVG('wrist') },
  trShoulder: { lbl: 'SHOULDER DISLOC', foot: '肩關節脫臼・懸吊固定', art: () => emsBodySVG('shoulder') },
  pCroup: { lbl: 'PEDS · CROUP', foot: '哮吼・吸氣喘鳴', art: () => emsBodySVG('airway', true) },
  pEpi: { lbl: 'PEDS · EPIGLOTTIS', foot: '會厭炎・勿刺激勿壓舌', art: () => emsBodySVG('airway', true) },
  pBronch: { lbl: 'PEDS · RSV', foot: '細支氣管炎・呼吸窘迫', art: () => emsBodySVG('lungs', true) },
  pIntus: { lbl: 'PEDS · INTUSS', foot: '腸套疊・果醬樣血便', art: () => emsBodySVG('abd', true) },
  pDehyd: { lbl: 'PEDS · SHOCK', foot: '脫水休克・回填延長', art: () => emsBodySVG('abd', true) },
  pDka: { lbl: 'PEDS · DKA', foot: '酮酸血症・深大呼吸', art: () => emsBodySVG('lungs', true) },
  pBattery: { lbl: 'PEDS · BATTERY', foot: '吞入鈕扣電池・2 小時內', art: () => emsBodySVG('airway', true) },
  pNat: { lbl: 'PEDS · NAT', foot: '疑似兒虐・責任通報', art: () => emsBodySVG('bruise', true) },
  pFebSz: { lbl: 'PEDS · FEB SZ', foot: '熱性痙攣・已停止', art: () => emsBodySVG('head', true) },
  pBrue: { lbl: 'PEDS · BRUE', foot: '嬰兒短暫不明事件', art: () => emsBodySVG('lungs', true) },
  // 內科差分（med-medical.js）與現場初判誤讀代碼
  arWellens: {
    lbl: 'WELLENS · V2–V3',
    foot: 'T 波深倒置・左前降支狹窄',
    art: () => emsLeadGridSVG(...EMS_DX_LEADS.arWellens),
  },
  tNonsp: { lbl: 'T WAVE CHANGE', foot: 'T 波變化・非特異', art: () => emsLeadGridSVG(...EMS_DX_LEADS.tNonsp) },
  arAvb3: { lbl: '3° AVB · ESCAPE', foot: '完全房室阻滯・經皮節律', art: () => emsRhythmSVG('avb') },
  brSinus: { lbl: 'SINUS BRADY', foot: '竇性心搏過緩・atropine', art: () => emsRhythmSVG('brady') },
  arJr: { lbl: 'JUNCTIONAL · K+', foot: '交界性心律・高血鉀補鈣', art: () => emsRhythmSVG('jr') },
  arSvt: { lbl: 'SVT 210', foot: '窄 QRS 規則・迷走／adenosine', art: () => emsRhythmSVG('svt') },
  arAfRvr: { lbl: 'AF · RVR 160', foot: '不規則・速率控制', art: () => emsRhythmSVG('afib') },
  arAfl: { lbl: 'FLUTTER 2:1', foot: '心房撲動・鋸齒波', art: () => emsRhythmSVG('afl') },
  arAfib: { lbl: 'AF · RATE OK', foot: '新發心房顫動・中風風險', art: () => emsRhythmSVG('afib') },
  arWctStable: { lbl: 'WCT · STABLE', foot: '寬 QRS 穩定・藥物或同步電擊', art: () => emsRhythmSVG('wct') },
  arWctUnstable: { lbl: 'WCT · UNSTABLE', foot: '寬 QRS 不穩定・立即同步電擊', art: () => emsRhythmSVG('wct') },
  arWctIrr: { lbl: 'PRE-EXCITED AF', foot: '不規則寬 QRS・禁房室結阻斷', art: () => emsRhythmSVG('wctIrr') },
  svtAb: { lbl: 'SVT + ABERR', foot: 'SVT 合併差異傳導', art: () => emsRhythmSVG('wct') },
  arPmFail: { lbl: 'PACER · NO CAPTURE', foot: '節律器失效・經皮節律', art: () => emsRhythmSVG('pm') },
  alAna: { lbl: 'ANAPHYLAXIS', foot: '過敏性休克・IM 腎上腺素', art: () => emsBodySVG('skin') + emsBodySVG('lips') },
  alUrt: { lbl: 'URTICARIA', foot: '全身蕁麻疹・觀察呼吸道', art: () => emsBodySVG('skin') },
  alAngio: { lbl: 'ANGIOEDEMA · ACEI', foot: '緩激肽型・腎上腺素效果差', art: () => emsBodySVG('lips') },
  txEps: {
    lbl: 'EPS · DYSTONIA',
    foot: '錐體外症候群・禁多巴胺阻斷',
    art: () => emsPillSVG('#c084fc', 'METOCLOPRAMIDE'),
  },
  szRead: { lbl: 'SEIZURE', foot: '癲癇發作・止痙', art: () => emsBrainSVG('') },
  txSed: { lbl: 'SEDATION', foot: '舒眠麻醉過深・打開呼吸道、輔助通氣', art: () => emsPillSVG('#e2e8f0', 'PROPOFOL') },
  txBzd: { lbl: 'BZD OD', foot: '苯二氮平類・維持呼吸道', art: () => emsPillSVG('#60a5fa', 'BENZODIAZEPINE') },
  opRead: { lbl: 'OPIOID OD', foot: '鴉片類過量・naloxone', art: () => emsPillSVG('#94a3b8', 'OPIOID') },
  txSu: { lbl: 'SU OD · GLU 38', foot: '降血糖藥・反覆低血糖須送醫', art: () => emsPillSVG('#facc15', 'SULFONYLUREA') },
  txCcb: { lbl: 'CCB OD', foot: '鈣離子阻斷劑・補鈣升壓', art: () => emsPillSVG('#f87171', 'CA-BLOCKER') },
  txBb: { lbl: 'BETA-BLOCKER OD', foot: '乙型阻斷劑・低血糖心搏慢', art: () => emsPillSVG('#fb923c', 'BETA-BLOCKER') },
  abRuq: { lbl: 'RUQ · MURPHY+', foot: '膽囊炎・排除下壁梗塞', art: () => emsBodySVG('ruq') },
  abRlq: { lbl: 'RLQ · hCG ?', foot: '右下腹痛・排除子宮外孕', art: () => emsBodySVG('rlq') },
  guAur: { lbl: 'URINARY RETENTION', foot: '急性尿滯留・膀胱脹大', art: () => emsBodySVG('bladder') },
  vDvt: { lbl: 'DVT · L CALF', foot: '深部靜脈栓塞・防肺栓塞', art: () => emsBodySVG('legL') },
  vPe: { lbl: 'PE · SpO₂ 86', foot: '肺栓塞・右心負荷禁 NTG', art: () => emsBodySVG('lungs') + emsBodySVG('legL') },
  strokeLvo: { lbl: 'LVO · NIHSS 18', foot: '大血管阻塞・取栓中心', art: () => emsBrainSVG('lvo') },
  strokeMid: { lbl: 'MIDBRAIN · CN III', foot: '中腦中風・眼瞼下垂', art: () => emsBrainSVG('mid') },
  strokeOcc: { lbl: 'BE-FAST · EYES', foot: '枕葉中風・同側偏盲', art: () => emsBrainSVG('occ') },
  strokeCbl: { lbl: 'BE-FAST · BALANCE', foot: '小腦中風・FAST 陰性', art: () => emsBrainSVG('cbl') },
  // 特殊差分（med-special.js）與現場判讀代碼
  obEclampsia: { lbl: 'ECLAMPSIA · 178/114', foot: '子癇・首選硫酸鎂', art: () => emsBrainSVG('') + emsBodySVG('abd') },
  obPreE: { lbl: 'PRE-ECLAMPSIA', foot: '重度子癲前症・預防抽搐', art: () => emsBodySVG('ruq') },
  obPph: { lbl: 'PPH · UTERINE ATONY', foot: '產後大出血・子宮按摩', art: () => emsBodySVG('pelvis') },
  obAbrupt: { lbl: 'ABRUPTION', foot: '胎盤剝離・出血量常被低估', art: () => emsBodySVG('abd') },
  obLabor: { lbl: 'LABOR', foot: '規律宮縮・產兆', art: () => emsBodySVG('abd') },
  txOp: {
    lbl: 'ORGANOPHOSPHATE',
    foot: '有機磷・大劑量 atropine',
    art: () => emsPillSVG('#4ade80', 'ORGANOPHOSPHATE'),
  },
  txPq: { lbl: 'PARAQUAT', foot: '巴拉刈・避免高濃度氧', art: () => emsPillSVG('#22c55e', 'PARAQUAT') },
  txUnk: { lbl: 'PESTICIDE ?', foot: '不明農藥・問清種類', art: () => emsPillSVG('#a3e635', 'PESTICIDE') },
  snHemo: { lbl: 'SNAKE · HEMOTOXIC', foot: '出血性蛇毒・抗出血性血清', art: () => emsBodySVG('legL') },
  snNeuro: {
    lbl: 'SNAKE · NEUROTOXIC',
    foot: '神經性蛇毒・注意呼吸衰竭',
    art: () => emsBodySVG('legL') + emsBodySVG('airway'),
  },
  txTaro: { lbl: 'CALCIUM OXALATE', foot: '姑婆芋・口腔灼痛腫脹', art: () => emsBodySVG('airway') },
  txFugu: { lbl: 'TETRODOTOXIN', foot: '河豚毒素・注意呼吸衰竭', art: () => emsPillSVG('#38bdf8', 'TETRODOTOXIN') },
  stJelly: { lbl: 'JELLYFISH STING', foot: '水母螫傷・海水沖洗、熱敷', art: () => emsBodySVG('legL') },
  trDigit: { lbl: 'DIGIT AMPUTATION', foot: '斷指・加壓止血、斷指冰存', art: () => emsBodySVG('wrist') },
  trBone: { lbl: 'FISH BONE', foot: '魚刺異物・不挖取、送耳鼻喉科', art: () => emsBodySVG('airway') },
  dvAms: { lbl: 'AMS · ALTITUDE', foot: '高山病・給氧、下降高度', art: () => emsBodySVG('lungs') },
  eyChem: { lbl: 'EYE · CHEMICAL', foot: '化學灼傷・持續沖洗', art: () => emsBodySVG('head') },
  hsStroke: { lbl: 'HEATSTROKE 41.2°C', foot: '熱射病・立即積極降溫', art: () => emsBrainSVG('') },
  sepRead: { lbl: 'SEPSIS ?', foot: '敗血症・輸液抗生素', art: () => emsBodySVG('lungs') },
  dvDcs: { lbl: 'DCS · BENDS', foot: '減壓症・高壓氧中心', art: () => emsBodySVG('shoulder') },
  dvAge: { lbl: 'AGE · DIVE', foot: '動脈氣體栓塞・禁溶栓', art: () => emsBrainSVG('lvo') },
  strokeRead: { lbl: 'STROKE ?', foot: '疑似中風・溶栓評估', art: () => emsBrainSVG('lvo') },
  drEtom: { lbl: 'ETOMIDATE VAPE', foot: '喪屍煙彈・肌躍意識混沌', art: () => emsPillSVG('#c084fc', 'ETOMIDATE') },
  drMeth: { lbl: 'AMPHETAMINE', foot: '擬交感毒品・BZD 鎮靜', art: () => emsPillSVG('#f472b6', 'METH') },
  drN2o: { lbl: 'N₂O · B12', foot: '笑氣濫用・脊髓神經病變', art: () => emsPillSVG('#93c5fd', 'NITROUS OXIDE') },
  psyRead: { lbl: 'PSYCH ?', foot: '急性精神症狀', art: () => emsBrainSVG('') },
  vAaa: { lbl: 'AAA RUPTURE', foot: '腹主動脈瘤破裂・允許性低血壓', art: () => emsBodySVG('abd') },
  renalRead: { lbl: 'RENAL COLIC ?', foot: '腰背絞痛・止痛', art: () => emsBodySVG('abdL') },
  mdHtn: { lbl: 'BP 226/128', foot: '高血壓急症・肺水腫', art: () => emsBodySVG('lungs') },
  mdThy: { lbl: 'THYROID STORM', foot: '甲狀腺風暴・竇性頻脈', art: () => emsBodySVG('neck') },
  mdAdrenal: { lbl: 'ADRENAL CRISIS', foot: '腎上腺危象・補充類固醇', art: () => emsPillSVG('#fbbf24', 'STEROID') },
  mdHhs: { lbl: 'HHS · GLU 820', foot: '高滲狀態・類中風先驗血糖', art: () => emsBrainSVG('lvo') },
  mdDt: { lbl: 'DELIRIUM TREMENS', foot: '酒精戒斷・BZD 為主', art: () => emsBrainSVG('') },
  ifMening: {
    lbl: 'MENINGOCOCCAL · DROPLET',
    foot: '腦膜炎・飛沫防護・終期消毒',
    art: () => emsBodySVG('neck') + emsBodySVG('skin'),
  },
  ifMeasles: { lbl: 'MEASLES · N95', foot: '麻疹・空氣傳染・終期消毒', art: () => emsBodySVG('skin') },
  ifTb: { lbl: 'TB · N95', foot: '開放性肺結核・終期消毒', art: () => emsBodySVG('lungs') },
  hmVent: { lbl: 'HOME VENT ALARM', foot: '居家呼吸器・甦醒球接氣切', art: () => emsBodySVG('airway') },
  hmTrach: { lbl: 'TRACH OCCLUSION', foot: '氣切管阻塞・抽吸或更換', art: () => emsBodySVG('airway') },
  hmAvf: { lbl: 'AV FISTULA BLEED', foot: '洗腎廔管破裂・直接加壓', art: () => emsBodySVG('wrist') },
  bxFall: { lbl: 'BARIATRIC · 190 KG', foot: '重量級病患・加派搬運人力', art: () => emsBodySVG('pelvis') },
  bxResp: { lbl: 'BARIATRIC · 230 KG', foot: '重量級病患・雲梯車吊掛', art: () => emsBodySVG('lungs') },
};
