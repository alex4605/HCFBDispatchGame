// 民眾俯視圖的服裝與隨身輔具：睡衣、汗衫、洋裝、西裝、工作服等款式，小朋友的配色與頭身比例，
// 懷裡的嬰兒、嬰兒床、助行器與拐杖；人形本體在 tac-draw-civ.js（站、坐）與 tac-draw-lying.js（躺）
'use strict';

/** 小朋友的衣服顏色比較鮮豔 */
const CIV_KID_TOP = ['#facc15', '#f472b6', '#38bdf8', '#fb923c', '#4ade80', '#a78bfa', '#f87171'];
const CIV_SWADDLE = ['#fde68a', '#fbcfe8', '#bae6fd', '#d9f99d', '#f5f0e6'];
/**
 * 依場合指定的服裝（civLook 的 wear）：cut 款式、top 可能的顏色、same 上下同色、pant 下身顏色、bare 露小腿、foot 鞋子顏色
 * @type {Record<string, { cut: string, top: string[], same?: number, pant?: string, bare?: number, foot?: string }>}
 */
const CIV_WEAR = {
  pj: { cut: 'pj', top: ['#9db7d6', '#d9a9b8', '#a9c9b0', '#c7b6dd', '#e3d3a8', '#8f9fb8'], same: 1, foot: '#c98f6a' },
  tank: { cut: 'tank', top: ['#f1f5f9', '#e2e8f0', '#aebccb'], pant: '#5b6b7f', bare: 1, foot: '#3b6ea5' },
  robe: { cut: 'robe', top: ['#f8fafc', '#e9e0d0', '#d8dee8'], same: 1, bare: 1, foot: '#f1f5f9' },
  gown: { cut: 'gown', top: ['#bcd9ea', '#c9e0cf', '#d9d3ea'], same: 1, bare: 1, foot: '#7aa7c7' },
  suit: { cut: 'suit', top: ['#2b3445', '#3a3f4b', '#4a4038', '#27364f'], same: 1 },
  work: { cut: 'work', top: ['#4b5d78', '#5f6470', '#6b6a52', '#3f5f5a'], pant: '#3a4250' },
  apron: { cut: 'apron', top: ['#f1f5f9', '#c9d3df', '#d9c7b0'], pant: '#334155' },
  cook: { cut: 'cook', top: ['#f8fafc', '#eef2f6'], pant: '#2b3140', foot: '#111827' },
  rider: { cut: 'rider', top: ['#e0457b', '#2f9e5f', '#2b3445'], pant: '#1f2937' },
  nurse: { cut: 'scrub', top: ['#8fc7d9', '#c9b8e0', '#a9d3bd', '#f0c4cf'], same: 1, foot: '#f8fafc' },
  sport: {
    cut: 'jersey',
    top: ['#e0563f', '#2f7fc1', '#35a06b', '#f0b429', '#20242c'],
    pant: '#20242c',
    bare: 1,
    foot: '#f8fafc',
  },
  volun: { cut: 'volun', top: ['#f1e9d6', '#cfd6df', '#6b7280'], pant: '#3f3f46' },
  clerk: { cut: 'vest', top: ['#c0392b', '#1f7a4d', '#c77d1e', '#2563a8'], pant: '#2e3440' },
};
/** 自己挑衣服時才有的款式：女性的洋裝與花上衣、長者的花上衣與汗衫 */
const CIV_CUT_F = ['tee', 'stripe', 'hood', 'shirt', 'dress', 'open', 'dress', 'plaid'];
const CIV_CUT_OLD_F = ['flor', 'flor', 'vest', 'shirt', 'open'];
const CIV_CUT_OLD_M = ['shirt', 'plaid', 'vest', 'open', 'polo', 'polo'];

