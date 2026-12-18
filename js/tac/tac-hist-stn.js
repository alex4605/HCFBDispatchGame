// @ts-check
// 歷史性案件站點 2D 視圖主繪製與場內點擊操作
'use strict';
// 進入某已設置站點的專屬 2D 俯視圖
function tacHistOpenStation(inc, stnKey) {
  const H = tacHistEnsure(inc);
  if (!H) return false;
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const sp = typeof tacHistSpaceOf === 'function' ? tacHistSpaceOf(inc, stnKey) : null;
  if (!sp) {
    const meta = typeof tacHistStnMeta === 'function' ? tacHistStnMeta(stnKey) : null;
    msg = '請先將「' + (meta ? meta.n : stnKey) + '」拖放至周邊空間，再進入 2D 視圖';
    return false;
  }
  H.view = 'stn';
  H.stnView = stnKey;
  TAC.sq = null;
  TAC.ms = [];
  TAC.ord = null;
  TAC.pin = null;
  TAC.hov = null;
  tTopH = tWarnH = tSideH = tBotH = '';
  return true;
}

// ===== 站點專屬 2D 俯視圖主繪製函式 =====
function tacHistDrawStationView(g, W, H, inc, T) {
  const HS = tacHistEnsure(inc);
  if (!HS) return;
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const stnKey = HS.stnView || 'icp';
  const meta = tacHistStnMeta(stnKey) || { k: stnKey, ic: '🏛', n: '站點視圖', col: '#38bdf8' };
  const sp = tacHistSpaceOf(inc, stnKey);
  TAC.hits = [];

  g.fillStyle = '#0b1118';
  g.fillRect(0, 0, W, H);

  // 頂部導覽列幾何
  const hdrH = 44;
  const pad = 14;
  const radioH = 22;
  const botAreaY = H - radioH - 8;

  // 主 2D 場地矩形：依場地真實尺寸（公尺）取最大可容比例尺，場地維持真實長寬比置中；
  // 四周保留至少一段人行道＋鄰房，南側（大門）保留人行道與聯外道路可視帶
  const vm = (sp && TAC_HIST_VENUE_M[sp.ty]) || [60, 40];
  // 兩側與後方各保留：人行道 3 m＋巷道 6 m＋鄰房 8 m；南側保留人行道 3 m＋半條聯外道路 7 m
  const ppm = Math.max(1, Math.min((W - 8) / (vm[0] + 34), (botAreaY - hdrH - 4) / (vm[1] + 3 + 6 + 8 + 3 + 7)));
  TAC_HIST_PPM = ppm;
  const aw = vm[0] * ppm,
    ah = vm[1] * ppm;
  const ax = (W - aw) / 2;
  const ay = Math.max(hdrH + 17 * ppm, botAreaY - 10 * ppm - ah);
  const V0 = { ax, ay, aw, ah };
  TAC_HIST_GATE = { x: ax + aw / 2, y: ay + ah };
  TAC_HIST_OUTDOOR = !!(sp && !sp.indoor);
  // 北側不可用帶（公尺）：碼頭水域＋岸緣、貨櫃堆疊、變電設備禁入區
  V0.resM = sp ? { pier: 10, containeryard: 15, substation: vm[1] * 0.32 }[sp.ty] || 0 : 0;
  const Mm = (m) => m * ppm;

  // 繪製站點外部真實都市街景（鄰近無關民宅屋頂＋前方聯外馬路＋斑馬線＋警戒巡邏車）
  if (sp) {
    tacHistDrawStnSurroundings(g, sp, W, H, hdrH, botAreaY, ax, ay, aw, ah, T);
  }

  // 頂部導覽列
  g.fillStyle = 'rgba(15,23,34,.96)';
  g.fillRect(0, 0, W, hdrH);
  g.strokeStyle = 'rgba(56,189,248,.35)';
  g.beginPath();
  g.moveTo(0, hdrH);
  g.lineTo(W, hdrH);
  g.stroke();

  const backW = 128,
    backH = 28;
  g.save();
  g.fillStyle = 'rgba(30,41,59,.96)';
  scRR(g, pad, 8, backW, backH, 6);
  g.fill();
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = '#e0f2fe';
  g.font = '700 11.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('← 返回總指揮總覽', pad + backW / 2, 22);
  g.restore();
  TAC.hits.push({ t: 'hstn_back', x: pad, y: 8, w: backW, h: backH });

  g.fillStyle = '#f8fafc';
  g.font = '700 13.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(meta.ic + ' ' + meta.n + ' · 2D 俯視作業圖', pad + backW + 14, 15);
  if (sp) {
    const need = tacHistSpacePolNeed(sp);
    const ws = tacHistWindStatus(inc, sp.side);
    const wTxt = ws === 'up' ? '上風' : ws === 'down' ? (sp.indoor ? '下風（室內抗煙）' : '⚠下風露天') : '側風';
    g.fillStyle = '#94a3b8';
    g.font = '11px ' + FONT;
    g.fillText(
      sp.ic +
        ' ' +
        sp.name +
        '（' +
        TAC_SDN[sp.side] +
        '側 · ' +
        wTxt +
        '） · 容量 ' +
        sp.stations.length +
        '/' +
        sp.size +
        ' · 曝光' +
        TAC_HIST_EXP_N[sp.exposure] +
        ' · ' +
        sp.exits +
        '出口 · 警力 ' +
        sp.police +
        '/' +
        need,
      pad + backW + 14,
      32,
      W - pad * 2 - backW - 18,
    );
  }

  if (!sp) {
    g.fillStyle = '#94a3b8';
    g.font = '600 14px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('此站點目前尚未設置，請返回總指揮總覽拖放至周邊空間', W / 2, H / 2);
    return;
  }

  tacHistDrawSpaceShell(g, sp, ax, ay, aw, ah, T);

  const Bs = tacHistBoards(inc);

  // 同空間共駐：切分作業分區，本站使用自己的分區 VS，其他站以淡化實景呈現
  const slots = tacHistCoSlots(sp, V0, ppm);
  const VS = (slots && slots[stnKey]) || V0;
  if (slots) {
    tacHistDrawCoDividers(g, slots, ppm);
    for (const k of slots._order) if (k !== stnKey) tacHistDrawCoGhost(g, k, slots[k], inc, T, Bs[0], ppm, sp);
    // 本站分區外框
    g.save();
    g.strokeStyle = meta.col || '#38bdf8';
    g.lineWidth = 1.5;
    g.setLineDash([6, 4]);
    g.strokeRect(VS.ax + 1, VS.ay + 1, VS.aw - 2, VS.ah - 2);
    g.setLineDash([]);
    g.restore();
    if (stnKey === 'lz' && (VS.wm < 45 || VS.hm < 45)) {
      g.save();
      g.fillStyle = 'rgba(127,29,29,.9)';
      scRR(g, VS.ax + 6, VS.ay + VS.ah - 30, VS.aw - 12, 22, 4);
      g.fill();
      g.fillStyle = '#fecaca';
      g.font = '700 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(
        '⚠ 分區僅 ' + Math.round(VS.wm) + '×' + Math.round(VS.hm) + ' m，不足 45 m 安全區：旋翼下洗恐吹動鄰區帳篷',
        VS.ax + VS.aw / 2,
        VS.ay + VS.ah - 19,
        VS.aw - 20,
      );
      g.restore();
    }
  }

  if (stnKey === 'icp') {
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
  } else if (stnKey === 'treat' || stnKey === 'treat2') {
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
      const slots = Math.max(
        list.length ? Math.min(cols * rows, Math.max(4, list.length)) : 4,
        Math.min(6, cols * rows),
      );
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
  } else if (stnKey === 'rehab') {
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
      g.fillText(
        '🧊 友善店家冷藏飲品櫃與空調座位區（補水 ' + Math.round(HS.logi.rehab) + '%）',
        cx,
        cy - canH / 2 + 24,
      );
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
  } else if (stnKey === 'stage') {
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
  } else if (stnKey === 'media') {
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
  } else if (stnKey === 'morgue') {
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
  } else if (stnKey === 'air') {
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
  } else if (stnKey === 'family') {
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
            tacStnMan(
              g,
              x,
              y,
              -Math.PI / 2,
              ['#334155', '#7c2d12', '#1e3a5f', '#365314'][(r + c) % 4],
              '#e0b48a',
              '',
              T,
            );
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
  } else if (stnKey === 'lz') {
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

  // 站點視圖底部即時無線電 Chatter 條
  const rY = H - radioH - 6;
  const lastC = HS.chatter && HS.chatter.last;
  const rText = lastC ? '📻 [' + lastC.cs + '] ' + lastC.s : '📻 [總指揮站] 各站點與作業區無線電通聯正常';
  g.save();
  g.fillStyle = 'rgba(15,23,34,.92)';
  scRR(g, pad, rY, W - pad * 2, radioH, 5);
  g.fill();
  g.strokeStyle = 'rgba(56,189,248,.28)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#bae6fd';
  g.font = '600 10.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(rText, pad + 10, rY + radioH / 2, W - pad * 2 - 20);
  g.restore();
}

