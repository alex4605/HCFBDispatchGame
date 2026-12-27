// 人物立繪共用畫法：臉、髮型、帽子、服裝與光影都從這裡拿，全局的人物才會是同一種畫風
// 一個人物寫成一份規格（膚色、髮型、服裝、道具、背景），由 pkArt 組成 96×96 的 SVG 內容
// 接續檔：portraits-cast.js（局本部與外部人物的規格）、portraits-station.js（各分隊帶班幹部）
// 光從左上方來：臉與衣服右下較暗；眼睛、眉毛、嘴的畫法固定，只換形狀與顏色
'use strict';

/** 膚色：[底色, 暗面, 線條] @type {Record<string, [string, string, string]>} */
const PK_SKIN = {
  fair: ['#f7d6bf', '#e3ae90', '#a8694f'],
  light: ['#f1c8a9', '#d99f7d', '#98583f'],
  mid: ['#e6b48f', '#c98b66', '#844a33'],
  tan: ['#d49c72', '#b0754f', '#6f3c28'],
  deep: ['#bd8159', '#965f3e', '#5a2f1f'],
};

/** @param {string} d @param {string} fill @param {string} [more] */
const pkP = (d, fill, more) => '<path d="' + d + '" fill="' + fill + '"' + (more ? ' ' + more : '') + '/>';
/** 線條 @param {string} d @param {string} col @param {number} w */
const pkL = (d, col, w) =>
  '<path d="' + d + '" stroke="' + col + '" stroke-width="' + w + '" fill="none" stroke-linecap="round"/>';
/** 左右對稱：右半邊由左半邊鏡射 @param {string} s */
const pkTwo = (s) => s + '<g transform="translate(96 0) scale(-1 1)">' + s + '</g>';
/** 小字牌 @param {number} x 中心 @param {number} y 上緣 @param {string} t @param {string} bg @param {string} col */
function pkTag(x, y, t, bg, col) {
  const w = t.length * 4.7 + 4;
  return (
    '<rect x="' +
    (x - w / 2) +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="7" rx="1.2" fill="' +
    bg +
    '"/><text x="' +
    x +
    '" y="' +
    (y + 5.3) +
    '" text-anchor="middle" fill="' +
    col +
    '" font-size="4.7" font-weight="700">' +
    t +
    '</text>'
  );
}
/** 握著東西的手 @param {number} x @param {number} y @param {[string, string, string]} K */
const pkHand = (x, y, K) =>
  '<g transform="translate(' +
  x +
  ' ' +
  y +
  ')">' +
  pkP(
    'M-5.4 -1.4 Q-3 -4.6 1.6 -4 Q5.6 -3.4 5.4 0.4 Q5.2 4 0.6 4.4 Q-4.6 4.6 -5.4 -1.4 Z',
    K[0],
    'stroke="' + K[1] + '" stroke-width="0.7"',
  ) +
  pkL('M-1.6 -1.6 L4.6 -1 M-1.8 0.8 L4.8 1.2', K[1], 0.7) +
  '</g>';

const PK_FACE = {
  oval: 'M35.2 35 Q35 23 48 23 Q61 23 60.8 35 L60.5 42 Q59.4 49.6 53.2 54 Q48 57.2 42.8 54 Q36.6 49.6 35.5 42 Z',
  slim: 'M35.6 35 Q35.4 23 48 23 Q60.6 23 60.4 35 L60 41.6 Q58.6 48.6 52.2 53.8 Q48 56.8 43.8 53.8 Q37.4 48.6 36 41.6 Z',
  square: 'M35 35 Q35 23 48 23 Q61 23 61 35 L60.8 44 Q60.4 50 54.6 54.6 Q48 57.4 41.4 54.6 Q35.6 50 35.2 44 Z',
  round: 'M34.6 36 Q34.6 23 48 23 Q61.4 23 61.4 36 L61.2 43 Q60 51.4 53.4 54.8 Q48 57 42.6 54.8 Q36 51.4 34.8 43 Z',
};

