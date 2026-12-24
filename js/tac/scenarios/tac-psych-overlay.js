// 精神急症場景疊在平面圖上的繪製
'use strict';

function tacPsychOverlay(g, G, B, vf, T) {
  const P = B.psych;
  if (!P) return;
  tacPsychDrawStreet(g, G, B, P, T);
  const toPx = (gx, gy) => [G.bx + gx * G.t, G.by + gy * G.t];
  const r = tacPR(G.t); // 與消防／警察／民眾統一人物尺寸
  const pat = P.pat;
  // 有編組帶著走時，人、標籤與陪同者都跟著編組的畫面位置，不留在原來的房間
  const at = pat && pat.state !== 'boarded' ? tacPsychPatAt(G, B, vf) : null;
  const patOnFloor = !!at;
  const patPt = at ? [at.x, at.y] : null;
  const guideMode = TAC.ord === 'guide' && P.phase !== 'rtf' && !P.transported;
  const isSel = (kind, id) => !!(TAC.guideTgt && TAC.guideTgt.kind === kind && String(TAC.guideTgt.id) === String(id));
  const o = { P, T, r, toPx, pat, patOnFloor, patPt, guideMode, isSel, at, B };
  const esc = tacPsychEsc(B),
    here = (/** @type {any} */ x) => (esc && x.accompanying ? !!at : x.f < 0 || x.f === vf);
  let oa = o;
  if (esc && at) {
    const [bx, by] = toPx(pat.vgx, pat.vgy);
    oa = { ...o, toPx: (gx, gy) => [at.x + G.bx + gx * G.t - bx, at.y + G.by + gy * G.t - by] };
  }

  if (guideMode && TAC.guideTgt) tacPsychOvExit(g, G, B, T);
  if (P.doorLocked && patOnFloor && P.lockAdj && P.lockAdj.length) tacPsychOvLock(g, B, o);
  // 2) 家屬／施暴方／關係人（屋外 f<0 於所有樓層皆顯示）
  for (const f of P.fams) {
    if (f.boarded || !here(f)) continue;
    if (f.type === 'perpetrator' && (P.perpCuffed || (P.phase === 'rtf' && P.rtfTarget === 'perp'))) continue;
    tacPsychOvFam(g, B, f.accompanying ? oa : o, f);
  }

  // 3) 自主警力（在 RTF 暴力爆發期間交由 tac-rtf-draw.js 繪製）
  if (P.phase !== 'rtf') {
    for (const p of P.pol) {
      if (p.boarded || !here(p)) continue;
      tacPsychOvPol(g, p.accompanying ? oa : o, p);
    }
  }

  // 4) 協同專業人員（衛生局公衛師／自殺防治訪視員／校護輔導老師）
  if (P.health && (P.health.f < 0 || P.health.f === vf)) tacPsychOvHealth(g, o);

  // 5) 當事人（RTF 針對當事人壓制時由 tac-rtf-draw.js 繪製；家暴施暴方 RTF 時受害者仍保留顯示）
  if (patOnFloor && (P.phase !== 'rtf' || P.rtfTarget === 'perp')) tacPsychOvPat(g, G, o);
}

// 引導移動第 2 步：到達側道路標出屋外安全區
function tacPsychOvExit(g, G, B, T) {
  const sd = B.arr || 's',
    bd = G.band && G.band[sd];
  if (bd) {
    g.save();
    const pul = 0.45 + 0.35 * Math.sin(T * 6);
    g.strokeStyle = 'rgba(52,211,153,' + pul.toFixed(2) + ')';
    g.lineWidth = 2;
    g.setLineDash([6, 4]);
    g.strokeRect(bd[0] + 3, bd[1] + 3, bd[2] - 6, bd[3] - 6);
    g.setLineDash([]);
    const lb =
      TAC.guideTgt.kind === 'pat'
        ? '點此引導患者自願步出上救護車'
        : '點此將【' + TAC.guideTgt.label + '】引導至屋外安全區';
    g.font = '700 10px ' + FONT;
    const tw = g.measureText(lb).width + 14;
    const cx = bd[0] + bd[2] / 2,
      cy = bd[1] + bd[3] / 2;
    g.fillStyle = 'rgba(6,78,59,.9)';
    scRR(g, cx - tw / 2, cy - 9, tw, 18, 5);
    g.fill();
    g.fillStyle = '#a7f3d0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(lb, cx, cy);
    g.restore();
  }
}

