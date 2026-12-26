// 房間家具與燒毀殘骸的俯視圖
'use strict';

// 焦炭家具殘骸（char >= 0.62 時繪製：焦黑扭曲骨架、碎裂炭塊、灰燼）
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
  if (kind === 'bed' || kind === 'guestrm' || kind === 'ward' || kind === 'care' || kind === 'bunk') {
    const n2 = kind === 'bed' || kind === 'guestrm' ? 1 : Math.max(2, Math.min(3, Math.floor(w / (u * 0.36))));
    for (let i = 0; i < n2; i++) {
      const bw = n2 === 1 ? u * 0.36 : ((w - 2 * p) / n2) * 0.62,
        bh = n2 === 1 ? u * 0.5 : h * 0.34;
      const bx = n2 === 1 ? (rnd() < 0.5 ? x + p : x + w - p - bw) : x + p + (i * (w - 2 * p)) / n2,
        by = y + p;
      heap(bx + bw * 0.5, by + bh * 0.55, bw * 0.48, bh * 0.42);
      g.strokeStyle = cRib;
      g.lineWidth = 1.1;
      g.strokeRect(bx, by, bw, bh);
      // 外露焦黑床架彈簧與橫條
      g.beginPath();
      for (let k = 1; k < 4; k++) {
        const yy = by + (bh * k) / 4;
        g.moveTo(bx + 1, yy);
        g.lineTo(bx + bw - 1, yy + (rnd() - 0.5) * 2.5);
      }
      g.moveTo(bx + bw * 0.3, by + 2);
      g.lineTo(bx + bw * 0.7, by + bh - 2);
      g.stroke();
    }
  } else if (kind === 'living') {
    // 塌陷焦黑沙發骨架＋焦碎茶几
    heap(x + p + w * 0.26, y + h - p - u * 0.12, w * 0.26, u * 0.12);
    g.strokeStyle = cRib;
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(x + p, y + h - p - u * 0.2);
    g.lineTo(x + p + w * 0.48, y + h - p - u * 0.16);
    g.moveTo(x + p + u * 0.06, y + h - p - u * 0.52);
    g.lineTo(x + p + u * 0.16, y + h - p - u * 0.18);
    g.stroke();
    heap(x + w * 0.42, y + h * 0.52, w * 0.14, h * 0.09);
    for (let k = 0; k < 5; k++) {
      g.fillStyle = cChar;
      g.fillRect(x + p + rnd() * (w - 2 * p), y + p + rnd() * (h - 2 * p), 3 + rnd() * 5, 1.8);
    }
  } else if (kind === 'kitchen') {
    g.fillStyle = cChar;
    g.fillRect(x + p, y + p, w - 2 * p, u * 0.14);
    g.fillRect(x + p, y + p, u * 0.14, h * 0.55);
    g.strokeStyle = cRib;
    g.lineWidth = 1;
    g.strokeRect(x + p, y + p, w - 2 * p, u * 0.14);
    for (let k = 0; k < 2; k++) {
      g.strokeStyle = 'rgba(95,88,80,.55)';
      g.beginPath();
      g.arc(x + p + w * (0.25 + k * 0.22), y + p + u * 0.07, u * 0.05, 0, TAU);
      g.stroke();
    }
    heap(x + w * 0.58, y + h * 0.62, u * 0.16, u * 0.14);
  } else if (kind === 'office' || kind === 'clinic' || kind === 'act' || kind === 'nurse') {
    const nx = Math.max(1, Math.floor(w / (u * 0.48))),
      ny = Math.max(1, Math.floor(h / (u * 0.48)));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const dx = x + p + (i * (w - 2 * p)) / nx,
          dy = y + p + (j * (h - 2 * p)) / ny,
          dw = ((w - 2 * p) / nx) * 0.58,
          dh = ((h - 2 * p) / ny) * 0.34;
        g.save();
        g.translate(dx + dw / 2, dy + dh / 2);
        g.rotate((rnd() - 0.5) * 0.28);
        g.fillStyle = cChar;
        g.fillRect(-dw / 2, -dh / 2, dw, dh);
        g.strokeStyle = cRib;
        g.lineWidth = 1;
        g.strokeRect(-dw / 2, -dh / 2, dw, dh);
        g.restore();
        if (rnd() < 0.7) heap(dx + dw * 0.4, dy + dh + u * 0.06, u * 0.06, u * 0.04);
      }
  } else if (
    kind === 'shelf' ||
    kind === 'rack' ||
    kind === 'ware' ||
    kind === 'store' ||
    kind === 'shop' ||
    kind === 'stall' ||
    kind === 'dock' ||
    kind === 'food'
  ) {
    const n2 = Math.max(2, Math.min(5, Math.floor(h / (u * 0.3))));
    for (let i = 0; i < n2; i++) {
      const sy = y + p + (i * (h - 2 * p)) / n2,
        tilt = (rnd() - 0.5) * 4;
      g.strokeStyle = cRib;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x + w * 0.12, sy);
      g.lineTo(x + w * 0.88, sy + tilt);
      g.stroke();
      heap(x + w * (0.28 + rnd() * 0.45), sy + tilt * 0.5, w * 0.18, u * 0.07);
    }
  } else if (kind === 'park') {
    const VS = TAC.vs || 8,
      n2 = Math.max(2, Math.floor(w / (2.6 * VS)));
    for (let i = 0; i < n2; i++)
      if (rnd() < 0.75) {
        const px = x + p + (i * (w - 2 * p)) / n2,
          cw = (w - 2 * p) / n2,
          cwid = Math.min(cw * 0.8, 1.8 * VS),
          clen = Math.min(h * 0.45, 4.5 * VS);
        tacCarDraw(g, px + cw / 2, y + p + 2 + clen / 2, clen, cwid, '#1c1a18', 1, true);
        heap(px + cw / 2, y + p + 2 + clen / 2, cwid * 0.55, clen * 0.28);
      }
  } else if (/^(shrine|mainhall|sidehall)$/.test(kind)) {
    heap(x + w * 0.5, y + p + u * 0.12, w * 0.32, u * 0.12);
    g.strokeStyle = cRib;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x + w * 0.18, y + p + u * 0.06);
    g.lineTo(x + w * 0.82, y + p + u * 0.2);
    g.stroke();
    heap(x + w * 0.48, y + h * 0.52, w * 0.2, u * 0.1);
  } else if (kind === 'bath' || kind === 'wc') {
    g.fillStyle = '#212326';
    g.fillRect(x + p, y + p, w * 0.55, h * 0.3);
    g.strokeStyle = cRib;
    g.lineWidth = 1;
    g.strokeRect(x + p, y + p, w * 0.55, h * 0.3);
    g.fillStyle = '#2a2c30';
    g.beginPath();
    g.ellipse(x + w - p - u * 0.1, y + h - p - u * 0.13, u * 0.08, u * 0.12, 0, 0, TAU);
    g.fill();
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
  g.strokeStyle = 'rgba(233,215,150,.35)';
  g.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    const px = x + w * (0.1 + k * 0.267);
    g.beginPath();
    g.moveTo(px, y + h * 0.06);
    g.lineTo(px, y + h * 0.06 + len * 1.1);
    g.stroke();
  }
  tacCarDraw(g, x + w * 0.233, y + h * 0.08 + len / 2, len, wid, '#5b6b78', 1, true);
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
function tacFurn(g, r, kind, seed, dark, ch) {
  if (ch >= 0.62 && kind !== 'court' && kind !== 'yard' && kind !== 'lift' && kind !== 'pool') {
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
  if (kind === 'wc' || kind === 'pantry' || kind === 'meet') {
    tacFurnWork(g, r, kind, !!dark || sc, fc, box);
  } else if (kind === 'bed') {
    const bw = u * 0.36,
      bh = u * 0.52,
      bx = rnd() < 0.5 ? x + p : x + w - p - bw;
    box(bx, y + p, bw, bh);
    g.fillStyle = dark || sc ? fc : '#7b7468';
    g.fillRect(bx + bw * 0.1, y + p + bh * 0.05, bw * 0.8, bh * 0.16);
    box(bx + (bx < x + w / 2 ? bw + p * 0.5 : -p * 1.8), y + p, p * 1.3, p * 1.3);
    if (w > u * 1.3) box(x + w - p - u * 0.5, y + h - p - u * 0.18, u * 0.5, u * 0.18);
  } else if (kind === 'living') {
    box(x + p, y + h - p - u * 0.2, w * 0.5, u * 0.2);
    box(x + p, y + h - p - u * 0.55, u * 0.2, u * 0.35);
    box(x + w * 0.3, y + h * 0.45, w * 0.22, h * 0.15);
    box(x + w - p - u * 0.08, y + h * 0.3, u * 0.08, h * 0.35);
  } else if (kind === 'kitchen') {
    box(x + p, y + p, w - 2 * p, u * 0.16);
    box(x + p, y + p, u * 0.16, h * 0.6);
    g.fillStyle = fc;
    g.beginPath();
    g.arc(x + w * 0.6, y + h * 0.62, u * 0.14, 0, TAU);
    g.fill();
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + 0.4;
      g.beginPath();
      g.arc(x + w * 0.6 + Math.cos(a) * u * 0.22, y + h * 0.62 + Math.sin(a) * u * 0.22, u * 0.04, 0, TAU);
      g.fill();
    }
  } else if (kind === 'bath') {
    box(x + p, y + p, w * 0.55, h * 0.3, dark || sc ? fc : '#55606a');
    g.fillStyle = dark || sc ? fc : '#6b7680';
    g.beginPath();
    g.ellipse(x + w - p - u * 0.1, y + h - p - u * 0.13, u * 0.08, u * 0.12, 0, 0, TAU);
    g.fill();
  } else if (kind === 'store' || kind === 'ware' || kind === 'dock') {
    for (let k = 0; k < (kind === 'ware' ? 14 : 6); k++) {
      const s2 = u * (0.12 + rnd() * 0.1);
      box(x + p + rnd() * (w - 2 * p - s2), y + p + rnd() * (h - 2 * p - s2), s2, s2);
    }
  } else if (kind === 'office') {
    const nx = Math.max(1, Math.floor(w / (u * 0.45))),
      ny = Math.max(1, Math.floor(h / (u * 0.45)));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const dx = x + p + (i * (w - 2 * p)) / nx,
          dy = y + p + (j * (h - 2 * p)) / ny;
        box(dx, dy, ((w - 2 * p) / nx) * 0.6, ((h - 2 * p) / ny) * 0.35);
        g.fillStyle = fc;
        g.beginPath();
        g.arc(dx + ((w - 2 * p) / nx) * 0.3, dy + ((h - 2 * p) / ny) * 0.55, u * 0.04, 0, TAU);
        g.fill();
      }
  } else if (kind === 'ward') {
    const n2 = Math.max(2, Math.min(4, Math.floor(w / (u * 0.3))));
    for (let i = 0; i < n2; i++) {
      const bx = x + p + (i * (w - 2 * p)) / n2;
      box(bx, y + p, ((w - 2 * p) / n2) * 0.6, h * 0.32);
      g.fillStyle = dark || sc ? fc : '#7b7468';
      g.fillRect(bx + 2, y + p + 2, ((w - 2 * p) / n2) * 0.6 - 4, h * 0.06);
    }
    g.strokeStyle = lc;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(x + p, y + h * 0.45);
    g.lineTo(x + w - p, y + h * 0.45);
    g.stroke();
    g.setLineDash([]);
  } else if (kind === 'shelf') {
    const n2 = Math.max(2, Math.floor(h / (u * 0.28)));
    for (let i = 0; i < n2; i++) box(x + w * 0.12, y + p + (i * (h - 2 * p)) / n2, w * 0.76, u * 0.07);
  } else if (kind === 'motoshop') {
    // 機車行：兩排待修機車、靠牆工具櫃與輪胎
    box(x + p, y + p, w - 2 * p, u * 0.12);
    const mw = u * 0.2,
      ml = u * 0.46,
      nx = Math.max(2, Math.floor((w - 2 * p) / (mw * 1.9)));
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < nx; i++) {
        const cx = x + p + ((i + 0.5) * (w - 2 * p)) / nx,
          cy = y + h * (j ? 0.74 : 0.4);
        g.fillStyle = dark || sc ? fc : ['#8c3b32', '#3d5a7d', '#6f7479', '#c9b458'][(i + j * 3) % 4];
        g.beginPath();
        g.ellipse(cx, cy, mw * 0.36, ml * 0.4, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#17181a';
        g.fillRect(cx - mw * 0.12, cy - ml * 0.55, mw * 0.24, ml * 0.24);
        g.fillRect(cx - mw * 0.12, cy + ml * 0.31, mw * 0.24, ml * 0.24);
        g.fillRect(cx - mw * 0.5, cy - ml * 0.28, mw, ml * 0.06);
      }
  } else if (kind === 'srvroom') {
    // 電腦機房：一排排機櫃，正面有指示燈
    const n2 = Math.max(2, Math.floor((h - 2 * p) / (u * 0.36)));
    for (let i = 0; i < n2; i++) {
      const by = y + p + (i * (h - 2 * p)) / n2,
        bw = w - 2 * p - u * 0.16;
      box(x + p, by, bw, u * 0.17);
      if (!dark && !sc)
        for (let j = 0; j < Math.floor(bw / (u * 0.1)); j++) {
          g.fillStyle = (j + i) % 5 === 0 ? '#d9a441' : '#4fae7a';
          g.fillRect(x + p + (j + 0.4) * u * 0.1, by + u * 0.12, u * 0.035, u * 0.025);
        }
    }
  } else if (kind === 'guestrm') tacFurn(g, r, 'bed', seed, dark, ch);
  else if (kind === 'care') tacFurn(g, r, 'ward', seed, dark, ch);
  else if (kind === 'clinic' || kind === 'act') tacFurn(g, r, 'office', seed, dark, ch);
  else if (kind === 'coldrm') tacFurn(g, r, 'rack', seed, dark, ch);
  else if (kind === 'packrm') tacFurn(g, r, 'dock', seed, dark, ch);
  else if (kind === 'feedrm') tacFurn(g, r, 'store', seed, dark, ch);
  else if (kind === 'jossrm') tacFurn(g, r, 'shelf', seed, dark, ch);
  else if (kind === 'jossst') tacFurn(g, r, 'store', seed, dark, ch);
  else if (kind === 'partsrm') tacFurn(g, r, 'shelf', seed, dark, ch);
  else if (kind === 'copyrm') tacFurn(g, r, 'office', seed, dark, ch);
  else if (kind === 'oilrm') {
    // 油品間：靠牆的油桶與一架瓶裝機油
    const n2 = Math.max(3, Math.floor((w - 2 * p) / (u * 0.24)));
    for (let i = 0; i < n2; i++) {
      const cx = x + p + ((i + 0.5) * (w - 2 * p)) / n2;
      g.fillStyle = dark || sc ? fc : ['#3f6b8c', '#8a4a35', '#4d5a44'][(i + seed) % 3];
      g.beginPath();
      g.arc(cx, y + p + u * 0.12, u * 0.09, 0, TAU);
      g.fill();
      g.strokeStyle = lc;
      g.stroke();
    }
    box(x + p, y + h - p - u * 0.12, w - 2 * p, u * 0.12);
  } else if (kind === 'food' || kind === 'diner') tacFurn(g, r, 'stall', seed, dark, ch);
  else if (/^(shrine|mainhall|sidehall)$/.test(kind)) {
    box(x + w * 0.15, y + p, w * 0.7, u * 0.2, dark || sc ? fc : '#6a3a2a');
    g.fillStyle = dark || sc ? fc : '#c9a040';
    g.fillRect(x + w * 0.45, y + p + u * 0.03, w * 0.1, u * 0.12);
    box(x + w * 0.3, y + h * 0.45, w * 0.4, u * 0.16);
    box(x + p, y + h - p - u * 0.18, w * 0.35, u * 0.18);
  } else if (kind === 'rack') tacFurn(g, r, 'shelf', seed, dark, ch);
  else if (kind === 'bunk') {
    const n2 = Math.max(2, Math.floor(w / (u * 0.32)));
    for (let i = 0; i < n2; i++) {
      const bx = x + p + (i * (w - 2 * p)) / n2,
        bw = ((w - 2 * p) / n2) * 0.7;
      box(bx, y + p, bw, h * 0.36);
      box(bx, y + h - p - h * 0.36, bw, h * 0.36);
      g.strokeStyle = lc;
      g.beginPath();
      g.moveTo(bx, y + p + h * 0.18);
      g.lineTo(bx + bw, y + p + h * 0.18);
      g.stroke();
    }
  } else if (kind === 'stall') {
    const nx = Math.max(2, Math.floor(w / (u * 0.35))),
      ny = Math.max(1, Math.floor(h / (u * 0.55)));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const sx = x + p + (i * (w - 2 * p)) / nx,
          sy = y + p + (j * (h - 2 * p)) / ny;
        box(
          sx,
          sy,
          ((w - 2 * p) / nx) * 0.8,
          ((h - 2 * p) / ny) * 0.45,
          dark || sc ? fc : ['#5a4a3c', '#4a5a46', '#5a4048'][(i + j) % 3],
        );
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
        tacCarDraw(
          g,
          px + cw / 2,
          y + p + 2 + clen / 2,
          clen,
          cwid,
          ['#5a6470', '#6e5a4a', '#4a5a50', '#707070'][Math.floor(rnd() * 4)],
          1,
          dark || sc,
        );
      }
  } else if (kind === 'clsrm' || kind === 'class' || kind === 'cramrm') {
    // 教室：黑板、講桌與一排排課桌椅
    const nx = Math.max(2, Math.min(6, Math.floor(w / (u * 0.24)))),
      ny = Math.max(2, Math.min(4, Math.floor(h / (u * 0.3))));
    box(x + w * 0.22, y + u * 0.03, w * 0.56, u * 0.05, dark || sc ? fc : '#2f5d4a');
    box(x + w * 0.42, y + u * 0.13, w * 0.16, u * 0.08, dark || sc ? fc : '#6b563c');
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const cw = (w - 2 * p) / nx,
          rh = (h - p - u * 0.3) / ny,
          dx = x + p + (i + 0.5) * cw,
          dy = y + u * 0.3 + (j + 0.35) * rh;
        box(dx - u * 0.065, dy - u * 0.04, u * 0.13, u * 0.08, dark || sc ? fc : '#7a6446');
        g.fillStyle = dark || sc ? fc : '#56606b';
        g.fillRect(dx - u * 0.035, dy + u * 0.055, u * 0.07, u * 0.05);
      }
  } else if (kind === 'infirm') tacFurn(g, r, 'ward', seed, dark, ch);
  else if (kind === 'counsel') tacFurn(g, r, 'living', seed, dark, ch);
  else if (kind === 'guard') {
    // 管理室：值班桌、監視器螢幕、椅子與信件櫃；受信總機的燈號由 tac-draw-bystander.js 畫
    box(x + w * 0.2, y + h * 0.62, w * 0.6, h * 0.16, dark || sc ? fc : '#6b563c');
    if (!dark && !sc) {
      g.fillStyle = '#1e293b';
      for (const k of [0.26, 0.42]) g.fillRect(x + w * k, y + h * 0.64, w * 0.12, h * 0.05);
      g.fillStyle = '#60a5fa';
      for (const k of [0.27, 0.43]) g.fillRect(x + w * k, y + h * 0.65, w * 0.1, h * 0.025);
      g.fillStyle = '#e7e2d6';
      g.fillRect(x + w * 0.62, y + h * 0.66, w * 0.1, h * 0.07);
    }
    g.fillStyle = fc;
    g.beginPath();
    g.arc(x + w * 0.42, y + h * 0.87, u * 0.07, 0, TAU);
    g.fill();
    box(x + p, y + h * 0.2, u * 0.12, h * 0.36);
    for (let k = 1; k < 5; k++) {
      g.beginPath();
      g.moveTo(x + p, y + h * (0.2 + k * 0.072));
      g.lineTo(x + p + u * 0.12, y + h * (0.2 + k * 0.072));
      g.stroke();
    }
  } else if (kind === 'mech') {
    box(x + p, y + p, w * 0.4, h * 0.45, dark || sc ? fc : '#4f555c');
    box(x + w * 0.55, y + p, w * 0.3, h * 0.3, dark || sc ? fc : '#4f555c');
    g.strokeStyle = lc;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + p, y + h * 0.75);
    g.lineTo(x + w - p, y + h * 0.75);
    g.stroke();
  } else if (kind === 'shop') {
    box(x + p, y + h * 0.62, w * 0.55, u * 0.12);
    const n2 = Math.max(1, Math.floor(w / (u * 0.5)));
    for (let i = 0; i < n2; i++) box(x + p + (i * (w - 2 * p)) / n2, y + p, ((w - 2 * p) / n2) * 0.7, u * 0.1);
  } else if (kind === 'lobby') {
    box(x + w * 0.35, y + h * 0.4, w * 0.3, u * 0.14);
    for (let k = 0; k < 2; k++) box(x + p + k * w * 0.6, y + h - p - u * 0.18, w * 0.25, u * 0.14);
  } else if (kind === 'ktv') {
    // KTV 包廂：沿牆 ㄇ 字沙發、中央長桌（酒瓶）、一面牆的大螢幕與點歌機
    const sf = dark || sc ? fc : '#5a2a3a',
      sd = u * 0.16;
    box(x + p, y + p, sd, h - 2 * p, sf);
    box(x + p, y + h - p - sd, w - 2 * p, sd, sf);
    box(x + w - p - sd, y + p, sd, h - 2 * p, sf);
    box(x + w * 0.3, y + h * 0.42, w * 0.4, h * 0.22, dark || sc ? fc : '#3a3430');
    if (!dark && !sc) {
      for (let k = 0; k < 4; k++) {
        g.fillStyle = ['#2f6b3a', '#7a5a20', '#2f6b3a', '#9aa0a6'][k];
        g.beginPath();
        g.arc(x + w * (0.36 + k * 0.09), y + h * 0.53, u * 0.035, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#1e3a5f';
      g.fillRect(x + w * 0.3, y + p, w * 0.4, u * 0.07);
      g.fillStyle = 'rgba(125,211,252,.35)';
      g.fillRect(x + w * 0.31, y + p + u * 0.015, w * 0.38, u * 0.04);
    }
  } else if (kind === 'nurse') {
    box(x + p, y + h * 0.45, w - 2 * p, u * 0.14);
    box(x + p, y + p, u * 0.18, h * 0.3);
  } else if (kind === 'yard') {
    tacYardDraw(g, r, dark);
  } else if (kind === 'court') {
    g.fillStyle = dark ? fc : '#3a4034';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,.07)';
    g.lineWidth = 1;
    for (let q = x + 8; q < x + w; q += 12) {
      g.beginPath();
      g.moveTo(q, y);
      g.lineTo(q, y + h);
      g.stroke();
    }
    for (let k2 = 0; k2 < 4; k2++) {
      g.fillStyle = '#3e5a32';
      g.beginPath();
      g.arc(x + w * (0.2 + 0.2 * k2), y + h * (k2 % 2 ? 0.3 : 0.7), u * 0.08, 0, TAU);
      g.fill();
    }
    g.fillStyle = 'rgba(236,234,227,.55)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('天井（露天）', x + w / 2, y + h / 2);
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
  } else if (kind === 'cold') {
    // 凍庫：棧板貨架、霜白地面
    if (!dark && !sc) {
      g.fillStyle = 'rgba(190,220,240,.08)';
      g.fillRect(x, y, w, h);
    }
    const n2 = Math.max(2, Math.floor(h / (u * 0.3)));
    for (let i = 0; i < n2; i++)
      box(x + p, y + p + (i * (h - 2 * p)) / n2, w * 0.7, u * 0.12, dark || sc ? fc : '#56606a');
  } else if (kind === 'nh3m') {
    // 氨壓縮機房：壓縮機、儲液器、管線
    box(x + p, y + p, w * 0.4, h * 0.35, dark || sc ? fc : '#4f5c66');
    g.fillStyle = dark || sc ? fc : '#6a7a84';
    g.beginPath();
    g.ellipse(x + w * 0.72, y + h * 0.35, w * 0.14, h * 0.2, 0, 0, TAU);
    g.fill();
    g.strokeStyle = dark || sc ? lc : '#c9b458';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + p, y + h * 0.7);
    g.lineTo(x + w - p, y + h * 0.7);
    g.moveTo(x + w * 0.72, y + h * 0.55);
    g.lineTo(x + w * 0.72, y + h * 0.7);
    g.stroke();
  } else if (kind === 'silo') {
    // 集塵室：集塵筒與風管
    for (let k = 0; k < 2; k++) {
      g.fillStyle = dark || sc ? fc : '#6a6458';
      g.beginPath();
      g.arc(x + w * (0.3 + k * 0.38), y + h * 0.42, u * 0.18, 0, TAU);
      g.fill();
      g.strokeStyle = lc;
      g.lineWidth = 1;
      g.stroke();
    }
    g.strokeStyle = dark || sc ? lc : '#8a8476';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + p, y + h * 0.82);
    g.lineTo(x + w - p, y + h * 0.82);
    g.stroke();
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