/** 髮型：b 是頭後面那層，f 是蓋在臉上那層，s 是髮絲 @type {Record<string, { b?: string, f: string, s?: string }>} */
const PK_HAIR = {
  side: {
    f: 'M33.8 39.5 Q31.2 17.4 48.4 16.8 Q65.2 17.4 62.2 39.5 L60.4 38 Q60.8 31 57.4 27.6 Q48.6 31 41.6 26.6 Q36.2 29.8 35.6 38 Z',
    s: 'M41.4 26 Q43 20.6 50 19.4 M46 27.4 Q51 26.4 55 22.6',
  },
  crew: {
    f: 'M34 37 Q32.4 18.8 48 18.2 Q63.6 18.8 62 37 L60.6 35.4 Q60.2 28.8 56.2 27 Q48 25.2 39.8 27 Q35.8 28.8 35.4 35.4 Z',
    s: 'M41 22.6 Q48 20 55 22.4',
  },
  slick: {
    f: 'M33.6 39 Q31 16.4 49.4 16 Q66 16.8 62.4 39 L60.8 37 Q60 28 52 25.2 Q42.4 24 35.4 37 Z',
    s: 'M38 28 Q42 20.6 51 20 M43 25.8 Q48 21.6 56 23',
  },
  recede: {
    f: 'M33.8 40 Q31.8 24 39.4 20 Q48 16.6 56.6 20 Q64.2 24 62.2 40 L60.4 38 Q60.8 30 56.6 25.4 Q48 21.6 39.4 25.4 Q35.2 30 35.6 38 Z',
    s: 'M40.4 22.8 Q47 19.6 54 21.4',
  },
  young: {
    f: 'M33.8 38.6 Q31 17 48.6 16.4 Q65.4 17 62.2 38.6 L60.6 36.6 Q60 32 58 29.6 L55.6 32.6 L53.4 27.8 L49.4 32.4 L46.6 27.4 L42.6 32 L40.8 28.4 Q36.4 31 35.4 36.6 Z',
    s: 'M41 23.6 Q46 19.4 53 20.2',
  },
  bob: {
    b: 'M31.4 52 Q27.8 16.4 48 15.6 Q68.2 16.4 64.6 52 Q62.6 58.6 56 57 H40 Q33.4 58.6 31.4 52 Z',
    f: 'M34 45 Q32 18.8 48 18.2 Q64 18.8 62 45 Q61.4 34 54.4 26.4 Q46 34 37 36 Q35 39 34 45 Z',
    s: 'M41 23.6 Q46 20 52 20.8 M54.6 25 Q59.8 29 61 36',
  },
  pony: {
    b: 'M56 20 Q72 21 70.6 40 Q70 52 75.4 62 Q65.6 62.6 62.6 51 Q61.4 38 56 20 Z M33.4 40 Q31 17 48 16 Q65 17 62.6 40 Z',
    f: 'M34.4 40.6 Q32 18 48 17.4 Q64 18 61.6 40.6 Q61 33 57.6 28.6 Q52 24.8 46.4 25.6 Q41 32.4 35.8 34.6 Z',
    s: 'M40.6 24 Q45.6 19.8 52 20.4 M66 28 Q68.4 38 68 48',
  },
  bun: {
    b: 'M40.4 15.6 Q41 8.6 48.4 8.6 Q56 8.8 55.8 15.8 Q55.4 20.4 48 20.4 Q40.8 20.2 40.4 15.6 Z M33.4 41 Q31 17.4 48 16.4 Q65 17.4 62.6 41 Z',
    f: 'M34.4 41.6 Q32 18 48 17.4 Q64 18 61.6 41.6 Q61.4 33 57 27.4 Q51.6 31.4 43.4 25.2 Q36.6 30 34.4 41.6 Z',
    s: 'M43.4 12.4 Q48 10 52.6 12.6 M41 23.6 Q46 19.8 53 21',
  },
  long: {
    b: 'M30.4 66 Q27.4 16.4 48 15.6 Q68.6 16.4 65.6 66 Q57.6 70 55 58 H41 Q38.4 70 30.4 66 Z',
    f: 'M34 47 Q31.6 18.4 48 17.8 Q64.4 18.4 62 47 Q61.4 34 56.6 28 Q50.8 23.6 48 25 Q43 32.6 36 35.6 Q34.6 40 34 47 Z',
    s: 'M41 23.8 Q45 20.4 50 20.2 M33 46 Q32.6 55 34.4 62 M63 46 Q63.4 55 61.6 62',
  },
  /** 戴帽子時只露出耳邊的頭髮 */
  capM: { f: 'M34 31 H37.2 L36.4 39.4 L34.8 38.6 Z M62 31 H58.8 L59.6 39.4 L61.2 38.6 Z' },
  capF: {
    b: 'M31.8 52 Q31 34 33 28 H63 Q65 34 64.2 52 Q62 57.4 57 56 H39 Q34 57.4 31.8 52 Z',
    f: 'M34 29 H38.6 Q37 37 35.6 46 Q33.6 38 34 29 Z M62 29 H57.4 Q59 37 60.4 46 Q62.4 38 62 29 Z',
  },
};

