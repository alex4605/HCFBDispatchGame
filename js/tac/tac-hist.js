// @ts-check
// 戰術指揮：歷史性案件模式 Phase 1 + Phase 2
// Phase 1：總指揮總覽、Staging Area 待命集結區、分區 AI 指揮官預設與 Take Over 接管
// Phase 2：指定集結區方位、救護引導後送路線、上風處設站（指揮／醫療／照護／聯訪）、遺體暫時放置處、戰區輜重與補給
'use strict';
// 單一戰術板歷史性案件模擬時，記錄正在步進的案件 ID（集結區車輛一律由 onScene() 濾除，見 world.js）
let tacHistBoardId = null;

// 取得案件所有分區戰術板（相容多分區 inc.tacS 與單板歷史案 inc.tac）
function tacHistBoards(inc) {
  if (!inc) return [];
  if (inc.tacS && inc.tacS.length) return inc.tacS;
  return inc.tac ? [inc.tac] : [];
}

function tacHistSecName(inc, B, i) {
  if (B && B.sec && B.sec.n) return B.sec.n;
  return (inc && (inc.nm || (KIND[inc.k] && KIND[inc.k].n))) || '主災區 ' + (i + 1);
}

function tacHistSecShort(inc, B, i) {
  if (B && B.sec && B.sec.sh) return B.sec.sh;
  return '主災區';
}

function tacHistVehIc(code) {
  if (code === '91' || code === '95' || code === '99') return '🚑';
  if (code === '71' || code === '搜') return '🛠';
  if (code === '41' || code === '指') return '🚩';
  if (code === '51') return '☣';
  return '🔥';
}

// 取得案件基準板（供風向與周邊道路判斷）
function tacHistRefBoard(inc) {
  const Bs = tacHistBoards(inc);
  return Bs[0] || (inc && inc.tac) || null;
}

// 方位相對於風向的狀態：'up' 上風 | 'cross' 側風 | 'down' 下風
function tacHistWindStatus(inc, side) {
  const B0 = tacHistRefBoard(inc);
  if (!B0 || !side) return 'cross';
  if (typeof tacUpSide === 'function' && tacUpSide(B0) === side) return 'up';
  if (typeof tacDownSide === 'function' && tacDownSide(B0, side)) return 'down';
  return 'cross';
}

// 戰區是否存在明火濃煙或化學品揮發（下風處才會有實質煙毒危害）
function tacHistHasPlume(inc) {
  const Bs = tacHistBoards(inc);
  for (const B of Bs) {
    if (tacSecFire(B) >= 0.04) return true;
    if (B.chem && !B.chem.nochem) return true;
    if (B.cells && B.cells.some((x) => (x.s || 0) > 0.25 || (x.cz || 0) > 0.04)) return true;
  }
  return false;
}

// 供 tac-draw-floor.js 標記戰術板上的下風站點警示
function tacHistStnDown(inc, B, k) {
  if (!inc || !inc.hist || !B || !B.st || !B.st[k]) return false;
  if (k !== 'icp' && k !== 'treat' && k !== 'rehab' && k !== 'media') return false;
  if (!tacHistHasPlume(inc)) return false;
  const side = (inc.hist.zones && inc.hist.zones[k]) || B.st[k].side;
  return tacHistWindStatus(inc, side) === 'down';
}

