// 互動回歸測試 32～46：因公傷亡、士氣、勤休、任期、分階段開放、協作、警車閃燈、工作犬、供水、車禍救助、道路模式
'use strict';

const { check, createAppSandbox } = require('./harness');

// 32. 因公受傷／因公死亡／因公殉職、EMT-P 養成難度與士氣、捐贈看民意
const lodEmsCheck32 = (() => {
  const s32 = createAppSandbox({ seed: 13 });
  return s32.run(`(() => {
    // 1) 職災分類：火場、救助、救生、救護（暴力案另計）
    const catOk = lodRiskCat({ k: 'mfire' }) === 'fire' && lodRiskCat({ k: 'swift' }) === 'water' && lodRiskCat({ k: 'shore' }) === 'water' &&
      lodRiskCat({ k: 'ems' }) === 'ems' && lodRiskCat({ k: 'brawl' }) === 'emsViol' && lodRiskCat({ k: 'psych' }) === 'emsViol';
    // 2) 三類傷亡立案：撫卹殉職 > 因公死亡 > 受傷；受傷車組報停
    const L = lodEnsure();
    const u = S.units.find((x) => x.st === 'idle' && !isAmb(x));
    const rep0 = S.rep;
    const cI = lodRiskHit(null, u, 'injury', '搬運病患下樓時腰部扭傷');
    const injOk = cI.kind === 'injury' && u.st === 'oos' && u.oosT > 100;
    const u2 = S.units.find((x) => x.st === 'idle' && !isAmb(x));
    const cD = lodRiskHit(null, u2, 'death', '出勤途中發生交通事故');
    const u3 = S.units.find((x) => x.st === 'idle' && !isAmb(x));
    const cL = lodRiskHit(null, u3, 'lodd', '下水救援時遭急流捲入殉職');
    const killOk = cD.kind === 'death' && cL.kind === 'lodd' && cL.baseComp > cD.baseComp && cD.baseComp > cI.baseComp &&
      L.tot.death === 1 && L.tot.lodd === 1 && S.rep === rep0 - 16;
    // 3) 因公死亡走完調查與裁示（撫卹選項）
    lodStartInv(cD.id, 'int');
    S.day += 1;
    lodDaily();
    const repOk = cD.st === 'report' && cD.report.opts.some((o) => /撫卹/.test(o.n)) && /因公死亡/.test(cD.report.summary);
    // 4) 風險倍率：士氣低落與過勞會放大
    const H = hrEnsure();
    const fi = { k: 'mfire', need: [{ n: 4 }] };
    H.morale = 80;
    const mHi = lodRiskMult(fi, 'fire', u);
    H.morale = 30;
    const mLo = lodRiskMult(fi, 'fire', u);
    const multOk = mLo > mHi * 1.3;
    // 5) 出勤嚴重車禍：約三成受傷、少數因公死亡
    let crashN = 0;
    const tot0 = L.tot.inj + L.tot.death;
    for (let i = 0; i < 300; i++) { const v = S.units[i % S.units.length]; v.st = 'go'; if (lodRiskCrash(v, true)) crashN++; v.st = 'idle'; }
    const crashOk = crashN > 60 && crashN < 150 && L.tot.inj + L.tot.death - tot0 === crashN && lodRiskCrash(u, false) === null;
    // 6) EMT-P 養成：最高訓練、士氣 80，30 天仍到不了 80；120 天才到頂尖（≥88）
    S.money = 1e7;
    const P = emsSkillEnsure();
    P.train = 4; P.skill = 50; H.morale = 80;
    for (let d = 0; d < 30; d++) emsSkillDaily();
    const sk30 = P.skill;
    for (let d = 0; d < 90; d++) emsSkillDaily();
    const sk120 = P.skill;
    // 同樣 30 天，士氣 50 進步慢很多，且上限 86
    P.skill = 50; H.morale = 50;
    for (let d = 0; d < 30; d++) emsSkillDaily();
    const sk30lo = P.skill;
    const capLo = emsSkillTarget() <= EMS_SKILL_TOP;
    const skillOk = sk30 > 65 && sk30 < 80 && sk120 >= 88 && sk30lo < sk30 - 8 && capLo;
    // 7) 跨縣市調動：士氣低出 > 入、走的是有能力的人；士氣高入 > 出、高分調入（含 EMT-P）
    const tpSum = () => S.tp.reduce((a, b) => a + (b || 0), 0);
    const xfRun = (m, days) => {
      let o = 0, i = 0, ot = 0, it = 0;
      for (let d = 0; d < days; d++) {
        H.morale = m;
        const r = hrXferDaily(H, hrTotals());
        o += r.out; i += r.in; ot += r.outTp; it += r.inTp;
      }
      return { o, i, ot, it };
    };
    hrXfEnsure(H);
    H.q = 60;
    for (const s of H.st) if (s) s.staff = Math.max(3, s.auth - 2);
    const tpLo0 = tpSum();
    const lo = xfRun(25, 10);
    const qLo = H.q;
    const loOk = lo.o > lo.i * 3 && lo.o >= 10 && qLo < 58.5 && tpSum() === tpLo0 - lo.ot;
    const tpHi0 = tpSum(), sk0 = emsSkillEnsure().skill;
    const hi = xfRun(85, 10);
    const hiOk = hi.i > hi.o * 3 && H.q > qLo + 1.5 && hi.it > 0 && tpSum() === tpHi0 + hi.it - hi.ot && emsSkillEnsure().skill > sk0;
    H.morale = 60;
    const R60 = hrXfRates(60);
    const eqOk = R60.out === R60.in && hrXfInQ(85) > hrXfInQ(40);
    const xfOk = loOk && hiOk && eqOk;
    H.morale = 80;
    // 8) 捐贈觸發率看民意
    const pe = pubEnsure();
    pe.v = 40; const dLo = econDonChance();
    pe.v = 90; const dHi = econDonChance();
    pe.v = 60; const dMid = econDonChance();
    S.rep = 300; const dRep = econDonChance();
    const donOk = dLo < 0.05 && dHi >= 0.74 && dMid > dLo && dMid < dHi && dRep === dMid;
    const ok = catOk && injOk && killOk && repOk && multOk && crashOk && skillOk && xfOk && donOk;
    return { ok, catOk, injOk, killOk, repOk, multOk, mHi, mLo, crashOk, crashN, skillOk, sk30, sk120, sk30lo, capLo, xfOk, lo, hi, qLo, q: H.q, loOk, hiOk, eqOk, donOk, dLo, dMid, dHi };
  })()`);
})();
check(
  '32. 因公受傷／因公死亡／因公殉職（戰略職災、車禍、撫卹）、EMT-P 養成難度與士氣積極度、跨縣市調動與素質、捐贈看民意',
  lodEmsCheck32.ok,
  lodEmsCheck32,
);

// 33) 士氣外化：低士氣倦怠行為（民意下降、負評）、高士氣暖心舉動（民意上升、好評）、為保護民眾受傷、駕駛穩定度
const moodCheck33 = (() => {
  const s33 = createAppSandbox({ seed: 21 });
  return s33.run(`(() => {
    const H = hrEnsure();
    const pe = pubEnsure();
    const pLo = hrMoodP(25), pMid = hrMoodP(60), pHi = hrMoodP(92);
    const pOk = pLo[0] > 0.2 && pLo[1] === 0 && pMid[0] === 0 && pMid[1] === 0 && pHi[1] > 0.2 && pHi[0] === 0;
    const run = (m, k, n, base) => {
      H.morale = m;
      const cnt = {};
      let neg = 0, pos = 0;
      for (let i = 0; i < n; i++) {
        S.t += 1;
        const r = hrMoodClose({ id: base + i, k, nm: '測試', addr: '中山路' + i + '號', pm: {}, left: 50, max: 100 });
        if (!r) continue;
        cnt[r.k] = (cnt[r.k] || 0) + 1;
        if (r.pos) pos++; else neg++;
      }
      return { cnt, neg, pos };
    };
    // 低士氣：倦怠外化，民意下降，社群出現負評
    opinionReset();
    pe.v = 60;
    const lo = run(25, 'ems', 300, 91000);
    const pubLo = pe.v;
    const cmLo = opinionComments();
    const loCmt = cmLo.find((c) => c.mood === 'neg' && !c.text.includes('{a}'));
    const loOk = lo.neg > 40 && lo.pos === 0 && Object.keys(lo.cnt).length >= 6 && lo.cnt.cold > 0 && !lo.cnt.mess && pubLo < 55 && Boolean(loCmt);
    // 非救護案不會出現「對病患家屬冷漠」
    const loFire = run(25, 'mfire', 200, 92000);
    const fireNoCold = !loFire.cnt.cold && !loFire.cnt.rough && !loFire.cnt.mock && loFire.cnt.mess > 0 && loFire.neg > 20;
    // 高士氣：暖心舉動，民意上升，社群出現好評
    opinionReset();
    pe.v = 60;
    const hi = run(92, 'ems', 300, 93000);
    const pubHi = pe.v;
    const cmHi = opinionComments();
    const hiCmt = cmHi.find((c) => c.mood === 'pos' && !c.text.includes('{a}'));
    const hiOk = hi.pos > 40 && hi.neg === 0 && Object.keys(hi.cnt).length >= 6 && !hi.cnt.pet && pubHi > 65 && Boolean(hiCmt);
    const catchRun = run(92, 'psych', 200, 94000);
    const catchOk = catchRun.cnt.catch > catchRun.pos * 0.4 && catchRun.pos > 20;
    // 危機案倦怠時會說教；語言不通案熱忱時會用翻譯 App 安撫
    const lecRun = run(25, 'psych', 200, 94500);
    const langRun = (() => {
      H.morale = 92;
      let tr = 0;
      for (let i = 0; i < 200; i++) {
        const r = hrMoodClose({ id: 94800 + i, k: 'ems', nm: '測試', addr: '五福路', pm: { lang: { k: 'en' } } });
        if (r && r.k === 'translate') tr++;
      }
      return tr;
    })();
    const specialOk = lecRun.cnt.lecture > 10 && langRun > 10;
    // 中間士氣：沒有外化行為
    const mid = run(60, 'ems', 300, 95000);
    const midOk = mid.neg === 0 && mid.pos === 0;
    // 人事紀錄結算後歸零
    // 人事室不逐件記錄（局裡只能從網路輿論察覺）
    const takeOk = !('mood' in H) && typeof hrMoodTake === 'undefined';
    // 為保護民眾受傷：高士氣才有、民意上升、社群聲援
    opinionReset();
    H.morale = 92;
    pe.v = 60;
    let guardN = 0;
    for (let i = 0; i < 200; i++) if (hrMoodGuard({ id: 96000 + i, addr: '自由路' + i + '號' }, 'emsViol')) guardN++;
    const guardCmt = opinionComments().some((c) => c.mood === 'pos' && /集氣|擋在|受傷/.test(c.text));
    H.morale = 60;
    let guardMid = 0;
    for (let i = 0; i < 200; i++) if (hrMoodGuard({ id: 97000 + i, addr: '自由路' + i + '號' }, 'emsViol')) guardMid++;
    const guardOk = guardN > 50 && guardMid === 0 && pe.v > 60 && guardCmt;
    // 駕駛：低士氣車禍風險上升、高士氣下降
    H.morale = 30; const cLo = hrCrashMult();
    H.morale = 60; const cMid = hrCrashMult();
    H.morale = 92; const cHi = hrCrashMult();
    const crashOk = cLo > cMid && cHi < cMid && cHi >= cMid * 0.8 - 1e-9;
    const ok = pOk && loOk && fireNoCold && hiOk && catchOk && specialOk && midOk && takeOk && guardOk && crashOk;
    return { ok, pOk, loOk, lo, pubLo, fireNoCold, hiOk, hi, pubHi, catchOk, specialOk, lec: lecRun.cnt.lecture, langRun, midOk, takeOk, guardOk, guardN, guardMid, crashOk, cLo, cMid, cHi };
  })()`);
})();
check(
  '33. 士氣外化：低士氣倦怠（開車忽快忽慢、出氣、碎碎念、冷漠）與高士氣暖心（同理、接住人、為保護民眾受傷）反映在民意與網路評論',
  moodCheck33.ok,
  moodCheck33,
);

