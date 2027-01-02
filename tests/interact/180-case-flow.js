// 車輛離開案件、案件移除、後送：同一件事不管從哪個入口做，結果都要一樣
'use strict';
const { check, createAppSandbox } = require('./harness.js');

/** 共用：停掉自動進線與派遣；擺一場已接好供水的火警；等到條件成立 */
const KIT = `
  globalThis.matchMedia ??= () => ({ matches: false });
  globalThis.Image ??= class {};
  const quiet = () => { S.spawn = S.dspawn = S.donT = S.crashCd = 1e9; S.cc.disp = S.cc.nurse = 0; };
  const until = (f, n = 6000) => { while (n-- > 0 && !f()) step(0.1); return n > 0; };
  const put = (inc, us) => {
    for (const u of us) { Object.assign(u, { inc: inc.id, st: 'work', x: inc.ax, y: inc.ay, path: [], parked: 1, tsec: undefined }); u.crew = 4; }
    Object.assign(inc, { rev: 1, left: 1e5, max: 1e5 }); reindex();
  };
  const cars = (f, n) => S.units.filter((u) => u.st === 'idle' && !u.vol && f(u)).slice(0, n);
  const pumps = (n) => cars((u) => CODE[u.code].cap && u.code !== '61', n);
  const wet = () => { const inc = spawnK({ k: 'hifire' }); put(inc, pumps(4)); until(() => inc.hooked); return inc; };
  const clean = (u) => u.inc == null && !(u.load > 0) && !(u.carryP && u.carryP.length) && u.hTo == null && !u.hcrit && !u.clean;
  quiet();
`;
/** @param {number} seed @param {string} code */
const run = (seed, code) => createAppSandbox({ seed }).run('(() => {' + KIT + code + '})()');

// 1. 供水車離開現場：不管從哪裡下令，供水線都要斷、只回報一次；沒在供水的車離開不影響供水
const water = run(
  3,
  `
  const WAY = {
    panel: (i, u) => INC_CLICK.rc(String(u.id), i, {}),
    fleet: (i, u) => tacFleetOff(i, u),
    borrow: (i, u) => borrowFree(u),
    spare: (i, u) => { const n = i.need; i.need = []; for (const v of onScene(i)) if (v !== u) v.load = 1; INC_CLICK.stand('', i, {}); for (const v of onScene(i)) v.load = 0; i.need = n; },
    hand: (i, u) => { const d = (k) => Math.hypot(SPOT[k].p[0] - i.x, SPOT[k].p[1] - i.y); u.si = SPOT.map((_, k) => k).sort((x, y) => d(y) - d(x))[0]; tacOpen(i); i.tac.hOK = 1; i.tac.done = 0; tacHandoff(i, i.tac); },
  };
  const o = {};
  for (const k of Object.keys(WAY)) {
    const i = wet(), sup = onScene(i).find((u) => wmpChainAt(i, u) >= 0), n0 = i.log.length, was = i.hooked;
    WAY[k](i, sup);
    reindex();
    o[k] = { was, now: i.hooked, say: i.log.slice(n0).filter((l) => /供水車離開/.test(l.s)).length, off: clean(sup), left: onScene(i).length };
    incGone(i);
  }
  const i = wet(), idle = onScene(i).find((u) => wmpChainAt(i, u) < 0);
  INC_CLICK.rc(String(idle.id), i, {});
  reindex();
  o.other = [i.hooked, clean(idle)];
  return o;
  function incGone(x) { for (const u of S.units) if (u.inc === x.id) { u.load = 0; u.inc = null; u.st = 'idle'; u.path = []; } if (TAC.open) tacClose('x'); S.inc = S.inc.filter((y) => y !== x); reindex(); }
`,
);
check('693. 供水車離開現場：派遣面板、解除多餘、戰術收隊、借調、交給分隊善後都會斷水，還在滅火時回報一次；其他車離開不影響', ['panel', 'fleet', 'borrow', 'spare', 'hand'].every((k) => water[k].was && !water[k].now && water[k].say === +(k !== 'hand') && water[k].off) && water.other[0] === 1 && water.other[1], water); // prettier-ignore

