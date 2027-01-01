// 各種命令的下達：佔水、周界防護、入口破壞與門控、垂直排煙、過渡射水、車頂砲塔（入口 tacOrderDo 在 tac-orders-do.js）
'use strict';

/** 接著送水口的小組要離開：停止加壓 */
function tacSpLeave(inc, B, q) {
  if (!B.sp || B.sp.u !== q.u) return;
  B.sp.on = 0;
  B.sp.u = null;
  radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
}
/** 佔水：移車到消防栓或水源那一側 */
function tacHydOrder(inc, B, q, quiet) {
  const why = tacCan(B, q, 'hyd');
  if (why) {
    if (!quiet) msg = q.cs + '：' + why;
    return false;
  }
  if (tacTruck(inc, B, q, B.hyd.side, 1)) {
    radio(
      inc,
      q.cs,
      '收到，移車至' + TAC_SDN[B.hyd.side] + '側' + tacHydN(B) + (B.hyd.draft ? '架設吸水管取水。' : '佔水。'),
    );
    return true;
  }
  return false;
}
/** 義消的周界防護：沒有自己的車，從現場的幫浦車拉水線 */
function tacCoverVolOrder(inc, B, q, side, quiet) {
  const why = !side || B.exp[side] === undefined ? '請點選鄰棟那一側' : tacIn(q) ? '人員在室內' : '';
  const p = why ? null : tacVolPump(B, null, side);
  const ws =
    why || !p
      ? null
      : TAC_SIDES.filter((x) => x !== side && !tacOpp(x, side) && B.sd[x].road).sort(
          (a, b) => tacOutLen(p.tside, a) - tacOutLen(p.tside, b),
        )[0] || null;
  if (why || !p || !ws) {
    if (!quiet) msg = q.cs + '：' + (why || (!p ? '現場無停妥之警消幫浦車可供拉水線' : '沒有相鄰道路可站位射水'));
    return false;
  }
  q.prev = null;
  q.task = 'cover';
  q.cside = side;
  q.tf = -1;
  q.tc = 0;
  q.lt = S.t;
  q.ws = ws;
  q.lu = p.u;
  if (!quiet)
    radio(inc, q.cs, '收到，自 ' + p.cs + ' 拉水線於' + TAC_SDN[ws] + '側對' + TAC_SDN[side] + '側鄰棟外牆周界防護。');
  return true;
}
/** 幫浦組的周界防護：停到鄰棟旁邊對外牆射水 */
function tacCoverOrder(inc, B, q, side, quiet) {
  const why =
    q.ty !== 'pump'
      ? '只有幫浦組能做周界防護'
      : !side || B.exp[side] === undefined
        ? '請點選鄰棟那一側'
        : tacIn(q)
          ? '人員在室內'
          : '';
  const ts = why ? null : tacCoverSide(B, q, side);
  if (why || !ts) {
    if (!quiet) msg = q.cs + '：' + (why || '沒有相鄰道路可停車射水');
    return false;
  }
  tacSpLeave(inc, B, q);
  q.prev = null;
  q.task = 'cover';
  q.cside = side;
  q.tf = -1;
  q.tc = 0;
  q.lt = S.t;
  q.ws = null;
  if (ts !== q.tside) tacTruck(inc, B, q, ts, 1);
  if (!quiet) radio(inc, q.cs, '收到，於' + TAC_SDN[ts] + '側對' + TAC_SDN[side] + '側鄰棟外牆周界防護。');
  return true;
}
/** AI 下令：路線或目標經過超過本組防護等級的化學品區域就不派 */
function tacOrderHzPath(B, q, k, f, c) {
  if (!B.chem || !(f >= 0) || k === 'exit' || k === 'trans' || k === 'sky' || q.ty === 'ladder' || q.ty === 'robot')
    return false;
  const p =
      k === 'attack' && q.hzPush
        ? 3
        : tacPPEx(q, k) + (k === 'attack' && B.st.decon && B.chem.fl && !B.chem.tox ? 1 : 0),
    st = q.f >= 0 ? [q.f, q.c] : null;
  const e = st ? null : tacBestEnt(B, q.side, f, c, false, q),
    path = st
      ? tacPath(B, st[0], st[1], f, c)
      : e
        ? [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, f, c))
        : [];
  return path.some((x) => (tacCel(B, x[0], x[1]).hz || 0) > p);
}
/** 指定某一側入口的破壞進入或門控 */
function tacEntOrder(inc, B, q, k, side, quiet) {
  const se = B.ents.find((e) => e.side === side);
  if (!se) {
    if (!quiet) msg = q.cs + '：該側沒有入口';
    return false;
  }
  if (B.openPerim || se.free) {
    if (!quiet) msg = q.cs + '：此側為開放式露天邊界，可直接步入，不需破壞或門控';
    return false;
  }
  if (k === 'dctrl' && se.gate) {
    if (!quiet) msg = q.cs + '：圍籬閘門無需室內門控，請直接進入或視上鎖狀態下令破壞進入';
    return false;
  }
  if (B.sp && B.sp.u === q.u) {
    B.sp.on = 0;
    B.sp.u = null;
  }
  q.prev = null;
  q.wk = 0;
  q.dcd = 0;
  q.task = k;
  q.tf = -1;
  q.tc = 0;
  q.ws = side;
  q.dside = side;
  q.ent = null;
  if (!quiet) radio(inc, q.cs, '收到，' + TAC_TASK[k] + '，' + TAC_SDN[side] + '側' + tacEntNm(se) + '。');
  return true;
}
/** 垂直排煙：上屋頂在目標正上方開孔（雲梯車另走雲梯的流程） */
function tacVventOrder(inc, B, q, f, c, quiet) {
  q.prev = null;
  q.wk = 0;
  q.task = 'vvent';
  q.vc = c;
  q.tf = B.F - 1;
  q.tc = tacNearStair(B, B.F - 1, c);
  q.ent = tacBestEnt(B, q.side, q.tf, q.tc, false, q);
  if (!quiet) radio(inc, q.cs, '收到，上屋頂於' + tacNm(B, f, c) + '正上方開孔垂直排煙。');
  return true;
}
/** 過渡射水：從窗外壓制 */
function tacTransOrder(inc, B, q, f, c, quiet) {
  const p = q.vol ? tacVolPump(B, q.side) : q;
  if (q.vol && !p) {
    if (!quiet) msg = q.cs + '：現場無停妥之警消幫浦車可供拉水線';
    return false;
  }
  const sd = B.L.N[c].wins.filter((w) => B.sd[w].road).sort((a, b) => tacOutLen(p.tside, a) - tacOutLen(p.tside, b))[0];
  const p2 = q.vol ? tacVolPump(B, sd) || p : q;
  tacSpLeave(inc, B, q);
  q.prev = null;
  q.wk = 0;
  q.task = 'trans';
  q.tf = -1;
  q.tc = 0;
  q.lf = f;
  q.lc = c;
  q.ws = sd;
  q.lt = S.t;
  q.ent = null;
  q.lu = p2.u;
  q.warn = 0;
  q.tHold = 0;
  q.tWhy = '';
  q.tMan = quiet ? 0 : 1;
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，' +
        (q.vol ? '自 ' + p2.cs + ' 拉水線' : '') +
        '由' +
        TAC_SDN[sd] +
        '側窗口對' +
        tacNm(B, f, c) +
        '過渡射水，壓制降溫並持線警戒（室內有人時自動停放）。',
    );
  return true;
}
/** 車頂砲塔射水 */
function tacSkyOrder(inc, B, q, f, c, quiet) {
  const sd = tacSkySides(B, q, c).sort((a, b) => (a === q.tside ? 0 : 1) - (b === q.tside ? 0 : 1))[0];
  tacSpLeave(inc, B, q);
  q.prev = null;
  q.wk = 0;
  q.task = 'sky';
  q.tf = -1;
  q.tc = 0;
  q.lf = f;
  q.lc = c;
  q.ws = sd;
  q.lt = S.t;
  q.ent = null;
  q.warn = 0;
  if (sd !== q.tside) tacTruck(inc, B, q, sd, 1);
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，' +
        (sd !== q.tside ? '移車至' + TAC_SDN[sd] + '側，' : '') +
        '以' +
        (tacFoamK(B, q, tacCel(B, f, c)) ? '泡沫砲塔' : '車頂砲塔') +
        '對' +
        tacNm(B, f, c) +
        '射水壓制' +
        (tacSkyOpen(B, c) ? '（直接打露天火點）' : '（經窗口打進室內）') +
        '。',
    );
  return true;
}
