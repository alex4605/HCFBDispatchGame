'use strict';
// 救護器材對症、對話記憶、分隊動物
const { check, createAppSandbox } = require('./harness');

// 97. 器材對症：只看病情標籤；用不上的病情沒有影響；缺關鍵器材只罰危急個案；化災案件吃得到偵檢除污升級
const gear97 = (() => {
  const sb = createAppSandbox({ seed: 9 });
  return sb.run(`(() => {
    const o = {};
    const u = (kit, code = '91') => ({ code, st: 'work', vstats: { kit } });
    const base = vehEval('91', vehFactoryCfg('91')).stats.kit;
    const full = { ...base, monitor: 'portable', ivkit: 'ivio_bag', airway: 'video', cpap: 'cpap_hfnc', vent: 'multi', lucas: 'lucas', trauma: 'tactical', spine: 'vacuum', ultrasound: 'handheld' };
    const m = (tags, kits, crit = true) => emsGearFor(new Set(tags), kits.map((k) => u(k)), crit);
    // 規則表的器材格、等級、病情標籤都存在
    const tags = new Set(Object.values(EMS_MED_TAGS).flat().concat('ohca', 'traumaArrest', 'mci'));
    o.table = EMS_GEAR_RULES.every((R) => (VEH_ITEMS[R.slot] || VEH_BODY[R.slot]) && Object.keys(R.fx).every((t) => (VEH_ITEMS[R.slot] || VEH_BODY[R.slot]).tiers[t]) && R.tags.every((t) => tags.has(t)));
    // 對症有感、不對症沒差、缺關鍵器材變慢；危急以外不罰
    o.cpap = m(['pulmEdema'], [{ ...base, cpap: 'cpap_hfnc' }]).mult > 1.5 && m(['pulmEdema'], [base]).mult < 0.9 && m(['pulmEdema'], [base], false).mult === 1;
    o.none = m(['minorTrauma'], [{ ...base, cpap: 'cpap_hfnc', vent: 'multi', lucas: 'lucas' }]).mult === 1 && m([], [full]).mult === 1;
    // 效果相加：全滿的倍率剛好是 1 + 各項總和；兩輛車的器材合併計算、同一格不重複加
    const g = m(['ohca'], [full]);
    o.sum = Math.abs(g.mult - 1 - g.hit.reduce((a, h) => a + h.v, 0)) < 1e-9 && g.mult < 4;
    o.pool = m(['pulmEdema'], [base, { ...base, cpap: 'cpap_hfnc' }]).miss.length === 0 && m(['ohca'], [full, full]).mult === g.mult;
    // 化災案件：偵檢器材在非戰術畫面有作用
    const cP = SPAWNC.map((c) => [c, DIR.map((d) => [c[0] + d[0], c[1] + d[1]]).find((a) => cls(a[0], a[1]))]).find((x) => x[1] && inCity(x[0][0], x[0][1]));
    const rate = (k, code, vs) => {
      const inc = makeInc(k, cP[0], cP[1], 'city', true, { ax: cP[1][0], ay: cP[1][1], F: {} }, {});
      const v = S.units.find((x) => x.st === 'idle'), old = { ...v };
      Object.assign(v, { code, st: 'work', inc: inc.id, vstats: { ...v.vstats, ...vs } });
      inc.rev = 1; inc.ph = 1; inc.epa = 0; inc.work = 0.01; S.inc.push(inc); reindex();
      const n = inc.need.reduce((a, g) => a + g.n, 0);
      stepProgress(inc, 0.01, v, n, n, 1, 1, 1, true, false, false);
      const r = (inc.work - 0.01) / 0.01;
      S.inc.pop(); Object.assign(v, old); reindex();
      return r;
    };
    o.haz = rate('chem', '機', { detMult: 1.65 }) / rate('chem', '機', { detMult: 1 });
    // 案件面板與改裝說明來自同一張表
    o.txt = emsGearText('cpap', 'cpap_hfnc').includes('急性肺水腫 +70%') && garDesc('monitor', 'aed12', VEH_ITEMS.monitor.tiers.aed12).includes('−15%');
    o.ok = o.table && o.cpap && o.none && o.sum && o.pool && Math.abs(o.haz - 1.65) < 0.01 && o.txt;
    return o;
  })()`);
})();
check('97. 器材對症：對得上病情才加速、危急個案缺關鍵器材變慢、效果相加；化災偵檢升級有作用', gear97.ok, gear97);
