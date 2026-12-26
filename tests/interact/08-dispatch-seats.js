// 核心互動測試：進線鈴聲、派遣席負荷、自動大修、日報、複合災害與對話
'use strict';
const { check, createAppSandbox } = require('./harness');

// 75. 點開案件時同時進線幾通就響幾聲（只響第一次，已派遣不響）；受理台環境音只有小聲鍵盤，案件再多也沒有背景電話鈴；分隊類型（機場、港務、特搜、成德）平面圖有不同的房間；港務人力依車輛數估算；紀錄徽章只顯示未讀
const stn75 = (() => {
  const sb = createAppSandbox({ seed: 75 });
  return sb.run(`(() => {
    const o = {};
    const inc0 = S.inc;
    o.desk = [0, 1, 2, 4, 9].map((n) => { S.inc = Array.from({ length: n }, (_, i) => ({ id: -1 - i, k: 'mfire' })); const a = sirenAmbMap(); return JSON.stringify(a); }).join(' ');
    S.inc = inc0;
    o.rings = [1, 2, 6, 12].map((n) => new Set(sfxRingNotes(n).map((x) => Math.floor(x[0] / 0.5 + 1e-6))).size);
    const c = { id: -9, calls: 6 }, sent = { id: S.units[0].inc = -10, calls: 3 };
    o.rings.push(callRings(c), callRings(c), callRings(sent), callRings({ id: -11, calls: 2, train: 1 }));
    S.units[0].inc = null;
    const idx = (n) => SPOT.findIndex((s) => s.n === n);
    o.kinds = ['機場', '港務一', '特一', '成德', '苓和'].map((n) => stnKind(idx(n)));
    o.gym = o.kinds.map((k) => (stnKindTop(k) || [''])[0]);
    // 特搜四樓：訓練場與器材倉儲並排且不重疊；三樓照常是健身房與勤教室
    const L = stnKindLayout(stnLayout(340, stnViewH(8, true), 1, true), 'usar');
    o.usar =
      L.top.x + L.top.w < L.cache.x && L.cache.x + L.cache.w <= L.stair.x && L.top.y > L.gym.y + L.gym.h && L.brief.w > 80 &&
      L.door.top < L.top.x + L.top.w && L.door.cache > L.cache.x &&
      !stnKindLayout(stnLayout(340, STN_H), '').cache;
    const pc = stnCrew(idx('港務一'));
    o.port = [pc.staff, pc.on];
    o.ok =
      o.rings.join() === '1,2,6,12,6,0,0,0' &&
      o.desk === Array(5).fill('{"desk":0.4}').join(' ') &&
      o.kinds.join() === 'air,port,usar,hq,' &&
      new Set(o.gym).size === 5 &&
      pc.staff > 0 && pc.on > 0 &&
      o.usar;
    return o;
  })()`);
})();
check(
  '75. 進線音依報案通數響幾聲；機場、港務、特搜、成德分隊平面圖各有特殊房間，港務人力依車輛數估算',
  stn75.ok,
  stn75,
);

// 76. 手機「案件」徽章與案件清單標題是同一個數字：例行外出不計入
const cnt76 = (() => {
  const sb = createAppSandbox({ seed: 76 });
  return sb.run(`(() => {
    const o = {};
    S.duties.push({ ...S.duties[0], id: 987601, rt: 1 }, { ...S.duties[0], id: 987602, rt: 1 });
    const rt = S.duties.filter((d) => d.rt).length;
    dirty();
    ui();
    o.badge = Number(document.getElementById('mobCallCnt').textContent) || 0;
    o.head = Number((callsHTML().match(/ccnt">(\\d+)</) || [])[1]);
    o.rt = rt;
    o.all = S.inc.length + S.duties.length + (S.mr || []).length;
    o.ok = o.rt >= 2 && o.badge === o.head && o.head === o.all - o.rt;
    return o;
  })()`);
})();
check('76. 手機案件徽章與案件清單標題數字一致，分隊例行外出不計入', cnt76.ok, cnt76);

