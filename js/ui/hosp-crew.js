// 急診俯視圖的到院流程：檢傷區換床、傳送員送往急診內科或外科；危急個案不停檢傷，直接推進急救室過床
'use strict';

/** 檢傷第 i 格：救護推床停的位置，空床在右手邊 @param {any} Q @param {number} i */
const hospLane = (Q, i) => ({ x: Q.lanes[i % 2][0], y: Q.lanes[i % 2][1] + (i >> 1) * 2.7 });
const HOSP_SPARE_DX = 1.05;

/** 這台車載的病人是不是直接進急救室 @param {any} u @param {any} bed hospBedFor 的結果 */
const hospRush = (u, bed) => !!bed.crit && !!bed.rs && !hospCath(u) && !(u.hpt && !u.hpt.length);

/** 兩點之間 @param {any} a @param {any} b @param {number} q */
const hospMix = (a, b, q) => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, a: a.a });

const hosp01 = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));

/**
 * 沿路走了 e 秒的位置：照走路的速度走，時間不夠（avail 秒內要到）才加快；走到就站著
 * @param {number[][]} pts @param {number} e @param {number} avail
 */
function hospGo(pts, e, avail) {
  const T = Math.max(0.05, Math.min(avail, hospLen(pts) / HOSP_WALK)),
    q = hosp01(e / T),
    v = hospAlong(pts, q, 0.6);
  return { x: v.x, y: v.y, a: v.hd, mv: e > 0 && q < 1 ? 1 : 0, q };
}

/** 由一個站位走到另一個站位（床邊挪幾步） @param {number[]} a @param {number[]} b @param {number} q @param {number} face */
const hospStepTo = (a, b, q, face) => ({
  x: a[0] + (b[0] - a[0]) * hosp01(q),
  y: a[1] + (b[1] - a[1]) * hosp01(q),
  a: face,
  mv: q > 0 && q < 1 ? 1 : 0,
});

/** 傳送員沒事時站的位置 @param {any} L @param {any} Q */
const hospPorterHome = (L, Q) => [Q.lanes[1][0] + HOSP_SPARE_DX + 0.95, L.hall.y + 3.3];

/**
 * 組員、推床、醫院空床與院內人員的位置（公尺）
 * st 救護推床、man 救護員（第一位顧病人、第二位是駕駛，不在畫面上時是 null）、bed 醫院的床、pat 換床途中的病人、staff 院內人員
 * 病人換好床之後由傳送員推去床位（hosp-trip.js），組員留在檢傷台交班、簽紀錄表
 * @param {any} u @param {any} a HOSP_AT 的紀錄 @param {any} car hospvCar 的結果 @param {any} L @param {any} Q @param {ReturnType<typeof hospStage>} s
 */
function hospCrew(u, a, car, L, Q, s) {
  const b0 = Math.max(0, a.bay),
    n = Math.max(0, a.slot),
    bed = hospBedFor(u, b0, Q),
    rush = hospRush(u, bed),
    lane = hospLane(Q, n),
    up = -Math.PI / 2,
    tail = [car.x - Math.cos(car.hd) * 4, car.y - Math.sin(car.hd) * 4],
    // 精神專科只有一個出入口：先直直走完門禁再轉彎
    ym = Q.psy || rush ? L.walk : L.hall.y + 4.2,
    rx = bed.x - 0.74,
    ry = bed.y + bed.h / 2 + 0.1,
    p = (S.hospPt || []).find((/** @type {any} */ x) => x.u === u.id);
  if (p) HOSP_TRIP_LANE.set(p, n);
  /** @type {any} */
  const w = { st: null, man: [], bed: null, pat: null, staff: [], ecg: null };
  const C = {
    w, car, L, Q, bed, rush, ym, up, id: u.id % 40, tail, b0,
    el: s.el, t0: s.t0, p: s.p,
    load: !(u.hpt && !u.hpt.length), // 隨車支援的車推的是空床
    ecg: !!u.hpt && u.hpt.some((/** @type {any} */ x) => x.ecg), // 心臟主訴：換床後先做心電圖
    inn: [[tail[0], L.hall.y - 1.1], [L.door, L.hall.y - 1.1], [L.door, L.hall.y - 0.3], [L.door, ym]],
    // 換床的兩端：救護推床 → 醫院的床
    from: rush ? { x: rx, y: ry, a: up } : { x: lane.x, y: lane.y, a: up },
    to: rush ? { x: bed.x + bed.w / 2, y: ry, a: up } : { x: lane.x + HOSP_SPARE_DX, y: lane.y, a: up },
    park: [Q.lanes[0][0] + 1 + (b0 % 3) * 2.5, L.walk + (b0 > 2 ? 0.9 : -0.9)],
    desk: [Q.desk.x - 0.3 - (b0 % 3) * 0.75, Q.desk.y + 1.5],
  }; // prettier-ignore
  if (HOSP_CREW[s.k]) HOSP_CREW[s.k](C);
  return w;
}