// 反鎖房門的鎖頭徽章
function tacPsychOvLock(g, B, o) {
  const { P, T, toPx, pat } = o;

  const pn = B.L.N[pat.c];
  if (pn) {
    g.save();
    const pul = 0.55 + 0.45 * Math.sin(T * 6);
    for (const ac of P.lockAdj) {
      const an = B.L.N[ac];
      if (!an) continue;
      const x0 = Math.max(pn.gx, an.gx),
        x1 = Math.min(pn.gx + pn.gw, an.gx + an.gw);
      const y0 = Math.max(pn.gy, an.gy),
        y1 = Math.min(pn.gy + pn.gh, an.gy + an.gh);
      let dx, dy;
      if (Math.abs(x0 - x1) < 0.05 && y1 > y0) {
        dx = x0;
        dy = (y0 + y1) / 2;
      } else if (Math.abs(y0 - y1) < 0.05 && x1 > x0) {
        dx = (x0 + x1) / 2;
        dy = y0;
      } else {
        dx = (pn.gx + pn.gw / 2 + an.gx + an.gw / 2) / 2;
        dy = (pn.gy + pn.gh / 2 + an.gy + an.gh / 2) / 2;
      }
      const [lx, ly] = toPx(dx, dy);
      const lb = P.triedTalkUnresp ? '🚨反鎖無回應' : '🔒反鎖';
      g.font = '700 9px ' + FONT;
      const tw = g.measureText(lb).width + 8;
      g.fillStyle = P.triedTalkUnresp ? 'rgba(153,27,27,.95)' : 'rgba(120,53,15,.94)';
      scRR(g, lx - tw / 2, ly - 7, tw, 14, 4);
      g.fill();
      g.strokeStyle = P.triedTalkUnresp
        ? 'rgba(248,113,113,' + pul.toFixed(2) + ')'
        : 'rgba(251,191,36,' + pul.toFixed(2) + ')';
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = '#fef3c7';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lb, lx, ly + 0.4);
    }
    g.restore();
  }
}

// 家屬、施暴方與關係人
function tacPsychOvFam(g, B, o, f) {
  const { P, T, r, toPx, pat, patOnFloor, patPt, guideMode, isSel } = o;
  const [fx, fy] = toPx(f.vgx, f.vgy);
  const meta = TAC_PSYCH_FAM_META[f.type] || TAC_PSYCH_FAM_META.soothe;
  const near = patOnFloor && tacPsychSameOrAdj(B, f, pat) > 0 && P.phase !== 'rtf';
  const held = f.heldBy != null;
  if (near && patPt) tacPsychOvFamLink(g, f, fx, fy, patPt, r, T);
  tacPsychOvFamBody(g, o, f, fx, fy, near, meta.col);
  // 員警牽制連線
  if (held) {
    const hp = P.pol.find((p) => p.id === f.heldBy);
    if (hp && hp.f === f.f) {
      const [hx, hy] = toPx(hp.vgx, hp.vgy);
      g.save();
      g.strokeStyle = 'rgba(167,139,250,.8)';
      g.lineWidth = 1.6;
      g.setLineDash([2, 3]);
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(hx, hy);
      g.stroke();
      g.restore();
    }
  }
  tacPsychOvFamLabel(g, o, f, fx, fy, meta.col);
  if (P.phase !== 'rtf' && !P.transported) {
    const sel = isSel('fam', f.id);
    if (guideMode && (!TAC.guideTgt || sel)) tacPsychDrawGuideRing(g, fx, fy, r * 2.2, sel, T);
    TAC.hits.unshift({
      t: 'psychAct',
      kind: 'fam',
      id: f.id,
      label: f.nm + '（' + meta.nm + '）',
      f: f.f,
      c: f.c,
      x: fx - r * 2.5,
      y: fy - r * 2.5,
      w: r * 5,
      h: r * 5,
    });
  }
}

