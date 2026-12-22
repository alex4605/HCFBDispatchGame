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
  if (tacUpSide(B0) === side) return 'up';
  if (tacDownSide(B0, side)) return 'down';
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
  if (!inc || !tacIsHistoric(inc, inc.tac)) return null;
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
  tacHistMapEnsure(inc);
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
  const sp = tacHistSpaceOf(inc, 'icp');
  const spMatch = sp && sp.side === side;
  const ws = tacHistWindStatus(inc, side);
  let m = 1;
  if (ws === 'up') m = 1.06;
  else if (ws === 'down' && tacHistHasPlume(inc) && !(spMatch && sp.indoor)) m = 0.88;
  if (spMatch) m *= tacHistSpaceCtrl(sp);
  return m;
}

function tacHistTreatMult(inc, B) {
  if (!inc || !inc.hist) return 1;
  const H = inc.hist;
  let m = 1;
  if (B && B.st && B.st.treat) {
    const side = (H.zones && H.zones.treat) || B.st.treat.side;
    const sp = tacHistSpaceOf(inc, 'treat');
    const spMatch = sp && sp.side === side;
    const ws = tacHistWindStatus(inc, side);
    if (ws === 'up') m *= 0.85;
    else if (ws === 'down' && tacHistHasPlume(inc) && !(spMatch && sp.indoor)) m *= 1.55;
    if (spMatch && sp.ty === 'clinic') m *= 0.8;
    if (spMatch) m /= tacHistSpaceCtrl(sp);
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
    const sp = tacHistSpaceOf(inc, 'rehab');
    const spMatch = sp && sp.side === side;
    const ws = tacHistWindStatus(inc, side);
    if (ws === 'up') m *= 1.25;
    else if (ws === 'down' && tacHistHasPlume(inc) && !(spMatch && sp.indoor)) m *= 0.65;
    if (spMatch && sp.ty === 'shop') m *= 1.15;
    if (spMatch) m *= tacHistSpaceCtrl(sp);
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
