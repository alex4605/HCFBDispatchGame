// @ts-check
// 歷史性案件空間沙盤總覽主渲染與拖曳點擊互動
'use strict';
// ===== 總指揮總覽：聯外幹道＋周遭民宅＋窄化真實馬路＋中央作業區＋周邊空間與專屬地標＋動態車流與搬運志工 =====
function tacHistDrawOverview(g, W, H, inc, T) {
  const HS = tacHistEnsure(inc);
  if (!HS) return;
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const M = HS.map;
  const R = HS.routes;
  const Bs = tacHistBoards(inc);
  const staged = tacHistStageUnits(inc);
  TAC.hits = [];

  // 1) 深色都會底圖
  g.fillStyle = '#0b1118';
  g.fillRect(0, 0, W, H);

  // 手機窄畫面或橫放矮畫面：精簡標題列、不畫底部集結／輜重列（改由下方觸控 Dock 與指揮面板處理）
  const narrow = W < 600 || H < 420;
  const pad = Math.max(narrow ? 4 : 8, Math.min(16, W * 0.015));
  const hdrH = narrow ? 30 : 40;

  // 2) 計算 8x8 雙環交通街廓總覽區、無線電 Chatter 條與底部精簡 Dock（先定幾何再繪外圍城市底景）
  const nCols = typeof TAC_HIST_COLS === 'number' ? TAC_HIST_COLS : 8;
  const nRows = typeof TAC_HIST_ROWS === 'number' ? TAC_HIST_ROWS : 8;
  const radioH = 22;
  const dockH = narrow ? 0 : Math.max(70, Math.min(84, H * 0.145));
  const mapTop = hdrH + 8;
  const botAreaY = H - radioH - dockH - (narrow ? 4 : 8);
  const availH = Math.max(narrow ? 120 : 210, botAreaY - mapTop - 6);
  const availW = Math.max(narrow ? 200 : 280, W - pad * 2);
  // 略微擴大 8x8 交通圖佔比以清晰呈現雙環路網、交警指揮與四層車流，同時保留兩側聯外幹道與周遭民宅上下文
  const mapW = narrow ? availW : Math.min(availW * 0.93, Math.max(availH * 1.28, availW * 0.85));
  const mapH = availH;
  const mapX = (W - mapW) / 2;
  const mapY = mapTop;
  const cw = mapW / nCols;
  const ch = mapH / nRows;
  const G = { x: mapX, y: mapY, w: mapW, h: mapH, cw, ch };
  // 比例尺：街區道路柏油面（與 tacHistDrawStreetCell 同式）視為 12 m 寬（雙向各一車道＋路邊停車帶）
  TAC_HIST_PPM = (Math.max(15, Math.min(cw * 0.5, ch * 0.56)) + Math.max(15, Math.min(ch * 0.52, cw * 0.54))) / 2 / 12;
  HS._gridGeo = G;

  // 2.5) 繪製外部都會無關建築（民宅公寓群）與無縫延伸之聯外道路
  tacHistDrawOuterUrban(g, inc, HS, W, H, G, hdrH, botAreaY, T);

  // 周邊無關街廓壓暗，讓戰區、站點與動線浮出來
  g.fillStyle = 'rgba(8,12,18,.38)';
  g.fillRect(0, hdrH, W, H - hdrH);

  // 頂部標題橫條 + 風向羅盤（智慧配置在底列）
  g.fillStyle = 'rgba(15,23,34,.96)';
  g.fillRect(0, 0, W, hdrH);
  g.strokeStyle = 'rgba(232,163,58,.35)';
  g.beginPath();
  g.moveTo(0, hdrH);
  g.lineTo(W, hdrH);
  g.stroke();

  const compW = narrow ? 84 : 166;
  const hdrTxtW = W - compW - pad * 3;
  g.fillStyle = '#f8fafc';
  g.font = (narrow ? '700 12px ' : '700 13px ') + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(
    tacHistFit(
      g,
      narrow ? '🏛 ' + (inc.nm || KIND[inc.k].n) : '🏛 歷史性案件・8×8 交通與空間總覽  |  ' + (inc.nm || KIND[inc.k].n),
      hdrTxtW,
    ),
    pad,
    narrow ? 15 : 14,
  );

  const subCue = R.mode
    ? R.mode === 'fireIn'
      ? '🚒 繪製【消救進場道】：點選起訖道路格（或拖曳）將聯外入口連至待命集結區'
      : R.mode === 'in'
        ? '🚑 繪製【救護進場／接駁道】：點選起訖道路格（或拖曳）連至醫療站相鄰道路'
        : R.mode === 'out2'
          ? '🏥 繪製【第二醫療站②後送道】：由第二醫療站相鄰道路連至醫院方向出口'
          : '🏥 繪製【主醫療站①後送道】：由主醫療站相鄰道路連至醫院方向出口'
    : M.selStn
      ? '📍 已選站點「' + (tacHistStnMeta(M.selStn)?.n || M.selStn) + '」：請點選綠色可設周邊空間放置'
      : '拖放站點至周邊空間 · 直接點擊地圖路口可派駐交警／義交 · 雙封路案可設雙醫療站與雙後送道';
  if (!narrow) {
    g.fillStyle = R.mode ? '#7dd3fc' : M.selStn ? '#fde68a' : '#94a3b8';
    g.font = '10.5px ' + FONT;
    g.fillText(tacHistFit(g, subCue, hdrTxtW), pad, 30);
  }

  // 風向羅盤
  const B0 = Bs[0];
  if (B0 && typeof tacOWind === 'function') {
    const w = tacOWind(B0);
    const up = typeof tacUpSide === 'function' ? tacUpSide(B0) : null;
    const compX = W - pad - compW,
      compY = narrow ? 3 : 6,
      compH = narrow ? 24 : 28;
    g.save();
    g.fillStyle = 'rgba(30,41,59,.92)';
    scRR(g, compX, compY, compW, compH, 6);
    g.fill();
    g.strokeStyle = 'rgba(56,189,248,.4)';
    g.lineWidth = 1;
    g.stroke();
    const ang = Math.atan2(w.d[1], w.d[0]);
    g.translate(compX + 16, compY + compH / 2);
    g.rotate(ang);
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-7, 0);
    g.lineTo(7, 0);
    g.lineTo(3, -3.5);
    g.moveTo(7, 0);
    g.lineTo(3, 3.5);
    g.stroke();
    g.restore();
    g.fillStyle = '#bae6fd';
    g.font = '600 10.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(
      tacHistFit(
        g,
        narrow ? (up ? '上風' + TAC_SDN[up] : w.nm) : w.nm + (up ? ' · 上風' + TAC_SDN[up] : ''),
        compW - 36,
      ),
      compX + 30,
      compY + compH / 2,
    );
  }

  // 戰區管制警戒線外框（極細黃色虛線界定 8x8 核心戰區，仍保留聯外路網視覺連續性）
  g.save();
  g.fillStyle = '#121923';
  g.fillRect(mapX, mapY, mapW, mapH);
  g.strokeStyle = 'rgba(250,204,21,.34)';
  g.lineWidth = 1.2;
  g.setLineDash([6, 4]);
  g.strokeRect(mapX - 1, mapY - 1, mapW + 2, mapH + 2);
  g.setLineDash([]);
  g.restore();

  // 4) 繪製 8x8 雙環窄化真實道路網格與所有非道路／非可用空間的無關民宅街廓
  const medSp = tacHistSpaceOf(inc, 'treat');
  const med2Sp = tacHistSpaceOf(inc, 'treat2');
  const stgSp = tacHistSpaceOf(inc, 'stage');
  const dockSets = {
    medAdj: new Set(tacHistAdjRoads(medSp, inc).map((p) => p[0] + ',' + p[1])),
    med2Adj: new Set(tacHistAdjRoads(med2Sp, inc).map((p) => p[0] + ',' + p[1])),
    stgAdj: new Set(tacHistAdjRoads(stgSp, inc).map((p) => p[0] + ',' + p[1])),
  };
  const hospByKey = {};
  for (const he of M.hospExits) hospByKey[he.gx + ',' + he.gy] = he;
  const occSet = new Set();
  for (const sp of M.spaces) occSet.add(sp.gx + ',' + sp.gy);
  for (const c of M.core) {
    for (let dy = 0; dy < c.h; dy++) for (let dx = 0; dx < c.w; dx++) occSet.add(c.gx + dx + ',' + (c.gy + dy));
  }

  for (let gy = 0; gy < nRows; gy++) {
    for (let gx = 0; gx < nCols; gx++) {
      if (tacHistIsRoadBase(gx, gy)) {
        tacHistDrawStreetCell(g, G, gx, gy, inc, R, dockSets, hospByKey, T);
      } else if (!occSet.has(gx + ',' + gy)) {
        tacHistDrawCornerShops(g, mapX + gx * cw, mapY + gy * ch, cw, ch, gx, gy);
      }
    }
  }

  // 5) 繪製氣瓶暨輜重區至醫療／第二醫療／照護／作業區的搬運距離細虛線（提示距離不可太遠）
  const ld = typeof tacHistLogiDist === 'function' ? tacHistLogiDist(inc) : null;
  if (ld && ld.airSp) {
    const ax = mapX + (ld.airSp.gx + 0.5) * cw;
    const ay = mapY + (ld.airSp.gy + 0.5) * ch;
    const drawLink = (tx, ty, far, col) => {
      g.save();
      g.strokeStyle = far ? 'rgba(248,113,113,.55)' : col;
      g.lineWidth = far ? 1.8 : 1.2;
      g.setLineDash([4, 5]);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(tx, ty);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    };
    if (ld.medSp)
      drawLink(mapX + (ld.medSp.gx + 0.5) * cw, mapY + (ld.medSp.gy + 0.5) * ch, ld.toMed.far, 'rgba(16,185,129,.35)');
    if (ld.med2Sp)
      drawLink(
        mapX + (ld.med2Sp.gx + 0.5) * cw,
        mapY + (ld.med2Sp.gy + 0.5) * ch,
        ld.toMed.far,
        'rgba(45,212,191,.35)',
      );
    if (ld.rehSp)
      drawLink(
        mapX + (ld.rehSp.gx + 0.5) * cw,
        mapY + (ld.rehSp.gy + 0.5) * ch,
        ld.toRehab.far,
        'rgba(52,211,153,.32)',
      );
    drawLink(mapX + 4 * cw, mapY + 4 * ch, ld.toCore.far, 'rgba(96,165,250,.32)');
  }

  // 6) 繪製四層分流動線：消救進場道（琥珀）、救護進場／接駁（天藍）、主後送①（翠綠）、副後送②（青綠）
  tacHistDrawRouteLine(g, G, R.fireIn, '#f59e0b', 'rgba(245,158,11,.22)', -4.2, T);
  tacHistDrawRouteLine(g, G, R.inbound, '#38bdf8', 'rgba(56,189,248,.22)', -1.4, T);
  tacHistDrawRouteLine(g, G, R.outbound, '#34d399', 'rgba(52,211,153,.22)', 1.6, T);
  tacHistDrawRouteLine(g, G, R.outbound2, '#2dd4bf', 'rgba(45,212,191,.24)', 4.2, T);

  // 交錯路口狀態標示（未交管紅牌 vs 已派交警／義交綠牌）
  if (R.metrics && R.metrics.mitigatedOverlaps && R.metrics.mitigatedOverlaps.length) {
    for (const [ox, oy] of R.metrics.mitigatedOverlaps) {
      const mx = mapX + (ox + 0.5) * cw;
      const my = mapY + (oy + 0.5) * ch - 11;
      g.save();
      g.fillStyle = 'rgba(6,95,70,.9)';
      scRR(g, mx - 20, my - 6.5, 40, 13, 3);
      g.fill();
      g.fillStyle = '#a7f3d0';
      g.font = '700 8px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('✓ 交管', mx, my);
      g.restore();
    }
  }
  if (R.metrics && R.metrics.overlaps && R.metrics.overlaps.length) {
    for (const [ox, oy] of R.metrics.overlaps) {
      const mx = mapX + (ox + 0.5) * cw;
      const my = mapY + (oy + 0.5) * ch;
      g.save();
      g.fillStyle = 'rgba(220,38,38,.92)';
      scRR(g, mx - 22, my - 8, 44, 16, 4);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '700 8.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('⚠ 交錯', mx, my);
      g.restore();
    }
  }

  // 6.5) 繪製各路口站崗指揮交通的交通隊警員／義交
  if (R.posts) {
    for (const key in R.posts) {
      const kind = R.posts[key];
      if (!kind) continue;
      const [px, py] = key.split(',').map(Number);
      if (Number.isFinite(px) && Number.isFinite(py)) {
        tacHistDrawTrafficPost(g, G, px, py, kind, T);
      }
    }
  }

  // 7) 繪製在窄馬路上奔馳的改道民車、消救消防車、救護車、推車搬運志工與穿梭志工
  if (R.civActors && R.civActors.length) {
    for (const ca of R.civActors) tacHistDrawStreetCiv(g, G, ca);
  }
  const haulVolN = HS.vol && HS.vol.asg ? HS.vol.asg.haul || 0 : 0;
  if (HS.logi && HS.logi.hauls && HS.logi.hauls.length) {
    HS.logi.hauls.forEach((hl, hi) => {
      const pt = tacHistPathPoint(G, hl.path, hl.p);
      const kind = hl.k || (hl.col === '#60a5fa' ? 'air' : hl.col === '#10b981' ? 'med' : 'rehab');
      tacHistDrawHaulVolunteer(g, pt.x, pt.y, pt.ang, kind, !!hl.ret, haulVolN >= 2, T, hi * 1.9);
      if (!hl.ret) {
        g.save();
        g.fillStyle = '#f8fafc';
        g.font = '700 8px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'bottom';
        g.fillText('🦺' + hl.lbl, pt.x, pt.y - 8);
        g.restore();
      }
    });
  }
  tacHistDrawStreetVolunteers(g, G, inc, HS, T);

  if (R.fireActors && R.fireActors.length) {
    for (const fa of R.fireActors) tacHistDrawStreetFireVeh(g, G, fa, T);
  }
  if (R.ambActors && R.ambActors.length) {
    for (const a of R.ambActors) tacHistDrawStreetAmb(g, G, a, T);
  }

  // 8) 繪製外圍 8 個參數化可運用空間（含真實街景底紋、專屬地標標記與 9 種站點徽章）
  const activeStn = (HS.drag && HS.drag.stnKey) || M.selStn;
  for (const sp of M.spaces) {
    const sx = mapX + sp.gx * cw + 2;
    const sy = mapY + sp.gy * ch + 2;
    const sw = cw - 4;
    const sh = ch - 4;
    const isSel = M.selSpace === sp.id;
    const need = tacHistSpacePolNeed(sp);
    const lowPol = sp.stations.length > 0 && sp.police < need;
    const dropChk = activeStn ? tacHistCanPlace(inc, activeStn, sp) : null;
    const sv = tacHistSvOf(sp);
    const svTag =
      sv === 0
        ? '？未勘查'
        : sv === 1
          ? '🔍勘查 ' + Math.round(((sp.svT || 0) / (sp.svD || 30)) * 100) + '%'
          : sv === 3
            ? '✕婉拒借用'
            : '';

    g.save();
    g.fillStyle = sp.col || '#1f2937';
    scRR(g, sx, sy, sw, sh, 6);
    g.fill();

    // 專屬街景底紋
    tacHistDrawSpaceBackdrop(g, sp, sx, sy, sw, sh);

    // 還沒設站點、也不在放置模式：只畫壓暗的小名牌（選取站點或拖曳時才展開容量、曝露與可設站點）
    if (!activeStn && !sp.stations.length && !isSel) {
      g.fillStyle = 'rgba(10,14,20,.55)';
      scRR(g, sx, sy, sw, sh, 6);
      g.fill();
      g.strokeStyle = sp.special ? 'rgba(251,191,36,.4)' : 'rgba(148,163,184,.18)';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = 'rgba(203,213,225,.72)';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(tacHistFit(g, (sp.special ? '★' : '') + sp.ic + ' ' + sp.name, sw - 10), sx + 5, sy + 11);
      if (svTag) {
        g.fillStyle = sv === 1 ? '#7dd3fc' : sv === 3 ? 'rgba(252,165,165,.8)' : 'rgba(148,163,184,.75)';
        g.font = '600 9px ' + FONT;
        const wk = HS.want ? Object.keys(HS.want).filter((k) => HS.want[k].sp === sp.id) : [];
        g.fillText(
          tacHistFit(
            g,
            svTag + (wk.length ? ' → ' + wk.map((k) => tacHistStnMeta(k)?.sh || k).join('/') : ''),
            sw - 10,
          ),
          sx + 5,
          sy + 24,
        );
        if (sv === 1) {
          const pw = sw - 10;
          g.fillStyle = 'rgba(56,189,248,.25)';
          g.fillRect(sx + 5, sy + 31, pw, 3);
          g.fillStyle = '#38bdf8';
          g.fillRect(sx + 5, sy + 31, pw * Math.min(1, (sp.svT || 0) / (sp.svD || 30)), 3);
        }
      }
      TAC.hits.push({ t: 'hsite', spId: sp.id, x: sx, y: sy, w: sw, h: sh });
      g.restore();
      continue;
    }

    if (dropChk) {
      if (!dropChk.ok) {
        g.fillStyle = 'rgba(10,14,20,.62)';
        scRR(g, sx, sy, sw, sh, 6);
        g.fill();
        g.strokeStyle = 'rgba(148,163,184,.28)';
        g.lineWidth = 1;
      } else if (dropChk.warn && dropChk.warn.length) {
        g.strokeStyle = '#f59e0b';
        g.lineWidth = 2.2;
      } else {
        g.strokeStyle = '#34d399';
        g.lineWidth = 2.2;
      }
    } else {
      g.strokeStyle = isSel
        ? '#38bdf8'
        : lowPol
          ? '#f59e0b'
          : sp.special
            ? 'rgba(251,191,36,.65)'
            : sp.stations.length
              ? 'rgba(56,189,248,.6)'
              : 'rgba(148,163,184,.32)';
      g.lineWidth = isSel ? 2 : sp.special ? 1.5 : 1.1;
    }
    g.stroke();

    // 空間名稱列
    g.fillStyle = '#f1f5f9';
    g.font = '700 10.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(tacHistFit(g, (sp.special ? '★' : '') + sp.ic + ' ' + sp.name, sw - 10), sx + 5, sy + 11);

    // 固定參數精簡文字
    const metaStr =
      '容' +
      sp.stations.length +
      '/' +
      sp.size +
      ' · 曝' +
      TAC_HIST_EXP_N[sp.exposure] +
      ' · ' +
      sp.exits +
      '口' +
      (sp.indoor ? ' · 室' : '');
    g.fillStyle = '#cbd5e1';
    g.font = '9px ' + FONT;
    g.fillText(tacHistFit(g, metaStr, sw - 10), sx + 5, sy + 22);

    if (dropChk && HS.drag) {
      const warns = dropChk.warn || [];
      g.fillStyle = !dropChk.ok ? '#94a3b8' : warns.length ? '#fde68a' : '#6ee7b7';
      g.font = '700 9.5px ' + FONT;
      g.fillText(
        !dropChk.ok ? '✕ 不可設' : warns.length ? '⚠ ' + warns[0] : '✓ 放開設置',
        sx + 5,
        sy + sh - 9,
        sw - 10,
      );
    } else if (sp.stations.length) {
      const bGap = 3;
      const bW = Math.min(sw - 8, (sw - 8 - bGap * (sp.stations.length - 1)) / sp.stations.length);
      const bH = Math.min(21, Math.max(16, sh - 34));
      const bY = sy + 29;
      sp.stations.forEach((sk, bi) => {
        const stM = tacHistStnMeta(sk) || { ic: '🏛', sh: sk, col: '#38bdf8' };
        const bx = sx + 4 + bi * (bW + bGap);
        g.fillStyle = 'rgba(15,23,42,.92)';
        scRR(g, bx, bY, bW, bH, 4);
        g.fill();
        g.strokeStyle = stM.col;
        g.lineWidth = 1.2;
        g.stroke();
        g.fillStyle = '#f8fafc';
        g.font = '700 9px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const extra =
          sk === 'treat' && HS.med && tacHistTotalMedQueue(inc)
            ? ' ' + tacHistTotalMedQueue(inc)
            : sk === 'family' && HS.family && HS.family.waiting
              ? ' ' + HS.family.waiting
              : '';
        const rd = tacHistRdy(sp, sk);
        if (rd < 1) {
          // 搭設中：底部進度條＋百分比
          g.fillStyle = 'rgba(251,191,36,.25)';
          g.fillRect(bx + 2, bY + bH - 4, bW - 4, 2.5);
          g.fillStyle = '#fbbf24';
          g.fillRect(bx + 2, bY + bH - 4, (bW - 4) * rd, 2.5);
          g.fillStyle = '#fde68a';
          g.fillText(stM.ic + '🏗' + Math.round(rd * 100) + '%', bx + bW / 2, bY + bH / 2 - 1, bW - 3);
        } else g.fillText(stM.ic + (bW >= 42 ? stM.sh : '') + extra, bx + bW / 2, bY + bH / 2, bW - 3);
        TAC.hits.push({ t: 'hstn_badge', k: sk, spId: sp.id, x: bx, y: bY, w: bW, h: bH });
      });

      if (sh >= 62) {
        g.fillStyle = lowPol ? '#fbbf24' : '#7dd3fc';
        g.font = '600 8.5px ' + FONT;
        g.textAlign = 'left';
        g.fillText((lowPol ? '⚠缺警 ' : '👮警 ') + sp.police + '/' + need, sx + 5, sy + sh - 7, sw - 10);
      }
    } else if (sh >= 52) {
      g.fillStyle = svTag ? (sv === 3 ? '#fca5a5' : '#7dd3fc') : 'rgba(203,213,225,.6)';
      g.font = '8.5px ' + FONT;
      g.fillText(
        (svTag ? svTag + ' · ' : '') +
          '可設：' +
          sp.accepts
            .slice(0, 3)
            .map((k) => tacHistStnMeta(k)?.sh || k)
            .join('/'),
        sx + 5,
        sy + sh - 8,
        sw - 10,
      );
    }

    // 降落場空勤直升機起降動態俯視
    if (sp.stations.includes('lz') && HS.lz && HS.lz.heli && HS.lz.heli.st !== 'idle') {
      const heli = HS.lz.heli;
      const dx = heli.st === 'inbound' ? (1 - heli.p) * 34 : heli.st === 'outbound' ? heli.p * 34 : 0;
      const dy = heli.st === 'inbound' ? (1 - heli.p) * 28 : heli.st === 'outbound' ? heli.p * 28 : 0;
      const hx = sx + sw / 2 + dx,
        hy = sy + sh / 2 - dy;
      const hdg = heli.st === 'outbound' ? Math.atan2(-28, 34) : Math.atan2(28, -34);
      const alt = heli.st === 'landed' ? 0 : Math.min(1, Math.hypot(dx, dy) / 44);
      tacHistDrawHeli(g, hx, hy, hdg, Math.min(TAC_HIST_PPM, sw / 22), T, 1, alt);
    }

    TAC.hits.push({ t: 'hsite', spId: sp.id, x: sx, y: sy, w: sw, h: sh });
    g.restore();
  }

  // 9) 繪製中央 2~4 格戰術核心（維持分區即時態勢顯示＋巡視／接管互動）
  for (const c of M.core) {
    const cx = mapX + c.gx * cw + 3;
    const cy = mapY + c.gy * ch + 3;
    const cardW = c.w * cw - 6;
    const cardH = c.h * ch - 6;

    if (c.link || c.secIdx < 0) {
      const qN = tacHistTotalMedQueue(inc);
      const txN = HS.med ? HS.med.txTotal : 0;
      g.save();
      g.fillStyle = 'rgba(15,34,46,.94)';
      scRR(g, cx, cy, cardW, cardH, 7);
      g.fill();
      g.strokeStyle = '#34d399';
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = '#6ee7b7';
      g.font = '700 10.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🚑 傷患轉運交接口', cx + cardW / 2, cy + cardH * 0.28, cardW - 10);
      g.fillStyle = '#e2e8f0';
      g.font = '600 10px ' + FONT;
      g.fillText('醫療站待送 ' + qN + ' · 已送 ' + txN, cx + cardW / 2, cy + cardH * 0.56, cardW - 10);
      g.fillStyle = '#94a3b8';
      g.font = '9px ' + FONT;
      g.fillText('救出→醫療站門口二次檢傷', cx + cardW / 2, cy + cardH * 0.8, cardW - 10);
      g.restore();
      continue;
    }

    const i = c.secIdx;
    const B = Bs[i];
    if (!B) continue;
    const cmd = tacHistCmdOf(inc, B);
    const fire = tacSecFire(B);
    const fireR = B.peak > 0 ? Math.min(1, fire / Math.max(0.1, B.peak)) : fire > 0 ? 0.5 : 0;
    const left = tacSecLeft(B);
    const lk = !!(B.leak && B.leak.on);
    const us = tacHistSecUnits(inc, i);

    g.save();
    g.fillStyle = B.done ? 'rgba(16,42,36,.92)' : 'rgba(18,26,38,.96)';
    scRR(g, cx, cy, cardW, cardH, 8);
    g.fill();
    const borderCol = B.mayday
      ? 'rgba(239,68,68,' + (0.65 + 0.35 * Math.sin(T * 7)).toFixed(2) + ')'
      : B.done
        ? '#34d399'
        : cmd === 'player'
          ? '#f59e0b'
          : '#38bdf8';
    g.strokeStyle = borderCol;
    g.lineWidth = B.mayday || cmd === 'player' ? 2.2 : 1.5;
    g.stroke();

    // 矮卡片（手機橫放）：單列顯示區名、火勢與待救，右側兩顆小按鈕
    if (cardH < 64) {
      const bh = Math.max(16, Math.min(cardH - 4, 22)),
        bw = Math.min(54, (cardW - 24) / 4),
        by = cy + (cardH - bh) / 2,
        rx2 = cx + cardW - bw - 3,
        rx1 = rx2 - bw - 3;
      g.fillStyle = '#f8fafc';
      g.font = '700 10.5px ' + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const nm =
        String.fromCharCode(65 + i) +
        '區 ' +
        (B.done ? '✓' : fire >= 0.04 ? '🔥' + Math.round(fireR * 100) + '% ' : lk ? '☣ ' : '') +
        '👥' +
        left +
        (B.mayday ? ' 🚨' : '');
      g.fillText(tacHistFit(g, nm, rx1 - cx - 10), cx + 6, cy + cardH / 2);
      g.fillStyle = 'rgba(30,41,59,.95)';
      scRR(g, rx1, by, bw, bh, 4);
      g.fill();
      g.fillStyle = cmd === 'ai' ? 'rgba(217,119,6,.92)' : 'rgba(14,116,144,.88)';
      scRR(g, rx2, by, bw, bh, 4);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.fillText(tacHistFit(g, '👁 巡視', bw - 4), rx1 + bw / 2, by + bh / 2);
      g.fillText(tacHistFit(g, cmd === 'ai' ? '⚔ 接管' : '🤖 AI', bw - 4), rx2 + bw / 2, by + bh / 2);
      TAC.hits.push({ t: 'hsec', i, x: rx1, y: by, w: bw, h: bh });
      TAC.hits.push({ t: cmd === 'ai' ? 'htake' : 'hai', i, x: rx2, y: by, w: bw, h: bh });
      TAC.hits.push({ t: 'hsec', i, x: cx, y: cy, w: rx1 - cx - 2, h: cardH });
      g.restore();
      continue;
    }

    g.fillStyle = B.done ? 'rgba(52,211,153,.2)' : cmd === 'player' ? 'rgba(245,158,11,.2)' : 'rgba(56,189,248,.16)';
    scRR(g, cx + 2, cy + 2, cardW - 4, 24, 6);
    g.fill();
    g.fillStyle = '#f8fafc';
    g.font = '700 11px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(String.fromCharCode(65 + i) + '區 · ' + tacHistSecShort(inc, B, i), cx + 8, cy + 14, cardW - 64);

    g.fillStyle = B.done ? '#6ee7b7' : cmd === 'player' ? '#fde68a' : '#7dd3fc';
    g.font = '700 9.5px ' + FONT;
    g.textAlign = 'right';
    g.fillText(B.done ? '✓完成' : cmd === 'player' ? '⚔親自' : '🤖AI', cx + cardW - 8, cy + 14);

    const barY = cy + 31;
    g.fillStyle = 'rgba(255,255,255,.08)';
    scRR(g, cx + 8, barY, cardW - 16, 6, 3);
    g.fill();
    if (fireR > 0.01) {
      g.fillStyle = fireR > 0.6 ? '#ef4444' : '#f59e0b';
      scRR(g, cx + 8, barY, Math.max(6, (cardW - 16) * fireR), 6, 3);
      g.fill();
    } else if (B.done) {
      g.fillStyle = '#10b981';
      scRR(g, cx + 8, barY, cardW - 16, 6, 3);
      g.fill();
    }

    g.fillStyle = '#e2e8f0';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'left';
    const stLine =
      (fire >= 0.04 ? '🔥' + Math.round(fireR * 100) + '%' : lk ? '☣洩漏' : '✓無火') +
      ' · 👥待救' +
      left +
      ' · 🚒' +
      us.length +
      '車/' +
      B.sq.length +
      '組';
    g.fillText(stLine, cx + 8, cy + 48, cardW - 16);

    if (B.mayday && cardH >= 96) {
      g.fillStyle = '#fca5a5';
      g.font = '700 10px ' + FONT;
      g.fillText('🚨 MAYDAY 人員受困！', cx + 8, cy + 64, cardW - 16);
    }

    const btnH = Math.min(23, Math.max(18, cardH * 0.24));
    const btnY = cy + cardH - btnH - 6;
    const btnW = (cardW - 20) / 2;

    g.fillStyle = 'rgba(30,41,59,.95)';
    scRR(g, cx + 7, btnY, btnW, btnH, 5);
    g.fill();
    g.strokeStyle = 'rgba(148,163,184,.5)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#e2e8f0';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('👁 巡視', cx + 7 + btnW / 2, btnY + btnH / 2);
    TAC.hits.push({ t: 'hsec', i, x: cx + 7, y: btnY, w: btnW, h: btnH });

    const rx = cx + 13 + btnW;
    g.fillStyle = cmd === 'ai' ? 'rgba(217,119,6,.92)' : 'rgba(14,116,144,.88)';
    scRR(g, rx, btnY, btnW, btnH, 5);
    g.fill();
    g.strokeStyle = cmd === 'ai' ? '#fbbf24' : '#38bdf8';
    g.stroke();
    g.fillStyle = '#fff';
    g.fillText(cmd === 'ai' ? '⚔ 接管' : '🤖 AI', rx + btnW / 2, btnY + btnH / 2);
    TAC.hits.push({ t: cmd === 'ai' ? 'htake' : 'hai', i, x: rx, y: btnY, w: btnW, h: btnH });

    TAC.hits.push({ t: 'hsec', i, x: cx, y: cy, w: cardW, h: Math.max(10, cardH - btnH - 8) });
    g.restore();
  }

  // 10) 實時戰區無線電 Chatter 條（純文字「·」分隔，無裝飾脈動綠點）
  const radioY = mapY + mapH + 5;
  const lastC = HS.chatter && HS.chatter.last;
  const fallbackLog = inc.log && inc.log.length ? inc.log[inc.log.length - 1] : null;
  const rText = lastC
    ? '📻 [' + lastC.cs + '] ' + lastC.s
    : fallbackLog
      ? '📻 ' + fallbackLog.s
      : '📻 [總指揮站] 各作業區與周邊站點無線電待命通聯中';
  g.save();
  g.fillStyle = 'rgba(15,23,34,.92)';
  scRR(g, pad, radioY, W - pad * 2, radioH, 5);
  g.fill();
  g.strokeStyle = 'rgba(56,189,248,.28)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#bae6fd';
  g.font = '600 10.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(rText, pad + 10, radioY + radioH / 2, W - pad * 2 - 20);
  g.restore();

  // 11) 底部精簡 Dock：左側 Staging Area（車＋志工） ＋ 右側戰區輜重與距離效率（手機改用 HTML 觸控 Dock）
  if (!narrow) tacHistDrawDock(g, inc, HS, W, pad, radioY + radioH + 6, dockH, staged, R, ld, T);

  // 12) 若正在手拉站點，於游標位置繪製半透明拖曳浮標
  tacHistDrawDragGhost(g, HS);
}

