// 救助器材車、特搜車、排煙車、化災車與機場消防車的車頂
'use strict';
/** 救助器材車與特搜車（71、搜） @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckRescue(k, g, u, T, L, W) {
  const { R, bl, c, cfg, hw, lv, x0, reflect, rollups, silver, box, drawWinch } = k;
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
      tacDeckText(g, 'H', x0 + bl * 0.22, hw * 0.41, Math.max(4.5, W * 0.16), g.fillStyle);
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
    // 器材箱：三個並排、兩個長箱，或兩箱加一支梯
    const bx = x0 + W * 0.35,
      // Lv.2 起的駕駛室較長，器材箱往後收
      bw = bl - W * (lv >= 2 ? 0.75 : 0.4);
    if (k.look.kit === 1) for (const p of [0, 0.47]) box(bx + bw * p, -hw * 0.62, bw * 0.43, W * 0.34);
    else if (k.look.kit === 2) {
      k.ladder(bx, bx + bw * 0.88, -hw * 0.52, W * 0.2);
      for (const p of [0, 0.31]) box(bx + bw * p, -hw * 0.2, bw * 0.27, W * 0.16);
    } else for (let i = 0; i < 3; i++) box(bx + i * bw * 0.31, -hw * 0.62, bw * 0.27, W * 0.34);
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
}
/** 排煙車（75） @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckFan(k, g, u, T, L, W) {
  const { bl, cfg, hw, look, x0, reflect, rollups, silver } = k;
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
    // 標準車載排煙機：單圓風扇；前方空位放工具箱或摺疊風管
    if (look.kit === 1) tacLookBoxes(k, x0 + bl * 0.55, x0 + bl * 0.79, -W * 0.32, W * 0.26, 1);
    else if (look.kit === 2)
      for (const y of [-0.32, 0.06]) tacLookBoxes(k, x0 + bl * 0.55, x0 + bl * 0.79, W * y, W * 0.24, 2);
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
}
/** 化災車（51） @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckHazmat(k, g, u, T, L, W) {
  const { R, bl, cfg, hw, look, lv, x0, reflect, rollups, silver } = k;
  rollups(4);
  reflect(-hw + W * 0.03);
  reflect(hw - W * 0.09);
  silver();
  R(x0, -hw * 0.1, bl, W * 0.1, lv === 0 ? '#b59c3c' : lv >= 3 ? '#bef264' : '#facc15');
  // 側邊一排工具箱，或前方兩個器材蓋（裝了加熱除污帳就不放）
  if (look.kit === 1) tacLookBoxes(k, x0 + bl * 0.05, x0 + bl * 0.95, -W * 0.385, W * 0.1, 5);
  else if (look.kit === 2 && !(cfg && cfg.decon_sys === 'heated_tent'))
    for (const y of [-0.34, 0.1]) tacLookBoxes(k, x0 + bl * 0.54, x0 + bl * 0.82, W * y, W * 0.24, 1);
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
  tacDeckText(g, '!', dx, 0, Math.max(5, W * 0.22), g.fillStyle);
  if (cfg && cfg.decon_sys === 'heated_tent') {
    R(x0 + bl * 0.66, -hw * 0.52, bl * 0.24, W * 0.52, '#1e293b');
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 0.7;
    g.strokeRect(x0 + bl * 0.66, -hw * 0.52, bl * 0.24, W * 0.52);
    R(x0 + bl * 0.72, -hw * 0.12, bl * 0.12, W * 0.12, '#f97316');
  }
}
/** 機場消防車（機） @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckArff(k, g, u, T, L, W) {
  const { R, bl, cabL, cfg, hl, hw, red, x0, reflect } = k;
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
}
