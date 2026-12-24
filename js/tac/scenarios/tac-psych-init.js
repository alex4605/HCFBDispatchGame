// 精神急症／CIT：開場建置（個案、家屬、警方與衛生局人員、場景）與警方抵達（由 tac-psych.js 拆出）
'use strict';
/** 在場員警與行為，例如「左屯101（保護性管束・門外）」 @param {any[]} pol */
const tacPsychPolNames = (pol) =>
  pol.map((p) => p.cs + '（' + TAC_PSYCH_POL_META[p.behavior].badge + (p.f < 0 ? '・門外' : '') + '）').join('、');

function tacPsychInit(inc, B) {
  const R = rng,
    N = B.L.N;
  const rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const halls = N.filter((n) => n.ty === 'hall' || n.ty === 'stair');
  B.lk.clear();
  B.cd.clear();
  const isTrain7 = inc.train === 7;
  const school = inc.k === 'hypervent' && B.T.school;
  // 學校的過度換氣：校護與導師在場；補習班沒有校護
  const prof = school && !B.T.cram ? { ...tacCitProf(inc.k), collab: 'school', collabP: 1 } : tacCitProf(inc.k);
  const rawTxt =
    String((inc.pm && inc.pm.sc && inc.pm.sc.join ? inc.pm.sc.join('') : inc.pm && inc.pm.sc) || '') +
    ' ' +
    String(inc.sc || '');
  const scn = isTrain7 ? 'psychosis' : tacPsychPickScn(rawTxt, R, inc.k);
  const sm = TAC_PSYCH_SCN[scn] || TAC_PSYCH_SCN.psychosis;
  // 本人來電的自殺危機：人在頂樓（最高樓層）靠窗／欄杆的空間
  const topCall = scn === 'selfcall' && B.F - (B.bf || 0) > 1 && !B.T.home;
  // 住家案件：公寓二樓以上其中一戶（用案件編號決定樓層，不另外抽亂數）
  const pf = topCall ? B.F - 1 : B.T.home ? B.bf + 1 + Math.floor(hsh(inc.id, 451) * (B.F - B.bf - 1)) : B.bf || 0;
  const winRooms = rooms.filter((n) => n.wins && n.wins.length);
  const entSet = new Set((B.ents || []).map((e) => e.c));
  const nonEntRooms = rooms.filter((n) => !entSet.has(n.c));
  const prefRooms = nonEntRooms.length ? nonEntRooms : rooms;
  const patNode =
    (topCall && winRooms.length ? winRooms[Math.floor(R() * winRooms.length)] : null) ||
    prefRooms[Math.min(prefRooms.length - 1, Math.max(0, prefRooms.length > 2 ? 1 : 0))] ||
    N[0];
  const patC = patNode.c;
  if (B.T.school) tacCel(B, pf, patC).k = scn === 'hyperexam' ? 'clsrm' : 'infirm'; // 考試中在教室，其他由校護帶到保健室
  const pt0 = tacPsychCellPt(B, pf, patC);

  // 反鎖房間／浴室偵測（不鎖建築出入口格與室外場）
  let doorLocked = 0,
    unresponsive = 0;
  const lockKeys = [],
    lockAdj = [];
  if (!isTrain7 && !B.out && !entSet.has(patC) && patNode && patNode.nb && patNode.nb.length) {
    const wantLock = (prof.lockRe && prof.lockRe.test(rawTxt)) || (prof.lockP && R() < prof.lockP);
    if (wantLock) {
      doorLocked = 1;
      for (const nb of patNode.nb) {
        const dk = tacDK(B, pf, patC, nb);
        B.lk.add(dk);
        B.cd.add(dk);
        if (B.lkK) B.lkK.set(dk, 'w');
        lockKeys.push(dk);
        if (B.L.N[nb] && B.L.N[nb].ty !== 'stair') lockAdj.push(nb);
      }
      if (!lockAdj.length) lockAdj.push(patNode.nb[0]);
      if (inc.k === 'overdose' && R() < 0.55) unresponsive = 1;
    }
  }

  const { emo, cog, viol, organic, legalMet, selfHarm, harmOthers } = tacPsychInitMood(
    inc,
    prof,
    sm,
    isTrain7,
    unresponsive,
  );

  const pat = {
    f: pf,
    c: patC,
    vgx: pt0[0],
    vgy: pt0[1],
    ang: Math.PI / 2,
    state: unresponsive ? 'unresponsive' : 'agitated',
    speech: '',
    speechT: 0,
    sayCd: 2.5,
    paceT: 2,
    paceOx: 0,
    paceOy: 0,
    seed: 11 + Math.floor(R() * 80),
    look: B.T.uni ? { uni: 1 } : sm.look || {},
  };

  // 現場家屬／施暴方／關係人
  const adjCells = patNode.nb && patNode.nb.length ? patNode.nb : [patC];
  const nearC = lockAdj.length ? lockAdj[0] : adjCells[0] !== undefined ? adjCells[0] : patC;
  const at = { pf, patC, nearC, pt0, doorLocked, isTrain7, prof };
  const fams = tacPsychInitFams(inc, B, at, sm);

  // 自主警力（依案類 polMode：none 無警力 / present 已在場 / optional 可選呼叫 / dispatch 110同步到場）
  const polPlan = tacPsychInitPol(inc, B, at, halls);

  // 協同專業人員（依實務切換：衛生局公衛師 / 自殺防治訪視員 / 校護輔導老師 / 無）
  const healthPlan = tacPsychInitHealth(B, at, halls, rooms);

  // 門外市道已停放之警用車輛與衛生局公務車（校護已在校內不生成公務車；純救護不生成警車）
  const vehsPlan = tacPsychInitVehs(polPlan, healthPlan, isTrain7);

  if (isTrain7 && inc.pol < POL_ST.here) inc.pol = POL_ST.here;
  const polHere = prof.polMode === 'none' || prof.polMode === 'present' || isTrain7 || inc.pol >= POL_ST.here;
  const pol = polHere ? polPlan : [];
  const health = healthPlan && (!tacPsychCollabMeta(healthPlan).waitWithPol || polHere) ? healthPlan : null;
  const vehs = polHere
    ? vehsPlan.map((v, idx) => Object.assign({}, v, { arrT: (inc.polAt !== undefined ? inc.polAt : S.t) + idx * 0.28 }))
    : [];

  B.psych = {
    emo,
    cog,
    viol,
    cog0: cog,
    scn,
    prof,
    incKind: inc.k,
    dvMode: !!prof.dvMode,
    organic,
    legalMet,
    selfHarm,
    harmOthers,
    wpn: isTrain7
      ? 'fists'
      : (() => {
          const w = sm.wpn || ['fists'];
          return w[Math.floor(R() * w.length)];
        })(),
    doorLocked,
    lockKeys,
    lockAdj,
    unresponsive,
    doorUnlockedByTalk: 0,
    doorBreached: 0,
    triedTalkUnresp: 0,
    perpCuffed: 0,
    rtfTarget: '',
    canDeclineNow: 0,
    reported113: 0,
    declined: 0,
    imp: 0,
    impWarn: 0,
    assessed: 0,
    deescN: 0,
    guidedAny: 0,
    sootheMoved: 0,
    escalated: 0,
    cuffed: 0,
    handedOver: 0,
    restrained: 0,
    transported: 0,
    resolution: '',
    accompanied: [],
    phase: 'active', // active | rtf | handover | injured | done
    pat,
    fams,
    pol,
    health,
    vehs,
    polArrived: polHere ? 1 : 0,
    polPlan,
    healthPlan,
    vehsPlan,
    isTrain7: isTrain7 ? 1 : 0,
    lastWarnT: -99,
    outbreakGrace: isTrain7 ? 6 : 3,
  };

  B.of = pf;
  B.oc = patC;
  B.vtot = 1;
  B.resc = 0;

  B.sc.brief = tacPsychBrief(inc, B, sm);
  return true;
}