// 底部集結區＋輜重列（桌面）
function tacHistDrawDock(g, inc, HS, W, pad, dockY, dockH, staged, R, ld, T) {
  const logiW = Math.max(216, Math.min(290, (W - pad * 2) * 0.36));
  const stgW = W - pad * 2 - logiW - 10;

  g.save();
  g.fillStyle = '#151b23';
  scRR(g, pad, dockY, stgW, dockH, 8);
  g.fill();
  g.strokeStyle = staged.length ? 'rgba(251,191,36,.7)' : 'rgba(148,163,184,.3)';
  g.lineWidth = 1.2;
  g.setLineDash([7, 4]);
  g.stroke();
  g.setLineDash([]);

  const volTxt = HS.vol ? ' · 志工 ' + HS.vol.pool + '/' + HS.vol.total : '';
  g.fillStyle = '#fbbf24';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(
    '🅿 集結區（' + TAC_SDN[HS.stageSide] + '側 · 待命 ' + staged.length + ' 車' + volTxt + '）',
    pad + 10,
    dockY + 14,
    stgW - 122,
  );

  const bw = 102,
    bh = 20,
    bx = pad + stgW - bw - 8,
    by = dockY + 4;
  g.fillStyle = staged.length ? 'rgba(217,119,6,.92)' : 'rgba(51,65,85,.7)';
  scRR(g, bx, by, bw, bh, 4);
  g.fill();
  g.strokeStyle = staged.length ? '#fbbf24' : 'rgba(148,163,184,.4)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = staged.length ? '#fff' : '#94a3b8';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.fillText('⚡ 一鍵平衡分派', bx + bw / 2, by + bh / 2);
  TAC.hits.push({ t: 'hbal', x: bx, y: by, w: bw, h: bh });

  const bayY = dockY + 27;
  const bayH = dockH - 32;
  if (staged.length) {
    const slots = Math.min(8, Math.max(4, Math.floor((stgW - 16) / 66)));
    const slotW = (stgW - 16) / slots;
    for (let k = 0; k < Math.min(slots, staged.length); k++) {
      const u = staged[k];
      const ux = pad + 8 + k * slotW;
      g.fillStyle = 'rgba(30,41,59,.8)';
      scRR(g, ux + 2, bayY, slotW - 4, bayH, 4);
      g.fill();
      if (typeof tacVeh === 'function') {
        g.save();
        g.translate(ux + slotW / 2, bayY + bayH * 0.42);
        tacVeh(g, u, T, Math.min(slotW * 0.56, 30), Math.min(bayH * 0.34, 12), 0);
        g.restore();
      }
      g.fillStyle = '#e2e8f0';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(u.cs, ux + slotW / 2, bayY + bayH - 2, slotW - 8);
    }
  } else {
    g.fillStyle = '#94a3b8';
    g.font = '10px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const rStat = R.metrics ? R.metrics.status : '';
    g.fillText(
      '🚑 ' +
        rStat +
        ' · 二檢 ' +
        (HS.med ? HS.med.intake.length : 0) +
        ' · 待送 ' +
        (HS.med ? HS.med.queue.length : 0),
      pad + 10,
      bayY + bayH / 2,
      stgW - 20,
    );
  }
  g.restore();

  // 右側：輜重存量與搬運距離狀態
  const lx = pad + stgW + 10;
  const L = HS.logi;
  g.save();
  g.fillStyle = 'rgba(18,26,38,.95)';
  scRR(g, lx, dockY, logiW, dockH, 8);
  g.fill();
  g.strokeStyle = Math.min(L.air, L.med, L.rehab) <= 25 || (ld && ld.warnFar) ? '#f59e0b' : 'rgba(56,189,248,.4)';
  g.lineWidth = 1.2;
  g.stroke();

  g.fillStyle = '#7dd3fc';
  g.font = '700 10.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(
    '📦 氣' + Math.round(L.air) + '% · 醫' + Math.round(L.med) + '% · 飲' + Math.round(L.rehab) + '%',
    lx + 10,
    dockY + 14,
    logiW - 20,
  );
  const distLine =
    ld && ld.airSp
      ? '輜重距：醫' + ld.toMed.lbl + ' · 照' + ld.toRehab.lbl + ' · 作' + ld.toCore.lbl
      : '尚未設氣瓶暨輜重區';
  g.fillStyle = ld && ld.warnFar ? '#fbbf24' : '#94a3b8';
  g.font = '600 9.5px ' + FONT;
  g.fillText(distLine, lx + 10, dockY + 31, logiW - 20);

  const sbH = 22,
    sbY = dockY + dockH - sbH - 6,
    sbW = logiW - 20;
  g.fillStyle = L.reqT > 0 ? 'rgba(30,41,59,.95)' : 'rgba(217,119,6,.92)';
  scRR(g, lx + 10, sbY, sbW, sbH, 5);
  g.fill();
  g.strokeStyle = L.reqT > 0 ? '#38bdf8' : '#fbbf24';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#fff';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(
    L.reqT > 0 ? '🚚 補給車途中（' + Math.ceil(L.reqT) + 's）' : '🚚 請求後勤輜重補給',
    lx + logiW / 2,
    sbY + sbH / 2,
  );
  if (L.reqT <= 0) TAC.hits.push({ t: 'hsup', x: lx + 10, y: sbY, w: sbW, h: sbH });
  g.restore();
}

