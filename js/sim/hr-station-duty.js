// 分隊勤務編組（見 docs/lore.md「分隊的人力」）：
// 編制只有滿編的 2/3（鄉間 1/2），當班人力開不滿所有車；由分隊火警編組決定人力不足時先出哪台、救護車要不要保留人力
// 另有 1～4 名消防役男：隊員全出時顧值班台，部分會跟救護車出勤（三人編組，不佔隊員人力）
// 設定只在玩家調整時才寫進 S.stnCfg；沒調整的分隊一律用預設值
'use strict';

/** 沒排進火警編組的車，照這個順序接在後面：幫浦車先，其次水源、雲梯、救助，指揮與警備車最後 */
const STN_FIRE_ORDER = ['11', '57', '16', '61', '21', '31', '71', '75', '51', '機', '艇', '履', '41', '43', '警', '指'];

/**
 * 火警編組的一格：c 可以出的車種（排前面的優先）、n 幾輛
 * @typedef {{ c: string[], n: number }} StnStep
 */
/** 預設火警編組：幫浦車或小型幫浦車 → 水庫車 → 雲梯車 → 救護車 → 救助器材車，各一輛 @type {string[][]} */
const STN_STEP_DEF = [['11', '16'], ['61'], ['21'], ['91'], ['71']];
/** 沒有幫浦車的分隊（機場等）用這些車帶頭 */
const STN_STEP_LEAD = ['57', '機'];
/** 火警編組最多幾格、一格最多幾輛 */
const STN_STEP_MAX = 12,
  STN_STEP_N = 5;

/** 編組用的車種代碼：兩種雲梯車算同一種，大傷巴士算救護車 @param {string} code */
const stnStepKey = (code) => (code === '31' ? '21' : isAmbCode(code) ? '91' : code);

/** 能不能排進火警編組（特搜車與特搜醫療組另外處理） @param {string} code */
function stnOrderable(code) {
  return code !== '搜' && code !== '99';
}

/** 分隊配屬（計入人力）的車輛：依分隊分組快取，車隊變動時重建 */
/** @type {Unit[][] | null} */
let HR_STN_U = null,
  HR_STN_T = -1,
  HR_STN_N = -1;
function hrStnUnits(si) {
  const n = S.units.length;
  if (!HR_STN_U || HR_STN_T !== S.t || HR_STN_N !== n) {
    HR_STN_U = [];
    HR_STN_T = S.t;
    HR_STN_N = n;
    for (const u of S.units) if (hrCounted(u)) (HR_STN_U[u.si] || (HR_STN_U[u.si] = [])).push(u);
  }
  return HR_STN_U[si] || [];
}

/** 本分隊可以排進編組的車種與輛數，照 STN_FIRE_ORDER，救護車在最後 @param {number} si @returns {Map<string, number>} */
function stnStepKinds(si) {
  const n = new Map();
  for (const u of hrStnUnits(si)) {
    if (!stnOrderable(u.code)) continue;
    const k = stnStepKey(u.code);
    n.set(k, (n.get(k) || 0) + 1);
  }
  const rank = (/** @type {string} */ k) => (k === '91' ? 99 : STN_FIRE_ORDER.indexOf(k));
  return new Map([...n].sort((a, b) => rank(a[0]) - rank(b[0])));
}

/** 預設編組：只留本分隊有的車種 @param {Map<string, number>} have @returns {StnStep[]} */
function stnStepDef(have) {
  const out = STN_STEP_DEF.map((c) => ({ c: c.filter((k) => have.has(k)), n: 1 })).filter((s) => s.c.length);
  if (!have.has('11') && !have.has('16')) {
    const lead = STN_STEP_LEAD.find((k) => have.has(k));
    if (lead) out.unshift({ c: [lead], n: 1 });
  }
  return out;
}

/** 分隊設定（唯讀）：steps 為火警編組、amb 為救護車固定保留人力。舊存檔只有車種順序（order），換成一個車種一格 */
function stnCfgGet(si) {
  const c = (S.stnCfg && S.stnCfg[si]) || null;
  const have = stnStepKinds(si);
  /** @type {StnStep[]} */
  let steps;
  if (c && Array.isArray(c.steps)) steps = c.steps;
  else if (c && Array.isArray(c.order)) {
    const ks = new Set(c.order.map(stnStepKey));
    steps = [...ks].filter((k) => have.has(k)).map((k) => ({ c: [k], n: Math.min(STN_STEP_N, have.get(k) || 1) }));
  } else steps = stnStepDef(have);
  return { steps, amb: c ? c.amb !== false : true, set: !!c };
}

/**
 * 調整分隊設定（玩家操作才建立 S.stnCfg）
 * up／dn 移動一格、inc／dec 輛數、alt 切換這一格的替代車種、add 加一格、del 拿掉一格、amb 救護車保留、reset 恢復預設
 * @param {number} si @param {string} act @param {string|number} [arg] 第幾格；add 為車種 @param {string} [code] alt 的車種
 */
