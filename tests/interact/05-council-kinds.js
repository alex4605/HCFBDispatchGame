// 核心互動測試：市議會、新案類、外語報案與天災案類
'use strict';
const { check, createAppSandbox } = require('./harness');

// ============================================================
// 測試 29：議會質詢週報（表揚／質詢三選一／逾期／承諾兌現與跳票）、特別預算、評鑑淡化、日常預算縮緊
// ============================================================
const councilCheck29 = (() => {
  const s29 = createAppSandbox({ seed: 11 });
  const stack = s29.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s29.run(`(() => {
    pubEnsure();
    const H = hazEnsure();
    const A = SPOT[0].x, hA = kpiHome(A[0], A[1]);
    const fill = (lo, hi, lateEach) => {
      S.kpi = { rec: [], last: null };
      for (let d = lo; d <= hi; d++)
        for (let i = 0; i < 4; i++) S.kpi.rec.push({ d, x: A[0], y: A[1], a: i < lateEach ? 50 : 20, l: i < lateEach ? 1 : 0, c: 0, h: hA });
    };
    // 第 8 天換日：結算第 1～7 天；達成率 50% → 質詢、三個選項
    S.council = null;
    fill(1, 7, 2);
    S.day = 8; S.rep = 100; H.rel.pol = 50;
    councilDaily();
    const C = S.council, R = C.cur;
    const badOk = R && !R.good && R.rate === 50 && R.late === 14 && R.worst && R.worst.si === hA && R.due === 10;
    const html = councilHTML();
    const htmlOk = html.includes('議會週報') && /有質詢待回應/.test(hqMgmtHTML()) && !hqMgmtHTML().includes('data-cwk') && html.includes('data-cwk="st"') && html.includes('data-cwk="rpt"') && html.includes('data-cwk="no"');
    // 承諾增設分隊：議會 +2；期限內成立 → 兌現
    councilAnswer('st');
    const promOk = R.ans === 'st' && H.rel.pol === 52 && C.promise && C.promise.n === S.nst + 1 && C.promise.due === 22;
    const answeredTwice = councilAnswer('no') === false;
    S.nst++;
    S.day = 9;
    const rep9 = S.rep;
    councilDaily();
    const keptOk = !C.promise && H.rel.pol === 55 && S.rep > rep9;
    S.nst--;
    // 下一週：未回應逾期 → 自動低調帶過；承諾跳票
    fill(8, 14, 2);
    S.day = 15; H.rel.pol = 50;
    councilDaily();
    C.promise = { n: S.nst + 1, due: 15, day: 1 };
    S.day = 18; const pub0 = S.pub.v;
    councilDaily();
    const lapseOk = C.cur.ans === 'no' && !C.promise && H.rel.pol === 50 - 4 - 8 && S.pub.v < pub0;
    // 政績報告：評鑑 120 以上才說得動議員
    fill(15, 21, 2);
    S.day = 22; S.rep = 125; H.rel.pol = 50;
    councilDaily();
    const repB = S.rep;
    councilAnswer('rpt');
    const rptOk = S.rep === repB - 5 && H.rel.pol === 52;
    // 達標週報：表揚、特別預算 ×1.25
    fill(22, 28, 0);
    S.day = 29; H.rel.pol = 50;
    councilDaily();
    const goodOk = C.cur.good === 1 && C.cur.ans === 'praise' && H.rel.pol === 52;
    // 特別預算：評鑑不足不能提案；夠了耗用評鑑換經費；冷卻
    S.rep = 120;
    const q0 = spbQuote();
    S.rep = 160;
    const q1 = spbQuote();
    const m0 = S.money;
    const did = spbRequest();
    const spbOk = !q0.ok && /評鑑需達/.test(q0.why) && q1.ok && q1.praise === 1.25 && did && S.money === m0 + q1.amt && S.rep === 135 && !spbQuote().ok && spbQuote().wait === 7 && spbRequest() === false;
    const acctHtml = hqAcctHTML();
    const acctOk = !acctHtml.includes('data-spbud="1"') && cityHallHTML().includes('data-spbud="1"') && acctHtml.includes('特別預算');
    // 評鑑淡化：高於 100 的部分每天淡化 10%
    S.council.cur = null; S.day = 30; S.rep = 200;
    councilDaily();
    const fadeOk = Math.abs(S.rep - 190) < 1e-9;
    S.rep = 80; councilDaily();
    const noFadeLow = S.rep === 80;
    // 日常預算縮緊：評鑑係數上限 1.35、基本額度上限 600；開辦期起點 380、前 20 天每天 +4、第 21 天後每天 +1
    const econOk = econRepFactor(300) === 1.35 && econDailyBudget(400, 100, NST0).base === 600 && econDailyBudget(1, 100, NST0).base === 380 && econDailyBudget(16, 100, NST0).base === 440 && econDailyBudget(41, 100, NST0).base === 480 &&
      // 制度內超勤費市府分擔 40%，局內只付 60%；補休不花錢
      Math.abs(hrOtLocal('full') - hrTotals().staff * hrOtPerDay() * HR_OT_RATE * HR_OT_DAYS * HR_OT.full.pay * 0.6) < 1e-6 && hrOtLocal('comp') === 0;
    const ok = badOk && htmlOk && promOk && answeredTwice && keptOk && lapseOk && rptOk && goodOk && spbOk && acctOk && fadeOk && noFadeLow && econOk;
    return { ok, badOk, htmlOk, promOk, answeredTwice, keptOk, lapseOk, rptOk, goodOk, spbOk, q1, acctOk, fadeOk, noFadeLow, econOk };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  r.toast = cards.some(
    (c) => /warn/.test(c.className) && c.children[0] && /議會質詢週報/.test(c.children[0].textContent),
  );
  r.ok = r.ok && r.toast;
  return r;
})();
check(
  '29. 議會質詢週報（表揚、三選一回應、逾期、承諾兌現／跳票）、特別預算、評鑑淡化、日常預算縮緊',
  councilCheck29.ok,
  councilCheck29,
);

// ============================================================
// 測試 30：追加案類（非緊急來電＋派遣員研判、酒醉路倒、高鐵／機場轉報待命、收容人戒護、鋰電池復燃、
//          救溺未尋獲轉岸際搜索＋提早結束議員關切、出勤車禍現場傷者與士氣）
// ============================================================
const newKindsCheck30 = (() => {
  const s30 = createAppSandbox({ seed: 7 });
  const stack = s30.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s30.run(`(() => {
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) { const ax = c[0] + d[0], ay = c[1] + d[1]; if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; } }
      if (cPos) break;
    }
    const mk = (k) => { const inc = makeInc(k, cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} }); return inc; };
    const ks = ['rant', 'szawake', 'fakesick', 'misdial', 'drunkdown', 'hsrmed', 'apmed', 'inmate', 'scrapfire', 'joss', 'shore', 'ucrash'];
    // 1) 資料完整：病況池對得到主訴、受理紀錄有地址、救護類有主訴
    const poolOk = ks.every((k) => (KIND[k].ccPool || []).every(([im]) => medIdxByImp(im) >= 0));
    const built = ks.map(mk);
    const logOk = built.every((inc) => inc.log.some((e) => e.addrLine));
    const ccOk = built.filter((inc) => KIND[inc.k].cls === '救護').every((inc) => inc.pm.cc !== undefined);
    const wOk = KIND.shore.freq === 0 && KIND.ucrash.freq === 0 && KIND.drunkdown.freq > 0 && POOL.airport[3].includes('apmed');
    // 2) 增聘派遣員協助研判
    S.cc.disp = 2;
    const hinted = mk('rant');
    const hintOk = hinted.log.some((e) => /派遣員協助研判/.test(e.s)) && !!hinted.pm.dispHint;
    // 3) 非緊急來電到場：改為簽署拒送，救護車不後送
    S.inc = [];
    const ns = mk('rant');
    ns.pm.ns = 1;
    const amb = S.units.find((u) => isAmb(u) && u.st === 'idle');
    amb.inc = ns.id; amb.st = 'go'; amb.x = ns.ax; amb.y = ns.ay;
    reindex();
    arrive(amb);
    const noTxOk = ns.pm.noTx === 1 && !ns.phs.includes('到院交接') && ns.nm === KIND.rant.n;
    release(ns, 1);
    const homeOk = amb.st !== 'hosp' && amb.st !== 'give';
    // 4) 回撥查證可確認失智長者無需救護（免派車）
    let cbClose = 0;
    for (let i = 0; i < 12; i++) { const m = mk('misdial'); m.pm.ns = 1; if (nsCallback(m).closePrank) cbClose++; }
    const cbOk = cbClose > 0 && cbClose < 12;
    // 5) 高鐵行控轉報只在高鐵站進線
    S.inc = [];
    const h = lmkSpawn('hsrmed', true);
    const hsrOk = !!(h && /高鐵/.test(h.lm || ''));
    // 6) 救溺未尋獲 → 結案後成立岸際搜索
    S.inc = []; S.xq = [];
    const dr = mk('drown');
    dr.pm.swept = 1;
    caseXClose(dr);
    const queued = S.xq.some((q) => q.k === 'shore');
    S.t += 5;
    caseXStep();
    const sh = S.inc.find((i) => i.k === 'shore');
    const shoreOk = queued && !!sh && sh.log.some((e) => /岸際搜索/.test(e.s));
    // 7) 提早結束岸際搜索：扣評鑑，中等機率議員關切
    const H = hazEnsure();
    let polHit = 0, repOk = true;
    for (let i = 0; i < 10; i++) {
      const q = mk('shore');
      const r0 = S.rep, p0 = H.rel.pol;
      shoreQuit(q);
      if (S.rep !== r0 - 6) repOk = false;
      if (H.rel.pol < p0) polHit++;
    }
    const quitOk = repOk && polHit > 0 && polHit < 10 && !S.inc.some((i) => i.k === 'shore' && i !== sh);
    // 8) 戰術畫面：溺者被沖出下游
    const tB = { vtot: 2 }, tx = { vic: 1, drift: 1 };
    const tw = mk('drown');
    caseXSwept(tw, tB, tx);
    const sweptOk = tw.pm.swept === 1 && tB.vtot === 1 && tx.vic === 0;
    // 9) 鋰電池復燃與出勤車禍傷者
    S.xq = [];
    for (let i = 0; i < 12; i++) { const f = mk('scrapfire'); caseXClose(f); }
    const relOk = S.xq.some((q) => q.k === 'scrapfire') && S.xq.length < 12;
    S.xq = [];
    const m0 = hrEnsure().morale;
    const cu = S.units.find((u) => !isBoat(u.code));
    for (let i = 0; i < 6; i++) caseXCrash(cu, true);
    const crashOk = S.xq.some((q) => q.k === 'ucrash' || q.k === 'rtc') && Math.abs(hrEnsure().morale - (m0 - 6)) < 1e-6;
    const ok = poolOk && logOk && ccOk && wOk && hintOk && noTxOk && homeOk && cbOk && hsrOk && shoreOk && quitOk && sweptOk && relOk && crashOk;
    return { ok, poolOk, logOk, ccOk, wOk, hintOk, noTxOk, homeOk, cbOk, cbClose, hsrOk, shoreOk, quitOk, polHit, sweptOk, relOk, crashOk, m0, m1: hrEnsure().morale, xq: S.xq.map((q) => q.k) };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  r.toast = cards.some((c) => c.children[0] && /議員關切/.test(c.children[0].textContent));
  r.ok = r.ok && r.toast;
  return r;
})();
check(
  '30. 追加案類：非緊急來電（派遣員研判、拒送不後送、回撥免派）、高鐵轉報、岸際搜索與議員關切、鋰電池復燃、出勤車禍',
  newKindsCheck30.ok,
  newKindsCheck30,
);

