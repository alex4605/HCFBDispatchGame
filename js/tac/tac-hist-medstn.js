// 歷史案件集中醫療站：二次檢傷、醫療官、後送官順位與併車、街道救護車
// 由 tac-hist-routes.js 拆出：載入順序緊接在 tac-hist-routes.js 之後（同一個全域範圍，函式與常數照原順序）
// 接續檔：tac-hist-medstn-step.js（檢傷、治療、後送）
'use strict';

// ===== 集中醫療站：門口二次檢傷、紅／黃／綠區醫療官、後送官順位與併車配對、實際街道救護車 =====
function tacHistMedPush(inc, B, p) {
  const H = tacHistEnsure(inc);
  if (!H) return false;
  tacHistMapEnsure(inc);
  const secIdx = tacHistIdxOf(inc, B);
  const M = H.med;
  const he = H.map.hospExits[0];
  let bestHosp = he ? he.hospIdx : 0;
  if (H.map.hospExits.length > 1) {
    const sorted = H.map.hospExits
      .slice()
      .sort((a, b) => (M.hospLoad[a.hospIdx] || 0) - (M.hospLoad[b.hospIdx] || 0) || a.etaMin - b.etaMin);
    bestHosp = sorted[0].hospIdx;
  }
  const sev = p.sev || 'yellow';
  // 先送至醫療站門口二次檢傷區（H.med.intake）
  M.intake.push({
    id: M.nextPid++,
    secIdx,
    sev,
    hp: p.hp !== undefined ? p.hp : 0.75,
    cont: p.cont || 0,
    t: S.t,
    triProg: 0,
    reTriNote: '',
    treatProg: 0,
    stabilized: 0,
    reg: false,
    regProg: 0,
    pri: 0,
    order: M.nextOrder++,
    pairId: 0,
    hospIdx: bestHosp,
    fromNm: tacHistSecShort(inc, B),
  });
  return true;
}

// 區域醫療官主動處置（穩定生命徵象＋加速止血輸液）
function tacHistMedBoostTreat(inc, pid) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  const p = H.med.queue.find((x) => x.id === pid);
  if (!p) return false;
  if (p.stabilized) {
    msg = '傷患 #' + p.id + ' 已由該區醫療官完成重點穩傷';
    return false;
  }
  p.stabilized = 1;
  p.treatProg = 1;
  p.hp = Math.min(1, p.hp + 0.14);
  msg = TAC_SEVN[p.sev] + '區醫療官已完成傷患 #' + p.id + ' 靜脈輸液與重點穩傷';
  tSideH = '';
  return true;
}

// 後送官調整後送先後順位（dir: -1 提前，+1 延後）
function tacHistMedMoveOrder(inc, pid, dir) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  const list = H.med.queue.slice().sort((a, b) => (b.pri || 0) - (a.pri || 0) || (a.order || a.id) - (b.order || b.id));
  const idx = list.findIndex((x) => x.id === pid);
  const tgtIdx = idx + (dir < 0 ? -1 : 1);
  if (idx < 0 || tgtIdx < 0 || tgtIdx >= list.length) return false;
  const a = list[idx],
    b = list[tgtIdx];
  const tmpO = a.order || a.id;
  a.order = b.order || b.id;
  b.order = tmpO;
  if (a.order === b.order) {
    if (dir < 0) a.order--;
    else a.order++;
  }
  // 若跨越優先權分組則同步調整 pri
  if ((a.pri || 0) !== (b.pri || 0)) {
    const tp = a.pri || 0;
    a.pri = b.pri || 0;
    b.pri = tp;
  }
  msg = '後送官已調整傷患 #' + pid + (dir < 0 ? ' 提前後送順位' : ' 延後後送順位');
  tSideH = '';
  return true;
}