/** 帽子 @type {Record<string, (c: string[]) => string>} c：[主色, 暗色, 飾色] */
const PK_HAT = {
  // 勤務小帽
  cap: ([a, b, c]) =>
    pkP('M33.6 31 Q32.4 14.8 48 14.2 Q63.6 14.8 62.4 31 Q48 26.4 33.6 31 Z', a) +
    pkP('M48 14.2 Q63.6 14.8 62.4 31 Q57 28.8 51 28.2 Q54 20 48 14.2 Z', 'rgba(0,0,0,.2)') +
    pkP('M32 31.4 Q48 25.6 64 31.4 Q57.4 35.6 48 35.2 Q38.6 35.6 32 31.4 Z', b) +
    pkL('M34.4 27.4 Q48 22.8 61.6 27.4', c, 1.4),
  // 大盤帽
  peak: ([a, b, c]) =>
    pkP('M29.4 23.4 Q32 13 48 12.4 Q64 13 66.6 23.4 Q58 28 48 27.8 Q38 28 29.4 23.4 Z', a) +
    pkP('M48 12.4 Q64 13 66.6 23.4 Q60 26.8 53 27.6 Q57 18 48 12.4 Z', 'rgba(0,0,0,.14)') +
    pkP('M34.6 25.2 Q48 29.4 61.4 25.2 L61.6 30.6 Q48 34 34.4 30.6 Z', b) +
    pkP('M34 30.6 Q48 34 62 30.6 Q57 37 48 36.8 Q39 37 34 30.6 Z', '#0b1018') +
    pkL('M34.8 29.4 Q48 32.8 61.2 29.4', c, 1.2) +
    '<circle cx="48" cy="22.4" r="3.4" fill="' +
    c +
    '"/><circle cx="48" cy="22.4" r="1.5" fill="' +
    b +
    '"/>',
  // 工程帽、搜救頭盔
  hard: ([a, b, c]) =>
    pkP('M33 30.6 Q32.4 13 48 12.4 Q63.6 13 63 30.6 Q48 27 33 30.6 Z', a) +
    pkP('M48 12.4 Q63.6 13 63 30.6 Q57 29 52 28.6 Q55 19 48 12.4 Z', 'rgba(0,0,0,.14)') +
    pkP('M30.8 31 Q48 25.8 65.2 31 L64.4 34 Q48 29.6 31.6 34 Z', b) +
    pkP('M45.4 12.6 H50.6 L51 28 H45 Z', 'rgba(255,255,255,.28)') +
    pkL('M35 26.4 Q48 22.6 61 26.4', c, 2.2),
};

