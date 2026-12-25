// 急診俯視圖的進出：自己走進來的、民間轉院與部隊救護車送來的；治療後推床搭電梯上病房、到藥局領藥回家，或轉到別家醫院
// 位置全由時刻換算（hosp-visits.js、hospPtGone），只讀不寫；這些人與車都不會出現在派遣台
'use strict';

/** 推去病房、走到藥局、等藥、走出大門各要幾秒；轉院則是推上車、車開走 */
const HOSP_GO_T = { ward: 24, ph: 17, wait: 7, home: 28, xfer: 24, car: 4 };

/** 自行到院病人的編號：部隊救護車送來的一定是官兵 @param {HospStyle} st @param {any} v */
function hospVisitId(st, v) {
  let id = v.n;
  if (v.vis === 'mil') while (!hospBedLook(st, id).mil) id++;
  return id;
}

/** 往病房的電梯：主走道最裡面 @param {any} L */
const hospLiftAt = (L) => [L.ex, L.hall.y + L.hall.h - 0.9];

/** 畫電梯門 @param {any} G @param {any} L */
function hospLift(G, L) {
  const [x, y] = hospLiftAt(L);
  G.R(x - 0.8, y + 0.45, 1.6, 0.45, '#64748b');
  G.R(x - 0.7, y + 0.52, 0.68, 0.38, '#cbd5e1');
  G.R(x + 0.02, y + 0.52, 0.68, 0.38, '#cbd5e1');
  G.T('往病房', x - 0.05, y - 0.05, 0.6, '#475569');
  if (L.icuUp) G.T('2F ICU', x - 0.05, y - 0.85, 0.6, '#2b5c8a');
}

/** 外來的救護車停好之後就不換格 @type {Map<string, { b: number, t: number }>} */
const HOSP_GUEST = new Map();
/** 外來的救護車停在哪一格：由裡面往外找沒有 119 的車的格子；選好就固定，推床的路線才不會中途改道 @param {number} hi @param {number} n */
function hospGuestBay(hi, n) {
  const key = hi + '|' + n,
    old = HOSP_GUEST.get(key);
  if (old && S.t >= old.t && S.t - old.t < 60) {
    old.t = S.t;
    return old.b;
  }
  const used = new Set();
  for (const a of HOSP_AT.values()) if (a.hi === hi) used.add(a.bay);
  let b = HOSPV_DC_BAY - 2 - (n % 2);
  while (b > 0 && used.has(b)) b--;
  if (HOSP_GUEST.size > 60) HOSP_GUEST.clear();
  HOSP_GUEST.set(key, { b, t: S.t });
  return b;
}

/**
 * 現在進出急診的人與車。men 的 k：walk 走路的病人、cot 推床、crew 收空床的組員；ph 為有人正在藥局領藥
 * @param {any} P hospvPlan @param {number} hi
 */
