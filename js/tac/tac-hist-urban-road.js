// 歷史性案件街區圖：聯外幹道、外圍街廓、手拉路線與街角店面（街廓與建物屋頂在 tac-hist-urban.js）
'use strict';

// 繪製一條延伸至畫布邊界的聯外幹道（雙黃線＋白虛線＋方向箭頭＋路燈光暈＋外圍交通管制點）
function tacHistDrawArterialRoad(g, x, y, w, h, horiz, dirSign, label, T, seed) {
  if (w < 4 || h < 4) return;
  g.save();
  // 混凝土路緣石＋柏油車道
  g.fillStyle = '#364152';
  g.fillRect(x, y, w, h);
  const curb = 2.2;
  const rx = horiz ? x : x + curb;
  const ry = horiz ? y + curb : y;
  const rw = horiz ? w : Math.max(2, w - curb * 2);
  const rh = horiz ? Math.max(2, h - curb * 2) : h;
  g.fillStyle = '#151c25';
  g.fillRect(rx, ry, rw, rh);

  // 柏油輪胎磨耗微光帶
  g.fillStyle = 'rgba(255,255,255,.022)';
  if (horiz) {
    g.fillRect(rx, ry + rh * 0.22, rw, rh * 0.14);
    g.fillRect(rx, ry + rh * 0.64, rw, rh * 0.14);
  } else {
    g.fillRect(rx + rw * 0.22, ry, rw * 0.14, rh);
    g.fillRect(rx + rw * 0.64, ry, rw * 0.14, rh);
  }

  // 雙黃中線
  g.strokeStyle = 'rgba(234,179,8,.46)';
  g.lineWidth = 1;
  g.beginPath();
  if (horiz) {
    const cy = ry + rh / 2;
    g.moveTo(rx, cy - 1.2);
    g.lineTo(rx + rw, cy - 1.2);
    g.moveTo(rx, cy + 1.2);
    g.lineTo(rx + rw, cy + 1.2);
  } else {
    const cx = rx + rw / 2;
    g.moveTo(cx - 1.2, ry);
    g.lineTo(cx - 1.2, ry + rh);
    g.moveTo(cx + 1.2, ry);
    g.lineTo(cx + 1.2, ry + rh);
  }
  g.stroke();

  // 車道邊白實線
  g.strokeStyle = 'rgba(226,232,240,.2)';
  g.lineWidth = 0.8;
  g.beginPath();
  if (horiz) {
    g.moveTo(rx, ry + 2);
    g.lineTo(rx + rw, ry + 2);
    g.moveTo(rx, ry + rh - 2);
    g.lineTo(rx + rw, ry + rh - 2);
  } else {
    g.moveTo(rx + 2, ry);
    g.lineTo(rx + 2, ry + rh);
    g.moveTo(rx + rw - 2, ry);
    g.lineTo(rx + rw - 2, ry + rh);
  }
  g.stroke();

  // 路面白色方向指示箭頭
  const drawLaneArrow = (ax, ay, ang) => {
    g.save();
    g.translate(ax, ay);
    g.rotate(ang);
    g.fillStyle = 'rgba(226,232,240,.24)';
    g.beginPath();
    g.moveTo(5, 0);
    g.lineTo(-1, -2.6);
    g.lineTo(-1, -1);
    g.lineTo(-5, -1);
    g.lineTo(-5, 1);
    g.lineTo(-1, 1);
    g.lineTo(-1, 2.6);
    g.closePath();
    g.fill();
    g.restore();
  };
  if (horiz && rw > 22) {
    const mx = rx + rw * 0.5;
    drawLaneArrow(mx, ry + rh * 0.27, Math.PI);
    drawLaneArrow(mx, ry + rh * 0.73, 0);
  } else if (!horiz && rh > 22) {
    const my = ry + rh * 0.5;
    drawLaneArrow(rx + rw * 0.27, my, Math.PI / 2);
    drawLaneArrow(rx + rw * 0.73, my, -Math.PI / 2);
  }

  // 路邊暖色路燈光暈
  const lampSpan = 48;
  if (horiz) {
    for (let lx = rx + 18; lx < rx + rw - 10; lx += lampSpan) {
      g.fillStyle = 'rgba(251,191,36,.07)';
      g.beginPath();
      g.arc(lx, ry + 2, 13, 0, TAU);
      g.fill();
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(lx, ry - 0.5, 1.2, 0, TAU);
      g.fill();
    }
  } else {
    for (let ly = ry + 18; ly < ry + rh - 10; ly += lampSpan) {
      g.fillStyle = 'rgba(251,191,36,.07)';
      g.beginPath();
      g.arc(rx + 2, ly, 13, 0, TAU);
      g.fill();
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(rx - 0.5, ly, 1.2, 0, TAU);
      g.fill();
    }
  }

  // 外圍交通改道緩行民車（位於遠離戰術核心之外側車道，營造都會封鎖線真實感）
  const span = horiz ? rw : rh;
  if (span > 34) {
    const phase = ((T * 0.08 + _thHash(seed, 7, 11)) % 1) * 0.55 + 0.15;
    const pos = dirSign < 0 ? 1 - phase : phase;
    if (horiz) {
      tacHistDrawParkedCar(
        g,
        rx + rw * pos,
        ry + rh * (dirSign < 0 ? 0.27 : 0.73),
        dirSign < 0 ? Math.PI : 0,
        seed + 5,
        false,
      );
    } else {
      tacHistDrawParkedCar(
        g,
        rx + rw * (dirSign < 0 ? 0.73 : 0.27),
        ry + rh * pos,
        dirSign < 0 ? -Math.PI / 2 : Math.PI / 2,
        seed + 5,
        false,
      );
    }
  }

  // 聯外道路指示小牌（僅在空間足夠時繪製）
  if (label && ((horiz && rw > 42) || (!horiz && rh > 22))) {
    const cx = rx + rw / 2;
    const cy = ry + rh / 2;
    g.fillStyle = 'rgba(6,78,59,.84)';
    const bw = Math.min(horiz ? rw - 8 : 66, 68);
    scRR(g, cx - bw / 2, cy - 7, bw, 14, 3);
    g.fill();
    g.strokeStyle = 'rgba(52,211,153,.55)';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#a7f3d0';
    g.font = '700 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    tacTxtFit(g, label, cx, cy, bw - 6);
  }
  g.restore();
}

