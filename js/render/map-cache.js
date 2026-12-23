// 底圖快取（地形與道路）：
// 1) 比例小時整張地圖烤成一張（bgc）；全圖有四萬格，一次烤完會卡住畫面，所以分塊烤，每幀只花幾毫秒，烤好才換上
// 2) 整張放不下時，只把視窗加上四周留邊畫成一張圖（mvc），移出留邊才重畫
// 縮放、飛行途中比例一直變：先把這兩張舊圖拉伸貼上，停下來才重畫
'use strict';
const BG_MAX = 3600; // 整張底圖的邊長上限（畫布像素）
const BG_TILE = 25; // 分塊烤的塊寬（格）
const BG_MS = 5; // 每幀最多花幾毫秒烤底圖
const BG_HOLD = 140; // 最後一次縮放後多久才算停下（毫秒）
let bgc = document.createElement('canvas'),
  bgScale = 0; // bgc 內容的比例；0 表示沒有
/** 正在分塊烤的下一張 @type {{ cv: HTMLCanvasElement, c: number, i: number } | null} */
let bgNext = null;
/** 換下來的畫布留著重用 */
let bgSpare = document.createElement('canvas');
const mvc = document.createElement('canvas'),
  mvx = mvc.getContext('2d');
const MAP_VIEW_PAD = 0.2; // 每側留邊（視窗寬高的比例）
const MAP_VIEW_MAX = 24e6; // 快取像素上限；超過就不留邊
/** 目前快取：比例、左上角（地圖像素）與寬高（畫布像素）；c = 0 表示無效 */
const MAP_VIEW = { c: 0, x: 0, y: 0, w: 0, h: 0 };
let mapViewC = 0; // 上一幀的比例

/** 底圖失效（視窗大小、讀檔、重開局） @param {boolean} [world] 地圖也換了：全市燈火底圖要重畫 */
function mapBgReset(world) {
  if (world) SKY_LIT = null;
  bgScale = 0;
  bgNext = null;
  MAP_VIEW.c = 0;
  SKY_CACHE.ok = false;
}

/** 整張底圖在這個比例放不放得下 @param {number} c */
const bgFits = (c) => Math.ceil(N * c) * dpr <= BG_MAX;

/** 烤整張底圖；budget 毫秒用完就先停、下一幀接著烤，烤完換上並回傳 true @param {number} c @param {number} budget */
function bakeBG(c, budget) {
  const t0 = performance.now(),
    D = Math.round(Math.ceil(N * c) * dpr),
    m = Math.ceil(N / BG_TILE);
  if (!bgNext || bgNext.c !== c) {
    bgNext = { cv: bgSpare, c, i: 0 };
    bgSpare.width = bgSpare.height = D;
  }
  const B = bgNext,
    bx = B.cv.getContext('2d'),
    g = ctx,
    lim = (v) => Math.max(0, Math.min(N - 1, v)),
    px = (v) => (v >= m ? D : Math.round(v * BG_TILE * c * dpr));
  ctxSwap(bx);
  try {
    for (; B.i < m * m; B.i++) {
      if (B.i && performance.now() - t0 > budget) return false;
      const tx = B.i % m,
        ty = Math.floor(B.i / m),
        x = px(tx),
        y = px(ty);
      bx.save();
      bx.setTransform(1, 0, 0, 1, 0, 0);
      bx.beginPath();
      bx.rect(x, y, px(tx + 1) - x, px(ty + 1) - y);
      bx.clip(); // 邊界對齊像素，相鄰塊接起來沒有縫
      bx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const r = [tx * BG_TILE - 3, (tx + 1) * BG_TILE + 3, ty * BG_TILE - 3, (ty + 1) * BG_TILE + 3].map(lim);
      drawTerrain(c, r[0], r[1], r[2], r[3]);
      gridLines(c, r[0], r[1], r[2], r[3]);
      bx.restore();
    }
  } finally {
    ctxSwap(g);
  }
  bgSpare = bgc;
  bgc = B.cv;
  bgScale = c;
  bgNext = null;
  return true;
}

