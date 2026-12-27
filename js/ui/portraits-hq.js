// 局本部人物與事件頭像立繪（主任秘書：慈祥的中高年男子、民力運用科科長、督察室調查官、火預科安檢／火調官、市議員、媒體記者、義消幹部、業者代表、訓練中心總教官、警察局聯絡官）
// 以輕量內嵌 SVG 繪製，供民力運用科、督察室、火災預防科之建議卡與裁示彈窗使用
'use strict';

const HQ_PORTRAIT_META = {
  civ_chief: { n: '民力運用科科長', col: '#7dd3fc', brd: 'rgba(56,189,248,.55)', bg: 'rgba(15,32,48,.75)' },
  inspector: { n: '督察室職安調查官', col: '#fca5a5', brd: 'rgba(248,113,113,.55)', bg: 'rgba(34,18,22,.75)' },
  prev_insp: { n: '火災預防科安檢／火調官', col: '#fdba74', brd: 'rgba(251,146,60,.55)', bg: 'rgba(34,24,16,.75)' },
  councilor: { n: '市議員服務處', col: '#d8b4fe', brd: 'rgba(192,132,252,.55)', bg: 'rgba(28,18,38,.75)' },
  reporter: { n: '新聞媒體記者', col: '#fde047', brd: 'rgba(250,204,21,.55)', bg: 'rgba(34,28,14,.75)' },
  vol_cadre: { n: '義消總隊幹部', col: '#fb923c', brd: 'rgba(249,115,22,.55)', bg: 'rgba(36,22,16,.75)' },
  owner: { n: '列管場所業者／企業代表', col: '#93c5fd', brd: 'rgba(147,197,253,.5)', bg: 'rgba(18,26,38,.75)' },
  sec_chief: { n: '主任秘書', col: '#a7f3d0', brd: 'rgba(52,211,153,.5)', bg: 'rgba(14,32,28,.75)' },
  tc_instr: { n: '訓練中心總教官', col: '#fca5a5', brd: 'rgba(239,68,68,.5)', bg: 'rgba(36,16,16,.78)' },
  city_sec: { n: '市長室幕僚', col: '#fcd34d', brd: 'rgba(217,164,65,.55)', bg: 'rgba(36,28,14,.78)' },
  depot_chief: { n: '教育訓練中心保養股股長', col: '#fdba74', brd: 'rgba(251,146,60,.55)', bg: 'rgba(32,24,16,.78)' },
  vol_sec: { n: '義消總隊總幹事', col: '#86efac', brd: 'rgba(74,222,128,.5)', bg: 'rgba(16,32,24,.78)' },
  vol_chief: { n: '義消總隊總隊長', col: '#fb923c', brd: 'rgba(249,115,22,.55)', bg: 'rgba(36,20,14,.78)' },
  pol_liaison: { n: '警察局聯絡官', col: '#93c5fd', brd: 'rgba(59,130,246,.55)', bg: 'rgba(14,24,44,.78)' },
  cga_liaison: { n: '海巡署聯絡官', col: '#7dd3e8', brd: 'rgba(80,180,210,.55)', bg: 'rgba(10,30,42,.78)' },
};

