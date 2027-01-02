// 救護、醫院、車輛與案件的狀態一致性：OHCA 何時發生、同一位病人只送一家、送完或中斷後不留註記、讀檔後急診不留未來的病人
'use strict';
const { check, createAppSandbox } = require('./harness.js');

/** 共用：停掉自動進線與派遣，成立指定病況的救護案件，跑到條件成立 */
const KIT = `
  const quiet = () => { S.spawn = S.dspawn = S.donT = S.crashCd = 1e9; S.cc.disp = S.cc.nurse = 0; };
  const mk = (imp) => { const i = spawnK({ k: 'ems' }); i.pm = { cc: MED.findIndex((m) => m.imp === imp), als: 1, ohca: 0, dead: 0 }; i.left = i.max = 1e5; return i; };
  const go = (i, mode = 'BLS') => { const u = nearest(i, ['91'], 0); send(i, u, mode); reindex(); return u; };
  const until = (f, n = 9000) => { while (n-- > 0 && !f()) step(0.1); return n > 0; };
  const A = []; { const a0 = hospAdmit; hospAdmit = (u, h, t) => { for (const p of u.hpt || []) A.push({ u: u.id, h, p }); a0(u, h, t); }; }
  quiet();
`;
/** @param {number} seed @param {string} code */
const run = (seed, code) => createAppSandbox({ seed }).run('(() => {' + KIT + code + '})()');

// 1. OHCA：到場前就倒下的不算救護人員目擊，發生時刻照實記；在救護人員面前倒下的才算
const arrest = run(
  7,
  `
  const early = mk('急性肺水腫');
  until(() => early.pm.pt && early.pm.pt.zT !== undefined, 20000);
  for (let n = 0; n < 600; n++) step(0.1);
  // 旁人也沒看到：固定抽到「沒有目擊」
  const i0 = emsOhcaInit; emsOhcaInit = (x) => { i0(x); x.pm.ohcaWit = 0; };
  const before = !!early.pm.ohca, u = go(early);
  until(() => early.pm.ohca);
  const p = early.pm.pt, o = { before, ems: p.zEms, lag: Math.round(S.t - p.zT), wit: early.pm.ohcaWit, ecpr: emsOhcaEcprCand(early), arrAfter: early.tArr > p.zT, log: early.log.some((l) => /到場前就倒下/.test(l.s)) };
  const seen = mk('急性肺水腫'), v = go(seen);
  until(() => v.st === 'work' && seen.ph >= 1);
  ptmOf(seen).s.circ = 0;
  until(() => seen.pm.ohca, 50);
  o.seen = [seen.pm.pt.zEms, seen.pm.ohcaWit];
  // 現場才倒下：分流護理師不再回頭教報案人壓胸，結案也不扣「未實施 DA-CPR」
  S.cc.nurse = 2; S.cc.nurseOn = 1; S.cc.t = 0;
  let pen = 0; const r0 = repLose; repLose = (n, w, x) => { if (/DA-CPR/.test(w)) pen++; return r0(n, w, x); };
  for (let n = 0; n < 200 && S.inc.includes(seen); n++) step(0.1);
  o.dai = seen.dai || 0;
  until(() => !S.inc.includes(seen));
  o.pen = pen;
  return o;
`,
);
check('176. OHCA 分得出發生時間與接觸時間：到場前倒下的不記成救護人員目擊，現場倒下的才算', !arrest.before && arrest.ems === 0 && arrest.lag > 60 && arrest.wit === 0 && !arrest.ecpr && arrest.arrAfter && arrest.log && arrest.seen.join() === '1,1', arrest); // prettier-ignore
check('176.1. 現場才惡化成 OHCA：不再指導報案人壓胸，結案不扣未實施 DA-CPR', !arrest.dai && arrest.pen === 0, arrest); // prettier-ignore