// 繪製 8x8 沙盤外部的城市背景（無關民宅建築群＋延伸至畫布邊界的 8 條聯外幹道）
function tacHistDrawOuterUrban(g, inc, HS, W, H, G, hdrH, botY, T) {
  const { x: mapX, y: mapY, w: mapW, h: mapH, cw, ch } = G;
  const nCols = typeof TAC_HIST_COLS === 'number' ? TAC_HIST_COLS : 8;
  const nRows = typeof TAC_HIST_ROWS === 'number' ? TAC_HIST_ROWS : 8;
  const rw = Math.max(15, Math.min(cw * 0.5, ch * 0.56));
  const rh = Math.max(15, Math.min(ch * 0.52, cw * 0.54));
  const M = HS.map;
  const hospByKey = {};
  if (M && M.hospExits) {
    for (const he of M.hospExits) hospByKey[he.gx + ',' + he.gy] = he;
  }

  g.save();
  g.beginPath();
  g.rect(0, hdrH, W, Math.max(1, botY - hdrH));
  g.clip();

  // 1) 四周外圍無關民宅建築群（依 8x8 街廓對齊切塊）
  const leftW = Math.max(0, mapX);
  const rightX = mapX + mapW;
  const rightW = Math.max(0, W - rightX);
  const topH = Math.max(0, mapY - hdrH);
  const botStartY = mapY + mapH;
  const botH = Math.max(0, botY - botStartY);

  if (leftW >= 12) {
    const cols = Math.max(1, Math.ceil(leftW / Math.max(58, cw)));
    const bw = leftW / cols;
    for (let gy = 0; gy < nRows; gy++) {
      for (let c = 0; c < cols; c++) {
        tacHistDrawUrbanBlock(g, c * bw, mapY + gy * ch, bw, ch, 100 + gy * 17 + c * 31, { outer: true });
      }
    }
  }
  if (rightW >= 12) {
    const cols = Math.max(1, Math.ceil(rightW / Math.max(58, cw)));
    const bw = rightW / cols;
    for (let gy = 0; gy < nRows; gy++) {
      for (let c = 0; c < cols; c++) {
        tacHistDrawUrbanBlock(g, rightX + c * bw, mapY + gy * ch, bw, ch, 200 + gy * 19 + c * 37, { outer: true });
      }
    }
  }
  if (topH >= 10) {
    for (let gx = 0; gx < nCols; gx++) {
      tacHistDrawUrbanBlock(g, mapX + gx * cw, hdrH, cw, topH, 300 + gx * 23, { outer: true });
    }
  }
  if (botH >= 10) {
    for (let gx = 0; gx < nCols; gx++) {
      tacHistDrawUrbanBlock(g, mapX + gx * cw, botStartY, cw, botH, 400 + gx * 29, { outer: true });
    }
  }

  // 2) 無縫延伸 8x8 四側主幹道（gx/gy ∈ {2,5}）至畫布四邊成為「聯外幹道」
  for (const gy of [2, 5]) {
    const cy = mapY + (gy + 0.5) * ch;
    if (leftW > 2) {
      const he = hospByKey['0,' + gy];
      const lbl = he ? '← 往醫院' : '⇄ 西聯外';
      tacHistDrawArterialRoad(g, 0, cy - rh / 2 - 2.2, leftW + 2, rh + 4.4, true, -1, lbl, T, 510 + gy);
    }
    if (rightW > 2) {
      const he = hospByKey[nCols - 1 + ',' + gy];
      const lbl = he ? '往醫院 →' : '⇄ 東聯外';
      tacHistDrawArterialRoad(g, rightX - 2, cy - rh / 2 - 2.2, rightW + 2, rh + 4.4, true, 1, lbl, T, 520 + gy);
    }
  }
  for (const gx of [2, 5]) {
    const cx = mapX + (gx + 0.5) * cw;
    if (topH > 2) {
      tacHistDrawArterialRoad(g, cx - rw / 2 - 2.2, hdrH, rw + 4.4, topH + 2, false, -1, '', T, 530 + gx);
    }
    if (botH > 2) {
      tacHistDrawArterialRoad(g, cx - rw / 2 - 2.2, botStartY - 2, rw + 4.4, botH + 2, false, 1, '', T, 540 + gx);
    }
  }

  if (leftW > 88) {
    const rxOuter = leftW * 0.42;
    tacHistDrawArterialRoad(g, rxOuter - 9, hdrH, 18, botY - hdrH, false, 1, '', T, 561);
  }
  if (rightW > 88) {
    const rxOuter = rightX + rightW * 0.58;
    tacHistDrawArterialRoad(g, rxOuter - 9, hdrH, 18, botY - hdrH, false, -1, '', T, 562);
  }

  g.restore();
}

