// 工程車俯視圖：拖吊車、高公局防撞緩衝車、垃圾車斗、槽車槽體、電力工程車、化災偵檢車、行動中風救護車、堆高機
// 一律車頭朝 +x、中心在原點；和民車 tacRdCivCar 同一種質感（圓角、擋風玻璃、暗邊），警示燈在夜色變暗之後才畫
'use strict';

/** 圓角色塊 @param {CanvasRenderingContext2D} g */
function wkBox(g, x, y, w, h, r, col, edge = 0) {
  g.fillStyle = col;
  tacRdRR(g, x, y, w, h, r);
  g.fill();
  if (!edge) return;
  g.strokeStyle = 'rgba(0,0,0,.4)';
  g.lineWidth = edge;
  g.stroke();
}
/** 影子與露在車身外一點點的輪胎 @param {number[]} ax 輪軸位置（佔車長 -0.5～0.5） */
function wkBase(g, len, wid, ax) {
  wkBox(g, -len / 2 + wid * 0.09, -wid / 2 + wid * 0.12, len, wid, wid * 0.16, 'rgba(0,0,0,.35)');
  g.fillStyle = '#15171a';
  for (const a of ax)
    for (const s of [-1, 1]) g.fillRect(a * len - wid * 0.17, s * wid * 0.5 - wid * 0.05, wid * 0.34, wid * 0.1);
}
/** 車頭：車頂、擋風玻璃、後照鏡、大燈 @param {number} f 車頭前緣 @param {number} cab 車頭長 */
function wkCab(g, f, cab, wid, col) {
  const hw = wid / 2,
    e = Math.max(0.5, wid * 0.03);
  g.fillStyle = '#22262b';
  for (const s of [-1, 1]) g.fillRect(f - cab * 0.3, s * hw * 1.08 - wid * 0.04, cab * 0.1, wid * 0.08);
  wkBox(g, f - cab, -hw * 0.95, cab, wid * 0.95, wid * 0.14, col, e);
  wkBox(g, f - cab * 0.36, -hw * 0.8, cab * 0.22, wid * 0.8, wid * 0.07, '#1e2a36');
  g.fillStyle = 'rgba(255,255,255,.14)';
  tacRdRR(g, f - cab * 0.88, -hw * 0.7, cab * 0.44, wid * 0.7, wid * 0.08);
  g.fill();
  g.fillStyle = '#f5f1dc';
  for (const s of [-1, 1]) g.fillRect(f - cab * 0.08, s * hw * 0.68 - wid * 0.07, cab * 0.06, wid * 0.14);
}
/** 尾燈 */
function wkTail(g, r, wid) {
  g.fillStyle = '#a3261f';
  for (const s of [-1, 1]) g.fillRect(r, s * wid * 0.38 - wid * 0.06, Math.max(0.8, wid * 0.06), wid * 0.12);
}
/** 車頂警示燈條：左右兩半輪流亮 @param {number} x @param {boolean} on @param {string[]} c 左半的亮、暗色 @param {string[]} c2 右半，預設同左 */
function wkBar(g, x, wid, on, c, c2 = c) {
  const w = Math.max(1, wid * 0.13),
    h = wid * 0.7;
  wkBox(g, x - w * 0.7, -h / 2 - w * 0.2, w * 1.4, h + w * 0.4, w * 0.4, '#1b1e22');
  g.fillStyle = on ? c[0] : c[1];
  g.fillRect(x - w / 2, -h / 2, w, h * 0.47);
  g.fillStyle = on ? c2[1] : c2[0];
  g.fillRect(x - w / 2, h * 0.03, w, h * 0.47);
}
const WK_AMB = ['#ffb020', '#7a5410'];
/** 黃黑斜紋 @param {CanvasRenderingContext2D} g */
function wkStripe(g, x, y, w, h, r, p) {
  g.save();
  tacRdRR(g, x, y, w, h, r);
  g.clip();
  g.fillStyle = '#f2c230';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#17181a';
  for (let a = y - w; a < y + h; a += p * 2) {
    g.beginPath();
    g.moveTo(x, a);
    g.lineTo(x + w, a + w);
    g.lineTo(x + w, a + w + p);
    g.lineTo(x, a + p);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/**
 * 高公局防撞緩衝車：黃色車頭、白色車斗（放交通錐）、車尾黃黑斜紋的緩衝墊、車斗上的箭頭燈板
 * @param {CanvasRenderingContext2D} g @param {number} len @param {number} wid @param {number} on 燈亮 @param {number} [dir] 開放車道在車身的哪一側：-1、1；0 兩側都有或都沒有
 */
function tacRdTmaDraw(g, len, wid, on, dir = 0) {
  const hl = len / 2,
    hw = wid / 2,
    ab = len * 0.26,
    b0 = -hl + ab + len * 0.03,
    b1 = hl - len * 0.25,
    e = Math.max(0.5, wid * 0.03);
  wkBase(g, len, wid, [0.33, -0.1]);
  // 緩衝墊：一節一節的吸能鋁箱，用支臂接在車尾
  g.fillStyle = '#3b4046';
  for (const s of [-1, 1]) g.fillRect(-hl + ab - 1, s * hw * 0.5 - wid * 0.05, len * 0.05, wid * 0.1);
  wkStripe(g, -hl, -hw * 0.96, ab, wid * 0.96, wid * 0.07, wid * 0.15);
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = e;
  tacRdRR(g, -hl, -hw * 0.96, ab, wid * 0.96, wid * 0.07);
  g.stroke();
  g.beginPath();
  for (const k of [0.36, 0.68]) {
    g.moveTo(-hl + ab * k, -hw * 0.96);
    g.lineTo(-hl + ab * k, hw * 0.96);
  }
  g.stroke();
  // 車斗：白色欄板、深色底板、前段放交通錐
  wkBox(g, b0, -hw, b1 - b0, wid, wid * 0.06, '#e8e8e2', e);
  wkBox(g, b0 + wid * 0.08, -hw * 0.84, b1 - b0 - wid * 0.16, wid * 0.84, wid * 0.04, '#6d7278');
  for (const [i, j] of [[0, -1], [0, 0], [0, 1]]) {
    const x = b1 - wid * 0.28 - i * wid * 0.3,
      y = j * wid * 0.26;
    wkBox(g, x - wid * 0.1, y - wid * 0.1, wid * 0.2, wid * 0.2, wid * 0.03, '#c2410c');
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x, y, wid * 0.065, 0, TAU);
    g.fill();
    g.fillStyle = '#f97316';
    g.beginPath();
    g.arc(x, y, wid * 0.035, 0, TAU);
    g.fill();
  } // prettier-ignore
  wkCab(g, hl, hl - b1 - len * 0.01, wid, '#f2c230');
  skyCar(g, 'civ', len, wid, 2);
  // 箭頭燈板：燈泡排成箭頭，指向還開放的那一側；兩側都通或都不通就亮橫桿
  const px = b0 + len * 0.06,
    pw = (b1 - b0) * 0.42,
    cx = px + pw / 2;
  wkBox(g, px, -hw * 0.82, pw, wid * 0.82, wid * 0.05, '#101113', e);
  g.fillStyle = on ? '#ffb020' : '#5a3a10';
  const d = Math.max(0.55, wid * 0.052),
    dot = (/** @type {number} */ x, /** @type {number} */ y) => (g.beginPath(), g.arc(cx + x, y, d, 0, TAU), g.fill());
  for (let k = -2; k <= 2; k++) dot(0, k * wid * 0.15);
  if (dir) for (const k of [1, 2]) for (const s of [-1, 1]) dot(s * k * pw * 0.16, dir * wid * (0.3 - k * 0.11));
  wkBar(g, hl - len * 0.17, wid, !!on, WK_AMB);
}

/**
 * 拖吊車：車尾朝著事故車。一般是單臂吊桿加托臂；重型（拖大貨車、大客車）雙後軸、雙捲筒、長吊臂與支撐腳
 * @param {CanvasRenderingContext2D} g @param {number} len @param {number} wid @param {number} T @param {boolean} [hv] 重型
 */
function tacRdTowDraw(g, len, wid, T, hv) {
  const hl = len / 2,
    hw = wid / 2,
    cab = len * (hv ? 0.25 : 0.3),
    b1 = hl - cab - len * 0.015,
    bl = b1 + hl,
    e = Math.max(0.5, wid * 0.03);
  wkBase(g, len, wid, hv ? [0.36, -0.2, -0.32] : [0.34, -0.24]);
  // 托臂：伸出車尾，末端橫桿托住前輪
  g.fillStyle = '#2c3036';
  g.fillRect(-hl - len * 0.07, -wid * 0.07, len * 0.12, wid * 0.14);
  wkBox(g, -hl - len * 0.1, -hw * 0.72, len * 0.04, wid * 0.72, len * 0.012, '#3f454c', e);
  if (hv)
    for (const s of [-1, 1])
      wkBox(g, -hl + len * 0.06, s * hw * 1.1 - wid * 0.09, len * 0.05, wid * 0.18, 1, '#f2c230', e); // 支撐腳
  // 車斗：兩側工具箱、中間花紋鋼板
  wkBox(g, -hl, -hw, bl, wid, wid * 0.07, '#d9480f', e);
  wkBox(g, -hl + len * 0.015, -hw * 0.58, bl - len * 0.03, wid * 0.58, wid * 0.03, '#7c828a');
  g.fillStyle = 'rgba(0,0,0,.28)';
  const n = hv ? 5 : 3;
  for (let i = 1; i < n; i++)
    for (const s of [-1, 1]) g.fillRect(-hl + (bl * i) / n, s > 0 ? hw * 0.6 : -hw * 0.98, e, hw * 0.38);
  for (let i = 1; i < 9; i++) g.fillRect(-hl + (bl * i) / 9, -hw * 0.56, e * 0.7, wid * 0.56);
  // 捲筒：纏著鋼索
  for (const s of hv ? [-1, 1] : [0]) {
    const x = b1 - len * 0.1,
      h = wid * (hv ? 0.2 : 0.3),
      y = s * wid * 0.14;
    wkBox(g, x, y - h / 2, len * 0.055, h, 1, '#3a3f46', e);
    g.fillStyle = '#a8adb3';
    for (let i = 0; i < 3; i++) g.fillRect(x + len * (0.01 + i * 0.014), y - h * 0.36, len * 0.006, h * 0.72);
  }
  // 吊臂：從捲筒後方往車尾收窄，頂端滑輪
  const x0 = b1 - len * (hv ? 0.11 : 0.13),
    x1 = -hl - len * 0.02;
  g.fillStyle = '#f2c230';
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = e;
  g.beginPath();
  g.moveTo(x0, -wid * 0.13);
  g.lineTo(x1, -wid * 0.065);
  g.lineTo(x1, wid * 0.065);
  g.lineTo(x0, wid * 0.13);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(x0 + (x1 - x0) * 0.48, -wid * 0.1, e, wid * 0.2);
  g.strokeStyle = '#4b5157';
  g.beginPath();
  g.moveTo(x0, 0);
  g.lineTo(x1, 0);
  g.stroke();
  g.fillStyle = '#2c3036';
  g.beginPath();
  g.arc(x1, 0, wid * 0.08, 0, TAU);
  g.fill();
  wkTail(g, -hl, wid);
  wkCab(g, hl, cab, wid, '#d9480f');
  skyCar(g, 'civ', len, wid, 2);
  wkBar(g, hl - cab * 0.72, wid, Math.floor(T * 3) % 2 === 1, WK_AMB);
}

/**
 * 垃圾車斗（壓縮式，投入口在車尾）：中心在原點、車尾朝 -x
 * @param {CanvasRenderingContext2D} g @param {number} l @param {number} w @param {{up?: boolean, burn?: boolean}} o up 尾門掀開
 */
function tacGarbBody(g, l, w, o) {
  const hw = w / 2,
    r = -l / 2,
    hp = l * 0.24,
    e = Math.max(0.5, w * 0.03),
    c = o.burn ? ['#3a332b', '#2a2521', '#4a3527'] : ['#d6ae2b', '#b58f1e', '#e8e4d8'];
  // 車斗：鋼板加強肋、中間一道淺色
  wkBox(g, r + hp, -hw, l - hp, w, w * 0.07, c[0], e);
  g.fillStyle = c[2];
  g.fillRect(r + hp + w * 0.06, -w * 0.07, l - hp - w * 0.12, w * 0.14);
  g.fillStyle = c[1];
  for (let i = 1; i < 6; i++) g.fillRect(r + hp + ((l - hp) * i) / 6, -hw * 0.94, Math.max(0.7, w * 0.045), w * 0.94);
  g.fillStyle = 'rgba(255,255,255,.14)';
  g.fillRect(r + hp + w * 0.06, -hw * 0.9, l - hp - w * 0.12, w * 0.06);
  // 車尾投入口
  if (o.up) {
    // 尾門掀到車斗上方，看得到裡面壓緊的垃圾
    wkBox(g, r + hp * 0.3, -hw * 0.92, hp * 0.75, w * 0.92, w * 0.04, '#14130f', e);
    const q = o.burn ? ['#1c1a17', '#2b2622'] : ['#5b6f8f', '#8a7f6a', '#6d8a5b', '#a9a294'];
    for (let i = 0; i < 9; i++) {
      g.fillStyle = q[i % q.length];
      g.beginPath();
      g.ellipse(r + hp * (0.45 + ((i * 5) % 7) * 0.06), hw * (-0.72 + i * 0.18), w * 0.08, w * 0.06, i, 0, TAU);
      g.fill();
    }
    wkBox(g, r + hp, -hw * 0.96, hp * 0.8, w * 0.96, w * 0.05, c[1], e);
  } else {
    wkBox(g, r + hp * 0.22, -hw * 0.98, hp * 0.82, w * 0.98, w * 0.08, c[1], e);
    wkBox(g, r + hp * 0.3, -hw * 0.72, hp * 0.34, w * 0.72, w * 0.04, '#1a1a18');
    g.fillStyle = '#565b61'; // 壓板
    g.fillRect(r + hp * 0.52, -hw * 0.72, hp * 0.12, w * 0.72);
  }
  // 兩側油壓缸
  for (const s of [-1, 1]) {
    g.fillStyle = '#33373c';
    g.fillRect(r + hp * 0.5, s * hw * 0.84 - w * 0.035, hp * 0.9, w * 0.07);
    g.fillStyle = o.burn ? '#4d4740' : '#c9ced4';
    g.fillRect(r + hp * 0.5, s * hw * 0.84 - w * 0.018, hp * 0.4, w * 0.036);
  }
  // 隊員站的踏板與尾燈
  if (o.burn) wkBox(g, r, -hw * 0.9, hp * 0.16, w * 0.9, 1, '#2a2521', e);
  else {
    wkStripe(g, r, -hw * 0.9, hp * 0.16, w * 0.9, w * 0.02, w * 0.08);
    for (const s of [-1, 1]) {
      g.fillStyle = '#ffb020';
      g.beginPath();
      g.arc(r + hp * 0.32, s * hw * 0.84, w * 0.05, 0, TAU);
      g.fill();
    }
  }
}

/**
 * 槽車的槽體：圓筒狀，兩側暗、中間亮；上面是走道、人孔蓋，車尾有爬梯與閥箱
 * @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} l @param {number} w @param {{rear?: 1 | -1, burn?: boolean}} [o] rear 車尾在哪一頭（-1 左、1 右）
 */
function tacTankBody(g, x, y, l, w, o = {}) {
  const c = o.burn ? ['#1f1b18', '#4a3a2e', '#2b2622'] : ['#6f6d67', '#e4e1d8', '#8a8680'],
    e = Math.max(0.5, w * 0.03);
  g.save();
  g.translate(x + l / 2, y + w / 2);
  if (o.rear === 1) g.rotate(Math.PI); // 以下車尾都在 -x
  const hl = l / 2,
    hw = w / 2,
    gr = g.createLinearGradient(0, -hw, 0, hw);
  gr.addColorStop(0, c[0]);
  gr.addColorStop(0.3, c[2]);
  gr.addColorStop(0.5, c[1]);
  gr.addColorStop(0.7, c[2]);
  gr.addColorStop(1, c[0]);
  // 車尾保險桿與閥箱
  wkBox(g, -hl, -hw * 0.8, l * 0.05, w * 0.8, 1, '#33373c', e);
  // 槽體：兩端是弧形的封頭
  const t = -hl + l * 0.025;
  g.beginPath();
  g.moveTo(t + w * 0.16, -hw);
  g.lineTo(hl - w * 0.16, -hw);
  g.bezierCurveTo(hl, -hw * 0.9, hl, hw * 0.9, hl - w * 0.16, hw);
  g.lineTo(t + w * 0.16, hw);
  g.bezierCurveTo(t, hw * 0.9, t, -hw * 0.9, t + w * 0.16, -hw);
  g.closePath();
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = e;
  g.stroke();
  // 隔艙的箍環
  for (const k of [0.16, 0.39, 0.61, 0.84]) {
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(-hl + l * k, -hw * 0.98, e, w * 0.98);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(-hl + l * k + e, -hw * 0.98, e, w * 0.98);
  }
  // 走道與欄杆
  const a = -hl + l * 0.08,
    b = l * 0.84;
  g.fillStyle = o.burn ? '#211d1a' : '#70747a';
  g.fillRect(a, -w * 0.13, b, w * 0.26);
  g.fillStyle = 'rgba(0,0,0,.25)';
  for (let i = 1; i < 16; i++) g.fillRect(a + (b * i) / 16, -w * 0.13, e * 0.6, w * 0.26);
  g.strokeStyle = o.burn ? '#4a4038' : '#d5d8db';
  g.strokeRect(a, -w * 0.13, b, w * 0.26);
  // 人孔蓋
  for (const k of [0.275, 0.5, 0.725]) {
    for (const [r, col] of /** @type {[number, string][]} */ ([
      [0.15, '#3f4247'],
      [0.115, o.burn ? '#38302a' : '#b9bdc1'],
      [0.045, '#54585d'],
    ])) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(-hl + l * k, 0, w * r, 0, TAU);
      g.fill();
    }
  }
  // 車尾爬梯
  g.fillStyle = o.burn ? '#4a4038' : '#d5d8db';
  for (const s of [-1, 1]) g.fillRect(-hl, s * w * 0.1 - e / 2, l * 0.08, e);
  for (let i = 0; i < 3; i++) g.fillRect(-hl + l * 0.025 * i, -w * 0.1, e, w * 0.2);
  g.restore();
}

