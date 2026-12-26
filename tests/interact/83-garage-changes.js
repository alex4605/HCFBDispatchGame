// 改裝中心：變更清單、沒套用就離開要再按一次、復原、只換位置免費、批次換低要再按一次；四樓改建要再按一次
'use strict';
const { check, createAppSandbox } = require('./harness');

const g = createAppSandbox({ seed: 9 }).run(`(() => {
  const o = {};
  const u = S.units.find((x) => x.code === '11' && x.st === 'idle' && !x.vol);
  if (!u.cfg) vehInitUnit(u, false, !!u.cafs);
  garageOpen({ mode: 'unit', unitId: u.id });
  GAR.mode = 'unit'; GAR.unitId = u.id; garageLoadDraft();
  o.clean = !garageDirty() && garageChanges('11', garageBase(u), GAR.draft).length === 0;
  const c0 = GAR.draft.body.chassis;
  GAR.draft.body.chassis = c0 === 3 ? 2 : 3;
  const L = garageChanges('11', garageBase(u), GAR.draft);
  o.one = L.length === 1 && L[0].n === '底盤' && L[0].down === (c0 === 3);
  // 第一次先擋下，同一個目的地再按才放行；換別的目的地重新提醒
  o.hold = garageHold('a') === true && garageHold('b') === true && garageHold('b') === false;
  garageRevert();
  o.revert = GAR.draft.body.chassis === c0 && garageHold('a') === false;
  // 只動位置：免費，不進廠
  const m0 = S.money, G = vehGrid('11', GAR.draft.body), it = GAR.draft.items[GAR.draft.items.length - 1], x0 = it.x, y0 = it.y;
  let ok = false;
  for (let i = 0; i < G.w * G.h && !ok; i++) {
    it.x = i % G.w; it.y = Math.floor(i / G.w);
    ok = (it.x !== x0 || it.y !== y0) && vehEval('11', GAR.draft).valid;
  }
  o.same = garageChanges('11', garageBase(u), GAR.draft).length === 0;
  garageRepack(u);
  o.repack = u.st === 'idle' && S.money === m0 && u.cfg.items.some((z) => z.slot === it.slot && z.x === it.x && z.y === it.y) && !garageDirty();
  garageClose();
  return o;
})()`);
check('241. 改裝中心：變更清單、離開前提醒、復原、只換位置免費', Object.values(g).every(Boolean), g);

const s = createAppSandbox({ seed: 9 }).run(`(() => {
  const o = {};
  S.money = 60000;
  // 不替玩家先選地點；開工後不會接著選下一個
  NEWST.n = ''; o.none = newStSel() === -1;
  const c = stnCands(), n0 = SPOT[c[0]].n;
  newStPick(n0, true); handleHqClick({ nssize: 'S' }); handleHqClick({ newst: '1' });
  const m = S.money; handleHqClick({ newst: '1' });
  o.once = S.money === m && S.stnWip.length === 1;
  // 已有設施時改建要按兩次
  const si = [...Array(S.nst).keys()].find((i) => stnFacOpen(i));
  selStn = si; sel = null;
  drawStnView = () => {};
  handleHqClick({ stnfac: 'hall' });
  const x = S.stnX[si]; x.w = null; x.fac = 'hall';
  const m1 = S.money;
  handleHqClick({ stnfac: 'brig' }); o.arm = S.money === m1;
  const k2 = Object.keys(STN_FAC).find((k) => k !== 'hall' && k !== 'brig');
  handleHqClick({ stnfac: k2 }); o.arm2 = S.money === m1;
  handleHqClick({ stnfac: k2 }); o.go = S.money < m1;
  return o;
})()`);
check('242. 新分隊：先選地點、連按不會多蓋一間、四樓改建要再按一次', Object.values(s).every(Boolean), s);
