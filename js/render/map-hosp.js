// 大地圖的醫院俯視圖：依到院交接流程配置急診車道、雨遮、急診大廳（掀開屋頂）、救護車暫停區，以及中低倍率的交接圖示
// 流程與行車路線在 map-hosp-flow.js；這裡只負責畫
'use strict';

/** 畫面專用的急診量能快照（不能共用模擬的快取，否則看不看地圖會影響結果） */
let hospSnap = /** @type {any} */ (null);
let hospSnapT = -1;
let hospSnapS = /** @type {any} */ (null);
function hospLoad(hi) {
  if (!hospSnap || hospSnapS !== S || Math.abs(S.t - hospSnapT) >= 1) {
    hospSnap = emocSnapshot();
    hospSnapT = S.t;
    hospSnapS = S;
  }
  return (
    hospSnap.hospitals[hi] || { tier: 'basic', resusCap: 1, resusUsed: 0, edPct: 50, edBeds: 12, status: 'normal' }
  );
}

/** 急診大廳隔間（公尺）：上排候診區、檢傷站、急救室；下排觀察床與醫護站（左端是簽紀錄表的櫃檯） @param {ReturnType<typeof hospLay>} L @param {any} E 量能 */
function hospRooms(L, E) {
  const h = L.hall,
    psy = E.tier === 'psych',
    rw = 4.6,
    resus = [],
    beds = [];
  const nR = E.resusCap;
  for (let i = 0; i < nR; i++) resus.push({ x: h.x + h.w - (i + 1) * rw + 1.3, y: h.y + 0.9, w: 1.7, h: 2.6, up: 1 });
  // 上排放不下急診醫局的小院區：右下角讓給醫局（hospOfficeBox），醫護站往右挪一點，左邊多排一張床
  const low = !psy && h.x + h.w - nR * rw - L.door - 4.1 < 3;
  const bh = 3,
    by = h.y + h.h - bh,
    stW = Math.min(8, h.w * 0.27),
    stX = h.x + (h.w - stW) / 2 + (low ? 0.8 : 0);
  for (let x = h.x + 0.4; x + 2.3 < h.x + h.w; x += 2.5)
    if (x + 2.3 < stX - 0.6 || (!low && x > stX + stW + 0.6))
      beds.push({ x: x + 0.35, y: by + 0.4, w: 1.5, h: 2.4, up: 0 });
  return {
    psy,
    low,
    back: /** @type {any[]} */ ([]),
    lanes: /** @type {number[][] | null} */ (null),
    rw,
    rh: 4,
    resus,
    beds,
    bh,
    by,
    st: { x: stX, y: by - 0.2, w: stW, h: bh - 0.4 },
    sign: { x: stX + 1, y: by - 1 },
    // 檢傷桌、推床停的位置；精神專科要先過門禁，所以往內移
    desk: { x: L.door + (psy ? 3.9 : 1.1), y: h.y + 1.9 },
    tri: { x: L.door + (psy ? 0 : -0.4), y: h.y + (psy ? HOSP_GATE_H + 1.3 : 2.8) },
  };
}

/** 院區畫筆：座標與尺寸都用公尺 @param {any} H @param {number} c */
function hospPen(H, c) {
  const m = c / 20,
    ox = H.p[0] * c,
    oy = H.p[1] * c;
  const X = (/** @type {number} */ x) => ox + x * m,
    Y = (/** @type {number} */ y) => oy + y * m;
  return {
    m,
    X,
    Y,
    det: c >= 48,
    R(x, y, w, h, col) {
      ctx.fillStyle = col;
      ctx.fillRect(X(x), Y(y), w * m, h * m);
    },
    /** 字高 size 公尺；縮到看不清楚就不畫 */
    T(str, x, y, size, col, w = 700) {
      if (size * m < 5.5) return;
      ctx.fillStyle = col;
      ctx.font = w + ' ' + size * m + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(str, X(x), Y(y));
    },
    /** 自訂畫法的人：以身體中心為原點、面向 +x */
    fig(x, y, a, fn) {
      if (c < 40) return;
      ctx.save();
      ctx.translate(X(x), Y(y));
      ctx.rotate(a);
      ctx.scale(m * 0.135, m * 0.135);
      fn(ctx, 3.1, S.t);
      ctx.restore();
    },
    staff(x, y, a, role, id, o) {
      this.fig(x, y, a, (g, r, t) => hospStaffBody(g, r, role, id, { t, ...o }));
    },
    man(x, y, a, body, head, it = '') {
      if (c < 40) return;
      ctx.save();
      ctx.translate(X(x), Y(y));
      ctx.scale(m * 0.135, m * 0.135);
      tacStnMan(ctx, 0, 0, a, body, head, it, S.t);
      ctx.restore();
    },
  };
}
/** @typedef {ReturnType<typeof hospPen>} HospPen */
/** @typedef {ReturnType<typeof hospLay>} HospLay */

