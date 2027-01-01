// 急診俯視圖的繪製：救護車道與暫停格、交接中的組員與對話；大廳在 hosp-hall.js、專科空間在 hosp-rooms.js
// 交接進度與大地圖同一套（map-hosp-flow.js），畫面只讀不寫
'use strict';

/**
 * 畫筆：在共用的院區畫筆上加人物；字太小時放大到看得清楚。左右相反的醫院整張圖鏡射，字不反過來
 * @param {CanvasRenderingContext2D} g @param {number} m @param {number} t @param {HospStyle} st @returns {any}
 */
function hospvPen(g, m, t, st) {
  const G = hospPen(g, 0, 0, m),
    k = 0.15;
  const X = (/** @type {number} */ x) => (st.mir ? HOSPV_W - x : x) * m;
  /** 以 (x, y) 為原點、面向 a，單位為 s 公尺 */
  const at = (
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ a,
    /** @type {number} */ s,
    /** @type {() => void} */ fn,
  ) => {
    g.save();
    g.translate(X(x), y * m);
    if (st.mir) g.scale(-1, 1);
    g.rotate(a);
    g.scale(m * s, m * s);
    fn();
    g.restore();
  };
  return {
    ...G,
    X,
    at,
    t,
    st,
    R: (x, y, w, h, col) => G.R(st.mir ? HOSPV_W - x - w : x, y, w, h, col),
    T: (str, x, y, size, col, w) => G.T(str, X(x) / m, y, Math.max(7.5 / m, size * 0.72), col, w),
    /** 自訂畫法的人：以身體中心為原點、面向 +x */
    fig: (x, y, a, fn) => at(x, y, a, k, () => fn(g, 3.1, t)),
    staff: (x, y, a, role, id, o) => at(x, y, a, k, () => hospStaffBody(g, 3.1, role, id, { t, st, ...o })),
    man: (x, y, a, body, head, it = '') => at(x, y, 0, k, () => tacStnMan(g, 0, 0, a, body, head, it, t)),
    /** 民眾：外觀由編號決定；軍醫院有一部分是沒穿裝備的軍人 */
    civ: (x, y, a, id, o = {}) =>
      at(x, y, a, k, () => tacCivFig(g, 3.1, { seed: id + st.sd * 13, T: t, ...o, ...hospPtLook(st, id, o) })),
  };
}

/** 車子在畫面上的位置（公尺）：左側進站，移車時由右端繞到外側車道，再開進上方暫停格 @param {any} a @param {any} L @param {{ k: string, p: number }} s */
function hospvCar(a, L, s) {
  const slot = a.slot >= 0 ? [L.slots[a.slot], L.laneIn] : null,
    bay = a.bay >= 0 ? [L.bays[a.bay], HOSPV_BAY_Y] : null,
    turn = HOSPV_W - 2.2;
  if (!slot && !bay) return null;
  const toBay = bay ? [[turn, L.laneIn], [turn, L.laneOut], [bay[0], L.laneOut], bay] : []; // prettier-ignore
  const drive = (/** @type {number[][]} */ pts, /** @type {number} */ q) => ({ ...hospAlong(pts, q, 1.8), mv: 1 });
  const rest = () =>
    slot ? { x: slot[0], y: slot[1], hd: 0, mv: 0 } : bay && { x: bay[0], y: bay[1], hd: -Math.PI / 2, mv: 0 };
  if (s.k === 'arr') {
    const end = slot ? [[slot[0] - 6.5, L.laneIn - 0.5], slot] : toBay;
    return drive([[-5, L.laneIn - 0.5], ...end], 1 - (1 - s.p) ** 2);
  }
  if (s.k === 'off' || s.k === 'tri' || !bay) return rest();
  if (slot && s.k === 'doc' && s.p < 0.95) return drive([slot, ...toBay], gateEase(s.p / 0.95));
  return { x: bay[0], y: bay[1], hd: -Math.PI / 2, mv: 0 };
}

const HOSPV_BAY_Y = 3.3; // 暫停格中線
const HOSPV_OUT_T = 2.8; // 離院動畫秒數

