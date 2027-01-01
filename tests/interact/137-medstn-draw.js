// 互動回歸測試 438：歷史案件醫療站俯視圖（tac-hist-medstn-draw.js）——傷患都在自己的區裡、不重疊、點得到
'use strict';

const { check, createAppSandbox } = require('./harness');

const med = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 9e9;
  tacHistLaunchScenario('gasblast');
  const inc = S.inc.find((i) => i.id === sel), o = {};
  sendLv(inc, 3); auto(inc); reindex();
  for (let t = 0; t < 6000 && !(inc.tac && tacHistReady(inc)); t++) {
    step(0.05); S.spawn = 9e9;
    if (!inc.tac && S.units.some((u) => u.inc === inc.id && u.st === 'work')) tacOpen(inc);
  }
  if (!TAC.open) tacOpen(inc);
  tacHistDeclare(inc, true); tacHistOpenOverview(inc); paused = true;
  const H = inc.hist, M = tacHistMapEnsure(inc), g = tcv.getContext('2d'), rows = [];
  const mk = (id, sev, hp, x) => ({ id, sev, hp, fromNm: 'A', reg: false, pri: 0, hospIdx: 0, treatProg: 0.8, ...x });
  H.med.queue = Array.from({ length: 33 }, (_, i) => mk(900 + i, ['red', 'yellow', 'green'][i % 3], 0.2 + (i % 8) * 0.1, i === 1 ? { pairId: 2 } : {}));
  H.med.intake = [mk(980, 'red', 0.3, { triProg: 0.4 }), mk(981, 'yellow', 0.7, {})];
  H.med.selPid = 900;
  const r0 = RNG_ST, keep = M.spaces.map((s) => s.stations);
  for (const s of M.spaces.filter((s) => s.accepts.includes('treat'))) for (const co of s.size > 1 ? [0, 1] : [0]) {
    M.spaces.forEach((x) => { x.stations = []; });
    s.stations = co ? ['treat', 'rehab'] : ['treat'];
    tacHistOpenStation(inc, 'treat');
    for (const [W, Hh] of [[1200, 750], [900, 620]]) {
      tacHistDrawStationView(g, W, Hh, inc, 3);
      const P = TAC.hits.filter((h) => h.t === 'hstn_pat');
      const hit = (a, b) => a !== b && a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
      rows.push({
        ty: s.ty + co, W, n: P.length, ppm: +TAC_HIST_PPM.toFixed(1),
        all: ['red', 'yellow', 'green'].every((v) => P.some((h) => h.sev === v)),
        over: P.some((a) => P.some((b) => hit(a, b))),
        out: P.some((h) => h.x < 0 || h.x + h.w > W || h.y < 44 || h.y + h.h > Hh - 30),
      });
    }
  }
  M.spaces.forEach((s, i) => { s.stations = keep[i]; });
  o.n = rows.length > 3;
  o.fit = rows.every((r) => r.all && !r.over && !r.out);
  o.near = rows.every((r) => r.ppm > 10);
  o.rng = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  o.rows = rows.filter((r) => !r.all || r.over || r.out || r.ppm <= 10);
  return o;
})()`);
check('438. 醫療站俯視圖：各種場地都拉近，三區傷患不重疊、不超出畫面', med.ok, med);
