// 救護車、大傷巴士與特搜醫療車的車頂
'use strict';
/** 救護車、大傷巴士與特搜醫療車（91、95、99） @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckAmb(k, g, u, T, L, W) {
  const { AG, R, amb, bl, c, cabL, cabX, cfg, hl, hw, lv, st, x0 } = k;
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
  // 車頂通風口：沒有、一個圓的、兩個方的
  if (st !== 'bus' && k.look.kit === 1) {
    g.fillStyle = '#94a3b8';
    g.beginPath();
    g.arc(x0 + bl * 0.88, 0, W * 0.09, 0, TAU);
    g.fill();
    g.strokeStyle = '#475569';
    g.lineWidth = 0.7;
    g.stroke();
  } else if (st !== 'bus' && k.look.kit === 2)
    for (const y of [-0.24, 0.12]) R(x0 + bl * 0.84, W * y, W * 0.12, W * 0.12, '#94a3b8');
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
}