const PK_TORSO = 'M9 96 L14 73.4 Q16.4 65 27 62 L39.6 57.8 H56.4 L69 62 Q79.6 65 82 73.4 L87 96 Z';
const pkBody = (/** @type {string} */ c) =>
  pkP(PK_TORSO, c) + pkP(PK_TORSO, 'url(#pkSh)') + pkL('M14 73.4 Q16.4 65 27 62 L38 58.4', 'rgba(255,255,255,.2)', 0.9);
/** 襯衫領與領帶 @param {string} col @param {string} tie */
const pkShirtV = (col, tie) =>
  pkP('M39.6 57.4 L48 78 L56.4 57.4 Z', col) +
  (tie
    ? pkP('M45.8 63.4 H50.2 L51.4 67 H44.6 Z', tie) +
      pkP('M45 67 H51 L52.4 82 L48 87 L43.6 82 Z', tie) +
      pkP('M48 67 H51 L52.4 82 L48 87 Z', 'rgba(0,0,0,.2)')
    : '');
const pkCollar = (/** @type {string} */ col) =>
  pkTwo(pkP('M40.6 55.4 L48 63.4 L43 69.4 L36.6 59 Z', col, 'stroke="rgba(15,23,42,.28)" stroke-width="0.6"'));
/** 肩章：n 顆金色梅花 @param {number} n */
const pkEpau = (n) =>
  pkTwo(
    pkP('M16.8 67.4 L30.6 61 L32.6 64.8 L18.6 71.4 Z', '#0e1830', 'stroke="#d9b24c" stroke-width="0.8"') +
      Array.from(
        { length: n },
        (_, i) => '<circle cx="' + (21 + i * 3.6) + '" cy="' + (67.6 - i * 1.7) + '" r="1.15" fill="#f0cc62"/>',
      ).join(''),
  );
