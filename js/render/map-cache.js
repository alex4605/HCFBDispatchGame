// 底圖快取（地形與道路）：
// 1) 比例小時整張地圖烤成一張（bgc）；全圖有四萬格，一次烤完會卡住畫面，所以分塊烤，每幀只花幾毫秒，烤好才換上
// 2) 整張放不下時，只把視窗加上四周留邊畫成一張圖（mvc），移出留邊才重畫
// 縮放、飛行途中比例一直變：先把這兩張舊圖拉伸貼上，同時分小塊在背景重畫目前比例的視窗圖，畫好就換上。
// 若等停下來才重畫，拉近途中會一直是放大的遠景色塊（又暗又糊），停下來才突然變亮
'use strict';
const BG_MAX = 3600; // 整張底圖的邊長上限（畫布像素）
const BG_TILE = 25; // 分塊烤的塊寬（格）
const BG_MS = 5; // 每幀最多花幾毫秒烤底圖
const BG_HOLD = 140; // 最後一次縮放後多久才算停下（毫秒）
let bgc = document.createElement('canvas'),
  bgScale = 0; // bgc 內容的比例；0 表示沒有
/** 正在分塊烤的下一張 @type {{ cv: HTMLCanvasElement, c: number, i: number } | null} */
let bgNext = null;
/** 換下來的畫布留著重用；上面還是完整的舊圖時記著比例，縮放回來直接換上（0 表示沒有） */
let bgSpare = document.createElement('canvas'),
  bgSpareC = 0;
const VIEW_MS = 7; // 縮放途中每幀最多花幾毫秒重畫視窗圖
const VIEW_MS_STILL = 9; // 停下來之後（一格畫面共 16 毫秒，要留時間給車輛與介面）
const VIEW_TILES = [8, 5]; // 視窗圖最多分幾塊
const VIEW_TILE_MIN = 6; // 每塊至少幾格寬：塊邊要多畫一圈才接得起來，太小塊會大半在重畫
const BG_LOW = 1500; // 還沒有整張底圖時，先在背景烤一張這麼大的墊底，縮小時四周才不會空白
let mvc = document.createElement('canvas');
/** 換下來的視窗圖留著重用 */
let mvSpare = document.createElement('canvas');
/** 正在分塊重畫的視窗圖 @type {{ c: number, x: number, y: number, w: number, h: number, i: number, q: number[][], fly: MapFly | null } | null} */
let mvNext = null;
const MAP_VIEW_PAD = 0.2; // 每側留邊（視窗寬高的比例）
const MAP_VIEW_MAX = 24e6; // 快取像素上限；超過就不留邊
/** 目前快取：比例、左上角（地圖像素）與寬高（畫布像素）；c = 0 表示無效 */
const MAP_VIEW = { c: 0, x: 0, y: 0, w: 0, h: 0 };

/** 底圖失效（視窗大小、讀檔、重開局） @param {boolean} [world] 地圖也換了：全市燈火底圖要重畫 */
function mapBgReset(world) {
  if (world) SKY_LIT = null;
  bgScale = bgSpareC = 0;
  bgNext = null;
  flyKey = '';
  MAP_VIEW.c = 0;
  mvNext = null;
  SKY_CACHE.ok = false;
}

/** 整張底圖在這個比例放不放得下 @param {number} c */
const bgFits = (c) => Math.ceil(N * c) * dpr <= BG_MAX;

