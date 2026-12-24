// 互動回歸測試 115～118：急診分區與看板一致、檢傷心電圖與心導管室、特搜醫療組接醫師、學員與院內人員
'use strict';

const { check, createAppSandbox } = require('./harness');

// 分區床數：合計等於看板的急診床數；畫面上每一區躺的人數等於看板；加護病房床數與占用相同
const zone115 = createAppSandbox({ seed: 31 }).run(`(() => {
  const o = { sum: true, bed: true, used: true, icu: true, obs: true, gap: true };
  const T = S.t;
  for (const dt of [0, 90, 210]) {
    S.t = T + dt; hospSnap = null; S.hospPt = [];
    const U = S.units.filter((x) => isAmb(x)).slice(0, 12);
    // 留觀與內科塞進多位病人
    U.forEach((u, i) => { u.hpt = [{ d: '', c: 0, z: i % 3 ? 0 : 1 }]; hospAdmit(u, 0, 10); });
    for (const p of S.hospPt.slice(0, 5)) p.pl = [['ed', S.t - 1], ['obs', S.t + 60]];
    HOSP.forEach((H, hi) => {
      const E = hospLoad(hi), M = EMOC_HOSP_META[hi], P = hospvPlan(E);
      if (M.zones.reduce((a, b) => a + b, 0) !== M.edBeds || E.zones.reduce((a, z) => a + z.used, 0) !== E.edUsed) o.sum = false;
      if (E.zones.some((z) => z.used > z.cap || P.Q.beds.filter((b) => b.z === z.z).length !== z.cap)) o.bed = false;
      const occ = hospOccupy(P.Q, E, hi, []);
      const moving = P.Q.beds.filter((b) => occ.get(b) === false).length;
      if (E.zones.some((z) => { const n = P.Q.beds.filter((b) => b.z === z.z && occ.get(b)).length; return n > z.used || n < z.used - moving; })) o.used = false;
      // 加護病房：畫出的床與有人的床
      const r = P.rooms.find((x) => x.n === '加護病房');
      // 中度級有 8 床的搬到二樓：推床走電梯，看板註明樓層
      if (!!r !== (E.icuCap > 0 && !P.icuUp) || (P.icuUp && (E.tier !== 'mid' || E.icuCap !== 8))) o.icu = false;
      if (P.icuUp && (String(hospvWay(P)('icu')) !== String([hospLiftAt(P.L)]) || !hospViewHTML(hi).includes('加護病房（二樓）'))) o.icu = false;
      // 床與手術檯不能疊在一起：病床寬 1.3 加旁邊的儀器，手術檯連麻醉機、器械台約 4 公尺
      if (r && (r.w - 0.4) / E.icuCap < 2) o.gap = false;
      const or = P.rooms.find((x) => x.n === '手術室');
      if (or && E.orCap > 1 && (or.w - (P.st.mil ? 3.3 : 0)) * 0.42 < 4) o.gap = false;
      if (r) {
        let n = 0, on = 0;
        const hb = hospBed, G = hospvPen(document.createElement('canvas').getContext('2d'), 14, 1, P.st);
        hospBed = (g, b, w) => { n++; if (w) on++; };
        hospvRoom(G, r.n, r.x, r.y, r.w, E, { ct: 0, or: 0, cath: 0, icu: 0 }, 1, () => {});
        hospBed = hb;
        if (n !== E.icuCap || on !== E.icu) o.icu = false;
      }
      if (!P.rooms.some((x) => x.n === '藥局')) o.icu = false;
    });
  }
  // 越大間分越多區；留觀的病人躺在留觀區
  const nz = (t) => EMOC_HOSP_META.filter((m) => m.tier === t).map((m) => emocZones(m).length);
  o.big = nz('heavy').every((n) => n === 4) && nz('mid').every((n) => n === 3) && nz('basic').every((n) => n === 3);
  const Q = hospvPlan(hospLoad(0)).Q;
  o.obs = hospBedAt({ o: 0 }, 'obs', Q).z === 2 && hospBedAt({ o: 8 }, 'obs', Q).z === 3 && hospBedAt({ e: 0, z: 0 }, 'ed', Q).z === 0;
  o.html = hqEmocHTML().includes('留觀一區');
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('115. 急診分區：床數與占用等於 EMOC 看板、加護病房床數相同、越大間分越多區', zone115.ok, zone115);

// 心臟主訴先在檢傷做心電圖；確診才打給心導管室，心臟科醫師趕到；沒有心導管室的醫院聯絡轉院
const ecg116 = createAppSandbox({ seed: 32 }).run(`(() => {
  const o = {};
  const ix = (n) => Number(Object.keys(MED).find((i) => MED[i].imp === n));
  const e = (n) => hospEcg({ k: 'ems', pm: { cc: ix(n) } }, hospDept({ k: 'ems', pm: { cc: ix(n) } }));
  o.tag = e('疑似急性心肌梗塞') === 1 && e('單純外傷') === 0 && e('發熱待查') === 0;
  const u = S.units.find((x) => isAmb(x));
  const T = HAND_BASE;
  const go = (hi, d, c, ecg) => {
    S.hospPt = []; HOSP_AT.clear();
    const H = HOSP[hi]; u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = [];
    u.hpt = [{ d, c, z: 0, ecg }]; hospAdmit(u, hi, T); HOSP_HAND.set(u, { T, ex: 0, down: 0 }); u.wait = T; hospTick();
    const E = hospLoad(hi), P = hospvPlan(E), a = HOSP_AT.get(u.id), f = [];
    for (let x = T * 0.1; x < T * 0.9; x += 0.05) {
      u.wait = T - x;
      const s = hospStage(u);
      f.push({ s, w: hospCrew(u, a, hospvCar(a, P.L, s), P.L, P.Q, s, 1) });
    }
    return { E, P, f, p: S.hospPt[0] };
  };
  const mi = go(0, 'cath', 1, 1);
  o.ecg = mi.f.some((x) => x.w.ecg) && mi.f.every((x) => !x.w.ecg || x.s.s[2].includes('心電圖')) && mi.f.filter((x) => x.s.k === 'tri').every((x) => x.w.st.y < mi.P.L.walk);
  o.jump = mi.f.every((x, i) => { const y = mi.f[i - 1]; return !i || !x.w.st || !y.w.st || Math.hypot(x.w.st.x - y.w.st.x, x.w.st.y - y.w.st.y) < 3; });
  o.none = !go(0, 'trauma', 1, 0).f.some((x) => x.w.ecg);
  // 電話：心電圖做完才打，只打一次
  const m2 = go(0, 'cath', 1, 1), t0 = S.t;
  const early = hospCathCall(0, 100, m2.E);
  S.t = t0 + 13;
  const say = []; for (let t = 100; t < 120; t += 0.5) { const c = hospCathCall(0, t, m2.E); if (c && say[say.length - 1] !== c.s) say.push(c.s); }
  o.call = !early && say.length === 3 && say[0].includes('心導管室') && !hospCathCall(0, 130, m2.E);
  // 兩位醫師：一位到心導管室換手術衣，一位先到病床旁
  const G = { staff: (x, y, a, role, id) => G.at.push([x, y, role, id]), at: [] };
  const see = (dt) => { S.t = m2.p.pl[0][1] + dt; G.at = []; hospCathTeam(G, m2.P, 0, 1, () => {}); return G.at; };
  const bed = hospBedAt(m2.p, 'resus', m2.P.Q), mid = see(-1);
  o.team = see(-20).length === 0 && mid.length === 2 && mid.some((q) => q[2] === 'or') && mid.some((q) => Math.hypot(q[0] - bed.x - 1, q[1] - bed.y - 1) < 2.5) && see(30).length === 0;
  S.t = t0;
  // 大仁醫院有急性冠心症重度級能力，自己做；沒有心導管室的中度級醫院才轉院
  const nc = HOSP.findIndex((H) => H.n === '張綜合醫院'), dr = HOSP.findIndex((H) => H.n === '大仁醫院');
  const b = go(nc, 'cath', 1, 1); S.t = t0 + 13;
  o.refer = hospCathCall(nc, 200, b.E).s.includes('張綜合醫院') && hospCathCall(nc, 203, b.E).s.includes('沒有心導管室');
  S.t = t0;
  o.able = go(dr, 'cath', 1, 1).p.pl.some((q) => q[0] === 'cath') && !b.p.pl.some((q) => q[0] === 'cath');
  S.t = t0;
  // ALS 送醫途中：護理站接到通報；一般個案不通報
  S.hospPt = []; const H = HOSP[0];
  u.st = 'hosp'; u.path = [[H.x[0], H.x[1]]]; u.hpt = [{ d: 'trauma', c: 1, z: 1 }]; u.mode = 'BLS';
  const c1 = hospAlsCall(0, 10, mi.E), c2 = hospAlsCall(0, 16, mi.E);
  o.als = c1.s === '港醫附設醫院急診您好。' && c2.s.includes('119 會送重大外傷過來');
  u.hpt = [{ d: '', c: 0, z: 0 }];
  o.quiet = hospAlsCall(0, 10, mi.E) === null;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('116. 心臟主訴在檢傷做心電圖，確診後通知心導管室、心臟科醫師趕到；ALS 送醫前先通報急診', ecg116.ok, ecg116);

// 特搜醫療組：先到綜合醫院接醫師、護理師，再到現場；取消就直接回隊；預估到場含繞路時間
const med117 = createAppSandbox({ seed: 33 }).run(`(() => {
  const o = {};
  const u = S.units.find((x) => x.code === '99' && x.st === 'idle');
  const mk = () => { let inc; for (let i = 0; i < 20 && !inc; i++) inc = spawn({ k: 'mci' }); inc.dl = inc.left = 1e6; return inc; };
  const inc = mk();
  const base = Math.round(getF(inc, modeOf('99')).D[K(Math.round(u.x), Math.round(u.y))] / CODE['99'].s), eta = etaTo(u, inc);
  o.eta = eta >= base + MED_LOAD_T;
  o.send = send(inc, u, null) && u.st === 'go' && u.docH != null && !HPSY.has(HOSP[u.docH].n);
  const hi = u.docH, end = u.path[u.path.length - 1];
  o.to = end[0] === HOSP[hi].x[0] && end[1] === HOSP[hi].x[1];
  emsProtoEnsure().unlocked.doctor_car = 2;
  o.wait = !emsCaseHasDoctor(inc, [u]);
  let at = 0, load = 0, n = 0;
  const s0 = u.turn;
  while (u.st === 'go' && n++ < 40000) {
    stepUnit(u, 0.1);
    if (u.docT > 0 && !at) { at = Math.hypot(u.x - HOSP[hi].x[0], u.y - HOSP[hi].x[1]) < 0.01 ? 1 : -1; hospSnap = null; selHosp = hi; drawHospView(); o.html = hospViewHTML(hi).includes('醫師上車中'); }
    if (u.docT > 0) load += 0.1;
  }
  o.stop = at === 1 && Math.abs(load - MED_LOAD_T) < 0.5;
  o.scene = u.st === 'work' && u.docOn === hi && u.docH == null && Math.hypot(u.x - inc.ax, u.y - inc.ay) < 14;
  o.doc = emsCaseHasDoctor(inc, [u]);
  // 人還在車上時改派別的案件：不必再接一次；回到分隊後才下車
  o.again = !medNeeds(Object.assign({}, u, { st: 'back' }), inc);
  home(u); n = 0;
  while (u.st !== 'idle' && n++ < 40000) stepUnit(u, 0.1);
  o.home = u.st === 'idle' && u.docOn == null;
  // 出發後取消
  const i2 = mk(); u.st = 'idle';
  send(i2, u, null); home(u);
  o.cancel = u.docH == null && !u.docT;
  // 其他車不受影響；演訓不繞路
  o.other = S.units.filter((x) => x.code !== '99').every((x) => !medNeeds(x, inc)) && !medNeeds(u, { train: 1 });
  o.ok = Object.values(o).every(Boolean); o.n = [base, eta];
  return o;
})()`);
check('117. 特搜醫療組先到附近醫院接醫師、護理師再到現場；預估到場含繞路；取消直接返隊', med117.ok, med117);

// 學員、警衛與背包：EMT-P 實習生只在重度級醫院且有班在訓；每院都有門口警衛；純畫面
const who118 = createAppSandbox({ seed: 34 }).run(`(() => {
  const o = {};
  const E = HOSP.map((_, i) => hospLoad(i)), d0 = S.day;
  const cnt = (k) => { let n = 0; for (let d = 1; d <= 200; d++) { S.day = d; E.forEach((e, i) => { if (hospLearners(i, e)[k]) n++; }); } S.day = d0; return n / 200 / HOSP.length; };
  hrEnsure().tpPipe = [];
  o.none = cnt('emtp') === 0;
  hrEnsure().tpPipe = [{ si: 0, day: 99 }, { si: 1, day: 99 }];
  o.emtp = E.every((e, i) => (hospLearners(i, e).emtp === 2) === (e.tier === 'heavy'));
  const sn = cnt('sn'), e2 = cnt('emt2'), fr = cnt('fresh');
  o.rate = sn > 0.25 && sn < 0.45 && fr > 0.3 && fr < 0.5 && e2 > 0.01 && e2 < 0.1;
  const seen = [];
  const body = hospStaffBody;
  hospStaffBody = (g, r, role, id, op) => { seen.push(role); return body(g, r, role, id, op); };
  const s0 = JSON.stringify([S.units, S.hospPt, S.hr]), r0 = RNG_ST;
  o.guard = HOSP.every((_, i) => { seen.length = 0; selHosp = i; drawHospView(); return seen.includes('guard') && seen.includes('emt') === (E[i].tier === 'heavy' || hospLearners(i, E[i]).emt2 > 0); });
  hospStaffBody = body;
  o.pure = JSON.stringify([S.units, S.hospPt, S.hr]) === s0 && RNG_ST === r0;
  o.talk = Object.keys(HOSP_WARD_LINES).every((k) => hospEdLines(k, { psy: false, busy: false, crit: false }).length >= 3);
  o.ok = Object.values(o).every(Boolean); o.v = [sn, fr, e2].map((x) => x.toFixed(2)).join();
  return o;
})()`);
check('118. 院內學員與警衛：EMT-P 實習生限重度級且有班在訓、EMT-2 很少見、每院有門口警衛；純畫面', who118.ok, who118);

// 跟特搜出勤的醫護穿救助服；重度級醫院各有一台 Doctor Car，接到出勤電話後跑去上車、車子開走
const dc119 = createAppSandbox({ seed: 35 }).run(`(() => {
  const o = {};
  // 救助服：與救助隊員同一套畫法（role rescue）
  const u = S.units.find((x) => x.code === '99'), H = HOSP[0], man = [];
  const body = tacManBody;
  tacManBody = (g, r, c, op) => { man.push(op.role); return body(g, r, c, op); };
  Object.assign(u, { st: 'go', turn: 0, docH: 0, docT: 5, x: H.x[0], y: H.x[1] });
  selHosp = 0; drawHospView();
  o.suit = man.filter((r) => r === 'rescue').length === 2;
  tacManBody = body;
  Object.assign(u, { st: 'idle', docH: undefined, docT: 0 });
  // 核定後重度級醫院的停車場各有一台，其他醫院沒有
  const heavy = HOSP.map((_, i) => i).filter((i) => EMOC_HOSP_META[i].tier === 'heavy');
  const cars = (i) => { let n = 0; const f = hospDocCarTop; hospDocCarTop = () => { n++; }; selHosp = i; drawHospView(); hospDocCarTop = f; return n; };
  o.before = HOSP.every((_, i) => !hospDocCar(i) && !cars(i));
  emsProtoEnsure().unlocked.doctor_car = 2;
  o.all = HOSP.every((_, i) => hospDocCar(i) === (heavy.includes(i) ? 1 : 0) && cars(i) === hospDocCar(i));
  const D = emsDcEnsure(), P = HOSP.map((_, i) => hospvPlan(hospLoad(i)));
  const mk = (i) => { const inc = { id: 88000 + S.inc.length, k: 'ems', pm: { ohca: 1 }, x: HOSP[i].p[0] + 1, y: HOSP[i].p[1], dc: DOC_ST.going, dcT: 0 }; S.inc.push(inc); return inc; };
  // 各院塗裝不同
  o.livery = new Set(heavy.map((i) => JSON.stringify(HOSP_DC_LIVERY[HOSP[i].n]))).size === heavy.length && heavy.every((i) => HOSP_DC_LIVERY[HOSP[i].n]);
  o.pick = HOSP.every((_, i) => { const p = emsDcPickHosp(mk(i)).i; return heavy.includes(i) ? p === i : heavy.includes(p); });
  o.run = o.call = o.leave = o.path = true;
  heavy.forEach((i) => {
    const inc = mk(i); D.busy[i] = inc.id;
    const at = (el) => { inc.dcT = 0; inc.dcT = emsDcElapsed(inc, i) - el; };
    at(1);
    if (hospDocCar(i) !== 3 || hospDocRunAt(P[i], i).length || !cars(i)) o.run = false;
    HOSP_CALL_DC.delete(inc);
    const say = []; for (let t = 50; t < 62; t += 0.5) { const c = hospReqCall(i, t, hospLoad(i)); if (c && say[say.length - 1] !== c.s) say.push(c.s); }
    if (say.length !== 4 || !say[0].endsWith('急診您好。') || !say[1].includes('請求 Doctor Car 出勤')) o.call = false;
    let last = null;
    for (let el = 6; el < 12.99; el += 0.05) {
      at(el);
      const q = hospDocRunAt(P[i], i);
      if (q.length !== 2 || (last && q.some((v, k) => Math.hypot(v.x - last[k].x, v.y - last[k].y) > 1.2))) o.run = false;
      // 穿過大廳外牆時一定走自動門
      if (q.some((v) => Math.abs(v.y - HOSPV_TOP) < 0.4 && Math.abs(v.x - P[i].L.door) > 1.6)) o.path = false;
      last = q;
    }
    if (!last || last.some((v) => Math.hypot(v.x - P[i].L.bays[HOSPV_DC_BAY], v.y - 3.3) > 2.2)) o.run = false;
    at(17.9); if (hospDocCar(i) !== 3 || !cars(i)) o.leave = false;
    at(18.1); if (hospDocCar(i) !== 2 || cars(i) || hospReqCall(i, 90, hospLoad(i))) o.leave = false;
    inc.dc = DOC_ST.here; inc.dcT = -0.1; if (hospDocCar(i) !== 2) o.leave = false;
  });
  o.none = emsDcPickHosp(S.inc[0]) === null;
  o.back = (S.inc = [], emsDcPrune(), heavy.every((i) => hospDocCar(i) === 1));
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('119. 隨特搜出勤的醫護穿救助服；重度級醫院各有一台 Doctor Car，接到出勤電話後跑去上車、開走', dc119.ok, dc119);

// 院內對話：每一類說話的人都有句子、多句的對話一定有對的人回話；床邊是醫護和病人對談；有危急個案不吵架不開玩笑
const talk120 = createAppSandbox({ seed: 36 }).run(`(() => {
  const o = { lines: true, mate: true, foot: true };
  hrEnsure().tpPipe = [{ si: 0, day: 99 }];
  const all = [HOSP_ED_LINES, HOSP_WARD_LINES, HOSP_BED_LINES, HOSP_LIGHT_LINES, HOSP_EMS_LINES].flatMap((T) => Object.values(T).flat()).concat(HOSP_TOPICS.flat(), HOSP_RAIN_LINES, HOSP_HOUR_LINES.flatMap((x) => x[2]), Object.values(HOSP_OWN_LINES).flatMap((T) => Object.values(T).flat()));
  o.many = all.length > 430 && new Set(all.map((l) => l[0])).size === all.length;
  o.shape = all.every((l) => l.length >= 1 && l.length <= 4 && l.every((s) => s.length > 0 && s.length <= 32));
  // 右欄的實際寬度，對話距離才準
  document.getElementById('hospView').clientWidth = HOSPV_PX;
  const seen = new Set(), mute = ['aide', 'scanPt', 'injPt', 'counselPt'], pairs = new Set();
  const tn = talkNow, pn = performance.now;
  const said = {};
  talkNow = (key, t, spk, lines, rate) => {
    for (const p of spk) {
      seen.add(p.tag);
      if (!mute.includes(p.tag) && p.tag !== 'ems' && p.tag !== 'ed' && !lines(p.tag).length) { o.lines = false; o.bad = p.tag; }
      if (p.to && spk.some((q) => q !== p && q.rm === p.rm && q.tag === p.to && Math.hypot(q.x - p.x, q.y - p.y) < 60)) pairs.add(p.tag);
    }
    const c = tn(key, t, spk, lines, rate); if (c) said[key] = (said[key] || 0) + 1; return c;
  };
  for (let k = 0; k < 90; k++) {
    performance.now = () => (k * 7.3 + 1) * 1000;
    selHosp = k % HOSP.length; drawHospView();
  }
  performance.now = pn; talkNow = tn;
  for (const t of ['bDoc', 'ptDoc', 'bNurse', 'ptNurse', 'teach', 'clerk', 'kin', 'kp', 'tri', 'triPt', 'pharm', 'pharmC', 'mmt', 'mmtC', 'bDocPsy', 'ptNursePsy', 'counsel', 'inj', 'emtp']) if (!pairs.has(t)) { o.mate = false; o.miss = t; }
  o.zone = ['ed', 'edb', 'edr'].every((k) => HOSP.some((_, i) => said[k + i] > 0));
  // 巡床：停在有床的位置、站在床尾走道，走路不瞬移
  const Q = hospvPlan(hospLoad(0)).Q;
  Q.rows.forEach((row, r) => { let l = null; for (let t = 0; t < 160; t += 0.1) { const v = hospRoundAt(Q, r, 0, t); if (v.b.y !== row.y || Math.abs(v.y - row.ay) > 0.7 || (l && Math.abs(v.x - l.x) > 1.6)) o.foot = false; l = v; } });
  const c = { psy: false, busy: false, crit: true };
  o.crit = ['ptNurse', 'bNurse', 'office', 'nurse'].every((k) => HOSP_LIGHT_LINES[k].every((l) => !hospEdLines(k, c).includes(l) && hospEdLines(k, { ...c, crit: false }).includes(l)));
  // 每間醫院都有自己的話題；每日話題各院不同、隔天換；玩笑話題與別院的話不會出現在不該出現的地方
  o.own = HOSP.every((H, i) => HOSP_OWN_LINES[H.n] && Object.keys(HOSP_OWN_LINES[H.n]).every((tag) => HOSP_OWN_LINES[H.n][tag].every((l) => hospEdLines(tag, { psy: HPSY.has(H.n), busy: false, crit: true, hi: i }).includes(l) && !hospEdLines(tag, { ...c, hi: (i + 1) % HOSP.length }).includes(l)))) && Object.keys(HOSP_OWN_LINES).length === HOSP.length;
  const tp = hospTopics(0); S.day++; const tq = hospTopics(0); S.day--;
  o.topic = tp.length === 8 && tq.every((l) => !tp.includes(l)) && new Set(HOSP.map((_, i) => hospTopics(i)[0][0])).size > 4 && !hospEdLines('nurse', { ...c, hi: 0 }).includes(tp[0]) && hospEdLines('nurse', { ...c, crit: false, hi: 0 }).includes(tp[0]);
  const t0 = S.t, has = (x) => hospLocalLines(0, 'nurse', true).includes(HOSP_HOUR_LINES[x][2][0]);
  o.hour = [8, 12, 18, 23, 3].every((h) => { S.t = ((h * 60 - GAME_DAY_START_MIN + 1440) % 1440) / 1440 * DAY_LEN + 0.1; return HOSP_HOUR_LINES.some((_, y) => has(y)) && HOSP_HOUR_LINES.every(([a, b], y) => has(y) === hourIn(h + 0.004, a, b)); }); S.t = t0;
  o.ok = Object.values(o).every((v) => v === true); o.n = all.length;
  return o;
})()`);
check('120. 院內對話：問診、發藥、衛教、教學、聊天各有對的人回話；危急時不吵架不開玩笑', talk120.ok, talk120);

// Doctor Car 是醫院自己的車：警燈配置、閃法與警笛各院不同；離院漸弱、接近現場漸強；待命時不亮不響
const dcs121 = createAppSandbox({ seed: 37 }).run(`(() => {
  const o = {};
  const heavy = HOSP.map((_, i) => i).filter((i) => EMOC_HOSP_META[i].tier === 'heavy');
  const L = heavy.map((i) => HOSP_DC_LIVERY[HOSP[i].n]);
  o.siren = new Set(L.map((l) => l.siren)).size === 3 && L.every((l) => SIREN_TYPE[l.siren]) && L.every((l) => l.siren !== sirenTypeOf({ code: '91' }));
  // 整段閃法（每 0.02 秒哪些燈亮、轉到哪）各不相同，而且真的有在閃
  const film = L.map((l) => { const f = []; for (let t = 0; t < 2; t += 0.02) f.push(hospDcLamps(l.lamp, t).map((q) => (q.on ? 1 : 0) + (q.ang === undefined ? '' : q.ang.toFixed(1))).join('')); return f; });
  o.flash = new Set(film.map((f) => f.join())).size === 3 && film.every((f) => new Set(f).size >= 3);
  o.place = new Set(L.map((l) => JSON.stringify(hospDcLamps(l.lamp, 0).map((q) => [q.x, q.y, q.c])))).size === 3;
  // 緊急車輛用紅色警示燈，不用警車的藍燈
  o.red = L.every((l) => hospDcLamps(l.lamp, 0).some((q) => q.c === 'r')) && Object.keys(HOSP_DC_LAMP).join('') === 'rwy';
  emsProtoEnsure().unlocked.doctor_car = 2;
  const i = heavy[1], inc = { id: 88100, k: 'ems', pm: {}, x: HOSP[i].p[0] + 40, y: HOSP[i].p[1], dc: DOC_ST.going, dcT: 0 };
  S.inc.push(inc);
  selHosp = i; zoom = 0.2;
  o.idle = hospDcSirens(null).length === 0;
  emsDcEnsure().busy[i] = inc.id;
  const v = (el, x = null) => { inc.dcT = 0; inc.dcT = emsDcElapsed(inc, i) - el; const w = hospDcSirens(x); return w.length ? w[0][2] : 0; };
  const T = 18 + 36;
  o.leave = v(3) === 0 && v(14) === 1 && v(20) > v(23) && v(23) > 0 && v(28) === 0;
  o.type = (v(14), hospDcSirens(null)[0][1] === L[1].siren);
  o.far = (selHosp = heavy[0], v(14) === 0);
  o.come = v(T - 25, inc) === 0 && v(T - 10, inc) > 0 && v(T - 2, inc) > v(T - 10, inc) && v(T - 2, { id: 1 }) === 0;
  inc.dc = DOC_ST.here; o.here = hospDcSirens(inc).length === 0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('121. 各醫院 Doctor Car 的警燈配置、閃法與警笛都不同；離院漸弱、接近現場漸強', dcs121.ok, dcs121);
