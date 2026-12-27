// 秘書室與災害管理科的子頁面；裝備捐贈一次多組、建議裝在哪些車、一次配發多輛
'use strict';
const { check, createAppSandbox } = require('./harness');

const p = createAppSandbox({ seed: 6 }).run(`(() => {
  const o = {};
  STAGE_ALL = true;
  sel = HQ_ID;
  S.donations = [];
  const page = (v) => { handleHqClick({ hqtab: v }); return hqHTML(); };
  const has = (h, a, b) => a.every((t) => h.includes(t)) && b.every((t) => !h.includes(t));
  // 每個子頁面只放自己的內容，三個按鈕都在
  const tabs = (h, tb, ks) => ks.every((k) => h.includes('data-hqtab="' + tb + ':' + k + '"'));
  const sec = ['don', 'mail', 'goal'].map((k) => page('sec:' + k));
  o.sec = sec.every((h) => tabs(h, 'sec', ['don', 'mail', 'goal']));
  o.don = has(sec[0], ['🎁 捐贈待辦'], ['新聞發言人', '局長日報 <']);
  o.mail = has(sec[1], ['📮 局長信箱', '局長日報 <'], ['🎁 捐贈待辦', '新聞發言人']);
  o.goal = has(sec[2], ['今年的施政目標', '新聞發言人', 'data-goplace="city"'], ['🎁 捐贈待辦', '局長日報 <']);
  const mg = ['new', 'lg', 'sync'].map((k) => page('mgmt:' + k));
  o.mgmt = mg.every((h) => tabs(h, 'mgmt', ['new', 'lg', 'sync']));
  o.new = has(mg[0], ['data-nspick', '到場時間 KPI'], ['data-lgset', '外部協作默契']);
  o.lg = has(mg[1], ['data-lgset'], ['data-nspick', '外部協作默契']);
  o.sync = has(mg[2], ['外部協作默契', '特殊日災害應變'], ['data-nspick', 'data-lgset']);
  // 候選地點標記只在「成立新分隊」出現；不指定子頁面就維持上次那一頁
  o.map = !newStOpen();
  o.stay = page('mgmt') === mg[2];
  hqFocus('mgmt:new'); o.focus = hqTab === 'mgmt' && hqMgmtTab === 'new' && newStOpen();
  // 特殊日有預警時，三個子頁面都看得到
  sdaySchedule('typhoon', 0, true);
  o.sday = ['new', 'lg', 'sync'].every((k) => page('mgmt:' + k).split('特殊日災害應變').length === 2);
  return o;
})()`);
check('280. 秘書室與災害管理科各拆三個子頁面，內容不重複、可以直接開到子頁面', Object.values(p).every(Boolean), p);