// 手拉站點時於游標位置繪製半透明拖曳浮標
function tacHistDrawDragGhost(g, HS) {
  if (HS.drag && HS.drag.moved) {
    const dm = tacHistStnMeta(HS.drag.stnKey);
    if (dm) {
      const gx = HS.drag.x,
        gy = HS.drag.y;
      g.save();
      g.fillStyle = 'rgba(15,23,42,.94)';
      scRR(g, gx - 52, gy - 16, 104, 32, 6);
      g.fill();
      g.strokeStyle = dm.col;
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = '#fff';
      g.font = '700 11.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(dm.ic + ' ' + dm.n, gx, gy);
      g.restore();
    }
  }
}

// 文字超出寬度時截斷加「…」（不用 fillText 的 maxWidth，避免字被壓扁）
function tacHistFit(g, s, w) {
  if (w <= 0) return '';
  if (g.measureText(s).width <= w) return s;
  const arr = Array.from(s);
  while (arr.length > 1 && g.measureText(arr.join('') + '…').width > w) arr.pop();
  return arr.join('') + '…';
}

// ===== 總覽畫布點擊、拖放站點與手拉路線互動 =====
function tacHistStartDragFromUI(inc, stnKey, e) {
  const H = tacHistEnsure(inc);
  if (!H) return false;
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const { x, y } = tacPt(e);
  H.drag = { stnKey, x0: x, y0: y, x, y, moved: true, fromUI: true };
  H.map.selStn = stnKey;
  if (H.routes) H.routes.mode = null;
  return true;
}