// 2. 隊員受傷或殉職：車輛在分隊門口、在遠處、找不到路，返隊後都要報停
const hurt = run(
  3,
  `
  const o = {};
  for (const kind of ['inj', 'dead'])
    for (const at of ['gate', 'far', 'noway']) {
      const i = wet(); tacOpen(i); const B = i.tac; tacSync(i);
      const q = B.sq.find((x) => x.ty === 'pump'), u = findUnit(q.u), g = stnGate(u.si), c0 = chase;
      if (at === 'gate') [u.x, u.y] = g;
      if (at === 'noway') chase = () => null;
      if (kind === 'inj') Object.assign(q, { inj: 1, down: 0, f: -1, tf: -1 });
      else Object.assign(q, { down: 1, hp: 0 });
      if (kind === 'inj') tacOutside(i, B, q);
      else tacSquad(i, B, q, 0.05, 1);
      chase = c0;
      tacClose('x');
      const st0 = u.st;
      for (let n = 0; n < 6000 && u.st === 'back'; n++) stepUnit(u, 0.1);
      o[kind + ' ' + at] = [st0, u.st, Math.round(u.oosT || 0), u.oosAfter || 0];
      S.inc = S.inc.filter((y) => y !== i);
      for (const v of S.units) if (v.inc === i.id || v === u) Object.assign(v, { inc: null, st: 'idle', path: [], oosT: 0, oosAfter: 0 });
      reindex();
    }
  return o;
`,
);
check('694. 隊員受傷或殉職的車返隊後一律報停：在分隊門口、在遠處、找不到路都一樣', Object.keys(hurt).length === 6 && Object.entries(hurt).every(([k, v]) => v[1] === 'oos' && v[2] > (/dead/.test(k) ? 800 : 100) && !v[3]), hurt); // prettier-ignore

// 3. 案件移除：九種結束方式都不留下指向舊案件的車輛、選取、戰術畫面或水源部署圖
const gone = run(
  3,
  `
  const o = {};
  const fire = () => { const i = wet(); return i; };
  const look = (name, i, act, view) => {
    const us = S.units.filter((u) => u.inc === i.id);
    sel = i.id;
    if (view === 'tac') tacOpen(i);
    if (view === 'wm') wmOpen(i);
    act(i);
    reindex();
    if (TAC.open) drawTacView();
    if (WMU.on) wmFrame();
    until(() => us.every((u) => u.gone || !S.units.includes(u) || ['idle', 'oos'].includes(u.st)), 9000);
    o[name] = { n: us.length, inc: S.inc.includes(i), sel: sel === i.id, unit: S.units.some((u) => u.inc === i.id || u.back === i.id || u.retInc === i.id), clean: us.every(clean), home: us.every((u) => u.gone || !S.units.includes(u) || ['idle', 'oos'].includes(u.st)), tac: TAC.open && TAC.id === i.id, wm: WMU.on && WMU.id === i.id, tr: TRAIN.inc === i.id };
  };
  const idx = (i) => S.inc.indexOf(i);
  look('結案', fire(), (i) => closeIncident(i, idx(i)), 'tac');
  look('結案（水源圖）', fire(), (i) => closeIncident(i, idx(i)), 'wm');
  look('逾時', fire(), (i) => { i.left = 0; i.work = 0; i.dur = 1e6; stepIncident(idx(i), 1); }, 'tac');
  const sh = spawnK({ k: 'shore' }); put(sh, pumps(2));
  look('提早結束岸際搜索', sh, (i) => INC_CLICK.shend('', i, {}));
  const an = spawnK({ k: 'snake' });
  look('轉報農業局', an, (i) => referOut(i, true));
  const dr = fire(); dr.drill = 1; dr.sd = 0;
  look('終止演習', dr, (i) => sdayAbortDrill(i), 'tac');
  trainStart(1);
  until(() => TAC.open, 3000);
  look('結束訓練', findInc(TRAIN.inc), () => trainEnd('x'));
  // 抽到別的案類時整件丟掉：場上不會多出案件，也不會還選著它
  const sp0 = spawn; let other = [];
  const fake = (fn) => { let n = 0; spawn = (a) => { const i = sp0(n++ ? a : Object.assign({}, a, { k: 'ems', where: null })); if (n === 1 && i) other.push(i); return i; }; fn(); spawn = sp0; };
  fake(() => tacHistLaunchScenario(TAC_HIST_SCENARIOS[0].k));
  o.hist = [other.length, other.some((i) => S.inc.includes(i))];
  other = [];
  fake(() => quickStart(Object.keys(QUICK)[0], 5));
  o.quick = [other.length, other.some((i) => S.inc.includes(i))];
  other = [];
  fake(() => wmgPractice());
  o.prac = [other.length, other.some((i) => S.inc.includes(i))];
  return o;
`,
);
const GONE = ['結案', '結案（水源圖）', '逾時', '提早結束岸際搜索', '轉報農業局', '終止演習', '結束訓練'];
check('695. 案件移除：結案、逾時、提早結束、轉報、終止演習、結束訓練後，車輛都歸隊，選取、戰術畫面與水源圖不留舊案件', GONE.every((k) => { const g = gone[k]; return g && !g.inc && !g.sel && !g.unit && g.clean && g.home && !g.tac && !g.wm && !g.tr; }), gone); // prettier-ignore
check('695.1. 歷史性案件、快速戰術與水源練習抽到別的案類時，整件丟掉不留在場上', ['hist', 'quick', 'prac'].every((k) => gone[k][0] === 1 && !gone[k][1]), { hist: gone.hist, quick: gone.quick, prac: gone.prac }); // prettier-ignore

