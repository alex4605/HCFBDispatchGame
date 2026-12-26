// 新分隊：任選候選地點、大中小規模、工期、車庫上限、四樓設施、存讀檔順序
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const day = (n) => { while (S.day < n) { S.day++; stnBuildDaily(); } };
  S.money = 60000;
  const p0 = Object.fromEntries(SPOT.map((s) => [s.n, s.p.join()])), names = SPOT.map((s) => s.n);
  // 三種規模：越大越貴、工期越長、車位越多
  const Z = ['S', 'M', 'L'].map((z) => STN_SIZES[z]);
  o.scale = ['cap', 'cost', 'days'].every((k) => Z[0][k] < Z[1][k] && Z[1][k] < Z[2][k]);
  // 所有還沒成立的分隊都能選；畫面列得出來，選了會記住
  o.cands = stnCands().length === SPOT.length - NST0;
  newStPick('茂谷', true); handleHqClick({ nssize: 'S' });
  sel = HQ_ID; hqTab = 'mgmt'; UI_FOLD.nsCand = true;
  const h = hqMgmtHTML();
  o.html = stnCands().every((i) => h.includes('data-nspick="' + SPOT[i].n + '"')) && h.includes('興建 茂谷分隊（小型）');
  // 選最後面的茂谷（小型）與中間的鳳翔（大型＋大隊部）同時蓋
  const m0 = S.money;
  handleHqClick({ newst: '1' });
  o.paid = m0 - S.money === STN_SIZES.S.cost && S.nst === NST0;
  handleHqClick({ nspick: '鳳翔' }); handleHqClick({ nssize: 'L' }); handleHqClick({ nsfac: 'brig' });
  const m1 = S.money;
  handleHqClick({ newst: '1' });
  o.paidL = m1 - S.money === STN_SIZES.L.cost + STN_FAC.brig.cost;
  o.wipOut = !stnCands().some((i) => ['茂谷', '鳳翔'].includes(SPOT[i].n)) && hqMgmtHTML().includes('施工中的新分隊');
  o.again = stnStart('茂谷', 'S') !== '';
  // 工期沒到不成立；到期各自成立，位置不變，隊名不重複
  day(STN_SIZES.S.days); o.early = S.nst === NST0;
  day(1 + STN_SIZES.S.days);
  o.small = S.nst === NST0 + 1 && SPOT[NST0].n === '茂谷' && stnSize(NST0) === 'S' && S.units.filter((u) => u.si === NST0 && !u.brig).length === 4;
  day(1 + STN_SIZES.L.days);
  const L = NST0 + 1;
  o.large = S.nst === NST0 + 2 && SPOT[L].n === '鳳翔' && stnFac(L) === 'brig';
  o.pos = SPOT.every((s) => s.p.join() === p0[s.n]) && new Set(SPOT.map((s) => s.n)).size === names.length && SPOT.slice(0, NST0).every((s, i) => s.n === names[i]);
  // 車庫上限：購車、移撥、捐贈都擋
  shopSt = NST0; addU(NST0, '91'); reindex();
  const n0 = stnParkN(NST0), m2 = S.money;
  handleHqClick({ buy: '91' });
  o.full = stnFull(NST0) && stnParkN(NST0) === n0 && S.money === m2 && hqVehGridHTML('rescue').includes('車庫已滿');
  const mv = S.units.find((u) => u.si === 3 && u.code === '91');
  mv.st = 'idle';
  o.mv = /已滿/.test(unitRehomeWhy(mv, NST0)) && !unitRehomeWhy(mv, L);
  S.donations = [{ id: 1, donor: 'x', budget: 9999, fixedSt: null, allowCodes: ['91'], codes: ['91'] }];
  o.don = /已滿/.test(econFinalizeDonation(1, '91', NST0, vehFactoryCfg('91', false)).err || '') && S.donations.length === 1;
  // 大隊部：大隊指揮車進駐、同大隊整裝加快
  const b = S.brigMap[L], mc = S.units.find((u) => u.brig === b);
  o.brig = !!mc && mc.si === L && stnBrigTurn(S.units.find((u) => S.brigMap[u.si] === b)) < 1 && stnBrigTurn(S.units.find((u) => S.brigMap[u.si] && S.brigMap[u.si] !== b)) === 1;
  // 只有大型的一般分隊能選設施；特搜、機場、港務、成德四樓是自己的
  const at = (n) => SPOT.findIndex((s) => s.n === n);
  o.own = ['特一', '機場', '港務一', '成德'].every((n) => stnSize(at(n)) === 'L' && !stnFacOpen(at(n)) && stnKindTop(stnKind(at(n)))) && !stnFacOpen(NST0) && stnFacOpen(at('苓和'));
  // 開局分隊的車都放得下
  o.fit = SPOT.slice(0, NST0).every((s, i) => stnParkN(i) <= stnSlots(i));
  // 四樓設施：完工才生效；各設施都有作用
  const c0 = certCap();
  // 測試殼的畫布沒有座標變換，重繪時略過平面圖
  const dv = drawStnView;
  drawStnView = () => {};
  sel = null; selStn = at('苓和'); handleHqClick({ stnfac: 'hall' });
  drawStnView = dv;
  o.hall0 = certCap() === c0 && stnTopRoom(selStn)[0].includes('施工中');
  day(S.day + STN_FAC.hall.days);
  o.hall = certCap() === c0 + 4;
  const X = S.stnX[at('苓和')], fx = {};
  const val = { vol: () => -civTrainCost(CIV_TRAIN[0], 'urban'), psy: () => { emsXEnsure().stress = 50; emsXDaily(); return -S.emsX.stress; }, edu: () => fiMedX(), emsed: () => emsSkillRate(50) };
  for (const k in val) { X.fac = ''; const a = val[k](); X.fac = k; fx[k] = val[k]() > a; }
  o.fx = Object.values(fx).every(Boolean);
  X.fac = 'hall';
  // 平面圖：每種四樓都畫得出來，畫圖不改狀態
  const s0 = JSON.stringify([S.stnX, S.money, RNG_ST]), cv = document.createElement('canvas'), g = cv.getContext('2d');
  for (const k of Object.keys(STN_FAC)) STN_FAC_DRAW[k](g, { x: 6, y: 520, w: 280, h: 64 }, { t: 1, life: { hr: 10, mode: 'day' }, lead: null });
  o.pure = JSON.stringify([S.stnX, S.money, RNG_ST]) === s0 && stnTopEmpty(L) === false;
  // 存讀檔：順序、規模、設施、施工中的都還在，車還在原本的分隊
  stnStart('永泰', 'M');
  const car = S.units.filter((u) => u.si >= NST0).map((u) => u.si + u.cs).sort().join(), snap = saveSnapshot();
  o.load = saveApply(JSON.parse(JSON.stringify(snap))) === '';
  o.ord = SPOT[NST0].n === '茂谷' && SPOT[L].n === '鳳翔' && SPOT[L].p.join() === p0['鳳翔'] && S.units.filter((u) => u.si >= NST0).map((u) => u.si + u.cs).sort().join() === car;
  o.keep = stnSize(NST0) === 'S' && stnFac(L) === 'brig' && stnWips()[0].n === '永泰' && certCap() >= CERT_CAP_BASE + 4;
  day(S.day + STN_SIZES.M.days);
  o.after = SPOT[S.nst - 1].n === '永泰';
  // 舊存檔：沒有規模與順序紀錄；車多的分隊視為大型
  const old = saveSnapshot();
  delete old.s.stnX; delete old.s.stnOrd; delete old.s.stnWip;
  for (let i = 0; i < 6; i++) old.units.push({ ...old.units.find((u) => u.si === 3), id: 90000 + i });
  o.old = saveApply(old) === '' && SPOT[NST0].n === names[NST0] && stnSize(3) === 'L' && stnSize(4) === 'M' && S.nst === NST0 + 3;
  return o;
})()`);
check(
  '231. 新分隊：任選候選地點、大中小規模與工期、車庫上限、四樓設施各有作用、存讀檔順序不變、舊存檔可讀',
  Object.values(r).every((v) => v === true),
  r,
);
