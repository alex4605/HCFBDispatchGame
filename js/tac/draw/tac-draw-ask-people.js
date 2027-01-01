// 地圖上可以詢問的人：門外的屋主、目擊者與鄰居，管理室或撤到外面的管理員；點他就能派小組去問（行為在 tac-ask-people.js）
'use strict';

/** 站在哪裡：[x, y, 面向]；這一層看不到時回傳 null @param {any} G @param {any} B @param {any} p @param {number} vf */
function tacAskSpot(G, B, p, vf) {
  const r = tacPR(G.t);
  if (p.f >= 0) {
    if (p.f !== vf) return null;
    if (p.ty === 'look') return [G.bx + p.gx * G.t, G.by + p.gy * G.t, 0];
    // 管理員的位置與 tacDrawByGuard 一致
    const b = G.r(p.c),
      u = Math.min(b[2], b[3]);
    return [b[0] + b[2] / 2 + (B.by.gd.st === 'mic' ? b[2] * 0.2 : 0), b[1] + u * 0.5, -Math.PI / 2];
  }
  if (p.asm) return tacBySpot(G, B, B.asm[0].sl);
  if (p.ty === 'near' && B.by) return tacBySpot(G, B, B.by.ppl[p.n].sl);
  const s = p.side,
    v = TAC_SDV[s],
    hz = s === 'n' || s === 's',
    d = G.L.door[s] ? tacDoor(G, s) : [G.bx + G.bw / 2, G.by + G.bh / 2],
    // 樓下聚集的住戶在門的一頭，單獨的人站另一頭；小組待命的位置在門的右／下方
    i = p.ty === 'owner' || p.ty === 'wit' ? 0 : 1,
    lat = -r * (4 + i * 6),
    dep = r * 2.4,
    ex = hz ? (v[1] < 0 ? G.by : G.by + G.bh) : v[0] < 0 ? G.bx : G.bx + G.bw,
    x = hz ? Math.max(G.bx + r, d[0] + lat) : ex + v[0] * dep,
    y = hz ? ex + v[1] * dep : Math.max(G.by + r, d[1] + lat);
  return [x, y, Math.atan2(-v[1], -v[0])];
}
/** 問話的小組站的位置：在對方靠馬路的那一面 @param {any} G @param {any} B @param {any} q */
function tacAskStand(G, B, q) {
  const p = B.civ && B.civ.ppl && B.civ.ppl.find((/** @type {any} */ x) => x.id === q.askP),
    a = p && p.f < 0 && tacAskSpot(G, B, p, TAC.vf || 0);
  if (!a) return null;
  const v = TAC_SDV[q.side],
    r = tacPR(G.t) * (B.rtf && p.asm ? -3.6 : 3.6); // 對街的集合點：從靠建物那一面過去問
  return [a[0] + v[0] * r, a[1] + v[1] * r];
}
/** @param {CanvasRenderingContext2D} g @param {any} inc @param {any} B @param {any} G @param {number} vf @param {number} T */
function tacDrawAskPeople(g, inc, B, G, vf, T) {
  const r = tacPR(G.t);
  for (const p of tacAskList(inc, B)) {
    const a = tacAskSpot(G, B, p, vf);
    if (!a) continue;
    const [x, y] = a,
      q = tacAskBy(B, p),
      at = q && TAC.vis && TAC.vis[q.u],
      left = tacAskLeft(p).length > 0,
      // 屋內的管理員與樓下住戶已經由 tac-draw-bystander.js 畫好
      drawn = p.f >= 0 || p.asm || (p.ty === 'near' && B.by);
    if (!drawn) {
      const ang = at ? Math.atan2(at.y - y, at.x - x) : a[2] + Math.sin(T * 0.5 + p.seed) * 0.3,
        look = p.ty === 'guard' ? { coat: '#27446b', pant: '#1f2937', cut: 'shirt', teen: 0, fem: 0 } : { teen: 0 };
      civAt(g, x, y, ang, r, { seed: p.seed, T, arms: at ? 'hands' : left ? 'point' : '', ...look });
      if (p.ty === 'wit' && B.civ.n > 1)
        civAt(g, x - r * 2.2, y - r * 0.4, ang, r * 0.95, { seed: p.seed + 77, T, teen: 0 });
    }
    // 名牌：還有事情可以問的是亮黃色，問完變灰
    const s = (left ? '💬 ' : '') + tacAskName(inc, B, p),
      sel = TAC.ord === 'ask' && left;
    g.font = '700 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(s).width + 10,
      ty = y + r * 2.5 + 7;
    g.fillStyle = left ? 'rgba(240,220,140,.95)' : 'rgba(20,24,30,.78)';
    scRR(g, x - w / 2, ty - 7, w, 14, 4);
    g.fill();
    g.fillStyle = left ? '#2a230c' : '#b8c4d2';
    g.fillText(s, x, ty + 0.5);
    if (left) {
      const pu = 0.5 + 0.5 * Math.sin(T * 4);
      g.strokeStyle = 'rgba(240,220,140,' + (sel ? 0.95 : 0.35 + 0.4 * pu).toFixed(2) + ')';
      g.lineWidth = sel ? 3 : 1.5;
      g.beginPath();
      g.arc(x, y, r * (1.9 + (sel ? pu * 0.5 : 0)), 0, TAU);
      g.stroke();
    }
    if (p.sayT > 0) tacPsychBubble(g, x, y - r, p.say);
    const hw = Math.max(w, r * 4.4, 28);
    TAC.hits.unshift({ t: 'civ', id: p.id, x: x - hw / 2, y: y - r * 2.2, w: hw, h: r * 4.7 + 14 });
  }
}
