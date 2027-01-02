// 特殊立繪卡：OHCA 心電監測、接生、RTF、國軍
// 由 portraits.js 拆出：載入順序緊接在 portraits.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// B1. OHCA 五態專屬心電監測立繪卡（1.待救 / 2.CPR志願者到場 / 3.可電擊急救 / 4.不可電擊急救 / 5.ROSC 回傳 VS）
function portraitOhcaHTML(inc) {
  const fr = inc && inc.dur ? Math.min(1, (inc.work || 0) / inc.dur) : 0;
  const stage = ohcaStageOf(inc);
  const pm = (inc && inc.pm) || {};
  const hasDa = !!(inc && inc.dai === 'cpr');
  const hasPio = !!(inc && inc.pio === 2);
  const hasLucas = !!(inc && onScene(inc).some((u) => u.vstats && u.vstats.lucasOn));
  const shocks = pm.ohcaShocks || 0;
  const rhy = pm.ohcaRhythm || (pm.ohcaShockable === 0 ? 'pea' : 'vf');
  const rvs = pm.roscVs || pm.vs2 || null;

  const cfg = {
    arrest: {
      col: '#ef4444',
      titleCol: '#fca5a5',
      brd: 'rgba(239,68,68,.58)',
      bg: '#13080b',
      top: 'OHCA · 0 BPM',
      sub: hasDa ? 'DA-CPR 引導' : 'NO PULSE',
      foot: 'OHCA 待救・無呼吸脈搏',
      wave: 'M6 48 L22 48 L26 45 L30 50 L35 48 L56 48 L60 46 L63 49 L67 48 L90 48',
      badge: '<span style="color:#f87171;font-weight:600">🚨 OHCA 無呼吸脈搏！立即啟動 DA-CPR 與CPR志願者</span>',
      title: 'OHCA 到院前心跳停止（待救）',
      art:
        '<circle cx="48" cy="36" r="11" fill="rgba(239,68,68,.16)" stroke="#ef4444" stroke-width="1.2" stroke-dasharray="3 2"/>' +
        '<path d="M48 31 C45.5 28 41 29.5 41.5 33.5 C42 37 48 41 48 41 C48 41 54 37 54.5 33.5 C55 29.5 50.5 28 48 31 Z" fill="none" stroke="#f87171" stroke-width="1.5"/>' +
        '<path d="M42 40 L54 29" stroke="#fca5a5" stroke-width="1.5" stroke-linecap="round"/>',
    },
    pioneer: {
      col: '#34d399',
      titleCol: '#6ee7b7',
      brd: 'rgba(52,211,153,.55)',
      bg: '#081714',
      top: inc && inc.pioAed ? 'PIONEER · AED' : 'PIONEER · CPR',
      sub: inc && inc.pioAed ? (shocks ? 'AED 電擊×' + shocks : 'AED 分析中') : '志願者壓胸中',
      foot: 'CPR志願者到場・黃金壓胸',
      wave: 'M6 48 L14 48 L18 34 L22 54 L26 48 L36 48 L40 34 L44 54 L48 48 L58 48 L62 34 L66 54 L70 48 L80 48 L84 34 L88 54',
      badge:
        '<span style="color:#34d399;font-weight:600">🏃 CPR志願者到場接手壓胸' +
        (inc && inc.pioAed ? '＋AED 貼片分析' : '') +
        '</span>',
      title: 'OHCA・CPR志願者到場搶救',
      art:
        // AED 機盒＋電極貼片與按壓雙手示意
        '<rect x="64" y="21" width="22" height="17" rx="3" fill="#0f2f25" stroke="#34d399" stroke-width="1.2"/>' +
        '<path d="M76 24 L72 30 H75.5 L73.5 35 L79.5 28.5 H75.8 Z" fill="#fbbf24"/>' +
        '<rect x="10" y="22" width="18" height="14" rx="2.5" fill="rgba(52,211,153,.18)" stroke="#6ee7b7" stroke-width="1"/>' +
        '<text x="19" y="31.5" text-anchor="middle" fill="#a7f3d0" font-size="6.4" font-weight="700" font-family="monospace">CPR</text>',
    },
    cpr_shock: {
      col: '#fbbf24',
      titleCol: '#fde68a',
      brd: 'rgba(251,191,36,.62)',
      bg: '#161106',
      top: (rhy === 'pvt' ? 'pVT' : 'VF') + ' · 可電擊',
      sub: '電擊×' + shocks + (hasLucas ? ' · 機器壓胸' : ''),
      foot: '可電擊心律・去顫急救中',
      wave:
        rhy === 'pvt'
          ? 'M6 48 L12 31 L18 57 L24 31 L30 57 L36 31 L42 57 L48 31 L54 57 L60 31 L66 57 L72 31 L78 57 L84 31 L90 48'
          : 'M6 48 Q10 34 14 55 Q18 61 22 36 Q26 29 30 57 Q34 39 38 52 Q42 62 46 33 Q50 58 54 41 Q58 31 62 56 Q66 37 70 53 Q74 61 78 35 Q82 55 86 44 L90 48',
      badge:
        '<span style="color:#fbbf24;font-weight:600">⚡ OHCA 急救中（可電擊 ' +
        (rhy === 'pvt' ? 'pVT' : 'VF') +
        ' · 已電擊 ' +
        shocks +
        ' 次）' +
        (hasLucas ? '（自動 CPR 機）' : '') +
        '</span>',
      title: 'OHCA 急救中・可電擊心律',
      art:
        '<path d="M77 20 L69 32 H74.5 L71 42 L84 28.5 H78 Z" fill="#fbbf24" stroke="#fef3c7" stroke-width="0.7"/>' +
        '<rect x="9" y="21" width="32" height="12" rx="2" fill="rgba(251,191,36,.18)" stroke="rgba(251,191,36,.5)" stroke-width="0.8"/>' +
        '<text x="25" y="29.5" text-anchor="middle" fill="#fde68a" font-size="6.4" font-weight="700" font-family="monospace">200J SYNC</text>',
    },
    cpr_nonshock: {
      col: '#38bdf8',
      titleCol: '#7dd3fc',
      brd: 'rgba(56,189,248,.58)',
      bg: '#07111a',
      top: (rhy === 'asystole' ? 'ASYSTOLE' : 'PEA') + ' · 不可電擊',
      sub: hasLucas ? '機器壓胸 + EPI' : 'CPR 110 + EPI',
      foot: '不可電擊心律・壓胸給藥中',
      wave:
        rhy === 'asystole'
          ? 'M6 48 L30 48 Q34 47.2 38 48 L66 48 Q70 48.6 74 48 L90 48'
          : 'M6 48 L22 48 L26 42 L30 53 L34 48 L62 48 L66 42 L70 53 L74 48 L90 48',
      badge:
        '<span style="color:#38bdf8;font-weight:600">🩺 OHCA 急救中（不可電擊 ' +
        (rhy === 'asystole' ? 'Asystole' : 'PEA') +
        ' · 高品質壓胸＋腎上腺素）</span>',
      title: 'OHCA 急救中・不可電擊心律',
      art:
        '<rect x="9" y="21" width="34" height="12" rx="2" fill="rgba(56,189,248,.16)" stroke="rgba(56,189,248,.48)" stroke-width="0.8"/>' +
        '<text x="26" y="29.5" text-anchor="middle" fill="#bae6fd" font-size="6.2" font-weight="700" font-family="monospace">NO SHOCK</text>' +
        // 針筒／腎上腺素給藥圖示
        '<path d="M68 33 L80 23 M78 21 L82 25 M66 35 L69 32" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round"/>' +
        '<text x="74" y="38.5" text-anchor="middle" fill="#7dd3fc" font-size="5.6" font-family="monospace">EPI 1mg</text>',
    },
    rosc: {
      col: '#4ade80',
      titleCol: '#86efac',
      brd: 'rgba(74,222,128,.65)',
      bg: '#07170f',
      top: 'ROSC · HR ' + (rvs && rvs.hr ? rvs.hr : 86),
      sub: 'SpO₂ ' + (rvs && rvs.sp ? rvs.sp : 95) + '% · ET ' + (rvs && rvs.etco2 ? rvs.etco2 : 38),
      foot: 'ROSC 恢復自發性循環',
      wave: 'M6 48 L16 48 L20 44 L23 48 L27 48 L30 25 L33 58 L36 48 L42 48 L46 43 L50 48 L60 48 L64 44 L67 48 L71 48 L74 25 L77 58 L80 48 L90 48',
      badge:
        '<span style="color:#4ade80;font-weight:600">💚 ROSC 恢復自發性循環！' +
        (rvs
          ? ' HR ' + rvs.hr + ' · BP ' + rvs.bp + ' · SpO₂ ' + rvs.sp + '%' + (rvs.etco2 ? ' · ETCO₂ ' + rvs.etco2 : '')
          : ' 持續監測後送') +
        '</span>',
      title: 'OHCA・ROSC 恢復自發性循環',
      art:
        '<path d="M77 24 C75 21.5 71 23 71.5 26.5 C72 29.5 77 33 77 33 C77 33 82 29.5 82.5 26.5 C83 23 79 21.5 77 24 Z" fill="#4ade80"/>' +
        '<rect x="9" y="21" width="46" height="12" rx="2" fill="rgba(74,222,128,.16)" stroke="rgba(74,222,128,.5)" stroke-width="0.8"/>' +
        '<text x="32" y="29.5" text-anchor="middle" fill="#bbf7d0" font-size="6.1" font-weight="700" font-family="monospace">BP ' +
        (rvs && rvs.bp ? rvs.bp : '108/68') +
        '</text>',
    },
  }[stage];

  const bits = [];
  bits.push('DA-CPR：' + (hasDa ? '已指導' : '未實施'));
  if (hasPio) bits.push('CPR志願者：壓胸中' + (inc.pioAed ? '（AED）' : ''));
  if (shocks > 0) bits.push('累計電擊 ' + shocks + ' 次');
  if (hasLucas) bits.push('自動 CPR 機壓胸中');
  if (stage === 'rosc' && rvs) bits.push('意識 ' + rvs.av + ' · 準備 12 導程與目標體溫管理後送');
  const sz = 84;
  const svg =
    '<svg viewBox="0 0 96 96" width="' +
    sz +
    '" height="' +
    sz +
    '" style="flex:0 0 auto;border-radius:6px;background:' +
    cfg.bg +
    ';border:1px solid ' +
    cfg.brd +
    '" aria-label="OHCA ' +
    stage +
    ' 心電監測立繪">' +
    '<rect width="96" height="96" fill="' +
    cfg.bg +
    '"/>' +
    '<path d="M0 24 H96 M0 48 H96 M0 72 H96 M24 0 V96 M48 0 V96 M72 0 V96" stroke="rgba(148,163,184,0.11)" stroke-width="0.7"/>' +
    '<rect x="4" y="4" width="88" height="14" rx="2" fill="rgba(15,23,42,0.92)"/>' +
    '<text x="8" y="13.5" fill="' +
    cfg.col +
    '" font-size="7.1" font-weight="700" font-family="monospace">' +
    cfg.top +
    '</text>' +
    '<circle cx="85" cy="11" r="2.5" fill="' +
    cfg.col +
    '"/>' +
    cfg.art +
    '<path d="' +
    cfg.wave +
    '" stroke="' +
    cfg.col +
    '" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<rect x="6" y="64" width="84" height="14" rx="2.5" fill="rgba(15,23,42,0.88)" stroke="rgba(148,163,184,0.22)" stroke-width="0.7"/>' +
    '<text x="10" y="73.5" fill="#cbd5e1" font-size="6.2" font-family="monospace">' +
    cfg.sub +
    '</text>' +
    '<text x="86" y="73.5" text-anchor="end" fill="' +
    cfg.col +
    '" font-size="6.4" font-weight="700" font-family="monospace">' +
    Math.round(fr * 100) +
    '%</text>' +
    '<rect x="4" y="83" width="88" height="10" rx="2" fill="rgba(15,23,42,0.94)"/>' +
    '<text x="48" y="90.3" text-anchor="middle" fill="' +
    cfg.col +
    '" font-size="5.9" font-weight="700">' +
    cfg.foot +
    '</text>' +
    '</svg>';
  return _portraitWrap(
    svg,
    cfg.title,
    cfg.titleCol,
    cfg.badge,
    bits.join(' · ') + (stage === 'rosc' ? '。' : '。配置 ALS（EMT-P）與早鳥壓胸可大幅提高 ROSC 率。'),
    cfg.brd,
    'rgba(10,18,26,.85)',
  );
}

