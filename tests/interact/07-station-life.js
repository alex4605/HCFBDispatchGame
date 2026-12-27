// 核心互動測試：港都風土、舊制、結局、信件、巡視與分隊生活
'use strict';
const { check, createAppSandbox } = require('./harness');

const lore55 = (() => {
  const sb = createAppSandbox({ seed: 55 });
  return sb.run(`(() => {
    const o = {};
    const all = (f) => { const a = []; for (let s = 0; s < 60; s++) { const x = f(s); if (x) a.push(x.text); } return a.join('|'); };
    S.day = 3;
    const n3 = all((s) => opLoreNews(s)), c3 = all((s) => opLoreComment(s));
    o.early = /新任局長|前消防局長|前局長/.test(n3) && /老局長|新局長/.test(c3);
    o.n3 = n3.length; o.c3 = c3.length;
    S.day = 22;
    S.cc = Object.assign({}, S.cc, { disp: 1 });
    const n22 = all((s) => opLoreNews(s)) + all((s) => opLoreComment(s));
    o.short = n22.includes('一席') && n22.includes('EMT-P') && n22.includes('入室');
    S.cc.disp = 3;
    S.cert = Object.assign({}, S.cert, { lastOpen: { id: 'x', n: 'x', day: 20 } });
    const after = all((s) => opLoreNews(s)) + all((s) => opLoreComment(s));
    o.fixed = after.includes('增聘派遣員') && after.includes('重啟證照') && !after.includes('只開一席派遣台');
    S.day = 4;
    o.secLore = secChiefSay().lore === true && secChiefSay().h.includes('空桌');
    o.ok = o.early && o.short && o.fixed && o.secLore;
    return o;
  })()`);
})();
check(
  '55. 背景故事連動：上任初期新聞與貼文談老局長與新局長；勤指中心一席、證照停滯、義消不能入室會被討論，增聘派遣員與證照開班後說法改變；主秘依天數說交接閒談',
  lore55.ok,
  lore55,
);

const legacy56 = (() => {
  const sb = createAppSandbox({ seed: 56 });
  return sb.run(`(() => {
    const o = {};
    S.day = 2;
    S.cc = Object.assign({}, S.cc, { disp: 1, nurse: 0 });
    const s0 = legacyShift();
    o.start = s0 < 0.1;
    const m0 = mailLetters();
    o.mail0 = m0.length >= 2 && m0.some((m) => m.k === 'disp' && m.body.includes('老局長')) && mailHeader().includes('老局長');
    // 50 天後、做過幾件事：世界改談現任局長
    S.day = 60;
    S.cc.disp = 4;
    S.cert = Object.assign({}, S.cert, { lastOpen: { id: 'x', n: 'x', day: 30 } });
    statsEnsure().tot.tac = 6;
    const s1 = legacyShift();
    o.late = s1 >= 0.85;
    o.mail1 = !mailHeader().includes('老局長') && mailLetters().some((m) => m.k === 'tac5' || m.k === 'disp2' || m.k === 'certok');
    let oldN = 0, newN = 0;
    for (let s = 0; s < 400; s++) { const c = opLoreComment(s); if (c) { if (c.text.includes('老局長')) oldN++; if (/局長本人|現在這個局長|新的那位/.test(c.text)) newN++; } }
    o.posts = newN > oldN;
    o.oldN = oldN; o.newN = newN;
    o.chief = typeof secLegacySay === 'function' && (S.day = 60, secLegacySay().length > 0);
    o.ok = o.start && o.mail0 && o.late && o.mail1 && o.posts && o.chief;
    return o;
  })()`);
})();
check(
  '56. 交接漣漪：開局大家談老局長，局長信箱由老局長設立；隨天數與作為（增聘派遣員、證照、親自指揮）世界改談現任局長，信件、貼文與主秘台詞跟著變',
  legacy56.ok,
  legacy56,
);

const ending57 = (() => {
  const sb = createAppSandbox({ seed: 57 });
  return sb.run(`(() => {
    const o = {};
    S.day = 3;
    o.roeStd = roeLoreNote('std').includes('老局長') && roeLoreQuote('x').includes('老局長');
    o.roeMine = roeLoreNote('custom').includes('調整過');
    o.mailNoRoe = !mailLetters().some((m) => m.k === 'roe');
    const keep = ROE_GLOBAL.doorPass;
    ROE_GLOBAL.doorPass = 'open';
    S.day = 9;
    let seen = false;
    for (let d = 2; d < 20 && !seen; d++) { S.day = d; seen = mailLetters().some((m) => m.k === 'roe'); }
    o.mailRoe = seen;
    ROE_GLOBAL.doorPass = keep;
    // 結局：撤換時的送別，提到出缺牌與老局長的電話，最後是空白紙條
    S.day = 20;
    const L = secEpilogueLines();
    o.epi = L.length >= 3 && L.some((l) => l.includes('出缺牌')) && L.some((l) => l.includes('老局長打電話')) && L[L.length - 1].includes('紙條');
    S.over = true;
    o.panel = detailHTML().includes('epilogue');
    S.over = false;
    o.ok = o.roeStd && o.roeMine && o.mailNoRoe && o.mailRoe && o.epi && o.panel;
    return o;
  })()`);
})();
check(
  '57. 老局長的作戰規則與結局：ROE 面板標示沿用老局長的規則並附他的話，改過規則後信箱有分隊長來信；結局由主秘送別，提到出缺牌、老局長的電話與留給下一任的紙條',
  ending57.ok,
  ending57,
);