/** 病床（頭朝牆） @param {HospPen} G @param {any} b @param {boolean} on @param {string} sheet */
function hospBed(G, b, on, sheet) {
  G.R(b.x, b.y, b.w, b.h, '#94a3b8');
  G.R(b.x + 0.12, b.y + 0.12, b.w - 0.24, b.h - 0.24, '#f1f5f9');
  const hy = b.up ? b.y + 0.2 : b.y + b.h - 0.75;
  G.R(b.x + 0.3, hy, b.w - 0.6, 0.55, '#dbe4ee');
  if (!on) return;
  G.R(b.x + 0.2, b.up ? b.y + 0.95 : b.y + 0.2, b.w - 0.4, b.h - 1.2, sheet);
  G.R(b.x + b.w / 2 - 0.28, hy, 0.56, 0.52, '#d9a77f');
}

/** 鋪面、車道標線與右側救護車暫停區 @param {HospPen} G @param {HospLay} L */
function hospGround(G, L, hi) {
  const { W, D, side } = L;
  G.R(0, 0, W, D, '#2b3036');
  G.R(0, 0, W, 0.7, '#24402f');
  // 車道：外側往左離院、內側往右進站
  G.R(0, 0.7, W - 0.6, 7.9, '#1c2025');
  G.R(side, 0.7, W - side - 0.6, D - 1.3, '#1c2025');
  for (let x = 1; x < side; x += 2.4) G.R(x, 4.3, 1.2, 0.14, 'rgba(236,236,228,.5)');
  const arrow = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ d) => {
    ctx.fillStyle = 'rgba(236,236,228,.5)';
    ctx.beginPath();
    ctx.moveTo(G.X(x + d), G.Y(y));
    ctx.lineTo(G.X(x - d * 0.4), G.Y(y - 0.5));
    ctx.lineTo(G.X(x - d * 0.4), G.Y(y + 0.5));
    ctx.fill();
  };
  for (let x = 4; x < side; x += 12) {
    arrow(x, L.laneOut, -1);
    arrow(x + 5, L.laneIn, 1);
  }
  for (const y of L.bays.concat(L.bays[L.bays.length - 1] + 3.2))
    G.R(L.bayX - 3.3, y - 1.66, 6.6, 0.12, 'rgba(250,204,21,.55)');
  G.T('救護車暫停', L.bayX, 8.7, 1.1, 'rgba(250,204,21,.8)', 600);
  // 綠帶的行道樹
  for (let x = 2; x < W - 1; x += 4.6) {
    ctx.fillStyle = '#2f6b45';
    ctx.beginPath();
    ctx.arc(G.X(x), G.Y(0.35), 0.75 * G.m, 0, TAU);
    ctx.fill();
  }
  // 剩的空間停一般車
  const dc = hospDocCar(hi);
  for (let y = L.bays[L.bays.length - 1] + 3.6, k = 0; y + 1.2 < D - 0.6; y += 2.8, k++) {
    // 第一格留給 Doctor Car
    if (!k && dc) {
      G.R(L.bayX - 2.8, y - 1.25, 5.6, 0.12, '#be185d');
      G.R(L.bayX - 2.8, y + 1.15, 5.6, 0.12, '#be185d');
      if (dc === 1) hospDocCarVeh(G, L.bayX, y);
      else G.T('Doctor Car 出勤', L.bayX, y, 0.8, '#f472b6');
      continue;
    }
    siteTruck(G.X(L.bayX), G.Y(y), Math.PI, 4.4 * G.m, 1.8 * G.m, ['#4b5563', '#64748b', '#57534e'][k % 3], null);
  }
}

