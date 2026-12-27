// 到場單位的立繪：T-CERT、防爆小組、毒化災應變隊、急救先鋒、CIT 協同、破門會同員警、快打警力與特勤、國軍
// 和局本部人物用同一套畫法（portrait-kit.js）；卡片上的文字與狀態在 portraits.js、portraits-special.js
// 心電圖、急產、明顯死亡、傷病示意等是現場狀況圖，不是人物，畫在各自的檔案
'use strict';

/** 迷彩布：digi 數位（步兵）、wood 林地（後備）、night 深綠（陸戰隊特勤） @type {Record<string, string>} */
const PK_CAMO = {
  digi:
    '<pattern id="pkCamoD" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#5d6d45"/>' +
    '<path d="M0 0 H4 V2 H0 Z M4 6 H6 V8 H4 Z" fill="#38452a"/><path d="M4 2 H6 V4 H4 Z M2 4 H4 V6 H2 Z" fill="#83744d"/><path d="M6 4 H8 V6 H6 Z" fill="#28311f"/><path d="M0 6 H2 V8 H0 Z" fill="#465535"/></pattern>',
  wood:
    '<pattern id="pkCamoW" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#64744a"/>' +
    '<path d="M0 3 Q5 0 9 4 Q6 8 1 7 Z" fill="#4b3c2a"/><path d="M8 9 Q13 7 16 11 Q12 15 7 13 Z" fill="#35462a"/><path d="M11 1 Q15 2 14 5 Q11 5 10 3 Z" fill="#94845a"/></pattern>',
  night:
    '<pattern id="pkCamoN" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#39503f"/>' +
    '<path d="M0 0 H3 V3 H0 Z M5 5 H8 V7 H5 Z" fill="#22332a"/><path d="M4 2 H7 V4 H4 Z" fill="#5a6d50"/></pattern>',
};

/** 反光背心，套在便服外面 @param {string} c @param {string} band */
const pkHiVis = (c, band) =>
  pkTwo(
    pkP('M37.6 58.4 L26 62.4 Q22.6 78 23 96 H47.4 V78 Z', c, 'stroke="rgba(60,24,0,.45)" stroke-width="0.8"') +
      pkP('M30.4 60.9 L35 59.3 L36.4 96 H31 Z', band) +
      pkP('M23.2 84 H47.4 V88.6 H23 Z', band),
  ) + pkP('M48.6 78 L58.4 58.4 L70 62.4 Q73.4 78 73 96 H48.6 Z', 'url(#pkSh)');

/** 防彈背心：胸前識別、彈匣袋與肩帶 @param {string} c @param {string} pouch @param {string} tag @param {string} col */
const pkPlate = (c, pouch, tag, col) =>
  pkTwo(pkP('M31 60.4 L37.4 58.4 L39.6 68 H32 Z', pouch)) +
  pkP('M29.6 67 Q48 71.6 66.4 67 L68 96 H28 Z', c, 'stroke="rgba(4,8,16,.6)" stroke-width="0.9"') +
  pkP('M48 69 Q58 69 66.4 67 L68 96 H48 Z', 'url(#pkSh)') +
  '<rect x="33" y="71.4" width="30" height="8" rx="1" fill="#0b111c" stroke="rgba(255,255,255,.2)" stroke-width="0.6"/><text x="48" y="77.4" text-anchor="middle" fill="' +
  col +
  '" font-size="' +
  (tag.length > 6 ? 5 : 5.8) +
  '" font-weight="700">' +
  tag +
  '</text>' +
  [31.6, 42.6, 53.6]
    .map(
      (x) =>
        '<rect x="' +
        x +
        '" y="83.4" width="9.4" height="12.6" rx="1.2" fill="' +
        pouch +
        '" stroke="rgba(4,8,16,.5)" stroke-width="0.6"/><path d="M' +
        (x + 1) +
        ' 87.4 H' +
        (x + 8.4) +
        '" stroke="rgba(255,255,255,.16)" stroke-width="0.8"/>',
    )
    .join('');

/** 頭套：只露出眼睛 @param {string} c */
const pkBalaclava = (c) =>
  pkP(
    'M33.4 30 H62.6 L62.4 44 Q61 53 56.8 56 V62 Q48 67 39.2 62 V56 Q35 53 33.6 44 Z M36.4 34.4 V43 Q48 45.6 59.6 43 V34.4 Q48 32.6 36.4 34.4 Z',
    c,
    'fill-rule="evenodd"',
  ) + pkL('M43 49.4 Q48 51.4 53 49.4 M44.4 53 Q48 54.4 51.6 53', 'rgba(255,255,255,.12)', 0.9);

