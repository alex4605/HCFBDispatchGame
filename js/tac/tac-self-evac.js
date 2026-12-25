// 能自行逃生的民眾：樓梯與走廊沒有煙熱、走得動的人會自己下樓，走不了的人才留在原地待救
// 留下來的理由（why）：leg 行動不便、sleep 熟睡沒有察覺。用固定雜湊決定，不耗用模擬亂數
'use strict';

/** 留在原地的比例：未起火樓層待救民眾行動不便的比例；房間內受困者行動不便、熟睡的比例 */
const TAC_SE_CIV_LEG = 0.25;
const TAC_SE_LEG = 0.25;
const TAC_SE_SLEEP = 0.25;
/** 走一格與下一層樓的秒數 */
const TAC_SE_STEP = 2.2;
const TAC_SE_FLOOR = 2.6;
const TAC_WHY = { leg: '行動不便', sleep: '熟睡未察覺火警' };

/** 決定誰走不了、其他人多久後出門（建物與受困者都決定好之後呼叫） @param {any} inc @param {any} B */
function tacSelfInit(inc, B) {
  if (inc.train || inc.hist || B.out || B.hoax || B.sc || tacNoFire(B)) return;
  for (const cv of B.civs || []) if (hsh(inc.id * 31 + cv.f * 97 + cv.c, 811) < TAC_SE_CIV_LEG) cv.why = 'leg';
  let first = true;
  for (let i = 0; i < B.cells.length; i++) {
    const x = B.cells[i];
    if (x.ty !== 'room' || x.vic - (x.bedv || 0) <= 0 || x.rub || x.pin) continue;
    // 報案人說有人受困的那一處，一定有走不了的理由
    const rep = first && (B.hint < 0 || x.f === B.hint),
      r = hsh(inc.id * 31 + i, 812) * (rep ? TAC_SE_LEG + TAC_SE_SLEEP : 1);
    if (rep) first = false;
    if (r < TAC_SE_LEG) x.why = 'leg';
    else if (r < TAC_SE_LEG + TAC_SE_SLEEP) x.why = 'sleep';
    else x.vgo = S.t + 8 + hsh(inc.id * 31 + i, 813) * 30;
  }
}

/** 民眾敢不敢走進這一格：幾乎沒有煙、沒有熱、沒有化學品 @param {any} y */
const tacSelfOK = (y) => y.s < 0.12 && y.h < 0.08 && (y.gh || 0) < 0.18 && !y.fl && !(y.hz > 0) && !(y.cz > 0.03);

/** 不經煙熱走到屋外的路線（不含架梯窗口）；走不出去回傳空陣列 @param {any} B @param {number} f @param {number} c */
const tacSelfPath = (B, f, c) => tacOutPath(B, { f, c }, { noLad: 1 }, 0, (y) => (tacSelfOK(y) ? 0 : -1));

/** 開始自行下樓 @param {any} inc @param {any} B @param {any} cv @param {any[]} path */
function tacSelfGo(inc, B, cv, path) {
  if (cv.atWin) radio(inc, '民眾', '（在' + tacNm(B, cv.f, cv.c) + '窗邊）樓梯現在沒有煙了，我們自己走下去！');
  cv.state = 'evac';
  cv.path = path;
  cv.moveT = 0;
  cv.atWin = 0;
  cv.closedDoor = 0;
  cv.from = cv.from || tacNm(B, cv.f, cv.c);
}

/** 房間裡醒著、走得動的受困者：出口暢通就轉為自行下樓的民眾；熟睡的人被煙嗆醒 @param {any} inc @param {any} B */
function tacSelfVics(inc, B) {
  if (S.t < (B.seT || 0)) return;
  B.seT = S.t + 2;
  for (const x of B.cells) {
    if (x.why === 'sleep' && x.s > 0.2) {
      x.why = '';
      x.vgo = S.t + 4;
    }
    if (!x.vgo || x.why || x.vic - (x.bedv || 0) <= 0) continue;
    // 同室的臥床者不影響走得動的人
    if (!tacVicAmbulatory(x.bedv ? Object.assign({}, x, { bedv: 0 }) : x)) continue;
    if (S.t < x.vgo && x.s < 0.12) continue;
    if (B.sq.some((/** @type {any} */ q) => q.f === x.f && q.c === x.c && tacIn(q))) continue;
    const path = tacSelfPath(B, x.f, x.c);
    if (!path.length) continue;
    x.vic--;
    x.vgo = S.t + 3;
    const cv = { id: 'se' + (B.seN = (B.seN || 0) + 1), f: x.f, c: x.c, hp: x.vh, waitT: 0, targetC: null, winSide: null, revealed: 0, announced: 0 }; // prettier-ignore
    tacSelfGo(inc, B, cv, path);
    (B.civs || (B.civs = [])).push(cv);
  }
}

/** 待救民眾定時看一次外面：走得動、沒有小組正要來接、出口暢通就自己走 @param {any} inc @param {any} B @param {any} cv @returns {boolean} 已出發 */
function tacSelfTry(inc, B, cv) {
  if (cv.why || cv.hp < 0.35 || S.t < (cv.seT || 0)) return false;
  cv.seT = S.t + 4;
  if (B.sq.some((/** @type {any} */ q) => !q.down && q.lf === cv.f && q.lc === cv.c && q.ext > 0)) return false;
  const path = tacSelfPath(B, cv.f, cv.c);
  if (path.length) tacSelfGo(inc, B, cv, path);
  return !!path.length;
}

/** 自行下樓中：前面有煙就停下來，改在當層找安全房間關門待救 @param {any} inc @param {any} B @param {any} cv @param {number} dt */
function tacSelfWalk(inc, B, cv, dt) {
  const nx = cv.path && cv.path[0],
    y = nx && nx[0] >= 0 ? tacCel(B, nx[0], nx[1]) : null;
  if (!nx || (y && !tacByClear(B, nx[0], nx[1]))) {
    cv.state = 'alert';
    cv.waitT = 0;
    cv.path = null;
    cv.stuck = 1;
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
    if (!(B.escW > S.t)) {
      B.escW = S.t + 30;
      radio(inc, '受理', '現場民眾回報：一名住戶從' + cv.from + '經樓梯自行逃出。');
    }
    return;
  }
  // 上鎖的房門由內側打開
  if (nx[0] === cv.f) B.lk.delete(tacDK(B, cv.f, cv.c, nx[1]));
  cv.f = nx[0];
  cv.c = nx[1];
}

/** 這一處的人為什麼沒有自己走（通報用）；沒有特別理由回傳空字串 @param {any} o */
const tacWhyTxt = (o) => (o.why ? '（' + TAC_WHY[o.why] + '）' : '');
