// 急診內部畫面的繪製：救護車道與暫停格、急診大廳、後排觀察床、專科空間、交接中的組員與對話
// 交接進度與大地圖同一套（map-hosp-flow.js），畫面只讀不寫
'use strict';

/** 畫筆：座標與尺寸都用公尺 @param {CanvasRenderingContext2D} g @param {number} m @param {number} t @returns {any} */
function hospvPen(g, m, t) {
  return {
    m,
    X: (x) => x * m,
    Y: (y) => y * m,
    R(x, y, w, h, col) {
      g.fillStyle = col;
      g.fillRect(x * m, y * m, w * m, h * m);
    },
    T(str, x, y, size, col, w = 700) {
      g.fillStyle = col;
      g.font = w + ' ' + Math.max(7.5, size * m) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(str, x * m, y * m);
    },
    man(x, y, a, body, head, it = '') {
      g.save();
      g.translate(x * m, y * m);
      g.scale(m * 0.15, m * 0.15);
      tacStnMan(g, 0, 0, a, body, head, it, t);
      g.restore();
    },
  };
}

/** 專科空間的擺設 @param {any} G @param {string} n 名稱 @param {number} x @param {number} y @param {number} w @param {any} E 量能 @param {Record<string, number>} on 各處正在處置的人數 @param {number} t */
function hospvRoom(G, n, x, y, w, E, on, t) {
  const cx = x + w / 2,
    cy = y + 3,
    sw = Math.sin(t * 2.4) * 0.1;
  const busy = n === '電腦斷層' ? on.ct : n === '心導管室' ? on.cath : n === '手術室' ? on.or : 0;
  // 使用中：門口的紅燈亮
  if (n === '電腦斷層' || n === '心導管室' || n === '手術室') {
    G.R(x + 0.4, y + 0.3, 3.2, 1.2, busy ? '#dc2626' : '#94a3b8');
    G.T(busy ? '使用中' : '待命', x + 2, y + 0.94, 0.6, '#fff', 600);
  }
  if (n === '電腦斷層' || n === '心導管室' || n === 'X光室') {
    G.R(cx - 2.6, cy - 0.5, 5.2, 1, '#e2e8f0');
    G.R(cx - 2.4, cy - 0.35, 0.9, 0.7, '#f8fafc');
    if (busy) {
      const s = n === '電腦斷層' ? (Math.sin(t * 0.8) + 1) * 0.5 : 0;
      G.R(cx - 1.5 + s, cy - 0.35, 2, 0.7, '#f3b4ae');
      G.R(cx - 2.1 + s, cy - 0.25, 0.5, 0.5, '#d9a77f');
    }
    if (n === '電腦斷層') {
      G.R(cx + 0.2, cy - 1.7, 1.4, 3.4, '#f8fafc');
      G.R(cx + 0.2, cy - 0.7, 1.4, 1.4, '#334155');
    } else if (n === '心導管室') {
      G.R(cx - 1.4, cy - 1.6, 1.2, 1, '#64748b');
      G.R(cx - 1.4, cy + 0.6, 1.2, 1, '#64748b');
      G.R(cx - 1, cy - 1.6, 0.35, 3.2, '#94a3b8');
      G.R(cx + 0.6, cy - 2.1, 2.4, 0.6, '#1e293b');
      if (busy) {
        G.R(cx + 0.8, cy - 1.95, 0.4 + ((t * 0.9) % 1.6), 0.12, '#4ade80');
        G.man(cx + 0.7, cy + 1.2 + sw, -Math.PI / 2, '#2f7d8c', '#5eaaa0');
        G.man(cx + 2, cy + 1.2 - sw, -Math.PI / 2, '#2f7d8c', '#5eaaa0');
      }
    } else G.R(cx - 0.4, cy - 1.7, 1.1, 1.1, '#64748b');
    G.man(x + 1.2, cy + 1.6, 0, '#94a3b8', '#3b2f2a');
  } else if (n === '手術室') {
    const k = E.orCap || 1;
    for (let i = 0; i < k; i++) {
      const ox = k > 1 ? x + w * (0.3 + i * 0.42) : cx,
        use = i < on.or;
      G.R(ox - 1.4, cy - 0.3, 2.8, 1, use ? '#5eaaa0' : '#cbd5e1');
      G.R(ox - 0.5, cy - 1.5, 1, 0.6, use ? '#fde68a' : '#94a3b8');
      if (!use) continue;
      // 開刀中：無影燈亮，兩側是主刀、助手，床頭是麻醉
      G.R(ox - 0.35, cy - 0.1, 0.7, 0.6, '#fef9c3');
      G.R(ox - 1.3, cy - 0.05, 0.5, 0.5, '#d9a77f');
      G.man(ox + sw, cy - 0.75, Math.PI / 2, '#2f7d8c', '#5eaaa0');
      G.man(ox + 0.5 - sw, cy + 1.2, -Math.PI / 2, '#2f7d8c', '#5eaaa0');
      G.man(ox - 1.9, cy + 0.25, 0, '#6d4fc2', '#5eaaa0');
    }
  } else if (n === '加護病房') {
    const k = Math.floor((w - 0.6) / 2.4);
    for (let i = 0; i < k; i++) {
      const bx = x + 0.6 + i * 2.4;
      hospBed(G, { x: bx, y: y + 0.6, w: 1.4, h: 2.3, up: 1 }, i < on.icu, '#f3b4ae');
      G.R(bx + 1.5, y + 0.7, 0.4, 0.7, '#334155');
      if (i < on.icu) G.R(bx + 1.55, y + 0.8 + ((t * 0.7 + i * 0.3) % 0.5), 0.3, 0.08, '#4ade80');
    }
    G.man(x + 1.5 + ((Math.sin(t * 0.3) + 1) / 2) * (w - 3), y + 3.9, 0, '#5dcaa5', '#3b2f2a', 'clip');
  } else if (n === '藥局') {
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 5; k++) G.R(x + 1 + k * 1.3, y + 0.6 + i * 1.1, 1.1, 0.6, ['#86b6a4', '#d9b26a', '#b9a3cf'][(i + k) % 3]); // prettier-ignore
    G.R(x + 0.8, y + 4.1, w - 1.6, 0.6, '#8b6b4c');
    G.man(cx, y + 3.5, Math.PI / 2, '#f8fafc', '#3b2f2a');
  } else if (n === '注射室') {
    for (let i = 0; i < 4; i++) {
      G.R(x + 1.2 + i * 2.5, y + 1.2, 1.5, 1.6, '#5b8fb0');
      G.R(x + 2.9 + i * 2.5, y + 0.9, 0.25, 0.9, '#94a3b8');
    }
    G.man(x + 1.95, y + 2, Math.PI / 2, '#7c5a4a', '#3b2f2a');
    G.man(x + 6.9, y + 2, Math.PI / 2, '#475569', '#8b8f94');
  } else if (n === '會談室') {
    G.R(x + 1.2, y + 0.8, 1.3, 3.2, '#7fa38f');
    G.R(x + w - 2.6, y + 1.5, 1.3, 1.6, '#7fa38f');
    G.R(cx - 0.9, y + 1.6, 1.8, 1.4, '#a9835c');
    G.man(x + 1.9, y + 2.4, 0, '#7c5a4a', '#3b2f2a');
    G.man(x + w - 2, y + 2.3, Math.PI, '#f8fafc', '#3b2f2a');
  } else {
    // 活動室：乒乓球桌
    G.R(cx - 2.2, cy - 1.2, 4.4, 2.4, '#2f7d5c');
    G.R(cx - 0.06, cy - 1.4, 0.12, 2.8, '#f8fafc');
    G.man(cx - 3, cy, 0, '#475569', '#3b2f2a');
    G.man(cx + 3, cy + 0.4, Math.PI, '#4d7c5b', '#3b2f2a');
  }
}

