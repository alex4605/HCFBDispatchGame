// 水源部署圖：每案從戰略地圖切出來；車、水帶、護橋的位置決定供水與後到的車進不進得來
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const maps = createAppSandbox({ seed: 3 }).run(`(() => {
  S.spawn = 9e9;
  const o = { n: 0, box: 0, road: 0, hyd: 0, seen: 0 }, shapes = new Set();
  for (let i = 0; i < 50; i++) {
    const inc = spawnK({ k: i % 2 ? 'mfire' : 'hifire' });
    const [x0, y0, x1, y1] = wmpBox(inc), inBox = (p) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
    o.n++;
    if (inBox([inc.x, inc.y]) && (!wspSrc(inc).at || inBox(wspSrc(inc).at))) o.box++;
    let road = true, key = '';
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const v = wmpOpen(x, y); key += v;
      if ((v === 1) !== (wmpLanes(K(x, y)) > 0) || (v && wmpWater(x, y) && v !== 1)) road = false;
    }
    if (road) o.road++;
    if (wmpHyds(inc).every((h) => S.hyd.includes(h))) o.hyd++;
    shapes.add((x1 - x0) + 'x' + (y1 - y0) + key);
    release(inc, 0); S.inc.length = 0;
  }
  o.shapes = shapes.size;
  return o;
})()`);
check(
  '170. 水源部署圖：抽 50 處，道路、水源與戰略地圖一致，沒有共用的固定版型',
  maps.n === 50 && maps.box === 50 && maps.road === 50 && maps.hyd === 50 && maps.shapes >= 45,
  maps,
);

// 找一處水帶要拉一段路的火場，照指揮官的擺法接水
const SETUP = `
  S.spawn = 9e9;
  let inc = null, path = null;
  for (let i = 0; i < 400 && !inc; i++) {
    const v = spawnK({ k: 'mfire' });
    path = v.hy && wspIsHyd(v) ? wmpRoute(v, v.hy) : [];
    if (v.relay === 1 && path.length > 9 && path.length < 20 && path.every((c) => wmpLanes(K(c[0], c[1])) >= 2)) inc = v;
    else { release(v, 0); S.inc.length = 0; }
  }
  inc.rev = 1;
  const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 3);
  for (const u of us) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = inc.ax; u.y = inc.ay; }
  reindex();
  const off = wmpAutoOff(path), L = path.length - 1;
  const line = (from, to, a, b) => ({ from, to, cells: path.slice(a, b + 1), off: off.slice(a, b + 1), hose: '65' });
  const lay = (mid) => {
    const W = wmpOf(inc);
    Object.assign(W, { cars: {}, lines: [], ramps: [], ports: [] });
    wmpPutCar(inc, us[0], path[0][0], path[0][1]);
    wmpPutCar(inc, us[1], path[mid][0], path[mid][1]);
    W.lines = [line({ t: 'hyd' }, { t: 'car', id: us[0].id }, 0, 0),
      line({ t: 'car', id: us[0].id }, { t: 'car', id: us[1].id }, 0, mid),
      line({ t: 'car', id: us[1].id }, { t: 'fire' }, mid, L)];
    return wmpRun(inc);
  };`;
const flow = createAppSandbox({ seed: 6 }).run(`(() => {
  ${SETUP}
  const o = {};
  wspOf(inc).src[0].chk = 1;
  const run = (mid) => { const why = lay(mid); for (let t = 0; t < 4000 && !inc.hooked; t++) { step(0.05); S.spawn = 9e9; } return why || wspSupply(inc); };
  const even = run(L >> 1), near = run(1);
  o['接得通'] = even > 0;
  o['分得平均水比較多'] = even > near && near > 0;
  // 水帶沒接到火場：不能執行
  wmpOf(inc).lines.pop();
  o['沒接到火場不能執行'] = !!wmpRun(inc);
  o['圖上改動標示未執行'] = wmpEdited(wmpOf(inc));
  o.v = [even, near, L];
  const v = o.v; delete o.v;
  return { o, v };
})()`);
check(
  '171. 水源部署圖：照擺的位置接水，中繼車分得平均水比較多，沒接到火場不能執行',
  Object.values(flow.o).every(Boolean),
  flow,
);

