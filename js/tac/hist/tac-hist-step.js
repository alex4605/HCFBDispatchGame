// @ts-check
// 歷史性案件：上風設站、遺體暫置、分區接管與每步更新（由 tac-hist.js 拆出）
'use strict';
// 一鍵自動依風向配置上風安全側、獨立後送分流路線、且分離聯訪處與遺體暫置處
function tacHistAutoUpwind(inc) {
  const H = tacHistEnsure(inc);
  const B0 = tacHistRefBoard(inc);
  if (!H || !B0) return false;
  const up = tacUpSide(B0) || 'n';
  const sides = ['n', 'e', 's', 'w'];
  const nonDown = sides.filter((s) => tacHistWindStatus(inc, s) !== 'down');
  const roadSides = sides.filter((s) => B0.sd && B0.sd[s] && B0.sd[s].road);
  const pickOther = (exclude, preferRoad) => {
    const pool = (preferRoad && roadSides.length ? roadSides : sides).filter((s) => !exclude.includes(s));
    const safe = pool.filter((s) => tacHistWindStatus(inc, s) !== 'down');
    return (
      safe[0] || pool[0] || nonDown.find((s) => !exclude.includes(s)) || sides.find((s) => !exclude.includes(s)) || up
    );
  };
  tacHistAutoPlanMap(inc, true);
  // 自動劃設的後送道已決定往哪側醫院出口時，集結區避開該側，兩者才真正分流
  H.evacSide = null;
  const routeEvac = (tacHistRouteEval(inc) && H.evacSide) || null;
  // 集結區已有落腳的空間就以它為準（之後每一步都會同步成那個空間的方位）
  const spS = tacHistStageSpSide(inc);
  const stageS = spS && spS !== routeEvac ? spS : pickOther(routeEvac ? [up, routeEvac] : [up], true);
  const evacS = routeEvac && routeEvac !== stageS ? routeEvac : pickOther([stageS], true);
  const mediaS = nonDown.find((s) => s !== evacS) || up;
  const morgueS = pickOther([mediaS, up], false);
  H.zones.icp = up;
  H.zones.treat = up;
  H.zones.rehab = up;
  H.zones.media = mediaS;
  H.zones.morgue = morgueS;
  H.stageSide = stageS;
  H.evacSide = evacS;
  H.windWarn = {};
  for (const B of tacHistBoards(inc)) {
    if (!B.st) continue;
    for (const k of Object.keys(H.zones)) if (B.st[k]) B.st[k].side = H.zones[k];
    if (B.st.stage) B.st.stage.side = stageS;
  }
  msg = '已自動完成上風設站、周邊空間配置與單向後送路線';
  radio(
    inc,
    '總指揮',
    '戰區配置完成：指揮／醫療／照護優先上風' +
      TAC_SDN[up] +
      '側；集結區' +
      TAC_SDN[stageS] +
      '側、單向救護進出場路線（往' +
      TAC_SDN[evacS] +
      '側醫院出口）分流；聯訪處（' +
      TAC_SDN[mediaS] +
      '側）與遺體暫置處（' +
      TAC_SDN[morgueS] +
      '側）已錯開。',
  );
  tTopH = tSideH = tBotH = '';
  return true;
}

// 開設／撤除遺體暫時放置處（全戰區同步，並同步進出周邊低曝光空間）
function tacHistToggleMorgue(inc) {
  const H = tacHistEnsure(inc);
  const Bs = tacHistBoards(inc);
  if (!H || !Bs.length) return false;
  if (H.morgue.open) {
    H.morgue.open = 0;
    if (H.map && H.map.spaces) {
      for (const s of H.map.spaces) {
        const idx = s.stations.indexOf('morgue');
        if (idx >= 0) s.stations.splice(idx, 1);
      }
    }
    for (const B of Bs) if (B.st && B.st.morgue) delete B.st.morgue;
    msg = '遺體暫時放置處已撤除';
    radio(inc, '現場', '遺體暫時放置處已撤除。');
  } else {
    const can = inc.pol === POL_ST.here || Bs.some((B) => B.st && B.st.icp);
    if (!can) {
      msg = '開設遺體暫置處需警方到場協助圍設，或任一分區已開設指揮站';
      return false;
    }
    H.morgue.open = 1;
    const moved = H.morgue.exposed;
    if (moved > 0) {
      H.morgue.bodies += moved;
      H.morgue.exposed = 0;
    }
    if (H.map && H.map.spaces && !tacHistSpaceOf(inc, 'morgue')) {
      const cand = H.map.spaces
        .filter((s) => tacHistCanPlace(inc, 'morgue', s).ok && !s.stations.includes('media'))
        .sort((a, b) => (a.exposure === 'low' ? 0 : 1) - (b.exposure === 'low' ? 0 : 1))[0];
      if (cand) {
        cand.stations.push('morgue');
        H.zones.morgue = cand.side;
      }
    }
    const side = H.zones.morgue || 's';
    Bs[0].st.morgue = { u: null, side, t: S.t, staff: 0, histOv: 1 };
    tacHistSyncStations(inc);
    const clash = H.zones.media === side;
    msg = '遺體暫時放置處開設完成（' + TAC_SDN[side] + '側）';
    radio(
      inc,
      inc.pol === POL_ST.here ? '110' : '指揮站',
      '已於' +
        TAC_SDN[side] +
        '側隱蔽區搭設遺體暫時放置處與隱私圍幕' +
        (moved ? '，已妥善移置 ' + moved + ' 名罹難者' : '') +
        (clash ? '（⚠ 注意：與聯訪處同側，建議將聯訪處或遺體區改設至不同方位）' : '') +
        '。',
    );
  }
  tTopH = tSideH = tBotH = '';
  return true;
}