// ===== 站點 2D 視圖畫布點擊處理 =====
function tacHistStnCanvasClick(inc, hit) {
  if (!hit || !inc) return false;
  const H = tacHistEnsure(inc);
  if (!H) return false;
  if (hit.t === 'hstn_back') {
    tacHistOpenOverview(inc);
    tacUI();
    return true;
  }
  if (hit.t === 'hstn_co') {
    if (tacHistOpenStation(inc, hit.k)) tacUI();
    return true;
  }
  if (hit.t === 'hstn_pat') {
    if (H.med) {
      H.med.selPid = hit.pid;
      if (hit.sev) H.med.medTab = hit.sev;
      msg = '已選取傷患 #' + hit.pid + '（請於右側醫療官／後送官面板操作穩傷、併車與排程）';
    }
    tSideH = '';
    tacUI();
    return true;
  }
  if (hit.t === 'hstn_role') {
    tacHistToggleRoleAll(inc, hit.role);
    tacUI();
    return true;
  }
  if (hit.t === 'hstn_stg') {
    const u = S.units.find((x) => x.id === hit.uid && x.inc === inc.id);
    if (u) {
      const idx = tacHistPickBestSec(inc, u);
      tacHistSendFromStage(inc, u.id, idx);
      tacUI();
    }
    return true;
  }
  if (hit.t === 'hstn_fam') {
    if (typeof tacHistFamilyProcess === 'function') tacHistFamilyProcess(inc);
    tacUI();
    return true;
  }
  return false;
}

