// 能自行逃生的民眾：樓梯與走廊沒有煙熱、走得動的人會自己下樓，走不了的人才留在原地待救
// 留下來的理由（why）見 TAC_WHY；沒有理由又走不出去的就是出口有煙。用固定雜湊決定，不耗用模擬亂數（位置與比例在 tac-vic-place.js）
'use strict';

/** 未起火樓層的民眾行動不便的比例 */
const TAC_SE_CIV_LEG = 0.1;
/** 走一格與下一層樓的秒數 */
const TAC_SE_STEP = 2.2;
const TAC_SE_FLOOR = 2.6;
/** 民眾敢走的煙：一般 0.12；起火層的人知道出事了，薄煙也會走 */
const TAC_SE_SMK = 0.12;
const TAC_SE_SMK_OF = 0.2;
/** 留在原地的理由 @type {Record<string, string>} */
const TAC_WHY = {
  leg: '行動不便',
  sleep: '熟睡未察覺火警',
  hurt: '受傷走不動',
  song: '音樂太大聲，不知道失火',
  block: '被物品擋住',
  with: '陪同家人',
};
/** 還不知道失火：熟睡，或包廂音樂太大聲（tac-ktv.js） @param {any} o */
const tacAsleep = (o) => o.why === 'sleep' || o.why === 'song';
/** 要用搬的，不能跟著走 @param {any} o */
const tacNoWalk = (o) => o.why === 'leg' || o.why === 'hurt';
/** 醒著的話自己走得動 @param {any} o */
const tacSelfFree = (o) => !tacNoWalk(o) && o.why !== 'block';

/** 決定誰走不了、其他人多久後出門（建物與受困者都決定好之後呼叫） @param {any} inc @param {any} B */
function tacSelfInit(inc, B) {
  if (inc.train || inc.hist || B.out || B.hoax || B.sc || tacNoFire(B)) return;
  tacStairFill(inc, B);
  B.se = 1;
  for (const cv of B.civs || []) if (hsh(inc.id * 31 + cv.f * 97 + cv.c, 811) < TAC_SE_CIV_LEG) cv.why = 'leg';
  const sort = tacVpSort(inc.k),
    P = TAC_VP_STAY[sort],
    slp = sort === 'home' ? tacVpSleep(tacHour()) : 0;
  let first = true;
  for (let i = 0; i < B.cells.length; i++) {
    const x = B.cells[i];
    if (x.ty !== 'room' || x.vic - (x.bedv || 0) <= 0 || x.rub || x.pin) continue;
    // 只有臥室、病房與客廳會有人在睡覺
    const sl = /^(bed|bunk|care|ward|living|guestrm)$/.test(tacK(B, x.f, x.c)) ? slp : 0,
      all = P.leg + sl + P.hurt + P.block,
      // 報案人說有人受困的那一處，一定有走不了的理由；出口已經有煙就是理由
      rep = first && (B.hint < 0 || x.f === B.hint) && tacSelfPath(B, x.f, x.c).length > 0,
      r = hsh(inc.id * 31 + i, 812) * (rep ? all : 1);
    first = false;
    if (r < P.leg) x.why = 'leg';
    else if (r < P.leg + sl) x.why = 'sleep';
    else if (r < P.leg + sl + P.hurt) x.why = 'hurt';
    else if (r < all) x.why = 'block';
    else x.vgo = S.t + 8 + hsh(inc.id * 31 + i, 813) * 30;
    if (x.why && x.why !== 'sleep') x.callT = S.t + 20 + hsh(inc.id * 31 + i, 814) * 25;
  }
}

/** 民眾敢不敢走進這一格：幾乎沒有煙、沒有熱、沒有化學品 @param {any} B @param {any} y */
const tacSelfOK = (B, y) =>
  y.s < (y.f === B.of ? TAC_SE_SMK_OF : TAC_SE_SMK) &&
  y.h < 0.08 &&
  (y.gh || 0) < 0.18 &&
  !y.fl &&
  !(y.hz > 0) &&
  !(y.cz > 0.03);