/** 推床由車尾到換床的地方：一般個案進檢傷格，危急個案直接進急救室；r 為進度，前面是組員駕駛，進門後換院內的人接手 @param {any} C */
function hospCrewIn(C) {
  const { w, L, Q, el, t0, rush, from, car, id } = C,
    A = hospAlightT(t0), // 先下車
    e = el - t0.off - A,
    // 門在車尾後方時斜著走過去，不在車尾轉直角
    far = C.tail[0] - L.door > 3,
    pts = [C.tail, ...(far ? [[C.tail[0] - 1.7, L.hall.y - 1.1], ...C.inn.slice(1)] : C.inn), ...(rush ? [[from.x, L.walk], [from.x, from.y]] : [[from.x, C.ym], [from.x, from.y]])], // prettier-ignore
    avail =
      t0.tri - t0.off - A + (rush ? (t0.doc - t0.tri) * 0.5 : Math.min(1, (t0.doc - t0.tri) * (C.ecg ? 0.03 : 0.32))),
    v = hospGo(pts, e, avail),
    len = hospLen(pts),
    L1 = hospLen(pts.slice(0, 3)),
    e1 = (L1 / len) * Math.min(avail, len / HOSP_WALK), // 推到門口的時刻
    at = v.q * len,
    c = Math.cos(v.a) * 1.5,
    s = Math.sin(v.a) * 1.5,
    front = [v.x + c, v.y + s],
    door = [L.door + 1.3, L.hall.y + 1.1];
  if (e < 0) hospAlightOut(C, 1 + e / A, v.a);
  else {
    w.st = { x: v.x, y: v.y, a: v.a + (rush ? Math.PI : 0), pat: C.load ? 1 : 0 };
    w.man[0] = { x: v.x - c, y: v.y - s, a: v.a, mv: v.mv };
    if (far && at < 1.6) w.cut = car.x - 2.95;
  }
  // 戒護的員警跟在後面
  w.copAt = e < 0.2 ? { x: C.tail[0] + 0.7, y: C.tail[1], a: Math.PI, mv: 1 } : hospBehind(pts, v.q, 2.9, v.mv);
  if (e < 0.2) w.copAt.x += (0.2 - e) * 2;
  if (at < L1) {
    w.man[1] = hospAlightDrv(C, e + A, e1 + A);
    if (C.load && !rush) {
      const h = hospGo([hospPorterHome(L, Q), door], e + A, e1 + A);
      w.staff.push([h.x, h.y, h.mv ? h.a : -Math.PI / 2, 'porter', id, { step: h.mv ? hospStep(S.t) : 0 }]);
    }
  } else {
    // 駕駛走回車上，準備移車
    const b = hospGo([[L.door + 1, L.hall.y - 1.2], [C.tail[0] - 0.6, C.tail[1] + hospDrvSide(Q) * 1.5], [car.x + 1.4, car.y + hospDrvSide(Q) * 1.5]], e - e1, t0.doc - t0.off - A - e1 - 0.15); // prettier-ignore
    w.man[1] = b.q < 1 ? b : null;
    const h = hospStepTo(door, front, (e - e1) / 1.2, v.a);
    if (C.load || !v.mv) w.staff.push([h.x, h.y, v.mv ? v.a : v.a + Math.PI, rush ? 'nurse' : 'porter', id, { pose: 'hands', step: v.mv ? hospStep(S.t) : 0 }]); // prettier-ignore
  }
  if (!rush && C.load) w.bed = { ...C.to, pat: 0 };
}

