// 軍用車輛俯視圖：軍卡（帆布篷、人員板凳、油罐、指揮廂）、八輪裝甲車、戰車、兩棲突擊車；軍用越野車沿用 tac-pol-veh.js 的 tacHumvee
// 車頭一律朝 +x，原點在車中心；len、wid 為繪製尺寸（像素），細節以 len 60 左右為準
'use strict';
const MIL_PAL = { body: '#4b5a2e', dark: '#2f3a1d', tan: '#6b5a3a', edge: 'rgba(0,0,0,.55)', steel: '#1c2015' };

/** 迷彩斑塊：呼叫前先把範圍裁切好 */
function milCamo(g, hl, hw, id) {
  for (let i = 0; i < 9; i++) {
    const a = hsh(id | 0, i + 3),
      b = hsh(id | 0, i + 23);
    g.fillStyle = i % 3 === 2 ? MIL_PAL.tan : MIL_PAL.dark;
    g.beginPath();
    g.ellipse((a * 2 - 1) * hl, (b * 2 - 1) * hw, hl * (0.1 + 0.12 * b), hw * (0.2 + 0.24 * a), a * 3, 0, TAU);
    g.fill();
  }
}
/** 車體：陰影、底色、迷彩、描邊 @param {Array<[number, number]>} p 外形（以 hl、hw 為 1） */
function milHull(g, p, hl, hw, id) {
  const path = (dx, dy) => {
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(q[0] * hl + dx, q[1] * hw + dy) : g.moveTo(q[0] * hl + dx, q[1] * hw + dy)));
    g.closePath();
  };
  path(1.8, 2);
  g.fillStyle = 'rgba(0,0,0,.36)';
  g.fill();
  path(0, 0);
  g.fillStyle = MIL_PAL.body;
  g.fill();
  g.save();
  path(0, 0);
  g.clip();
  milCamo(g, hl, hw, id);
  g.restore();
  path(0, 0);
  g.strokeStyle = MIL_PAL.edge;
  g.lineWidth = 0.9;
  g.stroke();
}
const MIL_BOX = /** @type {Array<[number, number]>} */ ([
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]);

