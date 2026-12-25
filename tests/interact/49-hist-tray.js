// 歷史性案件總覽的工具盤：拿起、放下、放錯彈回，站點畫成實物
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const tray = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 9e9;
  tacHistLaunchScenario('gasblast');
  const inc = S.inc.find((i) => i.id === sel);
  sendLv(inc, 3); auto(inc); reindex();
  for (let t = 0; t < 6000 && !(inc.tac && tacHistReady(inc)); t++) {
    step(0.05); S.spawn = 9e9;
    if (!inc.tac && S.units.some((u) => u.inc === inc.id && u.st === 'work')) tacOpen(inc);
  }
  if (!TAC.open) tacOpen(inc);
  tacHistDeclare(inc, true); tacHistOpenOverview(inc); paused = false;
  const H = inc.hist, M = tacHistMapEnsure(inc), o = {}, g = tcv.getContext('2d');
  tacHistDrawOverview(g, 1125, 790, inc, 1);
  const tools = () => TAC.hits.filter((h) => h.t === 'htool');
  o['十個站點都在盤上'] = tools().length === TAC_HIST_STNS.length;
  o['站點與車輛不重疊'] = tools().every((a, i, l) => !i || l[i - 1].x + l[i - 1].w <= a.x) &&
    tools().at(-1).x + tools().at(-1).w < TAC.hits.find((h) => h.t === 'hbal').x;
  o['每一站都有實物圖'] = TAC_HIST_STNS.every((s) => TAC_STN_OBJ[s.k]);
  const c = tools().find((h) => h.k === 'icp'), cx = c.x + 5, cy = c.y + 5;
  // 點一下拿起：時間降到 1:1；再點一次放回
  tacHistPtrDown(inc, cx, cy); tacHistPtrUp(inc, cx, cy); tacPaceTick(0.05);
  o['點一下拿起'] = M.selStn === 'icp' && Math.abs(TAC.spd - 0.1) < 1e-6;
  tacHistPtrDown(inc, cx, cy); tacHistPtrUp(inc, cx, cy); tacPaceTick(0.05);
  o['再點放回'] = !M.selStn && TAC.spd > 0.1;
  const drag = (x, y) => { msg = ''; H.back = null; tacHistPtrDown(inc, cx, cy); tacHistPtrMove(inc, x, y); tacHistPtrUp(inc, x, y); };
  // 放到不收的場地：彈回並說原因
  const no = M.spaces.find((s) => !s.accepts.includes('icp')), G = H._gridGeo, rn = tacHistSpRect(G, no);
  drag(rn.x + 20, rn.y + 20);
  o['放錯彈回'] = !!H.back && H.back.k === 'icp' && msg.includes('不接受');
  const ok = M.spaces.find((s) => s.accepts.includes('icp') && tacHistCanPlace(inc, 'icp', s).ok), r = tacHistSpRect(G, ok);
  drag(r.x + 20, r.y + 20);
  o['放對就預定或進駐'] = !H.back && (ok.stations.includes('icp') || (H.want && H.want.icp.sp === ok.id));
  // 醫療站的床：傷患數就是地圖上看到的
  H.med.queue.push({ id: 901, sev: 'red', hp: 0.4, fromNm: 'A', reg: false, pri: 0, hospIdx: 0 });
  o['醫療站看得到傷患'] = tacHistStnLoad(inc, 'treat') >= 1;
  tacHistDrawOverview(g, 1125, 790, inc, 1);
  // 拿起站點時側欄長度不變：風向與放置提示同一格
  H.ovTab = 'site';
  M.selStn = null; const a = (tacHistTabSite(inc, H).match(/th-wbox/g) || []).length;
  M.selStn = 'air'; const b = (tacHistTabSite(inc, H).match(/th-wbox/g) || []).length;
  o['側欄不跳動'] = a === 1 && b === 1;
  return o;
})()`);
check(
  '166. 工具盤：站點拿得起、放得下，放錯彈回並說原因，拿著時時間 1:1',
  Object.values(tray).every((v) => v === true),
  tray,
);