// 個案的臨床輪廓：自願配合、認知低須強制，或器質性急症
function tacPsychInitMood(inc, prof, sm, isTrain7, unresponsive) {
  const R = rng;
  let emo,
    cog,
    viol,
    organic = null,
    legalMet,
    selfHarm = false,
    harmOthers = false;
  if (isTrain7) {
    emo = 72;
    cog = 64;
    viol = 48;
    organic = null;
    legalMet = false;
    selfHarm = false;
    harmOthers = false;
  } else if (unresponsive) {
    emo = 28;
    cog = 18;
    viol = 0;
    organic = TAC_PSYCH_ORG.find((o) => o.id === 'overdose_med') || TAC_PSYCH_ORG[0];
    legalMet = true;
    selfHarm = true;
    harmOthers = false;
  } else {
    const sp = sm.prof,
      rt = Math.max(0.01, sp.vol + sp.legal + sp.org),
      roll = R() * rt;
    if (roll < sp.vol) {
      emo = Math.round(62 + R() * 16);
      cog = Math.round(56 + R() * 22);
      viol = Math.round(36 + R() * 22);
      legalMet = false;
    } else if (roll < sp.vol + sp.legal) {
      emo = Math.round(68 + R() * 14);
      cog = Math.round(22 + R() * 18);
      viol = Math.round(48 + R() * 22);
      legalMet = true;
      selfHarm = R() < 0.55;
      harmOthers = !selfHarm || R() < 0.45;
    } else {
      emo = Math.round(64 + R() * 16);
      cog = Math.round(26 + R() * 16);
      viol = Math.round(42 + R() * 20);
      const so = sm.orgId;
      organic = (so && TAC_PSYCH_ORG.find((o) => o.id === so)) || TAC_PSYCH_ORG[Math.floor(R() * TAC_PSYCH_ORG.length)];
      legalMet = !prof.dvMode && inc.k !== 'hypervent' && inc.k !== 'polfake';
      harmOthers = legalMet && R() < 0.5;
      selfHarm = legalMet && !harmOthers;
    }
    emo = Math.max(25, Math.min(92, emo + (sm.emo || 0)));
    cog = Math.max(12, Math.min(90, cog + (sm.cog || 0)));
    viol = Math.max(5, Math.min(80, viol + (sm.viol || 0)));
    if (prof.dvMode) {
      // 家暴案件：viol 代表施暴方對現場構成的暴力風險，受害者本身意識多清晰
      cog = Math.max(66, Math.min(90, cog + 10));
      viol = Math.round(54 + R() * 22);
      legalMet = false;
      selfHarm = false;
      harmOthers = false;
    } else if (inc.k === 'hypervent') {
      viol = Math.min(22, viol);
      legalMet = false;
    } else if (inc.k === 'polfake') {
      viol = Math.min(35, viol);
      if (!organic) legalMet = false;
    } else if (inc.k === 'drunk') {
      if (!organic) legalMet = false;
    } else if (sm.selfHarm && legalMet) {
      selfHarm = true;
    }
  }

  return { emo, cog, viol, organic, legalMet, selfHarm, harmOthers };
}