/** 服裝：回傳軀幹（在頸子後面）與領口（蓋在頸子前面）兩層 @type {Record<string, (o: any) => [string, string]>} */
const PK_WEAR = {
  // 消防常服：深藍外套、金釦、勳標
  dress: (o) => [
    pkBody(o.c || '#22345e') + pkEpau(o.rank || 3),
    pkShirtV('#f6f8fb', o.tie || '#1f3f8f') +
      (o.knit ? pkTwo(pkP('M38.6 58.6 L35 64 L47 86 L48 80 Z', o.knit)) : '') +
      pkCollar('#ffffff') +
      pkTwo(
        pkP(
          'M37.4 58.6 L30.2 61.6 L33 70 L29.6 72 L47.4 96 H48 V87 L39.4 68 Z',
          o.c2 || '#2c4175',
          'stroke="rgba(8,14,30,.45)" stroke-width="0.7"',
        ),
      ) +
      '<rect x="62" y="74" width="4.4" height="3.4" fill="#d43c3c"/><rect x="66.4" y="74" width="4.4" height="3.4" fill="#f2c94c"/><rect x="70.8" y="74" width="4.4" height="3.4" fill="#3f7fd0"/>' +
      '<circle cx="48.6" cy="92" r="1.4" fill="#f0cc62"/>',
  ],
  // 制服襯衫：淺色襯衫、領帶、肩章
  shirt: (o) => [
    pkBody(o.c || '#dbe6f3') + pkEpau(o.rank || 3),
    pkShirtV(o.c || '#dbe6f3', o.tie || '#22345e') +
      pkCollar(o.c2 || '#eef4fb') +
      pkL('M48 87 V96', 'rgba(15,23,42,.3)', 0.8) +
      '<rect x="60" y="76" width="13" height="11" rx="1" fill="rgba(15,23,42,.07)" stroke="rgba(15,23,42,.22)" stroke-width="0.7"/>' +
      pkL('M60 79.6 H73', 'rgba(15,23,42,.22)', 0.7),
  ],
  // 消防勤務服：立領拉鍊、臂章、反光條
  duty: (o) => [
    pkBody(o.c || '#25324f') +
      pkTwo(
        pkP(
          'M12.8 77 L22.4 74.6 L22.8 84.6 L17 87.4 L11.6 85 Z',
          o.patch || '#b8322a',
          'stroke="#f0cc62" stroke-width="0.8"',
        ),
      ) +
      (o.trim ? pkTwo(pkL('M27 62.4 L24.4 96', o.trim, 1.6)) : ''),
    pkP('M40.4 57 L48 68 L55.6 57 Q48 63 40.4 57 Z', o.tee || '#10182b') +
      pkTwo(
        pkP(
          'M40.4 55 L48 66.4 L42.6 71.4 L36 59.4 Z',
          o.c2 || '#33446b',
          'stroke="rgba(8,14,30,.5)" stroke-width="0.7"',
        ),
      ) +
      pkL('M48 67 V96', 'rgba(8,14,30,.55)', 1.1) +
      '<rect x="59" y="78" width="14" height="11" rx="1" fill="rgba(8,14,30,.22)" stroke="rgba(255,255,255,.13)" stroke-width="0.7"/>',
  ],
  // 背心：裡面是襯衫
  vest: (o) => [
    pkBody(o.under || '#dbe6f3'),
    pkCollar(o.under2 || '#f6f8fb') +
      pkTwo(
        pkP(
          'M37.6 58.4 L25 62.6 Q21.4 78 22 96 H47.6 V80 Z',
          o.c || '#1f5a3d',
          'stroke="' + (o.trim || 'rgba(8,14,30,.4)') + '" stroke-width="1.1"',
        ) + (o.band ? pkP('M22.2 84 H47.6 V88.4 H22 Z', o.band) : ''),
      ) +
      pkP('M48.4 80 L58.4 58.4 L71 62.6 Q74.6 78 74 96 H48.4 Z', 'url(#pkSh)'),
  ],
  // 西裝：平駁領
  suit: (o) => [
    pkBody(o.c || '#3b4658'),
    (o.tie === ''
      ? pkP('M39.6 57.4 L48 80 L56.4 57.4 Z', o.shirt || '#f6f8fb')
      : pkShirtV(o.shirt || '#f6f8fb', o.tie || '#a52a2a')) +
      pkCollar(o.shirt || '#ffffff') +
      pkTwo(
        pkP(
          'M37.4 58.6 L29.6 61.8 L33 70.6 L29 72.6 L47.4 96 H48 V86 L39.4 68 Z',
          o.c2 || '#4b586d',
          'stroke="rgba(8,14,30,.4)" stroke-width="0.7"',
        ),
      ),
  ],
  // 醫師白袍：裡面是刷手服，掛聽診器
  coat: (o) => [
    pkBody('#f3f6fa'),
    pkP('M39.6 57.4 L48 82 L56.4 57.4 Q48 64 39.6 57.4 Z', o.c || '#2b8a8f') +
      pkTwo(
        pkP(
          'M38 58.2 L30.4 61.4 L32.8 71 L29.6 73 L47.2 96 H48 V84 L39.6 67 Z',
          '#ffffff',
          'stroke="#b7c3d1" stroke-width="0.8"',
        ),
      ) +
      pkL('M37.6 59.6 Q33.6 71 38.6 80 M58.4 59.6 Q63 70 59.4 79', '#26324a', 1.7) +
      pkL('M36.4 85 Q36 80.6 38.6 80 Q41.6 80 41.4 85', '#26324a', 1.4) +
      '<circle cx="59.2" cy="82" r="3" fill="#cfd8e3" stroke="#26324a" stroke-width="1.2"/>',
  ],
  // 圓領或立領的便服、工作服
  plain: (o) => [
    pkBody(o.c || '#33415c') + (o.trim ? pkL('M13.4 84 H82.6', o.trim, 4) + pkL('M13.4 84 H82.6', '#fff6d6', 1.2) : ''),
    pkP('M39 57.6 Q48 68.4 57 57.6 L58.6 59.6 Q48 72.4 37.4 59.6 Z', o.c2 || 'rgba(8,14,30,.35)'),
  ],
  // 警察、海巡：立領制服、臂章、胸章
  police: (o) => [
    pkBody(o.c || '#22365f') +
      pkEpau(2) +
      pkTwo(
        pkP('M12.8 77 L22.4 74.6 L22.8 84.6 L17 87.4 L11.6 85 Z', '#2455b8', 'stroke="#f0cc62" stroke-width="0.8"'),
      ),
    pkP('M40.4 57 L48 68 L55.6 57 Q48 63 40.4 57 Z', '#0e1830') +
      pkTwo(
        pkP(
          'M40.4 55 L48 66.4 L42.6 71.4 L36 59.4 Z',
          o.c2 || '#2d4678',
          'stroke="rgba(8,14,30,.5)" stroke-width="0.7"',
        ),
      ) +
      pkL('M48 67 V96', 'rgba(8,14,30,.55)', 1.1) +
      pkP('M66 73 L72 75.4 Q72 83.6 66 86.4 Q60 83.6 60 75.4 Z', '#f0cc62', 'stroke="#8a6a1c" stroke-width="0.8"') +
      '<circle cx="66" cy="79" r="2.3" fill="#1e3a6e"/><rect x="26" y="75" width="13" height="3.4" rx="0.6" fill="#e6edf6"/>',
  ],
};

