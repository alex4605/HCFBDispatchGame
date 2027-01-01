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
    tacRoadLook({ sd: { A: side(road, nm), B: side(0, '鄰房'), C: side(0, '鄰房'), D: side(0, '鄰房') } }, 'A');
  return { city: of(2, '中正路'), lane: of(1, '巷弄'), farm: of(2, '鄉道'), site: of(2, '廠內道路') };
})()`);
const { city, lane, farm, site } = look;
check(
  '463. 四周道路：市區有紅磚人行道、巷弄沒有人行道、鄉道算郊區、廠內道路不算市區道路',
  city.walk === 'brick' && !city.site && lane.alley && !lane.walk && farm.rural && !farm.walk && site.site,
  look,
);
