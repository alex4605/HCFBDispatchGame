// 大地圖的遠近景：車輛、分隊、醫院、園區、機場與街廓共用同一組門檻
// 遠景（每格 < MAP_LOD_MID）圖示與大色塊；中景（到 SC_MAP）簡化輪廓；近景（SC_MAP 以上）全部細節、人員與動態
// 建物的畫法只有一份：中景改用「細節篩」畫布，實際尺寸太小的東西不畫，其餘原樣轉給真正的畫布；大設施的遠景色塊在 site-far.js
'use strict';
const MAP_LOD_MID = 20;
/** 名牌與字卡的大小比例：放大到看得見細節後慢慢縮小，不蓋住建物與車 @param {number} c 每格像素 */
const mapTagK = (c) => 1 - 0.02 * Math.round(12 * Math.max(0, Math.min(1, (c - 45) / 75))); // 分級：縮放時不必每幀重算字形
const MAP_LOD_ALIGN = 34; // 路面車道標線開始顯示的門檻（與 map-roads.js 同步），車輛由此開始靠右對齊車道
function mapLod(c) {
  return c >= SC_MAP ? 2 : c >= MAP_LOD_MID ? 1 : 0;
}
/** 中景留下的最小尺寸（公尺）：短邊、長邊、線寬 */
const LOD_MIN = [1.8, 4.5, 1.3];
const LOD_PROPS = [
  'fillStyle',
  'strokeStyle',
  'lineWidth',
  'lineCap',
  'lineJoin',
  'lineDashOffset',
  'globalAlpha',
  'globalCompositeOperation',
  'font',
  'textAlign',
  'textBaseline',
  'shadowColor',
  'shadowBlur',
  'filter',
];
const LOD_CALLS = [
  'closePath',
  'clip',
  'translate',
  'rotate',
  'setLineDash',
  'measureText',
  'createLinearGradient',
  'createRadialGradient',
  'drawImage',
  'getTransform',
];

