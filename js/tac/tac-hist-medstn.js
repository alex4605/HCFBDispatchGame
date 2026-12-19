// 歷史案件集中醫療站：二次檢傷、醫療官、後送官順位與併車、街道救護車
// 由 tac-hist-med.js 拆出：載入順序緊接在 tac-hist-med.js 之後（同一個全域範圍，函式與常數照原順序）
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
    initSev: sev,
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
    fromNm: tacHistSecShort(inc, B, secIdx),
  });
  return true;
}

// 區域醫療官主動處置（穩定生命徵象＋加速止血輸液）
function tacHistMedBoostTreat(inc, pid, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  const p = H.med.queue.find((x) => x.id === pid);
  if (!p) return false;
  if (p.stabilized) {
    if (!silent) msg = '傷患 #' + p.id + ' 已由該區醫療官完成重點穩傷';
    return false;
  }
  p.stabilized = 1;
  p.treatProg = 1;
  p.hp = Math.min(1, p.hp + 0.14);
  if (H.logi) H.logi.med = Math.max(0, H.logi.med - 1.5);
  if (!silent) msg = TAC_SEVN[p.sev] + '區醫療官已完成傷患 #' + p.id + ' 靜脈輸液與重點穩傷';
  tSideH = '';
  return true;
}

// 後送官調整後送先後順位（dir: -1 提前，+1 延後）
function tacHistMedMoveOrder(inc, pid, dir, silent) {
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
  if (!silent) msg = '後送官已調整傷患 #' + pid + (dir < 0 ? ' 提前後送順位' : ' 延後後送順位');
  tSideH = '';
  return true;
}

// 後送官勾選「同車併載配對」（允許 1 重+1 輕 或 2 輕傷併一輛 91；禁止 2 名紅區危急硬塞同車）
function tacHistMedTogglePair(inc, pid, silent) {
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
    if (!silent) msg = '已解除併車組 #P' + oldId;
    tSideH = '';
    return true;
  }

  // 第一步：選取第一位併車對象
  if (!M.pairSel) {
    M.pairSel = pid;
    if (!silent) msg = '已選取傷患 #' + pid + '，請再勾選另一名傷患完成同車併載配對';
    tSideH = '';
    return true;
  }

  // 再點自己 -> 取消選取
  if (M.pairSel === pid) {
    M.pairSel = null;
    if (!silent) msg = '已取消併車選取';
    tSideH = '';
    return true;
  }

  const p1 = M.queue.find((x) => x.id === M.pairSel);
  M.pairSel = null;
  if (!p1) return false;
  if (p1.sev === 'red' && p.sev === 'red') {
    if (!silent) msg = '⚠ 兩名紅色危急傷患不可併載同一輛 91 救護車（需獨立高階監測）';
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
    M.regTotal++;
  }
  if (!p.reg && !(p.cont > 0)) {
    p.reg = true;
    p.regProg = 1;
    M.regTotal++;
  }
  if (!silent) {
    msg = '後送官已配對併車 #P' + pairId + '（#' + p1.id + ' ＋ #' + p.id + ' 同乘一車後送）';
  }
  tSideH = '';
  return true;
}

// 玩家完成後送登記／設優先
function tacHistMedRegister(inc, pid, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  const p = H.med.queue.find((x) => x.id === pid);
  if (!p) return false;
  if (!p.reg) {
    p.reg = true;
    p.regProg = 1;
    H.med.regTotal++;
    if (!silent) msg = '已完成傷患 #' + p.id + ' 後送登記（排入救護車裝載）';
  } else {
    p.pri = p.pri ? 0 : 1;
    if (!silent) msg = p.pri ? '傷患 #' + p.id + ' 已設為最優先後送' : '已取消傷患 #' + p.id + ' 插隊優先';
  }
  tSideH = '';
  return true;
}

function tacHistMedRegAll(inc, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return 0;
  let n = 0;
  for (const p of H.med.queue) {
    if (!p.reg && !(p.cont > 0)) {
      p.reg = true;
      p.regProg = 1;
      H.med.regTotal++;
      n++;
    }
  }
  if (!silent) msg = n ? '已完成 ' + n + ' 名傷患後送登記' : '目前沒有待登記傷患';
  tSideH = '';
  return n;
}

function tacHistMedSetHosp(inc, pid, hospIdx, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.med) return false;
  const p = H.med.queue.find((x) => x.id === pid);
  if (!p) return false;
  p.hospIdx = hospIdx;
  if (p.pairId) {
    for (const x of H.med.queue) if (x.pairId === p.pairId) x.hospIdx = hospIdx;
  }
  const hObj = typeof HOSP !== 'undefined' && HOSP[hospIdx] ? HOSP[hospIdx] : null;
  if (!silent) msg = '傷患 #' + p.id + ' 指定後送至 ' + (hObj ? hObj.n : '鄰近醫院');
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