// 初始化／取得歷史性案件總指揮狀態（相容舊存檔補齊 Phase 2 欄位；一般教學 1～9 關不啟用總覽層）
function tacHistEnsure(inc) {
  if (!inc || typeof tacIsHistoric !== 'function' || !tacIsHistoric(inc, inc.tac)) return null;
  if (inc.train && !(typeof TRAIN_LV !== 'undefined' && TRAIN_LV[inc.train - 1] && TRAIN_LV[inc.train - 1].histTrain))
    return null;
  const B0 = tacHistRefBoard(inc);
  const arr = (B0 && B0.arr) || 's';
  if (!inc.hist) {
    inc.hist = {
      lv: 0,
      lvT: 0,
      view: 'ov',
      ovTab: 'cmd',
      stageHold: 1,
      cmds: {},
      stageSide: arr,
      evacSide: null,
      zones: {
        icp: arr,
        treat: arr,
        rehab: arr,
        media: arr,
        morgue: arr === 'n' ? 's' : arr === 's' ? 'n' : arr === 'w' ? 'e' : 'w',
      },
      morgue: { open: 0, bodies: 0, exposed: 0, warned: 0 },
      logi: { air: 100, med: 100, rehab: 100, reqT: 0, calls: 0, warnA: 0, warnM: 0, warnR: 0 },
      windWarn: {},
    };
  }
  const H = inc.hist;
  if (!H.ovTab) H.ovTab = 'cmd';
  if (!H.stageSide) H.stageSide = arr;
  if (!H.zones) {
    H.zones = {
      icp: arr,
      treat: arr,
      rehab: arr,
      media: arr,
      morgue: arr === 'n' ? 's' : arr === 's' ? 'n' : arr === 'w' ? 'e' : 'w',
    };
  }
  if (!H.morgue) H.morgue = { open: 0, bodies: 0, exposed: 0, warned: 0 };
  if (!H.logi) H.logi = { air: 100, med: 100, rehab: 100, reqT: 0, calls: 0, warnA: 0, warnM: 0, warnR: 0 };
  if (!H.windWarn) H.windWarn = {};
  const Bs = tacHistBoards(inc);
  for (let i = 0; i < Bs.length; i++) {
    const B = Bs[i];
    if (!H.cmds[i]) H.cmds[i] = 'ai';
    if (B && B.sec) B.sec.cmd = H.cmds[i];
  }
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  return H;
}

function tacHistIdxOf(inc, B) {
  if (B && B.sec && typeof B.sec.i === 'number') return B.sec.i;
  const Bs = tacHistBoards(inc);
  const idx = Bs.indexOf(B);
  return idx >= 0 ? idx : 0;
}

function tacHistCmdOf(inc, B) {
  if (!inc || !inc.hist) return 'player';
  const i = tacHistIdxOf(inc, B);
  return (inc.hist.cmds && inc.hist.cmds[i]) || 'ai';
}

// 判定某戰術板目前是否由玩家直接指揮（歷史性案件須該分區已 Take Over；一般案件維持原檢視即控制）
function tacHistIsPlayerCmd(inc, B) {
  if (typeof TAC === 'undefined' || !TAC.open || TAC.id !== inc.id) return false;
  if (inc.hist) return tacHistCmdOf(inc, B) === 'player';
  return !B.sec || !!(inc.tacS && inc.tacS[inc.tacA] === B);
}

// 是否將新抵達現場的車輛先攔入待命集結區（僅玩家正在指揮該歷史案件且開啟攔截時啟用，確保背景 AI 與回歸測試不受阻）
function tacHistHoldIncoming(inc) {
  return !!(inc && inc.hist && inc.hist.stageHold && typeof TAC !== 'undefined' && TAC.open && TAC.id === inc.id);
}

function tacHistStageUnits(inc) {
  return tacSecRaw(inc).filter((u) => u.st === 'work' && u.tsec === -1);
}

function tacHistSecUnits(inc, secIdx) {
  const multi = !!(inc.tacS && inc.tacS.length > 1);
  return tacSecRaw(inc).filter((u) => {
    if (u.st !== 'work') return false;
    if (u.tsec === -1) return false;
    if (!multi) return true;
    return u.tsec === secIdx;
  });
}

// ===== Phase 2 戰術效益倍率（上風處設站、空間參數與警力管制、單向進出場路線、戰區輜重存量） =====
function tacHistIcpMult(inc, B) {
  if (!inc || !inc.hist || !B || !B.st || !B.st.icp) return 1;
  const side = (inc.hist.zones && inc.hist.zones.icp) || B.st.icp.side;
  const sp = typeof tacHistSpaceOf === 'function' ? tacHistSpaceOf(inc, 'icp') : null;
  const spMatch = sp && sp.side === side;
  const ws = tacHistWindStatus(inc, side);
  let m = 1;
  if (ws === 'up') m = 1.06;
  else if (ws === 'down' && tacHistHasPlume(inc) && !(spMatch && sp.indoor)) m = 0.88;
  if (spMatch && typeof tacHistSpaceCtrl === 'function') m *= tacHistSpaceCtrl(sp);
  return m;
}