// 現場家屬、施暴方與關係人
function tacPsychInitFams(inc, B, at, sm) {
  const R = rng,
    { pf, patC, nearC, pt0, doorLocked, isTrain7, prof } = at;
  const fams = [];
  const famNames =
    inc.k === 'campus'
      ? ['家長（父）', '家長（母）', '導師', '同學']
      : inc.k === 'drunk'
        ? ['同行友人', '店家老闆', '路過民眾']
        : prof.dvMode
          ? ['施暴方（伴侶）', '報案鄰居', '家屬']
          : ['兄長', '母親', '伴侶', '父親', '妹妹'];
  const addFam = (idx, type, fc, ox, oy, customNm) => {
    const fn = B.L.N[fc],
      sp = fn ? Math.max(1, Math.min(1.8, Math.min(fn.gw, fn.gh) * 0.75)) : 1;
    ox *= sp;
    oy *= sp;
    const fp = tacPsychCellPt(B, pf, fc);
    fams.push({
      id: idx,
      nm: customNm || famNames[idx % famNames.length],
      type,
      f: pf,
      c: fc,
      vgx: fp[0] + ox,
      vgy: fp[1] + oy,
      ang: Math.atan2(pt0[1] - (fp[1] + oy), pt0[0] - (fp[0] + ox)),
      ox,
      oy,
      isolated: 0,
      heldBy: null,
      accompanying: 0,
      boarded: 0,
      driftT: 0,
      driftAt: type === 'perpetrator' ? 18 + R() * 10 : 22 + R() * 16,
      speech: '',
      speechT: 0,
      sayCd: 2 + idx * 2.2,
      seed: 40 + idx * 19,
    });
  };

  if (isTrain7) {
    addFam(0, 'hostile', patC, -0.28, -0.22);
    addFam(1, 'agitate', patC, 0.28, -0.18);
    addFam(2, 'soothe', patC, -0.22, 0.24);
  } else if (prof.dvMode) {
    // 家暴案件：必有一名高危施暴方，若受害者反鎖房內則施暴方在門外拍門叫囂
    addFam(0, 'perpetrator', doorLocked ? nearC : patC, -0.28, -0.22, '施暴方（伴侶）');
    if (R() < 0.6) addFam(1, R() < 0.6 ? 'soothe' : 'agitate', nearC, 0.26, 0.18, R() < 0.5 ? '報案鄰居' : '同住家屬');
  } else if (inc.k === 'polfake' || inc.k === 'polesc') {
    // 警方留置／戒護案件：無家屬在場
  } else if (inc.k === 'campus') {
    const cCnt = 1 + Math.floor(R() * 2);
    for (let i = 0; i < cCnt; i++) {
      const ty = i === 0 ? (R() < 0.55 ? 'agitate' : 'hostile') : 'soothe';
      const fc = doorLocked ? nearC : ty === 'soothe' ? patC : nearC;
      addFam(i, ty, fc, i === 0 ? -0.25 : 0.25, -0.18, ty === 'soothe' ? '班導師' : famNames[i % 2]);
    }
  } else if (inc.k === 'hypervent') {
    const who = !B.T.school ? ['伴侶', '母親', '同行友人'] : B.T.cram ? ['補習班老師', '同學', '同學'] : ['導師', '同學', '同學']; // prettier-ignore
    const hCnt = Math.floor(R() * 2) + 1;
    for (let i = 0; i < hCnt; i++) {
      const ty = i === 0 ? (R() < 0.55 ? 'agitate' : 'soothe') : 'soothe';
      addFam(i, ty, patC, i === 0 ? -0.25 : 0.25, 0.18, who[i % 3]);
    }
  } else {
    const fmax = sm.famMax;
    const famCnt = fmax !== undefined ? Math.floor(R() * (fmax + 1)) : 1 + Math.floor(R() * 3);
    const pool = fmax !== undefined ? ['soothe'] : ['hostile', 'agitate', 'soothe'];
    for (let i = 0; i < famCnt; i++) {
      const ty = i === 0 ? pool[Math.floor(R() * pool.length)] : pool[(i + Math.floor(R() * 2)) % pool.length];
      const fc = doorLocked ? nearC : ty === 'soothe' ? patC : R() < 0.72 ? patC : nearC;
      const a = i * 2.1 + 0.6;
      addFam(i, ty, fc, Math.cos(a) * 0.27, Math.sin(a) * 0.23);
    }
  }

  return fams;
}

