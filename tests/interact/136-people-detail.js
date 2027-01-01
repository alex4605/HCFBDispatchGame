// 互動回歸測試 470、471：人物俯視圖的身形差異、軍警背負裝備、擔架與站點人員（tac-draw-form.js、tac-pol-kit.js、tac-draw-litter.js、tac-draw-stn-man.js）
'use strict';

const { check, createAppSandbox } = require('./harness');

const app = createAppSandbox({ seed: 53 });
const who = app.run(`(() => {
  const o = {}, r0 = RNG_ST, L = Array.from({ length: 400 }, (_, i) => tacPWho(i));
  o.same = JSON.stringify(tacPWho(37)) === JSON.stringify(tacPWho(37));
  const fem = L.filter((w) => w.fem).length / L.length;
  o.mix = fem > 0.12 && fem < 0.34 && new Set(L.map((w) => w.kit)).size === 4;
  // 身形差異只有幾個百分點，點選與站位不受影響
  o.size = L.every((w) => w.ht > 0.94 && w.ht < 1.05 && w.wd > 0.9 && w.wd < 1.07);
  const std = tacPWho(undefined);
  o.std = std.ht === 1 && std.wd === 1;
  // 六人一組最多一個醫護包、一支破門槌
  const kd = [0, 1, 2, 3, 4, 5].map(tacPolKd);
  o.kd = kd.filter((k) => k === 3).length === 1 && kd.filter((k) => k === 2).length === 1;
  // 每種身分、姿勢與裝備都畫得出來
  const g = document.createElement('canvas').getContext('2d');
  for (const role of ['fire', 'rescue', 'ems'])
    for (const low of [0, 1, 2]) for (let id = 0; id < 8; id++) tacMan(g, 0, 0, 12, '#f3c43b', 0, { role, low, id, scba: id % 2, emsR: id % 3 ? '' : 'als', t: 1 });
  for (const t of ['patrol', 'swat', 'npasog', 'marine', 'infantry', 'reserve'])
    for (const gun of [null, 'rifle', 'pistol', 'shield', 'baton'])
      for (let id = 0; id < 8; id++) tacRtfOfficer(g, t, 12, { gun, id, pk: id % 4, viz: id % 2, saw: id === 1, low: id % 3 });
  tacLitterFrame(g, 12);
  tacCotFrame(g, 12, 0.5, true);
  o.pure = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('470. 人物細節：同一個編號長相固定、身形差異小、一組只有一人揹醫護包，不用模擬亂數', who.ok, who);

const stn = app.run(`(() => {
  const o = {}, r0 = RNG_ST, g = document.createElement('canvas').getContext('2d'), seen = [];
  const M = tacMan, P = tacRtfOfficer, C = tacCivFig;
  tacMan = (a, x, y, r, c, b, p) => { seen.push(p.role + (p.lead ? '1' : '')); };
  tacRtfOfficer = (a, t) => { seen.push(t); };
  tacCivFig = (a, r, p) => { seen.push(p.gear && p.gear.vest ? 'vest' : p.gear && p.gear.hat ? 'hat' : 'civ'); };
  for (const [b, h] of [['#2b2f36', '#f8fafc'], ['#2b2f36', '#f3c43b'], ['#2b2f36', '#1c1917'], ['#1e3a8a', '#f8fafc'], ['#1e3a8a', '#0f172a'], ['#475569', '#1c1917'], ['#f97316', '#3f2a1d']])
    tacStnFig(g, 10, b, h, 3, false);
  tacMan = M; tacRtfOfficer = P; tacCivFig = C;
  o.role = seen.join() === 'fire1,fire,civ,ems,patrol,civ,vest';
  // 各種站點都畫得出來
  for (const k of ['media', 'triage', 'treat', 'rehab', 'stage', 'air', 'icp']) { tacStnSimple(g, k, 1); tacStnHist(g, k, 1); }
  for (const vest of ['', '#bef264']) tacHistDrawPerson2D(g, 30, 40, '#334155', '#fde68a', 0, vest, !!vest);
  o.pure = RNG_ST === r0;
  o.seen = seen.join();
  o.ok = o.role && o.pure;
  return o;
})()`);
check('471. 站點人員：消防、救護、員警、記者各用自己的人形，休息的隊員脫下消防衣', stn.ok, stn);
