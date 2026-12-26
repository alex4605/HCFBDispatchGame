// 局本部立繪接續檔：保養股股長、義消總隊總幹事、義消總隊總隊長（由 portraits-hq.js 的 portraitHqAvatarSVG 取用）
// 三位都是虛構人物，畫風、尺寸與 portraits-hq.js 相同
'use strict';

/** 底色與漸層 */
const crewBg = (id, a, b) =>
  '<defs><linearGradient id="' +
  id +
  '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' +
  a +
  '"/><stop offset="100%" stop-color="' +
  b +
  '"/></linearGradient></defs><rect width="96" height="96" fill="url(#' +
  id +
  ')"/>';

/** 頸、耳、臉 */
const crewFace = (skin, shade) =>
  '<path d="M43 45 L43 53 Q48 57 53 53 L53 45 Z" fill="' +
  shade +
  '"/><ellipse cx="36.2" cy="38" rx="2.1" ry="3.2" fill="' +
  skin +
  '"/><ellipse cx="59.8" cy="38" rx="2.1" ry="3.2" fill="' +
  skin +
  '"/><path d="M36.6 30 Q37 22 48 22 Q59 22 59.4 30 L59.4 40 Q58 48.6 48 50.6 Q38 48.6 36.6 40 Z" fill="' +
  skin +
  '"/>';

/** 眼、鼻 */
const CREW_EYES =
  '<circle cx="43" cy="37.4" r="1.25" fill="#111827"/><circle cx="53" cy="37.4" r="1.25" fill="#111827"/>' +
  '<circle cx="43.4" cy="37" r="0.4" fill="#fff"/><circle cx="53.4" cy="37" r="0.4" fill="#fff"/>' +
  '<path d="M48 38.4 Q46.9 41.8 48.4 42.2" stroke="rgba(150,90,60,.5)" stroke-width="0.8" fill="none"/>';

