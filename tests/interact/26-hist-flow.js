// 歷史性案件的新流程：先進戰術板、發現第二處現場、玩家自己宣告；婉拒借用的空間不能設站；志工在指揮站指派
'use strict';
const { check, createAppSandbox } = require('./harness');

const TRAIN10 = `
  GUIDE.off = true; trainSkip(); trainStart(10);
  const inc = S.inc.find((i) => i.id === TRAIN.inc);
  for (let t = 0; t < 600 && !TAC.open; t++) { step(0.05); trainStep(); }`;

const flow = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};${TRAIN10}
  o.plain = !inc.hist && tacSecKnownN(inc) === 1 && tacSecTabsHTML(inc) === '' && !tacSideHTML(inc).includes('data-thlv');
  // 沒發現之前切不過去
  tacSecSwitch(inc, 1);
  o.noSwitch = (inc.tacA || 0) === 0;
  o.oneSide = tacSecRaw(inc).filter((u) => u.st === 'work').every((u) => u.tsec === 0);
  for (let t = 0; t < 1200 && tacSecKnownN(inc) < 2; t++) { step(0.05); trainStep(); }
  o.found = tacSecKnownN(inc) === 2 && !inc.hist && tacSecTabsHTML(inc).includes('data-tsec="1"') && !tacSecTabsHTML(inc).includes('data-thov');
  o.offer = tacSideHTML(inc).includes('data-thlv') && tacSideHTML(inc).includes('data-thsplit');
  const before = tacSecRaw(inc).filter((u) => u.tsec === 1).length;
  o.split = tacSecSplit(inc) > 0 && tacSecRaw(inc).filter((u) => u.tsec === 1).length > before && tacSecRaw(inc).some((u) => u.tsec === 0);
  o.decl = tacHistDeclare(inc) && !!inc.hist && tacSecTabsHTML(inc).includes('data-thov') && !tacHistReady(inc);
  o.mine = tacHistCmdOf(inc, inc.tacS[0]) === 'player' && tacHistCmdOf(inc, inc.tacS[1]) === 'ai';
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('74. 歷史性案件從戰術板開始：發現第二處現場才有頁籤與宣告按鈕，可分一半人車過去，宣告後才有總覽', flow.ok, flow);

const spaces = [1, 2, 3, 4, 5, 6].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    const bad = [];${TRAIN10}
    tacHistDeclare(inc, true);
    const sps = inc.hist.map.spaces;
    for (const s of sps) {
      const no = histSvFail(inc.id, s);
      if (no && s.stations.length) bad.push(s.name + '婉拒卻有設施');
      if (no && (s.ty === 'underpass' || s.ty === 'overpass')) bad.push('橋下被婉拒');
    }
    const shops = sps.filter((s) => s.ty === 'shop');
    if (new Set(shops.map((s) => s.shop)).size !== shops.length) bad.push('同一種店重複');
    // 洽借失敗：已排定的站點一起取消，之後也放不進去
    const sp = sps.find((s) => s.sv === 0 && s.accepts.length);
    sp.stations = [sp.accepts[0]];
    sp.sv = 3;
    tacHistSvDone(inc, sp, true, false);
    if (sp.stations.length || tacHistPlaceStation(inc, sp.accepts[0], sp.id, true)) bad.push('婉拒後還能設站');
    return { bad, shops: shops.map((s) => s.shop) };
  })()`),
);
const kinds = new Set(spaces.flatMap((r) => r.shops));
check(
  '75. 周邊空間：婉拒借用的地方不會有設施、橋下空地不婉拒、同案商家不重複且各案不同',
  spaces.every((r) => !r.bad.length) && kinds.size >= 2,
  { kinds: [...kinds], bad: spaces.flatMap((r) => r.bad) },
);

const vol = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};${TRAIN10}
  tacHistDeclare(inc, true);
  tacHistAutoPlanMap(inc, true);
  tacHistFinishAll(inc);
  const H = inc.hist;
  H.vol.pool = 4;
  H.view = 'stn';
  H.stnView = 'icp';
  const icp = tacHistStnSideHTML(inc);
  o.mob = tacHistStnBotHTML(inc).includes('data-tmpane="side"'); // 手機也打得開這個面板
  o.panel = icp.includes('data-thvol') && !icp.includes('undefined');
  H.stnView = 'treat';
  o.only = !tacHistStnSideHTML(inc).includes('data-thvol');
  const tr = inc.train;
  inc.train = 0; // 實案才有這張提醒卡（教學關照過關條件走）
  o.next = !!tacHistVolNeed(inc) && tacHistNextSteps(inc).some((s) => s.t.includes('志工') && s.b.includes('icp'));
  inc.train = tr;
  // 說明與目標：按一次開、再按一次收，不會自己彈回去
  // （側欄按鈕按下後已被重畫換掉，不在頁面上；另一個處理函式不能再切一次）
  const h0 = TRAIN.hOpen ? 1 : 0;
  TAC_VIEW_CLICK.trbrief('h', inc, inc.tac);
  UNIT_CLICK.trbrief('h', { isConnected: false, closest: () => null });
  o.toggle = (TRAIN.hOpen ? 1 : 0) === 1 - h0;
  // 作業區部署車輛的收合狀態記在案件上
  const a = tacHistSideHTML(inc).includes('▴ 收合');
  H.view = 'ov'; H.ovTab = 'cmd';
  const d0 = tacHistSideHTML(inc).includes('class="th-dep"');
  TAC_HIST_CLICK.thdep('1', inc, inc.tac);
  o.dep = tacHistSideHTML(inc).includes('class="th-dep"') !== d0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('76. 志工只在指揮站指派且有下一步提醒；說明與目標、部署車輛清單的收合不會自己彈回', vol.ok, vol);
