// 山勢：山區與山坡郊區的起伏。用雜訊堆出山脊與溪谷，從西北打光算出明暗，畫成一張蓋在底色上的圖
// 開局算一次，遠近景共用同一張（放大時平滑拉伸，樹木再另外畫），不用模擬亂數
'use strict';
const RELIEF_PX = 4; // 每格幾個像素
/** @type {{ src: any, cv: HTMLCanvasElement | null }} */
let RELIEF = { src: null, cv: null };

/** 格點雜訊 0～1 */
function reliefRnd(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** 平滑雜訊 */
function reliefNoise(x, y, s) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v),
    p = reliefRnd(i, j, s),
    q = reliefRnd(i + 1, j, s),
    r = reliefRnd(i, j + 1, s),
    t = reliefRnd(i + 1, j + 1, s);
  return p + (q - p) * a + (r - p + (p - q - r + t) * a) * b;
}
/** 高度：中央山脈式的長山脊加上支稜 @param {number} x 格 @param {number} y */
function reliefH(x, y) {
  const wx = x + 5 * reliefNoise(x / 17, y / 17, 3) + y * 0.35,
    wy = y + 5 * reliefNoise(x / 15, y / 15, 5);
  let h = 0,
    amp = 1,
    f = 1 / 15;
  for (let o = 0; o < 4; o++) {
    h += amp * (1 - Math.abs(2 * reliefNoise(wx * f, wy * f * 0.62, 7 + o) - 1));
    amp *= 0.5;
    f *= 2.1;
  }
  return h / 1.875;
}
/** 每格是不是山、離平地多遠（最多算到 6 格） @returns {Float32Array} */
function reliefMask() {
  const D = new Float32Array(N * N),
    /** @type {number[]} */ q = [];
  for (let k = 0; k < N * N; k++) {
    const m = TR[k] === 2 ? 6 : HILL[k] && TR[k] !== 1 ? 2.2 : 0;
    D[k] = m;
    if (!m) q.push(k);
  }
  for (let i = 0; i < q.length; i++) {
    const x = (q[i] / N) | 0,
      y = q[i] % N,
      d = D[q[i]] + 1;
    for (const [a, b] of DIR) {
      if (x + a < 0 || y + b < 0 || x + a >= N || y + b >= N) continue;
      const k = K(x + a, y + b);
      if (D[k] > d) {
        D[k] = d;
        q.push(k);
      }
    }
  }
  return D;
}
/** 山勢圖 */
function reliefMap() {
  if (RELIEF.src === ROUTES && RELIEF.cv) return RELIEF.cv;
  const R = RELIEF_PX,
    W = N * R,
    M = reliefMask(),
    cv = document.createElement('canvas');
  cv.width = cv.height = W;
  const g = cv.getContext('2d'),
    im = g.createImageData(W, W),
    out = new Uint32Array(im.data.buffer);
  const at = (/** @type {number} */ i, /** @type {number} */ j) =>
    i < 0 || j < 0 || i >= N || j >= N ? 0 : M[i * N + j];
  // 只算山區附近的像素；高度多留一排一列給坡度
  const H = new Float32Array(W * W).fill(-1);
  const h = (/** @type {number} */ px, /** @type {number} */ py) => {
    const k = py * W + px;
    if (H[k] < 0) {
      // 山腳用鄰近四格內插，邊緣圓滑、不是方格
      const x = (px + 0.5) / R - 0.5,
        y = (py + 0.5) / R - 0.5,
        i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        v = y - j,
        m = (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
      H[k] = m <= 0 ? 0 : (0.25 + 0.75 * Math.min(1, m / 6)) * Math.min(1, m) * reliefH(x, y);
    }
    return H[k];
  };
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      let near = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) near = Math.max(near, at(x + a, y + b));
      if (!near || TR[K(x, y)] === 1) continue;
      for (let i = 0; i < R; i++)
        for (let j = 0; j < R; j++) {
          const px = Math.min(W - 2, x * R + i),
            py = Math.min(W - 2, y * R + j),
            e = h(px, py);
          if (e <= 0.02) continue;
          const lit = (h(px + 1, py) - e + (h(px, py + 1) - e)) * R * 1.5, // 往西北的坡是亮面
            t = Math.max(0, Math.min(1, (e - 0.3) * 2.1)), // 低處濃綠、高處偏黃褐
            f = Math.min(1, e * 5);
          const sh = Math.max(-1, Math.min(1, lit));
          const r = 20 + 30 * t + 30 * sh,
            gg = 38 + 18 * t + 32 * sh,
            b = 27 + 6 * t + 20 * sh;
          const al = Math.round(255 * f * 0.92);
          out[(y * R + j) * W + x * R + i] =
            (al << 24) | (Math.max(4, b) << 16) | (Math.max(9, gg) << 8) | Math.max(5, r) | 0;
        }
    }
  g.putImageData(im, 0, 0);
  RELIEF = { src: ROUTES, cv };
  return cv;
}
/** 把山勢蓋到底色上；整張一起貼、只裁出要畫的範圍，分塊重畫時接縫才對得起來 */
function reliefPass(c, x0, x1, y0, y1) {
  const cv = reliefMap();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0 * c, y0 * c, (x1 - x0 + 1) * c, (y1 - y0 + 1) * c);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(cv, 0, 0, N * c, N * c);
  ctx.restore();
}

/** 山林一格：樹冠大小與疏密跟著地形變，夾著竹林、果園與裸露地 */
function forestDetail(x, y, k, px, py, c) {
  const wet = reliefNoise(x / 6, y / 6, 21),
    v = hsh(k, 31);
  if (wet > 0.74 && v < 0.3) return bareSlope(k, px, py, c);
  const n = 3 + Math.round(5 * wet + 2 * v),
    bamboo = reliefNoise(x / 9, y / 9, 23) > 0.72;
  for (let i = 0; i < n; i++) {
    const tx = px + c * (0.06 + 0.88 * hsh(k, i)),
      ty = py + c * (0.06 + 0.88 * hsh(k, i + 11)),
      r = c * (bamboo ? 0.045 : 0.055 + 0.075 * hsh(k, i + 23));
    ctx.fillStyle = 'rgba(8,18,12,.35)';
    ctx.beginPath();
    ctx.arc(tx + r * 0.4, ty + r * 0.45, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = bamboo ? 'rgba(84,112,52,.75)' : hsh(k, i + 37) > 0.7 ? 'rgba(58,88,50,.8)' : 'rgba(36,70,44,.8)';
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, TAU);
    ctx.fill();
    if (r > c * 0.09) {
      ctx.fillStyle = 'rgba(120,150,90,.2)';
      ctx.beginPath();
      ctx.arc(tx - r * 0.3, ty - r * 0.3, r * 0.5, 0, TAU);
      ctx.fill();
    }
  }
}
/** 崩塌裸露地與碎石 */
function bareSlope(k, px, py, c) {
  ctx.fillStyle = 'rgba(122,104,78,.4)';
  ctx.beginPath();
  const cx = px + c * 0.5,
    cy = py + c * 0.5;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU,
      r = c * (0.24 + 0.24 * hsh(k, i + 40));
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(190,175,150,.35)';
  for (let i = 0; i < 4; i++)
    ctx.fillRect(px + c * (0.3 + 0.4 * hsh(k, i + 50)), py + c * (0.3 + 0.4 * hsh(k, i + 55)), c * 0.05, c * 0.04);
}