/** 細節篩：介面同 2D 畫布；路徑一律照走（可能拿去裁切），只在上色時決定畫不畫 */
class LodPen {
  /** @param {any} g 真正的畫布 @param {number} ppm 每公尺幾 px */
  constructor(g, ppm) {
    this.raw = g;
    this.k = 1 / ppm; // 目前座標單位等於幾公尺
    this.stack = /** @type {number[]} */ ([]);
    this.lazy = /** @type {Record<string, any>} */ ({ fillStyle: undefined, strokeStyle: undefined, font: undefined });
    this.box = [Infinity, Infinity, -Infinity, -Infinity];
  }
  big(w, h) {
    const a = Math.abs(w) * this.k,
      b = Math.abs(h) * this.k;
    return Math.min(a, b) >= LOD_MIN[0] && Math.max(a, b) >= LOD_MIN[1];
  }
  see(x, y, rx = 0, ry = rx) {
    const b = this.box;
    b[0] = Math.min(b[0], x - rx);
    b[1] = Math.min(b[1], y - ry);
    b[2] = Math.max(b[2], x + rx);
    b[3] = Math.max(b[3], y + ry);
  }
  /** 把記著的設定交給真正的畫布 */
  flush() {
    const z = this.lazy;
    if (z.fillStyle !== undefined) this.raw.fillStyle = z.fillStyle;
    if (z.strokeStyle !== undefined) this.raw.strokeStyle = z.strokeStyle;
    if (z.font !== undefined) this.raw.font = z.font;
    this.drop();
  }
  drop() {
    this.lazy.fillStyle = this.lazy.strokeStyle = this.lazy.font = undefined;
  }
  save() {
    this.flush();
    this.stack.push(this.k);
    this.raw.save();
  }
  restore() {
    this.drop();
    this.k = this.stack.pop() ?? this.k;
    this.raw.restore();
  }
  scale(x, y) {
    this.k *= Math.sqrt(Math.abs(x * y));
    this.raw.scale(x, y);
  }
  transform(a, b, c, d, e, f) {
    this.k *= Math.sqrt(Math.abs(a * d - b * c));
    this.raw.transform(a, b, c, d, e, f);
  }
  beginPath() {
    this.box = [Infinity, Infinity, -Infinity, -Infinity];
    this.raw.beginPath();
  }
  moveTo(x, y) {
    this.see(x, y);
    this.raw.moveTo(x, y);
  }
  lineTo(x, y) {
    this.see(x, y);
    this.raw.lineTo(x, y);
  }
  quadraticCurveTo(a, b, x, y) {
    this.see(a, b);
    this.see(x, y);
    this.raw.quadraticCurveTo(a, b, x, y);
  }
  bezierCurveTo(a, b, c, d, x, y) {
    this.see(a, b);
    this.see(c, d);
    this.see(x, y);
    this.raw.bezierCurveTo(a, b, c, d, x, y);
  }
  arcTo(a, b, x, y, r) {
    this.see(a, b);
    this.see(x, y);
    this.raw.arcTo(a, b, x, y, r);
  }
  arc(x, y, r, a, b, ccw = false) {
    this.see(x, y, r);
    this.raw.arc(x, y, r, a, b, ccw);
  }
  ellipse(x, y, rx, ry, t, a, b, ccw = false) {
    this.see(x, y, rx, ry);
    this.raw.ellipse(x, y, rx, ry, t, a, b, ccw);
  }
  rect(x, y, w, h) {
    this.see(x, y);
    this.see(x + w, y + h);
    this.raw.rect(x, y, w, h);
  }
  fill(...a) {
    const b = this.box;
    if (!this.big(b[2] - b[0], b[3] - b[1])) return;
    this.flush();
    this.raw.fill(...a);
  }
  stroke() {
    const b = this.box;
    if (!this.wide(b[2] - b[0], b[3] - b[1])) return;
    this.flush();
    this.raw.stroke();
  }
  wide(w, h) {
    return this.raw.lineWidth * this.k >= LOD_MIN[2] && Math.max(Math.abs(w), Math.abs(h)) * this.k >= LOD_MIN[1];
  }
  fillRect(x, y, w, h) {
    if (!this.big(w, h)) return;
    this.flush();
    this.raw.fillRect(x, y, w, h);
  }
  strokeRect(x, y, w, h) {
    if (!this.wide(w, h)) return;
    this.flush();
    this.raw.strokeRect(x, y, w, h);
  }
  // 園區裡的字屬於細節；名稱標籤由各自的標籤層畫
  fillText() {}
  strokeText() {}
}
/** 顏色與字型要解析字串，中景大半的東西又不畫：先記著，真的要畫（或存狀態）時才設定 */
const LOD_LAZY = ['fillStyle', 'strokeStyle', 'font'];
for (const p of LOD_PROPS)
  if (!LOD_LAZY.includes(p))
    Object.defineProperty(LodPen.prototype, p, {
      get() {
        return this.raw[p];
      },
      set(v) {
        this.raw[p] = v;
      },
    });
for (const p of LOD_LAZY)
  Object.defineProperty(LodPen.prototype, p, {
    get() {
      return this.lazy[p] ?? this.raw[p];
    },
    set(v) {
      this.lazy[p] = v;
    },
  });
for (const f of LOD_CALLS)
  /** @type {any} */ (LodPen.prototype)[f] = function (/** @type {any[]} */ ...a) {
    if (f === 'measureText') this.flush();
    return this.raw[f](...a);
  };

/** 照目前倍率該有的細節畫 fn 裡的東西（畫到全域 ctx） @param {number} c @param {() => void} fn */
function lodArt(c, fn) {
  const g = ctx;
  if (mapLod(c) === 2) return fn();
  const pen = new LodPen(g, c / 20);
  ctxSwap(pen);
  try {
    fn();
  } finally {
    pen.flush();
    ctxSwap(g);
  }
}
/** 在 lodArt 裡面暫時改回原本的畫布：車輛、進度環、狀態圖示等不篩的東西 @param {() => void} fn */
function lodRaw(fn) {
  const g = ctx;
  const pen = /** @type {any} */ (g);
  if (pen instanceof LodPen) {
    pen.flush();
    ctxSwap(pen.raw);
  }
  try {
    fn();
  } finally {
    ctxSwap(g);
  }
}
/** 停在建物裡、院區裡的消防局車輛：跟路上同一個分級（近景細節俯視圖，中景簡化俯視圖） */
function lodVeh(c, u, L, W, drive = 0) {
  if (mapLod(c) === 2) tacVeh(ctx, u, S.t, L, W, drive);
  else mapVehSimple(ctx, u, S.t, L, W, !!drive, MAP_LIGHT_ST.has(u.st) && !unitNoLamp(u), false);
}
