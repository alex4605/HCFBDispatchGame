// 戰術現場繪圖：雲梯車伸出的梯身、工作籃與梯上射水
'use strict';

/** 雲梯：目標樓層實線，其他樓層半透明；轉台→起梯旋轉→三節梯伸出（雲梯消防車另有工作籃） */
function tacDrawAerial(g, inc, B, G, TP, q, vf, T) {
  if (q.ty !== 'ladder' || !q.lside || q.task === 'idle' || !TP[q.u] || q.tmv || !(q.ext >= 0.15)) return;
  const here = q.lf === vf;
  const edge = (/** @type {number[]} */ p) => [G.bx + p[0] * G.t, G.by + p[1] * G.t];
  const tp = TP[q.u],
    tv = (TAC.tv || {})[q.u],
    hd = tv ? (tv.vert ? -Math.PI / 2 : Math.PI) : 0,
    vl = tv ? tv.len : 40,
    uu = findUnit(q.u),
    plat = !!(uu && TAC_VSTYLE[uu.code] === 'platform'),
    w =
      q.task === 'roofres'
        ? edge(tacRoofEdge(B, q.lside))
        : q.task === 'roof'
          ? tacDoor(G, q.lside)
          : tacWinPt(G, q.lc, q.lside);
  const [bx, by] = tacLadBase(q, tp),
    aT = Math.atan2(w[1] - by, w[0] - bx),
    full = Math.hypot(w[0] - bx, w[1] - by),
    stow = vl * 0.62;
  const e = q.ext,
    kr = e < 0.35 ? (e - 0.15) / 0.2 : 1,
    ke = e < 0.35 ? 0 : (e - 0.35) / 0.65,
    ez = (k) => k * k * (3 - 2 * k);
  let da = aT - hd;
  while (da > Math.PI) da -= TAU;
  while (da < -Math.PI) da += TAU;
  const a = hd + da * ez(Math.max(0, Math.min(1, kr))),
    len = stow + (full - stow) * ez(Math.max(0, Math.min(1, ke))),
    ex = bx + Math.cos(a) * len,
    ey = by + Math.sin(a) * len;
  g.save();
  if (!here) g.globalAlpha *= 0.3;
  // 三節伸縮梯：基節最寬、飛節最窄，節與節重疊
  const S0 = Math.min(len, stow) * 0.9,
    e2 = len - S0,
    secs = [
      [0, S0, 6.5],
      [S0 * 0.15 + e2 / 2, S0 + e2 / 2, 5.2],
      [S0 * 0.3 + e2, S0 + e2, 4],
    ];
  const ca = Math.cos(a),
    sa = Math.sin(a),
    nxu = -sa,
    nyu = ca,
    rail = q.task === 'aeriallad' ? ['#ca8a04', '#eab308', '#facc15'] : ['#a8a29e', '#cbd5e1', '#e5e7eb'];
  secs.forEach(([s0, s1, hw2], i) => {
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.beginPath();
    g.moveTo(bx + ca * s0 + nxu * hw2 + 2, by + sa * s0 + nyu * hw2 + 2);
    g.lineTo(bx + ca * s1 + nxu * hw2 + 2, by + sa * s1 + nyu * hw2 + 2);
    g.lineTo(bx + ca * s1 - nxu * hw2 + 2, by + sa * s1 - nyu * hw2 + 2);
    g.lineTo(bx + ca * s0 - nxu * hw2 + 2, by + sa * s0 - nyu * hw2 + 2);
    g.fill();
    g.strokeStyle = rail[i];
    g.lineWidth = i === 0 ? 2.2 : 1.8;
    g.beginPath();
    g.moveTo(bx + ca * s0 + nxu * hw2, by + sa * s0 + nyu * hw2);
    g.lineTo(bx + ca * s1 + nxu * hw2, by + sa * s1 + nyu * hw2);
    g.moveTo(bx + ca * s0 - nxu * hw2, by + sa * s0 - nyu * hw2);
    g.lineTo(bx + ca * s1 - nxu * hw2, by + sa * s1 - nyu * hw2);
    g.stroke();
    g.lineWidth = 1;
    g.beginPath();
    for (let k = s0 + 4; k < s1; k += 6) {
      g.moveTo(bx + ca * k + nxu * hw2, by + sa * k + nyu * hw2);
      g.lineTo(bx + ca * k - nxu * hw2, by + sa * k - nyu * hw2);
    }
    g.stroke();
  });
  // 轉台與起伏油壓缸
  g.fillStyle = '#374151';
  g.beginPath();
  g.arc(bx, by, 7, 0, TAU);
  g.fill();
  g.strokeStyle = '#9ca3af';
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = '#6b7280';
  g.fillRect(bx + ca * 4 - 1.5, by + sa * 4 - 1.5, ca * 10 + 3, sa * 10 + 3);
  // 伸梯中：節與節交接處的警示燈閃爍
  if (ke > 0 && ke < 1 && Math.sin(T * 10) > 0) {
    g.fillStyle = '#f59e0b';
    g.beginPath();
    g.arc(bx + ca * (S0 + e2 / 2), by + sa * (S0 + e2 / 2), 2.2, 0, TAU);
    g.fill();
  }
  if (plat) {
    // 工作籃（欄杆＋踏板），籃內兩名隊員
    g.save();
    g.translate(ex, ey);
    g.rotate(a);
    g.fillStyle = '#e5e7eb';
    g.fillRect(-2, -9, 13, 18);
    g.strokeStyle = '#475569';
    g.lineWidth = 1.4;
    g.strokeRect(-2, -9, 13, 18);
    g.restore();
  }
  g.restore();
  if (here && q.ext >= 1) {
    const fr2 = tacPR(G.t);
    tacMan(g, ex + ca * (plat ? 4 : 0), ey + sa * (plat ? 4 : 0), fr2, '#f3c43b', a, {
      id: tacPId(q, 0),
      scba: 1,
      rookie: !!q.rookie,
      ...tacKitOf(q),
    });
    if (plat)
      tacMan(g, ex + ca * 4 + nxu * 5, ey + sa * 4 + nyu * 5, fr2, '#f3c43b', a, {
        id: tacPId(q, 1),
        scba: 1,
        act: 'radio',
        t: T,
        ...tacKitOf(q),
      });
    if (q.task === 'master' && wagOpen(q) > 0) {
      const c = G.ctr(q.lc),
        fk = tacFoamK(B, q, tacCel(B, q.lf, q.lc));
      if (fk) tacFoamJet(g, fk, ex, ey, c[0], c[1], 5, 0, T, tacUidN(q.u), tacFoamGen(q));
      else tacWaterJet(g, ex, ey, c[0], c[1], 5, 0, T, tacUidN(q.u));
    }
  }
  if (!here) return;
  const lpr = tacTaskProg(inc, B, q);
  if (lpr) tacDrawTaskBar(g, ex, ey + 10, lpr, T);
}
