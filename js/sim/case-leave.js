// 車輛離開案件、案件移除、後送出發與到院：所有入口共用這裡的做法，不要各自改 u.inc 或 S.inc
'use strict';

/** 傷患上車到一半車就要離開：傷患留在現場，回到等後送的名單 @param {any} inc @param {any} u */
function unitLoadBack(inc, u) {
  if (u.carryP && u.carryP.length) {
    const B = (inc.tacS && inc.tacS[u.tsec]) || inc.tac,
      to = inc.hist && inc.hist.med ? inc.hist.med.queue : B && B.pts;
    if (to) to.push(...u.carryP);
  }
  u.load = 0;
  u.carryP = null;
}
/**
 * 車輛離開案件並返隊。供水線、集結區、上車到一半的傷患都在這裡交代
 * @param {any} inc @param {any} u
 * @param {{ over?: number, keep?: number, oos?: number }} [o] over：整件案件要結束了；keep：現場收尾時整批撤收，不逐車回報、人員留在車上；oos：返隊後報停幾秒
 */
function unitLeave(inc, u, o = {}) {
  if (!o.over) {
    wmpTaken(inc, wmpChainAt(inc, u), o.keep);
    // 有人受傷由該組自己退場；整批撤收不必逐車先回集結區
    if (inc.hist && !o.oos && !o.keep) {
      const m = msg;
      tacHistRecallToStage(inc, u.id);
      msg = m;
    }
    if (u.load > 0) unitLoadBack(inc, u);
  }
  u.inc = null;
  if (!o.keep) crewDown(u);
  // 要在返隊之前記：車已經在分隊門口時，home() 當場就處理報停
  if (o.oos) u.oosAfter = o.oos;
  home(u);
}
/** 案件移除：車輛歸隊或後送、從清單拿掉、不再選取。戰術畫面與水源部署圖找不到案件會自己關 @param {any} inc @param {number} ok 是否順利結案 */
function incEnd(inc, ok) {
  release(inc, ok);
  const i = S.inc.indexOf(inc);
  if (i >= 0) S.inc.splice(i, 1);
  if (sel === inc.id) sel = null;
}
/**
 * 傷患上車、選醫院、出發；沒有路可走回傳 null，由呼叫端決定傷患怎麼辦
 * @param {any} u @param {any} inc
 * @param {{ st?: string, first?: boolean, carry?: any[], to?: any, off?: number }} o
 * st：tx（現場後送，到院後清消）或 hosp（結案後送）；first：第一台；carry：戰術現場的傷患；to：指定醫院；off：出發後與案件脫鉤
 */
function hospDepart(u, inc, o) {
  const th = o.to ? { h: o.to, p: chase(baseF(o.to, 0), u) } : null;
  if (o.carry) {
    const t = th || toHosp(u);
    if (!t.p) return null;
    hospBoard(u, inc, true, o.carry);
    return hospRoll(u, t, o);
  }
  hospBoard(u, inc, !!o.first);
  u.hcrit = hospCrit(u) ? 1 : 0; // 拒收與遠途要求都看是不是危急個案
  emsGoreMark(u, inc);
  emsFarReq(u, inc);
  const t = th || toHosp(u);
  return t.p && (t.p.length || o.st !== 'hosp') ? hospRoll(u, t, o) : null;
}
/** 出發 @param {any} u @param {any} t @param {{ st?: string, off?: number }} o */
function hospRoll(u, t, o) {
  u.path = t.p;
  orientUnitToPath(u, t.p);
  u.st = o.st || 'tx';
  u.turn = 0;
  u.hcrit = hospCrit(u) ? 1 : 0;
  u.txT = 0;
  u.txS = 0;
  unpark(u);
  if (o.off) u.inc = null;
  return t;
}
/** 到院：醫院拒收就改送，否則開始交接 @param {any} u @param {number} [sure] 不再問醫院收不收 */
function hospArrive(u, sure) {
  const tx = u.st === 'tx';
  if (!sure && (tx ? emsTxRefuse(u) : emsHospRefuse(u))) return;
  u.path = [];
  u.wait = emsHandoverWait(u);
  u.st = 'give';
  if (tx) u.clean = 1;
  u.txT = 0;
}
