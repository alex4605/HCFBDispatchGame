// 歷史火場：站點 2D 俯視圖（指揮站、醫療站、後勤照護、待命集結；其餘在 tac-hist-stn-views2.js。自 tac-hist-stn.js 拆出）
'use strict';

/** 站點視圖：icp 站 */
function tacHistStnIcp(g, W, H, inc, T, X) {
  const { sp, hdrH, botAreaY, Mm, Bs, VS } = X;
  // ===== 指揮站（ICP）依室內會議室 vs 露天指揮帳篷做 2D 差分 =====
  // 實體設施（真實比例）＋站務資訊面板（固定字級）
  const P0 = tacHistPanelRect(W, hdrH, botAreaY, 560, 340);
  {
    const wmF = tacHistFitW(16, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, P0, wpx, hpx);
    tacHistDrawModule(g, 'icp', mx, my, wmF, T, Bs[0]);
    const cvP = tacSecRaw(inc).find((u) => u.st === 'work' && (u.code === '41' || u.code === '指'));
    if (cvP && typeof tacVeh === 'function' && typeof tacVehDim === 'function') {
      const d = tacVehDim(cvP.code, TAC_HIST_PPM, 0, cvP);
      const vx = mx + wpx / 2 + Mm(2) + d[1] / 2;
      g.save();
      g.translate(vx, my);
      g.rotate(-Math.PI / 2);
      tacVeh(g, cvP, T, d[0], d[1], 0);
      g.restore();
      g.fillStyle = '#e2e8f0';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(cvP.cs, vx, my + d[0] / 2 + 3);
    }
  }
  const P1 = tacHistDrawPanelBg(g, P0, '🚩 指揮站站務板（戰區狀態與幕僚編組）');
  const ax = P1.x,
    ay = P1.y,
    aw = P1.w,
    ah = P1.h;
  const cx = ax + aw * 0.48,
    cy = ay + ah * 0.52;
  const tentW = Math.min(aw * 0.62, 340),
    tentH = Math.min(ah * 0.58, 220);

  g.save();
  if (sp.indoor) {
    // 室內會議室隔間與白板牆
    g.fillStyle = 'rgba(30,41,59,.68)';
    scRR(g, cx - tentW / 2, cy - tentH / 2, tentW, tentH, 6);
    g.fill();
    g.strokeStyle = '#7dd3fc';
    g.lineWidth = 2.4;
    g.stroke();
    g.fillStyle = '#e2e8f0';
    g.fillRect(cx - tentW * 0.3, cy - tentH / 2 + 4, tentW * 0.6, 5);
  } else {
    // 戶外指揮帳篷（帶四隅營繩柱）
    g.fillStyle = 'rgba(14,116,144,.22)';
    scRR(g, cx - tentW / 2, cy - tentH / 2, tentW, tentH, 10);
    g.fill();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2;
    g.stroke();
  }

  const tbW = tentW * 0.56,
    tbH = tentH * 0.46;
  g.fillStyle = '#142030';
  scRR(g, cx - tbW / 2, cy - tbH / 2, tbW, tbH, 6);
  g.fill();
  g.strokeStyle = 'rgba(56,189,248,.65)';
  g.lineWidth = 1.4;
  g.stroke();

  const mW = tbW - 24,
    mH = tbH - 22;
  g.fillStyle = '#0c141d';
  g.fillRect(cx - mW / 2, cy - mH / 2, mW, mH);
  Bs.forEach((B, i) => {
    const sw = mW / Math.max(1, Bs.length) - 4;
    const sx = cx - mW / 2 + 2 + i * (sw + 4);
    const fire = tacSecFire(B) >= 0.04;
    g.fillStyle = B.done ? 'rgba(16,185,129,.35)' : fire ? 'rgba(239,68,68,.38)' : 'rgba(56,189,248,.25)';
    g.fillRect(sx, cy - mH / 2 + 4, sw, mH - 8);
    g.fillStyle = '#f8fafc';
    g.font = '700 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String.fromCharCode(65 + i) + '區', sx + sw / 2, cy);
  });

  tacHistDrawPerson2D(g, cx, cy - tbH / 2 - 16, '#f59e0b', '#fef08a', Math.PI / 2);
  g.fillStyle = '#fde68a';
  g.font = '700 10.5px ' + FONT;
  g.textAlign = 'center';
  g.fillText('總指揮官', cx, cy - tbH / 2 - 30);

  const roles = [
    { rk: 'safety', rnm: '安全官', rx: cx - tbW / 2 - 38, ry: cy - 26, rcol: '#facc15' },
    { rk: 'water', rnm: '水源組長', rx: cx - tbW / 2 - 38, ry: cy + 28, rcol: '#38bdf8' },
    { rk: 'search', rnm: '搜索組長', rx: cx + tbW / 2 + 38, ry: cy - 26, rcol: '#fb923c' },
    { rk: 'ems', rnm: '救護組長', rx: cx + tbW / 2 + 38, ry: cy + 28, rcol: '#34d399' },
  ];
  for (const { rk, rnm, rx, ry, rcol } of roles) {
    const on = Bs.some((B) => B.role && B.role[rk]);
    g.fillStyle = on ? 'rgba(30,58,74,.92)' : 'rgba(15,23,42,.72)';
    scRR(g, rx - 30, ry - 20, 60, 40, 6);
    g.fill();
    g.strokeStyle = on ? rcol : 'rgba(148,163,184,.38)';
    g.lineWidth = on ? 1.8 : 1;
    if (!on) g.setLineDash([4, 3]);
    g.stroke();
    g.setLineDash([]);
    if (on) tacHistDrawPerson2D(g, rx, ry - 5, '#1e3a5f', rcol, rx < cx ? 0 : Math.PI);
    g.fillStyle = on ? '#f8fafc' : '#94a3b8';
    g.font = '600 9.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(on ? rnm : '+ ' + rnm, rx, ry + 11);
    TAC.hits.push({ t: 'hstn_role', role: rk, x: rx - 30, y: ry - 20, w: 60, h: 40 });
  }

  // 移動發電機與無線電中繼天線（帶訊號波紋）
  const genX = ax + 34,
    genY = ay + ah - 32;
  g.fillStyle = '#b45309';
  scRR(g, genX - 14, genY - 9, 28, 18, 3);
  g.fill();
  g.strokeStyle = '#fbbf24';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#fde68a';
  g.font = '700 8px ' + FONT;
  g.textAlign = 'center';
  g.fillText('⚡發電', genX, genY);
  const antX = ax + 34,
    antY = ay + 48;
  const rfR = 8 + ((T * 14) % 16);
  g.strokeStyle = 'rgba(56,189,248,' + (0.45 * (1 - (rfR - 8) / 16)).toFixed(2) + ')';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(antX, antY, rfR, 0, TAU);
  g.stroke();
  g.fillStyle = '#38bdf8';
  g.beginPath();
  g.arc(antX, antY, 3.5, 0, TAU);
  g.fill();
  g.restore();
}

