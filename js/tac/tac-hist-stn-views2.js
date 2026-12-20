// 歷史火場：站點 2D 俯視圖（聯訪處、遺體暫置、氣瓶輜重、家屬等候、降落場）
'use strict';

/** 站點視圖：media 站 */
function tacHistStnMedia(g, W, H, inc, T, X) {
  const { HS, sp, hdrH, botAreaY, Mm, Bs, VS } = X;
  // ===== 聯訪處（中立前線聯合發布背板；突發事件時動態呈現越線記者） =====
  // 實體設施（真實比例）＋站務資訊面板（固定字級）
  const P0 = tacHistPanelRect(W, hdrH, botAreaY, 520, 330);
  {
    const wmF = tacHistFitW(22, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, P0, wpx, hpx);
    tacHistDrawModule(g, 'media', mx, my, wmF, T, Bs[0]);
  }
  const P1 = tacHistDrawPanelBg(g, P0, '🎙 聯訪處狀態');
  const ax = P1.x,
    ay = P1.y,
    aw = P1.w,
    ah = P1.h;
  const cx = ax + aw / 2,
    cy = ay + ah / 2;
  const hasInc = !!(HS.ev && HS.ev.mediaInc);
  const isBreach = hasInc && HS.ev.mediaInc.id === 'breach';
  g.save();
  g.fillStyle = '#1e1b4b';
  scRR(g, cx - 130, ay + 44, 260, 26, 4);
  g.fill();
  g.strokeStyle = '#a78bfa';
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = '#ddd6fe';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('🎙 災害應變前線聯合新聞發布背板', cx, ay + 57);

  g.fillStyle = '#4c1d95';
  scRR(g, cx - 28, ay + 82, 56, 20, 4);
  g.fill();
  tacHistDrawPerson2D(g, cx, ay + 76, '#1e3a8a', '#f8fafc', Math.PI / 2);

  g.strokeStyle = hasInc ? '#f87171' : '#fbbf24';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(ax + 40, cy + 16);
  g.lineTo(ax + aw - 40, cy + 16);
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const rx = cx - 135 + i * 54;
    const breachStep = isBreach && (i === 1 || i === 4) ? -22 : 0;
    const ry = cy + 44 + breachStep + Math.sin(T * 2.2 + i) * 3;
    tacHistDrawPerson2D(g, rx, ry, isBreach && breachStep ? '#dc2626' : '#334155', '#e2e8f0', -Math.PI / 2);
    if (i % 2 === 0) {
      g.fillStyle = '#0f172a';
      g.fillRect(rx - 4, ry - 15, 8, 10);
      g.fillStyle = Math.sin(T * 5 + i) > 0 ? '#ef4444' : '#7f1d1d';
      g.beginPath();
      g.arc(rx, ry - 13, 2, 0, TAU);
      g.fill();
    }
  }
  const expGood = sp.exposure === 'high';
  const clash = HS.morgue.open && HS.zones.media === HS.zones.morgue;
  g.fillStyle = hasInc ? '#fde68a' : clash ? '#fca5a5' : expGood ? '#6ee7b7' : '#cbd5e1';
  g.font = '600 11px ' + FONT;
  g.fillText(
    hasInc
      ? '⚠ 聯訪突發狀況發生中，請於右側面板立即裁處！'
      : clash
        ? '⚠ 與遺體暫置處同側，媒體鏡頭恐拍攝到遺體區！'
        : expGood
          ? '✓ 高曝光空間發布效果佳，媒體溝通順利'
          : '目前曝光度：' + TAC_HIST_EXP_N[sp.exposure] + '（移至高曝光廣場發布效果更佳）',
    cx,
    ay + ah - 22,
  );
  g.restore();
}

