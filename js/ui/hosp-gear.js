// 急診俯視圖的醫療設備：監視器、落地式超音波、電擊器急救車、呼吸器、輸液幫浦、心電圖機、急救包
// 座標都用公尺，只畫不改狀態
'use strict';

/** 螢幕上往右跑的波形 @param {any} G @param {number} x @param {number} y @param {number} w @param {number} t @param {string} col */
function hospTrace(G, x, y, w, t, col) {
  const q = (t * 0.7) % 1;
  G.R(x, y, w * q, 0.07, col);
  G.R(x + w * q * 0.7, y - 0.12, 0.06, 0.24, col);
}

/** 生理監視器（帶腳架） @param {any} G @param {number} x @param {number} y @param {boolean} on @param {number} t @param {number} crit */
function hospMonitor(G, x, y, on, t, crit) {
  G.R(x, y, 0.62, 0.7, '#64748b');
  G.R(x + 0.05, y + 0.05, 0.52, 0.6, '#0f172a');
  if (!on) return;
  hospTrace(G, x + 0.09, y + 0.2, 0.42, t * (crit ? 1.8 : 1), '#4ade80');
  hospTrace(G, x + 0.09, y + 0.38, 0.42, t * 0.9 + 0.3, '#38bdf8');
  G.R(x + 0.09, y + 0.52, 0.42, 0.06, crit && Math.sin(t * 6) > 0 ? '#f87171' : '#facc15');
}

/** 落地式超音波：四輪底座、控制台、螢幕與探頭 @param {any} G @param {number} x @param {number} y @param {boolean} on @param {number} t */
function hospEcho(G, x, y, on, t) {
  for (const [a, b] of [[-0.06, 0], [0.76, 0], [-0.06, 0.8], [0.76, 0.8]]) G.R(x + a, y + b, 0.16, 0.18, '#1f2937'); // prettier-ignore
  G.R(x, y, 0.86, 0.96, '#e2e8f0');
  G.R(x + 0.08, y + 0.52, 0.7, 0.34, '#94a3b8');
  G.R(x + 0.08, y + 0.06, 0.7, 0.4, '#0f172a');
  // 扇形影像
  if (on) for (let i = 0; i < 4; i++) G.R(x + 0.38 - i * 0.06, y + 0.12 + i * 0.07, 0.1 + i * 0.12, 0.06, i === 2 && Math.sin(t * 7) > 0 ? '#f87171' : '#cbd5e1'); // prettier-ignore
  G.R(x - 0.14, y + 0.6, 0.1, 0.22, '#334155');
}

/** 電擊器放在紅色急救車上，兩側是電擊板 @param {any} G @param {number} x @param {number} y @param {boolean} on @param {number} t */
function hospDefib(G, x, y, on, t) {
  G.R(x, y, 0.86, 0.95, '#b91c1c');
  for (let i = 0; i < 3; i++) G.R(x + 0.06, y + 0.66 + i * 0.1, 0.74, 0.04, '#fca5a5');
  G.R(x + 0.12, y + 0.08, 0.62, 0.5, '#facc15');
  G.R(x + 0.2, y + 0.14, 0.32, 0.26, '#0f172a');
  if (on) hospTrace(G, x + 0.22, y + 0.28, 0.26, t * 1.6, '#4ade80');
  G.R(x + 0.58, y + 0.16, 0.1, 0.14, on && Math.sin(t * 8) > 0.4 ? '#ef4444' : '#7f1d1d');
  G.R(x - 0.1, y + 0.14, 0.14, 0.3, '#1f2937');
  G.R(x + 0.8, y + 0.14, 0.14, 0.3, '#1f2937');
}

/** 呼吸器：螢幕、風箱起伏與管路 @param {any} G @param {number} x @param {number} y @param {boolean} on @param {number} t */
function hospVent(G, x, y, on, t) {
  G.R(x, y, 0.72, 0.85, '#cbd5e1');
  G.R(x + 0.08, y + 0.06, 0.56, 0.34, '#0f172a');
  if (on) hospTrace(G, x + 0.12, y + 0.24, 0.44, t * 0.5, '#a78bfa');
  const h = on ? 0.14 + Math.abs(Math.sin(t * 1.3)) * 0.18 : 0.1;
  G.R(x + 0.1, y + 0.78 - h, 0.3, h, '#7dd3fc');
  G.R(x - 0.36, y + 0.5, 0.36, 0.07, '#e0f2fe');
  G.R(x - 0.36, y + 0.62, 0.36, 0.07, '#bae6fd');
}

/** 輸液幫浦塔 @param {any} G @param {number} x @param {number} y @param {boolean} on @param {number} t */
function hospPump(G, x, y, on, t) {
  G.R(x, y, 0.32, 0.9, '#94a3b8');
  for (let i = 0; i < 3; i++) {
    G.R(x + 0.04, y + 0.06 + i * 0.28, 0.24, 0.2, '#f8fafc');
    if (on) G.R(x + 0.08, y + 0.12 + i * 0.28, 0.08, 0.08, (t * 2 + i) % 3 < 2 ? '#22c55e' : '#f59e0b');
  }
}

/** 心電圖機 @param {any} G @param {number} x @param {number} y */
function hospEcgCart(G, x, y) {
  G.R(x, y, 0.78, 0.62, '#e2e8f0');
  G.R(x + 0.08, y + 0.08, 0.36, 0.28, '#0f172a');
  G.R(x + 0.5, y + 0.06, 0.2, 0.5, '#fecdd3');
}

/** 正在做心電圖：導線接到胸前，紙帶慢慢印出來 @param {any} G @param {{ x: number, y: number, p: number }} e @param {boolean} fem */
function hospEcgOn(G, e, fem) {
  const x = e.x + 0.62,
    y = e.y - 1.5;
  hospEcgCart(G, x, y);
  for (let i = 0; i < 4; i++) {
    // 女性的電極片在衣服底下，導線由領口拉出來
    if (!fem) G.R(e.x - 0.2 + i * 0.12, e.y - 0.02 + i * 0.1, 0.07, 0.07, i % 2 ? '#ef4444' : '#facc15');
    else G.R(e.x - 0.04 + i * 0.03, e.y - 0.34 - i * 0.02, 0.24 + i * 0.02, 0.03, 'rgba(51,65,85,.8)');
    G.R(e.x + 0.18 + i * 0.05, e.y - 0.9 + i * 0.05, 0.04, 0.95, 'rgba(51,65,85,.7)');
  }
  // 報告紙
  const h = Math.max(0, Math.min(1, e.p)) * 0.9;
  G.R(x + 0.8, y + 0.1, 0.42, h, '#fff1f2');
  if (h > 0.3) hospTrace(G, x + 0.84, y + 0.24, 0.34, G.t, '#be123c');
}

/** 出勤用的大背包：底色、反光條與標示 @param {any} G @param {number} x @param {number} y @param {string} col @param {string} n */
function hospBag(G, x, y, col, n) {
  const w = n.length > 3 ? 1.65 : 1.3;
  G.R(x, y, w, 0.78, col);
  G.R(x + 0.1, y + 0.66, w - 0.2, 0.07, '#fef08a');
  G.R(x + w / 2 - 0.22, y - 0.1, 0.45, 0.12, '#1f2937');
  G.T(n, x + w / 2, y + 0.32, 0.6, '#fff', 700);
}