/** 護目鏡 @param {number} y 上緣 @param {string} lens @param {string} rim */
const pkGoggle = (y, lens, rim) =>
  '<rect x="36" y="' +
  y +
  '" width="24" height="8.4" rx="3.4" fill="' +
  lens +
  '" stroke="' +
  rim +
  '" stroke-width="1.5"/>' +
  pkL('M40 ' + (y + 2.4) + ' Q45 ' + (y + 1.2) + ' 50 ' + (y + 2), 'rgba(255,255,255,.6)', 1);

/** 戰術頭盔：護耳、側軌與夜視鏡座 @param {string} a @param {string} b @param {number} nvg 夜視鏡鏡筒數（掀起） @param {string} glow */
const pkBallistic = (a, b, nvg, glow) =>
  pkP('M32 36 Q30.8 11.4 48 10.8 Q65.2 11.4 64 36 L60.4 35 Q59.6 30.4 56 29.6 H40 Q36.4 30.4 35.6 35 Z', a) +
  pkP('M48 10.8 Q65.2 11.4 64 36 L60.4 35 Q59.6 30.4 56 29.6 H53 Q57 18 48 10.8 Z', 'rgba(0,0,0,.24)') +
  pkTwo(
    '<rect x="31.4" y="25" width="5.4" height="3" rx="1" fill="' +
      b +
      '"/><rect x="31" y="34.4" width="5" height="11" rx="2.4" fill="' +
      b +
      '"/>',
  ) +
  pkL('M37 20 Q41 14.6 47 14.2', 'rgba(255,255,255,.22)', 1.1) +
  '<rect x="44.6" y="21" width="6.8" height="6" rx="1" fill="' +
  b +
  '"/>' +
  Array.from({ length: nvg }, (_, i) => {
    const x = 48 + (i - (nvg - 1) / 2) * 6;
    return (
      '<rect x="' +
      (x - 2.5) +
      '" y="12.4" width="5" height="9.4" rx="1.8" fill="#10151e" stroke="#5b6880" stroke-width="0.7"/><circle cx="' +
      x +
      '" cy="14.6" r="1.4" fill="' +
      glow +
      '"/>'
    );
  }).join('');

/** 防彈盾牌與扶著的手套 @param {string} c @param {string} col @param {string} tag */
const pkShield = (c, col, tag) =>
  '<path d="M65 44 Q79 40.6 93 44 V96 H65 Z" fill="' +
  c +
  '" stroke="' +
  col +
  '" stroke-width="1.1"/><path d="M79 41.8 Q87 42 93 44 V96 H79 Z" fill="rgba(0,0,0,.22)"/><rect x="69.6" y="49" width="18.8" height="8.6" rx="1.6" fill="#9cc4dc" fill-opacity=".55" stroke="rgba(255,255,255,.4)" stroke-width="0.7"/>' +
  pkL('M72 55 L77 50.6', 'rgba(255,255,255,.7)', 1) +
  '<text x="79" y="69" text-anchor="middle" fill="' +
  col +
  '" font-size="' +
  (tag.length > 5 ? 5 : 6.6) +
  '" font-weight="700">' +
  tag +
  '</text>' +
  pkP('M61.6 78 Q66 74.4 71 76.4 Q73 80 70.4 84 Q65 86 61.6 83 Z', '#1b2230', 'stroke="#3a465c" stroke-width="0.8"');

/** 藍紅警示燈光 */
const PK_POLICE_LIGHT =
  '<circle cx="14" cy="15" r="13" fill="#e2483d" opacity=".55"/><circle cx="82" cy="15" r="13" fill="#3f86f0" opacity=".6"/>' +
  pkL('M4 40 H22 M74 40 H92', '#6f8fc4', 1.4);
/** 山形與林線 @param {string} a @param {string} b */
const pkHills = (a, b) =>
  pkP('M0 52 L16 28 L30 44 L44 24 L60 44 L78 22 L96 46 V96 H0 Z', a) +
  pkP('M0 60 L22 44 L48 58 L74 42 L96 58 V96 H0 Z', b);
/** 十字夾板 @param {string} c */
const pkCrossBoard = (c) => (/** @type {[string, string, string]} */ K) =>
  pkBoard(
    74,
    80,
    8,
    '#5a677a',
    c,
    '<path d="M0 -6.4 V5.6 M-6 -0.4 H6" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/>',
  ) + pkHand(64, 90, K);

/**
 * T-CERT 是社區居民：多數人戴安全帽、帶一兩樣東西，偶爾有人只在便服外套反光背心
 * @type {any[]}
 */
