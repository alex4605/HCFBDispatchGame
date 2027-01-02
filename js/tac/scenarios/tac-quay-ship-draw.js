// 港區的船與裝卸機具：貨櫃、橋式機門腳、貨輪甲板與艙口、剖開的貨艙、還在晃的貨櫃輪；接在 tac-port-draw.js 之後
// 只負責畫面。不會動的部分用 tacSprite 存起來
'use strict';

/** 一只貨櫃：車頂的浪板紋、四角的吊孔與櫃門的鎖桿 @param {any} g @param {number} x @param {number} y @param {number} w @param {number} h @param {string} col */
function quayBox(g, x, y, w, h, col) {
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x + 2, y + 2, w, h);
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(0,0,0,.2)';
  for (let i = x + 4; i < x + w - 4; i += 4) g.fillRect(i, y + 1.5, 1.2, h - 3);
  g.fillStyle = 'rgba(255,255,255,.14)';
  for (let i = x + 5.4; i < x + w - 4; i += 4) g.fillRect(i, y + 1.5, 0.9, h - 3);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(x + w - 2.6, y + 1, 0.8, h - 2);
  g.strokeStyle = 'rgba(255,255,255,.3)';
  g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.fillStyle = '#1c2024';
  const q = Math.min(2.2, h * 0.14);
  for (const a of [x + 0.5, x + w - 0.5 - q]) for (const b of [y + 0.5, y + h - 0.5 - q]) g.fillRect(a, b, q, q);
}
/** 橋式機的門腳：箱型鋼柱、斜撐、走道爬梯、軌道上的輪組；夾軌器夾好亮綠燈 @param {any} g @param {any} B @param {number[]} r */
function quayLeg(g, B, r) {
  const [x, y, w, h] = r,
    ok = !!(B.pact.lockc && B.pact.lockc.st === 2),
    a = w * 0.17,
    L = x + w * 0.2,
    R = x + w * 0.63,
    bar = (/** @type {number[]} */ p, /** @type {number} */ lw) => {
      raLine(g, [p[0] + 3, p[1] + 4, p[2] + 3, p[3] + 4], 'rgba(0,0,0,.3)', lw);
      raLine(g, p, '#8f2c1e', lw);
      raLine(g, p, '#cf4f36', lw * 0.62);
    };
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.fillRect(L + 4, y + 5, R + a - L, h);
  // 斜撐與橫樑
  bar([L + a / 2, y + h * 0.08, R + a / 2, y + h * 0.5], w * 0.055);
  bar([R + a / 2, y + h * 0.5, L + a / 2, y + h * 0.92], w * 0.055);
  bar([L + a, y + h * 0.5, R, y + h * 0.5], w * 0.07);
  for (const q of [L, R]) {
    g.fillStyle = '#b53d28';
    g.fillRect(q, y, a, h);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.fillRect(q + a * 0.12, y, a * 0.14, h);
    g.fillStyle = 'rgba(0,0,0,.24)';
    g.fillRect(q + a * 0.78, y, a * 0.22, h);
    for (let i = 1; i < 7; i++) {
      g.fillRect(q, y + (h * i) / 7, a, 1.2);
      for (const e of [0.2, 0.8]) raDot(g, q + a * e, y + (h * i) / 7 - 2.5, 0.8, 'rgba(0,0,0,.4)');
    }
  }
  // 右柱外側的爬梯與平台
  const t = R + a + 2,
    tw = Math.min(w * 0.1, x + w - t - 2);
  g.fillStyle = '#6d747a';
  g.fillRect(t, y + h * 0.16, tw, h * 0.68);
  g.fillStyle = '#2a2e32';
  for (let i = 0; i < 18; i++) g.fillRect(t + 1, y + h * (0.17 + i * 0.037), tw - 2, 1.1);
  raLine(g, [t, y + h * 0.16, t, y + h * 0.84], '#e0b32e', 1.1);
  raLine(g, [t + tw, y + h * 0.16, t + tw, y + h * 0.84], '#e0b32e', 1.1);
  // 電纜捲盤
  const c = [(L + a + R) / 2, y + h * 0.3],
    cr = Math.min(w * 0.1, h * 0.09);
  raDot(g, c[0] + 2, c[1] + 2, cr, 'rgba(0,0,0,.4)');
  for (const [k, col] of /** @type {[number, string][]} */ ([[1, '#2a2e32'], [0.78, '#c9912a'], [0.55, '#22262a'], [0.25, '#9aa1a6']])) raDot(g, c[0], c[1], cr * k, col); // prettier-ignore
  // 兩頭的輪組：四個輪子、斜紋保險桿、夾軌器
  for (const q of [0.035, 0.865]) {
    const by = y + h * q,
      bh = h * 0.1;
    wkBox(g, x + w * 0.13 + 2, by + 3, w * 0.74, bh, 2, 'rgba(0,0,0,.35)');
    wkBox(g, x + w * 0.13, by, w * 0.74, bh, 2, '#3b4045', 1);
    for (let i = 0; i < 4; i++) {
      wkBox(g, x + w * (0.2 + i * 0.165), by + bh * 0.2, w * 0.1, bh * 0.6, 2, '#1a1c1e', 0.6);
      raDot(g, x + w * (0.25 + i * 0.165), by + bh * 0.5, bh * 0.16, '#8d959b');
    }
    wkStripe(g, x + w * 0.1, by, w * 0.045, bh, 1, bh * 0.2);
    wkStripe(g, x + w * 0.855, by, w * 0.045, bh, 1, bh * 0.2);
    const lit = ok ? '#4fe08a' : '#ff6a4a';
    raDot(g, x + w * 0.5, by + bh * 0.5, bh * 0.3, ok ? 'rgba(79,224,138,.35)' : 'rgba(255,106,74,.3)');
    raDot(g, x + w * 0.5, by + bh * 0.5, bh * 0.15, lit);
  }
}
/** 甲板：焊縫、止滑漆的走道、銹痕，和甲板上的管線、通風筒、繫纜樁 @param {any} g @param {number[]} r @param {number} seed @param {number} M @param {boolean} kit 要不要擺東西 */
function quayDeck(g, r, seed, M, kit) {
  const [a, b, w, h] = r,
    f = ydRnd(seed * 31 + 3);
  g.fillStyle = '#74403a';
  g.fillRect(a, b, w + 1, h + 1);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = ['rgba(150,84,52,.22)', 'rgba(0,0,0,.13)', 'rgba(190,140,110,.1)'][i % 3];
    ydBlob(g, a + w * f(), b + h * f(), M * (0.3 + f()), M * (0.16 + 0.4 * f()), f, 8);
    g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.24)';
  for (let y = Math.ceil(b / (M * 1.5)) * M * 1.5; y < b + h; y += M * 1.5) g.fillRect(a, y, w + 1, 1);
  for (let x = Math.ceil(a / (M * 3)) * M * 3; x < a + w; x += M * 3) g.fillRect(x, b, 1, h + 1);
  if (!kit) return;
  // 綠色止滑走道
  const y = b + h * 0.06;
  g.fillStyle = '#3f6b55';
  g.fillRect(a, y, w + 1, M * 0.9);
  g.fillStyle = 'rgba(240,236,220,.55)';
  for (const q of [y, y + M * 0.9 - 1]) g.fillRect(a, q, w + 1, 1.2);
  // 沿著船舷的管線與支架
  const py = b + h * 0.9;
  for (const [o, c] of /** @type {[number, string][]} */ ([[0, '#b7bdc2'], [0.2, '#a9443a'], [0.4, '#c9a63a']])) {
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(a, py - o * M + 1.5, w + 1, M * 0.12);
    g.fillStyle = c;
    g.fillRect(a, py - o * M, w + 1, M * 0.11);
  } // prettier-ignore
  g.fillStyle = '#2f3438';
  for (let x = a + M * 0.5; x < a + w; x += M * 1.8) g.fillRect(x, py - M * 0.46, M * 0.12, M * 0.64);
  // 通風筒：蘑菇頭
  for (let i = 0; i < Math.max(1, Math.floor(w / (M * 4))); i++) {
    const x = a + w * (0.25 + 0.5 * i) + M * (f() - 0.5),
      v = b + h * (0.34 + 0.1 * f());
    raDot(g, x + M * 0.1, v + M * 0.13, M * 0.42, 'rgba(0,0,0,.4)');
    raDot(g, x, v, M * 0.42, '#b9beba');
    raDot(g, x - M * 0.05, v - M * 0.06, M * 0.3, '#dadedb');
    raDot(g, x, v, M * 0.08, '#6d747a');
  }
  // 雙柱繫纜樁與盤好的纜繩
  const x = a + w * (0.3 + 0.35 * f()),
    v = b + h * 0.62;
  wkBox(g, x - M * 0.75, v - M * 0.3, M * 1.5, M * 0.6, M * 0.08, '#2f3438', 0.8);
  for (const k of [-0.42, 0.42]) {
    raDot(g, x + k * M, v, M * 0.22, '#15181b');
    raDot(g, x + k * M - M * 0.04, v - M * 0.05, M * 0.14, '#575e64');
  }
  if (w > M * 5) {
    g.strokeStyle = '#c9b27a';
    g.lineWidth = Math.max(0.9, M * 0.09);
    for (const q of [0.5, 0.38, 0.26, 0.14]) {
      g.beginPath();
      g.arc(x + M * 1.7, v + M * 0.1, q * M, 0, TAU);
      g.stroke();
    }
  }
}
/** 艙口：圍壁、兩側收起來的摺疊艙蓋、下艙的直梯；沒開的那一個蓋著艙蓋 @param {any} g @param {number[]} r @param {number} M @param {boolean} open @param {boolean} lad */
function quayHatch(g, r, M, open, lad) {
  const [a, b, w, h] = r,
    [x, y, W, H] = [a + w * 0.1, b + h * 0.12, w * 0.8, h * 0.76],
    e = Math.min(M * 0.34, W * 0.08);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x + 3, y + 4, W, H);
  g.fillStyle = '#d8b23a';
  g.fillRect(x, y, W, H);
  // 圍壁外的加強肋
  g.fillStyle = 'rgba(0,0,0,.25)';
  for (let i = 1; i < 8; i++) for (const q of [y, y + H - e]) g.fillRect(x + (W * i) / 8, q, 1.3, e);
  for (let i = 1; i < 8; i++) for (const q of [x, x + W - e]) g.fillRect(q, y + (H * i) / 8, e, 1.3);
  const [ix, iy, iw, ih] = [x + e, y + e, W - e * 2, H - e * 2];
  if (!open) {
    const n = 4;
    for (let i = 0; i < n; i++) {
      wkBox(g, ix + (iw * i) / n + 0.7, iy, iw / n - 1.4, ih, 1, '#8b9298', 0.9);
      g.fillStyle = 'rgba(255,255,255,.16)';
      g.fillRect(ix + (iw * i) / n + 2, iy + 2, iw / n - 5, 1.6);
      g.fillStyle = 'rgba(0,0,0,.2)';
      for (const q of [0.33, 0.66]) g.fillRect(ix + (iw * i) / n + 2, iy + ih * q, iw / n - 5, 1.2);
      for (const q of [0.06, 0.94]) raDot(g, ix + (iw * (i + 0.5)) / n, iy + ih * q, M * 0.09, '#33393e');
    }
    return;
  }
  // 往下看：四周的艙壁有光，中間是黑的，底下隱約看得到貨
  g.fillStyle = '#4a302b';
  g.fillRect(ix, iy, iw, ih);
  g.fillStyle = '#1a1413';
  g.fillRect(ix + M * 0.3, iy + M * 0.36, iw - M * 0.6, ih - M * 0.6);
  g.fillStyle = '#090a0b';
  g.fillRect(ix + M * 0.6, iy + M * 0.7, iw - M * 1.2, ih - M * 1.1);
  const f = ydRnd(17);
  g.fillStyle = 'rgba(138,114,71,.34)';
  ydBlob(g, x + W * 0.5, y + H * 0.58, iw * 0.26, ih * 0.2, f, 10);
  g.fill();
  // 摺起來的艙蓋立在兩端
  for (const q of [x - M * 0.1, x + W - M * 0.34]) {
    wkBox(g, q, y + H * 0.06, M * 0.44, H * 0.88, 1, '#8b9298', 0.9);
    g.fillStyle = 'rgba(0,0,0,.35)';
    for (const k of [0.14, 0.27]) g.fillRect(q + k * M, y + H * 0.07, 1, H * 0.86);
  }
  if (!lad) return;
  const lx = x + W * 0.5,
    lw = M * 0.3;
  for (const k of [-1, 1])
    raLine(g, [lx + k * lw, iy - M * 0.3, lx + k * lw * 0.7, iy + ih * 0.86], '#d5d9dc', Math.max(1.1, M * 0.08));
  const n = Math.max(5, Math.round(ih / (M * 0.36)));
  for (let i = 0; i < n; i++) {
    const u = i / n,
      q = lw * (1 - 0.3 * u);
    raLine(g, [lx - q, iy + ih * 0.86 * u, lx + q, iy + ih * 0.86 * u], 'rgba(213,217,220,' + (0.95 - u * 0.5).toFixed(2) + ')', Math.max(0.9, M * 0.06)); // prettier-ignore
  }
}
/** 剖開的貨艙：艙壁的肋骨與縱樑、斜靠的直梯、一整片散裝貨，抓斗挖過的地方凹下去 @param {any} g @param {number[]} r @param {number[]} u 整個貨艙 @param {number} M */
function quayHoldIn(g, r, u, M) {
  const [x, y, w, h] = u,
    f = ydRnd(43);
  g.fillStyle = '#1b1a1a';
  g.fillRect(x, y, w, h);
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, 'rgba(116,70,58,.75)');
  gr.addColorStop(0.5, 'rgba(70,44,38,.5)');
  gr.addColorStop(1, 'rgba(20,16,15,.3)');
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? 'rgba(160,92,54,.16)' : 'rgba(0,0,0,.18)';
    const q = x + w * f();
    g.fillRect(q, y + h * 0.3 * f(), M * (0.1 + 0.2 * f()), h * (0.15 + 0.3 * f()));
  }
  // 肋骨：受光面與影子
  for (let q = x + M * 0.3; q < x + w; q += M * 1.5) {
    g.fillStyle = '#0f0e0e';
    g.fillRect(q + M * 0.16, y, M * 0.12, h);
    g.fillStyle = '#6b443b';
    g.fillRect(q, y, M * 0.17, h);
    g.fillStyle = 'rgba(255,220,200,.16)';
    g.fillRect(q, y, 1, h);
  }
  g.fillStyle = '#5a3932';
  for (const k of [0, 0.3]) g.fillRect(x, y + h * k, w, M * 0.26);
  g.fillStyle = 'rgba(0,0,0,.4)';
  for (const k of [0, 0.3]) g.fillRect(x, y + h * k + M * 0.26, w, M * 0.08);
  // 貨面：高低起伏的一整片
  const top = (/** @type {number} */ q) => {
      const v = (q - x) / w;
      return y + h * (0.56 + 0.07 * Math.sin(v * 9.5) + 0.035 * Math.sin(v * 23 + 1) - 0.05 * Math.cos(v * 4));
    },
    face = (/** @type {number} */ d, /** @type {string} */ col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x, y + h);
      for (let i = 0; i <= 60; i++)
        g.lineTo(x + (w * i) / 60, top(x + (w * i) / 60) + d * h * (1 + 0.3 * Math.sin(i * 0.9 + d * 40)));
      g.lineTo(x + w, y + h);
      g.fill();
    };
  face(-0.02, 'rgba(0,0,0,.4)');
  face(0, '#a78b58');
  face(0.05, '#957a4a');
  face(0.14, '#82693e');
  face(0.26, '#6d5733');
  // 顆粒與滑落的紋路，只灑在這一格
  const n = Math.min(900, Math.round((r[2] * h * 9) / (M * M))),
    cs = ['#c9ad74', '#6a5430', '#b3955c', '#57452a'],
    p = ydRnd(Math.round(r[0]) + 7);
  for (let i = 0; i < n; i++) {
    const a = r[0] + r[2] * p(),
      t = top(a) + M * 0.1,
      b = t + (y + h - t) * p();
    g.fillStyle = cs[i % 4];
    g.globalAlpha = 0.5;
    g.fillRect(a, b, M * 0.07, M * 0.045);
  }
  g.globalAlpha = 1;
  // 靠在艙壁的直梯，埋進貨裡
  const lx = x + w * 0.5;
  for (const k of [-0.28, 0.28])
    raLine(g, [lx + k * M, y, lx + k * M, top(lx) + M * 0.2], '#b9bfc3', Math.max(1, M * 0.08));
  for (let q = y + M * 0.25; q < top(lx); q += M * 0.38)
    raLine(g, [lx - M * 0.28, q, lx + M * 0.28, q], '#b9bfc3', Math.max(0.9, M * 0.06));
}
/** 貨輪甲板、艙口與貨艙的一格 @param {any} g @param {any} G @param {any} B @param {any} n @param {any} x @param {number[]} r @param {string} k */
function quayHold(g, G, B, n, x, r, k) {
  const M = tacPR(G.t) * 2.7,
    open = k === 'hatch' || !!(B.pact.cover && B.pact.cover.st === 2);
  tacSprite(
    g,
    'qh' + n.c,
    [r, k, open].join(),
    [r[0], r[1], r[0] + r[2] + 1, r[1] + r[3] + 1],
    (q) => {
      q.beginPath();
      q.rect(r[0], r[1], r[2] + 1, r[3] + 1);
      q.clip();
      if (k === 'hold') return quayHoldIn(q, r, quayUnion(G, B, /^hold$/), M);
      quayDeck(q, r, n.c, M, k === 'sdeck');
      if (k !== 'sdeck') quayHatch(q, r, M, open, k === 'hatch');
    },
    true,
  );
  if (k !== 'hold') return;
  // 缺氧越嚴重顏色越深
  const d = Math.max(0, 21 - (x.o2 || 21)) / 12;
  if (d <= 0) return;
  g.fillStyle = 'rgba(120,60,150,' + Math.min(0.32, d * 0.4).toFixed(3) + ')';
  g.fillRect(r[0], r[1], r[2] + 1, r[3] + 1);
}
/** 駕駛臺：一層一層往上縮的白色艙房、前緣的大片窗、雷達桅、煙囪與兩側的橘色救生艇 @param {any} g @param {number} x @param {number} y @param {number} w @param {number} h */
function quayBridge(g, x, y, w, h) {
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x + 4, y + 5, w, h);
  wkBox(g, x, y, w, h, 2, '#cfd1c8', 1);
  // 甲板室外側的走道欄杆
  g.strokeStyle = 'rgba(70,80,88,.6)';
  g.lineWidth = 0.9;
  g.strokeRect(x + 2, y + 2, w - 4, h - 4);
  const [ix, iy, iw, ih] = [x + w * 0.14, y + h * 0.16, w * 0.78, h * 0.7];
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(ix + 2, iy + 3, iw, ih);
  wkBox(g, ix, iy, iw, ih, 2, '#eceae0', 0.9);
  wkBox(g, ix + iw * 0.8, iy - h * 0.1, iw * 0.2, ih + h * 0.2, 1, '#e2e0d6', 0.8); // 兩舷伸出去的駕駛臺翼
  g.fillStyle = '#1d3346';
  g.fillRect(ix + iw * 0.92, iy - h * 0.08, iw * 0.07, ih + h * 0.16);
  g.fillStyle = '#eceae0';
  for (let i = 1; i < 12; i++) g.fillRect(ix + iw * 0.92, iy - h * 0.08 + ((ih + h * 0.16) * i) / 12, iw * 0.07, 1.2);
  // 煙囪
  wkBox(g, ix + iw * 0.06, iy + ih * 0.34, iw * 0.3, ih * 0.3, 3, '#27445a', 1);
  g.fillStyle = '#d27a2c';
  g.fillRect(ix + iw * 0.06, iy + ih * 0.45, iw * 0.3, ih * 0.08);
  for (const k of [0.15, 0.27]) raDot(g, ix + iw * k, iy + ih * 0.49, Math.max(1.2, iw * 0.035), '#0d0f11');
  // 雷達桅與天線
  const c = [ix + iw * 0.6, iy + ih * 0.5];
  raLine(g, [c[0], c[1] - ih * 0.14, c[0], c[1] + ih * 0.14], '#5b646b', 2.2);
  raDot(g, c[0], c[1], 2.4, '#8d959b');
  raDot(g, ix + iw * 0.55, iy + ih * 0.2, iw * 0.07, '#f6f6f2');
  // 救生艇
  for (const q of [y + h * 0.05, y + h * 0.9]) {
    g.fillStyle = '#e0702a';
    g.beginPath();
    g.ellipse(x + w * 0.42, q + h * 0.025, w * 0.22, h * 0.04, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#f0a468';
    g.fillRect(x + w * 0.3, q + h * 0.018, w * 0.24, h * 0.012);
  }
}
/** 靠在碼頭外、還在晃的貨輪；拖船頂住後就不動 @param {any} g @param {any} G @param {any} B */
function quayShip(g, G, B) {
  const u = quayUnion(G, B, /^ship$/),
    st = B.pact.tug ? B.pact.tug.st : 2,
    m = g.getTransform ? g.getTransform() : null,
    z = (m && m.a) || 1,
    // 晃動取整數像素，存好的圖才能直接挪過去貼
    sw = st === 2 ? 0 : Math.round(Math.sin(S.t * 0.8) * 4 * z) / z;
  quaySea(g, u, '#123f5c');
  const L = u[2] * 0.96,
    W = u[3] * 1.5;
  g.save();
  g.translate(u[0] + u[2] / 2, u[1] + 6 + W / 2 + sw);
  tacSprite(g, 'qship', [L, W].join(), [-L / 2 - 2, -W / 2 - 2, L / 2 + 2, u[3] - W / 2 + 8], (q) => quayShipTop(q, L, W), true); // prettier-ignore
  g.restore();
}
/** 貨輪整艘的俯視圖，中心在原點 @param {any} g @param {number} L @param {number} W */
function quayShipTop(g, L, W) {
  tacShipPath(g, L, W, W * 0.6, W * 0.2, 0);
  g.fillStyle = '#7a2f28';
  g.fill();
  g.save();
  g.clip();
  tacShipPath(g, L - 12, W - 14, W * 0.56, W * 0.18, 0);
  g.fillStyle = '#4d5a52';
  g.fill();
  g.strokeStyle = '#d5d9d2';
  g.lineWidth = 1.1;
  g.setLineDash([2, 3]);
  g.stroke();
  g.setLineDash([]);
  const f = ydRnd(61);
  for (let i = 0; i < 22; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,.12)' : 'rgba(150,92,60,.18)';
    ydBlob(g, L * (f() - 0.5), W * (f() - 0.5), 9 + 12 * f(), 4 + 4 * f(), f, 8);
    g.fill();
  }
  // 貨艙一排一排：艙蓋、繫固橋與貨櫃
  const bw = L * 0.072,
    bh = W * 0.13;
  for (let i = 0; i < 9; i++) {
    const x = -L * 0.26 + i * bw;
    g.fillStyle = '#39423d';
    g.fillRect(x - 1, -W * 0.44, L * 0.068, W * 0.56);
    g.fillStyle = '#9aa39c';
    g.fillRect(x + L * 0.0675, -W * 0.45, L * 0.003, W);
    for (let j = 0; j < 4; j++) quayBox(g, x, -W * 0.42 + j * bh, L * 0.066, W * 0.115, QUAY_BOX[Math.floor(hsh(i * 7 + j, 96) * 6)]); // prettier-ignore
  }
  quayBridge(g, -L * 0.45, -W * 0.43, L * 0.15, W * 0.84);
  // 船頭：錨機、錨鏈、繫纜樁
  const x = L * 0.415;
  wkBox(g, x - L * 0.012, -W * 0.3, L * 0.03, W * 0.13, 2, '#2f3438', 0.9);
  raDot(g, x + L * 0.003, -W * 0.235, W * 0.035, '#c9912a');
  raLine(g, [x + L * 0.02, -W * 0.235, x + L * 0.05, -W * 0.18], '#15181b', 2);
  for (const q of [-0.1, 0.02]) for (const e of [0, 0.012]) raDot(g, x + L * (0.01 + e), W * q, 2, '#15181b');
  g.restore();
  tacShipPath(g, L, W, W * 0.6, W * 0.2, 0);
  g.strokeStyle = 'rgba(0,0,0,.4)';
  g.lineWidth = 1.2;
  g.stroke();
}
