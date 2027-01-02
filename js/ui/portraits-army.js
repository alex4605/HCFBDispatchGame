// 國軍的立繪：救災班、戴防護面具、警戒哨、韌性演練對抗時的步兵班；常備步兵穿數位迷彩，後備步兵穿林地迷彩
// 畫法和其他到場單位相同，須在 portraits-scene.js 之後載入；卡片上的文字在 portraits-special.js
'use strict';

/** 步兵頭盔：迷彩盔布與下頦帶 @param {string} camo 迷彩圖樣的 id @param {string} dk 盔布的深色 */
const pkKevlar = (camo, dk) =>
  pkP(
    'M31.4 34 Q30.6 11.8 48 11.2 Q65.4 11.8 64.6 34 Q48 29.4 31.4 34 Z',
    'url(#' + camo + ')',
    'stroke="' + dk + '" stroke-width="0.9"',
  ) +
  pkP('M48 11.2 Q65.4 11.8 64.6 34 Q58 31.8 52 31.4 Q57 19 48 11.2 Z', 'rgba(0,0,0,.24)') +
  pkL('M32.4 28.4 Q48 23.6 63.6 28.4', dk, 1.7) +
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
const KEVLAR_ARMY = pkKevlar('pkCamoD', '#28311f');
const KEVLAR_RESERVE = pkKevlar('pkCamoW', '#35301f');
const RESERVE_W = { c: 'url(#pkCamoW)', c2: '#66744a', tee: '#33402a', patch: '#8f2a22' };
/** 後備步兵的長相，和常備步兵分得出來 */
const RESERVE_WHO = { skin: 'mid', face: 'round', age: 1, defs: PK_CAMO.wood, w: RESERVE_W };

/** 警戒哨：斜背步槍 @param {string} hat @param {string} tag */
const milGuardFront = (hat, tag) =>
  pkL('M29 61.4 L66 96', '#20252e', 2.4) +
  '<g transform="rotate(-38 74 74)"><rect x="56" y="71" width="38" height="5" rx="1.4" fill="#181d26" stroke="#4a5668" stroke-width="0.7"/><rect x="66" y="75" width="6" height="11" rx="1.2" fill="#181d26"/><path d="M48 70 H57 V78 L48 81 Z" fill="#222936"/></g>' +
  hat +
  pkTag(35, 77, tag, '#2a2f1a', '#f6e58a');
/** 戴防護面具 @param {string} hat @param {string} tags */
const milMaskFront = (hat, tags) => (/** @type {any} */ K) =>
  hat +
  tags +
  PK_SHOVEL +
  pkP(
    'M70.6 80 Q75 76.4 81 78.6 Q83 83 80 87 Q74 88.6 70.6 85 Z',
    '#20261f',
    'stroke="' + K[2] + '" stroke-width="0.4"',
  );

/** 背後的軍用越野車 @param {string} c @param {boolean} gun 車頂有沒有機槍架 */
const pkHumvee = (c, gun) =>
  pkP('M60 54 V36 L66 24 H94 V54 Z', c) +
  pkP('M68 34 L71 27.6 H79 V34 Z M82 27.6 H92 V34 H82 Z', '#1b2114') +
  '<circle cx="66" cy="42" r="2.4" fill="#f3e3a0"/><circle cx="89" cy="42" r="2.4" fill="#f3e3a0"/>' +
  pkL('M71 39 V47 M75 39 V47 M79 39 V47 M83 39 V47', '#1b2114', 1.6) +
  (gun ? pkP('M75 24 V16 H89 V24 Z', c) + pkL('M76 18.6 H63', '#e3ecd0', 2.2) : '');

/** 雙手端在胸前的步槍，槍口朝斜上方 @param {[string, string, string]} K 膚色 */
const pkRifle = (K) =>
  '<g transform="translate(0 6) rotate(-20 50 84)"><rect x="38" y="80" width="33" height="6.4" rx="1.4" fill="#1a1f28" stroke="#66738a" stroke-width="0.8"/><rect x="70" y="81.6" width="20" height="2.8" rx="1" fill="#1a1f28" stroke="#66738a" stroke-width="0.6"/><path d="M38 81 L24 82.6 V90.6 L38 86 Z" fill="#232a36" stroke="#66738a" stroke-width="0.7"/><path d="M55 86 H61 L63 97 H57 Z" fill="#232a36" stroke="#66738a" stroke-width="0.7"/><rect x="47" y="76.6" width="12" height="3" rx="1" fill="#232a36"/></g>' +
  pkHand(45, 95, K) +
  pkHand(68, 86, K);

/** 國軍 @type {Record<string, any>} */
const MIL_CAST = {
  infantry: {
    ...MIL_BASE,
    defs: PK_CAMO.digi,
    w: MIL_W,
    bg: ['#56703a', '#131c0d'],
    back: pkHills('#7f9a5c', '#5c7842'),
    front: (/** @type {any} */ K) =>
      KEVLAR_ARMY + pkMilTags('救災', '#f2c94c', '#2a2208') + PK_SHOVEL + pkHand(76, 82, K),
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
    front: milGuardFront(KEVLAR_ARMY, '警戒'),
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
    front: milMaskFront(KEVLAR_ARMY, pkMilTags('救災', '#f2c94c', '#2a2208')),
  },
  // 演習對抗：常備步兵，防彈背心與護目鏡，後面是架機槍的軍用越野車
  fight: {
    ...MIL_BASE,
    defs: PK_CAMO.digi,
    w: MIL_W,
    bg: ['#4f7038', '#0f190b'],
    back: pkHills('#7f9a5c', '#5c7842') + pkHumvee('#c3d3a0', true),
    front: (/** @type {any} */ K) =>
      KEVLAR_ARMY +
      pkGoggle(17.4, '#26331f', '#141a10') +
      pkPlate('#46543a', '#58684a', '陸軍步兵', '#d9f59a') +
      pkRifle(K),
  },
  // 演習對抗：後備步兵，林地迷彩加裝具背帶，沒有防彈背心
  fight_reserve: {
    ...MIL_BASE,
    ...RESERVE_WHO,
    bg: ['#7d6630', '#1d1609'],
    back: pkHills('#a2935c', '#7a6d40') + pkHumvee('#e0cf98', false),
    front: (/** @type {any} */ K) =>
      KEVLAR_RESERVE +
      pkTwo(pkP('M32 61.6 L37 60 L36 96 H30.4 Z', '#8a7a4e', 'stroke="#3f3620" stroke-width="0.8"')) +
      pkTag(60, 70, '後備', '#a52a22', '#fff0e8') +
      pkRifle(K),
  },
  guard_reserve: {
    ...MIL_BASE,
    ...RESERVE_WHO,
    bg: ['#75642a', '#1a160a'],
    back: pkHills('#a7a052', '#7b7638'),
    over: pkHiVis('#e6c22e', '#f7f8ee'),
    front: milGuardFront(KEVLAR_RESERVE, '後備'),
  },
};
MIL_CAST.mask_reserve = {
  ...MIL_CAST.mask,
  ...RESERVE_WHO,
  front: milMaskFront(KEVLAR_RESERVE, pkMilTags('後備', '#a52a22', '#fff0e8')),
};