// 34) 勤一休一 20/4 為實務常態（超勤領滿士氣最高）；派遣員士氣影響應答語氣與自動派遣策略
const ccMoodCheck34 = (() => {
  const s34 = createAppSandbox({ seed: 22 });
  return s34.run(`(() => {
    const H = hrEnsure();
    // 1) 勤休：開局 20/4，勤一休一 20/4＋全額超勤的士氣目標最高
    const tgt = (rot, rest, ot) => { H.rot = rot; H.rest = rest; H.ot = ot; return hrMoraleTarget().t; };
    const t14 = tgt('d1', 4, 'full'), t18 = tgt('d1', 8, 'full'), t24 = tgt('d2', 4, 'full'), t28 = tgt('d2', 8, 'full'), t14c = tgt('d1', 4, 'comp');
    tgt('d1', 4, 'full');
    const restOk = S.hr.rest === 4 && t14 >= 76 && t14 > t18 + 8 && t14 > t24 + 10 && t14 > t28 && t14 > t14c + 10;
    // 2) 派遣員士氣分級、進線壓力
    S.inc = [];
    H.morale = 30; const tBurn = ccMoodTier();
    H.morale = 60; const tStd = ccMoodTier();
    H.morale = 80; const tWarm = ccMoodTier();
    for (let i = 0; i < 12; i++) S.inc.push({ id: 99000 + i, k: 'ems', pm: {}, log: [], t0: S.t });
    const loadPen = ccLoadPen();
    const tLoaded = ccMoodTier();
    S.inc = [];
    const tierOk = tBurn === 'burn' && tStd === 'std' && tWarm === 'warm' && loadPen >= 10 && tLoaded === 'std';
    // 3) 派遣策略
    const f3 = { calls: 3 }, f5 = { calls: 5 };
    const lvOk = ccFireLv(f3, 30) === 1 && ccFireLv(f5, 30) === 1 && ccFireLv(f3, 60) === 1 && ccFireLv(f5, 60) === 2 && ccFireLv(f3, 80) === 2;
    const paceOk = ccPaceMult(30) > 1.3 && ccPaceMult(60) === 1 && ccPaceMult(80) < 1;
    const fresh = { t0: S.t };
    const notifyOk = !ccNotifyReady(fresh, 30) && ccNotifyReady(fresh, 60) && ccNotifyReady({ t0: S.t - 30 }, 30) && !ccRefillOk(30) && ccRefillOk(80);
    // 4) 應答語氣：倦怠冷淡（扣民意、負評），熱忱安撫（加民意、好評）
    const pe = pubEnsure();
    const toneRun = (m, base) => {
      H.morale = m; pe.v = 60; opinionReset();
      let n = 0;
      for (let i = 0; i < 200; i++) {
        S.t += 1;
        const inc = { id: base + i, k: 'ems', addr: '中正路' + i + '號', pm: {}, log: [{ w: '台', s: '119', t: 0 }], t0: S.t };
        if (ccMoodLog(inc)) n++;
      }
      return { n, pub: pe.v, cm: opinionComments() };
    };
    const lo = toneRun(25, 99100);
    const hi = toneRun(85, 99400);
    const mid = toneRun(60, 99700);
    const toneOk = lo.n > 70 && lo.pub < 60 && lo.cm.some((c) => c.mood === 'neg' && /119|派遣員|報案/.test(c.text)) &&
      hi.n > 50 && hi.pub > 60 && hi.cm.some((c) => c.mood === 'pos' && /派遣員|119/.test(c.text)) && mid.n === 0;
    const replyOk = ccNoteReply('第一分隊', 30).length < ccNoteReply('第一分隊', 60).length && /辛苦/.test(ccNoteReply('第一分隊', 80));
    // 5) DA-CPR：熱忱比倦怠更容易說服報案人
    const daRun = (m) => {
      H.morale = m;
      let ok = 0;
      for (let i = 0; i < 400; i++) if (emsDaCpr({ t0: S.t, log: [], pm: { ohca: 1 } }, '')) ok++;
      return ok / 400;
    };
    const daLo = daRun(25), daHi = daRun(85);
    const daOk = daHi - daLo > 0.15;
    H.morale = 70;
    const ok = restOk && tierOk && lvOk && paceOk && notifyOk && toneOk && replyOk && daOk;
    return { ok, restOk, t14, t18, t24, t28, t14c, tierOk, loadPen, lvOk, paceOk, notifyOk, toneOk, lo: { n: lo.n, pub: lo.pub }, hi: { n: hi.n, pub: hi.pub }, midN: mid.n, replyOk, daOk, daLo, daHi };
  })()`);
})();
check(
  '34. 勤一休一 20/4 實務常態（超勤領滿士氣最高）；派遣員士氣影響應答語氣、DA-CPR 說服力與自動派遣策略',
  ccMoodCheck34.ok,
  ccMoodCheck34,
);

