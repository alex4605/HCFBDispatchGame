// 到院交接：急診壓床（醫院越滿交接越久，EMOC 分流協調員可減半）、醫院拒收改送重度級醫院
'use strict';

/** 醫院座標（左上格） */
const emsXHospXY = (H) => (H && H.p ? H.p : [0, 0]);

/** EMOC 快照快取（每 5 秒模擬時間更新一次，避免每次交接重算） */
let EMSX_SNAP = /** @type {any} */ (null);
let EMSX_SNAP_T = -1;
function emsXSnap() {
  if (!EMSX_SNAP || Math.abs(S.t - EMSX_SNAP_T) >= 5 || EMSX_SNAP_S !== S) {
    EMSX_SNAP = emocSnapshot();
    EMSX_SNAP_T = S.t;
    EMSX_SNAP_S = S;
  }
  return EMSX_SNAP;
}
let EMSX_SNAP_S = /** @type {any} */ (null);

/** 最近醫院索引 */
function emsXHospAt(x, y) {
  let bi = -1,
    bd = 1e9;
  for (let i = 0; i < HOSP.length; i++) {
    const p = emsXHospXY(HOSP[i]);
    const d = Math.abs(p[0] - x) + Math.abs(p[1] - y);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  }
  return bi;
}

/** 到院交接的基本秒數，與車輛清消的秒數 */
const HAND_BASE = 26;
const HAND_CLEAN = 6;

/**
 * 到院交接等待秒數：基本 26 秒 × 車載交接倍率 × 急診壅塞倍率
 * 急診使用率超過 70% 起逐步加長，滿載最多 2.6 倍；危急個案遇急救室滿床再加 0.5 倍；分流協調員讓壅塞延誤減半
 */
function emsHandoverWait(u) {
  // 協作默契：與急診交接格式越一致，檢傷越快接手
  const base = HAND_BASE * (u.vstats ? u.vstats.handoverMult || 1 : 1) * syncErMult();
  syncOp('er');
  let f = 1;
  const snap = emsXSnap();
  const hi = HOSP.length ? emsXHospAt(Math.round(u.x), Math.round(u.y)) : -1;
  const h = snap && hi >= 0 ? snap.hospitals[hi] : null;
  if (h) {
    let extra = Math.max(0, Math.min(1, (h.edPct - 70) / 30)) * 1.6;
    const inc = u.inc != null ? findInc(u.inc) : null;
    if (inc && inc.pm && (inc.pm.als || inc.pm.ohca) && h.resusAvail === 0) extra += 0.5;
    const X = emsXEnsure();
    if (X.coord) extra *= 0.5;
    f += extra;
    if (extra > 0) {
      X.offload += base * extra;
    }
  }
  const ci = u.inc != null ? findInc(u.inc) : null;
  const down = emsCaseDownWait(ci);
  const T = Math.max(12, Math.round(base * f)) + down;
  hospHandStart(u, T, base * (f - 1), down);
  hospAdmit(u, hi, T);
  hospReviewMark(u, hi);
  return T;
}

/** 改送目的地：醫院拒收後指定的重度級醫院 */
function emsRedirDest(u) {
  return u.hTo != null && HOSP[u.hTo] ? HOSP[u.hTo] : null;
}

/** 須專科處置的個案（心導管、中風、重大創傷、OHCA） */
const emsNeedsSpec = (u) => !!u.hcrit;

/**
 * 到院時醫院拒收（低機率）：急診塞不下或該院無對應專科醫師時，改送最近有量能、且有這類重度級能力的醫院
 * 回傳 true 表示已改道，呼叫端不要進入交接
 */
function emsHospRefuse(u) {
  if (u.hTo != null || !HOSP.length) return false;
  const snap = emsXSnap();
  if (!snap) return false;
  const hi = emsXHospAt(Math.round(u.x), Math.round(u.y));
  const h = snap.hospitals[hi];
  if (!h || h.tier === 'heavy' || h.tier === 'psych') return false;
  // 中度級醫院另有這類重度級能力的，不會以沒有專科或急救室滿床拒收
  const d = u.hpt && u.hpt.length ? hospMainPt(u).d : '',
    able = hospTakes(emocHospMeta(hi, HOSP[hi].n), d);
  let p = 0;
  let why = '';
  if (h.edPct >= (able ? 98 : 95)) {
    p += 0.08;
    why = '急診滿床塞不下';
  }
  if (emsNeedsSpec(u) && !able && (h.resusAvail === 0 || h.tier === 'basic')) {
    p += 0.06;
    why = why || '無對應專科醫師';
  }
  if (!p || rng() >= p) return false;
  let to = -1,
    td = 1e9;
  const fp = emsXHospXY(HOSP[hi]);
  for (const o of snap.hospitals) {
    if (o.idx === hi || o.idx >= HOSP.length || o.edPct >= 98 || o.tier === 'psych') continue;
    if (!hospTakes(emocHospMeta(o.idx, o.name), d)) continue;
    const q = emsXHospXY(HOSP[o.idx]);
    const far = Math.abs(q[0] - fp[0]) + Math.abs(q[1] - fp[1]);
    if (far < td) {
      td = far;
      to = o.idx;
    }
  }
  if (to < 0) return false;
  u.hTo = to;
  const r = toHosp(u);
  if (!r.p || !r.p.length) {
    u.hTo = undefined;
    return false;
  }
  u.path = r.p;
  orientUnitToPath(u, r.p);
  const X = emsXEnsure();
  X.ref++;
  X.refLog.push({ day: S.day, from: HOSP[hi].n, to: HOSP[to].n, why });
  if (X.refLog.length > 20) X.refLog.shift();
  emsStress(0.3);
  stnRemember(u.si, { f: 'refuse', h: HOSP[hi].n, h2: HOSP[to].n });
  msg = (u.cs || u.code) + '：' + HOSP[hi].n + '拒收（' + why + '），改送' + HOSP[to].n;
  return true;
}

/**
 * 一般救護案件後送到院：和結案後才後送的車用同一套拒收規則，改送後案件跟著救護車繼續走
 * 戰術現場、歷史性案件與演訓的後送不適用 @param {any} u @returns {boolean} 已改道
 */
function emsTxRefuse(u) {
  const inc = u.inc != null ? findInc(u.inc) : null;
  if (!inc || inc.train || !isEmsCase(inc) || !emsHospRefuse(u)) return false;
  const r = emsXEnsure().refLog.slice(-1)[0];
  radio(inc, u.cs, r.from + '無法收治（' + r.why + '），改送' + r.to + '。');
  return true;
}