/** 急診後方的醫療大樓屋頂（院區夠深才有） @param {HospPen} G @param {HospLay} L @param {any} E */
function hospMain(G, L, E) {
  const x = 0.8,
    y = L.hall.y + L.hall.h + 0.3,
    w = L.hall.w,
    h = L.D - y - 0.6;
  if (h < 4) return;
  G.R(x + 0.5, y + 0.6, w, h, 'rgba(0,0,0,.35)');
  G.R(x, y, w, h, '#aab4bd');
  G.R(x + 0.5, y + 0.5, w - 1, h - 1, '#c9d1d8');
  // 屋頂紅十字、空調機組與電梯機房
  const s = Math.min(6, h * 0.45),
    cx = x + w * 0.2,
    cy = y + h / 2;
  G.R(cx - s / 2, cy - s * 0.17, s, s * 0.34, '#c8332c');
  G.R(cx - s * 0.17, cy - s / 2, s * 0.34, s, '#c8332c');
  for (let i = 0; i < 4; i++) {
    G.R(x + w * 0.4 + i * 2.6, y + 1.6, 1.9, 1.5, '#8996a2');
    G.R(x + w * 0.4 + i * 2.6 + 0.3, y + 1.9, 1.3, 0.9, '#5c6873');
  }
  G.R(x + w * 0.42, y + h - 5, 5, 3.4, '#98a4af');
  G.R(x + w * 0.42 + 0.5, y + h - 4.5, 4, 2.4, '#b4bec7');
  // 採光罩與太陽能板
  G.R(x + w * 0.4, y + 4.2, 6.5, 1.8, '#6f9fb8');
  for (let i = 0; i < 4; i++) G.R(x + w * 0.4 + 0.15 + i * 1.6, y + 4.35, 1.4, 1.5, '#a5cde0');
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < Math.floor((w * 0.32) / 2.1); i++) G.R(x + 1.2 + i * 2.1, y + h - 3.1 + r * 1.2, 1.9, 1, i % 2 ? '#27496d' : '#2c5380'); // prettier-ignore
  if (E.tier !== 'heavy') return;
  // 重度級醫院才有直升機坪
  const hx = G.X(x + w * 0.82),
    hy = G.Y(cy),
    hr = Math.min(5.2, h * 0.36, w * 0.155) * G.m;
  ctx.fillStyle = '#4a4e54';
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#f0d060';
  ctx.lineWidth = Math.max(1, 0.3 * G.m);
  ctx.beginPath();
  ctx.arc(hx, hy, hr * 0.8, 0, TAU);
  ctx.stroke();
  G.T('H', x + w * 0.82, cy + 0.2, Math.min(5.2, h * 0.36, w * 0.155), '#fff');
}

