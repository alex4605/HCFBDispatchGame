// 搬運傷者：已經看得到的人可以直接帶出來，不必先複搜；沒有煙的現場不列排煙
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 11 }).run(`(() => {
  const o = {};
  S.inc = [];
  const inc = spawn({ k: 'slide' });
  inc.rev = 1; S.spawn = 9e9; tacInit(inc);
  const B = inc.tac, home = B.cells.find((x) => B.L.N[x.c].walled);
  TAC.open = true; TAC.id = inc.id;
  B.sop = 0;
  const mk = (id) => Object.assign({}, { u: id, cs: '測' + id, ty: 'resc', code: '16', n: 3, f: 0, c: home.c, side: 's', tside: 's', task: 'idle', tf: -1, tc: 0, air: 1, fat: 0, hp: 1, mt: 0, wk: 0, carry: 0, pf: 0, ppe: 'F' });
  const q = mk(9001);
  B.sq = [q];
  const set = (v) => Object.assign(home, { h: 0, s: 0, gh: 0, hid: 0, rub: 1, shore: 1, loc: 1, pin: 0, vic: 1, vh: 0.6, srch: 1, sl: 1, s2: 0.2, call: 0, bedv: 0, lbv: 0 }, v);
  const hit = { t: 'cell', f: 0, c: home.c };
  const menu = () => tacMenuHTML(B, [q], hit);
  const has = (k) => menu().includes('data-tmenu="' + k + '"');
  set({});
  o['看得到的人推薦搬運'] = tacDefault(B, q, 0, home.c) === 'fetch' && /data-tmenu="def"[^]*?搬運傷者[^]*?推薦/.test(menu());
  o['複搜仍然可以下'] = has('search2');
  o['沒有煙不列排煙'] = !/經窗排煙|水霧排煙|負壓排煙/.test(menu());
  o['已支撐已探測也推薦搬運'] = (set({ loc: 0 }), tacDefault(B, q, 0, home.c) === 'fetch');
  set({ vic: 0 });
  o['沒有人就不列搬運'] = !/搬運傷者/.test(menu()) && tacDefault(B, q, 0, home.c) === 'search2';
  set({ srch: 0, sl: 0, rep: 1 });
  o['還沒找到的人不洩漏'] = !/搬運傷者/.test(menu()) && !tacOrder(inc, q, 'fetch', 0, home.c, 1);
  home.rep = 0;
  set({ pin: 1 });
  o['被壓住說明要先破壞救援'] = /搬運傷者[^]*破壞救援/.test(menu()) && !tacOrder(inc, q, 'fetch', 0, home.c, 1);

  // 正在複搜：側欄可以改成先搬運，複搜進度保留
  set({});
  tacOrder(inc, q, 'search2', 0, home.c, 1);
  o['複搜中側欄給先搬運'] = /先搬運/.test(tacFocusHTML(inc, B));
  tacFocusSend(inc, B, 0, home.c);
  o['顯示搬運而不是初期搜索'] = q.task === 'search' && tacQN(B, q) === '搬運傷者';
  tacInSearch(inc, B, q, home, 0.05, 1, 1, 'search');
  o['到了立刻帶走'] = q.carry === 1 && q.task === 'carry' && home.vic === 0 && !q.fch;
  o['複搜進度保留'] = home.s2 === 0.2 && home.sl === 1;

  // 窗邊呼救、房間還沒搜：帶人走，房間仍算沒搜過
  B.sq = [Object.assign(q, mk(9002))];
  set({ srch: 0, sl: 0, call: 1, rub: 0 });
  o['窗邊呼救也能搬運'] = tacOrder(inc, q, 'fetch', 0, home.c, 1);
  tacInSearch(inc, B, q, home, 0.05, 1, 1, 'search');
  o['沒搜過的房間不會被當成搜過'] = q.carry === 1 && home.sl === 0 && home.srch === 0;

  // 到了人已經被帶走：待命，不會自己去搜別間
  B.sq = [Object.assign(q, mk(9003))];
  set({});
  tacOrder(inc, q, 'fetch', 0, home.c, 1);
  home.vic = 0;
  tacInSearch(inc, B, q, home, 0.05, 1, 1, 'search');
  o['人被帶走就待命'] = q.task === 'idle' && !q.fch;
  set({});
  tacOrder(inc, q, 'fetch', 0, home.c, 1); tacOrder(inc, q, 'search', 0, home.c, 1);
  o['改下搜索就恢復搜索'] = tacQN(B, q) !== '搬運傷者';
  return o;
})()`);
for (const k in r) check('搬運傷者：' + k, r[k] === true, JSON.stringify(r[k]));
