// 待救民眾之間與對外的反應：叫醒熟睡的人、一人留下陪走不動的家人、下樓後回報位置、窗邊呼救、往返屋頂避難
'use strict';

/** 警報或廣播後會醒來的比例 */
const TAC_SE_WAKE = 0.8;
/** 樓下出不去時，頂樓附近的人改往屋頂跑的比例；幾層以上的建物才有人這樣做 */
const TAC_SE_UP = 0.25;
const TAC_SE_UP_F = 5;

/** 是不是同一戶：透天整棟是一戶，分戶公寓看戶別，其他建物只算同一間 @param {any} B @param {number} f @param {number} c @param {number} f2 @param {number} c2 */
function tacKin(B, f, c, f2, c2) {
  if (B.T && B.T.lay === 'house') return true;
  const u = B.L.N[c].u;
  return f === f2 && (c === c2 || (u !== undefined && u === B.L.N[c2].u));
}

/** 還在待救的民眾 @param {any} v */
const tacCivWait = (v) => v.state !== 'rescued' && v.state !== 'dead' && v.state !== 'evac';

/** 熟睡的人：被煙嗆醒，或聽到警報、大樓廣播約 30 秒後醒來（約兩成聽不到） @param {any} inc @param {any} B */
function tacSelfWake(inc, B) {
  // 包廂裡的人看到煙從門縫進來才會發現
  for (const x of B.cells) if (x.why === 'song' && x.s > 0.2) Object.assign(x, { why: '', vgo: S.t + 4 });
  const L = B.cells.filter((/** @type {any} */ x) => x.why === 'sleep' && x.vic > 0);
  if (!L.length) return;
  if (!B.almT) {
    // 有管理室的聽廣播；其他建物靠偵煙探測器，透天厝約一半裝了住警器
    const on = B.by && B.by.gd ? B.by.said.go : B.cells.some((/** @type {any} */ y) => y.s > 0.25);
    if (on && (B.T.lay !== 'house' || hsh(inc.id * 31, 831) < 0.5)) B.almT = S.t;
  }
  for (const x of L) {
    const k = inc.id * 31 + x.f * 97 + x.c,
      hear = B.almT && hsh(k, 832) < TAC_SE_WAKE && S.t > B.almT + 22 + hsh(k, 833) * 16;
    if (x.s <= 0.2 && !hear) continue;
    x.why = '';
    x.vgo = S.t + 4;
  }
}

/** 屋內這段路走得過去而且沒有煙 @param {any} B @param {any[]} p */
const tacKinWay = (B, p) => p.length > 0 && p.every((q) => q[0] >= 0 && tacSelfOK(B, tacCel(B, q[0], q[1])));
/**
 * 要離開的人先看家人：叫醒還在睡的；有人走不動而且沒有人陪，就過去陪他。x 為房間裡的受困者、cv 為已在行動的民眾
 * @param {any} B @param {any} x @param {any} cv @returns {boolean} 留下來了
 */
function tacKinStay(B, x, cv) {
  const o = x || cv,
    near = (/** @type {any} */ y) =>
      tacKin(B, o.f, o.c, y.f, y.c) &&
      ((y.f === o.f && y.c === o.c) || tacKinWay(B, tacPath(B, o.f, o.c, y.f, y.c, true)));
  for (const y of B.cells)
    if (tacAsleep(y) && y.vic > 0 && near(y)) {
      y.why = '';
      y.vgo = S.t + 8;
    }
  // 已經被消防人員看到的人不需要再有人去陪
  if (o.kin || (x && x.srch >= 1) || (cv && cv.revealed)) return false;
  const y = B.cells.find((/** @type {any} */ v) => v.vic > (v.bedv || 0) && v.why && !tacAsleep(v) && !v.comp && v.srch < 1 && v !== x && !v.rub && near(v)); // prettier-ignore
  if (y) {
    y.vic++;
    y.comp = 1;
    if (x) {
      tacVicTake(x, 1, 0);
      x.vic--;
    } else {
      cv.state = 'rescued'; // 改算在那一間的受困者裡
      cv.kin = 1;
    }
    return true;
  }
  const v = (B.civs || []).find((/** @type {any} */ w) => w !== cv && w.why && w.why !== 'with' && !w.comp && !w.revealed && tacCivWait(w) && near(w)); // prettier-ignore
  if (!v) return false;
  v.comp = 1;
  const me = x ? tacSelfOut(B, x) : cv;
  Object.assign(me, { why: 'with', wid: v.id, f: v.f, c: v.c, state: 'alert', waitT: 2, atWin: 0 });
  return true;
}
/** 陪同的對象還在等 @param {any} B @param {any} cv */
const tacKinStill = (B, cv) => B.civs.some((/** @type {any} */ v) => v.id === cv.wid && tacCivWait(v));

