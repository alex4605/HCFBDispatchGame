// 岸邊建築火警：災點旁邊就是海的建築火警，海巡巡防艇可以從海上射水（B.shore，與船舶火警共用 tacSea 的欄位）
// 射水方式與效果在 tac-ship-cg.js、艇的行動在 tac-sea-boat.js；這裡只有「建築」才有的部分
'use strict';

/** 建立岸邊狀態：靠海的那一側改成海面；由 tacSite 呼叫 @param {any} inc @param {any} B @param {any} sd */
function tacShoreSite(inc, B, sd) {
  if (inc.train || !KIND_SET.shoreFire.has(inc.k)) return;
  const wet = TAC_SIDES.filter((s) => !sd[s].road && seaCell(inc.x + TAC_SDV[s][0], inc.y + TAC_SDV[s][1])),
    sea = wet[0];
  if (!sea) return;
  for (const s of wet) sd[s].nm = '海面';
  // 站點不要擺到海上：碰到海、又沒有路延伸過去的轉角不用
  B.L.wetC = ['nw', 'ne', 'sw', 'se'].filter(
    (k) => wet.some((s) => k.includes(s)) && !TAC_SIDES.some((s) => sd[s].road && k.includes(s)),
  );
  B.shore = { sea, quay: SHIP_OPP[sea], wt: 0, cg: { m: 'hold', by: '', here: 0, u: 0, sec: 'auto', nr: 0 } };
}
/** 巡防艇就位：說出看得到的情況，並問要不要射水 @param {any} inc @param {any} B */
function tacShoreArrive(inc, B) {
  const c = B.shore.cg,
    h = tacSeaHot(B);
  c.ask = inc.cgaM || !tacShipLit(B) ? 0 : SHIP_CG_ASK * (syncVal('cga') < SEA_TRUST.lo ? 0.55 : 1);
  radio(
    inc,
    '海巡',
    '巡防艇在' +
      TAC_SDN[B.shore.sea] +
      '側海面就位，' +
      (h ? '看得到靠海的窗口有火，位置在' + tacSeaSecN(B)[tacSeaSecOf(B, h.c)] + '。' : '靠海這一面還沒看到火。') +
      (c.ask ? '要不要從海上射水，請指示。' : ''),
  );
  tacEvt(inc, B, 'milestone', '海巡巡防艇就位');
  if (c.ask && tacShipCgDecide(inc, B)) c.ask = 40;
}
/** 空間在哪一段 @param {any} B @param {number} c */
const tacSeaSecOf = (B, c) => {
  const u = tacSeaU(B, c);
  return u < -0.33 ? 'a' : u > 0.33 ? 'b' : 'm';
};
/** 每幀 @param {any} inc @param {any} B @param {number} dt */
function tacShoreStep(inc, B, dt) {
  if (!B.shore) return;
  tacShipCg(inc, B, dt);
  // 冷卻外牆時水也打在兩側鄰棟：受熱慢慢退
  const c = B.shore.cg;
  if (c.m === 'cool' && c.jet > 0)
    for (const s of TAC_SIDES)
      if (B.exp[s] > 0 && !B.expL[s] && s !== B.shore.quay) B.exp[s] = Math.max(0, B.exp[s] - dt * 0.012 * c.jet);
}
/** 結案評等：屋內還有人時對火射水 @param {any} B @param {Record<string, number>} sc @param {string[]} notes */
function tacShoreGrade(B, sc, notes) {
  const c = B.shore.cg;
  if (!(c.pushT > 8)) return;
  sc.safe = Math.max(0, sc.safe - Math.min(25, Math.round(c.pushT * 0.4)));
  notes.push('屋內還有人時海巡對火射水 ' + tacRF(c.pushT) + '，煙熱往人員這邊壓：先協調好誰先射水');
}
/** 側欄 @param {any} inc @param {any} B */
function tacShoreHTML(inc, B) {
  if (!B.shore || (tacNoFire(B) && !inc.cga)) return '';
  return '<div class="hd mt">海巡</div>' + tacSeaCgHTML(inc, B);
}
registerTacScenario({
  id: 'shore',
  priority: 20,
  structHTML: tacShoreHTML,
  overlay: (g, G, B, vf, T) => B.shore && tacSeaDraw(g, G, B, vf, T),
  hints: (inc, B, add) => {
    if (!B.shore || !tacShipLit(B)) return;
    const c = B.shore.cg,
      on = tacShipOn(B);
    if (!inc.cga) add(2, '旁邊就是海，可以通報海巡署（118）從海上射水。');
    if (c.here && c.m === 'fire' && on)
      add(0, '海巡正在對火射水，煙熱往屋內人員這邊壓：先改成冷卻外牆，或把人撤出來。');
    if (c.here && c.m === 'hold' && !on && tacSeaHot(B)) add(1, '屋內沒有消防員，靠海那一側在燒，可以請海巡對火射水。');
  },
});
