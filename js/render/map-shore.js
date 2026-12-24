// 水岸線：把一格一格的水陸交界磨成連續曲線（水域遮罩先做小範圍平均，再取等高線）
'use strict';
let SHORE = /** @type {{src:any, W:Float32Array}} */ ({ src: null, W: new Float32Array(0) });
/** 每格的水域比例（自己與周圍 8 格加權平均） */
function shoreField() {
  if (SHORE.src === ROUTES && SHORE.W.length) return SHORE.W;
  const W = new Float32Array(N * N);
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      let a = 0,
        t = 0;
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const xx = Math.max(0, Math.min(N - 1, x + i)),
            yy = Math.max(0, Math.min(N - 1, y + j)),
            w = i && j ? 1 : i || j ? 2 : 5;
          t += w;
          if (TR[K(xx, yy)] === 1) a += w;
        }
      W[K(x, y)] = a / t;
    }
  SHORE = { src: ROUTES, W };
  return W;
}
const SHORE_LAND = ['#1f1d1a', '', '#16271b', '#1e2632', '#202b22', '#28301c', '#13292f', '#282c31'];
/** 沿岸重畫：陸地凸角削圓、水域凹角補岸，並描一道淺色水線 */
function shorePass(c, x0, x1, y0, y1) {
  if (c < 4) return;
  const W = shoreField(),
    line = [];
  for (let x = Math.max(0, x0 - 1); x < Math.min(N - 1, x1 + 1); x++)
    for (let y = Math.max(0, y0 - 1); y < Math.min(N - 1, y1 + 1); y++) {
      // 四個格心圍成的方塊：全是陸地或全是水就沒有岸線
      const k = K(x, y),
        wet = W[k] > 0.5;
      if (W[k + 1] > 0.5 === wet && W[k + N] > 0.5 === wet && W[k + N + 1] > 0.5 === wet) continue;
      const q = [
          [x, y],
          [x + 1, y],
          [x + 1, y + 1],
          [x, y + 1],
        ],
        v = q.map((p) => W[K(p[0], p[1])] - 0.5);
      // 直立碼頭（海軍基地、海巡署）不磨圓，岸線由園區自己畫
      if (q.some((p) => (lmkAt(p[0], p[1]) || { m: {} }).m.wet)) continue;
      const ld = q.find((p) => TR[K(p[0], p[1])] !== 1);
      if (ld)
        for (const p of q) {
          if (TR[K(p[0], p[1])] !== 1) continue;
          ctx.fillStyle = SHORE_LAND[TR[K(ld[0], ld[1])]];
          ctx.fillRect(
            (p[0] === x ? x + 0.5 : x + 1) * c - 0.3,
            (p[1] === y ? y + 0.5 : y + 1) * c - 0.3,
            c / 2 + 0.6,
            c / 2 + 0.6,
          );
        }
      ctx.fillStyle = '#0e2333';
      ctx.beginPath();
      let first = true;
      const cut = [];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4,
          put = (px, py) => {
            if (first) ctx.moveTo((px + 0.5) * c, (py + 0.5) * c);
            else ctx.lineTo((px + 0.5) * c, (py + 0.5) * c);
            first = false;
          };
        if (v[i] > 0) put(q[i][0], q[i][1]);
        if (v[i] > 0 !== v[j] > 0) {
          const t = v[i] / (v[i] - v[j]),
            px = q[i][0] + (q[j][0] - q[i][0]) * t,
            py = q[i][1] + (q[j][1] - q[i][1]) * t;
          put(px, py);
          cut.push([px, py]);
        }
      }
      ctx.fill();
      for (let i = 0; i + 1 < cut.length; i += 2) line.push([cut[i], cut[i + 1]]);
    }
  ctx.lineCap = 'round';
  for (const [col, w] of /** @type {[string, number][]} */ ([
    ['rgba(196,180,130,.28)', 0.16],
    ['rgba(150,200,225,.4)', 0.05],
  ])) {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(0.8, c * w);
    ctx.beginPath();
    for (const [a, b] of line) {
      ctx.moveTo((a[0] + 0.5) * c, (a[1] + 0.5) * c);
      ctx.lineTo((b[0] + 0.5) * c, (b[1] + 0.5) * c);
    }
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