/** 站點視圖：treat 站 */
function tacHistStnTreat(g, W, H, inc, T, X) {
  const { HS, stnKey, sp, V0, Mm, VS } = X;
  // ===== 醫療站①／第二醫療站② 2D 俯視圖（純患者＋照護者俯視動態＋門口二次檢傷官；整理患者卡移至右側面板） =====
  const M = HS.med;
  const isBay2 = stnKey === 'treat2';
  const isClinic = sp.ty === 'clinic';
  const isIndoor = !!sp.indoor;
  // 醫療站實際佔地（貼近大門）：門口檢傷 6 m＋紅黃綠三區＋後送官區 7 m，總寬至多 52 m、深至多 22 m
  const fw = Math.min(VS.aw - Mm(2), Mm(52)),
    fh = Math.min(VS.ah - Mm(2), Mm(22));
  const ax = VS.ax + (VS.aw - fw) / 2,
    ay = VS.ay + VS.ah - fh - Mm(1),
    aw = fw,
    ah = fh;
  if (!isIndoor) {
    // 戶外醫療帳篷群地坪
    g.fillStyle = 'rgba(15,23,42,.45)';
    g.fillRect(ax - Mm(0.5), ay - Mm(0.5), aw + Mm(1), ah + Mm(1));
  }
  const padIn = Math.max(3, Mm(0.6));
  const triW = Math.max(64, Mm(6));
  const bayW = Math.max(80, Mm(7));
  const midX = ax + padIn + triW + Math.max(4, Mm(0.8));
  const midW = aw - padIn * 2 - triW - bayW - Math.max(8, Mm(1.6));
  const zoneGap = Math.max(4, Mm(0.8));
  const zoneW = (midW - zoneGap * 2) / 3;
  const zoneTop = ay + Math.max(4, Mm(0.6));
  const zoneH = ah - Math.max(8, Mm(1.2));
  // 行軍床／擔架：2.0 m × 0.75 m，床間走道 0.9 m、排距 1.1 m
  const cotW = Math.max(16, Mm(2)),
    cotH = Math.max(6, Mm(0.75)),
    cotGX = Math.max(3, Mm(0.9)),
    cotGY = Math.max(4, Mm(1.1)),
    hdrIn = 28;

  g.save();
  // 1) 左側入口：門口二次檢傷官（Secondary Triage Gate）
  const tx = ax + padIn;
  g.fillStyle = isClinic ? 'rgba(30,58,84,.72)' : 'rgba(15,23,42,.86)';
  scRR(g, tx, zoneTop, triW, zoneH, 8);
  g.fill();
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 1.5;
  g.stroke();

  g.fillStyle = '#bae6fd';
  g.font = '700 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('🚪 門口二次檢傷', tx + triW / 2, zoneTop + 14);

  // 檢傷台與二次檢傷官
  g.fillStyle = '#0c4a6e';
  scRR(g, tx + 10, zoneTop + 28, triW - 20, 14, 3);
  g.fill();
  tacHistDrawPerson2D(g, tx + triW / 2, zoneTop + 50, '#0284c7', '#fde047', -Math.PI / 2);
  g.fillStyle = '#fde68a';
  g.font = '600 9px ' + FONT;
  g.fillText('檢傷官 (已分流 ' + M.triOfficer.done + ')', tx + triW / 2, zoneTop + 65, triW - 8);

  // 門口排隊等待二次檢傷之擔架俯視
  const inW = Math.min(triW - 8, cotW);
  const intakeShow = M.intake.slice(0, Math.max(2, Math.floor((zoneH - 80) / (cotH + cotGY + 3))));
  intakeShow.forEach((p, idx) => {
    const py = zoneTop + 74 + idx * (cotH + cotGY + 3);
    const col = p.sev === 'red' ? '#f87171' : p.sev === 'yellow' ? '#fbbf24' : '#34d399';
    tacHistDrawBed2D(g, tx + (triW - inW) / 2, py, inW, cotH, p, col, isClinic, false, T);
    g.fillStyle = '#38bdf8';
    g.fillRect(tx + (triW - inW) / 2, py + cotH + 1, Math.max(2, inW * (p.triProg || 0)), 2);
  });
  if (!intakeShow.length) {
    g.fillStyle = '#64748b';
    g.font = '9px ' + FONT;
    g.fillText('入口暢通待接傷患', tx + triW / 2, zoneTop + 108, triW - 8);
  }
  // 若未設家屬等候區且闖入風險高，門口外畫焦急家屬警示
  if (HS.family && HS.family.intrusionRisk > 0.45) {
    g.fillStyle = '#fca5a5';
    g.font = '700 9px ' + FONT;
    g.fillText('⚠ 家屬聚集入口', tx + triW / 2, zoneTop + zoneH - 12, triW - 6);
  }

  // 2) 中央：紅／黃／綠區純患者＋照護者 2D 俯視（依診所隔間／室內行軍床／戶外帳篷做差分）
  const zones = [
    ['red', '🔴 紅區', 'rgba(220,38,38,.16)', '#f87171', '#fca5a5'],
    ['yellow', '🟡 黃區', 'rgba(217,119,6,.15)', '#fbbf24', '#fde68a'],
    ['green', '🟢 綠區', 'rgba(16,185,129,.14)', '#34d399', '#a7f3d0'],
  ];
  zones.forEach(([sev, lbl, bg, bd, helCol], zi) => {
    const zx = midX + zi * (zoneW + zoneGap);
    const list = M.queue.filter((p) => p.sev === sev);
    const isActiveTab = M.medTab === sev;

    g.fillStyle = bg;
    scRR(g, zx, zoneTop, zoneW, zoneH, isClinic ? 3 : 8);
    g.fill();
    g.strokeStyle = isActiveTab ? '#f8fafc' : bd;
    g.lineWidth = isActiveTab ? 2 : 1.4;
    g.stroke();

    // 場地差分特徵：診所隔簾線 vs 戶外帳篷頂角柱
    if (isClinic) {
      g.strokeStyle = 'rgba(226,232,240,.22)';
      g.lineWidth = 1;
      g.setLineDash([3, 3]);
      g.beginPath();
      g.moveTo(zx + 6, zoneTop + zoneH * 0.5);
      g.lineTo(zx + zoneW - 6, zoneTop + zoneH * 0.5);
      g.stroke();
      g.setLineDash([]);
    } else if (!isIndoor) {
      // 戶外檢傷帳篷四角營柱與頂篷線
      g.fillStyle = bd;
      for (const [cxp, cyp] of [
        [zx + 5, zoneTop + 5],
        [zx + zoneW - 5, zoneTop + 5],
        [zx + 5, zoneTop + zoneH - 5],
        [zx + zoneW - 5, zoneTop + zoneH - 5],
      ]) {
        g.beginPath();
        g.arc(cxp, cyp, 2.5, 0, TAU);
        g.fill();
      }
    }

    // 區名與人數
    g.fillStyle = '#f8fafc';
    g.font = '700 10.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(lbl + ' (' + list.length + ')', zx + 8, zoneTop + 14, zoneW - 14);

    // 該區醫療官站位
    tacHistDrawPerson2D(g, zx + zoneW - 16, zoneTop + 15, '#1e3a8a', helCol, Math.PI);

    // 繪製純 2D 俯視病床／擔架網格（無冗餘文字，點擊床位可直接於右側面板查看該患者）
    const bedW = cotW,
      bedH = cotH;
    const cols = Math.max(1, Math.floor((zoneW - cotGX) / (bedW + cotGX)));
    const rows = Math.max(1, Math.floor((zoneH - hdrIn - 6) / (bedH + cotGY)));
    const slots = Math.max(list.length ? Math.min(cols * rows, Math.max(4, list.length)) : 4, Math.min(6, cols * rows));
    for (let idx = 0; idx < Math.min(cols * rows, slots); idx++) {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const bx = zx + cotGX + col * (bedW + cotGX);
      const by = zoneTop + hdrIn + row * (bedH + cotGY);
      const p = list[idx] || null;
      tacHistDrawBed2D(g, bx, by, bedW, bedH, p, bd, isClinic, !!(p && M.selPid === p.id), T);
      if (p) {
        TAC.hits.push({ t: 'hstn_pat', pid: p.id, sev, x: bx, y: by, w: bedW, h: bedH });
      }
    }

    // 志工醫療輔助人員俯視
    const volMed = HS.vol && HS.vol.asg ? HS.vol.asg.med || 0 : 0;
    if (volMed > zi) {
      const vx = zx + 18 + Math.sin(T * 1.5 + zi) * 6;
      tacHistDrawVol2D(g, vx, zoneTop + zoneH - 14, 'med', -Math.PI / 2);
    }
  });

  // 3) 右側：後送官＋救護車裝載車道
  const bx = ax + aw - padIn - bayW;
  g.fillStyle = 'rgba(15,23,42,.88)';
  scRR(g, bx, zoneTop, bayW, zoneH, 8);
  g.fill();
  g.strokeStyle = '#34d399';
  g.lineWidth = 1.4;
  g.setLineDash([6, 4]);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#6ee7b7';
  g.font = '700 10px ' + FONT;
  g.textAlign = 'center';
  g.fillText(isBay2 ? '🚑 後送裝載道②' : '🚑 後送裝載道①', bx + bayW / 2, zoneTop + 14);
  tacHistDrawPerson2D(g, bx + 16, zoneTop + 34, '#0369a1', '#f8fafc', 0);
  g.fillStyle = '#7dd3fc';
  g.font = '600 8.5px ' + FONT;
  g.fillText('後送官', bx + 46, zoneTop + 34);

  const ambs = typeof tacHistTransportAmbs === 'function' ? tacHistTransportAmbs(inc) : [];
  const showAmbs = ambs
    .filter((u) => (u.load || 0) > 0)
    .concat(ambs.filter((u) => !((u.load || 0) > 0)))
    .slice(0, 3);
  // 救護車停在大門前紅線裝載區（路邊車道，真實車長），裝載中開啟後門
  const curbY = V0.ay + V0.ah + Mm(3) + Mm(1.25),
    gateX = V0.ax + V0.aw / 2;
  showAmbs.forEach((u, ai) => {
    const loading = (u.load || 0) > 0;
    const d = typeof tacVehDim === 'function' ? tacVehDim(u.code, TAC_HIST_PPM, 0, u) : [Mm(6), Mm(2.3)];
    const vx = gateX + (ai - 1) * Mm(7.6);
    if (typeof tacVeh === 'function') {
      g.save();
      g.translate(vx, curbY);
      tacVeh(g, u, T, d[0], d[1], 0);
      if (loading && typeof tacAmbDoors === 'function') tacAmbDoors(g, u, d[0], d[1], 1, 'all');
      g.restore();
    }
    g.fillStyle = loading ? '#fde68a' : '#e2e8f0';
    g.font = '700 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(u.cs, vx, curbY + d[1] / 2 + 2);
    // 後送官區排程清單
    g.fillStyle = loading ? '#fde68a' : '#cbd5e1';
    g.font = '600 9.5px ' + FONT;
    g.textBaseline = 'middle';
    g.fillText(u.cs + (loading ? ' 裝載中' : ' 待命'), bx + bayW / 2, zoneTop + 58 + ai * 16, bayW - 8);
  });
  g.fillStyle = '#64748b';
  g.font = '9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(
    showAmbs.length ? '↓ 門前紅線區裝載' : '無可用 91/95',
    bx + bayW / 2,
    zoneTop + 58 + showAmbs.length * 16 + 4,
    bayW - 8,
  );
  // 醫材補給推車搬運志工於底部通道往返
  if (
    typeof tacHistDrawHaulVolunteer === 'function' &&
    ((HS.vol && HS.vol.asg && HS.vol.asg.haul > 0) || (HS.logi && HS.logi.med > 20))
  ) {
    const cyc = (T * 0.22) % 2;
    const back = cyc >= 1;
    const f = back ? 2 - cyc : cyc;
    const vx = midX + 20 + f * Math.max(40, midW - 40);
    const vy = ay + ah - 11;
    tacHistDrawHaulVolunteer(g, vx, vy, back ? Math.PI : 0, 'med', back, false, T, 1.3);
  }
  g.restore();
}

