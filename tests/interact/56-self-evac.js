// 能自行逃生的民眾：出口暢通就自己下樓，走不了的人才留在原地待救
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = { n: 0, bad: [], esc: 0, call: 0 };
  // 固定場面：六層公寓、三樓起火；火勢不推進，由測試擺煙
  const mk = () => {
    for (let i = 0; i < 20; i++) {
      S.inc = [];
      const inc = spawn({ k: 'hifire', ov: { pm: { tv: { f: [6, 6], b: 0, bfN: 0, ofF: 2, vic: [0, 0] } } } });
      if (!inc || inc.k !== 'hifire') continue;
      inc.rev = 1; tacInit(inc);
      const B = inc.tac;
      B.sq = []; B.ladders = []; B.sbar = null; B.roofV = 0;
      for (const x of B.cells) { x.s = 0; x.h = 0; x.gh = 0; x.vic = 0; x.bedv = 0; x.why = ''; x.vgo = 0; }
      B.peak = 1;
      return [inc, B];
    }
  };
  const room = (B) => B.L.N.find((n) => n.ty === 'room' && !n.court && n.wins && n.wins.length).c;
  const civ = (B, why) => { const c = { id: 'a', f: 4, c: room(B), state: 'alert', hp: 1, waitT: 1, moveT: 0, targetC: null, atWin: 0, winSide: null, revealed: 0, closedDoor: 0, announced: 0, why }; B.civs = [c]; B.vtot = 1; return c; };
  const run = (inc, B, s) => { for (let t = 0; t < s; t += 0.1) { S.t += 0.1; tacMobCivStep(inc, B, 0.1); } };
  const smoke = (B, v) => { for (const x of B.cells) if (x.ty === 'stair') x.s = v; };
  // 樓梯沒有煙：五樓的人自己走下去，不呼救、不算受困
  let [inc, B] = mk(), c = civ(B);
  run(inc, B, 90);
  o.leave = c.state === 'rescued' && c.self === 1 && !c.announced && B.vtot === 0 && B.esc === 1 && tacMobCivLeft(B) === 0;
  // 樓梯都是煙：關門、臨窗呼救；煙散了就自己下樓
  [inc, B] = mk(); c = civ(B); smoke(B, 0.6);
  run(inc, B, 90);
  o.smoke = c.state === 'window' && c.announced === 1 && c.f === 4;
  smoke(B, 0);
  run(inc, B, 90);
  o.later = c.state === 'rescued' && B.esc === 1;
  // 走到一半樓下冒煙：停在當層找房間待救，不穿過濃煙
  [inc, B] = mk(); c = civ(B);
  for (let i = 0; i < 900 && !(c.state === 'evac' && c.f === 3); i++) run(inc, B, 0.1);
  for (const x of B.cells) if (x.ty === 'stair' && x.f < 3) x.s = 0.6;
  run(inc, B, 90);
  o.stop = c.f === 3 && c.state === 'window' && c.hp === 1;
  // 行動不便：樓梯暢通也留在原地待救，並說明原因
  [inc, B] = mk(); c = civ(B, 'leg');
  run(inc, B, 90);
  o.leg = c.state === 'window' && inc.log.some((l) => /行動不便/.test(l.s));
  // 雲梯已經伸到窗邊：不要走開
  [inc, B] = mk(); c = civ(B); smoke(B, 0.6); run(inc, B, 90);
  B.sq = [{ f: -1, c: 0, lf: c.f, lc: c.c, ext: 0.5, down: 0 }]; smoke(B, 0); run(inc, B, 30);
  o.ladder = c.state === 'window';
  // 房間裡的受困者：醒著的會離開；熟睡的留著，被煙嗆醒才走；臥床的不走
  [inc, B] = mk(); B.civs = [];
  const x = tacCel(B, 4, room(B)); x.vh = 1;
  x.vic = 2; x.bedv = 1; x.vgo = S.t + 5; B.vtot = 2;
  run(inc, B, 90);
  o.vic = x.vic === 1 && x.bedv === 1 && B.vtot === 1 && B.esc === 1;
  x.vic = 1; x.bedv = 0; x.vgo = 0; x.why = 'sleep';
  run(inc, B, 60);
  o.sleep = x.vic === 1;
  x.s = 0.3; run(inc, B, 90);
  o.wake = x.vic === 0 && B.vtot === 0;
  // 真的起火的案件：會呼救的人不是走不動，就是當下出口有煙；總人數對得上
  for (const k of ['hifire', 'cook', 'mfire', 'dorm']) for (let i = 0; i < 4; i++) {
    S.inc = [];
    const a = spawn({ k });
    if (!a || !TACK[a.k] || !TACK[a.k].f) continue;
    a.rev = 1; tacInit(a);
    const b = a.tac;
    if (b.out || b.sc || b.hoax) continue;
    o.n++;
    const v0 = b.vtot, seen = new Set();
    for (let t = 0; t < 900; t++) {
      S.t += 0.1; tacFire(a, b, 0.1); tacVicMove(a, b, 0.1); tacMobCivStep(a, b, 0.1);
      for (const v of b.civs) if (v.atWin && !seen.has(v)) { seen.add(v); o.call++; if (!v.why && tacSelfPath(b, v.f, v.c).length) o.bad.push([a.k, v.f, v.c]); }
    }
    if (v0 !== b.vtot + (b.esc || 0)) o.bad.push(['vtot', a.k, v0, b.vtot, b.esc]);
    o.esc += b.esc || 0;
  }
  return o;
})()`);
check(
  '187. 出口沒有煙熱、走得動的民眾自行下樓；樓梯有煙、行動不便、熟睡或臥床的才留在原地待救',
  r.leave && r.smoke && r.later && r.stop && r.leg && r.ladder && r.vic && r.sleep && r.wake && r.n > 8 && !r.bad.length && r.esc > 0, // prettier-ignore
  r,
);
