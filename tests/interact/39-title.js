// 標題畫面（新任／續任、存檔格）與成就
'use strict';
const { check, createAppSandbox } = require('./harness');

const o = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  o.quiet = !TITLE.on; // 測試模式不自動出現
  const seed = S.seed;
  titleOpen();
  o.hold = TITLE.on && mgmtHeld();
  o.first = titleMainHTML().includes('data-tt="new"') && !/data-tt="(back|go:)/.test(titleMainHTML());
  titleAct('new');
  titleAct('start:new');
  o.nw = !TITLE.on && !mgmtHeld() && S.seed === seed && S.money === 2000 && S.mode === 'new' && !GUIDE.off && GUIDE.i === 0 && stageLocked('ems');
  // 第一格有存檔：開新局改用下一個空格，不會蓋掉
  S.day = 9; S.t = DAY_LEN * 8 + 5;
  GUIDE.i = 3; guideSave();
  saveAuto();
  const s1 = JSON.stringify(saveRead(1));
  titleOpen('new', true);
  o.live = titleNewHTML().includes('上次存檔');
  titleAct('start:cont');
  o.cont = S.day === 1 && S.money === 1200 && S.mode === 'cont' && GUIDE.off && !stageLocked('ems') && !stageLocked('civil') && saveSlot === 2;
  saveAuto();
  o.keep = JSON.stringify(saveRead(1)) === s1 && !!saveRead(2);
  // 四格全滿：先問要覆寫哪一格
  saveWrite(saveSnapshot(), 3); saveWrite(saveSnapshot(), 4);
  S.day = 4; S.t = DAY_LEN * 3 + 5;
  titleOpen('new', true);
  titleAct('start:cont');
  o.ask = TITLE.on && TITLE.v === 'slot' && S.day === 4;
  titleAct('slot:3');
  o.picked = !TITLE.on && saveSlot === 3 && S.day === 1;
  // 讀回新任的那格：分階段開放照舊
  titleOpen('save');
  // 沙箱沒有畫面更新：直接一次讀完；分步與載入畫面由 web 測試在瀏覽器裡驗證
  saveLoadShow = (v, slot, from) => {
    const e = saveLoad(v, slot, from);
    if (!e) titleClose();
    return e;
  };
  titleAct('go:1');
  o.load = !TITLE.on && S.day === 9 && S.mode === 'new' && saveSlot === 1 && stageLocked('ems');
  titleAct('go:1');
  o.stored = JSON.parse(localStorage.getItem('hcfb.guide'));
  o.stored = o.stored.i === 3 && !o.stored.off;
  // 評鑑歸零：重新開始走標題畫面，沒有「返回遊戲」
  S.over = true;
  titleOpen('main', true);
  o.over = !TITLE.live && !titleMainHTML().includes('data-tt="back"');
  titleAct('new'); titleAct('start:cont');
  titleAct('slot:4');
  o.fresh = !S.over && S.day === 1 && S.rep === 100;
  return o;
})()`);
check('123a. 標題畫面：開著時暫停，新任有引導與較多經費、科室分階段', o.quiet && o.hold && o.first && o.nw, o);
check('123b. 續任沒有引導、科室全開；讀回新任存檔照原本階段與引導進度', o.cont && o.load && o.stored, o);
check('123c. 開新局不會蓋掉別的存檔，四格全滿先問覆寫哪一格', o.keep && o.live && o.ask && o.picked, o);
check('123d. 任期結束後可從標題畫面重新開始', o.over && o.fresh, o);

// 遊戲選單：存檔與聲音從秘書室、頂欄移到這裡
const mn = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  titleStart('cont', 1);
  S.day = 4; S.t = DAY_LEN * 3 + 5;
  titleOpen('main', true);
  o.main = ['back', 'save', 'snd', 'ach', 'new'].every((k) => titleMainHTML().includes('data-tt="' + k + '"')) && mgmtHeld();
  titleAct('save');
  const h = saveHTML(TITLE.live);
  o.live = TITLE.v === 'save' && ['save:1', 'auto:2', 'export', 'import'].every((k) => h.includes('data-save="' + k + '"'));
  saveAction('save:2');
  S.money += 77;
  const m = S.money;
  // 有進行中的局：先確認才讀取；離開這一頁就取消確認
  o.ask = !saveAction('load:2') && savePendHTML().includes('取代目前進度') && S.money === m;
  titleAct('main');
  o.drop = !savePend && !saveAction('confirm') && S.money === m;
  saveAction('load:2');
  o.done = saveAction('confirm') === true && S.money === m - 77 && saveSlot === 2;
  titleClose();
  // 訓練關卡中不能存檔、匯出
  saveAction('del:2'); saveAction('confirm');
  TRAIN.inc = 5;
  saveAction('save:3'); saveAction('export');
  o.train = !saveRead(3) && /data-save="save:1"[^>]*disabled/.test(saveHTML()) && /data-save="export"[^>]*disabled/.test(saveHTML());
  TRAIN.inc = null;
  // 沒有進行中的局：只能讀取、刪除、匯入，讀取不用再確認
  saveAction('save:3');
  titleOpen('save');
  const t = saveHTML(TITLE.live);
  o.title = !/data-save="(save:|auto:|export)/.test(t) && ['load:3', 'del:3', 'import'].every((k) => t.includes('data-save="' + k + '"')) && saveAction('load:3') === true;
  // 直接開到聲音頁（戰術畫面、快速指揮面板）：返回就回到遊戲
  titleOpen('snd', true);
  o.snd = TITLE.direct && titleBack().includes('data-tt="back"') && sfxPanelHTML().includes('id="sfxVol"');
  titleAct('back');
  o.back = !TITLE.on && !mgmtHeld();
  // 秘書室不再有存檔區塊；引導與主秘提示指到選單
  sel = HQ_ID; hqTab = 'sec';
  o.sec = !detailHTML().includes('data-save=');
  const g = GUIDE_STEPS[GUIDE_STEPS.length - 1];
  g.go();
  o.guide = g.d.includes('選單') && !g.d.includes('秘書室') && TITLE.on && TITLE.v === 'save' && SEC_TIPS.every((x) => !/秘書室.*存檔/.test(typeof x === 'string' ? x : ''));
  titleClose();
  return o;
})()`);
check(
  '138. 遊戲選單：存檔與聲音都在裡面，有局時讀取先確認、訓練中不能存，標題畫面只能讀取與匯入；秘書室不再有存檔',
  Object.values(mn).every((v) => v === true),
  mn,
);