/** 站點視圖：rehab 站 */
function tacHistStnRehab(g, W, H, inc, T, X) {
  const { HS, sp, hdrH, botAreaY, Mm, Bs, VS } = X;
  // ===== 後勤照護區（依場地 shop / hall / park / outdoor 差分設施＋人員編組進出動畫） =====
  // 實體設施（真實比例）＋站務資訊面板（固定字級）
  const P0 = tacHistPanelRect(W, hdrH, botAreaY, 520, 330);
  {
    const wmF = tacHistFitW(16, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, P0, wpx, hpx);
    tacHistDrawModule(g, 'rehab', mx, my, wmF, T, Bs[0]);
  }
  const P1 = tacHistDrawPanelBg(g, P0, '🥤 後勤照護區輪休狀態');
  const ax = P1.x,
    ay = P1.y,
    aw = P1.w,
    ah = P1.h;
  g.save();
  const cx = ax + aw / 2,
    cy = ay + ah / 2;
  const canW = Math.min(aw * 0.8, 460),
    canH = Math.min(ah * 0.74, 260);
  const isShop = sp.ty === 'shop';
  const isPark = sp.ty === 'park';

  // 主照護空間外框（友善店家門市／公園涼亭／活動中心大廳／戶外降溫棚）
  g.fillStyle = isShop ? 'rgba(217,119,6,.14)' : isPark ? 'rgba(34,197,94,.16)' : 'rgba(16,185,129,.14)';
  scRR(g, cx - canW / 2, cy - canH / 2, canW, canH, isShop ? 4 : isPark ? 16 : 10);
  g.fill();
  g.strokeStyle = isShop ? '#f59e0b' : '#34d399';
  g.lineWidth = 2;
  g.stroke();

  // 場地專屬設備
  if (isShop) {
    // 超商冷藏飲料櫃＋收銀櫃檯
    g.fillStyle = '#0c4a6e';
    scRR(g, cx - canW / 2 + 12, cy - canH / 2 + 12, canW - 24, 24, 3);
    g.fill();
    g.fillStyle = '#bae6fd';
    g.font = '700 10.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('🧊 友善店家冷藏飲品櫃與空調座位區（補水 ' + Math.round(HS.logi.rehab) + '%）', cx, cy - canH / 2 + 24);
  } else {
    // 旋轉降溫水霧風扇 x2
    for (const fx of [cx - canW / 2 + 28, cx + canW / 2 - 28]) {
      const fy = cy - canH / 2 + 28;
      g.save();
      g.translate(fx, fy);
      g.fillStyle = 'rgba(56,189,248,.18)';
      g.beginPath();
      g.arc(0, 0, 17, 0, TAU);
      g.fill();
      g.rotate(T * 7);
      g.strokeStyle = '#7dd3fc';
      g.lineWidth = 2.4;
      for (let b = 0; b < 3; b++) {
        g.rotate(TAU / 3);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(11, 0);
        g.stroke();
      }
      g.restore();
    }
    g.fillStyle = '#1e3a4a';
    scRR(g, cx - 105, cy - canH / 2 + 14, 210, 26, 5);
    g.fill();
    g.fillStyle = '#a7f3d0';
    g.font = '700 10.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const titleTxt = isPark
      ? '🌳 公園涼亭飲水補給站（' + Math.round(HS.logi.rehab) + '%）'
      : sp.indoor
        ? '❄ 室內空調飲水輪休區（' + Math.round(HS.logi.rehab) + '%）'
        : '🥤 降溫水霧與電解質補給（' + Math.round(HS.logi.rehab) + '%）';
    g.fillText(titleTxt, cx, cy - canH / 2 + 27);
  }

  // 繪製固定休整座位（桌椅／長凳）與正在進場／休息／退場歸隊的小組動態
  const logs = HS.rehabLog || [];
  const chairs = 8;
  const cols = 4;
  const gapX = (canW - 60) / cols;
  const entryX = cx;
  const entryY = cy + canH / 2 + 12;

  for (let i = 0; i < chairs; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const sx = cx - canW / 2 + 30 + gapX * (c + 0.5);
    const sy = cy - 18 + r * 66;
    g.fillStyle = isShop ? 'rgba(51,38,30,.88)' : 'rgba(15,23,42,.82)';
    scRR(g, sx - 30, sy - 20, 60, 44, isShop ? 3 : 6);
    g.fill();
    g.strokeStyle = isShop ? 'rgba(245,158,11,.4)' : 'rgba(52,211,153,.4)';
    g.lineWidth = 1;
    g.stroke();

    const rec = logs[i];
    if (rec) {
      let px = sx,
        py = sy - 4;
      if (rec.st === 'in') {
        px = entryX + (sx - entryX) * rec.p;
        py = entryY + (sy - 4 - entryY) * rec.p;
      } else if (rec.st === 'out') {
        px = sx + (entryX - sx) * rec.p;
        py = sy - 4 + (entryY - (sy - 4)) * rec.p;
      }
      tacHistDrawPerson2D(g, px, py, '#334155', '#fbbf24', rec.st === 'out' ? Math.PI / 2 : -Math.PI / 2);
      g.fillStyle = '#f1f5f9';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.fillText(rec.cs + (rec.st === 'in' ? ' 進入' : rec.st === 'out' ? ' 歸隊' : ''), sx, sy + 12, 56);
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.fillRect(sx - 20, sy + 18, 40, 3);
      g.fillStyle = rec.fat > 0.6 ? '#ef4444' : '#34d399';
      g.fillRect(sx - 20, sy + 18, 40 * Math.min(1, rec.fat), 3);
    } else {
      g.fillStyle = '#64748b';
      g.font = '9.5px ' + FONT;
      g.textAlign = 'center';
      g.fillText(isShop ? '空座位' : isPark ? '空長凳' : '空休位', sx, sy + 4);
    }
  }
  // 飲水桶補給架＋搬運志工推車送水進照護區
  if (typeof tacHistDrawHaulVolunteer === 'function') {
    const cyc = (T * 0.2) % 2;
    const back = cyc >= 1;
    const f = back ? 2 - cyc : cyc;
    const vx = cx - canW * 0.36 + f * (canW * 0.72);
    const vy = cy + canH / 2 - 12;
    tacHistDrawHaulVolunteer(g, vx, vy, back ? Math.PI : 0, 'rehab', back, false, T, 2.7);
  }
  // 入口編組報到標示
  g.fillStyle = '#6ee7b7';
  g.font = '600 9.5px ' + FONT;
  g.textAlign = 'center';
  g.fillText('▲ 編組輪休出入口（退勤降溫 → 恢復歸隊）', cx, cy + canH / 2 + 12);
  g.restore();
}

