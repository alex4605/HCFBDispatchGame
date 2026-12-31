// 戰術車輛俯視圖：設備區共用的零件（tacVehKit）與車種對照表（TAC_VEH_DECK）
// 各車種畫在接續檔：tac-veh-deck-water／aerial／rescue／ems／command.js；車身外形在 tac-draw-veh-body.js
'use strict';
/** 設備區共用的零件：反光帶、捲門、花紋鋁板、吸水管、水砲、掛梯、工具箱與絞盤 */
function tacVehKit(g, W, V) {
  const { R, bl, hl, hw, lv, x0 } = V;
  const reflect = (y) => {
    if (V.look.stripe) tacLookStripe(g, V, y, W);
    else if (lv === 0) {
      R(x0, y, bl, Math.max(1, W * 0.05), 'rgba(235,226,196,.48)');
    } else if (lv === 1) {
      R(x0, y, bl, Math.max(1, W * 0.06), '#f3d34a');
    } else if (lv === 2) {
      R(x0, y, bl, Math.max(1.1, W * 0.065), '#facc15');
      R(x0, y + (y < 0 ? W * 0.06 : -W * 0.04), bl, Math.max(0.8, W * 0.03), 'rgba(248,250,252,.78)');
    } else {
      R(x0, y, bl, Math.max(1.2, W * 0.075), '#bef264');
      R(x0, y + (y < 0 ? W * 0.07 : -W * 0.04), bl, Math.max(0.8, W * 0.035), '#f8fafc');
    }
  };
  const rollups = (n) => {
    g.strokeStyle = lv >= 2 ? 'rgba(15,23,42,.38)' : 'rgba(0,0,0,.28)';
    g.lineWidth = 0.8;
    n += V.look.door;
    for (let i = 1; i < n; i++) {
      const x = x0 + (bl * i) / n;
      g.beginPath();
      g.moveTo(x, -hw);
      g.lineTo(x, -hw + W * 0.1);
      g.moveTo(x, hw);
      g.lineTo(x, hw - W * 0.1);
      g.stroke();
    }
  };
  const ry0 = -hw + W * 0.1,
    rh = W * 0.8;
  const silver = () => {
    const gr = g.createLinearGradient(0, ry0, 0, ry0 + rh);
    gr.addColorStop(0, lv === 0 ? '#9a9a92' : lv >= 3 ? '#d2d8e0' : '#c3c8ce');
    gr.addColorStop(0.5, lv === 0 ? '#b5b5ad' : lv >= 3 ? '#eef2f6' : '#e1e4e8');
    gr.addColorStop(1, lv === 0 ? '#909088' : lv >= 3 ? '#bec6d0' : '#b4bac1');
    g.fillStyle = gr;
    g.fillRect(x0, ry0, bl, rh);
    g.strokeStyle = lv >= 3 ? 'rgba(30,41,59,.45)' : 'rgba(0,0,0,.35)';
    g.lineWidth = 0.7;
    g.strokeRect(x0, ry0, bl, rh);
    g.strokeStyle = 'rgba(90,96,104,.28)';
    g.lineWidth = 0.6;
    g.beginPath();
    const d = Math.max(2.5, W * 0.13);
    for (let x = x0 + d * 0.5, i = 0; x < x0 + bl; x += d, i++)
      for (let y = ry0 + d * 0.5 + (i % 2) * d * 0.5; y < ry0 + rh; y += d) {
        g.moveTo(x - d * 0.18, y - d * 0.12);
        g.lineTo(x + d * 0.18, y + d * 0.12);
      }
    g.stroke();
    tacLookPlate(g, { ...V, ry0, rh }, W);
  };
  const suction = (xa, xb, y) => {
    const h = W * 0.115;
    g.fillStyle = '#16181b';
    scRR(g, xa, y - h / 2, xb - xa, h, h / 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.lineWidth = 0.6;
    g.beginPath();
    for (let x = xa + 2; x < xb - 1; x += Math.max(1.6, W * 0.08)) {
      g.moveTo(x, y - h / 2 + 0.5);
      g.lineTo(x, y + h / 2 - 0.5);
    }
    g.stroke();
    R(xa - W * 0.04, y - h * 0.55, W * 0.07, h * 1.1, '#8a9099');
    R(xb - W * 0.03, y - h * 0.55, W * 0.07, h * 1.1, '#8a9099');
  };
  const monitor = (x, y) => {
    g.fillStyle = '#2b2e34';
    g.beginPath();
    g.arc(x, y, W * 0.13, 0, TAU);
    g.fill();
    g.strokeStyle = '#9aa3ad';
    g.lineWidth = 0.7;
    g.stroke();
    R(x, y - W * 0.035, W * 0.36, W * 0.07, '#d4d8dc');
    R(x + W * 0.32, y - W * 0.055, W * 0.07, W * 0.11, '#a7aeb7');
  };
  const ladder = (xa, xb, y, h) => {
    for (const [a, b, o] of [
      [xa, xb - (xb - xa) * 0.18, 0],
      [xa + (xb - xa) * 0.18, xb, h * 0.18],
    ]) {
      g.strokeStyle = lv === 0 ? '#8c8c86' : '#5d646d';
      g.lineWidth = Math.max(0.8, W * 0.04);
      g.beginPath();
      g.moveTo(a, y - h / 2 + o);
      g.lineTo(b, y - h / 2 + o);
      g.moveTo(a, y + h / 2 + o - h * 0.18);
      g.lineTo(b, y + h / 2 + o - h * 0.18);
      for (let x = a + 1.5; x < b; x += Math.max(2.2, W * 0.16)) {
        g.moveTo(x, y - h / 2 + o);
        g.lineTo(x, y + h / 2 + o - h * 0.18);
      }
      g.stroke();
    }
  };
  const box = (x, y, w, h) => {
    g.fillStyle = lv === 0 ? '#7a7a74' : lv >= 3 ? '#475569' : '#6b7280';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 0.7;
    g.strokeRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(x + w * 0.1, y + h * 0.15, w * 0.8, Math.max(0.6, h * 0.12));
  };
  const drawWinch = (isElec) => {
    R(hl - 0.5, -W * 0.2, W * 0.16, W * 0.4, isElec ? '#1e293b' : '#1f2328');
    g.strokeStyle = isElec ? '#38bdf8' : '#9aa3ad';
    g.lineWidth = 0.85;
    g.beginPath();
    for (let k = 1; k < 4; k++) {
      g.moveTo(hl + W * 0.04 * k, -W * 0.18);
      g.lineTo(hl + W * 0.04 * k, W * 0.18);
    }
    g.stroke();
    R(hl + W * 0.15, -W * 0.03, W * 0.08, W * 0.06, isElec ? '#facc15' : '#c9a227');
  };
  return { ...V, reflect, rollups, ry0, silver, suction, monitor, ladder, box, drawWinch, rh };
}
/** 各車種（車身樣式 st）的設備區 @type {Record<string, (k: any, g: any, u: any, T: number, L: number, W: number) => void>} */
const TAC_VEH_DECK = {
  pump: tacDeckPump,
  aerial: tacDeckAerial,
  platform: tacDeckAerial,
  tank: tacDeckTanker,
  rescue: tacDeckRescue,
  fan: tacDeckFan,
  cmd: tacDeckCommand,
  hazmat: tacDeckHazmat,
  amb: tacDeckAmb,
  bus: tacDeckAmb,
  arff: tacDeckArff,
  util: tacDeckUtil,
  util4: tacDeckPickup,
};
