// 道路上以人為中心的案件（精神危機、酒醉、鬥毆、員警受傷）：rd.ps＝1。版面沿用街道（tac-road-street.js），
// 車道那一排從本向一路畫到對向，人可以走到路中央；警車停對向車道（巷弄停路邊），我方車輛停本向車道。只影響畫面。
'use strict';

/** 警車與公務車從離現場最近的車位開始停：下游、上游輪流 @param {any} B @param {number} n @returns {{x: number, ln: number}[]} */
function tacRsPolSlots(B, n) {
  const rd = B.traf.rd,
    ln = rd.opp ? rd.ln : -1,
    /** @type {{x: number, ln: number}[]} */
    out = [],
    bad = (/** @type {number} */ x) => {
      for (const k in rd.pos) {
        const u = findUnit(+k),
          p = rd.pos[k];
        if (p.ln === ln && Math.abs(p.x - x) < 3.6 + (u ? tacRdLen(u) / 2 : 5)) return true;
      }
      return false;
    };
  for (let i = 0; out.length < n && i < n + 24; i++) {
    const x = (i % 2 ? 1 : -1) * (rd.Z + 6 + Math.floor(i / 2) * 7.6);
    if (!bad(x)) out.push({ x, ln });
  }
  return out;
}
/** 車位換成畫面位置與車身方向：車頭朝現場 @param {any} G tacRsGeo @param {{x: number, ln: number}} p @param {number} L 車長 m @param {number} W 車寬 m */
function tacRsPolAt(G, p, L, W) {
  const R = G.rs,
    len = Math.max(13, L * R.v.s),
    cx = R.sx(p.x);
  return {
    cx,
    cy: R.ly(p.ln),
    rot: cx > G.bx + G.bw / 2 ? Math.PI : 0,
    len,
    wid: Math.min(R.lw * 0.66, (len * W) / L),
  };
}

/** 精神危機現場的警車、警用機車與衛生局公務車（格式同 tacPsychStreetLayout） @param {any} G @param {any} B @param {any} P */
function tacRsPsychCars(G, B, P) {
  const slots = tacRsPolSlots(B, P.vehs.length);
  return P.vehs.slice(0, slots.length).map((/** @type {any} */ v, /** @type {number} */ i) => {
    const d = v.kind === 'patrol' ? [4.9, 1.95] : v.kind === 'moto' ? [2.55, 1.18] : [4.5, 1.85],
      o = tacRsPolAt(G, slots[i], d[0], d[1]);
    return { v, ...o, s: 's', hw: o.len / 2, hh: o.wid / 2, fx: o.cx + (o.rot ? 1 : -1) * 60 * G.rs.v.s };
  });
}
/** 武裝威脅現場的警用車輛（格式同 tacRtfPerimPlan）；停不下的都在畫面外 @param {any} G @param {any} B @param {any[]} ord 依裝甲排好的車 */
function tacRsRtfCars(G, B, ord) {
  const slots = tacRsPolSlots(B, Math.min(14, ord.length)),
    R = G.rs;
  return {
    on: ord.slice(0, slots.length).map((p, i) => {
      const VD = TAC_POL_VD[p.tier] || TAC_POL_VD.patrol,
        o = tacRsPolAt(G, slots[i], VD[0], VD[1]),
        ar = tacHere(p) ? 1 : Math.min(1, Math.max(0, (S.t - (p.arrT || -99)) / 1.5)),
        e = Math.pow(1 - ar, 3) * 60 * R.v.s * (o.rot ? 1 : -1);
      // 鏡頭會移動：位置直接由車位換算，不留在畫面座標裡慢慢滑
      p.pkx = o.cx + e;
      p.pky = o.cy;
      p.pkS = 'rs';
      return { p, s: 'rs', x: p.pkx, y: o.cy, len: o.len, wid: o.wid, rot: o.rot };
    }),
    off: ord.slice(slots.length),
  };
}
/** 封鎖線：作業區兩頭橫過路面拉兩道，警車停在線外 @param {any} g @param {any} G @param {number} T */
function tacRsTape(g, G, T) {
  const R = G.rs,
    y0 = R.top,
    y1 = R.bot,
    sway = Math.sin(T * 1.8) * 1.5;
  for (const e of [-1, 1]) {
    const x = R.sx(e * (G.rd.Z + 2.2)),
      p = [0, 1, 2, 3].map((i) => y0 + ((y1 - y0) * i) / 3);
    for (const [col, dash] of /** @type {[string, number[]][]} */ ([
      ['#facc15', []],
      ['#111827', [5, 7]],
    ])) {
      g.strokeStyle = col;
      g.lineWidth = 3.2;
      g.setLineDash(dash);
      g.beginPath();
      g.moveTo(x, p[0]);
      for (let i = 1; i < 4; i++) g.quadraticCurveTo(x + (i % 2 ? 3 : -3) + sway, (p[i - 1] + p[i]) / 2, x, p[i]);
      g.stroke();
    }
    g.setLineDash([]);
    for (const y of p) {
      g.fillStyle = '#e5e7eb';
      g.beginPath();
      g.arc(x, y, 2.6, 0, TAU);
      g.fill();
      g.fillStyle = '#111827';
      g.beginPath();
      g.arc(x, y, 1.2, 0, TAU);
      g.fill();
    }
    if (R.v.s < TAC_RS_NEAR) continue;
    g.save();
    g.translate(x, (p[1] + p[2]) / 2);
    g.rotate(-Math.PI / 2);
    g.font = '700 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const tl = '警戒線　禁止進入',
      w = g.measureText(tl).width + 8;
    g.fillStyle = '#facc15';
    g.fillRect(-w / 2, -5.5, w, 11);
    g.fillStyle = '#111827';
    g.fillText(tl, 0, 0);
    g.restore();
  }
}

/** 街道上的精神危機與鬥毆：只有路的兩頭進得來，兩側是店面、廠區或民宅（和街道火燒車一樣） @param {any} B */
function tacRsPsSides(B) {
  const V = B.L.var || '';
  if (!/^(psych|rtf)$/.test(B.sc.k) || !/^(street|ind|alley)$/.test(V)) return;
  const was = B.sd;
  B.sd = {};
  for (const s of TAC_SIDES)
    B.sd[s] =
      s === 'e' || s === 'w'
        ? { road: 2, big: true, nm: was[s] && was[s].road ? was[s].nm : '道路' }
        : { road: 0, big: false, nm: V === 'ind' ? '廠區' : V === 'alley' ? '民宅' : '騎樓店面' };
  B.exp = {};
  B.sp = null;
  B.ents = ['e', 'w'].filter((s) => B.L.ent[s] !== undefined).map((s) => ({ side: s, c: B.L.ent[s], lock: 0 }));
  if (!B.sd[B.arr].road) B.arr = B.ents[0].side;
  if (V === 'alley') {
    const o = B.arr === 'e' ? 'w' : 'e';
    B.sd[o] = { road: 1, big: false, nm: '巷弄' };
    B.sd[B.arr] = { road: 2, big: true, nm: '巷口道路' };
  }
  if (B.hyd && !B.sd[B.hyd.side].road) B.hyd.side = B.arr;
}
