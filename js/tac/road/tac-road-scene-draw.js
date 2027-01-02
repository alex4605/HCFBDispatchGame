// 道路現場的各圖層：格子與受困者、標示、路線與水帶、小組；拉遠時小組只畫編號牌。由 tacRoadDraw 呼叫
'use strict';

/** 市區與山區道路的補丁和裂縫（只畫作業區附近），跟著路面捲動 @param {any} g @param {any} G @param {any} B */
function tacRsWear(g, G, B) {
  const a = 80 * G.v.s,
    X = rdaAx(g, true, G.v.s);
  g.save();
  g.translate(G.sx(0), 0);
  rdaRoadWear(X, -a, a, G.top + 4, G.bot - 4, tacRoadSeed(B), tacRoadWear(B));
  g.restore();
}

/** 作業區（畫在車輛下層）：油池、火、煙、受困者 @param {any} g @param {any} inc @param {any} B @param {any} G @param {number} T */
function tacRsGround(g, inc, B, G, T) {
  TAC.vf = 0;
  if (!tacRsFar()) {
    tacDrawFloorCells(g, inc, B, G, B.L, 0, G.t, T, (/** @type {any} */ x) => x.fu < 0.05 || (x.char || 0) >= 0.82);
  } else {
    for (const n of B.L.N) {
      const x = tacCel(B, 0, n.c),
        r = G.r(n.c);
      if (G.rd.st) tacYardCell(g, G, B, n, x, r);
      TAC.hits.push({ t: 'cell', f: 0, c: n.c, x: r[0], y: r[1], w: r[2], h: r[3] });
      if (x.h > 0.05) tacFlameGlow(g, r[0] + r[2] / 2, r[1] + r[3] / 2, Math.max(7, r[3] * 0.5 * x.h));
      if (!(x.srch >= 1 && x.vic > 0) && !((x.pin || 0) > 0)) continue;
      // 還有人在車上的格子：紅點
      g.fillStyle = '#ff5a4a';
      g.beginPath();
      g.arc(r[0] + r[2] / 2, r[1] + r[3] / 2, 3.5, 0, TAU);
      g.fill();
    }
  }
  tacRsStOver(g, B, G, T);
  // 作業區以外的本向道路：上游與下游兩頭
  const y = G.rs.top,
    h = G.rs.bot - y;
  TAC.hits.push(
    { t: 'side', s: 'e', x: G.bx + G.bw, y, w: 1e5, h },
    { t: 'side', s: 'w', x: G.bx - 1e5, y, w: 1e5, h },
  );
}

/** 人員、水帶與標示（畫在車輛上層） @param {any} g @param {any} inc @param {any} B @param {any} G @param {number} T */
function tacRsPeople(g, inc, B, G, T) {
  const t = G.t,
    TP = TAC.tp;
  tacRsHydDraw(g, inc, B, G, T);
  tacExcDraw(g, G, B, 0, T);
  if (tacRsFar()) {
    tacRsSpotDraw(g, inc, B, G, T);
    if (B.psych) tacPsychDrawStreet(g, G, B, B.psych, T);
    if (B.rtf) tacRtfDrawPerimeter(g, G, B, B.rtf, T);
    tacRsBadges(g, B, G);
    return;
  }
  tacDrawFloorMarks(g, B, G, B.L, 0, t, T);
  tacRsSpotDraw(g, inc, B, G, T);
  tacFireFx(g, B, G, 0);
  tacDrawRoutesAndHoses(g, inc, B, G, TP, 0, t, T);
  tacDrawRopes(g, B, G, 0, T);
  tacDrawCrowd(g, B, G, 0, T);
  tacDrawAskPeople(g, inc, B, G, 0, T);
  tacDrawSquads(g, inc, B, G, TP, 0, t, T);
  tacTicDraw(g, B, G, 0);
}

