// 沒有排進 tac-room-fit-*.js 的空間：停車場、機車行、船上機艙、泳池、電梯與卸貨場；其他房間的家具在 tac-room-plan.js
'use strict';

/** 燒毀的殘骸 @param {any} g @param {number[]} r @param {string} kind @param {number} seed @param {number} ch */
function tacFurnWreck(g, r, kind, seed, ch) {
  let sd = seed * 7919 + 31337;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const [x, y, w, h] = r,
    u = Math.min(w, h),
    p = u * 0.1,
    a = Math.min(1, 0.65 + ch * 0.35);
  const cChar = 'rgba(20,17,15,' + a.toFixed(2) + ')',
    cRib = 'rgba(66,60,54,' + (0.55 + ch * 0.3).toFixed(2) + ')',
    cAsh = 'rgba(145,140,132,' + (0.22 + ch * 0.2).toFixed(2) + ')';
  const heap = (cx, cy, rx, ry) => {
    g.fillStyle = cChar;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, rnd() * 3, 0, TAU);
    g.fill();
    g.fillStyle = cAsh;
    g.beginPath();
    g.ellipse(cx + rx * 0.15, cy - ry * 0.1, rx * 0.45, ry * 0.4, rnd() * 2, 0, TAU);
    g.fill();
  };
  g.save();
  if (kind === 'park') {
    const VS = TAC.vs || 8,
      n2 = Math.max(2, Math.floor(w / (2.6 * VS)));
    for (let i = 0; i < n2; i++)
      if (rnd() < 0.75) {
        const px = x + p + (i * (w - 2 * p)) / n2,
          cw = (w - 2 * p) / n2,
          cwid = Math.min(cw * 0.8, 1.8 * VS),
          clen = Math.min(h * 0.45, 4.5 * VS);
        tacCivStill(g, px + cw / 2, y + p + 2 + clen / 2, Math.PI / 2, clen, cwid, {
          k: tacCivStillK(seed * 13 + i),
          col: '#1c1a18',
          burn: true,
        });
        heap(px + cw / 2, y + p + 2 + clen / 2, cwid * 0.55, clen * 0.28);
      }
  } else {
    // 機房／廠區機台／其他焦黑骨架與炭化殘骸
    g.fillStyle = cChar;
    g.fillRect(x + w * 0.14, y + h * 0.22, w * 0.44, h * 0.38);
    g.strokeStyle = cRib;
    g.lineWidth = 1.2;
    g.strokeRect(x + w * 0.14, y + h * 0.22, w * 0.44, h * 0.38);
    for (let k = 0; k < 4; k++)
      heap(
        x + p + rnd() * (w - 2 * p),
        y + p + rnd() * (h - 2 * p),
        u * (0.08 + rnd() * 0.08),
        u * (0.06 + rnd() * 0.06),
      );
  }
  g.restore();
}
/** 廠房的露天卸貨場：水泥地、停車格線、一台貨車和幾個棧板 @param {CanvasRenderingContext2D} g @param {number[]} r @param {boolean | number} dark */
function tacYardDraw(g, r, dark) {
  const [x, y, w, h] = r,
    VS = TAC.vs || 8,
    len = Math.min(h * 0.6, 6.5 * VS),
    wid = Math.min(w * 0.28, 2.3 * VS);
  g.fillStyle = dark ? '#2a2b2e' : '#4a4b4e';
  g.fillRect(x, y, w, h);
  const M = fnScale(Math.min(w, h), TAC.vs * 4.5);
  fnFloorPat(g, r, FN_FLOOR.conc, M, Math.round(w));
  g.strokeStyle = 'rgba(233,215,150,.35)';
  g.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    const px = x + w * (0.1 + k * 0.267);
    g.beginPath();
    g.moveTo(px, y + h * 0.06);
    g.lineTo(px, y + h * 0.06 + len * 1.1);
    g.stroke();
  }
  tacCivStill(g, x + w * 0.233, y + h * 0.08 + len / 2, Math.PI / 2, len, wid, {
    k: 'truck',
    col: '#4b6a8a',
    burn: !!dark,
  });
  g.strokeStyle = 'rgba(176,140,92,.8)';
  for (let k = 0; k < 3; k++) {
    const s = Math.min(w, h) * 0.11,
      px = x + w * (0.52 + k * 0.14),
      py = y + h * 0.14;
    g.strokeRect(px, py, s, s);
    g.beginPath();
    g.moveTo(px, py + s / 2);
    g.lineTo(px + s, py + s / 2);
    g.stroke();
  }
  g.fillStyle = 'rgba(236,234,227,.55)';
  g.font = '10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('卸貨場（露天）', x + w / 2, y + h * 0.85);
}
/** @param {any} g @param {number[]} r @param {string} kind @param {number} seed @param {boolean} dark @param {number} ch */
function tacFurn(g, r, kind, seed, dark, ch) {
  if (ch >= 0.62 && !/^(yard|lift|pool)$/.test(kind)) {
    tacFurnWreck(g, r, kind, seed, ch);
    return;
  }
  let sd = seed * 9301 + 49297;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const [x, y, w, h] = r,
    u = Math.min(w, h),
    p = u * 0.1,
    sc = ch >= 0.25;
  const fc = dark ? '#1a1714' : sc ? '#2b241d' : '#4a443c',
    lc = dark ? '#26221e' : sc ? '#3d332a' : '#5e574d';
  const box = (a, b, c, d, col) => {
    g.fillStyle = col || fc;
    g.fillRect(a, b, c, d);
    g.strokeStyle = lc;
    g.lineWidth = 1;
    g.strokeRect(a, b, c, d);
  };
  if (kind === 'motoshop') {
    // 機車行：兩排待修機車、靠牆工具櫃與輪胎
    box(x + p, y + p, w - 2 * p, u * 0.12);
    const ml = Math.min(u * 0.36, MOTO_M.L * (TAC.vs || 8) * 1.1),
      mw = ml * 0.45,
      nx = Math.max(2, Math.floor((w - 2 * p) / (mw * 1.9)));
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < nx; i++) {
        const cx = x + p + ((i + 0.5) * (w - 2 * p)) / nx,
          cy = y + h * (j ? 0.74 : 0.4);
        motoAt(g, cx, cy, j ? Math.PI / 2 : -Math.PI / 2, ml, { id: seed + i * 7 + j * 3, burn: !!dark || sc });
      }
  } else if (kind === 'park') {
    // 停車格與車輛
    const VS = TAC.vs || 8,
      n2 = Math.max(2, Math.floor(w / (2.6 * VS)));
    g.strokeStyle = dark || sc ? lc : 'rgba(233,200,90,.35)';
    g.lineWidth = 1;
    for (let i = 0; i <= n2; i++) {
      const px = x + p + (i * (w - 2 * p)) / n2;
      g.beginPath();
      g.moveTo(px, y + p);
      g.lineTo(px, y + p + Math.min(h * 0.48, 5 * VS));
      g.stroke();
    }
    for (let i = 0; i < n2; i++)
      if (rnd() < 0.75) {
        const px = x + p + (i * (w - 2 * p)) / n2,
          cw = (w - 2 * p) / n2,
          cwid = Math.min(cw * 0.8, 1.8 * VS),
          clen = Math.min(h * 0.45, 4.5 * VS);
        tacCivStill(g, px + cw / 2, y + p + 2 + clen / 2, Math.PI / 2, clen, cwid, {
          k: tacCivStillK(seed * 13 + i),
          col: tacCivCol(rnd()),
          burn: !!dark || sc,
        });
      }
  } else if (kind === 'yard') {
    tacYardDraw(g, r, dark);
  } else if (kind === 'engine') {
    tacFurn(g, r, 'machine', seed, dark, ch);
    g.fillStyle = dark || sc ? fc : '#5a4a3a';
    g.fillRect(x + w * 0.62, y + h * 0.2, w * 0.25, h * 0.6);
  } else if (kind === 'lift') {
    box(x + p, y + p, w - 2 * p, h - 2 * p, dark ? fc : '#5a6068');
    g.fillStyle = 'rgba(236,234,227,.7)';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('▲▼', x + w / 2, y + h / 2);
  } else if (kind === 'pool') {
    g.fillStyle = dark ? fc : '#2f6a8a';
    g.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
    g.strokeStyle = dark ? lc : '#9ad0e8';
    g.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      g.beginPath();
      g.moveTo(x + p + ((w - 2 * p) * i) / 5, y + p);
      g.lineTo(x + p + ((w - 2 * p) * i) / 5, y + h - p);
      g.stroke();
    }
  } else if (kind === 'machine') {
    box(x + w * 0.12, y + h * 0.2, w * 0.45, h * 0.4, dark || sc ? fc : '#4f555c');
    g.strokeStyle = lc;
    g.lineWidth = 2;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.arc(x + w * 0.25 + k * w * 0.2, y + h * 0.4, u * 0.07, 0, TAU);
      g.stroke();
    }
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + w * 0.1, y + h * 0.78);
    g.lineTo(x + w * 0.9, y + h * 0.78);
    g.moveTo(x + w * 0.1, y + h * 0.84);
    g.lineTo(x + w * 0.9, y + h * 0.84);
    g.stroke();
  }
}
