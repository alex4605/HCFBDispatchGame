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
  const { AG, R, amb, bl, c, cabL, cabX, cfg, hl, hw, lv, red, satcom, st, x0 } = V;
  const reflect = (y) => {
    if (lv === 0) {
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
  if (st === 'pump') {
    rollups(4);
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    silver();
    ladder(x0 + bl * 0.05, x0 + bl * 0.99, hw * 0.53, W * 0.28);
    suction(x0 + bl * 0.12, x0 + bl * 0.8, -hw * 0.66);
    suction(x0 + bl * 0.12, x0 + bl * 0.8, -hw * 0.34);
    box(x0 + bl * 0.06, -hw * 0.15, bl * 0.3, W * 0.18);
    monitor(x0 + bl * 0.62, -hw * 0.04);
    const fMode = (cfg && (cfg.foam || cfg.foam57)) || (u.cafs ? 'cafs' : c === '57' ? 'cafs' : 'none');
    if (fMode === 'cafs' || fMode === 'cafs_hi' || fMode === 'foam') {
      g.fillStyle = fMode === 'cafs_hi' ? '#34d399' : fMode === 'cafs' ? '#38bdf8' : '#facc15';
      g.font = '700 ' + Math.max(4.8, W * 0.17).toFixed(1) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(fMode === 'cafs_hi' ? 'CAFS+' : fMode === 'cafs' ? 'CAFS' : '泡沫', x0 + bl * 0.21, -hw * 0.06);
    }
  } else if (st === 'aerial' || st === 'platform') {
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    silver();
    const tx = x0 + bl * 0.18;
    g.fillStyle = lv >= 3 ? '#334155' : '#4b5058';
    g.beginPath();
    g.arc(tx, 0, W * 0.33, 0, TAU);
    g.fill();
    const lw = W * 0.42;
    R(tx, -lw / 2, hl - tx - cabL * 0.25, lw, 'rgba(0,0,0,.3)');
    // 戰術現場架設中：腳架伸出、梯身離開梯床（升起的梯身在 tac-draw.js 依現場座標繪製）
    const le = tacLadExt(u),
      jk = le < 0 ? 0 : Math.min(1, 0.25 + le / 0.15),
      raised = le >= 0.15;
    const rungSp = Math.max(2.6, W * (cfg && (cfg.lad21 === '50' || cfg.lad31 === '70') ? 0.14 : 0.18));
    g.strokeStyle = lv === 0 ? '#b5b0a2' : lv >= 3 ? '#f8fafc' : '#e6e2d6';
    g.lineWidth = 1.2;
    g.beginPath();
    if (raised) {
      // 梯床淨空：只剩梯托支架
      g.strokeStyle = '#6b7280';
      for (const x of [tx + (hl - tx) * 0.45, hl - cabL * 0.3]) {
        g.moveTo(x, -lw / 2);
        g.lineTo(x, lw / 2);
      }
    } else {
      g.moveTo(tx, -lw / 2);
      g.lineTo(hl - cabL * 0.25, -lw / 2);
      g.moveTo(tx, lw / 2);
      g.lineTo(hl - cabL * 0.25, lw / 2);
      for (let x = tx + 3; x < hl - cabL * 0.25; x += rungSp) {
        g.moveTo(x, -lw / 2);
        g.lineTo(x, lw / 2);
      }
    }
    g.stroke();
    if (st === 'platform' && !raised) {
      g.fillStyle = lv >= 3 ? '#e2e8f0' : '#f3f4f6';
      g.fillRect(hl - cabL * 0.3, -lw * 0.75, W * 0.4, lw * 1.5);
      g.strokeStyle = '#475569';
      g.strokeRect(hl - cabL * 0.3, -lw * 0.75, W * 0.4, lw * 1.5);
    }
    if (cfg && cfg.ladnozzle === 'curtain') {
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(hl - cabL * 0.25, -lw * 0.45, W * 0.07, 0, TAU);
      g.arc(hl - cabL * 0.25, lw * 0.45, W * 0.07, 0, TAU);
      g.fill();
    }
    const stabCol = lv >= 3 ? '#bef264' : '#f3d34a';
    for (const sx of [x0 + bl * 0.05, x0 + bl * 0.75])
      for (const sy of [-1, 1]) {
        if (jk > 0) {
          // 腳架伸出：橫梁往外推、千斤頂落地墊板（黃黑警示）
          const ex = W * 0.62 * jk;
          R(sx + W * 0.06, sy > 0 ? hw - 1 : -hw - ex + 1, W * 0.08, ex, '#9ca3af');
          const py = sy > 0 ? hw - 1 + ex - W * 0.06 : -hw - ex - W * 0.06 + 1;
          R(sx - W * 0.04, py, W * 0.28, W * 0.2, '#1f2937');
          R(sx - W * 0.02, py + W * 0.02, W * 0.24, W * 0.16, stabCol);
          g.fillStyle = '#111827';
          g.fillRect(sx + W * 0.06, py + W * 0.02, W * 0.05, W * 0.16);
        } else R(sx, sy > 0 ? hw - 1 : -hw - W * 0.12 + 1, W * 0.2, W * 0.12, stabCol);
      }
    const ladH = (u.vstats && u.vstats.ladH) || (cfg && +(cfg.lad21 || cfg.lad31)) || 0;
    if (ladH && W >= 18) {
      g.fillStyle = '#f8fafc';
      g.font = '700 ' + Math.max(4.6, W * 0.16).toFixed(1) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ladH + 'm', tx, 0);
    }
  } else if (st === 'tank') {
    rollups(3);
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    silver();
    suction(x0 + bl * 0.08, x0 + bl * 0.7, -hw * 0.66);
    suction(x0 + bl * 0.08, x0 + bl * 0.7, -hw * 0.34);
    for (const mx of [x0 + bl * 0.2, x0 + bl * 0.48]) {
      g.fillStyle = lv >= 3 ? '#334155' : '#4b5058';
      g.beginPath();
      g.arc(mx, hw * 0.42, W * 0.13, 0, TAU);
      g.fill();
      g.strokeStyle = '#9aa3ad';
      g.lineWidth = 0.7;
      g.stroke();
    }
    box(x0 + bl * 0.62, hw * 0.18, bl * 0.2, W * 0.26);
    if (cfg && cfg.subpump61 === 'elec') {
      R(x0 + bl * 0.65, hw * 0.24, bl * 0.12, W * 0.14, '#0ea5e9');
    }
    monitor(x0 + bl * 0.82, -hw * 0.1);
  } else if (st === 'rescue') {
    rollups(5);
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    const elecW = !!(cfg && cfg.winch === 'elec');
    if (c === '搜') {
      silver();
      R(x0, -hw * 0.14, bl, W * 0.14, lv === 0 ? '#b45309' : lv >= 3 ? '#fb923c' : '#f97316');
      box(x0 + bl * 0.08, -hw * 0.68, bl * 0.36, W * 0.34);
      box(x0 + bl * 0.52, -hw * 0.68, bl * 0.34, W * 0.34);
      // USAR 無人機停機坪標記
      if (u.cfg && u.cfg.items && u.cfg.items.some((it) => it.slot === 'drone' && it.tier !== 'none')) {
        g.strokeStyle = '#38bdf8';
        g.lineWidth = 0.8;
        g.strokeRect(x0 + bl * 0.1, hw * 0.22, bl * 0.24, W * 0.38);
        g.fillStyle = '#38bdf8';
        g.font = '700 ' + Math.max(4.5, W * 0.16).toFixed(1) + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('H', x0 + bl * 0.22, hw * 0.41);
      }
      drawWinch(elecW);
    } else {
      silver();
      g.fillStyle = '#111317';
      g.beginPath();
      g.arc(x0 + W * 0.16, -hw * 0.62, W * 0.13, 0, TAU);
      g.fill();
      R(x0 + W * 0.1, -hw * 0.68, W * 0.12, hw * 1.36, '#16181b');
      R(x0 + W * 0.12, hw * 0.62, W * 0.08, W * 0.08, '#f3d34a');
      drawWinch(elecW);
      for (let i = 0; i < 3; i++)
        box(x0 + W * 0.35 + i * (bl - W * 0.4) * 0.31, -hw * 0.62, (bl - W * 0.4) * 0.27, W * 0.34);
    }
    // 71 / 搜 空壓機艙（電動／數位空壓機加上散熱鰭片與數位指示燈）
    const cp = cfg && cfg.comp ? cfg.comp : 'mech';
    if (cp !== 'mech') {
      const cx2 = x0 + W * 0.38,
        cw2 = (bl - W * 0.4) * 0.38;
      R(cx2, hw * 0.14, cw2, W * 0.28, cp === 'digital' ? '#1e293b' : '#334155');
      g.strokeStyle = 'rgba(148,163,184,.5)';
      g.lineWidth = 0.6;
      g.strokeRect(cx2, hw * 0.14, cw2, W * 0.28);
      if (cp === 'digital') {
        R(cx2 + cw2 * 0.18, hw * 0.22, cw2 * 0.26, W * 0.1, '#38bdf8');
      }
    }
    g.fillStyle = '#e5e7eb';
    g.beginPath();
    g.arc(x0 + bl * 0.74, hw * 0.45, W * 0.12, 0, TAU);
    g.fill();
    g.strokeStyle = '#64748b';
    g.lineWidth = 1;
    g.stroke();
  } else if (st === 'fan') {
    rollups(3);
    reflect(-hw + W * 0.04);
    reflect(hw - W * 0.1);
    silver();
    const fMode = (cfg && cfg.fan75) || 'std';
    if (fMode === 'mistcannon') {
      // 水霧排煙砲：大型旋轉砲座＋錐形水霧砲筒＋藍色噴霧環
      const fx = x0 + bl * 0.42,
        fr = W * 0.34;
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.arc(fx, 0, fr, 0, TAU);
      g.fill();
      g.strokeStyle = '#94a3b8';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#334155';
      g.beginPath();
      g.moveTo(fx - fr * 0.4, -W * 0.24);
      g.lineTo(fx + bl * 0.42, -W * 0.16);
      g.lineTo(fx + bl * 0.42, W * 0.16);
      g.lineTo(fx - fr * 0.4, W * 0.24);
      g.closePath();
      g.fill();
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(fx + bl * 0.42, -W * 0.17);
      g.lineTo(fx + bl * 0.42, W * 0.17);
      g.stroke();
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(fx, 0, W * 0.1, 0, TAU);
      g.fill();
    } else if (fMode === 'hiflow') {
      // 高風量排煙機：前後雙大型渦輪風鼓
      for (const ox of [x0 + bl * 0.26, x0 + bl * 0.64]) {
        const fr = W * 0.3;
        g.fillStyle = '#1f2937';
        g.beginPath();
        g.arc(ox, 0, fr, 0, TAU);
        g.fill();
        g.strokeStyle = '#cbd5e1';
        g.lineWidth = 0.9;
        g.stroke();
        g.strokeStyle = '#e2e8f0';
        g.lineWidth = 1.2;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6 + T * 9;
          g.moveTo(ox, 0);
          g.lineTo(ox + Math.cos(a) * fr * 0.84, Math.sin(a) * fr * 0.84);
        }
        g.stroke();
      }
    } else {
      // 標準車載排煙機：單圓風扇
      const fx = x0 + bl * 0.35,
        fr = W * 0.36;
      g.fillStyle = '#2a2d33';
      g.beginPath();
      g.arc(fx, 0, fr, 0, TAU);
      g.fill();
      g.strokeStyle = '#9aa3ad';
      g.lineWidth = 1;
      g.stroke();
      g.strokeStyle = '#c9d0d8';
      g.lineWidth = 1.4;
      g.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k * TAU) / 5 + T * 7;
        g.moveTo(fx, 0);
        g.lineTo(fx + Math.cos(a) * fr * 0.88, Math.sin(a) * fr * 0.88);
      }
      g.stroke();
    }
  } else if (st === 'cmd') {
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.1);
    R(x0 + bl * 0.08, -hw * 0.62, bl * 0.78, W * 0.62, lv >= 3 ? 'rgba(15,23,42,.36)' : 'rgba(0,0,0,.2)');
    if (c === '指') {
      rollups(3);
      silver();
      R(x0 + bl * 0.08, -hw * 0.58, bl * 0.78, W * 0.58, lv >= 3 ? 'rgba(30,41,59,.45)' : 'rgba(15,23,42,.28)');
    }
    g.strokeStyle = '#d4d8dc';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x0 + bl * 0.2, -hw * 0.4);
    g.lineTo(x0 + bl * 0.2, -hw * 0.4 - W * 0.3);
    g.moveTo(x0 + bl * 0.3, hw * 0.4);
    g.lineTo(x0 + bl * 0.3, hw * 0.4 + W * 0.25);
    g.stroke();
    if (satcom) {
      const sx = x0 + bl * 0.24;
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.arc(sx, 0, W * 0.22, 0, TAU);
      g.fill();
      g.strokeStyle = '#0ea5e9';
      g.lineWidth = 0.8;
      g.stroke();
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.arc(sx, 0, W * 0.07, 0, TAU);
      g.fill();
    }
    g.fillStyle = lv >= 3 ? '#bef264' : '#f3d34a';
    g.font = '700 ' + Math.max(5.5, W * (c === '指' ? 0.24 : 0.3)).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(c === '指' ? 'MCV' : '指揮', x0 + bl * (satcom ? 0.64 : 0.5), 0);
  } else if (st === 'hazmat') {
    rollups(4);
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    silver();
    R(x0, -hw * 0.1, bl, W * 0.1, lv === 0 ? '#b59c3c' : lv >= 3 ? '#bef264' : '#facc15');
    const dx = x0 + bl * 0.38,
      d = W * 0.28;
    g.fillStyle = lv === 0 ? '#c4aa45' : '#facc15';
    g.beginPath();
    g.moveTo(dx, -d);
    g.lineTo(dx + d, 0);
    g.lineTo(dx, d);
    g.lineTo(dx - d, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = '#111';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#111';
    g.font = '700 ' + Math.max(5, W * 0.22).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('!', dx, 0);
    if (cfg && cfg.decon_sys === 'heated_tent') {
      R(x0 + bl * 0.66, -hw * 0.52, bl * 0.24, W * 0.52, '#1e293b');
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 0.7;
      g.strokeRect(x0 + bl * 0.66, -hw * 0.52, bl * 0.24, W * 0.52);
      R(x0 + bl * 0.72, -hw * 0.12, bl * 0.12, W * 0.12, '#f97316');
    }
  } else if (st === 'amb' || st === 'bus') {
    const ambStripe =
      c === '99'
        ? lv === 0
          ? '#4b7a67'
          : lv >= 3
            ? '#10b981'
            : '#2f8f6a'
        : lv === 0
          ? '#a64b42'
          : lv >= 3
            ? '#dc2626'
            : '#d8362f';
    const stL = amb ? cabX - x0 : bl + cabL * 0.6,
      stL2 = amb ? cabX - x0 : bl + cabL * 0.3;
    // Lv.2 起的救護車：紅帶往內移，外側車緣貼紅黃相間的巴騰堡格紋（99 為綠色醫療塗裝，不貼）
    const batt = lv >= 2 && c !== '99',
      sy0 = batt ? 0.1 : 0.06;
    for (const k of [-1, 1]) {
      const band = (a, w, len, col) => R(x0, k < 0 ? -hw + W * a : hw - W * (a + w), len, W * w, col);
      band(sy0, batt ? 0.07 : 0.09, stL, ambStripe);
      if (lv >= 2) band(batt ? 0.175 : 0.16, 0.035, stL2, lv >= 3 ? '#bef264' : '#facc15');
      if (batt) tacBattenburg(g, x0, stL, k * hw, -k * W * 0.1);
    }
    if (st === 'bus') {
      // 95 大傷巴士：側窗列＋Lv.0~Lv.3 車頂空調／高頂整流外觀差異＋負壓隔離空調＋集中供氧匯流排
      g.fillStyle = lv === 0 ? 'rgba(51,65,85,.45)' : lv >= 3 ? 'rgba(15,23,42,.72)' : 'rgba(30,41,59,.55)';
      for (let x = x0 + 3; x < cabX - 4; x += W * 0.45) {
        g.fillRect(x, -hw + W * 0.18, W * 0.3, W * 0.08);
        g.fillRect(x, hw - W * 0.26, W * 0.3, W * 0.08);
      }
      const negAc = !!(cfg && cfg.bus_ac === 'neg_iso');
      const o2Man = !!(cfg && cfg.bus_o2 === 'manifold');
      if (negAc) {
        g.fillStyle = '#0f766e';
        scRR(g, x0 + bl * 0.08, -hw * 0.46, bl * 0.34, W * 0.46, W * 0.1);
        g.fill();
        g.strokeStyle = '#38bdf8';
        g.lineWidth = 0.85;
        g.stroke();
        R(x0 + bl * 0.12, -hw * 0.14, bl * 0.22, W * 0.14, '#38bdf8');
        R(x0 + bl * 0.36, -hw * 0.32, bl * 0.03, W * 0.32, '#e2e8f0');
      } else if (lv === 0) {
        R(x0 + bl * 0.08, -hw * 0.44, bl * 0.16, W * 0.44, '#a8a89f');
        R(x0 + bl * 0.28, -hw * 0.44, bl * 0.16, W * 0.44, '#a8a89f');
        g.strokeStyle = 'rgba(0,0,0,.35)';
        g.lineWidth = 0.65;
        g.strokeRect(x0 + bl * 0.08, -hw * 0.44, bl * 0.16, W * 0.44);
        g.strokeRect(x0 + bl * 0.28, -hw * 0.44, bl * 0.16, W * 0.44);
      } else if (lv >= 3) {
        g.fillStyle = '#e2e8f0';
        scRR(g, x0 + bl * 0.06, -hw * 0.48, bl * 0.36, W * 0.48, W * 0.14);
        g.fill();
        g.strokeStyle = '#475569';
        g.lineWidth = 0.75;
        g.stroke();
        R(x0 + bl * 0.12, -hw * 0.28, bl * 0.24, W * 0.07, '#94a3b8');
        R(x0 + bl * 0.12, hw * 0.21, bl * 0.24, W * 0.07, '#94a3b8');
      } else {
        g.fillStyle = lv >= 2 ? '#cbd5e1' : '#d4d8dc';
        scRR(g, x0 + bl * 0.08, -hw * 0.44, bl * 0.3, W * 0.44, W * 0.08);
        g.fill();
        g.strokeStyle = 'rgba(51,65,85,.4)';
        g.lineWidth = 0.6;
        g.stroke();
      }
      if (o2Man) {
        // 車載集中供氧匯流排（醫療綠管線與高壓槽組）
        R(x0 + bl * 0.46, -hw * 0.5, bl * 0.12, W * 0.5, '#065f46');
        g.strokeStyle = '#34d399';
        g.lineWidth = 0.75;
        g.strokeRect(x0 + bl * 0.46, -hw * 0.5, bl * 0.12, W * 0.5);
        R(x0 + bl * 0.48, -hw * 0.38, bl * 0.08, W * 0.08, '#a7f3d0');
        R(x0 + bl * 0.48, hw * 0.3, bl * 0.08, W * 0.08, '#a7f3d0');
      }
    } else if (c === '99') {
      // 99 特搜醫療車頂醫療帳篷模組（天幕 / 帳篷 / 速充式負壓帳）
      const mt = (cfg && cfg.medtent) || 'tent';
      if (mt === 'neg_tent') {
        g.fillStyle = '#0f766e';
        scRR(g, x0 + bl * 0.08, -hw * 0.46, bl * 0.36, W * 0.46, W * 0.1);
        g.fill();
        g.strokeStyle = '#38bdf8';
        g.lineWidth = 0.8;
        g.stroke();
        R(x0 + bl * 0.14, -hw * 0.14, bl * 0.12, W * 0.14, '#38bdf8');
      } else if (mt === 'tent') {
        R(x0 + bl * 0.1, -hw * 0.44, bl * 0.3, W * 0.44, '#15803d');
        g.strokeStyle = 'rgba(255,255,255,.45)';
        g.lineWidth = 0.65;
        g.strokeRect(x0 + bl * 0.1, -hw * 0.44, bl * 0.3, W * 0.44);
      } else {
        R(x0 + bl * 0.12, -hw * 0.38, bl * 0.22, W * 0.38, '#cbd5e1');
        g.strokeStyle = '#64748b';
        g.lineWidth = 0.6;
        g.strokeRect(x0 + bl * 0.12, -hw * 0.38, bl * 0.22, W * 0.38);
      }
    } else if (lv === 0) {
      R(x0 + bl * 0.12, -hw * 0.48, bl * 0.28, W * 0.48, '#b8b8b0');
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.lineWidth = 0.7;
      g.strokeRect(x0 + bl * 0.12, -hw * 0.48, bl * 0.28, W * 0.48);
    } else if (lv >= 3) {
      g.fillStyle = '#cbd5e1';
      scRR(g, x0 + bl * 0.08, -hw * 0.42, bl * 0.3, W * 0.42, W * 0.12);
      g.fill();
      g.strokeStyle = '#64748b';
      g.lineWidth = 0.65;
      g.stroke();
    } else R(x0 + bl * 0.1, -hw * 0.45, bl * 0.25, W * 0.45, '#d4d8dc');
    const sx = x0 + bl * (st === 'bus' ? 0.72 : 0.64),
      s = W * 0.2;
    g.fillStyle = c === '99' ? '#0f766e' : lv === 0 ? '#4b6b99' : '#2563eb';
    for (let k = 0; k < 3; k++) {
      g.save();
      g.translate(sx, 0);
      g.rotate((k * Math.PI) / 3);
      g.fillRect(-s, -s * 0.28, s * 2, s * 0.56);
      g.restore();
    }
    g.fillStyle = '#fff';
    g.fillRect(sx - s * 0.07, -s * 0.6, s * 0.14, s * 1.2);
    if (amb) tacAmbClosedDoors(g, L, W, lv, AG, tacAmbDoorType(u));
    else R(-hl, -hw * 0.6, 1.4, W * 0.6, 'rgba(0,0,0,.35)');
    if (cfg && (cfg.stretcher === 'elec_lift' || cfg.bus_lift === 'hyd_lift')) {
      const lw2 = st === 'bus' ? W * 0.15 : W * 0.12,
        lh2 = st === 'bus' ? W * 0.68 : W * 0.54;
      R(-hl - lw2 * 0.85, -lh2 / 2, lw2, lh2, '#94a3b8');
      g.strokeStyle = '#334155';
      g.lineWidth = 0.65;
      g.strokeRect(-hl - lw2 * 0.85, -lh2 / 2, lw2, lh2);
      if (st === 'bus') R(-hl - lw2 * 0.7, -lh2 * 0.35, lw2 * 0.5, lh2 * 0.7, '#facc15');
    }
  } else if (st === 'arff') {
    reflect(-hw + W * 0.04);
    reflect(hw - W * 0.1);
    R(x0, -W * 0.06, bl, W * 0.12, red);
    if (cfg && cfg.arff_turret === 'hret') {
      // HRET 伸縮臂穿刺噴嘴（Snozzle）
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.arc(x0 + bl * 0.22, 0, W * 0.22, 0, TAU);
      g.fill();
      R(x0 + bl * 0.22, -W * 0.08, bl * 0.68, W * 0.16, '#334155');
      R(x0 + bl * 0.32, -W * 0.04, bl * 0.58, W * 0.08, '#e2e8f0');
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.moveTo(hl - cabL * 0.15, -W * 0.07);
      g.lineTo(hl + W * 0.18, 0);
      g.lineTo(hl - cabL * 0.15, W * 0.07);
      g.closePath();
      g.fill();
    } else {
      g.fillStyle = '#3a3d44';
      g.beginPath();
      g.arc(x0 + bl * 0.75, 0, W * 0.18, 0, TAU);
      g.fill();
      R(x0 + bl * 0.75, -W * 0.05, W * 0.7, W * 0.1, '#e5e7eb');
    }
  } else if (st === 'util') {
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    R(x0 + bl * 0.08, -hw * 0.68, bl * 0.74, W * 0.68, lv >= 3 ? 'rgba(15,23,42,.28)' : 'rgba(0,0,0,.16)');
    g.strokeStyle = lv >= 3 ? 'rgba(226,232,240,.75)' : 'rgba(203,213,225,.55)';
    g.lineWidth = 0.8;
    g.strokeRect(x0 + bl * 0.16, -hw * 0.54, bl * 0.54, W * 0.54);
    R(x0, -hw * 0.66, bl * 0.09, W * 0.66, '#1b2733');
    g.fillStyle = '#f8fafc';
    g.font = '700 ' + Math.max(5.5, W * 0.26).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('警備', x0 + bl * 0.43, 0);
  } else if (st === 'util4') {
    reflect(-hw + W * 0.04);
    reflect(hw - W * 0.1);
    const bedL = bl * 0.64;
    R(x0, -hw * 0.76, bedL, W * 0.76, '#22262c');
    g.strokeStyle = 'rgba(255,255,255,.15)';
    g.lineWidth = 0.7;
    g.strokeRect(x0, -hw * 0.76, bedL, W * 0.76);
    R(x0 + bedL - W * 0.12, -hw * 0.76, W * 0.1, W * 0.76, '#525864');
    box(x0 + bedL * 0.12, -hw * 0.62, bedL * 0.36, W * 0.56);
    R(x0 + bedL * 0.55, -hw * 0.55, bedL * 0.28, W * 0.22, '#e9a13b');
    R(x0 + bedL * 0.55, hw * 0.18, bedL * 0.28, W * 0.22, '#5dcaa5');
    drawWinch(!!(cfg && cfg.winch === 'elec'));
  }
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