/** 離院：倒車出格、車頭轉向左側，再開走 @param {any} o HOSP_OUT 的紀錄 @param {any} L */
function hospvCarOut(o, L) {
  const slot = o.bay < 0,
    x0 = slot ? L.slots[o.slot] : L.bays[o.bay],
    b = slot ? 1 : gateEase(Math.min(1, o.t / 1.2)),
    turn = Math.max(0, b * 2 - 1),
    x = x0 + (slot ? 0 : turn * (Math.min(x0 + 1.4, HOSPV_W - 2.5) - x0)),
    f = gateEase(Math.max(0, (o.t - 1.2) / (HOSPV_OUT_T - 1.2)));
  return { x: x - f * (x + 6), y: slot ? L.laneIn + (L.laneOut - L.laneIn) * Math.min(1, o.t) : HOSPV_BAY_Y + b * (L.laneOut - HOSPV_BAY_Y), hd: slot ? Math.PI : -Math.PI / 2 - (turn * Math.PI) / 2, mv: 1 }; // prettier-ignore
}

/** 救護車道、暫停格與車 @param {any} G @param {any} L @param {number} hi @param {number} t */
function hospvLane(G, L, hi, t) {
  const { g, m } = G;
  G.R(0, 0, HOSPV_W, HOSPV_TOP, '#1c2025');
  for (const x of L.bays.concat(L.bays[HOSPV_DC_BAY] + 3.2)) G.R(x - 1.65, 0.2, 0.12, 6, 'rgba(250,204,21,.5)');
  // 雨遮蓋住前兩格車道
  const cx = L.slots[1] - 3.4;
  G.R(cx, 8.7, HOSPV_W - cx, HOSPV_TOP - 9.1, 'rgba(226,236,244,.12)');
  G.R(cx, 8.6, HOSPV_W - cx, 0.2, '#c8332c');
  const cars = [];
  const put = (/** @type {any} */ u, /** @type {any} */ p, /** @type {number} */ door, /** @type {string} */ col) => {
    const [l, w] = tacVehDim(u.code, m, 0, u, true);
    g.save();
    g.translate(G.X(p.x), G.Y(p.y));
    g.rotate(G.st.mir ? Math.PI - p.hd : p.hd);
    tacVeh(g, u, t, l, w, p.mv ? 0.75 : 0);
    if (door > 0) tacAmbDoors(g, u, l, w, door, 'all');
    g.restore();
    cars.push([u, p, col]);
  };
  hospDocCarBay(G, L, hi, t);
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
    if (u.docH === hi) {
      const p = hospMedCar(u, L, hi);
      if (p) put(u, p, 0, '#0f766e');
    }
    const o = HOSP_OUT.get(u.id);
    if (o && o.hi === hi && o.t < HOSPV_OUT_T) put(u, hospvCarOut(o, L), 0, '#15803d');
  }
  hospvPolice(G, crews);
  // 車號，底色是交接階段的顏色
  g.font = '700 8px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [u, p, col] of cars) {
    const w = g.measureText(u.cs).width + 5,
      y = p.y < 7 ? 1 : (p.y + 1.05) * m;
    g.fillStyle = col;
    g.fillRect(G.X(p.x) - w / 2, y, w, 9.5);
    g.fillStyle = '#fff';
    g.fillText(u.cs, G.X(p.x), y + 5);
  }
  return crews;
}

/** 專科空間 @param {any} G @param {any} P @param {any} E @param {number} hi @param {number} t @param {HospSay} say @param {number} ph 有出院的人正在藥局領藥 */
function hospvRooms(G, P, E, hi, t, say, ph) {
  const on = /** @type {Record<string, number>} */ ({ ph, ct: 0, or: 0, cath: 0, icu: 0 });
  for (const x of hospPts(hi)) if (x.loc in on && hospMoveP(x) >= 1) on[x.loc]++;
  P.rooms.forEach((/** @type {any} */ r, /** @type {number} */ i) => {
    G.R(P.L.hall.x, r.y - 1.4, P.L.hall.w, 1.4, G.st.aisle);
    G.R(r.x, r.y, r.w, 5.6, i % 2 ? '#d5dde2' : '#dfe6ea');
    hospDoorWall(G, r.x, r.y, r.w, r.w * 0.38);
    G.R(r.x + r.w - 0.1, r.y, 0.2, 5.6, G.st.wall);
    hospvRoom(G, r.n, r.x, r.y + 0.2, r.w, E, on, t, say);
    G.T(r.n, r.x + r.w / 2, r.y + 5.1, 0.95, '#475569');
  });
}

