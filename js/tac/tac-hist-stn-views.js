// 歷史火場：站點 2D 俯視圖（指揮站、醫療站、後勤照護、待命集結；其餘在 tac-hist-stn-views-support.js。自 tac-hist-stn.js 拆出）
'use strict';

/** 站點視圖：icp 站 */
function tacHistStnIcp(g, W, H, inc, T, X) {
  const { Mm, Bs, VS } = X;
  {
    const wmF = tacHistFitW(16, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, hpx);
    tacHistDrawModule(g, 'icp', mx, my, wmF, T, Bs[0]);
    const cvP = tacSecRaw(inc).find((u) => u.st === 'work' && (u.code === '41' || u.code === '指'));
    if (cvP) {
      const d = tacVehDim(cvP.code, TAC_HIST_PPM, 0, cvP);
      const vx = mx + wpx / 2 + Mm(2) + d[1] / 2;
      g.save();
      g.translate(vx, my);
      g.rotate(-Math.PI / 2);
      tacHistVeh(g, cvP, T, d);
      g.restore();
      g.fillStyle = '#e2e8f0';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(cvP.cs, vx, my + d[0] / 2 + 3);
    }
  }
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
  tacTxtFit(g, '檢傷官 (已分流 ' + M.triOfficer.done + ')', tx + triW / 2, zoneTop + 65, triW - 8);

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
    tacTxtFit(g, '入口暢通待接傷患', tx + triW / 2, zoneTop + 108, triW - 8);
  }
  // 若未設家屬等候區且闖入風險高，門口外畫焦急家屬警示
  if (HS.family && HS.family.intrusionRisk > 0.45) {
    g.fillStyle = '#fca5a5';
    g.font = '700 9px ' + FONT;
    tacTxtFit(g, '⚠ 家屬聚集入口', tx + triW / 2, zoneTop + zoneH - 12, triW - 6);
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
    tacTxtFit(g, lbl + ' (' + list.length + ')', zx + 8, zoneTop + 14, zoneW - 14);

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

  const ambs = tacHistTransportAmbs(inc);
  const showAmbs = ambs
    .filter((u) => (u.load || 0) > 0)
    .concat(ambs.filter((u) => !((u.load || 0) > 0)))
    .slice(0, 3);
  // 救護車停在大門前紅線裝載區（路邊車道，真實車長），裝載中開啟後門
  const curbY = V0.ay + V0.ah + Mm(3) + Mm(1.25),
    gateX = V0.ax + V0.aw / 2;
  showAmbs.forEach((u, ai) => {
    const loading = (u.load || 0) > 0;
    const d = tacVehDim(u.code, TAC_HIST_PPM, 0, u);
    const vx = gateX + (ai - 1) * Mm(7.6);
    g.save();
    g.translate(vx, curbY);
    tacVehOut(g, u, T, d[0], d[1], 0);
    if (loading) tacAmbDoors(g, u, d[0], d[1], 1, 'all');
    g.restore();
    g.fillStyle = loading ? '#fde68a' : '#e2e8f0';
    g.font = '700 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(u.cs, vx, curbY + d[1] / 2 + 2);
    // 後送官區排程清單
    g.fillStyle = loading ? '#fde68a' : '#cbd5e1';
    g.font = '600 9.5px ' + FONT;
    g.textBaseline = 'middle';
    tacTxtFit(g, u.cs + (loading ? ' 裝載中' : ' 待命'), bx + bayW / 2, zoneTop + 58 + ai * 16, bayW - 8);
  });
  g.fillStyle = '#64748b';
  g.font = '9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  tacTxtFit(
    g,
    showAmbs.length ? '↓ 門前紅線區裝載' : '無可用 91/95',
    bx + bayW / 2,
    zoneTop + 58 + showAmbs.length * 16 + 4,
    bayW - 8,
  );
  g.restore();
}

/** 站點視圖：rehab 站 */
function tacHistStnRehab(g, W, H, inc, T, X) {
  const { Mm, Bs, VS } = X;
  {
    const wmF = tacHistFitW(16, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, hpx);
    tacHistDrawModule(g, 'rehab', mx, my, wmF, T, Bs[0]);
  }
}

/** 站點視圖：stage 站 */
function tacHistStnStage(g, W, H, inc, T, X) {
  const { HS, sp, ppm, V0, Mm, Bs, VS } = X;
  // ===== 待命集結區 =====
  // 操場／草地／廣場：車輛找空地自由停放（不另鋪柏油劃線）；停車場：沿用既有白線車格，大型車跨兩格
  const staged = tacHistStageUnits(inc);
  const V = HS.vol || { total: 0, pool: 0, asg: { med: 0, rehab: 0, family: 0 } };
  const lined = sp.ty === 'parking';
  const topPad = 30 + Mm(VS.resM || 0);
  g.save();
  g.fillStyle = '#fde68a';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  tacTxtFit(
    g,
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
  tacTxtFit(g, info, ix + 7, ck.y - 13, iw - 12);
  g.restore();
}