// 31. 語言不通報案（三方通譯）、學校集體食物中毒、強風招牌掉落、颱風路樹封路
const newKindsCheck31 = (() => {
  const s31 = createAppSandbox({ seed: 11 });
  return s31.run(`(() => {
    let cPos = null;
    for (const c of SPAWNC) {
      // 一般地區：避開觀光地標附近（那裡外語報案本來就多）
      if (!inCity(c[0], c[1]) || LMK.some((m) => Math.hypot(m.p[0] - c[0], m.p[1] - c[1]) < 9)) continue;
      for (const d of DIR) { const ax = c[0] + d[0], ay = c[1] + d[1]; if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; } }
      if (cPos) break;
    }
    const mk = (k, z) => makeInc(k, cPos.c, cPos.a, z || 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    // 1) 自然出現率：一般地區少、機場多；救護案嚴重度先遮住
    const emsK = Object.keys(KIND).filter((k) => KIND[k].cls === '救護' && !/^(ohca|doa|doacrime|birth)$/.test(k) && !KIND[k].call && !KIND[k].lmkOnly && !KIND[k].stby && !KIND[k].ns && !KIND[k].police);
    let nCity = 0, nAir = 0, first = null;
    for (let i = 0; i < 400; i++) {
      S.inc = [];
      const a = mk(emsK[i % emsK.length]);
      if (a.pm.lang) { nCity++; if (!first) first = a; }
      S.inc = [];
      if (mk(emsK[i % emsK.length], 'airport').pm.lang) nAir++;
    }
    const rateOk = nCity > 2 && nCity < 40 && nAir > nCity;
    // 2) 強制一件越南語救護案：紀錄是外語＋手機定位，護理師無法檢傷
    S.inc = [];
    S.cc.disp = 1;
    S.cc.nurse = 1; S.cc.nurseOn = 1;
    const ci = medIdxByImp('急性冠心症');
    const L1 = mk(emsK[0]);
    L1.pm.cc = ci >= 0 ? ci : L1.pm.cc; L1.pm.lang = { k: 'vi', who: '越南籍移工' }; L1.pm.unk = 1; L1.pm.alsH = 1; L1.pm.als = false; L1.nurseTriage = null;
    L1.log = mkLog(L1.k, KIND[L1.k], L1);
    caseXLog(L1, KIND[L1.k]);
    const logOk = L1.log.some((e) => e.addrLine) && L1.log.some((e) => /Cứu|Làm ơn/.test(e.s)) && L1.log.some((e) => /1955/.test(e.s));
    const triageBlk = evalNurseTriage(L1) === null;
    // 3) 轉接三方通譯：花時間、問出原話、嚴重度解開
    const left0 = L1.left;
    const m = langInterp(L1, false);
    const interpOk = !!m && L1.pm.langOk === 1 && L1.left === Math.max(1, left0 - 15) && L1.log.some((e) => /^（通譯）/.test(e.s)) && L1.pm.unk === 0 && L1.pm.als === true && langInterp(L1, false) === null;
    // 4) 派遣員士氣：倦怠一律轉接；普通會部分英語；高昂會大多數英語、部分日語；其他語言仍要通譯
    S.cc.disp = 1;
    const rate = (k, m) => {
      const L = LANG.find((x) => x.k === k);
      let n = 0;
      for (let i = 0; i < 400; i++) if (langSelf({ id: 5000 + i, t0: 0 }, L, m)) n++;
      return n / 400;
    };
    const R = { enLo: rate('en', 30), jaLo: rate('ja', 30), en: rate('en', 60), ja: rate('ja', 60), enHi: rate('en', 85), jaHi: rate('ja', 85), viHi: rate('vi', 85) };
    const moodOk = !R.enLo && !R.jaLo && R.en > 0.35 && R.en < 0.65 && !R.ja && R.enHi > 0.75 && R.enHi < 1 && R.jaHi > 0.3 && R.jaHi < 0.6 && !R.viHi;
    const self0 = langSelf;
    langSelf = () => true;
    const L2 = mk(emsK[1]);
    L2.pm.lang = { k: 'en', who: '外籍旅客' }; L2.pm.langOk = 0; L2.pm.unk = 1; L2.pm.alsH = 0;
    L2.log = mkLog(L2.k, KIND[L2.k], L2);
    caseXLog(L2, KIND[L2.k]);
    const left2 = L2.left;
    L2.pm.lang = { k: 'ja', who: '日本旅客' }; L2.pm.langOk = 0;
    const enLog = L2.log;
    caseXLog(L2, KIND[L2.k]);
    langSelf = self0;
    const enOk = moodOk && L2.pm.langOk === 1 && L2.left === left2 && enLog.some((e) => /直接以英語問案/.test(e.s)) && L2.log.some((e) => /日本語|消防です/.test(e.s));
    // 5) 沒通譯就到場：比手畫腳，危急者請求 ALS
    S.inc = [];
    const L3 = mk(emsK[0]);
    L3.pm.cc = ci >= 0 ? ci : L3.pm.cc; L3.pm.lang = { k: 'th', who: '泰國籍移工' }; L3.pm.langOk = 0; L3.pm.unk = 1; L3.pm.alsH = 1; L3.pm.als = false; L3.req = null;
    const amb = S.units.find((u) => isAmb(u) && u.st === 'idle' && !u.tp);
    amb.inc = L3.id; amb.st = 'go'; amb.x = L3.ax; amb.y = L3.ay;
    reindex();
    arrive(amb);
    const revOk = L3.pm.langRev === 1 && L3.pm.unk === 0 && !!L3.req && L3.req.als === 1;
    // 6) 學校集體食物中毒：只在學校、到場回報人數與檢傷
    S.inc = [];
    const sf = lmkSpawn('schoolfood', true);
    let sfOk = false;
    if (sf) {
      const a2 = S.units.find((u) => isAmb(u) && u.st === 'idle');
      a2.inc = sf.id; a2.st = 'go'; a2.x = sf.ax; a2.y = sf.ay;
      reindex();
      arrive(a2);
      sfOk = sf.pm.sfN >= 12 && sf.pm.sfN <= 35 && LMK.filter((m) => m.k === 'edu').every((m) => lmkKinds(m).includes('schoolfood'));
    }
    // 7) 強風招牌：拖太久會掉下來，部分砸傷路人
    S.inc = [];
    let hurt = 0, fell = 0;
    for (let i = 0; i < 16; i++) { const g = mk('signfall'); g.left = g.max * 0.5; }
    const ems0 = S.inc.map((g) => g.need.filter((x) => x.k === 'ems').length);
    caseXStep();
    S.inc.forEach((g, i) => { if (g.pm.fell) fell++; if (g.need.filter((x) => x.k === 'ems').length > ems0[i]) hurt++; });
    const signOk = fell === 16 && hurt > 0 && hurt < 16 && SDAY.typhoon.pool.some((p) => p[0] === 'signfall');
    // 8) 路樹倒塌封路：處理完才恢復車速
    S.inc = []; S.blk = {};
    const tr = mk('tree');
    const tks = Object.keys(S.blk).filter((k) => S.blk[k] === tr.id).map(Number);
    const slowOk = tks.length > 0 && cxRoadSlow(tks[0]) === 0.3;
    S.inc = [];
    const clearOk = cxRoadSlow(tks[0]) === 1 && S.blk[tks[0]] === undefined;
    const ok = rateOk && logOk && triageBlk && interpOk && enOk && revOk && sfOk && signOk && slowOk && clearOk;
    return { ok, nCity, nAir, rateOk, logOk, triageBlk, interpOk, enOk, R, revOk, sfOk, sfN: sf && sf.pm.sfN, signOk, fell, hurt, slowOk, clearOk };
  })()`);
})();
check(
  '31. 語言不通報案（三方通譯／英語問案／到場比手畫腳）、學校集體食物中毒、強風招牌掉落、颱風路樹封路',
  newKindsCheck31.ok,
  newKindsCheck31,
);
