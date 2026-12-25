// 歷史性案件的重量：評等看罹難比例、總指揮不送底分、智慧配置只是穩妥解、突發事件變少且選項不寫效果數字、宣告門檻拉高
const { check, createAppSandbox } = require('./harness.js');

// 1. 評等：罹難比例會壓等級；分數一樣但比例不同，等級就不同
const gr = createAppSandbox({ seed: 4 }).run(`(() => {
  const sc = { time: 96, resc: 95, safe: 94, loss: 95, hist: 93 };
  const o = {};
  o.perfect = tacGrade(sc, [], 0, 0, 40).grade;
  o.few = tacGrade(sc, [], 1, 0, 60).grade;       // 1/60：只有「有人罹難」那條壓到 A
  o.quarter = tacGrade(sc, [], 15, 0, 60).grade;  // 25%
  o.third = tacGrade(sc, [], 24, 0, 60).grade;    // 40%
  o.half = tacGrade(sc, [], 32, 0, 60).grade;     // 53%
  o.caps = [tacGrade(sc, [], 15, 0, 60).cap, tacGrade(sc, [], 32, 0, 60).cap];
  o.noTot = tacGrade(sc, [], 24, 0, 0).grade;     // 不知道總人數時維持原本行為
  return o;
})()`);
check(
  '181. 結案評等納入罹難比例：比例越高等級越低，不知道總人數時維持原樣',
  gr.perfect === 'S' &&
    gr.few === 'A' &&
    gr.quarter === 'B' &&
    gr.third === 'C' &&
    gr.half === 'D' &&
    gr.caps.every((c) => c.includes('罹難比例')) &&
    gr.noTot === 'A',
  gr,
);

// 2. 總指揮調度：什麼都不做不會有高分；自己畫的單向動線比智慧配置代勞高分
const hist = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 9e9;
  tacHistLaunchScenario('gasblast');
  const inc = S.inc.find((i) => i.id === sel);
  sendLv(inc, 3); auto(inc); reindex();
  for (let t = 0; t < 8000 && !(inc.tac && tacHistCan(inc)); t++) {
    step(0.05); S.spawn = 9e9;
    if (!inc.tac && S.units.some((u) => u.inc === inc.id && u.st === 'work')) tacOpen(inc);
  }
  inc.lookT = 9e9;
  const ready = tacHistReady(inc), scale = tacHistScale(inc);
  tacHistDeclare(inc, true);
  tacHistOpenOverview(inc);
  const Bs = tacHistBoards(inc);
  const sc0 = {}, n0 = [];
  tacHistReport(inc, Bs[0], sc0, n0);
  const idle = sc0.hist;
  // 智慧配置：站點與動線都交給它，等搭設完成再補齊動線
  tacHistAutoPlanMap(inc, true);
  const H = inc.hist;
  for (let t = 0; t < 8000; t++) { step(0.05); S.spawn = 9e9; }
  tacHistRouteAutoOne(inc, 'out', true);
  tacHistRouteAutoOne(inc, 'in', true);
  tacHistRouteAutoOne(inc, 'fireIn', true);
  // 交錯處派交管，讓動線成為單向分離
  for (const ov of H.routes.metrics.overlaps || []) H.routes.posts[ov[0] + ',' + ov[1]] = 'traffic';
  tacHistRouteEval(inc);
  H.routes.auto = 1;
  const sc1 = {}, n1 = [];
  tacHistReport(inc, Bs[0], sc1, n1);
  const autoSc = sc1.hist, autoNote = n1.join('｜');
  // 同一份動線，但是總指揮自己拉的
  H.routes.auto = 0;
  const sc2 = {}, n2 = [];
  tacHistReport(inc, Bs[0], sc2, n2);
  return { ready, scale, idle, autoSc, own: sc2.hist, autoNote, live: ['icp', 'treat', 'rehab'].map((k) => !!tacHistLiveOf(inc, k)) };
})()`);
check(
  '182. 總指揮調度分不送底分：什麼都不做不到 60 分，同一份動線由智慧配置代勞只是穩妥解，自己拉才拿得到滿分',
  hist.idle < 60 && hist.own > hist.autoSc && hist.autoNote.includes('穩妥解') && hist.live.every(Boolean),
  hist,
);

// 3. 宣告門檻：規模不夠（只有兩名傷患）不能宣告
const gate = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = 9e9;
  tacHistLaunchScenario('gasblast');
  const inc = S.inc.find((i) => i.id === sel);
  sendLv(inc, 3); auto(inc); reindex();
  for (let t = 0; t < 20000; t++) {
    step(0.05); S.spawn = 9e9;
    if (!inc.tac && S.units.some((u) => u.inc === inc.id && u.st === 'work')) tacOpen(inc);
    if (inc.tac) { inc.lookT = 9e9; if (tacHistReady(inc)) break; }
  }
  const B = inc.tac;
  const big = tacHistReady(inc), bigN = tacHistScale(inc);
  // 把現場縮成只有兩名傷患的小氣爆
  const keep = [];
  for (const x of B.cells) if (x.vic > 0) { if (keep.length < 2) keep.push(x); else x.vic = 0; }
  B.vtot = 2; B.lost = 0; B.resc = 0;
  const small = tacHistReady(inc), smallN = tacHistScale(inc);
  const can = tacHistCan(inc);
  return { big, bigN, small, smallN, can, min: HIST_MIN_VIC };
})()`);
check(
  '183. 宣告門檻：只有兩名傷患的氣爆不能宣告歷史性案件，規模夠大才可以',
  gate.can && gate.big && gate.bigN >= gate.min && !gate.small && gate.smallN === 2,
  gate,
);

// 4. 突發事件：間隔拉長、選項說明不再寫效果數字
const ev = createAppSandbox({ seed: 9 }).run(`(() => {
  S.spawn = 9e9;
  tacHistLaunchScenario('gasblast');
  const inc = S.inc.find((i) => i.id === sel);
  sendLv(inc, 3); auto(inc); reindex();
  for (let t = 0; t < 8000 && !(inc.tac && tacHistCan(inc)); t++) {
    step(0.05); S.spawn = 9e9;
    if (!inc.tac && S.units.some((u) => u.inc === inc.id && u.st === 'work')) tacOpen(inc);
  }
  inc.lookT = 9e9;
  tacHistDeclare(inc, true);
  const E = tacHistEvEnsure(inc);
  const pools = [].concat(TAC_HIST_MEDIA_INC, ...Object.keys(TAC_HIST_SCEN_INC).map((k) => TAC_HIST_SCEN_INC[k]));
  const texts = [];
  for (const x of pools) for (const op of x.opts) texts.push(op[1] || '');
  const num = texts.filter((t) => /評鑑|媒體信任|後送再加速/.test(t));
  const empty = texts.filter((t) => !t.trim());
  return { windT: E.windT, pressT: E.pressT, mediaIncT: E.mediaIncT, n: texts.length, num, empty };
})()`);
check(
  '184. 突發事件變少、選項說明不再寫效果數字',
  ev.windT >= 120 && ev.pressT >= 90 && ev.mediaIncT >= 90 && ev.n > 40 && !ev.num.length && !ev.empty.length,
  { windT: ev.windT, pressT: ev.pressT, mediaIncT: ev.mediaIncT, n: ev.n, num: ev.num.slice(0, 3) },
);
