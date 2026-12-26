// 精神急症場景疊在平面圖上的繪製：員警、衛生局人員與患者
'use strict';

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
