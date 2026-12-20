// 分隊勤務編組（見 docs/lore.md「分隊的人力」）：
// 編制只有滿編的 2/3（鄉間 1/2），當班人力開不滿所有車；由分隊火警編組決定人力不足時先出哪台、救護車要不要保留人力
// 另有 1～4 名消防役男：隊員全出時顧值班台，部分會跟救護車出勤（三人編組，不佔隊員人力）
// 設定只在玩家調整時才寫進 S.stnCfg；沒調整的分隊一律用預設值
'use strict';

/** 預設火警出車順序：幫浦車先出，其次水源、雲梯、救助，指揮與警備車最後 */
const STN_FIRE_ORDER = ['11', '57', '16', '61', '21', '31', '71', '75', '51', '機', '艇', '履', '41', '43', '警', '指'];

/** 不列入火警編組排序的車（救護與特搜另外處理） */
function stnOrderable(code) {
  return code !== '91' && code !== '95' && code !== '99' && code !== '搜';
}

/** 分隊配屬（計入人力）的車輛：依分隊分組快取，車隊變動時重建 */
let HR_STN_U = null,
  HR_STN_K = '';
function hrStnUnits(si) {
  const key = S.t + '|' + S.units.length;
  if (!HR_STN_U || HR_STN_K !== key) {
    HR_STN_U = [];
    HR_STN_K = key;
    for (const u of S.units) if (hrCounted(u)) (HR_STN_U[u.si] || (HR_STN_U[u.si] = [])).push(u);
  }
  return HR_STN_U[si] || [];
}

/** 分隊設定（唯讀）：order 為本分隊車種的火警出車順序，amb 為救護車保留人力 */
function stnCfgGet(si) {
  const c = (S.stnCfg && S.stnCfg[si]) || null;
  const have = [];
  for (const u of hrStnUnits(si)) if (stnOrderable(u.code) && have.indexOf(u.code) < 0) have.push(u.code);
  const base = c && Array.isArray(c.order) ? c.order : STN_FIRE_ORDER;
  const rank = (k) => {
    const i = base.indexOf(k);
    return i < 0 ? 100 + STN_FIRE_ORDER.indexOf(k) : i;
  };
  have.sort((a, b) => rank(a) - rank(b));
  return { order: have, amb: c ? c.amb !== false : true, set: !!c };
}

/** 調整分隊設定（玩家操作才建立 S.stnCfg） */
function stnCfgSet(si, act, arg) {
  const cur = stnCfgGet(si);
  if (!S.stnCfg) S.stnCfg = {};
  const c = S.stnCfg[si] || (S.stnCfg[si] = { order: cur.order.slice(), amb: cur.amb });
  if (act === 'up') {
    const i = c.order.indexOf(arg);
    if (i > 0) {
      c.order.splice(i, 1);
      c.order.splice(i - 1, 0, arg);
    }
  } else if (act === 'amb') c.amb = !c.amb;
  else if (act === 'reset') delete S.stnCfg[si];
  if (typeof hrDirty === 'function') hrDirty();
  return true;
}

/**
 * 出勤時要替同分隊留下的人力：
 * - 救護車保留：非救護車出勤時，替還在隊的救護車留一組人
 * - 火警編組：排序較後的車出勤時，替還在隊、排序最前面的那台留一組人
 */
function hrReserve(u) {
  if (typeof isAmb === 'function' && isAmb(u)) return 0;
  const cfg = stnCfgGet(u.si);
  let r = 0,
    ambDone = !cfg.amb,
    best = null,
    br = cfg.order.indexOf(u.code);
  if (br < 0) br = 99;
  for (const v of hrStnUnits(u.si)) {
    if (v === u || v.st !== 'idle' || (typeof fleetCanRun === 'function' && !fleetCanRun(v))) continue;
    if (isAmb(v)) {
      if (!ambDone) {
        r += hrNeed(v, false);
        ambDone = true;
      }
      continue;
    }
    const k = cfg.order.indexOf(v.code);
    if (k >= 0 && k < br) {
      br = k;
      best = v;
    }
  }
  return r + (best ? hrNeed(best, false) : 0);
}

