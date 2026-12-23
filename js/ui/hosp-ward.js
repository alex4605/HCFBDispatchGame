// 醫院俯視圖的病人與門禁：病床占用、病人在院內移動、精神專科的單一出入口（鐵門、金屬探測門、保全）、院內走動的人
// 座標都用公尺，只讀 S.hospPt 不寫
'use strict';

/** 病人換位置時推床走多久（秒） */
const HOSP_MOVE_T = 4;

/** 病人的床：急救室、急診外科或內科（精神專科不分）、留觀區；在專科空間時回傳 null @param {any} p @param {string} loc @param {any} Q */
function hospBedAt(p, loc, Q) {
  if (loc === 'resus' && Q.resus.length) return Q.resus[(p.b || 0) % Q.resus.length];
  if (loc !== 'ed' && loc !== 'obs') return null;
  const L = Q.beds.filter((/** @type {any} */ b) => Q.psy || (loc === 'obs' ? b.z > 1 : b.z === (p.z ? 1 : 0)));
  return L[((loc === 'obs' ? p.o : p.e) || 0) % L.length];
}

/** 由床邊走到主走道的路徑；急救室直接開在大廳走道上 @param {any} b @param {any} L */
function hospWayBed(b, L) {
  const x = b.x + b.w / 2;
  return b.rs ? [[x, b.y - 0.9], [x, L.walk], [L.ex, L.walk]] : [[x, b.ay], [L.ex, b.ay]]; // prettier-ignore
}

/** 由檢傷區（x 位置）推到床邊的路徑 @param {any} b @param {any} L @param {number} x */
function hospWayIn(b, L, x) {
  const way = hospWayBed(b, L).reverse();
  return [[x, L.walk], ...(b.rs ? way.slice(1) : [[L.ex, L.walk], ...way])];
}

/** 病人要送去哪：依到院時排定的床；沒有紀錄（演訓、舊存檔）時危急進急救室、其他到觀察床 @param {any} u @param {number} n 暫停格編號 @param {any} Q */
function hospBedFor(u, n, Q) {
  const p = (S.hospPt || []).find((x) => x.u === u.id),
    crit = p ? !!p.c : !!u.hcrit,
    resus = p ? p.pl[0][0] === 'resus' : crit,
    src = hospBedAt(p || { e: n, b: n }, resus ? 'resus' : 'ed', Q);
  return { ...src, crit, src };
}

/**
 * 每張床上是誰：先放救護車送來的病人，其餘依看板的占用數補滿
 * @param {any} Q @param {any} E @param {number} hi @param {ReadonlyArray<{ u: any, a: any, s: any }>} crews
 * @returns {Map<any, { c: number } | false>}
 */
function hospOccupy(Q, E, hi, crews) {
  const M = new Map();
  for (const { p, loc, t0, i } of hospPts(hi)) {
    const b = hospBedAt(p, loc, Q);
    if (b) M.set(b, i && hospMoveP(t0) < 1 ? false : { c: p.c });
  }
  // 還沒過床的：床先留著
  for (const { u, a, s } of crews) {
    const b = hospBedFor(u, Math.max(0, a.bay), Q),
      at = hospRush(u, b) ? 0 : HOSP_VIEW_BED;
    if (['arr', 'off', 'tri'].includes(s.k) || (s.k === 'doc' && s.p < at)) M.set(b.src, false);
  }
  const fill = (/** @type {any[]} */ L, /** @type {number} */ on, /** @type {number} */ c) => {
    let n = on - L.filter((b) => M.has(b)).length;
    const k = L.length % 7 ? 7 : 5;
    for (let i = 0; i < L.length && n > 0; i++) {
      const b = L[(i * k + 3) % L.length];
      if (M.has(b)) continue;
      M.set(b, { c });
      n--;
    }
  };
  fill(Q.resus, E.resusUsed, 1);
  for (const v of E.zones)
    fill(
      Q.beds.filter((/** @type {any} */ b) => b.z === v.z),
      v.used,
      0,
    );
  return M;
}

/** 換位置的動畫進度（戰略快轉時跟著拉長） @param {number} t0 */
const hospMoveP = (t0) => Math.min(1, (S.t - t0) / (HOSP_MOVE_T * gateRate));