/** 站點視圖：morgue 站 */
function tacHistStnMorgue(g, W, H, inc, T, X) {
  const { HS, sp, hdrH, botAreaY, Mm, Bs, VS } = X;
  // ===== 遺體暫置處 2D 俯視圖 =====
  // 實體設施（真實比例）＋站務資訊面板（固定字級）
  const P0 = tacHistPanelRect(W, hdrH, botAreaY, 440, 280);
  {
    const wmF = tacHistFitW(16, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, P0, wpx, hpx);
    tacHistDrawModule(g, 'morgue', mx, my, wmF, T, Bs[0]);
  }
  const P1 = tacHistDrawPanelBg(g, P0, '🕯 遺體暫置處');
  const ax = P1.x,
    ay = P1.y,
    aw = P1.w,
    ah = P1.h;
  const cx = ax + aw / 2,
    cy = ay + ah / 2;
  g.save();
  const mw = Math.min(aw * 0.72, 360),
    mh = Math.min(ah * 0.64, 210);
  g.fillStyle = 'rgba(30,41,59,.92)';
  scRR(g, cx - mw / 2, cy - mh / 2, mw, mh, 8);
  g.fill();
  g.strokeStyle = sp.exposure === 'high' ? '#ef4444' : '#94a3b8';
  g.lineWidth = 2.4;
  g.stroke();

  g.fillStyle = '#334155';
  scRR(g, cx - mw * 0.36, cy - mh * 0.34, mw * 0.72, mh * 0.68, 6);
  g.fill();
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 1.2;
  g.stroke();

  g.fillStyle = '#f1f5f9';
  g.font = '700 12.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('🕯 不透明隱私圍幕・遺體暫置帳篷', cx, cy - 16);
  g.fillStyle = HS.morgue.exposed > 0 ? '#fca5a5' : '#94a3b8';
  g.font = '600 11.5px ' + FONT;
  g.fillText('已妥善安置：' + HS.morgue.bodies + ' 名 · 現場暴露：' + HS.morgue.exposed + ' 名', cx, cy + 10);
  if (sp.exposure === 'high') {
    g.fillStyle = '#fca5a5';
    g.fillText('⚠ 此空間曝光度過高，建議移至活動中心或橋下隱蔽空間', cx, cy + 36);
  }
  g.restore();
}

