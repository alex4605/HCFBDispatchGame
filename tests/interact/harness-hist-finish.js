// 測試殼注入遊戲的函式：立即完成歷史性案件的所有勘查與搭設（harness.js 載入）
'use strict';

const TAC_HIST_FINISH_ALL = `function tacHistFinishAll(inc) {
  if (inc && !inc.hist) tacHistDeclare(inc, true);
  const H = inc && inc.hist;
  if (!H || !H.map) return;
  for (let i = 0; i < 6; i++) {
    if (H.svQ) {
      for (const id of H.svQ.splice(0)) {
        const sp = H.map.spaces.find((s) => s.id === id);
        if (sp && tacHistSvOf(sp) === 0) histSvBegin(sp);
      }
    }
    const act = H.map.spaces.filter((s) => s.sv === 1);
    if (!act.length) break;
    for (const sp of act) {
      const fail = histSvFail(inc.id, sp);
      sp.sv = fail ? 3 : 2;
      sp.svT = sp.svD;
      tacHistSvDone(inc, sp, fail, false);
    }
  }
  for (const sp of H.map.spaces) {
    if (!sp.rdy) continue;
    for (const k of Object.keys(sp.rdy)) sp.rdy[k] = 1;
  }
  tacHistSyncStations(inc);
}`;

module.exports = { TAC_HIST_FINISH_ALL };
