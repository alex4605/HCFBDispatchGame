// 案件與戰術面板立繪卡：DOA、T-CERT、防爆小組（EOD）、毒化災應變隊（EPA）、CPR志願者、
// CIT 警消衛協同、破門警方會同、OHCA 心電監測、急產分娩、RTF 警政特勤分層
// 這裡決定標題、狀態與說明文字，並即時連動案件／戰術狀態；到場單位的人物畫在 portraits-scene.js
'use strict';

function _portraitWrap(svg, title, titleCol, badgeHtml, desc, borderCol, bgCol) {
  return (
    '<div style="display:flex;gap:8px;align-items:center;padding:6px 8px;margin:4px 0;border-radius:6px;background:' +
    bgCol +
    ';border:1px solid ' +
    borderCol +
    '">' +
    svg +
    '<div style="min-width:0;flex:1;line-height:1.45">' +
    '<div style="font-size:12px;font-weight:700;color:' +
    titleCol +
    '">' +
    title +
    '</div>' +
    '<div style="font-size:11px;margin:2px 0">' +
    badgeHtml +
    '</div>' +
    '<div class="sub" style="font-size:10.5px">' +
    desc +
    '</div>' +
    '</div></div>'
  );
}

function portraitDoaHTML(inc, opt) {
  opt = opt || {};
  const pol = inc ? inc.pol | 0 : 0;
  const isCrime = !!(inc && inc.k === 'doacrime');
  const polBadge =
    pol >= POL_ST.here
      ? '<span style="color:#4ade80;font-weight:600">🚓 警方已到場保全現場</span>'
      : pol === POL_ST.going
        ? '<span style="color:#fbbf24;font-weight:600">🚓 警方趕赴保全中（' +
          Math.ceil((inc && inc.polT) || 0) +
          's）</span>'
        : '<span style="color:#f87171;font-weight:600">⚠ 尚待警方到場保全現場</span>';
  const sz = opt.compact ? 64 : 84;
  const svg =
    '<svg viewBox="0 0 96 96" width="' +
    sz +
    '" height="' +
    sz +
    '" style="flex:0 0 auto;border-radius:6px;background:#10141c;border:1px solid ' +
    (isCrime ? '#ef4444' : '#475569') +
    '" aria-label="明顯死亡現場立繪">' +
    '<defs>' +
    '<linearGradient id="doaBg" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="#171e2b"/><stop offset="100%" stop-color="#0d1118"/>' +
    '</linearGradient>' +
    '<linearGradient id="doaSheet" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="#f8fafc"/><stop offset="65%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#cbd5e1"/>' +
    '</linearGradient>' +
    '</defs>' +
    '<rect width="96" height="96" fill="url(#doaBg)"/>' +
    '<path d="M6 16 L36 16 L40 16 L90 16" stroke="#ef4444" stroke-width="1.3" fill="none" opacity="0.7"/>' +
    '<circle cx="90" cy="16" r="2" fill="#ef4444"/>' +
    '<text x="8" y="12" fill="#94a3b8" font-size="7" font-family="monospace">ECG 0 BPM</text>' +
    '<ellipse cx="48" cy="60" rx="34" ry="12" fill="rgba(0,0,0,0.45)"/>' +
    '<path d="M16 58 Q18 46 28 45 Q36 44 41 42 Q52 38 66 43 Q77 47 80 57 Q78 64 68 65 L24 65 Q16 64 16 58 Z" fill="url(#doaSheet)" stroke="#94a3b8" stroke-width="1"/>' +
    '<path d="M29 46 Q33 54 27 63 M48 41 Q51 53 46 64 M64 44 Q67 54 63 64" stroke="#cbd5e1" stroke-width="1.1" fill="none"/>' +
    '<ellipse cx="26" cy="52" rx="6.5" ry="5" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.7"/>' +
    '<polygon points="73,37 83,37 85,48 71,48" fill="#facc15" stroke="#854d0e" stroke-width="0.9"/>' +
    '<text x="78" y="45" text-anchor="middle" fill="#111827" font-size="7" font-weight="700">01</text>' +
    '<g transform="rotate(-6 48 78)">' +
    '<rect x="-4" y="73" width="104" height="9" fill="#facc15"/>' +
    '<path d="M0 73 L8 82 M16 73 L24 82 M32 73 L40 82 M48 73 L56 82 M64 73 L72 82 M80 73 L88 82" stroke="#111827" stroke-width="3.2"/>' +
    '<rect x="20" y="73.5" width="56" height="8" fill="#facc15"/>' +
    '<text x="48" y="79.8" text-anchor="middle" fill="#111827" font-size="6.4" font-weight="700">' +
    (isCrime ? '刑案封鎖線' : '警察封鎖線') +
    '</text></g>' +
    '</svg>';
  return _portraitWrap(
    svg,
    isCrime ? '明顯死亡（疑似刑案）' : '明顯死亡（DOA）',
    '#f1f5f9',
    polBadge,
    '確認死亡徵象後不予急救，維持現場原狀交由警方封鎖保全與相驗。',
    isCrime ? 'rgba(239,68,68,.45)' : 'rgba(148,163,184,.3)',
    'rgba(15,23,42,.72)',
  );
}