/** 不經煙熱走到屋外的路線（不含架梯窗口）；走不出去回傳空陣列 @param {any} B @param {number} f @param {number} c */
const tacSelfPath = (B, f, c) => tacOutPath(B, { f, c }, { noLad: 1 }, 0, (y) => (tacSelfOK(B, y) ? 0 : -1));

/** 開始自行下樓 @param {any} inc @param {any} B @param {any} cv @param {any[]} path */
function tacSelfGo(inc, B, cv, path) {
  if (cv.atWin) radio(inc, '民眾', '（在' + tacNm(B, cv.f, cv.c) + '窗邊）外面現在沒有煙了，我們自己走出去！');
  cv.state = 'evac';
  cv.path = path;
  cv.moveT = 0;
  cv.atWin = 0;
  cv.closedDoor = 0;
  cv.from = cv.from || tacNm(B, cv.f, cv.c);
  if (cv.hf === undefined) {
    cv.hf = cv.f;
    cv.hc = cv.c;
  }
}

/** 把房間裡的一名受困者改成會自己行動的民眾 @param {any} B @param {any} x @param {any} [o] */
function tacSelfOut(B, x, o) {
  const pk = tacVicTake(x, 1, 0)[0];
  x.vic--;
  const cv = { id: 'se' + (B.seN = (B.seN || 0) + 1), f: x.f, c: x.c, hf: x.f, hc: x.c, hp: x.vh, state: 'alert', waitT: 0, moveT: 0, targetC: null, atWin: 0, winSide: null, revealed: x.srch >= 1 ? 1 : 0, closedDoor: 0, announced: 0, from: tacNm(B, x.f, x.c), pk, ...o }; // prettier-ignore
  (B.civs || (B.civs = [])).push(cv);
  return cv;
}

/** 有小組在這一格 @param {any} B @param {any} x */
const tacSelfHelp = (B, x) => B.sq.some((/** @type {any} */ q) => q.f === x.f && q.c === x.c && tacIn(q));

/** 房間裡的受困者：醒著走得動的找路離開，走不出去就關門到窗邊；走不動的在窗邊呼救；熟睡的被警報、家人或煙叫醒 @param {any} inc @param {any} B */
function tacSelfVics(inc, B) {
  if (S.t < (B.seT || 0)) return;
  B.seT = S.t + 2;
  tacSelfWake(inc, B);
  tacSelfRoof(inc, B);
  for (const x of B.cells) {
    if (x.vic - (x.bedv || 0) <= 0) continue;
    // 走不動的人已經被救走，留下來陪的人可以自己走
    if (x.comp && x.vic - (x.bedv || 0) < 2) {
      x.comp = 0;
      x.why = '';
      x.vgo = S.t + 2;
    }
    if (x.why && x.callT && S.t >= x.callT) tacSelfCall(inc, B, x);
    // 走不動的人和陪他的人留下，同一間的其他人先走
    const stay = tacAsleep(x) ? x.vic : x.why ? 2 : 0,
      n = x.vic - (x.bedv || 0) - stay;
    if (x.why && !tacAsleep(x) && n > -1) x.comp = 1;
    if (!(x.vgo || x.comp) || n <= 0) continue;
    // 同室走不動的人不影響走得動的人
    if (!tacVicAmbulatory(Object.assign({}, x, { bedv: 0, why: '' }))) continue;
    if (S.t < (x.vgo || 0) && x.s < 0.12) continue;
    if (tacSelfHelp(B, x)) continue;
    const path = tacSelfPath(B, x.f, x.c);
    if (path.length) {
      x.vgo = S.t + 3;
      if (tacKinStay(B, x, null)) continue;
      tacSelfGo(inc, B, tacSelfOut(B, x), path);
    } else if (x.h < 0.1 && x.srch < 1) tacSelfOut(B, x, { stuck: 1 }); // 出不去：關門、移到有窗的房間呼救
  }
}