const TCERT_CAST = [
  // 安全帽、哨子、手電筒
  {
    skin: 'tan',
    face: 'square',
    hc: '#2b2321',
    brow: 'thick',
    mouth: 'warm',
    age: 1,
    hat: 'hard',
    hatC: ['#f6f8fb', '#d7dee7', '#f08a2c'],
    wear: 'plain',
    w: { c: '#4a6a8c', c2: '#38536f' },
    front: (/** @type {any} */ K) =>
      pkL('M40 60 Q43 74 48 76 Q53 74 56 60', '#f0cc62', 1.2) +
      '<rect x="45" y="75" width="7.6" height="4.4" rx="2" fill="#e9eef4" stroke="#6b7a8e" stroke-width="0.7"/>' +
      '<path d="M68 62 L88 50 L93 62 L72 71 Z" fill="rgba(255,240,170,.3)"/><rect x="62" y="68" width="13" height="6.4" rx="2" transform="rotate(-26 68 71)" fill="#2a3342" stroke="#8a97aa" stroke-width="0.8"/>' +
      pkHand(63, 77, K),
  },
  // 安全帽、工作手套、急救包
  {
    fem: 1,
    skin: 'light',
    face: 'round',
    hc: '#3a2a26',
    brow: 'soft',
    mouth: 'smile',
    hat: 'hard',
    hatC: ['#f4c933', '#d9a41c', '#fff6d6'],
    wear: 'plain',
    w: { c: '#7a5a86', c2: '#61466c' },
    front: () =>
      '<rect x="58" y="72" width="27" height="20" rx="3.4" fill="#c8372f" stroke="#7d1d18" stroke-width="0.9"/><path d="M71.5 76.4 V87.6 M66 82 H77" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
      pkP(
        'M54 78 Q58 73.6 63 75.4 Q65.4 80 62 84.4 Q56.6 85.4 54 82 Z',
        '#e9e2cf',
        'stroke="#b3a98c" stroke-width="0.8"',
      ) +
      pkL('M34 60.6 L62 74', '#8d2620', 2),
  },
  // 安全帽、無線電
  {
    skin: 'mid',
    face: 'oval',
    hc: '#6a6664',
    brow: 'kind',
    mouth: 'smile',
    age: 2,
    eye: 'smile',
    hat: 'hard',
    hatC: ['#f6f8fb', '#d7dee7', '#3f7fd0'],
    wear: 'plain',
    w: { c: '#6b7450', c2: '#545c3e' },
    front: (/** @type {any} */ K) =>
      '<rect x="68" y="66" width="9.4" height="18" rx="2" fill="#12161f" stroke="#8a97aa" stroke-width="0.9"/>' +
      pkL('M75 66 V56', '#8a97aa', 1.6) +
      pkHand(72, 85, K),
  },
  // 沒有安全帽，便服外面套反光背心
  {
    fem: 1,
    skin: 'mid',
    face: 'oval',
    hair: 'bob',
    hc: '#2d211e',
    brow: 'flat',
    mouth: 'warm',
    glass: '#4b586d',
    wear: 'plain',
    w: { c: '#d9dee6', c2: '#b9c2ce' },
    over: pkHiVis('#e8762a', '#fff3b0'),
    front: (/** @type {any} */ K) =>
      pkP('M66 72 L84 63 V84 L66 78 Z', '#e9eef4', 'stroke="#7587a0" stroke-width="0.9"') +
      '<rect x="60" y="71.4" width="7" height="7.4" rx="1.6" fill="#d43c3c"/>' +
      pkHand(66, 84, K),
  },
];
const TCERT_BACK =
  '<path d="M4 50 V26 L16 17 L28 26 V50 Z M68 50 V20 H92 V50 Z" fill="#a9754a"/><path d="M9 30 H15 V37 H9 Z M18 30 H24 V37 H18 Z M72 25 H78 V32 H72 Z M82 25 H88 V32 H82 Z M72 37 H78 V44 H72 Z M82 37 H88 V44 H82 Z" fill="#f3d39a"/>';

/** 補上背景與胸前的小名牌 @param {number} i */
const tcertSpec = (i) => ({
  bg: ['#8a5426', '#20120a'],
  back: TCERT_BACK,
  ...TCERT_CAST[i],
  front: (/** @type {any} */ K) => pkTag(31, 76, '防災士', '#7a3410', '#fff1da') + TCERT_CAST[i].front(K),
});

/** 這一隊 T-CERT 出面的是哪一位：同一個里固定；約四分之一是只穿反光背心的一般居民 @param {any} inc */
function tcertCastIdx(inc) {
  const s = String((inc && inc.tcertN) || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h ^ (h >>> 15)) >>> 0) % TCERT_CAST.length;
}

