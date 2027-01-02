// 海上船艇的畫面：巡防艇的位置與朝向、兩具水砲的水柱與落點、救生艇停在哪裡、岸邊建築的護岸（船舶火警與岸邊建築火警共用）
'use strict';

/** 船或建築靠海那一面的中心、沿岸長度與進深 @param {any} G @param {any} B */
function tacSeaPose(G, B) {
  const s = tacSea(B).sea,
    hz = s === 'n' || s === 's';
  return { cx: G.bx + G.bw / 2, cy: G.by + G.bh / 2, L: hz ? G.bw : G.bh, W: hz ? G.bh : G.bw, hz, v: TAC_SDV[s] };
}
/** 沿岸位置 u、離船殼（外牆）off 的畫面座標 @param {any} P @param {number} u @param {number} off */
const tacSeaPt = (P, u, off) => {
  const a = (u * P.L) / 2,
    d = P.W / 2 + off;
  return P.hz ? [P.cx + a, P.cy + P.v[1] * d] : [P.cx + P.v[0] * d, P.cy + a];
};
/** 外海側的巡防艇：中心、朝向與長度（到場前從畫面外開進來） @param {any} G @param {any} B */
function tacSeaBoatAt(G, B) {
  const sh = tacSea(B),
    c = sh.cg,
    b = G.band[sh.sea],
    P = tacSeaPose(G, B),
    L = Math.min(170, P.L * 0.5) * (G.mob ? 0.7 : 1),
    age = c.here ? S.t - c.t0 : 0,
    slide = tacHere(c) ? 0 : Math.max(0, 1 - age / 6),
    off =
      Math.max((P.hz ? b[3] : b[2]) * (P.hz ? 0.66 : 0.82), tacShipRaftEdge(G, B) + 34 * (G.mob ? 0.7 : 1)) *
      (1 - 0.42 * (c.nr || 0)),
    [x, y] = tacSeaPt(P, (c.u || 0) * 0.84 - slide * 1.8, off);
  return {
    x,
    y,
    a: P.hz ? 0 : Math.PI / 2,
    L,
    hz: P.hz,
    v: P.v,
    sp: slide > 0 ? 0.35 + slide * 0.65 : c.mv ? 0.35 : 0,
  };
}
/** 救生艇在外海側的位置 @param {any} G @param {any} B */
function tacRibAt(G, B) {
  const r = tacSea(B).rib || { u: SEA_RIB_HOME, nr: 0 },
    fr = tacPR(G.t);
  return tacSeaPt(tacSeaPose(G, B), r.u, fr * 2.4 + (1 - r.nr) * fr * 3.4);
}
/** 停著時的艇艏方向：和船身平行 @param {any} G @param {any} B */
const tacRibHd = (G, B) => (tacSeaPose(G, B).hz ? 0 : Math.PI / 2);