function tacHistTreatMult(inc, B) {
  if (!inc || !inc.hist) return 1;
  const H = inc.hist;
  let m = 1;
  if (B && B.st && B.st.treat) {
    const side = (H.zones && H.zones.treat) || B.st.treat.side;
    const sp = typeof tacHistSpaceOf === 'function' ? tacHistSpaceOf(inc, 'treat') : null;
    const spMatch = sp && sp.side === side;
    const ws = tacHistWindStatus(inc, side);
    if (ws === 'up') m *= 0.85;
    else if (ws === 'down' && tacHistHasPlume(inc) && !(spMatch && sp.indoor)) m *= 1.55;
    if (spMatch && sp.ty === 'clinic') m *= 0.8;
    if (spMatch && typeof tacHistSpaceCtrl === 'function') m /= tacHistSpaceCtrl(sp);
  }
  if (H.logi && H.logi.med <= 15) m *= 1.35;
  return m;
}

function tacHistRehabMult(inc, B) {
  if (!inc || !inc.hist) return 1;
  const H = inc.hist;
  let m = 1;
  if (B && B.st && B.st.rehab) {
    const side = (H.zones && H.zones.rehab) || B.st.rehab.side;
    const sp = typeof tacHistSpaceOf === 'function' ? tacHistSpaceOf(inc, 'rehab') : null;
    const spMatch = sp && sp.side === side;
    const ws = tacHistWindStatus(inc, side);
    if (ws === 'up') m *= 1.25;
    else if (ws === 'down' && tacHistHasPlume(inc) && !(spMatch && sp.indoor)) m *= 0.65;
    if (spMatch && sp.ty === 'shop') m *= 1.15;
    if (spMatch && typeof tacHistSpaceCtrl === 'function') m *= tacHistSpaceCtrl(sp);
  }
  if (H.vol && H.vol.asg && H.vol.asg.rehab > 0) m *= 1 + H.vol.asg.rehab * 0.08;
  if (H.logi && H.logi.rehab <= 10) m *= 0.55;
  return m;
}

// 救護進出場／引導後送路線倍率（越小＝裝載與發車越快；手拉單向分離路線優先採計）
function tacHistEvacMult(inc) {
  if (!inc || !inc.hist) return 1;
  const H = inc.hist;
  const boost = H.ev && H.ev.evacBoost ? H.ev.evacBoost : 1;
  if (H.routes && H.routes.metrics && (H.routes.metrics.validIn || H.routes.metrics.validOut)) {
    return H.routes.metrics.flowMult * (inc.pol === 2 ? 0.9 : 1) * boost;
  }
  if (!H.evacSide) return 1;
  if (H.evacSide === H.stageSide) return 0.92 * boost; // 與集結區同側，略有交錯擁擠
  return 0.72 * (inc.pol === 2 ? 0.85 : 1) * boost; // 獨立分流後送專用道（警方交管與記者會宣導再加速）
}

function tacHistAirMult(inc, B) {
  if (!inc || !inc.hist || !inc.hist.logi) return 1;
  if (B && B.st && B.st.air) return 1;
  return inc.hist.logi.air <= 0 ? 0.45 : 1;
}

function tacHistAirUse(inc, B) {
  if (!inc || !inc.hist || !inc.hist.logi) return;
  if (B && B.st && B.st.air) return;
  inc.hist.logi.air = Math.max(0, inc.hist.logi.air - 3);
}

// 選擇最需要該車的分區索引（供自動平衡分派與退出總指揮時釋放集結區車輛）
function tacHistPickBestSec(inc, u) {
  const Bs = tacHistBoards(inc);
  if (Bs.length <= 1) return 0;
  if (typeof TAC_PPEK !== 'undefined' && TAC_PPEK[u.code]) {
    const hz = Bs.findIndex((B) => !B.done && B.chem && !B.chem.fuel);
    if (hz >= 0) return hz;
  }
  if (u.code === '機' || u.code === '57') {
    const fl = Bs.findIndex(
      (B) =>
        !B.done &&
        (B.cells.some((x) => x.fuel && (x.h >= 0.04 || x.emb)) || (B.chem && B.chem.fuel && B.leak && B.leak.on)),
    );
    if (fl >= 0) return fl;
  }
  const amb = u.code === '91' || u.code === '95' || u.code === '99';
  const resc = u.code === '71' || u.code === '搜';
  let best = -1,
    bv = -1;
  for (let i = 0; i < Bs.length; i++) {
    const B = Bs[i];
    if (B.done) continue;
    const sqN = B.sq.filter((q) => !q.vol && !q.epa && !q.sdb && !q.tcert).length;
    const fireW = tacSecFire(B) * 3 + (B.leak && B.leak.on ? 3 : 0);
    const need = amb
      ? B.pts.length * 2 + tacSecLeft(B) + 0.5
      : resc
        ? tacSecPin(B) * 3 + tacSecLeft(B) + fireW * 0.4 + 1
        : fireW + tacSecLeft(B) + 1;
    const v = need / (1 + sqN);
    if (v > bv) {
      bv = v;
      best = i;
    }
  }
  return best >= 0 ? best : 0;
}

