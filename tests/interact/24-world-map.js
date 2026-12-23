// 250×250 地圖：河東沒有聚落、旗洲只靠過港隧道連結、特色設施都放得下、高速公路上的車跟著彎道走、舊存檔換算
'use strict';
const { check, createAppSandbox } = require('./harness');

const maps = [1, 3, 7, 25, 42].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    const bad = [];
    // 港屏溪以東：沒有建地、聚落、分隊、醫院
    for (let y = 0; y < N; y++)
      for (let x = Math.ceil(riverX(y)) + 5; x < N; x++)
        if (y < seaEdge(x) - 2 && (TR[K(x, y)] === 0 || lmkAt(x, y))) bad.push('河東建地' + [x, y]);
    const east = (p) => p[0] > riverX(p[1]) + 1;
    if (HAM.some((h) => east(h.c)) || SPOT.some((s) => s.p && east(s.p)) || HOSP.some((h) => east(h.p))) bad.push('河東聚落');
    // 旗洲：拿掉過港隧道就到不了市區，留著就到得了
    const go = (from, skip) => {
      const seen = new Set([K(from[0], from[1])]), q = [from];
      while (q.length) {
        const [x, y] = q.pop();
        for (const d of DIR) {
          const a = x + d[0], b = y + d[1], k = K(a, b);
          if (a < 0 || b < 0 || a >= N || b >= N || seen.has(k) || !(RD[k] || HWL[k]) || (skip && TUNS.has(k))) continue;
          seen.add(k); q.push([a, b]);
        }
      }
      return seen;
    };
    const st = (n) => SPOT.find((s) => s.n === n), qz = st('旗洲'), hub = st('前津');
    const hubK = K(hub.x[0], hub.x[1]);
    if (!TUN.length || !go(qz.x, 0).has(hubK)) bad.push('旗洲不通');
    if (go(qz.x, 1).has(hubK)) bad.push('旗洲除了隧道還有別的路');
    // 特色設施
    const n = (k) => LMK.filter((m) => m.k === k).length;
    for (const k of ['stad', 'hot', 'zoo', 'light', 'budd', 'mud', 'arts', 'power', 'cga', 'amuse', 'dome', 'tra', 'hsr']) if (n(k) !== 1) bad.push(k + '=' + n(k));
    if (n('ferry') !== 2 || n('lake') < 3) bad.push('渡輪或湖泊');
    if (!RESV || RESV.cells.length < 20) bad.push('水庫');
    // 海巡署：臨街一側是陸地、船席留在水面
    const g = LMK.find((m) => m.k === 'cga');
    if (!g.wet || g.wet.size !== g.h || !g.cells.some((c) => nbRoad(c[0], c[1]))) bad.push('海巡署碼頭');
    return { ok: !bad.length, bad: bad.slice(0, 8) };
  })()`),
);
check(
  '134. 新地圖：港屏溪以東沒有聚落、旗洲只靠過港隧道連到市區、水庫與特色設施（含海巡署南部分署）每張圖都有',
  maps.every((r) => r.ok),
  maps,
);

const spots = createAppSandbox({ seed: 7 }).run(`(() => {
  // 設施案件：都真的發生在設施的陸地格；山上與島上的設施不排需要大車的案類
  const bad = [], n = {};
  for (const k of Object.keys(LMK_P)) {
    const ms = LMK.filter((m) => m.k === k);
    if (!VENUE[k]) bad.push(k + ' 沒有搶救資料');
    for (const kd of LMK_KIND[k]) {
      if (!KIND[kd]) { bad.push(k + ' 案類 ' + kd); continue; }
      if (['hot', 'zoo', 'mud'].includes(k) && kindNeedsBig(kd)) bad.push(k + ' 需要大車 ' + kd);
    }
    for (let i = 0; i < 40; i++) {
      S.inc = [];
      const all = LMK; LMK = ms;
      const inc = lmkSpawn(LMK_KIND[k][i % LMK_KIND[k].length], true);
      LMK = all;
      if (!inc) continue;
      n[k] = (n[k] || 0) + 1;
      if (TR[K(inc.x, inc.y)] === 1 || !ms.some((m) => inc.lm === m.n + m.x0)) bad.push(k + ' 地點');
    }
    if (!n[k]) bad.push(k + ' 沒有成案');
  }
  // 高速公路曲線：沿國 1 開，畫面位置連續、車頭不會突然轉
  const cs = ROUTES.find((r) => r.n === '國1').cells.filter((q, i, a) => !i || q[0] !== a[i - 1][0] || q[1] !== a[i - 1][1]);
  let turn = 0, jump = 0, off = 0, p = null;
  for (let i = 10; i < cs.length - 3; i++)
    for (let t = 0; t < 1; t += 0.1) {
      const h = hwPose({ x: cs[i][0] + (cs[i + 1][0] - cs[i][0]) * t, y: cs[i][1] + (cs[i + 1][1] - cs[i][1]) * t, path: cs.slice(i + 1, i + 4).map((q) => [q[0], q[1], 1]) });
      if (!h) { off++; p = null; continue; }
      if (p) { turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(h.hd - p.hd), Math.cos(h.hd - p.hd)))); jump = Math.max(jump, Math.hypot(h.x - p.x, h.y - p.y)); }
      p = h;
    }
  const hwOk = !off && turn < 0.05 && jump < 0.2;
  return { ok: !bad.length && hwOk, bad: bad.slice(0, 8), n, hwOk, off, turn, jump };
})()`);
check('135. 特色設施會有自己的案件、山上不排大車案類；高速公路上的車沿曲線平順行駛', spots.ok, spots);

const old = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const snap = JSON.parse(JSON.stringify(saveSnapshot()));
  // 改寫成 200×200 時代的存檔（市區 104 格、位移 10,50）
  snap.v = 2;
  const back = (x, y) => [(x - OX) * 104 / CITY + 10, (y - OY) * 104 / CITY + 50];
  const c = SPOT.find((s) => s.n === '苓和').p, q = back(c[0], c[1]);
  snap.s.kpi = Object.assign({}, snap.s.kpi, { rec: [{ x: q[0], y: q[1] }] });
  snap.s.brigMap = { 0: 9 };
  snap.s.hyd = [[1, 1]];
  hazEnsure();
  const site = S.hz.sites[0], p = back(site.x, site.y);
  snap.s.hz = Object.assign({}, S.hz, { sites: [Object.assign({}, site, { x: Math.round(p[0]), y: Math.round(p[1]), ax: 3, ay: 3, last: 6 })], log: [], fineTot: 0 });
  snap.s.ven = { log: { '港都車站77': [{ d: 3, n: '測試' }], '國小12': [{ d: 1, n: 'x' }] }, insp: { '港都車站77': { d: 2 } }, q: '港都車站77' };
  const money = snap.s.money;
  o.applied = !saveApply(saveMigrate(snap)) && S.money === money;
  const r = S.kpi.rec[0];
  o.rec = Math.hypot(r.x - c[0], r.y - c[1]) <= 1.5;
  o.hyd = S.hyd.length > 100;
  const s = S.hz.sites[0];
  o.site = !!s && !RD[K(s.x, s.y)] && !!cls(s.ax, s.ay) && Math.abs(s.x - s.ax) + Math.abs(s.y - s.ay) === 1 && s.last === 6 && Math.hypot(s.x - site.x, s.y - site.y) < 6;
  const tra = LMK.find((m) => m.k === 'tra');
  o.ven = JSON.stringify(Object.keys(S.ven.log)) === JSON.stringify([venueKey(tra)]) && /測試/.test(JSON.stringify(S.ven.log)) && !Object.keys(S.ven.insp).length;
  o.brig = !S.brigMap || S.brigMap[0] !== 9;
  for (let i = 0; i < 400; i++) step(0.05);
  o.run = Number.isFinite(S.money);
  // 新存檔讀回來不會再換算一次
  const again = JSON.parse(JSON.stringify(saveSnapshot()));
  const before = JSON.stringify(S.hz.sites.map((x) => [x.x, x.y]));
  saveApply(saveMigrate(again));
  o.once = JSON.stringify(S.hz.sites.map((x) => [x.x, x.y])) === before;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check(
  '136. 舊地圖的存檔換到新地圖：案件紀錄、列管場所、場所紀錄移到對應位置，金錢不變，再存再讀不會重複換算',
  old.ok,
  old,
);