function tacHistPtrDown(inc, x, y, e) {
  const H = tacHistEnsure(inc);
  if (!H || H.view !== 'ov') return false;
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);

  // 1) 手拉／兩點接線路線模式（支援 fireIn / in / out / out2，自動 BFS 繞過封路格）
  if (H.routes && H.routes.mode) {
    const gPos = tacHistGridAt(inc, x, y);
    if (gPos && tacHistIsRoadBase(gPos.gx, gPos.gy)) {
      const blk = tacHistRoadBlockInfo(inc, gPos.gx, gPos.gy);
      if (blk) {
        msg = '🚧 該路段封閉（' + blk.why + '），請改走外環替代道或設第二醫療站分流';
        tacUI();
        return true;
      }
      const which = H.routes.mode;
      const curArr = typeof tacHistRouteArr === 'function' ? tacHistRouteArr(H.routes, which) : H.routes.inbound;
      // 兩點接線快捷：若前一點已定為單一起點，第二次點擊另一道路格立即 BFS 自動接線並完成！
      if (
        H.routes._anchorMode === which &&
        curArr &&
        curArr.length === 1 &&
        (curArr[0][0] !== gPos.gx || curArr[0][1] !== gPos.gy)
      ) {
        tacHistRoutePush(inc, which, gPos.gx, gPos.gy);
        H.routes._anchorMode = null;
        H.routes._drawing = null;
        H.routes.mode = null;
        tacHistRouteEval(inc);
        msg = '已連線：' + (H.routes.metrics ? H.routes.metrics.status : '動線更新完成');
        tSideH = tBotH = '';
        tacUI();
        return true;
      }
      if (which === 'fireIn') H.routes.fireIn = [[gPos.gx, gPos.gy]];
      else if (which === 'out') H.routes.outbound = [[gPos.gx, gPos.gy]];
      else if (which === 'out2') H.routes.outbound2 = [[gPos.gx, gPos.gy]];
      else H.routes.inbound = [[gPos.gx, gPos.gy]];
      H.routes._drawing = which;
      H.routes._anchorMode = null;
      tacHistRouteEval(inc);
      if (e && tcv.setPointerCapture) {
        try {
          tcv.setPointerCapture(e.pointerId);
        } catch (_err) {
          /* ignore */
        }
      }
      return true;
    }
  }

  // 2) 檢查是否點到已設置站點徽章（輕點進 2D 視圖，拖曳超過 7px 改移至其他空間）
  const hit = TAC.hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  if (hit && hit.t === 'hstn_badge') {
    H.drag = { stnKey: hit.k, x0: x, y0: y, x, y, moved: false, fromUI: false };
    if (e && tcv.setPointerCapture) {
      try {
        tcv.setPointerCapture(e.pointerId);
      } catch (_err) {
        /* ignore */
      }
    }
    return true;
  }

  if (hit) return tacHistCanvasClick(inc, hit);

  // 3) 非路線繪製模式時，直接點擊任一可通行路口道路格即可部署／切換交通隊警員或義交！
  if (!H.map || !H.map.selStn) {
    const gPos = tacHistGridAt(inc, x, y);
    if (gPos && tacHistIsRoad(gPos.gx, gPos.gy, inc) && typeof tacHistToggleTrafficPost === 'function') {
      tacHistToggleTrafficPost(inc, gPos.gx, gPos.gy);
      tacUI();
      return true;
    }
  }
  return false;
}