// ===== Phase 2 操作：自動上風分流、遺體暫置處、輜重補給 =====

// 一鍵自動依風向配置上風安全側、獨立後送分流路線、且分離聯訪處與遺體暫置處
function tacHistAutoUpwind(inc, silent) {
  const H = tacHistEnsure(inc);
  const B0 = tacHistRefBoard(inc);
  if (!H || !B0) return false;
  const up = typeof tacUpSide === 'function' ? tacUpSide(B0) || 'n' : 'n';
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
  if (typeof tacHistAutoPlanMap === 'function') tacHistAutoPlanMap(inc, true);
  // 自動劃設的後送道已決定往哪側醫院出口時，集結區避開該側，兩者才真正分流
  H.evacSide = null;
  const routeEvac = (typeof tacHistRouteEval === 'function' && tacHistRouteEval(inc) && H.evacSide) || null;
  const stageS = pickOther(routeEvac ? [up, routeEvac] : [up], true);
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
  if (!silent) {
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
  }
  tTopH = tSideH = tBotH = '';
  return true;
}

// 開設／撤除遺體暫時放置處（全戰區同步，並同步進出周邊低曝光空間）
function tacHistToggleMorgue(inc, silent) {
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
    if (!silent) {
      msg = '遺體暫時放置處已撤除';
      radio(inc, '現場', '遺體暫時放置處已撤除。');
    }
  } else {
    const can = inc.pol === 2 || Bs.some((B) => B.st && B.st.icp);
    if (!can) {
      if (!silent) msg = '開設遺體暫置處需警方到場協助圍設，或任一分區已開設指揮站';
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
        .filter((s) => s.accepts.includes('morgue') && s.stations.length < s.size && !s.stations.includes('media'))
        .sort((a, b) => (a.exposure === 'low' ? 0 : 1) - (b.exposure === 'low' ? 0 : 1))[0];
      if (cand) {
        cand.stations.push('morgue');
        H.zones.morgue = cand.side;
      }
    }
    const side = H.zones.morgue || 's';
    Bs[0].st.morgue = { u: null, side, t: S.t, staff: 0, histOv: 1 };
    if (typeof tacHistSyncStations === 'function') tacHistSyncStations(inc);
    if (!silent) {
      const clash = H.zones.media === side;
      msg = '遺體暫時放置處開設完成（' + TAC_SDN[side] + '側）';
      radio(
        inc,
        inc.pol === 2 ? '110' : '指揮站',
        '已於' +
          TAC_SDN[side] +
          '側隱蔽區搭設遺體暫時放置處與隱私圍幕' +
          (moved ? '，已妥善移置 ' + moved + ' 名罹難者' : '') +
          (clash ? '（⚠ 注意：與聯訪處同側，建議將聯訪處或遺體區改設至不同方位）' : '') +
          '。',
      );
    }
  }
  tTopH = tSideH = tBotH = '';
  return true;
}

// 請求後勤輜重補給車（零現金壓力，25 模擬秒抵達補滿氣瓶／醫療耗材／飲水補給）
function tacHistReqSupply(inc, silent) {
  const H = tacHistEnsure(inc);
  if (!H) return false;
  if (H.logi.reqT > 0) {
    if (!silent) msg = '後勤輜重補給車已在前往途中';
    return false;
  }
  H.logi.reqT = 25;
  H.logi.calls++;
  if (!silent) {
    msg = '已呼叫後勤輜重補給車前往集結區';
    radio(
      inc,
      '後勤組',
      '已調派災害後勤輜重補給車（氣瓶、大傷醫療箱、飲水補給），預計 ' +
        Math.round((25 * TAC_RT) / 60) +
        ' 分鐘抵達' +
        TAC_SDN[H.stageSide] +
        '側集結區卸貨。',
    );
  }
  tSideH = tBotH = '';
  return true;
}