/** 指定場合的服裝套到外觀上 @param {any} k civLook 的結果 @param {any} o civLook 的選項 @param {(n: number, a: readonly any[]) => any} q */
function civWearOn(k, o, q) {
  const w = CIV_WEAR[o.wear];
  if (w && !k.mil) {
    k.cut = w.cut;
    k.coat = q(20, w.top);
    k.pant = w.same ? k.coat : w.pant || k.pant;
    k.bare = !!w.bare;
    k.foot = w.foot;
    k.skirt = w.cut === 'robe' || w.cut === 'gown';
    k.wear = o.wear;
  } else if (k.kid && !o.coat) k.coat = q(20, CIV_KID_TOP);
  if (k.cut === 'dress') k.skirt = k.bare = true;
  if (k.skirt && k.cut !== 'unif') k.skc = k.coat;
  return k;
}

/** 頭的倍率：年紀越小，頭占身體的比例越大 @param {any} k */
const civHeadK = (k) => (k.tod ? 1.36 : k.kid ? 1.18 : 1);

/** 站、坐時上衣的花樣（已裁切在軀幹內，面向 +x） @param {CanvasRenderingContext2D} g @param {number} r @param {any} k @param {(x: number, y: number, w: number, h: number, c: string) => void} R 以 r 為單位畫方塊 */
function civWearTop(g, r, k, R) {
  if (k.cut === 'pj') {
    // 睡衣：細直條、翻領與一排釦子
    for (let i = -4; i < 5; i++) R(-1, i * 0.25 - 0.03, 2, 0.06, 'rgba(255,255,255,.4)');
    R(0.3, -0.34, 0.16, 0.68, 'rgba(255,255,255,.6)');
    for (let i = 0; i < 2; i++) R(0.52 + i * 0.14, -0.04, 0.07, 0.08, '#f8fafc');
  } else if (k.cut === 'tank') {
    // 汗衫：肩膀露出來，只剩兩條肩帶
    for (const s of [-1, 1]) R(-1, s * 0.92 - 0.3, 2, 0.6, k.skin);
    R(0.34, -0.3, 0.6, 0.6, k.skin);
  } else if (k.cut === 'robe') {
    R(0.1, -0.2, 0.8, 0.4, k.skin);
    for (const s of [-1, 1]) R(-0.1, s * 0.27 - 0.07, 0.95, 0.14, 'rgba(100,116,139,.45)');
    R(-0.62, -1.1, 0.12, 2.2, 'rgba(100,116,139,.35)');
  } else if (k.cut === 'gown') {
    for (let i = 0; i < 15; i++)
      R(-0.66 + (i % 5) * 0.3, -0.8 + Math.floor(i / 5) * 0.68 + (i % 2) * 0.2, 0.1, 0.1, 'rgba(37,99,235,.5)');
  } else if (k.cut === 'suit') {
    // 西裝：白襯衫、領帶與翻領
    R(0.2, -0.3, 0.7, 0.6, '#f1f5f9');
    R(0.22, -0.08, 0.7, 0.16, k.tie);
    for (const s of [-1, 1]) R(0.12, s * 0.34 - 0.05, 0.7, 0.1, 'rgba(0,0,0,.4)');
  } else if (k.cut === 'work') {
    // 工作服外面套反光背心
    R(-0.7, -0.78, 1.5, 1.56, '#f97316');
    for (const s of [-1, 1]) R(-0.8, s * 0.52 - 0.09, 1.7, 0.18, '#e9f5a1');
    R(-0.52, -0.8, 0.18, 1.6, '#e9f5a1');
  } else if (k.cut === 'apron') {
    R(0.14, -0.62, 0.8, 1.24, k.sd % 2 ? '#7a3b2e' : '#2f5d46');
    for (const s of [-1, 1]) R(-0.7, s * 0.4 - 0.05, 0.9, 0.1, k.sd % 2 ? '#7a3b2e' : '#2f5d46');
    R(-0.6, -0.66, 0.1, 1.32, k.sd % 2 ? '#7a3b2e' : '#2f5d46');
  } else if (k.cut === 'polo') {
    R(0.2, -0.36, 0.14, 0.72, 'rgba(255,255,255,.65)');
    R(0.34, -0.04, 0.4, 0.08, 'rgba(255,255,255,.65)');
  } else if (k.cut === 'dress') {
    R(0.26, -0.24, 0.6, 0.48, k.skin);
    R(-0.7, -1.1, 0.1, 2.2, 'rgba(255,255,255,.45)');
  } else if (k.cut === 'cook') {
    // 雙排釦廚師服與圍裙
    R(0.1, -0.5, 0.9, 1, '#e2e8f0');
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) R(0.3 + i * 0.17, s * 0.22 - 0.04, 0.08, 0.08, '#475569');
    R(-0.6, -0.9, 0.1, 1.8, '#94a3b8');
  } else if (k.cut === 'rider') {
    // 外送員：胸口與手臂反光
    R(0.28, -1, 0.11, 2, '#e5e7eb');
    R(-0.5, -1.1, 0.1, 2.2, '#e5e7eb');
    R(0.4, -0.04, 0.5, 0.08, 'rgba(0,0,0,.35)');
  } else if (k.cut === 'scrub') {
    // 護理師：V 領、胸前名牌與筆
    R(0.28, -0.2, 0.5, 0.4, k.skin);
    R(0.4, 0.34, 0.24, 0.26, '#f8fafc');
    R(0.42, -0.56, 0.2, 0.06, '#1d4ed8');
  } else if (k.cut === 'jersey') {
    // 運動背心：露肩、背號
    for (const s of [-1, 1]) R(-1, s * 1.02 - 0.24, 2, 0.48, k.skin);
    for (const s of [-1, 1]) R(-0.9, s * 0.72 - 0.05, 1.8, 0.1, 'rgba(255,255,255,.75)');
    R(-0.66, -0.26, 0.16, 0.52, '#f8fafc');
  } else if (k.cut === 'volun') {
    // 廟裡的志工：紅背心黃滾邊
    R(-0.72, -0.8, 1.5, 1.6, '#b91c1c');
    for (const s of [-1, 1]) R(-0.72, s * 0.76 - 0.05, 1.5, 0.1, '#fbbf24');
    R(0.14, -0.05, 0.7, 0.1, '#fbbf24');
    R(-0.64, -0.4, 0.14, 0.8, '#fde68a');
  } else if (k.cut === 'flor')
    for (let i = 0; i < 15; i++) {
      const x = (-0.6 + (i % 5) * 0.3) * r,
        y = (-0.85 + Math.floor(i / 5) * 0.72 + (i % 2) * 0.24) * r;
      g.fillStyle = i % 3 ? '#fbe3ea' : '#fde68a';
      g.beginPath();
      g.arc(x, y, r * 0.12, 0, TAU);
      g.fill();
    }
}