function portraitTcertHTML(inc, opt) {
  opt = opt || {};
  const vil = (inc && inc.tcertN) || '社區';
  const stTxt = opt.st || (inc && inc.rev ? '正在現場進行初期輕搜救與疏導' : '已先行於現場展開輕搜救');
  const w = tcertCastIdx(inc),
    svg = sceneSVG(
      'tcert' + w,
      () => pkArt('tcert' + w, tcertSpec(w)),
      'T-CERT 防災士',
      'rgba(249,115,22,.6)',
      opt.compact,
    );
  return _portraitWrap(
    svg,
    esc(vil) + ' T-CERT 防災士',
    '#fdba74',
    '<span style="color:#fef3c7">' + esc(stTxt) + '</span>',
    '僅受過輕搜救與疏導訓練，無呼吸器與重型機具；作業能力弱於消防菜鳥與義消。',
    'rgba(249,115,22,.45)',
    'rgba(30,24,18,.78)',
  );
}

// A1. 刑事局／警方防爆小組（EOD）
function portraitEodHTML(inc, B, opt) {
  opt = opt || {};
  const E = B && B.eod ? B.eod : null;
  const pol = inc ? inc.pol | 0 : 0;
  const disarmed = !!(E && E.disarmed);
  const working = !!(E && E.found && !disarmed && E.pol >= POL_ST.here);
  let badge;
  if (disarmed) badge = '<span style="color:#4ade80;font-weight:600">✓ 防爆小組已安全拆解排除</span>';
  else if (working)
    badge =
      '<span style="color:#38bdf8;font-weight:600">💣 防爆小組進場拆解中（' +
      Math.round((E.disarm || 0) * 100) +
      '%）</span>';
  else if (E && E.found)
    badge =
      pol === POL_ST.going
        ? '<span style="color:#fbbf24;font-weight:600">🚓 已偵檢確認・防爆小組趕赴中（' +
          Math.ceil((inc && inc.polT) || 0) +
          's）</span>'
        : '<span style="color:#fbbf24;font-weight:600">🚓 已偵檢確認・待警方防爆小組到場</span>';
  else if (E) badge = '<span style="color:#fbbf24;font-weight:600">🤖 待機器人／化災組遠距偵檢（禁近身）</span>';
  else
    badge =
      pol >= POL_ST.here
        ? '<span style="color:#38bdf8;font-weight:600">🚓 警方防爆警戒中・待遠距偵檢</span>'
        : pol === POL_ST.going
          ? '<span style="color:#fbbf24;font-weight:600">🚓 警方防爆小組趕赴中（' +
            Math.ceil((inc && inc.polT) || 0) +
            's）</span>'
          : '<span style="color:#f87171;font-weight:600">⚠ 爆裂物管制・請轉報 110 防爆小組</span>';
  const led = disarmed ? '#4ade80' : working ? '#38bdf8' : '#f59e0b',
    svg = sceneSVG(
      'eod' + led,
      () => eodArt(led),
      '防爆小組',
      disarmed ? 'rgba(74,222,128,.6)' : 'rgba(245,158,11,.6)',
      opt.compact,
    );
  return _portraitWrap(
    svg,
    '防爆小組（EOD）聯防處置',
    disarmed ? '#86efac' : '#fcd34d',
    badge,
    '爆裂物須先淨空圍觀並遠距偵檢，待防爆小組進場拆解；消防幫浦車於外圍待命警戒。',
    disarmed ? 'rgba(74,222,128,.45)' : 'rgba(245,158,11,.45)',
    'rgba(24,22,16,.78)',
  );
}