const a = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  o.uniq = new Set(ACH_ALL.map((x) => x.id)).size === ACH_ALL.length;
  // 每項都有自己的圖示，沒有多餘或重複的；條件還沒公開的只顯示問號
  o.icon = ACH_ALL.every((x) => ACH_ART[x.id] && ACH_BG_OF[x.id]) && new Set(Object.values(ACH_ART)).size === ACH_ALL.length && Object.keys(ACH_ART).length === ACH_ALL.length;
  o.iconHid = (traitOpen() || !achHTML(true).includes(ACH_ART.tr_pine)) && !achHTML(true).includes(ACH_ART.tr_none) && achHTML(true).includes(ACH_ART_HID) && achHTML(true).includes(ACH_ART.first);
  o.nan = ACH_ALL.every((x) => Number.isFinite(x.v()) && achMax(x) > 0);
  const before = JSON.stringify(S);
  achCheck(); achHTML(true);
  o.pure = JSON.stringify(S) === before;
  o.none = achGot() === 0;
  // 測試模式不自動記
  const inc = { id: 1, k: 'ohca', pm: { ohcaRosc: true } };
  if (!KIND.ohca) inc.k = Object.keys(KIND)[0];
  achCase(inc, 1, null);
  o.off = !achCnt('rosc');
  ACH.off = false;
  achCase(inc, 0, null);
  o.fail = !achCnt('rosc');
  achCase(inc, 1, null);
  // 只有自己進過戰術畫面的才算
  const rep = { grade: 'S', ev: [] };
  const f = (tac) => achCase({ id: 2, k: 'mfire', pm: {}, tac }, 1, rep);
  f({}); o.ai = !achCnt('tac');
  f({ played: 1 }); o.tac = achCnt('tac') === 1;
  S.solved = 120;
  const got = achCheck().map((x) => x.id);
  o.got = got.join() === 'first,rosc,tac1';
  o.once = !achCheck().length;
  o.store = !!JSON.parse(localStorage.getItem('hcfb.ach')).d.rosc && !('ach' in S);
  // 救貓：動物救援、報案人說的是貓、有處理好
  const pet = (s, ok, k = 'animal') => achCase({ id: 4, k, pm: {}, log: [{ w: '台', s: '貓？' }, { w: '民', s }] }, ok, null);
  pet('狗掉到排水溝裡', 1); pet('有一隻貓卡在四樓', 0); pet('有一隻貓在叫', 1, 'mfire'); const c0 = achCnt('cat');
  pet(KIND.animal.dlg[0][0], 1); o.cat = c0 === 0 && achCnt('cat') === 1;
  // 一日救護量：只算同一天、處理好的救護案，逾時與其他案類不算
  const eg = [2, 7, 16, 22].map((n) => ACH_ALL.find((x) => x.id === 'ems' + n)), sd = S.day, ss = S.stats;
  S.stats = null;
  const rec = (k, ok, n) => { for (let i = 0; i < n; i++) statsRecord({ id: 900 + i, k, x: 1, y: 1, t0: S.t, log: [], pm: {} }, ok, 0); };
  const e = Object.keys(KIND).find((k) => KIND[k].cls === '救護'), hits = () => eg.filter((x) => x.v() >= achMax(x)).length;
  o.ems = eg.every((x) => x.v() === 0);
  rec(e, 1, 1); rec(e, 0, 9); rec('mfire', 1, 9); const e1 = hits();
  rec(e, 1, 6); const e7 = hits(), at7 = eg[0].v();
  S.day++; rec(e, 1, 15); const e15 = hits();
  rec(e, 1, 1); const e16 = hits(); rec(e, 1, 6);
  o.emsDay = [e1, e7, at7, e15, e16, hits()].join() === '0,2,7,2,3,4';
  S.day = sd; S.stats = ss;
  // 恃吾有以待之：城鎮韌性演習結算 B 以上才算；別的災害、評等不夠、一件都沒處理的不算
  const dr = ACH_ALL.find((x) => x.id === 'drill'), od = S.sday;
  const res = (r) => { S.sday = { log: [{ k: 'resilience', ok: 3, grade: 'B', ...r }] }; return dr.v(); };
  S.sday = undefined; const d0 = dr.v();
  o.drill = [d0, res({ k: 'typhoon' }), res({ grade: 'C' }), res({ ok: 0, grade: 'A' }), res({}), res({ grade: 'A' })].join() === '0,0,0,0,1,1';
  // 真的跑一次結算：終止的課目算沒完成
  const run = (ok, abort) => { S.sday = { log: [], cur: null, sched: null, seq: 2, next: 99, wrap: { id: 1, k: 'resilience', lv: 0, man: true, prep: {}, st: { n: 4, ok, fail: 0, abort, sF: 0, sR: 0, rep0: 90 } } }; sdaySettle(); return dr.v(); };
  o.drillRun = run(4, 0) === 1 && run(1, 3) === 0;
  S.sday = od;
  // 救要安全：91、95 含備用車全部 Lv.2 以上；跨縣市支援的車不算
  const am = ACH_ALL.find((x) => x.id === 'amblv2'), hit = () => am.v() >= achMax(am);
  const amb = S.units.filter((u) => isAmb(u) && fleetCounted(u)), lvTo = (u, n) => vehApplyToUnit(u, Object.assign(vehCloneCfg(u.cfg), { body: { ...u.cfg.body, chassis: n } }));
  const back = amb.map((u) => [u, vehCloneCfg(u.cfg)]);
  const b0 = hit();
  amb.forEach((u, i) => lvTo(u, i % 2 ? 2 : 3)); const b1 = hit();
  amb[0].rsv = 1; lvTo(amb[0], 1); const b2 = hit(), part = am.v() === amb.length - 1;
  amb[0].ma = 'x'; const b3 = hit(); delete amb[0].ma; delete amb[0].rsv;
  o.ambLv = amb.length > 5 && !b0 && b1 && !b2 && part && b3;
  for (const [u, c] of back) vehApplyToUnit(u, c);
  // 什麼風把您吹來這裡：真的按巡視；鄉間與山區分隊才算，市區分隊與旗洲不算
  const fr = ACH_ALL.find((x) => x.id === 'far'), at2 = (n) => SPOT.findIndex((s) => s.n === n), ov = S.visit, om = S.money;
  const go = (n) => { S.visit = undefined; S.money = 999; return [stnAct('visit', at2(n)), fr.v()].join(); };
  S.visit = undefined; const f0 = fr.v();
  o.far = f0 === 0 && go('苓和') === 'true,0' && go('旗峰') === 'true,1' && go('旗洲') === 'true,0' && go('林港') === 'true,1';
  S.visit = ov; S.money = om;
  // 萬事屋：每種為民服務都由本局處理好才算；轉報出去、逾時不算，轉報被退回仍由本局處理的算
  const cv = ACH_ALL.find((x) => x.id === 'civic'), ks = [...KIND_SET.civic];
  ACH.k = {};
  const done = (k, ok, p) => achCase({ id: 5, k, pm: {}, log: [], ...p }, ok, null);
  done(ks[0], 0); done(ks[1], 1, { defl: 1 }); const k0 = cv.v(), met = Object.keys(ACH.k).length;
  done(ks[1], 1, { defl: 1, pm: { special: true } }); const k1 = cv.v();
  ks.slice(2).forEach((k) => done(k, 1)); const k9 = cv.v() === achMax(cv) - 1 && achHTML(true).includes('還差：' + KIND[ks[0]].n + '<');
  done(ks[0], 1); done(ks[0], 1);
  o.civic = k0 === 0 && met === 2 && k1 === 1 && k9 && cv.v() === achMax(cv) && JSON.parse(localStorage.getItem('hcfb.ach')).k[ks[0]] === 2;
  // 不能比拇指大（化災）、叫叫伸拋划（救生）：每種都處理好才算，只遇到（逾時）不算
  o.every = ['hazchem', 'lifesave'].every((id) => {
    const a = ACH_ALL.find((x) => x.id === id), hs = [...KIND_SET[id]];
    hs.forEach((k) => done(k, 0)); const h0 = a.v(); hs.slice(1).forEach((k) => done(k, 1)); const h1 = a.v() === hs.length - 1; done(hs[0], 1);
    return h0 === 0 && h1 && a.v() === achMax(a);
  });
  // 確認現場環境是否安全：救護種類全部遇過，沒處理好也算；還差很多時只列前幾種
  const ea = ACH_ALL.find((x) => x.id === 'emsall'), es = [...KIND_SET.emsMeet]; es.forEach((k) => delete ACH.k[k]);
  const e0 = ea.v(), er = ea.r(); es.slice(1).forEach((k) => done(k, 0)); const e9 = ea.v() === es.length - 1 && ea.r() === '還差：' + KIND[es[0]].n; done(es[0], 0);
  o.emsall = e0 === 0 && er.includes('還差 ' + es.length + ' 種') && er.endsWith('…') && e9 && ea.v() === achMax(ea) && es.every((k) => KIND[k].cls === '救護');
  // 左手護胎頭，右手護會陰：急產案處理好才算，逾時不算
  const br = ACH_ALL.find((x) => x.id === 'birth'), br0 = br.v(); done('birth', 1); o.birth = br0 === 0 && br.v() === 1;
  // 萬中選一的勇者呀：玩家自己推播才算（有沒有人接單都算），自動推播、訓練、已推播過的不算
  const pn = ACH_ALL.find((x) => x.id === 'pioneer'), pc = (p) => ({ id: 6, k: 'ohca', z: 'city', pio: 0, t0: 0, log: [], radio: [], pm: {}, ...p });
  const p0 = pc(); callPioneer(p0); const v0 = pn.v();
  achPioneer(p0); achPioneer(pc({ train: 1 })); const v1 = pn.v();
  const im = spawn({ k: 'choke' }); im.pio = 0; INC_CLICK.ext('pio', im); 
  o.pio = v0 === 0 && v1 === 0 && pn.v() === 1 && im.pio !== 0;
  S.inc = S.inc.filter((x) => x !== im);
  // 咦不是回歸農業局了嗎?：捕蜂、捉蛇由本局出勤處理好才算，轉給農業局、逾時不算
  const bs = ACH_ALL.find((x) => x.id === 'beesnake'), bk = { ...ACH.k }; delete ACH.k.bee; delete ACH.k.snake;
  done('bee', 1, { defl: 1 }); done('snake', 0); const bn0 = bs.v(); done('snake', 1); const bn1 = bs.v(); delete ACH.k.snake; done('bee', 1);
  o.bs = bn0 === 0 && bn1 === 1 && bs.v() === 1; ACH.k = bk;
  // 28秒、27秒、26秒、3250秒：真的堵死一條路，車陣停滯滿 8 秒回報才算；外縣市支援、訓練案不算
  const jm = ACH_ALL.find((x) => x.id === 'jam'), ji = S.inc, ju = S.units, jt = S.t, rk = RD.findIndex((v, k) => v === 3 && Math.floor(k / N) > OX + 10 && k % N > OY + 10);
  const jx = Math.floor(rk / N), jy = rk % N, jc = { ...pc(), k: 'mfire', x: jx, y: jy, ax: jx, ay: jy };
  S.inc = [jc, { ...pc(), id: 99988, k: 'pileup', x: jx, y: jy, ax: jx, ay: jy, pol: 0, rdq: 1, pm: { lvl: 3 } }];
  trafficRebuildGrid(true); for (let i = 0; i < 4; i++) trafficRebuildGrid(false);
  const stuck = (p, train) => {
    const u = { si: 0, code: '11', cs: '測11', x: jx, y: jy, st: 'go', inc: 6, path: [[jx + 1, jy, 0]], ...p }; jc.train = train; S.units = [u]; reindex();
    const a = jm.v(); trafficUnitSlow(u, rk); S.t += 5; trafficUnitSlow(u, rk); const b = jm.v(); S.t += 4; trafficUnitSlow(u, rk); S.t = jt;
    return [b - a, jm.v() - a].join();
  };
  o.jam = [stuck({ ma: 1 }, 0), stuck({}, 1), stuck({}, 0)].join(' ') === '0,0 0,0 0,1';
  S.inc = ji; S.units = ju; reindex(); trafficRebuildGrid(true);
  // 被尾刀、究極尾刀：只看進線時刻 07:50～08:00；後者要能進戰術畫面；沒處理好也算、訓練案不算
  const lh = ACH_ALL.find((x) => x.id === 'lasthit'), lt = ACH_ALL.find((x) => x.id === 'lasttac'), li = S.inc;
  const late = (k, min, p) => { S.inc = [pc({ k, t0: DAY_LEN * 3 + ((min - 360) / 1440) * DAY_LEN + 0.01, ...p })]; return [lh.v(), lt.v()].join(''); };
  const lr = [late('bee', 469), late('mfire', 469), late('bee', 470), late('mfire', 470), late('mfire', 480), late('mfire', 481), late('mfire', 1195), late('mfire', 477, { train: 1 })].join(' ');
  late('mfire', 477); const lc = S.inc[0]; S.inc = []; const l0 = lh.v() + lt.v(); achCase(lc, 0, null);
  o.late = lr === '00 00 10 11 11 00 00 00' && l0 === 0 && lh.v() === 1 && lt.v() === 1; S.inc = li;
  // Squawk 7700：真的開一件迫降。剛通報不算，進入最後進場才算；返航、已在地面的小飛機、訓練案不算
  const sq = ACH_ALL.find((x) => x.id === 'sq7700'), oi = S.inc, t0 = S.t;
  const fly = (k, p) => { S.inc = []; const c = spawn({ k, ...p }); S.inc = [c]; return c; };
  const ldAt = (c) => { const a = sq.v(); S.t = c.ldg.at - 10; ldgStep(c, 0.1, null); const b = sq.v(); S.t = t0; return a + ',' + b; };
  const c1 = fly('airlanding', { ldg: 1 }), r1 = ldAt(c1); c1.train = 1; const r2 = sq.v();
  const r3 = ldAt(fly('aircraft', { ldg: 1 })), r4 = ['cabinsmoke', 'precaut', 'turbhurt'].map((k) => ldAt(fly(k, { ldg: 1 }))).join('|');
  const c5 = fly('aircraft', { down: 1 }); c5.rev = 1; const r5 = sq.v();
  const c6 = fly('airlanding', { down: 1 }), r6 = sq.v(); c6.rev = 1;
  o.sq = [r1, r2, r3, r4, r5, r6, sq.v()].join(' ') === '0,1 0 0,1 0,0|0,0|0,0 0 0 1';
  S.inc = oi;
  // 解鎖橫幅：一次一張排隊，超過兩項併成一張；新成就有標記，離開成就頁就清掉
  ACHP.q.length = 0; ACHP.cur = true;
  const L = ACH_ALL.slice(0, 5); for (const x of L) ACH.d[x.id] = 1;
  achPop(L.slice(0, 2)); const q2 = ACHP.q.length; achPop(L.slice(0, 3));
  o.pop = q2 === 2 && ACHP.q.length === 3 && ACHP.q[0].includes(L[0].n) && ACHP.q[2].includes('一次解鎖 3 項');
  for (const x of L) if (!['first', 'rosc'].includes(x.id)) delete ACH.d[x.id];
  ACHP.q.length = 0; ACHP.cur = false;
  ACH.n = ['first']; o.fresh = achHTML(true).split(' got new').length === 2;
  titleOpen('ach', true); const keep = ACH.n.length; titleClose(); o.seen = keep === 1 && !ACH.n.length;
  // 支援到場：警力、國軍真的到了現場才算；訓練關卡不算
  const ts = ['reserve', 'infantry', 'npasog', 'marine', 'swat'], su = (t) => ACH_ALL.find((x) => x.id === 'sup_' + t).v();
  const put = (x) => (S.inc = [x]), old = S.inc;
  o.sup = ts.every((t) => {
    put({ id: 3, tac: { rtf: { pol: [{ tier: 'patrol' }] } } }); const a = su(t);
    put({ id: 3, train: 5, tac: { rtf: { pol: [{ tier: t }] } } }); const b = su(t);
    put({ id: 3, tac: {}, tacS: [{}, { rtf: { pol: [{ tier: t }] } }] });
    return !a && !b && su(t) === 1 && ts.every((u) => u === t || !su(u)) && !!TAC_POL_TIER[t];
  });
  put({ id: 3, tac: { mil: { tier: 'reserve', on: 0 } } }); const wait = su('reserve');
  S.inc[0].tac.mil.on = 1; o.mil = !wait && su('reserve') === 1 && !su('infantry');
  // 國道上的奇蹄目：國道警察到了國道案件現場才算，市區案件的警察、還在路上、訓練不算
  const hp = (k, pol, train) => { put({ id: 3, k, pol, train }); return ACH_ALL.find((x) => x.id === 'sup_hwp').v(); };
  o.hwp = [hp('hiway', POL_ST.going), hp('rtc', POL_ST.here), hp('hiway', POL_ST.here, 5), hp('hiway', POL_ST.here), hp('pileup', POL_ST.here)].join('') === '00011';
  S.inc = old;
  // 每項都有副標題；名稱還沒公開的成就不顯示副標題
  const tn = ACH_ALL.find((x) => x.id === 'tr_none'); delete ACH.d.tr_none; const q0 = achHTML(false).includes(tn.q); ACH.d.tr_none = 1;
  o.sub = ACH_ALL.every((x) => x.q) && !q0 && achHTML(false).includes(tn.q); delete ACH.d.tr_none;
  // 定海安民：做滿兩任並續聘才算
  const T = termEnsure(), t2 = ACH_ALL.find((x) => x.id === 'term2');
  const at = (n) => { T.n = n; return t2.v() >= achMax(t2); };
  o.term = !at(1) && !at(2) && at(3);
  T.n = 2; ACH.c.rosc = 3; delete ACH.d.rosc10;
  o.html = achHTML(true).includes('3 / 10') && !achHTML(false).includes('3 / 10') && achHTML(false).includes('定海神針');
  return o;
})()`);
check(
  '124. 成就：條件正確、只算自己指揮的、每項只解鎖一次、不影響模擬與存檔',
  Object.values(a).every((v) => v === true),
  a,
);

const bk = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const say = (d) => { S.day = d; return secLoreOfDay(d); };
  const mails = () => { const L = []; for (let d = 1; d < 36; d++) { S.day = d; L.push(...mailLetters()); } return L; };
  const txt = () => mails().map((m) => m.body).join('|') + secEpilogueLines().join('|') + roeLoreNote('std') + ccChiefSay();
  // 新任與沒有模式的舊存檔：維持原本的說法
  const base = txt();
  S.mode = 'new';
  o.same = txt() === base && say(1) === '' && say(3) === SEC_LORE[3];
  S.mode = 'cont';
  const back = txt();
  o.diff = back !== base;
  o.d1 = say(1).includes('歡迎回來') && say(3) !== SEC_LORE[3];
  o.share = say(14) === SEC_LORE[14] && say(7) === '';
  o.d6 = (S.day = 6, mailLetters()[0].subj === '你還是回來了');
  o.hi = (S.day = 2, mailLetters().some((m) => m.k === 'back'));
  o.epi = secEpilogueLines().some((l) => l.includes('識別證')) && secEpilogueLines().at(-1).includes('紙條');
  // 主秘開局第一句就是回鍋版（續任科室全開，不會被階段介紹蓋掉）
  S.day = 1; S.stageAll = 1;
  o.chief = secChiefSay().h.includes('歡迎回來');
  // 續任版不該出現把局長當外地人的說法，也不該有沒接好的字
  const all = back + Object.values(SEC_LORE_BACK).join('|');
  o.clean = !/undefined|外地調來|不熟港都/.test(all);
  return o;
})()`);
check(
  '125. 續任模式的背景差分：局長是被找回來的老主管，主秘、來信、作戰規則與結局換說法；新任與舊存檔不變',
  Object.values(bk).every((v) => v === true),
  bk,
);