/**
 * 正在院內移動的病人：由醫護推床，沿主走道前往下一站
 * @param {any} G @param {any} L @param {any} Q @param {number} hi @param {(loc: string) => number[][] | null} room 專科空間的路徑
 */
function hospMoves(G, L, Q, hi, room) {
  for (const { p, loc, t0, i } of hospPts(hi)) {
    const q = hospMoveP(t0);
    if (!i || q >= 1) continue;
    const way = (/** @type {string} */ at) => room(at) || hospWayBed(hospBedAt(p, at, Q), L);
    const v = hospAlong([...way(p.pl[i - 1][0]), ...way(loc).reverse()], gateEase(q), 0.7);
    hospGurney(G, v, p.c, p.n, S.t);
  }
}

/** 院內移動：傳送員推床，頭朝前進方向 @param {any} G @param {{ x: number, y: number, hd: number }} v @param {number} c 危急 @param {number} id @param {number} t */
function hospGurney(G, v, c, id, t) {
  const cx = Math.cos(v.hd),
    cy = Math.sin(v.hd);
  hospCot(G, { x: v.x, y: v.y, a: v.hd + Math.PI, pat: 1 }, !!c);
  // 護理師隨行；危急病人另有醫師跟著
  G.staff(v.x - cx * 1.5, v.y - cy * 1.5, v.hd, 'porter', id, { step: hospStep(t), pose: 'hands' });
  G.staff(v.x + cx * 0.3 - cy * 0.75, v.y + cy * 0.3 + cx * 0.75, v.hd, 'nurse', id + 1, { step: hospStep(t, 2) });
  if (c) G.staff(v.x + cx * 0.3 + cy * 0.75, v.y + cy * 0.3 - cx * 0.75, v.hd, 'doc', id, { step: hospStep(t, 4) });
}

/** 精神專科門禁的範圍：外側鐵門在牆上，內側鐵門通大廳 */
const HOSP_GATE_W = 2.3;
const HOSP_GATE_H = 4;

/**
 * 精神專科的單一出入口：鐵門 → 金屬探測門 → 鐵門，保全在旁邊的檯子；兩道門不會同時打開
 * @param {any} G @param {any} L @param {number[][]} near 正在通過的人（公尺）
 */
function hospPsyGate(G, L, near) {
  const x = L.door,
    y = L.hall.y,
    w = HOSP_GATE_W,
    h = HOSP_GATE_H,
    wall = '#56636f';
  G.R(x - w, y, w * 2, h, '#bcc7ce');
  G.R(x - w, y, 0.22, h, wall);
  G.R(x + w - 0.22, y, 0.22, h, wall);
  const at = (/** @type {number} */ gy) => near.some((q) => Math.abs(q[0] - x) < w && Math.abs(q[1] - gy) < 1.7);
  const inner = at(y + h),
    outer = !inner && at(y);
  // 鐵門：直條柵欄，有人要過時往兩側滑開
  const gate = (/** @type {number} */ gy, /** @type {boolean} */ open) => {
    const s = open ? 1.25 : 0;
    for (const d of [-1, 1]) {
      const x0 = d < 0 ? x - 1.4 - s : x + s;
      G.R(x0, gy - 0.14, 1.4, 0.28, '#475569');
      for (let i = 0; i < 4; i++) G.R(x0 + 0.12 + i * 0.36, gy - 0.22, 0.12, 0.44, '#94a3b8');
    }
    for (const d of [-1, 1]) G.R(x + (d < 0 ? -w : 1.4), gy - 0.14, w - 1.4, 0.28, wall);
    G.R(x + w - 0.6, gy - 0.32, 0.36, 0.36, open ? '#22c55e' : '#ef4444');
  };
  gate(y - 0.15, outer);
  gate(y + h, inner);
  // 金屬探測門
  const hit = near.some((q) => Math.abs(q[0] - x) < 1.2 && Math.abs(q[1] - y - 2) < 0.9);
  G.R(x - 1.05, y + 1.75, 0.4, 0.55, '#334155');
  G.R(x + 0.65, y + 1.75, 0.4, 0.55, '#334155');
  G.R(x - 0.65, y + 1.95, 1.3, 0.14, hit ? '#f59e0b' : '#22c55e');
  // 保全與置物籃檯
  G.R(x + w + 0.15, y + 0.5, 0.8, 2.6, '#8b6b4c');
  G.R(x + w + 0.3, y + 0.8, 0.5, 0.6, '#60a5fa');
  G.R(x + w + 0.3, y + 1.8, 0.5, 0.5, '#1f2937');
  G.staff(x + w + 1.5, y + 1.7, Math.PI, 'guard', 1, {});
  G.staff(x - 1.5, y + 2.9, hit ? -Math.PI / 4 : 0, 'guard', 2, { pose: hit ? 'detect' : '' });
}