/** 分隊消防役男人數（1～4 人，依分隊規模與隊名固定；鄉間最多 2 人） */
function stnSubN(si) {
  const p = SPOT[si];
  if (!p || hrPortSi(si) || SFIX[p.n]) return 0;
  let h = 7;
  for (const ch of p.n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const big = hrStationSeats(si) >= 24 ? 1 : 0;
  const n = 1 + ((h >>> 3) % 3) + big;
  return typeof civSectorOfStation === 'function' && civSectorOfStation(p.n) === 'rural'
    ? Math.min(2, n)
    : Math.min(4, n);
}

/** 目前跟車出勤中的役男人數 */
function stnSubOut(si) {
  let n = 0;
  for (const u of hrStnUnits(si)) if (u.sub && u.st !== 'idle') n++;
  return n;
}

/** 一般救護出勤時能否多帶一名役男（至少留一名顧值班台） */
function stnSubCanRide(si) {
  return stnSubN(si) - stnSubOut(si) >= 2;
}

// ── 分隊士氣（見 docs/lore.md）：全局士氣＋分隊事件偏移 ──
// 只有重大事件會讓單一分隊士氣明顯偏低：殉職、因公死亡、受傷、救護國賠；約 30 天慢慢回來
// 勤務量只影響一點點（±1.5，只顯示），不會讓高勤務量分隊拖垮全局，也不需要一直去慰勞
// 每個事件可以親自慰問一次（巡視時的按鈕），不能重複點
const STN_MOR_EV = { lodd: -15, death: -10, injury: -5, liab: -5 };
const STN_MOR_DECAY = 0.93; // 每日保留比例（30 天後剩約一成）
const STN_MOR_COND = 0.4; // 親自慰問：事件偏移回復四成

/** 記一筆分隊事件（模擬：殉職、受傷、國賠時呼叫） */
function stnMorEv(si, kind, why) {
  if (!(si >= 0) || !SPOT[si] || !STN_MOR_EV[kind]) return;
  if (!S.stnMor) S.stnMor = {};
  const o = S.stnMor[si] || (S.stnMor[si] = { v: 0, day: S.day, why: '', kind: '', cond: 1 });
  o.v = Math.max(-25, stnMorOff(si) + STN_MOR_EV[kind]);
  o.day = S.day;
  o.why = why || '';
  o.kind = kind;
  o.cond = 0;
}

/** 分隊事件偏移（已隨天數消退；沒有事件為 0） */
function stnMorOff(si) {
  const o = S.stnMor && S.stnMor[si];
  if (!o) return 0;
  return o.v * Math.pow(STN_MOR_DECAY, Math.max(0, S.day - o.day));
}

/** 親自慰問：該事件 14 天內、還沒慰問過 */
function stnMorCondInfo(si) {
  const o = S.stnMor && S.stnMor[si];
  if (!o || o.cond || S.day - o.day > 14 || stnMorOff(si) > -1) return null;
  return o;
}
function stnMorCond(si) {
  const o = stnMorCondInfo(si);
  if (!o) return false;
  o.v = stnMorOff(si) * (1 - STN_MOR_COND);
  o.day = S.day;
  o.cond = 1;
  if (typeof hrMoraleEv === 'function') hrMoraleEv(0.5, '局長親自慰問');
  return true;
}

/** 分隊對應的事件分隊：車輛所屬分隊，沒有車時用最近的一般分隊 */
function stnMorSiOf(u, inc) {
  if (u && typeof u.si === 'number' && u.si >= 0 && !u.ma) return u.si;
  if (inc && typeof hrNearSt === 'function') return hrNearSt(inc.x, inc.y);
  return -1;
}