const rs = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, own = () => S.units.filter((u) => vehCanOld(u.code) && fleetCounted(u));
  o.norm = !S.units.some(vehOld) && tacVehLv(S.units.find((x) => x.code === '16')) === 1;
  titleStart('cont', 1);
  o.cont = !S.units.some(vehOld) && !S.cc.old;
  S.t = 1;
  titleStart('rescue', 2);
  o.old = own().length > 80 && own().every((u) => vehOld(u) && tacVehLv(u) === 0 && u.vstats.speedMult < 1 && u.vstats.airMult < 1);
  o.other = S.units.filter((u) => !vehCanOld(u.code)).every((u) => !vehOld(u));
  o.start = pubGet() === 35 && S.hz.rel.pol === 35 && S.hz.rel.med === 30 && S.hr.morale === 50 && S.money === ECON.startMoney && stageAllOn() && !GUIDE.on;
  o.seat = Math.round(ccJobT()) === 24;
  // 專款：老車保養不因車況變貴、大修免費；換成新車後照一般計價
  const u = own().find((x) => x.code === '11'), m = fleetCommonMap();
  u.cond = 90; const hi = fleetMaintOf(u, m); u.cond = 30;
  o.fund = fleetMaintOf(u, m) <= hi * 1.2 && fleetOvhInfo(u).cost === 0 && fleetBreakP(u) === 0;
  // 存讀檔：老車、模式與派遣系統都還在
  const snap = saveSnapshot();
  reset(); saveApply(snap);
  o.load = S.mode === 'rescue' && S.cc.old === 1 && own().every(vehOld);
  // 汰換新車、升級底盤都會變成一般車；升級要花錢；範本不會存成老車
  const v = own().find((x) => x.code === '11');
  const up = vehCloneCfg(v.cfg); up.body.chassis = 1;
  o.up = vehDiffCost('11', v.cfg, up) > 0 && vehTotalValue(v) > 0;
  S.money = 99999; fleetAct('replace', v.id);
  o.replace = !vehOld(v) && v.vstats.chassisLv === 1;
  vehSetTemplate('16', own().find((x) => x.code === '16').cfg);
  o.tpl = vehGetTemplate('16').body.chassis === 1;
  // 發不動：一定有別的同型車遞補出勤；全市只剩這一輛時原車晚一點出門
  const I = spawnK({ k: 'mfire' });
  const keep = rng;
  rng = () => 0; // 一定發不動
  const a = nearest(I, ['11']);
  const ok = send(I, a);
  const b = S.units.find((x) => x.inc === I.id);
  o.sub = ok && a.st === 'oos' && b && b !== a && b.code === '11' && sentAs(I, a) === b;
  const c = S.units.find((x) => x.code === '11' && x.st === 'idle' && x !== a && x !== b && vehOld(x) && fleetCanRun(x) && etaTo(x, I) !== null);
  for (const x of S.units) if (x.code === '11' && x !== c && x.st === 'idle') x.st = 'oos';
  o.retry = send(I, c) && c.inc === I.id && c.turn >= OLD_RETRY_T;
  rng = keep;
  // 這個世界沒有老局長
  const T = [];
  S.stageAll = 1;
  for (let d = 1; d <= 60; d++) {
    S.day = d; S.t = d * 360 - 300;
    T.push(secLoreOfDay(d), secLegacySay(), mailHeader(), ...mailLetters().map((x) => x.from + x.subj + x.body));
    for (let s = 0; s < 8; s++) { const n = opLoreNews(s), p = opLoreComment(s); if (n) T.push(n.text); if (p) T.push(p.text); }
  }
  T.push(...secEpilogueLines(), ccChiefSay(), roeLoreNote('std'), roeLoreNote('x'), roeLoreQuote('x'), SEC_TIPS.join('|'));
  const bad = T.filter((x) => /老局長|延誤案|undefined/.test(x));
  o.world = !bad.length || bad.slice(0, 3);
  o.tale = T.some((x) => x.includes('凱歌路')) && secLoreOfDay(1).includes('鑰匙');
  return o;
})()`);
check(
  '126. 臨危受命：主力車全是老車、信任低、派遣佔席加倍；發不動一定有遞補；保養由專款負擔；沒有老局長的痕跡',
  Object.values(rs).every((v) => v === true),
  rs,
);

const rb = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, own = (si) => S.units.filter((u) => u.si === si && vehCanOld(u.code) && fleetCounted(u));
  // 其他模式完全沒有重建
  titleStart('cont', 1);
  o.off = rbState(2) === '' && rbMgmtHTML() === '' && rbStnHTML(2) === '' && rbProg() === 1 && rbPubTop() === 100 && rbMorDown() === 0 && !termEnsure().y.goals.some((k) => k.startsWith('rb'));
  S.t = 1;
  titleStart('rescue', 2);
  o.goals = termEnsure().y.goals.join() === 'rbcc,rbstn,rbcity' && termGoalState().every((g) => !g.ok);
  // 額度：開局 4 個、每 3 天 1 個，撥到 17 個為止
  o.credit = rbLeft() === 4 && rbEarned(3) === 4 && rbEarned(4) === 5 && rbEarned(40) === 17 && rbEarned(39) === 16 && rbEarned(200) === 17;
  o.html = (rbMgmtHTML().match(/data-rebuild=/g) || []).length === 17 && rbStnHTML(2).includes('data-rebuild="2"') && hqPending().mgmt === 1;
  // 開工：同車種留一輛、大約一半停下來；出勤中的車不會被抓回來
  const away = own(2).find((u) => u.code === '11');
  away.st = 'work';
  HQ_CLICK.rebuild('2');
  const held = own(2).filter(rbHeld).length;
  o.half = held >= 4 && held <= own(2).length / 2 + 1 && away.st === 'work' && rbState(2) === 'on' && rbLeft() === 3;
  o.codes = ['11', '91'].every((c) => own(2).some((u) => u.code === c && !rbHeld(u)));
  o.again = !!rbStart(2) && rbLeft() === 3;
  rbStart(RB_CC); rbStart(3); rbStart(4);
  o.none = rbLeft() === 0 && rbStart(5).includes('第 4 天') && rbState(5) === 'old';
  // 施工中的車不會自己復歸，也不能拿去大修
  const h = own(2).find(rbHeld);
  for (let i = 0; i < 100; i++) stepUnit(h, 1);
  o.hold = rbHeld(h) && !fleetAct('ovh', h.id) && rbHeld(h) && !oosCanReturn(h);
  // 存讀檔：施工中的分隊接著施工
  const snap = saveSnapshot();
  reset(); saveApply(snap);
  rbStep();
  o.load = rbState(2) === 'on' && own(2).some(rbHeld) && rbLeft() === 0;
  // 第二天：第一批換好、輪第二批；還在外面的車返隊才換
  const first = own(2).filter(rbHeld), out = own(2).find((u) => !rbHeld(u));
  S.day = 2; rbDaily(); rbStep();
  o.swap = first.every((u) => !vehOld(u) && u.st === 'idle' && u.cond === 100) && own(2).some((u) => vehOld(u) && rbHeld(u));
  const go = own(2).find((u) => vehOld(u));
  go.st = 'back';
  S.day = 3; const p0 = pubGet(), l0 = S.hz.rel.pol; rbDaily(); rbStep();
  o.late = rbState(2) === 'done' && vehOld(go) && go.st === 'back';
  go.st = 'idle'; rbStep();
  o.done = own(2).every((u) => !vehOld(u) && !rbHeld(u)) && !S.cc.old && Math.round(ccJobT()) === 12 && rbDoneN() === 4 && rbStnN() === 3 && pubGet() > p0 && S.hz.rel.pol > l0;
  o.city = termGoalState().find((g) => g.k === 'rbcity').ok && termGoalState().find((g) => g.k === 'rbcc').ok;
  // 重建進度決定民意與士氣能回到多高
  const lo = rbPubTop(), mo = rbMorDown();
  for (let si = 0; si < NST0; si++) rbEnsure().done[si] = 3;
  o.trust = lo < 60 && mo > 8 && rbPubTop() === 100 && rbMorDown() === 0 && rbLeft() === 0;
  o.hist = termGoalState().find((g) => g.k === 'rbstn').v === 16;
  // 三個年度的重建目標，之後回到一般施政目標
  const T = S.term, ks = [];
  for (T.yr = 1; T.yr <= 4; T.yr++) ks.push(termPickGoals(T).some((k) => k.startsWith('rb')));
  T.yr = 1; T.n = 2;
  o.years = ks.join() === 'true,true,true,false' && !termPickGoals(T).some((k) => k.startsWith('rb'));
  // 一般施政目標的抽籤不會抽到重建目標
  T.yr = 4;
  for (let s = 1; s <= 200 && o.years; s++) { S.seed = s; T.mayor = s % TERM_MAYORS.length; o.years = !termPickGoals(T).some((k) => TERM_GOALS[k].rb); }
  T.yr = 1;
  T.n = 1;
  // 錯過第 5 天就不能補
  S.rb = null; S.cc.disp = 1; S.day = 6; rbDaily(); S.cc.disp = 2;
  o.miss = !termGoalState().find((g) => g.k === 'rbcc').ok;
  return o;
})()`);
check(
  '127. 分隊重建：額度、分兩批換車、留一半出勤、存讀檔接續、完工效果、三個年度的重建目標；其他模式不受影響',
  Object.values(rb).every((v) => v === true),
  rb,
);