// 2. 一位病人只送一次、只在一家醫院；急救室不重複算，離院後釋放，清消完與案件脫鉤
const trip = run(
  7,
  `
  const i = mk('急性肺水腫'), u = go(i), u2 = go(i), o = { dup: 0 };
  until(() => {
    const on = [u, u2].filter((x) => ['tx', 'hosp', 'give'].includes(x.st) && x.hpt && x.hpt.length);
    if (on.length > 1) o.dup++;
    return A.length;
  });
  const hi = A[0].h, own = () => S.hospPt.filter((p) => p.u === A[0].u || p.cs === u.cs || p.cs === u2.cs);
  o.hosps = new Set(own().map((p) => p.h)).size;
  const pt = S.hospPt[S.hospPt.length - 1];
  o.in = emocSnapshot().hospitals[hi].pts.filter((x) => x.p.n === pt.n).length;
  until(() => u.st === 'idle' && u2.st === 'idle');
  o.n = A.length; o.closed = !S.inc.includes(i);
  o.free = [u, u2].every((x) => x.inc == null && x.hTo === undefined && !(x.wait > 0) && !x.clean);
  S.t = pt.pl[pt.pl.length - 1][1] + 1;
  const E = emocSnapshot().hospitals;
  o.out = E.every((h) => h.pts.every((x) => x.p.n !== pt.n));
  o.range = E.every((h) => h.resusUsed >= 0 && h.resusUsed <= h.resusCap && h.edUsed >= 0 && h.edUsed <= h.edBeds);
  const j = mk('急性肺水腫');
  o.again = !!send(j, u, 'BLS') && u.inc === j.id;
  return o;
`,
);
check('176.2. 兩輛救護車到同一位病人：只有一輛送醫、只在一家醫院、離院釋放床位、清消後與舊案脫鉤並能再派', !trip.dup && trip.hosps === 1 && trip.in === 1 && trip.n === 1 && trip.closed && trip.free && trip.out && trip.range && trip.again, trip); // prettier-ignore

// 3. 醫院拒收改送：原醫院沒有病人紀錄，改送的那家才有，註記在返隊時清掉
const refuse = run(
  11,
  `
  const u = S.units.find((x) => x.code === '91'), b = HOSP.findIndex((h, k) => emocHospMeta(k, h.n).tier === 'basic');
  const snap = emocSnapshot(); snap.hospitals[b].edPct = 100; snap.hospitals[b].resusAvail = 0;
  const s0 = emsXSnap; emsXSnap = () => snap;
  Object.assign(u, { x: HOSP[b].x[0], y: HOSP[b].x[1], st: 'hosp', path: [], hpt: [{ d: 'trauma', c: 1, z: 1 }], hcrit: 1 });
  for (let n = 0; n < 400 && u.hTo === undefined; n++) emsHospRefuse(u);
  emsXSnap = s0;
  const to = u.hTo, at0 = S.hospPt ? S.hospPt.length : 0;
  until(() => u.st === 'idle');
  return { to, from: b, at0, hosps: A.map((a) => a.h), left: u.hTo };
`,
);
check('176.3. 拒收改送：只有改送的醫院建立病人紀錄，原醫院沒有', refuse.to !== undefined && refuse.to !== refuse.from && refuse.at0 === 0 && refuse.hosps.join() === String(refuse.to) && refuse.left === undefined, refuse); // prettier-ignore

