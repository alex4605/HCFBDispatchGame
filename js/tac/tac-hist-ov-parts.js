// 歷史性案件總覽：周邊空間與分區卡片（由 tac-hist-draw.js 拆出）
'use strict';
/** 周邊空間：街景底紋、地標與站點徽章 */
function tacHistDrawOvSpaces(g, inc, HS, G, T) {
  const M = HS.map,
    { x: mapX, y: mapY, cw, ch } = G;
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
      const n2 = tacTxtWrap(g, (sp.special ? '★' : '') + sp.ic + ' ' + sp.name, sx + 5, sy + 11, sw - 10);
      if (svTag) {
        g.fillStyle = sv === 1 ? '#7dd3fc' : sv === 3 ? 'rgba(252,165,165,.8)' : 'rgba(148,163,184,.75)';
        g.font = '600 9px ' + FONT;
        const wk = HS.want ? Object.keys(HS.want).filter((k) => HS.want[k].sp === sp.id) : [];
        tacTxtFit(
          g,
          svTag + (wk.length ? ' → ' + wk.map((k) => tacHistStnMeta(k)?.sh || k).join('/') : ''),
          sx + 5,
          sy + 24 + n2,
          sw - 8,
        );
        if (sv === 1) {
          const pw = sw - 10;
          g.fillStyle = 'rgba(56,189,248,.25)';
          g.fillRect(sx + 5, sy + 31 + n2, pw, 3);
          g.fillStyle = '#38bdf8';
          g.fillRect(sx + 5, sy + 31 + n2, pw * Math.min(1, (sp.svT || 0) / (sp.svD || 30)), 3);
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
    const n2 = tacTxtWrap(g, (sp.special ? '★' : '') + sp.ic + ' ' + sp.name, sx + 5, sy + 11, sw - 10);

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
    if (!n2) g.fillText(tacHistFit(g, metaStr, sw - 10), sx + 5, sy + 22);

    if (dropChk && HS.drag) {
      const warns = dropChk.warn || [];
      g.fillStyle = !dropChk.ok ? '#94a3b8' : warns.length ? '#fde68a' : '#6ee7b7';
      g.font = '700 9.5px ' + FONT;
      tacTxtFit(
        g,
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
          tacTxtFit(g, stM.ic + '🏗' + Math.round(rd * 100) + '%', bx + bW / 2, bY + bH / 2 - 1, bW - 3);
        } else tacTxtFit(g, stM.ic + (bW >= 42 ? stM.sh : '') + extra, bx + bW / 2, bY + bH / 2, bW - 3);
        TAC.hits.push({ t: 'hstn_badge', k: sk, spId: sp.id, x: bx, y: bY, w: bW, h: bH });
      });

      if (sh >= 62) {
        g.fillStyle = lowPol ? '#fbbf24' : '#7dd3fc';
        g.font = '600 8.5px ' + FONT;
        g.textAlign = 'left';
        tacTxtFit(g, (lowPol ? '⚠缺警 ' : '👮警 ') + sp.police + '/' + need, sx + 5, sy + sh - 7, sw - 10);
      }
    } else if (sh >= 52) {
      g.fillStyle = svTag ? (sv === 3 ? '#fca5a5' : '#7dd3fc') : 'rgba(203,213,225,.6)';
      g.font = '8.5px ' + FONT;
      tacTxtFit(
        g,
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
}
/** 中央戰術核心的分區卡片 */
function tacHistDrawOvCore(g, inc, HS, G, Bs, T) {
  const M = HS.map,
    { x: mapX, y: mapY, cw, ch } = G;
  // 9) 繪製中央 2~4 格戰術核心（分區即時態勢；點卡片選取，巡視／接管在右側面板）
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
      tacTxtFit(g, '🚑 傷患轉運交接口', cx + cardW / 2, cy + cardH * 0.28, cardW - 10);
      g.fillStyle = '#e2e8f0';
      g.font = '600 10px ' + FONT;
      tacTxtFit(g, '醫療站待送 ' + qN + ' · 已送 ' + txN, cx + cardW / 2, cy + cardH * 0.56, cardW - 10);
      g.fillStyle = '#94a3b8';
      g.font = '9px ' + FONT;
      tacTxtFit(g, '救出→醫療站門口二次檢傷', cx + cardW / 2, cy + cardH * 0.8, cardW - 10);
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
    const sel = HS.selSec === i;
    g.strokeStyle = borderCol;
    g.lineWidth = B.mayday || cmd === 'player' ? 2.2 : 1.5;
    g.stroke();
    if (sel) {
      // 已選取：外框白色描邊，對應右側面板高亮的分區卡
      g.strokeStyle = 'rgba(248,250,252,.95)';
      g.lineWidth = 2;
      scRR(g, cx - 2, cy - 2, cardW + 4, cardH + 4, 9);
      g.stroke();
    }

    // 矮卡片（手機橫放）：單列顯示區名、火勢、待救與指揮權；點卡片到右側面板操作
    if (cardH < 64) {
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
      const tag = B.done ? '✓' : cmd === 'player' ? '⚔' : '🤖';
      g.fillText(tacHistFit(g, nm, cardW - 32), cx + 6, cy + cardH / 2);
      g.textAlign = 'right';
      g.fillStyle = cmd === 'player' ? '#fde68a' : '#7dd3fc';
      g.fillText(tag, cx + cardW - 6, cy + cardH / 2);
      TAC.hits.push({ t: 'hsec', i, x: cx, y: cy, w: cardW, h: cardH });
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
    tacTxtFit(
      g,
      String.fromCharCode(65 + i) + (cardW < 130 ? ' ' : '區 · ') + tacHistSecShort(inc, B, i),
      cx + 8,
      cy + 14,
      cardW - (cardW < 130 ? 40 : 64),
    );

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
      (cardW < 130 ? ' 👥' + left : ' · 👥待救' + left + ' · 🚒' + us.length + '車/' + B.sq.length + '組');
    tacTxtFit(g, stLine, cx + 8, cy + 48, cardW - 16);

    if (B.mayday && cardH >= 96) {
      g.fillStyle = '#fca5a5';
      g.font = '700 10px ' + FONT;
      tacTxtFit(g, '🚨 MAYDAY 人員受困！', cx + 8, cy + 64, cardW - 16);
    }

    // 卡片底部：選取提示（巡視／接管等操作統一在右側面板）
    if (cardH >= 78) {
      g.fillStyle = sel ? '#f8fafc' : '#64748b';
      g.font = (sel ? '600 ' : '') + '9.5px ' + FONT;
      g.textAlign = 'center';
      tacTxtFit(g, sel ? '▶ 右側面板操作巡視／接管' : '點選查看', cx + cardW / 2, cy + cardH - 10, cardW - 12);
    }
    TAC.hits.push({ t: 'hsec', i, x: cx, y: cy, w: cardW, h: cardH });
    g.restore();
  }
}