// 與當事人的互動連線：施暴方粗紅鋸齒、敵意紅鋸齒、說教琥珀虛線、安撫綠線
function tacPsychOvFamLink(g, f, fx, fy, patPt, r, T) {
  const held = f.heldBy != null;

  g.save();
  if (f.type === 'perpetrator' && !held) {
    const pul = 0.5 + 0.45 * Math.sin(T * 10);
    g.strokeStyle = 'rgba(220,38,38,' + pul.toFixed(2) + ')';
    g.lineWidth = 2.2;
    g.beginPath();
    const segs = 6;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs,
        mx = fx + (patPt[0] - fx) * u,
        my = fy + (patPt[1] - fy) * u;
      const off = i > 0 && i < segs ? (i % 2 ? 1 : -1) * 4 * Math.sin(T * 18 + i) : 0;
      if (i === 0) g.moveTo(mx, my);
      else g.lineTo(mx + off, my - off);
    }
    g.stroke();
  } else if (f.type === 'hostile') {
    g.strokeStyle = 'rgba(239,68,68,.75)';
    g.lineWidth = 1.6;
    g.beginPath();
    const segs = 5;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs,
        mx = fx + (patPt[0] - fx) * u,
        my = fy + (patPt[1] - fy) * u;
      const off = i > 0 && i < segs ? (i % 2 ? 1 : -1) * 3.5 * Math.sin(T * 14 + i) : 0;
      if (i === 0) g.moveTo(mx, my);
      else g.lineTo(mx + off, my - off);
    }
    g.stroke();
  } else if (f.type === 'agitate') {
    const pul = 0.4 + 0.4 * Math.sin(T * 5 + f.id);
    g.strokeStyle = 'rgba(245,158,11,' + pul.toFixed(2) + ')';
    g.lineWidth = 1.5;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(patPt[0], patPt[1]);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(245,158,11,' + (0.12 + 0.1 * pul).toFixed(2) + ')';
    g.beginPath();
    g.arc(fx, fy, r * 2.4 + pul * 3, 0, TAU);
    g.fill();
  } else if (f.type === 'soothe') {
    g.strokeStyle = 'rgba(52,211,153,.65)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(patPt[0], patPt[1]);
    g.stroke();
  }
  g.restore();
}

