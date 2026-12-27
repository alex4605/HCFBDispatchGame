// 互動回歸測試 12～18：人事室、車體收納、訓練中心證照、效果預估、受訓意願、開局持證、秘書室
'use strict';

const { check, createAppSandbox } = require('./harness');

const hrCheck12 = (() => {
  const s3 = createAppSandbox({ seed: 41 });
  return s3.run(`(() => {
    const H = hrEnsure();
    const T0 = hrTotals();
    const seeded = H.st.length === S.nst && T0.auth > 0 && T0.staff === T0.auth;
    // 1) 出勤人力分級：清醒→喚醒→召回→不足
    const si = 0;
    const pump = S.units.find((u) => u.si === si && u.code === '11');
    H.st[si].staff = 30;
    hrDirty();
    const sh = hrShift(si);
    const others = S.units.filter((u) => u.si === si && u !== pump);
    for (const u of others) u.crew = 0;
    hrDirty();
    const t0 = hrCheck(pump, false);
    // 以其他車輛佔用人力，逼出喚醒／召回／不足
    const filler = others[0];
    const seat0 = HR_SEATS[filler.code];
    const tiers = [];
    for (const k of [sh.awake - 4 + 1, sh.on - 4 + 1]) {
      filler.crew = 1;
      HR_SEATS[filler.code] = Math.max(0, k);
      hrDirty();
      tiers.push(hrCheck(pump, false).tier);
    }
    // 平時不召回：當班不足即無法出勤；停休命令只能在災害時下達，返隊人員補位（tier 2），災害解除自動撤銷
    const noDisaster = hrStopOrder(1) === false && !H.stop;
    sdayS().cur = { id: 99, k: 'typhoon', lv: 0, t0: S.t, t1: S.t + 999, st: {}, prep: {} };
    const stopOn = hrStopOrder(1) && H.stop === 1 && hrShift(si).stopX > 0;
    hrDirty();
    tiers.push(hrCheck(pump, false).tier);
    sdayS().cur = null;
    hrStep(0.1);
    const stopOff = H.stop === 0;
    hrDirty();
    tiers.push(hrCheck(pump, false).tier);
    filler.crew = 0;
    const tierOk = t0.tier === 0 && tiers[0] === 1 && tiers[1] === 3 && tiers[2] === 2 && tiers[3] === 3 && noDisaster && stopOn && stopOff && !H.rest;
    // send() 遇人力不足拒絕出勤
    const inc = { id: 88001, k: 'fire', nm: '測試', addr: 'x', ax: pump.x, ay: pump.y, x: pump.x + 30, y: pump.y, need: [], pm: {}, log: [] };
    S.inc.push(inc);
    reindex();
    filler.crew = 1;
    hrDirty();
    const refused = send(inc, pump) === false && /人力不足/.test(msg);
    filler.crew = 0;
    if (seat0 === undefined) delete HR_SEATS[filler.code];
    else HR_SEATS[filler.code] = seat0;
    hrDirty();
    // 2) 政策：20/4 清醒的人多、超勤費高；減班在隊人少；勤一休二人力不足時不能選
    H.st[si].staff = H.st[si].auth;
    hrSetPolicy('plan', 'p16'); // 基準：勤一休一 16/8（開局為 20/4）
    const on1 = hrTotals().on;
    const m1 = hrMoraleTarget().t;
    const ot1 = hrOtPerDay();
    hrSetPolicy('plan', 'off2');
    const gateOk = H.plan === 'p16' && /需要/.test(msg);
    hrSetPolicy('plan', 'less');
    const onL = hrTotals().on, otL = hrOtPerDay(), wkL = hrWeekHours();
    hrSetPolicy('plan', 'p20');
    const on2 = hrTotals().on;
    const m2 = hrMoraleTarget().t;
    const ot2 = hrOtPerDay();
    const face2 = hrCouncilFace();
    // 16/8：超勤領不滿（士氣扣在收入）但議會好交代；20/4：收入滿、工時長
    hrSetPolicy('plan', 'p16');
    const hp1 = hrHealthTarget().t;
    const P1 = hrMoraleTarget().parts;
    const face1 = hrCouncilFace();
    hrSetPolicy('ot', 'comp');
    const faceC = hrCouncilFace();
    hrSetPolicy('ot', 'full');
    hrSetPolicy('plan', 'p20');
    const hp2 = hrHealthTarget().t;
    const P2 = hrMoraleTarget().parts;
    const otModelOk = P1.pay < 0 && P2.pay > 0 && hp1 > hp2 + 10 && face1 > 0 && Math.abs(face2) < 0.01 && faceC >= face1;
    const policyOk = gateOk && onL < on1 && on2 === on1 && ot2 > ot1 * 1.8 && Math.abs(otL - ot2) < 0.01 && wkL < 65 && m2 > m1 && /20\\/4/.test(msg) && otModelOk;
    // 3) 每日：支付超勤費、士氣下滑、低士氣離職、缺額招募與結訓分發
    const money0 = S.money = 50000;
    H.morale = 30;
    const staff0 = hrTotals().staff;
    hrDaily();
    const L = H.log[0];
    const dailyOk = L.ot > 0 && S.money < money0 && L.quit > 0 && hrTotals().staff < staff0 && L.hired > 0 && H.pipe.length > 0;
    const day0 = S.day;
    S.day = day0 + HR_TRAIN_DAYS;
    const before = hrTotals().staff;
    hrDaily();
    const arriveOk = H.log[0].arrived > 0 && hrTotals().staff > before - H.log[0].quit;
    // 4) 低士氣效應
    H.morale = 30;
    const effOk = hrErrMult() > 1 && hrCrashMult() > 1 && hrWorkMult() < 1;
    // 6) 議會員額審議：需求缺口依議會關係核准；關係惡劣刪減出缺
    for (let i = 0; i < S.nst; i++) H.st[i].auth = hrWant(i);
    H.st[1].auth = hrWant(1) - 10;
    H.req = 'need';
    hazEnsure();
    S.hz.rel.pol = 70;
    const c1 = hrCouncil();
    const fullOk = c1.asked === 10 && c1.approved === 10 && H.st[1].auth === hrWant(1);
    H.st[1].auth -= 10;
    S.hz.rel.pol = 50;
    const c2 = hrCouncil();
    const halfOk = c2.approved === 5;
    S.hz.rel.pol = 20;
    H.st[2].staff = H.st[2].auth - 10;
    H.pipe = [];
    const auth2 = H.st[2].auth;
    const c3 = hrCouncil();
    const cutOk = c3.approved === 0 && c3.cut > 0 && H.st[2].auth === auth2 - 3;
    const councilOk = fullOk && halfOk && cutOk;
    // 7) EMT-P 比例政策：送訓扣款、結訓後增加分隊 EMT-P
    S.money = 50000;
    hrSetPlan('emtp', 'p15');
    const tp0 = S.tp.reduce((a, b) => a + b, 0);
    const r1 = hrEmtpDaily();
    const sentOk = r1.sent === HR_EMTP_SEATS && H.tpPipe.length === HR_EMTP_SEATS;
    S.day += HR_EMTP_DAYS;
    const r2 = hrEmtpDaily();
    const emtpOk = sentOk && r2.grad === HR_EMTP_SEATS && S.tp.reduce((a, b) => a + b, 0) === tp0 + HR_EMTP_SEATS;
    // EMT-P 由分隊現員報考：受訓期間計入離開勤務
    H.tpPipe.push({ si: 3, day: S.day + 5 });
    const away3 = certAway(3);
    H.tpPipe.pop();
    const tpAwayOk = away3 === certAway(3) + 1;
    // 特搜擴編：一般分隊轉調（編制、現員各減一）→ NAP 訓練 → 編入特搜；NAP 持證＝特搜現員
    const us = hrUsarSts();
    const napBase = certCnt('nap', us[0]) === H.st[us[0]].staff && certCnt('nap', 0) === (us.includes(0) ? H.st[0].staff : 0);
    const tot0 = hrTotals();
    const usStaff0 = us.reduce((a, i) => a + H.st[i].staff, 0);
    hrSetPlan('usar', '1');
    const u1 = hrUsarDaily();
    const midT = hrTotals();
    S.day += HR_NAP_DAYS;
    const u2 = hrUsarDaily();
    const usStaff1 = us.reduce((a, i) => a + H.st[i].staff, 0);
    const usarOk = us.length === 2 && napBase && u1.sent === 2 && midT.staff === tot0.staff - 2 && midT.auth === tot0.auth - 2 && u2.grad === 2 && usStaff1 === usStaff0 + 2 && H.usarN === 2 && hrUsarFrac() > 0;
    hqTab = 'ems';
    hqEmsTab = 'ops';
    const emsHtml = hqEmsFullHTML();
    CERT_SEL = 'emtp';
    const trHtml = hqTrainHTML();
    CERT_SEL = 'nap';
    const napHtml = hqTrainHTML();
    const emtpUiOk = napHtml.includes('data-hrplan="usar:3"') && trHtml.includes('data-hrplan="emtp:p25"') && emsHtml.includes('data-hqtab="train"') && !emsHtml.includes('data-hire');
    // 5) 人事室分頁
    hqTab = 'hr';
    const html = hqHTML();
    const uiOk = html.includes('基層士氣') && html.includes('data-hrpol="plan:p20"') && html.includes('各分隊人力') && councilHTML().includes('data-hrplan="req:plus"') && emtpUiOk;
    return { ok: seeded && tierOk && refused && policyOk && dailyOk && arriveOk && effOk && uiOk && councilOk && emtpOk && tpAwayOk && usarOk,
      councilOk, c1, c2, c3, emtpOk, r1, r2, tpAwayOk, usarOk, napBase, u1, u2, otModelOk, P1, P2, face1, face2, faceC, noDisaster, stopOn, stopOff,
      seeded, tierOk, tiers, t0: t0.tier, refused, policyOk, dailyOk, arriveOk, effOk, uiOk };
  })()`);
})();
check(
  '12. 人事室（勤休制度、出勤人力分級、士氣、超勤加班費、離職與招募、議會員額審議、EMT-P 比例政策）',
  hrCheck12.ok,
  hrCheck12,
);