// 切換分區指揮權（'player' = Take Over 接管；'ai' = 交回分區 AI 指揮官）
function tacHistSetCmd(inc, secIdx, mode) {
  const H = tacHistEnsure(inc);
  const Bs = tacHistBoards(inc);
  const B = Bs[secIdx];
  if (!H || !B) return;
  const prev = H.cmds[secIdx] || 'ai';
  H.cmds[secIdx] = mode;
  if (B.sec) B.sec.cmd = mode;
  const sh = tacHistSecShort(inc, B);
  if (mode === 'player') {
    H.trTook = 1;
    if (inc.tacS) tacSecSwitch(inc, secIdx);
    H.view = 'sec';
    B.played = 1;
    if (prev !== 'player') {
      msg = '已接管【' + sh + '】分區指揮權';
      radio(inc, '指揮官', '總指揮接管【' + sh + '】直接指揮（Take Over），分區 AI 退居幕僚支援。');
    }
  } else {
    if (prev !== 'ai') {
      msg = '【' + sh + '】已交回分區 AI 指揮官';
      radio(inc, '分區指揮官', '收到，【' + sh + '】交回分區 AI 指揮官代理處置。');
    }
  }
  tTopH = tWarnH = tSideH = tBotH = '';
}

// 進入某分區（巡視模式不強制奪取指揮權，保留原本 ai 或 player 狀態）
function tacHistInspect(inc, secIdx) {
  const H = tacHistEnsure(inc);
  const Bs = tacHistBoards(inc);
  const B = Bs[secIdx];
  if (!H || !B) return;
  if (inc.tacS) tacSecSwitch(inc, secIdx);
  H.view = 'sec';
  TAC.B = B;
  tacHereMark(inc);
  if (TAC.vf === undefined || TAC.vf > B.F) TAC.vf = Math.min(B.F - 1, B.of);
  tTopH = tWarnH = tSideH = tBotH = '';
}

// 切回總指揮總覽層
function tacHistOpenOverview(inc) {
  const H = tacHistEnsure(inc);
  if (!H) return;
  H.view = 'ov';
  H.stnView = null;
  if (H.routes) H.routes.mode = null;
  TAC.sq = null;
  TAC.ms = [];
  TAC.ord = null;
  TAC.pin = null;
  TAC.hov = null;
  tTopH = tWarnH = tSideH = tBotH = '';
}

// 退出戰術畫面交給 AI 時：把留在 Staging Area 的車輛平衡派出，避免背景 AI 缺車
function tacHistOnClose(inc) {
  if (!inc || !inc.hist) return;
  tacHistBalanceStage(inc, true);
}

