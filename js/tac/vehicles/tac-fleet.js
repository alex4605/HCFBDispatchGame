// 讓車輛提前離開現場：先收隊、走回車上，再開走（畫面在 tac-fleet-ui.js）
'use strict';

/** 這台車在現場的小組；歷史性案件會找每一個分區 @param {any} inc @param {any} u */
function tacFleetSq(inc, u) {
  for (const B of tacHistBoards(inc)) {
    const q = B && B.sq.find((/** @type {any} */ x) => x.u === u.id);
    if (q) return q;
  }
  return null;
}

/** 現在不能離場的原因；可以離場時回傳空字串 @param {any} inc @param {any} u */
function tacFleetNo(inc, u) {
  if (inc.train) return '訓練中不能調整車輛';
  if (u.st === 'go') return '';
  if (u.st !== 'work') return '不在現場';
  const q = tacFleetSq(inc, u);
  if (u.load > 0 || tacAmbLoading(u)) return '正在載送傷患';
  if (q && q.down) return '隊員 MAYDAY，要先救出來';
  if (q && (tacSqCarry(q) || q.carryGas)) return '正在搬運傷患，放下之後才能離場';
  if (q && q.rtfLock) return '正在 RTF 編組內';
  if (onScene(inc).filter((x) => x.st === 'work' && !tacFleetGoing(inc, x)).length <= 1)
    return '現場只剩這一台，要留人善後';
  return '';
}
/** 已經下令離場、人還沒回到車上 @param {any} inc @param {any} u */
const tacFleetGoing = (inc, u) => {
  const q = tacFleetSq(inc, u);
  return !!(q && q.lv);
};

/** 離場前要先提醒的後果；沒有影響時回傳空字串 @param {any} inc @param {any} u */
function tacFleetWarn(inc, u) {
  if (u.st !== 'work') return '';
  const q = tacFleetSq(inc, u);
  if (wmpChainAt(inc, u) >= 0) return '這台正在供水，離場會斷水';
  if (q && (q.line || q.hl)) return '會收掉手上的水線';
  if (
    isAmb(u) &&
    tacHistBoards(inc).some((/** @type {any} */ B) => B.pts.length || B.vtot > B.resc + B.lost) &&
    onScene(inc).filter((x) => x.st === 'work' && isAmb(x)).length <= 1
  )
    return '這是現場最後一台救護車，還有人要送醫';
  return '';
}

/** 下令離場：途中的直接返隊；在現場的先撤出、走回車旁才開走 @param {any} inc @param {any} u */
function tacFleetLeave(inc, u) {
  const why = tacFleetNo(inc, u);
  if (why) {
    msg = u.cs + '：' + why;
    return false;
  }
  relAdd(inc, u);
  const q = tacFleetSq(inc, u);
  if (!q || u.st === 'go') {
    const going = u.st === 'go';
    tacFleetOff(inc, u);
    radio(inc, u.cs, going ? '收到，不用到場，返隊。' : '收到，離開現場返隊。');
    msg = u.cs + (going ? ' 取消出動，返隊' : ' 已離開現場');
    return true;
  }
  q.lv = 1;
  q.lvT = S.t;
  q.prev = null;
  radio(inc, u.cs, '收到，' + (tacIn(q) ? '撤出後' : '收拾器材後') + '離開現場返隊。');
  msg = u.cs + ' 收隊中，人員回到車上就離場';
  return true;
}
/** 收回離場命令 @param {any} inc @param {any} u */
function tacFleetStay(inc, u) {
  const q = tacFleetSq(inc, u);
  if (!q || !q.lv) return;
  q.lv = 0;
  relDel(inc, u);
  radio(inc, u.cs, '收到，留在現場待命。');
  msg = u.cs + ' 留在現場';
}
/** 車輛真的離開 @param {any} inc @param {any} u */
function tacFleetOff(inc, u) {
  if (u.st === 'work') wmpTaken(inc, wmpChainAt(inc, u));
  if (inc.hist) tacHistRecallToStage(inc, u.id);
  u.inc = null;
  crewDown(u);
  home(u);
  reindex();
}
/** 每步：收隊中的小組撤出、走回車旁，到了就離場 @param {any} inc @param {any} B */
function tacFleetStep(inc, B) {
  for (const q of B.sq.filter((/** @type {any} */ x) => x.lv)) {
    const u = findUnit(q.u);
    if (!u || q.down || tacSqCarry(q)) {
      q.lv = 0;
      if (u) relDel(inc, u);
      continue;
    }
    if (tacIn(q)) {
      if (q.task !== 'exit') tacOrderDo(inc, B, q, 'exit', -1, 0, 1);
      continue;
    }
    if (q.task !== 'idle') tacOrderDo(inc, B, q, 'exit', -1, 0, 1);
    q.task = 'idle';
    q.prev = null;
    q.ws = null;
    if (q.side !== q.tside && S.t - q.lvT < 40) continue;
    if (S.t - q.lvT < 3) continue; // 收器材、上車
    tacFleetOff(inc, u);
    radio(inc, u.cs, '人員清點完成，離開現場返隊。');
  }
}
