// 水源部署圖說的話要跟現場一致：攻擊車停遠一點也接得上、沒水不亮綠燈、執行前先說水量與斷水、水線從哪台車出去
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 6 }).run(`(() => {
  S.spawn = 9e9;
  const o = {};
  let inc = null;
  for (let i = 0; i < 1500 && !inc; i++) {
    const v = spawnK({ k: 'mfire' }), s = wspSrc(v);
    if (/^hyd/.test(s.kind) && !v.relay && !wspFate(v, s) && wmpRoute(v, s.at).length > 5) inc = v;
    else { release(v, 0); S.inc.length = 0; }
  }
  inc.rev = 1;
  const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 5);
  for (const u of us) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = inc.ax; u.y = inc.ay; }
  reindex();
  const W = wmpOf(inc), run = (sec) => { for (let t = 0; t < sec * 20; t++) { inc.work = 0; inc.left = 9e3; inc.wrap = 0; step(0.05); S.spawn = 9e9; } };
  o['還沒接水不亮綠燈'] = !inc.hooked && !wspCardHTML(inc, 0, 0, 'map').includes('供水正常');
  run(60);
  o['有水才寫正常'] = inc.hooked === 1 && wspCardHTML(inc, 0, 0, 'map').includes('供水正常');
  wmpMirror(inc);
  Object.assign(WMU, { on: true, id: inc.id, box: wmpBox(inc) });

  // 攻擊車停在路上離火場三格的地方
  const path = wmpRoute(inc, wspSrc(inc).at), c = path.at(-3), far = wmAtk(inc).at(-1);
  far.x = c[0]; far.y = c[1]; far.ox = far.oy = 0;
  const l = W.lines.at(-1), cut = l.cells.findIndex((v) => wmpSameC(v, c));
  l.to = null; l.cells.length = l.off.length = cut + 1;
  wmLand(inc, l, wmAt(inc, far));
  o['停遠的攻擊車也接得上'] = l.to.t === 'fire' && l.to.id === far.id && wmAtk(inc)[0] === far && wmAtkState(inc).u === far;

  // 執行前先說水量與斷水，而且不改到現場
  const before = JSON.stringify([inc.wsp, inc.wmp, inc.hooked, inc.hook]), p = wmpPreview(inc), say = wmpPreviewSay(inc);
  o['預估不動到現場'] = JSON.stringify([inc.wsp, inc.wmp, inc.hooked, inc.hook]) === before;
  o['說得出會斷水'] = p.cut > 0 && /斷水約/.test(say.t) && /L\\/min/.test(say.t);
  wmpRun(inc);
  const T = inc.wmp.T;
  o['斷水時間相符'] = !inc.hooked && Math.abs(T - p.cut) < 1e-6;
  run(T + 5);
  o['水量相符'] = inc.hooked === 1 && Math.abs(wspSupply(inc) - p.q) < 1;

  // 消防栓故障：寫沒有水
  const s0 = wspSrc(inc);
  Object.assign(s0, { flt: 'dry', chk: 1 });
  o['故障寫沒有水'] = wmAtkState(inc).lv === 4 && /⚠/.test(wmAtkHTML(inc)) && /沒有水/.test(wmAtkHTML(inc));
  s0.flt = '';

  // 水線從攻擊車出去；沒有拉水線的車是待命
  tacInit(inc);
  const B = inc.tac, sup = [...wmOnLine(W)].find((id) => id), q = B.sq.find((v) => v.ty !== 'ladder');
  for (const v of B.sq) v.line = 0;
  Object.assign(q, { line: 1, lu: sup, pf: 1, src: 'pump', burst: 0 });
  WMV.c = 80;
  const out = [...wmAtkOut(inc).keys()];
  o['只有出水的車畫水線'] = out.length === 1 && out[0] === wmAtk(inc)[0];
  o['其他車寫待命'] = /^待命/.test(wmAtkTag(inc, wmAtk(inc)[1])[0]);

  // 沒有水線的原因
  Object.assign(q, { line: 0, task: 'attack', hl: 0 });
  o['手上沒水線'] = !tacHandLine(B, q) || /手上還沒有水線/.test(tacNoLineWhy(B, q, 2));
  q.hl = 1;
  o['線用完才說用完'] = !/已用完/.test(tacNoLineWhy(B, q, 2)) && /沒有水/.test(tacNoLineWhy(B, q, 0));
  return o;
})()`);
check('208. 水源部署圖寫的跟現場一致：攻擊車、燈號、執行前預估、出水的車', Object.values(r).every(Boolean), r);