/** 急診大廳：掀開屋頂看得到檢傷站、急救室、觀察床與醫護站 @param {HospPen} G @param {HospLay} L @param {any} E @param {ReturnType<typeof hospRooms>} Q @param {Map<any, { c: number } | false>} occ 各床是誰 */
function hospHall(G, L, E, Q, occ) {
  const h = L.hall,
    wall = '#6b7a88';
  G.R(h.x - 0.35, h.y - 0.35, h.w + 0.7, h.h + 0.7, wall);
  G.R(h.x, h.y, h.w, h.h, '#cfd8dd');
  G.R(h.x, L.walk - 0.9, h.w, 1.9, '#dde5e9');
  hospHallDeco(G, L, Q);
  // 自動門（精神專科是鐵門，見 hospPsyGate）
  if (!Q.psy) G.R(L.door - 1.6, h.y - 0.4, 3.2, 0.5, '#7dd3fc');
  // 候診區
  const wx = h.x + 3.4,
    wn = Math.floor((L.door - (Q.psy ? 4 : 3.2) - wx) / 1.1);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < wn; i++) {
      G.R(wx + i * 1.1, h.y + 1.1 + r * 1.7, 0.85, 0.8, '#5b8fb0');
      if (hsh(i * 7 + r * 31 + L.W, 17) < E.edPct / 150)
        G.man(wx + i * 1.1 + 0.42, h.y + 1.5 + r * 1.7, Math.PI / 2, ['#475569', '#7c5a4a', '#4d7c5b'][(i + r) % 3], '#3b2f2a', 'sit'); // prettier-ignore
    }
  // 檢傷站
  const dk = Q.desk;
  G.R(dk.x, dk.y, 2.4, 0.9, '#e9a13b');
  G.R(dk.x + 0.6, dk.y + 0.2, 0.7, 0.45, '#1f2937');
  G.staff(dk.x + 1.2, dk.y - 0.6, Math.PI / 2, 'nurse', L.W + 1, { pose: 'hands' });
  G.T('檢傷', dk.x + 1.2, dk.y - 1.35, 0.9, '#8a5a12');
  // 急救室（精神專科為保護室）
  Q.resus.forEach((b, i) => {
    const rx = h.x + h.w - (i + 1) * Q.rw;
    G.R(rx, h.y, Q.rw, Q.rh, Q.psy ? '#e6dff0' : '#f3dcd9');
    G.R(rx, h.y, 0.2, Q.rh, wall);
    G.R(rx + Q.rw * 0.5, h.y + Q.rh, Q.rw * 0.5, 0.2, wall);
    hospBed(G, b, !!occ.get(b), '#f3b4ae');
    G.R(rx + Q.rw - 0.9, h.y + 1, 0.5, 0.9, '#334155');
    if (occ.get(b)) {
      // 急救中：床的兩側都有人，監視器有波形
      const sway = Math.sin(S.t * 5 + i) * 0.08;
      G.staff(rx + 3.6, h.y + 2.4 + sway, Math.PI, 'scrub', i + 2, { pose: 'aid' });
      G.staff(rx + 0.8, h.y + 1.9 - sway, 0, 'nurse', i * 3 + 3, { pose: 'hands' });
      G.R(rx + Q.rw - 0.85, h.y + 1.1 + ((S.t * 0.8) % 0.6), 0.4, 0.1, '#4ade80');
    }
    G.T(Q.psy ? '保護室' : '急救室', rx + Q.rw / 2 + 0.2, h.y + Q.rh + 0.9, 0.9, '#a03a33');
  });
  // 觀察床與隔簾
  Q.beds.forEach((b) => {
    G.R(b.x - 0.45, Q.by + 0.2, 0.12, Q.bh - 0.2, '#7fb5a8');
    hospBed(G, b, !!occ.get(b), '#bcd3ec');
  });
  // 醫護站：左端是簽紀錄表的位置
  const s = Q.st;
  G.R(s.x, s.y, s.w, 0.7, '#8b6b4c');
  G.R(s.x, s.y, 0.7, s.h, '#8b6b4c');
  G.R(s.x + s.w - 0.7, s.y, 0.7, s.h, '#8b6b4c');
  G.R(s.x + 0.7, s.y + 0.1, 0.7, 0.5, '#fafaf5');
  for (let i = 0; i < 2; i++) {
    G.R(s.x + 2.2 + i * 2, s.y + 0.1, 1, 0.45, '#1f2937');
    G.staff(s.x + 2.7 + i * 2, s.y + 1.3, -Math.PI / 2, 'nurse', i + 4, { pose: 'hands' });
  }
  G.T('醫護站', s.x + s.w / 2, s.y + s.h - 0.2, 0.9, '#475569');
}

/** 雨遮：半透明，看得到底下的車 @param {HospPen} G @param {HospLay} L @param {boolean} psy */
function hospCanopy(G, L, psy) {
  const n = Math.min(L.slots.length, L.W > 45 ? 3 : 2),
    x1 = L.slots[0] + 3.6,
    x0 = Math.max(0.8, L.slots[n - 1] - 3.6);
  G.R(x0, 4.5, x1 - x0, 4, 'rgba(226,236,244,.16)');
  G.R(x0, 4.5, x1 - x0, 0.3, '#c8332c');
  for (let x = x0; x <= x1; x += (x1 - x0) / 4) G.R(x - 0.15, 4.5, 0.3, 0.6, '#e5e7eb');
  G.T(psy ? '精神急診' : '急診 EMERGENCY', (x0 + x1) / 2, 1.45, 1.1, '#ff8a80');
}

