// 違停：佔車位、擋雲梯車支撐腳、堵巷口；廣播、拖吊、推開三種排除方式；支援分一般與小型幫浦車
'use strict';
const { check, createAppSandbox } = require('./harness');

const PRE = `
  S.spawn = S.dspawn = 9e9;
  const open = (list, mouth) => {
    S.inc.length = 0;
    const inc = spawn({ k: 'hifire' });
    inc.rev = 1;
    sendLv(inc, 2);
    reindex();
    tacInit(inc);
    const B = inc.tac;
    TAC.open = 1; TAC.id = inc.id; B.sop = 0;
    if (mouth) { B.sd[B.arr].road = 1; B.sd[B.arr].big = false; }
    B.ill = list.map((c, i) => ({ id: i + 1, s: B.arr, k: 'car', len: 4.6, wid: 1.8, o: 0, m: 0, dec: 0, h: 0.1, st: 0, gt: 0,
      call: 0, no: 0, tow: 0, tt: 0, keep: [], ...c }));
    return { inc, B };
  };
  const run = (f, n) => { for (let i = 0; i < n && !f(); i++) step(0.1); return !!f(); };
`;

const clear = createAppSandbox({ seed: 5 }).run(`(() => {${PRE}
  const o = {};
  // 車主會來、喊不到車主再拖吊
  let { inc, B } = open([{ h: 0.1 }, { h: 0.99, o: 9 }]);
  o.rep = run(() => B.illR, 6000);
  tacIllClick(inc, B, 'call');
  o.own = run(() => B.ill[0].st, 300) && !B.ill[1].st && B.ill[1].no === 1;
  tacIllClick(inc, B, 'tow');
  o.pol = inc.pol !== POL_ST.none;
  o.tow = run(() => B.ill[1].st, 6000) && inc.pol === POL_ST.here;
  // 幫浦組推得動自小客車，推不動小貨車；推完回到待命
  ({ inc, B } = open([{}, { k: 'truck', o: 9 }]));
  run(() => B.sq.some((q) => q.ty === 'pump' && tacReady(q)), 6000);
  tacIllClick(inc, B, 'push:2');
  o.truck = !B.sq.some((q) => q.task === 'push');
  tacIllClick(inc, B, 'push:1');
  const q = B.sq.find((x) => x.task === 'push');
  o.who = q && q.ty;
  o.push = run(() => B.ill[0].st, 2000) && !!q && q.task === 'idle' && !B.ill[1].st;
  return o;
})()`);
check(
  '485. 違停排除：廣播可能找不到車主、拖吊要等警察、幫浦組推得動汽車但推不動小貨車',
  clear.rep && clear.own && clear.pol && clear.tow && clear.truck && clear.push,
  clear,
);

const block = createAppSandbox({ seed: 5 }).run(`(() => {${PRE}
  const o = {};
  let { inc, B } = open([{}]);
  const s = B.arr, lad = { ty: 'ladder', code: '31' }, pump = { ty: 'pump', code: '11' };
  B.sd[s].big = true;
  o.lad = tacCanSide(B, lad, s);
  o.pump = tacCanSide(B, pump, s);
  o.slot = tacIllHit(B, s, 1, -2, 2) && !tacIllHit(B, s, 1, 12, 20);
  // 平面圖上佔的位置：還在時有，移走就沒有
  let at = [];
  const draw0 = tacIllDraw;
  tacIllDraw = (g, G, i, b) => { at.push(tacIllegal(G, b)); return draw0(g, G, i, b); };
  document.getElementById('tacSide').offsetWidth = 300;
  drawTac();
  B.ill[0].st = 1;
  drawTac();
  tacIllDraw = draw0;
  o.at = at.map((l) => l.length).join() + (at[0] && at[0].every((c) => c.x + c.y + c.len + c.wid + c.ang > 0) ? '' : '壞');
  o.after = tacCanSide(B, lad, s) || (tacIllHit(B, s, 1, -2, 2) ? '還佔著' : '');
  ({ inc, B } = open([{ m: 1, o: 20 }], true));
  o.mouth = ['11', '12', '31', '16', '91'].map((c) => +tacIllOut(B, B.arr, c)).join('');
  B.ill[0].st = 1;
  o.open = +tacIllOut(B, B.arr, '11');
  B.ill[0].st = 0; B.ill[0].dec = 1;
  o.dec = tacIllOn(B).length;
  const R = (k) => TAC_REQ.find((r) => r[0] === k)[2].join();
  o.req = R('pump') + '/' + R('pumpS');
  return o;
})()`);
check(
  '486. 違停影響：佔車位、雲梯車架不起來、巷口只有小車進得去，移走後恢復；幫浦車分一般與小型',
  /支撐腳/.test(block.lad) &&
    !block.pump &&
    block.slot &&
    block.at === '1,0' &&
    !block.after &&
    block.mouth === '11100' &&
    block.open === 0 &&
    block.dec === 0 &&
    block.req === '11,機/16',
  block,
);

// 每一側都被擋住時 SOP 也要自己排除，不能卡著
const auto = createAppSandbox({ seed: 7 }).run(`(() => {${PRE}
  const { inc, B } = open([{ h: 0.99 }]);
  B.ill = TAC_SIDES.filter((s) => B.sd[s].road).map((s, i) => ({ ...B.ill[0], keep: [], id: i + 1, s, k: i ? 'car' : 'truck' }));
  TAC.open = 0; B.sop = 1;
  const ok = run(() => !tacIllOn(B).length, 9000);
  return { ok, n: B.ill.length, left: tacIllOn(B).length, here: S.inc.includes(inc) };
})()`);
check('487. SOP 會自己廣播、請警方拖吊，把違停清掉', auto.ok && auto.n > 0, auto);