// B2. 急產分娩／母嬰平安卡
function portraitBirthHTML(inc) {
  const hasGuide = !!(inc && inc.dai === 'birth');
  const fr = inc && inc.dur ? Math.min(1, (inc.work || 0) / inc.dur) : 0;
  const stage =
    fr >= 0.65 ? '新生兒保暖清口鼻・母嬰平安待後送' : fr > 0.15 ? '現場接生與生命徵象評估中' : '陣痛急產待接生';
  const badge = hasGuide
    ? '<span style="color:#4ade80;font-weight:600">✓ 線上生產指導中 · ' + stage + '</span>'
    : '<span style="color:#fbbf24;font-weight:600">📞 建議啟動「線上生產指導」 · ' + stage + '</span>';
  const sz = 84;
  const svg =
    '<svg viewBox="0 0 96 96" width="' +
    sz +
    '" height="' +
    sz +
    '" style="flex:0 0 auto;border-radius:6px;background:#261620;border:1px solid rgba(244,114,182,.55)" aria-label="急產分娩與新生兒立繪">' +
    '<defs>' +
    '<linearGradient id="brtBg" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="#3b1d2e"/><stop offset="100%" stop-color="#1d111a"/>' +
    '</linearGradient>' +
    '<linearGradient id="brtWrap" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#fbcfe8"/>' +
    '</linearGradient>' +
    '</defs>' +
    '<rect width="96" height="96" fill="url(#brtBg)"/>' +
    '<circle cx="48" cy="46" r="34" fill="rgba(251,207,232,0.12)"/>' +
    // 溫暖星芒與愛心
    '<path d="M48 15 C45 11 39 13 40 18 C41 22 48 26 48 26 C48 26 55 22 56 18 C57 13 51 11 48 15 Z" fill="#f472b6"/>' +
    '<circle cx="22" cy="22" r="1.4" fill="#fde68a"/><circle cx="75" cy="20" r="1.6" fill="#fde68a"/><circle cx="79" cy="36" r="1.1" fill="#fbcfe8"/>' +
    // 繈褓中的新生兒剪影
    '<ellipse cx="48" cy="60" rx="27" ry="18" fill="url(#brtWrap)" stroke="#f9a8d4" stroke-width="1.2"/>' +
    '<path d="M27 56 Q48 68 69 54" stroke="#f472b6" stroke-width="1.2" fill="none" opacity="0.65"/>' +
    '<circle cx="36" cy="51" r="11" fill="#f5d0b5" stroke="#e9b999" stroke-width="0.8"/>' +
    // 嬰兒小毛帽與熟睡眉眼
    '<path d="M25 49 Q27 37 37 38 Q46 39 46 49 Q37 44 25 49 Z" fill="#fda4af"/>' +
    '<path d="M32 51 Q34 52.5 36 51 M39 51 Q41 52.5 43 51" stroke="#7c4a36" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
    '<path d="M36 56 Q38 57.5 40 56" stroke="#be185d" stroke-width="1" fill="none" stroke-linecap="round"/>' +
    '</svg>';
  return _portraitWrap(
    svg,
    '急產分娩・新生兒處置',
    '#fbcfe8',
    badge,
    '保持產婦側躺與新生兒擦乾保暖、清除口鼻分泌物，監測母嬰生命徵象後送產科。',
    'rgba(244,114,182,.45)',
    'rgba(38,20,32,.78)',
  );
}

