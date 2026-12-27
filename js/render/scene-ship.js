// 現場畫面：船舶火警的船，和碼頭平行靠在水面上；沉了只剩水面下的影子
'use strict';

/** 外形路徑與戰術畫面共用；@param {any} inc @param {CanvasRenderingContext2D} g @param {number} c 一格的寬 @param {number} cx @param {number} cy */
function scShip(inc, g, c, cx, cy) {
  const v = TAC_SDV[inc.pm.seaSd] || [0, 1],
    fish = inc.pm.ves === 'fish',
    L = c * (fish ? 0.95 : 1.9),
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
  g.fillStyle = fish ? '#2c6f86' : '#7a2f28';
  g.fill();
  tacShipPath(g, L, W, b, s, 0);
  g.fillStyle = fish ? '#d9d5c8' : '#4d5450';
  g.fill();
  if (c >= 12) (fish ? scShipFish : scShipCargo)(g, L, W);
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