/** 躺著時上衣的花樣（已裁切在軀幹內，頭朝 +x） @param {any} k @param {(x: number, y: number, w: number, h: number, c: string) => void} R @param {boolean} up 看得到正面 */
function civWearLie(k, R, up) {
  if (k.cut === 'pj') {
    for (let i = -3; i < 4; i++) R(-0.3, i * 0.085 - 0.01, 0.8, 0.02, 'rgba(255,255,255,.45)');
    if (up) for (let i = 0; i < 4; i++) R(-0.12 + i * 0.13, -0.015, 0.03, 0.03, '#f8fafc');
  } else if (k.cut === 'tank') {
    for (const s of [-1, 1]) R(0.16, s * 0.24 - 0.07, 0.3, 0.14, k.skin);
    if (up) R(0.32, -0.09, 0.14, 0.18, k.skin);
  } else if (k.cut === 'robe') {
    if (up) R(0.14, -0.07, 0.3, 0.14, k.skin);
    R(-0.14, -0.4, 0.05, 0.8, 'rgba(100,116,139,.5)');
  } else if (k.cut === 'gown')
    for (let i = 0; i < 12; i++)
      R(-0.18 + (i % 4) * 0.16, -0.26 + Math.floor(i / 4) * 0.22 + (i % 2) * 0.08, 0.035, 0.035, 'rgba(37,99,235,.45)');
  else if (k.cut === 'suit' && up) {
    R(0.02, -0.08, 0.42, 0.16, '#f1f5f9');
    R(0.02, -0.025, 0.38, 0.05, k.tie);
  } else if (k.cut === 'work') {
    R(-0.2, -0.24, 0.56, 0.48, '#f97316');
    for (const s of [-1, 1]) R(-0.2, s * 0.16 - 0.025, 0.56, 0.05, '#e9f5a1');
    R(-0.08, -0.24, 0.05, 0.48, '#e9f5a1');
  } else if (k.cut === 'apron' && up) R(-0.3, -0.17, 0.6, 0.34, k.sd % 2 ? '#7a3b2e' : '#2f5d46');
  else if (k.cut === 'polo' && up) R(0.3, -0.12, 0.05, 0.24, 'rgba(255,255,255,.65)');
  else if (k.cut === 'dress') R(-0.14, -0.4, 0.035, 0.8, 'rgba(255,255,255,.5)');
  else if (k.cut === 'cook' && up) {
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) R(0.02 + i * 0.12, s * 0.07 - 0.015, 0.03, 0.03, '#475569');
  } else if (k.cut === 'rider') {
    R(0.1, -0.4, 0.05, 0.8, '#e5e7eb');
  } else if (k.cut === 'scrub' && up) {
    R(0.3, -0.07, 0.14, 0.14, k.skin);
    R(0.12, 0.1, 0.1, 0.1, '#f8fafc');
  } else if (k.cut === 'jersey') {
    for (const s of [-1, 1]) R(0.1, s * 0.25 - 0.05, 0.36, 0.1, k.skin);
    for (const s of [-1, 1]) R(-0.3, s * 0.18 - 0.012, 0.7, 0.024, 'rgba(255,255,255,.75)');
  } else if (k.cut === 'volun') {
    R(-0.2, -0.24, 0.56, 0.48, '#b91c1c');
    for (const s of [-1, 1]) R(-0.2, s * 0.22 - 0.015, 0.56, 0.03, '#fbbf24');
  } else if (k.cut === 'flor')
    for (let i = 0; i < 12; i++)
      R(-0.2 + (i % 4) * 0.16, -0.26 + Math.floor(i / 4) * 0.2 + (i % 2) * 0.07, 0.05, 0.05, i % 3 ? '#fbe3ea' : '#fde68a'); // prettier-ignore
}

