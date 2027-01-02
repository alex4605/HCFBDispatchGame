// 分隊日常畫面：家人來訪、交誼廳遊戲機、清消與檢修、保養廠分階段施工；都不能動到模擬
'use strict';
const { check, createAppSandbox } = require('./harness');

const daily89 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    let used = 0;
    const r0 = rng; rng = () => { used++; return r0(); };
    const g = Object.create(document.createElement('canvas').getContext('2d')); g.getTransform = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    const W = 340, H = stnViewH(6), L = stnLayout(W, H, 1);
    const life = (m, mode) => ({ m, hr: Math.floor(m / 60), mode: mode || 'day' });
    // 家人：爸爸或媽媽來都會有、可帶一到兩個小孩；夜裡與白天不來
    const day0 = S.day, seen = {};
    let n = 0, hit = 0, night = 0;
    for (let d = 0; d < 60; d++) for (let si = 0; si < 6; si++) {
      S.day = d;
      for (const m of [970, 1060, 1150]) {
        const v = stnFamily(si, life(m)); n++;
        if (!v) continue;
        hit++; seen[v.why] = 1; seen['k' + v.kids] = 1; seen[v.act] = v;
        if (stnVisitor(si, life(m)).k !== 'fam') night++;
      }
      if (stnFamily(si, life(1300, 'night')) || stnFamily(si, life(700))) night++;
    }
    o.fam = seen['媽媽帶小朋友來找爸爸'] && seen['爸爸帶小朋友來找媽媽'] && seen.k1 && seen.k2 && STN_FAM_DO.every((a) => seen[a]) && !night;
    o.rate = hit / n > 0.08 && hit / n < 0.3;
    // 稱呼跟著人走；人不在隊時講的是等待的話
    const vs = STN_FAM_DO.map((a) => seen[a]);
    o.call = vs.every((v) => ['kid', 'me', 'mate'].every((tag) => [true, false].every((here) =>
      stnFamLines(v, tag, here).every((l) => l.every((s) => !s.includes('#') && !s.includes(v.mom ? '爸爸' : '媽媽'))))));
    // 回話的人是被問的那位
    const spk = [{ x: 0, y: 0, tag: 'mate', rm: 'f', to: 'me' }, { x: 5, y: 0, tag: 'kid', rm: 'f', to: 'me' }, { x: 30, y: 0, tag: 'me', rm: 'f', to: 'me' }];
    o.to = [0, 1, 2, 3, 4, 5, 6, 7].every((i) => {
      const key = 'x' + i, a = talkNow(key, i * TALK_PER + 2, spk, () => [['問', '答']], 1), b = talkNow(key, i * TALK_PER + 6, spk, () => [['問', '答']], 1);
      return !b || b.x === 30 || a.x === 30;
    });
    for (const v of vs) for (const here of [true, false]) for (const al of [true, false]) {
      const li = life(v.at + 30);
      S.t = ((v.at + 30 - GAME_DAY_START_MIN + 1440) % 1440) / 1440 * DAY_LEN;
      stnDrawFamily(g, L, v, li, here, al, 1); stnFamTalk(g, L, 0, v, li, here, 1, []); stnFamBye(g, L, v, li, 0.8);
    }
    // 遊戲機：每個分隊固定一家，兩家都有；晚上會玩、上午不玩；粉色角色只在 N 家
    const B = [...Array(12)].map((_, i) => stnConBrand(i));
    const sofa = [[L.desk.x + 90, L.desk.y + L.desk.h - 16, 0, 'sit', 'desk']], games = new Set();
    let bad = 0;
    for (let d = 0; d < 30; d++) for (let si = 0; si < 12; si++) {
      S.day = d;
      const c = stnConNow(si, life(1150), L, sofa);
      if (c) { games.add(c); if (!STN_CON_GAMES[B[si]].includes(c)) bad++; }
      if (stnConNow(si, life(600), L, sofa) || stnConNow(si, life(1150), L, [])) bad++;
    }
    o.con = B.includes('s') && B.includes('n') && !bad && games.size === 6;
    o.pink = STN_CON_GAMES.n.some((k) => STN_CON_TALK[k].some((l) => l[0].includes('粉色角色'))) && !STN_CON_GAMES.s.some((k) => STN_CON_TALK[k].some((l) => l[0].includes('粉色')));
    for (const k of [...games, '']) for (const si of [B.indexOf('s'), B.indexOf('n')]) stnDrawConsole(g, L, si, { con: k }, sofa, 1);
    S.day = day0;
    // 清消三階段、隊上檢修；送保養廠的不在分隊畫
    const u = S.units.find((x) => isAmb(x)), f = S.units.find((x) => x.code === '11'), bk = [u.st, u.oosT, u.oosReason, f.st, f.oosT, f.oosReason];
    u.st = 'oos'; u.oosReason = '清消';
    const st = [55, 25, 8].map((s) => { u.oosT = s; stnDrawGarage(g, L, [u], {}, '#000', 1); return stnWashStage(u); });
    f.st = 'oos'; f.oosT = 60; f.oosReason = '';
    const fx = stnSvcKind(f); stnDrawGarage(g, L, [f], {}, '#000', 1);
    f.oosReason = '故障送修';
    o.wash = st.join() === '0,1,2' && stnSvcKind(u) === 'wash' && fx === 'fix' && stnSvcKind(f) === '';
    // 保養廠：六種原因各三階段，都畫得出來
    const names = new Set();
    for (const w in DEPOT_WHY) for (const p of [0, 0.2, 0.5, 0.8, 1]) names.add(w + svcWork(g, { ...f, oosReason: w }, 100, 34, 1, p, 1, 20));
    o.svc = names.size === 18;
    [u.st, u.oosT, u.oosReason, f.st, f.oosT, f.oosReason] = bk;
    // 每一類碎碎念與日常對話都非空
    o.talk = ['sofa', 'dine', 'con', 'pc', 'gym'].every((k) => stnMutter(0, life(1150), k).length > 2);
    o.pure = used === 0;
    rng = r0;
    o.ok = Object.values(o).every(Boolean);
    for (const k in o) o[k] = !!o[k];
    return o;
  })()`);
})();
check(
  '89. 分隊日常：媽媽／爸爸帶小朋友探班、回話的是被問的人；交誼廳 S 家或 N 家遊戲機；清消三階段、隊上檢修、保養廠六種施工各三階段；不影響模擬',
  daily89.ok,
  daily89,
);

const lines90 = (() => {
  const sb = createAppSandbox({ seed: 6 });
  return sb.run(`(() => {
    const o = {};
    statsEnsure();
    const st = JSON.stringify(S);
    // 每一段 1～4 句、每句不超過 24 字；同一張表沒有重複的開場
    const all = [], flat = (x) => { if (Array.isArray(x) && typeof x[0] === 'string') all.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(flat); };
    [STN_LINES, STN_LINES_WHEN, STN_LINES_HOUR, STN_LINES_KIND, STN_LINES_GAG, STN_LINES_CAT, STN_LINES_SUB, STN_LINES_AFTER, STN_LINES_FAM, STN_LINES_VISIT, STN_LINES_EXTRA, HQ_TALK, HQ_OFF_TALK, CC_LINES, CC_HOUR_LINES].forEach(flat);
    const bad = all.filter((l) => l.length > 4 || l.some((s) => !s || s.length > 24));
    o.shape = !bad.length && all.length > 500;
    if (bad.length) o.bad = bad.slice(0, 5);
    const op = all.map((l) => l[0]), dup = op.filter((s, i) => op.indexOf(s) !== i);
    o.uniq = !dup.length;
    if (dup.length) o.dup = dup.slice(0, 8);
    o.long = all.filter((l) => l.length > 2).length > 80;
    // 三、四句的對話：兩人輪流講完才換下一段，跳著看也接得上
    const spk = [{ x: 0, y: 0, tag: 'a' }, { x: 20, y: 0, tag: 'a' }], L4 = [['一', '二', '三', '四']];
    const seq = [1, 6, 11, 16].map((t) => talkNow('t90', t, spk, () => L4, 1));
    o.turns = seq.map((b) => b && b.s).join('') === '一二三四' && seq[0].x === seq[2].x && seq[1].x === seq[3].x && seq[0].x !== seq[1].x;
    o.next = talkNow('t90', 21, spk, () => [['新的']], 1).s === '新的';
    o.alone = talkNow('t90b', 1, spk.slice(0, 1), () => L4, 1) === null;
    // 老梗：每隊固定兩種、不同隊不一樣
    const g0 = JSON.stringify(stnGags(0));
    o.gag = g0 === JSON.stringify(stnGags(0)) && stnGags(3).length === 6 && new Set([...Array(12)].map((_, i) => JSON.stringify(stnGags(i)))).size > 6;
    // 剛結束的案件：只有附近分隊聊；火警要真的打過火；結果不好時語氣不同；過一陣子就不提
    const h = { day: S.day, t: S.t, k: 'mfire', ck: 'fire', ok: 1, x: SPOT[0].x[0], y: SPOT[0].x[1], repObj: { grade: 'A' } }, old = statsEnsure().hist;
    S.stats.hist = [h];
    const si = stnNearest(h.x, h.y), A = () => stnAfterLines(si);
    o.after = A() === STN_LINES_AFTER.fire && !stnAfterLines(si + 1).length;
    h.repObj = null; o.after = o.after && !A().length;
    h.ok = 0; o.after = o.after && A() === STN_LINES_AFTER.bad;
    o.quiet = stnTalkLines(si, { mode: 'day', hr: 12, m: 720 }, 'sofa') === STN_LINES_AFTER.bad && stnMutter(si, { mode: 'day', hr: 12, m: 720 }, 'gym').length === STN_MUTTER_QUIET.length;
    h.t = S.t - DAY_LEN; o.after = o.after && !A().length;
    S.stats.hist = old;
    // 看時段與場合
    const T = (m, tag, mode) => stnTalkLines(0, { mode: mode || 'day', hr: Math.floor(m / 60), m }, tag).map((l) => l[0]).join();
    o.time = /誰有買早餐/.test(T(430, 'sofa')) && !/誰有買早餐/.test(T(900, 'sofa')) && /衣服褲子先擺好/.test(T(1350, 'sofa')) && /衣服褲子先擺好/.test(T(120, 'sofa')) && /凌晨最怕/.test(T(120, 'duty', 'night')) && !/凌晨最怕/.test(T(700, 'duty'));
    // 重大傷病不開玩笑、不抱怨
    const J = [...TURN_LINES.joke, ...TURN_LINES.lo];
    o.grave = ['lo', 'mid', 'hi'].every((m) => { const l = turnLines(m, { k: 'ems', pm: { ohca: 1 } }, true, 12); return l.length > 2 && !l.some((s) => J.includes(s)); });
    o.kids = !!stnKidsAt(stnLayout(340, stnViewH(4), 1), [{ u: S.units[0], cx: 40, cy: 60, sz: { W: 20, L: 60 } }]) && stnKidsAt({}, []) === null;
    o.pure = JSON.stringify(S) === st;
    o.ok = ['shape', 'uniq', 'long', 'turns', 'next', 'alone', 'gag', 'after', 'quiet', 'time', 'grave', 'kids', 'pure'].every((k) => o[k] === true);
    return o;
  })()`);
})();
check(
  '90. 對話台詞：三四句輪流講完、每隊固定老梗、聊剛結束的案件與時段話題；開場不重複，重大傷病不開玩笑',
  lines90.ok,
  lines90,
);

const city91 = (() => {
  // 種子要挑到有濃煙的火警，照明索才會拉出來
  const sb = createAppSandbox({ seed: 8 });
  return sb.run(`(() => {
    const o = {};
    // 分類一律完整比對：煮食、倒塌、侷限空間、電擊不能被當成化災或公用設施
    const kd = (k) => opIncKind({ k });
    o.kind = !['cook', 'cookodor', 'collapse', 'confined'].some((k) => kd(k) === 'chem') && kd('electro') !== 'util' &&
      ['co', 'gas', 'nh3leak', 'tanker'].every((k) => kd(k) === 'chem') && kd('powerline') === 'util';
    // 沒有事時不提；有事才出現，而且不影響模擬
    S.inc = []; OPINION.hist.length = 0; sdayS(); S.sday.cur = null; S.sday.sched = null;
    const news = () => { const r = []; for (let i = 0; i < 12; i++) { S.t = i * 35; r.push(...opinionHeadlines().map((h) => h.text)); } return r.join('\\n'); };
    const posts = () => { const r = []; for (let i = 0; i < 40; i++) { S.t = i * 35; r.push(...opinionComments().map((c) => c.text)); } return r.join('\\n'); };
    const n0 = news(), p0 = posts();
    o.calm = !/保養廠外|派遣台滿線|殉職|第 \\d 波/.test(n0 + p0);
    S.cc = Object.assign(S.cc || {}, { lateD: S.day, lateN: 4 });
    o.late = /派遣台滿線/.test(news());
    S.cc.lateN = 0;
    const L = S.units.slice(0, 7), was = L.map((u) => u.st);
    L.forEach((u, i) => { u.st = 'oos'; u.dq = i; });
    o.depot = /4 輛在保養廠外等車位/.test(news());
    L.forEach((u, i) => { u.st = was[i]; delete u.dq; });
    S.sday.cur = { k: 'typhoon', comp: 'storm', ci: 1, name: '測試颱風', lv: 2, t0: 0, end: 1e6 };
    o.comp = /第 2 波/.test(news());
    S.sday.cur = null;
    S.lod = Object.assign(S.lod || {}, { cases: [{ kind: 'lodd', day: S.day }], hist: [] });
    const nm = news(), pm = posts();
    o.mourn = /殉職/.test(nm) && /一路好走|鞠躬|站了一分鐘|裝備還掛在/.test(pm);
    S.lod.cases = [];
    const st = JSON.stringify(S);
    const save = S.t; news(); posts(); S.t = save;
    o.pure = JSON.stringify(S) === st;
    // 照明索：只有配備的車、進到濃煙的大面積建物才拉，煙散了仍留著，離開建物才收
    // 起火層與路線每件不同，不一定會走進濃煙：換一件火警再試，最多 6 件
    let q = null, B = null;
    for (let r = 0; r < 6 && !q; r++) {
      let inc; for (let i = 0; i < 60 && !(inc && inc.k === 'fact'); i++) inc = spawn({ k: 'fact' }); // 大車到不了的地點會改成救護案，重抽
      sendLv(inc, 2); reindex(); auto(inc);
      let n = 0; while (!inc.rev && n < 20000) { step(0.05); n++; }
      if (!S.inc.includes(inc)) continue;
      tacOpen(inc);
      B = inc.tac;
      // 找在起火層以上作業的組：在起火層以下（地下室）或正在救援隊員（RIT）本來就會拉，驗不到「住宅不拉」與「下到地下室才拉」
      for (let i = 0; i < 9000 && !q && S.inc.includes(inc); i++) { step(0.05); if (i % 10 === 0) q = B.sq.find((x) => x.f >= B.bf && x.task !== 'ritgo' && tacRopeOn(B, x) && tacRopePath(B, x).length >= 2); }
    }
    o.rope = !!q && carries(S.units.find((u) => u.id === q.u)).includes('照明索') && !B.sq.some((x) => x.code === '16' && tacRopeOn(B, x));
    if (q) {
      const smk = [];
      for (const x of B.cells) if (x.f === q.f) { smk.push([x, x.s]); x.s = 0; }
      const q2 = Object.assign({}, q);
      o.stay = tacRopeOn(B, q) && !tacRopeOn(B, q2);
      // 進門時沒煙、之後煙才變濃：不會半路冒出來
      smk.forEach(([x, s]) => { x.s = s; });
      o.nopop = !tacRopeOn(B, q2);
      // 住宅有濃煙也不拉；接到 RIT 進場任務就從所在位置拉起
      const lay = B.T; B.T = Object.assign({}, lay, { lay: 'house' });
      const q3 = Object.assign({}, q, { task: 'search' });
      o.home = !tacRopeOn(B, q3);
      q3.task = 'ritgo';
      o.rit = tacRopeOn(B, q3) && tacRopePath(B, q3)[0].join() === [q3.f, q3.c].join();
      // 從樓梯下到有濃煙的地下室：從下樓處拉起
      const bf = B.bf, q4 = Object.assign({}, q, { task: 'search' });
      const c0 = B.cells.find((x) => x.f === q.f), s0 = c0.s;
      c0.s = 0.9; o.base0 = !tacRopeOn(B, q4);
      B.bf = q.f + 1; TAC_ROPE_SET.get(q4).f = B.bf;
      o.base = o.base0 && tacRopeOn(B, q4);
      B.bf = bf; c0.s = s0; B.T = lay;
      smk.forEach(([x, s]) => { x.s = s; });
      const task = q.task; q.task = 'rit'; o.stay = o.stay && !tacRopeOn(B, q); q.task = task;
    }
    // 燈序：由入口往裡，綠燈的下一顆是紅燈
    const cols = [], G = { beginPath() {}, arc() {}, fill() { cols.push(this.fillStyle); } };
    tacRopeLamps(G, [[0, 0], [60, 0], [60, 60]], 8, 0);
    const seq = cols.filter((_, i) => i % 2).map((c) => (/^rgba\\(74/.test(c) ? 'g' : /^rgba\\(250|^rgba\\(248,250/.test(c) ? 'w' : 'r')).join('');
    o.seq = seq.startsWith('rwwwgrwwwg');
    // 背架氣量燈：只有最高級背架
    o.led = tacAirCol(0.9) !== tacAirCol(0.4) && tacAirCol(0.4) !== tacAirCol(0.1);
    o.ok = ['kind', 'calm', 'late', 'depot', 'comp', 'mourn', 'pure', 'rope', 'stay', 'nopop', 'home', 'rit', 'base', 'seq', 'led'].every((k) => o[k] === true);
    return o;
  })()`);
})();
check(
  '91. 輿情跟上現況（保養廠排隊、派遣台滿線、複合災害、悼念），分類不誤判；照明索只在濃煙中拉設、綠燈向出口；背架氣量燈',
  city91.ok,
  city91,
);

const gear92 = (() => {
  const sb = createAppSandbox({ seed: 11 });
  return sb.run(`(() => {
    paused = true;
    const o = {};
    // 記錄繪圖指令，比較各等級畫出來是否不同
    const rec = (f) => {
      const ops = [], grad = { addColorStop(a, b) { ops.push(a + b); } };
      const g = new Proxy({}, {
        get: (t, k) => (k in t ? t[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? (...a) => (ops.push(a.join()), grad)
          : k === 'measureText' ? () => ({ width: 10 }) : (...a) => { ops.push(String(k) + a.join()); }),
        set: (t, k, v) => { ops.push(String(k) + '=' + v); t[k] = v; return true; },
      });
      f(g);
      return ops.join('|');
    };
    const uniq = (a) => new Set(a).size === a.length;
    o.prop = [['search', 4], ['spread', 2], ['cutter', 2], ['detect', 3]].every(([act, n]) =>
      uniq(Array.from({ length: n }, (_, gl) => rec((g) => tacPProp(g, 7, act, 1.3, gl)))));
    o.cush = uniq([0, 1, 2].map((l) => rec((g) => tacCushDraw(g, 0, 0, 0, 1, l, 1)))) &&
      rec((g) => tacCushDraw(g, 0, 0, 0, 0.3, 0, 1)) !== rec((g) => tacCushDraw(g, 0, 0, 0, 1, 0, 1));
    // 等級來自車輛改造
    const u16 = S.units.find((u) => u.code === '16'), q = { ty: 'resc', f: -1, c: 0, u: u16.id, vcfg: { ticLv: 3, elecTool: 1, standoffSpec: 1, identMult: 1.8 } }, B = {};
    const lv = (v, a, pr, x) => tacGearLv(B, Object.assign({}, q, { vcfg: Object.assign({}, q.vcfg, v) }, x || {}), a, pr), id = { l: '化災偵檢' };
    o.lv = lv({}, 'search') === 3 && lv({}, 'spread') === 1 && lv({ elecTool: 0 }, 'spread') === 0 && lv({ elecTool: 0 }, 'spread', null, { ty: 'eng' }) === undefined &&
      lv({}, 'detect', id) === 2 && lv({ standoffSpec: 0 }, 'detect', id) === 1 && lv({ standoffSpec: 0, identMult: 1 }, 'detect', id) === 0;
    // 地圖現場 OHCA：徒手壓胸與自動 CPR 機不同，ROSC 後機器停下；不動模擬
    const c = SPAWNC.map((c) => ({ c, a: nbRoad(c[0], c[1]) })).find((x) => x.a);
    const amb = S.units.find((u) => isAmb(u) && u.tp) || S.units.find((u) => isAmb(u));
    const mk = (pm) => { const i = makeInc('ems', c.c, c.a, 'city', true, { ax: c.a[0], ay: c.a[1] }, { pm }); i.log = []; S.inc = [i]; amb.inc = i.id; amb.st = 'work'; amb.at = S.t - 9; amb.x = i.ax; amb.y = i.ay; amb.path = []; i.rev = 1; reindex(); return i; };
    const i1 = mk({ ohca: true, als: true, cc: 24 }), st0 = JSON.stringify(S);
    const dr = () => rec((g) => scOhca(g, i1, onScene(i1), 84, (x) => x * 84, (y) => y * 84, 0, 0, false));
    const vs0 = amb.vstats;
    amb.vstats = Object.assign({}, vs0, { lucasOn: 0 }); const man = dr();
    amb.vstats = Object.assign({}, vs0, { lucasOn: 1 }); const mach = dr();
    i1.pm.ohcaRosc = 1; const rosc = dr(); i1.pm.ohcaRosc = 0;
    amb.vstats = vs0;
    o.lucas = man.length > 200 && uniq([man, mach, rosc]) && JSON.stringify(S) === st0;
    // 生命徵象：非危急不顯示不報；危急報過才看得到；5G 即時顯示
    const P = emsProtoEnsure().unlocked; delete P.tele5g;
    const bls = mk({ cc: MED.findIndex((m) => m.lv === 0 && !m.dead), ohca: false, als: false });
    const D = Object.assign({}, KIND[bls.k]), html = (i) => dMedRescue(i, D) + portraitEmsHTML(i);
    medReports(bls, '初步評估', amb);
    o.hid = !!bls.pm.vs1 && vsShown(bls) === null && !html(bls).includes('HR ') && html(bls).includes('非危急不另回報') && !bls.log.some((e) => /HR \\d/.test(e.s));
    P.tele5g = 1;
    const seed0 = JSON.stringify(S), h5 = html(bls);
    o.live = vsShown(bls).live && h5.includes('5G 即時') && h5.includes('HR ') && JSON.stringify(S) === seed0;
    amb.st = 'go'; o.leave = vsShown(bls) === null; amb.st = 'work';
    delete P.tele5g;
    const cr = mk({ cc: MED.findIndex((m) => m.lv === 1), ohca: false, als: true });
    medReports(cr, '初步評估', amb);
    o.crit0 = vsShown(cr) === null && html(cr).includes('危急個案會以無線電回報');
    medReports(cr, '車內照護', amb);
    o.crit1 = cr.log.some((e) => e.s.includes('危急個案：') && e.s.includes('HR ')) && html(cr).includes('無線電回報') && html(cr).includes('HR ' + cr.pm.vsR.hr);
    o.ok = ['prop', 'cush', 'lv', 'lucas', 'hid', 'live', 'leave', 'crit0', 'crit1'].every((k) => o[k] === true);
    return o;
  })()`);
})();
check(
  '92. 手持器材各等級在現場看得出差別（熱顯像、破壞器材、光譜儀、氣墊、自動 CPR 機）；生命徵象平常不顯示、危急才報、5G 救護車即時顯示',
  gear92.ok,
  gear92,
);

const fix93 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    paused = false;
    const o = {};
    // MAYDAY：RIT 去救別組時不會說馬上進去
    const nm0 = tacNm; tacNm = () => '1F 客廳';
    const say = (resc) => {
      const B = { F: 14, bf: 0, sq: [{ u: 1, cs: '甲', f: 0, c: 0 }, { u: 2, cs: 'R', task: 'ritgo', resc, f: 0, c: 0 }] };
      TAC.open = true; TAC.B = B; TFX.say = [];
      tacFxMayday(B, B.sq[0], '氣瓶用盡');
      return TFX.say.map((x) => x.L.join('')).join('|');
    };
    o.rit = say(1).includes('馬上進去') && !say(9).includes('馬上進去') && say(9).includes('RIT 還在救別組');
    tacNm = nm0;
    // 文字編號的小組不會喊出 undefined
    TFX.say = [];
    o.wait = ['vol:旗山', 'sdb', 'epa', 'tcert', 5].every((u) => typeof (tacMdWait({}, { u }, 9000 * 111) || [])[0] === 'string');
    // 閃燃：11 樓的不會讓 1 樓強烈震動
    const flash = (f) => { const B = { F: 14, bf: 0, sq: [] }; TAC.open = true; TAC.B = B; TAC.vf = 0; TFX.flash = null; tacFxEvt(B, 'danger', (f + 1) + 'F 客廳閃燃', [f, 0]); return !!TFX.flash; };
    o.floor = flash(0) && !flash(10);
    // 風向突變後的風沒有風力，火舌與火星仍有座標
    const w = tacFxWind({ owind: { d: [1, 0], nm: '西風' } }), xs = [];
    tacEmbers({ save() {}, restore() {}, fillRect(...a) { xs.push(...a); }, beginPath() {}, arc(...a) { xs.push(...a); }, fill() {}, drawImage() {} }, [10, 10], [1, 0], w, 6, 40, 3);
    o.wind = xs.length > 0 && xs.every(Number.isFinite) && tacFxWind({}) === null;
    // 熱顯像：切到別樓層後按一次就回來
    const q = { u: 1, f: 2, c: 0 }, sq0 = tacTicSq;
    tacTicSq = () => q; TAC.tic = true; TAC.vf = 1; tacTicToggle({});
    o.tic = TAC.tic === true && TAC.vf === 2; tacTicToggle({}); o.tic = o.tic && TAC.tic === false;
    tacTicSq = sq0; TAC.open = false; TAC.B = null;
    // 換地圖才重畫燈火底圖
    const lit = () => (skyLitStep(1e9), SKY_LIT), a = lit(); mapBgReset(); const b = lit(); mapBgReset(true); o.lit = !!a && a === b && lit() !== a;
    // 立繪：沒有 EMT-P 不說 ALS 處置中；舊存檔報過的生命徵象看得到
    const c = SPAWNC.map((c) => ({ c, a: nbRoad(c[0], c[1]) })).find((x) => x.a), amb = S.units.find((u) => isAmb(u)), tp0 = amb.tp;
    const i = makeInc('ems', c.c, c.a, 'city', true, { ax: c.a[0], ay: c.a[1] }, { pm: { cc: MED.findIndex((m) => m.lv === 1), als: true, ohca: false } });
    S.inc = [i]; amb.inc = i.id; amb.st = 'work'; i.rev = 1; reindex(); delete emsProtoEnsure().unlocked.tele5g;
    amb.tp = 0; o.als = portraitEmsHTML(i).includes('現場無 EMT-P') && !portraitEmsHTML(i).includes('ALS 急救處置中');
    amb.tp = 1; o.als = o.als && portraitEmsHTML(i).includes('ALS 急救處置中'); amb.tp = tp0;
    i.pm.vs1 = { bt: 36, hr: 120, bp: '90/50', sp: 90, av: 'V' };
    o.old = vsShown(i) === null; i.fl = i.fl || {}; i.fl.hospPre = 1; o.old = o.old && vsShown(i).v.hr === 120;
    o.ok = ['rit', 'wait', 'floor', 'wind', 'tic', 'lit', 'als', 'old'].every((k) => o[k] === true);
    return o;
  })()`);
})();
check(
  '93. 健檢修正：RIT 救別組不誤報、文字編號小組的呼救、11 樓閃燃不震 1 樓、風向突變後火星仍在、熱顯像一次切回、換地圖重畫燈火、沒有 EMT-P 不說 ALS、舊存檔生命徵象',
  fix93.ok,
  fix93,
);

const field94 = (() => {
  const sb = createAppSandbox({ seed: 7 });
  return sb.run(`(() => {
    const o = {};
    // 醫院團隊讀欄位：文字相似的病況不再報錯
    const team = (dx) => { const M = MED.find((m) => m.dx === dx); return emsPrepTeam({ k: 'ems', pm: {} }, M); };
    o.team = team('arJr') === '' && team('dvAge') === EMS_TEAM.hbo && team('trSpine') === EMS_TEAM.trauma && team('trSdh') === EMS_TEAM.trauma &&
      team('strokeLvo') === EMS_TEAM.stroke && team('stemiInf') === EMS_TEAM.cath && team('ad') === EMS_TEAM.cvs && team('mdHhs') === '' && team('obPreE') === EMS_TEAM.ob;
    o.kind = emsPrepTeam({ k: 'co', pm: {} }) === EMS_TEAM.tox && emsPrepTeam({ k: 'birth', pm: {} }) === EMS_TEAM.ob && emsPrepTeam({ k: 'ems', pm: { ohca: true } }).includes('OHCA');
    o.keys = MED.every((m) => !m.team || EMS_TEAM[m.team]) && Object.values(KIND).every((d) => !d.team || EMS_TEAM[d.team]) &&
      MED.every((m) => !m.dx || !/^(stroke|stemi)/.test(m.dx) || m.team === (m.dx.startsWith('stroke') ? 'stroke' : 'cath'));
    // 分隊類型欄位
    const by = (n) => SPOT.find((s) => s.n === n), want = { 特一: 'usar', 特二: 'usar', 機場: 'air', 港務一: 'port', 港務二: 'port', 成德: 'hq' };
    o.st = SPOT.every((s) => s.kind === (want[s.n] || '')) && stnReg(by('成德')) && stnReg(by('苓和')) && !stnReg(by('特一')) && !stnReg(undefined) &&
      S.units.every((u) => (u.lim || null) === ({ usar: 'usar', air: 'arff', port: 'port' }[SPOT[u.si].kind] || null));
    // 近火防護衣與機器人模組真的有作用；原廠配備不變
    const t = (code, body, tier) => {
      const c = vehFactoryCfg(code);
      if (body) c.body[body] = tier;
      else if (tier) c.items = c.items.map((i) => (i.slot === 'proxsuit' ? Object.assign({}, i, { tier }) : i));
      return tacHeatTough({ ty: code === '履' ? 'robot' : 'pump', vcfg: vehEval(code, c).stats });
    };
    o.heat = t('機') === 1 && t('機', '', 'lite') === 1.3 && t('履') === 1 && t('履', 'robomod', 'sensor') < 0.7 && tacHeatTough({}) === 1;
    // 存檔不帶車輛性能，讀檔後重算結果相同；改裝與舊存檔也一樣
    const u = S.units.find((x) => x.code === '11'), cfg = vehFactoryCfg('11');
    cfg.body.pump = 'elec_ctrl'; vehApplyToUnit(u, cfg);
    const before = JSON.stringify(S.units.map((x) => [x.cs, x.vstats])), sn = saveSnapshot();
    o.slim = sn.units.every((x) => !('vstats' in x)) && JSON.stringify(sn).length < 90000;
    const old = JSON.parse(JSON.stringify(sn)); old.units.forEach((x) => { x.vstats = { speedMult: 9 }; });
    o.load = saveApply(sn) === '' && JSON.stringify(S.units.map((x) => [x.cs, x.vstats])) === before;
    o.old = saveApply(old) === '' && JSON.stringify(S.units.map((x) => [x.cs, x.vstats])) === before;
    o.len = JSON.stringify(sn).length;
    o.ok = ['team', 'kind', 'keys', 'st', 'heat', 'slim', 'load', 'old'].every((k) => o[k] === true);
    return o;
  })()`);
})();
check(
  '94. 醫院團隊與分隊類型讀欄位不猜文字；近火防護衣與機器人模組有實際效果；存檔不帶可重算的車輛性能、讀檔結果相同',
  field94.ok,
  field94,
);

const review95 = (() => {
  const sb = createAppSandbox({ seed: 7 });
  return sb.run(`(() => {
    const o = {};
    // 評鑑歸零：不論哪裡扣的，下一步就去職，且不寫入自動存檔
    S.rep = -5; S.over = false; step(0.05);
    o.over = S.over === true && S.rep === 0;
    S.over = false; S.rep = 0.5; step(0.05);
    o.alive = S.over === false;
    // 評鑑超過 100 時，加分不會把它壓回 100
    S.rep = 135;
    const g = repGain(1);
    o.gain = g > 0 && S.rep > 135;
    // 醫囑效果預估：當時加成已到上限就不再顯示能省時間，還有空間時照算
    const n = EMS_PROTO_TREE.find((x) => EMS_ORDER_IND[x.id] && !x.defaultUnlocked && x.bonus);
    const rec = (ord) => ({ ...emsEvalEnsure().log[0], id: 1, day: S.day, ok: true, crit: true, lv: 2, tags: EMS_ORDER_IND[n.id].tags.slice(), ids: [], sc: 100, mult: 1 + Math.min(EMS_ORDER_SPD_CAP, ord), ord, sys: 0 });
    emsEvalEnsure().log = [rec(0)]; const free = emsProtoPreview(n.id);
    emsEvalEnsure().log = [rec(EMS_ORDER_SPD_CAP + 0.1)]; const full = emsProtoPreview(n.id);
    const old = rec(0); delete old.mult; delete old.ord; delete old.sys;
    emsEvalEnsure().log = [old]; const legacy = emsProtoPreview(n.id);
    o.pv = free.n === 1 && free.sec > 0 && full.n === 1 && full.sec === 0 && legacy.sec > 0;
    o.sec = [free, full, legacy];
    o.ok = o.over && o.alive && o.gain && o.pv;
    return o;
  })()`);
})();
check('95. 評鑑歸零一律去職；評鑑超過 100 加分不倒扣；醫囑效果預估扣掉加成上限', review95.ok, review95);

// 96. 醫囑合併：舊存檔任一項已核定就整組核定；單項仍各自判斷醫師、判讀前置與禁忌；全開才到系統訓練上限
const merge96 = (() => {
  const sb = createAppSandbox({ seed: 7 });
  return sb.run(`(() => {
    const o = {};
    S.emsProto = { unlocked: { acls_recert: 2, epi_ohca: 2, amio_arr: 2, aspirin_po: 2, prasugrel: 1, cold_chain: 1, crit_pharm: 2, abx_steward: 2, norepi: 2, needle_cric: 1 }, lv2: 1 };
    const U = emsProtoEnsure().unlocked;
    o.save = U.antiplatelet === 2 && U.ctrl_drug === 1 && U.adv_pharm === 2 && U.abx === 2 && U.pressor === 2 && U.cric === 1 && !('aspirin_po' in U) && !('cold_chain' in U);
    // 每個適應症與失誤風險都對得到單項醫囑，單項代號不重複
    const ids = emsProtoIdx().list.map((x) => x.o.id);
    o.idx = new Set(ids).size === ids.length && [...Object.keys(EMS_ORDER_IND), ...Object.keys(EMS_ORDER_RISK)].every((k) => ids.includes(k));
    // Prasugrel 須先有 12 導程判讀；手指減壓與外科切開須醫師
    const cc = MED.findIndex((m) => m.lv >= 1 && (EMS_MED_TAGS[m.imp] || []).join() === 'acs,stemi');
    const med = { code: '91', tp: 1, st: 'work', cfg: vehFactoryCfg('91'), vstats: vehEval('91', vehFactoryCfg('91')).stats };
    const inc = { id: 5, k: 'cardiac', pm: { cc, als: 1 }, log: [] };
    const a = emsAppliedOrders(inc, [med]).ids; U.stemi_read = 2;
    const b = emsAppliedOrders(inc, [med]).ids;
    o.need = a.includes('aspirin_po') && !a.includes('prasugrel') && b.includes('aspirin_po') && b.includes('prasugrel');
    const ch = { id: 6, k: 'cardiac', pm: { cc: MED.findIndex((m) => (EMS_MED_TAGS[m.imp] || []).includes('airway') && m.lv >= 1), als: 1 }, log: [] };
    const c = emsAppliedOrders(ch, [med]), d = emsAppliedOrders({ ...ch, dc: 2 }, [med]);
    o.md = c.ids.includes('needle_cric') && !c.ids.includes('surgical_cric') && d.ids.includes('surgical_cric');
    // 國賠退回的是整個節點
    U.electrolyte = 2; emsDohOnError({ id: 'ri_d50w', name: 'x', sev: 4 }); o.doh = U.electrolyte === 1;
    // 系統訓練加總剛好等於上限
    const sys = EMS_PROTO_TREE.filter((n) => !EMS_ORDER_IND[n.id]).reduce((t, n) => t + (n.bonus.spd || 0), 0);
    o.cap = Math.abs(sys - EMS_SYS_SPD_CAP) < 1e-9;
    emsTreeOpen('prasugrel'); const h = $('emsTreeModal').innerHTML;
    o.ui = emsTreeSel === 'antiplatelet' && h.includes('包含項目') && h.includes('Prasugrel 20 mg PO'); emsTreeClose();
    o.dbg = { a, b, c: c.ids, nd: c.noDoc, d: d.ids, sys };
    o.ok = o.save && o.idx && o.need && o.md && o.doh && o.cap && o.ui;
    return o;
  })()`);
})();
check('96. 醫囑合併：舊存檔整組沿用、單項條件各自判斷、系統訓練全開才到上限', merge96.ok, merge96);
