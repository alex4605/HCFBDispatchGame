// 精神急症場景疊在平面圖上的繪製
// 接續檔：tac-psych-overlay-people.js（員警、衛生局人員與患者）
'use strict';

function tacPsychOverlay(g, G, B, vf, T) {
  const P = B.psych;
  if (!P) return;
  tacPsychDrawStreet(g, G, B, P, T);
  const toPx = (gx, gy) => tacGxy(G, gx, gy);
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
    oa = { ...o, toPx: (gx, gy) => tacGxy(G, gx, gy).map((v, i) => v + (i ? at.y - by : at.x - bx)) };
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
    b0 = G.band && G.band[sd],
    // 道路現場的路很長：只框作業區外的那一段
    w = G.rs ? 13 * G.rs.v.s : 0,
    bd = b0 && w ? [sd === 'w' ? b0[0] + b0[2] - w : b0[0], b0[1], w, b0[3]] : b0,
    tgt = TAC.guideTgt;
  if (bd && tgt) {
    g.save();
    const pul = 0.45 + 0.35 * Math.sin(T * 6);
    g.strokeStyle = 'rgba(52,211,153,' + pul.toFixed(2) + ')';
    g.lineWidth = 2;
    g.setLineDash([6, 4]);
    g.strokeRect(bd[0] + 3, bd[1] + 3, bd[2] - 6, bd[3] - 6);
    g.setLineDash([]);
    const lb = tgt.kind === 'pat' ? '點此引導患者自願步出上救護車' : '點此將【' + tgt.label + '】引導至屋外安全區';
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
