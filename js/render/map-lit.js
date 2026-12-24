// 夜間底圖：把夜色與全市燈火合進底圖，縮放、拖曳時每幀只貼一張圖，不必再把兩張全市燈火放大疊滿畫面
// 合成的是「全黑夜」的樣子；黃昏、清晨與切入現場模式時，按比例疊在白天的底圖上
// 分區停電時燈火一區一區熄，不用合成圖，照 mapSkyGround 直接畫
'use strict';
/** 視窗圖的夜間版（跟 mvc、mvSpare 成對交換） */
let mvLit = document.createElement('canvas'),
  mvLitSpare = document.createElement('canvas');
/** 整張墊底圖的夜間版：key 合成時的燈火狀況與來源，i 畫到第幾塊 */
const BG_LIT = { cv: document.createElement('canvas'), key: '', i: 0, ok: false };
const BG_LIT_TILES = 6; // 墊底圖每邊分幾塊
/** 這一幀底圖已經含夜色 */
let MAP_LIT_ON = false;

/** 夜色濃度 0～1：放大到現場模式後由 mapNight 接手 @param {number} c */
const mapLitDim = (c) => dayNF() * (1 - Math.max(0, Math.min(1, (c - SC_MAP + SC_FADE) / SC_FADE)));
/** 目前燈火的狀況，變了要重新合成；不需要夜色時為空字串 @param {number} c */
function mapLitKey(c) {
  const cur = S.sday && S.sday.cur;
  if (!SKY_LIT || (cur && cur.k === 'outage') || mapLitDim(c) <= 0.01) return '';
  return 'h' + Math.round(skyHome() * 20);
}

/**
 * 合成一塊：來源底圖＋夜色＋燈火
 * @param {CanvasRenderingContext2D} g @param {HTMLCanvasElement} src 白天的底圖 @param {number} k 來源縮放比例
 * @param {number} px 每格幾個畫布像素 @param {number} ox 左上角（格） @param {number} oy
 * @param {number[]} r 範圍（畫布像素）
 */
function mapLitTile(g, src, k, px, ox, oy, r) {
  const [a, p, b, q] = r,
    lim = (/** @type {number} */ v) => Math.max(0, Math.min(N, v)),
    // 燈火多取一格，塊與塊之間才接得起來
    x0 = lim(Math.floor(ox + a / px) - 1),
    x1 = lim(Math.ceil(ox + b / px) + 1),
    y0 = lim(Math.floor(oy + p / px) - 1),
    y1 = lim(Math.ceil(oy + q / px) + 1);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath();
  g.rect(a, p, b - a, q - p);
  g.clip();
  g.drawImage(src, a / k, p / k, (b - a) / k, (q - p) / k, a, p, b - a, q - p);
  if (x1 > x0 && y1 > y0) {
    const X = (x0 - ox) * px,
      Y = (y0 - oy) * px,
      W = (x1 - x0) * px,
      H = (y1 - y0) * px;
    g.fillStyle = 'rgba(5,9,26,.5)';
    g.fillRect(X, Y, W, H);
    g.globalCompositeOperation = 'lighter';
    for (const [im, al] of [
      [SKY_LIT.road, 0.62],
      [SKY_LIT.home, (0.95 * Math.round(skyHome() * 20)) / 20],
    ]) {
      g.globalAlpha = al;
      g.drawImage(im, x0 * SKY_PX, y0 * SKY_PX, (x1 - x0) * SKY_PX, (y1 - y0) * SKY_PX, X, Y, W, H);
    }
  }
  g.restore();
}

/** 停著的時候分幾幀合成墊底圖的夜間版，縮小時四周才不用當場畫燈火 @param {number} c */
function mapLitLow(c) {
  const k = mapLitKey(c);
  if (!k || !bgScale) return;
  const L = BG_LIT,
    key = k + ',' + bgScale + ',' + dpr,
    D = Math.min(BG_LOW, bgc.width);
  if (L.key !== key) {
    // 只是燈火稍有增減：舊的先留著用，逐塊蓋過去
    if (L.cv.width !== D || L.key.split(',')[1] !== String(bgScale)) {
      L.cv.width = L.cv.height = D;
      L.ok = false;
    }
    L.key = key;
    L.i = 0;
  }
  const m = BG_LIT_TILES;
  if (L.i >= m * m) return;
  const at = (/** @type {number} */ v) => Math.round((v * D) / m),
    i = L.i % m,
    j = Math.floor(L.i / m);
  mapLitTile(L.cv.getContext('2d'), bgc, D / bgc.width, D / N, 0, 0, [at(i), at(j), at(i + 1), at(j + 1)]);
  if (++L.i === m * m) L.ok = true;
}
/** 底圖重設時一併作廢 */
function mapLitReset() {
  BG_LIT.key = '';
  BG_LIT.ok = false;
}