/** CIT 協同人員 @type {Record<string, any>} */
const CIT_CAST = {
  nurse: {
    fem: 1,
    skin: 'light',
    face: 'oval',
    hair: 'bun',
    brow: 'soft',
    mouth: 'smile',
    c: '#0f8f84',
    tag: '衛生局',
    bg: ['#14606a', '#07202a'],
    back:
      '<path d="M70 12 H78 V20 H86 V28 H78 V36 H70 V28 H62 V20 H70 Z" fill="#5eead4"/>' +
      pkL('M5 28 H11 L14 20 L19 36 L22 28 H28', '#5eead4', 1.8),
  },
  school: {
    fem: 1,
    skin: 'fair',
    face: 'round',
    hair: 'bob',
    hc: '#3a2a26',
    brow: 'kind',
    mouth: 'warm',
    c: '#129a6c',
    tag: '校護',
    bg: ['#23694c', '#0a2018'],
    back: '<path d="M64 46 V24 L79 14 L94 24 V46 Z" fill="#8ad8b0"/><path d="M79 14 V6 H88 L85 9 L88 12 H79 M68 28 H74 V34 H68 Z M84 28 H90 V34 H84 Z M76 36 H82 V46 H76 Z" fill="#1c4a36"/>',
  },
  suicide: {
    skin: 'light',
    face: 'slim',
    hair: 'side',
    brow: 'kind',
    mouth: 'smile',
    glass: '#26324a',
    glassR: 3,
    c: '#1c7fb8',
    tag: '關懷',
    bg: ['#1f5a86', '#0a1a2c'],
    back:
      '<path d="M78 40 L64 26 Q60 17 68 14 Q75 13 78 20 Q81 13 88 14 Q96 17 92 26 Z" fill="#7dd3fc"/>' +
      pkL('M6 16 H24 Q27 16 27 19 V28 Q27 31 24 31 H16 L10 37 V31 H6 Z', '#7dd3fc', 1.6),
  },
  dv: {
    fem: 1,
    skin: 'mid',
    face: 'slim',
    hair: 'pony',
    brow: 'flat',
    mouth: 'smile',
    c: '#6f48b8',
    tag: '113',
    bg: ['#553a86', '#180f2a'],
    back: '<path d="M62 44 V25 L78 12 L94 25 V44 Z" fill="#c9b2f2"/><path d="M78 38 L71 31 Q69 26 73 24.6 Q77 24 78 28 Q79 24 83 24.6 Q87 26 85 31 Z" fill="#553a86"/>',
  },
};

/** 快打警力與特勤 @type {Record<string, any>} */
const RTF_CAST = {
  patrol: {
    skin: 'light',
    face: 'square',
    brow: 'flat',
    mouth: 'firm',
    hat: 'cap',
    hatC: ['#26407a', '#16264c', '#f0cc62'],
    wear: 'police',
    bg: ['#2a4a8a', '#0b142a'],
    back: PK_POLICE_LIGHT,
    front: (/** @type {any} */ K) =>
      pkPlate('#141d33', '#222e4a', 'POLICE', '#e8f0fb') +
      '<rect x="73" y="66" width="8.6" height="17" rx="2" fill="#12161f" stroke="#8a97aa" stroke-width="0.9"/>' +
      pkL('M79 66 V56', '#8a97aa', 1.6) +
      pkHand(76, 85, K),
  },
  swat: {
    skin: 'mid',
    face: 'square',
    brow: 'stern',
    mouth: 'flat',
    hat: 'cap',
    hatC: ['none', 'none', 'none'],
    wear: 'duty',
    w: { c: '#27406e', c2: '#35528a' },
    bg: ['#2c5596', '#0a1428'],
    back: PK_POLICE_LIGHT,
    over: pkBalaclava('#171c28'),
    front:
      pkBallistic('#23396a', '#141f3c', 0, '') +
      pkGoggle(18, '#1c2a42', '#0e1626') +
      pkPlate('#172444', '#24365f', '霹靂小組', '#dbe8fb') +
      pkShield('#1b2a4c', '#93c5fd', 'SWAT'),
  },
  npasog: {
    skin: 'light',
    face: 'slim',
    brow: 'stern',
    mouth: 'flat',
    hat: 'cap',
    hatC: ['none', 'none', 'none'],
    wear: 'duty',
    w: { c: '#33343f', c2: '#454754', patch: '#4c3a86' },
    bg: ['#4a3f7c', '#100d1e'],
    back:
      '<path d="M62 50 V22 H94 V50 Z" fill="#9a8fd0"/><path d="M66 27 H72 V34 H66 Z M75 27 H81 V34 H75 Z M84 27 H90 V34 H84 Z M66 38 H72 V45 H66 Z M75 38 H81 V50 H75 Z M84 38 H90 V45 H84 Z" fill="#2a2348"/>' +
      pkL('M8 6 V50 M14 6 V50', '#9a8fd0', 1.4),
    over: pkBalaclava('#111218') + pkGoggle(35.4, 'rgba(160,150,220,.32)', '#0b0c12'),
    front:
      pkBallistic('#2a2b35', '#15161d', 2, '#a78bfa') +
      pkPlate('#1b1c25', '#2c2e3a', '維安特勤', '#ded6fb') +
      pkShield('#20212c', '#c4b5fd', 'NPASOG'),
  },
  marine: {
    skin: 'tan',
    face: 'square',
    brow: 'stern',
    mouth: 'flat',
    hat: 'cap',
    hatC: ['none', 'none', 'none'],
    defs: PK_CAMO.night,
    wear: 'duty',
    w: { c: 'url(#pkCamoN)', c2: '#4a614c', patch: '#2f4a38' },
    bg: ['#2f6048', '#0a1a13'],
    back:
      pkP('M0 34 Q8 30 16 34 T32 34 T48 34 T64 34 T80 34 T96 34 V96 H0 Z', '#3f7f8a') +
      pkP('M66 32 H92 L88 40 H70 Z M76 32 V22 H84 V32 Z', '#a8c8b4'),
    over: pkBalaclava('#1a231c'),
    front:
      pkBallistic('url(#pkCamoN)', '#1c2a21', 4, '#6ee7a8') +
      pkPlate('#24352a', '#354a3a', '海陸特勤', '#d3f2dc') +
      pkShield('#26382c', '#86efac', 'MARINES'),
  },
};