/** 各階段的畫面 @type {Record<string, (C: any) => void>} */
const HOSP_CREW = {
  off(C) {
    hospCrewIn(C);
    if (C.rush) hospTeam(C.w, C.bed, C.id);
  },
  tri(C) {
    const { w, el, t0, rush, from, to, up, id, Q } = C,
      d = t0.doc - t0.tri,
      Lf = Math.min(2.8, d * (rush || C.ecg ? 0.45 : 0.65)), // 過床花的時間
      z = (el - (C.ecg ? t0.tri + Math.min(0.3, d * 0.05) : t0.doc - Lf)) / Lf;
    hospCrewIn(C);
    if (rush) hospTeam(w, C.bed, id);
    // 檢傷護理師由檢傷台走過來
    else if (C.load) {
      const h = hospStepTo([Q.desk.x - 0.4, Q.desk.y + 1.5], [to.x + 0.85, to.y - 0.4], (el - t0.tri) / Math.min(1.8, d * 0.4), Math.PI); // prettier-ignore
      w.staff.push([h.x, h.y, h.a, 'nurse', id, { step: h.mv ? hospStep(S.t, 2) : 0, pose: z > 0 && z < 1 ? 'hands' : '', clip: z > 0 && z < 1 ? 0 : 1 }]); // prettier-ignore
    }
    if (!C.load || z <= 0) return;
    // 數一二三，把病人從救護推床移到醫院的床；原本在床頭的人順勢接過醫院的床
    const m = hospStepTo([w.man[0].x, w.man[0].y], [from.x - 0.62, from.y + 0.1], z / 0.3, z < 0.3 ? up : 0),
      q = hosp01((z - 0.35) / 0.5);
    w.man[0] = { ...m, lift: 1 };
    const k = w.staff.findIndex((/** @type {any} */ x) => x[3] === (rush ? 'nurse' : 'porter')),
      h = hospStepTo([from.x, from.y - 1.5], [to.x, to.y - 1.5], z / 0.3, Math.PI / 2);
    w.staff[k] = [h.x, h.y, h.a, rush ? 'nurse' : 'porter', id, { pose: 'hands' }];
    w.st = { ...from, pat: q ? 0 : 1 };
    if (q) w.pat = hospMix(from, to, gateEase(q));
    if (C.ecg && z > 1) w.ecg = { ...to, p: hosp01(((z - 1) * Lf) / (d * 0.5)) };
  },
  // 把空推床拉到走道旁放好，跟醫師交班；駕駛在車上移車
  doc(C) {
    const { w, el, t0, from, rush } = C,
      e = el - t0.doc,
      d = t0.sign - t0.doc,
      [st, dir] = hospCrewPark(C, e - 0.4, d * (rush ? 0.9 : 0.55) - 0.4);
    w.st = st;
    // 人在前面拉
    const q = hosp01(e / 0.4),
      h = [st.x + dir[0] * 1.5, st.y + dir[1] * 1.5];
    w.man[0] =
      q < 1
        ? hospStepTo([from.x - 0.62, from.y + 0.1], h, q, 0)
        : { x: h[0], y: h[1], a: st.mv ? Math.atan2(dir[1], dir[0]) : 0, mv: st.mv, push: st.mv };
    if (!rush && C.load && e < 1.8) {
      const { to, Q } = C,
        v = hospStepTo([to.x + 0.85, to.y - 0.4], [Q.desk.x - 0.4, Q.desk.y + 1.5], e / 1.8, 0);
      w.staff.push([v.x, v.y, v.a, 'nurse', C.id, { step: hospStep(S.t, 2) }]);
    }
    if (rush) hospTeam(w, C.bed, C.id);
  },
  // 走到檢傷台等簽名
  sign(C) {
    const { w, el, t0, desk } = C,
      [st, dir] = hospCrewPark(C, 99, 1),
      v = hospGo([[st.x + dir[0] * 1.5, st.y + dir[1] * 1.5], [desk[0], C.L.walk - 0.6], desk], el - t0.sign, (t0.end - t0.sign) * 0.7); // prettier-ignore
    w.st = st;
    w.man[0] = v.mv ? v : { x: desk[0], y: desk[1], a: -Math.PI / 2, clip: 1, mv: 0 };
  },
  // 回去拿推床，推回車上；駕駛在車尾等著開門
  end(C) {
    const { w, L, el, t0, desk, car, tail } = C,
      e = el - t0.end,
      d = t0.T - t0.end,
      [st] = hospCrewPark(C, 99, 1),
      t1 = Math.min(d * 0.25, hospLen([desk, [st.x + 1.5, st.y]]) / HOSP_WALK),
      side = car.hd < -0.1 ? [Math.sin(-car.hd) * 1.25, 0] : [0, 1.25];
    w.man[1] = hospGo([[car.x + side[0], car.y - 1.4 * (side[0] ? 1 : 0)], [tail[0] + (side[0] ? 1 : 0), tail[1] - 0.4]], e, d * 0.5); // prettier-ignore
    if (e < t1) {
      const v = hospGo([desk, [desk[0], L.walk - 0.6], [st.x + 1.5, st.y]], e, t1);
      w.st = st;
      w.man[0] = v;
      return;
    }
    const pts = [[st.x, st.y], [L.door, st.y], ...C.inn.slice(0, 3).reverse(), tail], // prettier-ignore
      v = hospGo(pts, e - t1, d - t1 - 0.2),
      turn = Math.round((st.a - Math.PI) / Math.PI) * Math.PI;
    if (v.q >= 1)
      return void (w.man[0] = { x: v.x - Math.cos(v.a) * 1.5, y: v.y - Math.sin(v.a) * 1.5, a: v.a, mv: 0 });
    w.st = { x: v.x, y: v.y, a: v.a + turn, pat: 0 };
    w.man[0] = { x: v.x - Math.cos(v.a) * 1.5, y: v.y - Math.sin(v.a) * 1.5, a: v.a, mv: 1, push: 1 };
  },
};

