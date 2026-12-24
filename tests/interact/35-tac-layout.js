// 互動回歸測試 97：戰術版面（小組牌、已選欄、待命小標籤、側欄不重複提醒）
'use strict';

const { check, createAppSandbox } = require('./harness');

const lay97 = createAppSandbox({ seed: 97 }).run(`(() => {
  globalThis.matchMedia = (s) => ({ matches: s.includes('hover:hover'), addEventListener() {} });
  const o = {};
  S.spawn = 1e9;
  let i = null;
  for (let n = 0; n < 20 && !i; n++) i = spawn({ k: 'mfire' });
  sendLv(i, 2);
  for (let n = 0; n < 6000 && !i.rev; n++) step(0.1);
  tacOpen(i);
  for (let n = 0; n < 200; n++) step(0.1);
  const B = i.tac, q = B.sq.find((x) => x.ty === 'pump');
  // 水線與裝備移到滑鼠提示
  o.tip = tacTagHTML(i, B, q, 0).includes('title="' + esc(tacTagTip(B, q)) + '"') && /水線/.test(tacTagTip(B, q));
  // 指令列收合時，看板表頭顯示選了誰、要點什麼目標
  const isMouse = tacBarMouse();
  TAC.sq = q.u; TAC.ms = []; TAC.ord = null; tacBarOpen = false;
  const bar = tacSelBarHTML(i, B);
  o.sel = isMouse && bar.includes(q.cs);
  TAC.ord = 'attack';
  o.ord = tacSelBarHTML(i, B).includes('請點畫面上的目標');
  TAC.ord = null;
  // 每一組在看板上都點得到，且只出現一次
  const cnt = () => B.sq.every((x) => tacBotHTML(i).split('<div class="tmob-dock')[0].split('data-tsq="' + x.u + '"').length === 2);
  o.all = cnt();
  for (const x of B.sq) { x.task = 'idle'; x.f = -1; x.refill = 0; x.down = 0; x.prev = null; x.air = 1; x.fat = 0; x.tmv = null; }
  o.idle = cnt() && B.sq.filter((x) => tacCat(x) === 'idle').length > 2 && tacBotHTML(i).includes('mchip');
  // 沒有人員管制板：只提醒一次
  B.st.icp = 1; B.role.safe = 0;
  const side = tacSideHTML(i);
  o.once = tacAcc(B) || side.split('人員管制板').length === 2;
  return { ok: Object.values(o).every(Boolean), o, isMouse, n: B.sq.length, acc: !!tacAcc(B) };
})()`);
check('97. 戰術版面：小組牌細節在提示、已選欄、待命小標籤、每組都點得到、提醒不重複', lay97.ok, lay97);