/** 步兵頭盔：迷彩盔布與下頦帶 */
const PK_KEVLAR =
  pkP(
    'M31.4 34 Q30.6 11.8 48 11.2 Q65.4 11.8 64.6 34 Q48 29.4 31.4 34 Z',
    'url(#pkCamoD)',
    'stroke="#28311f" stroke-width="0.9"',
  ) +
  pkP('M48 11.2 Q65.4 11.8 64.6 34 Q58 31.8 52 31.4 Q57 19 48 11.2 Z', 'rgba(0,0,0,.24)') +
  pkL('M32.4 28.4 Q48 23.6 63.6 28.4', '#28311f', 1.7) +
  pkTwo(pkL('M35 33.4 Q36 47 41.6 53.6', '#2f3a22', 1.3));
/** 圓鍬 */
const PK_SHOVEL =
  pkL('M79 62 L74 96', '#9a7448', 2.8) +
  pkP('M74 46 Q80 43.4 86 47 L84.4 60 Q79.4 65 74.4 58.6 Z', '#8591a2', 'stroke="#465266" stroke-width="0.9"') +
  pkL('M80 48 L79 58', 'rgba(255,255,255,.3)', 1);
/** 救災臂章與名條 @param {string} t @param {string} bg @param {string} col */
const pkMilTags = (t, bg, col) => pkTag(31, 74, t, bg, col) + pkTag(60, 72, '陸軍', '#e6ebdc', '#2a331f');
const MIL_BASE = {
  skin: 'tan',
  face: 'square',
  brow: 'thick',
  mouth: 'firm',
  hat: 'cap',
  hatC: ['none', 'none', 'none'],
  wear: 'duty',
};
const MIL_W = { c: 'url(#pkCamoD)', c2: '#5a6a44', tee: '#28311f', patch: '#3c4a2b' };
/** 國軍 @type {Record<string, any>} */
const MIL_CAST = {
  infantry: {
    ...MIL_BASE,
    defs: PK_CAMO.digi,
    w: MIL_W,
    bg: ['#56703a', '#131c0d'],
    back: pkHills('#7f9a5c', '#5c7842'),
    front: (/** @type {any} */ K) =>
      PK_KEVLAR + pkMilTags('救災', '#f2c94c', '#2a2208') + PK_SHOVEL + pkHand(76, 82, K),
  },
  reserve: {
    ...MIL_BASE,
    skin: 'mid',
    face: 'round',
    brow: 'kind',
    mouth: 'warm',
    age: 1,
    defs: PK_CAMO.wood,
    w: { c: 'url(#pkCamoW)', c2: '#66744a', tee: '#33402a', patch: '#8f2a22' },
    hat: 'cap',
    hatC: ['url(#pkCamoW)', '#3f4d2c', '#d9b24c'],
    bg: ['#74683a', '#1c180b'],
    back: pkHills('#a2935c', '#7a6d40'),
    front: (/** @type {any} */ K) => pkMilTags('後備', '#a52a22', '#fff0e8') + PK_SHOVEL + pkHand(76, 82, K),
  },
  // 警戒哨：反光背心，步槍斜背
  guard: {
    ...MIL_BASE,
    defs: PK_CAMO.digi,
    w: MIL_W,
    bg: ['#75702a', '#1a190a'],
    back: pkHills('#a7a052', '#7b7638'),
    over: pkHiVis('#e6c22e', '#f7f8ee'),
    front:
      pkL('M29 61.4 L66 96', '#20252e', 2.4) +
      '<g transform="rotate(-38 74 74)"><rect x="56" y="71" width="38" height="5" rx="1.4" fill="#181d26" stroke="#4a5668" stroke-width="0.7"/><rect x="66" y="75" width="6" height="11" rx="1.2" fill="#181d26"/><path d="M48 70 H57 V78 L48 81 Z" fill="#222936"/></g>' +
      PK_KEVLAR +
      pkTag(35, 77, '警戒', '#2a2f1a', '#f6e58a'),
  },
  // C 級防護：兜帽、全面式面具與濾毒罐
  mask: {
    ...MIL_BASE,
    defs: PK_CAMO.digi,
    w: MIL_W,
    bg: ['#5c7a34', '#121d0a'],
    back: '<circle cx="14" cy="24" r="15" fill="#b9d86a"/><circle cx="82" cy="32" r="18" fill="#a4c758"/><circle cx="76" cy="12" r="9" fill="#cfe48c"/>',
    over:
      pkP('M31 62 Q27.6 20 48 18 Q68.4 20 65 62 Q48 71 31 62 Z', '#6b774e', 'stroke="#2c3520" stroke-width="0.9"') +
      pkP('M48 18 Q68.4 20 65 62 Q58 66 50 66.6 Q62 44 48 18 Z', 'rgba(0,0,0,.2)') +
      pkP(
        'M35.4 38 Q36 28.4 48 28 Q60 28.4 60.6 38 Q60.4 52 54 57.4 H42 Q35.6 52 35.4 38 Z',
        '#20261f',
        'stroke="#0d100c" stroke-width="0.9"',
      ) +
      pkTwo(
        '<ellipse cx="42.2" cy="39.4" rx="4.8" ry="4.4" fill="#9fd2e2" stroke="#0d100c" stroke-width="1.2"/>' +
          pkL('M39.6 38.4 Q41 36.4 43 36.6', '#f1fbff', 1) +
          '<ellipse cx="37" cy="53" rx="5" ry="5.6" transform="rotate(28 37 53)" fill="#39423a" stroke="#0d100c" stroke-width="0.9"/><ellipse cx="36.4" cy="53.6" rx="2.6" ry="3" transform="rotate(28 37 53)" fill="#566152"/>',
      ) +
      '<circle cx="48" cy="52" r="4" fill="#39423a" stroke="#0d100c" stroke-width="0.9"/><path d="M46 50.6 H50 M46 52.2 H50 M46 53.8 H50" stroke="#0d100c" stroke-width="0.7"/>',
    front: (/** @type {any} */ K) =>
      PK_KEVLAR +
      pkMilTags('救災', '#f2c94c', '#2a2208') +
      PK_SHOVEL +
      pkP(
        'M70.6 80 Q75 76.4 81 78.6 Q83 83 80 87 Q74 88.6 70.6 85 Z',
        '#20261f',
        'stroke="' + K[2] + '" stroke-width="0.4"',
      ),
  },
};

