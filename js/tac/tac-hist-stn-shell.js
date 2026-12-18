// @ts-check
// 歷史性案件站點 2D 視圖建築殼層與周邊實景繪製（室內場館／戶外廣場環境）
'use strict';
// 繪製站點 2D 視圖外部的真實都會周邊環境（前方聯外柏油馬路＋斑馬線＋警戒錐／巡邏車＋左右與後方無關民宅屋頂與小巷）
function tacHistDrawStnSurroundings(g, sp, W, H, hdrH, botY, ax, ay, aw, ah, T) {
  const seed = ((sp.gx || 0) + 2) * 37 + ((sp.gy || 0) + 3) * 53;
  const ppm = TAC_HIST_PPM;
  const M = (m) => m * ppm;
  g.save();
  g.beginPath();
  g.rect(0, hdrH, W, Math.max(1, botY - hdrH));
  g.clip();

  // 底層人行道鋪面
  g.fillStyle = '#1a222d';
  g.fillRect(0, hdrH, W, Math.max(1, botY - hdrH));

  // 場地四周 3 m 人行道（磚縫依 0.5 m 方磚）
  const walk = M(3);
  g.fillStyle = '#212b38';
  g.fillRect(ax - walk, ay - walk, aw + walk * 2, ah + walk * 2);
  if (ppm >= 8) {
    g.strokeStyle = 'rgba(148,163,184,.06)';
    g.lineWidth = 1;
    g.beginPath();
    const st = M(1);
    for (let x = ax - walk; x < ax + aw + walk; x += st) {
      g.moveTo(x, ay - walk);
      g.lineTo(x, ay + ah + walk);
    }
    for (let y = ay - walk; y < ay + ah + walk; y += st) {
      g.moveTo(ax - walk, y);
      g.lineTo(ax + aw + walk, y);
    }
    g.stroke();
  }

  // 1) 左、右、後方：6 m 巷道外即為鄰房（地塊依真實面寬／進深切分，延伸出畫面外）
  const lane = M(6);
  const roadTop = ay + ah + walk;
  const roadH = M(12);
  const blkL = ax - walk - lane,
    blkR = ax + aw + walk + lane,
    blkT = ay - walk - lane;
  const lanes = [
    [ax - walk - lane, hdrH, lane, roadTop - hdrH],
    [ax + aw + walk, hdrH, lane, roadTop - hdrH],
    [ax - walk - lane, ay - walk - lane, aw + walk * 2 + lane * 2, lane],
  ];
  g.fillStyle = '#161d26';
  for (const r of lanes) g.fillRect(r[0], r[1], r[2], r[3]);
  // 巷道白色邊線
  g.strokeStyle = 'rgba(226,232,240,.18)';
  g.lineWidth = Math.max(0.6, M(0.12));
  g.setLineDash([M(1.5), M(1.5)]);
  g.beginPath();
  g.moveTo(ax - walk - lane / 2, hdrH);
  g.lineTo(ax - walk - lane / 2, blkT + lane / 2);
  g.lineTo(ax + aw + walk + lane / 2, blkT + lane / 2);
  g.lineTo(ax + aw + walk + lane / 2, hdrH);
  g.moveTo(ax - walk - lane / 2, blkT + lane / 2);
  g.lineTo(ax - walk - lane / 2, roadTop);
  g.moveTo(ax + aw + walk + lane / 2, blkT + lane / 2);
  g.lineTo(ax + aw + walk + lane / 2, roadTop);
  g.stroke();
  g.setLineDash([]);
  if (typeof tacHistDrawUrbanBlock === 'function') {
    const depth = M(34); // 街廓縱深（背對背兩排透天／公寓）
    if (blkL > 4) {
      // 左側：沿縱向切成多個街廓（每 40～60 m 一條 4 m 小巷）
      for (let y = roadTop, i = 0; y > hdrH - depth; i++) {
        const bh = M(40 + _thHash(seed, 3, i) * 20);
        tacHistDrawUrbanBlock(g, blkL - depth, y - bh, depth, bh - M(4), seed + 40 + i * 19, { outer: true });
        y -= bh;
      }
    }
    if (W - blkR > 4) {
      for (let y = roadTop, i = 0; y > hdrH - depth; i++) {
        const bh = M(40 + _thHash(seed, 5, i) * 20);
        tacHistDrawUrbanBlock(g, blkR, y - bh, depth, bh - M(4), seed + 80 + i * 23, { outer: true });
        y -= bh;
      }
    }
    if (blkT > hdrH + 4) {
      for (let x = blkL, i = 0; x < blkR; i++) {
        const bw = M(40 + _thHash(seed, 7, i) * 24);
        tacHistDrawUrbanBlock(g, x, blkT - depth, Math.min(bw, blkR - x) - M(4), depth, seed + i * 17, {
          outer: true,
        });
        x += bw;
      }
    }
  }

  // 2) 南側聯外道路（12 m：雙向各一車道 3.5 m＋兩側路邊停車帶 2.5 m），延伸出畫面外
  g.fillStyle = '#475569';
  g.fillRect(0, roadTop - M(0.2), W, M(0.2));
  g.fillStyle = '#161d26';
  g.fillRect(0, roadTop, W, roadH);
  const yC = roadTop + M(6),
    yPk2 = roadTop + M(9.5);
  // 中央雙黃線
  g.fillStyle = 'rgba(234,179,8,.6)';
  g.fillRect(0, yC - M(0.25), W, M(0.15));
  g.fillRect(0, yC + M(0.1), W, M(0.15));
  // 路邊停車格（平行車格 2.5 m × 6 m，白線）
  const gateX = ax + aw * 0.5;
  const pkW = M(6);
  g.strokeStyle = 'rgba(226,232,240,.42)';
  g.lineWidth = Math.max(0.6, M(0.1));
  let k = 0;
  for (let x = (gateX % pkW) - pkW; x < W; x += pkW, k++) {
    const nearGate = Math.abs(x + pkW / 2 - gateX) < M(12); // 大門前 24 m 劃紅線禁停（救護車裝載區）
    for (const [yy, side] of [
      [roadTop, 0],
      [yPk2, 1],
    ]) {
      if (nearGate && side === 0) continue;
      g.strokeRect(x, yy, pkW, M(2.5));
      if (_thHash(seed + side * 7, 29, k) < 0.55)
        tacHistDrawParkedCar(g, x + pkW / 2, yy + M(1.25), side ? Math.PI : 0, seed + k * 3 + side, false);
    }
  }
  // 大門前紅線禁停＋斑馬線（每條 0.4 m、間距 0.4 m，長 4 m）
  g.fillStyle = 'rgba(239,68,68,.7)';
  g.fillRect(gateX - M(12), roadTop + M(0.1), M(24), M(0.18));
  g.fillStyle = 'rgba(226,232,240,.34)';
  for (let x = gateX - M(4); x < gateX + M(4); x += M(0.8)) g.fillRect(x, roadTop + M(2.6), M(0.4), M(7));
  // 交通錐（直徑約 0.35 m）
  for (const dx of [-12.5, -11, 11, 12.5]) {
    g.fillStyle = '#f97316';
    g.beginPath();
    g.arc(gateX + M(dx), roadTop + M(1.2), Math.max(1.6, M(0.25)), 0, TAU);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(gateX + M(dx), roadTop + M(1.2), Math.max(0.7, M(0.1)), 0, TAU);
    g.fill();
  }
  // 門前警戒巡邏車（停於紅線內，真實車長 4.6 m）
  if (sp.police > 0) {
    const px = gateX - M(16),
      py = roadTop + M(7.75);
    g.save();
    g.translate(px, py);
    const L = M(4.6),
      Wd = M(1.8);
    g.fillStyle = 'rgba(0,0,0,.4)';
    scRR(g, -L / 2 + M(0.2), -Wd / 2 + M(0.25), L, Wd, Wd * 0.25);
    g.fill();
    g.fillStyle = '#f8fafc';
    scRR(g, -L / 2, -Wd / 2, L, Wd, Wd * 0.25);
    g.fill();
    g.fillStyle = '#1e3a8a';
    g.fillRect(-L / 2, -Wd * 0.12, L, Wd * 0.24);
    g.fillStyle = '#0f172a';
    g.fillRect(L * 0.12, -Wd * 0.38, L * 0.17, Wd * 0.76);
    const fl = Math.sin(T * 14) > 0;
    g.fillStyle = fl ? '#ef4444' : '#38bdf8';
    g.fillRect(-L * 0.05, -Wd * 0.4, L * 0.1, Wd * 0.38);
    g.fillStyle = fl ? '#38bdf8' : '#ef4444';
    g.fillRect(-L * 0.05, Wd * 0.02, L * 0.1, Wd * 0.38);
    g.fillStyle = fl ? 'rgba(239,68,68,.22)' : 'rgba(56,189,248,.22)';
    g.beginPath();
    g.arc(0, 0, L * 0.7, 0, TAU);
    g.fill();
    g.restore();
  }
  g.fillStyle = 'rgba(148,163,184,.5)';
  g.font = '600 9px ' + FONT;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.fillText('⇄ 聯外幹道 12 m（救護／補給動線）', W - 14, Math.min(botY - 8, yC + M(1.8)));

  // 3) 人行道行道樹（每 8 m 一棵，樹冠半徑約 2.2 m）
  if (typeof tacHistDrawTree2D === 'function') {
    const tr = Math.max(3, M(1.6));
    for (let x = ax - walk / 2, i = 0; x < ax + aw + walk; x += M(8), i++) {
      if (Math.abs(x - gateX) < M(12)) continue;
      tacHistDrawTree2D(g, x, roadTop - walk / 2, tr, seed + i);
    }
    for (let y = ay + M(4), i = 0; y < ay + ah; y += M(8), i++) {
      tacHistDrawTree2D(g, ax - walk / 2, y, tr, seed + 50 + i);
      tacHistDrawTree2D(g, ax + aw + walk / 2, y, tr, seed + 90 + i);
    }
  }
  g.restore();
}