// 35) 局長任期制：年度施政目標、年終考核（用多少編多少、結餘繳回）、議會凍結與員額刪減、續聘／未續聘
const termCheck35 = (() => {
  const s35 = createAppSandbox({ seed: 23 });
  return s35.run(`(() => {
    S.day = 1;
    const T = termEnsure();
    const M = TERM_MAYORS[T.mayor];
    const gs0 = termGoalState(T);
    const pickOk = gs0.length === 3 && T.y.goals[0] === M.pref && new Set(T.y.goals).size === 3 && termDaysLeft(T) === TERM_YR - 1;
    const rel = hazEnsure().rel;
    const yearEnd = (setup) => {
      S.day = T.y.d0 + TERM_YR;
      setup();
      return termReview(T);
    };
    // 1) 囤錢：收入高、幾乎沒支出 → 執行率低、結餘繳回、明年預算縮編
    rel.pol = 50;
    S.cc.disp = 2;
    const r1 = yearEnd(() => {
      T.y.acct0 = {};
      S.acct = { days: [], tot: { budget: 12000, veh: -1500 } };
      S.money = 30000;
    });
    const hoardOk = r1.exec < 20 && r1.ret > 5000 && S.money < 30000 && T.budMul < 1 && !r1.cut && T.yr === 2;
    const mulLow = T.budMul;
    // 2) 用在刀口上：執行率 100% → 明年預算回升
    const r2 = yearEnd(() => {
      T.y.acct0 = {};
      S.acct = { days: [], tot: { budget: 12000, veh: -9000, maint: -3000 } };
      S.money = 1000;
    });
    const spendOk = r2.exec >= 100 && r2.ret === 0 && T.budMul > mulLow + 0.15;
    // 3) 年度預算係數反映在每日公務預算
    T.budMul = 0.8;
    const g08 = econDailyBudget(5, 100, S.nst);
    T.budMul = 1;
    const g10 = econDailyBudget(5, 100, S.nst);
    const budOk = g08.yrFac === 0.8 && g08.gross < g10.gross && g10.bld === S.nst * ECON.bldUpkeep && g10.net === g10.gross - g10.upkeep - g10.bld;
    // 4) 議會關係過低：特別預算凍結、年終刪減員額
    S.rep = 200;
    rel.pol = 10;
    const q = spbQuote();
    const freezeOk = !q.ok && /凍結/.test(q.why);
    const r3 = yearEnd(() => {
      rel.pol = 10;
      S.money = 0;
    });
    const cutOk = /派遣員/.test(r3.cut) && S.cc.disp === 1 && T.yr === 4;
    rel.pol = 50;
    // 5) 第 4 年度：累計達成太少 → 未續聘、遊戲結束
    const snap = JSON.stringify(T);
    T.met = 0;
    pubEnsure().v = 40;
    const r4 = yearEnd(() => {});
    const outOk = r4.end === 'out' && S.over === true && !!T.out && /未續聘/.test(termOverTitle()) && /任期/.test(msg);
    // 6) 累計達成夠多 → 換新市長續聘，任期重新起算
    S.term = JSON.parse(snap);
    S.over = false;
    const T2 = S.term;
    T2.met = 12;
    const oldMayor = T2.mayor;
    S.day = T2.y.d0 + TERM_YR;
    termDaily();
    const stayOk = T2.n === 2 && T2.yr === 1 && T2.met === 0 && T2.mayor !== oldMayor && !S.over && T2.y.goals[0] === TERM_MAYORS[T2.mayor].pref;
    // 7) 秘書室介面與主秘提醒
    S.day = T2.y.d0 + TERM_YR - 2;
    pubEnsure().v = 0;
    rel.pol = 0;
    const html = hqTermHTML();
    const hint = termChiefHint();
    const uiOk = /施政目標/.test(html) && /年度預算係數/.test(html) && /考核/.test(hint) && /年度考核/.test(secChiefSay().h);
    const ok = pickOk && hoardOk && spendOk && budOk && freezeOk && cutOk && outOk && stayOk && uiOk;
    return { ok, pickOk, hoardOk, r1: { exec: r1.exec, ret: r1.ret, mul: r1.mul }, spendOk, r2: { exec: r2.exec, mul: r2.mul }, budOk, freezeOk, cutOk, outOk, stayOk, uiOk, hint };
  })()`);
})();
check(
  '35. 局長任期制：年度施政目標、年終考核（用多少編多少、結餘繳回）、議會關係過低凍結特別預算與刪減員額、續聘／未續聘',
  termCheck35.ok,
  termCheck35,
);

// 36) 分階段開放：局本部科室依天數分四階段開放、有待辦提前開放、可提前或全部開放；只影響介面
const stageCheck36 = (() => {
  const s36 = createAppSandbox({ seed: 24 });
  return s36.run(`(() => {
    const testAll = stageLv() === STAGES.length;
    stageSetAll(false);
    S.day = 1;
    const lv1 = stageLv();
    const lock1 = !stageLocked('cc') && !stageLocked('sec') && stageLocked('acct') && stageLocked('hr') && stageLocked('ems') && stageLocked('civil');
    hqTab = 'ems';
    const html1 = hqHTML();
    const pageOk = /🔒/.test(html1) && /提前開放第 3 階段/.test(html1) && /全部開放/.test(html1);
    const chief1 = /歡迎上任/.test(secChiefSay().h);
    const guideStep = GUIDE_STEPS.find((g) => /預立醫囑/.test(g.t));
    const guideOk = !!guideStep && guideStep.done();
    S.day = 6;
    stageDaily();
    const lv2 = stageLv();
    const lock2 = !stageLocked('acct') && !stageLocked('mgmt') && !stageLocked('rescue') && !stageLocked('insp') && stageLocked('ems') && S.stageSeen === 2;
    const chief2 = /第 2 階段/.test(secChiefSay().h);
    // 有待辦的科室提前開放，待辦處理完也不再鎖回去
    S.fi = S.fi || {};
    S.fi.cases = S.fi.cases || [];
    const fc = { st: 'open' };
    S.fi.cases.push(fc);
    const early = !stageLocked('prev') && !!(S.stageOpen && S.stageOpen.prev);
    S.fi.cases.splice(S.fi.cases.indexOf(fc), 1);
    const stays = !stageLocked('prev') && stageLocked('civil');
    // 提前開放第 3 階段
    stageAct('3');
    const up3 = stageLv() === 3 && !stageLocked('ems') && stageLocked('civil');
    S.day = 31;
    const lv4 = stageLv() === 4 && !stageLocked('civil');
    // 全部開放（存在瀏覽器）
    S.day = 1;
    S.stageUp = 0;
    S.stageOpen = {};
    stageAct('all');
    const allOk = stageLv() === 4 && !stageLocked('civil') && localStorage.getItem('hcfb.stage') === 'all' && /改回分階段/.test(stageSecHTML());
    const ok = testAll && lv1 === 1 && lock1 && pageOk && chief1 && guideOk && lv2 === 2 && lock2 && chief2 && early && stays && up3 && lv4 && allOk;
    return { ok, testAll, lv1, lock1, pageOk, chief1, guideOk, lv2, lock2, chief2, early, stays, up3, lv4, allOk };
  })()`);
})();
check('36. 分階段開放：局本部依天數分四階段開放、有待辦提前開放、可提前或全部開放', stageCheck36.ok, stageCheck36);

// 37) 外部協作默契：合作累積（每日上限、越熟越慢）、久未合作生疏、聯合演練、默契影響警方到場／斷電／交接時間
const syncCheck37 = (() => {
  const s37 = createAppSandbox({ seed: 25 });
  return s37.run(`(() => {
    S.sync = null;
    const Y = syncEnsure();
    const startOk = Object.keys(SYNC_AG).join() === 'pol,er' && Object.keys(SYNC_AG).every((k) => Y[k].v === SYNC_START) && syncMult('pol') === 1 && Math.abs(syncErMult() - 1) < 1e-9;
    // 1) 實際合作累積，每天有上限
    for (let i = 0; i < 50; i++) syncOp('pol');
    const capOk = Math.abs(Y.pol.v - (SYNC_START + SYNC_DAY_CAP)) < 0.01 && syncMult('pol') < 1;
    S.day += 1;
    syncOp('pol');
    const nextDay = Y.pol.v > SYNC_START + SYNC_DAY_CAP;
    // 2) 久未合作生疏，但不低於下限
    const v0 = Y.er.v;
    S.day += 5;
    syncDaily();
    const decayOk = Y.er.v < v0;
    Y.er.v = SYNC_FLOOR;
    syncDaily();
    const floorOk = Y.er.v === SYNC_FLOOR && syncErMult() > 1;
    // 3) 聯合演練：花錢、冷卻
    S.money = 5000;
    const m0 = S.money, e0 = Y.er.v;
    const d1 = syncDrill('er');
    const d2 = syncDrill('er');
    const drillOk = d1 && !d2 && Y.er.v === e0 + SYNC_DRILL.gain && S.money === m0 - SYNC_AG.er.cost && /天後/.test(syncDrillQuote('er').why) && !syncDrill('tpc');
    // 3b) 其他單位只分三級：第一個月普通、常合作變熟悉、一個月沒合作變生疏；舊存檔的默契值自動換掉
    S.sync.tpc = { v: 80, day: 1, got: 0, drill: -99 };
    const lvs = [syncLv('tpc')];
    for (let i = 0; i < SYNC_LV_HI; i++) { S.day++; syncOp('tpc'); syncOp('tpc'); }
    lvs.push(syncLv('tpc'));
    const mHi = syncMult('tpc');
    S.day += SYNC_LV_DAYS; syncDaily();
    lvs.push(syncLv('tpc'));
    const lvOk = lvs.join() === '1,2,0' && mHi === 0.9 && syncMult('tpc') === 1.1 && /窗口/.test(syncNote('tpc')) && S.sync.tpc.ds.length === 0;
    // 4) 默契影響警方到場預估
    const polT = (v) => {
      Y.pol.v = v;
      rngSeed(77);
      const inc = { id: 99901, k: 'fire', pol: 0, log: [], t0: S.t, pm: {} };
      callPol(inc);
      return { t: inc.polT, log: inc.log.map((l) => l.s).join('|') };
    };
    const lo = polT(10), hi = polT(95);
    const polOk = lo.t > hi.t * 1.4 && /窗口/.test(lo.log) && !/窗口/.test(hi.log);
    // 5) 到院交接
    Y.er.v = 0;
    const er0 = syncErMult();
    Y.er.v = 100;
    const er1 = syncErMult();
    const erOk = er0 > 1.1 && er1 < 0.9;
    // 6) 介面
    const html = syncHTML();
    const uiOk = /外部協作默契/.test(html) && /聯合演練/.test(html) && /毒化災應變隊/.test(html) && /各急診/.test(html) && /不熟|流程/.test(html);
    const ok = startOk && capOk && nextDay && decayOk && floorOk && drillOk && lvOk && (html.match(/data-syncdrill/g) || []).length === 2 && polOk && erOk && uiOk;
    return { ok, startOk, capOk, nextDay, decayOk, floorOk, drillOk, lvs, lvOk, polOk, lo, hi: hi.t, erOk, er0, er1, uiOk };
  })()`);
})();
check(
  '37. 外部協作默契：合作累積、久未合作生疏、聯合演練，默契影響警方到場、斷電、到院交接（低默契＝較慢，不是不配合）',
  syncCheck37.ok,
  syncCheck37,
);