/** 車子在畫面上的位置（公尺）：左側進站，移車時由右端繞進上方暫停格（車頭朝左，方便離開） */
function hospvCar(a, L, s) {
  const slot = a.slot >= 0 ? [L.slots[a.slot], L.laneIn] : null,
    bay = a.bay >= 0 ? [L.bays[a.bay], L.laneOut] : null,
    turn = HOSPV_W - 1.6;
  if (!slot && !bay) return null;
  const toBay = bay ? [[turn, L.laneIn], [turn, L.laneOut], bay] : [];
  const drive = (/** @type {number[][]} */ pts, /** @type {number} */ q) => ({ ...hospAlong(pts, q, 2), mv: 1 });
  const inBay = () => (bay ? { x: bay[0], y: bay[1], hd: Math.PI, mv: 0 } : null);
  const inSlot = () => (slot ? { x: slot[0], y: slot[1], hd: 0, mv: 0 } : null);
  if (s.k === 'arr') {
    const end = slot ? [[slot[0] - 6.5, L.laneIn - 0.6], slot] : toBay;
    return drive([[-5, L.laneIn - 0.6], ...end], 1 - (1 - s.p) ** 2);
  }
  if (!slot || s.k === 'off' || s.k === 'tri') return inSlot() || inBay();
  if (s.k === 'doc' && s.p < 0.9 && bay) return s.p <= 0.3 ? inSlot() : drive([slot, ...toBay], gateEase((s.p - 0.3) / 0.6)); // prettier-ignore
  return inBay() || inSlot();
}

