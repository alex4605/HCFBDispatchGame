// 互動回歸測試 495、496：民眾帶的東西與姿勢（tac-draw-civ-carry.js）、樓下民眾避開擔架與警車（tac-draw-bystander.js）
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
check('495. 民眾帶的東西：同一人固定不變，下雨才撐傘，穿睡衣逃出來的披毛毯，抱嬰兒的不拿別的', hold.ok, hold);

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
check('496. 樓下民眾讓出救護組擔架的位置；高危現場退到警車外、對街的人行道', spot.ok, spot);