// B3. RTF 警政特勤分層立繪（員警／霹靂小組 SWAT／維安特勤 NPASOG／陸戰隊特勤隊 ROCMCSSC）
function portraitRtfHTML(inc, B, opt) {
  opt = opt || {};
  const R = B && B.rtf ? B.rtf : null;
  /** @type {'marine' | 'npasog' | 'swat' | 'patrol' | 'army'} */
  let tier = 'patrol';
  if (R && R.pol && R.pol.length) {
    if (R.pol.some((p) => p.tier === 'marine')) tier = 'marine';
    else if (R.pol.some((p) => p.tier === 'npasog')) tier = 'npasog';
    else if (R.pol.some((p) => p.tier === 'swat')) tier = 'swat';
    else if (!R.pol.some((p) => p.tier === 'patrol')) tier = 'army';
  } else if (inc && inc.k === 'terror') {
    tier = 'npasog';
  }
  const meta = {
    marine: {
      nm: '海軍陸戰隊特勤隊（ROCMCSSC）',
      col: '#86efac',
      brd: 'rgba(74,222,128,.55)',
    },
    npasog: {
      nm: '警政署維安特勤隊（NPASOG）',
      col: '#c4b5fd',
      brd: 'rgba(139,92,246,.6)',
    },
    swat: {
      nm: '保大霹靂小組（SWAT）',
      col: '#93c5fd',
      brd: 'rgba(59,130,246,.6)',
    },
    patrol: {
      nm: '轄區快打警力 · RTF 戒護',
      col: '#7dd3fc',
      brd: 'rgba(56,189,248,.55)',
    },
    // 演練現場只有國軍、沒有警察
    army: {
      nm: '韌性演練 · 國軍戒護',
      col: '#bef264',
      brd: 'rgba(163,230,53,.5)',
    },
  }[tier];
  const army = R ? rtfArmyTiers(R) : [];

  let badge;
  if (R) {
    const act = R.threats.filter((t) => t.state !== 'down').length;
    if (R.cleared && R.sweepDone)
      badge =
        '<span style="color:#4ade80;font-weight:600">' +
        (R.mode === 'fist' ? '✓ 現場衝突已控制・警力協助急救' : '✓ 威脅全數排除・全棟清場淨空') +
        '</span>';
    else if (R.cleared) badge = '<span style="color:#93c5fd;font-weight:600">🔍 威脅已排除・特勤逐室清場中</span>';
    else
      badge =
        R.mode === 'fist'
          ? '<span style="color:#fbbf24;font-weight:600">🚓 ' +
            act +
            ' 名徒手鬥毆滋事中 · 快打警力 ' +
            R.pol.length +
            '/' +
            R.maxPol +
            ' 組</span>'
          : '<span style="color:#fb7185;font-weight:600">🔫 ' +
            act +
            ' 名威脅活動中 · 現場' +
            (army.length ? '警軍 ' : '警力 ') +
            R.pol.length +
            '/' +
            R.maxPol +
            ' 組</span>';
  } else {
    const pol = inc ? inc.pol | 0 : 0;
    badge =
      pol >= POL_ST.here
        ? '<span style="color:#7dd3fc;font-weight:600">🛡 警方已在場戒護・可進戰術編組 RTF</span>'
        : pol === POL_ST.going
          ? '<span style="color:#fbbf24;font-weight:600">🚓 警方快打部隊趕赴中（' +
            Math.ceil((inc && inc.polT) || 0) +
            's）</span>'
          : '<span style="color:#f87171;font-weight:600">⚠ 高危暴力現場・務必待警力戒護</span>';
  }
  const svg =
    tier === 'army'
      ? milSVG('fight', army[0], opt.compact)
      : sceneSVG('rtf_' + tier, () => pkArt('rtf_' + tier, RTF_CAST[tier]), meta.nm, meta.brd, opt.compact);
  const card = _portraitWrap(
    svg,
    meta.nm,
    meta.col,
    badge,
    R && R.mode === 'fist'
      ? '衝突熱區交由快打警力隔開壓制；消防與救護可由警方編組 RTF 戒護進入暖區搶救傷患，或待控場後全面接手。'
      : '熱區交由' +
          (army.length ? '警方與國軍' : '警方') +
          '攻堅壓制；消防與救護僅能由警力編組 RTF 戒護進入暖區搶救傷患。',
    meta.brd,
    'rgba(14,20,34,.8)',
  );
  // 韌性演練時步兵班、後備步兵班各有一張；已經當主圖的不重複
  return card + (tier === 'army' ? army.slice(1) : army).map((k) => rtfArmyCard(R, k, opt.compact)).join('');
}