// 圓環與人物俯視
function tacPsychOvFamBody(g, o, f, fx, fy, near, col) {
  const { r, T } = o,
    held = f.heldBy != null;
  // 圓環與人物俯視
  g.save();
  if (f.type === 'perpetrator' && !held) {
    const pul = 0.45 + 0.45 * Math.sin(T * 9);
    g.fillStyle = 'rgba(220,38,38,' + (0.14 + 0.1 * pul).toFixed(2) + ')';
    g.beginPath();
    g.arc(fx, fy, r * (2.3 + pul * 0.35), 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(248,113,113,' + (0.6 + 0.35 * pul).toFixed(2) + ')';
    g.lineWidth = 2;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.arc(fx, fy, r * 2.2, 0, TAU);
    g.stroke();
    g.setLineDash([]);
  }
  g.strokeStyle = col;
  g.lineWidth = f.type === 'perpetrator' ? 2.1 : 1.6;
  g.beginPath();
  g.arc(fx, fy, r * 1.65, 0, TAU);
  g.stroke();
  g.restore();
  const coat =
    f.type === 'perpetrator'
      ? '#7f1d1d'
      : f.type === 'hostile'
        ? '#991b1b'
        : f.type === 'agitate'
          ? '#92400e'
          : '#047857';
  const pose =
    f.type === 'perpetrator'
      ? held
        ? 'stand'
        : 'point'
      : f.type === 'hostile'
        ? near && !held
          ? 'point'
          : 'stand'
        : f.type === 'agitate'
          ? near && !held
            ? 'lecture'
            : 'stand'
          : 'open';
  tacPsychDrawCiv(g, fx, fy, r, f.ang || 0, {
    pose,
    ...(f.nm === '同學' ? { uni: o.B.T.uni, teen: o.B.T.uni ? 1 : 0, old: 0 } : { coat }),
    seed: f.seed || 31,
    T,
    mark:
      f.type === 'perpetrator' && !held
        ? 'anger'
        : f.type === 'hostile' && near && !held
          ? 'anger'
          : f.type === 'agitate' && near && !held
            ? 'lecture'
            : f.type === 'soothe' && (near || f.accompanying)
              ? 'heart'
              : null,
  });
}

// 名牌與對話泡泡
function tacPsychOvFamLabel(g, o, f, fx, fy, col) {
  const { r, patPt, guideMode } = o,
    held = f.heldBy != null;
  // 標籤（施暴方永遠顯示，其餘緊貼患者時只在引導或陪同模式顯示）
  const crowd = patPt && Math.hypot(fx - patPt[0], fy - patPt[1]) < r * 6;
  if (f.type === 'perpetrator' || !crowd || guideMode || f.accompanying) {
    g.save();
    const lbl =
      (f.type === 'perpetrator'
        ? '⚠施暴方'
        : f.type === 'hostile'
          ? '敵意'
          : f.type === 'agitate'
            ? '激化（幫倒忙）'
            : '安撫') +
      (f.type === 'perpetrator' ? '' : '・' + f.nm) +
      (f.accompanying ? '・陪同就醫' : held ? '・👮牽制中' : '');
    g.font = '600 9px ' + FONT;
    const tw = g.measureText(lbl).width + 8;
    g.fillStyle = f.type === 'perpetrator' ? 'rgba(127,29,29,.92)' : 'rgba(15,18,24,.84)';
    scRR(g, fx - tw / 2, fy + r * 1.8, tw, 12.5, 3);
    g.fill();
    g.fillStyle = f.type === 'perpetrator' ? '#fecaca' : col;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(lbl, fx, fy + r * 1.8 + 6.3);
    g.restore();
  }
  if (f.speech && f.speechT > 0) {
    const bg =
      f.type === 'perpetrator' || f.type === 'hostile'
        ? 'rgba(127,29,29,.94)'
        : f.type === 'agitate'
          ? 'rgba(146,64,14,.94)'
          : 'rgba(6,78,59,.92)';
    const fg = f.type === 'agitate' ? '#fef3c7' : '#f8fafc';
    tacPsychBubble(g, fx, fy - r * 1.6, f.speech, bg, fg, col);
  }
}

// 員警
function tacPsychOvPol(g, o, p) {
  const { P, T, r, toPx, patPt, guideMode, isSel } = o;
  const [px, py] = toPx(p.vgx, p.vgy);
  const pm = TAC_PSYCH_POL_META[p.behavior] || TAC_PSYCH_POL_META.watch;
  tacPsychDrawPatrol(g, px, py, r, p.ang || 0, p.behavior, T);
  if (!(patPt && Math.hypot(px - patPt[0], py - patPt[1]) < r * 6) || guideMode || p.accompanying) {
    g.save();
    const plb =
      p.cs +
      '·' +
      (p.accompanying
        ? '陪同護送'
        : p.behavior === 'escalate'
          ? '⚠昇階'
          : p.behavior === 'deesc'
            ? 'CIT降階'
            : p.behavior === 'hold'
              ? '牽制隔離'
              : p.f < 0
                ? '門外警戒'
                : '警戒');
    g.font = '600 9px ' + FONT;
    const tw = g.measureText(plb).width + 8;
    g.fillStyle = 'rgba(15,23,42,.88)';
    scRR(g, px - tw / 2, py + r * 1.9, tw, 12.5, 3);
    g.fill();
    g.fillStyle = pm.col;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(plb, px, py + r * 1.9 + 6.3);
    g.restore();
  }
  if (p.speech && p.speechT > 0) {
    tacPsychBubble(
      g,
      px,
      py - r * 1.9,
      p.speech,
      p.behavior === 'escalate'
        ? 'rgba(154,52,18,.94)'
        : p.behavior === 'hold'
          ? 'rgba(76,29,149,.92)'
          : 'rgba(30,58,138,.92)',
      '#f8fafc',
      pm.col,
    );
  }
  if (!P.transported) {
    const sel = isSel('pol', p.id);
    if (guideMode && (!TAC.guideTgt || sel)) tacPsychDrawGuideRing(g, px, py, r * 2.5, sel, T);
    TAC.hits.unshift({
      t: 'psychAct',
      kind: 'pol',
      id: p.id,
      label: p.cs + '（' + pm.nm + '）',
      f: p.f,
      c: p.c,
      x: px - r * 2.8,
      y: py - r * 2.6,
      w: r * 5.6,
      h: r * 5.2,
    });
  }
}

// 協同專業人員
function tacPsychOvHealth(g, o) {
  const { P, r, toPx, pat, patPt } = o;

  const h = P.health,
    cm = tacPsychCollabMeta(h),
    [hx, hy] = toPx(h.vgx, h.vgy);
  if (h.coAssess && patPt && h.f === pat.f) {
    g.save();
    g.strokeStyle = cm.col;
    g.lineWidth = 1.8;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(patPt[0], patPt[1]);
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }
  tacPsychDrawNurse(g, hx, hy, r, h.ang || 0, cm.col);
  g.save();
  const hlb = cm.short + (h.coAssess ? '・會同評估中' : h.coDone ? '・已會同評估' : '');
  g.font = '600 9px ' + FONT;
  const tw = g.measureText(hlb).width + 8;
  g.fillStyle = cm.bg || 'rgba(17,94,89,.9)';
  scRR(g, hx - tw / 2, hy + r * 1.8, tw, 12.5, 3);
  g.fill();
  g.fillStyle = cm.fg || '#ccfbf1';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(hlb, hx, hy + r * 1.8 + 6.3);
  g.restore();
  if (h.speech && h.speechT > 0) {
    tacPsychBubble(g, hx, hy - r * 1.8, h.speech, cm.bg || 'rgba(17,94,89,.94)', cm.fg || '#f0fdfa', cm.col);
  }
}

// 當事人：情緒光圈、狀態標籤與對話
function tacPsychOvPat(g, G, o) {
  const { P, T, r, pat, patPt, guideMode, isSel } = o;

  const [px, py] = patPt;
  const emoCol = P.unresponsive ? '#a855f7' : P.emo >= 75 ? '#ef4444' : P.emo >= 46 ? '#f59e0b' : '#34d399';
  const pul = 0.5 + 0.5 * Math.sin(T * (P.viol >= 70 ? 10 : 4.5));
  g.save();
  g.fillStyle = P.unresponsive
    ? 'rgba(168,85,247,.18)'
    : P.emo >= 75
      ? 'rgba(239,68,68,.18)'
      : P.emo >= 46
        ? 'rgba(245,158,11,.15)'
        : 'rgba(52,211,153,.14)';
  g.beginPath();
  g.arc(px, py, r * (2.2 + pul * 0.35), 0, TAU);
  g.fill();
  g.strokeStyle = emoCol;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(px, py, r * 1.9, 0, TAU);
  g.stroke();
  if (!P.dvMode && P.viol >= 68 && pat.state !== 'cuffed' && pat.state !== 'restrained') {
    g.strokeStyle = 'rgba(248,113,113,' + (0.5 + 0.45 * pul).toFixed(2) + ')';
    g.lineWidth = 1.8;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.arc(px, py, r * (2.65 + pul * 0.45), 0, TAU);
    g.stroke();
    g.setLineDash([]);
  }
  g.restore();

  tacPsychOvPatBody(g, G, o, px, py);
  // 擔架比人長、旁邊還站著隊員：指示條與標籤往外挪，不蓋住約束帶
  const far = tacPsychOnBed(o.B, o.at) ? tacPsychL(G) * 0.55 + r * 1.4 : 0;

  // 患者上方三參數迷你指示條（情／認／暴）
  g.save();
  const bw = 48,
    bx = px - bw / 2,
    by = py - r * 2.4 - 21 - far;
  g.fillStyle = 'rgba(12,14,18,.88)';
  scRR(g, bx - 3, by - 2, bw + 6, 21, 3);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.16)';
  g.lineWidth = 0.8;
  g.stroke();
  tacPsychOvPatBars(g, P, bx, by, bw);
  g.restore();

  // 狀態標籤
  g.save();
  const patName = (P.prof && P.prof.patLbl) || '精神急症患者';
  const stTxt = tacPsychPatTag(P, patName);
  g.font = '700 9.5px ' + FONT;
  const tw = g.measureText(stTxt).width + 10;
  g.fillStyle = pat.state === 'cuffed' ? 'rgba(30,58,138,.94)' : 'rgba(15,18,24,.88)';
  scRR(g, px - tw / 2, py + far + r * 2.1, tw, 13.5, 3);
  g.fill();
  g.fillStyle = pat.state === 'cuffed' ? '#93c5fd' : emoCol;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(stTxt, px, py + far + r * 2.1 + 6.8);
  g.restore();

  if (pat.speech && pat.speechT > 0) {
    tacPsychBubble(g, px, by - 2, pat.speech, 'rgba(30,27,75,.94)', '#f8fafc', emoCol);
  }

  if (!P.transported && !P.doorLocked && P.phase !== 'rtf') {
    const sel = isSel('pat', '0');
    if (guideMode && (!TAC.guideTgt || sel)) tacPsychDrawGuideRing(g, px, py, r * 2.6, sel, T);
    TAC.hits.unshift({
      t: 'psychAct',
      kind: 'pat',
      id: '0',
      label: patName,
      f: pat.f,
      c: pat.c,
      x: px - r * 2.8,
      y: py - r * 2.8,
      w: r * 5.6,
      h: r * 5.6,
    });
  }
}

