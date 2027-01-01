// @ts-check
// 歷史性案件站點 2D 視圖外圍的街廓：聯外道路、警戒錐與巡邏車、周邊民宅屋頂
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

  // 場地四周 3 m 人行道：紅磚、路緣石與導盲磚（南側面向聯外道路）
  const walk = M(3);
  {
    const X = rdaAx(g, true, ppm),
      V = rdaAx(g, false, ppm),
      x0 = ax - walk,
      x1 = ax + aw + walk;
    rdaWalk(V, ay - walk, ay + ah + walk, x0, ax, 'brick', false);
    rdaWalk(V, ay - walk, ay + ah + walk, x1, ax + aw, 'brick', false);
    rdaWalk(X, x0, x1, ay - walk, ay, 'brick', false);
    rdaWalk(X, x0, x1, ay + ah + walk, ay + ah, 'brick');
    g.fillStyle = 'rgba(14,20,30,.34)'; // 夜間色調
    g.fillRect(x0, ay - walk, x1 - x0, ah + walk * 2);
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
  g.fillStyle = '#1d2126';
  for (const r of lanes) g.fillRect(r[0], r[1], r[2], r[3]);
  // 巷道：靠場地側紅線，路面寫「慢」
  {
    const V = rdaAx(g, false, ppm),
      X = rdaAx(g, true, ppm),
      xl = ax - walk - lane / 2,
      xr = ax + aw + walk + lane / 2;
    g.globalAlpha = 0.7;
    rdaLine(V, ay - walk, roadTop, ax - walk - M(0.3), RDA.red, 0.15);
    rdaLine(V, ay - walk, roadTop, ax + aw + walk + M(0.3), RDA.red, 0.15);
    rdaLine(X, ax - walk, ax + aw + walk, ay - walk - M(0.3), RDA.red, 0.15);
    for (const [x, d] of [
      [xl, 1],
      [xr, 1],
    ]) {
      rdaText(g, '慢', x, roadTop - M(13), V.ang(d), ppm, RDA.white, 1.6);
      rdaText(g, '停', x, roadTop - M(4), V.ang(d), ppm, RDA.white, 1.6);
      V.rect(roadTop - M(1.2), roadTop - M(0.8), x - lane / 2 + M(0.4), x + lane / 2 - M(0.4), RDA.white);
    }
    g.globalAlpha = 1;
  }
  {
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
  g.fillStyle = '#6f6d68';
  g.fillRect(0, roadTop - M(0.2), W, M(0.2));
  const rX = rdaAx(g, true, ppm);
  rdaAsphalt(rX, 0, W, roadTop, roadTop + roadH, seed, '#1d2126');
  const yC = roadTop + M(6),
    yPk2 = roadTop + M(9.5);
  // 中央雙黃線、標字與指向線（大門兩側）
  g.globalAlpha = 0.75;
  rdaDouble(rX, 0, W, yC);
  {
    const gx = ax + aw * 0.5;
    for (const d of [-1, 1]) {
      const y = yC + d * M(1.75);
      rdaText(g, '慢', gx - d * M(17), y, rX.ang(d), ppm, RDA.white, 1.5);
      rdaText(g, '50', gx - d * M(30), y, rX.ang(d), ppm, RDA.yel, 1.7);
      rdaArrow(g, gx + d * M(22), y, rX.ang(d), ppm, 's');
    }
  }
  g.globalAlpha = 1;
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
  {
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
