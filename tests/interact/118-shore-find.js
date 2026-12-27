// 水邊失蹤搜索（只找到機車）與水邊明顯死亡：交給海巡、河邊改巡查、尋獲結果、移上岸
'use strict';
const { check, createAppSandbox } = require('./harness');

const all = (/** @type {Record<string, any>} */ r) => Object.values(r).every((v) => v === true);
const PRE = `
  S.spawn = 9e9; S.cc.dispOn = 0; syncEnsure();
  const mk = (k, sea, v, long) => {
    S.inc = []; S.xq = []; S.sync.cga.v = v; S.sync.pol.v = v;
    for (const u of S.units) if (u.inc) { u.inc = null; home(u); }
    for (let n = 0; n < 60; n++) {
      S.inc.length = 0;
      const i = spawn({ k, where: (x, y) => zoneOf(x, y) === 'water' && !!cgaSeaAt(x, y) === sea });
      auto(i); reindex();
      if (!onScene(i).length) continue;
      const u = onScene(i)[0];
      u.x = i.ax; u.y = i.ay; u.path = []; arrive(u);
      if (long === undefined || !!(i.pm.sf && i.pm.sf.long) === long) return i;
      release(i, 0); reindex();
    }
  };
  const run = (i, sec, fn) => { for (let n = 0; n < sec * 4; n++) { if (fn && fn()) return true; if (!S.inc.includes(i)) return !fn; step(0.25); } return false; };
  const said = (i, re) => i.log.some((e) => re.test(e.s));
`;

const sea = createAppSandbox({ seed: 7 }).run(`(() => {
  ${PRE}
  const o = {};
  // 默契普通：海巡到了才能交接，由玩家決定；交出去之後人車歸隊、不逾時，照樣找完
  let i = mk('shoremoto', true, 50, true);
  o.long = said(i, /長時間搜索/) && i.dur === SF_DUR && i.cga === CGA_ST.going && i.pol >= POL_ST.going;
  o.early = !!sfHandWhy(i) && !sfHand(i) && /disabled/.test(sfHTML(i));
  o.come = run(i, 90, () => i.cga === CGA_ST.here);
  run(i, 60);
  o.noAuto = !i.handed;
  const a = cgaPos(i); run(i, 5); const b = cgaPos(i);
  o.sweep = Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.2 && seaCell(Math.round(b[0]), Math.round(b[1]));
  i.pm.sf.at = 0.9;
  o.hand = sfHand(i) && !onScene(i).length && !incNoUnit(i) && incNoAutoDisp(i);
  auto(i); reindex();
  o.free = !onScene(i).length && /海巡搜索中/.test(sfMeta(i)) && /已交接/.test(callsHTML());
  const l0 = i.left, r0 = S.rep;
  o.end = run(i, 900) && i.left === l0 && S.rep >= r0 && /body|live/.test(i.pm.sf.end);
  // 默契十足：海巡主動接手；請消防留下就不會歸隊
  i = mk('shoremoto', true, 90, true); i.pm.sf.at = 2;
  run(i, 90, () => i.cga === CGA_ST.here);
  o.lead = run(i, SF_LEAD_T + 5, () => i.handed === 1);
  o.none = run(i, 900) && i.pm.sf.end === 'none' && said(i, /長期協尋/) && !S.xq.length;
  i = mk('shoremoto', true, 90, true); i.pm.sf.at = 0.95;
  run(i, 90, () => i.cga === CGA_ST.here);
  sfStay(i); run(i, SF_LEAD_T + 5);
  o.stay = !i.handed && onScene(i).length > 0;
  // 救溺未尋獲轉來的岸際搜索：一樣可以交給海巡，一定有結果
  i = mk('shore', true, 60, true);
  run(i, 90, () => i.cga === CGA_ST.here);
  o.shore = sfHand(i) && !onScene(i).length && run(i, 900) && /body|live/.test(i.pm.sf.end);
  return o;
})()`);
check('445. 水邊只找到機車：海邊交給海巡主責，默契高會自己接手，也可以留下一起找', all(sea), sea);

const river = createAppSandbox({ seed: 7 }).run(`(() => {
  ${PRE}
  const o = {};
  let i = mk('shoremoto', false, 50, true);
  o.noCga = !cgaNeeds(i) && !i.cga;
  i.pm.sf.at = 0.9;
  run(i, 90, () => i.pol === POL_ST.here);
  o.first = /搜過一輪/.test(sfHandWhy(i));
  i.work = i.dur * 0.45;
  o.patrol = sfHand(i) && /定時巡查中/.test(sfMeta(i)) && run(i, 900);
  i = mk('shore', false, 50, true);
  o.shorePol = i.pol >= POL_ST.going && run(i, 90, () => i.pol === POL_ST.here) && !!S.inc.includes(i);
  i.work = Math.max(i.work, i.dur * 0.45);
  o.shorePatrol = sfHand(i) && run(i, 900);
  // 還有意識：另外成立救護案件
  i = mk('shoremoto', false, 50, true);
  i.pm.sf.at = 0.5; i.t0 = S.t;
  for (let n = 0; n < 200 && i.pm.sf.end !== 'live'; n++) { S.xq = []; sfFind(i); }
  S.t += 2; caseXStep();
  const c = S.inc.find((x) => x.k === 'shorecold');
  o.live = !!c && c.need.some((g) => g.k === 'ems') && c.pm.cc !== undefined && !c.pm.dead;
  // 車主平安：很快結束，不進入長時間搜索
  i = mk('shoremoto', false, 50, false);
  o.safe = !sfLong(i) && run(i, 240) && said(i, /人平安/);
  // 沒做完就逾時：議員關切
  let hit = 0; for (let n = 0; n < 12; n++) { const p = hazEnsure().rel.pol; caseXTimeout({ k: 'shoremoto', pm: { sf: { long: 1 } } }); if (hazEnsure().rel.pol < p) hit++; }
  o.quit = hit > 0 && hit < 12;
  o.save = JSON.stringify(i.pm) === JSON.stringify(JSON.parse(JSON.stringify(i.pm)));
  return o;
})()`);
check('446. 河邊搜過一輪才能改定時巡查；尋獲有意識的人會另成救護案；車主平安就結束', all(river), river);

const body = createAppSandbox({ seed: 7 }).run(`(() => {
  ${PRE}
  const o = {};
  const get = (sea, f) => { for (let n = 0; n < 40; n++) { const i = mk('shorebody', sea, 50); if (i.pm.float === f) return i; } };
  let i = get(false, 1);
  o.dead = i.pm.dead === 1 && !i.pm.ohca && !i.pm.lang && polRoleOf(i) === 'doa' && i.need.some((g) => g.k === 'marine');
  run(i, 100);
  o.wait = S.inc.includes(i) && i.ph <= 1;
  auto(i); reindex();
  const bt = onScene(i).find((u) => isBoat(u.code));
  bt.x = i.ax; bt.y = i.ay; bt.path = []; arrive(bt);
  const amb = onScene(i).find((u) => isAmb(u));
  o.done = run(i, 200) && (!amb || !/hosp|give/.test(amb.st));
  i = get(true, 1);
  run(i, 90, () => i.cga === CGA_ST.here);
  o.cga = !i.need.some((g) => g.k === 'marine') && said(i, /移上岸/) && run(i, 200);
  i = get(false, 0);
  o.land = !i.need.some((g) => g.k === 'marine') && run(i, 200);
  return o;
})()`);
check('447. 水邊明顯死亡：在水面時要有船移上岸，不急救不後送，交警方相驗', all(body), body);