// 38) 警車閃燈模式多樣化＋SUV 型警車
const polCarCheck38 = (() => {
  const s38 = createAppSandbox({ seed: 26 });
  return s38.run(`(() => {
    const modes = new Set();
    for (let id = 0; id < 20; id++) modes.add(polFlashMode(id, false));
    const parked = new Set();
    for (let id = 0; id < 20; id++) parked.add(polFlashMode(id, true));
    const modeOk = modes.size >= 5 && parked.has('cruise') && !modes.has('cruise');
    const frameOk = Object.keys(POL_FLASH).every((k) => POL_FLASH[k][2].every((f) => f.length === 4));
    // 每種模式在一個週期內都有亮有滅，且不同模式的亮滅序列不同
    const sig = {};
    const varyOk = Object.keys(POL_FLASH).every((k) => {
      const seen = new Set();
      for (let i = 0; i < 40; i++) seen.add(tacPolFlashSegs(k, i * 0.031).join(''));
      sig[k] = [...seen].sort().join(',');
      return seen.size >= 2;
    });
    const distinct = new Set(Object.values(sig)).size === Object.keys(POL_FLASH).length;
    // SUV 與轎車都能繪製（含停車警戒的尾門爆閃）
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d');
    let drawOk = true;
    try {
      for (const v of ['sedan', 'suv']) for (const b of [0, 1]) tacRtfCar(g, 'patrol', 60, 24, 0, 0, 5, 0, v, b);
      tacRtfCar(g, 'patrol', 60, 24, 0, 0, 2, 0);
      for (const v of ['police', 'cib', undefined]) for (const d of [0, 1]) tacRtfCar(g, 'swat', 70, 26, 0, d, 3, 0, v, 0);
    } catch (e) {
      drawOk = String(e);
    }
    const livOk = tacPolVanLivery(1) !== tacPolVanLivery(2) && tacPolVanLivery(1, 'police') === 'police' && tacPolVanLivery(2, 'cib') === 'cib';
    const ok = modeOk && frameOk && varyOk && distinct && drawOk === true && livOk;
    return { ok, modes: [...modes], modeOk, frameOk, varyOk, distinct, drawOk, livOk };
  })()`);
})();
check(
  '38. 警車閃燈模式多樣化（紅藍交替、四連閃、左右雙閃、掃描、同閃、停車巡邏警戒）＋SUV 型警車＋霹靂小組廂型車兩種塗裝',
  polCarCheck38.ok,
  polCarCheck38,
);

// 39) 工作犬俯視圖：特搜搜救犬（瓦礫嗅聞、趴下吠叫示警）＋警犬隊偵爆犬（防爆現場二次爆裂物搜索）
const k9Check39 = (() => {
  const s39 = createAppSandbox({ seed: 27 });
  return s39.run(`(() => {
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d');
    let drawOk = true;
    try {
      for (const kind of ['sar', 'eod'])
        for (const pose of ['', 'sniff', 'sit', 'down']) tacK9Dog(g, 5, { kind, pose, step: 0.5, t: 1, bark: pose === 'down' });
      tacK9EodTeam(g, [50, 50], 0.4, 1);
      tacK9EodTeam(g, [50, 50], 1, 1);
    } catch (e) {
      drawOk = String(e);
    }
    // 搜救犬：生命探測中在目標周圍嗅聞、進度過八成趴下吠叫；平時隨隊坐在身側
    const sn = tacK9SarPos([0, 0], 0, [100, 100], 5, 1, 0.3, false, 0);
    const al = tacK9SarPos([0, 0], 0, [100, 100], 5, 1, 0.9, false, 0);
    const hl = tacK9SarPos([0, 0], 0, null, 5, 1, null, false, 0);
    const posOk =
      sn.pose === 'sniff' && Math.hypot(sn.x - 100, sn.y - 100) <= 16 && al.pose === 'down' && al.bark && hl.pose === 'sit' && Math.hypot(hl.x, hl.y) < 15;
    // 只有特搜帶犬，且只在瓦礫／山搜現場；火場室內不帶
    const Bf = { W: 1, cells: [{ f: 0, c: 0, rub: 0 }], sq: [] }, Br = { W: 1, cells: [{ f: 0, c: 0, rub: 1 }], sq: [] };
    const onOk =
      tacK9SarOn(Br, { usar: 1, f: 0, c: 0, task: 'idle' }) &&
      !tacK9SarOn(Bf, { usar: 1, f: 0, c: 0, task: 'attack' }) &&
      !tacK9SarOn(Br, { ty: 'resc', f: 0, c: 0, task: 'idle' }) &&
      tacK9SarOn({ sar: {}, cells: [], sq: [] }, { usar: 1, f: -1, c: 0 });
    // 防爆現場：警方到場後偵爆犬搜索二次爆裂物，約 16 秒完成並回報
    const inc = { id: 99039, pol: 2, polT: 0, tac: 1, log: [], rl: [], u: [] };
    const B = { eod: { c: 0, found: 1, disarm: 0, disarmed: 0, polCall: 0, warnT: 0 }, cells: [], sq: [], zone: 1, ev: [] };
    let stepOk = true;
    try {
      for (let i = 0; i < 20; i++) tacComplexStep(inc, B, 1);
    } catch (e) {
      stepOk = String(e);
    }
    const sweepOk = B.eod.k9 === 1 && B.eod.disarm > 0.5;
    const ok = drawOk === true && posOk && onOk && stepOk === true && sweepOk;
    return { ok, drawOk, posOk, onOk, stepOk, sweepOk, k9: B.eod.k9, disarm: B.eod.disarm };
  })()`);
})();
check('39. 工作犬俯視圖：特搜搜救犬嗅聞示警＋警犬隊偵爆犬搜索二次爆裂物', k9Check39.ok, k9Check39);

// 40) 供水計畫：戰略與戰術共用 inc.wsp；中繼台數、供水管線流量、管網分流與 lineCap 依 A3 水力公式
const wspCheck40 = (() => {
  const s40 = createAppSandbox({ seed: 40 });
  return s40.run(`(() => {
    const oldRoles = (inc, pumps) => {
      const near = (l) => l.slice().sort((a, b) => Math.hypot(a.x - inc.x, a.y - inc.y) - Math.hypot(b.x - inc.x, b.y - inc.y));
      if (inc.tender || inc.shuttle) return { sup: [], atk: near(pumps) };
      const n = 1 + inc.relay;
      return { sup: pumps.slice(0, n), atk: near(pumps.length > n ? pumps.slice(n) : pumps) };
    };
    // A3 中繼台數：雙線 65 mm、每台幫浦車克服 9 kgf/cm²；與原本「每 6 格一台」只差在 13 格（原本 2 台、現在 1 台）
    const relayTbl = [], diff = [];
    for (let d = 0; d <= 18; d++) {
      const r = wspRelayNeed(wspM(d)), old = Math.max(0, Math.ceil(d / 6) - 1);
      relayTbl.push(r);
      if (r !== old) diff.push(d);
    }
    const relayOk = diff.length === 1 && diff[0] === 13 && relayTbl[6] === 0 && relayTbl[7] === 1 && relayTbl[14] === 2;
    // 供水管線流量上限：越長越少、多一台中繼就回升
    const capOk =
      wspChainCap(70, 1) > wspChainCap(140, 1) &&
      wspChainCap(140, 1) > wspChainCap(245, 1) &&
      wspChainCap(245, 2) > wspChainCap(245, 1) &&
      wspChainCap(10, 1) * LPS > 0;
    const wk = Object.keys(KIND).filter((k) => KIND[k].w);
    const kinds = {};
    let n = 0, bad = [], farN = 0;
    for (let i = 0; i < 400; i++) {
      spawn({ k: wk[i % wk.length] });
      const inc = S.inc[S.inc.length - 1];
      if (!inc || !KIND[inc.k].w) continue;
      n++;
      const w = inc.wsp;
      if (!w) { bad.push(['nowsp', inc.k]); continue; }
      const sk = w.src[0].kind;
      kinds[sk] = (kinds[sk] || 0) + 1;
      // 遠距消防栓需要中繼
      if (/^hyd/.test(sk) && w.src[0].d >= 7) {
        farN++;
        if (w.chains[0].relayN < 1) bad.push(['far', inc.k, w.src[0].d]);
      }
      if (i % 3 === 0) inc.hooked = 1;
      const pumps = S.units.slice(0, 1 + (i % 5));
      const a = oldRoles(inc, pumps), b = waterRoles(inc, pumps);
      const same = (x, y) => x.length === y.length && x.every((u, j) => u === y[j]);
      if (!same(a.sup, b.sup) || !same(a.atk, b.atk)) bad.push(['roles', inc.k]);
      if (tenderOn(inc) !== !!(inc.tender && !inc.shuttle)) bad.push(['tender', inc.k]);
      if (wspChain(inc).n !== (inc.shuttle || inc.tender ? 0 : 1 + inc.relay)) bad.push(['n', inc.k]);
      if (b.sup.length && wspChain(inc).hook !== b.sup[0].id) bad.push(['hook', inc.k]);
      // 主水源水量不超過栓量，也不超過管線上限
      const s0 = w.src[0];
      if (/^hyd/.test(sk) && wspSupply(inc, wspChain(inc).n) > Math.min(s0.q, wspChainCap(s0.m, wspChain(inc).n)) + 1e-9)
        bad.push(['supply', inc.k]);
    }
    // 中繼不足時 lineCap 下降：同一個遠距案件，鏈上少一台幫浦車，供水與可帶線數都變少
    const far = S.inc.find((x) => x.wsp && /^hyd/.test(x.wsp.src[0].kind) && x.wsp.chains[0].relayN >= 1 && x.wsp.src[0].q >= 480);
    let lcOk = false, lc = null;
    if (far) {
      far.hooked = 1;
      const full = wspSupply(far, wspChain(far).n), short = wspSupply(far, 1);
      const capL = (v) => Math.max(1, Math.floor(v / LPS));
      lc = [Math.round(full), Math.round(short)];
      lcOk = short < full && capL(short) <= capL(full);
    }
    // 同管網共用：同一支栓每案算 1（數值與原本相同），同管網其他栓每案算 0.5
    const mk = (x, y, hx, hy) => {
      const o = { id: 990000 + x * 100 + y, k: 'house', x, y, hy: [hx, hy], hd: 2, hin: 600, relay: 0, hooked: 1 };
      o.wsp = wspBuild(o);
      return o;
    };
    const keepInc = S.inc;
    const A = mk(10, 10, 9, 9), Bs = mk(11, 10, 9, 9), Cm = mk(12, 12, 10, 10), Dx = mk(40, 40, 41, 41);
    S.inc = [A, Bs];
    const shSame = hydShare(A);
    S.inc = [A, Cm];
    const shMain = hydShare(A);
    S.inc = [A, Dx];
    const shNone = hydShare(A);
    S.inc = keepInc;
    const shareOk = Math.abs(shSame - 0.5) < 1e-9 && Math.abs(shMain - 1 / 1.5) < 1e-9 && shNone === 1;
    // 舊存檔沒有 wsp：讀取時自動補建，內容相同；改欄位時依簽章重建
    const inc0 = S.inc.find((x) => KIND[x.k].w && x.wsp);
    const keep = JSON.stringify(inc0.wsp.src);
    delete inc0.wsp;
    const rebuilt = JSON.stringify(wspOf(inc0).src) === keep;
    const r0 = wspChain(inc0).relayN, was = inc0.relay;
    inc0.relay = (inc0.relay || 0) + 1;
    const resig = inc0.tender || inc0.draft ? true : wspChain(inc0).relayN === r0 + 1;
    inc0.relay = was;
    const ok = n > 100 && !bad.length && relayOk && capOk && farN > 5 && lcOk && shareOk && rebuilt && resig && Object.keys(kinds).length >= 3;
    return { ok, n, kinds, farN, relayTbl, diff, capOk, lc, shSame, shMain, shNone, bad: bad.slice(0, 5), rebuilt, resig };
  })()`);
})();
check(
  '40. 供水計畫：A3 中繼台數、管線越長供水越少、中繼不足時可帶線數下降、同管網分流，戰略與戰術共用，舊存檔自動補建',
  wspCheck40.ok,
  wspCheck40,
);