const stnMail58 = (() => {
  const sb = createAppSandbox({ seed: 58 });
  return sb.run(`(() => {
    const o = {};
    // 局長信箱：各種狀態組合下，所有請求或困擾的信都指向玩家能處理的地方
    const bad = [];
    const H = hrEnsure();
    const keepMor = H.morale;
    for (const disp of [1, 3, 6]) for (const mor of [40, 70, 90]) for (const day of [3, 12, 40]) {
      S.day = day; S.cc = Object.assign({}, S.cc, { disp }); H.morale = mor;
      for (const m of mailLetters()) if ((m.tone === 'ask' || m.tone === 'worry') && !m.go) bad.push(m.k);
    }
    H.morale = keepMor;
    o.mailBad = [...new Set(bad)];
    o.mailOk = o.mailBad.length === 0;
    // 分隊平面圖：點分隊座標選得到、右欄有平面圖與車輛
    const si = 3, sp = SPOT[si];
    o.hit = stnHit(sp.p[0] + 0.5, sp.p[1] + 0.5, 20) === si;
    sel = null; selU = null; selStn = si;
    const html = detailHTML();
    o.panel = html.includes('stnView') && html.includes(stnName(si)) && html.includes('data-stnpage="cars"');
    stnPage = 'cars';
    o.panel = o.panel && detailHTML().includes('配屬車輛');
    stnPage = 'visit';
    sel = S.inc.length ? S.inc[0].id : 12345;
    detailHTML();
    o.clear = selStn === null;
    o.ok = o.mailOk && o.hit && o.panel && o.clear;
    return o;
  })()`);
})();
check(
  '58. 局長信箱的請求都有處理方式（附前往處理的按鈕或提示）；地圖點分隊顯示分隊平面圖與人力車輛，選其他東西後自動關閉',
  stnMail58.ok,
  stnMail58,
);

const oldDir59 = (() => {
  const sb = createAppSandbox({ seed: 59 });
  return sb.run(`(() => {
    const o = {};
    const H = hrEnsure();
    const keep = { day: S.day, cc: S.cc, mor: H.morale };
    const first = () => mailLetters()[0] || {};
    // 老局長第 6 天起每 7 天來一封信，排在最前面；其他天沒有
    S.cc = Object.assign({}, S.cc, { disp: 2 }); H.morale = 70;
    S.day = 6; o.d6 = first().tone === 'old';
    S.day = 7; o.d7none = !mailLetters().some((m) => m.tone === 'old');
    // 派遣席還是 1 席：問勤指中心，附前往處理的按鈕
    S.cc = Object.assign({}, S.cc, { disp: 1 }); S.day = 13;
    const m13 = first();
    o.cc = m13.tone === 'old' && m13.go && m13.go.tab === 'cc' && /勤指中心/.test(m13.body);
    // 士氣低：提醒弟兄累了，指向會計人事
    S.cc = Object.assign({}, S.cc, { disp: 3 }); H.morale = 40; S.day = 20;
    const m20 = first();
    o.mor = m20.tone === 'old' && m20.go && m20.go.tab === 'acct:hr';
    H.morale = 70;
    // 署名一致、不是請求信
    o.sign = /退休的老傢伙/.test(m20.body);
    // 分隊擺設跟著士氣變
    const si = 3;
    H.morale = 85; o.poster = stnDecor(si, stnCrew(si)).poster === true;
    H.morale = 40; o.mess = stnDecor(si, stnCrew(si)).mess === true;
    S.day = keep.day; S.cc = keep.cc; H.morale = keep.mor;
    // 出勤準備：只讀，不改車輛狀態
    const u = S.units.find((v) => v.si === si && v.st === 'idle');
    const snap = JSON.stringify(u);
    const st0 = u.st, t0 = u.turn;
    u.st = 'go'; u.turn = 6;
    const snap2 = JSON.stringify(u);
    o.label = stnUnitState(u) === '整裝出勤中' && stnPrep(u);
    const p1 = stnProg(u); u.turn = 1; const p2 = stnProg(u);
    o.prog = p1 >= 0 && p2 > p1 && p2 <= 1;
    u.turn = 6; o.readonly = JSON.stringify(u) === snap2;
    u.st = st0; u.turn = t0;
    o.restored = JSON.stringify(u) === snap;
    o.ok = o.d6 && o.d7none && o.cc && o.mor && o.sign && o.poster && o.mess && o.label && o.prog && o.readonly && o.restored;
    return o;
  })()`);
})();
check(
  '59. 退休的老局長偶爾來信關心（第 6 天起每 7 天），內容看派遣席與士氣，問到能處理的事會附按鈕；分隊擺設隨士氣改變；出勤整裝進度只讀不改車輛',
  oldDir59.ok,
  oldDir59,
);