/** 急救先鋒：便服市民，手上提著 AED */
const PIONEER_CAST = {
  skin: 'light',
  face: 'oval',
  hair: 'young',
  brow: 'soft',
  mouth: 'warm',
  wear: 'plain',
  w: { c: '#128579', c2: '#e2ecee' },
  bg: ['#1b7a74', '#07231f'],
  back: pkL('M4 30 H12 L16 20 L22 40 L26 30 H32 M66 30 H72 L76 20 L82 40 L86 30 H93', '#8ff0dc', 1.8),
};
/** 提著的 AED */
const pkAed = (/** @type {any} */ K) =>
  '<path d="M67 71 V66 Q74 63.4 81 66 V71" fill="none" stroke="#8a5a12" stroke-width="2.2"/><rect x="59" y="70" width="30" height="23" rx="3.6" fill="#f4c933" stroke="#96690f" stroke-width="1"/><path d="M74 70 H85.4 Q89 70 89 73.6 V89.4 Q89 93 85.4 93 H74 Z" fill="rgba(0,0,0,.12)"/>' +
  pkP('M74 90 L65.6 81.6 Q63.4 75.6 68.6 74.4 Q73 74 74 78 Q75 74 79.4 74.4 Q84.6 75.6 82.4 81.6 Z', '#c9302a') +
  pkP('M75 77 L70.6 83 H74 L72.8 88 L77.6 81.4 H74.4 Z', '#fff3c0') +
  pkHand(74, 67, K);