function hospFlow(P, hi) {
  const { L, Q } = P,
    st = P.st,
    men = /** @type {any[]} */ ([]),
    cars = /** @type {any[]} */ ([]),
    desk = [Q.desk.x + 1.2, Q.desk.y + 1.7],
    gate = [[L.door, L.hall.y - 1.4], [L.door, L.walk]], // prettier-ignore
    room = hospvWay(P),
    ph = P.rooms.find((/** @type {any} */ r) => r.n === '藥局'),
    count = [ph.x + ph.w * 0.56 + 1.25, ph.y + 1.8],
    phWay = [[L.ex, ph.y - 0.7], [ph.x + ph.w * 0.8, ph.y - 0.7], [ph.x + ph.w * 0.8, count[1]], count]; // prettier-ignore
  let line = 0;
  const along = (/** @type {number[][]} */ pts, /** @type {number} */ q, /** @type {any} */ o) =>
    men.push({ ...hospAlong(pts, q, 0.5), mv: q > 0 && q < 1 ? 1 : 0, ...o });
  // 停著的車：開進來、停著、開走
  const car = (
    /** @type {number} */ bay,
    /** @type {string} */ kind,
    /** @type {number} */ e,
    /** @type {number} */ out,
  ) => {
    const x = L.bays[bay],
      v = e < 3 ? { ...hospAlong([[-5, L.laneOut], [x, L.laneOut], [x, HOSPV_BAY_Y]], 1 - (1 - e / 3) ** 2, 1.8) } // prettier-ignore
        : e > out ? hospvCarOut({ bay, slot: 0, t: ((e - out) / HOSP_GO_T.car) * HOSPV_OUT_T }, L)
        : { x, y: HOSPV_BAY_Y, hd: -Math.PI / 2 }; // prettier-ignore
    if (e < out + HOSP_GO_T.car) cars.push({ ...v, kind });
  };
  // 離開急診：how 見 hospPtGone
  const leave = (
    /** @type {string} */ how,
    /** @type {number} */ e,
    /** @type {number[][]} */ way,
    /** @type {any} */ o,
    /** @type {number[]} */ from,
  ) => {
    const T = HOSP_GO_T;
    if (how === 'ward') {
      if (e < T.ward) along([...way, hospLiftAt(L)], e / T.ward, { k: 'cot', to: 'ward', ...o });
    } else if (how === 'xfer') {
      const bay = hospGuestBay(hi, o.id),
        x = L.bays[bay];
      if (e < T.xfer) along([...way, ...gate.slice().reverse(), [L.door, L.laneOut], [x, L.laneOut], [x, 6.6]], e / T.xfer, { k: 'cot', crew: 'xfer', ...o }); // prettier-ignore
      car(bay, 'xfer', e, T.xfer);
    } else if (e < T.ph) along([from, ...way, ...phWay], e / T.ph, { k: 'walk', ...o });
    else if (e < T.ph + T.wait) men.push({ x: count[0], y: count[1] + 0.95 * line++, hd: Math.PI, mv: 0, k: 'walk', ...o });
    else if (e < T.ph + T.wait + T.home)
      along([...phWay.slice().reverse(), [L.ex, L.walk], ...gate.slice().reverse(), [L.door, L.hall.y - 2], [-1, L.hall.y - 2]], (e - T.ph - T.wait) / T.home, { k: 'walk', to: 'home', ...o }); // prettier-ignore
  };
  for (const v of hospVisits(hi, emocHospMeta(hi, HOSP[hi].n))) {
    const b = hospBedAt(v, 'ed', Q),
      id = hospVisitId(st, v),
      walk = v.vis === 'walk',
      T = HOSP_VISIT_T[walk ? 'walk' : 'car'],
      e = S.t - v.t0,
      way = hospWayBed(b, L);
    if (S.t >= v.te) {
      leave(v.out, S.t - v.te, way, { id, c: 0 }, [b.x + b.w + 0.35, b.y + b.h / 2]);
      continue;
    }
    // 推床比較長，停在離檢傷台遠一點的地方
    const tri = [desk[0], desk[1] + (walk ? 0 : 1.6)];
    const bay = walk ? 0 : hospGuestBay(hi, v.n),
      o = walk ? { k: 'walk', id, c: 0 } : { k: 'cot', id, c: 0, crew: v.vis },
      out = walk ? [[-1, L.hall.y - 2], [L.door, L.hall.y - 2]] : [[L.bays[bay], 6.6], [L.bays[bay], L.laneOut], [L.door, L.laneOut]], // prettier-ignore
      t0 = walk ? 0 : 3;
    if (!walk) car(bay, v.vis, e, T.end - HOSP_GO_T.car);
    if (e < t0) continue;
    if (e < T.tri) along([...out, ...gate, [tri[0], L.walk], tri], (e - t0) / (T.tri - t0), o);
    else if (e < T.go) men.push({ x: tri[0], y: tri[1], hd: -Math.PI / 2, mv: 0, tri: 1, ...o });
    else if (e < T.bed) along([tri, ...hospWayIn(b, L, tri[0])], (e - T.go) / (T.bed - T.go), { ...o, guide: 1 });
    else if (e < T.back)
      along([...way, [L.ex, L.walk], ...gate.slice().reverse(), ...out.slice().reverse()], (e - T.bed) / (T.back - T.bed), { ...o, k: 'crew' }); // prettier-ignore
  }
  for (const p of S.hospPt || []) {
    const v = p.h === hi && hospPtGone(p);
    if (!v) continue;
    const b = hospBedAt(p, v.loc, Q),
      way = b ? hospWayBed(b, L) : room(v.loc);
    if (v.how === 'ward' && v.loc === 'icu' && P.icuUp) continue; // 本來就在樓上
    if (way) leave(v.how, S.t - v.t0, way, { id: p.n, c: p.c }, b ? [b.x + b.w + 0.35, b.y + b.h / 2] : way[0]);
  }
  return { men, cars, ph: line };
}

/** 外來救護車的組員：衛勤兵或民間救護員 @param {any} G @param {number} x @param {number} y @param {number} a @param {string} crew @param {string} mil @param {number} i @param {number} step */
const hospGuestMan = (G, x, y, a, crew, mil, i, step) =>
  G.civ(x, y, a, i * 7 + 3, crew === 'mil' ? { mil, medic: 1, cap: 1, walk: step } : { mil: 0, vet: 0, old: 0, teen: 0, coat: '#ea580c', pant: '#1f2937', cut: 'tee', walk: step }); // prettier-ignore