/** 包巾裡的嬰兒：頭朝 a 的方向，s 為包巾半長 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} a @param {number} s @param {number} sd @param {number} [T] */
function civBaby(g, x, y, a, s, sd, T = 0) {
  const el = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ rx, /** @type {number} */ ry, /** @type {string} */ c) => { g.fillStyle = c; g.beginPath(); g.ellipse(px * s, py * s, rx * s, ry * s, 0, 0, TAU); g.fill(); }; // prettier-ignore
  const skin = CIV_SKIN[sd % CIV_SKIN.length];
  g.save();
  g.translate(x, y);
  g.rotate(a + Math.sin(T * 2.2 + sd) * 0.05);
  el(-0.22, 0.08, 0.86, 0.56, 'rgba(0,0,0,.28)');
  el(-0.25, 0, 0.82, 0.52, CIV_SWADDLE[sd % CIV_SWADDLE.length]);
  el(0.5, 0, 0.44, 0.44, CIV_SWADDLE[sd % CIV_SWADDLE.length]);
  // 臉、胎毛、閉著的眼睛
  el(0.52, 0, 0.33, 0.33, skin);
  el(0.72, 0, 0.13, 0.17, 'rgba(60,42,30,.55)');
  g.strokeStyle = 'rgba(60,42,30,.8)';
  g.lineWidth = Math.max(0.35, s * 0.05);
  g.beginPath();
  for (const d of [-1, 1]) {
    g.moveTo(s * 0.52, d * s * 0.09);
    g.lineTo(s * 0.52, d * s * 0.2);
  }
  g.stroke();
  // 包巾交叉的摺線
  g.strokeStyle = 'rgba(0,0,0,.22)';
  g.lineWidth = Math.max(0.4, s * 0.07);
  g.beginPath();
  g.moveTo(s * 0.2, -s * 0.36);
  g.quadraticCurveTo(-s * 0.2, 0, -s * 0.85, s * 0.24);
  g.moveTo(s * 0.2, s * 0.36);
  g.lineTo(-s * 0.16, s * 0.04);
  g.stroke();
  g.restore();
}

