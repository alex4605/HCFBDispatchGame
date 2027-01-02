// 打開戰術畫面時已經在場的車與人直接在定位，不重播駛入與下車；看著畫面時才到的照樣駛入
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, ids = Object.keys(QUICK), mem = (B) => B.sq.some((q) => [0, 1, 2].some((i) => {
      const m = tacGearing(B, q) && tacGearMember(B, q, i, 3, 5, S.t, [500, 340]);
      return m && (m.hide || m.step);
    }));
  // 第一格就在定位：車停妥、沒有人還在車上或從車門走過來；警車停在車位、巡防艇在外海定位
  const look = () => {
    const B = TAC.B, bad = [];
    tW = 1000; tH = 700;
    drawTac();
    if (Object.values(TAC.tv || {}).some((v) => v.ar < 1)) bad.push('車');
    if (mem(B)) bad.push('人');
    const pk = () => (B.rtf ? B.rtf.pol.map((p) => [p.pkx, p.pky]) : []), a = JSON.stringify(pk());
    drawTac(); drawTac();
    if (JSON.stringify(pk()) !== a) bad.push('警車');
    return bad.length ? bad : true;
  };
  for (const id of ids) {
    quickStart(id, 5);
    const inc = findInc(TAC.id), a = look();
    S.side = ''; // 離開戰術畫面不結束這一場
    for (let i = 0; i < 80; i++) step(0.1);
    const n = TAC.B.sq.length;
    tacClose();
    for (let i = 0; i < 10; i++) step(0.1);
    if (!S.inc.includes(inc) || inc.wrap) { o[id] = a; continue; }
    tacOpen(inc);
    const b = look();
    o[id] = (a === true && b === true && n > 0) || [a, b, n];
  }
  // 看著畫面時到的車照樣駛入、下車
  quickStart('apt', 5);
  const inc = findInc(TAC.id), had = new Set(TAC.here.keys());
  let slide = 0, out = 0;
  for (let i = 0; i < 300; i++) {
    step(0.1); drawTac();
    for (const k in TAC.tv) if (!had.has(+k) && TAC.tv[k].ar < 1) slide++;
    if (mem(TAC.B)) out++;
  }
  o.watch = (slide > 0 && out > 0) || [slide, out];
  return o;
})()`);
check(
  '690. 打開戰術畫面時在場的車與人直接在定位（每一種快速戰術、離開再回來），看著時才到的照樣駛入',
  Object.values(r).every((v) => v === true),
  r,
);