// 繪製一條手拉救護道路折線（貼合窄馬路車道、含流動箭頭）
function tacHistDrawRouteLine(g, G, pts, col, glow, offsetPx, T) {
  if (!pts || pts.length < 2) return;
  const cx = (p) => G.x + (p[0] + 0.5) * G.cw + offsetPx;
  const cy = (p) => G.y + (p[1] + 0.5) * G.ch + offsetPx;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = glow;
  g.lineWidth = 7;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(cx(p), cy(p)) : g.moveTo(cx(p), cy(p))));
  g.stroke();

  g.strokeStyle = col;
  g.lineWidth = 3;
  g.setLineDash([8, 6]);
  g.lineDashOffset = -(T * 26) % 14;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(cx(p), cy(p)) : g.moveTo(cx(p), cy(p))));
  g.stroke();
  g.setLineDash([]);

  for (let i = 0; i < pts.length - 1; i++) {
    const x0 = cx(pts[i]),
      y0 = cy(pts[i]),
      x1 = cx(pts[i + 1]),
      y1 = cy(pts[i + 1]);
    const mx = (x0 + x1) / 2,
      my = (y0 + y1) / 2;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    g.save();
    g.translate(mx, my);
    g.rotate(ang);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(5.5, 0);
    g.lineTo(-3.5, -4);
    g.lineTo(-1.8, 0);
    g.lineTo(-3.5, 4);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.restore();
}

// 繪製四隅真實民宅與街邊店家街廓（委派高細節都市街廓渲染器）
function tacHistDrawCornerShops(g, rx, ry, cw, ch, gx, gy) {
  tacHistDrawUrbanBlock(g, rx, ry, cw, ch, gx * 19 + gy * 31 + 7, { shops: true, gx, gy });
}
