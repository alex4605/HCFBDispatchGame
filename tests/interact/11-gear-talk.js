'use strict';
// 救護器材對症、對話記憶、分隊動物
const { check, createAppSandbox } = require('./harness');

// 97. 器材對症：只看病情標籤；用不上的病情沒有影響；缺關鍵器材只罰危急個案；化災案件吃得到偵檢除污升級
const gear97 = (() => {
  const sb = createAppSandbox({ seed: 9 });
  return sb.run(`(() => {
    const o = {};
    const u = (kit, code = '91') => ({ code, st: 'work', vstats: { kit } });
    const base = vehEval('91', vehFactoryCfg('91')).stats.kit;
    const full = { ...base, monitor: 'portable', ivkit: 'ivio_bag', airway: 'video', cpap: 'cpap_hfnc', vent: 'multi', lucas: 'lucas', trauma: 'tactical', spine: 'vacuum', ultrasound: 'handheld' };
    const m = (tags, kits, crit = true) => emsGearFor(new Set(tags), kits.map((k) => u(k)), crit);
    // 規則表的器材格、等級、病情標籤都存在
    const tags = new Set(Object.values(EMS_MED_TAGS).flat().concat('ohca', 'traumaArrest', 'mci'));
    o.table = EMS_GEAR_RULES.every((R) => (VEH_ITEMS[R.slot] || VEH_BODY[R.slot]) && Object.keys(R.fx).every((t) => (VEH_ITEMS[R.slot] || VEH_BODY[R.slot]).tiers[t]) && R.tags.every((t) => tags.has(t)));
    // 對症有感、不對症沒差、缺關鍵器材變慢；危急以外不罰
    o.cpap = m(['pulmEdema'], [{ ...base, cpap: 'cpap_hfnc' }]).mult > 1.5 && m(['pulmEdema'], [base]).mult < 0.9 && m(['pulmEdema'], [base], false).mult === 1;
    o.none = m(['minorTrauma'], [{ ...base, cpap: 'cpap_hfnc', vent: 'multi', lucas: 'lucas' }]).mult === 1 && m([], [full]).mult === 1;
    // 效果相加：全滿的倍率剛好是 1 + 各項總和；兩輛車的器材合併計算、同一格不重複加
    const g = m(['ohca'], [full]);
    o.sum = Math.abs(g.mult - 1 - g.hit.reduce((a, h) => a + h.v, 0)) < 1e-9 && g.mult < 4;
    o.pool = m(['pulmEdema'], [base, { ...base, cpap: 'cpap_hfnc' }]).miss.length === 0 && m(['ohca'], [full, full]).mult === g.mult;
    // 化災案件：偵檢器材在非戰術畫面有作用
    const cP = SPAWNC.map((c) => [c, DIR.map((d) => [c[0] + d[0], c[1] + d[1]]).find((a) => cls(a[0], a[1]))]).find((x) => x[1] && inCity(x[0][0], x[0][1]));
    const rate = (k, code, vs) => {
      const inc = makeInc(k, cP[0], cP[1], 'city', true, { ax: cP[1][0], ay: cP[1][1], F: {} }, {});
      const v = S.units.find((x) => x.st === 'idle'), old = { ...v };
      Object.assign(v, { code, st: 'work', inc: inc.id, vstats: { ...v.vstats, ...vs } });
      inc.rev = 1; inc.ph = 1; inc.epa = EPA_ST.none; inc.work = 0.01; S.inc.push(inc); reindex();
      const n = inc.need.reduce((a, g) => a + g.n, 0);
      stepProgress(inc, 0.01, v, n, n, 1, 1, 1, true, false, false);
      const r = (inc.work - 0.01) / 0.01;
      S.inc.pop(); Object.assign(v, old); reindex();
      return r;
    };
    o.haz = rate('chem', '機', { detMult: 1.65 }) / rate('chem', '機', { detMult: 1 });
    // 案件面板與改裝說明來自同一張表
    o.txt = emsGearText('cpap', 'cpap_hfnc').includes('急性肺水腫 +70%') && garDesc('monitor', 'aed12', VEH_ITEMS.monitor.tiers.aed12).includes('−15%');
    o.ok = o.table && o.cpap && o.none && o.sum && o.pool && Math.abs(o.haz - 1.65) < 0.01 && o.txt;
    return o;
  })()`);
})();
check('97. 器材對症：對得上病情才加速、危急個案缺關鍵器材變慢、效果相加；化災偵檢升級有作用', gear97.ok, gear97);