// 到場員警的人數、行為與位置
function tacPsychInitPol(inc, B, at, halls) {
  const R = rng,
    { pf, patC, nearC, doorLocked, isTrain7, prof } = at;
  const polPlan = [];
  const polHomeC = halls.length ? halls[0].c : nearC;
  const addPol = (idx, behavior, ff, fc, ox, oy, outSlot) => {
    const pp = tacPsychCellPt(B, ff, fc, outSlot);
    polPlan.push({
      id: idx,
      cs: '巡邏警網 ' + (idx + 1),
      n: 2,
      behavior,
      f: ff,
      c: ff < 0 ? 0 : fc,
      vgx: pp[0] + ox,
      vgy: pp[1] + oy,
      ang: 0,
      ox,
      oy,
      outSlot: outSlot || 0,
      holdFam: null,
      accompanying: 0,
      boarded: 0,
      speech: '',
      speechT: 0,
      sayCd: behavior === 'watch' ? 5 : 2.5,
    });
  };

  if (prof.polMode === 'none') {
    // 純救護案件（如過度換氣）：不配置警力
  } else if (isTrain7) {
    addPol(0, 'watch', -1, 0, 0, 0, -0.36);
    addPol(1, 'escalate', pf, patC, 0.26, 0.22, 0);
  } else if (prof.polMode === 'present') {
    // 警方轉報案件（酒醉／拘束不適／戒護送醫）：警方已於現場
    if (inc.pol < POL_ST.here) inc.pol = POL_ST.here;
    const polCnt = inc.k === 'polesc' || R() < 0.65 ? 2 : 1;
    for (let i = 0; i < polCnt; i++) {
      const pr = R();
      const beh = i === 0 ? (pr < 0.65 ? 'watch' : pr < 0.85 ? 'deesc' : 'escalate') : pr < 0.7 ? 'watch' : 'deesc';
      const fc = i === 0 ? (doorLocked ? nearC : patC) : polHomeC;
      addPol(i, beh, pf, fc, (i - 0.5) * 0.28, 0.22, 0);
    }
  } else {
    // dispatch 或 optional
    const polCnt = prof.dvMode ? 2 : prof.polMode === 'optional' ? 1 : R() < 0.62 ? 2 : 1;
    let outPolN = 0;
    for (let i = 0; i < polCnt; i++) {
      const pr = R();
      const beh =
        prof.polMode === 'optional'
          ? pr < 0.65
            ? 'watch'
            : 'deesc'
          : prof.dvMode
            ? i === 0
              ? 'watch'
              : pr < 0.7
                ? 'watch'
                : 'deesc'
            : pr < 0.62
              ? 'watch'
              : pr < 0.82
                ? 'escalate'
                : 'deesc';
      const putOut = beh === 'watch' && (outPolN === 0 || R() < 0.55);
      if (putOut) {
        const slot = outPolN === 0 ? -0.36 : 0.36;
        outPolN++;
        addPol(i, beh, -1, 0, 0, 0, slot);
      } else {
        const fc = doorLocked ? nearC : beh === 'escalate' ? patC : beh === 'deesc' && R() < 0.35 ? patC : polHomeC;
        addPol(i, beh, pf, fc, (i - 0.5) * 0.26, 0.2, 0);
      }
    }
  }

  return polPlan;
}