/** 空推床由換床的地方拉到走道旁：回傳推床與行進方向 @param {any} C @param {number} e @param {number} avail @returns {[any, number[]]} */
function hospCrewPark(C, e, avail) {
  const { from, park, rush } = C,
    v = hospGo([[from.x, from.y], [from.x, park[1]], park], e, avail),
    f = Math.abs(park[0] - from.x) < 0.7 ? 0 : park[0] > from.x ? 0 : Math.PI,
    hd = v.q >= 1 ? f : v.a;
  return [{ x: v.x, y: v.y, a: hd + (rush ? 0 : Math.PI), pat: 0, mv: v.mv }, [Math.cos(hd), Math.sin(hd)]];
}

/** 急救室裡等著接手的醫師與護理師 @param {any} w @param {any} bed @param {number} id */
function hospTeam(w, bed, id) {
  const x = bed.x + bed.w + 0.6;
  w.staff.push([x, bed.y + 0.4, Math.PI, 'scrub', id, { pose: 'hands' }]);
  w.staff.push([x, bed.y + 1.4, Math.PI, 'nurse', id + 1, { pose: 'hands' }]);
}

/** 車上這位病人的編號：到院後與床上是同一個人 @param {any} u */
const hospPtId = (u) => ((S.hospPt || []).find((x) => x.u === u.id) || { n: u.id }).n;

/** 到院前心跳停止：壓胸的人跟著推床一起走，進門後換護理師；有自動心肺復甦機就由機器壓 @param {any} G @param {any} u @param {any} w @param {number} id */
function hospCprRun(G, u, w, id) {
  const s = w.pat || w.st,
    p = u.hpt && u.hpt[0];
  if (!p || p.d !== 'ohca' || !s || (s === w.st && !s.pat)) return;
  if (u.vstats && u.vstats.lucasOn) return G.at(s.x, s.y, s.a + Math.PI, 0.15, () => tacLucasDraw(G.g, 6.8, G.t));
  const hd = s.a + Math.PI,
    mv = w.man[0] && w.man[0].mv ? 1 : 0,
    // 站在身體側邊、胸口的位置，面向病人
    x = s.x + Math.cos(hd) * 0.25 - Math.sin(hd) * 0.85,
    y = s.y + Math.sin(hd) * 0.25 + Math.cos(hd) * 0.85,
    o = { pose: 'aid', step: mv ? hospStep(G.t, 1) : 0 };
  if ((u.crew || 2) > 2) hospEmsMan(G, u, { x, y, a: hd - Math.PI / 2, aid: 1 }, 2, !!mv, false);
  else if (s.y > HOSPV_TOP) G.staff(x, y, hd - Math.PI / 2, 'nurse', id + 2, o);
}