/** 軍卡：短頭駕駛室＋貨斗 @param {'canvas'|'bench'|'fuel'|'box'} kind */
function milTruck(g, len, wid, kind, id) {
  const hl = len / 2,
    hw = wid / 2,
    bed = -hl * 0.16; // 貨斗前緣
  tacPolWheels(g, hl, hw, len, wid, [hl * 0.62, -hl * 0.36, -hl * 0.68], 0.1, 0.1);
  g.fillStyle = 'rgba(0,0,0,.36)';
  g.fillRect(-hl + 1.8, -hw + 2, len, wid);
  // 大梁與貨斗
  g.fillStyle = MIL_PAL.steel;
  g.fillRect(-hl, -hw * 0.5, len * 0.95, wid * 0.5);
  const bl = bed + hl;
  if (kind === 'fuel') {
    g.fillStyle = '#56663a';
    scRR(g, -hl, -hw * 0.92, bl + hl * 0.12, wid * 0.92, wid * 0.4);
    g.fill();
    g.strokeStyle = MIL_PAL.edge;
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(-hl * 0.92, -hw * 0.5, bl * 0.96, wid * 0.1);
    g.fillStyle = '#2a331a';
    for (const x of [0.2, 0.5, 0.8]) {
      g.beginPath();
      g.arc(-hl + bl * x, 0, wid * 0.13, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#d9a441';
    g.fillRect(-hl, -hw * 0.3, len * 0.02, wid * 0.3);
  } else if (kind === 'bench') {
    // 掀掉篷布：木地板、兩側長凳
    g.fillStyle = '#5a4b33';
    g.fillRect(-hl, -hw, bl, wid);
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.5;
    for (let y = -0.8; y < 1; y += 0.2) {
      g.beginPath();
      g.moveTo(-hl, hw * y);
      g.lineTo(bed, hw * y);
      g.stroke();
    }
    g.fillStyle = MIL_PAL.body;
    g.fillRect(-hl, -hw, bl, wid * 0.16);
    g.fillRect(-hl, hw - wid * 0.16, bl, wid * 0.16);
    g.strokeStyle = MIL_PAL.edge;
    g.strokeRect(-hl, -hw, bl, wid);
  } else {
    const box = kind === 'box';
    g.fillStyle = box ? '#4a5733' : '#5d6840';
    g.fillRect(-hl, -hw, bl, wid);
    if (!box) {
      // 帆布篷：中央弧面較亮，弓架一道一道
      g.fillStyle = 'rgba(255,255,255,.1)';
      g.fillRect(-hl, -hw * 0.45, bl, wid * 0.45);
      g.strokeStyle = 'rgba(0,0,0,.34)';
      g.lineWidth = 0.8;
      for (let i = 1; i < 6; i++) {
        g.beginPath();
        g.moveTo(-hl + (bl * i) / 6, -hw);
        g.quadraticCurveTo(-hl + (bl * i) / 6 + len * 0.012, 0, -hl + (bl * i) / 6, hw);
        g.stroke();
      }
    } else {
      g.fillStyle = '#8c967c';
      g.fillRect(-hl * 0.86, -hw * 0.5, bl * 0.24, wid * 0.42); // 冷氣機
      g.fillStyle = '#29311c';
      g.fillRect(-hl * 0.42, -hw * 0.3, bl * 0.2, wid * 0.3);
      g.strokeStyle = '#14180e';
      g.lineWidth = 0.7;
      g.beginPath();
      g.arc(-hl * 0.3, hw * 0.55, wid * 0.13, 0, TAU);
      g.stroke();
    }
    g.strokeStyle = MIL_PAL.edge;
    g.lineWidth = 0.8;
    g.strokeRect(-hl, -hw, bl, wid);
  }
  // 駕駛室
  g.save();
  g.translate((bed + hl) / 2 + len * 0.01, 0);
  milHull(g, MIL_BOX, (hl - bed) / 2 - len * 0.015, hw * 0.94, id);
  g.restore();
  g.fillStyle = '#16200c';
  g.fillRect(hl * 0.42, -hw * 0.8, len * 0.06, wid * 0.8); // 擋風玻璃
  g.fillStyle = 'rgba(186,230,253,.24)';
  g.fillRect(hl * 0.44, -hw * 0.6, len * 0.02, wid * 0.3);
  g.fillStyle = '#28321a';
  g.fillRect(hl * 0.66, -hw * 0.45, hl * 0.24, wid * 0.45); // 引擎蓋
  g.fillStyle = '#1a1f10';
  g.fillRect(hl * 0.4, -hw * 1.14, len * 0.03, wid * 0.08);
  g.fillRect(hl * 0.4, hw * 0.98, len * 0.03, wid * 0.08);
  g.fillStyle = '#fef3c7';
  g.fillRect(hl - 1.4, -hw * 0.8, 1.3, wid * 0.13);
  g.fillRect(hl - 1.4, hw * 0.54, 1.3, wid * 0.13);
}

/** 砲塔：底座、塔身與砲管 @param {number} a 轉向 @param {number} big 塔身大小 @param {number} gun 砲管長（車寬倍數） */
function milTurret(g, x, wid, a, big, gun) {
  const r = wid * big;
  g.save();
  g.translate(x, 0);
  g.rotate(a);
  g.strokeStyle = '#171c0e';
  g.lineWidth = Math.max(1.4, r * 0.26);
  g.beginPath();
  g.moveTo(r * 0.6, 0);
  g.lineTo(wid * gun, 0);
  g.stroke();
  g.strokeStyle = '#59683a';
  g.lineWidth = Math.max(0.8, r * 0.15);
  g.stroke();
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.beginPath();
  g.ellipse(1.4, 1.6, r * 1.15, r * 0.95, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#55643a';
  g.strokeStyle = '#1a2010';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(r * 1.05, -r * 0.4);
  g.lineTo(r * 1.05, r * 0.4);
  g.quadraticCurveTo(r * 0.4, r * 1.05, -r * 0.7, r * 0.85);
  g.lineTo(-r * 1.15, r * 0.5);
  g.lineTo(-r * 1.15, -r * 0.5);
  g.lineTo(-r * 0.7, -r * 0.85);
  g.quadraticCurveTo(r * 0.4, -r * 1.05, r * 1.05, -r * 0.4);
  g.fill();
  g.stroke();
  g.fillStyle = '#28321a';
  g.beginPath();
  g.arc(-r * 0.2, r * 0.36, r * 0.27, 0, TAU);
  g.arc(-r * 0.1, -r * 0.38, r * 0.22, 0, TAU);
  g.fill();
  g.fillStyle = '#7d8a5a';
  g.fillRect(r * 0.34, -r * 0.2, r * 0.26, r * 0.16);
  g.restore();
}

/** 八輪裝甲車：楔形車頭、四軸輪胎、引擎百葉與小型機砲塔 */
function milApc(g, len, wid, id, turn) {
  const hl = len / 2,
    hw = wid / 2;
  tacPolWheels(g, hl, hw, len, wid, [hl * 0.64, hl * 0.26, -hl * 0.24, -hl * 0.62], 0.11, 0.11);
  milHull(
    g,
    [
      [-0.96, -0.86],
      [-0.8, -1],
      [0.62, -1],
      [1, -0.52],
      [1, 0.52],
      [0.62, 1],
      [-0.8, 1],
      [-0.96, 0.86],
    ],
    hl,
    hw,
    id,
  );
  g.strokeStyle = 'rgba(255,255,255,.14)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(hl * 0.62, -hw);
  g.lineTo(hl * 0.5, 0);
  g.lineTo(hl * 0.62, hw);
  g.stroke();
  g.fillStyle = '#232b17';
  g.fillRect(hl * 0.24, hw * 0.12, hl * 0.26, wid * 0.3); // 引擎百葉
  g.strokeStyle = 'rgba(150,165,110,.35)';
  g.lineWidth = 0.6;
  for (let i = 1; i < 5; i++) {
    g.beginPath();
    g.moveTo(hl * (0.24 + i * 0.052), hw * 0.14);
    g.lineTo(hl * (0.24 + i * 0.052), hw * 0.7);
    g.stroke();
  }
  g.fillStyle = '#28321a';
  g.beginPath();
  g.arc(hl * 0.38, -hw * 0.45, wid * 0.13, 0, TAU);
  g.fill();
  for (const y of [-0.62, 0.1]) g.fillRect(-hl * 0.86, hw * y, hl * 0.3, wid * 0.25); // 載員艙頂門
  g.fillStyle = '#5c4b34';
  g.fillRect(-hl * 0.98, -hw * 0.5, hl * 0.06, wid * 0.5);
  milTurret(g, -hl * 0.12, wid, turn || 0, 0.25, 0.86);
}

/** 履帶 */
function milTracks(g, hl, hw, w) {
  for (const sy of [-1, 1]) {
    const y = sy < 0 ? -hw : hw - w;
    g.fillStyle = '#15180f';
    scRR(g, -hl, y, hl * 2, w, w * 0.3);
    g.fill();
    g.strokeStyle = 'rgba(150,150,135,.35)';
    g.lineWidth = 0.7;
    for (let x = -hl + 2; x < hl - 1; x += 3) {
      g.beginPath();
      g.moveTo(x, y + 0.6);
      g.lineTo(x, y + w - 0.6);
      g.stroke();
    }
  }
}

/** 戰車：履帶、傾斜前裝甲、大砲塔與長砲管 */
function milTank(g, len, wid, id, turn) {
  const hl = len * 0.43,
    hw = wid / 2;
  g.save();
  g.translate(-len * 0.06, 0);
  g.fillStyle = 'rgba(0,0,0,.36)';
  g.fillRect(-hl + 1.8, -hw + 2.2, hl * 2, wid);
  milTracks(g, hl, hw, wid * 0.24);
  milHull(
    g,
    [
      [-0.98, -0.62],
      [0.72, -0.62],
      [0.96, -0.4],
      [0.96, 0.4],
      [0.72, 0.62],
      [-0.98, 0.62],
    ],
    hl,
    hw,
    id,
  );
  g.fillStyle = '#232b17';
  g.fillRect(-hl * 0.94, -hw * 0.5, hl * 0.42, hw);
  g.strokeStyle = 'rgba(150,165,110,.3)';
  g.lineWidth = 0.6;
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.moveTo(-hl * (0.94 - i * 0.07), -hw * 0.48);
    g.lineTo(-hl * (0.94 - i * 0.07), hw * 0.48);
    g.stroke();
  }
  milTurret(g, hl * 0.04, wid, turn || 0, 0.36, 1.32);
  g.restore();
}

/** 兩棲突擊車：船形車頭、防浪板、履帶與車尾跳板 */
function milAmph(g, len, wid, id) {
  const hl = len / 2,
    hw = wid / 2;
  g.fillStyle = 'rgba(0,0,0,.36)';
  g.fillRect(-hl + 1.8, -hw + 2.2, len, wid);
  milTracks(g, hl * 0.94, hw, wid * 0.17);
  milHull(
    g,
    [
      [-1, -0.8],
      [0.66, -0.8],
      [1, -0.5],
      [1, 0.5],
      [0.66, 0.8],
      [-1, 0.8],
    ],
    hl,
    hw,
    id,
  );
  g.fillStyle = '#39452a';
  g.fillRect(hl * 0.74, -hw * 0.5, hl * 0.14, hw); // 防浪板
  g.fillStyle = '#28321a';
  for (const y of [-0.56, 0.08]) g.fillRect(-hl * 0.74, hw * y, hl * 0.72, wid * 0.24); // 貨艙頂門
  g.strokeStyle = 'rgba(160,175,120,.35)';
  g.lineWidth = 0.7;
  g.strokeRect(-hl * 0.74, -hw * 0.56, hl * 0.72, hw * 1.12);
  g.fillStyle = '#5c4b34';
  g.fillRect(-hl, -hw * 0.52, hl * 0.08, hw * 1.04);
  milTurret(g, hl * 0.28, wid, 0.1, 0.17, 0.5);
}