// 協同專業人員；不配置時回傳 null
function tacPsychInitHealth(B, at, halls, rooms) {
  const R = rng,
    { pf, patC, nearC, isTrain7, prof } = at;
  const collabRole = isTrain7 ? 'nurse' : prof.collab || 'none';
  if (collabRole !== 'none' && (isTrain7 || R() < (prof.collabP || 0))) {
    const cm = TAC_COLLAB_META[collabRole] || TAC_COLLAB_META.nurse;
    const waitNode = halls.find((x) => x.c !== patC) || rooms.find((x) => x.c !== patC) || null;
    const hf = cm.waitWithPol ? (waitNode ? pf : -1) : waitNode ? pf : pf;
    const hc = hf < 0 ? 0 : waitNode ? waitNode.c : nearC;
    const hSlot = 0.54;
    const hp = tacPsychCellPt(B, hf, hc, hf < 0 ? hSlot : 0);
    return {
      role: collabRole,
      nm: cm.nm,
      f: hf,
      c: hc,
      outSlot: hSlot,
      vgx: hp[0] + (hf < 0 ? 0 : 0.22),
      vgy: hp[1] + (hf < 0 ? 0 : -0.18),
      ox: hf < 0 ? 0 : 0.22,
      oy: hf < 0 ? 0 : -0.18,
      ang: 0,
      coAssess: 0,
      coDone: 0,
      _coAnn: 0,
      speech: '',
      speechT: 0,
      sayCd: 3.6,
    };
  }

  return null;
}

// 門外停放的警用車與衛生局公務車
function tacPsychInitVehs(polPlan, healthPlan, isTrain7) {
  const R = rng;
  const vehsPlan = [];
  if (polPlan.length) {
    if (isTrain7) {
      vehsPlan.push({ kind: 'patrol', id: 1 }, { kind: 'moto', id: 2 });
    } else if (polPlan.length >= 2) {
      const vr = R();
      if (vr < 0.55) vehsPlan.push({ kind: 'patrol', id: 1 }, { kind: 'moto', id: 2 });
      else if (vr < 0.8) vehsPlan.push({ kind: 'patrol', id: 1 }, { kind: 'patrol', id: 2 });
      else vehsPlan.push({ kind: 'moto', id: 1 }, { kind: 'moto', id: 2 });
    } else {
      vehsPlan.push({ kind: R() < 0.55 ? 'patrol' : 'moto', id: 1 });
    }
  }
  if (healthPlan && tacPsychCollabMeta(healthPlan).car) {
    const civCols = ['#e2e8f0', '#cbd5e1', '#94a3b8', '#f8fafc'];
    vehsPlan.push({ kind: 'health', id: 9, col: civCols[Math.floor(R() * civCols.length)] });
  }

  return vehsPlan;
}

