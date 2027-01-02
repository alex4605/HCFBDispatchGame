// 戰術指揮繪製：版面幾何、出入口、停車位置、室內家具、炭化煙燻、騎樓與屋外水帶路徑
'use strict';
/** 道路不會穿過去的鄰側（地圖延伸段在這裡停住） */
const TAC_BAND_HARD = new Set(['水域', '海面', '山體', '護欄外', '高架護欄外', '魚塭']);
function tacGeo(B) {
  // 道路本身就是現場：座標來自道路畫布（tac-road-scene.js）
  const RS = tacRsGeo(B);
  if (RS) return RS;
  // 地圖尺寸固定（TAC.pl），不跟著面板縮放重排
  const PW = TAC.pl ? TAC.pl.w : tW,
    PH = TAC.pl ? TAC.pl.h : tH,
    L = B.L,
    mob = tW <= 680,
    sx = mob ? (B.out ? 0 : 4) : 8,
    sw = mob ? (B.out ? 0 : 44) : 146,
    top = mob ? 22 : 28,
    ax = sw > 0 ? sx + sw + (mob ? 6 : 16) : 4,
    ay = top,
    aw = PW - ax - (mob ? 4 : 8),
    ah = PH - ay - 6,
    m = {},
    rScale = mob ? Math.max(0.42, Math.min(0.7, PW / 760)) : 1,
    pad = mob ? 6 : 10;
  for (const s of TAC_SIDES)
    m[s] = B.sd[s].road
      ? Math.round((B.sd[s].big ? 116 : 72) * rScale)
      : B.ship
        ? Math.round((s === B.ship.sea ? 104 : 74) * rScale)
        : B.shore && s === B.shore.sea
          ? Math.round(104 * rScale)
          : mob
            ? 14
            : 30; // 道路：外側兩排車位（窄路一排）、內側一條人員待命通道
  const t = Math.max(
    mob ? 22 : 34,
    Math.min(170, (aw - m.w - m.e - pad * 2) / L.GW, (ah - m.n - m.s - pad * 2) / L.GH),
  );
  const bw = t * L.GW,
    bh = t * L.GH;
  const bx = ax + m.w + pad + Math.max(0, (aw - m.w - m.e - pad * 2 - bw) / 2),
    by = ay + m.n + pad + Math.max(0, (ah - m.n - m.s - pad * 2 - bh) / 2);
  const band = {
    n: [ax, by - pad - m.n, aw, m.n],
    s: [ax, by + bh + pad, aw, m.s],
    w: [bx - pad - m.w, ay, m.w, ah],
    e: [bx + bw + pad, ay, m.e, ah],
  };
  const sh = Math.max(mob ? 22 : 16, Math.min(50, (Math.min(PH, tH) - top - 24) / (B.F + 1)));
  // 移動地圖時看得到的延伸段：道路往外接續；遇到水域、山壁就停
  const ex = Math.round(PW * 0.4),
    ey = Math.round(PH * 0.4),
    hard = (s) => !B.sd[s].road && TAC_BAND_HARD.has(B.sd[s].nm),
    xa = hard('w') ? band.w[0] + band.w[2] : ax - ex - 164,
    xb = hard('e') ? band.e[0] : ax + aw + ex,
    ya = hard('n') ? band.n[1] + band.n[3] : ay - ey,
    yb = hard('s') ? band.s[1] : ay + ah + ey,
    far = {
      n: B.sd.n.road ? [xa, band.n[1], xb - xa, m.n] : [ax - ex - 164, band.n[1], aw + ex * 2 + 164, m.n],
      s: B.sd.s.road ? [xa, band.s[1], xb - xa, m.s] : [ax - ex - 164, band.s[1], aw + ex * 2 + 164, m.s],
      w: B.sd.w.road ? [band.w[0], ya, m.w, yb - ya] : [band.w[0], ay - ey, m.w, ah + ey * 2],
      e: B.sd.e.road ? [band.e[0], ya, m.e, yb - ya] : [band.e[0], ay - ey, m.e, ah + ey * 2],
    };
  if (B.ship) tacShipFar(B, band, far, ax - ex - 164, ax + aw + ex, ay - ey, ay + ah + ey);
  // 車輛比例尺（px／公尺）：消防車與現場車輛共用，依每格代表的公尺數與各側可停長度取最小，上限 16
  const mpu = (B.park && B.park.mpu) || 4.5,
    vs = Math.max(mob ? 3.2 : 4, Math.min(16, (bw + 20) / (L.GW * mpu + 16), (bh + 20) / (L.GH * mpu + 16)));
  TAC.vs = vs;
  const nb = tacNbGaps(B, vs, mob, pad);
  /** @param {number} bx @param {number} by */
  const at = (bx, by) => ({
    t,
    bx,
    by,
    bw,
    bh,
    band,
    far,
    sx,
    sw,
    sh,
    mob,
    L,
    vs,
    nb,
    r: (c) => {
      const n = L.N[c];
      return [bx + n.gx * t, by + n.gy * t, n.gw * t, n.gh * t];
    },
    ctr: (c) => {
      const n = L.N[c];
      return [bx + (n.gx + n.gw / 2) * t, by + (n.cy !== undefined ? n.cy : n.gy + n.gh / 2) * t];
    },
    fy: (f) => top + (B.F - f) * sh,
    /** @type {any} */
    quay: null,
  });
  const G = at(bx, by),
    dst = B.ship ? tacShipDist(B) : 0;
  if (!dst) return G;
  // 船離開碼頭：船身往海側移，碼頭、車輛與岸上的人留在原位（用 tacQuayG 取原位）
  const v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (B.ship.sea)],
    d = dst * m[B.ship.sea] * 1.15,
    O = at(bx + v[0] * d, by + v[1] * d);
  O.quay = G;
  return O;
}
/** 岸上的人與器材用的版面：船被拖走之後仍是靠碼頭時的位置 @param {any} G */
const tacQuayG = (G) => G.quay || G;
/** 格子座標 → 螢幕：道路現場的車道列和格子不等高，要用它的換算 @param {any} G @param {number} x @param {number} y @returns {number[]} */
const tacGxy = (G, x, y) => (G.xy ? G.xy(x, y) : [G.bx + x * G.t, G.by + y * G.t]);
// 入口門的位置（依格局）
function tacDoor(G, s) {
  const d = G.L.door[s] || [0, 0];
  return tacGxy(G, d[0], d[1]);
}
// 某個入口的位置（固定架梯出入口為窗口位置；店面鐵捲門、車道入口有自己的位置）
function tacEDoor(G, e) {
  if (e && e.isLad) return tacWinPt(G, e.c, e.side);
  if (!e.pt) return tacDoor(G, e.side);
  return tacGxy(G, e.pt[0], e.pt[1]);
}
// 屋外人員在某側的站位（沿外牆排開）
function tacStage(G, s, i, B) {
  if (B && B.rtf) {
    const cr = tacCorners(G, B.arr)[0];
    if (cr) return [cr[0] + 14 + (i % 3) * 18, cr[1] + 30 + Math.floor(i / 3) * 16];
  }
  G = tacQuayG(G);
  const d = tacDoor(G, s),
    a = 34 + (i % 8) * 36,
    b = G.nb[s].off - 22; // 防火巷窄，站在巷子中間
  return s === 'n'
    ? [d[0] + a, G.by - 22 - b]
    : s === 's'
      ? [d[0] + a, G.by + G.bh + 22 + b]
      : s === 'w'
        ? [G.bx - 22 - b, d[1] + a - G.t * 0.9]
        : [G.bx + G.bw + 22 + b, d[1] + a - G.t * 0.9];
}
// ===== 車輛停放（繪製） =====
// 依模擬端的停放模型（tacParkModel，以公尺計）換算到畫面：每側道路段的長度對應該側可停長度
/**
 * 艇的拖車架接在拖車正後方（車頭一律朝左或朝上，車尾在座標大的那一頭）；後面停了別台車，就把拖車移到艇前面，都不行就各停各的
 * @param {any} b 艇 @param {any[]} cars @param {any} seg 各側可停的範圍 @param {number} VS 每公尺幾像素
 */
