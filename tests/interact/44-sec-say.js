// 主任秘書：待辦與故事之後先說局裡現況，再說小提示；科室還沒開放就不提
'use strict';
const { createAppSandbox, check } = require('./harness.js');

const sec = createAppSandbox({ seed: 48 }).run(`(() => {
  const o = {};
  S.donations = []; S.money = 5000; S.day = 41; S.term = undefined; termEnsure(); SEC_TIP_OFF = 0;
  hrEnsure(); const st = () => JSON.stringify(S), r0 = RNG_ST;
  secChiefSay(); const s0 = st();
  // 沒有狀況時只有小提示，連按會走完每一則不重複
  o.calm = !secNowLines().length && secChiefSay().tip === true;
  const seen = new Set(); for (let i = 0; i < SEC_TIPS.length; i++) { seen.add(secChiefSay().i); secTipNext(); }
  o.all = seen.size === SEC_TIPS.length && new Set(SEC_TIPS).size === SEC_TIPS.length; SEC_TIP_OFF = 0;
  o.tabs = SEC_TIP_LIST.every((x) => !x.tab || HQ_TABS.some((t) => t[0] === x.tab)) && SEC_NOW_LINES.every((x) => !x.tab || x.tab === 'council' || HQ_TABS.some((t) => t[0] === x.tab.split(':')[0]));
  // 相鄰幾天不會一直講同一個科室
  o.mix = SEC_TIP_LIST.every((x, i, L) => i < 5 || new Set(L.slice(i - 5, i + 1).map((y) => y.tab)).size > 1);
  // 科室還沒開放：不說它的提示；開放後才說
  const sa = S.stageAll, d0 = S.day; S.stageAll = 0; S.day = 10; S.term = undefined; S.stageUp = 0; S.stageOpen = {};
  const tabs = new Set(); for (let i = 0; i < 120; i++) { const s = secChiefSay(); if (s.tip) tabs.add(s.tab); secTipNext(); } o.stage = tabs.has('cc') && tabs.has('acct') && !tabs.has('ems') && !tabs.has('civil') && !tabs.has('prev');
  SEC_TIP_OFF = 0; S.stageAll = sa; S.day = d0; S.term = undefined; termEnsure();
  // 各種狀況都說得出來、帶得到科室，沒有空白或未代入的數字
  const says = (f, u, re) => { f(); const t = secNowLines().map((x) => x.t), s = secChiefSay(), ok = re.test(t[0] || '') && s.now === true && !t.some((x) => !x || /undefined|NaN/.test(x)); u(); return ok || t.join('/') || 'none'; };
  const R = () => { hazEnsure(); return S.hz.rel; };
  let k = {};
  o.pol = says(() => { k = { ...R() }; R().pol = 22; }, () => { S.hz.rel = k; }, /議會關係剩 22/);
  o.med = says(() => { k = { ...R() }; R().med = 20; }, () => { S.hz.rel = k; }, /媒體關係只有 20/);
  o.mor = says(() => { k = S.hr.morale; S.hr.morale = 50; }, () => { S.hr.morale = k; }, /士氣剩 50/);
  o.late = says(() => { k = [S.cc.lateD, S.cc.lateN]; S.cc.lateD = S.day; S.cc.lateN = 4; }, () => { S.cc.lateD = k[0]; S.cc.lateN = k[1]; }, /4 件案子/);
  o.sday = says(() => { sdayS(); k = S.sday.cur; S.sday.cur = { k: 'rain', lv: 1, t0: S.t, t1: S.t + 300, end: S.t + 300 }; }, () => { S.sday.cur = k; }, /期間，電話只會越來越多/);
  o.go = (() => { k = S.hr.morale; S.hr.morale = 50; const h = secChiefHTML(); S.hr.morale = k; return h.includes('data-hqtab="acct:hr"') && h.includes('局裡現況'); })();
  // 有人殉職的那兩天只說一句，不談數字
  lodEnsure(); S.lod.hist.push({ kind: 'lodd', day: S.day }); S.lod.cases.push({ id: 9, kind: 'lodd', st: 'done', day: S.day }); S.hr.morale = 50;
  const q = secNowLines(); o.hush = q.length === 1 && /隊上坐一坐/.test(q[0].t) || JSON.stringify(q); 
  S.lod.hist.pop(); S.lod.cases.pop(); S.hr.morale = 70;
  o.pure = RNG_ST === r0;
  o.greet = [6, 12.5, 19, 23, 3].every((h) => { const t = S.t; S.t = (((h - 6 + 24) % 24) / 24) * DAY_LEN + 0.05; const g = secGreet(); S.t = t; return !!g; });
  return o;
})()`);
check(
  '158. 主任秘書：先說局裡現況再說小提示，沒開放的科室不提，殉職期間只說一句',
  Object.values(sec).every((v) => v === true),
  sec,
);