// 3.1 一般救護後送到院也會被拒收：改送後只有新醫院收治、只拒一次、案件照常結案；演訓不適用
const txRef = run(
  7,
  `
  const o = {};
  for (const train of [0, 1]) {
    const i = mk('急性肺水腫'), u = go(i), n0 = A.length;
    until(() => u.st === 'tx');
    const from = HOSP.indexOf(toHosp(u).h), s0 = emsXSnap, r0 = rng, e0 = emsHospRefuse, ref0 = emsXEnsure().ref;
    // 這家醫院滿床、機率抽中；只在判斷當下替換
    emsHospRefuse = (x) => {
      const s = emocSnapshot(); Object.assign(s.hospitals[from], { tier: 'basic', edPct: 100, resusAvail: 0 });
      emsXSnap = () => s; rng = () => 0;
      try { return e0(x); } finally { emsXSnap = s0; rng = r0; }
    };
    i.train = train;
    until(() => A.length > n0);
    emsHospRefuse = e0; i.train = 0;
    const g = { from, hs: A.slice(n0).map((a) => a.h), to: u.hTo, ref: emsXEnsure().ref - ref0, say: i.log.some((l) => /無法收治/.test(l.s)) };
    until(() => u.st === 'idle');
    Object.assign(g, { closed: !S.inc.includes(i), free: u.hTo === undefined && !u.hcrit && u.inc == null });
    o['t' + train] = g;
  }
  return o;
`,
);
check('176.10. 一般救護送醫也會被拒收改送：只有新醫院收治、只拒一次、照常結案；演訓不適用', txRef.t0.ref === 1 && txRef.t0.say && txRef.t0.hs.length === 1 && txRef.t0.hs[0] === txRef.t0.to && txRef.t0.to !== txRef.t0.from && txRef.t0.closed && txRef.t0.free && txRef.t1.ref === 0, txRef); // prettier-ignore

// 4. 後送中或交接中不能撤回，病人不會憑空消失
const recall = run(
  7,
  `
  const i = mk('急性肺水腫'), u = go(i), o = {};
  for (const st of ['tx', 'give']) {
    until(() => u.st === st);
    INC_CLICK.rc(String(u.id), i, {});
    INC_CLICK.stand('', i, {});
    o[st] = u.st === st && u.inc === i.id;
  }
  until(() => u.st === 'idle');
  o.n = A.length;
  return o;
`,
);
check('176.4. 載著傷患或交接中的救護車不能撤回', recall.tx && recall.give && recall.n === 1, recall);

// 5. 後送途中出車禍：改送目的地不留到下一件
const crash = run(
  7,
  `
  const i = mk('急性肺水腫'), u = go(i);
  until(() => u.st === 'tx');
  u.hTo = farHospRank(Math.round(u.x), Math.round(u.y)).slice(-1)[0].i;
  const r0 = scrapLotAdd; scrapLotAdd = () => {};
  econTriggerCrash(u);
  return { st: u.st, hTo: u.hTo, hcrit: u.hcrit, inc: u.inc };
`,
);
check('176.5. 後送途中車禍：車輛不留舊的目的地與案件', crash.st === 'oos' && crash.hTo === undefined && !crash.hcrit && crash.inc == null, crash); // prettier-ignore

// 6. TOR 現場終止急救：不送醫
const tor = run(
  7,
  `
  emsProtoEnsure().unlocked.tor = 1;
  emsOhcaRoscP = () => 0; certCaseF = () => 1; emsOhcaTorOk = () => true;
  const i = mk('急性肺水腫');
  Object.assign(i.pm, { ohca: 1 });
  initOhcaState(i);
  const u = go(i); u.tp = true;
  until(() => { i.pm.ohcaShockable = i.pm.ohcaShocks = 0; return !S.inc.includes(i); });
  until(() => u.st === 'idle');
  return { tor: i.pm.tor, n: A.length };
`,
);
check('176.6. TOR 現場終止急救後救護車直接返隊，不在醫院建立病人', tor.tor === 1 && tor.n === 0, tor);

// 7. 後送路途超過 150 秒：照樣開到目的地；真的卡死才直接算到院，而且是原定的那一家
const long = run(
  6,
  `
  const o = {};
  for (const stuck of [0, 1]) {
    const i = mk('急性肺水腫'), u = go(i);
    until(() => u.st === 'tx');
    u.hTo = farHospRank(Math.round(u.x), Math.round(u.y)).slice(-1)[0].i;
    const to = u.hTo;
    u.path = toHosp(u).p;
    u.txT = 149.9;
    const t0 = S.t, n0 = A.length, L = u.path.length;
    if (stuck) { const x = CODE['91'].s; CODE['91'].s = 0; until(() => A.length > n0); CODE['91'].s = x; }
    else until(() => A.length > n0);
    o['r' + stuck] = { to: A[A.length - 1].h === to, sec: Math.round(S.t - t0), L };
    until(() => u.st === 'idle');
  }
  return o;
`,
);
check('176.7. 後送很遠時不會半路就算到院；卡死時算到原定醫院', long.r0.to && long.r0.sec > 2 && long.r0.L > 10 && long.r1.to && long.r1.sec >= 59 && long.r1.sec <= 90, long); // prettier-ignore