// 98. 對話的記憶：分隊記得自己跑過的案件、會講新聞跑馬燈；講過的話有冷卻；不進存檔、不用模擬亂數
const mem98 = (() => {
  const sb = createAppSandbox({ seed: 11 });
  return sb.run(`(() => {
    const o = {};
    const u = S.units.find((x) => x.st === 'idle' && x.si >= 0), other = S.units.find((x) => x.si >= 0 && x.si !== u.si).si;
    const inc = (over) => ({ id: 9001, k: 'mfire', nm: '住宅火警', addr: '前鎮區中山路 88 號', x: 0, y: 0, t0: S.t, pm: {}, log: [], need: [], ...over });
    const run = (i, ok) => { const was = u.inc; u.inc = i.id; stnRememberCase(i, ok); u.inc = was; };
    const save = JSON.stringify(S);
    run(inc({ tacS: [{ resc: 3, lost: 0 }] }), 1);
    const hot = stnHotLines(u.si).flat().join();
    o.own = hot.includes('中山路') && hot.includes('3 個') && !stnHotLines(other).length;
    // 有人罹難：只講安慰的話，也不插新聞和貓狗
    run(inc({ tacS: [{ resc: 1, lost: 1 }] }), 1);
    OPINION.news = [{ tag: '氣象', lv: 'civic', text: '今日港都陽光燦爛，記得補水' }];
    o.grave = stnTalkHot(u.si, { mode: 'day', hr: 12 }, 'sofa').every((l) => !/電視/.test(l[0])) && stnMemOf(u.si)[0].f === 'dead';
    // 小朋友、大量傷患等案件平安結束也不拿來說笑
    run(inc({ k: 'mci' }), 1); o.kid = stnHotLines(u.si).length === 0;
    run(inc({ k: 'hoax' }), 1);
    const news = talkNews(u.si).flat().join();
    o.news = news.includes('今日港都陽光燦爛');
    // 新聞報到自己隊上的案件
    OPINION.news = [{ tag: '後續', lv: 'good', text: opShortAddr(inc().addr, false) + '「住宅火警」處理完畢' }];
    o.ownNews = /上新聞|在播|媽媽/.test(talkNews(u.si).flat().join()) && !/上新聞|媽媽/.test(talkNews(other).flat().join());
    // 過幾個小時變成「早上那件」，兩天後不再提
    const t0 = S.t; S.t += DAY_LEN / 3;
    o.old = !stnHotLines(u.si).length && stnOldLines(u.si).length > 0;
    S.t = t0 + DAY_LEN * 3; o.forget = !stnMemOf(u.si).length; S.t = t0;
    o.pure = JSON.stringify(S) === save;
    // 台詞形狀：1～4 句、代入後不超過 24 字，沒有漏代入的記號
    const e = { t: S.t, ad: '中山四路', n: 12, u: '鳳山11', h: '港醫', h2: '港都長青' }, all = [];
    for (const T of [TALK_CASE, TALK_CASE_OLD, CC_RECENT]) for (const k in T) { const f = talkFill(T[k], e); if (f.length !== T[k].length) o.bad = k; all.push(...f); }
    for (const k in TALK_PET) all.push(...TALK_PET[k]);
    const bad = all.filter((l) => l.length > 4 || l.some((s) => !s || s.length > 24 || /[{}]/.test(s)));
    o.n = all.length; o.badLines = bad;
    o.shape = !bad.length && !o.bad && all.length > 60;
    // 冷卻：五分鐘內不重複，換分隊看也一樣；沒台詞可講時挑最久沒講的
    TALK_HEARD.clear();
    const many = [...Array(200)].map((_, i) => ['冷' + i]), spk = [{ x: 0, y: 0, tag: 'a' }], heard = [];
    for (let t = 5000; t < 5000 + TALK_COOL; t += 10) for (const k of ['A', 'B']) { const b = talkNow(k, t + 2, spk, () => many, 1); if (b) heard.push(b.s); }
    o.cool = heard.length > 50 && new Set(heard).size === heard.length;
    // 剛發生的話題先講，講過就回到平常的
    const seq = []; for (let t = 9000; t < 9200; t += 10) { const b = talkNow('H', t + 2, spk, () => many, 1, () => [['剛發生']]); if (b) seq.push(b.s); }
    o.hot = seq.filter((s) => s === '剛發生').length === 1 && seq.indexOf('剛發生') < 8;
    const src = [stnRemember, stnRememberCase, stnHotLines, talkNews, talkPick, catNow, dogNow, stnDrawPets, tacSayAnswer].map(String).join('');
    o.noRng = !/\\brng\\(/.test(src);
    o.ok = ['own', 'grave', 'kid', 'news', 'ownNews', 'old', 'forget', 'pure', 'shape', 'cool', 'hot', 'noRng'].every((k) => o[k]);
    return o;
  })()`);
})();
check('98. 對話記憶：分隊記得跑過的案件與新聞話題、罹難時只安慰、冷卻期內不重複、不動存檔與亂數', mem98.ok, mem98);