/** 烤整張底圖；budget 毫秒用完就先停、下一幀接著烤，烤完換上並回傳 true @param {number} c @param {number} budget */
function bakeBG(c, budget) {
  const t0 = performance.now(),
    D = Math.round(Math.ceil(N * c) * dpr),
    m = Math.ceil(N / BG_TILE);
  if (bgSpareC && Math.abs(bgSpareC / c - 1) < 1e-9) {
    [bgc, bgSpare] = [bgSpare, bgc];
    [bgScale, bgSpareC] = [c, bgScale];
    return true;
  }
  if (!bgNext || bgNext.c !== c) {
    bgSpareC = 0;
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
  bgSpareC = bgScale;
  bgc = B.cv;
  bgScale = c;
  bgNext = null;
  return true;
}

/** 比例還沒對上時，拉伸手邊的舊圖先頂著；沒有合用的舊圖回傳 false @param {number} c */
function mapStretch(c) {
  const V = MAP_VIEW,
    kv = V.c ? c / V.c : 0,
    vx = V.x * kv,
    vy = V.y * kv,
    vw = (V.w / dpr) * kv,
    vh = (V.h / dpr) * kv,
    useV = kv > 0.2 && kv < 5,
    full = useV && vx <= cam.x && vy <= cam.y && vx + vw >= cam.x + cw && vy + vh >= cam.y + ch;
  if (!full && !bgScale) return false;
  if (!full) ctx.drawImage(bgc, 0, 0, N * c, N * c);
  // 視窗圖比整張底圖清楚時才疊上去
  if (full || (useV && V.c > bgScale)) ctx.drawImage(mvc, vx, vy, vw, vh);
  return true;
}

/** 底圖（地形與道路）；回傳 false 表示這一幀是拉伸頂著的，還會再變清楚 @param {number} c */
function mapBaseDraw(c, x0, x1, y0, y1) {
  const still = performance.now() - zoomT > BG_HOLD,
    V = MAP_VIEW,
    fits = bgFits(c);
  if (!bgScale && (V.c || !fits)) bakeBG(BG_LOW / dpr / N, BG_MS);
  else if (bgScale !== c && fits && (still || !bgScale)) bakeBG(c, bgScale ? BG_MS : 1e9);
  if (bgScale === c) {
    mvNext = null;
    ctx.drawImage(bgc, 0, 0, N * c, N * c);
    return true;
  }
  if (fly) {
    mapFlyAhead(fly);
  } else if (still && !fits) {
    // 停在放大的比例：同比例只是平移就補畫新露出來的部分；比例剛變或一下跳到遠處就分塊畫，畫完前先拉伸頂著
    const near = V.c === c && mapViewRoom(V) > -Math.min(cw, ch) * dpr * 0.25;
    if (near || mapViewSlice(c, VIEW_MS_STILL)) return mapViewDraw(c);
  } else if (!still && mapViewStale(c)) mapViewSlice(c, VIEW_MS);
  if (mapStretch(c)) return false;
  if (still) return mapViewDraw(c);
  drawTerrain(c, x0, x1, y0, y1);
  gridLines(c, x0, x1, y0, y1);
  return true;
}

/** 手邊最清楚的底圖跟目前比例差太多、或屬於另一級細節，該重畫了 @param {number} c */
function mapViewStale(c) {
  const b = Math.max(MAP_VIEW.c, bgFits(c) ? bgScale : 0);
  return !!mvNext || !b || c / b > 1.25 || c / b < 0.75 || (c > 8 && mapLod(b) !== mapLod(c));
}

/** 目的地的視窗圖已經畫好 @param {MapFly} f */
const mapViewAt = (f) => MAP_VIEW.c === f.c1 && mapViewRoom(MAP_VIEW, f.to) >= 0;

/** 視窗圖四邊還剩多少留邊（畫布像素，負的表示露出空白） @param {{ x: number, y: number, w: number, h: number }} V @param {{ x: number, y: number }} [at] 鏡頭位置 */
function mapViewRoom(V, at = cam) {
  const l = Math.round((at.x - V.x) * dpr),
    t = Math.round((at.y - V.y) * dpr);
  return Math.min(l, t, V.w - l - Math.round(cw * dpr), V.h - t - Math.round(ch * dpr));
}

/** 貼上放大底圖；拖曳快到留邊盡頭時先在背景把下一張畫好，來不及就先墊模糊的再分幀補 @param {number} c */
function mapViewDraw(c) {
  const V = MAP_VIEW,
    room = V.c === c ? mapViewRoom(V) : -1;
  if (room < 0) {
    // 有墊底的整張小圖：拖太快露出來的邊先用它頂著，分幾幀補清楚，不讓這一幀卡住
    const soft = V.c === c && bgScale > 0;
    if (mvNext && (mvNext.c !== c || mapViewRoom(mvNext) < (soft ? -Math.min(cw, ch) * dpr * 0.15 : 0))) mvNext = null;
    const done = mapViewSlice(c, soft ? VIEW_MS_STILL : 1e9);
    if (soft && (!done || mapViewRoom(V) < 0)) {
      mapStretch(c);
      return false;
    }
  } else if (mvNext || room < Math.min(cw, ch) * dpr * MAP_VIEW_PAD * 0.55) {
    if (mvNext && mapViewRoom(mvNext) <= room) mvNext = null; // 又往別的方向拖了
    mapViewSlice(c, VIEW_MS);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(mvc, Math.round((V.x - cam.x) * dpr), Math.round((V.y - cam.y) * dpr));
  ctx.restore();
  return true;
}

/** 開始畫下一張視窗圖：同比例時把舊圖還用得到的部分搬過來，只列出新露出來的範圍；飛行途中畫的是目的地 @param {number} c */
function mapViewStart(c) {
  const V = MAP_VIEW,
    at = fly ? fly.to : cam,
    pw = Math.round(cw * dpr),
    ph = Math.round(ch * dpr);
  let mx = Math.round(pw * MAP_VIEW_PAD),
    my = Math.round(ph * MAP_VIEW_PAD);
  if ((pw + mx * 2) * (ph + my * 2) > MAP_VIEW_MAX) mx = my = 0;
  const w = pw + mx * 2,
    h = ph + my * 2,
    q = /** @type {number[][]} */ ([]),
    [nx, ny] = [w, h].map((v, i) => Math.max(1, Math.min(VIEW_TILES[i], Math.floor(v / dpr / c / VIEW_TILE_MIN)))),
    // 範圍 [x0, y0, x1, y1]（畫布像素）切成小塊
    cut = (x0, y0, x1, y1) => {
      const a = Math.max(1, Math.ceil(((x1 - x0) / w) * nx)),
        b = Math.max(1, Math.ceil(((y1 - y0) / h) * ny)),
        at = (p, r, i, n) => Math.round(p + ((r - p) * i) / n);
      if (x1 <= x0 || y1 <= y0) return;
      for (let j = 0; j < b; j++)
        for (let i = 0; i < a; i++) q.push([at(x0, x1, i, a), at(y0, y1, j, b), at(x0, x1, i + 1, a), at(y0, y1, j + 1, b)]); // prettier-ignore
    };
  let x = at.x - mx / dpr,
    y = at.y - my / dpr;
  mvSpare.width = w; // 順便清空
  mvSpare.height = h;
  const dx = Math.round((x - V.x) * dpr),
    dy = Math.round((y - V.y) * dpr);
  if (V.c === c && V.w === w && V.h === h && Math.abs(dx) < w && Math.abs(dy) < h) {
    x = V.x + dx / dpr; // 對齊舊圖的像素，接起來沒有縫
    y = V.y + dy / dpr;
    mvSpare.getContext('2d').drawImage(mvc, -dx, -dy);
    const l = Math.max(0, -dx),
      r = Math.min(w, w - dx);
    if (dx) cut(dx > 0 ? r : 0, 0, dx > 0 ? w : l, h);
    if (dy) cut(l, dy > 0 ? h - dy : 0, r, dy > 0 ? h : -dy);
  } else cut(0, 0, w, h);
  mvNext = { c, x, y, w, h, i: 0, q, fly };
}

/** 分塊重畫視窗圖：每次花 budget 毫秒，全部畫完就換上並回傳 true @param {number} c @param {number} budget */
function mapViewSlice(c, budget) {
  const t0 = performance.now(),
    moving = performance.now() - zoomT <= BG_HOLD;
  // 比例又變很多（或停下來了，要剛好對上）：重頭畫
  if (mvNext && (moving ? Math.abs(Math.log(c / mvNext.c)) > 0.45 : mvNext.c !== c)) mvNext = null;
  // 為飛行畫的：改飛別處，或中途停下、目的地不在眼前就作廢
  if (mvNext && mvNext.fly !== fly && (fly || mapViewRoom(mvNext) < 0)) mvNext = null;
  if (!mvNext) mapViewStart(c);
  const V = mvNext,
    g = ctx,
    mvx = mvSpare.getContext('2d'),
    lim = (v) => Math.max(0, Math.min(N - 1, v));
  ctxSwap(mvx);
  try {
    for (; V.i < V.q.length; V.i++) {
      if (performance.now() - t0 > budget) return false;
      const [a, p, b, q] = V.q[V.i];
      mvx.save();
      mvx.setTransform(1, 0, 0, 1, 0, 0);
      mvx.beginPath();
      mvx.rect(a, p, b - a, q - p);
      mvx.clip();
      mvx.setTransform(dpr, 0, 0, dpr, -V.x * dpr, -V.y * dpr);
      const x0 = lim(Math.floor((V.x + a / dpr) / V.c) - 1),
        x1 = lim(Math.ceil((V.x + b / dpr) / V.c)),
        y0 = lim(Math.floor((V.y + p / dpr) / V.c) - 1),
        y1 = lim(Math.ceil((V.y + q / dpr) / V.c));
      SITE_CLIP = [V.x + a / dpr, V.y + p / dpr, V.x + b / dpr, V.y + q / dpr].map((v) => v / V.c);
      drawTerrain(V.c, x0, x1, y0, y1);
      gridLines(V.c, x0, x1, y0, y1);
      mvx.restore();
    }
  } finally {
    SITE_CLIP = null;
    ctxSwap(g);
  }
  if (fly && fly.k < 0.5) return false; // 前半段還看得到出發地，過了一半再換上
  Object.assign(MAP_VIEW, { c: V.c, x: V.x, y: V.y, w: V.w, h: V.h });
  const old = mvc;
  mvc = mvSpare;
  mvSpare = old;
  mvNext = null;
  return true;
}

// ===== 飛行用的全市小圖 =====
// 拉遠時每幀都把好幾張全市燈火混色疊滿畫面很慢；飛行一次先把底圖與天色合成一張，途中只貼這張
const FLY_SHEET = 1250; // 邊長上限（畫布像素）
const flyCv = document.createElement('canvas');
let flyKey = ''; // 小圖合成時的狀況；連續切換案件、天色差不多時沿用
function mapFlyKey() {
  const cur = S.sday && S.sday.cur,
    wx = sirenWx();
  return [bgScale, Math.floor(S.t / 20), wx ? wx.rain.toFixed(1) : 0, cur ? cur.k + Math.floor(S.t / 3) : ''].join();
}
/** 合成全市小圖 */
function mapFlyBake() {
  const D = Math.min(FLY_SHEET, bgc.width),
    g = ctx,
    f = flyCv.getContext('2d');
  flyCv.width = flyCv.height = D;
  f.drawImage(bgc, 0, 0, D, D);
  ctxSwap(f);
  try {
    mapSkyGround(D / N, 0, N - 1, 0, N - 1, 0);
  } finally {
    ctxSwap(g);
  }
}
/**
 * 飛行途中的底圖與天色：遠景只貼全市小圖，接近現場時淡出、換成平常的底圖；不適用時回傳 false，照平常畫
 * @param {number} c @param {number} fa 現場模式淡入比例
 */
function mapFlySheet(c, x0, x1, y0, y1, fa) {
  if (!fly || !bgScale || fa >= 1) return false;
  if (!fly.sheet) {
    fly.sheet = true;
    const key = mapFlyKey();
    if (key !== flyKey) mapFlyBake();
    flyKey = key;
  }
  if (fa > 0) mapBaseDraw(c, x0, x1, y0, y1);
  else mapFlyAhead(fly);
  ctx.globalAlpha = 1 - fa;
  ctx.drawImage(flyCv, 0, 0, N * c, N * c);
  ctx.globalAlpha = 1;
  return true;
}
/** 飛往案件途中，先把目的地的近景畫好 @param {MapFly} f */
function mapFlyAhead(f) {
  if (!bgFits(f.c1) && !mapViewAt(f)) mapViewSlice(f.c1, VIEW_MS);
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
