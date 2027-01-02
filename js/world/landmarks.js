// 地標設施：港都車站（地下化）、高鐵左屯站與高架高鐵、碩卵、百貨公司、量販店、學校、88 天際大樓、50 層大樓、農地工廠、
// 軍事基地與兵工廠（管制區，平時不能進入、不會發生一般案件；放大與繪製在 bases.js）。各佔 1～4 格，放在相關分隊附近、臨路的空地
'use strict';
let LMK = [];
const LMKC = new Map(); // LMKC：格 → {m:地標, i}
let THSR = [],
  LMK_NEXT = null; // THSR：高架高鐵經過的格（由高鐵站往北到地圖邊緣）；LMK_NEXT：正在建立的地標案件（makeInc 用來寫地址）
// hid：沒有納管的場所，地圖上看得到鐵皮屋，但不標名稱也不能點選；報案人只會說在田裡
// base：軍事基地，先用這裡的小尺寸佔位，最後再放大（見 bases.js）
const LMK_DEF = [
  {
    k: 'tra',
    n: '港都車站',
    sub: '地下化車站',
    w: 4,
    h: 2,
    at: 'tra',
    near: ['苓和', 0, -9],
    col: '#3f5a74',
    ic: '🚉',
  },
  {
    k: 'hsr',
    n: '高鐵左屯站',
    sub: '高架車站',
    w: 2,
    h: 4,
    at: 'hsr',
    near: ['左屯', 2, -4],
    col: '#c8732c',
    ic: '🚄',
  },
  {
    k: 'dome',
    n: '港都碩卵',
    sub: '室內體育館',
    w: 3,
    h: 2,
    at: 'dome',
    near: ['左屯', 0, 5],
    col: '#6a7480',
    ic: '🏟',
  },
  { k: 'dept', n: '百貨公司', sub: '瀚森百貨', w: 1, h: 1, near: ['苓和', 3, 2], col: '#7a4a6a', ic: '🛍' },
  { k: 'dept', n: '百貨公司', sub: '萌世代', w: 2, h: 1, near: ['前津', -2, 3], col: '#7a4a6a', ic: '🛍' },
  { k: 'mart', n: '量販店', sub: '', w: 1, h: 1, near: ['鳳岡', -3, 2], col: '#2f6a5a', ic: '🛒' },
  { k: 'mart', n: '量販店', sub: '', w: 1, h: 1, near: ['鼓嶺', 3, 3], col: '#2f6a5a', ic: '🛒' },
  { k: 'edu', n: '國中', sub: '', w: 2, h: 1, near: ['楠林', -4, 4], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '高中', sub: '', w: 2, h: 1, near: ['前津', 4, -3], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '國小', sub: '', w: 1, h: 1, near: ['鳳岡', 3, -3], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '國小', sub: '', w: 1, h: 1, near: ['小澳', -3, -2], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '國小', sub: '', w: 1, h: 1, near: ['左屯', 4, 2], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '國中', sub: '', w: 2, h: 1, near: ['鼓嶺', -2, -4], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '高中', sub: '', w: 2, h: 1, near: ['苓和', -4, 4], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '國小', sub: '', w: 1, h: 1, near: ['岡原', 2, 3], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '大學', sub: '', w: 4, h: 3, at: 'univ', near: ['楠林', 5, -4], col: '#5a6a3a', ic: '🎓' },
  // 市區與山區交界（山坡郊區）：澄碧湖、遊樂園、燕坪的大學
  {
    k: 'lake',
    n: '澄碧湖',
    sub: '風景區',
    w: 10,
    h: 8,
    near: ['港都長青', 5, -2],
    at: 'cheng',
    nearH: 1,
    col: '#2a5a6a',
    ic: '🌊',
    br: 1,
  },
  // 市區湖泊：銀獅湖（三榮，一格）、荷池潭（左屯，兩格，湖上有龍虎塔）
  {
    k: 'lake',
    n: '銀獅湖',
    sub: '湖泊公園',
    w: 2,
    h: 1,
    near: ['港醫附設醫院', 2, -4],
    at: 'silver',
    nearH: 1,
    col: '#2a5a6a',
    ic: '🌊',
  },
  {
    k: 'lake',
    n: '荷池潭',
    sub: '風景區',
    w: 4,
    h: 4,
    at: 'lotus',
    near: ['左屯', -1, -3],
    col: '#2a5a6a',
    ic: '🌊',
    pag: 1,
  },
  {
    k: 'amuse',
    n: '遊樂園',
    sub: '主題樂園',
    w: 8,
    h: 3,
    near: ['港都長青', 16, -14],
    nearH: 1,
    any: 1,
    hill: 1,
    col: '#7a4a8a',
    ic: '🎡',
  },
  { k: 'edu', n: '大學', sub: '燕坪校區', w: 2, h: 1, near: ['燕坪', 3, -3], col: '#5a6a3a', ic: '🎓' },
  { k: 'edu', n: '國中', sub: '', w: 1, h: 1, near: ['大埕', 2, 2], col: '#5a6a3a', ic: '🏫' },
  { k: 'edu', n: '國小', sub: '', w: 1, h: 1, near: ['旗峰', 2, 2], any: 1, col: '#5a6a3a', ic: '🏫' },
  { k: 'dept', n: '百貨公司', sub: '大圓百', w: 1, h: 1, near: ['苓和', -2, -2], col: '#7a4a6a', ic: '🛍' },
  { k: 'dept', n: '百貨公司', sub: '星光三悅', w: 1, h: 1, near: ['苓和', 5, -3], col: '#7a4a6a', ic: '🛍' },
  { k: 'dept', n: '百貨公司', sub: '瀚森碩卵', w: 1, h: 1, near: ['左屯', 2, 7], col: '#7a4a6a', ic: '🛍' },
  { k: 't85', n: '88 天際大樓', sub: '超高層', w: 1, h: 1, near: ['苓和', -3, 6], col: '#8a6a3a', ic: '🏙' },
  { k: 't50', n: '50 層大樓', sub: '', w: 1, h: 1, near: ['前津', 3, -6], col: '#6a5a4a', ic: '🏢' },
  { k: 't50', n: '50 層大樓', sub: '', w: 1, h: 1, near: ['鼓嶺', 4, -2], col: '#6a5a4a', ic: '🏢' },
  { k: 'farm', n: '農地工廠', hid: 1, sub: '', w: 1, h: 1, near: ['路田', 4, 4], any: 1, col: '#5a5a4a', ic: '🏭' },
  { k: 'farm', n: '農地工廠', hid: 1, sub: '', w: 2, h: 1, near: ['湖濱', -3, 3], any: 1, col: '#5a5a4a', ic: '🏭' },
  { k: 'farm', n: '農地工廠', hid: 1, sub: '', w: 1, h: 1, near: ['大榕', 4, -3], any: 1, col: '#5a5a4a', ic: '🏭' },
  { k: 'farm', n: '農地工廠', hid: 1, sub: '', w: 2, h: 1, near: ['仁和', 5, -2], any: 1, col: '#5a5a4a', ic: '🏭' },
  { k: 'farm', n: '農地工廠', hid: 1, sub: '', w: 1, h: 1, near: ['林港', -6, -4], any: 1, col: '#5a5a4a', ic: '🏭' },
  { k: 'farm', n: '農地工廠', hid: 1, sub: '', w: 1, h: 1, near: ['阿荷', 3, 3], any: 1, col: '#5a5a4a', ic: '🏭' },
  {
    k: 'mil',
    n: '左屯海軍基地',
    base: 'navy',
    sub: '管制區',
    w: 18,
    h: 11,
    at: 'navy',
    near: ['左屯', -16, 0],
    any: 1,
    fill: 6, // 西側六欄是港池
    parts: [['海軍陸戰隊基地', 12, 5.5]],
    col: '#3a4a3a',
    ic: '⚓',
  },
  {
    k: 'afb',
    n: '岡原空軍基地',
    base: 'afb',
    sub: '管制區',
    w: 26,
    h: 9,
    at: 'afb',
    parts: [['空軍官校', 20.2, 4.5]],
    near: ['岡原', -4, -7],
    any: 1,
    col: '#3a4a3a',
    ic: '✈',
  },
  {
    k: 'mil',
    n: '陸軍官校',
    base: 'army',
    sub: '管制區',
    w: 8,
    h: 6,
    at: 'army',
    near: ['鳳岡', 4, 4],
    any: 1,
    col: '#3a4a3a',
    ic: '🪖',
  },
  {
    k: 'beach',
    n: '旗洲海水浴場',
    sub: '沙灘',
    w: 1,
    h: 3,
    near: ['旗洲', -3, 0],
    any: 1,
    sea: 1,
    side: 'w',
    col: '#b8a070',
    ic: '🏖',
  },
  {
    k: 'arms',
    n: '兵工廠',
    base: 'arms',
    sub: '管制區',
    w: 2,
    h: 2,
    near: ['大埕', 6, 4],
    any: 1,
    col: '#4a3a2a',
    ic: '💥',
  },
  // 新地標一律加在最後：依序找空地，插在中間會讓舊存檔的其他地標換位置
  { k: 'polhq', n: '港都市政府警察局', sub: '局本部', w: 2, h: 2, near: ['前津', 1, 1], col: '#1d4ed8', ic: '👮' },
  { k: 'city', n: '港都市政府', sub: '市政大樓', w: 2, h: 2, near: ['苓和', 1, -1], col: '#8a6a2a', ic: '🏛' },
  { k: 'council', n: '港都市議會', sub: '', w: 2, h: 2, near: ['鳳岡', 1, -1], col: '#6b3fa0', ic: '🗳' },
  {
    k: 'power',
    n: '臨海發電廠',
    sub: '火力電廠',
    w: 7,
    h: 5,
    near: ['林港', -40, 0],
    at: 'power',
    any: 1,
    col: '#5a4a3a',
    ic: '🔌',
  },
  // pos：直接指定位置（市區座標，格）；dock：要同時臨水又臨路
  {
    k: 'stad',
    n: '港都主場館',
    sub: '大型體育場',
    w: 5,
    h: 4,
    near: ['左屯', 8, -8],
    at: 'stad',
    col: '#3a5a4a',
    ic: '🏟',
  },
  {
    k: 'hot',
    n: '寶萊溫泉區',
    sub: '溫泉旅館',
    w: 4,
    h: 2,
    near: ['六溪', 0, 0],
    pos: [186, -13],
    any: 1,
    hill: 1,
    col: '#8a4a3a',
    ic: '♨',
  },
  {
    k: 'zoo',
    n: '鼓嶺山動物園',
    sub: '',
    w: 4,
    h: 3,
    near: ['鼓嶺', 0, 0],
    pos: [14, 62],
    any: 1,
    hill: 1,
    col: '#4a6a2a',
    ic: '🐘',
  },
  {
    k: 'light',
    n: '旗后燈塔',
    sub: '',
    w: 1,
    h: 1,
    near: ['旗洲', 0, 0],
    pos: [4, 76],
    any: 1,
    dock: 1,
    col: '#8a8a8a',
    ic: '🗼',
  },
  {
    k: 'ferry',
    n: '旗后渡輪站',
    sub: '',
    w: 1,
    h: 2,
    near: ['旗洲', 0, 0],
    pos: [7, 82],
    any: 1,
    dock: 1,
    col: '#2a5a8a',
    ic: '⛴',
  },
  {
    k: 'ferry',
    n: '鼓嶺渡輪站',
    sub: '',
    w: 1,
    h: 2,
    near: ['鼓嶺', 0, 0],
    pos: [12, 85],
    any: 1,
    dock: 1,
    col: '#2a5a8a',
    ic: '⛴',
  },
  // 海巡署南部分署：碼頭往港內填出去，巡防艇直接靠在西側（fill：可以填海、不轉向，最西一排留作船席水面）
  {
    k: 'cga',
    n: '海巡署南部分署',
    sub: '',
    w: 3,
    h: 4,
    near: ['前津', 0, 0],
    pos: [29.5, 109],
    any: 1,
    dock: 1,
    fill: 1,
    col: '#2a6a9a',
    ic: '⚓',
  },
  {
    k: 'budd',
    n: '大佛園區',
    sub: '宗教園區',
    w: 4,
    h: 4,
    near: ['大榕', 0, 0],
    pos: [158, 113],
    any: 1,
    hill: 1,
    col: '#8a6a2a',
    ic: '🛕',
  },
  {
    k: 'mud',
    n: '田埔泥火山',
    sub: '自然公園',
    w: 3,
    h: 2,
    near: ['田埔', 0, 0],
    pos: [101, -39],
    any: 1,
    hill: 1,
    col: '#6a6a62',
    ic: '🌋',
  },
  {
    k: 'arts',
    n: '偉武營藝文中心',
    sub: '國家級劇場與都會公園',
    w: 6,
    h: 6,
    at: 'arts',
    near: ['鳳岡', -3, -5],
    col: '#6a8a5a',
    ic: '🎭',
  },
  // 衛生局：和勝璇醫院、民生醫院同一個街廓，位置由醫院那邊先留好（annex）
  {
    k: 'doh',
    n: '港都市政府衛生局',
    sub: '',
    w: 2,
    h: 1,
    near: ['左屯', 0, 0],
    annex: 1,
    col: '#0f766e',
    ic: '⚕',
  },
];
const lmkAt = (x, y) => LMKC.get(K(x, y));
function placeLandmarks() {
  LMK = [];
  LMKC.clear();
  THSR = [];
  // any：鄉間農地或魚塭也可（農地工廠、軍事基地）；用地改為建地
  // sea：沙灘，要臨海（不需臨路），港區、魚塭也可
  let hill = 0,
    any = 0,
    sea = 0,
    dock = 0,
    fill = 0,
    at = '';
  const was = new Map(); // 佔位前的地形，基地搬大之後要還原
  const land = (x, y) => {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return false;
    const k = K(x, y);
    return (
      !RD[k] &&
      !HWL[k] &&
      !HG[k] &&
      (TR[k] === 0 ||
        (any && (TR[k] === 5 || TR[k] === 6)) ||
        ((sea || dock || fill) && TR[k] === 3) ||
        (fill && TR[k] === 1 && !RIVS.has(k)) ||
        (hill && TR[k] === 2)) &&
      (at || !held(x, y)) &&
      !inFacility(x, y) &&
      !LMKC.has(k)
    );
  };
  /** 共構在保留地裡、已經先蓋好的醫院與它的車道：基地範圍含括它，但不佔那幾格 */
  const kept = (x, y) => !!at && held(x, y) && (inFacility(x, y) || RD[K(x, y)] > 0);
  const road = (x, y) => {
    if (sea) return x >= 0 && y >= 0 && x < N && y < N && TR[K(x, y)] === 1;
    const r = cls(x, y);
    return r === 1 || r === 2 || r === 3;
  };
  for (const d of LMK_DEF) {
    if (d.annex) {
      // 蓋城時已經留好地（HNEAR 的 annex），從醫院名單移到地標
      const i = HOSP.findIndex((z) => z.annex && z.n === d.n);
      if (i < 0) continue;
      const [o] = HOSP.splice(i, 1);
      const m = Object.assign({}, d, { x0: o.p[0], y0: o.p[1], w: o.w, h: o.h, cells: o.cells });
      m.p = [m.x0 + (m.w - 1) / 2, m.y0 + (m.h - 1) / 2];
      m.cells.forEach(([x, y]) => LMKC.set(K(x, y), { m, i: x - m.x0, j: y - m.y0 }));
      LMK.push(m);
      continue;
    }
    const s = d.nearH ? HOSP.find((z) => z.n === d.near[0]) : SPOT.find((z) => z.n === d.near[0]);
    if (!s || !s.p) continue;
    any = d.any ? 1 : 0;
    hill = d.hill ? 1 : 0;
    sea = d.sea ? 1 : 0;
    dock = d.dock ? 1 : 0;
    fill = d.fill || 0;
    at = d.at || '';
    const org = d.at ? [HOLD[d.at][0] + d.w / 2, HOLD[d.at][1] + d.h / 2] : d.pos;
    const cx = org ? OX + org[0] : s.p[0] + d.near[1],
      cy = org ? OY + org[1] : s.p[1] + d.near[2];
    let best = null,
      bd = 1e9;
    for (const [W, H] of d.w === d.h || d.at || d.fill
      ? [[d.w, d.h]]
      : [
          [d.w, d.h],
          [d.h, d.w],
        ])
      for (let x0 = Math.round(cx) - Math.max(12, W); x0 <= cx + 12; x0++)
        for (let y0 = Math.round(cy) - Math.max(12, H); y0 <= cy + 12; y0++) {
          const dd = Math.hypot(x0 + W / 2 - cx, y0 + H / 2 - cy);
          if (dd >= bd) continue;
          let ok = true;
          for (let i = 0; i < W && ok; i++)
            for (let j = 0; j < H; j++)
              if (!land(x0 + i, y0 + j) && !kept(x0 + i, y0 + j)) {
                ok = false;
                break;
              }
          if (!ok) continue;
          let rd = 0;
          if (d.side === 'w') {
            for (let j = 0; j < H; j++) if (road(x0 - 1, y0 + j)) rd++;
          } // 沙灘面向西邊的海
          else {
            for (let i = 0; i < W; i++) {
              if (road(x0 + i, y0 - 1)) rd++;
              if (road(x0 + i, y0 + H)) rd++;
            }
            for (let j = 0; j < H; j++) {
              if (road(x0 - 1, y0 + j)) rd++;
              if (road(x0 + W, y0 + j)) rd++;
            }
          }
          if (!rd) continue;
          if (dock) {
            let wet = 0;
            for (let i = -1; i <= W; i++) for (let j = -1; j <= H; j++) if (ter(x0 + i, y0 + j) === 1) wet++;
            if (!wet) continue;
          }
          bd = dd;
          best = { x0, y0, w: W, h: H };
        }
    if (!best) continue;
    /** @type {any} */
    const m = Object.assign({}, d, best, { cells: [] });
    m.p = [best.x0 + (best.w - 1) / 2, best.y0 + (best.h - 1) / 2];
    for (let i = 0; i < best.w; i++)
      for (let j = 0; j < best.h; j++) {
        const x = best.x0 + i,
          y = best.y0 + j;
        if (kept(x, y)) continue;
        m.cells.push([x, y]);
        LMKC.set(K(x, y), { m, i, j });
        was.set(K(x, y), TR[K(x, y)]);
        if (i < fill) (m.wet = m.wet || new Set()).add(K(x, y));
        TR[K(x, y)] = i < fill ? 1 : 0;
      }
    LMK.push(m);
  }
  baseGrow(was);
  // 高架高鐵：由高鐵站往北延伸到地圖邊緣（高架，不影響地面道路）
  const h = LMK.find((m) => m.k === 'hsr');
  if (h) {
    let x = h.x0 + Math.floor(h.w / 2);
    for (let y = h.y0 - 1; y >= 0; y--) {
      if (y < h.y0 - 6 && y % 9 === 0 && x > h.x0 - 6) x--;
      THSR.push([x, y]);
    }
  }
}
// 地標專屬案件：抽到的案類若適合某類地標，約三成機率改發生在該地標（地址寫地標名稱）；學校見 data/schools.js
const LMK_KIND = {
  beach: ['drown', 'heat', 'faint', 'sport', 'mob', 'jelly', 'shoremoto', 'shorebody'],
  t85: ['skyscraper', 'lift', 'ems', 'faint'],
  t50: ['skyscraper', 'lift', 'ems'],
  farm: ['farmfire', 'machine', 'fall', 'stuck'],
  tra: ['train', 'crowd', 'smoke', 'faint', 'ems', 'lonewolf', 'hazmat', 'terror', 'escalator'],
  hsr: ['train', 'crowd', 'faint', 'ems', 'hazmat', 'hsrmed', 'escalator'],
  dome: ['crowd', 'mci', 'terror', 'heat', 'faint', 'sport', 'ems'],
  dept: ['deptfire', 'lift', 'crowd', 'faint', 'smoke', 'escalator'],
  mart: ['deptfire', 'lift', 'faint', 'choke', 'carfire', 'escalator'],
  power: ['majorind', 'elec', 'electro', 'machine', 'fall', 'burn', 'chem'],
  stad: ['crowd', 'mci', 'terror', 'heat', 'faint', 'sport', 'fireworks', 'roadrace'],
  hot: ['co', 'slide', 'heat', 'homefall', 'gas', 'hotspring'],
  zoo: ['animal', 'dogbite', 'snake', 'bee', 'heat'],
  ferry: ['mob', 'drown', 'crowd', 'moto'],
  light: ['fishing', 'mob', 'shoremoto'],
  cga: ['mob', 'ship', 'drown', 'heat'],
  budd: ['crowd', 'joss', 'heat', 'buscrash'],
  mud: ['grassfire', 'stuck', 'gas'],
  arts: ['crowd', 'faint', 'lift', 'smoke', 'heat', 'sport', 'ems'],
};
/** 抽到這類場所後真的在那裡成案的比例：地點偏遠或本來就少見的，多半還是發生在別的地方（學校見 EDU_P） */
const LMK_P = { power: 0.5, hot: 0.4, zoo: 0.5, ferry: 0.6, light: 0.4, cga: 0.3, budd: 0.5, mud: 0.3 };
/** 地址用的名稱：學校與量販店有好幾間，加上地區（鳳岡國小） */
const lmkName = (m) => (m.sub ? m.n + '（' + m.sub + '）' : m.k === 'edu' || m.k === 'mart' ? m.near[0] + m.n : m.n);
function lmkFor(k) {
  const ms = LMK.filter(
    (m) => lmkKinds(m).includes(k) && (m.k !== 'edu' || schoolOpen(m)) && !S.inc.some((i) => i.lm === m.n + m.x0),
  );
  return ms.length ? pick(ms) : null;
}
function lmkSpawn(k, force) {
  const m = (force || rng() < 0.35) && lmkFor(k);
  const p = m && (m.k === 'edu' ? EDU_P : LMK_P[m.k]);
  if (!m || (p && !force && rng() >= p)) return null;
  return lmkPut(m, k);
}
/** 在指定的地標成案 @param {any} m @param {string} k @param {any} [ov] 指定的報案內容等（見 makeInc） @param {number[][]} [cells] 只用這幾格 */
function lmkPut(m, k, ov, cells) {
  const cc = pick(cells || (m.wet ? m.cells.filter((q) => !m.wet.has(K(q[0], q[1]))) : m.cells)),
    aa = nbRoad(cc[0], cc[1]) || m.cells.map((q) => nbRoad(q[0], q[1])).find(Boolean);
  if (!aa) return null;
  LMK_NEXT = m;
  let inc;
  try {
    inc = makeInc(k, cc, aa, zoneOf(cc[0], cc[1]), true, { ax: aa[0], ay: aa[1] }, ov);
  } finally {
    LMK_NEXT = null;
  }
  if (!inc) return null;
  inc.lm = m.n + m.x0;
  if (k === 'deptfire' && m.k === 'mart') inc.nm = '量販店火警';
  if (m.k === 't85' || m.k === 't50') {
    inc.tfl = m.k === 't85' ? [20, 24] : [15, 17];
    inc.nm = KIND[k].n + '（' + m.n + '）';
  } // 戰術畫面的樓層數（模擬範圍）
  if (m.k === 'tra' && k === 'smoke') inc.nm = '地下車站濃煙';
  venueSpawn(inc, m);
  return inc;
}