/**
 * 對話：院內分前場、病床、專科空間三組，救護組員與院內人員一組；正在講電話時優先
 * @param {any} G @param {any} P @param {number} hi @param {number} t @param {any[]} spk 院內可以說話的人 @param {any[]} ems 交接中的組員 @param {any[]} revs 醫師交班後的短評 @param {any[]} calls 電話中的話
 * @param {{ psy: boolean, busy: boolean, crit: boolean }} o
 */
function hospvTalk(G, P, hi, t, spk, ems, revs, calls, o) {
  const { L, Q } = P,
    { g, m } = G,
    W = HOSPV_W * m,
    used = /** @type {any[]} */ ([]),
    draw = (/** @type {any} */ b) => talkDraw(g, b, W, 9, 7, used);
  for (const c of calls) draw(c);
  for (const c of revs) draw(c);
  const mid = G.Y(Q.rows[0].y + 2.5),
    low = G.Y(P.rooms[0].y - 0.7),
    lines = (/** @type {string} */ tag) => hospEdLines(tag, { ...o, hi });
  // 前場優先聊這間醫院的狀況與新聞
  if (!calls.length) draw(talkNow('ed' + hi, t, spk.filter((x) => x.y < mid), lines, 0.75, (tag) => hospHotLines(hi, tag, o))); // prettier-ignore
  draw(talkNow('edb' + hi, t + 3, spk.filter((x) => x.y >= mid && x.y < low), lines, 0.85)); // prettier-ignore
  draw(talkNow('edr' + hi, t + 6, spk.filter((x) => x.y >= low), lines, 0.7)); // prettier-ignore
  const e = ems.find((x) => hospEmsLines(x.k, x.crit, o.busy, o.psy).length);
  if (!e) return;
  // 對話的另一方：檢傷護理師（精神專科為保全）、護理站，其餘是旁邊的醫師
  let to = [e.x + 1.6, e.y - 0.4];
  if (e.k === 'tri' || e.k === 'sign')
    to = o.psy ? [L.door + HOSP_GATE_W + 1.5, L.hall.y + 1.7] : [Q.desk.x + 1.2, Q.desk.y - 0.6];
  else if (e.k === 'doc') G.staff(to[0], to[1], Math.PI, 'doc', hi, { clip: 1 });
  const two = [
    { x: G.X(e.x), y: G.Y(e.y), tag: 'ems', to: 'ed' },
    { x: G.X(to[0]), y: G.Y(to[1]), tag: 'ed' },
  ];
  draw(talkNow('ems' + hi + e.k + e.crit, t, two, (tag) => (tag === 'ems' ? hospEmsLines(e.k, e.crit, o.busy, o.psy) : []), 1)); // prettier-ignore
}

