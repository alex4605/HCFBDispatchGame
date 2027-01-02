// 小組命令的下達與執行（能不能下這個命令的判斷在 tac-orders.js）
'use strict';

function tacOrder(inc, q, k, f, c, quiet, side, door) {
  // 換射型、救護組分頭不是新任務：手上的工作照做，也不改變由誰指揮
  if (k === 'noz') return tacNzTurn(inc, inc.tac, q, quiet);
  if (k === 'duo') return tacDuoTurn(inc, inc.tac, q, quiet);
  const B = inc.tac,
    ok = tacOrderDo(inc, B, q, k, f, c, quiet, side, door);
  if (ok) {
    q.hsr = k === 'hsearch' && q.task === 'search' ? 1 : 0;
    q.fch = k === 'fetch' && q.task === 'search' ? 1 : 0;
    q.wd = 0;
    q.nzl = '';
    if (!tacAIRun) {
      if (q.lv) relDel(inc, { id: q.u });
      q.lv = 0; // 又接到新命令：不走了
      q.pc = 1;
      q.pcI = 0;
      B.pcN = (B.pcN || 0) + 1;
      (B.pcU || (B.pcU = {}))[q.u] = 1;
      if (!quiet && TAC.open) sfxPtt('order');
      // 玩家可以硬派還在休息的小組，但先提醒撐不久
      if (!quiet && q.rst && f >= 0 && !tacIn(q))
        radio(inc, q.cs, '隊員還沒休息夠（疲勞 ' + Math.round(q.fat * 100) + '%），進去撐不了太久。');
    }
  }
  return ok;
}
// 帶線搜索：手上帶水線（或先取得水線）再做初期搜索；有水線掩護，不受耐熱上限拒絕
let tacHsrOrd = 0;
function tacHsearchOrder(inc, B, q, f, c, quiet, side, door) {
  const why = tacCan(B, q, 'hsearch', f, c) || tacRefuse(B, q, 'hsearch', f, c);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  if (!q.hl && !tacLineTo(B, q, f, c)) {
    if (!quiet) msg = q.cs + '：水帶長度不足（上限 ' + TAC_HOSE + ' 條），請改派一般搜索或移車到較近入口那側';
    return false;
  }
  tacHsrOrd = 1;
  const ok = tacOrderDo(inc, B, q, 'search', f, c, 1, side, door);
  tacHsrOrd = 0;
  if (!ok) {
    if (!quiet) msg = q.cs + '：無法前往該處帶線搜索';
    return false;
  }
  q.hsr = 1;
  q.lt = S.t;
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，帶線搜索，目標 ' + tacNm(B, f, c) + '，' + (q.hl ? '帶著手上的水線推進。' : '先取得水線再推進。'),
    );
  return true;
}
// 搬運傷者：任務沿用搜索（路線、換瓶後接手、別組不重複派都相同），到了直接把人帶出來，不搜索
let tacFetchOrd = 0;
function tacFetchOrder(inc, B, q, f, c, quiet, side, door) {
  const why = tacCan(B, q, 'fetch', f, c);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  tacFetchOrd = 1;
  const ok = tacOrderDo(inc, B, q, 'search', f, c, quiet, side, door);
  tacFetchOrd = 0;
  return ok;
}
/** 手上的事不能中斷：檢傷官、RTF 護衛中、正在搬瓦斯桶；回傳 true 表示不接受新命令 */
function tacOrderBusy(inc, q, k, quiet) {
  if (q.tri) {
    if (!quiet) msg = q.cs + '：擔任檢傷官中，撤除檢傷官後才能改派';
    return true;
  }
  if (q.rtfLock) {
    if (!quiet) tacNo(inc, q, '該組正由警方護衛執行 RTF 任務，暫時不受消防單獨控制');
    return true;
  }
  if (q.carryGas && k !== 'exit') {
    if (!quiet) msg = q.cs + '：正在搬離瓦斯桶撤出中，待放置屋外安全區後再下令';
    return true;
  }
  return false;
}
/** 接到新命令：把上一個任務留下的進度與目標清掉 */
function tacOrderReset(q, k) {
  q.prev = null;
  q.wk = 0;
  q.ext = 0;
  q.ws = null;
  q.dcd = 0;
  q.dpK = null;
  q.dpO = 0;
  q.dpRisk = 0;
  q.rf = null;
  q.rfH = 0;
  q.dsh = 0;
  q.dpOpen = 0;
  q.dpDone = null;
  q.cSwpK = null;
  q.cSwpI = null;
  q.cSwpT = 0;
  q.cSwpDone = null;
  if (k !== 'fwdref') q.refill = null;
}
/** 依命令設定任務與目標；回傳 true 表示已經處理完（再下一次正壓排煙就是關掉送風機） */
function tacOrderTask(inc, B, q, k, f, c, side, quiet) {
  if (k === 'exit') {
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
  } else if (k === 'stand') {
    q.task = 'stand';
    q.tf = -1;
    q.tc = 0;
    if (q.tside !== B.sp.side) tacTruck(inc, B, q, B.sp.side, 1);
  } else if (k === 'rit') {
    q.task = 'rit';
    q.tf = -1;
    q.tc = 0;
    const dn = B.sq.find((x) => x.down && !B.sq.some((y) => y.task === 'ritgo' && y.resc === x.u));
    if (dn) {
      q.task = 'ritgo';
      q.resc = dn.u;
      q.tf = dn.f;
      q.tc = dn.c;
    }
  } else if (k === 'emsby') {
    q.task = 'emsby';
    q.tf = -1;
    q.tc = 0;
    q.ws = tacEmsReadySide(B);
  } else if (k === 'ppv') {
    if (B.ppv && q.task === 'ppv') {
      B.ppv = 0;
      q.task = 'idle';
      if (!quiet) radio(inc, q.cs, '正壓排煙停止，送風機關閉。');
      return true;
    }
    q.task = 'ppv';
    q.tf = -1;
    q.tc = 0;
    q.ws =
      side && B.ents.some((e) => e.side === side) ? side : (B.ents.find((e) => e.side === q.side) || B.ents[0]).side;
  } else if (k === 'roof') {
    q.task = 'roof';
    q.tf = q.ty === 'ladder' ? -1 : B.F - 1;
    q.tc = q.ty === 'ladder' ? 0 : tacNearStair(B, B.F - 1, q.f >= 0 ? q.c : 0);
    q.lf = B.F - 1;
    q.lc = 0;
  } else if (k === 'roofres') {
    q.task = 'roofres';
    q.tf = q.ty === 'ladder' ? -1 : B.F;
    q.tc = q.ty === 'ladder' ? 0 : tacRoofSpot(B);
    q.lf = B.F;
    q.lc = 0;
  } else if (k === 'vvent') {
    q.task = 'vvent';
    q.tf = -1;
    q.tc = 0;
    q.lf = B.F;
    q.lc = 0;
    q.vc = c;
  } else if (q.ty === 'ladder') {
    q.task = k;
    q.tf = -1;
    q.tc = 0;
    q.lf = f;
    q.lc = c;
  }
  return false;
}
/** 雲梯車決定架在哪一側；其他小組把目標設成指定的房間 */
function tacOrderAim(inc, B, q, k, f, c) {
  if (
    q.ty === 'ladder' &&
    (k === 'ladder' || k === 'master' || k === 'vent' || k === 'roof' || k === 'roofres' || k === 'vvent')
  ) {
    const sd = tacLadSide(B, q, k === 'roof' || k === 'roofres' || k === 'vvent' || f === B.F ? null : B.L.N[c].wins);
    q.lside = sd;
    if (sd !== q.tside) tacTruck(inc, B, q, sd, 1);
  } else if (
    k !== 'stand' &&
    k !== 'ppv' &&
    k !== 'exit' &&
    k !== 'rit' &&
    k !== 'emsby' &&
    k !== 'roof' &&
    k !== 'roofres'
  ) {
    q.task = k;
    q.tf = f;
    q.tc = c;
  }
}
function tacOrderDo(inc, B, q, k, f, c, quiet, side, door) {
  if (tacOrderBusy(inc, q, k, quiet)) return false;
  if (/^ppe/.test(k)) return tacPPE(inc, B, q, k.slice(3), quiet);
  if (k === 'relay') return tacRelayOrder(inc, B, q, quiet);
  if (k === 'reel') return tacReelOrder(inc, B, q, quiet);
  if (k === 'fetch') return tacFetchOrder(inc, B, q, f, c, quiet, side, door);
  if (k === 'hsearch') return tacHsearchOrder(inc, B, q, f, c, quiet, side, door);
  // 上屋頂會打開出入口；「關屋頂出入口」只在開著的時候有意義，經窗排煙點頂樓樓梯間也是上屋頂
  if ((k === 'roof' && !B.roof) || (k === 'vent' && f === B.F - 1 && tacStair(B, c))) k = 'roofres';
  if (k === 'truck') return tacTruck(inc, B, q, side, quiet);
  if (k === 'hyd') return tacHydOrder(inc, B, q, quiet);
  if (k === 'guard' && side) {
    k = 'cover';
  }
  if (k === 'cover' && B.ship) return tacShipCoolGo(inc, B, 'h', tacShipCoolOk(B, q) ? q : null, quiet);
  if (k === 'cover') return (q.vol ? tacCoverVolOrder : tacCoverOrder)(inc, B, q, side, quiet);
  {
    const po = tacScPreOrder(inc, B, q, k, f, c, quiet);
    if (po !== null) return po;
  }
  if (k === 'dcool') return tacDcoolOrder(inc, B, q, f, c, quiet);
  if (k === 'veis') return tacVeisOrder(inc, B, q, f, c, quiet);
  if (k === 'ask') return tacAskOrder(inc, B, q, door, quiet);
  const why = tacCan(B, q, k, f, c) || tacRefuse(B, q, k, f, c);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  q._clnSay = 0;
  if (!quiet) q.hzPush = 0;
  q.ladCut = 0;
  q.cutSide = null;
  if (q.ty === 'ladder' && k !== 'aeriallad') tacClearAerialBy(B, q.u);
  {
    const lo = tacLadOrder(inc, B, q, k, f, c, quiet);
    if (lo !== null) return lo;
  }
  {
    const so = tacScOrder(inc, B, q, k, f, c, quiet);
    if (so !== null) return so;
  }
  if (quiet && tacOrderHzPath(B, q, k, f, c)) return false;
  if ((k === 'force' || k === 'dctrl') && side) return tacEntOrder(inc, B, q, k, side, quiet);
  if (k === 'vvent' && q.ty !== 'ladder') return tacVventOrder(inc, B, q, f, c, quiet);
  if (k === 'trans') return tacTransOrder(inc, B, q, f, c, quiet);
  if (k === 'sky') return tacSkyOrder(inc, B, q, f, c, quiet);
  // 攻擊線：先確認水帶拉得到
  let ln = null;
  if (k === 'attack' || k === 'guard' || k === 'hydro' || k === 'confine') {
    ln = tacLineTo(B, q, f, c);
    if (!ln) {
      if (!quiet)
        msg =
          q.cs +
          '：水帶長度不足（上限 ' +
          TAC_HOSE +
          ' 條）' +
          (B.sp && f >= 1 ? '，請先做送水口加壓，改由各樓層出水口接線' : '') +
          '，或移車到較近入口那側';
      return false;
    }
  }
  if (k !== 'stand') tacSpLeave(inc, B, q);
  tacOrderReset(q, k);
  q.dto = (k === 'force' || k === 'dctrl') && door != null ? door : null;
  q.dside = undefined; // 目標在裡面，不是上次守的那一側入口
  if (ln) q.lu = ln.u;
  q.ent =
    ln && ln.ent && ln.src === 'pump' && (ln.u === q.u || q.vol)
      ? ln.ent
      : f >= 0 && q.ty !== 'ladder'
        ? tacBestEnt(B, q.side, f, c, false, q)
        : null;
  if (tacOrderTask(inc, B, q, k, f, c, side, quiet)) return true;
  tacOrderAim(inc, B, q, k, f, c);
  if (TAC_WET[k]) q.lt = S.t;
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，' +
        TAC_TASK[tacFetchOrd ? 'fetch' : q.task] +
        (f >= 0 && k !== 'rit' && k !== 'exit' && k !== 'ppv'
          ? '，' + (k === 'move' ? '前往 ' : '目標 ') + (k === 'roof' || k === 'roofres' ? '屋頂' : tacNm(B, f, c))
          : '') +
        '。',
    );
  return true;
}
function tacDown(inc, B, q, why) {
  if (q.down) return;
  if (q.carry && q.f >= 0) {
    const x = tacCel(B, q.f, q.c);
    x.vh = x.vic > 0 ? Math.min(x.vh || 1, q.cvh || 0.7) : q.cvh || 0.7;
    tacVicPut(x, q);
    x.vic += q.carry;
    if (q.cbed) x.bedv = (x.bedv || 0) + 1;
    q.cbed = 0;
  }
  if (q.carryGas && q.f >= 0) {
    B.gasF = q.f;
    B.gas = q.c;
    B.gasOut = 0;
    q.carryGas = 0;
  }
  q.down = 1;
  q.carry = 0;
  q.escort = 0;
  q.buddyMask = 0;
  q.escWait = 0;
  q._escSay = 0;
  q._bmSay = 0;
  q._escHotW = 0;
  tacDPClear(q);
  q.dpDone = null;
  q.cSwpK = null;
  q.cSwpI = null;
  q.cSwpDone = null;
  B.mayday++;
  tacPaceCue(inc, 'md' + (B.mdN || 0));
  B.mdN = (B.mdN || 0) + 1;
  q.inj = 1;
  q.downWhy = why || q.downWhy || '現場救災重傷';
  tacEvt(inc, B, 'mayday', 'MAYDAY：' + q.cs + ' ' + why + '（' + tacNm(B, q.f, q.c) + '）', 1);
  radio(inc, q.cs, 'MAYDAY！MAYDAY！MAYDAY！' + why + '，位置 ' + tacNm(B, q.f, q.c) + '，' + q.n + ' 名隊員。');
  const r = B.sq.find((x) => x.task === 'rit' && !x.down);
  if (r) {
    r.task = 'ritgo';
    r.resc = q.u;
    r.tf = q.f;
    r.tc = q.c;
    radio(inc, r.cs, 'RIT 收到，立即入室救援 ' + q.cs + '。');
  } else {
    B.noRit++;
    radio(inc, '受理', '現場未編成 RIT！請立即指派小組救援 ' + q.cs + '。');
  }
  tacFxMayday(B, q, why);
}
// 已發現但還沒有人去搬的受困者（換瓶回來的小組優先去接手）
function tacKnownVic(B, q) {
  if (q.ty === 'robot' || q.ty === 'ladder' || q.sk === 'vol') return null;
  return (
    B.cells.find(
      (x) =>
        tacPinFree(x) > 0 &&
        x.srch >= 1 &&
        x.h < 0.6 &&
        !B.sq.some((y) => y !== q && (y.task === 'search' || y.task === 'search2') && y.tf === x.f && y.tc === x.c),
    ) || null
  );
}
// 換瓶休息後回原任務；有已發現的受困者待搬運就先去接手
function tacResume(inc, B, q, p, where) {
  const kv = tacKnownVic(B, q);
  if (kv) {
    q.task = 'search';
    q.tf = kv.f;
    q.tc = kv.c;
    radio(inc, q.cs, where + '換瓶完成，前往' + tacNm(B, kv.f, kv.c) + '接手搬運受困者。');
    return;
  }
  q.task = p.task;
  q.tf = p.tf;
  q.tc = p.tc;
  radio(inc, q.cs, where + '換瓶完成，返回' + tacFlr(B, p.tf) + '續行' + TAC_TASK[p.task] + '。');
}