// 開場現況說明
function tacPsychBrief(inc, B, sm) {
  const {
      emo,
      cog,
      viol,
      fams,
      pol,
      health,
      healthPlan,
      doorLocked,
      unresponsive,
      prof,
      isTrain7,
      polArrived: polHere,
      pat,
    } = B.psych,
    pf = pat.f,
    patC = pat.c;
  const famSummary = fams.length
    ? fams.map((f) => f.nm + '（' + TAC_PSYCH_FAM_META[f.type].nm + '）').join('、')
    : '無家屬在場';
  const polSummary = tacPsychPolNames(pol);
  const lockBrief = doorLocked
    ? unresponsive
      ? ' ⚠ 房門反鎖且屋內呼喚無回應，請派救助／消防組破門進入救治！'
      : ' 🔒 當事人反鎖在' +
        tacNm(B, pf, patC) +
        '內！可先由救護組隔門「言語降階」勸導自行開門，或由救助／幫浦組「破門」進入。'
    : '';
  const healthBrief = health ? '；' + health.nm + '已在場待命會同評估' : '';
  if (isTrain7) {
    return (
      '【CIT 警消衛聯合演訓】室內有一名急性情緒失控患者（' +
      tacNm(B, pf, patC) +
      '），家屬包含' +
      famSummary +
      '，警方' +
      polSummary +
      '與衛生局公衛護理師已會同到場！請善用「引導移動」隔離敵意／激化家屬與昇階員警（安撫家屬留身旁可隨同移動並陪同就醫），執行「言語降階」穩定情緒，啟動「身體評估」由衛生局公衛師入室會同判定是否送醫！'
    );
  } else if (prof.dvMode) {
    return (
      '【家暴／親密關係衝突・' +
      tacNm(B, pf, patC) +
      '】現場為高風險施暴方與受害當事人對峙（施暴風險 ' +
      viol +
      '）。' +
      (polHere
        ? '警方' +
          polSummary +
          '已到場，請優先以「👮 牽制」或「引導移動」請警方隔離施暴方，再進房保護並評估受害方傷勢與 113 家暴通報！'
        : '⚠ 110 警方尚未到場！缺乏警力隔離施暴方極易遭遷怒攻擊，請先轉報 110 並謹慎拉開安全距離！') +
      lockBrief
    );
  } else if (inc.k === 'campus') {
    return (
      '【校園情緒危機・' +
      tacNm(B, pf, patC) +
      '】' +
      sm.nm +
      '（情緒 ' +
      emo +
      '、認知 ' +
      cog +
      '）。現場' +
      famSummary +
      healthBrief +
      '（本案無衛生局公衛介入，視需要可呼叫 110）。請與校護／輔導老師協同降階並評估送醫或交由輔導室與家長接手！' +
      lockBrief
    );
  } else if (prof.polMode === 'none') {
    return (
      '【' +
      sm.nm +
      '・' +
      tacNm(B, pf, patC) +
      '】情緒溫度 ' +
      emo +
      '、認知功能 ' +
      cog +
      '（純救護處置，無須警衛介入）。請以救護組隔離激化旁人、執行「言語降階」引導放慢呼吸並做「身體評估」排除氣喘／心因性胸痛後決定送醫或簽具拒送！'
    );
  } else {
    const waitHealth = healthPlan && tacPsychCollabMeta(healthPlan).waitWithPol;
    return (
      sm.nm +
      '（' +
      tacNm(B, pf, patC) +
      '）：情緒溫度 ' +
      emo +
      '、認知功能 ' +
      cog +
      '、暴力傾向 ' +
      viol +
      '。現場：' +
      famSummary +
      (polHere
        ? (polSummary ? '；警方：' + polSummary : '') + healthBrief
        : '；' +
          (prof.polMode === 'optional'
            ? '現場目前未通知警方（必要時可呼叫 110）'
            : '⚠ 警方' + (waitHealth ? '與衛生局' : '') + '尚未到場，缺乏警力保護遇攻擊受傷風險大增')) +
      '。' +
      lockBrief
    );
  }
}
