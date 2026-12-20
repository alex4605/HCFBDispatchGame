// 分隊例行外出（見 docs/lore.md「分隊的日常」）：白天各分隊輪流開車出去做水源調查、防火宣導、場所檢查、消防車展示
// 車輛真的開出車庫、在地圖上執行，人力照算；外出中有案件可以直接改派（人已在車上，出發快，但從外面出發）
// 一般市區、鄉間、沿海分隊的例行外出不同；特搜、機場、港務不外出
'use strict';

/** 例行外出種類：codes 依序找第一台在隊的車；dur 執行秒數範圍；where 地點 */
const STN_RT = {
  water: { n: '水源調查', codes: ['警', '43', '16', '11'], dur: [26, 38], sc: 12, rep: 0.3, where: ['轄區消防栓'] },
  edu: {
    n: '防火宣導',
    codes: ['16', '11', '警'],
    dur: [30, 44],
    sc: 16,
    rep: 0.5,
    where: ['國小', '社區活動中心', '長照機構', '里民大會'],
  },
  insp: {
    n: '場所安全檢查',
    codes: ['警', '43'],
    dur: [24, 36],
    sc: 14,
    rep: 0.4,
    where: ['集合住宅', '工廠', 'KTV', '醫院', '旅館'],
  },
  show: {
    n: '消防車展示',
    codes: ['21', '31', '11', '16'],
    dur: [24, 34],
    sc: 15,
    rep: 0.6,
    where: ['幼兒園參訪', '社區園遊會', '校園防災日'],
  },
  port: { n: '漁港與碼頭安全檢查', codes: ['警', '16'], dur: [26, 36], sc: 14, rep: 0.4, where: ['漁港', '碼頭倉庫'] },
  mtnw: {
    n: '山區水源調查',
    codes: ['43', '警', '16'],
    dur: [32, 44],
    sc: 12,
    rep: 0.3,
    where: ['山區水池', '野溪取水點'],
  },
  farm: {
    n: '農業用火與登山宣導',
    codes: ['43', '警', '16'],
    dur: [28, 40],
    sc: 14,
    rep: 0.4,
    where: ['農會', '登山口', '社區廟埕'],
  },
};
const STN_RT_SKIP = { 特一: 1, 特二: 1, 機場: 1 };
const STN_RT_M0 = 570; // 09:30：早上交接、勤前教育、器材檢查之後才出門
const STN_RT_H1 = 16; // 最晚出發時間（傍晚前回隊）

/** 分隊的例行外出種類（依分隊類型） */
function stnRtKinds(si) {
  const p = SPOT[si];
  if (!p || STN_RT_SKIP[p.n] || (typeof hrPortSi === 'function' && hrPortSi(si))) return [];
  const rural = typeof civSectorOfStation === 'function' && civSectorOfStation(p.n) === 'rural';
  if (rural) return ['mtnw', 'farm', 'insp'];
  const ks = ['water', 'edu', 'insp', 'show'];
  if (S.units.some((u) => u.si === si && u.code === '艇')) ks.push('port');
  return ks;
}

/** 車輛正在執行的例行外出（沒有則 null） */
function stnRtOf(u) {
  if (u.duty == null || (u.st !== 'dgo' && u.st !== 'duty')) return null;
  const d = S.duties.find((x) => x.id === u.duty);
  return d && d.rt ? d : null;
}

/** 分隊附近（4～12 格）可以停車的建築與路口 */
function stnRtSpot(si) {
  const p = SPOT[si];
  for (let k = 0; k < 24; k++) {
    const x = Math.round(p.x[0] + (rng() - 0.5) * 24),
      y = Math.round(p.x[1] + (rng() - 0.5) * 24);
    const dd = Math.abs(x - p.x[0]) + Math.abs(y - p.x[1]);
    if (dd < 4 || dd > 12) continue;
    const kk = K(x, y);
    if (RD[kk] || TR[kk] || !(cls(x + 1, y) || cls(x, y + 1))) continue;
    const a = nbRoad(x, y);
    if (a) return { x, y, ax: a[0], ay: a[1] };
  }
  return null;
}

/** 試著讓一個分隊出門做例行外出；成功回傳 duty */
function stnRtTry(si) {
  const ks = stnRtKinds(si);
  if (!ks.length) return null;
  // 分隊的火警車組還在案件上時不出門（救護車在外是常態，不影響）
  if (S.units.some((u) => u.si === si && u.inc != null && !isAmb(u))) return null;
  const kind = ks[Math.floor(rng() * ks.length)],
    R = STN_RT[kind];
  let u = null;
  for (const c of R.codes) {
    u = S.units.find(
      (v) =>
        v.si === si &&
        v.code === c &&
        v.st === 'idle' &&
        !v.temp &&
        !v.lim &&
        (typeof fleetCanRun !== 'function' || fleetCanRun(v)),
    );
    if (u) break;
  }
  if (!u) return null;
  // 只用醒著、立即可出勤的人，而且不能動到火警編組要留的人
  const hc = typeof hrCheck === 'function' ? hrCheck(u, false) : { ok: true, tier: 0 };
  if (!hc.ok || hc.tier > 0) return null;
  const sp = stnRtSpot(si);
  if (!sp) return null;
  const where = R.where[Math.floor(rng() * R.where.length)];
  const d = /** @type {Duty} */ ({
    id: uid++,
    n: R.n + (R.where.length > 1 ? '：' + where : ''),
    code: u.code,
    dur: Math.round(R.dur[0] + rng() * (R.dur[1] - R.dur[0])),
    rep: R.rep,
    sc: R.sc,
    x: sp.x,
    y: sp.y,
    ax: sp.ax,
    ay: sp.ay,
    left: 1e9,
    unit: null,
    run: 0,
    addr: pick(RDN) + '路',
    rt: kind,
    si,
  });
  const path = chase(getF(d, modeOf(u.code)), u);
  if (!path) return null;
  u._dp = path;
  dutyAssign(d, u);
  if (typeof hrDirty === 'function') hrDirty();
  return d;
}

/** 每 4 秒（遊戲時間）檢查一次：白天每個分隊每天至多一趟例行外出 */
function stnRtAuto() {
  if (TRAIN.inc || typeof dutyAssign !== 'function') return;
  const R = S.rtn || (S.rtn = { day: -1, done: {}, nextT: 0 });
  if (S.t < R.nextT) return;
  R.nextT = S.t + 4;
  if (R.day !== S.day) {
    R.day = S.day;
    R.done = {};
  }
  const m = gameMinOfDay();
  if (m < STN_RT_M0 || m >= STN_RT_H1 * 60) return;
  // 重大案件或災害進行中，大家都在隊待命
  if ((typeof farCityBusy === 'function' && farCityBusy()) || (typeof hrDisaster === 'function' && hrDisaster()))
    return;
  if (rng() > 0.6) return;
  // 從隨機一個分隊開始輪，找到第一個今天還沒出門、而且出得去的
  const s0 = Math.floor(rng() * S.nst);
  for (let k = 0; k < S.nst; k++) {
    const si = (s0 + k) % S.nst;
    if (R.done[si]) continue;
    if (stnRtTry(si)) {
      R.done[si] = 1;
      return;
    }
  }
}

/**
 * 改派：例行外出中的車接到案件，中斷外出直接出發（人已在車上）
 * @returns {boolean} 這台車是不是從例行外出改派
 */
function stnRtDivert(u) {
  const d = stnRtOf(u);
  if (!d) return false;
  S.duties.splice(S.duties.indexOf(d), 1);
  u.duty = null;
  return true;
}
