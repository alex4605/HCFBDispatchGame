// @ts-check
// 歷史性案件空間沙盤：8x8 道路格、周邊空間底景、街道車輛；交管崗與志工在 tac-hist-street-people.js
'use strict';
// 繪製窄化真實道路格（人行道磚紋＋路緣石＋窄柏油車道＋雙黃線＋停止線與斑馬線＋號誌燈＋人孔／排水孔＋停放機車＋封路路障）
function tacHistDrawStreetCell(g, G, gx, gy, inc, R, dockSets, hospByKey, T) {
  const rx = G.x + gx * G.cw;
  const ry = G.y + gy * G.ch;
  const cw = G.cw;
  const ch = G.ch;
  const cx = rx + cw / 2;
  const cy = ry + ch / 2;
  const seed = gx * 23 + gy * 41 + 9;
  const maxC = (typeof TAC_HIST_COLS === 'number' ? TAC_HIST_COLS : 8) - 1;
  const maxR = (typeof TAC_HIST_ROWS === 'number' ? TAC_HIST_ROWS : 8) - 1;

  // 檢查四向鄰格是否為道路（僅主幹道端點 gx/gy ∈ {2,5} 無縫銜接外部聯外幹道，外環替代道轉彎不凸出）
  const nN = tacHistIsRoadBase(gx, gy - 1) || (gy === 0 && (gx === 2 || gx === 5));
  const nS = tacHistIsRoadBase(gx, gy + 1) || (gy === maxR && (gx === 2 || gx === 5));
  const nW = tacHistIsRoadBase(gx - 1, gy) || (gx === 0 && (gy === 2 || gy === 5));
  const nE = tacHistIsRoadBase(gx + 1, gy) || (gx === maxC && (gy === 2 || gy === 5));

  // 窄化車道寬度（約格寬 48%，其餘留給真實人行道與路緣石）
  const rw = Math.max(15, Math.min(cw * 0.5, ch * 0.56));
  const rh = Math.max(15, Math.min(ch * 0.52, cw * 0.54));

  g.save();
  // 1) 人行道底色＋地磚接縫
  g.fillStyle = '#1d2632';
  g.fillRect(rx, ry, cw, ch);
  g.strokeStyle = 'rgba(148,163,184,.07)';
  g.lineWidth = 0.8;
  g.beginPath();
  for (let x = rx + 10; x < rx + cw; x += 10) {
    g.moveTo(x, ry);
    g.lineTo(x, ry + ch);
  }
  for (let y = ry + 10; y < ry + ch; y += 10) {
    g.moveTo(rx, y);
    g.lineTo(rx + cw, y);
  }
  g.stroke();

  // 2) 路緣石外框（帶受光斜邊）＋ 窄柏油路面
  const drawRoadArm = (col, pad) => {
    g.fillStyle = col;
    g.fillRect(cx - rw / 2 - pad, cy - rh / 2 - pad, rw + pad * 2, rh + pad * 2);
    if (nN) g.fillRect(cx - rw / 2 - pad, ry, rw + pad * 2, ch / 2 + pad);
    if (nS) g.fillRect(cx - rw / 2 - pad, cy - pad, rw + pad * 2, ch / 2 + pad);
    if (nW) g.fillRect(rx, cy - rh / 2 - pad, cw / 2 + pad, rh + pad * 2);
    if (nE) g.fillRect(cx - pad, cy - rh / 2 - pad, cw / 2 + pad, rh + pad * 2);
  };
  drawRoadArm('#475569', 2.4); // 混凝土路緣石
  drawRoadArm('#161d26', 0); // 柏油車道

  // 柏油輪轍微亮帶與路面人孔蓋／側溝蓋
  const deg = (nN ? 1 : 0) + (nS ? 1 : 0) + (nW ? 1 : 0) + (nE ? 1 : 0);
  if (_thHash(seed, 1, 2) > 0.45) {
    // 鑄鐵圓形人孔蓋
    g.fillStyle = '#25303f';
    g.beginPath();
    g.arc(cx + (nW && nE ? 6 : 0), cy + (nN && nS ? 6 : 0), 2.5, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(148,163,184,.25)';
    g.lineWidth = 0.6;
    g.stroke();
  }
  // 路邊排水孔格柵
  g.fillStyle = '#0f172a';
  if (nW && !nN) g.fillRect(rx + 4, cy - rh / 2 + 1, 4.5, 2.2);
  if (nE && !nS) g.fillRect(rx + cw - 8.5, cy + rh / 2 - 3.2, 4.5, 2.2);
  if (nN && !nW) g.fillRect(cx - rw / 2 + 1, ry + 4, 2.2, 4.5);
  if (nS && !nE) g.fillRect(cx + rw / 2 - 3.2, ry + ch - 8.5, 2.2, 4.5);

  // 3) 車道標線：雙黃線／虛線、白色邊線與路口停止線
  g.strokeStyle = 'rgba(234,179,8,.46)';
  g.lineWidth = 1.1;
  g.setLineDash(deg >= 3 ? [4, 4] : []);
  g.beginPath();
  const cutX = deg >= 3 ? rw * 0.52 : 0;
  const cutY = deg >= 3 ? rh * 0.52 : 0;
  if (nW) {
    g.moveTo(rx + 1, cy - 0.9);
    g.lineTo(cx - cutX, cy - 0.9);
    g.moveTo(rx + 1, cy + 0.9);
    g.lineTo(cx - cutX, cy + 0.9);
  }
  if (nE) {
    g.moveTo(cx + cutX, cy - 0.9);
    g.lineTo(rx + cw - 1, cy - 0.9);
    g.moveTo(cx + cutX, cy + 0.9);
    g.lineTo(rx + cw - 1, cy + 0.9);
  }
  if (nN) {
    g.moveTo(cx - 0.9, ry + 1);
    g.lineTo(cx - 0.9, cy - cutY);
    g.moveTo(cx + 0.9, ry + 1);
    g.lineTo(cx + 0.9, cy - cutY);
  }
  if (nS) {
    g.moveTo(cx - 0.9, cy + cutY);
    g.lineTo(cx - 0.9, ry + ch - 1);
    g.moveTo(cx + 0.9, cy + cutY);
    g.lineTo(cx + 0.9, ry + ch - 1);
  }
  g.stroke();
  g.setLineDash([]);

  // 路口白斑馬線、停止線與微亮號誌燈（三叉或十字路口繪製）
  if (deg >= 3) {
    g.fillStyle = 'rgba(226,232,240,.28)';
    if (nN) {
      for (let i = -2; i <= 2; i++) g.fillRect(cx + i * 3.6 - 0.9, cy - rh / 2 - 5.5, 1.8, 4.4);
      g.fillRect(cx - rw / 2 + 1.5, cy - rh / 2 - 7.5, rw / 2 - 2.5, 1.2);
    }
    if (nS) {
      for (let i = -2; i <= 2; i++) g.fillRect(cx + i * 3.6 - 0.9, cy + rh / 2 + 1.1, 1.8, 4.4);
      g.fillRect(cx + 1, cy + rh / 2 + 6.3, rw / 2 - 2.5, 1.2);
    }
    if (nW) {
      for (let i = -2; i <= 2; i++) g.fillRect(cx - rw / 2 - 5.5, cy + i * 3.4 - 0.9, 4.4, 1.8);
      g.fillRect(cx - rw / 2 - 7.5, cy + 1, 1.2, rh / 2 - 2.5);
    }
    if (nE) {
      for (let i = -2; i <= 2; i++) g.fillRect(cx + rw / 2 + 1.1, cy + i * 3.4 - 0.9, 4.4, 1.8);
      g.fillRect(cx + rw / 2 + 6.3, cy - rh / 2 + 1.5, 1.2, rh / 2 - 2.5);
    }
    // 路口角落交通號誌桿與切換紅綠燈光點
    const nsGreen = Math.sin((T || 0) * 0.45 + gx + gy) >= 0;
    const drawSig = (sx, sy, isGreen) => {
      g.fillStyle = '#64748b';
      g.beginPath();
      g.arc(sx, sy, 1.6, 0, TAU);
      g.fill();
      g.fillStyle = isGreen ? '#22c55e' : '#ef4444';
      g.beginPath();
      g.arc(sx, sy, 1.1, 0, TAU);
      g.fill();
    };
    drawSig(cx - rw / 2 - 3.8, cy - rh / 2 - 3.8, nsGreen);
    drawSig(cx + rw / 2 + 3.8, cy + rh / 2 + 3.8, !nsGreen);
  }

  // 人行道角落行道樹、路燈微光與停放機車（僅在非道路角落）
  if (!nN && !nW) {
    tacHistDrawTree2D(g, rx + 7.5, ry + 7.5, 4.6, seed + 1);
  }
  if (!nS && !nE) {
    tacHistDrawTree2D(g, rx + cw - 7.5, ry + ch - 7.5, 4.6, seed + 2);
  }
  if (!nN && !nE && _thHash(seed, 5, 8) > 0.35) {
    tacHistDrawParkedCar(g, rx + cw - 8, ry + 6.5, 0, seed + 15, true);
    tacHistDrawParkedCar(g, rx + cw - 15, ry + 6.5, 0, seed + 16, true);
  }
  if (!nS && !nW && _thHash(seed, 6, 9) > 0.4) {
    // 暖色街燈光暈
    g.fillStyle = 'rgba(251,191,36,.08)';
    g.beginPath();
    g.arc(rx + 8, ry + ch - 8, 12, 0, TAU);
    g.fill();
    g.fillStyle = '#fde047';
    g.beginPath();
    g.arc(rx + 6, ry + ch - 6, 1.3, 0, TAU);
    g.fill();
  }

  // 4) 案類專屬封路路障（紅白／橘白反光斜紋柵欄＋三角錐＋閃爍警示燈＋封閉原因）
  const blk = tacHistRoadBlockInfo(inc, gx, gy);
  if (blk) {
    g.fillStyle = 'rgba(127,29,29,.45)';
    g.fillRect(cx - rw * 0.56, cy - rh * 0.56, rw * 1.12, rh * 1.12);
    g.strokeStyle = '#f97316';
    g.lineWidth = 1.8;
    g.strokeRect(cx - rw * 0.56, cy - rh * 0.56, rw * 1.12, rh * 1.12);
    // 橘白條紋路障橫桿
    const barW = Math.min(cw - 10, rw * 1.15);
    g.fillStyle = '#ea580c';
    scRR(g, cx - barW / 2, cy - 11, barW, 7, 2);
    g.fill();
    g.fillStyle = '#fff';
    for (let sx = -barW / 2 + 4; sx < barW / 2 - 4; sx += 10) {
      g.fillRect(cx + sx, cy - 10, 4, 5);
    }
    // 兩側反光三角錐與閃爍橘色警示燈
    const blink = Math.sin((T || 0) * 8 + gx * 3 + gy) > 0;
    for (const dx of [-barW / 2 + 3, barW / 2 - 3]) {
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(cx + dx, cy - 14.5, 2.3, 0, TAU);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(cx + dx, cy - 14.5, 1, 0, TAU);
      g.fill();
      if (blink) {
        g.fillStyle = 'rgba(251,146,60,.45)';
        g.beginPath();
        g.arc(cx + dx, cy - 14.5, 6, 0, TAU);
        g.fill();
      }
    }
    g.fillStyle = '#fed7aa';
    g.font = '700 8.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    tacTxtFit(g, (cw < 60 ? '' : '🚧 ') + blk.why.slice(0, 6), cx, cy + 7, cw - 6);
    g.restore();
    return;
  }

  // 5) 手拉／點選路線模式高亮可拉車道與對應接駁口（消救進場／救護進場／主後送①／副後送②）
  const rk = gx + ',' + gy;
  if (R.mode) {
    const modeTint =
      R.mode === 'fireIn'
        ? 'rgba(245,158,11,.2)'
        : R.mode === 'in'
          ? 'rgba(56,189,248,.18)'
          : R.mode === 'out2'
            ? 'rgba(45,212,191,.2)'
            : 'rgba(52,211,153,.18)';
    const modeStroke =
      R.mode === 'fireIn' ? '#f59e0b' : R.mode === 'in' ? '#38bdf8' : R.mode === 'out2' ? '#2dd4bf' : '#34d399';
    g.fillStyle = modeTint;
    g.fillRect(cx - rw / 2, cy - rh / 2, rw, rh);
    const isDock =
      (R.mode === 'fireIn' && dockSets.stgAdj.has(rk)) ||
      (R.mode === 'in' && (dockSets.medAdj.has(rk) || dockSets.med2Adj.has(rk) || dockSets.stgAdj.has(rk))) ||
      (R.mode === 'out' && dockSets.medAdj.has(rk)) ||
      (R.mode === 'out2' && dockSets.med2Adj.has(rk));
    if (isDock) {
      g.strokeStyle = modeStroke;
      g.lineWidth = 2;
      g.strokeRect(cx - rw / 2 - 2, cy - rh / 2 - 2, rw + 4, rh + 4);
    }
  }

  // 6) 邊界醫院出口方向門架標牌（高辨識綠色快速道路牌風格）
  const he = hospByKey[rk];
  if (he) {
    g.fillStyle = 'rgba(6,78,59,.92)';
    scRR(g, rx + 4, ry + 4, cw - 8, ch - 8, 5);
    g.fill();
    g.strokeStyle = '#34d399';
    g.lineWidth = 1.4;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.32)';
    g.lineWidth = 0.7;
    scRR(g, rx + 6, ry + 6, cw - 12, ch - 12, 3.5);
    g.stroke();
    const arr = he.side === 'n' ? '↑' : he.side === 's' ? '↓' : he.side === 'w' ? '←' : '→';
    g.fillStyle = '#ecfdf5';
    g.font = '700 9.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    tacTxtFit(
      g,
      (cw < 60 ? '' : arr + ' 🏥 ') + he.name.slice(0, cw < 60 ? 4 : 5),
      cx,
      ry + ch * 0.36,
      cw < 60 ? cw - 9 : cw - 14,
    );
    g.fillStyle = '#6ee7b7';
    g.font = '600 8.5px ' + FONT;
    tacTxtFit(g, (cw < 60 ? '🏥 ' : '聯外往醫院 · ') + he.etaMin + '分', cx, ry + ch * 0.68, cw - 14);
  }
  g.restore();
}

