// 裝備升級的人員外觀：車上的氣瓶、化災防護衣材質、近火防護衣各等級畫出來不同；氣瓶顏色看車上配備，不看肺力閥
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 5 }).run(`(() => {
  const bad = [], ok = (n, v) => { if (!v) bad.push(n); };
  // 從車輛改裝算到小組外觀
  const look = (code, slot, tier) => {
    const u = S.units.find((v) => v.code === code && v.cfg && v.cfg.items.some((i) => i.slot === slot));
    if (!u) return code + ' 沒有 ' + slot;
    const cfg = JSON.parse(JSON.stringify(u.cfg));
    cfg.items.find((i) => i.slot === slot).tier = tier;
    const k = tacKitOf({ vcfg: vehEval(code, cfg).stats });
    return [k.cyl, k.hazMat, k.prox].join();
  };
  const want = [
    ['11', 'scba', 'trad', '0,0,0'], ['11', 'scba', 'carbon', '1,0,0'], ['11', 'scba', 'carbon_tele', '2,0,0'],
    ['51', 'hazsuit', 'comp', '0,0,0'], ['51', 'hazsuit', 'aramid', '0,1,0'], ['51', 'hazsuit', 'aramid_lt', '0,2,0'],
    ['機', 'proxsuit', 'std', '0,0,1'], ['機', 'proxsuit', 'lite', '0,0,2'],
  ];
  for (const [c, s, t, w] of want) { const got = look(c, s, t); if (got !== w) bad.push([c, s, t, got].join(' ')); }
  ok('沒有車輛配備用標準款', JSON.stringify(tacKitOf({ vcfg: null })) === '{"cyl":0,"hazMat":0,"prox":0}');

  // 畫出來用到的顏色：每一級都不同；站著與爬行都看得到
  const paint = (o) => {
    const c = [], g = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, v) => { if (/Style/.test(k)) c.push(v); t[k] = v; return true; } });
    tacManBody(g, 7, '#f3c43b', o);
    return c.join();
  };
  const diff = (n, L) => { for (const low of [0, 2]) ok(n + low, new Set(L.map((o) => paint({ ...o, low }))).size === L.length); };
  const F = { role: 'fire', scba: 1 };
  diff('氣瓶', [0, 1, 2].map((cyl) => ({ ...F, cyl })));
  diff('近火衣', [0, 1, 2].map((prox) => ({ ...F, prox })));
  for (const haz of ['A', 'B', 'C']) diff('材質' + haz, [0, 1, 2].map((hazMat) => ({ haz, hazMat })));
  const G = hqGearStore().fire, v0 = G.ldv, seen = {};
  for (const ldv of ['vol_none', 'all_ldv', 'lite_ldv']) { G.ldv = ldv; seen[paint(F)] = 1; ok('肺力閥不改氣瓶 ' + ldv, paint(F).includes(TAC_CYL_COL[0][0])); }
  G.ldv = v0;
  ok('肺力閥三級不同', Object.keys(seen).length === 3);
  ok('菜鳥穿訓練裝', paint({ ...F, rookie: 1, prox: 2 }) === paint({ ...F, rookie: 1 }));
  return bad;
})()`);
check('481. 裝備升級的人員外觀：氣瓶、防護衣材質、近火衣、肺力閥各級不同', r.length === 0, r);