/** 眉毛（左邊那道，右邊鏡射） @type {Record<string, [string, number]>} */
const PK_BROW = {
  flat: ['M38.8 35.2 L45.2 34.8', 1.7],
  soft: ['M38.8 35.6 Q42 33.4 45.4 34.8', 1.3],
  stern: ['M38.6 33.8 L45.6 35.8', 1.9],
  thick: ['M38.4 35 Q42 33 45.6 34.8', 2.4],
  kind: ['M38.2 35.6 Q41 32.8 45.4 33.6', 1.6],
  worry: ['M38.4 36 Q41.6 34.2 45.4 33.4', 1.5],
};
/** 嘴 @param {string} k @param {string} ln 線條色 @param {boolean} fem */
function pkMouth(k, ln, fem) {
  const lip = fem ? '#b84f4a' : ln;
  if (k === 'grin')
    return (
      pkP('M42.6 47.2 Q48 48.6 53.4 47.2 Q52 52 48 52 Q44 52 42.6 47.2 Z', '#7c2622') +
      pkP('M43.4 47.5 Q48 48.8 52.6 47.5 L52 49.2 Q48 50.2 44 49.2 Z', '#ffffff')
    );
  if (k === 'firm') return pkL('M44 49 Q48 48.2 52 49', lip, 1.4);
  if (k === 'flat') return pkL('M44.2 48.8 H51.8', lip, 1.3);
  if (k === 'smirk') return pkL('M44 49 Q48.6 50 52.6 47.4', lip, 1.4);
  return (
    pkL(k === 'warm' ? 'M43 47.6 Q48 51.8 53 47.6' : 'M43.8 48.2 Q48 50.8 52.2 48.2', lip, 1.5) +
    (fem ? pkL('M46.4 51.6 Q48 52.2 49.6 51.6', 'rgba(184,79,74,.45)', 0.9) : '')
  );
}

/**
 * 頭部（不含後髮與帽子）
 * @param {any} o skin 膚色、face 臉型、hair 髮型、hc 髮色、brow 眉、eye 眼（open／smile／tired）、mouth 嘴、fem 女性、
 *   age 皺紋（1 淡、2 深）、glass 眼鏡色、beard 鬍子（stubble／mus）、hat 帽型、hatC 帽色
 */