function tacHistPtrMove(inc, x, y) {
  const H = inc && inc.hist;
  if (!H || H.view !== 'ov') return false;
  if (H.routes && H.routes._drawing) {
    const gPos = tacHistGridAt(inc, x, y);
    if (gPos && tacHistIsRoadBase(gPos.gx, gPos.gy)) {
      tacHistRoutePush(inc, H.routes._drawing, gPos.gx, gPos.gy);
    }
    return true;
  }
  if (H.drag) {
    H.drag.x = x;
    H.drag.y = y;
    if (!H.drag.moved && Math.hypot(x - H.drag.x0, y - H.drag.y0) > 7) H.drag.moved = true;
    return true;
  }
  return false;
}

function tacHistPtrUp(inc, x, y) {
  const H = inc && inc.hist;
  if (!H || H.view !== 'ov') return false;
  if (H.routes && H.routes._drawing) {
    const which = H.routes._drawing;
    const arr = typeof tacHistRouteArr === 'function' ? tacHistRouteArr(H.routes, which) : [];
    H.routes._drawing = null;
    if (arr && arr.length === 1) {
      // 僅輕點起點未拖曳：保留模式等待玩家點選第二個終點道路格自動連通
      H.routes._anchorMode = which;
      msg = '已定起點，請直接點擊目標道路格完成自動連線（或重新拖曳）';
    } else {
      H.routes._anchorMode = null;
      H.routes.mode = null;
      tacHistRouteEval(inc);
      msg = '交通動線：' + (H.routes.metrics ? H.routes.metrics.status : '已更新');
    }
    tSideH = tBotH = '';
    tacUI();
    return true;
  }
  if (H.drag) {
    const d = H.drag;
    H.drag = null;
    if (!d.moved && !d.fromUI) {
      if (typeof tacHistOpenStation === 'function') tacHistOpenStation(inc, d.stnKey);
      tacUI();
      return true;
    }
    const gPos = tacHistGridAt(inc, x, y);
    if (gPos && H.map) {
      const sp = H.map.spaces.find((s) => s.gx === gPos.gx && s.gy === gPos.gy);
      if (sp) {
        if (tacHistPlaceStation(inc, d.stnKey, sp.id)) {
          H.map.selSpace = sp.id;
          H.map.selStn = null;
        }
      }
    }
    tSideH = tBotH = '';
    tacUI();
    return true;
  }
  return false;
}

