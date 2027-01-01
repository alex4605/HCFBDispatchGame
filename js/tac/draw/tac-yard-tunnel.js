// 隧道現場的地面：主隧道的路面、側牆、燈光與噴流風機，旁邊的避難坑道與連絡通道
'use strict';

/** 幾格合起來的範圍 @param {any} G @param {any[]} ns @returns {number[]} x0, y0, x1, y1 */
function ydSpan(G, ns) {
  const R = ns.map((n) => G.r(n.c));
  return [
    Math.min(...R.map((r) => r[0])),
    Math.min(...R.map((r) => r[1])),
    Math.max(...R.map((r) => r[0] + r[2])),
    Math.max(...R.map((r) => r[1] + r[3])),
  ];
}
/** 一座行車隧道：柏油、側牆與檢修步道、雙白實線、燈下的亮處 @param {any} g @param {number[]} b @param {number} M @param {() => number} rnd @param {number} lit 燈的亮度 */
function ydBore(g, b, M, rnd, lit) {
  const [x0, y0, x1, y1] = b,
    w = x1 - x0,
    h = y1 - y0,
    wk = Math.min(h * 0.07, M * 0.8);
  g.save();
  g.beginPath();
  g.rect(x0, y0, w, h);
  g.clip();
  g.fillStyle = '#2b2c2e';
  g.fillRect(x0, y0, w, h);
  for (let i = 0; i < (w * h) / 26; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.16)';
    g.fillRect(x0 + w * rnd(), y0 + h * rnd(), 1.3, 1);
  }
  // 輪跡與補丁
  for (const e of [0.25, 0.75])
    for (const q of [-0.8, 0.8]) {
      g.fillStyle = 'rgba(8,8,9,.2)';
      g.fillRect(x0, y0 + h * e + q * M - M * 0.17, w, M * 0.34);
    }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = 'rgba(12,12,14,.3)';
    g.fillRect(x0 + w * rnd(), y0 + h * (rnd() < 0.5 ? 0.14 : 0.58), M * (2 + 3 * rnd()), h * 0.26);
  }
  // 兩側：檢修步道、瓷磚牆面、反光導標
  for (const [y, k] of [
    [y0, 1],
    [y1, -1],
  ]) {
    const q = (/** @type {number} */ a, /** @type {number} */ d) => g.fillRect(x0, k > 0 ? y + a : y - a - d, w, d);
    g.fillStyle = '#5d5b55';
    q(0, wk);
    g.fillStyle = '#a9a69b';
    q(0, wk * 0.3);
    g.fillStyle = '#c9a02f';
    q(wk, 1.4);
    g.fillStyle = 'rgba(0,0,0,.4)';
    for (let x = x0; x < x1; x += M * 1.2) g.fillRect(x, k > 0 ? y : y - wk * 0.3, 0.8, wk * 0.3);
    g.fillStyle = '#e9c85a';
    for (let x = x0 + M * 3; x < x1; x += M * 6)
      g.fillRect(x, k > 0 ? y + wk * 0.55 : y - wk * 0.75, M * 0.22, wk * 0.25);
  }
  g.fillStyle = 'rgba(232,230,222,.72)';
  for (const d of [-0.16, 0.08]) g.fillRect(x0, y0 + h / 2 + d * M, w, Math.max(1, 0.1 * M));
  // 燈：兩排鈉燈在路面上的亮斑
  const gap = M * 5.5,
    R = Math.min(h * 0.34, M * 3.4);
  for (let x = x0 + gap / 2; x < x1; x += gap)
    for (const e of [0.2, 0.8]) {
      const y = y0 + h * e,
        q = g.createRadialGradient(x, y, 0, x, y, R);
      q.addColorStop(0, `rgba(255,206,128,${lit})`);
      q.addColorStop(1, 'rgba(255,206,128,0)');
      g.fillStyle = q;
      g.fillRect(x - R, y - R, R * 2, R * 2);
      g.fillStyle = 'rgba(255,232,184,.75)';
      g.fillRect(x - M * 0.5, e < 0.5 ? y0 + wk * 0.3 : y1 - wk * 0.3 - 1.6, M, 1.6);
    }
  g.restore();
}
/** 隧道現場整片的地面 @param {any} g @param {any} G @param {any} B @param {number} M 一公尺幾像素 */
function ydTunnel(g, G, B, M) {
  const N = B.L.N,
    rnd = ydRnd(fnSite(B) % 9973),
    sf = N.filter((/** @type {any} */ n) => n.safe),
    tb = ydSpan(
      G,
      N.filter((/** @type {any} */ n) => n.tube),
    ),
    xp = N.filter((/** @type {any} */ n) => n.xp);
  // 兩座隧道之間是岩盤
  g.fillStyle = '#24211c';
  g.fillRect(G.bx, G.by, G.bw, G.bh);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 3 ? 'rgba(92,84,70,.34)' : 'rgba(0,0,0,.3)';
    const q = M * (0.25 + 0.5 * rnd());
    ydBlob(g, G.bx + G.bw * rnd(), G.by + G.bh * rnd(), q, q * 0.7, rnd, 6);
    g.fill();
  }
  if (sf.length) {
    const b = ydSpan(G, sf);
    if (sf[0].twin) ydBore(g, b, M, rnd, 0.2);
    else {
      // 避難坑道：混凝土地坪、排水溝、綠色逃生指示燈
      const h = b[3] - b[1],
        w = b[2] - b[0];
      g.fillStyle = '#41443f';
      g.fillRect(b[0], b[1], w, h);
      g.fillStyle = 'rgba(0,0,0,.22)';
      for (let x = b[0]; x < b[2]; x += M * 3) g.fillRect(x, b[1], 1, h);
      for (let i = 0; i < 26; i++) {
        g.fillStyle = 'rgba(20,24,22,.16)';
        ydBlob(g, b[0] + w * rnd(), b[1] + h * (0.15 + 0.7 * rnd()), M * (0.5 + rnd()), M * 0.35, rnd, 7);
        g.fill();
      }
      g.fillStyle = '#2b2d2a';
      g.fillRect(b[0], b[1] + h * 0.08, w, Math.max(2, M * 0.3));
      g.fillStyle = '#8f8c82';
      g.fillRect(b[0], b[1], w, 2);
      g.fillRect(b[0], b[3] - 2, w, 2);
      for (let x = b[0] + M * 2; x < b[2]; x += M * 5) {
        const y = b[1] + h * 0.5,
          q = g.createRadialGradient(x, y, 0, x, y, h * 0.5);
        q.addColorStop(0, 'rgba(120,226,172,.2)');
        q.addColorStop(1, 'rgba(120,226,172,0)');
        g.fillStyle = q;
        g.fillRect(x - h * 0.5, b[1], h, h);
      }
    }
  }
  ydBore(g, tb, M, rnd, 0.27);
  for (const n of xp) {
    // 連絡通道：兩側混凝土牆，地上漆綠色的逃生步道
    const r = G.r(n.c),
      e = Math.max(2, M * 0.28);
    g.fillStyle = '#3c4640';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.fillStyle = 'rgba(52,150,104,.42)';
    g.fillRect(r[0] + r[2] * 0.3, r[1], r[2] * 0.4, r[3]);
    g.fillStyle = '#9a978c';
    g.fillRect(r[0], r[1], e, r[3]);
    g.fillRect(r[0] + r[2] - e, r[1], e, r[3]);
  }
  ydJets(g, G, B, M);
}
/** 噴流風機：吊在主隧道頂，一組兩支 @param {any} g @param {any} G @param {any} B @param {number} M */
function ydJets(g, G, B, M) {
  const b = ydSpan(
      G,
      B.L.N.filter((/** @type {any} */ n) => n.tube),
    ),
    y = (b[1] + b[3]) / 2,
    L = M * 2.6,
    D = M * 0.75;
  for (const f of [0.08, 0.92])
    for (const d of [-1, 1]) {
      const x = b[0] + (b[2] - b[0]) * f - L / 2,
        v = y + d * D * 0.72 - D / 2;
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(x + 2, v + 2, L, D);
      g.fillStyle = '#8d969b';
      g.fillRect(x, v, L, D);
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.fillRect(x, v + D * 0.18, L, D * 0.18);
      g.fillStyle = '#4d5559';
      for (const q of [0, 0.3, 0.68, 0.94]) g.fillRect(x + L * q, v, L * 0.06, D);
    }
}
