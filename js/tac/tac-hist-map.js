// @ts-check
// 戰術指揮：歷史性案件 8x8 雙環交通空間沙盤（2~4格作業區＋雙環幹道與封路地形＋10 處環繞可運用空間與案類專屬地標＋真實醫院出口）、
// 手拉站點配置（含第二醫療站／家屬等候區／降落場）、分層消救／救護／雙後送動線與路口交警義交交管、隨時間與申請制警力增援、門口二次檢傷與後送排程
'use strict';

const TAC_HIST_COLS = 8;
const TAC_HIST_ROWS = 8;

// 周邊可運用空間原型（固定參數：空間大小、曝光度、出入口數量、室內抗煙、可接受設置）
const TAC_HIST_SPACES = {
  school: {
    ty: 'school',
    n: '鄰近學校操場',
    ic: '🏟',
    size: 3,
    exposure: 'mid',
    exits: 3,
    indoor: 0,
    accepts: ['icp', 'treat', 'treat2', 'rehab', 'stage', 'air', 'media', 'family', 'lz'],
    perk: '開闊容納 3 站，適合聯合設站、集結或直升機降落場',
    col: '#1e3a2f',
  },
  parking: {
    ty: 'parking',
    n: '外圍平面停車場',
    ic: '🅿',
    size: 3,
    exposure: 'mid',
    exits: 2,
    indoor: 0,
    accepts: ['stage', 'treat', 'treat2', 'air', 'icp', 'rehab', 'lz'],
    perk: '大車迴轉容易，集結、醫療、輜重與降落場皆順暢',
    col: '#262b35',
  },
  plaza: {
    ty: 'plaza',
    n: '社區市民廣場',
    ic: '🏛',
    size: 2,
    exposure: 'high',
    exits: 4,
    indoor: 0,
    accepts: ['media', 'icp', 'treat', 'treat2', 'rehab', 'stage', 'lz'],
    perk: '高曝光適合聯訪或開闊降落（4 出口須警力圍管）',
    col: '#2b2d38',
  },
  clinic: {
    ty: 'clinic',
    n: '協力診所騎樓',
    ic: '🏥',
    size: 1,
    exposure: 'low',
    exits: 1,
    indoor: 1,
    accepts: ['treat', 'treat2', 'rehab', 'family'],
    perk: '室內空調＋診療床醫材支援（穩傷 +20%、抗下風煙）',
    col: '#193545',
  },
  shop: {
    ty: 'shop',
    n: '友善店家／超商',
    ic: '🏪',
    size: 1,
    exposure: 'mid',
    exits: 2,
    indoor: 1,
    accepts: ['rehab', 'icp', 'media', 'family'],
    perk: '室內冷氣座位與飲水補給（照護恢復 +15%）',
    col: '#332822',
  },
  hall: {
    ty: 'hall',
    n: '社區活動中心',
    ic: '🏢',
    size: 2,
    exposure: 'low',
    exits: 2,
    indoor: 1,
    accepts: ['icp', 'treat', 'treat2', 'rehab', 'morgue', 'family'],
    perk: '室內寬敞隱蔽，抗煙且最適合指揮／醫療／家屬等候區',
    col: '#242c3b',
  },
  park: {
    ty: 'park',
    n: '鄰里公園空地',
    ic: '🌳',
    size: 2,
    exposure: 'mid',
    exits: 3,
    indoor: 0,
    accepts: ['treat', 'treat2', 'rehab', 'media', 'icp', 'morgue', 'family'],
    perk: '綠地樹蔭好搭帳篷與涼亭輪休（3 出口須留意圍觀）',
    col: '#1a3326',
  },
  underpass: {
    ty: 'underpass',
    n: '橋下／巷內隱蔽地',
    ic: '🛡',
    size: 1,
    exposure: 'low',
    exits: 1,
    indoor: 1,
    accepts: ['morgue', 'air', 'stage'],
    perk: '單一出口低曝光，最適合遺體暫置或氣瓶輜重區',
    col: '#23232a',
  },
  // ===== 案類專屬特殊地標空間 =====
  substation: {
    ty: 'substation',
    n: '變電所前空地',
    ic: '⚡',
    size: 2,
    exposure: 'low',
    exits: 1,
    indoor: 0,
    special: 1,
    accepts: ['air', 'stage', 'morgue', 'icp'],
    perk: '專屬地標：單一出口好管制，鄰近軸線利氣瓶輜重整備',
    col: '#2b2938',
  },
  stationhall: {
    ty: 'stationhall',
    n: '車站大廳／站前坪',
    ic: '🚉',
    size: 3,
    exposure: 'mid',
    exits: 3,
    indoor: 1,
    special: 1,
    accepts: ['icp', 'treat', 'treat2', 'rehab', 'family', 'media'],
    perk: '專屬地標：室內寬敞空調大廳，極適合大型醫療站與家屬等候',
    col: '#1f3042',
  },
  mrtplaza: {
    ty: 'mrtplaza',
    n: '捷運站出入口廣場',
    ic: '🚇',
    size: 2,
    exposure: 'high',
    exits: 3,
    indoor: 0,
    special: 1,
    accepts: ['media', 'icp', 'stage', 'treat', 'treat2', 'family'],
    perk: '專屬地標：大眾運輸樞紐，志工報到加速且高曝光利聯訪',
    col: '#262e3d',
  },
  stadium: {
    ty: 'stadium',
    n: '體育館戶外前坪',
    ic: '🏟',
    size: 3,
    exposure: 'mid',
    exits: 2,
    indoor: 0,
    special: 1,
    accepts: ['lz', 'stage', 'treat', 'treat2', 'rehab', 'icp', 'air'],
    perk: '專屬地標：大面積無障礙硬鋪面，最適合直升機降落場與集結',
    col: '#1e3534',
  },
  containeryard: {
    ty: 'containeryard',
    n: '工業貨櫃調度場',
    ic: '🏗',
    size: 3,
    exposure: 'low',
    exits: 2,
    indoor: 0,
    special: 1,
    accepts: ['air', 'stage', 'lz', 'icp', 'morgue'],
    perk: '專屬地標：重車硬地可設大型空壓輜重與降落場，低曝光',
    col: '#2a2a2f',
  },
  pier: {
    ty: 'pier',
    n: '碼頭貨坪／跑道側坪',
    ic: '⚓',
    size: 3,
    exposure: 'mid',
    exits: 2,
    indoor: 0,
    special: 1,
    accepts: ['lz', 'stage', 'air', 'treat', 'treat2', 'icp'],
    perk: '專屬地標：臨空域淨空無高樓遮蔽，直升機起降效率最佳',
    col: '#1a2f3a',
  },
  terminal: {
    ty: 'terminal',
    n: '航廈／港務旅客大廳',
    ic: '🛫',
    size: 2,
    exposure: 'low',
    exits: 2,
    indoor: 1,
    special: 1,
    accepts: ['family', 'treat', 'treat2', 'rehab', 'icp', 'media'],
    perk: '專屬地標：完善空調與廣播系統，家屬安撫與穩傷加成',
    col: '#1d2d40',
  },
  overpass: {
    ty: 'overpass',
    n: '高架橋下整備坪',
    ic: '🌉',
    size: 2,
    exposure: 'low',
    exits: 2,
    indoor: 1,
    special: 1,
    accepts: ['air', 'stage', 'rehab', 'morgue'],
    perk: '專屬地標：遮風避雨又隱蔽，輜重整備與輪休抗煙害',
    col: '#242730',
  },
};

