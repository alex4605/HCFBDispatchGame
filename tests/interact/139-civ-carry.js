// 互動回歸測試 550～553：民眾帶的東西與姿勢（tac-draw-civ-carry.js）、樓下民眾避開擔架與警車（tac-draw-bystander.js）
'use strict';

const { check, createAppSandbox } = require('./harness');

const app = createAppSandbox({ seed: 53 });
const hold = app.run(`(() => {
  const o = {}, r0 = RNG_ST, g = document.createElement('canvas').getContext('2d');
  const P = Array.from({ length: 300 }, (_, i) => ({ seed: i * 37 + 5, hh: i % 2 ? 1 : -1, kid: i % 9 === 0 ? 1 : 0, old: i % 7 === 0 ? 1 : 0 }));
  const look = (w) => P.map((p) => tacByHold(0, p, { wear: w }, false));
  S.sday = null;
  const dry = look('');
  o.same = JSON.stringify(dry) === JSON.stringify(look(''));
  o.mix = new Set(dry.map((x) => x.carry)).size >= 7 && new Set(dry.map((x) => x.arms)).size >= 6;
  // 雨傘、雨衣只在下雨時出現；毛毯只給穿睡衣出來的人
  const umb = (L) => L.filter((x) => x.carry === 'umb' || x.carry === 'poncho').length;
  o.dry = umb(dry) === 0 && !dry.some((x) => x.carry === 'blanket') && look('pj').some((x) => x.carry === 'blanket');
  S.sday = { cur: { k: 'rain', t0: S.t - 100, t1: S.t + 100, lv: 1 } };
  o.rain = umb(look('')) > 150;
  S.sday = null;
  // 抱著嬰兒的人兩手都沒空
  const b = tacByHold(0, P[1], { baby: 1, wear: 'pj' }, false);
  o.baby = b.carry === '' && b.arms === '';
  // 每一種東西、姿勢與服裝都畫得出來
  for (const carry of ['pack', 'cross', 'cube', 'tote', 'valu', 'shop', 'helm', 'drink', 'cat', 'pup', 'blanket', 'poncho', 'umb'])
    for (let seed = 1; seed < 9; seed++) tacCivFig(g, 12, { seed, carry, arms: ['', 'sip', 'cradle'][seed % 3], walk: seed % 2 });
  for (const arms of ['film', 'cross', 'hip', 'sip', 'worry', 'headhold']) for (let seed = 1; seed < 9; seed++) tacCivFig(g, 12, { seed, arms, crouch: seed % 2 });
  for (const wear in CIV_WEAR) { tacCivFig(g, 12, { seed: 4, wear }); civLie(g, 20, civLook(4, { wear }), {}); }
  for (const haz of ['A', 'B', 'C']) for (let id = 0; id < 4; id++) tacMan(g, 0, 0, 12, '#f3c43b', 0, { role: 'fire', haz, id, hazMat: id % 3 });
  for (const ag of ['pol', 'cga']) for (let id = 0; id < 6; id++) tacPsMan(g, ag, 12, { act: '', T: 1, id });
  for (let sd = 0; sd < 3; sd++) tacK9Dog(g, 12, { kind: 'sar', pose: '', sd });
  o.pure = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('550. 民眾帶的東西：同一人固定不變，下雨才撐傘，穿睡衣逃出來的披毛毯，抱嬰兒的不拿別的', hold.ok, hold);

const spot = app.run(`(() => {
  const o = {};
  document.getElementById('tacSide').offsetWidth = 300;
  quickStart('apt', 2);
  const B = TAC.B, d0 = tacDrawByOut;
  let G = null;
  tacDrawByOut = (g, b, q, t) => { G = q; return d0(g, b, q, t); };
  drawTac();
  const side = tacAsmSide(B), hz = side === 'n' || side === 's', out = side === 'n' || side === 'w' ? -1 : 1;
  const all = () => Array.from({ length: 40 }, (_, i) => tacBySpot(G, B, i + 1)).filter((q) => !q[3]);
  const q = { u: 'x', task: 'emsby', ws: side, side, f: -1, wk: 99 };
  B.sq.push(q);
  const p = tacEmsReadyAt(G, B, q), r = tacPR(G.t), L = all();
  // 擔架（半長約 4.4 r、半寬約 1 r）上沒有人站著
  o.clear = L.length > 4 && !L.some((s) => Math.abs(s[hz ? 0 : 1] - p[hz ? 0 : 1]) < r * 4.4 && Math.abs(s[hz ? 1 : 0] - p[hz ? 1 : 0]) < r * 1.9);
  B.sq.pop();
  // 高危現場退到對街
  const near = all()[0], rtf = B.rtf;
  B.rtf = {};
  const far = tacBySpot(G, B, 1);
  B.rtf = rtf;
  o.far = (far[hz ? 1 : 0] - near[hz ? 1 : 0]) * out > r * 5;
  o.ok = o.clear && o.far;
  return o;
})()`);
check('551. 樓下民眾讓出救護組擔架的位置；高危現場退到警車外、對街的人行道', spot.ok, spot);

const apart = app.run(`(() => {
  const o = {}, B = TAC.B;
  drawTac();
  const G = { t: 60, bx: 100, by: 200, bw: 600, bh: 300 }, fr = 6, put = [];
  const q = { u: 'a', ty: 'pump', task: 'idle', side: 'n', f: -1 };
  const pos = [0, 1, 2, 3].map(() => tacOutApart(G, B, q, [300, 180], fr, put));
  // 原地的不動，後來的沿牆面排開；做事中的不受影響
  o.first = pos[0][0] === 300;
  o.gap = pos.every((a, i) => pos.every((b, j) => i === j || Math.abs(a[0] - b[0]) >= fr * 6.8 - 0.01)) && pos.every((p) => p[1] === 180);
  o.work = tacOutApart(G, B, { ...q, task: 'search' }, [300, 180], fr, put)[0] === 300;
  // 同一組的人並排，肩膀不重疊，固定不變
  const ln = (n) => Array.from({ length: n }, (_, i) => tacWaitLine(G, q, i, n, [300, 180], fr));
  o.line = [2, 3, 4].every((n) => ln(n).every((a, i, L) => !i || a.x - L[i - 1].x > fr * 1.9)) && JSON.stringify(ln(3)) === JSON.stringify(ln(3));
  // 不會站在車頂
  const tv = TAC.tv;
  TAC.tv = { x: { x: 300, y: 180, vert: false, s: 'n', len: 70, wid: 22 } };
  const on = tacOffVeh(G, B, q, [310, 184], fr), off = tacOffVeh(G, B, q, [310, 260], fr), inn = tacOffVeh(G, { ...B, out: 0 }, { ...q, f: 0 }, [310, 184], fr);
  TAC.tv = tv;
  o.veh = Math.abs(on[1] - 180) >= 11 + fr && off[1] === 260 && inn[1] === 184;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('552. 屋外待命的小組沿牆面排開、不疊在一起，走過停著的車時從旁邊繞', apart.ok, apart);

const field = app.run(`(() => {
  const o = {}, g = document.createElement('canvas').getContext('2d'), r0 = RNG_ST;
  o.wear = tacFieldWear({ water: {} }) === 'water' && tacFieldWear({ sar: {} }) === 'wild' && tacFieldWear({}) === '' && tacFieldWear({ wild: 1 }) === '';
  // 水域、山域的每一種姿勢都畫得出來；化災服、防彈衣優先，不會被蓋掉
  let n = 0;
  const d0 = tacManField;
  tacManField = (a, b, c) => { n++; return d0(a, b, c); };
  for (const fd of ['water', 'wild']) for (const role of ['fire', 'rescue']) for (const low of [0, 1, 2]) for (const pose of ['', 'hands', 'carry']) for (let id = 0; id < 3; id++) tacMan(g, 0, 0, 12, '#f3c43b', 0, { field: fd, role, low, pose, id, lead: !id, rookie: id === 2 });
  const all = n;
  tacMan(g, 0, 0, 12, '#f3c43b', 0, { field: 'water', role: 'fire', haz: 'A' });
  tacMan(g, 0, 0, 12, '#f3c43b', 0, { field: 'water', role: 'fire', armor: 'iiia', hiRisk: true });
  tacMan(g, 0, 0, 12, '#f3c43b', 0, { field: 'water', role: 'ems' });
  tacManField = d0;
  o.draw = all === 108 && n === all;
  o.pure = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('553. 水域穿救生衣、山搜背大背包；化災服與防彈衣優先，救護照原本的穿著', field.ok, field);
