// 山區隧道：每張地圖都有、只是既有道路上的標記；隧道火警只發生在隧道格；舊存檔重建後照常使用
'use strict';
const { check, createAppSandbox } = require('./harness');

const maps = [1, 3, 7, 25, 42].map((seed) => {
  const r = createAppSandbox({ seed }).run(`(() => {
    const bad = [], mt = TUNNELS.filter((T) => !T.sea);
    if (mt.length < 2) bad.push('山區隧道太少');
    if (TUNNELS.length !== mt.length + 1) bad.push('缺過港隧道');
    for (const T of mt) {
      if (T.cells.length < 4 || !T.rt) bad.push(T.n + ' 長度或路名');
      for (const [x, y] of T.cells) {
        const k = K(x, y);
        if (TR[k] !== 2 || (RD[k] !== 2 && RD[k] !== 3)) bad.push(T.n + ' 不在山區幹道');
        if (S.hyd.some((h) => h[0] === x && h[1] === y)) bad.push(T.n + ' 消防栓在山體裡');
        if (SPOT.some((s) => s.x && s.x[0] === x && s.x[1] === y)) bad.push(T.n + ' 是分隊門口');
      }
      for (const m of T.mouths) {
        if (!RD[K(m.a[0], m.a[1])] || inTunnel(K(m.a[0], m.a[1]))) bad.push(T.n + ' 洞口外沒有路');
        if (!hydDry(m.a[0], m.a[1]) && !S.hyd.some((h) => h[0] === m.a[0] && h[1] === m.a[1])) bad.push(T.n + ' 洞口沒有消防栓');
      }
    }
    if (SPAWNC.some(([x, y]) => { const a = nbRoad(x, y); return a && MTNS.has(K(a[0], a[1])); })) bad.push('一般案件從隧道裡進場');
    return { n: mt.length, bad: bad.slice(0, 6) };
  })()`);
  return { seed, ...r };
});
check(
  '290. 每張地圖的山區幹道都有隧道，四周是山林，洞口外有路和消防栓；其他案件不會從隧道裡進場',
  maps.every((r) => !r.bad.length),
  maps,
);

const fire = createAppSandbox({ seed: 7 }).run(`(() => {
  const bad = [], at = {};
  const see = (inc, how) => {
    if (!inc) return bad.push(how + ' 沒有成案');
    const h = tunMouthAt(inc.x, inc.y);
    if (inc.k !== 'tunnel' || !h || !inTunnel(K(inc.x, inc.y))) return bad.push(how + ' 不在隧道格 ' + [inc.x, inc.y]);
    at[h.T.n] = 1;
    if (!inc.addr.includes(h.T.n) || /國道/.test(inc.addr + inc.addrHint)) bad.push('地址 ' + inc.addr);
    if (inTunnel(K(inc.ax, inc.ay)) || inc.tender) bad.push(h.T.n + ' 進場或水源');
    if (parkArms(inc).spots.some((p) => inTunnel(K(p.x, p.y)))) bad.push(h.T.n + ' 車停進隧道');
  };
  for (let i = 0; i < 30; i++) { S.inc = []; see(spawn({ k: 'tunnel' }), '指定'); }
  // 劇本指定別的位置，也要改到隧道裡
  S.inc = []; see(spawn({ k: 'tunnel', where: (x, y) => inCity(x, y) }), '指定市區');
  // 一般進線：各區的案件池只剩隧道火警時，也只會出現在隧道格
  for (const z of Object.keys(POOL)) if (POOL[z][3].includes('tunnel')) at.pool = (at.pool || '') + z;
  const keep = pickKindW;
  pickKindW = () => 'tunnel';
  for (let i = 0; i < 20; i++) { S.inc = []; const x = spawn(); if (x) see(x, '一般進線'); }
  pickKindW = keep;
  // 每座隧道同時有火警時，不會硬塞到別的地方
  S.inc = [];
  const N0 = TUNNELS.length;
  let n = 0;
  for (let i = 0; i < N0 * 3; i++) { const x = spawn({ k: 'tunnel' }); if (x) { n++; see(x, '連續'); } }
  if (n > N0) bad.push('同一座隧道兩件');
  return { at, n, bad: bad.slice(0, 6) };
})()`);
check(
  '291. 隧道火警只發生在隧道格（含過港隧道），地址是隧道名與洞口，車停洞口外、接洞口的消防栓；隧道都有案件時不成案',
  !fire.bad.length && Object.keys(fire.at).length > 3,
  fire,
);

const route = createAppSandbox({ seed: 7 }).run(`(() => {
  // 救災車不穿過火場；派出去的車真的到得了洞口並處置
  const inc = spawn({ k: 'tunnel' }), c = K(inc.x, inc.y), bad = [];
  let reach = 0;
  for (let i = 0; i < S.nst; i++) {
    const p = pathTo({ x: SPOT[i].x[0], y: SPOT[i].x[1], code: '11' }, inc);
    if (!p || !p.length) continue;
    reach++;
    if (p.some((q) => K(q[0], q[1]) === c)) bad.push(SPOT[i].n + ' 穿過火場');
  }
  // 已經在隧道裡的車也開得出來
  if (!pathTo({ x: inc.x, y: inc.y, code: '11' }, inc)) bad.push('隧道裡的車出不來');
  S.spawn = S.dspawn = 1e9;
  auto(inc);
  let t = 0;
  while (!inc.rev && t < 20000 && S.inc.includes(inc)) { step(0.05); t++; }
  const on = onScene(inc).filter((u) => u.st === 'work' || u.arm);
  if (!inc.rev || !on.length) bad.push('沒有車到場');
  if (on.some((u) => inTunnel(K(Math.round(u.x), Math.round(u.y))))) bad.push('車停在隧道裡');
  return { reach, t: Math.round(t * 0.05), bad };
})()`);
check('292. 隧道火警派車：不穿過火場、到洞口外停車處置', !route.bad.length && route.reach >= 5, route);

const save = createAppSandbox({ seed: 5 }).run(`(() => {
  // 隧道是新加的標記，存檔裡沒有：讀回來要重新標出來，道路、分隊、車輛都不變
  for (let i = 0; i < 200; i++) step(0.05);
  const snap = JSON.parse(JSON.stringify(saveSnapshot()));
  const sig = () => JSON.stringify([[...RD].reduce((h, v) => (h * 31 + v) | 0, 7), SPOT.map((s) => [s.n, s.p, s.x]), TUNNELS, S.units.length, S.money]);
  const a = sig(), txt = JSON.stringify(snap);
  reset(99);
  const other = JSON.stringify(TUNNELS);
  const err = saveApply(snap);
  const b = sig();
  for (let i = 0; i < 200; i++) step(0.05);
  return { err, same: a === b, moved: !b.includes(other), clean: !/TUNNELS|青雲隧道/.test(txt), run: Number.isFinite(S.money), inc: !!spawn({ k: 'tunnel' }) };
})()`);
check(
  '293. 存檔讀回來：隧道依種子重新標出，道路、分隊、車輛與經費不變，照常能進行',
  save.err === '' && save.same && save.moved && save.clean && save.run && save.inc,
  save,
);