// 當事人本人（倒臥、受約束、上銬或走動）
function tacPsychOvPatBody(g, G, o, px, py) {
  const { P, T, r, pat, at } = o;
  if (tacPsychDrawStretcher(g, G, o.B, P, at, T)) return;
  const lk = pat.look || {},
    top = (/** @type {string} */ c) => (lk.uni ? { uni: lk.uni } : { coat: lk.coat || c });
  if (pat.state === 'injured') {
    g.save();
    g.fillStyle = 'rgba(153,27,27,.55)';
    g.beginPath();
    g.ellipse(px + r * 0.5, py + r * 0.6, r * 1.8, r * 1.2, 0.3, 0, TAU);
    g.fill();
    g.restore();
    tacVicDraw(g, px, py, tacVicSc(G.t), pat.ang || 0, {
      pose: 'lie',
      ...top('#7c3aed'),
      seed: pat.seed || 13,
      vh: 0.4,
      T,
    });
  } else if (P.unresponsive || pat.state === 'unresponsive') {
    tacVicDraw(g, px, py, tacVicSc(G.t), pat.ang || 0, {
      pose: 'lie',
      ...top('#6366f1'),
      seed: pat.seed || 13,
      vh: 0.55,
      T,
    });
  } else if (pat.state === 'cuffed') {
    tacVicDraw(g, px, py, r * 2, pat.ang || 0, {
      pose: 'crouch',
      ...top('#7c3aed'),
      seed: pat.seed || 13,
      T,
    });
  } else {
    const pose = pat.state === 'walking' ? 'pace' : P.emo >= 75 ? 'headhold' : pat.state === 'calm' ? 'sit' : 'pace';
    tacPsychDrawCiv(g, px, py, r, at.a, {
      pose,
      ...top('#7c3aed'),
      hair: lk.hair,
      old: lk.old,
      prop:
        P.emo >= 45 || lk.prop === 'baby'
          ? lk.prop || (!P.dvMode && P.wpn && P.wpn !== 'fists' && P.wpn !== 'cane' && P.viol >= 55 ? P.wpn : null)
          : null,
      seed: pat.seed || 13,
      T,
      mark: P.emo >= 75 ? 'anger' : P.emo >= 45 ? 'sweat' : null,
    });
  }

  if (pat.state === 'cuffed') {
    g.save();
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(px - 3.5, py + 1, 3, 0, TAU);
    g.arc(px + 3.5, py + 1, 3, 0, TAU);
    g.stroke();
    g.restore();
  }
  if (P.cog < 45 && !P.unresponsive && pat.state !== 'restrained' && pat.state !== 'cuffed') {
    g.save();
    g.fillStyle = '#c084fc';
    g.font = '700 11px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', px + r * 1.7, py - r * 1.6);
    g.restore();
  }
}