// 8. 存檔在當天後段、車還在後送：讀檔（含帶著舊註記的存檔）後急診沒有還沒發生的病人，車輛沒有途中註記
const save = run(
  7,
  `
  S.t = DAY_LEN * (S.day - 1) + 20;
  const a = S.units.filter((x) => x.code === '91'), o = {};
  for (let k = 0; k < 24; k++) { S.t += 13; a[0].hpt = [{ d: '', c: 1, z: 0 }]; hospAdmit(a[0], k % 4, 14); }
  const old = { hTo: 9, hpt: [{ d: 'trauma', c: 1, z: 1 }], retInc: 77, hcrit: 1, load: 5, carryP: [{ sev: 'red' }], docH: 1, docOn: 2 };
  Object.assign(a[1], old, { st: 'hosp' });
  const sn = saveSnapshot();
  const clean = (u) => Object.keys(old).every((k) => !u[k]);
  o.out = clean(sn.units.find((x) => x.id === a[1].id));
  Object.assign(sn.units.find((x) => x.id === a[1].id), old);
  o.had = sn.s.hospPt.length;
  o.err = saveApply(JSON.parse(JSON.stringify(sn)));
  const u = S.units.find((x) => x.id === a[1].id);
  o.unit = clean(u) && !borrowHeld(u);
  o.future = S.hospPt.filter((p) => p.t > S.t).length;
  o.pts = emocSnapshot().hospitals.reduce((n, h) => n + h.pts.length, 0);
  return o;
`,
);
check('176.8. 讀檔後急診沒有還沒發生的病人、車輛沒有途中註記，舊存檔也會清掉', save.out && save.had > 5 && save.err === '' && save.unit && save.future === 0 && save.pts === 0, save); // prettier-ignore

// 9. 固定種子連續跑：每一步檢查車輛、案件與病人的關聯
const soak = createAppSandbox({ seed: 6 }).run(`(() => {
  const o = { bad: {}, ems: 0 }, B = (k) => { o.bad[k] = (o.bad[k] || 0) + 1; }, act = new Set(['tx', 'hosp', 'give', 'clean']);
  Object.assign(S.cc, { disp: 6, dispOn: 1, nurse: 2, nurseOn: 1 });
  const c0 = closeIncident, done = new Set();
  closeIncident = (i, n) => { if (done.has(i.id)) B('重複結案'); done.add(i.id); if (isEmsCase(i)) o.ems++; c0(i, n); };
  while (S.day <= 6) {
    step(0.2);
    if (S.rep < 30) S.rep = 50;
    const ids = new Set(S.inc.map((i) => i.id)), by = new Set();
    for (const u of S.units) {
      if (u.inc != null && (!ids.has(u.inc) || ['idle', 'back', 'oos'].includes(u.st))) B('舊案件 ' + u.st);
      if (!act.has(u.st) && (u.hTo != null || u.hcrit || u.clean || u.retInc || u.wait > 0)) B('途中註記 ' + u.st);
      const i = act.has(u.st) && u.hpt && u.hpt.length && HOSP_BRIEF.get(u.hpt);
      if (i && isEmsCase(i)) { if (by.has(i.id)) B('同一病人兩輛車'); by.add(i.id); }
    }
  }
  return o;
})()`);
check('176.9. 固定種子連續 6 天：沒有重複結案、舊案件連結、殘留註記或同一病人兩輛車', soak.ems > 25 && !Object.keys(soak.bad).length, soak); // prettier-ignore
