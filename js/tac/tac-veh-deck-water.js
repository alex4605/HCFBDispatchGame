// 給水與泡沫車的車頂設備區：11 幫浦車、16 小型幫浦車、57 泡沫車、61 水庫車；共用零件見 tac-veh-deck.js 的 tacVehKit
// 四種車要一眼分得出來：11 是長梯＋硬管＋水帶床，16 是短車＋水帶捲盤，57 是大型遙控砲塔＋黃蓋原液加注口，61 是長平台＋兩個人孔蓋
// 台灣的消防車水箱與原液槽都包在車體裡，車頂是平的花紋鋁板，不畫外露的槽體
'use strict';

/** 車頂上的字：車頭朝左或左右對調的車，字都轉正 @param {any} g @param {string} s @param {number} x @param {number} y @param {number} fs 字高 @param {string} col @param {boolean} [plate] 深色底牌 */
function tacDeckText(g, s, x, y, fs, col, plate) {
  const m = g.getTransform && g.getTransform();
  g.save();
  g.translate(x, y);
  if (m && m.a * m.d - m.b * m.c < 0) g.scale(1, -1);
  if (m && m.a < -0.01) g.rotate(Math.PI);
  g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
  if (plate) {
    const w = g.measureText(s).width + fs * 0.6;
    g.fillStyle = 'rgba(15,23,42,.86)';
    scRR(g, -w / 2, -fs * 0.64, w, fs * 1.28, fs * 0.25);
    g.fill();
  }
  g.fillStyle = col;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(s, 0, fs * 0.05);
  g.restore();
}
/** 車頂設備標示：深色底牌＋彩色字 @param {any} g @param {string} s @param {number} x @param {number} y @param {number} W @param {string} col */
const tacDeckTag = (g, s, x, y, W, col) => {
  // 太小的車不標字，否則標示會蓋住整台車
  if (W >= 14) tacDeckText(g, s, x, y, Math.max(4.8, W * 0.18), col, true);
};
/** 泡沫系統的標示；沒有裝就不畫 @param {any} g @param {any} k @param {any} u @param {number} x @param {number} y @param {number} W */
function tacDeckFoamTag(g, k, u, x, y, W) {
  const { c, cfg } = k,
    m = (cfg && (cfg.foam || cfg.foam57)) || (u.cafs || c === '57' ? 'cafs' : 'none');
  if (m === 'cafs_hi') tacDeckTag(g, 'CAFS+', x, y, W, '#34d399');
  else if (m === 'cafs') tacDeckTag(g, 'CAFS', x, y, W, '#38bdf8');
  else if (m === 'foam') tacDeckTag(g, '泡沫', x, y, W, '#facc15');
}
/** 水帶床：來回摺疊的水帶，兩色分層 @param {any} g @param {number} x @param {number} y @param {number} w @param {number} h @param {number} lv */
function tacDeckHoseBed(g, x, y, w, h, lv) {
  g.fillStyle = '#23272d';
  g.fillRect(x, y, w, h);
  const n = Math.max(3, Math.min(6, Math.round(h / 1.8))),
    d = h / n;
  g.lineWidth = Math.max(0.7, d * 0.62);
  for (let i = 0; i < n; i++) {
    const yy = y + d * (i + 0.5);
    g.strokeStyle = i % 2 ? (lv === 0 ? '#a8946a' : '#e0b94a') : lv === 0 ? '#aaa698' : '#e9e4d4';
    g.beginPath();
    g.moveTo(x + d * 0.6, yy);
    g.lineTo(x + w - d * 0.6, yy);
    g.stroke();
  }
  // 摺回來的帶頭
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.fillRect(x + w * 0.31, y, Math.max(0.6, w * 0.012), h);
  g.fillRect(x + w * 0.68, y, Math.max(0.6, w * 0.012), h);
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = 0.7;
  g.strokeRect(x, y, w, h);
}
/** 水帶捲盤（紅色硬管捲在鼓上，軸橫向） @param {any} g @param {number} x @param {number} y 中心 @param {number} w @param {number} h */
function tacDeckReel(g, x, y, w, h) {
  g.fillStyle = '#1f2328';
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = '#b3352c';
  g.fillRect(x - w * 0.4, y - h * 0.38, w * 0.8, h * 0.76);
  g.strokeStyle = 'rgba(60,8,8,.6)';
  g.lineWidth = Math.max(0.5, h * 0.05);
  g.beginPath();
  for (let i = 1; i < 6; i++) {
    const yy = y - h * 0.38 + (h * 0.76 * i) / 6;
    g.moveTo(x - w * 0.4, yy);
    g.lineTo(x + w * 0.4, yy);
  }
  g.stroke();
  g.fillStyle = '#c9d0d8';
  g.fillRect(x - w * 0.5, y - h / 2, w, h * 0.12);
  g.fillRect(x - w * 0.5, y + h * 0.38, w, h * 0.12);
}
/** 與車頂齊平的人孔蓋 @param {any} g @param {number} x @param {number} y @param {number} r */
function tacDeckHatch(g, x, y, r) {
  g.fillStyle = '#4b5563';
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.strokeStyle = '#d5dae0';
  g.lineWidth = Math.max(0.6, r * 0.2);
  g.stroke();
  g.fillStyle = '#cbd5e1';
  g.fillRect(x - r * 0.55, y - r * 0.12, r * 1.1, r * 0.24);
}
/** 一排捲好的水帶 @param {any} g @param {number} x @param {number} y @param {number} n @param {number} r */
function tacDeckRolls(g, x, y, n, r) {
  for (let i = 0; i < n; i++) {
    const cx = x + r + i * r * 2.15;
    g.fillStyle = i % 2 ? '#e0b94a' : '#e9e4d4';
    g.beginPath();
    g.arc(cx, y, r, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(40,44,52,.75)';
    g.lineWidth = Math.max(0.5, r * 0.16);
    g.beginPath();
    for (const k of [0.95, 0.6, 0.25]) {
      g.moveTo(cx + r * k, y);
      g.arc(cx, y, r * k, 0, TAU);
    }
    g.stroke();
  }
}
/** 11：標準幫浦車 */
function tacDeck11(k, g, u, T, L, W) {
  const { bl, hw, lv, x0, suction, monitor, ladder, box, look } = k;
  if (look.kit === 1) {
    // 梯子放中間、標示在梯尾後方，兩側各一支硬管，前方水帶捲
    suction(x0 + bl * 0.06, x0 + bl * 0.76, -hw * 0.6);
    suction(x0 + bl * 0.06, x0 + bl * 0.76, hw * 0.6);
    ladder(x0 + bl * 0.25, x0 + bl * 0.58, 0, W * 0.34);
    monitor(x0 + bl * 0.67, 0);
    tacDeckFoamTag(g, k, u, x0 + bl * 0.125, 0, W);
    return;
  }
  if (look.kit === 2) {
    // 沒有車頂硬管：一排器材箱、寬水帶床與水帶捲
    for (let i = 0; i < 3; i++) box(x0 + bl * (0.05 + i * 0.25), -hw * 0.72, bl * 0.23, W * 0.2);
    tacDeckHoseBed(g, x0 + bl * 0.05, -hw * 0.24, bl * 0.36, W * 0.27, lv);
    tacDeckRolls(g, x0 + bl * 0.43, 0, 1, W * 0.1);
    monitor(x0 + bl * 0.64, 0);
    ladder(x0 + bl * 0.03, x0 + bl * 0.9, hw * 0.57, W * 0.26);
    tacDeckFoamTag(g, k, u, x0 + bl * 0.23, 0, W);
    return;
  }
  suction(x0 + bl * 0.06, x0 + bl * 0.8, -hw * 0.66);
  suction(x0 + bl * 0.06, x0 + bl * 0.8, -hw * 0.4);
  tacDeckHoseBed(g, x0 + bl * 0.05, -hw * 0.24, bl * 0.48, W * 0.25, lv);
  monitor(x0 + bl * 0.63, 0);
  ladder(x0 + bl * 0.03, x0 + bl * 0.97, hw * 0.57, W * 0.26);
  tacDeckFoamTag(g, k, u, x0 + bl * 0.29, 0, W);
}
/** 16：小型幫浦車，車短、沒有車頂水砲，車尾是快攻捲盤 */
function tacDeck16(k, g, u, T, L, W) {
  const { bl, hw, lv, x0, ladder, box, look } = k;
  if (look.kit === 1) {
    // 捲盤在前、水帶床在後
    tacDeckReel(g, x0 + bl * 0.7, -hw * 0.18, bl * 0.2, W * 0.5);
    tacDeckHoseBed(g, x0 + bl * 0.05, -hw * 0.66, bl * 0.5, W * 0.42, lv);
    ladder(x0 + bl * 0.05, x0 + bl * 0.84, hw * 0.58, W * 0.24);
    tacDeckFoamTag(g, k, u, x0 + bl * 0.3, -hw * 0.24, W);
    return;
  }
  if (look.kit === 2) {
    // 車尾捲盤，其餘是器材箱與水帶捲
    tacDeckReel(g, x0 + bl * 0.17, 0, bl * 0.22, W * 0.56);
    box(x0 + bl * 0.34, -hw * 0.66, bl * 0.24, W * 0.28);
    box(x0 + bl * 0.6, -hw * 0.66, bl * 0.2, W * 0.28);
    tacDeckRolls(g, x0 + bl * 0.34, hw * 0.12, 3, W * 0.08);
    ladder(x0 + bl * 0.33, x0 + bl * 0.84, hw * 0.58, W * 0.22);
    tacDeckFoamTag(g, k, u, x0 + bl * 0.57, -hw * 0.38, W);
    return;
  }
  tacDeckReel(g, x0 + bl * 0.17, -hw * 0.18, bl * 0.22, W * 0.5);
  tacDeckHoseBed(g, x0 + bl * 0.34, -hw * 0.66, bl * 0.46, W * 0.3, lv);
  box(x0 + bl * 0.34, hw * 0.02, bl * 0.46, W * 0.13);
  ladder(x0 + bl * 0.05, x0 + bl * 0.84, hw * 0.58, W * 0.24);
  tacDeckFoamTag(g, k, u, x0 + bl * 0.57, -hw * 0.36, W);
}
/** 車頂兩側的矮扶手 @param {any} g @param {any} k @param {number} W */
function tacDeckRails(g, k, W) {
  const { bl, hw, x0 } = k,
    xa = x0 + bl * 0.03,
    xb = x0 + bl * 0.97;
  g.strokeStyle = '#7b8592';
  g.lineWidth = Math.max(0.8, W * 0.035);
  g.beginPath();
  for (const y of [-hw * 0.74, hw * 0.74]) {
    g.moveTo(xa, y);
    g.lineTo(xb, y);
    for (let i = 0; i <= 5; i++) {
      const x = xa + ((xb - xa) * i) / 5;
      g.moveTo(x, y - W * 0.03);
      g.lineTo(x, y + W * 0.03);
    }
  }
  g.stroke();
}
/** 57：泡沫車，平車頂中央是大型遙控砲塔，後方有水帶床與兩個黃蓋原液加注口 */
function tacDeck57(k, g, u, T, L, W) {
  const { R, bl, hw, lv, x0, suction, box, look } = k;
  tacDeckRails(g, k, W);
  // 後方一側：硬管、器材箱或水帶捲
  if (look.kit === 1) for (const p of [0.06, 0.27]) box(x0 + bl * p, -hw * 0.66, bl * 0.19, W * 0.14);
  else if (look.kit === 2) tacDeckRolls(g, x0 + bl * 0.06, -hw * 0.52, 5, Math.min(W * 0.07, bl * 0.036));
  else suction(x0 + bl * 0.06, x0 + bl * 0.5, -hw * 0.52);
  tacDeckHoseBed(g, x0 + bl * 0.06, -hw * 0.32, bl * 0.4, W * 0.28, lv);
  box(x0 + bl * 0.06, hw * 0.36, bl * 0.22, W * 0.14);
  for (const p of [0.34, 0.42]) {
    g.fillStyle = lv === 0 ? '#b19a55' : '#facc15';
    g.beginPath();
    g.arc(x0 + bl * p, hw * 0.5, W * 0.07, 0, TAU);
    g.fill();
    g.strokeStyle = '#1f2937';
    g.lineWidth = 0.8;
    g.stroke();
  }
  tacDeckFoamTag(g, k, u, x0 + bl * 0.26, -hw * 0.04, W);
  // 砲塔：轉盤、雙管臂、發泡砲管（管口較寬）
  const mx = x0 + bl * 0.61,
    mb = x0 + bl * 0.84;
  g.fillStyle = '#1f2937';
  g.beginPath();
  g.arc(mx, 0, W * 0.25, 0, TAU);
  g.fill();
  g.strokeStyle = '#facc15';
  g.lineWidth = Math.max(0.8, W * 0.035);
  g.stroke();
  R(mx - W * 0.16, -W * 0.13, W * 0.24, W * 0.26, '#64748b');
  g.fillStyle = '#e5e7eb';
  g.beginPath();
  g.moveTo(mx, -W * 0.075);
  g.lineTo(mb - W * 0.1, -W * 0.095);
  g.lineTo(mb, -W * 0.15);
  g.lineTo(mb, W * 0.15);
  g.lineTo(mb - W * 0.1, W * 0.095);
  g.lineTo(mx, W * 0.075);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.7)';
  g.lineWidth = 0.7;
  g.stroke();
  R(mb - W * 0.05, -W * 0.13, W * 0.05, W * 0.26, '#b91c1c');
  R(mx + (mb - mx) * 0.36, -W * 0.05, W * 0.05, W * 0.1, '#475569');
}
/** 11、16、57 共用的外框，再依車種畫設備 */
function tacDeckPump(k, g, u, T, L, W) {
  const { c, hw, reflect, rollups, silver } = k;
  rollups(c === '16' ? 3 : 4);
  reflect(-hw + W * 0.03);
  reflect(hw - W * 0.09);
  silver();
  (c === '57' ? tacDeck57 : c === '16' ? tacDeck16 : tacDeck11)(k, g, u, T, L, W);
}
/** 61：水庫車，長而平的車頂，兩側硬管、中央走道與人孔蓋，前端是幫浦艙 */
function tacDeckTanker(k, g, u, T, L, W) {
  const { R, bl, cfg, hw, lv, x0, reflect, rollups, silver, suction, box, ladder, look } = k;
  rollups(3);
  reflect(-hw + W * 0.03);
  reflect(hw - W * 0.09);
  silver();
  tacDeckRails(g, k, W);
  suction(x0 + bl * 0.06, x0 + bl * 0.76, -hw * 0.52);
  // 另一側：硬管、短梯或器材箱
  if (look.kit === 1) ladder(x0 + bl * 0.06, x0 + bl * 0.66, hw * 0.5, W * 0.18);
  else if (look.kit === 2) for (const p of [0.06, 0.3, 0.54]) box(x0 + bl * p, hw * 0.4, bl * 0.21, W * 0.13);
  else suction(x0 + bl * 0.06, x0 + bl * 0.76, hw * 0.52);
  // 中央走道與水箱人孔蓋（水箱在車體裡，只看得到蓋子）
  R(x0 + bl * 0.05, -W * 0.14, bl * 0.73, W * 0.28, 'rgba(71,85,105,.22)');
  for (const p of [0.17, 0.65]) tacDeckHatch(g, x0 + bl * p, 0, W * 0.13);
  tacDeckTag(g, CODE['61'].cap / 1000 + 't', x0 + bl * 0.41, 0, W, '#bae6fd');
  // 車尾大口徑洩水口
  R(x0 - W * 0.02, -W * 0.12, W * 0.07, W * 0.24, '#334155');
  // 幫浦艙（Lv.2 起這裡是散熱格柵）；電動抽水幫浦多一塊藍色面板
  const el = cfg && cfg.subpump61 === 'elec';
  if (lv < 2) box(x0 + bl * 0.81, -hw * 0.42, bl * 0.15, W * 0.46);
  if (el) R(x0 + bl * 0.83, hw * 0.52, bl * 0.12, W * 0.11, '#0ea5e9');
}
