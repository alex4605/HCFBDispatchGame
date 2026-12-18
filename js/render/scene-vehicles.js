// 現場畫面：車輛、警示燈光暈、雲梯、救護車裝載
// 由 drawScene() 依序呼叫；參數皆為 drawScene 內算好的區域變數
'use strict';
function scVehicles(inc, g, d, crew, nf, c, X, Y, cx, cy, onMap) {
  // 車輛（同步戰術模式俯視車體藍本 tacVeh；大地圖模式嚴格對齊 20m/格 道路標線比例並共用平滑姿態）
  const mapPpm = onMap && typeof MAP_SIG_CELL_M !== 'undefined' ? c / MAP_SIG_CELL_M : 0;
  for (const u of crew) {
    if (u.st === 'idle' || u.st === 'oos' || u.st === 'back') continue;
    let ux = X(u.x + (u.ox || 0)) + c / 2,
      uy = Y(u.y + (u.oy || 0)) + c / 2,
      uhd = u.hd || 0;
    const working = u.st === 'work',
      since = S.t - (u.at || 0),
      mvg = MAP_MOVING_ST.has(u.st);
    if (onMap && typeof mapUnitVisual === 'function') {
      const vis = mapUnitVisual(u, c);
      ux = vis.cx;
      uy = vis.cy;
      uhd = vis.hd;
    }
    const [L, W2] =
      typeof tacVehDim === 'function'
        ? tacVehDim(u.code, onMap && mapPpm > 0 ? mapPpm : c * 0.09, onMap ? 0 : c * 0.18, u, !!onMap)
        : [c * (u.code === '95' ? 0.82 : 0.66), c * (u.code === '95' ? 0.38 : 0.34)];
    g.save();
    g.translate(ux, uy);
    g.rotate(uhd);
    if (typeof tacVeh === 'function') tacVeh(g, u, S.t, L, W2, mvg ? 0.85 : 0);
    // 夜間行進頭燈長光束與現場作業細節（雲梯支撐腳、救助器材布、救護車後門、幫浦出水指示）
    if (!working && nf > 0.15) {
      const hb = g.createLinearGradient(L / 2, 0, L / 2 + c * 1.2, 0);
      hb.addColorStop(0, 'rgba(255,248,210,' + (0.35 * nf).toFixed(2) + ')');
      hb.addColorStop(1, 'rgba(255,248,210,0)');
      g.fillStyle = hb;
      g.beginPath();
      g.moveTo(L / 2, -W2 * 0.36);
      g.lineTo(L / 2 + c * 1.2, -W2 * 1.2);
      g.lineTo(L / 2 + c * 1.2, W2 * 1.2);
      g.lineTo(L / 2, W2 * 0.36);
      g.closePath();
      g.fill();
    }
    if (working) {
      if (u.code !== '艇' && u.code !== '履') {
        // 停車作業：雙黃燈（四角方向燈同步閃，約每秒 1.5 次），燈具嵌在車身四角、尺寸隨車寬
        const hzOn = ((typeof tacLightClock === 'function' ? tacLightClock() : S.t) * 1.5 + u.id * 0.13) % 1 < 0.5,
          lw = Math.max(1, W2 * 0.1),
          lh = Math.max(1.2, W2 * 0.16);
        for (const fx of [-1, 1])
          for (const sy of [-1, 1]) {
            const x0 = fx > 0 ? L / 2 - lw : -L / 2,
              y0 = sy > 0 ? W2 / 2 - lh : -W2 / 2;
            if (hzOn) {
              const gx = x0 + lw / 2,
                gy = y0 + lh / 2,
                gr = g.createRadialGradient(gx, gy, 0, gx, gy, W2 * 0.45);
              gr.addColorStop(0, 'rgba(255,176,46,.45)');
              gr.addColorStop(1, 'rgba(255,176,46,0)');
              g.fillStyle = gr;
              g.beginPath();
              g.arc(gx, gy, W2 * 0.45, 0, TAU);
              g.fill();
            }
            g.fillStyle = hzOn ? '#ffb02e' : '#6b4a12';
            g.fillRect(x0, y0, lw, lh);
          }
      }
      if (CODE[u.code].cap && u.code !== '61' && since < 4.5) {
        const ra = since * 8;
        g.strokeStyle = '#d6d2c6';
        g.lineWidth = Math.max(1, c * 0.025);
        g.beginPath();
        g.arc(-L * 0.3, 0, c * 0.07, 0, TAU);
        g.moveTo(-L * 0.3, 0);
        g.lineTo(-L * 0.3 + Math.cos(ra) * c * 0.07, Math.sin(ra) * c * 0.07);
        g.moveTo(-L * 0.3, 0);
        g.lineTo(-L * 0.3 + Math.cos(ra + 2.1) * c * 0.07, Math.sin(ra + 2.1) * c * 0.07);
        g.stroke();
      }
      if (u.code === '21' || u.code === '31') {
        const ex2 = Math.min(1, since / 1.2);
        g.strokeStyle = '#44464a';
        g.lineWidth = Math.max(1.2, c * 0.035);
        g.fillStyle = '#6a6d72';
        for (const sg of [-1, 1])
          for (const lx of [-L * 0.2, L * 0.28]) {
            const ey2 = sg * (W2 / 2 + c * 0.2 * ex2);
            g.beginPath();
            g.moveTo(lx, (sg * W2) / 2);
            g.lineTo(lx, ey2);
            g.stroke();
            g.fillRect(lx - c * 0.05, ey2 - c * 0.03, c * 0.1, c * 0.06);
          }
      }
      if (u.code === '71' && since > 0.8) {
        g.globalAlpha = Math.min(1, (since - 0.8) / 1);
        g.fillStyle = '#2b2d30';
        g.fillRect(-L * 0.25, W2 / 2 + c * 0.04, L * 0.5, c * 0.14);
        g.fillStyle = '#e9a13b';
        g.fillRect(-L * 0.2, W2 / 2 + c * 0.07, c * 0.1, c * 0.03);
        g.fillStyle = '#d8362f';
        g.fillRect(-L * 0.02, W2 / 2 + c * 0.07, c * 0.08, c * 0.03);
        g.fillStyle = '#9ac95d';
        g.fillRect(L * 0.14, W2 / 2 + c * 0.07, c * 0.07, c * 0.03);
        g.globalAlpha = 1;
      }
      if (isAmb(u) && since > 0.25) {
        const op = Math.min(1, (since - 0.25) / 0.9);
        if (typeof tacAmbDoors === 'function') {
          tacAmbDoors(g, u, L, W2, op, 'all');
        } else {
          g.strokeStyle = '#e8e8e4';
          g.lineWidth = Math.max(1, c * 0.045);
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(-L / 2, -W2 * 0.4);
          g.lineTo(-L / 2 - L * 0.2 * op, -W2 * 0.4 - W2 * 0.5 * op);
          g.moveTo(-L / 2, W2 * 0.4);
          g.lineTo(-L / 2 - L * 0.2 * op, W2 * 0.4 + W2 * 0.5 * op);
          g.stroke();
          g.lineCap = 'butt';
        }
      }
      if (d.w && CODE[u.code].cap && u.code !== '61' && inc.work < inc.dur) {
        g.fillStyle = 'rgba(125,200,255,' + (0.4 + 0.3 * Math.sin(S.t * 8 + u.id)).toFixed(2) + ')';
        g.beginPath();
        g.arc(-L * 0.08, W2 * 0.55, c * 0.045, 0, TAU);
        g.fill();
      }
    }
    g.restore();
    const blo = ((S.t * 11) | 0) % 2;
    if (u.st === 'work' && CODE[u.code].cap && u.code !== '61' && d.w && inc.work < inc.dur) {
      const hd3 = u.hd || 0;
      for (let k8 = 0; k8 < 2; k8++) {
        const p8 = (S.t * 0.8 + k8 * 0.5) % 1;
        g.fillStyle = 'rgba(190,190,190,' + (0.2 * (1 - p8)).toFixed(2) + ')';
        g.beginPath();
        g.arc(
          ux - Math.cos(hd3) * c * 0.36 + Math.sin(k8 * 3 + S.t) * c * 0.03,
          uy - Math.sin(hd3) * c * 0.36 - p8 * c * 0.5,
          c * (0.04 + 0.07 * p8),
          0,
          TAU,
        );
        g.fill();
      }
    }
    if (u.st === 'work' && (u.code === '41' || u.code === '指')) {
      const pr2 = (S.t * 0.7) % 1;
      g.strokeStyle = 'rgba(233,161,59,' + (0.5 * (1 - pr2)).toFixed(2) + ')';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(ux, uy, c * (0.2 + pr2 * 0.7), 0, TAU);
      g.stroke();
    }
    if (u.st === 'go' || u.st === 'dgo') {
      const hd = u.hd || 0;
      const gl = g.createRadialGradient(ux, uy, c * 0.1, ux, uy, c * 1.1);
      gl.addColorStop(0, (((S.t * 5) | 0) % 2 ? 'rgba(255,60,50,' : 'rgba(70,130,255,') + '.2)');
      gl.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gl;
      g.fillRect(ux - c * 1.1, uy - c * 1.1, c * 2.2, c * 2.2);
      for (let k7 = 0; k7 < 3; k7++) {
        const dd = c * (0.4 + k7 * 0.32),
          ph7 = (S.t * 2 + k7 * 0.33) % 1;
        g.fillStyle = 'rgba(150,140,125,' + (0.22 * (1 - ph7) * (1 - k7 * 0.25)).toFixed(2) + ')';
        g.beginPath();
        g.arc(ux - Math.cos(hd) * dd, uy - Math.sin(hd) * dd, c * (0.08 + 0.1 * ph7 + k7 * 0.03), 0, TAU);
        g.fill();
      }
    }
    if (u.st === 'work' && (u.code === '21' || u.code === '31')) {
      const ext = Math.max(0, Math.min(1, (S.t - (u.at || 0) - 1) / 2.5)),
        an = Math.atan2(cy - uy, cx - ux),
        len = Math.min(Math.hypot(cx - ux, cy - uy), c * 2.2) * ext;
      if (len > c * 0.2) {
        g.save();
        g.translate(ux, uy);
        g.rotate(an);
        g.strokeStyle = '#cfcac0';
        g.lineWidth = Math.max(1, c * 0.035);
        g.beginPath();
        g.moveTo(0, -c * 0.05);
        g.lineTo(len, -c * 0.05);
        g.moveTo(0, c * 0.05);
        g.lineTo(len, c * 0.05);
        g.stroke();
        g.lineWidth = Math.max(0.8, c * 0.02);
        g.beginPath();
        for (let q = c * 0.14; q < len; q += c * 0.14) {
          g.moveTo(q, -c * 0.05);
          g.lineTo(q, c * 0.05);
        }
        if (ext >= 1) {
          g.fillStyle = '#8a867c';
          g.fillRect(len - c * 0.02, -c * 0.1, c * 0.15, c * 0.2);
          g.fillStyle = '#d6d2c6';
          g.fillRect(len, -c * 0.08, c * 0.11, c * 0.16);
        }
        g.stroke();
        g.restore();
      }
    }
    if (nf > 0.15 && u.st === 'work') {
      const an2 = Math.atan2(cy - uy, cx - ux),
        dd = Math.min(Math.hypot(cx - ux, cy - uy), c * 3),
        pa = an2 + Math.PI / 2,
        ex = ux + Math.cos(an2) * dd,
        ey = uy + Math.sin(an2) * dd;
      const fg = g.createLinearGradient(ux, uy, ex, ey);
      fg.addColorStop(0, 'rgba(255,250,225,' + (0.3 * nf).toFixed(2) + ')');
      fg.addColorStop(1, 'rgba(255,250,225,0)');
      g.fillStyle = fg;
      g.beginPath();
      g.moveTo(ux, uy);
      g.lineTo(ex + Math.cos(pa) * c * 0.9, ey + Math.sin(pa) * c * 0.9);
      g.lineTo(ex - Math.cos(pa) * c * 0.9, ey - Math.sin(pa) * c * 0.9);
      g.closePath();
      g.fill();
    }
    const bl = blo;
    g.fillStyle = bl ? 'rgba(255,77,77,.14)' : 'rgba(77,163,255,.14)';
    g.beginPath();
    g.arc(ux, uy, c * 0.5, 0, TAU);
    g.fill();
    if (c >= 17) {
      const lb = u.cs + (onMap && u.mode ? ' ' + u.mode : '');
      const fsz = onMap ? 10.5 : Math.max(8, c * 0.28);
      g.font = '600 ' + fsz + 'px ' + FONT;
      const tw = g.measureText(lb).width + 6;
      const th = onMap ? 14 : c * 0.3;
      const ty = onMap ? uy + Math.max(W2 * 0.72 + 4, 10) : uy + c * 0.2;
      g.fillStyle = 'rgba(0,0,0,.8)';
      scRR(g, ux - tw / 2, ty, tw, th, 2.5);
      g.fill();
      g.fillStyle = '#ece9e1';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lb, ux, ty + th / 2);
    }
  }
}
function scBeaconGlow(g, crew, nf, c, X, Y) {
  // 車輛警示燈地面光暈
  for (const u of crew) {
    if (u.st !== 'work') continue;
    const vx = X(u.x + (u.ox || 0)) + c / 2,
      vy = Y(u.y + (u.oy || 0)) + c / 2;
    const bl = ((S.t * 9) | 0) % 2;
    g.fillStyle = bl
      ? 'rgba(226,86,79,' + (0.12 + nf * 0.22).toFixed(2) + ')'
      : 'rgba(90,168,255,' + (0.12 + nf * 0.22).toFixed(2) + ')';
    g.beginPath();
    g.ellipse(vx, vy, c * 0.75, c * 0.42, u.hd || 0, 0, TAU);
    g.fill();
  }
}
function scLadder(g, crew, c, X, Y, cx, cy) {
  // 雲梯架設
  for (const u of crew) {
    if (u.st !== 'work' || (u.code !== '21' && u.code !== '31')) continue;
    const vx = X(u.x + (u.ox || 0)) + c / 2,
      vy = Y(u.y + (u.oy || 0)) + c / 2;
    const ext = Math.min(1, Math.max(0, (S.t - ((u.at || 0) + 2)) / 6));
    if (ext <= 0) continue;
    const ang = Math.atan2(cy - vy, cx - vx);
    const len = Math.hypot(cx - vx, cy - vy) * 0.85 * ext;
    g.strokeStyle = '#d8d4c8';
    g.lineWidth = Math.max(1.6, c * 0.09);
    g.beginPath();
    g.moveTo(vx, vy);
    g.lineTo(vx + Math.cos(ang) * len, vy + Math.sin(ang) * len);
    g.stroke();
    g.strokeStyle = 'rgba(216,212,200,.6)';
    g.lineWidth = Math.max(1, c * 0.04);
    for (let r2 = c * 0.25; r2 < len; r2 += c * 0.22) {
      const px = vx + Math.cos(ang) * r2,
        py = vy + Math.sin(ang) * r2;
      g.beginPath();
      g.moveTo(px - Math.sin(ang) * c * 0.07, py + Math.cos(ang) * c * 0.07);
      g.lineTo(px + Math.sin(ang) * c * 0.07, py - Math.cos(ang) * c * 0.07);
      g.stroke();
    }
  }
}
