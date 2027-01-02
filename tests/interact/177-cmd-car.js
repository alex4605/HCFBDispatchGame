// 指揮車俯視圖：廂型車與休旅車兩種車體；只有外觀，不影響車長、不動遊戲狀態
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, st = JSON.stringify(S), r0 = RNG_ST, g = $('tcv').getContext('2d'), ids = Array.from({ length: 60 }, (_, i) => i + 1);
  const n = ids.filter((id) => tacCmdKind({ id }) === 'suv').length;
  o.both = n > 15 && n < 45;
  o.fixed = ids.every((id) => tacCmdKind({ id, si: 1 }) === tacCmdKind({ id, si: 9 }));
  // 圖鑑、指揮站圖示沒有編號，用廂型車
  o.icon = tacCmdKind({ code: '41', id: -1 }) === 'van' && tacCmdKind(null) === 'van';
  // 兩種都有車鼻；休旅車的引擎蓋較長、車頂較窄，車頭燈照得到它的車頂
  const suv = ids.find((id) => tacCmdKind({ id }) === 'suv'), van = ids.find((id) => tacCmdKind({ id }) === 'van'),
    a = tacCmdGeo({ id: suv }, 100), b = tacCmdGeo({ id: van }, 100);
  o.shape = b.noseL > 12 && a.noseL > b.noseL && a.rw < b.rw;
  o.high = skyVehH({ code: '41', id: suv }) === 0 && skyVehH({ code: '41', id: van }) === 1;
  // 車長不變；行動指揮車仍是大車的畫法
  o.dim = tacVehDim('41', 10, 0, { id: suv }, true).join() === tacVehDim('41', 10, 0, { id: van }, true).join();
  let cmd = 0;
  const f0 = tacVehCmd;
  tacVehCmd = (...q) => { cmd++; return f0(...q); };
  const draw = (code, id, lv, W, vs) => tacVeh(g, { code, id, si: id, cs: '測試' + code, st: 'work', vstats: { chassisLv: lv, ...vs }, cfg: { body: { chassis: lv }, items: [] } }, 1, W * 2.75, W, 0);
  draw('指', 3, 1, 27, {});
  o.mcv = cmd === 0;
  for (const id of [suv, van]) for (const lv of [0, 1, 2, 3]) for (const W of [6, 27])
    for (const vs of [{}, { satcom: 1, repeater: 1 }, { hasAuxGen: 1, strobe: 1 }]) draw('41', id, lv, W, vs);
  tacVehCmd = f0;
  o.drawn = cmd >= 48;
  o.pure = JSON.stringify(S) === st && RNG_ST === r0;
  return o;
})()`);
check('656. 指揮車俯視圖：廂型車與休旅車兩種車體，只改外觀', Object.values(r).every(Boolean), r);