/** 站點視圖：stage 站 */
function tacHistStnStage(g, W, H, inc, T, X) {
  const { HS, sp, ppm, V0, Mm, Bs, VS } = X;
  // ===== 待命集結區 =====
  // 操場／草地／廣場：車輛找空地自由停放（不另鋪柏油劃線）；停車場：沿用既有白線車格，大型車跨兩格
  const staged = tacHistStageUnits(inc);
  const V = HS.vol || { total: 0, pool: 0, asg: { haul: 0, med: 0, rehab: 0, family: 0 } };
  const lined = sp.ty === 'parking';
  const topPad = 30 + Mm(VS.resM || 0);
  g.save();
  g.fillStyle = '#fde68a';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(
    (lined ? '🅿 停車場既有車格' : '🅿 空地自由停放') + '（點擊車輛立即投入最缺兵力分區）',
    VS.ax + 10,
    VS.ay + topPad - 12,
    VS.aw - 20,
  );
  const ckH = Math.min(VS.ah * 0.3, Mm(Math.min(12, (VS.aw / ppm) * 0.32) * (54 / 84)) + Mm(3));
  const R = { ax: VS.ax + Mm(1), ay: VS.ay + topPad, aw: VS.aw - Mm(2), ah: VS.ah - topPad - ckH - Mm(1) };
  const gate = { x: V0.ax + V0.aw / 2, y: V0.ay + V0.ah };
  const shown = lined
    ? tacHistDrawStagingLined(g, R, staged, T, ppm, true)
    : tacHistDrawStagingLoose(g, R, staged, T, ppm, gate, true);
  if (staged.length > shown) {
    g.fillStyle = '#fbbf24';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'right';
    g.fillText('另有 ' + (staged.length - shown) + ' 車於場外路邊待命', VS.ax + VS.aw - 10, VS.ay + topPad - 12);
  }
  if (!staged.length) {
    g.fillStyle = '#94a3b8';
    g.font = '600 11px ' + FONT;
    g.textAlign = 'center';
    g.fillText('目前無待命車輛（新到場車輛將先進入此處集結）', R.ax + R.aw / 2, R.ay + R.ah / 2);
  }
  // 志工報到站（制式模組＋排隊志工）與統計
  const ck = tacHistDrawVolCheckin(g, VS, V, T, Bs[0], ppm);
  const info =
    '🦺 志工報到 ' +
    V.total +
    ' 名 · 待命 ' +
    V.pool +
    ' · 輜重 ' +
    V.asg.haul +
    ' · 醫療 ' +
    V.asg.med +
    ' · 照護 ' +
    V.asg.rehab +
    ' · 家屬 ' +
    V.asg.family;
  g.font = '700 10px ' + FONT;
  const iw = Math.min(VS.aw - 12, g.measureText(info).width + 14);
  const ix = Math.max(VS.ax + 6, ck.x + ck.w - iw);
  g.fillStyle = 'rgba(6,78,59,.9)';
  scRR(g, ix, ck.y - 22, iw, 18, 4);
  g.fill();
  g.fillStyle = '#a7f3d0';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(info, ix + 7, ck.y - 13, iw - 12);
  g.restore();
}
