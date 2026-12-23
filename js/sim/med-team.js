// 特搜醫療組（99 車）出勤：先繞到附近配合的民間醫院接一位醫師、一位護理師（換上特搜服裝、帶醫療組包），再前往現場
// 只算路程與登車時間，不用亂數。u.docH 要去接人的醫院、u.docT 登車剩餘秒數、u.docOn 已上車的人來自哪一間（回隊後清掉）
'use strict';

/** 跟特搜配合的是民間醫院；榮總與軍醫院不派人 @param {string} n */
const medPartner = (n) => !HPSY.has(n) && n !== '港都榮總' && !HOSP_MILITARY.has(n);

/** 在醫院換裝、裝備上車的秒數 */
const MED_LOAD_T = 10;

/** 這台車去這個案件要不要先接醫師 @param {any} u @param {any} inc */
const medNeeds = (u, inc) =>
  u.code === '99' && !u.ma && !u.trainee && !inc.train && u.docOn == null && (u.st !== 'work' || u.docH != null);

/** 繞去哪一間醫院總路程最短（只找配合的民間醫院）；到不了回傳 null @param {any} u @param {any} inc @returns {{ hi: number, d: number } | null} */
function medLeg(u, inc) {
  const m = modeOf(u.code),
    D = getF(inc, m).D,
    k = K(Math.round(u.x), Math.round(u.y));
  let best = null;
  HOSP.forEach((h, hi) => {
    if (!medPartner(h.n)) return;
    const d = baseF(h, m).D[k] + D[K(h.x[0], h.x[1])];
    if (d < INF && (!best || d < best.d)) best = { hi, d };
  });
  return best;
}

/** 預估到場秒數，含繞去醫院與登車；不必接人時回傳 null @param {any} u @param {any} inc */
function medEta(u, inc) {
  if (!medNeeds(u, inc)) return null;
  const s = CODE[u.code].s;
  if (u.docH == null) {
    // 已經在路上又沒有要接人的，直接去現場
    const l = u.st === 'go' ? null : medLeg(u, inc);
    return l && Math.round(l.d / s + MED_LOAD_T);
  }
  const h = HOSP[u.docH],
    m = modeOf(u.code),
    a = u.docT > 0 ? 0 : baseF(h, m).D[K(Math.round(u.x), Math.round(u.y))],
    b = getF(inc, m).D[K(h.x[0], h.x[1])];
  return a + b < INF ? Math.round((a + b) / s + (u.docT || MED_LOAD_T)) : null;
}

/** 出勤：改成先開往醫院，回傳要走的路；不必接人時回傳 null @param {any} u @param {any} inc */
function medSend(u, inc) {
  u.docH = undefined;
  u.docT = 0;
  const l = medNeeds(u, inc) ? medLeg(u, inc) : null,
    p = l && chase(baseF(HOSP[l.hi], modeOf(u.code)), u);
  if (!l || !p) return null;
  u.docH = l.hi;
  return p;
}

/** 開到醫院門口：開始登車。回傳 true 表示還不到現場 @param {any} u */
function medStop(u) {
  if (u.docH == null) return false;
  if (!(u.docT > 0)) u.docT = MED_LOAD_T;
  return true;
}

/** 登車中，每 tick 倒數；上車後轉往現場 @param {any} u @param {number} dt */
function medLoad(u, dt) {
  u.docT -= dt;
  if (u.docT > 0) return;
  const inc = findInc(u.inc),
    p = inc && pathTo(u, inc);
  if (!inc || !p) {
    medDrop(u);
    home(u);
    return;
  }
  u.docT = 0;
  u.docOn = u.docH;
  u.docH = undefined;
  u.path = p;
  orientUnitToPath(u, p);
  radio(inc, u.cs, HOSP[u.docOn].n + '醫師、護理師已上車，前往現場。');
}

/** 任務取消：不去接人了 @param {any} u */
function medDrop(u) {
  u.docH = undefined;
  u.docT = 0;
}

/** 車輛狀態的顯示文字；特搜醫療組去接人時另外標示 @param {any} u */
const unitStName = (u) => (u.docH == null ? ST[u.st][0] : u.docT > 0 ? '醫師上車中' : '先到醫院接醫師');
