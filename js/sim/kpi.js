// 到場時間 KPI：首車到場時效、跨區支援比例；每日結算只影響評鑑（書面績效），議員質詢則是每週週報（js/sim/council.js）
// 民意不看每日達成率，只在個案首車明顯太晚到時當下扣分
// 成立分隊前的效益預覽（預估回本天數、近期落在新轄區的案件）也在這裡計算
// 不使用亂數，不影響進線抽樣
'use strict';
const KPI_T = 45; // 首車到場目標（模擬秒；與救護評核「到場時效尚可」門檻一致）
const KPI_GOAL = 0.7; // 目標達成率
const KPI_REC = 300; // 保留最近幾件案件的到場紀錄（供預覽與轄區分析）
const KPI_MIN_N = 4; // 一天至少幾件才結算

function kpiEnsure() {
  if (!S.kpi || typeof S.kpi !== 'object') S.kpi = { rec: [], last: null };
  if (!Array.isArray(S.kpi.rec)) S.kpi.rec = [];
  return S.kpi;
}

/** 案件所屬轄區分隊（最近的一般分隊，與人事系統同一判定）；nst 可指定「假設已成立到第幾隊」 */
function kpiHome(x, y, nst) {
  const n = nst != null ? nst : S.nst;
  let bi = -1,
    bd = Infinity;
  for (let si = 0; si < n; si++) {
    const p = SPOT[si];
    if (!p || SFIX[p.n]) continue;
    const d = (p.x[0] - x) ** 2 + (p.x[1] - y) ** 2;
    if (d < bd) {
      bd = d;
      bi = si;
    }
  }
  return bi;
}

/** 首車到場時記下是哪一隊（statsOnArrive 在設定 tArr 前呼叫） */
function kpiOnArrive(u, inc) {
  if (!inc || inc.tArr || inc.kpiFs != null) return;
  inc.kpiFs = u && u.si != null && !u.ma ? u.si : -1;
  kpiLatePub(inc, S.t - inc.t0);
}

/** 首車明顯太晚到（超過救護評核「過慢」門檻）：民眾當下就有感，扣民意；危急個案門檻較嚴、扣較多 */
function kpiLatePub(inc, arr) {
  if (inc.train || inc.drill) return;
  const d = KIND[inc.k] || {};
  if (d.fake || d.duty || KIND_SET.insp.has(inc.k) || inc.k === 'hoax') return;
  const crit = isEmsCritical(inc);
  const T = crit ? EMS_ARR_CRIT[3] : EMS_ARR_STD[3];
  if (!(arr > T)) return;
  const amp = (crit ? 2 : 1) * (1 + (d.lv || 0) * 0.3 + (d.big ? 0.5 : 0));
  pubAdd(-Math.min(0.4, 0.1 + (arr - T) * 0.005) * amp, '到場太慢');
}

/** 結案或逾時時寫入到場紀錄 */
function kpiRecord(inc) {
  if (!inc || inc.train || inc.drill || TRAIN.inc) return;
  const d = KIND[inc.k] || {};
  if (d.fake || d.duty || KIND_SET.insp.has(inc.k)) return;
  const K = kpiEnsure();
  const arr = inc.tArr && inc.tArr >= inc.t0 ? Math.round(inc.tArr - inc.t0) : -1;
  const h = kpiHome(inc.x, inc.y);
  const fs = inc.kpiFs != null ? inc.kpiFs : -1;
  K.rec.unshift({
    d: S.day,
    x: inc.x,
    y: inc.y,
    a: arr,
    l: arr < 0 || arr > KPI_T ? 1 : 0,
    c: arr >= 0 && h >= 0 && fs !== h ? 1 : 0,
    h,
  });
  if (K.rec.length > KPI_REC) K.rec.length = KPI_REC;
}

/** 某天（或最近 days 天）的 KPI 摘要 */
function kpiSummary(day, days) {
  return days ? kpiRange(S.day - days + 1, S.day, 2) : kpiRange(day, day, 2);
}

/** 第 lo～hi 天的 KPI 摘要；最差轄區至少要有 minLate 件逾時（同數比跨區件數） */
function kpiRange(lo, hi, minLate) {
  const rs = kpiEnsure().rec.filter((r) => r.d >= lo && r.d <= hi);
  const n = rs.length,
    ok = rs.filter((r) => !r.l).length,
    cross = rs.filter((r) => r.c).length;
  const arrs = rs.filter((r) => r.a >= 0);
  const avg = arrs.length ? Math.round(arrs.reduce((s, r) => s + r.a, 0) / arrs.length) : 0;
  /** @type {Record<number, {n:number, late:number, cross:number}>} */
  const by = {};
  for (const r of rs) {
    const b = by[r.h] || (by[r.h] = { n: 0, late: 0, cross: 0 });
    b.n++;
    b.late += r.l;
    b.cross += r.c;
  }
  let worst = null;
  for (const k in by) {
    const b = by[k];
    if (b.late >= minLate && (!worst || b.late > worst.late || (b.late === worst.late && b.cross > worst.cross)))
      worst = { si: +k, ...b };
  }
  return { n, ok, rate: n ? ok / n : 1, cross, crossRate: n ? cross / n : 0, avg, worst };
}