/** 水柱：砲口細、越遠越散，水霧往下飄，落點濺開 @param {any} g @param {number[]} a @param {number[]} b @param {number} T @param {number} wide */
function tacSeaJet(g, a, b, T, wide) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = Math.hypot(dx, dy) || 1,
    nx = -dy / d,
    ny = dx / d,
    cone = (/** @type {number} */ w0, /** @type {number} */ w1, /** @type {string} */ c, /** @type {number} */ e) => {
      const x = a[0] + dx * e,
        y = a[1] + dy * e;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(a[0] + nx * w0, a[1] + ny * w0);
      g.lineTo(x + nx * w1, y + ny * w1);
      g.arc(x, y, w1, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
      g.lineTo(a[0] - nx * w0, a[1] - ny * w0);
      g.closePath();
      g.fill();
    };
  cone(wide * 0.45, wide * 1.9, 'rgba(165,205,235,.16)', 1);
  cone(wide * 0.32, wide * 0.95, 'rgba(200,228,248,.42)', 1);
  cone(wide * 0.2, wide * 0.34, 'rgba(246,251,255,.9)', 0.86);
  // 一股一股往前送的水
  g.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 12; i++) {
    const p = (T * 1.7 + i / 12) % 1,
      j = Math.sin(i * 12.9 + Math.floor(T * 1.7 + i / 12) * 2.1) * wide * (0.15 + p);
    g.beginPath();
    g.arc(a[0] + dx * p + nx * j, a[1] + dy * p + ny * j, 0.7 + p * wide * 0.2, 0, TAU);
    g.fill();
  }
  // 落點：一圈水花與濺開的水珠
  const q = 0.8 + 0.2 * Math.sin(T * 9 + a[0]);
  g.fillStyle = 'rgba(226,240,252,.34)';
  g.beginPath();
  g.arc(b[0], b[1], wide * 2.1 * q, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(244,250,255,.75)';
  for (let i = 0; i < 9; i++) {
    const p = (T * 2.3 + i * 0.37) % 1,
      t = i * 0.7 + 0.3;
    g.globalAlpha = 1 - p;
    g.beginPath();
    g.arc(b[0] + Math.cos(t) * wide * 3 * p, b[1] + Math.sin(t) * wide * 3 * p, 1.5, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}
/** 兩具水砲打哪裡：對火射水打附近最燒的兩間；冷卻沿船殼（外牆）來回掃 @param {any} G @param {any} B @param {number} vf @param {number} T @returns {number[][]} */
function tacSeaAim(G, B, vf, T) {
  const sh = tacSea(B),
    c = sh.cg,
    P = tacSeaPose(G, B),
    top = B.ship ? B.F : Math.min(B.F, B.bf + SEA_REACH),
    f = Math.max(B.bf, Math.min(top - 1, vf));
  if (c.m === 'fire') {
    const hot = B.L.N.filter((/** @type {any} */ n) => n.ty === 'room' && n.edge.includes(sh.sea)).sort(
      (/** @type {any} */ a, /** @type {any} */ b) =>
        tacCel(B, f, b.c).h * tacSeaNear(B, b.c) - tacCel(B, f, a.c).h * tacSeaNear(B, a.c),
    );
    if (hot.length)
      return [0, 1]
        .map((i) => {
          const n = hot[i] && tacCel(B, f, hot[i].c).h > 0.05 ? hot[i] : hot[0],
            p = G.ctr(n.c),
            w = tacWinPt(G, n.c, sh.sea); // 落點在窗邊往內一點，不會打到隔壁間
          return [
            w[0] + (p[0] - w[0]) * 0.55 + Math.sin(T * 0.7 + i * 2) * 7,
            w[1] + (p[1] - w[1]) * 0.55 + Math.cos(T * 0.9 + i) * 6,
          ];
        })
        .sort((a, b) => (P.hz ? b[0] - a[0] : b[1] - a[1])); // 前面那具打前面，兩道水柱不交叉
  }
  if (B.ship && c.tgt !== undefined && tacShipNbs(sh)[c.tgt]) {
    const p = tacShipNbAt(G, B, tacShipNbs(sh)[c.tgt]); // 冷卻指定的鄰船
    return [-0.2, 0.2].map((u) => {
      const d = u * p.L + Math.sin(T * 0.4 + u * 9) * 14;
      return [p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d];
    });
  }
  return [0, 1].map((i) => {
    const u = Math.max(-1, Math.min(1, (c.u || 0) * 0.8 + (i ? -0.22 : 0.22) + Math.sin(T * 0.35 + i * 1.7) * 0.3));
    return tacSeaPt(P, u, 4);
  });
}
/** 巡防艇、水柱與標示 @param {any} g @param {any} G @param {any} B @param {number} vf @param {number} T */
function tacSeaDraw(g, G, B, vf, T) {
  const c = tacSea(B).cg,
    k = G.mob ? 0.6 : 1;
  if (B.shore) tacShoreEdge(g, G, B);
  if (!c.here) return;
  const A = tacSeaBoatAt(G, B),
    cs = Math.cos(A.a),
    sn = Math.sin(A.a),
    bob = Math.sin(T * 1.3) * 1.5,
    gun = CGA_GUN.map((p) => [A.x + p[0] * A.L * cs, A.y + bob + p[0] * A.L * sn]),
    on = c.jet > 0.05 && c.m !== 'hold',
    aim = on ? tacSeaAim(G, B, vf, T) : null;
  g.save();
  g.translate(A.x, A.y + bob);
  g.rotate(A.a);
  g.fillStyle = 'rgba(190,220,240,.12)';
  g.beginPath();
  g.ellipse(0, 0, A.L * 0.58, A.L * 0.22, 0, 0, TAU);
  g.fill();
  if (c.mv < 0 && A.sp < 0.4) boatWake(g, -A.L * 0.42, A.L * 0.5, A.L * 0.3, 0.1, T);
  cgaBoat(g, A.L, {
    T,
    sp: c.mv < 0 && A.sp < 0.4 ? 0 : A.sp || (on ? 0.06 : 0), // 射水時要推進頂住反作用力
    // 沒射水時朝船頭
    aim: aim ? aim.map((p, i) => Math.atan2(p[1] - gun[i][1], p[0] - gun[i][0]) - A.a) : [0, 0],
  });
  g.restore();
  if (aim) {
    const w = (c.m === 'fire' ? 6.5 : 4.4) * k * c.jet;
    aim.forEach((p, i) => {
      const d = Math.hypot(p[0] - gun[i][0], p[1] - gun[i][1]) || 1,
        m = (A.L * 0.05) / d;
      tacSeaJet(g, [gun[i][0] + (p[0] - gun[i][0]) * m, gun[i][1] + (p[1] - gun[i][1]) * m], p, T + i * 0.4, w * (i ? 0.75 : 1)); // prettier-ignore
    });
    if (c.m === 'fire') tacShipPush(g, G, B, T);
  }
  const sh = tacSea(B),
    lb =
      '海巡巡防艇　' +
      (sh.pk && sh.pk.by === 'cg' ? '靠過去接人' : tacSeaTow(sh) ? '拖船中' : tacCgM(B)[c.m].n) +
      (c.by === 'auto' ? '（艇長判斷）' : '');
  g.font = '600 ' + 10.5 * tacCardK() + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(lb).width + 10,
    vr = tacVr(),
    lx = Math.max((vr.xl || vr.x) + w / 2 + 3, Math.min(vr.x + vr.w - w / 2 - 3, A.x)), // 手機窄，不讓字被切掉
    ly = A.y + (A.hz ? A.L * 0.24 * (A.v[1] < 0 ? -1 : 1) : A.L * 0.6);
  g.fillStyle = 'rgba(8,20,30,.82)';
  scRR(g, lx - w / 2, ly - 8, w, 16, 4);
  g.fill();
  g.fillStyle = c.m === 'fire' ? '#ffd0a0' : '#bfe0f6';
  g.fillText(lb, lx, ly);
}
/** 岸邊建築外的護岸：水泥收邊與一排消波塊 @param {any} g @param {any} G @param {any} B */
function tacShoreEdge(g, G, B) {
  for (const s of TAC_SIDES) if (B.sd[s].nm === '海面') tacShoreEdgeOn(g, G, B, s);
}
/** @param {any} g @param {any} G @param {any} B @param {string} s 哪一側 */
function tacShoreEdgeOn(g, G, B, s) {
  const b = G.far[s],
    hz = s === 'n' || s === 's',
    v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (s)],
    x = v[0] < 0 ? b[0] + b[2] : b[0],
    y = v[1] < 0 ? b[1] + b[3] : b[1],
    r = G.mob ? 4 : 7,
    n = Math.ceil((hz ? b[2] : b[3]) / (r * 2.5));
  g.fillStyle = '#8d897c';
  if (hz) g.fillRect(b[0], y - (v[1] < 0 ? 5 : 0), b[2], 5);
  else g.fillRect(x - (v[0] < 0 ? 5 : 0), b[1], 5, b[3]);
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const o = i * r * 2.5 + r,
      q = 5 + r * (0.9 + (i % 3) * 0.35),
      px = hz ? b[0] + o : x + v[0] * q,
      py = hz ? y + v[1] * q : b[1] + o;
    for (const [c, w] of /** @type {Array<[string, number]>} */ ([
      ['#3c4145', r * 0.95],
      ['#7f8584', r * 0.62],
    ])) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const t = i * 1.9 + (k * TAU) / 3;
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(t) * r * 0.8, py + Math.sin(t) * r * 0.8);
      }
      g.stroke();
    }
  }
  g.lineCap = 'butt';
}