/** @type {Record<string, string>} */
const HQ_PORTRAIT_CREW = {
  // 保養股股長：深藍連身工作服、橘色反光條、工作帽，手上拿扳手，背景是舉升機上的消防車
  depot_chief:
    crewBg('hqG_dep', '#3a2c1e', '#15100b') +
    '<path d="M3 58 H24 M72 58 H93" stroke="#64748b" stroke-width="2.4"/><path d="M8 58 V96 M88 58 V96" stroke="#475569" stroke-width="2.6"/>' +
    '<rect x="2" y="40" width="26" height="14" rx="2" fill="#a3281f"/><rect x="4" y="42.5" width="8" height="5" rx="0.8" fill="#9cc4dd"/><path d="M2 50 H28" stroke="#f1f5f9" stroke-width="1.2"/>' +
    '<circle cx="9" cy="55" r="3.2" fill="#0f172a" stroke="#94a3b8" stroke-width="0.8"/><circle cx="21" cy="55" r="3.2" fill="#0f172a" stroke="#94a3b8" stroke-width="0.8"/>' +
    '<path d="M66 12 H92 M69 12 V20 M75 12 V23 M81 12 V18 M87 12 V22" stroke="rgba(226,232,240,.35)" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M15 96 L21 62 Q26 54 38 52 L58 52 Q70 54 75 62 L81 96 Z" fill="#26364f" stroke="#4b638a" stroke-width="0.9"/>' +
    '<path d="M39 51 L48 60 L57 51 L59 56 L48 66 L37 56 Z" fill="#32466a"/><path d="M48 62 V96" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="1.6 1"/>' +
    '<path d="M18.6 78 H40 M56 78 H77.6" stroke="#f97316" stroke-width="4"/><path d="M18.6 78 H40 M56 78 H77.6" stroke="#fef3c7" stroke-width="1.3"/>' +
    '<rect x="28" y="64" width="14" height="6" rx="1" fill="#0f172a"/><text x="35" y="68.6" text-anchor="middle" fill="#fdba74" font-size="4.6" font-weight="700">保養股</text>' +
    '<path d="M58 64 H67 V72 H58 Z" fill="#1d2b42" stroke="#4b638a" stroke-width="0.7"/><path d="M60.5 66 V60.5 M63 66 V59.6" stroke="#facc15" stroke-width="1.3" stroke-linecap="round"/>' +
    '<g transform="rotate(24 78 74)"><rect x="75.6" y="66" width="4.6" height="24" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="0.7"/>' +
    '<path d="M71.8 58.5 L74.4 56.8 L76 61.6 H79.8 L81.4 56.8 L84 58.5 Q85.4 65.4 80.4 68 H75.4 Q70.4 65.4 71.8 58.5 Z" fill="#cbd5e1" stroke="#64748b" stroke-width="0.7"/></g>' +
    '<path d="M71 79 Q77 75.6 83 79.6 L81.6 86 Q76 88 70.6 85 Z" fill="#dba887" stroke="#9a6647" stroke-width="0.6"/>' +
    crewFace('#deb08e', '#c4936f') +
    '<path d="M36.4 29 H39 L38.4 37 L36.6 36.4 Z M59.6 29 H57 L57.6 37 L59.4 36.4 Z" fill="#59606b"/>' +
    '<path d="M35 28.6 Q34.6 15.6 48 15.2 Q61.4 15.6 61 28.6 Q48 25.4 35 28.6 Z" fill="#26364f" stroke="#4b638a" stroke-width="0.8"/>' +
    '<path d="M33.6 29 Q48 24.4 62.4 29 Q56 32.4 48 32 Q40 32.4 33.6 29 Z" fill="#1a2538"/><path d="M36 24.6 Q48 21.6 60 24.6" stroke="#f97316" stroke-width="1.6" fill="none"/>' +
    '<path d="M40 34.2 L45.4 33.6 M50.6 33.6 L56 34.2" stroke="#4b5563" stroke-width="1.6" stroke-linecap="round"/>' +
    CREW_EYES +
    '<path d="M55.4 41.4 L58 42.6" stroke="rgba(40,40,40,.5)" stroke-width="1.8" stroke-linecap="round"/>' +
    '<path d="M44 45 Q48 47.4 52 45" stroke="#7a4632" stroke-width="1.2" fill="none" stroke-linecap="round"/>',
  // 義消總隊總幹事：短髮、眼鏡、義消橘邊背心，抱著點名冊，背景是課表白板
  vol_sec:
    crewBg('hqG_vsec', '#1d3a2c', '#0c1712') +
    '<rect x="4" y="7" width="30" height="24" rx="1.5" fill="#e8efe9" opacity="0.85"/><path d="M4 13 H34 M14 7 V31 M24 7 V31 M4 19 H34 M4 25 H34" stroke="#7b9a88" stroke-width="0.7"/>' +
    '<rect x="15" y="14" width="8" height="4" fill="#f97316"/><rect x="25" y="20" width="8" height="4" fill="#2d6fa3"/><rect x="5" y="26" width="8" height="4" fill="#4e7c36"/>' +
    '<path d="M71 9 H89 V27 Q80 33 71 27 Z" fill="none" stroke="rgba(134,239,172,.35)" stroke-width="1.4"/>' +
    '<path d="M16 96 L22 62 Q27 54 38 52 L58 52 Q69 54 74 62 L80 96 Z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.8"/>' +
    '<path d="M40 51 L48 59 L56 51 L58 55 L48 64 L38 55 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6"/>' +
    '<path d="M26 56 L38 53 L47 68 V96 H22 Z M70 56 L58 53 L49 68 V96 H74 Z" fill="#1f5a3d" stroke="#f97316" stroke-width="1.3"/>' +
    '<rect x="52.5" y="69" width="15" height="6.4" rx="1" fill="#0f2a1d"/><text x="60" y="73.8" text-anchor="middle" fill="#bbf7d0" font-size="4.6" font-weight="700">總幹事</text>' +
    '<g transform="rotate(-8 33 80)"><rect x="21" y="67" width="23" height="26" rx="1.6" fill="#9a6b3a" stroke="#6b4722" stroke-width="0.8"/><rect x="23" y="70" width="19" height="21" fill="#f8fafc"/><rect x="28.5" y="65.4" width="8" height="4" rx="1" fill="#94a3b8"/>' +
    '<path d="M25 75 L26.4 76.6 L28.6 73.6 M25 80 L26.4 81.6 L28.6 78.6 M25 85 L26.4 86.6 L28.6 83.6" stroke="#16a34a" stroke-width="1.1" fill="none"/><path d="M31 75.4 H40 M31 80.4 H40 M31 85.4 H37" stroke="#64748b" stroke-width="1"/></g>' +
    '<path d="M37 84 Q42 80 47 83.4 L46 89.6 Q41 91.6 36.6 89 Z" fill="#edc3a5" stroke="#a9765a" stroke-width="0.6"/>' +
    '<path d="M34 41 Q31.4 18 48 17 Q64.6 18 62 41 Q61 45 58.6 46 L58 30 H38 L37.4 46 Q35 45 34 41 Z" fill="#33251d"/>' +
    crewFace('#f0c9ad', '#dbae90') +
    '<path d="M35.6 33 Q35.4 19 48 18.6 Q60.6 19 60.4 33 Q57 27.4 51.6 25 Q46 30 35.6 33 Z" fill="#33251d"/><path d="M41 22.4 Q47 19.8 54 21.6" stroke="#5a4334" stroke-width="1" fill="none"/>' +
    '<path d="M40.6 33.2 L45 32.8 M51 32.8 L55.4 33.2" stroke="#33251d" stroke-width="1.1" stroke-linecap="round"/>' +
    CREW_EYES +
    '<rect x="38.6" y="34.2" width="8.4" height="6.2" rx="2.6" fill="rgba(219,234,254,.14)" stroke="#7c2d12" stroke-width="1"/><rect x="49" y="34.2" width="8.4" height="6.2" rx="2.6" fill="rgba(219,234,254,.14)" stroke="#7c2d12" stroke-width="1"/><path d="M47 36.6 H49" stroke="#7c2d12" stroke-width="1"/>' +
    '<path d="M43.8 44.6 Q48 47.8 52.2 44.6" stroke="#a3483c" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
  // 義消總隊總隊長：灰白短髮、義消深藍制服與肩章、紅色臂章，背景是總隊旗
  vol_chief:
    crewBg('hqG_vchf', '#47241a', '#190d0a') +
    '<path d="M10 4 V60" stroke="#c9a94a" stroke-width="1.8"/><circle cx="10" cy="4.4" r="2.2" fill="#e8c65a"/>' +
    '<path d="M11 8 Q20 4.6 31 8 V30 Q20 26.6 11 30 Z" fill="#b4261c" stroke="#e8c65a" stroke-width="0.9"/><text x="21" y="21" text-anchor="middle" fill="#fde68a" font-size="8.4" font-weight="700">義消</text>' +
    '<rect x="69" y="8" width="21" height="15" rx="1" fill="#6b4722" stroke="#c9a94a" stroke-width="1"/><path d="M73 13 H86 M75 17.4 H84" stroke="#fde68a" stroke-width="1.1"/>' +
    '<path d="M13 96 L19.5 62 Q25 53.6 38 52 L58 52 Q71 53.6 76.5 62 L83 96 Z" fill="#1c2b4d" stroke="#435a8c" stroke-width="0.9"/>' +
    '<path d="M39 51 L48 64 L57 51 Z" fill="#f8fafc"/><path d="M46.2 56 H49.8 L51 70 L48 74 L45 70 Z" fill="#9f1d1d"/>' +
    '<path d="M38.6 51 L48 74 L40 80 L31 56 Z M57.4 51 L48 74 L56 80 L65 56 Z" fill="#24365f" stroke="#435a8c" stroke-width="0.7"/><path d="M48 74 V96" stroke="#101a31" stroke-width="1.1"/>' +
    '<circle cx="51.6" cy="82" r="1.3" fill="#e8c65a"/><circle cx="51.6" cy="89" r="1.3" fill="#e8c65a"/>' +
    '<path d="M21.6 57.6 L34 53.6 L35.2 57.2 L23 61.4 Z M62 53.6 L74.4 57.6 L73 61.4 L60.8 57.2 Z" fill="#101a31" stroke="#e8c65a" stroke-width="0.8"/>' +
    '<circle cx="26" cy="58.6" r="0.9" fill="#e8c65a"/><circle cx="29.4" cy="57.4" r="0.9" fill="#e8c65a"/><circle cx="70" cy="58.6" r="0.9" fill="#e8c65a"/><circle cx="66.6" cy="57.4" r="0.9" fill="#e8c65a"/>' +
    '<path d="M16.6 72 L25 70.6 L25.4 79 L20.6 82 L15.4 80 Z" fill="#b4261c" stroke="#e8c65a" stroke-width="0.8"/>' +
    '<rect x="59.6" y="68" width="4" height="3.4" fill="#dc2626"/><rect x="63.6" y="68" width="4" height="3.4" fill="#facc15"/><rect x="67.6" y="68" width="4" height="3.4" fill="#2563eb"/><rect x="59.6" y="72.4" width="12" height="3.8" rx="0.5" fill="#dbe4f0"/>' +
    crewFace('#e2b593', '#c89a78') +
    '<path d="M35.8 35 Q34.4 18.4 48 17.4 Q61.6 18.4 60.2 35 L58.4 34 Q58.4 27 54.4 24.6 Q47 27 40.4 25.4 Q37.8 28 37.6 34 Z" fill="#b8bec8"/><path d="M40 21.6 Q47 18.6 55 21" stroke="#e5e9ef" stroke-width="1.1" fill="none"/>' +
    '<path d="M39.8 33.4 Q42.6 31.8 45.6 33.2 M50.4 33.2 Q53.4 31.8 56.2 33.4" stroke="#8a919c" stroke-width="1.8" stroke-linecap="round" fill="none"/>' +
    CREW_EYES +
    '<path d="M39 39.8 L40.6 40.4 M57 39.8 L55.4 40.4 M41.6 42.6 Q41 44.6 42 46.4 M54.4 42.6 Q55 44.6 54 46.4" stroke="rgba(130,80,55,.5)" stroke-width="0.8" fill="none"/>' +
    '<path d="M43.6 44.8 Q48 48 52.4 44.8" stroke="#7a4632" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
};