const block = createAppSandbox({ seed: 6 }).run(`(() => {
  ${SETUP}
  const o = {};
  wspOf(inc).src[0].chk = 1;
  lay(L >> 1);
  inc.hooked = 1;
  const W = wmpOf(inc), i = 2, c = path[i], n = path[i + 1], dx = n[0] - c[0], dy = n[1] - c[1];
  const from = [c[0] + dy, c[1] + dx], to = [c[0] - dy, c[1] - dx];
  // 橫越水帶：沒有護橋要停下來拆水帶，鋪滿的過得快
  const hits = [from, to].map((p) => wmpHit(inc, -1, p, c) || wmpHit(inc, -1, c, p === from ? to : from)).filter(Boolean);
  o['水帶擋路'] = hits.some((h) => h.t === 'hose');
  const lanes = wmpLanes(K(c[0], c[1]));
  W.ramps.push([c[0], c[1], 1]);
  // 一組護橋護一個車道：這一格有幾個車道就要幾組
  const t = (r) => (wmpHit(inc, -1, from, c) || wmpHit(inc, -1, c, to) || {}).t;
  o['護橋沒鋪滿'] = t() === (lanes > 1 ? 'part' : 'full');
  W.ramps[0][2] = lanes;
  o['護橋鋪滿'] = t() === 'full';
  // 中繼車把路停滿：後到的車停在外面，人走進去
  const k = path[L - 2], late = S.units.find((u) => u.st === 'idle' && u.code === '11');
  W.live.lines = []; W.live.cars = {};
  // 停滿路的要是現場真的車（不在現場的車會從圖上收掉）
  const full = S.units.filter((u) => u.st === 'idle' && u.code === '11' && u !== late).slice(0, wmpLanes(K(k[0], k[1])));
  for (const u of full) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = k[0]; u.y = k[1]; W.live.cars[u.id] = k; }
  late.st = 'go'; late.inc = inc.id; late.crew = 4; late.x = path[0][0]; late.y = path[0][1]; late.path = path.slice(1).map((p) => p.slice()); late.turn = 0;
  reindex();
  for (let s = 0; s < 3000 && late.st !== 'work'; s++) { step(0.05); S.spawn = 9e9; inc.hooked = 1; }
  o['被擋在外面徒步'] = late.foot === 1 && late.st === 'work' && !(late.x === inc.ax && late.y === inc.ay);
  o['外面的車水用不到'] = !tkU(inc, late);
  return o;
})()`);
check(
  '172. 水源部署圖：水帶橫在路上要停車或鋪護橋，中繼車停滿路後到的車進不去',
  Object.values(block).every(Boolean),
  block,
);

const river = createAppSandbox({ seed: 8 }).run(`(() => {
  S.spawn = 9e9;
  const o = {};
  const u = S.units.find((x) => x.code === '11' && x.st === 'idle'), v = S.units.find((x) => x.code === '16' && x.st === 'idle');
  const c0 = fleetCond(u), d0 = fleetCond(v);
  u.dirty = 2; unitBackIn(u);
  o['吸過河水要沖洗'] = u.st === 'oos' && u.oosReason.includes('沖洗') && u.cond < c0;
  for (let t = 0; t < 1200 && u.st === 'oos'; t++) { step(0.05); S.spawn = 9e9; }
  o['洗完恢復出勤'] = u.st === 'idle';
  v.dirty = 1; unitBackIn(v);
  o['抽水幫浦傷車較少'] = v.cond > d0 - WMP_DIRT[2] && v.cond < d0;
  o['小型幫浦車沒有硬管'] = !WMP_HARD['16'];
  return o;
})()`);
check('173. 從河川取水：返隊要放水沖洗、車況多掉一點，用抽水幫浦傷得少', Object.values(river).every(Boolean), river);
