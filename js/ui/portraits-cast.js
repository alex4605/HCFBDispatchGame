// 人物規格：局本部各科主管、業務承辦、外部窗口與事件人物（畫法在 portrait-kit.js，名稱與配色在 portraits-hq.js）
// 全部是虛構人物。加新人物：在 HQ_PORTRAIT_META 補名稱，在這裡補一份規格
'use strict';

/** 手上的夾板 @param {number} x @param {number} y @param {number} r 旋轉 @param {string} c 板色 @param {string} ln 字色 @param {string} [ink] 紙上內容 */
const pkBoard = (x, y, r, c, ln, ink) =>
  '<g transform="translate(' +
  x +
  ' ' +
  y +
  ') rotate(' +
  r +
  ')"><rect x="-11" y="-13" width="22" height="27" rx="1.8" fill="' +
  c +
  '" stroke="rgba(8,14,30,.45)" stroke-width="0.8"/><rect x="-9" y="-10" width="18" height="22" fill="#f8fafc"/><rect x="-4" y="-14.6" width="8" height="4" rx="1" fill="#9aa7b8"/>' +
  (ink || pkL('M-6.4 -5 H6 M-6.4 -0.6 H4.6 M-6.4 3.8 H6 M-6.4 8.2 H1', ln, 1.2)) +
  '</g>';
/** 平板電腦 @param {number} x @param {number} y @param {number} r @param {string} ink */
const pkPad = (x, y, r, ink) =>
  '<g transform="translate(' +
  x +
  ' ' +
  y +
  ') rotate(' +
  r +
  ')"><rect x="-11.4" y="-14" width="22.8" height="28" rx="2.4" fill="#141b28" stroke="#7587a0" stroke-width="0.8"/><rect x="-9.4" y="-11.6" width="18.8" height="23.2" rx="0.8" fill="#12324a"/>' +
  ink +
  '</g>';
const pkCheck = (/** @type {number} */ y) =>
  pkL('M-6.6 ' + y + ' l1.5 1.6 l2.6 -3.2', '#1f9d55', 1.3) + pkL('M0 ' + y + ' H6', '#64748b', 1.1);
/** 背景：螢幕牆 @param {string} c */
const pkScreens = (c) =>
  '<rect x="4" y="8" width="23" height="16" rx="1.6" fill="#0a1422" stroke="' +
  c +
  '" stroke-width="0.9"/><rect x="69" y="8" width="23" height="16" rx="1.6" fill="#0a1422" stroke="' +
  c +
  '" stroke-width="0.9"/><rect x="69" y="28" width="23" height="14" rx="1.6" fill="#0a1422" stroke="' +
  c +
  '" stroke-width="0.9"/>' +
  pkL(
    'M7 19 L12 14 L16.6 17 L24 11.4 M72 13 H88 M72 16.6 H84 M72 20 H87 M72 35 H76 L78 31 L80.6 39 L82.6 35 H89',
    c,
    1.2,
  );
/** 背景：書架與卷宗 @param {string} a @param {string} b */
const pkShelf = (a, b) =>
  '<path d="M66 28 H94 M66 48 H94" stroke="#8b6b48" stroke-width="2"/>' +
  [0, 1, 2, 3, 4, 5]
    .map(
      (i) =>
        '<rect x="' +
        (67.4 + i * 4.3) +
        '" y="' +
        (12 + (i % 3)) +
        '" width="3.6" height="' +
        (15 - (i % 3)) +
        '" fill="' +
        (i % 2 ? a : b) +
        '"/><rect x="' +
        (67.4 + i * 4.3) +
        '" y="' +
        (32 + ((i + 1) % 3)) +
        '" width="3.6" height="' +
        (15 - ((i + 1) % 3)) +
        '" fill="' +
        (i % 2 ? b : a) +
        '"/>',
    )
    .join('');
/** 背景：消防車車頭 @param {number} x @param {number} y */
const pkTruck = (x, y) =>
  '<g transform="translate(' +
  x +
  ' ' +
  y +
  ')"><rect x="0" y="0" width="30" height="24" rx="2.4" fill="#b8322a"/><rect x="3" y="4" width="24" height="9" rx="1.2" fill="#a9cfe4"/><rect x="5" y="-3.4" width="8" height="3.4" rx="1" fill="#4f8ff0"/><rect x="17" y="-3.4" width="8" height="3.4" rx="1" fill="#ef5350"/><rect x="0" y="15.4" width="30" height="2.4" fill="#f4f6f8"/><circle cx="5" cy="21" r="1.9" fill="#fff3c4"/><circle cx="25" cy="21" r="1.9" fill="#fff3c4"/></g>';