// 每幀歷史性案件更新（集結區攔截、下風站點警示、遺體暫置處同步）
function tacHistStep(inc, dt) {
  if (!inc || !inc.hist) return;
  const H = tacHistEnsure(inc);
  const stepDt = typeof dt === 'number' && dt > 0 ? dt : 0;
  const Bs = tacHistBoards(inc);
  const activePlayer = TAC.open && TAC.id === inc.id;

  // 1) Staging Area 處理
  if (!activePlayer) {
    if (tacHistStageUnits(inc).length) tacHistBalanceStage(inc, true);
  } else if (!inc.tacS) {
    for (const u of tacSecRaw(inc)) {
      if (u.st !== 'work' || u.tsec !== undefined) continue;
      if (H.stageHold) {
        u.tsec = -1;
        radio(inc, u.cs, '已抵達' + TAC_SDN[H.stageSide] + '側待命集結區（Staging Area）報到，待總指揮官指派。');
      } else {
        u.tsec = 0;
      }
    }
  }

  if (stepDt <= 0) return;

  // 1.2) 分階段開設：空間勘查／洽借、站點搭設進度
  tacHistPhaseStep(inc, stepDt, activePlayer);

  // 1.5) 同步總覽站點效果至所有分區並推進集中醫療站後送
  tacHistSyncStations(inc);
  tacHistMedStep(inc, stepDt, activePlayer);

  // 後勤照護區人員編組進出動態追蹤（供 2D 視圖繪製進場／休息／退場歸隊）
  if (!Array.isArray(H.rehabLog)) H.rehabLog = [];
  const activeRestIds = new Set();
  for (let si = 0; si < Bs.length; si++) {
    const B = Bs[si];
    for (const q of B.sq) {
      if (!tacIn(q) && !q.down && q.fat > 0.1) {
        const key = si + '_' + q.u;
        activeRestIds.add(key);
        let rec = H.rehabLog.find((r) => r.key === key);
        if (!rec) {
          rec = { key, cs: q.cs, sec: si, st: 'in', p: 0, fat: q.fat };
          H.rehabLog.push(rec);
        } else {
          rec.fat = q.fat;
          if (rec.st === 'out') {
            rec.st = 'in';
            rec.p = 0;
          }
        }
      }
    }
  }
  for (const r of H.rehabLog) {
    if (r.st === 'in') {
      r.p = Math.min(1, r.p + stepDt * 0.55);
      if (r.p >= 1) r.st = 'rest';
    } else if (r.st === 'rest') {
      if (!activeRestIds.has(r.key)) {
        r.st = 'out';
        r.p = 0;
      }
    } else if (r.st === 'out') {
      r.p += stepDt * 0.65;
    }
  }
  H.rehabLog = H.rehabLog.filter((r) => !(r.st === 'out' && r.p >= 1)).slice(0, 12);

  // 2) 遺體暫時放置處追蹤（彙整各分區罹難人數）
  const totLost = Bs.reduce((a, B) => a + (B.lost || 0), 0);
  const tracked = H.morgue.bodies + H.morgue.exposed;
  if (totLost > tracked) {
    const add = totLost - tracked;
    if (H.morgue.open || Bs.some((B) => B.st && B.st.morgue)) {
      H.morgue.open = 1;
      H.morgue.bodies += add;
    } else {
      H.morgue.exposed += add;
      if (!H.morgue.warned) {
        H.morgue.warned = 1;
        radio(inc, '救護組', '現場已有罹難者（黑色檢傷），建議於總指揮總覽拖放「遺體暫置處」至低曝光空間妥善安置。');
      }
    }
  }

  // 3) 下風處設站安全官一次性提醒（僅有火煙／化災時觸發；室內抗煙空間免警告）
  if (tacHistHasPlume(inc)) {
    for (const [k, nm] of [
      ['icp', '指揮站'],
      ['treat', '醫療站'],
      ['rehab', '後勤照護區'],
    ]) {
      if (H.windWarn[k]) continue;
      if (!Bs.some((B) => B.st && B.st[k])) continue;
      const sp = tacHistSpaceOf(inc, k);
      if (sp && sp.indoor && sp.side === H.zones[k]) continue;
      if (tacHistWindStatus(inc, H.zones[k]) === 'down') {
        H.windWarn[k] = 1;
        const up = tacHistRefBoard(inc) ? tacUpSide(tacHistRefBoard(inc)) : null;
        radio(
          inc,
          '安全官',
          '警告：' +
            nm +
            '目前位在下風處（' +
            TAC_SDN[H.zones[k]] +
            '側），濃煙／毒氣影響運作，請移至上風' +
            (up ? TAC_SDN[up] + '側' : '處') +
            '或室內空間！',
        );
      }
    }
  }
  tacHistOpsStep(inc, stepDt, activePlayer);
}