// 後送官勾選「同車併載配對」（允許 1 重+1 輕 或 2 輕傷併一輛 91；禁止 2 名紅區危急硬塞同車）
function tacHistMedTogglePair(inc, pid) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  const M = H.med;
  const p = M.queue.find((x) => x.id === pid);
  if (!p) return false;

  // 若已在配對中 -> 解除配對
  if (p.pairId) {
    const oldId = p.pairId;
    for (const x of M.queue) if (x.pairId === oldId) x.pairId = 0;
    if (M.pairSel === pid) M.pairSel = null;
    msg = '已解除併車組 #P' + oldId;
    tSideH = '';
    return true;
  }

  // 第一步：選取第一位併車對象
  if (!M.pairSel) {
    M.pairSel = pid;
    msg = '已選取傷患 #' + pid + '，請再勾選另一名傷患完成同車併載配對';
    tSideH = '';
    return true;
  }

  // 再點自己 -> 取消選取
  if (M.pairSel === pid) {
    M.pairSel = null;
    msg = '已取消併車選取';
    tSideH = '';
    return true;
  }

  const p1 = M.queue.find((x) => x.id === M.pairSel);
  M.pairSel = null;
  if (!p1) return false;
  if (p1.sev === 'red' && p.sev === 'red') {
    msg = '⚠ 兩名紅色危急傷患不可併載同一輛 91 救護車（需獨立高階監測）';
    tSideH = '';
    return false;
  }
  const pairId = M.nextPairId++;
  p1.pairId = pairId;
  p.pairId = pairId;
  p.hospIdx = p1.hospIdx;
  p.order = (p1.order || p1.id) + 0.01;
  if (!p1.reg && !(p1.cont > 0)) {
    p1.reg = true;
    p1.regProg = 1;
  }
  if (!p.reg && !(p.cont > 0)) {
    p.reg = true;
    p.regProg = 1;
  }
  msg = '後送官已配對併車 #P' + pairId + '（#' + p1.id + ' ＋ #' + p.id + ' 同乘一車後送）';
  tSideH = '';
  return true;
}

// 玩家完成後送登記／設優先
function tacHistMedRegister(inc, pid) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  const p = H.med.queue.find((x) => x.id === pid);
  if (!p) return false;
  if (!p.reg) {
    p.reg = true;
    p.regProg = 1;
    msg = '已完成傷患 #' + p.id + ' 後送登記（排入救護車裝載）';
  } else {
    p.pri = p.pri ? 0 : 1;
    msg = p.pri ? '傷患 #' + p.id + ' 已設為最優先後送' : '已取消傷患 #' + p.id + ' 插隊優先';
  }
  tSideH = '';
  return true;
}

function tacHistMedRegAll(inc) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return 0;
  let n = 0;
  for (const p of H.med.queue) {
    if (!p.reg && !(p.cont > 0)) {
      p.reg = true;
      p.regProg = 1;
      n++;
    }
  }
  msg = n ? '已完成 ' + n + ' 名傷患後送登記' : '目前沒有待登記傷患';
  tSideH = '';
  return n;
}

function tacHistMedSetHosp(inc, pid, hospIdx) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  const p = H.med.queue.find((x) => x.id === pid);
  if (!p) return false;
  p.hospIdx = hospIdx;
  if (p.pairId) {
    for (const x of H.med.queue) if (x.pairId === p.pairId) x.hospIdx = hospIdx;
  }
  const hObj = HOSP[hospIdx] ? HOSP[hospIdx] : null;
  msg = '傷患 #' + p.id + ' 指定後送至 ' + (hObj ? hObj.n : '鄰近醫院');
  tSideH = '';
  return true;
}

function tacHistMedSetPolicy(inc, pol) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  H.med.policy = pol;
  msg =
    pol === 'red_first'
      ? '後送官策略：紅色危急即時快送'
      : pol === 'bus_batch'
        ? '後送官策略：大傷巴士批次集中後送'
        : '後送官策略：依排程順位與併車自動裝載';
  tSideH = '';
  return true;
}

// 取得戰區可用運輸型救護車（含待命集結區與已到場 91/95，不含當檢傷官或正在載人的車）
function tacHistTransportAmbs(inc) {
  const Bs = tacHistBoards(inc);
  const isBusy = (uid) =>
    Bs.some(
      (B) => (B.tri && B.tri.u === uid) || (B.st && Object.values(B.st).some((s) => s && !s.histOv && s.u === uid)),
    );
  return tacSecRaw(inc).filter((u) => u.st === 'work' && (u.code === '91' || u.code === '95') && !isBusy(u.id));
}