/** 醫政事務科科長手上的卷宗 @param {[string, string, string]} K @param {string} mark 批註 */
const pkRevFront = (K, mark) =>
  pkTag(27, 80, '醫政科', '#1e2650', '#dfe4ff') +
  pkBoard(76, 81, 8, '#4b558f', '#94a3b8') +
  (mark ? '<g transform="translate(76 81) rotate(8)">' + mark + '</g>' : '') +
  pkHand(66, 90, K);

/** @type {Record<string, any>} */
const HQ_CAST = {
  // ── 各科主管 ──
  // 救災救護指揮科：熬夜的中年男子，耳機掛在頭上，背後是派遣螢幕
  cc_chief: {
    skin: 'light',
    face: 'square',
    hair: 'crew',
    hc: '#33333a',
    brow: 'flat',
    eye: 'tired',
    mouth: 'smirk',
    beard: 'stubble',
    age: 1,
    wear: 'duty',
    w: { trim: '#5aa0ea' },
    bg: ['#24508a', '#0a1730'],
    back: pkScreens('#7fc0ff'),
    front:
      pkL('M34 38 Q31 14.6 48 14.2 Q65 14.6 62 38', '#1a2230', 2.4) +
      '<rect x="31" y="36" width="5" height="9.6" rx="2.3" fill="#1a2230" stroke="#6d8099" stroke-width="0.7"/><rect x="60" y="36" width="5" height="9.6" rx="2.3" fill="#1a2230" stroke="#6d8099" stroke-width="0.7"/>' +
      pkL('M33.6 45 Q34 52.4 42 52.6', '#1a2230', 1.4) +
      '<rect x="41" y="51.2" width="5" height="2.7" rx="1.3" fill="#1a2230"/>' +
      pkTag(33, 78, '指揮科', '#0e1830', '#a9d4ff'),
  },
  // 主任秘書：慈祥的中高年男子，花白側分、老花半框眼鏡，制服裡多穿灰色毛背心
  sec_chief: {
    skin: 'light',
    face: 'round',
    hair: 'side',
    hc: '#b9bec6',
    bc: '#c9cdd3',
    brow: 'kind',
    eye: 'smile',
    mouth: 'warm',
    age: 2,
    glass: '#8b6b4a',
    glassR: 3,
    wear: 'dress',
    w: { knit: '#7c8492', tie: '#2458b8' },
    bg: ['#1d5a46', '#081a14'],
    back: pkShelf('#3d8f72', '#c9a86a'),
    front: (K) =>
      pkTag(27, 77, '主秘', '#e9fbf2', '#0b5a43') + pkBoard(75, 82, 9, '#1b7a5a', '#2fae80') + pkHand(65, 90, K),
  },
  // 會計人事科：細心的中年男子，淺色襯衫制服，背後是帳冊，手上計算機
  acct_chief: {
    skin: 'fair',
    face: 'slim',
    hair: 'side',
    hc: '#2a2422',
    brow: 'soft',
    mouth: 'smile',
    age: 1,
    glass: '#1f2937',
    glassR: 1.4,
    wear: 'shirt',
    w: { tie: '#1f7a5c' },
    bg: ['#1f6b58', '#081f1a'],
    back: pkShelf('#e3b55a', '#2f8f78'),
    front: (K) =>
      pkTag(27, 78, '會計人事', '#0b3a2f', '#a7f3d0') +
      '<g transform="translate(77 80) rotate(8)"><rect x="-9" y="-13" width="18" height="26" rx="2.2" fill="#2a3444" stroke="#8fa0b8" stroke-width="0.8"/><rect x="-6.6" y="-10.4" width="13.2" height="6" rx="0.8" fill="#b9e8c8"/>' +
      [0, 1, 2]
        .map((r) =>
          [0, 1, 2]
            .map(
              (c) =>
                '<rect x="' +
                (-6.4 + c * 4.7) +
                '" y="' +
                (-1.6 + r * 4.4) +
                '" width="3.4" height="3" rx="0.6" fill="' +
                (c === 2 ? '#f2b04c' : '#dde5ef') +
                '"/>',
            )
            .join(''),
        )
        .join('') +
      '</g>' +
      pkHand(69, 90, K),
  },
  // 災害搶救科：曬得黝黑的外勤出身，方臉平頭，抱著帽殼有刮痕的頭盔，背後是消防車
  rescue_chief: {
    skin: 'tan',
    face: 'square',
    hair: 'crew',
    hc: '#1d1a1a',
    brow: 'thick',
    mouth: 'warm',
    beard: 'stubble',
    age: 1,
    wear: 'duty',
    w: { trim: '#e2553f' },
    bg: ['#7a2a22', '#1f0a09'],
    back: pkTruck(2, 12) + pkL('M74 6 V52 M84 6 V52 M74 14 H84 M74 24 H84 M74 34 H84 M74 44 H84', '#e8c8a0', 1.8),
    front: (K) =>
      pkTag(28, 78, '搶救科', '#7f1d1d', '#ffe1d6') +
      '<g transform="translate(74 82)"><path d="M-14 5 Q-13.6 -10.6 0 -11 Q13.6 -10.6 14 5 Z" fill="#f2c230"/><path d="M0 -11 Q13.6 -10.6 14 5 H5 Q8 -4 0 -11 Z" fill="rgba(0,0,0,.18)"/><path d="M-17 5.6 Q0 -0.6 17 5.6 L15.6 9.4 Q0 4 -15.6 9.4 Z" fill="#d9a41c"/><path d="M-5 -3.6 H5 V2 Q0 5 -5 2 Z" fill="#b8322a"/><path d="M-10 -4 L-7 -1.6 M8 -7 L10.6 -4" stroke="#8a6410" stroke-width="0.9"/></g>' +
      pkHand(63, 91, K),
  },
  // 緊急救護科：俐落的女科長，馬尾，勤務服配生命之星臂章，手上是生命徵象平板
  ems_chief: {
    fem: 1,
    skin: 'light',
    face: 'slim',
    hair: 'pony',
    hc: '#2d211e',
    brow: 'soft',
    mouth: 'warm',
    wear: 'duty',
    w: { trim: '#45b8dd', patch: '#1f78c8' },
    bg: ['#1d6a8c', '#071d2a'],
    back:
      '<g transform="translate(18 24)" fill="#8fdcff"><rect x="-3" y="-13" width="6" height="26" rx="1"/><rect x="-3" y="-13" width="6" height="26" rx="1" transform="rotate(60)"/><rect x="-3" y="-13" width="6" height="26" rx="1" transform="rotate(120)"/></g>' +
      pkL('M66 14 H94', '#8fdcff', 1.2),
    front: (K) =>
      pkTag(29, 78, '救護科', '#0b3a55', '#bfe9ff') +
      pkPad(
        76,
        80,
        9,
        pkL('M-7.6 -5 H-3.4 L-1.8 -9 L0.6 -0.6 L2 -5 H7.4', '#5ff0a0', 1.3) +
          pkL('M-7.6 3 Q-5 -0.6 -2.4 3 T2.8 3 T7.6 3', '#ffd166', 1.2) +
          pkL('M-7.4 8 H2', '#7fc0ff', 1.3),
      ) +
      pkHand(66, 89, K),
  },
  // 災害管理科：盤起頭髮的女科長，應變中心橘色背心，背後是港都地圖
  mgmt_chief: {
    fem: 1,
    skin: 'mid',
    face: 'oval',
    hair: 'bun',
    hc: '#33262a',
    brow: 'flat',
    mouth: 'smile',
    age: 1,
    wear: 'vest',
    w: { under: '#26375f', under2: '#33446b', c: '#dd7a26', trim: '#ffd9a0', band: '#f6f3e4' },
    bg: ['#2b6b46', '#0a1f14'],
    back:
      '<rect x="4" y="8" width="25" height="32" rx="1.6" fill="#dfeedd"/><path d="M4 26 Q12 21 18 28 T29 26 V40 H4 Z" fill="#7db3d8"/><path d="M8 12 L15 19 L25 14 M15 19 L17 28" stroke="#5f8f66" stroke-width="1.5" fill="none"/><circle cx="15" cy="19" r="2.2" fill="#d43c3c"/><circle cx="24" cy="14" r="1.8" fill="#e59a2c"/>' +
      pkL('M80 12 Q90 12 90 21 Q90 29 81 29 Q74 29 74 22.6 Q74 18 79 18 Q83 18 83 21.6', '#a9e8c0', 2),
    front: (K) =>
      pkTag(62, 74.6, '應變中心', '#7a3a0c', '#fff1da') +
      pkBoard(24, 82, -9, '#2f7a4e', '#3f9c68', pkCheck(-5) + pkCheck(0) + pkCheck(5)) +
      pkHand(34, 90, K),
  },
  // 火災預防科：斯文的男科長，襯衫制服，手上拿住宅用火災警報器，背後是滅火器與消防栓箱
  prev_chief: {
    skin: 'light',
    face: 'oval',
    hair: 'slick',
    hc: '#26201f',
    brow: 'soft',
    mouth: 'smile',
    age: 1,
    wear: 'dress',
    w: { tie: '#c2571a' },
    bg: ['#8a4a1c', '#241006'],
    back:
      '<rect x="5" y="10" width="21" height="30" rx="1.6" fill="#b8322a" stroke="#f3d9c8" stroke-width="1"/><circle cx="15.5" cy="27" r="6.4" fill="none" stroke="#f3d9c8" stroke-width="2"/><path d="M9 15 H22" stroke="#f3d9c8" stroke-width="2"/>' +
      '<path d="M76 20 Q76 15 81 15 Q86 15 86 20 V44 H76 Z" fill="#d23b30"/><path d="M79 15 V11 H86 M81 11 L76 8" stroke="#e6e9ee" stroke-width="1.8" fill="none"/><rect x="77.6" y="26" width="6.8" height="8" fill="#f6f3e4"/>',
    front: (K) =>
      pkTag(28, 80, '火預科', '#5f2a0a', '#ffe2c4') +
      '<g transform="translate(78 80)"><circle r="11.6" fill="#f4f6f8" stroke="#aeb9c7" stroke-width="1"/><circle r="6.6" fill="#e2e8ef" stroke="#b9c4d1" stroke-width="0.8"/>' +
      pkL('M-3.4 -2 H3.4 M-3.4 0.6 H3.4 M-3.4 3.2 H3.4', '#8896a8', 1) +
      '<circle cx="6.4" cy="-7" r="1.4" fill="#ef4444"/></g>' +
      pkHand(69.4, 90, K),
  },
  // 民力運用科：好人緣的男科長，圓臉眼鏡，常服外套
  civ_chief: {
    skin: 'mid',
    face: 'round',
    hair: 'side',
    hc: '#2a2322',
    brow: 'kind',
    mouth: 'warm',
    glass: '#26324a',
    glassR: 3,
    wear: 'dress',
    w: { tie: '#2f7fd0' },
    bg: ['#2a5f95', '#0b1a30'],
    back:
      '<g fill="#a9d4ff"><circle cx="13" cy="19" r="4.6"/><path d="M5 33 Q5 25 13 25 Q21 25 21 33 Z"/><circle cx="83" cy="19" r="4.6"/><path d="M75 33 Q75 25 83 25 Q91 25 91 33 Z"/></g>' +
      pkL('M22 12 Q48 2 74 12', '#f2b04c', 2),
    front: (K) =>
      pkTag(28, 80, '民力科', '#12305a', '#cfe6ff') + pkBoard(76, 82, 8, '#c98a3c', '#3b82f6') + pkHand(66, 90, K),
  },
  // 督察室主任：灰髮、目光銳利，常服筆挺，胸前夾著鋼筆，背後是卷宗櫃
  insp_chief: {
    skin: 'light',
    face: 'square',
    hair: 'recede',
    hc: '#8d949e',
    bc: '#767d88',
    brow: 'stern',
    mouth: 'firm',
    age: 2,
    wear: 'dress',
    w: { c: '#232c48', c2: '#2d3960', tie: '#7f1d2d', rank: 4 },
    bg: ['#5b2a4a', '#170a16'],
    back: pkShelf('#8b5a9c', '#b04a56'),
    front: (K) =>
      pkTag(28, 80, '督察室', '#7f1d2d', '#ffe0e4') +
      '<g transform="translate(76 83) rotate(7)"><path d="M-12 -12 H-3 L0 -9 H12 V13 H-12 Z" fill="#d9b271" stroke="#8a6a35" stroke-width="0.8"/><rect x="-8" y="-5" width="16" height="6" fill="#f8f3e6"/><path d="M-6 -2 H6" stroke="#8a6a35" stroke-width="1"/><path d="M-12 5 H12" stroke="#b04a56" stroke-width="2"/></g>' +
      pkHand(66, 91, K),
  },
  // ── 子業務的主管與承辦 ──
  // 醫療指導醫師：短髮、圓框眼鏡、白袍與聽診器，手上是心電圖
  med_dir: {
    fem: 1,
    skin: 'fair',
    face: 'oval',
    hair: 'bob',
    hc: '#3a2a26',
    brow: 'soft',
    mouth: 'smile',
    glass: '#7a4a3a',
    glassR: 3.3,
    wear: 'coat',
    w: { c: '#1f8a90' },
    bg: ['#2a8a94', '#0a2a30'],
    back:
      '<rect x="4" y="9" width="24" height="18" rx="1.6" fill="#f3f7fa"/>' +
      pkL('M6 19 H11 L13 13 L16 24 L18 19 H26', '#d43c3c', 1.4) +
      '<path d="M78 10 H86 V18 H94 V26 H86 V34 H78 V26 H70 V18 H78 Z" fill="#bff0ee"/>',
    front: (K) =>
      pkTag(29, 82, '醫療指導', '#0f5f66', '#e6fffb') +
      pkPad(
        77,
        82,
        8,
        pkL('M-7.6 -4 H-4 L-2.4 -9 L0 1 L1.6 -4 H7.6', '#ff8b8b', 1.3) + pkL('M-7.4 4 H6 M-7.4 8 H1.6', '#9fd0ff', 1.2),
      ) +
      pkHand(67, 91, K),
  },
  // 安檢官：白色工程帽，手上是檢查平板
  prev_insp: {
    skin: 'mid',
    face: 'oval',
    hc: '#231c1b',
    brow: 'flat',
    mouth: 'smile',
    hat: 'hard',
    hatC: ['#f4f6f8', '#dbe2ea', '#e0503a'],
    wear: 'duty',
    w: { trim: '#f08a2c', patch: '#c2571a' },
    bg: ['#7a4a22', '#1d1008'],
    back: '<path d="M3 46 V24 L11 18 V24 L19 18 V24 L27 18 V46 Z" fill="#c9a27a"/><path d="M74 46 V12 H80 V46 M84 46 V20 H90 V46" stroke="#c9a27a" stroke-width="3.4" fill="none"/>',
    front: (K) =>
      pkTag(29, 78, '安檢', '#5f2a0a', '#ffe2c4') +
      pkPad(76, 81, 8, pkL('M-5 0 L-1.4 4 L5.6 -5', '#5ff0a0', 2.4)) +
      pkHand(66, 90, K),
  },
  // 火災調查官：短髮女性，深色勤務服，戴手套拿證物袋與相機
  fire_inv: {
    fem: 1,
    skin: 'mid',
    face: 'slim',
    hair: 'bob',
    hc: '#1f1a1c',
    brow: 'flat',
    mouth: 'firm',
    wear: 'duty',
    w: { c: '#2f3440', c2: '#444b5b', trim: '#e0a03a', patch: '#5b4630' },
    bg: ['#5a4630', '#17110b'],
    back: '<path d="M2 50 L10 22 L16 34 L24 12 L30 50 Z" fill="#2a211a"/><path d="M68 10 H92 V32 H68 Z" fill="none" stroke="#e0b070" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M72 27 L79 18 L84 24 L88 20" stroke="#e0b070" stroke-width="1.6" fill="none"/>',
    front:
      pkTag(29, 80, '火調', '#3a2a16', '#ffe2b0') +
      '<path d="M40 60 Q36 72 44 80 M56 60 Q60 72 54 80" stroke="#12161f" stroke-width="1.3" fill="none"/><rect x="41" y="79" width="15" height="10.4" rx="1.6" fill="#1b212d" stroke="#7587a0" stroke-width="0.7"/><circle cx="48.5" cy="84.4" r="3.5" fill="#0c1018" stroke="#9fb0c6" stroke-width="0.9"/>' +
      '<g transform="translate(77 80) rotate(7)"><rect x="-8" y="-12" width="16" height="24" rx="1.2" fill="rgba(225,236,246,.8)" stroke="#9fb0c6" stroke-width="0.8"/><rect x="-8" y="-12" width="16" height="5" fill="#d43c3c"/><path d="M-4 7 Q-2 -2 1 1 Q5 0 4 7 Z" fill="#3a2f28"/></g>' +
      pkHand(70, 91, ['#5b8fd6', '#3f6fb0', '#274a7a']),
  },
  // 職安調查官：手上放大鏡與現場照片
  inspector: {
    skin: 'fair',
    face: 'slim',
    hair: 'young',
    hc: '#2b2524',
    brow: 'stern',
    mouth: 'flat',
    wear: 'vest',
    w: { c: '#2a3350', trim: '#7587b0' },
    bg: ['#6b2b38', '#1a0a10'],
    back: pkScreens('#ff9a9a'),
    front: (K) =>
      pkTag(35, 88, '職安調查', '#7f1d2d', '#ffe0e4') +
      '<circle cx="78" cy="72" r="9" fill="rgba(200,226,255,.28)" stroke="#e6ebf2" stroke-width="2.4"/>' +
      pkL('M73.4 69 Q76 66 79.4 66', '#fff', 1.3) +
      pkL('M72 79 L66 88', '#8a5a3a', 3.6) +
      pkHand(66, 89, K),
  },
  // 保養股股長：工作帽、連身工作服，手上扳手
  depot_chief: {
    skin: 'tan',
    face: 'square',
    hc: '#5d646f',
    brow: 'thick',
    mouth: 'warm',
    age: 2,
    hat: 'cap',
    hatC: ['#2c3e60', '#1b2942', '#f08a2c'],
    wear: 'plain',
    w: { c: '#2f4468', trim: '#f08a2c' },
    bg: ['#6b4a26', '#1a1108'],
    back: pkTruck(1, 16) + pkL('M70 12 H94 M74 12 V22 M80 12 V27 M86 12 V20', '#e6d0b0', 1.9),
    front: (K) =>
      pkTag(30, 72, '保養股', '#141d30', '#ffcf9a') +
      '<g transform="translate(78 78) rotate(16)"><rect x="-2.4" y="-7" width="4.8" height="22" rx="2" fill="#cfd8e3" stroke="#6b7a8e" stroke-width="0.8"/><path d="M-7 -14 L-4 -16.4 L-2.6 -11 H2.6 L4 -16.4 L7 -14 Q8.6 -6.6 3 -4.4 H-3 Q-8.6 -6.6 -7 -14 Z" fill="#cfd8e3" stroke="#6b7a8e" stroke-width="0.8"/></g>' +
      pkHand(76, 88, K),
  },
  // 訓練中心總教官：紅色教官帽、八字鬍、哨子
  tc_instr: {
    skin: 'deep',
    face: 'square',
    hc: '#1c1917',
    brow: 'thick',
    eye: 'smile',
    mouth: 'grin',
    beard: 'mus',
    hat: 'cap',
    hatC: ['#b02a2a', '#7a1a1c', '#f0cc62'],
    wear: 'plain',
    w: { c: '#24304a' },
    bg: ['#7a2a2a', '#1d0909'],
    back:
      '<path d="M72 50 V8 H90 V50" fill="none" stroke="#e8b0a0" stroke-width="2.2"/>' +
      pkL('M72 18 H90 M72 29 H90 M72 40 H90', '#e8b0a0', 1.8),
    front:
      pkTag(31, 76, '教官', '#b02a2a', '#fff3ee') +
      pkL('M39 60 Q42 76 52 78 Q58 74 57 60', '#f0cc62', 1.4) +
      '<rect x="49" y="76" width="9" height="5" rx="2.4" fill="#dbe3ec" stroke="#6b7a8e" stroke-width="0.7"/>',
  },
  // ── 義消 ──
  // 總幹事：齊耳短髮、紅框眼鏡、義消橘邊背心，抱著點名冊
  vol_sec: {
    fem: 1,
    skin: 'light',
    face: 'round',
    hair: 'bob',
    hc: '#4a3226',
    brow: 'kind',
    mouth: 'warm',
    glass: '#a03a26',
    glassR: 2.8,
    wear: 'vest',
    w: { c: '#1f6a45', trim: '#f08a2c', band: '#f6e7a8' },
    bg: ['#2b6b4a', '#0a1f15'],
    back: '<rect x="4" y="8" width="26" height="22" rx="1.4" fill="#edf4ee"/><path d="M4 14 H30 M13 8 V30 M21.6 8 V30 M4 22 H30" stroke="#7b9a88" stroke-width="0.9"/><rect x="14" y="15" width="7" height="6" fill="#f08a2c"/><rect x="22.6" y="23" width="6.6" height="6" fill="#3f7fd0"/>',
    front: (K) =>
      pkTag(64, 74, '總幹事', '#0d3a25', '#c9f7d8') +
      pkBoard(25, 82, -8, '#a8733c', '#64748b', pkCheck(-5) + pkCheck(0) + pkCheck(5)) +
      pkHand(35, 90, K),
  },
  // 總隊長：灰白短髮、深藍常服，背後是總隊旗
  vol_chief: {
    skin: 'mid',
    face: 'oval',
    hair: 'side',
    hc: '#c3c8d0',
    bc: '#a4abb6',
    brow: 'thick',
    mouth: 'warm',
    age: 2,
    wear: 'dress',
    w: { tie: '#a52a2a', rank: 4 },
    bg: ['#7a3a22', '#1f0d07'],
    back: '<path d="M8 4 V58" stroke="#d9b24c" stroke-width="2.2"/><path d="M9 8 Q19 4 31 8 V32 Q19 28 9 32 Z" fill="#c8322a" stroke="#f0cc62" stroke-width="1"/><text x="20" y="22.4" text-anchor="middle" fill="#ffe9a8" font-size="8.6" font-weight="700">義消</text>',
    front: pkTag(28, 80, '總隊長', '#8a2a1c', '#ffe9c4'),
  },
  // 義消幹部：橘紅外套、工作帽、無線電
  vol_cadre: {
    skin: 'tan',
    face: 'round',
    hc: '#2b2321',
    brow: 'thick',
    mouth: 'warm',
    age: 1,
    hat: 'cap',
    hatC: ['#c2491c', '#8a2f10', '#f0cc62'],
    wear: 'plain',
    w: { c: '#b8461c', c2: 'rgba(60,16,4,.5)', trim: '#ffd84a' },
    bg: ['#7a3a1c', '#1f0e07'],
    back: '<circle cx="82" cy="22" r="13" fill="#f08a2c" opacity=".5"/>',
    front: (K) =>
      pkTag(31, 71, '義消總隊', '#2a1008', '#ffcf9a') +
      '<rect x="71" y="70" width="9" height="17" rx="2" fill="#12161f" stroke="#8a97aa" stroke-width="0.9"/>' +
      pkL('M77.6 70 V60', '#8a97aa', 1.6) +
      pkHand(75, 86, K),
  },
  // ── 外部窗口與事件人物 ──
  councilor: {
    skin: 'light',
    face: 'square',
    hair: 'slick',
    hc: '#1d1a1d',
    brow: 'thick',
    mouth: 'smirk',
    age: 1,
    wear: 'suit',
    w: { c: '#38415a', c2: '#465172', tie: '#b02a3a' },
    bg: ['#5a3a86', '#170d28'],
    back: '<path d="M6 44 V20 H28 V44 M4 20 L17 9 L30 20 Z M11 44 V24 M17 44 V24 M23 44 V24" stroke="#d3b8ff" stroke-width="1.8" fill="none"/>',
    front: (K) =>
      '<circle cx="66" cy="75" r="2.8" fill="#f0cc62" stroke="#8a6a1c" stroke-width="0.7"/>' +
      pkBoard(75, 84, 8, '#5a2f8f', '#8b5cd6') +
      pkHand(65, 91, K),
  },
  reporter: {
    fem: 1,
    skin: 'fair',
    face: 'slim',
    hair: 'long',
    hc: '#3a2a25',
    brow: 'flat',
    mouth: 'smile',
    wear: 'vest',
    w: { under: '#2a3350', under2: '#3c4870', c: '#a9762a', trim: '#6b4714' },
    bg: ['#7a6420', '#1d1808'],
    back: '<circle cx="80" cy="20" r="12" fill="#ffe27a" opacity=".6"/><path d="M4 12 H22 V26 H4 Z M22 16 L30 12 V26 L22 22 Z" fill="#e6d79a"/>',
    front: (K) =>
      pkTag(36, 80, 'PRESS', '#fff0a8', '#3a2c08') +
      pkL('M75 90 L77.6 72', '#4a5568', 4) +
      '<rect x="72.6" y="64" width="11.4" height="9" rx="1.6" fill="#d43c3c"/><circle cx="78.6" cy="58" r="6.4" fill="#232b3a" stroke="#c3cedc" stroke-width="1"/>' +
      pkHand(75.6, 87, K),
  },
  owner: {
    skin: 'mid',
    face: 'round',
    hc: '#2b2321',
    brow: 'worry',
    mouth: 'flat',
    age: 1,
    hat: 'hard',
    hatC: ['#f2c230', '#d9a41c', '#fff0b0'],
    wear: 'suit',
    w: { c: '#4a5568', c2: '#5b6880', shirt: '#dbe6f3', tie: '' },
    bg: ['#35587f', '#0c1826'],
    back: '<path d="M3 48 V26 L12 19 V26 L21 19 V26 L30 19 V48 Z" fill="#a9c4e2"/><path d="M80 48 V14 H87 V48" stroke="#a9c4e2" stroke-width="4" fill="none"/>',
    front: (K) => pkBoard(75, 83, 8, '#5b6880', '#64748b') + pkHand(65, 91, K),
  },
  city_sec: {
    fem: 1,
    skin: 'light',
    face: 'oval',
    hair: 'long',
    hc: '#2b2220',
    brow: 'soft',
    mouth: 'smile',
    wear: 'suit',
    w: { c: '#cdb78c', c2: '#dcc9a2', tie: '' },
    bg: ['#86682a', '#211808'],
    back:
      '<path d="M5 9 H28 V38 H5 Z M68 9 H91 V38 H68 Z" fill="#ffe2a0" opacity=".45"/>' +
      pkL('M16.5 9 V38 M5 23 H28 M79.5 9 V38 M68 23 H91', '#4a3a14', 1.4),
    front: (K) =>
      pkL('M41 62 L47 82 M55 62 L49 82', '#b02a3a', 1.6) +
      '<rect x="42" y="81" width="12" height="13" rx="1.4" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.8"/><rect x="45.4" y="83.6" width="5.2" height="5" fill="#e3b55a"/>' +
      pkPad(77, 81, 8, pkL('M-6.6 -6 H6 M-6.6 -1.6 H4 M-6.6 2.8 H6 M-6.6 7.2 H0', '#9fd0ff', 1.3)) +
      pkHand(67, 90, K),
  },
  pol_liaison: {
    skin: 'light',
    face: 'oval',
    hc: '#1c1c22',
    brow: 'flat',
    mouth: 'smile',
    hat: 'peak',
    hatC: ['#26407a', '#16264c', '#f0cc62'],
    wear: 'police',
    bg: ['#2c4f95', '#0a1430'],
    back: pkScreens('#9cc4ff'),
    front: (K) => pkBoard(24, 85, -8, '#3f5f9c', '#3b82f6') + pkHand(34, 92, K),
  },
  // 衛生局心理衛生科：青綠背心、短髮、個案資料夾
  doh_liaison: {
    fem: 1,
    skin: 'light',
    face: 'round',
    hair: 'bob',
    hc: '#2a2230',
    brow: 'kind',
    mouth: 'warm',
    glass: '#1f4a4a',
    wear: 'vest',
    w: { under: '#eef6f5', c: '#0f8a80', trim: '#0a5a54', band: '#d9f5ee' },
    bg: ['#1f7f78', '#07282a'],
    back: pkShelf('#5eead4', '#e8c98a'),
    front: (K) =>
      pkTag(31, 74, '衛生局', '#0a4a46', '#d9fff6') + pkBoard(68, 84, 8, '#0f766e', '#5eead4') + pkHand(60, 92, K),
  },
  // 衛生局醫政事務科科長，審預立醫囑：深藍西裝、細框眼鏡，手上是審查卷；表情與卷上的批註隨保守度改變（HQ_CAST_MOOD）
  doh_review: {
    skin: 'fair',
    face: 'slim',
    hair: 'recede',
    hc: '#5a5d66',
    brow: 'flat',
    mouth: 'flat',
    age: 2,
    glass: '#c3a25a',
    glassR: 1.6,
    wear: 'suit',
    w: { c: '#2b3560', c2: '#37437a', tie: '#0f766e' },
    bg: ['#4b558f', '#10142c'],
    back: pkShelf('#a5b4fc', '#5eead4'),
    front: (K) => pkRevFront(K, ''),
  },
  cga_liaison: {
    skin: 'tan',
    face: 'square',
    hc: '#1c1c22',
    brow: 'flat',
    mouth: 'warm',
    hat: 'peak',
    hatC: ['#f6f8fa', '#17324a', '#e0b040'],
    wear: 'vest',
    w: { under: '#1d4060', under2: '#f1f5f9', c: '#ea7a2c', trim: '#a84c14', band: '#f6f3e4' },
    bg: ['#2a7a9c', '#08202f'],
    back:
      '<path d="M0 40 H96 V60 H0 Z" fill="#8fd0ea" opacity=".45"/><path d="M68 38 L95 38 L92 44 L72 44 Z M76 38 V31 H86 V38 M80 31 V24" fill="#eef4f6" stroke="#eef4f6" stroke-width="1"/>' +
      pkL('M3 46 q5 -3 10 0 t10 0', '#d6f0fa', 1.3),
    front:
      pkL('M41 61 Q38 72 43 80 M55 61 Q58 72 53 80', '#10181f', 1.4) +
      '<rect x="38" y="78" width="9" height="13" rx="2.4" fill="#141c26" stroke="#6b7a8e" stroke-width="0.8"/><rect x="49" y="78" width="9" height="13" rx="2.4" fill="#141c26" stroke="#6b7a8e" stroke-width="0.8"/><rect x="46.6" y="80" width="3" height="5" fill="#6b7a8e"/>',
  },
};

/** 同一個人的其他表情：只寫和平常不同的地方 @type {Record<string, Record<string, any>>} */
const HQ_CAST_MOOD = {
  doh_review: {
    // 保守度高：皺眉、抿嘴，卷上畫紅色問號
    wary: {
      brow: 'stern',
      mouth: 'firm',
      front: (/** @type {[string, string, string]} */ K) =>
        pkRevFront(K, pkL('M0.6 -3.4 Q1 -7 4 -7 Q7.4 -6.6 6.8 -3.4 Q6.4 -1 3.8 0.4 V3 M3.8 6.2 V6.5', '#dc2626', 2)),
    },
    // 保守度低：眉頭放鬆、微笑，卷上打綠勾
    open: {
      brow: 'kind',
      mouth: 'warm',
      front: (/** @type {[string, string, string]} */ K) => pkRevFront(K, pkL('M-1 1 L2.4 5 L8 -4', '#16a34a', 2.6)),
    },
  },
};