/**
 * 連身重裝：先畫臉，再用留了視窗的兜帽或頭盔蓋上去，玻璃後面看得到人
 * @param {string} id @param {any} o 人物與背景 @param {string} suit 蓋在臉上的裝備
 */
const pkSuitArt = (id, o, suit) => pkGround(id, o) + pkHead(o) + suit;

/** 防爆小組：厚重防爆衣，後面是排爆機器人 @param {string} led 狀態燈顏色 */
const eodArt = (led) =>
  pkSuitArt(
    'eod' + led.slice(1),
    {
      skin: 'mid',
      face: 'square',
      brow: 'flat',
      mouth: 'firm',
      hat: 'cap',
      bg: ['#5c6648', '#141810'],
      back:
        '<rect x="70" y="40" width="22" height="9" rx="2" fill="#a8b29a"/><rect x="68" y="48" width="26" height="6" rx="3" fill="#3a4238" stroke="#a8b29a" stroke-width="1"/>' +
        pkL('M80 40 L77 26 L88 17', '#a8b29a', 2.6) +
        pkP('M4 50 L14 30 L24 50 Z', '#e8b23a') +
        pkL('M14 37 V44 M14 47 V47.4', '#3a3214', 1.8),
    },
    // 軀幹、肩甲、胸甲
    pkP('M5 96 L9 74 Q12 62 27 58 H69 Q84 62 87 74 L91 96 Z', '#5d6b52') +
      pkP('M5 96 L9 74 Q12 62 27 58 H69 Q84 62 87 74 L91 96 Z', 'url(#pkSh)') +
      pkTwo(pkP('M8 78 Q11 63 26 60 L30 74 Q20 78 17 90 L6 90 Z', '#6d7c61', 'stroke="#363f30" stroke-width="0.9"')) +
      pkP('M28 72 H68 L70 96 H26 Z', '#53604a', 'stroke="#363f30" stroke-width="0.9"') +
      pkL('M28 82 H40 M56 82 H68', '#363f30', 1) +
      '<rect x="36" y="76" width="24" height="9" rx="1.2" fill="#10150f"/><text x="48" y="82.8" text-anchor="middle" fill="#f7dc72" font-size="6.6" font-weight="700">EOD</text>' +
      // 頭盔留視窗
      pkP(
        'M27 58 Q22.6 9 48 8 Q73.4 9 69 58 Q48 66 27 58 Z M34.4 31 V46 Q34.6 50 38.6 50.6 H57.4 Q61.4 50 61.6 46 V31 Q61.4 28 58 27.8 H38 Q34.6 28 34.4 31 Z',
        '#66755b',
        'fill-rule="evenodd" stroke="#363f30" stroke-width="1"',
      ) +
      pkP(
        'M48 8 Q73.4 9 69 58 Q62 60.6 56 61.6 L58 50.6 Q61.4 50 61.6 46 V31 Q61.4 28 58 27.8 H54 Q58 16 48 8 Z',
        'rgba(0,0,0,.2)',
      ) +
      '<rect x="34.4" y="27.8" width="27.2" height="22.8" rx="3.4" fill="rgba(150,205,225,.1)" stroke="#2b3326" stroke-width="1.8"/>' +
      pkL('M38 40 L45 31 M41.4 42 L46 36', 'rgba(255,255,255,.6)', 1.3) +
      pkL('M33 18 Q38 12.6 46 12', 'rgba(255,255,255,.28)', 1.3) +
      // 護頸
      pkP('M22 62 Q48 49 74 62 L70.6 74 Q48 66 25.4 74 Z', '#6d7c61', 'stroke="#363f30" stroke-width="1"') +
      '<rect x="62.6" y="19" width="6.4" height="5" rx="1.4" fill="#20271c"/><circle cx="65.8" cy="21.5" r="1.7" fill="' +
      led +
      '"/>',
  );