// 繪製周邊可運用空間的高細節 2D 街景底紋（操場跑道＋看台／停車場車位與燈柱／診所入口雨遮／公園步道涼亭／廣場地磚／貨櫃／碼頭／橋梁等）
function tacHistDrawSpaceBackdrop(g, sp, sx, sy, sw, sh) {
  const seed = (sp.gx + 3) * 31 + (sp.gy + 5) * 17;
  g.save();
  g.beginPath();
  scRR(g, sx + 1, sy + 1, sw - 2, sh - 2, 5);
  g.clip();

  if (sp.ty === 'school' || sp.ty === 'stadium') {
    // 操場紅磚／藍膠跑道＋中線草坪＋側邊看台
    g.fillStyle = 'rgba(22,101,52,.22)';
    scRR(g, sx + 14, sy + 16, sw - 28, sh - 26, Math.min(sw, sh) * 0.22);
    g.fill();
    g.strokeStyle = sp.ty === 'school' ? 'rgba(217,100,72,.44)' : 'rgba(56,189,248,.36)';
    g.lineWidth = 6.5;
    scRR(g, sx + 10, sy + 13, sw - 20, sh - 22, Math.min(sw, sh) * 0.28);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.lineWidth = 0.8;
    scRR(g, sx + 10, sy + 13, sw - 20, sh - 22, Math.min(sw, sh) * 0.28);
    g.stroke();
    // 足球場中圈
    g.beginPath();
    g.arc(sx + sw / 2, sy + sh * 0.52, Math.min(sw, sh) * 0.13, 0, TAU);
    g.stroke();
    // 側邊階梯看台
    g.fillStyle = 'rgba(148,163,184,.18)';
    g.fillRect(sx + 8, sy + 3, sw - 16, 4.5);
  } else if (sp.ty === 'parking') {
    // 停車場雙排停車格線＋輪檔＋照明燈柱＋少數停放民車
    g.strokeStyle = 'rgba(226,232,240,.18)';
    g.lineWidth = 1;
    for (let x = sx + 12; x < sx + sw - 8; x += 13) {
      g.beginPath();
      g.moveTo(x, sy + sh - 16);
      g.lineTo(x, sy + sh - 3);
      g.moveTo(x, sy + 3);
      g.lineTo(x, sy + 13);
      g.stroke();
      g.fillStyle = 'rgba(250,204,21,.22)';
      g.fillRect(x + 2, sy + sh - 6, 8, 1.5);
    }
    if (!sp.stations.length) {
      tacHistDrawParkedCar(g, sx + 18, sy + sh - 10, -Math.PI / 2, seed + 1, false);
      tacHistDrawParkedCar(g, sx + sw - 18, sy + sh - 10, -Math.PI / 2, seed + 2, false);
    }
  } else if (sp.ty === 'shop') {
    // 友善店家屋頂結構＋水塔＋各店招牌色的條紋遮雨棚＋門前停放機車
    tacHistDrawRoofBuilding(g, sx + 4, sy + 4, sw - 8, sh - 14, seed + 9, { outer: false });
    g.fillStyle = tacHistShopOf(sp).aw;
    g.fillRect(sx + 2, sy + sh - 8, sw - 4, 6);
    g.fillStyle = 'rgba(255,255,255,.34)';
    for (let x = sx + 5; x < sx + sw - 5; x += 9) g.fillRect(x, sy + sh - 8, 3.5, 6);
    tacHistDrawParkedCar(g, sx + 14, sy + sh - 2.5, 0, seed + 3, true);
    tacHistDrawParkedCar(g, sx + 22, sy + sh - 2.5, 0, seed + 4, true);
  } else if (sp.ty === 'clinic') {
    // 協力診所屋頂結構＋冷氣主機＋鮮明急救綠十字＋接駁雨遮
    tacHistDrawRoofBuilding(g, sx + 4, sy + 4, sw - 8, sh - 12, seed + 12, { outer: false });
    g.fillStyle = 'rgba(14,116,144,.32)';
    scRR(g, sx + sw - 24, sy + 5, 16, 16, 3);
    g.fill();
    g.fillStyle = 'rgba(52,211,153,.72)';
    g.fillRect(sx + sw - 18, sy + 7.5, 4, 11);
    g.fillRect(sx + sw - 21.5, sy + 11, 11, 4);
  } else if (sp.ty === 'park') {
    // 社區公園彎曲石磚步道＋涼亭＋多棵層次樹冠
    g.strokeStyle = 'rgba(203,213,225,.2)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(sx + 4, sy + sh * 0.72);
    g.quadraticCurveTo(sx + sw * 0.5, sy + sh * 0.35, sx + sw - 4, sy + sh * 0.62);
    g.stroke();
    // 六角涼亭頂
    g.fillStyle = 'rgba(180,83,9,.42)';
    g.beginPath();
    g.arc(sx + sw * 0.52, sy + sh * 0.52, 8, 0, TAU);
    g.fill();
    tacHistDrawTree2D(g, sx + sw - 13, sy + sh - 12, 9.5, seed + 1);
    tacHistDrawTree2D(g, sx + 14, sy + sh - 11, 8, seed + 2);
    tacHistDrawTree2D(g, sx + sw - 16, sy + 14, 7, seed + 3);
  } else if (sp.ty === 'plaza' || sp.ty === 'mrtplaza') {
    // 鋪石大廣場＋同心圓地磚＋花台綠帶
    g.strokeStyle = 'rgba(226,232,240,.13)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(sx + sw / 2, sy + sh * 0.54, Math.min(sw, sh) * 0.32, 0, TAU);
    g.arc(sx + sw / 2, sy + sh * 0.54, Math.min(sw, sh) * 0.16, 0, TAU);
    g.stroke();
    tacHistDrawTree2D(g, sx + 10, sy + sh - 9, 5, seed + 4);
    tacHistDrawTree2D(g, sx + sw - 10, sy + sh - 9, 5, seed + 5);
  } else if (sp.ty === 'hall' || sp.ty === 'temple') {
    // 活動中心／廟埕大屋頂與前庭階梯
    tacHistDrawRoofBuilding(g, sx + 6, sy + 5, sw - 12, sh * 0.52, seed + 18, { outer: false });
    g.strokeStyle = 'rgba(251,191,36,.18)';
    g.lineWidth = 1;
    g.strokeRect(sx + 8, sy + sh * 0.6, sw - 16, sh * 0.32);
  } else if (sp.ty === 'containeryard') {
    // 貨櫃堆疊區（壓紋彩色貨櫃＋吊車軌道）
    const cCols = ['#c2410c', '#1d4ed8', '#0f766e', '#b45309'];
    for (let i = 0; i < 3; i++) {
      g.fillStyle = cCols[i % cCols.length];
      g.globalAlpha = 0.45;
      g.fillRect(sx + sw - 30, sy + 5 + i * 10, 24, 7.5);
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.16)';
      g.lineWidth = 0.6;
      g.strokeRect(sx + sw - 30, sy + 5 + i * 10, 24, 7.5);
    }
  } else if (sp.ty === 'pier') {
    // 港灣防波堤水域波紋＋繫船柱
    g.fillStyle = 'rgba(14,116,144,.38)';
    g.fillRect(sx, sy, sw, 11);
    g.strokeStyle = 'rgba(125,211,252,.28)';
    g.lineWidth = 0.8;
    for (let wx = sx + 6; wx < sx + sw - 8; wx += 14) {
      g.beginPath();
      g.moveTo(wx, sy + 5);
      g.lineTo(wx + 7, sy + 5);
      g.stroke();
    }
    g.fillStyle = '#94a3b8';
    for (let bx = sx + 10; bx < sx + sw - 8; bx += 22) {
      g.beginPath();
      g.arc(bx, sy + 13, 2, 0, TAU);
      g.fill();
    }
  } else if (sp.ty === 'stationhall' || sp.ty === 'terminal') {
    // 車站大廳玻璃帷幕採光屋頂結構格柵
    g.strokeStyle = 'rgba(148,163,184,.18)';
    g.lineWidth = 1;
    for (let x = sx + 10; x < sx + sw; x += 13) {
      g.beginPath();
      g.moveTo(x, sy + 2);
      g.lineTo(x, sy + sh - 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(56,189,248,.1)';
    g.fillRect(sx + 6, sy + 6, sw - 12, sh * 0.35);
  } else if (sp.ty === 'overpass' || sp.ty === 'underpass') {
    // 高架橋墩陰影與混凝土伸縮縫
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(sx + 6, sy + sh - 13, 12, 9);
    g.fillRect(sx + sw - 18, sy + sh - 13, 12, 9);
    g.strokeStyle = 'rgba(148,163,184,.2)';
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(sx + 4, sy + sh * 0.5);
    g.lineTo(sx + sw - 4, sy + sh * 0.5);
    g.stroke();
    g.setLineDash([]);
  } else if (sp.ty === 'substation') {
    // 變電設施變壓器組與高壓警戒線
    g.strokeStyle = 'rgba(250,204,21,.28)';
    g.lineWidth = 1;
    g.strokeRect(sx + sw - 26, sy + 6, 18, 16);
    g.fillStyle = 'rgba(148,163,184,.26)';
    g.fillRect(sx + sw - 23, sy + 9, 5, 10);
    g.fillRect(sx + sw - 16, sy + 9, 5, 10);
  }
  g.restore();
}

// 繪製在窄馬路上實際行駛的救護車（含頭燈光錐、車頂十字標與空調箱、閃爍紅藍警示燈＋裝載／塞車狀態標記）
function tacHistDrawStreetAmb(g, G, actor, T) {
  if (!actor || !actor.path || actor.path.length < 2) return;
  const pt = tacHistPathPoint(G, actor.path, actor.st === 'load' ? 1 : actor.p);
  const laneOff = _thM(1.75); // 行駛於車道中線（車道寬 3.5 m）
  const nx = -Math.sin(pt.ang) * laneOff;
  const ny = Math.cos(pt.ang) * laneOff;
  const ax = pt.x + nx;
  const ay = pt.y + ny;

  g.save();
  g.translate(ax, ay);
  g.rotate(pt.ang);

  const isBus = actor.code === '95';
  const u = _thVehUnit(actor, isBus ? '95' : '91');
  const dm = tacVehDim(u.code, TAC_HIST_PPM, 0, u);
  const len = dm[0],
    wid = dm[1];

  // 車前雙頭燈柔光錐（約 8 m）
  if (actor.st !== 'load') {
    g.fillStyle = 'rgba(254,249,195,.14)';
    g.beginPath();
    g.moveTo(len / 2, -wid * 0.32);
    g.lineTo(len / 2 + _thM(8), -wid * 0.85);
    g.lineTo(len / 2 + _thM(8), wid * 0.85);
    g.lineTo(len / 2, wid * 0.32);
    g.closePath();
    g.fill();
  }
  // 沿用戰術畫面真實比例救護車俯視圖（車型、塗裝、警示燈與戰術板一致）
  tacVeh(g, u, T, len, wid, actor.st === 'load' ? 0 : 1);
  if (actor.st === 'load') tacAmbDoors(g, u, len, wid, 1, 'all');
  g.restore();

  // 車頂狀態小標（裝載中／送醫人數／塞車）
  if (actor.st === 'load' || actor.jammed || actor.st === 'out') {
    g.save();
    g.font = '700 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillStyle = actor.jammed ? '#fca5a5' : actor.st === 'load' ? '#fde68a' : '#a7f3d0';
    const lbl = actor.jammed
      ? '⚠塞車'
      : actor.st === 'load'
        ? '裝載 ' + actor.patCount + '人'
        : actor.hasRed
          ? '🔴' + actor.patCount + '人'
          : '🚑' + actor.patCount + '人';
    g.fillText(lbl, ax, ay - Math.max(6.5, _thM(1.5) + 3));
    g.restore();
  }
}

// 繪製在消救進場道行駛的動態消防車／特搜車（俯視紅車身＋車頂鋁梯＋閃爍紅藍警示燈＋呼號）
function tacHistDrawStreetFireVeh(g, G, actor, T) {
  if (!actor || !actor.path || actor.path.length < 2) return;
  const pt = tacHistPathPoint(G, actor.path, actor.p);
  const laneOff = -_thM(1.75);
  const ax = pt.x - Math.sin(pt.ang) * laneOff;
  const ay = pt.y + Math.cos(pt.ang) * laneOff;

  g.save();
  g.translate(ax, ay);
  g.rotate(pt.ang);

  const u = _thVehUnit(actor, actor.code || '11');
  const dm = tacVehDim(u.code, TAC_HIST_PPM, 0, u);
  const len = dm[0],
    wid = dm[1];

  // 頭燈光錐（約 8 m）
  g.fillStyle = 'rgba(254,240,138,.14)';
  g.beginPath();
  g.moveTo(len / 2, -wid * 0.34);
  g.lineTo(len / 2 + _thM(8), -wid * 0.85);
  g.lineTo(len / 2 + _thM(8), wid * 0.85);
  g.lineTo(len / 2, wid * 0.34);
  g.closePath();
  g.fill();
  // 沿用戰術畫面真實比例消防車俯視圖（依車種：水箱、雲梯、救助、化災…）
  tacVeh(g, u, T, len, wid, 1);
  g.restore();

  g.save();
  g.font = '700 7.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.fillStyle = actor.jammed ? '#fca5a5' : '#fde68a';
  g.fillText(actor.jammed ? '⚠塞車' : '🚒' + (actor.cs || '').slice(-3), ax, ay - Math.max(6.5, _thM(1.5) + 3));
  g.restore();
}

// 繪製外環改道行駛之一般民車（遇交警／義交哨點配合減速禮讓）
function tacHistDrawStreetCiv(g, G, actor) {
  if (!actor || !actor.path || actor.path.length < 2) return;
  const pt = tacHistPathPoint(G, actor.path, actor.p);
  const laneOff = 3.2;
  const ax = pt.x - Math.sin(pt.ang) * laneOff;
  const ay = pt.y + Math.cos(pt.ang) * laneOff;
  tacHistDrawParkedCar(g, ax, ay, pt.ang, actor.seed || 7, false);
}