// 總覽畫布點擊處理
function tacHistCanvasClick(inc, hit) {
  if (!hit || !inc) return false;
  if (hit.t === 'hsec') {
    tacHistInspect(inc, hit.i);
    tacUI();
    return true;
  }
  if (hit.t === 'htake') {
    tacHistSetCmd(inc, hit.i, 'player');
    tacUI();
    return true;
  }
  if (hit.t === 'hai') {
    tacHistSetCmd(inc, hit.i, 'ai');
    tacUI();
    return true;
  }
  if (hit.t === 'hbal') {
    tacHistBalanceStage(inc);
    tacUI();
    return true;
  }
  if (hit.t === 'hauto') {
    tacHistAutoUpwind(inc);
    tacUI();
    return true;
  }
  if (hit.t === 'hsup') {
    tacHistReqSupply(inc);
    tacUI();
    return true;
  }
  if (hit.t === 'hsite') {
    const H = tacHistEnsure(inc);
    if (H && H.map) {
      if (hit.spId && H.map.selStn) {
        if (tacHistPlaceStation(inc, H.map.selStn, hit.spId)) {
          H.map.selStn = null;
          H.map.selSpace = hit.spId;
        }
      } else if (hit.spId) {
        H.map.selSpace = hit.spId;
        // 手機：點空間直接打開指揮面板的空間分頁看參數、派員勘查
        if (tacMob()) {
          TAC.mPane = 'side';
          requestAnimationFrame(() => {
            const c = document.querySelector('#tacSide .th-spcard');
            if (c) c.scrollIntoView({ block: 'center' });
          });
        }
      }
      H.ovTab = 'site';
    }
    tSideH = tBotH = '';
    tacUI();
    return true;
  }
  if (hit.t === 'hstn_badge') {
    if (typeof tacHistOpenStation === 'function') tacHistOpenStation(inc, hit.k);
    tacUI();
    return true;
  }
  return false;
}