// 立即將集結區內指定車輛派往分區 secIdx
function tacHistSendFromStage(inc, uid, secIdx, silent) {
  const Bs = tacHistBoards(inc);
  const B = Bs[secIdx];
  if (!B) return false;
  const u = S.units.find((x) => x.id === uid && x.inc === inc.id && x.st === 'work');
  if (!u) return false;
  u.tsec = secIdx;
  u.tsecT = 0;
  if (inc.hist) inc.hist.trStgSent = 1;
  // 立刻同步進目標分區，並因已在集結區完成整備而給予快速整裝時間
  const prevTac = inc.tac;
  const prevCur = tacSecCur;
  const prevHid = tacHistBoardId;
  if (inc.tacS) tacSecCur = secIdx;
  else tacHistBoardId = inc.id;
  inc.tac = B;
  try {
    tacSync(inc);
    const q = B.sq.find((x) => x.u === u.id);
    if (q) {
      q.rdyDur = 2;
      q.rdy = S.t + 2;
    }
  } finally {
    tacSecCur = prevCur;
    tacHistBoardId = prevHid;
    inc.tac = prevTac;
  }
  tacHistScanEsc(inc);
  const sh = tacHistSecShort(inc, B);
  if (!silent) {
    msg = u.cs + ' 已派往【' + sh + '】';
    radio(inc, u.cs, '收到，自待命集結區出動投入【' + sh + '】支援！');
  }
  tTopH = tSideH = tBotH = '';
  return true;
}

// 一鍵將集結區內所有待命車輛平衡派往各分區
function tacHistBalanceStage(inc, silent) {
  const staged = tacHistStageUnits(inc);
  if (!staged.length) {
    const lent = tacSecLendPump(inc);
    if (!silent) msg = lent ? '已從別的分區調 ' + lent + ' 輛幫浦車到還沒有水線的分區' : '待命集結區目前沒有車輛';
    return lent;
  }
  let n = 0;
  for (const u of staged) {
    const idx = tacHistPickBestSec(inc, u);
    if (tacHistSendFromStage(inc, u.id, idx, true)) n++;
  }
  tacSecLendPump(inc);
  if (!silent && n) {
    msg = '已平衡分派 ' + n + ' 輛待命車輛至各分區';
    radio(inc, '總指揮', '待命集結區 ' + n + ' 個單位已依專長平衡分派至各分區投入作戰。');
  }
  return n;
}

// 判定某分區內車輛是否可調回集結區
function tacHistCanRecall(inc, u) {
  if (!u || u.st !== 'work' || u.inc !== inc.id || u.tsec === -1) return '不在分區內';
  if (u.load > 0) return '正在裝載傷患';
  const Bs = tacHistBoards(inc);
  const idx = inc.tacS ? u.tsec : 0;
  const B = Bs[idx];
  if (!B) return '';
  if (B.st && B.st.icp && B.st.icp.u === u.id) return '擔任現場指揮站';
  const q = B.sq.find((x) => x.u === u.id);
  if (q) {
    if (q.down) return '人員倒地待救（MAYDAY）';
    if (tacSqCarry(q)) return '正在搬運傷患';
  }
  return '';
}

// 將分區內車輛調回待命集結區（Staging Area，u.tsec = -1）
function tacHistRecallToStage(inc, uid) {
  const u = S.units.find((x) => x.id === uid && x.inc === inc.id && x.st === 'work');
  if (!u) return false;
  const why = tacHistCanRecall(inc, u);
  if (why) {
    msg = u.cs + ' 無法調回集結區：' + why;
    return false;
  }
  const Bs = tacHistBoards(inc);
  const idx = inc.tacS ? (u.tsec ?? 0) : 0;
  const B = Bs[idx];
  // 解除非指揮站之站點佔用，避免殘留空站點
  if (B && B.st) {
    for (const k of Object.keys(B.st)) {
      if (k !== 'icp' && B.st[k] && B.st[k].u === u.id) {
        tacStnClose(inc, B, k);
      }
    }
  }
  u.tsec = -1;
  u.tsecT = 0;
  if (B) {
    const prevTac = inc.tac;
    const prevCur = tacSecCur;
    const prevHid = tacHistBoardId;
    if (inc.tacS) tacSecCur = idx;
    else tacHistBoardId = inc.id;
    inc.tac = B;
    try {
      tacSync(inc);
    } finally {
      tacSecCur = prevCur;
      tacHistBoardId = prevHid;
      inc.tac = prevTac;
    }
  }
  if (TAC.sq === u.id) TAC.sq = null;
  TAC.ms = TAC.ms.filter((id) => id !== u.id);
  msg = u.cs + ' 已調回待命集結區';
  radio(inc, u.cs, '收到，已自原分區撤出並返回待命集結區（Staging Area）整備待派。');
  tTopH = tSideH = tBotH = '';
  return true;
}
