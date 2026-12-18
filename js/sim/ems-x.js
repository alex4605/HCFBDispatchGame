// 緊急救護延伸系統：院際轉送、急診壓床（延遲交接）、救護人員心理負荷、TOR 終止急救
// - 醫院拒收：院際轉送由民間救護車執行，消防救護車只在少數情況（急診塞不下、無專科醫師）被拒收時改送重度級醫院
// - 急診壓床：後送醫院急診越滿，救護車交接越久；EMOC 分流協調員可減半
// - 心理負荷：OHCA、死亡、大量傷病患與殉職累積壓力，壓力壓低士氣目標；心理支持方案與心理急救證照加速消退
'use strict';

/** 心理支持方案（人事室） */
const EMSX_PSY = {
  none: { n: '無', cost: 0, dec: 0, d: '僅靠個人調適' },
  cism: { n: '同儕支持（CISM）', cost: 15, dec: 3, d: '重大事件後同儕減壓座談' },
  pro: { n: '專業心理師', cost: 40, dec: 6, d: '特約心理師駐點與個別諮商' },
};
const EMSX_COORD_COST = 30; // EMOC 分流協調員每日人事費（萬元）

/** 確保延伸系統狀態 */
function emsXEnsure() {
  if (!S.emsX || typeof S.emsX !== 'object')
    S.emsX = { ref: 0, refLog: [], coord: 0, offload: 0, offN: 0, stress: 10, psy: 'cism', tor: 0 };
  const X = S.emsX;
  if (!Array.isArray(X.refLog)) X.refLog = [];
  if (typeof X.ref !== 'number') X.ref = 0;
  if (!EMSX_PSY[X.psy]) X.psy = 'cism'; // 同儕支持每日 15 萬，預設開辦
  if (typeof X.stress !== 'number') X.stress = 10;
  return X;
}

/** 醫院座標（左上格） */
const emsXHospXY = (H) => (H && H.p ? H.p : [0, 0]);