function pkHead(o) {
  const sk = PK_SKIN[o.skin] ? o.skin : 'light',
    K = PK_SKIN[sk],
    hc = o.hc || '#231c1b',
    H = PK_HAIR[o.hat ? (o.fem ? 'capF' : 'capM') : o.hair || 'side'] || PK_HAIR.side,
    F = PK_FACE[o.face || 'oval'];
  // 頸、耳、臉（右側暗面）
  let h =
    pkP('M41.4 48 V58 Q48 65 54.6 58 V48 Z', K[1]) +
    pkP('M41.4 51 Q48 61 54.6 51 V55.6 Q48 63 41.4 55.6 Z', 'rgba(70,25,10,.2)') +
    '<ellipse cx="34.6" cy="41" rx="2.5" ry="3.9" fill="' +
    K[0] +
    '"/><ellipse cx="61.4" cy="41" rx="2.5" ry="3.9" fill="' +
    K[1] +
    '"/>' +
    pkL('M34.2 39.4 Q35.6 41 34.6 43', K[1], 0.8) +
    pkP(F, K[0]) +
    pkP(F, 'url(#pkFc)') +
    '<ellipse cx="40.4" cy="45.6" rx="3" ry="1.9" fill="rgba(226,96,84,' +
    (o.fem ? '.24' : '.13') +
    ')"/><ellipse cx="55.6" cy="45.6" rx="3" ry="1.9" fill="rgba(226,96,84,' +
    (o.fem ? '.24' : '.13') +
    ')"/>';
  if (o.beard === 'stubble')
    h += pkP(
      'M36 44 Q37.6 50.4 42.8 54 Q48 57.2 53.2 54 Q58.4 50.4 60 44 Q56.4 47 52.6 46.2 H43.4 Q39.6 47 36 44 Z',
      'rgba(45,45,55,.16)',
    );
  if (o.age)
    h += pkL(
      'M41.8 45.6 Q40.6 47.8 41.4 50 M54.2 45.6 Q55.4 47.8 54.6 50' +
        (o.age > 1
          ? ' M42.4 29.8 Q48 28.8 53.6 29.8 M43.6 32 Q48 31.2 52.4 32 M39.6 43.6 Q42 44.8 44.6 43.8 M56.4 43.6 Q54 44.8 51.4 43.8'
          : ''),
      K[1],
      0.8,
    );
  // 眉、眼、鼻、嘴
  const bw = PK_BROW[o.brow || 'soft'];
  h += pkTwo(pkL(bw[0], o.bc || hc, bw[1] * (o.fem ? 0.8 : 1)));
  if (o.eye === 'smile') h += pkTwo(pkL('M39.4 40.8 Q42.4 37.8 45.4 40.8', '#2a1c18', 1.5));
  else {
    const eye = (/** @type {number} */ x) =>
      '<ellipse cx="' +
      x +
      '" cy="40.2" rx="2.9" ry="2.1" fill="#fbfaf7"/><circle cx="' +
      x +
      '" cy="40.3" r="1.75" fill="#3a2419"/><circle cx="' +
      x +
      '" cy="40.3" r="0.9" fill="#0d0907"/><circle cx="' +
      (x - 0.6) +
      '" cy="39.6" r="0.55" fill="#fff"/>';
    h +=
      eye(42.4) +
      eye(53.6) +
      pkTwo(
        pkL('M39.2 40 Q42 37.2 45.4 39.4', '#241713', o.fem ? 1.4 : 1.1) +
          (o.fem ? pkL('M39.4 39.8 L38 38.8', '#241713', 1) : '') +
          (o.eye === 'tired' ? pkL('M40 43.4 Q42.4 44.4 44.8 43.2', K[1], 0.9) : ''),
      );
  }
  h += pkL('M48.4 40.6 Q46.8 44.4 47.2 45 Q48 45.8 49.6 45.2', K[1], 1);
  if (o.beard === 'mus')
    h += pkP('M42.4 47.6 Q45 45.6 48 46.6 Q51 45.6 53.6 47.6 Q50.6 48.2 48 47.8 Q45.4 48.2 42.4 47.6 Z', o.bc || hc);
  h += pkMouth(o.mouth || 'smile', K[2], !!o.fem);
  // 眼鏡
  if (o.glass)
    h +=
      pkTwo(
        '<rect x="38" y="37" width="8.8" height="6.8" rx="' +
          (o.glassR || 2.4) +
          '" fill="rgba(214,234,255,.16)" stroke="' +
          o.glass +
          '" stroke-width="1.1"/>' +
          pkL('M38 39 L35.4 38.6', o.glass, 0.9),
      ) + pkL('M46.8 39.6 Q48 38.8 49.2 39.6', o.glass, 1.1);
  // 前髮
  h += pkP(H.f, hc) + (o.hat ? '' : pkP(H.f, 'url(#pkSh)'));
  if (!o.hat && H.s) h += pkL(H.s, 'rgba(255,255,255,.22)', 0.9);
  return h;
}

