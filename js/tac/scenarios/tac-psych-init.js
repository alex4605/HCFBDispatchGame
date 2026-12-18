// 精神急症／CIT：開場建置（個案、家屬、警方與衛生局人員、場景）與警方抵達（由 tac-psych.js 拆出）
'use strict';
function tacPsychInit(inc, B, T) {
  const R = rng,
    N = B.L.N;
  const rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const halls = N.filter((n) => n.ty === 'hall' || n.ty === 'stair');
  B.lk.clear();
  B.cd.clear();
  const isTrain7 = inc.train === 7;
  const prof = tacCitProf(inc.k);
  const rawTxt =
    String((inc.pm && inc.pm.sc && inc.pm.sc.join ? inc.pm.sc.join('') : inc.pm && inc.pm.sc) || '') +
    ' ' +
    String(inc.sc || '');
  const scn = isTrain7 ? 'psychosis' : tacPsychPickScn(rawTxt, R, inc.k);
  const sm = TAC_PSYCH_SCN[scn] || TAC_PSYCH_SCN.psychosis;
  // 本人來電的自殺危機：人在頂樓（最高樓層）靠窗／欄杆的空間
  const topCall = scn === 'selfcall' && B.F - (B.bf || 0) > 1;
  const pf = topCall ? B.F - 1 : B.bf || 0;
  const winRooms = rooms.filter((n) => n.wins && n.wins.length);
  const entSet = new Set((B.ents || []).map((e) => e.c));
  const nonEntRooms = rooms.filter((n) => !entSet.has(n.c));
  const prefRooms = nonEntRooms.length ? nonEntRooms : rooms;
  const patNode =
    (topCall && winRooms.length ? winRooms[Math.floor(R() * winRooms.length)] : null) ||
    prefRooms[Math.min(prefRooms.length - 1, Math.max(0, prefRooms.length > 2 ? 1 : 0))] ||
    N[0];
  const patC = patNode.c;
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

  // 決定個案臨床輪廓（自願配合型 / 認知低強制型 / 器質性急症型）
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
    look: sm.look || {},
  };

  // 現場家屬／施暴方／關係人
  const fams = [];
  const adjCells = patNode.nb && patNode.nb.length ? patNode.nb : [patC];
  const nearC = lockAdj.length ? lockAdj[0] : adjCells[0] !== undefined ? adjCells[0] : patC;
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
    const hCnt = Math.floor(R() * 2) + 1;
    for (let i = 0; i < hCnt; i++) {
      const ty = i === 0 ? (R() < 0.55 ? 'agitate' : 'soothe') : 'soothe';
      addFam(i, ty, patC, i === 0 ? -0.25 : 0.25, 0.18, ['伴侶', '母親', '同行友人'][i % 3]);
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

  // 自主警力（依案類 polMode：none 無警力 / present 已在場 / optional 可選呼叫 / dispatch 110同步到場）
  const polPlan = [];
  const polHomeC = halls.length ? halls[0].c : nearC;
  const addPol = (idx, behavior, ff, fc, ox, oy, outSlot) => {
    const pp = tacPsychCellPt(B, ff, fc, outSlot);
    polPlan.push({
      id: idx,
      cs: '巡邏警網 ' + (idx + 1),
      n: 2,
      behavior,
      origBehavior: behavior,
      f: ff,
      c: ff < 0 ? 0 : fc,
      vgx: pp[0] + ox,
      vgy: pp[1] + oy,
      ang: 0,
      ox,
      oy,
      outSlot: outSlot || 0,
      guided: 0,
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
    if (inc.pol < 2) inc.pol = 2;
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

  // 協同專業人員（依實務切換：衛生局公衛師 / 自殺防治訪視員 / 校護輔導老師 / 無）
  let healthPlan = null;
  const collabRole = isTrain7 ? 'nurse' : prof.collab || 'none';
  if (collabRole !== 'none' && (isTrain7 || R() < (prof.collabP || 0))) {
    const cm = TAC_COLLAB_META[collabRole] || TAC_COLLAB_META.nurse;
    const waitNode = halls.find((x) => x.c !== patC) || rooms.find((x) => x.c !== patC) || null;
    const hf = cm.waitWithPol ? (waitNode ? pf : -1) : waitNode ? pf : pf;
    const hc = hf < 0 ? 0 : waitNode ? waitNode.c : nearC;
    const hSlot = 0.54;
    const hp = tacPsychCellPt(B, hf, hc, hf < 0 ? hSlot : 0);
    healthPlan = {
      role: collabRole,
      nm: cm.nm,
      f: hf,
      c: hc,
      homeF: hf,
      homeC: hc,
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

  // 門外市道已停放之警用車輛與衛生局公務車（校護已在校內不生成公務車；純救護不生成警車）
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

  if (isTrain7 && inc.pol < 2) inc.pol = 2;
  const polHere = prof.polMode === 'none' || prof.polMode === 'present' || isTrain7 || inc.pol >= 2;
  const pol = polHere ? polPlan : [];
  const health = healthPlan && (!tacPsychCollabMeta(healthPlan).waitWithPol || polHere) ? healthPlan : null;
  const vehs = polHere
    ? vehsPlan.map((v, idx) => Object.assign({}, v, { arrT: (inc.polAt !== undefined ? inc.polAt : S.t) + idx * 0.28 }))
    : [];

  B.psych = {
    emo,
    cog,
    viol,
    emo0: emo,
    cog0: cog,
    viol0: viol,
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

  const famSummary = fams.length
    ? fams.map((f) => f.nm + '（' + TAC_PSYCH_FAM_META[f.type].nm + '）').join('、')
    : '無家屬在場';
  const polSummary = pol
    .map((p) => p.cs + '（' + TAC_PSYCH_POL_META[p.behavior].badge + (p.f < 0 ? '・門外' : '') + '）')
    .join('、');
  const lockBrief = doorLocked
    ? unresponsive
      ? ' ⚠ 房門反鎖且屋內呼喚無回應，請派救助／消防組破門進入救治！'
      : ' 🔒 當事人反鎖在' +
        tacNm(B, pf, patC) +
        '內！可先由救護組隔門「言語降階」勸導自行開門，或由救助／幫浦組「破門」進入。'
    : '';
  const healthBrief = health ? '；' + health.nm + '已在場待命會同評估' : '';
  if (isTrain7) {
    B.sc.brief =
      '【CIT 警消衛聯合演訓】室內有一名急性情緒失控患者（' +
      tacNm(B, pf, patC) +
      '），家屬包含' +
      famSummary +
      '，警方' +
      polSummary +
      '與衛生局公衛護理師已會同到場！請善用「引導移動」隔離敵意／激化家屬與昇階員警（安撫家屬留身旁可隨同移動並陪同就醫），執行「言語降階」穩定情緒，啟動「身體評估」由衛生局公衛師入室會同判定是否送醫！';
  } else if (prof.dvMode) {
    B.sc.brief =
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
      lockBrief;
  } else if (inc.k === 'campus') {
    B.sc.brief =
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
      lockBrief;
  } else if (prof.polMode === 'none') {
    B.sc.brief =
      '【' +
      sm.nm +
      '・' +
      tacNm(B, pf, patC) +
      '】情緒溫度 ' +
      emo +
      '、認知功能 ' +
      cog +
      '（純救護處置，無須警衛介入）。請以救護組隔離激化旁人、執行「言語降階」引導放慢呼吸並做「身體評估」排除氣喘／心因性胸痛後決定送醫或簽具拒送！';
  } else {
    const waitHealth = healthPlan && tacPsychCollabMeta(healthPlan).waitWithPol;
    B.sc.brief =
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
      lockBrief;
  }
  return true;
}

// 警方（及須隨警同步抵達的衛生局人員）抵達現場
function tacPsychArrivePolHealth(inc, B) {
  const P = B.psych;
  if (!P || P.polArrived) return;
  P.polArrived = 1;
  P.pol = P.polPlan || [];
  const hadHealth = !!P.health;
  if (!P.health && P.healthPlan) P.health = P.healthPlan;
  const newH = !hadHealth && P.health ? tacPsychCollabMeta(P.health) : null;
  P.vehs = (P.vehsPlan || []).map((v, idx) => Object.assign({}, v, { arrT: S.t + idx * 0.35 }));
  const ent0 = (B.ents && B.ents.find((e) => e.side === B.arr)) || (B.ents && B.ents[0]);
  const entF = B.bf || 0,
    entC = ent0 && ent0.c !== undefined ? ent0.c : P.pat.c;
  if (P.phase === 'rtf' && B.rtf && !B.rtf.cleared) {
    if (newH && P.health) {
      P.health.coAssess = 0;
      P.health.f = -1;
      P.health.c = 0;
      P.health.speech = '衝突昇階中，' + newH.short + '先於門外安全區待命！';
      P.health.speechT = 4;
    }
    const tgt = P.rtfTarget === 'perp' && tacPsychPerp(P) ? tacPsychPerp(P) : P.pat;
    let seq = B.rtf.polSeq || 0;
    for (const op of P.pol) {
      seq++;
      const sf = entF,
        sc2 = entC,
        pp = tacPsychCellPt(B, sf, sc2);
      B.rtf.pol.push({
        id: seq,
        cs: op.cs,
        tier: 'patrol',
        n: op.n || 2,
        arrT: S.t + (seq - 1) * 0.3,
        f: sf,
        c: sc2,
        vf: sf,
        vgx: pp[0],
        vgy: pp[1],
        ang: 0,
        state: 'advance',
        mt: 0.35,
        fireT: 0.6,
        tgtF: tgt.f,
        tgtC: tgt.c,
        tgtK: null,
        rtfQ: null,
        carry: 0,
        cvh: 0.75,
        aidT: 0,
        brT: 0,
        srT: 0,
        swT: 0,
        blindT: 0,
        supT: 0,
      });
    }
    B.rtf.polSeq = seq;
    B.rtf.wave = B.rtf.pol.length;
    B.rtf.waitPol = 0;
    B.rtf.nextPolT = 10;
    if (B.rtf.pol.length < 2 && typeof tacRtfSpawnPol === 'function') tacRtfSpawnPol(inc, B, 'patrol', true);
    radio(
      inc,
      '警方指揮',
      '警方巡邏警網' +
        (newH ? '與' + newH.nm : '') +
        '已趕抵現場！員警立即衝入壓制' +
        (P.rtfTarget === 'perp' ? '施暴方' : '失控當事人') +
        '上銬！',
    );
    tacEvt(inc, B, 'milestone', '警力趕抵接手 RTF 壓制' + (newH ? '（' + newH.short + '同步到場）' : ''));
  } else {
    const polSummary = P.pol
      .map((p) => p.cs + '（' + TAC_PSYCH_POL_META[p.behavior].badge + (p.f < 0 ? '・門外' : '') + '）')
      .join('、');
    radio(
      inc,
      '警方指揮',
      '警方' +
        polSummary +
        (newH ? '與' + newH.nm : '') +
        '已抵達現場！' +
        (P.dvMode
          ? '（請立即點右欄「👮 牽制」或引導員警隔離施暴方）'
          : newH
            ? '（啟動身體評估時' + newH.short + '將入室會同評估）'
            : ''),
    );
    tacEvt(inc, B, 'milestone', '警方' + (newH ? '與' + newH.nm : '') + '抵達現場');
  }
}