/** 每日結算（換日後呼叫，結算前一天）：達成率高於目標加分、低於目標扣分（只動評鑑） */
function kpiDaily() {
  const K = kpiEnsure();
  const day = S.day - 1;
  const sm = kpiSummary(day);
  if (sm.n < KPI_MIN_N) {
    K.last = { day, n: sm.n, skip: 1 };
    return;
  }
  const dv = sm.rate - KPI_GOAL;
  const dRep = Math.round(Math.max(-4, Math.min(3, dv * 30)) * 10) / 10;
  repAdd(dRep, '到場時間達成率');
  const w = sm.worst && SPOT[sm.worst.si] ? sm.worst : null;
  K.last = {
    day,
    n: sm.n,
    rate: Math.round(sm.rate * 100),
    cross: sm.cross,
    avg: sm.avg,
    dRep,
    worst: w ? { si: w.si, n: w.n, late: w.late, cross: w.cross } : null,
  };
}

/** 分隊接線點到座標的距離平方 @param {number} si @param {number} x @param {number} y */
const kpiDist2 = (si, x, y) => (SPOT[si].x[0] - x) ** 2 + (SPOT[si].x[1] - y) ** 2;

/** 成立候選分隊 i 的效益預覽：每日淨收支、回本天數、近期落在新轄區的案件 @param {number} [i] @param {string} [z] 規模 @param {string} [fac] 四樓設施 */
function kpiNewStationPreview(i, z, fac) {
  const si = i != null ? i : S.nst;
  const p = SPOT[si];
  if (!p) return null;
  const codes = econNewStationCodes(si);
  const b0 = econDailyBudget(S.day, S.rep, S.nst).gross,
    b1 = econDailyBudget(S.day, S.rep, S.nst + 1).gross;
  const seats = codes.reduce((s, c) => s + (HR_SEATS[c] || 2), 0);
  const auth = Math.max(6, Math.ceil(seats * (typeof HR_AUTH_K === 'number' ? HR_AUTH_K : 2.2)));
  let burden = 0,
    ot = 0;
  if (typeof HR_STAFF_DAY === 'number') {
    const H = hrEnsure();
    let tot = 0;
    for (const s of H.st) if (s) tot += s.staff;
    burden = (Math.max(0, tot + auth - H.base) - Math.max(0, tot - H.base)) * HR_STAFF_DAY;
    ot = hrOtLocal(H.ot, auth) + hrPayCost(H.pay, auth);
  }
  const fleet =
    typeof FLEET_MAINT_K === 'number' ? codes.reduce((s, c) => s + (CODE[c].c || 0) * FLEET_MAINT_K * 0.6, 0) : 0;
  const bld = ECON.bldUpkeep + STN_SIZES[z || 'M'].up + (fac ? STN_FAC[fac].up : 0);
  const ops = ECON.opsSt + codes.length * ECON.opsVeh + auth * ECON.opsStaff;
  const net = Math.round(b1 - b0 - burden - ot - fleet - bld - ops);
  const cost0 = econNewStationCost(si, z, fac).total;
  const payback = net > 0 ? Math.ceil(cost0 / net) : 0;
  // 最近 7 天落在新分隊轄區的案件
  const mine = (/** @type {any} */ r) => {
    const h = kpiHome(r.x, r.y);
    return !SFIX[p.n] && (h < 0 || kpiDist2(si, r.x, r.y) < kpiDist2(h, r.x, r.y));
  };
  const rs = kpiEnsure().rec.filter((r) => r.d > S.day - 7 && mine(r));
  const late = rs.filter((r) => r.l).length,
    cross = rs.filter((r) => r.c).length;
  const arrs = rs.filter((r) => r.a >= 0);
  const avg = arrs.length ? Math.round(arrs.reduce((s, r) => s + r.a, 0) / arrs.length) : 0;
  return {
    si,
    n: p.n,
    budget: Math.round(b1 - b0),
    cost: Math.round(burden + ot + fleet + bld),
    net,
    payback,
    cases: rs.length,
    late,
    cross,
    avg,
  };
}
