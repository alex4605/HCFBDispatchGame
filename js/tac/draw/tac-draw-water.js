// 清水的俯視圖：直線水柱出瞄子時又細又實，過半後散成水珠，落點濺開並帶一圈水霧；開花（水霧）則是一片往外張的水簾
// 泡沫的畫法見 tac-draw-foam.js。只依時間與種子畫圖，不用 rng()、不改遊戲狀態
'use strict';

/** 室內第 k 團火畫在哪裡（火的畫面與水線瞄準共用） @param {number} c 空間編號 @param {number[]} r @param {number} k */
const tacFlamePt = (c, r, k) => [
  r[0] + r[2] * (0.15 + (0.7 * ((c * 7 + k * 13) % 17)) / 17),
  r[1] + r[3] * (0.15 + (0.7 * ((c * 3 + k * 29) % 19)) / 19),
];
/** 水線現在瞄準的點：在幾團火之間慢慢換；火已經很小時回傳 null，由小組左右掃射 @param {any} x 空間 @param {number[]} r @param {number} T @param {number} seed */
function tacJetAim(x, r, T, seed) {
  if (!(x && x.h > 0.15)) return null;
  const n = Math.ceil(x.h * 6),
    v = T / 2.6 + hsh(seed, 121) * n,
    i = Math.floor(v),
    k = Math.min(1, Math.max(0, (v - i - 0.7) / 0.3)),
    e = k * k * (3 - 2 * k),
    a = tacFlamePt(x.c, r, i % n),
    b = tacFlamePt(x.c, r, (i + 1) % n);
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
}
/** 從 p 往角度 a 射，碰到房間的牆為止有多遠 @param {number[]} p @param {number} a @param {number[]} r */
function tacJetWall(p, a, r) {
  const c = Math.cos(a),
    s = Math.sin(a),
    dx = c > 0.001 ? (r[0] + r[2] - p[0]) / c : c < -0.001 ? (r[0] - p[0]) / c : Infinity,
    dy = s > 0.001 ? (r[1] + r[3] - p[1]) / s : s < -0.001 ? (r[1] - p[1]) / s : Infinity;
  return Math.max(0, Math.min(dx, dy));
}

/**
 * 清水射流
 * @param {any} g @param {number} x0 @param {number} y0 瞄子 @param {number} x1 @param {number} y1 落點
 * @param {number} w 粗細 @param {number} arc 拋物線高度 @param {number} T @param {number} seed
 * @param {boolean | number} [fog] 開花水霧：沒有實心水柱，也不畫落點水花；給數字時是張開的程度（預設 0.34）
 */
