// 給水與泡沫車的車頂設備區：11 幫浦車、16 小型幫浦車、57 泡沫車、61 水庫車；共用零件見 tac-veh-deck.js 的 tacVehKit
// 四種車要一眼分得出來：11 是長梯＋硬管＋水帶床，16 是短車＋水帶捲盤，57 是黃色原液槽＋大砲塔，61 是整條圓筒水槽
'use strict';

/** 車頂設備標示：深色底牌＋彩色字 @param {any} g @param {string} s @param {number} x @param {number} y @param {number} W @param {string} col */
function tacDeckTag(g, s, x, y, W, col) {
  const fs = Math.max(4.8, W * 0.18);
  g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
  const w = g.measureText(s).width + fs * 0.6;
  g.fillStyle = 'rgba(15,23,42,.86)';
  scRR(g, x - w / 2, y - fs * 0.64, w, fs * 1.28, fs * 0.25);
  g.fill();
  g.fillStyle = col;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(s, x, y + fs * 0.05);
}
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
/** 橫躺圓筒槽：上下暗、中間亮，兩端圓弧 @param {any} g @param {number} x @param {number} y @param {number} w @param {number} h @param {string[]} c 暗、本色、亮 */
function tacDeckTank(g, x, y, w, h, c) {
  g.fillStyle = 'rgba(0,0,0,.32)';
  scRR(g, x + h * 0.03, y + h * 0.07, w, h, h * 0.3);
  g.fill();
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, c[0]);
  gr.addColorStop(0.24, c[1]);
  gr.addColorStop(0.42, c[2]);
  gr.addColorStop(0.66, c[1]);
  gr.addColorStop(1, c[0]);
  g.fillStyle = gr;
  scRR(g, x, y, w, h, h * 0.3);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.6)';
  g.lineWidth = 0.8;
  g.stroke();
}
/** 槽頂人孔蓋 @param {any} g @param {number} x @param {number} y @param {number} r */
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
/** 11：標準幫浦車 */
function tacDeck11(k, g, u, T, L, W) {
  const { bl, hw, lv, x0, suction, monitor, ladder } = k;
  suction(x0 + bl * 0.06, x0 + bl * 0.8, -hw * 0.66);
  suction(x0 + bl * 0.06, x0 + bl * 0.8, -hw * 0.4);
  tacDeckHoseBed(g, x0 + bl * 0.05, -hw * 0.24, bl * 0.48, W * 0.25, lv);
  monitor(x0 + bl * 0.63, 0);
  ladder(x0 + bl * 0.03, x0 + bl * 0.97, hw * 0.57, W * 0.26);
  tacDeckFoamTag(g, k, u, x0 + bl * 0.29, 0, W);
}
/** 16：小型幫浦車，車短、沒有車頂水砲，車尾是快攻捲盤 */
function tacDeck16(k, g, u, T, L, W) {
  const { bl, hw, lv, x0, ladder, box } = k;
  tacDeckReel(g, x0 + bl * 0.17, -hw * 0.18, bl * 0.22, W * 0.5);
  tacDeckHoseBed(g, x0 + bl * 0.34, -hw * 0.66, bl * 0.46, W * 0.3, lv);
  box(x0 + bl * 0.34, hw * 0.02, bl * 0.46, W * 0.13);
  ladder(x0 + bl * 0.05, x0 + bl * 0.84, hw * 0.58, W * 0.24);
  tacDeckFoamTag(g, k, u, x0 + bl * 0.57, -hw * 0.36, W);
}
/** 57：泡沫車，後半是黃色原液槽，前半是大口徑泡沫砲塔 */
function tacDeck57(k, g, u, T, L, W) {
  const { R, bl, lv, x0 } = k,
    tx = x0 + bl * 0.05,
    tw = bl * 0.45,
    th = W * 0.62;
  tacDeckTank(g, tx, -th / 2, tw, th, lv === 0 ? ['#7d6a35', '#b19a55', '#cdbb80'] : ['#a97708', '#eab308', '#fde68a']);
  for (const hx of [0.11, 0.89]) tacDeckHatch(g, tx + tw * hx, 0, W * 0.07);
  tacDeckFoamTag(g, k, u, tx + tw * 0.5, 0, W);
  // 砲塔：轉盤、雙管臂、發泡砲管（管口較寬、一圈進氣孔）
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
/** 61：水庫車，整條圓筒水槽＋走道，前端是幫浦艙，一側掛硬管 */
function tacDeckTanker(k, g, u, T, L, W) {
  const { R, bl, cfg, hw, lv, x0, reflect, rollups, silver, suction, box } = k;
  rollups(3);
  reflect(-hw + W * 0.03);
  reflect(hw - W * 0.09);
  silver();
  const tx = x0 + bl * 0.03,
    tw = bl * 0.75,
    ty = -hw * 0.5,
    th = W * 0.62;
  suction(x0 + bl * 0.06, x0 + bl * 0.76, -hw * 0.67);
  tacDeckTank(g, tx, ty, tw, th, lv === 0 ? ['#4f6470', '#7f97a3', '#b3c4cc'] : ['#1e5a8a', '#4f9bd1', '#cfe8f8']);
  // 槽身箍環與中央走道
  const cy = ty + th / 2;
  for (const p of [0.16, 0.38, 0.62, 0.84])
    R(tx + tw * p - W * 0.02, ty + th * 0.02, W * 0.04, th * 0.96, 'rgba(15,40,66,.42)');
  R(tx + tw * 0.07, cy - W * 0.075, tw * 0.86, W * 0.15, 'rgba(226,232,240,.5)');
  for (const p of [0.27, 0.73]) tacDeckHatch(g, tx + tw * p, cy, W * 0.115);
  tacDeckTag(g, CODE['61'].cap / 1000 + 't', tx + tw * 0.5, cy, W, '#bae6fd');
  // 車尾大口徑洩水口
  R(x0 - W * 0.02, cy - W * 0.12, W * 0.07, W * 0.24, '#334155');
  // 幫浦艙（Lv.2 起這裡是散熱格柵）；電動抽水幫浦多一塊藍色面板
  const el = cfg && cfg.subpump61 === 'elec';
  if (lv < 2) box(x0 + bl * 0.81, -hw * 0.42, bl * 0.15, W * 0.46);
  if (el) R(x0 + bl * 0.83, hw * 0.52, bl * 0.12, W * 0.11, '#0ea5e9');
}