/** 對抗現場到了哪幾種步兵 @param {any} R @returns {string[]} */
const rtfArmyTiers = (R) => ['infantry', 'reserve'].filter((k) => R.pol.some((/** @type {any} */ p) => p.tier === k));

/** 國軍立繪圖；後備步兵有自己的一套 @param {string} look fight 對抗、guard 警戒、mask 面具 @param {string} tier @param {boolean} [compact] */
function milSVG(look, tier, compact) {
  const id = tier === 'reserve' ? look + '_reserve' : look;
  return sceneSVG('mil_' + id, () => pkArt('mil_' + id, MIL_CAST[id]), '國軍', 'rgba(163,230,53,.5)', compact);
}

/** 韌性演練對抗現場的步兵班或後備步兵班 @param {any} R @param {string} tier @param {boolean} [compact] */
function rtfArmyCard(R, tier, compact) {
  const g = R.pol.filter((/** @type {any} */ p) => p.tier === tier),
    men = g.reduce((/** @type {number} */ a, /** @type {any} */ p) => a + p.n, 0),
    cars = [...new Set(g.map((/** @type {any} */ p) => TAC_HMMWV_NM[p.hmmwv]))].join('、');
  return _portraitWrap(
    milSVG('fight', tier, compact),
    tier === 'reserve' ? '後備步兵班' : '陸軍步兵班',
    tier === 'reserve' ? '#e3cb8a' : '#bef264',
    '<span style="color:#ecfccb">到場 ' + g.length + ' 組、' + men + ' 人 · ' + cars + '軍用越野車</span>',
    tier === 'reserve'
      ? '動員召集的後備軍人，與警方一起警戒、搜索，也協助把冷區傷患搬出來。'
      : '常備部隊，壓制力比後備步兵班強，與警方一起搜索、攻堅。',
    'rgba(163,230,53,.4)',
    'rgba(20,28,16,.8)',
  );
}