// 77. 派遣席負荷：1 席派出一件後要忙一陣子，第二件排隊；席位空了就接，嚴重的先派；6 席可同時派；建議席數開局 1、全開 6
const seat77 = (() => {
  const run = (disp) => {
    const sb = createAppSandbox({ seed: 5 });
    return sb.run(`(() => {
      S.spawn = 9999; S.dspawn = 9999; S.inc = []; S.duties = [];
      S.cc.disp = ${disp}; S.cc.dispOn = 1; S.cc.busy = []; S.cc.t = 0;
      for (let g = 0; g < 200 && S.inc.length < 3; g++) { spawn(); S.inc = S.inc.filter((i) => !ccUnits(i) && KIND[i.k].cls === '救護' && !i.nurseTriage); }
      for (const i of S.inc) i.rev = 1;
      stepCC(0.1); reindex();
      const first = S.inc.filter((i) => ccUnits(i) > 0).length, held = S.inc.filter((i) => i.ccHold !== undefined).length;
      for (let k = 0; k < 1200 && S.inc.some((i) => !ccUnits(i) && !onScene(i).length) ; k++) step(0.05);
      const all = S.inc.every((i) => ccUnits(i) > 0);
      const w = ccSeatsWant(), n0 = S.nst; S.nst = SPOT.length; const w51 = ccSeatsWant(); S.nst = n0;
      return { first, held, all, w, w51, load: /派遣席負荷/.test(ccLoadHTML()) };
    })()`);
  };
  const a = run(1),
    b = run(6);
  return {
    a,
    b,
    ok: a.first === 1 && a.held === 2 && a.all && b.first === 3 && !b.held && a.w === 1 && a.w51 === 6 && a.load,
  };
})();
check('77. 派遣席負荷：1 席逐件派遣、其餘排隊後補派，6 席可同時派；建議席數開局 1、51 隊 6', seat77.ok, seat77);

// 78. 自動排程大修：車況低於門檻自動送廠、不超過車位數、每隊留同型車；特殊日與經費不足時暫停；手動送修有上限
const auto78 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    S.spawn = 9999; S.dspawn = 9999; S.inc = []; S.duties = []; S.money = 30000;
    fleetEnsure();
    const F = S.units.filter(fleetCounted);
    for (const u of F) { u.cond = 40; u.ovh = 0; }
    const run = (n) => { for (let i = 0; i < n; i++) { depotTick(); depotAutoStep(5); } depotTick(); };
    const out = () => F.filter(depotNeeds);
    S.money = 400; run(5); o.poor = out().length === 0;
    S.money = 30000; S.sday = S.sday || {}; const c0 = S.sday.cur; S.sday.cur = { k: 'x' }; run(5); o.sday = out().length === 0; S.sday.cur = c0;
    run(40);
    o.bays = out().length === depotBays();
    // 沒有同型車留隊的，每隊最多一輛
    const alone = {};
    for (const u of out()) if (!F.some((x) => x.si === u.si && x.code === u.code && !depotNeeds(x))) alone[u.si] = (alone[u.si] || 0) + 1;
    o.mate = Object.values(alone).every((n) => n <= 1);
    for (const u of F) if (u.st === 'idle') fleetAct('ovh', u.id);
    o.cap = out().length === depotBays() * 2 && /已排滿/.test(msg);
    for (const u of F) { u.st = 'idle'; u.oosT = 0; u.oosReason = ''; u.ovh = 6; u.cond = 40; }
    depotTick(); run(5);
    o.worn = out().length === 0 && depotWornOut().length === F.length;
    depotAutoSet('rep'); run(5);
    o.rep = out().length > 0 && out().every((u) => u.cond === 100);
    depotAutoSet('on'); o.off = !S.depotAuto.on;
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check('78. 自動排程大修：不超過車位、留同型車、特殊日與缺錢暫停；手動送修滿額擋下；可自動汰換', auto78.ok, auto78);

// 79. 局長日報：換日產生、含市長目標與續聘步調、最多三項預警、保留 7 天、可存讀檔
const rep79 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    for (let i = 0; i < 9; i++) { S.day = i + 2; S.pub = Object.assign({}, S.pub, { v: 60 - i * 7 }); dayRepDaily(); }
    const L = S.dayRep.list, r = L[0];
    o.keep = L.length === 7 && r.day === 9;
    o.goals = r.term.gs.length === 3 && r.term.need === 7;
    o.warn = r.warn.length >= 1 && r.warn.length <= 3 && r.warn.some((w) => /民意/.test(w.s));
    S.cc.lateD = 10; S.cc.lateN = 4; S.nst = 30; S.day = 11; dayRepDaily();
    o.seat = S.dayRep.list[0].warn.some((w) => w.go === 'cc' && /建議增到/.test(w.s));
    o.html = /市長目標/.test(dayRepBody(S.dayRep.list[0])) && /近|第 10 天/.test(dayRepHqHTML());
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check('79. 局長日報：市長目標進度、續聘步調、派遣席與民意預警，保留 7 天', rep79.ok, rep79);