function portraitHqAvatarSVG(role, sz) {
  const s = sz || 58;
  const m = HQ_PORTRAIT_META[role] || HQ_PORTRAIT_META.prev_insp;
  let body;
  if (HQ_PORTRAIT_CREW[role]) body = HQ_PORTRAIT_CREW[role];
  else if (role === 'civ_chief') {
    body =
      '<defs><linearGradient id="hqG_civ" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#1e3a5f"/><stop offset="100%" stop-color="#0f1d30"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_civ)"/>' +
      '<circle cx="48" cy="40" r="32" fill="rgba(56,189,248,0.1)"/>' +
      // 深藍消防常服＋金色領章＋白襯衫領帶
      '<path d="M16 96 L22 62 Q27 54 38 52 L58 52 Q69 54 74 62 L80 96 Z" fill="#1e3a8a" stroke="#3b82f6" stroke-width="0.8"/>' +
      '<polygon points="41,52 48,68 55,52" fill="#f8fafc"/>' +
      '<polygon points="46,56 50,56 49,69 47,69" fill="#1d4ed8"/>' +
      '<rect x="26" y="54" width="11" height="4" rx="1" fill="#facc15"/>' +
      '<rect x="59" y="54" width="11" height="4" rx="1" fill="#facc15"/>' +
      // 企劃夾板（右側）
      '<rect x="66" y="64" width="18" height="22" rx="2" fill="#e2e8f0" stroke="#64748b" stroke-width="1"/>' +
      '<rect x="71" y="62" width="8" height="3.5" rx="1" fill="#475569"/>' +
      '<path d="M70 71 H80 M70 76 H78 M70 81 H80" stroke="#3b82f6" stroke-width="1.4"/>' +
      // 頭像＋眼鏡
      '<rect x="43" y="45" width="10" height="8" rx="3" fill="#e6bfa3"/>' +
      '<ellipse cx="48" cy="36" rx="12" ry="13" fill="#f0cbb0"/>' +
      '<path d="M35 34 Q36 18 48 18 Q60 18 61 34 Q55 25 48 25 Q40 25 35 34 Z" fill="#1e293b"/>' +
      '<rect x="38.5" y="34" width="8" height="5" rx="1.5" fill="none" stroke="#334155" stroke-width="1.2"/>' +
      '<rect x="49.5" y="34" width="8" height="5" rx="1.5" fill="none" stroke="#334155" stroke-width="1.2"/>' +
      '<line x1="46.5" y1="36.5" x2="49.5" y2="36.5" stroke="#334155" stroke-width="1.1"/>' +
      '<circle cx="42.5" cy="36.5" r="1.2" fill="#111827"/><circle cx="53.5" cy="36.5" r="1.2" fill="#111827"/>' +
      '<path d="M44.5 43 Q48 45 51.5 43" stroke="#7c4a36" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
  } else if (role === 'inspector') {
    body =
      '<defs><linearGradient id="hqG_insp" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#331d24"/><stop offset="100%" stop-color="#170f14"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_insp)"/>' +
      // 督察深藍黑背心＋白襯衫
      '<path d="M16 96 L22 62 Q27 54 38 52 L58 52 Q69 54 74 62 L80 96 Z" fill="#e2e8f0"/>' +
      '<path d="M25 53 L40 53 L48 67 L56 53 L71 53 L74 96 L22 96 Z" fill="#1e293b" stroke="#64748b" stroke-width="0.9"/>' +
      '<rect x="36" y="67" width="24" height="8" rx="1.5" fill="#991b1b"/>' +
      '<text x="48" y="73" text-anchor="middle" fill="#fecaca" font-size="5.3" font-weight="700">督察室</text>' +
      // 調查放大鏡與卷宗（右側）
      '<circle cx="75" cy="67" r="7.5" fill="#0f172a" stroke="#f87171" stroke-width="2"/>' +
      '<line x1="80" y1="73" x2="86" y2="80" stroke="#cbd5e1" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M72 65 Q75 62 78 65" stroke="#fca5a5" stroke-width="1.1" fill="none"/>' +
      // 頭像（沉著嚴謹）
      '<rect x="43" y="45" width="10" height="8" rx="3" fill="#e2baa0"/>' +
      '<ellipse cx="48" cy="36" rx="12" ry="13" fill="#ecc5aa"/>' +
      '<path d="M35 35 Q36 18 48 18 Q60 18 61 35 L58 28 Q48 24 38 28 Z" fill="#334155"/>' +
      '<path d="M39 33 L45 34.2 M57 33 L51 34.2" stroke="#1e293b" stroke-width="1.3" stroke-linecap="round"/>' +
      '<circle cx="42.5" cy="37" r="1.3" fill="#111827"/><circle cx="53.5" cy="37" r="1.3" fill="#111827"/>' +
      '<line x1="44.5" y1="43.5" x2="51.5" y2="43.5" stroke="#7c4a36" stroke-width="1.2" stroke-linecap="round"/>';
  } else if (role === 'councilor') {
    body =
      '<defs><linearGradient id="hqG_pol" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#2c1e3d"/><stop offset="100%" stop-color="#140e1f"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_pol)"/>' +
      // 炭灰西裝＋酒紅領帶＋金色議員胸章
      '<path d="M14 96 L21 61 Q27 53 38 52 L58 52 Q69 53 75 61 L82 96 Z" fill="#334155" stroke="#475569" stroke-width="0.9"/>' +
      '<polygon points="39,52 48,73 57,52" fill="#f8fafc"/>' +
      '<polygon points="45.5,55 50.5,55 51,73 48,77 45,73" fill="#b91c1c"/>' +
      '<circle cx="62" cy="63" r="3" fill="#facc15" stroke="#854d0e" stroke-width="0.8"/>' +
      // 陳情公文夾
      '<rect x="66" y="69" width="20" height="16" rx="2" fill="#581c87" stroke="#c084fc" stroke-width="0.9"/>' +
      '<line x1="70" y1="75" x2="82" y2="75" stroke="#e9d5ff" stroke-width="1.3"/>' +
      '<line x1="70" y1="79" x2="79" y2="79" stroke="#e9d5ff" stroke-width="1.1"/>' +
      // 頭像（俐落油頭）
      '<rect x="43" y="45" width="10" height="8" rx="3" fill="#e5bda2"/>' +
      '<ellipse cx="48" cy="36" rx="12.5" ry="13" fill="#efc8ad"/>' +
      '<path d="M35 35 Q34 16 50 17 Q62 18 61 35 Q56 24 46 24 Q39 24 35 35 Z" fill="#18181b"/>' +
      '<path d="M39 22 Q48 19 56 22" stroke="#64748b" stroke-width="1" fill="none"/>' +
      '<circle cx="43" cy="36.5" r="1.35" fill="#111827"/><circle cx="53" cy="36.5" r="1.35" fill="#111827"/>' +
      '<path d="M44 43 Q48 45.2 52 42.5" stroke="#7c4a36" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
  } else if (role === 'reporter') {
    body =
      '<defs><linearGradient id="hqG_med" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#352d17"/><stop offset="100%" stop-color="#17140b"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_med)"/>' +
      '<circle cx="76" cy="24" r="14" fill="rgba(250,204,21,0.14)"/>' +
      // 卡其採訪背心＋PRESS 證
      '<path d="M16 96 L22 62 Q27 54 38 52 L58 52 Q69 54 74 62 L80 96 Z" fill="#1e293b"/>' +
      '<path d="M27 53 L41 53 L48 65 L55 53 L69 53 L72 96 L24 96 Z" fill="#a16207"/>' +
      '<rect x="37" y="66" width="22" height="8" rx="1.5" fill="#fef08a"/>' +
      '<text x="48" y="72" text-anchor="middle" fill="#111827" font-size="5" font-weight="700" font-family="monospace">PRESS</text>' +
      // 手持新聞麥克風（右側）
      '<line x1="74" y1="78" x2="77" y2="56" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round"/>' +
      '<rect x="72" y="56" width="9" height="8" rx="1.5" fill="#dc2626"/>' +
      '<circle cx="77" cy="51" r="5" fill="#1f2937" stroke="#e2e8f0" stroke-width="0.9"/>' +
      // 頭像（鮑伯短髮）
      '<rect x="43" y="45" width="10" height="8" rx="3" fill="#e8c2a6"/>' +
      '<ellipse cx="48" cy="36" rx="11.8" ry="12.8" fill="#f3cfb5"/>' +
      '<path d="M34 45 Q33 18 48 18 Q63 18 62 45 Q60 27 48 26 Q36 27 34 45 Z" fill="#27272a"/>' +
      '<circle cx="43.5" cy="36.5" r="1.35" fill="#111827"/><circle cx="52.5" cy="36.5" r="1.35" fill="#111827"/>' +
      '<path d="M44.5 42.8 Q48 45 51.5 42.8" stroke="#8a5240" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
  } else if (role === 'vol_cadre') {
    body =
      '<defs><linearGradient id="hqG_vol" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#3a1e16"/><stop offset="100%" stop-color="#1a0e0b"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_vol)"/>' +
      // 義消深紅橘夾克＋反光條＋無線電
      '<path d="M16 96 L22 62 Q27 54 38 52 L58 52 Q69 54 74 62 L80 96 Z" fill="#9a3412" stroke="#ea580c" stroke-width="0.9"/>' +
      '<rect x="24" y="72" width="48" height="4.5" fill="#fde047" opacity="0.88"/>' +
      '<rect x="37" y="59" width="22" height="7.5" rx="1.5" fill="#1c1917"/>' +
      '<text x="48" y="64.8" text-anchor="middle" fill="#fdba74" font-size="5" font-weight="700">義消總隊</text>' +
      '<rect x="64" y="55" width="7" height="11" rx="1.5" fill="#0f172a" stroke="#94a3b8" stroke-width="0.8"/>' +
      '<line x1="67.5" y1="55" x2="67.5" y2="47" stroke="#cbd5e1" stroke-width="1.2"/>' +
      // 頭像＋義消工作帽
      '<rect x="43" y="45" width="10" height="8" rx="3" fill="#e2b798"/>' +
      '<ellipse cx="48" cy="37" rx="12" ry="12.5" fill="#ebc2a3"/>' +
      '<path d="M35 31 Q36 18 48 18 Q60 18 61 31 Z" fill="#7c2d12"/>' +
      '<path d="M32 31 Q48 28 65 32 L63 34 Q48 31 33 34 Z" fill="#c2410c"/>' +
      '<circle cx="48" cy="24.5" r="2.2" fill="#facc15"/>' +
      '<circle cx="43.5" cy="37.5" r="1.35" fill="#111827"/><circle cx="52.5" cy="37.5" r="1.35" fill="#111827"/>' +
      '<path d="M44 43.5 Q48 46.2 52 43.5" stroke="#7c4a36" stroke-width="1.25" fill="none" stroke-linecap="round"/>';
  } else if (role === 'owner') {
    body =
      '<defs><linearGradient id="hqG_own" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#1b2a3b"/><stop offset="100%" stop-color="#0e1620"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_own)"/>' +
      // 工安外套＋黃色工程安全帽
      '<path d="M16 96 L22 62 Q27 54 38 52 L58 52 Q69 54 74 62 L80 96 Z" fill="#334155" stroke="#64748b" stroke-width="0.9"/>' +
      '<polygon points="41,52 48,66 55,52" fill="#cbd5e1"/>' +
      '<rect x="65" y="64" width="19" height="20" rx="2" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.9"/>' +
      '<path d="M69 70 H80 M69 75 H79 M69 80 H76" stroke="#475569" stroke-width="1.3"/>' +
      '<rect x="43" y="45" width="10" height="8" rx="3" fill="#e5bda2"/>' +
      '<ellipse cx="48" cy="37" rx="12" ry="12.5" fill="#f0c9ad"/>' +
      '<path d="M34 32 Q35 16 48 16 Q61 16 62 32 Z" fill="#facc15" stroke="#a16207" stroke-width="1"/>' +
      '<path d="M31 32 Q48 29 65 32 L64 34.5 Q48 32 32 34.5 Z" fill="#eab308"/>' +
      '<circle cx="43.5" cy="37.5" r="1.35" fill="#111827"/><circle cx="52.5" cy="37.5" r="1.35" fill="#111827"/>' +
      '<path d="M44.5 43.5 Q48 45.2 51.5 43.5" stroke="#7c4a36" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
  } else if (role === 'sec_chief') {
    body =
      '<defs><linearGradient id="hqG_sec" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#123329"/><stop offset="100%" stop-color="#0a1914"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_sec)"/>' +
      '<circle cx="22" cy="22" r="13" fill="rgba(52,211,153,0.12)"/>' +
      // 深藍消防禮服外套（裡面加一件灰色毛背心）＋白襯衫＋藍領帶＋金色肩章與胸前識別證
      '<path d="M15 96 L21 61 Q27 53 38 52 L58 52 Q69 53 75 61 L81 96 Z" fill="#172554" stroke="#1e40af" stroke-width="0.9"/>' +
      '<polygon points="40,52 48,70 56,52" fill="#f8fafc"/>' +
      '<path d="M38 53 L48 72 L58 53 L60 62 L48 80 L36 62 Z" fill="#6b7280"/>' +
      '<polygon points="46,55 50,55 49.5,70 46.5,70" fill="#1d4ed8"/>' +
      '<rect x="24" y="55" width="12" height="3.5" rx="1" fill="#facc15"/>' +
      '<rect x="60" y="55" width="12" height="3.5" rx="1" fill="#facc15"/>' +
      '<rect x="27" y="66" width="13" height="8" rx="1.2" fill="#ecfdf5" stroke="#34d399" stroke-width="0.8"/>' +
      '<text x="33.5" y="71.8" text-anchor="middle" fill="#065f46" font-size="4.6" font-weight="700">主秘</text>' +
      // 抱著公文夾與便條（右側）
      '<rect x="62" y="63" width="20" height="24" rx="2" fill="#065f46" stroke="#6ee7b7" stroke-width="0.9"/>' +
      '<rect x="65" y="66" width="14" height="17" rx="1" fill="#f0fdf4"/>' +
      '<path d="M67 70 H77 M67 74 H76 M67 78 H74" stroke="#10b981" stroke-width="1.2"/>' +
      '<rect x="74" y="59" width="9" height="8" rx="1" fill="#fde68a" transform="rotate(12 78 63)"/>' +
      // 頭像：慈祥的中高年男子——花白側分短髮、灰白眉毛、老花半框眼鏡、笑紋與魚尾紋、微微雙下巴
      '<path d="M42 44 L42 53 Q48 56 54 53 L54 44 Z" fill="#dcb294"/>' +
      '<ellipse cx="35.6" cy="38" rx="2.2" ry="3.4" fill="#e8bd9f"/><ellipse cx="60.4" cy="38" rx="2.2" ry="3.4" fill="#e8bd9f"/>' +
      '<path d="M36 34 Q36 21 48 21 Q60 21 60 34 L60 41 Q59 50 48 52 Q37 50 36 41 Z" fill="#efc6a8"/>' +
      '<path d="M40 48.5 Q48 54 56 48.5" stroke="rgba(150,90,60,.22)" stroke-width="1.1" fill="none"/>' +
      // 花白頭髮：後退的髮際線、側分，鬢角較白
      '<path d="M35 36 Q33.5 19 47 17.5 Q61 17 61.5 34 Q60.5 27 57 24.5 Q52 22.5 46 23.5 Q41 22 38.5 26 Q36.5 30 35 36 Z" fill="#b8bcc2"/>' +
      '<path d="M41 23.5 Q47 19.5 55 22 Q51 21.8 46.5 23.8 Z" fill="#8d939b"/>' +
      '<path d="M35 36 Q34.6 31 36 28.5 L37 36.5 Z M61.5 34 Q61.4 30 60 27.5 L59.6 35.5 Z" fill="#dfe2e6"/>' +
      // 額頭淡淡的皺紋
      '<path d="M42 27.6 Q48 26.6 54 27.6 M43.5 29.8 Q48 29.1 52.5 29.8" stroke="rgba(150,90,60,.25)" stroke-width="0.7" fill="none"/>' +
      // 灰白濃眉（微微下垂，看起來和氣）
      '<path d="M39.2 32.6 Q42.6 30.9 45.8 32.4" stroke="#c9ccd1" stroke-width="1.7" fill="none" stroke-linecap="round"/>' +
      '<path d="M50.2 32.4 Q53.4 30.9 56.8 32.6" stroke="#c9ccd1" stroke-width="1.7" fill="none" stroke-linecap="round"/>' +
      // 笑瞇的眼睛＋魚尾紋
      '<path d="M40.4 36.8 Q42.6 35 44.8 36.8" stroke="#2a1f1a" stroke-width="1.25" fill="none" stroke-linecap="round"/>' +
      '<path d="M51.2 36.8 Q53.4 35 55.6 36.8" stroke="#2a1f1a" stroke-width="1.25" fill="none" stroke-linecap="round"/>' +
      '<path d="M38.2 35.4 L36.9 34.7 M38.3 37 L36.8 37.2 M57.8 35.4 L59.1 34.7 M57.7 37 L59.2 37.2" stroke="rgba(150,90,60,.4)" stroke-width="0.6"/>' +
      // 老花半框眼鏡（低低掛在鼻樑上）
      '<path d="M38.6 38.6 L45.6 38.6 Q45.4 42.4 42.1 42.4 Q38.8 42.4 38.6 38.6 Z M50.4 38.6 L57.4 38.6 Q57.2 42.4 53.9 42.4 Q50.6 42.4 50.4 38.6 Z" fill="rgba(186,230,253,.18)" stroke="#8b6b4a" stroke-width="0.9"/>' +
      '<path d="M38.6 38.6 L45.6 38.6 M50.4 38.6 L57.4 38.6" stroke="#5b4330" stroke-width="1.2"/>' +
      '<path d="M45.6 39 Q48 37.8 50.4 39" stroke="#8b6b4a" stroke-width="0.8" fill="none"/>' +
      // 鼻子、紅潤臉頰、法令紋、溫和的笑
      '<path d="M48 38.5 Q46.6 43 47.2 44 Q48 44.6 49.2 44" stroke="rgba(150,90,60,.45)" stroke-width="0.8" fill="none"/>' +
      '<ellipse cx="40.8" cy="44.4" rx="2.6" ry="1.5" fill="rgba(239,120,110,.22)"/><ellipse cx="55.2" cy="44.4" rx="2.6" ry="1.5" fill="rgba(239,120,110,.22)"/>' +
      '<path d="M43.2 43.6 Q42.2 46.6 44 48.6 M52.8 43.6 Q53.8 46.6 52 48.6" stroke="rgba(150,90,60,.32)" stroke-width="0.7" fill="none"/>' +
      '<path d="M44.6 46.4 Q48 49.4 51.4 46.4" stroke="#8a5240" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
      '<path d="M45.6 46.9 Q48 48.5 50.4 46.9 Z" fill="rgba(255,255,255,.55)"/>';
  } else if (role === 'tc_instr') {
    // 訓練中心總教官：曬黑的中年男子、平頭、深藍訓練 T 恤「教官」、紅色教官帽、頸掛哨子、腋下夾著舊頭盔
    body =
      '<defs><linearGradient id="hqG_tci" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#3b1d1d"/><stop offset="100%" stop-color="#160c0c"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_tci)"/>' +
      // 背景：訓練塔剪影
      '<rect x="72" y="8" width="16" height="50" fill="rgba(255,255,255,.06)"/>' +
      '<path d="M74 16 H86 M74 26 H86 M74 36 H86 M74 46 H86" stroke="rgba(255,255,255,.08)" stroke-width="1.2"/>' +
      // 結實的肩膀＋深藍 T 恤
      '<path d="M12 96 L18 64 Q24 54 38 52 L58 52 Q72 54 78 64 L84 96 Z" fill="#1e293b" stroke="#475569" stroke-width="0.9"/>' +
      '<path d="M40 52 Q48 58 56 52" stroke="#334155" stroke-width="2" fill="none"/>' +
      '<rect x="34" y="66" width="18" height="8" rx="1.5" fill="#b91c1c"/>' +
      '<text x="43" y="72" text-anchor="middle" fill="#fef2f2" font-size="5.4" font-weight="700">教官</text>' +
      // 哨子與掛繩
      '<path d="M41 52 Q44 62 52 64 Q57 61 56 52" stroke="#facc15" stroke-width="1.1" fill="none"/>' +
      '<rect x="50" y="62.5" width="6" height="3.6" rx="1.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>' +
      // 腋下的舊頭盔
      '<ellipse cx="74" cy="78" rx="11" ry="8.5" fill="#facc15" stroke="#a16207" stroke-width="1"/>' +
      '<path d="M63 80 Q74 86 85 80" stroke="#a16207" stroke-width="1.6" fill="none"/>' +
      '<rect x="70" y="72" width="8" height="3" rx="1" fill="#1e3a8a"/>' +
      // 頸、臉（曬黑）、平頭與教官帽
      '<rect x="42.5" y="44" width="11" height="9" rx="3" fill="#b9825d"/>' +
      '<ellipse cx="48" cy="35" rx="12.5" ry="13" fill="#c99067"/>' +
      '<path d="M34 30 Q35 15 48 14 Q61 15 62 30 Q61 23 48 22 Q35 23 34 30 Z" fill="#991b1b"/>' +
      '<path d="M33 29 Q48 33 63 29 L64 31 Q48 36 32 31 Z" fill="#7f1d1d"/>' +
      '<rect x="44" y="17" width="8" height="4" rx="1" fill="#facc15"/>' +
      // 濃眉、笑眼、八字鬍、爽朗的笑
      '<path d="M39.5 33 L45 32.3 M51 32.3 L56.5 33" stroke="#1c1917" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M40.5 36.5 Q42.5 35 44.5 36.5 M51.5 36.5 Q53.5 35 55.5 36.5" stroke="#1c1917" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
      '<path d="M42.5 41.6 Q48 39.6 53.5 41.6" stroke="#292524" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
      '<path d="M43.5 43.5 Q48 47.8 52.5 43.5 Z" fill="#7f1d1d"/>' +
      '<path d="M44.5 43.8 Q48 45.4 51.5 43.8 Z" fill="#f8fafc"/>' +
      '<path d="M37 40 Q38.5 42 40 41 M56 41 Q57.5 42 59 40" stroke="rgba(120,60,40,.45)" stroke-width="0.9" fill="none"/>';
  } else if (role === 'city_sec') {
    // 市長室幕僚：齊肩短髮、米色西裝外套、識別證掛繩，手上抱著行程平板
    body =
      '<defs><linearGradient id="hqG_cty" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#4a3a1c"/><stop offset="100%" stop-color="#1c160b"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_cty)"/>' +
      // 背景：市政大樓的窗
      '<path d="M6 10 H26 V34 H6 Z M70 10 H90 V34 H70 Z" fill="rgba(252,211,77,.10)"/>' +
      '<path d="M16 10 V34 M6 22 H26 M80 10 V34 M70 22 H90" stroke="rgba(252,211,77,.22)" stroke-width="1"/>' +
      '<path d="M33 46 Q31 20 48 19 Q65 20 63 46 Q62 52 57 53 H39 Q34 52 33 46 Z" fill="#2b2220"/>' +
      '<path d="M16 96 L22 63 Q27 55 39 53 L57 53 Q69 55 74 63 L80 96 Z" fill="#c9b48c" stroke="#8d7a55" stroke-width="0.9"/>' +
      '<path d="M40 53 L48 74 L56 53 Z" fill="#f8fafc"/>' +
      '<path d="M39 53 L33 66 L46 82 L48 74 Z M57 53 L63 66 L50 82 L48 74 Z" fill="#b59f74"/>' +
      '<path d="M41 54 L47 78 M55 54 L49 78" stroke="#b91c1c" stroke-width="1.3" fill="none"/>' +
      '<rect x="42.5" y="77" width="11" height="13" rx="1.4" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.7"/>' +
      '<rect x="45.5" y="79.5" width="5" height="5" fill="#fcd34d"/><path d="M44.5 87 H51.5" stroke="#64748b" stroke-width="1"/>' +
      '<g transform="rotate(8 74 78)"><rect x="63" y="66" width="21" height="25" rx="2" fill="#1f2937" stroke="#64748b" stroke-width="0.8"/>' +
      '<rect x="65" y="68" width="17" height="21" fill="#e0f2fe"/><path d="M67 72 H80 M67 76 H78 M67 80 H80 M67 84 H74" stroke="#0369a1" stroke-width="1.1"/></g>' +
      '<path d="M43 45 V53 Q48 58 53 53 V45 Z" fill="#e3b99c"/>' +
      '<path d="M37 33 Q37 26 48 26 Q59 26 59 33 V39 Q58 48 48 50 Q38 48 37 39 Z" fill="#f2ccb0"/>' +
      '<path d="M36 38 Q35 23 48 23 Q61 23 60 38 Q57 31 45 27.5 Q42 33 36 38 Z" fill="#2b2220"/>' +
      '<path d="M40.5 34.4 Q43 33 45.4 34.2 M50.6 34.2 Q53 33 55.5 34.4" stroke="#2b2220" stroke-width="1" fill="none"/>' +
      '<circle cx="43.2" cy="37.4" r="1.35" fill="#111827"/><circle cx="52.8" cy="37.4" r="1.35" fill="#111827"/>' +
      '<path d="M44.4 43.6 Q48 46.2 51.6 43.6" stroke="#a3483c" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
  } else if (role === 'pol_liaison') {
    // 警察局聯絡官：藏青色警察制服與便帽、胸前警徽與臂章、肩上無線電、手上一疊轉報單
    body =
      '<defs><linearGradient id="hqG_plo" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#1c2f57"/><stop offset="100%" stop-color="#0b1326"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_plo)"/>' +
      // 背景：勤指中心的螢幕牆
      '<rect x="4" y="8" width="24" height="15" rx="1.5" fill="rgba(147,197,253,.12)"/><rect x="68" y="8" width="24" height="15" rx="1.5" fill="rgba(147,197,253,.12)"/>' +
      '<path d="M7 18 L13 13 L18 17 L25 11 M71 12 H88 M71 16 H84 M71 20 H86" stroke="rgba(147,197,253,.28)" stroke-width="1" fill="none"/>' +
      // 制服上衣、立領、釦線與口袋
      '<path d="M15 96 L21 62 Q26 54 38 52 L58 52 Q70 54 75 62 L81 96 Z" fill="#1b2a4a" stroke="#3b5488" stroke-width="0.9"/>' +
      '<path d="M39 51 L48 60 L57 51 L59 56 L48 66 L37 56 Z" fill="#22365f"/>' +
      '<path d="M48 64 V96" stroke="#0f1a30" stroke-width="1.1"/>' +
      '<rect x="29" y="67" width="13" height="10" rx="1" fill="#16233f" stroke="#33487a" stroke-width="0.7"/>' +
      '<path d="M29 70 H42" stroke="#33487a" stroke-width="0.7"/>' +
      // 胸前警徽與名牌
      '<path d="M56 65 L61 67 Q61 74 56 76.5 Q51 74 51 67 Z" fill="#e8c65a" stroke="#8a6a1c" stroke-width="0.7"/>' +
      '<circle cx="56" cy="70.4" r="2" fill="#1e3a6e"/>' +
      '<rect x="29.5" y="63.6" width="12" height="2.6" rx="0.5" fill="#dbe4f0"/>' +
      // 肩章、臂章、肩上無線電
      '<path d="M24 57 L35 54 L36 57 L25 60 Z M61 54 L72 57 L71 60 L60 57 Z" fill="#0f1a30" stroke="#c9a94a" stroke-width="0.6"/>' +
      '<path d="M19.5 70 L25.5 69 L25 76 L21 78 Z" fill="#1d4ed8" stroke="#e8c65a" stroke-width="0.6"/>' +
      '<rect x="62" y="59" width="6" height="8.5" rx="1.2" fill="#0a0f1a" stroke="#64748b" stroke-width="0.6"/><path d="M66.6 59 V52" stroke="#475569" stroke-width="1.1"/>' +
      // 轉報單
      '<rect x="63" y="73" width="20" height="17" rx="1.5" fill="#f1f5f9" transform="rotate(-7 73 81)"/>' +
      '<path d="M66 78.6 L79 77 M66.5 82 L78 80.6 M67 85.4 L75 84.4" stroke="#3b82f6" stroke-width="1.2"/>' +
      // 頭部
      '<path d="M43 45 L43 53 Q48 57 53 53 L53 45 Z" fill="#dcb094"/>' +
      '<ellipse cx="36.2" cy="38" rx="2.1" ry="3.2" fill="#e6bb9e"/><ellipse cx="59.8" cy="38" rx="2.1" ry="3.2" fill="#e6bb9e"/>' +
      '<path d="M36.6 32 H59.4 L59.4 40 Q58 48.6 48 50.6 Q38 48.6 36.6 40 Z" fill="#efc7aa"/>' +
      '<path d="M36.2 30 H38.6 L38.2 37 L36.4 36 Z M59.8 30 H57.4 L57.8 37 L59.6 36 Z" fill="#1c1c22"/>' +
      // 藏青便帽與帽徽
      '<path d="M34.6 29.5 Q34 15.5 48 15 Q62 15.5 61.4 29.5 Q48 26 34.6 29.5 Z" fill="#1b2a4a" stroke="#3b5488" stroke-width="0.8"/>' +
      '<path d="M33.4 29.6 Q48 25.4 62.6 29.6 Q57 33 48 32.6 Q39 33 33.4 29.6 Z" fill="#101a31"/>' +
      '<circle cx="48" cy="22" r="3" fill="#e8c65a"/><circle cx="48" cy="22" r="1.3" fill="#1e3a6e"/>' +
      // 眉眼、鼻、微笑
      '<path d="M40.2 34.6 L45.2 34.2 M50.8 34.2 L55.8 34.6" stroke="#1c1c22" stroke-width="1.3" stroke-linecap="round"/>' +
      '<circle cx="43" cy="37.8" r="1.25" fill="#111827"/><circle cx="53" cy="37.8" r="1.25" fill="#111827"/>' +
      '<circle cx="43.4" cy="37.4" r="0.4" fill="#fff"/><circle cx="53.4" cy="37.4" r="0.4" fill="#fff"/>' +
      '<path d="M48 38.6 Q46.9 42 48.4 42.4" stroke="rgba(150,90,60,.45)" stroke-width="0.8" fill="none"/>' +
      '<path d="M44.4 45 Q48 47.2 51.6 45" stroke="#8a5240" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
  } else if (role === 'cga_liaison') body = cgaPortraitArt();
  else {
    // prev_insp: 火災預防科安檢員／火調官
    body =
      '<defs><linearGradient id="hqG_prev" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#332318"/><stop offset="100%" stop-color="#17110c"/></linearGradient></defs>' +
      '<rect width="96" height="96" fill="url(#hqG_prev)"/>' +
      // 消防工作服＋橘色反光肩條＋安檢平板
      '<path d="M16 96 L22 62 Q27 54 38 52 L58 52 Q69 54 74 62 L80 96 Z" fill="#1e293b" stroke="#475569" stroke-width="0.9"/>' +
      '<rect x="26" y="54" width="6" height="36" fill="#f97316" opacity="0.9"/>' +
      '<rect x="64" y="54" width="6" height="36" fill="#f97316" opacity="0.9"/>' +
      '<rect x="37" y="64" width="22" height="8" rx="1.5" fill="#0f172a"/>' +
      '<text x="48" y="70" text-anchor="middle" fill="#fdba74" font-size="5" font-weight="700">火預安檢</text>' +
      '<rect x="67" y="62" width="18" height="22" rx="2.5" fill="#0f172a" stroke="#fb923c" stroke-width="1"/>' +
      '<path d="M71 71 L74 74 L81 67" stroke="#4ade80" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
      '<rect x="43" y="45" width="10" height="8" rx="3" fill="#e6bfa3"/>' +
      '<ellipse cx="48" cy="37" rx="12" ry="12.5" fill="#f0cbb0"/>' +
      '<path d="M35 31 Q36 17 48 17 Q60 17 61 31 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.9"/>' +
      '<rect x="36" y="25.5" width="24" height="3.2" rx="1" fill="#ef4444"/>' +
      '<circle cx="43.5" cy="37.5" r="1.35" fill="#111827"/><circle cx="52.5" cy="37.5" r="1.35" fill="#111827"/>' +
      '<path d="M44.5 43.5 Q48 45.5 51.5 43.5" stroke="#7c4a36" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
  }
  return (
    '<svg viewBox="0 0 96 96" width="' +
    s +
    '" height="' +
    s +
    '" style="flex:0 0 auto;border-radius:6px;border:1px solid ' +
    m.brd +
    '" aria-label="' +
    m.n +
    '頭像">' +
    body +
    '</svg>'
  );
}

