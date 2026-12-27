'use strict';
const { createAppSandbox, check } = require('./harness');

// 356. 預立醫囑貼近現實：失誤率不因能力提升而變高、多數失誤沒有造成傷害、累積經驗才能升級、適應症收窄
const real356 = (() => {
  const sb = createAppSandbox({ seed: 7 });
  return sb.run(`(() => {
    const o = {};
    // 線上醫療指導與預立醫囑的失誤率都只會隨能力下降；線上指導不會比自行執行更容易出錯
    o.mono = Object.keys(EMS_ORDER_RISK).every((id) => {
      let a = 9, b = 9;
      for (let s = 10; s <= 100; s++) {
        const x = emsOrderErrP(id, s, false, true), y = emsOrderErrP(id, s, false, false);
        if (x > a + 1e-9 || y > b + 1e-9 || x > y + 1e-9) return false;
        a = x; b = y;
      }
      return true;
    });
    // 重大處置出錯，多數沒有造成傷害
    const P = emsSkillEnsure(), sk0 = P.skill;
    P.skill = 5;
    let harm = 0, near = 0;
    for (let i = 0; i < 1500; i++) {
      const r = emsRollOrderErrors(['needle_cric'], false);
      if (r && r.sev >= 4) harm++;
      if (r && r.near) near++;
    }
    P.skill = sk0;
    o.harm = harm > 0 && near > harm;
    // 升級要 3 件經驗或 14 日；國賠退回後重新累積；舊存檔第二天起算
    const U = emsProtoEnsure().unlocked;
    U.decomp = 1; emsPracReset('decomp');
    const l0 = emsPracLeft('decomp');
    emsPracAdd(['needle_decomp', 'finger_thoracostomy']);
    const l1 = emsPracLeft('decomp');
    const day = S.day;
    S.day += EMS_PRAC_D; const l2 = emsPracLeft('decomp'); S.day = day;
    U.decomp = 2; emsPracAdd(['needle_decomp']); emsDohOnError({ id: 'needle_decomp', name: 'x', sev: 4 });
    const l3 = emsPracLeft('decomp');
    delete emsProtoEnsure().prac; emsDohDaily();
    o.prac = l0.n === 3 && l0.d === 14 && l1.n === 2 && l2.d === 0 && U.decomp === 1 && l3.n === 3 && emsProtoEnsure().prac.decomp.d === S.day;
    // 適應症
    for (const n of EMS_PROTO_TREE) U[n.id] = 2;
    const cfg = vehFactoryCfg('91');
    const med = { code: '91', tp: 1, st: 'work', cfg, vstats: Object.assign({}, vehEval('91', cfg).stats, { hasPortableMonitor: 1 }) };
    const by = (f) => MED.findIndex(f);
    const tags = (cc, k, pm) => [...emsCaseTags({ k: k || 'ems', pm: Object.assign({ cc, als: 1 }, pm) }).tags];
    const names = (n) => by((m) => m.imp.startsWith(n));
    const ihd = names('疑似急性冠心症'), mi = names('疑似急性心肌梗塞');
    o.stemi = ihd >= 0 && !tags(ihd).includes('stemi') && tags(mi).includes('stemi');
    const as = by((m) => (EMS_MED_TAGS[m.imp] || []).includes('asthma'));
    o.asthma = tags(as, 'ems', { vs1: { sp: 88, bp: '130/80' } }).includes('asthmaSev') && !tags(as, 'ems', { vs1: { sp: 95, bp: '130/80' } }).includes('asthmaSev');
    const svt = by((m) => (EMS_MED_TAGS[m.imp] || []).includes('svt'));
    o.tachy = !tags(svt, 'ems', { vs1: { sp: 96, bp: '112/70' } }).includes('unstTachy') && tags(svt, 'ems', { vs1: { sp: 96, bp: '80/50' } }).includes('unstTachy');
    // 院前葉克膜啟動：沒有恢復心跳的合適個案，到院後仍有人救回；沒有啟動就沒有
    const rec = (id, ids) => ({ id, ok: true, crit: true, lv: 2, ohca: 1, tags: ['ohca', 'ecprCand'], ids, rosc: 0, sv: 0.5, sc: 70, mult: 1 });
    let w = 0, wo = 0;
    for (let i = 1; i <= 300; i++) { if (emsFuOutcome(rec(i, ['ecpr_alert'])).good > 0) w++; if (emsFuOutcome(rec(i, [])).good > 0) wo++; }
    o.ecmo = w > 30 && w < 150 && wo === 0;
    // 難度：環甲膜切開比刺針減壓難，保守度 60 時全血不能送審、刺針減壓可以
    o.gate = emsDohGate('cric') < emsDohGate('decomp') && emsDohGate('ltowb') < EMS_DOH_START && emsDohGate('decomp') > EMS_DOH_START;
    o.dbg = { harm, near, l0, l1, l2, l3, w, wo, cric: emsDohGate('cric'), decomp: emsDohGate('decomp'), ltowb: emsDohGate('ltowb'), blocked: EMS_PROTO_TREE.filter((n) => emsDohGate(n.id) < EMS_DOH_START).map((n) => n.id) };
    o.ok = ['mono', 'harm', 'prac', 'stemi', 'asthma', 'tachy', 'ecmo', 'gate'].every((k) => o[k] === true);
    return o;
  })()`);
})();
check('356. 預立醫囑貼近現實：失誤率、傷害判定、累積經驗才升級、適應症收窄與院前葉克膜啟動', real356.ok, real356);
