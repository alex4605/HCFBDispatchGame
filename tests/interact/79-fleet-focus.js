// 現場車輛與水源獨立成按鈕、讓車輛提前離場、側欄「待救的人」與「下一步」
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  titleOpen('quick'); quickStart('apt', 1);
  const inc = findInc(QT.inc), B = inc.tac;
  for (let i = 0; i < 400; i++) step(0.05);
  // 按鈕在側欄最上面；增援清單只在面板裡
  const side = tacSideHTML(inc), dock = tacBotHTML(inc);
  o.btn = [side, dock].every((h) => h.includes('data-tmpane="fleet"') && h.includes('data-wmap="'));
  o.out = !side.includes('data-treq="pump"') && !side.includes('在路上與離開現場的');
  TAC.mPane = 'fleet'; TAC.flTab = 'car';
  const car = tacFleetHTML(inc); TAC.flTab = 'call';
  o.in = car.includes('data-tfoff') && tacFleetHTML(inc).includes('data-treq="pump"');
  TAC.mPane = '';
  // 還在路上的直接返隊
  const go = S.units.find((u) => u.inc === inc.id && u.st === 'go');
  o.go = tacFleetLeave(inc, go) && go.inc === null;
  // 在室內的先撤出再離場；收隊中可以改成留下
  const q = B.sq.find((x) => x.f >= 0), u = findUnit(q.u);
  tacFleetLeave(inc, u); tacFleetStay(inc, u);
  o.stay = !q.lv && u.inc === inc.id;
  tacFleetLeave(inc, u);
  o.wait = u.inc === inc.id;
  let n = 0, inside = 0;
  for (; n < 2400 && u.inc === inc.id; n++) { inside = q.f >= 0 ? 1 : 0; step(0.05); }
  step(0.05);
  o.left = u.inc === null && !inside && !B.sq.includes(q);
  // 正在供水的要按第二次；最後一台不能走
  const w = onScene(inc).find((x) => wmpChainAt(inc, x) >= 0 && !tacFleetNo(inc, x));
  tacFleetPress(inc, w);
  const wq = tacFleetSq(inc, w);
  o.arm = !wq.lv; tacFleetPress(inc, w); o.arm = o.arm && !!wq.lv;
  const keep = onScene(inc).filter((x) => x.st === 'work');
  for (const x of keep) { const s = tacFleetSq(inc, x); if (x === keep[0]) continue; if (s) s.lv = 1; else x.st = 'tx'; }
  const s0 = tacFleetSq(inc, keep[0]); if (s0) Object.assign(s0, { lv: 0, down: 0 });
  o.last = /只剩這一台/.test(tacFleetNo(inc, keep[0])) || tacFleetNo(inc, keep[0]);
  return o;
})()`);
check(
  '230. 現場車輛：按鈕獨立、增援清單移進面板、途中返隊、室內先撤出才離場、可留下、供水車要再確認、最後一台不能走',
  r.btn && r.out && r.in && r.go && r.stay && r.wait && r.left && r.arm && r.last === true,
  r,
);

const f = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  titleOpen('quick'); quickStart('apt', 5);
  const inc = findInc(QT.inc), B = inc.tac;
  for (let i = 0; i < 500; i++) step(0.05);
  const at = (x) => x.f + ':' + x.c, L = tacFocusList(B);
  // 還沒找到的人不列出來
  const hid = B.cells.find((x) => x.ty === 'room' && x.srch < 1 && !x.call && !x.rep && !L.some((l) => at(l) === at(x)));
  hid.vic = 1; hid.vh = 1;
  o.hide = !tacFocusList(B).some((l) => at(l) === at(hid));
  hid.srch = 1;
  o.show = tacFocusList(B).some((l) => at(l) === at(hid)) && tacSideHTML(inc).includes('data-tsee="' + at(hid) + '"');
  tacFocusSee(inc, B, hid.f, hid.c);
  o.see = TAC.vf === hid.f && TAC.see.c === hid.c;
  // 派人：選了能去的小組就派他
  const q = B.sq.find((x) => !tacCan(B, x, 'search', hid.f, hid.c) && x.task !== 'station');
  TAC.sq = q.u; TAC.ms = [];
  tacFocusSend(inc, B, hid.f, hid.c);
  o.send = q.tf === hid.f && q.tc === hid.c && tacFocusBy(B, hid.f, hid.c) === q;
  o.next = tacSideHTML(inc).includes('下一步');
  // 沒開指揮站：看得到怎麼開；開了又有管制板就不再提醒
  B.st = {}; B.role = {}; B._teleBoard = 0;
  o.icp = tacIcpHTML(inc, B, true).includes('還沒有指揮站');
  B.st.icp = { u: 0 };
  o.role = tacIcpHTML(inc, B, true).includes('data-trole="safety"') && !tacIcpHTML(inc, B, false);
  return o;
})()`);
check(
  '231. 側欄：待救的人列出位置與派人、還沒找到的不洩漏、點位置切樓層、下一步與開指揮站的按鈕',
  Object.values(f).every(Boolean),
  f,
);

const b = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, n = (h, k) => h.split(k).length - 1;
  titleOpen('quick'); quickStart('apt', 1);
  let inc = findInc(QT.inc), B = inc.tac;
  for (let i = 0; i < 400; i++) step(0.05);
  // 同一個功能在畫面上只有一顆：水源、工具、叫救護車
  TAC.tab = 'wt'; const wt = tacSideHTML(inc);
  o.water = n(wt, 'data-wmap="') === 1;
  TAC.tab = 'ov'; o.tools = !tacTopHTML(inc).includes('⋯') && n(tacBotHTML(inc), 'data-tmpane="tools"') === 1;
  B.pts = []; o.amb = !tacTabIcs(inc, B).includes('data-treq="amb"');
  // 到頂樓就不能再往上；露天現場沒有樓層鍵
  TAC.vf = B.F; o.top = /data-tfl="1"[^>]*disabled/.test(tacTopHTML(inc));
  TAC.vf = 0; o.low = /data-tfl="-1"[^>]*disabled/.test(tacTopHTML(inc));
  // 按了沒事做也要說為什麼；選屋外的小組也有回應
  for (const q of B.sq) { q.f = -1; q.task = 'idle'; }
  msg = ''; tacCmd('evac'); o.evac = msg.includes('不用撤出');
  msg = ''; tacSel(B, B.sq[0].u); o.sel = msg.includes(B.sq[0].cs);
  tacClose(); titleOpen('quick'); quickStart('rtc', 3);
  inc = findInc(QT.inc); B = inc.tac;
  for (let i = 0; i < 200; i++) step(0.05);
  o.flat = !tacTopHTML(inc).includes('data-tfl=');
  o.road = [tacSideHTML(inc), tacBotHTML(inc)].every((h) => n(h, 'data-troad="1"') === 1) && !tacTopHTML(inc).includes('data-troad');
  return o;
})()`);
check('232. 按鈕不重複、沒作用的不顯示、按了都有回應、道路配置放在外面', Object.values(b).every(Boolean), b);
