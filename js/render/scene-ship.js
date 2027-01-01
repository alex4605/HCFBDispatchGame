// 現場畫面：船舶火警的船，和碼頭平行靠在水面上；沉了只剩水面下的影子
'use strict';

/** 外形路徑與戰術畫面共用；@param {any} inc @param {CanvasRenderingContext2D} g @param {number} c 一格的寬 @param {number} cx @param {number} cy */
function scShip(inc, g, c, cx, cy) {
  const v = TAC_SDV[inc.pm.seaSd] || [0, 1],
    fish = inc.pm.ves === 'fish',
    ferry = inc.pm.ves === 'ferry',
    L = c * (fish ? 0.95 : ferry ? 1.15 : 1.9),
    W = c * (fish ? 0.34 : 0.56),
    b = W * 0.62,
    s = W * 0.2,
    e = Math.max(1, c * 0.03),
    B = inc.tac,
    // 貼著岸：船越窄越往岸邊靠
    gap = 0.3 * c - W / 2;
  g.save();
  const out = B && B.ship ? tacShipDist(B) * c * 0.45 - gap : -gap; // 解纜拖離後往外移
  g.translate(cx + v[0] * out, cy + v[1] * out);
  g.rotate(v[0] ? Math.PI / 2 : 0);
  if (B && B.ship && B.ship.sunk) g.globalAlpha = 0.28;
  else {
    tacShipPath(g, L, W, b, s, e * 2.4);
    g.fillStyle = 'rgba(190,220,240,' + (0.16 + 0.05 * Math.sin(S.t * 1.6)).toFixed(3) + ')';
    g.fill();
  }
  tacShipPath(g, L, W, b, s, e);
  g.fillStyle = fish ? '#2c6f86' : ferry ? '#2a5a8a' : '#7a2f28';
  g.fill();
  tacShipPath(g, L, W, b, s, 0);
  g.fillStyle = fish ? '#d9d5c8' : ferry ? '#e8e6dc' : '#4d5450';
  g.fill();
  if (c >= 12) (fish ? scShipFish : ferry ? scShipFerry : scShipCargo)(g, L, W);
  g.restore();
}
/** 漁船：木甲板、駕駛台、魚艙蓋 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W */
function scShipFish(g, L, W) {
  g.fillStyle = '#6d6250';
  g.fillRect(-L * 0.46, -W * 0.36, L * 0.94, W * 0.72);
  g.fillStyle = '#e4e1d6';
  g.fillRect(-L * 0.36, -W * 0.27, L * 0.32, W * 0.54);
  g.fillStyle = '#27445a';
  g.fillRect(-L * 0.08, -W * 0.22, L * 0.04, W * 0.44);
  g.fillStyle = '#51493c';
  g.fillRect(L * 0.08, -W * 0.18, L * 0.12, W * 0.36);
  g.fillRect(L * 0.25, -W * 0.18, L * 0.12, W * 0.36);
}
/** 渡輪：兩頭對稱的車客甲板、中間客艙、兩端跳板 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W */
function scShipFerry(g, L, W) {
  g.fillStyle = '#8b9298';
  g.fillRect(-L * 0.42, -W * 0.4, L * 0.84, W * 0.8);
  g.fillStyle = '#f2f0e8';
  g.fillRect(-L * 0.2, -W * 0.4, L * 0.4, W * 0.8);
  g.fillStyle = '#27445a';
  for (const x of [-0.2, 0.18]) g.fillRect(x * L, -W * 0.34, L * 0.02, W * 0.68);
  g.fillStyle = '#d8842c';
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) g.fillRect((-0.13 + i * 0.07) * L, (s * 0.24 - 0.05) * W, L * 0.045, W * 0.1);
}
/** 貨輪：艉樓、煙囪、貨艙蓋 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W */
function scShipCargo(g, L, W) {
  g.fillStyle = '#dcdad0';
  g.fillRect(-L * 0.46, -W * 0.42, L * 0.2, W * 0.84);
  g.fillStyle = '#27445a';
  g.fillRect(-L * 0.28, -W * 0.36, L * 0.02, W * 0.72);
  g.fillStyle = '#c9702c';
  g.fillRect(-L * 0.42, -W * 0.13, L * 0.06, W * 0.26);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#39403d' : '#3f4844';
    g.fillRect(-L * 0.21 + i * L * 0.17, -W * 0.33, L * 0.145, W * 0.66);
  }
}
/** 港區油污：碼頭邊水面上的油膜，越吸越小；佈了攔油索就畫一圈橘色浮索 @param {any} inc @param {any} g @param {number} c @param {number} cx @param {number} cy */
function scOilSheen(inc, g, c, cx, cy) {
  const v = TAC_SDV[inc.pm.seaSd] || [0, 1],
    F = inc.pm.ch || {},
    k = 1 - 0.75 * Math.min(1, inc.work / inc.dur),
    far = F.cue && !(F.m === 'boom' && F.ok) ? 1.3 : 1;
  g.save();
  g.translate(cx + v[0] * c * 0.95, cy + v[1] * c * 0.95);
  g.rotate(v[0] ? Math.PI / 2 : 0);
  for (let i = 0; i < 6; i++) {
    const r = (0.2 + hsh(inc.id, i) * 0.16) * c * k * far,
      x = (hsh(inc.id, 20 + i) - 0.5) * c * 1.1 * far,
      y = (hsh(inc.id, 40 + i) - 0.5) * c * 0.34;
    g.fillStyle = ['rgba(10,8,8,.7)', 'rgba(140,104,160,.5)', 'rgba(104,156,146,.42)'][i % 3];
    g.beginPath();
    g.ellipse(x, y, r * 1.35, r * 0.6, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (F.m === 'boom') {
    g.strokeStyle = '#f08a2c';
    g.lineWidth = Math.max(1, c * 0.035);
    if (!F.ok) g.setLineDash([c * 0.12, c * 0.1]);
    g.beginPath();
    g.ellipse(0, 0, c * 0.95, c * 0.36, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
