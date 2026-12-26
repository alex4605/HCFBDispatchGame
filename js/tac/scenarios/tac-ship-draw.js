// 船舶火警的畫面：碼頭岸緣、船殼（船頭收尖、船艉收圓）、纜繩與舷梯、外海側的巡防艇與水柱、沉沒後的水面
'use strict';

/** 船身方位：船頭朝哪、長寬與中心 @param {any} G @param {any} B */
function tacShipPose(G, B) {
  const hz = B.ship.quay === 'n' || B.ship.quay === 's',
    f = B.L.N.find((n) => n.fore),
    fwd = hz ? f.gx > 0.05 : f.gy > 0.05,
    a = hz ? (fwd ? 0 : Math.PI) : fwd ? Math.PI / 2 : -Math.PI / 2;
  return { cx: G.bx + G.bw / 2, cy: G.by + G.bh / 2, a, L: hz ? G.bw : G.bh, W: hz ? G.bh : G.bw };
}
/** 碼頭是整條延伸的陸地，艏艉兩側的海面只到岸緣為止 @param {any} B @param {any} band @param {any} far */
function tacShipFar(B, band, far, xa, xb, ya, yb) {
  const q = B.ship.quay,
    b = band[q];
  if (q === 'e' || q === 'w') {
    far[q] = [b[0], ya, b[2], yb - ya];
    for (const s of ['n', 's'])
      far[s] =
        q === 'e' ? [xa, band[s][1], b[0] - xa, band[s][3]] : [b[0] + b[2], band[s][1], xb - b[0] - b[2], band[s][3]];
  } else {
    far[q] = [xa, b[1], xb - xa, b[3]];
    for (const s of ['w', 'e'])
      far[s] =
        q === 's' ? [band[s][0], ya, band[s][2], b[1] - ya] : [band[s][0], b[1] + b[3], band[s][2], yb - b[1] - b[3]];
  }
}
/** 船的三面都是同一片海：岸緣以外整片畫，不分四側 @param {any} g @param {any} G @param {any} B @param {number} T */
function tacShipSea(g, G, B, T) {
  const q = B.ship.quay,
    b = G.far[q],
    v = TAC.vr,
    x0 = q === 'w' ? b[0] + b[2] : v.x,
    x1 = q === 'e' ? b[0] : v.x + v.w,
    y0 = q === 'n' ? b[1] + b[3] : v.y,
    y1 = q === 's' ? b[1] : v.y + v.h;
  if (x1 <= x0 || y1 <= y0) return;
  g.save();
  g.beginPath();
  g.rect(x0, y0, x1 - x0, y1 - y0);
  g.clip();
  g.fillStyle = '#0e2436';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.strokeStyle = 'rgba(125,179,232,.16)';
  g.lineWidth = 1.2;
  const st = 34;
  for (let r = Math.floor(y0 / st); r * st < y1 + st; r++) {
    // 一段一段的浪，隔排錯開
    const off = ((r * 53) % 97) + Math.sin(T * 0.5 + r) * 6;
    for (let x = Math.floor((x0 - off) / 120) * 120 + off; x < x1; x += 120) {
      const w = 38 + ((r * 31 + Math.round(x - off)) % 34);
      g.beginPath();
      for (let u = 0; u <= w; u += 6) g.lineTo(x + u, r * st + Math.sin((u + T * 9) / 9 + r) * 2.2);
      g.stroke();
    }
  }
  g.restore();
}
/** 船殼外形路徑（船頭朝 +x）：b 船頭長、s 船艉長、o 往外擴 */
function tacShipPath(g, L, W, b, s, o) {
  const x0 = -L / 2,
    x1 = L / 2,
    h = W / 2 + o;
  g.beginPath();
  g.moveTo(x0, -h);
  g.lineTo(x1, -h);
  g.quadraticCurveTo(x1 + b * 0.62, -h * 0.86, x1 + b + o, 0);
  g.quadraticCurveTo(x1 + b * 0.62, h * 0.86, x1, h);
  g.lineTo(x0, h);
  g.quadraticCurveTo(x0 - s - o, h * 0.92, x0 - s - o, h * 0.45);
  g.lineTo(x0 - s - o, -h * 0.45);
  g.quadraticCurveTo(x0 - s - o, -h * 0.92, x0, -h);
  g.closePath();
}
/** @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} T */
function tacShipHull(g, G, B, T) {
  const sh = B.ship,
    P = tacShipPose(G, B),
    { L, W } = P,
    fish = sh.ves === 'fish',
    k = G.mob ? 0.6 : 1,
    b = 54 * k,
    s = 20 * k;
  // 船與岸之間的水面
  g.fillStyle = '#0c2031';
  g.fillRect(G.bx - 12, G.by - 12, G.bw + 24, G.bh + 24);
  // 岸緣：水泥收邊、碰墊、繫船柱
  const hz = sh.quay === 'n' || sh.quay === 's',
    q = G.band[sh.quay],
    v = TAC_SDV[sh.quay],
    ex = v[0] < 0 ? q[0] + q[2] : q[0],
    ey = v[1] < 0 ? q[1] + q[3] : q[1];
  g.fillStyle = '#8d897c';
  if (hz) g.fillRect(q[0], ey - (v[1] < 0 ? 5 : 0), q[2], 5);
  else g.fillRect(ex - (v[0] < 0 ? 5 : 0), q[1], 5, q[3]);
  const at = (u, d) => (hz ? [P.cx + u, ey + d * v[1]] : [ex + d * v[0], P.cy + u]);
  for (let i = -4; i <= 4; i++) {
    const [x, y] = at((i * L) / 8, -3);
    g.fillStyle = '#1b1b1a';
    g.beginPath();
    g.arc(x, y, 4 * k, 0, TAU);
    g.fill();
    g.strokeStyle = '#3d3c38';
    g.lineWidth = 1;
    g.stroke();
  }
  g.save();
  g.translate(P.cx, P.cy);
  g.rotate(P.a);
  // 水線的白沫與船殼
  tacShipPath(g, L, W, b, s, 11);
  g.fillStyle = 'rgba(190,220,240,' + (0.1 + 0.04 * Math.sin(T * 1.6)).toFixed(3) + ')';
  g.fill();
  tacShipPath(g, L, W, b, s, 7);
  g.fillStyle = fish ? '#2c6f86' : '#7a2f28';
  g.fill();
  tacShipPath(g, L, W, b, s, 4);
  g.fillStyle = fish ? '#e4e1d6' : '#23272c';
  g.fill();
  tacShipPath(g, L, W, b, s, 1);
  g.fillStyle = fish ? '#6d6250' : '#4d5450';
  g.fill();
  // 甲板條紋
  g.save();
  tacShipPath(g, L, W, b, s, 1);
  g.clip();
  g.strokeStyle = 'rgba(0,0,0,.18)';
  g.lineWidth = 1;
  g.beginPath();
  for (let y = -W / 2; y < W / 2; y += 7) {
    g.moveTo(-L / 2 - s, y);
    g.lineTo(L / 2 + b, y);
  }
  g.stroke();
  g.restore();
  const x1 = L / 2;
  // 船頭：錨機、繫纜樁、錨鍊
  g.fillStyle = '#2a2e31';
  g.fillRect(x1 + b * 0.16, -W * 0.12, b * 0.2, W * 0.24);
  g.fillStyle = fish ? '#c9702c' : '#9aa0a2';
  g.fillRect(x1 + b * 0.2, -W * 0.07, b * 0.12, W * 0.14);
  g.strokeStyle = '#1a1d1f';
  g.lineWidth = 2 * k;
  g.beginPath();
  g.moveTo(x1 + b * 0.36, 0);
  g.lineTo(x1 + b * 0.74, 0);
  g.stroke();
  for (const d of [-1, 1]) {
    g.fillStyle = '#17191b';
    g.beginPath();
    g.arc(x1 + b * 0.42, d * W * 0.26, 3 * k, 0, TAU);
    g.arc(-L / 2 - s * 0.5, d * W * 0.34, 3 * k, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(236,234,227,.6)';
  g.font = '600 ' + 10 * k + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.save();
  g.translate(x1 + b * 0.56, W * 0.12 * (Math.abs(P.a) > 2 ? -1 : 1));
  g.rotate(-P.a);
  g.fillText('船頭', 0, 0);
  g.restore();
  g.restore();
  // 纜繩：艏艉各兩條拉到繫船柱
  const cs = Math.cos(P.a),
    sn = Math.sin(P.a),
    loc = (x, y) => [P.cx + x * cs - y * sn, P.cy + x * sn + y * cs];
  // 船身座標裡，哪一側朝碼頭
  const qy = (v[0] * -sn + v[1] * cs) * (W / 2);
  g.strokeStyle = '#cbbf9a';
  g.lineWidth = 1.6 * k;
  for (const [x, u] of [
    [x1 + b * 0.42, 1.16],
    [x1 + b * 0.1, 0.7],
    [-L / 2 - s * 0.4, -1.12],
    [-L / 2 + 6, -0.72],
  ]) {
    const p = loc(x, qy * 0.62),
      along = (hz ? cs : sn) >= 0 ? 1 : -1,
      e = at((u * along * L) / 2, 14 * k);
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.quadraticCurveTo((p[0] + e[0]) / 2, (p[1] + e[1]) / 2 + 4, e[0], e[1]);
    g.stroke();
    g.fillStyle = '#14161a';
    g.beginPath();
    g.arc(e[0], e[1], 4.5 * k, 0, TAU);
    g.fill();
    g.fillStyle = '#d8a83a';
    g.beginPath();
    g.arc(e[0], e[1], 2 * k, 0, TAU);
    g.fill();
  }
  // 舷梯
  const d = tacDoor(G, sh.quay),
    w = Math.max(14, G.t * 0.26);
  g.fillStyle = '#a7a9a6';
  const gl = 30 * k;
  if (hz) g.fillRect(d[0] - w / 2, v[1] < 0 ? d[1] - gl : d[1], w, gl);
  else g.fillRect(v[0] < 0 ? d[0] - gl : d[0], d[1] - w / 2, gl, w);
  g.strokeStyle = 'rgba(20,22,24,.7)';
  g.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const o = (gl * i) / 6;
    g.beginPath();
    if (hz) {
      g.moveTo(d[0] - w / 2, d[1] + v[1] * o);
      g.lineTo(d[0] + w / 2, d[1] + v[1] * o);
    } else {
      g.moveTo(d[0] + v[0] * o, d[1] - w / 2);
      g.lineTo(d[0] + v[0] * o, d[1] + w / 2);
    }
    g.stroke();
  }
}

/** 外海側的巡防艇：中心、朝向與長度（到場前從畫面外開進來） @param {any} G @param {any} B */
function tacShipBoatAt(G, B) {
  const sh = B.ship,
    b = G.band[sh.sea],
    v = TAC_SDV[sh.sea],
    hz = sh.sea === 'n' || sh.sea === 's',
    P = tacShipPose(G, B),
    L = Math.min(170, P.L * 0.5) * (G.mob ? 0.7 : 1),
    age = sh.cg.here ? S.t - sh.cg.t0 : 0,
    slide = Math.max(0, 1 - age / 6) * P.L * 0.9,
    off = (hz ? b[3] : b[2]) * (sh.nb ? 0.68 : 0.52),
    x = hz ? P.cx - P.L * 0.08 - slide : v[0] < 0 ? b[0] + b[2] - off : b[0] + off,
    y = hz ? (v[1] < 0 ? b[1] + b[3] - off : b[1] + off) : P.cy - P.L * 0.08 - slide;
  return { x, y, a: hz ? 0 : Math.PI / 2, L, hz, v };
}
/** 水柱：從艇上水砲到船上一點，中段最亮、落點散開 */
function tacShipJet(g, a, b, T, wide) {
  const mx = (a[0] + b[0]) / 2,
    my = (a[1] + b[1]) / 2;
  for (const [w, c] of /** @type {Array<[number, string]>} */ ([
    [wide * 2.4, 'rgba(160,205,240,.18)'],
    [wide, 'rgba(200,228,250,.5)'],
    [wide * 0.4, 'rgba(244,250,255,.85)'],
  ])) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  g.fillStyle = 'rgba(240,248,255,.8)';
  for (let i = 0; i < 9; i++) {
    const p = (T * 1.6 + i / 9) % 1,
      j = Math.sin(i * 12.9) * wide * 1.2;
    g.beginPath();
    g.arc(a[0] + (b[0] - a[0]) * p + j * p, a[1] + (b[1] - a[1]) * p - j * p, 1.2 + p * 1.4, 0, TAU);
    g.fill();
  }
  const pl = 0.7 + 0.3 * Math.sin(T * 9 + mx + my);
  g.fillStyle = 'rgba(225,240,252,.35)';
  g.beginPath();
  g.arc(b[0], b[1], wide * 3 * pl, 0, TAU);
  g.fill();
}
/** 疊在樓層圖上：巡防艇、水柱、碼頭上的煙、傾斜與沉沒 @param {any} g @param {any} G @param {any} B @param {number} vf @param {number} T */
function tacShipOver(g, G, B, vf, T) {
  const sh = B.ship,
    c = sh.cg,
    P = tacShipPose(G, B),
    k = G.mob ? 0.6 : 1;
  // 傾斜：往碼頭側斜，低的那一側泛水
  if (sh.wt > 0.15 && !sh.sunk) {
    const v = TAC_SDV[sh.quay],
      d = v[0] ? P.W : 0,
      e = v[1] ? P.W : 0,
      gr = g.createLinearGradient(
        P.cx + (v[0] * d) / 2,
        P.cy + (v[1] * e) / 2,
        P.cx - (v[0] * d) / 2,
        P.cy - (v[1] * e) / 2,
      );
    gr.addColorStop(0, 'rgba(40,120,180,' + Math.min(0.55, sh.wt * 0.6).toFixed(2) + ')');
    gr.addColorStop(Math.min(1, 0.25 + sh.wt * 0.5), 'rgba(40,120,180,0)');
    g.fillStyle = gr;
    g.fillRect(G.bx, G.by, G.bw, G.bh);
  }
  tacShipFoam(g, G, B, vf, T);
  tacShipRaftDraw(g, G, B, T);
  if (c.here) {
    const A = tacShipBoatAt(G, B);
    g.save();
    g.translate(A.x, A.y + Math.sin(T * 1.3) * 1.5);
    g.rotate(A.a);
    g.fillStyle = 'rgba(190,220,240,.14)';
    g.beginPath();
    g.ellipse(0, 0, A.L * 0.58, A.L * 0.23, 0, 0, TAU);
    g.fill();
    cgaBoat(g, A.L);
    g.restore();
    if (c.jet > 0.05) {
      const v = A.v,
        nose = [A.x - v[0] * A.L * 0.12 + (A.hz ? A.L * 0.28 : 0), A.y - v[1] * A.L * 0.12 + (A.hz ? 0 : A.L * 0.28)],
        f = Math.max(B.bf, Math.min(B.F - 1, vf));
      // 對火射水打最燒的外海側艙間；冷卻沿船殼來回掃
      const hot = B.L.N.filter((n) => n.edge.includes(sh.sea)).sort(
        (a, b) => tacCel(B, f, b.c).h - tacCel(B, f, a.c).h,
      )[0];
      if (c.m === 'fire' && hot) {
        const p = G.ctr(hot.c);
        tacShipJet(g, nose, [p[0] + Math.sin(T * 0.7) * 10, p[1] + Math.cos(T * 0.9) * 8], T, 6 * k * c.jet);
        tacShipPush(g, G, B, T);
      } else {
        const u = Math.sin(T * 0.35) * P.L * 0.36,
          e = [P.cx + (A.hz ? u : (v[0] * P.W) / 2 + v[0] * 5), P.cy + (A.hz ? (v[1] * P.W) / 2 + v[1] * 5 : u)];
        tacShipJet(g, nose, e, T, 4 * k * c.jet);
      }
    }
    const lb = '海巡巡防艇　' + SHIP_CG_M[c.m].n;
    g.font = '600 ' + 10.5 * tacCardK() + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(lb).width + 10,
      vr = TAC.vr,
      lx = Math.max((vr.xl || vr.x) + w / 2 + 3, Math.min(vr.x + vr.w - w / 2 - 3, A.x)), // 手機窄，不讓字被切掉
      ly = A.y + (A.hz ? A.L * 0.24 : A.L * 0.6);
    g.fillStyle = 'rgba(8,20,30,.82)';
    scRR(g, lx - w / 2, ly - 8, w, 16, 4);
    g.fill();
    g.fillStyle = c.m === 'fire' ? '#ffd0a0' : '#bfe0f6';
    g.fillText(lb, lx, ly);
  }
  // 碼頭上的煙
  if (sh.qs > 0.08) {
    const q = G.band[sh.quay];
    g.fillStyle = 'rgba(70,66,62,' + (sh.qs * 0.34).toFixed(2) + ')';
    g.fillRect(
      Math.max(q[0], G.bx - 60),
      Math.max(q[1], G.by - 60 - q[3]),
      Math.min(q[2], G.bw + 120),
      Math.min(q[3], G.bh + 120),
    );
  }
  if (sh.sunk) tacShipSunk(g, G, B, T, P, k);
  else if (sh.wt > 0.15) {
    const ds = tacShipList(sh),
      lb = '傾斜 ' + ds + '°',
      x = P.cx,
      y = G.by + G.bh + (sh.quay === 's' ? -10 : 10);
    g.font = '700 ' + 11 * tacCardK() + 'px ' + FONT;
    const w = g.measureText(lb).width + 12;
    g.fillStyle = ds >= SHIP_NOGO ? 'rgba(170,40,34,.92)' : 'rgba(60,44,10,.88)';
    scRR(g, x - w / 2, y - 9, w, 18, 4);
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(lb, x, y);
  }
}
/** 煙熱被推向碼頭的箭頭 */
function tacShipPush(g, G, B, T) {
  const v = TAC_SDV[B.ship.quay],
    hz = !!v[1],
    P = tacShipPose(G, B);
  for (let i = 0; i < 5; i++) {
    const p = (T * 0.45 + i * 0.21) % 1,
      u = ((i - 2) / 5) * P.L * 0.9,
      x = P.cx + (hz ? u : v[0] * P.W * (p * 1.1 - 0.3)),
      y = P.cy + (hz ? v[1] * P.W * (p * 1.1 - 0.3) : u),
      s = 13;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(v[1], v[0]));
    g.fillStyle = 'rgba(255,140,60,' + (0.75 * Math.sin(p * Math.PI)).toFixed(2) + ')';
    g.beginPath();
    g.moveTo(s, 0);
    g.lineTo(-s * 0.1, -s * 0.8);
    g.lineTo(-s * 0.1, -s * 0.3);
    g.lineTo(-s, -s * 0.3);
    g.lineTo(-s, s * 0.3);
    g.lineTo(-s * 0.1, s * 0.3);
    g.lineTo(-s * 0.1, s * 0.8);
    g.closePath();
    g.fill();
    g.restore();
  }
}
/** 沉沒：水面蓋過船身，只露出一截駕駛台，浮油與氣泡 */
function tacShipSunk(g, G, B, T, P, k) {
  const age = Math.min(1, (S.t - B.ship.sunkT) / 5);
  g.save();
  g.translate(P.cx, P.cy);
  g.rotate(P.a);
  tacShipPath(g, P.L, P.W, 54 * k, 20 * k, 8);
  g.fillStyle = 'rgba(12,36,54,' + (0.88 * age).toFixed(2) + ')';
  g.fill();
  for (let i = 0; i < 7; i++) {
    g.fillStyle = ['rgba(120,90,160,.16)', 'rgba(70,130,120,.16)', 'rgba(150,130,70,.14)'][i % 3];
    g.beginPath();
    g.ellipse(Math.sin(i * 2.4) * P.L * 0.4, Math.cos(i * 1.9) * P.W * 0.36, 30 + i * 6, 12 + i * 2, i, 0, TAU);
    g.fill();
  }
  g.strokeStyle = 'rgba(210,232,246,.5)';
  for (let i = 0; i < 14; i++) {
    const p = (T * 0.5 + i / 14) % 1;
    g.globalAlpha = 1 - p;
    g.beginPath();
    g.arc(Math.sin(i * 5.1) * P.L * 0.42, Math.cos(i * 3.7) * P.W * 0.38, 2 + p * 8, 0, TAU);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.rotate(-P.a);
  g.fillStyle = 'rgba(236,234,227,.9)';
  g.font = '700 16px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('船已沉沒', 0, 0);
  g.restore();
}
