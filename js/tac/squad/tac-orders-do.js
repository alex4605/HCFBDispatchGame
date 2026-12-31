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
function tacOrderDo(inc, B, q, k, f, c, quiet, side, door) {
  if (q.tri) {
    if (!quiet) msg = q.cs + '：擔任檢傷官中，撤除檢傷官後才能改派';
    return false;
  }
  if (q.rtfLock) {
    if (!quiet) tacNo(inc, q, '該組正由警方護衛執行 RTF 任務，暫時不受消防單獨控制');
    return false;
  }
  if (q.carryGas && k !== 'exit') {
    if (!quiet) msg = q.cs + '：正在搬離瓦斯桶撤出中，待放置屋外安全區後再下令';
    return false;
  }
  if (/^ppe/.test(k)) return tacPPE(inc, B, q, k.slice(3), quiet);
  if (k === 'relay') return tacRelayOrder(inc, B, q, quiet);
  if (k === 'reel') return tacReelOrder(inc, B, q, quiet);
  if (k === 'hsearch') return tacHsearchOrder(inc, B, q, f, c, quiet, side, door);
  // 上屋頂會打開出入口；「關屋頂出入口」只在開著的時候有意義，經窗排煙點頂樓樓梯間也是上屋頂
  if ((k === 'roof' && !B.roof) || (k === 'vent' && f === B.F - 1 && tacStair(B, c))) k = 'roofres';
  if (k === 'truck') return tacTruck(inc, B, q, side, quiet);
  if (k === 'hyd') {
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
  if (k === 'guard' && side) {
    k = 'cover';
  }
  if (k === 'cover' && B.ship) return tacShipCoolGo(inc, B, 'h', tacShipCoolOk(B, q) ? q : null, quiet);
  if (k === 'cover') {
    if (q.vol) {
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
        radio(
          inc,
          q.cs,
          '收到，自 ' + p.cs + ' 拉水線於' + TAC_SDN[ws] + '側對' + TAC_SDN[side] + '側鄰棟外牆周界防護。',
        );
      return true;
    }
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
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
      radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
    }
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
  // AI 下令（quiet）：路線或目標經過超過本組防護等級的化學品區域就不派
  if (
    quiet &&
    B.chem &&
    f >= 0 &&
    k !== 'exit' &&
    k !== 'trans' &&
    k !== 'sky' &&
    q.ty !== 'ladder' &&
    q.ty !== 'robot'
  ) {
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
    if (path.some((x) => (tacCel(B, x[0], x[1]).hz || 0) > p)) return false;
  }
  // 攻擊線：先確認水帶拉得到
  let ln = null;
  if ((k === 'force' || k === 'dctrl') && side) {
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
    if (!quiet)
      radio(
        inc,
        q.cs,
        '收到，' + TAC_TASK[k] + '，' + TAC_SDN[side] + '側' + (se.gate ? se.gateNm || '圍籬閘門' : '入口') + '。',
      );
    return true;
  }
  if (k === 'vvent' && q.ty !== 'ladder') {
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
  if (k === 'trans') {
    const p = q.vol ? tacVolPump(B, q.side) : q;
    if (q.vol && !p) {
      if (!quiet) msg = q.cs + '：現場無停妥之警消幫浦車可供拉水線';
      return false;
    }
    const sd = B.L.N[c].wins
      .filter((w) => B.sd[w].road)
      .sort((a, b) => tacOutLen(p.tside, a) - tacOutLen(p.tside, b))[0];
    const p2 = q.vol ? tacVolPump(B, sd) || p : q;
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
      radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
    }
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
  if (k === 'sky') {
    const sd = tacSkySides(B, q, c).sort((a, b) => (a === q.tside ? 0 : 1) - (b === q.tside ? 0 : 1))[0];
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
      radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
    }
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
  if (B.sp && B.sp.u === q.u && k !== 'stand') {
    B.sp.on = 0;
    B.sp.u = null;
    radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
  }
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
  q.dto = (k === 'force' || k === 'dctrl') && door != null ? door : null;
  if (ln) q.lu = ln.u;
  q.ent =
    ln && ln.ent && ln.src === 'pump' && (ln.u === q.u || q.vol)
      ? ln.ent
      : f >= 0 && q.ty !== 'ladder'
        ? tacBestEnt(B, q.side, f, c, false, q)
        : null;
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
  if (TAC_WET[k]) q.lt = S.t;
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，' +
        TAC_TASK[q.task] +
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