/** 毒化災應變隊：A 級氣密防護衣，手上是化學偵檢儀 */
const epaArt = () =>
  pkSuitArt(
    'epa',
    {
      skin: 'light',
      face: 'oval',
      brow: 'soft',
      mouth: 'firm',
      hat: 'cap',
      bg: ['#5a4a94', '#150f2a'],
      back: '<circle cx="14" cy="26" r="15" fill="#b6dd6a"/><circle cx="84" cy="22" r="13" fill="#a5cf58"/><path d="M4 52 V34 H20 V52 Z M8 34 V29 H16 V34" fill="#8f82c8"/><path d="M12 38 L17 47 H7 Z" fill="#f0cc62"/>',
    },
    pkP('M8 96 L13 74 Q16 64 28 60 H68 Q80 64 83 74 L88 96 Z', '#eec02f') +
      pkP('M8 96 L13 74 Q16 64 28 60 H68 Q80 64 83 74 L88 96 Z', 'url(#pkSh)') +
      pkP(
        'M25 66 Q21.6 9 48 8 Q74.4 9 71 66 Q48 74 25 66 Z M33.4 30 V45 Q33.6 50 38.6 50.4 H57.4 Q62.4 50 62.6 45 V30 Q62.4 26 58 25.8 H38 Q33.6 26 33.4 30 Z',
        '#f5cc3d',
        'fill-rule="evenodd" stroke="#96690f" stroke-width="1"',
      ) +
      pkP(
        'M48 8 Q74.4 9 71 66 Q63 69 55 70 L58 50.4 Q62.4 50 62.6 45 V30 Q62.4 26 58 25.8 H54 Q58 16 48 8 Z',
        'rgba(110,66,0,.18)',
      ) +
      '<rect x="33.4" y="25.8" width="29.2" height="24.6" rx="4.4" fill="rgba(170,225,240,.08)" stroke="#7a5510" stroke-width="1.7"/>' +
      pkL('M37.4 39 L45 29.4 M41 41.4 L46 35', 'rgba(255,255,255,.65)', 1.3) +
      pkL('M32 19 Q37 12.6 46 12', 'rgba(255,255,255,.5)', 1.4) +
      pkL('M27 60 Q48 68 69 60', '#b98a1a', 1.2) +
      pkL('M48 70 V96', '#96690f', 1.3) +
      pkP('M10.6 86 H85.8 L86.8 90.6 H9.4 Z', '#fff6cf') +
      pkTag(31, 74, '應變隊', '#4c3a86', '#f3efff') +
      '<rect x="64" y="64" width="17" height="23" rx="2.4" fill="#1b2433" stroke="#9aa7b8" stroke-width="0.9"/><rect x="66.6" y="67" width="11.8" height="8.4" rx="1" fill="#0c2f22"/>' +
      pkL('M68 73 L71 69.6 L73 72 L77 68.4', '#6ee7a8', 1.2) +
      pkL('M75 64 L79 52', '#d5dde8', 1.6) +
      '<circle cx="79.2" cy="51.4" r="2" fill="#b6dd6a"/>' +
      pkP(
        'M60.6 80 Q65 76 70.6 78.4 Q72.6 83 69.6 87.6 Q63.6 89 60.6 85.4 Z',
        '#2c3a2e',
        'stroke="#151d16" stroke-width="0.8"',
      ),
  );

/** 破門會同的員警：旁邊是反鎖的鐵門，鎖頭顏色代表能不能破門 @param {string} col */
const witnessSpec = (col) => ({
  skin: 'light',
  face: 'square',
  brow: 'flat',
  mouth: 'flat',
  hat: 'peak',
  hatC: ['#26407a', '#16264c', '#f0cc62'],
  wear: 'police',
  bg: ['#33507e', '#0c1526'],
  back:
    '<rect x="62" y="5" width="32" height="70" rx="1.6" fill="#8c9bb2"/><rect x="66" y="10" width="24" height="22" rx="1" fill="#4c5a72"/><rect x="66" y="37" width="24" height="32" rx="1" fill="#4c5a72"/>' +
    pkL('M4 14 H26 M4 22 H26 M4 30 H26', '#6b7fa3', 1.2),
  front:
    '<path d="M71.4 74 V69.6 Q71.4 64 77 64 Q82.6 64 82.6 69.6 V74" fill="none" stroke="' +
    col +
    '" stroke-width="2.8"/><rect x="67" y="73" width="20" height="16" rx="2.6" fill="' +
    col +
    '"/><path d="M77 73 H84.4 Q87 73 87 75.6 V86.4 Q87 89 84.4 89 H77 Z" fill="rgba(0,0,0,.16)"/><circle cx="77" cy="79.6" r="2.1" fill="#10201a"/><path d="M76 80 H78 L78.6 85 H75.4 Z" fill="#10201a"/>',
});

/**
 * 立繪卡的圖；同一種狀態只組一次
 * @param {string} id @param {() => string} art @param {string} n 名稱（給讀屏） @param {string} brd 框線 @param {boolean} [compact]
 */
const sceneSVG = (id, art, n, brd, compact) =>
  portraitFrameSVG(HQ_ART_MEMO[id] || (HQ_ART_MEMO[id] = art()), { n, brd }, compact ? 64 : 84);