/** 站點視圖：air 站 */
function tacHistStnAir(g, W, H, inc, T, X) {
  const { HS, hdrH, botAreaY, Mm, Bs, VS } = X;
  // ===== 氣瓶暨輜重區（複合空壓充填＋輜重搬運發貨台，往醫療／照護／作業區） =====
  // 實體設施（真實比例）＋站務資訊面板（固定字級）
  const P0 = tacHistPanelRect(W, hdrH, botAreaY, 560, 330);
  {
    const wmF = tacHistFitW(14, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, P0, wpx, hpx);
    tacHistDrawModule(g, 'air', mx, my, wmF, T, Bs[0]);
    const u71P = tacSecRaw(inc).find((u) => u.st === 'work' && u.code === '71');
    if (u71P && typeof tacVeh === 'function' && typeof tacVehDim === 'function') {
      const d = tacVehDim(u71P.code, TAC_HIST_PPM, 0, u71P);
      const vx = mx + wpx / 2 + Mm(2) + d[1] / 2;
      g.save();
      g.translate(vx, my);
      g.rotate(-Math.PI / 2);
      tacVeh(g, u71P, T, d[0], d[1], 0);
      g.restore();
      g.fillStyle = '#e2e8f0';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(u71P.cs, vx, my + d[0] / 2 + 3);
    }
  }
  const P1 = tacHistDrawPanelBg(g, P0, '📦 氣瓶充填與輜重發貨');
  const ax = P1.x,
    ay = P1.y,
    aw = P1.w,
    ah = P1.h;
  const cx = ax + aw / 2,
    cy = ay + ah / 2;
  const ld = typeof tacHistLogiDist === 'function' ? tacHistLogiDist(inc) : null;
  g.save();
  const u71 = tacSecRaw(inc).find((u) => u.st === 'work' && u.code === '71');
  if (u71 && typeof tacVeh === 'function') {
    g.save();
    g.translate(cx - 120, cy - 20);
    tacVeh(g, u71, T, 64, 22, 0);
    g.restore();
  } else {
    g.fillStyle = '#1e3a5f';
    scRR(g, cx - 156, cy - 48, 84, 52, 6);
    g.fill();
    g.strokeStyle = '#60a5fa';
    g.stroke();
    g.fillStyle = '#bfdbfe';
    g.font = '700 10.5px ' + FONT;
    g.textAlign = 'center';
    g.fillText('71 空壓充填', cx - 114, cy - 22);
  }

  // 右上：12 支 SCBA 氣瓶架
  const airPct = Math.max(0, Math.min(100, HS.logi.air || 0));
  const lit = Math.round((airPct / 100) * 12);
  g.fillStyle = 'rgba(15,23,42,.88)';
  scRR(g, cx - 44, cy - 66, 176, 86, 8);
  g.fill();
  g.strokeStyle = '#60a5fa';
  g.lineWidth = 1.4;
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const r = Math.floor(i / 6),
      c = i % 6;
    const bx = cx - 24 + c * 26,
      by = cy - 42 + r * 30;
    g.fillStyle = i < lit ? '#facc15' : '#334155';
    g.beginPath();
    g.arc(bx, by, 6.5, 0, TAU);
    g.fill();
    g.fillStyle = '#0f172a';
    g.beginPath();
    g.arc(bx, by, 2.2, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#93c5fd';
  g.font = '700 10px ' + FONT;
  g.textAlign = 'center';
  g.fillText('SCBA 氣瓶 ' + Math.round(airPct) + '%', cx + 44, cy + 12);

  // 71 空壓機連結 SCBA 氣瓶架之高壓充填管線
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 2;
  g.setLineDash([5, 3]);
  g.lineDashOffset = -(T * 18) % 8;
  g.beginPath();
  g.moveTo(cx - 86, cy - 20);
  g.lineTo(cx - 44, cy - 20);
  g.stroke();
  g.setLineDash([]);

  // 底部：三向輜重搬運發貨棧板（醫療醫材 / 照護飲水 / 作業區氣瓶）
  const py = cy + 34;
  const boxes = [
    { k: 'med', lbl: '🩺 醫材棧板 → 醫療站', pct: HS.logi.med, info: ld ? ld.toMed : null, col: '#10b981' },
    { k: 'rehab', lbl: '🥤 飲水棧板 → 照護區', pct: HS.logi.rehab, info: ld ? ld.toRehab : null, col: '#34d399' },
    { k: 'air', lbl: '🫧 氣瓶棧板 → 作業區', pct: HS.logi.air, info: ld ? ld.toCore : null, col: '#60a5fa' },
  ];
  const bw = Math.min(144, (aw - 60) / 3);
  const haulVolN = HS.vol && HS.vol.asg ? HS.vol.asg.haul || 0 : 0;
  boxes.forEach((b, i) => {
    const bx = cx - (bw * 3 + 16) / 2 + i * (bw + 8);
    // 木棧板橫條底紋
    g.fillStyle = 'rgba(15,23,42,.92)';
    scRR(g, bx, py, bw, 62, 6);
    g.fill();
    g.fillStyle = 'rgba(180,83,9,.16)';
    for (let sy = py + 40; sy < py + 58; sy += 6) g.fillRect(bx + 6, sy, bw - 12, 3);
    g.strokeStyle = b.info && b.info.far ? '#f87171' : b.col;
    g.lineWidth = 1.4;
    g.stroke();
    g.fillStyle = '#f1f5f9';
    g.font = '700 9.5px ' + FONT;
    g.textAlign = 'center';
    g.fillText(b.lbl, bx + bw / 2, py + 14, bw - 8);
    g.fillStyle = b.info && b.info.far ? '#fca5a5' : '#94a3b8';
    g.font = '600 9px ' + FONT;
    g.fillText(
      '存量 ' + Math.round(b.pct) + '% · 距' + (b.info ? b.info.lbl + '(' + b.info.d + '格)' : '--'),
      bx + bw / 2,
      py + 30,
      bw - 8,
    );
    // 搬運志工推動滿載手推車動畫
    const wave = Math.sin(T * 2.1 + i * 2.1);
    const dir = Math.cos(T * 2.1 + i * 2.1) >= 0 ? 0 : Math.PI;
    const cartX = bx + bw * 0.5 + wave * Math.min(28, bw * 0.24);
    if (typeof tacHistDrawHaulVolunteer === 'function') {
      tacHistDrawHaulVolunteer(g, cartX, py + 49, dir, b.k, false, haulVolN >= 2 && i === 0, T, i * 1.7);
    } else {
      g.fillStyle = b.col;
      g.fillRect(cartX - 6, py + 46, 12, 6);
    }
  });
  g.restore();
}

/** 站點視圖：family 站 */
function tacHistStnFamily(g, W, H, inc, T, X) {
  const { HS, sp, hdrH, botAreaY, Mm, VS } = X;
  // ===== 家屬等候區（Family Waiting Area）2D 俯視圖 =====
  // 實體設施（真實比例）＋站務資訊面板（固定字級）
  const P0 = tacHistPanelRect(W, hdrH, botAreaY, 460, 300);
  {
    const wmF = tacHistFitW(12, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, P0, wpx, hpx);
    // 家屬等候帳篷（約 12 × 7.6 m）：服務桌、6 排折疊椅、陪伴志工；就座人數依實際等候家屬
    const F0 = HS.family || { waiting: 0 };
    const s0 = (wmF * TAC_HIST_PPM) / 84;
    g.save();
    g.translate(mx, my);
    g.scale(s0, s0);
    g.fillStyle = 'rgba(15,23,42,.35)';
    g.fillRect(-42, -27, 84, 54);
    if (typeof tacCanopy === 'function') tacCanopy(g, -40, -25, 80, 50, 'rgba(244,114,182,.14)', '#f472b6', 1);
    g.fillStyle = '#e2e8f0';
    g.fillRect(-14, -22, 28, 6);
    if (typeof tacStnMan === 'function') {
      tacStnMan(g, -7, -12, -Math.PI / 2, '#be185d', '#f8fafc', 'clip', T);
      tacStnMan(g, 7, -12, -Math.PI / 2, '#be185d', '#f8fafc', '', T);
    }
    let seat = 0;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 10; c++) {
        const x = -33 + c * 7.4,
          y = -2 + r * 7;
        g.fillStyle = '#475569';
        g.fillRect(x - 2.2, y - 1.4, 4.4, 3.6);
        if (seat < Math.min(40, F0.waiting || 0) && typeof tacStnMan === 'function')
          tacStnMan(g, x, y, -Math.PI / 2, ['#334155', '#7c2d12', '#1e3a5f', '#365314'][(r + c) % 4], '#e0b48a', '', T);
        seat++;
      }
    g.restore();
  }
  const P1 = tacHistDrawPanelBg(g, P0, '👪 家屬等候區（失聯名單與送醫查詢）');
  const ax = P1.x,
    ay = P1.y,
    aw = P1.w,
    ah = P1.h;
  const cx = ax + aw / 2,
    cy = ay + ah / 2;
  const F = HS.family || { waiting: 0, reunited: 0, intrusionRisk: 0 };
  g.save();
  // 失聯名單與送醫查詢白板（可點擊直接執行核對安撫）
  const wbW = Math.min(260, aw * 0.62);
  g.fillStyle = '#1e293b';
  scRR(g, cx - wbW / 2, ay + 38, wbW, 38, 6);
  g.fill();
  g.strokeStyle = '#f472b6';
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = '#fbcfe8';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('📋 傷患送醫去向與失聯名單查詢板（點擊核對安撫）', cx, ay + 51, wbW - 14);
  g.fillStyle = '#94a3b8';
  g.font = '600 9.5px ' + FONT;
  g.fillText('等候查詢 ' + F.waiting + ' 組 · 已核對安撫 ' + F.reunited + ' 組', cx, ay + 66);
  TAC.hits.push({ t: 'hstn_fam', x: cx - wbW / 2, y: ay + 38, w: wbW, h: 38 });

  // 接待志工桌
  g.fillStyle = '#3b1c32';
  scRR(g, cx - 72, ay + 90, 144, 22, 4);
  g.fill();
  const vFam = HS.vol && HS.vol.asg ? HS.vol.asg.family || 0 : 0;
  tacHistDrawPerson2D(g, cx - 22, ay + 85, '#be185d', '#fbcfe8', Math.PI / 2);
  if (vFam > 0) tacHistDrawVol2D(g, cx + 22, ay + 85, 'family', Math.PI / 2);

  // 等候區座椅與焦急家屬身影（依室內大廳 vs 戶外帳篷呈現）
  const seats = Math.max(8, Math.min(12, F.waiting + 4));
  const cols = 4;
  const gapX = Math.min(92, (aw - 90) / cols);
  for (let i = 0; i < seats; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const sx = cx - ((cols - 1) * gapX) / 2 + c * gapX;
    const sy = cy + 12 + r * 48;
    g.fillStyle = sp.indoor ? 'rgba(30,41,59,.85)' : 'rgba(15,23,42,.75)';
    scRR(g, sx - 22, sy - 14, 44, 28, 5);
    g.fill();
    g.strokeStyle = 'rgba(244,114,182,.38)';
    g.stroke();
    if (i < F.waiting) {
      tacHistDrawPerson2D(g, sx, sy, '#9d174d', '#f9a8d4', -Math.PI / 2);
    }
  }
  g.restore();
}