/** 小組編號牌的顏色 */
const TAC_RS_COL = { ems: '#2f6fd0', med: '#2f6fd0', resc: '#b98310', ladder: '#8a3fc0', vent: '#5b6b7a' };
/** 拉遠時：在作業區裡或已選取的小組畫成編號牌，點得到；還在車旁的點車就好 @param {any} g @param {any} B @param {any} G */
function tacRsBadges(g, B, G) {
  /** @type {Record<string, number>} */
  const cnt = {};
  /** @type {number[][]} */
  const put = [];
  TAC.sqp = {};
  B.sq.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    const sel = TAC.sq === q.u || TAC.ms.includes(q.u),
      v = TAC.tp[q.u];
    if (q.f < 0 && v && !q.carry && q.task !== 'emsby' && q.task !== 'station') {
      TAC.sqp[q.u] = v;
      if (sel) {
        const b = (TAC.tv || {})[q.u];
        g.strokeStyle = '#e9a13b';
        g.lineWidth = 2;
        g.strokeRect(v[0] - b.len / 2 - 3, v[1] - b.wid / 2 - 3, b.len + 6, b.wid + 6);
      }
      return;
    }
    const k = q.f + ',' + q.c,
      p = q.f < 0 ? tacRsOut(G, B, q, i, q.side) : G.ctr(q.c);
    let [x, y] = p;
    cnt[k] = (cnt[k] || 0) + 1;
    while (put.some((o) => Math.hypot(o[0] - x, o[1] - y) < 17)) x += 17.5;
    put.push([x, y]);
    TAC.sqp[q.u] = [x, y];
    g.fillStyle = q.down ? '#ff3b2f' : TAC_RS_COL[q.ty] || '#c8322c';
    g.strokeStyle = sel ? '#ffd27a' : '#fff';
    g.lineWidth = sel ? 3 : 1.5;
    g.beginPath();
    g.arc(x, y, 8.5, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.font = '700 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(q.down ? '!' : String(i + 1), x, y + 0.5);
    TAC.hits.unshift({ t: 'sq', id: q.u, x: x - 11, y: y - 11, w: 22, h: 22 });
  });
}

/** 屋外水帶：車尾接出後貼著車道邊拉到進入作業區的那一格 @param {number[]} tp @param {number[]} out @param {number[]} d @param {number} o 並排錯開 */
function tacRsHose(tp, out, d, o) {
  const y = d[1] + o * 0.6,
    k = Math.min(18, Math.abs(d[0] - out[0]) / 2) * Math.sign(d[0] - out[0]);
  return [tp, out, [out[0] + k, y], [d[0], y]];
}

/** 最上層：房況卡、受困者閃框、呼救與現場民眾的話 @param {any} g @param {any} inc @param {any} B @param {any} G @param {number} T */
function tacRsTop(g, inc, B, G, T) {
  tacDrawDragBox(g);
  tacDrawHoverCard(g, inc, B, G, B.L, 0);
  tacFxDraw(g, B, G, 0);
  if (!tacRsFar()) tacDrawChatter(g, inc, B, G);
  tacDrawMaydayLine(g, B, T);
}

/** 第二行的操作提示：選了小組、選了指令時跟著換 @param {any} B @param {number} W */
function tacRsHint(B, W) {
  const q = B.sq.find((/** @type {any} */ x) => x.u === TAC.sq),
    th = TAC.touch || isPhone();
  if (q && TAC.ord)
    return '【' + q.cs + '】' + (tacTN(B, TAC.ord) || TAC.ord) + '：' + (TAC.ord === 'truck' ? '點道路上要停的位置' : '點現場的目標') + '（Esc 取消）'; // prettier-ignore
  if (q)
    return '【' + q.cs + '】' + (th ? '點兩下事故車下預設行動；再點一次車輛切換斜停' : '右鍵點事故車或道路下指示；拖曳車輛換位置，再點一次車輛切換斜停'); // prettier-ignore
  if (W < 600) return '點小組或車輛選取；拖曳車輛換位置，拖曳空白處移動';
  return '點小組或車輛選取（或按 1–9）；拖曳車輛換位置（可停路肩、封閉車道或對向）；拖曳空白處移動，滾輪縮放';
}

/** 移車：把小組的車停到點的位置 @param {any} inc @param {any} B @param {any} q @param {number} x @param {number} y */
function tacRsTruck(inc, B, q, x, y) {
  const u = findUnit(q.u),
    R = tacRoadGeo(B.traf.rd, B.traf.up, tW, tH);
  if (!u || !B.traf.rd.pos[u.id]) return false;
  msg = tacRdDrop(inc, B, u, R.mx(x), R.yl(y));
  return true;
}