const fleetCheck13 = (() => {
  const s4 = createAppSandbox({ seed: 43 });
  return s4.run(`(() => {
    // 1) 收納系統：救護艙三階（塑膠玻璃收納格→快拆式裝備袋→裝備攜行箱），各車系皆有收納升級
    const stowNames = VEH_BODY.stow_ems.order.map((k) => VEH_BODY.stow_ems.tiers[k].n).join('>');
    const namesOk = stowNames === '塑膠玻璃收納格>快拆式裝備袋>裝備攜行箱';
    const allHave = Object.values(VEH_CLASSES).every((c) => c.noGrid || !!c.stowKey);
    const cfg = vehFactoryCfg('91', false);
    const g0 = vehGrid('91', cfg.body);
    cfg.body.stow_ems = 'case';
    const g2 = vehGrid('91', cfg.body);
    const ev = vehEval('91', cfg);
    // 裝滿全部救護器材：出廠格數放不下、攜行箱可以
    // 大傷巴士裝滿全部救護器材（各取最小規格）：出廠 6×4 放不下、攜行箱 7×5 可以
    const full = { body: vehFactoryCfg('95', false).body, items: [] };
    for (const sk of VEH_CLASSES['95'].itemKeys) {
      const tks = VEH_ITEMS[sk].order.filter((k) => k !== 'none' && vehTierAllowed('95', sk, k));
      if (!tks.length) continue;
      const area = (k) => VEH_ITEMS[sk].tiers[k].gw * VEH_ITEMS[sk].tiers[k].gh;
      const tk = tks.reduce((m, k) => (area(k) < area(m) ? k : m), tks[0]);
      full.items.push({ slot: sk, tier: tk, x: -1, y: -1, rot: 0 });
    }
    const packBase = vehAutoPack('95', full);
    full.body.stow_ems = 'case';
    const packCase = vehAutoPack('95', full);
    const evFull = vehEval('95', full);
    const stowOk = namesOk && allHave && g0.w === 5 && g0.h === 3 && g2.w === 6 && g2.h === 4 &&
      ev.gridW === 6 && ev.totalSlots === 24 && !packBase && packCase && !evFull.outOfBounds.length;
    // 2) 車況：開局依車號分歧、出勤磨耗、低車況故障、停駛不派遣
    fleetEnsure();
    const amb = S.units.find((u) => u.code === '91' && fleetCounted(u));
    const ensureOk = S.units.filter(fleetCounted).every((u) => u.cond >= 55 && u.cond <= 100);
    amb.cond = 60;
    fleetWear(amb);
    const wearOk = amb.cond === 59 && amb.runs === 1;
    amb.cond = 5;
    const stopOk = !fleetCanRun(amb) && fleetBreakP({ cond: 30 }) > 0 && fleetBreakP({ cond: 80 }) === 0 && fleetCrashMult(amb) > 1;
    // 3) 大修延役（效益遞減）、汰換新車
    S.money = 50000;
    const I1 = fleetOvhInfo(amb);
    fleetAct('ovh', amb.id);
    const ovh1 = amb.cond === I1.cap && amb.st === 'oos' && amb.oosReason === '大修延役';
    amb.st = 'idle';
    amb.cond = 5;
    const I2 = fleetOvhInfo(amb);
    const ovhOk = ovh1 && I2.cap < I1.cap;
    fleetAct('replace', amb.id);
    const replOk = amb.cond === 100 && amb.runs === 0 && amb.ovh === 0;
    amb.st = 'idle';
    amb.oosReason = '';
    // 4) 備用車：不派遣、不佔人力；同型車送修時自動頂替，修復後退回備用
    const si = amb.si;
    const r = addU(si, '91');
    fleetInit(r);
    fleetAct('rsv', r.id);
    hrDirty();
    const seatsBefore = hrStationSeats(si);
    const rsvOk = r.rsv === 1 && !fleetCanRun(r) && !hrCounted(r);
    amb.st = 'oos';
    amb.oosT = 50;
    amb.oosReason = '故障送修';
    fleetStep(1.1);
    const subOk = r.rsv === 2 && r.sub === amb.id && fleetCanRun(r);
    amb.st = 'idle';
    amb.oosReason = '';
    fleetStep(1.1);
    const backOk = r.rsv === 1;
    // 5) 每日維護費入帳、復歸鍵不能跳過送修
    const m0 = S.money;
    const cost = fleetDaily();
    const maintOk = cost > 0 && S.money === m0 - cost;
    amb.st = 'oos';
    amb.oosReason = '故障送修';
    const panelOk = !unitHTML(amb, false).includes('data-ret=') && unitHTML(amb, false).includes('data-flt="replace:');
    hqTab = 'rescue';
    hqRescTab = 'buy';
    const hqOk = !hqRescueHTML().includes('車隊車況') && tcDepotHTML().includes('車隊車況');
    return { ok: stowOk && ensureOk && wearOk && stopOk && ovhOk && replOk && rsvOk && subOk && backOk && maintOk && panelOk && hqOk,
      stowOk, namesOk, allHave, packBase, packCase, ensureOk, wearOk, stopOk, ovhOk, replOk, rsvOk, subOk, backOk, maintOk, panelOk, hqOk, seatsBefore };
  })()`);
})();
check(
  '13. 車體收納系統（器材櫃擴充）與車隊生命週期（車況、故障、停駛、大修延役、汰換、備用車、維護費）',
  fleetCheck13.ok,
  fleetCheck13,
);