function tacWaterJet(g, x0, y0, x1, y1, w, arc, T, seed, fog) {
  const L = Math.hypot(x1 - x0, y1 - y0);
  if (L < 1) return;
  const nx = -(y1 - y0) / L,
    ny = (x1 - x0) / L,
    at = (/** @type {number} */ p, /** @type {number} */ s) => [
      x0 + (x1 - x0) * p + nx * s,
      y0 + (y1 - y0) * p + ny * s - Math.sin(p * Math.PI) * arc,
    ],
    // 半寬：直線水柱前段幾乎不變、後段才散開；開花從瞄子就張開
    half = (/** @type {number} */ p) =>
      fog ? w * 0.35 + L * (fog === true ? 0.34 : fog) * p : w * (0.42 + 0.22 * p + 1.05 * p * p * p),
    N = arc ? 12 : 8;
  /** 沿水柱的一片：k 是寬度倍率，到 end 為止 @param {number} k @param {number} end */
  const sheet = (k, end) => {
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = (i / N) * end,
        q = at(p, half(p) * k);
      if (i) g.lineTo(q[0], q[1]);
      else g.moveTo(q[0], q[1]);
    }
    for (let i = N; i >= 0; i--) {
      const p = (i / N) * end,
        q = at(p, -half(p) * k);
      g.lineTo(q[0], q[1]);
    }
    g.closePath();
  };
  /** 沿射程的漸層 @param {string} c @param {number[][]} st [位置, 透明度] */
  const grad = (c, st) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    for (const [p, a] of st) gr.addColorStop(p, 'rgba(' + c + ',' + a + ')');
    return gr;
  };
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (fog) {
    sheet(1, 1);
    g.fillStyle = grad('140,194,236', [
      [0, 0.8],
      [0.45, 0.5],
      [1, fog === true ? 0 : 0.2],
    ]);
    g.fill();
  } else {
    // 外圍水霧、深色水緣、水柱本體、中央亮芯
    sheet(1.9, 1);
    g.fillStyle = grad('170,212,244', [
      [0, 0.05],
      [0.5, 0.16],
      [1, 0.24],
    ]);
    g.fill();
    sheet(1, 1);
    g.lineWidth = Math.max(0.8, w * 0.22);
    g.strokeStyle = grad('38,92,146', [
      [0, 0.6],
      [0.6, 0.34],
      [1, 0],
    ]);
    g.stroke();
    g.fillStyle = grad('150,204,244', [
      [0, 0.95],
      [0.55, 0.82],
      [1, 0.3],
    ]);
    g.fill();
    sheet(0.45, 0.8);
    g.fillStyle = grad('240,250,255', [
      [0, 0.95],
      [0.45, 0.8],
      [0.8, 0],
    ]);
    g.fill();
  }
  // 往前衝的水紋
  const nS = fog ? 9 : 7;
  g.strokeStyle = fog ? 'rgba(232,246,255,.5)' : 'rgba(255,255,255,.72)';
  g.lineWidth = Math.max(0.6, w * (fog ? 0.16 : 0.2));
  g.beginPath();
  for (let i = 0; i < nS; i++) {
    const p = (T * (fog ? 2.4 : 2.9) + i / nS) % 1,
      e = Math.min(1, p + (fog ? 0.12 : 0.1)),
      s = (hsh(i + seed, 61) - 0.5) * 1.7,
      a = at(p, s * half(p)),
      b = at(e, s * half(e));
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
  }
  g.stroke();
  // 散開的水珠：直線水柱過半才開始掉
  const nD = fog ? 22 : 16,
    p0 = fog ? 0.12 : 0.42;
  g.fillStyle = 'rgba(214,238,255,.8)';
  g.beginPath();
  for (let i = 0; i < nD; i++) {
    const f = (T * (fog ? 1.7 : 2.2) + hsh(i + seed, 62)) % 1,
      p = p0 + (1 - p0) * f,
      q = at(p, (hsh(i + seed, 63) - 0.5) * 2 * half(p) * (fog ? 1 : 1.8)),
      r = w * (0.1 + 0.16 * hsh(i + seed, 64)) * (fog ? 1.1 - f * 0.6 : 1);
    g.moveTo(q[0] + r, q[1]);
    g.arc(q[0], q[1], r, 0, TAU);
  }
  g.fill();
  if (!fog) tacWaterSplash(g, x1, y1, w, T, seed);
  g.restore();
}
/** 落點：一團水霧、向外擴的水圈與濺起的水珠 @param {any} g @param {number} x @param {number} y @param {number} w @param {number} T @param {number} seed */
function tacWaterSplash(g, x, y, w, T, seed) {
  const R = w * 4.6,
    gr = g.createRadialGradient(x, y, 0, x, y, R);
  gr.addColorStop(0, 'rgba(236,248,255,.78)');
  gr.addColorStop(0.35, 'rgba(186,222,248,.42)');
  gr.addColorStop(1, 'rgba(170,212,244,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, R, 0, TAU);
  g.fill();
  for (let i = 0; i < 2; i++) {
    const ph = (T * 1.3 + i / 2) % 1;
    g.strokeStyle = 'rgba(206,234,255,' + (0.55 * (1 - ph)).toFixed(3) + ')';
    g.lineWidth = Math.max(0.6, w * 0.24 * (1 - ph * 0.6));
    g.beginPath();
    g.ellipse(x, y, w * (1 + ph * 3.6), w * (0.8 + ph * 2.8), 0, 0, TAU);
    g.stroke();
  }
  g.fillStyle = 'rgba(232,246,255,.88)';
  g.beginPath();
  for (let i = 0; i < 14; i++) {
    const ph = (T * 1.8 + hsh(i + seed, 65)) % 1,
      an = hsh(i + seed, 66) * TAU,
      d = w * (0.8 + ph * (3 + 2 * hsh(i + seed, 67))),
      r = w * (0.34 - 0.24 * ph),
      px = x + Math.cos(an) * d,
      py = y + Math.sin(an) * d * 0.8;
    g.moveTo(px + r, py);
    g.arc(px, py, r, 0, TAU);
  }
  g.fill();
}