// 依案類配置專屬封路地形與特殊地標空間（8x8 內環中段封路，保留外環替代道與雙醫療分流解法）
const TAC_HIST_SPECIAL = {
  gasblast: {
    blocked: [
      { gx: 2, gy: 3, why: '箱涵塌陷封路' },
      { gx: 5, gy: 4, why: '路面隆起阻斷' },
    ],
    spaces: ['substation', 'mrtplaza'],
  },
  derail: {
    blocked: [
      { gx: 2, gy: 4, why: '鐵道平交道封閉' },
      { gx: 5, gy: 3, why: '電車線垂落封鎖' },
    ],
    spaces: ['stationhall', 'overpass'],
  },
  airlanding: {
    blocked: [{ gx: 3, gy: 2, why: '跑道泡沫警戒封路' }],
    spaces: ['pier', 'terminal'],
  },
  maritime: {
    blocked: [{ gx: 4, gy: 5, why: '港區管制閘門封閉' }],
    spaces: ['pier', 'terminal'],
  },
  majorind: {
    blocked: [{ gx: 5, gy: 3, why: '化災毒氣警戒封路' }],
    spaces: ['containeryard', 'overpass'],
  },
  subchem: {
    blocked: [{ gx: 5, gy: 3, why: '毒化物外洩封鎖' }],
    spaces: ['containeryard', 'mrtplaza'],
  },
  tanker: {
    blocked: [{ gx: 2, gy: 3, why: '油氣警戒道路封閉' }],
    spaces: ['containeryard', 'overpass'],
  },
  terror: {
    blocked: [{ gx: 3, gy: 5, why: '特勤反恐警戒封鎖' }],
    spaces: ['mrtplaza', 'stadium'],
  },
  crowd: {
    blocked: [{ gx: 3, gy: 5, why: '人潮疏散交通管制' }],
    spaces: ['mrtplaza', 'stadium'],
  },
  stampede: {
    blocked: [{ gx: 3, gy: 5, why: '踩踏區封鎖淨空' }],
    spaces: ['mrtplaza', 'stadium'],
  },
  collapse: {
    blocked: [{ gx: 2, gy: 3, why: '瓦礫墜落封路' }],
    spaces: ['stadium', 'overpass'],
  },
  tunnel: {
    blocked: [{ gx: 3, gy: 2, why: '隧道口濃煙封閉' }],
    spaces: ['overpass', 'stadium'],
  },
  buscrash: {
    blocked: [{ gx: 2, gy: 3, why: '匝道事故封閉' }],
    spaces: ['overpass', 'stadium'],
  },
};

