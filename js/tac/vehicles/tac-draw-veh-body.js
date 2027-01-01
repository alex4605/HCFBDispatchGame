// 戰術車輛俯視圖：車身後段設備區（反光帶、捲門、各車種專屬設備，如雲梯、水砲、化災、救護艙）
// 由 tac-draw-veh.js 的 tacVeh 呼叫；V 為 tacVeh 算好的車型參數（只讀）
'use strict';
/** 巴騰堡格紋：從 x 起長 len，由車緣 y 往內 d（有正負）；兩排紅黃交錯，車子太小時只畫一排 */
function tacBattenburg(g, x, len, y, d) {
  const rows = Math.abs(d) >= 2.4 ? 2 : 1,
    h = d / rows,
    n = Math.max(4, Math.round(len / Math.max(2.5, Math.abs(d) * 1.1))),
    w = len / n;
  g.fillStyle = '#fde047';
  g.fillRect(x, y, len, d);
  g.fillStyle = '#dc2626';
  for (let r = 0; r < rows; r++) for (let i = r; i < n; i += 2) g.fillRect(x + i * w, y + r * h, w, h);
}
/** @param {CanvasRenderingContext2D} g @param {Unit} u @param {number} T @param {number} L @param {number} W @param {any} V */
function tacVehBody(g, u, T, L, W, V) {
  const { R, bl, cabX, hl, hw, lv, st } = V,
    deck = TAC_VEH_DECK[st];
  if (deck) {
    // 車頂器材左右對調（字會自己轉正）；救護車有左右之分的滑門，不對調
    g.save();
    if (V.look.flip && !V.amb && st !== 'bus') g.scale(1, -1);
    deck(tacVehKit(g, W, V), g, u, T, L, W);
    g.restore();
  }
  tacLookCab(g, V, u, W);
  // Lv.2 / Lv.3 車體世代細節：前設備區發電機組散熱格柵＋Lv.3 智慧配電盤與車尾高能見度反光斜紋
  if (lv >= 2 && bl > W * 0.65) {
    const gx = cabX - Math.min(bl * 0.16, W * 0.36),
      gw = Math.min(bl * 0.13, W * 0.28);
    R(gx, -hw * 0.46, gw, W * 0.46, lv >= 3 ? '#1e293b' : '#374151');
    g.strokeStyle = 'rgba(203,213,225,.42)';
    g.lineWidth = 0.6;
    for (let y = -hw * 0.36; y <= hw * 0.36; y += Math.max(1.5, W * 0.12)) {
      g.beginPath();
      g.moveTo(gx + 1, y);
      g.lineTo(gx + gw - 1, y);
      g.stroke();
    }
    if (lv >= 3) {
      R(gx + gw * 0.22, -hw * 0.22, gw * 0.36, W * 0.1, '#34d399');
      R(gx + gw * 0.22, hw * 0.12, gw * 0.36, W * 0.1, '#38bdf8');
    }
  }
  if (lv >= 3) {
    const chW = Math.max(1.8, L * 0.028);
    for (let sy = -hw * 0.78, k = 0; sy < hw * 0.7; sy += W * 0.22, k++) {
      R(-hl + 0.6, sy, chW, Math.min(W * 0.2, hw * 0.78 - sy), k % 2 ? '#bef264' : '#dc2626');
    }
  }
}