// 每幀更新集中醫療站（支援雙醫療站分流、門口二次檢傷、後送官順位併車、實際馬路救護車／消救車／民車動態）
function tacHistMedStep(inc, dt, activePlayer) {
  const H = inc && inc.hist;
  if (!H || !H.med || !H.map || dt <= 0) return;
  const M = H.med;
  const Bs = tacHistBoards(inc);
  const medSp = tacHistLiveOf(inc, 'treat');
  const med2Sp = tacHistLiveOf(inc, 'treat2');
  const hasTreat = !!(medSp || med2Sp);
  const dualTreat = !!(medSp && med2Sp);
  const isClinicLike = (sp) => sp && (sp.ty === 'clinic' || sp.ty === 'stationhall' || sp.ty === 'terminal');
  const clinicBonus = isClinicLike(medSp) || isClinicLike(med2Sp) ? 0.8 : 1;
  const ctrlBonus = dualTreat
    ? (tacHistSpaceCtrl(medSp) + tacHistSpaceCtrl(med2Sp)) / 2
    : medSp
      ? tacHistSpaceCtrl(medSp)
      : med2Sp
        ? tacHistSpaceCtrl(med2Sp)
        : 0.9;
  const hmTreat = typeof tacHistTreatMult === 'function' ? tacHistTreatMult(inc, Bs[0]) : 1;
  const hasEmsRole = Bs.some((B) => B.role && B.role.ems);
  const hasTriage = Bs.some((B) => B.st && B.st.triage);
  const volMed = H.vol ? H.vol.asg.med || 0 : 0;
  const famPenalty = H.family && H.family.intrusionRisk > 0.45 ? 0.72 : 1;

  // 0) 門口二次檢傷官處理 H.med.intake -> 轉入紅／黃／綠區 H.med.queue（雙醫療站時檢傷速度 +45%）
  const triSpd =
    (hasTreat ? 0.42 : 0.24) *
    (dualTreat ? 1.45 : 1) *
    (1 + volMed * 0.16) *
    (hasTriage ? 1.2 : 1) *
    ctrlBonus *
    famPenalty;
  for (let i = M.intake.length - 1; i >= 0; i--) {
    const p = M.intake[i];
    p.triProg = Math.min(1, (p.triProg || 0) + dt * triSpd);
    if (p.triProg >= 1) {
      M.intake.splice(i, 1);
      // 門口二次檢傷可能發現隱性內出血升級（黃->紅）或虛驚降級（黃->綠）
      const roll = rng();
      if (p.sev === 'yellow' && p.hp < 0.65 && roll < 0.24) {
        p.sev = 'red';
        p.reTriNote = '二次檢傷升紅';
        M.triOfficer.upgraded++;
      } else if (p.sev === 'yellow' && p.hp > 0.84 && roll < 0.18) {
        p.sev = 'green';
        p.reTriNote = '二次檢傷降綠';
        M.triOfficer.downgraded++;
      } else if (p.sev === 'green' && p.hp < 0.72 && roll < 0.12) {
        p.sev = 'yellow';
        p.reTriNote = '二次檢傷升黃';
        M.triOfficer.upgraded++;
      } else {
        p.reTriNote = '覆核維持';
      }
      p.bayIdx = dualTreat ? (p.id % 2 === 0 ? 2 : 1) : medSp ? 1 : 2;
      M.triOfficer.done++;
      M.queue.push(p);
    }
  }

  // 1) 更新紅／黃／綠區傷患穩傷、去污與後送登記進度
  for (const p of M.queue.slice()) {
    if (p.cont > 0) {
      p.ct = p.ct || S.t;
      if (S.t - p.ct > (Bs.some((B) => B.st && B.st.decon) ? 10 : 45)) p.cont = 0;
    }
    if (hasTreat && (p.treatProg || 0) < 1) {
      p.treatProg = Math.min(1, (p.treatProg || 0) + dt * (0.14 + volMed * 0.04) * (dualTreat ? 1.25 : 1));
    }
    let rate = p.sev === 'red' ? 0.0052 : p.sev === 'yellow' ? 0.0015 : 0;
    if (hasTreat) rate *= (0.28 * hmTreat * clinicBonus) / ctrlBonus;
    else rate *= 1.1;
    if (p.stabilized) rate *= 0.45;
    p.hp -= dt * rate;
    if (p.sev === 'yellow' && p.hp < 0.4) {
      p.sev = 'red';
      radio(inc, '醫療站', '黃區醫療官回報：傷患 #' + p.id + ' 生命徵象惡化轉入紅區，請後送官提前順位！');
    }
    if (p.hp <= 0) {
      const ix = M.queue.indexOf(p);
      if (ix >= 0) M.queue.splice(ix, 1);
      if (p.pairId) {
        for (const x of M.queue) if (x.pairId === p.pairId) x.pairId = 0;
      }
      const oB = Bs[p.secIdx] || Bs[0];
      if (oB) {
        oB.lost = (oB.lost || 0) + 1;
        oB.dws = (oB.dws || 0) + 1;
      }
      S.rep = Math.max(0, S.rep - 3);
      radio(inc, '醫療站', '傷患 #' + p.id + ' 於醫療站待送期間不治（評鑑 -3）。');
      if (S.rep <= 0) S.over = true;
      continue;
    }
    if (!p.reg && !(p.cont > 0)) {
      const regSpd =
        (hasTreat ? 0.28 : 0.09) *
        (dualTreat ? 1.25 : 1) *
        (1 + volMed * 0.14) *
        (hasEmsRole ? 1.35 : 1) *
        (hasTriage ? 1.2 : 1) *
        ctrlBonus;
      p.regProg = Math.min(1, (p.regProg || 0) + dt * regSpd);
      if (p.regProg >= 1) {
        p.reg = true;
        M.regTotal++;
      }
    }
  }

  // 2) 運輸型救護車裝載與發車（支援雙醫療站分流、集結接駁／直達模式，並於實際街道產生動態救護車）
  const evM = typeof tacHistEvacMult === 'function' ? tacHistEvacMult(inc) : 1;
  const ambs = tacHistTransportAmbs(inc);
  const overlapKeys = new Set(
    ((H.routes && H.routes.metrics && H.routes.metrics.overlaps) || []).map((p) => p[0] + ',' + p[1]),
  );
  const loadingCount = ambs.filter((u) => (u.load || 0) > 0).length;

  for (const u of ambs) {
    if ((u.load || 0) > 0) {
      u.load = (u.load || 0) - dt;
      const act = H.routes.ambActors.find((a) => a.uid === u.id && a.st !== 'out');
      if (act && act.st === 'load') act.loadT = Math.max(0, u.load);

      if (u.load <= 0) {
        u.load = 0;
        const carry = u.carryP || [];
        const bayIdx = u._histBay || (carry[0] && carry[0].bayIdx) || 1;
        const targetHosp =
          carry[0] && typeof HOSP !== 'undefined' && HOSP[carry[0].hospIdx] ? HOSP[carry[0].hospIdx] : null;
        const th = targetHosp ? { h: targetHosp, p: chase(baseF(targetHosp, 0), u) } : toHosp(u);
        if (th && th.p) {
          const n = carry.length;
          const red = carry.some((x) => x.sev === 'red');
          const paired = n >= 2 && carry[0].pairId && carry[0].pairId === carry[1].pairId;
          u.path = th.p;
          u.st = 'tx';
          u.txT = 0;
          unpark(u);
          if (inc.train && u.trainee) u.trInc = inc.id;
          u.inc = null;
          M.txTotal += n;
          if (th.h && typeof HOSP !== 'undefined') {
            const hi = HOSP.indexOf(th.h);
            if (hi >= 0) M.hospLoad[hi] = (M.hospLoad[hi] || 0) + n;
          }
          for (const cp of carry) {
            const oB = Bs[cp.secIdx] || Bs[0];
            if (oB) oB.tx = (oB.tx || 0) + 1;
          }
          const outDir = bayIdx === 2 && med2Sp ? 'out2' : 'out';
          const outPath = tacHistGetStreetPath(inc, outDir, carry[0] ? carry[0].hospIdx : 0, bayIdx);
          if (act) {
            act.st = 'out';
            act.path = outPath;
            act.p = 0;
            act.patCount = n;
            act.hasRed = red;
            act.bayIdx = bayIdx;
            act.hospNm = th.h ? th.h.n : '醫院';
          } else if (outPath.length >= 2) {
            H.routes.ambActors = H.routes.ambActors.filter((a) => a.uid !== u.id);
            H.routes.ambActors.push({
              uid: u.id,
              cs: u.cs,
              code: u.code,
              st: 'out',
              bayIdx,
              path: outPath,
              p: 0,
              spd: 0.28 / Math.max(0.6, evM),
              patCount: n,
              hasRed: red,
              hospNm: th.h ? th.h.n : '醫院',
            });
          }
          radio(
            inc,
            u.cs,
            '於' +
              (bayIdx === 2 && med2Sp ? '第二醫療站②' : '主醫療站①') +
              '載運' +
              (paired ? '併車配對 ' : '') +
              n +
              ' 名傷患' +
              (red ? '（含紅區）' : '') +
              '，沿' +
              (bayIdx === 2 && med2Sp ? '副出場道②' : '出場道①') +
              '後送' +
              (th.h ? th.h.n : '鄰近醫院') +
              '。',
          );
        } else {
          for (const cp of carry) M.queue.push(cp);
        }
        u.carryP = null;
        u._histBay = 0;
      }
      continue;
    }

    const ready = M.queue
      .filter((p) => p.reg && !(p.cont > 0))
      .sort((a, b) => {
        if (M.policy === 'red_first') {
          return (
            (b.pri || 0) - (a.pri || 0) || TAC_SEVP[a.sev] - TAC_SEVP[b.sev] || (a.order || a.id) - (b.order || b.id)
          );
        }
        return (
          (b.pri || 0) - (a.pri || 0) || (a.order || a.id) - (b.order || b.id) || TAC_SEVP[a.sev] - TAC_SEVP[b.sev]
        );
      });
    if (!ready.length) continue;

    if (
      u.code === '95' &&
      M.policy === 'bus_batch' &&
      ready.length < 3 &&
      !ready.some((p) => p.sev === 'red') &&
      S.t - ready[0].t < 10
    ) {
      continue;
    }

    let take = [];
    if (u.code === '95') {
      take = ready.slice(0, 6);
    } else {
      const first = ready[0];
      take.push(first);
      if (first.pairId) {
        const mate = ready.find((x) => x !== first && x.pairId === first.pairId);
        if (mate) take.push(mate);
      } else if (first.sev !== 'red') {
        const mate = ready.find((x) => x !== first && !x.pairId && x.sev !== 'red');
        if (mate) take.push(mate);
      }
    }

    for (const p of take) {
      const ix = M.queue.indexOf(p);
      if (ix >= 0) M.queue.splice(ix, 1);
    }
    const bayIdx = dualTreat ? (take[0] && take[0].bayIdx === 2 ? 2 : 1) : medSp ? 1 : 2;
    u.carryP = take;
    u._histBay = bayIdx;
    const baseT = u.code === '95' ? 6 : 4.4;
    // 直達模式若單站同時超過 2 車搶靠門口會略受擁擠；集結區接駁模式則有序放行
    const directJam = H.routes.ambMode === 'direct' && !dualTreat && loadingCount >= 2 ? 1.18 : 1;
    u.load = (baseT * evM * directJam) / ctrlBonus;

    const inPath = tacHistGetStreetPath(inc, 'in', take[0] ? take[0].hospIdx : 0, bayIdx);
    if (inPath.length >= 2) {
      // 同一車只保留一個動畫角色：前一趟的「離場」動畫尚未跑完就再次進場時，舊角色會與新角色並存，地圖上同一呼號（如 92）出現兩次
      H.routes.ambActors = H.routes.ambActors.filter((a) => a.uid !== u.id);
      H.routes.ambActors.push({
        uid: u.id,
        cs: u.cs,
        code: u.code,
        st: 'in',
        bayIdx,
        ambMode: H.routes.ambMode || 'stage',
        path: inPath,
        p: 0,
        spd: 0.56 / Math.max(0.6, evM),
        loadT: u.load,
        loadMax: u.load,
        patCount: take.length,
        hasRed: take.some((x) => x.sev === 'red'),
        hospNm: '',
      });
    }
  }

  // 3) 更新總覽街道上的真實救護車動態（遇未交管交錯格時減速塞車）
  if (H.routes && H.routes.ambActors) {
    for (const a of H.routes.ambActors) {
      if (a.st === 'in') {
        const curCell =
          a.path && a.path.length ? a.path[Math.min(a.path.length - 1, Math.floor(a.p * (a.path.length - 1)))] : null;
        const jammed = curCell && overlapKeys.has(curCell[0] + ',' + curCell[1]);
        a.jammed = !!jammed;
        a.p = Math.min(1, a.p + dt * a.spd * (jammed ? 0.45 : 1));
        if (a.p >= 1) a.st = 'load';
      } else if (a.st === 'out') {
        const curCell =
          a.path && a.path.length ? a.path[Math.min(a.path.length - 1, Math.floor(a.p * (a.path.length - 1)))] : null;
        const jammed = curCell && overlapKeys.has(curCell[0] + ',' + curCell[1]);
        a.jammed = !!jammed;
        a.p += dt * a.spd * (jammed ? 0.45 : 1);
      }
    }
    H.routes.ambActors = H.routes.ambActors.filter((a) => !(a.st === 'out' && a.p >= 1));
  }

  // 4) 更新消救進場動線上的動態消防／特搜車輛（fireActors：依 fireIn 進出集結區與作業區）
  if (H.routes) {
    if (!Array.isArray(H.routes.fireActors)) H.routes.fireActors = [];
    H.routes._fireSpawnCd = Math.max(0, (H.routes._fireSpawnCd || 0) - dt);
    const fireUnits = tacSecRaw(inc).filter((u) => u.st === 'work' && u.code !== '91' && u.code !== '95');
    if (fireUnits.length > 0 && H.routes._fireSpawnCd <= 0 && H.routes.fireActors.length < 3) {
      const fPath = tacHistGetStreetPath(inc, 'fireIn', 0, 1);
      if (fPath.length >= 2) {
        const uPick = fireUnits[Math.floor(rng() * fireUnits.length)];
        H.routes.fireActors.push({
          cs: uPick.cs,
          code: uPick.code,
          path: fPath,
          p: 0,
          spd: 0.24 / Math.max(0.7, (H.routes.metrics && H.routes.metrics.fireMult) || 1),
        });
        H.routes._fireSpawnCd = 7.5;
      }
    }
    for (const fa of H.routes.fireActors) {
      const curCell =
        fa.path && fa.path.length
          ? fa.path[Math.min(fa.path.length - 1, Math.floor(fa.p * (fa.path.length - 1)))]
          : null;
      const jammed = curCell && overlapKeys.has(curCell[0] + ',' + curCell[1]);
      fa.jammed = !!jammed;
      fa.p += dt * fa.spd * (jammed ? 0.5 : 1);
    }
    H.routes.fireActors = H.routes.fireActors.filter((fa) => fa.p < 1);

    // 5) 外環一般民車改道車流（civActors：於外圍替代道行駛，見交警／義交哨點配合減速禮讓）
    if (!Array.isArray(H.routes.civActors)) H.routes.civActors = [];
    H.routes._civCd = Math.max(0, (H.routes._civCd || 0) - dt);
    if (H.routes._civCd <= 0 && H.routes.civActors.length < 4) {
      const outerLoops = [
        [
          [0, 2],
          [0, 3],
          [0, 4],
          [0, 5],
        ],
        [
          [7, 5],
          [7, 4],
          [7, 3],
          [7, 2],
        ],
        [
          [2, 0],
          [3, 0],
          [4, 0],
          [5, 0],
        ],
        [
          [5, 7],
          [4, 7],
          [3, 7],
          [2, 7],
        ],
      ];
      const lp = outerLoops[Math.floor(rng() * outerLoops.length)];
      if (!lp.some((p) => tacHistIsRoadBlocked(inc, p[0], p[1]))) {
        H.routes.civActors.push({
          path: lp,
          p: 0,
          spd: 0.16 + rng() * 0.08,
          seed: Math.floor(rng() * 997),
        });
      }
      H.routes._civCd = 4.2;
    }
    const postMap = H.routes.posts || {};
    for (const ca of H.routes.civActors) {
      const curCell =
        ca.path && ca.path.length
          ? ca.path[Math.min(ca.path.length - 1, Math.floor(ca.p * (ca.path.length - 1)))]
          : null;
      const atCtrl = curCell && !!postMap[curCell[0] + ',' + curCell[1]];
      ca.p += dt * ca.spd * (atCtrl ? 0.65 : 1);
    }
    H.routes.civActors = H.routes.civActors.filter((ca) => ca.p < 1);
  }

  // 6) 若無人在總覽操作（背景 AI），自動啟動建議配置避免醫療站長期空置
  const treatPlanned =
    tacHistSpaceOf(inc, 'treat') || tacHistSpaceOf(inc, 'treat2') || (H.want && (H.want.treat || H.want.treat2));
  if (!activePlayer && !treatPlanned && (M.queue.length > 0 || M.intake.length > 0)) {
    tacHistAutoPlanMap(inc, true);
  }
}

// 取得某歷史性案件全戰區待送醫總人數（門口二次檢傷 + 紅黃綠區佇列）
function tacHistTotalMedQueue(inc) {
  if (!inc || !inc.hist || !inc.hist.med) return 0;
  return (inc.hist.med.intake ? inc.hist.med.intake.length : 0) + inc.hist.med.queue.length;
}
