// 歷史性案件總覽最下面的工具盤：左邊是站點實物、右邊是集結待命的車輛；另含拖曳中與彈回的畫面
'use strict';

/** 站點一格：實物、名稱、放在哪裡 */
function tacHistDrawTool(g, inc, HS, st, x, y, w, h) {
  const sp = tacHistSpaceOf(inc, st.k),
    want = !sp && HS.want && HS.want[st.k],
    rdy = sp ? tacHistRdy(sp, st.k) : 0,
    held = (HS.drag && HS.drag.stnKey === st.k) || HS.map.selStn === st.k;
  g.fillStyle = held ? 'rgba(125,211,252,.24)' : 'rgba(30,41,59,.85)';
  scRR(g, x, y, w, h, 5);
  g.fill();
  g.strokeStyle = held ? '#7dd3fc' : sp ? 'rgba(148,163,184,.25)' : st.col;
  g.lineWidth = held ? 2 : 1;
  g.stroke();
  // 已經放到地圖上的，工具盤裡只留淡影
  if (sp || want) g.globalAlpha = 0.4;
  tacHistDrawStnObj(g, st.k, x + w / 2, y + h * 0.36, Math.min(h * 0.42, w * 0.38), 1, 0);
  g.globalAlpha = 1;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = sp || want ? '#94a3b8' : '#f8fafc';
  g.font = '700 10.5px ' + FONT;
  tacTxtFit(g, st.sh, x + w / 2, y + h - (sp || want ? 18 : 11), w - 4);
  if (sp || want) {
    g.fillStyle = rdy >= 1 ? '#6ee7b7' : '#fde68a';
    g.font = '9px ' + FONT;
    tacTxtFit(
      g,
      want ? '勘查中' : rdy < 1 ? '搭設 ' + Math.round(rdy * 100) + '%' : '已開設',
      x + w / 2,
      y + h - 7,
      w - 4,
    );
  }
  TAC.hits.push({ t: 'htool', k: st.k, x, y, w, h });
}

/** 集結待命的車輛 */
function tacHistDrawTrayCars(g, HS, staged, x, y, w, h, T) {
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#fbbf24';
  g.font = '700 11px ' + FONT;
  tacTxtFit(
    g,
    '🅿 待命 ' + staged.length + ' 車' + (HS.vol ? '　志工 ' + HS.vol.pool + '/' + HS.vol.total : ''),
    x,
    y + 9,
    w - 86,
  );
  const bw = 80,
    bx = x + w - bw;
  g.fillStyle = staged.length ? 'rgba(217,119,6,.92)' : 'rgba(51,65,85,.7)';
  scRR(g, bx, y, bw, 18, 4);
  g.fill();
  g.fillStyle = staged.length ? '#fff' : '#94a3b8';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.fillText('⚡ 平衡分派', bx + bw / 2, y + 9.5);
  TAC.hits.push({ t: 'hbal', x: bx, y, w: bw, h: 18 });
  const n = Math.max(3, Math.floor(w / 54)),
    cw = w / n,
    cy = y + 22,
    ch = h - 22,
    show = Math.min(n, staged.length);
  for (let i = 0; i < show; i++) {
    const u = staged[i],
      more = i === n - 1 && staged.length > n;
    g.fillStyle = 'rgba(30,41,59,.8)';
    scRR(g, x + i * cw + 1, cy, cw - 3, ch, 4);
    g.fill();
    g.fillStyle = '#e2e8f0';
    g.font = '600 9.5px ' + FONT;
    if (more) {
      g.fillText('＋' + (staged.length - n + 1), x + (i + 0.5) * cw, cy + ch / 2);
      break;
    }
    g.save();
    g.translate(x + (i + 0.5) * cw, cy + ch * 0.4);
    tacVeh(g, u, T, Math.min(cw * 0.56, 28), Math.min(ch * 0.36, 12), 0);
    g.restore();
    tacTxtFit(g, u.cs, x + (i + 0.5) * cw, cy + ch - 7, cw - 6);
  }
  if (!show) {
    g.fillStyle = '#94a3b8';
    g.font = '10.5px ' + FONT;
    g.textAlign = 'left';
    tacTxtFit(g, '目前沒有待命的車', x, cy + ch / 2, w);
  }
}

/** 工具盤（桌面） */
function tacHistDrawTray(g, inc, HS, W, pad, y, h, staged, T) {
  const w = W - pad * 2,
    n = TAC_HIST_STNS.length,
    // 站點每格至少 46，剩下的給車輛
    tw = Math.max(46, Math.min(66, (w * 0.6) / n)),
    sw = tw * n;
  g.save();
  g.fillStyle = '#151b23';
  scRR(g, pad, y, w, h, 8);
  g.fill();
  g.strokeStyle = 'rgba(148,163,184,.3)';
  g.lineWidth = 1;
  g.stroke();
  TAC_HIST_STNS.forEach((st, i) => tacHistDrawTool(g, inc, HS, st, pad + 6 + i * tw, y + 5, tw - 4, h - 10));
  tacHistDrawTrayCars(g, HS, staged, pad + sw + 14, y + 6, w - sw - 22, h - 12, T);
  g.restore();
}

/** 拖曳中的站點跟著游標；放錯時彈回原處 */
function tacHistDrawDragGhost(g, HS) {
  const d = HS.drag;
  if (d && d.moved) {
    g.save();
    g.globalAlpha = 0.9;
    tacHistDrawStnObj(g, d.stnKey, d.x, d.y, 34, 1, 0);
    g.restore();
    const m = tacHistStnMeta(d.stnKey);
    g.fillStyle = '#f8fafc';
    g.font = '700 12px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (m) g.fillText(m.n, d.x, d.y + 28);
  }
  const b = HS.back;
  if (!b) return;
  const p = (performance.now() - b.t) / 320;
  if (p >= 1) {
    HS.back = null;
    return;
  }
  const e = 1 - (1 - p) * (1 - p);
  g.save();
  g.globalAlpha = 0.85 * (1 - p * 0.6);
  tacHistDrawStnObj(g, b.k, b.x + (b.x0 - b.x) * e, b.y + (b.y0 - b.y) * e, 34, 1, 0);
  g.restore();
}
