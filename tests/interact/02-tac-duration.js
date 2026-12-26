// 核心互動測試：戰術耗時校正與歷史性案件
'use strict';
const { check, createAppSandbox } = require('./harness');

// ===== 9. 戰術平均耗時校正、歷史性案件電腦自動耗時大幅拉長與歷史性案件介面升級 =====
const histCalCheck = (() => {
  const sb = createAppSandbox({ seed: 13 });
  return sb.run(`(() => {
    const tacKeys = Object.keys(KIND).filter((k) => !!TACK[k]);
    const calCovered = tacKeys.every((k) => typeof STRAT_TAC_CAL[k] === 'number' && STRAT_TAC_CAL[k] > 0);
    // 找市區可進大型車的格位生成各類案件
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) {
        const ax = c[0] + d[0], ay = c[1] + d[1];
        if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; }
      }
      if (cPos) break;
    }
    const probe = { ax: cPos.a[0], ay: cPos.a[1], F: {} };
    const collapseInc = makeInc('collapse', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const terrorInc = makeInc('terror', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const marketInc = makeInc('market', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const trainCollapse = makeInc('collapse', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} }, { train: true });
    const normalFire = makeInc('hospfire', cPos.c, cPos.a, 'city', true, probe);
    const histDurOk =
      collapseInc.histAuto === 1 &&
      collapseInc.dur >= HIST_AUTO_MIN_DUR &&
      collapseInc.dur >= trainCollapse.dur * 2.5 &&
      collapseInc.left >= 220 &&
      terrorInc.dur >= 1000 &&
      marketInc.histAuto === 1 &&
      marketInc.dur >= HIST_AUTO_MIN_DUR &&
      normalFire.histAuto === 0 &&
      normalFire.dur >= 180;

    // 進入歷史性案件總指揮並檢查升級後 UI 結構
    S.inc = [collapseInc];
    collapseInc.rev = 1;
    for (const u of S.units.slice(0, 6)) {
      u.inc = collapseInc.id; u.st = 'work'; u.x = collapseInc.ax; u.y = collapseInc.ay;
    }
    reindex();
    tacInit(collapseInc);
    tacHistDeclare(collapseInc, true);
    tacHistAutoUpwind(collapseInc);
    tacHistFinishAll(collapseInc);
    const tabsH = tacHistTabsHTML(collapseInc);
    const cmdH = tacHistSideHTML(collapseInc);
    collapseInc.hist.ovTab = 'site';
    collapseInc.hist.map.selStn = 'icp';
    const siteH = tacHistSideHTML(collapseInc);
    collapseInc.hist.map.selStn = null;
    collapseInc.hist.ovTab = 'med';
    collapseInc.hist.med.queue.push({ id: 901, sev: 'red', hp: 0.42, fromNm: 'A區', reg: false, pri: 0, hospIdx: 0 });
    const medH = tacHistSideHTML(collapseInc);
    collapseInc.hist.view = 'stn';
    collapseInc.hist.stnView = 'treat';
    const stnH = tacHistStnSideHTML(collapseInc);

    const uiOk =
      tabsH.includes('th-tsep') &&
      tabsH.includes('th-tbar') &&
      cmdH.includes('th-hero') &&
      cmdH.includes('th-ready') &&
      cmdH.includes('th-sbar') &&
      cmdH.includes('data-thdep') &&
      siteH.includes('th-modebar') &&
      siteH.includes('th-palette') &&
      medH.includes('sev-red') &&
      medH.includes('th-hpbar') &&
      stnH.includes('th-stn-title') &&
      stnH.includes('th-hpbar');

    return {
      ok: calCovered && histDurOk && uiOk,
      tacKeysN: tacKeys.length,
      calCovered,
      collapseDur: collapseInc.dur,
      trainCollapseDur: trainCollapse.dur,
      terrorDur: terrorInc.dur,
      marketDur: marketInc.dur,
      hospfireDur: normalFire.dur,
      histDurOk,
      uiOk,
    };
  })()`);
})();
check('9. 戰術平均耗時校正、歷史性案件電腦自動耗時大幅拉長與歷史性案件介面升級', histCalCheck.ok, histCalCheck);
