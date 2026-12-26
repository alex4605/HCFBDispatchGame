// 警車的外觀差分：側邊藍線、車頂天線與引擎蓋壓線依車輛編號固定；白底藍色塗裝、「警察」字樣與紅藍燈條都不變
// 純外觀：由編號算出來，不存檔、不用 rng()
'use strict';

/** @typedef {{ stripe: number, mast: number, hood: number }} PolLook stripe 側線 0 整條、1 分段、2 雙線；mast 天線 0 鯊魚鰭、1 一支、2 兩支；hood 引擎蓋 0 素面、1 中央壓線 */
/** @param {number} id @returns {PolLook} */
function tacPolLook(id) {
  const n = Math.abs(id | 0);
  return {
    stripe: Math.floor(hsh(n, 136) * 3),
    mast: Math.floor(hsh(n, 137) * 3),
    hood: hsh(n, 138) > 0.5 ? 1 : 0,
  };
}
/** 兩側的飾條；x 起點、len 長度、h 帶寬 @param {any} g @param {PolLook} look @param {string} col */
function tacPolStripe(g, look, x, len, hw, h, col) {
  g.fillStyle = col;
  const n = look.stripe === 1 ? 5 : 1,
    w = len / n;
  for (const sy of [-1, 1])
    for (let i = 0; i < n; i++) {
      const xa = x + w * i,
        wa = n > 1 ? w * 0.8 : w;
      if (look.stripe === 2) {
        g.fillRect(xa, sy < 0 ? -hw : hw - h * 0.42, wa, h * 0.42);
        g.fillRect(xa, sy < 0 ? -hw + h * 0.7 : hw - h, wa, h * 0.3);
      } else g.fillRect(xa, sy < 0 ? -hw : hw - h, wa, h);
    }
}
/** 車頂天線；x 為底座位置 @param {any} g @param {PolLook} look */
function tacPolMast(g, look, x, wid) {
  g.fillStyle = '#334155';
  if (look.mast === 0) {
    g.fillRect(x - wid * 0.09, -wid * 0.025, wid * 0.18, wid * 0.05);
    return;
  }
  g.strokeStyle = '#334155';
  g.lineWidth = Math.max(0.5, wid * 0.025);
  for (const y of look.mast === 1 ? [wid * 0.2] : [-wid * 0.22, wid * 0.22]) {
    g.beginPath();
    g.arc(x, y, wid * 0.045, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - wid * 0.42, y);
    g.stroke();
  }
}
/** 引擎蓋中央壓線 @param {any} g @param {PolLook} look */
function tacPolHood(g, look, xa, xb, wid) {
  if (!look.hood) return;
  g.fillStyle = 'rgba(255,255,255,.16)';
  g.fillRect(xa, -wid * 0.025, xb - xa, wid * 0.05);
}
