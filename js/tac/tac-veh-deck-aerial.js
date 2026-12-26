// 雲梯車的車頂：轉台、梯身、腳架與梯高標示
'use strict';
/** 雲梯車與屈折雲梯車（21、31） @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckAerial(k, g, u, T, L, W) {
  const { R, bl, cabL, cfg, hl, hw, lv, look, st, x0, reflect, silver } = k;
  reflect(-hw + W * 0.03);
  reflect(hw - W * 0.09);
  silver();
  const tx = x0 + bl * 0.18;
  // 梯床兩側的工具箱：沒有、單側、兩側
  for (const y of [[], [-0.38], [-0.38, 0.25]][look.kit])
    tacLookBoxes(k, tx + W * 0.42, x0 + bl - W * 0.1, W * y, W * 0.13, 3 + look.door);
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
    tacDeckText(g, ladH + 'm', tx, 0, Math.max(4.6, W * 0.16), g.fillStyle);
  }
}