/** 電力公司工程車：黃色車身、車斗兩側工具箱，折臂式高空作業斗收在車頂 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W @param {number} T */
function wkPower(g, L, W, T) {
  const hl = L / 2,
    hw = W / 2,
    e = Math.max(0.5, W * 0.03);
  wkBase(g, L, W, [0.33, -0.27]);
  wkBox(g, -hl, -hw, L * 0.69, W, W * 0.07, '#f2c21b', e);
  wkBox(g, -hl + W * 0.06, -hw * 0.56, L * 0.69 - W * 0.12, W * 0.56, W * 0.03, '#6d7278');
  g.fillStyle = 'rgba(0,0,0,.25)';
  for (const k of [0.17, 0.34, 0.51]) for (const s of [-1, 1]) g.fillRect(-hl + L * k, s > 0 ? hw * 0.58 : -hw * 0.98, e, hw * 0.4); // prettier-ignore
  // 轉盤與上下兩節吊臂
  g.fillStyle = '#3f454c';
  g.beginPath();
  g.arc(L * 0.1, 0, W * 0.2, 0, TAU);
  g.fill();
  wkBox(g, -L * 0.34, -W * 0.16, L * 0.46, W * 0.13, W * 0.04, '#dfe3e6', e);
  wkBox(g, -L * 0.34, W * 0.03, L * 0.4, W * 0.11, W * 0.04, '#f3f4f5', e);
  // 絕緣作業斗
  wkBox(g, -hl - L * 0.02, -W * 0.19, L * 0.16, W * 0.38, W * 0.07, '#f8fafc', e);
  wkBox(g, -hl + L * 0.008, -W * 0.12, L * 0.104, W * 0.24, W * 0.04, '#4b5563');
  wkTail(g, -hl, W);
  wkCab(g, hl, L * 0.29, W, '#f2c21b');
  skyCar(g, 'civ', L, W, 2);
  wkBar(g, hl - L * 0.21, W, ((T * 5) | 0) % 2 === 1, WK_AMB);
}

