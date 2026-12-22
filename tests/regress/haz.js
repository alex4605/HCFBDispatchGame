'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 危險物品管理科：列管場所依種子固定、合規率影響發生權重、檢查派車與裁處、案件導向列管場所、戰術免化物辨識
  const r = await p.evaluate(() => {
    const H = hazEnsure(),
      out = { n: H.sites.length, pos: H.sites.map((s) => s.x + ',' + s.y).join(' ') };
    for (const s of H.sites) s.comp = 0.95;
    out.hi = hazKindMult('chemfire');
    for (const s of H.sites) s.comp = 0.2;
    out.lo = hazKindMult('chemfire');
    out.plain = hazKindMult('ems');
    const s = H.sites[0];
    s.comp = 0.05;
    out.err = hazInspect(s.id);
    out.dup = hazInspect(s.id);
    const dd = S.duties.find((d) => d.haz === s.id),
      du = dd && S.units.find((u) => u.id === dd.unit);
    out.code = du ? du.code : '';
    let n = 0;
    while (S.duties.some((d) => d.haz === s.id) && n < 20000) {
      step(0.05);
      n++;
    }
    for (const g of H.dlg.slice()) hazDecide(g.id, 'law');
    out.done = {
      n,
      last: s.last,
      nInsp: s.nInsp,
      re: s.re,
      comp: s.comp,
      fine: (S.acct && S.acct.tot.fine) || 0,
      log: H.log.length,
    };
    const cs = H.sites.filter((x) => x.t === 'chem');
    for (const c of cs) {
      c.comp = 0.95;
      c.last = S.day;
    }
    let inc = null;
    for (let i = 0; i < 60 && !inc; i++) inc = hazSpawn('chemfire');
    out.inc = inc
      ? { site: cs.some((c) => c.id === inc.hzSite), info: inc.hzInfo, log: inc.log.some((l) => /列管/.test(l.s)) }
      : null;
    if (inc) {
      tacInit(inc);
      const B = inc.tac;
      out.tac = { chem: !!B.chem, known: B.chemK };
    }
    // 自動排程：到期複查的場所會自動派警備車
    const s2 = H.sites[1];
    s2.re = S.day + 1;
    s2.last = S.day - 2;
    H.q = { day: S.day, n: 0 };
    H.nextT = 0;
    n = 0;
    while (!S.duties.some((d) => d.haz === s2.id) && n < 4000) {
      step(0.05);
      n++;
    }
    const d2 = S.duties.find((d) => d.haz === s2.id);
    out.auto = d2 ? (S.units.find((u) => u.id === d2.unit) || { code: '' }).code : '';
    // 兩難事項：關說從輕 → 日後出事曝光扣分；寬限期間出事扣分；依法裁處收罰鍰；逾期未裁示依法處理
    const s3 = H.sites[2];
    S.rep = 200;
    const f0 = H.fineTot;
    H.rel = { pol: 50, med: 50 };
    H.old = [];
    hazDlg('lobby', s3, 9, '測試關說');
    out.dlgN = H.dlg.length;
    hqTab = 'haz';
    out.dlgHtml = /data-hzdlg/.test(hqHazHTML());
    hazDecide(H.dlg[H.dlg.length - 1].id, 'soft');
    const r0 = S.rep;
    hazBlame({ log: [] }, s3);
    out.lob = { soft: H.fineTot === f0, pen: r0 - S.rep, clear: !s3.lob };
    hazDlg('grace', s3, 7, '測試寬限');
    hazDecide(H.dlg[H.dlg.length - 1].id, 'grace');
    const r1 = S.rep;
    hazBlame({ log: [] }, s3);
    out.grace = r1 - S.rep;
    hazDlg('grace', s3, 7, '測試駁回');
    hazDecide(H.dlg[H.dlg.length - 1].id, 'law');
    out.law = { fine: H.fineTot - f0, shut: s3.shut > 0, mult: hazRisk(s3) };
    for (const g of H.dlg.slice()) hazDecide(g.id, 'law');
    const f1 = H.fineTot;
    hazDlg('lobby', s3, 9, '測試逾期');
    S.day += HAZ_DLG_D;
    hazDaily();
    out.exp = { left: H.dlg.filter((g) => g.t === 'lobby').length, fine: H.fineTot - f1 };
    for (const g of H.dlg.slice()) hazDecide(g.id, 'law');
    // 其他兩難：送禮收下 → 檢查一律合格；訴願撤銷退款；檢舉未處理、不公布名單 → 出事扣分；公布名單 → 同類合規提升
    const s4 = H.sites[4];
    s4.re = 0;
    s4.comp = 0.3;
    hazDlg('gift', s4, 0, '測試送禮');
    hazDecide(H.dlg[H.dlg.length - 1].id, 'take');
    hazInspDone({ haz: s4.id });
    out.gift = { comp: s4.comp, re: s4.re };
    const f2 = H.fineTot;
    hazDlg('appeal', s4, 10, '測試訴願');
    hazDecide(H.dlg[H.dlg.length - 1].id, 'drop');
    out.appeal = f2 - H.fineTot;
    S.rep = 200;
    s4.gift = 0;
    hazDlg('tip', s4, 0, '測試檢舉');
    hazDecide(H.dlg[H.dlg.length - 1].id, 'skip');
    hazDlg('pub', s4, 0, '測試名單');
    hazDecide(H.dlg[H.dlg.length - 1].id, 'hide');
    const r2b = S.rep,
      blameExp = 4 + Math.round(3 * hazMedK());
    hazBlame({ log: [] }, s4);
    out.blame = r2b - S.rep;
    out.blameExp = blameExp;
    const same = H.sites.filter((x) => x.t === s4.t);
    same.forEach((x) => (x.comp = 0.5));
    hazDlg('pub', s4, 0, '測試公布');
    hazDecide(H.dlg[H.dlg.length - 1].id, 'law');
    out.pub = same.every((x) => x.comp > 0.55);
    out.types = Object.keys(HAZ_DLG).length;
    hazDlg('tip', s4, 0, '待裁示');
    out.pend = prevPending();
    hqTab = 'prev';
    prevSub = 'haz';
    out.prev = /data-prevsub/.test(hqPrevHTML());
    const sv = saveSnapshot();
    out.saved = !!(sv.s.hz && sv.s.hz.sites.length === H.sites.length);
    hqTab = 'haz';
    out.html = hqHazHTML().length;
    // 長期關係：裁示累積議會／媒體關係，影響關說頻率、曝光追究、議會預算、宣導成效；舊案會被媒體翻出
    const rel = {};
    H.rel = { pol: 50, med: 50 };
    H.old = [];
    const s5 = H.sites[5];
    hazDlg('lobby', s5, 9, '關係測試', '轄區市議員服務處');
    hazDecide(H.dlg[H.dlg.length - 1].id, 'soft');
    rel.soft = { pol: H.rel.pol, old: H.old.length, who: H.old[0] && H.old[0].who };
    H.rel.pol = 90;
    const lpHi = hazLobbyP();
    H.rel.pol = 10;
    const lpLo = hazLobbyP();
    rel.lobbyP = [+lpLo.toFixed(2), +lpHi.toFixed(2)];
    H.rel = { pol: 50, med: 0 };
    S.rep = 200;
    const o = H.old[0];
    const pen = hazExpose(o, '測試');
    rel.expose = {
      pen,
      rep: 200 - S.rep,
      lob: s5.lob,
      old: H.old.length,
      med: H.rel.med,
      pol: H.rel.pol,
      msg: /轄區市議員服務處/.test(msg),
    };
    // 每日追蹤報導（媒體信任 0）：遲早翻出舊案
    s5.lob = 1;
    hazOld('lob', s5, '某立委辦公室');
    let d = 0;
    for (; d < 200 && H.old.length; d++) {
      H.rel.med = 0;
      H.old[0].day = S.day - 5;
      hazRelDaily();
    }
    rel.dig = { days: d, left: H.old.length, lob: s5.lob };
    // 議會關係差 → 刪預算；好 → 補助
    H.budCut = 0;
    let cut = 0;
    for (let i = 0; i < 60; i++) {
      H.rel.pol = 10;
      hazRelDaily();
      cut += H.budCut || 0;
      H.budCut = 0;
    }
    let give = 0;
    for (let i = 0; i < 120; i++) {
      H.rel.pol = 90;
      const mm = S.money;
      hazRelDaily();
      if (S.money > mm) give++;
    }
    rel.council = { cut, give };
    // 宣導成效倍率
    H.rel.med = 100;
    rel.fx = [+hazMedFx().toFixed(2)];
    H.rel.med = 0;
    rel.fx.push(+hazMedFx().toFixed(2));
    // 舊存檔補欄位、頁面
    delete H.rel;
    delete H.old;
    hazEnsure();
    rel.ens = !!(H.rel && H.rel.pol === 50 && Array.isArray(H.old));
    hazOld('hide', s5);
    hqTab = 'prev';
    prevSub = 'haz';
    const ph = hqPrevHTML();
    rel.html = /議會關係/.test(ph) && /媒體信任/.test(ph) && /隱匿名單/.test(ph);
    // 自主管理示範場所：連續合格授證，出事時自衛編組已疏散；違規即取消
    const sd = H.sites.find((x) => !x.shut) || H.sites[0];
    sd.comp = 0.9;
    sd.good = 0;
    sd.demo = 0;
    for (let i = 0; i < HAZ_DEMO_N; i++) hazGood(sd);
    const dm = { on: sd.demo };
    hazDemoLose(sd, '測試違規');
    dm.off = sd.demo === 0 && sd.good === 0;
    out.demo = dm;
    out.rel = rel;
    return out;
  });
  // 警備車：每個分隊一輛（局本部三輛：廂型、轎車、休旅），第二輛呼號為「分隊名警2」
  const fl = await p.evaluate(() => {
    const pv = S.units.filter((u) => u.code === '警' && !u.temp);
    const miss = [];
    for (let i = 2; i < 14; i++) if (!pv.some((u) => u.si === i && !u.hq)) miss.push(SPOT[i].n);
    const hq = pv.filter((u) => u.hq);
    const si = SNAME.indexOf('苓和'),
      u2 = addU(si, '警');
    return {
      miss,
      hq: hq.map((u) => u.cs),
      hqPv: [...new Set(hq.map((u) => u.pv))].length,
      allPv: pv.every((u) => PV_KEYS.includes(u.pv)),
      cs2: u2.cs,
      dim: tacVehDim('警', 10, 0, { pv: 'van' })[0] > tacVehDim('警', 10, 0, { pv: 'sedan' })[0],
    };
  });
  ok(
    '警備車：各分隊一輛、局本部三輛、第二輛呼號警2、三種外型',
    !fl.miss.length &&
      fl.hq.join() === '局本部警1,局本部警2,局本部警3' &&
      fl.hqPv === 3 &&
      fl.allPv &&
      fl.cs2 === '苓和警2' &&
      fl.dim,
    fl,
  );
  const r2 = await p.evaluate(() => {
    reset(S.seed);
    return hazEnsure()
      .sites.map((s) => s.x + ',' + s.y)
      .join(' ');
  });
  ok('危險物品：列管場所依種子固定', r.n >= 8 && r2 === r.pos, { n: r.n, same: r2 === r.pos });
  ok('危險物品：合規率影響發生權重', r.hi < 0.6 && r.lo > 1.3 && r.plain === 1, {
    hi: r.hi,
    lo: r.lo,
    plain: r.plain,
  });
  ok(
    '危險物品：檢查派警備車、不重複派、完成後記錄',
    r.err === '' &&
      r.code === '警' &&
      /檢查中/.test(r.dup) &&
      r.done.last > 0 &&
      r.done.nInsp === 1 &&
      r.done.log > 0 &&
      (r.done.re > 0 ? r.done.fine > 0 : r.done.comp > 0.3),
    r.done,
  );
  ok('危險物品：案件導向列管場所並帶入列管資料', !!r.inc && r.inc.site && r.inc.info === 1 && r.inc.log, r.inc);
  ok('危險物品：近期合格場所戰術免化物辨識', !r.tac || !r.tac.chem || r.tac.known === 1, r.tac);
  ok('危險物品：自動排程派警備車複查', r.auto === '警', { auto: r.auto });
  ok('危險物品：關說從輕免罰、出事曝光扣分', r.dlgN > 0 && r.dlgHtml && r.lob.soft && r.lob.pen === 8 && r.lob.clear, {
    dlgN: r.dlgN,
    html: r.dlgHtml,
    lob: r.lob,
  });
  ok(
    '危險物品：寬限期間出事扣分、駁回寬限罰鍰並停工',
    r.grace === 5 && r.law.fine === 7 && r.law.shut && r.law.mult < 0.2,
    { grace: r.grace, law: r.law },
  );
  ok('危險物品：逾期未裁示依法處理', r.exp.left === 0 && r.exp.fine === 9, r.exp);
  ok(
    '危險物品：送禮、訴願、檢舉、公布名單兩難',
    r.types >= 6 &&
      r.gift.comp === 0.3 &&
      r.gift.re === 0 &&
      r.appeal === 10 &&
      r.blame === r.blameExp &&
      r.pub &&
      r.pend >= 1 &&
      r.prev,
    {
      types: r.types,
      gift: r.gift,
      appeal: r.appeal,
      blame: r.blame,
      blameExp: r.blameExp,
      pub: r.pub,
      pend: r.pend,
      prev: r.prev,
    },
  );
  {
    ok('危險物品：連續合格授證示範場所、違規取消', r.demo.on === 1 && r.demo.off, r.demo);
    const q = r.rel;
    ok(
      '火災預防：關說從輕提高議會關係並記為舊案（含關說者）',
      q.soft.pol === 60 && q.soft.old === 1 && q.soft.who === '轄區市議員服務處',
      q.soft,
    );
    ok('火災預防：議會關係越好越常被關說', q.lobbyP[1] > q.lobbyP[0], q.lobbyP);
    ok(
      '火災預防：舊案曝光依媒體信任加重、關係下滑、旗標解除',
      q.expose.pen === 9 &&
        q.expose.rep === 9 &&
        !q.expose.lob &&
        q.expose.old === 0 &&
        q.expose.med === 0 &&
        q.expose.pol === 42 &&
        q.expose.msg,
      q.expose,
    );
    ok('火災預防：媒體信任低時舊案被追蹤報導翻出', q.dig.left === 0 && !q.dig.lob && q.dig.days < 200, q.dig);
    ok('火災預防：議會關係差刪預算、好爭取補助', q.council.cut > 0 && q.council.give > 0, q.council);
    ok(
      '火災預防：媒體信任影響宣導成效、舊存檔補欄位、頁面顯示',
      q.fx[0] === 1.2 && q.fx[1] === 0.8 && q.ens && q.html,
      { fx: q.fx, ens: q.ens, html: q.html },
    );
  }
  ok('危險物品：存檔與頁面', r.saved && r.html > 500 && !errs.length, {
    saved: r.saved,
    html: r.html,
    errs: errs.slice(0, 3),
  });
  await p.close();
};
