// 各分隊帶班幹部的立繪：分隊長、小隊長、資深隊員、消防役男與空著的座位
// 長相由分隊與職務決定，同一個人每次看都一樣；畫法在 portrait-kit.js，誰坐在這裡由 stn-chief.js 決定
'use strict';

/** 橫幅配色與職稱 @type {Record<string, { n: string, col: string, brd: string, bg: string }>} */
const STN_LEAD_META = {
  chief: { n: '分隊長', col: '#fca5a5', brd: 'rgba(248,113,113,.55)', bg: 'rgba(36,18,18,.78)' },
  lead: { n: '小隊長', col: '#fdba74', brd: 'rgba(251,146,60,.55)', bg: 'rgba(34,24,16,.78)' },
  senior: { n: '資深隊員', col: '#93c5fd', brd: 'rgba(96,165,250,.5)', bg: 'rgba(16,26,42,.78)' },
  sub: { n: '消防役男', col: '#86efac', brd: 'rgba(74,222,128,.5)', bg: 'rgba(16,32,24,.78)' },
  none: { n: '從缺', col: 'var(--fg2)', brd: 'var(--line2)', bg: 'rgba(20,28,40,.7)' },
};

/** 帶班幹部的姓：分隊長與小隊長和無線電裡報的是同一人 @param {number} si @param {string} k */
const stnLeadSurn = (si, k) =>
  k === 'chief' || k === 'lead'
    ? radioLeader(si, k === 'chief')
    : RADIO_SURN[(si * 5 + (k === 'sub' ? 9 : 1)) % RADIO_SURN.length] + (k === 'sub' ? '姓役男' : '姓學長');

/** 不隨日子改變的雜湊 @param {number} si @param {string} salt */
function stnFaceHash(si, salt) {
  const n = (SPOT[si] ? SPOT[si].n : String(si)) + salt;
  let h = 2166136261;
  for (let i = 0; i < n.length; i++) h = Math.imul(h ^ n.charCodeAt(i), 16777619);
  return (h ^ (h >>> 13)) >>> 0;
}

/** 背景：車庫裡的消防車與水帶架 */
const STN_BACK = {
  chief: () =>
    pkTruck(2, 12) +
    '<rect x="70" y="8" width="22" height="30" rx="1.4" fill="#e9eef4"/>' +
    pkL('M73 14 H89 M73 19 H86 M73 24 H89 M73 29 H83', '#7c8ca1', 1.4) +
    pkL('M87 28 L89 31', '#d43c3c', 1.8),
  lead: () =>
    pkL('M70 8 V52 M92 8 V52 M70 20 H92 M70 36 H92', '#8d9bb0', 1.8) +
    [14, 30, 46]
      .map(
        (y) =>
          '<circle cx="76" cy="' +
          y +
          '" r="5" fill="none" stroke="#e8d9b0" stroke-width="2.4"/><circle cx="87" cy="' +
          y +
          '" r="5" fill="none" stroke="#d98a5a" stroke-width="2.4"/>',
      )
      .join('') +
    pkTruck(2, 12),
  senior: () =>
    [4, 16, 72, 84]
      .map(
        (x) =>
          '<rect x="' +
          x +
          '" y="6" width="10.6" height="44" rx="1" fill="#5b6f8c"/><path d="M' +
          (x + 2.4) +
          ' 11 H' +
          (x + 8.2) +
          ' M' +
          (x + 2.4) +
          ' 14 H' +
          (x + 8.2) +
          '" stroke="#26334a" stroke-width="1"/>',
      )
      .join(''),
  sub: () =>
    '<rect x="66" y="10" width="26" height="18" rx="1.6" fill="#0c1a2a" stroke="#7fb0d8"/>' +
    pkL('M70 22 L75 17 L80 20 L88 14', '#6ee7a8', 1.4) +
    '<rect x="5" y="12" width="17" height="24" rx="1.4" fill="#e6ece2"/>' +
    pkL('M8 18 H19 M8 23 H19 M8 28 H15', '#7f957f', 1.3),
};

/** 桌上或手上的東西 @type {Record<string, (K: [string, string, string]) => string>} */
const STN_FRONT = {
  chief: (K) =>
    pkTag(29, 77, '分隊長', '#8f1f1f', '#ffe9e2') + pkBoard(74, 82, 9, '#8a5a2c', '#a5662a') + pkHand(64, 90, K),
  lead: (K) =>
    pkTag(29, 77, '小隊長', '#8a4312', '#fff0dc') +
    '<rect x="69" y="69" width="9.4" height="18" rx="2" fill="#12161f" stroke="#8a97aa" stroke-width="0.9"/>' +
    pkL('M76 69 V58', '#8a97aa', 1.7) +
    pkL('M71.4 74 H76.2 M71.4 77 H76.2', '#5c6b80', 0.9) +
    pkHand(73, 86, K),
  senior: (K) =>
    pkP('M35.6 57.6 Q48 72 60.4 57.6 L64 62 Q48 79 32 62 Z', '#f2f0e6', 'stroke="#c9c3ae" stroke-width="0.8"') +
    pkL('M35.6 62.4 Q48 74.6 60.4 62.4', '#6fa3d8', 1.2) +
    '<path d="M66 76 H79 L77.8 90 H67.2 Z" fill="#dfe6ee" stroke="#8b98a9" stroke-width="0.8"/>' +
    pkL('M79 79 Q84.4 79 83.4 84 Q82.6 87 78.2 86.6', '#dfe6ee', 1.8) +
    pkL('M70 73 Q68.6 70 70.4 67.6 M75 73 Q73.6 70 75.4 67.6', 'rgba(255,255,255,.5)', 1.1) +
    pkHand(66, 88, K),
  sub: (K) =>
    pkTag(30, 77, '役男', '#2f6b45', '#eafff0') +
    '<path d="M60 84 Q72 76 85 82 L83 87 Q72 82 62 89 Z" fill="#232c3a"/><rect x="58" y="83" width="8" height="6" rx="2" fill="#232c3a"/><rect x="80" y="80.6" width="8" height="6" rx="2" fill="#232c3a"/>' +
    pkHand(73, 84, K),
};