// 4. 後送出發與到院：一般救護、戰術現場、歷史性案件、結案順帶後送，出發時都掛著傷患，到院只收治一次，返隊後乾淨
const trip = run(
  7,
  `
  const A = []; { const a0 = hospAdmit; hospAdmit = (u, h, t) => { A.push({ u: u.id, h, n: (u.hpt || []).length }); a0(u, h, t); }; }
  const o = {}, AMB = () => cars((u) => u.code === '91', 1)[0];
  const ride = (name, u, act) => {
    const a0 = A.length, seen = [];
    act && act();
    until(() => ['tx', 'hosp', 'give'].includes(u.st), 9000);
    const go = { st: u.st, pt: (u.hpt || []).length, park: u.parked || 0, turn: u.turn, load: u.load || 0, carry: (u.carryP || []).length };
    until(() => { if (seen.at(-1) !== u.st) seen.push(u.st); return ['idle', 'oos'].includes(u.st); }, 20000);
    o[name] = { go, seen: seen.join('>'), adm: A.slice(a0).filter((x) => x.u === u.id).map((x) => x.n), clean: clean(u) };
  };
  const ems = () => { const i = spawnK({ k: 'ems' }); i.pm = { cc: MED.findIndex((m) => m.imp === '急性肺水腫'), als: 1, ohca: 0, dead: 0 }; i.left = i.max = 1e5; return i; };
  const e1 = ems(), u1 = AMB(); send(e1, u1, 'BLS'); reindex();
  ride('一般救護', u1);
  const tac = () => { const i = wet(); tacOpen(i); tacSync(i); const u = AMB(); put(i, [...onScene(i), u]); tacSync(i); i.tac.pts.push({ sev: 'red', t: 0, nm: '傷患' }); return [i, u]; };
  const [t1, u2] = tac();
  ride('戰術現場', u2);
  tacClose('x');
  const c = spawnK({ k: 'electro' }), u3 = AMB(); put(c, [u3]); c.pm.noTx = 0; c.pm.dead = 0;
  ride('結案後送', u3, () => closeIncident(c, S.inc.indexOf(c)));
  // 路途中整整一分鐘動不了：直接算到院，一樣收治一次
  const e2 = ems(), u4 = AMB(); send(e2, u4, 'BLS'); reindex();
  until(() => u4.st === 'tx');
  const s0 = stepUnit; u4.jam = 0; u4.txL = u4.path.length; u4.txS = TX_STUCK;
  ride('途中卡住', u4);
  // 正在裝載傷患時從各入口下令離開：傷患不能不見
  o.load = {};
  for (const [k, act] of [['rc', (i, u) => INC_CLICK.rc(String(u.id), i, {})], ['stand', (i, u) => INC_CLICK.stand('', i, {})], ['fleet', (i, u) => tacFleetOff(i, u)], ['borrow', (i, u) => borrowFree(u)]]) {
    const [i, u] = tac(), B = i.tac;
    const ok = until(() => u.load > 0, 3000), mine = u.carryP[0];
    let sent = 0;
    const b0 = hospBoard; hospBoard = (v, x, f, l) => { if (l && l.includes(mine)) sent++; return b0(v, x, f, l); };
    i.need = [];
    act(i, u);
    const mid = [u.st, (u.carryP || []).length, B.pts.length];
    until(() => ['idle', 'oos'].includes(u.st), 9000);
    o.load[k] = { ok, mid, left: +B.pts.includes(mine), sent, clean: clean(u) };
    hospBoard = b0;
    tacClose('x');
    for (const v of S.units) if (v.inc === i.id) Object.assign(v, { inc: null, st: 'idle', path: [], load: 0, carryP: null });
    S.inc = S.inc.filter((x) => x !== i); reindex();
  }
  return o;
`,
);
const RIDES = ['一般救護', '戰術現場', '結案後送', '途中卡住'];
check('696. 後送：一般救護、戰術現場、結案後送、途中卡住，出發時掛著傷患，到院收治一次，返隊後不留註記', RIDES.every((k) => { const r = trip[k]; return r && r.go.pt > 0 && !r.go.park && !r.go.load && !r.go.carry && r.adm.length === 1 && r.adm[0] > 0 && r.clean; }), trip); // prettier-ignore
check('696.1. 傷患正在上車時下令離開：不管從哪個入口，傷患都不會不見，車上也不留到下一件', Object.values(trip.load).every((r) => r.ok && r.left + r.sent === 1 && r.clean), trip.load); // prettier-ignore

