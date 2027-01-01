// 警用機車的俯視圖
'use strict';

// 俯視警用速克達（臺灣常見 125cc 白色警用機車，車頭朝 +x）：車體用 js/render/moto-art.js 的機車，
// 加上藍色飾條、後置警用置物箱與紅藍警示燈
function tacRtfMoto(g, len, wid, flash, id) {
  const on = (flash + (id || 0)) % 2;
  motoArt(g, len, wid, { id, police: true, steer: PARKED ? undefined : 0 });
  const s = len / MOTO_M.L;
  g.save();
  g.scale(s, s);
  // 後置警用置物箱：白箱、藍帶
  motoRR(g, -1.0, -0.21, 0.37, 0.42, 0.06, '#1b2536');
  motoRR(g, -0.985, -0.195, 0.34, 0.39, 0.05, '#f1f4f7');
  motoRR(g, -0.96, -0.05, 0.29, 0.1, 0.02, '#1d4ed8');
  // 警示燈桿：停著的車不亮燈
  motoRR(g, -0.64, -0.2, 0.09, 0.4, 0.03, '#1b2536');
  motoRR(g, -0.63, -0.185, 0.07, 0.17, 0.025, PARKED ? '#8f2a26' : on ? '#ff4a42' : '#4a1414');
  motoRR(g, -0.63, 0.015, 0.07, 0.17, 0.025, PARKED ? '#27458f' : on ? '#182f66' : '#4c93ff');
  if (!PARKED) {
    const glow = (x, y, rad, rgb) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(' + rgb + ',.42)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, rad, 0, TAU);
      g.fill();
    };
    glow(-0.6, on ? -0.1 : 0.1, 0.85, on ? '239,68,68' : '59,130,246');
    // 前擋板兩側小型警示燈
    for (const y of [-0.15, 0.15]) motoO(g, 0.5, y, 0.05, 0.035, on ? '#4c93ff' : '#ff4a42');
  }
  g.restore();
}
