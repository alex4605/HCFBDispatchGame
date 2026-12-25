// 歷史性案件總覽：中央作業區的分區卡片（周邊空間卡片在 tac-hist-space-card.js）
'use strict';
/** 中央戰術核心的分區卡片 */
function tacHistDrawOvCore(g, inc, HS, G, Bs, T) {
  const M = HS.map;
  // 9) 繪製中央 2~4 格戰術核心（分區即時態勢；點卡片選取，巡視／接管在右側面板）
  for (const c of M.core) {
    const r = tacHistCell(G, c.gx, c.gy, c.w, c.h),
      cx = r.x + 2,
      cy = r.y + 2,
      cardW = r.w - 4,
      cardH = r.h - 4;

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
      if (cardH < 48) {
        tacTxtFit(g, '🚑 轉運 待送 ' + qN, cx + cardW / 2, cy + cardH / 2, cardW - 8);
        g.restore();
        continue;
      }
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
      String.fromCharCode(65 + i) + (cardW < 130 ? ' ' : '區 · ') + tacHistSecShort(inc, B),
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