/** 比例還沒對上時，拉伸手邊的舊圖先頂著；沒有合用的舊圖回傳 false @param {number} c */
function mapStretch(c) {
  const V = MAP_VIEW,
    kb = bgScale ? c / bgScale : 0,
    kv = V.c ? c / V.c : 0,
    vx = V.x * kv,
    vy = V.y * kv,
    vw = (V.w / dpr) * kv,
    vh = (V.h / dpr) * kv,
    full = kv > 0 && vx <= cam.x && vy <= cam.y && vx + vw >= cam.x + cw && vy + vh >= cam.y + ch;
  const useV = kv > 0.2 && kv < 5;
  if (!(full && useV) && !(kb > 0 && kb < 6)) return false;
  if (!(full && useV)) ctx.drawImage(bgc, 0, 0, N * c, N * c);
  // 視窗圖比整張底圖清楚時才疊上去
  if (useV && V.c > bgScale) ctx.drawImage(mvc, vx, vy, vw, vh);
  return true;
}

/** 底圖（地形與道路）；回傳 false 表示這一幀是拉伸頂著的，還會再變清楚 @param {number} c */
function mapBaseDraw(c, x0, x1, y0, y1) {
  const still = performance.now() - zoomT > BG_HOLD;
  if (bgScale !== c && bgFits(c) && (still || (!bgScale && !MAP_VIEW.c)))
    bakeBG(c, bgScale || MAP_VIEW.c ? BG_MS : 1e9);
  if (bgScale === c) {
    ctx.drawImage(bgc, 0, 0, N * c, N * c);
    return true;
  }
  if ((!still || bgFits(c)) && mapStretch(c)) return false;
  if (mapViewDraw(c)) return true;
  drawTerrain(c, x0, x1, y0, y1);
  gridLines(c, x0, x1, y0, y1);
  return true;
}

/** 貼上放大底圖；比例還在變動時回傳 false，由呼叫端直接繪製 @param {number} c */
function mapViewDraw(c) {
  const same = mapViewC === c;
  mapViewC = c;
  if (!same) return false;
  const V = MAP_VIEW,
    pw = Math.round(cw * dpr),
    ph = Math.round(ch * dpr);
  let ox = Math.round((V.x - cam.x) * dpr),
    oy = Math.round((V.y - cam.y) * dpr);
  if (V.c !== c || ox > 0 || oy > 0 || ox + V.w < pw || oy + V.h < ph) {
    let mx = Math.round(pw * MAP_VIEW_PAD),
      my = Math.round(ph * MAP_VIEW_PAD);
    if ((pw + mx * 2) * (ph + my * 2) > MAP_VIEW_MAX) mx = my = 0;
    mapViewBake(c, mx, my, pw + mx * 2, ph + my * 2);
    ox = -mx;
    oy = -my;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(mvc, ox, oy);
  ctx.restore();
  return true;
}

function mapViewBake(c, mx, my, w, h) {
  const V = MAP_VIEW;
  if (mvc.width !== w || mvc.height !== h) {
    mvc.width = w;
    mvc.height = h;
  }
  V.c = c;
  V.w = w;
  V.h = h;
  V.x = cam.x - mx / dpr;
  V.y = cam.y - my / dpr;
  const lim = (v) => Math.max(0, Math.min(N - 1, v)),
    x0 = lim(Math.floor(V.x / c)),
    x1 = lim(Math.ceil((V.x + w / dpr) / c)),
    y0 = lim(Math.floor(V.y / c)),
    y1 = lim(Math.ceil((V.y + h / dpr) / c));
  mvx.setTransform(1, 0, 0, 1, 0, 0);
  mvx.clearRect(0, 0, w, h);
  mvx.setTransform(dpr, 0, 0, dpr, -V.x * dpr, -V.y * dpr);
  const g = ctx;
  ctxSwap(mvx);
  try {
    drawTerrain(c, x0, x1, y0, y1);
    gridLines(c, x0, x1, y0, y1);
  } finally {
    ctxSwap(g);
  }
}

/** 石化工業區燃燒塔的火焰（底圖快取是靜態的，火焰每幀畫） */
function mapFlareDraw(c, x0, x1, y0, y1) {
  if (c < 34 || c === bgScale) return;
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y);
      if (TR[k] !== 7 || RD[k] || hsh(k, 1) < 0.92 || lmkAt(x, y) || zoneAt(x - OX, y - OY) >= 0) continue;
      const f = 0.6 + 0.4 * Math.sin(S.t * 6 + k);
      ctx.fillStyle = 'rgba(255,150,60,' + (0.6 * f).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(x * c + c * 0.5, y * c + c * 0.14, c * 0.08, c * 0.14 * f, 0, 0, TAU);
      ctx.fill();
    }
}
// 底圖上有少量文字（警訓中心）：網頁字型載入後重畫一次
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => mapBgReset());
