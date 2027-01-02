// 機場案件的俯視圖：飛機和消防車同一個比例、旅客是小人、畫面不動模擬亂數
'use strict';
const { check, createAppSandbox } = require('./harness');

for (const [k, lo, hi, way] of [
  ['hotbrake', 4, 5.6, 'stairs'],
  ['fuelspill', 4, 5.6, 'gate'],
  ['cabinsmoke', 4, 5.6, 'slide'],
  ['airlanding', 4, 5.6, ''],
  ['hijack', 4, 5.6, ''],
  ['aircraft', 1.8, 3.2, ''],
  ['termfire', 0, 0, 'apron'],
]) {
  const r = createAppSandbox({ seed: 7 }).run(`(() => {
    S.spawn = S.dspawn = 9e9;
    const o = {}, see = { geo: null, man: 0 }, geo0 = airGeo, man0 = airMan;
    airGeo = (G, B) => { const a = geo0(G, B); if (a) see.geo = { L: a.L, vs: G.vs }; return a; };
    airMan = (...a) => { see.man++; return man0(...a); };
    let inc = null;
    for (let i = 0; i < 80 && !(inc && inc.k === '${k}'); i++) { S.inc.length = 0; inc = spawn({ k: '${k}' }); }
    if (inc.ldg) Object.assign(inc.ldg, { at: S.t - 60, st: LDG_ST.stop });
    document.getElementById('tacSide').offsetWidth = 300; // 測試環境沒有排版，給側欄寬度才算得出畫布大小
    inc.rev = 1; sendLv(inc, 2); reindex(); tacOpen(inc);
    const B = inc.tac;
    if ('${way}') tacAirDo(inc, B, '${way}');
    for (let i = 0; i < 400 && S.inc.includes(inc); i++) {
      step(0.05);
      if (i % 20) continue;
      const r0 = RNG_ST;
      for (let f = 0; f < B.F; f++) { TAC.vf = f; drawTac(); }
      if (RNG_ST !== r0) o.rng = '畫面用掉了模擬亂數';
    }
    if (${hi}) {
      const q = see.geo.L / tacVehDim('11', see.geo.vs, 0)[0];
      if (!(q >= ${lo} && q <= ${hi})) o.ratio = q;
      if (B.fenced) o.fence = '機坪、跑道不該有圍籬';
      const c = 40, panel = (ldgLen(inc) * scPpm(c, false) * MAP_SIG_CELL_M) / tacVehDim('11', c * 0.09, 0)[0];
      if (!(panel >= ${lo} * 0.9)) o.panel = panel;
    }
    if ('${way}' && !see.man) o.man = '沒有畫出旅客';
    o.seen = see;
    return o;
  })()`);
  check(`451. 機場俯視圖（${k}）：飛機與消防車同比例、旅客畫成小人、不動模擬亂數`, Object.keys(r).length === 1, r);
}

// 快速戰術「機場事故」：八種都抽得到，飛機已經停妥、可以馬上指揮，交給 SOP 打得完
const q = createAppSandbox({ seed: 3 }).run(`(() => {
  const Q = QUICK.airport, o = { bad: [], seen: [] }, by = {};
  for (let i = 1; i <= 400; i++) by[Q.ks[Math.floor(hsh(i % 99991, 709) * Q.ks.length)]] ||= i;
  for (const k of Q.ks) {
    quickStart('airport', by[k]);
    const inc = S.inc.find((i) => i.id === QT.inc), sc = inc && ((inc.pm && inc.pm.sc) || []).join();
    if (!inc || inc.k !== k || !inc.tac || !TAC.open || ldgWait(inc) || zoneOf(inc.x, inc.y) !== 'airport') { o.bad.push(k); continue; }
    if (/^air/.test(k) && (!inc.ldg || /迫降/.test(sc))) o.bad.push(k + ' ' + sc);
    inc.tac.sop = 1;
    let n = 0;
    for (; n < 9000 && S.inc.includes(inc); n++) { step(0.1); if (inc.req) answer(inc, true, false); }
    o.seen.push(k + ' ' + Math.round(n / 10));
    if (S.inc.includes(inc)) o.bad.push(k + ' 沒有結案');
  }
  return o;
})()`);
check('452. 快速戰術機場事故：八種都抽得到、飛機已停妥、打得完', !q.bad.length && q.seen.length === 8, q);
