// RTF 警民接觸：停下確認才分流、鎖門等警察、廣播後出來、警力優先順序；民眾位置與樓梯煙
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 6 }).run(`(() => {
  const o = {};
  const mk = (k) => {
    for (let i = 0; i < 60; i++) {
      S.inc = [];
      const inc = spawn({ k });
      if (!inc || inc.k !== k) continue;
      inc.rev = 1; S.spawn = 9e9; tacInit(inc);
      if (inc.tac && inc.tac.rtf && inc.tac.rtf.civs.length) return [inc, inc.tac, inc.tac.rtf];
    }
    throw new Error('沒有現場 ' + k);
  };
  let [inc, B, R] = mk('lonewolf');
  const T = B.L.N.find((n) => n.ty === 'room' && !n.court).c, ex = { f: B.bf, c: B.ents[0].c }, cv = R.civs[0];
  R.civs = [cv]; Object.assign(cv, { f: B.bf, c: T, state: 'active', role: 'run', gp: 0, ct: null, vfd: 0, lock: 0 });
  const pol = { id: 901, cs: '測1', tier: 'patrol', f: B.bf, c: T, state: 'cordon', path: [], supT: 0 };
  R.pol = [pol]; R.marks = R.marks || [];
  const go = (s, th) => { for (let t = 0; t < s; t += 0.1) { S.t += 0.1; tacRtfContact(inc, B, R, th || [], ex, 0.1); } };
  go(1);
  o['遇到警察先停下'] = cv.state === 'contact' && pol.state === 'meet' && !cv.vfd;
  go(8);
  o['確認後分流'] = cv.state !== 'contact' && !!cv.vfd;
  // 嫌犯就在旁邊：不停下來
  Object.assign(cv, { f: B.bf, c: T, state: 'active', gp: 0, ct: null, vfd: 0 }); pol.f = B.bf; pol.c = T; pol.state = 'cordon';
  go(1, [{ f: B.bf, c: T, hide: 0, state: 'active' }]);
  o['嫌犯在旁邊不停下'] = cv.state === 'active' && !cv.ct;
  // 優先順序按鈕
  tacRtfPrio(inc, B, 'evac');
  o['改成疏散優先'] = R.prio === 'evac' && /aria-pressed="true"[^>]*>疏散民眾/.test(tacRtfCivHTML(B));
  // 全棟廣播只在威脅排除後
  tacRtfCast(inc, B);
  o['未排除不能廣播'] = !R.bcT;
  R.cleared = 1; tacRtfCast(inc, B);
  o['排除後可以廣播'] = R.bcT > 0;
  // 兩種優先順序都收得完
  for (const v of ['hunt', 'evac']) {
    [inc, B, R] = mk('brawl'); sendLv(inc, 2); callPol(inc); reindex(); auto(inc); reindex();
    tacRtfPrio(inc, B, v);
    for (let t = 0; t < 4800 && !R.cleared && S.inc.includes(inc); t++) step(0.05);
    o[v + ' 能排除威脅'] = !!R.cleared;
  }
  return o;
})()`);
for (const k in r) check('RTF 接觸：' + k, r[k] === true, JSON.stringify(r[k]));

const v = createAppSandbox({ seed: 3 }).run(`(() => {
  const o = { bad: 0, n: 0, smoky: 0, apt: 0, said: 0 };
  for (let i = 0; i < 60; i++) {
    S.inc = [];
    const inc = spawn({ k: i % 3 ? 'hifire' : 'hospfire' });
    if (!inc || (inc.k !== 'hifire' && inc.k !== 'hospfire')) continue;
    inc.rev = 1; tacInit(inc);
    const L = [inc.tac, ...(inc.tacS || [])];
    for (const B of L) for (const x of B.cells) if (x.bedv && x.vic) { o.n++; if (x.f < B.bf) o.bad++; }
    if (inc.k === 'hifire') { o.apt++; if (inc.tac.stSmk) o.smoky++; }
  }
  o.sleep = tacVpSleep(3) > tacVpSleep(14);
  o.work = tacVpSort('fact');
  return o;
})()`);
check('臥床者不在地下層', v.n > 0 && v.bad === 0, JSON.stringify(v));
check('公寓火警少數開場樓梯有煙', v.smoky > 0 && v.smoky < v.apt * 0.6, JSON.stringify(v));
check('深夜熟睡的人比較多', v.sleep);
