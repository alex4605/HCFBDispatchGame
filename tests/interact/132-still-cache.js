// 不動的圖塊只畫一次、內容或場次變了就重畫；手機收起來的面板不更新頁面，打開或離開戰術時補上
'use strict';
const { check, createAppSandbox } = require('./harness');

const o = createAppSandbox({ seed: 5, width: 412, height: 780 }).run(`(() => {
  const o = {};
  S.spawn = S.dspawn = 9e9;
  S.inc.length = 0;
  const inc = spawn({ k: 'hifire' });
  inc.rev = 1;
  sendLv(inc, 2);
  reindex();
  for (let i = 0; i < 6000 && !tacOK(inc); i++) step(0.1);
  sel = inc.id;
  tacOpen(inc);
  const B = inc.tac;

  // 圖塊：前兩格照畫（第二格順便存起來），之後只貼圖
  const m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  tctx.getTransform = () => ({ ...m });
  tctx.canvas = tcv;
  tctx.globalAlpha = 1;
  let n = 0;
  const go = (sub, k = 1) => {
    n = 0;
    for (let i = 0; i < k; i++) {
      tacSpriteFrame(B);
      tacSprite(tctx, 'x', sub, [10, 10, 60, 40], () => n++);
    }
    return n;
  };
  o.once = go('a', 6) === 2;
  o.change = go('b', 6) === 2;
  // 鏡頭挪整數像素：沿用存好的圖；挪了零頭或比例變了才重畫
  m.e = 5;
  o.pan = go('b', 6) === 0;
  m.e = 5.5;
  o.move = go('b', 6) === 2;
  m.a = m.d = 1.5;
  o.zoom = go('b', 6) === 2;
  m.a = m.d = 1;
  // 整層也一樣：移動中多存一圈，挪出那一圈才重存
  tcv.width = 800;
  tcv.height = 1600;
  TAC.vr = { x: 0, y: 0, w: 800, h: 1600 };
  let w = 0;
  const pan = (k, d) => {
    w = 0;
    for (let i = 0; i < k; i++) {
      m.e += d;
      tacStill(tctx, 'x', 's', () => w++);
    }
    return w;
  };
  pan(3, 1);
  o.layer = pan(20, 3) === 0;
  o.layerOut = pan(3, 200) > 0;
  m.e = 5.5;
  go('b', 3);
  tctx.globalAlpha = 0.5;
  o.alpha = go('b', 3) === 3;
  tctx.globalAlpha = 1;
  tacSpriteFrame({});
  o.scene = go('b', 1) === 1;
  for (let i = 0; i < TAC_SPR_KEEP + 120; i++) tacSpriteFrame(B);
  o.sweep = TAC_SPR.size === 0;
  delete tctx.getTransform;

  // 醫院路線分次算好，之後後送不用一次算完
  for (const h of HOSP) delete h.F;
  hospWarm();
  o.warm1 = HOSP.filter((h) => h.F && h.F[0]).length === 1;
  for (const h of HOSP) hospWarm();
  o.warm = HOSP.every((h) => h.F && h.F[0]);

  // 面板：收著時不更新頁面，但內容仍要算（除污站位置等在這裡第一次決定）
  let side = 0;
  const f0 = tacSideHTML;
  tacSideHTML = (i) => (side++, f0(i));
  TAC.mPane = '';
  tSideH = '';
  tacUI();
  o.closed = tSideH === '' && side === 1 && !tBotH.includes('tb-board-wrap') && !tBotH.includes('tb-cmd-wrap');
  TAC.mPane = 'side';
  tacUI();
  o.side = tSideH.includes('ttabs');
  TAC.mPane = 'board';
  tacUI();
  o.board = tBotH.includes('tb-board-wrap') && !tBotH.includes('tb-cmd-wrap');
  TAC.mPane = 'cmd';
  TAC.cwhy = null;
  tacUI();
  o.cmd = tBotH.includes('data-tord') && !tBotH.includes('tb-board-wrap');
  TAC.mPane = '';
  TAC.cwhy = null;
  tacUI();
  o.why = !!TAC.cwhy;

  // 戰術畫面蓋著時案件列表與詳情欄不更新，離開後下一格補上
  rh = dh = '';
  ui(true);
  o.under = rh === '' && dh === '';
  uiT = 0;
  tacClose();
  o.back = uiT > 0.28;
  ui();
  o.list = rh.includes('data-sel') && dh !== '';
  return o;
})()`);

check('圖塊：內容不變只畫一次，內容、鏡頭或場次變了就重畫', o.once && o.change && o.move && o.scene, o);
check('移動鏡頭：挪整數像素沿用存好的圖，比例變了或移出範圍才重畫', o.pan && o.zoom && o.layer && o.layerOut, o);
check('醫院路線一次只算一家，輪過一遍就全部算好', o.warm1 && o.warm, o);
check('圖塊：半透明時照常畫，太久沒用到會丟掉', o.alpha && o.sweep, o);
check('手機收起來的戰術面板不更新頁面，打開就是最新的', o.closed && o.side && o.board && o.cmd && o.why, o);
check('戰術畫面蓋著時不更新案件列表，離開就補上', o.under && o.back && o.list, o);
