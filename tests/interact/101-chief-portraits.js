// 351–353：科室主管、業務負責人與分隊幹部的立繪、台詞與版面
'use strict';
const { check, createAppSandbox } = require('./harness');
const app = createAppSandbox({ seed: 8 });
const run = (code) => app.run(code);

const a = run(`(() => {
  STAGE_ALL = true; const o = { bad: [] };
  sel = HQ_ID;
  const at = (h, s) => h.indexOf(s);
  for (const [k, , short] of HQ_TABS) {
    hqTab = k;
    const h = hqHTML(), v = at(h, k === 'cc' ? 'id="ccView"' : 'id="hqDeptView"'), p = at(h, 'class="pt-ban"'), s = at(h, 'class="ems-seg"');
    if (!(at(h, 'class="hqtabs"') < v && v > 0 && v < p && p < s)) o.bad.push(short);
    if ((h.match(/id="(ccView|hqDeptView)"/g) || []).length !== 1) o.bad.push(short + ' 畫布');
  }
  // 業務分類的負責人在分類按鈕之後
  const sub = (tab, n) => { handleHqClick({ hqtab: tab }); const h = hqHTML(); return at(h, 'class="ems-seg"') < at(h, HQ_PORTRAIT_META[n].n) || tab; };
  o.sub = [sub('ems:eval', 'med_dir'), sub('prev:haz', 'prev_insp'), sub('prev:fi', 'fire_inv'), sub('insp:lod', 'inspector'), sub('civil:train', 'vol_sec'), sub('civil:act', 'vol_chief')];
  const roles = Object.values(HQ_CHIEF).map((c) => c.role).concat(Object.keys(HQ_SUB_LINES), 'sec_chief');
  o.art = roles.every((r) => HQ_CAST[r] && HQ_PORTRAIT_META[r] && !/undefined|NaN/.test(portraitHqAvatarSVG(r)));
  o.fem = HQ_CAST.ems_chief.fem === 1 && HQ_CAST.med_dir.fem === 1;
  // 再聊聊換一句；分頁按鈕存在才算
  hqTab = 'ems'; const t0 = hqChiefHTML('ems'); handleHqClick({ chiefnext: 'ems' }); o.next = hqChiefHTML('ems') !== t0;
  return o;
})()`);
check(
  '351. 每一科都是俯視圖、主管立繪、業務分類的順序，業務負責人在分類之後',
  !a.bad.length && a.sub.every((x) => x === true) && a.art && a.fem && a.next,
  JSON.stringify(a),
);

const b = run(`(() => {
  const o = { bad: [] };
  // 每一句都說得出來：條件成立的句子不能有 undefined、NaN，也不能丟錯
  const scan = (tag) => {
    const x = lineCtx();
    for (const [k, L] of [...Object.entries(HQ_CHIEF).map(([k, c]) => [k, c.L]), ...Object.entries(HQ_SUB_LINES)])
      L.forEach((l, i) => {
        try { if (!lineOk(l, x)) return; const t = lineAll([l])[0]; if (!t || /undefined|NaN|null/.test(t)) o.bad.push(tag + k + i + ':' + t); o.n = (o.n || 0) + 1; }
        catch (e) { o.bad.push(tag + k + i + e.message); }
      });
  };
  scan('開局');
  const r0 = JSON.stringify(S.money) + S.units.length, poor = chiefPick('acct', HQ_CHIEF.acct.L).t;
  const m0 = S.money; S.money = -50; o.money = chiefPick('acct', HQ_CHIEF.acct.L).t !== poor; scan('沒錢'); S.money = m0;
  S.stats.hist.unshift({ id: 9e5, day: S.day, k: 'house', ck: 'fire', nm: '住宅火警', addr: '港都市前金區中正路 10 號', x: SPOT[0].x[0], y: SPOT[0].x[1], ok: 1, grade: 'A' });
  S.hz && S.hz.sites.forEach((s) => (s.comp = 0.3)); S.rep = 60; if (S.hr) S.hr.hp = 30;
  scan('變差'); o.fire = HQ_CHIEF.rescue.L.some((l) => lineOk(l, lineCtx()) && lineAll([l])[0].includes('住宅火警'));
  S.rep = 130; S.hz && S.hz.sites.forEach((s) => (s.comp = 0.95)); S.hz.dlg.push({}); emsEvalEnsure().counts.liab = 2; emsEvalEnsure().counts.exc = 9; S.day += 9; scan('變好');
  S.hz.dlg.pop();
  o.same = r0 === JSON.stringify(S.money) + S.units.length;
  return o;
})()`);
check(
  '352. 主管與負責人的話會跟著現況變，每一句都說得完整',
  !b.bad.length && b.n > 100 && b.money && b.fire && b.same,
  JSON.stringify(b),
);

const c = run(`(() => {
  const o = {}, si = S.units.find((u) => u.code === '11' && hrCounted(u) && u.st === 'idle' && stnSubN(u.si) > 0 && u.si < NST0).si;
  const us = stnUnits(si), keep = us.map((u) => u.st), fire = us.filter((u) => hrCounted(u) && !isAmb(u));
  const crew = stnCrew, fake = (a, s) => { stnCrew = (i) => ({ ...crew(i), inSt: a, subIn: s }); };
  const k = () => stnLeadNow(si).k, h = () => stnLeadHTML(si);
  fake(5, 1); o.home = ['chief', 'lead'].includes(k()) && h().includes(radioLeader(si, k() === 'chief'));
  // 救護車出勤不是幹部帶隊；消防車出勤才換人留守
  const amb = us.find((u) => isAmb(u)); if (amb) { const s = amb.st; amb.st = 'work'; o.amb = ['chief', 'lead'].includes(k()); amb.st = s; } else o.amb = true;
  const st = fire[0].st; fire[0].st = 'work';
  o.senior = k() === 'senior' && h().includes('資深隊員');
  fake(0, 1); o.sub = k() === 'sub' && h().includes('役男');
  fake(0, 0); o.none = k() === 'none' && h().includes('從缺') && !h().includes('data-chiefnext');
  fire[0].st = st; stnCrew = crew;
  // 每一隊兩種幹部都畫得出來、說得出話，同一天不會變
  o.bad = [];
  for (let i = 0; i < S.nst; i++) for (const b of ['chief', 'lead', 'senior', 'sub']) {
    const t = stnLeadSVG(i, b, 80) + JSON.stringify(b === 'chief' || b === 'lead' ? stnBossLines(i, b) : stnStayLines(i, b, 'chief', []));
    if (/undefined|NaN/.test(t)) o.bad.push(i + b);
  }
  o.stable = h() === h();
  const v = stnViewHTML(si); o.top = v.indexOf('id="stnView"') < v.indexOf('pt-ban') && v.indexOf('pt-ban') < v.indexOf('stn-now');
  const d0 = S.day; const ks = new Set(); for (let d = 1; d < 15; d++) { S.day = d; ks.add(stnLeadNow(si).boss); } S.day = d0; o.both = ks.size === 2;
  return o;
})()`);
check(
  '353. 分隊幹部：分隊長或小隊長在隊，帶隊出勤換資深隊員，再來役男，都不在從缺',
  !c.bad.length && ['home', 'amb', 'senior', 'sub', 'none', 'stable', 'top', 'both'].every((k) => c[k]),
  JSON.stringify(c),
);
