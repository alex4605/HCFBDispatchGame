// 歷史性案件總覽：周邊空間卡片（名稱、可放幾站、勘查進度、已設站點、能不能放的原因）
'use strict';
/** 卡片尺寸：full 三層資訊、mid 名稱＋一列、tiny（手機）只有名稱與站點圖示 */
const tacHistCardSz = (w, h) => (w >= 130 && h >= 72 ? 'full' : h >= 44 ? 'mid' : 'tiny');
/** 勘查狀態 [文字, 顏色]；已勘查為 null */
function tacHistSvTag(sp) {
  const sv = tacHistSvOf(sp);
  if (sv === 0) return ['尚未勘查', '#94a3b8'];
  if (sv === 1) return ['🔍 勘查 ' + Math.round(((sp.svT || 0) / (sp.svD || 30)) * 100) + '%', '#7dd3fc'];
  return sv === 3 ? ['✕ 婉拒借用', '#fca5a5'] : null;
}
/** 預定進駐、還在勘查的站點 @returns {string[]} */
const tacHistWantAt = (HS, sp) => (HS.want ? Object.keys(HS.want).filter((k) => HS.want[k].sp === sp.id) : []);

/** 底色與外框：放置模式時可放的亮綠（有顧慮為琥珀），不能放的壓暗 */
function tacHistCardFrame(g, sp, r, st) {
  const { chk, isSel, lowPol, hover } = st,
    warn = chk && chk.ok && chk.warn.filter((w) => !w.startsWith('尚未勘查')).length;
  let tint = 'rgba(8,12,18,.42)',
    line = isSel
      ? '#38bdf8'
      : lowPol
        ? '#f59e0b'
        : sp.special
          ? 'rgba(251,191,36,.6)'
          : sp.stations.length
            ? 'rgba(56,189,248,.65)'
            : 'rgba(148,163,184,.4)',
    lw = isSel ? 2.2 : 1.2;
  if (chk) {
    tint = !chk.ok ? 'rgba(8,12,18,.74)' : warn ? 'rgba(180,83,9,.4)' : 'rgba(5,120,85,.42)';
    line = !chk.ok ? 'rgba(148,163,184,.25)' : warn ? '#f59e0b' : '#34d399';
    lw = !chk.ok ? 1 : hover ? 4 : 2.4;
  }
  scRR(g, r.x, r.y, r.w, r.h, 3);
  g.fillStyle = tint;
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = lw;
  g.stroke();
}
/** 已設站點的實物：搭設中由左到右變實，預定中只有淡影；點選或拖曳用的範圍也在這裡登記 */
function tacHistCardStns(g, inc, HS, sp, x, y, w, h) {
  const want = tacHistWantAt(HS, sp).filter((k) => !sp.stations.includes(k)),
    all = [...sp.stations, ...want],
    gap = 4,
    bw = Math.min(110, (w - gap * (all.length - 1)) / all.length);
  all.forEach((sk, i) => {
    const m = tacHistStnMeta(sk) || { ic: '🏛', sh: sk, col: '#38bdf8' },
      bx = x + i * (bw + gap),
      wait = !sp.stations.includes(sk),
      rd = wait ? 0 : tacHistRdy(sp, sk),
      n =
        sk === 'treat' && HS.med
          ? tacHistTotalMedQueue(inc)
          : sk === 'family' && HS.family
            ? HS.family.waiting || 0
            : 0;
    const load = wait ? 0 : tacHistStnLoad(inc, sk),
      big = h >= 34 && bw >= 44,
      oh = big ? Math.min(h - 13, bw / 2.4) : Math.min(h - 4, bw / 2.4);
    g.fillStyle = wait ? 'rgba(15,23,42,.45)' : 'rgba(15,23,42,.8)';
    scRR(g, bx, y, bw, h, 4);
    g.fill();
    g.strokeStyle = m.col;
    g.lineWidth = 1.2;
    if (rd < 1) g.setLineDash([4, 3]);
    g.stroke();
    g.setLineDash([]);
    tacHistDrawStnObj(g, sk, bx + (big ? bw / 2 : oh * 1.2 + 2), y + oh / 2 + 2, oh, rd, load);
    const left = big ? 0 : oh * 2.4 + 5,
      st = wait ? ' 預定' : rd < 1 ? ' ' + Math.round(rd * 100) + '%' : n ? ' ' + n : '';
    g.fillStyle = wait ? '#cbd5e1' : rd < 1 ? '#fde68a' : '#f8fafc';
    g.font = '700 ' + (h >= 24 ? 11 : 9.5) + 'px ' + FONT;
    g.textAlign = 'center';
    if (bw - left >= 20)
      tacTxtFit(
        g,
        m.sh + (bw - left >= 58 ? st : ''),
        bx + left + (bw - left) / 2,
        big ? y + h - 7 : y + h / 2,
        bw - left - 4,
      );
    g.textAlign = 'left';
    if (!wait) TAC.hits.push({ t: 'hstn_badge', k: sk, spId: sp.id, x: bx, y, w: bw, h });
  });
}
/** 放置模式最下面一行：能不能放、為什麼 @returns {[string, string]} */
function tacHistCardVerdict(sp, chk, narrow) {
  if (narrow && !chk.ok) return ['✕ 不能放', '#cbd5e1'];
  if (!chk.ok) return ['✕ ' + chk.why.replace(sp.name, '').replace(/^：/, ''), '#cbd5e1'];
  const warn = chk.warn.filter((w) => !w.startsWith('尚未勘查'));
  if (warn.length) return ['⚠ ' + warn[0], '#fde68a'];
  return [chk.warn.length && !narrow ? '✓ 可放（勘查後進駐）' : '✓ 可放', '#a7f3d0'];
}
/** 一張周邊空間卡片 */
function tacHistDrawSpaceCard(g, inc, HS, sp, r, activeStn) {
  const need = tacHistSpacePolNeed(sp),
    lowPol = sp.stations.length > 0 && sp.police < need,
    chk = activeStn ? tacHistCanPlace(inc, activeStn, sp) : null,
    d = HS.drag,
    hover = !!(d && d.moved && d.x >= r.x && d.x <= r.x + r.w && d.y >= r.y && d.y <= r.y + r.h),
    sz = tacHistCardSz(r.w, r.h),
    full = sz === 'full',
    tag = tacHistSvTag(sp),
    want = tacHistWantAt(HS, sp).length > 0,
    L = r.x + (full ? 10 : 5),
    iw = r.w - (full ? 20 : 10);
  tacHistCardFrame(g, sp, r, { chk, isSel: HS.map.selSpace === sp.id, lowPol, hover });
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = chk && !chk.ok ? '#94a3b8' : '#f8fafc';
  g.font = '700 ' + (full ? 13 : 10) + 'px ' + FONT;
  const nm = (sp.special ? '★' : '') + sp.ic + ' ' + sp.name;
  if (sz === 'tiny') {
    // 太矮放不下兩列：名稱在左、站點在右
    const nw = sp.stations.length ? iw * 0.5 : iw;
    tacTxtFit(g, nm, L, r.y + r.h / 2, nw);
    if (sp.stations.length) tacHistCardStns(g, inc, HS, sp, L + nw + 3, r.y + 3, iw - nw - 3, r.h - 6);
    return;
  }
  // 窄而高的卡片（手機直式）：名稱可以折成兩行
  const n2 = !full && r.h >= 64 ? tacTxtWrap(g, nm, L, r.y + 11, iw) : 0;
  if (full || r.h < 64) tacTxtFit(g, nm, L, r.y + (full ? 15 : 11), iw);
  const botY = r.y + r.h - (full ? 13 : 8);
  // 最下面一行墊深色，不被遮雨棚、車格線干擾
  g.fillStyle = 'rgba(8,12,18,.55)';
  g.fillRect(r.x + 2, r.y + r.h - (full ? 24 : 15), r.w - 4, full ? 22 : 13);
  // 已經預定搬到別處的站點不占名額
  const cap = sp.stations.filter((k) => !(HS.want && HS.want[k] && HS.want[k].sp !== sp.id)).length + '/' + sp.size,
    busy = sp.stations.length > 0 || want,
    // 矮卡片有站點時，把第二列讓給站點徽章，容量改寫在最下面
    meta = full && !(busy && r.h < 94);
  if (meta) {
    g.fillStyle = '#cbd5e1';
    g.font = '11px ' + FONT;
    const a = [cap + ' 站', '曝光' + TAC_HIST_EXP_N[sp.exposure], sp.exits + ' 出口'];
    if (sp.indoor) a.push('室內');
    tacTxtFit(g, a.join('  '), L, r.y + 33, iw);
  }
  g.font = (full ? '700 11.5px ' : '700 9px ') + FONT;
  if (chk) {
    const v = tacHistCardVerdict(sp, chk, r.w < 130);
    g.fillStyle = v[1];
    tacTxtFit(g, v[0], L, botY, iw);
  }
  const midY = r.y + (meta ? 43 : full ? 26 : 20 + n2),
    midH = Math.min(full ? 48 : 34, botY - (full ? 9 : 6) - midY);
  if (busy) tacHistCardStns(g, inc, HS, sp, L, midY, iw, midH);
  else if (full && !chk) {
    g.fillStyle = 'rgba(226,232,240,.8)';
    g.font = '12px ' + FONT;
    tacTxtFit(g, '可設 ' + sp.accepts.map((k) => tacHistStnMeta(k)?.ic || '').join(' '), L, midY + midH / 2, iw);
  }
  if (chk) return;
  g.font = (full ? '600 11px ' : '600 9px ') + FONT;
  if (sp.stations.length) {
    g.fillStyle = lowPol ? '#fbbf24' : '#7dd3fc';
    tacTxtFit(
      g,
      (lowPol ? '⚠ 缺警力 ' : '👮 警力 ') + sp.police + '/' + need + (full && !meta ? '  ' + cap + ' 站' : ''),
      L,
      botY,
      iw,
    );
  } else if (tag) {
    g.fillStyle = tag[1];
    tacTxtFit(g, tag[0], L, botY, iw);
    if (tacHistSvOf(sp) === 1) {
      g.fillStyle = 'rgba(56,189,248,.25)';
      g.fillRect(r.x + 3, r.y + r.h - 5, r.w - 6, 3);
      g.fillStyle = '#38bdf8';
      g.fillRect(r.x + 3, r.y + r.h - 5, (r.w - 6) * Math.min(1, (sp.svT || 0) / (sp.svD || 30)), 3);
    }
  }
}
/** 周邊空間：街景底紋、卡片與降落場直升機 */
function tacHistDrawOvSpaces(g, inc, HS, G, T) {
  const activeStn = (HS.drag && HS.drag.stnKey) || HS.map.selStn;
  for (const sp of HS.map.spaces) {
    const r = tacHistSpRect(G, sp);
    g.save();
    g.fillStyle = sp.col || '#1f2937';
    g.fillRect(r.x, r.y, r.w, r.h);
    tacHistDrawSpaceBackdrop(g, sp, r.x, r.y, r.w, r.h);
    tacHistDrawSpaceCard(g, inc, HS, sp, r, activeStn);
    const heli = sp.stations.includes('lz') && HS.lz && HS.lz.heli;
    if (heli && heli.st !== 'idle') {
      const k = heli.st === 'inbound' ? 1 - heli.p : heli.st === 'outbound' ? heli.p : 0,
        dx = k * 34,
        dy = k * 28,
        hdg = heli.st === 'outbound' ? Math.atan2(-28, 34) : Math.atan2(28, -34),
        alt = heli.st === 'landed' ? 0 : Math.min(1, Math.hypot(dx, dy) / 44);
      tacHistDrawHeli(g, r.x + r.w / 2 + dx, r.y + r.h / 2 - dy, hdg, Math.min(TAC_HIST_PPM, r.w / 22), T, 1, alt);
    }
    TAC.hits.push({ t: 'hsite', spId: sp.id, x: r.x, y: r.y, w: r.w, h: r.h });
    g.restore();
  }
}
