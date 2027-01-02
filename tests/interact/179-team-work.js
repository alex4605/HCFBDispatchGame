// 多組合力：同一處共用進度、依空間大小遞減、超過組數沒有幫助、派組前看得到提示
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = 9e9; S.dspawn = 9e9;
  const o = {};
  const mk = (k) => {
    let inc, n = 0;
    for (let i = 0; i < 60 && !inc; i++) inc = spawn({ k });
    sendLv(inc, 2); reindex(); auto(inc);
    while (!inc.rev && n++ < 20000) step(0.05);
    if (!inc.tac) tacInit(inc);
    tacSync(inc);
    return inc;
  };
  const sq = (i, task, f, c, ty) => ({ u: 900 + i, cs: '測' + i, code: ty === 'pump' ? '11' : '71', ty: ty || 'resc', sk: 'pro', n: 3, f, c, tf: f, tc: c, nf: f, nc: c, task, wk: 0, hp: 1, air: 1, fat: 0, carry: 0, mt: 0, line: ty === 'pump' ? 1 : 0, hl: ty === 'pump' ? 1 : 0, pf: 1, side: 's', tside: 's', ws: null, sayT: 9e9, ppe: 'F', dto: null });
  const inc = mk('mfire'), B = inc.tac;
  const room = B.L.N.filter((n) => n.ty === 'room').sort((a, b) => b.gw * b.gh - a.gw * a.gh);
  const clean = (x) => Object.assign(x, { h: 0, s: 0, gh: 0, vic: 0, hid: 0, pin: 0, rub: 0, sl: 0, srch: 0, s2: 0, emb: 0, shore: 0, hz: 0, cz: 0, v: 0, deep: 0, li: 0, big: 0, fuel: 0 });
  const step1 = (q, x) => TAC_IN_TASK[q.task](inc, B, q, x, 0.05, 1, 1, q.task);
  // 做到 done 要幾秒；task 改掉的組就停手
  const run = (task, c, n, set, done, ty) => {
    B.tw = null;
    const x = tacCel(B, 0, c);
    clean(x); set(x);
    B.sq = Array.from({ length: n }, (_, i) => sq(i, task, 0, c, ty));
    let k = 0;
    while (!done(x) && k++ < 4000) { S.t += 0.05; for (const q of B.sq) if (q.task === task && q.tc === c) step1(q, x); }
    return k * 0.05;
  };
  const size = TAC_TEAM_M2.slice();
  const at = (sz) => { TAC_TEAM_M2[0] = sz === 0 ? 1e9 : 0; TAC_TEAM_M2[1] = sz === 2 ? 0 : 1e9; };
  const c = room.find((n) => !/^(bath|wc|pantry)$/.test(tacK(B, 0, n.c))).c;
  const four = (...a) => [1, 2, 3, 4].map((n) => run(a[0], c, n, a[1], a[2], a[3]));
  const s2 = () => four('search2', (x) => { x.srch = 1; x.sl = 1; }, (x) => x.s2 >= 1);
  at(0); const sm = s2();
  at(1); const md = s2(), ov = four('overhaul', (x) => { x.emb = 1; }, (x) => !x.emb, 'pump');
  at(2); const lg = s2();
  o.nums = { sm, md, lg, ov };
  o.small = sm[1] >= sm[0] && sm[1] < sm[0] * 1.15;
  o.mid = md[1] < md[0] * 0.7 && md[2] >= md[1] && md[3] < md[0];
  o.large = lg[1] < lg[0] * 0.65 && lg[2] < lg[1] && lg[3] < lg[2];
  o.ovh = ov[1] < ov[0] * 0.7 && ov[2] >= ov[1];
  at(1);
  // 換班：第一組做到一半離開，第二組從那裡接著做；重下同一個命令也不歸零
  const sh = (x) => { x.rub = 1; };
  const x = tacCel(B, 0, c);
  B.tw = null; clean(x); sh(x);
  const a = sq(1, 'shore', 0, c), b = sq(2, 'shore', 0, c);
  B.sq = [a];
  for (let i = 0; i < 200; i++) { S.t += 0.05; step1(a, x); }
  const half = a.wk; a.wk = 0; S.t += 0.05; step1(a, x);
  o.reorder = a.wk >= half && half > 5;
  B.sq = [b]; S.t += 1; step1(b, x);
  o.relay = b.wk > half;
  // 做完時一起做的組待命，晚到的不重做一次
  B.sq = [a, b]; let k = 0;
  while (!x.shore && k++ < 900) { S.t += 0.05; for (const q of B.sq) if (q.task === 'shore') step1(q, x); }
  o.both = a.task === 'idle' && b.task === 'idle' && !a.wk && !b.wk;
  const late = sq(3, 'shore', 0, c); late.pc = 1;
  o.late = tacTeamLate(inc, B, late, 'shore', x) && late.task === 'idle';
  // 慢的組加入不會拖慢快的組
  B.tw = null;
  const f = sq(4, 'x', 0, c), g = sq(5, 'x', 0, c);
  B.sq = [f, g];
  tacTeamF(inc, B, f, 'extr', 'k', 1, 0.05); tacTeamF(inc, B, g, 'extr', 'k', 0.3, 0.05);
  o.rank = tacTeamF(inc, B, f, 'extr', 'k', 1, 0.05) === 1 && tacTeamF(inc, B, g, 'extr', 'k', 0.3, 0.05) === 0.65;
  // 派組前的提示
  clean(x); x.sl = 1;
  B.sq = [sq(6, 'search2', 0, c), sq(7, 'idle', 0, c), sq(8, 'idle', 0, c), sq(9, 'idle', 0, c)];
  const H = (qs, kk) => (tacTeamHint(B, qs, kk, 0, c) || { tx: '' }).tx;
  o.h1 = H([B.sq[1]], 'search2') === '已有 1 組，再派快 60%' && H([B.sq[1]], 'search').includes('已有 1 組');
  o.h0 = H([B.sq[1]], 'shore') === '' && H(B.sq.slice(1, 3), 'shore') === '2 組一起，速度 1.6 倍';
  B.sq[1].task = 'search2'; B.sq[1].tf = 0; B.sq[1].tc = c;
  o.h2 = H([B.sq[2]], 'search2') === '已有 2 組，再派沒有幫助' && H(B.sq.slice(1), 'shore') === '最多 2 組有幫助';
  o.menu = tacMenuHTML(B, [B.sq[2]], { t: 'cell', f: 0, c }).includes('已有 2 組，再派沒有幫助');
  TAC_TEAM_M2[0] = size[0]; TAC_TEAM_M2[1] = size[1];
  // 每一列第一組都是全效，後面的組只會更少
  o.table = Object.values(TAC_TEAM).every((T) => (T.length === 1 || T.length === 3) && T.every((w) => w[0] === 1 && w.every((v, i) => !i || (v > 0 && v <= w[i - 1]))));
  return o;
})()`);
check('673. 多組合力：小空間多派沒用、一般房間最多兩組、大空間可到四組，效果遞減', r.small && r.mid && r.large && r.ovh && r.table, r); // prettier-ignore
check('674. 多組合力：換班接著做、重下命令不歸零、做完一起待命、晚到不重做', r.reorder && r.relay && r.both && r.late && r.rank, r); // prettier-ignore
check('675. 多組合力：派組前看得到再派有沒有幫助', r.h1 && r.h0 && r.h2 && r.menu, r);