// 國軍救災支援立繪：陸軍步兵救災班（數位迷彩、凱夫拉頭盔、救災臂章、圓鍬）／後備動員救災班（舊式林地迷彩、小帽、後備臂章）／
// 韌性演習警戒哨（步兵持槍、反光背心，替代部分警力執行外圍警戒）
function portraitMilHTML(inc, B, opt) {
  opt = opt || {};
  const M = B && B.mil ? B.mil : null;
  const mode = opt.mode || (M ? M.tier : 'infantry');
  const res = mode === 'reserve',
    guard = mode === 'guard',
    who = guard ? drillSideTier(inc.id & 1, inc) : res ? 'reserve' : 'infantry';
  const col = guard ? '#fde047' : res ? '#d9c38b' : '#a3e635';
  const svg =
    guard || opt.mask
      ? milSVG(guard ? 'guard' : 'mask', who, opt.compact)
      : sceneSVG('mil_' + who, () => pkArt('mil_' + who, MIL_CAST[who]), '國軍', 'rgba(163,230,53,.5)', opt.compact);
  const st =
    opt.st ||
    (guard
      ? '韌性演習期間替代部分警力，於外圍執行警戒與交通管制'
      : M
        ? M.gone
          ? '已撤至外圍休整'
          : M.on
            ? '到場支援救災（' + M.n + ' 人）' + (M.veh ? '・搭乘軍用越野車' : '・徒步')
            : '抵達中'
        : '到場支援救災');
  return _portraitWrap(
    svg,
    guard
      ? who === 'reserve'
        ? '後備步兵警戒哨'
        : '陸軍步兵警戒哨'
      : M
        ? esc(M.nm)
        : res
          ? '後備動員救災班'
          : '陸軍步兵救災班',
    col,
    '<span style="color:#ecfccb">' + esc(st) + '</span>',
    guard
      ? '持槍執行外圍警戒，不進入火場；火場作業仍由消防主導。'
      : '配國軍制式 C 級 CBRN 裝備（防護面具＋濾毒罐、防護衣），可進入含氧正常的低濃度化學污染區搬運、疏導；無空氣呼吸器與重機具，不進濃煙高熱、缺氧或高濃度危害區。',
    'rgba(163,230,53,.4)',
    'rgba(20,28,16,.8)',
  );
}
