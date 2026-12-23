// 互動回歸測試 122～126：醫師交班短評、醫院現況與輿情、分隊每日話題、局長走訪醫院
'use strict';

const { check, createAppSandbox } = require('./harness');

// 短評：依病情挑對的情境；危急與心跳沒回來的不開玩笑；同一趟固定；不影響模擬
const rev122 = createAppSandbox({ seed: 41 }).run(`(() => {
  const o = {};
  const P = Object.values(HOSP_REVIEW).flat(), T = Object.values(HOSP_REVIEW_TALK).flat();
  o.shape = P.every((l) => l.length >= 1 && l.length <= 3 && l.every((s) => s && s.length <= 32)) && new Set(P.map((l) => l[0])).size === P.length;
  o.talk = T.every((l) => l.length >= 1 && l.length <= 4 && l.every((s) => s.replace('{h}', '財團法人醫院').length <= 24));
  o.asked = P.some((l) => l[0].startsWith('你們做得很好')) && P.some((l) => /再晚一點到.*癒合/.test(l[0]));
  const u = S.units.find((x) => isAmb(x)), hi = 0;
  const kinds = (d, c, z, q = {}, tier = 'heavy') => { u.hpt = [{ d, c, z }]; u.hTo = q.hTo; const inc = { id: q.id || 990001, t0: 100, tArr: 100 + (q.arr || 10) }; S.emsEval = { counts: {}, log: q.g ? [{ id: inc.id, grade: q.g }] : [] }; return hospReviewKinds(u, inc, tier); };
  o.light = kinds('', 0, 1).includes('cut') && kinds('', 0, 0).includes('mild') && !kinds('', 0, 0).includes('cut');
  o.late = kinds('', 0, 0, { arr: 60 }).includes('late') && kinds('', 1, 0, { arr: 60 }).join() === 'lateCrit' && !kinds('', 0, 0).includes('late');
  o.good = kinds('', 1, 0, { g: 'good' }).includes('good') && kinds('', 1, 0, { g: 'def' }).join() === 'poor' && kinds('stroke', 1, 0).includes('stroke');
  o.ohca = kinds('ohca', 1, 0, { g: 'def', arr: 90 }).join() === 'ohca' && kinds('rosc', 1, 0).join() === 'rosc' && kinds('', 0, 0, {}, 'psych').join() === 'psy';
  o.redir = kinds('', 0, 0, { hTo: 2 }).includes('redir');
  o.nojoke = ['', 'trauma', 'cath', 'ohca', 'rosc', 'stroke'].every((d) => !kinds(d, 1, 1).some((k) => ['cut', 'mild', 'late', 'any'].includes(k)));
  o.all = [].concat(...['', 'trauma', 'burn', 'gyn', 'cvs', 'cath', 'stroke', 'ob', 'tox', 'hbo', 'psy', 'ohca', 'rosc'].flatMap((d) => [0, 1].map((c) => kinds(d, c, 0, { hTo: 1 })))).every((k) => HOSP_REVIEW[k]);
  // 有時候才講；同一案同一車每次都一樣；標記本身不改存檔資料
  u.hTo = undefined; S.emsEval = undefined; emsEvalEnsure();
  const mark = (id) => { u.hpt = [{ d: '', c: 0, z: 1 }]; HOSP_BRIEF.set(u.hpt, { id, t0: 1, tArr: 5 }); hospReviewMark(u, hi); return HOSP_REV.get(u.hpt); };
  const s0 = JSON.stringify({ ...S, units: 0, ix: 0 }), r0 = [];
  for (let i = 0; i < 400; i++) r0.push(mark(5000 + i));
  const n = r0.filter(Boolean).length;
  o.some = n > 160 && n < 280 && new Set(r0.filter(Boolean).map((v) => v.l[0])).size >= 8;
  o.same = JSON.stringify(mark(5000 + r0.findIndex(Boolean))) === JSON.stringify(r0.find(Boolean));
  o.pure = s0 === JSON.stringify({ ...S, units: 0, ix: 0 });
  // 回隊後會聊起；過了時效就不提
  const M = HOSP_REV_MEM.get(S)[u.si]; u.st = 'idle';
  o.mem = !!M && hospReviewTalk(u.si).length > 0 && hospReviewTalk(u.si).every((l) => l.every((s) => !s.includes('{')));
  u.st = 'give'; o.away = hospReviewTalk(u.si).length === 0; u.st = 'idle';
  S.t += DAY_LEN; o.old = hospReviewTalk(u.si).length === 0;
  o.ok = Object.values(o).every((v) => v === true); o.n = n;
  return o;
})()`);
check('122. 醫師交班短評：依病情、到場快慢與評等挑話；重症不開玩笑；回隊後會聊起', rev122.ok, rev122);

