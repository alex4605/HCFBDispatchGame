// 警備車俯視圖：紅色民用廂型車、轎車、休旅車加裝車頂紅色警示燈條；飾條、天線、行李架跟著車輛編號有小差異
'use strict';
// 警備車：民用廂型車／轎車／休旅車加裝車頂紅色警示燈條（執行公務檢查時不開警示燈）
// 警備車外型：未指定時依車輛編號輪替
const pvOf = (u) => (u && u.pv) || PV_KEYS[Math.abs((u && u.id) || 0) % 3];
// 消防紅塗裝（各外型深淺略有不同），車身側面白色反光飾條
const PV_PAINT = { van: '#c8332c', sedan: '#d12d26', suv: '#b92a24' };
function tacPvCar(g, u, T, L, W, mv) {
  const hl = L / 2,
    hw = W / 2,
    t = pvOf(u),
    body = PV_PAINT[t] || '#c8332c',
    look = tacVehLook(u),
    mast = { stripe: 0, mast: look.kit, hood: 0 };
  const R = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  const glass = '#2a3644',
    roofC = t === 'van' ? body : 'rgba(0,0,0,.1)';
  // 車身比例：[車頭蓋長, 前擋, 車頂長, 後擋]（佔車長比例）
  const P = t === 'van' ? [0.13, 0.1, 0.66, 0.05] : t === 'suv' ? [0.22, 0.12, 0.46, 0.08] : [0.27, 0.13, 0.3, 0.11];
  const rad = t === 'van' ? W * 0.16 : W * 0.3;
  g.fillStyle = 'rgba(0,0,0,.38)';
  scRR(g, -hl + 1.5, -hw + 2, L, W, rad);
  g.fill();
  g.fillStyle = '#0b0d10';
  for (const x of [hl - L * 0.2, -hl + L * 0.2]) {
    g.fillRect(x - W * 0.17, -hw - W * 0.05, W * 0.34, W * 0.12);
    g.fillRect(x - W * 0.17, hw - W * 0.07, W * 0.34, W * 0.12);
  }
  g.fillStyle = body;
  scRR(g, -hl, -hw, L, W, rad);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = 0.7;
  g.stroke();
  // 白色反光飾條：整條、分段或雙線
  tacPolStripe(
    g,
    { ...mast, stripe: look.stripe % 3 },
    -hl + L * 0.08,
    L * 0.84,
    hw,
    Math.max(0.5, W * 0.05),
    'rgba(255,255,255,.75)',
  );
  let x = hl - L * P[0];
  g.strokeStyle = 'rgba(0,0,0,.22)';
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(hl - L * 0.03, -hw * 0.5);
  g.lineTo(x, -hw * 0.6);
  g.moveTo(hl - L * 0.03, hw * 0.5);
  g.lineTo(x, hw * 0.6);
  g.stroke(); // 引擎蓋壓線
  const ws = L * P[1];
  g.fillStyle = glass;
  g.beginPath();
  g.moveTo(x, -hw * 0.82);
  g.lineTo(x - ws, -hw * 0.74);
  g.lineTo(x - ws, hw * 0.74);
  g.lineTo(x, hw * 0.82);
  g.closePath();
  g.fill(); // 前擋
  x -= ws;
  const rl = L * P[2];
  R(x - rl, -hw * 0.74, rl, W * 0.74, roofC);
  R(x - rl, -hw * 0.9, rl, W * 0.08, glass);
  R(x - rl, hw * 0.82, rl, W * 0.08, glass); // 側窗
  if (t !== 'sedan' && look.door < 2) {
    R(x - rl * 0.92, -hw * 0.66, rl * 0.84, W * 0.05, '#9aa1a9');
    R(x - rl * 0.92, hw * 0.61, rl * 0.84, W * 0.05, '#9aa1a9');
  } // 車頂行李架
  if (t === 'van')
    for (let k = 1; k < 4; k++) {
      g.strokeStyle = 'rgba(0,0,0,.16)';
      g.beginPath();
      g.moveTo(x - (rl * k) / 4, -hw * 0.7);
      g.lineTo(x - (rl * k) / 4, hw * 0.7);
      g.stroke();
    }
  tacPolMast(g, mast, x - rl * 0.72, W);
  const rw = L * P[3];
  g.fillStyle = glass;
  g.fillRect(x - rl - rw, -hw * 0.7, rw, W * 0.7); // 後擋
  // 後照鏡
  const mx = hl - L * P[0] - ws * 0.2;
  R(mx - W * 0.06, -hw - W * 0.12, W * 0.12, W * 0.12, body);
  R(mx - W * 0.06, hw, W * 0.12, W * 0.12, body);
  // 車頂紅色警示燈條（前擋後方）；公務檢查途中不開
  const quiet = (tacLightOff(u) && u.st !== 'idle') || (u.st === 'idle' && !mv),
    bw = Math.max(1.6, L * 0.07),
    bx = x - bw - L * 0.02,
    on = (tacLightClock() * 2.6 + u.id * 0.37) % 1 < 0.5;
  g.fillStyle = '#1f2937';
  scRR(g, bx - 0.4, -hw * 0.86, bw + 0.8, hw * 1.72, Math.min(1, bw * 0.3));
  g.fill();
  for (const sy of [-1, 1]) {
    const lit = !quiet && (sy < 0 ? on : !on);
    g.fillStyle = lit ? '#ff2d26' : '#7a1c1c';
    g.fillRect(bx, sy < 0 ? -hw * 0.82 : hw * 0.06, bw, hw * 0.76);
    if (lit) {
      const gl = g.createRadialGradient(bx + bw / 2, sy * hw * 0.4, 0, bx + bw / 2, sy * hw * 0.4, W * 0.8);
      gl.addColorStop(0, 'rgba(255,45,38,.26)');
      gl.addColorStop(1, 'rgba(255,45,38,0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(bx + bw / 2, sy * hw * 0.4, W * 0.8, 0, TAU);
      g.fill();
    }
  }
  // 頭燈／尾燈
  R(hl - 1, -hw * 0.8, 1, W * 0.16, '#fff7d6');
  R(hl - 1, hw * 0.64, 1, W * 0.16, '#fff7d6');
  const br = mv > 0 ? '#ff2d20' : '#7f1d1d';
  R(-hl, -hw * 0.8, 1.1, W * 0.16, br);
  R(-hl, hw * 0.64, 1.1, W * 0.16, br);
}