const visit60 = (() => {
  const sb = createAppSandbox({ seed: 60 });
  return sb.run(`(() => {
    const o = {};
    const si = 3;
    const H = hrEnsure();
    S.money = 500;
    // 巡視前：只讀資訊不建立紀錄
    o.noState = stnVisitInfo(si).visited === false && S.visit === undefined;
    const ev0 = H.ev, m0 = S.money;
    o.visit = stnAct('visit', si) === true && S.money === m0 - STN_VISIT_COST && H.ev > ev0;
    o.once = stnAct('visit', si) === false;
    // 第二間分隊效果較小
    const ev1 = H.ev;
    stnAct('visit', 4);
    o.dimin = H.ev - ev1 < STN_VISIT_MOR[0] + 1e-9 && H.ev - ev1 > 0;
    // 加菜金：扣 3 萬、士氣上升、7 天內同分隊不能再發，當天餐桌加菜
    const m1 = S.money, ev2 = H.ev;
    o.meal = stnAct('meal', si) === true && S.money === m1 - STN_MEAL_COST && H.ev > ev2 && stnMealInfo(si).today;
    o.mealOnce = stnAct('meal', si) === false && stnMealInfo(si).wait === STN_MEAL_DAYS;
    const d0 = S.day;
    S.day = d0 + STN_MEAL_DAYS;
    o.mealAgain = stnMealInfo(si).ok && !stnMealInfo(si).today;
    S.day = d0;
    // 巡視後聽到建言與火警感想：修繕瑣事不再出現；缺人時建言指向會計人事
    const A = stnAdvice(si), F = stnFireTalk(si);
    o.voice = !!A.txt && !!F.txt && typeof stnFinding === 'undefined';
    o.advTab = !A.tab || ['acct:hr', 'cc', 'train', 'rescue', 'rescue:gear', 'depot', 'civil'].includes(A.tab);
    // 近期火警：放一筆離分隊最近的火警，感想會提到它
    const st = statsEnsure();
    st.hist.unshift({ id: 999, day: S.day, ck: 'fire', nm: '住宅火警', addr: '測試路1號', x: SPOT[si].x[0], y: SPOT[si].x[1], ok: 1, grade: 'A' });
    o.fireTalk = stnFireTalk(si).txt.includes('測試路1號') && stnFireTalk(si).txt.includes('漂亮');
    // 右欄：巡視區塊與在隊車的報停按鈕
    sel = null; selU = null; selStn = si;
    const html = detailHTML();
    o.panel = html.includes('局長巡視') && html.includes('對局務的建言') && html.includes('近期火警') && html.includes('data-stnv="meal:');
    stnPage = 'cars';
    o.panel = o.panel && detailHTML().includes('data-oos=');
    stnPage = 'visit';
    // 交接漣漪：巡視 5 次算一件會被記住的事
    S.visit.tot = 5;
    o.deed = legacyActs().visits === 5;
    o.ok = o.noState && o.visit && o.once && o.dimin && o.meal && o.mealOnce && o.mealAgain && o.voice && o.advTab && o.fireTalk && o.panel && o.deed;
    return o;
  })()`);
})();
check(
  '60. 分隊巡視：帶便當巡視每天每分隊一次（同天越多間效果越小）、加菜金每分隊 7 天一次、巡視後聽到對局務的建言與近期火警感想（不再有修繕瑣事）、右欄可直接報停車輛',
  visit60.ok,
  visit60,
);

