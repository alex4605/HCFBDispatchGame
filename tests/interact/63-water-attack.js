// 水源部署圖：水帶跟著彎路與斜路走、有沒有接到攻擊車、中繼車一頭進一頭出
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 6 }).run(`(() => {
  S.spawn = 9e9;
  const o = {}, turns = (v) => wmpRoute(v, wspSrc(v).at).filter((c) => turnAt(c[0], c[1])).length;
  let inc = null;
  for (let i = 0; i < 1500 && !inc; i++) {
    const v = spawnK({ k: 'mfire' }), s = wspSrc(v);
    if (/^hyd/.test(s.kind) && v.relay === 1 && !wspFate(v, s) && turns(v) >= 2) inc = v;
    else { release(v, 0); S.inc.length = 0; }
  }
  inc.rev = 1;
  const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 4);
  for (const u of us) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = inc.ax; u.y = inc.ay; }
  reindex();
  const W = wmpOf(inc), run = (sec) => { for (let t = 0; t < sec * 20; t++) { inc.work = 0; inc.left = 9e3; inc.wrap = 0; step(0.05); S.spawn = 9e9; } };
  run(60);
  wmpMirror(inc);
  Object.assign(WMU, { id: inc.id, box: wmpBox(inc) });

  // 彎道：每一點離路中央的曲線都不超過路面半寬多一點
  let far = 0, n = 0;
  for (const l of W.lines) for (const q of wmBendLine(wmpPts(l))) {
    const x = Math.round(q[0]), y = Math.round(q[1]), tn = surf(K(x, y)) && turnAt(x, y);
    if (!tn) continue;
    n++;
    far = Math.max(far, Math.min(...tn.p.map((p) => Math.hypot(x + p[0] - q[0], y + p[1] - q[1]))) - Math.max(...tn.h(1)));
  }
  o['水帶貼著彎路'] = n > 10 && far < 0.06;
  // 路中央的點剛好落在曲線上，離開轉角就不動
  const c = wmpRoute(inc, wspSrc(inc).at).find((p) => turnAt(p[0], p[1])), t = turnAt(c[0], c[1]), e = DIR[t.d[0]],
    a = wmBend(c[0] + e[0] * 0.49, c[1] + e[1] * 0.49), m = wmBend(c[0], c[1]);
  o['換算對得上曲線'] = Math.hypot(a.x - c[0] - e[0] / 2, a.y - c[1] - e[1] / 2) < 0.05 && Math.hypot(m.x - c[0] - t.p[6][0], m.y - c[1] - t.p[6][1]) < 1e-9;

  // 中繼車：水帶一頭進、另一頭出
  const re = wmpUnits(inc).find((u) => (wmRole(W, u) || [''])[0] === '中繼加壓'),
    li = W.lines.find((l) => l.to && l.to.id === re.id), lo = W.lines.find((l) => l.from.id === re.id),
    p1 = wmLinePx(inc, li).at(-1), p2 = wmLinePx(inc, lo)[0];
  o['中繼車一頭進一頭出'] = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) > WMV.c * 0.25;

  // 攻擊車：不在供水線上的車；送水中
  const atk = wmAtk(inc);
  o['攻擊車不在供水線上'] = atk.length === 2 && !atk.includes(re);
  o['送水中'] = wmAtkState(inc).lv === 3 && /已接上，送水中/.test(wmAtkHTML(inc)) && /^✓/.test(wmAtkTag(inc, atk[0])[0]);
  const last = W.lines.at(-1), q = wmAt(inc, atk[0]), z = wmLinePx(inc, last).at(-1);
  o['水帶畫到攻擊車'] = last.to.t === 'fire' && Math.hypot(z[0] - wmX(q[0]), z[1] - wmY(q[1])) < WMV.c * 0.2;
  // 斷開就說還沒接上，不能執行
  last.to = null;
  o['還沒接上'] = wmAtkState(inc).lv === 0 && /還沒接上/.test(wmAtkHTML(inc)) && /^⚠/.test(wmAtkTag(inc, atk[0])[0]) && !!wmpRun(inc);
  // 放到攻擊車上就算接到火場
  wmLand(inc, last, q);
  o['放到攻擊車上就接上'] = last.to.t === 'fire' && last.to.id === atk[0].id && /攻擊車/.test(WMU.note);
  o['要執行才算'] = wmAtkState(inc).lv === 1 && wmpRun(inc) === '';
  run(120);
  o['執行後有水'] = wmAtkState(inc).lv === 3 && wspSupply(inc) > 0;
  return { o, n, far };
})()`);
check(
  '207. 水源部署圖：水帶貼著彎路，看得出有沒有接到攻擊車，放到攻擊車上就算接到火場',
  Object.values(r.o).every(Boolean),
  r,
);