// 99. 現場對話：戶外火場不講屋內的話、專屬案類有自己的台詞、剛發生的事會被提起、問句有人接；貓狗各有行為
const scene99 = (() => {
  const sb = createAppSandbox({ seed: 12 });
  return sb.run(`(() => {
    const o = { bad: [] };
    const Q = (over) => ({ u: 1, f: -1, c: -1, line: true, fat: 0, air: 1, ...over });
    for (const k in TACK) {
      const B = { T: TACK[k], k, bf: 0, F: 1, peak: 1, out: TACK[k].out, cells: [{ f: 0, c: 0, h: 0.6, s: 0.9 }], sq: [] };
      if (!TACK[k].out || tacNoFire(B)) continue;
      for (const j of ['search', 'search2', 'attack', 'hold', 'guard', 'exit', 'overhaul', 'confine', 'rit'])
        for (const s of tacSayLines(B, Q(), j)) if (/衣櫃|床底|床下|浴室|樓梯|逐間|房門|天花板/.test(s)) o.bad.push(k + ':' + j + ':' + s);
    }
    o.yard = !o.bad.length;
    const tree = { T: TACK.tree, k: 'tree', bf: 0, F: 1, peak: 0, out: 1, cells: [], sq: [] };
    o.tree = tacSayLines(tree, Q(), 'search').some((s) => /樹/.test(s)) && !tacSayLines(tree, Q(), 'search').some((s) => /工地|吊臂|機台/.test(s));
    // 剛發生的事：45 秒內提起，之後不提；沒有火的現場不會因此講到火
    const F = { T: TACK.mfire, k: 'mfire', bf: 0, F: 3, peak: 1, t0: S.t - 100, cells: [{ f: 0, c: 0, h: 0.6, s: 0.9 }], L: { N: [{}] }, sq: [], ev: [{ t: 90, ty: 'danger', s: '瓦斯桶爆炸' }] };
    const has = () => tacSayLines(F, Q({ f: 0, c: 0 }), 'hold').some((s) => /好大聲/.test(s));
    o.evt = has(); F.ev[0].t = 20; o.evt = o.evt && !has();
    // 問句：同樓層另一組接話，稍後才冒出來；沒有別組就不問
    const a = Q({ f: 0, c: 0 }), b = Q({ u: 2, f: 0, c: 3 });
    F.sq = [a]; o.alone = !tacSayAsks(F, a, 'search').length;
    F.sq = [a, b]; const ask = tacSayAsks(F, a, 'search')[0];
    tacSayAnswer(F, a, 'search', ask);
    o.reply = !!b.say && TAC_SAY_ASK.search[0].slice(1).includes(b.say.s) && b.say.t > performance.now();
    // 貓：各種行為都會出現，位置都在平面圖內；警鈴一響就躲；換地方是走過去的
    const si = [...Array(SPOT.length).keys()].find((i) => stnCatOf(i)), cat = stnCatOf(si), L = stnLayout(340, STN_H, 1);
    const seen = new Set(), day = { mode: 'day', hr: 12 }, nt = { mode: 'night', hr: 2 }, R = [[L.desk.x + 60, L.desk.y + 50, 0, 'sit', 'desk']];
    let jump = 0, prev = null, inside = true;
    for (let t = 0; t < 4000; t += 0.25) {
      const c = catNow(L, cat, day, false, t, R);
      seen.add(c.act);
      if (c.x < 0 || c.x > L.W || c.y < 0 || c.y > L.H) inside = false;
      if (c.act === 'walk' && prev && prev.act === 'walk' && Math.hypot(c.x - prev.x, c.y - prev.y) > 60) jump++;
      prev = c;
    }
    for (let t = 0; t < 2000; t += 1) seen.add(catNow(L, cat, nt, false, t, []).act);
    o.cat = ['sleep', 'push', 'groom', 'window', 'stretch', 'box', 'laser', 'rub', 'knead', 'walk', 'zoom'].filter((x) => !seen.has(x));
    o.catOk = !o.cat.length && inside && !jump && catNow(L, cat, day, true, 5, R).act === 'hide';
    // 黑狗：吃飯時間討食、有車出去時在門口等
    const us = [{ id: 1, si, st: 'go', x: 0, y: 0 }], dogs = new Set();
    for (let t = 0; t < 3000; t += 12) dogs.add(dogNow({ L, W: L.W, life: { mode: 'day', hr: 12, m: 730 }, lead: false, t, si, us, bays: [] }).act);
    o.dog = [...dogs]; o.dogOk = ['tail', 'belly', 'beg', 'wait'].every((x) => dogs.has(x));
    // 每個動作都畫得出來，也都有隊員的反應
    const g = document.createElement('canvas').getContext('2d');
    for (const act of [...seen, 'hide', 'sit']) for (const p of [0.1, 0.5, 0.75, 0.9]) stnDrawCat(g, cat, { x: 50, y: 50, act, p, dir: 1, dot: [55, 52] }, 3);
    for (const act of ['sleep', 'tail', 'belly', 'beg', 'wait', 'wheel', 'greet', 'alert']) stnDrawDog(g, { x: 50, y: 50, act, ang: 0 }, 3);
    for (let t = 0; t < 12; t++) stnDrawK9Nose(g, L, t, si);
    PET_NOW.si = si; PET_NOW.acts = ['push']; o.react = stnPetLines(si).some((l) => l.join().includes(cat.nm)) && !stnPetLines(si + 1).length;
    o.ok = o.yard && o.tree && o.evt && o.alone && o.reply && o.catOk && o.dogOk && o.react;
    return o;
  })()`);
})();
check('99. 現場對話看場地與剛發生的事、問句有另一組接；貓狗各有行為、換地方用走的', scene99.ok, scene99);