const certCheck14 = (() => {
  const s5 = createAppSandbox({ seed: 44 });
  return s5.run(`(() => {
    // 1) 七張畢業證照預設全員持有；證照總數涵蓋救災救護救助（含 NAP、POCUS 兩階）
    const inits = CERTS.filter((c) => c.init && c.pool !== 'tp').map((c) => c.id).sort().join(',');
    const initOk = inits === 'cdl,emt1,emt2,ff1,h470,life,r1' && certFrac('ff1', 0) === 1 && certFrac('cdl', 3) === 1;
    const listOk = CERTS.length >= 45 && !!CERT_BY.nap && !!CERT_BY.pocus1 && !!CERT_BY.pocus2 && CERT_BY.nap.pre.includes('coll');
    // 2) 開辦課程：扣開辦費、送訓（人員離開勤務）、結訓後持證比例上升、每日複訓費
    S.money = 1e6;
    const m0 = S.money;
    const lockMsg = certOpen('r3');
    const openErr = certOpen('ff2');
    const openOk = !openErr && certOpened('ff2') && S.money === m0 - CERT_BY.ff2.open && !!lockMsg;
    certSetTgt('ff2', 3);
    const on0 = hrShift(0).on;
    certDaily();
    const away = certAway(0);
    const awayOk = S.cert.pipe.length > 0 && hrShift(0).on <= on0;
    for (let d = 0; d < CERT_BY.ff2.days + 2; d++) { S.day++; certDaily(); }
    const gradOk = certCityFrac('ff2') > 0 && S.cert.last.grad >= 0;
    // 3) 證照影響作業：救助案件車禍救援班證照比例提高作業倍率
    // 4) 醫囑樹：POCUS 中階節點需先開辦證照；TOR 位於醫囑樹末端
    const P = emsProtoEnsure();
    for (const pid of emsProtoNode('efast').prereqs) P.unlocked[pid] = 1;
    const gate = emsProtoStatus('efast');
    const gateMsg = emsProtoUnlock('efast');
    const gateOk = gate.state === 'locked' && gate.cert === 'pocus2' && /訓練中心/.test(gateMsg);
    certOpen('pocus1');
    certOpen('pocus2');
    const openGate = emsProtoStatus('efast').state === 'available';
    const tor = emsProtoNode('tor');
    const torOk = !!tor && tor.prereqs.includes('manual_defib') && tor.cert === 'acls' && emsProtoNode('pocus_cert').cert === 'pocus1';
    // 醫囑樹調整：LTOWB 屬醫師階段，排在 TOR 之後；rt-PA 併入 MSU、抗生素併為一項且前置都有 POCT；Fentanyl 為第二級管制，排在 Tramadol 之後；外科環甲膜切開須醫師
    const pn = (id) => emsProtoNode(id);
    const treeOk =
      tor.col < pn('ltowb').col && pn('ltowb').prereqs.includes('prehosp_md') &&
      pn('alteplase').id === 'msu' && pn('msu').prereqs.includes('poct') &&
      pn('ceftriaxone').id === 'abx' && pn('cefazolin').id === 'abx' && pn('abx').prereqs.includes('poct') &&
      pn('ondansetron').prereqs.includes('metoclopramide') &&
      pn('fentanyl').ctl === 2 && pn('fentanyl').prereqs.includes('tramadol') &&
      pn('hts').col === pn('ketamine').col &&
      pn('needle_cric').id === 'cric' &&
      pn('cric').parts.find((p) => p.id === 'surgical_cric').md === 1 &&
      pn('doctor_car').prereqs.includes('prehosp_md');
    // 價格：線上醫療指導＝藥材佈點（每分隊×分隊數）＋系統＋共用設備；升級預立醫囑＝教育訓練；IV Pump 只付一次
    const prA = emsProtoPrice('aspirin_po'),
      prN = emsProtoPrice('norepi');
    const priceOk =
      prA.two &&
      prA.first === Math.max(1, Math.round(prA.stock + prA.sys)) &&
      prA.second === Math.max(1, Math.round(prA.train)) &&
      prA.stock === Math.round(pn('aspirin_po').px.s * S.nst * 10) / 10 &&
      prN.infra > 0 &&
      pn('msu').px.sys > pn('ecpr').px.sys;
    const P2 = emsProtoEnsure();
    const sv = { m: S.money, u: Object.assign({}, P2.unlocked), inf: P2.infra };
    S.money = 99999;
    emsDohEnsure().c = 5;
    emsDohEnsure().next = 0;
    for (const id of ['basic_pharm', 'adv_pharm', 'ctrl_drug', 'prehosp_md']) P2.unlocked[id] = 2;
    emsProtoUnlock('norepi');
    const pumpOnce = emsProtoPrice('alteplase').infra === 0;
    S.money = sv.m;
    P2.unlocked = sv.u;
    P2.infra = sv.inf;
    // 5) 院際轉送由民護執行（無消防轉送案類）；急診滿床／無專科時低機率拒收，改送重度級醫院
    const iftGone = !KIND.ift;
    const realSnap0 = emsXSnap;
    const midIdx = HOSP.findIndex((h, i) => EMOC_HOSP_META[i] && EMOC_HOSP_META[i].tier !== 'heavy');
    emsXSnap = () => ({ hospitals: HOSP.map((h, i) => ({ idx: i, tier: EMOC_HOSP_META[i].tier, edPct: i === midIdx ? 100 : 50, resusAvail: i === midIdx ? 0 : 2 })) });
    const ra = S.units.find((u) => u.code === '91');
    // 救護車實際抵達該院的路口位置
    ra.hTo = midIdx;
    const rp = toHosp(ra).p;
    const at = rp[rp.length - 1];
    let refused = 0, redirTo = -1;
    for (let k = 0; k < 60 && !refused; k++) {
      ra.x = at[0]; ra.y = at[1]; ra.hTo = undefined; ra.hcrit = 1; ra.st = 'hosp';
      if (emsHospRefuse(ra)) { refused = 1; redirTo = ra.hTo; }
    }
    ra.x = at[0]; ra.y = at[1];
    const again = emsHospRefuse(ra);
    emsXSnap = realSnap0;
    const iftOk = iftGone && refused === 1 && EMOC_HOSP_META[redirTo].tier === 'heavy' && !again && emsXEnsure().ref >= 1;
    ra.hTo = undefined; ra.st = 'idle'; ra.path = [];
    // 5b) 證照修正：EMT-P 特考內含 PHTLS／ACLS／TECC／ETTC；ARFF、NAP 特考不抽調人力；PFA、NRP、CIT 在 EMT-2 之後；雲梯與駕駛不是證照
    S.tp[0] = 5;
    certDirty();
    const bundleOk = certCnt('acls', 0) === 5 && certCnt('ettc', 0) === 5 && certCnt('phtls', 0) >= 5 && certCnt('tecc', 0) >= 5 && certOpened('acls');
    const recOk = CERT_BY.arff.rec && CERT_BY.nap.usar && CERT_BY.emtp.rec && !CERT_BY.dro && !CERT_BY.aer;
    const preOk = ['pfa', 'nrp', 'cit'].every((id) => CERT_BY[id].pre.join() === 'emt2' && CERT_BY[id].col === 2) && CERT_BY.pfa.n === '心理急救' && CERT_BY.pfa.ab === 'PFA';
    S.hr.tpPipe.push({ si: 0, day: S.day + 5 });
    // EMT-P 由分隊現員報考：受訓期間離開勤務；ARFF（民航局特考）不抽調
    const tpAwayOk = certAway(0) === S.cert.pipe.filter((p) => p.si === 0 && !p.rec).length + 1;
    S.hr.tpPipe.pop();
    // 5c) 民意輿情：逾時扣分、OHCA 救回加分；議會關係往民意回歸
    const P0 = pubEnsure();
    P0.spk = 0;
    P0.v = 60;
    pubOnCase('timeout', { k: 'ems', pm: {}, left: 0, max: 100 }, 10);
    const pubDown = pubGet() < 60;
    const pv0 = pubGet();
    pubOnCase('close', { k: 'ems', pm: { ohcaRosc: 1 }, left: 50, max: 100 }, 0);
    const pubUp = pubGet() > pv0;
    // 議會觀感歸零（勤一休一 20/4 全額給付：帳面超勤 30 小時）
    hrSetPolicy('plan', 'p20');
    const face0 = Math.abs(hrCouncilFace()) < 0.01;
    P0.v = 80;
    hazEnsure().rel.pol = 50;
    hazRelDaily();
    const polUp = S.hz.rel.pol === 53; // 差距 30 → 每日拉近一成
    P0.v = 20;
    hazRelDaily();
    const polDown = S.hz.rel.pol === 50;
    S.hz.rel.pol = 60;
    P0.v = 59;
    hazRelDaily();
    const polMin1 = S.hz.rel.pol === 59;
    hrSetPolicy('plan', 'p16');
    const facePull = hrCouncilFace() > 0;
    // 5d) 民意不一定尊重專業：窗口火煙未過渡射水、臨窗呼救、休息組過多、重大案件未開聯訪處（謠言）
    hazEnsure().rel.med = 50;
    P0.v = 60;
    const cells = [{ h: 0.5, s: 0.6 }, { h: 0, s: 0 }];
    const fB = { L: { N: [{ c: 0, wins: ['n'] }] }, bf: 0, F: 2, W: 1, cells, sq: [{ task: 'idle' }], civs: [{ state: 'window' }], st: {} };
    const fInc = { id: 77001, k: 'mci', pm: {} };
    for (let i = 0; i < 70; i++) pubTacStep(fInc, fB, 1);
    const winHit = fB.pubT.nWin === 1 && fB.civs[0].pubHit === 1 && pubGet() < 60;
    fB.sq[0].task = 'trans';
    const nw = fB.pubT.nWin;
    for (let i = 0; i < 70; i++) pubTacStep(fInc, fB, 1);
    const transOk = fB.pubT.nWin === nw;
    const rumOk = fB.pubT.nRum >= 1 && S.hz.rel.med < 50 && /謠言/.test(fB.ev.map((e) => e.s).join());
    const med1 = S.hz.rel.med;
    const fB2 = { L: { N: [] }, bf: 0, F: 1, W: 1, cells: [{ h: 0, s: 0 }], sq: [{ task: 'idle' }], st: { media: 1 } };
    for (let i = 0; i < 200; i++) pubTacStep(fInc, fB2, 1);
    const mediaOk = !fB2.pubT.nRum && S.hz.rel.med === med1;
    // 媒體放大：關係差時壞消息放大；發言人政策減輕
    S.hz.rel.med = 20;
    P0.v = 60;
    pubAdd(-1, 't');
    const bad = 60 - pubGet();
    S.hz.rel.med = 80;
    P0.v = 60;
    pubAdd(-1, 't');
    const good = 60 - pubGet();
    pubSetSpk('1');
    P0.v = 60;
    pubAdd(-1, 't');
    const spk = 60 - pubGet();
    pubSetSpk('0');
    // 期待落差：民意高時加分遞減
    P0.v = 95;
    pubAdd(1, 't');
    const hiGain = pubGet() - 95;
    const ampOk = bad > 1.2 && good < 0.8 && spk < good && hiGain < 0.2;
    // 轉報農業局／認定非緊急：約三成五機率扣民意
    P0.v = 60;
    for (let i = 0; i < 40; i++) pubOnRefer(i % 2 ? 'animal' : 'nonemg');
    const referOk = pubGet() < 60 && pubGet() > 60 - 40 * 0.5;
    const secHtml = (hqTab = 'sec', hqSecTab = 'goal', hqHTML());
    // 5e) 輿情是民意的可見版本：現場畫面被轉傳時社群出現負面貼文
    opinionViral('win', { addr: '測試路1號', nm: '火警' });
    const virOk = opinionComments().some((c) => c.mood === 'neg' && /射水|灑水/.test(c.text));
    // 5f) 評鑑 → 議會交代、預算 × 議會審議係數
    S.hz.rel.pol = 100;
    const bHi = econDailyBudget(10, 100, S.nst);
    S.hz.rel.pol = 0;
    const bLo = econDailyBudget(10, 100, S.nst);
    S.hz.rel.pol = 50;
    const polBudOk = bHi.polFac.toFixed(2) === '1.20' && bLo.polFac.toFixed(2) === '0.80' && bHi.gross > bLo.gross;
    const rep0 = S.rep;
    S.rep = 300;
    const fHi = hazRepFace();
    S.rep = 40;
    const fLo = hazRepFace();
    S.rep = rep0;
    const repFaceOk = fHi === 5 && fLo < 0;
    // 5g) 人事負擔：超出市府補助基準的現員每人每日負擔
    const Hh = hrEnsure();
    const bz0 = hrBurden();
    Hh.st[0].staff += 10;
    const bz1 = hrBurden();
    Hh.st[0].staff -= 10;
    const burdenOk = bz1 - bz0 === Math.round(10 * HR_STAFF_DAY) || (bz0 === 0 && bz1 === Math.round(Math.max(0, hrTotals().staff + 10 - Hh.base) * HR_STAFF_DAY));
    // 5h) 證照效期屆滿：一次付清全體持證者複訓費；付不出則三成失效
    const Cc = certEnsure();
    Cc.open.r2 = 1;
    Cc.tgt.r2 = 2;
    Cc.cnt.r2 = [10];
    Cc.due.r2 = S.day;
    S.money = 100000;
    const fee = certRefreshFee('r2');
    const mny0 = S.money;
    certDaily();
    const paidOk = fee > 0 && Cc.due.r2 === S.day + CERT_BY.r2.renew && S.cert.last.refresh === fee && mny0 - S.money >= fee;
    Cc.due.r2 = S.day;
    Cc.tgt.r2 = 0;
    const c0 = Cc.cnt.r2[0];
    certDaily();
    const lapseOk = Math.abs(Cc.cnt.r2[0] - c0 * 0.7) < 0.01 && Cc.due.r2 === S.day + 7;
    // 士氣事件：殉職重扣、每日消退，計入士氣目標；分隊越多預算上限越高
    const He = hrEnsure();
    He.ev = 0;
    He.evLog = [];
    const tA = hrMoraleTarget().t;
    hrMoraleEv(-8, '同袍殉職');
    const tB = hrMoraleTarget().t;
    hrMoraleEv(20, 'x');
    const evClamp = He.ev === 10;
    He.ev = -8;
    hrDaily();
    const evDecay = Math.abs(He.ev - -6.8) < 0.01;
    He.ev = 0;
    const evOk = tA - tB === 8 && evClamp && evDecay && He.evLog.some((e) => e.why === '同袍殉職') && typeof hrMoraleTarget().parts.pub === 'number';
    const capOk = econBudgetCap(SPOT.length) === ECON.dailyBudgetCap + (SPOT.length - NST0) * ECON.capPerSt && econBudgetCap(NST0) === ECON.dailyBudgetCap;
    const econOk = virOk && polBudOk && repFaceOk && burdenOk && paidOk && lapseOk && evOk && capOk;
    const pub2Ok = winHit && transOk && rumOk && mediaOk && ampOk && referOk && secHtml.includes('data-pubspk="1"') && econOk;
    const pubOk = pubDown && pubUp && polUp && polDown && polMin1 && face0 && facePull && pub2Ok;
    // 6) 急診壓床延誤：急診滿床時交接變久，分流協調員減半
    const realSnap = emsXSnap;
    emsXSnap = () => ({ hospitals: HOSP.map(() => ({ edPct: 100, resusAvail: 0 })) });
    const amb = S.units.find((u) => u.code === '91') || S.units.find((u) => u.cls === '救護');
    const H0 = HOSP[0];
    amb.x = H0.p[0]; amb.y = H0.p[1]; amb.inc = null;
    const w1 = emsHandoverWait(amb);
    emsXSet('coord');
    const w2 = emsHandoverWait(amb);
    emsXSet('coord');
    emsXSnap = realSnap;
    const handOk = w1 > 9 && w2 < w1 && w2 > 9;
    // 7) 心理負荷：OHCA 未恢復累積壓力、超過 30 拉低士氣、心理支持方案加速消化
    const X = emsXEnsure();
    X.stress = 10;
    emsStressOnClose({ k: 'ems', pm: { ohca: 1, dead: 1 } });
    const stOk = X.stress > 10;
    X.stress = 70;
    const morOk = emsStressMor() > 0 && hrMoraleTarget().parts.psy < 0;
    emsXSet('psy', 'pro');
    const s1 = X.stress;
    emsXDaily();
    const psyOk = X.psy === 'pro' && s1 - X.stress >= 7;
    // 8) 介面：訓練中心（證照科技樹）、會計人事合併（心理支持、民意）、EMOC 協調員
    CERT_SEL = 'nap';
    tcOpen();
    const ui1 = schoolHTML();
    hqTab = 'hr';
    const ui2 = hqHTML();
    const ui3 = hqEmocHTML();
    const tabsOk = HQ_TABS.some((t) => t[2] === '會計人事') && !HQ_TABS.some((t) => t[0] === 'hr' || t[0] === 'train');
    const uiOk = tabsOk && sel === SCHOOL_ID && /NAP/.test(ui1) && ui1.includes('data-cert="sel:ff2"') && ui1.includes('INSARAG') && ui1.includes('data-tctab="lv"') &&
      ui2.includes('data-emsx="psy:pro"') && councilHTML().includes('民意輿情') && ui2.includes('data-hqtab="acct:acct"') && ui3.includes('data-emsx="coord:1"');
    return { ok: initOk && listOk && openOk && awayOk && gradOk && gateOk && openGate && torOk && treeOk && priceOk && pumpOnce && iftOk && bundleOk && recOk && preOk && tpAwayOk && pubOk && handOk && stOk && morOk && psyOk && uiOk,
      initOk, inits, listOk, n: CERTS.length, openOk, openErr, awayOk, away, gradOk, gateOk, gate, openGate, torOk, treeOk, priceOk, pumpOnce, iftOk, refused, bundleOk, recOk, preOk, tpAwayOk, pubOk, pubDown, pubUp, polUp, polDown, winHit, transOk, rumOk, mediaOk, ampOk, referOk, virOk, polBudOk, repFaceOk, burdenOk, paidOk, lapseOk, evOk, capOk, fee, bad, good, spk, hiGain, handOk, w1, w2, stOk, morOk, psyOk, uiOk, tabsOk };
  })()`);
})();
check(
  '14. 訓練中心證照科技樹（七張畢業證照、送訓與特考、EMT-P 內含證照、持證比例、POCUS 醫囑門檻、TOR）、醫院拒收改送、急診壓床、心理負荷、民意輿情與議會回歸、會計人事',
  certCheck14.ok,
  certCheck14,
);