// 總指揮總覽可手拉設置的 10 種戰區站點定義（含雙封路案件可分流之第二醫療站）
const TAC_HIST_STNS = [
  { k: 'icp', ic: '🚩', n: '指揮站', sh: '指揮', col: '#38bdf8', desc: '統籌各分區作業效率 +15%、提供幕僚與警力管制' },
  {
    k: 'treat',
    ic: '🩺',
    n: '主醫療站①',
    sh: '醫療①',
    col: '#10b981',
    desc: '主要檢傷與照護醫療站（門口二次檢傷＋紅黃綠分區醫療官＋後送排程）',
  },
  {
    k: 'treat2',
    ic: '🏥',
    n: '第二醫療站②',
    sh: '醫療②',
    col: '#14b8a6',
    desc: '雙封路或大傷案件可增設第二醫療站，分流檢傷並搭配第二條出場後送動線',
  },
  {
    k: 'rehab',
    ic: '🥤',
    n: '後勤照護區',
    sh: '照護',
    col: '#34d399',
    desc: '提供各分區人員編組輪休降溫與補水（依開設場地呈現不同設施）',
  },
  {
    k: 'stage',
    ic: '🅿',
    n: '待命集結區',
    sh: '集結',
    col: '#f59e0b',
    desc: '消救與救護增援車輛、義消／鳳凰志工統一報到整備與接駁樞紐',
  },
  {
    k: 'air',
    ic: '📦',
    n: '氣瓶暨輜重區',
    sh: '輜重',
    col: '#60a5fa',
    desc: '複合空壓灌充與全戰區輜重搬運樞紐，須搬運補給至醫療／照護／作業區（不可離太遠）',
  },
  {
    k: 'media',
    ic: '🎙',
    n: '聯訪處',
    sh: '聯訪',
    col: '#a78bfa',
    desc: '高曝光空間發布災情並即時應對突發媒體事件（須與遺體區分離）',
  },
  {
    k: 'morgue',
    ic: '🕯',
    n: '遺體暫置處',
    sh: '遺體',
    col: '#94a3b8',
    desc: '低曝光隱蔽安置罹難者（高曝光會引發媒體爭議）',
  },
  {
    k: 'family',
    ic: '👪',
    n: '家屬等候區',
    sh: '家屬',
    col: '#f472b6',
    desc: '低曝光／室內安撫焦急家屬並核對失聯名單，避免家屬闖入醫療站干擾檢傷',
  },
  {
    k: 'lz',
    ic: '🚁',
    n: '降落場',
    sh: '降落',
    col: '#22d3ee',
    desc: '僅限開闊大空間；警力淨空後可呼叫直升機執行重症空運後送或緊急空投補給',
  },
];