/** 廂式特種車：車廂側邊色帶 @param {CanvasRenderingContext2D} g @param {string} body @param {string} band */
function wkVan(g, L, W, body, band) {
  const hl = L / 2,
    hw = W / 2,
    b = L * 0.72,
    e = Math.max(0.5, W * 0.03);
  wkBase(g, L, W, [0.32, -0.28]);
  wkCab(g, hl, L * 0.31, W, body);
  wkBox(g, -hl, -hw, b, W, W * 0.09, body, e);
  g.fillStyle = band;
  for (const s of [-1, 1]) g.fillRect(-hl + W * 0.05, s > 0 ? hw * 0.76 : -hw * 0.94, b - W * 0.1, W * 0.09);
  g.fillStyle = 'rgba(0,0,0,.1)';
  g.fillRect(-hl + W * 0.08, -hw * 0.68, e, W * 0.68);
  g.fillRect(-hl + b - W * 0.1, -hw * 0.68, e, W * 0.68);
  wkTail(g, -hl, W);
}
/** 環保署化災應變隊偵檢車：車頂有氣象桅杆、採樣口與冷氣 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W @param {number} T */
function wkEpa(g, L, W, T) {
  const e = Math.max(0.5, W * 0.03);
  wkVan(g, L, W, '#ecebf2', '#7f77dd');
  wkBox(g, -L * 0.12, -W * 0.24, L * 0.2, W * 0.48, W * 0.05, '#b9bcc9', e);
  g.fillStyle = 'rgba(0,0,0,.3)';
  for (let i = 1; i < 5; i++) g.fillRect(-L * 0.12 + L * 0.04 * i, -W * 0.18, e, W * 0.36);
  // 氣象桅杆：底座與收在車頂的桿
  g.strokeStyle = '#6b7280';
  g.lineWidth = Math.max(0.8, W * 0.06);
  g.beginPath();
  g.moveTo(-L * 0.42, W * 0.22);
  g.lineTo(-L * 0.17, W * 0.22);
  g.stroke();
  for (const [x, y, r, c] of /** @type {[number, number, number, string][]} */ ([
    [-L * 0.42, W * 0.22, W * 0.09, '#4b5563'],
    [-L * 0.36, -W * 0.17, W * 0.12, '#4b5563'],
    [-L * 0.36, -W * 0.17, W * 0.07, '#f59e0b'],
  ])) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  skyCar(g, 'civ', L, W, 2);
  wkBar(g, L * 0.285, W, ((T * 4) | 0) % 2 === 1, WK_AMB);
}
/** 行動中風救護車：車廂裡有電腦斷層，車頂多一組冷卻機與發電機 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W @param {number} T */
function wkMsu(g, L, W, T) {
  const e = Math.max(0.5, W * 0.03);
  wkVan(g, L, W, '#f8fafc', '#7c3aed');
  // 冷卻機（兩具風扇）
  wkBox(g, -L * 0.42, -W * 0.26, L * 0.2, W * 0.52, W * 0.05, '#c3c9d1', e);
  for (const s of [-1, 1]) {
    g.fillStyle = '#4b5563';
    g.beginPath();
    g.arc(-L * 0.32, s * W * 0.13, W * 0.1, 0, TAU);
    g.fill();
    g.fillStyle = '#9aa1ab';
    g.beginPath();
    g.arc(-L * 0.32, s * W * 0.13, W * 0.03, 0, TAU);
    g.fill();
  }
  // 車頂識別：紫底白十字
  g.fillStyle = '#7c3aed';
  g.beginPath();
  g.arc(0, 0, W * 0.21, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.fillRect(-W * 0.14, -W * 0.045, W * 0.28, W * 0.09);
  g.fillRect(-W * 0.045, -W * 0.14, W * 0.09, W * 0.28);
  skyCar(g, 'civ', L, W, 1);
  wkBar(g, L * 0.285, W, ((T * 5) | 0) % 2 === 1, ['#ff3b30', '#6b1d1a'], ['#3b82f6', '#1c3263']);
}

/** 堆高機：貨叉在前、護頂架、配重在後 @param {CanvasRenderingContext2D} g @param {number} L 含貨叉的長度 @param {boolean} [load] 叉著一板貨 */
function wkForklift(g, L, load) {
  const W = L * 0.42,
    hw = W / 2,
    e = Math.max(0.5, W * 0.04);
  g.fillStyle = '#4b5157';
  for (const s of [-1, 1]) g.fillRect(L * 0.18, s * hw * 0.5 - W * 0.06, L * 0.32, W * 0.12);
  if (load) {
    wkBox(g, L * 0.22, -hw, L * 0.3, W, 1, '#a98352', e);
    g.fillStyle = 'rgba(0,0,0,.25)';
    for (let i = 1; i < 4; i++) g.fillRect(L * 0.22, -hw + (W * i) / 4, L * 0.3, e);
  }
  g.fillStyle = '#15171a';
  for (const a of [0.06, -0.3]) for (const s of [-1, 1]) g.fillRect(L * a, s * hw - W * 0.07, L * 0.14, W * 0.14);
  wkBox(g, -L * 0.5, -hw * 0.94, L * 0.66, W * 0.94, W * 0.16, '#e0a526', e);
  wkBox(g, -L * 0.5, -hw * 0.8, L * 0.16, W * 0.8, W * 0.12, '#3a3f46');
  // 護頂架
  wkBox(g, -L * 0.28, -hw * 0.76, L * 0.36, W * 0.76, W * 0.06, '#23272c');
  g.fillStyle = '#8a9199';
  for (let i = 0; i < 4; i++) g.fillRect(-L * 0.25 + L * 0.09 * i, -hw * 0.66, L * 0.03, W * 0.66);
  g.fillStyle = '#2c3036';
  g.fillRect(L * 0.13, -hw * 0.86, L * 0.06, W * 0.86);
}
