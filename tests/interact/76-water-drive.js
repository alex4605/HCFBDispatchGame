// 水源部署圖：車輛換位置要花時間，戰略地圖上看得到同一台車開過去；中繼車沿水帶移動不必重拉；教學練習場照步驟走得完
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 40 }).run(`(() => {
  const o = {};
  globalThis.matchMedia = () => ({ matches: false });
  wmFrame = () => {}; // 測試環境不畫圖
  wmgPractice();
  const a = findInc(WMG.prac), W = wmpOf(a);
  const adv = (sec, dt = 0.05) => { for (let t = 0; t < sec; t += dt) { a.work = 0; a.left = 9e3; step(dt); } };
  adv(20);
  o['練習場不自動接水'] = S.side === 'water' && !a.hooked && !W.lines.length && WMG.on;
  // 照教學：認圖、拉水帶到攻擊車、放中繼車
  wmgNext(a);
  const hyd = wmgHyd(a), path = wmpRoute(a, hyd), v = wmpLay(path, [wmgIdle(a)], '65', 0);
  const one = { ...v.lines.at(-1), from: { t: 'hyd' }, cells: path, off: path.map(() => [0, 0]) };
  W.lines = [one];
  wmgStep(a);
  o['接通就到中繼車那一步'] = /中繼車/.test(WMG_STEP[WMG.i].t);
  const u = wmgIdle(a), mid = one.cells[one.cells.length >> 1], x0 = [u.x + u.ox, u.y + u.oy];
  o['放上水帶'] = wmpPutCar(a, u, ...mid) === '' && wmpSplice(a, u, one) === '';
  wmgStep(a);
  const plan = wmpMovePlan(a, u);
  o['事先說要多久'] = plan.T > 2 && u.x + u.ox === x0[0] && !u.wd;
  o['執行'] = wmpRun(a) === '';
  // 戰略地圖：車還在原地附近，之後慢慢開到圖上的位置，花的時間就是事先說的
  adv(0.05);
  o['不會瞬間移動'] = Math.hypot(u.x + u.ox - x0[0], u.y + u.oy - x0[1]) < 0.3 && !!u.wd && u.st === 'work';
  adv(plan.T * 0.6);
  const at = [u.x, u.y], goal = W.live.cars[u.id];
  o['走在半路'] = Math.hypot(at[0] - x0[0], at[1] - x0[1]) > 0.5 && Math.hypot(at[0] - goal[0], at[1] - goal[1]) > 0.5 && !a.hooked;
  o['圖上畫的是實際位置'] = wmAt(a, u).join() === at.join();
  adv(plan.T * 0.4 + 0.2);
  o['準時停好'] = !u.wd && Math.hypot(u.x + u.ox - goal[0], u.y + u.oy - goal[1]) < 0.01 && Number.isInteger(u.x);
  adv(W.T + 5);
  o['停好才有水'] = a.hooked === 1 && inflowOf(a) > 0;

  // 再換位置：沿著水帶移動，水帶自己重新分段；要先拆水帶，比較久
  const c = W.lines[0].cells, to = c[Math.max(1, c.length - 3)], n = W.lines.length;
  wmpPutCar(a, u, ...to);
  const p2 = wmpMovePlan(a, u);
  o['沿水帶移動不斷開'] = W.lines.length === n && !!wmpWalk(a).c && wmpEdited(W);
  o['要先拆水帶'] = p2.why.includes('要先拆水帶');
  wmpRun(a);
  adv(W.T + 5);
  o['重新接好'] = a.hooked === 1 && !u.wd;

  // 交回自動：車開回原本的位置
  wspAutoBack(a, wspOf(a)); wspOf(a).auto = true;
  adv(40);
  o['回到原位'] = !u.wd && Math.hypot(u.x + u.ox - x0[0], u.y + u.oy - x0[1]) < 0.01;
  // 移到一半離開現場：回到整數格再走
  wmpPutCar(a, u, ...mid);
  u.wx0 = [Math.round(x0[0]), Math.round(x0[1]), 0, 0, 0];
  u.wd = { to: mid, path: [x0, mid], L: 3, t: 1, T: 5, home: 0, own: 1 };
  u.x += 0.37;
  unpark(u);
  o['離場不留半格'] = Number.isInteger(u.x) && Number.isInteger(u.y) && !u.wd && !u.wx0;
  wmClose();
  o['關圖回選單'] = !WMG.prac && TITLE.on && TITLE.v === 'quick';
  return o;
})()`);
check(
  '225. 水源部署圖換位置要花時間、戰略地圖同步、停好才有水，中繼車沿水帶移動不斷開，教學練習場走得完',
  Object.values(r).every(Boolean),
  r,
);