/** 後髮：要畫在身體後面 @param {any} o */
function pkBackHair(o) {
  const H = PK_HAIR[o.hat ? (o.fem ? 'capF' : 'capM') : o.hair || 'side'] || PK_HAIR.side;
  return H.b ? pkP(H.b, o.hc || '#231c1b') + pkP(H.b, 'rgba(0,0,0,.22)') : '';
}

/** 共用漸層：臉的暗面、布料的暗面；每張圖都帶一份，內容相同所以重複也沒關係 */
const PK_DEFS =
  '<linearGradient id="pkFc" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0%" stop-color="#fff" stop-opacity=".2"/><stop offset="50%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#7a3416" stop-opacity=".3"/></linearGradient>' +
  '<linearGradient id="pkSh" x1="0" y1="0" x2="1" y2="0.8"><stop offset="0%" stop-color="#fff" stop-opacity=".1"/><stop offset="45%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".34"/></linearGradient>';

/** 一個人物的完整內容：背景 → 後髮 → 身體 → 頭 → 領口 → 帽子 → 道具 @param {string} id @param {any} o */
function pkArt(id, o) {
  const w = PK_WEAR[o.wear] ? PK_WEAR[o.wear](o.w || {}) : PK_WEAR.duty(o.w || {}),
    g = 'pkB_' + id,
    slim = o.fem ? '<g transform="translate(4.3 0) scale(.91 1)">' : '<g>';
  return (
    '<defs>' +
    PK_DEFS +
    '<radialGradient id="' +
    g +
    '" cx="36%" cy="26%" r="92%"><stop offset="0%" stop-color="' +
    o.bg[0] +
    '"/><stop offset="100%" stop-color="' +
    o.bg[1] +
    '"/></radialGradient></defs><rect width="96" height="96" fill="url(#' +
    g +
    ')"/>' +
    (o.back ? '<g opacity=".62">' + o.back + '</g>' : '') +
    pkBackHair(o) +
    slim +
    w[0] +
    '</g>' +
    pkHead(o) +
    slim +
    w[1] +
    '</g>' +
    (o.hat ? PK_HAT[o.hat](o.hatC) : '') +
    (o.front ? (typeof o.front === 'function' ? o.front(PK_SKIN[o.skin] || PK_SKIN.light) : o.front) : '')
  );
}

/** 只要頭的場合（案件立繪卡）：以頭頂到下巴為準縮放到指定位置 @param {any} o @param {number} x 臉中心 @param {number} y 眼睛高度 @param {number} k 倍率 */
const pkHeadAt = (o, x, y, k) =>
  '<defs>' +
  PK_DEFS +
  '</defs><g transform="translate(' +
  (x - 48 * k) +
  ' ' +
  (y - 40 * k) +
  ') scale(' +
  k +
  ')">' +
  pkBackHair(o) +
  pkHead(o) +
  (o.hat ? PK_HAT[o.hat](o.hatC) : '') +
  '</g>';
