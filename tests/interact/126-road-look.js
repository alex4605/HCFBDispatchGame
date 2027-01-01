// 案件現場的道路：各類街道都畫得出來、座標正常、標線種類分得對，畫面不動模擬亂數
'use strict';
const { check, createAppSandbox } = require('./harness');

for (const [ks, zone, want] of [
  [['rtc', 'powerline', 'drunk', 'tree'], '', ['city', 'alley', 'lot', 'ind']],
  [['pileup', 'tunnel'], 'hiway', ['fwy', 'city', 'mtn', 'tun']],
  [['sinkhole', 'slide'], '', ['city', 'mtn']],
  [['hifire', 'carsea'], '', ['']],
]) {
  const r = createAppSandbox({ seed: 5 }).run(`(() => {
    S.spawn = S.dspawn = 9e9;
    document.getElementById('tacSide').offsetWidth = 300; // 測試環境沒有排版，給側欄寬度才算得出畫布大小
    const bad = [], seen = {}, ax0 = rdaAx;
    let n = 0;
    rdaAx = (g, hz, M) => {
      const X = ax0(g, hz, M), rect = X.rect;
      X.rect = (...a) => { n++; if (!a.slice(0, 4).every(Number.isFinite)) bad.push('座標不是數字'); return rect(...a); };
      return X;
    };
    for (const k of ${JSON.stringify(ks)})
      for (let s = 1; s <= 2; s++) {
        QUICK.zz = { n: 'x', d: '', tip: '', li: [], k, nm: '', lv: 1, dlg: () => null,
          where: (x, y) => ('${zone}' ? zoneOf(x, y) === '${zone}' : quickHome(x, y)) };
        quickStart('zz', s);
        const inc = S.inc.find((i) => i.id === QT.inc), B = inc && inc.tac;
        if (!B) { bad.push(k + s + ' 沒有開場'); continue; }
        const st = tacStreet(B), r0 = RNG_ST, m0 = n;
        (seen[k] ||= []).push(st ? st.k : '');
        if (st && !(st.lo <= st.ya && st.ya < st.yb && st.yb <= st.hi)) bad.push(k + s + ' 車道界線顛倒');
        drawTac();
        if (B.traf && B.traf.rd) { TAC.road = 1; drawTac(); TAC.road = 0; }
        if (RNG_ST !== r0) bad.push(k + s + ' 畫面用掉了模擬亂數');
        if (n === m0) bad.push(k + s + ' 沒有畫道路');
      }
    return { bad: [...new Set(bad)], seen };
  })()`);
  const ok = !r.bad.length && Object.values(r.seen).every((a) => a.every((v) => want.includes(v)));
  check(`462. 現場道路（${ks.join('、')}）：標線種類正確、畫面不動模擬亂數`, ok, r);
}

// 四周道路的樣式：鄉道沒有人行道、場區裡的道路不畫市區標線
const look = createAppSandbox({ seed: 5 }).run(`(() => {
  const side = (road, nm) => ({ road, nm });
  const of = (road, nm) =>
    tacRoadLook({ sd: { n: side(road, nm), e: side(0, '鄰房'), s: side(0, '鄰房'), w: side(0, '鄰房') } }, 'n');
  return { city: of(2, '中正路'), lane: of(1, '巷弄'), farm: of(2, '鄉道'), site: of(2, '廠內道路') };
})()`);
const { city, lane, farm, site } = look;
check(
  '463. 四周道路：市區有紅磚人行道、巷弄沒有人行道、鄉道算郊區、廠內道路不算市區道路',
  city.walk === 'brick' && !city.site && lane.alley && !lane.walk && farm.rural && !farm.walk && site.site,
  look,
);

// 越往鄉間越舊、越常有違停；違停避開消防車與消防栓，不動模擬亂數，也不影響現場狀態
const aged = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  document.getElementById('tacSide').offsetWidth = 300;
  const bad = [], n = { city: 0, far: 0 }, ks = { city: [], far: [] };
  const wild = (x, y) => {
    let a = 0;
    for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) if ([2, 5, 6].includes(ter(x + i, y + j))) a++;
    return a / 225;
  };
  for (const z of ['city', 'far']) for (let s = 1; s <= 5; s++) {
    QUICK.zz = { n: 'x', d: '', tip: '', li: [], k: 'hifire', nm: '', lv: 1, dlg: () => null,
      where: (x, y) => (z === 'city' ? inCity(x, y) && wild(x, y) < 0.05 : wild(x, y) > 0.6) };
    quickStart('zz', s);
    const inc = S.inc.find((i) => i.id === QT.inc), B = inc && inc.tac;
    if (!B) { bad.push(z + s + ' 沒有開場'); continue; }
    ks[z].push(+tacRural(B).toFixed(2));
    const r0 = RNG_ST, park0 = tacParkPlan;
    let G = null;
    tacParkPlan = (i, b, g) => { G = g; return park0(i, b, g); };
    drawTac();
    tacParkPlan = park0;
    if (RNG_ST !== r0) bad.push(z + s + ' 畫面用掉了模擬亂數');
    // 換不同位置的雜湊，累積足夠的樣本
    const hsh0 = hsh;
    for (let q = 0; q < 40; q++) {
      hsh = (a, b) => hsh0(a + q * 977, b);
      const free = tacIllegal(G, B, []);
      n[z] += free.length;
      if (free[0] && tacIllegal(G, B, [{ x: free[0].x, y: free[0].y, len: 40, wid: 20 }]).some((c) => c.x === free[0].x && c.y === free[0].y))
        bad.push('違停壓到消防車');
    }
    hsh = hsh0;
  }
  return { bad: [...new Set(bad)], n, ks };
})()`);
check(
  '464. 越往鄉間道路越舊、違停越多，違停讓開救災車輛，不動模擬亂數',
  !aged.bad.length &&
    aged.ks.city.every((k) => k < 0.2) &&
    aged.ks.far.every((k) => k > 0.7) &&
    aged.n.far > aged.n.city * 2 &&
    aged.n.city > 0,
  aged,
);

// 鏡頭停住時道路存成一張圖；換一場（案件編號相同）要重畫，不能沿用上一場的路面
const still = createAppSandbox({ seed: 5 }).run(`(() => {
  const g = { canvas: { width: 9, height: 9 }, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    save() {}, restore() {}, setTransform() {}, drawImage() {} };
  const inc = { id: 77, tac: { a: 1 } };
  S.inc.push(inc);
  TAC.id = 77;
  TAC.vr = { x: 0, y: 0, w: 9, h: 9 };
  let n = 0;
  const go = () => { const m = n; tacStill(g, 'test', 'same', () => n++); return n - m; };
  const same = [go(), go(), go(), go()];
  inc.tac = { a: 2 };
  const next = [go(), go(), go()];
  S.inc.pop();
  return { same, next };
})()`);
check(
  '465. 道路靜止圖層：鏡頭停住只畫兩次，換一場就重畫',
  still.same.join() === '1,1,0,0' && still.next.join() === '1,1,0',
  still,
);