// 41) 供水計畫（水源管理）：候選水源、改接、加中繼、水源狀況、水源組長與供水鏈卡片
const wspCheck41 = (() => {
  const s41 = createAppSandbox({ seed: 41 });
  return s41.run(`(() => {
    const wk = Object.keys(KIND).filter((k) => KIND[k].w && KIND[k].fire);
    let inc = null;
    for (let i = 0; i < 300 && !inc; i++) {
      spawn({ k: wk[i % wk.length] });
      const o = S.inc[S.inc.length - 1];
      if (o && o.wsp && /^hyd/.test(o.wsp.src[0].kind) && wspAlts(o).length >= 3) inc = o;
      else S.inc.pop();
    }
    if (!inc) return { ok: false, why: 'noinc' };
    // 現場作業中的幫浦車 4 輛（測試直接放進現場索引）
    const pumps = S.units.filter((u) => CODE[u.code].cap && u.code !== '61').slice(0, 4);
    for (const u of pumps) { u.st = 'work'; u.inc = inc.id; }
    S.ix = S.ix || { m: new Map(), bySt: new Map(), idle: [] };
    S.ix.m.set(inc.id, pumps);
    inc.hooked = 1;
    inc.lines = 3;
    // 候選水源：確定性（兩次結果相同）、依距離排序、主水源仍是 src[0]
    const alts = wspAlts(inc), again = JSON.stringify(wspAlts(inc).map((s) => s.at));
    const altOk = alts.length >= 3 && again === JSON.stringify(alts.map((s) => s.at)) &&
      alts.slice(1).filter((s) => /^hyd/.test(s.kind)).every((s, i, a) => i === 0 || a[i - 1].d <= s.d);
    // 水源狀況：無水時主水源斷水
    const s0 = wspSrc(inc);
    s0.flt = 'dry';
    const dryOk = wspSupply(inc) === 0 && wspDown(inc);
    // 沒人管（none）只建議不改接；水源組長（off）改接到可用的候選
    const sel0 = inc.wsp.sel || 0;
    wspManage(inc, 30, 'none');
    const noneOk = (inc.wsp.sel || 0) === sel0;
    inc.wsp.badT = 0;
    wspManage(inc, 6, 'off');
    const offOk = (inc.wsp.sel || 0) !== sel0 && inc.wsp.ivN >= 1 && !inc.hooked;
    // 玩家手動改接後 auto 關閉，水源組長只建議
    const tgt = alts.find((s) => s !== wspSrc(inc) && s.flt !== 'dry' && wspNeedRelay(s) <= 2);
    const why = tgt ? wspSwitch(inc, tgt.id, 'player') : 'none';
    const manOk = why === '' && inc.wsp.auto === false && wspChain(inc).n === 1 + wspNeedRelay(tgt);
    // 交回自動
    wspClick(inc, 'a');
    const autoOk = inc.wsp.auto === true;
    // 加中繼：長管線時管線上限提高
    const far = alts.find((s) => /^hyd/.test(s.kind) && s.m >= 140 && s.flt !== 'dry');
    let relayOk = 'skip';
    if (far) {
      wspSwitch(inc, far.id, 'player');
      inc.hooked = 1;
      const before = wspSupply(inc), n0 = wspChain(inc).n, r = wspAddRelay(inc, 'player');
      relayOk = r === '' && wspChain(inc).n === n0 + 1 && wspSupply(inc) >= before;
    }
    // 供水線爆管：斷水並累計斷水秒數
    inc.wsp.burst = 5;
    const out0 = inc.wsp.out || 0;
    wspStep(inc, 1, pumps[0]);
    const burstOk = wspSupply(inc) === 0 && inc.wsp.out > out0;
    inc.wsp.burst = 0;
    // 確定性亂數：同一案件同一序號值相同
    const rndOk = wspRnd(inc, 7) === wspRnd(inc, 7) && wspRnd(inc, 7) !== wspRnd(inc, 8);
    // 卡片：顯示鏈與 L/min、kgf/cm²，有改接按鈕
    const html = wspCardHTML(inc, 3 * LPS, wspLineCap(inc));
    const cardOk = /佔水/.test(html) && /L\\/min/.test(html) && /kgf\\/cm²/.test(html) && /data-wsp="s\\d"/.test(html);
    const tacHtml = wspCardHTML(inc, 3 * LPS, 2, true);
    const tacOk = /data-twsp=/.test(tacHtml);
    const ok = altOk && dryOk && noneOk && offOk && manOk && autoOk && relayOk !== false && burstOk && rndOk && cardOk && tacOk;
    return { ok, n: alts.length, altOk, dryOk, noneOk, offOk, manOk, why, autoOk, relayOk, burstOk, rndOk, cardOk, tacOk };
  })()`);
})();
check(
  '41. 供水計畫（水源管理）：候選水源、水源故障斷水、水源組長自動改接（沒人管只建議）、手動改接與交回自動、加中繼、爆管斷水計時、供水鏈卡片',
  wspCheck41.ok,
  wspCheck41,
);