function stnCfgSet(si, act, arg, code) {
  if (act === 'reset') {
    if (S.stnCfg) delete S.stnCfg[si];
    hrDirty();
    return true;
  }
  const cur = stnCfgGet(si),
    L = cur.steps.map((s) => ({ c: s.c.slice(), n: s.n })),
    i = Number(arg),
    s = L[i];
  let amb = cur.amb;
  if (act === 'amb') amb = !amb;
  else if (act === 'add') {
    const k = String(arg);
    if (L.length >= STN_STEP_MAX || !stnStepKinds(si).has(k)) return false;
    L.push({ c: [k], n: 1 });
  } else if (!s) return false;
  else if (act === 'up' || act === 'dn') {
    const j = i + (act === 'up' ? -1 : 1);
    if (!L[j]) return false;
    L[i] = L[j];
    L[j] = s;
  } else if (act === 'inc') s.n = Math.min(STN_STEP_N, s.n + 1);
  else if (act === 'dec') s.n = Math.max(1, s.n - 1);
  else if (act === 'del') L.splice(i, 1);
  else if (act === 'alt') {
    const k = String(code),
      j = s.c.indexOf(k);
    if (j < 0) {
      if (!stnStepKinds(si).has(k)) return false;
      s.c.push(k);
    } else if (s.c.length > 1) s.c.splice(j, 1);
    else return false;
  } else return false;
  if (!S.stnCfg) S.stnCfg = {};
  S.stnCfg[si] = { steps: L, amb };
  hrDirty();
  return true;
}

/** 從 list 拿走一輛符合這一格的車（照格子裡車種的先後） @param {StnStep} s @param {Unit[]} list @returns {Unit | null} */
function stnStepTake(s, list) {
  for (const k of s.c) {
    const i = list.findIndex((u) => stnStepKey(u.code) === k);
    if (i >= 0) return list.splice(i, 1)[0];
  }
  return null;
}

/** 已經開出去的車（維修、報停的不算） @param {Unit} u */
const stnStepOut = (u) => u.st !== 'idle' && u.st !== 'oos';

/**
 * 出勤時要替同分隊留下的人力：
 * - 救護車保留：非救護車出勤時，替還在隊的救護車留一組人
 * - 火警編組：已經出去的車先佔掉自己的那一格；輪到的那一格如果不是這台，就替那一格還在隊的車留一組人
 * @param {Unit} u @param {boolean} [last] 別處都派不出這種車：只替救護車留，不再替編組後面的車留
 */
function hrReserve(u, last) {
  if (isAmb(u)) return 0;
  const cfg = stnCfgGet(u.si),
    out = /** @type {Unit[]} */ ([]);
  let home = /** @type {Unit[]} */ ([]),
    r = 0;
  for (const v of hrStnUnits(u.si)) {
    if (v === u || !stnOrderable(v.code)) continue;
    if (v.st === 'idle') {
      if (fleetCanRun(v)) home.push(v);
    } else if (stnStepOut(v)) out.push(v);
  }
  if (cfg.amb) {
    const a = home.find(isAmb);
    if (a) r = hrNeed(a, false);
    home = home.filter((v) => !isAmb(v));
  }
  if (last) return r;
  const key = stnStepKey(u.code);
  for (const s of cfg.steps)
    for (let i = 0; i < s.n; i++) {
      if (stnStepTake(s, out)) continue;
      if (s.c.indexOf(key) >= 0) return r;
      const v = stnStepTake(s, home);
      if (v) return r + hrNeed(v, false);
    }
  // 編組裡的車都出去了（或不在隊），剩下的照 STN_FIRE_ORDER
  let best = null,
    br = STN_FIRE_ORDER.indexOf(u.code);
  if (br < 0) br = 99;
  for (const v of home) {
    const k = STN_FIRE_ORDER.indexOf(v.code);
    if (k >= 0 && k < br) {
      br = k;
      best = v;
    }
  }
  return r + (best ? hrNeed(best, false) : 0);
}

/**
 * 編組現況（畫面用）：每一格現在是哪幾台、當班人力開不開得到這一格；rest 為沒排進編組的車
 * @param {number} si
 */
function stnStepView(si) {
  const cfg = stnCfgGet(si),
    us = hrStnUnits(si).filter((u) => stnOrderable(u.code)),
    out = us.filter(stnStepOut),
    home = us.filter((u) => u.st === 'idle' && fleetCanRun(u)),
    on = hrShift(si).on;
  // 先算已經出去的人；救護車固定保留時，再加上還在隊的那一組
  let held = (cfg.amb && home.find(isAmb)) || null,
    sum = hrDeployed(si) + (held ? hrNeed(held, false) : 0);
  const rows = cfg.steps.map((s) => ({ s, us: /** @type {Unit[]} */ ([]), ok: true }));
  for (const R of rows)
    while (R.us.length < R.s.n) {
      const u = stnStepTake(R.s, out);
      if (!u) break;
      R.us.push(u);
    }
  for (const R of rows) {
    while (R.us.length < R.s.n) {
      const u = stnStepTake(R.s, home);
      if (!u) break;
      R.us.push(u);
    }
    for (const u of R.us) {
      if (u === held) held = null;
      else if (!stnStepOut(u)) sum += hrNeed(u, false);
    }
    R.ok = sum <= on;
  }
  const used = new Set(rows.flatMap((R) => R.us));
  return { rows, amb: cfg.amb, set: cfg.set, rest: us.filter((u) => !used.has(u)) };
}

/** 分隊消防役男人數（1～4 人，依分隊規模與隊名固定；鄉間最多 2 人） */
function stnSubN(si) {
  const p = SPOT[si];
  if (!p || hrPortSi(si) || SFIX[p.n]) return 0;
  let h = 7;
  for (const ch of p.n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const big = hrStationSeats(si) >= 24 ? 1 : 0;
  const n = 1 + ((h >>> 3) % 3) + big;
  return civSectorOfStation(p.n) === 'rural' ? Math.min(2, n) : Math.min(4, n);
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
  hrMoraleEv(0.5, '局長親自慰問');
  return true;
}

/** 分隊對應的事件分隊：車輛所屬分隊，沒有車時用最近的一般分隊 */
function stnMorSiOf(u, inc) {
  if (u && typeof u.si === 'number' && u.si >= 0 && !u.ma) return u.si;
  if (inc) return hrNearSt(inc.x, inc.y);
  return -1;
}