const life61 = (() => {
  const sb = createAppSandbox({ seed: 61 });
  return sb.run(`(() => {
    const o = {};
    const si = 3;
    const real = gameMinOfDay;
    const at = (m) => { gameMinOfDay = () => m; return stnLife(si, null); };
    const visit0 = S.visit;
    o.modes = at(450).mode === 'clean' && at(500).mode === 'brief' && at(1020).mode === 'gym' && at(1400).mode === 'night' && ['day', 'drill'].includes(at(600).mode);
    o.leadDay = (() => { gameMinOfDay = () => 1400; return stnLife(si, { id: 1 }).mode === 'day'; })();
    // 穿著：夜裡睡衣、健身運動服、白天勤務服
    o.cloth = stnCloth(at(1400), 'sit', 2) === 'pj' && stnCloth(at(1020), 'run', 1) === 'gym' && stnCloth(at(600), 'sit', 1) === 'duty';
    // 夜裡醒著的人都去睡（沒有打遊戲的晚上）或聚在電腦室
    const L = stnLayout(340, STN_H);
    const nl = at(1400);
    const r = stnLifeSeats(L, nl, 6, [], false);
    o.night = nl.gameNight ? r.seats.every((s) => s[4] === 'office') : r.seats.length === 0 && r.toBed === 6;
    o.brief = stnLifeSeats(L, at(500), 5, [], false).seats.every((s) => s[4] === 'brief');
    // 轄區近日火警：下午兩點開 AAR，洗衣間洗火場衣物
    const st = statsEnsure();
    st.hist.unshift({ id: 9999, day: S.day, ck: 'fire', nm: '住宅火警', addr: '', x: SPOT[si].x[0], y: SPOT[si].x[1], ok: 1 });
    o.aar = at(870).mode === 'aar' && at(600).afterFire;
    // 洽公事由：有火調案時會出現火災筆錄、民意高時有人送點心
    S.fi = { cases: [{ id: 1, st: 'open', x: SPOT[si].x[0], y: SPOT[si].x[1], day: S.day }], fx: [], log: [], nDone: 0, nFail: 0 };
    S.pub = Object.assign({}, S.pub, { v: 90 });
    const kinds = new Set();
    for (let m = 480; m < 1020; m += 5) { const v = stnVisitor(si, at(m)); if (v) kinds.add(v.k); }
    o.kinds = [...kinds].sort().join();
    o.visitor = kinds.has('fire') && kinds.has('snack') && kinds.size >= 4;
    o.noNight = stnVisitor(si, at(1400)) === null;
    // 義消：青壯年比例低時多是年紀大的
    const nm = SPOT[si].n;
    const key = civSectorOfStation(nm);
    civEnsure().sectors[key].youth = 0;
    const v0 = stnVols(si, at(1200));
    civEnsure().sectors[key].youth = 100;
    const v1 = stnVols(si, at(1200));
    o.vol = v0.length > 0 && v0.every((v) => v.old) && v1.every((v) => !v.old);
    // 平面圖下方的文字摘要
    gameMinOfDay = () => 500;
    STN_CACHE.key = '';
    const now = stnNowHTML(si, stnUnits(si));
    o.now = now.includes('stn-now') && (now.includes('勤前教育') || now.includes('出勤整裝中'));
    o.readonly = S.visit === visit0;
    gameMinOfDay = real;
    o.ok = o.modes && o.leadDay && o.cloth && o.night && o.brief && o.aar && o.visitor && o.noNight && o.vol && o.now && o.readonly;
    return o;
  })()`);
})();
check(
  '61. 分隊日常：依時段打掃、勤前教育、健身、夜裡只剩值宿（有時一群人打遊戲）；轄區火警後開 AAR、洗火場衣物；洽公事由隨火調與民意變化；義消年紀依青壯年比例',
  life61.ok,
  life61,
);

const mail62 = (() => {
  const sb = createAppSandbox({ seed: 62 });
  return sb.run(`(() => {
    const o = {};
    S.day = 10;
    S.visit = { day: 9, n: 1, at: {}, tot: 1, meal: { 3: 9 } };
    S.fi = { cases: [{ st: 'open' }, { st: 'open' }, { st: 'open' }], fx: [], log: [], nDone: 0, nFail: 0 };
    S.pub = Object.assign({}, S.pub, { v: 80 });
    hqGearStore().fire.suit = 'blend_drd';
    civEnsure().sectors.rural.youth = 20;
    const seen = new Set();
    for (let d = 10; d < 22; d++) { S.day = d; S.visit.meal[3] = d - 1; for (const m of mailLetters()) seen.add(m.k); }
    o.seen = ['meal', 'fi', 'snack', 'suit', 'volold'].filter((k) => seen.has(k));
    o.go = mailLetters().every((m) => (m.tone !== 'worry' && m.tone !== 'ask') || !!m.go);
    o.ok = o.seen.length === 5 && o.go;
    return o;
  })()`);
})();
check(
  '62. 局長信箱連動分隊日常：加菜金道謝、火調積案、民眾送點心、新防火衣、鄉間義消老化（有請求的信附前往按鈕）',
  mail62.ok,
  mail62,
);