// A2. 環境部毒化災應變隊（EPA Hazmat）
function portraitEpaHTML(inc, B, opt) {
  opt = opt || {};
  const st = inc ? inc.epa | 0 : 0;
  const chemKnown = !!(B && B.chemK && B.chem);
  const dwnWarn = !!(B && B.dwn && B.dwn.r > 0.05 && B.dwn.mode !== 'evac');
  let badge;
  if (st >= EPA_ST.here)
    badge = '<span style="color:#4ade80;font-weight:600">✓ 應變隊已到場（A 級偵檢／止漏／除污）</span>';
  else if (st === EPA_ST.going)
    badge =
      '<span style="color:#c4b5fd;font-weight:600">🚐 偵檢車與除污車趕赴中（' +
      Math.ceil((inc && inc.epaT) || 0) +
      's）</span>';
  else
    badge =
      '<span style="color:#c4b5fd;font-weight:600">⏱ 毒化災應變隊集結整備中（' +
      fmt((inc && inc.epaT) || 0) +
      '）</span>';
  const desc =
    (chemKnown ? '已辨識：' + esc(B.chem.n) + '。' : '擅長快速 FTIR 化物辨識、止漏與除污，不消耗消防防護衣套數。') +
    (dwnWarn ? ' ⚠ 下風處氣體飄散中，需 110 協助疏散。' : '');
  const svg = sceneSVG('epa', epaArt, '環境部毒化災應變隊', 'rgba(167,139,250,.6)', opt.compact);
  return _portraitWrap(
    svg,
    '環境部毒化災應變隊（EPA）',
    '#ddd6fe',
    badge,
    desc,
    'rgba(167,139,250,.45)',
    'rgba(24,18,38,.78)',
  );
}

// A3. CPR志願者（帶 AED 的志願民眾）
function portraitPioneerHTML(inc) {
  const pio = inc ? inc.pio | 0 : 0;
  const aed = !!(inc && inc.pioAed);
  const badge =
    pio === 2
      ? '<span style="color:#4ade80;font-weight:600">⚡ 已到場持續壓胸急救中' +
        (aed ? '（攜帶 AED 電擊器）' : '（徒手 CPR）') +
        '</span>'
      : pio === 1
        ? '<span style="color:#fbbf24;font-weight:600">🏃 志願者奔赴現場中（' +
          Math.ceil((inc && inc.pioT) || 0) +
          's' +
          (aed ? ' · 攜帶 AED' : '') +
          '）</span>'
        : '<span style="color:#94a3b8">○ 尚未有周邊CPR志願者響應</span>';
  const svg = sceneSVG(
    'pio' + (aed ? 1 : 0),
    () =>
      pkArt('pio' + (aed ? 1 : 0), {
        ...PIONEER_CAST,
        front: (/** @type {any} */ K) => pkTag(31, 74, 'CPR', '#c8ee7a', '#1d4a20') + (aed ? pkAed(K) : ''),
      }),
    'CPR志願者',
    pio === 2 ? 'rgba(74,222,128,.65)' : 'rgba(45,212,191,.55)',
  );
  return _portraitWrap(
    svg,
    'CPR志願者APP · 推播響應',
    '#5eead4',
    badge,
    '救護車抵達前由受訓市民先行實施高品質壓胸與電擊，顯著延緩腦部缺氧惡化。',
    pio === 2 ? 'rgba(74,222,128,.45)' : 'rgba(45,212,191,.4)',
    'rgba(12,28,32,.78)',
  );
}