/** 掛號櫃檯、輪椅、地面引導線等擺設 @param {any} G @param {any} L @param {any} Q */
function hospHallDeco(G, L, Q) {
  const h = L.hall,
    y = L.walk;
  // 地面引導線：紅往急救室、黃沿主走道往病床、綠往掛號
  const rx = Q.resus[0].x + 0.8;
  G.R(Math.min(rx, L.door), y - 0.55, Math.abs(rx - L.door), 0.12, 'rgba(200,60,50,.55)');
  G.R(L.door + 0.8, y - 0.3, L.ex - L.door - 0.8, 0.12, 'rgba(214,158,46,.6)');
  G.R(L.ex, y - 0.3, 0.12, h.y + h.h - y - 6, 'rgba(214,158,46,.6)');
  G.R(h.x + 1.2, y - 0.3, L.door - h.x - 2, 0.12, 'rgba(47,133,90,.55)');
  // 掛號批價：靠左牆的櫃檯，面對候診椅
  G.R(h.x + 2, h.y + 0.6, 0.6, 3.6, G.st.wood);
  for (let i = 0; i < 2; i++) {
    G.R(h.x + 2.1, h.y + 1 + i * 1.8, 0.4, 0.8, '#1f2937');
    G.staff(h.x + 1.1, h.y + 1.4 + i * 1.8, 0, 'tech', i, { pose: 'hands' });
  }
  G.T('掛號', h.x + 1.5, h.y + 4.35, 0.8, '#2f6b4a', 600);
  // 牆邊的輪椅
  const wx = h.x + h.w - 1.1;
  for (let i = 0; i < 2; i++) {
    G.R(wx, h.y + 0.6 + i * 0.95, 0.7, 0.55, '#334155');
    G.R(wx + 0.1, h.y + 0.65 + i * 0.95, 0.45, 0.45, '#5b8fb0');
  }
}

/** 候診病人被叫號：起身到檢傷，再由護理師帶到觀察床；正在檢傷台前時回傳位置 @param {any} G @param {any} L @param {any} Q @param {number} hi @param {number} t */
function hospWalkIn(G, L, Q, hi, t) {
  const per = 38,
    q = (t / per + hi * 0.37) % 1,
    n = Math.floor(t / per + hi * 0.37),
    b = Q.beds[(n * 5 + hi) % Q.beds.length],
    tri = [Q.desk.x + 1.2, Q.desk.y + 1.7],
    seat = [L.hall.x + 5.2, L.hall.y + 4.3];
  const sick = ['', 'sling', 'mask', 'head'][n % 4],
    o = { sick, walk: hospStep(t), arms: n % 4 ? '' : 'belly' };
  if (q < 0.25) {
    const v = hospAlong([seat, [seat[0], L.walk], [tri[0], L.walk], tri], q / 0.25, 0.5);
    G.civ(v.x, v.y, v.hd, n + 100, o);
  } else if (q < 0.57) {
    G.civ(tri[0], tri[1], -Math.PI / 2, n + 100, { ...o, walk: 0 });
    return tri;
  } else if (q < 0.87) {
    const pts = [tri, ...hospWayIn(b, L, tri[0])],
      k = (q - 0.57) / 0.3,
      v = hospAlong(pts, k, 0.5),
      w = hospAlong(pts, Math.min(1, k + 0.05), 0.5);
    G.civ(v.x, v.y, v.hd, n + 100, o);
    if (k < 0.94) G.staff(w.x, w.y, w.hd, 'nurse', n, { clip: 1, step: hospStep(t) });
  }
  return null;
}