/** EMOC 快照快取（每 5 秒模擬時間更新一次，避免每次交接重算） */
let EMSX_SNAP = /** @type {any} */ (null);
let EMSX_SNAP_T = -1;
function emsXSnap() {
  if (typeof emocSnapshot !== 'function') return null;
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

/**
 * 到院交接等待秒數：基本 9 秒 × 車載交接倍率 × 急診壅塞倍率
 * 急診使用率超過 70% 起逐步加長，滿載最多 2.6 倍；危急個案遇急救室滿床再加 0.5 倍；分流協調員讓壅塞延誤減半
 */
function emsHandoverWait(u) {
  // 協作默契：與急診交接格式越一致，檢傷越快接手
  const base = 9 * (u.vstats ? u.vstats.handoverMult || 1 : 1) * (typeof syncErMult === 'function' ? syncErMult() : 1);
  if (typeof syncOp === 'function') syncOp('er');
  let f = 1;
  const snap = emsXSnap();
  const hi = HOSP.length ? emsXHospAt(Math.round(u.x), Math.round(u.y)) : -1;
  const h = snap && hi >= 0 ? snap.hospitals[hi] : null;
  if (h) {
    let extra = Math.max(0, Math.min(1, (h.edPct - 70) / 30)) * 1.6;
    const inc = u.inc != null ? S.inc.find((i) => i.id === u.inc) : null;
    if (inc && inc.pm && (inc.pm.als || inc.pm.ohca) && h.resusAvail === 0) extra += 0.5;
    const X = emsXEnsure();
    if (X.coord) extra *= 0.5;
    f += extra;
    if (extra > 0) {
      X.offload += base * extra;
      X.offN++;
    }
  }
  const ci = u.inc != null ? S.inc.find((i) => i.id === u.inc) : null;
  const down = typeof emsCaseDownWait === 'function' ? emsCaseDownWait(ci) : 0;
  return Math.max(4, Math.round(base * f)) + down;
}

/** 改送目的地：醫院拒收後指定的重度級醫院 */
function emsRedirDest(u) {
  return u.hTo != null && HOSP[u.hTo] ? HOSP[u.hTo] : null;
}

/** 須專科處置的個案（心導管、中風、重大創傷、OHCA） */
const emsNeedsSpec = (u) => !!u.hcrit;

/**
 * 到院時醫院拒收（低機率）：急診塞不下或該院無對應專科醫師時，改送最近有量能的重度級醫院
 * 回傳 true 表示已改道，呼叫端不要進入交接
 */
function emsHospRefuse(u) {
  if (u.hTo != null || !HOSP.length) return false;
  const snap = emsXSnap();
  if (!snap) return false;
  const hi = emsXHospAt(Math.round(u.x), Math.round(u.y));
  const h = snap.hospitals[hi];
  if (!h || h.tier === 'heavy' || h.tier === 'psych') return false;
  let p = 0;
  let why = '';
  if (h.edPct >= 95) {
    p += 0.08;
    why = '急診滿床塞不下';
  }
  if (emsNeedsSpec(u) && (h.resusAvail === 0 || h.tier === 'basic')) {
    p += 0.06;
    why = why || '無對應專科醫師';
  }
  if (!p || rng() >= p) return false;
  let to = -1,
    td = 1e9;
  const fp = emsXHospXY(HOSP[hi]);
  for (const o of snap.hospitals) {
    if (o.tier !== 'heavy' || o.idx >= HOSP.length || o.edPct >= 98) continue;
    const q = emsXHospXY(HOSP[o.idx]);
    const d = Math.abs(q[0] - fp[0]) + Math.abs(q[1] - fp[1]);
    if (d < td) {
      td = d;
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
  if (typeof orientUnitToPath === 'function') orientUnitToPath(u, r.p);
  const X = emsXEnsure();
  X.ref++;
  X.refLog.push({ day: S.day, from: HOSP[hi].n, to: HOSP[to].n, why });
  if (X.refLog.length > 20) X.refLog.shift();
  emsStress(0.3);
  msg = (u.cs || u.code) + '：' + HOSP[hi].n + '拒收（' + why + '），改送' + HOSP[to].n;
  return true;
}

/** 心理負荷增減 */
function emsStress(v) {
  const X = emsXEnsure();
  X.stress = Math.max(0, Math.min(100, X.stress + v));
}

/** 結案時累積心理負荷 */
function emsStressOnClose(inc) {
  const Kd = KIND[inc.k];
  if (!Kd) return;
  let v = Kd.cls === '救護' ? 0.12 : 0.04; // 勤務量本身的累積
  if (inc.pm && inc.pm.ohca && !inc.pm.ohcaRosc) v += 1.2;
  if (inc.pm && inc.pm.dead) v += 0.8;
  if (Kd.big) v += 0.6;
  if (Kd.mci) v += 3;
  if (inc.k === 'terror' || inc.k === 'lonewolf') v += 4;
  if (/^(kidcar|balcony)$/.test(inc.k)) v += 1;
  if (v) emsStress(v);
}

/** 心理負荷對士氣目標的影響（人事室士氣計算） */
function emsStressMor() {
  const X = S.emsX;
  return X ? Math.max(0, X.stress - 30) * 0.4 : 0;
}

/** 每日：心理負荷消退、心理支持與分流協調員費用 */
function emsXDaily() {
  const X = emsXEnsure();
  const P = EMSX_PSY[X.psy];
  let cost = P.cost;
  if (X.coord) cost += EMSX_COORD_COST;
  if (cost > 0) {
    if (S.money >= cost) {
      S.money -= cost;
      if (typeof acctLog === 'function') {
        if (P.cost) acctLog('psy', -P.cost);
        if (X.coord) acctLog('emsTrain', -EMSX_COORD_COST);
      }
    } else {
      X.psy = 'none';
      X.coord = 0;
    }
  }
  const pfa = typeof certCityFrac === 'function' && certOpened('pfa') ? certCityFrac('pfa') : 0;
  emsStress(-(1 + EMSX_PSY[X.psy].dec + 4 * pfa));
  X.offDay = Math.round(X.offload);
  X.offload = 0;
  X.offN = 0;
}

/** 心理支持方案與分流協調員設定 */
function emsXSet(key, val) {
  const X = emsXEnsure();
  if (key === 'psy' && EMSX_PSY[val]) {
    X.psy = val;
    msg =
      '心理支持方案：' + EMSX_PSY[val].n + (EMSX_PSY[val].cost ? '（每日 ' + fmtMoney(EMSX_PSY[val].cost) + '）' : '');
  } else if (key === 'coord') {
    X.coord = X.coord ? 0 : 1;
    msg = X.coord
      ? 'EMOC 分流協調員上線（每日 ' + fmtMoney(EMSX_COORD_COST) + '）：急診壓床延誤減半'
      : 'EMOC 分流協調員撤除';
  }
}

/**
 * TOR 終止急救：OHCA 未達 ROSC 時檢查是否符合條件；符合時現場終止急救、免送醫，回傳 true
 * 條件：已核定 TOR、非創傷／溺水／兒童、全程不可電擊且未經電擊、現場有 EMT-P；執行機率依現場 ACLS 持證比例
 */
function emsTorCheck(inc, emsList, hasPio) {
  if (typeof emsProtoHas !== 'function' || !emsProtoHas('tor')) return false;
  if (/trauma|drown|mob|kayak|swift|dive|kid|birth|hypo|co$|overdose/.test(inc.k)) return false;
  if (inc.pm.ohcaShockable || (inc.pm.ohcaShocks || 0) > 0 || (hasPio && inc.pioAed)) return false;
  if (!emsList.some((u) => u.tp && !u.volEms)) return false;
  // 救活度中以上（有目擊、旁人 CPR、可電擊）不得終止急救
  if (typeof emsOhcaTorOk === 'function' && !emsOhcaTorOk(inc)) return false;
  const f = typeof certCaseF === 'function' ? certCaseF('acls', emsList) : 1;
  if (rng() >= f) return false;
  inc.pm.tor = 1;
  inc.work = Math.max(inc.work || 0, inc.dur);
  emsXEnsure().tor++;
  emsStress(1);
  const cs = (emsList[0] && emsList[0].cs) || '現場';
  radio(
    inc,
    cs,
    '已完成高級救命術仍無 ROSC，符合 TOR 終止急救條件，經線上醫療指導醫師同意於現場終止急救，通報轄區派出所相驗並陪伴家屬。',
  );
  return true;
}