// A4. CIT 警消衛協同對象（衛生局公衛護理師／自殺防治訪視員／校護／家暴 113 協同）
function portraitCitHTML(inc, B, opt) {
  opt = opt || {};
  const P = B && B.psych ? B.psych : null;
  const pol = inc ? inc.pol | 0 : 0;
  const hObj = P && (P.health || P.healthPlan);
  const role = P && P.dvMode && !hObj ? 'dv' : (hObj && hObj.role) || (inc && inc.k === 'dv' ? 'dv' : 'nurse');
  const who = CIT_CAST[role] || CIT_CAST.nurse,
    acc = { school: '#6ee7b7', suicide: '#7dd3fc', dv: '#d8b4fe' }[role] || '#5eead4';

  let title = (hObj && hObj.nm) || (role === 'dv' ? '家暴防治警消協同（113）' : '衛生局公衛護理師（CIT）');
  let badge;
  let desc;
  if (P) {
    if (P.dvMode && !hObj) {
      badge = P.perpCuffed
        ? '<span style="color:#4ade80;font-weight:600">✓ 警方已隔離上銬施暴方</span>'
        : P.polArrived
          ? '<span style="color:#c4b5fd;font-weight:600">👮 警方戒護牽制施暴方中</span>'
          : pol === POL_ST.going
            ? '<span style="color:#fbbf24;font-weight:600">🚓 警方趕赴隔離中（' +
              Math.ceil((inc && inc.polT) || 0) +
              's）</span>'
            : '<span style="color:#f87171;font-weight:600">⚠ 施暴方未隔離・請儘速轉報 110</span>';
      desc = P.reported113
        ? '已完成 113 家暴責任通報，優先確保被害人安全評估與送醫。'
        : '警方到場隔離施暴方後，由救護組完成身體評估並同步辦理 113 責任通報。';
    } else if (P.health) {
      badge = P.health.coAssess
        ? '<span style="color:#4ade80;font-weight:600">✚ 已入室會同救護組聯合評估中</span>'
        : P.health.coDone
          ? '<span style="color:#5eead4;font-weight:600">✓ 已完成會同評估與醫療轉銜</span>'
          : '<span style="color:#7dd3fc;font-weight:600">✚ 現場門外待命（啟動評估時同步入室）</span>';
      desc = '協助核對病史、就醫與用藥紀錄，共同判定是否符合強制就醫要件或社區轉銜。';
    } else {
      badge =
        pol === POL_ST.going
          ? '<span style="color:#fbbf24;font-weight:600">🚓 隨警方同步趕赴中（' +
            Math.ceil((inc && inc.polT) || 0) +
            's）</span>'
          : '<span style="color:#f87171;font-weight:600">⚠ 尚未通報 110（警方與衛生局未出動）</span>';
      desc = '轉報 110 後警方與衛生局協同人員將同步到場，提供安全戒護與聯合醫療判定。';
    }
  } else {
    badge =
      pol >= POL_ST.here
        ? '<span style="color:#4ade80;font-weight:600">✓ 警方與協同單位已到場支援</span>'
        : pol === POL_ST.going
          ? '<span style="color:#fbbf24;font-weight:600">🚓 警方與衛生局趕赴中（' +
            Math.ceil((inc && inc.polT) || 0) +
            's）</span>'
          : '<span style="color:#fbbf24;font-weight:600">⚠ 建議轉報 110 啟動警消衛聯合處置</span>';
    desc =
      role === 'dv'
        ? '家暴現場須先由警力隔離施暴方，再由救護評估傷勢並執行 113 責任通報。'
        : '精神急症／危機處置採 CIT 警消衛聯防，先言語降階再由公衛端會同評估。';
  }
  const svg = sceneSVG(
    'cit' + who.tag,
    () =>
      pkArt('cit_' + role, {
        ...who,
        wear: 'vest',
        w: { c: who.c, trim: 'rgba(255,255,255,.35)' },
        front: (/** @type {any} */ K) => pkTag(33, 75, who.tag, '#0f1a28', acc) + pkCrossBoard(who.c)(K),
      }),
    'CIT 協同人員',
    who.c,
    opt.compact,
  );
  return _portraitWrap(svg, esc(title), acc, badge, desc, who.c, 'rgba(15,23,32,.78)');
}

// A5. 破門救援／異味破門：警方會同見證卡
function portraitForcedWitnessHTML(inc, B, opt) {
  opt = opt || {};
  const pol = inc ? inc.pol | 0 : 0;
  const witOK = !!(B && B.witOK);
  const noWit = !!(B && B.noWit);
  const isOdor = !!(inc && inc.k === 'odor') || !!(B && B.sc && B.sc.k === 'odor');
  let badge;
  if (witOK && !noWit) badge = '<span style="color:#4ade80;font-weight:600">✓ 警方已到場會同見證・可破門進入</span>';
  else if (noWit) badge = '<span style="color:#fbbf24;font-weight:600">⚠ 緊急避難／逾時先行破門（事後補警紀錄）</span>';
  else if (pol >= POL_ST.here)
    badge = '<span style="color:#4ade80;font-weight:600">✓ 警方已到場會同・可進行破壞開門</span>';
  else if (pol === POL_ST.going)
    badge =
      '<span style="color:#fbbf24;font-weight:600">🚓 門外待命・警方趕赴會同中（' +
      Math.ceil((inc && inc.polT) || 0) +
      's）</span>';
  else badge = '<span style="color:#f87171;font-weight:600">🔒 住宅反鎖・依規定須轉報 110 會同破門</span>';
  const ok = pol >= POL_ST.here || (witOK && !noWit),
    lock = ok ? '#4ade80' : '#fbbf24',
    svg = sceneSVG(
      'wit' + lock,
      () => pkArt('wit' + lock.slice(1), witnessSpec(lock)),
      '破門會同員警',
      ok ? 'rgba(74,222,128,.55)' : 'rgba(251,191,36,.55)',
      opt.compact,
    );
  return _portraitWrap(
    svg,
    isOdor ? '疑似異味反鎖・警方會同破門' : '住宅破門救援・警方會同見證',
    '#fde68a',
    badge,
    '非立即燃燒之住宅反鎖破門須會同警方見證；唯屋內受困者生命危急時可依緊急避難先行進入。',
    ok ? 'rgba(74,222,128,.4)' : 'rgba(251,191,36,.42)',
    'rgba(18,24,36,.78)',
  );
}
