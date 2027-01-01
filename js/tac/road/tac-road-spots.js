// 道路現場的傷患集結處與站點：放在作業區下游的路肩或封閉車道，不壓到車輛與事故車；只影響畫面
'use strict';

/** 各種站點佔的長度（公尺） */
const TAC_RS_LEN = { ccp: 8.5, stn: 7 };
/** 上一次選的位置：還空著就不動，車子壓上來才換地方 @type {WeakMap<any, Record<string, {x: number, ln: number}>>} */
const TAC_RS_SPOT = new WeakMap();

/**
 * 各站點的位置：x 公尺（中央）、ln 車道（-1 路肩、-2 路外）
 * @param {any} B @returns {Record<string, {x: number, ln: number}>}
 */
function tacRsSpots(B) {
  const rd = B.traf.rd,
    old = TAC_RS_SPOT.get(B) || {},
    /** @type {Record<string, {x: number, ln: number}>} */
    now = {},
    /** @type {number[][]} */
    // 沒有路肩的道路，移走的事故車停在路外的停車彎
    occ = tacRdObst(B).map((o) => [o.ln < 0 && !rd.shd ? -2 : o.ln, o.x - o.h, o.x + o.h]),
    bay = tacRrShdSpan(rd)
      .slice()
      .sort((/** @type {number} */ a, /** @type {number} */ b) => a - b);
  for (const k in rd.pos) {
    const u = findUnit(+k),
      h = u ? tacRdLen(u) / 2 : 5,
      a = tacRdAt(rd, k);
    for (const p of [rd.pos[k], a]) if (p) occ.push([p.ln, p.x - h, p.x + h]);
  }
  // 路肩優先；沒有路肩的道路放路外，再來才是封閉車道
  const rows = (rd.shd ? (rd.shT || !tacRdClosed(rd, -1) ? [] : [-1]) : [-2]).concat(
    rd.cl.filter((/** @type {number} */ l) => l >= 0 && l < rd.ln),
  );
  if (!rows.length) rows.push(-2);
  const free = (/** @type {number} */ x, /** @type {number} */ l, /** @type {number} */ h) =>
      rows.includes(l) &&
      // 路外只用停車彎平直的那一段，不壓到斜邊和店面
      (l > -2 || (x - h >= bay[0] && x + h <= bay[1])) &&
      !occ.some((o) => o[0] === l && x - h < o[2] + 0.5 && x + h > o[1] - 0.5),
    take = (/** @type {string} */ k, /** @type {number} */ len, /** @type {number} */ x0) => {
      const h = len / 2,
        o = old[k];
      let p = o && free(o.x, o.ln, h) ? o : null;
      for (let d = 0; d < 160 && !p; d++) {
        const l = rows.find((r) => free(x0 - h - d, r, h));
        if (l !== undefined) p = { x: x0 - h - d, ln: l };
      }
      if (!p) p = { x: x0 - h, ln: rows[0] };
      occ.push([p.ln, p.x - h, p.x + h]);
      now[k] = p;
    };
  take('ccp', TAC_RS_LEN.ccp, -rd.Z - 1);
  for (const d of TAC_STN) if (B.st[d.k] && d.k !== 'decon' && d.k !== 'mdecon') take(d.k, TAC_RS_LEN.stn, -rd.Z - 1);
  TAC_RS_SPOT.set(B, now);
  return now;
}
/** 站點內的一點（ox、oy 為寬高的幾分之幾，中央為 0） @param {any} G @param {{x: number, ln: number}} p @param {number} ox @param {number} oy */
function tacRsPt(G, p, ox, oy) {
  const R = G.rs;
  return [R.sx(p.x) + ox * TAC_RS_LEN.ccp * R.v.s, (p.ln < -1 ? R.ly(0) - R.lw : R.ly(p.ln)) + oy * R.lw * 0.5];
}
/** 傷患集結處、站點帳篷與名稱 @param {any} g @param {any} inc @param {any} B @param {any} G @param {number} T */
function tacRsSpotDraw(g, inc, B, G, T) {
  const P = tacRsSpots(B),
    s = G.rs.v.s,
    near = s >= TAC_RS_NEAR,
    [w0, h0] = tacIsHistoric(inc, B) ? [104, 80] : [76, 50], // 正式設站的帳篷比較大
    k = Math.max(0.35, Math.min(1.5, Math.min((TAC_RS_LEN.stn * s) / w0, G.rs.lw / h0))),
    /** @type {number[][]} */
    put = [];
  const tag = (/** @type {string} */ tx, /** @type {number} */ x, /** @type {number} */ y) => {
    g.font = '600 9.5px ' + FONT;
    const w = g.measureText(tx).width + 8;
    while (put.some((o) => Math.abs(o[0] - x) < (o[2] + w) / 2 && Math.abs(o[1] - y) < 13)) y += 13;
    put.push([x, y, w]);
    g.fillStyle = 'rgba(18,18,16,.84)';
    scRR(g, x - w / 2, y - 6.5, w, 13, 3);
    g.fill();
    g.fillStyle = '#eceae3';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(tx, x, y);
  };
  if (
    B.pts.length ||
    B.cells.some((/** @type {any} */ x) => x.vic > 0) ||
    onScene(inc).some((u) => (u.load || 0) > 0)
  ) {
    const [x, y] = tacRsPt(G, P.ccp, 0, 0),
      w = TAC_RS_LEN.ccp * s,
      h = G.rs.lw * 0.84;
    g.fillStyle = 'rgba(93,202,165,.16)';
    g.strokeStyle = 'rgba(93,202,165,.75)';
    g.lineWidth = 1.2;
    g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeRect(x - w / 2, y - h / 2, w, h);
    const r = Math.max(1.6, Math.min(4, s * 0.3)),
      n = Math.max(1, Math.floor((w - r * 2) / (r * 2.6)));
    B.pts.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
      const yy = y - h / 2 + r * 2 + Math.floor(i / n) * r * 2.6;
      if (yy > y + h / 2 - r) return;
      g.fillStyle = p.sev === 'red' ? '#e2564f' : p.sev === 'yellow' ? '#e9a13b' : '#5dcaa5';
      g.beginPath();
      g.arc(x - w / 2 + r * 2 + (i % n) * r * 2.6, yy, r, 0, TAU);
      g.fill();
    });
    if (near || B.pts.length) tag('傷患集結 ' + B.pts.length, x, y + h / 2 + 8);
  }
  for (const d of TAC_STN) {
    const p = P[d.k];
    if (!p) continue;
    const [x, y] = tacRsPt(G, p, 0, 0);
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    tacStnDraw(g, d.k, 0, 0, T, B, inc);
    g.restore();
    if (near) tag(tacStnLabel(d.k, inc, B), x, y + Math.min(G.rs.lw / 2, h0 * 0.44 * k));
  }
}