const g = createAppSandbox({ seed: 6 }).run(`(() => {
  const o = {};
  const mk = (eq, budget) => ({ id: uid++, day: S.day, donor: '測試基金會', kind: 'corp', kindLbl: '企業公益', allowCodes: [], note: '', budget, eq });
  // 一次捐多組：不超過局裡裝得下的車，也不超過捐贈方的預算
  let most = 0; o.fit = true;
  for (let i = 0; i < 400; i++) {
    const d = donGearPick();
    if (!d.eq) continue;
    most = Math.max(most, d.eq.n);
    const c = donGearDef(d.eq).cost;
    if (d.eq.n < 1 || d.eq.n > donGearUnits(d).length || (d.eq.n > 1 && c * d.eq.n > DON_GEAR_CAP[d.kind]) || d.budget < c * d.eq.n) o.fit = false;
  }
  o.many = most >= 5;
  // 出勤多的車排前面；備用車不建議
  const d = mk({ slot: 'airway', tier: 'video', n: 5, n0: 5 }, 36 * 5 + 10);
  S.donations = [d];
  const am = S.units.filter((u) => u.code === '91' && donGearFit(u, d.eq));
  am[7].runs = 90; am[8].runs = 95; am[8].rsv = 1; DON_GEAR_MEMO = [];
  o.top = donGearList(d)[0].u === am[7] && donGearBest(d)[0] === am[7].id && !donGearBest(d).includes(am[8].id) && donGearBest(d).length === 5;
  o.html = /用在|什麼時候用/.test(hqDonHTML()) && hqDonHTML().includes('裝到選好的 5 輛') && hqDonHTML().includes('最常用到');
  // 勾選：滿了不能再加，取消後才能換；可以回到建議名單
  const add = donGearList(d).find((r) => !donGearSel(d).includes(r.u.id)).u.id;
  handleHqClick({ donpick: d.id + ':' + add }); o.fullSel = donGearSel(d).length === 5 && !donGearSel(d).includes(add);
  handleHqClick({ donpick: d.id + ':' + am[7].id }); handleHqClick({ donpick: d.id + ':' + add });
  o.swap = donGearSel(d).includes(add) && !donGearSel(d).includes(am[7].id);
  handleHqClick({ donpick: d.id + ':best' }); o.best = donGearSel(d).includes(am[7].id);
  // 先裝三輛，剩兩組還在；再裝完就結案、剩款進專款
  const has = (id) => garageBase(findUnit(id)).items.some((x) => x.slot === 'airway' && x.tier === 'video');
  const L = donGearSel(d); lgEnsure().fund = 0;
  donGearAct(d.id + ':' + L.slice(0, 3).join(','));
  o.part = L.slice(0, 3).every(has) && d.eq.n === 2 && S.donations.includes(d);
  donGearAct(d.id + ':' + donGearSel(d).join(','));
  o.all = !S.donations.length && Math.abs(lgEnsure().fund - 10) < 0.01 && S.donDone[0].cs.includes('等 5 輛');
  // 其餘不裝：沒配發的不折現
  const e = mk({ slot: 'airway', tier: 'video', n: 3, n0: 3 }, 36 * 3 + 6);
  S.donations = [e]; lgEnsure().fund = 0; DON_GEAR_MEMO = [];
  donGearAct(e.id + ':end'); o.noEnd = S.donations.length === 1;
  donGearAct(e.id + ':' + donGearSel(e)[0]); donGearAct(e.id + ':end');
  o.end = !S.donations.length && Math.abs(lgEnsure().fund - 6) < 0.01;
  // 車載 AED 可以裝在幫浦車，建議名單就是幫浦車
  const a = mk({ slot: 'aedkit', tier: 'aed', n: 8, n0: 8 }, 90);
  S.donations = [a]; DON_GEAR_MEMO = [];
  o.aed = donGearBest(a).length > 0 && donGearBest(a).every((id) => ['11', '16'].includes(findUnit(id).code));
  // 舊存檔的裝備捐贈（沒有 n0、got）照樣能用
  const old = mk({ slot: 'tic', tier: 'hires', n: 2 }, 70);
  S.donations = [old]; DON_GEAR_MEMO = [];
  donGearAct(old.id + ':' + donGearSel(old).join(',')); o.old = !S.donations.length;
  return o;
})()`);
check('281. 裝備捐贈：一次多組、建議常出勤的車、勾選後一次配發、沒配發的不折現', Object.values(g).every(Boolean), g);

const l = createAppSandbox({ seed: 6 }).run(`(() => {
  const o = {};
  STAGE_ALL = true; sel = HQ_ID; hqOfficeHide = false;
  // 每一科同一種排法：科室按鈕、辦公室俯視圖、主管立繪、業務分類按鈕、內容
  const at = (h, t) => h.indexOf(t);
  const seg = { sec: 'data-hqtab="sec:mail"', mgmt: 'data-hqtab="mgmt:lg"', ems: 'data-emstab="eval"', rescue: 'data-resctab="gear"', civil: 'data-civsub="act"' };
  o.seg = Object.keys(seg).every((k) => {
    handleHqClick({ hqtab: k }); const h = hqHTML(), cv = at(h, 'id="hqDeptView"');
    const p = at(h, 'class="pt-ban"');
    return at(h, 'data-hqtab="insp"') < cv && cv < p && p < at(h, seg[k]) && h.includes(seg[k]);
  });
  hqTab = 'acct'; const a = hqHTML(); o.acct = at(a, 'id="hqDeptView"') < at(a, 'data-hqtab="acct:hr"');
  // 捐贈待辦接在業務分類之後；沒寫附言的來函不顯示空引號
  hqTab = 'sec'; hqSecTab = 'don';
  S.donations = [{ id: 7, day: 1, donor: '測試', kind: 'corp', kindLbl: '企業', allowCodes: [], note: '', budget: 60, eq: { slot: 'tic', tier: 'hires', n: 1, n0: 1 } }];
  const h = hqHTML(); o.don = at(h, 'data-hqtab="sec:goal"') < at(h, 'data-dongear') && !h.includes('「」');
  return o;
})()`);
check('284. 俯視圖在最上面，主管立繪、業務分類按鈕與內容依序在下；空附言不顯示', Object.values(l).every(Boolean), l);