// 80. 複合災害：依分隊數解鎖、三波接續共用應變措施、災害量隨規模放大、逾時扣分有上限、讀檔由下一波接續
const comp80 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    S.day = 21; S.t = 20 * DAY_LEN + 1; S.money = 50000; S.spawn = 9999; S.dspawn = 9999; S.inc = []; S.duties = [];
    sdayS().next = 9999;
    o.lock = /25 隊/.test(sdaySchedule('storm', 'c', false)) && !sdayCompOpen().length && sdayScale() === 1;
    while (S.nst < 25) { const i = S.nst++; for (const c of econNewStationCodes(i)) addU(i, c, true); hrOnNewStation(i); }
    reindex();
    o.open = sdayCompOpen().join() === 'storm' && sdayScale() > 1.2;
    o.sched = sdaySchedule('storm', 'c', false) === '' && S.sday.sched.comp === 'storm';
    const key0 = hrDisasterKey();
    const T1 = ccJobT();
    sdayPrep('eoc'); sdayPrep('power'); sdayPrep('boat'); sdayPrep('usar');
    o.prep = !!S.sday.sched.prep.eoc && !!S.sday.sched.prep.power && !!S.sday.sched.prep.boat && !S.sday.sched.prep.usar;
    const seen = [];
    let gaps = 0, resume = null, eoc = false, key = true, hud = '';
    for (let n = 0; n < 30000 && (S.sday.sched || S.sday.cur || S.sday.wrap); n++) {
      step(0.1);
      const c = S.sday.cur;
      if (!c) continue;
      if (!eoc) eoc = ccJobT() < T1 * 0.7;
      if (hrDisasterKey() !== key0) key = false;
      if (seen[seen.length - 1] !== c.k) seen.push(c.k);
      if (c.gap && !c.seenGap) {
        c.seenGap = 1; gaps++;
        hud = hud || sdayHud();
        if (!resume) {
          const keep = S.sday;
          S.sday = JSON.parse(JSON.stringify(keep));
          sdayAfterLoad();
          const q = S.sday.sched;
          resume = !S.sday.cur && q && q.comp === 'storm' && q.ci === 1 && q.k === 'rain' && !!q.prep.eoc;
          S.sday = keep;
        }
      }
      if (!c.gap) c.seenGap = 0;
    }
    o.seq = seen.join() === 'typhoon,rain,outage' && gaps === 2;
    o.eoc = eoc; o.key = key; o.resume = resume; o.hud = /下一波/.test(hud);
    const L = S.sday.log[0];
    o.log = L && L.comp === 'storm' && L.n > 20 && /颱風水患複合災害/.test(sdayHQHTML());
    S.sday.cur = { id: 9, k: 'rain', lv: 1, prep: {}, st: { rep0: 100 } };
    let sum = 0;
    for (let i = 0; i < 40; i++) sum += sdayPen({ pen: 8 });
    o.cap = Math.round(sum) === 60;
    S.sday.cur = null;
    o.normal = sdayPen({ pen: 8 }) === 8;
    o.seen = seen; o.n = L && L.n;
    o.ok = ['lock', 'open', 'sched', 'prep', 'seq', 'eoc', 'key', 'resume', 'hud', 'log', 'cap', 'normal'].every((k) => o[k]);
    return o;
  })()`);
})();
check('80. 複合災害：依規模解鎖、三波接續共用應變與停休命令、讀檔接續、進線隨規模放大、扣分有上限', comp80.ok, comp80);

// 81. 對話泡泡：無火救助現場不說煙、火與水線；火場照舊；俯視圖平時有人閒聊、出勤時收起，畫面不動存檔與模擬亂數
const say81 = (() => {
  const sb = createAppSandbox({ seed: 81 });
  return sb.run(`(() => {
    const o = { bad: [], kinds: 0 };
    const FIRE = /煙|火(?!車)|燒|燃|燙|燼|降溫|高溫|水線|水帶|瞄子|射水/;
    const NF = ['search', 'search2', 'smoke', 'hold', 'guard', 'force', 'forceClean', 'dctrl', 'exit', 'exitNoLine', 'locate', 'found', 'carry', 'ladder', 'pitchlad', 'aeriallad', 'escort', 'veis', 'buddy', 'rit'];
    for (const k in TACK) {
      if (!TACK[k].nofire) continue;
      o.kinds++;
      const B = { T: TACK[k], peak: 0, cells: [], extHeat: [] };
      const q = { f: -1, c: -1, line: false };
      if (!tacNoFire(B)) { o.bad.push('nf:' + k); continue; }
      for (const key of NF) for (const s of tacSayLines(B, q, key)) if (FIRE.test(s)) o.bad.push(k + ':' + key + ':' + s);
      for (const key of ['search', 'force', 'hold', 'smoke']) if (!tacSayLines(B, q, key).length) o.bad.push('空:' + k + ':' + key);
    }
    const H = { T: TACK.house || {}, peak: 1, cells: [{ h: 0.6, s: 0.9 }] };
    o.fire = tacSayLines(H, { f: -1, c: -1, line: true }, 'smoke') === TAC_SAY.smoke;
    o.road = tacSayLines({ T: TACK.rtc, peak: 0, cells: [] }, { f: -1, c: -1 }, 'search').some((s) => /車/.test(s));
    // 閒聊
    const spk = [{ x: 0, y: 0, tag: 'a' }, { x: 20, y: 0, tag: 'a' }];
    const L = () => [['問', '答'], ['再問', '再答']];
    const st = JSON.stringify(S);
    let q = 0, a = 0, gone = 0;
    for (let t = 0; t < 400; t += 0.5) {
      const b = talkNow('t81', t, spk, L);
      if (!b) continue;
      if (/問/.test(b.s)) q++; else a++;
    }
    for (let t = 400; t < 600; t += 0.5) if (talkNow('t81', t, t % 10 < 1 ? spk : [], L) && t % 10 >= 1) gone++;
    o.chat = q > 20 && a > 20;
    o.gone = gone === 0;
    // 各時段、各類人的句子都取得到
    const tags = { roll: ['roll', 'rollB'], brief: ['brief', 'briefB'], aar: ['aar', 'aarB'], drill: ['drill'], clean: ['clean'], check: ['check'], gym: ['gym'], night: ['game', 'duty'], day: ['sofa', 'dine', 'pc', 'cook', 'vol', 'duty'] };
    o.lines = Object.keys(tags).every((m) => tags[m].every((g) => stnTalkLines(0, { mode: m, hr: 12, m: 720 }, g).length > 1));
    // 依場所與處境的補充句；同一段時間不重複
    const say = (B, q, k) => tacSayLines(B, { f: 0, c: 0, fat: 0, air: 1, line: true, ...q }, k).join();
    const F = (k) => ({ T: TACK[k], k, bf: 0, F: 6, peak: 1, cells: [{ f: 0, c: 0, h: 0.6, s: 0.9 }], L: { N: [{}] } });
    o.place = /床號/.test(say(F('nursing'), { f: -1 }, 'search')) && !/床號/.test(say(F('fact'), { f: -1 }, 'search')) && /貨架/.test(say(F('fact'), { f: -1 }, 'search'));
    o.tired = /沒力/.test(say(F('mfire'), { f: -1, fat: 0.9 }, 'attack')) && !/沒力/.test(say(F('mfire'), { f: -1 }, 'attack'));
    const many = [];
    for (let i = 0; i < 12; i++) many.push(['句' + i]);
    const heard = [];
    for (let t = 0; t < 600; t += 1) { const b = talkNow('t81b', t, [{ x: 0, y: 0, tag: 'a' }], () => many, 1); if (b && heard[heard.length - 1] !== b.s) heard.push(b.s); }
    o.vary = heard.length > 40 && heard.every((s, i) => !heard.slice(Math.max(0, i - 8), i).includes(s));
    o.dup = [STN_LINES, STN_LINES_WHEN, STN_LINES_VISIT, STN_LINES_AFTER, CC_LINES, HQ_OFF_TALK].every((T) => Object.values(T).every((l) => new Set(l.map((x) => x[0])).size === l.length)) && Object.values(TAC_SAY).every((l) => new Set(l).size === l.length);
    o.pure = JSON.stringify(S) === st;
    const src = [stnTalkCtx, stnAfterLines, stnGags, turnLines, ccTalkCtx, hqTalkCtx, tacSayCtx, tacChatMore, stnDrawTalk, stnTalkLines, talkNow, hqDrawTalk, ccDrawTalk, hqOffWalk, stnAmbWalk].map(String).join('');
    o.noRng = !/\\brng\\(/.test(src);
    o.ok = !o.bad.length && o.kinds > 40 && ['fire', 'road', 'chat', 'gone', 'lines', 'place', 'tired', 'vary', 'dup', 'pure', 'noRng'].every((k) => o[k]);
    return o;
  })()`);
})();
check(
  '81. 對話泡泡：救助現場不喊煙火與水線、火場照舊；俯視圖平時一問一答，人離開就收起，不動存檔與亂數',
  say81.ok,
  say81,
);

// 82. 收到派遣的對話與整裝碎碎念：四句依序、同案只報一次；士氣低抱怨多、士氣高玩笑與熱血多、平穩時少；重大傷病不開玩笑
const turn82 = (() => {
  const sb = createAppSandbox({ seed: 82 });
  return sb.run(`(() => {
    const o = {};
    const inc = spawnK({ k: 'mfire' });
    const st = JSON.stringify(S);
    const said = [];
    const mk = (i) => ({ l: dispStnLines(i, 'mid') });
    for (let t = 0; t < 30; t += 0.1) {
      const c = dispChatNow('t82', t, [inc], mk);
      if (c && said[said.length - 1] !== c.who + c.s) said.push(c.who + c.s);
    }
    o.said = said;
    o.seq = said.length === 4 && /^0我們收到派遣了/.test(said[0]) && /^1.*什麼案件/.test(said[1]) &&
      said[2].includes(KIND.mfire.n) && /^1好的/.test(said[3]);
    // 地址還沒確認時不能先講出來
    const hid = { ...inc, rev: 0, train: 0, addr: '祕密路9號', addrAt: 1e9, t0: S.t };
    o.hide = !dispCaseTxt(hid).includes('祕密路') && dispCaseTxt({ ...hid, addrAt: undefined }).includes('祕密路');
    const spk = [1, 2, 3].map((i) => ({ id: i + '|0', uid: i, x: i * 40, y: 0 }));
    const cnt = (m) => {
      let n = 0;
      for (let t = 0; t < 300; t += 0.5) n += turnTalkNow('m' + m, t, spk, m, () => turnLines(m, inc, false, 10), '').length;
      return n;
    };
    o.n = ['lo', 'mid', 'hi'].map(cnt);
    o.freq = o.n[0] > o.n[1] * 2.5 && o.n[2] > o.n[1] * 2;
    o.mood = turnMood(30) === 'lo' && turnMood(60) === 'mid' && turnMood(85) === 'hi';
    const JOKE = /飲料|左腳|腿短|中樂透|帽子|偷看牌/;
    o.joke = turnLines('hi', inc, false, 10).some((s) => JOKE.test(s)) && !turnLines('hi', { k: 'collapse' }, false, 10).some((s) => JOKE.test(s));
    // 上車後泡泡改由車頭冒出
    const cab = [{ id: 'cab1', uid: 1, x: 5, y: 7 }];
    let hit = 0;
    for (let t = 0; t < 60; t += 0.5) {
      turnTalkNow('c', t, t % 2.6 < 1 ? [spk[0]] : cab, 'lo', () => ['哎'], '').forEach((b) => { if (b.x === 5 && b.y === 7) hit++; });
    }
    o.cab = hit > 5;
    o.pure = JSON.stringify(S) === st;
    o.ok = ['seq', 'hide', 'freq', 'mood', 'joke', 'cab', 'pure'].every((k) => o[k]);
    return o;
  })()`);
})();
check(
  '82. 出勤對話：收到派遣四句依序且同案只報一次、未確認地址不外洩；碎碎念依士氣增減、重大案件不開玩笑',
  turn82.ok,
  turn82,
);
