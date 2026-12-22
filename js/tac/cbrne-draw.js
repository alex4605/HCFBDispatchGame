// CBRNE 繪製：管制區、除污站位置與除污站俯視圖
'use strict';

// ===== 繪製：管制區（劃設後）與除污站位置 =====
function tacZoneDraw(g, G, B, vf) {
  if (!tacCbOn(B) || !B.zone || vf >= B.F) return;
  const hot = new Set();
  for (const n of B.L.N) {
    const x = tacCel(B, vf, n.c);
    if (tacHot(x)) hot.add(n.c);
  }
  for (const n of B.L.N) {
    if (hot.has(n.c)) continue;
    if (!tacNb(B, vf, n.c).some((o) => hot.has(o))) continue;
    const r = G.r(n.c);
    g.fillStyle = 'rgba(233,200,90,.1)';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(233,200,90,.5)';
    g.setLineDash([4, 4]);
    g.lineWidth = 1.5;
    g.strokeRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
    g.setLineDash([]);
    g.fillStyle = 'rgba(233,200,90,.9)';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText('暖區', r[0] + r[2] / 2, r[1] + r[3] - 3);
  }
  // 熱區外框（警戒帶）
  g.save();
  g.strokeStyle = 'rgba(226,86,79,.85)';
  g.lineWidth = 2.5;
  g.setLineDash([8, 5]);
  for (const c of hot) {
    const r = G.r(c);
    for (const o of tacNb(B, vf, c)) {
      if (hot.has(o)) continue;
      const m = tacDoorMid(G, c, o),
        cc = G.ctr(c),
        dx = m[0] - cc[0],
        dy = m[1] - cc[1];
      g.beginPath();
      if (Math.abs(dx) > Math.abs(dy)) {
        const x0 = dx > 0 ? r[0] + r[2] : r[0];
        g.moveTo(x0, r[1]);
        g.lineTo(x0, r[1] + r[3]);
      } else {
        const y0 = dy > 0 ? r[1] + r[3] : r[1];
        g.moveTo(r[0], y0);
        g.lineTo(r[0] + r[2], y0);
      }
      g.stroke();
    }
  }
  g.restore();
}
// ===== 除污站共用幾何與 2D 俯視圖示（不依賴管制區是否已劃設，各樓層視角皆可見） =====
function tacDeconGeom(G, B) {
  const D = tacDcn(B),
    s = D.side,
    dv = TAC_SDV[s],
    hz = s === 'n' || s === 's';
  const mid = {
    n: [G.bx + G.bw / 2, G.by],
    s: [G.bx + G.bw / 2, G.by + G.bh],
    w: [G.bx, G.by + G.bh / 2],
    e: [G.bx + G.bw, G.by + G.bh / 2],
  }[s];
  const pad = 38,
    w = hz ? 92 : 34,
    h = hz ? 34 : 92;
  const rawX = mid[0] + dv[0] * pad + (hz ? G.bw * 0.26 : 0),
    rawY = mid[1] + dv[1] * pad + (hz ? 0 : G.bh * 0.26);
  const x = Math.max(w / 2 + 14, Math.min((typeof tW === 'number' ? tW : 900) - w / 2 - 14, rawX));
  const y = Math.max(h / 2 + 18, Math.min((typeof tH === 'number' ? tH : 600) - h / 2 - 22, rawY));
  // 熱端入口（面向建物側／偏向大門）與排隊方向、潔淨端與操作員位置
  const entX = hz ? x - w / 2 - 6 : x,
    entY = hz ? y : y - h / 2 - 6;
  const qDirX = hz ? -1 : 0,
    qDirY = hz ? 0 : -1;
  const opX = hz ? x + w / 2 + 14 : x + dv[0] * 24,
    opY = hz ? y + dv[1] * 22 : y + h / 2 + 14;
  return { x, y, s, hz, dv, w, h, inX: x, inY: y, entX, entY, qDirX, qDirY, opX, opY };
}
function tacDeconDraw(g, G, B, vf, T) {
  if (!B.st.decon || vf >= B.F) return;
  const D = tacDcn(B),
    dg = tacDeconGeom(G, B),
    dn = tacDownSide(B, dg.s),
    dry = D.mode === 'dry';
  const cap = tacDeconCap(B);
  const actIds = tacDeconAct(B);
  const actQs = actIds.map((id) => B.sq.find((q) => q.u === id && q.task === 'decon')).filter(Boolean);
  const actQ = actQs[0] || null;
  const waitN = B.sq.filter((q) => q.task === 'decon' && !actIds.includes(q.u)).length;
  const patN = B.pts.filter((p) => p.cont > 0).length;
  const prog = actQs.length
    ? actQs.reduce((a, q) => a + (q.dcNeed > 0 ? Math.min(1, q.wk / q.dcNeed) : 0), 0) / actQs.length
    : 0;
  const rx = dg.x - dg.w / 2,
    ry = dg.y - dg.h / 2;
  g.save();
  // 大量除污：外側雙排噴霧沖淋通道
  if (B.st.mdecon) {
    g.fillStyle = 'rgba(56,189,248,.14)';
    g.strokeStyle = 'rgba(56,189,248,.55)';
    g.lineWidth = 1.2;
    g.setLineDash([4, 3]);
    scRR(g, rx - 7, ry - 7, dg.w + 14, dg.h + 14, 6);
    g.fill();
    g.stroke();
    g.setLineDash([]);
    for (let k = 0; k < 8; k++) {
      const ph = (T * 2.2 + k / 8) % 1;
      g.fillStyle = 'rgba(125,211,252,' + (0.55 * (1 - ph)).toFixed(2) + ')';
      const mx = dg.hz ? rx + dg.w * ((k + 0.5) / 8) : dg.x + (k % 2 ? 1 : -1) * (dg.w / 2 + 3 - ph * 10);
      const my = dg.hz ? dg.y + (k % 2 ? 1 : -1) * (dg.h / 2 + 3 - ph * 10) : ry + dg.h * ((k + 0.5) / 8);
      g.beginPath();
      g.arc(mx, my, 1.8 + ph * 2.5, 0, TAU);
      g.fill();
    }
  }
  // 防水承接墊與外框
  g.fillStyle = dn ? 'rgba(127,29,29,.78)' : 'rgba(15,28,44,.86)';
  scRR(g, rx - 2, ry - 2, dg.w + 4, dg.h + 4, 5);
  g.fill();
  // 三段式除污走廊：1. 熱區入口脫除池（黃黑） 2. 核心沖淋／乾刷艙（青／琥珀） 3. 潔淨出口區（綠）
  const seg = (i, col, aCol) => {
    const sx = dg.hz ? rx + dg.w * (i / 3) : rx,
      sy = dg.hz ? ry : ry + dg.h * (i / 3);
    const sw = dg.hz ? dg.w / 3 : dg.w,
      sh = dg.hz ? dg.h : dg.h / 3;
    g.fillStyle = col;
    g.fillRect(sx + 1, sy + 1, sw - 2, sh - 2);
    g.strokeStyle = aCol;
    g.lineWidth = 1.1;
    g.strokeRect(sx + 1.5, sy + 1.5, sw - 3, sh - 3);
    return [sx, sy, sw, sh];
  };
  const s0 = seg(0, 'rgba(217,119,6,.28)', 'rgba(251,191,36,.65)');
  const s1 = seg(
    1,
    dry ? 'rgba(245,158,11,.26)' : 'rgba(14,165,233,.32)',
    dry ? 'rgba(251,191,36,.8)' : 'rgba(56,189,248,.9)',
  );
  const s2 = seg(2, 'rgba(16,185,129,.24)', 'rgba(52,211,153,.7)');
  // 充氣拱門肋條（表現立體除污帳篷）
  g.strokeStyle = 'rgba(236,234,227,.35)';
  g.lineWidth = 1.4;
  for (let i = 1; i <= 2; i++) {
    g.beginPath();
    if (dg.hz) {
      const ax = rx + dg.w * (i / 3);
      g.moveTo(ax, ry + 1);
      g.lineTo(ax, ry + dg.h - 1);
    } else {
      const ay = ry + dg.h * (i / 3);
      g.moveTo(rx + 1, ay);
      g.lineTo(rx + dg.w - 1, ay);
    }
    g.stroke();
  }
  // 入口黃黑警示斜紋標記（熱→冷方向）
  g.fillStyle = 'rgba(250,204,21,.85)';
  if (dg.hz) {
    g.fillRect(rx - 3, ry + 4, 3, dg.h - 8);
    g.fillStyle = '#34d399';
    g.fillRect(rx + dg.w, ry + 4, 3, dg.h - 8);
  } else {
    g.fillRect(rx + 4, ry - 3, dg.w - 8, 3);
    g.fillStyle = '#34d399';
    g.fillRect(rx + 4, ry + dg.h, dg.w - 8, 3);
  }
  // 動線箭頭（熱→冷）
  g.fillStyle = 'rgba(255,255,255,.38)';
  g.font = '700 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(dg.hz ? '▸' : '▾', s0[0] + s0[2] / 2, s0[1] + s0[3] / 2);
  g.fillText(dg.hz ? '▸' : '▾', s2[0] + s2[2] / 2, s2[1] + s2[3] / 2);
  // 核心艙圖示：濕除污（四噴頭＋水霧）／乾除污（刷除吸附標記）
  const cx = s1[0] + s1[2] / 2,
    cy = s1[1] + s1[3] / 2;
  if (dry) {
    g.strokeStyle = 'rgba(253,224,71,.75)';
    g.lineWidth = 1.4;
    for (let k = -1; k <= 1; k++) {
      const off = actQ ? Math.sin(T * 9 + k) * 3 : 0;
      g.beginPath();
      g.moveTo(cx - 6 + off, cy + k * 5);
      g.lineTo(cx + 6 + off, cy + k * 5);
      g.stroke();
    }
  } else {
    // 四角淋浴噴頭
    g.fillStyle = '#7dd3fc';
    for (const [ox, oy] of [
      [-7, -7],
      [7, -7],
      [-7, 7],
      [7, 7],
    ]) {
      g.beginPath();
      g.arc(cx + ox, cy + oy, 1.7, 0, TAU);
      g.fill();
    }
    // 作業中水霧脈動動畫
    if (actQ || patN > 0) {
      for (let k = 0; k < 6; k++) {
        const ph = (T * 2.8 + k / 6) % 1;
        g.fillStyle = 'rgba(186,230,253,' + (0.8 * (1 - ph)).toFixed(2) + ')';
        const ang = (k * TAU) / 6 + T * 2;
        g.beginPath();
        g.arc(cx + Math.cos(ang) * ph * 10, cy + Math.sin(ang) * ph * 10, 1.5 + ph * 2, 0, TAU);
        g.fill();
      }
    }
  }
  // 外框（下風處紅框閃爍警示）
  const pul = dn ? 0.55 + 0.45 * Math.sin(T * 7) : 1;
  g.strokeStyle = dn ? 'rgba(239,68,68,' + pul.toFixed(2) + ')' : actQ ? '#38bdf8' : dry ? '#f59e0b' : '#7db3e8';
  g.lineWidth = dn || actQ ? 2.2 : 1.5;
  scRR(g, rx - 2, ry - 2, dg.w + 4, dg.h + 4, 5);
  g.stroke();
  // 除污進度條（作業中時畫在帳篷頂緣）
  if (actQ) {
    const pw = dg.w - 6,
      px = rx + 3,
      py = ry - 7;
    g.fillStyle = 'rgba(0,0,0,.75)';
    g.fillRect(px, py, pw, 4.5);
    g.fillStyle = dry ? '#fbbf24' : '#38bdf8';
    g.fillRect(px, py, pw * prog, 4.5);
  }
  // 受污染待除污傷患標記（若有）
  if (patN > 0) {
    for (let i = 0; i < Math.min(4, patN); i++) {
      g.fillStyle = '#fb923c';
      g.beginPath();
      g.arc(rx + dg.w - 6 - i * 7, ry + dg.h + 7, 3, 0, TAU);
      g.fill();
    }
  }
  // 清晰標籤（附模式、下風警示、作業狀態）
  const lb =
    (dry ? '乾' : '濕') +
    '除污站' +
    (B.st.mdecon ? '＋大量' : '') +
    (dn
      ? ' ⚠下風！'
      : actQs.length
        ? (cap > 1 ? ' ' + actQs.length + '/' + cap + '組' : '') + ' ' + Math.round(prog * 100) + '%'
        : waitN
          ? ' 待排' + waitN
          : '');
  g.font = '600 10px ' + FONT;
  const tw = g.measureText(lb).width + 10;
  const ly = dg.s === 'n' ? ry - 15 : ry + dg.h + 14;
  g.fillStyle = dn ? 'rgba(127,29,29,.92)' : 'rgba(12,20,30,.88)';
  scRR(g, dg.x - tw / 2, ly - 7, tw, 14, 3);
  g.fill();
  g.fillStyle = dn ? '#fca5a5' : actQ ? '#7dd3fc' : dry ? '#fde68a' : '#e0f2fe';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(lb, dg.x, ly + 0.5);
  g.restore();
}