// 情緒、認知、暴力三條小指示條
function tacPsychOvPatBars(g, P, bx, by, bw) {
  const bars = [
    ['情', P.emo, P.emo >= 75 ? '#ef4444' : P.emo >= 46 ? '#f59e0b' : '#34d399'],
    ['認', P.cog, P.cog >= 45 ? '#38bdf8' : '#c084fc'],
    [P.dvMode ? '危' : '暴', P.viol, P.viol >= 75 ? '#ef4444' : P.viol >= 45 ? '#f97316' : '#94a3b8'],
  ];
  g.font = '600 7.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const y0 = by + 3 + i * 6;
    g.fillStyle = '#cbd5e1';
    g.fillText(bars[i][0], bx, y0);
    g.fillStyle = 'rgba(255,255,255,.12)';
    g.fillRect(bx + 11, y0 - 2, bw - 12, 3.6);
    g.fillStyle = bars[i][2];
    g.fillRect(bx + 11, y0 - 2, Math.max(1, (bw - 12) * Math.max(0, Math.min(1, bars[i][1] / 100))), 3.6);
  }
}

// 當事人的狀態文字
function tacPsychPatTag(P, patName) {
  const pat = P.pat;
  return P.declined
    ? '✅ 已結案'
    : pat.state === 'injured'
      ? P.bleedCtl
        ? '止血完成・擔架後送'
        : '🩸自傷出血・待止血'
      : P.unresponsive
        ? '⚠ 意識不清・急需救治'
        : (P.imp || 0) >= 60
          ? '⚠ 衝動高危'
          : pat.state === 'cuffed'
            ? '🔒警方已上銬・待約束'
            : pat.state === 'restrained'
              ? '擔架保護約束中'
              : pat.state === 'walking'
                ? '自願步出就醫'
                : P.doorLocked
                  ? '🔒 ' + patName + '（反鎖）'
                  : P.assessed
                    ? P.canDeclineNow
                      ? patName + '(可結案／送醫)'
                      : P.cog >= 45 && !P.legalMet
                        ? patName + '(可自願)'
                        : patName + '(需約束)'
                    : patName;
}