/** 醫院的嬰兒床：透明箱、推車輪子、床墊與名牌 @param {CanvasRenderingContext2D} g @param {number} L @param {number} sd @param {number} T */
function civCrib(g, L, sd, T) {
  g.fillStyle = 'rgba(0,0,0,.34)';
  scRR(g, -L * 0.66 + 1.2, -L * 0.42 + 1.2, L * 1.32, L * 0.84, L * 0.12);
  g.fill();
  g.fillStyle = '#1f2937';
  for (const x of [-0.6, 0.5]) for (const y of [-0.48, 0.38]) g.fillRect(L * x, L * y, L * 0.12, L * 0.1);
  g.fillStyle = '#e8f1f6';
  scRR(g, -L * 0.66, -L * 0.42, L * 1.32, L * 0.84, L * 0.12);
  g.fill();
  g.strokeStyle = '#6fa8c4';
  g.lineWidth = Math.max(0.9, L * 0.07);
  g.stroke();
  g.fillStyle = '#ffffff';
  scRR(g, -L * 0.54, -L * 0.3, L * 1.08, L * 0.6, L * 0.08);
  g.fill();
  civBaby(g, 0, 0, 0, L * 0.4, sd, T);
  g.fillStyle = sd % 2 ? '#f9a8d4' : '#7dd3fc';
  g.fillRect(-L * 0.64, -L * 0.14, L * 0.09, L * 0.28);
}

/** 用布掩住口鼻（布與手畫在臉的前面） @param {CanvasRenderingContext2D} g @param {number} r @param {any} k */
function civMuffle(g, r, k) {
  const x = r * (0.06 + 0.46 * civHeadK(k));
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.ellipse(x, 0, r * 0.17, r * 0.3, 0, 0, TAU);
  g.fill();
  g.fillStyle = k.skin;
  g.beginPath();
  g.arc(x + r * 0.1, -r * 0.08, r * 0.16, 0, TAU);
  g.fill();
}

/** 助行器：ㄇ字形的四腳架，開口朝自己 @param {CanvasRenderingContext2D} g @param {number} r */
function civWalker(g, r) {
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = Math.max(1, r * 0.17);
  g.beginPath();
  g.moveTo(r * 0.5, -r * 0.92);
  g.lineTo(r * 1.5, -r * 0.8);
  g.lineTo(r * 1.5, r * 0.8);
  g.lineTo(r * 0.5, r * 0.92);
  g.stroke();
  g.fillStyle = '#1f2937';
  for (const s of [-1, 1]) {
    g.fillRect(r * 0.72, s * r * 0.9 - r * 0.12, r * 0.44, r * 0.24);
    g.beginPath();
    g.arc(r * 1.54, s * r * 0.84, r * 0.14, 0, TAU);
    g.fill();
  }
}

/** 腋下拐杖與打石膏的右腳 @param {CanvasRenderingContext2D} g @param {number} r */
function civCrutch(g, r) {
  g.fillStyle = '#f8fafc';
  g.strokeStyle = '#94a3b8';
  g.lineWidth = Math.max(0.5, r * 0.07);
  scRR(g, r * 0.3, r * 0.26, r * 0.95, r * 0.4, r * 0.18);
  g.fill();
  g.stroke();
  g.strokeStyle = '#b7834f';
  g.lineWidth = Math.max(1.1, r * 0.17);
  g.beginPath();
  for (const s of [-1, 1]) {
    g.moveTo(-r * 0.15, s * r * 1.12);
    g.lineTo(r * 1.05, s * r * 1.34);
  }
  g.stroke();
}

/** 坐輪椅的人腿上的毯子 @param {CanvasRenderingContext2D} g @param {number} r @param {number} sd */
function civLap(g, r, sd) {
  g.fillStyle = ['#9a5b5b', '#5f7f9a', '#7a8b5a', '#8d74a8'][sd % 4];
  scRR(g, r * 0.2, -r * 0.62, r * 0.86, r * 1.24, r * 0.16);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.4)';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.beginPath();
  for (const y of [-0.3, 0, 0.3]) {
    g.moveTo(r * 0.26, y * r);
    g.lineTo(r * 1.02, y * r);
  }
  g.stroke();
}