// 切換分區指揮權（'player' = Take Over 接管；'ai' = 交回分區 AI 指揮官）
function tacHistSetCmd(inc, secIdx, mode, silent) {
  const H = tacHistEnsure(inc);
  const Bs = tacHistBoards(inc);
  const B = Bs[secIdx];
  if (!H || !B) return;
  const prev = H.cmds[secIdx] || 'ai';
  H.cmds[secIdx] = mode;
  if (B.sec) B.sec.cmd = mode;
  const sh = tacHistSecShort(inc, B, secIdx);
  if (mode === 'player') {
    H.trTook = 1;
    if (inc.tacS) tacSecSwitch(inc, secIdx);
    H.view = 'sec';
    B.played = 1;
    if (!silent && prev !== 'player') {
      msg = '已接管【' + sh + '】分區指揮權';
      radio(inc, '指揮官', '總指揮接管【' + sh + '】直接指揮（Take Over），分區 AI 退居幕僚支援。');
    }
  } else {
    if (!silent && prev !== 'ai') {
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

// 開啟歷史性案件戰術畫面時的初始化
function tacHistOpen(inc) {
  const first = !inc.hist;
  const H = tacHistEnsure(inc);
  if (!H) return;
  // 單板歷史案：把開案前已到場的車輛標為 0（已在現場作業），避免打開總覽時突然被吸回集結區
  if (!inc.tacS) {
    for (const u of tacSecRaw(inc)) {
      if (u.st === 'work' && u.tsec === undefined) u.tsec = 0;
    }
  }
  if (first) H.view = 'ov';
}

// 退出戰術畫面交給 AI 時：把留在 Staging Area 的車輛平衡派出，避免背景 AI 缺車
function tacHistOnClose(inc) {
  if (!inc || !inc.hist) return;
  tacHistBalanceStage(inc, true);
}

// 每幀歷史性案件更新（集結區攔截、輜重消耗與補給抵達、下風站點警示、遺體暫置處同步）
function tacHistStep(inc, dt) {
  if (!inc || !inc.hist) return;
  const H = tacHistEnsure(inc);
  const stepDt = typeof dt === 'number' && dt > 0 ? dt : 0;
  const Bs = tacHistBoards(inc);
  const activePlayer = typeof TAC !== 'undefined' && TAC.open && TAC.id === inc.id;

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

  // 1.2) 分階段開設：自動宣告、空間勘查／洽借、站點搭設進度
  if (typeof tacHistPhaseStep === 'function') tacHistPhaseStep(inc, stepDt, activePlayer);

  // 1.5) 同步總覽站點效果至所有分區並推進集中醫療站後送
  if (typeof tacHistSyncStations === 'function') tacHistSyncStations(inc);
  if (typeof tacHistMedStep === 'function') tacHistMedStep(inc, stepDt, activePlayer);

  // 2) 戰區輜重消耗、氣瓶暨輜重區距離搬運（往醫療／照護／作業區）與補給車抵達
  const L = H.logi;
  const ld = typeof tacHistLogiDist === 'function' ? tacHistLogiDist(inc) : null;
  const hasAirComp = Bs.some((B) => B.st && B.st.air);
  const volRehab = H.vol && H.vol.asg ? H.vol.asg.rehab || 0 : 0;
  if (hasAirComp && L.air < 100) {
    const airEff = ld ? 1 / Math.max(0.75, ld.toCore.mult) : 1;
    L.air = Math.min(100, L.air + stepDt * 1.85 * airEff);
  }
  let ptsN = typeof tacHistTotalMedQueue === 'function' ? tacHistTotalMedQueue(inc) : 0,
    rehabCrew = 0;
  for (const B of Bs) {
    if (B.pts && B.pts.length && (B.st.treat || B.st.triage)) ptsN += B.pts.length;
    if (B.st && B.st.rehab) {
      for (const q of B.sq) if (!tacIn(q) && q.fat > 0.05) rehabCrew++;
    }
  }
  const medDistPen = ld && ld.airSp && ld.toMed.far ? 1.25 : 1;
  const rehDistPen = ld && ld.airSp && ld.toRehab.far ? 1.25 : 1;
  if (ptsN > 0) L.med = Math.max(0, L.med - stepDt * Math.min(1.5, ptsN * 0.06) * medDistPen);
  if (rehabCrew > 0) {
    L.rehab = Math.max(
      0,
      L.rehab - stepDt * Math.min(1.2, rehabCrew * 0.22) * rehDistPen * Math.max(0.65, 1 - volRehab * 0.08),
    );
  }

  // 氣瓶暨輜重區實體搬運車／推車沿道路送往醫療區、照護區、作業區
  if (ld && ld.airSp && typeof tacHistAdjRoads === 'function' && typeof tacHistRoadBFS === 'function') {
    if (!Array.isArray(L.hauls)) L.hauls = [];
    L._haulCd = Math.max(0, (L._haulCd || 0) - stepDt);
    const airR = tacHistAdjRoads(ld.airSp, inc)[0];
    if (airR && L._haulCd <= 0 && L.hauls.length < 3) {
      const tgts = [];
      if (ld.medSp) {
        const r = tacHistAdjRoads(ld.medSp, inc)[0];
        if (r) tgts.push({ kind: 'med', lbl: '醫材', col: '#10b981', to: r, mult: ld.toMed.mult });
      }
      if (ld.rehSp) {
        const r = tacHistAdjRoads(ld.rehSp, inc)[0];
        if (r) tgts.push({ kind: 'rehab', lbl: '飲水', col: '#34d399', to: r, mult: ld.toRehab.mult });
      }
      if (ld.med2Sp) {
        const r2 = tacHistAdjRoads(ld.med2Sp, inc)[0];
        if (r2) tgts.push({ kind: 'med', lbl: '醫材②', col: '#14b8a6', to: r2, mult: ld.toMed.mult });
      }
      // 作業區核心鄰近道路（8x8 內環 2..5 圍繞中央 3..4 核心）
      const coreRoads = [
        [3, 2],
        [4, 2],
        [2, 3],
        [5, 3],
        [2, 4],
        [5, 4],
        [3, 5],
        [4, 5],
      ].filter((p) => tacHistIsRoad(p[0], p[1], inc));
      if (coreRoads.length) {
        const cr = coreRoads.sort(
          (a, b) =>
            Math.abs(a[0] - airR[0]) + Math.abs(a[1] - airR[1]) - (Math.abs(b[0] - airR[0]) + Math.abs(b[1] - airR[1])),
        )[0];
        tgts.push({ kind: 'core', lbl: '氣瓶', col: '#60a5fa', to: cr, mult: ld.toCore.mult });
      }
      if (tgts.length) {
        const pickIdx = (L._haulIdx || 0) % tgts.length;
        L._haulIdx = pickIdx + 1;
        const pick = tgts[pickIdx];
        const path = tacHistRoadBFS(airR[0], airR[1], pick.to[0], pick.to[1], null, inc);
        if (path.length >= 2) {
          L.hauls.push({
            kind: pick.kind,
            lbl: pick.lbl,
            col: pick.col,
            path,
            p: 0,
            spd: 0.28 / Math.max(0.75, pick.mult),
            ret: false,
          });
          L._haulCd = 4.2 * Math.max(0.7, pick.mult);
        }
      }
    }
    for (const h of L.hauls) {
      h.p += stepDt * h.spd;
      if (!h.ret && h.p >= 1) {
        // 抵達目標站點完成輜重補充並空車返回
        if (h.kind === 'med' && L.med < 98) L.med = Math.min(100, L.med + 2.2);
        else if (h.kind === 'rehab' && L.rehab < 98) L.rehab = Math.min(100, L.rehab + 2.5);
        else if (h.kind === 'core' && L.air < 98) L.air = Math.min(100, L.air + 3.0);
        h.ret = true;
        h.p = 0;
        h.path = h.path.slice().reverse();
      }
    }
    L.hauls = L.hauls.filter((h) => !(h.ret && h.p >= 1));
  }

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

  if (L.reqT > 0) {
    L.reqT = Math.max(0, L.reqT - stepDt);
    if (L.reqT === 0) {
      L.air = 100;
      L.med = 100;
      L.rehab = 100;
      L.warnA = L.warnM = L.warnR = 0;
      radio(
        inc,
        '後勤組',
        '後勤輜重補給車已抵達' + TAC_SDN[H.stageSide] + '側集結區卸貨，氣瓶／醫療耗材／飲水補給已補滿至 100%！',
      );
    }
  }
  if (L.air <= 20 && !hasAirComp && !L.warnA) {
    L.warnA = 1;
    radio(inc, '後勤組', '戰區備用氣瓶存量偏低（' + Math.round(L.air) + '%），請開設 71 氣瓶充填區或呼叫輜重補給！');
  }
  if (L.med <= 20 && !L.warnM) {
    L.warnM = 1;
    radio(
      inc,
      '救護組',
      '大傷醫療耗材（止血帶／氧氣／輸液）偏低（' + Math.round(L.med) + '%），請總指揮呼叫輜重補給！',
    );
  }
  if (L.rehab <= 20 && !L.warnR) {
    L.warnR = 1;
    radio(inc, '後勤組', '後勤照護區飲水與體力補給偏低（' + Math.round(L.rehab) + '%），請呼叫輜重補給！');
  }
  // 背景 AI 無人檢視時自動叫補給，避免長期戰役耗盡停滯
  if (!activePlayer && L.reqT <= 0 && (L.air < 30 || L.med < 30 || L.rehab < 30)) {
    tacHistReqSupply(inc, true);
  }

  // 3) 遺體暫時放置處追蹤（彙整各分區罹難人數）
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

  // 4) 下風處設站安全官一次性提醒（僅有火煙／化災時觸發；室內抗煙空間免警告）
  if (tacHistHasPlume(inc)) {
    for (const [k, nm] of [
      ['icp', '指揮站'],
      ['treat', '醫療站'],
      ['rehab', '後勤照護區'],
    ]) {
      if (H.windWarn[k]) continue;
      if (!Bs.some((B) => B.st && B.st[k])) continue;
      const sp = typeof tacHistSpaceOf === 'function' ? tacHistSpaceOf(inc, k) : null;
      if (sp && sp.indoor && sp.side === H.zones[k]) continue;
      if (tacHistWindStatus(inc, H.zones[k]) === 'down') {
        H.windWarn[k] = 1;
        const up = typeof tacUpSide === 'function' && tacHistRefBoard(inc) ? tacUpSide(tacHistRefBoard(inc)) : null;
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
  if (typeof tacHistOpsStep === 'function') tacHistOpsStep(inc, stepDt, activePlayer);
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
  if (typeof tacHistScanEsc === 'function') tacHistScanEsc(inc);
  const sh = tacHistSecShort(inc, B, secIdx);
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
    if (!silent) msg = '待命集結區目前沒有車輛';
    return 0;
  }
  let n = 0;
  for (const u of staged) {
    const idx = tacHistPickBestSec(inc, u);
    if (tacHistSendFromStage(inc, u.id, idx, true)) n++;
  }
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
    if (q.carry || (q.bCarry && q.bCarry.length)) return '正在搬運傷患';
  }
  return '';
}

// 將分區內車輛調回待命集結區（Staging Area，u.tsec = -1）
function tacHistRecallToStage(inc, uid, silent) {
  const u = S.units.find((x) => x.id === uid && x.inc === inc.id && x.st === 'work');
  if (!u) return false;
  const why = tacHistCanRecall(inc, u);
  if (why) {
    if (!silent) msg = u.cs + ' 無法調回集結區：' + why;
    return false;
  }
  const Bs = tacHistBoards(inc);
  const idx = inc.tacS ? (u.tsec ?? 0) : 0;
  const B = Bs[idx];
  // 解除非指揮站之站點佔用，避免殘留空站點
  if (B && B.st) {
    for (const k of Object.keys(B.st)) {
      if (k !== 'icp' && B.st[k] && B.st[k].u === u.id && typeof tacStnClose === 'function') {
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
  if (!silent) {
    msg = u.cs + ' 已調回待命集結區';
    radio(inc, u.cs, '收到，已自原分區撤出並返回待命集結區（Staging Area）整備待派。');
  }
  tTopH = tSideH = tBotH = '';
  return true;
}