const story = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  // 開場：選臨危受命先看故事，收下鑰匙才開局；其他模式直接開局
  titleOpen('new'); titleAct('start:rescue');
  o.intro = TITLE.on && TITLE.v === 'intro' && titleIntroHTML().includes('data-tt="take:rescue"') && S.mode !== 'rescue';
  titleAct('take:rescue');
  o.take = !TITLE.on && S.mode === 'rescue' && S.units.some(vehOld);
  const day = (d) => { S.day = d; S.t = d * 360 - 300; };
  const fin = (n, d) => { rbEnsure().done = {}; rbEnsure().on = []; for (let i = 0; i < n; i++) S.rb.done[i] = d; };
  // 主秘：完工隔天說那一隊的事，全部完成後交還職章，沒有進度時不亂說
  day(11); fin(0, 0); o.none = secLoreOfDay(11) === '';
  fin(1, 11); o.one = secLoreOfDay(11).includes(stnName(0));
  fin(16, 41); o.seal = secLoreOfDay(41).includes('職章');
  // 家屬來信：兩封依進度、最後一封在全部完成後；排第一、那天沒有日常趣事
  const fam = (d) => { day(d); return mailLetters().filter((m) => m.tone === 'fam'); };
  fin(0, 0); const f1 = fam(9), f1b = fam(10), f2 = fam(24);
  fin(8, 8); const g1 = fam(9), g2 = fam(24);
  fin(16, 41); const f3 = fam(42);
  o.fam = [f1, f1b, f2, g1, g2, f3].every((x) => x.length === 1) && f1[0].body !== g1[0].body && f2[0].body !== g2[0].body && f3[0].k === 'fam3' && !fam(30).length;
  fin(0, 0); day(9); const L9 = mailLetters();
  o.famTop = L9[0].tone === 'fam' && !L9.some((m) => ['kid', 'coffee', 'dog', 'rookie', 'fruit'].includes(m.k));
  // 信件與新聞跟著重建進度；有請求的信都指得到地方
  const keys = new Set(), txt = [];
  const walk = (a, b) => { for (let d = a; d <= b; d++) { day(d); for (const m of mailLetters()) { keys.add(m.k); txt.push(m.body); if ((m.tone === 'ask' || m.tone === 'worry') && !m.go) o.go = m.k; } for (let s = 0; s < 60; s++) { const n = opLoreNews(s), p = opLoreComment(s); if (n) txt.push(n.text); if (p) txt.push(p.text); } } };
  walk(1, 6); fin(3, 12); S.rb.done[-1] = 12; walk(12, 16); fin(16, 41); walk(41, 48);
  o.keys = ['rescue', 'rbdone', 'rbwait', 'rbcc', 'fam3'].filter((k) => !keys.has(k)).join() || true;
  o.news = ['重建完工', '重建完成'].every((x) => txt.some((t) => t.includes(x)));
  // 派遣席、市長室、作戰規則、分隊閒聊都有這個世界的說法
  S.cc.disp = 1; const c1 = ccChiefSay(); S.cc.disp = 2; const c2 = ccChiefSay();
  o.cc = c1 !== c2 && c2.includes('旁邊有人');
  S.term = null; termEnsure(); fin(0, 0); const h0 = cityHallHTML(); o.city = Object.values(CITY_SAY_RESCUE).flat().some((x) => h0.includes(x)); S.term.n = 2; o.city = o.city && !Object.values(CITY_SAY_RESCUE).flat().some((x) => cityHallHTML().includes(x)); S.term.n = 1;
  o.roe = roeLoreNote('std') !== roeLoreNote('x') && roeLoreNote('std').includes('拍板');
  o.talk = rescueStnLines(2).length > 0; fin(16, S.day); o.talk = o.talk && rescueStnLines(2).some((l) => l[0].includes('發動'));
  // 結局依完成幾隊不同
  const ep = [0, 3, 9, 16].map((n) => { fin(n, 20); return secEpilogueLines().join(''); });
  o.epi = new Set(ep).size === 4 && ep[3].includes('一個都沒漏掉');
  o.clean = ![...txt, ...ep, c1, c2, h0, roeLoreNote('std'), roeLoreNote('x')].some((x) => /老局長|延誤案|undefined|NaN/.test(x));
  // 其他模式不受影響
  S.mode = 'cont';
  o.other = !rescueStnLines(2).length && !fam(9).length && !ccChiefSay().includes('旁邊有人的時候');
  if (o.go === undefined) o.go = true;
  return o;
})()`);
check(
  '128. 臨危受命的故事：開場、主秘與家屬來信跟著重建進度、三種以上結局；沒有老局長的痕跡、其他模式不受影響',
  Object.values(story).every((v) => v === true),
  story,
);

const mall = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  // 其他模式沒有這場火、沒有成就進度
  titleStart('cont', 1); TITLE.on = false;
  S.day = 30; S.t = 29 * 360 + 300; mallStep(0.05);
  o.other = !S.mall && !S.inc.some((i) => i.nm === '老商場火警') && !mallPrevHTML() && ACH_LIST.find((g) => g.g === '臨危受命').l.every((a) => a.v() === 0);
  const at = (d, h) => { S.day = d; S.t = (d - 1) * 360 + ((h - 6) / 24) * 360; };
  const fresh = () => { titleStart('rescue', 1); TITLE.on = false; S.over = false; at(1, 8); return mallEnsure(); };
  const M0 = fresh();
  o.site = M0.at === 30 && SPOT[kpiHome(M0.x, M0.y, NST0)].n === '前津' && !LMKC.has(K(M0.x, M0.y));
  // 前三天才有預兆：信件、預防科的複查按鈕、前一天主秘提醒
  at(26, 9); o.quiet = !mallPrevHTML() && !mailLetters().some((m) => m.k === 'rbmall');
  at(27, 9); const L = mailLetters().find((m) => m.k === 'rbmall');
  o.note = mallPrevHTML().includes('data-mallchk') && !!L && L.go.tab === 'prev' && prevPending() > 0 && secLoreOfDay(29).includes('等您一句話');
  const lim = mallLimit(); mallCheck();
  o.chk = S.mall.chk === 27 && mallLimit() > lim && !mailLetters().some((m) => m.k === 'rbmall') && secLoreOfDay(29).includes('複查過了');
  const l2 = mallLimit(); for (const n of MALL_CITY) rbEnsure().done[SPOT.findIndex((s) => s.n === n)] = 20;
  o.stn = mallLimit() > l2;
  // 第 30 天深夜才起火；特殊日順延；只發生一次
  at(30, 20); mallStep(0.05); o.wait = !S.mall.id;
  at(30, 23); sdayS().cur = /** @type {any} */ ({}); mallStep(0.05); o.sday = !S.mall.id; S.sday.cur = null;
  const n0 = S.inc.length; mallStep(0.05); mallStep(0.05);
  const inc = findInc(S.mall.id);
  o.fire = S.inc.length === n0 + 1 && inc.addr === '富安商場' && inc.k === 'deptfire' && inc.need.some((g) => g.c.includes('71')) && !mallPrevHTML();
  const T = tacVar(inc); o.tac = T.f[0] === 5 && T.b === 0 && T.spk === 2 && T.ofF === 3 && inc.pm.sc[0].includes('四樓');
  // 存讀檔接得上
  const snap = JSON.parse(JSON.stringify(saveSnapshot())); o.save = snap.s.mall.id === inc.id && snap.s.mall.chk === 27;
  // 交給現場：到齊秒數決定；逾時一定來不及；親自指揮看實際救援
  const end = (f) => { S.mall.res = null; S.mall.arr = 0; inc.tac = null; const ok = f(); mallClose(inc, ok === undefined ? 1 : ok); return S.mall.res.lost; };
  o.ok = end(() => { S.mall.arr = mallLimit(); }) === 0;
  const good = secLoreOfDay(S.day), gc = lineFirst(CC_SAY_LINES), gv = ACH_ALL.find((a) => a.id === 'rbmall').v();
  o.late = end(() => { S.mall.arr = mallLimit() + 1; }) === 1 && end(() => {}) === 1 && end(() => { S.mall.arr = 10; return 0; }) === 1;
  const bad = secLoreOfDay(S.day), bc = lineFirst(CC_SAY_LINES), bv = ACH_ALL.find((a) => a.id === 'rbmall').v();
  o.say = good !== bad && gc !== bc && good.includes('都出來了') && gv === 1 && bv === 0;
  const B = (l) => /** @type {any} */ ({ lost: l, cells: [] });
  o.played = end(() => { S.mall.arr = 999; inc.tac = B(0); }) === 0 && end(() => { S.mall.arr = 10; inc.tac = B(2); }) === 1;
  // 親自指揮時受困者的狀況隨時間變差，準備越多撐越久
  const drain = (chk) => { S.mall.res = null; S.mall.chk = chk; const x = { vic: 1, vh: 1 }; inc.tac = /** @type {any} */ ({ lost: 0, cells: [x] }); mallStep(1); return 1 - x.vh; };
  o.drain = drain(0) > drain(27) && drain(27) > 0;
  // 結局、新聞跟著結果
  inc.tac = null; const ep = (l) => { S.mall.res = { day: S.day, lost: l }; return secEpilogueLines().join(''); };
  o.epi = ep(0) !== ep(1) && ep(0).includes('走出來');
  const news = (l) => { S.mall.res = { day: S.day, lost: l }; const t = []; for (let s = 0; s < 80; s++) { const n = opLoreNews(s), p = opLoreComment(s); if (n) t.push(n.text); if (p) t.push(p.text); } return t.join('|'); };
  o.news = news(0).includes('全員平安') && news(1).includes('獻花') && !news(1).includes('全員平安');
  // 功能加入前的存檔已過第 30 天：三天後才起火
  S.mall = null; at(40, 9); o.old = mallEnsure().at === 43 && mallNoted();
  // 成就
  const ach = (id) => ACH_ALL.find((a) => a.id === id).v();
  rbEnsure().done = { [-1]: 5, 2: 6 }; o.ach = ach('rb1') === 1 && ach('rbcc') === 1 && ach('rball') === 1;
  rbEnsure().done = { [-1]: 6 }; o.ach = o.ach && ach('rb1') === 0 && ach('rbcc') === 0;
  return o;
})()`);
check(
  '129. 第 30 天的老商場火警：預兆、複查、深夜起火、結果看準備與實際救援；專屬成就；其他模式沒有這場火',
  Object.values(mall).every((v) => v === true),
  mall,
);