/** 人物規格 @param {number} si @param {string} k chief、lead、senior、sub */
function stnLeadSpec(si, k) {
  const h = stnFaceHash(si, k),
    at = (/** @type {any[]} */ L, /** @type {number} */ sh) => L[(h >>> sh) % L.length],
    fem = k !== 'sub' && at([0, 0, 1], 3) ? 1 : 0,
    young = k === 'sub',
    cap = k === 'chief' || (k === 'lead' && at([0, 1], 5) === 1);
  return {
    fem,
    skin: at(young ? ['light', 'mid', 'tan', 'fair'] : ['light', 'mid', 'tan', 'tan', 'deep'], 7),
    face: at(fem ? ['oval', 'slim', 'round'] : ['oval', 'square', 'round', 'slim'], 10),
    hair: young
      ? at(['crew', 'young'], 13)
      : fem
        ? at(['bob', 'pony', 'bun'], 13)
        : at(['side', 'crew', 'slick', 'recede'], 13),
    hc:
      k === 'chief' ? at(['#2a2523', '#4b4745', '#1d1a1a', '#6a6664'], 16) : at(['#1d1a1a', '#2b2321', '#33261f'], 16),
    brow: fem ? at(['soft', 'flat'], 19) : young ? 'flat' : at(['thick', 'flat', 'stern', 'kind'], 19),
    eye: at(['open', 'open', 'smile'], 21),
    mouth: at(['smile', 'warm', k === 'chief' ? 'firm' : 'grin'], 23),
    beard: fem || young ? '' : at(['', '', 'stubble', k === 'chief' ? 'mus' : 'stubble'], 25),
    glass: at([0, 0, 0, 1], 27) ? '#39465a' : '',
    age: young ? 0 : k === 'chief' ? 1 : at([0, 1], 29),
    hat: cap ? 'cap' : '',
    hatC: ['#22304e', '#141d33', k === 'chief' ? '#f0cc62' : '#d8dee8'],
    wear: young ? 'plain' : 'duty',
    w: young ? { c: '#55704f', c2: '#3b5138' } : { trim: k === 'chief' ? '#f0cc62' : k === 'lead' ? '#e2884a' : '' },
    bg: {
      chief: ['#74302a', '#1c0c0b'],
      lead: ['#70451f', '#1c1008'],
      senior: ['#34507a', '#0c1524'],
      sub: ['#2f6148', '#0b1c13'],
    }[k],
    back: STN_BACK[k](),
    front: STN_FRONT[k],
  };
}

/** 沒有人在：空椅子、掛著的外套與還亮著的值班燈 */
const STN_EMPTY_ART =
  '<defs>' +
  PK_DEFS +
  '<radialGradient id="pkB_stnnone" cx="70%" cy="22%" r="95%"><stop offset="0%" stop-color="#40516a"/><stop offset="100%" stop-color="#0c1320"/></radialGradient></defs><rect width="96" height="96" fill="url(#pkB_stnnone)"/>' +
  '<path d="M76 4 V15" stroke="#8d9bb0" stroke-width="1.4"/><path d="M66 24 Q67 14 76 14 Q85 14 86 24 Z" fill="#c9a24a"/><path d="M66 24 H86 L95 78 H46 Z" fill="rgba(255,226,150,.13)"/>' +
  '<path d="M31 34 Q31 27 38 27 H56 Q63 27 63 34 V62 H31 Z" fill="#34435c"/><path d="M50 27 H56 Q63 27 63 34 V62 H54 Z" fill="rgba(0,0,0,.2)"/><path d="M27 60 H67 Q69 60 69 63 V68 H25 V63 Q25 60 27 60 Z" fill="#3f516e"/><path d="M47 68 V82" stroke="#8d9bb0" stroke-width="3"/>' +
  // 椅背上的勤務外套
  '<path d="M29 31 Q47 24 65 31 L67 53 L58 55 L57 40 H37 L36 55 L27 53 Z" fill="#25324f" stroke="rgba(8,14,30,.5)" stroke-width="0.8"/><path d="M28.4 46 L36 48 M66 46 L58 48" stroke="#e8e2c0" stroke-width="2"/>' +
  '<rect x="0" y="80" width="96" height="16" fill="#6b4a2c"/><rect x="0" y="80" width="96" height="3" fill="#8b6540"/>' +
  '<rect x="8" y="68" width="17" height="13" rx="1.4" fill="#141b28" stroke="#7587a0" stroke-width="0.8"/><path d="M11 76 L14 72.6 L17 75 L22 71" stroke="#6ee7a8" stroke-width="1.1" fill="none"/>' +
  '<rect x="64" y="75" width="20" height="8" rx="1" fill="#e9eef4"/><text x="74" y="81" text-anchor="middle" font-size="5.6" font-weight="700" fill="#5a677a">從缺</text>';

/** 立繪圖 @param {number} si @param {string} k @param {number} sz */
function stnLeadSVG(si, k, sz) {
  const id = 'stn_' + si + '_' + k;
  const body = k === 'none' ? STN_EMPTY_ART : HQ_ART_MEMO[id] || (HQ_ART_MEMO[id] = pkArt(id, stnLeadSpec(si, k)));
  return portraitFrameSVG(body, STN_LEAD_META[k], sz);
}
