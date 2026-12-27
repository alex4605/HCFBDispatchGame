// 互動回歸測試 11：緊急救護科 Phase 2
'use strict';

const { check, createAppSandbox } = require('./harness');

// ============================================================
// 測試 11：緊急救護科 Phase 2（EMOC 急救室看板、預立醫囑科技樹、整合人員裝備條目、五等救護品質評價）
// ============================================================
const emsPhase2Check = (() => {
  const s2 = createAppSandbox({ seed: 37 });
  return s2.run(`(() => {
    // 1) EMOC 急診監控：15 家醫院（含精神專科）、重度與有急診重度級能力的 2 急救室、其他 1 急救室、即時後送連動且零 rng 消耗
    const rngBefore = RNG_ST;
    const snap0 = emocSnapshot();
    const heavyOk = snap0.hospitals
      .filter((h) => h.tier === 'heavy')
      .every((h) => h.resusCap === 2);
    const nonHeavyOk = snap0.hospitals
      .filter((h) => h.tier !== 'heavy')
      .every((h) => h.resusCap === (hospAdv(EMOC_HOSP_META[h.idx], 'ed') ? 2 : 1));
    const amb = S.units.find((u) => u.code === '91');
    const targetH = HOSP[0];
    const critInc = {
      id: 77001, k: 'majortrauma', nm: 'OHCA 倒地', addr: '中正一路10號',
      ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 80, max: 140, work: 0, dur: 40, rev: 1, t0: S.t,
      pm: { ohca: true, als: true, cc: 0 }, need: [{ c: ['91'], n: 1, als: true }], log: [],
    };
    S.inc = [critInc];
    amb.st = 'tx';
    amb.inc = critInc.id;
    amb.path = [[targetH.x, targetH.y]];
    const snap1 = emocSnapshot();
    const h0 = snap1.hospitals[0];
    const emocOk =
      snap0.hospitals.length === HOSP.length && HOSP.length === 15 &&
      (() => {
        // 勝旋醫院（精神專科）只收非危急精神個案；危急或一般個案改送綜合醫院
        const P = HOSP.find((h) => HPSY.has(h.n));
        const D = baseF(P, 0).D;
        let q = [P.p[0], P.p[1]];
        for (let r = 1; r < 6 && D[K(q[0], q[1])] === INF; r++)
          for (const o of [[r, 0], [0, r], [-r, 0], [0, -r], [r, r]])
            if (D[K(P.p[0] + o[0], P.p[1] + o[1])] < INF) q = [P.p[0] + o[0], P.p[1] + o[1]];
        const at = (inc) => (hospFor(q[0], q[1], inc).h || { n: '' }).n;
        return at({ k: 'psych', pm: {} }) === P.n && at({ k: 'psych', pm: { als: true } }) !== P.n && at(null) !== P.n;
      })() &&
      heavyOk &&
      nonHeavyOk &&
      snap0.heavyResusCap === 8 &&
      h0.inbound >= 1 &&
      h0.inboundCrit >= 1 &&
      h0.resusUsed >= 1 &&
      RNG_ST === rngBefore;

    // 2) 預立醫囑科技樹：預設核定基礎高級救命術、共 59 節點、嚴格由左至右無重疊、硬體門檻驗證
    emsProtoEnsure();
    const defaultOk =
      emsProtoHas('acls_recert') &&
      emsProtoHas('epi_ohca') &&
      emsProtoHas('amio_arr') &&
      !emsProtoHas('manual_defib') &&
      emsProtoEffects().roscBonus === 0 &&
      emsProtoEffects().spdMult === 1;
    const reqNodes = [
      'acls_recert', 'manual_defib', 'basic_diag', 'basic_pharm', 'atropine_iv', 'adenosine_iv', 'sync_cardio', 'tcp', 'dsed',
      'stemi_read', 'pocus_cert', 'epi_im', 'combivent', 'txa', 'naloxone', 'metoclopramide', 'ondansetron', 'antiplatelet', 'ntg_sl',
      'efast', 'shock_lung_us', 'dexamethasone', 'cpap_bipap', 'hfnc', 'adv_pharm', 'ctrl_drug', 'tramadol', 'fentanyl', 'electrolyte',
      'cric', 'decomp', 'glucagon', 'antihtn', 'pressor', 'abx', 'msu', 'prehosp_md', 'ltowb', 'rocuronium', 'ecpr', 'vent_train', 'pfc_care',
    ];
    const hasPrereq = (id, reqs) => {
      const n = emsProtoNode(id);
      return !!n && reqs.every((r) => n.prereqs.includes(r));
    };
    const lineageOk =
      EMS_PROTO_TREE.length === 59 &&
      hasPrereq('atropine_iv', ['acls_recert']) &&
      hasPrereq('stemi_read', ['basic_diag']) &&
      hasPrereq('efast', ['pocus_cert']) &&
      hasPrereq('shock_lung_us', ['efast']) &&
      hasPrereq('dexamethasone', ['epi_im']) &&
      hasPrereq('cpap_bipap', ['combivent']) &&
      hasPrereq('hfnc', ['cpap_bipap']) &&
      hasPrereq('electrolyte', ['adv_pharm']) &&
      hasPrereq('glucagon', ['basic_pharm']) &&
      hasPrereq('cric', ['intub']) &&
      hasPrereq('vent_train', ['intub']) &&
      hasPrereq('ecpr', ['ecpr_alert']) &&
      hasPrereq('ecpr', ['doctor_car', 'pressor']) &&
      emsProtoNode('fentanyl').col > emsProtoNode('tramadol').col &&
      emsDohGate('fentanyl') < emsDohGate('tramadol') &&
      EMS_PROTO_TIERS.length === 8 &&
      EMS_PROTO_TIERS[5] === '到院前醫師與外科介入' &&
      EMS_PROTO_TIERS[7] === '前瞻與次世代救護' &&
      // 第 6 層一律以到院前醫師制度為前置、第 8 層一律以人體試驗委員會核准為前置
      EMS_PROTO_TREE.filter((n) => n.col === 5).every((n) => n.prereqs.includes('prehosp_md')) &&
      EMS_PROTO_TREE.filter((n) => n.col === 7).every((n) => n.prereqs.includes('irb')) &&
      emsProtoNode('cpap_bipap').col >= 2 &&
      Math.abs(emsProtoNode('magnesium_sulfate').row - emsProtoNode('electrolyte').row) <= 1.2;

    // 幾何拓樸不重疊與由左至右連線不回折檢查
    let topoOk = true;
    for (const n of EMS_PROTO_TREE) {
      for (const pid of n.prereqs) {
        const pn = emsProtoNode(pid);
        if (!pn || pn.col >= n.col) topoOk = false;
      }
      for (const m of EMS_PROTO_TREE) {
        if (m.id !== n.id && m.col === n.col && Math.abs(m.row - n.row) < 0.95) topoOk = false;
      }
    }

    const allNodesPresent =
      reqNodes.every((id) => !!emsProtoNode(id)) &&
      lineageOk &&
      topoOk &&
      EMS_PROTO_TREE.every((n) => n.indication.length >= 15 && typeof n.contra === 'string' && n.contra.length >= 15);

    S.money = 20000;
    const blockLtowb = emsProtoUnlock('ltowb');
    const blockEcpr = emsProtoUnlock('ecpr');
    const blockRi = emsProtoUnlock('electrolyte');
    const prereqBlockedOk = Boolean(
      blockLtowb && blockEcpr && blockRi && !emsProtoHas('ltowb') && !emsProtoHas('ecpr') && !emsProtoHas('electrolyte'),
    );

    // 衛生局保守度：高於門檻時不核准；國賠會讓醫囑退回線上醫療指導；平安無事逐日下降
    const D0 = emsDohEnsure();
    const doh0 = JSON.stringify(D0);
    D0.c = 90;
    const dohBlock = emsProtoUnlock('manual_defib');
    const dohBlockOk = /衛生局保守度/.test(dohBlock) && !emsProtoHas('manual_defib') && emsProtoStatus('manual_defib').doh > 0;
    const gateOrder = emsDohGate('ecpr') < emsDohGate('prehosp_md') && emsDohGate('prehosp_md') < emsDohGate('aspirin_po');
    D0.c = 30;
    D0.bad = 0;
    const dayS = S.day;
    S.day = 10;
    emsDohDaily();
    const decayOk = D0.c < 30;
    emsDohOnError({ id: 'x', name: 'x', sev: 4 });
    const bumpOk = D0.c > 38;
    D0.bad = 10;
    const c1 = D0.c;
    emsDohDaily();
    const holdOk = D0.c === c1;
    S.day = dayS;
    Object.assign(D0, JSON.parse(doh0));
    D0.c = 5;
    // 逐案審查：核定一項後要等審查期才能送下一件
    D0.next = 0;
    const avail = () => EMS_PROTO_TREE.filter((n) => n.col >= 1 && emsProtoStatus(n.id).state === 'available');
    const q1 = avail()[0];
    const q1Err = q1 ? emsProtoUnlock(q1.id) : 'none';
    const q2 = EMS_PROTO_TREE.find((n) => n.col >= 1 && !emsProtoHas(n.id) && emsProtoStatus(n.id).rev > 0);
    const q2Err = q2 ? emsProtoUnlock(q2.id) : '';
    const daySq = S.day;
    S.day += emsDohRevLeft();
    const revDone = emsDohRevLeft() === 0;
    S.day = daySq;
    const revOk = q1Err === '' && !!q2 && /審查/.test(q2Err) && !emsProtoHas(q2.id) && revDone;
    if (q1) delete emsProtoEnsure().unlocked[q1.id];
    D0.next = 0;
    const revAdd0 = emsDohRevAdd;
    emsDohRevAdd = () => {};
    const dohOk = dohBlockOk && gateOrder && decayOk && bumpOk && holdOk && revOk;
    // 依前置順序逐一核定（含前置的前置）
    const unlockDeep = (id, seen = new Set()) => {
      if (seen.has(id) || emsProtoHas(id)) return [];
      seen.add(id);
      const out = [];
      for (const p of emsProtoNode(id).prereqs) out.push(...unlockDeep(p, seen));
      out.push(emsProtoUnlock(id));
      return out;
    };
    const unlocks = [
      'manual_defib', 'stemi_read', 'antiplatelet', 'ntg_sl', 'ltowb', 'tcp', 'midazolam',
      'ecpr', 'electrolyte', 'vent_train', 'pfc_care',
    ].flatMap((id) => unlockDeep(id));

    // 2.5) 救護車新裝備（保冷箱、血型試劑卡、輸液加溫器、管制藥品櫃）與硬體門檻聯動驗證
    const newItemsExist =
      ['cooler', 'bloodtype', 'fluidwarmer', 'ctrlbox'].every(
        (k) => !!VEH_ITEMS[k] && VEH_CLASSES['91'].itemKeys.includes(k) && VEH_CLASSES['95'].itemKeys.includes(k) && VEH_CLASSES['99'].itemKeys.includes(k),
      );
    // 測試未裝配硬體之出廠 91：手動電擊、ECPR 不應給予 ROSC 加成，Midazolam 與 LTOWB 應列入缺件
    const raw91 = { code: '91', tp: true, cfg: vehFactoryCfg('91'), vstats: vehEval('91', vehFactoryCfg('91')).stats };
    // 可電擊心律 OHCA（VF）：手動電擊／ECPR 的適應症
    const vfInc = {
      id: 77004, k: 'cardiac', nm: '到院前心跳停止', addr: '中華一路7號',
      ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      // 目擊倒下、旁人立即壓胸、55 歲：ECPR 候選
      pm: { cc: 19, ohca: 1, ohcaShockable: 1, als: 1, ohcaWit: 1, ohcaAge: 55, ohcaNf: 3, ohcaLf: 4, ohcaEtio: 1, ohcaRhy0: 'vf' }, log: [],
    };
    const roscNoEquip = emsAppliedOrders(vfInc, [raw91]).rosc;
    const ordNoEquip = emsAppliedOrders(vfInc, [raw91]);
    const neuroInc = {
      id: 77002, k: 'seizure', nm: '癲癇抽搐', addr: '中華一路5號',
      ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      pm: { cc: 16, als: 1 }, log: [],
    };
    const traumaInc = {
      id: 77003, k: 'majortrauma', nm: '重大創傷大出血', addr: '中山二路9號',
      ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      pm: { cc: 73, als: 1 }, log: [],
    };
    const neuroNoBox = emsAppliedOrders(neuroInc, [raw91]);
    const traumaNoBlood = emsAppliedOrders(traumaInc, [raw91]);

    // 升級 91 裝上複合生理監視器、保冷箱、輸液加溫器、血型試劑卡、管制藥品櫃，檢查空間／載重／電力合法且能力立即啟動
    const upgCfg = vehFactoryCfg('91');
    upgCfg.body.chassis = 2;
    const monIt = upgCfg.items.find((x) => x.slot === 'monitor');
    if (monIt) monIt.tier = 'portable';
    upgCfg.items.push(
      { slot: 'cooler', tier: 'med_cooler', x: 0, y: 1, rot: 0 },
      { slot: 'bloodtype', tier: 'eldon', x: 1, y: 1, rot: 0 },
      { slot: 'fluidwarmer', tier: 'warmer39', x: 4, y: 0, rot: 0 },
      { slot: 'ctrlbox', tier: 'elock', x: 4, y: 1, rot: 0 },
    );
    const upgEv = vehEval('91', upgCfg);
    const upg91 = { code: '91', tp: true, cfg: upgCfg, vstats: upgEv.stats };
    const roscWithEquip = emsAppliedOrders(vfInc, [upg91]).rosc;
    const ordWithEquip = emsAppliedOrders(vfInc, [upg91]);
    // 適應症與 EMT-P 門檻：發燒不得套創傷醫囑、PEA 不得手動電擊、無 EMT-P（含鳳凰義消補位）不得執行 ALS 醫囑
    const feverOrd = emsAppliedOrders({ k: 'ems', pm: { cc: 3 } }, [upg91]);
    const peaOrd = emsAppliedOrders({ k: 'cardiac', pm: { cc: 20, ohca: 1, ohcaShockable: 0, als: 1 } }, [upg91]);
    const amiNoTp = emsAppliedOrders({ k: 'cardiac', pm: { cc: 12, als: 1 } }, [{ code: '91', tp: false, cfg: upgCfg, vstats: upgEv.stats }]);
    const amiVol = emsAppliedOrders({ k: 'cardiac', pm: { cc: 12, als: 1 } }, [{ code: '91', tp: true, volEms: 1, cfg: upgCfg, vstats: upgEv.stats }]);
    const indicationOk =
      !feverOrd.ids.some((id) => ['txa', 'ltowb', 'ketamine', 'efast'].includes(id)) &&
      !peaOrd.ids.includes('manual_defib') &&
      peaOrd.ids.includes('epi_ohca') &&
      amiNoTp.ids.length === 0 &&
      amiNoTp.noMedic.includes('Aspirin 300 mg PO') &&
      amiNoTp.noMedic.includes('Nitroglycerin SL') &&
      amiVol.ids.length === 0 &&
      ordWithEquip.mult <= 1.4 &&
      roscWithEquip <= 0.2;
    // 全血第一階段只由醫師執行；升級後 EMT-P 才能自行輸血
    const ltU = emsProtoEnsure().unlocked;
    const ltLv1 = emsAppliedOrders(traumaInc, [upg91]).noDoc.includes('LTOWB 低效價全血') && ltU.ltowb === 1;
    ltU.ltowb = 2;
    const neuroWithBox = emsAppliedOrders(neuroInc, [upg91]);
    const traumaWithBlood = emsAppliedOrders(traumaInc, [upg91]);

    const equipGateOk =
      ltLv1 &&
      newItemsExist &&
      upgEv.valid &&
      upgEv.stats.hasPortableMonitor === 1 &&
      upgEv.stats.coolerOn === 1 &&
      upgEv.stats.bloodTypeOn === 1 &&
      upgEv.stats.fluidWarmerOn === 1 &&
      upgEv.stats.ctrlBoxOn === 1 &&
      roscNoEquip < roscWithEquip &&
      ordNoEquip.missingEquip.some((m) => m.id === 'manual_defib') &&
      ordWithEquip.orders.includes('手動電擊') &&
      neuroNoBox.missingEquip.some((m) => m.id === 'midazolam') &&
      neuroWithBox.orders.includes('Midazolam') &&
      traumaNoBlood.missingEquip.some((m) => m.id === 'ltowb') &&
      traumaWithBlood.orders.includes('LTOWB 低效價全血') &&
      traumaWithBlood.orders.includes('快速血型定型協同') &&
      indicationOk;

    // EMT-P 能力值：醫囑負擔拉低目標、教育訓練拉高；能力不足時高風險醫囑易出錯，重度失誤列國賠並扣款
    const P0 = emsSkillEnsure();
    const sk0 = P0.skill, tr0 = P0.train, money0 = S.money, err0 = JSON.stringify(P0.err);
    P0.train = 0;
    const tgLow = emsSkillTarget();
    P0.train = 4;
    const tgHigh = emsSkillTarget();
    P0.skill = 20;
    const daySkill0 = P0.skill;
    const mBefore = S.money;
    emsSkillDaily();
    const dailyOk = P0.skill > daySkill0 && S.money === mBefore - EMS_TRAIN_LV[4].cost - emsOpDaily() && emsOpDaily() > 0 && emsProtoPrice('ecpr').op === EMS_OP_COST.ecpr;
    const pLow = emsOrderErrP('rocuronium', 20, false);
    const pHigh = emsOrderErrP('rocuronium', 95, false);
    const pMd = emsOrderErrP('rocuronium', 20, true);
    const liabInc = { id: 77010, k: 'cardiac', nm: '重大創傷', addr: '測試路1號', rev: 1, max: 100, left: 50, pm: { cc: 73, als: 1 }, need: [], log: [] };
    P0.skill = 5;
    let liabRec = null;
    for (let i = 0; i < 40 && !(liabRec && liabRec.err && liabRec.err.sev >= 4); i++) {
      liabInc.emsRating = null;
      liabInc.id = 77010 + i;
      const ap = emsAppliedOrders(liabInc, [upg91]);
      const roll = ap.ids.length ? emsRollOrderErrors(ap.ids) : null;
      if (roll && roll.sev >= 4) {
        const scoreBefore = 64;
        liabRec = { err: roll, scoreBefore };
        emsApplyOrderError(liabInc, roll);
      }
    }
    const skillOk =
      tgHigh > tgLow &&
      dailyOk &&
      pLow > pHigh &&
      pMd < pLow &&
      !!(liabRec && liabRec.err.sev >= 4) &&
      P0.err.sev >= 1 &&
      P0.err.paid > 0 &&
      emsAppliedOrders(liabInc, [upg91]).mult < 1.4 &&
      hqEmsSkillHTML().includes('data-emstrain="4"') &&
      emsSkillReqHTML('rocuronium').includes('門檻 85');
    P0.skill = sk0;
    P0.train = tr0;
    P0.err = JSON.parse(err0);
    S.money = money0;

    const unlockErr = unlocks.filter((e) => e !== '').slice(0, 3);
    const chainOk =
      unlocks.every((e) => e === '') &&
      emsProtoHas('ltowb') &&
      emsProtoHas('ecpr') &&
      emsProtoHas('ri_d50w') &&
      S.money < 20000 &&
      emsProtoEffects().roscBonus >= 0.2 &&
      ordWithEquip.orders.length > ordNoEquip.orders.length &&
      skillOk;

    // Doctor Car：分流護理師在極端個案向重度級醫院請求，玩家無法主動派遣；醫師到場後 ECPR 等外科介入才能執行、線上醫療指導改為直接授權
    const ecprNoDoc = emsAppliedOrders(vfInc, [upg91]);
    const vfDoc = Object.assign({}, vfInc, { dc: 2 });
    const ecprDoc = emsAppliedOrders(vfDoc, [upg91]);
    const P3 = emsProtoEnsure();
    P3.unlocked.manual_defib = 1;
    const olmcNoDoc = emsAppliedOrders(vfInc, [upg91]).olmc.length;
    const olmcDoc = emsAppliedOrders(vfDoc, [upg91]).olmc.length;
    const usar99 = { code: '99', tp: true, st: 'work', cfg: upgCfg, vstats: upgEv.stats };
    const by99 = emsAppliedOrders(vfInc, [upg91, usar99]).doc;
    // 請求流程：需分流護理師在席；同一家醫院同時只有一台
    const cc0 = { nurse: S.cc.nurse, on: S.cc.nurseOn };
    S.cc.nurse = 1;
    S.cc.nurseOn = 1;
    const dcInc = Object.assign({}, vfInc, { id: 77100, k: 'ems', pio: 0, train: 0, dc: 0, msu: 0, x: 40, y: 40, ax: 40, ay: 40 });
    S.inc.push(/** @type {any} */ (dcInc));
    const u0 = S.units.find((u) => u.code === '91');
    const inc0 = u0.inc;
    u0.inc = dcInc.id;
    P3.unlocked.doctor_car = 2;
    const dcSave = S.emsDc;
    S.emsDc = { busy: {}, msu: 0, n: 0 };
    emsDcTick(dcInc, 0.1);
    const reqOk = dcInc.dc === 1 && dcInc.dcT > 0 && Object.values(S.emsDc.busy).includes(dcInc.id);
    emsDcTick(dcInc, 999);
    const arrOk = dcInc.dc === 2;
    // 中風：請求 MSU（全市一台）
    P3.unlocked.msu = 2;
    const stCc = MED.findIndex((m) => (EMS_MED_TAGS[m.imp] || []).includes('stroke'));
    const stInc = Object.assign({}, dcInc, { id: 77101, k: 'ems', pm: { cc: stCc, als: 1 }, dc: 0, msu: 0 });
    S.inc.push(/** @type {any} */ (stInc));
    u0.inc = stInc.id;
    emsDcTick(stInc, 0.1);
    const msuReq = stCc >= 0 && emsMsuNeed(stInc) && stInc.msu === 1;
    S.inc = S.inc.filter((x) => x !== dcInc && x !== stInc);
    emsDcPrune();
    const freed = !Object.values(S.emsDc.busy).includes(dcInc.id) && !S.emsDc.msu;
    u0.inc = inc0;
    S.emsDc = dcSave;
    S.cc.nurse = cc0.nurse;
    S.cc.nurseOn = cc0.on;
    // OHCA 救活度：目擊 VF 為 ECPR 候選、未目擊久未壓胸的心搏停止為極低（可 TOR）；DA-CPR 報案人可能拒絕
    const witVf = Object.assign({}, vfInc, { pm: Object.assign({}, vfInc.pm) });
    const unwAsy = Object.assign({}, vfInc, {
      pio: 0, dai: '',
      pm: { cc: 19, ohca: 1, ohcaShockable: 0, als: 1, ohcaWit: 0, ohcaAge: 80, ohcaNf: 70, ohcaLf: 0, ohcaEtio: 1, ohcaRhy0: 'asystole' },
    });
    const noWit = Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm, { ohcaWit: 0 }) });
    const pBls = emsOhcaRoscP(Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm) }), { als: false, lucas: false, orders: { rosc: 0, ids: [] } });
    const pAls = emsOhcaRoscP(Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm) }), { als: true, lucas: false, orders: { rosc: 0, ids: [] } });
    const pEcpr = emsOhcaRoscP(Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm) }), { als: true, lucas: false, orders: { rosc: 0, ids: ['ecpr'] } });
    let refused = 0, accepted = 0;
    for (let i = 0; i < 40; i++) {
      const dInc = { id: 88000 + i, t0: S.t, dai: '', log: [], pm: { ohca: 1, ohcaAge: 60 } };
      if (emsDaCpr(dInc, '')) accepted++;
      else if (dInc.daiRef) refused++;
    }
    const refVf = Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm, { ohcaShocks: 4 }) });
    P3.unlocked.dsed = 2;
    const dsed1 = emsAppliedOrders(refVf, [upg91]);
    // 5H5T：高血鉀疑似後才加 hyperk 標籤、才會給 CaGlu；給對藥 ROSC 較高；疑似可逆病因不得 TOR；心因性不加標籤
    // 前面的失誤測試會讓衛生局暫停整個項目，先解除
    const htSusp = Object.keys(emsDohEnsure().susp);
    emsDohEnsure().susp = {};
    P3.unlocked.electrolyte = 2;
    const hkPm = Object.assign({}, unwAsy.pm, { ohcaHT: 'hyperk' });
    const hkHid = Object.assign({}, unwAsy, { id: 88100, pm: Object.assign({}, hkPm) });
    const hkSeen = Object.assign({}, unwAsy, { id: 88101, pm: Object.assign({}, hkPm, { ohcaCauseSeen: 1 }) });
    const hkOrd = emsAppliedOrders(hkSeen, [upg91]);
    const pHkNo = emsOhcaRoscP(Object.assign({}, hkSeen, { pm: Object.assign({}, hkSeen.pm) }), { als: true, lucas: false, orders: { rosc: 0, ids: [] } });
    const pHkFix = emsOhcaRoscP(Object.assign({}, hkSeen, { pm: Object.assign({}, hkSeen.pm) }), { als: true, lucas: false, orders: { rosc: 0, ids: ['calcium_gluconate'] } });
    const cardSeen = Object.assign({}, unwAsy, { pm: Object.assign({}, unwAsy.pm, { ohcaHT: 'cardiac', ohcaCauseSeen: 1 }) });
    let causeN = 0;
    for (let i = 0; i < 400; i++) if (emsOhcaPickCause({ id: 90000 + i, k: 'ohca' }, '到院前心跳停止', false) === 'cardiac') causeN++;
    const htOk =
      !emsCaseTags(hkHid).tags.has('hyperk') &&
      emsCaseTags(hkSeen).tags.has('hyperk') &&
      hkOrd.ids.includes('calcium_gluconate') &&
      !emsAppliedOrders(hkHid, [upg91]).ids.includes('calcium_gluconate') &&
      pHkFix > pHkNo * 2 &&
      !emsOhcaTorOk(hkSeen) &&
      emsOhcaTorOk(cardSeen) &&
      emsCaseTags(cardSeen).tags.size === emsCaseTags(unwAsy).tags.size &&
      causeN > 240 && causeN < 320;
    const ohcaInfo = {
      htOk, causeN, htSusp,
      ecprCand: emsOhcaEcprCand(witVf),
      noWitCand: emsOhcaEcprCand(noWit),
      gHigh: emsOhcaGrade(witVf).k,
      gFutile: emsOhcaGrade(unwAsy).k,
      torOk: emsOhcaTorOk(unwAsy) && !emsOhcaTorOk(witVf),
      pBls, pAls, pEcpr,
      refused, accepted,
      dsedNeed2: dsed1.missingEquip.some((m) => m.id === 'dsed'),
      tele5gCol: emsProtoNode('tele5g').col,
      newNodes: ['oxytocin', 'sodium_bicarb', 'push_epi', 'glucagon', 'hydroxocobalamin', 'nicardipine', 'labetalol', 'dsed'].every((id) => !!emsProtoNode(id) && !!EMS_ORDER_IND[id] && !!EMS_ORDER_RISK[id]),
    };
    const ohcaOk =
      htOk && ohcaInfo.ecprCand && !ohcaInfo.noWitCand && ohcaInfo.gHigh === 'high' && ohcaInfo.gFutile === 'futile' && ohcaInfo.torOk &&
      pAls > pBls && pEcpr > pAls && refused > 0 && accepted > refused && ohcaInfo.dsedNeed2 && ohcaInfo.tele5gCol === 1 && ohcaInfo.newNodes;
    const dcInfo = {
      ecprNoDoc: ecprNoDoc.ids.includes('ecpr'),
      noDoc: ecprNoDoc.noDoc,
      ecprDoc: ecprDoc.ids.includes('ecpr'),
      olmcNoDoc,
      olmcDoc,
      by99,
      reqOk,
      arrOk,
      msuReq,
      freed,
    };
    const dcOk =
      !dcInfo.ecprNoDoc &&
      ecprNoDoc.noDoc.includes('Prehospital ECPR') &&
      dcInfo.ecprDoc &&
      ecprDoc.doc &&
      olmcNoDoc > 0 &&
      olmcDoc === 0 &&
      by99 &&
      reqOk &&
      arrOk &&
      msuReq &&
      freed;

    emsTreeOpen('manual_defib');
    const modalHtml = $('emsTreeModal').innerHTML;
    const modalOk =
      emsTreeOn === true &&
      modalHtml.includes('手動電擊') &&
      modalHtml.includes('車載必要器材') &&
      modalHtml.includes('禁忌症與臨床注意事項') &&
      modalHtml.includes('data-garage="tpl:91"') &&
      modalHtml.includes('<svg') &&
      modalHtml.includes('data-emsnode="electrolyte"');
    emsTreeClose();
    const modalClosedOk = emsTreeOn === false;

    // 3) 人員裝備歸屬災害搶救科子分頁（非獨立局處），整合消防・救助・救護三線並由緊急救護科提供快捷跳轉
    const noStandaloneGearTab = !HQ_TABS.some((t) => t[0] === 'gear');
    hqTab = 'rescue';
    hqRescTab = 'buy';
    const rescFleetHtml = hqRescueHTML();
    hqRescTab = 'gear';
    hqGearTab = 'all';
    const rescGearHtml = hqRescueHTML();
    hqTab = 'ems';
    hqEmsTab = 'ops';
    const emsOpsHtml = hqEmsFullHTML();
    const gearUnifiedOk =
      noStandaloneGearTab &&
      hqRescSegHTML().includes('data-resctab="gear"') &&
      !rescFleetHtml.includes('data-hqgear="fire:') &&
      rescGearHtml.includes('消防裝備線') &&
      rescGearHtml.includes('救助裝備線') &&
      rescGearHtml.includes('救護裝備線') &&
      emsOpsHtml.includes('data-hqtab="rescue:gear"') &&
      !emsOpsHtml.includes('data-hqgear="ems:');

    // 4) 救護案件五等品質評價（優秀／良好／普通／缺失／國賠）
    S.emsEval = undefined;
    amb.st = 'work';
    amb.tp = true;
    amb.inc = 77010;
    const incExc = {
      id: 77010, k: 'majortrauma', nm: 'OHCA 倒地', addr: '三多一路1號', ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 110, max: 140, rev: 1, dai: 'cpr', pio: 2, pioAed: 1,
      pm: { ohca: true, ohcaRosc: 1, als: true, cc: 0 }, need: [{ c: ['91'], n: 1, als: true }],
    };
    const incDef = {
      id: 77011, k: 'sport', nm: '運動扭傷', addr: '和平一路5號', ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 0, max: 140, rev: 1, pm: { cc: 2 }, need: [{ c: ['91'], n: 1 }],
    };
    const incLiab = {
      id: 77012, k: 'majortrauma', nm: 'OHCA 倒地', addr: '中華三路88號', ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 0, max: 140, rev: 0, pm: { ohca: true, als: true, cc: 0 }, need: [{ c: ['91'], n: 1, als: true }],
    };
    const incNorm = {
      id: 77013, k: 'sport', nm: '運動扭傷', addr: '五福二路20號', ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 10, max: 140, rev: 1, pm: { cc: 2 }, need: [{ c: ['91'], n: 1 }],
    };
    // 暫時還原基礎科技以驗證普通分檔
    S.emsProto = { unlocked: { acls_recert: 1, epi_ohca: 1, amio_arr: 1 } };
    S.inc = [incExc, incDef, incLiab, incNorm];
    reindex();
    const rExc = emsEvaluateCase(incExc, 1);
    const rDef = emsEvaluateCase(incDef, 0);
    const rLiab = emsEvaluateCase(incLiab, 0);
    const rNorm = emsEvaluateCase(incNorm, 1);
    statsRecord(incExc, 1, 2);
    const histRec = S.stats.hist[0];
    const evalHtml = hqEmsEvalHTML();
    const evalOk =
      rExc.label === '優秀' &&
      rDef.label === '缺失' &&
      rLiab.label === '國賠' &&
      (rNorm.label === '普通' || rNorm.label === '良好') &&
      S.emsEval.counts.exc === 1 &&
      S.emsEval.counts.def === 1 &&
      S.emsEval.counts.liab === 1 &&
      histRec.emsGradeLabel === '優秀' &&
      evalHtml.includes('優秀') &&
      evalHtml.includes('良好') &&
      evalHtml.includes('普通') &&
      evalHtml.includes('缺失') &&
      evalHtml.includes('國賠');

    // 兩階段醫囑：首次核定為線上醫療指導（請示醫師：較慢、能力不足時失誤率降低），再升級為預立醫囑；
    // 到院前醫師制度及其後續項目單一層次
    S.money = 1e6;
    const tid = [...emsOlmcIds()].find((id) => emsProtoLv(id) === 0 && emsProtoStatus(id).state === 'available');
    const r1 = emsProtoUnlock(tid);
    const lv1 = emsProtoLv(tid), st1 = emsProtoStatus(tid).state;
    const tr = emsNodeRisk(tid), rk = [tr.sev, tr.need], ro = tr.id;
    const pOl = emsOrderErrP(ro, rk[1] - 30, false, true), pSo = emsOrderErrP(ro, rk[1] - 30, false, false);
    const pOkHi = emsOrderErrP(ro, rk[1] + 25, false, true) === emsOrderErrP(ro, rk[1] + 25, false, false);
    const early = emsProtoUnlock(tid);
    for (let i = 0; i < EMS_PRAC_N; i++) emsPracAdd([tr.id]);
    const r2 = emsProtoUnlock(tid);
    const twoOk =
      r1 === '' && /再執行 3 件/.test(early) && lv1 === 1 && st1 === 'olmc' && pOl < pSo && pOkHi && r2 === '' && emsProtoLv(tid) === 2 &&
      !emsOlmcIds().has('prehosp_md') && !emsOlmcIds().has('ecpr') && emsOlmcIds().has('stemi_read');
    emsDohRevAdd = revAdd0;
    return {
      ok:
        twoOk &&
        emocOk &&
        defaultOk &&
        allNodesPresent &&
        prereqBlockedOk &&
        equipGateOk &&
        chainOk && dcOk && dohOk && ohcaOk &&
        modalOk &&
        modalClosedOk &&
        gearUnifiedOk &&
        evalOk,
      emocOk,
      defaultOk,
      allNodesPresent,
      lineageOk,
      topoOk,
      prereqBlockedOk,
      equipGateOk,
      chainOk, unlockErr, dcOk, dcInfo, dohOk, ohcaOk, ohcaInfo, dohBlock: dohBlock.slice(0, 30), gateOrder, decayOk, bumpOk, holdOk, 
      modalOk,
      modalClosedOk,
      gearUnifiedOk,
      evalOk,
      twoOk,
      tid,
    };
  })()`);
})();
check(
  '11. 緊急救護科 Phase 2（EMOC 看板、擴充預立醫囑樹與線上醫療指導兩階段、救護車四項新裝備與硬體門檻、五等救護評價）',
  emsPhase2Check.ok,
  emsPhase2Check,
);