/** 救護車道、暫停格與車 @param {CanvasRenderingContext2D} g @param {any} G @param {any} L @param {number} hi @param {number} t */
function hospvLane(g, G, L, hi, t) {
  const m = G.m;
  G.R(0, 0, HOSPV_W, HOSPV_TOP, '#1c2025');
  for (const x of L.bays.concat(L.bays[5] + 6.7)) G.R(x - 3.4, 1, 0.12, 3, 'rgba(250,204,21,.5)');
  G.R(L.slots[2] - 3.4, 4.7, L.slots[0] - L.slots[2] + 6.8, 4.4, 'rgba(226,236,244,.12)');
  G.R(L.slots[2] - 3.4, 4.6, L.slots[0] - L.slots[2] + 6.8, 0.25, '#c8332c');
  const cars = [];
  const put = (/** @type {any} */ u, /** @type {any} */ p, /** @type {number} */ door, /** @type {string} */ col) => {
    const [l, w] = tacVehDim(u.code, m, 0, u, true);
    g.save();
    g.translate(p.x * m, p.y * m);
    g.rotate(p.hd);
    tacVeh(g, u, t, l, w, p.mv ? 0.75 : 0);
    if (door > 0) tacAmbDoors(g, u, l, w, door, 'all');
    g.restore();
    cars.push([u, p, col]);
  };
  const crews = [];
  for (const u of S.units) {
    const a = HOSP_AT.get(u.id);
    if (a && a.hi === hi) {
      const s = hospStage(u),
        p = hospvCar(a, L, s);
      if (!p) continue;
      put(u, p, hospDoor(s), s.s[3]);
      crews.push({ u, a, s, p });
    }
    const o = HOSP_OUT.get(u.id);
    if (o && o.hi === hi && o.t < 2.5) {
      const x = o.bay >= 0 ? L.bays[o.bay] : L.slots[o.slot];
      put(
        u,
        { x: x - gateEase(o.t / 2.5) * (x + 6), y: L.laneOut + (o.t > 0.3 ? 0.4 : 0), hd: Math.PI, mv: 1 },
        0,
        '#15803d',
      );
    }
  }
  // 車號，底色是交接階段的顏色
  for (const [u, p, col] of cars) {
    g.font = '700 8px ' + FONT;
    const w = g.measureText(u.cs).width + 6,
      x = p.x * m - w / 2,
      y = (p.y + (p.y < 4.5 ? -2.35 : 1.15)) * m;
    g.fillStyle = col;
    g.fillRect(x, Math.max(0, y), w, 9.5);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(u.cs, p.x * m, Math.max(0, y) + 5);
  }
  return crews;
}