// 42) 供水計畫（進階）：大口徑供水帶、雙鏈、大轉小、自來水公司協作
const wspCheck42 = (() => {
  const s42 = createAppSandbox({ seed: 42 });
  return s42.run(`(() => {
    // 水力：LDH 摩擦小，長距離少中繼、管線上限高
    const ldhF = wspRelayNeed(500, 0, 'ldh') < wspRelayNeed(500) && wspChainCap(300, 1, 0, 'ldh') > wspChainCap(300, 1, 0) &&
      VEH_ITEMS.watertank_kit.tiers.fast.ldh === 1 && !VEH_ITEMS.watertank_kit.tiers.std.ldh;
    const wk = Object.keys(KIND).filter((k) => KIND[k].w && KIND[k].fire);
    let inc = null;
    for (let i = 0; i < 300 && !inc; i++) {
      spawn({ k: wk[i % wk.length] });
      const o = S.inc[S.inc.length - 1];
      if (o && o.wsp && /^hyd/.test(o.wsp.src[0].kind) && wspAlts(o).filter((s) => /^hyd/.test(s.kind)).length >= 3) inc = o;
      else S.inc.pop();
    }
    if (!inc) return { ok: false, why: 'noinc' };
    const pumps = S.units.filter((u) => CODE[u.code].cap && u.code !== '61').slice(0, 7);
    for (const u of pumps) { u.st = 'work'; u.inc = inc.id; u.vstats = null; }
    S.ix = S.ix || { m: new Map(), bySt: new Map(), idle: [] };
    S.ix.m.set(inc.id, pumps);
    inc.hooked = 1;
    inc.lines = 3;
    for (const s of inc.wsp.src) { s.chk = 1; delete s.flt; }
    // 帶 LDH 的車到場：約 45 秒後改鋪大口徑供水帶
    const sup0 = wspSupply(inc);
    pumps[pumps.length - 1].vstats = { ldh: 1 };
    for (let t = 0; t < 50; t++) wspStepLdhTwin(inc, 1, pumps[0]);
    const ldhOk = wspChain(inc).hose === 'ldh' && wspSupply(inc) >= sup0;
    // 雙鏈：另一支栓，自己的佔水時間，出水後兩鏈相加
    const supA = wspSupply(inc), why2 = wspClick(inc, 'd'), c2 = inc.wsp.chains[1];
    const openOk = why2 === '' && !!c2 && !c2.on && wspSupply(inc) === supA && c2.src !== (inc.wsp.sel || 0);
    for (let t = 0; t < 70 && c2 && !c2.on; t++) wspStepLdhTwin(inc, 1, pumps[0]);
    const s2 = c2 ? inc.wsp.src[c2.src] : null;
    const dualOk = !!c2 && c2.on === 1 && (s2.flt === 'dry' || wspSupply(inc) > supA) && wspRoles(inc, pumps).sup2.length >= 1;
    const html2 = wspCardHTML(inc, 3 * LPS, wspLineCap(inc));
    const card2 = /data-wsp="x"/.test(html2) && /送水|佔水中/.test(html2) && /大口徑供水帶/.test(html2);
    // 改接不能選第二條鏈的水源；收回第二條鏈
    const blk = wspSwitch(inc, c2.src, 'player') !== '';
    wspClick(inc, 'x');
    const closeOk = blk && inc.wsp.chains.length === 1 && wspSupply(inc) === supA;
    // 大轉小：用水 ×1.2，可帶線數不會變多（水量換算）
    const cap0 = wspLineCap(inc);
    wspClick(inc, 'w');
    const wyeOk = inc.wsp.wye === 1 && wspWyeW(inc) === 1.2 && wspLineCap(inc) <= cap0 && /改回 65 mm/.test(wspCardHTML(inc, 3 * LPS, 3));
    wspClick(inc, 'w');
    const wyeOff = !inc.wsp.wye && wspWyeW(inc) === 1;
    // 自來水公司：壓力不足的栓恢復、水量提高、協作默契累積
    const s0 = wspSrc(inc);
    s0.flt = 'low';
    const lowSup = wspSupply(inc), sv0 = syncEnsure().wat.ds.length, r = wspClick(inc, 'u');
    const reqOk = r === '' && inc.wsp.wat === 1 && inc.wsp.watT > 60;
    for (let t = 0; t < 600 && inc.wsp.wat === 1; t++) wspStepLdhTwin(inc, 1, pumps[0]);
    const watOk = inc.wsp.wat === 2 && !s0.flt && wspSupply(inc) > lowSup && syncEnsure().wat.ds.length > sv0 && /自來水公司已加壓/.test(wspCardHTML(inc, 3 * LPS, 3));
    // 水源組長：主鏈斷水、進水不夠時自動加開第二條鏈
    inc.wsp.auto = true;
    inc.wsp.burst = 99;
    inc.wsp.p3T = 0;
    inc.lines = 4;
    wspOffTune(inc, inc.wsp);
    const offOk = !!inc.wsp.chains[1] && inc.wsp.ivN >= 1;
    inc.wsp.burst = 0;
    const ok = ldhF && ldhOk && openOk && dualOk && card2 && closeOk && wyeOk && wyeOff && reqOk && watOk && offOk;
    return { ok, ldhF, ldhOk, hose: wspChain(inc).hose, openOk, why2, dualOk, card2, closeOk, wyeOk, wyeOff, reqOk, watOk, offOk };
  })()`);
})();
check(
  '42. 供水計畫（進階）：LDH 改鋪提高管線上限、加開與收回第二條供水鏈、大轉小用水倍率、自來水公司加壓修復與協作默契、水源組長自動開第二條鏈',
  wspCheck42.ok,
  wspCheck42,
);

// 43) 車禍救助（道路場面）：道路帶狀場面（屏障車、預警距離、警方交管、救護車下游、範本、拖曳與斜停）
const roadCheck43 = (() => {
  const s43 = createAppSandbox({ seed: 43 });
  return s43.run(`(() => {
    S.spawn = 999;
    const inc = spawnK({ k: 'hiway' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 1200; t++) step(0.05);
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord', k: inc.k, var: B && B.L.var };
    const kindOk = /^(fwy|viaduct)$/.test(rd.k) && rd.shd === 1 && rd.Z > 0;
    // 自動配置：屏障車在作業區上游、斜停；救護車在下游
    const us = tacRdUnits(inc);
    const R0 = tacRoadRisk(inc, B);
    const blkP = R0.blkU && rd.pos[R0.blkU.id];
    const autoOk = !!blkP && blkP.x > rd.Z && Math.abs(blkP.a) >= 10 && TAC_RD_BIG.includes(R0.blkU.code);
    const amb = us.filter((u) => isAmb(u));
    const ambDown = amb.every((u) => rd.pos[u.id] && rd.pos[u.id].x < -rd.Z);
    // 範本：單車道只封作業車道、全線封閉封全部本向車道、封閉車道相鄰
    tacRoadTpl(B, 'one', 1);
    const one = rd.cl.filter((l) => l >= 0).length;
    tacRoadTpl(B, 'full', 1);
    const full = rd.cl.filter((l) => l >= 0).length;
    const contig = (() => { const c = rd.cl.filter((l) => l >= 0).sort((a, b) => a - b); return c.every((l, i) => !i || l === c[i - 1] + 1); })();
    tacRoadTpl(B, 'two', 1);
    const tplOk = one >= 1 && full === rd.ln && one <= full && contig && rd.tpl === 'two';
    // 拿掉屏障車：防護係數下降、每人風險升高
    const P0 = R0.P, p10 = R0.p1;
    rd.noBlk = 1;
    for (const u of us) if (rd.pos[u.id] && !isAmb(u)) tacRoadPlace(inc, B, u, -rd.Z - 20, rd.wk[0]);
    const R1 = tacRoadRisk(inc, B);
    const riskOk = !R1.blkU && R1.P < P0 && R1.p1 > p10 * 2;
    // 斜停切換、拖回上游當屏障
    const bu = R0.blkU;
    tacRoadPlace(inc, B, bu, rd.Z + 20, rd.wk[0]);
    const a0 = rd.pos[bu.id].a;
    tacRoadAngle(B, bu);
    const angOk = rd.pos[bu.id].a !== a0 && rd.pos[bu.id].man === 1;
    const R2 = tacRoadRisk(inc, B);
    const backOk = !!R2.blkU && R2.P > R1.P;
    // 救護車停上游：裝載較慢
    const am = amb[0];
    let loadOk = true;
    if (am) {
      const m0 = tacRoadLoadM(B, am);
      tacRoadPlace(inc, B, am, rd.Z + 40, rd.wk[0]);
      loadOk = m0 === 1 && tacRoadLoadM(B, am) === 1.6;
    }
    // 交回自動：屏障車回到上游
    tacRoadReset(B);
    tacRoadStep(inc, B);
    const resetOk = !rd.noBlk && rd.risk && rd.risk.blk !== null && typeof rd.risk.P === 'number';
    // 存檔只留數值
    const saveOk = JSON.stringify(rd).length > 0 && Object.values(rd.risk).every((v) => v === null || typeof v !== 'object');
    const ok = kindOk && autoOk && ambDown && tplOk && riskOk && angOk && backOk && loadOk && resetOk && saveOk;
    return { ok, k: rd.k, kindOk, autoOk, ambN: amb.length, ambDown, tplOk, one, full, riskOk, P0, P1: R1.P, angOk, backOk, loadOk, resetOk, saveOk };
  })()`);
})();
check(
  '43. 車禍救助（道路場面）：國道道路帶狀場面自動配置屏障車與下游救護車、封閉範本、拿掉屏障車風險升高、斜停與拖曳、救護車停上游裝載變慢',
  roadCheck43.ok,
  roadCheck43,
);

