// 歷史案件集中醫療站的每步更新：檢傷、治療、後送
'use strict';

/** 這一幀共用的狀態：兩處醫療站、人力與加成 */
function tacHistMedCtx(inc) {
  const H = inc.hist,
    M = H.med;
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
  const hmTreat = tacHistTreatMult(inc, Bs[0]);
  const hasEmsRole = Bs.some((B) => B.role && B.role.ems);
  const hasTriage = Bs.some((B) => B.st && B.st.triage);
  const volMed = H.vol ? H.vol.asg.med || 0 : 0;
  const famPenalty = H.family && H.family.intrusionRisk > 0.45 ? 0.72 : 1;
  return {
    H,
    M,
    Bs,
    medSp,
    med2Sp,
    hasTreat,
    dualTreat,
    clinicBonus,
    ctrlBonus,
    hmTreat,
    hasEmsRole,
    hasTriage,
    volMed,
    famPenalty,
  };
}
/** 門口二次檢傷官處理 H.med.intake -> 轉入紅／黃／綠區 H.med.queue（雙醫療站時檢傷速度 +45%） */
function tacHistMedTriage(X, dt) {
  const { M, medSp, hasTreat, dualTreat, ctrlBonus, hasTriage, volMed, famPenalty } = X;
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
}
/** 紅／黃／綠區傷患的穩傷、去污與後送登記進度 */
function tacHistMedCare(inc, X, dt) {
  const { M, Bs, hasTreat, dualTreat, clinicBonus, ctrlBonus, hmTreat, hasEmsRole, hasTriage, volMed } = X;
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
      repLose(3, '傷患等待後送死亡', inc);
      radio(inc, '醫療站', '傷患 #' + p.id + ' 於醫療站待送期間不治（評鑑 -3）。');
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
      }
    }
  }
}
/** 可以後送的傷患，依後送官的順位規則排好 */
function tacHistMedReady(M) {
  return M.queue
    .filter((p) => p.reg && !(p.cont > 0))
    .sort((a, b) => {
      if (M.policy === 'red_first') {
        return (
          (b.pri || 0) - (a.pri || 0) || TAC_SEVP[a.sev] - TAC_SEVP[b.sev] || (a.order || a.id) - (b.order || b.id)
        );
      }
      return (b.pri || 0) - (a.pri || 0) || (a.order || a.id) - (b.order || b.id) || TAC_SEVP[a.sev] - TAC_SEVP[b.sev];
    });
}
/** 依車種決定這一趟載誰：大型救護車最多六名，一般救護車依併車配對或兩名非紅區 */
function tacHistMedTake(u, ready) {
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
  return take;
}
/** 街道上的救護車動畫改成離場 */
function tacHistAmbOut(inc, X, u, act, th, carry, bayIdx) {
  const { H, med2Sp } = X;
  const n = carry.length,
    red = carry.some((x) => x.sev === 'red'),
    evM = tacHistEvacMult(inc);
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
}
/** 裝載中的救護車：裝好就發車送醫 */
function tacHistAmbGo(inc, X, u, dt) {
  const { H, M, Bs, med2Sp } = X;
  u.load = (u.load || 0) - dt;
  const act = H.routes.ambActors.find((a) => a.uid === u.id && a.st !== 'out');

  if (u.load > 0) return;
  u.load = 0;
  const carry = u.carryP || [];
  const bayIdx = u._histBay || (carry[0] && carry[0].bayIdx) || 1;
  const targetHosp = carry[0] && HOSP[carry[0].hospIdx] ? HOSP[carry[0].hospIdx] : null;
  const th = targetHosp ? { h: targetHosp, p: chase(baseF(targetHosp, 0), u) } : toHosp(u);
  if (th && th.p) {
    const n = carry.length;
    const red = carry.some((x) => x.sev === 'red');
    const paired = n >= 2 && carry[0].pairId && carry[0].pairId === carry[1].pairId;
    u.path = th.p;
    u.st = 'tx';
    u.txT = 0;
    hospBoard(u, inc, true, carry);
    unpark(u);
    if (inc.train && u.trainee) u.trInc = inc.id;
    u.inc = null;
    M.txTotal += n;
    if (th.h) {
      const hi = HOSP.indexOf(th.h);
      if (hi >= 0) M.hospLoad[hi] = (M.hospLoad[hi] || 0) + n;
    }
    for (const cp of carry) {
      const oB = Bs[cp.secIdx] || Bs[0];
      if (oB) oB.tx = (oB.tx || 0) + 1;
    }
    tacHistAmbOut(inc, X, u, act, th, carry, bayIdx);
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
/** 空的救護車：挑傷患上車 */
function tacHistAmbLoad(inc, X, u, evM, loadingCount) {
  const { H, M, medSp, dualTreat, ctrlBonus } = X;
  const ready = tacHistMedReady(M);
  if (!ready.length) return;

  if (
    u.code === '95' &&
    M.policy === 'bus_batch' &&
    ready.length < 3 &&
    !ready.some((p) => p.sev === 'red') &&
    S.t - ready[0].t < 10
  ) {
    return;
  }

  // 人還在場內作業（或帶著民眾走出來）就等他們收隊，不把車開走
  if (!tacHistBoards(inc).every((B) => tacEmsLoadOK(inc, B, u))) return;

  const take = tacHistMedTake(u, ready);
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
      patCount: take.length,
      hasRed: take.some((x) => x.sev === 'red'),
      hospNm: '',
    });
  }
}
/** 運輸型救護車裝載與發車（雙醫療站分流、集結接駁／直達模式，並於實際街道產生動態救護車） */
function tacHistMedEvac(inc, X, dt) {
  const evM = tacHistEvacMult(inc);
  const ambs = tacHistTransportAmbs(inc);
  const loadingCount = ambs.filter((u) => (u.load || 0) > 0).length;

  for (const u of ambs) {
    if ((u.load || 0) > 0) tacHistAmbGo(inc, X, u, dt);
    else tacHistAmbLoad(inc, X, u, evM, loadingCount);
  }
}
/** 動畫角色目前走到路徑的哪一格 */
const tacHistActCell = (a) =>
  a.path && a.path.length ? a.path[Math.min(a.path.length - 1, Math.floor(a.p * (a.path.length - 1)))] : null;
