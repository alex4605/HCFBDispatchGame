// 大轉小：真的多一條水線、要花時間、跟水源部署圖無關
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 40 }).run(`(() => {
  const o = {}, own = new Set();
  let q = 6;
  inflowOf = (i) => (i.hooked ? q * LPS : 0);
  const adv = (v, sec) => { for (let t = 0; t < sec * 20; t++) { S.spawn = 9e9; v.work = 0; v.left = 9e3; v.wrap = 0; if (v.wsp) { v.wsp.burst = 0; v.wsp.clog = 0; } v.burst = 0; v.burstT = 99; for (const u of S.units) if (u.inc === v.id) { if (own.has(u)) u.tank = CODE['11'].cap; else { u.inc = null; u.st = 'idle'; u.path = []; } } reindex(); step(0.05); } };
  const mk = (n) => {
    let a = null;
    for (let i = 0; i < 3000 && !a; i++) {
      S.inc.length = 0;
      const v = spawnK({ k: 'mfire' }), s = wspSrc(v);
      if (/^hyd/.test(s.kind) && !wspFate(v, s) && v.relay === 1) a = v;
      else release(v, 0);
    }
    a.rev = 1;
    a.pm.area = 500;
    for (const u of S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, n)) { own.add(u); u.st = 'work'; u.inc = a.id; u.crew = 4; u.x = a.ax; u.y = a.ay; }
    reindex();
    adv(a, 60);
    return a;
  };
  // 戰略層：兩台車最多 4 線，接分水器後 5 線
  const a = mk(2), n0 = a.lines, c0 = wspLineCap(a);
  o['原本受出水口限制'] = n0 === 4 && c0 === 4 && effLines(a) === 4;
  o['面板有按鈕與數字'] = /data-wye="1"/.test(wyeHTML(a)) && /4 線變 5 線/.test(wyeHTML(a));
  o['開始接'] = /開始接分水器/.test(wyeClick(a));
  adv(a, 3);
  o['接好之前不變'] = wspLineCap(a) === c0 && effLines(a) === n0 && /正在接/.test(wyeHTML(a));
  adv(a, 9);
  o['多一條'] = wspLineCap(a) === c0 + 1 && a.lines === n0 + 1 && effLines(a) === n0 + 1;
  o['用水只多兩成'] = Math.abs(wyeLoad(a, 5) - 4.2) < 1e-9;
  o['效果比原本好'] = wyePower(a, 5) > 4 && wyePower(a, 5) < 5;
  o['供水管理不受影響'] = a.wsp.auto !== false;
  o['收掉'] = /收掉/.test(wyeClick(a)) && effLines(a) === n0 && wspLineCap(a) === c0;
  wyeClick(a);
  o['可以取消'] = /取消/.test(wyeClick(a));
  adv(a, 15);
  o['取消後不會接'] = !a.wsp.wye && effLines(a) === n0;
  // 水不夠時不能按，並說明原因
  q = 1.1;
  for (const u of onScene(a)) u.tank = 0;
  o['水不夠會說'] = /進水不夠/.test(wyeClick(a)) && / disabled/.test(wyeHTML(a)) && !a.wsp.wyeT;
  q = 6;
  // 跟水源部署圖無關
  Object.assign(WMU, { on: true, id: a.id, box: wmpBox(a), more: true });
  o['水源部署圖沒有大轉小'] = !/大轉小|分水器|65 mm 直攻|data-wmop="w"/.test(wmSideHTML(a));
  WMU.on = false;
  release(a, 0);

  // 戰術：同樣多一條，分出來的兩條水壓各少兩成
  const b = mk(2);
  tacInit(b);
  const B = b.tac;
  adv(b, 1);
  const L0 = tacCapAll(b, B);
  o['戰術分頁有按鈕'] = /data-twye="1"/.test(tacTabWater(b, B, L0));
  o['戰術的水源部署圖沒有'] = !/大轉小/.test(tacWaterHTML(b, B, L0, true));
  b.wsp.wyeP = 1;
  wspOf(b).wye = 1;
  o['戰術多一條'] = L0 === 4 && tacCapAll(b, B) === 5;
  // 水源組長：出水口用完、水還夠時自己接；玩家按過就不插手
  Object.assign(b.wsp, { wye: 0, wyeP: 0, wyeT: 0, wyeC: 0 });
  b.lines = 4;
  b.pm.area = 500;
  B.role.water = onScene(b)[0].id;
  wyeStep(b, 0.05);
  o['水源組長自己接'] = b.wsp.wyeT > 0;
  Object.assign(b.wsp, { wyeP: 1, wyeT: 0, wyeC: 0 });
  wyeStep(b, 0.05);
  o['玩家按過就不插手'] = !b.wsp.wyeT;
  const P = B.sq.find((x) => x.ty === 'pump');
  B.wye = 1;
  for (const x of B.sq) x.line = 0;
  const three = [1, 2, 3].map((t) => Object.assign({}, P, { cs: 'T' + t, u: P.u, lu: P.u, lt: t, line: 1, src: 'pump', pf: 1, pfR: [], task: 'attack', down: 0 }));
  B.sq.push(...three);
  wyeMark(B);
  o['最後兩條共用'] = three.map((x) => x.pf).join() === '1,0.8,0.8' && !three[0].wyP;
  return o;
})()`);
check('214. 大轉小要花時間、接好後真的多一條水線，水不夠會說明，不在水源部署圖裡', Object.values(r).every(Boolean), r);