/** 待救民眾定時看一次外面：走得動、沒有小組正要來接、出口暢通就自己走 @param {any} inc @param {any} B @param {any} cv @returns {boolean} 已出發 */
function tacSelfTry(inc, B, cv) {
  if (S.t < (cv.seT || 0)) return false;
  if (cv.why === 'with' && !tacKinStill(B, cv)) cv.why = '';
  if (cv.why || cv.hp < 0.35) return false;
  cv.seT = S.t + 4;
  if (B.sq.some((/** @type {any} */ q) => !q.down && q.lf === cv.f && q.lc === cv.c && q.ext > 0)) return false;
  const path = tacSelfPath(B, cv.f, cv.c);
  if (!path.length) return tacSelfUp(inc, B, cv);
  if (tacKinStay(B, null, cv)) return false;
  tacSelfGo(inc, B, cv, path);
  return true;
}

/** 自行下樓中：前面有煙就停下來，改在當層找安全房間關門待救 @param {any} inc @param {any} B @param {any} cv @param {number} dt */
function tacSelfWalk(inc, B, cv, dt) {
  const nx = cv.path && cv.path[0],
    y = nx && nx[0] >= 0 ? tacCel(B, nx[0], nx[1]) : null;
  if (!nx || (y && !(cv.flee ? tacFleeOK(y) : tacByClear(B, nx[0], nx[1])))) {
    cv.state = 'alert';
    cv.waitT = 0;
    cv.path = null;
    cv.stuck = 1;
    cv.flee = 0;
    cv.seT = S.t + 10;
    return;
  }
  cv.moveT += dt;
  if (cv.moveT < (nx[0] >= 0 && nx[0] !== cv.f ? TAC_SE_FLOOR : TAC_SE_STEP)) return;
  cv.moveT = 0;
  cv.path.shift();
  if (nx[0] < 0) {
    cv.state = 'rescued';
    cv.self = 1;
    B.esc = (B.esc || 0) + 1;
    B.vtot = Math.max(0, B.vtot - 1);
    tacAsmAdd(B, inc.id * 97 + B.esc * 131, undefined, tacCivKey(cv));
    if (!tacKinTell(inc, B, cv) && !(B.escW > S.t)) {
      B.escW = S.t + 30;
      radio(inc, '受理', '現場民眾回報：一名民眾從' + cv.from + '自行走出來了。');
    }
    return;
  }
  // 上鎖的房門由內側打開
  if (nx[0] === cv.f) B.lk.delete(tacDK(B, cv.f, cv.c, nx[1]));
  cv.f = nx[0];
  cv.c = nx[1];
}

/** 被煙熱逼出來的人能硬著頭皮通過的地方 @param {any} y */
const tacFleeOK = (y) => y.s < 0.6 && y.h < 0.16 && (y.gh || 0) < 0.3;
/** 受不了房間的煙熱、跑進樓梯間的人：要真的走完樓梯才算逃出 @param {any} B @param {any} x 原本的房間 @param {any} st 樓梯間 */
function tacSelfFlee(B, x, st) {
  const cv = tacSelfOut(B, x, { f: st.f, c: st.c, flee: 1 });
  cv.path = tacOutPath(B, { f: st.f, c: st.c }, { noLad: 1 }, 0, (y) => (tacFleeOK(y) ? y.s * 20 : -1));
  cv.state = 'evac';
  if (!cv.path.length) cv.stuck = 1;
}

/** 這一處的人為什麼沒有自己走（通報用）；沒有特別理由回傳空字串 @param {any} o */
const tacWhyTxt = (o) => (o.why ? '（' + TAC_WHY[o.why] + '）' : '');
/** 待救民眾留在原地的簡短原因（畫面標示用） @param {any} o */
const tacWhyTag = (o) => TAC_WHY[o.why] || '出口有煙';
