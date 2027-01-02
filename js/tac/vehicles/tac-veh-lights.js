// 戰術車輛俯視圖：車頂警示燈、車側燈與中繼台天線；閃燈序列在 tac-draw-lights.js
'use strict';
/** 數位無線電中繼台天線（獨立於底盤等級；雙頻高功率顯示雙天線） */
function tacVehRepeater(g, V, hiRep) {
  const { W, cabL, cabX, cmd, hw, lbX } = V;
  // 指揮車裝在警示燈條後方的車頂
  const rx = cmd ? lbX - W * 0.2 : cabX + cabL * 0.1,
    ry = -hw * 0.46;
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.arc(rx, ry, Math.max(1.4, W * 0.09), 0, TAU);
  g.fill();
  g.strokeStyle = '#0ea5e9';
  g.lineWidth = 0.8;
  g.stroke();
  g.strokeStyle = '#f8fafc';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(rx, ry);
  g.lineTo(rx - W * 0.18, ry - W * 0.26);
  g.stroke();
  if (hiRep) {
    const ry2 = hw * 0.46;
    g.fillStyle = '#e2e8f0';
    g.beginPath();
    g.arc(rx, ry2, Math.max(1.4, W * 0.09), 0, TAU);
    g.fill();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 0.8;
    g.stroke();
    g.strokeStyle = '#f8fafc';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(rx, ry2);
    g.lineTo(rx - W * 0.18, ry2 + W * 0.26);
    g.stroke();
  }
}
/** 車頂警示燈與車側燈 */
function tacVehLights(g, u, V) {
  const { W, amb, cabL, cabX, hl, hw, lbW, lbX, lv, noseL, st, strobe, vanNw, vanXw, x0, bl } = V;
  // 車頂警示燈（傳統燈具一律紅色主視覺；改裝「高亮度矩陣爆閃燈」後才加入藍色與白色）
  const bx = lbX,
    bw = lbW,
    bc = bx + bw / 2,
    lOff = tacLightOff(u); // 在隊待命、報停、返隊、公務、補水途中與在醫院清消：警示燈不亮
  const emsL = amb || st === 'bus',
    LT = tacLightClock(); // 警示燈以現實時間閃爍，不受戰術慢放倍率影響
  if (!strobe && lv === 0) {
    // Lv.0 舊式雙紅色旋轉燈罩（左右兩顆，光束輪流掃過）
    const rr = Math.max(1.4, Math.min(W * 0.13, cabL * 0.12));
    for (const sy of [-1, 1]) {
      const cy = sy * hw * 0.48,
        a0 = LT * 7 + u.id + (sy > 0 ? Math.PI : 0);
      if (!lOff) {
        const gr = g.createRadialGradient(bc, cy, 0, bc, cy, W * 0.75);
        gr.addColorStop(0, 'rgba(255,48,40,.3)');
        gr.addColorStop(1, 'rgba(255,48,40,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(bc, cy);
        g.arc(bc, cy, W * 0.75, a0 - 0.45, a0 + 0.45);
        g.closePath();
        g.fill();
      }
      g.fillStyle = '#3b1111';
      g.beginPath();
      g.arc(bc, cy, rr + 0.5, 0, TAU);
      g.fill();
      g.fillStyle = lOff ? '#7a1c1c' : '#e11d1d';
      g.beginPath();
      g.arc(bc, cy, rr, 0, TAU);
      g.fill();
      if (!lOff) g.fillStyle = 'rgba(255,220,210,.85)';
      else g.fillStyle = 'rgba(0,0,0,0)';
      g.beginPath();
      g.arc(bc + Math.cos(a0) * rr * 0.45, cy + Math.sin(a0) * rr * 0.45, rr * 0.38, 0, TAU);
      g.fill();
    }
  } else {
    // Lv.1～3 分段燈條與 LED 爆閃燈：依車種（消防／救護）套用各自的閃爍序列
    const lp = tacLightPat(emsL, lv, strobe, LT + u.id * 0.37, vehFlashMode(u));
    tacLightBar(g, bx, bw, hw, W, lp, lOff, strobe, lv);
    // 救護車車前（水箱罩）LED 燈：左右同步
    if (amb) {
      const fOn = !lOff && lp.front,
        fx = hl - Math.max(1.6, noseL * 0.2),
        fh = Math.max(1, W * 0.09);
      for (const sy of [-1, 1]) {
        const fy = sy * hw * vanNw * 0.42;
        g.fillStyle = fOn ? (strobe ? '#ffffff' : '#ff2d26') : '#5b1414';
        g.fillRect(fx, fy - fh / 2, Math.max(1, noseL * 0.1), fh);
        if (fOn) {
          const gl = g.createRadialGradient(hl, fy, 0, hl, fy, W * 0.7);
          gl.addColorStop(0, strobe ? 'rgba(255,255,255,.4)' : 'rgba(255,45,38,.34)');
          gl.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gl;
          g.beginPath();
          g.arc(hl, fy, W * 0.7, 0, TAU);
          g.fill();
        }
      }
    }
  }
  // 車側警示燈（傳統：紅色；爆閃：紅藍交替＋白色光芯）
  // 救護車：左右同步閃、爆閃為紅白；消防車爆閃：紅藍夾雜白光插閃
  if (!lOff)
    tacSideLights(
      g,
      [amb ? cabX + (vanXw - cabX) * 0.3 : hl - cabL * 0.18, x0 + bl * 0.5, -hl + W * 0.14],
      hw,
      W,
      LT * (strobe ? 6.5 : 3.2) + u.id * 0.37,
      strobe ? (emsL ? '#ffffff' : '#2f6bff') : null,
      strobe,
      { sync: emsL, white: strobe && !emsL },
    );
}