/** 站點視圖：lz 站 */
function tacHistStnLz(g, W, H, inc, T, X) {
  const { HS, sp, ppm, Mm, Bs, VS } = X;
  // ===== 降落場（Landing Zone / Helipad）2D 俯視圖 =====
  const cx = VS.ax + VS.aw / 2,
    cy = VS.ay + VS.ah / 2;
  // 真實比例（以 UH-60M 黑鷹 D≈19.8 m 為設計機型）：FATO 30 m、TLOF 20 m、安全區 45 m、接地瞄準圈半徑 5 m
  const fato = Mm(30),
    safeA = Mm(45);
  const heli = HS.lz ? HS.lz.heli : { st: 'idle', p: 0 };
  const polOk = (sp.police || 0) >= tacHistSpacePolNeed(sp);

  g.save();
  tacHistDrawHelipad(g, cx, cy, ppm, polOk);

  // 實時風向袋（依戰區真實風向旋轉）
  const B0 = Bs[0];
  const wVec = B0 && typeof tacOWind === 'function' ? tacOWind(B0) : { d: [1, 0], nm: '微風' };
  const wx = Math.min(VS.ax + VS.aw - 30, cx + safeA / 2 + Mm(2)),
    wy = Math.max(VS.ay + 40, cy - safeA / 2);
  g.save();
  g.translate(wx, wy);
  g.fillStyle = '#94a3b8';
  g.beginPath();
  g.arc(0, 0, 4, 0, TAU);
  g.fill();
  g.rotate(Math.atan2(wVec.d[1], wVec.d[0]));
  g.fillStyle = '#f97316';
  g.beginPath();
  g.moveTo(2, -4);
  g.lineTo(24 + Math.sin(T * 6) * 2, -2);
  g.lineTo(24 + Math.sin(T * 6) * 2, 2);
  g.lineTo(2, 4);
  g.closePath();
  g.fill();
  g.fillStyle = '#fff';
  g.fillRect(9, -3, 5, 6);
  g.restore();
  g.fillStyle = '#bae6fd';
  g.font = '600 9.5px ' + FONT;
  g.textAlign = 'center';
  g.fillText('風向袋 · ' + wVec.nm, wx, wy + 26);

  // 四隅起降誘導閃光燈標＋泡沫滅火戒備小組
  for (let li = 0; li < 4; li++) {
    const la = Math.PI / 4 + (li * Math.PI) / 2;
    const lx = cx + Math.sign(Math.cos(la)) * (fato / 2);
    const ly = cy + Math.sign(Math.sin(la)) * (fato / 2);
    const lit = Math.floor(T * 4 + li) % 2 === 0;
    g.fillStyle = lit ? 'rgba(250,204,21,.34)' : 'rgba(250,204,21,.08)';
    g.beginPath();
    g.arc(lx, ly, lit ? 9 : 5, 0, TAU);
    g.fill();
    g.fillStyle = lit ? '#fde047' : '#854d0e';
    g.beginPath();
    g.arc(lx, ly, 2.5, 0, TAU);
    g.fill();
  }
  // 左側起降安全戒備消防員與輪式乾粉滅火器
  const fx = Math.max(VS.ax + 10, cx - Mm(25)),
    fy = cy + Mm(4);
  g.fillStyle = '#dc2626';
  scRR(g, fx - 5, fy - 4, 10, 8, 2);
  g.fill();
  tacHistDrawPerson2D(g, fx + 14, fy, '#1e293b', '#facc15', 0);
  g.fillStyle = '#94a3b8';
  g.font = '600 8.5px ' + FONT;
  g.textAlign = 'center';
  g.fillText('滅火戒備', fx + 7, fy + 16);

  // 空勤直升機起降與旋翼下洗氣流動畫
  if (heli.st !== 'idle') {
    const appX = Mm(60),
      appY = Mm(40);
    const offX = heli.st === 'inbound' ? (1 - heli.p) * appX : heli.st === 'outbound' ? heli.p * appX : 0;
    const offY = heli.st === 'inbound' ? -(1 - heli.p) * appY : heli.st === 'outbound' ? -heli.p * appY : 0;
    const hx = cx + offX,
      hy = cy + offY;
    const hdg = heli.st === 'outbound' ? Math.atan2(-appY, appX) : Math.atan2(appY, -appX);
    // 下洗氣流圓環（旋翼直徑約 16.4 m，下洗影響半徑約 2D）
    g.strokeStyle = 'rgba(34,211,238,.28)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(hx, hy, Mm(10 + ((T * 14) % 18)), 0, TAU);
    g.stroke();
    const alt = heli.st === 'landed' ? 0 : Math.min(1, Math.hypot(offX, offY) / Mm(50));
    tacHistDrawHeli(g, hx, hy, hdg, ppm, T, heli.st === 'landed' ? 0.7 : 1, alt);
  }

  g.fillStyle = polOk ? '#6ee7b7' : '#fca5a5';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'center';
  g.fillText(
    !polOk
      ? '⚠ 警戒警力不足，請於右側調派警力淨空降落場周邊'
      : heli.st === 'idle'
        ? '✓ 降落場已淨空待命（可於右側呼叫重症空運後送或緊急空投補給）'
        : '🚁 空勤直升機執行中：' + (heli.mode === 'airlift' ? '重症空中後送' : '緊急空運輜重補給'),
    cx,
    VS.ay + VS.ah - 18,
    VS.aw - 12,
  );
  g.restore();
}