function tacHitchPark(b, cars, seg, VS) {
  const t = cars.find((x) => x.u.id === b.u.towId);
  if (!t || t.s !== b.s || t.ghost || b.ghost) return;
  const al = b.vert ? 'y' : 'x',
    la = b.vert ? 'x' : 'y',
    d = (t.len + b.len) / 2 + 0.2 * VS,
    fit = (/** @type {any} */ c, /** @type {number} */ m, /** @type {number} */ lat) =>
      m - c.len / 2 >= seg[b.s][0] &&
      m + c.len / 2 <= seg[b.s][1] &&
      cars.every(
        (o) =>
          o === t ||
          o === b ||
          Math.abs(o[la] - lat) > (o.wid + c.wid) / 2 ||
          Math.abs(o[al] - m) > (o.len + c.len) / 2 + 0.5 * VS,
      ),
    move = (/** @type {any} */ c, /** @type {number} */ m, /** @type {number} */ lat) => {
      c[al] = m;
      c[la] = lat;
      c.hp = [c.x, c.y];
    };
  if (fit(b, t[al] + d, t[la])) move(b, t[al] + d, t[la]);
  else if (fit(t, b[al] - d, b[la])) move(t, b[al] - d, b[la]);
}
function tacParkPlan(inc, B, G) {
  const P = B.park || (B.park = tacParkModel(inc, B)),
    bd = G.band,
    cars = [],
    off = [],
    edge = {};
  const seg = tacBandSeg(bd);
  const VS = G.vs,
    o0 = (2.5 * VS) / 2 + 4,
    dr = 2.5 * VS + 6,
    rowC = (s, r) => {
      const b = bd[s];
      return s === 'n'
        ? b[1] + o0 + r * dr
        : s === 's'
          ? b[1] + b[3] - o0 - r * dr
          : s === 'w'
            ? b[0] + o0 + r * dr
            : b[0] + b[2] - o0 - r * dr;
    };
  for (const s of TAC_SIDES)
    edge[s] =
      s === 'n'
        ? [seg.n[1] - 30, rowC('n', 0)]
        : s === 's'
          ? [seg.s[1] - 30, rowC('s', 0)]
          : s === 'w'
            ? [rowC('w', 0), seg.w[1] - 14]
            : [rowC('e', 0), seg.e[1] - 14];
  for (const u of onScene(inc)) {
    if (u.st !== 'work') continue;
    // 歷史性案件作業區不進駐運輸型救護車（91／95 統一於總覽醫療站與集結區循單向動線後送）
    if (inc && inc.hist && (u.code === '91' || u.code === '95') && !(B.tri && B.tri.u === u.id)) continue;
    const sl = P.slots[u.id];
    if (!sl) continue;
    // 高危攻擊（RTF）：消防與救護車輛統一停於外圍畫面外，建物周邊道路由警車與特勤廂型車進駐戒護
    if (sl.off || B.rtf) {
      off.push({ u, s: sl.s });
      continue;
    }
    const s = sl.s,
      [A, Z] = seg[s],
      ppm = (Z - A) / P.front[s],
      hz = s === 'n' || s === 's',
      m = (A + Z) / 2 + sl.o * ppm,
      cc = rowC(s, sl.row);
    cars.push({
      u,
      s,
      ghost: sl.ghost,
      len: sl.len * VS,
      wid: (TAC_VWID[u.code] || 2.5) * VS,
      vert: !hz,
      x: hz ? m : cc,
      y: hz ? cc : m,
      hp: hz ? [m, cc] : [cc, m],
    });
  }
  for (const b of cars) if (b.u.code === '艇') tacHitchPark(b, cars, seg, VS);
  return { cars, off, edge };
}
// 建物四角的路口：放站點帳篷（車輛不會停在那裡）；抵達側兩角優先
function tacCorners(G, side) {
  const B4 = G.band,
    rc = (v, h) => [B4[v][0], B4[h][1], B4[v][2], B4[h][3]];
  const all = { nw: rc('w', 'n'), ne: rc('e', 'n'), sw: rc('w', 's'), se: rc('e', 's') };
  const ord = {
    n: ['nw', 'ne', 'sw', 'se'],
    s: ['sw', 'se', 'nw', 'ne'],
    e: ['ne', 'se', 'nw', 'sw'],
    w: ['nw', 'sw', 'ne', 'se'],
  }[side];
  // 船：只有碼頭兩端是陸地
  const wet = G.L.wetC || [];
  return (G.L.ship ? ord.slice(0, 2) : ord.filter((k) => !wet.includes(k))).map((k) => all[k]);
}
// 家具：依房間用途畫，固定種子讓每次畫的位置一樣
// 挑空與電扶梯：中央開口（看得到下層）＋兩道交錯的電扶梯
function tacAtr(g, r, top) {
  const [x, y, w, h] = r,
    p = Math.min(w, h) * 0.14;
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
  g.strokeStyle = 'rgba(200,200,190,.5)';
  g.lineWidth = 1.5;
  g.setLineDash([4, 3]);
  g.strokeRect(x + p, y + p, w - 2 * p, h - 2 * p);
  g.setLineDash([]);
  for (let k = 0; k < 2; k++) {
    const ex = x + w * (0.32 + k * 0.22),
      ew = w * 0.12;
    g.fillStyle = '#3d3a35';
    g.fillRect(ex, y + h * 0.22, ew, h * 0.56);
    g.strokeStyle = 'rgba(220,215,200,.35)';
    g.lineWidth = 1;
    for (let yy = y + h * 0.25; yy < y + h * 0.76; yy += 5) {
      g.beginPath();
      g.moveTo(ex + 1, yy);
      g.lineTo(ex + ew - 1, yy);
      g.stroke();
    }
    g.fillStyle = 'rgba(236,234,227,.6)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(k ? '▼' : '▲', ex + ew / 2, y + h * 0.17);
  }
  g.fillStyle = 'rgba(236,234,227,.55)';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.fillText(top ? '挑空（頂層）' : '挑空・電扶梯', x + w / 2, y + h - 3);
}
