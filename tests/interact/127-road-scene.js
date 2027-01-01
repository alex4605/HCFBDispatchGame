// 道路現場單一畫布：車禍與國道火燒車的救援和交通畫在同一張道路畫布上，不切換畫面
'use strict';
const { check, createAppSandbox } = require('./harness');

for (const [k, zone, n] of [
  ['hiway', 'hiway', 4],
  ['truckfire', 'hiway', 4],
  ['rtc', '', 2],
  ['buscrash', '', 2],
]) {
  const r = createAppSandbox({ seed: 5 }).run(`(() => {
    S.spawn = S.dspawn = 9e9;
    document.getElementById('tacSide').offsetWidth = 300;
    const bad = [], fail = (c, t) => c || bad.push(t);
    let far = 0, sides = 0;
    for (let s = 1; s <= ${n}; s++) {
      QUICK.zz = { n: 'x', d: '', tip: '', li: [], k: '${k}', nm: '', lv: 2, dlg: () => null,
        where: (x, y) => ('${zone}' ? zoneOf(x, y) === '${zone}' : quickHome(x, y)) };
      quickStart('zz', s);
      for (let i = 0; i < 700; i++) step(0.05);
      const inc = S.inc.find((i) => i.id === QT.inc), B = inc && inc.tac;
      if (!B) { bad.push(s + ' 沒有開場'); continue; }
      TAC.rv = null; TAC.road = false;
      const r0 = RNG_ST, rd = B.traf.rd;
      fail(tacRoadOn(inc), s + ' 一開場就在道路畫布');
      drawTac();
      fail(!tacRsFar(), s + ' 一開始看得到人員');
      const G = tacGeo(B), R = tacRoadGeo(rd, B.traf.up, tW, tH);
      // 事故車的格子和畫在道路上的事故車在同一個地方
      for (const w of rd.wv) {
        const c = G.ctr(w.c), m = tacRdWreckBase(B, w);
        fail(Math.abs(c[0] - R.sx(m.x)) < 1 && Math.abs(c[1] - R.ly(w.l)) < R.lw * 0.1, s + ' 事故車與格子對不上');
      }
      // 路肩的格子在路肩，不會跑進車道
      for (const x of B.L.N) {
        if (!x.shd) continue;
        const y = G.ctr(x.c)[1];
        fail(y < R.ly(0) - R.lw / 2 + 1 || y > R.ly(rd.ln - 1) + R.lw / 2 - 1, s + ' 路肩的格子在車道上');
      }
      fail(TAC.hits.every((h) => [h.x, h.y, h.w, h.h].every(Number.isFinite)), s + ' 座標不是數字');
      fail(TAC.hits.some((h) => h.t === 'cell') && TAC.hits.some((h) => h.t === 'sq'), s + ' 點不到格子或小組');
      fail(!!TAC.rdHits.find((h) => h.t === 'btn' && h.id === 'far') && !TAC.rdHits.find((h) => h.id === 'exit'), s + ' 按鈕');
      // 站點與集結處不壓到我方車輛
      const P = tacRsSpots(B), us = tacRdUnits(inc).filter((u) => rd.pos[u.id]);
      for (const k in P)
        for (const u of us) {
          const p = rd.pos[u.id];
          fail(p.ln !== P[k].ln || Math.abs(p.x - P[k].x) > tacRdLen(u) / 2 + 3, s + ' ' + k + ' 壓到車');
        }
      tacRsLook(inc, true); drawTac();
      if (tacRsFar() && TAC.hits.some((h) => h.t === 'sq')) far++;
      fail(RNG_ST === r0, s + ' 畫面用掉了模擬亂數');
      tacRsLook(inc, false); drawTac();
      // 小組從自己車停的那一頭進出
      const q = B.sq.find((o) => rd.pos[o.u] && !(o.tmv > 0) && Math.abs(rd.pos[o.u].x) > 3 && !(B.hyd && o.ty === 'pump'));
      if (q) {
        tacRsSides(B);
        const up = B.traf.up;
        sides += q.tside === (rd.pos[q.u].x > 0 ? up : up === 'w' ? 'e' : 'w') ? 1 : 0;
        // 點車先選小組；拖曳換到下游
        const h = TAC.rdHits.find((o) => o.t === 'veh' && o.id === q.u), e = { button: 0 };
        TAC.sq = null; TAC.ms = []; TAC.ord = null;
        const p0 = { ...rd.pos[q.u] }, x = h.x + h.w / 2, y = h.y + h.h / 2, hs = TAC.hits;
        TAC.hits = hs.filter((o) => o.t !== 'sq' || o.veh); // 只測車身，不管站在旁邊的人
        fail(tacRoadPtr('down', inc, x, y, e) && tacRoadPtr('up', inc, x, y, e), s + ' 點車沒有反應');
        fail(TAC.sq === q.u && rd.pos[q.u].a === p0.a, s + ' 點車沒有選到小組');
        tacRoadPtr('down', inc, x, y, e);
        tacRoadPtr('move', inc, x - 400, y, e);
        tacRoadPtr('up', inc, x - 400, y, e);
        fail(rd.pos[q.u].man === 1 && rd.pos[q.u].x !== p0.x, s + ' 拖曳沒有換位置');
        // 空白處交給一般現場的點選與平移，右鍵一律是下令
        fail(!tacRoadPtr('down', inc, x, y, { button: 2 }), s + ' 右鍵被道路畫布吃掉');
        fail(!tacRoadPtr('down', inc, tW / 2, tH - 60, e), s + ' 空白處被道路畫布吃掉');
        TAC.hits = hs;
      }
    }
    return { bad: [...new Set(bad)], far, sides };
  })()`);
  check(`463. 道路現場單一畫布（${k}）：格子對得上車道、遠近都點得到小組、拖曳車輛、不動模擬亂數`, !r.bad.length && r.far === n && r.sides > 0, r); // prettier-ignore
}

// 停在路邊的街道類案件照舊是兩個畫面
const st = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  const out = [];
  for (let s = 1; s <= 3; s++) {
    QUICK.zz = { n: 'x', d: '', tip: '', li: [], k: 'carfire', nm: '', lv: 1, dlg: () => null, where: quickHome };
    quickStart('zz', s);
    const inc = S.inc.find((i) => i.id === QT.inc), B = inc && inc.tac;
    TAC.road = false;
    if (B && B.traf && B.traf.rd) out.push(!tacRoadOn(inc) && !tacGeo(B).rs);
  }
  return out;
})()`);
check('464. 街道類車輛火警維持現場與道路配置兩個畫面', st.every(Boolean), st);