/** 走到屋外後說出家人還在哪裡，標在平面圖上 @param {any} inc @param {any} B @param {any} cv @returns {boolean} 有說 */
function tacKinTell(inc, B, cv) {
  if (!B.se || cv.hf === undefined) return false;
  /** @type {string[]} */
  const L = [];
  for (const y of B.cells)
    if (y.vic > 0 && y.srch < 1 && !y.rep && tacKin(B, cv.hf, cv.hc, y.f, y.c)) {
      y.rep = 1;
      L.push(tacNm(B, y.f, y.c) + (y.why === 'sleep' ? '' : tacWhyTxt(y)));
    }
  for (const v of B.civs)
    if (v !== cv && !v.revealed && tacCivWait(v) && tacKin(B, cv.hf, cv.hc, v.f, v.c)) {
      v.revealed = 1;
      if (v.why !== 'with') L.push(tacNm(B, v.f, v.c) + tacWhyTxt(v));
    }
  if (!L.length) return false;
  radio(inc, '民眾', '（剛走出來）我家人還在' + [...new Set(L)].join('、') + '，拜託快去救！');
  return true;
}

/** 房間裡走不動的人：關上房門，到窗邊呼救；沒有窗的房間叫不到人 @param {any} inc @param {any} B @param {any} x */
function tacSelfCall(inc, B, x) {
  x.callT = 0;
  const n = B.L.N[x.c];
  if (x.srch >= 1 || x.h > 0.1 || !n.wins || !n.wins.length || tacSelfHelp(B, x)) return;
  tacShutRoom(B, x.f, x.c);
  x.rep = 1;
  x.call = 1;
  radio(
    inc,
    '民眾',
    '（窗邊呼救）' + tacNm(B, x.f, x.c) + '這裡！' + tacCallWhy(B, x) + '，已經把門關上了，請救救我們！',
  );
  tacEvt(inc, B, 'victim', '窗邊呼救：' + tacNm(B, x.f, x.c) + '（' + tacWhyTag(x) + '）');
}
/** 呼救時說的原因 @param {any} B @param {any} o */
function tacCallWhy(B, o) {
  if (o.why === 'hurt') return '我受傷了走不動';
  if (o.why === 'block') return '出口被東西擋住，出不去';
  if (o.why === 'leg' || o.why === 'with')
    return o.f === B.bf ? '家人行動不便，需要人攙扶出去' : '家人行動不便，沒辦法走樓梯';
  return '外面有煙出不去';
}
/** 關上這一間所有關得起來的門 @param {any} B @param {number} f @param {number} c */
function tacShutRoom(B, f, c) {
  for (const o of tacNb(B, f, c)) {
    if (tacOpn(B, c, o, f)) continue;
    const dk = tacDK(B, f, c, o);
    if (!tacDGone(B, dk) && !(B.fd && B.fd.get(dk) && B.fd.get(dk).t === 'gone')) B.cd.add(dk);
  }
}

/** 樓下有煙、上面沒有煙：頂樓附近的少數人往屋頂跑 @param {any} inc @param {any} B @param {any} cv @returns {boolean} 已上屋頂 */
function tacSelfUp(inc, B, cv) {
  if (!B.se || cv.up || B.F - B.bf < TAC_SE_UP_F || cv.f < B.F - 2 || cv.f <= B.of) return false;
  cv.up = 1;
  if (hsh(inc.id * 31 + cv.f * 97 + cv.c, 834) >= TAC_SE_UP) return false;
  const st = B.L.N.filter((/** @type {any} */ n) => n.ty === 'stair').find((/** @type {any} */ n) => {
    const p = cv.f === B.F - 1 && cv.c === n.c ? [] : tacPath(B, cv.f, cv.c, B.F - 1, n.c, true);
    return (p.length || cv.c === n.c) && p.every((/** @type {any} */ q) => q[0] >= 0 && tacByClear(B, q[0], q[1]));
  });
  if (!st) return false;
  cv.state = 'rescued'; // 改算在屋頂避難的人數裡
  B.roofV++;
  radio(inc, '民眾', '（' + tacNm(B, cv.f, cv.c) + '）樓下都是煙下不去，我先往屋頂跑！');
  return true;
}
/** 屋頂避難的人：往下的樓梯沒有煙了就自己走下來 @param {any} inc @param {any} B */
function tacSelfRoof(inc, B) {
  if (!B.se || !(B.roofV > 0) || S.t < (B.rdT || 0)) return;
  // 小組或雲梯已經到屋頂，跟著他們走
  if (B.sq.some((/** @type {any} */ q) => q.task === 'roofres' && !q.down && (q.f === B.F - 1 || q.ext > 0))) return;
  const st = B.L.N.find((/** @type {any} */ n) => n.ty === 'stair' && tacSelfOK(B, tacCel(B, B.F - 1, n.c)) && tacSelfPath(B, B.F - 1, n.c).length); // prettier-ignore
  B.rdN = st ? (B.rdN || 0) + 1 : 0;
  if (B.rdN < 4) return; // 看了幾秒確定沒有煙才走
  B.rdT = S.t + 4;
  B.roofV--;
  if (!B.rdSay) {
    B.rdSay = 1;
    radio(inc, '民眾', '（屋頂）樓梯現在沒有煙了，我們自己走下去！');
  }
  const cv = { id: 'rf' + (B.seN = (B.seN || 0) + 1), f: B.F - 1, c: st.c, hp: B.roofH, waitT: 0, targetC: null, winSide: null, revealed: B.roofS ? 1 : 0, announced: 0, up: 1, from: '屋頂', pk: [B.F, 0, B.roofV, '', 0] }; // prettier-ignore
  tacSelfGo(inc, B, cv, tacSelfPath(B, cv.f, cv.c));
  (B.civs || (B.civs = [])).push(cv);
}