// 真的跑一趟：離開現場記下案件，到院時由畫面演出醫師開口、救護員回話
const show123 = createAppSandbox({ seed: 42 }).run(`(() => {
  const o = {};
  document.getElementById('hospView').clientWidth = HOSPV_PX;
  const hi = 0, H = HOSP[hi], u = S.units.find((x) => isAmb(x));
  const inc = { id: 0, k: 'ems', t0: S.t - 20, tArr: S.t - 10, pm: {}, fl: {} };
  const run = (id) => { inc.id = id; hospBoard(u, inc, true, null); if (!u.hpt || !u.hpt.length) return null; u.hpt[0].c = 0; hospReviewMark(u, hi); return HOSP_REV.get(u.hpt); };
  let id = 7000; while (!run(++id) && id < 7060);
  o.board = HOSP_BRIEF.get(u.hpt) === inc && !!HOSP_REV.get(u.hpt);
  Object.assign(u, { st: 'give', x: H.x[0], y: H.x[1], path: [], inc: null }); hospTick();
  HOSP_HAND.set(u, { T: 10, ex: 0, down: 0 });
  selHosp = hi; sel = null;
  const pn = performance.now, td = talkDraw, said = []; let now = 50;
  performance.now = () => now * 1000;
  talkDraw = (g, b, ...r) => { if (b) said.push(b.s); return td(g, b, ...r); };
  const L = HOSP_REV.get(u.hpt).l;
  u.wait = 9; drawHospView(); o.early = !said.includes(L[0]);
  u.wait = 3.05; for (let i = 0; i < 30; i++) { drawHospView(); now += 0.4; u.wait = Math.max(0.1, u.wait - 0.4); }
  performance.now = pn; talkDraw = td;
  o.say = L.every((s) => said.includes(s)) && said.indexOf(L[0]) < (L[1] ? said.indexOf(L[1]) : 1e9);
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('123. 病人過床後醫師才開口，救護員接著回話', show123.ok, show123);

// 醫院與輿情：滿床、改送、Doctor Car 會點名醫院；院內的人也會聊到新聞；只讀不寫
const op124 = createAppSandbox({ seed: 43 }).run(`(() => {
  const o = {}, hl = hospLoad;
  const E0 = HOSP.map((_, i) => ({ ...hl(i) }));
  const set = (f) => { const E = E0.map((e, i) => ({ ...e, edPct: 40, resusUsed: 0, ...f(i) })); hospLoad = (i) => E[i]; };
  // 走實際的新聞與貼文入口，掃過一段時間；busy 為壅塞類（警示色），其餘是平靜時段
  S.inc = [];
  S.units = [];
  const T0 = S.t;
  const scan = (f, n, dt) => {
    const r = [];
    for (let s = 0; s < n; s++) {
      S.t = T0 + s * dt;
      r.push(...f().filter((x) => x.hospPost));
    }
    S.t = T0;
    return r;
  };
  const news = (u) => scan(opinionHeadlines, 80, 32).filter((x) => (x.lv === 'warn') === u);
  const post = () => scan(opinionComments, 160, 16);
  opinionHeadlines();
  opinionComments();
  const s0 = JSON.stringify(S);
  set(() => ({}));
  o.calm = news(true).length === 0 && news(false).some((n) => /充裕/.test(n.text));
  set((i) => (i === 1 ? { edPct: 95 } : {}));
  const n = news(true), c = post();
  o.full = n.length > 10 && n.length < 70 && n.every((x) => x.hosp === HOSP[1].n && x.text.includes(HOSP[1].n) && x.hospPost) && new Set(n.map((x) => x.text)).size === 2;
  o.post = c.length > 10 && c.every((x) => x.hospPost && x.src && x.user && !/[{}]/.test(x.text)) && c.some((x) => x.text.includes(HOSP[1].n));
  o.pure = s0 === JSON.stringify(S);
  // 今天的改送會寫明從哪裡到哪裡，隔天就不再報
  set(() => ({}));
  const X = emsXEnsure(); X.refLog.push({ day: S.day, from: HOSP[0].n, to: HOSP[2].n, why: '滿床' });
  o.ref = news(true).every((x) => x.text.includes(HOSP[0].n) && x.text.includes(HOSP[2].n)) && news(true).length > 0;
  o.inside = hospNowKinds(0).includes('refFrom') && hospNowKinds(2).includes('refTo') && hospNowKinds(1).length === 0;
  S.day++; o.next = news(true).length === 0; S.day--;
  // 院內聊新聞：講到這間才接；重大傷亡新聞不拿來聊；精神專科不聊
  const q = { psy: false, crit: false };
  OPINION.viral = []; OPINION.news = [{ tag: '醫療動態', lv: 'warn', text: 'x', hosp: HOSP[1].n, hospPost: 1 }];
  o.own = hospHotLines(1, 'nurse', q).some((l) => l[0] === '我們上新聞了。') && hospHotLines(3, 'nurse', q).length === 0;
  OPINION.news = [{ tag: '市政', lv: 'civic', text: '圖書館延長開放' }];
  o.tv = hospHotLines(1, 'wait', q).some((l) => l[0].includes('圖書館')) && hospHotLines(1, 'wait', { psy: true, crit: false }).length === 0;
  const all = Object.values(HOSP_NOW_LINES).flatMap((T) => Object.values(T).flat()).concat(Object.values(HOSP_NEWS_OWN).flat(), Object.values(HOSP_NEWS_VIRAL).flat());
  o.shape = all.every((l) => l.length >= 1 && l.length <= 4 && l.every((s) => s.length <= 32)) && new Set(all.map((l) => l[0])).size === all.length;
  hospLoad = hl;
  const st = hospPublicState();
  o.state = st.length === HOSP.length && st.every((h) => h.n && typeof h.ed === 'number' && typeof h.cath === 'boolean');
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('124. 醫院現況會變成點名醫院的新聞與貼文，院內的人也會聊到新聞；不改遊戲狀態', op124.ok, op124);

// 分隊每日話題：格式一致、各隊不同、隔天換一批
const topic125 = createAppSandbox({ seed: 44 }).run(`(() => {
  const o = {}, A = STN_TOPICS.flat();
  o.shape = STN_TOPICS.length >= 18 && A.every((l) => l.length >= 1 && l.length <= 4 && l.every((s) => s.length && s.length <= 24));
  const old = new Set([STN_LINES, STN_LINES_WHEN].flatMap((T) => Object.values(T).flat()).map((l) => l[0]));
  o.uniq = new Set(A.map((l) => l[0])).size === A.length && A.every((l) => !old.has(l[0]));
  o.mut = Object.entries(STN_MUTTER_EXTRA).every(([k, v]) => v.every((s) => s.length <= 24 && !(STN_MUTTER[k] || []).includes(s)));
  const a = stnTopics(1); o.n = a.length === 12;
  o.diff = new Set(SPOT.map((_, i) => stnTopics(i)[0][0])).size > 6;
  S.day++; o.next = stnTopics(1).every((l) => !a.includes(l)); S.day--;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('125. 分隊每天聊三個話題：各隊不同、隔天換一批、不與既有台詞重複', topic125.ok, topic125);

// 局長走訪醫院：次數限制、費用與效果上限、回饋對應真實狀況與可處理的地方
const act126 = createAppSandbox({ seed: 45 }).run(`(() => {
  const o = {}, hl = hospLoad;
  S.money = 100; S.hvisit = undefined; syncEnsure().er.v = 50; hrEnsure();
  hospViewHTML(0); o.lazy = S.hvisit === undefined;
  o.tea = hospAct('tea', 0) && S.money === 99 && S.sync.er.v === 51.5 && !hospAct('tea', 0) && S.money === 99;
  hospAct('tea', 1); hospAct('tea', 2); hospAct('tea', 3);
  o.cap = S.sync.er.v === 52 && S.money === 96;
  S.day += 2; o.wait = !hospAct('tea', 0); S.day++; o.again = hospAct('tea', 0);
  S.money = 0; o.poor = !hospAct('tea', 1) && S.money === 0; S.money = 50;
  // 聽取回饋：評鑑有缺失就講那一件，並指到能處理的分頁
  S.emsEval = { counts: {}, log: [{ id: 1, day: S.day, hosp: HOSP[0].n, ok: true, grade: 'def', name: '胸痛', cz: ['noAls'] }, { id: 2, day: S.day, hosp: HOSP[0].n, ok: true, grade: 'exc', name: '車禍', cz: [] }] };
  const F = hospFeedback(0);
  o.fb = F[0].txt.includes('胸痛') && F[0].tab === 'train' && F[1].txt.includes('車禍') && F.length <= 3;
  o.other = !hospFeedback(1).some((f) => f.txt.includes('胸痛'));
  const m0 = S.money, v0 = S.sync.er.v;
  o.hear = hospViewHTML(0).includes('hear:0') && hospAct('hear', 0) && !hospAct('hear', 0) && hospViewHTML(0).includes('胸痛') && S.money === m0 && S.sync.er.v === v0;
  // 沒有隊員在院內就不能陪；士氣每天只加一次
  o.none = !hospAct('crew', 0);
  const us = S.units.filter((x) => isAmb(x)).slice(0, 2); S.hr.ev = 0;
  us.forEach((u, i) => { u.st = 'give'; u.x = HOSP[i].x[0]; u.y = HOSP[i].x[1]; u.path = []; }); hospTick();
  o.crew = hospAct('crew', 0) && !hospAct('crew', 1) && S.hr.ev === 0.4;
  o.bad = !hospAct('xx', 0) && !hospAct('tea', 99) && !hospAct('constructor', 0);
  const J = JSON.parse(JSON.stringify(S.hvisit)); o.save = J.tea[0] === S.day;
  // 畫面上局長站在護理站前講完就離開
  document.getElementById('hospView').clientWidth = HOSPV_PX;
  const pn = performance.now; let now = 10; performance.now = () => now * 1000;
  selHosp = 0; hospBoss = { hi: 0, l: ['甲', '乙'] }; drawHospView(); o.on = !!hospBoss; now += 9; drawHospView(); o.off = !hospBoss;
  performance.now = pn;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('126. 局長走訪醫院：聽回饋、請飲料、陪隊員、探視病人；有次數與效果上限', act126.ok, act126);