/** 畫出進出的人與車 @param {any} G @param {any} P @param {ReturnType<typeof hospFlow>} F @param {number} t @param {HospSay} say */
function hospFlowDraw(G, P, F, t, say) {
  const st = G.st;
  for (const v of F.cars) {
    G.at(v.x, v.y, v.hd, 1, () => hospGuestCar(G.g, v.kind === 'mil' ? st.mil : ''));
    G.T(v.kind === 'mil' ? '國軍救護車' : '民間救護車', v.x, v.y + 3.35, 0.6, v.kind === 'mil' ? '#a3b18a' : '#fdba74');
  }
  F.men.forEach((v) => {
    const c = Math.cos(v.hd),
      s = Math.sin(v.hd),
      step = v.mv ? hospStep(t, v.id % 5) : 0,
      p = hospBedLook(st, v.id);
    if (v.k === 'walk') {
      hospPtWalk(G, v, p, step);
      say(
        [v.x, v.y],
        v.to === 'home' ? 'goHome' : v.tri ? 'triPt' : 'wait',
        v.tri ? 'tri' : 'none',
        v.tri ? 'tri' : 'go',
      );
      if (v.guide) G.staff(v.x + c * 1.3, v.y + s * 1.3, v.hd, 'nurse', v.id % 9, { clip: 1, step });
      return;
    }
    if (v.k === 'cot' && !v.crew) {
      hospGurney(G, v, v.c, v.id, t);
      say([v.x - c * 1.5, v.y - s * 1.5], 'toWard', 'none', 'go');
      return;
    }
    // 外來的推床：一前一後兩位組員
    hospCot(G, { x: v.x, y: v.y, a: v.hd + Math.PI, pat: v.k === 'cot' ? 1 : 0 }, !!v.c, '#a16207', v.id);
    for (const d of [-1, 1]) hospGuestMan(G, v.x + c * 1.5 * d, v.y + s * 1.5 * d, v.hd, v.crew, p.mil, d + 1, step);
    if (v.tri) say([v.x - c * 1.5, v.y - s * 1.5], v.crew === 'mil' ? 'milAmb' : 'xferAmb', 'tri', 'tri');
    if (v.guide) G.staff(v.x - s * 1, v.y + c * 1, v.hd, 'nurse', v.id % 9, { clip: 1, step });
  });
}

/** 走路進出的病人：官兵有時由衛勤兵陪著，年紀大的有時坐輪椅由家人推 @param {any} G @param {any} v @param {any} p hospBedLook 的結果 @param {number} step */
function hospPtWalk(G, v, p, step) {
  const { x, y, hd, id } = v,
    c = Math.cos(hd),
    s = Math.sin(hd),
    chair = p.old && hsh(id, 88) < 0.45 ? 1 : 0,
    n = v.to === 'home' ? 0 : id % 4;
  G.civ(x, y, hd, id, { ...p, chair, crouch: chair, sick: chair ? '' : ['', 'sling', 'mask', 'head'][n], arms: chair ? 'lap' : id % 4 || v.to ? '' : 'belly', walk: chair ? 0 : step }); // prettier-ignore
  if (p.mil && hsh(id, 87) < 0.5)
    G.civ(x - s * 0.95 - c * 0.3, y + c * 0.95 - s * 0.3, hd, id + 7, { mil: p.mil, medic: 1, walk: step }); // prettier-ignore
  else if (chair || p.kid)
    G.civ(x - c, y - s, hd, id + 7, { mil: 0, vet: 0, old: 0, teen: 0, arms: 'hands', walk: step });
}

/** 外來的救護車俯視（公尺，車頭 +x）：部隊的城市型救護車是素色車身加紅十字，民間轉院車是白底橘條；都不亮警燈 @param {CanvasRenderingContext2D} g @param {string} mil 軍種，民間為空字串 */
function hospGuestCar(g, mil) {
  const R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ col, r = 0) => { g.fillStyle = col; scRR(g, x, y, w, h, r); g.fill(); }; // prettier-ignore
  const body = mil === 'army' ? '#6b7550' : mil ? '#8494a3' : '#f8fafc',
    line = mil === 'army' ? '#4a5236' : mil ? '#4d5f70' : '#ea580c';
  R(-2.75, -0.95, 5.5, 2.1, 'rgba(0,0,0,.35)', 0.3);
  for (const x of [-2, 1.3]) for (const y of [-1.05, 0.87]) R(x, y, 0.72, 0.18, '#111827');
  for (const y of [-1.24, 1.04]) R(1.2, y, 0.2, 0.2, '#334155', 0.05);
  R(1.1, -0.88, 1.6, 1.76, body, 0.42);
  R(-2.75, -1, 4.2, 2, body, 0.16);
  R(1.38, -0.78, 0.55, 1.56, '#1e293b', 0.14);
  R(1.46, -0.66, 0.14, 1.32, 'rgba(186,230,253,.45)');
  for (const y of [-0.98, 0.78]) R(-2.7, y, 4.1, 0.2, line);
  // 車頂紅十字
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.arc(-0.8, 0, 0.58, 0, TAU);
  g.fill();
  R(-1.2, -0.14, 0.8, 0.28, '#dc2626');
  R(-0.94, -0.4, 0.28, 0.8, '#dc2626');
  R(-2.45, -0.34, 0.6, 0.68, 'rgba(15,23,42,.18)', 0.08);
  R(0.72, -0.7, 0.28, 1.4, '#64748b', 0.08); // 沒亮的警示燈
  for (const y of [-0.76, 0.44]) R(2.5, y, 0.16, 0.32, '#fef9c3', 0.05);
}
