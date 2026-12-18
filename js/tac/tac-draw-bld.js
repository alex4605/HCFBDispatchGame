// 戰術指揮繪製：版面幾何、出入口、停車位置、室內家具、炭化煙燻、騎樓與屋外水帶路徑
'use strict';
function tacGeo(B) {
  const L = B.L,
    mob = tW <= 680,
    sx = mob ? (B.out ? 0 : 4) : 8,
    sw = mob ? (B.out ? 0 : 44) : 146,
    top = mob ? 22 : 28,
    ax = sw > 0 ? sx + sw + (mob ? 6 : 16) : 4,
    ay = top,
    aw = tW - ax - (mob ? 4 : 8),
    ah = tH - ay - 6,
    m = {},
    rScale = mob ? Math.max(0.42, Math.min(0.7, tW / 760)) : 1,
    pad = mob ? 6 : 10;
  for (const s of TAC_SIDES) m[s] = B.sd[s].road ? Math.round((B.sd[s].big ? 116 : 72) * rScale) : mob ? 14 : 30; // 道路：外側兩排車位（窄路一排）、內側一條人員待命通道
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
  const sh = Math.max(mob ? 22 : 16, Math.min(50, (tH - top - 24) / (B.F + 1)));
  // 車輛比例尺（px／公尺）：消防車與現場車輛共用，依每格代表的公尺數與各側可停長度取最小，上限 16
  const mpu = (B.park && B.park.mpu) || 4.5,
    vs = Math.max(mob ? 3.2 : 4, Math.min(16, (bw + 20) / (L.GW * mpu + 16), (bh + 20) / (L.GH * mpu + 16)));
  TAC.vs = vs;
  return {
    t,
    bx,
    by,
    bw,
    bh,
    band,
    sx,
    sw,
    sh,
    mob,
    L,
    vs,
    r: (c) => {
      const n = L.N[c];
      return [bx + n.gx * t, by + n.gy * t, n.gw * t, n.gh * t];
    },
    ctr: (c) => {
      const n = L.N[c];
      return [bx + (n.gx + n.gw / 2) * t, by + (n.cy !== undefined ? n.cy : n.gy + n.gh / 2) * t];
    },
    fy: (f) => top + (B.F - f) * sh,
  };
}
// 入口門的位置（依格局）
function tacDoor(G, s) {
  const d = G.L.door[s] || [0, 0];
  return [G.bx + d[0] * G.t, G.by + d[1] * G.t];
}
// 某個入口的位置（固定架梯出入口為窗口位置；店面鐵捲門、車道入口有自己的位置）
function tacEDoor(G, e) {
  if (e && e.isLad) return tacWinPt(G, e.c, e.side);
  if (!e.pt) return tacDoor(G, e.side);
  return [G.bx + e.pt[0] * G.t, G.by + e.pt[1] * G.t];
}
// 屋外人員在某側的站位（沿外牆排開）
function tacStage(G, s, i, B) {
  if (B && B.rtf) {
    const cr = tacCorners(G, B.arr)[0];
    if (cr) return [cr[0] + 14 + (i % 3) * 18, cr[1] + 30 + Math.floor(i / 3) * 16];
  }
  const d = tacDoor(G, s),
    a = 34 + (i % 8) * 36,
    b = 0;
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
function tacParkPlan(inc, B, G) {
  const P = B.park || (B.park = tacParkModel(inc, B)),
    bd = G.band,
    cars = [],
    off = [],
    edge = {};
  const seg = {
    n: [bd.w[0] + bd.w[2], bd.e[0]],
    s: [bd.w[0] + bd.w[2], bd.e[0]],
    w: [bd.n[1] + bd.n[3], bd.s[1]],
    e: [bd.n[1] + bd.n[3], bd.s[1]],
  };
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
  return ord.map((k) => all[k]);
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
// 焦炭家具殘骸（char >= 0.62 時繪製：焦黑扭曲骨架、碎裂炭塊、灰燼）
function tacFurnWreck(g, r, kind, seed, ch) {
  let sd = seed * 7919 + 31337;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const [x, y, w, h] = r,
    u = Math.min(w, h),
    p = u * 0.1,
    a = Math.min(1, 0.65 + ch * 0.35);
  const cChar = 'rgba(20,17,15,' + a.toFixed(2) + ')',
    cRib = 'rgba(66,60,54,' + (0.55 + ch * 0.3).toFixed(2) + ')',
    cAsh = 'rgba(145,140,132,' + (0.22 + ch * 0.2).toFixed(2) + ')';
  const heap = (cx, cy, rx, ry) => {
    g.fillStyle = cChar;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, rnd() * 3, 0, TAU);
    g.fill();
    g.fillStyle = cAsh;
    g.beginPath();
    g.ellipse(cx + rx * 0.15, cy - ry * 0.1, rx * 0.45, ry * 0.4, rnd() * 2, 0, TAU);
    g.fill();
  };
  g.save();
  if (kind === 'bed' || kind === 'ward' || kind === 'care' || kind === 'bunk') {
    const n2 = kind === 'bed' ? 1 : Math.max(2, Math.min(3, Math.floor(w / (u * 0.36))));
    for (let i = 0; i < n2; i++) {
      const bw = n2 === 1 ? u * 0.36 : ((w - 2 * p) / n2) * 0.62,
        bh = n2 === 1 ? u * 0.5 : h * 0.34;
      const bx = n2 === 1 ? (rnd() < 0.5 ? x + p : x + w - p - bw) : x + p + (i * (w - 2 * p)) / n2,
        by = y + p;
      heap(bx + bw * 0.5, by + bh * 0.55, bw * 0.48, bh * 0.42);
      g.strokeStyle = cRib;
      g.lineWidth = 1.1;
      g.strokeRect(bx, by, bw, bh);
      // 外露焦黑床架彈簧與橫條
      g.beginPath();
      for (let k = 1; k < 4; k++) {
        const yy = by + (bh * k) / 4;
        g.moveTo(bx + 1, yy);
        g.lineTo(bx + bw - 1, yy + (rnd() - 0.5) * 2.5);
      }
      g.moveTo(bx + bw * 0.3, by + 2);
      g.lineTo(bx + bw * 0.7, by + bh - 2);
      g.stroke();
    }
  } else if (kind === 'living') {
    // 塌陷焦黑沙發骨架＋焦碎茶几
    heap(x + p + w * 0.26, y + h - p - u * 0.12, w * 0.26, u * 0.12);
    g.strokeStyle = cRib;
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(x + p, y + h - p - u * 0.2);
    g.lineTo(x + p + w * 0.48, y + h - p - u * 0.16);
    g.moveTo(x + p + u * 0.06, y + h - p - u * 0.52);
    g.lineTo(x + p + u * 0.16, y + h - p - u * 0.18);
    g.stroke();
    heap(x + w * 0.42, y + h * 0.52, w * 0.14, h * 0.09);
    for (let k = 0; k < 5; k++) {
      g.fillStyle = cChar;
      g.fillRect(x + p + rnd() * (w - 2 * p), y + p + rnd() * (h - 2 * p), 3 + rnd() * 5, 1.8);
    }
  } else if (kind === 'kitchen') {
    g.fillStyle = cChar;
    g.fillRect(x + p, y + p, w - 2 * p, u * 0.14);
    g.fillRect(x + p, y + p, u * 0.14, h * 0.55);
    g.strokeStyle = cRib;
    g.lineWidth = 1;
    g.strokeRect(x + p, y + p, w - 2 * p, u * 0.14);
    for (let k = 0; k < 2; k++) {
      g.strokeStyle = 'rgba(95,88,80,.55)';
      g.beginPath();
      g.arc(x + p + w * (0.25 + k * 0.22), y + p + u * 0.07, u * 0.05, 0, TAU);
      g.stroke();
    }
    heap(x + w * 0.58, y + h * 0.62, u * 0.16, u * 0.14);
  } else if (kind === 'office' || kind === 'clinic' || kind === 'act' || kind === 'nurse') {
    const nx = Math.max(1, Math.floor(w / (u * 0.48))),
      ny = Math.max(1, Math.floor(h / (u * 0.48)));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const dx = x + p + (i * (w - 2 * p)) / nx,
          dy = y + p + (j * (h - 2 * p)) / ny,
          dw = ((w - 2 * p) / nx) * 0.58,
          dh = ((h - 2 * p) / ny) * 0.34;
        g.save();
        g.translate(dx + dw / 2, dy + dh / 2);
        g.rotate((rnd() - 0.5) * 0.28);
        g.fillStyle = cChar;
        g.fillRect(-dw / 2, -dh / 2, dw, dh);
        g.strokeStyle = cRib;
        g.lineWidth = 1;
        g.strokeRect(-dw / 2, -dh / 2, dw, dh);
        g.restore();
        if (rnd() < 0.7) heap(dx + dw * 0.4, dy + dh + u * 0.06, u * 0.06, u * 0.04);
      }
  } else if (
    kind === 'shelf' ||
    kind === 'rack' ||
    kind === 'ware' ||
    kind === 'store' ||
    kind === 'shop' ||
    kind === 'stall' ||
    kind === 'dock' ||
    kind === 'food'
  ) {
    const n2 = Math.max(2, Math.min(5, Math.floor(h / (u * 0.3))));
    for (let i = 0; i < n2; i++) {
      const sy = y + p + (i * (h - 2 * p)) / n2,
        tilt = (rnd() - 0.5) * 4;
      g.strokeStyle = cRib;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x + w * 0.12, sy);
      g.lineTo(x + w * 0.88, sy + tilt);
      g.stroke();
      heap(x + w * (0.28 + rnd() * 0.45), sy + tilt * 0.5, w * 0.18, u * 0.07);
    }
  } else if (kind === 'park') {
    const VS = TAC.vs || 8,
      n2 = Math.max(2, Math.floor(w / (2.6 * VS)));
    for (let i = 0; i < n2; i++)
      if (rnd() < 0.75) {
        const px = x + p + (i * (w - 2 * p)) / n2,
          cw = (w - 2 * p) / n2,
          cwid = Math.min(cw * 0.8, 1.8 * VS),
          clen = Math.min(h * 0.45, 4.5 * VS);
        tacCarDraw(g, px + cw / 2, y + p + 2 + clen / 2, clen, cwid, '#1c1a18', 1, true);
        heap(px + cw / 2, y + p + 2 + clen / 2, cwid * 0.55, clen * 0.28);
      }
  } else if (kind === 'shrine') {
    heap(x + w * 0.5, y + p + u * 0.12, w * 0.32, u * 0.12);
    g.strokeStyle = cRib;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x + w * 0.18, y + p + u * 0.06);
    g.lineTo(x + w * 0.82, y + p + u * 0.2);
    g.stroke();
    heap(x + w * 0.48, y + h * 0.52, w * 0.2, u * 0.1);
  } else if (kind === 'bath') {
    g.fillStyle = '#212326';
    g.fillRect(x + p, y + p, w * 0.55, h * 0.3);
    g.strokeStyle = cRib;
    g.lineWidth = 1;
    g.strokeRect(x + p, y + p, w * 0.55, h * 0.3);
    g.fillStyle = '#2a2c30';
    g.beginPath();
    g.ellipse(x + w - p - u * 0.1, y + h - p - u * 0.13, u * 0.08, u * 0.12, 0, 0, TAU);
    g.fill();
  } else {
    // 機房／廠區機台／其他焦黑骨架與炭化殘骸
    g.fillStyle = cChar;
    g.fillRect(x + w * 0.14, y + h * 0.22, w * 0.44, h * 0.38);
    g.strokeStyle = cRib;
    g.lineWidth = 1.2;
    g.strokeRect(x + w * 0.14, y + h * 0.22, w * 0.44, h * 0.38);
    for (let k = 0; k < 4; k++)
      heap(
        x + p + rnd() * (w - 2 * p),
        y + p + rnd() * (h - 2 * p),
        u * (0.08 + rnd() * 0.08),
        u * (0.06 + rnd() * 0.06),
      );
  }
  g.restore();
}
function tacFurn(g, r, kind, seed, dark, ch) {
  if (ch >= 0.62 && kind !== 'court' && kind !== 'lift' && kind !== 'pool') {
    tacFurnWreck(g, r, kind, seed, ch);
    return;
  }
  let sd = seed * 9301 + 49297;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const [x, y, w, h] = r,
    u = Math.min(w, h),
    p = u * 0.1,
    sc = ch >= 0.25;
  const fc = dark ? '#1a1714' : sc ? '#2b241d' : '#4a443c',
    lc = dark ? '#26221e' : sc ? '#3d332a' : '#5e574d';
  const box = (a, b, c, d, col) => {
    g.fillStyle = col || fc;
    g.fillRect(a, b, c, d);
    g.strokeStyle = lc;
    g.lineWidth = 1;
    g.strokeRect(a, b, c, d);
  };
  if (kind === 'bed') {
    const bw = u * 0.36,
      bh = u * 0.52,
      bx = rnd() < 0.5 ? x + p : x + w - p - bw;
    box(bx, y + p, bw, bh);
    g.fillStyle = dark || sc ? fc : '#7b7468';
    g.fillRect(bx + bw * 0.1, y + p + bh * 0.05, bw * 0.8, bh * 0.16);
    box(bx + (bx < x + w / 2 ? bw + p * 0.5 : -p * 1.8), y + p, p * 1.3, p * 1.3);
    if (w > u * 1.3) box(x + w - p - u * 0.5, y + h - p - u * 0.18, u * 0.5, u * 0.18);
  } else if (kind === 'living') {
    box(x + p, y + h - p - u * 0.2, w * 0.5, u * 0.2);
    box(x + p, y + h - p - u * 0.55, u * 0.2, u * 0.35);
    box(x + w * 0.3, y + h * 0.45, w * 0.22, h * 0.15);
    box(x + w - p - u * 0.08, y + h * 0.3, u * 0.08, h * 0.35);
  } else if (kind === 'kitchen') {
    box(x + p, y + p, w - 2 * p, u * 0.16);
    box(x + p, y + p, u * 0.16, h * 0.6);
    g.fillStyle = fc;
    g.beginPath();
    g.arc(x + w * 0.6, y + h * 0.62, u * 0.14, 0, TAU);
    g.fill();
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + 0.4;
      g.beginPath();
      g.arc(x + w * 0.6 + Math.cos(a) * u * 0.22, y + h * 0.62 + Math.sin(a) * u * 0.22, u * 0.04, 0, TAU);
      g.fill();
    }
  } else if (kind === 'bath') {
    box(x + p, y + p, w * 0.55, h * 0.3, dark || sc ? fc : '#55606a');
    g.fillStyle = dark || sc ? fc : '#6b7680';
    g.beginPath();
    g.ellipse(x + w - p - u * 0.1, y + h - p - u * 0.13, u * 0.08, u * 0.12, 0, 0, TAU);
    g.fill();
  } else if (kind === 'store' || kind === 'ware' || kind === 'dock') {
    for (let k = 0; k < (kind === 'ware' ? 14 : 6); k++) {
      const s2 = u * (0.12 + rnd() * 0.1);
      box(x + p + rnd() * (w - 2 * p - s2), y + p + rnd() * (h - 2 * p - s2), s2, s2);
    }
  } else if (kind === 'office') {
    const nx = Math.max(1, Math.floor(w / (u * 0.45))),
      ny = Math.max(1, Math.floor(h / (u * 0.45)));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const dx = x + p + (i * (w - 2 * p)) / nx,
          dy = y + p + (j * (h - 2 * p)) / ny;
        box(dx, dy, ((w - 2 * p) / nx) * 0.6, ((h - 2 * p) / ny) * 0.35);
        g.fillStyle = fc;
        g.beginPath();
        g.arc(dx + ((w - 2 * p) / nx) * 0.3, dy + ((h - 2 * p) / ny) * 0.55, u * 0.04, 0, TAU);
        g.fill();
      }
  } else if (kind === 'ward') {
    const n2 = Math.max(2, Math.min(4, Math.floor(w / (u * 0.3))));
    for (let i = 0; i < n2; i++) {
      const bx = x + p + (i * (w - 2 * p)) / n2;
      box(bx, y + p, ((w - 2 * p) / n2) * 0.6, h * 0.32);
      g.fillStyle = dark || sc ? fc : '#7b7468';
      g.fillRect(bx + 2, y + p + 2, ((w - 2 * p) / n2) * 0.6 - 4, h * 0.06);
    }
    g.strokeStyle = lc;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(x + p, y + h * 0.45);
    g.lineTo(x + w - p, y + h * 0.45);
    g.stroke();
    g.setLineDash([]);
  } else if (kind === 'shelf') {
    const n2 = Math.max(2, Math.floor(h / (u * 0.28)));
    for (let i = 0; i < n2; i++) box(x + w * 0.12, y + p + (i * (h - 2 * p)) / n2, w * 0.76, u * 0.07);
  } else if (kind === 'care') tacFurn(g, r, 'ward', seed, dark, ch);
  else if (kind === 'clinic' || kind === 'act') tacFurn(g, r, 'office', seed, dark, ch);
  else if (kind === 'food') tacFurn(g, r, 'stall', seed, dark, ch);
  else if (kind === 'shrine') {
    box(x + w * 0.15, y + p, w * 0.7, u * 0.2, dark || sc ? fc : '#6a3a2a');
    g.fillStyle = dark || sc ? fc : '#c9a040';
    g.fillRect(x + w * 0.45, y + p + u * 0.03, w * 0.1, u * 0.12);
    box(x + w * 0.3, y + h * 0.45, w * 0.4, u * 0.16);
    box(x + p, y + h - p - u * 0.18, w * 0.35, u * 0.18);
  } else if (kind === 'rack') tacFurn(g, r, 'shelf', seed, dark, ch);
  else if (kind === 'bunk') {
    const n2 = Math.max(2, Math.floor(w / (u * 0.32)));
    for (let i = 0; i < n2; i++) {
      const bx = x + p + (i * (w - 2 * p)) / n2,
        bw = ((w - 2 * p) / n2) * 0.7;
      box(bx, y + p, bw, h * 0.36);
      box(bx, y + h - p - h * 0.36, bw, h * 0.36);
      g.strokeStyle = lc;
      g.beginPath();
      g.moveTo(bx, y + p + h * 0.18);
      g.lineTo(bx + bw, y + p + h * 0.18);
      g.stroke();
    }
  } else if (kind === 'stall') {
    const nx = Math.max(2, Math.floor(w / (u * 0.35))),
      ny = Math.max(1, Math.floor(h / (u * 0.55)));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const sx = x + p + (i * (w - 2 * p)) / nx,
          sy = y + p + (j * (h - 2 * p)) / ny;
        box(
          sx,
          sy,
          ((w - 2 * p) / nx) * 0.8,
          ((h - 2 * p) / ny) * 0.45,
          dark || sc ? fc : ['#5a4a3c', '#4a5a46', '#5a4048'][(i + j) % 3],
        );
      }
  } else if (kind === 'park') {
    // 停車格與車輛
    const VS = TAC.vs || 8,
      n2 = Math.max(2, Math.floor(w / (2.6 * VS)));
    g.strokeStyle = dark || sc ? lc : 'rgba(233,200,90,.35)';
    g.lineWidth = 1;
    for (let i = 0; i <= n2; i++) {
      const px = x + p + (i * (w - 2 * p)) / n2;
      g.beginPath();
      g.moveTo(px, y + p);
      g.lineTo(px, y + p + Math.min(h * 0.48, 5 * VS));
      g.stroke();
    }
    for (let i = 0; i < n2; i++)
      if (rnd() < 0.75) {
        const px = x + p + (i * (w - 2 * p)) / n2,
          cw = (w - 2 * p) / n2,
          cwid = Math.min(cw * 0.8, 1.8 * VS),
          clen = Math.min(h * 0.45, 4.5 * VS);
        tacCarDraw(
          g,
          px + cw / 2,
          y + p + 2 + clen / 2,
          clen,
          cwid,
          ['#5a6470', '#6e5a4a', '#4a5a50', '#707070'][Math.floor(rnd() * 4)],
          1,
          dark || sc,
        );
      }
  } else if (kind === 'mech') {
    box(x + p, y + p, w * 0.4, h * 0.45, dark || sc ? fc : '#4f555c');
    box(x + w * 0.55, y + p, w * 0.3, h * 0.3, dark || sc ? fc : '#4f555c');
    g.strokeStyle = lc;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + p, y + h * 0.75);
    g.lineTo(x + w - p, y + h * 0.75);
    g.stroke();
  } else if (kind === 'shop') {
    box(x + p, y + h * 0.62, w * 0.55, u * 0.12);
    const n2 = Math.max(1, Math.floor(w / (u * 0.5)));
    for (let i = 0; i < n2; i++) box(x + p + (i * (w - 2 * p)) / n2, y + p, ((w - 2 * p) / n2) * 0.7, u * 0.1);
  } else if (kind === 'lobby') {
    box(x + w * 0.35, y + h * 0.4, w * 0.3, u * 0.14);
    for (let k = 0; k < 2; k++) box(x + p + k * w * 0.6, y + h - p - u * 0.18, w * 0.25, u * 0.14);
  } else if (kind === 'ktv') {
    // KTV 包廂：沿牆 ㄇ 字沙發、中央長桌（酒瓶）、一面牆的大螢幕與點歌機
    const sf = dark || sc ? fc : '#5a2a3a',
      sd = u * 0.16;
    box(x + p, y + p, sd, h - 2 * p, sf);
    box(x + p, y + h - p - sd, w - 2 * p, sd, sf);
    box(x + w - p - sd, y + p, sd, h - 2 * p, sf);
    box(x + w * 0.3, y + h * 0.42, w * 0.4, h * 0.22, dark || sc ? fc : '#3a3430');
    if (!dark && !sc) {
      for (let k = 0; k < 4; k++) {
        g.fillStyle = ['#2f6b3a', '#7a5a20', '#2f6b3a', '#9aa0a6'][k];
        g.beginPath();
        g.arc(x + w * (0.36 + k * 0.09), y + h * 0.53, u * 0.035, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#1e3a5f';
      g.fillRect(x + w * 0.3, y + p, w * 0.4, u * 0.07);
      g.fillStyle = 'rgba(125,211,252,.35)';
      g.fillRect(x + w * 0.31, y + p + u * 0.015, w * 0.38, u * 0.04);
    }
  } else if (kind === 'nurse') {
    box(x + p, y + h * 0.45, w - 2 * p, u * 0.14);
    box(x + p, y + p, u * 0.18, h * 0.3);
  } else if (kind === 'court') {
    g.fillStyle = dark ? fc : '#3a4034';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,.07)';
    g.lineWidth = 1;
    for (let q = x + 8; q < x + w; q += 12) {
      g.beginPath();
      g.moveTo(q, y);
      g.lineTo(q, y + h);
      g.stroke();
    }
    for (let k2 = 0; k2 < 4; k2++) {
      g.fillStyle = '#3e5a32';
      g.beginPath();
      g.arc(x + w * (0.2 + 0.2 * k2), y + h * (k2 % 2 ? 0.3 : 0.7), u * 0.08, 0, TAU);
      g.fill();
    }
    g.fillStyle = 'rgba(236,234,227,.55)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('天井（露天）', x + w / 2, y + h / 2);
  } else if (kind === 'engine') {
    tacFurn(g, r, 'machine', seed, dark, ch);
    g.fillStyle = dark || sc ? fc : '#5a4a3a';
    g.fillRect(x + w * 0.62, y + h * 0.2, w * 0.25, h * 0.6);
  } else if (kind === 'lift') {
    box(x + p, y + p, w - 2 * p, h - 2 * p, dark ? fc : '#5a6068');
    g.fillStyle = 'rgba(236,234,227,.7)';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('▲▼', x + w / 2, y + h / 2);
  } else if (kind === 'pool') {
    g.fillStyle = dark ? fc : '#2f6a8a';
    g.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
    g.strokeStyle = dark ? lc : '#9ad0e8';
    g.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      g.beginPath();
      g.moveTo(x + p + ((w - 2 * p) * i) / 5, y + p);
      g.lineTo(x + p + ((w - 2 * p) * i) / 5, y + h - p);
      g.stroke();
    }
  } else if (kind === 'cold') {
    // 凍庫：棧板貨架、霜白地面
    if (!dark && !sc) {
      g.fillStyle = 'rgba(190,220,240,.08)';
      g.fillRect(x, y, w, h);
    }
    const n2 = Math.max(2, Math.floor(h / (u * 0.3)));
    for (let i = 0; i < n2; i++)
      box(x + p, y + p + (i * (h - 2 * p)) / n2, w * 0.7, u * 0.12, dark || sc ? fc : '#56606a');
  } else if (kind === 'nh3m') {
    // 氨壓縮機房：壓縮機、儲液器、管線
    box(x + p, y + p, w * 0.4, h * 0.35, dark || sc ? fc : '#4f5c66');
    g.fillStyle = dark || sc ? fc : '#6a7a84';
    g.beginPath();
    g.ellipse(x + w * 0.72, y + h * 0.35, w * 0.14, h * 0.2, 0, 0, TAU);
    g.fill();
    g.strokeStyle = dark || sc ? lc : '#c9b458';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + p, y + h * 0.7);
    g.lineTo(x + w - p, y + h * 0.7);
    g.moveTo(x + w * 0.72, y + h * 0.55);
    g.lineTo(x + w * 0.72, y + h * 0.7);
    g.stroke();
  } else if (kind === 'silo') {
    // 集塵室：集塵筒與風管
    for (let k = 0; k < 2; k++) {
      g.fillStyle = dark || sc ? fc : '#6a6458';
      g.beginPath();
      g.arc(x + w * (0.3 + k * 0.38), y + h * 0.42, u * 0.18, 0, TAU);
      g.fill();
      g.strokeStyle = lc;
      g.lineWidth = 1;
      g.stroke();
    }
    g.strokeStyle = dark || sc ? lc : '#8a8476';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + p, y + h * 0.82);
    g.lineTo(x + w - p, y + h * 0.82);
    g.stroke();
  } else if (kind === 'machine') {
    box(x + w * 0.12, y + h * 0.2, w * 0.45, h * 0.4, dark || sc ? fc : '#4f555c');
    g.strokeStyle = lc;
    g.lineWidth = 2;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.arc(x + w * 0.25 + k * w * 0.2, y + h * 0.4, u * 0.07, 0, TAU);
      g.stroke();
    }
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + w * 0.1, y + h * 0.78);
    g.lineTo(x + w * 0.9, y + h * 0.78);
    g.moveTo(x + w * 0.1, y + h * 0.84);
    g.lineTo(x + w * 0.9, y + h * 0.84);
    g.stroke();
  }
}
// 漸進焦炭與煙燻／濕痕繪製（第一層：地面焦黑斑紋、炭化裂紋與灰燼；第二層：覆蓋在家具上的灰屑與射水積水反光）
function tacCharFloor(g, r, n, x, seed) {
  const ch = x.char || 0,
    st = x.soot || 0;
  if (ch < 0.04 && st < 0.12) return;
  let sd = seed * 6151 + 19381;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const [rx, ry, rw, rh] = r,
    u = Math.min(rw, rh);
  g.save();
  g.beginPath();
  g.rect(rx, ry, rw, rh);
  g.clip();
  // 煙燻暗化（包含未起火但受濃煙長期灌入的空間）
  if (st >= 0.12) {
    g.fillStyle = 'rgba(14,13,12,' + Math.min(0.52, st * 0.48).toFixed(3) + ')';
    g.fillRect(rx, ry, rw, rh);
    // 牆緣煙燻陰影框
    g.strokeStyle = 'rgba(8,8,8,' + Math.min(0.65, st * 0.6).toFixed(3) + ')';
    g.lineWidth = Math.max(4, u * 0.14);
    g.strokeRect(rx, ry, rw, rh);
  }
  // 焦炭灼燒暈染與焦黑炭塊斑紋
  if (ch >= 0.08) {
    const cx = rx + rw * (0.3 + rnd() * 0.4),
      cy = ry + rh * (0.3 + rnd() * 0.4),
      rad = Math.max(rw, rh) * (0.32 + ch * 0.68);
    const gr = g.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
    gr.addColorStop(0, 'rgba(10,8,7,' + Math.min(0.92, 0.35 + ch * 0.6).toFixed(3) + ')');
    gr.addColorStop(0.55, 'rgba(24,18,14,' + Math.min(0.78, 0.22 + ch * 0.55).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(32,24,18,0)');
    g.fillStyle = gr;
    g.fillRect(rx, ry, rw, rh);
    // 不規則焦黑炭塊（多層疊加）
    const np = Math.min(10, 2 + Math.floor(ch * 9));
    for (let i = 0; i < np; i++) {
      const px = rx + rw * (0.12 + 0.76 * rnd()),
        py = ry + rh * (0.12 + 0.76 * rnd()),
        a = u * (0.08 + ch * 0.16 * (0.5 + rnd()));
      g.fillStyle = 'rgba(12,10,9,' + (0.22 + ch * 0.45).toFixed(3) + ')';
      g.beginPath();
      g.ellipse(px, py, a, a * (0.55 + rnd() * 0.5), rnd() * 3, 0, TAU);
      g.fill();
    }
  }
  // 鱷魚皮炭化裂紋（char >= 0.42）
  if (ch >= 0.42) {
    const nc = Math.min(16, 4 + Math.floor((ch - 0.35) * 18));
    g.lineWidth = 1;
    for (let i = 0; i < nc; i++) {
      const x0 = rx + rw * (0.08 + 0.84 * rnd()),
        y0 = ry + rh * (0.08 + 0.84 * rnd()),
        ln = u * (0.09 + 0.14 * rnd()),
        ang = rnd() * TAU;
      const x1 = x0 + Math.cos(ang) * ln,
        y1 = y0 + Math.sin(ang) * ln,
        xm = (x0 + x1) / 2 + (rnd() - 0.5) * 4,
        ym = (y0 + y1) / 2 + (rnd() - 0.5) * 4;
      g.strokeStyle = 'rgba(5,4,4,' + (0.45 + ch * 0.4).toFixed(2) + ')';
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(xm, ym);
      g.lineTo(x1, y1);
      g.stroke();
      g.strokeStyle = 'rgba(128,120,110,' + ((ch - 0.38) * 0.26).toFixed(2) + ')';
      g.beginPath();
      g.moveTo(x0 + 0.8, y0 + 0.8);
      g.lineTo(xm + 0.8, ym + 0.8);
      g.stroke();
    }
  }
  // 灰白灰燼飄屑（char >= 0.62）
  if (ch >= 0.62) {
    const na = Math.min(22, 6 + Math.floor((ch - 0.55) * 30));
    for (let i = 0; i < na; i++) {
      const ax = rx + rw * (0.08 + 0.84 * rnd()),
        ay = ry + rh * (0.08 + 0.84 * rnd());
      g.fillStyle =
        i % 3
          ? 'rgba(155,150,142,' + ((ch - 0.55) * 0.38).toFixed(2) + ')'
          : 'rgba(92,86,78,' + ((ch - 0.55) * 0.34).toFixed(2) + ')';
      g.fillRect(ax, ay, 1.5 + rnd() * 2.5, 1.2 + rnd() * 2);
    }
  }
  g.restore();
}
function tacCharTop(g, r, n, x, seed) {
  const wm = x.wmark || 0,
    ch = x.char || 0;
  if (wm < 0.16 && ch < 0.5) return;
  let sd = seed * 3571 + 11213;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const [rx, ry, rw, rh] = r,
    u = Math.min(rw, rh);
  g.save();
  g.beginPath();
  g.rect(rx, ry, rw, rh);
  g.clip();
  // 射水濕痕與積水反光（區分已射水冷卻 vs 乾燥焦炭）
  if (wm >= 0.16) {
    const np = Math.min(5, 1 + Math.floor(wm * 4));
    for (let i = 0; i < np; i++) {
      const px = rx + rw * (0.18 + 0.64 * rnd()),
        py = ry + rh * (0.18 + 0.64 * rnd()),
        prx = u * (0.12 + 0.16 * rnd()) * (0.6 + wm * 0.5),
        pry = prx * (0.55 + rnd() * 0.35);
      g.fillStyle = 'rgba(52,102,152,' + (wm * (ch > 0.25 ? 0.24 : 0.15)).toFixed(3) + ')';
      g.beginPath();
      g.ellipse(px, py, prx, pry, rnd() * 3, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(175,215,245,' + (wm * 0.26).toFixed(3) + ')';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(px - prx * 0.2, py - pry * 0.15, Math.min(prx, pry) * 0.55, 0.2, 1.6);
      g.stroke();
    }
  }
  g.restore();
}
// 門窗煙燻羽狀暈染（Soot Plumes）：從高焦炭房間的門洞與破窗向外噴吐的扇形煙燻
function tacSootPlumes(g, G, B, vf) {
  if (B.out || vf >= B.F) return;
  const L = B.L,
    t = G.t;
  g.save();
  // 室內門洞煙燻：往相鄰走廊或房間地面扇形滲出
  for (const a of L.N) {
    const xa = tacCel(B, vf, a.c),
      sc = Math.max(xa.char || 0, xa.bd ? xa.soot * 0.75 : 0);
    if (sc < 0.3) continue;
    for (const bc of tacNb(B, vf, a.c)) {
      const xb = tacCel(B, vf, bc);
      if ((xb.char || 0) >= sc - 0.1) continue;
      if (tacShut(B, vf, a.c, bc)) continue;
      const [mx, my] = tacDoorMid(G, a.c, bc),
        cb = G.ctr(bc),
        dx = cb[0] - mx,
        dy = cb[1] - my,
        dl = Math.hypot(dx, dy) || 1,
        ux = dx / dl,
        uy = dy / dl;
      const rad = t * (0.22 + sc * 0.22),
        gr = g.createRadialGradient(mx, my, 2, mx + ux * rad * 0.45, my + uy * rad * 0.45, rad);
      gr.addColorStop(0, 'rgba(10,10,10,' + Math.min(0.62, sc * 0.58).toFixed(3) + ')');
      gr.addColorStop(0.6, 'rgba(18,17,16,' + Math.min(0.32, sc * 0.3).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(18,17,16,0)');
      const rb = G.r(bc);
      g.save();
      g.beginPath();
      g.rect(rb[0], rb[1], rb[2], rb[3]);
      g.clip();
      g.fillStyle = gr;
      g.beginPath();
      g.arc(mx + ux * rad * 0.3, my + uy * rad * 0.3, rad, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  // 外牆破窗煙燻：窗戶外緣的深灰黑噴煙痕跡
  if (vf >= B.bf)
    for (const n of L.N) {
      if (!n.wins) continue;
      const x = tacCel(B, vf, n.c),
        sc = Math.max(x.char || 0, x.bd ? x.soot * 0.8 : 0);
      if (!x.v || sc < 0.25) continue;
      for (const w of n.wins) {
        const p = tacWinPt(G, n.c, w),
          dv = TAC_SDV[w],
          rad = t * (0.18 + sc * 0.2);
        const gr = g.createRadialGradient(p[0], p[1], 2, p[0] + dv[0] * rad * 0.55, p[1] + dv[1] * rad * 0.55, rad);
        gr.addColorStop(0, 'rgba(10,10,10,' + Math.min(0.65, sc * 0.6).toFixed(3) + ')');
        gr.addColorStop(0.55, 'rgba(22,20,19,' + Math.min(0.35, sc * 0.32).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(22,20,19,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(p[0] + dv[0] * rad * 0.45, p[1] + dv[1] * rad * 0.45, rad, 0, TAU);
        g.fill();
      }
    }
  g.restore();
}
// 1F 騎樓（Arcade）立面與柱列繪製
function tacArcadeDraw(g, G, B, vf) {
  if (B.out || vf !== B.bf || !B.L.arcade) return;
  const s = B.L.arcade,
    aw = Math.max(10, Math.min(18, G.t * 0.2));
  const rc =
    s === 'n'
      ? [G.bx, G.by - aw - 3, G.bw, aw]
      : s === 's'
        ? [G.bx, G.by + G.bh + 3, G.bw, aw]
        : s === 'w'
          ? [G.bx - aw - 3, G.by, aw, G.bh]
          : [G.bx + G.bw + 3, G.by, aw, G.bh];
  g.save();
  g.fillStyle = 'rgba(115,108,96,.36)';
  g.fillRect(rc[0], rc[1], rc[2], rc[3]);
  g.strokeStyle = 'rgba(195,188,172,.55)';
  g.lineWidth = 1.5;
  g.strokeRect(rc[0], rc[1], rc[2], rc[3]);
  // 騎樓柱列
  const hz = s === 'n' || s === 's',
    len = hz ? rc[2] : rc[3],
    nc = Math.max(3, Math.round(len / (G.t * 0.85)) + 1);
  g.fillStyle = '#bdb6a8';
  for (let i = 0; i < nc; i++) {
    const u = nc === 1 ? 0.5 : i / (nc - 1);
    const px = hz ? rc[0] + u * (rc[2] - 6) : s === 'w' ? rc[0] : rc[0] + rc[2] - 6;
    const py = hz ? (s === 'n' ? rc[1] : rc[1] + rc[3] - 6) : rc[1] + u * (rc[3] - 6);
    g.fillRect(px, py, 6, 6);
  }
  g.fillStyle = 'rgba(236,234,227,.68)';
  g.font = '600 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (hz) g.fillText('1F 騎樓', rc[0] + rc[2] / 2, rc[1] + rc[3] / 2);
  else {
    g.translate(rc[0] + rc[2] / 2, rc[1] + rc[3] / 2);
    g.rotate(-Math.PI / 2);
    g.fillText('1F 騎樓', 0, 0);
  }
  g.restore();
}
// 窗戶在某側的外牆位置
function tacWinPt(G, c, s) {
  const r = G.r(c);
  return s === 'n'
    ? [r[0] + r[2] / 2, r[1]]
    : s === 's'
      ? [r[0] + r[2] / 2, r[1] + r[3]]
      : s === 'e'
        ? [r[0] + r[2], r[1] + r[3] / 2]
        : [r[0], r[1] + r[3] / 2];
}
function tacSqPos(B, G, q, i) {
  const vf = TAC.vf;
  const at = (f, c) => {
    if (f < 0) {
      if (q.ty === 'ladder') return null;
      // 停車整裝：在自己車側的器材箱前
      if (typeof tacGearing === 'function' && tacGearing(B, q)) {
        const gp = tacGearCtr(q, tacPR(G.t));
        if (gp) return gp;
      }
      if (B.st.decon && q.task === 'decon') {
        const dg = tacDeconGeom(G, B);
        const actIds = typeof tacDeconAct === 'function' ? tacDeconAct(B) : B.dq ? [B.dq] : [];
        const ai = actIds.indexOf(q.u);
        if (ai >= 0 || (!actIds.length && !q.dqw)) {
          const cnt = Math.max(1, actIds.length);
          const off = cnt > 1 ? ((ai >= 0 ? ai : 0) - (cnt - 1) / 2) * (dg.hz ? dg.w * 0.28 : dg.h * 0.28) : 0;
          return dg.hz ? [dg.inX + off, dg.inY] : [dg.inX, dg.inY + off];
        }
        const ws = B.sq.filter((y) => y.task === 'decon' && !actIds.includes(y.u));
        const qi = Math.max(0, ws.indexOf(q));
        return [dg.entX + dg.qDirX * (12 + qi * 18), dg.entY + dg.qDirY * (12 + qi * 18)];
      }
      if (B.st.decon && q.task === 'station' && q.stn === 'decon') {
        const dg = tacDeconGeom(G, B);
        return [dg.opX, dg.opY];
      }
      if (
        (q.task === 'trans' || q.task === 'pitchlad') &&
        q.side === q.ws &&
        (q.lf === vf || vf === B.bf) &&
        q.lc !== undefined
      ) {
        const w = tacWinPt(G, q.lc, q.ws),
          dv = TAC_SDV[q.ws],
          dist = q.task === 'trans' ? 26 : 18;
        return [w[0] + dv[0] * dist + (dv[1] ? (i - 1) * 14 : 0), w[1] + dv[1] * dist + (dv[0] ? (i - 1) * 14 : 0)];
      }
      // 經由固定雙節梯／雲梯出入口登梯入室：站位於該梯窗口外側
      if (q.tf >= 0 && q.ent && q.ent.isLad && q.side === q.ent.side) {
        const w = tacWinPt(G, q.ent.c, q.ent.side),
          dv = TAC_SDV[q.ent.side];
        return [w[0] + dv[0] * 22 + (dv[1] ? (i - 1) * 10 : 0), w[1] + dv[1] * 22 + (dv[0] ? (i - 1) * 10 : 0)];
      }
      // 開放式露天場區：沿馬路直接步入最近邊界格，站位對齊該邊界外側
      if (q.tf >= 0 && q.ent && q.ent.free && q.side === q.ent.side) {
        const ed = tacEDoor(G, q.ent),
          dv = TAC_SDV[q.ent.side];
        return [ed[0] + dv[0] * 18 + (dv[1] ? (i - 1) * 8 : 0), ed[1] + dv[1] * 18 + (dv[0] ? (i - 1) * 8 : 0)];
      }
      // 屋外待命：站在自己的車旁（面向建物）；車在畫面外就站在該側道路末端
      const tp = TAC.tp && TAC.tp[q.u];
      if (tp && (q.task === 'idle' || q.task === 'hold' || q.task === 'sky') && !q.prev && !q.refill) {
        const s = q.tside || q.side,
          hz = s === 'n' || s === 's';
        const lane = s === 'n' ? G.by - 22 : s === 's' ? G.by + G.bh + 22 : s === 'w' ? G.bx - 22 : G.bx + G.bw + 22,
          o = ((i % 3) - 1) * 12;
        return hz ? [tp[0] + o, lane] : [lane, tp[1] + o];
      }
      return tacStage(G, q.side, i, B);
    }
    if (f !== vf) return null;
    const p = G.ctr(c),
      n = B.L.N[c],
      o = G.t * 0.2;
    return [
      p[0] + ((i % 3) - 1) * o,
      p[1] + (Math.floor(i / 3) % 2 ? o : -o * 0.3) + (n.ty === 'stair' ? -G.t * 0.2 : 0),
    ];
  };
  const p = at(q.f, q.c);
  if (!q.mt || (q.nf === q.f && q.nc === q.c)) return p;
  let n = at(q.nf, q.nc);
  // 經由固定梯窗口撤出時，終點對齊該窗口外側梯端
  if (
    q.f >= 0 &&
    q.nf < 0 &&
    q.f === vf &&
    typeof tacLadderOpenAt === 'function' &&
    !(q.f <= B.bf && B.ents.some((e) => e.c === q.c && tacEF(B, e) === q.f))
  ) {
    const ls = tacLadderOpenAt(B, q.f, q.c);
    if (ls.length) {
      const w = tacWinPt(G, q.c, ls[0].side),
        dv = TAC_SDV[ls[0].side];
      n = [w[0] + dv[0] * 24, w[1] + dv[1] * 24];
    }
  }
  const k0 = Math.min(1, q.mt / tacStepTime(B, q, [q.nf, q.nc])),
    k = k0 * k0 * (3 - 2 * k0); // 緩起緩停
  if (p && n) return [p[0] + (n[0] - p[0]) * k, p[1] + (n[1] - p[1]) * k];
  return p || n;
}
// 地板材質：木地板（臥室、客廳、辦公、病房）、磁磚（廚房、浴室）、水泥（倉庫、廠區、走廊、賣場）
function tacFloorPat(g, r, n, kd) {
  const k = n.ty === 'hall' ? 'hall' : n.ty === 'stair' ? '' : kd || n.kind;
  if (!k) return;
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  g.lineWidth = 1;
  if (
    k === 'bed' ||
    k === 'living' ||
    k === 'office' ||
    k === 'ward' ||
    k === 'shop' ||
    k === 'care' ||
    k === 'bunk' ||
    k === 'shrine' ||
    k === 'clinic' ||
    k === 'act'
  ) {
    g.strokeStyle = 'rgba(120,90,60,.22)';
    const hz = r[2] >= r[3];
    for (let a = 7; a < (hz ? r[3] : r[2]); a += 7) {
      g.beginPath();
      if (hz) {
        g.moveTo(r[0], r[1] + a);
        g.lineTo(r[0] + r[2], r[1] + a);
      } else {
        g.moveTo(r[0] + a, r[1]);
        g.lineTo(r[0] + a, r[1] + r[3]);
      }
      g.stroke();
    }
  } else if (k === 'kitchen' || k === 'bath' || k === 'lobby' || k === 'nurse') {
    g.strokeStyle = 'rgba(200,210,220,.12)';
    for (let a = 10; a < r[2]; a += 10) {
      g.beginPath();
      g.moveTo(r[0] + a, r[1]);
      g.lineTo(r[0] + a, r[1] + r[3]);
      g.stroke();
    }
    for (let a = 10; a < r[3]; a += 10) {
      g.beginPath();
      g.moveTo(r[0], r[1] + a);
      g.lineTo(r[0] + r[2], r[1] + a);
      g.stroke();
    }
  } else {
    g.fillStyle = 'rgba(255,255,255,.04)';
    for (let k2 = 0; k2 < 18; k2++) {
      const a = ((n.c * 31 + k2 * 17) % 97) / 97,
        b = ((n.c * 13 + k2 * 29) % 89) / 89;
      g.fillRect(r[0] + a * r[2], r[1] + b * r[3], 2, 2);
    }
  }
  g.restore();
}

function tacDoorMid(G, a, b) {
  const ra = G.r(a),
    rb = G.r(b);
  return [
    (Math.max(ra[0], rb[0]) + Math.min(ra[0] + ra[2], rb[0] + rb[2])) / 2,
    (Math.max(ra[1], rb[1]) + Math.min(ra[1] + ra[3], rb[1] + rb[3])) / 2,
  ];
}
// 屋外水帶：車 → 垂直拉到牆外通道 → 沿通道（轉角處轉彎）→ 入口門外 → 門口；o 為並排錯開量
function tacHoseOut(B, G, ts, tp, es, d, o, lead) {
  const lane = (s) =>
    s === 'n' ? G.by - 16 - o : s === 's' ? G.by + G.bh + 16 + o : s === 'w' ? G.bx - 16 - o : G.bx + G.bw + 16 + o;
  const hz = (s) => s === 'n' || s === 's',
    pts = [[tp[0], tp[1]]];
  const anchor = lead && (lead[0] !== tp[0] || lead[1] !== tp[1]) ? lead : tp;
  if (anchor !== tp) pts.push([anchor[0], anchor[1]]);
  const onLane = (s, p) => (hz(s) ? [p[0], lane(s)] : [lane(s), p[1]]);
  pts.push(onLane(ts, anchor));
  let cur = ts;
  const turn = (to) => {
    const c = hz(cur) ? [lane(to), lane(cur)] : [lane(cur), lane(to)];
    pts.push(c);
    cur = to;
  };
  if (ts !== es) {
    if (tacOpp(ts, es)) {
      const via = hz(ts) ? (B.sd.e.road || !B.sd.w.road ? 'e' : 'w') : B.sd.s.road || !B.sd.n.road ? 's' : 'n';
      turn(via);
    }
    turn(es);
  }
  const dd = hz(es) ? [d[0] + o * 0.6, d[1]] : [d[0], d[1] + o * 0.6];
  pts.push(onLane(es, dd));
  pts.push(dd);
  return pts;
}
const tacPfCol = (pf, a) =>
  (pf >= 0.7 ? 'rgba(125,179,232,' : pf >= 0.4 ? 'rgba(233,161,59,' : 'rgba(226,86,79,') + a + ')';