/** 正在下車：推床與後面的救護員只畫出了車尾的部分，其餘被車身蓋住 @param {any} G @param {any} u @param {any} w @param {boolean} crit @param {number} id */
function hospCrewCut(G, u, w, crit, id) {
  const { g, m } = G,
    x = G.X(w.cut);
  g.save();
  g.beginPath();
  g.rect(G.st.mir ? x : 0, 0, G.st.mir ? HOSPV_W * m - x : x, HOSPV_TOP * m);
  g.clip();
  hospCot(G, w.st, crit, undefined, id);
  hospEmsMan(G, u, w.man[0], 0, !!w.man[0].mv, true);
  g.restore();
  for (const s of w.staff) G.staff(...s);
  if (w.man[1]) hospEmsMan(G, u, w.man[1], 1, !!w.man[1].mv, false);
}

/** 畫出一組：救護推床、醫院的床、病人、組員與院內人員 @param {any} G @param {any} u @param {any} w */
function hospCrewDraw(G, u, w) {
  const crit = hospCrit(u),
    id = hospPtId(u);
  if (w.bed && w.ecg) w.bed.ecg = 1;
  if (w.bed) hospCot(G, w.bed, crit, '#7fa8bd', id);
  if (w.cut !== undefined) return hospCrewCut(G, u, w, crit, id);
  if (w.st) hospCot(G, w.st, crit, undefined, id);
  if (w.pat) hospPatient(G, w.pat, crit, id, 1);
  hospCprRun(G, u, w, id);
  if (w.ecg) hospEcgOn(G, w.ecg, !!civLook(id + G.st.sd * 13, hospBedLook(G.st, id)).fem);
  for (const s of w.staff) G.staff(...s);
  w.man.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    if (q) hospEmsMan(G, u, q, i, !!q.mv, !!q.push || !!q.lift || (!i && !!w.st && !!q.mv && !!w.st.pat));
  });
}

/** 檢傷區：地面標線、沒人用的空床與等著推床的傳送員 @param {any} G @param {any} L @param {any} Q @param {ReadonlyArray<{ u: any, a: any, s: any }>} crews @param {ReadonlyArray<{ i: number }>} trips 還在路上的病床 @returns {number[] | null} 傳送員的位置 */
function hospTriage(G, L, Q, crews, trips) {
  const y = L.hall.y,
    x0 = Q.lanes[0][0] - 0.75;
  G.R(x0, y + 0.3, Q.lanes[1][0] + HOSP_SPARE_DX + 0.75 - x0, 3.6, 'rgba(233,161,59,.16)');
  const used = new Set(),
    rush = (/** @type {any} */ u, /** @type {any} */ a) => hospRush(u, hospBedFor(u, Math.max(0, a.bay), Q)),
    busy =
      trips.length > 0 ||
      crews.some((c) => ['off', 'tri'].includes(c.s.k) && !(c.u.hpt && !c.u.hpt.length) && !rush(c.u, c.a));
  for (const { u, a, s } of crews) if (['off', 'tri'].includes(s.k) && !rush(u, a)) used.add(Math.max(0, a.slot) % 2);
  for (const v of trips) used.add(v.i % 2);
  for (let i = 0; i < 2; i++) {
    const l = hospLane(Q, i);
    if (!used.has(i)) hospCot(G, { x: l.x + HOSP_SPARE_DX, y: l.y, a: -Math.PI / 2, pat: 0 }, false, '#7fa8bd');
  }
  if (busy) return null;
  const at = hospPorterHome(L, Q);
  G.staff(at[0], at[1], Math.PI, 'porter', 2, {});
  return at;
}