// 戰區全域切換某 ICS 幕僚
function tacHistToggleRoleAll(inc, roleKey) {
  const Bs = tacHistBoards(inc);
  if (!Bs.length) return false;
  const cur = Bs.some((B) => B.role && B.role[roleKey]);
  const nxt = !cur;
  let ok = false;
  for (const B of Bs) {
    if (!B.st || !B.st.icp) continue;
    if (nxt) {
      if (B.staffOff) delete B.staffOff[roleKey];
      tacRoleSet(inc, B, roleKey, true);
      if (B.role && B.role[roleKey]) ok = true;
    } else {
      (B.staffOff || (B.staffOff = {}))[roleKey] = 1;
      tacRoleSet(inc, B, roleKey, false);
      ok = true;
    }
  }
  tSideH = tBotH = '';
  return ok;
}

// 照護區一鍵召回所有疲勞過高且空閒的小組至屋外休整
function tacHistRecallFatigued(inc) {
  const Bs = tacHistBoards(inc);
  let n = 0;
  for (const B of Bs) {
    for (const q of B.sq) {
      if (!q.down && !q.carry && tacIn(q) && q.fat >= 0.55) {
        if (tacOrder(inc, q, 'exit', -1, 0, true)) n++;
      }
    }
  }
  msg = n ? '已令 ' + n + ' 組疲勞小組退勤前往後勤照護區降溫休整' : '目前室內無疲勞超過 55% 之小組需立即退勤';
  if (n) radio(inc, '後勤照護區', '已通知 ' + n + ' 組高疲勞人員退勤至後勤照護區補水降溫。');
  tSideH = '';
  return n;
}