const ln = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, r0 = JSON.stringify(S.rng ?? null), ok = (c) => lineFirst([{ ...c, t: 'y' }]) === 'y';
  termEnsure(); S.day = 10; S.term.n = 1; S.cc.disp = 2; delete S.mode;
  o.any = ok({});
  // 沒有模式的舊存檔當作新任；沒有體質的存檔不會出現體質的台詞
  o.mode = ok({ mode: 'new' }) && !ok({ mode: 'cont' }) && ok({ mode: ['new', 'cont'] }) && (S.mode = 'cont', ok({ mode: 'cont' }) && !ok({ mode: 'new' }));
  o.trait = !ok({ trait: 'murphy' }) && (S.trait = 'murphy', ok({ trait: 'murphy' }) && ok({ trait: ['hero', 'murphy'] }) && !ok({ trait: 'hero' }));
  // 範圍含下限、不含上限；單一數字是剛好等於
  o.day = ok({ day: 10 }) && !ok({ day: 9 }) && ok({ day: [10] }) && !ok({ day: [1, 10] }) && ok({ day: [10, 11] }) && !ok({ day: [11] });
  o.act = ok({ act: { disp: [2] } }) && !ok({ act: { disp: [3] } }) && ok({ act: { cert: false } }) && !ok({ act: { cert: true } }) && !ok({ act: { disp: 2, cert: true } });
  const sh = legacyShift();
  o.shift = ok({ shift: [sh] }) && !ok({ shift: [0, sh] });
  o.on = ok({ on: (x) => x.day === 10 && x.a.disp === 2 }) && !ok({ on: () => false });
  // 淡出與浮現的話題：同一天只會有一種，結果固定
  const era = (d) => (S.day = d, [ok({ old: 'k' }), ok({ now: 'k' })]);
  const E = []; for (let d = 1; d < 80; d++) { const a = era(d); E.push(a[0] !== a[1] && String(era(d)) === String(a) ? a[1] : null); }
  o.era = !E.includes(null) && E.includes(true) && E.includes(false);
  S.day = 10;
  const L = [{ day: 9, t: 'a' }, { t: (x) => 'b' + x.day }, { t: 'c' }];
  o.pick = lineFirst(L) === 'b10' && lineAll(L).join() === 'b10,c' && lineFirst([L[0]]) === undefined;
  o.group = lineAll(lineGroup({ mode: 'rescue' }, [{ t: 'a' }, { mode: 'cont', t: 'b' }])).join() === 'b' && lineAll(lineDays({ mode: 'cont' }, { 9: 'p', 10: 'q' })).join() === 'q';
  o.pure = JSON.stringify(S.rng ?? null) === r0;
  return o;
})()`);
check(
  '130. 台詞的出現條件：模式、體質、天數、作為與交接漣漪；挑選結果固定，不消耗模擬亂數',
  Object.values(ln).every((v) => v === true),
  ln,
);