// 44) 車禍救助（工具與交通）：油壓／電池器材取捨、塞車與後到車輛、逐步開放與拖吊、高公局防撞緩衝車、國道警察與高公局默契
const roadCheck44 = (() => {
  const s44 = createAppSandbox({ seed: 44 });
  return s44.run(`(() => {
    // 車輛數值：電動破壞剪對重型車輛只有油壓的 0.8 倍
    const cfg = vehFactoryCfg('71'), it = cfg.items.find((x) => x.slot === 'cutter');
    const st0 = vehEval('71', cfg).stats;
    if (it) it.tier = 'elec';
    const st1 = vehEval('71', cfg).stats;
    const statOk = !!it && st0.elecTool === 0 && st0.extrHeavy === st0.extrMult && st1.elecTool >= 1 &&
      Math.abs(st1.extrHeavy - st1.extrHyd * 0.8) < 0.01 && st1.extrMult > st1.extrHeavy && /0\\.8 倍/.test(VEH_ITEMS.cutter.tiers.elec.desc);
    S.spawn = 999;
    const inc = spawnK({ k: 'hiway' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 600; t++) step(0.05);
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord' };
    const fwbOk = rd.tma >= 1 && (rd.tma === 2 || rd.tmaT > 0);
    // 工具：單車道範本下，油壓多封一個車道；全電池不用
    rd.ln = 3; rd.wk = [0]; rd.clMan = 0;
    tacRoadTpl(B, 'one', 1);
    rd.tool = 'hyd'; rd.hyd = 0; tacRdHydSync(inc, B);
    const hydN = rd.cl.filter((l) => l >= 0).length;
    for (const q of B.sq) if (q.vcfg) { q.vcfg.elecTool = 2; q.vcfg.extrHyd = 1; q.vcfg.extrHeavy = 0.8; q.vcfg.extrMult = 1.96; }
    tacRoadTool(inc, B, 'elec');
    const elecN = rd.cl.filter((l) => l >= 0).length;
    const laneOk = hydN === 2 && elecN === 1 && !rd.hyd;
    // 破壞速度：電池對重型車輛 0.8／1.96，小客車照原本；連續作業要換電池；油壓救助車停太遠變慢
    const q = { cs: '測試組', ty: 'resc', u: -1, vcfg: { elecTool: 2, extrHyd: 1, extrHeavy: 0.8, extrMult: 1.96 } };
    const heavyC = { rub: 1 }, carN = B.L.N.findIndex((x) => x.kind === 'car'), carC = { f: 0, c: carN };
    const mH = tacRdExtrM(inc, B, q, heavyC, 0), mC = carN >= 0 ? tacRdExtrM(inc, B, q, carC, 0) : 1;
    let zero = 0;
    for (let t = 0; t < 280; t++) if (tacRdExtrM(inc, B, q, carC, 1) === 0) zero++;
    rd.tool = 'hyd';
    rd.pos[-1] = { x: rd.Z + 200, ln: 0, a: 0 };
    const mFar = tacRdExtrM(inc, B, q, carC, 0);
    rd.pos[-1] = { x: 0, ln: 0, a: 0 };
    const mNear = tacRdExtrM(inc, B, q, carC, 0);
    delete rd.pos[-1];
    const extrOk = Math.abs(mH - 0.8 / 1.96) < 0.01 && Math.abs(mC - 1) < 0.01 && zero >= 15 && mNear > mFar && Math.abs(mFar - mNear * 0.6) < 0.01;
    // 塞車：全線封閉回堵比單車道長；後到車輛接近現場變慢
    const pol0 = inc.pol;
    inc.pol = POL_ST.going;
    rd.clMan = 0; tacRoadTpl(B, 'full', 1); rd.qv = 0;
    for (let t = 0; t < 120; t++) tacRdQueue(inc, B);
    const qFull = rd.qL;
    const fake = { st: 'go', path: [[0, 0]], inc: inc.id };
    const mFull = tacRdApproachM(fake);
    tacRoadTpl(B, 'one', 1); rd.qv = 0;
    for (let t = 0; t < 120; t++) tacRdQueue(inc, B);
    const qOne = rd.qL, mOne = tacRdApproachM(fake);
    const jamOk = qFull > qOne && mFull < mOne && mFull < 1 && inc.rdq > 0 && inc.rdq <= 1;
    inc.pol = pol0;
    // 逐步開放：先開非作業車道；作業車道要等拖吊
    tacRoadTpl(B, 'full', 1);
    const o1 = tacRoadOpenLane(inc, B), o2 = tacRoadOpenLane(inc, B), o3 = tacRoadOpenLane(inc, B);
    const openOk = /開放第/.test(o1) && /開放第/.test(o2) && /拖吊/.test(o3) && rd.cl.filter((l) => l >= 0).join() === '0';
    // 拖吊
    rd.tow = 0;
    tacRoadTow(inc, B);
    const towT0 = rd.towT;
    for (let t = 0; t < 2000 && rd.tow !== 3; t++) tacRdTowStep(inc, B);
    const o4 = tacRoadOpenLane(inc, B);
    const towOk = towT0 > 0 && rd.tow === 3 && /開放第/.test(o4) && !rd.cl.some((l) => l >= 0);
    // 高公局防撞緩衝車：到場後換下屏障車，防護不降
    tacRoadTpl(B, 'two', 1); rd.clMan = 0;
    tacRoadReset(B); rd.tma = 1; rd.tmaT = 9999; tacRoadAuto(inc, B);
    const R0 = tacRoadRisk(inc, B); rd.risk = { blk: R0.blkU ? R0.blkU.id : null };
    rd.tmaT = 1; tacRdFwbStep(inc, B); tacRoadAuto(inc, B);
    const R1 = tacRoadRisk(inc, B);
    const tmaOk = !!R0.blkU && rd.tma === 2 && R1.tma && !R1.blkU && R1.P >= R0.P - 1e-9;
    // 默契：高公局默契高，防撞車與標誌較快；國道案件的警方改讀國道警察默契
    syncEnsure();
    const T = (n) => { S.sync.fwb = { from: S.day - 99, ds: Array.from({ length: n }, () => S.day) }; const b = { traf: { rd: { sd: 7 } } }; tacRdFwbInit(inc, b); return b.traf.rd.tmaT; };
    const tLow = T(0), tHigh = T(SYNC_LV_HI);
    const sm = syncMult;
    syncMult = (k) => (k === 'hwp' ? 2 : 1);
    inc.pol = POL_ST.none; callPol(inc);
    const pHwy = inc.polT;
    const city = spawnK({ k: 'rtc' });
    city.pol = POL_ST.none; callPol(city);
    const pCity = city.polT;
    syncMult = sm;
    const syncOk = tLow > tHigh && pHwy >= 50 && pCity <= 45 && SYNC_LV_AG.hwp && SYNC_LV_AG.fwb && /國道警察/.test(syncHTML()) && /高公局/.test(syncHTML());
    const ok = statOk && fwbOk && laneOk && extrOk && jamOk && openOk && towOk && tmaOk && syncOk;
    return { ok, statOk, fwbOk, laneOk, hydN, elecN, extrOk, mH, mC, zero, mFar, mNear, jamOk, qFull, qOne, mFull, mOne, openOk, o1, o2, o3, towOk, tmaOk, syncOk, tLow, tHigh, pHwy, pCity };
  })()`);
})();
check(
  '44. 車禍救助（工具與交通）：電動破壞剪重型車 0.8 倍與換電池、油壓多封一個車道與動力管距離、全線封閉回堵與後到車輛變慢、逐步開放與拖吊、高公局防撞緩衝車換下屏障車、國道警察與高公局默契',
  roadCheck44.ok,
  roadCheck44,
);