// 5. 固定種子連跑 30 天：每一步都檢查車輛狀態沒有自相矛盾，狀態轉換都在允許的清單內
const soak = run(
  6,
  `
  S.spawn = S.dspawn = 5; S.donT = S.crashCd = 60;
  Object.assign(S.cc, { disp: 6, dispOn: 1, nurse: 2, nurseOn: 1 });
  const T = {}, P = new Map(), bad = {}, B = (k) => (bad[k] = (bad[k] || 0) + 1);
  while (S.day <= 30) {
    step(0.25);
    if (S.rep < 30) S.rep = 50;
    const ids = new Set(S.inc.map((i) => i.id));
    for (const u of S.units) {
      const a = P.get(u.id);
      if (a && a !== u.st) T[a + '>' + u.st] = (T[a + '>' + u.st] || 0) + 1;
      P.set(u.id, u.st);
      if (['idle', 'back', 'oos'].includes(u.st) && (u.inc != null || u.load > 0 || (u.carryP && u.carryP.length))) B(u.st + ' 還掛著案件或傷患');
      if (['idle', 'oos'].includes(u.st) && (u.hTo != null || u.clean || u.oosAfter)) B(u.st + ' 還留著後送或報停註記');
      if (u.st === 'idle' && u.path.length) B('待命卻還有路線');
      if (['tx', 'hosp', 'give'].includes(u.st) && !isAmb(u)) B('不是救護車卻在後送');
      if (u.inc != null && !ids.has(u.inc)) B('案件已移除車還掛著 ' + u.st);
    }
  }
  return { T, bad, day: S.day, solved: S.solved };
`,
);
// go>oos：途中自己發生車禍；fill、filling：水箱車離場補水
const FLOW = 'go>oos work>fill fill>filling filling>go fill>back filling>back idle>dgo idle>go idle>oos dgo>duty dgo>go dgo>back duty>back duty>go duty>dgo go>work go>back go>idle work>tx work>hosp work>give work>back work>idle work>go tx>give hosp>give give>clean give>back give>go give>idle clean>back clean>go clean>idle back>idle back>oos back>go back>dgo oos>idle'.split(' '); // prettier-ignore
check('697. 固定種子連跑 30 天：車輛狀態沒有自相矛盾，狀態轉換都在允許的清單內', !Object.keys(soak.bad).length && Object.keys(soak.T).every((k) => FLOW.includes(k)) && soak.T['work>tx'] > 50 && soak.solved > 100, { ...soak, odd: Object.keys(soak.T).filter((k) => !FLOW.includes(k)) }); // prettier-ignore
