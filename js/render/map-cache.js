// 放大時的底圖快取：整張底圖放不下時（bakeBG 失敗），只把視窗加上四周留邊的地形與道路畫成一張圖
// 鏡頭不動或小幅平移時直接貼上，移出留邊或縮放停止後才重畫；縮放、飛行途中比例一直變，照舊逐幀繪製
'use strict';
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
  MAP_VIEW.c = 0;
  SKY_CACHE.ok = false;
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
  if (c < 34) return;
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y);
      if (TR[k] !== 7 || RD[k] || hsh(k, 1) < 0.92 || lmkAt(x, y)) continue;
      const f = 0.6 + 0.4 * Math.sin(S.t * 6 + k);
      ctx.fillStyle = 'rgba(255,150,60,' + (0.6 * f).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(x * c + c * 0.5, y * c + c * 0.14, c * 0.08, c * 0.14 * f, 0, 0, TAU);
      ctx.fill();
    }
}
// 底圖上有少量文字（警訓中心）：網頁字型載入後重畫一次
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => mapBgReset());