// 繪製站點進駐之周邊空間建築底紋（支援全部 8 種常規空間 + 8 種案類專屬地標，含立體陰影與材質細節）
function tacHistDrawSpaceShell(g, sp, ax, ay, aw, ah, T) {
  g.save();
  const floorCols = {
    school: '#193226',
    parking: '#232830',
    plaza: '#292c36',
    clinic: '#1a2f3c',
    shop: '#2d241f',
    hall: '#252b38',
    park: '#172e22',
    underpass: '#202127',
    substation: '#242331',
    stationhall: '#1e2c3c',
    mrtplaza: '#232b38',
    stadium: '#1c3030',
    containeryard: '#25262b',
    pier: '#1a2d36',
    terminal: '#1e2c3d',
    overpass: '#21242c',
  };
  // 建築外圍微落影
  g.fillStyle = 'rgba(2,6,14,.55)';
  scRR(g, ax + 4, ay + 5, aw, ah, 10);
  g.fill();

  g.fillStyle = floorCols[sp.ty] || '#1c2430';
  scRR(g, ax, ay, aw, ah, 10);
  g.fill();
  g.strokeStyle = sp.indoor ? '#38bdf8' : 'rgba(148,163,184,.58)';
  g.lineWidth = sp.indoor ? 3.2 : 1.8;
  g.stroke();

  g.beginPath();
  scRR(g, ax + 1, ay + 1, aw - 2, ah - 2, 9);
  g.clip();

  const M = (m) => m * TAC_HIST_PPM;
  const gx = ax + aw / 2; // 南側大門（車輛出入口）
  const hs = (i) => ((i * 2654435761) >>> 0) / 4294967296;
  // 俯視車輛（一般民車）：4.6 m × 1.8 m
  const car = (x, y, ang, col) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(-M(2.3) + 1.5, -M(0.9) + 1.5, M(4.6), M(1.8));
    g.fillStyle = col;
    scRR(g, -M(2.3), -M(0.9), M(4.6), M(1.8), M(0.5));
    g.fill();
    g.fillStyle = 'rgba(15,23,42,.7)';
    g.fillRect(M(0.6), -M(0.75), M(0.7), M(1.5));
    g.fillRect(-M(1.6), -M(0.7), M(0.5), M(1.4));
    g.restore();
  };
  const carCols = ['#cbd5e1', '#64748b', '#1e293b', '#f8fafc', '#7f1d1d', '#1e3a8a', '#a8a29e'];
  // 樹冠（半徑公尺）
  const tree = (x, y, rm, seed) => {
    if (typeof tacHistDrawTree2D === 'function') tacHistDrawTree2D(g, x, y, Math.max(5, M(rm)), seed);
    else {
      g.fillStyle = 'rgba(34,197,94,.3)';
      g.beginPath();
      g.arc(x, y, M(rm), 0, TAU);
      g.fill();
    }
  };
  // 柱網（室內 8.4 m 跨距、柱 0.6 m）
  const columns = (bay) => {
    g.fillStyle = 'rgba(148,163,184,.32)';
    const nx = Math.max(1, Math.round(aw / M(bay))),
      ny = Math.max(1, Math.round(ah / M(bay)));
    for (let i = 1; i < nx; i++)
      for (let j = 1; j < ny; j++) {
        const cx = ax + (aw * i) / nx,
          cy = ay + (ah * j) / ny;
        g.fillRect(cx - M(0.35), cy - M(0.35), M(0.7), M(0.7));
      }
  };
  // 地磚格線（公尺）
  const tiles = (stepM, a) => {
    g.strokeStyle = 'rgba(255,255,255,' + a + ')';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = ax + M(stepM); x < ax + aw; x += M(stepM)) {
      g.moveTo(x, ay);
      g.lineTo(x, ay + ah);
    }
    for (let y = ay + M(stepM); y < ay + ah; y += M(stepM)) {
      g.moveTo(ax, y);
      g.lineTo(ax + aw, y);
    }
    g.stroke();
  };
  const label = (txt, x, y, col) => {
    g.fillStyle = col || 'rgba(226,232,240,.5)';
    g.font = '600 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(txt, x, y);
  };

  if (sp.ty === 'school' || sp.ty === 'stadium') {
    // 操場草坪條紋（5 m 剪草紋）＋PU 跑道分道線
    g.fillStyle = 'rgba(34,197,94,.06)';
    for (let x = ax + M(10); x < ax + aw - M(10); x += M(10)) g.fillRect(x, ay + M(9), M(5), ah - M(18));
    // 6 道 PU 跑道（每道 1.22 m，總寬約 7.3 m），中心線距場地邊 6 m
    const tw = Math.max(6, TAC_HIST_PPM * 7.3),
      ti = TAC_HIST_PPM * 6,
      tr = Math.min(aw, ah) * 0.3;
    g.strokeStyle = sp.ty === 'school' ? 'rgba(194,85,68,.54)' : 'rgba(56,189,248,.34)';
    g.lineWidth = tw;
    scRR(g, ax + ti, ay + ti, aw - ti * 2, ah - ti * 2, tr);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.2)';
    g.lineWidth = 1;
    for (let k = 0; k <= 6; k++) {
      const o2 = ti - tw / 2 + (tw * k) / 6;
      scRR(g, ax + o2, ay + o2, aw - o2 * 2, ah - o2 * 2, Math.max(4, tr + ti - o2));
      g.stroke();
    }
    // 足球場中線、中圈（半徑 9.15 m）與兩端球門（7.32 m）
    const fx0 = ax + ti + tw / 2 + M(3),
      fx1 = ax + aw - ti - tw / 2 - M(3);
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.beginPath();
    g.moveTo(ax + aw / 2, ay + ti + tw / 2 + M(1));
    g.lineTo(ax + aw / 2, ay + ah - ti - tw / 2 - M(1));
    g.stroke();
    g.beginPath();
    g.arc(ax + aw / 2, ay + ah / 2, M(9.15), 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(241,245,249,.55)';
    g.fillRect(fx0 - M(1), ay + ah / 2 - M(3.66), M(1), M(7.32));
    g.fillRect(fx1, ay + ah / 2 - M(3.66), M(1), M(7.32));
    if (sp.ty === 'school') {
      // 司令台（12 m × 5 m）與升旗台
      g.fillStyle = 'rgba(148,163,184,.4)';
      g.fillRect(ax + aw / 2 - M(6), ay + M(0.3), M(12), M(5));
      g.fillStyle = 'rgba(100,116,139,.6)';
      g.fillRect(ax + aw / 2 - M(6), ay + M(0.3), M(12), M(1.2));
      label('司令台', ax + aw / 2, ay + M(3.2));
      g.fillStyle = '#e2e8f0';
      g.beginPath();
      g.arc(ax + aw / 2 + M(9), ay + M(2.5), Math.max(1.5, M(0.25)), 0, TAU);
      g.fill();
    } else {
      // 看台座席（上下兩側 5 m 深）＋四角照明燈塔
      for (const yy of [ay, ay + ah - M(5)]) {
        g.fillStyle = 'rgba(71,85,105,.5)';
        g.fillRect(ax + aw * 0.2, yy, aw * 0.6, M(5));
        g.strokeStyle = 'rgba(148,163,184,.35)';
        g.beginPath();
        for (let r = 1; r < 6; r++) {
          g.moveTo(ax + aw * 0.2, yy + M(r * 0.85));
          g.lineTo(ax + aw * 0.8, yy + M(r * 0.85));
        }
        g.stroke();
      }
      g.fillStyle = 'rgba(253,224,71,.55)';
      for (const [lx, ly] of [
        [ax + M(2), ay + M(2)],
        [ax + aw - M(2), ay + M(2)],
        [ax + M(2), ay + ah - M(2)],
        [ax + aw - M(2), ay + ah - M(2)],
      ]) {
        g.beginPath();
        g.arc(lx, ly, Math.max(2.5, M(0.8)), 0, TAU);
        g.fill();
      }
    }
  } else if (sp.ty === 'parking') {
    // 平面停車場：上下兩排停車格（2.5 m × 5.5 m）＋6 m 車道；中央雙排格位已淨空供設站
    const stW = M(2.5),
      stD = M(5.5);
    const n = Math.floor((aw - M(2)) / stW);
    const x0 = ax + (aw - n * stW) / 2;
    const hasStage = sp.stations && sp.stations.includes('stage');
    const rowsY = hasStage ? [] : [ay + M(0.5), ay + ah - M(0.5) - stD];
    if (!hasStage) rowsY.push(ay + M(0.5) + stD + M(6), ay + ah - M(0.5) - stD * 2 - M(6));
    g.strokeStyle = 'rgba(226,232,240,.3)';
    g.lineWidth = Math.max(1, M(0.12));
    rowsY.forEach((y, ri) => {
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        g.moveTo(x0 + i * stW, y);
        g.lineTo(x0 + i * stW, y + stD);
      }
      g.stroke();
      // 民眾車輛（周邊兩排，約四成占用；大門前 ±6 m 淨空）
      // 設集結區時由警方淨空民眾車輛
      if (ri < 2 && !hasStage)
        for (let i = 0; i < n; i++) {
          const cx = x0 + (i + 0.5) * stW;
          if (ri === 1 && Math.abs(cx - gx) < M(7)) continue;
          if (hs(i * 7 + ri * 131 + sp.gx * 17 + sp.gy) < 0.42)
            car(cx, y + stD / 2, Math.PI / 2, carCols[Math.floor(hs(i + ri * 37) * carCols.length)]);
        }
    });
    // 車道箭頭
    g.fillStyle = 'rgba(226,232,240,.18)';
    g.font = '700 ' + Math.max(9, M(1.6)) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('→', ax + aw * 0.3, ay + M(0.5) + stD + M(3));
    g.fillText('←', ax + aw * 0.7, ay + ah - M(0.5) - stD - M(3));
    // 繳費機／出入柵欄（大門旁）
    g.fillStyle = 'rgba(250,204,21,.7)';
    g.fillRect(gx - M(4), ay + ah - M(1.2), M(3), Math.max(2, M(0.25)));
  } else if (
    sp.ty === 'clinic' ||
    sp.ty === 'hall' ||
    sp.ty === 'shop' ||
    sp.ty === 'stationhall' ||
    sp.ty === 'terminal'
  ) {
    tiles(sp.ty === 'clinic' ? 0.6 * 3 : 1.2 * 2, 0.05);
    columns(8.4);
    if (sp.ty === 'clinic') {
      // 沿北牆診間（4 m 寬 × 3 m 深）隔間＋大門旁掛號櫃檯
      g.strokeStyle = 'rgba(148,163,184,.35)';
      g.lineWidth = Math.max(1, M(0.15));
      g.beginPath();
      g.moveTo(ax, ay + M(3));
      g.lineTo(ax + aw, ay + M(3));
      for (let x = ax + M(4); x < ax + aw - M(1); x += M(4)) {
        g.moveTo(x, ay);
        g.lineTo(x, ay + M(3));
      }
      g.stroke();
      g.fillStyle = 'rgba(203,213,225,.35)';
      g.fillRect(gx + M(3), ay + ah - M(3.2), M(5), M(0.8));
      label('掛號', gx + M(5.5), ay + ah - M(3.9));
    } else if (sp.ty === 'hall') {
      // 北側舞台（12 m × 4 m）
      g.fillStyle = 'rgba(120,53,15,.4)';
      g.fillRect(ax + aw / 2 - M(6), ay, M(12), M(4));
      label('舞台', ax + aw / 2, ay + M(2));
    } else if (sp.ty === 'shop') {
      // 南側騎樓（3.6 m 深，柱距 4 m）＋兩側貨架
      g.fillStyle = 'rgba(217,119,6,.14)';
      g.fillRect(ax, ay + ah - M(3.6), aw, M(3.6));
      g.fillStyle = 'rgba(148,163,184,.45)';
      for (let x = ax + M(0.3); x < ax + aw; x += M(4)) g.fillRect(x, ay + ah - M(0.8), M(0.6), M(0.6));
      g.fillStyle = 'rgba(100,116,139,.35)';
      g.fillRect(ax + M(0.5), ay + M(1), M(1.2), ah - M(6));
      g.fillRect(ax + aw - M(1.7), ay + M(1), M(1.2), ah - M(6));
      label('騎樓', ax + M(3), ay + ah - M(1.8));
    } else if (sp.ty === 'stationhall') {
      // 北側驗票閘門列＋售票機
      const gy = ay + M(6);
      g.fillStyle = 'rgba(148,163,184,.4)';
      for (let x = ax + aw * 0.3; x < ax + aw * 0.7; x += M(1.4)) g.fillRect(x, gy, M(0.3), M(1.6));
      g.fillStyle = 'rgba(56,189,248,.35)';
      for (let i = 0; i < 4; i++) g.fillRect(ax + M(2), ay + M(4) + i * M(1.6), M(1), M(1.2));
      label('驗票閘門', ax + aw / 2, gy - M(1));
    } else {
      // 轉運站：北側鋸齒式公車月台（4 席）＋停靠客運
      const bayW = M(14);
      for (let i = 0; i < 4; i++) {
        const bx = ax + aw * 0.15 + i * (bayW + M(2));
        if (bx + bayW > ax + aw - M(2)) break;
        g.fillStyle = 'rgba(148,163,184,.25)';
        g.fillRect(bx, ay, bayW, M(1.5));
        if (hs(i + sp.gx * 3) < 0.6) {
          g.fillStyle = 'rgba(0,0,0,.3)';
          g.fillRect(bx + M(1.6), ay + M(2.1), M(12), M(2.5));
          g.fillStyle = i % 2 ? '#0f766e' : '#1d4ed8';
          scRR(g, bx + M(1.2), ay + M(1.8), M(12), M(2.5), M(0.4));
          g.fill();
          g.fillStyle = 'rgba(226,232,240,.5)';
          g.fillRect(bx + M(2), ay + M(2.2), M(10), M(1.7));
        }
      }
      label('客運月台', ax + aw * 0.1, ay + M(3));
    }
    // 候車座椅（每排 6 m × 0.6 m，排距 1.8 m）沿東西兩側；活動中心為牆邊疊放折疊椅
    if (sp.ty === 'stationhall' || sp.ty === 'terminal') {
      for (const side of [0, 1]) {
        const bx0 = side ? ax + aw - M(8) : ax + M(2);
        for (let r = 0; r < 6; r++) {
          const yy = ay + ah * 0.3 + r * M(1.8);
          if (yy > ay + ah - M(5)) break;
          g.fillStyle = 'rgba(0,0,0,.25)';
          g.fillRect(bx0 + 1, yy + 1, M(6), M(0.6));
          g.fillStyle = sp.ty === 'terminal' ? '#0e7490' : '#475569';
          g.fillRect(bx0, yy, M(6), M(0.6));
          g.strokeStyle = 'rgba(255,255,255,.18)';
          g.lineWidth = 0.6;
          g.beginPath();
          for (let k = 1; k < 10; k++) {
            g.moveTo(bx0 + M(0.6 * k), yy);
            g.lineTo(bx0 + M(0.6 * k), yy + M(0.6));
          }
          g.stroke();
        }
      }
    } else if (sp.ty === 'hall') {
      g.fillStyle = 'rgba(100,116,139,.55)';
      for (let k = 0; k < 8; k++) g.fillRect(ax + M(1) + k * M(1.3), ay + ah - M(2), M(1), M(1));
      for (let k = 0; k < 3; k++) g.fillRect(ax + aw - M(3), ay + M(6) + k * M(2.2), M(1.8), M(0.8));
    }
    // 室內空調抗煙標示
    g.fillStyle = 'rgba(56,189,248,.16)';
    scRR(g, ax + aw - 110, ay + ah - 30, 98, 20, 4);
    g.fill();
    g.fillStyle = '#7dd3fc';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('❄ 室內空調抗煙', ax + aw - 61, ay + ah - 20);
  } else if (sp.ty === 'park') {
    // 3 m 寬步道（十字）＋涼亭＋遊具＋外圍樹冠
    g.fillStyle = 'rgba(203,213,225,.14)';
    g.fillRect(gx - M(1.5), ay, M(3), ah);
    g.fillRect(ax, ay + ah * 0.42 - M(1.5), aw, M(3));
    g.fillStyle = 'rgba(120,53,15,.45)';
    g.fillRect(ax + aw * 0.78, ay + M(3), M(6), M(6));
    g.strokeStyle = 'rgba(253,230,138,.4)';
    g.strokeRect(ax + aw * 0.78, ay + M(3), M(6), M(6));
    label('涼亭', ax + aw * 0.78 + M(3), ay + M(6));
    g.fillStyle = 'rgba(251,146,60,.22)';
    g.beginPath();
    g.arc(ax + aw * 0.16, ay + M(7), M(4.5), 0, TAU);
    g.fill();
    label('遊具', ax + aw * 0.16, ay + M(7));
    for (let i = 0; i < 14; i++) {
      const t = i / 14;
      const edge = i % 4;
      const tx = edge < 2 ? ax + M(3) + t * (aw - M(6)) : edge === 2 ? ax + M(2.5) : ax + aw - M(2.5);
      const ty = edge === 0 ? ay + M(2.5) : edge === 1 ? ay + ah - M(2.5) : ay + M(6) + hs(i) * (ah - M(12));
      if (Math.abs(tx - gx) < M(6) && ty > ay + ah / 2) continue;
      tree(tx, ty, 2.5 + hs(i * 3) * 1.5, i * 13 + 7);
    }
  } else if (sp.ty === 'underpass' || sp.ty === 'overpass') {
    // 高架橋版下方：橋面投影帶＋雙排橋墩（直徑 2 m，跨距 30 m）＋伸縮縫
    const deckY0 = ay + ah * 0.18,
      deckY1 = ay + ah * 0.82;
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(ax, deckY0, aw, deckY1 - deckY0);
    g.strokeStyle = 'rgba(148,163,184,.22)';
    g.lineWidth = 1;
    for (let x = ax + M(15); x < ax + aw; x += M(30)) {
      g.beginPath();
      g.moveTo(x + M(15), deckY0);
      g.lineTo(x + M(15), deckY1);
      g.stroke();
      for (const py of [deckY0 + M(2), deckY1 - M(2)]) {
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.beginPath();
        g.arc(x + 2, py + 2, M(1), 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(148,163,184,.55)';
        g.beginPath();
        g.arc(x, py, M(1), 0, TAU);
        g.fill();
      }
    }
    label('▲ 高架橋版遮蔽（淨高約 8 m）', ax + aw / 2, deckY0 + M(1.2), 'rgba(203,213,225,.45)');
  } else if (sp.ty === 'plaza' || sp.ty === 'mrtplaza') {
    tiles(1.5, 0.04);
    g.strokeStyle = 'rgba(226,232,240,.11)';
    g.lineWidth = 1.5;
    if (sp.ty === 'plaza') {
      g.beginPath();
      g.arc(ax + aw / 2, ay + ah / 2, M(10), 0, TAU);
      g.stroke();
      // 北側旗桿區＋周邊花台（2 m × 6 m）與座椅
      g.fillStyle = '#e2e8f0';
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.arc(ax + aw / 2 + i * M(2.5), ay + M(2), Math.max(1.5, M(0.2)), 0, TAU);
        g.fill();
      }
      for (const [px, py] of [
        [ax + M(2), ay + M(4)],
        [ax + aw - M(4), ay + M(4)],
        [ax + M(2), ay + ah - M(10)],
        [ax + aw - M(4), ay + ah - M(10)],
      ]) {
        g.fillStyle = 'rgba(21,128,61,.45)';
        g.fillRect(px, py, M(2), M(6));
      }
    } else {
      // 捷運出入口（玻璃頂棚 7 m × 14 m）＋電梯＋自行車停車架
      g.fillStyle = 'rgba(56,189,248,.22)';
      g.fillRect(ax + M(2), ay + M(2), M(14), M(7));
      g.strokeStyle = 'rgba(125,211,252,.6)';
      g.strokeRect(ax + M(2), ay + M(2), M(14), M(7));
      g.fillStyle = 'rgba(15,23,42,.6)';
      g.fillRect(ax + M(4), ay + M(4), M(10), M(3));
      label('Ⓜ 捷運出入口', ax + M(9), ay + M(5.5), '#bae6fd');
      g.fillStyle = 'rgba(148,163,184,.45)';
      g.fillRect(ax + M(18), ay + M(3), M(2.5), M(2.5));
      g.strokeStyle = 'rgba(148,163,184,.4)';
      g.lineWidth = Math.max(1, M(0.12));
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const bx = ax + aw - M(22) + i * M(0.8);
        g.moveTo(bx, ay + M(2));
        g.lineTo(bx, ay + M(3.8));
      }
      g.stroke();
      label('自行車架', ax + aw - M(16), ay + M(5));
    }
  } else if (sp.ty === 'containeryard') {
    // 貨櫃堆場：40 呎櫃 12.2 m × 2.44 m，北側與東西兩側各一區堆疊（色深表堆高層數），中央保留作業空地
    const ctnCols = ['#b45309', '#1d4ed8', '#15803d', '#991b1b', '#475569', '#0e7490', '#7c2d12'];
    const ctn = (x, y, w, h, i) => {
      const tier = 1 + Math.floor(hs(i * 5 + 3) * 3);
      g.fillStyle = 'rgba(0,0,0,' + (0.18 + tier * 0.08) + ')';
      g.fillRect(x + tier * 1.2, y + tier * 1.2, w, h);
      g.fillStyle = ctnCols[Math.floor(hs(i * 11 + 1) * ctnCols.length)];
      g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(255,255,255,.16)';
      g.lineWidth = 0.7;
      g.beginPath();
      const horiz = w > h;
      for (let k = 1; k < 10; k++) {
        if (horiz) {
          g.moveTo(x + (w * k) / 10, y);
          g.lineTo(x + (w * k) / 10, y + h);
        } else {
          g.moveTo(x, y + (h * k) / 10);
          g.lineTo(x + w, y + (h * k) / 10);
        }
      }
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,' + tier * 0.05 + ')';
      g.fillRect(x, y, w, h);
    };
    let ci = 0;
    // 北側：5 列 × 6 排
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 6; c++) {
        if (hs(ci + 77) < 0.12) {
          ci++;
          continue;
        }
        ctn(ax + M(4) + c * M(13.2), ay + M(1) + r * M(2.74), M(12.2), M(2.44), ci++);
      }
    // 東側：直向 3 排
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 3; r++)
        ctn(ax + aw - M(3) - (c + 1) * M(2.74), ay + M(18) + r * M(13.2), M(2.44), M(12.2), ci++);
    // 正面吊運機（Reach Stacker）停放
    g.fillStyle = '#ca8a04';
    g.fillRect(ax + M(84), ay + M(18), M(10), M(4));
    g.fillStyle = '#1e293b';
    g.fillRect(ax + M(92), ay + M(18.8), M(1.6), M(2.4));
    label('貨櫃堆疊區', ax + M(40), ay + M(15.5));
  } else if (sp.ty === 'pier') {
    // 碼頭：北側水域 8 m＋岸壁、繫船柱（每 15 m）與防舷材、泊靠巡防艇（30 m × 6.5 m）、岸緣 2 m 黃色警戒線
    const qY = ay + M(8);
    g.fillStyle = 'rgba(14,116,144,.55)';
    g.fillRect(ax, ay, aw, qY - ay);
    g.strokeStyle = 'rgba(125,211,252,.3)';
    g.lineWidth = 1;
    for (let x = ax + M(4); x < ax + aw - M(4); x += M(9)) {
      const wy = ay + M(2 + ((x / M(9)) % 3) * 1.8);
      g.beginPath();
      g.moveTo(x + Math.sin(T * 1.4 + x) * 3, wy);
      g.lineTo(x + M(4) + Math.sin(T * 1.4 + x) * 3, wy);
      g.stroke();
    }
    // 泊靠巡防艇
    const bx = ax + aw * 0.18;
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.moveTo(bx + 2, qY - M(0.6) + 2);
    g.lineTo(bx + M(26) + 2, qY - M(0.6) + 2);
    g.lineTo(bx + M(30) + 2, qY - M(3.85) + 2);
    g.lineTo(bx + M(26) + 2, qY - M(7.1) + 2);
    g.lineTo(bx + 2, qY - M(7.1) + 2);
    g.fill();
    g.fillStyle = '#f1f5f9';
    g.beginPath();
    g.moveTo(bx, qY - M(0.6));
    g.lineTo(bx + M(26), qY - M(0.6));
    g.lineTo(bx + M(30), qY - M(3.85));
    g.lineTo(bx + M(26), qY - M(7.1));
    g.lineTo(bx, qY - M(7.1));
    g.closePath();
    g.fill();
    g.fillStyle = '#1d4ed8';
    g.fillRect(bx + M(14), qY - M(7.1), M(2), M(6.5));
    g.fillStyle = '#94a3b8';
    g.fillRect(bx + M(8), qY - M(5.6), M(10), M(3.5));
    // 岸壁＋繫船柱＋防舷材
    g.fillStyle = 'rgba(148,163,184,.5)';
    g.fillRect(ax, qY - M(0.4), aw, M(0.8));
    for (let x = ax + M(7.5); x < ax + aw; x += M(15)) {
      g.fillStyle = '#334155';
      g.beginPath();
      g.arc(x, qY + M(1), Math.max(2, M(0.45)), 0, TAU);
      g.fill();
      g.fillStyle = '#111827';
      g.fillRect(x - M(1.2), qY - M(0.9), M(2.4), M(0.5));
    }
    g.strokeStyle = 'rgba(250,204,21,.55)';
    g.setLineDash([M(1.5), M(1)]);
    g.beginPath();
    g.moveTo(ax, qY + M(2));
    g.lineTo(ax + aw, qY + M(2));
    g.stroke();
    g.setLineDash([]);
  } else if (sp.ty === 'substation') {
    // 變電所：北側 40% 為圍籬禁入的變壓器區（主變壓器 5 m × 3.5 m），南側為可用整備空地
    const yy = ay + ah * 0.32;
    g.fillStyle = 'rgba(120,113,108,.25)';
    g.fillRect(ax + M(1), ay + M(1), aw - M(2), yy - ay - M(1));
    for (let i = 0; i < 4; i++) {
      const tx = ax + M(3) + i * M(9.5);
      if (tx + M(5) > ax + aw - M(2)) break;
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(tx + 2, ay + M(3) + 2, M(5), M(3.5));
      g.fillStyle = '#64748b';
      g.fillRect(tx, ay + M(3), M(5), M(3.5));
      g.fillStyle = '#94a3b8';
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.arc(tx + M(1 + k * 1.5), ay + M(3.6), Math.max(1.2, M(0.25)), 0, TAU);
        g.fill();
      }
    }
    g.strokeStyle = 'rgba(250,204,21,.6)';
    g.lineWidth = Math.max(1.2, M(0.15));
    g.setLineDash([4, 3]);
    g.strokeRect(ax + M(1), ay + M(1), aw - M(2), yy - ay - M(1));
    g.setLineDash([]);
    label('⚡ 高壓變電設備・禁止進入', ax + aw / 2, yy - M(1.5), 'rgba(253,224,71,.8)');
  }

  // 下風露天煙霧飄移提醒
  if (
    !sp.indoor &&
    typeof tacHistHasPlume === 'function' &&
    tacHistHasPlume(TAC.id ? S.inc.find((i) => i.id === TAC.id) : null)
  ) {
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (inc && tacHistWindStatus(inc, sp.side) === 'down') {
      g.fillStyle = 'rgba(148,163,184,.14)';
      for (let i = 0; i < 4; i++) {
        const sx = ax + ((T * 24 + i * 130) % (aw + 120)) - 60;
        const sy = ay + 40 + i * ((ah - 80) / 3);
        g.beginPath();
        g.ellipse(sx, sy, 75, 22, 0.12, 0, TAU);
        g.fill();
      }
    }
  }
  g.restore();

  // 出入口警戒口
  // 主出入口一律為南側大門；碼頭（北側為水域）、變電所與貨櫃場（北側為禁入／堆置區）改由東西側開口
  const backBlocked = sp.ty === 'pier' || sp.ty === 'substation' || sp.ty === 'containeryard';
  const exitPts = (
    backBlocked
      ? [
          [ax + aw * 0.5, ay + ah, 's'],
          [ax, ay + ah * 0.62, 'w'],
          [ax + aw, ay + ah * 0.62, 'e'],
        ]
      : [
          [ax + aw * 0.5, ay + ah, 's'],
          [ax + aw * 0.5, ay, 'n'],
          [ax, ay + ah * 0.5, 'w'],
          [ax + aw, ay + ah * 0.5, 'e'],
        ]
  ).slice(0, Math.max(1, sp.exits || 1));
  const polNeed = typeof tacHistSpacePolNeed === 'function' ? tacHistSpacePolNeed(sp) : 1;
  const polHave = sp.police || 0;
  const guardedCnt = polHave >= polNeed ? exitPts.length : Math.min(exitPts.length, polHave * 2);

  exitPts.forEach(([ex, ey, dir], idx) => {
    const horiz = dir === 'n' || dir === 's';
    g.save();
    g.fillStyle = '#0e1520';
    if (horiz) g.fillRect(ex - 26, ey - 4, 52, 8);
    else g.fillRect(ex - 4, ey - 26, 8, 52);

    const guarded = idx < guardedCnt;
    g.strokeStyle = guarded ? '#fbbf24' : '#ef4444';
    g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath();
    if (horiz) {
      g.moveTo(ex - 24, ey);
      g.lineTo(ex + 24, ey);
    } else {
      g.moveTo(ex, ey - 24);
      g.lineTo(ex, ey + 24);
    }
    g.stroke();
    g.setLineDash([]);

    const ox = dir === 'w' ? ex - 13 : dir === 'e' ? ex + 13 : ex;
    const oy = dir === 'n' ? ey - 12 : dir === 's' ? ey + 12 : ey;
    if (guarded) {
      g.fillStyle = '#1d4ed8';
      g.beginPath();
      g.arc(ox, oy, 6, 0, TAU);
      g.fill();
      g.strokeStyle = '#93c5fd';
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(ox + (horiz ? 13 : 0), oy + (horiz ? 0 : 13), 3, 0, TAU);
      g.fill();
    } else {
      const wob = Math.sin(T * 3 + idx) * 2;
      for (let k = -1; k <= 1; k += 2) {
        g.fillStyle = '#fca5a5';
        g.beginPath();
        g.arc(ox + (horiz ? k * 9 + wob : 0), oy + (horiz ? 0 : k * 9 + wob), 4.2, 0, TAU);
        g.fill();
      }
    }
    g.restore();
  });
}
