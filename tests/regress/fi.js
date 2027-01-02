'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 火災調查科：矚目火災結案立案 → 派局本部警備車勘查 → 鑑定報告 → 選宣導活動 → 周邊案類減少；逾期扣評鑑
  const r = await p.evaluate(() => {
    const out = {};
    S.money = 9999;
    S.rep = 200;
    // 抽到窄巷時大型案類會改成小案，重抽到真的是市場火警為止
    let inc = null;
    for (let i = 0; i < 20 && (!inc || inc.k !== 'market'); i++) {
      if (inc) S.inc.splice(S.inc.indexOf(inc), 1);
      inc = window.spawnK({ k: 'market' });
    }
    out.made = !!inc;
    if (!inc) return out;
    closeIncident(inc, S.inc.indexOf(inc));
    const F = fiEnsure(),
      c = F.cases[F.cases.length - 1];
    out.case = c ? { hi: c.hi, why: c.why.join('、'), st: c.st } : null;
    if (!c) return out;
    const small = window.spawnK({ k: 'ems' });
    if (small) {
      closeIncident(small, S.inc.indexOf(small));
      out.noEms = F.cases.length === 1;
    }
    out.err = fiInvestigate(c.id);
    const d = S.duties.find((x) => x.fi === c.id),
      u = d && S.units.find((x) => x.id === d.unit);
    out.unit = u ? u.cs : '';
    let n = 0;
    while (c.st === 'open' && n < 30000) {
      step(0.05);
      n++;
    }
    out.lab = c.st;
    S.day = c.rdy;
    fiDaily();
    out.act = c.st;
    hqTab = 'prev';
    prevSub = 'fi';
    out.html = hqPrevHTML();
    const acts = fiActs(c);
    out.acts = acts;
    out.bad = fiAct(c.id, 'heater'); // 與調查發現無關的宣導不能選
    const a = acts[0],
      ak = FI_ACT[a].k[0];
    out.msg = fiAct(c.id, a);
    out.fx = F.fx.length;
    let cut = 0;
    for (let i = 0; i < 400; i++) if (fiCut(ak, [c.x, c.y])) cut++;
    out.cut = cut / 400;
    out.exp = FI_ACT[a].cut;
    // 全市新聞效應：遠處也減少，逐日淡忘；清掉新聞後只剩火場周邊的宣導
    const L = F.news || [],
      away = [c.x + 40, c.y + 40],
      cityNow = () => [fiCityCut(ak), fiCityCut('grassfire'), fiCityCut('smokerep'), fiCityCut('ems')],
      d0 = S.day,
      gen = L.find((e) => !e.a),
      nw = { n: L.length, html: /全市關注中的火警/.test(hqFiHTML()), now: cityNow(), days: [], hit: 0 };
    for (let i = 0; i < 400; i++) if (fiCut(ak, away)) nw.hit++;
    nw.cnt = F.nCity;
    for (let i = 0; i < 20; i++, S.day++) nw.days.push(gen ? fiNewsCut(gen) : 0);
    nw.gone = fiNewsOn().length;
    S.day = d0;
    nw.left = gen ? fiNewsLeft(gen) : 0;
    nw.weak = !fiNewsAdd('較弱', 0.01) && F.news.includes(gen);
    nw.strong = !!fiNewsAdd('較強', 0.5) && !F.news.includes(gen) && F.news.filter((e) => !e.a).length === 1;
    F.news = [fiNewsAdd('逃生', 1, 'escape')];
    const ei = window.spawnK({ k: 'mfire' });
    nw.esc = [ei.fiEsc, ei.fiNews];
    S.inc.splice(S.inc.indexOf(ei), 1);
    F.news = [];
    out.news = nw;
    let far = 0;
    for (let i = 0; i < 50; i++) if (fiCut(ak, away)) far++;
    out.far = far;
    out.other = fiCut('ems', [c.x, c.y]);
    // 因果：離火未熄 → 人離火熄；有人罹難的住宅火警 → 浴室發現 → 火場逃生；住宅 → 住警器
    const mk = (k, lost) => ({ id: uid++, k, tac: lost ? { lost, vtot: lost } : null });
    const f1 = fiFind(mk('cookodor'), ['測試']),
      f2 = fiFind(mk('mfire', 1), ['測試']),
      f3 = fiFind(mk('co'), ['測試']);
    out.causal = {
      cook: f1[0] === 'cook_left' && FI_CAUSE[f1[0]].a === 'unattended',
      bath: f2.includes('bath'),
      alarm: f2.some((x) => /^alarm/.test(x)),
      co: FI_CAUSE[f3[0]].a === 'heater',
    };
    let arson = 0;
    for (let i = 0; i < 30; i++) {
      const f = fiFind(mk('mfire'), ['疑似人為縱火，需會同警方鑑定']);
      if (f[0] === 'arson') arson++;
    }
    out.arson = arson;
    // 逃生宣導：戰術畫面受困者自行避難
    F.fx.push({ a: 'escape', x: c.x, y: c.y, until: S.day + 5, src: '測試' });
    const B = { cells: [{ vic: 20 }, { vic: 20 }], vtot: 40, esc: 0 };
    fiTacInit({ fiEsc: 0.4, log: [] }, B);
    out.esc = { vtot: B.vtot, esc: B.esc };
    // 住警器宣導：戰術畫面起始火勢較小；戰略因素列出預防、車輛、裝備
    const B2 = {
      cells: [
        { h: 1, s: 1 },
        { h: 0, s: 0 },
      ],
      sq: [{ cs: '測11', ty: 'pump', vcfg: { cmdBonus: 1.1 } }],
    };
    fiTacInit({ fiFx: ['smoke'], log: [] }, B2);
    const st = tacStrat({ fiFx: ['smoke'] }, B2);
    out.alarm = {
      h: B2.cells[0].h,
      a: B2.fiAlarm,
      g: st.map((x) => x.g),
      veh: (st.find((x) => x.g === '車輛') || {}).fx,
    };
    // 宣導救了一家人、金安獎、里長邀請、媒體信任折扣
    hazEnsure();
    const hi = { id: 1, k: Object.keys(KIND).find((k) => KIND[k].home), fiFx: ['smoke'], nm: '測試住宅' };
    while (fiH(hi, 7) >= 0.5) hi.id++;
    const s0 = F.nSave || 0;
    fiSaved(hi);
    out.save = (F.nSave || 0) - s0;
    F.per = { done: 5, fail: 0, save: 0 };
    const m0 = S.money;
    fiAward();
    out.award = { dm: S.money - m0, tier: F.awards[F.awards.length - 1].tier, per: F.per.done };
    const fx0 = F.fx.length;
    fiInvite();
    out.invite = F.fx.length - fx0 === 1 && F.fx[F.fx.length - 1].src === '里長邀請';
    S.hz.rel.med = 80;
    out.cost = [fiCost(FI_ACT.smoke), FI_ACT.smoke.cost];
    S.hz.rel.med = 50;
    // 預防科社區事件：每件每個選項都能回覆，宣導與合規效果生效；逾期自然失效
    S.money = 9999;
    const ev = { n: 0, bad: [], camp: 0 };
    for (const k in FI_EVT)
      for (const o of FI_EVT[k].opts) {
        F.evt = { k, day: S.day };
        const fx0 = F.fx.length,
          t = fiEvtDecide(o[0]);
        ev.n++;
        if (!t || F.evt) ev.bad.push(k + ':' + o[0]);
        if (o[3].camp && F.fx.length !== fx0 + 1) ev.bad.push(k + ':' + o[0] + ':camp');
        if (o[3].camp) ev.camp++;
      }
    F.evt = { k: 'tv_show', day: S.day };
    hqTab = 'prev';
    prevSub = 'fi';
    ev.html = /data-fievt="go"/.test(hqPrevHTML());
    S.day += FI_EVT_D;
    fiEvtDaily();
    ev.exp = !F.evt;
    out.evt = ev;
    // 民力運用科資料驅動事件：每件每個選項都能裁示；正面機會逾期不扣分
    const C = civEnsure(),
      cv = { n: 0, bad: [] };
    for (const k in CIV_CRISES) {
      const d = CIV_CRISES[k];
      if (!d.opts[0].fx) continue;
      for (const o of d.opts) {
        C.crisis = null;
        C.crisisHistory = {};
        civTriggerCrisis(k, 'urban');
        const e = civDecideCrisis(o.k);
        cv.n++;
        if (e || C.crisis) cv.bad.push(k + ':' + o.k + ':' + e);
      }
    }
    C.crisis = null;
    C.crisisHistory = {};
    civTriggerCrisis('hero_offduty', 'rural');
    const pm = S.hz.rel.med;
    S.day += 3;
    civDaily();
    cv.exp = !C.crisis && S.hz.rel.med >= pm;
    out.civ = cv;
    // 逾期
    F.cases.push({
      id: uid++,
      n: '測試案',
      k: 'fact',
      addr: '測試路',
      x: c.x,
      y: c.y,
      ax: c.ax,
      ay: c.ay,
      day: S.day,
      due: S.day + FI_DUE,
      why: ['測試'],
      hi: 1,
      st: 'open',
      rdy: 0,
      act: '',
    });
    const r0 = S.rep;
    S.day += FI_DUE + 1;
    fiDaily();
    out.fail = r0 - S.rep;
    const sv = saveSnapshot();
    out.saved = !!(sv.s.fi && sv.s.fi.cases.length);
    return out;
  });
  ok(
    '火災調查：矚目火災結案立案（一般救護不立案）',
    r.made && !!r.case && r.case.hi === 1 && r.case.st === 'open' && r.noEms !== false,
    { case: r.case, noEms: r.noEms },
  );
  ok(
    '火災調查：派局本部警備車勘查、鑑定報告後可選宣導',
    r.err === '' &&
      /^局本部警/.test(r.unit) &&
      r.lab === 'lab' &&
      r.act === 'act' &&
      /data-fiact/.test(r.html || '') &&
      /起火原因/.test(r.html || ''),
    { err: r.err, unit: r.unit, lab: r.lab, act: r.act },
  );
  ok(
    '火災調查：只能選與調查發現有因果關係的宣導',
    r.acts.length >= 1 && !r.acts.includes('heater') && r.bad === '' && r.fx === 1,
    { acts: r.acts, bad: r.bad, fx: r.fx },
  );
  ok('火災調查：宣導只減少範圍內對應案類', Math.abs(r.cut - r.exp) < 0.1 && r.far === 0 && r.other === false, {
    cut: r.cut,
    exp: r.exp,
    far: r.far,
    other: r.other,
  });
  const nw = r.news;
  ok(
    '矚目火警：全市對應火警減少、每日淡忘兩成、較弱的新聞不取代、逃生宣導擴及全市',
    nw.n === 2 &&
      nw.html &&
      Math.abs(nw.now[0] - r.exp) < 0.01 &&
      nw.now[1] > 0.15 &&
      nw.now[1] < nw.now[0] &&
      nw.now[2] === 0 &&
      nw.now[3] === 0 &&
      Math.abs(nw.hit / 400 - r.exp) < 0.1 &&
      nw.cnt === nw.hit &&
      Math.abs(nw.days[2] / nw.days[1] - 0.8) < 1e-9 &&
      nw.days[nw.left - 1] >= 0.03 &&
      nw.days[nw.left] < 0.03 &&
      nw.gone === 0 &&
      nw.weak &&
      nw.strong &&
      nw.esc[0] === 0.4 &&
      nw.esc[1] === 1,
    nw,
  );
  ok(
    '火災調查：起火原因與宣導的因果對應',
    r.causal.cook && r.causal.bath && r.causal.alarm && r.causal.co && r.arson === 30,
    { ...r.causal, arson: r.arson },
  );
  ok(
    '火災調查：住警器宣導縮小起始火勢、戰略因素列出預防與車輛改裝',
    r.alarm.h < 0.7 && r.alarm.a === 1 && r.alarm.g.includes('預防') && /指揮效率/.test(r.alarm.veh || ''),
    r.alarm,
  );
  ok(
    '火災預防：宣導救援、金安獎、里長邀請、媒體信任折扣',
    r.save === 1 &&
      r.award.dm === 30 &&
      r.award.tier === '特優' &&
      r.award.per === 0 &&
      r.invite &&
      r.cost[0] < r.cost[1],
    { save: r.save, award: r.award, invite: r.invite, cost: r.cost },
  );
  ok(
    '火災預防：社區事件全部選項可回覆、宣導生效、逾期失效',
    r.evt.n >= 20 && !r.evt.bad.length && r.evt.camp >= 5 && r.evt.html && r.evt.exp,
    r.evt,
  );
  ok(
    '民力運用科：資料驅動事件全部選項可裁示、正面機會逾期不扣分',
    r.civ.n >= 20 && !r.civ.bad.length && r.civ.exp,
    r.civ,
  );
  ok('火災調查：逃生宣導受困者自行避難', r.esc && r.esc.esc > 0 && r.esc.vtot === 40 - r.esc.esc, r.esc);
  ok('火災調查：逾期扣評鑑、存檔', r.fail === 4 && r.saved && !errs.length, {
    fail: r.fail,
    saved: r.saved,
    errs: errs.slice(0, 3),
  });
  await p.close();
};