/** 清消：車尾噴消毒水霧 @param {any} u @param {number} vl @param {number} vw */
function hospSpray(u, vl, vw) {
  for (let k = 0; k < 3; k++) {
    const q = (S.t * 1.6 + k / 3 + u.id * 0.2) % 1;
    ctx.fillStyle = 'rgba(186,230,253,' + (0.55 * (1 - q)).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(-vl / 2 + q * vl * 0.25, vw * 0.2 - q * vw * 0.15, 1 + q * 2.5, 0, TAU);
    ctx.fill();
  }
}

/** 流程圖示：圓底一個字，外圈是這一步的進度；放大時旁邊寫全名 @param {number} x @param {number} y @param {{ p: number, s: readonly any[] }} st @param {number} r @param {boolean} full */
function hospTag(x, y, st, r, full) {
  const s = st.s;
  ctx.textBaseline = 'middle';
  if (full) {
    ctx.font = '600 10px ' + FONT;
    const w = ctx.measureText(s[2]).width;
    ctx.fillStyle = 'rgba(10,10,9,.8)';
    rr(x - 2, y - r, w + r + 9, r * 2, 4);
    ctx.fill();
    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.fillText(s[2], x + r + 3, y + 0.5);
  }
  ctx.fillStyle = s[3];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  ctx.stroke();
  if (s[0] !== 'clean') {
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * st.p);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = '700 ' + (r * 1.2).toFixed(1) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(s[1], x, y + 0.5);
}

/** 中低倍率：醫院方塊上方一排圓圖示，一台車一個，看得出各走到哪一步 @param {number} c */
function hospIcons(c) {
  if (c < 9) return;
  const r = Math.max(5.5, Math.min(8, c * 0.32));
  HOSP.forEach((H, hi) => {
    const L = S.units.filter((u) => HOSP_AT.has(u.id) && HOSP_AT.get(u.id).hi === hi),
      n = Math.min(5, L.length),
      cx = (H.p[0] + (H.w || 1) / 2) * c,
      y = H.p[1] * c - r - 3;
    for (let i = 0; i < n; i++) hospTag(cx + (i - (n - 1) / 2) * (r * 2 + 3), y, hospStage(L[i]), r, false);
    if (L.length > n) {
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 10px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('+' + (L.length - n), cx + (n / 2) * (r * 2 + 3) + 2, y);
    }
  });
}

/** 推床或醫院的床（a 為腳的方向） @param {any} G @param {CanvasRenderingContext2D} g @param {{ x: number, y: number, a: number, pat: any }} s @param {boolean} crit @param {string} [body] 床架顏色 */
function hospCot(G, g, s, crit, body = '#64748b') {
  const m = G.m;
  g.save();
  g.translate(G.X(s.x), G.Y(s.y));
  g.rotate(s.a);
  g.scale(m, m);
  g.fillStyle = body;
  g.fillRect(-1.05, -0.36, 2.1, 0.72);
  g.fillStyle = s.pat ? '#f8fafc' : '#cbd5e1';
  g.fillRect(-0.95, -0.28, 1.9, 0.56);
  g.restore();
  if (s.pat) hospPatient(G, g, s, crit);
}

/** 躺著的病人 @param {any} G @param {CanvasRenderingContext2D} g @param {{ x: number, y: number, a: number }} s @param {boolean} crit */
function hospPatient(G, g, s, crit) {
  g.save();
  g.translate(G.X(s.x), G.Y(s.y));
  g.rotate(s.a);
  g.scale(G.m, G.m);
  g.fillStyle = crit ? '#f3b4ae' : '#bcd3ec';
  g.fillRect(-0.45, -0.26, 1.3, 0.52);
  g.fillStyle = '#d9a77f';
  g.beginPath();
  g.arc(-0.68, 0, 0.24, 0, TAU);
  g.fill();
  g.restore();
}

/** 推床與組員（大地圖） @param {HospPen} G @param {any} u @param {ReturnType<typeof hospCrew>} w */
function hospCrewDraw(G, u, w) {
  if (w.st) hospCot(G, ctx, w.st, hospCrit(u));
  w.man.forEach((q, i) => hospEmsMan(G, u, q, i, w.mv && !(i && w.solo), !!w.st && !w.solo));
}

