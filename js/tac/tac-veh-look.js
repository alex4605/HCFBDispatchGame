// 同車種的外觀差分：塗裝線條、車頂鋪面、駕駛室標記跟著分隊；車頂配置、捲門、左右擺法跟著車。純外觀，不影響任何數值
// 消防車與救護車的外觀有規定：紅色車身、反光帶位置與黃白配色、警示燈、救護車的標誌與色帶都不變，只有細節不同
// 由分隊編號與車輛編號算出來，不存檔、不用 rng()；同一輛車在火場、地圖、車庫與改裝中心都一樣
'use strict';

/**
 * @typedef {{ stripe: number, plate: number, cab: number, kit: number, door: number, flip: boolean }} VehLook
 * stripe 塗裝線條 0 實線、1 分段、2 白線帶細黃線、3 雙細線；plate 車頂 0 亮鋁板、1 稍深的防滑鋁板
 * cab 駕駛室 0 素面、1 中央細白線、2 白色車號；kit 車頂配置 0～2；door 捲門 0～2；flip 左右對調
 */
/** @type {VehLook} */
const TAC_LOOK0 = { stripe: 0, plate: 0, cab: 0, kit: 0, door: 0, flip: false };
/** 這輛車的外觀；圖鑑與藍圖上沒有所屬分隊的車用標準外觀 @param {any} u @returns {VehLook} */
function tacVehLook(u) {
  if (!u || !(u.id > 0) || u.si === undefined || u.si === null) return TAC_LOOK0;
  const s = u.si + 1;
  return {
    stripe: s % 4,
    plate: (s >> 1) % 2,
    cab: u.code === '機' ? 2 : s % 3,
    // 同分隊的車編號相連，配置一定錯開
    kit: (u.id + u.si) % 3,
    door: Math.floor(hsh(u.id, 134) * 3),
    flip: hsh(u.id, 135) > 0.5,
  };
}
/** 側邊塗裝線條；配色仍依底盤世代 @param {any} g @param {any} k @param {number} y @param {number} W */
function tacLookStripe(g, k, y, W) {
  const { R, bl, lv, x0, look } = k,
    main = ['rgba(235,226,196,.6)', '#f3d34a', '#facc15', '#bef264'][lv],
    pale = lv === 0 ? 'rgba(240,238,226,.6)' : '#f8fafc';
  if (look.stripe === 1) {
    const n = Math.max(6, Math.round(bl / (W * 0.34)));
    for (let i = 0; i < n; i++) R(x0 + (bl * i) / n, y, (bl / n) * 0.82, Math.max(1, W * 0.06), main);
  } else if (look.stripe === 2) {
    R(x0, y, bl, Math.max(1, W * 0.065), pale);
    R(x0, y + W * 0.02, bl, Math.max(0.6, W * 0.022), main);
  } else {
    R(x0, y - W * 0.012, bl, Math.max(0.7, W * 0.028), main);
    R(x0, y + W * 0.045, bl, Math.max(0.7, W * 0.028), main);
  }
}
/** 車頂鋪面與捲門箱：畫在標準鋁板之上、器材之下 @param {any} g @param {any} k @param {number} W */
function tacLookPlate(g, k, W) {
  const { R, bl, lv, x0, look, ry0, rh } = k;
  if (look.plate === 1) {
    g.fillStyle = lv === 0 ? 'rgba(70,72,70,.22)' : 'rgba(71,80,92,.26)';
    g.fillRect(x0, ry0, bl, rh);
  }
  if (!look.door) return;
  // 1 分段鋁捲門箱、2 整條捲門箱
  const n = look.door === 1 ? 5 : 1,
    w = bl / n,
    h = W * 0.045;
  for (let i = 0; i < n; i++)
    for (const y of [ry0, ry0 + rh - h]) R(x0 + w * i + W * 0.03, y, w - W * 0.06, h, lv === 0 ? '#85857d' : '#94a3b8');
}
/** 車頂邊上的一排工具箱；y 為上緣、h 為深度 @param {any} k @param {number} xa @param {number} xb @param {number} n */
function tacLookBoxes(k, xa, xb, y, h, n) {
  const w = (xb - xa) / n;
  for (let i = 0; i < n; i++) k.box(xa + w * i, y, w * 0.86, h);
}
/** 駕駛室車頂有空位放標記的車身樣式（雲梯會蓋住、指揮車太短、救護車依規定不加） */
const TAC_LOOK_CAB = new Set(['pump', 'tank', 'rescue', 'fan', 'hazmat', 'arff']);
/** 駕駛室車頂的標記 @param {any} g @param {any} k @param {any} u @param {number} W */
function tacLookCab(g, k, u, W) {
  const { R, cabL, cabX, lv, look, st } = k;
  // 地圖上很小的車不畫，字會糊成一團
  if (!look.cab || W < 14 || !TAC_LOOK_CAB.has(st)) return;
  const w = cabL * 0.42,
    x = cabX + cabL * 0.05,
    col = lv === 0 ? 'rgba(226,222,208,.75)' : '#f8fafc';
  if (look.cab === 2) {
    const m = /(\d+)\D*$/.exec(u.cs || '');
    if (m)
      tacDeckText(
        g,
        m[1],
        cabX + cabL * 0.24,
        0,
        Math.max(5, Math.min(W * 0.32, cabL * 0.27)),
        st === 'arff' ? '#1f2937' : col,
      );
  } else if (lv < 3) R(x, -W * 0.03, w, W * 0.06, col);
}