function portraitHqBannerHTML(role, headlineHtml, subHtml, opt) {
  opt = opt || {};
  const m = HQ_PORTRAIT_META[role] || HQ_PORTRAIT_META.prev_insp;
  const sz = opt.sz || 56;
  return (
    '<div style="display:flex;gap:8px;align-items:center;padding:5px 7px;margin:4px 0 6px;border-radius:6px;background:' +
    m.bg +
    ';border:1px solid ' +
    m.brd +
    '">' +
    portraitHqAvatarSVG(role, sz) +
    '<div style="min-width:0;flex:1;line-height:1.45">' +
    '<div style="font-size:11px;font-weight:700;color:' +
    m.col +
    '">' +
    esc(opt.roleLabel || m.n) +
    '</div>' +
    '<div style="font-size:12px;color:#f1f5f9;margin:1px 0">' +
    headlineHtml +
    '</div>' +
    (subHtml ? '<div class="sub" style="font-size:10.5px">' + subHtml + '</div>' : '') +
    '</div></div>'
  );
}

function portraitHazDlgRole(t) {
  if (t === 'lobby') return 'councilor';
  if (t === 'pub' || t === 'tip') return 'reporter';
  if (t === 'grace' || t === 'gift' || t === 'appeal') return 'owner';
  return 'prev_insp';
}

function portraitFiEvtRole(k) {
  if (k === 'tv_show') return 'reporter';
  if (k === 'alarm_donate' || k === 'hospital_drill' || k === 'bess_neighbor') return 'owner';
  return 'prev_insp';
}

function portraitCivCrisisRole(type) {
  if (type === 'pol_lobby') return 'councilor';
  if (type === 'leak_photo' || type === 'leak_media' || type === 'hero_offduty') return 'reporter';
  if (type === 'daytime_employer' || type === 'corp_vehicle') return 'owner';
  return 'vol_cadre';
}
