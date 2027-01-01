// 躺著傷患的急救外觀：去顫貼片與敞開的上衣、長背板、抽吸式固定擔架、SKED 捲式擔架
// 座標與 civLie 相同：頭朝 +x、以身長比例 L 為單位；要不要包裝由 ems-pack.js 決定
'use strict';

/** 未成年（或看起來像學生）的維持衣物，只看得到貼片與導線 @param {any} k civLook 的結果 */
const civCover = (k) => !!(k.kid || k.tod || k.teen);

/** 去顫貼片的位置（右鎖骨下、左側胸壁），以 L0 為單位 @param {any} k */
const civPadAt = (k) => [[0.31, -0.15], [0.07, 0.2]].map(([x, y]) => [0.64 * (1 - k.ht) + x * k.ht, y * k.ht]); // prettier-ignore

/**
 * 剪開的上衣：衣服往兩側攤開，男性露出胸口，女性保留內衣；已經裁在軀幹範圍內
 * @param {(x: number, y: number, w: number, h: number, c: string) => void} R @param {any} k @param {string} skin
 */
function civChestOpen(R, k, skin) {
  R(-0.3, -0.4, 0.8, 0.8, skin);
  if (k.fem) {
    const c = ['#e7ded6', '#6b7280', '#cbb9c9', '#334155'][k.sd % 4];
    R(0.04, -0.4, 0.17, 0.8, c);
    for (const y of [-0.17, 0.13]) R(0.2, y, 0.24, 0.04, c);
  } else R(0.1, -0.008, 0.2, 0.016, 'rgba(90,55,35,.16)');
  // 攤開在兩側的衣服
  for (const y of [-0.42, 0.25]) {
    R(-0.3, y, 0.72, 0.17, k.coat);
    R(-0.3, y < 0 ? y + 0.155 : y, 0.72, 0.015, 'rgba(0,0,0,.3)');
  }
}

/** 兩片去顫貼片與接到電擊器的導線；to 為電擊器的位置 @param {CanvasRenderingContext2D} g @param {number} L @param {any} k @param {number[]} [to] */
function civPads(g, L, k, to) {
  const P = civPadAt(k),
    s = L * 0.15;
  if (to) {
    g.strokeStyle = '#334155';
    g.lineWidth = Math.max(0.5, L * 0.03);
    g.beginPath();
    for (const [x, y] of P) {
      g.moveTo(x * L, y * L);
      g.quadraticCurveTo(x * L, to[1] * L * 0.8, to[0] * L, to[1] * L);
    }
    g.stroke();
  }
  for (const [x, y] of P) {
    g.fillStyle = '#f8fafc';
    scRR(g, x * L - s / 2, y * L - s / 2, s, s, s * 0.25);
    g.fill();
    g.strokeStyle = 'rgba(71,85,105,.7)';
    g.lineWidth = Math.max(0.4, L * 0.015);
    g.stroke();
    g.fillStyle = '#f59e0b';
    g.fillRect(x * L - s * 0.18, y * L - s * 0.18, s * 0.36, s * 0.36);
  }
}

/** 病人旁邊的電擊器 @param {CanvasRenderingContext2D} g @param {number} L @param {number[]} at */
function civAedBox(g, L, at) {
  const w = L * 0.42,
    h = L * 0.34;
  g.fillStyle = '#dc2626';
  scRR(g, at[0] * L - w / 2, at[1] * L - h / 2, w, h, L * 0.05);
  g.fill();
  g.fillStyle = '#0f2f1d';
  g.fillRect(at[0] * L - w * 0.34, at[1] * L - h * 0.3, w * 0.4, h * 0.42);
  g.fillStyle = '#facc15';
  g.fillRect(at[0] * L + w * 0.14, at[1] * L - h * 0.2, w * 0.2, h * 0.3);
}