// 45) 車禍救助（車輛危害）：車輛危害（翻覆、未爆氣囊、電動車高壓、電池熱失控）、戒護水線、受困者惡化時的脫困方式決策
const roadCheck45 = (() => {
  const s45 = createAppSandbox({ seed: 45 });
  return s45.run(`(() => {
    S.spawn = 999;
    const inc = spawnK({ k: 'hiway' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 400; t++) step(0.05);
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord' };
    const initOk = rd.hzI === 1;
    // 危害亂數不動道路模型原本的序列
    const sd0 = rd.sd; tacRdHzRng(rd); const rngOk = rd.sd === sd0;
    // 測試用一輛事故車（清掉 AI 的組，避免干擾）
    for (const q of B.sq) if (/stab|extr|cvl|care/.test(q.task)) q.task = 'idle';
    const xi = B.cells.findIndex((c) => c && tacRdIsWreck(B, c));
    if (xi < 0) return { ok: false, why: 'nowreck' };
    const x = B.cells[xi];
    for (const c of B.cells) if (c && c !== x) { c.pin = 0; c.vhz = undefined; c.decQ = 0; }
    if (B.leak) B.leak.on = 0;
    Object.assign(x, { pin: 1, vic: 1, vh: 0.6, stab: 0, ab: 0, exP: 0, dec: '', decQ: 0, h: 0 });
    // 翻覆：穩固 14 秒；一般 6 秒
    x.vhz = { roll: 1 }; const tRoll = tacRdStabT(x); x.vhz = {}; const tN = tacRdStabT(x);
    const q = { cs: '測試組', ty: 'resc', u: -1, hp: 1, f: x.f, c: x.c };
    // 未爆氣囊：破壞 0.75 倍
    x.stab = 1; x.vhz = { ab: 1 }; const mAb = tacRdHzM(inc, B, q, x);
    // 電動車：穩固完成後斷高壓、等電容放電，期間不能破壞
    x.vhz = { ev: 1 }; const sTxt = tacRdStabDone(inc, B, q, x);
    const mHv = tacRdHzM(inc, B, q, x);
    for (let t = 0; t < TAC_RD_HVW; t++) tacRoadHazStep(inc, B);
    const mHv2 = tacRdHzM(inc, B, q, x);
    // 沒先穩固就破壞電動車：可能觸電
    x.stab = 0; let shock = 0;
    for (let i = 0; i < 30; i++) { const y = { cs: 'y', ty: 'resc', hp: 1, f: x.f, c: x.c }; tacRdHzM(inc, B, y, x); if (y.hp < 1) shock++; }
    x.stab = 1;
    const evOk = /電容放電/.test(sTxt) && mHv === 0 && mHv2 === 1 && shock > 0 && shock < 30;
    // 電池熱失控：破壞暫停、受困者惡化；沒人冷卻 40 秒起火
    x.vhz = { bat: 1, trT: 1 }; x.vh = 0.9;
    tacRoadHazStep(inc, B);
    const trOn = x.vhz.tr === 1, mTr = tacRdHzM(inc, B, q, x);
    for (let t = 0; t < TAC_RD_TRIGN; t++) tacRoadHazStep(inc, B);
    const ign = x.h >= 0.35, vhDrop = x.vh < 0.9;
    // 一直沒冷卻：起火後約 2 分鐘電池燒完，恢復破壞（不會卡死）
    const vz0 = x.vhz;
    x.vhz = { bat: 1, tr: 1, trC: 0, trU: TAC_RD_TRIGN };
    for (let t = 0; t < TAC_RD_TRBURN; t++) tacRoadHazStep(inc, B);
    const burnOut = !x.vhz.tr && x.vhz.done === 1;
    x.vhz = vz0;
    // 戒護水線：幫浦組才能佈、要點事故車；停太遠拉不到；佈好 15 秒後充水
    const pump = B.sq.find((s) => s.ty === 'pump' && !s.down);
    const lad = { ty: 'ladder' };
    const canOk = tacRdCvlCan(B, pump, x.f, x.c) === '' && tacRdCvlCan(B, lad, x.f, x.c) !== '' && tacRdCvlOk(B, x.f, x.c);
    const pp = rd.pos[pump.u];
    rd.pos[pump.u] = { x: rd.Z + 200, ln: -1, a: 0, man: 1 };
    pump.task = 'cvl'; pump.wk = 0; pump.cvlOn = 0; pump.cvlW = 0;
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const farNo = !pump.cvlOn && pump.cvlW === 1;
    // 自動配置的車停太遠：自己移到作業區旁再佈
    rd.pos[pump.u] = { x: rd.Z + 200, ln: -1, a: 0 };
    pump.cvlW = 0;
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const autoMove = pump.cvlOn === 1 && !pump.cvlW && tacRdCvlReach(rd, rd.pos[pump.u]);
    pump.cvlOn = 0; pump.wk = 0;
    rd.pos[pump.u] = { x: 0, ln: -1, a: 0 };
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const cvlOn = pump.cvlOn === 1 && tacRdCvl(B) === pump;
    // 有水線：火勢立即壓制、熱失控冷卻 60 秒後停止
    for (let t = 0; t < 10; t++) tacRoadHazStep(inc, B);
    const knock = x.h === 0;
    for (let t = 0; t < TAC_RD_TRCOOL; t++) tacRoadHazStep(inc, B);
    const cooled = !x.vhz.tr && (x.vhz.done === 1 || x.vhz.re === 1);
    const trOk = trOn && mTr === 0 && ign && vhDrop && knock && cooled;
    // 離開任務就不算充水
    pump.task = 'idle'; const offOk = !tacRdCvl(B) && !pump.cvlOn;
    if (pp) rd.pos[pump.u] = pp; else delete rd.pos[pump.u];
    // AI：有受損電池、有閒置幫浦組就佈戒護水線
    x.vhz = { bat: 1, trT: 999 };
    const free = B.sq.filter((s) => s.ty === 'pump' && !s.line && !s.vol && !s.down);
    tacRdCvlAI(inc, B, free, () => {});
    const aiOk = B.sq.some((s) => s.task === 'cvl' || s.tk === 'cvl' || (s.ord && s.ord.k === 'cvl'));
    for (const s of B.sq) if (s.task === 'cvl') s.task = 'idle';
    x.vhz = {};
    // 脫困方式決策：事故車受困者轉危急，指揮官親自指揮時跳決策點（取代一般的受困者轉危急）
    B.dec = null; B.decd = {};
    const pl0 = B.played, op0 = TAC.open, id0 = TAC.id;
    B.played = 1; TAC.open = true; TAC.id = inc.id;
    Object.assign(x, { pin: 1, vic: 1, exP: 0.3, vh: 0.4, dec: '', decA: 0, redD: 0 });
    tacRescStep(inc, B, 0.05);
    const asked = !!(B.dec && /脫困方式/.test(B.dec.title) && B.dec.opts.length === 3 && /快速脫困/.test(B.dec.opts[0][0]));
    tacDecPick(inc, B, 0);
    const pickFast = x.dec === 'fast' && !x.decA;
    const mFast = tacRdHzM(inc, B, q, x);
    let hurt = 0;
    for (let i = 0; i < 40; i++) { x.vh = 0.5; tacRdRelease(inc, B, q, x); if (x.vh < 0.5) hurt++; }
    const keep = x.dec === 'fast';
    x.dec = 'full'; const mFull = tacRdHzM(inc, B, q, x);
    x.vh = 0.5; tacRdRelease(inc, B, q, x); const fullSafe = x.vh === 0.5;
    // 沒有親自指揮：依 SOP 完整拆頂，危急時改快速脫困
    TAC.open = false;
    B.dec = null; B.decd = {};
    Object.assign(x, { vh: 0.4, dec: '', decA: 0, redD: 0 });
    tacRescStep(inc, B, 0.05);
    const sopFull = !B.dec && x.dec === 'full' && x.decA === 1;
    x.vh = 0.15; tacRoadHazStep(inc, B);
    const sopFast = x.dec === 'fast';
    B.played = pl0; TAC.open = op0; TAC.id = id0;
    const decOk = asked && pickFast && Math.abs(mFast - 1.6) < 1e-9 && hurt > 0 && hurt < 40 && keep && Math.abs(mFull - 0.8) < 1e-9 && fullSafe && sopFull && sopFast && /完整拆頂/.test(tacRdHzTag(B, Object.assign({}, x, { dec: 'full' })));
    // 指令表登錄
    const regOk = TAC_TASK.cvl === '戒護水線' && !!TAC_EMO.cvl && tacCmdRel(B, 'cvl');
    const ok = initOk && rngOk && tRoll === 14 && tN === 6 && Math.abs(mAb - 0.75) < 1e-9 && evOk && trOk && canOk && farNo && autoMove && burnOut && cvlOn && offOk && aiOk && decOk && regOk;
    return { ok, initOk, rngOk, tRoll, tN, mAb, evOk, mHv, mHv2, shock, trOk, trOn, mTr, ign, vhDrop, burnOut, knock, cooled, canOk, farNo, autoMove, cvlOn, offOk, aiOk, decOk, asked, pickFast, mFast, hurt, keep, mFull, fullSafe, sopFull, sopFast, regOk };
  })()`);
})();
check(
  '45. 車禍救助（車輛危害）：翻覆穩固較久、未爆氣囊破壞較慢、電動車斷高壓等放電與觸電風險、電池熱失控暫停破壞與起火（沒冷卻約 2 分鐘燒完）、戒護水線（幫浦組、停車位置與自動移車、壓制與冷卻、AI 佈設）、事故車受困者轉危急時的快速脫困／完整拆頂決策點與 SOP',
  roadCheck45.ok,
  roadCheck45,
);

// 46. 有馬路的場景（汽機車火警、國道火燒車、槽車、電線、路樹、酒醉路倒等）都掛道路模型；自動配置的車與事故車、防撞車、拖吊車不重疊
const roadCheck46 = (() => {
  const out = { ok: true, runs: [] };
  for (const k of ['carfire', 'truckfire', 'tanker', 'powerline', 'drunk', 'hiway', 'pileup']) {
    const sb = createAppSandbox({ seed: 46 });
    const r = sb.run(`(() => {
      S.spawn = 999;
      spawn({ k: '${k}' });
      const inc = S.inc[S.inc.length - 1];
      if (!inc) return { k: '${k}', ok: false, why: 'noinc' };
      sendLv(inc, 2); reindex(); auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000) { step(0.05); n++; }
      tacOpen(inc);
      const B = inc.tac;
      const lot = B.L.var === 'lot';
      let bad = '', ticks = 0;
      for (let t = 0; t < 2400 && !B.done && !bad; t++) {
        step(0.05);
        const rd = B.traf && B.traf.rd;
        if (!rd || t % 40) continue;
        // 讓防撞車與拖吊車都出現在路上，檢查避讓
        if (t === 400) { rd.tma = 2; rd.tmaP = { x: rd.Z + 20, ln: rd.wk[0], a: 0 }; rd.tow = 2; tacRoadAuto(inc, B); }
        ticks++;
        const us = tacRdUnits(inc), box = tacRdObst(B).map((o) => ({ n: 'obs', l: o.ln, a: o.x - o.h, b: o.x + o.h }));
        if (inc.pol === POL_ST.here) { const pp = tacRdPolPos(inc, B, tacRoadRisk(inc, B).warnX); box.push({ n: '警方', l: pp.ln, a: pp.x - pp.h, b: pp.x + pp.h }); }
        for (const id in rd.pos) {
          const u = us.find((v) => String(v.id) === id);
          if (u) box.push({ n: u.name, l: rd.pos[id].ln, a: rd.pos[id].x - tacRdLen(u) / 2, b: rd.pos[id].x + tacRdLen(u) / 2 });
        }
        for (let i = 0; i < box.length && !bad; i++)
          for (let j = i + 1; j < box.length; j++) {
            const A = box[i], C = box[j];
            if (A.n === 'obs' && C.n === 'obs') continue;
            if (A.l === C.l && A.a < C.b && C.a < A.b) { bad = A.n + '/' + C.n; break; }
          }
      }
      const rd = B.traf && B.traf.rd;
      return { k: '${k}', v: B.L.var, road: !!rd || lot, lot, ticks, bad, shd: rd && rd.shdN, ok: (!!rd || lot) && !bad && (lot || ticks > 0) };
    })()`);
    out.runs.push(r);
    if (!r.ok) out.ok = false;
  }
  // 停車場的汽機車火警不算馬路；城市道路的路邊叫「路邊停車格」
  out.ok = out.ok && out.runs.some((r) => r.shd === '路邊停車格') && out.runs.some((r) => r.shd === '路肩');
  return out;
})();
check(
  '46. 有馬路的場景都有道路模式（汽機車火警、國道火燒車、槽車、電線掉落、酒醉路倒、國道車禍），自動配置的車與事故車、防撞車、拖吊車、警車不重疊',
  roadCheck46.ok,
  roadCheck46,
);