/** 急診平面圖：依畫布寬度等比例畫 */
function drawHospView() {
  const cv = /** @type {HTMLCanvasElement | null} */ (document.getElementById('hospView')),
    g = cv && cv.getContext('2d');
  if (!cv || !g || selHosp === null || !HOSP[selHosp]) return;
  const hi = selHosp,
    E = hospLoad(hi),
    P = hospvPlan(E),
    { L, Q } = P,
    m = (cv.clientWidth || HOSPV_PX) / HOSPV_W,
    d = window.devicePixelRatio || 1,
    pw = Math.round(HOSPV_W * m * d),
    ph = Math.round(P.H * m * d);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  g.setTransform(d, 0, 0, d, 0, 0);
  const t = performance.now() / 1000,
    G = hospvPen(g, m, t, P.st);
  G.R(0, 0, HOSPV_W, P.H, '#12161c');

  const crews = hospvLane(G, L, hi, t),
    occ = hospOccupy(Q, E, hi, crews);
  hospHall(G, L, E, Q, occ, t);
  const spk = /** @type {any[]} */ ([]),
    say = /** @type {HospSay} */ (q, tag, to, rm = tag) => {
      spk.push({ x: G.X(q[0]), y: G.Y(q[1]), tag, rm, to });
    };
  const flow = hospFlow(P, hi);
  hospvRooms(G, P, E, hi, t, say, flow.ph);
  const of = hospOffice(G, Q, hi, t);
  hospMoves(G, L, Q, hi, hospvWay(P));
  hospvRounds(G, Q, occ, hi, t, say);
  hospBedSay(Q, occ, say, P.st);
  hospGuardOut(G, L, t, say);
  hospLearnDraw(G, P, E, hi, t, say);
  hospMedPair(G, P, hi, t, say);
  hospCathTeam(G, P, hi, t, say);
  const trips = hospTrips(P, hi, crews),
    por = hospTriage(G, L, Q, crews, trips);
  if (por) say(por, 'porter');
  // 交接中的組員
  const ems = [],
    near = [],
    revs = /** @type {any[]} */ ([]),
    draws = [];
  for (const { u, a, s, p } of crews) {
    if (s.k === 'clean') {
      const v = hospReviewNow(G, { u, a, s, p }, null, L, Q, hi, t);
      if (v) revs.push(v);
    }
    if (s.k === 'arr' || s.k === 'clean') continue;
    const w = hospCrew(u, a, p, L, Q, s),
      q = w.man[0];
    draws.push(/** @type {const} */ ([u, w]));
    for (const x of w.man) if (x) near.push([x.x, x.y]);
    const v = hospReviewNow(G, { u, a, s, p }, w, L, Q, hi, t);
    if (v) revs.push(v);
    else if (q && (s.k !== 'doc' || s.p > 0.7)) ems.push({ x: q.x, y: q.y, k: s.k, crit: hospCrit(u) });
  }
  for (const v of flow.men) near.push([v.x, v.y]);
  const docs = hospDocRunAt(P, hi);
  for (const v of docs) near.push([v.x, v.y]);
  const kins = hospKinNow(P, hi, crews),
    cops = hospCopNow(P, hi, crews, hospvWay(P));
  for (const v of kins.concat(cops)) near.push([v.x, v.y]);
  if (Q.psy) hospPsyGate(G, L, near);
  hospFlowDraw(G, P, flow, t, say);
  hospDocRunDraw(G, docs, hi, t, say);
  hospTripDraw(G, trips, t);
  hospKinDraw(G, kins);
  for (const v of cops) hospCop(G, v);
  for (const [u, w] of draws) hospCrewDraw(G, u, w);

  say([Q.st.x + 2.2, Q.st.y + 1.3], 'nurse');
  say([Q.st.x + 3.9, Q.st.y + 1.3], 'nurse');
  say([Q.desk.x + 1.2, Q.desk.y - 0.6], 'tri', 'triPt');
  // 學員就近問的人
  for (const q of [[Q.st.x + 2.2, Q.st.y + 1.3], [Q.st.x + 3.9, Q.st.y + 1.3], [Q.desk.x + 1.2, Q.desk.y - 0.6]]) say(q, 'aide', '', 'stu'); // prettier-ignore
  if (Q.psy) say([L.door + HOSP_GATE_W + 1.5, L.hall.y + 1.7], 'guard');
  const away = hospDocCar(hi) >= 2;
  for (const q of of.duty) say(q, away ? 'officeOut' : 'office');
  for (const q of of.dc) say(q, 'dcar');
  // 候診區兩位會聊天的病人
  const wait = [[L.hall.x + 3.6, L.hall.y + 5], [L.hall.x + 5, L.hall.y + 5]]; // prettier-ignore
  hospWaitPair(P.st, Math.floor(S.t / (DAY_LEN / 6)) + hi * 5).forEach((v, i) => {
    G.civ(wait[i][0], wait[i][1], Math.PI / 2 + (i ? 0.35 : -0.35), v.id, v.o);
    say(wait[i], v.tag, v.to || v.tag);
  });
  const boss = hospBossDraw(G, L, Q, hi, t);
  if (boss) revs.push(boss);
  hospvTalk(G, P, hi, t, spk, ems, revs, hospCalls(G, P, hi, t, E, of.duty), {
    psy: Q.psy,
    busy: E.edPct >= 75,
    crit: crews.some((c) => c.s.k !== 'clean' && hospCrit(c.u)),
  });
}