/** 沒有交管、進出動線交錯的路口格 */
function tacHistJamCells(H) {
  return new Set(((H.routes && H.routes.metrics && H.routes.metrics.overlaps) || []).map((p) => p[0] + ',' + p[1]));
}
/** 總覽街道上的救護車動態（遇未交管交錯格時減速塞車） */
function tacHistAmbMove(H, overlapKeys, dt) {
  for (const a of H.routes.ambActors) {
    if (a.st === 'in') {
      const curCell = tacHistActCell(a);
      const jammed = curCell && overlapKeys.has(curCell[0] + ',' + curCell[1]);
      a.jammed = !!jammed;
      a.p = Math.min(1, a.p + dt * a.spd * (jammed ? 0.45 : 1));
      if (a.p >= 1) a.st = 'load';
    } else if (a.st === 'out') {
      const curCell = tacHistActCell(a);
      const jammed = curCell && overlapKeys.has(curCell[0] + ',' + curCell[1]);
      a.jammed = !!jammed;
      a.p += dt * a.spd * (jammed ? 0.45 : 1);
    }
  }
  H.routes.ambActors = H.routes.ambActors.filter((a) => !(a.st === 'out' && a.p >= 1));
}
/** 消救進場動線上的消防／特搜車輛（依 fireIn 進出集結區與作業區） */
function tacHistFireMove(inc, H, overlapKeys, dt) {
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
    const curCell = tacHistActCell(fa);
    const jammed = curCell && overlapKeys.has(curCell[0] + ',' + curCell[1]);
    fa.jammed = !!jammed;
    fa.p += dt * fa.spd * (jammed ? 0.5 : 1);
  }
  H.routes.fireActors = H.routes.fireActors.filter((fa) => fa.p < 1);
}
/** 外環替代道路，民車改道走這幾段 */
const TAC_HIST_LOOPS = [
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
/** 外環一般民車改道車流（於外圍替代道行駛，見交警／義交哨點配合減速禮讓） */
function tacHistCivMove(inc, H, dt) {
  if (!Array.isArray(H.routes.civActors)) H.routes.civActors = [];
  H.routes._civCd = Math.max(0, (H.routes._civCd || 0) - dt);
  if (H.routes._civCd <= 0 && H.routes.civActors.length < 4) {
    const lp = TAC_HIST_LOOPS[Math.floor(rng() * TAC_HIST_LOOPS.length)];
    if (!lp.some((p) => tacHistIsRoadBlocked(inc, p[0], p[1]))) {
      H.routes.civActors.push({
        path: lp.map((p) => p.slice()),
        p: 0,
        spd: 0.16 + rng() * 0.08,
        seed: Math.floor(rng() * 997),
      });
    }
    H.routes._civCd = 4.2;
  }
  const postMap = H.routes.posts || {};
  for (const ca of H.routes.civActors) {
    const curCell = tacHistActCell(ca);
    const atCtrl = curCell && !!postMap[curCell[0] + ',' + curCell[1]];
    ca.p += dt * ca.spd * (atCtrl ? 0.65 : 1);
  }
  H.routes.civActors = H.routes.civActors.filter((ca) => ca.p < 1);
}
/** 醫療站有人在等、現場與路上的救護車又載不完：由醫療站請求增派（作業區收尾之後也照樣請求） @param {any} inc @param {any} M @param {number} dt */
function tacHistAmbAsk(inc, M, dt) {
  const B = inc.tac;
  M.askT = Math.max(0, (M.askT || 0) - dt);
  if (!B || inc.train || inc.req || M.askT > 0 || !M.queue.length) return;
  M.askT = 10;
  const coming = S.units.filter((u) => u.inc === inc.id && isAmb(u) && u.st === 'go');
  const seats = tacHistTransportAmbs(inc)
    .filter((u) => !u.load)
    .concat(coming)
    .reduce((n, u) => n + ambSeats(u), 0);
  if (M.queue.length > seats && tacAmbReq(inc, B, 1)) M.askT = 45;
}
// 每幀更新集中醫療站（支援雙醫療站分流、門口二次檢傷、後送官順位併車、實際馬路救護車／消救車／民車動態）
function tacHistMedStep(inc, dt, activePlayer) {
  const H = inc && inc.hist;
  if (!H || !H.med || !H.map || dt <= 0) return;
  const X = tacHistMedCtx(inc),
    M = X.M;
  tacHistMedTriage(X, dt);
  tacHistMedCare(inc, X, dt);
  const jam = tacHistJamCells(H); // 先記下發車前的塞車格
  tacHistMedEvac(inc, X, dt);
  tacHistAmbAsk(inc, M, dt);
  if (H.routes && H.routes.ambActors) tacHistAmbMove(H, jam, dt);
  if (H.routes) {
    tacHistFireMove(inc, H, jam, dt);
    tacHistCivMove(inc, H, dt);
  }
  // 若無人在總覽操作（背景 AI），自動啟動建議配置避免醫療站長期空置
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
