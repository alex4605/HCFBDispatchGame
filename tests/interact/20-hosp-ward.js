// 互動回歸測試 115～118：急診分區與看板一致、檢傷心電圖與心導管室、特搜醫療組接醫師、學員與院內人員
'use strict';

const { check, createAppSandbox } = require('./harness');

// 分區床數：合計等於看板的急診床數；畫面上每一區躺的人數等於看板；加護病房床數與占用相同
const zone115 = createAppSandbox({ seed: 31 }).run(`(() => {
  const o = { sum: true, bed: true, used: true, icu: true, obs: true };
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
      if (!!r !== E.icuCap > 0) o.icu = false;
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
  const go = (hi, d, c, ecg) => {
    S.hospPt = []; HOSP_AT.clear();
    const H = HOSP[hi]; u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = [];
    u.hpt = [{ d, c, z: 0, ecg }]; hospAdmit(u, hi, 10); HOSP_HAND.set(u, { T: 10, ex: 0, down: 0 }); u.wait = 10; hospTick();
    const E = hospLoad(hi), P = hospvPlan(E), a = HOSP_AT.get(u.id), f = [];
    for (let x = 1.45; x < 8.7; x += 0.05) {
      u.wait = 10 - x;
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
  S.t = t0 + 5;
  const say = []; for (let t = 100; t < 120; t += 0.5) { const c = hospCathCall(0, t, m2.E); if (c && say[say.length - 1] !== c.s) say.push(c.s); }
  o.call = !early && say.length === 3 && say[0].includes('心導管室') && !hospCathCall(0, 130, m2.E);
  // 兩位醫師：一位到心導管室換手術衣，一位先到病床旁
  const G = { staff: (x, y, a, role, id) => G.at.push([x, y, role, id]), at: [] };
  const see = (dt) => { S.t = m2.p.pl[0][1] + dt; G.at = []; hospCathTeam(G, m2.P, 0, 1, () => {}); return G.at; };
  const bed = hospBedAt(m2.p, 'resus', m2.P.Q), mid = see(-1);
  o.team = see(-20).length === 0 && mid.length === 2 && mid.some((q) => q[2] === 'or') && mid.some((q) => Math.hypot(q[0] - bed.x - 1, q[1] - bed.y - 1) < 2.5) && see(30).length === 0;
  S.t = t0;
  const b = go(1, 'cath', 1, 1); S.t = t0 + 5;
  o.refer = hospCathCall(1, 200, b.E).s.includes('大仁醫院') && hospCathCall(1, 203, b.E).s.includes('沒有心導管室');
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
  const mk = () => { const inc = spawn({ k: 'mci' }); inc.dl = inc.left = 1e6; return inc; };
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
