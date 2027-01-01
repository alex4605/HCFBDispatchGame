// 違停的畫面：平面圖上的車與標示、側欄「違停」卡片與按鈕（規則在 js/tac/building/tac-illegal.js）
'use strict';

/** 側欄卡片 @param {any} inc @param {any} B */
function tacIllHTML(inc, B) {
  const L = tacIllOn(B);
  if (!L.length || !B.sq.length) return '';
  const bt = (/** @type {string} */ v, /** @type {string} */ n, /** @type {boolean} */ off, /** @type {string} */ ti) =>
      '<button data-till="' + v + '"' + (off ? ' disabled' : '') + ' title="' + esc(ti) + '">' + n + '</button>',
    pol = inc.pol === POL_ST.here ? '' : inc.pol === POL_ST.going ? '，警方 ' + tacRS(inc.polT) + '後到' : '';
  let h =
    '<div class="rrc"><div class="rrh"><b>違停</b><span>' +
    L.length +
    ' 處</span></div><div class="rrs">' +
    bt(
      'call',
      '廣播找車主',
      !L.some((c) => !c.call),
      '不花人力，約 ' + tacRS(TAC_ILL_T.call) + '知道結果，不一定有人來',
    ) +
    bt('tow', '請警方拖吊', !L.some((c) => !c.tow), '一定拖得走，警察到場後每台約 ' + tacRS(TAC_ILL_T.tow)) +
    (L.some((c) => c.m) ? '<button data-treq="pumpS" title="巷口被堵時只有小型車開得進去">叫小型幫浦車</button>' : '') +
    '</div>';
  for (const c of L) {
    const q = B.sq.find((/** @type {any} */ x) => x.task === 'push' && x.ill === c.id),
      st = q
        ? q.cs + (q.wk > 0 ? '推車中' : '走過去推車')
        : c.tow
          ? inc.pol === POL_ST.here
            ? '警方拖吊中'
            : '等警方拖吊' + pol
          : c.no
            ? '喊不到車主'
            : c.call
              ? '廣播中，等車主'
              : '';
    h +=
      '<div class="rrw"><span class="rrn"><b>' +
      esc(tacIllNm(c)) +
      '</b><small>' +
      esc(tacIllFx(B, c)) +
      '</small>' +
      (st ? '<small class="rrd">' + esc(st) + '</small>' : '') +
      '</span>' +
      (c.k === 'truck'
        ? ''
        : bt('push:' + c.id, '派人推開', !!q, '派屋外的幫浦組或救助組，約 ' + tacRS(tacIllDur(c)))) +
      '</div>';
  }
  return h + '</div>';
}
/** 按鈕 @param {any} inc @param {any} B @param {string} v */
function tacIllClick(inc, B, v) {
  const [k, id] = v.split(':');
  if (k === 'call') tacIllCall(inc, B);
  else if (k === 'tow') tacIllTow(inc, B);
  else if (k === 'push') {
    const c = tacIllOn(B).find((x) => x.id === +id);
    if (c) tacIllPush(inc, B, c);
  }
}

/** 違停在平面圖上的位置；移走後 3 秒內沿路開走 @param {any} G @param {any} B @param {TacIll} c */
function tacIllAt(G, B, c) {
  const r = tacRoadCut(G, B)[c.s],
    [A, Z] = tacBandSeg(G.band)[c.s],
    F = (B.park && B.park.front[c.s]) || 30,
    M = G.vs || 4,
    sn = r.up ? 1 : -1,
    gone = c.st ? Math.min(1, (S.t - c.gt) / 3) : 0,
    a = (c.m ? Z - 3 * M : (A + Z) / 2 + (c.o * (Z - A)) / F) - gone * gone * 24 * M,
    far = r.up ? r.k0 : r.k1,
    l = c.m ? (r.k0 + r.k1) / 2 : far + sn * (c.wid * M * 0.5 - (r.v.walk ? 0.55 : 0.2) * M);
  return {
    x: r.hz ? a : l,
    y: r.hz ? l : a,
    // 車頭朝座標小的那一頭；路邊的車身略歪，堵巷口的斜插在中間
    ang: (r.hz ? 0 : Math.PI / 2) + Math.PI + (c.m ? 0.35 : (c.h - 0.5) * 0.12),
    gone,
  };
}
/** 還停著的違停在平面圖上佔的位置，給其他要避開它們的擺放用 @param {any} G @param {any} B */
function tacIllegal(G, B) {
  if (tacRsOn(B)) return [];
  const M = G.vs || 4;
  return (B.ill || [])
    .filter((/** @type {TacIll} */ c) => !c.st && B.sd[c.s].road)
    .map((/** @type {TacIll} */ c) => {
      const p = tacIllAt(G, B, c);
      return { k: c.k, x: p.x, y: p.y, len: c.len * M, wid: c.wid * M, ang: p.ang };
    });
}
/** @param {any} g @param {any} G @param {any} inc @param {any} B */
function tacIllDraw(g, G, inc, B) {
  const M = G.vs || 4;
  if (tacRsOn(B)) return;
  for (const c of B.ill || []) {
    if ((c.st && S.t - c.gt > 3) || !B.sd[c.s].road) continue;
    const p = tacIllAt(G, B, c),
      len = c.len * M,
      wid = c.wid * M;
    g.save();
    g.globalAlpha = 1 - p.gone;
    g.translate(p.x, p.y);
    g.rotate(p.ang);
    if (c.k === 'scoot')
      for (let i = 0; i < 3; i++)
        motoAt(g, (i - 1) * 0.85 * M, 0, Math.PI / 2 + (i - 1) * 0.07, 1.9 * M, { id: Math.floor(c.h * 9973) + i, col: TAC_RD_CIVCOL[Math.floor(c.h * 31 + i * 2) % TAC_RD_CIVCOL.length] }); // prettier-ignore
    else
      tacRdCivCar(g, c.k, len, wid, c.k === 'truck' ? '#3a5f8f' : TAC_RD_CIVCOL[Math.floor(c.h * TAC_RD_CIVCOL.length)], { park: true, T: 0, h: c.h }); // prettier-ignore
    g.restore();
    if (c.st || c.dec || !B.sq.length) continue;
    // 標示：推車或拖吊時接上進度
    const q = B.sq.find((/** @type {any} */ x) => x.task === 'push' && x.ill === c.id && x.wk > 0),
      pr = q ? q.wk / tacIllDur(c) : c.tt / TAC_ILL_T.tow;
    g.font = '600 10px ' + FONT;
    const s = pr > 0 ? (q ? '推車 ' : '拖吊 ') + Math.round(Math.min(1, pr) * 100) + '%' : '違停',
      w = g.measureText(s).width + 8;
    g.fillStyle = 'rgba(12,12,11,.82)';
    g.fillRect(p.x - w / 2, p.y - 7, w, 14);
    g.fillStyle = '#f0b43c';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s, p.x, p.y);
    TAC.hits.unshift({ t: 'ill', id: c.id, x: p.x - 14, y: p.y - 14, w: 28, h: 28 });
  }
}
