// 戰術平面圖最上層的文字與標示：標題提示、坍塌遮罩、樓梯間標示、框選框、暫停橫幅、MAYDAY 名單（由 tac-draw-main.js 拆出）
'use strict';
/** 上方標題與操作提示 */
function tacDrawHint(g, B, G, vf) {
  const L = B.L;
  // 提示列（手機窄螢幕改為精簡標題，避免桌面鍵鼠提示文字溢出）
  const isMob = tW <= 680;
  g.fillStyle = 'rgba(13,16,21,.72)';
  g.fillRect(tacRailW(B), 0, tW, isMob ? 20 : 26);
  g.font = (isMob ? '11px ' : '12px ') + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillStyle = 'rgba(236,234,227,.85)';
  const sq = B.sq.find((q) => q.u === TAC.sq);
  const titleTxt = B.out
    ? '場區平面' + (B.wind && (!tacNoFire(B) || B.chem) ? '（' + B.wind.nm + '）' : '')
    : vf >= B.F
      ? '屋頂'
      : tacFlr(B, vf) +
        ' 平面' +
        (B.radd && vf === B.F - 1 ? ' · ' + B.radd.nm : L.nm ? ' · ' + L.nm : '') +
        (vf < B.bf
          ? '（' + (B.ship ? '在水線下' : '地下室') + '：無對外窗）'
          : vf === B.bf && L.arcade
            ? '（1F 騎樓店面）'
            : '');
  const hintTxt = isMob
    ? ''
    : sq
      ? TAC.ord
        ? '【' +
          sq.cs +
          '】' +
          (tacTN(B, TAC.ord) || TAC.ord) +
          '：' +
          ((TAC_ORD.find((o) => o[0] === TAC.ord) || [])[3] || '').split('｜')[1] +
          '（Esc 取消）'
        : '【' +
          sq.cs +
          (TAC.touch || isPhone()
            ? '】點兩下房間下預設行動；或選下方指令再點目標'
            : '】左鍵選取／看房況 · 右鍵點房間或道路下指示')
      : TAC.touch || isPhone()
        ? '先點選小組或車輛，再點房間'
        : '先點選小組或車輛（或按 1–9）；左側／[ ] 切換樓層';
  const hdrX = G.sw > 0 ? G.sx + G.sw + (isMob ? 8 : 18) : 8;
  tacTxtFit(
    g,
    tacShipWords(B, hintTxt ? titleTxt + '　' + hintTxt : titleTxt),
    hdrX,
    isMob ? 5 : 8,
    Math.max(60, tW - hdrX - 8),
  );
}
/** 坍塌樓層：整層斜線遮罩 */
function tacDrawCollapsed(g, B, G, vf) {
  // 坍塌樓層：整層斜線遮罩
  if (B.cz && B.cz.has(vf)) {
    g.save();
    g.beginPath();
    g.rect(G.bx, G.by, G.bw, G.bh);
    g.clip();
    g.fillStyle = 'rgba(60,20,15,.16)';
    g.fillRect(G.bx, G.by, G.bw, G.bh);
    g.strokeStyle = 'rgba(255,90,60,.16)';
    g.lineWidth = 3;
    for (let k = -G.bh; k < G.bw; k += 22) {
      g.beginPath();
      g.moveTo(G.bx + k, G.by + G.bh);
      g.lineTo(G.bx + k + G.bh, G.by);
      g.stroke();
    }
    g.restore();
    g.fillStyle = '#ff8a6a';
    g.font = '700 18px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeStyle = 'rgba(15,8,6,.85)';
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.strokeText((B.steel ? '屋頂坍塌' : '樓板坍塌') + '・禁止進入', G.bx + G.bw / 2, G.by + G.bh / 2);
    g.fillText((B.steel ? '屋頂坍塌' : '樓板坍塌') + '・禁止進入', G.bx + G.bw / 2, G.by + G.bh / 2);
  }
}
/** 樓梯間：前進指揮所 */
function tacDrawStairTags(g, B, G, vf, T) {
  // 樓梯間：前進指揮所（2D 裝備圖示）
  if (vf < B.F) {
    const r0 = G.r(0);
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    if (B.fwd && vf === B.fwd.f) {
      if (tacFwdOK(B)) tacStnDraw(g, 'fwd', r0[0] + r0[2] / 2, r0[1] - 14, T, B);
      g.fillStyle = tacFwdOK(B) ? '#5dcaa5' : '#9d9a92';
      g.fillText(
        '前進指揮所' + (tacFwdOK(B) ? '（瓶 ' + (B.fwd.stock * 3 + Math.floor(B.airS || 0)) + '）' : ''),
        r0[0] + r0[2] / 2,
        r0[1] - (tacFwdOK(B) ? 27 : 2),
      );
    }
  }
}
/** 框選框 */
function tacDrawDragBox(g) {
  // 框選框
  if (TAC.drag && Math.hypot(TAC.drag.x1 - TAC.drag.x0, TAC.drag.y1 - TAC.drag.y0) > 8) {
    const d = TAC.drag;
    g.strokeStyle = '#e9a13b';
    g.lineWidth = 1.5;
    g.setLineDash([5, 4]);
    g.strokeRect(Math.min(d.x0, d.x1), Math.min(d.y0, d.y1), Math.abs(d.x1 - d.x0), Math.abs(d.y1 - d.y0));
    g.setLineDash([]);
    g.fillStyle = 'rgba(233,161,59,.08)';
    g.fillRect(Math.min(d.x0, d.x1), Math.min(d.y0, d.y1), Math.abs(d.x1 - d.x0), Math.abs(d.y1 - d.y0));
  }
}
/** 事件暫停橫幅 */
function tacDrawPauseBar(g, G) {
  const isMob = tW <= 680;
  // 事件暫停橫幅
  if (paused && TAC.pmsg) {
    g.font = (isMob ? '600 11px ' : '600 12px ') + FONT;
    const tx = '⏸ ' + TAC.pmsg + (isMob ? '' : '　（空白鍵繼續）'),
      sideEnd = G.sw > 0 ? G.sx + G.sw + 8 : 8,
      tw = Math.min(tW - sideEnd - 8, g.measureText(tx).width + 24),
      bx = Math.max(sideEnd, sideEnd + (tW - sideEnd - tw) / 2),
      by = tH - (G.rs ? 58 : 30); // 道路現場下緣是防護狀態列
    g.fillStyle = 'rgba(120,24,20,.9)';
    g.fillRect(bx, by, tw, 22);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    tacTxtFit(g, tx, bx + tw / 2, by + 11, tw - 10);
  }
}
/** 右上角 MAYDAY 名單 */
function tacDrawMaydayLine(g, B, T) {
  if (B.mayday) {
    g.fillStyle = 'rgba(226,86,79,' + (0.6 + 0.4 * Math.sin(T * 8)).toFixed(2) + ')';
    g.font = '700 14px ' + FONT;
    g.textAlign = 'right';
    g.fillText(
      'MAYDAY × ' +
        B.mayday +
        '　' +
        B.sq
          .filter((q) => q.down)
          .map((q) => q.cs + ' ' + tacFlr(B, q.f))
          .join('、'),
      tW - 10,
      8,
    );
  }
}