const TAC_HIST_EXP_N = { low: '低', mid: '中', high: '高' };

function tacHistStnMeta(k) {
  return TAC_HIST_STNS.find((x) => x.k === k) || null;
}

// 8x8 格網中，某格相對於中央核心(3..4, 3..4)的方位（供既有風向與側別連動）
function tacHistCellSide(gx, gy) {
  if (gy <= 2) return 'n';
  if (gy >= 5) return 's';
  if (gx <= 2) return 'w';
  return 'e';
}

// 8x8 雙環交通路網幾何判斷（含內環警戒道、8 條聯外幹道與 4 段外環替代道）
function tacHistIsRoadBase(gx, gy) {
  if (gx < 0 || gy < 0 || gx >= TAC_HIST_COLS || gy >= TAC_HIST_ROWS) return false;
  // 雙縱向與雙橫向聯外幹道（貫穿全圖形成井字主幹與內環）
  if (gx === 2 || gx === 5 || gy === 2 || gy === 5) return true;
  // 四側外環替代連絡道（封路時可供消救與救護繞行分流）
  if ((gy === 0 || gy === 7) && (gx === 3 || gx === 4)) return true;
  if ((gx === 0 || gx === 7) && (gy === 3 || gy === 4)) return true;
  return false;
}

// 檢查某格是否為 8x8 邊界聯外入口／出口道路格
function tacHistIsEdgeRoad(gx, gy) {
  return tacHistIsRoadBase(gx, gy) && (gx === 0 || gx === TAC_HIST_COLS - 1 || gy === 0 || gy === TAC_HIST_ROWS - 1);
}

// 檢查某道路格是否因案類地形封路阻斷
function tacHistRoadBlockInfo(inc, gx, gy) {
  if (!inc || !inc.hist || !inc.hist.map || !inc.hist.map.blockedRoads) return null;
  return inc.hist.map.blockedRoads.find((b) => b.gx === gx && b.gy === gy) || null;
}

function tacHistIsRoadBlocked(inc, gx, gy) {
  return !!tacHistRoadBlockInfo(inc, gx, gy);
}

// 8x8 格網是否為可通行道路格（傳入 inc 時自動排除封路格）
function tacHistIsRoad(gx, gy, inc) {
  if (!tacHistIsRoadBase(gx, gy)) return false;
  if (inc && tacHistIsRoadBlocked(inc, gx, gy)) return false;
  return true;
}

// 計算真實大地圖上最近的 2~3 家醫院，投影到 8x8 總覽四邊的主幹道出口格
function tacHistBuildHospExits(inc) {
  const exits = [];
  const usedSide = {};
  const list =
    typeof HOSP !== 'undefined' && Array.isArray(HOSP) && HOSP.length
      ? HOSP.map((h, idx) => {
          const dx = h.p[0] - inc.x,
            dy = h.p[1] - inc.y;
          const dist = Math.hypot(dx, dy);
          const side = Math.abs(dx) > Math.abs(dy) ? (dx >= 0 ? 'e' : 'w') : dy >= 0 ? 's' : 'n';
          return { idx, n: h.n, dx, dy, dist, side };
        })
          .filter((o) => typeof HPSY === 'undefined' || !HPSY.has(o.n)) // 大量傷患不送精神專科
          .sort((a, b) => a.dist - b.dist)
      : [
          { idx: 0, n: '市立總醫院', dx: 0, dy: -12, dist: 12, side: 'n' },
          { idx: 1, n: '民生醫院', dx: 15, dy: 2, dist: 15, side: 'e' },
        ];

  const sideSlots = {
    n: [
      [5, 0],
      [2, 0],
    ],
    s: [
      [2, 7],
      [5, 7],
    ],
    e: [
      [7, 2],
      [7, 5],
    ],
    w: [
      [0, 5],
      [0, 2],
    ],
  };

  for (const h of list.slice(0, 3)) {
    const cnt = usedSide[h.side] || 0;
    if (cnt >= 2) continue;
    usedSide[h.side] = cnt + 1;
    const [gx, gy] = sideSlots[h.side][cnt];
    exits.push({
      id: 'h_' + h.idx,
      hospIdx: h.idx,
      name: h.n,
      side: h.side,
      gx,
      gy,
      etaMin: Math.max(2, Math.round(h.dist * 0.35)),
    });
  }
  return exits;
}