/** 墊在身體下面的部分 @param {CanvasRenderingContext2D} g @param {number} L @param {string} pack */
function tacPackUnder(g, L, pack) {
  const rr = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ r, /** @type {string} */ c) => { g.fillStyle = c; scRR(g, x * L, y * L, w * L, h * L, r * L); g.fill(); }; // prettier-ignore
  if (pack === 'board') {
    rr(-1.06, -0.42, 2.04, 0.84, 0.2, '#a16207');
    rr(-1.04, -0.4, 2.0, 0.8, 0.18, '#facc15');
    // 兩側的手提孔
    for (const x of [-0.86, -0.5, -0.14, 0.22, 0.58])
      for (const y of [-0.37, 0.31]) rr(x, y, 0.2, 0.06, 0.03, '#713f12');
  } else if (pack === 'vac') {
    // 抽掉空氣後貼著身體變硬，邊緣高高隆起
    rr(-1.06, -0.5, 2.08, 1.0, 0.24, '#1e3a5f');
    rr(-1.02, -0.46, 2.0, 0.92, 0.22, '#3b74a8');
    rr(-0.96, -0.33, 1.9, 0.66, 0.2, '#2f5f8c');
    for (let i = 0; i < 6; i++) rr(-0.88 + i * 0.32, -0.46, 0.025, 0.92, 0, 'rgba(15,23,42,.22)');
    rr(-1.14, -0.06, 0.1, 0.12, 0.03, '#ef4444');
  } else if (pack === 'sked') {
    rr(-1.16, -0.46, 2.24, 0.92, 0.3, '#9a3412');
    rr(-1.13, -0.43, 2.18, 0.86, 0.28, '#ea580c');
  }
}

/** 一條橫過身體的固定帶與扣環 @param {CanvasRenderingContext2D} g @param {number} L @param {number} x @param {number} half @param {string} c @param {string} clip */
function tacPackStrap(g, L, x, half, c, clip) {
  g.fillStyle = c;
  g.fillRect(L * (x - 0.04), -L * half, L * 0.08, L * half * 2);
  g.fillStyle = clip;
  g.fillRect(L * (x - 0.05), -L * 0.05, L * 0.1, L * 0.1);
}

/** 蓋在身體上面的部分：固定帶、頭部固定器、SKED 捲起來的兩側；cpr 時胸口不綁 @param {CanvasRenderingContext2D} g @param {number} L @param {string} pack @param {boolean} cpr */
function tacPackOver(g, L, pack, cpr) {
  if (pack === 'sked') {
    // 塑膠板由兩側與腳端往上捲，只露出臉與身體中線
    g.fillStyle = '#f97316';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(-L * 1.1, s * L * 0.1);
      g.lineTo(-L * 0.72, s * L * 0.15);
      g.lineTo(L * 0.3, s * L * 0.2);
      g.quadraticCurveTo(L * 0.5, s * L * 0.3, L * 0.95, s * L * 0.3);
      g.lineTo(L * 0.95, s * L * 0.45);
      g.lineTo(-L * 0.9, s * L * 0.45);
      g.quadraticCurveTo(-L * 1.13, s * L * 0.45, -L * 1.13, s * L * 0.1);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(124,45,18,.75)';
      g.lineWidth = Math.max(0.5, L * 0.03);
      g.stroke();
    }
    for (const x of cpr ? [-0.8, -0.45] : [-0.8, -0.45, -0.1, 0.25]) tacPackStrap(g, L, x, 0.43, '#111827', '#cbd5e1');
    return;
  }
  const vac = pack === 'vac',
    half = vac ? 0.47 : 0.4;
  if (!cpr) {
    // 胸前交叉的帶子
    g.strokeStyle = vac ? '#dc2626' : '#1f2937';
    g.lineWidth = L * 0.07;
    g.beginPath();
    for (const s of [-1, 1]) {
      g.moveTo(L * 0.36, s * L * half * 0.75);
      g.lineTo(-L * 0.02, -s * L * half * 0.95);
    }
    g.stroke();
  }
  tacPackStrap(g, L, -0.22, half, vac ? '#facc15' : '#1f2937', '#cbd5e1');
  tacPackStrap(g, L, -0.62, half, vac ? '#16a34a' : '#1f2937', '#cbd5e1');
  // 頸圈與兩側頭部固定塊，額頭一條固定帶
  g.fillStyle = '#f1f5f9';
  g.fillRect(L * 0.4, -L * 0.13, L * 0.09, L * 0.26);
  for (const s of [-1, 1]) {
    g.fillStyle = vac ? '#3b74a8' : '#dc2626';
    scRR(g, L * 0.5, s > 0 ? L * 0.19 : -L * 0.33, L * 0.32, L * 0.14, L * 0.04);
    g.fill();
  }
  g.fillStyle = 'rgba(248,250,252,.95)';
  g.fillRect(L * 0.72, -L * 0.33, L * 0.045, L * 0.66);
}