/** 救護車後門開多大 @param {{ k: string, p: number }} s */
function hospDoor(s) {
  if (s.k === 'off') return Math.min(1, s.p * 5);
  if (s.k === 'tri' || s.k === 'clean') return 1;
  if (s.k === 'doc') return Math.max(0, 1 - s.p * 5);
  return s.k === 'end' && s.p > 0.7 ? 1 : 0;
}

/** 醫院俯視圖 @param {any} H @param {number} c @param {Set<number>} [hospDrawnU] */
function hospSite(H, c, hospDrawnU) {
  hospTick();
  const hi = HOSP.indexOf(H),
    G = hospPen(H, c),
    L = hospLay(H),
    E = hospLoad(hi),
    Q = hospRooms(L, E);
  hospGround(G, L, hi);
  hospMain(G, L, E);
  const veh = (/** @type {any} */ u, /** @type {any} */ p, /** @type {number} */ door, road = 0) => {
    if (hospDrawnU) hospDrawnU.add(u.id);
    // 中倍率的路上車輛畫得比實際大：進出院區時大小漸變銜接
    const D = tacVehDim(u.code, G.m, 0, u, true),
      D1 = gateRoadDim(u, c),
      k = Math.max(0, Math.min(1, road)),
      vl = D[0] + (D1[0] - D[0]) * k,
      vw = D[1] + (D1[1] - D[1]) * k;
    ctx.save();
    ctx.translate(G.X(p.x), G.Y(p.y));
    ctx.rotate(p.hd);
    tacVeh(ctx, u, S.t, vl, vw, p.mv ? 0.75 : 0);
    if (door > 0) tacAmbDoors(ctx, u, vl, vw, door, 'all');
    if (u.st === 'clean' && G.det) hospSpray(u, vl, vw);
    ctx.restore();
  };
  const list = [];
  for (const u of S.units) {
    const a = HOSP_AT.get(u.id);
    if (!a || a.hi !== hi) continue;
    const s = hospStage(u),
      p = hospCar(u, a, L, s);
    if (p) list.push({ u, a, s, p });
  }
  hospHall(G, L, E, Q, hospOccupy(Q, E, hi, list));
  for (const { u, p, s } of list) veh(u, p, hospDoor(s), s.k === 'arr' ? 1 - p.x / 12 : 0);
  for (const [id, o] of HOSP_OUT) {
    const u = o.hi === hi ? findUnit(id) : null;
    if (!u) continue;
    const p = hospCarOut(o, L);
    veh(u, p, 0, p.x < 0 ? 1 : 1 - p.x / 12);
  }
  hospOffice(G, L, Q, hi, S.t);
  hospMoves(G, L, Q, hi, null);
  hospWalkIn(G, L, Q, hi, S.t);
  const near = [];
  const crews = [];
  for (const { u, a, s, p } of list) {
    if (s.k === 'clean' || s.k === 'arr') continue;
    const w = hospCrew(u, a, p, L, Q, s);
    crews.push(/** @type {const} */ ([u, w]));
    for (const q of w.man) near.push([q.x, q.y]);
  }
  if (Q.psy) hospPsyGate(G, L, near);
  for (const [u, w] of crews) hospCrewDraw(G, u, w);
  hospCanopy(G, L, Q.psy);
  // 車道上的標籤放在車子上方，暫停格的放在車子下方的空隙，不蓋住車和急救室
  for (const { p, s } of list) {
    const bay = p.x > L.side + 3,
      full = c >= 110,
      r = c >= 48 ? 7 : 5;
    hospTag(G.X(bay && !full ? p.x - 4 : p.x - 1.5), G.Y(p.y + (bay ? (full ? 1.72 : 0) : -2.9)), s, r, full);
  }

  // 名稱與急診使用率
  const lb = H.n + '　急診 ' + E.edPct + '%';
  ctx.font = '600 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(lb).width + 12,
    cx = G.X(L.W / 2);
  ctx.fillStyle = 'rgba(10,10,9,.82)';
  rr(cx - tw / 2, G.Y(0) - 18, tw, 16, 3);
  ctx.fill();
  ctx.fillStyle = E.status === 'full' ? '#ff9a8a' : E.status === 'busy' ? '#fbbf6a' : '#cfe2f5';
  ctx.fillText(lb, cx, G.Y(0) - 9.5);
}