/** 急診平面圖 */
function drawHospView() {
  const cv = /** @type {HTMLCanvasElement | null} */ (document.getElementById('hospView'));
  if (!cv || selHosp === null || !HOSP[selHosp]) return;
  const hi = selHosp,
    E = hospLoad(hi),
    P = hospvPlan(E),
    { L, Q } = P;
  const W = cv.clientWidth || 340,
    m = W / HOSPV_W,
    H = hospvH(hi),
    d = window.devicePixelRatio || 1;
  const pw = Math.round(W * d),
    ph = Math.round(H * d);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext('2d');
  if (!g) return;
  // 高度固定、寬度隨欄位：圖比較寬時等比縮到放得下
  const k = Math.min(1, H / (P.H * m));
  g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = '#12161c';
  g.fillRect(0, 0, W, H);
  g.setTransform(d * k, 0, 0, d * k, ((W * (1 - k)) / 2) * d, 0);
  const t = performance.now() / 1000,
    G = hospvPen(g, m, t);

  const crews = hospvLane(g, G, L, hi, t);
  const occ = hospOccupy(Q, E, hi, crews, P.back);
  const on = /** @type {Record<string, number>} */ ({ ct: 0, or: 0, cath: 0, icu: 0 });
  for (const x of hospPts(hi)) if (x.loc in on && hospMoveP(x.t0) >= 1) on[x.loc]++;
  // 後排與專科空間的地板
  G.R(0.45, P.backY - 0.4, HOSPV_W - 0.9, P.H - P.backY + 0.1, '#6b7a88');
  G.R(0.8, P.backY, HOSPV_W - 1.6, P.H - P.backY - 0.6, '#c3ced4');
  hospHall(G, L, E, Q, occ);
  P.back.forEach((b) => {
    hospBed(G, b, !!occ.get(b), '#bcd3ec');
    G.R(b.x - 0.5, b.y, 0.12, 2.4, '#7fb5a8');
  });
  if (P.back.length) G.T('觀察區', HOSPV_W / 2, P.backY + 0.7, 0.95, '#475569');
  G.R(0.8, P.roomY - 1.4, HOSPV_W - 1.6, 1.3, '#dde5e9');
  const names = HOSPV_ROOMS[E.tier] || HOSPV_ROOMS.basic,
    rw = (HOSPV_W - 1.6) / names.length;
  names.forEach((n, i) => {
    const x = 0.8 + i * rw;
    G.R(x, P.roomY, rw, 5.9, i % 2 ? '#d5dde2' : '#dfe6ea');
    G.R(x, P.roomY, rw * 0.62, 0.25, '#6b7a88');
    if (i) G.R(x - 0.1, P.roomY, 0.25, 5.9, '#6b7a88');
    hospvRoom(G, n, x, P.roomY + 0.2, rw, E, on, t);
    G.T(n, x + rw / 2, P.roomY + 5.3, 0.95, '#475569');
  });

  hospMoves(G, L, Q, hi, P.back, hospvWay(P, E.tier));
  hospWalkIn(G, L, Q, hi, t);

  // 走動的醫護
  const psy = Q.psy;
  const spk = [],
    say = (/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ tag) =>
      spk.push({ x: x * m, y: y * m, tag, rm: tag });
  for (let i = 0; i < 2; i++) {
    const q = t * (0.05 + i * 0.017) + i * 0.4 + hi * 0.13,
      f = Math.abs((((q % 2) + 2) % 2) - 1),
      x = 4 + gateEase(f) * (HOSPV_W - 8);
    G.man(x, Q.by - 1.9 + i * 0.8, q % 2 > 1 ? 0 : Math.PI, i ? '#f8fafc' : '#5dcaa5', '#3b2f2a', 'clip');
  }
  // 交接中的組員
  const ems = [],
    near = [],
    draws = [];
  for (const { u, a, s, p } of crews) {
    if (s.k === 'arr' || s.k === 'clean') continue;
    const tail = p.x - Math.cos(p.hd) * 4,
      w = hospCrew(u, a, p, { ...L, side: L.door + 1, aisle: tail }, Q, s);
    draws.push(/** @type {const} */ ([u, w]));
    for (const x of w.man) near.push([x.x, x.y]);
    const q = w.man[0];
    if (q) ems.push({ x: q.x * m, y: q.y * m, k: s.k, crit: hospCrit(u) });
  }
  if (psy) hospPsyGate(G, L, near);
  for (const [u, w] of draws) hospCrewDraw(G, u, w, g);
  // 對話：院內一組、救護組員一組
  say(Q.st.x + 2.7, Q.st.y + 1.3, 'nurse');
  say(Q.st.x + 4.7, Q.st.y + 1.3, 'nurse');
  say(Q.desk.x + 1.2, Q.desk.y - 0.6, 'tri');
  if (psy) say(L.door + HOSP_GATE_W + 1.5, L.hall.y + 1.7, 'guard');
  G.man(L.hall.x + 2.3, L.hall.y + 1.5, Math.PI / 2, '#7c5a4a', '#3b2f2a');
  G.man(L.hall.x + 5.6, L.hall.y + 3.2, Math.PI / 2, '#475569', '#8b8f94');
  say(L.hall.x + 2.3, L.hall.y + 1.5, 'wait');
  say(L.hall.x + 5.6, L.hall.y + 3.2, 'wait');
  const o = { psy, busy: E.edPct >= 75, crit: crews.some((c) => c.s.k !== 'clean' && hospCrit(c.u)) },
    used = /** @type {any[]} */ ([]);
  talkDraw(
    g,
    talkNow('ed' + hi, t, spk, (tag) => hospEdLines(tag, o), 0.75),
    W,
    9,
    7,
    used,
  );
  const e = ems.find((x) => hospEmsLines(x.k, x.crit, o.busy, psy).length);
  if (e) {
    // 對話的另一方：檢傷護理師、床邊醫師或醫護站
    const to = psy && e.k === 'tri' ? [L.door + HOSP_GATE_W + 1.5, L.hall.y + 1.7] : e.k === 'tri' ? [Q.desk.x + 1.2, Q.desk.y - 0.6] : e.k === 'sign' ? [Q.st.x + 2.7, Q.st.y + 1.3] : [e.x / m + 1.6, e.y / m - 0.4]; // prettier-ignore
    if (e.k === 'doc') G.man(to[0], to[1], Math.PI, '#f8fafc', '#3b2f2a');
    const two = [
      { x: e.x, y: e.y, tag: 'ems', to: 'ed' },
      { x: to[0] * m, y: to[1] * m, tag: 'ed' },
    ];
    talkDraw(
      g,
      talkNow(
        'ems' + hi + e.k + e.crit,
        t,
        two,
        (tag) => (tag === 'ems' ? hospEmsLines(e.k, e.crit, o.busy, psy) : []),
        1,
      ),
      W,
      9,
      7,
      used,
    );
  }
}
