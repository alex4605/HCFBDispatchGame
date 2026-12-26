// 外觀差分：同車種的塗裝、車頂、捲門與警車細節有小差異，但不影響性能、不改遊戲狀態
'use strict';
const { check, createAppSandbox } = require('./harness');

const a = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, st = JSON.stringify(S), key = (u) => JSON.stringify(tacVehLook(u));
  // 同一輛車永遠一樣；同車種看得出不同；圖鑑上沒有分隊的車用標準外觀
  o.fixed = S.units.every((u) => key(u) === key({ ...u }));
  o.vary = ['11', '61', '71', '警'].every((c) => new Set(S.units.filter((u) => u.code === c).map(key)).size > 3);
  o.std = tacVehLook({ code: '11' }) === TAC_LOOK0 && tacVehLook({ code: '11', id: 3 }) === TAC_LOOK0;
  // 同分隊、同車種、編號相連的兩輛，車頂配置不一樣
  o.pair = tacVehLook({ id: 8, si: 2 }).kit !== tacVehLook({ id: 9, si: 2 }).kit;
  // 只有外觀：車長、車寬不變
  const dim = (u) => tacVehDim(u.code, 26, 0, u, true).join();
  o.dim = [...new Set(S.units.map((u) => u.code))].every((c) => {
    const u = S.units.find((x) => x.code === c);
    return [1, 2, 3, 4].every((si) => dim(u) === dim({ ...u, si }));
  });
  // 每輛車、每個底盤都畫得出來；警車三種車身都有差異
  const g = $('tcv').getContext('2d');
  for (const u of S.units) tacVeh(g, u, 1, 90, 27, 0);
  for (const code of ['11', '61', '71', '75', '機', '91'])
    for (let id = 1; id < 7; id++)
      for (const lv of [0, 1, 2, 3])
        for (const W of [8, 27]) tacVeh(g, { code, id, si: id, cs: '測試' + code, st: 'idle', cfg: { body: { chassis: lv }, items: [] } }, 1, W * 3, W, 0);
  const pol = new Set();
  for (let id = 0; id < 24; id++) {
    pol.add(JSON.stringify(tacPolLook(id)));
    for (const v of ['sedan', 'suv', 'hwp']) tacRtfCar(g, 'patrol', 80, 32, 0, 0, id, 0, v, 1);
  }
  o.pol = pol.size > 6;
  o.pure = JSON.stringify(S) === st;
  return o;
})()`);
check('248. 消防車、救護車、警車的外觀差分不影響性能', Object.values(a).every(Boolean), a);
