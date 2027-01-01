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
  const { x: mapX, y: mapY, w: mapW, h: mapH, rd } = G,
    lane = rd + TAC_HIST_CURB * 2;
  const nCols = TAC_HIST_COLS,
    // 外圍街廓沿路網切塊：聯外幹道之間各一塊
    blk = (e, n) => [
      [e[0], e[2]],
      [e[3], e[5]],
      [e[6], e[n]],
    ],
    colB = blk(G.xs, nCols),
    rowB = blk(G.ys, TAC_HIST_ROWS);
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
    const cols = Math.max(1, Math.ceil(leftW / 92));
    const bw = leftW / cols;
    for (let gy = 0; gy < 3; gy++) {
      for (let c = 0; c < cols; c++) {
        const [y0, y1] = rowB[gy];
        tacHistDrawUrbanBlock(g, c * bw, y0, bw, y1 - y0, 100 + gy * 17 + c * 31, { outer: true });
      }
    }
  }
  if (rightW >= 12) {
    const cols = Math.max(1, Math.ceil(rightW / 92));
    const bw = rightW / cols;
    for (let gy = 0; gy < 3; gy++) {
      for (let c = 0; c < cols; c++) {
        const [y0, y1] = rowB[gy];
        tacHistDrawUrbanBlock(g, rightX + c * bw, y0, bw, y1 - y0, 200 + gy * 19 + c * 37, { outer: true });
      }
    }
  }
  if (topH >= 10) {
    for (let gx = 0; gx < 3; gx++) {
      const [x0, x1] = colB[gx];
      tacHistDrawUrbanBlock(g, x0, hdrH, x1 - x0, topH, 300 + gx * 23, { outer: true });
    }
  }
  if (botH >= 10) {
    for (let gx = 0; gx < 3; gx++) {
      const [x0, x1] = colB[gx];
      tacHistDrawUrbanBlock(g, x0, botStartY, x1 - x0, botH, 400 + gx * 29, { outer: true });
    }
  }

  // 2) 無縫延伸 8x8 四側主幹道（gx/gy ∈ {2,5}）至畫布四邊成為「聯外幹道」
  for (const gy of [2, 5]) {
    const cy = tacHistCtr(G, 0, gy)[1];
    if (leftW > 2) {
      const he = hospByKey['0,' + gy];
      const lbl = he ? '← 往醫院' : '⇄ 西聯外';
      tacHistDrawArterialRoad(g, 0, cy - lane / 2, leftW + 2, lane, true, -1, lbl, T, 510 + gy);
    }
    if (rightW > 2) {
      const he = hospByKey[nCols - 1 + ',' + gy];
      const lbl = he ? '往醫院 →' : '⇄ 東聯外';
      tacHistDrawArterialRoad(g, rightX - 2, cy - lane / 2, rightW + 2, lane, true, 1, lbl, T, 520 + gy);
    }
  }
  for (const gx of [2, 5]) {
    const cx = tacHistCtr(G, gx, 0)[0];
    if (topH > 2) {
      tacHistDrawArterialRoad(g, cx - lane / 2, hdrH, lane, topH + 2, false, -1, '', T, 530 + gx);
    }
    if (botH > 2) {
      tacHistDrawArterialRoad(g, cx - lane / 2, botStartY - 2, lane, botH + 2, false, 1, '', T, 540 + gx);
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
  const cx = (p) => tacHistCtr(G, p[0], p[1])[0] + offsetPx;
  const cy = (p) => tacHistCtr(G, p[0], p[1])[1] + offsetPx;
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

/** 總覽的馬路、街角民宅、封路路障與醫院出口牌（路口最後畫，斑馬線才不會被相鄰路段蓋掉） */
function tacHistDrawOvStreets(g, G, inc, R, dockSets, T) {
  const M = inc.hist.map,
    mid = [],
    cross = [];
  for (let gy = 0; gy < TAC_HIST_ROWS; gy++)
    for (let gx = 0; gx < TAC_HIST_COLS; gx++)
      if (tacHistIsRoadBase(gx, gy))
        (TAC_HIST_ROAD_TRK.has(gx) && TAC_HIST_ROAD_TRK.has(gy) ? cross : mid).push([gx, gy]);
  for (const [gx, gy] of mid.concat(cross)) tacHistDrawStreetCell(g, G, gx, gy, R, dockSets, T);
  for (const [gx, gy] of [
    [0, 0],
    [6, 0],
    [0, 6],
    [6, 6],
  ]) {
    if (M.spaces.some((s) => String(tacHistCorner(s.gx, s.gy)) === gx + ',' + gy)) continue;
    const c = tacHistCell(G, gx, gy, 2, 2);
    tacHistDrawUrbanBlock(g, c.x, c.y, c.w, c.h, gx * 19 + gy * 31 + 7, { shops: true, gx, gy });
  }
  for (const b of M.blockedRoads) tacHistDrawRoadBlock(g, G, b, T);
  for (const he of M.hospExits) tacHistDrawHospExit(g, G, he);
}
/** 封路路障：橫向路段字寫在路障下方，縱向路段字直排 */
function tacHistDrawRoadBlock(g, G, b, T) {
  const c = tacHistCell(G, b.gx, b.gy),
    [cx, cy] = tacHistCtr(G, b.gx, b.gy),
    tall = c.h > c.w * 1.3,
    by = tall ? c.y + 18 : cy - 7,
    barW = Math.min(c.w, tall ? c.w : 96) - 6,
    blink = Math.sin((T || 0) * 8 + b.gx * 3 + b.gy) > 0;
  g.save();
  g.fillStyle = 'rgba(127,29,29,.55)';
  g.fillRect(c.x + TAC_HIST_CURB, c.y, c.w - TAC_HIST_CURB * 2, c.h);
  g.fillStyle = '#ea580c';
  scRR(g, cx - barW / 2, by - 4, barW, 8, 2);
  g.fill();
  g.fillStyle = '#fff';
  for (let sx = -barW / 2 + 4; sx < barW / 2 - 4; sx += 10) g.fillRect(cx + sx, by - 3, 4, 6);
  for (const dx of [-barW / 2 + 3, barW / 2 - 3]) {
    if (blink) {
      g.fillStyle = 'rgba(251,146,60,.45)';
      g.beginPath();
      g.arc(cx + dx, by - 7, 6, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#f97316';
    g.beginPath();
    g.arc(cx + dx, by - 7, 2.3, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#fed7aa';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (tall) {
    const s = Array.from(b.why),
      y0 = by + 10,
      cols = s.length * 11 > c.y + c.h - y0 ? 2 : 1,
      per = Math.ceil(s.length / cols),
      st = Math.min(12.5, (c.y + c.h - y0 - 2) / per);
    g.font = '700 ' + Math.min(11, st).toFixed(1) + 'px ' + FONT;
    s.forEach((ch, i) =>
      g.fillText(ch, cx + (cols === 1 ? 0 : i < per ? st * 0.6 : -st * 0.6), y0 + ((i % per) + 0.5) * st),
    );
  } else {
    g.font = '700 11px ' + FONT;
    tacTxtFit(g, '🚧 ' + b.why, cx, cy + 9, c.w - 8);
  }
  g.restore();
}
/** 醫院出口牌占的矩形：順著路面往內延伸，不蓋到旁邊的場地 @param {HistGridGeo} G */
function tacHistExitRect(G, he) {
  const c = tacHistCell(G, he.gx, he.gy),
    w = Math.min(150, G.xs[2] - G.xs[0] - 2),
    left = he.side === 'w' || (he.side !== 'e' && he.gx === 2);
  return { x: left ? c.x + 1 : c.x + c.w - 1 - w, y: c.y + 3, w, h: c.h - 6 };
}
/** 邊界醫院出口方向牌（綠色道路牌） */
function tacHistDrawHospExit(g, G, he) {
  const r = tacHistExitRect(G, he),
    two = r.h >= 30,
    arr = { n: '↑', s: '↓', w: '←', e: '→' }[he.side];
  g.save();
  g.fillStyle = 'rgba(6,78,59,.94)';
  scRR(g, r.x, r.y, r.w, r.h, 4);
  g.fill();
  g.strokeStyle = '#34d399';
  g.lineWidth = 1.4;
  g.stroke();
  g.fillStyle = '#ecfdf5';
  g.font = '700 ' + (two ? 11.5 : 9) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const x = r.x + r.w / 2;
  if (two) {
    tacTxtFit(g, arr + ' 🏥 ' + he.name, x, r.y + r.h * 0.32, r.w - 10);
    g.fillStyle = '#6ee7b7';
    g.font = '600 10px ' + FONT;
    tacTxtFit(g, '往醫院 ' + he.etaMin + ' 分', x, r.y + r.h * 0.71, r.w - 10);
  } else tacTxtFit(g, arr + '🏥' + he.name.slice(0, 4) + ' ' + he.etaMin + '分', x, r.y + r.h / 2, r.w - 6);
  g.restore();
}
